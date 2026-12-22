// The Quiet One against simulated players on real story rooms, part 1 of 2: the quiet and the careless ones.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sim, tableOf } from './quiet-one-sim.mjs';

test('quiet play is not found in 60 s on 20 real rooms; quiet and careless players over 100 rooms each', (t) => {
  const by = tableOf(t, ['quiet', 'careless', 'careless, dodges']);
  const q20 = sim('quiet', 20);
  t.diagnostic(`quiet, 20 seeds: ${JSON.stringify(q20)}`);
  assert.equal(q20['rooms found %'], 0); assert.equal(q20['hits/min'], 0);
  assert.ok(by['careless, dodges']['hits/min'] <= 0.1, `careless, dodges: the warning is enough (${by['careless, dodges']['hits/min']}/min)`);
});
