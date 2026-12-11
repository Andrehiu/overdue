// v1.28.2 phone performance meter: the stats maths behind ?perf=1. Pure, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
const { summarize, percentile } = await import('../src/perfmath.js');
const fr = (t, dt, upd = 2, drw = 4) => ({ t, dt, upd, drw });

test('percentile: nearest rank, empty list is 0', () => {
  assert.equal(percentile([], 95), 0);
  assert.equal(percentile([5], 95), 5);
  assert.equal(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95), 10);
  assert.equal(percentile([10, 1, 5, 3], 50), 3);
});

test('summarize: avg, p95, fps and rest over the last 2 s only', () => {
  const frames = [fr(100, 100)];                                   // 11.9 s old: outside the 2 s window
  for (let i = 0; i < 18; i++) frames.push(fr(11000 + i * 50, 16.7));
  frames.push(fr(11900, 40, 3, 5), fr(11990, 40, 3, 5));
  const s = summarize(frames, 12000);
  assert.ok(Math.abs(s.avg - (18 * 16.7 + 80) / 20) < 1e-9);
  assert.equal(s.p95, 40);
  assert.ok(Math.abs(s.fps - 1000 / s.avg) < 1e-9);
  assert.ok(Math.abs(s.upd - (18 * 2 + 6) / 20) < 1e-9 && Math.abs(s.drw - (18 * 4 + 10) / 20) < 1e-9);
  assert.ok(Math.abs(s.rest - (s.avg - s.upd - s.drw)) < 1e-9);
});

test('summarize: dropped frames are > 20 ms in the last 10 s (exactly 20 is fine)', () => {
  const frames = [fr(1000, 50), fr(5000, 20), fr(5100, 20.1), fr(11000, 33), fr(11500, 16.7)];
  assert.equal(summarize(frames, 12000).dropped, 2);               // 1000 is 11 s old; 20 ms is not dropped
});

test('summarize: no recent frames is all zeros, rest never negative', () => {
  assert.deepEqual(summarize([], 5000), { fps: 0, avg: 0, p95: 0, upd: 0, drw: 0, rest: 0, dropped: 0 });
  assert.equal(summarize([fr(100, 10, 8, 9)], 200).rest, 0);
});
