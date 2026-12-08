/**
 * The inverse of `conversationKey` + `sessionIdFor`, which is what lets a
 * reminder render into a chat after a restart.
 *
 * The dangerous direction is the false positive: binding a session to a chat it
 * never belonged to pushes one conversation's output into another's screen. So
 * the cases here spend their effort on what must NOT resolve.
 */

import { describe, expect, it } from 'vitest'
import { chatOfSessionId } from '../src/session-reverse.ts'

describe('chatOfSessionId', () => {
  it('reads the chat out of every scope', () => {
    expect(chatOfSessionId('feishu-oc_abc123', 'chat')).toBe('oc_abc123')
    expect(chatOfSessionId('feishu-oc_abc123:th_1', 'chat-thread')).toBe('oc_abc123')
    expect(chatOfSessionId('feishu-oc_abc123:on_x', 'chat-sender')).toBe('oc_abc123')
  })

  it('ignores the rotation suffix /new appends', () => {
    // `rotatedSessionId` appends `:r<stamp><tail>`; without stripping it the
    // rotation tail parses as the chat's facet segment.
    expect(chatOfSessionId('feishu-oc_abc123:r7k2x9f', 'chat')).toBe('oc_abc123')
    expect(chatOfSessionId('feishu-oc_abc123:th_1:r7k2x9f', 'chat-thread')).toBe('oc_abc123')
  })

  it('refuses an id this channel did not mint', () => {
    // A session from another surface must never be pushed into a Feishu chat.
    expect(chatOfSessionId('session-9f2c4a1e', 'chat')).toBeUndefined()
    expect(chatOfSessionId('', 'chat')).toBeUndefined()
    expect(chatOfSessionId('feishu-', 'chat')).toBeUndefined()
  })

  it('refuses an id whose segment count does not match the scope', () => {
    // `feishu-oc_abc:th_1` under scope `chat` would mean the chat id literally
    // contains a colon — which `conversationKey` never produces. Treating it as
    // the chat `oc_abc` would bind a thread to the whole room.
    expect(chatOfSessionId('feishu-oc_abc:th_1', 'chat')).toBeUndefined()
    expect(chatOfSessionId('feishu-oc_abc', 'chat-thread')).toBeUndefined()
    expect(chatOfSessionId('feishu-oc_abc:a:b', 'chat-sender')).toBeUndefined()
  })
})
