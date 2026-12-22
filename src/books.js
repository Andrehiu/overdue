// The seven books of story mode: which wings belong to which book, in order. Pure data + helpers (no DOM), unit-tested.
// Existing wings are never renumbered. A book whose wings don't exist yet is "not built".

export const EXISTING_WINGS = 18;   // wings that existed before the books: their tier is wing - 1
let built = EXISTING_WINGS;         // how many wings exist now; story.js raises it when a book file adds wings (no import back: that would be a cycle)
export const setBuiltWings = (n) => { built = n; };
// This is the one list of books: names, rules, spine colours and wings. src/art/shelf.js only draws them.
export const BOOKS = [
  { id: 'nightshift', name: 'The Night Shift', rule: 'Louder pays more, and wakes more.', spine: '#2f6fc0', main: [1, 2, 4, 7, 10], lost: [3, 5, 6, 8, 9], boss: 'The Night Editor' },
  { id: 'sunken', name: 'The Sunken Stacks', rule: 'The tide rises. Loud raises it faster.', spine: '#1f9a8c', main: [11, 13, 15, 17, 18], lost: [12, 14, 16], boss: 'Old Inkmaw' },
  { id: 'horror', name: 'The Horror', rule: "The Quiet One hunts by sound, and nothing can kill it.", spine: '#6a4fb0', main: [19, 20, 21, 22, 23], lost: [], boss: null },
  { id: 'western', name: 'The Western', rule: 'When the bell rings, draw in time to clear the room.', spine: '#c98a45', main: [24, 25, 26, 27, 28], lost: [], boss: null },
  { id: 'conservatory', name: 'The Overgrown Conservatory', rule: 'Vines close your paths and books cut them, but loud makes them grow.', spine: '#4f9a45', main: [29, 30, 31, 32, 33], lost: [], boss: null },
  { id: 'clockwork', name: 'The Clockwork Archive', rule: 'The floor turns and carries everything, and loud speeds it up.', spine: '#b08a2c', main: [34, 35, 36, 37, 38], lost: [], boss: null },
  { id: 'unwritten', name: 'The Unwritten', rule: 'The room draws itself around you, and loud erases the floor.', spine: '#e9e0c8', main: [39, 40, 41, 42, 43], lost: [], boss: null },
];
/** Difficulty tiers of the new wings (19-43), as stored numbers so they can be retuned one by one. Not tuned yet: each is one step above the last. */
export const NEW_TIERS = {
  19: 18, 20: 19, 21: 20, 22: 21, 23: 22,   // The Horror
  24: 23, 25: 24, 26: 25, 27: 26, 28: 27,   // The Western
  29: 28, 30: 29, 31: 30, 32: 31, 33: 32,   // The Overgrown Conservatory
  34: 33, 35: 34, 36: 35, 37: 36, 38: 37,   // The Clockwork Archive
  39: 38, 40: 39, 41: 40, 42: 41, 43: 42,   // The Unwritten
};

/** Where a lost chapter's torn page hides: [main chapter of the same book, the noise that brings it out]. Stage 4B's torn-pages.js
 *  drops the pages from the same table. */
export const HIDDEN = { 3: [1, 'loud'], 5: [2, 'quiet'], 6: [3, 'loud'], 8: [4, 'quiet'], 9: [5, 'loud'], 12: [1, 'loud'], 14: [2, 'quiet'], 16: [4, 'loud'] };
/** The hint for a lost chapter that isn't found yet, in two sentences; null for anything else. */
export const hintFor = (wing) => (HIDDEN[wing] ? [`Hidden in chapter ${HIDDEN[wing][0]}.`, `It comes out when it's ${HIDDEN[wing][1]}.`] : null);

export const bookById = (id) => BOOKS.find((b) => b.id === id) || null;
export const wingsOf = (book) => [...book.main, ...book.lost].sort((a, b) => a - b);
/** True once every wing of the book exists in story.js. `count` = how many wings exist (tests pass their own). */
export const isBuilt = (book, count = built) => !!book && wingsOf(book).every((w) => w <= count);
export const bookOf = (wing) => BOOKS.find((b) => b.main.includes(wing) || b.lost.includes(wing)) || null;
export const isLost = (wing) => !!bookOf(wing)?.lost.includes(wing);
/** 1-5 for a main chapter, null for a lost chapter or an unknown wing. */
export function chapterOf(wing) {
  const i = bookOf(wing)?.main.indexOf(wing) ?? -1;
  return i < 0 ? null : i + 1;
}
/** The main chapter after this wing (its book's next one, else the next book's first). From a lost chapter: the next main chapter by number
 *  in the same book. null past the last built book, or for an unknown wing. */
export function nextChapter(wing, count = built) {
  const book = bookOf(wing);
  if (!book) return null;
  const inBook = book.main.find((w) => w > wing);
  if (inBook !== undefined) return inBook <= count ? inBook : null;
  const next = BOOKS[BOOKS.indexOf(book) + 1];
  return isBuilt(next, count) ? next.main[0] : null;
}
/** Difficulty tier (what difficulty() in story.js scales by): wing - 1 for the existing wings, stored for new ones, null for no wing. */
export const tierOf = (wing) => (!bookOf(wing) ? null : wing <= EXISTING_WINGS ? wing - 1 : NEW_TIERS[wing] ?? null);
