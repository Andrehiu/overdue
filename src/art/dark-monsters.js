// Monsters in the dark: a thin moonlit edge outside the light. Drawing only: the lights themselves, hitboxes and game state are not touched.
//
// CONTRACT. drawDarkEdges(ctx, enemies, drawOne, light, dt) runs once a frame AFTER renderLights(), in world px.
//   drawOne(ctx, e) = the same call that drew the body: it runs again on a stand-in context that keeps its moves (hop, squash, lean, turn) and swaps
//     the monster's biggest sprite for its edge, so the edge can never drift off the monster.
//   light = { lamps: [[x, y]], player, reach, W, H, boss?, hull? }: what darkAt() needs to know how lit a point is.
//   A sprite may carry `edge`: another sprite whose outline to use (a body in two parts), or false for no edge.
// DARK_LOOK is the owner's pick: 'edge' (option B) or 'glint' (option C: eyes that catch the light). One word changes it.
//
// WHO: only the types in WHO, each only while the player may see it. Not elites (gold outline and their own light), bosses (their own light),
// The Quiet One (hiding is his rule), ink (blots, and letters, whose own pale line is part of them), or anything waiting under water, in a page or behind a door.
//
// COST: one cached edge per body sprite and per pose, at screen size (12 MB at most); then one straight copy per dark monster and at most 4 strokes for all worms. No shadowBlur, no filter.
import { TAU, spr } from '../toon.js';
import { depthOf, isHead, wormRad } from '../enemy-art.js';

export const DARK_LOOK = 'edge';
export const EDGE = '#d5e0ff', EDGE_W = 1.7, EDGE_A = 0.72, SHOWS_AT = 0.35, FADE = 0.15;   // moonlight: thinner and dimmer than the elite's gold (2 px, 0.9), far from the warning red
const yes = () => true, not = (...s) => (e) => !s.includes(e.w?.state);
/** In The Horror and The Unwritten (light.bright) the floor is darkest: a wider, brighter edge that comes in sooner. */
export const BRIGHT = { w: 2.6, a: 1, shows: 0.15 };
let bright = false; const width = () => (bright ? BRIGHT.w : EDGE_W), strength = () => (bright ? BRIGHT.a : EDGE_A);
export const WHO = {
  bunny: yes, notice: yes, patron: yes, worm: yes, golem: yes, coin: yes, boat: yes, eel: (e) => e.ph === 'up',
  whisperer: yes, tumble: yes, rattler: yes, dust: yes, vulture: yes, snapdragon: yes, puff: not('warn', 'cloud'), hog: yes, mantis: not('flat'),
  tick: not('ride', 'burst'), shark: yes, crab: yes, cuckoo: not('shut'), pen: yes, draft: yes, squeaker: (e) => e.state !== 'broken',
};
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** The pale edge of one cached sprite: its outline with the sprite itself cut out, stronger on the lamp side (upper left). Works for square sprites (half) and boxed ones (bw, bh). */
export function edgeOf(c) {
  const EW = width(); if (c._edge?.wide === EW) return c._edge;
  const bw = c.bw || c.half * 2, d = c.width / bw, p = Math.ceil(EW * d) + 1, o = document.createElement('canvas'); o.width = c.width + p * 2; o.height = c.height + p * 2;
  const g = o.getContext('2d'), w = o.width, h = o.height; for (let i = 0; i < 16; i++) g.drawImage(c, p + Math.cos(i / 16 * TAU) * EW * d, p + Math.sin(i / 16 * TAU) * EW * d);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = EDGE; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'destination-out'; g.drawImage(c, p, p);
  const q = g.createLinearGradient(w * 0.2, h * 0.15, w * 0.8, h * 0.85); q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0.55)');
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, w, h);
  o.kx = w / c.width; o.ky = h / c.height; o.wide = EW; return (c._edge = o);
}
/** An eye catching the light: a pale disc with a slit of dark and a soft halo, for a pupil of radius r. */
export const glint = (r) => spr(`dark|glint|${r.toFixed(2)}`, r * 3 + 1, (g) => {
  const q = g.createRadialGradient(0, 0, 0, 0, 0, r * 3); q.addColorStop(0, 'rgba(213,232,255,0.5)'); q.addColorStop(1, 'rgba(213,232,255,0)'); g.fillStyle = q; g.fillRect(-r * 3, -r * 3, r * 6, r * 6);
  g.fillStyle = '#eef5ff'; g.beginPath(); g.ellipse(0, 0, r * 0.98, r * 1.06, 0, 0, TAU); g.fill();
  g.fillStyle = '#1b2440'; g.beginPath(); g.ellipse(0, 0, r * 0.3, r * 0.62, 0, 0, TAU); g.fill();
});

