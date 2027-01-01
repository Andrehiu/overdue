// The light rim round the librarian's body (src/clarity.js says how strong). One ready-made sprite per librarian, so one drawImage a frame:
// a teal line with an ink line outside it: the cardigan's colour, which no enemy has. Not pale: the one pale line over the body is the ring round what can be hit (hit-ring.js).
import { TAU, INK, spr } from '../toon.js';
import { drawCourier } from '../courier-art.js';
import { makeCourier, poseOf } from '../courier-motion.js';
import { drawLibrarian } from './librarians-2.js';
import { outfitKey } from './outfits.js';

export const RIM_COLOR = '#37d6bd', RIM_W = 1.8, RIM_INK = 1.4;
const HALF = 40, STILL = { x: 0, y: 0 };
/** `small`: the outfit's hat makes way for a perk's headwear, so its rim does too. */
const nameOf = (who, small) => (who === 'courier' ? `${who}${small && outfitKey() ? '|small' : ''}${outfitKey()}` : who);
const body = (who, small) => spr(`rim|body|${nameOf(who, small)}`, HALF, (g) => {
  const pose = { ...poseOf(makeCourier(() => 0.5), 0, false) };
  if (who === 'courier') drawCourier(g, STILL, pose, 0, false, 1, small); else drawLibrarian(g, who, STILL, pose, 0, false, 1);
});
/** The body grown by r and filled with one colour. */
const grown = (who, r, color, small) => spr(`rim|${r}|${nameOf(who, small)}`, HALF, (g) => {
  const c = body(who, small); for (let i = 0; i < 24; i++) g.drawImage(c, -HALF + Math.cos(i / 24 * TAU) * r, -HALF + Math.sin(i / 24 * TAU) * r, HALF * 2, HALF * 2);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(-HALF, -HALF, HALF * 2, HALF * 2);
});
export const rimSprite = (who, small = false) => spr(`rim|${nameOf(who, small)}`, HALF, (g) => {
  const lay = (c) => g.drawImage(c, -HALF, -HALF, HALF * 2, HALF * 2);
  lay(grown(who, RIM_W + RIM_INK, INK, small)); lay(grown(who, RIM_W, RIM_COLOR, small));
  g.globalCompositeOperation = 'destination-out'; lay(body(who, small));
});
/** Moves, leans and squashes with the body (drawCourier's own steps). */
export function drawRim(ctx, who, p, pose, gs, alpha, small = false) {
  const c = rimSprite(who, small), was = ctx.globalAlpha;
  ctx.save(); ctx.globalAlpha = was * alpha;
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift); ctx.scale(gs, gs);
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along); ctx.rotate(pose.rot - pose.vA); ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
  ctx.drawImage(c, -HALF, -HALF, HALF * 2, HALF * 2);
  ctx.restore();
}
