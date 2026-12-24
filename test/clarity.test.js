// In a full room you find yourself first, a boss keeps his face, and the title makes way for him (src/clarity.js, src/art/rim.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
import { crowdAt, rimAlpha, overBoss, bossUnder, titleAlpha, UNDER_TITLE, OVER_BOSS, RIM } from '../src/clarity.js';
const { calls, ctx } = stubCanvas();
const { drawRim } = await import('../src/art/rim.js');
const { makeCourier, poseOf } = await import('../src/courier-motion.js');

test('the rim is always there and strongest from 15 things near', () => {
  assert.equal(rimAlpha(0), RIM.rest); assert.equal(rimAlpha(15), 1); assert.equal(rimAlpha(99), 1); assert.ok(rimAlpha(10) > rimAlpha(6));
  assert.equal(crowdAt({ x: 0, y: 0 }, [{ x: 10, y: 0 }, { x: 10, y: 0, dead: true }], [{ x: 0, y: 160 }, { x: 0, y: 180 }]), 2);
});
test('your books fade over a boss and come back away from him, without a step', () => {
  const b = { x: 100, y: 100, r: 44 };
  assert.equal(overBoss(100, 100, b), OVER_BOSS); assert.equal(overBoss(100, 144, b), OVER_BOSS); assert.equal(overBoss(200, 100, b), 1); assert.equal(overBoss(0, 0, null), 1); assert.equal(overBoss(100, 100, { ...b, dead: true }), 1);
  for (let x = 100; x < 200; x++) assert.ok(Math.abs(overBoss(x + 1, 100, b) - overBoss(x, 100, b)) < 0.03);
});
test('the title makes way only while a boss is under it', () => {
  const box = { x: 515, y: 0, w: 230, h: 87 }, at = (o) => bossUnder({ x: 630, y: 150, r: 44, ...o }, box);
  assert.equal(at({}), false); assert.equal(at({ y: 120 }), true); assert.equal(at({ x: 300, y: 60 }), false);
  assert.equal(at({ bossKind: 'grandfather', y: 171, r: 60 }), true); assert.equal(at({ bossKind: 'ghostwriter', y: 125, r: 50, under: true }), true);
  assert.equal(at({ y: 60, dead: true }), false); assert.equal(at({ y: 60, bossKind: 'inkmaw', under: true }), false);
});
test('the rim: every librarian, one picture a frame, nothing new after the first', () => {
  const pose = poseOf(makeCourier(() => 0.5), 1, true), who = ['courier', 'cat', 'janitor', 'archivist', 'deputy'], g = ctx(); let drawn = 0; const was = g.drawImage; g.drawImage = (...a) => { drawn++; return was?.(...a); };
  for (const w of who) drawRim(g, w, { x: 5, y: 5 }, pose, 1.3, 1);
  const n = calls.canvases; drawn = 0; for (const w of who) drawRim(g, w, { x: 5, y: 5 }, pose, 1.3, 0.6);
  assert.equal(drawn, who.length); assert.equal(calls.canvases, n); assert.equal(calls.nan, 0); assert.equal(g.depth, 0);
});

test('the room title is hidden under the Harbourmaster\'s cap, faint under the others, and there when he sails on', () => {
  const box = { x: 515, y: 0, w: 230, h: 87 }, see = (o) => titleAlpha({ x: 630, y: 60, r: 50, bossKind: 'harbourmaster', ...o }, box);
  assert.equal(see(), 0); assert.equal(see({ bossKind: 'grandfather' }), UNDER_TITLE); assert.equal(see({ x: 200 }), 1); assert.equal(see({ y: 480 }), 1); assert.equal(see({ dead: true }), 1); assert.equal(titleAlpha(null, box), 1);
});

test('the title and meter fade under Old Inkmaw\'s raised head, and come back when he dives', () => {
  const box = { x: 515, y: 0, w: 230, h: 87 }, see = (o) => titleAlpha({ x: 630, y: 240, r: 46, bossKind: 'inkmaw', ...o }, box);
  assert.equal(see(), UNDER_TITLE); assert.equal(see({ under: true }), 1); assert.equal(see({ y: 300 }), 1); assert.equal(see({ x: 200 }), 1);
  assert.equal(see({ x: 440 }), UNDER_TITLE, 'his head reaches further to the side than his radius');
});
