// The Overgrown Conservatory's monsters and boss (book 5). Pure rules (no DOM), unit-tested in test/conservatory-enemies.test.js.
// The game owns drawing, sound, HP (except the boss's), damage to the player and killing; the step functions return events for it to act on.
//
// STATES (every one has progress k 0..1 = t / dur; k stays 0 where dur is 0):
//   Snapdragon    idle -> warn -> bite -> stuck (open) -> recover -> idle            fields: angle, reach, width
//   Pollen Puff   drift -> warn (touched: it swells and stops) -> popped (remove it); its cloud spreads from nothing                                        fields: r, cloudR
//     cloud       {x, y, r, t, dur, k}                                               sneeze {left, k}: > 0 = throws scatter
//   Hedge Hog     walk -> curl -> roll (one straight leg: it ends at the first wall) -> dizzy (open) -> walk                       fields: angle, r, bounces
//   Mantiscript   flat (twitch 0..1 is the tell) -> unfold -> strike -> fold -> flat fields: angle, reach, width, twitch
//   The Perennial bloom -> idle -> warn -> attack -> rest -> idle ... -> wither -> regrow (roots exposed) -> bloom | dead
//                 fields: life 1..3, attack 'lash' | 'seeds' | 'thorns', hazard, roots [{x, y, r, hp, cut}], thick (for the vines)
// `damageMult` on a monster is how much of a book's damage it takes right now (1 = open).
//
// env = { player: {x, y, r}, free(x, y) -> bool (shelves, walls and water only: NOT vines), path(x0, y0, x1, y1) -> unit {x, y} | null,
//         friends: [{id, x, y, r}], W, H, doors: [{x, y}], start: {x, y} }     (path, friends, doors, start optional)
// The game must: stop walking monsters at blocking vines (vines.blockedRects; a puff drifts over them, a rolling hog breaks them),
//   and never move a Snapdragon (leave it out of knock-back).
//
// EVENTS: state {from, to} · warn {time, ...geometry} · hit {target: 'player', by} · pop {x, y, r, dur} · knock {id, dx, dy, force} ·
//   crush {x, y, r} (call vines.crush) · sneeze {time} · boss: death {life} · regrow {life, time} · rootCut {i} · bloom {life, maxHp} · dead
import { Rng, clamp, angleDiff, TAU } from './util.js';

/** Every number in one block. Distances in px, times in s, speeds in px/s. */
export const PLANTS = {
  hitShare: 0.8,               // share of the player's radius that must be inside an attack
  safe: 220, doorClear: 130,   // no ambush placed or creeping closer than this to the room's start / a door
  snapdragon: { r: 15, reach: 190, width: 30, lead: 0.7, seeds: { n: 5, spread: 0.28, speed: 170 }, warn: 0.7, bite: 0.2, stuck: 1.2, recover: 0.45, closed: 0.35, guardNear: 40, guardFar: 95 },
  puff: { r: 12, speed: 34, wobble: 1.1, warn: 0.6, ring: { n: 5, speed: 90 }, spread: 0.45, cloudR: 55, cloud: 2.5, maxClouds: 4, sneeze: 2, immune: 2, scatter: 0.6 },
  hog: { r: 15, quills: { n: 8, speed: 150 }, walk: 55, roll: 280, trigger: 260, curl: 0.7, maxRoll: 2.4, maxBounces: 0, dizzy: 1.8, cooldown: 1.1, curled: 0.5, rolling: 0.35, knock: 320 },
  mantis: { r: 14, reach: 230, width: 32, lead: 0.65, seeds: { n: 5, spread: 0.22, speed: 190 }, trigger: 210, creep: 70, lie: 0.7, unfold: 0.65, strike: 0.2, fold: 0.7, flat: 0.5, twitchEvery: 2.4, twitch: 0.45 },
  boss: {
    r: 34, lives: 3, react: 0.4, bloom: 1.2, idle: 1.4, rest: 1, wither: 1.2, regrow: 6, lastRegrow: 9,
    roots: 4, rootDist: 120, rootR: 14, rootHp: 0.04, weaken: 0.08,       // rootHp: share of base HP; weaken: next life's HP lost per cut root
    lastBloom: 0.25, hop: 180,                                              // px: how far it comes up from where it was                                                      // HP share if the last roots are left in the ground
    lash: { warn: 0.8, attack: 0.25, len: 240, width: 32 },
    seeds: { warn: 1, attack: 0.3, n: 5, r: 40, spread: 90 },
    thorns: { warn: 0.9, attack: 1.6, from: 40, to: 310, thick: 16, gap: 0.55 },
  },
};

