// A bought cover on a thrown book that has a perk at level 1 or 2 (2.2): the cover stays, the perk happens round it. When: coverStays() in looks-rules.js.
// One sprite per picture, as every other thrown book, and never longer than the perk's own book, so it costs what that one costs.
//
// One entry per perk: under(g, level, f) behind the cover, over(g, level, f) on it (only near its back edge: the cover's mark stays free), x, z = where the cover sits and how big.
import { TAU, INK, spr, toon, tEll, tPoly, stroke } from '../toon.js';
import { LOOK_COL as F } from './looks-base.js';
import { LOOKS2 } from './looks-2-builds.js';
import { ACCENTS } from './looks-combo-art.js';
import { fitOf } from './looks-combo.js';
import { drawFlying } from './outfits.js';

const MID = [0, 0], A = Object.fromEntries(Object.entries(LOOKS2).map(([b, l]) => [b, { ...l.art, c: l.col }]));
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const drop = (g, x, y, r) => tEll(g, x, y, r, r * 0.92, F.ink, MID, 0, 3);

export const ROUND = {
  ink: {   // sunk in a drop of ink that drips behind it
    under(g, level, f) {
      for (let i = 0, n = level + 1; i < n; i++) drop(g, -16 - i * 4.4 - f * 1.4, (i + f) % 2 ? 2.8 : -2.8, 3.6 - i * 0.5);
      toon(g, (q) => { q.moveTo(-19, 0); q.quadraticCurveTo(-9, -11, 2, -10.6); q.quadraticCurveTo(13.5, -10, 13.5, 0); q.quadraticCurveTo(13.5, 10, 2, 10.6); q.quadraticCurveTo(-9, 11, -19, 0); }, F.ink, { cx: 0, cy: 0, rx: 14, ry: 10.6 }, [-0.3, 0]);
    },
  },
  zap: {   // riding a lightning bolt
    under(g, level, f) {
      const j = [0, 1.8, -1.6][f], k = level * 1.6;
      tPoly(g, [[23, -1 + j * 0.4], [7, -12.4], [5, -7], [-10, -12.4 - j], [-9, -5], [-21 - k, -1 + j], [-6, 12.4], [-4, 7], [9, 12.4 - j], [8, 5]], F.zap, MID);
      if (level > 1) stroke(g, [[13, -9 - j], [16, -12 + j], [20, -9]], F.zapPale, 1.6);
    },
  },
  crit: {   // a dart: nib in front, feather behind
    under(g, level, f) {
      const len = 4 + level * 5 + f * 1.5;
      g.globalAlpha = 0.75; tPoly(g, [[-14, -1.8], [-14 - len, 0], [-14, 1.8]], F.quill, MID, 0.1); g.globalAlpha = 1;
      tPoly(g, [[-6, -3.4], [-20, -9], [-16, 0], [-20, 9], [-6, 3.4]], F.quill, MID, 4);
      tPoly(g, [[7, -7.4], [24, 0], [7, 7.4]], F.quill, MID, 4); stroke(g, [[11, 0], [17, 0]], INK, 1.2);
    },
  },
  bookmark: {   // the long green ribbon
    under(g, level, f) {
      const w = A.bookmark.wave(-7, -24 - level * 13, 5.6, f * 2.1), [ex, ey] = w[14], [px, py] = w[12];
      A.bookmark.swallow(g, ex, ey, Math.atan2(py - ey, px - ex), 3.4); stroke(g, w, INK, 9); stroke(g, w, A.bookmark.c.ribbon, 5); stroke(g, w.map(([x, y]) => [x, y - 1]), A.bookmark.c.pale, 1.1);
    },
    over(g) { rect(g, -8, -6, 2.6, 12, A.bookmark.c.ribbon); },
  },
  spinebreaker: {   // a heavy volume with brass corners, shedding stone
    z: 1.45,
    under(g, level, f) { for (let i = 0; i < level + 1; i++) { const y = [-7, 6, 0][i], x = -18 - i * 2.4 - f * 2; rect(g, x - 2.8, y - 2.8, 5.6, 5.6, INK); rect(g, x - 1.6, y - 1.6, 3.2, 3.2, A.spinebreaker.c.dust); } g.fillStyle = INK; g.beginPath(); g.roundRect(-14.4, -11.6, 28.8, 23.2, 2.4); g.fill(); },
    over(g) {
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        const x = u * 12.4, y = v * 9.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - u * 6, y); g.lineTo(x, y - v * 6); g.closePath(); g.fillStyle = A.spinebreaker.c.brass; g.fill(); stroke(g, [[x - u * 6, y], [x, y - v * 6]], INK, 1.4);
      }
    },
  },
  plottwist: {   // on a thin arrow, half white, half black
    z: 0.95,
    under(g, level, f) {
      const C = A.plottwist.c, b = -16 - level * 5;
      tPoly(g, [[b - 4, -5.6 - f], [b + 6, -3], [b + 6, 3], [b - 4, 5.6 + f], [b + 1, 0]], C.grey, MID, 4);
      tPoly(g, [[b + 2, -3], [9, -3.4], [11, -6], [29, 0], [11, 6], [9, 3.4], [b + 2, 3]], C.white, MID, 4);
      g.beginPath(); g.moveTo(b + 2, 0); g.lineTo(29, 0); g.lineTo(11, 6); g.lineTo(9, 3.4); g.lineTo(b + 2, 3); g.closePath(); g.fillStyle = C.black; g.fill();
    },
  },
  dewey: {   // on paper wings
    x: 1, z: 0.9,
    under(g, level, f) { A.dewey.bird(g, f, 1); if (level > 1) { g.save(); g.translate(-23, -11); A.dewey.bird(g, (f + 1) % 2, 0.42); g.restore(); } },
  },
  trilogy: {   // the middle one of three
    x: 4,
    under(g, level, f) {
      if (level > 1) for (const y of [-10, 0, 10]) stroke(g, [[-14 - f * 3 + (y ? 0 : 5), y], [-20 - level - f * 2 + (y ? 0 : 5), y]], A.trilogy.c.pale, 1.6);
      A.trilogy.volume(g, -2, -10, 1); A.trilogy.volume(g, -2, 10, 3);
    },
  },
  audiobook: {   // on a record
    z: 0.86,
    under(g, level) { const s = level > 1 ? 13 : 12.4; tEll(g, 0, 0, s, s, A.audiobook.c.vinyl, MID); for (const a of [1.2, 1.2 + Math.PI]) { g.strokeStyle = A.audiobook.c.pale; g.lineWidth = 2.6; g.lineCap = 'butt'; g.beginPath(); g.arc(0, 0, 9.4, a, a + 0.7); g.stroke(); } if (level > 1) { g.strokeStyle = A.audiobook.c.label; g.lineWidth = 1.2; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.stroke(); } },
  },
  popup: {   // its paper unfolds in the first moments of the flight
    under(g, level, f) {
      const C = A.popup.c; if (!f) return;
      for (const s of [-1, 1]) A.popup.page(g, s, f === 1 ? 11 : 18, f === 1 ? 4 : 1);
      if (f === 2) for (const s of [-1, 1]) { tPoly(g, [[-7, s * 7], [-1, s * 15], [5, s * 7]], C.sky, MID, 3.4); if (level > 1) tPoly(g, [[3, s * 7], [6, s * 12], [10, s * 7]], C.mint, MID, 3.4); }
    },
  },
  librarycat: {   // small round ears in front, paw prints behind
    under(g, level) {
      const C = A.librarycat.c;
      for (let i = 0; i < level + 1; i++) { const x = -19 - i * 11.5, y = i % 2 ? 6 : -6, z = 0.18 - i * 0.012; A.librarycat.print(g, x, y, z * 1.55, INK); A.librarycat.print(g, x, y, z, C.pale); }
      for (const s of [-1, 1]) tEll(g, 9.8, s * 5, 5, 3.6, C.fur, MID, s * 0.35, 4);
    },
    over(g) { rect(g, -8, -6, 2, 12, A.librarycat.c.collar); },
  },
  lastchapter: {   // burning at the back
    x: 1,
    under(g, level, f) { const l = 14 + level * 5, j = [0, 3, -2][f]; A.lastchapter.tongue(g, -5, -6, 0.2, l + j, 4.6); A.lastchapter.tongue(g, -5, 6, -0.2, l - j, 4.6); A.lastchapter.tongue(g, -8, 0, 0, l + 5 - j, 5.2); },
    over(g) { stroke(g, [[-7, 6], [-5, 3.6], [-8, 1.4], [-5, -1], [-8, -3.6], [-6, -6]], A.lastchapter.c.char, 2.4); },
  },
};
const cover = (g, r, id) => { g.save(); g.translate(r.x || 0, 0); if (r.z) g.scale(r.z, r.z); drawFlying(g, id); g.restore(); };

