// The one cat of the library (2.0.1): a grey British Shorthair. Every cat in the game takes its head, tail and colours from here: The Cat (librarians.js),
// the Library Cat helper (render.js), the one asleep on the shelf (shelf.js) and the rider of the Library Cat look (looks-2-builds.js).
// What makes the breed: one solid blue-grey coat, a broad round head with full cheeks, small ears set wide, big round copper eyes, a tiny muzzle, a thick tail with a round tip.
//
// Heads are drawn front on in a box of about 64 x 56 units around (0,0), up = -y. A seen-from-above figure that faces +x turns them with headAlongX().
import { INK, TAU, SS, spr, toon, tEll, fillEll, stroke, light, ringed } from '../toon.js';
import { PLAYER } from '../palette.js';

/** pale = muzzle and whiskers; nose = slate, never pink (pink is the enemies'). */
export const CAT_COL = { fur: PLAYER.cat, deep: '#66799a', inner: '#b9c6da', pale: '#d3deec', iris: '#cc9628', irisLow: '#efbf58', nose: '#46536b', collar: PLAYER.catCollar, collar2: '#8f7bff' };
const C = CAT_COL;

/** Small, rounded, wide apart. back = pinned flat (hiss, hurt, dash). */
export function catEars(g, back = false, L, lw = 4, fur = C.fur) {
  for (const s of [-1, 1]) {
    const ear = back
      ? (q) => { q.moveTo(s * 14, -18); q.quadraticCurveTo(s * 27, -26, s * 35, -17); q.quadraticCurveTo(s * 37, -12, s * 28, -6); q.closePath(); }
      : (q) => { q.moveTo(s * 10, -19); q.quadraticCurveTo(s * 15, -27, s * 21.5, -29.5); q.bezierCurveTo(s * 28, -31.5, s * 31.5, -26, s * 30, -6); q.closePath(); };
    toon(g, ear, fur, { cx: s * 21, cy: -19, rx: 11, ry: 13 }, L, lw);
    g.save(); g.translate(s * (back ? 28 : 21), back ? -16 : -18); g.scale(0.5, 0.5); g.translate(-s * (back ? 28 : 21), back ? 16 : 18); g.fillStyle = C.inner; g.beginPath(); ear(g); g.fill(); g.restore();
  }
}
const skull = (q) => { q.moveTo(0, -25); q.bezierCurveTo(14, -25, 25, -18, 28, -6); q.bezierCurveTo(35.5, 2, 35, 17.5, 21, 21.5); q.bezierCurveTo(13, 24.5, 6, 24.5, 0, 24.5); q.bezierCurveTo(-6, 24.5, -13, 24.5, -21, 21.5); q.bezierCurveTo(-35, 17.5, -35.5, 2, -28, -6); q.bezierCurveTo(-25, -18, -14, -25, 0, -25); q.closePath(); };
/** kind: open, happy, hurt, out, hiss, shut (asleep). lw = the outline, fine = the thin lines: both grow when the head is drawn small. */
export function catHead(g, kind = 'open', L, lw = 4, fine = 2, fur = C.fur) {
  toon(g, skull, fur, { cx: 0, cy: 0, rx: 31, ry: 24 }, L, lw);
  g.lineCap = 'round';
  for (const s of [-1, 1]) for (const [y, e] of [[10, 8], [14, 15]]) stroke(g, [[s * 25, y], [s * 35.5, e]], C.pale, fine * 0.7);
  for (const s of [-1, 1]) fillEll(g, s * 5, 13.5, 7, 5.6, C.pale);
  const ex = 14.5, ey = 2, r = 8.6;
  for (const s of [-1, 1]) {
    const x = s * ex, arc = (y, rr, a, b, w = fine * 1.5) => { g.strokeStyle = INK; g.lineWidth = w; g.beginPath(); g.arc(x, y, rr, a, b); g.stroke(); };
    if (kind === 'happy') arc(ey + 3, r * 0.8, Math.PI * 1.1, Math.PI * 1.9);
    else if (kind === 'shut') arc(ey - 1, r * 0.74, Math.PI * 0.12, Math.PI * 0.88);
    else if (kind === 'hurt') stroke(g, [[x + s * 6, ey - 6], [x - s * 4, ey], [x + s * 6, ey + 6]], INK, fine * 1.6);
    else if (kind === 'out') { stroke(g, [[x - 5, ey - 5], [x + 5, ey + 5]], INK, fine * 1.6); stroke(g, [[x - 5, ey + 5], [x + 5, ey - 5]], INK, fine * 1.6); }
    else {
      const hiss = kind === 'hiss';
      fillEll(g, x, ey, r + fine * 0.9, r + fine * 0.9, INK); fillEll(g, x, ey, r, r, C.iris); fillEll(g, x, ey - r * 0.36, r * 0.86, r * 0.6, 'rgba(120,42,6,0.42)'); fillEll(g, x, ey + r * 0.5, r * 0.62, r * 0.4, C.irisLow);
      fillEll(g, x, ey, r * (hiss ? 0.3 : 0.64), r * (hiss ? 0.78 : 0.7), INK);
      fillEll(g, x - r * 0.3, ey - r * 0.36, r * 0.3, r * 0.3, '#ffffff'); if (!hiss) fillEll(g, x + r * 0.3, ey + r * 0.34, r * 0.14, r * 0.14, '#ffffff');
      if (hiss) { g.fillStyle = fur; g.beginPath(); g.moveTo(x + s * 13, ey - 12); g.lineTo(x + s * 11, ey - 7); g.lineTo(x - s * 10, ey - 1); g.lineTo(x - s * 9, ey - 12); g.closePath(); g.fill(); stroke(g, [[x + s * 10, ey - 7.5], [x - s * 8, ey - 1.5]], INK, fine * 1.5); }   // cross brows
    }
  }
  if (kind === 'hiss') {
    toon(g, (q) => { q.moveTo(-7, 11.5); q.quadraticCurveTo(0, 8.5, 7, 11.5); q.quadraticCurveTo(8, 21, 0, 21); q.quadraticCurveTo(-8, 21, -7, 11.5); q.closePath(); }, INK, { cx: 0, cy: 0, rx: 1, ry: 1 }, L, 1);
    for (const s of [-1, 1]) { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(s * 6, 11); g.lineTo(s * 4, 16.5); g.lineTo(s * 1.8, 10.4); g.fill(); }
  } else { g.strokeStyle = INK; g.lineWidth = fine; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 3.4, 12.2, 3.4, kind === 'hurt' || kind === 'out' ? Math.PI * 1.1 : 0.1, kind === 'hurt' || kind === 'out' ? Math.PI * 1.9 : Math.PI * 0.95); g.stroke(); } }
  g.fillStyle = C.nose; g.beginPath(); g.moveTo(-3.6, 6.6); g.quadraticCurveTo(0, 5.4, 3.6, 6.6); g.quadraticCurveTo(2.4, 10.4, 0, 10.8); g.quadraticCurveTo(-2.4, 10.4, -3.6, 6.6); g.fill();
}
/** Turns the front-on box so that the chin points along +x, `z` units per unit; fn gets the light in the turned frame. */
export function headAlongX(g, z, L, fn) { g.save(); g.scale(z, z); g.rotate(-Math.PI / 2); fn(L && [-L[1], L[0]]); g.restore(); }

