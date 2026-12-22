// The Quiet One: state machine, fairness, lure, off switch, and simulated players on real story rooms.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as A from '../src/arena.js';
import { Rng } from '../src/util.js';
import { QUIET, SOUND, QUIET_STATES, step, newQuietOne, makePath, speedFor, noiseTier, hearRange, inWedge, leadPoint } from '../src/quiet-one.js';
import * as ART from '../src/art/horror.js';

const DT = 1 / 30;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const SHAPES = ['scatter', 'aisles', 'pillars', 'maze', 'reading', 'bridge'];
const PHONE = A.gridForAspect(844 / 390, true);

/** A real story room, its path function, and an env with the player in the centre. */
function room(seed) {
  A.setGrid(...PHONE);
  const a = A.generateArena(seed, 1 + (seed % 7), 3 + (seed % 5), SHAPES[seed % SHAPES.length]);
  const solid = a.walk || a.solid, path = makePath(solid, A.COLS, A.ROWS, A.CELL);
  const env = { W: A.W, H: A.H, player: { x: A.W / 2, y: A.H / 2, r: 11 }, path, free: path.free, noise: 0, sounds: [] };
  A.setGrid(32, 18);
  return env;
}
/** An empty room with no path function: it walks straight. */
const open = (over = {}) => ({ W: 960, H: 540, player: { x: 900, y: 500, r: 11 }, noise: 0, sounds: [], ...over });
const place = (env, x, y, seed = 1) => { const q = newQuietOne(seed, env); q.x = x; q.y = y; q.goal = { x, y: y + 200 }; return q; };
const snd = (x, y, kind) => ({ x, y, kind, loud: SOUND[kind] });
/** Step until `done(events)` or `max` seconds; returns {t, ev}. */
function until(q, env, done, max = 30) {
  const all = [];
  for (let t = DT; t < max; t += DT) {
    const ev = step(q, DT, env); env.sounds = []; all.push(...ev);
    if (done(ev)) return { t, ev: all };
  }
  assert.fail(`not reached in ${max}s (state ${q.state})`);
}
const is = (s) => (ev) => ev.some((e) => e.type === 'state' && e.to === s);

test('state names, radius and footprint match the art', () => {
  assert.deepEqual(QUIET_STATES, ART.QUIET_STATES);
  assert.equal(QUIET.r, 16);
  assert.deepEqual([QUIET.wedge.len, QUIET.wedge.half, QUIET.print.step, QUIET.print.life, QUIET.flicker.r], [74, 0.6, 26, 5, 320]);
});

test('the strike is a wedge in front of it', () => {
  const q = { x: 0, y: 0 }, p = (x, y) => ({ x, y, r: 10 });
  assert.ok(inWedge(q, 0, p(60, 0)) && inWedge(q, 0, p(50, 30)));
  assert.ok(!inWedge(q, 0, p(-60, 0)) && !inWedge(q, 0, p(0, 60)) && !inWedge(q, 0, p(95, 0)));
});

test('the aim leads a heard heading and locks when the warning starts', () => {
  const env = open(), q = place(env, 300, 300);
  let x = 540, warn = null;
  env.sounds = [snd(360, 300, 'kill')];
  for (let n = 0; n < 90 && !warn; n++) {
    if (n % 9 === 0) env.sounds.push(snd((x -= 30), 300, 'step'));   // walking left at 100 px/s
    warn = step(q, DT, env).find((e) => e.type === 'warn'); env.sounds = [];
  }
  assert.ok(warn, 'it winds up');
  const p = leadPoint(q);
  assert.ok(p.x < q.track.x && q.track.x - p.x <= QUIET.lead.max, `leads ${(q.track.x - p.x).toFixed(0)}px`);
  assert.ok(dist(q, q.aim) <= QUIET.wedge.len + 1e-6, 'never beyond its reach');
  const aim = { ...q.aim }, angle = warn.angle;
  let strike = null;
  for (let n = 0; n < 60 && !strike; n++) {
    if (n % 9 === 0) env.sounds = [snd(q.x, q.y + 60 + n, 'step')];   // turns away
    const ev = step(q, DT, env); env.sounds = [];
    strike = ev.find((e) => e.type === 'strike');
    if (!strike) assert.deepEqual(q.aim, aim);
  }
  assert.equal(strike.angle, angle);
});

