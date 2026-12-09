/**
 * Which kind of chat each chat id is (`p2p`, `group`, …), remembered across
 * restarts.
 *
 * The bridge learns a chat's type from its inbound messages, and holds it only
 * in memory. That is fine for every conversation a person is typing in, because
 * the next message re-teaches it. It is not fine for a scheduled reminder: the
 * turn can be the first thing this process sees for that chat, and the type is
 * not cosmetic there. `refuseApprovalClick` falls back to `refuseMessage` when
 * no approvers are configured, and that judges a `p2p` sender against the
 * sender allowlist while a group is judged as the room. Guessing `p2p` for a
 * group can therefore both refuse an approval the room may answer and, with an
 * empty sender allowlist, accept one the room's policy would not.
 *
 * So the type is written down when it is learned and read back when a binding
 * has to be rebuilt. The file is small, keyed by chat id, and written through
 * the same lock-and-rename discipline as the shared settings.
 * @module dsh-lark-bridge/chat-types
 */
/** Absolute path of the remembered chat types. */
export declare function chatTypesFile(home?: string): string;
/** Read/write seam, kept small so the bridge can hold one instance. */
export interface ChatTypeStore {
    /**
     * Remember one chat's type, persisting only when it changed.
     * @param chatId - the chat the message came from.
     * @param chatType - the type the inbound message carried.
     */
    remember(chatId: string, chatType: string): void;
    /**
     * The remembered type of one chat.
     * @param chatId - the chat to look up.
     * @returns the type, or `undefined` when this chat was never seen here.
     */
    lookup(chatId: string): Promise<string | undefined>;
}
/**
 * A JSON-backed {@link ChatTypeStore}.
 *
 * Reads are lazy and cached: the map is loaded once and kept in step with what
 * this process learns. A write failure is reported, not thrown into the event
 * path that triggered it — remembering is an improvement, not a precondition.
 *
 * @param report - called with a line when a write fails.
 * @param home - override for tests.
 * @returns the store.
 */
export declare function createChatTypeStore(report: (line: string) => void, home?: string): ChatTypeStore;
//# sourceMappingURL=chat-types.d.ts.map