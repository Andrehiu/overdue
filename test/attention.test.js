// One order of attention for a busy fight (src/attention.js): danger, you, pickups, monsters, your books, your effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RANK, CALM, BUDGET, SHAKE, loadOf, shareOf, strength, lasts, aged, follow, glowEach, harmless, harmlessRing, PICKUP, pickupLook, blink, LAST } from '../src/attention.js';
import { isEnemyHue, PLAYER, ENEMY } from '../src/palette.js';

const effects = Object.keys(CALM).filter((k) => k !== 'book');
test('the order: danger first, your effects last, your books above your effects in every room', () => {
  assert.deepEqual(RANK, ['danger', 'you', 'pickup', 'monster', 'book', 'effect']);
  for (const share of [1, 0.6, 0.3, 0]) for (const k of effects) assert.ok(strength(k, share) < strength('book', share), `${k} at ${share}`);
  assert.ok(strength('book', 0) >= 0.7, 'your books never get hard to see');
});
test('the budget: the more there are, the weaker and shorter each one, never back up, never gone', () => {
  assert.equal(shareOf(0), 1); assert.equal(shareOf(BUDGET.full), 1); assert.equal(shareOf(BUDGET.full * 2), 0.5);
  let was = 2; for (let hits = 0; hits < 60; hits++) { const v = shareOf(loadOf({ hits, sparks: hits * 4, books: hits })); assert.ok(v <= was); was = v; }
  for (const k of Object.keys(CALM)) { assert.ok(strength(k, 0.2) < strength(k, 1)); assert.ok(strength(k, 0) > 0.05); assert.ok(lasts(k, 0.2) < lasts(k, 1)); }
  assert.ok(aged('hit', 0.9, 1) >= 1, 'a hit is gone sooner than its old lifetime'); assert.ok(aged('hit', 0.5, 0) < 1);
  for (let n = 3; n < 12; n++) assert.ok(glowEach(n) * n <= 2.0001);
});
test('the share moves smoothly', () => { assert.equal(follow(1, 0.2, 0), 1); assert.ok(Math.abs(follow(1, 0.2, 1 / 60) - 1) < 0.08); assert.ok(Math.abs(follow(1, 0.2, 5) - 0.2) < 1e-9); });
test('red, pink and orange belong to danger: harmless sparks, rings and glows turn to paper', () => {
  for (const c of [ENEMY.page, '#ff6b6b', '#ff8fa0', '#ff4d5e', '#e2643c', '#ffb86b']) assert.equal(isEnemyHue(harmless(c)), false, c);
  for (const c of Object.values(PLAYER)) assert.equal(harmless(c), c, c);
  for (const c of ['#fff', '#ffffff', '#ffd54a', '#9be7dc', 'rgba(1,2,3,1)', null]) assert.equal(harmless(c), c);
  assert.equal(harmlessRing('155,231,220'), '155,231,220'); assert.notEqual(harmlessRing('255,184,107'), '255,184,107');
});
test('a heart is bigger than an enemy page, bigger still when you need it, and blinks only at the end', () => {
  const page = 16;
  assert.ok(PICKUP.heart.s > page * 1.5); assert.ok(PICKUP.need.s > PICKUP.heart.s); assert.ok(PICKUP.other.s < PICKUP.heart.s && PICKUP.other.glow < PICKUP.heart.glow);
  assert.equal(pickupLook('heart', 2, 5), PICKUP.need); assert.equal(pickupLook('heart', 4, 5), PICKUP.heart); assert.equal(pickupLook('coffee', 1, 5), PICKUP.other);
  for (let t = 0; t < 2; t += 0.05) { assert.equal(blink(LAST, t), 1); assert.ok(blink(1, t) > 0); }
  assert.notEqual(blink(1, 0), blink(1, 0.13));
});
test('render() paints in that order: effects, pickups, you, enemy shots last; and there are no damage numbers', () => {
  const src = readFileSync(new URL('../src/render.js', import.meta.url), 'utf8'), body = src.slice(src.indexOf('export function render() {'), src.indexOf('Screen-space UI'));
  const at = ['drawParticles();', 'renderLights();', 'drawLooksTop(ctx);', 'drawPickup(k);', 'drawPlayerRim();', 'drawStamp(s);', 'drawHazards();'].map((s) => { const i = body.indexOf(s); assert.ok(i > 0, s); return i; });
  assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.ok(SHAKE < 14); assert.ok(!readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').includes('dmgText'));
});
