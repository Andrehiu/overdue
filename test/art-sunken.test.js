// The Sunken Stacks art (src/art/sunken.js): every draw function runs for every state on a stub canvas, colours keep to their side, and the per-frame cost stays small.
import test from 'node:test';
import assert from 'node:assert/strict';

// ---- stub canvas: counts drawImage and checks save / restore, alpha and numbers; every other call is accepted
let made = 0, pixels = 0;
const finite = (n, what) => { for (const v of n) assert.ok(Number.isFinite(v), `${what} got ${v}`); };
function stubCtx() {
  const alphas = [], c = { drawn: 0, strokes: 0, depth: 0, globalAlpha: 1, save() { c.depth++; alphas.push(c.globalAlpha); }, restore() { c.depth--; assert.ok(c.depth >= 0, 'restore without save'); c.globalAlpha = alphas.pop(); },
    drawImage(img, ...n) { assert.ok(img && img.getContext, 'drawImage needs a canvas'); finite(n, 'drawImage'); assert.ok(c.globalAlpha >= 0 && c.globalAlpha <= 1.0001, `alpha ${c.globalAlpha}`); c.drawn++; }, stroke() { c.strokes++; } };
  for (const m of ['translate', 'rotate', 'scale', 'transform', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse', 'rect', 'fillRect', 'strokeRect', 'clearRect', 'setTransform']) c[m] = (...n) => { finite(n.filter((v) => typeof v !== 'boolean'), m); if (m === 'arc') assert.ok(n[2] >= 0, 'arc radius'); if (m === 'ellipse') assert.ok(n[2] >= 0 && n[3] >= 0, 'ellipse radius'); };
  for (const m of ['beginPath', 'closePath', 'fill', 'clip', 'roundRect', 'fillText', 'setLineDash']) c[m] = () => {};
  return c;
}
globalThis.document = { createElement: () => { made++; const x = stubCtx(), c = { _w0: 0, height: 0, getContext: () => { if (!c.seen) { c.seen = true; pixels += c.width * c.height; } return x; } }; c.width = 0; return c; } };

const S = await import('../src/art/sunken.js');
const { isEnemyHue } = await import('../src/palette.js');
const { plankL, roomDark } = await import('../src/themes.js');

const ENVS = [{ time: 3.7, motion: true, look: { x: 50, y: 80 }, playing: true }, { time: 0, motion: false }];
const clean = (c, what) => { assert.equal(c.depth, 0, `${what}: save and restore match`); assert.equal(c.globalAlpha, 1, `${what}: alpha is put back`); };

test('Old Inkmaw draws in every state, facing, phase, level and motion setting', () => {
  let most = 0, strokes = 0, sprites = 0; const before = made, px0 = pixels;
  for (const flash of [false, true]) {
    for (const state of S.INKMAW_STATES) for (const facing of [0, 1.2, Math.PI / 2, 2.4, Math.PI, -Math.PI / 2]) for (const [phase, level] of [[1, 1], [2, 2], [3, 3], [undefined, undefined], [3, 0]]) for (const t of [0, 0.3, 5]) for (const k of [undefined, 0, 0.5, 1]) for (const env of ENVS) {
      const ctx = stubCtx(), e = { x: 400, y: 300, r: 46, state, t, k, facing, phase, level, flash, targets: [1, 2, 3, 4, 5].map((i) => ({ x: i * 50, y: 90, r: 34 })) }, was = JSON.stringify(e);
      S.drawInkmaw(ctx, e, env); S.drawInkmawTell(ctx, e, env); clean(ctx, state); if (!flash) { most = Math.max(most, ctx.drawn); strokes = Math.max(strokes, ctx.strokes); }
      delete e._dir; assert.equal(JSON.stringify(e), was, 'the art never changes the boss');
    }
    if (!flash) { sprites = made - before; console.log(`Old Inkmaw: ${sprites} sprites, ${((pixels - px0) * 4 / 1048576).toFixed(1)} MB, at most ${most} drawImage and ${strokes} strokes a frame`); }
  }
  console.log(`+${made - before - sprites} white hit flashes`);
  assert.ok(most <= S.COST.inkmaw, `needs ${most} drawImage`);
  const n = made; for (const state of S.INKMAW_STATES) S.drawInkmaw(stubCtx(), { x: 0, y: 0, r: 46, state, t: 1, facing: 0, phase: 3 }, ENVS[0]); assert.equal(made, n, 'nothing is rebuilt after the first use');
});

test('Inkmaw takes the places the game gives him, and falls back when they are missing', () => {
  for (const e of [{ x: 0, y: 0 }, { x: 0, y: 0, state: 'nonsense' }, { x: 9, y: 9, state: 'under', path: [{ x: 9, y: 9 }, { x: 0, y: 4 }] }, { x: 9, y: 9, state: 'lunge', k: 0.4, base: { x: 0, y: 0 } }, { x: 9, y: 9, state: 'warnSweep', tail: { x: 50, y: 50 }, sweepR: 150, arc: 0.8, coils: [{ x: 1, y: 1, s: 1 }] }])
    for (const env of [...ENVS, { time: 1, motion: true, player: { x: 3, y: 3 } }]) { const c = stubCtx(); S.drawInkmaw(c, { ...e }, env); S.drawInkmawTell(c, { ...e }, env); clean(c, e.state); }
});

test('every attack has a warning over the dark that the calm pose does not have', () => {
  const n = (state) => { const c = stubCtx(); S.drawInkmawTell(c, { x: 0, y: 0, r: 46, state, t: 0.3, k: 0.5, facing: 0, targets: [{ x: 1, y: 1 }] }, ENVS[1]); return c.drawn + c.strokes; };
  for (const w of ['warnLunge', 'warnSweep', 'warnSpit']) assert.ok(n(w) > n('up'), w);
  const rise = (k) => { const c = stubCtx(); S.drawInkmawTell(c, { x: 0, y: 0, r: 46, state: 'rise', k, facing: 0 }, ENVS[1]); return c.strokes; };
  assert.ok(rise(S.SURFACE - 0.05) > 0, 'a ring before he surfaces'); assert.equal(rise(S.SURFACE + 0.05), 0, 'no ring once he is out');
});

test('ink pools and globs draw through their whole life', () => {
  for (const env of ENVS) for (const k of [0, 0.5, 0.9, 1, 2]) { const c = stubCtx(); S.drawInkPool(c, { x: 5, y: 5, r: 34, t: k, k }, env); S.drawInkPoolTell(c, { x: 5, y: 5, r: 34, k }, env); S.drawInkGlob(c, { x0: 0, y0: 0, x: 90, y: 40, k }, env); clean(c, `pool ${k}`); }
});

// a room of 49 x 23 cells with two shelves and an island that never floods
const cols = 49, rows = 23, cell = 30, depth = new Uint8Array(cols * rows), solid = new Uint8Array(cols * rows);
for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const i = y * cols + x, q = Math.hypot(x - 20, (y - 11) * 2); depth[i] = Math.hypot(x - 40, y - 11) < 3 ? 0 : q < 9 ? 1 : q < 18 ? 2 : 3; solid[i] = (y === 5 || y === 6) && x > 8 && x < 17 ? 1 : 0; }
const room = () => S.makeTide({ w: 1470, h: 679, cell, cols, rows, depth, solid });

test('the tide draws at every level, rising, falling and still', () => {
  const tide = room(), before = made, px0 = pixels, t0 = performance.now(); let most = 0;
  for (const level of [0, 1, 2, 3]) for (const dir of [-1, 0, 1]) for (const k of [undefined, 0, 0.5, 1]) for (const noise of [0, 0.4, 1]) for (const env of ENVS) {
    const c = stubCtx(), s = { level, dir, k, noise }; S.drawTide(c, tide, s, env); S.drawTideTell(c, tide, s, env); most = Math.max(most, c.drawn - 0); S.drawTideGauge(c, 10, 10, s, env); S.drawWade(c, { x: 1, y: 1, r: 16 }, level, env); clean(c, `tide ${level} ${dir}`);
  }
  console.log(`tide: ${made - before} sprites and sheets, ${((pixels - px0) * 4 / 1048576).toFixed(1)} MB for all levels of one room, at most ${most} drawImage a frame, built in ${(performance.now() - t0).toFixed(0)} ms on the stub`);
  assert.ok(most <= S.COST.tide, `needs ${most}`);
  const n = made; S.drawTide(stubCtx(), tide, { level: 2, dir: 1, k: 0.5 }, ENVS[0]); assert.equal(made, n, 'nothing is rebuilt after the first use');
});

test('the water edge follows the cells: closed lines, wet inside, dry outside, more water at each level', () => {
  const tide = room(); for (const l of [1, 2, 3]) S.drawTide(stubCtx(), tide, { level: l }, ENVS[1]);
  const inside = (l, x, y) => { let on = false; for (const p of tide.loops[l]) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) on = !on; } return on; };
  let last = 0;
  for (const l of [1, 2, 3]) {
    for (const p of tide.loops[l]) assert.ok(Math.hypot(p[0][0] - p.at(-1)[0], p[0][1] - p.at(-1)[1]) < 12, 'a closed line');
    let wet = 0, wrong = 0, all = 0; for (let y = 1; y < rows - 1; y++) for (let x = 1; x < cols - 1; x++) { const i = y * cols + x; if (solid[i]) continue; const want = depth[i] > 0 && depth[i] <= l, got = inside(l, (x + 0.5) * cell, (y + 0.5) * cell); all++; if (want !== got) wrong++; if (got) wet++; }
    console.log(`level ${l}: ${wet} of ${all} cells wet, ${wrong} cell centres differ from the game's cells`);
    assert.ok(wrong / all < 0.02, `level ${l}: ${wrong} cells drawn on the wrong side of the edge`); assert.ok(wet > last); last = wet;
  }
  const dry = S.makeTide({ w: 300, h: 300, cell, cols: 10, rows: 10, depth: new Uint8Array(100), solid: new Uint8Array(100) }), c = stubCtx(); S.drawTide(c, dry, { level: 3 }, ENVS[0]); S.drawTideTell(c, dry, { level: 0, dir: 1, k: 0.5 }, ENVS[0]); clean(c, 'a room that never floods');
});

