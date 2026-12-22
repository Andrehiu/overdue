// The Horror's three small monsters: Squeaker, Long Arm, Whisperer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SQUEAKER, LONG_ARM, WHISPERER, newSqueaker, squeakerStep, newLongArm, longArmStep, longArmHittable, inGrab, longArmSpots, newWhisperer, whispererStep } from '../src/horror-enemies.js';
import { SQUEAKER_STATES, ARM_STATES, WHISPER_STATES } from '../src/art/horror.js';

const DT = 1 / 60;
const run = (fn, e, env, s) => { const ev = []; for (let t = 0; t < s; t += DT) ev.push(...fn(e, DT, env)); return ev; };
const states = (ev) => ev.filter((e) => e.type === 'state').map((e) => e.to);
const at = (x, y) => ({ x, y, r: 11 });

const known = (ev, list) => states(ev).every((s) => list.includes(s));

test('radii match the art', () => {
  assert.deepEqual([SQUEAKER.r, LONG_ARM.r, LONG_ARM.reach, WHISPERER.r], [10, 11, 90, 14]);
});

test('Squeaker: lies still, rattles when close, calms down if you back off', () => {
  const e = newSqueaker(100, 100);
  assert.deepEqual(run(squeakerStep, e, { player: at(300, 100) }, 2), []);
  assert.deepEqual(states(run(squeakerStep, e, { player: at(140, 100) }, 1)), ['warn']);
  assert.deepEqual(states(run(squeakerStep, e, { player: at(300, 100) }, 1)), ['idle']);
});

test('Squeaker: stepped on or hit, it warns, squeals, runs down and breaks', () => {
  for (const env of [{ player: at(100, 100) }, { player: at(600, 100), hit: true }]) {
    const e = newSqueaker(100, 100), first = squeakerStep(e, DT, env);
    assert.equal(e.state, 'warn');
    const ev = run(squeakerStep, e, { player: at(600, 100) }, 5);
    assert.deepEqual(states(ev), ['squeal', 'wound', 'broken']);
    assert.ok(known([...first, ...ev], SQUEAKER_STATES));
    const sounds = ev.filter((x) => x.type === 'sound');
    assert.equal(sounds.length, Math.ceil(SQUEAKER.squeal / SQUEAKER.every));
    assert.ok(sounds.every((s) => s.kind === 'squeak' && s.x === 100 && s.loud > 0.5));
  }
});

test('Long Arm: warns at least 0.6 s with k running 0 to 1, then one grab', () => {
  const e = newLongArm(100, 100, 1, 0), env = { player: at(180, 100) }, ev = [];
  let warned = 0, lastK = 0;
  for (let t = 0; t < 2; t += DT) {
    ev.push(...longArmStep(e, DT, env));
    if (e.state === 'warn') { warned += DT; assert.ok(e.k >= lastK && e.k <= 1); lastK = e.k; }
  }
  assert.deepEqual(states(ev), ['warn', 'grab', 'hidden']);
  assert.ok(known(ev, ARM_STATES) && warned >= 0.6 && lastK > 0.95);
  assert.equal(ev.filter((x) => x.type === 'hit').length, 1);
});

test('Long Arm: the grab area is the drawn strip; a side-step avoids it; a hit sends it back', () => {
  const e = newLongArm(100, 100, 1, 0);
  assert.ok(inGrab(e, { x: 205, y: 100, r: 1 }) && inGrab(e, { x: 150, y: 114, r: 1 }));
  assert.ok(!inGrab(e, { x: 215, y: 100, r: 1 }) && !inGrab(e, { x: 150, y: 120, r: 1 }) && !inGrab(e, { x: 90, y: 100, r: 1 }));
  run(longArmStep, e, { player: at(180, 100) }, 0.2);
  assert.equal(e.state, 'warn'); assert.ok(longArmHittable(e));
  assert.equal(run(longArmStep, e, { player: at(180, 140) }, 1.5).filter((x) => x.type === 'hit').length, 0);
  const e2 = newLongArm(100, 100, 1, 0);
  run(longArmStep, e2, { player: at(180, 100) }, 0.3);
  longArmStep(e2, DT, { player: at(180, 100), hit: true });
  assert.equal(e2.state, 'hit'); assert.ok(!longArmHittable(e2));
  run(longArmStep, e2, { player: at(180, 100) }, 1);
  assert.equal(e2.state, 'hidden', 'it rests before trying again');
  longArmStep(e2, DT, { player: at(180, 100), defeated: true });
  assert.equal(e2.state, 'defeated');
});

test('Long Arm spots are shelf faces with a clear line in front', () => {
  const cols = 12, rows = 8, solid = new Uint8Array(cols * rows);
  solid[3 * cols + 1] = 1;
  const spots = longArmSpots(solid, cols, rows, 30);
  assert.ok(spots.length >= 2);
  for (const s of spots) for (let k = 5; k < LONG_ARM.reach; k += 10) {
    const cx = Math.floor((s.x + s.dx * k) / 30), cy = Math.floor((s.y + s.dy * k) / 30);
    assert.ok(cx >= 0 && cy >= 0 && cx < cols && cy < rows && !solid[cy * cols + cx]);
  }
});

test('Whisperer: fills in 3 steps, shouts, goes quiet, starts again', () => {
  const e = newWhisperer(100, 100, 1), env = { W: 960, H: 540 };
  const full = WHISPERER.first + WHISPERER.step * 3;
  const early = run(whispererStep, e, env, full - 0.2);
  assert.deepEqual(states(early), ['fill1', 'fill2', 'fill3']);
  assert.ok(!early.some((x) => x.type === 'sound'), 'beaten before this, there is no shout');
  const ev = run(whispererStep, e, env, 0.4);
  const shout = ev.filter((x) => x.type === 'sound');
  assert.equal(shout.length, 1); assert.equal(shout[0].kind, 'shout'); assert.equal(shout[0].loud, 1);
  const later = run(whispererStep, e, env, WHISPERER.shout + WHISPERER.idle + 0.2);
  assert.deepEqual(states(later), ['idle', 'fill1']);
  assert.ok(known([...early, ...ev, ...later], WHISPER_STATES));
  assert.ok(e.x !== 100 || e.y !== 100, 'it floats');
});

test('Whisperer: a hit only makes it flinch; defeat stops the shout', () => {
  const e = newWhisperer(100, 100, 1), env = { W: 960, H: 540 };
  run(whispererStep, e, env, WHISPERER.first + 0.5);
  whispererStep(e, DT, { ...env, hit: true });
  assert.equal(e.state, 'hit');
  run(whispererStep, e, env, WHISPERER.hit + 0.05);
  assert.equal(e.state, 'fill1');
  whispererStep(e, DT, { ...env, defeated: true });
  assert.equal(e.state, 'defeated');
  assert.deepEqual(run(whispererStep, e, env, 10), []);
});

test('Whisperer: same seed, same drift', () => {
  const env = { W: 960, H: 540 }, a = newWhisperer(100, 100, 4), b = newWhisperer(100, 100, 4);
  run(whispererStep, a, env, 8); run(whispererStep, b, env, 8);
  assert.deepEqual([a.x, a.y], [b.x, b.y]);
});
