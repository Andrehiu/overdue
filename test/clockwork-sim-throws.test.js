// Simulated auto-throws on turning gears. npm test runs a short sample; CLOCK_SIM=100 runs the full table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOISE } from '../src/noise.js';
import { ROOMS, SIM_TIERS, NOISES, throwing } from './clockwork-sim.mjs';

test(`auto-throws: hit rate on gears within 5 points of a still floor (${ROOMS} rooms per tier)`, (t) => {
  for (const tier of SIM_TIERS) {
    const noise = NOISES[tier];
    const sum = { off: [0, 0], on: [0, 0], 'on, no helper': [0, 0] };
    for (let seed = 1; seed <= Math.max(ROOMS, 24); seed++) {
      for (const [k, on, aim] of [['off', false, 'straight'], ['on', true, 'helper'], ['on, no helper', true, 'straight']]) {
        const r = throwing(seed, on, noise, aim); sum[k][0] += r.hits; sum[k][1] += r.thrown;
      }
    }
    const rate = Object.fromEntries(Object.entries(sum).map(([k, [h, n]]) => [k, +((100 * h) / n).toFixed(1)]));
    t.diagnostic(`${NOISE.tiers[tier].id}: hit % ${JSON.stringify(rate)} (${sum.on[1]} throws)`);
    assert.ok(rate.on >= rate.off - 5, `${NOISE.tiers[tier].id}: ${rate.on} vs ${rate.off}`);
  }
});
