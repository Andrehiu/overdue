// The green, clock and draft rogue authors (2.1): fair warning, a dodge from everywhere in every room shape, clean ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { pushCircleOutOfRect } from '../src/util.js';
import * as G from '../src/authors/green.js';
import * as C from '../src/authors/clock.js';
import * as D from '../src/authors/draft.js';
import { newInk, erase, step as inkStep, isHoleAt } from '../src/ink.js';

const DT = 1 / 60, R = 11, SPEED = 210;
const SHAPES = [...A.SHAPES, ...A.WATER_SHAPES];
/** The smallest room a phone gets. */
const small = () => A.setGrid(...A.gridForAspect(667 / 331, true));
const run = (M, au, secs, env) => { const ev = []; for (let t = 0; t < secs - 1e-9; t += DT) ev.push(...M.step(au, DT, typeof env === 'function' ? env() : env)); return ev; };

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
  assert.ok(G.GREEN.tell >= 0.6);
  const au = G.newGreen(), env = { boss: { x: 100, y: 100 }, player: { x: 400, y: 250, r: R }, cutters: [] };
  G.start(au, env);
  assert.equal(run(G, au, G.GREEN.tell - 2 * DT, env).filter((e) => e.type === 'hit').length, 0);
  assert.equal(au.marks.length, 3);
  assert.equal(run(G, au, 2, env).filter((e) => e.type === 'hit').length, 1);
  assert.equal(au.move, 'idle'); assert.equal(au.marks.length, 0);
});

test('green: walking off works from every spot of every small room', () => {
  rooms((rects, W, H, name) => {
    const all = spots(rects, W, H);
    const bosses = [{ x: W / 2, y: 130 }, all[0], all[all.length - 1], all[all.length >> 1]];
    for (const p of all) for (const boss of bosses) {
      const au = G.newGreen();
      G.start(au, { boss, player: p });
      // react 0.2 s after the lines appear, and be clear when they snap
      assert.ok(WAYS.some((w) => !G.onLine(au, walk(p, w, G.GREEN.tell - 0.2, rects, W, H))), `${name}: stuck at ${p.x},${p.y} boss ${boss.x},${boss.y}`);
    }
  });
});

test('green: a throw across a side vine stuns for 1.5 s; one along a vine or at its root does not', () => {
  const env = { boss: { x: 100, y: 200 }, player: { x: 500, y: 200, r: R } };
  const cast = () => { const au = G.newGreen(); G.start(au, env); run(G, au, 0.7, env); return au; };
  for (const c of [{ x0: 500, y0: 200, x1: 100, y1: 200 }, { x0: 140, y0: 100, x1: 140, y1: 300 }]) {
    const au = cast();
    G.step(au, DT, { ...env, cutters: [c] });
    assert.equal(au.stun, 0);
  }
  const au = cast();
  const ev = G.step(au, DT, { ...env, cutters: [{ x0: 300, y0: 220, x1: 300, y1: 290 }] });
  assert.equal(ev[0].type, 'cut'); assert.equal(au.stun, 1); assert.equal(au.marks.length, 0);
  assert.equal(run(G, au, 1.4, env).length, 0);
  assert.notEqual(au.move, 'idle');
  run(G, au, 0.2, env);
  assert.equal(au.move, 'idle'); assert.equal(au.stun, 0);
});

test('clock: the track is drawn 0.9 s before it rides, pages at each quarter, never 18 in a ring', () => {
  small();
  const au = C.newClock(), env = { boss: { x: A.W / 2, y: 130 }, player: { x: A.W / 2, y: A.H / 2, r: R }, W: A.W, H: A.H, dir: -1 };
  C.start(au, env);
  assert.ok(C.CLOCKA.tell >= 0.6);
  assert.equal(au.marks[0].type, 'track'); assert.equal(au.marks[0].dir, -1);
  assert.equal(au.marks.filter((m) => m.type === 'spot').length, 4);
  const ev = run(C, au, C.CLOCKA.tell + C.CLOCKA.lap + C.CLOCKA.rest + 0.1, env);
  const pages = ev.filter((e) => e.type === 'pages');
  assert.equal(pages.length, 4);
  assert.ok(pages.every((e) => e.list.length <= 17));
  assert.equal(ev.filter((e) => e.type === 'hit').length, 0, 'the middle of the room is safe');
  assert.equal(au.move, 'idle'); assert.equal(au.marks.length, 0);
});

