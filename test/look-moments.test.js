import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newMoments, reached, roomStart, skip, killed, cleared, rate, cardLook, MOMENT_LIFE, SLOW_LIFE, SLOW_RATE, WARM_LIFE } from '../src/look-moments.js';

test('costume moment: only when a room starts after 3/3, holds the fight for its length, once', () => {
  const m = newMoments();
  roomStart(m); assert.equal(rate(m, 0.1), 1);
  reached(m, 'ink'); assert.equal(rate(m, 0.1), 1, 'not in the middle of a room');
  roomStart(m); assert.equal(m.costume.build, 'ink');
  let held = 0; while (rate(m, 0.1) === 0) held++;
  assert.ok(Math.abs(held * 0.1 - MOMENT_LIFE) < 0.11, `held ${held * 0.1} s`);
  roomStart(m); assert.equal(m.costume, null);
});

test('costume moment: a tap skips it', () => {
  const m = newMoments(); reached(m, 'zap'); roomStart(m); skip(m);
  assert.equal(rate(m, 0.016), 1);
});

test('slow last hit: only for a killing blow just before the room clears, about half a second, never with reduced motion', () => {
  const e = { x: 1, y: 2, r: 9 }, m = newMoments();
  assert.equal(cleared(m, 5, true), null, 'a room with no kill (survive rooms)');
  killed(m, e, 4); assert.equal(cleared(m, 5, true), null, 'the last kill was earlier');
  killed(m, e, 5); assert.equal(cleared(m, 5, false), null); assert.equal(rate(m, 0.016), 1);
  killed(m, e, 4.9); assert.deepEqual(cleared(m, 5, true), { x: 1, y: 2, r: 9, time: 4.9 });
  assert.equal(cleared(m, 5, true), null, 'once');
  let n = 0; while (rate(m, 0.05) === SLOW_RATE) n++;
  assert.ok(Math.abs(n * 0.05 - SLOW_LIFE) < 0.06, `${n * 0.05} s`);
  killed(m, e, 6); cleared(m, 6, true); roomStart(m); assert.equal(rate(m, 0.016), 1, 'a new room starts at full speed');
});

test('card loops: all 12 looks, at the level the card would bring', () => {
  const perks = ['leakypen', 'static', 'footnotes', 'bookmark', 'spinebreaker', 'plottwist', 'dewey', 'trilogy', 'audiobook', 'popup', 'librarycat', 'lastchapter'];
  assert.equal(new Set(perks.map((id) => cardLook(id).build)).size, 12);
  for (const id of perks) assert.deepEqual([0, 1, 2].map((n) => cardLook(id, { [id]: n }).level), [1, 2, 3], id);
  assert.equal(cardLook('m_indelible', {}).level, 3);
  assert.equal(cardLook('quickhands', {}), null);
  for (const id of ['cyoa', 'conductive', 'irony']) assert.deepEqual(cardLook(id, { static: 3, leakypen: 1 }), { build: id, level: 2 }, 'a combo card shows the combined book and its hit');
});

test('story last hit: warm, at most 0.6 s, time comes back smoothly, never on top of a boss\'s own slow fall, none with reduced motion', () => {
  const e = { x: 1, y: 2, r: 9 }, m = newMoments();
  killed(m, e, 5); assert.equal(cleared(m, 5, false, true), null); assert.equal(m.warm, null);
  killed(m, e, 5); assert.ok(cleared(m, 5, true, true)); assert.equal(m.slow, 0, 'one slow moment, not two');
  let t = 0, was = 0; while (m.warm) { const r = rate(m, 0.02); assert.ok(r >= was && r <= 1); was = r; t += 0.02; } assert.ok(t <= WARM_LIFE + 0.021, `${t}`); assert.equal(rate(m, 0.02), 1);
  killed(m, e, 6); cleared(m, 6, true, true, true); assert.equal(rate(m, 0.02), 1, 'already slow: only the picture'); assert.ok(m.warm);
  roomStart(m); assert.equal(m.warm, null);
});
