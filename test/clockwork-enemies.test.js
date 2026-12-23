// The Clockwork Archive's monsters and boss: every state change, fairness. Simulated players: clockwork-sim-*.test.js.
// The full 100-room tables (all four tiers, about 5 min): CLOCK_SIM=100 node --test test/clockwork-*.test.js
import { timed } from '../scripts/qa/stats.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { Rng } from '../src/util.js';
import { chooseTarget } from '../src/autoaim.js';
import { makePath } from '../src/quiet-one.js';
import { NOISE } from '../src/noise.js';
import { DT, ROOMS, NOISES, DRY, PHONE, dist, room, freeSpot } from './clockwork-sim.mjs';
import { createGears, updateGears, carry, bend, reverseGears } from '../src/gears.js';
import { CLOCK, step, stepAll, newTick, newShark, newCrab, newCuckoo, cuckooSpot, newGrandfather, grandfatherSpot, sweepOf, inSweep, safeSpot, safeReach, swingLen, planRow, newTickRing, stepTickRings } from '../src/clockwork-enemies.js';

const open = (over = {}) => ({ W: 960, H: 540, player: { x: 480, y: 300, r: 11 }, rng: new Rng(1), dash: null, ...over });
/** Step until done; returns the events and the states passed through. */
function until(m, env, done, max = 30, list = null) {
  const ev = [], states = [m.state];
  for (let t = 0; t < max; t += DT) {
    ev.push(...(list ? stepAll(list, DT, env) : step(m, DT, env)));
    if (states.at(-1) !== m.state) states.push(m.state);
    assert.ok(m.k >= 0 && m.k <= 1);
    if (done(m)) return { ev, states, t };
  }
  assert.fail(`not reached (state ${m.state})`);
}
const warns = (ev, what) => ev.filter((e) => e.type === 'warn' && e.what === what);

test('tick: walk, crouch, jump, ride, counts from five, one hit', () => {
  const env = open(), m = newTick(200, 300);
  const r = until(m, env, (q) => q.dead);
  assert.deepEqual(r.states, ['walk', 'warn', 'jump', 'ride', 'burst']);
  assert.ok(warns(r.ev, 'tick')[0].time >= 0.6);
  assert.deepEqual(r.ev.filter((e) => e.type === 'count').map((e) => e.n), [5, 4, 3, 2, 1]);
  assert.equal(r.ev.filter((e) => e.type === 'hit').length, 1);
  assert.ok(r.ev.some((e) => e.type === 'burst'));
});

test('tick: DASH throws it off along the dash and it bursts among enemies; the count waits out invulnerability', () => {
  const env = open(), m = newTick(420, 300);
  until(m, env, (q) => q.state === 'ride');
  assert.ok(m.under, 'books cannot hit it on your back');
  env.dash = { x: 1, y: 0 }; step(m, DT, env); env.dash = null;
  assert.equal(m.state, 'thrown');
  env.enemies = [{ x: 560, y: 300, r: 12 }];
  const r = until(m, env, (q) => q.dead);
  const b = r.ev.find((e) => e.type === 'burst');
  assert.ok(b.x > 520 && Math.abs(b.y - 300) < 2 && b.share > 0);
  assert.ok(!r.ev.some((e) => e.type === 'hit'));
  const env2 = open({ inv: true }), m2 = newTick(420, 300);
  until(m2, env2, (q) => q.state === 'ride');
  for (let i = 0; i < 600; i++) step(m2, DT, env2);
  assert.equal(m2.state, 'ride'); env2.inv = false;
  assert.equal(step(m2, DT, env2).filter((e) => e.type === 'hit').length, 1);
});

test('tick: a missed jump goes back to walking; never more than one on the player', () => {
  const env = open(), m = newTick(420, 300);
  until(m, env, (q) => q.state === 'jump');
  env.player = { x: 700, y: 300, r: 11 };
  const r = until(m, env, (q) => q.state !== 'jump');
  assert.equal(m.state, 'walk');
  assert.ok(!r.ev.some((e) => e.type === 'hit'));
  const e2 = open(), ticks = [0, 1, 2, 3].map((i) => newTick(380 + i * 60, 300 + (i % 2) * 40));
  let rides = 0;
  for (let t = 0; t < 40; t += DT) {
    stepAll(ticks, DT, e2);
    const on = ticks.filter((q) => !q.dead && ['warn', 'jump', 'ride'].includes(q.state)).length;
    assert.ok(on <= 1, `${on} ticks at once`);
    rides = Math.max(rides, ticks.filter((q) => q.dead).length);
  }
  assert.equal(rides, 4, 'they take turns');
  const e3 = open(), alone = newTick(420, 300);   // step() on its own: a miss must not lock it out for good
  until(alone, e3, (q) => q.state === 'jump');
  e3.player = { x: 700, y: 300, r: 11 };
  until(alone, e3, (q) => q.state === 'walk');
  until(alone, e3, (q) => q.state === 'warn');
});

