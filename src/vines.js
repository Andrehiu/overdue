// Vines (book 5, The Overgrown Conservatory): they grow from walls and shelves and close paths; anything you throw cuts them.
// Pure rules (no DOM), own seeded random stream, unit-tested in test/vines.test.js and test/vines-sealed.mjs. The game owns drawing, sound and collision.
//
// CELL STATES (VINE_STATES), each with progress k 0..1:
//   sprout -> thin -> thick -> budding ("about to block", >= 1 s warning) -> blocking (only this one stops walking)
//   resting = cut; comes back as a sprout when k reaches 1 (later if something is standing there)
//
// room = { cols, rows, cell, solid (shelves only: vines root on these and on the outer walls), walk? (all cells walkers can't enter; default solid) }
// env  = { player: {x, y, r}, enemies: [{x, y, r}], pickups: [{x, y}], doors: [{x, y}], keepClear: [{x, y, r}], noise: 0..1,
//          noiseEffect (false = growth stays at the quiet rate), tiers: [murmur, rowdy, riot], noises: [{x, y, loud}] (this step; used by `steer`),
//          thick: 0..2 (the boss's later lives: extra cuts for blocking vines) }     (all optional)
//
// Guarantee: a cell only turns blocking if every cell walkers could reach before is still reachable after it (measured with the same
// 2-cells-wide rule the flow field uses), so vines can force a detour but can never seal anything off, whether or not you cut them.
import { Rng, clamp } from './util.js';

/** Every number in one block. Distances in px, times in s. */
export const VINES = {
  time: { sprout: 2, thin: 2.5, thick: 3, budding: 1.2 },   // s in each state at the quiet rate; budding is never sped up
  tierRate: [1, 1.5, 2.2, 3],     // growth speed per noise tier (quiet, murmur, rowdy, riot)
  maxRate: 3,
  tiers: [0.3, 0.6, 0.88],
  cover: [0.14, 0.2, 0.3, 0.38],        // by noise tier: at most this share of the floor has a vine of any state (resting ones count)
  maxBlocked: [0.06, 0.1, 0.17, 0.22],  // and at most this share is blocking: loud play has to LOOK different
  spawnEvery: 1.4,               // s between new strands (at the quiet rate)
  snare: null,                   // {every, warn}: now and then a strand closes on the very cell you stand in (see `shut`)
  openShare: 1 / 3,              // this share of strands comes up in the open middle of the floor, not beside a wall or shelf
  strand: 5, wallStrand: 9,      // cells per strand (the longer one for hedge walls)
  straight: 2.5, wallStraight: 14, turn: 1,
  steer: 6,                      // how hard noise pulls growth (night garden)
  lureLife: 6,                   // s a loud place keeps pulling
  safe: 100,                     // never grows or blocks this close to the player (px from the cell's edge)
  clear: 12,                     // gap kept around enemies and pickups
  doorClear: 90,
  rest: 6,                       // s a cut cell stays away
  retry: 2,                      // s before a refused bloom tries again
  hits: { sprout: 1, thin: 1, thick: 2, budding: 2, blocking: 3 },
  thickHits: [0, 1, 1],          // extra cuts for blocking vines, by env.thick
};

export const VINE_STATES = ['none', 'sprout', 'thin', 'thick', 'budding', 'blocking', 'resting'];
const NONE = 0, SPROUT = 1, THICK = 3, BUDDING = 4, BLOCKING = 5, RESTING = 6;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const noiseTier = (noise, on = true, edges = VINES.tiers) => (on ? edges.filter((t) => (noise || 0) >= t).length : 0);
export const growthRate = (tier, cfg = VINES) => Math.min(cfg.maxRate, cfg.tierRate[tier] ?? cfg.tierRate[cfg.tierRate.length - 1]);

/** A setting that is one number, or one per noise tier. */
export const byTier = (x, tier) => (Array.isArray(x) ? x[Math.min(tier, x.length - 1)] : x);

/**
 * A new, bare room. opts: { walls (hedge maze: long straight strands), steer (night garden: grows towards noise),
 * vines (false = the book without vines), cfg (overrides VINES) }.
 */
