// The Horror's author: closes (only its eye shows), listens, and snaps where you last made noise. Throws and dashes are heard;
// SHHH! fools it. Be quiet and move off. Pure rules (see common.js).
import { newAu, enter, tick, calm, caught, inRoom } from './common.js';

export const HORROR = { close: 1.2, locked: 0.7, r: 62, snap: 0.15, rest: 0.7 };

export default {
  kind: 'author-horror',
  create: () => newAu('author-horror'),
  heard(au, kind, x, y) {
    if (kind === 'throw' || kind === 'dash') au.last = { x, y };
    else if (kind === 'shhh' && au.move === 'tell') au.fooled = true;
  },
  start(au, c) {
    enter(au, 'tell'); au.under = true; au.fooled = false;
    au.last = au.last || { x: c.player.x, y: c.player.y };
    au.marks.length = 0; au.marks.push({ type: 'snap', x: au.last.x, y: au.last.y, r: HORROR.r, k: 0 }, { type: 'heard', x: au.last.x, y: au.last.y, k: 0 });
  },
  step(au, dt, c) {
    const out = [];
    if (au.move === 'tell') {
      if (au.fooled) { au.marks.length = 0; au.under = false; enter(au, 'rest'); out.push({ type: 'sound', id: 'ping' }); return out; }
      const done = tick(au, dt, HORROR.close), m = au.marks[0]; m.k = au.k;
      if (au.t <= HORROR.close - HORROR.locked + 1e-9) { m.x = inRoom(au.last.x, c.r, c.W); m.y = inRoom(au.last.y, c.r, c.H); }   // still listening
      if (au.marks[1]) { au.marks[1].x = m.x; au.marks[1].y = m.y; au.marks[1].k = au.k; }
      if (done) {
        au.under = false; enter(au, 'act'); m.k = 1; au.marks.length = 1;
        out.push({ type: 'move', x: m.x, y: m.y });
        if (caught(c.player, m.x, m.y, m.r)) out.push({ type: 'hit', x: m.x, y: m.y });
        out.push({ type: 'burst', x: m.x, y: m.y }, { type: 'sound', id: 'explode' });
      }
    } else if (au.move === 'act') {
      if (tick(au, dt, HORROR.snap)) { au.marks.length = 0; enter(au, 'rest'); }
    } else if (tick(au, dt, HORROR.rest)) calm(au);
    return out;
  },
};
