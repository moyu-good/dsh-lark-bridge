/**
 * Runtime boundary and Cordis activation for the plugin.
 * @module dsh-lark-bridge/runtime
 */

import os from 'node:os'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createLarkChannel, registerApp } from '@larksuite/channel'
import type { LarkChannelOptions, PolicyConfig } from '@larksuite/channel'
import type { Context } from '@deepseek-ai/cordis'
import { Config, resolveConfig } from './config.ts'
import type { ResolvedConfig } from './config.ts'
import { installBridge, type ChannelPort } from './bridge.ts'
import { scheduleRestartNotice } from './restart-notice.ts'
import type { CotEvent, CotHandle } from './cot.ts'
import type { PanelCommand } from './slash-panel.ts'
import { beginOnboarding } from './onboarding.ts'
import type { LarkCredentials, OnboardedApp, RegisterAppPort } from './onboarding.ts'
import { describeAuthorization, resolveAuthorization } from './authorization.ts'
import { setSyncContext } from './sync/bot-command.ts'
import { readSettings, saveAppCredentials } from './sync/settings-store.ts'
import { startControlApi } from './sync/control-api.ts'
import { heartbeat, selfEntry } from './sync/peers.ts'
import { detectRuntimeForm, defaultProfileFor } from './form.ts'
import type { Authorization } from './authorization.ts'
import type { HostLoader, HostSettings } from './host.ts'

/** Resolved configuration whose credentials are present; the transport can be built. */
export type ChannelConfig = ResolvedConfig & LarkCredentials

/** The app-config endpoint for the bot's slash-command panel; the SDK has no method for it. */
const SLASH_COMMAND_API = '/open-apis/application/v7/app_slash_commands'

/**
 * The thinking-process endpoint: `POST` opens one, `PUT` appends events, and a
 * terminal `RUN_FINISHED` closes it without a further call.
 */
const COT_API = '/open-apis/im/v1/message_cot'

/** The user-settings namespace holding this plugin's section (onboarded credentials included). */
const SETTINGS_NAMESPACE = 'dsh-lark-bridge'

/**
 * Every reaction call is bounded.
 *
 * Reactions are cosmetic — they tell the user the message landed. They must
 * never be able to hold up the turn, and the carrier gives no deadline of its
 * own. A stalled reaction call happens to sit BEFORE the first instrumented
 * stage of the inbound handler, so when it hangs the message is acknowledged
 * and then nothing happens at all: no reply, no error, no diagnostic.
 */
const REACTION_TIMEOUT_MS = 10_000

/**
 * Race a promise against a deadline.
 * @param work - the carrier call to bound.
 * @param ms - how long it may take before it is abandoned.
 * @param what - name used in the timeout error.
 * @returns the call's result, or a rejection at the deadline.
 */
function withDeadline<T>(work: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`dsh-lark-bridge: ${what} timed out after ${ms}ms`)),
      ms,
    )
    timer.unref?.()
    work.then(
      value => { clearTimeout(timer); resolve(value) },
      error => { clearTimeout(timer); reject(error) },
    )
  })
}

/**
 * Narrow a resolved configuration to one carrying live credentials.
 * @param config - resolved plugin configuration.
 * @returns whether both credential fields are non-empty strings.
 */
function hasCredentials(config: ResolvedConfig): config is ChannelConfig {
  return typeof config.appId === 'string' && config.appId !== ''
    && typeof config.appSecret === 'string' && config.appSecret !== ''
}

/**
 * Create the production Lark transport from resolved configuration.
 * @param config - resolved plugin configuration with credentials.
 * @returns the real `@larksuite/channel` client behind the bridge's port surface.
 */
