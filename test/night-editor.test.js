// The Night Editor art (src/art/night-editor.js): every draw function runs for every state on a stub canvas, and stays inside its draw budget.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx, reset } = stubCanvas();
const N = await import('../src/art/night-editor.js');
const { isEnemyHue } = await import('../src/palette.js');

test('every pose draws in every phase, with and without motion, at any progress, within MAX_DRAWS', () => {
  let most = 0;
  for (const pose of N.POSES) for (const phase of N.PHASES) for (const motion of [true, false]) for (const k of [undefined, 0, 0.5, 1]) for (const flash of [false, true]) for (const aim of [0, Math.PI, undefined]) {
    const g = ctx(); reset();
    N.drawNightEditor(g, { pose, phase, t: 0.7, k, look: 1, aim, flash }, { motion });
    assert.ok(g.count.drawImage > 0, `${pose} ${phase} draws nothing`);
    assert.equal(g.depth, 0, `${pose} ${phase} leaves save/restore unbalanced`);
    assert.equal(calls.nan, 0, `${pose} ${phase} k=${k} passes NaN`);
    most = Math.max(most, g.count.drawImage);
  }
  assert.ok(most <= N.MAX_DRAWS, `${most} drawImage calls, budget ${N.MAX_DRAWS}`);
});

test('desk, floor warnings and marks draw for every kind and wear', () => {
  const o = { aim: 1, len: 300, w: 50, arc: 1.4, r: 120, x: 20, y: 30 };
  for (const motion of [true, false]) for (const k of [0, 0.5, 1]) {
    for (const kind of N.TELLS) { const g = ctx(); N.drawEditorTell(g, kind, { ...o, k }, { motion }); assert.equal(g.depth, 0); }
    for (const kind of ['pen', 'stamp']) { const g = ctx(); N.drawEditorHit(g, kind, { ...o, k }, { motion }); assert.equal(g.depth, 0); }
  }
  for (const wear of [0, 1, 2]) { const g = ctx(); N.drawEditorDesk(g, wear); assert.equal(g.count.drawImage, 1); }
});

test('sprites are built once and reused', () => {
  const a = N.warmNightEditor(), made = calls.canvases;
  for (const pose of N.POSES) for (const phase of N.PHASES) N.drawNightEditor(ctx(), { pose, phase, t: 1, look: 0 });
  assert.equal(calls.canvases, made); assert.deepEqual(N.editorStats(), a);
  assert.ok(a.sprites <= 48 && a.bytes < 10e6, `${a.sprites} sprites, ${a.bytes} bytes`);
});

test('the boss wears enemy hues only (gold trim and paper aside)', () => {
  for (const [name, v] of Object.entries(N.COL)) for (const hex of [v].flat()) assert.ok(isEnemyHue(hex) || name === 'capBand', `${name} ${hex}`);
});

test('reduced motion holds the full warning; timed poses run 0 to 1', () => {
  for (const pose of N.POSES.filter((p) => p.startsWith('warn'))) { assert.equal(N.poseK({ pose, k: 0 }, false), 1); assert.equal(N.poseK({ pose, t: 0 }), 0); assert.equal(N.poseK({ pose, t: 9 }), 1); }
});
