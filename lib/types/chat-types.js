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
import fsp from 'node:fs/promises';
import path from 'node:path';
import { syncDir, withLock } from "./sync/settings-store.js";
/** File name inside the bridge's own directory. */
const FILE_NAME = 'chat-types.json';
/** Absolute path of the remembered chat types. */
export function chatTypesFile(home) {
    return path.join(syncDir(home), FILE_NAME);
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
export function createChatTypeStore(report, home) {
    const known = new Map();
    let loaded;
    const ensureLoaded = async () => {
        loaded ??= (async () => {
            try {
                const raw = await fsp.readFile(chatTypesFile(home), 'utf8');
                const parsed = JSON.parse(raw);
                if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed))
                    return;
                for (const [chatId, chatType] of Object.entries(parsed)) {
                    if (typeof chatType === 'string' && chatType !== '')
                        known.set(chatId, chatType);
                }
            }
            catch {
                // Absent or unreadable: start empty. A chat re-teaches itself the next
                // time someone writes, and a guess is no worse than no record.
            }
        })();
        await loaded;
    };
    const persist = () => {
        void withLock(home, async () => {
            const dir = syncDir(home);
            await fsp.mkdir(dir, { recursive: true });
            const file = chatTypesFile(home);
            // Read-merge so two processes each remembering a different chat do not
            // overwrite one another.
            let onDisk = {};
            try {
                const parsed = JSON.parse(await fsp.readFile(file, 'utf8'));
                if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    onDisk = parsed;
                }
            }
            catch {
                // Nothing there yet.
            }
            const merged = { ...onDisk, ...Object.fromEntries(known) };
            const tmp = path.join(dir, `.${FILE_NAME}.${process.pid}.tmp`);
            await fsp.writeFile(tmp, `${JSON.stringify(Object.fromEntries(Object.entries(merged).sort()), null, 2)}\n`, { mode: 0o600 });
            await fsp.rename(tmp, file);
        }).catch((error) => {
            report(`dsh-lark-bridge: could not remember chat types: ${String(error)}`);
        });
    };
    return {
        remember(chatId, chatType) {
            if (chatId === '' || chatType === '')
                return;
            if (known.get(chatId) === chatType)
                return;
            known.set(chatId, chatType);
            persist();
        },
        async lookup(chatId) {
            await ensureLoaded();
            return known.get(chatId);
        },
    };
}
//# sourceMappingURL=chat-types.js.map