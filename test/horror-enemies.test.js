// The Horror's three small monsters: Squeaker, Long Arm, Whisperer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUEAKER, LONG_ARM, WHISPERER, newSqueaker, squeakerStep, newLongArm, longArmStep, longArmHittable, longArmSpots, newWhisperer, whispererStep } from '../src/horror-enemies.js';

const DT = 1 / 60;
const run = (fn, e, env, s) => { const ev = []; for (let t = 0; t < s; t += DT) ev.push(...fn(e, DT, env)); return ev; };
const states = (ev) => ev.filter((e) => e.type === 'state').map((e) => e.to);
const at = (x, y) => ({ x, y, r: 11 });

test('Squeaker: lies still, twitches when close, calms down if you back off', () => {
  const e = newSqueaker(100, 100);
  assert.deepEqual(run(squeakerStep, e, { player: at(300, 100) }, 2), []);
  assert.deepEqual(states(run(squeakerStep, e, { player: at(140, 100) }, 1)), ['warn']);
  assert.deepEqual(states(run(squeakerStep, e, { player: at(300, 100) }, 1)), ['still']);
});

test('Squeaker: stepped on or hit, it warns, squeals, runs down', () => {
  for (const env of [{ player: at(100, 100) }, { player: at(600, 100), hit: true }]) {
    const e = newSqueaker(100, 100);
    squeakerStep(e, DT, env);
    assert.equal(e.state, 'warn');
    const ev = run(squeakerStep, e, { player: at(600, 100) }, 5);
    assert.deepEqual(states(ev), ['squeal', 'rundown', 'spent']);
    const sounds = ev.filter((x) => x.type === 'sound');
    assert.equal(sounds.length, Math.ceil(SQUEAKER.squeal / SQUEAKER.every));
    assert.ok(sounds.every((s) => s.kind === 'squeak' && s.x === 100 && s.loud > 0.5));
  }
});

test('Long Arm: fingers, warning, then one grab along a straight line', () => {
  const e = newLongArm(100, 100, 1, 0), env = { player: at(180, 100) };
  const ev = [];
  let t = 0, warnedAt = 0, grabAt = 0;
  for (; t < 2; t += DT) {
    const step = longArmStep(e, DT, env); ev.push(...step);
    if (states(step).includes('warn')) warnedAt = t;
    if (states(step).includes('grab')) grabAt = t;
  }
  assert.deepEqual(states(ev), ['fingers', 'warn', 'grab', 'rest']);
  assert.ok(grabAt - warnedAt >= 0.6 - DT);
  assert.equal(ev.filter((x) => x.type === 'hit').length, 1);
});

test('Long Arm: a side-step avoids the grab, and a hit sends it back', () => {
  const e = newLongArm(100, 100, 1, 0);
  run(longArmStep, e, { player: at(180, 100) }, LONG_ARM.fingers + 0.1);
  assert.equal(e.state, 'warn');
  assert.ok(longArmHittable(e));
  assert.equal(run(longArmStep, e, { player: at(180, 140) }, 1).filter((x) => x.type === 'hit').length, 0);
  const e2 = newLongArm(100, 100, 1, 0);
  run(longArmStep, e2, { player: at(180, 100) }, 0.3);
  longArmStep(e2, DT, { player: at(180, 100), hit: true });
  assert.equal(e2.state, 'rest'); assert.ok(!longArmHittable(e2));
});

test('Long Arm spots are shelf faces with a clear line in front', () => {
  const cols = 12, rows = 8, solid = new Uint8Array(cols * rows);
  solid[3 * cols + 1] = 1;
  const spots = longArmSpots(solid, cols, rows, 30);
  assert.ok(spots.length >= 2);
  for (const s of spots) for (let k = 5; k < LONG_ARM.length; k += 10) {
    const cx = Math.floor((s.x + s.dx * k) / 30), cy = Math.floor((s.y + s.dy * k) / 30);
    assert.ok(cx >= 0 && cy >= 0 && cx < cols && cy < rows && !solid[cy * cols + cx]);
  }
});

test('Whisperer: fills in 3 steps, warns, shouts, rests, starts again', () => {
  const e = newWhisperer(100, 100, 1), env = { W: 960, H: 540 };
  const full = WHISPERER.fill * WHISPERER.steps + WHISPERER.warn;
  const early = run(whispererStep, e, env, full - 0.2);
  assert.deepEqual(early.filter((x) => x.type === 'fill').map((x) => x.step), [1, 2, 3]);
  assert.ok(!early.some((x) => x.type === 'sound'), 'beaten before this, there is no shout');
  const ev = run(whispererStep, e, env, 0.4);
  const shout = ev.filter((x) => x.type === 'sound');
  assert.equal(shout.length, 1); assert.equal(shout[0].kind, 'shout'); assert.equal(shout[0].loud, 1);
  assert.equal(e.fill, 0);
  assert.ok(states(run(whispererStep, e, env, WHISPERER.rest)).includes('filling'));
  assert.ok(e.x !== 100 || e.y !== 100, 'it floats');
});

test('Whisperer: same seed, same drift', () => {
  const env = { W: 960, H: 540 }, a = newWhisperer(100, 100, 4), b = newWhisperer(100, 100, 4);
  run(whispererStep, a, env, 8); run(whispererStep, b, env, 8);
  assert.deepEqual([a.x, a.y], [b.x, b.y]);
});
