/**
 * Remembering a chat's type across restarts.
 *
 * The value is not cosmetic: approval authority reads it (a `p2p` sender is
 * judged against the sender allowlist, a group as the room), so a store that
 * silently forgot, or that let two writers clobber each other, would change who
 * may approve what.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { chatTypesFile, createChatTypeStore } from '../src/chat-types.ts'

describe('chat type store', () => {
  let home: string

  beforeEach(() => {
    home = mkdtempSync(path.join(tmpdir(), 'chat-types-'))
  })

  afterEach(() => {
    rmSync(home, { recursive: true, force: true })
  })

  /** Read what actually reached disk, without the cache in the way. */
  function onDisk(): Record<string, string> {
    try {
      return JSON.parse(readFileSync(chatTypesFile(home), 'utf8')) as Record<string, string>
    } catch {
      return {}
    }
  }

  /** Wait for the fire-and-forget write to reach disk, without guessing a delay. */
  async function settle(expect_: Record<string, string> = {}): Promise<void> {
    for (let i = 0; i < 200; i++) {
      const now = onDisk()
      if (Object.entries(expect_).every(([k, v]) => now[k] === v) && Object.keys(now).length >= Object.keys(expect_).length) return
      await new Promise(resolve => setTimeout(resolve, 10))
    }
  }

  it('round-trips a learned type through a restart', async () => {
    const before = createChatTypeStore(() => {}, home)
    before.remember('oc_1', 'group')
    await settle({ oc_1: 'group' })
    expect(onDisk()).toEqual({ oc_1: 'group' })

    // A new process: nothing in memory, everything from the file.
    const after = createChatTypeStore(() => {}, home)
    await expect(after.lookup('oc_1')).resolves.toBe('group')
  })

  it('answers undefined for a chat never seen here', async () => {
    const store = createChatTypeStore(() => {}, home)
    await expect(store.lookup('oc_unknown')).resolves.toBeUndefined()
  })

  it('does not rewrite the file when the type is unchanged', async () => {
    const store = createChatTypeStore(() => {}, home)
    store.remember('oc_1', 'p2p')
    await settle({ oc_1: 'p2p' })
    const first = readFileSync(chatTypesFile(home), 'utf8')
    store.remember('oc_1', 'p2p')
    await settle({ oc_1: 'p2p' })
    expect(readFileSync(chatTypesFile(home), 'utf8')).toBe(first)
  })

  it('keeps entries another writer added', async () => {
    // Two processes remember different chats: the write is a read-merge, so
    // neither one's entry is lost.
    const a = createChatTypeStore(() => {}, home)
    const b = createChatTypeStore(() => {}, home)
    a.remember('oc_a', 'p2p')
    await settle({ oc_a: 'p2p' })
    b.remember('oc_b', 'group')
    await settle({ oc_a: 'p2p', oc_b: 'group' })
    expect(onDisk()).toEqual({ oc_a: 'p2p', oc_b: 'group' })
  })

  it('reports a write failure instead of throwing into the event path', async () => {
    const lines: string[] = []
    // A regular file where the directory has to be: `mkdir` can never succeed
    // under it, so the write fails for a reason the store does not control.
    const file = path.join(home, 'not-a-dir')
    writeFileSync(file, 'x')
    const store = createChatTypeStore(line => { lines.push(line) }, file)
    // No throw here is the assertion: `remember` is called from the inbound
    // event path, where a throw would break the chat itself.
    expect(() => store.remember('oc_1', 'group')).not.toThrow()
    for (let i = 0; i < 20 && lines.length === 0; i++) await new Promise(resolve => setTimeout(resolve, 25))
    expect(lines.join('\n')).toContain('could not remember chat types')
  })
})