export const BOSS_ATTACKS = ['lash', 'seeds', 'thorns'];   // one per life, in this order

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const toward = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
/** The aim of an attack: where the player is going (`lead` seconds on), not where they stand. */
const ahead = (a, p, lead) => Math.atan2(p.y + (p.vy || 0) * lead - a.y, p.x + (p.vx || 0) * lead - a.x);
/** A small fan of pages thrown down the lane an attack has just shown. */
const fanPages = (m, by, s) => ({ type: 'pages', by, list: Array.from({ length: s.n }, (_, i) => {
  const a = m.angle + (i - (s.n - 1) / 2) * s.spread;
  return { x: m.x, y: m.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed };
}) });

/** Is the player inside a straight attack from (x, y) along `angle`? */
export function inLine(x, y, angle, len, width, p, share = PLANTS.hitShare) {
  const dx = p.x - x, dy = p.y - y, along = clamp(dx * Math.cos(angle) + dy * Math.sin(angle), 0, len);
  return Math.hypot(dx - Math.cos(angle) * along, dy - Math.sin(angle) * along) <= width / 2 + p.r * share;
}

/** Room for a disc of radius r here? */
export const fits = (env, x, y, r) => x >= r && y >= r && x <= env.W - r && y <= env.H - r
  && env.free(x, y) && env.free(x - r, y) && env.free(x + r, y) && env.free(x, y - r) && env.free(x, y + r);

const clearOfEntrances = (env, p) => (!env.start || dist(p, env.start) >= PLANTS.safe) && !(env.doors || []).some((d) => dist(p, d) < PLANTS.doorClear);

function enter(m, state, dur, ev) {
  if (m.state !== state) ev.push({ type: 'state', from: m.state, to: state, m });
  m.state = state; m.t = 0; m.k = 0; m.dur = dur;
}
const tick = (m, dt) => { m.t += dt; m.k = m.dur ? Math.min(1, m.t / m.dur) : 0; };
const done = (m) => m.dur && m.t >= m.dur - 1e-9;

/** One step along env.path (or straight) towards (x, y). env.push(m, r), if given, slides it off shelves, walls and vines as every
 *  walker is slid; without it (tests) it stops at shelves. */
function walk(m, goal, speed, dt, env) {
  const d = dist(m, goal);
  if (d < 1) return false;
  let dir = env.path?.(m.x, m.y, goal.x, goal.y);
  if (!dir || (!dir.x && !dir.y)) dir = { x: (goal.x - m.x) / d, y: (goal.y - m.y) / d };
  const move = Math.min(speed * dt, d), nx = m.x + dir.x * move, ny = m.y + dir.y * move, r = Math.min(m.r, 12);
  if (env.push) { m.x = nx; m.y = ny; env.push(m, m.r); } else {
    if (fits(env, nx, m.y, r)) m.x = nx;
    if (fits(env, m.x, ny, r)) m.y = ny;
  }
  m.angle = Math.atan2(dir.y, dir.x);
  return true;
}

// ---- Snapdragon: rooted, warns, bites along a line, then is stuck and open ----

export function newSnapdragon(x, y) {
  const c = PLANTS.snapdragon;
  return { type: 'snapdragon', x, y, r: c.r, reach: c.reach, width: c.width, angle: 0, state: 'idle', t: 0, k: 0, dur: 0, damageMult: c.closed };
}

/** A spot beside one of the things to guard (env.guards: [{x, y}]), never at a door or the start; null if the room has none. */
export function placeSnapdragon(seed, env) {
  const c = PLANTS.snapdragon, rng = new Rng(seed), guards = env.guards || [];
  for (let i = 0; i < 200; i++) {
    let p;
    if (guards.length && i < 120) {
      const g = rng.pick(guards), a = rng.float(0, TAU), d = rng.float(c.guardNear, c.guardFar);
      p = { x: g.x + Math.cos(a) * d, y: g.y + Math.sin(a) * d };
    } else p = { x: rng.float(c.r, env.W - c.r), y: rng.float(c.r, env.H - c.r) };
    if (fits(env, p.x, p.y, c.r) && clearOfEntrances(env, p)) return p;
  }
  return null;
}

