// The Clockwork author: the key winds up, then it rides one lap round the room the way the gears turn, leaving pages at each
// quarter. Stay off the track, or cross it against the turn. Pure rules (see common.js). c.dir = the gears' turn (1 or -1).
import { newAu, enter, tick, calm } from './common.js';

export const CLOCKA = {
  tell: 0.9, lap: 3.2, rest: 0.7,
  lead: 420,        // px/s from where it wound up to the track
  half: 22,         // half the lane he rides: a player is hit within half + 9, as with every mark
  inset: 95,        // the track keeps this far from the walls
  pages: 6, speed: 110,   // left behind at each quarter
};

export const trackAt = (q, a) => ({ x: q.cx + Math.cos(a) * q.rx, y: q.cy + Math.sin(a) * q.ry });

/** The lead-in, what is left of the lap and the quarter points still to come. `ridden` = share of the lap behind him. */
function marks(au, k, ridden = 0) {
  const q = au.path, w = CLOCKA.half * 2, turn = q.dir * Math.PI * 2;
  au.marks.length = 0;
  if (au.move === 'tell' || au.t < q.leadT) au.marks.push({ type: 'ride', ...q.from, x2: q.to.x, y2: q.to.y, w, k });
  if (ridden < 1) au.marks.push({ type: 'ride', x: q.cx, y: q.cy, rx: q.rx, ry: q.ry, w, dir: q.dir, t0: q.a0 + turn * ridden, t1: q.a0 + turn, k });
  for (let i = au.quarter; i < 4; i++) au.marks.push({ type: 'quarter', ...trackAt(q, q.a0 + q.dir * (i + 1) * (Math.PI / 2)), r: CLOCKA.half, k });
}

export default {
  kind: 'author-clock',
  create: () => newAu('author-clock'),
  start(au, c) {
    const cx = c.W / 2, cy = c.H / 2;
    const rx = Math.max(c.W * 0.2, cx - CLOCKA.inset), ry = Math.max(c.H * 0.2, cy - CLOCKA.inset);
    const a0 = Math.atan2((c.y - cy) / ry, (c.x - cx) / rx), path = { cx, cy, rx, ry, a0, dir: c.dir < 0 ? -1 : 1, from: { x: c.x, y: c.y } };
    path.to = trackAt(path, a0);
    path.leadT = Math.hypot(path.to.x - c.x, path.to.y - c.y) / CLOCKA.lead;
    enter(au, 'tell'); au.path = path; au.quarter = 0; au.hit = false; au.said = false;
    marks(au, 0);
  },
  step(au, dt, c) {
    const out = [], q = au.path;
    if (!au.said) { au.said = true; out.push({ type: 'sound', id: 'ring' }); }
    if (au.move === 'tell') {
      const done = tick(au, dt, CLOCKA.tell);
      marks(au, au.k);
      if (done) { enter(au, 'act'); au.cr = CLOCKA.half - 1; out.push({ type: 'sound', id: 'dash' }); }
    } else if (au.move === 'act') {
      const done = tick(au, dt, q.leadT + CLOCKA.lap), lap = Math.max(0, Math.min(1, (au.t - q.leadT) / CLOCKA.lap));
      const u = q.leadT ? Math.min(1, au.t / q.leadT) : 1;
      const at = au.t < q.leadT ? { x: q.from.x + (q.to.x - q.from.x) * u, y: q.from.y + (q.to.y - q.from.y) * u } : trackAt(q, q.a0 + q.dir * lap * Math.PI * 2);
      out.push({ type: 'move', x: at.x, y: at.y });
      if (!au.hit && Math.hypot(c.player.x - at.x, c.player.y - at.y) < CLOCKA.half + c.player.r - 4) { au.hit = true; out.push({ type: 'hit', x: at.x, y: at.y }); }
      while (au.quarter < 4 && lap >= (au.quarter + 1) / 4 - 1e-9) {
        const p = trackAt(q, q.a0 + q.dir * (au.quarter + 1) * (Math.PI / 2));
        const angles = Array.from({ length: CLOCKA.pages }, (_, i) => q.a0 + (i / CLOCKA.pages) * Math.PI * 2);
        au.quarter++;
        out.push({ type: 'pages', x: p.x, y: p.y, angles, speed: CLOCKA.speed });
      }
      marks(au, 1, lap);
      if (done) { au.marks.length = 0; au.cr = undefined; enter(au, 'rest'); }
    } else if (tick(au, dt, CLOCKA.rest)) calm(au);
    return out;
  },
};
