// The Quiet One (book 3, The Horror): a former librarian with no mouth who hunts by sound and can't be killed.
// Pure rules (no DOM), unit-tested in test/quiet-one.test.js. It learns where things are ONLY from the sounds in env.sounds;
// the player's position is used just to keep the appearance distance and to test whether a strike landed.
// The game owns drawing, audio, damage and the noise meter; step() returns events for it to act on.
//
// env = { W, H, player: {x, y, r}, playerSpeed, noise: 0..1, noiseEffect (false = ignore the meter),
//         sounds: [{x, y, loud, kind}] (this step only), path(x0, y0, x1, y1) -> unit {x, y} or null,
//         free(x, y) -> bool, targets: [{id, x, y, r, kind: 'enemy' | 'boss'}], bookHits: [{dx, dy}],
//         lamps: [{x, y}], doors: [{x, y}], reduced: {motion}, tiers: [murmur, rowdy, riot] }   (everything but W, H and player is optional)
// To lead its aim it needs the player's own sounds ('step' while moving, 'dash', 'throw') in env.sounds; without them it strikes the noise.
import { Rng, clamp, angleDiff } from './util.js';
import { computeFlowField } from './flowfield.js';

/** Every number in one block. Distances in px, times in s, speeds in px/s. */
export const QUIET = {
  r: 16,
  speed: { wander: 55, hunt: 115, lost: 90, rush: 160, driven: 150 },
  maxShare: 0.8,                        // never faster than this share of the player's speed, at any noise tier
  playerSpeed: 210,                     // used when env.playerSpeed is missing
  tiers: [0.3, 0.6, 0.88],              // default noise tier edges: murmur, rowdy, riot (env.tiers overrides)
  tierSpeed: [1, 1.1, 1.2, 1.3],
  tierHear: [1, 1.15, 1.3, 1.5],
  hear: 620, hearCap: 950,              // hearing distance = loudness x hear x tier, never above hearCap
  clear: 0.65,                          // a sound closer than this share of its range is clear (notice), else faint (listen)
  strikeLoud: 0.2,                      // quieter sounds are looked into but never struck
  decay: 0.1,                           // how fast an old sound loses weight against a new one, per s
  listen: 0.8, notice: 0.5, reach: 0.7, strike: 0.25, huntMax: 9, lost: 2.5, search: 1.5, driven: 0.9,
  pushCd: 6,                            // books can push it back once per this many seconds
  keep: 0.6,                            // a new sound takes over if it weighs at least this share of the old one
  arrive: 56,                           // it winds up once the sound is this close
  // Aim that leads: close by, it hears which way you are going. hear = px, fresh = s a heading stays usable, max = px ahead.
  lead: { hear: 300, fresh: 0.5, max: 90, from: 74 },   // from = how near the led point must be to wind up
  warnGap: 4,                           // at least this long between the starts of two warnings
  wedge: { len: 74, half: 0.6 },        // the strike: a wedge from its body, as src/art/horror.js draws it
  sweep: 105,                           // the blow shakes the floor: MONSTERS this close are hit too (never the player, never a boss)
  hitShare: 0.8,                        // share of the player's radius that must be inside the wedge
  damage: { player: 1, enemy: 0.75, boss: 0.115 },   // player: normal hits; enemy and boss: share of max HP
  safe: 320, doorClear: 130,            // never appears closer than `safe` to the player; never wanders to a door
  stuck: 1.2, stuckMove: 12, slip: 1,   // no progress for `stuck` s: walk straight through for `slip` s
  print: { step: 26, life: 5, max: 40 },
  flicker: { r: 320, dur: 0.5, cd: 2.5 },   // strength k = 1 - distance / r
  alert: { wander: 0.1, listen: 0.35, notice: 0.55, hunt: 0.7, reach: 0.95, strike: 1, lost: 0.3, rush: 0.85, driven: 0.4 },
  alertPerTier: 0.05, alertRate: 4,
};