export function stepSnapdragon(m, dt, env) {
  const ev = [], c = PLANTS.snapdragon, p = env.player;
  tick(m, dt);
  if (m.state === 'idle') {
    if (dist(m, p) <= m.reach) {
      m.angle = ahead(m, p, c.lead);   // the aim locks here
      enter(m, 'warn', c.warn, ev);
      ev.push({ type: 'warn', x: m.x, y: m.y, angle: m.angle, len: m.reach, width: m.width, time: c.warn });
    }
  } else if (done(m)) {
    if (m.state === 'warn') {
      enter(m, 'bite', c.bite, ev);
      if (inLine(m.x, m.y, m.angle, m.reach, m.width, p)) ev.push({ type: 'hit', target: 'player', by: 'snapdragon' });
      ev.push(fanPages(m, 'snapdragon', c.seeds));
    } else if (m.state === 'bite') enter(m, 'stuck', c.stuck, ev);
    else if (m.state === 'stuck') enter(m, 'recover', c.recover, ev);
    else enter(m, 'idle', 0, ev);
  }
  m.damageMult = m.state === 'stuck' ? 1 : c.closed;
  return ev;
}

// ---- Pollen Puff, its cloud and the sneeze ----

export function newPuff(x, y, phase = 0) {
  const c = PLANTS.puff;
  return { type: 'puff', x, y, r: c.r, cloudR: c.cloudR, angle: 0, phase, state: 'drift', t: 0, k: 0, dur: 0, damageMult: 1, dead: false };
}

/** Burst it (touched, or beaten: call this when a book kills it). Once only. */
export function popPuff(m) {
  if (m.dead) return [];
  const c = PLANTS.puff, ev = [];
  m.dead = true;
  enter(m, 'popped', 0, ev);
  ev.push({ type: 'pop', x: m.x, y: m.y, r: c.cloudR, dur: c.cloud });
  return ev;
}

export function stepPuff(m, dt, env) {
  const ev = [], c = PLANTS.puff, p = env.player;
  if (m.dead) return ev;
  tick(m, dt);
  if (m.state === 'warn') {
    if (done(m)) ev.push(...popPuff(m));
    return ev;
  }
  m.phase += dt;
  let a = toward(m, p) + Math.sin(m.phase * 1.7) * c.wobble, nx = m.x + Math.cos(a) * c.speed * dt, ny = m.y + Math.sin(a) * c.speed * dt;
  const way = !fits(env, nx, ny, m.r) && env.path?.(m.x, m.y, p.x, p.y);   // a shelf in the way: go round it
  if (way) { a = Math.atan2(way.y, way.x); nx = m.x + way.x * c.speed * dt; ny = m.y + way.y * c.speed * dt; }
  if (env.slide) { m.x = nx; m.y = ny; env.slide(m, m.r); } else {
    if (fits(env, nx, m.y, m.r)) m.x = nx;
    if (fits(env, m.x, ny, m.r)) m.y = ny;
  }
  m.angle = a;
  if (dist(m, p) <= m.r + p.r) {
    enter(m, 'warn', c.warn, ev);
    ev.push({ type: 'warn', x: m.x, y: m.y, r: m.cloudR, time: c.warn });
  }
  return ev;
}

/** The ring of seed pages a popping puff throws: five, slow, with room to stand between them. */
export function seedPages(x, y, turn = 0) {
  const c = PLANTS.puff.ring;
  return { type: 'pages', by: 'puff', list: Array.from({ length: c.n }, (_, i) => {
    const a = turn + (i * TAU) / c.n;
    return { x, y, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed };
  }) };
}
/** A puff beaten by a book swells once more before it throws its seeds: {x, y, turn, t, dur}. Returns the pages events that are due. */
export function stepSeedRings(rings, dt) {
  const ev = [];
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    if ((r.t += dt) < r.dur) continue;
    rings.splice(i, 1); ev.push(seedPages(r.x, r.y, r.turn));
  }
  return ev;
}
export const newSeedRing = (x, y, turn = 0) => ({ x, y, turn, t: 0, dur: PLANTS.puff.warn });

