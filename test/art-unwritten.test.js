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
  ['The Ghostwriter', U.drawGhostwriter, U.drawGhostwriterTell, U.GHOST_STATES, 50, 44, [{}, { word: 'SPIN', phase: 2, borrow: 'clock', range: 78, gone: [true], from: P(10, 20), to: P(300, 90), target: { x: 9, y: 9, r: 40 } }, { cast: 'WALL', phase: 3, from: P(0, 90), to: P(1470, 90), row: { y: 90, dir: -1, gap: 110, gapAt: 700 }, borrow: 'clock', at: P(200, 90), sweep: { x: 200, y: 90, len: 200, bob: 56, from: 2, to: 1 }, bobA: 1.4 },
    { cast: 'RAIN', targets: Array.from({ length: 9 }, (_, i) => ({ x: i * 50, y: 300, r: 32 })) }, { cast: 'SPIN', spin: { safe: 1, half: 0.6 } }, { word: 'HUSH', at: P(0, 0), targets: [P(5, 5)], width: 9 }]],
  ['Typos', U.drawTypos, U.drawTyposTell, U.TYPO_STATES, 13, 36, [{}, { word: 'BITE', reach: 60 }, { word: 'BAT', kind: 'BITE', line: { x0: 100, y0: 200, x1: 200, y1: 260, w: 12 } }, { word: 'BLOT', kind: 'BLOT', mark: { x: 5, y: 5, r: 46 } }, { word: 'BANG', kind: 'BANG', line: { x0: 0, y0: 0, x1: 9, y1: 9 } }, { word: 'SHOUTS', letters: [{ x: 1, y: 1 }, { x: 9, y: 1, gone: true }, { x: 20, y: 5, a: 1, flash: true }, { x: 30, y: 1 }, { x: 40, y: 1 }, { x: 50, y: 1 }] }]],
  ['Red Pen', U.drawPen, U.drawPenTell, U.PEN_STATES, 15, 16, [{}, { from: P(20, 20), to: P(200, 90), width: 9 }]],
  ['Blot', U.drawBlot, U.drawBlotTell, U.BLOT_STATES, 18, 32, [{}, { pool: { x: 9, y: 9, r: 30 } }, { r: 10, to: [P(1, 1), P(90, 9), P(9, 90)] }]],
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
  const L = (o) => U.ghostLettersAt({ x: 700, y: 200, r: 50, state: 'alive', ...o }, ENVS[1]), T = [0, 1, 2, 3, 4, 5, 6].map((i) => P(40 * i, 300 + i)), near = (a, b) => Math.abs(a - b) < 1e-6;
  const down = L({ cast: 'RAIN', targets: T, k: 1 }); assert.equal(down.length, 7); down.forEach((l, i) => assert.ok(near(l.x, T[i].x) && near(l.y, T[i].y) && near(l.z, 0), 'lands on its mark')); L({ cast: 'RAIN', targets: T, k: 0.5 }).forEach((l) => assert.ok(l.z > 60, 'high up before it falls'));
  const row = L({ cast: 'WALL', from: P(0, 295), to: P(1470, 295), row: { axis: 'x', y: 295, dir: 1, gap: 110, gapAt: 400 } }); assert.ok(row.length > 40); for (const l of row) assert.ok(l.y === 295 && l.x > 0 && l.x < 1470 && Math.abs(l.x - 400) >= 55, `not in the gap: ${l.x}`); assert.equal(row.slice(0, 4).map((l) => l.ch).join(''), 'WALL');
  const c = alphaCtx(), red = []; let tx = 0; c.translate = (x) => { tx = x; }; c.roundRect = (x, y, w) => red.push([tx + x, tx + x + w]); U.drawGhostwriterTell(c, { x: 400, y: 200, r: 50, state: 'alive', cast: 'WALL', k: 0.9, t: 0.8, from: P(0, 295), to: P(1470, 295), row: { axis: 'x', y: 295, dir: 1, gap: 110, gapAt: 400 } }, ENVS[1]);
  assert.ok(red.some(([, b]) => b < 345) && red.some(([a]) => a > 455)); for (const [a, b] of red) assert.ok(b <= 345 || a >= 455, `red in the gap: ${a} to ${b}`);
  for (const env of ENVS) for (const t of [0, 0.7, 3]) for (const l of U.ghostLettersAt({ x: 0, y: 0, state: 'alive', cast: 'SPIN', t, k: t / 3.6, spin: { safe: 2, half: 0.6 } }, env)) { const a = Math.atan2(l.y, l.x), d = Math.abs(Math.atan2(Math.sin(a - 2), Math.cos(a - 2))); assert.ok(Math.hypot(l.x, l.y) < 1 || d > 0.6, 'the quiet wedge stays empty'); }
  const w = L({ state: 'write', word: 'WALL', k: 0.5, gone: [false, true] }); assert.deepEqual(w.map((l) => l.gone), [false, true, false, false]); assert.deepEqual(w.map((l) => l.x), [649, 683, 717, 751]); assert.ok(w.every((l) => l.y === 295)); assert.ok(w[0].written === 1 && w[3].written === 0, 'letter by letter'); assert.equal(L({ word: 'SPIN', state: 'idle' }).length, 0);
});

