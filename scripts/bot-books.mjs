// Balance bot, page side: "how to play this mechanic", one function per book. Every later book adds its own here.
// A play function gets the game (window.__overdue), the move the general bot chose and a per-run memory, sets o.actions.shhh
// and returns the move to make. Loaded by balance-bot.mjs.
import { tellDanger, escapeSpot, EDITOR } from '../src/night-editor.js';
import { bookOf } from '../src/books.js';

const CELL = 30;
const unit = (x, y) => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d }; };

/** First step of the shortest walk to (tx, ty) around shelves (flood fill back from the target), or null. */
export function walkTo(o, tx, ty) {
  const cols = Math.round(o.W / CELL), rows = Math.round(o.H / CELL), p = o.player;
  const at = (x, y) => Math.max(0, Math.min(rows - 1, Math.floor(y / CELL))) * cols + Math.max(0, Math.min(cols - 1, Math.floor(x / CELL)));
  const start = at(p.x, p.y), goal = at(tx, ty);
  if (start === goal) return unit(tx - p.x, ty - p.y);
  const next = new Int32Array(cols * rows).fill(-1), queue = [goal];
  next[goal] = goal;
  for (let k = 0; k < queue.length && next[start] < 0; k++) {
    const i = queue[k], a = i % cols, b = (i / cols) | 0;
    for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
      const j = v * cols + u;
      if (u < 0 || v < 0 || u >= cols || v >= rows || next[j] >= 0 || (j !== start && o.isSolid((u + 0.5) * CELL, (v + 0.5) * CELL))) continue;
      next[j] = i; queue.push(j);
    }
  }
  const n = next[start];
  return n < 0 ? null : unit((n % cols + 0.5) * CELL - p.x, (((n / cols) | 0) + 0.5) * CELL - p.y);
}

/**
 * The Night Shift. Pick up a torn page. Walk out of the Night Editor's warnings (after a reaction time). Bank with SHHH! at Rowdy.
 * While the Editor stirs: shush it back to sleep when in trouble, otherwise let it wake (no SHHH!).
 */
export function playNightShift(o, mv, mem, { human = false, hunt = false } = {}) {
  const g = o.game, p = o.player, b = g.boss, ed = b && !b.down ? b.ed : null;
  let want = o.shhhReady() && g.noise.n >= 0.6;
  if (o.page) { mem.page = true; mv = walkTo(o, o.page.x, o.page.y) || mv; }
  if (hunt && !mem.page && !ed) want = false;   // after a loud page (the shelf's hint): hold the noise until it drops
  if (ed && ed.state !== mem.state) { mem.state = ed.state; if (ed.state.startsWith('warn')) mem.warns = (mem.warns || 0) + 1; }
  if (ed && ed.state === 'stirring' && !ed.shushed) want = o.shhhReady() && (p.hp <= 2 || o.enemies.length > 7);
  const tell = ed && ed.state.startsWith('warn') ? ed.tell : null;
  if (!tell) mem.flee = null;
  else if (ed.t >= EDITOR.react + (human ? 0.1 : 0)) {
    const danger = (x, y, r) => tellDanger(tell, x, y, r);
    if (!mem.flee && danger(p.x, p.y, p.r + 2)) {
      const env = { player: p, playerSpeed: o.stats.speed, W: o.W, H: o.H, free: (x, y) => !o.isSolid(x, y) };
      mem.flee = escapeSpot(danger, env, ed.dur - ed.t) || escapeSpot(danger, env, 3);
    }
    if (mem.flee) mv = danger(p.x, p.y, p.r + 2) ? unit(mem.flee.x - p.x, mem.flee.y - p.y) : { x: 0, y: 0 };
    else if (danger(p.x + mv.x * 30, p.y + mv.y * 30, p.r + 4)) mv = { x: 0, y: 0 };   // don't wander into it
  }
  o.actions.shhh = !!want;
  return mv;
}

/**
 * The Sunken Stacks. Walk out of Old Inkmaw's warnings (people miss some). Bank with SHHH! while the water is up, or when crowded.
 * `loud` = a player who never SHHHs, for comparing time spent in the water. mem.wet / mem.frames = decisions taken standing in water.
 */
export function playSunken(o, mv, mem, { loud = false } = {}) {
  const p = o.player, t = o.noiseTide?.(), out = o.inkEscape?.();
  if (out) { out.tell.noticed ??= Math.random() < 0.8; if (out.tell.noticed) mv = { x: out.x, y: out.y }; }
  mem.frames = (mem.frames || 0) + 1;
  if (t) { const i = Math.floor(p.y / t.cell) * t.cols + Math.floor(p.x / t.cell); if (t.depth[i] && t.depth[i] <= t.level) mem.wet = (mem.wet || 0) + 1; }
  o.actions.shhh = !loud && o.shhhReady() && ((t?.level || 0) > 0 || o.enemies.filter((e) => Math.hypot(e.x - p.x, e.y - p.y) < o.stats.shhhRadius * 0.85).length >= 2);
  return mv;
}

const PLAY = { nightshift: playNightShift, sunken: playSunken };
export const playFor = (wing) => PLAY[bookOf(wing)?.id] || null;
