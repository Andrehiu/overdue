// Act II water enemies (v1.16.0 part B): Ink Eel and Paper Boat. Pure rules (no DOM), unit-tested in test/water-enemies.test.js.
// main.js owns the world (enemies, pages, notices); this module owns the timers and the water geometry.

export const WATER_TYPES = ['eel', 'boat'];
export const isWaterType = (t) => t === 'eel' || t === 'boat';
/** A room without water swaps a water enemy for a dry one of about the same cost, so the budget stays honest. */
export const DRY_SWAP = { eel: 'patron', boat: 'notice' };

// ---- Ink Eel: swims under water, then rise (tell) -> up (spits, can be hit) -> dive (can't be hit) ----
export const EEL = { under: [2.1, 3.2], rise: 0.6, up: 1.0, dive: 0.4, fireAt: 0.3, fanPages: 3, fanSpread: 0.26, pageSpeed: 150 };
export const EEL_PHASES = ['under', 'rise', 'up', 'dive'];

/** Start state (random first dive length so a group doesn't surface in unison). */
export function eelInit(e, rng = Math.random) {
  e.ph = 'under'; e.phT = EEL.under[0] + (EEL.under[1] - EEL.under[0]) * rng() * 0.6; e.fired = false; e.under = true;
}
/** Can a book / orbit / cat / ink hurt it? Only while it is up. */
export const eelHittable = (e) => e.ph === 'up';
/**
 * Advance the surface cycle. Returns { fire: true } on the frame it spits (once per surfacing). Sets `e.under` = untargetable
 * (under, rise and dive). `dt` is game seconds; a very long dt just moves through the phases in order.
 */
export function eelStep(e, dt, rng = Math.random, hunt = false) {
  if (!e.ph) eelInit(e, rng);
  let fire = false;
  e.phT -= dt;
  if (e.ph === 'under' && e.phT <= 0) { e.ph = 'rise'; e.phT = EEL.rise; e.fired = false; }
  else if (e.ph === 'rise' && e.phT <= 0) { e.ph = 'up'; e.upLen = hunt ? HUNT.upLen : EEL.up; e.phT = e.upLen; }
  else if (e.ph === 'up') {
    if (!e.fired && (e.upLen || EEL.up) - e.phT >= EEL.fireAt) { e.fired = true; fire = true; }
    if (e.phT <= 0) { e.ph = 'dive'; e.phT = EEL.dive; }
  } else if (e.ph === 'dive' && e.phT <= 0) {
    const u = hunt ? HUNT.under : EEL.under;
    e.ph = 'under'; e.phT = u[0] + (u[1] - u[0]) * rng();
  }
  e.under = e.ph !== 'up';
  return { fire };
}

// ---- Paper Boat: drifts, drops an Overdue Notice every ~4 s ----
export const BOAT = { first: [1.8, 3.2], every: 4, jitter: 0.25, hp: 2, maxNotices: 3 };
export function boatInit(e, rng = Math.random) { e.dropT = BOAT.first[0] + (BOAT.first[1] - BOAT.first[0]) * rng(); }
/** Returns { drop: true } when a notice should be dropped; the timer restarts at ~4 s (+-25%). */
export function boatStep(e, dt, rng = Math.random) {
  if (e.dropT === undefined) boatInit(e, rng);
  e.dropT -= dt;
  if (e.dropT > 0) return { drop: false };
  e.dropT = BOAT.every * (1 - BOAT.jitter + 2 * BOAT.jitter * rng());
  return { drop: true };
}

// ---- water geometry (grid: Uint8Array water[cy*cols+cx], cell size px) ----
export const inWater = (water, cols, rows, cell, x, y) => {
  const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  return cx >= 0 && cy >= 0 && cx < cols && cy < rows && water[cy * cols + cx] === 1;
};
/** True when a disc of radius r centred at (x,y) has its centre and four edge points all over water. */
export function discInWater(water, cols, rows, cell, x, y, r) {
  return inWater(water, cols, rows, cell, x, y) && inWater(water, cols, rows, cell, x - r, y) && inWater(water, cols, rows, cell, x + r, y)
    && inWater(water, cols, rows, cell, x, y - r) && inWater(water, cols, rows, cell, x, y + r);
}
/**
 * Move (x,y) by (dx,dy) but only into water: tries the full step, then x only, then y only; else stays.
 * Returns { x, y, blocked } (blocked = the full step was refused).
 */