test('noise tier edges are an input, defaulting to the noise module\'s', () => {
  assert.deepEqual(QUIET.tiers, [0.3, 0.6, 0.88]);
  assert.deepEqual([0.29, 0.3, 0.6, 0.88].map((n) => noiseTier(n)), [0, 1, 2, 3]);
  assert.equal(noiseTier(0.3, true, [0.5, 0.6, 0.7]), 0);
});

test('two warnings are never closer than 4 s, even when books cancel them', () => {
  const env = open(), q = place(env, 300, 300), at = [];
  for (let t = 0; t < 60; t += DT) {
    env.sounds = [snd(q.x + 20, q.y, 'kill')];
    env.bookHits = q.state === 'reach' ? [{ dx: 1, dy: 0 }] : [];
    if (step(q, DT, env).some((e) => e.type === 'warn')) at.push(t);
  }
  assert.ok(at.length > 3 && at.every((t, i) => !i || t - at[i - 1] >= QUIET.warnGap - 1e-6), at.map((t) => t.toFixed(1)).join(' '));
});

test('each state change: a clear sound goes notice, hunt, warn, strike, lose, wander', () => {
  const env = open(), q = place(env, 100, 100);
  env.sounds = [snd(260, 100, 'kill')];
  const r = until(q, env, is('wander'));
  assert.deepEqual(r.ev.filter((e) => e.type === 'state').map((e) => e.to), ['notice', 'hunt', 'reach', 'strike', 'lost', 'wander']);
});

test('a faint sound goes listen first; too far away is not heard', () => {
  const env = open(), q = place(env, 100, 100);
  env.sounds = [snd(100 + hearRange(SOUND.kill) * 0.9, 100, 'kill')];
  step(q, DT, env); assert.equal(q.state, 'listen');
  const q2 = place(env, 100, 100);
  env.sounds = [snd(100 + hearRange(SOUND.kill) + 5, 100, 'kill')];
  step(q2, DT, env); assert.equal(q2.state, 'wander');
  assert.ok(hearRange(1) > hearRange(0.5), 'louder reaches further');
});

test('quiet sounds are looked into but never struck', () => {
  const env = open(), q = place(env, 100, 100);
  env.sounds = [snd(130, 100, 'throw')];
  const r = until(q, env, is('wander'));
  assert.ok(r.ev.some((e) => e.type === 'state' && e.to === 'hunt'));
  assert.ok(!r.ev.some((e) => e.type === 'warn' || e.type === 'strike'));
});

test('it goes to where the sound was, not to the player, and the strike lands where it aimed', () => {
  const env = open({ player: { x: 320, y: 100, r: 11 } }), q = place(env, 100, 100);
  env.sounds = [snd(300, 100, 'kill')];
  until(q, env, is('reach'));
  env.player = { x: 300, y: 250, r: 11 };   // side-step during the warning
  const r = until(q, env, is('strike'));
  const s = r.ev.find((e) => e.type === 'strike');
  assert.ok(dist(s, { x: 300, y: 100 }) <= QUIET.arrive && Math.abs(s.angle) < 0.01, 'aimed at the sound');
  assert.ok(!r.ev.some((e) => e.type === 'hit'));
});

