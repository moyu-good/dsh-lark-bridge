![DSH Lark Bridge · Send from chat and run on your computer](docs/assets/cover-en.png)

<p align="center"><b>English</b>　·　<a href="README.zh.md">简体中文 · 云鹊桥</a>　·　<a href="#install">Install</a>　·　<a href="#commands">Commands</a>　·　<a href="docs/用户手册.md">Guide in Chinese</a></p>

<p align="center">
  <a href="https://github.com/moyu-good/dsh-lark-bridge/actions/workflows/ci.yml"><img src="https://github.com/moyu-good/dsh-lark-bridge/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://www.npmjs.com/package/@moyu-good/dsh-lark-bridge"><img src="https://img.shields.io/npm/v/@moyu-good/dsh-lark-bridge?label=npm" alt="npm"></a>
  <img src="https://img.shields.io/badge/license-BSD--3--Clause-blue" alt="license">
</p>

**DSH Lark Bridge** connects a Feishu or Lark chat to DeepSeek Harness (DSH) on your computer. Check progress, change direction and approve or reject actions from your phone. Keep your computer and DSH online. No public IP is required.

> **Maintenance mode** · Compatibility fixes and community contributions are welcome. For DSH 0.4, follow the [installation guide](#install). The npm release `0.9.14` targets older hosts.

## 💬 A task from your phone

> You spot a login bug on the way home and message your bot.<br>
> “Fix the double submission on the login page. Run the related tests and leave the changes uncommitted.”

![Example flow from chat to a local task, a one-time approval and test results](docs/assets/flow-en.png)

When a step requires permission, an approval card lets you decline or allow it once. Back at your desk, use `/session` to check the session ID and directory. Open the same session in DSH Desktop when both hosts share a session store.

## 🎛️ While the task runs

| Goal | In chat |
|---|---|
| Check the project | List directories with `/ws`. Pick the first with `/ws use 1`, then run `/new` in the bound directory. |
| Change direction | Send a follow-up. It queues by default. With `busyPolicy=steer` it takes effect at the next step boundary. |
| Stop the task | Send `/stop`, then inspect the state with `/session`. |
| Find earlier work | Search this chat’s session history with `/sessions login`. |

<details>
<summary>Connection and multi-device setup</summary>

The bridge opens an outbound WebSocket. It maps conversations to DSH sessions by chat, thread or sender. DSH runs each task in its bound directory.

![Local bridge architecture](docs/assets/architecture.png)

Web and Desktop can share a session store. Arbitration distinguishes endpoints by device, runtime form and profile. Use `/bot devices` to check the active endpoint and run only one process per endpoint.

![Endpoint arbitration](docs/assets/arbitration.png)

</details>

<a id="install"></a>

## 📦 Installation and compatibility

| Host | Bridge | Source |
|---|---|---|
| DSH `0.4.0-rc.2` | `0.9.16-rc.1` | [Pinned GitHub revision](https://github.com/moyu-good/dsh-lark-bridge/tree/0f5469754673bf22e3976c7c2655f93e9e4d537e) |
| DSH `>=0.2.1-rc.1 <0.3.0` | `0.9.14` | [Published npm release](https://www.npmjs.com/package/@moyu-good/dsh-lark-bridge/v/0.9.14) |

These commands target the Web profile on an installed DSH `0.4.0-rc.2`. Check with `dsh --version` first. You’ll need Git, a Feishu or Lark account and a configured DSH model.

```sh
dsh plugin --profile web add "github:moyu-good/dsh-lark-bridge#0f5469754673bf22e3976c7c2655f93e9e4d537e"
dsh web
```

Follow the QR prompt on first launch. Limit the app’s visibility before use. Configure `senderAllowlist`, `groupAllowlist` and `approvers` to control who can send tasks, which groups can use the bot and who can approve actions. Unbound session progress and file paths stay private by default.

<details>
<summary>Did pnpm block a build script?</summary>

Check the package and commit in the prompt. If you trust these dependencies, merge the entries below into `allowBuilds` in `~/.dsh/profiles/web/pnpm-workspace.yaml`. Keep any existing entries. If you set `DSH_HOME`, use that directory instead.

```yaml
allowBuilds:
  '@moyu-good/dsh-lark-bridge@https://codeload.github.com/moyu-good/dsh-lark-bridge/tar.gz/0f5469754673bf22e3976c7c2655f93e9e4d537e': true
  protobufjs: true
```

Repeat the install command, then start the host. Look for `feishu-channel` in `dsh --profile web --dump-config` locally. Keep configuration output private because it can contain credentials.

</details>

<a id="commands"></a>

## ⌨️ Three commands to try first

| Command | Purpose |
|---|---|
| `/session` | Check the session, directory and model |
| `/manual` | Open the guide in chat |
| `/bot devices` | Identify the responding device |

<details>
<summary>💬 All capabilities</summary>

| | |
|---|---|
| 🗂️ **One agent per conversation** | `sessionScope`: whole chat / topic thread / single sender; sessions persist across restarts |
| 🧠 **Native Feishu CoT** | Reasoning renders as the platform's own thinking message (`cot`), typewriter card fallback (`stream`) |
| ✅ **Live reactions** | `OK` → `THINKING` → `DONE`/`ERROR`, states replace each other, configurable |
| 📋 **Approval cards + decider trail** | Click to decide; who decided is written back |
| 🎯 **Live goal / todo cards + auto-resume** | Phase changes stream into chat; `autoResumeGoals` (opt-in) re-arms after restarts |
| ✋ **Mid-turn steering** | `busyPolicy`: `queue` (default) waits its turn, `steer` takes over at the next step boundary without discarding the work, `inject` adds context without waking the driver |
| 📦 **Compaction transparency** | "Compacting…" → summary + released tokens; prunes report trimmed count |
| 🧑‍💻 **Workflow events** | Available on legacy hosts that emit workflow events. DSH 0.4 removed this event source. |
| 👥 **Team panel** | When the host runs a team, one card shows the members, shared tasks and messages between them, updated in place |
| 🔍 **Session history search** | `/sessions <keyword>` full-text search over this chat's stored history |
| 🌐 **Shared sessions** | Web and Desktop can access the same history when configured with the same store. Run one process per endpoint. |
| 🔄 **Interactive account switcher** | `/bot account` stores/switches/forgets Feishu-app credentials from a card; shared settings push it to every surface |
| 💰 **Balance & peak/off-peak awareness** | `/balance` live DeepSeek balance (per currency, timestamped); the prompt embeds the tariff table so batch work lands in half-price windows |
| 🛠️ **Native Feishu agent tools** | `feishu_notify` proactive messages, `feishu_drive_*` cloud-drive scratchpad reachable from any device |
| 🖥️ **Self-healing slash panel** | The panel has a single writer (the arbitration-active endpoint), bilingual, kept in step with what actually runs |
| 🧰 **Capability inventory** | `/tools` lists what this deployment can actually do — the visible tools and the MCP servers it talks to |
| 🎙️ **Media delivered in kind** | An ogg/opus recording arrives as a voice note, an mp4/m4v clip as a video — playable in the chat, not a download link |
| 🖼️ **Image input (opt-in)** | `attachImages` passes chat images to the model |
| 🕐 **Message timestamps** | showMessageTime (default on) stamps each inbound message and each quoted message with its local send time; set it to `false` to leave the text alone |
| ⏱️ **Time is visible, both ways** | Every tool call in the thinking process carries the clock time it started and every result over 1s carries its elapsed time; the closing line names the slowest step. The model is told each turn's current time and how long the chat had been quiet — so "继续" after eight hours and "继续" after three minutes are not the same instruction |
| 📎 **File delivery** | Agent `send_file` delivers artifacts with caption (default-deny local dirs) |
| 🔒 **Authorization narrowing** | `senderAllowlist` / `groupAllowlist` / `approvers` |
| ⏰ **Scheduled reminders** | `/schedules` view (compose `@deepseek-ai/dsh-schedule` for the model-side tools) |
| ⚙️ **Background job notifications** | `run_in_background` jobs announce their terminal outcome |
| 🧩 **Skill ecosystem surface** | `/skills` lists workspace skills, `/skills <name>` peeks at one |
| 🤖 **Model switching** | `/model <provider>/<model>` through the host `saveSelection` seam (persistent) |
| 🖥️ **PC-parity tooling** | Compose `dsh-terminal*` / `code-runtime-worker-thread` / `dsh-mcp-client` → persistent PTY, Code Mode, external MCP servers |
| 🗺️ **Workspace visibility** | `/ws` lists workspaces and marks where new sessions land |
| 🔑 **QR onboarding** | First boot prints a QR; scanning creates the app with event subscription |
| 🧩 **Chronicle hook** | `chronicleEndpoint`: fire-and-forget POST per accepted inbound **user** message (`source`/`text`/`chatId`); the bridge's replies never go to the ledger |

</details>

<details>
<summary>⌨️ Slash commands</summary>

Type `/help` in the chat for the live list.

| Command | Description |
|---|---|
| `/stop` | Cancel the running turn |
| `/new` | Start a new session (`/clear` is an alias) |
| `/manual` | The full user guide (start here if you're new) |
| `/sessions` | Search this chat's session history |
| `/session` | Everything about the session this chat is talking to: id, directory, the model route actually used, log size, context tokens and distance to the warning line, preset and busy policy |
| `/balance` | DeepSeek API balance, with the live peak/off-peak phase |
| `/tools` | View / deny / allow tools at runtime |
| `/skills` | List skills, or peek at one |
| `/model` | View / switch the default model (reaches sessions created after the switch) |
| `/think` | View / change THIS session's reasoning effort — applies to the next request |
| `/config` | The bridge's live configuration |
| `/plugins` | List deployed plugins and status |
| `/ws` | List registered workspaces |
| `/jobs` | This chat's background jobs |
| `/schedules` | This chat's scheduled reminders |
| `/context` | Current context token pressure |
| `/audit` | Operation audit summary |
| `/feedback` | Rate the last answer |
| `/preset` | View / switch agent preset (standard / code / minimal / cordis) |
| `/permission` | View / switch permission mode (host) |
| `/goal` | View / set the goal (host) |
| `/plan` | Enter / leave plan mode (host) |
| `/compact` | Compact older history (host) |
| `/bot` | Bridge admin: status, settings, accounts, plugin sync, devices |
| `/restart` | Restart the host process (only when the deployment wires it) |
| `/help` | Show the listing |

Set `locale: zh|en` to pin the slash-panel and help wording; otherwise it follows the platform domain. It does not translate what the agent says.

**`/bot` subcommands**: `set` / `unset` / `peers` / `sync-plugins` / `account` (save·use·forget, interactive card) / `export` / `import` / `devices` / `retire` / `activate` / `name`.

</details>

<details>
<summary>⚙️ Configuration & required permissions</summary>

| Field | Default | Meaning |
|---|---|---|
| `appId`, `appSecret` | first-boot QR registration | Feishu/Lark app credentials |
| `cwd` | host process cwd | Absolute workspace directory for chat agents |
| `provider`, `model` | host default | Model routing for chat agents |
| `output` | `cot` | Native thinking message vs typewriter card |
| `requireMention` | `true` | In groups, respond only when @-mentioned |
| `outbound.allowedFileDirs` | unset → disabled | Local dirs `send_file` may read from |
| `chronicleEndpoint` | `''` | Optional external ledger: one POST per accepted inbound user message |
| `announceSubagents` | `true` | Announce a delegation in the chat when it is made |
| `mirrorExternalSessions` | `false` | Opt in to sharing external progress and deliverable paths with every bound chat. Progress is limited to one update per session per minute. |
| `autoResumeGoals` | `false` | Re-arm an active goal after a restart — off unless you turn it on |
| `provideSessionController` | `false` | Supply the `sessionController` service `dsh-schedule` needs when the profile has no Web bundle; leave off on a profile that composes one |
| `restartCommand` | unset → `/restart` unavailable | Command that restarts the host; runs in a detached child after 2.5 s (POSIX `sh`, Windows PowerShell) |

Credentials resolve in three layers: bundle patch config → settings document plugin section → first-boot QR registration.

<details>
<summary>Required app scopes (manual app creation only)</summary>

| Scope | Needed for |
|---|---|
| `application:app_slash_command` (read + write) | Slash panel — without it sync fails with `99991672` |
| `im:message` / `im:message:readonly` | Send / read messages |
| `im:message.receive_v1` event | Receive messages (Events → long connection) |
| `im:resource` | Upload images and files |
| `im:chat:read` | Group info |
| `im:message.reactions:read` / `write_only` | Reaction feedback |
| **`drive:drive`** | `/bot export --to-feishu`, `feishu_drive_*`, cloud arbitration |

QR onboarding grants these automatically; manually created apps must publish a new version after adding scopes. Panel sync runs on session create/resume — send the bot one message after granting.

</details>

</details>

<details>
<summary>📦 Moving to a new machine</summary>

The bridge carries its own migration path. On the old machine:

```text
/bot export include-secrets --to-feishu   # uploads to the app's own Feishu drive
/bot export include-secrets               # or a local file, credentials masked
```

The Feishu route needs no copying: the file lands in the app's own cloud space, and the new machine pulls it with `/bot import --from-feishu`. For the local route, copy the printed file to the same path on the new machine, install the plugin there, then:

```text
/bot import                       # preview: settings + plugin plan + warnings
/bot import apply                 # execute (add --from-feishu for the cloud slot)
```

What travels: shared settings and per-profile plugin lists. What never travels: peer heartbeats, control tokens, `node_modules`, session history.

Session history lives under `~/.dsh`. To carry it across, copy the session directories **only**:

```text
~/.dsh/sessions/     # the conversations themselves
~/.dsh/storages/     # session projection cache and workspace index
```

**Do not copy the whole of `~/.dsh`.** `~/.dsh/dsh-lark-bridge/device-state.json` holds this machine's `deviceId` and its retired flag — a copy would give the new machine the old machine's identity (both would answer the same chat) and could carry the retired flag along.

**Device lifecycle** — every machine mints a stable `deviceId` on first boot; `/bot devices` shows the roster. Instead of stopping the old service by hand, retire it: `/bot retire` puts it out of the reply path (messages get a one-line notice, not an agent turn); `/bot activate` brings it back. Every live machine renews its presence each minute, and if the active one goes silent, the freshest endpoint with the lowest endpoint key wins the election on the next inbound message. `/bot name <readable-name>` names a device for the roster.

</details>

<details>
<summary>❓ FAQ</summary>

<details>
<summary>Do I need a public IP or webhook?</summary>

No. The transport is a WebSocket long connection; the app must use long-connection event subscription (self-built app).

</details>

<details>
<summary>I have DSH Desktop and the web host — will they both answer?</summary>

They can. Check `/bot devices`. Two processes with the same device, runtime form and profile share one endpoint key, so arbitration cannot distinguish them. Keep one process per endpoint.

</details>

<details>
<summary>Which models work?</summary>

Any model routable by your dsh deployment — the bridge is model-agnostic, and `/model` switches at runtime.

</details>

<details>
<summary>The agent says it sent a file but nothing arrives</summary>

File delivery is default-deny: configure `outbound.allowedFileDirs`. URLs and raw buffers always work.

</details>

<details>
<summary>The web console returns 401 when I open it directly</summary>

Each launch mints a new token, so a browser without the cookie gets 401. Open the full `http://127.0.0.1:18787/?token=…` URL the launcher prints once — that sets a long-lived cookie, after which the plain address works.

</details>

<details>
<summary>The slash panel is empty or partial after a restart</summary>

Boot registers constant commands; the full panel sync runs on the first message of a session. Send the bot anything. If it stays empty, check the `application:app_slash_command` scope and publish an app version.

</details>

<details>
<summary>How do I switch to a different Feishu app?</summary>

`/bot account save <name>` archives the current credentials; later `/bot account` and tap **Use** on the card, then `/restart` (web) or restart Desktop. Multiple credential sets can live side by side.

</details>

<details>
<summary>What survives a restart?</summary>

Sessions resume from their logs; permission and preset choices ride with the session state. Active goals re-arm only if you set `autoResumeGoals: true` (it defaults to false).

</details>

</details>

<details>
<summary>⚠️ Known limitations</summary>

- **The desktop form lacks question cards.** `hostQuestions` is not available in the `desktop` runtime form; the `web` form is unaffected.
- **Transport-level config is read once at startup.** Credentials, `requireMention` and allowlists need a restart; other config edits hot-reload via dsh's Config-only HMR (`/config` shows live values).
- **Events during a long-connection outage are not replayed** (no cursor); outbound sends are queued by the replay port.
- **`schedule_*` model tools** need `@deepseek-ai/dsh-schedule` composed in your profile.
- **File sending is deny-by-default** — directories must be listed in outbound.allowedFileDirs first. A refused send now says so in the chat instead of leaving only a caption behind.
- **How much of a long thing reaches the chat is a budget, not a constant** — tool results, tool arguments, mid-turn messages, quotes, job-output tails, approval-card arguments and /skills previews all read from the limits section; the defaults are sized for a working session, and every cap is adjustable.
- **Two processes sharing one endpoint key will both answer.** Arbitration compares the endpoint key (`deviceId` + `form` + `profile`); a `dsh web` process and a bare CLI process on the same machine and profile produce the same key, so neither sees the other as a rival. Run one host process per profile.

</details>

## 🧩 Extend it

Three invariants keep the bridge maintainable:

1. **Grafted channel, not re-integration** — the bridge only normalizes messages; every capability comes from official opt-in dsh plugin families composed in your profile. Zero bridge code = zero upgrade cost when upstream ships features.
2. **Everything through host service contracts** — `agents`, `agentPresets`, `approval`, `goals`, `settings`… self-contained against published packages only.
3. **Every change archives a design card first** — see [`docs/design/`](docs/design/README.md).

Repo map, the branch/MR flow and the version policy live in **[CONTRIBUTING.md](CONTRIBUTING.md)**. The gates CI runs on every push:

```sh
pnpm hygiene                    # repo hygiene (deployment terms stay local)
pnpm test                       # 740 tests in 75 spec files
pnpm contract-test              # 43 host-contract checks
pnpm contract-drift             # drift check against upstream dsh master
node scripts/check-readme-parity.mjs   # the two READMEs stay in step
```

The suite lives in `tests/` — vitest suites (75), including harness-based fakes. Upgrading the harness: run `pnpm contract-drift` before and after — it fails when a host seam the bridge mirrors has moved.

## 🤝 Contributing

- **[CONTRIBUTING.md](CONTRIBUTING.md)** — how to get a change in.
- **[SECURITY.md](SECURITY.md)** — how to report a vulnerability. Please do not open a public issue for it.
- **[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)** — how people are expected to treat each other here.
- **Issue templates** — under [.github/ISSUE_TEMPLATE](.github/ISSUE_TEMPLATE). A report that fills in the environment section is answered faster.


## 📄 License

BSD-3-Clause. Architecture inspired by [dsh-lark](https://github.com/Roy-oss1/dsh-lark) (also BSD-3-Clause).