/** How dark a point is, 0..1. The same light sprite as render.js (1 at the middle, 0.55 half way out, 0 at the edge), multiplied up the same way. */
const fall = (x, y, r) => { const d2 = (x * x + y * y) / (r * r); if (d2 >= 1) return 0; const d = Math.sqrt(d2); return d < 0.5 ? 1 - 0.9 * d : 1.1 * (1 - d); };
export function darkAt(x, y, { lamps, player, reach = 230, W = 0, H = 0, boss = null }) {
  let k = 1 - fall(x - player.x, y - player.y, reach);
  for (const [lx, ly] of lamps) k *= 1 - 0.8 * fall(x - lx, y - ly, 170);
  if (W) k *= 1 - 0.35 * fall(x - W / 2, y - H / 2, 200);
  if (boss) k *= 1 - 0.7 * fall(x - boss.x, y - boss.y, 160);
  return k;
}
/** The light a monster carries itself (render.js: golems glow a little; in the hull room eels and boats are lit). */
const ownLight = (e, hull) => (e.type === 'golem' ? 0.6 : hull && (e.type === 'eel' || e.type === 'boat') ? 0.25 : 1);

// A scaled or turned copy costs about 8 times a straight one, so every edge is kept ready at screen size, per pose: turned and squashed in steps too
// small to see, then copied pixel for pixel. A pose not seen before is drawn the slow way once BUILDS new ones were made this frame.
const PUPIL = 7;    // sprite half size: pupils are smaller than this
const SAME = 0.6;   // a part this close to the biggest one counts as body too
const TURNS = 60, SIZE = 0.1, BUILDS = 2, KEEP = 12e6;   // a pose = 1 of 60 turns, width and height in steps of 10%; KEEP: bytes, then start again
let kept = 0, round = 1, builds = 0;
/** Edge `s` under the matrix (a, b, c, d), w x h units big: a canvas whose middle is the middle of the edge. */
function ready(s, a, b, c, d, w, h) {
  const len = Math.hypot(a, b); if (!(len > 0)) return undefined;
  const u = pass.unit * SIZE, X = Math.max(1, Math.round(len / u)), Y = Math.max(1, Math.round(Math.abs(a * d - b * c) / (len || 1) / u)), flip = a * d < b * c ? 1 : 0;
  const T = (Math.round(Math.atan2(b, a) / TAU * TURNS) + TURNS) % TURNS, key = ((T * 64 + X) * 64 + Y) * 2 + flip;
  if (s.round !== round) { s.round = round; s.poses = new Map(); }
  let o = s.poses.get(key); if (o || builds >= BUILDS || X > 63 || Y > 63) return o;
  builds++; const q = Math.cos(T / TURNS * TAU), r = Math.sin(T / TURNS * TAU), x = X * u, y = Y * u * (flip ? -1 : 1);
  o = document.createElement('canvas'); o.width = Math.ceil(Math.abs(q) * x * w + Math.abs(r * y) * h) + 2; o.height = Math.ceil(Math.abs(r) * x * w + Math.abs(q * y) * h) + 2;
  const g = o.getContext('2d'); g.setTransform(q * x, r * x, -r * y, q * y, o.width / 2, o.height / 2); g.drawImage(s, -w / 2, -h / 2, w, h);
  s.poses.set(key, o); if ((kept += o.width * o.height * 4) > KEEP) freeDark();
  return o;
}
/** Forget the ready-made poses (a new screen size, or too many). */
export function freeDark() { round++; kept = 0; }

