// Book 7, The Unwritten: rules (ink.js, unwritten-enemies.js) to art (art/unwritten.js). See fit/common.js.
// Monsters: drawX(ctx, fitX(m, fig, player), env) and drawXTell with the same figure. Red = where the player's middle is hit (rules: radius + 11).
// The floor: drawFloor(ctx, sheet, fitFloor(ink, f), env). The art's cell numbers are the rules' (INK_STATES).

import { PAGE_REACH, PLAYER_R, pose } from './common.js';
export { PLAYER_R };

/** Rule state -> art state. 'split' is the game's own moment (a big Blot coming apart). */
export const MAP = {
  typo: { loose: 'loose', drift: 'drift', warn: 'warn', active: 'active' },
  pen: { idle: 'idle', aim: 'aim', strike: 'strike', lifted: 'lifted' },
  blot: { big: 'big', small: 'small', hidden: 'hidden', rise: 'rise' },
  draft: { walk: 'walk', warn: 'warn', dash: 'dash', throw: 'throw' },
};
export const ART_ONLY = { typo: ['hit', 'defeated'], pen: ['hit', 'defeated'], blot: ['split', 'hit', 'defeated'], draft: ['hit', 'defeated'] };

/** A crew of Typos is one picture: g = the group, its letters drawn where the rules have them. */
export function fitTypos(g, f, p) {
  const live = g.letters.filter((l) => !l.dead), L = f.letters ||= [];
  f.x = g.x; f.y = g.y; f.r = live[0]?.r ?? 13; f.state = MAP.typo[g.state]; f.t = g.t; f.k = g.k; f.flash = false;
  f.word = g.word; f.kind = g.state === 'loose' || g.state === 'drift' ? null : g.kind;
  L.length = g.letters.length;
  for (let i = 0; i < L.length; i++) { const l = g.letters[i], o = L[i] ||= {}; o.x = l.x; o.y = l.y; o.a = 0; o.gone = !!l.dead; o.flash = !!l.flash; }
  const line = g.line, shown = line && f.kind && f.kind !== 'BLOT';
  f.line = shown ? f.lane ||= {} : null;
  if (shown) { Object.assign(f.lane, line); if (f.kind === 'BITE') f.lane.w = f.r + (p?.r ?? PLAYER_R); }
  f.mark = g.mark; f.reach = 0;
  return f;
}
export function fitPen(m, f, p) { pose(f, m, MAP.pen[m.state]); f.from = m.from; f.to = m.to; f.width = m.width + (p?.r ?? PLAYER_R); return f; }
export function fitBlot(m, f) { pose(f, m, MAP.blot[m.state]); f.pool = m.pool; f.to = m.to; return f; }
export function fitDraft(m, f, p) {
  pose(f, m, MAP.draft[m.state]); f.copy = m.copy; f.range = m.range;
  f.half = m.copy === 'throw' ? PAGE_REACH : m.r + (p?.r ?? PLAYER_R);
  return f;
}

const GHOST_KEYS = ['state', 't', 'k', 'phase', 'word', 'at', 'gone', 'cast', 'targets', 'row', 'from', 'to', 'spin', 'borrow', 'bobA'];
/** The Ghostwriter: the rules' own fields, with every red area widened to where the player's middle is hit (rules: see stepGhost). */
export function fitGhost(m, f, p) {
  const pr = p?.r ?? PLAYER_R;
  for (const k of GHOST_KEYS) f[k] = m[k];
  f.x = m.x; f.y = m.y; f.r = m.r; f.warn = 1;
  if (m.targets) { const l = f.lots ||= []; l.length = m.targets.length; for (let i = 0; i < l.length; i++) { const a = m.targets[i], b = l[i] ||= {}; b.x = a.x; b.y = a.y; b.r = a.r + pr * 0.5; } f.targets = l; }
  f.width = m.state === 'warnStrike' || m.state === 'strike' ? m.width + pr : m.width;
  f.target = m.target ? Object.assign(f.disc ||= {}, m.target, { r: m.state === 'borrow' ? m.target.r + pr * 0.5 : m.target.r }) : null;
  f.sweep = m.sweep ? Object.assign(f.arc ||= {}, m.sweep, { bob: m.sweep.bob + pr }) : null;
  return f;
}

/** The art reads { step, k }: the rules' own arrays, so nothing is copied. */
export function fitFloor(ink, f = {}) { f.step = ink.state; f.k = ink.k; return f; }

/** No shelf where the Ghostwriter stands (books must reach him): every shelf touching the circle k {x, y, r} goes from the room. */
export function openStage(arena, k, cols, cell) {
  const over = (q) => Math.hypot(Math.max(q.x, Math.min(k.x, q.x + q.w)) - k.x, Math.max(q.y, Math.min(k.y, q.y + q.h)) - k.y) < k.r;
  const gone = arena.rects.filter(over);
  if (!gone.length) return arena;
  arena.rects = arena.rects.filter((q) => !over(q));
  for (const q of gone) for (let y = q.y + 1; y < q.y + q.h; y += cell) for (let x = q.x + 1; x < q.x + q.w; x += cell) arena.solid[Math.floor(y / cell) * cols + Math.floor(x / cell)] = 0;
  return arena;
}

/** Cells set in `mask` as few rects: runs along each row, merged with the same run above. */
export function rectsOf(mask, cols, rows, cell) {
  const out = [];
  let above = new Map();
  for (let y = 0; y < rows; y++) {
    const next = new Map();
    for (let x = 0; x < cols; x++) {
      if (!mask[y * cols + x]) continue;
      let end = x;
      while (end + 1 < cols && mask[y * cols + end + 1]) end++;
      const key = x * 1000 + end, q = above.get(key) || { x: x * cell, y: y * cell, w: (end - x + 1) * cell, h: 0 };
      q.h += cell;
      if (!above.has(key)) out.push(q);
      next.set(key, q);
      x = end;
    }
    above = next;
  }
  return out;
}
