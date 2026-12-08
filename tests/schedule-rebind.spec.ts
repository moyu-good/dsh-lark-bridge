/**
 * Which user messages may re-bind a session to a chat after a restart.
 *
 * Only the schedule's own reminder qualifies. Anything else is a session this
 * bridge has not seen a message for since boot, and guessing its chat would
 * push one conversation's output onto another's screen.
 */

import { describe, expect, it } from 'vitest'
import { isScheduleDrivenMessage } from '../src/host.ts'
import type { HostSessionEvent } from '../src/host.ts'

/** Wrap a payload as the session event the host publishes. */
function event(data: unknown, type = 'user/message'): HostSessionEvent {
  return { type, data } as HostSessionEvent
}

describe('isScheduleDrivenMessage', () => {
  it('recognises the reminder the schedule writes', () => {
    expect(isScheduleDrivenMessage(event({
      id: 'm-1',
      role: 'user',
      content: [{ type: 'text', text: '该喝水了' }],
      source: { kind: 'schedule' },
    }))).toBe(true)
  })

  it('recognises it in the nested shape too', () => {
    expect(isScheduleDrivenMessage(event({
      message: {
        id: 'm-2',
        content: [{ type: 'text', text: '该喝水了' }],
        source: { kind: 'schedule' },
      },
    }))).toBe(true)
  })

  it('refuses every other source, including the human', () => {
    // A human's message already binds the session through the inbound path;
    // re-binding on it here would be redundant at best.
    for (const kind of ['user', 'agent-instructions', 'runtime-context', 'goal', 'agent-message']) {
      expect(isScheduleDrivenMessage(event({
        id: 'm-3',
        content: [{ type: 'text', text: 'x' }],
        source: { kind },
      }))).toBe(false)
    }
  })

  it('refuses events that are not user messages', () => {
    expect(isScheduleDrivenMessage(event({ source: { kind: 'schedule' } }, 'turn/start'))).toBe(false)
    expect(isScheduleDrivenMessage(event(undefined))).toBe(false)
    expect(isScheduleDrivenMessage(event({ id: 'm-4' }))).toBe(false)
  })
})
