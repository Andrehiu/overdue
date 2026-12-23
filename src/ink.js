// The drawn floor (book 7, The Unwritten): the room is blank paper that draws itself around the player, and noise erases it again.
// Pure rules (no DOM), own seeded random stream, unit-tested in test/ink.test.js. The game owns drawing, sound and collision.
//
// CELL STATES (INK_STATES), each with progress k 0..1:
//   blank    not drawn yet: no floor, no shelf. Enemies cross it; books and pages fly over it.
//   drawing  the pencil is on it (k). Floor is walkable already; a shelf is NOT solid yet.
//   inked    real. A shelf now blocks walking, books and pages.
//   fading   the warning (k, >= 0.9 s): still walkable.
//   erased   gone (k = how far through its stay): the player and ordinary enemies can't walk on it; DASH, books and pages cross it.
//
// WALKABLE: drawing, inked and fading. Not walkable: erased, and a drawn (inked or fading) shelf. Blank is paper the player never reaches.
//
// MASKS (cols x rows Uint8Array, kept up to date):
//   solid    drawn shelves: books, pages and line of sight
//   blocked  solid | erased: walking and the flow field (rebuild it on a 'paths' event)
//   inked    1 where the cell is real (inked or fading)
//
// room = { cols, rows, cell, solid (the arena's shelves), walk? (all cells walkers can't enter; default solid) }
// env  = { player: {x, y, r}, vel: {x, y}, dashing, enemies: [{x, y, r, under?, flies?}], pickups: [{x, y}], keep: [{x, y}] (the boss's m.keep: a way out, never taken), doors: [{x, y}], noise: 0..1,
//          noiseEffect (false = erasing stays at its quietest), tiers: [murmur, rowdy, riot] }          (all but player optional)
// Call step() AFTER the player has moved. Events: {type:'paths', version} · {type:'warn', what:'erase', cells, time}
//   {type:'erased', cells} · {type:'redrawn', cells}
//
// Guarantees: the floor under the player is real whenever they aren't dashing; a shelf never draws itself onto the player or an enemy;
// floor never goes under the player, an enemy, a pickup or a door; erasing is checked with the flow field's 2-cells-wide rule
// against ALL shelves (drawn or not), so it never cuts the player off from a door or an enemy.
import { Rng, clamp } from './util.js';

/** Every number in one block. Distances in px, times in s. */
export const INK = {
  reveal: 170,                  // cells this close to the player (or to where they are heading) start drawing
  lead: 0.3,                    // s of walking the pencil looks ahead
  startReveal: 200,             // already drawn when the room opens
  draw: 0.25,                   // s to draw a cell
  redraw: 0.35,                 // s to draw an erased cell back
  foot: 7,                      // the player's footprint (below the 9 px wall radius, so leaning on a gap doesn't fill it)
  shelfClear: 3,                // gap a new shelf keeps from a body
  warn: 1.1,                    // s of warning before floor goes (never under 0.9)
  hold: 1,                      // s a patch waits for whoever stands on it, then it gives up
  tiers: [0.3, 0.6, 0.88],
  // by noise: quiet, murmur, rowdy, riot (eased in between)
  share: [0.03, 0.08, 0.13, 0.18],   // cap on the share of floor gone or going
  every: [1.9, 0.9, 0.6, 0.45],     // s between patches
  size: [4, 6, 8, 9],                // cells per patch
  stay: [3.5, 4.5, 6, 8],            // s a patch stays erased
  hardShare: 0.28,              // cap including what monsters erase
  chunk: 4,                     // cells per patch in a monster's line or circle
  rise: 0.6, fall: 0.3,         // how fast the floor reacts to the noise (per s)
  roughRate: 2,               // The Rough Draft: patches come this much more often and stay this much longer
  safe: 55,                     // a new patch never starts this close to the player
  near: 420,                    // and mostly starts within this of them, where it is seen
  clear: 8,                     // gap kept around enemies and pickups
  doorClear: 90,
  check: 0.5,                   // s between "is everyone still joined up" checks
};

/** The index is what ink.state holds: src/art/unwritten.js reads { step: ink.state, k: ink.k } with the same numbers and names. */
export const INK_STATES = ['blank', 'drawing', 'inked', 'fading', 'erased'];
const BLANK = 0, DRAWING = 1, INKED = 2, FADING = 3, ERASED = 4;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const byNoise = (list, level, edges) => {
  // eased between the tier values: the value of tier i is reached exactly at its edge
  const at = [0, ...edges];
  for (let i = at.length - 1; i >= 0; i--) {
    if (level < at[i]) continue;
    if (i === at.length - 1) return list[i];
    return list[i] + ((list[i + 1] - list[i]) * (level - at[i])) / (at[i + 1] - at[i]);
  }
  return list[0];
};

