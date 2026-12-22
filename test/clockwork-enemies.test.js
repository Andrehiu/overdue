// The Clockwork Archive's monsters and boss: every state change, fairness, and simulated players on real rooms.
// npm test runs a short sample. The full 100-room table (all four tiers, about 5 min): CLOCK_SIM=100 node --test test/clockwork-enemies.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { Rng } from '../src/util.js';
import { lineOfSight } from '../src/flowfield.js';
import { chooseTarget, leadPoint } from '../src/autoaim.js';
import { makePath } from '../src/quiet-one.js';
import { NOISE } from '../src/noise.js';
import { createGears, updateGears, carry, bend, aimThrough, reverseGears } from '../src/gears.js';
import { CLOCK, step, stepAll, newTick, newShark, newCrab, newCuckoo, cuckooSpot, newGrandfather, grandfatherSpot, grandfatherKeepOut, sweepOf, inSweep, safeSpot, safeReach, swingLen, planRow } from '../src/clockwork-enemies.js';

const DT = 1 / 60;
const ROOMS = +process.env.CLOCK_SIM || 6;
const SECONDS = process.env.CLOCK_SIM ? 20 : 12;
const SIM_TIERS = process.env.CLOCK_SIM ? [0, 1, 2, 3] : [0, 3];   // the short run: Quiet and Riot
const NOISES = NOISE.tiers.map((t) => t.at);
const DRY = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge'];
const PHONE = A.gridForAspect(844 / 390, true);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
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

// ---- Simulated players ---------------------------------------------------------------------------------------------------

function room(seed, gearsOn, noise, boss_ = false) {
  A.setGrid(...PHONE);
  const a = A.generateArena(seed, 1 + (seed % 7), 2 + (seed % 4), DRY[seed % DRY.length]);
  const path = makePath(a.solid, A.COLS, A.ROWS, A.CELL);
  const keepOut = boss_ ? [grandfatherKeepOut(A.W, A.H)] : [];
  const out = { a, path, W: A.W, H: A.H, COLS: A.COLS, ROWS: A.ROWS, CELL: A.CELL, gears: createGears(a, A.W, A.H, seed, { gears: gearsOn, keepOut }) };
  A.setGrid(32, 18);
  for (let t = 0; t < 2; t += DT) updateGears(out.gears, DT, { noise });
  return out;
}
const solidAt = (rm, x, y) => !rm.path.free(x, y);
function freeSpot(rm, rng) { for (;;) { const s = { x: rng.float(30, rm.W - 30), y: rng.float(30, rm.H - 30) }; if (rm.path.free(s.x, s.y)) return s; } }
/** Move a body by (dx, dy), stopping at shelves and walls. */
function shift(rm, o, dx, dy, r) {
  const x = Math.min(rm.W - r, Math.max(r, o.x + dx)), y = Math.min(rm.H - r, Math.max(r, o.y + dy));
  if (rm.path.free(x, o.y)) o.x = x;
  if (rm.path.free(o.x, y)) o.y = y;
}

