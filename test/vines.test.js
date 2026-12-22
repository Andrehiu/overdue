// Vines (book 5): pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';

import * as V from '../src/vines.js';
import * as A from '../src/arena.js';
import * as F from '../src/flowfield.js';

const CELL = 30;
const open = (cols = 20, rows = 12) => ({ cols, rows, cell: CELL, solid: new Uint8Array(cols * rows) });
const far = { player: { x: -999, y: -999, r: 11 } };
const run = (v, secs, env = far, dt = 0.05) => { const out = []; for (let t = 0; t < secs; t += dt) out.push(...V.step(v, dt, env).map((e) => ({ ...e, at: t }))); return out; };
/** Put a vine of a given state on cell i (test helper). */
function put(v, name, i) {
  if (!v.list.includes(i)) v.list.push(i);
  v.state[i] = V.VINE_STATES.indexOf(name);
  v.t[i] = 0; v.k[i] = 0; v.hits[i] = 0;
  if (name === 'blocking') { v.blocked[i] = 1; v.blocking++; }
}
const mid = (v, i) => V.centre(v, i);

test('a vine goes sprout, thin, thick, about-to-block (1 s or more), blocking, and k stays 0..1', () => {
  const v = V.newVines(3, open());
  const seen = new Map();
  for (let t = 0; t < 60; t += 0.05) {
    for (const e of V.step(v, 0.05, { ...far, noise: 1 })) {
      if (e.i === undefined) continue;
      const log = seen.get(e.i) || [];
      log.push({ state: e.type === 'grew' ? e.state : e.type, at: t });
      seen.set(e.i, log);
    }
    for (const c of V.vineCells(v)) assert.ok(c.k >= 0 && c.k <= 1, `k ${c.k}`);
  }
  const done = [...seen.values()].filter((l) => l.some((s) => s.state === 'blocked'));
  assert.ok(done.length > 3);
  for (const log of done) {
    assert.deepEqual(log.map((s) => s.state), ['sprout', 'thin', 'thick', 'warn', 'blocked']);
    assert.ok(log[4].at - log[3].at >= 1, 'the warning is at least 1 s even at Riot');
  }
});

test('growth is faster with noise, inside the cap; noiseEffect off keeps it steady; vines off grows nothing', () => {
  const first = (env) => run(V.newVines(5, open()), 40, { ...far, ...env }).find((e) => e.type === 'blocked').at;
  const times = [0, 0.3, 0.6, 0.88].map((noise) => first({ noise }));
  for (let i = 1; i < 4; i++) assert.ok(times[i] < times[i - 1], times.join(' '));
  assert.equal(first({ noise: 1, noiseEffect: false }), times[0]);
  assert.equal(V.growthRate(3, { ...V.VINES, tierRate: [1, 2, 3, 9] }), V.VINES.maxRate);
  assert.equal(run(V.newVines(5, open(), { vines: false }), 30).length, 0);
});

test('same seed and same input give the same run', () => {
  const a = V.newVines(9, open()), b = V.newVines(9, open());
  assert.deepEqual(run(a, 30, { ...far, noise: 0.7 }), run(b, 30, { ...far, noise: 0.7 }));
  assert.notDeepEqual(run(V.newVines(10, open()), 30), run(V.newVines(9, open()), 30));
});

test('cutting: one hit for sprout and thin, two for thick and budding, three for blocking; one hit per pass', () => {
  for (const [name, need] of [['sprout', 1], ['thin', 1], ['thick', 2], ['budding', 2], ['blocking', 3]]) {
    const v = V.newVines(1, open()), i = 5 * 20 + 8, p = mid(v, i);
    put(v, name, i);
    for (let n = 1; n <= need; n++) {
      const book = { dmg: 7 };
      // three frames inside the same cell count once
      const ev = [...V.cut(v, book, p.x - 8, p.y, p.x - 2, p.y), ...V.cut(v, book, p.x - 2, p.y, p.x + 2, p.y), ...V.cut(v, book, p.x + 2, p.y, p.x + 6, p.y)];
      assert.equal(ev.filter((e) => e.type === 'cut' || e.type === 'nick').length, 1, `${name} hit ${n}`);
      assert.equal(ev.some((e) => e.type === 'cut'), n === need, `${name} hit ${n}`);
      assert.deepEqual(book, { dmg: 7 });
    }
    assert.equal(V.VINE_STATES[v.state[i]], 'resting');
    if (name === 'blocking') { assert.equal(v.blocked[i], 0); assert.equal(v.blocking, 0); }
  }
});

test('cutting sweeps the whole step, an orbiting book counts again each lap, and a cut cell rests then regrows', () => {
  const v = V.newVines(1, open()), row = 5 * 20, p = mid(v, row + 8);
  put(v, 'thin', row + 8); put(v, 'thin', row + 9); put(v, 'thick', row + 12);
  assert.equal(V.cut(v, {}, p.x - 100, p.y, p.x + 200, p.y).filter((e) => e.type === 'cut').length, 2);   // one fast book, two cells
  const q = mid(v, row + 12);
  V.cut(v, 'orbit0', q.x + 100, q.y, q.x + 100, q.y);
  assert.equal(v.hits[row + 12], 1);   // only the sweep above
  assert.ok(V.cut(v, 'orbit0', q.x, q.y, q.x, q.y).some((e) => e.type === 'cut'));
  const ev = run(v, V.VINES.rest + 0.2);
  assert.equal(ev.filter((e) => e.type === 'regrow').length, 3);
});

