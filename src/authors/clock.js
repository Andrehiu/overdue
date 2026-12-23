// The Clockwork author (book 6): the key winds up, then it rides one lap round the room the way the gears turn, leaving pages at each
// quarter. Stay off the track, or cross it against the turn. Pure rules: no DOM, no Math.random.
export const CLOCKA = {
  tell: 0.9, lap: 3.2, rest: 0.7,
  inset: 95,        // the track keeps this far from the walls
  contact: 36,      // the book's reach while it rides
  pages: 6, speed: 110,   // left behind at each quarter
};

export const newClock = () => ({ kind: 'clock', move: 'idle', k: 0, t: 0, marks: [], under: false, stun: 0, path: null, x: 0, y: 0, quarter: 0, hit: false });

export function cancel(au) { au.move = 'idle'; au.k = 0; au.t = 0; au.marks.length = 0; au.path = null; au.quarter = 0; au.hit = false; }

export const trackAt = (path, a) => ({ x: path.cx + Math.cos(a) * path.rx, y: path.cy + Math.sin(a) * path.ry });

/** env: { boss: {x, y}, W, H, dir: 1 | -1 (the gears' turn) } */
export function start(au, env) {
  cancel(au);
  const { W, H, boss } = env, cx = W / 2, cy = H / 2;
  const rx = Math.max(W * 0.2, W / 2 - CLOCKA.inset), ry = Math.max(H * 0.2, H / 2 - CLOCKA.inset);
  au.path = { cx, cy, rx, ry, dir: env.dir < 0 ? -1 : 1, a0: Math.atan2((boss.y - cy) / ry, (boss.x - cx) / rx), from: { x: boss.x, y: boss.y } };
  au.x = boss.x; au.y = boss.y; au.move = 'tell';
  marks(au);
  return [{ type: 'warn' }];
}

/** The track, its arrow of travel and the quarter points where pages will be left. */
function marks(au) {
  const q = au.path;
  au.marks.length = 0;
  au.marks.push({ type: 'track', x: q.cx, y: q.cy, r: q.rx, x2: q.rx, y2: q.ry, w: CLOCKA.contact * 2, k: au.move === 'tell' ? au.k : 1, dir: q.dir });
  for (let i = au.quarter; i < 4; i++) au.marks.push({ type: 'spot', ...trackAt(q, q.a0 + q.dir * (i + 1) * (Math.PI / 2)), r: 20, k: au.move === 'tell' ? au.k : 1 });
}

/**
 * env: { player: {x, y, r} }. au.x / au.y is where the boss is (the game copies it while move != 'idle').
 * Events: {type:'ride'} · {type:'pages', list: [{x, y, vx, vy}]} · {type:'hit', x, y, by}
 */
export function step(au, dt, env) {
  const ev = [];
  if (au.move === 'idle') return ev;
  au.t += dt;
  const q = au.path, dur = au.move === 'act' ? CLOCKA.lap : CLOCKA[au.move];
  au.k = Math.min(1, au.t / dur);
  if (au.move === 'tell') {
    const to = trackAt(q, q.a0);
    au.x = q.from.x + (to.x - q.from.x) * au.k; au.y = q.from.y + (to.y - q.from.y) * au.k;
  } else if (au.move === 'act') {
    Object.assign(au, trackAt(q, q.a0 + q.dir * au.k * Math.PI * 2));
    const p = env.player;
    if (!au.hit && Math.hypot(p.x - au.x, p.y - au.y) < CLOCKA.contact + p.r - 4) { au.hit = true; ev.push({ type: 'hit', x: au.x, y: au.y, by: 'boss:clock' }); }
    while (au.quarter < 4 && au.k >= (au.quarter + 1) / 4 - 1e-9) {
      const at = trackAt(q, q.a0 + q.dir * (au.quarter + 1) * (Math.PI / 2)), list = [];
      for (let i = 0; i < CLOCKA.pages; i++) {
        const a = q.a0 + (i / CLOCKA.pages) * Math.PI * 2;
        list.push({ x: at.x, y: at.y, vx: Math.cos(a) * CLOCKA.speed, vy: Math.sin(a) * CLOCKA.speed });
      }
      au.quarter++;
      ev.push({ type: 'pages', list });
    }
  }
  if (au.move !== 'rest') marks(au); else au.marks.length = 0;
  if (au.t < dur - 1e-9) return ev;
  au.t = 0; au.k = 0;
  if (au.move === 'tell') { au.move = 'act'; ev.push({ type: 'ride' }); }
  else if (au.move === 'act') { au.move = 'rest'; au.marks.length = 0; }
  else cancel(au);
  return ev;
}
