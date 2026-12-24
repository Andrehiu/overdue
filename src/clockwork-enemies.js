// The Clockwork Archive's monsters (book 6): Tick, Card Shark, Qwerty Crab, Cuckoo and the boss, The Grandfather.
// Pure rules (no DOM), unit-tested in test/clockwork-enemies.test.js. The game owns drawing, sound, HP, damage and spawning pages;
// step() returns events for it to act on. Walkers ride the gears INSIDE step(): never carry() them again.
//
// Every monster: { type, x, y, r, state, t, dur, k (0..1 through a timed state), under, facing (rad), dead }.
//   under = true: can't be hit and must be left out of auto-aim (autoaim.chooseTarget already skips `under`).
// State and field names are the ones src/art/clockwork.js draws.
//
// STATES (fields the art reads)
//   tick        walk · warn (crouch) · jump · ride (on your back: count 5..1, pip) · thrown · burst (then dead) · range, burst
//   shark       circle (under; orbit, spinDir) · warn (under; target, bite, line) · leap · stuck (open) · fin (under, sinking)
//   crab        walk (the art has no walk: draw as 'ready' with no tell) · ready (warning) · type · ding · slide · dir, line, slide
//   cuckoo      shut (under) · warn (under) · shout (open) · range, arc
//   grandfather idle · point (pendulum warning; aim, from, to, len, bob, pivot) · sweep · warnChime · chime (n, struck, origin)
//               · warnWeights · weights (targets) · stopped (run down, open) · windup · phase
//
// env = { W, H, player: {x, y, r}, playerVel: {x, y}, playerSpeed, gears (src/gears.js), rng, free(x, y) -> bool,
//         dash: {x, y} unit direction while the player is dashing, else null, inv (player is invulnerable),
//         enemies: [{x, y, r}] (for a thrown Tick), hpFrac (the boss's hp / max), tickBusy (set by stepAll) }
// Only W, H, player and rng are required.
//
// EVENTS  {type:'state', from, to} · {type:'warn', what, time, x, y} · {type:'hit', by, damage, x, y} (damage = normal hits on the player)
//   {type:'burst', x, y, r, share} (hurt enemies within r by `share` of max HP) · {type:'letter', x, y, ch, n, a, r} · {type:'ding', x, y}
//   {type:'pages', by, list:[{x, y, vx, vy, ch?, n?}], gap?, half?} (spawn as enemy pages) · {type:'thud', x, y, r} · {type:'count', n}
//   {type:'phase', phase} · {type:'gear', index} (a gear sped up)
import { clamp } from './util.js';
import { GEARS, carry, boostGear } from './gears.js';

/** Every number in one block. Distances in px, times in s, speeds in px/s. */
export const CLOCK = {
  def: {   // suggested DEF rows for main.js
    tick: { r: 10, hp: 2, speed: 92, score: 90 }, shark: { r: 16, hp: 8, speed: 130, score: 200 }, crab: { r: 18, hp: 9, speed: 55, score: 220 },
    cuckoo: { r: 17, hp: 7, speed: 0, score: 180 }, grandfather: { r: 60, hp: 1, speed: 0, score: 2500 },
  },
  playerSpeed: 210,
  tick: { jumpRange: 95, crouch: 0.7, jump: 0.35, jumpSpeed: 290, catch: 5, land: 0.45, ring: { n: 5, speed: 90, warn: 0.6 }, count: 5, beat: 0.8, fly: 420, flyTime: 0.45, burst: 62, share: 0.6, pop: 0.4 },
  shark: { orbit: 150, orbitSpeed: 1.5, circle: [1.6, 2.5], warn: 0.85, lead: 0.9, leap: 0.45, over: 90, minLen: 120, maxLen: 320, stuck: 1.8, fin: 0.4 },
  crab: { range: 210, walk: [0.9, 1.8], ready: 0.6, letter: 0.1, count: 13, spacing: 24, gap: 100, reach: 80, ding: 0.35, back: 0.7, pageSpeed: 125, ahead: 30, slide: 130, first: 1.2 },
  cuckoo: { shut: 1.85, warn: 0.65, shout: 1.9, range: 130, arc: 0.42, volleys: 3, every: 0.5, pages: 3, spread: 0.34, pageSpeed: 150 },
  grandfather: {
    wake: 2.7, top: 0.3, minTop: 170,                        // wake: his first swing is pointed out once his line (LINE_SECS in screens.js) is off the pendulum's lane. The clock's centre = the pendulum's pivot: top middle of the room
    centres: [2.35, Math.PI / 2, 0.79], sector: 0.45, bob: 56, minLen: 150, maxLen: 340,   // three sweeps; the bob's lane is len +/- bob
    point: 1.1, sweep: [1.0, 0.9, 0.8], idle: 0.3, warnChime: 0.9, strikes: [2, 3, 3], strikeEvery: 0.7, chimePages: 22, chimeGap: 120, chimeSpeed: 135,
    warnWeights: 1.0, weights: 0.6, weightR: 34, count: [2, 3, 4], spread: 120,
    script: [['swing', 'swing', 'chime', 'swing'], ['swing', 'chime', 'swing', 'weights', 'swing'], ['swing', 'weights', 'swing', 'chime', 'swing', 'swing']],
    stopped: 3.5, windup: 0.9, phaseAt: [0.66, 0.33], dmgMult: 0.5, stoppedMult: 1.5, safeWalk: 0.55,
  },
};

