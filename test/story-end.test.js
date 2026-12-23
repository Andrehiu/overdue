// The last scene must end whatever is still on its way when The Ghostwriter falls (src/story-end.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepStoryEnd } from '../src/story-end.js';
const STEP = 1 / 120, DUR = 5.8;
/** Plays the scene; `late(t, room)` puts something in the room before a step. Returns the seconds until it is over with nothing left. */
function play(late, step = STEP) {
  const end = { t: 0, done: false }, room = { lists: [[], [], [], [], []], event: null }; let t = 0;
  for (; t < 30; t += step) { late(t, room); if (stepStoryEnd(end, step, DUR, room) && room.lists.every((l) => !l.length) && (!room.event || room.event.done)) break; }
  return t;
}
test('the scene lasts its time and no longer, whatever arrives and whenever', () => {
  const orders = { nothing: () => {}, 'a blot that splits later': (t, r) => { if (t > 0.3 && t < 0.32) r.lists[0].push('blotling'); }, 'a monster every step': (t, r) => r.lists.forEach((l) => l.push('x')),
    'one on the very last step': (t, r) => { if (t > DUR - 0.02) r.lists[1].push('blotling'); }, 'a thief': (t, r) => { r.event ||= { kind: 'thief', done: false }; } };
  for (const [name, late] of Object.entries(orders)) for (const step of [STEP, 1 / 30, 0.1]) { const t = play(late, step); assert.ok(t > DUR - 0.2 && t < DUR + 0.2, `${name} at ${step}: ${t}`); }
});
test('a tap ends it early and a broken clock still ends it', () => {
  const end = { t: 1, done: true }; assert.equal(stepStoryEnd(end, STEP, DUR, { lists: [] }), true);
  assert.equal(stepStoryEnd({ t: NaN, done: false }, STEP, DUR, { lists: [] }), true);
  const still = { t: 1, done: false }; stepStoryEnd(still, NaN, DUR, { lists: [] }); assert.equal(still.t, 1);
});