export function moveInWater(water, cols, rows, cell, x, y, dx, dy, r = 0) {
  const ok = (nx, ny) => (r > 0 ? discInWater(water, cols, rows, cell, nx, ny, r) : inWater(water, cols, rows, cell, nx, ny));
  if (ok(x + dx, y + dy)) return { x: x + dx, y: y + dy, blocked: false };
  if (dx && ok(x + dx, y)) return { x: x + dx, y, blocked: true };
  if (dy && ok(x, y + dy)) return { x, y: y + dy, blocked: true };
  return { x, y, blocked: true };
}
/** A random water cell centre at least `minDist` px from (px,py); falls back to the farthest one. null if no water. */
export function waterSpawn(water, cols, rows, cell, px, py, rng = Math.random, minDist = 260, edge = 1, ok = null) {
  const all = [];
  for (let cy = edge; cy < rows - edge; cy++) for (let cx = edge; cx < cols - edge; cx++) if (water[cy * cols + cx] === 1) {
    // keep spawn cells with water on all four sides, so a disc fits
    if (water[cy * cols + cx - 1] === 1 && water[cy * cols + cx + 1] === 1 && water[(cy - 1) * cols + cx] === 1 && water[(cy + 1) * cols + cx] === 1 && (!ok || ok(cx * cell + cell / 2, cy * cell + cell / 2))) all.push([cx, cy]);
  }
  if (!all.length) return null;
  const pt = ([cx, cy]) => ({ x: cx * cell + cell / 2, y: cy * cell + cell / 2 });
  const far = all.filter((c) => Math.hypot(pt(c).x - px, pt(c).y - py) >= minDist);
  if (far.length) return pt(far[Math.floor(rng() * far.length)]);
  let best = all[0], bd = -1;
  for (const c of all) { const d = Math.hypot(pt(c).x - px, pt(c).y - py); if (d > bd) { bd = d; best = c; } }
  return pt(best);
}
/** The dry (walkway) cell centre nearest to (x,y): `walk` marks shelves + water, so a free cell is walk === 0. null if none. */
export function nearestWalkway(walk, cols, rows, cell, x, y) {
  let best = null, bd = Infinity;
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    if (walk[cy * cols + cx]) continue;
    const px = cx * cell + cell / 2, py = cy * cell + cell / 2, d = (px - x) ** 2 + (py - y) ** 2;
    if (d < bd) { bd = d; best = { x: px, y: py }; }
  }
  return best;
}
/** After the crowd pushed each other: a water enemy left off the water goes back to its last good spot (e.wx, e.wy).
 *  One born off the water has none yet (a split copy never got one): where it stands is that spot, or its position would be lost for good. */
export function holdInWater(e, water, cols, rows, cell) {
  if (e.wx === undefined || discInWater(water, cols, rows, cell, e.x, e.y, e.r * 0.6)) { e.wx = e.x; e.wy = e.y; } else { e.x = e.wx; e.y = e.wy; }
}
/** Does this room have enough water for water enemies? */
export const hasWater = (arena) => !!(arena && arena.water && arena.water.some(Boolean));

// ---- the last water enemies hunt the player (v1.16.0 part B fix): otherwise a lone eel can sit in a far pond and stall the room ----
/** When only water enemies (and the notices their boats dropped) are left, they come to the player. */
/** upLen / under: while hunted down to the last few, an eel stays up longer (a thrown book takes ~0.9 s to cross the room) and dives for less. */
export const HUNT = { maxLeft: 3, graceAll: 8, surfaceRange: 250, upLen: 2.4, under: [0.7, 1.0], giveUp: 45 };   // graceAll (v1.17.1): seconds a room may hold ONLY water enemies, however many, before the hunt starts anyway   // giveUp: seconds of hunting after which unreachable stragglers sink (a safety net so a room can never stall)
/** How many live water enemies are left when nothing else is (no dry enemy, nothing queued); 0 when the room still has other enemies or none. */
export function waterOnlyCount(enemies, queued = 0) {
  if (queued) return 0;
  let water = 0;
  for (const e of enemies) {
    if (e.dead) continue;
    if (isWaterType(e.type)) water++;
    else if (!e.boat) return 0;   // a real dry enemy is still around: no hunt
  }
  return water;
}
export function huntActive(enemies, queued = 0) {
  const n = waterOnlyCount(enemies, queued);
  return n > 0 && n <= HUNT.maxLeft;
}
/**
 * v1.17.1: advance the hunt by dt. The old rule (hunt only when <= maxLeft water enemies remain) let a room with 4+ eels in far ponds stall for good:
 * no hunt meant no giveUp timer either (wing 11 room 8). Now a room that holds only water enemies hunts after `graceAll` seconds whatever their number,
 * and `sink` turns true `giveUp` seconds after the hunt starts, so such a room always ends. `st` = { only, t } (seconds with only water enemies left / hunting).
 */
export function stepHunt(st, enemies, queued, dt) {
  const n = waterOnlyCount(enemies, queued);
  st.only = n > 0 ? st.only + dt : 0;
  const active = n > 0 && (n <= HUNT.maxLeft || st.only >= HUNT.graceAll);
  st.t = active ? st.t + dt : 0;
  st.active = active;
  st.sink = st.t > HUNT.giveUp;
  if (st.sink) st.t = 0;
  return st;
}
/** Label each connected body of water (4-neighbour): returns { labels: Int16Array (-1 = not water), count }. */
export function labelPonds(water, cols, rows) {
  const labels = new Int16Array(cols * rows).fill(-1); let count = 0;
  for (let i = 0; i < labels.length; i++) {
    if (water[i] !== 1 || labels[i] !== -1) continue;
    const stack = [i]; labels[i] = count;
    while (stack.length) {
      const c = stack.pop(), x = c % cols, y = (c / cols) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const n = ny * cols + nx;
        if (water[n] === 1 && labels[n] === -1) { labels[n] = count; stack.push(n); }
      }
    }
    count++;
  }
  return { labels, count };
}
/** The cell of pond `pond` (passing `ok`, if given) nearest to (px,py) (prefers cells whose 4 neighbours are water too, so a disc fits). null if none. */
export function nearestInPond(labels, pond, cols, rows, cell, px, py, ok = null) {
  let best = null, bd = Infinity;
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    if (labels[cy * cols + cx] !== pond) continue;
    if (ok && !ok(cx, cy)) continue;   // e.g. only cells with a clear line to the player (books fly over water, shelves block)
    const inner = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => labels[(cy + dy) * cols + cx + dx] === pond && cx + dx >= 0 && cx + dx < cols);
    const d = ((cx + 0.5) * cell - px) ** 2 + ((cy + 0.5) * cell - py) ** 2 + (inner ? 0 : (cell * 1.5) ** 2);
    if (d < bd) { bd = d; best = [cx, cy]; }
  }
  return best;
}