const LETTERS = 'QWERTYUIOPASDFGHJKLZXCVBNM';
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const free = (env, x, y) => (env.free ? env.free(x, y) : true);
const speedOf = (env) => env.playerSpeed || CLOCK.playerSpeed;

function base(type, x, y, state, dur = 0) {
  return { type, x, y, r: CLOCK.def[type].r, state, t: 0, dur, k: 0, under: false, facing: 0, dead: false };
}
function enter(m, state, ev, dur = 0) {
  ev.push({ type: 'state', from: m.state, to: state });
  m.state = state; m.t = 0; m.k = 0; m.dur = dur;
}
function ride(m, dt, env) {
  if (!env.gears) return;
  const p = carry(env.gears, m.x, m.y, m.r, dt, speedOf(env));
  m.x += p.dx; m.y += p.dy;
}
/** Walk toward (tx, ty), sliding along whatever isn't free. */
function walk(m, tx, ty, speed, dt, env) {
  const d = Math.hypot(tx - m.x, ty - m.y);
  if (d < 1) return;
  const dir = env.path?.(m.x, m.y, tx, ty), ux = dir ? dir.x : (tx - m.x) / d, uy = dir ? dir.y : (ty - m.y) / d, v = Math.min(speed * dt, d);
  const nx = clamp(m.x + ux * v, m.r, env.W - m.r), ny = clamp(m.y + uy * v, m.r, env.H - m.r);
  if (free(env, nx, ny)) { m.x = nx; m.y = ny; } else if (free(env, nx, m.y)) m.x = nx; else if (free(env, m.x, ny)) m.y = ny;
  m.facing = Math.atan2(uy, ux);
}
const hit = (ev, env, by, x, y) => { if (!env.dash) ev.push({ type: 'hit', by, damage: 1, x, y }); };

// ---- Tick ------------------------------------------------------------------------------------------------------------------

export function newTick(x, y) {
  const T = CLOCK.tick;
  return { ...base('tick', x, y, 'walk'), count: 0, pip: 0, vx: 0, vy: 0, tx: 0, ty: 0, range: T.jumpRange + T.catch, burst: T.burst };
}

function burst(m, ev) {
  ev.push({ type: 'burst', x: m.x, y: m.y, r: CLOCK.tick.burst, share: CLOCK.tick.share });
  enter(m, 'burst', ev, CLOCK.tick.pop); m.under = true;
}

/** A popped tick swells, then throws a ring of slow pages: {x, y, turn, t, dur}. stepTickRings returns the pages that are due. */
export const newTickRing = (x, y, turn = 0) => ({ x, y, turn, t: 0, dur: CLOCK.tick.ring.warn });
export function stepTickRings(rings, dt) {
  const c = CLOCK.tick.ring, ev = [];
  for (let i = rings.length - 1; i >= 0; i--) {
    const r = rings[i];
    if ((r.t += dt) < r.dur) continue;
    rings.splice(i, 1);
    ev.push({ type: 'pages', by: 'tick', list: Array.from({ length: c.n }, (_, k) => {
      const a = r.turn + (k * Math.PI * 2) / c.n;
      return { x: r.x, y: r.y, vx: Math.cos(a) * c.speed, vy: Math.sin(a) * c.speed };
    }) });
  }
  return ev;
}

