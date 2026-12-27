// The opening, the cards in the back of the books and the letter in the Codex: when they come, and the words as the owner approved them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { OPENING, LETTER, OPENING_FLAG, ENDING_FLAG, isStoryFlag, endingPending, openingDue, cardDue, cardOf, letterRows, isSigned, CARD, cardTap } from '../src/letter.js';
import { BOOKS } from '../src/books.js';
import { bookModel } from '../src/book-menu.js';
import { layoutBook, bookHits } from '../src/art/shelf.js';
import { normalizeProgress } from '../src/meta.js';
import { stubCanvas } from './art-stub.mjs';
import { drawOpening, freeOpening } from '../src/art/opening.js';

const cleared = (...w) => normalizeProgress({ fines: 0, cleared: w.flat() }), all = BOOKS.flatMap((b) => b.main);

test('three pictures and seven lines, two short lines at a time at most', () => {
  assert.equal(OPENING.length, 3); assert.deepEqual(Object.keys(LETTER), BOOKS.map((b) => b.id));
  for (const s of [...OPENING, ...Object.values(LETTER)]) { assert.ok(s.length <= 62, s); assert.ok(s.split(/[.!?] /).length <= 2, s); }
});
test('the opening comes once, before a story chapter, never over a waiting shift or Endless', () => {
  assert.ok(openingDue({ story: true })); assert.ok(!openingDue({ story: false })); assert.ok(!openingDue({ story: true, resume: true })); assert.ok(!openingDue({ story: true, seen: [OPENING_FLAG] }));
  assert.ok(isStoryFlag(OPENING_FLAG) && isStoryFlag(ENDING_FLAG) && !isStoryFlag('lib-cat') && !isStoryFlag('pages-horror'));
});
test('the card comes when the fifth chapter finishes its book for the first time', () => {
  const p = cleared(BOOKS[0].main), five = BOOKS[0].main[4];
  assert.equal(cardDue({ story: true, wing: five, first: true, progress: p }), 'nightshift');
  assert.equal(cardDue({ story: true, wing: five, first: false, progress: p }), null, 'a replay'); assert.equal(cardDue({ story: false, wing: five, first: true, progress: p }), null, 'endless');
  assert.equal(cardDue({ story: true, wing: BOOKS[0].main[3], first: true, progress: cleared(BOOKS[0].main.slice(0, 4)) }), null, 'chapter 4'); assert.equal(cardDue({ story: true, wing: BOOKS[0].lost[0], first: true, progress: p }), null, 'a lost chapter');
  assert.equal(cardDue({ story: true, wing: five, first: true, progress: cleared(five) }), null, 'an old save that skipped a chapter waits for the whole book');
  assert.equal(cardDue({ story: true, wing: BOOKS[0].main[1], first: true, progress: p }), 'nightshift', '... and gets it with whichever chapter finishes it');
});
test('players who finished books before find their lines; his name only after the ending', () => {
  const p = cleared(BOOKS[0].main, BOOKS[2].main);
  assert.deepEqual(letterRows(p).filter((r) => r.line).map((r) => r.id), ['nightshift', 'horror']); assert.equal(letterRows(p).length, 7);
  assert.equal(cardOf(p, 'sunken'), null); assert.equal(cardOf(p, 'horror').line, LETTER.horror);
  assert.ok(!isSigned(cleared(all)) && isSigned(cleared(all), [ENDING_FLAG]) && !isSigned(p, [ENDING_FLAG]));
  assert.equal(cardOf(cleared(all), 'unwritten', [ENDING_FLAG]).sign, true); assert.equal(cardOf(cleared(all), 'horror', [ENDING_FLAG]).sign, false);
});
test('the open book: a tappable card once earned, clear of the title row, the lost chapters and Start', () => {
  for (const [W, H] of [[951, 669], [844, 390], [667, 331], [1180, 820]]) for (const b of BOOKS) {
    const m = bookModel(cleared(all), b.id, 'c0', { seen: [ENDING_FLAG] }), L = layoutBook(W, H, {}, m.lost.length), hit = bookHits(L, m).find((h) => h.id === 'card'); assert.ok(hit, b.id);
    const bottom = m.lost.length ? L.lost[0].y : L.start.y; assert.ok(hit.y >= L.left.y && hit.y + hit.h <= bottom && hit.x >= L.inner.x - 1 && hit.x + hit.w <= L.inner.x + L.inner.w + 1, `${b.id} ${W}x${H} ${JSON.stringify(hit)}`);
    assert.ok(hit.w >= 44 && hit.h >= 40, `${b.id} ${W}x${H} ${hit.w}x${hit.h}`);
    if (m.lost.length) assert.ok(!bookModel(cleared(all), b.id, 'l0').card, 'a lost chapter picked: its own words need the room');
    assert.ok(!bookHits(L, bookModel(cleared(), b.id, 'c0')).some((h) => h.id === 'card'));
  }
});
test('the three pictures draw at every size, moving or still', () => {
  const { calls, ctx } = stubCanvas();
  for (const [W, H] of [[951, 669], [844, 390], [667, 331], [1180, 820]]) for (const step of [0, 1, 2]) for (const motion of [true, false]) for (const t of [0, 0.5, 3]) { const g = ctx(); drawOpening(g, W, H, { step, t, motion, dpr: 2, line: OPENING[step], tap: 1 }); assert.equal(g.depth, 0); }
  assert.equal(calls.nan, 0); freeOpening();
});
test('the card: drumming completes the line, then it stands for 0.8 s; an untouched one the same', () => {
  const drum = (every, moves) => { let shown = null; const did = []; for (let t = every; t < 9; t += every) { const d = cardTap(t, shown, moves); if (!d) continue; did.push([d, t]); if (d === 'close') break; shown = t; } return did; };
  const [show, close, ...more] = drum(0.2, true); assert.equal(show[0], 'show'); assert.equal(close[0], 'close'); assert.equal(more.length, 0); assert.ok(close[1] - show[1] >= CARD.stand - 1e-9 && close[1] < 1.7, JSON.stringify([show, close]));
  const full = CARD.from + CARD.write; assert.equal(cardTap(full + 0.7), null); assert.equal(cardTap(full + 0.81), 'close', 'written by itself: one tap'); assert.equal(cardTap(0.3), null);
  assert.deepEqual(drum(0.2, false).map((d) => d[0]), ['close'], 'motion off: it is all there at once');
});
test('an ending never seen is offered in The Unwritten, where the card is', () => {
  const done = cleared(all);
  assert.ok(endingPending(done) && !endingPending(done, [ENDING_FLAG]) && !endingPending(cleared([1, 2])));
  const offer = bookModel(done, 'unwritten', 'c0'), seen = bookModel(done, 'unwritten', 'c0', { seen: [ENDING_FLAG] });
  assert.ok(offer.ending && !offer.card && !seen.ending && seen.card.sign);
  assert.ok(!bookModel(done, 'horror', 'c0').ending, 'only the last book');
});
