// The Harbourmaster (wing 15's boss) in the toon style: the folded-paper flagship in the colours of his own harbour, with a peaked cap. Drawing only:
// his fight and hitbox are in src/harbour.js and src/bosses.js, his warnings (red) in src/mechanic-harbour.js.
// He is the ONE blue enemy (owner's pick, December 2026): every other body keeps to the enemy hues (src/palette.js isEnemyHue), the small paper boats
// too. So he carries a pale rim all round, and test/art-harbourmaster.test.js guards the exception.
// COST: five drawImage (ship, three for the eye, cap); both ways up are the same sprite.
import { TAU, INK, GOLD, LIGHT, toon, fillEll, stroke } from '../toon.js';
import { part, lay, eye, tinted } from './authors.js';

/** hull; sail = its lit half, fold = its shaded half; line = the writing on it; mark = the bar on a fold; band and peak = the cap's; lid = his eyelid. */
export const HARBOUR_COL = { hull: '#3565b0', sail: '#fff1d8', fold: '#4b86cf', line: '#7f93b8', crease: '#8fb4ee', stripe: '#e0344a', mark: '#fff1d8', flag: '#e0344a', crown: '#fff6ea', band: '#22386b', peak: '#16213f', shine: '#7f9bd0', lid: '#5585cf', mast: '#c9763c', rim: '#fff3d6' };
export const HARBOUR_GLOW = 'rgba(255,190,100,1)';   // lantern gold: red light turns a blue ship purple
const T = HARBOUR_COL, LV = [Math.cos(LIGHT), Math.sin(LIGHT)], RIM = [[4.4, INK], [2.7, T.rim]];

const along = (g, pts) => { g.moveTo(...pts[0]); for (const p of pts.slice(1)) p.length === 2 ? g.lineTo(...p) : g.quadraticCurveTo(...p); };
const shape = (g, pts, col, b, lw = 4.4) => toon(g, (q) => { along(q, pts); q.closePath(); }, col, { cx: b[0], cy: b[1], rx: b[2], ry: b[3] }, LV, lw);
const curve = (g, pts, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); along(g, pts); g.stroke(); };
/** One sprite: the drawing with a pale line and an ink line all round it. The canvases it takes to grow them are let go. */
const rimmed = (key, box, draw, d = 2.5) => part(key, box, (g) => {
  const [x0, y0, x1, y1] = box, w = x1 - x0, h = y1 - y0;
  const sheet = (fn) => { const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); q.scale(d, d); q.translate(-x0, -y0); q.lineJoin = q.lineCap = 'round'; fn(q); return c; };
  const raw = sheet(draw);
  for (const [r, col] of RIM) g.drawImage(sheet((q) => { for (let i = 0; i < 24; i++) q.drawImage(raw, x0 + Math.cos(i / 24 * TAU) * r, y0 + Math.sin(i / 24 * TAU) * r, w, h); q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(x0, y0, w, h); }), x0, y0, w, h);
  g.drawImage(raw, x0, y0, w, h);
}, d);

