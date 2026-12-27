// Monsters in the dark and the ending (src/art/dark-monsters.js, finale.js): everything draws on a stub canvas, on every screen, cheaply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx, reset } = stubCanvas();
const E = await import('../src/ending-flow.js');
const D = await import('../src/art/dark-monsters.js'), F = await import('../src/art/finale.js');
const { drawEnemy, drawWorms } = await import('../src/enemy-art.js'), { WHO } = await import('../src/art/librarians.js');
const NOTCH = { l: 47, r: 47, t: 0, b: 21 }, SCREENS = [[844, 390, NOTCH], [844, 390, {}], [667, 331, {}], [932, 430, { l: 59, r: 59, t: 0, b: 21 }], [1180, 820, {}], [1024, 768, { t: 24 }]];
const clean = (g, what) => { assert.equal(g.depth, 0, `${what}: unbalanced save/restore`); assert.equal(calls.nan, 0, `${what}: NaN`); };

const NIGHT = { lamps: [], player: { x: 9000, y: 9000 }, reach: 230 }, env = { player: { x: 300, y: 20 }, playing: true, motion: true }, one = (g, e) => drawEnemy(g, e, env);
const mon = (type, more) => ({ type, x: 10, y: 20, r: 12, t: 0.4, vs: 1.2, hp: 2, maxHp: 2, atkT: 9, ...more });
const drawn = (list, light = NIGHT, dt = 1) => { const g = ctx(); g.globalAlpha = 1; D.drawDarkEdges(g, list, one, light, dt); return g; };
test('dark: 0 in the light, 1 far from every lamp, never outside that', () => {
  const p = { x: 100, y: 100 }, at = (x, y, lamps, more) => D.darkAt(x, y, { lamps, player: p, ...more }); assert.equal(at(100, 100, []), 0); assert.equal(at(900, 500, [[0, 0]]), 1);
  for (let x = 0; x < 1200; x += 37) { const k = at(x, 140, [[26, 120], [1100, 300]], { W: 1200, H: 560, boss: { x: 700, y: 200 } }); assert.ok(k >= 0 && k <= 1); }
});
test('the edge: one small picture a monster, only in the dark, never on an elite; the other look still draws', () => {
  for (const type of ['bunny', 'notice', 'golem', 'coin', 'patron', 'boat', 'worm']) {
    const e = mon(type); drawn([e]); drawn([e]); const made = calls.canvases; let g = drawn([e]); clean(g, type); assert.equal(g.count.drawImage, 1, type); assert.equal(g.globalAlpha, 1); assert.equal(calls.canvases, made, `${type}: built again`);
    g = drawn([mon(type, { elite: true })]); g = drawn([Object.assign(mon(type, { elite: true }), { _dark: 1 })]); assert.equal(g.count.drawImage, 0, `${type} elite`);
    const lit = mon(type), here = { ...NIGHT, player: lit }; drawn([lit], here); assert.equal(drawn([lit], here).count.drawImage, 0, `${type} in the light`);
  }
  const g = ctx(); D.drawEdge(g, mon('bunny'), one, 1, undefined, 'glint'); clean(g, 'glint'); assert.equal(g.count.drawImage, 2);
});
test('the edge comes and goes over 0.15 s, never in one frame', () => {
  const e = mon('bunny'), seen = []; drawn([e], NIGHT, 1 / 60); for (let i = 0; i < 12; i++) { drawn([e], NIGHT, 1 / 60); seen.push(e._dark); }
  assert.ok(seen[0] > 0 && seen[0] < 0.2); assert.ok(seen[7] < 1 && seen[9] === 1); const lit = { ...NIGHT, player: e }; drawn([e], lit, 1 / 60); assert.ok(e._dark > 0.8);
});
test('a monster without a real position is left out, it does not stop the game', () => {
  for (const type of ['eel', 'bunny', 'notice']) for (const bad of [{ x: undefined, y: undefined }, { x: NaN }]) { const e = mon(type, { ph: 'up', ...bad }); drawn([e]); const g = drawn([e]); clean(g, type); assert.equal(g.count.drawImage, 0); }
  const g = ctx(); D.drawEdge(g, mon('eel', { ph: 'up', x: NaN }), one, 1); clean(g, 'NaN eel'); assert.equal(g.count.drawImage, 0);
});
test('nobody is given away: hidden monsters, ink, bosses and The Quiet One have no edge', () => {
  for (const type of ['blot', 'blotling', 'typo', 'letter', 'boss', 'quiet', 'slinger', 'root', 'cat']) assert.equal(D.WHO[type], undefined, type);
  for (const [type, state] of [['mantis', 'flat'], ['cuckoo', 'shut'], ['tick', 'ride'], ['tick', 'burst'], ['puff', 'cloud']]) assert.equal(D.WHO[type]({ w: { state } }), false, `${type} ${state}`);
  assert.equal(D.WHO.eel({ ph: 'under' }), false); assert.equal(D.WHO.eel({ ph: 'rise' }), false); assert.equal(D.WHO.eel({ ph: 'up' }), true);
  const e = mon('bunny', { under: true }); drawn([e]); assert.equal(drawn([e]).count.drawImage, 0);
});
test('a worm: its head has an edge and its body a line, at most four strokes for all worms', () => {
  const list = []; for (let w = 0; w < 5; w++) for (let i = 0, L = null; i < 7; i++) { const e = mon('worm', { x: i * 16, y: w * 40 + (i % 3) * 5, leader: L }); list.push(e); L = e; }
  const base = ctx(); drawWorms(base, list, true); drawn(list); const g = drawn(list); clean(g, 'worms'); assert.equal(g.count.drawImage, 5); let strokes = 0; const h = ctx(); h.stroke = () => { strokes++; }; h.globalAlpha = 1; D.drawDarkEdges(h, list, one, NIGHT, 1); assert.ok(strokes >= 1 && strokes <= 4, `${strokes} strokes`);
});
test('the ending: every step and librarian on every screen, the scene painted once, nothing off its place', () => {
  const steps = [['offer', 3], ['card', 2], ['name', 0.2], ['name', 1], ['name', 4], ['dawn', 2]];
  for (const [W, H, safe] of [...SCREENS, [951, 669, {}]]) for (const motion of [true, false]) for (const [step, t] of steps) {
    const env = { v: E.view({ step, t }, motion), t, age: t, safe, motion, hop: 0.5 }; F.drawFinale(ctx(), W, H, 'cat', env); const made = calls.canvases, g = ctx(); F.drawFinale(g, W, H, 'cat', env); clean(g, `${step} ${W}`); assert.equal(calls.canvases, made, `${step}: painted again`);
    const L = F.layoutFinale(W, H, safe), { card: c, stamp: s } = L, right = W - (safe.r || 0);
    assert.ok(c.x > (safe.l || 0) && s.x + s.w <= right && s.x > c.x + c.w && s.w >= 88 && c.y > L.titleY && c.y + c.h < L.tapY, `${W}x${H} ${JSON.stringify([c, s])}`);
    if (H > 600 && H < 700) assert.ok(s.y > 90, 'the stamp keeps clear of the clock');
  }
  for (const who of Object.keys(WHO)) { const g = ctx(); F.drawFinale(g, 844, 390, who, { v: E.view({ step: 'dawn', t: 2 }), t: 2, age: 2 }); clean(g, who); }
  F.freeFinale();
});

test('the darkest books get a wider, stronger edge that comes in sooner, and the squeaking toys get one too', () => {
  const alpha = (light) => { const e = mon('bunny'); drawn([e], light); let a = 0; const g = ctx(); const draw = g.drawImage; g.drawImage = (...q) => { a = g.globalAlpha; return draw?.apply(g, q); }; g.globalAlpha = 1; D.drawDarkEdges(g, [e], one, light, 1); return a; };
  const usual = alpha(NIGHT), bright = alpha({ ...NIGHT, bright: true }); assert.ok(Math.abs(usual - D.EDGE_A) < 0.01 && bright === D.BRIGHT.a && D.BRIGHT.w > D.EDGE_W, `${usual} ${bright}`);
  assert.ok(D.WHO.squeaker({ state: 'idle' }) && !D.WHO.squeaker({ state: 'broken' })); drawn([], NIGHT);
});
