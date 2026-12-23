// The Western's author: three quick shots down a line drawn on the floor. Shelves stop them: take cover or step aside.
// Pure rules (see common.js).
import { newAu, enter, tick, calm } from './common.js';

export const WESTERN = { aim: 0.25, warn: 0.9, shots: 3, gap: 0.14, speed: 430, muzzle: 30, w: 14, fade: 0.2, rest: 0.6 };   // w: a page is hit within 16 px of the line = w / 2 + 9

/** The stretch of the line the pages can fly: from the muzzle to the first shelf or the wall. */
export function shotLine(c, angle) {
  const dx = Math.cos(angle), dy = Math.sin(angle), step = 5, inside = (s) => { const x = c.x + dx * s, y = c.y + dy * s; return x > 0 && y > 0 && x < c.W && y < c.H; };
  const solid = (s) => c.solid(c.x + dx * s, c.y + dy * s);
  let a = 0;
  while (inside(a + step) && solid(a)) a += step;   // a shelf the author hovers over is behind the muzzle
  let b = a;
  while (inside(b + step) && !solid(b + step)) b += step;
  a = Math.max(a, Math.min(WESTERN.muzzle, b));
  return { x: c.x + dx * a, y: c.y + dy * a, x2: c.x + dx * b, y2: c.y + dy * b };
}

export default {
  kind: 'author-western',
  create: () => newAu('author-western'),
  start(au, c) {
    enter(au, 'tell'); au.angle = Math.atan2(c.player.y - c.y, c.player.x - c.x);
    au.marks.length = 0; au.marks.push({ type: 'shot', ...shotLine(c, au.angle), w: WESTERN.w, k: 0 });
  },
  step(au, dt, c) {
    const out = [];
    for (let i = au.marks.length - 1; i >= 0; i--) { const f = au.marks[i]; if (f.type === 'fired' && (f.k += dt / WESTERN.fade) >= 1) au.marks.splice(i, 1); }
    if (au.move === 'tell') {
      const done = tick(au, dt, WESTERN.warn), m = au.marks[0];
      if (au.t <= WESTERN.aim) { au.angle = Math.atan2(c.player.y - c.y, c.player.x - c.x); Object.assign(m, shotLine(c, au.angle)); }   // takes aim, then holds it
      m.k = au.k;
      if (done) { enter(au, 'act'); au.fired = 0; }
    } else if (au.move === 'act') {
      const done = tick(au, dt, (WESTERN.shots - 1) * WESTERN.gap + 0.1), m = au.marks[0];
      while (au.fired < WESTERN.shots && au.t >= au.fired * WESTERN.gap - 1e-9) {
        out.push({ type: 'pages', x: m.x, y: m.y, angles: [au.angle], speed: WESTERN.speed }, { type: 'sound', id: 'shoot' });
        au.marks.push({ type: 'fired', x: m.x, y: m.y, x2: m.x2, y2: m.y2, w: WESTERN.w, k: 0 });
        au.fired++;
      }
      if (done) { au.marks.splice(0, 1); enter(au, 'rest'); }
    } else if (tick(au, dt, WESTERN.rest)) calm(au);
    return out;
  },
};
