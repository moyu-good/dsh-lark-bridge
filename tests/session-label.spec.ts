/**
 * When a chat's output is named.
 *
 * The interesting cases are the refusals: a label on a lone conversation is
 * noise, and a label derived from a path that is not there would be a lie
 * printed next to someone's answer.
 */

import { describe, expect, it } from 'vitest'
import { concurrentSessionLabel } from '../src/session-label.ts'

describe('concurrentSessionLabel', () => {
  it('names nothing when the chat carries one turn', () => {
    expect(concurrentSessionLabel(['feishu-oc_a'], 'feishu-oc_a', '/p/x')).toBeUndefined()
    expect(concurrentSessionLabel([], 'feishu-oc_a', '/p/x')).toBeUndefined()
  })

  it('names the session once another turn overlaps', () => {
    const label = concurrentSessionLabel(['feishu-oc_a', 'feishu-oc_b'], 'feishu-oc_a', '/home/me/project')
    // The reader needs to tell two cards apart; the last four characters of
    // the id are what `/sessions` shows too.
    expect(label).toBe('project · oc_a')
  })

  it('falls back to the bare session tail without a directory', () => {
    expect(concurrentSessionLabel(['feishu-oc_a', 'feishu-oc_b'], 'feishu-oc_a')).toBe('会话 oc_a')
  })

  it('reads the last segment of either separator style', () => {
    // No drive letter here on purpose: the hygiene gate reads one as a
    // machine-specific path, and this test only cares about the separators.
    expect(concurrentSessionLabel(['x', 'y'], 'x', 'sub\\聚宝量化\\')).toBe('聚宝量化 · x')
    expect(concurrentSessionLabel(['x', 'y'], 'x', '/srv/work/')).toBe('work · x')
  })
})
