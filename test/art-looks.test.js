// Build looks (src/art/looks.js): which build leads, and every draw function at every level on a stub canvas (no DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import { isEnemyHue } from '../src/palette.js';
import { UPGRADES } from '../src/upgrades.js';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../src/courier-motion.js';

const made = [];
function stubCtx() {
  const calls = { drawImage: 0, depth: 0, bad: [] };
  const g = new Proxy({ globalAlpha: 1, globalCompositeOperation: 'source-over', calls }, {
    get(o, k) {
      if (k in o) return o[k];
      return (...a) => {
        if (k === 'drawImage') calls.drawImage++;
        if (k === 'save') calls.depth++;
        if (k === 'restore') calls.depth--;
        if (a.some((v) => typeof v === 'number' && !Number.isFinite(v))) calls.bad.push(`${String(k)}(${a.join(', ')})`);
      };
    },
  });
  return g;
}
globalThis.document = { createElement: () => { const g = stubCtx(), c = { width: 0, height: 0, getContext: () => g, g }; made.push(c); return c; } };
const L = await import('../src/art/looks.js');

test('leadLook: none, levels, highest wins, ties go to the first taken, Masterwork is level 3', () => {
  assert.deepEqual(L.leadLook(), { build: null, level: 0 });
  assert.deepEqual(L.leadLook({ cyoa: 1, nosuchperk: 3 }), { build: null, level: 0 });
  for (const [b, [perk, master]] of Object.entries(L.LOOK_PERKS)) {
    for (const n of [1, 2, 3]) assert.deepEqual(L.leadLook({ [perk]: n }), { build: b, level: n });
    assert.deepEqual(L.leadLook({ [perk]: 3, [master]: 1 }), { build: b, level: 3 });
  }
  assert.deepEqual(L.leadLook({ leakypen: 1, static: 2 }), { build: 'zap', level: 2 });
  assert.deepEqual(L.leadLook({ footnotes: 2, leakypen: 2 }), { build: 'crit', level: 2 });
  assert.deepEqual(L.leadLook({ leakypen: 2, footnotes: 2 }), { build: 'ink', level: 2 });
  const owned = { static: 1 }; owned.leakypen = 1; owned.leakypen++; owned.static++;   // a tie again: static was first
  assert.deepEqual(L.leadLook(owned), { build: 'zap', level: 2 });
});

test('the perks behind each look exist, with the matching tag', () => {
  for (const [b, [perk, master]] of Object.entries(L.LOOK_PERKS)) {
    const u = UPGRADES.find((v) => v.id === perk); assert.ok(b === perk || b === u.kw.toLowerCase(), b);   // the first three are named after the tag, the others after the perk
    assert.deepEqual(UPGRADES.find((u) => u.id === master).requires, [perk]);
  }
});

test('no player colour is an enemy hue', () => {
  for (const [name, hex] of Object.entries(L.LOOK_COL)) assert.ok(!isEnemyHue(hex), `${name} ${hex}`);
});

const poses = () => {
  const out = [];
  for (const motion of [true, false]) for (const ev of [null, 'throw', 'dash', 'hurt', 'cheer']) for (const steps of [1, 12, 40]) {
    const m = makeCourier(); if (ev) courierEvent(m, ev, { x: 5, y: 5, aim: 1 }, motion);
    for (let i = 0; i < steps; i++) stepCourier(m, 1 / 60, { x: 5, y: 5, vx: 90, vy: -40, aim: 1, moving: true }, motion);
    out.push([poseOf(m, 1, motion), motion]);
  }
  return out;
};
const all = (g, b, l) => {
  for (const motion of [true, false]) {
    for (const a of [0, 1, -2.5]) L.drawLookBook(g, b, l, 10, 20, a, 1.3, motion);
    for (const k of [0, 0.4, 0.99, 1]) { L.drawLookHit(g, b, l, 10, 20, 1, k, 24, motion); L.drawLookHitTop(g, b, l, 10, 20, 1, k, 24, motion); L.drawLookUnlock(g, l < 3 ? null : b, 10, 20, k, motion); }
  }
  for (const k of [0, 0.5, 1]) for (const seed of [0, 1, 2, 3]) { L.drawLookMark(g, b, l, 1, 2, k, seed); for (const d of [0, 40, 100, 300]) { L.drawLookBolt(g, b, l, 0, 0, d, 5, k, seed); L.drawLookBoltTop(g, b, l, 0, 0, d, 5, k, seed); } }
  for (const [pose, motion] of poses()) { L.drawLookCourierUnder(g, b, l, { x: 5, y: 5 }, pose, 1.3, 2, motion); L.drawLookCourierOver(g, b, l, { x: 5, y: 5 }, pose, 1.3, 2, motion); }
};
test('every draw function runs for every build, level and pose, and leaves the canvas as it found it', () => {
  for (const b of L.BUILDS) for (const l of [1, 2, 3]) {
    const g = stubCtx(); L.warmLooks(b, l); all(g, b, l);
    assert.ok(g.calls.drawImage > 0); assert.equal(g.calls.depth, 0, `${b} ${l}: save / restore out of balance`); assert.equal(g.globalCompositeOperation, 'source-over'); assert.deepEqual(g.calls.bad, []);
  }
  for (const c of made) { assert.equal(c.g.calls.depth, 0); assert.deepEqual(c.g.calls.bad, []); }
});