/**
 * A new room. opts: { ink (false = an ordinary, fully drawn floor that never erases), start: {x, y} (drawn already),
 * rate (how much harder noise erases: chapter 4, The Rough Draft, uses INK.roughRate; the caps don't change), cfg }.
 */
export function newInk(seed, room, opts = {}) {
  const { cols, rows, cell } = room, n = cols * rows, walk = room.walk || room.solid;
  const ink = {
    cfg: { ...INK, ...opts.cfg }, rng: new Rng(seed), cols, rows, cell, walk, shelf: room.solid, on: opts.ink !== false,
    rate: opts.rate || 1, state: new Uint8Array(n), t: new Float32Array(n), k: new Float32Array(n), patch: new Int32Array(n),
    solid: new Uint8Array(n), blocked: new Uint8Array(n), inked: new Uint8Array(n),
    drawing: new Set(), patches: new Map(), nextPatch: 1, gone: 0, floor: 0,
    level: 0, spawnT: 0, checkT: 0, version: 0, dirty: false,
    seen: new Int32Array(n), stack: new Int32Array(n), mask: new Uint8Array(n), mark: 0,
  };
  for (let i = 0; i < n; i++) {
    if (!walk[i]) ink.floor++;
    else if (!ink.shelf[i]) ink.blocked[i] = 1;   // water and the like: never walkable
  }
  if (!ink.on) for (let i = 0; i < n; i++) setState(ink, i, INKED);
  else {
    const s = opts.start || { x: (cols * cell) / 2, y: (rows * cell) / 2 };
    for (const i of within(ink, s.x, s.y, ink.cfg.startReveal)) if (!ink.shelf[i] || gap(ink, i, s) > 14 + ink.cfg.shelfClear) setState(ink, i, INKED);
  }
  ink.dirty = false;
  return ink;
}

function setState(ink, i, s) {
  const was = ink.state[i];
  ink.state[i] = s; ink.t[i] = 0; ink.k[i] = s === INKED ? 1 : 0;
  if (s === DRAWING) ink.drawing.add(i); else if (was === DRAWING) ink.drawing.delete(i);
  ink.inked[i] = s === INKED || s === FADING ? 1 : 0;
  const solid = ink.shelf[i] && ink.inked[i] ? 1 : 0;
  const blocked = solid || s === ERASED || (ink.walk[i] && !ink.shelf[i]) ? 1 : 0;
  if (solid !== ink.solid[i] || blocked !== ink.blocked[i]) ink.dirty = true;
  ink.solid[i] = solid; ink.blocked[i] = blocked;
}

export const cellCentre = (ink, i) => ({ x: ((i % ink.cols) + 0.5) * ink.cell, y: (((i / ink.cols) | 0) + 0.5) * ink.cell });
export const cellAt = (ink, x, y) => clamp(Math.floor(y / ink.cell), 0, ink.rows - 1) * ink.cols + clamp(Math.floor(x / ink.cell), 0, ink.cols - 1);

/** Distance from a point to a cell's square. */
function gap(ink, i, p) {
  const x0 = (i % ink.cols) * ink.cell, y0 = ((i / ink.cols) | 0) * ink.cell;
  return Math.hypot(p.x - clamp(p.x, x0, x0 + ink.cell), p.y - clamp(p.y, y0, y0 + ink.cell));
}

/** Cells whose square is within r of (x, y). */
function within(ink, x, y, r) {
  const out = [], { cell, cols, rows } = ink;
  for (let cy = Math.max(0, Math.floor((y - r) / cell)); cy <= Math.min(rows - 1, Math.floor((y + r) / cell)); cy++) {
    for (let cx = Math.max(0, Math.floor((x - r) / cell)); cx <= Math.min(cols - 1, Math.floor((x + r) / cell)); cx++) {
      const i = cy * cols + cx;
      if (gap(ink, i, { x, y }) <= r) out.push(i);
    }
  }
  return out;
}

