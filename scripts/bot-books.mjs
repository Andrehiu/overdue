// Balance bot, page side: "how to play this mechanic", one function per book. Every later book adds its own here.
// A play function gets the game (window.__overdue), the move the general bot chose and a per-run memory, sets o.actions.shhh
// and returns the move to make. Loaded by balance-bot.mjs.
import { tellDanger, escapeSpot, EDITOR } from '../src/night-editor.js';
import { PLANTS, inLine } from '../src/conservatory-enemies.js';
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

const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());

/**
 * The Western. Draws 0.25 s (plus a normal spread) after the hand drops; `careless` '1' never draws in half the duels, 'never' in none,
 * 'off' takes the duels out (to measure what they are worth). Never taps before that
 * (a player who watches the hand). Calls Wanted's duels in a crowd at Rowdy, dashes their shot, and walks out of The Fastest Pen's line and ink.
 */
export function playWestern(o, mv, mem, { careless = '0' } = {}) {
  const R = o.duel, p = o.player, g = o.game;
  if (!R?.duel) return mv;
  if (careless === 'off') R.duel.cfg.duels = false;
  const d = R.duel, running = ['toll', 'stepOut', 'stare', 'ring', 'now'].includes(d.state);
  if (d.t && running && mem.t !== d.t) {
    mem.t = d.t;
    R.botTap = careless === 'never' || (careless === '1' && Math.random() < 0.5) ? null : d.t.openAt + Math.max(0.15, 0.25 + 0.04 * gauss());
  }
  const near = o.enemies.filter((e) => e.type !== 'slinger' && Math.hypot(e.x - p.x, e.y - p.y) < o.stats.shhhRadius * 0.85).length;
  let want = !running && (o.noisy ? o.shhhReady() && near >= 2 : near >= 4 && p.shhhT <= 0);
  const call = d.cfg.caller === 'player' && !d.boss && d.state === 'idle' && d.armed && g.noise.n >= 0.6 && g.waveT >= 5 && o.enemies.length >= 4;
  R.botHold = call || !!R.press;
  if (call) want = !R.press; else if (R.press) want = false;
  if (R.shot && R.shot.t > R.shot.flight * 0.4 && p.dashStock > 0) { R.shot.noticed ??= Math.random() < (careless === '0' ? 0.8 : 0.4); if (R.shot.noticed) o.actions.dash = true; }
  const b = g.boss, s = b?.pen;
  if (s && (s.state === 'warnLasso' || s.state === 'warnBlot') && s.since >= 0.4) {
    if (s.state === 'warnBlot') { const x = p.x - s.tx, y = p.y - s.ty; if (Math.hypot(x, y) < s.blot + p.r + 10) mv = unit(x || 1, y); }
    else {
      const c = Math.cos(s.facing), n = Math.sin(s.facing), side = (p.y - b.y) * c - (p.x - b.x) * n;
      if (Math.abs(side) < 14 + p.r + 12) { const k = side >= 0 ? 1 : -1, free = !o.isSolid(p.x - n * k * 50, p.y + c * k * 50); mv = unit(-n * k * (free ? 1 : -1), c * k * (free ? 1 : -1)); }
    }
  }
  // Tumblepages roll with the wind, not at the player: once only a few are left (or the room drags), go and get the nearest.
  if (!running && !b && (o.enemies.length <= 3 || g.waveT > 60)) {
    let far = null, fd = 130;
    for (const e of o.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (e.type !== 'slinger' && (far ? d < fd : d > fd)) { far = e; fd = d; } }
    if (far) mv = walkTo(o, far.x, far.y) || mv;
  }
  o.actions.shhh = !!want;
  return mv;
}

/**
 * The Overgrown Conservatory. Books cut the vines by themselves, so the job is the warnings: walk out of the Snapdragon's and
 * Mantiscript's lanes, the Hedge Hog's one leg, a bursting Puff, and The Perennial's lash, roots and thorn ring (through the gap).
 * `loud` = never SHHH!, so the vines grow fastest; `careless` 'off' takes the vines out (to measure what they are worth).
 */