test('warning lasts at least 0.6 s, one strike is one normal hit, then it backs off', () => {
  const env = open({ player: { x: 300, y: 100, r: 11 } }), q = place(env, 100, 100);
  env.sounds = [snd(300, 100, 'kill')];
  until(q, env, is('reach'));
  const r = until(q, env, is('strike'));
  assert.ok(r.t >= 0.6, `warned ${r.t.toFixed(2)}s`);
  const hits = r.ev.filter((e) => e.type === 'hit');
  assert.equal(hits.length, 1); assert.equal(hits[0].damage, 1);
  until(q, env, is('lost'));
  const back = [];
  for (let t = 0; t < QUIET.lost - 0.1; t += DT) { env.sounds = [snd(q.x, q.y, 'kill')]; back.push(...step(q, DT, env)); }
  assert.equal(q.state, 'lost', 'deaf to new kills while it backs off');
  assert.ok(!back.some((e) => e.type === 'strike'));
  assert.ok(dist(q, { x: 300, y: 100 }) > 150, 'it moved away');
});

test('slower than the player at every noise tier, including Riot', () => {
  for (const state of Object.keys(QUIET.speed)) for (let tier = 0; tier <= 3; tier++) for (const ps of [210, 150]) assert.ok(speedFor(state, tier, ps) < ps, `${state} t${tier}`);
  assert.equal(noiseTier(1), 3);
  const env = open({ noise: 1, playerSpeed: 210 }), q = place(env, 50, 50);
  env.sounds = [snd(900, 500, 'shhh')];
  for (let t = 0; t < 4; t += DT) {
    const x = q.x, y = q.y; step(q, DT, env); env.sounds = [];
    assert.ok(Math.hypot(q.x - x, q.y - y) <= 210 * DT * QUIET.maxShare + 1e-6);
  }
});

test('noise raises hearing and speed; noiseEffect false ignores the meter', () => {
  assert.ok(speedFor('hunt', 3) > speedFor('hunt', 0));
  const far = snd(100 + hearRange(SOUND.kill, 0) + 40, 100, 'kill');
  const loud = open({ noise: 1, sounds: [far] }), q = place(loud, 100, 100);
  step(q, DT, loud); assert.notEqual(q.state, 'wander');
  const off = open({ noise: 1, noiseEffect: false, sounds: [far] }), q2 = place(off, 100, 100);
  step(q2, DT, off); assert.equal(q2.state, 'wander');
  off.sounds = [snd(200, 100, 'kill')]; step(q2, DT, off); assert.equal(q2.state, 'notice', 'single sounds still work');
});

test('SHHH! resets the meter and it rushes to the old spot, from any distance', () => {
  const env = open({ player: { x: 850, y: 450, r: 11 } }), q = place(env, 40, 40);
  env.sounds = [snd(850, 450, 'shhh')];
  const first = step(q, DT, env);
  assert.ok(first.some((e) => e.type === 'resetNoise'));
  assert.equal(q.state, 'rush');
  env.sounds = []; env.player = { x: 200, y: 450, r: 11 };   // bank, then move
  const r = until(q, env, is('strike'));
  const s = r.ev.find((e) => e.type === 'strike');
  assert.ok(dist(s, { x: 850, y: 450 }) <= QUIET.arrive && inWedge(s, s.angle, { x: 850, y: 450, r: 1 }));
  assert.ok(!r.ev.some((e) => e.type === 'hit'));
});

test('SHHH! during a back-off is remembered and rushed afterwards', () => {
  const env = open(), q = place(env, 100, 100);
  env.sounds = [snd(150, 100, 'kill')];
  until(q, env, is('lost'));
  env.sounds = [snd(700, 300, 'shhh')];
  step(q, DT, env); env.sounds = [];
  assert.equal(q.state, 'lost');
  until(q, env, is('rush'));
  assert.deepEqual([q.target.x, q.target.y], [700, 300]);
});

