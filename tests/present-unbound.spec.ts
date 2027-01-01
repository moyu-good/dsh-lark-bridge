import { describe, expect, it, vi } from 'vitest'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fakeMessage, mountChannel } from './harness.ts'

/**
 * The host's `present` tool is available to every agent, including a subagent,
 * and its event carries no "who declared this" beyond the session it lands in.
 * A file that cannot be delivered is reported in the chat rather than failing
 * silently — this is the case where it used to be neither.
 */
describe('a declaration from a session this chat does not own', () => {
  it('is reported, not dropped without a word', async () => {
    const harness = await mountChannel({ mirrorExternalSessions: true })
    await harness.fake.emitMessage(fakeMessage())
    await vi.waitFor(() => { expect(harness.agents.created).toHaveLength(1) }, { timeout: 20_000, interval: 50 })
    const before = harness.fake.sent.length
    const file = join(mkdtempSync(join(tmpdir(), 'dsh-child-')), 'report.html')
    writeFileSync(file, 'deliverable')

    // A child session: the host runs every subagent in its own session.
    harness.ctx.emit('session/event', { id: 'session_of_a_child_agent' }, {
      type: 'deliverables/presented',
      data: { turn: 2, callId: 'call-child', files: [{ path: file, description: '子任务产物' }] },
    })

    await new Promise((resolve) => setTimeout(resolve, 400))
    const after = harness.fake.sent.slice(before)
    const files = after.filter(s => (s.input as { file?: unknown }).file !== undefined)
    // Either the file reached the chat, or the reader was told that it did
    // not. Silence is the failure: a reader cannot tell "it worked" from
    // "it vanished".
    const notices = after.filter(s => {
      const text = String((s.input as { markdown?: string }).markdown ?? '')
      return text.includes('未能送达') || text.includes('交付文件')
    })
    expect(files.length + notices.length).toBeGreaterThan(0)
    await harness.dispose()
  })
})

describe('progress mirror of a session this chat does not own', () => {
  it('mirrors its turn progress into the chat when enabled', async () => {
    const harness = await mountChannel({ mirrorExternalSessions: true })
    try {
      await harness.fake.emitMessage(fakeMessage())
      await vi.waitFor(() => { expect(harness.agents.created).toHaveLength(1) }, { timeout: 20_000, interval: 50 })
      const before = harness.fake.sent.length
      harness.ctx.emit('session/event', { id: 'session-external-probe' }, {
        type: 'step/start',
        data: { turn: 7, step: 1 },
      })
      await vi.waitFor(() => {
        const texts = harness.fake.sent.slice(before).map(s => String((s.input as { markdown?: string }).markdown ?? ''))
        expect(texts.some(text => text.includes('T7 进行中'))).toBe(true)
      }, { timeout: 5_000, interval: 50 })
    } finally {
      await harness.dispose()
    }
  })

  async function checkPrivate(options: { mirrorExternalSessions?: boolean }) {
    const harness = await mountChannel(options)
    try {
      await harness.fake.emitMessage(fakeMessage())
      await vi.waitFor(() => { expect(harness.agents.created).toHaveLength(1) }, { timeout: 20_000, interval: 50 })
      const before = harness.fake.sent.length
      harness.ctx.emit('session/event', { id: 'session-external-probe' }, {
        type: 'step/start',
        data: { turn: 7, step: 1 },
      })
      harness.ctx.emit('session/event', { id: 'session-external-probe' }, {
        type: 'deliverables/presented',
        data: { turn: 7, callId: 'private', files: [{ path: 'private-report.html' }] },
      })
      await new Promise((resolve) => setTimeout(resolve, 400))
      expect(JSON.stringify(harness.fake.sent.slice(before))).not.toContain('private-report.html')
      const texts = harness.fake.sent.slice(before).map(s => String((s.input as { markdown?: string }).markdown ?? ''))
      expect(texts.some(text => text.includes('T7 进行中'))).toBe(false)
    } finally {
      await harness.dispose()
    }
  }
  it('keeps unrelated files and progress private by default', () => checkPrivate({}))
  it('keeps unrelated files and progress private when disabled', () => checkPrivate({ mirrorExternalSessions: false }))
})
