// v2.0.1: the story run that waits on the device. Closing the app must never retry a fight or pay twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RUN_SAVE_KEY, saveRoom, saveHit, savePaid, letGo, endSavedRun, dropSavedRun, waitingRun, validRun, statsOf, countersOf } from '../src/saved-run.js';
import { baseStats, byId, takeUpgrade, UPGRADES } from '../src/upgrades.js';
import { newCounters } from '../src/runlog.js';
import { newNoise } from '../src/noise.js';
import { Rng } from '../src/util.js';
import { bankStep, normalizeProgress } from '../src/meta.js';
import { WINGS } from '../src/story.js';

const store = new Map();
let blocked = false;
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { if (blocked) throw new Error('blocked'); store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };

const room = (over = {}) => ({ wing: 2, room: 4, seed: 12345, rng: 999, noise: newNoise(), counters: newCounters(), stats: baseStats(),
  player: { hp: 4, revives: 1, throws: 7 },
  game: { who: 'courier', score: 100, kills: 9, bestCombo: 3, playTime: 60, owned: {}, picks: [], renews: 0, banishes: 1, banished: new Set(['x']), cards: 3, flags: {}, kit: '',
    fines: 40, paid: 30, fineRate: 1, door: null, doorLog: [], prevEvent: null, eventLog: [], pageFound: null }, ...over });
const fresh = () => { store.clear(); blocked = false; saveRoom(room()); };

test('a room is saved, and comes back as it was', () => {
  fresh();
  const r = waitingRun();
  assert.deepEqual([r.wing, r.room, r.seed, r.rng, r.hp, r.revives, r.throws], [2, 4, 12345, 999, 4, 1, 7]);
  assert.deepEqual(r.banished, ['x']);
  assert.ok(countersOf(r).flight instanceof Uint32Array);
});

test('closing after a hit keeps the hit; a heal in the fight is not kept', () => {
  fresh();
  saveHit(2, 1);
  saveHit(3, 1);   // healed to 4, hit again: the save stays at the worst
  assert.equal(waitingRun().hp, 2);
});

test('after a revive the revive stays used, with the hearts it gave', () => {
  fresh();
  saveHit(1, 1);
  saveHit(2, 0, true);
  assert.deepEqual([waitingRun().hp, waitingRun().revives], [2, 0]);
});

test('death, a cleared chapter and quitting leave nothing to go back to', () => {
  fresh(); endSavedRun();
  assert.equal(waitingRun(), null);
  saveHit(5, 5);   // a late hit writes nothing
  assert.equal(store.has(RUN_SAVE_KEY), false);
});

test('an endless or tester shift leaves the waiting run alone, whatever happens in it', () => {
  fresh(); letGo();
  saveHit(1, 0); savePaid(999); endSavedRun();
  assert.deepEqual([waitingRun().hp, waitingRun().game.paid], [4, 30]);
  dropSavedRun();
  assert.equal(waitingRun(), null);
});

test('fines are never paid twice: a replayed room pays only above what was banked', () => {
  fresh();
  const clean = normalizeProgress({}), run = { fines: 60, fineMult: 1, mode: 'story', wing: 2, room: 4 };
  const first = bankStep(clean, run, 30);   // banked in the room, then the app closed
  savePaid(first.paid);
  const back = waitingRun().game;
  assert.equal(back.paid, 60);
  assert.equal(bankStep(first.progress, { ...run, fines: back.fines }, back.paid).progress.fines, first.progress.fines);
  assert.equal(bankStep(first.progress, { ...run, fines: 75 }, back.paid).progress.fines, first.progress.fines + 15);
});

test('a broken, older or unknown save is dropped, and nothing else is touched', () => {
  fresh();
  const good = JSON.parse(store.get(RUN_SAVE_KEY));
  const bad = ['{', 'null', '[]', '{"v":0}', ...[{ v: 2 }, { wing: WINGS.length + 1 }, { wing: 0 }, { room: 99 }, { hp: 0 }, { stats: {} }, { game: { ...good.game, owned: { nosuchperk: 1 } } }, { game: { ...good.game, fines: -1 } }].map((o) => JSON.stringify({ ...good, ...o }))];
  for (const raw of bad) {
    store.set(RUN_SAVE_KEY, raw); store.set('overdue.progress.v1', 'keep');
    assert.equal(waitingRun(), null, raw.slice(0, 80));
    assert.equal(store.has(RUN_SAVE_KEY), false);
    assert.equal(store.get('overdue.progress.v1'), 'keep');
  }
  assert.equal(validRun(good, { open: () => false }), false);
  assert.equal(validRun(good, { knownWho: () => false }), false);
});

test('blocked storage never breaks play', () => {
  fresh(); blocked = true;
  assert.doesNotThrow(() => { saveRoom(room()); saveHit(1, 0); savePaid(5); endSavedRun(); });
});

test('every perk at its top level survives the trip through JSON', () => {
  for (const u of UPGRADES) {
    const stats = baseStats(), owned = {};
    for (let i = 0; i < 3; i++) takeUpgrade(byId(u.id), owned, stats, { hp: 5, dashStock: 1 });
    store.clear(); blocked = false;
    saveRoom(room({ stats, game: { ...room().game, owned } }));
    const r = waitingRun();
    assert.ok(r, u.id);
    assert.deepEqual(statsOf(r), stats, u.id);
  }
});

test('a saved random stream carries on where it stopped', () => {
  const a = new Rng(42);
  a.float(); a.float();
  const b = new Rng(a.state);
  assert.deepEqual([b.float(), b.float()], [a.float(), a.float()]);
});

test('the save is a copy: what a fight changes afterwards is not written with a later hit or bank', () => {
  const s = room();
  store.clear(); saveRoom(s);
  s.noise.n = 0.5; s.game.owned.popup = 3;
  saveHit(1, 0);
  savePaid(9);
  const stored = JSON.parse(store.get(RUN_SAVE_KEY));
  assert.notEqual(stored.noise.n, 0.5);
  assert.notEqual(stored.game.owned.popup, 3);
});

test('a run that waited since before 2.3.0: its unpaid noise bonus is owed once, and only what still exists comes back', async () => {
  const { noiseOf, owedOf } = await import('../src/saved-run.js');
  const old = { noise: { n: 0.4, pot: 36.6, banked: 12, lost: 3, shushes: 5, peak: 0.9, roomFines: 20, roomCost: 14, shares: 1.4, extra: 5, wait: 2, bossCost: 0 } };
  assert.equal(owedOf(old), 37);
  assert.deepEqual(noiseOf(old), { n: 0.4, shushes: 5, peak: 0.9, roomCost: 14, settling: false });
  assert.equal(owedOf({ noise: noiseOf(old) }), 0); assert.equal(owedOf({ noise: { pot: 'x' } }), 0);
});