const FIRST = ['ink', 'zap', 'crit'];   // the nine of looks-2.js have their own counts: test/art-looks-2.test.js
test('nothing is drawn without a build or below its level', () => {
  const g = stubCtx();
  all(g, null, 0); assert.equal(g.calls.drawImage, 0);
  const n = (f) => { const c = stubCtx(); f(c); return c.calls.drawImage; }, pose = poses()[0][0];
  for (const b of FIRST) {
    assert.equal(n((c) => L.drawLookBook(c, b, 1, 0, 0, 0)), 1);
    assert.equal(n((c) => { L.drawLookHit(c, b, 1, 0, 0, 0, 0.2); L.drawLookHitTop(c, b, 1, 0, 0, 0, 0.2); L.drawLookMark(c, b, 1, 0, 0, 0.2); L.drawLookBolt(c, b, 1, 0, 0, 90, 0, 0.2); }), 0);
    assert.equal(n((c) => { L.drawLookCourierUnder(c, b, 2, { x: 0, y: 0 }, pose); L.drawLookCourierOver(c, b, 2, { x: 0, y: 0 }, pose); }), 0);
    assert.ok(n((c) => { L.drawLookCourierUnder(c, b, 3, { x: 0, y: 0 }, pose); L.drawLookCourierOver(c, b, 3, { x: 0, y: 0 }, pose); }) <= 7);
  }
});

test('warmLooks builds every sprite: none is made while drawing, and the count matches SPRITES', async () => {
  const F = await import('../src/art/looks.js'), { cacheGet } = await import('../src/toon.js');
  const names = { ink: ['cloak', 'mantle', 'hood', 'drop'], zap: ['sash', 'glove', 'spark', 'arc', 'bolt', 'thin'], crit: ['coat', 'trim', 'plume', 'quill'] };
  for (const b of FIRST) {
    F.warmLooks(b, 3); let n = 0;
    for (let f = 0; f < 9; f++) if (cacheGet(`lk|book|${b}|3|${f}`)) n++;
    if (cacheGet(`lk|hit|${b}`)) n++; if (cacheGet(`lk|glint|${b}`)) n++;
    for (let v = 0; v < 9; v++) if (cacheGet(`lk|mark|${b}|${v}`)) n++;
    for (const p of names[b]) { if (cacheGet(`lk|${p}`)) n++; for (let i = 0; i < 9; i++) { if (cacheGet(`lk|${p}|${i}`)) n++; for (let v = 0; v < 2; v++) if (cacheGet(`lk|${p}|${i}|${v}`)) n++; } }
    assert.equal(n, F.SPRITES[b], b);
    const before = made.length, g = stubCtx();
    for (let a = 0; a < 6.3; a += 0.3) { const p = poseOf(makeCourier(), a, true); p.flash = false; F.drawLookCourierUnder(g, b, 3, { x: 0, y: 0 }, p, 1, a); F.drawLookCourierOver(g, b, 3, { x: 0, y: 0 }, p, 1, a); F.drawLookBook(g, b, 3, a, a, a, a); F.drawLookHit(g, b, 3, 0, 0, a, 0.3); F.drawLookHitTop(g, b, 3, 0, 0, a, 0.3); F.drawLookBoltTop(g, b, 3, 0, 0, a * 30, 0, 0, Math.round(a * 3)); F.drawLookUnlock(g, b, 0, 0, 0.3); F.drawLookMark(g, b, 3, 0, 0, 0, Math.round(a * 3)); F.drawLookBolt(g, b, 3, 0, 0, a * 30, 0, 0, Math.round(a * 3)); }
    assert.equal(made.length, before, `${b}: a sprite was built mid-frame`);
  }
});

test('the moment stays short and the pools stay small', () => {
  assert.ok(L.UNLOCK_LIFE <= 1); assert.ok(L.HIT_CAP <= 16 && L.MARK_CAP <= 24);
});
