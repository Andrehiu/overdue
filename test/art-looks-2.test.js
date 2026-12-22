// Build looks 2 (src/art/looks-2.js, called through looks.js): the other nine perks on a stub canvas, for every level and librarian (no DOM).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stubCanvas } from './art-stub.mjs';
import { isEnemyHue } from '../src/palette.js';
import { UPGRADES } from '../src/upgrades.js';
import { makeCourier, stepCourier, courierEvent, poseOf } from '../src/courier-motion.js';

const { calls, ctx } = stubCanvas();
const L = await import('../src/art/looks.js'), { BUILDS_2, SPRITES_2 } = await import('../src/art/looks-2.js'), { LOOKS2 } = await import('../src/art/looks-2-builds.js'), { costumeFit } = await import('../src/art/librarians.js');
const WHO = ['courier', 'cat', 'janitor'], count = (f) => { const g = ctx(); f(g); return g.count.drawImage; };
const poses = () => {
  const out = [];
  for (const motion of [true, false]) for (const ev of [null, 'throw', 'hurt']) for (const steps of [1, 8, 40]) {
    const m = makeCourier(); if (ev) courierEvent(m, ev, { x: 5, y: 5, aim: 1 }, motion);
    for (let i = 0; i < steps; i++) stepCourier(m, 1 / 60, { x: 5, y: 5, vx: 90, vy: -40, aim: 1, moving: true }, motion);
    out.push([poseOf(m, steps, motion), motion]);
  }
  return out;
};
const STATES = [undefined, {}, { crowd: 1, seed: 2, age: 0.1, all: false, side: 3, who: 'cat', streak: 1, lost: 9, heartsK: 1, beat: 0.5 }, { crowd: 0.4, seed: -5, age: 0, all: true, side: 0, who: 'janitor', streak: 0.5, lost: 1, heartsK: 0.3 }];
const PTS = [0, 0, 80, 40, 80, 40, 10, 90, 200, 100, 40, 30, 60, 70, 90, 10];
function all(g, b, l, who) {
  for (const s of STATES) for (const motion of [true, false]) {
    for (const a of [0, -2.5]) L.drawLookBook(g, b, l, 10, 20, a, 1.3, motion, 1, s);
    for (const k of [0, 0.1, 0.3, 0.6, 0.9, 0.999, 1]) { L.drawLookHit(g, b, l, 1, 2, 1, k, 24, motion, s); L.drawLookHitTop(g, b, l, 1, 2, 1, k, 24, motion, s); L.drawLookMark(g, b, l, 1, 2, k, 3, s); L.drawLookPath(g, b, l, PTS, k, motion, s); L.drawLookPathTop(g, b, l, PTS, k, motion, s); if (l === 3) L.drawLookUnlock(g, b, 1, 2, k, motion); }
  }
  for (const [pose, motion] of poses()) for (const s of STATES) {
    const c = costumeFit(who, b, { x: 5, y: 5 }, pose, 1.3), v = s && { ...s, who };
    for (const t of [0, 1.55, 2]) { L.drawLookFloor(g, b, l, c.p, pose, c.gs, t, motion, v); L.drawLookCourierUnder(g, b, l, c.p, pose, c.gs, t, motion, v); L.drawLookCourierOver(g, b, l, c.p, pose, c.gs, t, motion, v); }
  }
}

test('warmLooks builds exactly SPRITES sprites per look, and drawing builds none', () => {   // first: it needs an empty sprite cache
  for (const b of BUILDS_2) {
    const from = calls.canvases; L.warmLooks(b, 3); assert.equal(calls.canvases - from, SPRITES_2[b], b); assert.equal(L.SPRITES[b], SPRITES_2[b]);
    const g = ctx(), was = calls.canvases;
    for (let a = 0; a < 6.3; a += 0.3) for (const s of [{ lost: a / 2, streak: a / 6, seed: Math.round(a * 3), age: a / 20, all: a > 3 }]) { const p = poseOf(makeCourier(), a, true); p.flash = false; L.drawLookBook(g, b, 3, a, a, a, a, true, 1, s); L.drawLookHit(g, b, 3, 0, 0, a, 0.3, 14, true, s); L.drawLookHitTop(g, b, 3, 0, 0, a, 0.7, 14, true, s); L.drawLookMark(g, b, 3, 0, 0, 0, Math.round(a * 3), s); L.drawLookPath(g, b, 3, PTS, 0.1); L.drawLookPathTop(g, b, 3, PTS, 0.1); L.drawLookFloor(g, b, 3, { x: 0, y: 0 }, p, 1, a, true, s); L.drawLookCourierUnder(g, b, 3, { x: 0, y: 0 }, p, 1, a, true, s); L.drawLookCourierOver(g, b, 3, { x: 0, y: 0 }, p, 1, a, true, s); L.drawLookUnlock(g, b, 0, 0, 0.3); }
    assert.equal(calls.canvases, was, `${b}: a sprite was built mid-frame`);
  }
  console.log('sprites per look', JSON.stringify(SPRITES_2));
});

