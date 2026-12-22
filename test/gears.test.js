// Gears (book 6): placement in every real room shape, the 45% cap, easing, reversal, curving books and the aim helper.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { NOISE } from '../src/noise.js';
import { GEARS, createGears, placeGears, updateGears, reverseGears, boostGear, carry, bend, aimThrough, defaultDoors, gearAt } from '../src/gears.js';

const DT = 1 / 60;
const ROOM_SHAPES = [...A.SHAPES, ...A.WATER_SHAPES, 'harbour', A.HULL_SHAPE];
const SIZES = { 'phone 844x390': 844 / 390, 'phone 932x430': 932 / 430, 'phone SE': 667 / 331, ipad: 1180 / 820, 'ipad mini': 1133 / 744 };
const NOISES = NOISE.tiers.map((t) => t.at);
const rectDist = (g, q) => Math.hypot(g.x - Math.min(q.x + q.w, Math.max(q.x, g.x)), g.y - Math.min(q.y + q.h, Math.max(q.y, g.y)));
const EMPTY = { rects: [] };
const steps = (gs, secs, opts) => { const ev = []; for (let t = 0; t < secs - 1e-9; t += DT) ev.push(...updateGears(gs, DT, opts)); return ev; };
/** A gear floor with one known gear, for the push and curve tests. */
function one(r = 100) {
  const gs = createGears(EMPTY, 960, 540, 1);
  gs.list.splice(1);
  Object.assign(gs.list[0], { x: 300, y: 270, r, rim: Math.min(GEARS.rim, r * GEARS.rimShare), dir: 1, peak: r - 18 });
  updateGears(gs, DT);
  return gs;
}

test('2 to 4 gears in every real room shape, phone and iPad, 20 seeds: clear of shelves, walls, doors and the start spot', (t) => {
  const count = {};
  let rooms = 0;
  for (const [name, aspect] of Object.entries(SIZES)) {
    A.setGrid(...A.gridForAspect(aspect, true));
    for (const shape of ROOM_SHAPES) for (let seed = 1; seed <= 20; seed++) {
      const a = A.generateArena(seed, 1 + (seed % 7), 2 + (seed % 6), shape), rects = a.wrects || a.rects;
      const list = placeGears(a, A.W, A.H, seed), at = `${name} ${shape} ${seed}`;
      rooms++; count[list.length] = (count[list.length] || 0) + 1;
      assert.ok(list.length >= 2 && list.length <= 4, `${at}: ${list.length} gears`);
      for (const g of list) {
        assert.ok(g.r >= GEARS.minR && g.r <= GEARS.maxR, `${at}: r ${g.r}`);
        assert.ok(g.x - g.r >= 0 && g.y - g.r >= 0 && g.x + g.r <= A.W && g.y + g.r <= A.H, `${at}: off the floor`);
        for (const q of rects) assert.ok(rectDist(g, q) >= g.r + GEARS.shelfGap - 1e-9, `${at}: over a shelf or water`);
        assert.ok(Math.hypot(g.x - A.W / 2, g.y - A.H / 2) >= g.r + GEARS.startClear, `${at}: on the start spot`);
        for (const d of defaultDoors(A.W, A.H)) assert.ok(Math.hypot(g.x - d.x, g.y - d.y) >= g.r + GEARS.doorClear, `${at}: under a door`);
        for (const h of list) if (h !== g) {
          const d = Math.hypot(g.x - h.x, g.y - h.y);
          assert.ok(d >= g.r + h.r, `${at}: gears overlap`);
          if (d <= g.r + h.r + GEARS.mesh) assert.equal(g.dir, -h.dir, `${at}: meshed gears must turn opposite ways`);
        }
      }
    }
  }
  A.setGrid(32, 18);
  t.diagnostic(`${rooms} rooms, gears per room ${JSON.stringify(count)}`);
});

test('same seed = same gears and same run', () => {
  const run = (seed) => {
    const gs = createGears(EMPTY, 960, 540, seed), log = [];
    for (let i = 0; i < 300; i++) { if (i === 30) reverseGears(gs); updateGears(gs, DT, { noise: i > 100 ? 1 : 0 }); log.push(gs.list.map((g) => `${g.x},${g.y},${g.r},${g.angle}`).join()); }
    return log.join('|');
  };
  assert.equal(run(5), run(5));
  assert.notEqual(run(5), run(6));
});

test('the push is never more than 45% of the current walking speed, at any noise level, slows and boosts included', () => {
  for (const walk of [210, 210 * 0.7, 210 * 0.6, 40, 0, 400]) for (const noise of NOISES) {
    const gs = createGears(EMPTY, 960, 540, 3);
    steps(gs, 3, { noise, walkSpeed: walk });
    gs.list.forEach((_, i) => boostGear(gs, i));
    steps(gs, 3, { noise, walkSpeed: walk });
    for (const g of gs.list) for (let d = 1; d < g.r + 5; d += 1) {
      const p = carry(gs, g.x + d, g.y, 11, DT);
      const v = Math.hypot(p.dx, p.dy) / DT;
      assert.ok(v <= GEARS.share * walk + 1e-6 && v <= GEARS.maxPush + 1e-6, `walk ${walk} noise ${noise}: ${v.toFixed(1)} px/s`);
    }
  }
});

