// The Archivist and the Deputy (src/art/librarians-2.js): every draw function in every state on a stub canvas, the player's colours only, floor contrast, reach, cost.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stubCanvas } from './art-stub.mjs';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../src/courier-motion.js';
import { isEnemyHue } from '../src/palette.js';
import { THEMES, plankL, DARK } from '../src/themes.js';

const stub = stubCanvas(), L = await import('../src/art/librarians-2.js'), First = await import('../src/art/librarians.js');
/** Run fn on a fresh context: it must balance save/restore, put alpha back and pass no NaN. Returns the drawImage count. */
function on(what, fn) {
  const c = stub.ctx(); c.globalAlpha = 1; stub.reset(); fn(c);
  assert.equal(stub.calls.nan, 0, `${what}: NaN`); assert.equal(c.depth, 0, `${what}: save and restore match`); assert.equal(c.globalAlpha, 1, `${what}: alpha is put back`); return c.count.drawImage;
}
function* poses(motion) {
  for (const ev of [null, 'throw', 'dash', 'hurt', 'cheer']) for (const steps of [1, 12, 40]) for (const moving of [true, false]) for (let a = 0; a < 8; a++) {
    const m = makeCourier(), aim = (a * Math.PI) / 4; if (ev) courierEvent(m, ev, { x: 5, y: 5, aim }, motion);
    for (let i = 0; i < steps; i++) stepCourier(m, 1 / 60, { x: 5, y: 5, vx: moving ? 90 : 0, vy: moving ? -40 : 0, aim, moving }, motion); yield [m, poseOf(m, aim, motion)];
  }
}

test('both librarians draw in every act, pose, facing and motion setting, and nothing is rebuilt afterwards', () => {
  for (const who of L.NEW_WHO) {
    let most = 0; const p = Object.freeze({ x: 5, y: 5 });
    const sweep = () => { for (const motion of [true, false]) for (const [m, pose] of poses(motion)) for (const act of [undefined, 'nonsense', ...L.ACTS[who]]) for (const k of [undefined, 0, 0.4, 0.7, 1]) {
      const s = { act, k, t: 2.3, motion }, what = `${who} ${act} ${k}`; most = Math.max(most, on(what, (c) => L.drawLibrarian(c, who, p, pose, 0, false, 1.3, s)));
      on(what, (c) => { for (const b of [null, 'ink', 'zap', 'crit']) L.drawLibrarianOver(c, who, b, p, pose, 1.3, s); L.drawLibrarianAbove(c, who, m, p, pose); });
    } };
    const before = stub.calls.canvases; sweep(); const n = stub.calls.canvases - before, again = stub.calls.canvases; sweep(); assert.equal(stub.calls.canvases, again, 'cached');
    assert.ok(most <= 17, `${who}: ${most} drawImage`); console.log(`${who}: ${n} canvases if every act, facing and hit flash is seen; at most ${most} drawImage a frame`);
  }
});

test('missing state, studs, coffee and warm-up are fine', () => {
  const pose = poseOf(makeCourier(), 1, true);
  for (const who of L.NEW_WHO) {
    const n0 = stub.calls.canvases; L.warmLibrarian(who); const n = stub.calls.canvases; on(who, (c) => L.drawLibrarian(c, who, { x: 0, y: 0 }, pose)); assert.equal(stub.calls.canvases, n, `${who}: warm-up covers the standing pose`); assert.ok(n >= n0);
    for (const studs of [0, 1, 3]) on('studs', (c) => L.drawLibrarian(c, who, { x: 0, y: 0 }, pose, studs, true, 1)); assert.ok(L.librarianGhost(who).width > 0);
  }
});