test('card shark: circles under, warns, leaps along the line, lies stuck and open, dives', () => {
  const env = open(), m = newShark(100, 100, env.rng);
  assert.ok(m.under);
  const r = until(m, env, (q) => q.state === 'warn');
  assert.ok(warns(r.ev, 'shark')[0].time >= 0.7 && m.under);
  assert.equal(chooseTarget(env.player, [m], 1e4, () => true), null, 'auto-aim leaves it alone under the floor');
  const line = m.line;
  env.player = { x: line.x0, y: line.y0 + 200, r: 11 };   // step aside: the line does not follow
  const rest = until(m, env, (q) => q.state === 'circle', 8);
  assert.deepEqual(rest.states, ['warn', 'leap', 'stuck', 'fin', 'circle']);
  const thud = rest.ev.find((e) => e.type === 'thud');
  assert.ok(dist(thud, { x: line.x1, y: line.y1 }) < 1);
});

test('card shark: always lands on free floor, and bites whoever stays on the line', () => {
  let bites = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const env = open({ rng: new Rng(seed), free: (x, y) => !(x > 560 && x < 620 && y > 200 && y < 400) }), m = newShark(100, 300, env.rng);
    until(m, env, (q) => q.state === 'warn');
    assert.ok(env.free(m.line.x1, m.line.y1));
    bites += until(m, env, (q) => q.state === 'stuck').ev.filter((e) => e.type === 'hit').length;
    assert.ok(env.free(m.x, m.y));
  }
  assert.equal(bites, 40);
});

test('qwerty crab: warns, types a level row with a gap the player fits through, Ding!, slides back', () => {
  const env = open(), m = newCrab(200, 100);
  const r = until(m, env, (q) => q.state === 'slide');
  assert.deepEqual(r.states, ['walk', 'ready', 'type', 'ding', 'slide']);
  const letters = r.ev.filter((e) => e.type === 'letter'), line = r.ev.find((e) => e.type === 'pages').list;
  assert.equal(letters.length, line.length);
  assert.ok(warns(r.ev, 'crab')[0].time >= 0.6 && r.ev.some((e) => e.type === 'ding'));
  assert.ok(line.every((l) => l.vx === 0 && l.vy === line[0].vy && l.y === line[0].y), 'a level row, all moving one way');
  const x = m.x;
  until(m, env, (q) => q.state === 'walk');
  assert.ok(Math.abs(Math.abs(m.x - x) - CLOCK.crab.slide) < 1, 'it slid back');
  for (let seed = 1; seed <= 100; seed++) {
    const crab = { x: 100, y: 100 }, player = { x: 100 + (seed % 7) * 60, y: 300 }, row = planRow(crab, player, new Rng(seed));
    assert.ok(row.letters.every((l) => Math.abs(l.s - row.gap) >= CLOCK.crab.gap / 2));
    assert.ok(Math.abs((player.x - crab.x) * row.dir - row.gap) <= CLOCK.crab.reach + CLOCK.crab.gap / 2, 'the gap is near the player');
  }
  assert.ok(CLOCK.crab.gap >= 4 * 22);
});

test('cuckoo: safe while shut, warns, shouts pages while open, and keeps opening with nobody else left', () => {
  const env = open(), at = cuckooSpot(env), m = newCuckoo(at.x, at.y, env.rng);
  assert.ok(Math.min(at.x, at.y, env.W - at.x, env.H - at.y) <= m.r + 1.5, 'on a wall');
  let openT = 0, last = 0, longest = 0, pages = 0, t = 0;
  const seen = [];
  for (; t < 60; t += DT) {
    for (const e of step(m, DT, env)) {
      if (e.type === 'pages') { pages += e.list.length; assert.equal(m.state, 'shout'); }
      if (e.type === 'state') seen.push(e.to);
      if (e.type === 'warn') assert.ok(e.time >= 0.6);
    }
    assert.equal(m.under, m.state !== 'shout');
    if (!m.under) { openT += DT; longest = Math.max(longest, t - last); last = t; }
  }
  assert.deepEqual(seen.slice(0, 4), ['warn', 'shout', 'shut', 'warn']);
  assert.ok(openT / 60 > 0.3 && longest < 4, `open ${(openT / 60).toFixed(2)}, longest shut ${longest.toFixed(1)} s`);
  assert.ok(pages > 50);
});

