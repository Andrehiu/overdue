// The seven books of story mode: which wings belong to which book, in order. Pure data + helpers (no DOM), unit-tested.
// Existing wings are never renumbered. A book whose wings don't exist yet is "not built".
import { WINGS } from './story.js';

export const EXISTING_WINGS = 18;   // wings that existed before the books: their tier is wing - 1
export const BOOKS = [
  { id: 'nightshift', name: 'Night Shift', rule: 'Louder pays more, and wakes more.', spine: '#8c2f39', main: [1, 2, 4, 7, 10], lost: [3, 5, 6, 8, 9], boss: 'The Night Editor' },
  { id: 'sunken', name: 'The Sunken Stacks', rule: 'The tide rises. Loud raises it faster.', spine: '#1f6f78', main: [11, 13, 15, 17, 18], lost: [12, 14, 16], boss: 'Old Inkmaw' },
  { id: 'horror', name: 'The Horror', rule: "The Quiet One hunts by sound, and nothing can kill it.", spine: '#4b2a63', main: [19, 20, 21, 22, 23], lost: [], boss: null },
  { id: 'western', name: 'The Western', rule: 'Your throws stop for a quick-draw duel, where louder is faster and pays a bigger bounty.', spine: '#a8662b', main: [24, 25, 26, 27, 28], lost: [], boss: null },
  { id: 'conservatory', name: 'The Overgrown Conservatory', rule: 'Vines close your paths and books cut them, but loud makes them grow.', spine: '#3f7d3a', main: [29, 30, 31, 32, 33], lost: [], boss: null },
  { id: 'clockwork', name: 'The Clockwork Archive', rule: 'The floor turns and carries everything, and loud speeds it up.', spine: '#b59a3c', main: [34, 35, 36, 37, 38], lost: [], boss: null },
  { id: 'unwritten', name: 'The Unwritten', rule: 'The room draws itself around you, and loud erases the floor.', spine: '#d9d2c0', main: [39, 40, 41, 42, 43], lost: [], boss: null },
];
/** Difficulty tiers of the new wings (19+), as stored numbers. Not tuned yet: tierOf() gives null. */
export const NEW_TIERS = {};

export const bookById = (id) => BOOKS.find((b) => b.id === id) || null;
export const wingsOf = (book) => [...book.main, ...book.lost].sort((a, b) => a - b);
/** True once every wing of the book exists in story.js. `count` = how many wings exist (tests pass their own). */
export const isBuilt = (book, count = WINGS.length) => !!book && wingsOf(book).every((w) => w <= count);
export const bookOf = (wing) => BOOKS.find((b) => b.main.includes(wing) || b.lost.includes(wing)) || null;
export const isLost = (wing) => !!bookOf(wing)?.lost.includes(wing);
/** 1-5 for a main chapter, null for a lost chapter or an unknown wing. */
export function chapterOf(wing) {
  const i = bookOf(wing)?.main.indexOf(wing) ?? -1;
  return i < 0 ? null : i + 1;
}
/** The main chapter after this wing (its book's next one, else the next book's first). From a lost chapter: the next main chapter by number
 *  in the same book. null past the last built book, or for an unknown wing. */
export function nextChapter(wing, count = WINGS.length) {
  const book = bookOf(wing);
  if (!book) return null;
  const inBook = book.main.find((w) => w > wing);
  if (inBook !== undefined) return inBook <= count ? inBook : null;
  const next = BOOKS[BOOKS.indexOf(book) + 1];
  return isBuilt(next, count) ? next.main[0] : null;
}
/** Difficulty tier: wing - 1 for the existing wings; stored (or null until tuned) for new ones. */
export const tierOf = (wing) => (!bookOf(wing) ? null : wing <= EXISTING_WINGS ? wing - 1 : NEW_TIERS[wing] ?? null);