export function newVines(seed, room, opts = {}) {
  const { cols, rows, cell } = room, n = cols * rows, walk = room.walk || room.solid;
  const v = {
    cfg: { ...VINES, ...opts.cfg }, rng: new Rng(seed), cols, rows, cell, walk, solid: room.solid,
    on: opts.vines !== false, walls: !!opts.walls, steer: !!opts.steer,
    state: new Uint8Array(n), t: new Float32Array(n), k: new Float32Array(n), hits: new Uint8Array(n),
    dir: new Int8Array(n), len: new Uint8Array(n), child: new Uint8Array(n), wait: new Float32Array(n),
    list: [],                     // indices with a vine (any state)
    blocked: Uint8Array.from(walk),   // walk | blocking vines: hand this to the flow field
    version: 0, spawnT: 0, snare: null, snareT: 0, lure: null, extra: 0,
    middle: [], touched: new WeakMap(), touchedKey: new Map(),
    seen: new Int32Array(n), stack: new Int32Array(n), mark: 0, roots: [], free: 0, blocking: 0,
  };
  for (let i = 0; i < n; i++) {
    if (walk[i]) continue;
    v.free++;
    const x = i % cols, y = (i / cols) | 0;
    if (x >= cols * 0.2 && x < cols * 0.8 && y >= rows * 0.2 && y < rows * 0.8) v.middle.push(i);
    if (DIRS.some(([dx, dy]) => { const a = x + dx, b = y + dy; return a < 0 || b < 0 || a >= cols || b >= rows || room.solid[b * cols + a]; })) v.roots.push(i);
  }
  return v;
}

/** The biggest area a wide walker can move about in right now (the cells, as an array): the thing that must never be split. */
function mainArea(v) {
  const first = v.mark + 1;
  let best = [];
  for (let i = 0; i < v.blocked.length; i++) {
    if (v.blocked[i] || v.seen[i] >= first) continue;
    const size = flood(v, i, -1);
    if (size > best.length) best = Array.from(v.stack.subarray(0, size));
  }
  return best;
}

/** Flood from `start` over cells a wide walker can cross; `extra` is treated as blocked too. Fills v.stack, returns the count. */
function flood(v, start, extra) {
  const { cols, rows, blocked, seen, stack } = v, mark = ++v.mark;
  const open = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !blocked[y * cols + x] && y * cols + x !== extra;
  let head = 0, tail = 0;
  stack[tail++] = start; seen[start] = mark;
  while (head < tail) {
    const i = stack[head++], x = i % cols, y = (i / cols) | 0;
    for (let d = 0; d < 4; d++) {
      const dx = DIRS[d][0], dy = DIRS[d][1], a = x + dx, b = y + dy;
      if (!open(a, b)) continue;
      const j = b * cols + a;
      if (seen[j] === mark) continue;
      if (dx ? !((open(x, y - 1) && open(a, y - 1)) || (open(x, y + 1) && open(a, y + 1)))
        : !((open(x - 1, y) && open(x - 1, b)) || (open(x + 1, y) && open(x + 1, b)))) continue;
      seen[j] = mark; stack[tail++] = j;
    }
  }
  return tail;
}

/** Would blocking cell `i` leave every cell of the main walking area still joined up? */
export function canBlock(v, i) {
  if (v.blocked[i]) return false;
  const cells = mainArea(v), from = cells.find((c) => c !== i);
  if (from === undefined) return false;
  flood(v, from, i);
  const mark = v.mark;
  return cells.every((c) => c === i || v.seen[c] === mark);
}

/** Distance from a point to the cell's square. */
function gap(v, i, p) {
  const x0 = (i % v.cols) * v.cell, y0 = ((i / v.cols) | 0) * v.cell;
  return Math.hypot(p.x - clamp(p.x, x0, x0 + v.cell), p.y - clamp(p.y, y0, y0 + v.cell));
}

/** May a vine appear or thicken on cell `i` right now? (never on or near the player, an enemy, a pickup or a door) */
export function mayGrow(v, i, env) {
  const c = v.cfg, p = env.player;
  if (v.walk[i]) return false;
  if (p && gap(v, i, p) < c.safe + (p.r || 0)) return false;
  for (const e of env.enemies || []) if (gap(v, i, e) < (e.r || 0) + c.clear) return false;
  for (const e of env.pickups || []) if (gap(v, i, e) < c.clear) return false;
  for (const e of env.doors || []) if (gap(v, i, e) < c.doorClear) return false;
  for (const e of env.keepClear || []) if (gap(v, i, e) < e.r) return false;
  return true;
}

