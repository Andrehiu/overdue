// Courier motion (v1.31.0, Punchy): springs, pose timelines, squash, particles and the motion-off path. Pure maths, no canvas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCourier, stepCourier, courierEvent, poseOf, resetCourier, PUNCHY as P } from '../src/courier-motion.js';
import { lightBucket, bucketVec, dark, light } from '../src/toon.js';

const DT = 1 / 120;
const lcg = (seed = 7) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const still = { x: 100, y: 100, vx: 0, vy: 0, aim: 0, moving: false };
const run = (m, secs, inp = still, on = true) => { for (let i = 0; i < Math.round(secs / DT); i++) stepCourier(m, DT, inp, on); };
const near = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

test('satchel and cap springs stay clamped under a huge shove, then settle to rest', () => {
  const m = makeCourier(lcg());
  for (let i = 0; i < 240; i++) stepCourier(m, DT, { ...still, vx: (i % 2 ? 1 : -1) * 4000, moving: true }, true);   // a violent shake
  assert.ok(Math.abs(m.sat.x) <= P.satClamp && Math.abs(m.sat.y) <= P.satClamp && Math.abs(m.cap.x) <= P.satClamp && Math.abs(m.cap.y) <= P.satClamp);
  run(m, 3);
  assert.ok(Math.hypot(m.sat.x, m.sat.y) < 0.05 && Math.hypot(m.cap.x, m.cap.y) < 0.05, 'settled');
  assert.ok(Math.hypot(m.sat.vx, m.sat.vy) < 0.5);
});

test('turning drags the satchel behind (spring lags the acceleration)', () => {
  const m = makeCourier(lcg());
  run(m, 0.5, { ...still, vx: 0, moving: true });
  for (let i = 0; i < 20; i++) stepCourier(m, DT, { ...still, vx: 40 * i, moving: true }, true);   // speeding up to the right
  assert.ok(m.sat.x < 0, 'the satchel swings back (left) when you accelerate right');
});

test('walk squash: bounded, hop lift at most 1.4 px, shadow shrinks with the hop', () => {
  const m = makeCourier(lcg());
  let lo = 9, hi = 0, lift = 0, shadow = 1;
  for (let i = 0; i < 600; i++) {
    stepCourier(m, DT, { x: 0, y: 0, vx: 190, vy: 0, aim: 0, moving: true }, true);
    const o = poseOf(m, 0, true);
    lo = Math.min(lo, o.along); hi = Math.max(hi, o.along); lift = Math.max(lift, o.hopLift); shadow = Math.min(shadow, o.shadowK);
  }
  assert.ok(lo >= 1 - 0.55 * 0.07 - 1e-9 && hi <= 1 + 0.55 * 0.1 + 1e-9, `along ${lo}..${hi}`);
  assert.ok(lift <= 1.4 + 1e-9 && lift > 1, `lift ${lift}`);
  assert.ok(shadow < 1 && shadow >= 1 - 0.28);
  const o = poseOf(m, 0, true);
  assert.ok(Math.abs(o.leanX) <= P.leanMax && Math.abs(o.arm) <= P.armSwing + 1e-9 && Math.abs(o.feet) <= P.feetReach + 1e-9);
});

test('throw timeline: back 5, snap to +8, settled by 300 ms, book hidden until 350 ms', () => {
  const m = makeCourier(lcg());
  assert.equal(poseOf(m, 0, true).armX, 0);
  courierEvent(m, 'throw');
  const at = (t) => { const k = makeCourier(lcg()); courierEvent(k, 'throw'); run(k, t); return poseOf(k, 0, true); };
  near(at(0.001).armX, 0, 0.1); near(at(0.07).armX, -5, 0.3); near(at(0.125).armX, 8, 0.4); near(at(0.31).armX, 0, 1e-9);
  assert.equal(at(0.2).showBook, false); assert.equal(at(0.34).showBook, false); assert.equal(at(0.36).showBook, true);
  const rest = at(0.4); assert.equal(rest.throwSX, 1); assert.equal(rest.throwSY, 1);
  const snap = at(0.09); assert.ok(snap.throwSX > 1 && snap.throwSY < 1, 'small squash at the snap');
});

test('dash stretches +0.27 along the move (sine over 0.3 s), 6 dust puffs, back to rest', () => {
  const m = makeCourier(lcg());
  courierEvent(m, 'dash', { x: 5, y: 5 });
  assert.equal(m.parts.filter((p) => p.k === 'dust').length, 6);
  run(m, 0.15);
  near(poseOf(m, 0, true).along, 1 + P.dashStretch, 0.01);
  run(m, 0.2);
  near(poseOf(m, 0, true).along, 1, 1e-9);
  run(m, 0.6); assert.equal(m.parts.length, 0, 'puffs fade out');
});

test('hurt: white flash 90 ms, recoil 6 px over 250 ms, cap pops (arc <= 16 px) and is back on by 1.05 s, 3 stars for 0.75 s', () => {
  const m = makeCourier(lcg());
  courierEvent(m, 'hurt', { aim: 0 });
  assert.equal(poseOf(m, 0, true).flash, true);
  near(Math.hypot(poseOf(m, 0, true).recoilX, poseOf(m, 0, true).recoilY), P.hurtRecoil, 0.01);
  let maxD = 0, maxZ = 0, capBack = -1;
  for (let i = 0; i < 160; i++) {
    stepCourier(m, DT, still, true);
    const o = poseOf(m, 0, true), t = m.hurtT;
    maxD = Math.max(maxD, o.capD); maxZ = Math.max(maxZ, o.capZ);
    if (t > 0.1) assert.equal(o.flash, false);
    if (t > 0.26) assert.equal(o.recoilX, 0);
    if (t > 0.76) assert.equal(o.stars, false); else if (t < 0.74) assert.equal(o.stars, true);
    if (capBack < 0 && o.capOn) capBack = t;
  }
  assert.ok(maxD <= 16 + 1e-9 && maxZ <= 16 + 1e-9 && maxD > 15);
  near(capBack, P.capBack, 0.02);
});

