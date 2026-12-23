// Gears (book 6, The Clockwork Archive): round plates in the floor that turn, and carry whatever is on them.
// Pure rules (no DOM), unit-tested in test/gears.test.js. The game owns drawing, sound and the noise meter.
//
// STATES (gears.state, copied to every gear.state): 'still' (switched off) · 'turning' · 'warn' (a reversal is coming, gear.k 0..1)
//   · 'reversing' (easing through zero the other way, gear.k 0..1). Speed changes ease too: gears.k is their progress 0..1.
// GEAR FIELDS for drawing: x, y, r (px) · rim (px, the outer band where the push fades in) · angle (rad) · speed (signed rad/s,
//   + = clockwise on screen) · dir (+1/-1) · boost (boss speed-up, 1 = none) · state · k.
//   The same values under the names src/art/clockwork.js reads: a = angle · w = speed · turn (0..1 while a reversal warns) · noise (0..1).
// Switches: createGears(arena, seed, { gears: false }) = a still floor; updateGears(.., { noiseEffect: false }) = steady speed.
import { Rng, hashString, clamp } from './util.js';
import { tierIndex } from './noise.js';

/** Every number in one block. Distances in px, times in s, speeds in px/s. */
export const GEARS = {
  count: [2, 4], minR: 40, maxR: 112, step: 15,   // gears per room, radius range, placement grid
  shelfGap: 14, gap: 4, mesh: 14,                 // clearance to shelves and walls · between gears · gears closer than `mesh` turn opposite ways
  startClear: 24, doorClear: 70,                  // rim to the start spot · rim to a door
  rim: 26, rimShare: 0.45,                        // fade band = min(rim, rimShare x r)
  speed: [36, 50, 66, 84],                        // surface speed by noise tier: Quiet, Murmur, Rowdy, Riot
  maxOmega: 1.5,                                  // rad/s, so small gears never whirl
  share: 0.45, maxPush: 90,                       // push <= share x the player's current walking speed, and never above maxPush
  playerSpeed: 210,                               // used when no walking speed is given
  ease: 1.4, warn: 1.1, reverse: 1.4,             // speed change · reversal warning · reversal
  boost: 1.3,                                     // boss phase speed-up of one gear
  bookShare: 0.55, bookMaxBend: 0.45,             // how much of the gear's turn a thrown book takes, and at most (rad)
  pageShare: 0.2, pageMaxBend: 0.14,              // same for enemy pages (gentler, so they stay dodgeable)
};

const smooth = (u) => u * u * (3 - 2 * u);
/** 0 at the gear's edge and outside, 1 inside the fade band. */
export function fade(g, d) { return smooth(clamp((g.r - d) / g.rim, 0, 1)); }

function peakOf(r, rim) {
  const g = { r, rim };
  let best = 1;
  for (let d = 0; d <= r; d += 0.5) best = Math.max(best, d * fade(g, d));
  return best;
}

function makeGear(x, y, r, dir) {
  const rim = Math.min(GEARS.rim, r * GEARS.rimShare);
  return { x, y, r, rim, peak: peakOf(r, rim), dir, angle: 0, speed: 0, boost: 1, boostFrom: 1, boostTo: 1, boostT: 1, state: 'turning', k: 0 };
}

const rectDist = (x, y, q) => Math.hypot(x - clamp(x, q.x, q.x + q.w), y - clamp(y, q.y, q.y + q.h));

/** Largest radius a gear centred at (x, y) may have. */
function roomAt(x, y, env) {
  let r = Math.min(GEARS.maxR, x - GEARS.shelfGap, env.W - x - GEARS.shelfGap, y - GEARS.shelfGap, env.H - y - GEARS.shelfGap,
    Math.hypot(x - env.start.x, y - env.start.y) - GEARS.startClear);
  for (const q of env.rects) { if (r < GEARS.minR) return r; r = Math.min(r, rectDist(x, y, q) - GEARS.shelfGap); }
  for (const d of env.doors) r = Math.min(r, Math.hypot(x - d.x, y - d.y) - GEARS.doorClear);
  for (const k of env.keepOut) r = Math.min(r, Math.hypot(x - k.x, y - k.y) - k.r);
  for (const g of env.list) r = Math.min(r, Math.hypot(x - g.x, y - g.y) - g.r - GEARS.gap);
  return r;
}

