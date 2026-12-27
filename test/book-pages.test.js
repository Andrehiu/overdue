// "How this book works": which room opens with the two pages, and what is on them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BOOK_PAGES, pagesDue, pagesFlag } from '../src/book-pages.js';
import { PICS } from '../src/page-pics.js';
import { BOOKS } from '../src/books.js';
import { WINGS, chapterFor } from '../src/story.js';
import { TIDE, newNoiseTide, stepTide } from '../src/noise-tide.js';

const mech = (wing) => WINGS[wing - 1].mechanic ?? chapterFor(wing).mechanic;
const room = (wing, more = {}) => ({ story: true, wing, mechanic: mech(wing), seen: [], ...more });

test('every book has two short pages, each with its own picture', () => {
  const pics = [];
  for (const b of BOOKS) {
    const pages = BOOK_PAGES[b.id];
    assert.equal(pages?.length, 2, b.id);
    for (const p of pages) { assert.ok(p.text.length <= 66 && p.tag.length <= 6, p.text); assert.ok(PICS[p.pic]?.startsWith('UklGR'), `${p.pic}: a WebP picture`); pics.push(p.pic); }
  }
  assert.equal(new Set(pics).size, pics.length); assert.deepEqual(Object.keys(PICS).sort(), pics.sort());
});

test('the first main chapter of every book opens with its pages, once', () => {
  for (const b of BOOKS) {
    assert.equal(pagesDue(room(b.main[0])), b.id);
    assert.equal(pagesDue(room(b.main[3])), b.id, 'also in the middle of a book');
    assert.equal(pagesDue(room(b.main[0], { seen: [pagesFlag(b.id)] })), null);
  }
});

test('never in endless, the guided room, a boss room, a special room or on top of a returning shift', () => {
  for (const why of [{ story: false }, { guide: true }, { boss: true }, { special: true }, { back: true }]) assert.equal(pagesDue(room(1, why)), null, JSON.stringify(why));
  assert.equal(pagesDue(), null);
});

test('a lost chapter without the water keeps the Sunken pages for a room that has it', () => {
  for (const w of [12, 14, 16]) assert.equal(pagesDue(room(w)), null);
  for (const w of [3, 5, 6, 8, 9]) assert.equal(pagesDue(room(w)), 'nightshift');
});

test('the water page tells the truth: it rises on its own, sooner when loud, and SHHH! takes one mark', () => {
  const grid = { cols: 20, rows: 12, cell: 30, solid: new Uint8Array(240) };
  const first = (noise) => { const s = newNoiseTide(grid); let t = 0; while (!s.level && t < 60) { stepTide(s, 0.05, { noise }); t += 0.05; } return t; };
  assert.ok(first(0) < 60 && first(1) < first(0));
  const s = newNoiseTide(grid); s.level = 2; s.phase = 'hold'; s.wait = TIDE.hold; stepTide(s, 0.01, { shhh: true }); assert.equal(s.level, 1);
});
