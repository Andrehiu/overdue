// What the story menus show, worked out from a save: the shelf, the open book, "next chapter" and the book / chapter / room labels.
// Pure (no DOM), unit-tested. Drawing: src/art/shelf.js. Screens: src/bookshelf.js. Unlock rules: src/book-progress.js.
import { cardOf, endingPending } from './letter.js';
import { BOOKS, bookById, bookOf, chapterOf, isBuilt, nextChapter } from './books.js';
import { hintLines } from './torn-pages.js';
import { PAGE_LINES } from './story-lines.js';
import { editionName } from './editions.js';
import { continueChapter, isBookFinished, isBookOpen, isOpen, normalizeBooks } from './book-progress.js';
import { WINGS, roomsIn } from './story.js';

const cleared = (p) => (Array.isArray(p?.cleared) ? p.cleared : []);
/** Can this wing be played? Tester mode opens every built wing. */
export const playable = (progress, wing, tester = false) => (tester ? wing >= 1 && wing <= WINGS.length : isOpen(progress, wing));

/** "Chapter 2" or "Lost chapter". */
export const chapterLabel = (wing) => { const n = chapterOf(wing); return n ? `Chapter ${n}` : 'Lost chapter'; };
/** "The Night Shift · Chapter 2" */
export const placeName = (wing) => { const b = bookOf(wing); return b ? `${b.name} · ${chapterLabel(wing)}` : chapterLabel(wing); };

/** The wing the one-tap Continue starts, as the title says it. `again` (the first book's name) is set when
 *  there is nothing left to continue: all 35 chapters done and no lost chapter waiting. The button then opens that book. */
export function contInfo(progress) {
  const wing = continueChapter(progress);
  const again = BOOKS.every((b) => isBookFinished(progress, b.id)) && cleared(progress).includes(wing);
  return { wing, chapter: chapterOf(wing), name: WINGS[wing - 1].name, book: bookOf(wing).name, ...(again ? { again: BOOKS[0].name } : {}) };
}

export function spineState(progress, book, tester = false) {
  if (!isBuilt(book)) return 'soon';
  if (isBookFinished(progress, book.id)) return 'done';
  return tester || isBookOpen(progress, book.id) ? 'open' : 'locked';
}
/** How many books can be opened now. */
export const openBooks = (progress, tester = false) => BOOKS.filter((b) => ['open', 'done'].includes(spineState(progress, b, tester))).length;
/** `next` = the book Continue would open (it wears the "Next" tag), or null when nothing is left to continue. */
export function shelfModel(progress, { tester = false, msg = '', sel = null, signed = false } = {}) {
  const c = contInfo(progress);
  // All 35 chapters done: the shelf says so. With no lost chapter left to continue either, no book is next.
  const all = BOOKS.every((b) => isBookFinished(progress, b.id));
  return {
    fines: progress.fines, msg: msg || (all ? 'All seven books finished' : ''), sel, ...(signed ? { signed } : {}),   // his name is on the spines
    next: c.again ? null : bookOf(c.wing).id,
    books: BOOKS.map((b) => ({ id: b.id, state: spineState(progress, b, tester), done: b.main.filter((w) => cleared(progress).includes(w)).length, total: b.main.length })),
  };
}
/** Why a spine can't be opened. */
export function lockedWhy(progress, bookId) {
  const i = BOOKS.findIndex((b) => b.id === bookId), b = BOOKS[i];
  if (!isBuilt(b)) return 'Coming later';
  return `Finish ${BOOKS[i - 1].name} to open`;
}

/** Which row starts selected: the given wing, else the next one to play in this book. 'c0'..'c4' or 'l0'... */
export function selFor(progress, bookId, wing = null, tester = false) {
  const book = bookById(bookId), c = continueChapter(progress), done = cleared(progress);
  const pick = [wing, c, ...book.main, ...book.lost].find((w) => w && bookOf(w) === book && playable(progress, w, tester) && (w === wing || w === c || !done.includes(w)))
    ?? [...book.main].reverse().find((w) => playable(progress, w, tester)) ?? book.main[0];
  return book.main.includes(pick) ? `c${book.main.indexOf(pick)}` : `l${book.lost.indexOf(pick)}`;
}
export const wingOfSel = (bookId, sel) => { const b = bookById(bookId); return (String(sel)[0] === 'l' ? b.lost : b.main)[+String(sel).slice(1)]; };

export function bookModel(progress, bookId, sel, { tester = false, waiting = null, seen = [] } = {}) {
  const book = bookById(bookId), done = cleared(progress), card = String(sel)[0] !== 'l' && cardOf(progress, bookId, seen);   // a picked lost chapter needs its room on the page
  const row = (w) => {
    const best = progress.best?.[w];
    return { id: WINGS[w - 1].id, name: WINGS[w - 1].name, state: done.includes(w) ? 'cleared' : playable(progress, w, tester) ? 'new' : 'locked', ...(best && !done.includes(w) ? { best: `Room ${best}/${roomsIn(w)}` } : {}) };
  };
  const ending = bookId === 'unwritten' && endingPending(progress, seen);   // the offer stands where the card is, until it was seen
  const w = wingOfSel(bookId, sel), found = playable(progress, w, tester);
  const editions = (String(sel)[0] !== 'l' || found) && WINGS[w - 1]?.editions;
  return {
    id: bookId, fines: progress.fines, sel, chapters: book.main.map(row),
    ...(waiting === w ? { resume: true } : {}),   // the picked chapter has a shift waiting: Start says Continue
    lost: book.lost.map((x) => ({ id: WINGS[x - 1].id, name: WINGS[x - 1].name, found: playable(progress, x, tester) })),
    ...(editions && editions.length ? { note: `Editions: ${editions.map(editionName).join(' · ')}` } : {}),
    ...(ending ? { ending } : card ? { card } : {}),   // finished: the library card in its back
    ...(String(sel)[0] === 'l' && !found ? { hint: hintLines(w) } : {}),
    ...(String(sel)[0] === 'l' && found && PAGE_LINES[w] ? { rule: PAGE_LINES[w] } : {}),   // the page's own words, where the book's rule stands, beside its lost chapters
  };
}

/** The chapter "Next chapter" starts after clearing `wing`: the next one in its book, then the next book's first. From a lost
 *  chapter (or if that one is shut) whatever Continue would start. null when there is nothing after it. */
export function nextUp(progress, wing, tester = false) {
  const n = nextChapter(wing, WINGS.length);
  if (n && playable(progress, n, tester)) return n;
  if (!n) return null;
  const c = continueChapter(progress);
  return c !== wing ? c : null;
}

/** A lost chapter found in play (`wing`), as drawLostFound / drawLostCard want it. */
export function lostNews(progress, wing) {
  const book = bookOf(wing);
  if (!book) return null;
  const pages = new Set([...normalizeBooks(progress).pages, wing]);
  return { id: WINGS[wing - 1].id, name: WINGS[wing - 1].name, found: book.lost.filter((w) => pages.has(w) || isOpen(progress, w)).length, total: book.lost.length };
}
