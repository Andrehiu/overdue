// The rogue authors' entrance (src/entrance.js) and its picture (src/art/entrances.js); the warm last hit is in look-moments.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx } = stubCanvas();
const E = await import('../src/entrance.js');
const A = await import('../src/art/entrances.js');
const { AUTHOR_KINDS, freeAuthor } = await import('../src/art/authors.js');
const { roomsIn } = await import('../src/story.js');
const run = (s, dt = 1 / 60) => { const seen = []; let t = 0; while (s.on && t < 9) { const w = E.tick(s, dt); t += dt; if (w) seen.push(w); } return { t, seen }; };

test('at most 2 s, shorter the second time, and each beat once', () => {
  const s = E.newEntrance(); E.arrive(s, {}, 1, {}); const a = run(s); assert.ok(a.t <= 2.02 && a.t > 1.9, `${a.t}`); assert.deepEqual(a.seen, ['land', 'stamp', 'done']);
  E.arrive(s, {}, 1, {}); const b = run(s); assert.ok(b.t < a.t / 2, `${b.t}`); assert.deepEqual(b.seen, ['land', 'stamp', 'done']);
  E.arrive(s, {}, 2, {}); assert.equal(s.on.short, false, 'another chapter, another author');
});
test('an old save that has reached the last room has met him', () => {
  for (const [best, short] of [[{}, false], [{ 24: roomsIn(24) - 1 }, false], [{ 24: roomsIn(24) }, true]]) { const s = E.newEntrance(); E.arrive(s, {}, 24, { best }); assert.equal(s.on.short, short); }
});
test('a tap skips it, but not one already on its way; time only runs when told', () => {
  const s = E.newEntrance(); assert.equal(E.skip(s), false); E.arrive(s, {}, 1, {}); assert.equal(E.skip(s), false); assert.ok(E.holding(s));
  E.tick(s, 0.3); assert.equal(E.skip(s), true); assert.ok(!E.holding(s)); assert.equal(E.tick(s, 0.1), null);
});
test('reduced motion: one still picture, the same from first frame to last', () => {
  const s = E.newEntrance(); E.arrive(s, {}, 1, { motion: false }); const p = E.pose(s.on); assert.deepEqual([p.open, p.card, p.fade], [1, 1, 0]); E.tick(s, 0.7); assert.deepEqual(E.pose(s.on), p); assert.deepEqual(run(s).seen, ['done']);
});
test('every kind draws at every moment, on warmed sprites only, and leaves the canvas as it was', () => {
  for (const kind of [...AUTHOR_KINDS, 'author']) {
    const q = { kind, x: 700, y: 130, vs: 1.2, name: 'Bounty Bill Overleaf', book: 'Alive, Preferably on Time', W: 1470, H: 680 };
    const all = (motion) => { for (const wing of [1, 1]) { const s = E.newEntrance(); E.arrive(s, q, wing, { motion }); for (let i = 0; i < 40 && s.on; i++) { const c = ctx(); c.globalAlpha = 1; A.drawEntrance(c, s.on, E.pose(s.on), { time: i / 20, motion, player: { x: 700, y: 400 } }); assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); E.tick(s, 0.05); } } };
    A.warmEntrance(kind, q.name, q.book); all(true); all(false); const n = calls.canvases; all(true); all(false); assert.equal(calls.canvases, n);
    freeAuthor(kind);
  }
  for (const k of [0, 0.01, 0.5, 0.99, 1, NaN]) { const c = ctx(); c.globalAlpha = 1; A.drawLastHit(c, 50, 50, k, 1470, 680); assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); }
  assert.equal(calls.nan, 0);
});
test('a boss who lands on you does nothing until you have stood clear of him once', () => {
  const p = { x: 100, y: 100, r: 12 };
  for (const cr of [undefined, 22, 60, 0, -100]) {
    const e = { x: 100, y: 100, r: 46, cr }; assert.equal(E.justLanded(e, p), true); assert.equal(E.justLanded(e, { ...p, x: 100 + 58 }), true, 'touching is not clear');
    assert.equal(E.justLanded(e, { ...p, x: 260 }), false); assert.equal(E.justLanded(e, p), false, 'and from then on he is as before');
  }
  const far = { x: 500, y: 100, r: 46 }; assert.equal(E.justLanded(far, p), false, 'never stood on: his body counts from the first step');
});
test('the book bosses: every moment draws on sprites built at the door, and leaves the canvas as it was', async () => {
  const B = await import('../src/art/entrances-books.js');
  assert.deepEqual(A.NAMED_BOSSES.filter((k) => !B.BOOK_ENTRANCES.includes(k)), ['inkmaw'], 'he swims in by himself');
  for (const kind of B.BOOK_ENTRANCES) {
    const q = { kind, x: 700, y: 170, vs: 1, name: 'Mort Script', book: 'He wrote this. Every word.', W: 1470, H: 680 }; let live = 0;
    A.warmEntrance(kind, q.name, q.book); q.shade = B.bakeShade(q, () => {});
    for (const motion of [true, false]) for (const wing of [1, 1]) { const s = E.newEntrance(); E.arrive(s, q, wing, { motion });
      for (let i = 0; i < 60 && s.on; i++) { const c = ctx(); c.globalAlpha = 1; A.drawEntrance(c, s.on, E.pose(s.on), { time: i / 20, motion, player: { x: 700, y: 400 }, live: () => live++ }); assert.equal(c.depth, 0, kind); assert.equal(c.globalAlpha, 1, kind); E.tick(s, 0.035); } }
    assert.ok(live > 20, `${kind}: he himself is drawn`);
  }
  B.freeBooks();
});
test('the Grandfather points out his first swing only once his opening line is gone', async () => {
  const { readFileSync } = await import('node:fs'), { CLOCK } = await import('../src/clockwork-enemies.js');
  const secs = +/LINE_SECS = ([\d.]+)/.exec(readFileSync(new URL('../src/screens.js', import.meta.url), 'utf8'))[1];
  assert.ok(CLOCK.grandfather.wake >= secs, `${CLOCK.grandfather.wake} s against ${secs} s`);
});
test('nothing hurts for a second after a story boss has arrived; endless bosses get no such second', () => {
  assert.ok(E.GRACE >= 1);
  assert.ok(E.spared({ calm: 10 }, 10)); assert.ok(E.spared({ calm: 10 }, 10.99)); assert.ok(!E.spared({ calm: 10 }, 11.01));
  assert.ok(!E.spared({}, 10)); assert.ok(!E.spared(null, 10));
});
test('the name card keeps clear of the player and of the boss, inside the room, wherever the player stands', () => {
  const cut = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  for (const [W, H] of [[1260, 582], [1020, 720]]) for (const [kind, x, y] of [['mort', W / 2, 170], ['author-green', W / 2, 170], ['grandfather', W / 2, H * 0.3], ['inkmaw', W / 2, H * 0.3]]) for (let hx = 40; hx < W; hx += 30) for (let hy = 40; hy < H; hy += 30) {
    const b = A.cardBox(A.cardSpot(kind, x, y, { x: hx, y: hy }, W, H));
    assert.ok(!cut(b, A.heroBox({ x: hx, y: hy })), `${kind} player ${hx},${hy}`); assert.ok(!A.bodyBoxes(kind, x, y, { x: hx, y: hy }).some((q) => cut(b, q)), `${W} ${kind} body ${hx},${hy}`);
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= W && b.y + b.h <= H, `${kind} edge ${hx},${hy}`);
  }
});
