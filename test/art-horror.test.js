// The Horror art (src/art/horror.js): every draw function runs for every state on a stub canvas, colours keep to the enemy hues, and the per-frame cost stays small.
import test from 'node:test';
import assert from 'node:assert/strict';

// ---- stub canvas: counts drawImage and checks save / restore; every other call is accepted
let made = 0;
function stubCtx() {
  const alphas = [];
  const c = { drawn: 0, depth: 0, globalAlpha: 1, save() { c.depth++; alphas.push(c.globalAlpha); }, restore() { c.depth--; assert.ok(c.depth >= 0, 'restore without save'); c.globalAlpha = alphas.pop(); },
    drawImage(img, ...n) { assert.ok(img && img.getContext, 'drawImage needs a canvas'); finite(n, 'drawImage'); c.drawn++; }, createLinearGradient: grad, createRadialGradient: grad };
  function grad(...n) { finite(n, 'gradient'); return { addColorStop(k, col) { assert.ok(k >= 0 && k <= 1 && typeof col === 'string'); } }; }
  for (const m of ['translate', 'rotate', 'scale', 'transform', 'moveTo', 'lineTo', 'quadraticCurveTo', 'bezierCurveTo', 'arc', 'ellipse', 'rect', 'fillRect', 'strokeRect']) c[m] = (...n) => { finite(n.filter((v) => typeof v !== 'boolean'), m); if (m === 'arc') assert.ok(n[2] >= 0, 'arc radius'); if (m === 'ellipse') assert.ok(n[2] >= 0 && n[3] >= 0, 'ellipse radius'); };
  for (const m of ['beginPath', 'closePath', 'fill', 'stroke', 'clip', 'roundRect', 'fillText', 'strokeText']) c[m] = () => {};
  return c;
}
function finite(n, what) { for (const v of n) assert.ok(Number.isFinite(v), `${what} got ${v}`); }
globalThis.document = { createElement: () => { made++; const x = stubCtx(); return { width: 0, height: 0, getContext: () => x }; } };

const H = await import('../src/art/horror.js');
const { isEnemyHue } = await import('../src/palette.js');
const { THEMES, plankL, roomDark } = await import('../src/themes.js');

const CAST = [
  ['The Quiet One', H.drawQuietOne, H.drawQuietTell, H.QUIET_STATES, 16], ['Squeaker', H.drawSqueaker, H.drawSqueakerTell, H.SQUEAKER_STATES, 10], ['Long Arm', H.drawLongArm, H.drawArmTell, H.ARM_STATES, 11],
  ['Whisperer', H.drawWhisperer, H.drawWhisperTell, H.WHISPER_STATES, 14], ['Mort Script', H.drawMort, H.drawMortTell, H.MORT_STATES, 34],
];
const FACINGS = [0, Math.PI / 2, Math.PI, -Math.PI / 2], ENVS = [{ time: 3.7, motion: true, look: { x: 50, y: 80 } }, { time: 0, motion: false }];
/** Every state x facing x time x progress x flash x motion. Returns the most drawImage calls one figure needs in a frame. */
function sweep(draw, tell, states, r, flashes = [false, true]) {
  let most = 0;
  for (const state of states) for (const facing of FACINGS) for (const t of [0, 0.1, 0.6, 5]) for (const k of [undefined, 0, 0.5, 1]) for (const flash of flashes) for (const env of ENVS) {
    const ctx = stubCtx(), e = { x: 100, y: 200, r, state, t, k, facing, flash, prev: states[0] };
    draw(ctx, e, env); tell(ctx, e, env); most = Math.max(most, ctx.drawn);
    assert.equal(ctx.depth, 0, `${state}: save and restore match`); assert.equal(ctx.globalAlpha, 1, `${state}: alpha is put back`);
    assert.deepEqual([e.x, e.y, e.r, e.state, e.t], [100, 200, r, state, t], 'the art never changes the enemy');
  }
  return most;
}

test('every monster draws in every state, facing and motion setting', () => {
  let total = 0;
  for (const [name, draw, tell, states, r] of CAST) {
    const before = made, normal = sweep(draw, tell, states, r, [false]), sprites = made - before; sweep(draw, tell, states, r, [true]);
    total += made - before; console.log(`${name}: ${sprites} sprites (+${made - before - sprites} hit flashes), at most ${normal} drawImage a frame`);
    assert.ok(normal <= 21, `${name} needs ${normal} drawImage calls`);
    const cached = made; sweep(draw, tell, states, r); assert.equal(made, cached, `${name}: nothing is rebuilt after the first use`);
  }
  console.log(`all monsters: ${total} sprites if every pose, facing and flash is seen`);
});

