// v1.30.0: wing 17's rising tide (pure schedule + flood mask) and wing 18's hull room shape.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { TIDE, tidePhase, tideMask, dryShare, tideSlow } from '../src/tide.js';

const ASPECTS = { iphone: 844 / 390, iphoneMax: 932 / 430, se: 667 / 375, ipad: 1180 / 820, ipad43: 4 / 3, desktop: 16 / 9, wide: 2.2 };
const grids = () => { const m = new Map(); for (const a of Object.values(ASPECTS)) m.set(A.gridForAspect(a, true).join('x'), a); return [...m.keys()].map((g) => g.split('x').map(Number)); };

test('tide schedule: ~12 s period, 1.5 s telegraph, 4 s flood, dry for the rest; repeats exactly', () => {
  assert.deepEqual([TIDE.period, TIDE.warn, TIDE.flood], [12, 1.5, 4]);
  const dry = TIDE.period - TIDE.warn - TIDE.flood;   // 6.5
  const at = (t) => tidePhase(t).phase;
  assert.equal(at(0), 'dry'); assert.equal(at(dry - 0.01), 'dry');
  assert.equal(at(dry), 'warn'); assert.equal(at(dry + TIDE.warn - 0.01), 'warn');
  assert.equal(at(dry + TIDE.warn), 'flood'); assert.equal(at(TIDE.period - 0.01), 'flood');
  assert.equal(at(TIDE.period), 'dry', 'a new cycle starts dry');
  for (const t of [0.3, 6.6, 7.2, 9.9, 11.5]) { const x = tidePhase(t), y = tidePhase(t + TIDE.period * 3); assert.equal(x.phase, y.phase); assert.ok(Math.abs(x.k - y.k) < 1e-9 && Math.abs(x.left - y.left) < 1e-9, `same point ${t} one cycle later`); }
  // totals over one cycle, at 10 ms steps: 1.5 s of warn, 4 s of flood
  const n = { dry: 0, warn: 0, flood: 0 };
  for (let i = 0; i < 1200; i++) n[at(i / 100 + 0.005)]++;
  assert.ok(Math.abs(n.warn - 150) <= 1 && Math.abs(n.flood - 400) <= 1 && Math.abs(n.dry - 650) <= 1, JSON.stringify(n));
  const w = tidePhase(dry + 0.75); assert.ok(Math.abs(w.k - 0.5) < 1e-9 && Math.abs(w.left - 0.75) < 1e-9);
  assert.equal(tidePhase(-1).phase, 'flood', 'negative time wraps (never NaN)');
});

test('tide mask: only dry stone touching water floods, never water or shelves; >= 55% of the dry floor stays dry; same room, same mask', () => {
  try {
    let floods = 0, rooms = 0;
    for (const [c, r] of grids()) {
      A.setGrid(c, r);
      for (const shape of A.WATER_SHAPES) for (let seed = 1; seed <= 60; seed++) {
        const a = A.generateArena(7919 * 17 + seed * 3, 1 + (seed % 9), 2 + (seed % 5), shape), m = tideMask(a, A.COLS, A.ROWS), label = `${shape} ${c}x${r} seed ${seed}`;
        rooms++;
        let n = 0;
        for (let i = 0; i < m.length; i++) if (m[i]) { n++; assert.equal(a.walk[i], 0, `${label}: flooded cell ${i} is dry stone`); }
        floods += n > 0 ? 1 : 0;
        assert.ok(dryShare(a, m, A.COLS, A.ROWS) >= TIDE.dryMin, `${label}: ${dryShare(a, m, A.COLS, A.ROWS).toFixed(3)} dry`);
        assert.deepEqual(tideMask(a, A.COLS, A.ROWS), m, `${label}: deterministic`);
      }
    }
    assert.equal(floods, rooms, 'every water room has something to flood');
    A.setGrid(32, 18);
    const dry = A.generateArena(3, 3, 3, 'pillars');
    assert.ok(tideMask(dry, A.COLS, A.ROWS).every((v) => v === 0), 'a room without water never floods');
  } finally { A.setGrid(32, 18); }
});

test('tide slows only while flooded, only on flooded tiles: 40% (x0.6), nothing else', () => {
  const m = new Uint8Array(4 * 4); m[1 * 4 + 2] = 1;
  const f = (ph, x, y) => tideSlow(m, ph, 4, 4, 30, x, y);
  assert.equal(f('flood', 75, 45), 0.6); assert.equal(f('flood', 15, 15), 1);
  assert.equal(f('warn', 75, 45), 1, 'the telegraph does not slow'); assert.equal(f('dry', 75, 45), 1);
  assert.equal(f('flood', -5, 45), 1); assert.equal(f('flood', 5000, 5000), 1);
  assert.equal(tideSlow(null, 'flood', 4, 4, 30, 75, 45), 1);
  assert.equal(TIDE.slow, 0.6);
});

test('hull room: planks, rails with 2-3 gaps each, masts as cover, water outside; >= 55% walkable and 3-wide walkways on real story grids, 50 seeds', () => {
  try {
    for (const [c, r] of grids()) {
      A.setGrid(c, r);
      for (let seed = 1; seed <= 50; seed++) {
        const a = A.generateArena(7919 * 18 + seed * 104729, 1 + (seed % 9), 2 + (seed % 5), 'hull'), label = `hull ${c}x${r} seed ${seed}`;
        assert.equal(a.shape, 'hull', `${label}: no silent fallback`);
        assert.ok(A.walkableShare(a.walk) >= A.MIN_WALKABLE, `${label}: ${A.walkableShare(a.walk).toFixed(3)} walkable`);
        assert.ok(A.isWide3(a.walk), `${label}: a walkway is narrower than 3 cells`);
        assert.ok(A.isConnected(a.walk) && A.isWide(a.walk) && A.isWideLinked(a.walk) && !A.hasPinch(a.walk), `${label}: connected, wide, no pinch`);
        assert.ok(A.hasPond(a.water), `${label}: a pond for eels and boats`);
        assert.ok(a.rects.length >= 2 && a.rects.length % 2 === 0, `${label}: masts come in mirrored pairs`);
        assert.ok(a.deck && a.hullRects.length >= 2 && a.solid.some(Boolean), `${label}: deck, rails, masts`);
        // masts are solid (cover); the rail is not (books and pages fly over it) but it blocks walkers
        for (const rect of a.hullRects) { const x = Math.floor(rect.x / A.CELL), y = Math.floor(rect.y / A.CELL); assert.equal(a.walk[A.idx(x, y)], 1); assert.equal(a.solid[A.idx(x, y)], 0); }
        // each rail row has 2 or 3 gaps
        for (const y of [A.HULL_WATER_ROWS, A.ROWS - 1 - A.HULL_WATER_ROWS]) {
          let gaps = 0;
          for (let x = 0; x < A.COLS; x++) if (!a.walk[A.idx(x, y)] && (x === 0 || a.walk[A.idx(x - 1, y)])) gaps++;
          assert.ok(gaps === 2 || gaps === 3, `${label}: row ${y} has ${gaps} gaps`);
        }
        // entry cells exist on the left and right walls, and none is water or rail
        const edge = A.edgeCells(a.walk); assert.ok(edge.length >= 8 && edge.every(([x]) => x === 0 || x === A.COLS - 1), `${label}: entries on the side walls only`);
        assert.deepEqual(A.generateArena(7919 * 18 + seed * 104729, 1 + (seed % 9), 2 + (seed % 5), 'hull').rects, a.rects, `${label}: same seed, same room`);
      }
    }
  } finally { A.setGrid(32, 18); }
});