function stepTick(m, dt, env, ev) {
  const T = CLOCK.tick, p = env.player;
  if (m.state === 'walk') {
    walk(m, p.x, p.y, CLOCK.def.tick.speed, dt, env); ride(m, dt, env);
    if (m.t >= 0 && dist(m, p) <= T.jumpRange && !env.tickBusy) { enter(m, 'warn', ev, T.crouch); ev.push({ type: 'warn', what: 'tick', time: T.crouch, x: m.x, y: m.y }); }
  } else if (m.state === 'warn') {
    ride(m, dt, env);
    m.facing = Math.atan2(p.y - m.y, p.x - m.x);
    if (m.t >= m.dur) {   // the landing spot: where the player is heading, half a jump ahead; fixed once it has left the ground
      m.tx = p.x + (env.playerVel?.x || 0) * T.jump * 0.5; m.ty = p.y + (env.playerVel?.y || 0) * T.jump * 0.5;
      enter(m, 'jump', ev, T.jump);
    }
  } else if (m.state === 'jump') {
    const d = Math.hypot(m.tx - m.x, m.ty - m.y), v = Math.min(T.jumpSpeed * dt, d);
    if (d > 1e-6) { m.x += ((m.tx - m.x) / d) * v; m.y += ((m.ty - m.y) / d) * v; }
    if (!env.dash && dist(m, p) <= p.r + T.catch + (m.t >= m.dur ? m.r : 0)) {
      enter(m, 'ride', ev, T.count * T.beat); m.count = T.count; m.under = true; ev.push({ type: 'count', n: m.count });
    } else if (m.t >= m.dur) { enter(m, 'walk', ev); m.t = -T.land; }   // missed: a short stumble before it can crouch again
  } else if (m.state === 'ride') {
    m.x = p.x; m.y = p.y;
    if (env.dash) {
      enter(m, 'thrown', ev, T.flyTime); m.under = false;
      m.vx = env.dash.x * T.fly; m.vy = env.dash.y * T.fly; m.facing = Math.atan2(m.vy, m.vx);
      return;
    }
    const n = Math.max(0, T.count - Math.floor(m.t / T.beat));
    m.pip = m.t >= m.dur ? 1 : (m.t % T.beat) / T.beat;
    if (n !== m.count && n > 0) { m.count = n; ev.push({ type: 'count', n }); }
    if (m.t >= m.dur && !env.inv) { m.count = 0; hit(ev, env, 'tick', p.x, p.y); burst(m, ev); }
  } else if (m.state === 'thrown') {
    m.x += m.vx * dt; m.y += m.vy * dt;
    const struck = (env.enemies || []).some((e) => e !== m && dist(m, e) <= m.r + e.r);
    const wall = m.x < m.r || m.y < m.r || m.x > env.W - m.r || m.y > env.H - m.r || !free(env, m.x, m.y);
    if (struck || wall || m.t >= m.dur) burst(m, ev);
  } else if (m.state === 'burst') {
    if (m.t >= m.dur) m.dead = true;
  }
}

// ---- Card Shark ------------------------------------------------------------------------------------------------------------

export function newShark(x, y, rng) {
  return { ...base('shark', x, y, 'circle', rng.float(...CLOCK.shark.circle)), under: true, spinDir: rng.chance(0.5) ? 1 : -1, line: null, target: null, orbit: null, bite: CLOCK.def.shark.r + 11 };
}

/** The leap's line: from the shark through where the player is heading (so carrying straight on is no escape), ending on the last free spot (so it always lands somewhere books can reach). */
function leapLine(m, env) {
  const S = CLOCK.shark, v = env.playerVel || { x: 0, y: 0 };
  const p = { x: clamp(env.player.x + v.x * S.lead, 0, env.W), y: clamp(env.player.y + v.y * S.lead, 0, env.H) };
  const a = Math.atan2(p.y - m.y, p.x - m.x), ux = Math.cos(a), uy = Math.sin(a);
  const want = clamp(dist(m, p) + S.over, S.minLen, S.maxLen);
  let len = 0;
  for (let l = 8; l <= want; l += 8) {
    const x = m.x + ux * l, y = m.y + uy * l;
    if (x >= m.r && y >= m.r && x <= env.W - m.r && y <= env.H - m.r && free(env, x, y)) len = l;
  }
  return len ? { x0: m.x, y0: m.y, x1: m.x + ux * len, y1: m.y + uy * len, w: m.r, angle: a } : null;
}

