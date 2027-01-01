// Torn pages (src/torn-pages.js): the table, when a page comes out, where it lands.
import test from 'node:test';
import assert from 'node:assert/strict';
const T = await import('../src/torn-pages.js');
const { BOOKS } = await import('../src/books.js');
const { Rng } = await import('../src/util.js');

const calm = { alive: true };

test('every page sits in a main chapter and opens a lost chapter of the same book, once', () => {
  for (const id of ['nightshift', 'sunken']) {
    const book = BOOKS.find((b) => b.id === id), mine = Object.entries(T.PAGES).filter(([w]) => book.main.includes(+w));
    assert.deepEqual(mine.map(([, p]) => p.lost).sort((a, b) => a - b), book.lost);
    for (const [, p] of mine) { const h = T.hintFor(p.lost); assert.ok(h.includes(book.name) && h.length < 110, h); }
  }
  assert.equal(T.hintFor(1), '');
});

test('no hunt in endless, lost or unlisted chapters, room 1, a boss room, or once it is owned', () => {
  const base = { story: true, wing: 1, room: 2, boss: false, owned: [] };
  assert.ok(T.newHunt(base));
  for (const off of [{ story: false }, { wing: 3 }, { wing: 15 }, { room: 1 }, { boss: true }, { owned: [3] }]) assert.equal(T.newHunt({ ...base, ...off }), null);
});

test('streak: the first time the kill streak reaches 15', () => {
  const h = T.newHunt({ story: true, wing: 1, room: 2 });
  assert.equal(h.when, 'streak');
  assert.equal(T.stepHunt(h, 1, { streak: T.STREAK - 1, alive: true }), false);
  assert.deepEqual(T.huntProgress(h, 7), { when: 'streak', now: 7, of: T.STREAK });
  assert.equal(T.stepHunt(h, 0.01, { streak: T.STREAK }), true);
  assert.equal(T.stepHunt(h, 0.01, { streak: T.STREAK }), false);
  assert.equal(T.huntProgress(h, 20), null);
});

test('unhit: 15 s in a row without a hit while monsters are alive; a hit starts it again, an empty room does not count', () => {
  const h = T.newHunt({ story: true, wing: 2, room: 3 }), n = T.UNHIT_S;
  for (let i = 0; i < n - 1; i++) assert.equal(T.stepHunt(h, 1, calm), false);
  assert.equal(T.huntProgress(h).now, n - 1);
  assert.equal(T.stepHunt(h, 1, { hit: true, alive: true }), false);
  assert.equal(T.huntProgress(h).now, 0);
  for (let i = 0; i < n - 1; i++) T.stepHunt(h, 1, calm);
  assert.equal(T.stepHunt(h, 5, { alive: false }), false);
  assert.equal(T.stepHunt(h, 1, calm), true);
});

test('it lands on reachable open floor 100 to 220 px from the player', () => {
  const cols = 30, rows = 16, cell = 30, walk = new Uint8Array(cols * rows);
  for (let y = 0; y < rows; y++) walk[y * cols + 15] = 1;   // a wall across the room
  for (let seed = 1; seed < 60; seed++) {
    const p = T.landingSpot({ walk, cols, rows, cell, x: 300, y: 240, rng: new Rng(seed) }), d = Math.hypot(p.x - 300, p.y - 240);
    assert.ok(d >= T.NEAR && d <= T.FAR, `${d}`);
    assert.ok(p.x < 15 * cell, 'never across the wall');
    assert.equal(walk[Math.floor(p.y / cell) * cols + Math.floor(p.x / cell)], 0);
  }
});

test('the Pause screen gives the clue only where a page can still drop', async () => {
  const { pauseClue } = await import('../src/torn-pages.js');
  assert.match(pauseClue({ wing: 1, room: 2, boss: false, owned: [] }), /Reach a 15 streak/);
  assert.match(pauseClue({ wing: 2, room: 3, boss: false, owned: [] }), /Go 15 s without a hit/);
  for (const where of [{ wing: 1, room: 1 }, { wing: 1, room: 9, boss: true }, { wing: 1, room: 2, owned: [3] }, { wing: 3, room: 2 }]) assert.equal(pauseClue({ owned: [], ...where }), '', JSON.stringify(where));
});
