// The library (2.2): fines rebuild a place. Five rooms, each restored in 3 steps. Pure module (no DOM), unit-tested in
// test/library.test.js. It gives information and convenience only: no damage, hearts, speed or throw rate.
//
// Saved as ONE optional field inside overdue.progress.v1, written only once something is restored:
//   library: { cafe: 0..3, map: 0..3, gallery: 0..3, bindery: 0..3, board: 0..3, snack: 'tea'|'biscuit'|'toast' }
// (a build older than 2.2 drops the field and keeps everything else).
import { isBookFinished } from './book-progress.js';

/** The Bindery and the Notice board wait for second Masterworks and Final Notices: not shown to players until then. */
export const SHOW_SOON = false;

// ---- PRICES: a proposal for the owner (fines per step), measured in docs/balance/2.2-library.md. One table, one place. ----
export const PRICES = {
  cafe: [1500, 2000, 2500],     // opens after book 1: a good run then pays about 645
  map: [2000, 2600, 3200],      // after book 2: about 850
  gallery: [2500, 3100, 3800],  // after book 3: about 1030
  bindery: [3000, 3700, 4500],  // hidden for now
  board: [3000, 3700, 4500],    // hidden for now
};

export const SNACKS = [
  { id: 'tea', icon: '🍵', name: 'Night tea', gain: '+1 Reroll', step: 1 },
  { id: 'biscuit', icon: '🍪', name: 'Shortbread', gain: '+1 Banish', step: 2 },
  { id: 'toast', icon: '🍞', name: 'Cinnamon toast', gain: '+10% fines', step: 3 },
];

// `book`: the finished book that opens the room. `steps`: what each step gives, in plain player words.
export const ROOMS = [
  { id: 'cafe', icon: '☕', name: 'Café', book: 'nightshift', line: 'One small snack before every story run.',
    steps: ['Night tea: +1 Reroll', 'Shortbread: +1 Banish', 'Cinnamon toast: +10% fines'] },
  { id: 'map', icon: '🗺️', name: 'Map Room', book: 'sunken', line: 'See further past the doors (story).',
    steps: ['One of the doors after the next room', 'Both doors after the next room', 'Also the kind of room after those'] },
  { id: 'gallery', icon: '🖼️', name: 'Gallery', book: 'horror', line: 'What you have done, on the walls.',
    steps: ['Spines of finished books', 'Portraits of rescued librarians', 'Your trophies'] },
  { id: 'bindery', icon: '🧵', name: 'Bindery', book: 'western', soon: true, line: 'Coming soon.', steps: ['', '', ''] },
  { id: 'board', icon: '📌', name: 'Notice Board', book: 'conservatory', soon: true, line: 'Coming soon.', steps: ['', '', ''] },
];
export const STEPS = 3;
export const roomById = (id) => ROOMS.find((r) => r.id === id);
export const shownRooms = (showSoon = SHOW_SOON) => ROOMS.filter((r) => showSoon || !r.soon);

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
export const roomOpen = (progress, id) => { const r = roomById(id); return !!r && !r.soon && isBookFinished(progress, r.book); };
/** The way in shows once any room can be worked on (or already has been). */
export const libraryOpen = (progress) => shownRooms().some((r) => roomOpen(progress, r.id) || stepsOf(progress, r.id));
export const priceOf = (progress, id) => (stepsOf(progress, id) >= STEPS || !PRICES[id] ? null : PRICES[id][stepsOf(progress, id)]);
export const canRestore = (progress, id) => { const c = priceOf(progress, id); return c !== null && roomOpen(progress, id) && progress.fines >= c; };

/** Restore one step: a new progress object, or the same one if it can't be done. The first Café step puts its snack on the tray. */
export function restore(progress, id) {
  if (!canRestore(progress, id)) return progress;
  const library = { ...progress.library, [id]: stepsOf(progress, id) + 1 };
  if (id === 'cafe' && !library.snack) library.snack = 'tea';
  return { ...progress, fines: progress.fines - priceOf(progress, id), library };
}

/** The snack taken into story runs (null until the Café serves one). */
export const snackOf = (progress) => SNACKS.find((s) => s.id === progress.library?.snack && stepsOf(progress, 'cafe') >= s.step) || null;
/**
 * The Map Room's line on the door screen, or '' when there is nothing to tell. `offers` = the doors behind the next room
 * (doorOffer's ids, names already looked up), `kind` = the kind of the room after those.
 */
export function mapLine(steps, offers, kind) {
  if (!steps || !offers.length) return '';
  const doors = steps === 1 ? offers.slice(0, 1) : offers;
  const extra = steps >= 3 && kind ? ` · then ${kind}` : '';
  return `🗺️ Past the next room: ${doors.join(' or ')}${extra}`;
}
export function chooseSnack(progress, id) {
  const s = SNACKS.find((x) => x.id === id);
  return s && stepsOf(progress, 'cafe') >= s.step ? { ...progress, library: { ...progress.library, snack: id } } : progress;
}
