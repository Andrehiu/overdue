// The Clockwork Archive art (src/art/clockwork.js): every draw function runs for every state on a stub canvas, colours keep to their side, and the per-frame cost stays small.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';

const stub = stubCanvas();
const C = await import('../src/art/clockwork.js');
const { isEnemyHue } = await import('../src/palette.js');
const { THEMES, plankL } = await import('../src/themes.js');

const CAST = [   // name, draw, tell, states, r, most drawImage per frame (body + tell), extra inputs
  ['The Grandfather', C.drawGrandfather, C.drawGrandfatherTell, C.GRANDFATHER_STATES, 60, 48, [{}, { phase: 2, aim: 'left', targets: [{ x: 9, y: 9, r: 30 }, { x: 90, y: 9 }], rings: [{ x: 1, y: 1, r: 0 }, { x: 1, y: 1, r: 90 }] }, { phase: 3, aim: 'right', len: 200, bob: 30, ang: 0.3, pivot: { x: 5, y: 5 }, prev: 'sweep' }]],
  ['Tick', C.drawTick, C.drawTickTell, C.TICK_STATES, 13, 24, [{}, { count: 1, pip: 0.5, burst: 40, range: 60 }]], ['Card Shark', C.drawShark, C.drawSharkTell, C.SHARK_STATES, 16, 16, [{}, { target: { x: 150, y: 220 }, bite: 20, orbit: { x: 60, y: 200 } }]],
  ['Qwerty Crab', C.drawCrab, C.drawCrabTell, C.CRAB_STATES, 17, 34, [{}, { dir: 1, col: 0.4, line: 90, slide: 60 }]], ['Cuckoo', C.drawCuckoo, C.drawCuckooTell, C.CUCKOO_STATES, 16, 16, [{}, { range: 60, arc: 0.3, reach: 20, ping: 0.1 }]],
];
const ENVS = [{ time: 3.7, motion: true, look: { x: 50, y: 80 } }, { time: 0, motion: false }];
/** The stub does not bring alpha back in restore(); a real canvas does, so the alpha checks need it. */
function alphaCtx() { const c = stub.ctx(), save = c.save, restore = c.restore, was = []; c.globalAlpha = 1; c.save = () => { was.push(c.globalAlpha); save(); }; c.restore = () => { c.globalAlpha = was.pop(); restore(); }; return c; }
/** Every state x facing x time x progress x flash x motion x inputs. Returns the most drawImage calls in one frame. */
function sweep(draw, tell, states, r, extras) {
  let most = 0;
  for (const state of states) for (const facing of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.6]) for (const t of [0, 0.1, 0.6, 5]) for (const k of [undefined, 0, 0.3, 0.6, 1]) for (const flash of [false, true]) for (const env of ENVS) for (const more of extras) {
    const ctx = alphaCtx(), e = { x: 100, y: 200, r, state, t, k, facing, flash, prev: states[0], ...more }, was = JSON.stringify(e);
    draw(ctx, e, env); tell(ctx, e, env); most = Math.max(most, ctx.count.drawImage);
    assert.equal(ctx.depth, 0, `${state}: save and restore match`); assert.equal(ctx.globalAlpha, 1, `${state}: alpha is put back`); delete e._dir; assert.equal(JSON.stringify(e), was, 'the art never changes the enemy');
  }
  return most;
}

test('every monster draws in every state, facing, input and motion setting', () => {
  for (const [name, draw, tell, states, r, limit, extras] of CAST) {
    const before = stub.calls.canvases, most = sweep(draw, tell, states, r, extras), made = stub.calls.canvases - before;
    console.log(`${name}: ${made} sprites with every flash, at most ${most} drawImage a frame`); assert.ok(most <= limit, `${name} needs ${most} drawImage calls`);
    sweep(draw, tell, states, r, extras); assert.equal(stub.calls.canvases, before + made, `${name}: nothing is rebuilt after the first use`);
  }
  assert.equal(stub.calls.nan, 0);
});

test('missing or unknown fields fall back instead of throwing', () => {
  for (const [, draw, tell] of CAST) for (const e of [{ x: 0, y: 0 }, { x: 0, y: 0, state: 'nonsense', prev: 'nonsense', phase: 9, aim: 'nonsense' }]) { draw(stub.ctx(), { ...e }, ENVS[0]); tell(stub.ctx(), { ...e }, ENVS[1]); }
  assert.equal(stub.calls.nan, 0);
});

