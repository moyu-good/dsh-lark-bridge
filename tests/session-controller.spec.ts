/**
 * The optional `sessionController` the bridge supplies for `dsh-schedule`.
 *
 * What matters here is the contract the schedule reads, not our convenience:
 * the service has to be reachable under that exact name, and a failed resume
 * has to come back as `{ error }` rather than a throw — `dsh-schedule` checks
 * `'error' in resolved` and throws the error itself, so any other shape turns a
 * recoverable miss into a crash inside the delivery loop.
 */

import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import { provideSessionController } from '../src/session-controller.ts'
import type { HostAgent } from '../src/host.ts'

/** Read a service without widening the host's declared service map. */
function lookup(ctx: Context, name: string): unknown {
  return (ctx as unknown as { get(service: string): unknown }).get(name)
}

/** A stand-in for the agent a resume would return. */
const agent = { id: 'agent-1' } as unknown as HostAgent

describe('sessionController provider', () => {
  it('registers under the name dsh-schedule injects', () => {
    const ctx = new Context()
    const service = provideSessionController(ctx, {
      open: async () => agent,
      report: () => {},
    })
    expect(lookup(ctx, 'sessionController')).toBe(service)
  })

  it('wraps the resumed agent instead of returning it bare', async () => {
    const ctx = new Context()
    const service = provideSessionController(ctx, {
      open: async (sessionId) => (sessionId === 's-1' ? agent : Promise.reject(new Error('unexpected id'))),
      report: () => {},
    })
    await expect(service.resolveAgent('s-1')).resolves.toEqual({ agent })
  })

  it('answers a failed resume with an error field, not a rejection', async () => {
    const ctx = new Context()
    const failure = new Error('no session stored under s-2')
    const reported: string[] = []
    const service = provideSessionController(ctx, {
      open: async () => { throw failure },
      report: line => { reported.push(line) },
    })
    await expect(service.resolveAgent('s-2')).resolves.toEqual({ error: failure })
    // The operator has to be able to tell "the reminder never fired" from
    // "the session was gone", so the failure is reported, not swallowed.
    expect(reported).toHaveLength(1)
    expect(reported[0]).toContain('s-2')
  })
})