function stepShark(m, dt, env, ev) {
  const S = CLOCK.shark, p = env.player;
  if (m.state === 'circle') {
    const a = Math.atan2(m.y - p.y, m.x - p.x) + m.spinDir * S.orbitSpeed * 0.5;
    m.orbit = { x: p.x, y: p.y };
    const tx = clamp(p.x + Math.cos(a) * S.orbit, m.r, env.W - m.r), ty = clamp(p.y + Math.sin(a) * S.orbit, m.r, env.H - m.r);
    const d = Math.hypot(tx - m.x, ty - m.y), v = Math.min(CLOCK.def.shark.speed * dt, d);
    if (d > 1e-6) { m.x += ((tx - m.x) / d) * v; m.y += ((ty - m.y) / d) * v; m.facing = Math.atan2(ty - m.y, tx - m.x); }   // under the floor: shelves don't stop it
    if (m.t >= m.dur) {
      const line = leapLine(m, env);
      if (line) { m.line = line; m.facing = line.angle; m.target = { x: line.x1, y: line.y1 }; enter(m, 'warn', ev, S.warn); ev.push({ type: 'warn', what: 'shark', time: S.warn, x: m.x, y: m.y }); }
    }
  } else if (m.state === 'warn') {
    if (m.t >= m.dur) { enter(m, 'leap', ev, S.leap); m.under = false; m.bit = false; }
  } else if (m.state === 'leap') {
    const u = Math.min(1, m.t / m.dur), L = m.line;
    m.x = L.x0 + (L.x1 - L.x0) * u; m.y = L.y0 + (L.y1 - L.y0) * u;
    if (!m.bit && !env.dash && dist(m, p) <= m.r + p.r) { m.bit = true; hit(ev, env, 'shark', m.x, m.y); }
    if (u >= 1) { enter(m, 'stuck', ev, S.stuck); m.line = null; ev.push({ type: 'thud', x: m.x, y: m.y, r: m.r }); }
  } else if (m.state === 'stuck') {
    ride(m, dt, env);
    if (m.t >= m.dur) { enter(m, 'fin', ev, S.fin); m.under = true; m.target = null; }
  } else if (m.state === 'fin') {
    if (m.t >= m.dur) enter(m, 'circle', ev, env.rng.float(...S.circle));
  }
}

// ---- Qwerty Crab -----------------------------------------------------------------------------------------------------------

export function newCrab(x, y) {
  const C = CLOCK.crab;
  return { ...base('crab', x, y, 'walk', C.first), row: null, typed: 0, word: 0, dir: 1, x0: x, line: (C.count - 1) * C.spacing, slide: C.slide };
}

/**
 * A level row of letters typed from the crab toward `dir` (+1 right), all moving the same way: down if the player is below, else up.
 * One gap (wider than the player by far) opens within reach of where the player stands.
 */
export function planRow(m, player, rng) {
  const C = CLOCK.crab, len = (C.count - 1) * C.spacing, dir = player.x >= m.x ? 1 : -1, down = player.y >= m.y ? 1 : -1;
  const gap = clamp((player.x - m.x) * dir + (rng.next() * 2 - 1) * C.reach, C.gap / 2, len - C.gap / 2);
  const a = (down * Math.PI) / 2, letters = [];
  for (let i = 0; i < C.count; i++) {
    const s = i * C.spacing;
    if (Math.abs(s - gap) < C.gap / 2) continue;
    const n = rng.int(0, LETTERS.length - 1);
    letters.push({ x: m.x + dir * s, y: m.y + down * C.ahead, ch: LETTERS[n], n, a, r: 9, s });
  }
  return { letters, vx: 0, vy: down * C.pageSpeed, gap, dir, x0: m.x, angle: a };
}

// SHHH! and DASH lie over the room's bottom-right corner (room px, much the same on phones and iPad): a typing monster stays out from under them.
const floorAt = (x, r, env) => env.H - r - (x + r > env.W - 130 ? 215 : x + r > env.W - 230 ? 130 : 0);
const rightAt = (y, r, env) => env.W - r - (y + r > env.H - 130 ? 230 : y + r > env.H - 215 ? 130 : 0);

