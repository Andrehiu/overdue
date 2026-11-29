// v1.17.1: water rooms leave room to dodge: >= 55% of cells walkable (shelves included), every walkway >= 3 cells wide.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';

// iPhone 844x390 (and Pro Max), iPhone SE 667x375, iPad 1180x820 and 4:3, 16:9 desktop, widest allowed
const ASPECTS = { iphone: 844 / 390, iphoneMax: 932 / 430, se: 667 / 375, ipad: 1180 / 820, ipad43: 4 / 3, desktop: 16 / 9, wide: 2.2 };

test('every water shape keeps >= 55% walkable and 3-wide walkways, on every grid, over 200+ seeds', () => {
  const grids = new Map();
  for (const [k, a] of Object.entries(ASPECTS)) { const g = A.gridForAspect(a, true); grids.set(g.join('x'), k); }   // water rooms only exist in story mode
  assert.ok(grids.size >= 4, 'several distinct grid sizes');
  try {
    for (const [g, k] of grids) {
      const [c, r] = g.split('x').map(Number); A.setGrid(c, r);
      for (const shape of A.WATER_SHAPES) for (let seed = 1; seed <= 220; seed++) {
        const a = A.generateArena(seed, 1 + (seed % 12), 2 + (seed % 7), shape);
        const label = `${shape} ${g} (${k}) seed ${seed}`;
        assert.ok(a.water, `${label}: still a water room (no silent fallback)`);
        assert.ok(A.walkableShare(a.walk) >= A.MIN_WALKABLE, `${label}: ${A.walkableShare(a.walk).toFixed(3)} walkable`);
        assert.ok(A.isWide3(a.water), `${label}: a walkway is narrower than 3 cells`);
        assert.ok(A.isConnected(a.walk) && A.isWide(a.walk), `${label}: connected and 2-wide`);
        assert.ok(A.hasPond(a.water), `${label}: a real pond (3x3 water) for eels`);
      }
    }
  } finally { A.setGrid(32, 18); }
});

test('harbour keeps >= 55% walkable too', () => {
  try {
    for (const a of [ASPECTS.iphone, ASPECTS.ipad]) {
      const [c, r] = A.gridForAspect(a, true); A.setGrid(c, r);
      for (let seed = 1; seed <= 200; seed++) assert.ok(A.walkableShare(A.generateArena(seed, 3, 4, 'harbour').walk) >= A.MIN_WALKABLE, `harbour ${c}x${r} seed ${seed}`);
    }
  } finally { A.setGrid(32, 18); }
});

test('isWide3 / walkableShare helpers', () => {
  A.setGrid(32, 18);
  const m = new Uint8Array(32 * 18);
  assert.equal(A.walkableShare(m), 1); assert.ok(A.isWide3(m));
  for (let y = 0; y < 18; y++) m[A.idx(10, y)] = 1;   // a wall
  for (let y = 0; y < 18; y++) for (let x = 12; x < 32; x++) m[A.idx(x, y)] = 1;
  for (let y = 0; y < 18; y++) m[A.idx(11, y)] = 0;     // a 1-wide corridor at x=11
  assert.ok(!A.isWide3(m));
  assert.ok(A.walkableShare(m) < 0.5);
});
