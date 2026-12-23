// The Sunken Stacks' author: dives (can't be hit, a wake shows where it swims) and comes up beside you in a splash. The splash
// fills the water it comes up in (its own puddle; wider on flooded floor): get onto dry floor. Pure rules (see common.js).
import { newAu, enter, tick, calm, caught, inRoom } from './common.js';

export const SUNKEN = { sink: 0.6, swim: 1.1, speed: 260, warn: 0.8, r: 78, wetR: 96, beside: 46, spray: 0.35, rest: 0.6 };

/** A spot beside the player, on the side the boss swims in from, never inside a shelf. */
function surfaceSpot(c, fromX, fromY) {
  const base = Math.atan2(fromY - c.player.y, fromX - c.player.x);
  for (let i = 0; i < 8; i++) {
    const a = base + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (Math.PI / 4);
    const x = inRoom(c.player.x + Math.cos(a) * SUNKEN.beside, c.r, c.W), y = inRoom(c.player.y + Math.sin(a) * SUNKEN.beside, c.r, c.H);
    if (!c.solid(x, y)) return { x, y };
  }
  return { x: c.player.x, y: c.player.y };
}

export default {
  kind: 'author-sunken',
  create: () => newAu('author-sunken'),
  start(au, c) {
    enter(au, 'tell'); au.stage = 'sink'; au.x = c.x; au.y = c.y;
    au.marks.length = 0; au.marks.push({ type: 'puddle', x: c.x, y: c.y, r: 44, k: 0 });
  },
  step(au, dt, c) {
    const out = [];
    if (au.stage === 'sink') {
      const done = tick(au, dt, SUNKEN.sink); au.marks[0].k = au.k;
      if (done) { au.stage = 'swim'; au.under = true; enter(au, 'act'); out.push({ type: 'burst', x: au.x, y: au.y }, { type: 'sound', id: 'dash' }); }
    } else if (au.stage === 'swim') {
      const done = tick(au, dt, SUNKEN.swim), dx = c.player.x - au.x, dy = c.player.y - au.y, d = Math.hypot(dx, dy) || 1, s = Math.min(d, SUNKEN.speed * dt);
      au.x += (dx / d) * s; au.y += (dy / d) * s;
      au.marks.length = 0; au.marks.push({ type: 'wake', x: au.x, y: au.y, x2: au.x - (dx / d) * 46, y2: au.y - (dy / d) * 46, w: 22, k: au.k });
      out.push({ type: 'move', x: au.x, y: au.y });
      if (done || d < SUNKEN.beside + 8) {
        const p = surfaceSpot(c, au.x, au.y);
        au.x = p.x; au.y = p.y; au.stage = 'rise'; enter(au, 'tell');
        const r = c.wet(p.x, p.y) ? SUNKEN.wetR : SUNKEN.r;
        au.marks.length = 0; au.marks.push({ type: 'puddle', x: p.x, y: p.y, r, k: 0 }, { type: 'splash', x: p.x, y: p.y, r, k: 0 });
        out.push({ type: 'move', x: p.x, y: p.y }, { type: 'sound', id: 'spawn' });
      }
    } else if (au.stage === 'rise') {
      const done = tick(au, dt, SUNKEN.warn), m = au.marks[1]; au.marks[0].k = m.k = au.k;
      if (done) {
        au.stage = 'rest'; au.under = false; enter(au, 'rest'); au.marks.length = 0; au.marks.push({ type: 'splashed', x: m.x, y: m.y, r: m.r, k: 0 });
        if (caught(c.player, m.x, m.y, m.r)) out.push({ type: 'hit', x: m.x, y: m.y });
        out.push({ type: 'burst', x: m.x, y: m.y }, { type: 'sound', id: 'explode' });
      }
    } else {
      const done = tick(au, dt, SUNKEN.rest);
      if (au.marks.length && (au.marks[0].k = au.t / SUNKEN.spray) >= 1) au.marks.length = 0;
      if (done) calm(au);
    }
    return out;
  },
};