test('coin, eel and boat draw in every state they have today', () => {
  const base = [{}, { flash: 1 }, { elite: true }, { elite: true, shootT: 0.2 }, { stun: 1 }, { vs: 1.2, size: 0.6 }];
  const CAST = [['coin', S.drawCoin, S.drawCoinTell, [{}]], ['eel', S.drawEel, S.drawEelTell, [{}, { ph: 'under', phT: 1 }, { ph: 'rise', phT: 0.3 }, { ph: 'up', phT: 0.8 }, { ph: 'up', phT: 0.2, fired: true }, { ph: 'dive', phT: 0.2 }]], ['boat', S.drawBoat, S.drawBoatTell, [{}, { dropT: 3 }, { dropT: 0.3 }, { dropFlash: 0.2 }]]];
  for (const [name, draw, tell, states] of CAST) {
    const before = made; let most = 0;
    for (const a of base) for (const b of states) for (const t of [0, 0.4, 2.2]) for (let i = 0; i < 8; i++) for (const motion of [true, false]) { const c = stubCtx(), e = { x: 100, y: 100, t, ...a, ...b }, was = JSON.stringify(e), n = i * Math.PI / 4; draw(c, e, { time: t, motion, player: { x: 100 + Math.cos(n) * 90, y: 100 + Math.sin(n) * 90 }, playing: true }); tell(c, e, { time: t, motion, player: { x: 0, y: 0 } }); clean(c, name); assert.equal(JSON.stringify(e), was); most = Math.max(most, c.drawn); }
    console.log(`${name}: ${made - before} sprites with every elite, outline and flash, at most ${most} drawImage`); assert.ok(most <= S.COST.small, `${name} needs ${most}`);
  }
});