/** Add the cloud of a 'pop' event; the oldest goes once there are too many. */
export function addCloud(clouds, pop) {
  clouds.push({ x: pop.x, y: pop.y, r: 1, full: pop.r, t: 0, dur: pop.dur, k: 0 });
  if (clouds.length > PLANTS.puff.maxClouds) clouds.shift();
}

export const newSneeze = () => ({ left: 0, immune: 0, k: 0 });

/** Age the clouds and the sneeze. A player in a cloud starts sneezing; it never restarts or stacks while running or just after. */
export function stepClouds(clouds, sneeze, dt, env) {
  const ev = [], c = PLANTS.puff, p = env.player;
  for (let i = clouds.length - 1; i >= 0; i--) {
    const cl = clouds[i];
    cl.t += dt; cl.k = Math.min(1, cl.t / cl.dur);
    if (cl.full) cl.r = Math.max(1, cl.full * Math.min(1, cl.t / c.spread));   // it spreads, so whoever saw the puff swell can walk out of it
    if (cl.t >= cl.dur) clouds.splice(i, 1);
  }
  if (sneeze.left > 0) {
    sneeze.left = Math.max(0, sneeze.left - dt);
    if (!sneeze.left) sneeze.immune = c.immune;
  } else if (sneeze.immune > 0) sneeze.immune = Math.max(0, sneeze.immune - dt);
  else if (clouds.some((cl) => dist(cl, p) <= cl.r + p.r * 0.5)) {
    sneeze.left = c.sneeze;
    ev.push({ type: 'sneeze', time: c.sneeze });
  }
  sneeze.k = sneeze.left > 0 ? 1 - sneeze.left / c.sneeze : 0;
  return ev;
}

/** Radians to add to a throw's aim right now (0 when not sneezing). Throwing itself never stops. */
export const scatterAngle = (sneeze, rng) => (sneeze.left > 0 ? rng.float(-PLANTS.puff.scatter, PLANTS.puff.scatter) : 0);

// ---- Hedge Hog ----

export function newHog(x, y) {
  return { type: 'hog', x, y, r: PLANTS.hog.r, angle: 0, vx: 0, vy: 0, bounces: 0, cooldown: 1, state: 'walk', t: 0, k: 0, dur: 0, damageMult: 1, hitDone: false, knocked: new Set() };
}

function rollMove(m, dt, env, ev) {
  const c = PLANTS.hog, p = env.player, n = Math.max(1, Math.ceil((c.roll * dt) / (m.r / 2))), h = dt / n;
  for (let i = 0; i < n; i++) {
    let bounced = false;
    if (fits(env, m.x + m.vx * h, m.y, m.r)) m.x += m.vx * h; else { m.vx = -m.vx; bounced = true; }
    if (fits(env, m.x, m.y + m.vy * h, m.r)) m.y += m.vy * h; else { m.vy = -m.vy; bounced = true; }
    if (bounced && ++m.bounces > c.maxBounces) return false;
    if (!m.hitDone && dist(m, p) <= m.r + p.r * PLANTS.hitShare) { m.hitDone = true; ev.push({ type: 'hit', target: 'player', by: 'hog' }); }
    for (const f of env.friends || []) {
      if (m.knocked.has(f.id) || dist(m, f) > m.r + f.r) continue;
      m.knocked.add(f.id);
      const d = dist(m, f) || 1;
      ev.push({ type: 'knock', id: f.id, dx: (f.x - m.x) / d, dy: (f.y - m.y) / d, force: c.knock });
    }
  }
  m.angle = Math.atan2(m.vy, m.vx);
  ev.push({ type: 'crush', x: m.x, y: m.y, r: m.r + 4 });
  return true;
}

