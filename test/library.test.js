import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, PRICES, STEPS, normalizeLibrary, roomOpen, lockLine, priceOf, restore, stepsOf, snackOf, chooseSnack, mapLine } from '../src/library.js';
import { normalizeProgress, runBonuses, recordRun, buy, resetProgress } from '../src/meta.js';
import { encodeBackup, decodeBackup } from '../src/backup.js';
import { bookById } from '../src/books.js';

const done = (...books) => books.flatMap((b) => bookById(b).main);
const save = (fines, ...books) => normalizeProgress({ fines, cleared: done(...books) });
const sum = (a) => a.reduce((x, y) => x + y, 0);

test('the prices are the owner\'s: 11,600 for the whole library', () => {
  assert.deepEqual(PRICES, { cafe: [750, 1000, 1250], map: [1000, 1300, 1600], gallery: [1250, 1550, 1900] });
  assert.equal(sum(Object.values(PRICES).map(sum)), 11600);
  assert.deepEqual(ROOMS.map((r) => r.id), ['cafe', 'map', 'gallery']);
  assert.ok(ROOMS.every((r) => r.steps.length === STEPS && PRICES[r.id].length === STEPS));
});

test('an old save gains no field and loses nothing', () => {
  const old = { v: 1, fines: 321, lifetime: 900, unlocked: 3, cleared: [1, 2], best: { 1: 7 }, reno: { spines: 2 } };
  const p = normalizeProgress(old);
  assert.ok(!('library' in p));
  assert.equal(p.fines, 321); assert.deepEqual(p.cleared, [1, 2]); assert.deepEqual(p.reno, { spines: 2 });
  assert.deepEqual(normalizeProgress(p), p);
});

test('broken library values are repaired and unknown ids dropped', () => {
  assert.equal(normalizeLibrary({ library: 'x' }), null);
  assert.equal(normalizeLibrary({ library: [] }), null);
  assert.equal(normalizeLibrary({ library: { cafe: -4, snack: 'tea' } }), null);
  assert.deepEqual(normalizeLibrary({ library: { cafe: 99, map: '2', attic: 3, snack: 'gold' } }), { cafe: 3, map: 2 });
  assert.deepEqual(normalizeLibrary({ library: { cafe: 1, snack: 'toast' } }), { cafe: 1 }, 'a snack not served yet is dropped');
});

test('a room opens with its book and each step costs what the table says', () => {
  assert.equal(roomOpen(save(0), 'cafe'), false);
  assert.equal(lockLine('cafe'), `Finish ${bookById('nightshift').name} to start here`);
  const p = save(9000, 'nightshift');
  assert.equal(roomOpen(p, 'cafe'), true);
  assert.equal(roomOpen(p, 'map'), false);
  let q = p;
  for (let i = 0; i < STEPS; i++) { assert.equal(priceOf(q, 'cafe'), PRICES.cafe[i]); q = restore(q, 'cafe'); }
  assert.equal(stepsOf(q, 'cafe'), 3);
  assert.equal(q.fines, 9000 - sum(PRICES.cafe));
  assert.equal(priceOf(q, 'cafe'), null);
  assert.equal(restore(q, 'cafe'), q);
  assert.equal(restore(q, 'map'), q, 'shut room');
  assert.equal(restore(save(1, 'nightshift'), 'cafe').fines, 1, 'too poor');
});

test('the library survives a save and load, a backup code, other purchases and a shift; Reset progress clears it', () => {
  const p = restore(save(5000, 'nightshift'), 'cafe');
  assert.deepEqual(normalizeProgress(JSON.parse(JSON.stringify(p))).library, p.library);
  const back = decodeBackup(encodeBackup({ 'overdue.progress.v1': JSON.stringify(p) }));
  assert.deepEqual(normalizeProgress(JSON.parse(back.keys['overdue.progress.v1'])).library, p.library);
  assert.deepEqual(buy(p, 'spines').library, p.library);
  assert.deepEqual(recordRun(p, { fines: 10, mode: 'endless' }).progress.library, p.library);
  assert.ok(!('library' in resetProgress(p)));
});

test('one snack, story shifts only, never a combat bonus', () => {
  let p = restore(save(99999, 'nightshift'), 'cafe');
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

test('the Map Room tells more with each step', () => {
  const two = ['Rare Books', 'Break Room'];
  assert.equal(mapLine(0, two, 'the boss'), '');
  assert.equal(mapLine(2, [], 'the boss'), '');
  assert.match(mapLine(1, two, 'the boss'), /Rare Books$/);
  assert.match(mapLine(2, two, 'the boss'), /Rare Books or Break Room$/);
  assert.match(mapLine(3, two, 'the boss'), /Rare Books or Break Room · then the boss$/);
});
