import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, SHOW_SOON, PRICES, STEPS, shownRooms, normalizeLibrary, roomOpen, libraryOpen, priceOf, restore, stepsOf, snackOf, chooseSnack } from '../src/library.js';
import { normalizeProgress, runBonuses, recordRun, buy, resetProgress } from '../src/meta.js';
import { bookById } from '../src/books.js';

const done = (...books) => books.flatMap((b) => bookById(b).main);
const save = (fines, ...books) => normalizeProgress({ fines, cleared: done(...books) });

test('an old save gains no field and loses nothing', () => {
  const old = { v: 1, fines: 321, lifetime: 900, unlocked: 3, cleared: [1, 2], best: { 1: 7 }, reno: { spines: 2 } };
  const p = normalizeProgress(old);
  assert.ok(!('library' in p));
  assert.equal(p.fines, 321); assert.deepEqual(p.cleared, [1, 2]); assert.deepEqual(p.reno, { spines: 2 });
  assert.deepEqual(normalizeProgress(p), p);
});

test('broken library values are repaired', () => {
  assert.equal(normalizeLibrary({ library: 'x' }), null);
  assert.equal(normalizeLibrary({ library: [] }), null);
  assert.equal(normalizeLibrary({ library: { cafe: -4, snack: 'tea' } }), null);
  assert.deepEqual(normalizeLibrary({ library: { cafe: 99, map: '2', nope: 3, snack: 'gold' } }), { cafe: 3, map: 2 });
  assert.deepEqual(normalizeLibrary({ library: { cafe: 1, snack: 'toast' } }), { cafe: 1 }, 'a snack not served yet is dropped');
});

test('a room opens with its book and each step costs what the table says', () => {
  assert.equal(libraryOpen(save(0)), false);
  const p = save(9000, 'nightshift');
  assert.equal(libraryOpen(p), true);
  assert.equal(roomOpen(p, 'cafe'), true);
  assert.equal(roomOpen(p, 'map'), false);
  let q = p;
  for (let i = 0; i < STEPS; i++) { assert.equal(priceOf(q, 'cafe'), PRICES.cafe[i]); q = restore(q, 'cafe'); }
  assert.equal(stepsOf(q, 'cafe'), 3);
  assert.equal(q.fines, 9000 - PRICES.cafe.reduce((a, b) => a + b));
  assert.equal(priceOf(q, 'cafe'), null);
  assert.equal(restore(q, 'cafe'), q);
  assert.equal(restore(q, 'map'), q, 'closed room');
  assert.equal(restore(save(1, 'nightshift'), 'cafe').fines, 1, 'too poor');
});

test('the restored library survives a save and load, other purchases and a run', () => {
  const p = restore(save(5000, 'nightshift'), 'cafe');
  assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(p))).library, p.library);
  assert.deepEqual(buy(p, 'spines').library, p.library);
  assert.deepEqual(recordRun(p, { fines: 10, mode: 'endless' }).progress.library, p.library);
  assert.ok(!('library' in resetProgress(p)));
});

test('one snack, story runs only, never a combat bonus', () => {
  let p = save(99999, 'nightshift');
  p = restore(p, 'cafe');
  assert.equal(snackOf(p).id, 'tea');
  assert.equal(chooseSnack(p, 'toast'), p);
  p = restore(restore(p, 'cafe'), 'cafe');
  const base = runBonuses(p);
  for (const [id, key] of [['tea', 'renews'], ['biscuit', 'banishes'], ['toast', 'fineMult']]) {
    const q = chooseSnack(p, id);
    assert.deepEqual(runBonuses(q, 'endless'), base);
    const b = runBonuses(q, 'story');
    assert.deepEqual(Object.keys(b).filter((k) => b[k] !== base[k]), [key]);
  }
  assert.equal(recordRun(chooseSnack(p, 'toast'), { fines: 100, mode: 'story', wing: 1, room: 1 }).banked, 110);
});

test('the two rooms still to come are not shown', () => {
  assert.equal(SHOW_SOON, false);
  assert.deepEqual(shownRooms().map((r) => r.id), ['cafe', 'map', 'gallery']);
  assert.equal(shownRooms(true).length, 5);
  assert.equal(ROOMS.every((r) => r.steps.length === STEPS && PRICES[r.id].length === STEPS), true);
});
