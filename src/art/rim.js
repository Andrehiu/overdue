// The light rim round the librarian's body (src/clarity.js says how strong). One ready-made sprite per librarian, so one drawImage a frame:
// a pale line with an ink line outside it, so it stands out on dark floors, pale costumes and red pages alike.
import { TAU, INK, spr } from '../toon.js';
import { drawCourier } from '../courier-art.js';
import { makeCourier, poseOf } from '../courier-motion.js';
import { drawLibrarian } from './librarians-2.js';

export const RIM_COLOR = '#f4fff9', RIM_W = 2.1, RIM_INK = 1.7;
const HALF = 40, STILL = { x: 0, y: 0 };
const body = (who) => spr(`rim|body|${who}`, HALF, (g) => {
  const pose = { ...poseOf(makeCourier(() => 0.5), 0, false) };
  if (who === 'courier') drawCourier(g, STILL, pose, 0, false, 1); else drawLibrarian(g, who, STILL, pose, 0, false, 1);
});
/** The body grown by r and filled with one colour. */
const grown = (who, r, color) => spr(`rim|${r}|${who}`, HALF, (g) => {
  const c = body(who); for (let i = 0; i < 24; i++) g.drawImage(c, -HALF + Math.cos(i / 24 * TAU) * r, -HALF + Math.sin(i / 24 * TAU) * r, HALF * 2, HALF * 2);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
});
export const rimSprite = (who) => spr(`rim|${who}`, HALF, (g) => {
  const lay = (c) => g.drawImage(c, -HALF, -HALF, HALF * 2, HALF * 2);
  lay(grown(who, RIM_W + RIM_INK, INK)); lay(grown(who, RIM_W, RIM_COLOR));
  g.globalCompositeOperation = 'destination-out'; lay(body(who));
});
/** Moves, leans and squashes with the body (drawCourier's own steps). */
export function drawRim(ctx, who, p, pose, gs, alpha) {
  const c = rimSprite(who), was = ctx.globalAlpha;
  ctx.save(); ctx.globalAlpha = was * alpha;
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift); ctx.scale(gs, gs);
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along); ctx.rotate(pose.rot - pose.vA); ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
  ctx.drawImage(c, -HALF, -HALF, HALF * 2, HALF * 2);
  ctx.restore();
}
