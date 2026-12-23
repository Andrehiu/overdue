// The green, clock and draft rogue authors (2.1): fair warning, a dodge from everywhere in every room shape, clean ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { pushCircleOutOfRect } from '../src/util.js';
import green, { GREEN, onLine } from '../src/authors/author-green.js';
import clock, { CLOCKA } from '../src/authors/author-clock.js';
import draft, { DRAFT } from '../src/authors/author-draft.js';
import { calm } from '../src/authors/common.js';
import { newInk, erase, step as inkStep, isHoleAt } from '../src/ink.js';

const DT = 1 / 60, R = 11, SPEED = 210;
const SHAPES = [...A.SHAPES, ...A.WATER_SHAPES];
/** The smallest room a phone gets. */
const small = () => A.setGrid(...A.gridForAspect(667 / 331, true));
/** The context the glue builds; the boss follows 'move' events. */
const ctx = (boss, player, more) => ({ x: boss.x, y: boss.y, r: 40, W: A.W, H: A.H, player, tier: 3, books: [], dir: 1, ...more });
function run(rules, au, secs, c) {
  const ev = [];
  for (let t = 0; t < secs - 1e-9 && au.move !== 'idle'; t += DT) for (const e of rules.step(au, DT, c)) { if (e.type === 'move') { c.x = e.x; c.y = e.y; } ev.push(e); }
  return ev;
}
const hits = (ev) => ev.filter((e) => e.type === 'hit').length;

/** Open places to stand, on a grid. */
function spots(rects, W, H) {
  const out = [];
  for (let x = R; x < W; x += 45) for (let y = R; y < H; y += 45) {
    const p = { x, y, r: R };
    for (const q of rects) pushCircleOutOfRect(p, 9, q);
    if (Math.hypot(p.x - x, p.y - y) < 1) out.push(p);
  }
  return out;
}
/** Walk straight (sliding along shelves) for `secs`; a = null stands still. */
function walk(p, a, secs, rects, W, H) {
  const q = { x: p.x, y: p.y, r: R };
  if (a === null) return q;
  for (let t = 0; t < secs - 1e-9; t += DT) {
    q.x += Math.cos(a) * SPEED * DT; q.y += Math.sin(a) * SPEED * DT;
    for (const r of rects) pushCircleOutOfRect(q, 9, r);
    q.x = Math.max(9, Math.min(W - 9, q.x)); q.y = Math.max(9, Math.min(H - 9, q.y));
  }
  return q;
}
const WAYS = [null, ...Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8)];
function rooms(fn) {
  small();
  for (const shape of SHAPES) for (let seed = 1; seed <= 3; seed++) {
    const a = A.generateArena(seed, 5, 4, shape);
    fn(a.wrects || a.rects, A.W, A.H, `${shape} ${seed}`);
  }
}

test('green: warned at least 0.6 s, then one hit for standing still', () => {
  small();
  assert.ok(GREEN.tell >= 0.6);
  const au = green.create(), c = ctx({ x: 100, y: 100 }, { x: 400, y: 250, r: R });
  green.start(au, c);
  assert.equal(au.marks.length, 3);
  assert.equal(hits(run(green, au, GREEN.tell - 2 * DT, c)), 0);
  assert.equal(hits(run(green, au, 3, c)), 1);
  assert.equal(au.move, 'idle'); assert.equal(au.marks.length, 0);
});

test('green: walking off works from every spot of every small room', () => {
  rooms((rects, W, H, name) => {
    const all = spots(rects, W, H);
    const bosses = [{ x: W / 2, y: 130 }, all[0], all[all.length - 1], all[all.length >> 1]];
    for (const p of all) for (const boss of bosses) {
      const au = green.create();
      green.start(au, ctx(boss, p));
      // react 0.2 s after the lines appear, and be clear when they snap
      assert.ok(WAYS.some((w) => !onLine(au, walk(p, w, GREEN.tell - 0.2, rects, W, H))), `${name}: stuck at ${p.x},${p.y} boss ${boss.x},${boss.y}`);
    }
  });
});

test('green: a book across a side vine stuns for 1.5 s; one along a vine or at its root does not', () => {
  small();
  const player = { x: 500, y: 200, r: R };
  const cast = () => { const au = green.create(), c = ctx({ x: 100, y: 200 }, player); green.start(au, c); run(green, au, 0.7, c); return { au, c }; };
  const book = (x, y, vx, vy) => ({ x: x + vx * DT / 2, y: y + vy * DT / 2, vx, vy });
  for (const b of [book(300, 200, -600, 0), book(140, 215, 0, 6000)]) {
    const { au, c } = cast();
    green.step(au, DT, { ...c, books: [b] });
    assert.equal(au.stun, 0);
  }
  const { au, c } = cast();
  green.step(au, DT, { ...c, books: [book(300, 250, 0, 6000)] });
  assert.equal(au.stun, 1); assert.deepEqual(au.marks.map((m) => m.type), ['cut']);
  assert.equal(hits(run(green, au, 1.4, c)), 0);
  assert.notEqual(au.move, 'idle');
  run(green, au, 0.2, c);
  assert.equal(au.move, 'idle'); assert.equal(au.stun, 0);
});

