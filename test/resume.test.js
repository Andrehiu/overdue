import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESUME_SCALE, rampTime } from '../src/resume.js';

test('after Pause the fight ramps from a fifth of full speed to full speed within half a second', () => {
  let s = RESUME_SCALE, t = 0;
  assert.equal(s, 0.2);
  for (; s < 1 && t < 2; t += 1 / 60) { const next = rampTime(s, 1 / 60); assert.ok(next > s && next <= 1); s = next; }
  assert.equal(s, 1);
  assert.ok(t > 0.3 && t <= 0.5, `${t} s`);
});
