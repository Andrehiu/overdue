// The drawn floor (book 7): every state change, the floor under the player, never sealing, and the cost of a step.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import * as I from '../src/ink.js';
import { Rng } from '../src/util.js';

const DT = 1 / 60;
const SHAPES = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge', ...A.WATER_SHAPES, 'harbour', A.HULL_SHAPE, 'brokenrows', 'askew'];
const open = (cols = 32, rows = 18, shelves = []) => {
  const solid = new Uint8Array(cols * rows);
  for (const [x, y] of shelves) solid[y * cols + x] = 1;
  return { cols, rows, cell: 30, solid };
};
const at = (x, y, more) => ({ player: { x, y, r: 11 }, ...more });
const run = (ink, env, secs, dt = DT) => { const ev = []; for (let t = 0; t < secs; t += dt) ev.push(...I.step(ink, dt, env)); return ev; };
const state = (ink, x, y) => I.cellState(ink, I.cellAt(ink, x, y));

test('blank, drawing, inked: the pencil runs ahead of the player', () => {
  const ink = I.newInk(1, open(48, 18), { start: { x: 100, y: 270 } });
  assert.equal(state(ink, 1000, 270), 'blank');
  assert.equal(state(ink, 100, 270), 'inked');
  I.step(ink, DT, at(840, 270));
  assert.equal(state(ink, 1000, 270), 'drawing');
  const k = ink.k[I.cellAt(ink, 1000, 270)];
  run(ink, at(840, 270), 0.1);
  assert.ok(ink.k[I.cellAt(ink, 1000, 270)] > k);
  run(ink, at(840, 270), 0.3);
  assert.equal(state(ink, 1000, 270), 'inked');
});

test('a shelf blocks only once inked, and never draws itself onto the player or an enemy', () => {
  const ink = I.newInk(1, open(48, 18, [[30, 9], [31, 9]]), { start: { x: 60, y: 60 } });
  const enemy = { x: 945, y: 285, r: 12 };
  assert.ok(!I.isSolidAt(ink, 915, 285) && !I.isBlockedAt(ink, 915, 285), 'blank shelf: crossed and flown over');
  run(ink, at(850, 270, { enemies: [enemy] }), 1);
  assert.ok(I.isSolidAt(ink, 915, 285) && I.isBlockedAt(ink, 915, 285));
  assert.ok(!I.isSolidAt(ink, 945, 285), 'waits under the enemy');
  run(ink, at(850, 270), 1);
  assert.ok(I.isSolidAt(ink, 945, 285));
});

test('erasing warns 0.9 s or more, then erased (blocks walking, not books), then draws itself back', () => {
  const ink = I.newInk(3, open(), { start: { x: 480, y: 270 } });
  run(ink, at(480, 270), 1);
  const env = at(200, 270);
  const ev = I.erase(ink, { kind: 'circle', x: 600, y: 270, r: 50 }, env);
  assert.ok(ev.length && ev[0].time >= 0.9);
  const i = ev[0].cells[0], c = I.cellCentre(ink, i);
  assert.equal(I.cellState(ink, i), 'fading');
  assert.ok(!I.isBlockedAt(ink, c.x, c.y));
  run(ink, env, 0.9);
  assert.equal(I.cellState(ink, i), 'fading');
  const gone = run(ink, env, 0.4);
  assert.equal(I.cellState(ink, i), 'erased');
  assert.ok(gone.some((e) => e.type === 'paths') && gone.some((e) => e.type === 'erased'));
  assert.ok(I.isBlockedAt(ink, c.x, c.y) && !I.isSolidAt(ink, c.x, c.y));
  assert.ok(I.wallRects(ink).length > 0 && I.wallRects(ink, true).length === 0, 'DASH crosses it');
  const back = run(ink, env, 9);
  assert.ok(back.some((e) => e.type === 'redrawn'));
  assert.equal(I.cellState(ink, i), 'inked');
});

