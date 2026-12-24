// The Unwritten's monsters (book 7): Typos, Red Pen, Blot, First Draft and the boss, The Ghostwriter.
// Pure rules (no DOM), unit-tested in test/unwritten-enemies.test.js. The game owns drawing, sound, HP, damage and spawning pages;
// step() returns events for it to act on. The floor is src/ink.js: a monster asks for a hole with an 'erase' event.
//
// Every monster: { type, x, y, r, state, t, dur, k (0..1 through a timed state), under, flies, facing (rad), dead }.
//   under = true: can't be hit and must be left out of auto-aim.   flies = true: crosses holes (ink.js env.enemies uses it).
//
// STATES and fields, named as src/art/unwritten.js draws them
//   typo crew (m.group, draw this)  loose · drift (moving into the word) · warn · active (BITE lunges) ; word (3..6, as spelled), letters
//                [{x, y, ch, gone}], kind ('BITE' | 'BLOT' | 'BANG'), line, mark, reach. Each letter is a monster with its crew's state.
//   pen          idle · aim · strike · lifted (stuck)        from, to {x, y}, width
//   blot         big · small · hidden (under) · rise         (size, pool {x,y,r}; to = [{x,y}] on a big one once split)
//   draft        walk · warn (copy = 'dash', range) · dash · throw (wind-up: copy = 'throw', facing = the page's line, range)
//   letter       held: a letter of the boss's word (hit-test it; the art draws the word from the boss)   (ch, n)
//   ghostwriter  idle · write (under; word, at, gone[]) · alive (the word happens; cast 'RAIN' | 'WALL' | 'SPIN') ·
//                warnStrike · strike (from, to, width) · warnErase · erase (target {x,y,r}) ·
//                borrow (borrow 'inkmaw' | 'clock', at, target; the clock also has sweep) · rewrite (new phase, under) · open
//
// GHOSTWRITER FIELDS the art reads (names are stable; angles are screen angles in rad, atan2 style)
//   cast     'RAIN' | 'WALL' | 'SPIN' (state alive) · 'line' | 'circle' | 'rise' | 'swing' (their states) · null between attacks
//   spots    [{x, y, r}]  RAIN's marked spots, else [] ; targets = the same array during RAIN, else null
//   row      {axis: 'x', y, dir: +1 down | -1 up, gap (width), gapAt (x of its middle), speed}  WALL, else null
//   spin     {safe (middle of the quiet wedge), half (its half width), fired (volleys so far)}  SPIN, else null
//   sweep    {i, a0, a1, len, bob, x, y (pivot), from, to}  the clock swing (sweepOf in src/clockwork-enemies.js), else null
//   bobA     where the bob is now, from sweep.from to sweep.to; only meaningful while sweep is set
//   way      [{x, y}] the way out of the last attack, on foot (for tests and debug; nothing to draw)
//   keep     [{x, y}] | null: floor src/ink.js must not take yet (pass it as env.keep): the way out while the attack warns, and the floor
//            round a WALL gap or SPIN wedge until the pages are past
//   pages    WALL and SPIN: {x, y, vx, vy, ch: one letter of the word, r: 9}; other pages here have no ch
//
// env = { W, H, player: {x, y, r}, playerVel: {x, y}, playerSpeed, rng, free(x, y) -> bool (walking: ink.js isClearAt, so no hole and no shelf, drawn or not), hole(x, y) -> bool (ink.js isHoleAt), solid(x, y) -> bool (drawn shelf),
//         dash: {x, y} unit direction while the player is dashing, else null, threw: angle of a throw this step, else null,
//         fireRate (books thrown a second: fire rate x books per throw; default UNWRITTEN.fireRate), hpFrac (the boss's hp / max), path(x0, y0, x1, y1) -> {x, y} unit }
// Only W, H, player and rng are required.
//
// EVENTS  {type:'state', from, to} · {type:'warn', what, time, x, y} · {type:'hit', by, damage, x, y} (damage = normal hits on the player)
//   {type:'pages', by, list:[{x, y, vx, vy, ch?, r?}]} (spawn as enemy pages) · {type:'erase', shape} (hand to ink.erase)
//   {type:'spawn', list} (add these monsters) · {type:'word', word, x, y} (it happened) · {type:'broken', word} · {type:'thud', x, y, r}
//   {type:'phase', phase}
//
// The game must: call struck(m, env) every time a book (or anything) hits a typo or a boss letter, and add the events it returns;
// never take HP off a boss letter (struck() decides when it is gone); call split(blot) when a big blot dies and add what it returns; multiply the boss's damage taken by m.dmgMult; give letters no contact
// damage; remove every monster with dead = true.
import { clamp } from './util.js';
import { CLOCK, grandfatherSpot, sweepOf, inSweep, safeSpot, swingLen } from './clockwork-enemies.js';

/** Every number in one block. Distances in px, times in s, speeds in px/s. */
export const UNWRITTEN = {
  def: {   // suggested DEF rows for main.js
    typo: { r: 13, hp: 3, speed: 46, score: 30 }, pen: { r: 15, hp: 8, speed: 80, score: 200 }, blot: { r: 24, hp: 9, speed: 48, score: 220 },
    blotling: { r: 11, hp: 3, speed: 82, score: 60 }, draft: { r: 13, hp: 10, speed: 0, score: 240 }, letter: { r: 12, hp: 99, speed: 0, score: 10 },
    ghostwriter: { r: 50, hp: 1, speed: 0, score: 2800 },
  },
  playerSpeed: 210,
  fireRate: 4,   // books a second of a plain build (src/upgrades.js)
  typo: {
    count: [3, 6], first: 1.2, again: [1.3, 2.2], gather: 0.8, gatherSpeed: 190, snapSpeed: 500, spacing: 22, warn: 0.8, scatter: 0.9,
    lunge: 360, lungeTime: 0.45, mark: 46, ring: 16, ringGap: 110, ringNear: 100, side: 1.5, ringSpeed: 120, words: ['BITE', 'BLOT', 'BANG'],
  },
  pen: { walk: [1, 1.9], range: 190, warn: 0.95, strike: 0.3, stuck: 1.7, w: 12, lanes: 2, retry: 0.12 },   // lanes: wall-to-wall warnings in the room at once; the next pen waits its turn
  blot: { split: 3, scatter: 52, out: [3, 4], hide: [1.2, 2.1], rise: 0.5, pool: 30, seek: 110 },
  draft: { windup: 0.45, delay: 1, off: 22, warn: 0.75, throwEvery: 1.65, throwFrom: 80, pageSpeed: 100, jitter: 0.2, dashTime: 0.17 },
  ghost: {
    wake: 1.2, idle: [1.1, 0.9, 0.7], write: 0.45, hold: 0.35, open: 3, tired: 2.5, tiredEvery: 4,
    // hits needed to break a word, as a share of the books thrown while it is written (env.fireRate), drawn per word from [lo, hi] by phase
    breakShare: [[0.5, 1.1], [0.45, 1.05], [0.45, 1.05]], minNeed: 2,
    dmgMult: 0.35, openMult: 1.5, phaseAt: [0.66, 0.33], words: ['RAIN', 'WALL', 'SPIN'],
    rainWarn: 1.1, rainCount: [5, 7, 9], rainR: 32, rainSpread: 120,
    wallWarn: 0.9, wallSpeed: 115, wallSpacing: 24, wallGap: 110, wallLead: 190,
    spinWarn: 1, spinArms: 3, spinEvery: 0.16, spinTime: 2.6, spinTurn: 1.5, spinSpeed: 120, spinHalf: 0.6,
    lineWarn: 1, lineW: 15, strike: 0.45, circleR: 75, circleWarn: 1.1, erase: 1.2, rewrite: 1.8, walkShare: 0.6,
    // every attack must leave a way out on foot: seen after react (0.4 s) + 0.07 s to get up to speed, at the slowest librarian's pace
    react: 0.47, slow: 0.95, grid: 15, body: [-99, -153, 86, 132],   // the drawing round him at r 50, arms raised or idle: left, top, right, bottom
    borrow: 2.6, blow: 0.7, riseR: 60, swingFrom: 0.55, swingTo: 0.85, letterGap: 34, wordDrop: 95,
  },
};

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const free = (env, x, y) => (env.free ? env.free(x, y) : true);
const speedOf = (env) => env.playerSpeed || UNWRITTEN.playerSpeed;
const hit = (ev, env, by, x, y) => { if (!env.dash) ev.push({ type: 'hit', by, damage: 1, x, y }); };
const inRoom = (env, x, y, r) => x >= r && y >= r && x <= env.W - r && y <= env.H - r;