const px = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]), ratio = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)); }
const stone = hsl(196, 9, plankL(22)), under = [stone]; S.WATER.tint.forEach((t, i) => under.push(mix(under[i], px(t), S.WATER.alpha[i])));

test('enemies keep to the enemy hues, and the water and gauge never use them', () => {
  for (const [who, cols] of Object.entries(S.COL)) if (!['inkmaw', 'books'].includes(who)) for (const [n, hex] of Object.entries(cols)) assert.ok(isEnemyHue(hex) || L(px(hex)) > 0.7, `${who}.${n} ${hex}`);
  for (const hex of [...S.WATER.tint, S.WATER.line, S.WATER.foam, S.WATER.under, S.WATER.rise, S.WATER.fall]) assert.ok(!isEnemyHue(hex), `${hex} belongs to the enemies`);
});

test('bodies, pages and coins stand out from the dry floor by the game\'s margin, and from every depth of water', () => {
  const things = { inkmaw: S.COL.inkmaw.body, inkmawBelly: S.COL.inkmaw.belly, eel: S.COL.eel.body, boat: S.COL.boat.paper, coin: S.COIN.face, page: '#ff3b4e' };
  for (const [n, hex] of Object.entries(things)) {
    const c = px(hex), d = L(c) - L(stone); assert.ok(d >= 0.1, `${n} on the dry floor: ${d.toFixed(3)}`);
    under.forEach((w, i) => { const dist = Math.hypot(...c.map((v, j) => v - w[j])); console.log(`${n} at ${S.TIDE_LEVELS[i]}: lum ${(L(c) - L(w)).toFixed(3)}, colour distance ${dist.toFixed(0)}`); assert.ok(dist >= 90, `${n} at level ${i}: ${dist.toFixed(0)}`); assert.ok(L(c) - L(w) >= 0.1, `${n} against the water at level ${i}: ${(L(c) - L(w)).toFixed(3)}`); });
  }
  under.slice(1).forEach((w, i) => { const e = ratio(px(S.WATER.line), w); assert.ok(e >= 3, `edge line at level ${i + 1}: ${e.toFixed(1)}`); });
});