test('clock: from every spot you can get off the track before the book comes', () => {
  rooms((rects, W, H, name) => {
    const all = spots(rects, W, H);
    for (const p of all) for (const boss of [{ x: W / 2, y: 130 }, all[0], all[all.length - 1]]) for (const dir of [1, -1]) {
      const safe = WAYS.some((way) => {
        // some way of walking for some time, after 0.2 s to react, that is never touched
        for (let go = 0.1; go <= C.CLOCKA.tell - 0.2; go += 0.1) {
          const au = C.newClock(), q = { x: p.x, y: p.y, r: R };
          C.start(au, { boss, W, H, dir });
          let t = 0, hit = false;
          while (au.move !== 'idle' && !hit) {
            if (way !== null && t > 0.2 && t < 0.2 + go) Object.assign(q, walk(q, way, DT, rects, W, H));
            hit = C.step(au, DT, { player: q }).some((e) => e.type === 'hit');
            t += DT;
          }
          if (!hit) return true;
          if (way === null) break;
        }
        return false;
      });
      assert.ok(safe, `${name}: stuck at ${p.x},${p.y} boss ${boss.x},${boss.y} dir ${dir}`);
    }
  });
});

test('draft: warned by the ink, never takes the floor under you, the ring is drawn back', () => {
  small();
  assert.ok(D.DRAFT.tell >= 0.6);
  const cols = A.COLS, rows = A.ROWS, solid = new Uint8Array(cols * rows);
  const ink = newInk(1, { cols, rows, cell: A.CELL, solid }, { ink: true, start: { x: A.W / 2, y: A.H / 2 }, cfg: { startReveal: 2000, every: [999, 999, 999, 999] } });
  const boss = { x: A.W / 2, y: A.H / 2 }, player = { x: boss.x + D.DRAFT.r, y: boss.y, r: R };
  const au = D.newDraft(), env = { player };
  const ev = D.start(au, { boss });
  const e = ev.find((v) => v.type === 'erase');
  assert.ok(erase(ink, e.shape, env, e.stay).length > 0, 'something is rubbed out');
  let holed = 0, under = false, fans = 0;
  const probe = () => { let n = 0; for (let a = 0; a < 64; a++) n += isHoleAt(ink, boss.x + Math.cos(a / 10) * D.DRAFT.r, boss.y + Math.sin(a / 10) * D.DRAFT.r) ? 1 : 0; return n; };
  for (let t = 0; t < 7; t += DT) {
    inkStep(ink, DT, env);
    fans += D.step(au, DT).filter((v) => v.type === 'fan').length;
    holed = Math.max(holed, probe());
    under ||= isHoleAt(ink, player.x, player.y);
    if (t < D.DRAFT.tell - DT) assert.equal(probe(), 0, 'no hole before the warning ends');
  }
  assert.ok(holed > 0); assert.equal(under, false);
  assert.equal(probe(), 0, 'redrawn');
  assert.ok(fans >= 2 && fans <= 3);
  assert.equal(au.move, 'idle');
});

test('all three end cleanly when cancelled (death, phase change, leaving the room)', () => {
  small();
  const env = { boss: { x: 200, y: 150 }, player: { x: 400, y: 200, r: R }, W: A.W, H: A.H, dir: 1 };
  for (const [M, make] of [[G, G.newGreen], [C, C.newClock], [D, D.newDraft]]) {
    const au = make();
    M.start(au, env);
    run(M, au, 1.2, env);
    M.cancel(au);
    assert.equal(au.move, 'idle'); assert.equal(au.marks.length, 0);
    assert.equal(run(M, au, 1, env).length, 0);
  }
});