/** Default loudness (0..1) per sound kind. The game may send its own `loud`. */
export const SOUND = { step: 0.05, throw: 0.1, dash: 0.25, kill: 0.45, bait: 0.9, squeak: 0.8, shout: 1, shhh: 1 };

/** The same names, in the same order, as QUIET_STATES in src/art/horror.js. `reach` is the warning. */
export const QUIET_STATES = ['wander', 'listen', 'notice', 'hunt', 'reach', 'strike', 'lost', 'rush', 'driven'];
const MOVING = new Set(['wander', 'hunt', 'lost', 'rush']);

export const noiseTier = (noise, on = true, edges = QUIET.tiers) => (on ? edges.filter((t) => (noise || 0) >= t).length : 0);

/** Sounds the player's own body makes: the only ones a heading can be read from. */
const BODY = new Set(['step', 'dash', 'throw']);

export function speedFor(state, tier, playerSpeed = QUIET.playerSpeed) {
  return Math.min((QUIET.speed[state] || 0) * QUIET.tierSpeed[tier], QUIET.maxShare * playerSpeed);
}

export const hearRange = (loud, tier = 0) => Math.min(QUIET.hearCap, loud * QUIET.hear * QUIET.tierHear[tier]);

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const nearDoor = (p, doors = []) => doors.some((d) => dist(p, d) < QUIET.doorClear);

/** Is a disc (x, y, r) inside the strike wedge of something at `q` facing `angle`? */
export function inWedge(q, angle, p, share = 1) {
  const d = dist(q, p), r = p.r * share;
  if (d <= QUIET.r + r) return d <= QUIET.wedge.len + r;   // touching it: no safe side
  return d <= QUIET.wedge.len + r && Math.abs(angleDiff(angle, Math.atan2(p.y - q.y, p.x - q.x))) <= QUIET.wedge.half + Math.asin(Math.min(1, r / d));
}

/** Lamp flicker strength for a lamp, 0..1 (also usable every frame for drawLampFlicker). */
export const lampCloseness = (q, lamp) => Math.max(0, 1 - dist(q, lamp) / QUIET.flicker.r);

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
    rng, x: at.x, y: at.y, r: QUIET.r, angle: 0, facing: 0, state: 'wander', prev: 'wander', t: 0, k: 0, dur: 0, goalT: 0, goal: pickSpot(rng, env), target: null, aim: null,
    pending: null, track: null, warnCd: 0, pushCd: 0, push: { x: 0, y: 0 }, resume: 'wander', left: 0, alert: QUIET.alert.wander,
    anchor: { x: at.x, y: at.y }, stuckT: 0, slip: 0, walked: 0, side: 1, prints: [], lampCd: [],
  };
}

function enter(q, state, ev) {
  if (q.state !== state) { ev.push({ type: 'state', from: q.state, to: state }); q.prev = q.state; }
  q.state = state; q.t = 0; q.k = 0; q.dur = QUIET[state] || 0; q.goalT = 0; q.stuckT = 0; q.anchor = { x: q.x, y: q.y };
}

function flicker(q, i, k, delay, env, ev) {
  if ((q.lampCd[i] || 0) > 0 || k <= 0) return;
  q.lampCd[i] = QUIET.flicker.cd + delay;
  ev.push({ type: 'flicker', lamp: i, k, in: delay, dur: QUIET.flicker.dur, steady: !!env.reduced?.motion });
}