test('far from any light the eyes, his head, the warnings and the water edge still read', () => {
  const dim = (c) => mix(c, [6, 4, 18], roomDark('sunken')), floor = L(dim(under[3]));   // as dark as renderLights() makes it
  for (const [n, c, min] of [['eyes', px(S.SIGN.eye), 0.1], ['head', mix(dim(px(S.COL.inkmaw.body)), px(S.COL.inkmaw.body), S.DIM_LIFT), 0.02], ['danger', px(S.SIGN.danger), 0.1], ['shape under water', mix(dim(px(S.COL.inkmaw.body)), px(S.COL.inkmaw.wake), S.UNDER_LIFT), 0.02], ['edge', mix(dim(px(S.WATER.line)), px(S.WATER.line), S.EDGE_LIFT), 0.1]]) { const d = L(c) - floor; console.log(`dim ${n}: +${d.toFixed(3)}`); assert.ok(d >= min, `${n}: ${d.toFixed(3)}`); }
});
test('the water\'s edge line leaves Old Inkmaw out in every pose above water', () => {
  const o = room(), paint = (fig, level, dir) => { const c = stubCtx(); c.canvas = { width: 900 }; c.getTransform = () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }); c.setTransform = () => {}; S.drawTideTell(c, o, { level, dir, k: 0.5 }, { time: 1, motion: false }, fig); clean(c, fig?.state); return c.drawn; };
  for (const [level, dir] of [[2, 0], [2, 1], [3, -1]]) for (const state of S.INKMAW_STATES) for (const facing of [0, 2.4]) {
    const fig = { x: 300, y: 300, r: 46, state, facing, phase: 2, t: 0.6, k: 0.95, base: state === 'lunge' ? { x: 200, y: 180 } : undefined }, more = paint(fig, level, dir) - paint(null, level, dir);
    assert.equal(more > 0, !['under', 'defeated', 'stuck', 'dive'].includes(state), `${state} at ${level}/${dir}: ${more} more copies`);
  }
});