test('lure: the strike hits everything in reach for heavy damage, the boss included', () => {
  const env = open({ targets: [{ id: 'a', x: 300, y: 110, r: 12, kind: 'enemy' }, { id: 'b', x: 340, y: 100, r: 40, kind: 'boss' }, { id: 'far', x: 500, y: 100, r: 12, kind: 'enemy' }] });
  const q = place(env, 100, 100);
  env.sounds = [snd(300, 100, 'bait')];
  const hits = until(q, env, is('strike')).ev.filter((e) => e.type === 'hit');
  assert.deepEqual(hits.map((h) => [h.target, h.id, h.frac]), [['enemy', 'a', QUIET.damage.enemy], ['boss', 'b', QUIET.damage.boss]]);
});

test('books push it back briefly and can\'t be chained', () => {
  const env = open({ bookHits: [{ dx: 1, dy: 0 }] }), q = place(env, 200, 200);
  let driven = 0, pushes = 0;
  for (let t = 0; t < 30; t += DT) { const ev = step(q, DT, env); pushes += ev.filter((e) => e.type === 'driven').length; if (q.state === 'driven') driven += DT; }
  assert.ok(pushes <= Math.ceil(30 / QUIET.pushCd), `${pushes} pushes`);
  assert.ok(driven / 30 < 0.2, `driven ${(100 * driven / 30).toFixed(0)}% of the time`);
});

test('a push cancels a warning, and it can\'t interrupt a strike', () => {
  const env = open(), q = place(env, 100, 100);
  env.sounds = [snd(150, 100, 'kill')];
  until(q, env, is('reach'));
  env.bookHits = [{ dx: -1, dy: 0 }];
  const ev = step(q, DT, env); env.bookHits = [];
  assert.equal(q.state, 'driven');
  assert.ok(!ev.some((e) => e.type === 'strike'));
  until(q, env, is('wander'));
});

test('appears at a safe distance and never wanders to a door', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const env = room(seed);
    env.doors = [{ x: 0, y: env.H / 2 }, { x: env.W, y: env.H / 2 }];
    const q = newQuietOne(seed, env);
    assert.ok(dist(q, env.player) >= QUIET.safe, `seed ${seed}: appeared ${dist(q, env.player).toFixed(0)}px away`);
    for (let i = 0; i < 1800; i++) { step(q, DT, env); if (q.state === 'wander') assert.ok(env.doors.every((d) => dist(q.goal, d) >= QUIET.doorClear)); }
  }
});

test('never stuck for more than 3 s, even with a path function that leads nowhere', () => {
  const broken = [() => null, () => ({ x: 0, y: 0 }), () => ({ x: 0, y: -1 }), (x) => ({ x: Math.floor(x / 4) % 2 ? -1 : 1, y: 0 })];
  const envs = broken.map((path) => open({ path }));
  for (let seed = 1; seed <= 20; seed++) envs.push(room(seed));
  for (const [i, env] of envs.entries()) {
    const q = newQuietOne(i + 1, env), rng = new Rng(i + 9);
    let anchor = { x: q.x, y: q.y }, still = 0, worst = 0;
    for (let n = 0; n < 2400; n++) {
      env.sounds = rng.chance(0.01) ? [snd(rng.float(0, env.W), rng.float(0, env.H), 'kill')] : [];
      step(q, DT, env);
      const moving = ['wander', 'hunt', 'lost', 'rush'].includes(q.state);
      if (!moving || dist(q, anchor) > QUIET.stuckMove) { anchor = { x: q.x, y: q.y }; still = 0; } else worst = Math.max(worst, still += DT);
      assert.ok(q.x >= 0 && q.y >= 0 && q.x <= env.W && q.y <= env.H && QUIET_STATES.includes(q.state));
    }
    assert.ok(worst <= 3, `room ${i}: stuck ${worst.toFixed(1)}s`);
  }
});