function stepCrab(m, dt, env, ev) {
  const C = CLOCK.crab, p = env.player;
  if (m.state === 'walk' || m.state === 'ready') ride(m, dt, env);
  if (m.state === 'walk') {
    // it sets up above or below the player, far enough to the side that the player is near the middle of its row
    const side = m.x <= p.x ? -1 : 1, above = p.y > C.range + m.r ? -1 : p.y < env.H - C.range - m.r ? 1 : m.y <= p.y ? -1 : 1;
    const tx = clamp(p.x + (side * m.line) / 2, m.r, env.W - m.r), under = m.y > floorAt(m.x, m.r, env) + 1;
    walk(m, under ? m.x : tx, under ? floorAt(m.x, m.r, env) : clamp(p.y + above * C.range, m.r, floorAt(tx, m.r, env)), CLOCK.def.crab.speed, dt, env);
    if (!under) m.y = Math.min(m.y, floorAt(m.x, m.r, env));
    m.dir = p.x >= m.x ? 1 : -1;
    if (m.t >= m.dur && !under) {
      enter(m, 'ready', ev, C.ready); m.facing = p.y >= m.y ? Math.PI / 2 : -Math.PI / 2;
      ev.push({ type: 'warn', what: 'crab', time: C.ready, x: m.x, y: m.y });
    }
  } else if (m.state === 'ready') {
    if (m.t >= m.dur) {
      m.row = planRow(m, p, env.rng); m.typed = 0; m.dir = m.row.dir; m.facing = m.row.angle; m.x0 = m.x;
      enter(m, 'type', ev, C.count * C.letter);
    }
  } else if (m.state === 'type') {   // the carriage: the crab shifts along as the letters appear
    m.x = Math.min(m.x0 + m.dir * C.slide * Math.min(1, m.t / m.dur), rightAt(m.y, m.r, env));
    while (m.typed < m.row.letters.length && m.t >= m.row.letters[m.typed].s / C.spacing * C.letter) ev.push({ type: 'letter', ...m.row.letters[m.typed++] });
    if (m.t >= m.dur) { enter(m, 'ding', ev, C.ding); ev.push({ type: 'ding', x: m.x, y: m.y }); }
  } else if (m.state === 'ding') {
    if (m.t >= m.dur) {
      ev.push({ type: 'pages', by: 'crab', list: m.row.letters.map((l) => ({ ...l, vx: m.row.vx, vy: m.row.vy })) });
      m.row = null; m.word++;
      enter(m, 'slide', ev, C.back);
    }
  } else if (m.state === 'slide') {
    m.x = Math.min(m.x0 + m.dir * C.slide * (1 - Math.min(1, m.t / m.dur)), rightAt(m.y, m.r, env));
    if (m.t >= m.dur) enter(m, 'walk', ev, env.rng.float(...C.walk));
  }
}

// ---- Cuckoo ----------------------------------------------------------------------------------------------------------------

export function newCuckoo(x, y, rng) {
  return { ...base('cuckoo', x, y, 'shut', rng.float(0.8, CLOCK.cuckoo.shut)), under: true, fired: 0, range: CLOCK.cuckoo.range, arc: CLOCK.cuckoo.arc };
}

/** A clock's place: against a wall, with free floor in front, away from the player and from `taken`. */
export function cuckooSpot(env, taken = []) {
  const r = CLOCK.def.cuckoo.r;
  let best = null, bestD = -1;
  for (let i = 0; i < 60; i++) {
    const side = env.rng.int(0, 3), u = env.rng.float(0.12, 0.88);
    const s = side === 0 ? { x: u * env.W, y: r + 1 } : side === 1 ? { x: u * env.W, y: env.H - r - 1 } : side === 2 ? { x: r + 1, y: u * env.H } : { x: env.W - r - 1, y: u * env.H };
    if (!free(env, s.x, s.y) || !free(env, side === 2 ? s.x + 45 : side === 3 ? s.x - 45 : s.x, side === 0 ? s.y + 45 : side === 1 ? s.y - 45 : s.y)) continue;
    const d = Math.min(dist(s, env.player), ...taken.map((o) => dist(s, o)));
    if (d > bestD) { best = s; bestD = d; }
    if (d > 260) break;
  }
  return best || { x: env.W / 2, y: r + 1 };
}

