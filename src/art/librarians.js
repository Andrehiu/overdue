// Two new librarians (art-librarians-1): the Cat and the Janitor, their rescue poses, and the "Who works tonight?" screen.
// Drawing only: no state, no timers, no particles, no Math.random. Art never changes hitboxes, timing or behaviour.
//
// CONTRACT. `who` = 'cat' | 'janitor'. `p`, `pose`, `gs` are what drawCourier() gets today (pose from poseOf()). `t` = game.time (s), `motion` = settings.motion.
//  s = the extra state the game supplies: { act, k, t, motion, bucket, angle, reach, half }. Reuse one object. Every field may be missing.
//   act    'idle' | 'run' | 'throw' | 'dash' | 'hiss-windup' | 'hiss' (cat) | 'sweep' | 'hurl' (janitor) | 'shush' | 'hurt' | 'down' | 'cheer' | 'trapped' | 'freed'
//          idle and run (or no act) take everything from `pose`, which also shows a throw, a hurt and a cheer by itself. With reduced motion poseOf() is neutral, so pass
//          act for throw, dash, hurt and cheer then: each has a still picture.
//   k      progress of that act, 0..1. The hiss scares enemies when 'hiss' starts (k = 0). The hurl swings back first and the pages leave at HURL_RELEASE:
//          if the rules throw them at once, start act 'hurl' at k = HURL_RELEASE.
//   bucket janitor: 0..4, 0 = empty, 4 = full. After HURL_RELEASE it is drawn empty whatever this says.
//   angle, reach, half   janitor sweep: world angle of the middle of the sweep (any direction, whatever the aim is), reach in world px and half the arc in radians, from the
//          player's centre. Defaults: the aim, SWEEP.reach, SWEEP.half. The mop's tip and the row of suds end exactly at the reach.
//
//  Layer 1, FLOOR (after drawWaterLive(), before drawTelegraph()):
//   drawHiss(ctx, p, s)                           cat, while act = 'hiss-windup' (ticks at the full reach) or 'hiss' (the burst). s.reach in world px, default HISS_REACH.
//   drawSweep(ctx, p, s)                          janitor, while act = 'sweep'. Needs s.angle.
//  Layer 2, BOOKS: drawHurled(ctx, x, y, angle, t, motion, scale)   one page flying back, instead of drawThrownBook(). angle = flight direction.
//  Layer 3, PLAYER (inside drawPlayer(), alpha already set):
//   const c = costumeFit(who, build, p, pose, gs)                        where a level 3 costume of looks.js sits on this librarian: use c.p and c.gs in the two costume calls
//   drawLookCourierUnder(ctx, build, level, c.p, pose, c.gs, t, motion)
//   drawLibrarian(ctx, who, p, pose, studs, coffee, gs, s)               instead of drawCourier(). studs = a gold stud per kit packed. coffee = the jacket turns coffee brown
//   drawLookCourierOver(ctx, build, level, c.p, pose, c.gs, t, motion)
//   drawLibrarianOver(ctx, who, build, p, pose, gs, s)                   level 3 only (pass build null below that): ears, bucket and (Zap) face again, on top of the costume
//   drawLibrarianAbove(ctx, who, m, p, pose)                             instead of drawCourierAbove(): glasses or cap flying off, stars, loose pages
//   librarianGhost(who)                                                  instead of courierGhost() in drawDashTrail()
//  Layer 4, AFTER renderLights():
//   drawHissTop(ctx, p, s) · drawSweepTop(ctx, p, s)   the claws as thin lines / the suds again, so the reach reads in the dark
//   drawBucketPips(ctx, p, bucket, gs, t, motion)                        four pages under the janitor's feet: small and hollow or filled, then larger and all gold with an arrow when full
//   drawHelpSign(ctx, p, t, motion)                                      above a trapped librarian
//  Rescue in a room: drawLibrarian(..., { act: 'trapped' }), then act 'freed' with k 0..1. Both face the viewer whatever the aim. FREED_LIFE is a good length.
//  Choice screen (needs shelf.js, and its SHELF_CSS on the page): mountWho(el, { list, tonight, safe, dpr, onPick, onStart, onBack }) -> { update(list, tonight), paint() }. el fills the
//   stage and has a position; call paint() after a resize. list = 1 to 7 of { id, found, hearts, book, line }: found = playable; hearts = the real total with upgrades (HUD hearts, "+" past 15);
//   book = a book id of shelf.js or a title. Tapping a portrait shows its card (onPick for a found one); Start gives onStart(id). Or drive it like the shelf: drawWhoScreen() + whoHits().
//   registerWho(id, { name, short, hearts, line, book, portrait })   adds a later librarian. An id nobody registered shows as a hidden someone.
//   drawWho(ctx, id, found, x, y, w, h, density)                     the portrait alone, or the hidden figure with "?".
//  warmLibrarian(who)                             builds the standing sprites when that librarian is picked, so the first turn has no hitch.
//
// SIZE. Drawn for the same 13 px body as the courier (courier: 38 x 30 units before gs). Only thin parts reach further: tail, ears, mop.
// COST. One cached sprite per part and light direction (8), built the first time it is seen. No path is built per frame. Counts and drawImage per frame: printed by test/art-librarians.test.js.
import { TAU, INK, GOLD, spr, white, lightBucket, bucketVec, toon, tEll, tBox, tPoly, fillEll, stroke, light, dark } from '../toon.js';
import { drawCourierAbove } from '../courier-art.js';
import { PLAYER } from '../palette.js';
import { heartsView } from '../courier.js';
import { FONT, BOOKS, bookOf, drawEmblem, mountHits } from './shelf.js';

export const WHO_IDS = ['courier', 'cat', 'janitor'];
export const ACTS = { cat: ['idle', 'run', 'throw', 'dash', 'hiss-windup', 'hiss', 'shush', 'hurt', 'down', 'cheer', 'trapped', 'freed'], janitor: ['idle', 'run', 'throw', 'dash', 'sweep', 'hurl', 'shush', 'hurt', 'down', 'cheer', 'trapped', 'freed'] };
export const HISS_REACH = 95, HURL_RELEASE = 0.5, FREED_LIFE = 0.9, BUCKET_FULL = 4;
export const SWEEP = { reach: 66, half: 1.15 };
/** Every colour the two of them use (test: none is an enemy hue). */
export const COL = {
  fur: '#f5ead0', point: '#565069', earIn: '#9c96ad', iris: '#8fe9ff', cardigan: '#2bb3a3', collar: '#fff6dc', gold: GOLD, burst: '#d9fff2',
  suit: '#4f86d9', strap: '#2f559c', shirt: '#f0ead8', skin: '#7f6b5a', tache: '#fdf6e8', cap: '#46d1be', brim: '#0d3d37', steel: '#a9bccb', steelIn: '#2c3b4c', handle: '#d8b55a', mop: '#dff6ee', mopRest: '#93b3b8', water: '#7fd8e8', page: '#f7efd8', pageLine: '#9a937f',
};
const C = COL, RIM = 'rgba(243,230,200,0.9)', COFFEE = '#c69c6d', NONE = {};

// ---------------------------------------------------------------- helpers
const clamp01 = (v) => Math.max(0, Math.min(1, v || 0));
const ease = (k) => k * k * (3 - 2 * k);
const at = (ctx, c, x, y, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
function turn(ctx, c, x, y, rot, sx = 1, sy = sx) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy); at(ctx, c, 0, 0); ctx.restore(); }
const part = (name, b, v, half, draw) => spr(`lb|${name}|${b}|${v}`, half, (g) => draw(g, bucketVec(b), v));
const flat = (name, half, draw) => spr(`lb|${name}`, half, draw);
/** Whole bucket step 0..4. Only 0 looks empty and only a full bucket looks full, even if the game counts in fractions. */
export const bucketStep = (n) => (!(n > 0) ? 0 : n >= BUCKET_FULL ? BUCKET_FULL : Math.max(1, Math.min(BUCKET_FULL - 1, Math.round(n))));
/** The act on show: what the game says, or else what the shared pose already knows. */
const actOf = (pose, s) => (s.act && s.act !== 'idle' && s.act !== 'run' ? s.act : pose.spin ? 'cheer' : pose.capOn ? null : 'hurt');
const FACE = { 'hiss-windup': 'hiss', hiss: 'hiss', hurt: 'hurt', down: 'out', cheer: 'happy', freed: 'happy' };

/** The same moves as drawCourier(): lean, recoil, hop, squash, turn, throw, breath. `feet(b)` draws in the move direction, `body(b)` in the aim's. */
function puppet(ctx, p, pose, gs, rot, lift, feet, body) {
  ctx.save();
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift - lift);
  if (gs !== 1) ctx.scale(gs, gs);
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along);
  if (feet && pose.feetOn) feet(lightBucket(pose.vA));
  ctx.rotate(rot - pose.vA); ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
  body(lightBucket(rot));
  ctx.restore();
}
/** Rescue poses always face the viewer. */
const rotOf = (pose, act) => (act === 'trapped' || act === 'freed' ? Math.PI / 2 : pose.rot);
const liftOf = (act, k, motion) => (act === 'freed' ? (motion ? Math.abs(Math.sin(k * Math.PI * 2)) * 9 : 5) : 0);