/** Auto-throws at chasing enemies. aim: 'helper' (aimThrough) or 'straight'. */
function throwing(seed, gearsOn, noise, aim, seconds = 10) {
  const rm = room(seed, gearsOn, noise), rng = new Rng(500 + seed), gs = rm.gears;
  const p = { ...freeSpot(rm, rng), r: 11 };
  let goal = freeSpot(rm, rng), fireT = 0, thrown = 0, hits = 0, target = null;
  const enemies = [0, 1, 2, 3].map(() => ({ ...freeSpot(rm, rng), r: 13, pvx: 0, pvy: 0 })), books = [];
  const see = (e) => lineOfSight(rm.a.solid, rm.COLS, rm.ROWS, rm.CELL, p.x, p.y, e.x, e.y);
  for (let t = 0; t < seconds; t += DT) {
    updateGears(gs, DT, { noise });
    if (dist(p, goal) < 25) goal = freeSpot(rm, rng);
    const d = rm.path(p.x, p.y, goal.x, goal.y) || { x: (goal.x - p.x) / dist(p, goal), y: (goal.y - p.y) / dist(p, goal) };
    const c = carry(gs, p.x, p.y, p.r, DT, 210);
    shift(rm, p, d.x * 150 * DT + c.dx, d.y * 150 * DT + c.dy, 9);
    for (const e of enemies) {
      const x = e.x, y = e.y, to = rm.path(e.x, e.y, p.x, p.y) || { x: 0, y: 0 }, far = dist(e, p) > 90;
      const g = carry(gs, e.x, e.y, e.r, DT, 210);
      shift(rm, e, (far ? to.x * 80 * DT : 0) + g.dx, (far ? to.y * 80 * DT : 0) + g.dy, e.r);
      e.pvx = (e.x - x) / DT; e.pvy = (e.y - y) / DT;
    }
    if ((fireT -= DT) <= 0) {
      target = chooseTarget(p, enemies, 460, see, target);
      if (target && see(target)) {
        fireT = 0.25; thrown++;
        const L = leadPoint(target, p, 520), a = aim === 'helper' ? aimThrough(gs, p, L, 520) : Math.atan2(L.y - p.y, L.x - p.x);
        books.push({ x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, life: 1.3 });
      }
    }
    for (let i = books.length - 1; i >= 0; i--) {
      const b = books[i];
      bend(gs, b, DT); b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
      const e = enemies.find((q) => dist(q, b) < q.r + 6);
      if (e) { hits++; Object.assign(e, freeSpot(rm, rng), { pvx: 0, pvy: 0 }); target = null; }
      if (e || b.life <= 0 || solidAt(rm, b.x, b.y)) books.splice(i, 1);
    }
  }
  return { thrown, hits };
}