// ---------------------------------------------------------------- the helper: about 24 x 20 px, looks at you, faces +x
const HELP = 20, HELP_FUR = light(C.fur, 0.3), HELP_RIM = '#e3ebf7';   // lighter coat and a thin pale edge: it runs far from the lantern, where the dark takes half of every colour
const helper = (pose, second) => spr(`helpcat|${pose}|${+second}`, HELP, (g0) => ringed(g0, [-HELP, -HELP, HELP, HELP], SS * 2, (g) => {
  const leap = pose === 'leap', L = [-0.74, -0.67];
  g.save();
  if (leap) { for (const [x, y, r] of [[-9, 6, 0.5], [-5, 7, 0.4], [11, 6, -0.3], [7, 8, -0.2]]) tEll(g, x, y, 3.4, 2.3, HELP_FUR, L, r, 2.6); tEll(g, -3, 2.4, 10, 5.2, HELP_FUR, L, -0.08, 2.8); }
  else { tEll(g, -3.4, 2.6, 7.6, 5.4, HELP_FUR, L, 0, 2.8); for (const x of [-7, 0, 5]) tEll(g, x, 6.8, 2.7, 1.9, HELP_FUR, L, 0, 2.4); }
  g.translate(4.2, -3.6); toon(g, (q) => q.ellipse(-0.4, 6, 6.8, 3.4, 0, 0, TAU), second ? C.collar2 : C.collar, { cx: 0, cy: 6, rx: 6.8, ry: 3.4 }, L, 2);
  g.scale(0.27, 0.27); catEars(g, false, L, 8, HELP_FUR); catHead(g, pose === 'calm' ? 'shut' : 'open', L, 8, 4.4, HELP_FUR); g.restore();
}, [[1, HELP_RIM]]));
const helperTail = () => spr('helpcat|tail', 12, (g) => { const run = (c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-6, -0.5, -7, -7); g.stroke(); }; run(HELP_RIM, 8.8); run(INK, 6.4); run(HELP_FUR, 4.2); });
/** One helper cat at its feet's middle. c = { x, y, i, face, hop, leap, calm }: i 1 is Stray Colony's second cat, with the violet collar. */
export function drawHelperCat(ctx, c, t) {
  const put = (o) => ctx.drawImage(o, -o.half, -o.half, o.half * 2, o.half * 2), leap = c.leap > 0;
  fillEll(ctx, c.x, c.y + 8, 9, 3.5, 'rgba(0,0,0,0.3)');
  ctx.save(); ctx.translate(c.x, c.y + 0.9 - (c.hop || 0)); ctx.scale((c.face || 1) * 0.9, 0.9);
  ctx.save(); ctx.translate(-9, 3); ctx.rotate(c.calm ? -0.9 : leap ? -0.6 : Math.sin(t * 6 + c.i) * 0.25); put(helperTail()); ctx.restore();
  put(helper(leap ? 'leap' : c.calm ? 'calm' : 'sit', !!c.i)); ctx.restore();
}
/** Asleep in a loaf, chin on the paws, tail round the front. Stands on y = 0, about 60 wide. */
export function catAsleep(g) {
  const L = [-0.74, -0.67];
  toon(g, (q) => { q.moveTo(-24, 0); q.bezierCurveTo(-30, -24, -6, -34, 10, -31); q.bezierCurveTo(28, -28, 33, -12, 28, 0); q.closePath(); }, C.fur, { cx: 2, cy: -15, rx: 29, ry: 16 }, L, 4);
  for (const [c, w] of [[INK, 13], [C.fur, 9]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(25, -6.5); g.quadraticCurveTo(14, -4, 4, -6.5); g.stroke(); }
  for (const x of [-20, -7]) tEll(g, x, -3.4, 6, 3.4, C.fur, L, 0, 3.4);
  g.save(); g.translate(-13, -17); toon(g, (q) => q.ellipse(1, 9, 13, 5, 0, 0, TAU), C.collar, { cx: 1, cy: 9, rx: 13, ry: 5 }, L, 3); g.scale(0.56, 0.56); catEars(g, false, L, 6.4); catHead(g, 'shut', L, 6.4, 2.8); g.restore();
}