// ---------------------------------------------------------------- shared faces
function face(g, kind, x, dy, r, iris) {
  for (const s of [-1, 1]) {
    const y = s * dy;
    if (kind === 'happy') { g.strokeStyle = INK; g.lineWidth = 1.9; g.beginPath(); g.arc(x - 1.2, y, r * 0.72, -1.3, 1.3); g.stroke(); continue; }
    if (kind === 'hurt') { stroke(g, [[x - r * 0.7, y + s * r * 0.8], [x + r * 0.5, y], [x - r * 0.7, y - s * r * 0.8]], INK, 1.9); continue; }
    if (kind === 'out') { const q = r * 0.65; stroke(g, [[x - q, y - q], [x + q, y + q]], INK, 1.8); stroke(g, [[x - q, y + q], [x + q, y - q]], INK, 1.8); continue; }
    fillEll(g, x, y, r + 1, r + 1, INK); fillEll(g, x, y, r, r, iris || '#fff');
    if (iris) fillEll(g, x + r * 0.2, y, r * 0.78, kind === 'hiss' ? r * 0.18 : r * 0.42, INK); else fillEll(g, x + r * 0.3, y, r * 0.52, r * 0.52, INK);
    fillEll(g, x + r * 0.35, y - r * 0.4, r * 0.26, r * 0.26, '#fff');
    if (kind === 'hiss') { g.fillStyle = C.point; g.beginPath(); g.moveTo(x - r - 1, y + s * (r + 1.5)); g.lineTo(x + r * 0.2, y + s * (r + 1.5)); g.lineTo(x - r - 0.6, y - s * r); g.fill(); }
  }
}
const speedLines = () => flat('speed', 26, (g) => { for (const [y, a, b] of [[-11, -24, -9], [0, -25, -14], [11, -23, -8]]) { stroke(g, [[a, y], [b, y]], INK, 4.6); stroke(g, [[a, y], [b, y]], C.burst, 2.2); } });
const hushLines = () => flat('hush', 14, (g) => { for (const [r, w] of [[5, 0.75], [9.5, 0.7]]) for (const [c, l] of [[INK, 4], ['#ffffff', 1.9]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(-4, 0, r, -w, w); g.stroke(); } });
const blueBook = (g, L) => {
  g.save(); g.translate(2.2, 0); g.rotate(0.15); tBox(g, -1, -4.5, 8, 10, 1.6, PLAYER.book, L);
  g.fillStyle = C.page; g.fillRect(5.2, -3.7, 1.4, 8.4); g.fillStyle = '#d4a72c'; g.fillRect(-1, 0, 7.6, 1.1); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0.6, -4.5, 3.6, 1.2); g.restore();
};

// ---------------------------------------------------------------- the Cat: cream fur, slate ears, paws, mask and tail, teal cardigan, gold reading glasses
const CAT = {
  tail: (b, puff) => part('ctail', b, +puff, 27, (g, L) => {   // the root is at (0,0), the tail runs to -x
    const pts = puff ? [[-2, 0], [-7, 1.5], [-12, 1], [-17, -2.5], [-20, -8]] : [[-1, 0], [-6, 2.4], [-11.5, 2], [-16, -2], [-18, -8]], w = puff ? 9 : 5;
    const line = (c, lw, n) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(...pts[5 - n]); for (let i = 6 - n; i < 5; i++) g.lineTo(...pts[i]); g.stroke(); };
    line(INK, w + 4.4, 5); line(C.fur, w, 5); line(C.point, w, 3);
    if (puff) for (const [x, y] of pts.slice(1)) for (const s of [-1, 1]) tPoly(g, [[x + 2, y + s * 3], [x - 2.5, y + s * 8], [x - 3, y + s * 3]], x < -10 ? C.point : C.fur, L, 0.1);
    g.save(); g.translate(L[0] * 1.2, L[1] * 1.2); line('rgba(255,255,255,0.3)', 1.3, 5); g.restore();
  }),
  paw: (b) => part('cpaw', b, '', 7, (g, L) => tEll(g, 0, 0, 3.6, 2.8, C.point, L)),
  body: (b, coffee, studs) => part('cbody', b, `${+coffee}${studs}`, 18, (g, L) => {
    fillEll(g, -1, 0, 12.6, 14, RIM); tEll(g, -1, 0, 9.6, 11.2, coffee ? COFFEE : C.cardigan, L);
    toon(g, (q) => q.ellipse(4.5, 0, 4.2, 7, 0, 0, TAU), C.collar, { cx: 4.5, cy: 0, rx: 4.2, ry: 7 }, L, 2.4);
    for (let i = 0; i < studs; i++) fillEll(g, -7.4, (i - (studs - 1) / 2) * 4.4, 1.5, 1.5, GOLD);
    if (!studs) stroke(g, [[-8, -4], [-8, 4]], dark(coffee ? COFFEE : C.cardigan, 0.4), 1.4);
  }),
  puff: (b) => part('cpuff', b, '', 26, (g, L) => { const p = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, r = i % 2 ? 13 : 20 - (i % 3); p.push([Math.cos(a) * r - 2, Math.sin(a) * r]); } tPoly(g, p, C.fur, L); }),
  arm: (b, coffee) => part('carm', b, +coffee, 11, (g, L) => { tEll(g, -1.5, 0, 4.4, 3.2, coffee ? COFFEE : C.cardigan, L); tEll(g, 3.2, 0, 3.1, 3.1, C.point, L); }),
  hand: (b, book) => part('chand', b, +book, 13, (g, L) => { if (book) blueBook(g, L); tEll(g, 0, 0, 3.1, 3.1, C.point, L); }),
  ears: (b, back) => part('cears', b, +back, 21, (g, L) => {   // back = pinned to the head
    for (const s of [-1, 1]) {
      const p = back ? [[0, s * 6.5], [-13, s * 11.5], [-7, s * 3]] : [[3.4, s * 6.6], [-0.6, s * 16], [-6, s * 5]];
      tPoly(g, p, C.point, L); const m = [(p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2];
      tPoly(g, p.map(([x, y]) => [m[0] + (x - m[0]) * 0.5 + (p[1][0] - m[0]) * 0.1, m[1] + (y - m[1]) * 0.5 + (p[1][1] - m[1]) * 0.1]), C.earIn, L, 0.1);
    }
  }),
  head: (b, kind) => part('chead', b, kind, 17, (g, L) => {
    tEll(g, 0, 0, 8.8, 9.4, C.fur, L); fillEll(g, 6, 0, 3.4, 4.4, C.point);   // the mask
    for (const s of [-1, 1]) { stroke(g, [[7, s * 5], [9.5, s * 11]], C.collar, 0.9); stroke(g, [[5.5, s * 6.5], [6, s * 12]], C.collar, 0.9); }
    if (kind === 'hiss') { fillEll(g, 8.6, 0, 3.4, 4, INK); for (const s of [-1, 1]) tPoly(g, [[6.4, s * 3], [10.6, s * 1.9], [6.6, s * 0.7]], '#ffffff', L, 0.1); } else fillEll(g, 8.7, 0, 1.3, 1.9, INK);
    face(g, kind, 3.6, 4.5, 3.4, C.iris);
    if (kind === 'open') for (const [c, w] of [[GOLD, 1.1]]) { g.strokeStyle = c; g.lineWidth = w; for (const s of [-1, 1]) { g.beginPath(); g.arc(3.6, s * 4.5, 4.3, 0, TAU); g.stroke(); } }
  }),
  specs: () => flat('specs', 11, (g) => { for (const [c, w] of [[INK, 4], [GOLD, 1.8]]) { g.strokeStyle = c; g.lineWidth = w; for (const s of [-1, 1]) { g.beginPath(); g.arc(0, s * 4.5, 4, 0, TAU); g.stroke(); } } }),
};
const CAT_EARS_BACK = { 'hiss-windup': 1, hiss: 1, hurt: 1, dash: 1, down: 1, trapped: 1 };
function drawCat(ctx, p, pose, studs, coffee, gs, s) {
  const act = actOf(pose, s), k = clamp01(s.k), motion = s.motion !== false, t = s.t || 0, rot = rotOf(pose, act), f = (c) => (pose.flash ? white(c) : c);
  const wind = act === 'hiss-windup', burst = act === 'hiss', hiss = wind || burst, up = act === 'cheer' || act === 'freed', down = act === 'down';
  puppet(ctx, p, pose, gs, rot, liftOf(act, k, motion), (b) => { const c = f(CAT.paw(b)); at(ctx, c, pose.feet * 1.25 - 3, -5); at(ctx, c, -pose.feet * 1.25 - 3, 5); }, (b) => {
    if (act === 'dash') at(ctx, speedLines(), -8, 0);
    if (wind) ctx.scale(0.92, 1.06); else if (burst) ctx.scale(1.08, 1.04); else if (act === 'dash' && !motion) ctx.scale(1.15, 0.9);
    if (hiss) at(ctx, f(CAT.puff(b)), 0, 0, burst ? 1.08 : 0.94);
    const wag = !motion || down ? 0.15 : act === 'dash' ? Math.sin(t * 24) * 0.1 : Math.sin(t * (pose.feetOn ? 11 : 3)) * (pose.feetOn ? 0.28 : 0.4);
    turn(ctx, f(CAT.tail(b, hiss || act === 'hurt')), -9 + pose.satX * 0.4, pose.satY * 0.4, wag - (down ? 0.9 : 0));
    if (down) { const c = f(CAT.paw(b)); at(ctx, c, -12, -9); at(ctx, c, -13, 8); }
    const arm = f(CAT.arm(b, coffee)), hold = !up && !down && !hiss && act !== 'trapped' && act !== 'shush' && (act === 'throw' ? k < 0.25 : pose.showBook);
    if (up) { turn(ctx, arm, 5, -13, -0.5); at(ctx, f(CAT.body(b, coffee, studs)), 0, 0); turn(ctx, arm, 5, 13, 0.5); }
    else if (down) { turn(ctx, arm, 5, -14, -1.1); at(ctx, f(CAT.body(b, coffee, studs)), 0, 0); turn(ctx, arm, 4, 14, 1.2); }
    else {
      const reach = hiss ? (burst ? 7 : 1) : act === 'dash' ? 6 : act === 'throw' ? (k < 0.25 ? -5 : 8 * (1 - k)) : 0;
      at(ctx, arm, 4.4 + pose.arm + (hiss || act === 'dash' ? reach : 0), -10.6); at(ctx, f(CAT.body(b, coffee, studs)), 0, 0);
      const hx = act === 'shush' ? 10 : 8.6 + pose.armX + reach, hy = act === 'shush' ? 5.5 : 10.4;
      at(ctx, f(CAT.arm(b, coffee)), hx - 3.6, hy + 0.4); if (act !== 'shush') at(ctx, f(CAT.hand(b, hold)), hx + 0.8, hy);
    }
    ctx.save(); ctx.translate(3.5, 0); const ht = down ? 0.6 : pose.headTurn; if (ht) ctx.rotate(ht);
    at(ctx, f(CAT.ears(b, !!CAT_EARS_BACK[act])), 0, 0); at(ctx, f(CAT.head(b, FACE[act] || 'open')), 0, 0); ctx.restore();
    if (act === 'shush') { turn(ctx, f(CAT.hand(b, false)), 13, 1.2, 0); at(ctx, hushLines(), 24, 0); }
  });
}