function base(type, x, y, state, dur = 0) {
  return { type, x, y, r: UNWRITTEN.def[type]?.r ?? 10, state, t: 0, dur, k: 0, under: false, flies: false, facing: 0, dead: false };
}
function enter(m, state, ev, dur = 0) {
  ev.push({ type: 'state', from: m.state, to: state });
  m.state = state; m.t = 0; m.k = 0; m.dur = dur;
}
/** Walk toward (tx, ty), sliding along whatever isn't free. Returns true when it got nowhere. */
function walk(m, tx, ty, speed, dt, env) {
  const d = Math.hypot(tx - m.x, ty - m.y);
  if (d < 1) return true;
  const dir = env.path?.(m.x, m.y, tx, ty), ux = dir ? dir.x : (tx - m.x) / d, uy = dir ? dir.y : (ty - m.y) / d, v = Math.min(speed * dt, d);
  const nx = clamp(m.x + ux * v, m.r, env.W - m.r), ny = clamp(m.y + uy * v, m.r, env.H - m.r);
  m.facing = Math.atan2(uy, ux);
  if (free(env, nx, ny)) { m.x = nx; m.y = ny; } else if (free(env, nx, m.y)) m.x = nx; else if (free(env, m.x, ny)) m.y = ny; else return true;
  return false;
}
/** Straight toward a point, over anything. */
function glide(m, tx, ty, speed, dt) {
  const d = Math.hypot(tx - m.x, ty - m.y), v = Math.min(speed * dt, d);
  if (d > 1e-6) { m.x += ((tx - m.x) / d) * v; m.y += ((ty - m.y) / d) * v; }
}
/** Distance from a point to the segment of a line. */
export function lineDist(l, x, y) {
  const dx = l.x1 - l.x0, dy = l.y1 - l.y0, u = clamp(((x - l.x0) * dx + (y - l.y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(x - l.x0 - dx * u, y - l.y0 - dy * u);
}
/** The line through (x, y) at angle a, from wall to wall. */
export function roomLine(env, x, y, a, w) {
  const ux = Math.cos(a), uy = Math.sin(a);
  const reach = (sx, sy) => Math.min(sx > 1e-6 ? (env.W - x) / sx : sx < -1e-6 ? x / -sx : 1e9, sy > 1e-6 ? (env.H - y) / sy : sy < -1e-6 ? y / -sy : 1e9);
  const f = reach(ux, uy), b = reach(-ux, -uy);
  return { x0: x - ux * b, y0: y - uy * b, x1: x + ux * f, y1: y + uy * f, w };
}

/**
 * The nearest spot the player can walk to in a straight line, within `reach` px, where `danger(x, y, r)` is false. null if there is none.
 * Attacks only start when there is one.
 */
export function findSafe(danger, player, env, reach) {
  const r = player.r + 3;
  if (!danger(player.x, player.y, r)) return { x: player.x, y: player.y };
  for (let d = 8; d <= reach; d += 8) for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2, x = player.x + Math.cos(a) * d, y = player.y + Math.sin(a) * d;
    if (!inRoom(env, x, y, player.r) || danger(x, y, r)) continue;
    let ok = true;
    for (let u = 8; u <= d && ok; u += 8) ok = free(env, player.x + Math.cos(a) * u, player.y + Math.sin(a) * u);
    if (ok) return { x, y };
  }
  return null;
}

/** Is (x, y) under the boss's drawing? No safe spot is. (Warnings are drawn over him and the player is always visible.) */
export function underBoss(m, x, y) {
  const [l, t, r, b] = UNWRITTEN.ghost.body;
  return x - m.x >= l && x - m.x <= r && y - m.y >= t && y - m.y <= b;
}

/** Will someone standing at (x, y) from time t on be missed by every page in `shots`, for good? */
function pagesMiss(shots, x, y, t, R) {
  return shots.every((q) => {
    const from = Math.max(t, q.t0), ax = q.x + q.vx * (from - q.t0) - x, ay = q.y + q.vy * (from - q.t0) - y, vv = q.vx * q.vx + q.vy * q.vy || 1;
    const u = Math.max(0, -(ax * q.vx + ay * q.vy) / vv);
    return Math.hypot(ax + q.vx * u, ay + q.vy * u) >= R;
  });
}

/**
 * The way out of a boss attack on foot, or null if there is none. Times are seconds from now.
 *   zones [{hit(x, y), at}]: you must not be in the area at time `at` (nor end in it).
 *   shots [{x, y, vx, vy, t0}]: a page at (x, y) at time t0, flying from then on.
 * The player stands for `react`, then walks at the slowest speed over floor that is free. Returns {path: [{x, y}], time}: the end is safe for good,
 * and is not under the boss.
 */
export function wayOut(m, env, zones, shots) {
  const G = UNWRITTEN.ghost, p = env.player, C = G.grid, speed = speedOf(env) * G.slow, R = p.r + 13;
  const hitBy = (x, y, t) => shots.some((q) => t >= q.t0 && Math.hypot(x - q.x - q.vx * (t - q.t0), y - q.y - q.vy * (t - q.t0)) < R);
  const staysSafe = (x, y, t) => pagesMiss(shots, x, y, t, R);
  for (let t = 0; t <= G.react; t += 0.05) if (hitBy(p.x, p.y, t)) return null;
  const open = (x, y) => inRoom(env, x, y, 9) && free(env, x - 8, y - 8) && free(env, x + 8, y - 8) && free(env, x - 8, y + 8) && free(env, x + 8, y + 8);
  const start = { x: p.x, y: p.y, d: 0, prev: null }, heap = [start], best = new Map();
  const push = (n) => { let i = heap.push(n) - 1; while (i > 0) { const j = (i - 1) >> 1; if (heap[j].d <= n.d) break; heap[i] = heap[j]; i = j; } heap[i] = n; };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].d < heap[c].d) c++; if (heap[c].d >= last.d) break; heap[i] = heap[c]; i = c; }
      heap[i] = last;
    }
    return top;
  };
  const limit = Math.max(env.W, env.H) * 0.8;
  while (heap.length) {
    const n = pop(), t = G.react + n.d / speed;
    if (zones.every((z) => !z.hit(n.x, n.y) && (t <= z.at - 0.05 || !z.hit(p.x, p.y))) && !underBoss(m, n.x, n.y) && staysSafe(n.x, n.y, t)) {
      const path = [];
      for (let q = n; q; q = q.prev) path.unshift({ x: q.x, y: q.y });
      return { path, time: t };
    }
    if (n.d > limit) continue;
    const gx = Math.round(n.x / C), gy = Math.round(n.y / C);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = (gx + dx) * C, y = (gy + dy) * C, d = n.d + Math.hypot(x - n.x, y - n.y), key = (gy + dy) * 4096 + gx + dx;
      if (d - n.d < 0.5 || (best.get(key) ?? Infinity) <= d || !open(x, y)) continue;
      if (dx && dy && !(open(x, n.y) && open(n.x, y))) continue;
      const at = G.react + d / speed, mx = (x + n.x) / 2, my = (y + n.y) / 2;   // pages are checked on time and 0.1 s late
      if (hitBy(x, y, at) || hitBy(mx, my, (t + at) / 2) || hitBy(x, y, at + 0.1) || hitBy(mx, my, (t + at) / 2 + 0.1) || zones.some((z) => at >= z.at - 0.03 && z.hit(x, y))) continue;
      best.set(key, d); push({ x, y, d, prev: n });
    }
  }
  return null;
}