test('the eraser hand stays on the rim, so whoever stands in the circle is never covered', () => {
  for (const [bx, by] of [[500, 200], [100, 420], [620, 420]]) for (const env of ENVS) for (const t of [0.1, 0.3, 0.6, 1.1]) { const spots = [], c = alphaCtx(), m = []; let M = [1, 0, 0, 1, 0, 0]; c.save = () => m.push(M); c.restore = () => { M = m.pop(); };
    c.translate = (x, y) => { const [a, b, d, e, X, Y] = M; M = [a, b, d, e, X + a * x + d * y, Y + b * x + e * y]; }; c.scale = (x, y) => { const [a, b, d, e, X, Y] = M; M = [a * x, b * x, d * y, e * y, X, Y]; }; c.rotate = (r) => { const [a, b, d, e, X, Y] = M, C = Math.cos(r), S = Math.sin(r); M = [a * C + d * S, b * C + e * S, d * C - a * S, e * C - b * S, X, Y]; };
    c.drawImage = (img, x, y, w, h) => { if (w < 60 && h < 60) spots.push([M[0] * (x + w / 2) + M[2] * (y + h / 2) + M[4], M[1] * (x + w / 2) + M[3] * (y + h / 2) + M[5]]); };
    U.drawGhostwriter(c, { x: bx, y: by, r: 50, state: 'erase', t, k: t / 1.2, target: { x: 400, y: 420, r: 75 } }, env); assert.ok(spots.some(([x, y]) => Math.hypot(x - 400, y - 420) < 120), 'the hand is there'); for (const [x, y] of spots) assert.ok(Math.hypot(x - 400, y - 420) > 60, `covers the player at ${x}, ${y}`); }
});

test('a flying letter is one picture, before and after the lights', () => {
  for (const env of ENVS) { const c = alphaCtx(); U.drawLetterPage(c, { x: 5, y: 5, ch: 'W', r: 9, a: 1 }, env); U.drawLetterPageTell(c, { x: 5, y: 5, vx: 9, vy: 120, t: 1 }, env); assert.equal(c.count.drawImage, 2); assert.equal(c.depth, 0); }
});

// ---------------------------------------------------------------- the floor
const COLS = 12, ROWS = 8, room = () => U.makeFloor({ w: COLS * 30, h: ROWS * 30, cell: 30, cols: COLS, rows: ROWS, shelves: [{ x: 60, y: 60, w: 90, h: 30 }] });
const mask = (fn) => ({ step: Uint8Array.from({ length: COLS * ROWS }, (_, i) => fn(i % COLS, (i / COLS) | 0, i)), k: new Float32Array(COLS * ROWS).fill(0.5) });
test('the floor draws any mask, with motion on and off, and k at both ends', () => {
  const r = (i) => { const v = Math.sin(i * 91.7) * 9999; return v - Math.floor(v); }, masks = [() => 0, () => 2, () => 4, () => 3, () => 1, (x, y) => (x + y) % 5, (x, y) => ((x + y) % 2 ? 2 : 0), (x, y) => (x === 3 && y === 3 ? 2 : 0), (x) => (x < 1 ? 2 : 0), (x, y, i) => (r(i) * 5) | 0, (x, y, i) => (r(i + 300) * 5) | 0];
  for (const env of ENVS) { const f = room(); for (const m of masks) for (const k of [0, 0.5, 1, null]) { const s = mask(m), was = s.step.slice(); if (k === null) delete s.k; else s.k.fill(k); const c = alphaCtx(); U.drawFloor(c, f, s, env); U.drawFloorTell(c, f, s, env); assert.equal(c.depth, 0); assert.ok(Math.abs(c.globalAlpha - 1) < 1e-9); assert.deepEqual(s.step, was); assert.ok(c.count.drawImage <= 34, `${c.count.drawImage}`); } }
  assert.equal(stub.calls.nan, 0); assert.deepEqual(U.CELL, { blank: 0, drawing: 1, inked: 2, fading: 3, erased: 4 }, 'the numbers of src/ink.js'); assert.deepEqual([0, 1, 2, 3, 4].map(U.canStand), [false, false, true, true, false]);
});