// ---------------------------------------------------------------- the Janitor: denim overalls, flat teal cap, white moustache, mop in hand, steel bucket on the back
const JAN = {
  foot: (b) => part('jfoot', b, '', 7, (g, L) => tEll(g, 0, 0, 3.9, 2.8, C.strap, L)),
  body: (b, coffee) => part('jbody', b, +coffee, 20, (g, L) => {
    fillEll(g, 0, 0, 12.8, 16.8, RIM); tEll(g, 0, 0, 9.8, 13.8, coffee ? COFFEE : C.suit, L);
    for (const s of [-1, 1]) { stroke(g, [[-8, s * 6], [7, s * 6]], C.strap, 2.6); fillEll(g, 5.4, s * 6, 1.3, 1.3, GOLD); }
  }),
  arm: (b, coffee) => part('jarm', b, +coffee, 9, (g, L) => tEll(g, 0, 0, 5.2, 3.8, coffee ? COFFEE : C.shirt, L)),
  hand: (b) => part('jhand', b, '', 7, (g, L) => tEll(g, 0, 0, 3.1, 3.1, C.skin, L)),
  head: (b, kind) => part('jhead', b, kind, 14, (g, L) => {
    tEll(g, 0, 0, 8.2, 8.6, C.skin, L); face(g, kind, 3.4, 3.9, 3.2);
    for (const s of [-1, 1]) toon(g, (q) => { q.moveTo(7, 0); q.quadraticCurveTo(13.6, s * 1, 10.6, s * 9.4); q.quadraticCurveTo(6.6, s * 7.6, 7, 0); q.closePath(); }, C.tache, { cx: 9, cy: s * 4, rx: 3, ry: 5 }, L, 2.6);
  }),
  cap: (b, studs) => part('jcap', b, studs, 13, (g, L) => {
    toon(g, (q) => q.ellipse(-0.6, 0, 2.6, 7.8, 0, 0, TAU), C.brim, { cx: -0.6, cy: 0, rx: 2.6, ry: 7.8 }, L, 3.4);
    tEll(g, -4.8, 0, 6, 8.8, C.cap, L); stroke(g, [[-9.8, 0], [0, 0]], 'rgba(13,61,55,0.55)', 1); fillEll(g, -5.4, 0, 1.4, 1.4, GOLD);
    for (let i = 0; i < studs; i++) fillEll(g, -8, (i - (studs - 1) / 2) * 3.4, 1.2, 1.2, GOLD);
  }),
  bucket: (b, step) => part('jbucket', b, step, 17, (g, L) => {
    const page = (x, y, r, w = 7, h = 8.4) => { g.save(); g.translate(x, y); g.rotate(r); g.fillStyle = INK; g.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2); g.fillStyle = C.page; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = C.pageLine; g.fillRect(-w / 2 + 1.2, -h / 4, w - 2.4, 0.9); g.fillRect(-w / 2 + 1.2, h / 8, w - 2.4, 0.9); g.restore(); };
    tEll(g, 0, 0, 9, 9, C.steel, L); fillEll(g, 0, 0, 7.4, 7.4, INK); fillEll(g, 0, 0, 6.6, 6.6, step ? dark(C.water, 0.15) : C.steelIn);
    if (!step) { g.strokeStyle = 'rgba(195,210,222,0.35)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 4.2, 0, TAU); g.stroke(); }
    if (step === 1) { fillEll(g, -2.4, -2.6, 2.2, 1, '#e9fbff', -0.5); page(1.2, 1, 0.5, 5.4, 6.4); }
    if (step === 2) { page(-2.4, -1.6, -0.6, 6.4, 7.6); page(2.2, 1.8, 0.4, 6.4, 7.6); }
    if (step === 3) { page(-3.4, -2.4, -0.7, 6.4, 7.6); page(3.2, -1.4, 0.5, 6.4, 7.6); page(-0.4, 3, 0.1, 6.4, 7.6); }
    if (step === 4) for (const [x, y, r] of [[-7, -5.6, -0.7], [-7.4, 5, 0.6], [6.4, -6, 0.5], [6.2, 5.8, -0.6], [0, 0, 0.15]]) page(x, y, r, 7.4, 9);   // spilling over the edge
  }),
  shaft: () => flat('shaft', 21, (g) => { stroke(g, [[-18, 0], [18, 0]], INK, 5.6); stroke(g, [[-18, 0], [18, 0]], C.handle, 3); stroke(g, [[-17, -0.7], [17, -0.7]], light(C.handle, 0.6), 0.9); }),
  mop: (rest) => flat(rest ? 'moprest' : 'mophead', 15, (g) => {   // wet strings lying forward from a clamp; the tip is at x = 9
    const ends = [[-3, -10.5], [4, -9.4], [8.2, -4.4], [9, 1.2], [6.4, 6.6], [0.4, 10.6]];
    toon(g, (q) => { q.moveTo(-8, -3.4); let [px, py] = [-8, -3.4]; for (const [x, y] of ends) { q.quadraticCurveTo((px + x) / 2 + (y < 0 ? 1 : 2), (py + y) / 2 - 3.6, x, y); [px, py] = [x - 1.6, y + 1]; q.lineTo(px, py); } q.quadraticCurveTo(-5, 9, -8, 3.4); q.closePath(); }, rest ? C.mopRest : C.mop, { cx: 0, cy: 0, rx: 9, ry: 10.5 }, [-0.3, -0.6]);
    if (!rest) for (const [x, y] of ends) { g.strokeStyle = '#7fb0ab'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-5, y * 0.2); g.quadraticCurveTo(x * 0.3, y * 0.75, x - 1.8, y * 0.86); g.stroke(); }
    tBox(g, -10, -4.4, 5, 8.8, 1.6, C.steel, [-0.3, -0.6]);
  }),
};
const MOP_TIP = 9, SHAFT = 36, HEAD_X = 4, BACK_X = -14.5;
/** Handle and head from (x0, y0) along `a`; the tip of the strings ends `len` away. */
function mopAt(ctx, f, x0, y0, a, len, size = 0.78) {   // under full size = at rest: smaller, duller, no strings
  ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); const end = len - MOP_TIP * size - 5 * size;
  ctx.save(); ctx.translate(end / 2, 0); ctx.scale(end / SHAFT, 1); at(ctx, f(JAN.shaft()), 0, 0); ctx.restore();
  at(ctx, f(JAN.mop(size < 1)), len - MOP_TIP * size, 0, size); ctx.restore();
}
const sweepAngle = (k, half) => half - 2 * half * ease(clamp01((k - 0.12) / 0.76));
/** Where the bucket is during the hurl: back, over the shoulder, out in front, home again. */
function hurlPath(k) {
  if (k < 0.3) return [BACK_X - 2.5 * (k / 0.3), 1 + 0.12 * (k / 0.3), 0];
  if (k < HURL_RELEASE) { const q = ease((k - 0.3) / (HURL_RELEASE - 0.3)); return [-17 + 34 * q, 1.12 + 0.35 * Math.sin(q * Math.PI), q]; }
  if (k < 0.75) return [17, 1.08, 1];
  const q = ease((k - 0.75) / 0.25); return [17 - 31.5 * q, 1, 1 - q];
}
function drawJanitor(ctx, p, pose, studs, coffee, gs, s) {
  const act = actOf(pose, s), k = clamp01(s.k), motion = s.motion !== false, rot = rotOf(pose, act), f = (c) => (pose.flash ? white(c) : c);
  const up = act === 'cheer' || act === 'freed', down = act === 'down', step = act === 'hurl' && k >= HURL_RELEASE ? 0 : bucketStep(s.bucket);
  puppet(ctx, p, pose, gs, rot, liftOf(act, k, motion), (b) => { const c = f(JAN.foot(b)); at(ctx, c, pose.feet, -4.8); at(ctx, c, -pose.feet, 4.8); }, (b) => {
    if (act === 'dash') { at(ctx, speedLines(), -13, 0); if (!motion) ctx.scale(1.12, 0.92); }
    const bucket = f(JAN.bucket(b, down ? 0 : step)), arm = f(JAN.arm(b, coffee)), hand = f(JAN.hand(b)), body = f(JAN.body(b, coffee));
    let hurl = null;
    if (act === 'hurl') hurl = hurlPath(k);
    if (down) { const c = f(JAN.foot(b)); at(ctx, c, -13, -5); at(ctx, c, -13, 7); at(ctx, bucket, -15, -18); mopAt(ctx, f, -18, 22, 0.1, 40); at(ctx, arm, 6, -14); at(ctx, hand, 12, -16); }
    
    if (act === 'sweep') {
      const a = (s.angle === undefined ? 0 : s.angle - rot) + sweepAngle(k, s.half || SWEEP.half), len = (s.reach || SWEEP.reach) / gs, c = Math.cos(a), n = Math.sin(a);
      at(ctx, arm, 5 * c + 9 * n, 5 * n - 9 * c); at(ctx, body, 0, 0); at(ctx, arm, 5 * c - 9 * n, 5 * n + 9 * c);
      mopAt(ctx, f, c * 5, n * 5, a, len - 5, 1.35); at(ctx, hand, c * 12, n * 12); at(ctx, hand, c * 20, n * 20);
    } else if (hurl) {
      const hx = hurl[2] ? hurl[0] * 0.75 : 3 - k * 14;
      at(ctx, arm, hx * 0.6, -12.5); at(ctx, body, 0, 0); at(ctx, arm, hx * 0.6, 12.5); mopAt(ctx, f, -16, 17, 0, 34);
      if (!hurl[2]) { at(ctx, hand, hx, -11.5); at(ctx, hand, hx, 11.5); }
    } else if (up) {
      at(ctx, arm, 5, -13); at(ctx, body, 0, 0); at(ctx, arm, 5, 13); mopAt(ctx, f, 9, 24, -1.57, 50); at(ctx, hand, 9.5, 14.5); at(ctx, hand, 9.5, -14.5);
    } else if (down) { at(ctx, body, 0, 0); at(ctx, arm, 5, 14); at(ctx, hand, 10, 17); }
    else {
      const x = 11 + pose.armX + (act === 'throw' ? (k < 0.25 ? -5 : 8 * (1 - k)) : act === 'dash' ? -4 : 0), hush = act === 'shush';
      at(ctx, arm, 3 + pose.arm, -12); if (!hush) at(ctx, hand, 8 + pose.arm, -12.4); at(ctx, body, 0, 0); at(ctx, arm, x - 5, 10.6);
      if (act !== 'trapped') mopAt(ctx, f, x - 26, 13, pose.arm * 0.02 - 0.04, 37);
      at(ctx, hand, x, 11.8); if (hush) at(ctx, arm, 9, -7);
    }
    if (!down && !(hurl && hurl[2])) at(ctx, bucket, hurl ? hurl[0] : BACK_X + pose.satX * 0.6, hurl ? 0 : pose.satY * 0.6, hurl ? hurl[1] : 1);
    ctx.save(); ctx.translate(HEAD_X, 0); const ht = down ? -0.5 : pose.headTurn; if (ht) ctx.rotate(ht);
    at(ctx, f(JAN.head(b, FACE[act] || 'open')), 0, 0); if (act !== 'hurt') at(ctx, f(JAN.cap(b, studs)), pose.capX, pose.capY + (down ? 9 : 0)); ctx.restore();
    if (act === 'shush') { at(ctx, hand, 13.5, -1.4); at(ctx, hushLines(), 25, 0); }
    if (hurl && hurl[2]) { at(ctx, bucket, hurl[0], 0, hurl[1]); at(ctx, hand, hurl[0] - 3, -10); at(ctx, hand, hurl[0] - 3, 10); }
  });
}