// ---- Typos -----------------------------------------------------------------------------------------------------------------

/** The word as `n` letters have it: too few drop letters, too many double them (they are typos). */
export function spell(word, n) {
  if (n <= word.length) return (word.slice(0, n - 1) + word.at(-1)).split('');
  const out = word.split('');
  for (let i = 1; out.length < n; i += 2) out.splice(i, 0, out[i]);
  return out;
}

/** A crew of loose letters (3..6). Returns the letters: each is a monster; they share `group`. */
export function newTypos(x, y, rng, count) {
  const T = UNWRITTEN.typo, n = count ?? rng.int(...T.count);
  const group = { letters: [], x, y, kind: null, reach: 0, state: 'loose', t: 0, dur: T.first, k: 0, word: null, next: rng.int(0, 2), line: null, mark: null, bit: false };
  const word = spell(T.words[group.next], n);
  group.word = word.join('');
  for (let i = 0; i < n; i++) {
    const a = rng.float(0, Math.PI * 2);
    group.letters.push({ ...base('typo', x + Math.cos(a) * 40, y + Math.sin(a) * 40, 'loose'), flies: true, gone: false, ch: word[i], group, vx: Math.cos(a + 1.3), vy: Math.sin(a + 1.3), slot: null });
  }
  return group.letters.slice();
}

function setGroup(g, state, ev, dur) {
  ev.push({ type: 'state', from: g.state, to: state });
  g.state = state; g.t = 0; g.k = 0; g.dur = dur;
}

/** Where the word forms: a line short of the player, pointing at them (turned if that would leave the room). */
function formLine(g, env) {
  const T = UNWRITTEN.typo, p = env.player, live = g.letters.filter((l) => !l.dead), len = (live.length - 1) * T.spacing;
  const cx = live.reduce((s, l) => s + l.x, 0) / live.length, cy = live.reduce((s, l) => s + l.y, 0) / live.length;
  const from = Math.atan2(cy - p.y, cx - p.x);
  for (let k = 0; k < 16; k++) {
    const a = from + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * (Math.PI / 8), ux = Math.cos(a), uy = Math.sin(a);
    const head = { x: p.x + ux * 100, y: p.y + uy * 100 }, tail = { x: head.x + ux * len, y: head.y + uy * len };
    if (!inRoom(env, head.x, head.y, 12) || !inRoom(env, tail.x, tail.y, 12)) continue;
    // letters are laid out left to right, so the word reads
    const [a0, a1] = head.x <= tail.x ? [head, tail] : [tail, head];
    live.forEach((l, i) => { const u = live.length > 1 ? i / (live.length - 1) : 0; l.slot = { x: a0.x + (a1.x - a0.x) * u, y: a0.y + (a1.y - a0.y) * u }; });
    return { x0: head.x, y0: head.y, x1: p.x - ux * 90, y1: p.y - uy * 90, w: 12 };
  }
  return null;
}

/**
 * BANG's two gaps, fixed when the warning starts so the line drawn is where the gap opens: one a step to the side of where the player stands
 * (standing still is hit), one behind. From close up it stays on them.
 */
function aimGap(g, live, env) {
  const T = UNWRITTEN.typo, p = env.player, m = live[live.length >> 1], c = m.slot || m;
  const half = Math.asin(Math.min(0.95, T.ringGap / 2 / Math.max(70, dist(c, p))));
  const mid = Math.atan2(p.y - c.y, p.x - c.x) + (dist(c, p) < T.ringNear ? 0 : (env.rng.chance(0.5) ? 1 : -1) * half * T.side);
  g.gap = { mid, half };
  g.line = { x0: c.x, y0: c.y, x1: c.x + Math.cos(mid) * 220, y1: c.y + Math.sin(mid) * 220, w: 14 };
}

/** Hitting any letter while the word is forming, warned or happening breaks it. */
function breakWord(g, ev) {
  if (g.state !== 'warn' && g.state !== 'active') return;   // while they are still lining up it isn't a word yet
  ev.push({ type: 'broken', word: g.kind });
  g.line = g.mark = null; g.reach = 0;
  g.hurry = true;
  setGroup(g, 'loose', ev, UNWRITTEN.typo.scatter + UNWRITTEN.typo.again[0]);
}