const boss = (env) => newGrandfather(env);

test('grandfather: the warning is 0.8 s or more, he runs down after a run of swings, 3 phases speed up gears', () => {
  const env = open({ H: 620, player: { x: 480, y: 420, r: 11 }, gears: createGears({ rects: [] }, 960, 620, 4), hpFrac: 1 }), m = boss(env);
  const phases = [], gearEvents = [], seen = new Set();
  let start = 0, t = 0, down = 0;
  for (const frac of [1, 0.5, 0.2]) {
    env.hpFrac = frac;
    for (const stop = t + 40; t < stop; t += DT) {
      for (const e of step(m, DT, env)) {
        if (e.type === 'warn') assert.ok(e.time >= 0.6, `${e.what} ${e.time}`);
        if (e.type === 'phase') phases.push(e.phase);
        if (e.type === 'gear') gearEvents.push(e.index);
        if (e.type === 'state') {
          seen.add(e.to);
          if (e.to === 'point') { start = t; assert.ok(['left', 'mid', 'right'].includes(m.aim) && m.len >= CLOCK.grandfather.minLen); }
          if (e.to === 'sweep') assert.ok(t - start >= 0.8);
        }
      }
      if (m.state === 'stopped') { down += DT; assert.equal(m.dmgMult, CLOCK.grandfather.stoppedMult); }
    }
  }
  assert.deepEqual(phases, [2, 3]);
  assert.equal(gearEvents.length, 3);
  assert.equal(new Set(gearEvents).size, Math.min(3, env.gears.list.length));
  for (const s of ['idle', 'point', 'sweep', 'warnChime', 'chime', 'warnWeights', 'weights', 'stopped', 'windup']) assert.ok(seen.has(s), s);
  assert.ok(down >= 3);
});

test('grandfather: every pendulum swing has a safe spot the player can reach in time, anywhere in real rooms', (t) => {
  let checked = 0, possible = 0, total = 0;
  for (let seed = 1; seed <= 12; seed++) {
    A.setGrid(...PHONE);
    const W = A.W, H = A.H, at = grandfatherSpot(W, H);
    const a = A.generateArena(seed, 9, 3, DRY[seed % DRY.length]), path = makePath(a.solid, A.COLS, A.ROWS, A.CELL);
    const env = open({ W, H, free: path.free, rng: new Rng(seed) });
    A.setGrid(32, 18);
    for (let y = 20; y < env.H - 11; y += 40) for (let x = 20; x < env.W - 11; x += 40) {
      if (!env.free(x, y) || Math.hypot(x - at.x, y - at.y) < 71) continue;
      env.player = { x, y, r: 11 };
      const m = boss(env);
      for (let i = 0; i < 3; i++) { total++; if (safeSpot(sweepOf(m, i, swingLen(m, env.player, env)), env.player, env, safeReach(env))) possible++; }
      m.t = m.dur;
      step(m, DT, env);
      assert.equal(m.state, 'point', `no fair swing at ${x},${y} seed ${seed}`);
      const spot = safeSpot(m.swing, env.player, env, safeReach(env));
      assert.ok(spot && !inSweep(m.swing, spot.x, spot.y, env.player.r));
      assert.ok(dist(spot, env.player) <= 210 * CLOCK.grandfather.safeWalk * CLOCK.grandfather.point + 1e-9);
      checked++;
    }
  }
  t.diagnostic(`${checked} positions; ${((100 * possible) / total).toFixed(1)}% of all swing/position pairs have a reachable spot (he only picks those)`);
  assert.ok(possible / total > 0.98);
});

