// What a save has open under the books (pure, no DOM, unit-tested). It adds ONE optional field, `books`, inside
// overdue.progress.v1; no key is renamed or reshaped.
//
//   books: { v: 1,
//            opened: n,          // one-time snapshot: every wing up to n was open under the old rules, and stays open
//            pages: [wing, ...], // torn pages found, by the lost chapter each one opens
//            librarians: [id, ...] }
//
// `opened` is taken exactly once, the first time a save without `books` is seen (so also an old backup restored later).
// Anything that rewrites progress must keep `books`, or the snapshot would be retaken from the raised `unlocked`.
import { BOOKS, EXISTING_WINGS, bookById, bookOf, chapterOf, isBuilt, isLost, wingsOf } from './books.js';
import { WINGS } from './story.js';

const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const wingList = (v) => [...new Set((Array.isArray(v) ? v : []).filter((w) => Number.isInteger(w) && !!bookOf(w)))].sort((a, b) => a - b);
const idList = (v) => [...new Set((Array.isArray(v) ? v : []).filter((s) => typeof s === 'string' && s && s.length <= 40))];
const whole = (v) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? n : 0; };
const clearedOf = (p) => wingList(obj(p).cleared);

/** The old rules (normalizeProgress before the books): `unlocked`, raised to highest cleared + 1, capped at the wings that existed then. */
function oldOpened(p) {
  const cleared = clearedOf(p).filter((w) => w <= EXISTING_WINGS);
  return Math.min(EXISTING_WINGS, Math.max(1, whole(obj(p).unlocked), cleared.length ? Math.max(...cleared) + 1 : 0));
}

/** The clean `books` value for a saved progress object (raw or already normalised). Takes the snapshot if there is none.
 *  Idempotent; fields a newer version added are carried through. */
export function normalizeBooks(rawProgress) {
  const b = obj(obj(rawProgress).books);
  const opened = Number.isInteger(b.opened) && b.opened >= 1 ? Math.min(EXISTING_WINGS, b.opened) : oldOpened(rawProgress);
  return { ...b, v: whole(b.v) > 1 ? whole(b.v) : 1, opened, pages: wingList(b.pages).filter(isLost), librarians: idList(b.librarians) };
}
/** Progress with a clean `books` field (same object shape otherwise). */
const withBooks = (p) => ({ ...obj(p), books: normalizeBooks(p) });

/** Can this wing be played? Main chapter: the one before it in its book is cleared (chapter 1: the previous book's fifth).
 *  Lost chapter: its torn page was found. Either: the old rules had it open, or it has been cleared. */
export function isOpen(progress, wing, count = WINGS.length) {
  const book = bookOf(wing);
  if (!book || wing > count || !isBuilt(book, count)) return false;
  const books = normalizeBooks(progress), cleared = clearedOf(progress);
  if (wing <= books.opened || cleared.includes(wing)) return true;
  if (isLost(wing)) return books.pages.includes(wing);
  const ch = chapterOf(wing);
  if (ch > 1) return cleared.includes(book.main[ch - 2]);
  const prev = BOOKS[BOOKS.indexOf(book) - 1];
  return !prev || cleared.includes(prev.main[prev.main.length - 1]);
}
export function isBookOpen(progress, bookId, count = WINGS.length) {
  const book = bookById(bookId);
  return !!book && isBuilt(book, count) && wingsOf(book).some((w) => isOpen(progress, w, count));
}
/** All five main chapters cleared (lost chapters don't count). */
export function isBookFinished(progress, bookId) {
  const book = bookById(bookId), cleared = clearedOf(progress);
  return !!book && book.main.every((w) => cleared.includes(w));
}
/** Every wing open now, in number order. */
export const openWings = (progress, count = WINGS.length) => BOOKS.flatMap(wingsOf).filter((w) => isOpen(progress, w, count)).sort((a, b) => a - b);

/** New progress with this wing cleared. The snapshot is taken BEFORE the clear is added, so a clear never widens it. */
export function afterClear(progress, wing) {
  const p = withBooks(progress);
  if (!bookOf(wing)) return p;
  const cleared = Array.isArray(p.cleared) ? p.cleared : [];
  return { ...p, cleared: cleared.includes(wing) ? cleared : [...cleared, wing] };
}
/** New progress with the torn page of a lost chapter. Anything else is ignored. */
export function addPage(progress, wing) {
  const p = withBooks(progress);
  if (!isLost(wing) || p.books.pages.includes(wing)) return p;
  return { ...p, books: { ...p.books, pages: wingList([...p.books.pages, wing]) } };
}
/** New progress with a rescued librarian (any short string id). */
export function addLibrarian(progress, id) {
  const p = withBooks(progress);
  return { ...p, books: { ...p.books, librarians: idList([...p.books.librarians, id]) } };
}

/** The wing the title's Continue button starts: the first open, uncleared main chapter in book order; else the first open,
 *  uncleared lost chapter; else (all done) the last open main chapter, to replay. Never below wing 1. */
export function continueChapter(progress, count = WINGS.length) {
  const cleared = clearedOf(progress);
  const main = BOOKS.flatMap((b) => b.main).filter((w) => isOpen(progress, w, count));
  const lost = BOOKS.flatMap((b) => b.lost).filter((w) => isOpen(progress, w, count));
  return main.find((w) => !cleared.includes(w)) ?? lost.find((w) => !cleared.includes(w)) ?? main[main.length - 1] ?? 1;
}