/** One monster against a walking player. `react` = seconds after a warning before answering it (null = ignores everything). */
function fight(kind, seed, gearsOn, noise, react, seconds = SECONDS) {
  const rm = room(seed, gearsOn, noise, kind === 'grandfather'), rng = new Rng(900 + seed), gs = rm.gears;
  const p = { ...(kind === 'grandfather' ? { x: rm.W / 2, y: rm.H * 0.55 } : freeSpot(rm, rng)), r: 11 };
  const env = { W: rm.W, H: rm.H, player: p, rng: new Rng(seed), free: rm.path.free, path: rm.path, gears: gs, dash: null, playerVel: { x: 0, y: 0 }, playerSpeed: 210, enemies: [], hpFrac: 1 };
  let far = freeSpot(rm, rng);
  for (let i = 0; i < 40 && dist(far, p) < 250; i++) far = freeSpot(rm, rng);
  const make = () => kind === 'tick' ? newTick(far.x, far.y) : kind === 'shark' ? newShark(far.x, far.y, env.rng) : kind === 'crab' ? newCrab(far.x, far.y)
    : kind === 'cuckoo' ? (() => { const s = cuckooSpot(env); return newCuckoo(s.x, s.y, env.rng); })() : newGrandfather(env);
  let m = make(), goal = freeSpot(rm, rng), warned = -1, inv = 0, hits = 0, dashT = 0, dashCd = 0, plan = null, rideT = 0;
  const pages = [], rings = [];   // rings: chime strikes on their way, with where their gap is
  const to = (spot, slack = 3) => (dist(p, spot) < slack ? { x: 0, y: 0 } : { x: (spot.x - p.x) / dist(p, spot), y: (spot.y - p.y) / dist(p, spot) });
  for (let t = 0; t < seconds; t += DT) {
    updateGears(gs, DT, { noise });
    env.hpFrac = 1 - t / (seconds * 1.1);
    if (m.dead) { far = freeSpot(rm, rng); m = make(); }
    inv = Math.max(0, inv - DT); env.inv = inv > 0; dashCd -= DT; dashT -= DT;
    if (dist(p, goal) < 25) goal = freeSpot(rm, rng);
    let dir = rm.path(p.x, p.y, goal.x, goal.y) || to(goal), speed = 150;
    const alert = react != null && warned >= 0 && t >= warned + react;
    if (react != null) {
      rideT = m.state === 'ride' ? rideT + DT : 0;
      if (rideT > 0.6 + react && dashCd <= 0) { dashCd = 0.9; dashT = 0.17; const a = rng.float(0, 7); env.dash = { x: Math.cos(a), y: Math.sin(a) }; }
      if (alert && kind === 'tick' && (m.state === 'warn' || m.state === 'jump')) { dir = to({ x: 2 * p.x - m.x, y: 2 * p.y - m.y }); speed = 210; }
      if (alert && kind === 'shark' && m.line && (m.state === 'warn' || m.state === 'leap')) {
        const L = m.line, side = Math.sign((p.x - L.x0) * -Math.sin(L.angle) + (p.y - L.y0) * Math.cos(L.angle)) || 1;
        const off = Math.abs((p.x - L.x0) * -Math.sin(L.angle) + (p.y - L.y0) * Math.cos(L.angle));
        dir = off > 40 ? { x: 0, y: 0 } : { x: -Math.sin(L.angle) * side, y: Math.cos(L.angle) * side }; speed = 210;
      }
      if (kind === 'grandfather') {
        if (alert && m.swing && (m.state === 'point' || m.state === 'sweep')) {
          if (!plan || plan.of !== m.swing) plan = { of: m.swing, spot: safeSpot({ ...m.swing, bob: m.swing.bob + 6 }, p, env, 260) || safeSpot(m.swing, p, env, 260) };
          if (plan.spot) { dir = to(plan.spot); speed = 210; }
        } else if (alert && m.state === 'warnWeights') {
          const c = m.targets.find((q) => dist(q, p) < q.r + 14);
          dir = c ? to({ x: 2 * p.x - c.x + 1, y: 2 * p.y - c.y + 1 }) : { x: 0, y: 0 }; speed = 210;
        } else {   // the gap of the next ring to arrive (shown on the clock during the warning)
          const d = dist(p, m), ring = rings.find((q) => m.r + q.v * (t - q.born) < d + 14);
          const a = ring ? ring.gap : alert && m.state === 'warnChime' ? m.gapA : null;
          if (a != null) { dir = to({ x: m.x + Math.cos(a) * d, y: m.y + Math.sin(a) * d }); speed = 210; }
        }
      }
      // the crab's row is shown while it types: walk to the gap and stay until it has gone by
      if (kind === 'crab' && alert && m.row) plan = { row: m.row, until: t + 2.5 };
      // pages: step off the line of the nearest one that is about to arrive
      let worst = null, soon = 0.55;
      for (const b of pages) {
        const v = Math.hypot(b.vx, b.vy), ahead = ((p.x - b.x) * b.vx + (p.y - b.y) * b.vy) / (v * v), off = ((p.x - b.x) * -b.vy + (p.y - b.y) * b.vx) / v;
        if (ahead > 0 && ahead < soon && Math.abs(off) < 22 && t >= b.born + react) { soon = ahead; worst = { b, off, v }; }
      }
      if (kind === 'crab' && plan && t < plan.until) {
        const off = plan.row.x0 + plan.row.dir * plan.row.gap - p.x;
        dir = Math.abs(off) < 8 ? { x: 0, y: 0 } : { x: Math.sign(off), y: 0 }; speed = 210;
      } else if (worst && kind !== 'grandfather') { const s = Math.sign(worst.off) || 1; dir = { x: (-worst.b.vy / worst.v) * s, y: (worst.b.vx / worst.v) * s }; speed = 210; }
    }
    if (dashT > 0) speed = 690, dir = env.dash; else env.dash = null;
    const c = carry(gs, p.x, p.y, p.r, DT, 210), x = p.x, y = p.y;
    shift(rm, p, dir.x * speed * DT + c.dx, dir.y * speed * DT + c.dy, 9);
    env.playerVel = { x: (p.x - x) / DT, y: (p.y - y) / DT };
    for (const e of step(m, DT, env)) {
      if (e.type === 'warn') { warned = t; if (kind !== 'crab') plan = null; }
      if (e.type === 'hit' && inv <= 0) { hits++; inv = 0.8; }
      if (e.type === 'pages') { for (const b of e.list) pages.push({ ...b, born: t, life: 6 }); if (e.by === 'chime') rings.push({ gap: e.gap, born: t, v: CLOCK.grandfather.chimeSpeed }); }
    }
    for (let i = pages.length - 1; i >= 0; i--) {
      const b = pages[i];
      bend(gs, b, DT, true); b.x += b.vx * DT; b.y += b.vy * DT; b.life -= DT;
      const got = dist(b, p) < 5 + p.r - 2 && inv <= 0 && dashT <= 0;
      if (got) { hits++; inv = 0.8; }
      if (got || b.life <= 0 || b.x < 0 || b.y < 0 || b.x > rm.W || b.y > rm.H || (solidAt(rm, b.x, b.y) && dist(b, m) > 60)) pages.splice(i, 1);
    }
  }
  return hits;
}