function stepCuckoo(m, dt, env, ev) {
  const C = CLOCK.cuckoo, p = env.player;
  if (m.state === 'shut') {
    m.facing = Math.atan2(p.y - m.y, p.x - m.x);
    if (m.t >= m.dur) { enter(m, 'warn', ev, C.warn); ev.push({ type: 'warn', what: 'cuckoo', time: C.warn, x: m.x, y: m.y }); }
  } else if (m.state === 'warn') {
    m.facing = Math.atan2(p.y - m.y, p.x - m.x);
    if (m.t >= m.dur) { enter(m, 'shout', ev, C.shout); m.under = false; m.fired = 0; }
  } else if (m.state === 'shout') {
    if (m.fired < C.volleys && m.t >= 0.15 + m.fired * C.every) {
      const a = Math.atan2(p.y - m.y, p.x - m.x), list = [];
      m.facing = a; m.fired++;
      for (let i = 0; i < C.pages; i++) {
        const b = a + (i - (C.pages - 1) / 2) * C.spread;
        list.push({ x: m.x + Math.cos(b) * m.r, y: m.y + Math.sin(b) * m.r, vx: Math.cos(b) * C.pageSpeed, vy: Math.sin(b) * C.pageSpeed });
      }
      ev.push({ type: 'pages', by: 'cuckoo', list });
    }
    if (m.t >= m.dur) { enter(m, 'shut', ev, C.shut); m.under = true; }
  }
}

// ---- The Grandfather -------------------------------------------------------------------------------------------------------

/** Where his clock stands (and the pendulum hangs from): the top middle of the room. Keep gears off it: see grandfatherKeepOut(). */
export function grandfatherSpot(W, H) { const G = CLOCK.grandfather; return { x: W / 2, y: Math.max(G.minTop, H * G.top) }; }
export function grandfatherKeepOut(W, H) { return { ...grandfatherSpot(W, H), r: CLOCK.def.grandfather.r }; }

/** opts.pivot moves him. */
export function newGrandfather(env, opts = {}) {
  const G = CLOCK.grandfather, at = opts.pivot || grandfatherSpot(env.W, env.H);
  return { ...base('grandfather', at.x, at.y, 'idle', G.wake), pivot: { x: at.x, y: at.y }, origin: { x: at.x, y: at.y }, phase: 1, step: 0, swings: 0,
    swing: null, aim: 'mid', from: 0, to: 0, len: G.minLen, bob: G.bob, targets: [], n: 0, struck: 0, gapA: Math.PI / 2, sped: 0, dmgMult: G.dmgMult, prev: null };
}

/** The art measures pendulum angles from straight down (+ = right); this turns a screen angle (atan2) into that. */
const fromDown = (a) => Math.PI / 2 - a;

/** The floor swing `i` covers with the bob `len` px out: an arc-shaped lane (screen angles a0..a1, radius len +/- bob). */
export function sweepOf(m, i, len) {
  const G = CLOCK.grandfather, c = G.centres[i];
  return { i, a0: c - G.sector, a1: c + G.sector, len, bob: m.bob, x: m.x, y: m.y };
}

/** Would a body (x, y, r) be struck anywhere along this swing? */
export function inSweep(s, x, y, r) {
  const d = Math.hypot(x - s.x, y - s.y);
  if (Math.abs(d - s.len) > s.bob + r) return false;
  const a = Math.atan2(y - s.y, x - s.x), end = (e) => Math.hypot(x - s.x - Math.cos(e) * s.len, y - s.y - Math.sin(e) * s.len) <= s.bob + r;
  return (a >= s.a0 && a <= s.a1) || end(s.a0) || end(s.a1);
}

/** The nearest spot the player can walk to in a straight line, clear of the swing and of the clock, within `reach` px. null if there is none. */
export function safeSpot(s, player, env, reach) {
  const r = player.r + 2, body = CLOCK.def.grandfather.r;
  if (!inSweep(s, player.x, player.y, r)) return { x: player.x, y: player.y };
  for (let d = 8; d <= reach; d += 8) for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2, x = player.x + Math.cos(a) * d, y = player.y + Math.sin(a) * d;
    if (x < player.r || y < player.r || x > env.W - player.r || y > env.H - player.r || inSweep(s, x, y, r) || Math.hypot(x - s.x, y - s.y) < body) continue;
    let ok = true;
    for (let u = 8; u <= d && ok; u += 8) ok = free(env, player.x + Math.cos(a) * u, player.y + Math.sin(a) * u);
    if (ok) return { x, y };
  }
  return null;
}

