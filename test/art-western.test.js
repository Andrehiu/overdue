// The Western art (src/art/western.js): every draw function runs for every state on a stub canvas, colours keep to the enemy hues, and the per-frame cost stays small.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';

const stub = stubCanvas(), W = await import('../src/art/western.js');
const { isEnemyHue } = await import('../src/palette.js');
const { THEMES, plankL, roomDark } = await import('../src/themes.js');
const { registerArt, drawCover, drawPicture, BOOKS } = await import('../src/art/shelf.js');

const CAST = [
  ['The Fastest Pen', W.drawFastestPen, W.drawFastestPenTell, W.PEN_STATES, [34], 34], ['Gunslinger', W.drawGunslinger, W.drawGunslingerTell, W.SLINGER_STATES, [15], 30],
  ['Tumblepage', W.drawTumblepage, W.drawTumblepageTell, W.TUMBLE_STATES, [10, 16, 24], 13], ['Rattlespine', W.drawRattlespine, W.drawRattlespineTell, W.RATTLE_STATES, [13], 22],
  ['Dust Jacket', W.drawDustJacket, W.drawDustJacketTell, W.JACKET_STATES, [15], 10], ['Paper Vulture', W.drawVulture, W.drawVultureTell, W.VULTURE_STATES, [13], 11],
];
const ENVS = [{ time: 3.7, motion: true, look: { x: 50, y: 80 } }, { time: 0, motion: false }];
/** Run fn on a fresh stub context: nothing NaN, save and restore match, alpha is put back. Returns the drawImage calls. */
function run(fn, what) { const c = stub.ctx(); c.globalAlpha = 1; stub.calls.nan = 0; fn(c); assert.equal(stub.calls.nan, 0, `${what}: NaN argument`); assert.equal(c.depth, 0, `${what}: save and restore match`); assert.equal(c.globalAlpha, 1, `${what}: alpha is put back`); return c.count.drawImage; }
function sweep(draw, tell, states, radii, flash) {
  let most = 0;
  for (const state of states) for (const r of radii) for (const facing of [0, 1.2, Math.PI, -Math.PI / 2]) for (const t of [0, 0.1, 0.6, 5]) for (const k of [undefined, 0, 0.5, 1]) for (const env of ENVS) {
    const e = { x: 100, y: 200, r, state, t, k, facing, flash, prev: states[1] };
    most = Math.max(most, run((c) => { draw(c, e, env); tell(c, e, env); }, `${state} ${t} ${k}`));
    assert.deepEqual([e.x, e.y, e.r, e.state, e.t], [100, 200, r, state, t], 'the art never changes the enemy');
  }
  return most;
}

test('every figure draws in every state, facing, size and motion setting', () => {
  let total = 0;
  for (const [name, draw, tell, states, radii, max] of CAST) {
    const a = stub.calls.canvases, most = sweep(draw, tell, states, radii, false), b = stub.calls.canvases; sweep(draw, tell, states, radii, true); const c = stub.calls.canvases; total += c - a;
    console.log(`${name}: ${b - a} sprites (+${c - b} hit flashes), at most ${most} drawImage a frame`); assert.ok(most <= max, `${name} needs ${most} drawImage calls`);
    sweep(draw, tell, states, radii, false); assert.equal(stub.calls.canvases, c, `${name}: nothing is rebuilt after the first use`);
  }
  console.log(`all figures: ${total} sprites if every pose, facing and flash is seen`);
});

test('missing or unknown fields fall back instead of throwing', () => {
  for (const [name, draw, tell] of CAST) for (const e of [{ x: 0, y: 0 }, { x: 0, y: 0, state: 'nonsense', prev: 'nonsense' }]) for (const env of ENVS) run((c) => { draw(c, { ...e }, env); tell(c, { ...e }, env); }, name);
});

