// The Western's special room, "The train robbery": a train rolls along the bottom of the room; break three couplings before one gets away. Pure.
import { dist, route } from './place.js';

// limit: when the last coupling reaches the far wall. hold: seconds beside a coupling to break it. decay: how fast it closes up again.
const TIERS = { 1: { limit: 62, hold: 2.5, decay: 0 }, 2: { limit: 55, hold: 3.2, decay: 0.4 } };
export const REACH = 52;
const EDGE = 24;

const xOf = (s, i) => s.f.W + 40 + i * s.gap - s.speed * s.t;
const couplingAt = (s, i) => ({ x: xOf(s, i), y: s.lane });
const onScreen = (s, i) => xOf(s, i) < s.f.W - EDGE;
const first = (s) => s.links.findIndex((k) => k < 1);
const stand = (s, i) => ({ x: Math.max(EDGE, Math.min(s.f.W * 0.78, xOf(s, i))), y: s.lane - 26 });   // left of the buttons

export default {
  id: 'train', book: 'western', title: 'The train robbery', line: 'Stay by a coupling to break it. None may get away.',
  create(rng, f, tier = 1) {
    const T = TIERS[tier], gap = f.W * 0.45;
    return { f, tier, t: 0, over: false, ...T, gap, speed: (f.W + 40 - EDGE + 2 * gap) / T.limit, lane: f.H - f.cell, links: [0, 0, 0] };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt;
    for (let i = 0; i < 3; i++) {
      if (s.links[i] >= 1 || !onScreen(s, i)) continue;
      if (dist(couplingAt(s, i), c.player) < REACH) s.links[i] = Math.min(1, s.links[i] + dt / s.hold + 1e-9);
      else s.links[i] = Math.max(0, s.links[i] - (dt * s.decay) / s.hold);
      if (s.links[i] >= 1) ev.push({ type: 'sound', name: 'hit' }, { type: 'burst', x: xOf(s, i), y: s.lane });
    }
    const i = first(s);
    if (i < 0) { s.over = true; ev.push({ type: 'done' }); }
    else if (xOf(s, i) <= EDGE) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  goal(s) {
    const i = first(s), to = i < 0 ? s.f.spawn : stand(s, i);
    return { n: s.links.filter((k) => k >= 1).length, of: 3, left: i < 0 ? 0 : Math.max(0, (xOf(s, i) - EDGE) / s.speed), x: to.x, y: to.y };
  },
  spots(s) {
    const next = first(s), out = [], car = s.gap - 34;
    for (let i = -1; i < 3; i++) out.push({ shape: 'rect', kind: 'car', x: xOf(s, i) + s.gap / 2, y: s.lane, w: car, h: 40, state: 'idle' });
    for (let i = 0; i < 3; i++) out.push({ shape: 'circle', kind: 'coupling', x: xOf(s, i), y: s.lane, r: 12, k: s.links[i], reach: REACH, state: s.links[i] >= 1 ? 'done' : i === next ? 'next' : 'idle' });
    return out;
  },
  bot(s, c) { return route(s.f, c.player, stand(s, Math.max(0, first(s)))); },
};