/** How far the player can surely walk during the warning, with a gear pushing against them. */
export const safeReach = (env) => speedOf(env) * CLOCK.grandfather.safeWalk * CLOCK.grandfather.point;

/** The bob's distance for a swing at this player: right at them, within what the pendulum can do in this room. */
export function swingLen(m, player, env) {
  const G = CLOCK.grandfather;
  return clamp(dist(m, player), G.minLen, Math.max(G.minLen, Math.min(G.maxLen, env.H - m.y - 40)));
}

function startSwing(m, env, ev) {
  const G = CLOCK.grandfather, p = env.player, reach = safeReach(env), len = swingLen(m, p, env);
  // Prefer a swing that makes the player move; only ever one they can get out of in time.
  const fair = [0, 1, 2].filter((i) => (!m.swing || i !== m.swing.i) && safeSpot(sweepOf(m, i, len), p, env, reach));
  if (!fair.length) return false;
  const under = fair.filter((i) => inSweep(sweepOf(m, i, len), p.x, p.y, p.r));
  const s = sweepOf(m, under.length && env.rng.chance(0.75) ? env.rng.pick(under) : env.rng.pick(fair), len);
  s.from = m.swings % 2 ? s.a1 : s.a0;
  s.to = m.swings % 2 ? s.a0 : s.a1;
  m.swing = s; m.len = len; m.aim = ['left', 'mid', 'right'][s.i]; m.from = fromDown(s.from); m.to = fromDown(s.to);
  enter(m, 'point', ev, G.point);
  ev.push({ type: 'warn', what: 'pendulum', time: G.point, x: m.x, y: m.y });
  return true;
}

function nextAttack(m, env, ev) {
  const G = CLOCK.grandfather, script = G.script[m.phase - 1];
  if (m.step >= script.length) {
    m.step = 0; m.dmgMult = G.stoppedMult; m.swing = null;
    enter(m, 'stopped', ev, G.stopped);
    return;
  }
  const what = script[m.step];
  if (what === 'swing') { if (!startSwing(m, env, ev)) return; }
  else if (what === 'chime') {
    m.struck = 0; m.n = G.strikes[m.phase - 1]; enter(m, 'warnChime', ev, G.warnChime);
    m.gapA = clamp(Math.atan2(env.player.y - m.y, env.player.x - m.x), 0.2, Math.PI - 0.2);   // drawn during the warning: the first gap
    ev.push({ type: 'warn', what: 'chime', time: G.warnChime, x: m.x, y: m.y });
  } else {
    const p = env.player, R = G.weightR;
    m.targets = [{ x: p.x, y: p.y, r: R }];
    for (let i = 1; i < G.count[m.phase - 1]; i++) {
      const a = env.rng.float(0, Math.PI * 2);
      m.targets.push({ x: clamp(p.x + Math.cos(a) * G.spread, R, env.W - R), y: clamp(p.y + Math.sin(a) * G.spread, R, env.H - R), r: R });
    }
    enter(m, 'warnWeights', ev, G.warnWeights);
    ev.push({ type: 'warn', what: 'weights', time: G.warnWeights, x: p.x, y: p.y });
  }
  m.step++;
}

/** Half the width of a chime ring's gap, as an angle, for a player this far out. */
function gapHalf(m, p) {
  const G = CLOCK.grandfather, d = Math.max(G.chimeGap, dist(m, p));
  return Math.asin(Math.min(0.95, G.chimeGap / 2 / d));
}
/** One strike of the clock: a ring of pages with a gap at m.gapA. Then m.gapA moves to the next strike's gap, never more than 60 px away. */
function chimeRing(m, env) {
  const G = CLOCK.grandfather, p = env.player, half = gapHalf(m, p), list = [];
  for (let i = 0; i < G.chimePages; i++) {
    const b = -0.1 + (i / (G.chimePages - 1)) * (Math.PI + 0.2);
    if (Math.abs(b - m.gapA) < half) continue;
    list.push({ x: m.x + Math.cos(b) * m.r, y: m.y + Math.sin(b) * m.r, vx: Math.cos(b) * G.chimeSpeed, vy: Math.sin(b) * G.chimeSpeed });
  }
  const turn = Math.min(half, 60 / Math.max(G.chimeGap, dist(m, p)));
  let next = m.gapA + (env.rng.chance(0.5) ? turn : -turn);
  if (next < 0.2 || next > Math.PI - 0.2) next = 2 * m.gapA - next;
  m.gapA = next;
  return list;
}