test('the bell and the duel draw in every state', () => {
  const a = stub.calls.canvases; let most = 0; const go = (what, fn) => { most = Math.max(most, run(fn, what)); };
  for (const env of ENVS) {
    for (const drop of [0, 0.4, 1]) for (const tolls of [0, 1, 2, 3]) for (const tt of [0, 0.2, 4]) go('bell', (c) => W.drawBell(c, 400, 0, { drop, tolls, tt, s: 1 }, env));
    for (const k of [0, 0.5, 1]) { go('toll', (c) => W.drawTollRing(c, { x: 5, y: 5, k, R: 700 }, env)); go('edges', (c) => W.drawEdges(c, 844, 390, k, env)); go('dust', (c) => W.drawDustCloud(c, { x: 0, y: 0, R: 90, k, seed: 2 }, env)); for (const now of [false, true]) for (const pressed of [false, true]) go('button', (c) => W.drawDrawButton(c, 0, 0, 34, { k, now, pressed }, env)); }
    for (const r of [0, 20, 46, 50, 90, 240]) for (const stutter of [false, true]) go('ring', (c) => W.drawDuelRing(c, { x: 0, y: 0, r, hit: 46, band: 9, stutter, t: 0.3 }, env));
    for (const who of ['boss', 'slinger']) for (const state of [...W.HAND_STATES, 'nonsense']) go('hand', (c) => W.drawHandClose(c, 0, 0, 150, 100, { who, state, t: 0.3 }, env));
    for (const t of [0, 0.3, 3]) { go('bank', (c) => W.drawBankNow(c, 0, 0, 34, { t }, env)); for (const angle of [0, 3]) go('book', (c) => W.drawHugeBook(c, { x: 0, y: 0, angle, t }, env)); for (const kind of W.RESULTS) go(kind, (c) => W.drawDuelResult(c, 0, 0, { kind, t }, env)); go('bounty', (c) => W.drawBounty(c, 0, 0, { amount: 60, t }, env)); }
    for (const kind of [...W.DECALS, 'nonsense']) go('decal', (c) => W.drawFloorDecal(c, kind, 0, 0));
  }
  console.log(`bell, duel, dust, decals: ${stub.calls.canvases - a} sprites, no piece needs more than ${most} drawImage`); assert.ok(most <= 10);
});

const shot = (n, of) => ({ n, of, last: n === of });
test('the clean draw draws for every shot, angle and moment, and the art keeps no clock', () => {
  const a = stub.calls.canvases, from = { x: 400, y: 300 };
  for (const env of ENVS) for (const n of [1, 2, 3, 8]) for (const k of [0, 0.05, 0.3, 0.7, 1]) for (const angle of [0, 2, -3]) {
    const to = { x: 400 + Math.cos(angle) * 300, y: 300 + Math.sin(angle) * 300 }, S = shot(n, 8);
    run((c) => W.drawFanHand(c, { ...from, angle, t: k * 0.2, ...S }, env), 'hand'); run((c) => W.drawFanHand(c, { ...from, angle, wind: k, ...S }, env), 'wind-up'); run((c) => W.drawFanShot(c, { from, to, k, ...S }, env), 'shot');
    run((c) => W.drawFanShot(c, { from, to: from, k, ...S }, env), 'shot at no distance'); run((c) => W.drawFanHit(c, { ...to, r: 18, angle, k, n, hero: from }, env), 'hit');
    for (const boss of [false, true]) run((c) => W.drawSlam(c, { ...to, r: 40, angle, k, boss, hero: from }, env), 'slam'); run((c) => W.drawFanCount(c, 0, 0, { n: n - 1, t: k }, env), 'count');
    assert.ok(Math.hypot(...W.fanBack(angle, k, env)) <= 9.01);
  }
  console.log(`clean draw: ${stub.calls.canvases - a} new sprites`);
});

