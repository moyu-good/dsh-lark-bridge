/**
 * The `sessionController` service, supplied by the bridge when nothing else does.
 *
 * `dsh-schedule` delivers a reminder through exactly one call chain —
 * `ctx.sessionController.resolveAgent(sessionId)` → `agent.followup(message)` →
 * `ctx.sessions.flush(agent.session)` — and refuses to mount at all while that
 * service is absent. The service normally comes from the Web bundle
 * (`@deepseek-ai/dsh-api-session-controller`), which a headless
 * `dsh-base + dsh-lark-bridge` deployment does not compose; the schedule plugin
 * then sits in `pending (waiting for service: sessionController)` forever and
 * never fires a reminder.
 *
 * The bridge already knows how to load a session by id — that is what the
 * ladder's `resume` rung does after every restart — so it can supply the same
 * capability as a service. This is deliberately NOT the Web controller: it
 * answers the one call the schedule makes and nothing else.
 *
 * Registration is conditional and opt-in on purpose. `ctx.provide` throws when
 * a name is already taken by another fiber, and taking the slot from the Web
 * UI would break the browser's session APIs — so a deployment that composes the
 * Web bundle keeps the Web provider, and the bridge only fills the gap.
 * @module dsh-lark-bridge/session-controller
 */

import type { Context } from '@deepseek-ai/cordis'
import type { HostAgent } from './host.ts'

/** The service name `dsh-schedule` injects. */
const SERVICE_NAME = 'sessionController'

/**
 * What a reminder delivery calls on the service.
 *
 * `dsh-schedule` writes `if ('error' in resolved) throw resolved.error`, so the
 * failure shape is part of the contract: returning a bare agent, or
 * `undefined`, sends every delivery down the throw path.
 */
export interface SessionControllerService {
  /**
   * Load the agent that owns one session.
   * @param sessionId - the session a reminder belongs to.
   * @returns the live agent, or the error that stopped it from loading.
   */
  resolveAgent(sessionId: string): Promise<{ readonly agent: HostAgent } | { readonly error: unknown }>
}

/** How the service reaches the bridge's own session machinery. */
export interface SessionControllerHost {
  /**
   * Load a session as a live agent without creating one.
   * @param sessionId - the session to resume.
   * @returns the agent.
   * @throws when no session is stored under the id, or its log cannot be read.
   */
  readonly open: (sessionId: string) => Promise<HostAgent>
  /**
   * Report a failure the caller handled rather than propagated.
   * @param line - the complete report line.
   */
  readonly report: (line: string) => void
}

/** The minimal context this module touches; keeps the cordis surface honest. */
interface ProvideContext {
  provide(name: string, value: unknown): unknown
}

/**
 * Register the service on the plugin's fiber.
 *
 * The returned disposer is owned by the fiber (`ctx.provide` wraps its own
 * `effect`), so unloading the plugin withdraws the service with it.
 *
 * @param ctx - the host context the plugin was applied to.
 * @param host - the bridge's session accessors.
 * @returns the registered service.
 * @throws when another fiber already registered `sessionController`.
 */
export function provideSessionController(ctx: Context, host: SessionControllerHost): SessionControllerService {
  const service: SessionControllerService = {
    async resolveAgent(sessionId) {
      try {
        return { agent: await host.open(sessionId) }
      } catch (error) {
        host.report(`dsh-lark-bridge: schedule delivery could not resume ${sessionId}: ${String(error)}`)
        return { error }
      }
    },
  }
  // `provide` is typed against the host's declared service map, which this
  // plugin cannot augment; the name is the contract, so it goes through the
  // narrow shape above rather than widening the whole context type.
  ;(ctx as unknown as ProvideContext).provide(SERVICE_NAME, service)
  return service
}
