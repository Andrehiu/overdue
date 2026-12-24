// The Harbourmaster (src/art/harbourmaster.js): what keeps a blue boss readable (every boss's colour: test/boss-colours.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stubCanvas } from './art-stub.mjs';

const { calls, ctx } = stubCanvas();
const H = await import('../src/art/harbourmaster.js');
const { freeAuthor } = await import('../src/art/authors.js');
const { PLAYER, BOSS_HUES, hueOf, isEnemyHue } = await import('../src/palette.js');
const C = H.HARBOUR_COL, rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), strong = (h) => Math.max(...rgb(h)) - Math.min(...rgb(h)) >= 60;
const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const at = (h, more = {}) => ({ x: 0, y: 0, t: 1.3, phase: 1, h, ...more });

test('blue by name, with a pale rim all round and a warm glow', () => {
  assert.ok(BOSS_HUES.harbourmaster, 'named in the list');
  assert.ok(!isEnemyHue(C.hull), 'the exception is needed for his hull');
  assert.ok(Math.min(...rgb(C.rim)) > 200, 'a pale rim');
  const art = read('art/harbourmaster.js'); for (const f of ['hull(g)', ' cap)']) assert.ok(art.split('\n').some((l, i, a) => (l + (a[i + 1] || '')).includes(f) && /rimmed\(/.test(l)), `${f} is rimmed`); assert.match(art, /RIM = \[\[[\d.]+, INK\], \[[\d.]+, T\.rim\]\]/);
  const [r, , b] = H.HARBOUR_GLOW.match(/\d+/g).map(Number); assert.ok(r > b + 100, 'lantern gold, not red or blue');
});
test('none of his strong colours comes near the player\'s teal, and his stripe and flag are enemy red', () => {
  const teal = hueOf(PLAYER.catCollar);
  for (const [n, hex] of Object.entries(C)) if (strong(hex)) assert.ok(Math.abs(hueOf(hex) - teal) > 25, `${n} ${hex}: ${hueOf(hex)} against ${teal}`);
  for (const n of ['stripe', 'flag']) assert.ok(isEnemyHue(C[n]), n);
});
test('his warnings stay red', () => {
  const marks = [...read('mechanic-harbour.js').matchAll(/rgba\((\d+),(\d+),(\d+)/g)].map((m) => m.slice(1).map(Number)).filter((c) => Math.max(...c) - Math.min(...c) >= 100);
  assert.ok(marks.length >= 5); for (const c of marks) assert.ok(c[0] === 255 && c[1] <= 130 && c[2] <= 140, `${c}`);
});
test('he draws in every mode, both channels and white, with at most three sprites, and changes nothing', () => {
  for (const mode of ['sail', 'swap', 'back', 'windup', 'ram']) for (const lane of [0, 1]) for (const phase of [1, 2, 3, undefined]) for (const white of [false, true]) {
    const e = at({ mode, lane }, { phase }), was = JSON.stringify(e), c = ctx(); H.drawHarbourmaster(c, e, 0.4, white); assert.equal(c.depth, 0); assert.equal(JSON.stringify(e), was); assert.ok(c.count.drawImage <= 3, `${c.count.drawImage}`);
  }
  const c = ctx(); H.drawHarbourmaster(c, at(undefined), 0, false); assert.equal(c.depth, 0); assert.equal(calls.nan, 0);
});
test('his sprites are built at the door and given back when he is left', () => {
  freeAuthor('harbourmaster'); H.warmHarbourmaster(); let n = calls.canvases;
  for (const phase of [1, 2, 3]) for (const lane of [0, 1]) for (const white of [false, true]) H.drawHarbourmaster(ctx(), at({ mode: 'sail', lane }, { phase }), 1, white);
  assert.equal(calls.canvases, n); freeAuthor('harbourmaster'); H.warmHarbourmaster(); assert.ok(calls.canvases > n, 'given back');
});
test('in the top channel he hangs sails-down until a charge takes him clear of the edge', () => {
  for (const mode of ['sail', 'swap', 'back', 'windup']) { assert.ok(H.hangs({ mode, lane: 0, y: 60 }), mode); assert.ok(!H.hangs({ mode, lane: 1, y: 480 }), mode); }
  assert.ok(H.hangs({ mode: 'ram', lane: 0, y: 60 })); assert.ok(!H.hangs({ mode: 'ram', lane: 0, y: 200 })); assert.ok(!H.hangs(null));
});
test('the windup shake takes two numbers from Math.random, as it always has', () => {
  const real = Math.random; let n = 0; Math.random = () => { n++; return 0.5; }; try { H.drawHarbourmaster(ctx(), at({ mode: 'windup', lane: 1 }), 0, false); H.drawHarbourmaster(ctx(), at({ mode: 'sail', lane: 1 }), 0, false); } finally { Math.random = real; } assert.equal(n, 2);
});