test('a cut cell with something standing on it waits, then regrows, and is never listed twice', () => {
  const v = V.newVines(1, open()), i = 105, p = mid(v, i);
  put(v, 'thin', i);
  V.crush(v, p.x, p.y, 5);
  run(v, 20, { player: { x: p.x, y: p.y, r: 11 } });
  assert.equal(V.VINE_STATES[v.state[i]], 'resting');
  const ev = run(v, 5);
  assert.ok(ev.some((e) => e.type === 'regrow' && e.i === i));
  assert.equal(new Set(v.list).size, v.list.length);
});

test('forget() lets the same source hit again, and crush() flattens what a disc touches', () => {
  const v = V.newVines(1, open()), i = 105, p = mid(v, i);
  put(v, 'blocking', i);
  V.cut(v, 'dash', p.x, p.y, p.x, p.y); V.cut(v, 'dash', p.x, p.y, p.x, p.y);
  assert.equal(v.hits[i], 1);
  V.forget(v, 'dash');
  V.cut(v, 'dash', p.x, p.y, p.x, p.y);
  assert.equal(v.hits[i], 2);
  assert.ok(V.crush(v, p.x, p.y, 20).some((e) => e.type === 'paths'));
  assert.equal(v.blocking, 0);
});

test('later boss lives need one more cut for blocking vines only', () => {
  const v = V.newVines(1, open());
  put(v, 'blocking', 100); put(v, 'thick', 140);
  V.step(v, 0.01, { ...far, thick: 2 });
  assert.equal(V.hitsNeeded(v, 100), 4);
  assert.equal(V.hitsNeeded(v, 140), 2);
});

test('nothing grows on or near the player, enemies, pickups, doors or kept-clear spots', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const v = V.newVines(seed, open(24, 14), { cfg: { cover: 0.9, maxBlocked: 0.5 } });
    const env = {
      noise: 1, player: { x: 40, y: 40, r: 11 }, enemies: [{ x: 700, y: 40, r: 22 }], pickups: [{ x: 40, y: 400 }],
      doors: [{ x: 700, y: 400 }], keepClear: [{ x: 360, y: 15, r: 60 }],
    };
    for (let t = 0; t < 120; t += 0.1) {
      for (const e of V.step(v, 0.1, env)) {
        if (e.type !== 'grew' && e.type !== 'warn' && e.type !== 'blocked' && e.type !== 'regrow') continue;
        assert.ok(V.mayGrow(v, e.i, env), `${e.type} at ${e.x},${e.y}`);
      }
    }
    assert.ok(v.list.length > 20);
  }
});

test('a block is called off if something walks in during the warning, and warns again for a full second', () => {
  const v = V.newVines(2, open());
  const warn = run(v, 40).find((e) => e.type === 'warn');
  const w = V.newVines(2, open());
  run(w, warn.at + 0.02);
  const i = warn.i;
  const blockedUnder = run(w, 5, { player: { x: warn.x, y: warn.y, r: 11 } }).filter((e) => e.type === 'blocked' && e.i === i);
  assert.equal(blockedUnder.length, 0);
  const after = run(w, 20).filter((e) => e.i === i);
  const a = after.find((e) => e.type === 'warn'), b = after.find((e) => e.type === 'blocked');
  assert.ok(a && b && b.at - a.at >= 1);
});

test('hedge walls run straighter; noise steers the night garden', () => {
  const straight = (opts) => {
    let same = 0, all = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const v = V.newVines(seed, open(30, 18), opts);
      run(v, 25, far, 0.1);
      for (const c of V.vineCells(v)) {
        const b = c.i + c.dir[0] + c.dir[1] * v.cols;
        all++; if (v.state[b] && v.dir[b] === v.dir[c.i]) same++;
      }
    }
    return same / all;
  };
  assert.ok(straight({ walls: true }) > straight({}) + 0.1);
  const meanX = (steer) => {
    let x = 0, n = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const v = V.newVines(seed, open(30, 18), { steer });
      for (let t = 0; t < 30; t += 0.1) V.step(v, 0.1, { ...far, noises: [{ x: 880, y: 270, loud: 1 }] });
      for (const c of V.vineCells(v)) { x += c.x; n++; }
    }
    return x / n;
  };
  assert.ok(meanX(true) > meanX(false) + 60);
});

// The never-sealed rule, checked with the game's own flow field on every room shape, phone and iPad sizes, 20 seeds, 3 minutes at Riot.
test('never sealed: every cell walkers could reach is still reachable, on every room shape', () => {
  const shapes = [...A.SHAPES, ...A.WATER_SHAPES, 'harbour', A.HULL_SHAPE];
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
});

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
