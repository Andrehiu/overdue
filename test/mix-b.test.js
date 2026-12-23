// Books 5 to 7 are filled by their own monsters: share of arrivals over rooms 1 to 8 (not the boss room), from the pure room composer.
// Floor rules (vines, gears, ink) and what they add (letters, blotlings) are not arrivals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/story.js';
import { Rng } from '../src/util.js';

const OWN = {
  conservatory: ['snapdragon', 'puff', 'hog', 'mantis'],
  clockwork: ['tick', 'shark', 'crab', 'cuckoo'],
  unwritten: ['typo', 'pen', 'blot', 'draft'],
};
const BOOKS = { conservatory: 29, clockwork: 34, unwritten: 39 };
const MIN = [0.2, 0.35, 0.35, 0.35, 0.3];

export function shares(wing, seeds = 200) {
  const n = {};
  for (let room = 1; room <= 8; room++) for (let seed = 1; seed <= seeds; seed++) {
    for (const s of S.composeRoom(wing, room, new Rng(seed * 131 + room)).spawns) if (s.type !== 'boss') n[s.type] = (n[s.type] || 0) + 1;
  }
  const all = Object.values(n).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / all]));
}

for (const [book, first] of Object.entries(BOOKS)) MIN.forEach((min, i) => {
  const wing = first + i;
  test(`${book} chapter ${i + 1} (wing ${wing}): own monsters at least ${min * 100}%, bunnies at most 30%, any other old monster at most 25%`, () => {
    const s = shares(wing), own = OWN[book].reduce((a, t) => a + (s[t] || 0), 0);
    const got = JSON.stringify(Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Math.round(v * 100)])));
    assert.ok(own >= min, `own ${(own * 100).toFixed(1)}% ${got}`);
    assert.ok((s.bunny || 0) <= 0.3, `bunnies ${got}`);
    for (const [t, v] of Object.entries(s)) if (t !== 'bunny' && !OWN[book].includes(t)) assert.ok(v <= 0.25, `${t} ${got}`);
  });
});
