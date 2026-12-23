// The Overgrown author (book 5): it roots itself and three vine lines grow to where you stand, then they snap.
// Walk off them, or put a book across one (not along it, and not at its root) to stun it. Pure rules: no DOM, no Math.random.
export const GREEN = {
  tell: 0.9, act: 0.25, rest: 0.8, stun: 1.5,
  spread: 95,     // px between the middle line's end and each side line's end
  past: 40,       // the lines run this far beyond where you stood
  w: 22,          // line width
  cutFrom: 0.3,   // the first part of a line is under the book itself and can't be cut
  cross: 0.35,    // sine of the smallest angle at which a throw cuts (one flying along a vine doesn't)
};

export const newGreen = () => ({ kind: 'green', move: 'idle', k: 0, t: 0, marks: [], under: false, stun: 0, lines: [], hit: false });

export function cancel(au) { au.move = 'idle'; au.k = 0; au.t = 0; au.stun = 0; au.marks.length = 0; au.lines.length = 0; au.hit = false; }

/** env: { boss: {x, y}, player: {x, y, r} } */
export function start(au, env) {
  cancel(au);
  const { x, y } = env.boss, p = env.player;
  let dx = p.x - x, dy = p.y - y;
  const d = Math.hypot(dx, dy);
  if (d < 1) { dx = 0; dy = 1; } else { dx /= d; dy /= d; }
  for (const side of [0, -1, 1]) {
    au.lines.push({ x, y, x2: p.x + dx * GREEN.past - dy * side * GREEN.spread, y2: p.y + dy * GREEN.past + dx * side * GREEN.spread });
  }
  au.move = 'tell';
  return [{ type: 'warn' }];
}

/** Distance from a point to the first `upto` of a line. */
export function lineDist(l, px, py, upto = 1) {
  const dx = l.x2 - l.x, dy = l.y2 - l.y;
  const u = Math.max(0, Math.min(upto, ((px - l.x) * dx + (py - l.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - l.x - dx * u, py - l.y - dy * u);
}
export const onLine = (au, p) => au.lines.some((l) => lineDist(l, p.x, p.y) < GREEN.w / 2 + p.r * 0.6);

/** Does the path {x0, y0, x1, y1} of something thrown cross a grown, cuttable part of the line? */
export function crosses(l, c, grown) {
  const ax = l.x2 - l.x, ay = l.y2 - l.y, bx = c.x1 - c.x0, by = c.y1 - c.y0;
  const den = ax * by - ay * bx;
  if (Math.abs(den) < GREEN.cross * Math.hypot(ax, ay) * Math.hypot(bx, by) || !den) return false;
  const u = ((c.x0 - l.x) * by - (c.y0 - l.y) * bx) / den, v = ((c.x0 - l.x) * ay - (c.y0 - l.y) * ax) / den;
  return v >= 0 && v <= 1 && u >= GREEN.cutFrom && u <= grown;
}

function marks(au, k) {
  au.marks.length = 0;
  for (const l of au.lines) au.marks.push({ type: 'vine', x: l.x, y: l.y, x2: l.x2, y2: l.y2, w: GREEN.w, k });
}

/**
 * env: { player: {x, y, r}, cutters: [{x0, y0, x1, y1}] (what flew this step) }
 * Events: {type:'cut', x, y} · {type:'snap'} · {type:'hit', x, y, by}
 */
export function step(au, dt, env) {
  const ev = [];
  if (au.move === 'idle') return ev;
  au.t += dt;
  if (au.stun > 0) {
    au.stun = Math.max(0, 1 - au.t / GREEN.stun); au.k = 1 - au.stun;
    if (!au.stun) cancel(au);
    return ev;
  }
  const dur = GREEN[au.move];
  au.k = Math.min(1, au.t / dur);
  if (au.move === 'tell') {
    for (const l of au.lines) {
      if (!(env.cutters || []).some((c) => crosses(l, c, au.k))) continue;
      au.move = 'rest'; au.t = 0; au.k = 0; au.stun = 1; au.lines.length = 0; au.marks.length = 0;
      return [{ type: 'cut', x: (l.x + l.x2) / 2, y: (l.y + l.y2) / 2 }];
    }
    marks(au, au.k);
  } else marks(au, au.move === 'act' ? 1 : 1 - au.k);
  if (au.move === 'act' && !au.hit && onLine(au, env.player)) { au.hit = true; ev.push({ type: 'hit', x: env.player.x, y: env.player.y, by: 'boss:vine' }); }
  if (au.t < dur - 1e-9) return ev;
  au.t = 0; au.k = 0;
  if (au.move === 'tell') { au.move = 'act'; ev.push({ type: 'snap' }); }
  else if (au.move === 'act') au.move = 'rest';
  else cancel(au);
  return ev;
}