export function stepHog(m, dt, env) {
  const ev = [], c = PLANTS.hog, p = env.player;
  tick(m, dt);
  switch (m.state) {
    case 'walk':
      m.cooldown = Math.max(0, m.cooldown - dt);
      if (!m.cooldown && dist(m, p) <= c.trigger) {
        m.angle = ahead(m, p, c.curl);   // where you are going to be when it rolls
        enter(m, 'curl', c.curl, ev);
        ev.push({ type: 'warn', x: m.x, y: m.y, angle: m.angle, len: c.trigger, width: m.r * 2, time: c.curl });
      } else walk(m, p, c.walk, dt, env);
      break;
    case 'curl':
      if (done(m)) {
        m.vx = Math.cos(m.angle) * c.roll; m.vy = Math.sin(m.angle) * c.roll; m.bounces = 0; m.hitDone = false; m.knocked.clear();
        enter(m, 'roll', c.maxRoll, ev);
      }
      break;
    case 'roll':
      if (!rollMove(m, dt, env, ev) || done(m)) {   // where it stops it shakes its quills loose: a ring with room between
        enter(m, 'dizzy', c.dizzy, ev);
        ev.push({ type: 'pages', by: 'hog', list: Array.from({ length: c.quills.n }, (_, i) => {
          const a = m.angle + ((i + 0.5) * TAU) / c.quills.n;
          return { x: m.x, y: m.y, vx: Math.cos(a) * c.quills.speed, vy: Math.sin(a) * c.quills.speed };
        }) });
      }
      break;
    case 'dizzy':
      if (done(m)) { enter(m, 'walk', 0, ev); m.cooldown = c.cooldown; }
      break;
  }
  m.damageMult = m.state === 'curl' ? c.curled : m.state === 'roll' ? c.rolling : 1;
  return ev;
}

// ---- Mantiscript: a loose page until you step close ----

export function newMantis(x, y, phase = 0) {
  const c = PLANTS.mantis;
  return { type: 'mantis', x, y, r: c.r, reach: c.reach, width: c.width, angle: 0, phase, twitch: 0, state: 'flat', t: 0, k: 0, dur: 0, damageMult: c.flat };
}

/** A spot for one to lie, away from the start and doors; null if the room has none. */
export function placeMantis(seed, env) {
  const rng = new Rng(seed), r = PLANTS.mantis.r;
  for (let i = 0; i < 200; i++) {
    const p = { x: rng.float(r, env.W - r), y: rng.float(r, env.H - r) };
    if (fits(env, p.x, p.y, r) && clearOfEntrances(env, p)) return p;
  }
  return null;
}

export function stepMantis(m, dt, env) {
  const ev = [], c = PLANTS.mantis, p = env.player;
  tick(m, dt);
  m.twitch = 0;
  if (m.state === 'flat') {
    m.phase += dt;
    const x = m.phase % c.twitchEvery;
    if (x < c.twitch) m.twitch = x / c.twitch;
    if (m.t >= c.lie && dist(m, p) <= c.trigger) {
      m.angle = ahead(m, p, c.lead);
      enter(m, 'unfold', c.unfold, ev);
      ev.push({ type: 'warn', x: m.x, y: m.y, angle: m.angle, len: m.reach, width: m.width, time: c.unfold });
    } else if (dist(m, p) > c.trigger) {   // it slides closer, as a page does in a draught, but never into the start or a doorway
      const was = { x: m.x, y: m.y };
      walk(m, p, c.creep, dt, env);
      if (!clearOfEntrances(env, m)) { m.x = was.x; m.y = was.y; }
    }
  } else if (done(m)) {
    if (m.state === 'unfold') {
      enter(m, 'strike', c.strike, ev);
      if (inLine(m.x, m.y, m.angle, m.reach, m.width, p)) ev.push({ type: 'hit', target: 'player', by: 'mantis' });
      ev.push(fanPages(m, 'mantis', c.seeds));
    } else if (m.state === 'strike') enter(m, 'fold', c.fold, ev);
    else enter(m, 'flat', 0, ev);
  }
  m.damageMult = m.state === 'flat' ? c.flat : 1;
  return ev;
}

// ---- The Perennial: three blooms, roots between them ----