// ---------------------------------------------------------------- what holds them until they are rescued (upright, in front of the figure)
const cage = () => flat('cage', 34, (g) => {   // a wire book-return cage
  g.strokeStyle = INK; g.lineWidth = 5; const bars = () => { g.beginPath(); g.roundRect(-23, -21, 46, 43, 9); for (const x of [-11.5, 0, 11.5]) { g.moveTo(x, -21); g.lineTo(x, 22); } g.stroke(); };
  bars(); g.strokeStyle = C.steel; g.lineWidth = 2.3; bars();
  tBox(g, -25, 18, 50, 7, 3, C.steel); tBox(g, -25, -25, 50, 6, 3, C.steel); tBox(g, -6, 15, 12, 11, 2.5, GOLD); fillEll(g, 0, 19.5, 1.8, 1.8, INK); g.fillStyle = INK; g.fillRect(-0.9, 19.5, 1.8, 4);
});
const bookPile = () => flat('pile', 34, (g) => {   // buried to the chest in returns
  const B = [['#3f7fd6', -29, 17, 27, 8, 0.04], ['#8f7bff', 1, 18, 28, 8, -0.05], ['#2f9e72', -24, 9.5, 21, 8, -0.1], ['#c9a13a', 5, 10, 21, 8, 0.1], ['#3a62c8', -12, 13, 25, 8, 0.02], ['#7bd88f', -27, 1.5, 13, 8, 0.25], ['#6a7fb0', 15, 2, 13, 8, -0.22]];
  for (const [c, x, y, w, h, r] of B) { g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(r); tBox(g, -w / 2, -h / 2, w, h, 1.6, c); g.fillStyle = C.page; g.fillRect(-w / 2 + 3, h / 2 - 2.6, w - 4.4, 1.8); g.restore(); }
});
const DRAW = { cat: drawCat, janitor: drawJanitor }, HOLD = { cat: cage, janitor: bookPile };
/** One librarian, same first arguments as drawCourier() after `who`. */
export function drawLibrarian(ctx, who, p, pose, studs = 0, coffee = false, gs = 1, s = NONE) {
  const act = actOf(pose, s);
  if (act === 'trapped') { const c = tremble(s); at(ctx, shade(), p.x, p.y + 4 * gs, gs); ctx.save(); ctx.translate(c, 0); DRAW[who](ctx, p, pose, studs, coffee, gs, s); ctx.restore(); at(ctx, HOLD[who](), p.x, p.y + (who === 'cat' ? 2 : 7) * gs, gs); return; }
  if (act === 'freed') at(ctx, freeBurst(), p.x, p.y, gs * (s.motion === false ? 1 : 0.7 + 0.5 * clamp01(s.k)));
  DRAW[who](ctx, p, pose, studs, coffee, gs, s);
}
const tremble = (s) => (s.motion === false ? 0 : Math.sin((s.t || 0) * 14) * (Math.sin((s.t || 0) * 1.7) > 0.4 ? 1.2 : 0));
const shade = () => flat('shade', 34, (g) => fillEll(g, 0, 14, 30, 13, 'rgba(0,0,0,0.4)'));
const freeBurst = () => flat('free', 40, (g) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13, r = i % 2 ? 34 : 31, u = Math.cos(a), v = Math.sin(a); stroke(g, [[u * 25, v * 25], [u * r, v * r]], INK, 5); stroke(g, [[u * 25, v * 25], [u * r, v * r]], i % 2 ? GOLD : '#7bd88f', 2.4); } });

/** Level 3 costumes: the parts that say who this is, drawn again over the costume. Zap also redraws the face, or the sparks between the hands would hide it. */
export function drawLibrarianOver(ctx, who, build, p, pose, gs = 1, s = NONE) {
  const act = actOf(pose, s), f = (c) => (pose.flash ? white(c) : c), zap = build === 'zap', down = act === 'down';
  if (!build || act === 'trapped' || act === 'freed') return;
  puppet(ctx, p, pose, gs, pose.rot, 0, null, (b) => {
    if (who === 'janitor' && act !== 'hurl' && !down) at(ctx, f(JAN.bucket(b, bucketStep(s.bucket))), BACK_X + pose.satX * 0.6, pose.satY * 0.6);
    ctx.translate(who === 'cat' ? 3.5 : HEAD_X, 0); const ht = down ? (who === 'cat' ? 0.6 : -0.5) : pose.headTurn; if (ht) ctx.rotate(ht);
    const kind = FACE[act] || 'open';
    if (who === 'cat') { at(ctx, f(CAT.ears(b, !!CAT_EARS_BACK[act])), 0, 0); if (zap) at(ctx, f(CAT.head(b, kind)), 0, 0); }
    else if (zap && act !== 'hurl') { at(ctx, f(JAN.head(b, kind)), 0, 0); if (act !== 'hurt' && !down) at(ctx, f(JAN.cap(b, 0)), pose.capX, pose.capY); }
  });
}
const above = {};
/** Instead of drawCourierAbove(): this librarian's own thing flies off when hurt. Stars and pages are the shared ones. */
export function drawLibrarianAbove(ctx, who, m, p, pose) {
  if (pose.capFly) {
    const x = p.x + pose.capDX * pose.capD, y = p.y + pose.capDY * pose.capD, z = 1 + pose.capZ / 90, r = pose.rot + pose.capRot;
    fillEll(ctx, x + 2, y + 4, 6, 3, 'rgba(0,0,0,0.35)');
    turn(ctx, who === 'cat' ? CAT.specs() : JAN.cap(lightBucket(r), 0), x, y - pose.capZ, r, z);
  }
  drawCourierAbove(ctx, m, p, Object.assign(above, pose, { capFly: false }));
}
export const librarianGhost = (who) => flat(`ghost|${who}`, 24, (g) => {
  g.fillStyle = PLAYER.trail; fillEll(g, 0, 0, 11, who === 'cat' ? 12 : 15.4, PLAYER.trail);
  if (who === 'cat') { fillEll(g, 3.5, 0, 9.4, 10, PLAYER.trail); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(5, s * 6); g.lineTo(0, s * 17); g.lineTo(-5, s * 5); g.fill(); } stroke(g, [[-9, 0], [-20, 2]], PLAYER.trail, 6); } else fillEll(g, -13, 0, 9.4, 9.4, PLAYER.trail);
});