test('a walking player ends up under 40 px off after 1 s at Quiet and under 90 px at Riot', (t) => {
  for (const [tier, noise] of NOISES.entries()) {
    let worst = 0, sum = 0, n = 0, onGear = 0, onSum = 0;
    for (let seed = 1; seed <= Math.max(ROOMS, 20); seed++) {
      const rm = room(seed, true, noise), rng = new Rng(seed);
      for (let k = 0; k < 40; k++) {
        const s = freeSpot(rm, rng), a = rng.float(0, Math.PI * 2), p = { ...s }, q = { ...s };
        const start = rm.gears.list.some((g) => dist(g, s) < g.r);
        for (let i = 0; i < 60; i++) {
          const vx = Math.cos(a) * 210 * DT, vy = Math.sin(a) * 210 * DT, c = carry(rm.gears, p.x, p.y, 11, DT, 210);
          p.x += vx + c.dx; p.y += vy + c.dy; q.x += vx; q.y += vy;
        }
        const d = dist(p, q);
        worst = Math.max(worst, d); sum += d; n++; if (start) { onGear++; onSum += d; }
      }
    }
    t.diagnostic(`${NOISE.tiers[tier].id}: after 1 s of walking: mean ${(sum / n).toFixed(1)} px, started on a gear ${(onSum / onGear).toFixed(1)} px, worst ${worst.toFixed(1)} px`);
    assert.ok(worst < (tier === 0 ? 40 : 90), `${NOISE.tiers[tier].id}: ${worst}`);
  }
});

test('time per step: 4 gears, 60 enemies, 100 books stays under 0.3 ms', (t) => {
  const gs = createGears({ rects: [] }, 1150, 540, 2);
  for (let s = 3; gs.list.length < 4; s++) Object.assign(gs, createGears({ rects: [] }, 1150, 540, s));
  const rng = new Rng(1), at = () => { const g = rng.pick(gs.list); return { x: g.x + rng.float(-g.r, g.r), y: g.y + rng.float(-g.r, g.r) }; };
  const enemies = Array.from({ length: 60 }, at), books = Array.from({ length: 100 }, () => ({ ...at(), vx: 520, vy: 0 }));
  const run = (n) => {
    for (let i = 0; i < n; i++) {
      updateGears(gs, DT, { noise: 0.9 });
      for (const e of enemies) { const c = carry(gs, e.x, e.y, 12, DT); e.x += c.dx; e.y += c.dy; }
      for (const b of books) { b.bent = 0; bend(gs, b, DT); }
    }
  };
  run(500);
  const { ms, runs } = timed(() => { const t0 = performance.now(); run(3000); return (performance.now() - t0) / 3000; }, 0.3);
  t.diagnostic(`${ms.toFixed(4)} ms per step (runs: ${runs})`);
  assert.ok(ms < 0.3, `${ms} ms (runs: ${runs})`);
});

test('SHHH! turns the floor the other way', () => {
  const gs = createGears({ rects: [] }, 960, 540, 7), was = gs.list.map((g) => g.dir);
  reverseGears(gs);
  for (let t = 0; t < 4; t += DT) updateGears(gs, DT);
  assert.deepEqual(gs.list.map((g) => -g.dir), was);
});

test('crab: never stands under the SHHH! and DASH buttons, walking or typing, even with the player in that corner', () => {
  const W = 1200, H = 600, under = (m) => (m.x + m.r > W - 210 && m.y + m.r > H - 125) || (m.x + m.r > W - 120 && m.y + m.r > H - 205);
  for (const [px, py, x, y] of [[1150, 570, 600, 500], [1100, 420, 1180, 80], [1000, 560, 100, 560], [1170, 300, 900, 590]]) {
    const env = open({ W, H, player: { x: px, y: py, r: 11 } }), m = newCrab(x, y);
    let typed = 0, inside = 0;
    for (let t = 0; t < 40; t += DT) { step(m, DT, env); if (t > 4 && under(m)) inside++; if (m.state === 'ding') typed++; }
    assert.equal(inside, 0, `player ${px},${py}: under a button for ${(inside * DT).toFixed(1)} s`);
    assert.ok(typed, 'it still types');
  }
});

test('tick: a popped tick swells for 0.6 s, then throws five slow pages', () => {
  const rings = [newTickRing(100, 100)];
  assert.deepEqual(stepTickRings(rings, 0.5), []);
  const [ev] = stepTickRings(rings, 0.11);
  assert.equal(ev.list.length, 5);
  assert.ok(ev.list.every((p) => Math.hypot(p.vx, p.vy) <= 100));
  assert.equal(rings.length, 0);
});
