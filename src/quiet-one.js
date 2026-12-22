// The Quiet One (book 3, The Horror): a former librarian with no mouth who hunts by sound and can't be killed.
// Pure rules (no DOM), unit-tested in test/quiet-one.test.js. It learns where things are ONLY from the sounds in env.sounds;
// the player's position is used just to keep the appearance distance and to test whether a strike landed.
// The game owns drawing, audio, damage and the noise meter; step() returns events for it to act on.
//
// env = { W, H, player: {x, y, r}, playerSpeed, noise: 0..1, noiseEffect (false = ignore the meter),
//         sounds: [{x, y, loud, kind}] (this step only), path(x0, y0, x1, y1) -> unit {x, y} or null,
//         free(x, y) -> bool, targets: [{id, x, y, r, kind: 'enemy' | 'boss'}], bookHits: [{dx, dy}],
//         lamps: [{x, y}], doors: [{x, y}], reduced: {motion} }   (everything but W, H and player is optional)
import { Rng, clamp } from './util.js';
import { computeFlowField } from './flowfield.js';

/** Every number in one block. Distances in px, times in s, speeds in px/s. */
export const QUIET = {
  r: 14,
  speed: { wander: 55, hunt: 115, lose: 90, rush: 160, driven: 150 },
  maxShare: 0.8,                        // never faster than this share of the player's speed, at any noise tier
  playerSpeed: 210,                     // used when env.playerSpeed is missing
  tiers: [0.25, 0.5, 0.8],              // noise at or above these = tier 1 (murmur), 2 (loud), 3 (riot)
  tierSpeed: [1, 1.1, 1.2, 1.3],
  tierHear: [1, 1.15, 1.3, 1.5],
  hear: 620, hearCap: 950,              // hearing distance = loudness x hear x tier, never above hearCap
  clear: 0.65,                          // a sound closer than this share of its range is clear (notice), else faint (listen)
  strikeLoud: 0.2,                      // quieter sounds are looked into but never struck
  decay: 0.1,                           // how fast an old sound loses weight against a new one, per s
  listen: 0.8, notice: 0.5, warn: 0.7, strike: 0.25, huntMax: 9, lose: 4, search: 1.5, driven: 0.9,
  pushCd: 6,                            // books can push it back once per this many seconds
  keep: 0.6,                            // a new sound takes over if it weighs at least this share of the old one
  arrive: 110, strikeR: 64,             // it lunges from up to `arrive` px; the strike circle
  hitShare: 0.8,                        // share of the player's radius that must be inside the strike circle
  damage: { player: 1, enemy: 0.75, boss: 0.12 },   // player: normal hits; enemy and boss: share of max HP
  safe: 320, doorClear: 130,            // never appears closer than `safe` to the player; never wanders to a door
  stuck: 1.2, stuckMove: 12, slip: 1,   // no progress for `stuck` s: walk straight through for `slip` s
  print: { step: 34, life: 6, max: 24 },
  flicker: { r: 120, dur: 0.5, cd: 2.5 },
  alert: { wander: 0.1, listen: 0.35, notice: 0.55, hunt: 0.7, warn: 0.95, strike: 1, lose: 0.3, rush: 0.85, driven: 0.4 },
  alertPerTier: 0.05, alertRate: 4,
};

/** Default loudness (0..1) per sound kind. The game may send its own `loud`. */
export const SOUND = { step: 0.05, throw: 0.1, dash: 0.25, kill: 0.45, bait: 0.9, squeak: 0.8, shout: 1, shhh: 1 };

export const STATES = ['wander', 'listen', 'notice', 'hunt', 'warn', 'strike', 'lose', 'rush', 'driven'];
const MOVING = new Set(['wander', 'hunt', 'lose', 'rush']);

export const noiseTier = (noise, on = true) => (on ? QUIET.tiers.filter((t) => (noise || 0) >= t).length : 0);

export function speedFor(state, tier, playerSpeed = QUIET.playerSpeed) {
  return Math.min((QUIET.speed[state] || 0) * QUIET.tierSpeed[tier], QUIET.maxShare * playerSpeed);
}

export const hearRange = (loud, tier = 0) => Math.min(QUIET.hearCap, loud * QUIET.hear * QUIET.tierHear[tier]);

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearDoor = (p, doors = []) => doors.some((d) => dist(p, d) < QUIET.doorClear);

