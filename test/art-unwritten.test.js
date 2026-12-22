// The Unwritten art (src/art/unwritten.js): every draw function runs for every state on a stub canvas, the floor repaints only what changed, colours keep to their side, and the per-frame cost stays small.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';

const stub = stubCanvas();
const U = await import('../src/art/unwritten.js');
const { isEnemyHue } = await import('../src/palette.js');
const { THEMES } = await import('../src/themes.js');

const P = (x, y) => ({ x, y });
const CAST = [   // name, draw, tell, states, r, most drawImage per frame (body + tell), extra inputs
  ['The Ghostwriter', U.drawGhostwriter, U.drawGhostwriterTell, U.GHOST_STATES, 50, 44, [{}, { word: 'SPIN', phase: 2, borrow: 'clock', range: 78, gone: [true], from: P(10, 20), to: P(300, 90), target: { x: 9, y: 9, r: 40 } }, { word: 'RUN', phase: 3, from: P(400, 90), to: P(20, 90), at: P(200, 90) }, { word: 'HUSH', at: P(0, 0), targets: [P(5, 5)], width: 9, note: ['A', 'B'] }]],
  ['Typos', U.drawTypos, U.drawTyposTell, U.TYPO_STATES, 13, 36, [{}, { word: 'BITE', reach: 60 }, { word: 'SHOUTS', letters: [{ x: 1, y: 1 }, { x: 9, y: 1, gone: true }, { x: 20, y: 5, a: 1, flash: true }, { x: 30, y: 1 }, { x: 40, y: 1 }, { x: 50, y: 1 }] }]],
  ['Red Pen', U.drawPen, U.drawPenTell, U.PEN_STATES, 15, 16, [{}, { from: P(20, 20), to: P(200, 90), width: 9 }]],
  ['Blot', U.drawBlot, U.drawBlotTell, U.BLOT_STATES, 18, 32, [{}, { r: 10, to: [P(1, 1), P(90, 9), P(9, 90)] }]],
  ['First Draft', U.drawDraft, U.drawDraftTell, U.DRAFT_STATES, 14, 12, [{}, { copy: 'dash', range: 80 }, { copy: 'throw', range: 0 }]],
];
const ENVS = [{ time: 3.7, motion: true, look: { x: 50, y: 80 } }, { time: 0, motion: false }];
/** The stub does not bring alpha back in restore(); a real canvas does, so the alpha checks need it. */
function alphaCtx() { const c = stub.ctx(), save = c.save, restore = c.restore, was = []; c.globalAlpha = 1; c.save = () => { was.push(c.globalAlpha); save(); }; c.restore = () => { c.globalAlpha = was.pop(); restore(); }; return c; }
/** Every state x facing x time x progress x flash x motion x inputs. Returns the most drawImage calls in one frame. */
function sweep(draw, tell, states, r, extras) {
  let most = 0;
  for (const state of states) for (const facing of [0, Math.PI, -Math.PI / 2, 0.6]) for (const t of [0, 0.1, 0.6, 5]) for (const k of [undefined, 0, 0.3, 0.6, 0.8, 1]) for (const flash of [false, true]) for (const env of ENVS) for (const more of extras) {
    const ctx = alphaCtx(), e = { x: 100, y: 200, r, state, t, k, facing, flash, ...more }, was = JSON.stringify(e);
    draw(ctx, e, env); tell(ctx, e, env); most = Math.max(most, ctx.count.drawImage);
    assert.equal(ctx.depth, 0, `${state}: save and restore match`); assert.ok(Math.abs(ctx.globalAlpha - 1) < 1e-9, `${state}: alpha is put back`); delete e._dir; assert.equal(JSON.stringify(e), was, 'the art never changes the enemy');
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
  for (const [, draw, tell] of CAST) for (const e of [{ x: 0, y: 0 }, { x: 0, y: 0, state: 'nonsense', phase: 9, borrow: 'nonsense', copy: 'nonsense', word: 'A' }]) { draw(stub.ctx(), { ...e }, ENVS[0]); tell(stub.ctx(), { ...e }, ENVS[1]); }
  assert.equal(stub.calls.nan, 0);
});

