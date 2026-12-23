import test from 'node:test';
import assert from 'node:assert/strict';
import { bankStep, recordRun, normalizeProgress } from '../src/meta.js';
import { Rng } from '../src/util.js';
import { roomsIn, WINGS } from '../src/story.js';

/** One random run and the save it starts from. fineMult is 1 to 2 (Fine Collector 0 to 5). */
function randomRun(rng) {
  const wing = 1 + Math.floor(rng.next() * WINGS.length), story = rng.chance(0.8);
  const save = normalizeProgress({ fines: Math.floor(rng.next() * 900), lifetime: 1000, reno: { collector: Math.floor(rng.next() * 6) }, cleared: rng.chance(0.3) ? [wing] : [] });
  const mode = rng.chance(0.15) ? 'tester' : story ? 'story' : 'endless';
  const rooms = 1 + Math.floor(rng.next() * (story ? roomsIn(wing) : 30));
  let fines = 0;
  const steps = [];
  for (let room = 1; room <= rooms; room++) {
    fines += Math.floor(rng.next() * 23);
    const step = { fines, mode, wing, room, cleared: false };
    steps.push(step);
    while (rng.chance(0.25)) steps.push(step);   // the page hidden and shown again, nothing new earned
  }
  const last = { fines: fines + Math.floor(rng.next() * 5), mode, wing, room: rooms, cleared: story && rooms === roomsIn(wing) };
  return { save, steps: [...steps, last], last };
}

test('banked in steps equals banked at once, for 200 random runs', () => {
  const rng = new Rng(7);
  let clears = 0;
  for (let n = 0; n < 200; n++) {
    const { save, steps, last } = randomRun(rng);
    let p = save, paid = 0, res;
    for (const run of steps) { res = bankStep(p, run, paid); p = normalizeProgress(res.progress); paid = res.paid; }
    const once = recordRun(save, last);
    assert.deepEqual(p, normalizeProgress(once.progress), `run ${n}`);
    assert.equal(res.banked, once.banked, `run ${n}: the end screen shows the whole run`);
    assert.equal(res.firstClear, once.firstClear, `run ${n}`);
    if (once.firstClear) clears++;
  }
  assert.ok(clears > 10, 'first clears were covered');
});

test('a step never lowers the saved fines, even if the save was spent in another tab', () => {
  const run = { fines: 40, mode: 'story', wing: 1, room: 3, cleared: false };
  const first = bankStep(normalizeProgress({ fines: 100 }), run);
  const spent = { ...first.progress, fines: 5 };
  assert.equal(bankStep(spent, run, first.paid).progress.fines, 5);
  assert.equal(bankStep(spent, { ...run, fines: 50 }, first.paid).progress.fines, 15);
});