/** Lamps along the walk to `goal`, with the time the flicker should start at each. */
function flickerPath(q, goal, speed, env, ev) {
  if (!env.lamps?.length || !speed) return;
  const p = { x: q.x, y: q.y }, step = 30;
  for (let i = 0, walked = 0; i < 60 && dist(p, goal) > step; i++, walked += step) {
    env.lamps.forEach((l, n) => flicker(q, n, lampCloseness(p, l), walked / speed, env, ev));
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
    if (q.state === 'reach' || q.state === 'strike' || q.state === 'lost' || q.state === 'driven') q.pending = { x: shhh.x, y: shhh.y };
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

/** Remember where the last body sound close by came from, and which way it was going. */
function follow(q, dt, env) {
  const tr = q.track;
  if (tr) tr.age += dt;
  const s = (env.sounds || []).find((n) => BODY.has(n.kind) && dist(q, n) <= QUIET.lead.hear);
  if (!s) return;
  const next = { x: s.x, y: s.y, vx: 0, vy: 0, age: 0 };
  if (tr && tr.age <= QUIET.lead.fresh) {
    if (tr.age < 0.1) return;   // two sounds at once say nothing about direction
    const vx = (s.x - tr.x) / tr.age, vy = (s.y - tr.y) / tr.age;
    if (Math.hypot(vx, vy) <= 1.5 * (env.playerSpeed || QUIET.playerSpeed)) { next.vx = vx; next.vy = vy; }
  }
  q.track = next;
}

/** Where the thing it is tracking will be when the blow lands (at most lead.max ahead), or null if the trail is cold. */
export function leadPoint(q) {
  const tr = q.track;
  if (!tr || tr.age > QUIET.lead.fresh) return null;
  const v = Math.hypot(tr.vx, tr.vy), ahead = Math.min(QUIET.lead.max, v * (QUIET.reach + tr.age));
  return v ? { x: tr.x + (tr.vx / v) * ahead, y: tr.y + (tr.vy / v) * ahead } : { x: tr.x, y: tr.y };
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
    q.walked = 0; q.side = -q.side;
    const print = { x: q.x, y: q.y, angle: q.angle, side: q.side, age: 0, k: 0 };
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
  const { len, half } = QUIET.wedge;
  ev.push({ type: 'strike', x: q.x, y: q.y, angle: q.facing, len, half });
  if (inWedge(q, q.facing, env.player, QUIET.hitShare)) ev.push({ type: 'hit', target: 'player', damage: QUIET.damage.player, x: env.player.x, y: env.player.y });
  for (const t of env.targets || []) {
    const kind = t.kind === 'boss' ? 'boss' : 'enemy';
    if (!inWedge(q, q.facing, t) && !(kind === 'enemy' && dist(q, t) <= QUIET.sweep + t.r)) continue;
    ev.push({ type: 'hit', target: kind, id: t.id, frac: QUIET.damage[kind], x: t.x, y: t.y });
  }
}

/** Advance by dt. Mutates q and returns the events of this step (see the top of the file). */
export function step(q, dt, env) {
  const ev = [], on = env.noiseEffect !== false, tier = noiseTier(env.noise, on, env.tiers);
  q.t += dt; q.goalT += dt; q.pushCd = Math.max(0, q.pushCd - dt); q.warnCd = Math.max(0, q.warnCd - dt);
  follow(q, dt, env);
  for (let i = 0; i < q.lampCd.length; i++) if (q.lampCd[i] > 0) q.lampCd[i] -= dt;
  for (const p of q.prints) { p.age += dt; p.k = Math.min(1, p.age / QUIET.print.life); }
  while (q.prints.length && q.prints[0].age > QUIET.print.life) q.prints.shift();
  if (q.target) q.target.score = Math.max(0, q.target.score - QUIET.decay * dt);

  const book = env.bookHits?.[0];
  if (book && q.pushCd <= 0 && q.state !== 'strike') {
    const l = Math.hypot(book.dx, book.dy) || 1;
    q.push = { x: book.dx / l, y: book.dy / l }; q.pushCd = QUIET.pushCd;
    q.resume = q.state === 'rush' || q.state === 'lost' ? q.state : 'wander';
    q.left = q.dur - q.t; q.aim = null;
    enter(q, 'driven', ev);
    ev.push({ type: 'driven' });
  }

  hear(q, tier, env, ev);

  const speed = speedFor(q.state, tier, env.playerSpeed);
  switch (q.state) {
    case 'wander':
      if (dist(q, q.goal) < 20 || q.goalT > 12) { q.goal = pickSpot(q.rng, env); q.goalT = 0; }
      walk(q, q.goal, speed, dt, env, ev);
      break;
    case 'listen':
    case 'notice':
      q.angle = Math.atan2(q.target.y - q.y, q.target.x - q.x);
      if (q.t >= q.dur) {
        const goal = q.target;
        enter(q, 'hunt', ev);
        flickerPath(q, goal, speedFor('hunt', tier, env.playerSpeed), env, ev);
      }
      break;
    case 'hunt':
    case 'rush': {
      // A hunt follows a heading it can hear; SHHH! (rush) always goes to the old spot.
      const attack = q.target.loud >= QUIET.strikeLoud, ahead = q.state === 'hunt' && attack && q.target.kind !== 'bait' ? leadPoint(q) : null,   // noise by a boss is struck where it is
        goal = ahead || q.target;
      walk(q, goal, speed, dt, env, ev);
      const d = dist(q, goal);
      if (d <= (ahead ? QUIET.lead.from : QUIET.arrive) && attack && q.warnCd <= 0) {
        // the aim locks here: never beyond its own reach, and it does not follow afterwards
        const far = dist(q, goal), k = far > QUIET.wedge.len ? QUIET.wedge.len / far : 1;
        q.aim = { x: q.x + (goal.x - q.x) * k, y: q.y + (goal.y - q.y) * k };
        if (far > 4) q.angle = Math.atan2(q.aim.y - q.y, q.aim.x - q.x);
        enter(q, 'reach', ev); q.warnCd = QUIET.warnGap;
        ev.push({ type: 'warn', x: q.x, y: q.y, angle: q.angle, len: QUIET.wedge.len, half: QUIET.wedge.half, time: QUIET.reach });
      } else if ((d < 20 && !(attack && q.warnCd > 0)) || q.t > QUIET.huntMax) {
        // nothing worth striking, or it can't get there: look around briefly and move on
        q.goal = pickSpot(q.rng, env, q.target, 150);
        enter(q, 'lost', ev); q.dur = QUIET.search;
      }
      break;
    }
    case 'reach':   // it stands still and the aim is locked
      if (q.t >= q.dur) { enter(q, 'strike', ev); q.facing = q.angle; strike(q, env, ev); }
      break;
    case 'strike':
      if (q.t >= q.dur) { q.goal = pickSpot(q.rng, env, q.aim, 280); q.aim = null; enter(q, 'lost', ev); }
      break;
    case 'lost':
      if (dist(q, q.goal) < 20) q.goal = pickSpot(q.rng, env);
      walk(q, q.goal, speed, dt, env, ev);
      if (q.t >= q.dur) {
        q.target = null;
        if (q.pending) startRush(q, q.pending, tier, env, ev);
        else enter(q, 'wander', ev);
      }
      break;
    case 'driven': {
      const v = speedFor('driven', tier, env.playerSpeed);
      q.x = clamp(q.x + q.push.x * v * dt, q.r, env.W - q.r); q.y = clamp(q.y + q.push.y * v * dt, q.r, env.H - q.r);
      if (q.t >= q.dur) {
        if (q.pending) startRush(q, q.pending, tier, env, ev);
        else {
          if (q.resume === 'wander') q.target = null;
          enter(q, q.resume, ev);
          if (q.state === 'lost') q.dur = q.left;
        }
      }
      break;
    }
  }
  unstick(q, dt, env);
  env.lamps?.forEach((l, i) => flicker(q, i, lampCloseness(q, l), 0, env, ev));
  q.facing = q.angle;
  q.k = q.dur ? Math.min(1, q.t / q.dur) : 0;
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
