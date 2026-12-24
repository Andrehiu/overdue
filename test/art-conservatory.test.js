// The Overgrown Conservatory art (src/art/conservatory.js): every draw function runs for every state on a stub canvas, colours keep to their side, and the per-frame cost stays small.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';

const stub = stubCanvas();
const C = await import('../src/art/conservatory.js');
const { isEnemyHue } = await import('../src/palette.js');
const { THEMES, plankL } = await import('../src/themes.js');

const CAST = [   // name, draw, tell, states, r, most drawImage per frame (body + tell), extra inputs
  ['The Perennial', C.drawPerennial, C.drawPerennialTell, C.PERENNIAL_STATES, 46, 50, [{}, { life: 2, lanes: [0, 1], targets: [{ x: 9, y: 9, r: 30 }, { x: 90, y: 9 }] }, { life: 3, roots: [{ x: 1, y: 2, cut: true }, { x: 50, y: 60, flash: true }] }]],
  ['Snapdragon', C.drawSnap, C.drawSnapTell, C.SNAP_STATES, 15, 20, [{}, { reach: 60 }]], ['Pollen Puff', C.drawPuff, C.drawPuffTell, C.PUFF_STATES, 13, 14, [{}, { cloudR: 40 }]],
  ['Hedge Hog', C.drawHog, C.drawHogTell, C.HOG_STATES, 15, 16, [{}, { spin: 2, range: 60 }]], ['Mantiscript', C.drawMantis, C.drawMantisTell, C.MANTIS_STATES, 14, 16, [{}, { range: 50, arc: 0.5 }]],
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
const room = (step = 0) => { const cols = 12, rows = 9, solid = new Uint8Array(cols * rows); solid[40] = solid[41] = 1; return { v: C.makeVines({ w: 360, h: 270, cell: 30, cols, rows, solid }), s: { step: new Uint8Array(cols * rows).fill(step), k: new Float32Array(cols * rows), noise: 0, cuts: [] } }; };

test('every monster draws in every state, facing, input and motion setting', () => {
  for (const [name, draw, tell, states, r, limit, extras] of CAST) {
    const before = stub.calls.canvases, most = sweep(draw, tell, states, r, extras), made = stub.calls.canvases - before;
    console.log(`${name}: ${made} sprites with every flash, at most ${most} drawImage a frame`); assert.ok(most <= limit, `${name} needs ${most} drawImage calls`);
    sweep(draw, tell, states, r, extras); assert.equal(stub.calls.canvases, before + made, `${name}: nothing is rebuilt after the first use`);
  }
  assert.equal(stub.calls.nan, 0);
});

test('missing or unknown fields fall back instead of throwing', () => {
  for (const [, draw, tell] of CAST) for (const e of [{ x: 0, y: 0 }, { x: 0, y: 0, state: 'nonsense', prev: 'nonsense', life: 9 }]) { draw(stub.ctx(), { ...e }, ENVS[0]); tell(stub.ctx(), { ...e }, ENVS[1]); }
  assert.equal(stub.calls.nan, 0);
});

test('the snapdragon head reaches exactly as far as the game says, along facing', () => {
  for (const reach of [60, 120, 200]) for (const a of [0, 1, Math.PI]) { const p = C.snapHeadAt({ x: 0, y: 0, r: 15, state: 'bite', k: 1, facing: a, reach }); assert.ok(Math.abs(Math.hypot(p.x, p.y) - (reach - 14)) < 0.01); assert.ok(Math.abs(Math.sin(Math.atan2(p.y, p.x) - a)) < 1e-6); }
});

test('vines draw at every step, only changed rooms are painted again, and the per-frame cost stays small', () => {
  for (const env of ENVS) for (const step of [0, 1, 2, 3, 4]) for (const k of [0, 0.5, 1]) {
    const { v, s } = room(step); s.k.fill(k); s.noise = k; s.cuts = [{ x: 5, y: 5, a: 1, t: 0 }, { x: 5, y: 5, a: 1, t: 0.3 }, { x: 5, y: 5, a: 1, t: 9 }];
    const ctx = alphaCtx(); C.drawVines(ctx, v, s, env); C.drawVinesTell(ctx, v, s, env); C.drawVineNoise(ctx, 0, 0, s, env); assert.equal(ctx.depth, 0); assert.equal(ctx.globalAlpha, 1);
  }
  const { v, s } = room(4), body = () => { let n = 0; const gs = v.tiles.map((t) => t.body.getContext()), was = gs.map((g) => g.clearRect); for (const g of gs) g.clearRect = (x, y, w, h) => { n += w * h; }; C.drawVines(stub.ctx(), v, s, { time: 50, motion: false }); gs.forEach((g, i) => { g.clearRect = was[i]; }); return Math.round(n / 900 * 10) / 10; };
  C.drawVines(stub.ctx(), v, s, ENVS[1]); assert.equal(body(), 0, 'nothing changed: nothing painted'); s.step[30] = 0; assert.equal(body(), 9, 'one cut cell: it and its 8 neighbours');
  const c = stub.ctx(); C.drawVines(c, v, s, ENVS[0]); C.drawVinesTell(c, v, s, ENVS[0]); assert.ok(c.count.drawImage <= 2 + 36, `a full room at rest: ${c.count.drawImage}`); assert.equal(stub.calls.nan, 0);
});

test('a vine that closes or is cut shows in the same frame; plain growth takes turns, 4 cells a frame', () => {
  const { v, s } = room(0), draw = (time) => C.drawVines(stub.ctx(), v, s, { time, motion: true }); draw(1); s.step[5] = 1; draw(1.02); assert.equal(v.last[5], 1);
  s.step.fill(2, 0, 11); let frames = 0; while (v.last.some((n, i) => n !== s.step[i])) { draw(1.1 + ++frames / 60); assert.ok(frames < 9); } assert.equal(frames, 3, '11 cells, 4 a frame');
  s.step[5] = 4; draw(1.62); assert.equal(v.last[5], 4); s.step[5] = 0; draw(1.63); assert.equal(v.last[5], 0);
});

test('cloud, sneeze, petals, floor, shelf, cover, spine and all five chapters draw', () => {
  for (const env of ENVS) for (const k of [0, 0.5, 0.9, 1, 2]) { const c = alphaCtx(); for (const f of [C.drawPollen, C.drawPollenTell]) f(c, { x: 5, y: 5, r: 60, t: 0.1, k }, env); C.drawSneeze(c, { x: 5, y: 5, aim: 1, spread: 0.6, t: 0.2, k }, env); for (const life of [1, 2, 3]) { C.drawPetalShot(c, { x: 1, y: 1, a: 1, life }, env); C.drawPetalShotTell(c, { x: 1, y: 1, a: 1, life }, env); } assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); }
  const g = stub.ctx(); C.paintFloor(g, 900, 500, 2); C.paintShelf(g, 0, 0, 180, 60, 2); C.paintShelf(g, 0, 0, 60, 180, 2); assert.equal(g.depth, 0);
  const c = stub.ctx(); C.drawCover(c, 0, 0, 120, 168); C.drawSpine(c, 0, 0, 78, 216); for (let i = 0; i < 5; i++) C.drawChapter(c, i, 0, 0, 240, 150); assert.equal(c.count.drawImage, 7, 'each picture is one drawImage');
  assert.deepEqual(Object.keys(C.CONSERVATORY_ART.pictures), C.CHAPTERS.map((q) => q.id)); C.CONSERVATORY_ART.cover(c, 120, 168); for (const f of Object.values(C.CONSERVATORY_ART.pictures)) f(c); assert.equal(stub.calls.nan, 0);
});

