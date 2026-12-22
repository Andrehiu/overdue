// Balance bot, page side: "how to play this mechanic", one function per book. Every later book adds its own here.
// A play function gets the game (window.__overdue), the move the general bot chose and a per-run memory, sets o.actions.shhh
// and returns the move to make. Loaded by balance-bot.mjs.
import { tellDanger, escapeSpot, EDITOR } from '../src/night-editor.js';
import { bookOf } from '../src/books.js';
import { chooseMove } from './balance-lib.mjs';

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

const WEIGHT = { boss: 2.5, golem: 1.5, coin: 0.4 };
const REACT = 0.4;                 // s before the bot answers a warning in The Horror
const RING_DODGE = 0.8;

/** Is p inside the wedge of The Quiet One's locked strike (a little wider than the rule)? */
function inWedge(q, p) {
  const d = Math.hypot(p.x - q.x, p.y - q.y);
  if (d > 74 + p.r + 8) return false;
  if (d <= q.r + p.r + 4) return true;
  let a = Math.atan2(p.y - q.y, p.x - q.x) - q.angle;
  while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2;
  return Math.abs(a) <= 0.6 + Math.asin(Math.min(1, (p.r + 6) / d));
}
const inStrip = (m, p) => {
  const along = (p.x - m.x) * m.dx + (p.y - m.y) * m.dy, side = (p.x - m.x) * -m.dy + (p.y - m.y) * m.dx;
  return along > -10 && along < m.reach + 32 && Math.abs(side) < 30;
};
/** The first of 16 directions that walks out of `danger`, trying to end farthest from (x, y). */
function wayOut(o, p, danger, x, y) {
  let best = null, bd = -1;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = { x: p.x + c * 70, y: p.y + s * 70, r: p.r };
    if (q.x < 14 || q.y < 14 || q.x > o.W - 14 || q.y > o.H - 14 || o.isSolid(p.x + c * 24, p.y + s * 24) || o.isSolid(q.x, q.y)) continue;
    const d = Math.hypot(q.x - x, q.y - y) + (danger(q) ? 0 : 1000);
    if (d > bd) { bd = d; best = { x: c, y: s }; }
  }
  return best;
}

/**
 * The Horror, three players of The Quiet One: 'quiet' (default) stays quiet and keeps away, 'loud' plays as in the other books,
 * 'lure' also brings it to the crowd. Steers by itself (the general bot's move is ignored): it has to see the floor monsters too.
 */