test('the clean draw at 60 enemies: at most 215 drawImage a frame, and the flashes stay small', () => {
  const of = 60, gaps = Array.from({ length: of - 2 }, (_, i) => 0.09 - 0.05 * Math.min(1, i / 12)), sum = gaps.reduce((x, y) => x + y, 0), scale = Math.min(1, 1 / sum), at = [0.15]; for (const g of gaps) at.push(at.at(-1) + g * scale); at.push(at.at(-1) + 0.2);
  const env = ENVS[0], hero = { x: 735, y: 340 }; let most = 0, flash = 0;
  for (let t = 0; t < 3; t += 1 / 60) {
    let d = 0, area = 0; at.forEach((s, i) => { const S = shot(i + 1, of), u = t - s, angle = i * 0.7, to = { x: 735 + Math.cos(angle) * 300, y: 340 + Math.sin(angle) * 300 }; if (u < 0) return;
      if (u < 0.1) d += run((c) => W.drawFanShot(c, { from: hero, to, k: u / 0.1, ...S }, env), 'shot'); else if (S.last) d += run((c) => W.drawSlam(c, { ...to, r: 40, k: (u - 0.1) / 1.2, hero }, env), 'slam'); else if (u < 1.5) { d += run((c) => W.drawFanHit(c, { ...to, r: 18, angle, k: (u - 0.1) / 1.4, n: i + 1, hero }, env), 'hit'); if (u < 0.24) area += Math.PI * 24 ** 2; } });
    d += run((c) => W.drawFanHand(c, { ...hero, angle: 0, t: 0, n: 1 }, env), 'hand') + run((c) => W.drawFanCount(c, 0, 0, { n: 9, t: 0 }, env), 'count'); most = Math.max(most, d); flash = Math.max(flash, area * (844 / 1470) ** 2);
  }
  console.log(`60 enemies: at most ${most} drawImage a frame, bright flash area ${Math.round(flash)} css px2`); assert.ok(most <= 215, `${most}`); assert.ok(flash < 341 * 256 / 4, `${flash}`);
});

/** Everything a call paints, as text: two moments that paint the same cannot be told apart. */
function paint(fn) { const log = [], c = stub.ctx(), p = new Proxy(c, { get(o, k) { const v = o[k]; return typeof v === 'function' ? (...a) => { log.push(`${String(k)}(${a.map((x) => (typeof x === 'object' && x ? (x.id ||= ++ids) : x)).join()})`); return v(...a); } : v; }, set(o, k, v) { log.push(`${String(k)}=${v}`); o[k] = v; return true; } }); fn(p); return log.join(' '); }
let ids = 0;

test('with movement off, honest, bluff, now, late and all duel poses still look different', () => {
  const still = ENVS[1], all = (list) => assert.equal(new Set(list).size, list.length);
  all(W.HAND_STATES.map((state) => paint((c) => W.drawHandClose(c, 0, 0, 150, 100, { state, t: 0 }, still))));
  all([{ r: 90 }, { r: 90, stutter: true }, { r: 46 }, { r: 20 }].map((o) => paint((c) => W.drawDuelRing(c, { x: 0, y: 0, hit: 46, band: 9, ...o }, still))));
  all([0, 1, 2, 3].map((tolls) => paint((c) => W.drawBell(c, 0, 0, { drop: 1, tolls, tt: 0 }, still))));
  for (const [, draw, tell, states, radii] of CAST) all(states.filter((s) => !['walk', 'roll', 'glide'].includes(s)).map((state) => paint((c) => { const e = { x: 0, y: 0, r: radii[0], state, t: 0.2, k: 0.5, facing: 0 }; draw(c, e, still); tell(c, e, still); })));
});

test('with movement off the bell does not swing and sends no rings; "now" is exactly the window the game gives', () => {
  const still = ENVS[1], bell = (tt) => paint((c) => W.drawBell(c, 0, 0, { drop: 1, tolls: 2, tt }, still)); assert.equal(bell(0), bell(0.3)); assert.equal(paint((c) => W.drawTollRing(c, { x: 0, y: 0, k: 0.5 }, still)), '');
  const now = (r) => /strokeStyle=#22b8a0/.test(paint((c) => W.drawDuelRing(c, { x: 0, y: 0, r, hit: 46, band: 9 }, still))); assert.deepEqual([36.9, 37, 46, 55, 55.1].map(now), [false, true, true, true, false]);
});

test('with movement off the clean draw has no streaks and nothing moves, but gone and still standing differ', () => {
  const still = ENVS[1], p = { x: 300, y: 0, r: 20, angle: 0, n: 2 }, from = { x: 0, y: 0 };
  assert.equal(paint((c) => W.drawFanShot(c, { from, to: p, k: 0.5, n: 1, of: 3 }, still)), ''); assert.deepEqual(W.fanBack(0, 0.04, still), [0, 0]);
  const hit = (k) => paint((c) => W.drawFanHit(c, { ...p, k }, still)), slam = (k, boss) => paint((c) => W.drawSlam(c, { ...p, k, boss }, still)); assert.equal(hit(0.02), hit(0.6)); assert.equal(slam(0.02), slam(0.6)); assert.notEqual(slam(0.5, true), slam(0.5, false));
  const moving = paint((c) => W.drawSlam(c, { ...p, k: 0.02, hero: from }, ENVS[0])); assert.ok(moving.includes('clip(evenodd)'), 'the courier is cut out of the effect'); assert.ok(!W.drawDuelLine, 'no line and no aim');
});