const meshes = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) <= a.r + b.r + GEARS.mesh;

/** The direction a new gear must turn: opposite to every gear it meshes with; null if two of those disagree. */
function dirFor(spot, list, rng) {
  let dir = 0;
  for (const g of list) {
    if (!meshes(spot, g)) continue;
    if (dir && dir !== -g.dir) return null;
    dir = -g.dir;
  }
  return dir || (rng.chance(0.5) ? 1 : -1);
}

/** Door spots when the game gives none: the middle of each wall. */
export const defaultDoors = (W, H) => [{ x: 0, y: H / 2 }, { x: W, y: H / 2 }, { x: W / 2, y: 0 }, { x: W / 2, y: H }];

function tryPlace(env, want, rng) {
  env.list = [];
  for (let n = 0; n < want; n++) {
    const spots = [];
    let top = 0;
    for (let y = GEARS.minR; y <= env.H - GEARS.minR; y += GEARS.step) for (let x = GEARS.minR; x <= env.W - GEARS.minR; x += GEARS.step) {
      let r = Math.floor(roomAt(x, y, env));
      if (r < GEARS.minR) continue;
      // prefer big gears, then ones that mesh with a neighbour
      const mesh = env.list.some((g) => meshes({ x, y, r }, g));
      const score = r + (mesh ? 25 : 0);
      spots.push({ x, y, r, score });
      top = Math.max(top, score);
    }
    let pool = spots.filter((s) => s.score >= top - 18), placed = false;
    while (pool.length && !placed) {
      const s = pool.splice(rng.int(0, pool.length - 1), 1)[0], dir = dirFor(s, env.list, rng);
      if (dir) { env.list.push(makeGear(s.x, s.y, s.r, dir)); placed = true; }
    }
    if (!placed) break;
  }
  return env.list;
}

/**
 * Fit 2 to 4 gears into a room. `arena` = what generateArena() returns (rects, wrects), W x H its size in px.
 * opts: layout [{x, y, r}] = a designed floor instead of random places (see layoutList) · count [min, max] (default GEARS.count) · pace = speed multiplier (createGears) · start {x, y} (default the centre) · doors [{x, y}] (default the middle of each wall)
 * · keepOut [{x, y, r}] other floor to leave alone (the boss's feet). Deterministic for (seed, room).
 */
export function placeGears(arena, W, H, seed, opts = {}) {
  const rng = new Rng(hashString(`gears:${seed}`));
  const env = { W, H, rects: arena.wrects || arena.rects || [], start: opts.start || { x: W / 2, y: H / 2 }, doors: opts.doors || defaultDoors(W, H), keepOut: opts.keepOut || [], list: [] };
  if (opts.layout) return layoutList(env, opts.layout, rng);
  const count = opts.count || GEARS.count, want = rng.int(...count);
  for (let attempt = 0; attempt < 6; attempt++) {
    const list = tryPlace(env, want, rng);
    if (list.length >= count[0]) return list;
  }
  // Fallback: one each side of the start spot (the spawn zone is always clear of shelves).
  const r = GEARS.minR, off = r + GEARS.startClear;
  return [makeGear(env.start.x - off, env.start.y, r, 1), makeGear(env.start.x + off, env.start.y, r, -1)];
}

/**
 * A designed floor: each spot keeps its centre and shrinks until it clears the walls, the rects, keepOut and the gears before it.
 * Gears that mesh turn opposite ways; one that would need both directions is shrunk until it only touches one.
 */
