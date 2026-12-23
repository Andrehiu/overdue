// Monsters in the dark, options B and C (not wired in: the owner picks). Drawing only. The lights themselves are not touched.
//
// CONTRACT. Call AFTER renderLights(), in world px, with the same enemy and env that drew the body:
//   k = darkAt(x, y, lamps, player, reach, W, H)      0 = in the light .. 1 = full dark (the sum the light layer does, for one point)
//   drawInDark(ctx, e, env, drawEnemy, kind, k)       kind = 'rim' (option B: a thin pale edge) | 'glint' (option C: eyes that catch the light)
//     drawEnemy = the one of src/enemy-art.js: it runs again on a stand-in context that keeps its moves (hop, squash, lean, turn) and swaps
//     each body for its rim, or each pupil for its glint. So the overlay can never drift off the monster.
// Elites are skipped: they have their gold outline and their own light. Nothing is drawn in the light (k < 0.35).
//
// COST: one cached sprite per body or eye size, built once; then 1 small drawImage per monster (rim) or 1 to 2 (glint). No shadowBlur, no filter.
import { TAU, outlineOf, spr } from '../toon.js';

export const RIM = '#d5e0ff', RIM_W = 1.7, SHOWS_AT = 0.35;   // moonlight: far from the elite's gold and the warning red
const clamp01 = (v) => Math.max(0, Math.min(1, v));
/** The pale edge of one cached sprite: its outline with the sprite itself cut out, stronger on the lamp side (upper left). */
export function rimOf(c) {
  if (c._rim) return c._rim;
  const o = outlineOf(c, RIM, RIM_W), g = o.getContext('2d'), n = o.width, q = g.createLinearGradient(n * 0.2, n * 0.15, n * 0.8, n * 0.85);
  const off = (n - c.width) / 2; g.globalCompositeOperation = 'destination-out'; g.drawImage(c, off, off);
  q.addColorStop(0, 'rgba(0,0,0,1)'); q.addColorStop(1, 'rgba(0,0,0,0.55)'); g.globalCompositeOperation = 'destination-in'; g.fillStyle = q; g.fillRect(0, 0, n, n);
  return (c._rim = o);
}
/** An eye catching the light: a pale disc with a slit of dark and a soft halo, for a pupil of radius r. */
export const glint = (r) => spr(`dark|glint|${r.toFixed(2)}`, r * 3 + 1, (g) => {
  const q = g.createRadialGradient(0, 0, 0, 0, 0, r * 3); q.addColorStop(0, 'rgba(213,232,255,0.5)'); q.addColorStop(1, 'rgba(213,232,255,0)'); g.fillStyle = q; g.fillRect(-r * 3, -r * 3, r * 6, r * 6);
  g.fillStyle = '#eef5ff'; g.beginPath(); g.ellipse(0, 0, r * 0.98, r * 1.06, 0, 0, TAU); g.fill();
  g.fillStyle = '#1b2440'; g.beginPath(); g.ellipse(0, 0, r * 0.3, r * 0.62, 0, 0, TAU); g.fill();
});

/** How dark a point is. The same light sprite as render.js (1 at the middle, 0.55 half way out, 0 at the edge), multiplied up the same way. */
const fall = (d) => (d >= 1 ? 0 : d < 0.5 ? 1 - 0.9 * d : 1.1 * (1 - d));
export function darkAt(x, y, lamps, player, reach = 230, W = 0, H = 0) {
  let k = 1 - fall(Math.hypot(x - player.x, y - player.y) / reach);
  for (const [lx, ly] of lamps) k *= 1 - 0.8 * fall(Math.hypot(x - lx, y - ly) / 170);
  if (W) k *= 1 - 0.35 * fall(Math.hypot(x - W / 2, y - H / 2) / 200);
  return k;
}

const BODY = 10, PUPIL = 7;   // sprite half sizes: bodies are this big or bigger, pupils smaller
const pass = {   // the stand-in context: moves go through, sprites are swapped, everything else is dropped
  ctx: null, kind: 'rim',
  save() { this.ctx.save(); }, restore() { this.ctx.restore(); }, translate(x, y) { this.ctx.translate(x, y); }, rotate(a) { this.ctx.rotate(a); }, scale(x, y) { this.ctx.scale(x, y); },
  drawImage(c, x, y, w, h) {
    if (!c.half) return;
    const rim = this.kind === 'rim'; if (rim ? c.half < BODY : c.half >= PUPIL) return;
    const s = rim ? rimOf(c) : glint(c.half - 1), k = w / (c.half * 2), r = s.half * k; this.ctx.drawImage(s, x + w / 2 - r, y + h / 2 - r, r * 2, r * 2);
  },
  beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, rect() {}, roundRect() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
};
export function drawInDark(ctx, e, env, drawEnemy, kind, k) {
  const a = clamp01((k - SHOWS_AT) / 0.35);
  if (e.elite || e.dead || !a) return false;
  const was = ctx.globalAlpha; ctx.globalAlpha = was * a * (kind === 'rim' ? 0.72 : 0.95);
  pass.ctx = ctx; pass.kind = kind; drawEnemy(pass, e, env); pass.ctx = null;
  ctx.globalAlpha = was; return true;
}