test('every attack warning paints more than the calm pose', () => {
  for (const [draw, warns] of [[W.drawFastestPenTell, ['warnFan', 'warnBlot', 'warnLasso']], [W.drawTumblepageTell, ['warn']], [W.drawRattlespineTell, ['warn']], [W.drawDustJacketTell, ['warn']], [W.drawVultureTell, ['warn']]]) { const n = (state) => paint((c) => draw(c, { x: 0, y: 0, state, t: 0.3, k: 0.5, facing: 0 }, ENVS[1])); for (const w of warns) { assert.ok(n(w).length > n('idle').length, w); assert.equal(n(w).includes('#ff4d5e'), draw !== W.drawDustJacketTell && draw !== W.drawVultureTell, `${w}: red is for what hurts; dust hides and the vulture steals`); } }
});

test('cover, spine and all five chapters draw, alone and through the bookshelf', () => {
  assert.equal(W.CHAPTERS.length, 5); assert.deepEqual(Object.keys(W.WESTERN_ART.pictures), W.CHAPTER_IDS);
  assert.equal(run((c) => { W.drawCover(c, 0, 0, 120, 160); W.drawSpine(c, 0, 0, 78, 216); for (let i = 0; i < 5; i++) W.drawChapter(c, i, 0, 0, 240, 160); }, 'pictures'), 7, 'each picture is one drawImage');
  registerArt('western', W.WESTERN_ART); run((c) => { drawCover(c, 'western', 150); for (const id of W.CHAPTER_IDS) drawPicture(c, id, 120, 80); }, 'bookshelf');
  assert.equal(BOOKS.find((b) => b.id === 'western').color, '#c98a45');
});

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, px = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]), lum = (h) => L(px(h));
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }
const HUE = W.WESTERN_WING.floorHue, FLOOR = hsl(HUE, HUE < 10 || HUE > 60 ? 18 : 35, plankL(23));   // the brightest plank buildBackground() can draw

