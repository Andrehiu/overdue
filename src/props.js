// Floor props (v1.26.0): a few dark, desaturated book piles, carts and chairs baked into the cached background.
// Pure (no DOM): picks where they go, so the rules are unit-tested. They are decoration only: never in collision data.
import { Rng, hashString } from './util.js';

export const PROP_KINDS = ['bookpile', 'cart', 'chair'];
export const MAX_PROPS = 6;

/**
 * Where the props go for one room. A prop sits on a free cell that touches a shelf (so it is tucked against furniture, not in the
 * open), never on water, the spawn zone, the outer wall ring or the centre door lanes (the cross through the middle row / column),
 * and never next to water. Returns [{ kind, cx, cy, side, x, y, size }] with x, y = pixel centre, one cell centre nudged away from a shelf to its right or below.
 */
export function planProps(arena, seed, wave, { cols, rows, cell, safe }) {
  const solid = arena.solid, water = arena.water;
  const at = (cx, cy) => cx >= 0 && cy >= 0 && cx < cols && cy < rows ? cy * cols + cx : -1;
  const wet = (cx, cy) => { const i = at(cx, cy); return i >= 0 && !!(water && water[i]); };
  const full = (cx, cy) => { const i = at(cx, cy); return i < 0 || !!solid[i]; };
  const midX = cols >> 1, midY = rows >> 1;
  const cands = [];
  for (let cy = 1; cy < rows - 1; cy++) for (let cx = 1; cx < cols - 1; cx++) {
    const i = at(cx, cy);
    if (solid[i] || (water && water[i])) continue;
    if (cx >= safe.x0 - 1 && cx <= safe.x1 + 1 && cy >= safe.y0 - 1 && cy <= safe.y1 + 1) continue;
    if (Math.abs(cx - midX) <= 1 || Math.abs(cy - midY) <= 1) continue;   // door lanes
    let near = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (wet(cx + dx, cy + dy)) near = true;
    if (near) continue;
    // the side that touches a shelf (shelf cells only; the outer wall is not furniture). Only shelves to the right or below: shelf shadows fall down-right, so a prop above or left of a shelf stays out of its shadow (v1.26.0 fix: props sat under the shadow and vanished)
    const sides = [[1, 0], [0, 1]].filter(([dx, dy]) => { const j = at(cx + dx, cy + dy); return j >= 0 && solid[j]; });
    if (sides.length) cands.push({ cx, cy, side: sides[0] });
  }
  const rng = new Rng(hashString(`props:${seed}:${wave}`));
  const out = [], n = Math.min(MAX_PROPS, 3 + rng.int(0, 3));
  while (out.length < n && cands.length) {
    const c = cands.splice(rng.int(0, cands.length - 1), 1)[0];
    if (out.some((o) => Math.abs(o.cx - c.cx) + Math.abs(o.cy - c.cy) < 6)) continue;   // spread out
    const size = 20, [dx, dy] = c.side;
    out.push({ kind: PROP_KINDS[rng.int(0, PROP_KINDS.length - 1)], cx: c.cx, cy: c.cy, side: c.side, size,
      x: (c.cx + 0.5) * cell - dx * 2, y: (c.cy + 0.5) * cell - dy * 2 });   // cell centre nudged 2 px away from the shelf: ~7 px of floor between them
  }
  return out;
}

/** Draw one prop into a canvas context (the cached background). Dark and desaturated: darker than anything the player can interact with. */
export function drawProp(g, p) {
  const s = p.size / 14;
  g.save(); g.translate(p.x, p.y); g.scale(s, s);
  g.lineWidth = 1; g.strokeStyle = 'rgba(0,0,0,0.55)';
  if (p.kind === 'bookpile') {
    [['#665f54', -6, 2, 12], ['#516b6c', -5, -2, 10], ['#756053', -4, -6, 9]].forEach(([c, x, y, w]) => { g.fillStyle = c; g.fillRect(x, y, w, 4); g.strokeRect(x + 0.5, y + 0.5, w - 1, 3); });
  } else if (p.kind === 'cart') {
    g.fillStyle = '#5f594c'; g.fillRect(-7, -4, 14, 8); g.strokeRect(-6.5, -3.5, 13, 7);
    g.fillStyle = '#454138'; g.fillRect(-5, -2, 10, 3);
    g.fillStyle = '#1f1d1a'; g.beginPath(); g.arc(-5, 6, 1.8, 0, 6.3); g.arc(5, 6, 1.8, 0, 6.3); g.fill();
  } else {
    g.fillStyle = '#665a4c'; g.fillRect(-5, -5, 10, 10); g.strokeRect(-4.5, -4.5, 9, 9);
    g.fillStyle = '#4d4338'; g.fillRect(-5, 3, 10, 3);
  }
  g.restore();
}