test('only the cells that change (and their neighbours) are painted again', () => {
  const f = room(), s = mask((x, y) => (x > 2 && x < 9 && y > 1 && y < 6 ? 2 : 0)), draw = () => { U.drawFloor(stub.ctx(), f, s, ENVS[1]); U.drawFloorTell(stub.ctx(), f, s, ENVS[1]); }; draw(); assert.equal(stub.calls.canvases > 0, true); const made = stub.calls.canvases;
  const wiped = () => { const g = f.tiles[0].body.getContext('2d'), n = []; g.clearRect = (...a) => n.push(a); draw(); return n; }; assert.equal(wiped().length, 0, 'nothing changed, nothing painted'); s.k.fill(0.9); assert.equal(wiped().length, 0, 'progress alone paints nothing');
  s.step[3 * COLS + 5] = 3; assert.deepEqual(wiped(), [[120, 60, 90, 90]], 'one box: the cell and the eight round it'); assert.equal(stub.calls.canvases, made, 'no new sheets');
});

test('sheets are copied only where there is something on them', () => {
  const f = room(), c = stub.ctx(), full = mask(() => 2); let area = 0; c.drawImage = (img, a, b, w, h) => { area += w * h; }; U.drawFloor(c, f, full, ENVS[1]); U.drawFloorTell(c, f, full, ENVS[1]); assert.equal(area, 0, 'all inked: nothing to copy');
  U.drawFloor(c, f, mask((x, y) => (x === 1 && y === 1 ? 4 : 2)), ENVS[1]); assert.ok(area > 0 && area < f.w * f.h * 2.25 / 3, 'one hole: one corner');
});

test('every warning of the boss is painted after his body, so he never hides it', () => {
  assert.equal(U.GHOST_SCALE, 0.75); const more = { warnStrike: [{ from: P(100, 200), to: P(500, 200), width: 15 }], warnErase: [{ target: { x: 300, y: 220, r: 75 } }], borrow: [{ borrow: 'inkmaw', at: P(300, 200), target: { x: 300, y: 220, r: 60 } }, { borrow: 'clock', at: P(300, 180), sweep: { x: 300, y: 180, len: 190, bob: 56, from: 2.8, to: 1.9 } }], alive: [{ cast: 'RAIN', targets: [{ x: 300, y: 220, r: 32 }] }, { cast: 'WALL' }, { cast: 'SPIN', t: 0.5 }] };
  const page = (() => { let big = null; const c = stub.ctx(); c.drawImage = (img, x, y, w, h) => { if (!big || w * h > big.a) big = { img, a: w * h }; }; U.drawGhostwriter(c, { x: 0, y: 0, r: 50, state: 'idle' }, ENVS[1]); return big.img; })();
  for (const [state, list] of Object.entries(more)) for (const o of list) for (const k of [0.1, 0.5]) { const c = alphaCtx(); let n = 0, robe = -1, danger = -1; c.drawImage = (img) => { n++; if (img === page) robe = n; }; for (const [m, s] of [['stroke', 'strokeStyle'], ['fill', 'fillStyle']]) c[m] = () => { n++; if (c[s] === U.SIGN.danger) { danger = danger < 0 || danger < robe ? n : danger; } }; U.drawGhostwriterTell(c, { x: 300, y: 200, r: 50, state, k, t: k, ...o }, { time: 1, motion: false, look: P(320, 230) }); assert.ok(robe > 0 && danger > robe, `${state} ${o.cast || o.borrow || ''}: warning ${danger}, body ${robe}`); }
});

test('danger areas leave a window round the player', () => {
  const c = stub.ctx(); let odd = 0; c.clip = (r) => { if (r === 'evenodd') odd++; }; const e = { x: 0, y: 0, r: 50, state: 'warnErase', k: 0.5, target: { x: 200, y: 200, r: 75 } }; U.drawGhostwriterTell(c, e, { time: 0, motion: false, look: P(210, 190) }); assert.ok(odd > 0); const pen = (look) => { odd = 0; U.drawPenTell(c, { x: 0, y: 0, state: 'aim', k: 0.5, from: P(0, 0), to: P(200, 0), width: 12 }, { time: 0, motion: false, look }); return odd; }; assert.ok(pen(P(100, 10)) > 0); assert.equal(pen(P(900, 900)), 0, 'far away: no extra work');
});