function stepGroup(g, dt, env, ev) {
  const T = UNWRITTEN.typo, p = env.player, live = g.letters.filter((l) => !l.dead);
  for (const l of g.letters) l.gone = l.dead;
  if (!live.length) return;
  g.x = live.reduce((s, l) => s + l.x, 0) / live.length; g.y = live.reduce((s, l) => s + l.y, 0) / live.length;
  g.t += dt;
  if (g.state === 'loose') {
    if (g.t >= g.dur && live.length >= T.count[0]) {
      g.kind = T.words[g.next % T.words.length];
      const chars = spell(g.kind, live.length);
      live.forEach((l, i) => { l.ch = chars[i]; });
      g.word = g.letters.map((l) => l.ch).join('');
      g.line = formLine(g, env);
      if (g.line) { g.next++; setGroup(g, 'drift', ev, T.gather); } else g.t = 0;
    }
  } else if (g.state === 'drift') {
    if (g.t >= g.dur) {
      g.line = formLine(g, env) || g.line;   // aimed where the player is now, not where they were when it started forming
      setGroup(g, 'warn', ev, T.warn);
      if (g.kind === 'BLOT') { g.mark = { x: p.x, y: p.y, r: T.mark }; g.reach = T.mark; }
      else if (g.kind === 'BANG') aimGap(g, live, env);
      ev.push({ type: 'warn', what: g.kind, time: T.warn, x: live[0].x, y: live[0].y });
    }
  } else if (g.state === 'warn') {
    if (g.t >= g.dur) {
      const c = live[live.length >> 1];
      ev.push({ type: 'word', word: g.kind, x: c.x, y: c.y });
      if (g.kind === 'BITE') { g.bit = false; setGroup(g, 'active', ev, T.lungeTime); }
      else {
        if (g.kind === 'BLOT') ev.push({ type: 'erase', shape: { kind: 'circle', ...g.mark } });
        else {
          const { mid, half } = g.gap, list = [];
          for (let i = 0; i < T.ring; i++) {
            const a = (i / T.ring) * Math.PI * 2, off = Math.abs(Math.atan2(Math.sin(a - mid), Math.cos(a - mid)));
            if (off < half || off > Math.PI - half) continue;
            list.push({ x: c.x, y: c.y, vx: Math.cos(a) * T.ringSpeed, vy: Math.sin(a) * T.ringSpeed });
          }
          ev.push({ type: 'pages', by: 'typo', list });
        }
        g.line = g.mark = null; g.reach = 0;
        g.hurry = true; setGroup(g, 'loose', ev, T.scatter + env.rng.float(...T.again));
      }
    }
  } else if (g.state === 'active') {
    const L = g.line, len = Math.hypot(L.x1 - L.x0, L.y1 - L.y0) || 1, ux = (L.x1 - L.x0) / len, uy = (L.y1 - L.y0) / len;
    for (const l of live) {
      const nx = l.x + ux * T.lunge * dt, ny = l.y + uy * T.lunge * dt;
      if (inRoom(env, nx, ny, l.r) && !env.solid?.(nx, ny)) { l.x = nx; l.y = ny; }
      if (!g.bit && !env.dash && dist(l, p) <= l.r + p.r) { g.bit = true; hit(ev, env, 'BITE', l.x, l.y); }
    }
    if (g.t >= g.dur) { g.line = null; g.hurry = true; setGroup(g, 'loose', ev, T.scatter + env.rng.float(...T.again)); }
  }
  g.k = g.dur ? clamp(g.t / g.dur, 0, 1) : 0;
}

function stepTypo(m, dt, env) {
  const T = UNWRITTEN.typo, g = m.group, sp = UNWRITTEN.def.typo.speed;
  if (m.state !== g.state) { m.state = g.state; }
  m.t = g.t; m.dur = g.dur;
  if ((g.state === 'drift' || g.state === 'warn') && m.slot) glide(m, m.slot.x, m.slot.y, g.state === 'warn' ? T.snapSpeed : T.gatherSpeed, dt);
  else if (g.state === 'loose') {
    const s = g.hurry && g.t < T.scatter ? sp * 2.4 : sp;   // scattering after a word
    let nx = m.x + m.vx * s * dt, ny = m.y + m.vy * s * dt;
    // drifts freely, bounces off walls and drawn shelves so it is always hittable
    const inside = env.solid?.(m.x, m.y);   // caught in a shelf: straight out, no bouncing
    if (nx < m.r || nx > env.W - m.r || (!inside && env.solid?.(nx, m.y))) { m.vx = -m.vx; nx = m.x; }
    if (ny < m.r || ny > env.H - m.r || (!inside && env.solid?.(m.x, ny))) { m.vy = -m.vy; ny = m.y; }
    m.x = clamp(nx, m.r, env.W - m.r); m.y = clamp(ny, m.r, env.H - m.r);
    // a loose pull toward the player, so they don't camp in a corner; a crew too small for a word comes looking, so the room finishes
    const d = dist(m, env.player) || 1, pull = (g.letters.filter((l) => !l.dead).length < T.count[0] ? 1.5 : 0.25) * dt;
    const vx = m.vx + ((env.player.x - m.x) / d) * pull, vy = m.vy + ((env.player.y - m.y) / d) * pull, n = Math.hypot(vx, vy) || 1;
    m.vx = vx / n; m.vy = vy / n;
  }
}

// ---- Red Pen ---------------------------------------------------------------------------------------------------------------

export function newPen(x, y, rng) {
  return { ...base('pen', x, y, 'idle', rng.float(...UNWRITTEN.pen.walk)), line: null, from: null, to: null, width: UNWRITTEN.pen.w, side: rng.chance(0.5) ? 1 : -1 };
}

/** The strike: through where the player stands, wall to wall, starting at the end nearer the pen. */
const penLine = (m, env) => roomLine(env, env.player.x, env.player.y, Math.atan2(env.player.y - m.y, env.player.x - m.x), UNWRITTEN.pen.w);

const LANE = { pen: ['aim', 'strike'], ghostwriter: ['warnStrike', 'strike'] };
/** Wall-to-wall lanes in the room now (env.lanes): a pen's or the Ghostwriter's, warned or struck. */
export const lanesOut = (list) => list.reduce((n, m) => n + (m && !m.dead && LANE[m.type]?.includes(m.state) ? 1 : 0), 0);

function stepPen(m, dt, env, ev) {
  const C = UNWRITTEN.pen, p = env.player;
  if (m.state === 'idle') {
    const a = Math.atan2(m.y - p.y, m.x - p.x) + m.side * 0.5;
    if (walk(m, clamp(p.x + Math.cos(a) * C.range, m.r, env.W - m.r), clamp(p.y + Math.sin(a) * C.range, m.r, env.H - m.r), UNWRITTEN.def.pen.speed, dt, env)) m.side = -m.side;
    if (m.t >= m.dur) {
      if (env.lanes >= C.lanes) { m.t = m.dur - C.retry; return; }
      const line = penLine(m, env);
      if (!findSafe((x, y, r) => lineDist(line, x, y) <= line.w + r, p, env, speedOf(env) * C.warn * 0.6)) { m.t = m.dur - 0.5; return; }
      // it ends on the last free spot of the line, so books can always reach the stuck pen
      for (let u = 1; u >= 0; u -= 0.02) {
        const x = line.x0 + (line.x1 - line.x0) * u, y = line.y0 + (line.y1 - line.y0) * u;
        if (inRoom(env, x, y, m.r) && free(env, x, y)) { line.x1 = x; line.y1 = y; break; }
      }
      m.line = line; m.from = { x: line.x0, y: line.y0 }; m.to = { x: line.x1, y: line.y1 };
      m.facing = Math.atan2(line.y1 - line.y0, line.x1 - line.x0);
      if (env.lanes != null) env.lanes++;
      enter(m, 'aim', ev, C.warn);
      ev.push({ type: 'warn', what: 'pen', time: C.warn, x: m.x, y: m.y });
    }
  } else if (m.state === 'aim') {
    if (m.t >= m.dur) {
      const L = m.line;
      if (lineDist(L, p.x, p.y) <= L.w + p.r) hit(ev, env, 'pen', p.x, p.y);
      ev.push({ type: 'erase', shape: { kind: 'line', ...L } });
      enter(m, 'strike', ev, C.strike);
    }
  } else if (m.state === 'strike') {
    const u = Math.min(1, m.t / m.dur), e = u * u * (3 - 2 * u);
    m.x = m.from.x + (m.to.x - m.from.x) * e; m.y = m.from.y + (m.to.y - m.from.y) * e;
    if (u >= 1) { m.line = null; ev.push({ type: 'thud', x: m.x, y: m.y, r: m.r }); enter(m, 'lifted', ev, C.stuck); }
  } else if (m.state === 'lifted') {
    if (m.t >= m.dur) enter(m, 'idle', ev, env.rng.float(...C.walk));
  }
}