test('the red pen writes exactly along the line the game asks for', () => {
  const e = { x: 5, y: 5, r: 15, from: P(20, 30), to: P(220, 130) }; for (const [k, p] of [[0, e.from], [0.5, P(120, 80)], [1, e.to]]) assert.deepEqual(U.penAt({ ...e, state: 'strike', k }), p); assert.deepEqual(U.penAt({ ...e, state: 'lifted' }), e.to);
});

test('the words of the Ghostwriter go where the game says', () => {
  const at = P(100, 100), L = (o) => U.ghostLettersAt({ x: 0, y: 0, r: 50, at, state: 'alive', ...o }, ENVS[1]), T = [0, 1, 2, 3].map((i) => P(40 * i, 300 + i));
  L({ word: 'FALL', targets: T, k: 1 }).forEach((l, i) => { assert.ok(Math.hypot(l.x - T[i].x, l.y - T[i].y) < 1e-6 && l.z < 1e-6 && l.hit); }); L({ word: 'FALL', targets: T, k: 0.4 }).forEach((l) => assert.ok(l.z > 60 && !l.hit, 'high up before it falls'));
  for (const l of L({ word: 'SPIN', range: 78, k: 0.6 })) assert.ok(Math.abs(Math.hypot(l.x - 100, l.y - 100) - 78) < 1e-6); for (const [from, to] of [[P(0, 50), P(400, 50)], [P(400, 50), P(0, 50)]]) { const w = L({ word: 'RUN', from, to, k: 1 }); assert.ok(w.some((l) => Math.abs(l.x - to.x) < 1e-6)); for (const l of w) assert.ok(l.x >= -1e-6 && l.x <= 400 + 1e-6 && l.y === 50, `on the line: ${l.x}`); }
  assert.deepEqual(L({ word: 'RUN', gone: [false, true] }).map((l) => l.gone), [false, true, false]); assert.equal(L({ word: 'RUN', state: 'idle' }).length, 0); const w = L({ word: 'RUN', state: 'write', k: 0.5 }).map((l) => l.written); assert.ok(w[0] === 1 && w[1] > 0 && w[1] < 1 && w[2] === 0, 'letter by letter');
});

// ---------------------------------------------------------------- the floor
const COLS = 12, ROWS = 8, room = () => U.makeFloor({ w: COLS * 30, h: ROWS * 30, cell: 30, cols: COLS, rows: ROWS, shelves: [{ x: 60, y: 60, w: 90, h: 30 }] });
const mask = (fn) => ({ step: Uint8Array.from({ length: COLS * ROWS }, (_, i) => fn(i % COLS, (i / COLS) | 0, i)), k: new Float32Array(COLS * ROWS).fill(0.5) });
test('the floor draws any mask, with motion on and off, and k at both ends', () => {
  const r = (i) => { const v = Math.sin(i * 91.7) * 9999; return v - Math.floor(v); }, masks = [() => 0, () => 2, () => 4, () => 3, () => 1, (x, y) => (x + y) % 5, (x, y) => ((x + y) % 2 ? 2 : 0), (x, y) => (x === 3 && y === 3 ? 2 : 0), (x) => (x < 1 ? 2 : 0), (x, y, i) => (r(i) * 5) | 0, (x, y, i) => (r(i + 300) * 5) | 0];
  for (const env of ENVS) { const f = room(); for (const m of masks) for (const k of [0, 0.5, 1, null]) { const s = mask(m), was = s.step.slice(); if (k === null) delete s.k; else s.k.fill(k); const c = alphaCtx(); U.drawFloor(c, f, s, env); U.drawFloorTell(c, f, s, env); assert.equal(c.depth, 0); assert.ok(Math.abs(c.globalAlpha - 1) < 1e-9); assert.deepEqual(s.step, was); assert.ok(c.count.drawImage <= 34, `${c.count.drawImage}`); } }
  assert.equal(stub.calls.nan, 0); assert.deepEqual([0, 1, 2, 3, 4].map(U.canStand), [false, false, true, true, false]);
});