test('room clear: one spin over 0.6 s (ease-out) and a 12-page burst', () => {
  const m = makeCourier(lcg());
  courierEvent(m, 'cheer', { x: 0, y: 0 });
  assert.equal(m.parts.filter((p) => p.k === 'page').length, 12);
  run(m, 0.3); const half = poseOf(m, 0, true).spin; assert.ok(half > Math.PI && half < 2 * Math.PI, 'ease-out: past half the turn at half the time');
  run(m, 0.35); assert.equal(poseOf(m, 0, true).spin, 0, 'finished: back to rest');
});

test('all courier particles share one cap of 24 (oldest dropped); loose pages stay at 4', () => {
  const m = makeCourier(lcg(3));
  for (let i = 0; i < 10; i++) { courierEvent(m, 'cheer', { x: 0, y: 0 }); courierEvent(m, 'dash', { x: 0, y: 0 }); assert.ok(m.parts.length <= 24); }
  const k = makeCourier(lcg(9));
  let maxLoose = 0;
  for (let i = 0; i < 1200; i++) { stepCourier(k, DT, { x: 0, y: 0, vx: 200, vy: 0, aim: 0, moving: true }, true); maxLoose = Math.max(maxLoose, k.parts.filter((p) => p.loose).length); assert.ok(k.parts.length <= 24); }
  assert.ok(maxLoose >= 1 && maxLoose <= 4, `loose pages ${maxLoose}`);
});

test('idle after 0.8 s: breathing within 3.5% and the head turns at most 0.7 rad; moving cancels both', () => {
  const m = makeCourier(lcg(5));
  run(m, 0.5); assert.equal(poseOf(m, 0, true).breath, 1);
  let br = 0, turn = 0;
  for (let i = 0; i < 1200; i++) { stepCourier(m, DT, still, true); const o = poseOf(m, 0, true); br = Math.max(br, Math.abs(o.breath - 1)); turn = Math.max(turn, Math.abs(o.headTurn)); }
  assert.ok(br > 0.02 && br <= P.breath + 1e-9, `breath ${br}`); assert.ok(turn > 0.1 && turn <= P.lookMax + 1e-9, `turn ${turn}`);
  run(m, 0.2, { ...still, vx: 150, moving: true });
  const o = poseOf(m, 0, true); assert.equal(o.breath, 1); assert.equal(o.headTurn, 0);
});

test('every timeline ends at rest', () => {
  const m = makeCourier(lcg());
  for (const k of ['throw', 'dash', 'hurt', 'cheer']) courierEvent(m, k, { x: 0, y: 0, aim: 1 });
  run(m, 2);
  const o = poseOf(m, 1, true);
  assert.deepEqual([o.along, o.armX, o.spin, o.throwSX, o.recoilX, o.capFly, o.stars, o.showBook, o.flash, m.parts.length], [1, 0, 0, 1, 0, false, false, true, false, 0]);
});

test('motion off: neutral pose, no particles, no cap pop; only the hurt flash stays', () => {
  const m = makeCourier(lcg());
  for (const k of ['throw', 'dash', 'hurt', 'cheer']) courierEvent(m, k, { x: 0, y: 0, aim: 1 }, false);
  run(m, 0.05, { x: 0, y: 0, vx: 300, vy: 0, aim: 0, moving: true }, false);
  const o = poseOf(m, 0, false);
  assert.equal(o.flash, true, 'the white flash still shows a hit');
  assert.deepEqual([o.along, o.hopLift, o.leanX, o.recoilX, o.armX, o.spin, o.breath, o.headTurn, o.capFly, o.stars, o.showBook, o.capOn, m.parts.length], [1, 0, 0, 0, 0, 0, 1, 0, false, false, true, true, 0]);
  run(m, 0.2, still, false);
  assert.equal(poseOf(m, 0, false).flash, false);
});

test('resetCourier clears every timer and particle', () => {
  const m = makeCourier(lcg());
  courierEvent(m, 'cheer', { x: 0, y: 0 }); courierEvent(m, 'hurt', { aim: 0 }); resetCourier(m);
  assert.equal(m.parts.length, 0); assert.equal(poseOf(m, 0, true).flash, false); assert.equal(poseOf(m, 0, true).stars, false);
});

test('toon light: 8 buckets, world upper-left', () => {
  assert.equal(lightBucket(0), lightBucket(2 * Math.PI));
  const seen = new Set(); for (let i = 0; i < 64; i++) seen.add(lightBucket((i / 64) * 2 * Math.PI));
  assert.equal(seen.size, 8);
  const [x, y] = bucketVec(lightBucket(0)); assert.ok(x < 0 && y < 0, 'unrotated: the light is up and to the left');
  const [x2, y2] = bucketVec(lightBucket(Math.PI)); assert.ok(x2 > 0 && y2 > 0, 'turned round: it is down and to the right (it stays in world space)');
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255); };
  assert.ok(lum(dark('#e8743c')) < lum('#e8743c') && lum(light('#e8743c')) > lum('#e8743c'));
});