// ---------------------------------------------------------------- costume fit: looks.js draws for the courier's body; this says where that body is on these two
export const FIT = {
  cat: { ink: { x: 0.5, scale: 0.86 }, zap: { x: 0, scale: 0.9 }, crit: { x: 0, scale: 0.88 },
    bookmark: { x: 0, scale: 0.92 }, spinebreaker: { x: -1, scale: 0.88 }, plottwist: { x: 0, scale: 0.9 }, dewey: { x: -2.5, scale: 1 }, trilogy: { x: 0, scale: 0.9 }, audiobook: { x: 0, scale: 0.95 }, popup: { x: -5, scale: 0.84 }, librarycat: { x: -5, scale: 0.86 }, lastchapter: { x: 0, scale: 0.88 } },
  janitor: { ink: { x: 0, scale: 1.04 }, zap: { x: 0, scale: 1 }, crit: { x: 0, scale: 1.03 },
    bookmark: { x: 1, scale: 1 }, spinebreaker: { x: -4, scale: 0.96 }, plottwist: { x: 0, scale: 1.02 }, dewey: { x: -1, scale: 1.02 }, trilogy: { x: 0, scale: 1 }, audiobook: { x: 0.5, scale: 1 }, popup: { x: 0, scale: 0.95 }, librarycat: { x: 3, scale: 0.98 }, lastchapter: { x: 0, scale: 1.02 } },
};
const fitOut = { p: { x: 0, y: 0 }, gs: 1 };
/** The same object every call. x is along the aim, in courier units. */
export function costumeFit(who, build, p, pose, gs = 1) {
  const q = FIT[who]?.[build], x = q ? q.x * gs : 0;
  fitOut.p.x = p.x + Math.cos(pose.rot) * x; fitOut.p.y = p.y + Math.sin(pose.rot) * x; fitOut.gs = gs * (q ? q.scale : 1);
  return fitOut;
}

// ---------------------------------------------------------------- hiss (floor and glint)
const U = 60;   // reach the ring sprites are drawn at; scaled to the real reach
const hissTicks = () => flat('hissring', U + 6, (g) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; for (const [c, w] of [[INK, 5], [C.burst, 2.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, U - 2, a, a + 0.14); g.stroke(); } } });
/** Curved claw strokes thrown outward: nothing else in the game has this shape. */
function claws(g, thin) {
  for (let i = 0; i < 18; i++) {
    g.save(); g.rotate((i / 18) * TAU); const r0 = i % 2 ? 30 : 37;
    const path = (q) => { q.moveTo(r0, -1); q.quadraticCurveTo((r0 + U) / 2, -7, U, 1); q.quadraticCurveTo((r0 + U) / 2, -0.5, r0, -1); };
    if (thin) { g.strokeStyle = C.burst; g.lineWidth = 1.4; g.beginPath(); path(g); g.stroke(); } else toon(g, path, C.burst, { cx: 0, cy: 0, rx: 1, ry: 1 }, undefined, 4);
    g.restore();
  }
}
const hissBurst = () => flat('hissburst', U + 6, (g) => claws(g, false)), hissGlint = () => flat('hissglint', U + 6, (g) => claws(g, true));
function hissAt(ctx, p, s, ring, burst, dim) {
  const k = clamp01(s.k), motion = s.motion !== false; if (s.act !== 'hiss-windup' && (s.act !== 'hiss' || k >= 1)) return;
  const z = (s.reach || HISS_REACH) / U, was = ctx.globalAlpha;
  if (s.act === 'hiss-windup') {
    ctx.globalAlpha = was * dim * (0.55 + 0.45 * k); at(ctx, ring, p.x, p.y, z);
    if (motion) at(ctx, ring, p.x, p.y, z * (1 - 0.62 * ease(k)));   // a second ring draws in as the cat winds up
  } else {
    ctx.globalAlpha = was * dim * (k < 0.5 ? 1 : (1 - k) * 2);
    turn(ctx, burst, p.x, p.y, motion ? k * 0.25 - 0.4 * Math.max(0, 1 - k * 3) ** 2 : 0, z);   // it scares on its first frame, so it is full size from there and swings in
  }
  ctx.globalAlpha = was;
}
export function drawHiss(ctx, p, s) { hissAt(ctx, p, s, hissTicks(), hissBurst(), 1); }
export function drawHissTop(ctx, p, s) { hissAt(ctx, p, s, hissTicks(), hissGlint(), 0.6); }

// ---------------------------------------------------------------- mop sweep: wet strokes where the mop has been, and suds along its full reach
// Never a filled or outlined shape: that is how enemies warn. The suds show reach and arc from the first frame; the strokes only appear behind the mop.
const WET = 6, SUDS = 7;
const wet = (half, v) => flat(`wet|${half.toFixed(2)}|${v}`, U + 5, (g) => {   // one sixth of the arc: tapered strokes
  const w = half / WET;
  for (let i = 0; i < 4; i++) { const r = 27 + i * 9 + v * 2.5, a = w * (0.95 - ((i + v) % 3) * 0.22); g.strokeStyle = i === 3 ? C.water : C.mop; g.globalAlpha = i === 3 ? 0.95 : 0.6; g.lineWidth = i === 3 ? 5 : 3; g.beginPath(); g.arc(0, 0, Math.min(r, U - 4), -a, a); g.stroke(); }
});
const suds = () => flat('suds', 9, (g) => { for (const [x, y, r] of [[-3, 0, 3], [2.4, -2, 2.4], [2.6, 3, 1.6]]) { fillEll(g, x, y, r + 1, r + 1, INK); fillEll(g, x, y, r, r, C.mop); fillEll(g, x - r * 0.3, y - r * 0.3, r * 0.35, r * 0.35, '#ffffff'); } });
const sudsAt = (ctx, p, angle, half, reach) => { for (let i = 0; i < SUDS; i++) { const a = angle - half + (2 * half * i) / (SUDS - 1), r = reach - 5; turn(ctx, suds(), p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, i * 1.9, i % 2 ? 0.62 : 0.85); } };
const sweepFade = (k) => (k > 0.88 ? (1 - k) / 0.12 : 1);
export function drawSweep(ctx, p, s) {
  const angle = s.angle || 0, k = clamp01(s.k), half = s.half || SWEEP.half, reach = s.reach || SWEEP.reach, was = ctx.globalAlpha, now = sweepAngle(k, half);
  for (let i = 0; i < WET; i++) { const a = half - ((i + 0.5) * 2 * half) / WET; if (a < now) break; ctx.globalAlpha = was * sweepFade(k) * Math.max(0.35, 1 - (a - now) / (2.4 * half)); turn(ctx, wet(half, i & 1), p.x, p.y, angle + a, reach / U); }
  ctx.globalAlpha = was * sweepFade(k); sudsAt(ctx, p, angle, half, reach); ctx.globalAlpha = was;
}
export function drawSweepTop(ctx, p, s) { const was = ctx.globalAlpha; ctx.globalAlpha = was * 0.8 * sweepFade(clamp01(s.k)); sudsAt(ctx, p, s.angle || 0, s.half || SWEEP.half, s.reach || SWEEP.reach); ctx.globalAlpha = was; }

