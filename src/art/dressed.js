// The librarian in a level 3 costume: whatever the perk, no wider than the librarian. Players take what they see for what can be hit, and no perk changes that.
// The body is drawn first, on a canvas of its own; the costume then only paints where there is body (source-atop), so it holds in every pose and for every perk to come.
// What used to hang behind the body (cloak, coat tails, fire) lies on the back now, drawn smaller (BACK), or it would be hidden.
import { drawLookCourierUnder, drawLookCourierOver } from './looks.js';
import { costumeOf } from './looks-rules.js';

const HALF = 46;   // room px round the librarian, before the touch scale: the widest throw, lean and squash
/** How much smaller each costume's back half is drawn, and how far it moves toward the back (in courier units). */
const BACK = { ink: [0.74, 1], zap: [0.72, 0], crit: [0.72, 0], plottwist: [0.76, 0], trilogy: [0.56, 0], popup: [0.56, 0], lastchapter: [0.66, 0] };
const OTHER = [0.62, 0];   // the others only have the second perk's prop there
let layer = null;
const q = { p: { x: 0, y: 0 }, gs: 1 };

/** Where the back half goes: as drawLookCourierUnder()'s p and gs. The same object every call. */
function backFit(build, p, pose, gs) {
  const [z, x] = BACK[build] || OTHER;
  q.p.x = p.x - Math.cos(pose.rot) * x * gs; q.p.y = p.y - Math.sin(pose.rot) * x * gs; q.gs = gs * z;
  return q;
}
/** The whole figure. `fit` = { p, gs } from costumeFit(), or the librarian's own; body(g) draws the librarian, head(g) goes over the back half, face(g) over everything. */
export function drawInCostume(ctx, build, level, p, pose, gs, fit, t, motion, s, body, head, face) {
  const fx = fit.p.x, fy = fit.p.y, fgs = fit.gs;   // costumeFit() answers with one shared object
  drawDressed(ctx, p, gs, body, (g) => {
    const at = { x: fx, y: fy }, back = backFit(costumeOf(build), at, pose, fgs);
    drawLookCourierUnder(g, build, level, back.p, pose, back.gs, t, motion, s);
    head?.(g);
    drawLookCourierOver(g, build, level, at, pose, fgs, t, motion, s);
    face?.(g);
  });
}
/** body(g) and costume(g) draw in the same coordinates as `ctx`, round p; the costume shows only on the body. */
function drawDressed(ctx, p, gs, body, costume) {
  const t = ctx.getTransform(), k = (t && Math.hypot(t.a, t.b)) || 1, half = HALF * gs, n = Math.ceil(half * 2 * k);
  if (!layer) { layer = document.createElement('canvas'); layer.width = layer.height = 0; }
  if (layer.width < n) layer.width = layer.height = n;
  const g = layer.getContext('2d'), side = n / k;
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, layer.width, layer.height);   // all of it: a smooth copy also reads the pixels just outside its box
  g.setTransform(k, 0, 0, k, (half - p.x) * k, (half - p.y) * k);
  body(g);
  g.globalCompositeOperation = 'source-atop';
  costume(g);
  ctx.drawImage(layer, 0, 0, n, n, p.x - half, p.y - half, side, side);
}