/** The four roots round (x, y), each somewhere there is room for it. */
function makeRoots(rng, x, y, hp, env) {
  const c = PLANTS.boss, roots = [];
  for (let i = 0; i < c.roots; i++) {
    const base = (i / c.roots) * TAU + TAU / 8;
    let spot = null;
    for (let k = 0; k < 60 && !spot; k++) {
      const a = base + rng.float(-0.5, 0.5) * (1 + k / 15), d = c.rootDist * rng.float(0.7, 1.4);
      const q = { x: x + Math.cos(a) * d, y: y + Math.sin(a) * d };
      if (fits(env, q.x, q.y, c.rootR)) spot = q;
    }
    roots.push({ ...(spot || { x, y }), r: c.rootR, hp: hp * c.rootHp, maxHp: hp * c.rootHp, cut: false });
  }
  return roots;
}

/** env needs W, H, free. `hp` = one life's HP before any weakening. */
export function newPerennial(seed, x, y, hp, env) {
  const c = PLANTS.boss, rng = new Rng(seed), roots = makeRoots(rng, x, y, hp, env);
  return { type: 'perennial', rng, x, y, r: c.r, baseHp: hp, hp, maxHp: hp, life: 1, thick: 0, attack: null, hazard: null, roots,
    last: false, hitDone: false, state: 'bloom', t: 0, k: 0, dur: c.bloom, damageMult: 1, dead: false };
}

const EXPOSED = 'regrow';
const HURTABLE = new Set(['idle', 'warn', 'attack', 'rest']);
/** What books and auto-aim may hit right now: the boss, or its bare roots. */
export function perennialTargets(b) {
  if (HURTABLE.has(b.state)) return [{ kind: 'boss', x: b.x, y: b.y, r: b.r }];
  if (b.state !== EXPOSED) return [];
  return b.roots.map((root, i) => ({ kind: 'root', i, x: root.x, y: root.y, r: root.r })).filter((t) => !b.roots[t.i].cut);
}

export function hurtPerennial(b, dmg) {
  const ev = [];
  if (!HURTABLE.has(b.state)) return ev;
  b.hp = Math.max(0, b.hp - dmg);
  if (b.hp <= 0) {
    b.hazard = null; b.attack = null;
    enter(b, 'wither', PLANTS.boss.wither, ev);
    ev.push({ type: 'death', life: b.life });
  }
  return ev;
}

export function hurtRoot(b, i, dmg, env) {
  const ev = [], root = b.roots[i];
  if (b.state !== EXPOSED || !root || root.cut) return ev;
  root.hp -= dmg;
  if (root.hp > 0) return ev;
  root.cut = true; root.hp = 0;
  ev.push({ type: 'rootCut', i, x: root.x, y: root.y });
  if (b.roots.every((r) => r.cut)) {
    if (b.life >= PLANTS.boss.lives) finish(b, ev);
    else bloom(b, ev, env);
  }
  return ev;
}

function finish(b, ev) {
  enter(b, 'dead', 0, ev);
  b.dead = true;
  ev.push({ type: 'dead' });
}

/** A new place to come up: far enough from the old one and from the player, well inside the room. Stays put if there is none. */
function newPlace(b, env) {
  const c = PLANTS.boss;
  for (let k = 0; k < 80; k++) {
    const q = { x: env.W * b.rng.float(0.22, 0.78), y: env.H * b.rng.float(0.28, 0.72) };
    if (dist(q, b) >= c.hop && (!env.player || dist(q, env.player) >= PLANTS.safe) && fits(env, q.x, q.y, c.r)) return q;
  }
  return null;
}

/** Come back: the next life, somewhere else, weaker for every root cut. Roots grow back for the next time. */
function bloom(b, ev, env) {
  const c = PLANTS.boss, cut = b.roots.filter((r) => r.cut).length;
  b.life++; b.thick = b.life - 1;
  b.hp = b.maxHp = Math.round(b.baseHp * (1 - c.weaken * cut));
  const to = env && newPlace(b, env);
  if (to) {
    ev.push({ type: 'moved', from: { x: b.x, y: b.y }, x: to.x, y: to.y });
    b.x = to.x; b.y = to.y;
    b.roots = makeRoots(b.rng, b.x, b.y, b.baseHp, env);
  } else for (const r of b.roots) { r.cut = false; r.hp = r.maxHp; }
  enter(b, 'bloom', c.bloom, ev);
  ev.push({ type: 'bloom', life: b.life, maxHp: b.maxHp });
}