export function createLarkChannelPort(config: ChannelConfig, authorization: Authorization): ChannelPort {
  // Transport-level defense in depth. The plugin's own inbound check is the
  // authority (it runs where the agent is driven), but leaving the transport at
  // its `dmMode: 'open'` default would let unauthorized traffic reach this
  // process at all — and an allowlist the transport enforces never depends on
  // this plugin's handler being reached.
  const policy: PolicyConfig = { requireMention: config.requireMention }
  // Only narrow when a deployment asked to. Who may open a conversation with
  // the bot at all is the app's visibility scope, set in the developer console;
  // restricting again here by default would duplicate that decision.
  if (authorization.directSenders.size > 0) {
    policy.dmMode = 'allowlist'
    policy.dmAllowlist = [...authorization.directSenders]
  }
  if (config.groupAllowlist.length > 0) policy.groupAllowlist = config.groupAllowlist
  const options: LarkChannelOptions = {
    appId: config.appId,
    appSecret: config.appSecret,
    policy,
    source: 'dsh-lark-bridge',
    // 让 SDK 把发送者的名字填进 `NormalizedMessage.senderName`。
    //
    // 这一项默认关。关着的时候，群聊里每条消息的前缀和每个引用块的署名都退回成
    // `ou_…` 这种 id——模型分不清"谁说的"，人在群里也认不出自己刚说的话被谁引用。
    // SDK 会按会话缓存一次人员表（`getChatMembers`），所以代价是每个群一次请求，
    // 不是每条消息一次，且失败时自然退回 id，不会让消息丢掉。
    resolveSenderNames: true,
  }
  if (config.domain !== undefined) options.domain = config.domain
  // Local file delivery is default-deny at the transport: a filesystem-path
  // file source (e.g. a generated HTML file) is rejected unless the operator
  // allowed its directory via `outbound.allowedFileDirs`. Pass the resolved
  // allowlist through so `send_file` actually works for generated artifacts.
  if (config.outbound?.allowedFileDirs !== undefined) {
    options.outbound = { allowedFileDirs: config.outbound.allowedFileDirs }
  }
  // App-level keepalive watchdog: the SDK pings, but a connection that looks
  // alive while quietly stuck (half-open socket, zombie network) otherwise
  // sits silent forever. The watchdog probes and force-reconnects; only an
  // unrecoverable state fires the callback, so a chat that cannot reach the
  // bot has a paper trail instead of silence.
  options.keepalive = {
    enabled: true,
    intervalMs: 15_000,
    onUnrecoverable: (error) => {
      const detail = error instanceof Error ? error.message : String(error)
      process.stderr.write(`dsh-lark-bridge: connection unrecoverable — restarting the process is likely needed: ${detail}\n`)
    },
  }
  const channel = createLarkChannel(options)
  // The transport's own reaction methods must be captured BEFORE the
  // Object.assign below shadows them with the port wrappers: a wrapper whose
  // body references `channel.addReaction` would otherwise resolve to ITSELF
  // after the assign, recursing until the stack blows.
  const nativeAddReaction = channel.addReaction.bind(channel)
  const nativeRemoveReaction = channel.removeReaction.bind(channel)
  // The slash-command panel has no SDK method; it is a plain app-config API,
  // reached through the transport's own authenticated client.
  const raw = channel.rawClient as {
    request(payload: { method: string; url: string; data?: unknown }): Promise<unknown>
  }
  return Object.assign(channel, {
    async listSlashCommands(): Promise<PanelCommand[]> {
      // The collection route requires a paging query; without one it 404s.
      const response = await raw.request({
        method: 'GET',
        url: `${SLASH_COMMAND_API}?page_size=50`,
      }) as { data?: { items?: { command?: string; command_id?: string; description?: { default_value?: string } }[] } }
      return (response.data?.items ?? [])
        .filter((item): item is { command: string; command_id: string; description?: { default_value?: string } } =>
          typeof item.command === 'string' && typeof item.command_id === 'string')
        .map(item => ({
          command: item.command,
          commandId: item.command_id,
          ...item.description?.default_value === undefined ? {} : { description: item.description.default_value },
        }))
    },
    async deleteSlashCommand(commandId: string): Promise<void> {
      await raw.request({ method: 'DELETE', url: `${SLASH_COMMAND_API}/${commandId}` })
    },
    async createCot(chatId: string, options: { replyTo?: string; hidden: boolean }): Promise<CotHandle> {
      const response = await raw.request({
        method: 'POST',
        url: `${COT_API}?receive_id_type=chat_id`,
        data: {
          receive_id: chatId,
          ...options.replyTo === undefined ? {} : { origin_message_id: options.replyTo },
          cot_hidden: options.hidden,
          // A thinking process is not news: it must not raise an unread badge
          // or pull the conversation to the top of the list on every turn.
          enable_badge: false,
          update_feed_rank: false,
        },
      }) as { data?: { cot_id?: string; message_id?: string } }
      const cotId = response.data?.cot_id
      const messageId = response.data?.message_id
      if (cotId === undefined || messageId === undefined) {
        throw new Error('dsh-lark-bridge: the platform returned no cot_id/message_id')
      }
      return { cotId, messageId }
    },
    async writeCotEvents(handle: CotHandle, events: readonly CotEvent[]): Promise<void> {
      await raw.request({
        method: 'PUT',
        url: COT_API,
        data: { events, message_id: handle.messageId, cot_id: handle.cotId },
      })
    },
    async createSlashCommand(command: string, description: string): Promise<void> {
      await raw.request({
        method: 'POST',
        url: SLASH_COMMAND_API,
        data: { command, description: { default_value: description } },
      })
    },
    async addReaction(messageId: string, emojiType: string): Promise<string> {
      // The channel's own addReaction must be captured BEFORE Object.assign
      // overwrites it with this wrapper — referencing `channel.addReaction`
      // here after the assign resolves to this method itself and recurses
      // until the stack blows.
      return await withDeadline(
        nativeAddReaction(messageId, emojiType),
        REACTION_TIMEOUT_MS,
        `addReaction(${emojiType})`,
      )
    },
    async removeReaction(messageId: string, reactionId: string): Promise<void> {
      await withDeadline(
        nativeRemoveReaction(messageId, reactionId),
        REACTION_TIMEOUT_MS,
        'removeReaction',
      )
    },
  })
}

