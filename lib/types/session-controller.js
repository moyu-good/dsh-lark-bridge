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
/** The service name `dsh-schedule` injects. */
const SERVICE_NAME = 'sessionController';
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
export function provideSessionController(ctx, host) {
    const service = {
        async resolveAgent(sessionId) {
            try {
                return { agent: await host.open(sessionId) };
            }
            catch (error) {
                host.report(`dsh-lark-bridge: schedule delivery could not resume ${sessionId}: ${String(error)}`);
                return { error };
            }
        },
    };
    ctx.provide(SERVICE_NAME, service);
    return service;
}
//# sourceMappingURL=session-controller.js.map