const stack = [];
const pass = {   // the stand-in context: it only keeps count of the moves; the body sprite becomes its edge, everything else is dropped
  whole: true,   // sprites come uncropped (enemy-art.js put)
  rec: null, ox: 0, oy: 0, look: DARK_LOOK, unit: 1, big: 0, was: 0, a: 1, b: 0, c: 0, d: 1, e: 0, f: 0, n: 0,
  globalAlpha: 1, fillStyle: '', strokeStyle: '', lineWidth: 1, lineCap: '', lineJoin: '', font: '', textAlign: '', textBaseline: '', globalCompositeOperation: '',
  begin(m) { this.a = m.a; this.b = m.b; this.c = m.c; this.d = m.d; this.e = m.e; this.f = m.f; this.n = 0; },
  save() { const k = this.n; stack[k] = this.a; stack[k + 1] = this.b; stack[k + 2] = this.c; stack[k + 3] = this.d; stack[k + 4] = this.e; stack[k + 5] = this.f; this.n = k + 6; },
  restore() { if (!this.n) return; const k = this.n -= 6; this.a = stack[k]; this.b = stack[k + 1]; this.c = stack[k + 2]; this.d = stack[k + 3]; this.e = stack[k + 4]; this.f = stack[k + 5]; },
  translate(x, y) { this.e += this.a * x + this.c * y; this.f += this.b * x + this.d * y; },
  scale(x, y) { this.a *= x; this.b *= x; this.c *= y; this.d *= y; },
  rotate(r) { const q = Math.cos(r), s = Math.sin(r), { a, b, c, d } = this; this.a = a * q + c * s; this.b = b * q + d * s; this.c = c * q - a * s; this.d = d * q - b * s; },
  transform(a, b, c, d, e, f) { const m = { ...this }; this.a = m.a * a + m.c * b; this.b = m.b * a + m.d * b; this.c = m.a * c + m.c * d; this.d = m.b * c + m.d * d; this.e = m.a * e + m.c * f + m.e; this.f = m.b * e + m.d * f + m.f; },
  setTransform(a, b, c, d, e, f) { this.a = a; this.b = b; this.c = c; this.d = d; this.e = e; this.f = f; }, getTransform() { return this; },
  drawImage(c, x, y, w, h, cropped) {
    if (cropped !== undefined || c.edge === false) return;
    let s;
    if (this.look === 'glint') { if (!c.half || c.half >= PUPIL) return; s = glint(c.half - 1); const r = s.half * w / c.half; x += (w - r) / 2; y += (h - r) / 2; w = h = r; }
    else {
      const area = w * h; if (area > this.big) this.big = area; if (area < this.was * SAME) return;
      s = edgeOf(c.edge || c); const W = w * s.kx, H = h * s.ky; x -= (W - w) / 2; y -= (H - h) / 2; w = W; h = H;
    }
    const X = x + w / 2, Y = y + h / 2, px = this.a * X + this.c * Y + this.e, py = this.b * X + this.d * Y + this.f, o = ready(s, this.a, this.b, this.c, this.d, w, h);
    if (!Number.isFinite(px + py + this.a + this.b)) return;
    const q = this.rec; if (o) q.push(o, px - o.width / 2 - this.ox, py - o.height / 2 - this.oy, null); else q.push(s, px - this.ox, py - this.oy, [this.a, this.b, this.c, this.d, w, h]);
  },
  createLinearGradient: () => NONE, createRadialGradient: () => NONE, measureText: () => NONE, isPointInPath: () => false,
};
const NONE = { addColorStop() {}, width: 0 }, PLAIN = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
for (const f of ['beginPath', 'closePath', 'moveTo', 'lineTo', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'fill', 'stroke', 'clip', 'fillRect', 'strokeRect', 'clearRect', 'fillText', 'strokeText', 'setLineDash']) pass[f] = () => {};

/** Move `e`'s edge toward how dark it stands (0..1), over FADE seconds, so it never blinks at the rim of a lamp. New monsters start where they are. */
function fade(e, light, dt) {
  const t = clamp01((darkAt(e.x, e.y, light) * ownLight(e, light.hull) - (light.bright ? BRIGHT.shows : SHOWS_AT)) / 0.35), k = e._dark;
  return (e._dark = k === undefined ? 0 : t > k ? Math.min(t, k + dt / FADE) : Math.max(t, k - dt / FADE));
}
let frame = 0, turn = 0;
/** One monster's edge at strength k (0..1). The context must be in whole pixels (drawDarkEdges sets that up); m = the world's matrix.
 *  Working out the pose costs as much as drawing the monster's own, so it is done every second frame (half the monsters each); in between the edge moves along. */
