// Book 4, The Western: rules (duel.js, western-enemies.js) to art (art/western.js). See fit/common.js.
//   draw, every frame:  drawRattlespine(ctx, fitRattler(e, e.fig, player), env)   (and the Tell with the same figure)
// These rules say WHAT happens (a line, a circle) and leave "does it hurt you" to the game: use lassoHits() and blotHits() below, which are the shapes on the screen.
// The duel: v = view(d) once per frame, then each fit below for its own draw call. World px or CSS px as in art/western.js.
import { DUEL } from '../duel.js';
import { DUST, PEN } from '../western-enemies.js';
import { PAGE_REACH, body, contact, pose } from './common.js';

/** Rule state -> art state. */
export const MAP = {
  tumble: { roll: 'roll', grow: 'grow' },
  rattler: { slither: 'slither', warn: 'warn', strike: 'strike', idle: 'idle' },
  dust: { walk: 'walk', warn: 'warn', kick: 'kick', idle: 'idle' },
  vulture: { circle: 'circle', warn: 'warn', dive: 'dive', flee: 'flee' },
  pen: { idle: 'idle', warnFan: 'warnFan', fan: 'fan', warnBlot: 'warnBlot', blot: 'blot', warnLasso: 'warnLasso', lasso: 'lasso' },
  /** view(d).figure, for a Gunslinger and for the boss. */
  duelist: { idle: 'idle', enter: 'enter', stare: 'stare', bluff: 'bluff', twitch: 'twitch', draw: 'draw', shot: 'shot', hit: 'hit', defeated: 'defeated' },
  /** view(d).hand.pose. */
  hand: { stare: 'stare', bluff: 'bluff', twitch: 'twitch', draw: 'draw' },
  result: { clean: 'clean', early: 'early', late: 'late' },
};
/** Art states no rule reaches: the game's own (common.js override()) and spares. */
export const ART_ONLY = {
  tumble: ['idle', 'warn', 'charge', 'hit', 'defeated'], rattler: ['hit', 'defeated'], dust: ['hit', 'defeated'], vulture: ['glide', 'hit', 'defeated'],
  pen: ['walk', 'tired', 'hit', 'defeated', 'enter', 'stare', 'twitch', 'bluff', 'draw', 'shot'], duelist: ['walk'], hand: [], result: [],
};

const move = (who, m, f) => { pose(f, m, MAP[who][m.state], m.since); f.prev = m.prev; return f; };   // e.t is the game's animation clock, e.since the state's
export function fitTumble(m, f) { move('tumble', m, f); f.size = m.size; f.spin = m.spin; return f; }
/** In a strike x, y is the head: the rules move the whole hitbox down the line. The game may shorten m.reach at the warning when a shelf is in the way. */
export function fitRattler(m, f, p) { move('rattler', m, f); f.reach = m.reach; f.half = contact(m, p); f.back = m.state === 'strike' ? Math.min(m.reach, Math.hypot(m.x - m.lx, m.y - m.ly)) : 0; return f; }
export function fitDust(m, f) { move('dust', m, f); f.range = DUST.r; return f; }
const LIFE = DUST.rise + DUST.hang + DUST.fade, FADE = (DUST.rise + DUST.hang) / LIFE;
/** A cloud: as wide as the rules' own radius at every moment, and solid until the rules start to fade it. */
export function fitDustCloud(c, f) { f.x = c.x; f.y = c.y; f.R = DUST.r; f.open = c.R / DUST.r; f.k = c.k; f.fadeAt = FADE; f.seed = c.x; return f; }
export function fitVulture(m, f) { move('vulture', m, f); f.tx = m.tx; f.ty = m.ty; return f; }

const F = PEN.attacks.fan, L = PEN.attacks.lasso, RIGHT = Math.floor(F.shots / 2), LEFT = Math.floor((F.shots - 1) / 2);   // shot 0 straight on, then right, left, right...
const RAYS = Array.from({ length: F.shots }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2) * F.spread);
/** s = newPen(), m = the boss { x, y, r, flash }, d = the duel (optional): while it runs, his figure is the duellist's. */
export function fitPen(s, m, f, p, v = null, d = null) {
  if (v && v.figure !== 'idle') return fitDuelist(d, v, m, f);
  pose(f, m, MAP.pen[s.state], s.since, s.k); f.prev = s.prev; f.facing = s.facing; f.range = s.range; f.tx = s.tx; f.ty = s.ty; f.blot = s.blot; f.grow = body(p); f.rays = RAYS;
  f.half = s.state === 'warnFan' || s.state === 'fan' ? PAGE_REACH : L.width / 2;
  if (s.state === 'warnFan' || s.state === 'fan') {   // the pages still to come: all, or what is left on each side
    const l = f.fans ||= [[0, 0], [0, 0]], n = s.state === 'fan' ? s.shot : 0; f.nFans = 0; const add = (a, b) => { if (a <= b) { const o = l[f.nFans++]; o[0] = a * F.spread; o[1] = b * F.spread; } };
    if (!n) add(-LEFT, RIGHT); else { add(Math.floor(n / 2) + 1, RIGHT); add(-LEFT, -Math.ceil(n / 2)); }
  }
  return f;
}
/** e = the 'lasso' event, live for e.live s: is the player caught? */
export function lassoHits(e, p) { const c = Math.cos(e.aim), s = Math.sin(e.aim), dx = p.x - e.x, dy = p.y - e.y, u = dx * c + dy * s, w = e.width / 2 + body(p), a = Math.max(0, Math.min(e.len, u)); return Math.hypot(u - a, dy * c - dx * s) <= w; }
/** e = the 'blot' event, live for e.live s: is the player in the ink? */
export const blotHits = (e, p) => Math.hypot(p.x - e.x, p.y - e.y) <= e.r + body(p);

