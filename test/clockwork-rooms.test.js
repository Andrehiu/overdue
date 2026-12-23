// Book 6 in its own rooms (landscape phone grid): the chapters as data, the gears in every room, and The Grandfather's room, where
// every warned attack can be walked out of while the gears keep pushing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as S from '../src/story.js';
import * as G from '../src/gears.js';
import * as K from '../src/clockwork-enemies.js';
import { standClock, clearForGears } from '../src/fit/clockwork.js';
import { Rng, pushCircleOutOfRect } from '../src/util.js';

const WINGS = [34, 35, 36, 37, 38];
A.setGrid(...A.gridForAspect(844 / 390, true));
const W = A.W, H = A.H, C = A.CELL;

function room(wing, n) {
  const arena = A.generateArena(S.layoutSeed(wing, n), n, Math.round(S.difficulty(wing, n).shelvesPerHalf * A.areaK()), S.roomShape(wing, n));
  const boss = wing === 38 && n === S.bossRoom(wing);
  const floor = clearForGears(arena, W, H, 7919 * wing + n, boss ? 'clock' : S.WINGS[wing - 1].gears.layout, A.COLS, C);
  const start = boss ? standClock(arena, K.grandfatherSpot(W, H), H, A.COLS, C) : null;
  const gs = G.createGears(arena, W, H, 7919 * wing + n, { ...S.WINGS[wing - 1].gears, ...floor, ...(boss ? { start, keepOut: [K.grandfatherKeepOut(W, H)] } : {}) });
  return { arena, gs, boss, start };
}
const walls = (arena) => arena.wrects || arena.rects;
/** Is a body of radius r at (x, y) inside a wall or a shelf? */
const inWall = (arena, x, y, r) => x < r || y < r || x > W - r || y > H - r || walls(arena).some((q) => Math.hypot(x - Math.max(q.x, Math.min(q.x + q.w, x)), y - Math.max(q.y, Math.min(q.y + q.h, y))) < r - 0.01);

test('chapter 1 has one or two slow gears and a Tick now and then; the Crab and Cuckoo come later', () => {
  assert.deepEqual(WINGS.map((w) => S.WINGS[w - 1].id), ['clockingon', 'cardroom', 'typingpool', 'belfry', 'grandfather']);
  assert.ok(S.WINGS[33].gears.count[1] <= 2 && S.WINGS[33].gears.pace < 1);
  const seen = (wing) => {
    const types = new Set();
    for (let n = 1; n <= S.roomsIn(wing); n++) for (let seed = 1; seed <= 30; seed++) for (const s of S.composeRoom(wing, n, new Rng(seed)).spawns) types.add(s.type);
    return ['tick', 'shark', 'crab', 'cuckoo'].filter((t) => types.has(t));
  };
  assert.deepEqual(seen(34), ['tick']);
  assert.deepEqual(seen(35), ['tick', 'shark']);
  assert.deepEqual(seen(36), ['tick', 'shark', 'crab']);
  assert.deepEqual(seen(38), ['tick', 'shark', 'crab', 'cuckoo']);
});

test('no gear carries a walker into a wall or shelf, and the push is always slower than walking', () => {
  let points = 0;
  for (const wing of WINGS) for (let n = 1; n <= S.roomsIn(wing); n++) {
    const { arena, gs } = room(wing, n);
    assert.ok(gs.list.length >= 1, `wing ${wing} room ${n}`);
    for (let i = 0; i < 40; i++) G.updateGears(gs, 0.1, { noise: 1, walkSpeed: 210 });
    for (const g of gs.list) for (let d = 4; d < g.r; d += 6) for (let a = 0; a < 6.28; a += 0.2) {
      const x = g.x + Math.cos(a) * d, y = g.y + Math.sin(a) * d;
      if (inWall(arena, x, y, 9)) continue;
      const p = G.carry(gs, x, y, 9, 1 / 60, 210);
      assert.ok(Math.hypot(p.dx, p.dy) <= 0.45 * 210 / 60 + 1e-6);
      assert.ok(!inWall(arena, x + p.dx, y + p.dy, 9), `wing ${wing} room ${n}: pushed into a wall at ${x.toFixed(0)},${y.toFixed(0)}`);
      points++;
    }
  }
  assert.ok(points > 10000, `${points} points`);
});

// ---- The Grandfather: a way out of every warned attack ---------------------------------------------------------------------
const DT = 1 / 20, REACT = 0.4, SPEED = 210, PR = 11;
const DIRS = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4)])];

/** Every place the player can be, step by step, without having been hit: true if any lasts to the end. hit(x, y, t) = the attack. */
function canEscape(arena, gs, from, hit, until) {
  let live = [from];
  for (let t = DT; t <= until; t += DT) {
    const next = new Map();
    for (const p of live) for (const [u, v] of t <= REACT ? DIRS.slice(0, 1) : DIRS) {
      const c = G.carry(gs, p.x, p.y, PR, DT, SPEED);
      const q = { x: p.x + u * SPEED * DT + c.dx, y: p.y + v * SPEED * DT + c.dy };
      for (const r of walls(arena)) pushCircleOutOfRect(q, 9, r);
      q.x = Math.max(9, Math.min(W - 9, q.x)); q.y = Math.max(9, Math.min(H - 9, q.y));
      const key = ((q.x / 6) | 0) * 1000 + ((q.y / 6) | 0);
      if (!next.has(key) && !hit(q.x, q.y, t)) next.set(key, q);
    }
    if (!next.size) return false;
    live = [...next.values()];
    if (live.length > 150) live = live.filter((_, i) => i % Math.ceil(live.length / 150) === 0);
  }
  return true;
}