test('footprints, lamp flickers and the alert number', () => {
  const env = open({ lamps: [{ x: 300, y: 100 }, { x: 600, y: 100 }, { x: 100, y: 540 }], reduced: { motion: true } }), q = place(env, 100, 100);
  env.sounds = [snd(650, 100, 'shout')];
  const calm = q.alert;
  const r = until(q, env, is('reach'));
  const lamps = r.ev.filter((e) => e.type === 'flicker');
  assert.deepEqual([...new Set(lamps.map((e) => e.lamp))].sort(), [0, 1], 'the lamps on its path, not the far one');
  assert.ok(lamps[1].in > lamps[0].in && lamps[0].steady);
  const prints = r.ev.filter((e) => e.type === 'footprint');
  assert.ok(prints.length > 5 && Math.abs(prints[0].angle) < 0.01 && prints[0].side === -prints[1].side);
  assert.ok(lamps.every((l) => l.k > 0 && l.k <= 1) && q.prints.every((p) => p.k >= 0 && p.k <= 1));
  assert.ok(q.prints.every((p) => p.age <= QUIET.print.life) && q.prints.length <= QUIET.print.max);
  assert.ok(q.alert > calm && q.alert <= 1);
});

test('same seed, same run', () => {
  const run = (seed) => {
    const env = room(3), q = newQuietOne(seed, env), rng = new Rng(5), log = [];
    for (let n = 0; n < 1800; n++) {
      env.sounds = rng.chance(0.02) ? [snd(rng.float(0, env.W), rng.float(0, env.H), 'kill')] : [];
      log.push(...step(q, DT, env).map((e) => JSON.stringify(e)), `${q.x.toFixed(3)},${q.y.toFixed(3)}`);
    }
    return log.join('|');
  };
  assert.equal(run(7), run(7));
  assert.notEqual(run(7), run(8));
});

// ---- Simulated players ----
const FOUND = 150;   // "found" = a strike lands within this many px of the player
// Each walks the room at random. `react` = seconds after a warning before stepping out of the circle (null = ignores it).
const PLAYERS = {
  quiet: { walk: 110, stepEvery: 0.4, killEvery: 0, dashEvery: 0, shhhEvery: 0, noise: 0, react: 0.25 },
  careless: { walk: 150, stepEvery: 0.4, killEvery: 2.5, killDist: [40, 160], dashEvery: 3, shhhEvery: 15, noise: 0.45, react: null },
  'careless, dodges': { walk: 150, stepEvery: 0.4, killEvery: 2.5, killDist: [40, 160], dashEvery: 3, shhhEvery: 15, noise: 0.45, react: 0.3 },
  loud: { walk: 190, stepEvery: 0.3, killEvery: 0.7, killDist: [30, 120], dashEvery: 2, shhhEvery: 20, noise: 0.95, react: null },
  'loud, stands still': { walk: 0, stepEvery: 0.3, killEvery: 0.7, killDist: [30, 120], dashEvery: 2, shhhEvery: 20, noise: 0.95, react: null },
  'loud, dodges': { walk: 190, stepEvery: 0.3, killEvery: 0.7, killDist: [30, 120], dashEvery: 2, shhhEvery: 20, noise: 0.95, react: 0.3 },
};

