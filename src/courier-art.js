// The Book Courier as a paper puppet (v1.31.0, Cast redesign R1). Replaces the single cached sprite of v1.26.0.
// Nine cached toon parts (feet x2, satchel, off arm, body + strap, book arm hand, head, cap; the book rides in the hand sprite), composed
// every frame from the pose in src/courier-motion.js. Facing +x before rotation. At most 10 drawImage calls per frame; no path building.
//
// Light: world upper-left. The courier rotates to the aim, so every part is cached per 8 light angles (lightBucket) and drawn from the bucket
// its own rotation sees. The highlight steps in 45 degrees; no per-frame gradient, clip or tint. 8 buckets x 9 parts x (coffee) x (studs) stay
// tiny (each part is under 40 px square at 3x) and are built lazily the first time an angle is needed.

import { TAU, INK, spr, white, lightBucket, bucketVec, tEll, tBox, fillEll, stroke } from './toon.js';
import { PLAYER } from './palette.js';
import { worn } from './wardrobe.js';
import { coverKey, drawHat, drawTomeAt, drawTrim, jacketOf, outfitKey } from './art/outfits.js';

const COFFEE = '#c69c6d', SKIN = '#f1c27d', LEATHER = '#8a5a2b', STRAP = '#5a3818', GOLD = '#ffd54a';
const CREAM = 'rgba(243,230,200,0.9)';   // pale rim round the body (v1.24.0: the player is the brightest silhouette)

/** One cached part: `draw(g, L)` paints it around (0,0); key variants (studs, coffee, flash) pick different sprites. */
const part = (name, b, variant, half, draw) => spr(`cp|${name}|${b}|${variant}`, half, (g) => draw(g, bucketVec(b)));
const jacket = (coffee) => (coffee ? COFFEE : jacketOf());

const drawFoot = (g, L) => { tEll(g, 0, 0, 3.6, 2.6, '#7a4a22', L); };
const drawSatchel = (g, L, studs) => {
  tBox(g, -7, -7.6, 14, 15.2, 3, LEATHER, L);
  g.fillStyle = '#a86f38'; g.beginPath(); g.roundRect(-6.2, -6.8, 6.6, 13.6, 2.4); g.fill();   // lighter flap
  g.fillStyle = STRAP; g.fillRect(0.4, -6.8, 1, 13.6);
  g.fillStyle = '#d4a72c'; g.fillRect(-2.6, -1.6, 3, 3.2);
  g.fillStyle = GOLD;   // one gold stud per kit packed
  for (let i = 0; i < studs; i++) { g.beginPath(); g.arc(-3.6, (i - (studs - 1) / 2) * 4.2, 1.4, 0, TAU); g.fill(); }
};
const drawOffArm = (g, L, coffee) => { tEll(g, 0, 0, 4.4, 3.4, jacket(coffee), L); tEll(g, 4.6, -1, 2.7, 2.7, SKIN, L); };
const drawBody = (g, L, coffee) => {
  fillEll(g, 0, 0, 12.6, 16.4, CREAM);
  tEll(g, 0, 0, 9.5, 13.5, jacket(coffee), L);
  if (!coffee) drawTrim(g);
  stroke(g, [[-8, -9], [5, 10]], STRAP, 3); stroke(g, [[-8, -9], [5, 10]], '#a86f38', 1.2);
  fillEll(g, -1.5, 0.5, 1.3, 1.3, GOLD);
};
const drawBookArm = (g, L, coffee) => { tEll(g, 0, 0, 5.2, 3.6, jacket(coffee), L); };
const drawHand = (g, L, book) => {   // the hand, with your book in it unless the throw just left it
  if (book) {
    g.save(); g.translate(2.2, 0); g.rotate(0.15);
    if (worn.cover !== 'plain') drawTomeAt(g, 3.2, 0.5, 7.8, L);
    else { tBox(g, -1, -4.5, 8, 10, 1.6, PLAYER.book, L); g.fillStyle = '#f3ead2'; g.fillRect(5.2, -3.7, 1.4, 8.4); g.fillStyle = '#d4a72c'; g.fillRect(-1, 0, 7.6, 1.1); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0.6, -4.5, 3.6, 1.2); }
    g.restore();
  }
  tEll(g, 0, 0, 2.8, 2.8, SKIN, L);
};
const drawHead = (g, L, bald) => {
  tEll(g, 0, 0, 7.4, 7.4, SKIN, L);
  if (bald) { fillEll(g, -1.8, 0, 5.4, 5.8, '#3a2418'); fillEll(g, -2.8, -1.6, 2, 1.5, '#5a3a26'); }
};

