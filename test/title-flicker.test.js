// The lamp on the title (src/title-flicker.js): rare, irregular, soft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLICKER, dimAt, lampDim } from '../src/title-flicker.js';
test('soft: at most 3 changes a second, never a jump, never fully out', () => {
  const turns = []; let last = 0, dir = 0;
  for (let t = 0; t <= 2.2; t += 1 / 60) { const k = dimAt(t); assert.ok(k >= 0 && k <= 0.8); assert.ok(Math.abs(k - last) < 0.06, `jump at ${t}`); const d = Math.sign(k - last); if (d && d !== dir) { turns.push(t); dir = d; } last = k; }
  assert.equal(last, 0); for (const t of turns) assert.ok(turns.filter((u) => u >= t && u < t + 1).length <= 3);
});
test('about once in 20 to 30 s, not on a beat; coming back to the title starts the wait again', () => {
  const f = {}, starts = []; let on = false;
  for (let t = 5; t < 605; t += 1 / 60) { const k = lampDim(f, t); if (k > 0 && !on) starts.push(t); on = k > 0; }
  const gaps = starts.map((t, i) => t - (starts[i - 1] ?? 5)); assert.ok(starts.length >= 18 && starts.length <= 30);
  for (const g of gaps) assert.ok(g >= 19.9 && g <= FLICKER.every[1] + 2.2, `${g}`); assert.ok(Math.max(...gaps) - Math.min(...gaps) > 3);
  f.at = 700; f.seen = 690; assert.equal(lampDim(f, 700.4), 0); assert.ok(f.at >= 720);
});