test('floor waits for a body standing on it and gives up; a dash crosses a hole and where it lands is drawn back', () => {
  const ink = I.newInk(3, open(), { start: { x: 480, y: 270 } });
  run(ink, at(480, 270), 1);
  const [warn] = I.erase(ink, { kind: 'circle', x: 615, y: 285, r: 10 }, at(200, 270));
  const i = warn.cells[0], c = I.cellCentre(ink, i);
  run(ink, at(c.x, c.y), 4);
  assert.equal(I.cellState(ink, i), 'inked');
  I.erase(ink, { kind: 'circle', x: 615, y: 285, r: 50 }, at(200, 270), 30);
  run(ink, at(200, 270), 1.5);
  assert.equal(I.cellState(ink, i), 'erased');
  run(ink, at(c.x, c.y, { dashing: true }), 0.1);
  assert.equal(I.cellState(ink, i), 'erased');
  I.step(ink, DT, at(c.x, c.y));
  assert.equal(I.cellState(ink, i), 'inked');
});

test('noise: louder erases more and redraws slower, under a cap, easing in; off keeps it quiet', () => {
  const measure = (noise, more) => {
    const ink = I.newInk(5, open(), { start: { x: 480, y: 270 } }), env = at(480, 270, { noise, ...more });
    let most = 0, sum = 0, n = 0;
    for (let t = 0; t < 60; t += 0.05) { I.step(ink, 0.05, env); most = Math.max(most, I.goneShare(ink)); if (t > 10) { sum += I.goneShare(ink); n++; } }
    return { most, mean: sum / n };
  };
  const r = [0, 0.3, 0.6, 1].map((n) => measure(n));
  for (let i = 1; i < 4; i++) assert.ok(r[i].mean > r[i - 1].mean, `tier ${i}: ${r[i].mean} > ${r[i - 1].mean}`);
  r.forEach((x, i) => assert.ok(x.most <= I.INK.share[i] + 0.001, `tier ${i} cap ${x.most}`));
  assert.ok(measure(1, { noiseEffect: false }).most <= I.INK.share[0]);
  const ink = I.newInk(5, open());
  I.step(ink, 0.1, at(480, 270, { noise: 1 }));
  assert.ok(ink.level <= I.INK.rise * 0.1 + 1e-9);
});

test('The Rough Draft: noise erases more, under the same caps', () => {
  const share = (rate) => {
    let sum = 0, n = 0;
    for (let seed = 1; seed <= 4; seed++) {
      const ink = I.newInk(seed, open(), { rate, start: { x: 480, y: 270 } }), env = at(480, 270, { noise: 0.6 });
      for (let t = 0; t < 40; t += 0.05) { I.step(ink, 0.05, env); assert.ok(I.goneShare(ink) <= I.INK.share[2] + 0.001); if (t > 10) { sum += I.goneShare(ink); n++; } }
    }
    return sum / n;
  };
  assert.ok(share(I.INK.roughRate) > share(1) * 1.1, `${share(I.INK.roughRate)} vs ${share(1)}`);
});

test('SHHH! draws a circle back at once', () => {
  const ink = I.newInk(3, open(48, 18), { start: { x: 100, y: 270 } });
  I.erase(ink, { kind: 'circle', x: 200, y: 270, r: 40 }, at(60, 60), 30);
  run(ink, at(60, 270), 1.5);
  const ev = I.shush(ink, 200, 270, 120, at(60, 270));
  assert.equal(ink.patches.size, 0);
  assert.ok(ev.some((e) => e.type === 'paths'));
  for (const x of [105, 200, 300]) assert.equal(state(ink, x, 270), 'inked');
});