// ---------------------------------------------------------------- pages hurled back, bucket pips, help sign
const wad = (f) => flat(`wad|${f}`, 19, (g) => {   // a wet, crumpled page with drops behind it
  for (const [x, y, r] of [[-10 - f * 2, -2.6, 2.6], [-14, 2.4 + f, 1.9]]) tEll(g, x, y, r, r * 0.8, C.water, [0, 0], 0, 2.6);
  tPoly(g, [[9, 0], [6, -6], [0, -7.4 + f], [-6, -5], [-7.4, 1], [-4, 6.4], [2, 7 - f], [7, 5]], C.page, [-0.4, -0.6]);
  stroke(g, [[-4, -2], [1, 1], [0, 4]], C.pageLine, 1.2); stroke(g, [[1, 1], [5, -2]], C.pageLine, 1.2);
});
export function drawHurled(ctx, x, y, angle, t = 0, motion = true, scale = 1) { turn(ctx, wad(motion ? Math.floor(t * 10) & 1 : 0), x, y, angle, scale); }
const pipStrip = (step) => flat(`pips|${step}`, 28, (g) => {
  const full = step === BUCKET_FULL; g.fillStyle = 'rgba(20,10,8,0.82)'; g.beginPath(); g.roundRect(-21, -7, 42, 14, 5); g.fill();
  for (let i = 0; i < BUCKET_FULL; i++) { const x = -14.4 + i * 9.6; g.beginPath(); g.roundRect(x - 3, -4, 6, 8, 1); if (i < step) { g.fillStyle = full ? GOLD : C.page; g.fill(); g.fillStyle = INK; g.fillRect(x - 1.8, -1.8, 3.6, 0.9); g.fillRect(x - 1.8, 0.6, 3.6, 0.9); } else { g.strokeStyle = 'rgba(247,239,216,0.6)'; g.lineWidth = 1.1; g.stroke(); } }
  if (full) { g.strokeStyle = GOLD; g.lineWidth = 1.6; g.beginPath(); g.roundRect(-21, -7, 42, 14, 5); g.stroke(); tPoly(g, [[0, 8], [6.4, 15], [2.4, 15], [2.4, 20], [-2.4, 20], [-2.4, 15], [-6.4, 15]], GOLD, [0, 0], 3); }
});
export function drawBucketPips(ctx, p, bucket, gs = 1, t = 0, motion = true) { const n = bucketStep(bucket), full = n === BUCKET_FULL; at(ctx, pipStrip(n), p.x, p.y + 25 * gs + 6, full ? 1.08 + (motion ? Math.sin(t * 7) * 0.08 : 0) : 0.88); }
const helpSign = () => flat('help', 28, (g) => {
  toon(g, (q) => { q.roundRect(-23, -12, 46, 21, 7); q.moveTo(-5, 7); q.lineTo(0, 17); q.lineTo(6, 7); }, '#fff6dc', { cx: 0, cy: 0, rx: 1, ry: 1 }); g.fillStyle = '#fff6dc'; g.fillRect(-20, -9, 40, 15);
  g.fillStyle = INK; g.font = '900 13.5px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.fillText('HELP!', 0, 3.4);
});
export function drawHelpSign(ctx, p, t = 0, motion = true) { at(ctx, helpSign(), p.x, p.y - 54 + (motion ? Math.sin(t * 4) * 3 : 0), 1.25); }

/** Build the standing sprites of one librarian, for every light direction. */
export function warmLibrarian(who) {
  for (let b = 0; b < 8; b++) {
    if (who === 'cat') { CAT.tail(b, false); CAT.paw(b); CAT.body(b, false, 0); CAT.arm(b, false); CAT.hand(b, true); CAT.hand(b, false); CAT.ears(b, false); CAT.head(b, 'open'); }
    else if (who === 'janitor') { JAN.foot(b); JAN.body(b, false); JAN.arm(b, false); JAN.hand(b); JAN.head(b, 'open'); JAN.cap(b, 0); for (let i = 0; i <= BUCKET_FULL; i++) JAN.bucket(b, i); }
  }
  if (who === 'cat') { hissTicks(); hissBurst(); hissGlint(); } else if (who === 'janitor') { JAN.shaft(); JAN.mop(true); JAN.mop(false); wet(SWEEP.half, 0); wet(SWEEP.half, 1); suds(); wad(0); wad(1); for (let i = 0; i <= BUCKET_FULL; i++) pipStrip(i); }
}

