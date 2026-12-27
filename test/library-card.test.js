// The library card: one drawing for the card screen, the open book, the Codex letter and the ending.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drawLibraryCard, cardHeight, stampBox, NAME } from '../src/art/library-card.js';
import { BOOKS } from '../src/books.js';

function stub() {
  const said = [], c = { depth: 0, said, font: '', globalAlpha: 1, measureText: (t) => ({ width: t.length * parseFloat(/([\d.]+)px/.exec(c.font)[1]) * 0.55 }), save: () => c.depth++, restore: () => c.depth--, fillText: (t) => said.push(t) };
  return new Proxy(c, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
}

test('every book has its card: its name, the whole line in at most four rows, nothing left open', () => {
  const line = 'Every spring I sent them out. Every spring they came back.';
  for (const b of BOOKS) for (const w of [150, 300, 500]) {
    const c = stub(), h = drawLibraryCard(c, 5, 5, w, { book: b.id, line, min: 11 });
    assert.equal(h, cardHeight(w)); assert.equal(c.depth, 0); assert.ok(c.said.includes(b.name));
    const rows = c.said.filter((t) => t !== b.name && t !== 'Borrowed by: nobody'); assert.equal(rows.join(' '), line); assert.ok(rows.length <= 4); assert.ok(rows.every((t) => t.includes(' ')), 'no word alone on a row');
  }
});
test('the line is written letter by letter', () => {
  const c = stub(); drawLibraryCard(c, 0, 0, 300, { book: 'western', line: 'After that, I struck first.', k: 0.5 }); assert.equal(c.said.slice(2).join(' ').trim(), 'After that, I');
  const d = stub(); drawLibraryCard(d, 0, 0, 300, { book: 'western', line: 'After that, I struck first.', k: 0 }); assert.deepEqual(d.said, ['The Western', 'Borrowed by: nobody']);
});
test('no stamp until it falls; its letters and his name', () => {
  const said = (o) => { const c = stub(); drawLibraryCard(c, 0, 0, 300, o); assert.equal(c.depth, 0); return c.said; };
  assert.ok(!said({ stamp: 0 }).includes('O') && !said().includes('O'));
  for (const o of [{ stamp: 0.3 }, { stamp: 1 }, { stamp: 1, split: 0.5 }, { stamp: 1, split: 1 }]) { const t = said(o); assert.ok(t.includes('O') && t.includes('VERDUE')); }
  assert.ok(said().includes('Borrowed by') && !said({ stamp: 1 }).includes('Borrowed by: nobody'), 'the empty card leaves it open');
  const last = (sign) => said({ book: 'unwritten', line: 'So I wrote someone.', sign }); assert.ok(last(true).includes('Borrowed by: you') && last(false).includes('Borrowed by: nobody'), 'you borrowed it, once he has signed');
  assert.ok(said({ sign: true }).includes(NAME)); const b = stampBox(10, 10, 300); assert.ok(b.x > 10 && b.x + b.w < 310 && b.y + b.h < 10 + cardHeight(300));
});