export function playConservatory(o, mv, mem, { loud = false, human = false, careless = '0' } = {}) {
  const p = o.player, g = o.game, lag = human ? 0.1 : 0;
  if (careless === 'off') { const v = o.vineRoom?.vines; if (v?.on) { v.on = false; v.state.fill(0); v.list.length = 0; v.blocked.set(v.walk); v.version++; } }
  const tells = [];   // [danger(x, y, r), seconds left]
  for (const e of o.enemies) {
    const w = e.w;
    if (!w || e.dead) continue;
    const lane = (len, width) => (x, y, r) => inLine(w.x, w.y, w.angle, len, width, { x, y, r }, 1);
    if ((w.state === 'warn' && w.type === 'snapdragon') || w.state === 'unfold') { if (w.t >= 0.3 + lag) tells.push([lane(w.reach, w.width + 6), w.dur - w.t]); }
    else if (w.type === 'hog' && (w.state === 'curl' || w.state === 'roll')) { if (w.state === 'roll' || w.t >= 0.3 + lag) tells.push([lane(PLANTS.hog.trigger + 60, w.r * 2 + 6), 0.7]); }
    else if (w.type === 'puff' && w.state === 'warn') { if (w.t >= 0.25 + lag) tells.push([(x, y, r) => Math.hypot(x - w.x, y - w.y) <= w.cloudR + r, w.dur - w.t + PLANTS.puff.spread]); }
  }
  const b = g.boss?.pn, h = b?.hazard;
  if (h && (b.state === 'attack' || (b.state === 'warn' && b.t >= PLANTS.boss.react + lag))) {
    if (b.attack === 'lash') tells.push([(x, y, r) => inLine(h.x, h.y, h.angle, h.len, h.width + 8, { x, y, r }, 1), 0.6]);
    else if (b.attack === 'seeds') tells.push([(x, y, r) => h.spots.some((q) => Math.hypot(x - q.x, y - q.y) <= q.r + r), 0.8]);
    else tells.push([(x, y, r) => {
      const d = Math.hypot(x - h.x, y - h.y), off = Math.atan2(y - h.y, x - h.x) - h.gapAngle;
      return d > (b.state === 'attack' ? h.r - 30 : 20) && d < h.to + r && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > h.gapHalf * 0.6;
    }, 1.6]);
  }
  const danger = (x, y, r) => tells.some(([f]) => f(x, y, r));
  if (danger(p.x, p.y, p.r + 2)) {
    if (!mem.flee || danger(mem.flee.x, mem.flee.y, p.r)) {
      const env = { player: p, playerSpeed: o.stats.speed, W: o.W, H: o.H, free: (x, y) => !o.isSolid(x, y) };
      const left = Math.min(...tells.map((t) => t[1]));
      mem.flee = escapeSpot(danger, env, left) || escapeSpot(danger, env, 3);
    }
    if (mem.flee) mv = walkTo(o, mem.flee.x, mem.flee.y) || unit(mem.flee.x - p.x, mem.flee.y - p.y);
  } else {
    mem.flee = null;
    if (tells.length && danger(p.x + mv.x * 30, p.y + mv.y * 30, p.r + 4)) mv = { x: 0, y: 0 };
  }
  // A Snapdragon never comes to you: once only they are left, go to the nearest, staying out of its reach.
  if (!tells.length && !b && o.enemies.length && o.enemies.every((e) => e.type === 'snapdragon')) {
    let best = null, bd = Infinity;
    for (const e of o.enemies) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < bd) { best = e; bd = d; } }
    if (bd > 100) mv = walkTo(o, best.x, best.y) || unit(best.x - p.x, best.y - p.y);
  }
  const near = o.enemies.filter((e) => e.type !== 'root' && Math.hypot(e.x - p.x, e.y - p.y) < o.stats.shhhRadius * 0.85).length;
  o.actions.shhh = !loud && (o.noisy ? o.shhhReady() && near >= 2 : near >= 4 && p.shhhT <= 0);
  return mv;
}

const PLAY = { nightshift: playNightShift, sunken: playSunken, western: playWestern, conservatory: playConservatory };
export const playFor = (wing) => PLAY[bookOf(wing)?.id] || null;