const ship = () => rimmed('au|harbourmaster|ship', [-112, -98, 112, 42], (g) => {
  g.scale(0.955, 0.955);   // so that with his rim on he is no bigger than the old ship
  for (const [x, top] of [[-40, -80], [42, -68]]) {
    curve(g, [[x, 0], [x, top - 4]], INK, 8.4); curve(g, [[x, 0], [x, top - 4]], T.mast, 4.4);
    shape(g, [[x + 3, top], [x + 38, -44, x + 54, -14], [x + 28, -8, x + 3, -14]], T.sail, [x + 24, -36, 24, 32]); shape(g, [[x - 3, top + 4], [x - 26, -46, x - 42, -14], [x - 22, -9, x - 3, -14]], T.fold, [x - 20, -34, 18, 28]);
    for (let i = 0; i < 4; i++) stroke(g, [[x + 9, -44 + i * 7], [x + (i === 2 ? 17.5 : 26), -42 + i * 7]], T.line, 2);
    stroke(g, [[x - 32, -20], [x - 8, -20]], T.mark, 4);
  }
  shape(g, [[1, -34], [1, -62], [26, -54], [1, -44]], T.flag, [10, -53, 12, 8], 3.6);
  shape(g, [[-104, -8], [-52, -2], [0, -10], [52, -2], [104, -8], [92, 14, 76, 30], [0, 34, -76, 30], [-92, 14, -104, -8]], T.hull, [0, 12, 90, 20]);
  g.save(); g.beginPath(); along(g, [[-102, -6], [-52, 0], [0, -8], [52, 0], [102, -6], [76, 28], [-76, 28]]); g.closePath(); g.clip(); g.fillStyle = T.stripe; g.fillRect(-104, 5, 208, 9);
  g.fillStyle = 'rgba(20,16,50,0.2)'; for (const s of [-1, 1]) { g.beginPath(); along(g, [[s * 104, -8], [s * 40, 32], [s * 104, 32]]); g.fill(); } g.restore();   // the folded corners
  for (const s of [-1, 1]) { stroke(g, [[s * 98, -5], [s * 42, 29]], T.crease, 2.4); fillEll(g, s * 58, 20, 3.6, 3.6, INK); fillEll(g, s * 58, 20, 2, 2, GOLD); }
});
/** His peaked cap: pivot = the middle of the peak, right over the eye. */
const cap = () => rimmed('au|harbourmaster|cap', [-50, -52, 50, 18], (g) => {
  shape(g, [[-25, -12], [-46, -26, -34, -36], [0, -46, 34, -36], [46, -26, 25, -12]], T.crown, [0, -26, 36, 14]);
  shape(g, [[-26, -15], [0, -22, 26, -15], [27, -2], [0, -9, -27, -2]], T.band, [0, -10, 26, 7]); curve(g, [[-24, -6], [0, -13, 24, -6]], GOLD, 2.6);
  g.save(); g.translate(0, -23); g.scale(0.62, 0.62);   // the anchor on it
  for (const [c, w] of [[INK, 9], [GOLD, 4.6]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.arc(0, -13, 4, 0, TAU); along(g, [[0, -9], [0, 12]]); along(g, [[-7, -4], [7, -4]]); along(g, [[-12, 3], [-10, 13, 0, 13], [10, 13, 12, 3]]); g.stroke(); } g.restore();
  shape(g, [[-31, 0], [0, -14, 31, 0], [24, 9, 0, 4], [-24, 9, -31, 0]], T.peak, [0, -2, 28, 6]); curve(g, [[-20, -2], [0, -9, 16, -4]], T.shine, 2.4);
});
const face = { g: null, p: 1, move: 'idle', motion: true, time: 0, look: 0, flash: false, lit: false, stun: 0, dead: false };   // what eye() reads, refilled each call
const EYE = { s: 1.12, col: T.lid, iris: '#ff8a3d' };
/** At the boss's position (render.js has already moved and scaled it). In the top channel the ship hangs sails-down into the room; his face stays upright. */
export function drawHarbourmaster(ctx, e, look, white) {
  const h = e.h, flip = !!h && h.lane === 0 && (h.mode === 'sail' || h.mode === 'swap' || h.mode === 'back'), y = flip ? -5 : 10, of = white ? tinted : (c) => c;
  ctx.save();
  if (h && h.mode === 'windup') ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);   // two draws from Math.random, as ever: the fight shares it
  ctx.translate(0, (flip ? 12 : -12) + Math.sin(e.t * 2) * 1.5);   // the hull sits on the middle of its channel
  lay(ctx, of(ship()), 0, 0, 0, 1, flip ? -1 : 1);
  face.g = ctx; face.look = look; face.time = e.t; face.p = Math.max(1, Math.min(3, e.phase || 1)); face.flash = !!white; eye(face, 0, y, EYE);
  if (flip) lay(ctx, of(cap()), 0, y - 17, -0.06, 0.74); else lay(ctx, of(cap()), 0, y - 20, -0.06, 0.85);   // a smaller cap up there: it must stay on the screen
  ctx.restore();
}
/** Every sprite of his, built at the door of his room. */
export function warmHarbourmaster() {
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = 1;
  for (const phase of [1, 2, 3]) for (const white of [false, true]) drawHarbourmaster(g, { t: 0, phase, h: null }, 0, white);
}
