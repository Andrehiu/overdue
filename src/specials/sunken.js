// The Sunken Stacks' special room, "Bail out": hold three valves for 3 s each while the water rises. Pure.
import { dist, pickSpot, route } from './place.js';

// limit: seconds for the water to reach the top (each closed valve pushes it back). decay: how fast a valve springs open again.
const TIERS = { 1: { limit: 48, decay: 0.3, back: 0.2 }, 2: { limit: 42, decay: 0.8, back: 0.16 } };
export const HOLD = 3, REACH = 40, WADE = 0.65;
const TALL = 0.75;   // share of the room's height the water can cover

const waterTop = (s) => s.f.H * (1 - TALL * s.level);
const open = (s) => s.valves.filter((v) => v.k < 1);
const target = (s) => { const list = open(s); return list.length ? list.reduce((a, b) => (b.k - dist(b, s.at) / 4000 > a.k - dist(a, s.at) / 4000 ? b : a)) : s.at; };

export default {
  id: 'bail', book: 'sunken', title: 'Bail out', line: 'Hold each valve 3 seconds. The water is rising.',
  create(rng, f, tier = 1) {
    const valves = [];
    for (const box of [[0.04, 0, 0.3, 0.7], [0.36, 0, 0.64, 0.5], [0.7, 0, 0.96, 0.7]]) valves.push({ ...pickSpot(f, rng, box, valves, 160), k: 0 });
    return { f, tier, t: 0, over: false, level: 0, ...TIERS[tier], valves, at: { ...f.spawn } };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt; s.at = { x: c.player.x, y: c.player.y };
    s.level = Math.min(1, s.level + dt / s.limit);
    for (const v of open(s)) {
      if (dist(v, s.at) < REACH) v.k = Math.min(1, v.k + dt / HOLD + 1e-9);
      else v.k = Math.max(0, v.k - (dt * s.decay) / HOLD);
      if (v.k >= 1) { s.level = Math.max(0, s.level - s.back); ev.push({ type: 'sound', name: 'pickup' }, { type: 'burst', x: v.x, y: v.y }); }
    }
    if (!open(s).length) { s.over = true; ev.push({ type: 'done' }); }
    else if (s.level >= 1) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  playerSpeed: (s, x, y) => (y > waterTop(s) ? WADE : 1),
  goal(s) { const to = target(s); return { n: 3 - open(s).length, of: 3, left: Math.max(0, (1 - s.level) * s.limit), x: to.x, y: to.y }; },
  spots(s) {
    const top = waterTop(s), next = target(s);
    return [
      { shape: 'rect', kind: 'water', x: s.f.W / 2, y: (top + s.f.H) / 2, w: s.f.W, h: s.f.H - top, state: 'idle' },
      ...s.valves.map((v) => ({ shape: 'circle', kind: 'valve', x: v.x, y: v.y, r: 19, k: v.k, reach: REACH, state: v.k >= 1 ? 'done' : v === next ? 'next' : 'idle' })),
    ];
  },
  bot(s, c) { return route(s.f, c.player, target(s)); },
};
