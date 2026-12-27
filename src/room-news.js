// Has the player been told about the library? Pure, unit-tested in test/room-news.test.js. Flags live in the `seen` list of overdue.tips.v1.
import { ROOMS, roomOpen } from './library.js';
import { bookById } from './books.js';

export const LIBRARY_FLAG = 'library-tab';   // the Library tab was opened once (a brand-new player is stamped: nothing is "new" to them)
const roomFlag = (id) => `restore-${id}`;    // ... and once more since this room can be rebuilt
export const isRoomFlag = (id) => typeof id === 'string' && ROOMS.some((r) => roomFlag(r.id) === id);

/** What opening the Library tab marks as seen. */
export const roomFlagsNow = (progress) => [LIBRARY_FLAG, ...ROOMS.filter((r) => roomOpen(progress, r.id)).map((r) => roomFlag(r.id))];
/** The "new" dot on Renovations and on its Library tab. */
export const roomNews = (progress, seen = []) => roomFlagsNow(progress).some((f) => !seen.includes(f));
/** The room that clearing chapter `wing` just opened, or null. `progress` = after the clear. */
export const roomOpenedBy = (progress, wing, firstClear) => (firstClear && ROOMS.find((r) => bookById(r.book).main.includes(wing) && roomOpen(progress, r.id))) || null;