test('only the cells that change (and their neighbours) are painted again', () => {
  const f = room(), s = mask((x, y) => (x > 2 && x < 9 && y > 1 && y < 6 ? 2 : 0)), draw = () => { U.drawFloor(stub.ctx(), f, s, ENVS[1]); U.drawFloorTell(stub.ctx(), f, s, ENVS[1]); }; draw(); assert.equal(stub.calls.canvases > 0, true); const made = stub.calls.canvases;
  const wiped = () => { const g = f.body.getContext('2d'), n = []; g.clearRect = (...a) => n.push(a); draw(); return n; }; assert.equal(wiped().length, 0, 'nothing changed, nothing painted'); s.k.fill(0.9); assert.equal(wiped().length, 0, 'progress alone paints nothing');
  s.step[3 * COLS + 5] = 3; const n = wiped(); assert.equal(n.length, 9); for (const [x, y, w] of n) assert.ok(w === 30 && Math.abs(x / 30 - 5) <= 1 && Math.abs(y / 30 - 3) <= 1); assert.equal(stub.calls.canvases, made, 'no new sheets');
});

test('about to go and being drawn look different from plain floor over the dark, with motion off too', () => {
  const lines = (v) => { const f = room(), c = stub.ctx(); let n = 0; c.stroke = () => { n++; }; const s = mask(() => v); U.drawFloor(stub.ctx(), f, s, ENVS[1]); U.drawFloorTell(c, f, s, ENVS[1]); return n; }; assert.equal(lines(2), 0); assert.ok(lines(3) >= 2 && lines(1) >= 1);
});

test('sign, floor and shelf dressing, scrawl, cover, spine and all five chapters draw', () => {
  for (const env of ENVS) { const c = alphaCtx(); for (const n of [undefined, 0, 0.3, 0.6, 1, 3]) U.drawEraserNoise(c, 0, 0, n, env); U.drawScrawl(c, { x: 1, y: 1 }, env); U.drawScrawlTell(c, { x: 1, y: 1, a: 1, r: 9, t: 0.2 }, env); assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); }
  const g = stub.ctx(); U.paintFloor(g, 900, 500, 2); U.paintPaper(g, 900, 500, [{ x: 100, y: 100, w: 180, h: 60 }], 2); U.paintShelf(g, 0, 0, 180, 60, 2); U.paintShelf(g, 0, 0, 60, 180, 2); assert.equal(g.depth, 0);
  const c = stub.ctx(); U.drawCover(c, 0, 0, 120, 168); U.drawSpine(c, 0, 0, 78, 216); for (let i = 0; i < 5; i++) U.drawChapter(c, i, 0, 0, 240, 150); assert.equal(c.count.drawImage, 7, 'each picture is one drawImage');
  assert.deepEqual(U.CHAPTERS.map((q) => q.name), ['First Page', 'The Margins', 'Crossed Out', 'The Rough Draft', 'The Ghostwriter']); assert.deepEqual(Object.keys(U.UNWRITTEN_ART.pictures), U.CHAPTERS.map((q) => q.id)); U.UNWRITTEN_ART.cover(c, 120, 168); for (const f of Object.values(U.UNWRITTEN_ART.pictures)) f(c); assert.equal(stub.calls.nan, 0);
});