test('missing or unknown fields fall back instead of throwing', () => {
  for (const [, draw, tell, states] of CAST) for (const e of [{ x: 0, y: 0 }, { x: 0, y: 0, state: 'nonsense', prev: 'nonsense' }]) { assert.ok(states.length); draw(stubCtx(), { ...e }, ENVS[0]); tell(stubCtx(), { ...e }, ENVS[1]); }
});

test('footprints, lamp flicker, cover, spine and all five chapters draw', () => {
  for (const env of ENVS) for (const k of [0, 0.01, 0.5, 1, 2]) for (const side of [1, -1]) { const c = stubCtx(); H.drawFootprint(c, { x: 1, y: 2, angle: 1, side, k }, env); H.drawLampFlicker(c, { x: 5, y: 5, k }, env); assert.equal(c.depth, 0); assert.equal(c.globalAlpha, 1); }
  const c = stubCtx(); H.drawCover(c, 0, 0, 120, 168); H.drawSpine(c, 0, 0, 78, 216); assert.equal(H.CHAPTERS.length, 5);
  for (let i = 0; i < 5; i++) H.drawChapter(c, i, 0, 0, 240, 150);
  assert.equal(c.drawn, 7, 'each picture is one drawImage');
});

test('every attack has a warning drawn over the dark, and it differs from the calm pose', () => {
  const calls = (fn, state) => { const c = stubCtx(); let n = 0; for (const m of ['stroke', 'fill', 'fillRect']) { const f = c[m]; c[m] = (...a) => { n++; f(...a); }; } fn(c, { x: 0, y: 0, state, t: 0.3, k: 0.5, facing: 0 }, ENVS[1]); return n + c.drawn; };
  for (const [fn, calm, warns] of [[H.drawQuietTell, 'wander', ['notice', 'reach']], [H.drawSqueakerTell, 'idle', ['warn']], [H.drawArmTell, 'hidden', ['warn']], [H.drawWhisperTell, 'idle', ['fill1', 'fill2', 'fill3']], [H.drawMortTell, 'idle', ['warnQuill', 'warnCape', 'warnPages']]])
    for (const w of warns) assert.ok(calls(fn, w) > calls(fn, calm), w);
});

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }

test('monster colours are enemy hues, brighter than the floor by the game\'s margin', () => {
  for (const [who, cols] of Object.entries(H.COL)) if (who !== 'mort') for (const [n, hex] of Object.entries(cols)) assert.ok(isEnemyHue(hex) || lum(hex) > 0.7, `${who}.${n} ${hex}`);
  const floor = lum(hsl(H.HORROR_WING.floorHue, 18, plankL(23))), C = H.COL; let worst = 1;
  for (const [n, hex] of Object.entries({ quietCoat: C.quiet.coat, quietFace: C.quiet.skin, squeaker: C.squeaker.body, sleeve: C.arm.sleeve, hand: C.arm.hand, whisper: C.whisper.bubble, mortCape: C.mort.cape, mortFace: C.mort.skin })) { const d = lum(hex) - floor; worst = Math.min(worst, d); assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
  console.log('worst Horror body minus brightest plank:', worst.toFixed(3));
});

test('The Quiet One still stands out far from any light: eyes, face and rim keep the margin', () => {
  const px = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const dim = (c) => mix(c, [6, 4, 18], roomDark('horror')), floor = L(dim(px(hsl(H.HORROR_WING.floorHue, 18, plankL(23))))), face = dim(px(H.COL.quiet.skin)), cap = dim(px(H.COL.quiet.cap));   // as dark as renderLights() makes it
  for (const [n, c] of [['face and hands', mix(face, px(H.COL.quiet.skin), H.DIM_LIFT)], ['rim', mix(cap, px(H.SIGN.rim), 0.7)], ['eyes', px('#ffffff')], ['footprints', mix(dim(px('#1d1830')), px(H.SIGN.ink), 0.85)]]) { const d = L(c) - floor; console.log(`dim ${n}: +${d.toFixed(3)}`); assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
});

test('the theme has the shape of an act theme, and never uses an enemy hue', () => {
  for (const part of ['shelf', 'lamp']) assert.deepEqual(Object.keys(H.HORROR_THEME[part]).sort(), Object.keys(THEMES[1][part]).sort());
  assert.equal(H.HORROR_THEME.books.length, 12);
  for (const hex of [...H.HORROR_THEME.books, ...Object.values(H.HORROR_THEME.lamp), ...Object.values(H.HORROR_THEME.shelf), H.HORROR_THEME.wall, H.HORROR_THEME.floor.rugLine, H.HORROR_WING.rug]) if (hex.startsWith('#')) assert.ok(!isEnemyHue(hex), `${hex} belongs to the enemies`);
});