// ---------------------------------------------------------------- portraits, front on, 100 x 100 units around (0,0)
const eyesFront = (g, y, dx, r, iris) => { for (const s of [-1, 1]) { fillEll(g, s * dx, y, r + 1.4, r * 1.1 + 1.4, INK); fillEll(g, s * dx, y, r, r * 1.1, iris || '#ffffff'); fillEll(g, s * dx + 0.8, y + 0.5, iris ? r * 0.36 : r * 0.52, iris ? r * 0.85 : r * 0.58, INK); fillEll(g, s * dx - r * 0.25, y - r * 0.4, r * 0.24, r * 0.24, '#ffffff'); } };
const PORTRAIT = {
  courier(g) {
    tBox(g, -37, 12, 20, 26, 5, '#8a5a2b'); toon(g, (q) => { q.moveTo(-26, 46); q.quadraticCurveTo(-27, 14, 0, 13); q.quadraticCurveTo(27, 14, 26, 46); q.closePath(); }, '#2bb3a3', { cx: 0, cy: 30, rx: 26, ry: 17 });
    stroke(g, [[17, 17], [-24, 38]], INK, 7); stroke(g, [[17, 17], [-24, 38]], '#5a3818', 4.4);
    tEll(g, 0, -4, 20, 20, '#f1c27d'); eyesFront(g, -3, 8, 5.6); g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 6, 5, 0.3, 2.8); g.stroke();
    toon(g, (q) => { q.moveTo(-21, -11); q.quadraticCurveTo(-20, -36, 0, -36); q.quadraticCurveTo(20, -36, 21, -11); q.closePath(); }, C.cap, { cx: 0, cy: -22, rx: 21, ry: 13 }); tEll(g, 2, -12, 23, 4.6, C.brim); fillEll(g, 0, -25, 3.6, 3.6, GOLD);
    g.save(); g.translate(29, 30); g.rotate(-0.15); tBox(g, -9, -13, 18, 24, 2.5, PLAYER.book); g.fillStyle = '#d4a72c'; g.fillRect(-9, -3, 18, 2.4); g.restore(); tEll(g, 22, 36, 5.4, 5.4, '#f1c27d');
  },
  cat(g) {
    g.lineCap = 'round'; for (const [c, w] of [[INK, 14], [C.point, 9.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(20, 42); g.quadraticCurveTo(45, 40, 37, 18); g.quadraticCurveTo(33, 7, 41, 1); g.stroke(); }
    toon(g, (q) => { q.moveTo(-22, 46); q.quadraticCurveTo(-24, 16, 0, 15); q.quadraticCurveTo(24, 16, 22, 46); q.closePath(); }, C.cardigan, { cx: 0, cy: 31, rx: 22, ry: 16 }); tPoly(g, [[-9, 16], [0, 34], [9, 16]], C.collar, undefined, 3);
    for (const s of [-1, 1]) { tPoly(g, [[s * 25, -12], [s * 24, -43], [s * 5, -24]], C.point); tPoly(g, [[s * 21, -18], [s * 21, -34], [s * 11, -24]], C.earIn, undefined, 0.1); }
    toon(g, (q) => q.ellipse(0, -5, 28, 23, 0, 0, TAU), C.fur, { cx: 0, cy: -5, rx: 28, ry: 23 }); fillEll(g, 0, 4, 11.5, 10, C.point);
    for (const s of [-1, 1]) for (const [y, e] of [[5, 2], [9, 9]]) stroke(g, [[s * 14, y], [s * 33, e]], INK, 1.5);
    eyesFront(g, -6, 12, 8, C.iris); g.strokeStyle = INK; g.lineWidth = 5; for (const w of [[INK, 4.6], [GOLD, 2.4]]) { g.strokeStyle = w[0]; g.lineWidth = w[1]; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 12, -6, 10.8, 0, TAU); g.stroke(); } }
    tPoly(g, [[-3.2, 3], [3.2, 3], [0, 6.4]], INK, undefined, 1.4); g.strokeStyle = '#f5ead0'; g.lineWidth = 1.7; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 3, 8, 3, 0.2, 2.9); g.stroke(); }
    g.save(); g.translate(-27, 33); g.rotate(0.2); tBox(g, -8, -11, 16, 21, 2.4, PLAYER.book); g.fillStyle = '#d4a72c'; g.fillRect(-8, -2, 16, 2.2); g.restore(); tEll(g, -19, 37, 5.6, 5.2, C.point);
  },
  janitor(g) {
    stroke(g, [[33, 46], [30, -18]], INK, 8); stroke(g, [[33, 46], [30, -18]], C.handle, 4.6);
    toon(g, (q) => { q.moveTo(24, -18); q.lineTo(36, -18); for (const [x, y] of [[45, -36], [39, -42], [33, -45], [27, -44], [20, -40], [16, -33]]) q.quadraticCurveTo(x + 3, y - 5, x - 2, y); q.closePath(); }, C.mop, { cx: 30, cy: -32, rx: 15, ry: 14 }); for (const [x, y] of [[21, -36], [28, -40], [35, -39], [41, -35]]) stroke(g, [[29.5, -22], [x, y]], '#8fbdb8', 1.5); tBox(g, 23, -20, 14, 6, 2, C.water);
    toon(g, (q) => { q.moveTo(-28, 46); q.quadraticCurveTo(-29, 15, -2, 14); q.quadraticCurveTo(25, 15, 25, 46); q.closePath(); }, C.shirt, { cx: -2, cy: 30, rx: 27, ry: 17 }); toon(g, (q) => q.roundRect(-15, 26, 27, 23, 3), C.suit, { cx: -2, cy: 37, rx: 14, ry: 12 });
    for (const x of [-12, 9]) { stroke(g, [[x, 17], [x, 30]], INK, 6); stroke(g, [[x, 17], [x, 30]], C.strap, 3.6); fillEll(g, x, 30, 2.6, 2.6, GOLD); }
    toon(g, (q) => q.ellipse(-2, -4, 20, 21, 0, 0, TAU), C.skin, { cx: -2, cy: -4, rx: 20, ry: 21 }); g.save(); g.translate(-2, 0); eyesFront(g, -6, 8, 5.4); g.restore();
    for (const s of [-1, 1]) toon(g, (q) => { q.moveTo(-2, 3); q.quadraticCurveTo(-2 + s * 14, 0, -2 + s * 21, 11); q.quadraticCurveTo(-2 + s * 10, 16, -2, 9); q.closePath(); }, C.tache, { cx: -2 + s * 10, cy: 7, rx: 10, ry: 6 }, undefined, 3.4); tEll(g, -2, 2, 4.4, 3.4, light(C.skin, 0.15), undefined, 0, 2.4);
    toon(g, (q) => { q.moveTo(-25, -15); q.quadraticCurveTo(-28, -33, -4, -34); q.quadraticCurveTo(21, -35, 20, -15); q.closePath(); }, C.cap, { cx: -2, cy: -24, rx: 23, ry: 10 }); tEll(g, -1, -14.5, 21, 3.8, C.brim); tEll(g, 31, 24, 5.6, 5.6, C.skin);
    g.save(); g.translate(-32, 34); for (const [x, y, r] of [[-7, -13, -0.4], [6, -13, 0.35], [0, -16, 0]]) { g.save(); g.translate(x, y); g.rotate(r); tBox(g, -5, -7, 10, 13, 1, C.page, undefined); g.restore(); } tPoly(g, [[-13, -9], [13, -9], [9, 13], [-9, 13]], C.steel); fillEll(g, -5, 1, 1.8, 6, '#ffffff', 0.15); g.restore();
  },
};
/** Name, hearts, the one line on what is different and the book that hides them. Later librarians join with registerWho(); until then an id in the list shows as a hidden someone. */
export const WHO = {
  courier: { name: 'The Book Courier', short: 'Courier', hearts: 5, line: 'Throws books. Steady all-rounder.' },
  cat: { name: 'The Cat', short: 'Cat', hearts: 3, line: 'Very fast. Hisses to scare enemies back.', book: 'nightshift' },
  janitor: { name: 'The Janitor', short: 'Janitor', hearts: 5, line: 'Mops up enemy pages, then hurls them back.', book: 'sunken' },
};
/** w = { name, short, hearts, line, book, portrait(g) }: portrait draws 100 x 100 units around (0,0). */
export function registerWho(id, w) { WHO[id] = w; if (w.portrait) PORTRAIT[id] = w.portrait; }
const someone = (g) => { toon(g, (q) => { q.moveTo(-30, 46); q.quadraticCurveTo(-30, 14, 0, 13); q.quadraticCurveTo(30, 14, 30, 46); q.closePath(); }, '#ffffff', { cx: 0, cy: 30, rx: 30, ry: 16 }); tEll(g, 0, -8, 23, 25, '#ffffff'); };   // nobody we have drawn yet
/** Not found yet: a filled, dim figure with light on one edge, eyes looking out and a "?" on the chest. */
function hidden(g, id, size, density) {
  const px = Math.max(8, Math.ceil(size * density)), shape = (col, dx = 0) => {
    const c = document.createElement('canvas'); c.width = c.height = px; const q = c.getContext('2d'); q.scale(px / 108, px / 108); q.translate(54 + dx, 54 + dx); q.lineJoin = 'round'; q.lineCap = 'round'; (PORTRAIT[id] || someone)(q);
    q.globalCompositeOperation = 'source-in'; q.fillStyle = col; q.fillRect(-120, -120, 240, 240); return c;
  };
  g.drawImage(shape('#9d8fd0'), -54, -54, 108, 108);
  const body = shape('#4b3f78', 2.2), q = body.getContext('2d'); q.globalCompositeOperation = 'destination-in'; q.drawImage(shape('#000000'), -56.2, -56.2, 108, 108); g.drawImage(body, -54, -54, 108, 108);
  for (const s of [-1, 1]) { fillEll(g, s * 9, -6, 5, 5.6, '#e9e2ff'); fillEll(g, s * 9 + 1, -5.4, 2.4, 3, INK); }
  g.font = `900 30px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 7; g.strokeStyle = INK; g.strokeText('?', 0, 41); g.fillStyle = PAPER; g.fillText('?', 0, 41);
}
/** The portrait alone, or the hidden figure, centred in the box. */
export function drawWho(ctx, id, found, x, y, w, h, density = 2) {
  const n = Math.min(w, h), known = found && PORTRAIT[id]; ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(n / 100, n / 100); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (known) PORTRAIT[id](ctx); else hidden(ctx, id, n, density); ctx.restore();
}

// ---------------------------------------------------------------- "Who works tonight?": drawn like the bookshelf it opens from (same wall, plank, button, lettering as shelf.js)
const PAPER = '#fff4d8', CREAM = '#f3ead2', BROWN = '#2a1a14', SOFT = '#5b4335', WOOD = '#6b4636';
const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
function txt(g, s, x, y, size, col, { a = 'left', w = 800, max = 0, ol = 0 } = {}) {
  g.font = `${w} ${size}px ${FONT}`; if (max) { const m = g.measureText(s).width; if (m > max) { size *= max / m; g.font = `${w} ${size}px ${FONT}`; } }
  g.textAlign = a; g.textBaseline = 'alphabetic'; if (ol) { g.strokeStyle = INK; g.lineWidth = ol; g.lineJoin = 'round'; g.strokeText(s, x, y); } g.fillStyle = col; g.fillText(s, x, y);
}
function lines(g, s, size, max) {
  g.font = `600 ${size}px ${FONT}`; const out = ['']; for (const w of s.split(' ')) { const l = out[out.length - 1], n = l ? `${l} ${w}` : w; if (l && g.measureText(n).width > max) out.push(w); else out[out.length - 1] = n; } return out;
}
function button(g, r, label, c, ink, size) {
  box(g, r.x, r.y, r.w, r.h, 12); g.fillStyle = dark(c, 0.36); g.fill(); g.save(); g.clip(); box(g, r.x, r.y, r.w, r.h - Math.max(3, r.h * 0.09), 12); g.fillStyle = c; g.fill(); g.fillStyle = light(c, 0.4); box(g, r.x + 8.4, r.y + 3.7, r.w - 16.8, 2.6, 1.3); g.fill(); g.restore();
  box(g, r.x, r.y, r.w, r.h, 12); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); txt(g, label, r.x + r.w / 2, r.y + r.h / 2 + size * 0.32, size, ink, { a: 'center', max: r.w - 22 });
}
/** The heart of the HUD (heartPath() and drawHUD() in src/render.js): same shape, colour and outline. */
function heart(g, x, y, s) {
  g.beginPath(); g.moveTo(x, y + s * 0.3); g.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3); g.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  g.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3); g.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); g.closePath();
  g.fillStyle = '#ff6b81'; g.fill(); g.strokeStyle = 'rgba(0,0,0,0.75)'; g.lineWidth = s / 11; g.stroke();
}
function badge(g, x, y, r, locked) {   // tick = works tonight, padlock = not found yet
  fillEll(g, x, y, r + 1.8, r + 1.8, INK); fillEll(g, x, y, r, r, locked ? '#d9d3c3' : GOLD);
  if (!locked) return stroke(g, [[x - r * 0.45, y + r * 0.02], [x - r * 0.1, y + r * 0.4], [x + r * 0.5, y - r * 0.38]], INK, r * 0.28);
  g.strokeStyle = INK; g.lineWidth = r * 0.2; g.beginPath(); g.arc(x, y - r * 0.12, r * 0.28, Math.PI, 0); g.stroke(); g.fillStyle = INK; box(g, x - r * 0.45, y - r * 0.12, r * 0.9, r * 0.62, r * 0.12); g.fill();
}
/** Rects for n librarians (1 to 7) in W x H CSS px: { back, card, pic, info, start, tiles[n], plankY, plankH, ... }. Every tap target is at least 44 px. */
export function layoutWho(W, H, safe = {}, n = 3) {
  const s = { l: Math.max(safe.l || 0, 12), r: Math.max(safe.r || 0, 12), t: safe.t || 0, b: Math.max((safe.b || 0) * 0.6, 8) }, u = Math.min(W / 844, H / 390), tall = H / W > 0.6, avail = W - s.l - s.r - 12, mid = (s.l + W - s.r) / 2;
  const back = { x: s.l + 6, y: Math.max(s.t, Math.round(12 * u)), w: Math.max(84, 92 * Math.min(u, 1.3)), h: 44 }, plankH = Math.max(23, 25 * u), plankY = H - s.b - plankH - (tall ? H * 0.03 : 0);
  const step = Math.min(avail / n, Math.max(100, (tall ? 146 : 104) * u)), tw = Math.max(46, Math.min(step - 9, (tall ? 118 : 68) * u)), up = 7 * u;
  const tiles = Array.from({ length: n }, (_, i) => ({ x: mid + (i - (n - 1) / 2) * step - tw / 2, y: plankY - tw, w: tw, h: tw }));
  const y = back.y + 44 + 8 * u, h = plankY - tw - up - 10 * u - y, w = Math.min(avail, h * (tall ? 2.1 : 3.1)), card = { x: mid - w / 2, y, w, h }, pad = Math.max(9, 13 * u);
  const pic = { x: card.x + pad, y: y + pad, w: Math.min((h - pad * 2) * 1.12, w * 0.42), h: h - pad * 2 }, ix = pic.x + pic.w + pad * 1.4, info = { x: ix, y: pic.y, w: card.x + w - pad * 1.2 - ix, h: pic.h }, bh = Math.max(46, 50 * Math.min(1.35, u));
  return { W, H, s, u, tall, back, card, pad, pic, info, start: { x: ix, y: info.y + info.h - bh, w: info.w, h: bh }, tiles, step, up, plankY, plankH };
}
const entry = (e) => { const w = WHO[e.id] || {}, found = !!w.name && (e.found || e.id === 'courier'), b = e.book || w.book; return { id: e.id, found, name: w.name, short: w.short, line: e.line || w.line, hearts: e.hearts ?? w.hearts ?? 5, book: BOOKS.some((q) => q.id === b) ? bookOf(b).name : b || 'a later book', bookId: BOOKS.some((q) => q.id === b) ? b : null }; };
/** Buttons for mountHits() of shelf.js. Ids: 'back', 'start' (only for someone found), 'w0'.. in list order. */
export function whoHits(L, m) {
  const E = m.list.map(entry), on = E[m.sel];
  return [{ id: 'back', label: 'Shelf', ...L.back }, ...E.map((e, i) => ({ id: `w${i}`, label: e.found ? `${e.name}, ${e.hearts} hearts${i === m.sel ? ', works tonight' : ''}. ${e.line}` : `Not found yet. Hidden in ${e.book}`, x: L.tiles[i].x + L.tiles[i].w / 2 - Math.max(L.tiles[i].w, L.step) / 2, y: L.tiles[i].y - L.up, w: Math.max(L.tiles[i].w, L.step), h: L.tiles[i].h + L.up + L.plankH })), ...(on.found ? [{ id: 'start', label: `Start the night as ${on.name}`, ...L.start }] : [])];
}
function plate(g, r, rad, found, lw) {   // the night-blue board behind a portrait
  box(g, r.x, r.y, r.w, r.h, rad); const q = g.createLinearGradient(0, r.y, 0, r.y + r.h); q.addColorStop(0, found ? '#24508f' : '#15122b'); q.addColorStop(1, found ? '#5b8fc9' : '#2a2350'); g.fillStyle = q; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke();
}
/** m = { list: [{ id, found, hearts, book }], sel }. env = { dpr, safe } as in shelf.js. Paint it once per change, not per frame. */
export function drawWhoScreen(g, W, H, m, env = {}) {
  const L = layoutWho(W, H, env.safe, m.list.length), { u, card, pic, info, start, tall } = L, D = env.dpr || 2, E = m.list.map(entry), on = E[m.sel];
  g.fillStyle = '#35211a'; g.fillRect(0, 0, W, H); const pw = 96 * u; for (let i = 0; i * pw < W; i++) { g.fillStyle = i % 2 ? '#3e281f' : '#38231b'; g.fillRect(i * pw, 0, pw - 3 * u, H); }
  const cx = card.x + card.w / 2, q = g.createRadialGradient(cx, card.y + card.h / 2, 10, cx, card.y + card.h / 2, Math.max(W * 0.5, H * 0.6)); q.addColorStop(0, 'rgba(255,197,107,0.55)'); q.addColorStop(0.55, 'rgba(255,180,90,0.2)'); q.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  button(g, L.back, 'Shelf', WOOD, CREAM, 17); txt(g, 'Who works tonight?', W / 2, L.back.y + 31, Math.max(23, (tall ? 30 : 25) * u), CREAM, { a: 'center', max: W - 2 * (L.back.x + L.back.w) - 20, ol: 5 });
  // the staff card
  box(g, card.x + 5, card.y + 7, card.w, card.h, 14); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fill(); box(g, card.x, card.y, card.w, card.h, 14); g.fillStyle = '#d9c592'; g.fill(); box(g, card.x, card.y, card.w, card.h - 5, 14); g.fillStyle = PAPER; g.fill(); box(g, card.x, card.y, card.w, card.h, 14); g.strokeStyle = INK; g.lineWidth = 3.6; g.stroke();
  plate(g, pic, 9, on.found, 3); g.save(); box(g, pic.x, pic.y, pic.w, pic.h, 9); g.clip(); const n = Math.min(pic.w, pic.h) * 0.97; drawWho(g, on.id, on.found, pic.x + (pic.w - n) / 2, pic.y + pic.h - n * 0.98, n, n, D); g.restore();
  const f = Math.min(1.5, info.h / 178), ns = 27 * f, ls = Math.max(14.5, 17 * f), room = start.y - info.y, words = lines(g, on.found ? on.line : `Hidden in ${on.book}. Find them there to play as them.`, ls, info.w), hs = on.found ? 23 * f : 0, block = ns + (hs ? hs + 9 * f : 7 * f) + words.length * ls * 1.22 + 4 * f;
  let y = info.y + Math.max(0, (room - block) / 2) + ns * 0.8; txt(g, on.found ? on.name : 'Not found yet', info.x, y, ns, BROWN, { w: 900, max: info.w });
  if (on.found) { const hv = heartsView(on.hearts, on.hearts), st = Math.min(hs * 1.22, info.w / (hv.icons + (hv.more ? 1 : 0))), z = st / 1.22; y += 9 * f; for (let i = 0; i < hv.icons; i++) heart(g, info.x + z / 2 + i * st, y + (hs - z) / 2, z); if (hv.more) txt(g, '+', info.x + hv.icons * st, y + hs * 0.8, hs, BROWN); y += hs; }
  if (!on.found) y += 7 * f;
  for (const w of words) txt(g, w, info.x, (y += ls * 1.22), ls, SOFT, { w: 600, max: info.w });
  if (on.found) button(g, start, 'Start the night', '#2bb3a3', '#081f1c', 19 * Math.min(1.3, Math.max(0.95, u))); else { box(g, start.x, start.y, start.w, start.h, 12); g.fillStyle = '#e6d6ac'; g.fill(); g.setLineDash?.([7, 6]); g.strokeStyle = SOFT; g.lineWidth = 2; g.stroke(); g.setLineDash?.([]); badge(g, start.x + 25, start.y + start.h / 2, 11, true); txt(g, 'Locked', start.x + start.w / 2 + 12, start.y + start.h / 2 + 6, 18, SOFT, { a: 'center' }); }
  // the plank and everyone on it
  g.fillStyle = INK; g.fillRect(0, L.plankY - 2, W, L.plankH + 5); g.fillStyle = '#a56c43'; g.fillRect(0, L.plankY + 1, W, L.plankH - 5 * u); g.fillStyle = '#6d4329'; g.fillRect(0, L.plankY + 1 + L.plankH - 5 * u, W, 5 * u); g.fillStyle = '#d39a68'; g.fillRect(0, L.plankY + 1, W, 2.4 * u); g.fillStyle = 'rgba(12,6,6,0.42)'; g.fillRect(0, L.plankY + L.plankH + 3, W, H);
  E.forEach((e, i) => {
    const t = L.tiles[i], sel = i === m.sel, r = { x: t.x, y: t.y - (sel ? L.up : 3), w: t.w, h: t.h }, k = Math.min(1.35, t.w / 68);
    if (sel) { box(g, r.x - 4.5, r.y - 4.5, r.w + 9, r.h + 9, 12); g.fillStyle = INK; g.fill(); box(g, r.x - 2.6, r.y - 2.6, r.w + 5.2, r.h + 5.2, 10); g.fillStyle = GOLD; g.fill(); }
    plate(g, r, 8, e.found, 2.6); g.save(); box(g, r.x + 1, r.y + 1, r.w - 2, r.h - 2, 7); g.clip(); drawWho(g, e.id, e.found, r.x + 2, r.y + 3, r.w - 4, r.h - 3, D); g.restore();
    if (!e.found && e.bookId) { const b = 9.5 * Math.max(1, k); fillEll(g, r.x + b * 0.9, r.y + b * 0.9, b + 1.8, b + 1.8, INK); fillEll(g, r.x + b * 0.9, r.y + b * 0.9, b, b, bookOf(e.bookId).color); drawEmblem(g, e.bookId, r.x + b * 0.9, r.y + b * 0.9, b * 1.5); }
    if (sel && e.found || !e.found) badge(g, r.x + r.w - 6 * k, r.y + 6 * k, 8 * Math.max(1, k), !e.found);
    txt(g, e.found ? e.short : 'Hidden', t.x + t.w / 2, L.plankY + L.plankH * 0.62, Math.max(13, 13.5 * u), sel ? GOLD : CREAM, { a: 'center', max: L.step - 8, ol: 3.4 });
  });
  return L;
}
/** The whole screen inside `el` (which fills the stage; position it). o = { list, tonight, safe, dpr, onPick(id), onStart(id), onBack() }. Tapping someone hidden shows their card without calling onPick. SHELF_CSS of shelf.js must be on the page. */
export function mountWho(el, o) {
  let list = o.list, id = o.tonight || 'courier'; const cv = document.createElement('canvas'); cv.style.cssText = 'display:block;width:100%;height:100%;background:none'; el.replaceChildren(cv);
  const paint = () => {
    const W = el.clientWidth, H = el.clientHeight, dpr = o.dpr || Math.min(3, globalThis.devicePixelRatio || 2), m = { list, sel: Math.max(0, list.findIndex((e) => e.id === id)) }; if (!W || !H) return;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); const g = cv.getContext('2d'); g.scale(dpr, dpr); const L = drawWhoScreen(g, W, H, m, { dpr, safe: o.safe });
    mountHits(el, whoHits(L, m), (hit) => { if (hit === 'back') return o.onBack?.(); if (hit === 'start') return o.onStart?.(id); const e = list[+hit.slice(1)]; id = e.id; paint(); if (entry(e).found) o.onPick?.(id); });
    for (const b of el.querySelectorAll('.art-hit')) if (b.dataset.id[0] === 'w') b.setAttribute('aria-pressed', String(b.dataset.id === `w${m.sel}`));
  };
  paint();
  return { paint, update(l, w) { list = l || list; id = w || id; paint(); } };   // call paint() after a resize or a turn of the phone
}