// ---- Blot ------------------------------------------------------------------------------------------------------------------

export function newBlot(x, y) {
  return { ...base('blot', x, y, 'big'), size: 'big', pool: null, to: null };
}

/** A big blot that has been beaten: three small ones, each with its own pool of dark ink. */
export function split(m, env) {
  if (m.type !== 'blot' || m.size !== 'big') return [];
  const B = UNWRITTEN.blot, out = [], turn = env.rng.float(0, Math.PI * 2);
  for (let i = 0; i < B.split; i++) {
    const a = turn + (i / B.split) * Math.PI * 2;
    let x = m.x, y = m.y;
    for (let d = B.scatter; d > 0; d -= 10) {
      const nx = m.x + Math.cos(a) * d, ny = m.y + Math.sin(a) * d;
      if (inRoom(env, nx, ny, UNWRITTEN.def.blotling.r) && free(env, nx, ny)) { x = nx; y = ny; break; }
    }
    out.push({ ...base('blot', x, y, 'small', env.rng.float(...B.out)), r: UNWRITTEN.def.blotling.r, size: 'small', pool: { x, y, r: B.pool } });
  }
  m.to = out.map((o) => ({ x: o.x, y: o.y }));   // for the splitting picture
  return out;
}

function stepBlot(m, dt, env, ev) {
  const B = UNWRITTEN.blot, p = env.player, small = m.size === 'small';
  const sp = small ? UNWRITTEN.def.blotling.speed : UNWRITTEN.def.blot.speed;
  const touch = () => { if (dist(m, p) <= m.r * 0.8 + p.r) hit(ev, env, 'blot', m.x, m.y); };
  if (!small) { walk(m, p.x, p.y, sp, dt, env); touch(); return; }
  if (m.state === 'small') {
    // stays out for its time, then heads home to its pool to hide
    const home = m.t >= m.dur && dist(m, m.pool) <= B.seek * 2;
    const stuck = walk(m, home ? m.pool.x : p.x, home ? m.pool.y : p.y, sp, dt, env);
    touch();
    if (m.t >= m.dur && (dist(m, m.pool) <= m.pool.r || stuck || m.t >= m.dur + 1.5)) {
      if (dist(m, m.pool) > m.pool.r) m.pool = { x: m.x, y: m.y, r: B.pool };   // too far from home: it leaves a new pool
      m.under = true; enter(m, 'hidden', ev, env.rng.float(...B.hide));
    }
  } else if (m.state === 'hidden') {
    glide(m, m.pool.x, m.pool.y, sp, dt);
    if (m.t >= m.dur) { m.under = false; enter(m, 'rise', ev, B.rise); ev.push({ type: 'warn', what: 'blot', time: B.rise, x: m.x, y: m.y }); }
  } else if (m.state === 'rise') {
    if (m.t >= m.dur) enter(m, 'small', ev, env.rng.float(...B.out));
  }
}

// ---- First Draft -----------------------------------------------------------------------------------------------------------

export function newDraft(x, y, rng) {
  const D = UNWRITTEN.draft, a = rng.float(0, Math.PI * 2);
  return { ...base('draft', x, y, 'walk'), copy: 'walk', range: 0, flies: true, ox: Math.cos(a) * D.off, oy: Math.sin(a) * D.off, past: [], now: 0, cool: 0, aim: null, dashes: [], wasDash: false, line: null };
}

function stepDraft(m, dt, env, ev) {
  const D = UNWRITTEN.draft, p = env.player;
  m.now += dt; m.cool -= dt;
  m.past.push({ t: m.now, x: p.x, y: p.y, threw: env.threw != null });
  if (env.dash && !m.wasDash) m.dashes.push({ at: m.now, x0: p.x, y0: p.y, x1: p.x, y1: p.y });
  if (env.dash) { const d = m.dashes.at(-1); d.x1 = p.x; d.y1 = p.y; }
  m.wasDash = !!env.dash;

  // where the player was `delay` ago, a bit off
  const want = m.now - D.delay;
  let s = null, threw = false;
  while (m.past.length && m.past[0].t <= want) { s = m.past.shift(); threw ||= s.threw; }
  const clampX = (x) => clamp(x, m.r, env.W - m.r), clampY = (y) => clamp(y, m.r, env.H - m.r);

  const next = m.dashes[0], start = next ? next.at + D.delay : Infinity;
  if (next && m.state !== 'warn' && m.state !== 'dash' && m.state !== 'throw' && m.now >= start - D.warn) {
    next.due = Math.max(start, m.now + D.warn);   // two dashes back to back: the second still gets its whole warning
    m.copy = 'dash'; m.range = Math.hypot(next.x1 - next.x0, next.y1 - next.y0); m.facing = Math.atan2(next.y1 - next.y0, next.x1 - next.x0);
    m.line = { x0: clampX(next.x0 + m.ox), y0: clampY(next.y0 + m.oy), x1: clampX(next.x1 + m.ox), y1: clampY(next.y1 + m.oy), w: m.r };
    enter(m, 'warn', ev, next.due - m.now);
    ev.push({ type: 'warn', what: 'draft', time: next.due - m.now, x: m.x, y: m.y });
  } else if (m.state === 'warn' && m.now >= next.due) {
    m.line = { x0: clampX(next.x0 + m.ox), y0: clampY(next.y0 + m.oy), x1: clampX(next.x1 + m.ox), y1: clampY(next.y1 + m.oy), w: m.r };
    m.bit = false;
    enter(m, 'dash', ev, D.dashTime);
  }
  if (m.state === 'dash') {
    const u = Math.min(1, m.t / m.dur), L = m.line, x = L.x0 + (L.x1 - L.x0) * u, y = L.y0 + (L.y1 - L.y0) * u;
    if (!m.bit && !env.dash && lineDist({ x0: m.x, y0: m.y, x1: x, y1: y }, p.x, p.y) <= m.r + p.r) { m.bit = true; hit(ev, env, 'draft', x, y); }
    m.x = x; m.y = y;
    if (u >= 1) { m.dashes.shift(); m.line = null; m.copy = 'walk'; m.range = 0; enter(m, 'walk', ev); }
    return;
  }
  if (m.state === 'throw' && m.t >= m.dur) {   // the page leaves at the end of the wind-up, along the line shown at its start
    const a = m.aim;
    ev.push({ type: 'pages', by: 'draft', list: [{ x: m.x + Math.cos(a) * m.r, y: m.y + Math.sin(a) * m.r, vx: Math.cos(a) * D.pageSpeed, vy: Math.sin(a) * D.pageSpeed }] });
    m.aim = null; m.range = 0; m.copy = 'walk'; enter(m, 'walk', ev);
  }
  if (s) {
    // walks to the old spot rather than snapping, and never faster than the player could
    const tx = clampX(s.x + m.ox), ty = clampY(s.y + m.oy);
    if (m.state !== 'warn' && m.state !== 'throw' && dist(m, { x: tx, y: ty }) > 0.5) m.facing = Math.atan2(ty - m.y, tx - m.x);
    glide(m, tx, ty, speedOf(env) * 1.15, dt);
  }
  if (threw && m.cool <= 0 && m.state === 'walk' && dist(m, p) >= D.throwFrom) {   // never a page from point-blank
    m.cool = D.throwEvery;
    m.aim = m.facing = Math.atan2(p.y - m.y, p.x - m.x) + (env.rng.next() * 2 - 1) * D.jitter;
    m.copy = 'throw'; m.range = dist(m, p);
    enter(m, 'throw', ev, D.windup);
    ev.push({ type: 'warn', what: 'draft', time: D.windup, x: m.x, y: m.y });
  }
}

