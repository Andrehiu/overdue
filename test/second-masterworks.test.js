// The twelve second Masterworks (2.3): the cards, the choice and the rules' maths (src/second-masterworks.js).
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { UPGRADES, baseStats, byId, goalLine, masterworkFor, takeUpgrade } from '../src/upgrades.js';
import { SECONDS, TUNE, addSpot, age, charge, chooseSeconds, isSure, secondFor, steerTo, turnBack, volumeShare } from '../src/second-masterworks.js';
import { trilogyShare } from '../src/falloff.js';
afterEach(() => chooseSeconds());
const perks = UPGRADES.filter((u) => u.kind === 'perk'), full = (perk) => { const owned = {}, stats = baseStats(), got = []; for (let i = 0; i < 3; i++) got.push(takeUpgrade(byId(perk), owned, stats, { hp: 5 })); return { owned, stats, m: got.pop() }; };

test('every perk has exactly one, with its own id, and it is never dealt as a card', () => {
  assert.deepEqual(SECONDS.map((u) => u.requires[0]).sort(), perks.map((u) => u.id).sort());
  assert.equal(new Set([...SECONDS, ...UPGRADES].map((u) => u.id)).size, SECONDS.length + UPGRADES.length);
  for (const u of SECONDS) { assert.equal(byId(u.id), u); assert.ok(!UPGRADES.includes(u)); assert.equal(u.kind, 'master'); }
});
test('plain words: a short gain, no units', () => {
  for (const u of SECONDS) { assert.ok(u.fx.length <= 36, u.fx); assert.ok(u.desc.length <= 90, u.desc); assert.doesNotMatch(`${u.fx} ${u.desc}`, /\bpx\b|rad|\/s\b|hitbox|radius/i); }
});
test('off by default: the first Masterwork, and no new field in the stats', () => {
  for (const p of perks) { const { stats, m, owned } = full(p.id); assert.ok(m.id.startsWith('m_')); assert.equal(owned[m.id], 1); assert.deepEqual(Object.keys(stats).sort(), Object.keys(baseStats()).sort()); }
});
test('chosen: 3/3 brings the second one instead, only for that perk; the card says so', () => {
  chooseSeconds(['trilogy', 'nonsense']);
  const { stats, m, owned } = full('trilogy'); assert.equal(m.id, 's_volume'); assert.equal(owned.m_saga, undefined); assert.equal(stats.volume, true); assert.equal(stats.sagaEvery, 0); assert.equal(stats.second, true);
  assert.equal(masterworkFor('dewey').id, 'm_congress'); assert.match(goalLine(byId('trilogy'), { trilogy: 2 }).text, /Omnibus/);
  chooseSeconds(); assert.equal(masterworkFor('trilogy').id, 'm_saga');
});
test('steering turns at most as far as allowed and keeps the speed', () => {
  const b = steerTo({ vx: 100, vy: 0 }, 0, 1, 0.5, 200); assert.ok(Math.abs(Math.atan2(b.vy, b.vx) - 0.5) < 1e-9); assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - 200) < 1e-9);
  steerTo(b, -1, 0.1, 9, 200); assert.ok(b.vx < -190);
});
test('the volume carries every book of the throw', () => {
  const one = volumeShare(1, trilogyShare, 0), all = volumeShare(4, trilogyShare, 2); assert.ok(Math.abs(all - one - (3 * trilogyShare(1) + 2) * TUNE.volume.mult) < 1e-9);
});
test('spots: a near one is renewed in place, a full list loses its oldest, old ones go', () => {
  const l = []; addSpot(l, { x: 0, y: 0, life: 1 }, 10, 2); addSpot(l, { x: 5, y: 0, life: 3 }, 10, 2); assert.deepEqual(l, [{ x: 0, y: 0, life: 3 }]);
  addSpot(l, { x: 50, y: 0, life: 1 }, 10, 2); addSpot(l, { x: 90, y: 0, life: 9 }, 10, 2); assert.deepEqual(l.map((q) => q.x), [50, 90]); age(l, 1.1); assert.deepEqual(l.map((q) => q.x), [90]);
});
test('the bolt lands on the last zap with all the charge, then starts again', () => {
  const c = { n: 0, sum: 0 }; for (let i = 1; i < TUNE.bolt.zaps; i++) assert.equal(charge(c, 2), 0);
  assert.ok(Math.abs(charge(c, 2) - TUNE.bolt.zaps * 2 * TUNE.bolt.mult) < 1e-9); assert.deepEqual(c, { n: 0, sum: 0 });
});
test('every fifth throw is sure; without the Masterwork none is', () => { assert.deepEqual([1, 2, 3, 4, 5, 6, 10].filter((n) => isSure(5, n)), [5, 10]); assert.equal(isSure(undefined, 5), false); });
test('turned around: never a boss, never again at once', () => {
  const e = { type: 'bunny' }; assert.equal(turnBack(e, 10), true); assert.equal(e.turnT, TUNE.turn.secs); assert.equal(turnBack(e, 10 + TUNE.turn.again - 0.1), false); assert.equal(turnBack(e, 10 + TUNE.turn.again), true); assert.equal(turnBack({ type: 'boss' }, 10), false);
});
