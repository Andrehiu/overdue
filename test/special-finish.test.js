// A won special room stays in sight until the next room; a failed one does not (src/special-rooms.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { ctx } = stubCanvas();
const el = () => new Proxy(function () {}, { get: (o, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'getContext' ? () => ctx() : el()), apply: () => el() });
Object.assign(globalThis.document, { querySelector: el, getElementById: el, documentElement: { style: {}, classList: { add() {}, toggle() {} } }, addEventListener() {}, body: el() });
Object.assign(globalThis, { window: globalThis, location: { search: '', hostname: 'x', href: 'http://x/' }, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, matchMedia: () => ({ matches: false, addEventListener() {} }), addEventListener() {} });
const { game, enemies, telegraphs, setSpawnQueue } = await import('../src/state.js');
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

test('no special room holds your throws, your companions or a free dash while a monster is alive or on its way', async () => {
  const { SPECIALS } = await import('../src/specials/index.js'), { SPECIAL_ROOMS } = await import('../src/story.js'), { bookOf } = await import('../src/books.js');
  const { setArena, W, H, generateArena } = await import('../src/arena.js').then(async (a) => ({ ...a, setArena: (await import('../src/state.js')).setArena })), { dashIsNoise } = await import('../src/special-rooms.js');
  let held = 0;
  for (const [w, n] of Object.entries(SPECIAL_ROOMS)) {
    const mod = SPECIALS.find((m) => m.book === bookOf(Number(w)).id); game.wingN = Number(w); game.wave = n; game.state = 'playing'; setArena(generateArena(1, n, 4, 'pillars'));
    enemies.length = telegraphs.length = 0; setSpawnQueue([]); const m = setMechanic('special'); startSpecialRoom(mod);
    const free = () => m.throwsOn() && !m.calm() && !dashIsNoise();
    if (mod.throws === false) { held++; assert.ok(!m.throwsOn() && m.calm() && dashIsNoise(), `${mod.id}: holds them while all is quiet`); } else assert.ok(m.throwsOn());
    const foe = { type: 'bunny', x: W / 2, y: H / 3, r: 10, dead: false };
    setSpawnQueue([{ type: 'bunny', t: 1 }]); assert.ok(free(), `${mod.id}: due`); setSpawnQueue([]);
    telegraphs.push({ type: 'bunny', t: 0, dur: 0.85 }); assert.ok(free(), `${mod.id}: announced`); telegraphs.length = 0;
    enemies.push(foe); assert.ok(free(), `${mod.id}: alive`); foe.dead = true;
    assert.equal(m.throwsOn(), mod.throws !== false, `${mod.id}: and quiet again`); enemies.length = 0; m.leave(); setMechanic(null);
  }
  assert.equal(held, 2, "today only Don't wake it holds them (chapters 2 and 4)");
});
