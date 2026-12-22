// Noise (v1.32.0): pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOISE, newNoise, tierOf, startRoom, onKill, onHit, fade, bank, forfeit, reinforce, shhhNeed, shhhPower, speedMult } from '../src/noise.js';
import { baseStats } from '../src/upgrades.js';
import { applyKits } from '../src/kits.js';
import { byId } from '../src/upgrades.js';
import { composeRoom, composeExtra, difficulty } from '../src/story.js';
import { composeWave } from '../src/waves.js';
import { buildRecord, encodeStats, decodeStats } from '../src/runlog.js';
import { Rng } from '../src/util.js';
import { isEnemyHue } from '../src/palette.js';

const at = (n, extra = {}) => ({ ...newNoise(), n, ...extra });

test('tier edges: 0.30 Murmur, 0.60 Rowdy, 0.88 Riot', () => {
  for (const [n, id] of [[0, 'quiet'], [0.299, 'quiet'], [0.3, 'murmur'], [0.599, 'murmur'], [0.6, 'rowdy'], [0.879, 'rowdy'], [0.88, 'riot'], [1, 'riot']]) assert.equal(tierOf(n).id, id, `${n}`);
  assert.deepEqual(NOISE.tiers.map((t) => t.bonus), [0, 0.5, 1, 2]);
  assert.ok(!NOISE.tiers.some((t) => t.color !== '#ffffff' && isEnemyHue(t.color)), 'no red or pink on the meter');
});

test('a kill adds its share of the room fines times the tier bonus, and makes noise (bigger is louder)', () => {
  for (const [n, bonus] of [[0, 0], [0.3, 0.5], [0.6, 1], [0.9, 2]]) {
    const s = at(n); startRoom(s, 40, 20);
    assert.equal(onKill(s, 5), 40 * (5 / 20) * bonus);
    assert.equal(s.pot, 10 * bonus);
  }
  const a = at(0), b = at(0), c = at(0); for (const s of [a, b, c]) startRoom(s, 40, 20);
  onKill(a, 1); onKill(b, 5); onKill(c, 5, { elite: true });
  assert.ok(b.n > a.n && c.n > b.n);
  assert.ok(Math.abs(b.n - NOISE.perRoom * 5 / 20) < 1e-9);
  assert.equal(onKill(a, 0), 0, 'coins and split copies are free');
  const loud = at(0.99); startRoom(loud, 40, 4); onKill(loud, 4); assert.equal(loud.n, 1, 'noise stops at 1');
});

test('a room never pays more than its own enemies plus the reinforcement cap, however many are summoned', () => {
  const s = at(1); startRoom(s, 100, 10);
  for (let i = 0; i < 100; i++) onKill(s, 1);
  assert.ok(Math.abs(s.pot - 100 * (1 + NOISE.extra) * 2) < 1e-9, `${s.pot}`);
});

test('a hit cuts the noise and drops half the pot; death or quitting loses the rest; a clear or SHHH! banks whole coins', () => {
  const s = at(0.9, { pot: 30 });
  assert.equal(onHit(s), 15); assert.equal(s.pot, 15); assert.equal(s.lost, 15); assert.ok(Math.abs(s.n - 0.54) < 1e-9);
  assert.equal(bank(s), 15); assert.deepEqual([s.pot, s.banked], [0, 15]);
  const d = at(0.9, { pot: 21 }); forfeit(d); assert.deepEqual([d.pot, d.lost, d.banked], [0, 21, 0]);
});

test('noise fades slowly and carries through doors with the pot', () => {
  const s = at(0.5, { pot: 7 });
  fade(s, 1); assert.ok(Math.abs(s.n - (0.5 - NOISE.fade)) < 1e-9);
  const before = [s.n, s.pot]; startRoom(s, 50, 30); assert.deepEqual([s.n, s.pot], before);
  fade(s, 1000); assert.equal(s.n, 0);
});

test('reinforcements: none when Quiet, faster when louder, capped at +40% of the room', () => {
  const quiet = at(0.29); startRoom(quiet, 10, 50);
  for (let i = 0; i < 600; i++) assert.equal(reinforce(quiet, 0.1), 0);
  const count = (n) => { const s = at(n); startRoom(s, 10, 50); let groups = 0, cost = 0, first = 0; for (let i = 1; i <= 2000; i++) { const c = reinforce(s, 0.1); if (c) { groups++; cost += c; first ||= i; } } return { cost, first }; };
  const m = count(0.3), r = count(0.6), x = count(0.9);
  assert.ok(m.first > r.first && r.first > x.first, 'louder rooms send help sooner');
  for (const v of [m, r, x]) assert.ok(v.cost <= 50 * NOISE.extra + 1e-9 && v.cost > 50 * NOISE.extra - 1.5, `${v.cost}`);
  const shut = at(1); startRoom(shut, 10, 50); assert.equal(reinforce(shut, 100, false), 0, 'Survive room ending / dead boss');
});

test('enemies only ever speed up with noise', () => {
  assert.equal(speedMult(0), 1); assert.equal(speedMult(0.3), 1); assert.ok(speedMult(0.6) > 1); assert.equal(speedMult(0.88), 1 + NOISE.speed); assert.equal(speedMult(1), 1 + NOISE.speed);
});

test('SHHH! needs 12% noise, more with Returns Cart, less with Loud Reader, and grows from the old SHHH!', () => {
  const base = baseStats(), cart = applyKits(baseStats(), ['cart'], 'story'), loud = baseStats(); byId('loudreader').apply(loud);
  assert.ok(Math.abs(shhhNeed(base.shhhCd) - 0.12) < 1e-9);
  assert.ok(Math.abs(shhhNeed(cart.shhhCd) - 0.156) < 1e-9);
  assert.ok(Math.abs(shhhNeed(loud.shhhCd) - 0.04) < 1e-9);
  assert.deepEqual(shhhPower(0.12, 0.12), { reach: 1, stun: 1, dmg: 1, riot: false });
  const big = shhhPower(0.9, 0.12);
  assert.ok(big.reach > 1.5 && big.stun > 1.5 && big.dmg >= 7 && big.riot);
});

test('endless keeps its 8 s SHHH! and its waves; reinforcements use their own rng', () => {
  assert.equal(baseStats().shhhCd, 8);
  const d = difficulty(7, 3), a = new Rng(5), b = new Rng(5);
  composeExtra(7, 3, new Rng(99), d, 6);
  assert.deepEqual(composeRoom(7, 3, a, d), composeRoom(7, 3, b, d));
  assert.deepEqual(composeWave(9, new Rng(3)), composeWave(9, new Rng(3)));
  const extra = composeExtra(7, 3, new Rng(99), d, 6);
  assert.ok(extra.length > 0 && extra.every((s) => s.type !== 'boss'));
});

test('run log: noise is an optional field and old codes still decode', () => {
  const base = { version: '1.32.0', mode: 'story', wing: 2, room: 3, result: 'd' };
  assert.ok(!('nz' in buildRecord(base)));
  assert.ok(!('nz' in buildRecord({ ...base, noise: newNoise() })));
  const rec = buildRecord({ ...base, noise: { banked: 12, lost: 3.4, shushes: 2 } });
  assert.deepEqual(rec.nz, { b: 12, l: 3, s: 2 });
  assert.deepEqual(decodeStats(encodeStats([buildRecord(base), rec])).runs.length, 2);
});
