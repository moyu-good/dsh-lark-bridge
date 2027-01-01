# 设计卡：dsh 0.3.0 适配（dsh-lark-bridge）

> 状态：现行设计 · 2026-12-16 建档 · Side-Peng

## 1. 目的与非目标

**目的**：让桥在 dsh 0.3.0-rc.2 上能装、能起、凭证能跨重启保留、飞书私聊往返可用。

**背景**：

- `engines.dsh` 写死 `>=0.2.1-rc.1 <0.3.0`，0.3.x 装不上。
- 0.3 发布包只带 `src`、不带 `lib/types/*.d.ts`，旧的 `audit-host-contract.mjs` 查不到源码。
- **一个真实的 API 漂移**：0.3 重新提供了 `settings` 服务，但实现是 `SettingsForms`（`describe`/`update`），
  没有旧的 `register()` scope。原代码 `ctx.get('settings')?.register(...)` 落进 catch，
  首配二维码得到的 `appId/appSecret` 只活在进程内存里（日志「当前组合没有 settings 存储」），
  重启即丢。

**非目标**：

- 不重写桥，也不接 0.3 的 SettingsForms 表单——配置继续走 entry config + 共享设置文件。
- 不改 0.2.x 的旧路径（有 `register()` 时仍走 `scope.update`）。

## 2. 架构与数据流

- `engines.dsh` → `>=0.2.1-rc.1 <0.4.0`。
- 运行时探测：`typeof settings?.register === 'function'` → 旧路径（0.2.x）；
  否则凭证写共享文件：

  ```
  onboarding → persist(credentials) → saveAppCredentials()
    → updateSettings() 锁内 read-modify-write
    → $DSH_HOME/dsh-lark-bridge/settings.json
    → 下次启动 readSettings() 覆盖回配置（所有 profile 共用）
  ```

- `audit-host-contract.mjs`：没有 `lib/types/*.d.ts` 时读 `<pkg>/src/**/*.ts`，
  根目录由 `DSH_SRC_ROOT` 给出。

## 3. 契约设计与实现预案

对 0.3.0-rc.2 源码（从安装树导出的 src）做反向排查：21 个镜像方法，唯一缺
`HostSettings.register`——旧 settings-scope API 确实没了，调用改为函数检查。
其余镜像点（`Agent.followup/steer/inject/cancel`、`presets.acquireScope`、
`jobs.events`、`commands.execute` 等）签名保持。

## 4. 失败路径

- 没有旧 `register` 且共享文件写失败 → `saveAppCredentials` 抛错被捕获 → `persist` 返回 false，
  onboarding 仍按「仅本次进程有效」提示，不崩。
- 共享文件损坏 → 走原有 `readSettings` 的隔离逻辑。
- 共享文件里残留旧 `appId` → 与旧行为一致，由操作者 `/bot set` 或清理。

## 5. 测试三层

- 单测：`tests/sync.spec.ts` 新增 `saveAppCredentials` 一条（保留其他键、凭证落盘）。
- 契约：`plugin-contract-test.mjs` 43/0；`typecheck` 0；`vitest` 732/732。
- 真链路：0.3.0-rc.2 desktop profile 内飞书私聊 → 会话建立 → 回复送达（2026-12-16）。

## 6. 变更记录

- 2026-12-16 建档（Side-Peng）：0.3.0-rc.1 → rc.2 适配，0.9.15，
  提交 `feat(dsh): support dsh 0.3.0-rc.2`。
