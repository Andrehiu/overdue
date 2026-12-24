// The Sunken Stacks' special room, "Bail out": hold three valves for 3 s each while the water rises. Pure.
import { drawBail } from '../art/specials-sunken.js';
import { dist, pickSpot, route } from './place.js';

// limit: seconds for the water to reach the top (each closed valve pushes it back). decay: how fast a valve springs open again.
// crowd: the share of the room's monsters that still come (chapter 2: 1 in 4 stays away, the wet floor makes them deadly).
const TIERS = { 1: { limit: 60, decay: 0.3, back: 0.08, crowd: 0.75 }, 2: { limit: 54, decay: 0.8, back: 0.06 } };
export const HOLD = 3, REACH = 40, SLICK = 0.5, WADE = 0.4;   // walking speed on the wet floor, and in the water
const TALL = 0.8;   // share of the room's height the water can cover

const waterTop = (s) => s.f.H * (1 - TALL * s.level);
const open = (s) => s.valves.filter((v) => v.k < 1);
const target = (s) => open(s)[0] || s.at;   // one after the other: the pipe runs left, right, left

export default {
  id: 'bail', book: 'sunken', title: 'Bail out', line: 'Hold each valve 3 seconds. The water is rising.', rule: 'Hold each valve', won: 'BAILED OUT!',
  create(rng, f, tier = 1) {
    const valves = [];
    // Low left, low right, high left: each walk goes through the middle of the room, and the low ones are soon under water.
    for (const box of [[0.03, 0.56, 0.15, 0.72], [0.76, 0.56, 0.86, 0.72], [0.03, 0, 0.15, 0.35]]) valves.push({ ...pickSpot(f, rng, box, valves, 160), k: 0 });
    return { f, tier, t: 0, over: false, level: 0, ...TIERS[tier], valves, at: { ...f.spawn } };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt; s.at = { x: c.player.x, y: c.player.y };
    s.level = Math.min(1, s.level + dt / s.limit);
    const v = open(s)[0];
    {
      if (dist(v, s.at) < REACH) v.k = Math.min(1, v.k + dt / HOLD + 1e-9);
      else v.k = Math.max(0, v.k - (dt * s.decay) / HOLD);
      if (v.k >= 1) { s.level = Math.max(0, s.level - s.back); ev.push({ type: 'sound', name: 'pickup' }, { type: 'burst', x: v.x, y: v.y }); }
    }
    if (!open(s).length) { s.over = true; ev.push({ type: 'done' }); }
    else if (s.level >= 1) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  playerSpeed: (s, x, y) => (y > waterTop(s) ? WADE : SLICK),
  draw: drawBail,
  goal(s) { const to = target(s); return { n: 3 - open(s).length, of: 3, left: Math.max(0, (1 - s.level) * s.limit), x: to.x, y: to.y }; },
  spots(s) {
    const top = waterTop(s), next = target(s);
    return [
      { shape: 'rect', kind: 'water', x: s.f.W / 2, y: (top + s.f.H) / 2, w: s.f.W, h: s.f.H - top, state: 'idle' },
      ...s.valves.map((v) => ({ shape: 'circle', kind: 'valve', x: v.x, y: v.y, r: 19, k: v.k, reach: REACH, state: v.k >= 1 ? 'done' : v === next ? 'next' : 'idle' })),
    ];
  },
  keep: (s) => s.valves.map((v) => ({ shape: 'rect', x: v.x, y: v.y, w: 130, h: 56 })),   // the pipe and its leaks
  bot(s, c) { return route(s.f, c.player, target(s)); },
};