test('nothing jumps at the edge: the push fades in over the outer rim, and it never changes the distance to the centre', () => {
  const gs = one();
  let last = 0;
  for (let d = 130; d > 60; d -= 0.5) {
    const p = carry(gs, 300 + d, 270, 11, DT), v = Math.hypot(p.dx, p.dy) / DT;
    if (d >= 100) assert.equal(v, 0);
    assert.ok(Math.abs(v - last) < 3, `jump of ${(v - last).toFixed(1)} px/s at ${d}`);
    last = v;
    assert.ok(Math.abs(Math.hypot(d + p.dx, p.dy) - d) < 1e-6);
  }
  assert.ok(last > 25, `full push inside (${last.toFixed(0)} px/s)`);
});

test('noise speeds the gears up, easing over 1 s or more; noiseEffect false keeps them steady', () => {
  const gs = one(), base = gs.list[0].speed;
  const ev = updateGears(gs, DT, { noise: 1 });
  assert.deepEqual(ev, [{ type: 'tier', tier: 3 }]);
  let last = gs.list[0].speed;
  for (let t = DT; t < 1; t += DT) { updateGears(gs, DT, { noise: 1 }); assert.ok(gs.list[0].speed - last < base * 0.05); last = gs.list[0].speed; }
  assert.ok(gs.k < 1 && last < (base * GEARS.speed[3]) / GEARS.speed[0], 'still easing after 1 s');
  steps(gs, 1, { noise: 1 });
  assert.ok(Math.abs(gs.list[0].speed - (base * GEARS.speed[3]) / GEARS.speed[0]) < 1e-9);
  const calm = one();
  steps(calm, 3, { noise: 1, noiseEffect: false });
  assert.equal(calm.list[0].speed, base);
});

test('a direction change warns for 1 s or more, then eases through zero', () => {
  const gs = one(), g = gs.list[0], start = g.speed;
  assert.ok(reverseGears(gs));
  assert.equal(reverseGears(gs), false);
  let t = 0, warned = 0, turning = 0, last = g.speed;
  while (gs.state !== 'turning' || t === 0) {
    updateGears(gs, DT); t += DT;
    if (gs.state === 'warn') { warned += DT; assert.equal(g.speed, start); assert.ok(g.k > 0 && g.k <= 1); }
    if (gs.state === 'reversing') turning += DT;
    assert.ok(Math.abs(g.speed - last) < Math.abs(start) * 0.05);
    last = g.speed;
    assert.ok(t < 5);
  }
  assert.ok(warned >= 1 && turning >= 1, `warn ${warned.toFixed(2)} turn ${turning.toFixed(2)}`);
  assert.ok(Math.abs(g.speed + start) < 1e-9 && g.dir === -1);
});

test('off switch: gears false is a still floor', () => {
  const gs = createGears(EMPTY, 960, 540, 2, { gears: false }), g = gs.list[0];
  steps(gs, 1, { noise: 1 });
  assert.equal(gs.state, 'still'); assert.equal(g.speed, 0); assert.equal(g.angle, 0);
  assert.deepEqual(carry(gs, g.x + 20, g.y, 11, DT), { dx: 0, dy: 0 });
  assert.equal(reverseGears(gs), false);
  const b = { x: g.x, y: g.y + 5, vx: 500, vy: 0 };
  bend(gs, b, DT); assert.equal(b.vy, 0);
  assert.equal(aimThrough(gs, { x: 0, y: g.y }, { x: 900, y: g.y }, 520), 0);
});

test('books and pages curve gently over a gear, keep their speed, and pages curve less', () => {
  const gs = one();
  steps(gs, 2, { noise: 1 });
  const fly = (page, speed) => {
    const o = { x: 180, y: 240, vx: speed, vy: 0 };
    for (let i = 0; i < 600 && o.x < 420 && o.x > 0 && o.y > 0 && o.y < 540; i++) { bend(gs, o, DT, page); o.x += o.vx * DT; o.y += o.vy * DT; }
    assert.ok(Math.abs(Math.hypot(o.vx, o.vy) - speed) < 1e-6);
    return Math.abs(Math.atan2(o.vy, o.vx));
  };
  const book = fly(false, 520), page = fly(true, 520), slow = fly(true, 90);
  assert.ok(book > 0.03 && book <= GEARS.bookMaxBend + 1e-9, `book ${book}`);
  assert.ok(page < book);
  assert.ok(slow <= GEARS.pageMaxBend + 1e-9, `slow page ${slow}`);
});

test('the aim helper: a throw along its angle still hits the target', () => {
  let worstPlain = 0, worst = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const gs = createGears(EMPTY, 960, 540, seed);
    steps(gs, 3, { noise: 1 });
    const g = gs.list[0], from = { x: g.x - g.r - 120, y: g.y + 30 }, to = { x: g.x + g.r + 60, y: g.y - 20 };
    const miss = (a) => {
      const o = { x: from.x + Math.cos(a) * 14, y: from.y + Math.sin(a) * 14, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520 };
      let best = Infinity;
      for (let i = 0; i < 90; i++) {
        bend(gs, o, DT);
        for (let k = 1; k <= 8; k++) best = Math.min(best, Math.hypot(o.x + (o.vx * DT * k) / 8 - to.x, o.y + (o.vy * DT * k) / 8 - to.y));
        o.x += o.vx * DT; o.y += o.vy * DT;
      }
      return best;
    };
    worstPlain = Math.max(worstPlain, miss(Math.atan2(to.y - from.y, to.x - from.x)));
    worst = Math.max(worst, miss(aimThrough(gs, from, to, 520)));
  }
  assert.ok(worst < 3, `aimed miss ${worst.toFixed(1)} px`);
  assert.ok(worstPlain > 10, `without the helper it would miss by ${worstPlain.toFixed(0)} px`);
  assert.equal(gearAt(createGears(EMPTY, 960, 540, 1), -500, -500), null);
});
