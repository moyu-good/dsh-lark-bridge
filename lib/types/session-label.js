/**
 * The short name one session's output carries when a chat is showing more than
 * one at a time.
 *
 * Why it is conditional: a chat normally carries one conversation, and naming
 * it on every card is noise. The name only earns its place when two streams
 * overlap \u2014 a rotated `/new` while the old turn finishes, a reminder waking a
 * session nobody is typing in, a mirror of a session this bridge does not own.
 * At that moment the reader has several cards in one chat and no way to tell
 * which is which, which is exactly the complaint this answers.
 * @module dsh-lark-bridge/session-label
 */
/**
 * The label for one session, or `undefined` when it would be noise.
 *
 * @param running - session ids with a turn running in this chat right now.
 * @param sessionId - the session the output belongs to.
 * @param projectDir - the directory that session works in, when known.
 * @returns the label, or `undefined` when this session is alone.
 */
export function concurrentSessionLabel(running, sessionId, projectDir) {
    // Two or more means this one is not alone: `running` includes the session
    // asking, because its own turn is running too.
    if (running.filter(id => id !== sessionId).length === 0)
        return undefined;
    const tail = sessionId.slice(-4);
    if (tail === '')
        return undefined;
    const project = projectDir === undefined ? '' : projectDir.replace(/[\\/]+$/, '').split(/[\\/]/).pop() ?? '';
    return project === '' ? `会话 ${tail}` : `${project} · ${tail}`;
}
//# sourceMappingURL=session-label.js.map