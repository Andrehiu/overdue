// What the story menus show (src/book-menu.js): shelf states, the open book, hints, "next chapter" and labels. Pure, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
const M = await import('../src/book-menu.js');
const { normalizeProgress } = await import('../src/meta.js');
const { BOOKS } = await import('../src/books.js');
const { hintFor, hintLines } = await import('../src/torn-pages.js');

const P = (o) => normalizeProgress(o);
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

test('shelf: a new save, a finished first book, and locked books', () => {
  const fresh = M.shelfModel(P({}));
  assert.deepEqual(fresh.books.map((b) => b.state), ['open', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked']);
  assert.equal(fresh.next, 'nightshift');
  const p = P({ cleared: range(1, 10), unlocked: 11 }), m = M.shelfModel(p);
  assert.deepEqual(m.books.slice(0, 2).map((b) => [b.state, b.done, b.total]), [['done', 5, 5], ['open', 0, 5]]);
  assert.equal(M.lockedWhy(P({}), 'sunken'), 'Finish The Night Shift to open');
  assert.equal(M.lockedWhy(P({}), 'conservatory'), 'Finish The Western to open');
  assert.equal(M.lockedWhy(P({}), 'unwritten'), 'Finish The Clockwork Archive to open');
  assert.equal(M.shelfModel(P({}), { tester: true }).books[1].state, 'open');
});

test('shelf: the Next tag is on the book Continue would open, for a brand-new player on The Night Shift', () => {
  assert.equal(M.shelfModel(P({})).next, 'nightshift');
  assert.equal(M.shelfModel(P({ cleared: [1, 4, 7, 10, 2], unlocked: 11 })).next, M.contInfo(P({ cleared: [1, 4, 7, 10, 2], unlocked: 11 })).wing > 10 ? 'sunken' : 'nightshift');
  for (const p of [P({}), P({ cleared: [1, 2], unlocked: 3 })]) assert.equal(BOOKS.find((b) => b.id === M.shelfModel(p).next).name, M.contInfo(p).book);
  assert.ok(M.shelfModel(P({}), { tester: true }).books.every((b) => b.state === 'open'));
  assert.equal(M.openBooks(P({})), 1); assert.equal(M.openBooks(P({}), true), BOOKS.length);
});

test('open book: rows, best result, lost chapters and the starting selection', () => {
  const p = P({ unlocked: 1, cleared: [1], best: { 1: 7, 2: 4 }, books: { opened: 1 } });
  assert.equal(M.selFor(p, 'nightshift'), 'c1');
  const b = M.bookModel(p, 'nightshift', 'c1');
  assert.deepEqual(b.chapters.map((c) => c.state), ['cleared', 'new', 'locked', 'locked', 'locked']);
  assert.equal(b.chapters[1].best, 'Room 4/7'); assert.equal(b.chapters[0].best, undefined);
  assert.equal(b.lost.every((l) => !l.found), true); assert.equal(b.hint, undefined);
  assert.deepEqual(M.bookModel(p, 'nightshift', 'l1').hint, ['Hidden in chapter 2.', 'Go 20 s without a hit there.']);
  assert.equal(M.selFor(P({ cleared: range(1, 10) }), 'nightshift'), 'c4', 'a finished book offers its last chapter');
  assert.equal(M.selFor(p, 'nightshift', 1), 'c0', 'a named wing wins');
});

test('every lost chapter has a hint', () => {
  for (const b of BOOKS) for (const w of b.lost) { assert.ok(hintFor(w), `wing ${w}`); assert.equal(hintLines(w).length, 2, `wing ${w}`); }
  assert.equal(hintFor(1), ''); assert.equal(hintLines(1), null);
});

test('next chapter: along the book, into the next book, and nothing after the last chapter', () => {
  const after = (cleared) => P({ cleared, books: { opened: 1 } });
  assert.equal(M.nextUp(after([1]), 1), 2);
  assert.equal(M.nextUp(after([1, 2, 4, 7, 10]), 10), 11);
  assert.equal(M.nextUp(P({ cleared: range(1, 18) }), 18), 19);
  assert.equal(M.nextUp(P({ cleared: range(1, 28) }), 28), 29);
  assert.equal(M.nextUp(P({ cleared: range(1, 33) }), 33), 34);
  assert.equal(M.nextUp(P({ cleared: range(1, 38) }), 38), 39);
  assert.equal(M.nextUp(P({ cleared: range(1, 43) }), 43), null);
  assert.equal(M.nextUp(P({ cleared: [1, 2, 3], books: { opened: 4 } }), 3), 4, 'from a lost chapter: the next main one');
});

test('labels, Continue and the lost-chapter news', () => {
  assert.equal(M.placeName(4), 'The Night Shift · Chapter 3');
  assert.equal(M.placeName(12), 'The Sunken Stacks · Lost chapter');
  assert.equal(M.contInfo(P({})).wing, 1);
  assert.deepEqual(M.lostNews(P({}), 3), { id: 'periodicals', name: 'Periodicals', found: 1, total: 5 });
});

test('the open book names the selected chapter\'s Editions, only when it has any', () => {
  const p = P({ cleared: range(1, 3) });
  assert.equal(M.bookModel(p, 'nightshift', 'c0').note, undefined, 'the tutorial chapter has none');
  assert.equal(M.bookModel(p, 'nightshift', 'c1').note, "Editions: Annotated");
  assert.equal(M.bookModel(P({}), 'nightshift', 'l0').note, undefined, 'an unfound lost chapter gives nothing away');
});

test('shelf: all seven books finished says so; lost chapters only, or half way, still continue', async () => {
  const { BOOKS } = await import('../src/books.js');
  const main = BOOKS.flatMap((b) => b.main), lost = BOOKS.flatMap((b) => b.lost);
  const at = (done) => M.shelfModel(P({ cleared: done, unlocked: 44 }));
  const everything = at([...main, ...lost]);
  assert.equal(everything.msg, 'All seven books finished');
  assert.equal(everything.next, null);
  const lostLeft = at(main);
  assert.equal(lostLeft.msg, 'All seven books finished');
  assert.equal(lostLeft.next, 'nightshift');   // a lost chapter is still to play
  for (const some of [lost, main.slice(0, 12)]) {
    const m = at(some);
    assert.equal(m.msg, '');
    assert.ok(m.next);
  }
});

test('title and shelf: with every chapter done, Continue becomes "play again" the first book, never a chapter', () => {
  const main = BOOKS.flatMap((b) => b.main), lost = BOOKS.flatMap((b) => b.lost);
  const done = P({ cleared: [...main, ...lost], unlocked: 43 });
  assert.equal(M.contInfo(done).again, 'The Night Shift');
  assert.equal(M.shelfModel(done).next, null);
  for (const [what, p] of [['new player', P({})], ['mid-way', P({ cleared: [1, 2], unlocked: 3 })], ['every main chapter, lost ones left', P({ cleared: main, unlocked: 43 })],
    ['only the lost chapters', P({ cleared: lost, books: { opened: 1, pages: lost } })]]) assert.equal(M.contInfo(p).again, undefined, what);
});

test('reset progress: everything goes except that the 2.0 notice was seen', async () => {
  const { resetProgress } = await import('../src/meta.js');
  const used = P({ fines: 500, cleared: [1, 2], unlocked: 3, books: { opened: 3, notice: true } });
  assert.deepEqual(resetProgress(used), { ...P(null), books: { ...P(null).books, notice: true } });
  assert.deepEqual(resetProgress(P({ fines: 5 })), P(null), 'a player who has not seen it still will');
});
