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
import type { SessionScope } from './session.ts';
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
export declare function chatOfSessionId(sessionId: string, scope: SessionScope): string | undefined;
//# sourceMappingURL=session-reverse.d.ts.map