export const centre = (v, i) => ({ x: ((i % v.cols) + 0.5) * v.cell, y: (((i / v.cols) | 0) + 0.5) * v.cell });
const at = (type, v, i, more) => ({ type, i, ...centre(v, i), ...more });

/** How many hits cell `i` needs from here to be cut. */
export function hitsNeeded(v, i) {
  const c = v.cfg, name = VINE_STATES[v.state[i]];
  if (!c.hits[name]) return 0;
  return c.hits[name] + (v.state[i] === BLOCKING ? c.thickHits[v.extra] || 0 : 0);
}

function sprout(v, i, dir, len) {
  if (v.state[i] === NONE) v.list.push(i);
  v.state[i] = SPROUT; v.t[i] = 0; v.k[i] = 0; v.hits[i] = 0; v.dir[i] = dir; v.len[i] = len; v.child[i] = 0; v.wait[i] = 0;
}

function setBlocked(v, i, on, ev) {
  v.blocked[i] = on ? 1 : v.walk[i];
  v.blocking += on ? 1 : -1;
  v.version++;
  if (!ev.some((e) => e.type === 'paths')) ev.push({ type: 'paths', version: v.version });
}

/** A weighted pick among candidate cells, pulled towards the lure when steering. */
function pickCell(v, cands) {
  if (v.steer && v.lure) {
    for (const c of cands) {
      const p = centre(v, c.i), d = Math.hypot(p.x - v.lure.x, p.y - v.lure.y);
      c.weight *= 1 + v.cfg.steer * Math.max(0, 1 - d / (v.cell * 12)) ** 2;
    }
  }
  return v.rng.weighted(cands);
}

/** Start a new strand on a root (a floor cell beside a wall or shelf), or, `openShare` of the time, in the middle of the floor. */
function newStrand(v, env, ev) {
  const from = v.middle.length && v.rng.chance(v.cfg.openShare) ? v.middle : v.roots;
  if (!from.length) return;
  const cands = [];
  for (let k = 0; k < 12; k++) {
    const i = from[v.rng.int(0, from.length - 1)];
    if (v.state[i] === NONE && mayGrow(v, i, env)) cands.push({ i, weight: 1 });
  }
  if (!cands.length) return;
  const { i } = pickCell(v, cands), x = i % v.cols, y = (i / v.cols) | 0;
  // head away from the wall or shelf it is rooted on
  const out = DIRS.map((d, n) => n).filter((n) => { const a = x - DIRS[n][0], b = y - DIRS[n][1]; return a < 0 || b < 0 || a >= v.cols || b >= v.rows || v.solid[b * v.cols + a]; });
  sprout(v, i, out.length ? out[v.rng.int(0, out.length - 1)] : v.rng.int(0, 3), 1);
  ev.push(at('grew', v, i, { state: 'sprout' }));
}

/** Creep from cell `i` into a neighbour. */
function spread(v, i, env, ev) {
  const c = v.cfg, x = i % v.cols, y = (i / v.cols) | 0, ahead = DIRS[v.dir[i]], cands = [];
  for (let n = 0; n < 4; n++) {
    const [dx, dy] = DIRS[n], a = x + dx, b = y + dy;
    if (a < 0 || b < 0 || a >= v.cols || b >= v.rows || (dx === -ahead[0] && dy === -ahead[1])) continue;
    const j = b * v.cols + a;
    if (v.state[j] === NONE && mayGrow(v, j, env)) cands.push({ i: j, n, weight: n === v.dir[i] ? (v.walls ? c.wallStraight : c.straight) : c.turn });
  }
  if (!cands.length) return false;
  const pick = pickCell(v, cands);
  sprout(v, pick.i, pick.n, v.len[i] + 1);
  ev.push(at('grew', v, pick.i, { state: 'sprout' }));
  return true;
}

