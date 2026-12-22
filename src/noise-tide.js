// The tide of The Sunken Stacks (book 2), driven by noise: one water level, 0..3, for the whole room. Loud play raises it higher and sooner,
// SHHH! lowers it by one, and it falls by itself at the end of every cycle. Water only slows.
// Pure module (no DOM), own seeded random stream, unit-tested in test/noise-tide.test.js. The old wing 17 tide (src/tide.js) is untouched.
// The fields level, dir, k, noise are what src/art/sunken.js draws; artRoom() is what its makeTide() takes.
//
// STATES (tide.phase)  calm (level 0) · rising (warning, dir 1) · hold (level up, dir 0) · falling (dir -1)
// env = { noise (0..1), shhh (true on the step SHHH! fires), noiseEffect (default true) }
// EVENTS  {type:'rising', to, time} · {type:'level', level} · {type:'falling', to, time} · {type:'fell', from, to} (the water has just dropped)
import { Rng, hashString, clamp } from './util.js';

export const TIDE = {
  warn: 1.5, fall: 1.5, step: 2, hold: 5, grace: 5,      // grace: calm time forced by SHHH!
  soon: 1.5, loudAt: 0.6,                                // calm runs up to (1 + soon) times faster; from loudAt the water goes one level higher
  slow: [1, 0.8, 0.7, 0.6],
  // Strength per chapter of the book (1..5): share of the floor under water at levels 1, 2, 3, the natural peak, and the calm between tides.
  chapters: [
    { share: [0.10, 0.18, 0.28], peak: 1, calm: 10 },
    { share: [0.12, 0.24, 0.35], peak: 1, calm: 9 },
    { share: [0.15, 0.30, 0.43], peak: 2, calm: 9 },
    { share: [0.18, 0.36, 0.50], peak: 2, calm: 8 },
    { share: [0.20, 0.43, 0.58], peak: 2, calm: 7 },
  ],
};
const chapterCfg = (n) => TIDE.chapters[clamp(Math.round(n || 1), 1, TIDE.chapters.length) - 1];
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/**
 * Which level each cell goes under (1, 2, 3; 0 = never). `block` = cells nobody walks on (shelves and deep water).
 * The dry floor is grown outward from a core that joins the middle to every door, and the water takes the cells grown last first,
 * so the dry floor is connected at every level. Doors default to the floor nearest the middle of each wall.
 */
export function tideDepth({ cols, rows, block }, chapter, seed, doors) {
  const n = cols * rows, rng = new Rng(hashString(`noise-tide:${seed}`));
  const around = (i) => { const x = i % cols, y = (i / cols) | 0, out = []; for (const [dx, dy] of N4) { const a = x + dx, b = y + dy; if (a >= 0 && b >= 0 && a < cols && b < rows && !block[b * cols + a]) out.push(b * cols + a); } return out; };
  const nearest = (cx, cy) => { let best = -1, bd = Infinity; for (let i = 0; i < n; i++) { if (block[i]) continue; const d = (i % cols - cx) ** 2 + (((i / cols) | 0) - cy) ** 2; if (d < bd) { bd = d; best = i; } } return best; };
  const start = nearest(cols / 2, rows / 2), depth = new Uint8Array(n);
  if (start < 0) return depth;
  const parent = new Int32Array(n).fill(-1), queue = [start];
  parent[start] = start;
  for (let h = 0; h < queue.length; h++) for (const j of around(queue[h])) if (parent[j] < 0) { parent[j] = queue[h]; queue.push(j); }
  const goals = doors
    ? doors.map(([x, y]) => nearest(x, y))
    : [[0, rows / 2], [cols - 1, rows / 2], [cols / 2, 0], [cols / 2, rows - 1]].map(([x, y]) => nearest(x, y));
  const core = new Set([start]);
  for (let g of goals) while (g >= 0 && parent[g] >= 0 && !core.has(g)) { core.add(g); g = parent[g]; }
  // Low ground: near the walls, shelves and deep water, plus a few soft hollows.
  const hollows = Array.from({ length: 4 }, () => ({ x: rng.float(0, cols), y: rng.float(0, rows), r: rng.float(3, 7) }));
  const low = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const x = i % cols, y = (i / cols) | 0, edge = Math.min(x, y, cols - 1 - x, rows - 1 - y);
    let water = 0;
    for (const [dx, dy] of N4) if (x + dx >= 0 && x + dx < cols && block[(y + dy) * cols + x + dx]) water = 1;
    low[i] = Math.max(0, 1 - edge / 6) + 0.4 * water + hollows.reduce((s, o) => s + Math.max(0, 1 - Math.hypot(x - o.x, y - o.y) / o.r), 0);
  }
  const order = [...core], seen = new Set(order), front = [];
  const reach = (i) => { for (const j of around(i)) if (!seen.has(j)) { seen.add(j); front.push(j); } };
  order.forEach(reach);
  while (front.length) {
    let b = 0;
    for (let i = 1; i < front.length; i++) if (low[front[i]] < low[front[b]]) b = i;
    const i = front[b]; front[b] = front[front.length - 1]; front.pop();
    order.push(i); reach(i);
  }
  const share = chapterCfg(chapter).share;
  for (let level = 3; level >= 1; level--) {
    const wet = Math.min(order.length - core.size, Math.floor(order.length * share[level - 1]));
    for (let k = order.length - wet; k < order.length; k++) depth[order[k]] = level;
  }
  return depth;
}