test('every draw function runs for every build, level and librarian, and leaves the canvas as it found it', () => {
  assert.equal(BUILDS_2.length, 9); assert.equal(L.BUILDS.length, 12);
  for (const b of BUILDS_2) for (const l of [1, 2, 3]) for (const who of WHO) {
    const g = ctx(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; L.warmLooks(b, l, who); all(g, b, l, who);
    assert.ok(g.count.drawImage > 0); assert.equal(g.depth, 0, `${b} ${l} ${who}`); assert.equal(g.globalCompositeOperation, 'source-over');
  }
  assert.equal(calls.nan, 0);
});

test('levels: 1 is the book, 2 adds the hit, 3 adds the librarian; a book is one image and the costume at most nine', () => {
  const [pose] = poses()[0], P = { x: 0, y: 0 }; let worst = 0;
  for (const b of BUILDS_2) {
    assert.equal(count((g) => L.drawLookBook(g, b, 1, 0, 0, 0)), 1); assert.equal(count((g) => L.drawLookBook(g, b, 0, 0, 0, 0)), 0);
    assert.equal(count((g) => { L.drawLookHit(g, b, 1, 0, 0, 0, 0.2); L.drawLookHitTop(g, b, 1, 0, 0, 0, 0.2); L.drawLookMark(g, b, 1, 0, 0, 0.2); L.drawLookPath(g, b, 1, PTS, 0.2); }), 0, b);
    assert.ok(count((g) => L.drawLookHit(g, b, 2, 0, 0, 0, 0.2)) > 0 && count((g) => L.drawLookHitTop(g, b, 2, 0, 0, 0, 0.2)) > 0, b);
    const wear = (l) => count((g) => { for (const f of [L.drawLookFloor, L.drawLookCourierUnder, L.drawLookCourierOver]) f(g, b, l, P, pose, 1, 1, true, { lost: 3, streak: 1 }); });
    assert.equal(wear(2), 0, b); assert.ok(wear(3) > 0, b); worst = Math.max(worst, wear(3));
  }
  assert.ok(worst <= 9, `${worst}`);
});

test('the strongest perk leads, ties go to the one taken first, the Masterwork is level 3', () => {
  for (const b of BUILDS_2) {
    const [perk, master] = L.LOOK_PERKS[b]; assert.equal(perk, b); assert.ok(UPGRADES.some((u) => u.id === perk)); assert.deepEqual(UPGRADES.find((u) => u.id === master).requires, [perk]);
    assert.deepEqual(L.leadLook({ leakypen: 2, [b]: 2 }), { build: 'ink', level: 2 }); assert.deepEqual(L.leadLook({ [b]: 2, leakypen: 2 }), { build: b, level: 2 });
    assert.deepEqual(L.leadLook({ leakypen: 2, [b]: 3 }), { build: b, level: 3 }); assert.deepEqual(L.leadLook({ static: 2, [b]: 1, [master]: 1 }), { build: b, level: 3 });
  }
  assert.deepEqual(L.leadLook({ dewey: 1, trilogy: 1, popup: 1 }), { build: 'dewey', level: 1 });
});

test('no enemy hue in any colour, listed or typed into the drawing code; gold only as brass trim', () => {
  for (const b of BUILDS_2) for (const [n, hex] of Object.entries(LOOKS2[b].col)) assert.ok(!isEnemyHue(hex), `${b} ${n} ${hex}`);
  for (const f of ['looks-2.js', 'looks-2-builds.js']) { const src = readFileSync(new URL(`../src/art/${f}`, import.meta.url), 'utf8'); for (const hex of src.match(/#[0-9a-f]{6}\b/gi) || []) assert.ok(!isEnemyHue(hex), `${f} ${hex}`); assert.ok(!src.includes('Math.random') && !src.includes('ffd54a')); }
});

test('a full room fades effects but never to nothing', () => {
  assert.equal(L.lookFade(), 1); assert.equal(L.lookFade({ crowd: 0 }), 1); assert.ok(Math.abs(L.lookFade({ crowd: 1 }) - 0.35) < 1e-9); assert.equal(L.lookFade({ crowd: 9 }), L.lookFade({ crowd: 1 }));
  for (const b of BUILDS_2) { const alpha = (s) => { const g = ctx(), seen = []; g.globalAlpha = 1; const d = g.drawImage; g.drawImage = (...a) => { seen.push(g.globalAlpha); d(...a); }; g.save = g.restore = () => {}; L.drawLookHit(g, b, 3, 0, 0, 0, 0.3, 14, true, s); return seen[0]; }; assert.ok(alpha({ crowd: 1 }) < alpha({}) && alpha({ crowd: 1 }) > 0, b); }
});

test('reduced motion: no footstep shake, no floor dust, and the beat stands still', () => {
  const m = makeCourier(), at = (t, motion) => { const at = [], g = ctx(); g.scale = (x, y) => at.push(x, y); L.drawLookFloor(g, 'audiobook', 3, { x: 0, y: 0 }, poseOf(m, 0, false), 1, t, motion); return at; };
  assert.deepEqual(at(0.1, false), at(0.4, false)); assert.notDeepEqual(at(0.1, true), at(0.4, true));
  let top = 0; for (const [p, motion] of poses()) { top = Math.max(top, L.lookShake('spinebreaker', 3, p, motion)); assert.equal(L.lookShake('spinebreaker', 3, p, false), 0); assert.equal(L.lookShake('spinebreaker', 2, p, true), 0); assert.equal(L.lookShake('dewey', 3, p, true), 0); }
  const step = { feetOn: true, feet: 0 }; assert.ok(L.lookShake('spinebreaker', 3, step, true) > 0.5 && L.lookShake('spinebreaker', 3, step, true) <= 0.9 && top <= 0.9);
  assert.equal(count((g) => L.drawLookFloor(g, 'spinebreaker', 3, { x: 0, y: 0 }, step, 1, 0, false)), 0); assert.equal(count((g) => L.drawLookFloor(g, 'spinebreaker', 3, { x: 0, y: 0 }, step, 1, 0, true)), 1);
});

test('a torn enemy is always drawn: twice while split, once otherwise, and the halves stay within 4 px', () => {
  const n = (b, l, k, motion) => { let c = 0; const g = ctx(); L.drawLookSplit(g, b, l, 5, 5, 14, 1, k, motion, () => c++); assert.equal(g.depth, 0); return c; };
  assert.equal(n('plottwist', 3, 0.3, true), 2); for (const [b, l, k, m] of [['plottwist', 3, 1, true], ['plottwist', 3, 0.3, false], ['plottwist', 1, 0.3, true], ['dewey', 3, 0.3, true], [null, 0, 0, true], ['plottwist', 3, NaN, true]]) assert.equal(n(b, l, k, m), 1);
  for (let k = 0; k < 1; k += 0.05) { const g = ctx(); let far = 0; g.translate = (x, y) => { far = Math.max(far, Math.hypot(x, y)); }; L.drawLookSplit(g, 'plottwist', 3, 5, 5, 14, 1, k, true, () => {}); assert.ok(far <= 4.001); }
});

test('hits stay short, paths stay small, costumes fit all three librarians', () => {
  for (const b of L.BUILDS) assert.ok(L.lookLife(b) >= 0.2 && L.lookLife(b) <= 0.7, b);
  const long = Array.from({ length: 80 }, (_, i) => (i * 37) % 300); assert.ok(count((g) => L.drawLookPath(g, 'bookmark', 3, long, 0.1)) <= 11); assert.equal(count((g) => { L.drawLookPath(g, 'bookmark', 3, [], 0.1); L.drawLookPath(g, 'bookmark', 3, [1, 2], 0.1); L.drawLookPath(g, 'bookmark', 3, null, 0.1); }), 0);
  const pose = poseOf(makeCourier(), 0, true);
  for (const b of BUILDS_2) for (const who of ['cat', 'janitor']) { const f = costumeFit(who, b, { x: 10, y: 20 }, pose, 1); assert.ok(f.gs >= 0.8 && f.gs <= 1.1 && Math.abs(f.p.x - 10) <= 5 && (f.gs !== 1 || f.p.x !== 10 || b === 'trilogy'), `${who} ${b}`); }
});
