// The Sunken Stacks' special room, "Bail out": hold three valves for 3 s each while the water rises. Pure.
import { dist, pickSpot, route } from './place.js';
import { TAU } from '../util.js';

// limit: seconds for the water to reach the top (each closed valve pushes it back). decay: how fast a valve springs open again.
const TIERS = { 1: { limit: 60, decay: 0.3, back: 0.08 }, 2: { limit: 54, decay: 0.8, back: 0.06 } };
export const HOLD = 3, REACH = 40, SLICK = 0.56, WADE = 0.43;   // walking speed on the wet floor, and in the water
const TALL = 0.8;   // share of the room's height the water can cover

const waterTop = (s) => s.f.H * (1 - TALL * s.level);
const open = (s) => s.valves.filter((v) => v.k < 1);
const target = (s) => open(s)[0] || s.at;   // one after the other: the pipe runs left, right, left

export default {
  id: 'bail', book: 'sunken', title: 'Bail out', line: 'Hold each valve 3 seconds. The water is rising.', won: 'BAILED OUT!',
  create(rng, f, tier = 1) {
    const valves = [];
    // Low left, low right, high left: each walk goes through the middle of the room, and the low ones are soon under water.
    for (const box of [[0.03, 0.56, 0.15, 0.72], [0.85, 0.56, 0.97, 0.72], [0.03, 0, 0.15, 0.35]]) valves.push({ ...pickSpot(f, rng, box, valves, 160), k: 0 });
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
  draw(s, ctx, { lit, spots }) {
    for (const p of spots) {
      if (p.kind === 'water') {
        if (!lit) { ctx.fillStyle = 'rgba(60,130,215,0.55)'; ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, p.h); }
        else { ctx.fillStyle = '#4f8fe0'; ctx.fillRect(p.x - p.w / 2, p.y - p.h / 2, p.w, 4); }
      } else if (!lit) { ctx.fillStyle = '#35566a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
      else { ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI, c = Math.cos(a) * p.r, v = Math.sin(a) * p.r; ctx.moveTo(p.x - c, p.y - v); ctx.lineTo(p.x + c, p.y + v); } ctx.stroke(); }
    }
  },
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
