// DASH and SHHH! fade while something dangerous is under them (game.css `.under`), so it can be seen. Pure.

/** Is any of `things` ({x, y, r}) under the circle at (x, y)? */
export function under(x, y, r, things) {
  for (const t of things) if (!t.dead && Math.hypot(t.x - x, t.y - y) < r + (t.r || 0)) return true;
  return false;
}
