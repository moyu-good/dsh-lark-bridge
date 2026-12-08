/**
 * Which chat a session belongs to, derived from the session id alone.
 *
 * A chat's session id is not opaque: `sessionIdFor` brands the conversation key
 * with a prefix, and `conversationKey` puts the chat id first. So the inverse
 * is arithmetic, not a lookup table:
 *
 *   scope `chat`          → feishu-<chatId>
 *   scope `chat-thread`   → feishu-<chatId>:<threadId>
 *   scope `chat-sender`   → feishu-<chatId>:<senderId>
 *
 * `/new` appends `:r<stamp><tail>`, and `baseSessionIdOf` already strips that.
 * The chat id is therefore the first colon-separated segment after the prefix
 * in all three scopes — the segment that carries the chat is always first.
 *
 * This matters after a restart: the bridge learns a session's chat only from an
 * inbound message, so a turn the schedule drives has no binding to render into.
 * Rebuilding it from the id is the difference between "the reminder ran" and
 * "the reminder was delivered".
 * @module dsh-lark-bridge/session-reverse
 */
import { baseSessionIdOf } from "./session-rotation.js";
/** What every session id this channel mints starts with. */
const SESSION_PREFIX = 'feishu-';
/** The separator `conversationKey` uses between the chat and the finer facet. */
const FACET_SEPARATOR = ':';
/**
 * The chat id a session id was minted for.
 *
 * Returns `undefined` rather than a guess when the id did not come from this
 * channel: an id from another surface must never be rendered into a Feishu
 * chat, and a wrong chat is worse than a dropped notification.
 *
 * @param sessionId - any session id, rotated or not.
 * @param scope - the facet the deployment binds sessions to.
 * @returns the chat id, or `undefined` when this id is not one of ours.
 */
export function chatOfSessionId(sessionId, scope) {
    // A rotated id carries the base id plus `:r<stamp><tail>`; strip that first,
    // or the rotation tail would be read as the chat's facet segment.
    const base = baseSessionIdOf(sessionId);
    if (base.startsWith(SESSION_PREFIX) === false)
        return undefined;
    const rest = base.slice(SESSION_PREFIX.length);
    if (rest === '')
        return undefined;
    const parts = rest.split(FACET_SEPARATOR);
    // The scope decides how many segments a legal id has: a `chat` id is the chat
    // alone, the other two add exactly one facet. An id with the wrong count for
    // this deployment was minted under a different scope — its first segment may
    // still look like a chat id, but guessing here would bind a session to a chat
    // it never belonged to.
    const expected = scope === 'chat' ? 1 : 2;
    if (parts.length !== expected)
        return undefined;
    // Every scope puts the chat first, so one parse serves all three.
    const chatId = parts[0] ?? '';
    return chatId === '' ? undefined : chatId;
}
//# sourceMappingURL=session-reverse.js.map