test('every attack has a warning over the dark that differs from the calm pose, with motion off too', () => {
  const signs = (fn, state) => { const c = alphaCtx(); let n = 0; for (const [m, s] of [['stroke', 'strokeStyle'], ['fill', 'fillStyle']]) c[m] = () => { if (c[s] === U.SIGN.danger) n++; }; fn(c, { x: 0, y: 0, state, t: 0.3, k: 0.5, facing: 0, reach: 50, copy: 'dash' }, ENVS[1]); return n; };
  for (const [fn, calm, warns] of [[U.drawGhostwriterTell, ['idle', 'hit', 'open'], ['write', 'warnStrike', 'warnErase', 'borrow']], [U.drawTyposTell, ['loose', 'drift', 'hit'], ['warn', 'active']], [U.drawPenTell, ['idle', 'hit', 'lifted'], ['aim']], [U.drawBlotTell, ['big', 'small', 'hidden'], ['rise']], [U.drawDraftTell, ['walk', 'hit'], ['warn']]]) { for (const s of calm) assert.equal(signs(fn, s), 0, `${s} shows no danger`); for (const s of warns) assert.ok(signs(fn, s) > 0, `${s} shows danger`); }
});

// ---------------------------------------------------------------- colours
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }, lumOf = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b), lum = (hex) => lumOf(rgb(hex));
/** The same colour under the game's darkness: 80 % of rgb(6, 4, 18), far from any lamp. */
const far = (hex) => lumOf(rgb(hex).map((v, i) => v * 0.2 + [6, 4, 18][i] * 0.8)), ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const BOARD = '#5a4326', { paper, edge, fade } = U.FLOOR;   // a bright board of the inked floor
test('you can see where the floor is: paper against boards, lit and far from any lamp, and an edge that shines over both', () => {
  const lit = ratio(lum(paper), lum(BOARD)), dark = ratio(far(paper), far(BOARD)); console.log('paper against boards, lit:', lit.toFixed(2), 'far from a lamp:', dark.toFixed(2)); assert.ok(lit >= 4); assert.ok(dark >= 1.2);
  for (const hex of [paper, BOARD]) { assert.ok(ratio(lum(edge), far(hex)) >= 8, 'the edge in the dark'); assert.ok(ratio(lum(fade), far(hex)) >= 3.5, 'the red in the dark'); } assert.ok(!isEnemyHue(edge) && isEnemyHue(fade)); assert.ok(lum(paper) < 0.6, 'tired paper, not glare');
});

test('monster colours: ink-black with a pale rim, or an enemy hue, or pale; and they stand out on paper and on boards', () => {
  const K = U.COL; for (const hex of [K.typo.word, K.pen.body, K.pen.cap, K.blot.iris, K.draft.tag, K.ghost.quill]) assert.ok(isEnemyHue(hex), hex); for (const hex of [K.ghost.page, K.pen.nib, K.draft.fill, K.ghost.shaft]) assert.ok(lum(hex) > 0.6, hex);
  for (const hex of [K.ghost.ink, K.typo.ink, K.blot.ink]) { assert.ok(ratio(lum(hex), lum(paper)) >= 7, 'ink on paper'); assert.ok(ratio(lum(U.RIM), lum(hex)) >= 7, 'rim round the ink'); } assert.ok(ratio(lum(U.RIM), lum(BOARD)) >= 4, 'rim on boards'); for (const hex of [paper, BOARD]) assert.ok(ratio(lum(U.RIM), far(hex)) >= 6, 'rim in the dark'); assert.ok(!isEnemyHue(U.RIM));
});

test('the theme has the shape of an act theme, and the place never uses an enemy hue', () => {
  const T = U.UNWRITTEN_THEME; for (const part of ['shelf', 'lamp']) assert.deepEqual(Object.keys(T[part]).sort(), Object.keys(THEMES[2][part]).sort());
  assert.equal(T.books.length, 12); for (const hex of [...T.books, ...Object.values(T.lamp), ...Object.values(T.shelf), T.wall, T.floor.rugLine, U.UNWRITTEN_WING.rug, paper, U.FLOOR.pencil, U.FLOOR.rule, edge]) if (hex.startsWith('#')) assert.ok(!isEnemyHue(hex), `${hex} belongs to the enemies`);
});