/** A random free spot, away from doors and from `away` (when given) by `min`; the farthest candidate if none qualifies. */
function pickSpot(rng, env, away = null, min = 0) {
  let best = null, bestD = -1;
  for (let i = 0; i < 40; i++) {
    const p = { x: rng.float(30, env.W - 30), y: rng.float(30, env.H - 30) };
    if ((env.free && !env.free(p.x, p.y)) || nearDoor(p, env.doors)) continue;
    const d = away ? dist(p, away) : 0;
    if (!away || d >= min) return p;
    if (d > bestD) { best = p; bestD = d; }
  }
  return best || { x: env.W / 2, y: env.H / 2 };
}

/** Make it appear, at least QUIET.safe from the player where the room allows. Needs env.W, env.H, env.player. */
export function newQuietOne(seed, env) {
  const rng = new Rng(seed), at = pickSpot(rng, env, env.player, QUIET.safe);
  return {
    rng, x: at.x, y: at.y, r: QUIET.r, angle: 0, state: 'wander', t: 0, goal: pickSpot(rng, env), target: null, aim: null,
    pending: null, pushCd: 0, push: { x: 0, y: 0 }, resume: 'wander', resumeT: 0, alert: QUIET.alert.wander,
    anchor: { x: at.x, y: at.y }, stuckT: 0, slip: 0, walked: 0, foot: 1, prints: [], lampCd: [],
  };
}

function enter(q, state, ev) {
  if (q.state !== state) ev.push({ type: 'state', from: q.state, to: state });
  q.state = state; q.t = 0; q.stuckT = 0; q.anchor = { x: q.x, y: q.y };
}

function flicker(q, i, delay, env, ev) {
  if ((q.lampCd[i] || 0) > 0) return;
  q.lampCd[i] = QUIET.flicker.cd + delay;
  ev.push({ type: 'flicker', lamp: i, in: delay, dur: QUIET.flicker.dur, steady: !!env.reduced?.motion });
}

/** Lamps along the walk to `goal`, with the time the flicker should start at each. */
function flickerPath(q, goal, speed, env, ev) {
  if (!env.lamps?.length || !speed) return;
  const p = { x: q.x, y: q.y }, step = 30;
  for (let i = 0, walked = 0; i < 60 && dist(p, goal) > step; i++, walked += step) {
    env.lamps.forEach((l, k) => { if (dist(p, l) <= QUIET.flicker.r) flicker(q, k, walked / speed, env, ev); });
    const d = env.path?.(p.x, p.y, goal.x, goal.y) || { x: (goal.x - p.x) / dist(p, goal), y: (goal.y - p.y) / dist(p, goal) };
    p.x += d.x * step; p.y += d.y * step;
  }
}

function startRush(q, spot, tier, env, ev) {
  q.target = { x: spot.x, y: spot.y, loud: 1, score: 1, kind: 'shhh' }; q.pending = null;
  enter(q, 'rush', ev);
  flickerPath(q, q.target, speedFor('rush', tier, env.playerSpeed), env, ev);
}

/** The most pressing sound it can hear this step, or null. */
function listenFor(q, tier, sounds) {
  let best = null;
  for (const s of sounds) {
    const loud = s.loud ?? SOUND[s.kind] ?? 0, range = hearRange(loud, tier), d = dist(q, s);
    if (d > range) continue;
    const score = loud * (1 - (0.6 * d) / range);
    if (!best || score > best.score) best = { x: s.x, y: s.y, loud, kind: s.kind, score, clear: d < range * QUIET.clear && loud >= QUIET.strikeLoud };
  }
  return best;
}

function hear(q, tier, env, ev) {
  const sounds = env.sounds || [];
  const shhh = sounds.find((s) => s.kind === 'shhh');   // always heard, wherever it is
  if (shhh) {
    ev.push({ type: 'resetNoise' });
    if (q.state === 'warn' || q.state === 'strike' || q.state === 'lose' || q.state === 'driven') q.pending = { x: shhh.x, y: shhh.y };
    else startRush(q, shhh, tier, env, ev);
    return;
  }
  if (q.state !== 'wander' && q.state !== 'listen' && q.state !== 'notice' && q.state !== 'hunt') return;
  const s = listenFor(q, tier, sounds);
  if (!s) return;
  if (q.state !== 'wander' && s.score < q.target.score * QUIET.keep) return;
  q.target = s;
  ev.push({ type: 'heard', x: s.x, y: s.y, loud: s.loud, kind: s.kind });
  if (q.state === 'wander') enter(q, s.clear ? 'notice' : 'listen', ev);
  else if (q.state === 'listen' && s.clear) enter(q, 'notice', ev);
}