test('off switch: a normal floor, nothing erases', () => {
  const ink = I.newInk(3, open(32, 18, [[4, 4]]), { ink: false });
  assert.ok(ink.inked.every((v) => v === 1) && I.isSolidAt(ink, 135, 135));
  assert.deepEqual(run(ink, at(480, 270, { noise: 1 }), 5), []);
  assert.deepEqual(I.erase(ink, { kind: 'circle', x: 200, y: 200, r: 80 }, at(480, 270)), []);
});

/** A player who walks and dashes at random, collides with the walls the ink gives, and leans on holes. */
function wander(ink, seed, secs, { speed, noise, doors, check }) {
  const rng = new Rng(seed + 99), W = ink.cols * 30, H = ink.rows * 30;
  const p = { x: W / 2, y: H / 2, r: 11 };
  let vx = 0, vy = 0, turn = 0, dash = 0, was = false;
  const free = (x, y) => [[-9, 0], [9, 0], [0, -9], [0, 9]].every(([a, b]) => !(dash > 0 ? I.isSolidAt(ink, x + a, y + b) : I.isBlockedAt(ink, x + a, y + b)) && x + a >= 0 && y + b >= 0 && x + a < W && y + b < H);
  for (let n = 0, t = 0; t < secs; n++, t += 1 / 30) {
    const dt = 1 / 30;
    if ((turn -= dt) <= 0) { const a = rng.float(0, Math.PI * 2); vx = Math.cos(a); vy = Math.sin(a); turn = rng.float(0.3, 1.5); if (rng.chance(0.3)) dash = 0.17; }
    const v = speed * (dash > 0 ? 3.3 : 1);
    dash -= dt;
    if (free(p.x + vx * v * dt, p.y)) p.x += vx * v * dt; else turn = 0;
    if (free(p.x, p.y + vy * v * dt)) p.y += vy * v * dt; else turn = 0;
    const dashing = dash > 0;
    I.step(ink, dt, { player: p, vel: { x: vx * v, y: vy * v }, dashing, noise, doors });
    check(p, dashing, was && !dashing, n);
    was = dashing;
  }
}

// Every real room shape, phone and iPad sizes, 20 seeds: the floor under the player is real, and nothing is ever sealed.
test('floor under the player is always real and nothing is sealed, every shape, noise level and speed', () => {
  let patches = 0;
  for (const aspect of [844 / 390, 1133 / 744]) {
    const [cols, rows] = A.gridForAspect(aspect, true);
    A.setGrid(cols, rows);
    const doors = [{ x: cols * 15, y: 0 }, { x: 0, y: rows * 15 }, { x: cols * 30, y: rows * 15 }];
    for (const shape of SHAPES) for (let seed = 1; seed <= 20; seed++) {
      const a = A.generateArena(seed, 4, 4, shape), walk = a.walk || a.solid;
      const ink = I.newInk(seed, { cols, rows, cell: 30, solid: a.solid, walk });
      const main = reach(walk, cols, rows);
      const noise = [0.1, 0.4, 0.7, 1][seed % 4], speed = [210, 270, 420][seed % 3], taken = new Set();
      wander(ink, seed, 12, { speed, noise, doors, check: (p, dashing, landed, n) => {
        if (!dashing) assert.ok(ink.inked[I.cellAt(ink, p.x, p.y)] || walk[I.cellAt(ink, p.x, p.y)], `${shape} ${cols}x${rows} seed ${seed} step ${n}: no floor`);
        for (const patch of ink.patches.values()) for (const i of patch.cells) taken.add(i);
        if (n % 40) return;
        const worst = Uint8Array.from(walk, (w, i) => (w || ink.state[i] >= 3 ? 1 : 0)), got = reach(worst, cols, rows);
        const lost = [...main].filter((i) => !worst[i] && !got.has(i) && !taken.has(i));
        // counting every hole, going or gone: floor that was never erased stays in one piece (a drawn-back cell may sit in a nook for a moment)
        assert.deepEqual(lost, [], `${shape} ${cols}x${rows} seed ${seed} sealed`);
      } });
      patches += ink.nextPatch;
    }
  }
  A.setGrid(32, 18);
  assert.ok(patches > 1000, `it does erase (${patches})`);
});