/** How the sprite lies: the perk's own book's size, or the size the two perks' book has. */
const fit = (b, level, second, k) => (second ? fitOf(b, level, second, k) : k);
const framesOf = (k) => (k.spin ? 1 : k.frames);
const sprite = (b, level, second, k, f, id) => {
  const q = fit(b, level, second, k), r = ROUND[b];
  return spr(`lv|${b}|${level}|${second || ''}|${f}|c:${id}`, q.half, (g) => {   // ends in the cover's key, so taking the cover off frees it (outfits.js)
    g.translate(q.back, 0);
    const accent = () => { g.save(); g.translate(q.front ? q.nose : q.tail, 0); ACCENTS[second][1](g, f & 1); g.restore(); }, over = q.front || b === 'bookmark' || b === 'librarycat';
    if (second && !over) accent();
    g.save(); r.under(g, second && b === 'bookmark' ? level - 1 : level, f); g.restore();
    if (second && over) accent();   // still behind the cover
    cover(g, r, id); r.over?.(g, level, f);
  });
};
/** { c, back, band, spin }: the sprite of this moment. `k` = the perk's own book entry (looks.js). */
export function coverBook(b, level, second, k, id, x, t, motion, s) {
  const n = framesOf(k), f = k.frame ? k.frame(s, motion) : motion ? Math.floor(Math.max(0, t + x * 0.003) * 12) % n : 0, q = fit(b, level, second, k);
  return { c: sprite(b, level, second, k, f, id), back: q.back, band: Math.max(q.band, 11), spin: second ? 0 : k.spin || 0 };
}
export function warmCover(b, level, second, k, id) { for (let f = 0; f < framesOf(k); f++) sprite(b, level, second, k, f, id); }