function walk(q, goal, speed, dt, env, ev) {
  const d = dist(q, goal);
  if (d < 1) return;
  let dir = q.slip > 0 ? null : env.path?.(q.x, q.y, goal.x, goal.y);
  if (!dir || (!dir.x && !dir.y)) dir = { x: (goal.x - q.x) / d, y: (goal.y - q.y) / d };
  const move = Math.min(speed * dt, d);
  q.x = clamp(q.x + dir.x * move, q.r, env.W - q.r); q.y = clamp(q.y + dir.y * move, q.r, env.H - q.r);
  q.angle = Math.atan2(dir.y, dir.x);
  q.walked += move;
  if (q.walked >= QUIET.print.step) {
    q.walked = 0; q.foot = -q.foot;
    const print = { x: q.x, y: q.y, angle: q.angle, foot: q.foot, age: 0 };
    q.prints.push(print);
    if (q.prints.length > QUIET.print.max) q.prints.shift();
    ev.push({ type: 'footprint', ...print });
  }
}

function unstick(q, dt, env) {
  q.slip = Math.max(0, q.slip - dt);
  if (!MOVING.has(q.state) || dist(q, q.anchor) > QUIET.stuckMove) { q.anchor = { x: q.x, y: q.y }; q.stuckT = 0; return; }
  q.stuckT += dt;
  if (q.stuckT >= QUIET.stuck) { q.slip = QUIET.slip; q.stuckT = 0; q.goal = pickSpot(q.rng, env); }
}

function strike(q, env, ev) {
  const { x, y } = q.aim, R = QUIET.strikeR, p = env.player;
  ev.push({ type: 'strike', x, y, r: R });
  if (dist(q.aim, p) <= R + p.r * QUIET.hitShare) ev.push({ type: 'hit', target: 'player', damage: QUIET.damage.player, x, y });
  for (const t of env.targets || []) {
    if (dist(q.aim, t) > R + t.r) continue;
    const kind = t.kind === 'boss' ? 'boss' : 'enemy';
    ev.push({ type: 'hit', target: kind, id: t.id, frac: QUIET.damage[kind], x: t.x, y: t.y });
  }
}

