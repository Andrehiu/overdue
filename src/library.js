// The library (2.2): fines rebuild a place. Three rooms, each restored in 3 steps. Pure module (no DOM), unit-tested in
// test/library.test.js. It gives information and convenience only: no damage, hearts, speed or throw rate.
//
// Saved as ONE optional field inside overdue.progress.v1, written only once something is restored:
//   library: { cafe: 0..3, map: 0..3, gallery: 0..3, snack: 'tea'|'biscuit'|'toast' }
// (a build older than 2.2 drops the field and keeps everything else).
import { isBookFinished } from './book-progress.js';
import { bookById } from './books.js';

// ---- PRICES (fines per step), the owner's; runs per step in docs/balance/2.2-library.md. One table, one place. ----
export const PRICES = {
  cafe: [750, 1000, 1250],       // opens after book 1
  map: [1000, 1300, 1600],       // after book 2
  gallery: [1250, 1550, 1900],   // after book 3
};

export const SNACKS = [
  { id: 'tea', icon: '🍵', name: 'Night tea', gain: '+1 Reroll', step: 1 },
  { id: 'biscuit', icon: '🍪', name: 'Shortbread', gain: '+1 Banish', step: 2 },
  { id: 'toast', icon: '🍞', name: 'Cinnamon toast', gain: '+10% fines', step: 3 },
];

// `book`: the finished book that opens the room. `steps`: what each step gives, in plain player words.
export const ROOMS = [
  { id: 'cafe', name: 'Café', book: 'nightshift', line: 'one snack before a story shift',
    steps: ['Night tea: +1 Reroll', 'Shortbread: +1 Banish', 'Cinnamon toast: +10% fines'] },
  { id: 'map', name: 'Map Room', book: 'sunken', line: 'see further past the doors',
    steps: ['shows one door after the next room', 'shows both doors after the next room', 'also shows the kind of room after those'],
    now: ['Now you see one door after the next room.', 'Now you see both doors after the next room.', 'Now you see both doors after the next room, and what kind of room follows.'] },
  { id: 'gallery', name: 'Gallery', book: 'horror', line: 'what you have done, on the walls',
    steps: ['the spines of the books you finished', 'the librarians you rescued', 'your trophy'] },
];
export const STEPS = 3;
export const roomById = (id) => ROOMS.find((r) => r.id === id);

const step = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.min(STEPS, Math.max(0, n)) : 0; };

/** The clean `library` value of a saved progress object, or null when nothing is restored (old saves stay as they were). */
export function normalizeLibrary(raw) {
  const l = raw?.library;
  if (!l || typeof l !== 'object' || Array.isArray(l)) return null;
  const out = {};
  for (const r of ROOMS) { const n = step(l[r.id]); if (n) out[r.id] = n; }
  if (!Object.keys(out).length) return null;
  const s = SNACKS.find((x) => x.id === l.snack);
  if (s && (out.cafe || 0) >= s.step) out.snack = s.id;
  return out;
}

export const stepsOf = (progress, id) => progress.library?.[id] || 0;
export const roomOpen = (progress, id) => { const r = roomById(id); return !!r && isBookFinished(progress, r.book); };
/** What a shut room says: the book that opens it. */
export const lockLine = (id) => `Finish ${bookById(roomById(id).book).name} to start here`;
/** ... and what waits behind it: the first step's price and gain. */
export const lockedLines = (id) => [lockLine(id), `Then ${PRICES[id][0].toLocaleString('en-US')} 🪙: ${roomById(id).steps[0].replace(': ', ', ')}`];
export const priceOf = (progress, id) => (stepsOf(progress, id) >= STEPS || !PRICES[id] ? null : PRICES[id][stepsOf(progress, id)]);
export const canRestore = (progress, id) => { const c = priceOf(progress, id); return c !== null && roomOpen(progress, id) && progress.fines >= c; };

/** Restore one step: a new progress object, or the same one if it can't be done. The first Café step puts its snack on the tray. */
export function restore(progress, id) {
  if (!canRestore(progress, id)) return progress;
  const library = { ...progress.library, [id]: stepsOf(progress, id) + 1 };
  if (id === 'cafe' && !library.snack) library.snack = 'tea';
  return { ...progress, fines: progress.fines - priceOf(progress, id), library };
}

/** The snack taken into story shifts (null until the Café serves one). */
export const snackOf = (progress) => SNACKS.find((s) => s.id === progress.library?.snack && stepsOf(progress, 'cafe') >= s.step) || null;
export const snackById = (id) => SNACKS.find((s) => s.id === id) || null;
/** The waiting shift keeps the snack it started with: does `id` only count from the next one? `run` = the waiting shift or null. */
export const snackWaits = (run, id) => !!run && !!id && (run.game.snack || null) !== id;
export function chooseSnack(progress, id) {
  const s = snackById(id);
  return s && stepsOf(progress, 'cafe') >= s.step ? { ...progress, library: { ...progress.library, snack: id } } : progress;
}
/**
 * The Map Room's line on the door screen, or '' when there is nothing to tell. `offers` = the names of the doors behind the
 * next room, `kind` = the kind of the room after those.
 */
export function mapLine(steps, offers, kind) {
  if (!steps || !offers.length) return '';
  const doors = steps === 1 ? offers.slice(0, 1) : offers;
  const extra = steps >= 3 && kind ? ` · then ${kind}` : '';
  return `🗺️ After the next room: ${doors.join(' or ')}${extra}`;
}
