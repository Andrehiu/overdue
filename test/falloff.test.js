import test from 'node:test';
import assert from 'node:assert/strict';
import { HIT_FALLOFF, falloffMult, afterStep } from '../src/falloff.js';
import { composeWave } from '../src/waves.js';
import { createHash } from 'node:crypto';
import { Rng } from '../src/util.js';

test('falloff: hit 1 = 100%, then x HIT_FALLOFF per bounce/pierce', () => {
  assert.equal(falloffMult(0), 1);
  assert.ok(Math.abs(falloffMult(1) - HIT_FALLOFF) < 1e-12);
  assert.ok(Math.abs(falloffMult(2) - HIT_FALLOFF ** 2) < 1e-12);
  assert.ok(HIT_FALLOFF > 0 && HIT_FALLOFF < 1);
});
test('falloff: 3/3 bounce + 3/3 pierce chain is a fraction of the old 16 full hits', () => {
  let sum = 0; for (let i = 0; i < 16; i++) sum += falloffMult(i);
  assert.ok(sum < 16 * 0.5, `sum of 16 hits = ${sum.toFixed(2)}`);
});
test('endless waves unchanged: waves 1-25 for a fixed seed match the v1.18.1 snapshot', () => {
  const list = [];
  for (let w = 1; w <= 25; w++) list.push(composeWave(w, new Rng(777 + w)));
  assert.equal(createHash('sha256').update(JSON.stringify(list)).digest('hex'), 'd8bbc06c37302a927e705d210533199104496a0cd2efa379555e3c8207f3a62d');
});

test('Tome keeps full damage on every pierce; other books soften each step', () => {
  let tome = 1, book = 1;
  for (let i = 0; i < 5; i++) { tome = afterStep(tome, { tome: true }); book = afterStep(book, {}); }
  assert.equal(tome, 1);
  assert.ok(Math.abs(book - HIT_FALLOFF ** 5) < 1e-12);
  assert.equal(HIT_FALLOFF, 0.7);
});