const P_FOOT = (b) => part('foot', b, '', 7, drawFoot);
const P_SAT = (b, s) => part('sat', b, s, 12, (g, L) => drawSatchel(g, L, s));
const P_OFF = (b, c) => part('off', b, +c + outfitKey(), 11, (g, L) => drawOffArm(g, L, c));
const P_BODY = (b, c) => part('body', b, +c + outfitKey(), 20, (g, L) => drawBody(g, L, c));
const P_BARM = (b, c) => part('barm', b, +c + outfitKey(), 9, (g, L) => drawBookArm(g, L, c));
const P_HAND = (b, bk) => part('hand', b, +bk + (bk ? coverKey() : ''), 13, (g, L) => drawHand(g, L, bk));
const P_HEAD = (b, bald) => part('head', b, +bald, 11, (g, L) => drawHead(g, L, bald));
const P_CAP = (b, small) => (worn.outfit === 'courier' ? part('cap', b, '', 16, (g, L) => drawHat(g, L)) : part('cap', b, +small + outfitKey(), 18, (g, L) => drawHat(g, L, worn.outfit, small)));
/** The courier's silhouette tinted teal, for the dash ghosts (cached, drawn at low alpha). */
export const courierGhost = () => spr('cp|ghost', 20, (g) => { fillEll(g, 0, 0, 11.5, 15.4, '#9be7dc'); g.fillStyle = '#9be7dc'; g.fillRect(-20, -8, 14, 16); });

const draw = (ctx, c, flash, x, y, rot = 0) => {
  const s = flash ? white(c) : c;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
  ctx.drawImage(s, -s.half, -s.half, s.half * 2, s.half * 2);
  ctx.restore();
};
/** Cheaper draw for parts that need no rotation of their own. */
const at = (ctx, c, flash, x, y) => { const s = flash ? white(c) : c; ctx.drawImage(s, x - s.half, y - s.half, s.half * 2, s.half * 2); };

/**
 * Draw the courier at (p.x, p.y) from a pose. `gs` = touch scale (1.3). The caller has set globalAlpha for the invulnerability blink.
 * `smallHat` = a perk's headwear is worn (perkHeadwear() in art/looks-rules.js): only a plain cap in the outfit's colours goes under it.
 * Order, back to front: feet, satchel, off arm, body, book arm, hand (+ book), head, cap.
 */
