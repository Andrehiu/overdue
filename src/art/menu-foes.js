// Front-facing portraits for "Stopped by" (2.2 menu style, not wired in yet). Only monsters whose room sprite is seen from above need one here;
// the others are drawn by enemy-art.js at portrait size. Each draws about 100 x 100 units around (0, 0).
import { INK, light, tEll, tBox, tPoly, toon, fillEll, stroke, eyeWhite } from '../toon.js';
import { COL } from '../enemy-art.js';

const SKIN = '#f1b98a', HAIR = COL.patron.hair || '#d9742e', COAT = '#5a2f52';
export const FOE_PORTRAIT = {
  /** The Loud Patron, mid-shout with the megaphone. */
  patron(g) {
    toon(g, (q) => { q.moveTo(-40, 56); q.quadraticCurveTo(-38, 22, 0, 21); q.quadraticCurveTo(38, 22, 40, 56); q.closePath(); }, COAT, { cx: 0, cy: 40, rx: 40, ry: 20 });
    tPoly(g, [[-13, 22], [13, 22], [0, 40]], '#ffd3ce', undefined, 3);
    tEll(g, 0, -42, 14, 12, HAIR); tEll(g, 0, -12, 34, 34, HAIR); tEll(g, 0, -3, 27, 28, SKIN);
    toon(g, (q) => { q.moveTo(-28, -8); q.quadraticCurveTo(-26, -34, 2, -34); q.quadraticCurveTo(27, -33, 28, -8); q.quadraticCurveTo(14, -24, -4, -21); q.quadraticCurveTo(-18, -19, -28, -8); q.closePath(); }, HAIR, { cx: 0, cy: -24, rx: 28, ry: 12 });
    for (const s of [-1, 1]) { fillEll(g, s * 11, -5, 11.5, 10.5, INK); fillEll(g, s * 11, -5, 9.6, 8.8, '#e0318c'); eyeWhite(g, s * 11, -5, 6.6); fillEll(g, s * 11 + 1, -4.4, 2.8, 3.2, INK); stroke(g, [[s * 21, -19], [s * 5, -13]], INK, 4); }
    toon(g, (q) => { q.moveTo(-12, 8); q.quadraticCurveTo(0, 5, 12, 8); q.quadraticCurveTo(11, 23, 0, 23); q.quadraticCurveTo(-11, 23, -12, 8); q.closePath(); }, '#7a1d32', { cx: 0, cy: 14, rx: 2, ry: 2 }, undefined, 3); fillEll(g, 0, 19, 6, 3, '#ff7d8f'); g.fillStyle = '#fff'; g.fillRect(-7, 7.6, 14, 3.4);
    g.save(); g.translate(35, 26); g.rotate(-0.32); tPoly(g, [[-15, -5], [8, -16], [8, 16], [-15, 5]], '#ffcf4a'); tEll(g, 9, 0, 5.5, 17, light('#ffcf4a', 0.45)); fillEll(g, 9.5, 0, 2.6, 11, INK); tBox(g, -8, 4, 7, 14, 3, '#c9941c'); g.restore(); tEll(g, 27, 40, 8, 7, SKIN);
  },
};
