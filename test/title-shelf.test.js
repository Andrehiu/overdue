// The title's bookshelf (src/art/title-shelf.js): every book has a place, nothing stands behind the buttons, the touches stay quiet.
import test from 'node:test';
import assert from 'node:assert/strict';
import { layoutTitleShelf, breathAt, QUIET } from '../src/art/title-shelf.js';
import { BOOKS } from '../src/art/shelf.js';

const books = (open) => BOOKS.map((b, i) => ({ id: b.id, state: i < open ? 'open' : 'locked', done: 0, total: 5 }));
const SCREENS = [[844, 390, 448], [667, 331, 384], [1180, 820, 700]];   // W, H, width of the button column

test('every book stands somewhere, on screen, never behind the buttons or another book', () => {
  for (const [W, H, mw] of SCREENS) for (let open = 1; open <= 7; open++) for (const safe of [{}, { l: 47, r: 34 }]) {
    const menu = { left: (W - mw) / 2, right: (W + mw) / 2 }, L = layoutTitleShelf(W, H, menu, books(open), safe);
    const all = [...L.lit, ...L.dim].sort((a, b) => a.x - b.x), at = `${W}x${H}, ${open} open`;
    assert.equal(L.lit.length, open, at); assert.equal(L.dim.length, 7 - open, at);
    for (const s of all) {
      assert.ok(s.x >= (safe.l || 0) && s.x + s.w <= W - (safe.r || 0), `${at}: a book off the screen`);
      assert.ok(s.x + s.w <= menu.left || s.x >= menu.right, `${at}: a book behind the buttons`);
      assert.ok(s.h < L.plankY, `${at}: a book taller than the shelf`);
    }
    for (let i = 1; i < all.length; i++) assert.ok(all[i].x >= all[i - 1].x + all[i - 1].w, `${at}: books overlap`);
    assert.ok(L.cat, `${at}: no cat`);
  }
});
test('a new player sees one book lit', () => {
  const L = layoutTitleShelf(844, 390, { left: 224, right: 620 }, books(1));
  assert.deepEqual(L.lit.map((s) => s.id), ['nightshift']);
});
test('the quiet touches are rare and short, and the cat ends as it began', () => {
  assert.ok(QUIET.every[0] >= 15 && Math.max(...Object.values(QUIET.s)) <= 5);
  assert.equal(breathAt(0), 0); assert.equal(breathAt(1), 0); assert.ok(breathAt(0.25) > 0.99);
});