export function playHorror(o, _mv, memo, { style = 'quiet' } = {}) {
  if (memo.wave !== o.game.wave) { memo.wave = o.game.wave; memo.lure = null; }
  memo.lures ||= 0;
  const prev = memo.prev;
  const p = o.player, threats = [], R = o.quietRoom, q = R?.q, enemies = o.enemies;
  for (const e of enemies) if (!e.dead) threats.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: e.r, w: WEIGHT[e.type] || 1 });
  for (const h of o.hazards) threats.push({ x: h.x, y: h.y, vx: h.vx, vy: h.vy, r: h.r, w: 1.6 });
  const careful = style !== 'loud';
  if (R) for (const pr of R.props) {
    const m = pr.m;
    if (careful && pr.kind === 'squeaker' && (m.state === 'idle' || m.state === 'warn')) threats.push({ x: m.x, y: m.y, vx: 0, vy: 0, r: 50, w: 0.5 });
    if (pr.kind === 'arm' && m.state !== 'defeated' && m.state !== 'hidden') threats.push({ x: m.x + m.dx * 45, y: m.y + m.dy * 45, vx: 0, vy: 0, r: 45, w: 1.4 });
  }
  if (q && careful) threats.push({ x: q.x, y: q.y, vx: 0, vy: 0, r: style === 'lure' ? (q.state === 'reach' ? 90 : 45) : q.state === 'wander' || q.state === 'lost' ? 70 : 110, w: 2 });
  if (memo.lure) {
    if (o.game.waveT > memo.lure.until || (q && q.state === 'strike')) memo.lure = null;
    else threats.push({ x: memo.lure.x, y: memo.lure.y, vx: 0, vy: 0, r: 110, w: 2.5 });
  }
  const rings = o.rings.filter((g) => { if (g.friendly) return false; if (g.noticed === undefined) g.noticed = Math.random() < RING_DODGE; return g.noticed; });
  const stamps = (o.stamps || []).map((m) => ({ x: m.x, y: m.y, r: o.stampR }));
  let mv = chooseMove({ x: p.x, y: p.y, threats, rings, stamps, tethers: o.tethers(), puddles: [], hug: 0, pull: null, isSolid: o.isSolid, W: o.W, H: o.H, prev });
  let nearest = null, nd = Infinity, close = 0, danger = false;
  for (const t of threats) {
    if (t.w !== 1.6 && t.r >= 45) continue;   // soft threats: keep away, never a reason to dash
    const d = Math.hypot(t.x - p.x, t.y - p.y) - (t.r || 0);
    if (d < nd) { nd = d; nearest = t; }
    if (t.w !== 1.6 && d < o.stats.shhhRadius * 0.85) close++;
    const towards = (t.vx || 0) * (p.x - t.x) + (t.vy || 0) * (p.y - t.y) > 0;
    if (t.w === 1.6 ? d < 34 && towards : d < p.r + 14) danger = true;
  }
  for (const g of rings) if (Math.abs(Math.hypot(g.x - p.x, g.y - p.y) - g.r) < g.width / 2 + p.r + 14) danger = true;
  if (!mv.x && !mv.y && nearest && nd < 90) { const d = Math.hypot(p.x - nearest.x, p.y - nearest.y) || 1; mv = { x: (p.x - nearest.x) / d, y: (p.y - nearest.y) / d }; }
  // Warnings come first: walk out of them.
  if (q && q.state === 'reach' && q.t > REACT && inWedge(q, p)) mv = wayOut(o, p, (s) => inWedge(q, s), q.x, q.y) || mv;
  else if (R) for (const pr of R.props) if (pr.kind === 'arm' && (pr.m.state === 'grab' || (pr.m.state === 'warn' && pr.m.t > REACT)) && inStrip(pr.m, p)) { mv = wayOut(o, p, (s) => inStrip(pr.m, s), pr.m.x, pr.m.y) || mv; break; }
  // Mort: books can't hurt him, so go beside him and dash (noise), then get clear before the blow lands.
  const mort = enemies.find((e) => e.ward && !e.dead);
  if (mort) {
    const m = mort.m, d = Math.hypot(mort.x - p.x, mort.y - p.y) || 1, open = m.guard <= 0 && m.baited <= 0 && (m.state === 'idle' || m.state === 'untouched');
    if (open && !danger) {
      mv = { x: (mort.x - p.x) / d, y: (mort.y - p.y) / d };
      if (d < 120) { if (p.dashStock > 0 && p.dashT <= 0) { mv = { x: -mv.y, y: mv.x }; o.actions.dash = true; } else if (o.shhhReady()) o.actions.shhh = true; }
    } else if ((m.baited > 0 || m.state === 'scared') && d < 130) mv = { x: (p.x - mort.x) / d, y: (p.y - mort.y) / d };
    if (m.state === 'warnCape' && m.t > REACT && d < 130) mv = wayOut(o, p, (s) => Math.hypot(s.x - mort.x, s.y - mort.y) < 126, mort.x, mort.y) || mv;
    if (m.state === 'warnQuill' && m.t > REACT) { const lane = (s) => [-0.34, 0, 0.34].some((k) => { const c = Math.cos(m.aim + k), n = Math.sin(m.aim + k), al = (s.x - mort.x) * c + (s.y - mort.y) * n; return al > 0 && al < 330 && Math.abs((s.x - mort.x) * -n + (s.y - mort.y) * c) < 30; }); if (lane(p)) mv = wayOut(o, p, lane, mort.x, mort.y) || mv; }
  }
  if (danger && p.dashStock > 0 && p.dashT <= 0 && p.inv <= 0 && (mv.x || mv.y)) o.actions.dash = true;
  const noise = o.game.noise;
  if (style === 'loud') { if (o.noisy ? o.shhhReady() && (close >= 2 || danger) : close >= 4 && p.shhhT <= 0) o.actions.shhh = true; }
  else if (style === 'quiet') { if (close >= 4 && o.shhhReady()) o.actions.shhh = true; }   // only when swamped
  else {
    // lure: SHHH! beside a crowd while The Quiet One is free to come, then get away from the spot
    const crowd = enemies.filter((e) => !e.dead && e.type !== 'boss' && Math.hypot(e.x - p.x, e.y - p.y) < 150).length;
    const free = q && (q.state === 'wander' || q.state === 'hunt' || q.state === 'listen' || q.state === 'notice') && Math.hypot(q.x - p.x, q.y - p.y) > 110;
    if (!memo.lure && free && crowd >= 3 && o.shhhReady() && noise) { o.actions.shhh = true; memo.lure = { x: p.x, y: p.y, until: o.game.waveT + 6 }; memo.lures++; }
    else if (!memo.lure && close >= 4 && o.shhhReady()) o.actions.shhh = true;
  }
  memo.prev = mv;
  return mv;
}

const PLAY = { nightshift: playNightShift, sunken: playSunken, horror: playHorror, western: playWestern };
export const playFor = (wing) => PLAY[bookOf(wing)?.id] || null;
