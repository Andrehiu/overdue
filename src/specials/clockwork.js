// The Clockwork Archive's special room, "Stop the clock": three turning gears carry you; ride each to its brake before the hour strikes. Pure.
// A brake can only be pulled while it comes over the top of its gear (the marked arc). A stopped gear stays still.
import { drawClock } from '../art/specials-clock.js';
import { CELL } from '../arena.js';
import { TAU } from '../util.js';
import { route } from './place.js';

// limit: until the hour strikes. pull: seconds on the brake. spin: rad/s. slip: how fast a half-pulled brake lets go.
const TIERS = { 1: { limit: 68, pull: 4.5, spin: 0.62, slip: 0 }, 2: { limit: 74, pull: 4.6, spin: 0.62, slip: 0.25 } };
export const REACH = 34;
const RIM = 0.66;   // the brake's distance from the hub, as a share of the gear's radius
const PACE = 0.64;

const next = (s) => s.gears.find((g) => g.k < 1) || null;
const brakeAt = (g, a = g.a) => ({ x: g.x + Math.cos(a) * g.r * RIM, y: g.y + Math.sin(a) * g.r * RIM });
/** The brake is over the top half of its gear. */
const open = (g) => Math.sin(g.a) < 0;

export default {
  id: 'clock', book: 'clockwork', title: 'Stop the clock', line: 'Stand by each brake while it is at the top.', rule: 'Brake at the top', won: 'CLOCK STOPPED!',
  band: (H) => [H * 0.24, H * 0.74],   // no shelves where the gears turn
  create(rng, f, tier = 1) {
    const T = TIERS[tier], r = Math.min(f.H * 0.18, f.W * 0.11);
    // Left, right, then the middle one: the longest way round.
    const gears = [0.18, 0.77, 0.48].map((u, i) => ({ x: f.W * u, y: f.H * (i === 2 ? 0.44 : 0.52), r, dir: rng.next() < 0.5 ? -1 : 1, a: Math.PI / 2 + (rng.next() - 0.5) * 1.2 + i * 2.1, k: 0 }));
    return { f, tier, t: 0, over: false, ...T, gears };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt;
    const p = c.player;
    for (const g of s.gears) {
      if (g.k >= 1) continue;
      const turn = g.dir * s.spin * dt;
      g.a = (g.a + turn + TAU) % TAU;
      const x = p.x - g.x, y = p.y - g.y;
      if (Math.hypot(x, y) < g.r) ev.push({ type: 'push', dx: x * Math.cos(turn) - y * Math.sin(turn) - x, dy: x * Math.sin(turn) + y * Math.cos(turn) - y });
    }
    const g = next(s), b = brakeAt(g);
    if (open(g) && Math.hypot(b.x - p.x, b.y - p.y) < REACH) g.k = Math.min(1, g.k + dt / s.pull + 1e-9);
    else g.k = Math.max(0, g.k - (dt * s.slip) / s.pull);
    if (g.k >= 1) ev.push({ type: 'sound', name: 'hit' }, { type: 'burst', x: b.x, y: b.y, colors: ['#cfe8ff', '#ffffff'] });
    if (!next(s)) { s.over = true; ev.push({ type: 'done' }); }
    else if (s.t >= s.limit) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  playerSpeed: () => PACE,
  goal(s) {
    const g = next(s), to = g ? brakeAt(g) : s.gears[2];
    return { n: s.gears.filter((x) => x.k >= 1).length, of: 3, left: Math.max(0, s.limit - s.t), x: to.x, y: to.y };
  },
  spots(s) {
    const n = next(s);
    return [
      ...s.gears.map((g) => ({ shape: 'circle', kind: 'gear', x: g.x, y: g.y, r: g.r, a: g.a, ring: false, state: g.k >= 1 ? 'done' : g === n ? 'next' : 'idle' })),
      ...s.gears.map((g) => ({ shape: 'circle', kind: 'brake', ...brakeAt(g), r: 13, k: g.k, reach: REACH, state: g.k >= 1 ? 'done' : g === n && open(g) ? 'next' : 'idle' })),
    ];
  },
  keep: (s) => s.gears.map((g) => ({ shape: 'circle', x: g.x, y: g.y, r: g.r })),
  draw: drawClock,
  bot(s, c) {
    const g = next(s);
    if (!g) return s.f.spawn;
    // At the top: go to the brake, a little ahead of it. Not yet: wait beside the hub for it to come round.
    if (open(g)) return route(s.f, c.player, brakeAt(g, g.a + g.dir * s.spin * 0.25));
    return route(s.f, c.player, brakeAt(g, g.dir > 0 ? Math.PI + 0.15 : -0.15));
  },
};