function stepGrandfather(m, dt, env, ev) {
  const G = CLOCK.grandfather, p = env.player;
  const frac = env.hpFrac ?? 1, want = frac <= G.phaseAt[1] ? 3 : frac <= G.phaseAt[0] ? 2 : 1;
  const busy = m.state === 'point' || m.state === 'sweep' || m.state === 'warnWeights';   // a warned attack always finishes first
  if (want > m.phase && !busy) { m.phase = want; m.step = 0; ev.push({ type: 'phase', phase: want }); }
  if (env.gears?.list.length && m.sped < m.phase) {   // each phase speeds up one gear (a second time round, faster still)
    const i = m.sped % env.gears.list.length;
    if (boostGear(env.gears, i, GEARS.boost + 0.15 * Math.floor(m.sped / env.gears.list.length))) ev.push({ type: 'gear', index: i });
    m.sped++;
  }
  if (m.state === 'idle' || m.state === 'windup') { if (m.t >= m.dur) nextAttack(m, env, ev); }
  else if (m.state === 'point') { if (m.t >= m.dur) { enter(m, 'sweep', ev, G.sweep[m.phase - 1]); m.bit = false; m.at = m.swing.from; } }
  else if (m.state === 'sweep') {
    const s = m.swing, u = Math.min(1, m.t / m.dur), was = m.at;
    m.at = s.from + (s.to - s.from) * u * u * (3 - 2 * u);   // the bob's screen angle
    for (let i = 0; i <= 4 && !m.bit && !env.dash; i++) {
      const a = was + ((m.at - was) * i) / 4;
      if (Math.hypot(p.x - m.x - Math.cos(a) * s.len, p.y - m.y - Math.sin(a) * s.len) <= s.bob + p.r) { m.bit = true; hit(ev, env, 'pendulum', p.x, p.y); }
    }
    if (u >= 1) { m.swings++; m.prev = 'sweep'; enter(m, 'idle', ev, G.idle); }
  } else if (m.state === 'warnChime') { if (m.t >= m.dur) enter(m, 'chime', ev, m.n * G.strikeEvery); }
  else if (m.state === 'chime') {
    if (m.struck < m.n && m.t >= m.struck * G.strikeEvery) {
      m.struck++;
      const gap = m.gapA, half = gapHalf(m, p);
      ev.push({ type: 'pages', by: 'chime', gap, half, list: chimeRing(m, env) });
    }
    if (m.t >= m.dur) { m.prev = 'chime'; enter(m, 'idle', ev, G.windup); }
  } else if (m.state === 'warnWeights') {
    if (m.t >= m.dur) {
      for (const c of m.targets) {
        ev.push({ type: 'thud', x: c.x, y: c.y, r: c.r });
        if (dist(c, p) <= c.r + p.r * 0.5) hit(ev, env, 'weights', c.x, c.y);
      }
      enter(m, 'weights', ev, G.weights);
    }
  } else if (m.state === 'weights') {
    if (m.t >= m.dur) { m.targets = []; m.prev = 'weights'; enter(m, 'idle', ev, G.idle); }
  } else if (m.state === 'stopped') {
    if (m.t >= m.dur) { m.dmgMult = G.dmgMult; m.prev = 'stopped'; enter(m, 'windup', ev, G.windup); }
  }
}

// ---- Stepping --------------------------------------------------------------------------------------------------------------

const STEP = { tick: stepTick, shark: stepShark, crab: stepCrab, cuckoo: stepCuckoo, grandfather: stepGrandfather };
const busyTick = (m) => m.type === 'tick' && !m.dead && (m.state === 'warn' || m.state === 'jump' || m.state === 'ride');

/** Advance one monster. Use stepAll() when there can be more than one Tick. */
export function step(m, dt, env) {
  const ev = [];
  if (m.dead) return ev;
  m.t += dt;
  STEP[m.type](m, dt, env, ev);
  m.k = m.dur ? clamp(m.t / m.dur, 0, 1) : 0;
  return ev;
}

/** Advance them all, never letting more than one Tick be crouching at, jumping on or riding the player. */
export function stepAll(list, dt, env) {
  const ev = [];
  env.tickBusy = list.some(busyTick);
  for (const m of list) {
    for (const e of step(m, dt, env)) ev.push(e);
    env.tickBusy = env.tickBusy || busyTick(m);
  }
  return ev;
}
