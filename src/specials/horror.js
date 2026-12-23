// The Horror's special room, "Don't wake it": cross the dark room by three candles. No throwing; every loud thing wakes something. Pure.
import { dist, pickSpot, route } from './place.js';
import { TAU } from '../util.js';

// wakes: this many and it is over. boards: creaking floorboards.
const TIERS = { 1: { limit: 72, hold: 2, wakes: 5, boards: 8 }, 2: { limit: 68, hold: 2.5, wakes: 4, boards: 13 } };
export const TIPTOE = 0.49;   // walking speed while you creep about in the dark
export const REACH = 36, BOARD = 20;
const LOUD = ['dash', 'kill', 'shhh'];

const onBoard = (s, p, pad = 0) => s.boards.find((b) => Math.abs(b.x - p.x) < BOARD + pad && Math.abs(b.y - p.y) < BOARD / 2 + pad) || null;
const target = (s) => s.candles.find((v) => v.k < 1) || s.at;

export default {
  id: 'candles', book: 'horror', title: "Don't wake it", line: 'Creep to three candles. Every loud thing wakes something.', won: 'STILL ASLEEP!',
  quiet: true, throws: false,   // the glue holds the room's monsters back until the room fails, and the player's throws
  create(rng, f, tier = 1) {
    const T = TIERS[tier], candles = [], boards = [];
    // Far left, far right, then back to the other end: a long way, and none of it starts beside you.
    for (const box of [[0.03, 0.55, 0.12, 1], [0.88, 0, 0.97, 0.65], [0.03, 0, 0.15, 0.35]]) candles.push({ ...pickSpot(f, rng, box, candles, 150), k: 0 });
    for (let i = 0; i < T.boards; i++) boards.push(pickSpot(f, rng, [0.08, 0, 0.92, 1], [...candles, ...boards, f.spawn], 80));
    return { f, tier, t: 0, over: false, ...T, max: T.wakes, woke: 0, candles, boards, on: null, quietT: 0, at: { ...f.spawn } };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt; s.at = { x: c.player.x, y: c.player.y }; s.quietT = Math.max(0, s.quietT - dt);
    const board = onBoard(s, s.at), creak = board && board !== s.on;
    s.on = board;
    const loud = creak || (c.heard || []).some((h) => LOUD.includes(h.kind));
    if (loud && s.quietT <= 0) {   // one wake per racket: a dash across a board is one noise, not two
      s.quietT = 1.2; s.woke++;
      ev.push({ type: 'sound', name: 'ring' }, { type: 'spawn', cost: 2 }, { type: 'noise', v: 0.08 }, { type: 'float', x: s.at.x, y: s.at.y - 30, text: creak ? 'CREAK!' : 'It heard that.' });
    }
    const v = s.candles.find((x) => x.k < 1);
    if (dist(v, s.at) < REACH) v.k = Math.min(1, v.k + dt / s.hold + 1e-9); else v.k = Math.max(0, v.k - dt / s.hold / 2);
    if (v.k >= 1) ev.push({ type: 'sound', name: 'pickup' }, { type: 'burst', x: v.x, y: v.y, colors: ['#cfe8ff', '#ffffff'] });
    if (s.candles.every((x) => x.k >= 1)) { s.over = true; ev.push({ type: 'done' }); }
    else if (s.woke >= s.max || s.t >= s.limit) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  playerSpeed: () => TIPTOE,
  // A candle is a stick with a flame; a squeaky board is a split plank with jagged ends and two nails.
  draw(s, ctx, { lit, spots }) {
    for (const p of spots) {
      const { x, y } = p;
      if (p.kind === 'board') {
        const w = p.w / 2, h = p.h / 2;
        ctx.beginPath(); ctx.moveTo(x - w, y - h); ctx.lineTo(x + w - 4, y - h); ctx.lineTo(x + w + 3, y - h / 3); ctx.lineTo(x + w - 5, y + h / 4); ctx.lineTo(x + w, y + h);
        ctx.lineTo(x - w + 5, y + h); ctx.lineTo(x - w - 3, y + h / 3); ctx.lineTo(x - w + 5, y - h / 4); ctx.closePath();
        if (!lit) { ctx.fillStyle = 'rgba(160,122,92,0.75)'; ctx.fill(); continue; }
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x - w + 9, y + 1); ctx.lineTo(x - 5, y - 3); ctx.lineTo(x + 2, y + 3); ctx.lineTo(x + w - 9, y - 1); ctx.stroke();
        for (const u of [-w + 8, w - 8]) { ctx.beginPath(); ctx.arc(x + u, y - h + 5, 1.5, 0, TAU); ctx.stroke(); }
      } else if (!lit) { ctx.fillStyle = '#e8eefc'; ctx.fillRect(x - 5, y - 6, 10, 18); }
      else {
        ctx.strokeRect(x - 5, y - 6, 10, 18);
        ctx.beginPath(); ctx.moveTo(x - 10, y + 12); ctx.lineTo(x + 10, y + 12); ctx.moveTo(x, y - 6);
        if (p.state === 'done') { ctx.quadraticCurveTo(x + 8, y - 13, x, y - 22); ctx.quadraticCurveTo(x - 8, y - 13, x, y - 6); } else ctx.lineTo(x, y - 11);
        ctx.stroke();
      }
    }
  },
  goal(s) { const to = target(s); return { n: s.candles.filter((v) => v.k >= 1).length, of: 3, left: Math.max(0, s.limit - s.t), x: to.x, y: to.y }; },
  spots(s) {
    const next = target(s);
    return [
      ...s.boards.map((b) => ({ shape: 'rect', kind: 'board', ring: false, x: b.x, y: b.y, w: BOARD * 2, h: BOARD, state: s.on === b ? 'held' : 'idle' })),
      ...s.candles.map((v) => ({ shape: 'circle', kind: 'candle', x: v.x, y: v.y, r: 14, k: v.k, reach: REACH, light: v.k >= 1 ? 90 : v === next ? 50 : 0, state: v.k >= 1 ? 'done' : v === next ? 'next' : 'idle' })),
    ];
  },
  bot(s, c) { return route(s.f, c.player, target(s), (x, y) => !!onBoard(s, { x, y }, 9)); },
};