/** The biggest area a wide walker can cover. */
function reach(mask, cols, rows) {
  const open = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !mask[y * cols + x], seen = new Set();
  let best = new Set();
  for (let s = 0; s < mask.length; s++) {
    if (mask[s] || seen.has(s)) continue;
    const got = new Set([s]), stack = [s]; seen.add(s);
    while (stack.length) {
      const i = stack.pop(), x = i % cols, y = (i / cols) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = x + dx, b = y + dy, j = b * cols + a;
        if (!open(a, b) || got.has(j)) continue;
        if (dx ? !((open(x, y - 1) && open(a, y - 1)) || (open(x, y + 1) && open(a, y + 1))) : !((open(x - 1, y) && open(x - 1, b)) || (open(x + 1, y) && open(x + 1, b)))) continue;
        got.add(j); seen.add(j); stack.push(j);
      }
    }
    if (got.size > best.size) best = got;
  }
  return best;
}

test('same seed, same run', () => {
  const go = () => {
    const ink = I.newInk(7, open(), {});
    wander(ink, 7, 30, { speed: 230, noise: 0.9, check: () => {} });
    return [Array.from(ink.state), ink.nextPatch, ink.version];
  };
  assert.deepEqual(go(), go());
});

// The player and enemies are never cut off from each other or from the doors, whatever monsters erase on top of the noise.
test('nobody is ever cut off: lines and circles erased across rooms, enemies standing still', () => {
  const [cols, rows] = A.gridForAspect(844 / 390, true);
  A.setGrid(cols, rows);
  for (const shape of SHAPES) for (let seed = 1; seed <= 6; seed++) {
    const a = A.generateArena(seed, 4, 4, shape), walk = a.walk || a.solid, rng = new Rng(seed);
    const ink = I.newInk(seed, { cols, rows, cell: 30, solid: a.solid, walk }), main = [...reach(walk, cols, rows)];
    const spot = () => I.cellCentre(ink, main[rng.int(0, main.length - 1)]);
    const enemies = Array.from({ length: 6 }, () => ({ ...spot(), r: 12 })), doors = [spot(), spot()];
    const env = { player: { x: cols * 15, y: rows * 15, r: 11 }, enemies, doors, noise: 1 };
    for (let y = 0; y < rows * 30; y += 200) for (let x = 0; x < cols * 30; x += 200) I.step(ink, 1, { ...env, player: { x: x + 15, y: y + 15, r: 11 } });
    for (let n = 0; n < 1200; n++) {
      if (n % 30 === 0) {
        const p = spot(), q = spot();
        I.erase(ink, n % 60 ? { kind: 'circle', x: p.x, y: p.y, r: 75 } : { kind: 'line', x0: p.x, y0: 0, x1: q.x, y1: rows * 30, w: 15 }, env);
      }
      I.step(ink, 1 / 20, env);
      if (n % 10) continue;
      const got = flood(ink.blocked, cols, rows, I.cellAt(ink, env.player.x, env.player.y));
      for (const t of [...enemies, ...doors]) assert.ok(got.has(I.cellAt(ink, t.x, t.y)), `${shape} seed ${seed} step ${n}: cut off`);
    }
    assert.ok(I.goneShare(ink) <= I.INK.hardShare + 0.001);
  }
  A.setGrid(32, 18);
});

function flood(mask, cols, rows, start) {
  const got = new Set([start]), stack = [start];
  while (stack.length) {
    const i = stack.pop(), x = i % cols, y = (i / cols) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = x + dx, b = y + dy, j = b * cols + a;
      if (a >= 0 && b >= 0 && a < cols && b < rows && !mask[j] && !got.has(j)) { got.add(j); stack.push(j); }
    }
  }
  return got;
}