test(`auto-throws: hit rate on gears within 5 points of a still floor (${ROOMS} rooms per tier)`, (t) => {
  for (const tier of SIM_TIERS) {
    const noise = NOISES[tier];
    const sum = { off: [0, 0], on: [0, 0], 'on, no helper': [0, 0] };
    for (let seed = 1; seed <= Math.max(ROOMS, 24); seed++) {
      for (const [k, on, aim] of [['off', false, 'straight'], ['on', true, 'helper'], ['on, no helper', true, 'straight']]) {
        const r = throwing(seed, on, noise, aim); sum[k][0] += r.hits; sum[k][1] += r.thrown;
      }
    }
    const rate = Object.fromEntries(Object.entries(sum).map(([k, [h, n]]) => [k, +((100 * h) / n).toFixed(1)]));
    t.diagnostic(`${NOISE.tiers[tier].id}: hit % ${JSON.stringify(rate)} (${sum.on[1]} throws)`);
    assert.ok(rate.on >= rate.off - 5, `${NOISE.tiers[tier].id}: ${rate.on} vs ${rate.off}`);
  }
});

test(`monsters: hits per minute, answering the warnings or ignoring them (${ROOMS} rooms per cell)`, (t) => {
  const table = [];
  for (const kind of ['tick', 'shark', 'crab', 'cuckoo', 'grandfather']) {
    for (const tier of SIM_TIERS) {
      const noise = NOISES[tier];
      const row = { monster: kind, tier: NOISE.tiers[tier].id };
      for (const [label, on, react] of [['still: answers', false, 0.25], ['gears: answers', true, 0.25], ['still: ignores', false, null], ['gears: ignores', true, null]]) {
        let hits = 0;
        for (let seed = 1; seed <= ROOMS; seed++) hits += fight(kind, seed, on, noise, react);
        row[label] = +(hits / ((ROOMS * SECONDS) / 60)).toFixed(2);
      }
      t.diagnostic(JSON.stringify(row)); table.push(row);
    }
  }
  for (const r of table) assert.ok(r['gears: answers'] <= Math.max(1.5, r['gears: ignores'] * 0.6), `${r.monster} ${r.tier}: answering must help (${r['gears: answers']} vs ${r['gears: ignores']})`);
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
  const t0 = performance.now(); run(3000);
  const ms = (performance.now() - t0) / 3000;
  t.diagnostic(`${ms.toFixed(4)} ms per step`);
  assert.ok(ms < 0.3);
});

test('SHHH! turns the floor the other way', () => {
  const gs = createGears({ rects: [] }, 960, 540, 7), was = gs.list.map((g) => g.dir);
  reverseGears(gs);
  for (let t = 0; t < 4; t += DT) updateGears(gs, DT);
  assert.deepEqual(gs.list.map((g) => -g.dir), was);
});