/** Advance by dt. Mutates q and returns the events of this step (see the top of the file). */
export function step(q, dt, env) {
  const ev = [], on = env.noiseEffect !== false, tier = noiseTier(env.noise, on);
  q.t += dt; q.pushCd = Math.max(0, q.pushCd - dt);
  for (let i = 0; i < q.lampCd.length; i++) if (q.lampCd[i] > 0) q.lampCd[i] -= dt;
  for (const p of q.prints) p.age += dt;
  while (q.prints.length && q.prints[0].age > QUIET.print.life) q.prints.shift();
  if (q.target) q.target.score = Math.max(0, q.target.score - QUIET.decay * dt);

  const book = env.bookHits?.[0];
  if (book && q.pushCd <= 0 && q.state !== 'strike') {
    const l = Math.hypot(book.dx, book.dy) || 1;
    q.push = { x: book.dx / l, y: book.dy / l }; q.pushCd = QUIET.pushCd;
    q.resume = q.state === 'rush' ? 'rush' : q.state === 'lose' ? 'lose' : 'wander';
    q.resumeT = q.t; q.aim = null;
    enter(q, 'driven', ev);
    ev.push({ type: 'driven' });
  }

  hear(q, tier, env, ev);

  const speed = speedFor(q.state, tier, env.playerSpeed);
  switch (q.state) {
    case 'wander':
      if (dist(q, q.goal) < 20 || q.t > 12) { q.goal = pickSpot(q.rng, env); q.t = 0; }
      walk(q, q.goal, speed, dt, env, ev);
      break;
    case 'listen':
    case 'notice':
      q.angle = Math.atan2(q.target.y - q.y, q.target.x - q.x);
      if (q.t >= QUIET[q.state]) {
        const goal = q.target;
        enter(q, 'hunt', ev);
        flickerPath(q, goal, speedFor('hunt', tier, env.playerSpeed), env, ev);
      }
      break;
    case 'hunt':
    case 'rush': {
      walk(q, q.target, speed, dt, env, ev);
      const d = dist(q, q.target), attack = q.target.loud >= QUIET.strikeLoud;
      if (d <= QUIET.arrive && attack) {
        q.aim = { x: q.target.x, y: q.target.y };
        q.angle = Math.atan2(q.aim.y - q.y, q.aim.x - q.x);
        enter(q, 'warn', ev);
        ev.push({ type: 'warn', x: q.aim.x, y: q.aim.y, r: QUIET.strikeR, time: QUIET.warn });
      } else if (d < 20 || q.t > QUIET.huntMax) {
        // nothing worth striking, or it can't get there: look around briefly and move on
        q.goal = pickSpot(q.rng, env, q.target, 150);
        enter(q, 'lose', ev); q.t = QUIET.lose - QUIET.search;
      }
      break;
    }
    case 'warn':
      if (q.t >= QUIET.warn) { enter(q, 'strike', ev); strike(q, env, ev); }
      break;
    case 'strike':
      if (q.t >= QUIET.strike) { q.goal = pickSpot(q.rng, env, q.aim, 280); q.aim = null; enter(q, 'lose', ev); }
      break;
    case 'lose':
      if (dist(q, q.goal) < 20) q.goal = pickSpot(q.rng, env);
      walk(q, q.goal, speed, dt, env, ev);
      if (q.t >= QUIET.lose) {
        q.target = null;
        if (q.pending) startRush(q, q.pending, tier, env, ev);
        else enter(q, 'wander', ev);
      }
      break;
    case 'driven': {
      const v = speedFor('driven', tier, env.playerSpeed);
      q.x = clamp(q.x + q.push.x * v * dt, q.r, env.W - q.r); q.y = clamp(q.y + q.push.y * v * dt, q.r, env.H - q.r);
      if (q.t >= QUIET.driven) {
        if (q.pending) startRush(q, q.pending, tier, env, ev);
        else {
          if (q.resume === 'wander') q.target = null;
          enter(q, q.resume, ev);
          if (q.state === 'lose') q.t = q.resumeT;
        }
      }
      break;
    }
  }
  unstick(q, dt, env);
  env.lamps?.forEach((l, i) => { if (dist(q, l) <= QUIET.flicker.r) flicker(q, i, 0, env, ev); });
  const want = Math.min(1, QUIET.alert[q.state] + QUIET.alertPerTier * tier);
  q.alert += (want - q.alert) * Math.min(1, QUIET.alertRate * dt);
  return ev;
}

/**
 * A path function for env.path, built on the flow field (one search per goal cell, cached; make one per room).
 * `solid` = the grid it can't walk through (arena.walk || arena.solid). The returned function also has .free(x, y) for env.free.
 */
export function makePath(solid, cols, rows, cell, wide = true) {
  const cache = new Map();
  const cx = (x) => clamp(Math.floor(x / cell), 0, cols - 1), cy = (y) => clamp(Math.floor(y / cell), 0, rows - 1);
  const openCell = (c, r) => {   // the nearest free cell, for sounds that happen on a shelf or over water
    for (let d = 0; d < Math.max(cols, rows); d++) {
      for (let y = r - d; y <= r + d; y++) for (let x = c - d; x <= c + d; x++) if (x >= 0 && y >= 0 && x < cols && y < rows && !solid[y * cols + x]) return [x, y];
    }
    return [c, r];
  };
  const path = (x0, y0, x1, y1) => {
    const i = cy(y0) * cols + cx(x0), [tc, tr] = openCell(cx(x1), cy(y1)), key = tr * cols + tc;
    if (i === key) return null;
    let f = cache.get(key);
    if (!f) {
      f = computeFlowField(solid, cols, rows, tc, tr, wide);
      if (cache.size >= 64) cache.delete(cache.keys().next().value);
      cache.set(key, f);
    }
    const x = f.dirX[i], y = f.dirY[i];
    return x || y ? { x, y } : null;
  };
  path.free = (x, y) => !solid[cy(y) * cols + cx(x)];
  return path;
}