test('about to go and being drawn look different from plain floor over the dark, with motion off too', () => {
  const lines = (v) => { const f = room(), c = stub.ctx(); let n = 0; c.stroke = () => { n++; }; const s = mask(() => v); U.drawFloor(stub.ctx(), f, s, ENVS[1]); U.drawFloorTell(c, f, s, ENVS[1]); return n; }; assert.equal(lines(2), 0); assert.ok(lines(3) >= 1 && lines(1) >= 1);
});

test('sign, floor and shelf dressing, scrawl, cover, spine and all five chapters draw', () => {
  for (const env of ENVS) { const c = alphaCtx(); for (const n of [undefined, 0, 0.3, 0.6, 1, 3]) U.drawEraserNoise(c, 0, 0, n, env); U.drawScrawl(c, { x: 1, y: 1 }, env); U.drawScrawlTell(c, { x: 1, y: 1, a: 1, r: 9, t: 0.2 }, env); assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); }
  const g = stub.ctx(); U.paintFloor(g, 900, 500, 2); U.paintPaper(g, 900, 500, [{ x: 100, y: 100, w: 180, h: 60 }], 2); U.paintShelf(g, 0, 0, 180, 60, 2); U.paintShelf(g, 0, 0, 60, 180, 2); assert.equal(g.depth, 0);
  const c = stub.ctx(); U.drawCover(c, 0, 0, 120, 168); U.drawSpine(c, 0, 0, 78, 216); for (let i = 0; i < 5; i++) U.drawChapter(c, i, 0, 0, 240, 150); assert.equal(c.count.drawImage, 7, 'each picture is one drawImage');
  assert.deepEqual(U.CHAPTERS.map((q) => q.name), ['First Page', 'The Margins', 'Crossed Out', 'The Rough Draft', 'The Ghostwriter']); assert.deepEqual(Object.keys(U.UNWRITTEN_ART.pictures), U.CHAPTERS.map((q) => q.id)); U.UNWRITTEN_ART.cover(c, 120, 168); for (const f of Object.values(U.UNWRITTEN_ART.pictures)) f(c); assert.equal(stub.calls.nan, 0);
});

test('every attack has a warning over the dark that differs from the calm pose, with motion off too', () => {
  const signs = (fn, state) => { const c = alphaCtx(); let n = 0; for (const [m, s] of [['stroke', 'strokeStyle'], ['fill', 'fillStyle']]) c[m] = () => { if (c[s] === U.SIGN.danger) n++; }; fn(c, { x: 0, y: 0, state, t: 0.3, k: 0.5, facing: 0, reach: 50, copy: 'dash' }, ENVS[1]); return n; };
  for (const [fn, calm, warns] of [[U.drawGhostwriterTell, ['idle', 'hit', 'open'], ['alive', 'warnStrike', 'warnErase', 'borrow']], [U.drawTyposTell, ['loose', 'drift', 'hit'], ['warn', 'active']], [U.drawPenTell, ['idle', 'hit', 'lifted'], ['aim']], [U.drawBlotTell, ['big', 'small', 'hidden'], ['rise']], [U.drawDraftTell, ['walk', 'hit'], ['warn']]]) { for (const s of calm) assert.equal(signs(fn, s), 0, `${s} shows no danger`); for (const s of warns) assert.ok(signs(fn, s) > 0, `${s} shows danger`); }
});

// ---------------------------------------------------------------- colours
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }, lumOf = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b), lum = (hex) => lumOf(rgb(hex));
/** The same colour under the game's darkness: 80 % of rgb(6, 4, 18), far from any lamp. */
const far = (hex) => lumOf(rgb(hex).map((v, i) => v * 0.2 + [6, 4, 18][i] * 0.8)), ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const BOARD = '#5a4326', { paper, edge, fade, hole, torn } = U.FLOOR;   // a bright board of the inked floor
test('you can see where the floor is: paper against boards, lit and far from any lamp, and an edge that shines over both', () => {
  const lit = ratio(lum(paper), lum(BOARD)), dark = ratio(far(paper), far(BOARD)); console.log('paper against boards, lit:', lit.toFixed(2), 'far from a lamp:', dark.toFixed(2)); assert.ok(lit >= 4); assert.ok(dark >= 1.2);
  for (const hex of [paper, BOARD]) { assert.ok(ratio(lum(edge), far(hex)) >= 8, 'the edge in the dark'); assert.ok(ratio(lum(fade), far(hex)) >= 3.5, 'the red in the dark'); } assert.ok(!isEnemyHue(edge) && isEnemyHue(fade)); assert.ok(lum(paper) < 0.6, 'tired paper, not glare');
});