test('the pendulum swings exactly along the arc the game asks for', () => {
  const base = { x: 100, y: 50, r: 60, len: 250, bob: 40 };
  for (const [from, to] of [[0.1, -1.2], [-0.5, 0.5], [0, 1]]) for (const [k, a] of [[0, from], [1, to]]) for (const env of ENVS) { const p = C.pendulumAt({ ...base, state: 'sweep', from, to, k }, env); assert.ok(Math.abs(p.a - a) < 1e-9); assert.ok(Math.abs(Math.hypot(p.x - p.px, p.y - p.py) - 250) < 1e-6); assert.equal(p.r, 40); assert.equal(p.x > p.px, a > 0); }
  assert.ok(C.sweepOf({ aim: 'left' })[1] < 0 && C.sweepOf({ aim: 'right' })[1] > 0); assert.equal(C.pendulumAt({ ...base, state: 'idle', ang: 0.7 }, ENVS[0]).a, 0.7);
});

test('the cuckoo comes out exactly as far as the game says, along facing', () => {
  for (const a of [0, 1, Math.PI]) { const e = { x: 0, y: 0, r: 16, state: 'shout', reach: 40, facing: a }, p = C.cuckooBirdAt(e, ENVS[1]); assert.ok(Math.abs(p.x - Math.cos(a) * 40) < 1e-6 && Math.abs(p.y + 5 - Math.sin(a) * 40) < 1e-6); assert.ok(Math.abs(C.cuckooBirdAt({ ...e, state: 'shut' }, ENVS[1]).x) < 1e-9); }
});

test('gears draw in every way, and more speed shows as more arrow heads', () => {
  const heads = (g) => { const c = alphaCtx(); let n = 0; c.lineTo = () => { n++; }; C.drawGearTell(c, { x: 0, y: 0, r: 90, a: 1, ...g }, ENVS[1]); return n; };
  C.drawGearTell(stub.ctx(), { x: 0, y: 0, r: 90 }, ENVS[1]); for (const n of [0.4, 0.6, 1]) C.drawGearTell(stub.ctx(), { x: 0, y: 0, r: 90, w: 1, noise: n }, ENVS[1]); C.drawGearTell(stub.ctx(), { x: 0, y: 0, r: 90, w: 1, turn: 0 }, ENVS[1]);   // the sprites first: their own lines must not be counted
  assert.deepEqual([0, 0.1, 0.4, 1].map(C.gearLevel), [0, 1, 2, 3]); assert.deepEqual([0, 0.1, -0.4, 1].map((w) => heads({ w }) / 12), [0, 1, 2, 3]); assert.ok(heads({ w: 0.4, turn: 0.5 }) > heads({ w: 0.4 }));
  let most = 0; for (const env of ENVS) for (const r of [undefined, 20, 78, 90, 168]) for (const w of [undefined, 0, 0.1, -0.4, 2]) for (const turn of [undefined, 0, 0.5, 1]) for (const noise of [undefined, 0, 0.5, 1, 3]) { const c = alphaCtx(), g = { x: 5, y: 5, r, a: 1, w, turn, noise }, was = JSON.stringify(g); C.drawGear(c, g, env); C.drawGearTell(c, g, env); assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); assert.equal(JSON.stringify(g), was); most = Math.max(most, c.count.drawImage); }
  assert.ok(most <= 9, `a gear needs ${most}`); assert.equal(stub.calls.nan, 0);
  const before = stub.calls.canvases; C.drawGear(stub.ctx(), { x: 0, y: 0, r: 91, a: 2, w: 1 }, ENVS[0]); assert.equal(stub.calls.canvases, before, 'a turned gear of nearly the same size reuses the sprite');
});

test('letters, steam, gauge, floor, shelf, cover, spine and all five chapters draw', () => {
  for (const env of ENVS) { const c = alphaCtx(); for (let n = -1; n < 28; n++) { C.drawLetter(c, { x: 1, y: 1, a: 1, n }, env); C.drawLetterTell(c, { x: 1, y: 1, n }, env); } C.drawSteam(c, { x: 1, y: 1 }, env); for (const n of [undefined, 0, 0.5, 1, 2]) C.drawGearNoise(c, 0, 0, n, env); assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); }
  const g = stub.ctx(); C.paintFloor(g, 900, 500, 2); C.paintShelf(g, 0, 0, 180, 60, 2); C.paintShelf(g, 0, 0, 60, 180, 2); assert.equal(g.depth, 0);
  const c = stub.ctx(); C.drawCover(c, 0, 0, 120, 168); C.drawSpine(c, 0, 0, 78, 216); for (let i = 0; i < 5; i++) C.drawChapter(c, i, 0, 0, 240, 150); assert.equal(c.count.drawImage, 7, 'each picture is one drawImage');
  assert.deepEqual(Object.keys(C.CLOCKWORK_ART.pictures), C.CHAPTERS.map((q) => q.id)); C.CLOCKWORK_ART.cover(c, 120, 168); for (const f of Object.values(C.CLOCKWORK_ART.pictures)) f(c); assert.equal(stub.calls.nan, 0);
});

