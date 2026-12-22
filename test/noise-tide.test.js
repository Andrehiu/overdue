import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../src/noise-tide.js';
import { makeRoom, SHAPES, SCREENS, DT } from './boss-sim.mjs';

/** Every dry floor cell reachable from the first one (4 neighbours). */
function connected(room, depth, level) {
  const { cols, rows, block } = room, dry = (i) => !block[i] && !(depth[i] && depth[i] <= level);
  let total = 0, start = -1;
  for (let i = 0; i < cols * rows; i++) if (dry(i)) { total++; if (start < 0) start = i; }
  const seen = new Uint8Array(cols * rows), stack = [start];
  seen[start] = 1;
  let got = 0;
  while (stack.length) {
    const i = stack.pop(), x = i % cols, y = (i / cols) | 0;
    got++;
    for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      const j = b * cols + a;
      if (a >= 0 && b >= 0 && a < cols && b < rows && !seen[j] && dry(j)) { seen[j] = 1; stack.push(j); }
    }
  }
  return got === total;
}
const doorCells = (room) => [[0, room.rows / 2], [room.cols - 1, room.rows / 2], [room.cols / 2, 0], [room.cols / 2, room.rows - 1]].map(([cx, cy]) => {
  let best = -1, bd = Infinity;
  for (let i = 0; i < room.cols * room.rows; i++) if (!room.block[i]) { const d = (i % room.cols - cx) ** 2 + (((i / room.cols) | 0) - cy) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
});

test('every real room shape, phone and iPad, 20 seeds: enough floor stays dry, connected, and reaches every door', () => {
  for (const screen of Object.keys(SCREENS)) for (const shape of SHAPES) for (let seed = 1; seed <= 20; seed++) {
    const room = makeRoom(screen, shape, seed), depth = T.tideDepth(room, 1 + (seed % 5), seed), floor = room.block.reduce((n, b) => n + !b, 0);
    for (const level of [1, 2, 3]) {
      const wet = depth.reduce((n, d) => n + (d > 0 && d <= level), 0), where = `${screen} ${shape} ${seed} level ${level}`;
      assert.ok(1 - wet / floor >= (level === 3 ? 0.4 : 0.55), `${where}: dry ${1 - wet / floor}`);
      assert.ok(wet > 0, `${where}: nothing floods`);
      assert.ok(connected(room, depth, level), `${where}: dry floor cut`);
      for (const c of doorCells(room)) assert.ok(!depth[c] || depth[c] > level, `${where}: door under water`);
    }
    for (let i = 0; i < depth.length; i++) if (room.block[i]) assert.equal(depth[i], 0);
  }
});

test('each chapter floods more than the one before', () => {
  const room = makeRoom('phone', 'pillars', 3);
  let last = [0, 0, 0];
  for (let chapter = 1; chapter <= 5; chapter++) {
    const depth = T.tideDepth(room, chapter, 3), wet = [1, 2, 3].map((l) => depth.reduce((n, d) => n + (d > 0 && d <= l), 0));
    wet.forEach((w, i) => assert.ok(w > last[i], `chapter ${chapter} level ${i + 1}`));
    last = wet;
  }
});

const fresh = (chapter = 5) => T.newNoiseTide(makeRoom('phone', 'pillars', 1), { chapter, seed: 1 });
/** Run the tide, returning what happened with the time of each event. */
function run(s, seconds, env) {
  const log = [];
  for (let t = 0; t < seconds; t += DT) for (const e of T.stepTide(s, DT, env)) log.push({ ...e, at: t });
  return log;
}
const peak = (log) => Math.max(0, ...log.filter((e) => e.type === 'level').map((e) => e.level));

test('the cycle: calm, a 1.5 s warning, up to the peak, back down to dry; all by itself', () => {
  const s = fresh(), log = run(s, 30, { noise: 0 });
  const rise = log.find((e) => e.type === 'rising'), up = log.find((e) => e.type === 'level');
  assert.equal(rise.time, 1.5);
  assert.ok(Math.abs(up.at - rise.at - 1.5) < 2 * DT);
  assert.equal(peak(log), 2);
  assert.deepEqual(log.filter((e) => e.type === 'fell').slice(0, 2).map((e) => [e.from, e.to]), [[2, 1], [1, 0]]);
});

test('loud play raises it higher and sooner; noiseEffect false plays it without noise', () => {
  const quiet = run(fresh(), 40, { noise: 0 }), loud = run(fresh(), 40, { noise: 0.95 });
  assert.equal(peak(loud), 3);
  assert.ok(loud[0].at < quiet[0].at / 2);
  assert.deepEqual(run(fresh(), 40, { noise: 0.95, noiseEffect: false }), quiet);
});

test('SHHH! lowers it by one, and cancels a rise that is only being warned', () => {
  const s = fresh();
  while (s.level < 2) T.stepTide(s, DT, {});
  assert.deepEqual(T.stepTide(s, DT, { shhh: true }), [{ type: 'fell', from: 2, to: 1 }]);
  assert.equal(s.level, 1);
  run(s, 3, {});
  assert.ok(s.level <= 1, 'it does not climb back after SHHH!');
  const c = fresh();
  while (c.phase !== 'rising') T.stepTide(c, DT, {});
  T.stepTide(c, DT, { shhh: true });
  assert.equal(c.phase, 'calm');
  assert.equal(c.level, 0);
});

test('water only slows: 0.8 / 0.7 / 0.6 by level, and a warned rise counts when planning an escape', () => {
  const s = fresh(), i = s.depth.indexOf(1), x = (i % s.cols + 0.5) * s.cell, y = (((i / s.cols) | 0) + 0.5) * s.cell;
  assert.deepEqual([0, 1, 2, 3].map((level) => ((s.level = level), T.tideSlow(s, x, y))), [1, 0.8, 0.7, 0.6]);
  s.level = 0; s.dir = 1;
  assert.equal(T.worstSlow(s, x, y), 0.8);
  assert.equal(T.artRoom(s).depth, s.depth);
});

test('same seed, same tide', () => {
  assert.deepEqual(fresh().depth, fresh().depth);
  assert.deepEqual(run(fresh(), 40, { noise: 0.5 }), run(fresh(), 40, { noise: 0.5 }));
});
