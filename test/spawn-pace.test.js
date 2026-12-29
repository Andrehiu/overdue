// Faster story rooms (2.2.1): closer spawn groups (STORY_PACE in src/story.js) and the catch-up when a room is nearly empty (src/spawn-pace.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/story.js';
import { composeWave } from '../src/waves.js';
import { CATCH_UP, catchUp, facing } from '../src/spawn-pace.js';
import { Rng } from '../src/util.js';

const q = (...ts) => ts.map((t) => ({ type: 'bunny', t })), few = CATCH_UP.few;

test('catch-up: with few monsters left the next group is due now, not before 0.8 s, never with an empty queue', () => {
  assert.equal(catchUp(q(9, 9.2, 12), 5, few), 4); assert.equal(catchUp(q(9), 5, 0), 4);
  assert.equal(catchUp(q(9), 5, few + 1), 0, 'enough to do'); assert.equal(catchUp([], 5, 0), 0);
  assert.equal(catchUp(q(9), CATCH_UP.from - 0.01, 0), 0, 'too early in the room'); assert.ok(catchUp(q(9), CATCH_UP.from, 0) > 0);
  assert.equal(catchUp(q(4), 5, 0), 0, 'already due (held back by a crowd cap): never pushed later');
  assert.equal(catchUp(q(5.2, 9), 5, 0), 0, 'the rest of a group keeps its place');
});

test('a worm counts once, its body and a boss never; announced monsters count', () => {
  const head = { type: 'worm', leader: null }, body = { type: 'worm', leader: head }, tail = { type: 'worm', leader: body };
  assert.equal(facing([head, body, tail, { type: 'boss' }, { type: 'bunny' }, { type: 'bunny', dead: true }], [{ type: 'worm' }, { type: 'boss' }, { type: 'golem' }]), 4);
  head.dead = true; assert.equal(facing([body, tail], []), 1, 'the head has gone: the rest crawls on as one');
});

/** The queue as updateSpawning() works it, for a player who kills one monster every `every` seconds. Returns when each entry came. */
function play(queue, every, extra = null) {
  const list = queue.map((s) => ({ ...s })), alive = [], came = []; let kill = 0;
  for (let i = 0, dt = 1 / 120; list.length && i < 120 * 200; i++) {
    const now = i * dt; if (extra && now >= extra.at) { list.push(...extra.add.map((d) => ({ type: 'patron', t: now + d }))); list.sort((a, b) => a.t - b.t); extra = null; }
    const by = catchUp(list, now, facing(alive, [])); if (by) for (const s of list) s.t -= by;
    while (list.length && list[0].t <= now) { const s = list.shift(); alive.push(s); came.push({ type: s.type, id: s.id, at: now }); }
    kill += dt; if (kill >= every) { kill = 0; alive.shift(); }
  }
  return came;
}
test('groups keep their inner spacing and their order; noise extras join in and are never lost', () => {
  const groups = [0.8, 6, 12, 18, 24].flatMap((t, g) => [0, 0.2, 0.4, 0.6].map((d, i) => ({ type: 'bunny', t: +(t + d).toFixed(3), id: g * 4 + i })));
  const came = play(groups, 0.5);
  assert.deepEqual(came.map((c) => c.id), groups.map((s) => s.id));
  for (let i = 1; i < came.length; i++) if (i % 4) assert.ok(Math.abs(came[i].at - came[i - 1].at - 0.2) < 0.02, `inside a group: ${(came[i].at - came[i - 1].at).toFixed(3)}`);
  assert.ok(came.at(-1).at < 14, `a quick player is done sooner: ${came.at(-1).at.toFixed(1)} s, not 24.6`);
  assert.ok(Math.abs(play(groups, 1e9).at(-1).at - 24.6) < 0.02, 'nobody dies: the planned times');
  const noisy = play(groups, 0.5, { at: 3, add: [0.3, 0.5] }); assert.equal(noisy.length, groups.length + 2); assert.deepEqual(noisy.filter((c) => c.type === 'bunny').map((c) => c.id), groups.map((s) => s.id));
});

test('STORY_PACE: ordinary story rooms bring the same monsters, closer together; Survive and special rooms are as they were', () => {
  let normal = 0, own = 0;
  for (let w = 1; w <= S.WINGS.length; w++) for (let r = 1; r <= S.roomsIn(w); r++) {
    const d = S.difficulty(w, r), make = (gapMult) => S.composeRoom(w, r, new Rng(w * 100 + r), { ...d, gapMult }).spawns;
    const now = make(d.gapMult), old = make(d.gapMult / (S.ownPace(w, r) ? S.STORY_PACE : 1)), end = (l) => Math.max(...l.map((s) => s.t)), kinds = (l) => l.map((s) => `${s.type}${s.elite || ''}${s.edition || ''}`).sort();
    assert.deepEqual(kinds(now), kinds(old), `wing ${w} room ${r}`);
    if (S.ownPace(w, r)) { normal++; assert.ok(end(now) <= end(old)); if (end(old) > 5) assert.ok(end(now) < end(old) * 0.85, `wing ${w} room ${r}: ${end(old)} -> ${end(now)}`); }
    else { own++; assert.ok(S.roomGoal(w, r) === 'survive' || S.specialRoom(w) === r); }
  }
  assert.ok(normal > 200 && own > 14, `${normal} ordinary, ${own} with their own timeline`);
  assert.deepEqual(composeWave(8, new Rng(3)), composeWave(8, new Rng(3), { gapMult: 1 }), 'endless composes without it');
});
