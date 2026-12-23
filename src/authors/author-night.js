// The Night Shift's author: stamps DUE where you stand, three in a row. Keep moving. Pure rules (see common.js).
import { newAu, enter, tick, calm, caught } from './common.js';

export const NIGHT = { stamps: 3, gap: 0.45, warn: 0.75, r: 46, rowdyR: 56, riotR: 62, flash: 0.35, rest: 0.6 };
export const stampRadius = (noise) => (noise >= 3 ? NIGHT.riotR : noise === 2 ? NIGHT.rowdyR : NIGHT.r);

export default {
  kind: 'author-night',
  create: () => newAu('author-night'),
  start(au) { enter(au, 'tell'); au.marks.length = 0; au.n = 0; au.clock = 0; },
  step(au, dt, c) {
    const out = [];
    if (au.move === 'rest') { if (tick(au, dt, NIGHT.rest)) calm(au); return out; }
    au.clock += dt;
    for (let i = au.marks.length - 1; i >= 0; i--) {
      const m = au.marks[i];
      m.age += dt; m.k = m.done ? Math.min(1, (m.age - NIGHT.warn) / NIGHT.flash) : Math.min(1, m.age / NIGHT.warn);
      if (!m.done && m.age >= NIGHT.warn - 1e-9) {
        m.done = true; m.type = 'stamped'; m.k = 0;
        if (caught(c.player, m.x, m.y, m.r)) out.push({ type: 'hit', x: m.x, y: m.y });
        out.push({ type: 'burst', x: m.x, y: m.y }, { type: 'sound', id: 'explode' });
      }
      if (m.age >= NIGHT.warn + NIGHT.flash) au.marks.splice(i, 1);
    }
    while (au.n < NIGHT.stamps && au.clock >= au.n * NIGHT.gap - 1e-9) {
      au.marks.push({ type: 'stamp', x: c.player.x, y: c.player.y, r: stampRadius(c.noise), k: 0, age: 0, done: false });
      au.n++; out.push({ type: 'sound', id: 'spawn' });
    }
    au.t += dt; au.k = Math.min(1, au.clock / ((NIGHT.stamps - 1) * NIGHT.gap + NIGHT.warn));
    if (au.n >= NIGHT.stamps && au.move === 'tell') au.move = 'act';
    if (au.n >= NIGHT.stamps && !au.marks.length) enter(au, 'rest');
    return out;
  },
};