test('clock: the track is drawn 0.9 s before it rides, pages at each quarter, never 18 in a ring', () => {
  small();
  const au = clock.create(), c = ctx({ x: A.W / 2, y: 130 }, { x: A.W / 2, y: A.H / 2, r: R }, { dir: -1 });
  clock.start(au, c);
  assert.ok(CLOCKA.tell >= 0.6);
  assert.equal(au.marks.find((m) => m.rx).dir, -1);
  assert.equal(au.marks.filter((m) => m.type === 'quarter').length, 4);
  const ev = run(clock, au, 9, c);
  const pages = ev.filter((e) => e.type === 'pages');
  assert.equal(pages.length, 4);
  assert.ok(pages.every((e) => e.angles.length <= 17));
  assert.equal(hits(ev), 0, 'the middle of the room is safe');
  assert.equal(au.move, 'idle'); assert.equal(au.marks.length, 0);
});

test('clock: from every spot you can get off the track before the book comes', () => {
  rooms((rects, W, H, name) => {
    const all = spots(rects, W, H);
    for (const p of all) for (const boss of [{ x: W / 2, y: 130 }, all[0], all[all.length - 1]]) for (const dir of [1, -1]) {
      // after 0.2 s to react, walk one way, or (round a shelf) one way and then another: never touched
      const tryWalk = (legs) => {
        const au = clock.create(), q = { x: p.x, y: p.y, r: R }, c = ctx(boss, q, { W, H, dir });
        clock.start(au, c);
        let t = 0;
        while (au.move !== 'idle') {
          let from = 0.2;
          for (const [way, go] of legs) { if (t > from && t < from + go) Object.assign(q, walk(q, way, DT, rects, W, H)); from += go; }
          if (clock.step(au, DT, c).some((e) => e.type === 'hit')) return false;
          t += DT;
        }
        return true;
      };
      const turns = WAYS.slice(1), times = [0.1, 0.25, 0.4, 0.55, 0.7, 0.9];
      const safe = tryWalk([]) || turns.some((w) => times.some((g) => tryWalk([[w, g]])))
        || turns.some((w) => times.some((g) => turns.some((w2) => times.some((g2) => tryWalk([[w, g], [w2, g2]])))));
      assert.ok(safe, `${name}: stuck at ${p.x},${p.y} boss ${boss.x},${boss.y} dir ${dir}`);
    }
  });
});

test('draft: warned by the ink, never takes the floor under you, the ring is drawn back', () => {
  small();
  assert.ok(DRAFT.tell >= 0.6);
  const cols = A.COLS, rows = A.ROWS, solid = new Uint8Array(cols * rows);
  const ink = newInk(1, { cols, rows, cell: A.CELL, solid }, { ink: true, start: { x: A.W / 2, y: A.H / 2 }, cfg: { startReveal: 2000, every: [999, 999, 999, 999] } });
  const boss = { x: A.W / 2, y: A.H / 2 }, player = { x: boss.x + DRAFT.r, y: boss.y, r: R };
  const au = draft.create(), c = ctx(boss, player), env = { player };
  draft.start(au, c);
  let holed = 0, under = false, fans = 0, rubbed = 0;
  const probe = () => { let n = 0; for (let a = 0; a < 64; a++) n += isHoleAt(ink, boss.x + Math.cos(a / 10) * DRAFT.r, boss.y + Math.sin(a / 10) * DRAFT.r) ? 1 : 0; return n; };
  for (let t = 0; t < 7; t += DT) {
    inkStep(ink, DT, env);
    for (const v of au.move === 'idle' ? [] : draft.step(au, DT, c)) {
      if (v.type === 'erase') rubbed += erase(ink, v.shape, env, v.stay).length;
      if (v.type === 'pages') fans++;
    }
    holed = Math.max(holed, probe());
    under ||= isHoleAt(ink, player.x, player.y);
    if (t < DRAFT.tell - DT) assert.equal(probe(), 0, 'no hole before the warning ends');
  }
  assert.ok(rubbed > 0 && holed > 0); assert.equal(under, false);
  assert.equal(probe(), 0, 'redrawn');
  assert.ok(fans >= 2 && fans <= 3);
  assert.equal(au.move, 'idle');
});

test('all three end cleanly when cancelled (death, phase change, leaving the room)', () => {
  small();
  for (const rules of [green, clock, draft]) {
    const au = rules.create(), c = ctx({ x: 200, y: 150 }, { x: 400, y: 200, r: R });
    rules.start(au, c);
    run(rules, au, 1.2, c);
    calm(au);
    assert.equal(au.move, 'idle'); assert.equal(au.marks.length, 0); assert.equal(au.stun, 0);
    rules.start(au, c);
    assert.equal(au.move, 'tell'); assert.equal(au.stun, 0);
  }
});