export function drawEdge(ctx, e, drawOne, k, m = PLAIN, look = DARK_LOOK) {
  const ox = m.a * e.x + m.c * e.y + m.e, oy = m.b * e.x + m.d * e.y + m.f, now = e._edge ||= { rec: [], at: -9, turn: turn++ & 1, round: 0 };
  if (now.at < frame - 1 || now.round !== round || ((frame + now.turn) & 1) === 0) {
    pass.look = look; pass.globalAlpha = 1; pass.ox = ox; pass.oy = oy; pass.rec = now.rec; now.rec.length = 0; now.round = round;
    if (!e._big && look === 'edge') { pass.big = 0; pass.was = Infinity; pass.begin(m); drawOne(pass, e); e._big = pass.big; }   // first time: only find out which part is the body
    pass.was = e._big; pass.big = 0; pass.begin(m); drawOne(pass, e); if (pass.big) e._big = pass.big;
  }
  now.at = frame; ctx.globalAlpha = k * (look === 'glint' ? 0.95 : strength());
  for (let i = 0, q = now.rec; i < q.length; i += 4) {
    const x = ox + q[i + 1], y = oy + q[i + 2], t = q[i + 3];
    if (!t) { ctx.drawImage(q[i], Math.round(x), Math.round(y)); continue; }
    ctx.setTransform(t[0], t[1], t[2], t[3], x, y); ctx.drawImage(q[i], -t[4] / 2, -t[5] / 2, t[4], t[5]); ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
const LEVELS = 4, lanes = Array.from({ length: LEVELS }, () => []);   // worm segments by strength: one path each
/** same = a second list in the same frame. */
export function drawDarkEdges(ctx, enemies, drawOne, light, dt, same = false) {
  let worms = 0, m = null; if (!same) { builds = 0; frame++; }
  if (bright !== !!light.bright) { bright = !!light.bright; freeDark(); }
  for (const e of enemies) {
    const may = WHO[e.type];
    if (!may || e.elite || e.dead) continue;
    if (e.under || !may(e)) { e._dark = 0; continue; }
    const k = fade(e, light, dt);
    if (e.type === 'worm' && !isHead(e)) { if (k > 0.05 && e._p && DARK_LOOK === 'edge') { lanes[Math.min(LEVELS - 1, k * LEVELS | 0)].push(e); worms++; } if (e.leader) e.leader._next = e; continue; }
    if (!(k > 0.02) || e.flash > 0) continue;   // also skips a monster without a real position (NaN)
    if (!m) { const q = ctx.getTransform() || PLAIN; m = { a: q.a, b: q.b, c: q.c, d: q.d, e: q.e, f: q.f }; if (pass.unit !== q.a) { pass.unit = q.a; freeDark(); } ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); }
    drawEdge(ctx, e, drawOne, Math.ceil(k * 8) / 8, m);
  }
  if (m) { ctx.restore(); ctx.globalAlpha = 1; }
  if (worms) wormEdges(ctx);
}
/** The body of a worm is a live tube, not a sprite: a line down each side of it, bent at the joints like the tube. */
const dir = (e) => Math.atan2(e._lp.y - e._p.y, e._lp.x - e._p.x), mid = (a, b) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return Math.abs(d) > 1.2 ? a : a + d / 2; };
function wormEdges(ctx) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = EDGE;
  for (let i = 0; i < LEVELS; i++) {
    const list = lanes[i]; if (!list.length) continue;
    ctx.globalAlpha = strength() * 0.9 * (i + 1) / LEVELS; ctx.lineWidth = width() * (list[0].vs || 1); ctx.beginPath();
    for (const e of list) {
      const L = e.leader, f = e._next, a = dir(e), back = f && !f.dead && f.leader === e && f._p ? mid(dir(f), a) : a, front = L._p && !isHead(L) ? mid(a, dir(L)) : a, v = e.vs || 1, r0 = (wormRad(depthOf(e)) + 2.4) * v, r1 = (wormRad(Math.max(0, depthOf(e) - 1)) + 2.4) * v;
      const cut = isHead(L) ? Math.min(1, 11 * v / Math.max(1, Math.hypot(e._lp.x - e._p.x, e._lp.y - e._p.y))) : 0, x1 = e._lp.x + (e._p.x - e._lp.x) * cut, y1 = e._lp.y + (e._p.y - e._lp.y) * cut;   // stop at the head's own edge
      if (cut < 1) for (const s of [-1, 1]) { ctx.moveTo(e._p.x - Math.sin(back) * r0 * s, e._p.y + Math.cos(back) * r0 * s); ctx.lineTo(x1 - Math.sin(front) * r1 * s, y1 + Math.cos(front) * r1 * s); }
    }
    ctx.stroke(); list.length = 0;
  }
  ctx.restore();
}
