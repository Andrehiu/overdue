// No Conservatory room can be left unfinishable: wherever a Snapdragon takes root (it never moves), the player can walk to a
// spot with a clear throw at it. 500 seeds per room shape, phone and iPad.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as S from '../src/story.js';
import * as V from '../src/vines.js';
import { PLANTS, placeSnapdragon } from '../src/conservatory-enemies.js';

const R = 11, SEEDS = 500, SIZES = { phone: 844 / 390, ipad: 1180 / 820 };
const before = [A.COLS, A.ROWS];
after(() => A.setGrid(...before));

function check(arena, wing, seed) {
  const { COLS, ROWS, CELL, W, H } = A;
  const v = V.newVines(seed, { cols: COLS, rows: ROWS, cell: CELL, solid: arena.solid, walk: arena.walk || arena.solid }, wing.vines || {});
  for (let t = 0; t < (wing.vines?.head ?? 9); t += 1 / 20) V.step(v, 1 / 20, { player: { x: W / 2, y: H / 2, r: R }, noise: 0 });
  const at = (x, y) => ((y / CELL) | 0) * COLS + ((x / CELL) | 0);
  const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || !!arena.solid[at(x, y)];
  const spot = placeSnapdragon(seed, { W, H, free: (x, y) => !solid(x, y) && !v.blocked[at(x, y)], start: { x: W / 2, y: H / 2 }, guards: [] });
  if (!spot) return null;   // no spot: it simply walks in as a normal arrival marker elsewhere
  const clear = (x, y) => { const n = Math.ceil(Math.hypot(spot.x - x, spot.y - y) / 4); for (let i = 0; i <= n; i++) if (solid(x + (spot.x - x) * i / n, y + (spot.y - y) * i / n)) return false; return true; };
  const seen = new Set([at(W / 2, H / 2)]), queue = [...seen];
  for (let k = 0; k < queue.length; k++) {
    const i = queue[k], cx = i % COLS, cy = (i / COLS) | 0, x = (cx + 0.5) * CELL, y = (cy + 0.5) * CELL, d = Math.hypot(x - spot.x, y - spot.y);
    if (d > PLANTS.snapdragon.r + R && d < 260 && clear(x, y)) return true;
    for (const [a, b] of [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]]) {
      const j = b * COLS + a;
      if (a >= 0 && b >= 0 && a < COLS && b < ROWS && !seen.has(j) && !v.blocked[j]) { seen.add(j); queue.push(j); }
    }
  }
  return false;
}

for (const [size, aspect] of Object.entries(SIZES)) {
  test(`${size}: every Snapdragon can be walked up to and hit`, () => {
    A.setGrid(...A.gridForAspect(aspect, true));
    const done = new Set();
    for (let n = 29; n <= 33; n++) {
      const wing = S.WINGS[n - 1];
      for (const shape of wing.shapes) {
        const key = `${shape}:${!!wing.vines?.walls}`;
        if (done.has(key)) continue;
        done.add(key);
        let bad = 0, placed = 0;
        for (let seed = 1; seed <= SEEDS; seed++) {
          const ok = check(A.generateArena(seed, 7, Math.round(S.difficulty(n, 7).shelvesPerHalf * A.areaK()), shape), wing, seed);
          if (ok === false) bad++; else if (ok) placed++;
        }
        assert.equal(bad, 0, `wing ${n} ${shape}: ${bad} of ${SEEDS} cannot be hit`);
        assert.ok(placed > SEEDS * 0.9, `wing ${n} ${shape}: only ${placed} placed`);
      }
    }
    assert.ok(done.size >= 6);
  });
}
