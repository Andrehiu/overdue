// The Western's special room, "The train robbery": a train rolls across the upper middle of the room, clear of thumbs and buttons; break three couplings before one gets away. Pure.
import { dist, route } from './place.js';
import { CELL } from '../arena.js';
import { TAU } from '../util.js';

// limit: when the last coupling reaches the far wall. hold: seconds beside a coupling to break it. decay: how fast it closes up again.
const TIERS = { 1: { limit: 68, hold: 2.5, decay: 0 }, 2: { limit: 64, hold: 3.2, decay: 0.4 } };
export const REACH = 52;
const EDGE = 24;

const xOf = (s, i) => s.f.W + 40 + i * s.gap - s.speed * s.t;
const couplingAt = (s, i) => ({ x: xOf(s, i), y: s.lane });
const onScreen = (s, i) => xOf(s, i) < s.f.W - EDGE;
const first = (s) => s.links.findIndex((k) => k < 1);
const stand = (s, i) => ({ x: Math.max(EDGE, Math.min(s.f.W - EDGE, xOf(s, i))), y: s.lane + 34 });   // from below
/** The track: a cell centre about a third of the way down. */
const laneY = (H) => (Math.floor((H * 0.36) / CELL) + 0.5) * CELL;

export default {
  id: 'train', book: 'western', title: 'The train robbery', line: 'Stay by a coupling to break it. None may get away.', won: 'TRAIN ROBBED!',
  band: (H) => [laneY(H) - CELL * 1.5, laneY(H) + CELL * 2],   // no shelf stands on the track or just under it
  create(rng, f, tier = 1) {
    const T = TIERS[tier], gap = f.W * 0.45;
    return { f, tier, t: 0, over: false, ...T, gap, speed: (f.W + 40 - EDGE + 2 * gap) / T.limit, lane: laneY(f.H), links: [0, 0, 0] };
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
  draw(s, ctx, { lit, spots }) {
    if (!lit) { ctx.fillStyle = 'rgba(143,134,184,0.4)'; for (const u of [-14, 12]) ctx.fillRect(0, s.lane + u, s.f.W, 3); }   // the rails
    for (const p of spots) {
      const { x, y } = p;
      if (p.kind === 'car') {
        if (!lit) { ctx.fillStyle = '#6a5f92'; ctx.fillRect(x - p.w / 2, y - p.h / 2, p.w, p.h); continue; }
        ctx.strokeRect(x - p.w / 2, y - p.h / 2, p.w, p.h);
        ctx.beginPath(); for (const u of [-0.32, -0.16, 0.16, 0.32]) { ctx.moveTo(x + u * p.w + 7, y + p.h / 2); ctx.arc(x + u * p.w, y + p.h / 2, 7, 0, TAU); } ctx.stroke();
      } else if (!lit) { ctx.fillStyle = '#59708a'; ctx.beginPath(); ctx.arc(x, y, p.r, 0, TAU); ctx.fill(); }
      else { ctx.beginPath(); ctx.moveTo(x - 17, y); ctx.lineTo(x + 17, y); ctx.stroke(); }
    }
  },
  goal(s) {
    const i = first(s), to = i < 0 ? s.f.spawn : stand(s, i);
    return { n: s.links.filter((k) => k >= 1).length, of: 3, left: i < 0 ? 0 : Math.max(0, (xOf(s, i) - EDGE) / s.speed), x: to.x, y: to.y };
  },
  spots(s) {
    const next = first(s), out = [], car = s.gap - 34;
    for (let i = -1; i < 3; i++) out.push({ shape: 'rect', kind: 'car', x: xOf(s, i) + s.gap / 2, y: s.lane, w: car, h: 40, ring: false, state: 'idle' });
    for (let i = 0; i < 3; i++) out.push({ shape: 'circle', kind: 'coupling', x: xOf(s, i), y: s.lane, r: 12, k: s.links[i], reach: REACH, state: s.links[i] >= 1 ? 'done' : i === next ? 'next' : 'idle' });
    return out;
  },
  bot(s, c) { return route(s.f, c.player, stand(s, Math.max(0, first(s)))); },
};
