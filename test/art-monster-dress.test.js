// The common monsters' clothes (src/art/monster-dress.js, wearDress in enemy-art.js): who wears what, the colours, the cost and the memory. Drawn on a stub canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx, reset } = stubCanvas();
const { DRESS, PIECE, TYPES, dressOf } = await import('../src/art/monster-dress.js'), E = await import('../src/enemy-art.js'), D = await import('../src/art/dark-monsters.js');
const { BOOKS } = await import('../src/books.js'), { hueOf } = await import('../src/palette.js'), { cacheGet } = await import('../src/toon.js');
const env = { player: { x: 300, y: 20 }, playing: true, motion: true }, mon = (type, more) => ({ type, x: 10, y: 20, r: 12, t: 0.4, vs: 1.2, hp: 1, maxHp: 1, atkT: 9, ...more });
const IDS = Object.keys(DRESS);

test('books 2 to 7 dress all six common monsters; the Night Shift, lost chapters and endless keep the plain ones', () => {
  assert.deepEqual(IDS, BOOKS.slice(1).map((b) => b.id));
  for (const id of IDS) assert.deepEqual(Object.keys(DRESS[id]).sort(), [...TYPES].sort(), id);
  for (const b of BOOKS) { for (const w of b.main) assert.equal(dressOf(true, w), b.id === 'nightshift' ? null : b.id, `wing ${w}`); for (const w of b.lost) assert.equal(dressOf(true, w), null, `lost wing ${w}`); }
  assert.equal(dressOf(false, 24), null);
});
test('no piece is the gold of an elite or the teal of the player', () => {
  for (const [name, hex] of Object.entries(PIECE)) {
    const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255], sat = (Math.max(...c) - Math.min(...c)) / Math.max(...c), h = hueOf(hex);
    if (sat > 0.35) assert.ok(!(h >= 40 && h <= 58), `${name} is gold`);
    if (sat > 0.2) assert.ok(!(h >= 140 && h <= 260), `${name} is the player's`);
  }
});
test('a dressed monster costs the same pictures a frame as a plain one, normal, elite and in the dark, and nothing is built after the door', () => {
  const frame = (type, elite, atkT) => {   // drawImage calls of the body and of its edge in the dark
    const e = mon(type, { elite, atkT }), g = ctx(), h = ctx(); E.drawEnemy(ctx(), mon(type, { elite, atkT }), env); E.drawEnemy(g, e, env); assert.equal(g.depth, 0, type);
    const night = { lamps: [], player: { x: 9000, y: 9000 }, reach: 230 }, one = (q, x) => E.drawEnemy(q, x, env); D.drawDarkEdges(ctx(), [e], one, night, 1); h.globalAlpha = 1; D.drawDarkEdges(h, [e], one, night, 1);
    return [g.count.drawImage, h.count.drawImage];
  };
  for (const type of TYPES) for (const elite of [false, true]) for (const atkT of [9, 0.2]) {
    E.wearDress(null); const plain = frame(type, elite, atkT);
    for (const id of IDS) { E.wearDress(id); const now = frame(type, elite, atkT); assert.ok(now[0] <= plain[0] && now[0] >= plain[0] - 1, `${id} ${type}: ${now[0]} for ${plain[0]}`); assert.equal(now[1], plain[1], `${id} ${type} edge`); }
  }
  for (const id of IDS) {
    E.wearDress(null); E.wearDress(id); const made = calls.canvases;
    for (const type of TYPES) for (let a = 0; a < 16; a++) for (const near of [30, 300]) E.drawEnemy(ctx(), mon(type, { _ang: a * 0.4 }), { ...env, player: { x: 10 + Math.cos(a * 0.4) * near, y: 20 + Math.sin(a * 0.4) * near } });
    E.drawWorms(ctx(), [mon('worm'), mon('worm', { x: 30, leader: mon('worm') })], true);
    assert.equal(calls.canvases, made, `${id}: built in the room`);
  }
  assert.equal(calls.nan, 0);
});
test('one set in memory at a time, given back on leaving; the same chapter keeps it', () => {
  reset(); E.wearDress(null); E.drawEnemy(ctx(), mon('bunny'), env); assert.ok(cacheGet('bunny|n'));
  assert.equal(E.wearDress('western'), true); assert.equal(E.dressWorn(), 'western'); assert.ok(cacheGet('dress|western|bunny|n')); assert.equal(cacheGet('bunny|n'), undefined, 'the plain set was given back');
  const made = calls.canvases; assert.equal(E.wearDress('western'), false); assert.equal(calls.canvases, made);
  E.wearDress('horror'); assert.equal(cacheGet('dress|western|bunny|n'), undefined); E.wearDress('nightshift'); assert.equal(E.dressWorn(), null); assert.equal(cacheGet('dress|horror|bunny|n'), undefined);
});
