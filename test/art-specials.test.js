// The special rooms' pictures (src/art/specials-*.js): each room is played through by its own bot and drawn all the way.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx } = stubCanvas();
const { SPECIALS } = await import('../src/specials/index.js');
const { Rng } = await import('../src/util.js');
const { cacheGet } = await import('../src/toon.js');
const field = { W: 1470, H: 690, cell: 30, cols: 49, rows: 23, solid: (x, y) => x < 0 || y < 0 || x >= 1470 || y >= 690 || (Math.floor(x / 30) % 9 === 4 && Math.floor(y / 30) % 7 === 5), spawn: { x: 735, y: 345 } };

function play(mod, tier, motion, clumsy) {
  const s = mod.create(new Rng(7 + tier), field, tier), p = { ...field.spawn }, before = []; let built = 0;
  for (let i = 0; i < 80 * 30 && !s.over; i++) {
    const c = { player: p, W: field.W, H: field.H, noise: 0, solid: field.solid, wet: () => false, enemies: [], books: [], heard: clumsy && i % 90 === 0 ? [{ x: p.x, y: p.y, kind: 'dash' }] : [], motion }, to = mod.bot(s, c), d = Math.hypot(to.x - p.x, to.y - p.y), v = 240 / 30 * (mod.playerSpeed?.(s, p.x, p.y) ?? 1);
    if (d > 1) { p.x += (to.x - p.x) / d * Math.min(d, v); p.y += (to.y - p.y) / d * Math.min(d, v); }
    for (const e of mod.step(s, 1 / 30, c)) if (e.type === 'push') { p.x += e.dx; p.y += e.dy; }
    const state = JSON.stringify({ ...s, f: 0 }), n = calls.canvases;
    for (const lit of [false, true]) { const g = ctx(); g.globalAlpha = lit ? 0.55 : 1; mod.draw(s, g, { lit, spots: mod.spots(s), time: i / 30, motion }); assert.equal(g.depth, 0, `${mod.id}: save and restore`); assert.equal(g.globalAlpha, lit ? 0.55 : 1, `${mod.id}: alpha put back`); }
    assert.equal(JSON.stringify({ ...s, f: 0 }), state, `${mod.id}: drawing changes nothing`);
    built = calls.canvases - n; before.push(built);
  }
  return { s, before };
}
for (const mod of SPECIALS) test(`${mod.title}: draws from start to finish, both tiers, with and without motion`, () => {
  for (const tier of [1, 2]) for (const motion of [true, false]) { const { s } = play(mod, tier, motion, false); assert.ok(s.over, `${mod.id} ${tier}: the bot finishes it`); }
  play(mod, 1, true, true);
  const again = play(mod, 1, true, false); assert.equal(again.before.reduce((a, b) => a + b, 0), 0, 'second time: no new sprites');
  assert.equal(calls.nan, 0);
});
test('only the room you are in keeps its sprites', () => {
  const [a, b] = SPECIALS, draw = (m) => { const s = m.create(new Rng(3), field, 1); m.draw(s, ctx(), { lit: false, spots: m.spots(s), time: 0, motion: true }); };
  draw(a); assert.ok(cacheGet('sp|night|book0')); draw(b); assert.equal(cacheGet('sp|night|book0'), undefined);
});
test('no red and no gold: those mean danger and elite', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  for (const f of readdirSync(new URL('../src/art/', import.meta.url)).filter((x) => x.startsWith('specials-'))) { const t = readFileSync(new URL(`../src/art/${f}`, import.meta.url), 'utf8'); assert.ok(!/#ff4d5e|#ffd54a|[^/'\w]GOLD[^',]|\bRED\b/i.test(t.replace(/export \{[^}]*\}[^\n]*/g, '').replace(/\/\/.*/g, '')), f); }
});
