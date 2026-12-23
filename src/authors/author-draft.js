// The Unwritten's author: rubs out the floor in a ring round itself (src/ink.js rules: warned, never from under you, never sealing
// the room), drawn back after 3 s; while the ring is gone it throws aimed fans. Pure rules (see common.js).
// Its own event, for the glue: { type: 'erase', shape, stay }. The ink draws the cells' own warning.
import { newAu, enter, tick, calm } from './common.js';
import { INK } from '../ink.js';

export const DRAFT = {
  tell: INK.warn, act: 3, rest: 0.5,
  r: 130, w: 30,        // ring radius and half width
  fanEvery: 1.2, fanFirst: 0.3, spread: 0.22, speed: 210,
};

export default {
  kind: 'author-draft',
  create: () => newAu('author-draft'),
  start(au) { enter(au, 'tell'); au.marks.length = 0; au.said = false; },
  step(au, dt, c) {
    const out = [];
    if (!au.said) {
      au.said = true;
      au.marks.push({ type: 'erase', x: c.x, y: c.y, r: DRAFT.r + DRAFT.w, w: DRAFT.w * 2, k: 0 });
      out.push({ type: 'erase', shape: { kind: 'ring', x: c.x, y: c.y, r: DRAFT.r, w: DRAFT.w }, stay: DRAFT.act }, { type: 'sound', id: 'spawn' });
    }
    if (au.move === 'tell') {
      const done = tick(au, dt, DRAFT.tell);
      au.marks[0].k = au.k;
      if (done) { au.marks[0].type = 'erased'; au.marks[0].k = 0; enter(au, 'act'); au.fanT = DRAFT.fanFirst; }   // the floor itself shows the hole
    } else if (au.move === 'act') {
      const done = tick(au, dt, DRAFT.act);
      au.marks[0].k = au.k;
      if ((au.fanT -= dt) <= 0) {
        au.fanT = DRAFT.fanEvery;
        const aim = Math.atan2(c.player.y - c.y, c.player.x - c.x), n = c.tier >= 1 ? 7 : 5;
        out.push({ type: 'pages', x: c.x, y: c.y, angles: Array.from({ length: n }, (_, i) => aim + (i - (n - 1) / 2) * DRAFT.spread), speed: DRAFT.speed }, { type: 'sound', id: 'shoot' });
      }
      if (done) { au.marks.length = 0; enter(au, 'rest'); }
    } else if (tick(au, dt, DRAFT.rest)) calm(au);
    return out;
  },
};
