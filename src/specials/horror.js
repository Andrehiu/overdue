// The Horror's special room, "Don't wake it": cross the dark room by three candles. No throwing; every loud thing wakes something. Pure.
import { dist, pickSpot, route } from './place.js';

// wakes: this many and it is over. boards: creaking floorboards.
const TIERS = { 1: { limit: 65, hold: 2, wakes: 5, boards: 8 }, 2: { limit: 55, hold: 2.5, wakes: 4, boards: 13 } };
export const REACH = 36, BOARD = 20;
const LOUD = ['dash', 'kill', 'shhh'];

const onBoard = (s, p, pad = 0) => s.boards.find((b) => Math.abs(b.x - p.x) < BOARD + pad && Math.abs(b.y - p.y) < BOARD / 2 + pad) || null;
const target = (s) => s.candles.find((v) => v.k < 1) || s.at;

export default {
  id: 'candles', book: 'horror', title: "Don't wake it", line: 'Light three candles. Every loud thing wakes something.',
  quiet: true, throws: false,   // the glue holds the room's monsters back until the room fails, and the player's throws
  create(rng, f, tier = 1) {
    const T = TIERS[tier], candles = [], boards = [];
    for (const box of [[0.04, 0.3, 0.24, 1], [0.4, 0, 0.64, 0.45], [0.74, 0, 0.96, 0.7]]) candles.push({ ...pickSpot(f, rng, box, candles, 150), k: 0 });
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
  goal(s) { const to = target(s); return { n: s.candles.filter((v) => v.k >= 1).length, of: 3, left: Math.max(0, s.limit - s.t), x: to.x, y: to.y }; },
  spots(s) {
    const next = target(s);
    return [
      ...s.boards.map((b) => ({ shape: 'rect', kind: 'board', x: b.x, y: b.y, w: BOARD * 2, h: BOARD, state: s.on === b ? 'held' : 'idle' })),
      ...s.candles.map((v) => ({ shape: 'circle', kind: 'candle', x: v.x, y: v.y, r: 9, k: v.k, reach: REACH, light: v.k >= 1 ? 90 : v === next ? 50 : 0, state: v.k >= 1 ? 'done' : v === next ? 'next' : 'idle' })),
    ];
  },
  bot(s, c) { return route(s.f, c.player, target(s), (x, y) => !!onBoard(s, { x, y }, 9)); },
};