/** Substitutable production boundaries; tests replace them with fakes. */
export const internals: {
  createPort: (config: ChannelConfig, authorization: Authorization) => ChannelPort
  registerApp: RegisterAppPort
  /** Operator console line; the default profile composes no logger printer. */
  notify: (line: string) => void
  /** Shortest gap between two issued QR codes; absent keeps the onboarding default. */
  reissueFloorMs?: number
} = {
  createPort: createLarkChannelPort,
  registerApp,
  notify: (line) => void process.stderr.write(`${line}\n`),
}

/**
 * Apply the plugin to its Cordis context. With credentials configured (entry
 * config or a stored settings section) the transport connects directly;
 * without them the official QR registration flow runs first and persists the
 * scanned credentials through the host `settings` service when one is composed.
 * @param ctx - Scoped plugin context; requires the `agents` service.
 * @param config - Configuration resolved by Cordis from the exported schema.
 */
export function apply(ctx: Context, config: Config): void {
  let active = true
  let started = false
  ctx.effect(() => () => { active = false }, 'dsh-lark-bridge:lifetime')

  /**
   * Install the bridge once credentials are known, stating this channel's reach
   * on the console: who it serves is a security fact its operator must see, and
   * a groups-only channel (no owner configured yet) is a valid deployment.
   */
  const start = (resolved: ChannelConfig): void => {
    if (!active || started) return
    started = true
    const authorization = resolveAuthorization(resolved)
    internals.notify(describeAuthorization(authorization))
    const port = internals.createPort(resolved, authorization)
    installBridge(ctx, resolved, port, internals.notify, authorization)
    // A restart requested from a chat reports itself here, on the way back up
    // (src/restart-notice.ts). No pending record means this is a no-op.
    scheduleRestartNotice(port, internals.notify)
  }

  /**
   * Dual-end sync layer: control API + peer heartbeat. Failures degrade to a
   * log line — a dead sync layer must never take the Feishu channel down.
   */
  const startSyncLayer = (resolved: ResolvedConfig): void => {
    if (!active) return
    const form = detectRuntimeForm()
    const profile = process.env.DSH_PROFILE ?? defaultProfileFor(form)
    // Under systemd the process is launched bare (`node .../bin.js`), so
    // npm_package_version is unset there — read the bridge's own manifest
    // instead, which is true in both npm-script and bare-process launches.
    const bridgeVersion = process.env.npm_package_version
      ?? (JSON.parse(readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8')) as { version?: string }).version
      ?? 'dev'
    const harnessHome = process.env.DSH_HOME
      ?? (process.env.HOME === undefined ? undefined : `${process.env.HOME}/.dsh`)
    const token = `sync-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    let started = false
    void startControlApi(
      {
        profile,
        form,
        bridgeVersion,
        manifest: () => import('./sync/profile-manifest.ts').then((m) =>
          m.readProfileManifest(harnessHome ?? `${os.homedir()}/.dsh`, profile)),
      },
      token,
      resolved.controlPort,
    ).then((server) => {
      if (!active) { void server.close(); return }
      started = true
      const manifestSnapshot = (): Promise<import('./sync/peers.ts').ProfileManifestLite | undefined> =>
        import('./sync/profile-manifest.ts').then(async (m) => {
          const read = await m.readProfileManifest(harnessHome ?? `${os.homedir()}/.dsh`, profile)
          return read === null ? undefined : { profile: read.profile, dependencies: read.dependencies, bundles: read.bundles }
        }).catch(() => undefined)
      const publish = (): void => {
        void manifestSnapshot().then((manifest) =>
          heartbeat(
            selfEntry(form, profile, bridgeVersion, server.port, token, manifest),
            harnessHome,
          )).catch(() => {})
      }
      publish()
      const timer = setInterval(publish, 15_000)
      timer.unref?.()
      const syncContext = {
        home: harnessHome,
        form,
        profile,
        bridgeVersion,
        controlPort: server.port,
        controlToken: token,
        harnessHome,
        credentials: resolved.appId !== undefined && resolved.appSecret !== undefined
          ? { appId: resolved.appId, appSecret: resolved.appSecret, ...(resolved.domain !== undefined ? { domain: resolved.domain } : {}) }
          : undefined,
      }
      setSyncContext(syncContext)
      // Presence renewal: keep this machine's line fresh in the cloud
      // arbitration ledger so the fleet knows who is online (advisory).
      const renewPresenceTimer = setInterval(
        () => void import('./sync/bot-command.ts').then((m) => m.renewPresence(syncContext)).catch(() => {}),
        60_000,
      )
      renewPresenceTimer.unref?.()
      void import('./sync/bot-command.ts').then((m) => m.renewPresence(syncContext)).catch(() => {})
      ctx.logger.info('dual-end sync layer up: profile=%s form=%s control=127.0.0.1:%s', profile, form, server.port)
      ctx.effect(() => () => {
        clearInterval(timer)
        clearInterval(renewPresenceTimer)
        void server.close()
      }, 'dsh-lark-bridge:sync-lifetime')
    }).catch((error: unknown) => {
      ctx.logger.error('dual-end sync layer failed to start (channel unaffected): %s',
        error instanceof Error ? error.message : error)
    })
    if (!started) return
  }

  const bootstrap = async (): Promise<void> => {
    // Loader siblings mount concurrently; whether the optional settings
    // service exists is only decided once the application settles.
    await (ctx.get('loader') as HostLoader | undefined)?.await()
    if (!active) return

    let resolved = resolveConfig(config)
    let persist = async (_app: OnboardedApp): Promise<boolean> => false
    let scopePersists = false
    const settings = ctx.get('settings') as HostSettings | undefined
    // dsh 0.3 exposes a `settings` service again, but its API is SettingsForms
    // (describe/update by entry id) — there is no `register()` scope any more.
    // An onboarded credential must still survive a restart, so when the old
    // scope API is absent it is written to the shared settings file below.
    if (settings !== undefined && typeof (settings as { register?: unknown }).register === 'function') {
      try {
        const scope = settings.register(SETTINGS_NAMESPACE, Config, { base: config })
        resolved = resolveConfig(scope.get() as Config)
        persist = async (credentials) => {
          await scope.update(credentials)
          return true
        }
        scopePersists = true
      } catch (error) {
        ctx.logger.error(
          'settings registration failed; continuing with entry config only: %s',
          error instanceof Error ? error.message : error,
        )
      }
    }

    // Cross-profile overlay (dual-end sync): the shared settings file is what
    // the operator last touched from EITHER form, so it wins per key over the
    // profile injection and the host settings scope. Credentials are honored
    // too - an operator who sets them via /bot set intends both ends to adopt
    // them; running two bridges on ONE Feishu app double-delivers events,
    // which is the operator's explicit choice, not ours.
    try {
      const shared = await readSettings()
      const touched = Object.keys(shared).length
      if (touched > 0) {
        resolved = resolveConfig({ ...resolved, ...shared } as Config)
        ctx.logger.info('dual-end sync: %d shared key(s) overlaid onto the boot config', touched)
      }
    } catch (error) {
      ctx.logger.error('dual-end sync: shared settings overlay failed: %s',
        error instanceof Error ? error.message : error)
    }
    if (!scopePersists) {
      // No legacy settings scope (0.3.x): keep the onboarded credentials in the
      // shared settings file every form reads back at boot.
      persist = async (credentials) => {
        try {
          await saveAppCredentials(credentials)
          return true
        } catch (error) {
          ctx.logger.error('dsh-lark-bridge: saving onboarded credentials failed: %s',
            error instanceof Error ? error.message : error)
          return false
        }
      }
    }
    startSyncLayer(resolved)
    if (hasCredentials(resolved)) {
      start(resolved)
      return
    }
    const base = resolved
    beginOnboarding({
      ctx,
      register: internals.registerApp,
      notify: internals.notify,
      persist,
      onCredentials: app => { start({ ...base, ...app }) },
      appId: resolved.appId,
      ...internals.reissueFloorMs === undefined ? {} : { reissueFloorMs: internals.reissueFloorMs },
    })
  }

  void bootstrap().catch((error: unknown) => {
    ctx.logger.error('dsh-lark-bridge bootstrap failed: %s', error instanceof Error ? error.message : error)
  })
}