/**
 * room = { cols, rows, cell, solid (shelves), block (shelves + deep water; default solid) }. opts = { chapter 1..5, seed, doors: [[cx, cy]] }.
 */
export function newNoiseTide(room, { chapter = 1, seed = 1, doors = null } = {}) {
  const { cols, rows, cell, solid } = room, block = room.block || solid, cfg = chapterCfg(chapter);
  return { cols, rows, cell, solid, block, depth: tideDepth({ cols, rows, block }, chapter, seed, doors), cfg,
    phase: 'calm', level: 0, dir: 0, k: 0, noise: 0, t: 0, wait: cfg.calm, ebb: false };
}
/** What makeTide() in src/art/sunken.js takes. */
export const artRoom = (s) => ({ w: s.cols * s.cell, h: s.rows * s.cell, cell: s.cell, cols: s.cols, rows: s.rows, depth: s.depth, solid: s.solid });

function set(s, phase, wait = 0) { s.phase = phase; s.t = 0; s.k = 0; s.wait = wait; s.dir = phase === 'rising' ? 1 : phase === 'falling' ? -1 : 0; }
function drop(s, ev) { const from = s.level; s.level--; ev.push({ type: 'fell', from, to: s.level }); }
const settle = (s) => (s.level ? set(s, 'hold', TIDE.step) : ((s.ebb = false), set(s, 'calm', s.cfg.calm)));

export function stepTide(s, dt, env = {}) {
  const ev = [];
  s.noise = env.noiseEffect === false ? 0 : env.noise || 0;
  const target = Math.min(3, s.cfg.peak + (s.noise >= TIDE.loudAt ? 1 : 0));
  if (env.shhh) {
    if (s.level > 0) { drop(s, ev); s.ebb = true; if (s.level) set(s, 'hold', TIDE.step); else { s.ebb = false; set(s, 'calm', Math.max(TIDE.grace, s.cfg.calm)); } return ev; }
    if (s.phase === 'rising') { set(s, 'calm', Math.max(TIDE.grace, s.cfg.calm)); return ev; }   // cancels a rise still being warned
  }
  s.t += s.phase === 'calm' ? dt * (1 + TIDE.soon * clamp(s.noise, 0, 1)) : dt;
  if (s.phase === 'calm') {
    if (s.t >= s.wait) { set(s, 'rising', TIDE.warn); ev.push({ type: 'rising', to: 1, time: TIDE.warn }); }
  } else if (s.phase === 'rising') {
    if (s.t >= s.wait) { s.level++; ev.push({ type: 'level', level: s.level }); set(s, 'hold', s.level >= target ? TIDE.hold : TIDE.step); }
  } else if (s.phase === 'hold') {
    if (s.t >= s.wait) {
      if (!s.ebb && s.level < target) { set(s, 'rising', TIDE.warn); ev.push({ type: 'rising', to: s.level + 1, time: TIDE.warn }); }
      else { s.ebb = true; set(s, 'falling', TIDE.fall); ev.push({ type: 'falling', to: s.level - 1, time: TIDE.fall }); }
    }
  } else if (s.t >= s.wait) { drop(s, ev); settle(s); }
  s.k = s.dir ? clamp(s.t / s.wait, 0, 1) : 0;
  return ev;
}

const depthAt = (s, x, y) => { const cx = Math.floor(x / s.cell), cy = Math.floor(y / s.cell); return cx >= 0 && cy >= 0 && cx < s.cols && cy < s.rows ? s.depth[cy * s.cols + cx] : 0; };
export const wetAt = (s, x, y, level = s.level) => { const d = depthAt(s, x, y); return d > 0 && d <= level; };
/** Speed multiplier for standing at (x, y) now. */
export const tideSlow = (s, x, y) => (wetAt(s, x, y) ? TIDE.slow[s.level] : 1);
/** The slow to plan an escape with: counts a rise that is already being warned. */
export function worstSlow(s, x, y) { const L = Math.min(3, s.level + (s.dir > 0 ? 1 : 0)); return wetAt(s, x, y, L) ? TIDE.slow[L] : 1; }
