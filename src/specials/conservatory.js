// The Overgrown Conservatory's special room, "Prune the heart": cut three buds of one big root while its vines grow across the floor. Pure.
import { dist, pickSpot, route } from './place.js';
import { TAU } from '../util.js';

// cut: seconds at a bud. grow: seconds for a vine to reach its bud. wither: how fast a half-cut bud closes again.
const TIERS = { 1: { limit: 65, cut: 3, grow: 14, wither: 0, slow: 0.45 }, 2: { limit: 60, cut: 3.5, grow: 10, wither: 0.45, slow: 0.4 } };
export const REACH = 40;
const PACE = 0.52;   // walking speed among the leaves
const PATCH = 24, SWAY = 14;

const next = (s) => s.buds.find((b) => b.k < 1) || null;
const budAt = (s, b) => ({ x: b.x + Math.cos(s.t * 1.3 + b.phase) * SWAY, y: b.y + Math.sin(s.t * 1.7 + b.phase) * SWAY });
/** The patches of one vine that have grown: from the root towards its bud. */
function patches(s, b) {
  if (b.k >= 1) return [];
  const d = dist(s.root, b), n = Math.floor(d / (PATCH * 1.6)), grown = Math.min(1, s.t / s.grow);
  const out = [];
  for (let i = 1; i < n && i / n <= grown; i++) {
    const u = i / n, bend = Math.sin(u * Math.PI * 2 + b.phase) * 34;
    out.push({ x: s.root.x + (b.x - s.root.x) * u - ((b.y - s.root.y) / d) * bend, y: s.root.y + (b.y - s.root.y) * u + ((b.x - s.root.x) / d) * bend });
  }
  return out;
}
const tangled = (s, x, y) => s.buds.some((b) => patches(s, b).some((p) => Math.hypot(p.x - x, p.y - y) < PATCH));

export default {
  id: 'heart', book: 'conservatory', title: 'Prune the heart', line: 'Cut the three buds. Vines slow you down.', won: 'PRUNED!',
  create(rng, f, tier = 1) {
    const root = { x: f.W / 2, y: f.H * 0.42 }, buds = [];
    // Far left high, far right low, then back left low: the walk crosses the root's vines.
    for (const box of [[0.05, 0, 0.16, 0.35], [0.76, 0.52, 0.86, 0.7], [0.05, 0.56, 0.16, 0.72]]) buds.push({ ...pickSpot(f, rng, box, buds, 130), k: 0, phase: rng.next() * TAU });
    return { f, tier, t: 0, over: false, ...TIERS[tier], root, buds };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt;
    const b = next(s);
    if (dist(budAt(s, b), c.player) < REACH) b.k = Math.min(1, b.k + dt / s.cut + 1e-9);
    else b.k = Math.max(0, b.k - (dt * s.wither) / s.cut);
    if (b.k >= 1) ev.push({ type: 'sound', name: 'hit' }, { type: 'burst', ...budAt(s, b), colors: ['#a8e6a0', '#ffffff'] });
    if (!next(s)) { s.over = true; ev.push({ type: 'done' }); }
    else if (s.t >= s.limit) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  playerSpeed: (s, x, y) => (tangled(s, x, y) ? s.slow : PACE),
  goal(s) {
    const b = next(s), to = b ? budAt(s, b) : s.root;
    return { n: s.buds.filter((x) => x.k >= 1).length, of: 3, left: Math.max(0, s.limit - s.t), x: to.x, y: to.y };
  },
  spots(s) {
    const n = next(s);
    return [
      { shape: 'circle', kind: 'root', x: s.root.x, y: s.root.y, r: 34, ring: false, state: 'idle' },
      ...s.buds.flatMap((b) => patches(s, b).map((p) => ({ shape: 'circle', kind: 'vine', x: p.x, y: p.y, r: PATCH, ring: false, state: 'idle' }))),
      ...s.buds.map((b) => ({ shape: 'circle', kind: 'bud', ...budAt(s, b), r: 15, k: b.k, reach: REACH, state: b.k >= 1 ? 'done' : b === n ? 'next' : 'idle' })),
    ];
  },
  draw(s, ctx, { lit, spots }) {
    if (!lit) {   // the stems, root to bud
      ctx.strokeStyle = '#3f7a46'; ctx.lineWidth = 7;
      for (const b of s.buds) if (b.k < 1) { const to = budAt(s, b); ctx.beginPath(); ctx.moveTo(s.root.x, s.root.y); ctx.quadraticCurveTo((s.root.x + to.x) / 2 + 30, (s.root.y + to.y) / 2 - 30, to.x, to.y); ctx.stroke(); }
    }
    for (const p of spots) {
      if (!lit) { ctx.fillStyle = p.kind === 'vine' ? 'rgba(70,140,80,0.55)' : p.kind === 'root' ? '#2f5c38' : '#8fd08a'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); continue; }
      ctx.beginPath();
      if (p.kind === 'vine') { ctx.moveTo(p.x - 12, p.y + 8); ctx.quadraticCurveTo(p.x, p.y - 16, p.x + 12, p.y + 6); }
      else for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; ctx.moveTo(p.x, p.y); ctx.quadraticCurveTo(p.x + Math.cos(a - 0.5) * p.r, p.y + Math.sin(a - 0.5) * p.r, p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r); }
      ctx.stroke();
    }
  },
  bot(s, c) { const b = next(s); return b ? route(s.f, c.player, budAt(s, b)) : s.root; },
};