function layoutList(env, spots, rng) {
  for (const s of spots) {
    const x = Math.round(s.x), y = Math.round(s.y);
    let r = Math.min(s.r, x - GEARS.shelfGap, env.W - x - GEARS.shelfGap, y - GEARS.shelfGap, env.H - y - GEARS.shelfGap);
    for (const q of env.rects) r = Math.min(r, rectDist(x, y, q) - GEARS.shelfGap);
    for (const k of env.keepOut) r = Math.min(r, Math.hypot(x - k.x, y - k.y) - k.r);
    for (const g of env.list) r = Math.min(r, Math.hypot(x - g.x, y - g.y) - g.r - GEARS.gap);
    r = Math.floor(r);
    let dir = 0;
    while (r >= GEARS.minR && !(dir = dirFor({ x, y, r }, env.list, rng))) r -= 4;
    if (r >= GEARS.minR && dir) env.list.push(makeGear(x, y, r, dir));
  }
  return env.list;
}

/** The floor of one room. opts.gears false = still floor. Other opts as placeGears(). */
export function createGears(arena, W, H, seed, opts = {}) {
  const on = opts.gears !== false;
  const gs = { on, list: placeGears(arena, W, H, seed, opts), state: on ? 'turning' : 'still', k: 0, tier: 0,
    pace: opts.pace || 1, level: GEARS.speed[0], from: GEARS.speed[0], to: GEARS.speed[0], t: GEARS.ease, revT: 0, flip: 1, walk: GEARS.playerSpeed };
  apply(gs, 0);
  return gs;
}

function apply(gs, dt) {
  for (const g of gs.list) {
    g.speed = gs.on ? g.dir * gs.flip * Math.min(GEARS.maxOmega, (gs.level * gs.pace) / g.peak) * g.boost : 0;
    g.angle = (g.angle + g.speed * dt) % (Math.PI * 2);
    g.state = gs.state;
    g.a = g.angle; g.w = g.speed;
    g.turn = gs.state === 'warn' ? Math.min(1, gs.revT / GEARS.warn) : 0;
    g.noise = (gs.level - GEARS.speed[0]) / (GEARS.speed[GEARS.speed.length - 1] - GEARS.speed[0]);
    g.k = gs.state === 'warn' ? Math.min(1, gs.revT / GEARS.warn) : gs.state === 'reversing' ? Math.min(1, (gs.revT - GEARS.warn) / GEARS.reverse) : 0;
  }
}

/**
 * Advance by dt. opts: noise 0..1 · noiseEffect (false = ignore it) · walkSpeed (the player's walking speed right now, slows included).
 * Returns events: {type:'tier', tier} · {type:'reverseWarn', time} · {type:'reverse'} (the turn starts to flip) · {type:'reversed'}.
 */
export function updateGears(gs, dt, opts = {}) {
  const ev = [];
  gs.walk = opts.walkSpeed ?? gs.walk;
  if (!gs.on) return ev;
  const tier = opts.noiseEffect === false ? 0 : tierIndex(opts.noise || 0), to = GEARS.speed[tier];
  if (to !== gs.to) { gs.from = gs.level; gs.to = to; gs.t = 0; gs.tier = tier; ev.push({ type: 'tier', tier }); }
  gs.t = Math.min(GEARS.ease, gs.t + dt);
  gs.k = gs.t / GEARS.ease;
  gs.level = gs.from + (gs.to - gs.from) * smooth(gs.k);
  if (gs.state !== 'turning') {
    gs.revT += dt;
    if (gs.state === 'warn' && gs.revT >= GEARS.warn) { gs.state = 'reversing'; ev.push({ type: 'reverse' }); }
    if (gs.state === 'reversing') {
      const u = Math.min(1, (gs.revT - GEARS.warn) / GEARS.reverse);
      gs.flip = 1 - 2 * smooth(u);
      if (u >= 1) { for (const g of gs.list) g.dir = -g.dir; gs.flip = 1; gs.state = 'turning'; gs.revT = 0; ev.push({ type: 'reversed' }); }
    }
  }
  for (const g of gs.list) {
    if (g.boostT >= GEARS.ease) continue;
    g.boostT = Math.min(GEARS.ease, g.boostT + dt);
    g.boost = g.boostFrom + (g.boostTo - g.boostFrom) * smooth(g.boostT / GEARS.ease);
  }
  apply(gs, dt);
  return ev;
}

/** SHHH!: every gear warns, then turns the other way. Returns false while a reversal is already under way (or the floor is still). */
export function reverseGears(gs) {
  if (!gs.on || gs.state !== 'turning') return false;
  gs.state = 'warn'; gs.revT = 0;
  return true;
}