test('every attack has a warning over the dark that differs from the calm pose', () => {
  const calls = (fn, state) => { const c = stub.ctx(); let n = 0; for (const m of ['stroke', 'fill']) c[m] = () => { n++; }; fn(c, { x: 0, y: 0, state, t: 0.3, k: 0.5, facing: 0, targets: [{ x: 9, y: 9 }] }, ENVS[1]); return n + c.count.drawImage; };
  for (const [fn, calm, warns] of [[C.drawPerennialTell, 'idle', ['warnPetals', 'warnLash', 'warnRoots', 'exposed']], [C.drawSnapTell, 'idle', ['warn', 'stuck']], [C.drawPuffTell, 'hit', ['warn']], [C.drawHogTell, 'walk', ['curl', 'dizzy']], [C.drawMantisTell, 'idle', ['unfold']]]) for (const w of warns) assert.ok(calls(fn, w) > calls(fn, calm), w);
});

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }
const T = C.CONSERVATORY_THEME, [H0, S0, LO, HI] = T.floor.stone, FLOOR = lum(hsl(H0, S0, plankL(HI, (LO + HI) / 2)));   // the brightest flagstone

test('monster colours are enemy hues, brighter than the floor by the game\'s margin', () => {
  for (const [who, cols] of Object.entries(C.COL)) if (!who.startsWith('rose')) for (const [n, hex] of Object.entries(cols)) assert.ok(isEnemyHue(hex) || lum(hex) > 0.6, `${who}.${n} ${hex}`);
  const K = C.COL; let worst = 1;
  for (const [n, hex] of Object.entries({ snapTop: K.snap.top, snapLow: K.snap.low, puff: K.puff.body, hogLeaf: K.hog.leafB, hogFace: K.hog.face, mantisHead: K.mantis.head, blade: K.mantis.blade, wing: K.mantis.wing, rose1: K.rose1.mid, rose2: K.rose2.mid, rose3: K.rose3.in, rawRoot: K.root.raw })) { const d = lum(hex) - FLOOR; worst = Math.min(worst, d); assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
  console.log('worst Conservatory body minus brightest floor:', worst.toFixed(3));
});

test('vines read on the floor and in the dark, and are neither teal nor an enemy colour', () => {
  const hue = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255), m = Math.max(r, g, b), d = m - Math.min(r, g, b); return ((m === r ? (g - b) / d : m === g ? 2 + (b - r) / d : 4 + (r - g) / d) * 60 + 360) % 360; };
  for (const hex of [...C.VINE.strand.slice(1), C.VINE.mass, C.VINE.leaf, C.VINE.leaf2, C.VINE.edge, C.VINE.sign]) { assert.ok(!isEnemyHue(hex), hex); assert.ok(hue(hex) > 55 && hue(hex) < 125, `${hex} is yellow-green, away from the librarian's teal (174)`); }
  for (const hex of C.VINE.strand.slice(1)) assert.ok(lum(hex) - FLOOR >= 0.1, hex); assert.ok(0.72 * 0.55 * lum(C.VINE.edge) >= 0.1, 'the faintest edge line over the dark');
});

test('the theme has the shape of an act theme, and never uses an enemy hue', () => {
  for (const part of ['shelf', 'lamp']) assert.deepEqual(Object.keys(T[part]).sort(), Object.keys(THEMES[2][part]).sort());
  assert.equal(T.books.length, 12); for (const hex of [...T.books, ...Object.values(T.lamp), ...Object.values(T.shelf), T.wall, T.floor.rug, T.floor.rugLine, C.CONSERVATORY_WING.rug]) if (hex.startsWith('#')) assert.ok(!isEnemyHue(hex), `${hex} belongs to the enemies`);
});