test('the first two librarians pass straight through, and the choice screen knows the new ones', () => {
  const pose = poseOf(makeCourier(), 1, true), p = { x: 3, y: 4 };
  for (const who of ['cat', 'janitor']) {
    const a = on(who, (c) => First.drawLibrarian(c, who, p, pose, 0, false, 1.3, {})), b = on(who, (c) => L.drawLibrarian(c, who, p, pose, 0, false, 1.3, {})); assert.equal(a, b); assert.equal(L.librarianGhost(who), First.librarianGhost(who));
    on(who, (c) => { L.drawLibrarianOver(c, who, 'ink', p, pose, 1.3, {}); L.drawLibrarianAbove(c, who, makeCourier(), p, pose); }); L.warmLibrarian(who); assert.equal(L.costumeFit(who, 'ink', p, pose, 1), First.costumeFit(who, 'ink', p, pose, 1));
  }
  for (const who of L.NEW_WHO) { assert.ok(First.WHO[who].name && First.WHO[who].line && First.WHO[who].book); for (const found of [true, false]) on(who, (c) => First.drawWho(c, who, found, 0, 0, 100, 100)); }
});

test('costumes: a fit for each of the six pairs, and anchors for the ones still to be drawn', () => {
  const pose = poseOf(makeCourier(), 0, true), p = { x: 10, y: 20 };
  for (const who of L.NEW_WHO) {
    for (const b of ['ink', 'zap', 'crit']) { const f = L.costumeFit(who, b, p, pose, 1.3); assert.ok(f.gs / 1.3 > 0.8 && f.gs / 1.3 < 1.1); assert.ok(Math.abs(f.p.x - 10) < 3 && f.p.y === 20); }
    const a = L.ANCHORS[who]; for (const q of [a.head, a.back, ...a.shoulders, ...a.hands]) assert.ok(Math.abs(q.x) <= 20 && Math.abs(q.y) <= 20); assert.deepEqual([a.shoulders.length, a.hands.length], [2, 2]);
  }
});

test('traps, ready mark, sign and hat draw at every moment, moving or still', () => {
  let trap = 0, duel = 0;
  for (const motion of [true, false]) for (const k of [undefined, 0, 0.3, 0.59, 0.61, 0.95, 1]) {
    for (const state of [undefined, ...L.TRAP_STATES]) for (const r of [undefined, 40, 150]) { const tr = Object.freeze({ x: 1, y: 2, state, k, r }); trap = Math.max(trap, on(`trap ${state}`, (c) => { L.drawTrap(c, tr, 2, motion); L.drawTrapTop(c, tr, 2, motion); })); }
    on('ready', (c) => L.drawDuelReady(c, { x: 1, y: 2 }, k, 1.3, 2, motion)); on('called', (c) => L.drawCalledOut(c, Object.freeze({ x: 1, y: 2, r: 13 }), { k, t: 2, motion }));
    for (const state of [undefined, ...L.DUELIST_STATES]) for (const r of [undefined, 9, 30]) for (const foe of [undefined, { x: 90, y: 9 }]) duel = Math.max(duel, on(`duelist ${state}`, (c) => L.drawDuelist(c, Object.freeze({ x: 1, y: 2, r }), { state, k, t: 2, motion, foe, top: r === 30 ? 50 : undefined })));
  }
  on('defaults', (c) => { L.drawCalledOut(c, { x: 0, y: 0 }); L.drawDuelist(c, { x: 0, y: 0 }); }); console.log(`one trap: at most ${trap} drawImage; the duel hat: ${duel}`); assert.ok(trap <= 4 && duel <= 3);
});

test('every state looks different with movement off', () => {
  // what is drawn: sprite identity, place and size
  const seen = (fn) => { const c = stub.ctx(), out = [], st = []; let m = []; c.drawImage = (s, ...a) => out.push([ids(s), ...m, ...a.map((v) => v.toFixed(2))].join()); for (const k of ['translate', 'rotate', 'scale']) c[k] = (...a) => m.push(...a.map((v) => v.toFixed(2))); c.save = () => { st.push(m); m = m.slice(); }; c.restore = () => { m = st.pop(); }; fn(c); return out.join('|'); };
  const map = new Map(), ids = (s) => map.get(s) ?? (map.set(s, map.size), map.get(s)), distinct = (list, what) => assert.equal(new Set(list).size, list.length, what), pose = poseOf(makeCourier(), 0.4, false);
  const HOLD = { throw: 0.4, lay: 0.45, call: 0.6, draw: 0.35 };
  for (const who of L.NEW_WHO) distinct(L.ACTS[who].filter((a) => a !== 'run').map((act) => seen((c) => L.drawLibrarian(c, who, { x: 0, y: 0 }, pose, 0, false, 1, { act, k: HOLD[act] ?? 0.5, t: 1, motion: false }))), who);
  distinct(L.TRAP_STATES.map((state) => seen((c) => { L.drawTrap(c, { x: 0, y: 0, state, k: 0.4 }, 1, false); L.drawTrapTop(c, { x: 0, y: 0, state, k: 0.4 }, 1, false); })), 'trap');
  distinct(L.DUELIST_STATES.map((state) => seen((c) => L.drawDuelist(c, { x: 0, y: 0, r: 13 }, { state, k: 0.4, t: 1, motion: false }))), 'duelist'); distinct([0, 0.5, 1].map((k) => seen((c) => L.drawDuelReady(c, { x: 0, y: 0 }, k, 1.3, 1, false))), 'ready');
});

