// The Quiet One against simulated players on real story rooms, part 2 of 2: the loud ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tableOf } from './quiet-one-sim.mjs';

test('loud players over 100 rooms each are found, and the warning is enough to get out', (t) => {
  const by = tableOf(t, ['loud', 'loud, stands still', 'loud, dodges']);
  assert.ok(by.loud['rooms found %'] >= 75, `a loud room is found (${by.loud['rooms found %']}%)`);
  assert.ok(by.loud['hits/min'] >= 0.8 && by.loud['hits/min'] <= 1.5, `walking alone must not beat it (${by.loud['hits/min']}/min)`);
  assert.ok(by['loud, dodges']['hits/min'] <= 0.1, `loud, dodges: the warning is enough (${by['loud, dodges']['hits/min']}/min)`);
});