// ---- The Ghostwriter -------------------------------------------------------------------------------------------------------

export const ghostSpot = (W, H) => ({ x: W / 2, y: Math.max(90, H * 0.22) });
/** The room must have no shelf here (or he stands in it and books can't reach him). */
export const ghostKeepOut = (W, H) => ({ x: W / 2, y: ghostSpot(W, H).y + 45, r: 115 });

export function newGhostwriter(env, opts = {}) {
  const G = UNWRITTEN.ghost, at = opts.pivot || ghostSpot(env.W, env.H);
  return { ...base('ghostwriter', at.x, at.y, 'idle', G.wake), phase: 1, turn: 0, unbroken: 0, tired: false, happened: [], word: null, cast: null, shown: 0, hits: 0, need: 0, letters: [],
    dmgMult: G.dmgMult, spots: [], targets: null, target: null, line: null, from: null, to: null, width: 0, row: null, spin: null, range: 90, sweep: null, borrow: null,
    at: { x: at.x, y: at.y + G.wordDrop }, gone: [], queue: [],
    way: null, keep: null, keeps: [], clock: 0, shots: [], held: 0 };
}

function clearLetters(m) {
  for (const l of m.letters) l.dead = true;
  m.letters = [];
}

/** Writes letter `i` of the word: in a row under the boss, where the art draws it. */
function writeLetter(m, i) {
  const x = m.at.x + (i - (m.word.length - 1) / 2) * UNWRITTEN.ghost.letterGap;
  return { ...base('letter', x, m.at.y, 'held'), flies: true, ch: m.word[i], n: i, owner: m, left: Math.ceil(m.need / m.word.length) };
}

function open(m, ev, secs) {
  clearLetters(m);
  m.word = null; m.under = false; m.dmgMult = UNWRITTEN.ghost.openMult;
  enter(m, 'open', ev, secs);
}

/** A hit on a typo or a boss letter. The game calls this; returns events. */
export function struck(m, env) {
  const ev = [];
  if (m.dead) return ev;
  if (m.type === 'typo') breakWord(m.group, ev);
  else if (m.type === 'letter') {
    const boss = m.owner, G = UNWRITTEN.ghost;
    if (--m.left <= 0) {   // this letter is shot away
      m.dead = true; boss.gone[m.n] = true;
      boss.letters = boss.letters.filter((l) => l !== m);
    }
    if (boss.state === 'write' && ++boss.hits >= boss.need) {
      ev.push({ type: 'broken', word: boss.word });
      boss.unbroken = 0; boss.tired = false;
      open(boss, ev, G.open);
    }
  }
  return ev;
}

/** The pages of a wall of letters with its gap at gapAt. */
function wallPages(env, y, dir, gapAt) {
  const G = UNWRITTEN.ghost, list = [];
  for (let x = G.wallSpacing / 2, i = 0; x < env.W; x += G.wallSpacing, i++) {
    if (Math.abs(x - gapAt) < G.wallGap / 2) continue;
    list.push({ x, y, vx: 0, vy: dir * G.wallSpeed, ch: 'WALL'[i % 4], r: 9 });
  }
  return list;
}

/** Volley `n` of the spinning pen: every arm but the ones in the quiet wedge round `safe`. */
function spinPages(m, n, safe, half) {
  const G = UNWRITTEN.ghost, list = [], turn = n * G.spinEvery * G.spinTurn;
  for (let i = 0; i < G.spinArms; i++) {
    const a = turn + (i / G.spinArms) * Math.PI * 2;
    if (Math.abs(Math.atan2(Math.sin(a - safe), Math.cos(a - safe))) < half) continue;
    list.push({ x: m.x + Math.cos(a) * m.r, y: m.y + Math.sin(a) * m.r, vx: Math.cos(a) * G.spinSpeed, vy: Math.sin(a) * G.spinSpeed, ch: 'SPIN'[i % 4], r: 9 });
  }
  return list;
}

const holeAt = (env, x, y) => (env.hole ? env.hole(x, y) : !free(env, x, y) && !env.solid?.(x, y));

/** Points 30 px apart over the floor in and just past a safe spot, on every side. */
function patchRound(env, at) {
  const out = [];
  for (let dx = -30; dx <= 30; dx += 30) for (let dy = -45; dy <= 45; dy += 30) out.push({ x: clamp(at.x + dx, 1, env.W - 1), y: clamp(at.y + dy, 1, env.H - 1) });
  return out;
}

/**
 * Begins an attack if there is a way out of it on foot (wayOut), counting the pages of the attack before that are still in the air.
 * Returns false if not: the caller tries again shortly. The way is left in m.way, and m.keep tells src/ink.js not to take that floor yet.
 */
