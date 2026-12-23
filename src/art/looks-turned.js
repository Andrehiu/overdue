// Thrown books fly straight, and 100 can be in the air. Turning and shrinking a sprite for each one every frame costs several
// times a plain copy (without a GPU), so each sprite is turned once per angle step at the screen's own pixel size and then copied.
const STEPS = 96;   // 3.75 degrees apart: about 1 px at the tip of the longest book, and a book's angle is fixed in flight
const TAU = Math.PI * 2;
let S = 0, cache = new Map();   // sprite -> Map(angle step and size -> canvas)

/** Screen px per game unit (the canvas transform). 0 = unknown: books are turned as they are drawn. */
export function setLookScale(s) { if (s !== S) { S = s; clearTurned(); } }
let off = false;
/** Runs fn with books turned as they are drawn: for a picture that is not at the room's size, where a turned copy would blur. */
export function unturned(fn) { off = true; try { return fn(); } finally { off = false; } }
/** A new look: drop the last one's turned sprites. */
export function clearTurned() { cache = new Map(); }

function turn(c, step, scale, band) {
  const a = (step / STEPS) * TAU, cos = Math.cos(a), sin = Math.sin(a), h = c.half, b = Math.min(band, h), px = S * scale, k = c.width / (h * 2);
  const t = document.createElement('canvas');
  t.width = Math.ceil((Math.abs(h * cos) + Math.abs(b * sin)) * 2 * px / 2) * 2 + 2;
  t.height = Math.ceil((Math.abs(h * sin) + Math.abs(b * cos)) * 2 * px / 2) * 2 + 2;
  const g = t.getContext('2d');
  g.translate(t.width / 2, t.height / 2); g.rotate(a); g.scale(px, px);
  g.drawImage(c, 0, (h - b) * k, c.width, b * 2 * k, -h, -b, h * 2, b * 2);
  return t;
}
/** Sprite `c` centred at (x, y), turned to `rot`, at `scale`; `band` = half height worth copying. False = not done, draw it the long way. */
export function drawTurned(ctx, c, x, y, rot, scale, band = c.half) {
  if (!S || off) return false;
  const step = ((Math.round((rot / TAU) * STEPS) % STEPS) + STEPS) % STEPS, key = step + STEPS * Math.round(scale * 1000);
  let m = cache.get(c);
  if (!m) cache.set(c, (m = new Map()));
  let t = m.get(key);
  if (!t) m.set(key, (t = turn(c, step, scale, band)));
  ctx.drawImage(t, Math.round(x * S - t.width / 2) / S, Math.round(y * S - t.height / 2) / S, t.width / S, t.height / S);   // on whole pixels: a straight copy
  return true;
}
