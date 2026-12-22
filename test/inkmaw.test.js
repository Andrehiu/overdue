// Old Inkmaw's rules (src/inkmaw.js).
// `npm test` runs a few fights per noise tier. The full table: SIM=1 node --test test/inkmaw.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../src/inkmaw.js';
import { INKMAW_STATES, SURFACE } from '../src/art/sunken.js';
import { Rng, hashString } from '../src/util.js';
import { makeRoom, randomSpot, measure, table, fight, dodges, SHAPES, SCREENS, NOISE_TIERS, DT } from './boss-sim.mjs';

const FULL = !!process.env.SIM;
const open = { W: 1200, H: 600, player: { x: 600, y: 400, r: 11 }, playerSpeed: 210, level: 0 };
function run(e, seconds, env = {}, until = () => false) {
  const log = [];
  for (let t = 0; t < seconds && !until(); t += DT) for (const v of I.stepInkmaw(e, DT, { ...open, ...env })) log.push({ ...v, at: t, k: e.k });
  return log;
}
const states = (log) => log.filter((v) => v.type === 'state').map((v) => v.to);

test('under, rise, up, attacks, dive, under again; every state is one the art draws', () => {
  const e = I.newInkmaw(1, open);
  assert.ok(e.under);
  const log = run(e, 60, { level: 2 }), seen = states(log);
  assert.deepEqual(seen.slice(0, 2), ['rise', 'up']);
  for (const s of ['warnLunge', 'lunge', 'warnSweep', 'sweep', 'warnSpit', 'spit', 'dive', 'under']) assert.ok(seen.includes(s), s);
  for (const s of seen) assert.ok(INKMAW_STATES.includes(s), s);
  assert.equal(I.INKMAW.surface, SURFACE);
});

test('rise warns for 0.8 s and hurts only at k 0.5; under water he can not be hit', () => {
  const e = I.newInkmaw(1, open);
  run(e, 10, {}, () => e.state === 'rise');
  assert.ok(e.under);
  const player = { x: e.x, y: e.y, r: 11 };
  const log = run(e, 1.2, { player });
  const hit = log.find((v) => v.type === 'hit');
  assert.ok(Math.abs(hit.at - 0.8) < 2 * DT, `${hit.at}`);
  assert.ok(!e.under);
  assert.equal(log.filter((v) => v.type === 'hit').length, 1);
  assert.equal(e.contact, false);
});

test('when the water drops he is stuck on dry floor: more damage, no attacks, then he dives', () => {
  const e = I.newInkmaw(2, open);
  run(e, 10, { level: 2 }, () => e.state === 'up');
  const env = { level: 1, wetAt: (x) => x < 600 };
  const log = run(e, 0.1, env);
  assert.equal(e.state, 'stuck');
  assert.ok(log.some((v) => v.type === 'stuck'));
  assert.equal(e.dmgMult, I.INKMAW.stuckDmg);
  assert.equal(e.under, false);
  assert.ok(!env.wetAt(e.x, e.y), 'stuck in water');
  const after = run(e, I.INKMAW.stuck + 0.2, { ...env, player: { x: e.x, y: e.y, r: 11 } });
  assert.ok(!after.some((v) => v.type === 'hit' || v.type === 'warn'));
  assert.ok(states(after).includes('dive'));
});

test('higher water makes him bolder', () => {
  const warns = (level) => run(I.newInkmaw(3, open), 60, { level }).filter((v) => v.type === 'warn').length;
  assert.ok(warns(3) > warns(2) && warns(2) > warns(0));
});

test('spit leaves pools that slow and then dry up', () => {
  const e = I.newInkmaw(4, open);
  run(e, 90, {}, () => e.pools.length > 0);
  const q = e.pools[0];
  assert.ok(I.poolSlow(e, q.x, q.y) < 1);
  e.state = 'defeated'; e.dur = 99; e.t = 0;
  run(e, I.INKMAW.pool.time + 0.2, { hpFrac: 0 });
  assert.equal(e.pools.length, 0);
});

test('phases follow his health, and he is defeated', () => {
  const e = I.newInkmaw(1, open);
  run(e, 1, { hpFrac: 0.5 });
  assert.equal(e.phase, 2);
  run(e, 1, { hpFrac: 0.2 });
  assert.equal(e.phase, 3);
  const end = run(e, 5, { hpFrac: 0 });
  assert.ok(e.dead && states(end).includes('defeated'));
});

test('every attack has a safe spot the player can reach: every room shape, phone and iPad, 20 seeds, slowed too', () => {
  const seen = { rise: 0, lunge: 0, sweep: 0, spit: 0 };
  let rooms = 0;
  for (const screen of Object.keys(SCREENS)) for (const shape of SHAPES) for (let seed = 1; seed <= 20; seed++) {
    const room = makeRoom(screen, shape, seed), rng = new Rng(hashString(`ink:${screen}:${shape}:${seed}`));
    const speed = seed % 2 ? 210 : 210 * 0.7, slowAt = seed % 4 === 0 ? () => 0.7 : undefined;
    const e = I.newInkmaw(seed, room), done = new Set(), player = { ...randomSpot(room, rng), r: 11 };
    const env = { W: room.W, H: room.H, free: room.free, player, playerSpeed: speed, slowAt, level: 2 };
    rooms++;
    for (let t = 0; t < 90 && done.size < 4; t += DT) {
      const warn = I.stepInkmaw(e, DT, env).find((v) => v.type === 'warn');
      if (!warn) continue;
      const tell = e.tell, what = warn.what, time = what === 'spit' ? warn.time + I.INKMAW.spit.strike : warn.time;
      const r = dodges(room, player, (x, y, pr) => I.inkDanger(tell, x, y, pr), time,
        { speed, slowAt, step: (dt) => I.stepInkmaw(e, dt, env), over: () => e.tell !== tell });
      assert.equal(r.hits, 0, `${screen} ${shape} ${seed} ${what}`);
      if (!done.has(what)) seen[what]++;
      done.add(what);
      Object.assign(player, randomSpot(room, rng));
      e.pools = [];
    }
  }
  for (const [kind, n] of Object.entries(seen)) assert.ok(n >= rooms * 0.9, `${kind} seen in only ${n}/${rooms} rooms`);
});

test('a silent player and a Riot player can both finish; same seed, same fight', () => {
  for (const noise of [0, 0.95]) for (const answers of [true, false]) for (let n = 0; n < 2; n++) assert.ok(fight('inkmaw', n, noise, answers).won, `noise ${noise} ${answers} ${n}`);
  assert.deepEqual(fight('inkmaw', 3, 0.4, true), fight('inkmaw', 3, 0.4, true));
});

test(`simulated player beside today's wing 18 boss: length within 20% at Murmur`, () => {
  const n = FULL ? 100 : 12, mine = measure('inkmaw', n, NOISE_TIERS.murmur, true), today = measure('tome18', n, NOISE_TIERS.murmur, true);
  assert.ok(Math.abs(mine.secs / today.secs - 1) <= 0.2, `${mine.secs} s vs ${today.secs} s`);
  if (FULL) console.table(table('inkmaw', 'tome18', n));
});