/** Advance by dt. Mutates v and returns events: grew, warn (about to block), blocked, regrow, paths (blocking cells changed: rebuild flow fields). */
export function step(v, dt, env = {}) {
  const ev = [];
  if (!v.on) return ev;
  const c = v.cfg, tier = noiseTier(env.noise, env.noiseEffect !== false, env.tiers || c.tiers), rate = growthRate(tier, c);
  v.extra = clamp(env.thick | 0, 0, 2);
  if (v.lure && (v.lure.left -= dt) <= 0) v.lure = null;
  for (const s of env.noises || []) if (!v.lure || (s.loud ?? 1) >= v.lure.loud * (v.lure.left / c.lureLife)) v.lure = { x: s.x, y: s.y, loud: s.loud ?? 1, left: c.lureLife };

  const cap = Math.floor(v.free * byTier(c.cover, tier));
  v.spawnT += dt * rate;
  if (v.spawnT >= c.spawnEvery) { v.spawnT = 0; if (v.list.length < cap) newStrand(v, env, ev); }

  const maxBlock = Math.floor(v.free * byTier(c.maxBlocked, tier)), count = v.list.length;
  if (c.snare && env.player) stepSnare(v, dt, rate, maxBlock, env.player, ev);
  let checks = 2;   // connectivity checks per step, so a full room stays cheap
  for (let n = 0; n < count; n++) {
    const i = v.list[n], s = v.state[i];
    if (s === BLOCKING) continue;
    if (s === RESTING) {
      v.t[i] += dt;
      v.k[i] = Math.min(1, v.t[i] / c.rest);
      if (v.k[i] >= 1) {
        if (mayGrow(v, i, env)) { sprout(v, i, v.dir[i], v.len[i]); ev.push(at('regrow', v, i)); }
        else v.t[i] = c.rest - c.retry;   // something is there: try again shortly
      }
      continue;
    }
    if (v.wait[i] > 0) { v.wait[i] -= dt; continue; }
    const name = VINE_STATES[s], dur = c.time[name];
    v.t[i] += dt * (s === BUDDING ? 1 : rate);
    v.k[i] = Math.min(1, v.t[i] / dur);
    // creep on once it is past a sprout
    if (s > SPROUT && s < BUDDING && !v.child[i] && v.len[i] < (v.walls ? c.wallStrand : c.strand) && v.list.length < cap) {
      if (spread(v, i, env, ev)) v.child[i] = 1;
      else v.wait[i] = 0.5;
    }
    if (v.k[i] < 1) continue;
    if (s < THICK) {
      if (!mayGrow(v, i, env)) { v.wait[i] = 0.5; continue; }
      v.state[i] = s + 1; v.t[i] = 0; v.k[i] = 0;
      ev.push(at('grew', v, i, { state: VINE_STATES[s + 1] }));
    } else if (s === THICK) {
      if (v.blocking >= maxBlock || checks <= 0) continue;
      if (!mayGrow(v, i, env)) { v.wait[i] = c.retry; continue; }
      checks--;
      if (!canBlock(v, i)) { v.wait[i] = c.retry * 2; continue; }
      v.state[i] = BUDDING; v.t[i] = 0; v.k[i] = 0;
      ev.push(at('warn', v, i, { time: c.time.budding }));
    } else {   // budding: everything is checked again at the moment it closes
      if (checks <= 0) continue;
      checks--;
      if (v.blocking >= maxBlock || !mayGrow(v, i, env) || !canBlock(v, i)) { v.state[i] = THICK; v.t[i] = c.time.thick; v.k[i] = 1; v.wait[i] = c.retry; continue; }
      v.state[i] = BLOCKING; v.t[i] = 0; v.k[i] = 1;
      setBlocked(v, i, true, ev);
      ev.push(at('blocked', v, i));
    }
  }
  return ev;
}

/** The snare: aimed at the cell you stand in, warned for `warn` s (never sped up), then 'snare' with `caught` if you stayed. */
function stepSnare(v, dt, rate, maxBlock, p, ev) {
  const c = v.cfg.snare, s = v.snare;
  if (!s) {
    if ((v.snareT += dt * rate) < c.every || v.blocking >= maxBlock) return;
    const x = Math.floor(p.x / v.cell), y = Math.floor(p.y / v.cell), i = y * v.cols + x;
    if (x < 0 || y < 0 || x >= v.cols || y >= v.rows || v.blocked[i] || !canBlock(v, i)) return;   // try again next step
    v.snareT = 0;
    v.snare = { i, t: 0, k: 0, dur: c.warn, max: maxBlock, ...centre(v, i) };
    ev.push(at('snareWarn', v, i, { time: c.warn }));
    return;
  }
  s.t += dt; s.k = Math.min(1, s.t / s.dur);
  if (s.t < s.dur) return;
  v.snare = null;
  ev.push(at('snare', v, s.i, { caught: gap(v, s.i, p) < (p.r || 0) * 0.5, max: s.max }));
}