test('every attack has a warning over the dark that differs from the calm pose, with motion off too', () => {
  const calls = (fn, state) => { const c = stub.ctx(); let n = 0; for (const m of ['stroke', 'fill']) c[m] = () => { n++; }; fn(c, { x: 0, y: 0, state, t: 0.3, k: 0.5, facing: 0, targets: [{ x: 9, y: 9 }] }, ENVS[1]); return n + c.count.drawImage; };
  for (const [fn, calm, warns] of [[C.drawGrandfatherTell, 'hit', ['point', 'warnChime', 'warnWeights', 'stopped', 'windup']], [C.drawTickTell, 'hit', ['warn', 'ride']], [C.drawSharkTell, 'fin', ['circle', 'warn', 'stuck']], [C.drawCrabTell, 'type', ['ready', 'ding']], [C.drawCuckooTell, 'shut', ['warn', 'shout']]]) for (const w of warns) assert.ok(calls(fn, w) > calls(fn, calm), w);
});

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }
const T = C.CLOCKWORK_THEME, [H0, S0, LO, HI] = T.floor.stone, FLOOR = lum(hsl(H0, S0, plankL(HI, (LO + HI) / 2)));   // the brightest floor stone


const PLATE = Math.max(FLOOR, lum('#432c1e'));   // the brightest riveted plate painted over it
test('monster colours are enemy hues, brighter than the floor and the gears by the game\'s margin', () => {
  for (const [who, cols] of Object.entries(C.COL)) if (who !== 'clock') for (const [n, hex] of Object.entries(cols)) assert.ok(isEnemyHue(hex) || lum(hex) > 0.6, `${who}.${n} ${hex}`);
  const K = C.COL; let worst = 1, onGear = 1;
  for (const [n, hex] of Object.entries({ hood: K.clock.hood, bob: K.clock.bob, weight: K.clock.weight, dial: K.clock.dial, tick: K.tick.body, tickDial: K.tick.dial, tickLeg: K.tick.leg, shark: K.shark.top, card: K.shark.card, crab: K.crab.body, claw: K.crab.claw, bird: K.cuckoo.bird, roof: K.cuckoo.roof })) { const d = lum(hex) - PLATE; worst = Math.min(worst, d); onGear = Math.min(onGear, lum(hex) - lum(C.BRASS.mid)); assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
  console.log('worst Clockwork body minus brightest floor:', worst.toFixed(3), 'minus gear plate:', onGear.toFixed(3)); assert.ok(onGear >= 0.08);
});

test('gears are dull metal: no enemy hue, far from a coin, and their signs are neither coin, enemy nor player', () => {
  for (const n of ['dark', 'mid', 'lt', 'hi', 'steel', 'steelDk']) assert.ok(!isEnemyHue(C.BRASS[n]), n); const coin = lum('#ffd54a'); for (const n of ['dark', 'mid', 'lt', 'hi']) assert.ok(coin / lum(C.BRASS[n]) > 3, n);
  assert.ok(lum(C.BRASS.mid) > PLATE + 0.02, 'a gear stands out from the floor'); for (const hex of Object.values(C.GEAR)) { assert.ok(!isEnemyHue(hex), hex); assert.ok(lum(hex) * 0.5 > 0.25, 'reads over the dark'); }
});

test('the theme has the shape of an act theme, and never uses an enemy hue', () => {
  for (const part of ['shelf', 'lamp']) assert.deepEqual(Object.keys(T[part]).sort(), Object.keys(THEMES[2][part]).sort());
  assert.equal(T.books.length, 12); for (const hex of [...T.books, ...Object.values(T.lamp), ...Object.values(T.shelf), T.wall, T.floor.rug, T.floor.rugLine, C.CLOCKWORK_WING.rug, '#432c1e']) if (hex.startsWith('#')) assert.ok(!isEnemyHue(hex), `${hex} belongs to the enemies`);
});
