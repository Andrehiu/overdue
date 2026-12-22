// Simulated players against each Clockwork monster. npm test runs a short sample; CLOCK_SIM=100 runs the full table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOISE } from '../src/noise.js';
import { ROOMS, SECONDS, SIM_TIERS, NOISES, fight } from './clockwork-sim.mjs';

test(`monsters: hits per minute, answering the warnings or ignoring them (${ROOMS} rooms per cell)`, (t) => {
  const table = [];
  for (const kind of ['tick', 'shark', 'crab', 'cuckoo', 'grandfather']) {
    for (const tier of SIM_TIERS) {
      const noise = NOISES[tier];
      const row = { monster: kind, tier: NOISE.tiers[tier].id };
      for (const [label, on, react] of [['still: answers', false, 0.25], ['gears: answers', true, 0.25], ['still: ignores', false, null], ['gears: ignores', true, null]]) {
        let hits = 0;
        for (let seed = 1; seed <= ROOMS; seed++) hits += fight(kind, seed, on, noise, react);
        row[label] = +(hits / ((ROOMS * SECONDS) / 60)).toFixed(2);
      }
      t.diagnostic(JSON.stringify(row)); table.push(row);
    }
  }
  for (const r of table) assert.ok(r['gears: answers'] <= Math.max(1.5, r['gears: ignores'] * 0.6), `${r.monster} ${r.tier}: answering must help (${r['gears: answers']} vs ${r['gears: ignores']})`);
});