export function drawCourier(ctx, p, pose, studs, coffee, gs, smallHat = false) {
  const rot = pose.rot, bk = lightBucket(rot), fl = pose.flash;
  ctx.save();
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift);
  if (gs !== 1) ctx.scale(gs, gs);
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along);   // squash and stretch along the move direction (the whole puppet, as in the mock)
  if (pose.feetOn) { const fb = lightBucket(pose.vA), f = P_FOOT(fb); at(ctx, f, fl, pose.feet, -4.5); at(ctx, f, fl, -pose.feet, 4.5); }
  ctx.rotate(-pose.vA); ctx.rotate(rot);
  if (pose.throwSX !== 1 || pose.breath !== 1) ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
  // satchel (spring lag + a small tilt)
  ctx.save(); ctx.translate(-13 + pose.satX, pose.satY); if (pose.satTilt) ctx.rotate(pose.satTilt); at(ctx, P_SAT(bk, studs), fl, 0, 0); ctx.restore();
  at(ctx, P_OFF(bk, coffee), fl, 3 + pose.arm, -11.5);
  at(ctx, P_BODY(bk, coffee), fl, 0, 0);
  at(ctx, P_BARM(bk, coffee), fl, 6 + pose.armX * 0.6, 10);
  draw(ctx, P_HAND(bk, pose.showBook), fl, 11 + pose.armX, 10.5);
  head(ctx, pose, bk, smallHat);
  ctx.restore();
}
/** The head turns on its own when idle; the cap rides on it, pushed about by its spring. */
function head(ctx, pose, bk, smallHat) {
  const fl = pose.flash;
  ctx.save(); ctx.translate(2.5, 0); if (pose.headTurn) ctx.rotate(pose.headTurn);
  at(ctx, P_HEAD(bk, !pose.capOn), fl, 0, 0);
  if (pose.capOn) at(ctx, P_CAP(bk, smallHat), fl, -1 + pose.capX, pose.capY);
  ctx.restore();
}
/** The head once more, over what a perk's costume puts on the back. */
export function drawCourierHead(ctx, p, pose, gs, smallHat = false) {
  ctx.save();
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift); ctx.scale(gs, gs);
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along); ctx.rotate(pose.rot - pose.vA); ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
  head(ctx, pose, lightBucket(pose.rot), smallHat);
  ctx.restore();
}

/** The star shape for the hurt halo (drawn as a handful of tiny paths for 0.75 s only). */
function star(ctx, x, y) {
  ctx.fillStyle = GOLD; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.3 : 3.2, a = (i / 10) * TAU - Math.PI / 2; ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
  ctx.fill();
}
/** World-space extras: dust and pages (the shared particle list), the flying cap, the three stars. Called before and after the puppet. */
export function drawCourierBelow(ctx, m) {
  for (const q of m.parts) {
    if (q.k !== 'dust') continue;
    const k = q.life / q.max, r = q.r * (1.6 - k);
    ctx.globalAlpha = k * 0.55; fillEll(ctx, q.x, q.y, r, r * 0.7, '#d8c3a0');
  }
  ctx.globalAlpha = 1;
}
export function drawCourierAbove(ctx, m, p, pose, smallHat = false) {
  if (pose.capFly) {
    const cx = p.x + pose.capDX * pose.capD, cy = p.y + pose.capDY * pose.capD, s = 1 + pose.capZ / 90;
    fillEll(ctx, cx + 2, cy + 4, 6, 3, 'rgba(0,0,0,0.35)');
    ctx.save(); ctx.translate(cx, cy - pose.capZ); ctx.rotate(pose.rot + pose.capRot); ctx.scale(s, s);
    const c = P_CAP(lightBucket(pose.rot + pose.capRot), smallHat); ctx.drawImage(c, -c.half, -c.half, c.half * 2, c.half * 2);
    ctx.restore();
  }
  if (pose.stars) for (let i = 0; i < 3; i++) { const a = pose.starPhase + (i * TAU) / 3; star(ctx, p.x + Math.cos(a) * 13, p.y - 8 + Math.sin(a) * 5); }
  for (const q of m.parts) {
    if (q.k !== 'page') continue;
    ctx.globalAlpha = Math.min(1, (q.life / q.max) * 2);
    ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.r);
    ctx.fillStyle = INK; ctx.fillRect(-3.5, -4.5, 7, 9); ctx.fillStyle = '#f3ead2'; ctx.fillRect(-2.7, -3.7, 5.4, 7.4);
    ctx.fillStyle = '#bfae8e'; ctx.fillRect(-1.8, -2, 3.6, 0.8); ctx.fillRect(-1.8, 0, 3.6, 0.8);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}