const bodies = (env) => [env.player, ...(env.enemies || []).filter((e) => !e.under && !e.flies)];
// a shelf must not land on anything: flyers too (a letter inside one could never be hit) and hidden ones (they come back up)
const onBody = (ink, i, env) => [env.player, ...(env.enemies || [])].some((b) => gap(ink, i, b) < (b.r || 10) + ink.cfg.shelfClear);
/** Is something here that floor must never vanish from under? */
function held(ink, i, env) {
  const c = ink.cfg;
  if (bodies(env).some((b) => gap(ink, i, b) < (b.r || 10))) return true;
  if ((env.pickups || []).some((p) => gap(ink, i, p) < c.clear)) return true;
  if ((env.keep || []).some((q) => gap(ink, i, q) < 12)) return true;   // the way out of a boss attack stays
  return (env.doors || []).some((d) => gap(ink, i, d) < c.doorClear);
}

/** Flood from `start` over cells a wide walker can cross (the flow field's rule). Fills ink.seen with a new mark; returns the count. */
function flood(ink, mask, start) {
  const { cols, rows, seen, stack } = ink, mark = ++ink.mark;
  const open = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !mask[y * cols + x];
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

/** All shelves (drawn or not) plus everything gone or going: the worst the room can be. */
function worstMask(ink) {
  const m = ink.mask;
  for (let i = 0; i < m.length; i++) m[i] = ink.walk[i] || ink.state[i] === FADING || ink.state[i] === ERASED ? 1 : 0;
  return m;
}

function mainArea(ink, mask) {
  const first = ink.mark + 1;
  let best = [];
  for (let i = 0; i < mask.length; i++) {
    if (mask[i] || ink.seen[i] >= first) continue;
    const size = flood(ink, mask, i);
    if (size > best.length) best = Array.from(ink.stack.subarray(0, size));
    if (best.length * 2 > ink.floor) break;
  }
  return best;
}

/** Would losing `cells` leave the rest of the walking area in one piece? */
export function canErase(ink, cells) {
  const mask = worstMask(ink), main = mainArea(ink, mask), take = new Set(cells);
  const from = main.find((c) => !take.has(c));
  if (from === undefined) return false;
  for (const i of cells) mask[i] = 1;
  flood(ink, mask, from);
  const mark = ink.mark;
  return main.every((c) => take.has(c) || ink.seen[c] === mark);
}

function startPatch(ink, cells, stay, ev) {
  const id = ink.nextPatch++;
  for (const i of cells) { setState(ink, i, FADING); ink.patch[i] = id; }
  ink.patches.set(id, { id, cells, state: FADING, t: 0, held: 0, stay });
  ink.gone += cells.length;
  ev.push({ type: 'warn', what: 'erase', cells, time: ink.cfg.warn });
}

/** A patch ends: cancelled while warning, or drawn back after being erased. */
function restore(ink, p, ev, now = false) {
  for (const i of p.cells) { ink.patch[i] = 0; setState(ink, i, p.state === FADING || now ? INKED : DRAWING); }
  ink.gone -= p.cells.length;
  ink.patches.delete(p.id);
  if (p.state === ERASED) ev.push({ type: 'redrawn', cells: p.cells });
}

/** An eraser swipe: a rectangle of drawn floor near the player but not on them (ragged holes leave nooks, which are refused). */
function pickPatch(ink, size, env) {
  const c = ink.cfg, p = env.player;
  const usable = (i) => ink.state[i] === INKED && !ink.walk[i] && !held(ink, i, env) && gap(ink, i, p) >= c.safe;
  for (let attempt = 0; attempt < 24; attempt++) {
    const first = ink.rng.int(0, ink.state.length - 1);
    if (!usable(first) || (attempt < 16 && gap(ink, first, p) > c.near)) continue;
    const w = size >= 9 ? 3 : size >= 6 ? (ink.rng.chance(0.5) ? 3 : 2) : 2, h = size >= 9 ? 3 : size >= 8 ? (w === 3 ? 2 : 4) : size >= 6 ? 5 - w : size >= 4 ? 2 : 1;
    const x0 = first % ink.cols, y0 = (first / ink.cols) | 0, cells = [];
    for (let y = y0; y < Math.min(ink.rows, y0 + h); y++) for (let x = x0; x < Math.min(ink.cols, x0 + w); x++) if (usable(y * ink.cols + x)) cells.push(y * ink.cols + x);
    if (cells.length >= Math.min(size, w * h) - 1 && cells.length >= 2 && canErase(ink, cells)) return cells;
  }
  return null;
}

/**
 * A monster erases a shape: {kind:'circle', x, y, r}, {kind:'ring', x, y, r, w = half width} or {kind:'line', x0, y0, x1, y1, w} (w = half width). Same warning and same safety as noise:
 * it is cut into small patches, and any patch that would seal the room (or has a door) is skipped, so a line leaves bridges.
 */
export function erase(ink, shape, env, stay) {
  const ev = [];
  if (!ink.on) return ev;
  const c = ink.cfg, cells = [];
  for (let i = 0; i < ink.state.length; i++) {
    if (ink.state[i] !== INKED || ink.walk[i] || held(ink, i, env)) continue;
    const q = cellCentre(ink, i);
    let d;
    if (shape.kind === 'circle') d = Math.hypot(q.x - shape.x, q.y - shape.y) - shape.r;
    else if (shape.kind === 'ring') d = Math.abs(Math.hypot(q.x - shape.x, q.y - shape.y) - shape.r) - shape.w;
    else {
      const dx = shape.x1 - shape.x0, dy = shape.y1 - shape.y0;
      const u = clamp(((q.x - shape.x0) * dx + (q.y - shape.y0) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      d = Math.hypot(q.x - shape.x0 - dx * u, q.y - shape.y0 - dy * u) - (shape.w || ink.cell / 2);
    }
    if (d <= 0) cells.push(i);
  }
  const max = Math.floor(ink.floor * c.hardShare), life = stay ?? byNoise(c.stay, ink.level, c.tiers);
  for (let n = 0; n < cells.length; n += c.chunk) {
    const part = cells.slice(n, n + c.chunk);
    if (ink.gone + part.length > max) break;
    if (canErase(ink, part)) startPatch(ink, part, life, ev);
  }
  return ev;
}

/** SHHH!: everything in the circle is drawn, at once (a shelf still never lands on a body). */
export function shush(ink, x, y, r, env) {
  const ev = [];
  if (!ink.on) return ev;
  const hit = new Set();
  for (const i of within(ink, x, y, r)) {
    if (ink.patch[i]) hit.add(ink.patch[i]);
    else if (ink.state[i] !== INKED && (!ink.shelf[i] || !onBody(ink, i, env))) setState(ink, i, INKED);
  }
  for (const id of hit) restore(ink, ink.patches.get(id), ev, true);
  flush(ink, ev);
  return ev;
}

/** If anyone has been left on an island (a dash into a hole, an enemy on an undrawn shelf), draw holes back until everyone is joined up. */
function relink(ink, env, ev) {
  const { cols, rows } = ink;
  const around = (p, mark) => {
    const cx = clamp(Math.floor(p.x / ink.cell), 0, cols - 1), cy = clamp(Math.floor(p.y / ink.cell), 0, rows - 1);
    for (let y = Math.max(0, cy - 1); y <= Math.min(rows - 1, cy + 1); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(cols - 1, cx + 1); x++) if (ink.seen[y * cols + x] === mark) return true;
    return false;
  };
  const targets = [...(env.doors || []), ...bodies(env).slice(1)];
  while (ink.patches.size) {
    const start = cellAt(ink, env.player.x, env.player.y);
    const size = flood(ink, ink.blocked, start), mark = ink.mark;
    // joined up = a fair share of the floor is reachable and so is everyone
    if (size > (ink.floor - ink.gone) / 2 && targets.every((t) => around(t, mark))) return;
    let best = null, d = Infinity;
    for (const p of ink.patches.values()) {
      if (p.state !== ERASED) continue;
      for (const i of p.cells) { const g = gap(ink, i, env.player); if (g < d) { d = g; best = p; } }
    }
    if (!best) return;
    restore(ink, best, ev);
  }
}

function flush(ink, ev) {
  if (!ink.dirty) return;
  ink.dirty = false;
  ev.push({ type: 'paths', version: ++ink.version });
}

/** Advance by dt. Mutates ink and returns events. */
export function step(ink, dt, env) {
  const ev = [];
  if (!ink.on) return ev;
  const c = ink.cfg, p = env.player, r = p.r || 11;
  const target = env.noiseEffect === false ? 0 : clamp(env.noise || 0, 0, 1);
  ink.level += clamp(target - ink.level, -c.fall * dt, c.rise * dt);
  const edges = env.tiers || c.tiers;

  // the floor under the player is real (a dash crosses a hole; where it ends, the hole is drawn back)
  if (!env.dashing) {
    for (const i of within(ink, p.x, p.y, c.foot)) {
      if (ink.state[i] === ERASED) restore(ink, ink.patches.get(ink.patch[i]), ev, true);
      else if (!ink.shelf[i] && ink.state[i] < INKED) setState(ink, i, INKED);
    }
  }
  // the pencil runs ahead
  const ahead = { x: p.x + (env.vel?.x || 0) * c.lead, y: p.y + (env.vel?.y || 0) * c.lead };
  for (const q of [p, ahead]) {
    for (const i of within(ink, q.x, q.y, c.reveal)) if (ink.state[i] === BLANK && (!ink.shelf[i] || !onBody(ink, i, env))) setState(ink, i, DRAWING);
  }
  for (const i of ink.drawing) {
    ink.t[i] += dt;
    ink.k[i] = Math.min(1, ink.t[i] / c.draw);
    if (ink.k[i] < 1) continue;
    if (ink.shelf[i] && onBody(ink, i, env)) { ink.k[i] = 0.95; continue; }   // waits for them to move off
    setState(ink, i, INKED);
  }

  for (const patch of ink.patches.values()) {
    patch.t += dt;
    if (patch.state === FADING) {
      const k = Math.min(1, patch.t / c.warn);
      for (const i of patch.cells) ink.k[i] = k;
      if (k < 1) continue;
      if (patch.cells.some((i) => held(ink, i, env))) {
        if ((patch.held += dt) >= c.hold) restore(ink, patch, ev);
        continue;
      }
      patch.state = ERASED; patch.t = 0;
      for (const i of patch.cells) setState(ink, i, ERASED);
      ev.push({ type: 'erased', cells: patch.cells });
    } else {
      const k = Math.min(1, patch.t / patch.stay);
      for (const i of patch.cells) ink.k[i] = k;
      if (k >= 1) restore(ink, patch, ev);
    }
  }

  ink.spawnT += dt;
  if (ink.spawnT >= byNoise(c.every, ink.level, edges) / ink.rate) {
    ink.spawnT = 0;
    const room = Math.floor(ink.floor * byNoise(c.share, ink.level, edges)) - ink.gone;
    const size = Math.min(room, Math.round(byNoise(c.size, ink.level, edges)));
    const cells = size >= 2 ? pickPatch(ink, size, env) : null;
    if (cells) startPatch(ink, cells, byNoise(c.stay, ink.level, edges) * ink.rate, ev);   // a faster eraser also redraws later
  }

  ink.checkT += dt;
  if (!env.dashing && ink.patches.size && (ink.checkT >= c.check || ev.some((e) => e.type === 'erased'))) { ink.checkT = 0; relink(ink, env, ev); }
  flush(ink, ev);
  return ev;
}

/** Books, pages and line of sight: a drawn shelf (the outer walls are the game's). */
export const isSolidAt = (ink, x, y) => x >= 0 && y >= 0 && x < ink.cols * ink.cell && y < ink.rows * ink.cell && ink.solid[cellAt(ink, x, y)] === 1;
/** Walking: a drawn shelf or a hole. */
export const isBlockedAt = (ink, x, y) => x < 0 || y < 0 || x >= ink.cols * ink.cell || y >= ink.rows * ink.cell || ink.blocked[cellAt(ink, x, y)] === 1;

/** Floor a way out may be planned over: no hole, and no shelf or water even if not drawn yet. */
export const isClearAt = (ink, x, y) => { if (x < 0 || y < 0 || x >= ink.cols * ink.cell || y >= ink.rows * ink.cell) return false; const i = cellAt(ink, x, y); return !ink.walk[i] && ink.state[i] !== ERASED; };

export const isHoleAt = (ink, x, y) => x >= 0 && y >= 0 && x < ink.cols * ink.cell && y < ink.rows * ink.cell && ink.state[cellAt(ink, x, y)] === ERASED;

/** Every cell for the art: state name and progress. */
export const cellState = (ink, i) => INK_STATES[ink.state[i]];

/** Drawn shelf cells and holes as px rects, for collision. `dashing` leaves the holes out. */
export function wallRects(ink, dashing = false) {
  const mask = dashing ? ink.solid : ink.blocked, out = [], { cols, cell } = ink;
  for (let i = 0; i < mask.length; i++) if (mask[i]) out.push({ x: (i % cols) * cell, y: ((i / cols) | 0) * cell, w: cell, h: cell });
  return out;
}

/** Share of the floor gone or going. */
export const goneShare = (ink) => (ink.floor ? ink.gone / ink.floor : 0);