// ---- the duel: d = the duel, v = view(d) ----
const clamp01 = (n) => (n < 0 ? 0 : n > 1 ? 1 : n), since = (d) => Math.max(0, d.clock - d.stateAt), posed = (d) => Math.max(0, d.clock - d.handAt);
/** The one who stepped out (or the boss): m = { x, y, r, flash }, facing the player. */
export function fitDuelist(d, v, m, f) {
  const s = v.figure, t = s === 'enter' || s === 'defeated' || s === 'hit' ? since(d) : s === 'shot' ? Math.max(0, since(d) - 0.25) : posed(d);
  pose(f, m, MAP.duelist[s], t, s === 'enter' ? v.k : v.hand.k); return f;
}
/** drawBell and drawTollRing (o.k): it drops in on the first toll and goes up when he steps out. null = no bell. */
export function fitBell(d, v, f) {
  if (v.state !== 'toll' && v.state !== 'stepOut') return null;
  f.drop = v.state === 'toll' ? (v.toll > 1 ? 1 : clamp01(since(d) / 0.2)) : 1 - v.k; f.tolls = v.state === 'toll' ? v.toll : DUEL.tolls; f.tt = v.state === 'toll' ? since(d) : DUEL.toll + since(d); f.k = v.state === 'toll' ? v.k : 1; return f;
}
/** drawEdges(k). */
export const edges = (v) => (v.state === 'stepOut' ? v.k : v.state === 'result' ? 1 - v.k : v.state === 'stare' || v.state === 'ring' || v.state === 'now' || v.state === 'volley' ? 1 : 0);
/** drawDrawButton: it turns over to DRAW at the moment a tap starts to count. null = the ordinary SHHH! button. */
export function fitButton(d, v, f, pressed = false) { if (v.button !== 'draw') return null; f.k = clamp01((d.clock - d.t.swapAt) / (2 * DUEL.dead)); f.now = v.state === 'now'; f.pressed = pressed; return f; }
/** drawDuelRing: hit = the perfect radius, r0 = the start radius (duelLayout), both world px. It lights exactly while a tap is clean. null = no ring. */
export function fitRing(d, v, x, y, hit, r0, f) {
  if (!v.ring) return null; const w = r0 - hit; f.x = x; f.y = y; f.hit = hit; f.r = hit + v.ring.r * w; f.band = v.ring.band * w; f.now = v.state === 'now' && d.clock <= d.t.lateAt; f.stutter = v.ring.broken; f.t = since(d); f.nowT = v.state === 'now' ? since(d) : 0; return f;
}
/** drawHandClose. null = not in a duel. */
export function fitHand(d, v, f) { if (!d.t || v.state === 'idle' || v.state === 'toll' || v.state === 'over') return null; f.who = d.boss ? 'boss' : 'slinger'; f.state = MAP.hand[v.hand.pose]; f.t = posed(d); return f; }
/** drawDuelResult. null = none. */
export function fitResult(d, v, f) { if (!v.result || (v.state !== 'result' && v.state !== 'volley')) return null; f.kind = MAP.result[v.result]; f.t = posed(d); return f; }
/** The clean draw: drawFanHand(f.hand), drawFanShot(f.shot, null while he winds up), drawFanCount(f.count). p = the player; lift = how high the target flies, px. null = no volley. */
export function fitVolley(v, p, f, lift = 0) {
  const o = v.volley; if (!o) return null; const n = o.next, h = f.hand ||= {}, s = f.book ||= { from: {}, to: {} }, c = f.count ||= {}; c.n = o.n; c.t = o.since; f.shot = null; if (!n) return f;
  h.x = s.from.x = p.x; h.y = s.from.y = p.y; s.to.x = n.x; s.to.y = n.y - lift; h.angle = Math.atan2(s.to.y - p.y, n.x - p.x); h.t = o.since; h.n = s.n = n.n; h.last = s.last = n.last; h.wind = n.last && n.k > 0 ? 0 : o.wind; s.of = n.of; s.k = n.k;
  if (!(n.last && n.of > 1 && n.k === 0)) f.shot = s; return f;
}