/** Close cell `i` at once (after a snare): only if it seals nothing off, is under the cap and nothing is standing on it. */
export function shut(v, i, env, max) {
  const ev = [];
  if (v.blocked[i] || v.blocking >= max || !canBlock(v, i)) return ev;
  for (const b of [env.player, ...(env.enemies || []), ...(env.pickups || [])]) if (b && gap(v, i, b) < (b.r || 0)) return ev;
  if (v.state[i] === NONE) v.list.push(i);
  v.state[i] = BLOCKING; v.t[i] = 0; v.k[i] = 1; v.hits[i] = 0;
  setBlocked(v, i, true, ev);
  ev.push(at('blocked', v, i));
  return ev;
}

function remove(v, i, ev, by) {
  if (v.state[i] === BLOCKING) setBlocked(v, i, false, ev);
  const was = VINE_STATES[v.state[i]];
  v.state[i] = RESTING; v.t[i] = 0; v.k[i] = 0; v.hits[i] = 0;
  ev.push(at('cut', v, i, { was, by }));
}

/** Cells with a vine that a disc at (x, y) touches. */
function under(v, x, y, r, out) {
  const { cell, cols, rows } = v;
  for (let cy = Math.max(0, Math.floor((y - r) / cell)); cy <= Math.min(rows - 1, Math.floor((y + r) / cell)); cy++) {
    for (let cx = Math.max(0, Math.floor((x - r) / cell)); cx <= Math.min(cols - 1, Math.floor((x + r) / cell)); cx++) {
      const i = cy * cols + cx, s = v.state[i];
      if (s !== NONE && s !== RESTING && gap(v, i, { x, y }) <= r) out.add(i);
    }
  }
}

/**
 * Something that cuts moved from (x0, y0) to (x1, y1): a thrown book, an orbiting book, a dash. `source` identifies it (the book object,
 * or a string such as 'orbit0' or 'dash'): a cell takes ONE hit each time a source enters it, however many frames it stays.
 * Nothing about the source changes. Returns cut and paths events. Call it before wall collision, so a dash cuts what it runs into.
 */
export function cut(v, source, x0, y0, x1, y1, r = 6) {
  const ev = [];
  if (!v.on) return ev;
  const store = typeof source === 'object' ? v.touched : v.touchedKey;
  const prev = store.get(source), passed = new Set(), len = Math.hypot(x1 - x0, y1 - y0), steps = Math.max(1, Math.ceil(len / (v.cell / 3)));
  for (let k = 0; k <= steps; k++) under(v, x0 + ((x1 - x0) * k) / steps, y0 + ((y1 - y0) * k) / steps, r, passed);
  const now = new Set();
  under(v, x1, y1, r, now);
  if (now.size) store.set(source, now);
  else if (prev) store.delete(source);
  for (const i of passed) {
    if (prev?.has(i)) continue;
    v.hits[i]++;
    if (v.hits[i] >= hitsNeeded(v, i)) remove(v, i, ev, 'book');
    else ev.push(at('nick', v, i, { left: hitsNeeded(v, i) - v.hits[i] }));
  }
  return ev;
}

/** The dash ended (or an orbiting book was lost): its next pass counts afresh. */
export const forget = (v, source) => (typeof source === 'object' ? v.touched : v.touchedKey).delete(source);

/** Flatten every vine a disc touches in one go (the Hedge Hog rolling). */
export function crush(v, x, y, r) {
  const ev = [], hit = new Set();
  under(v, x, y, r, hit);
  for (const i of hit) remove(v, i, ev, 'roll');
  return ev;
}

/** Everything the art needs, one entry per vine cell. `dir` = [dx, dy] it grew in; `left` = hits still needed. */
export function vineCells(v) {
  return v.list.map((i) => ({
    i, cx: i % v.cols, cy: (i / v.cols) | 0, ...centre(v, i), state: VINE_STATES[v.state[i]], k: v.k[i], dir: DIRS[v.dir[i]],
    left: v.state[i] === RESTING ? 0 : hitsNeeded(v, i) - v.hits[i],
  }));
}

/** The blocking cells as px rects, for wall collision (add them to the arena's). */
export function blockedRects(v) {
  return v.list.filter((i) => v.state[i] === BLOCKING).map((i) => ({ x: (i % v.cols) * v.cell, y: ((i / v.cols) | 0) * v.cell, w: v.cell, h: v.cell }));
}

/** Share of the floor that is blocking now. */
export const blockedShare = (v) => (v.free ? v.blocking / v.free : 0);