/** Speed one gear up (boss phases). Eases in. */
export function boostGear(gs, i, mult = GEARS.boost) {
  const g = gs.list[i % gs.list.length];
  if (!g || g.boostTo === mult) return false;
  g.boostFrom = g.boost; g.boostTo = mult; g.boostT = 0;
  return true;
}

/** The gear under a point, or null. */
export function gearAt(gs, x, y) {
  for (const g of gs.list) if ((x - g.x) ** 2 + (y - g.y) ** 2 < g.r * g.r) return g;
  return null;
}

/**
 * The push for anything standing on a gear, over dt: {dx, dy} to add to its position. `walk` = the player's current walking speed
 * (slows included): the push is never faster than GEARS.share of it, for the player and for everything else. It turns the point
 * around the gear's centre, so it never moves it toward or away from the centre (and so never off the gear into a shelf).
 * `r` (the body's radius) is accepted for the caller's convenience; only the centre counts.
 */
export function carry(gs, x, y, r, dt, walk = gs.walk) {
  const g = gs.on ? gearAt(gs, x, y) : null;
  if (!g) return { dx: 0, dy: 0 };
  const ox = x - g.x, oy = y - g.y, d = Math.hypot(ox, oy);
  if (d < 1e-6) return { dx: 0, dy: 0 };
  const cap = Math.max(0, Math.min(GEARS.maxPush, GEARS.share * walk));
  const th = clamp(g.speed * fade(g, d), -cap / d, cap / d) * dt, c = Math.cos(th), s = Math.sin(th);
  return { dx: ox * c - oy * s - ox, dy: ox * s + oy * c - oy };
}

/**
 * Curve a flying thing over a gear: turns (o.vx, o.vy), keeping its speed. `page` true = an enemy page (curves less).
 * Keeps the total in o.bent so nothing ever curves more than the max. Call once per step before moving it.
 */
export function bend(gs, o, dt, page = false) {
  if (!gs.on) return;
  const g = gearAt(gs, o.x, o.y);
  if (!g) return;
  const max = page ? GEARS.pageMaxBend : GEARS.bookMaxBend, used = o.bent || 0, left = max - used;
  if (left <= 0) return;
  const th = clamp(g.speed * (page ? GEARS.pageShare : GEARS.bookShare) * fade(g, Math.hypot(o.x - g.x, o.y - g.y)) * dt, -left, left);
  if (!th) return;
  const c = Math.cos(th), s = Math.sin(th), vx = o.vx;
  o.vx = vx * c - o.vy * s; o.vy = vx * s + o.vy * c;
  o.bent = used + Math.abs(th);
}

/**
 * Auto-aim: the angle to throw from `from` so that a straight throw, curved by the gears, still passes through `to`.
 * `speed` = book speed (stats.projSpeed). Use the point the game would have aimed at anyway (with its own lead).
 */
export function aimThrough(gs, from, to, speed, muzzle = 14) {
  const want = Math.atan2(to.y - from.y, to.x - from.x), dist = Math.hypot(to.x - from.x, to.y - from.y);
  if (!gs.on || dist <= muzzle) return want;
  const dt = 1 / 60;
  let a = want;
  for (let i = 0; i < 3; i++) {
    const o = { x: from.x + Math.cos(a) * muzzle, y: from.y + Math.sin(a) * muzzle, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, bent: 0 };
    let px = o.x, py = o.y, d0 = muzzle, d = muzzle;
    for (let n = 0; n < 90 && d < dist; n++) {
      px = o.x; py = o.y; d0 = d;
      bend(gs, o, dt);
      o.x += o.vx * dt; o.y += o.vy * dt;
      d = Math.hypot(o.x - from.x, o.y - from.y);
    }
    const u = d > d0 ? clamp((dist - d0) / (d - d0), 0, 1) : 1;
    let err = want - Math.atan2(py + (o.y - py) * u - from.y, px + (o.x - px) * u - from.x);
    err = Math.atan2(Math.sin(err), Math.cos(err));
    if (Math.abs(err) < 0.002) break;
    a += err;
  }
  return a;
}
