// A won special room stays in sight until the next room; a failed one does not (src/special-rooms.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { ctx } = stubCanvas();
const el = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'getContext' ? () => ctx() : el()), apply: () => el() });
Object.assign(globalThis.document, { querySelector: el, getElementById: el, documentElement: { style: {}, classList: { add() {}, toggle() {} } }, addEventListener() {}, body: el() });
Object.assign(globalThis, { window: globalThis, location: { search: '', hostname: 'x', href: 'http://x/' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {} });
const { game } = await import('../src/state.js');
const { startSpecialRoom, specialState } = await import('../src/special-rooms.js');
const { setMechanic } = await import('../src/mechanics.js');
const { sim } = await import('../src/sim.js');
sim.banner = () => {};

for (const [how, drawn] of [['done', 2], ['fail', 0]]) test(`after '${how}' the room is ${drawn ? 'still drawn' : 'gone'}, and its rules have stopped`, () => {
  let draws = 0, steps = 0; game.state = 'playing'; const m = setMechanic('special');
  startSpecialRoom({ id: 'x', title: 'X', create: () => ({ f: { solid: () => false } }), step: () => { steps++; return [{ type: how }]; }, spots: () => [], goal: () => ({ n: 1, of: 1, left: 0, x: 0, y: 0 }), draw: () => { draws++; } });
  m.drawFloor(ctx()); m.drawLit(ctx()); assert.equal(draws, 2);
  m.step(1 / 120); assert.equal(specialState().over, how); m.step(1 / 120); assert.equal(steps, 1);
  draws = 0; game.state = 'waveclear'; m.drawFloor(ctx()); m.drawLit(ctx()); assert.equal(draws, drawn);
  draws = 0; game.state = 'title'; m.drawFloor(ctx()); m.drawLit(ctx()); assert.equal(draws, 0);
  setMechanic(null);
});
