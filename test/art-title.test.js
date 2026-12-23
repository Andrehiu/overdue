// Title options, monsters in the dark and the ending (src/art/title.js, dark-monsters.js, finale.js): everything draws on a stub canvas, on every screen, cheaply.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx, reset } = stubCanvas();
const T = await import('../src/art/title.js'), D = await import('../src/art/dark-monsters.js'), F = await import('../src/art/finale.js');
const { drawEnemy } = await import('../src/enemy-art.js'), { WHO } = await import('../src/art/librarians.js');
const NOTCH = { l: 47, r: 47, t: 0, b: 21 }, SCREENS = [[844, 390, NOTCH], [844, 390, {}], [667, 331, {}], [932, 430, { l: 59, r: 59, t: 0, b: 21 }], [1180, 820, {}], [1024, 768, { t: 24 }]];
const clean = (g, what) => { assert.equal(g.depth, 0, `${what}: unbalanced save/restore`); assert.equal(calls.nan, 0, `${what}: NaN`); };

test('titles: every option on every screen, and a warm frame builds nothing', () => {
  for (const [W, H, safe] of SCREENS) for (const o of T.TITLES) for (const motion of [true, false]) {
    T.freeTitle(); reset(); T.drawTitle(ctx(), W, H, o, { t: 1.3, motion, safe }); const made = calls.canvases, g = ctx();
    T.drawTitle(g, W, H, o, { t: 2.6, motion, safe }); clean(g, `${o} ${W}`); assert.equal(calls.canvases, made, `${o}: rebuilt a sprite`); assert.ok(g.count.drawImage <= 12, `${o}: ${g.count.drawImage} pictures a frame`);
  }
});
test('the logo keeps its shape and fits the room it is given', () => {
  for (const [w, h] of [[355, 58], [280, 45], [500, 200]]) { const f = T.logoFit(w, h); assert.ok(f.w <= w + 1e-6 && f.h <= h + 1e-6); }
  const g = ctx(); reset(); T.drawLogo(g, 422, 60, 300); clean(g, 'logo'); assert.equal(g.count.drawImage, 1);
});
test('dark: 0 in the light, 1 far from every lamp, never outside that', () => {
  const p = { x: 100, y: 100 }; assert.equal(D.darkAt(100, 100, [], p), 0); assert.equal(D.darkAt(900, 500, [[0, 0]], p), 1);
  for (let x = 0; x < 1200; x += 37) { const k = D.darkAt(x, 140, [[26, 120], [1100, 300]], p, 230, 1200, 560); assert.ok(k >= 0 && k <= 1); }
});
test('the rim and the glint: only outside the light, never on an elite, one or two small pictures each', () => {
  const env = { player: { x: 300, y: 20 }, playing: true, motion: true };
  for (const type of ['bunny', 'notice', 'golem', 'coin', 'patron']) for (const kind of ['rim', 'glint']) {
    const e = { type, x: 10, y: 20, r: 12, t: 0.4, vs: 1.2, hp: 2, maxHp: 2, atkT: 9 }, g = ctx(); reset(); g.globalAlpha = 1;
    D.drawInDark(g, e, env, drawEnemy, kind, 1); clean(g, `${type} ${kind}`); assert.ok(g.count.drawImage <= 2, `${type} ${kind}`); assert.equal(g.globalAlpha, 1);
    if (type === 'bunny' || type === 'notice') assert.ok(g.count.drawImage >= 1, `${type} ${kind} shows`);
    for (const [o, k] of [[{ ...e, elite: true }, 1], [e, 0.2]]) { const q = ctx(); q.globalAlpha = 1; assert.equal(D.drawInDark(q, o, env, drawEnemy, kind, k), false); assert.equal(q.count.drawImage, 0); }
  }
});
test('the ending: every librarian on every screen, one picture a frame, taps count after a second', () => {
  for (const [W, H, safe] of SCREENS) for (const who of Object.keys(WHO)) for (const motion of [true, false]) { reset(); F.drawFinale(ctx(), W, H, who, { t: 0, safe, motion }); const g = ctx(); F.drawFinale(g, W, H, who, { t: 2, safe, motion }); clean(g, `${who} ${W}`); assert.equal(g.count.drawImage, 1); }
  assert.equal(F.tapCounts(0.99), false); assert.equal(F.tapCounts(1), true);
});
