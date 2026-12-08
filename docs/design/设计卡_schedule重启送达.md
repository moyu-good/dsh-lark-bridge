# 设计卡：schedule 提醒在重启后送达聊天

- 日期：2026-12-08
- 关联：issue #7 第二部分（第一部分 `sessionController` 已随 0.9.7/0.9.8 上线）
- 状态：设计

## 目标

`dsh-schedule` 到点后 `resolveAgent(sessionId)` → `followup` → `flush`，这一轮**现在能跑起来了**（0.9.7 起），但跑完的回复流不到飞书：`bySession` 是进程内 `Map`，Host 重启后为空，`session/event` 找不到聊天，落到"外勤会话镜像"分支，而那时一个绑定都没有 → 什么都没发出去。

**验收**：Host 重启后，到一个 `at` 提醒的时间点，飞书对应聊天里收到这一轮的回复（不是只有节流行）。

## 判据（为什么能反解）

`conversationKey(scope, msg)` 与 `sessionIdFor(key)` 都是纯函数：

| scope | sessionId 形态 |
|---|---|
| `chat` | `feishu-<chatId>` |
| `chat-thread` | `feishu-<chatId>:<threadId>` |
| `chat-sender` | `feishu-<chatId>:<senderId>` |

`/new` 会在末尾追加 `:r<stamp><tail>`，而 `baseSessionIdOf()` 已经是它的逆运算。旋转表 `session-rotation.json` 本来就持久化在 `$DSH_HOME`。

⇒ **不需要新的持久化文件**：拿到 sessionId，剥掉旋转后缀与前缀，剩下的就是 chatId。

## 设计

新增 `src/session-reverse.ts`：

```ts
/** sessionId → 该会话属于哪个聊天；无法反解时 undefined。 */
export function chatOfSessionId(sessionId: string, scope: SessionScope): string | undefined
```

规则：
1. 先 `baseSessionIdOf()` 去旋转后缀
2. 必须以 `feishu-` 开头，否则返回 undefined
3. 剥前缀，按 scope 取第一段（`:` 之前）——`chat`/`chat-thread`/`chat-sender` 三种都适用，因为 chatId 永远是第一段

接入点：`session/event` 的 `binding === undefined` 分支里，在"外勤镜像"之前插入一次**按需重建绑定**：

```ts
if (binding === undefined) {
  const chatId = chatOfSessionId(session.id, config.sessionScope)
  if (chatId !== undefined && scheduleDriven(session, event)) {
    // 重建绑定（chatType 未知，默认 p2p）
    ...
  }
}
```

**关键约束**：只对 schedule 驱动的轮次重建，不能让任意未绑定会话凭空绑定到某个聊天——那等于把陌生会话的内容推给用户。判据：`user/message` 的 `source.kind === 'schedule'`。

## 验收

1. 单测：`chatOfSessionId` 三种 scope + 旋转后缀 + 非 feishu- 前缀 → 4 类输入
2. 单测：schedule 来源的 user/message 能触发绑定重建；非 schedule 来源不触发
3. 端到端（人工）：重启后到点，飞书收到回复

## 回滚

单文件新增 + `bridge.ts` 一处分支；回滚 = 删该文件与该分支。不触碰既有绑定路径。

## 风险

- **chatType 丢失**：重建的绑定只能用 `p2p`。群聊里提醒回复的渲染在群聊语义下（审批按房间判定）会有差异，但提醒回复本身不带审批，影响有限。要彻底解决需持久化 chatType，那是更大的改动，本轮不做。
- **误绑定**：若判据写错，任意会话都可能推到某个聊天。所以只认 `source.kind === 'schedule'`，且注明该判据来自 `dsh-schedule/lib/index.js:1593` 的 `createUserMessage({source:{kind:"schedule"}})`。
