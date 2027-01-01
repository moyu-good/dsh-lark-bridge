![DSH Lark Bridge · 在飞书派活，在自己的电脑上执行](docs/assets/cover-zh.png)

<p align="center"><a href="README.md">English</a>　·　<b>简体中文</b>　·　<a href="#install">安装</a>　·　<a href="#commands">常用命令</a>　·　<a href="docs/用户手册.md">用户手册</a></p>

<p align="center">
  <a href="https://github.com/moyu-good/dsh-lark-bridge/actions/workflows/ci.yml"><img src="https://github.com/moyu-good/dsh-lark-bridge/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/@moyu-good/dsh-lark-bridge"><img src="https://img.shields.io/npm/v/@moyu-good/dsh-lark-bridge?label=npm" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-BSD--3--Clause-blue" alt="license">
</p>

**DSH Lark Bridge** 把飞书私聊或群聊接到你电脑上的 DeepSeek Harness（DSH）。离开电脑后，你仍能查进度、补充要求、批准或拒绝操作。电脑和 DSH 需要保持在线，无需公网 IP。

> **维护中**　项目以兼容性修复和社区贡献为主。DSH 0.4 用户请看[安装说明](#install)，npm 的 `0.9.14` 仍面向旧版宿主。

## 💬 一次远程开发怎么进行

> 你在路上发现登录页有问题，给机器人发了一条消息。<br>
> “修复登录按钮重复提交的问题，跑相关测试。先别提交代码。”

![示例流程：飞书发送任务，本机请求审批，用户允许一次，测试结果回到聊天](docs/assets/flow-zh.png)

如果操作触发 DSH 的权限检查，审批卡会把决定交给你。你可以拒绝，也可以只允许这一次。回到电脑后，用 `/session` 核对会话 ID 和目录，在共享同一会话库的 DSH Desktop 中继续查看改动。

## 🎛️ 任务运行时，你能做什么

| 你想做的事 | 在飞书怎么操作 |
|---|---|
| 确认项目 | 发 `/ws` 查看目录。用 `/ws use 1` 选择第一项，再发 `/new` 从绑定目录开始。 |
| 临时改方向 | 直接补充要求。默认排队到下一轮，配置 `busyPolicy=steer` 后会在下一步介入。 |
| 停止执行 | 发 `/stop`，再用 `/session` 核对状态。 |
| 找回上次的工作 | 发 `/sessions 登录`，按关键词查找本聊天的历史会话。 |

<details>
<summary>连接方式与多端接续</summary>

本机主动建立 WebSocket 长连接。桥按配置把私聊、群聊、话题或发送者映射到会话，DSH 在绑定的工作目录中执行任务。

![本机桥接架构](docs/assets/architecture.png)

Web 与桌面端共用会话库时可接续工作。多端仲裁按设备、运行形态和配置区分实例。用 `/bot devices` 查看当前状态，同一个端点只启动一个进程。

![多端仲裁示意](docs/assets/arbitration.png)

</details>

<a id="install"></a>

## 📦 安装与版本选择

| 宿主 | DSH Lark Bridge | 来源 |
|---|---|---|
| DSH `0.4.0-rc.2` | `0.9.16-rc.1` | [GitHub 固定提交](https://github.com/moyu-good/dsh-lark-bridge/tree/0f5469754673bf22e3976c7c2655f93e9e4d537e) |
| DSH `>=0.2.1-rc.1 <0.3.0` | `0.9.14` | [npm 已发布版](https://www.npmjs.com/package/@moyu-good/dsh-lark-bridge/v/0.9.14) |

以下命令适用于已安装 DSH `0.4.0-rc.2` 的 Web 配置。先运行 `dsh --version` 核对版本。需要 Git、飞书账号和一个已配置的 DSH 模型。

```sh
dsh plugin --profile web add "github:moyu-good/dsh-lark-bridge#0f5469754673bf22e3976c7c2655f93e9e4d537e"
dsh web
```

首次启动按控制台提示扫码。先限制机器人的可见范围，再用 `senderAllowlist`、`groupAllowlist` 和 `approvers` 指定谁可以派活、在哪些群使用、谁能审批。未绑定会话的进度和文件路径默认不转发。

<details>
<summary>安装被 pnpm 的构建脚本检查拦下？</summary>

核对安装提示中的包名与提交。信任这些依赖后，将下列条目合并到 `~/.dsh/profiles/web/pnpm-workspace.yaml` 的 `allowBuilds` 中，保留原有配置。自定义了 `DSH_HOME` 时请使用对应目录。

```yaml
allowBuilds:
  '@moyu-good/dsh-lark-bridge@https://codeload.github.com/moyu-good/dsh-lark-bridge/tar.gz/0f5469754673bf22e3976c7c2655f93e9e4d537e': true
  protobufjs: true
```

重新执行安装命令，成功后再启动。用 `dsh --profile web --dump-config` 在本机确认出现 `feishu-channel`，不要公开包含凭据的配置输出。

</details>

<a id="commands"></a>

## ⌨️ 先试这三条命令

| 命令 | 用途 |
|---|---|
| `/session` | 核对当前会话、工作目录和模型 |
| `/manual` | 在聊天中打开使用手册 |
| `/bot devices` | 确认哪台设备正在响应 |

<details>
<summary>💬 全部能力</summary>

| | |
|---|---|
| 🗂️ **一会话一 Agent** | `sessionScope`：整个 chat / 话题 thread / 单 sender；会话持久化，重启恢复 |
| 🧠 **原生飞书 CoT** | reasoning 渲染为平台原生「思考中」消息；旧客户端退化为打字机卡片 |
| ✅ **Live Reaction** | 收到 `OK` → 思考 `THINKING` → 完成 `DONE`（失败 `ERROR`），状态互替可配置 |
| 📋 **审批卡片＋决策人留痕** | 点击即决策，谁批的写得清清楚楚 |
| 🎯 **goal/todo 实时卡＋自动续跑** | 阶段变化实时进聊天；`autoResumeGoals`（需手动开启）重启后自动恢复 |
| ✋ **任务中插话** | `busyPolicy`：`queue`（默认）排队等下一轮，`steer` 在下一个 step 边界接管方向、不丢已做的工作，`inject` 只作上下文、不唤醒驱动器 |
| 📦 **压缩透明化** | 「正在压缩…」→ 摘要＋释放 token 数；修剪报告删除条数 |
| 🧑‍💻 **工作流消息** | 仅适用于提供旧版 workflow 事件的宿主。DSH 0.4 已移除此事件源。 |
| 👥 **团队面板** | 宿主跑起多 agent 团队时，一张卡片显示成员、共享任务与队内往来消息，就地刷新 |
| 🔍 **会话历史检索** | `/sessions <关键词>` 对本聊天历史全文搜索 |
| 🌐 **多端接续** | 使用同一会话库时，Web 与桌面端可以查看同一份历史。每个端点只启动一个进程。 |
| 🔄 **账号库交互卡片** | `/bot account` 存/切/忘多个飞书应用凭证，卡片两下切换；共享设置全端生效 |
| 💰 **余额与峰谷感知** | `/balance` 实时查 DeepSeek 余额（分币种、带查询时刻）；提示词内置峰谷时段表，重活自动排半价时段 |
| 🛠️ **飞书原生 agent 工具** | `feishu_notify` 主动发消息、`feishu_drive_*` 用应用云盘当跨设备便签 |
| 🖥️ **面板自愈** | 命令面板由活跃端单写者维护，双语、与实际能力对齐 |
| 🧰 **能力全景** | `/tools` 列出这台机器此刻真能做什么——可见工具与接的 MCP 服务器 |
| 🎙️ **媒体按形态送达** | ogg/opus 录音按语音条、mp4/m4v 视频按视频送达，聊天里直接能播 |
| 🖼️ **图片输入（可选）** | `attachImages` 把聊天图片传给模型 |
| 🕐 **消息时间戳** | showMessageTime（默认开）给每条来信和每条被引用的消息标上本地发送时间；设成 `false` 则原文不动 |
| ⏱️ **时间两头都看得见** | 思考区里每次工具调用带开始的钟点、超过 1 秒的结果带耗时、收尾行点名最慢的一步；同时每轮把「现在几点、距上一轮多久」交给模型——隔八小时的「继续」和隔三分钟的「继续」不是同一个指令 |
| 📎 **文件发送** | Agent 的 `send_file` 带 caption 投递到聊天（本地目录默认拒绝） |
| 🔒 **授权窄化** | `senderAllowlist` / `groupAllowlist` / `approvers` |
| ⏰ **定时提醒** | `/schedules` 视图（模型侧工具需组合 `@deepseek-ai/dsh-schedule`） |
| ⚙️ **后台任务通知** | `run_in_background` 任务结束时播报结果 |
| 🧩 **Skill 生态面板** | `/skills` 列出可用 skills，`/skills <name>` 看详情 |
| 🤖 **模型切换** | `/model <provider>/<model>` 走宿主 `saveSelection`，持久生效 |
| 🖥️ **PC 能力补齐** | 组合 `dsh-terminal*` / `code-runtime-worker-thread` / `dsh-mcp-client` → PTY 终端、Code Mode、外部 MCP |
| 🗺️ **工作区可见** | `/ws` 列出已注册工作区并标记新会话落点 |
| 🔑 **扫码注册** | 首次启动打印二维码，扫码即建应用 |
| 🧩 **外部台账钩子** | `chronicleEndpoint`：每条被受理的**入站用户消息** POST 一次（载荷只有 `source`/`text`/`chatId`；桥自己的回复不入台账） |

</details>

<details>
<summary>⌨️ 斜杠命令</summary>

在聊天里发 `/help` 看实时列表。

| 命令 | 说明 |
|---|---|
| `/stop` | 取消当前任务 |
| `/new` | 新开会话（`/clear` 是同义命令） |
| `/manual` | 完整使用说明（新人从这里开始） |
| `/sessions` | 本聊天会话历史检索 |
| `/session` | 当前这个会话的全部事实：id、目录、实际在用的模型路由、日志规模、上下文 token 与距提醒线、模式与忙时策略 |
| `/balance` | 查 DeepSeek 余额（含当前峰谷档） |
| `/tools` | 运行时查看/禁用/恢复工具 |
| `/skills` | 查看 skills / 某个 skill 详情 |
| `/model` | 查看/切换默认模型（只对切换之后新建的会话生效） |
| `/think` | 查看/设置**本会话**的思考强度（对下一步请求即生效） |
| `/config` | 桥的当前配置 |
| `/plugins` | 查看已部署的插件及运行状态 |
| `/ws` | 查看已注册工作区 |
| `/jobs` | 本会话后台任务 |
| `/schedules` | 本聊天定时提醒 |
| `/context` | 当前上下文 token 压力 |
| `/audit` | 本会话操作审计摘要 |
| `/feedback` | 给上一条回答评分 |
| `/preset` | 查看/切换 agent 模式（standard / code / minimal / cordis） |
| `/permission` | 查看/切换权限模式（宿主） |
| `/goal` | 查看/设置目标（宿主） |
| `/plan` | 进入/退出计划模式（宿主） |
| `/compact` | 压缩较早对话历史（宿主） |
| `/bot` | 桥管理：状态/设置/账号/插件同步/设备 |
| `/restart` | 重启服务进程（需部署侧配置） |
| `/help` | 显示本列表 |

**`/bot` 子命令**：`set` / `unset` / `peers` / `sync-plugins` / `account`（save·use·forget，交互卡片）/ `export` / `import` / `devices` / `retire` / `activate` / `name`。

面板描述与 help 文案按平台自动双语；`locale: zh|en` 可强制指定。它不影响 agent 说了什么。

</details>

<details>
<summary>⚙️ 配置速查与必需权限</summary>

| 字段 | 默认 | 含义 |
|---|---|---|
| `appId`、`appSecret` | 首次扫码注册 | 飞书/Lark 应用凭证（可 `/bot set` 进共享设置全端生效） |
| `cwd` | 宿主进程 cwd | 会话 Agent 的工作目录 |
| `provider`、`model` | 宿主默认 | 会话 Agent 的模型路由 |
| `output` | `cot` | 原生思考消息 vs 打字机卡片 |
| `requireMention` | `true` | 群聊仅被 @ 时响应 |
| `outbound.allowedFileDirs` | 未配置=禁用 | `send_file` 允许读取的本地目录 |
| `chronicleEndpoint` | `''` | 可选：每条被受理的入站用户消息 POST 一次 |
| `announceSubagents` | `true` | 派出子代理时在聊天里播报一行 |
| `mirrorExternalSessions` | `false` | 开启后，向所有已绑定聊天转发外部会话进度及交付文件路径。进度每个会话最多每分钟一次。 |
| `autoResumeGoals` | `false` | 重启后自动续跑活跃 goal——默认关，要自己打开 |
| `provideSessionController` | `false` | 为 `dsh-schedule` 补上它要的 `sessionController` 服务；profile 里有 Web 那套时保持关闭 |
| `restartCommand` | 未配置 → `/restart` 不可用 | 重启宿主的命令；2.5 秒后在脱离父进程的子进程里执行（POSIX 用 `sh`，Windows 用 PowerShell） |

凭据三层解析（后者覆盖前者）：bundle patch 配置 → settings 文档插件区 → 首次扫码注册。

<details>
<summary>应用必需权限（手动建应用时）</summary>

| 权限 | 用途 |
|---|---|
| `application:app_slash_command`（read + write） | 斜杠面板——缺它同步报 `99991672` |
| `im:message` / `im:message:readonly` | 发送/读取消息 |
| `im:message.receive_v1` 事件 | 接收消息（事件与回调 → 长连接） |
| `im:resource` | 上传图片和文件 |
| `im:chat:read` | 群信息 |
| `im:message.reactions:read` / `write_only` | reaction 反馈 |
| **`drive:drive`**（或云空间读写） | `/bot export --to-feishu`、`feishu_drive_*` 工具、云端仲裁 |

扫码注册自动授予；手动创建的应用加完权限必须**发布新版本**。面板同步在会话 create/resume 时触发——开通后给 bot 发条消息即可。

</details>

</details>

<details>
<summary>📦 换机迁移</summary>

桥自带迁移路径。旧机上：

```text
/bot export include-secrets --to-feishu   # 直传应用自己的飞书云空间
/bot export include-secrets               # 或本地文件，凭证掩码
```

飞书路线零拷贝：文件落在应用自己的云空间（仅本应用可见），新机直接 `/bot import --from-feishu` 拉取。本地文件路线则把打印出的文件拷到新机同路径，按快速开始装好插件后：

```text
/bot import                       # 预览：将写入的设置 + 装包计划 + 提醒
/bot import apply                 # 执行（云端槽位加 --from-feishu）
```

带得走的：共享设置与各 profile 插件清单。永不带走的：peer 心跳、control token、`node_modules`、会话历史。

会话历史在 `~/.dsh`（上游管理）。要带走，**只拷会话目录**：

```text
~/.dsh/sessions/     # 会话本体
~/.dsh/storages/     # 会话投影缓存与工作区索引
```

**不要整目录拷 `~/.dsh`。** `~/.dsh/dsh-lark-bridge/device-state.json` 记着本机的 `deviceId` 与退位标记：拷过去会让新机顶着旧机的身份（两台机器抢同一个聊天），还可能把退位标记一并带走——新机开机后每条消息只回一行提示，不再驱动 agent。

**设备生命周期** —— 每台机器首启生成稳定 `deviceId`，`/bot devices` 看台账。旧机不用手动停：`/bot retire` 即退位（后续消息只回一行提示、不再驱动 agent），`/bot activate` 重新启用。每台在线端每分钟续写心跳；活跃端掉线超时后，端键最小的新鲜端在下一条消息自动当选。`/bot name <可读名>` 给设备起台账显示名。

</details>

<details>
<summary>❓ FAQ</summary>

<details>
<summary>需要公网 IP 或 webhook 吗？</summary>

不需要。传输是 WebSocket 长连接；应用需使用长连接事件订阅方式（自建应用）。

</details>

<details>
<summary>我同时开着 DSH Desktop 和 web 宿主，会双回复吗？</summary>

可能。用 `/bot devices` 检查活跃端。相同设备、运行形态和配置下的两个进程拥有同一个端点标识，仲裁无法区分它们。每个端点只保留一个进程。

</details>

<details>
<summary>支持什么模型？</summary>

你的 dsh 部署能路由的都行——桥与模型无关，`/model` 运行时可切。

</details>

<details>
<summary>Agent 说发了文件但没收到？</summary>

文件发送默认拒绝：先配 `outbound.allowedFileDirs`。URL 和原始 buffer 始终可用。

</details>

<details>
<summary>浏览器直接打开 web 控制台报 401？</summary>

每次启动都会重新生成 token，没有 cookie 的浏览器自然 401。先把启动日志里 `http://127.0.0.1:18787/?token=…` 那整行打开一次——会种下长效 cookie，之后裸地址即可。

</details>

<details>
<summary>重启后斜杠面板空了/少了？</summary>

启动只注册常量命令；完整面板在会话第一条消息时同步（多端舰队里由**活跃端**单写，待命端不抢）。给 bot 发句话即可。仍为空就查 `application:app_slash_command` 权限并发布应用版本。

</details>

<details>
<summary>怎么换绑另一个飞书应用？</summary>

`/bot account save <名字>` 存档当前凭证，之后 `/bot account` 点卡片「使用」即切换，`/restart`（web）或重启 Desktop 生效。支持多套凭证并存。

</details>

<details>
<summary>重启会丢什么？</summary>

会话从日志恢复；权限与模式选择随会话状态保留。活跃 goal 只有在设了 `autoResumeGoals: true` 时才会续跑（默认关）。

</details>

</details>

<details>
<summary>⚠️ 已知限制</summary>

- **Desktop 形态暂缺提问卡。** `hostQuestions` 在 `desktop` 运行形态下没有提供方，提问卡降级；`web` 形态不受影响。
- **传输级配置启动时读一次。** 凭证、`requireMention`、白名单改动需重启；其余配置由 dsh 的 Config-only HMR 自动生效（`/config` 看当前值）。
- **长连接中断期间到达的事件不重放**（传输层无游标）；出站由 replay 队列兜底。
- **`schedule_*` 模型工具** 需要在 profile 里组合 `@deepseek-ai/dsh-schedule`。
- **文件发送默认拒绝** —— 目录必须先写进 `outbound.allowedFileDirs`。
- **同一个 endpoint key 上的两个进程会同时回话。** 仲裁比的是端键（`deviceId` + `form` + `profile`）；同一台机器、同一个 profile 上同时跑 `dsh web` 和裸 CLI，两者算出来是同一个键，彼此都不认为对方是竞争者。一个 profile 只跑一个宿主进程。

</details>

## 🧩 围绕它做开发

三条不变式让这个仓库长期可维护：

1. **嫁接桥，不重集成** —— 桥只做消息归一化；一切能力来自官方 opt-in 的 dsh 插件家族，在你的 profile 里组合即可。桥零改动 = 上游发新功能零升级成本。
2. **一切走宿主服务契约** —— `agents` / `agentPresets` / `approval` / `goals` / `settings`…，只依赖已发布的包，自包含。
3. **凡改动先立设计卡** —— 见 [`docs/design/`](docs/design/README.md)。

仓库地图、分支与 MR 流程、版本与升级策略，都在 **[CONTRIBUTING.md](CONTRIBUTING.md)**。CI 每次 push 都跑这几道门：

```sh
pnpm hygiene                    # 仓库卫生（部署专有词只留在本机）
pnpm test                       # 740 条测试 / 75 个 spec 文件
pnpm contract-test              # 43 条宿主契约检查
pnpm contract-drift             # 对上游 dsh master 的漂移检查
node scripts/check-readme-parity.mjs   # 两份 README 保持同构
```

测试在 `tests/` —— vitest 套件（75 个），含 harness 注入式假件。升级引擎前后各跑一次 `pnpm contract-drift`——桥所镜像的宿主接缝一旦挪位，它会红。

## 🤝 参与

- **[CONTRIBUTING.md](CONTRIBUTING.md)** —— 怎么把改动合进来。
- **[SECURITY.md](SECURITY.md)** —— 怎么报漏洞。**别开公开 issue**。
- **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)** —— 这里的人与人之间怎么相处。
- **Issue 模板** —— [`.github/ISSUE_TEMPLATE`](.github/ISSUE_TEMPLATE)。填了环境信息的那份回得更快。


## 📄 许可

BSD-3-Clause。架构启发自 [dsh-lark](https://github.com/Roy-oss1/dsh-lark)（同为 BSD-3-Clause）。