/** Where the thorn ring opens: to one side of the player, but only if the walk round to it (at the player's distance) is clear of
 *  anything that stops them (env.open, else env.free). Else straight at them: standing still is then the way through. */
function gapFor(b, env) {
  const p = env.player, at = toward(b, p), d = dist(b, p), open = env.open || env.free;
  for (let i = 0; i < 8; i++) {
    const off = b.rng.float(-1.4, 1.4);
    let clear = true;
    for (let k = 1; k <= 8 && clear; k++) { const a = at + (off * k) / 8; clear = open(b.x + Math.cos(a) * d, b.y + Math.sin(a) * d); }
    if (clear) return at + off;
  }
  return at;
}

function aim(b, env, ev) {
  const c = PLANTS.boss, p = env.player, name = BOSS_ATTACKS[b.life - 1], a = c[name];
  b.attack = name; b.hitDone = false;
  if (name === 'lash') b.hazard = { x: b.x, y: b.y, angle: toward(b, p), len: a.len, width: a.width };
  else if (name === 'seeds') {
    const spots = [{ x: p.x, y: p.y, r: a.r }];
    for (let i = 1; i < a.n; i++) {
      const t = (i / (a.n - 1)) * TAU + b.rng.float(-0.4, 0.4);
      spots.push({ x: clamp(p.x + Math.cos(t) * a.spread, a.r, env.W - a.r), y: clamp(p.y + Math.sin(t) * a.spread, a.r, env.H - a.r), r: a.r });
    }
    b.hazard = { spots };
  } else b.hazard = { x: b.x, y: b.y, r: a.from, thick: a.thick, to: a.to, gapAngle: gapFor(b, env), gapHalf: a.gap };
  enter(b, 'warn', a.warn, ev);
  ev.push({ type: 'warn', attack: name, hazard: b.hazard, time: a.warn });
}

function strikes(b, p) {
  const h = b.hazard;
  if (b.attack === 'lash') return inLine(h.x, h.y, h.angle, h.len, h.width, p);
  if (b.attack === 'seeds') return h.spots.some((s) => dist(s, p) <= s.r);
  const d = dist(h, p);
  return Math.abs(d - h.r) <= h.thick / 2 + p.r * PLANTS.hitShare && Math.abs(angleDiff(h.gapAngle, toward(h, p))) > h.gapHalf;
}

export function stepPerennial(b, dt, env) {
  const ev = [], c = PLANTS.boss;
  if (b.dead) return ev;
  tick(b, dt);
  if (b.state === 'attack') {
    const h = b.hazard;
    if (b.attack === 'thorns') h.r = c.thorns.from + (h.to - c.thorns.from) * b.k;
    if (!b.hitDone && strikes(b, env.player)) { b.hitDone = true; ev.push({ type: 'hit', target: 'player', by: 'perennial' }); }
  }
  if (done(b)) {
    switch (b.state) {
      case 'bloom': case 'rest': enter(b, 'idle', c.idle, ev); break;
      case 'idle': aim(b, env, ev); break;
      case 'warn': enter(b, 'attack', c[b.attack].attack, ev); break;
      case 'attack': b.hazard = null; enter(b, 'rest', c.rest, ev); break;
      case 'wither': {
        if (b.last && b.roots.every((r) => r.cut)) { finish(b, ev); break; }
        const time = b.life >= c.lives ? c.lastRegrow : c.regrow;
        enter(b, EXPOSED, time, ev);
        ev.push({ type: 'regrow', life: b.life, time });
        break;
      }
      case 'regrow':
        if (b.life < c.lives) bloom(b, ev, env);
        else if (b.last) finish(b, ev);   // it has had its one more go
        else {   // roots left in the ground: one small last bloom (cut roots stay cut)
          b.last = true;
          b.hp = b.maxHp = Math.round(b.baseHp * c.lastBloom);
          enter(b, 'bloom', c.bloom, ev);
          ev.push({ type: 'bloom', life: b.life, maxHp: b.maxHp });
        }
        break;
    }
  }
  return ev;
}