function startAttack(m, what, env, ev) {
  const G = UNWRITTEN.ghost, p = env.player, rng = env.rng;
  const warn = (time, x = m.x, y = m.y) => ev.push({ type: 'warn', what, time, x, y });
  const flying = m.shots.map((q) => ({ ...q, t0: q.born - m.clock }));
  const circle = (c, pad, at) => ({ hit: (x, y) => Math.hypot(x - c.x, y - c.y) <= c.r + pad, at });
  const out = (zones, shots = []) => wayOut(m, env, zones, shots.length ? flying.concat(shots) : flying);
  // the floor round a safe spot among pages: no hole there now, and src/ink.js keeps it (env.keep) until they are past
  let patch = [], until = 0;
  const solidRound = (w) => { patch = patchRound(env, w.path[w.path.length - 1]); return patch.every((q) => !holeAt(env, q.x, q.y)); };
  let way = null;
  if (what === 'RAIN') {
    const R = G.rainR, spots = [{ x: p.x, y: p.y, r: R }];
    for (let i = 1; i < G.rainCount[m.phase - 1]; i++) {
      const a = rng.float(0, Math.PI * 2), d = rng.float(50, G.rainSpread);
      const q = { x: clamp(p.x + Math.cos(a) * d, R, env.W - R), y: clamp(p.y + Math.sin(a) * d, R, env.H - R), r: R };
      spots.push(q);
    }
    const zones = () => spots.map((q) => circle(q, p.r * 0.5 + 2, G.rainWarn));
    while (!(way = out(zones())) && spots.length > 1) spots.pop();
    if (!way) return false;
    m.spots = m.targets = spots; enter(m, 'alive', ev, G.rainWarn); warn(G.rainWarn, p.x, p.y);
  } else if (what === 'WALL') {
    // a level row from the far side (top or bottom), with a gap the player can walk to
    const down = p.y >= env.H / 2 ? 1 : -1, y0 = clamp(p.y - down * G.wallLead, 12, env.H - 12), half = G.wallGap / 2;
    const spots = [];
    for (let d = 0; d <= 320; d += 20) spots.push(p.x + d, p.x - d);
    const inside = spots.filter((gx) => gx >= half && gx <= env.W - half);
    const far = inside.filter((gx) => Math.abs(gx - p.x) >= half), first = far.length ? [rng.pick(far.slice(0, 4))] : [];
    const gapAt = first.concat(far.slice(0, 4), inside).find((gx) => (way = out([], wallPages(env, y0, down, gx).map((q) => ({ ...q, t0: G.wallWarn })))) && solidRound(way));
    if (gapAt === undefined) return false;
    until = G.wallWarn + Math.abs(way.path[way.path.length - 1].y - y0) / G.wallSpeed + 0.6;
    m.row = { axis: 'x', y: y0, dir: down, gap: G.wallGap, gapAt, speed: G.wallSpeed };
    m.from = { x: 0, y: y0 }; m.to = { x: env.W, y: y0 }; m.width = 9;
    enter(m, 'alive', ev, G.wallWarn); warn(G.wallWarn);
  } else if (what === 'SPIN') {
    // the arms sweep round everything but one quiet wedge, drawn during the warning
    const at = Math.atan2(p.y - m.y, p.x - m.x), half = G.spinHalf;
    const safe = [half + 0.15, -half - 0.15, 0, 1.5, -1.5, 2.3, -2.3].map((d) => at + d).find((a) => {
      const shots = [];
      for (let n = 0; n * G.spinEvery < G.spinTime; n++) for (const q of spinPages(m, n, a, half)) shots.push({ ...q, t0: G.spinWarn + n * G.spinEvery });
      return (way = out([], shots)) && solidRound(way);
    });
    if (safe === undefined) return false;
    until = G.spinWarn + G.spinTime + 0.6;
    m.spin = { safe, half, fired: 0 };
    enter(m, 'alive', ev, G.spinWarn + G.spinTime); warn(G.spinWarn);
  } else if (what === 'line') {
    const line = roomLine(env, p.x, p.y, Math.atan2(p.y - m.y, p.x - m.x), G.lineW);
    if (!(way = out([{ hit: (x, y) => lineDist(line, x, y) <= line.w + p.r + 2, at: G.lineWarn }]))) return false;
    m.line = line; m.from = { x: line.x0, y: line.y0 }; m.to = { x: line.x1, y: line.y1 }; m.width = line.w;
    enter(m, 'warnStrike', ev, G.lineWarn); warn(G.lineWarn);
  } else if (what === 'circle') {
    const target = { x: p.x, y: p.y, r: G.circleR };
    if (!(way = out([circle(target, 2, G.circleWarn)]))) return false;
    m.target = target;
    ev.push({ type: 'erase', shape: { kind: 'circle', ...target } });
    enter(m, 'warnErase', ev, G.circleWarn); warn(G.circleWarn, p.x, p.y);
  } else if (what === 'rise') {
    const mark = { x: p.x, y: p.y, r: G.riseR }, time = G.borrow * G.blow;
    if (!(way = out([circle(mark, p.r * 0.5 + 2, time)]))) return false;
    m.borrow = 'inkmaw'; m.target = mark; m.at = { x: clamp(mark.x + (mark.x < env.W / 2 ? 130 : -130), 80, env.W - 80), y: clamp(mark.y - 60, 80, env.H - 80) };
    enter(m, 'borrow', ev, G.borrow); warn(time, p.x, p.y);
  } else if (what === 'swing') {
    const C = CLOCK.grandfather, pivot = grandfatherSpot(env.W, env.H), g = { x: pivot.x, y: pivot.y, bob: C.bob };
    const len = swingLen(g, p, env), time = G.borrow * G.swingFrom;
    const mark = (s) => ({ x: pivot.x + Math.cos((s.a0 + s.a1) / 2) * len, y: pivot.y + Math.sin((s.a0 + s.a1) / 2) * len, r: s.bob });
    const all = [0, 1, 2].map((i) => sweepOf(g, i, len));
    const ways = all.map((s) => ({ s, way: out([{ hit: (x, y) => inSweep(s, x, y, p.r + 2), at: time }]) })).filter((q) => q.way);
    if (!ways.length) return false;
    const under = ways.filter((q) => inSweep(q.s, p.x, p.y, p.r)), pick = rng.pick(under.length ? under : ways), sw = pick.s;
    way = pick.way; sw.from = sw.a0; sw.to = sw.a1;
    m.borrow = 'clock'; m.sweep = sw; m.bobA = sw.from; m.bit = false; m.at = { x: pivot.x, y: pivot.y }; m.target = mark(sw);
    enter(m, 'borrow', ev, G.borrow); warn(time, pivot.x, pivot.y);
  }
  m.cast = what; m.way = way.path;
  m.keeps.push({ points: way.path, left: way.time + 0.3 });
  if (until) m.keeps.push({ points: patch, left: until });
  m.keep = m.keeps.flatMap((k) => k.points);
  return true;
}

/** What comes next: a word to write, or (between words) a line, a circle and from phase 2 a borrowed attack. */
function nextAttack(m, env, ev) {
  const G = UNWRITTEN.ghost;
  if (!m.queue.length) {
    m.queue = m.phase === 1 ? ['write', 'line', 'write', 'circle'] : ['write', 'rise', 'line', 'write', 'swing', 'circle'];
  }
  const what = m.queue.shift();
  if (what === 'write' || what.startsWith('write:')) {
    // a word that has not happened yet comes first, so a fight shows all three
    if (m.happened.length >= G.words.length) m.happened = [];
    const order = G.words.map((_, i) => G.words[(m.turn + i) % G.words.length]);
    m.word = what.slice(6) || order.find((w) => !m.happened.includes(w)) || order[0];
    m.turn++; m.shown = 0; m.hits = 0; m.under = true; m.gone = []; m.at = { x: clamp(m.x, 90, env.W - 90), y: m.y + G.wordDrop };
    const dur = m.word.length * G.write + G.hold;
    m.need = Math.max(G.minNeed, Math.round((env.fireRate || UNWRITTEN.fireRate) * dur * env.rng.float(...G.breakShare[m.phase - 1])));
    enter(m, 'write', ev, dur);
  } else if (!startAttack(m, what, env, ev)) {
    // no way out right now: try again shortly
    m.queue.unshift(what);
    if ((m.held += 0.2) > 3) { m.queue.shift(); m.held = 0; }
    m.t = m.dur - 0.2;
    return;
  }
  m.held = 0;
}

