import test from 'node:test';
import assert from 'node:assert/strict';
import { bossLit, BOSS_FLASH } from '../src/flash.js';

const run = (secs, hit, trans = () => 0) => { const o = {}, on = []; for (let i = 0; i < secs * 600; i++) on.push(bossLit(o, i / 600, hit(i / 600), trans(i / 600), 1)); return { share: on.filter(Boolean).length / on.length, pulses: on.filter((v, i) => v && !on[i - 1]).length }; };

test('a boss hit at every frame flashes at most 3 times a second and is white under a fifth of the time', () => {
  const r = run(10, () => true);
  assert.ok(r.pulses <= 31 && r.pulses >= 28, `${r.pulses}`); assert.ok(r.share < 0.2, `${r.share}`);
});
test('one hit reads at once, for 60 ms', () => { const r = run(1, (t) => t === 0); assert.equal(r.pulses, 1); assert.ok(Math.abs(r.share - BOSS_FLASH.on) < 0.01); });
test('a phase change pulses 3 times in its second, hits or not', () => assert.equal(run(1, () => true, (t) => 1 - t).pulses, 3));
