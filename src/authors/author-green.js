// The Conservatory's author: roots itself and three vine lines grow to where you stand, then snap. Walk off them, or put a book
// across one (not along it, not at its root) to stun it. Pure rules (see common.js).
import { newAu, enter, tick, calm, caught } from './common.js';

export const GREEN = {
  tell: 0.9, act: 0.25, rest: 0.8, stun: 1.5,
  spread: 95,     // px between the middle line's end and each side line's end
  past: 40,       // the lines run this far beyond where you stood
  w: 22,          // line width
  cutFrom: 0.3,   // the first part of a line is under the book itself and can't be cut
  cross: 0.35,    // sine of the smallest angle at which a throw cuts (one flying along a vine doesn't)
};

/** Where a player stands on a line: the nearest point of it. */
function nearest(l, px, py) {
  const dx = l.x2 - l.x, dy = l.y2 - l.y;
  const u = Math.max(0, Math.min(1, ((px - l.x) * dx + (py - l.y) * dy) / (dx * dx + dy * dy || 1)));
  return { x: l.x + dx * u, y: l.y + dy * u };
}
export const onLine = (au, p) => au.marks.some((l) => { const q = nearest(l, p.x, p.y); return caught(p, q.x, q.y, l.w / 2 + 4); });

/** Does the path of a flying book, over the last dt, cross a grown, cuttable part of the line? */
export function crosses(l, b, dt, grown) {
  const ax = l.x2 - l.x, ay = l.y2 - l.y, bx = b.vx * dt, by = b.vy * dt, x0 = b.x - bx, y0 = b.y - by;
  const den = ax * by - ay * bx;
  if (!den || Math.abs(den) < GREEN.cross * Math.hypot(ax, ay) * Math.hypot(bx, by)) return false;
  const u = ((x0 - l.x) * by - (y0 - l.y) * bx) / den, v = ((x0 - l.x) * ay - (y0 - l.y) * ax) / den;
  return v >= 0 && v <= 1 && u >= GREEN.cutFrom && u <= grown;
}

export default {
  kind: 'author-green',
  create: () => newAu('author-green'),
  start(au, c) {
    enter(au, 'tell'); au.stun = 0; au.marks.length = 0; au.said = false;
    const p = c.player;
    let dx = p.x - c.x, dy = p.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) { dx = 0; dy = 1; } else { dx /= d; dy /= d; }
    for (const side of [0, -1, 1]) {
      au.marks.push({ type: 'line', x: c.x, y: c.y, x2: p.x + dx * GREEN.past - dy * side * GREEN.spread, y2: p.y + dy * GREEN.past + dx * side * GREEN.spread, w: GREEN.w, k: 0 });
    }
  },
  step(au, dt, c) {
    const out = [];
    if (au.stun > 0) {
      const done = tick(au, dt, GREEN.stun);
      au.stun = 1 - au.k;
      if (done) calm(au);
      return out;
    }
    if (!au.said) { au.said = true; out.push({ type: 'sound', id: 'spawn' }); }
    const done = tick(au, dt, GREEN[au.move]);
    if (au.move === 'tell') {
      const cut = au.marks.find((l) => (c.books || []).some((b) => crosses(l, b, dt, au.k)));
      if (cut) {
        enter(au, 'rest'); au.stun = 1; au.marks.length = 0;
        out.push({ type: 'burst', x: (cut.x + cut.x2) / 2, y: (cut.y + cut.y2) / 2 }, { type: 'sound', id: 'ping' });
        return out;
      }
      for (const l of au.marks) l.k = au.k;
      if (done) { enter(au, 'act'); au.hit = false; out.push({ type: 'sound', id: 'dash' }); }
    } else if (au.move === 'act') {
      if (!au.hit && onLine(au, c.player)) { au.hit = true; out.push({ type: 'hit', x: c.player.x, y: c.player.y }); }
      if (done) { au.marks.length = 0; enter(au, 'rest'); }
    } else if (done) calm(au);
    return out;
  },
};