/** The warned attack now running, as hit(x, y, t) with t from the start of the warning. Plays the rules forward on a copy. */
function attack(m, env) {
  const C_ = K.CLOCK.grandfather, copy = structuredClone(m), e = { ...env, player: { ...env.player }, rng: new Rng(5), gears: null };
  const pages = [];
  let T = 0;
  if (m.state === 'point') {
    const s = m.swing, dur = C_.sweep[m.phase - 1];
    return { until: C_.point + dur, hit: (x, y, t) => {
      const u = (t - C_.point) / dur;
      if (u < 0 || u > 1) return false;
      const a = s.from + (s.to - s.from) * u * u * (3 - 2 * u);
      return Math.hypot(x - m.x - Math.cos(a) * s.len, y - m.y - Math.sin(a) * s.len) <= s.bob + PR;
    } };
  }
  if (m.state === 'warnWeights') return { until: C_.warnWeights + DT, hit: (x, y, t) => Math.abs(t - C_.warnWeights) < DT / 2 && m.targets.some((c) => Math.hypot(x - c.x, y - c.y) <= c.r + PR * 0.5) };
  while (copy.state === 'warnChime' || copy.state === 'chime') {
    T += DT;
    for (const v of K.step(copy, DT, e)) if (v.type === 'pages') for (const p of v.list) pages.push({ ...p, at: T });
  }
  return { until: T + 2.6, hit: (x, y, t) => pages.some((p) => t >= p.at && Math.hypot(x - p.x - p.vx * (t - p.at), y - p.y - p.vy * (t - p.at)) < 14) };
}

test('The Grandfather: every pendulum swing, chime and weight drop can be walked out of with the gears turning (either way, at full noise)', () => {
  const { arena, gs, boss } = room(38, 9);
  assert.ok(boss);
  for (let i = 0; i < 60; i++) G.updateGears(gs, 0.1, { noise: 1, walkSpeed: SPEED });
  const free = (x, y) => !(x < 0 || y < 0 || x >= W || y >= H || A.isSolidPx(arena.walk || arena.solid, x, y));
  const rng = new Rng(11), tried = { point: 0, warnChime: 0, warnWeights: 0 }, caught = [];
  for (let n = 0; n < 120; n++) {
    let p;
    do p = { x: rng.float(20, W - 20), y: rng.float(20, H - 20), r: PR }; while (inWall(arena, p.x, p.y, 9));
    for (const g of gs.list) g.dir = -g.dir;
    for (const g of gs.list) g.speed = -g.speed;
    const env = { W, H, player: p, playerSpeed: SPEED, rng, free, gears: null };
    const m = K.newGrandfather(env);
    env.hpFrac = [1, 0.5, 0.2][n % 3];
    const want = ['point', 'warnChime', 'warnWeights'][n % 3 === 0 ? n % 2 : (n >> 2) % 3];
    for (let i = 0; i < 2000 && m.state !== want; i++) K.step(m, DT, env);
    if (m.state !== want) continue;
    tried[want]++;
    const a = attack(m, env);
    if (!canEscape(arena, gs, p, a.hit, a.until)) caught.push(`${want} from ${p.x.toFixed(0)},${p.y.toFixed(0)} phase ${m.phase}`);
  }
  assert.ok(tried.point > 25 && tried.warnChime > 10 && tried.warnWeights > 10, JSON.stringify(tried));
  assert.deepEqual(caught, []);
});

test('the floor turns: chapters 2 to 4 have gears over at least 35% of the open floor, chapter 1 one or two big ones, his room one each side', () => {
  for (const wing of WINGS) for (let n = 1; n <= S.roomsIn(wing); n++) {
    const { arena, gs, boss } = room(wing, n), walk = arena.walk || arena.solid;
    if (boss) { assert.ok(gs.list.some((g) => g.r >= 120 && g.x < W * 0.35) && gs.list.some((g) => g.r >= 120 && g.x > W * 0.65)); continue; }
    if (wing === 34) { assert.ok(gs.list.length <= 2 && gs.list.some((g) => g.r >= 100 && Math.hypot(g.x - W / 2, g.y - H / 2) < 40), `wing 34 room ${n}`); continue; }
    if (wing === 38) continue;
    let open = 0, on = 0;
    for (let y = C / 2; y < H; y += C / 3) for (let x = C / 2; x < W; x += C / 3) if (!walk[Math.floor(y / C) * A.COLS + Math.floor(x / C)]) { open++; if (G.gearAt(gs, x, y)) on++; }
    assert.ok(on / open >= 0.35, `wing ${wing} room ${n}: ${((100 * on) / open).toFixed(0)}% turns`);
    assert.ok(gs.list.some((a) => gs.list.some((b) => a !== b && Math.hypot(a.x - b.x, a.y - b.y) <= a.r + b.r + G.GEARS.mesh && a.dir === -b.dir)), 'some mesh');
  }
});
