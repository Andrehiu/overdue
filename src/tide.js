// Rising tide (v1.30.0, wing 17 "The Floodgates"): every TIDE.period seconds the water creeps over the stone next to it.
// Pure module (no DOM), unit-tested in test/tide.test.js. Flooded tiles only slow (never hurt or push), and most of the floor always stays dry.

/** One cycle: dry for `period - warn - flood` s, then `warn` s of ripples on the tiles about to flood, then `flood` s under water. `slow` = speed multiplier on a flooded tile. */
export const TIDE = { period: 12, warn: 1.5, flood: 4, slow: 0.6, dryMin: 0.55 };

/** Where room time `t` (s) sits in the cycle: { phase: 'dry' | 'warn' | 'flood', k: 0..1 progress through that phase, left: seconds until the phase ends }. */
export function tidePhase(t, c = TIDE) {
  const dry = c.period - c.warn - c.flood, x = ((t % c.period) + c.period) % c.period;
  if (x < dry) return { phase: 'dry', k: x / dry, left: dry - x };
  if (x < dry + c.warn) return { phase: 'warn', k: (x - dry) / c.warn, left: dry + c.warn - x };
  return { phase: 'flood', k: (x - dry - c.warn) / c.flood, left: c.period - x };
}

/**
 * The stone cells the tide floods: dry cells touching water (8 neighbours). If that would leave less than `dryMin` of the room's dry
 * cells dry, the cells touching the least water are spared until it does. Returns Uint8Array (1 = floods), all zero in a room without water.
 */
export function tideMask(arena, cols, rows, c = TIDE) {
  const out = new Uint8Array(cols * rows), water = arena && arena.water;
  if (!water) return out;
  const walk = arena.walk || arena.solid, cand = [];
  let free = 0;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const i = y * cols + x;
    if (walk[i]) continue;
    free++;
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const nx = x + dx, ny = y + dy;
      if ((dx || dy) && nx >= 0 && ny >= 0 && nx < cols && ny < rows && water[ny * cols + nx]) n++;
    }
    if (n) cand.push([i, n]);
  }
  cand.sort((a, b) => b[1] - a[1] || a[0] - b[0]);   // most water around first: the tiles the tide reaches first
  const maxFlood = Math.floor(free * (1 - c.dryMin));
  for (let k = 0; k < Math.min(cand.length, maxFlood); k++) out[cand[k][0]] = 1;
  return out;
}

/** Share of the room's dry cells that stay dry in a flood (1 = nothing floods). */
export function dryShare(arena, mask, cols, rows) {
  const walk = arena.walk || arena.solid;
  let free = 0, wet = 0;
  for (let i = 0; i < cols * rows; i++) if (!walk[i]) { free++; if (mask[i]) wet++; }
  return free ? 1 - wet / free : 1;
}

/** Speed multiplier for standing at (x,y) now: `slow` on a flooded tile while the flood is up, else 1. */
export function tideSlow(mask, phase, cols, rows, cell, x, y, c = TIDE) {
  if (!mask || phase !== 'flood') return 1;
  const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
  return cx >= 0 && cy >= 0 && cx < cols && cy < rows && mask[cy * cols + cx] ? c.slow : 1;
}