test('a hole is not mistaken for blank paper or for boards, lit or dark', () => {
  assert.ok(ratio(lum(paper), lum(hole)) >= 6, 'against paper'); assert.ok(ratio(lum(BOARD), lum(hole)) >= 2, 'against boards'); for (const hex of [paper, BOARD, hole]) assert.ok(ratio(lum(torn), far(hex)) >= 8, 'its torn edge in the dark'); assert.ok(!isEnemyHue(torn) && !isEnemyHue(hole));
  const seen = (v) => { const f = room(), g = new Set(); U.drawFloor(stub.ctx(), f, mask(() => 2), ENVS[1]); for (const n of ['body', 'edge']) { const c = f.tiles[0][n].getContext('2d'); for (const m of ['fill', 'stroke']) c[m] = () => g.add(m === 'fill' ? c.fillStyle : c.strokeStyle); } U.drawFloor(stub.ctx(), f, mask((x, y) => (x === 5 && y === 5 ? v : 2)), ENVS[1]); return g; };
  const h = seen(4), b = seen(0); assert.ok(h.has(hole) && h.has(torn)); assert.ok(!b.has(hole) && !b.has(torn));
});

test('monster colours: ink-black with a pale rim, or an enemy hue, or pale; and they stand out on paper and on boards', () => {
  const K = U.COL; for (const hex of [K.typo.word, K.pen.body, K.pen.cap, K.blot.iris, K.draft.tag, K.ghost.quill]) assert.ok(isEnemyHue(hex), hex); for (const hex of [K.ghost.page, K.pen.nib, K.draft.fill, K.ghost.shaft]) assert.ok(lum(hex) > 0.6, hex);
  for (const hex of [K.ghost.ink, K.typo.ink, K.blot.ink]) { assert.ok(ratio(lum(hex), lum(paper)) >= 7, 'ink on paper'); assert.ok(ratio(lum(U.RIM), lum(hex)) >= 7, 'rim round the ink'); } assert.ok(ratio(lum(U.RIM), lum(BOARD)) >= 4, 'rim on boards'); for (const hex of [paper, BOARD]) assert.ok(ratio(lum(U.RIM), far(hex)) >= 6, 'rim in the dark'); assert.ok(!isEnemyHue(U.RIM));
});

test('the theme has the shape of an act theme, and the place never uses an enemy hue', () => {
  const T = U.UNWRITTEN_THEME; for (const part of ['shelf', 'lamp']) assert.deepEqual(Object.keys(T[part]).sort(), Object.keys(THEMES[2][part]).sort());
  assert.equal(T.books.length, 12); for (const hex of [...T.books, ...Object.values(T.lamp), ...Object.values(T.shelf), T.wall, T.floor.rugLine, U.UNWRITTEN_WING.rug, paper, U.FLOOR.pencil, U.FLOOR.rule, edge]) if (hex.startsWith('#')) assert.ok(!isEnemyHue(hex), `${hex} belongs to the enemies`);
});

test('the reveal holds its whole line, untouched, for at least 1.2 s of its 3', async () => {
  const { drawGhostwriter } = await import('../src/art/unwritten.js');
  // boss-ghostwriter.js needs a page, so its two values are read from the source
  const src = (await import('node:fs')).readFileSync(new URL('../src/boss-ghostwriter.js', import.meta.url), 'utf8');
  const GHOSTWRITER = { reveal: +/reveal: ([\d.]+)/.exec(src)[1], note: /note: \['([^']+)', '([^']+)'\]/.exec(src).slice(1) };
  const frame = (t) => {
    const log = [], g = stub.ctx();
    const spy = new Proxy(g, { get: (o, k) => (typeof o[k] === 'function' ? (...a) => { log.push(`${k} ${a.map((v) => (typeof v === 'number' ? v.toFixed(3) : typeof v)).join(' ')}`); return o[k](...a); } : o[k]), set: (o, k, v) => { log.push(`${k}=${typeof v === 'number' ? v.toFixed(3) : v}`); o[k] = v; return true; } });
    drawGhostwriter(spy, { x: 400, y: 200, r: 50, state: 'reveal', t, k: t / GHOSTWRITER.reveal, note: GHOSTWRITER.note }, { time: 0, motion: true, dpr: 2 });
    return log.join('\n');
  };
  frame(0.6);   // builds the page sprite
  const held = frame(0.6);
  assert.ok(held.split('\nstroke ').length - 1 >= GHOSTWRITER.note.join('').replaceAll(' ', '').length, 'every letter is drawn');
  for (let t = 0.7; t <= 1.81; t += 0.1) assert.equal(frame(t), held, `something moves over the words at ${t.toFixed(1)} s`);
});