function play(cfg, seed, seconds = 60) {
  const env = room(seed), p = env.player, rng = new Rng(1000 + seed), q = newQuietOne(seed, env);
  const freeSpot = () => { for (;;) { const s = { x: rng.float(30, env.W - 30), y: rng.float(30, env.H - 30) }; if (env.free(s.x, s.y)) return s; } };
  let goal = freeSpot(), hits = 0, warns = 0, found = false, dodge = null, next = 0, last = null;
  const gaps = [];
  const due = (every) => every && rng.chance(DT / every);
  for (let t = 0; t < seconds; t += DT) {
    if (dist(p, goal) < 25) goal = freeSpot();
    let dir = env.path(p.x, p.y, goal.x, goal.y) || { x: (goal.x - p.x) / (dist(p, goal) || 1), y: (goal.y - p.y) / (dist(p, goal) || 1) };
    let speed = cfg.walk;
    if (dodge && t >= dodge.at) {
      if (inWedge(dodge, dodge.angle, p, 1.2)) {
        const side = Math.sin(Math.atan2(p.y - dodge.y, p.x - dodge.x) - dodge.angle) >= 0 ? 1 : -1;
        dir = { x: -Math.sin(dodge.angle) * side, y: Math.cos(dodge.angle) * side }; speed = 210;
      } else speed = 0;
    }
    p.x = Math.min(env.W - 11, Math.max(11, p.x + dir.x * speed * DT)); p.y = Math.min(env.H - 11, Math.max(11, p.y + dir.y * speed * DT));
    const sounds = [];
    if ((next -= DT) <= 0) { next = cfg.stepEvery; sounds.push(snd(p.x, p.y, 'step')); }
    if (due(cfg.killEvery)) {
      const a = rng.float(0, Math.PI * 2), r = rng.float(...cfg.killDist);
      sounds.push(snd(Math.min(env.W, Math.max(0, p.x + Math.cos(a) * r)), Math.min(env.H, Math.max(0, p.y + Math.sin(a) * r)), 'kill'));
    }
    if (due(cfg.dashEvery)) sounds.push(snd(p.x, p.y, 'dash'));
    if (due(cfg.shhhEvery)) sounds.push(snd(p.x, p.y, 'shhh'));
    env.sounds = sounds; env.noise = cfg.noise;
    for (const e of step(q, DT, env)) {
      if (e.type === 'warn') { warns++; if (last != null) gaps.push(t - last); last = t; if (cfg.react != null) dodge = { x: e.x, y: e.y, angle: e.angle, at: t + cfg.react }; }
      if (e.type === 'strike') { dodge = null; if (dist(e, p) <= FOUND) found = true; }
      if (e.type === 'hit' && e.target === 'player') hits++;
    }
    if (q.state !== 'reach' && q.state !== 'strike') dodge = null;
  }
  return { hits, warns, found, gaps };
}

function sim(name, rooms) {
  let hits = 0, warns = 0, found = 0, hit = 0;
  const gaps = [];
  for (let seed = 1; seed <= rooms; seed++) {
    const r = play(PLAYERS[name], seed);
    hits += r.hits; warns += r.warns; gaps.push(...r.gaps); if (r.found) found++; if (r.hits) hit++;
  }
  return { player: name, rooms, 'hits/min': +(hits / rooms).toFixed(2), 'warnings/min': +(warns / rooms).toFixed(2), 'rooms found %': Math.round((100 * found) / rooms), 'rooms hit %': Math.round((100 * hit) / rooms),
    'gap min s': gaps.length ? +Math.min(...gaps).toFixed(1) : null, 'gap median s': gaps.length ? +gaps.sort((a, b) => a - b)[gaps.length >> 1].toFixed(1) : null };
}

test('quiet play is not found in 60 s on 20 real rooms; simulated players over 100 rooms each', (t) => {
  const table = Object.keys(PLAYERS).map((n) => sim(n, 100));
  for (const row of table) t.diagnostic(JSON.stringify(row));
  const by = Object.fromEntries(table.map((r) => [r.player, r]));
  const q20 = sim('quiet', 20);
  t.diagnostic(`quiet, 20 seeds: ${JSON.stringify(q20)}`);
  assert.equal(q20['rooms found %'], 0); assert.equal(q20['hits/min'], 0);
  assert.ok(by.loud['rooms found %'] >= 75, `a loud room is found (${by.loud['rooms found %']}%)`);
  assert.ok(by.loud['hits/min'] >= 0.8 && by.loud['hits/min'] <= 1.5, `walking alone must not beat it (${by.loud['hits/min']}/min)`);
  for (const n of ['loud, dodges', 'careless, dodges']) assert.ok(by[n]['hits/min'] <= 0.1, `${n}: the warning is enough (${by[n]['hits/min']}/min)`);
  for (const r of table) assert.ok(r['gap min s'] == null || r['gap min s'] >= 4, `${r.player}: warnings ${r['gap min s']}s apart`);
});
