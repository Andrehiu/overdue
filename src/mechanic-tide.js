// Wing 17's rising tide as a mechanic (src/mechanics.js). The rules (when, where, how slow) are in src/tide.js.
import { W, H, CELL, COLS, ROWS } from './arena.js';
import { tideMask, tidePhase, tideSlow, TIDE } from './tide.js';
import { isWaterType } from './water-enemies.js';
import { game, arena, settings } from './state.js';
import { TAU } from './util.js';
import { addMechanic } from './mechanics.js';

// Rising tide (v1.30.0, wing 17): the flooded stone is cached once per room (a tint layer and two ripple layers); a frame only picks alphas.
let tideFor = null, tideBase = null, tideRipA = null, tideRipB = null;
function buildTideLayers() {
  tideFor = arena;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; };
  tideBase = mk(); tideRipA = mk(); tideRipB = mk();
  const b = tideBase.getContext('2d'), a = tideRipA.getContext('2d'), c = tideRipB.getContext('2d');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!arena.tide[y * COLS + x]) continue;
    const px = x * CELL, py = y * CELL;
    b.fillStyle = 'rgba(96,196,160,0.66)'; b.fillRect(px, py, CELL, CELL);
    b.fillStyle = 'rgba(225,255,235,0.3)'; b.fillRect(px + 2, py + 2, CELL - 4, 2);
    for (const [g, k] of [[a, 0.45], [c, 0.8]]) {   // two sets of rings (small and wide) that take turns, so the tile looks like it ripples
      g.strokeStyle = 'rgba(235,255,240,0.9)'; g.lineWidth = 1.5;
      g.beginPath(); g.ellipse(px + CELL / 2, py + CELL / 2, CELL * 0.36 * k + 3, CELL * 0.17 * k + 1.5, 0, 0, TAU); g.stroke();
    }
  }
}
/** Warn: ripples on the tiles about to flood (reduced motion: a still tint). Flood: the tiles are under water, fading in and out over ~0.3 s. */
function drawTide(ctx) {
  if (!arena.tide || game.state === 'title') return;
  const ph = tidePhase(game.tideT || 0);
  if (ph.phase === 'dry') return;
  if (tideFor !== arena) buildTideLayers();
  if (ph.phase === 'warn') {
    ctx.globalAlpha = 0.3; ctx.drawImage(tideBase, 0, 0, W, H);
    if (settings.motion) {
      const s = Math.sin(game.time * 7);
      ctx.globalAlpha = 0.25 + 0.45 * Math.max(0, s); ctx.drawImage(tideRipA, 0, 0, W, H);
      ctx.globalAlpha = 0.25 + 0.45 * Math.max(0, -s); ctx.drawImage(tideRipB, 0, 0, W, H);
    }
  } else {
    const t = ph.k * TIDE.flood, edge = Math.min(1, t / 0.3, ph.left / 0.4);
    ctx.globalAlpha = 0.3 + 0.7 * Math.max(0, edge); ctx.drawImage(tideBase, 0, 0, W, H);
    if (settings.motion) { ctx.globalAlpha = 0.25 * Math.max(0, edge); ctx.drawImage(tideRipA, 0, 0, W, H); }
  }
  ctx.globalAlpha = 1;
}

addMechanic('tide', {
  roomStart() { arena.tide = tideMask(arena, COLS, ROWS); },   // the mask is the same every time for a layout
  step(dt) { game.tideT += dt; game.tidePh = tidePhase(game.tideT).phase; },
  playerSpeed: (x, y) => tideSlow(arena.tide, game.tidePh, COLS, ROWS, CELL, x, y),
  // flooded stone slows walkers too (not bosses, not swimmers)
  enemyPace: (e) => (game.tidePh === 'flood' && e.type !== 'boss' && !isWaterType(e.type) ? tideSlow(arena.tide, game.tidePh, COLS, ROWS, CELL, e.x, e.y) : 1),
  drawFloor: drawTide,
});
