// Loudness (src/noise.js): pure rules, no DOM. Nothing shows it; the books' rules and the music read it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOISE, newNoise, tierIndex, startRoom, onKill, onHit, onShhh, fade } from '../src/noise.js';
import { baseStats, byId } from '../src/upgrades.js';
import { applyKits, KITS } from '../src/kits.js';
import { composeRoom, composeExtra, difficulty } from '../src/story.js';
import { composeWave } from '../src/waves.js';
import { buildRecord, encodeStats, decodeStats } from '../src/runlog.js';
import { Rng } from '../src/util.js';

const at = (n, extra = {}) => ({ ...newNoise(), n, ...extra });

test('the four steps the books count in: 0, 0.3, 0.6, 0.88', () => {
  for (const [n, i] of [[0, 0], [0.299, 0], [0.3, 1], [0.599, 1], [0.6, 2], [0.879, 2], [0.88, 3], [1, 3]]) assert.equal(tierIndex(n), i, `${n}`);
});

test('a kill makes the room louder (bigger is louder), and nothing in it is money', () => {
  const a = at(0), b = at(0), c = at(0); for (const s of [a, b, c]) startRoom(s, 20);
  onKill(a, 1); onKill(b, 5); onKill(c, 5, { elite: true });
  assert.ok(b.n > a.n && c.n > b.n);
  assert.ok(Math.abs(b.n - NOISE.perRoom * 5 / 20) < 1e-9);
  const was = a.n; onKill(a, 0); assert.equal(a.n, was, 'coins and split copies are silent');
  const loud = at(0.99); startRoom(loud, 4); onKill(loud, 4); assert.equal(loud.n, 1, 'it stops at 1');
  assert.deepEqual(Object.keys(newNoise()).sort(), ['n', 'peak', 'roomCost', 'settling', 'shushes']);
});

test('time, a hit and SHHH! make it quieter; a door does not', () => {
  const s = at(0.5);
  fade(s, 1); assert.ok(Math.abs(s.n - (0.5 - NOISE.fade)) < 1e-9);
  const before = s.n; startRoom(s, 30); assert.equal(s.n, before);
  onHit(s); assert.ok(Math.abs(s.n - before * NOISE.hitKeep) < 1e-9);
  const h = s.n; onShhh(s); assert.ok(Math.abs(s.n - h * NOISE.shhhKeep) < 1e-9 && s.shushes === 1);
  fade(s, 1000); assert.equal(s.n, 0);
});

test('Night Shift: the loudness swells and settles by itself, for the music; the other books keep theirs', () => {
  const s = at(NOISE.swell.top), other = at(NOISE.swell.top); let t = 0;
  for (; s.n > 0 && t < 20; t += 0.1) { fade(s, 0.1, true); fade(other, 0.1); }
  assert.ok(t > 3 && t < 5, `${t} s`); assert.equal(s.settling, false); assert.ok(other.n > 0.5);
  const low = at(0.5); fade(low, 1, true); assert.ok(Math.abs(low.n - (0.5 - NOISE.fade)) < 1e-9, 'below the top it fades as elsewhere');
});

test('SHHH! is one recharge timer: 8 s, longer with Returns Cart, a third with Loud Reader, and no text asks for noise', () => {
  const base = baseStats(), cart = applyKits(baseStats(), ['cart'], 'story'), loud = baseStats(); byId('loudreader').apply(loud);
  assert.equal(base.shhhCd, 8); assert.ok(Math.abs(cart.shhhCd - 10.4) < 1e-9); assert.ok(Math.abs(loud.shhhCd - 8 / 3) < 1e-9);
  for (const t of [byId('loudreader').desc, KITS.find((k) => k.id === 'cart').price]) assert.ok(!/noise|story/i.test(t), t);
});

test('endless keeps its 8 s SHHH! and its waves; the extra monsters of a special room use their own rng', () => {
  assert.equal(baseStats().shhhCd, 8);
  const d = difficulty(7, 3), a = new Rng(5), b = new Rng(5);
  composeExtra(7, 3, new Rng(99), d, 6);
  assert.deepEqual(composeRoom(7, 3, a, d), composeRoom(7, 3, b, d));
  assert.deepEqual(composeWave(9, new Rng(3)), composeWave(9, new Rng(3)));
  const extra = composeExtra(7, 3, new Rng(99), d, 6);
  assert.ok(extra.length > 0 && extra.every((s) => s.type !== 'boss'));
});

test('run log: the SHHH! count is an optional field, and records with the old bonus still decode', () => {
  const base = { version: '1.32.0', mode: 'story', wing: 2, room: 3, result: 'd' };
  assert.ok(!('nz' in buildRecord(base)));
  assert.ok(!('nz' in buildRecord({ ...base, noise: newNoise() })));
  const rec = buildRecord({ ...base, noise: { shushes: 2 } }), old = { ...rec, nz: { b: 12, l: 3, s: 2 } };
  assert.deepEqual(rec.nz, { s: 2 });
  assert.deepEqual(decodeStats(encodeStats([buildRecord(base), rec, old])).runs.map((r) => r.nz), [undefined, rec.nz, old.nz]);
});