test('the burst reaches exactly as far as told, and the duel is ready only when it is', () => {
  const size = (r, k) => { const c = stub.ctx(); c.globalAlpha = 1; let w = 0; c.drawImage = (s, x, y, dw) => { w = Math.max(w, dw); }; L.drawTrapTop(c, { x: 0, y: 0, state: 'burst', k, r }, 0, true); return w; };
  assert.ok(Math.abs(size(120, 0.45) / 2 - 120 * (65 / 60)) < 1e-9);   // the sprite is 65 half wide with the points at 60
  assert.ok(Math.abs(size(60, 0.45) * 2 - size(120, 0.45)) < 1e-9); assert.equal(size(60, 0), size(60, 0.45));   // it hurts on its first frame, so it is full size from there
  const mark = (k) => { const c = stub.ctx(); let s; c.drawImage = (q) => { s = q; }; L.drawDuelReady(c, { x: 0, y: 0 }, k); return s; }; assert.notEqual(mark(0.999), mark(1)); assert.equal(mark(1), mark(7));
});

const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
const px = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), lumOf = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return '#' + [f(0), f(8), f(4)].map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join(''); }
const HUES = [...new Set([20, 205, 265, 256, ...Object.values(THEMES).map((t) => t.floor?.hue ?? t.floorHue).filter(Number.isFinite)])], planks = HUES.map((h) => px(hsl(h, 18, plankL(23))));

test('no enemy hue in the colours, and none typed straight into the drawing code', () => {
  for (const [n, hex] of Object.entries(L.COL)) assert.ok(!isEnemyHue(hex), `${n} ${hex}`);
  for (const hex of readFileSync(new URL('../src/art/librarians-2.js', import.meta.url), 'utf8').match(/#[0-9a-f]{6}\b/gi)) assert.ok(!isEnemyHue(hex) || hex === '#c69c6d', hex);   // the coffee brown every librarian turns
});

test('bodies stand out from the brightest floor plank of every theme, and armed traps and duel signs also far from any light', () => {
  const floor = Math.max(...planks.map(lumOf)); let worst = 1;
  for (const n of ['coat', 'hood', 'lens', 'vest', 'shirt', 'hat', 'scarf', 'depSkin', 'archSkin', 'drawer', 'rope']) { const d = lumOf(px(L.COL[n])) - floor; worst = Math.min(worst, d); assert.ok(d >= 0.1, `${n}: ${d.toFixed(3)}`); }
  const dimFloor = Math.max(...planks.map((c) => lumOf(mix(c, [6, 4, 18], DARK.room))));   // the brightest dark of renderLights(): every other room is darker
  for (const [n, c] of [['trap edge', mix([10, 8, 12], px(L.COL.mint), 0.85)], ['trap teeth', mix([10, 8, 12], px(L.COL.sign), 0.85)], ['burst edge', mix([10, 8, 12], px(L.COL.mint), 0.75)], ['called sign', px(L.COL.sign)], ['duel hat edge', px(L.COL.edge)]]) assert.ok(lumOf(c) - dimFloor >= 0.2, n);
  console.log('worst body minus brightest plank:', worst.toFixed(3));
});