test('monster colours are enemy hues, brighter than the sand by the game\'s margin', () => {
  for (const [who, cols] of Object.entries(W.COL)) if (who !== 'boss') for (const [n, hex] of Object.entries(cols)) assert.ok(isEnemyHue(hex) || lum(hex) > 0.7, `${who}.${n} ${hex}`);
  const C = W.COL; let worst = 1; assert.ok(!isEnemyHue(FLOOR), 'the sand is not an enemy hue');
  for (const [n, hex] of Object.entries({ bossHat: C.boss.hat, bossCoat: C.boss.coat, hat: C.slinger.hat, poncho: C.slinger.coat, scarf: C.slinger.scarf, glove: C.boss.glove, page: C.tumble.page, core: C.tumble.core, snake: C.rattle.a, snake2: C.rattle.b, jacket: C.jacket.coat, wing: C.vulture.wing, bird: C.vulture.body })) { const d = lum(hex) - lum(FLOOR); worst = Math.min(worst, d); assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
  console.log('worst Western body minus brightest plank:', worst.toFixed(3));
});

test('far from any lamp the eyes, the duel hand, the warnings and the ring keep the margin', () => {
  const dim = (c) => c.map((v, i) => v + ([6, 4, 18][i] - v) * roomDark('western')), floor = L(dim(px(FLOOR)));   // as dark as renderLights() makes it; all of these are drawn after it
  for (const [n, hex] of Object.entries({ eyes: '#ffffff', hand: W.COL.boss.glove, danger: W.SIGN.danger, mint: W.SIGN.mint, now: W.SIGN.now, stutter: W.SIGN.early, hat: W.COL.boss.hat })) { const d = lum(hex) - floor; assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
});

test('floor, shelves, lamps, dust and the player\'s side never use an enemy hue, and gold stays with coins, bounty and the bell', () => {
  const T = W.WESTERN_THEME; for (const part of ['shelf', 'lamp']) assert.deepEqual(Object.keys(T[part]).sort(), Object.keys(THEMES[1][part]).sort()); assert.equal(T.books.length, 12);
  for (const hex of [...T.books, ...Object.values(T.lamp), ...Object.values(T.shelf), T.wall, T.floor.rugLine, W.WESTERN_WING.rug, W.SIGN.mint, W.SIGN.teal, W.SIGN.now, W.SIGN.early, W.SIGN.dust, '#3f7fd6', '#e8f6ff', '#dff6ff', '#dffaf3', '#f4fffb']) if (hex.startsWith('#')) { assert.ok(!isEnemyHue(hex), `${hex} belongs to the enemies`); const [r, g, b] = px(hex); assert.ok(!(r > 180 && g > 140 && b < 110), `${hex} reads as gold`); }
});

test('the duel fits: ring, button and close-up stay on the screen and apart, at both phone sizes', () => {
  let clear = 0;
  for (const [w, h] of [[844, 390], [667, 331]]) for (let gx = 60; gx < w - 40; gx += 40) for (let gy = 60; gy < h - 40; gy += 30) for (const hit of [w * 0.0367, w * 0.072]) {
    const btn = { x: w - 105, y: h - 46, r: 34 }, hero = { x: w * 0.3, y: h / 2 }, L = W.duelLayout(w, h, { x: gx, y: gy }, hit, btn, hero), H = L.hand;
    assert.ok(H.x >= 0 && H.y >= 0 && H.x + H.w <= w && H.y + H.h <= h, 'close-up on the screen'); if (!L.clear) continue; clear++;
    assert.ok(Math.min(gx, w - gx, gy, h - gy) >= hit && L.r0 > hit, 'closing ring on the screen'); assert.ok(Math.hypot(btn.x - gx, btn.y - gy) >= btn.r + hit, 'button off the closing ring');
    const d = (p) => Math.hypot(Math.max(H.x - p.x, 0, p.x - H.x - H.w), Math.max(H.y - p.y, 0, p.y - H.y - H.h)); assert.ok(d(btn) >= btn.r, 'button off the close-up'); assert.ok(d({ x: gx, y: gy }) >= hit, `close-up off the closing ring at ${gx},${gy} on ${w}`);
  }
  assert.ok(clear > 200, `${clear} clear spots`);
});

test('the close-up never covers the tip at the bottom, wherever the gunslinger and the player stand', () => {
  for (const [w, h] of [[667, 331], [844, 390], [1194, 834]]) {
    const tip = W.tipStrip(w, h), btn = { x: w - 105, y: h - 46, r: 34 };
    const also = [{ x: w - 40, y: 60, r: 22 }, { x: w - 50, y: h - 115, r: 34 }, { x: 40, y: 30, r: 34 }, { x: 130, y: 30, r: 34 }, { x: w / 2, y: 22, r: 44 }];   // as mechanic-duel.js screen()
    let low = 0;
    for (let gx = 40; gx <= w - 40; gx += 12) for (let gy = 40; gy <= h - 40; gy += 10) for (const hero of [{ x: w * 0.2, y: h * 0.3 }, { x: w * 0.8, y: h * 0.7 }, { x: w / 2, y: h / 2 }]) for (const hit of [w * 0.0367, w * 0.072]) {
      const H = W.duelLayout(w, h, { x: gx, y: gy }, hit, btn, hero, undefined, also, [tip]).hand;
      assert.ok(H.x + H.w <= tip.x || H.x >= tip.x + tip.w || H.y + H.h <= tip.y || H.y >= tip.y + tip.h, `on the tip at ${gx},${gy} on ${w}x${h}: ${JSON.stringify(H)}`);
      const free = W.duelLayout(w, h, { x: gx, y: gy }, hit, btn, hero, undefined, also).hand;
      if (free.x < tip.x + tip.w && free.x + free.w > tip.x && free.y + free.h > tip.y) low++;
    }
    assert.ok(low > 0, `${w}x${h}: the grid holds spots that would have covered it`);
  }
});
