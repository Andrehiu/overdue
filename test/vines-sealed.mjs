// The never-sealed rule, checked with the game's own flow field on every room shape, phone and iPad sizes, 20 seeds, 3 minutes at Riot.
// The shapes are shared out over vines-sealed-1..3.test.js so that they run side by side.
import assert from 'node:assert/strict';
import * as V from '../src/vines.js';
import * as A from '../src/arena.js';
import * as F from '../src/flowfield.js';

const CELL = 30;

export function sealed(part, parts) {
  const shapes = [...A.SHAPES, ...A.WATER_SHAPES, 'harbour', A.HULL_SHAPE].filter((_, i) => i % parts === part);
  for (const aspect of [844 / 390, 1133 / 744]) {
    const [cols, rows] = A.gridForAspect(aspect, true);
    A.setGrid(cols, rows);
    for (const shape of shapes) {
      let most = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const a = A.generateArena(seed, 4, 4, shape), walk = a.walk || a.solid;
        const v = V.newVines(seed, { cols, rows, cell: CELL, solid: a.solid, walk });
        const main = mainCells(walk, cols, rows), cuts = seed % 2 === 1, freed = new Set();   // half the seeds also get cuts
        const env = { noise: 1, player: { x: cols * 15, y: rows * 15, r: 11 } };
        const rng = (k) => ((seed * 9301 + k * 49297) % 233280) / 233280;
        for (let n = 1; n <= 900; n++) {
          if (n % 20 === 0) env.player = { x: rng(n) * cols * CELL, y: rng(n + 7) * rows * CELL, r: 11 };
          if (cuts && n % 12 === 0) for (const e of V.crush(v, rng(n + 3) * cols * CELL, rng(n + 5) * rows * CELL, 20)) if (e.was === 'blocking') freed.add(e.i);
          V.step(v, 0.2, env);
          if (n % 300) continue;
          const lost = unreached(v.blocked, main, cols, rows);
          if (!cuts) assert.deepEqual(lost, [], `${shape} ${cols}x${rows} seed ${seed} sealed cells`);
          // with cuts, a freed cell may sit in a one-wide nook (the player fits, walkers never could): nothing else may be cut off
          else for (const group of groups(lost, cols)) assert.ok(group.some((i) => freed.has(i)), `${shape} ${cols}x${rows} seed ${seed} sealed ${group}`);
        }
        most = Math.max(most, v.blocking);
      }
      assert.ok(most > 10, `${shape}: vines do block (${most})`);
    }
  }
}

/** Cells the game's flow field can reach in the biggest area of `grid`. */
function mainCells(grid, cols, rows) {
  let best = [];
  const seen = new Set();
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] || seen.has(i)) continue;
    const d = F.computeFlowField(grid, cols, rows, i % cols, (i / cols) | 0, true).dist, got = [];
    for (let j = 0; j < d.length; j++) if (Number.isFinite(d[j])) { got.push(j); seen.add(j); }
    if (got.length > best.length) best = got;
    if (best.length > grid.length / 3) break;
  }
  return best;
}
const unreached = (blocked, main, cols, rows) => {
  const now = new Set(mainCells(blocked, cols, rows));
  return main.filter((i) => !blocked[i] && !now.has(i));
};
/** 4-connected groups of a list of cells. */
function groups(cells, cols) {
  const left = new Set(cells), out = [];
  for (const i of left) {
    const g = [i];
    left.delete(i);
    for (let n = 0; n < g.length; n++) for (const d of [1, -1, cols, -cols]) if (left.delete(g[n] + d)) g.push(g[n] + d);
    out.push(g);
  }
  return out;
}
