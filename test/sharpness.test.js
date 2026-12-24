import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sharpness, slowWatch, MAX_PIXELS, MIN_DPR } from '../src/sharpness.js';

test('an iPhone keeps 2x; bigger screens draw at most about 1.6 million pixels', () => {
  assert.equal(sharpness(3, 844, 390), 2);
  for (const [w, h] of [[951, 669], [1180, 820], [1366, 1024]]) assert.ok(Math.abs(w * h * sharpness(3, w, h) ** 2 - MAX_PIXELS) < 1);
  assert.equal(sharpness(1, 951, 669), 1, 'never above the screen');
});

test('stepping goes down twice at most and never below 1.25', () => {
  const at = (step) => sharpness(3, 951, 669, step);
  assert.ok(at(1) < at(0) && at(2) < at(1));
  assert.equal(at(2), MIN_DPR);
  assert.equal(at(9), MIN_DPR);
  assert.equal(sharpness(3, 1366, 1024, 2), sharpness(3, 1366, 1024), 'already below 1.25: nothing to step');
});

test('two seconds of slow play step down once; fast play, menus and gaps never do', () => {
  const w = slowWatch(), run = (s, playing, seconds) => { let n = 0; for (let t = 0; t < seconds; t += s) if (w.frame(s, playing)) n++; return n; };
  assert.equal(run(1 / 60, true, 10), 0);
  assert.equal(run(1 / 30, false, 10), 0);
  assert.equal(run(1, true, 10), 0, 'a tab coming back is not a slow phone');
  assert.equal(run(1 / 30, true, 2.05), 1);
  assert.equal(run(1 / 30, true, 20), 1, 'and only once more');
  assert.equal(w.step, 2);
});
