// The Night Shift's special room, "Closing time": pick up four returned books and walk each to its glowing gap on the shelves. Pure.
import { dist, freeCells, pickSpot, route } from './place.js';

// carry: walking speed with a book in your arms.
const TIERS = { 1: { limit: 72, carry: 0.82 }, 2: { limit: 68, carry: 0.75 } };
const REACH = 24;

/** A gap is a free cell beside a shelf; `sx, sy` point at the shelf. */
function gapIn(f, rng, box, avoid) {
  const beside = (c) => [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([u, v]) => { const x = c.x + u * f.cell, y = c.y + v * f.cell; return x > 0 && x < f.W && y > 0 && y < f.H && f.solid(x, y); });
  const spot = pickSpot(f, rng, box, avoid, 120, beside);
  const side = beside(spot) || [0, -1];
  return { ...spot, sx: side[0], sy: side[1] };
}

const nearest = (list, p) => list.reduce((a, b) => (dist(b, p) < dist(a, p) ? b : a));
const target = (s) => (s.carry ? s.carry.gap : nearest(s.books.filter((b) => !b.placed), s.at));

export default {
  id: 'closing', book: 'nightshift', title: 'Closing time', line: 'Carry each returned book across to its glowing gap.', won: 'SHELVED!',
  create(rng, f, tier = 1) {
    // All the books lie at one end of the room and all the gaps are at the other, so every one is a walk across it.
    const ends = [[0.1, 0, 0.22, 1], [0.78, 0, 0.9, 1]], side = rng.int(0, 1), spots = [], books = [];
    for (let i = 0; i < 4; i++) {
      const at = pickSpot(f, rng, ends[side], spots, 90); spots.push(at);
      const gap = gapIn(f, rng, ends[1 - side], spots); spots.push(gap);
      books.push({ x: at.x, y: at.y, gap, placed: false });
    }
    return { f, tier, t: 0, ...TIERS[tier], over: false, books, carry: null, at: { ...f.spawn } };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt; s.at = { x: c.player.x, y: c.player.y };
    if (!s.carry) {
      s.carry = s.books.find((b) => !b.placed && dist(b, s.at) < REACH) || null;
      if (s.carry) ev.push({ type: 'sound', name: 'click' });
    } else if (dist(s.carry.gap, s.at) < REACH) {
      s.carry.placed = true;
      ev.push({ type: 'sound', name: 'pickup' }, { type: 'burst', x: s.carry.gap.x, y: s.carry.gap.y });
      s.carry = null;
    }
    if (s.books.every((b) => b.placed)) { s.over = true; ev.push({ type: 'done' }); }
    else if (s.t >= s.limit) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  playerSpeed: (s) => (s.carry ? TIERS[s.tier].carry : 1),
  draw(s, ctx, { lit, spots }) {
    for (const p of spots) {
      const x = p.x - p.w / 2, y = p.y - p.h / 2;
      if (!lit) { ctx.fillStyle = p.kind === 'book' ? '#8fb8ff' : '#2b4a63'; ctx.fillRect(x, y, p.w, p.h); }
      else if (p.kind === 'book') { ctx.beginPath(); ctx.moveTo(x + 4, y); ctx.lineTo(x + 4, y + p.h); ctx.moveTo(p.x - 1, p.y - 4); ctx.lineTo(x + p.w - 3, p.y - 4); ctx.stroke(); }
    }
  },
  goal(s) {
    const n = s.books.filter((b) => b.placed).length, to = n < 4 ? target(s) : s.at;
    return { n, of: 4, left: Math.max(0, s.limit - s.t), x: to.x, y: to.y };
  },
  spots(s) {
    const out = [];
    for (const b of s.books) {
      const g = b.gap;
      out.push({ shape: 'rect', kind: 'gap', x: g.x + g.sx * 13, y: g.y + g.sy * 13, w: g.sx ? 12 : 28, h: g.sy ? 12 : 28, state: b.placed ? 'done' : s.carry === b ? 'next' : 'idle' });
      if (!b.placed && s.carry !== b) out.push({ shape: 'rect', kind: 'book', x: b.x, y: b.y, w: 20, h: 26, state: s.carry ? 'idle' : 'next' });
    }
    if (s.carry) out.push({ shape: 'rect', kind: 'book', x: s.at.x, y: s.at.y - 30, w: 14, h: 17, state: 'held' });
    return out;
  },
  bot(s, c) { return route(s.f, c.player, target(s)); },
};