function done(m, env, ev) {
  const tired = m.tired;
  m.spots = []; m.targets = m.target = m.line = m.from = m.to = m.row = m.spin = m.sweep = m.borrow = null; m.cast = null;
  m.at = { x: m.x, y: m.y + UNWRITTEN.ghost.wordDrop }; m.dmgMult = UNWRITTEN.ghost.dmgMult;
  if (tired) { m.tired = false; m.unbroken = 0; open(m, ev, UNWRITTEN.ghost.tired); return; }
  enter(m, 'idle', ev, UNWRITTEN.ghost.idle[m.phase - 1]);
}

function stepGhost(m, dt, env, ev) {
  const G = UNWRITTEN.ghost, p = env.player;
  m.clock += dt;
  m.shots = m.shots.filter((q) => { const x = q.x + q.vx * (m.clock - q.born), y = q.y + q.vy * (m.clock - q.born); return x > -20 && y > -20 && x < env.W + 20 && y < env.H + 20; });
  if (m.keeps.length) {
    for (const k of m.keeps) k.left -= dt;
    m.keeps = m.keeps.filter((k) => k.left > 0);
    m.keep = m.keeps.length ? m.keeps.flatMap((k) => k.points) : null;
  }
  const fire = (by, list) => { for (const q of list) m.shots.push({ x: q.x, y: q.y, vx: q.vx, vy: q.vy, born: m.clock }); ev.push({ type: 'pages', by, list }); };
  const frac = env.hpFrac ?? 1, want = frac <= G.phaseAt[1] ? 3 : frac <= G.phaseAt[0] ? 2 : 1;
  if (want > m.phase && (m.state === 'idle' || m.state === 'open')) {
    m.phase = want; m.queue = []; m.under = true; m.dmgMult = G.dmgMult; ev.push({ type: 'phase', phase: want });
    enter(m, 'rewrite', ev, G.rewrite); return;
  }
  if (m.state === 'idle') { if (m.t >= m.dur) nextAttack(m, env, ev); }
  else if (m.state === 'open' || m.state === 'erase') { if (m.t >= m.dur) done(m, env, ev); }
  else if (m.state === 'rewrite') { if (m.t >= m.dur) { m.under = false; done(m, env, ev); } }
  else if (m.state === 'write') {
    const spawned = [];
    while (m.shown < m.word.length && m.t >= (m.shown * m.dur) / (m.word.length + 0.4)) { const l = writeLetter(m, m.shown++); m.letters.push(l); spawned.push(l); }
    if (spawned.length) ev.push({ type: 'spawn', list: spawned });
    if (m.t >= m.dur) {
      const word = m.word, late = m.t - m.dur;
      // with no way out yet, the word waits (still breakable); after 4 s it fades
      if (startAttack(m, word, env, ev)) {
        if (++m.unbroken >= G.tiredEvery) m.tired = true;   // the pen tires after this word: every build can win
        m.happened.push(word);
        ev.push({ type: 'word', word, x: m.x, y: m.y });
      } else if (late < 4) return;
      clearLetters(m); m.under = false;
      m.word = null;
      if (m.state === 'write') done(m, env, ev);
    }
  } else if (m.state === 'alive' && m.cast === 'RAIN') {
    if (m.t >= m.dur) {
      let got = false;
      for (const s of m.spots) {
        ev.push({ type: 'thud', x: s.x, y: s.y, r: s.r });
        if (!got && dist(s, p) <= s.r + p.r * 0.5) { got = true; hit(ev, env, 'RAIN', s.x, s.y); }
      }
      done(m, env, ev);
    }
  } else if (m.state === 'alive' && m.cast === 'WALL') {
    if (m.t >= m.dur) {
      const R = m.row;
      fire('WALL', wallPages(env, R.y, R.dir, R.gapAt));
      done(m, env, ev);
    }
  } else if (m.state === 'alive' && m.cast === 'SPIN') {
    const S = m.spin;
    while (m.t >= G.spinWarn + S.fired * G.spinEvery && S.fired * G.spinEvery < G.spinTime) {
      const list = spinPages(m, S.fired, S.safe, S.half);
      S.fired++;
      if (list.length) fire('SPIN', list);
    }
    if (m.t >= m.dur) done(m, env, ev);
  } else if (m.state === 'warnStrike') {
    if (m.t >= m.dur) {
      if (lineDist(m.line, p.x, p.y) <= m.line.w + p.r) hit(ev, env, 'line', p.x, p.y);
      ev.push({ type: 'erase', shape: { kind: 'line', ...m.line } });
      enter(m, 'strike', ev, G.strike);
    }
  } else if (m.state === 'strike') {
    if (m.t >= m.dur) done(m, env, ev);
  } else if (m.state === 'warnErase') {   // the floor itself warns and goes (src/ink.js): no damage
    if (m.t >= m.dur) enter(m, 'erase', ev, G.erase);
  } else if (m.state === 'borrow' && m.borrow === 'inkmaw') {
    const was = m.t - dt, at = G.blow * m.dur;
    if (was < at && m.t >= at) {
      ev.push({ type: 'thud', x: m.target.x, y: m.target.y, r: m.target.r });
      if (dist(m.target, p) <= m.target.r + p.r * 0.5) hit(ev, env, 'rise', m.target.x, m.target.y);
    }
    if (m.t >= m.dur) done(m, env, ev);
  } else if (m.state === 'borrow') {
    const s = m.sweep, u = clamp((m.t / m.dur - G.swingFrom) / (G.swingTo - G.swingFrom), 0, 1), was = m.bobA;
    m.bobA = s.from + (s.to - s.from) * u * u * (3 - 2 * u);   // the bob's screen angle
    for (let i = 0; i <= 4 && u > 0 && u < 1 && !m.bit && !env.dash; i++) {
      const a = was + ((m.bobA - was) * i) / 4;
      if (Math.hypot(p.x - s.x - Math.cos(a) * s.len, p.y - s.y - Math.sin(a) * s.len) <= s.bob + p.r) { m.bit = true; hit(ev, env, 'swing', p.x, p.y); }
    }
    if (m.t >= m.dur) done(m, env, ev);
  }
}

// ---- Stepping --------------------------------------------------------------------------------------------------------------

const STEP = { typo: stepTypo, pen: stepPen, blot: stepBlot, draft: stepDraft, ghostwriter: stepGhost, letter: (m) => { if (m.owner.dead) m.dead = true; } };

/** Advance one monster. A crew of typos is moved on by stepAll(). */
export function step(m, dt, env) {
  const ev = [];
  if (m.dead) return ev;
  if (m.type !== 'typo') m.t += dt;
  STEP[m.type](m, dt, env, ev);
  m.k = m.dur ? clamp(m.t / m.dur, 0, 1) : 0;
  return ev;
}

/** Advance them all: each crew of typos once, then everyone. */
export function stepAll(list, dt, env) {
  const ev = [], crews = new Set();
  for (const m of list) if (m.type === 'typo' && !m.dead) crews.add(m.group);
  for (const g of crews) stepGroup(g, dt, env, ev);
  for (const m of list) for (const e of step(m, dt, env)) ev.push(e);
  return ev;
}
