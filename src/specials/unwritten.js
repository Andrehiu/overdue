// The Unwritten's special room, "Finish the sentence": walk over the letters in order. The floor is written from one letter to the next,
// and ahead of the ink it is blank paper you wade through. Pure (draw() is only ever called by the game).
import { drawSentence } from '../art/specials-draft.js';
import { dist, pickSpot, route } from './place.js';

// ink: px of floor written per second. set: seconds on a letter. blank: walking speed off the written floor.
const TIERS = { 1: { limit: 68, word: 'THEEND', ink: 190, set: 0.8, blank: 0.45 }, 2: { limit: 65, word: 'THEEND', ink: 170, set: 1.1, blank: 0.4 } };
export const REACH = 30;
const WIDE = 56;   // half the width of a written line
const PACE = 0.77;

/** How far (x, y) is from the stretch a..b. */
function off(a, b, x, y) {
  const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - a.x - dx * t, y - a.y - dy * t);
}
const next = (s) => s.letters.find((l) => l.k < 1) || null;
/** The written lines: every finished stretch, and the one being written now as far as the ink has got. */
function lines(s) {
  const out = [];
  let from = s.f.spawn;
  for (const l of s.letters) {
    if (l.k < 1) {
      const u = Math.min(1, s.wrote / (dist(from, l) || 1));
      out.push([from, { x: from.x + (l.x - from.x) * u, y: from.y + (l.y - from.y) * u }]);
      break;
    }
    out.push([from, l]);
    from = l;
  }
  return out;
}
const written = (s, x, y) => lines(s).some(([a, b]) => off(a, b, x, y) < WIDE);

export default {
  id: 'sentence', book: 'unwritten', title: 'Finish the sentence', line: 'Walk over the letters in order. Stay on the ink.', rule: 'Letters in order', won: 'FINISHED!',
  create(rng, f, tier = 1) {
    const T = TIERS[tier], letters = [];
    // Left, right, left, right: each letter is across the room from the one before.
    for (let i = 0; i < T.word.length; i++) {
      const box = i % 2 ? [0.72, 0, 0.84, 0.7] : [0.14, 0, 0.26, 0.7];
      letters.push({ ...pickSpot(f, rng, box, letters, 90), ch: T.word[i], k: 0 });
    }
    return { f, tier, t: 0, over: false, ...T, letters, wrote: 0 };
  },
  step(s, dt, c) {
    const ev = [];
    if (s.over) return ev;
    s.t += dt; s.wrote += s.ink * dt;
    const l = next(s);
    if (dist(l, c.player) < REACH) l.k = Math.min(1, l.k + dt / s.set + 1e-9);
    else l.k = 0;
    if (l.k >= 1) { s.wrote = 0; ev.push({ type: 'sound', name: 'pickup' }, { type: 'burst', x: l.x, y: l.y, colors: ['#cfe8ff', '#ffffff'] }); }
    if (!next(s)) { s.over = true; ev.push({ type: 'done' }); }
    else if (s.t >= s.limit) { s.over = true; ev.push({ type: 'fail' }); }
    return ev;
  },
  playerSpeed: (s, x, y) => (written(s, x, y) ? PACE : s.blank),
  goal(s) {
    const l = next(s), to = l || s.letters[s.letters.length - 1];
    return { n: s.letters.filter((x) => x.k >= 1).length, of: s.letters.length, left: Math.max(0, s.limit - s.t), x: to.x, y: to.y };
  },
  spots(s) {
    const n = next(s);
    return s.letters.map((l) => ({ shape: 'circle', kind: 'letter', x: l.x, y: l.y, r: 17, ch: l.ch, k: l.k, reach: REACH, state: l.k >= 1 ? 'done' : l === n ? 'next' : 'idle' }));
  },
  draw: drawSentence,
  bot(s, c) {
    const l = next(s);
    return l ? route(s.f, c.player, l) : s.f.spawn;
  },
};
