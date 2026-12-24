// The next two librarians (art-librarians-2): the Archivist (with traps) and the Deputy (with the small duel), and their rescue poses.
// Drawing only: no state, no timers, no particles, no Math.random. Art never changes hitboxes, timing or behaviour.
//
// CONTRACT. The librarian functions below have the names and arguments of src/art/librarians.js and pass 'cat', 'janitor' and 'courier' on to it, so the game can import them
// from here for everyone. `who` = 'archivist' | 'deputy'. `p`, `pose`, `gs` as for drawCourier(). `t` = game.time (s), `motion` = settings.motion.
//  s = { act, k, t, motion }. Reuse one object. Every field may be missing.
//   act    'idle' | 'run' | 'throw' | 'dash' | 'lay' (archivist) | 'call' | 'stare' | 'draw' (deputy) | 'shush' | 'hurt' | 'down' | 'cheer' | 'trapped' | 'freed'
//          idle and run (or no act) take everything from `pose`. With reduced motion poseOf() is neutral, so pass act for throw, dash, hurt and cheer then.
//   k      progress of that act, 0..1. lay: the trap leaves the hands at LAY_RELEASE. call and draw: the arm is out from k = 0.2. stare has no progress.
//
//  Layer 1, FLOOR (after drawWaterLive(), before drawTelegraph()):
//   drawTrap(ctx, tr, t, motion)          one call per trap. tr = { x, y, state, k, r }. state = 'lay' (k 0..1) | 'armed' | 'burst' (k 0..1) | 'gone' (k 0..1: the shut book fades).
//                                         r = burst radius in world px (default TRAP_REACH): the spikes end exactly there. While laying, put x, y at trapSpot(p, aim, gs).
//  Layer 3, PLAYER (inside drawPlayer(), alpha already set), as in librarians.js:
//   costumeFit(who, build, p, pose, gs) · drawLibrarian(ctx, who, p, pose, studs, coffee, gs, s) · drawLibrarianOver(ctx, who, build, p, pose, gs, s)
//   drawLibrarianAbove(ctx, who, m, p, pose) · librarianGhost(who) · warmLibrarian(who)
//  Layer 4, AFTER renderLights():
//   drawTrapTop(ctx, tr, t, motion)       the same trap again: teeth and centre of an armed one, the outline of a burst. This is what reads in the dark.
//   drawDuelReady(ctx, p, k, gs, t, motion)   under the Deputy's feet. k = charge 0..1: a small grey target that fills; at 1 it is large, mint and says DUEL.
//   drawCalledOut(ctx, e, o)              over the ONE enemy the Deputy called out: YOU! with an arrow, and corners at its feet. e = { x, y, r }.
//                                         o = { k: 0..1 pop-in, t, motion, top: px from its centre to the top of its head (default 1.4 r) }. Stop when the closing ring starts.
//   drawDuelist(ctx, e, o)                the black hat any monster wears while it stands in the duel. o = { state, k, t, motion, top, foe: { x, y } the Deputy }.
//                                         state = 'stare' | 'twitch' | 'bluff' | 'draw' | 'beaten' (k 0..1: the hat flies off).
//   drawHelpSign (librarians.js)          above a trapped librarian
//  THE SMALL DUEL reuses western.js: drawDuelRing, drawHandClose({ who: 'slinger' }), drawDrawButton, drawDuelResult, duelLayout. Order: act 'call' + drawCalledOut -> act 'stare' +
//   drawDuelist + ring and hand -> act 'draw' + ONE drawHugeBook at s = SMALL_SHOT -> drawDuelist 'beaten'. Not drawEdges, drawBell, drawDuelLine or drawBounty: those promise the big duel.
//  registerWho() adds both to the "Who works tonight?" screen when this file is imported; drawWho(ctx, id, false, ...) is the dark outline with "?".
//  ANCHORS[who]   head, shoulders, hands and back in courier units before gs, x along the aim, for costumes that looks.js does not draw yet. Add pose.armX to hands[1].x.
//
// SIZE. Drawn for the same 13 px body as the courier (38 x 30 units before gs): Archivist 38 x 30, Deputy 38 x 40 with the books on the hips.
// COST. One cached sprite per part and light direction (8). No path is built per frame. Counts and drawImage per frame: printed by test/art-librarians-2.test.js.
import { TAU, INK, GOLD, spr, white, lightBucket, bucketVec, toon, tEll, tBox, tPoly, fillEll, stroke, dark } from '../toon.js';
import { ROUND, signScale } from '../roomtext.js';
import { drawCourierAbove } from '../courier-art.js';
import { worn } from '../wardrobe.js';
import { coverKey, drawTomeAt } from './outfits.js';
import { costumeOf } from './looks-rules.js';
import { PLAYER } from '../palette.js';
import * as First from './librarians.js';

export const NEW_WHO = ['archivist', 'deputy'];
const BASE = ['idle', 'run', 'throw', 'dash'], REST = ['shush', 'hurt', 'down', 'cheer', 'trapped', 'freed'];
export const ACTS = { ...First.ACTS, archivist: [...BASE, 'lay', ...REST], deputy: [...BASE, 'call', 'stare', 'draw', ...REST] };
export const TRAP_STATES = ['lay', 'armed', 'burst', 'gone'], DUELIST_STATES = ['stare', 'twitch', 'bluff', 'draw', 'beaten'];
export const TRAP_REACH = 70, LAY_RELEASE = 0.6, SMALL_SHOT = 0.36;
/** Every colour the two of them use (test: none is an enemy hue). */
export const COL = {
  coat: '#5f7a45', hood: '#cdd8a6', tassel: '#fbf6dd', lens: '#d3fff3', archSkin: '#8a7663', slipper: '#d8e0c0', card: '#f7efd8', drawer: '#8c8a72', drawerIn: '#3b3c30',
  vest: '#6f69e0', shirt: '#eef0f2', hat: '#fbf8ee', band: '#2bb3a3', scarf: '#4fd6c0', depSkin: '#e6d9c0', boot: '#4a4690', star: GOLD, rope: '#c9b98f', black: '#565266', edge: '#e4dfd2',
  mint: '#8ff0dc', sign: '#eafff9', deep: '#12544c', hollow: '#122a30',
};
const C = COL, RIM = 'rgba(243,230,200,0.9)', EDGE = '#f1ecd2', COFFEE = '#c69c6d', NONE = {};

// ---------------------------------------------------------------- helpers
const clamp01 = (v) => Math.max(0, Math.min(1, v || 0));
const ease = (k) => k * k * (3 - 2 * k);
const at = (ctx, c, x, y, s = 1) => ctx.drawImage(c, x - c.half * s, y - c.half * s, c.half * 2 * s, c.half * 2 * s);
function turn(ctx, c, x, y, rot, sx = 1, sy = sx) { ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sx, sy); at(ctx, c, 0, 0); ctx.restore(); }
const part = (name, b, v, half, draw) => spr(`l2|${name}|${b}|${v}`, half, (g) => draw(g, bucketVec(b), v));
const flat = (name, half, draw) => spr(`l2|${name}`, half, draw);
const isNew = (who) => who === 'archivist' || who === 'deputy';
const actOf = (pose, s) => (s.act && s.act !== 'idle' && s.act !== 'run' ? s.act : pose.spin ? 'cheer' : pose.capOn ? null : 'hurt');
const FACE = { hurt: 'hurt', down: 'out', cheer: 'happy', freed: 'happy', stare: 'narrow', call: 'narrow', draw: 'narrow' };
const upright = (act) => act === 'trapped' || act === 'freed';
const liftOf = (act, k, motion) => (act === 'freed' ? (motion ? Math.abs(Math.sin(k * Math.PI * 2)) * 9 : 5) : 0);

/** The same moves as drawCourier(). `feet(b)` draws in the move direction, `body(b)` in the aim's. Rescue poses always face the viewer. */
function puppet(ctx, p, pose, gs, act, lift, feet, body) {
  const rot = upright(act) ? Math.PI / 2 : pose.rot;
  ctx.save();
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift - lift);
  if (gs !== 1) ctx.scale(gs, gs);
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along);
  if (feet && pose.feetOn) feet(lightBucket(pose.vA));
  ctx.rotate(rot - pose.vA); ctx.scale(pose.throwSX * pose.breath, pose.throwSY * pose.breath);
  body(lightBucket(rot));
  ctx.restore();
}
/** How far forward the throwing hand is. */
const throwReach = (act, k) => (act === 'throw' ? (k < 0.25 ? -5 : 8 * (1 - k)) : 0);
const holds = (act, k, pose) => (act === 'throw' ? k < 0.25 : pose.showBook);

// ---------------------------------------------------------------- shared parts
function eyes(g, kind, x, dy, r) {
  for (const s of [-1, 1]) {
    const y = s * dy;
    if (kind === 'happy') { g.strokeStyle = INK; g.lineWidth = 1.9; g.beginPath(); g.arc(x - 1.2, y, r * 0.75, -1.3, 1.3); g.stroke(); continue; }
    if (kind === 'hurt') { stroke(g, [[x - r * 0.7, y + s * r * 0.8], [x + r * 0.5, y], [x - r * 0.7, y - s * r * 0.8]], INK, 1.9); continue; }
    if (kind === 'out') { const q = r * 0.65; stroke(g, [[x - q, y - q], [x + q, y + q]], INK, 1.8); stroke(g, [[x - q, y + q], [x + q, y - q]], INK, 1.8); continue; }
    fillEll(g, x, y, r + 1, r + 1, INK); fillEll(g, x, y, r, r, '#ffffff'); fillEll(g, x + r * 0.3, y, r * 0.52, r * 0.52, INK); fillEll(g, x + r * 0.35, y - r * 0.4, r * 0.26, r * 0.26, '#ffffff');
    if (kind === 'narrow') { g.fillStyle = INK; g.beginPath(); g.moveTo(x - r - 1, y - s * (r + 1)); g.lineTo(x + r * 0.1, y - s * (r + 1)); g.lineTo(x - r * 0.8, y + s * (r + 1)); g.lineTo(x - r - 1, y + s * (r + 1)); g.fill(); }
  }
}
const inked = (g, pts, col, w) => { stroke(g, pts, INK, w + 2.6); stroke(g, pts, col, w); };
const speedLines = () => flat('speed', 28, (g) => { for (const [y, a, b] of [[-12, -26, -11], [0, -27, -20], [12, -25, -10]]) inked(g, [[a, y], [b, y]], C.sign, 2.2); });
const hushLines = () => flat('hush', 14, (g) => { for (const [r, w] of [[5, 0.75], [9.5, 0.7]]) for (const [c, l] of [[INK, 4], ['#ffffff', 1.9]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(-4, 0, r, -w, w); g.stroke(); } });
const blueBook = (g, x, y, w, h, L) => {
  if (worn.cover !== 'plain') return drawTomeAt(g, x + w / 2, y + h / 2, h * 0.78, L);
  tBox(g, x, y, w, h, 1.6, PLAYER.book, L); g.fillStyle = C.card; g.fillRect(x + w - 1.8, y + 0.8, 1.4, h - 1.6); g.fillStyle = '#d4a72c'; g.fillRect(x, y + h * 0.45, w - 0.4, 1.1);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 1.6, y, w * 0.45, 1.2);
};
const handOf = (skin) => (b, book) => part(`hand${skin}`, b, +book + (book ? coverKey() : ''), 13, (g, L) => { if (book) { g.save(); g.translate(2.2, 0); g.rotate(0.15); blueBook(g, -1, -4.5, 8, 10, L); g.restore(); } tEll(g, 0, 0, 3.1, 3.1, skin, L); });

// ---------------------------------------------------------------- the Archivist: dark moss coat with a pale edge, long pale hood with a tassel, very big round glasses, index cards on the hip
const ARC = {
  foot: (b) => part('afoot', b, '', 7, (g, L) => tEll(g, 0, 0, 4, 2.6, C.slipper, L)),
  body: (b, coffee, studs) => part('abody', b, `${+coffee}${studs}`, 20, (g, L) => {
    const col = coffee ? COFFEE : C.coat; fillEll(g, -1, 0, 13.8, 17, EDGE);
    toon(g, (q) => { q.moveTo(6, -11.5); q.quadraticCurveTo(-3, -16, -9, -10.6); q.quadraticCurveTo(-8.4, -7.4, -11.8, -4.4); q.quadraticCurveTo(-10, 0, -11.8, 4.4); q.quadraticCurveTo(-8.4, 7.4, -9, 10.6); q.quadraticCurveTo(-3, 16, 6, 11.5); q.quadraticCurveTo(11.5, 0, 6, -11.5); q.closePath(); }, col, { cx: -1, cy: 0, rx: 10.6, ry: 13.4 }, L);
    for (let i = 0; i < studs; i++) fillEll(g, 1.6, 10.8 - i * 4, 1.4, 1.4, GOLD);
  }),
  cards: (b) => part('acards', b, '', 12, (g, L) => {   // the box of index cards on the left hip
    tBox(g, -6, -4, 12, 8, 1.8, C.drawer, L); for (const x of [-3.6, -1.2, 1.2, 3.6]) { g.fillStyle = INK; g.fillRect(x - 1.1, -3, 2.2, 5.4); g.fillStyle = C.card; g.fillRect(x - 0.6, -2.6, 1.4, 4.6); }
  }),
  arm: (b, coffee) => part('aarm', b, +coffee, 10, (g, L) => tEll(g, 0, 0, 5, 3.6, coffee ? COFFEE : C.coat, L)),
  hand: handOf(C.archSkin),
  tail: (b, limp) => part('atail', b, +limp, 23, (g, L) => {   // hood tip from (0,0) to -x, with a tassel
    const p = limp ? [[0, 0], [-7, 3], [-10, 9]] : [[0, 0], [-8, 0.6], [-14, 3]];
    toon(g, (q) => { q.moveTo(2, -6.4); q.quadraticCurveTo(p[1][0], p[1][1] - 4.4, ...p[2]); q.quadraticCurveTo(p[1][0] - 1, p[1][1] + 3.4, 2, 6.4); q.closePath(); }, C.hood, { cx: -5, cy: 1, rx: 9, ry: 6 }, L);
    tEll(g, p[2][0] - 0.6, p[2][1] + 0.4, 3, 3, C.tassel, L, 0, 3.2);
  }),
  hood: (b) => part('ahood', b, '', 16, (g, L) => {
    toon(g, (q) => { q.moveTo(4.6, -9.4); q.quadraticCurveTo(-4, -12.4, -9.4, -5.6); q.quadraticCurveTo(-11, 0, -9.4, 5.6); q.quadraticCurveTo(-4, 12.4, 4.6, 9.4); q.quadraticCurveTo(-1.6, 0, 4.6, -9.4); q.closePath(); }, C.hood, { cx: -3, cy: 0, rx: 8, ry: 10.4 }, L);
    stroke(g, [[-8, 0], [-1.4, 0]], dark(C.hood, 0.4), 1.1);
  }),
  head: (b, kind) => part('ahead', b, kind, 17, (g, L) => {
    tEll(g, 0.6, 0, 8.8, 9, C.archSkin, L);
    for (const s of [-1, 1]) { fillEll(g, 6, s * 5.6, 6.5, 6.4, INK); fillEll(g, 6, s * 5.6, 5, 4.9, kind === 'shut' ? '#ffffff' : C.lens); }
    if (kind === 'shut') { for (const s of [-1, 1]) stroke(g, [[4, s * 8], [8, s * 3.6]], C.mint, 1.8); return; }   // SHHH!: the glasses flash
    if (kind === 'open') for (const s of [-1, 1]) { fillEll(g, 7.4, s * 5, 2, 2, INK); fillEll(g, 4.4, s * 5.6 - 2.2, 1.3, 1, '#ffffff'); } else eyes(g, kind, 6, 5.6, 3.4);
  }),
  specs: () => flat('aspecs', 12, (g) => { for (const s of [-1, 1]) { fillEll(g, 0, s * 5.6, 6.5, 6.4, INK); fillEll(g, 0, s * 5.6, 5, 4.9, C.lens); } }),
};
const ARC_HEAD = 3;
function archivistHead(ctx, f, b, pose, act, down) {
  ctx.save(); ctx.translate(ARC_HEAD - (act === 'lay' ? -2 : 0), 0); const ht = down ? 0.55 : pose.headTurn; if (ht) ctx.rotate(ht);
  turn(ctx, f(ARC.tail(b, down || act === 'hurt')), -7, 0, down ? 0 : Math.max(-0.7, Math.min(0.7, pose.satY * -0.09)), act === 'dash' ? 1.25 : 1, act === 'dash' ? 0.85 : 1);
  at(ctx, f(ARC.head(b, act === 'shush' ? 'shut' : FACE[act] || 'open')), 0, 0); at(ctx, f(ARC.hood(b)), -2.4, 0); ctx.restore();
}
function drawArchivist(ctx, p, pose, studs, coffee, gs, s) {
  const act = actOf(pose, s), k = clamp01(s.k), motion = s.motion !== false, f = (c) => (pose.flash ? white(c) : c);
  const up = act === 'cheer' || act === 'freed', down = act === 'down', lay = act === 'lay', hush = act === 'shush';
  puppet(ctx, p, pose, gs, act, liftOf(act, k, motion), (b) => { const c = f(ARC.foot(b)); at(ctx, c, pose.feet, -4.6); at(ctx, c, -pose.feet, 4.6); }, (b) => {
    const arm = f(ARC.arm(b, coffee)), hand = f(ARC.hand(b, false)), body = f(ARC.body(b, coffee, studs));
    if (act === 'dash') { at(ctx, speedLines(), -6, 0); if (!motion) ctx.scale(1.15, 0.9); }
    if (lay) ctx.scale(0.94, 0.92);   // crouching
    if (down) { const c = f(ARC.foot(b)); at(ctx, c, -14, -6); at(ctx, c, -14, 7); turn(ctx, f(ARC.cards(b)), -4, -18, 0.7); }
    else if (!lay) at(ctx, f(ARC.cards(b)), -5 + pose.satX * 0.3, -13.4 + pose.satY * 0.2);
    if (up) { for (const q of [-1, 1]) turn(ctx, arm, 7, q * 13, q * 0.5); at(ctx, body, 0, 0); for (const q of [-1, 1]) at(ctx, hand, 13, q * 15.6); }
    else if (down) { turn(ctx, arm, 5, -13, -1); at(ctx, hand, 9, -17); at(ctx, body, 0, 0); turn(ctx, arm, 4, 13, 1.1); at(ctx, hand, 7, 18); }
    else if (lay) {   // both hands down on the floor in front
      const r = k < LAY_RELEASE ? 6 : 6 * (1 - (k - LAY_RELEASE) / (1 - LAY_RELEASE)); at(ctx, body, 0, 0); for (const q of [-1, 1]) { turn(ctx, arm, 9 + r * 0.6, q * 9.6, -q * 0.35); at(ctx, hand, 14 + r, q * 7.6); }
    } else {
      const x = 10 + pose.armX + throwReach(act, k) + (act === 'dash' ? -6 : 0); at(ctx, arm, 4 + pose.arm, -11.4); if (!hush) at(ctx, hand, 8.4 + pose.arm, -11.6);
      at(ctx, body, 0, 0); at(ctx, arm, x - 5, 10.6); if (act !== 'trapped' && !hush) at(ctx, f(ARC.hand(b, holds(act, k, pose))), x, 11);
    }
    archivistHead(ctx, f, b, pose, act, down);
    if (hush) { turn(ctx, arm, 12, 6.6, -0.9); at(ctx, hand, 15, 1); at(ctx, hushLines(), 26, 0); }
  });
}

// ---------------------------------------------------------------- the Deputy: white hat tipped back off the face, indigo waistcoat, one short scarf end, a book holstered on each hip
const DEP = {
  foot: (b) => part('dfoot', b, '', 8, (g, L) => tPoly(g, [[-4, -2.4], [2, -2.8], [5.4, 0], [2, 2.8], [-4, 2.4]], C.boot, L, 3.6)),
  scarf: (b) => part('dscarf', b, '', 14, (g, L) => { tPoly(g, [[3, -3], [-5, -3.4], [-10, -1], [-9, 3.4], [3, 3]], C.scarf, L, 3.8); stroke(g, [[-1, 0], [-6, 0.4]], dark(C.scarf, 0.35), 1.2); }),   // one short end, over the right shoulder
  body: (b, coffee) => part('dbody', b, +coffee, 20, (g, L) => {
    fillEll(g, 0, 0, 12.4, 16, RIM); tEll(g, 0, 0, 9.4, 13, coffee ? COFFEE : C.vest, L); toon(g, (q) => q.ellipse(6, 0, 3.6, 6.4, 0, 0, TAU), C.scarf, { cx: 6, cy: 0, rx: 3.6, ry: 6.4 }, L, 2.6);
  }),
  star: (b, studs) => part('dstar', b, studs, 9, (g) => {   // the badge, and one stud per kit
    tPoly(g, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, r = i % 2 ? 1.7 : 3.9; return [Math.cos(a) * r, Math.sin(a) * r]; }), C.star, undefined, 2); for (let i = 0; i < studs; i++) fillEll(g, -5.6, (i - (studs - 1) / 2) * 3, 1.2, 1.2, GOLD);
  }),
  hip: (b, full, side) => part('dhip', b, `${+full}${side}${full ? coverKey() : ''}`, 11, (g, L) => {   // a holster; full = with its book, sticking out to the side
    if (full) blueBook(g, -4.4, side < 0 ? -5 : -3.6, 9, 8.6, L); tBox(g, -5.2, side < 0 ? 0.2 : -3.8, 10.4, 3.6, 1.6, C.boot, L);
  }),
  arm: (b) => part('darm', b, '', 10, (g, L) => { tEll(g, 0, 0, 5, 3.5, C.shirt, L); stroke(g, [[2.6, -2.4], [2.6, 2.4]], C.band, 1.6); }),
  hand: handOf(C.depSkin),
  point: (b) => part('dpoint', b, '', 13, (g, L) => { inked(g, [[1, 0], [8.4, 0]], C.depSkin, 2.6); tEll(g, 0, 0, 3.3, 3.3, C.depSkin, L); }),   // one straight finger
  head: (b, kind) => part('dhead', b, kind, 15, (g, L) => {
    tEll(g, 2, 0, 8.6, 8.4, C.depSkin, L); eyes(g, kind, 6.6, 4.1, 3.3); if (kind === 'out' || kind === 'hurt') return;
    if (kind === 'narrow') stroke(g, [[10.2, -1.6], [10.2, 1.6]], INK, 1.5); else { g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.arc(8.6, 0, 2.4, -0.8, 0.8); g.stroke(); }
  }),
  hat: (b) => part('dhat', b, '', 22, (g, L) => {   // tipped back: one wide oval brim, one plain band across, and a tall crown behind it, pinched at the top. Origin = the middle of the brim
    toon(g, (q) => { q.moveTo(5.6, 0); q.bezierCurveTo(5.6, -9, 1.6, -17, -3, -17); q.bezierCurveTo(-7.4, -17, -8.6, -9, -8.6, 0); q.bezierCurveTo(-8.6, 9, -7.4, 17, -3, 17); q.bezierCurveTo(1.6, 17, 5.6, 9, 5.6, 0); q.closePath(); }, C.hat, { cx: -1.4, cy: 0, rx: 7, ry: 17 }, L);
    toon(g, (q) => { q.moveTo(0.6, -8.6); q.quadraticCurveTo(2.4, 0, 0.6, 8.6); q.bezierCurveTo(-6, 9, -12, 8.4, -14.6, 6); q.quadraticCurveTo(-15.8, 3, -11.8, 0); q.quadraticCurveTo(-15.8, -3, -14.6, -6); q.bezierCurveTo(-12, -8.4, -6, -9, 0.6, -8.6); q.closePath(); }, C.hat, { cx: -7, cy: 0, rx: 8, ry: 8.8 }, L, 3);
    g.fillStyle = C.band; g.beginPath(); g.moveTo(0.4, -8); g.quadraticCurveTo(2, 0, 0.4, 8); g.lineTo(-3.4, 8.2); g.quadraticCurveTo(-1.8, 0, -3.4, -8.2); g.closePath(); g.fill();
    tPoly(g, [[-11.4, 0], [-6.4, -2.2], [-5.4, 0], [-6.4, 2.2]], dark(C.hat, 0.3), undefined, 0.01);
  }),
};
const DEP_HEAD = 3, HAT_X = -4;
function deputyHead(ctx, f, b, pose, act, down, bare) {
  ctx.save(); ctx.translate(DEP_HEAD, 0); const ht = down ? -0.5 : pose.headTurn; if (ht) ctx.rotate(ht);
  at(ctx, f(DEP.head(b, FACE[act] || 'open')), 0, 0); if (!bare) at(ctx, f(DEP.hat(b)), (act === 'stare' ? HAT_X + 1.6 : HAT_X) + pose.capX, pose.capY + (down ? 9 : 0)); ctx.restore();
}
function drawDeputy(ctx, p, pose, studs, coffee, gs, s) {
  const act = actOf(pose, s), k = clamp01(s.k), motion = s.motion !== false, t = s.t || 0, f = (c) => (pose.flash ? white(c) : c);
  const cheer = act === 'cheer', up = cheer || act === 'freed', down = act === 'down', hush = act === 'shush', stare = act === 'stare', call = act === 'call', draw = act === 'draw', out = ease(clamp01(k / 0.2));
  puppet(ctx, p, pose, gs, act, liftOf(act, k, motion), (b) => { const c = f(DEP.foot(b)); at(ctx, c, pose.feet, -5); at(ctx, c, -pose.feet, 5); }, (b) => {
    const arm = f(DEP.arm(b)), hand = f(DEP.hand(b, false)), body = f(DEP.body(b, coffee)), full = !draw && holds(act, k, pose), hipX = -5;
    if (act === 'dash') { at(ctx, speedLines(), -8, 0); if (!motion) ctx.scale(1.12, 0.92); }
    if (stare || draw) { const c = f(DEP.foot(b)); at(ctx, c, 6, -10); at(ctx, c, -7, 11); }   // feet planted wide
    if (down) { const c = f(DEP.foot(b)); at(ctx, c, -14, -6); at(ctx, c, -14, 7); }
    turn(ctx, f(DEP.scarf(b)), (upright(act) ? 2 : -8) + pose.satX * 0.3, 9 + pose.satY * 0.3, -0.45 + (motion && !down ? Math.sin(t * (pose.feetOn || act === 'dash' ? 12 : 3)) * 0.12 : 0.1));
    at(ctx, f(DEP.hip(b, true, -1)), hipX, -15); at(ctx, f(DEP.hip(b, full, 1)), hipX, 15);
    if (up) { for (const q of [-1, 1]) turn(ctx, arm, 7, q * 12.6, q * 0.5); at(ctx, body, 0, 0); for (const q of [-1, 1]) at(ctx, hand, 12.6, q * 15); }
    else if (down) { turn(ctx, arm, 6, -13, -1); at(ctx, hand, 10, -17); at(ctx, body, 0, 0); turn(ctx, arm, 5, 13, 1); at(ctx, hand, 9, 17); }
    else if (stare) { for (const q of [-1, 1]) turn(ctx, arm, 2, q * 14.4, q * 0.9); at(ctx, body, 0, 0); const j = motion ? Math.sin(t * 17) * 0.5 : 0; for (const q of [-1, 1]) at(ctx, hand, 0.6 + j * q, q * 19.4); }   // both hands hover over the books
    else if (call) { at(ctx, arm, 3, -11.6); at(ctx, hand, 6, -12.6); at(ctx, body, 0, 0); turn(ctx, arm, 6 + 4 * out, 9.4, -0.2); at(ctx, f(DEP.point(b)), 11 + 8 * out, 8); }
    else if (draw) { at(ctx, arm, 0, -13); at(ctx, hand, -2, -17); at(ctx, body, 0, 0); turn(ctx, arm, 6 + 4 * out, 8.6, -0.25); at(ctx, f(DEP.hand(b, k < 0.45)), 11 + 9 * out, 6.6); }
    else {
      const x = 9.6 + pose.armX + throwReach(act, k) + (act === 'dash' ? -5 : 0); at(ctx, arm, 4 + pose.arm, -11.2); if (!hush && act !== 'trapped') at(ctx, hand, 8.6 + pose.arm, -11.6);
      at(ctx, body, 0, 0); at(ctx, arm, x - 5, 10.6); if (!hush && act !== 'trapped') at(ctx, f(DEP.hand(b, act === 'throw' && k < 0.25)), x, 10.8);
    }
    at(ctx, f(DEP.star(b, studs)), 4.4, -11, 0.85);
    deputyHead(ctx, f, b, pose, act, down, act === 'hurt' || cheer);
    if (cheer) turn(ctx, f(DEP.hat(b)), 15, 17, 0.5 + (motion ? Math.sin(t * 14) * 0.25 : 0), 0.9);   // waving it
    if (hush) { turn(ctx, arm, 11.4, 6.4, -0.9); at(ctx, hand, 14.6, 1); at(ctx, hushLines(), 26, 0); }
    if (draw && k < 0.6) at(ctx, drawFlash(), 30, 6.6, 0.8 + 0.4 * out);
  });
}
const drawFlash = () => flat('flash', 13, (g) => { for (const a of [-0.8, 0, 0.8]) inked(g, [[Math.cos(a) * 3 - 3, Math.sin(a) * 3], [Math.cos(a) * 10 - 3, Math.sin(a) * 10]], '#ffffff', 2.4); });

// ---------------------------------------------------------------- what holds them until they are rescued (upright, in front of the figure)
const drawerFront = () => flat('drawer', 36, (g) => {   // shut in a drawer of the card catalogue, hood and glasses looking out
  tBox(g, -27, 5, 54, 24, 3, C.drawer); g.strokeStyle = dark(C.drawer, 0.45); g.lineWidth = 1.8; g.strokeRect(-22.5, 9.5, 45, 15);
  g.fillStyle = INK; g.fillRect(-13, 11, 26, 9.4); g.fillStyle = C.card; g.fillRect(-11.4, 12.4, 22.8, 6.4); g.fillStyle = INK; g.fillRect(-8, 14, 16, 1.2); g.fillRect(-8, 16.4, 10, 1.2);
  g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(0, 21, 5, 0.2, 2.94); g.stroke(); g.strokeStyle = GOLD; g.lineWidth = 2.4; g.stroke();
});
const drawerBack = () => flat('drawerback', 36, (g) => { tBox(g, -25, -20, 50, 34, 3, C.drawer); g.fillStyle = C.drawerIn; g.fillRect(-21, -16, 42, 30); });
const ropes = () => flat('ropes', 34, (g) => {   // tied up from chest to knees, loose end on the floor
  g.lineCap = 'round'; const loops = [[-17.5, 13, 17.5, 11], [-17, 18, 17, 16.4], [-15.5, 23, 15.5, 21.6]];
  for (const [c, w] of [[INK, 7.4], [C.rope, 4.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(14, 22); g.quadraticCurveTo(26, 30, 30, 20); g.stroke(); }
  for (const [x0, y0, x1, y1] of loops) for (const [c, w] of [[INK, 7.4], [C.rope, 4.4]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(0, y0 + 6.5, x1, y1); g.stroke(); }
  for (const [x0, y0, x1] of loops) for (let i = 1; i < 6; i++) { const q = i / 6, x = x0 + (x1 - x0) * q, y = y0 + 6 * 2 * q * (1 - q) * 1.05 - 1.6 * q; stroke(g, [[x - 1.2, y - 1.6], [x + 1.2, y + 1.6]], dark(C.rope, 0.45), 1.2); }
  tEll(g, 0, 20, 4.4, 4, C.rope, undefined, 0, 3.4); stroke(g, [[-2, 18.6], [2, 21.4]], dark(C.rope, 0.45), 1.3);
});
const shade = () => flat('shade', 34, (g) => fillEll(g, 0, 14, 30, 13, 'rgba(0,0,0,0.4)'));
const freeBurst = () => flat('free', 42, (g) => { for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.13, r = i % 2 ? 36 : 33, u = Math.cos(a), v = Math.sin(a); inked(g, [[u * 27, v * 27], [u * r, v * r]], i % 2 ? GOLD : '#7bd88f', 2.4); } });
const tremble = (s) => (s.motion === false ? 0 : Math.sin((s.t || 0) * 14) * (Math.sin((s.t || 0) * 1.7) > 0.4 ? 1.2 : 0));
const DRAW = { archivist: drawArchivist, deputy: drawDeputy };
/** One librarian, same arguments as drawLibrarian() of librarians.js. */
export function drawLibrarian(ctx, who, p, pose, studs = 0, coffee = false, gs = 1, s = NONE) {
  if (!isNew(who)) return First.drawLibrarian(ctx, who, p, pose, studs, coffee, gs, s);
  const act = actOf(pose, s);
  if (act === 'trapped') {
    at(ctx, shade(), p.x, p.y + 4 * gs, gs); if (who === 'archivist') at(ctx, drawerBack(), p.x, p.y, gs);
    ctx.save(); ctx.translate(tremble(s), 0); DRAW[who](ctx, p, pose, studs, coffee, gs, s); ctx.restore(); at(ctx, who === 'archivist' ? drawerFront() : ropes(), p.x, p.y + (who === 'archivist' ? 9 : 0) * gs, gs); return;
  }
  if (act === 'freed') at(ctx, freeBurst(), p.x, p.y, gs * (s.motion === false ? 1 : 0.7 + 0.5 * clamp01(s.k)));
  DRAW[who](ctx, p, pose, studs, coffee, gs, s);
}
/** Level 3 costumes: the parts that say who this is, drawn again over the costume. */
export function drawLibrarianOver(ctx, who, build, p, pose, gs = 1, s = NONE) {
  if (!isNew(who)) return First.drawLibrarianOver(ctx, who, build, p, pose, gs, s);
  const act = actOf(pose, s), f = (c) => (pose.flash ? white(c) : c), down = act === 'down';
  if (!build || upright(act)) return;
  puppet(ctx, p, pose, gs, act, 0, null, (b) => {
    if (who === 'archivist') { if (act === 'lay') ctx.scale(0.94, 0.92); archivistHead(ctx, f, b, pose, act, down); if (act === 'shush') at(ctx, f(ARC.hand(b, false)), 15, 1); return; }
    const full = act !== 'draw' && holds(act, clamp01(s.k), pose); at(ctx, f(DEP.hip(b, true, -1)), -5, -15); at(ctx, f(DEP.hip(b, full, 1)), -5, 15);
    if (act === 'stare') for (const q of [-1, 1]) at(ctx, f(DEP.hand(b, false)), 0.6, q * 19.4);
    deputyHead(ctx, f, b, pose, act, down, act === 'hurt' || act === 'cheer'); if (act === 'shush') at(ctx, f(DEP.hand(b, false)), 14.6, 1);
  });
}
const above = {};
/** Instead of drawCourierAbove(): glasses or hat fly off when hurt. Stars and pages are the shared ones. */
export function drawLibrarianAbove(ctx, who, m, p, pose) {
  if (!isNew(who)) return First.drawLibrarianAbove(ctx, who, m, p, pose);
  if (pose.capFly) {
    const x = p.x + pose.capDX * pose.capD, y = p.y + pose.capDY * pose.capD, z = 1 + pose.capZ / 90, r = pose.rot + pose.capRot;
    fillEll(ctx, x + 2, y + 4, 7, 3.4, 'rgba(0,0,0,0.35)'); turn(ctx, who === 'archivist' ? ARC.specs() : DEP.hat(lightBucket(r)), x, y - pose.capZ, r, z);
  }
  drawCourierAbove(ctx, m, p, Object.assign(above, pose, { capFly: false }));
}
export const librarianGhost = (who) => (!isNew(who) ? First.librarianGhost(who) : flat(`ghost|${who}`, 25, (g) => {
  const c = PLAYER.trail; fillEll(g, 0, 0, 11.5, 15, c); g.fillStyle = c;
  if (who === 'archivist') { g.beginPath(); g.moveTo(0, -11); g.quadraticCurveTo(-14, -8, -23, 3); g.quadraticCurveTo(-14, 9, 0, 11); g.fill(); } else { fillEll(g, -5, 0, 14, 11, c); g.fillRect(-10, -19.5, 10, 39); }
}));

// ---------------------------------------------------------------- costume fit (looks.js) and anchor points
export const FIT = {
  archivist: { ink: { x: -0.5, scale: 1 }, zap: { x: 0, scale: 0.98 }, crit: { x: -0.5, scale: 1 } },
  deputy: { ink: { x: 0, scale: 0.98 }, zap: { x: 0, scale: 0.96 }, crit: { x: 0, scale: 0.98 } },
};
const fitOut = { p: { x: 0, y: 0 }, gs: 1 };
/** Same shape as costumeFit() of librarians.js; the same object every call. */
export function costumeFit(who, build, p, pose, gs = 1) {
  if (!isNew(who)) return First.costumeFit(who, build, p, pose, gs);
  const q = FIT[who][costumeOf(build)], x = q ? q.x * gs : 0;
  fitOut.p.x = p.x + Math.cos(pose.rot) * x; fitOut.p.y = p.y + Math.sin(pose.rot) * x; fitOut.gs = gs * (q ? q.scale : 1);
  return fitOut;
}
/** Units before gs, x along the aim, y to the right hand. head.r = what a hat must cover; back = where a cape or pack hangs; keep = sideways or backward parts a costume should leave visible. */
export const ANCHORS = {
  archivist: { head: { x: 3, y: 0, r: 10.5 }, shoulders: [{ x: 2, y: -11.4 }, { x: 2, y: 11.4 }], hands: [{ x: 8.4, y: -11.6 }, { x: 10, y: 11 }], back: { x: -11, y: 0 }, keep: ['glasses', 'hood tip (-4..-21, 0)'] },
  deputy: { head: { x: 3, y: 0, r: 10 }, shoulders: [{ x: 2, y: -11.2 }, { x: 2, y: 11.2 }], hands: [{ x: 8.6, y: -11.6 }, { x: 9.6, y: 10.8 }], back: { x: -10, y: 0 }, keep: ['hat', 'hip books (-5, -18) and (-5, 18)'] },
};

// ---------------------------------------------------------------- the trap: an open book with paper teeth and spiked corners. Blue binding and mint = the player's; teeth = a trap, not a pickup
/** Paper spikes past all four corners of an open trap: no book lying on the floor has that outline. */
const spikes = (g) => { for (const x of [-1, 1]) for (const y of [-1, 1]) tPoly(g, [[x * 8, y * 10], [x * 18, y * 15.5], [x * 14, y * 4.5]], C.sign, undefined, 3); };
const jaw = (shut) => flat(`jaw${+shut}`, 20, (g) => {
  if (shut) { tBox(g, -5, -10, 10, 20, 3, PLAYER.book); g.strokeStyle = C.card; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -8); for (let i = 1; i <= 8; i++) g.lineTo(i % 2 ? 2 : -2, -8 + i * 2); g.stroke(); return; }
  spikes(g); tBox(g, -14, -10.5, 28, 21, 5, PLAYER.book); g.fillStyle = C.hollow; g.beginPath(); g.roundRect(-11, -7.6, 22, 15.2, 3); g.fill();
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = -5.1 + i * 5.1; g.fillStyle = C.card; g.beginPath(); g.moveTo(s * 11.6, y - 2.4); g.lineTo(s * (i === 1 ? 4.4 : 2), y); g.lineTo(s * 11.6, y + 2.4); g.fill(); }
  fillEll(g, 0, 0, 2.5, 2.5, C.mint);
});
/** Only what must read in the dark: the teeth and the centre, in light, on nothing. */
const jawTop = () => flat('jawtop', 20, (g) => {
  spikes(g);
  g.strokeStyle = INK; g.lineWidth = 3.6; g.beginPath(); g.roundRect(-14, -10.5, 28, 21, 5); g.stroke(); g.strokeStyle = C.mint; g.lineWidth = 1.7; g.stroke();
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = -5.1 + i * 5.1; g.fillStyle = C.sign; g.beginPath(); g.moveTo(s * 11.6, y - 2.4); g.lineTo(s * (i === 1 ? 4.4 : 2), y); g.lineTo(s * 11.6, y + 2.4); g.fill(); }
});
const plateDot = () => flat('jawdot', 8, (g) => { fillEll(g, 0, 0, 3.6, 3.6, INK); fillEll(g, 0, 0, 2.5, 2.5, C.mint); });
const U = 60, TEETH = 16;
/** A crown of paper teeth, open in the middle so it never covers the enemies. The points are at U. */
const crown = (thin) => flat(`crown${+thin}`, U + 5, (g) => {
  for (let i = 0; i < TEETH; i++) {
    g.save(); g.rotate((i / TEETH) * TAU); const r0 = i % 2 ? 41 : 35, w = i % 2 ? 4.6 : 6.4, tip = i % 2 ? U - 7 : U - 2;
    if (thin) { g.strokeStyle = C.mint; g.lineWidth = 1.7; g.beginPath(); g.moveTo(r0, -w); g.lineTo(tip + 1, 0); g.lineTo(r0, w); g.stroke(); } else tPoly(g, [[r0, -w], [tip, 0], [r0, w]], i % 2 ? C.mint : C.card, undefined, 4);
    g.restore();
  }
});
/** It hurts on its first frame, so it is full size from there; it snaps round and settles. */
function crownAt(ctx, c, tr, k, motion) { ctx.save(); ctx.translate(tr.x, tr.y); if (motion) ctx.rotate(-0.38 * Math.max(0, 1 - k * 3) ** 2); at(ctx, c, 0, 0, (tr.r || TRAP_REACH) / U); ctx.restore(); }
export function drawTrap(ctx, tr, t = 0, motion = true) {
  const k = clamp01(tr.k), was = ctx.globalAlpha, { x, y, state } = tr;
  if (state === 'lay') { const q = motion ? ease(k) : k < LAY_RELEASE ? 0.5 : 1; if (q < 0.5) turn(ctx, jaw(true), x, y, 0, 1 + q * 0.6, 1); else turn(ctx, jaw(false), x, y, 0, 0.3 + 0.7 * (q * 2 - 1) ** 0.6, 1); }
  else if (state === 'burst') {
    if (k >= 1) return; ctx.globalAlpha = was * (k < 0.5 ? 1 : (1 - k) * 2); crownAt(ctx, crown(false), tr, k, motion); ctx.globalAlpha = was; at(ctx, jaw(true), x, y, motion ? 1 + 0.5 * (1 - k) : 1.2);
  } else if (state === 'gone') { ctx.globalAlpha = was * 0.8 * (1 - k); at(ctx, jaw(true), x, y); ctx.globalAlpha = was; }
  else at(ctx, jaw(false), x, y);
}
export function drawTrapTop(ctx, tr, t = 0, motion = true) {
  const k = clamp01(tr.k), was = ctx.globalAlpha, { x, y, state } = tr;
  if (state === 'burst') { if (k >= 1) return; ctx.globalAlpha = was * 0.75 * (k < 0.5 ? 1 : (1 - k) * 2); crownAt(ctx, crown(true), tr, k, motion); ctx.globalAlpha = was; }
  else if (state !== 'lay' && state !== 'gone') { ctx.globalAlpha = was * 0.85; at(ctx, jawTop(), x, y); ctx.globalAlpha = was; at(ctx, plateDot(), x, y, motion ? 1 + Math.sin(t * 3 + x) * 0.14 : 1); }
}
const spot = { x: 0, y: 0 };
/** Where the hands put the trap down: just in front. The same object every call. */
export function trapSpot(p, aim, gs = 1) { spot.x = p.x + Math.cos(aim) * 24 * gs; spot.y = p.y + Math.sin(aim) * 24 * gs; return spot; }

// ---------------------------------------------------------------- the small duel: only what western.js does not have
const lettering = (g, s, x, y, size, col) => { g.font = `900 ${size}px ${ROUND}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = col; g.fillText(s, x, y); };
/** Four wedges round a target: the shape of drawDuelRing(), small. */
const target = (g, x, y, r, col, on) => { g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.strokeStyle = col; g.lineWidth = 2.4; g.stroke(); for (let i = 0; i < 4; i++) { g.save(); g.translate(x, y); g.rotate((i + 0.5) * TAU / 4); if (on) tPoly(g, [[r + 4.6, -3], [r - 2.4, 0], [r + 4.6, 3]], '#ffffff', undefined, 2.6); g.restore(); } };
const readyPlate = () => flat('ready', 36, (g) => { g.fillStyle = INK; g.beginPath(); g.roundRect(-33, -11, 66, 22, 9); g.fill(); g.fillStyle = C.mint; g.beginPath(); g.roundRect(-30.6, -8.6, 61.2, 17.2, 7); g.fill(); g.fillStyle = C.deep; g.beginPath(); g.roundRect(-30.6, -8.6, 21, 17.2, 7); g.fill(); target(g, -20, 0, 4.4, C.mint, true); lettering(g, 'DUEL', 10.4, 4.7, 13.5, '#06312b'); });
const GAUGE = 8, gauge = (n) => flat(`gauge${n}`, 14, (g) => { fillEll(g, 0, 0, 10, 10, 'rgba(12,20,24,0.82)'); for (let i = 0; i < GAUGE; i++) { const a = -Math.PI / 2 + (i / GAUGE) * TAU; g.strokeStyle = i < n ? C.mint : 'rgba(159,176,184,0.5)'; g.lineWidth = i < n ? 3 : 1.6; g.lineCap = 'butt'; g.beginPath(); g.arc(0, 0, 7, a + 0.1, a + TAU / GAUGE - 0.1); g.stroke(); } });
export function drawDuelReady(ctx, p, k, gs = 1, t = 0, motion = true) {
  const y = p.y + 25 * gs + 7; if (k >= 1) at(ctx, readyPlate(), p.x, y + (signScale(13.5) - 1) * 11, signScale(13.5) + (motion ? Math.sin(t * 7) * 0.05 : 0)); else at(ctx, gauge(Math.floor(clamp01(k) * GAUGE)), p.x, y - 2, 0.9);
}
const youSign = () => flat('you', 34, (g) => {
  toon(g, (q) => { q.roundRect(-27, -13, 54, 21, 7); q.moveTo(-7, 6); q.lineTo(0, 18); q.lineTo(7, 6); }, C.sign, { cx: 0, cy: 0, rx: 1, ry: 1 }, undefined, 5); g.fillStyle = C.sign; g.fillRect(-22, -10, 44, 17);
  g.strokeStyle = C.band; g.lineWidth = 2; g.beginPath(); g.roundRect(-24, -10, 48, 15.4, 5); g.stroke(); lettering(g, 'YOU!', 0, 3, 14, C.deep);
});
const corner = () => flat('corner', 13, (g) => { for (const [c, w] of [[INK, 7], [C.mint, 3.4]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-7, 3); g.lineTo(3, 3); g.lineTo(3, -7); g.stroke(); } });
const headTop = (e, o) => (o.top ?? (e.r || 13) * 1.4);
export function drawCalledOut(ctx, e, o = NONE) {
  const k = clamp01(o.k ?? 1), m = o.motion !== false, r = e.r || 13, d = r + 7 + (m ? 26 * (1 - ease(k)) : 0);
  for (let i = 0; i < 4; i++) turn(ctx, corner(), e.x + (i === 0 || i === 3 ? d : -d), e.y + (i < 2 ? d : -d), (i * TAU) / 4, 0.9);
  at(ctx, youSign(), e.x, e.y - headTop(e, o) - 25 - (signScale(14) - 1) * 18 + (m ? Math.sin((o.t || 0) * 6) * 2 : 0), signScale(14) * (m ? 0.6 + 0.4 * ease(Math.min(1, k * 2)) : 1));
}
const blackHat = () => flat('bhat', 25, (g) => {   // a side view, because monsters stand upright. Black hat = the other side; the Deputy's is white. Brim at y = 0, light edge for the dark
  const top = (q) => { q.moveTo(-9, 0); q.quadraticCurveTo(-9.6, -14, -4.6, -14.4); q.quadraticCurveTo(0, -10.6, 4.6, -14.4); q.quadraticCurveTo(9.6, -14, 9, 0); q.closePath(); }, brim = (q) => { q.moveTo(-17, -4.6); q.quadraticCurveTo(-9, 1, 0, 0); q.quadraticCurveTo(9, 1, 17, -4.6); q.quadraticCurveTo(12, 5, 0, 4.4); q.quadraticCurveTo(-12, 5, -17, -4.6); q.closePath(); };
  g.strokeStyle = C.edge; g.lineWidth = 7.4; for (const d of [top, brim]) { g.beginPath(); d(g); g.stroke(); }
  toon(g, top, C.black, { cx: 0, cy: -7, rx: 9, ry: 8 }, undefined, 3.6); g.fillStyle = C.edge; g.fillRect(-8.6, -4.6, 17.2, 2.8); toon(g, brim, C.black, { cx: 0, cy: 0, rx: 17, ry: 4.6 }, undefined, 3.6);
});
const dustLine = () => flat('dline', 24, (g) => { for (const [c, w] of [['rgba(10,16,18,0.7)', 6.6], [C.sign, 2.8]]) { stroke(g, [[-1, -18], [1, -7]], c, w); stroke(g, [[0, -1], [-1, 6]], c, w); stroke(g, [[1, 12], [0, 18]], c, w); } });   // the line scratched on the floor that it will not step over
const ticks = () => flat('ticks', 26, (g) => { for (const a of [-2.5, -1.95, -1.19, -0.64]) inked(g, [[Math.cos(a) * 17, Math.sin(a) * 17], [Math.cos(a) * 23, Math.sin(a) * 23]], '#ffffff', 2.4); });
const huh = () => flat('huh', 18, (g) => { for (const x of [-8, 0, 8]) { fillEll(g, x, 0, 3.8, 3.8, INK); fillEll(g, x, 0, 2.3, 2.3, '#c3d3e6'); } });
export function drawDuelist(ctx, e, o = NONE) {
  const s = DUELIST_STATES.includes(o.state) ? o.state : 'stare', m = o.motion !== false, k = clamp01(o.k), t = o.t || 0, r = e.r || 13, z = Math.max(0.8, Math.min(1.25, r / 14)), top = headTop(e, o), was = ctx.globalAlpha;
  if (s === 'beaten') { if (k >= 1) return; ctx.globalAlpha = was * Math.min(1, (1 - k) * 2.5); const q = m ? k : 0.5; turn(ctx, blackHat(), e.x + q * 34 * z, e.y - top - Math.sin(q * Math.PI) * 34, q * 5, z); ctx.globalAlpha = was; return; }
  if (o.foe) { const a = Math.atan2(o.foe.y - e.y, o.foe.x - e.x), d = r + 13; turn(ctx, dustLine(), e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, a, 0.95); }
  const hop = s === 'twitch' ? (m ? 3 + Math.sin(t * 50) * 1.2 : 4) : s === 'draw' ? 6 : 0, tip = s === 'bluff' ? 0.4 + (m ? Math.sin(t * 9) * 0.08 : 0) : s === 'draw' ? -0.35 : 0.06;
  turn(ctx, blackHat(), e.x, e.y - top + 4 - hop, tip, z); if (s === 'twitch') at(ctx, ticks(), e.x, e.y - top - hop, z); if (s === 'bluff') at(ctx, huh(), e.x, e.y - top - 23 * z);
}

/** Build the standing sprites of one librarian, for every light direction, and its effects. */
export function warmLibrarian(who) {
  if (!isNew(who)) return First.warmLibrarian(who);
  for (let b = 0; b < 8; b++) {
    if (who === 'archivist') { ARC.foot(b); ARC.body(b, false, 0); ARC.cards(b); ARC.arm(b, false); ARC.hand(b, true); ARC.hand(b, false); ARC.tail(b, false); ARC.head(b, 'open'); ARC.hood(b); }
    else { DEP.foot(b); DEP.scarf(b); DEP.body(b, false); DEP.star(b, 0); DEP.hip(b, true, -1); DEP.hip(b, true, 1); DEP.hip(b, false, 1); DEP.arm(b); DEP.hand(b, false); DEP.hand(b, true); DEP.head(b, 'open'); DEP.head(b, 'narrow'); DEP.hat(b); }
  }
  if (who === 'archivist') { jaw(true); jaw(false); jawTop(); plateDot(); crown(true); crown(false); } else { readyPlate(); for (let i = 0; i < GAUGE; i++) gauge(i); youSign(); corner(); blackHat(); dustLine(); ticks(); huh(); drawFlash(); }
}

// ---------------------------------------------------------------- portraits for the choice screen, front on, 100 x 100 units around (0,0)
const portraitBook = (g, x, y, r) => { g.save(); g.translate(x, y); g.rotate(r); if (worn.cover !== 'plain') drawTomeAt(g, 0, 0, 17); else { tBox(g, -8.5, -12, 17, 23, 2.4, PLAYER.book); g.fillStyle = '#d4a72c'; g.fillRect(-8.5, -3, 17, 2.3); } g.restore(); };
function portraitArchivist(g) {
  toon(g, (q) => { q.moveTo(-6, -30); q.bezierCurveTo(12, -50, 40, -42, 40, -14); q.bezierCurveTo(36, -24, 26, -26, 16, -18); q.closePath(); }, C.hood, { cx: 18, cy: -28, rx: 22, ry: 14 }); tEll(g, 39.5, -10, 5.4, 6, C.tassel);
  toon(g, (q) => { q.moveTo(-27, 46); q.quadraticCurveTo(-28, 15, 0, 14); q.quadraticCurveTo(28, 15, 27, 46); q.closePath(); }, C.coat, { cx: 0, cy: 30, rx: 27, ry: 17 }); stroke(g, [[0, 26], [0, 46]], dark(C.coat, 0.4), 1.8);
  toon(g, (q) => { q.moveTo(-24, 14); q.bezierCurveTo(-32, -16, -18, -40, 1, -39); q.bezierCurveTo(20, -39, 32, -16, 24, 14); q.quadraticCurveTo(0, 28, -24, 14); q.closePath(); }, C.hood, { cx: 0, cy: -8, rx: 28, ry: 31 });
  toon(g, (q) => q.ellipse(0, -2, 19, 18, 0, 0, TAU), C.archSkin, { cx: 0, cy: -2, rx: 19, ry: 18 });
  for (const s of [-1, 1]) { fillEll(g, s * 10, -5, 11.4, 11.4, INK); fillEll(g, s * 10, -5, 8.8, 8.8, C.lens); fillEll(g, s * 9, -4, 4.2, 4.6, INK); fillEll(g, s * 9 - 1.4, -6, 1.6, 1.6, '#ffffff'); }
  g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.arc(-1, 7, 5, 0.3, 2.7); g.stroke();
  inked(g, [[7, 27], [5, 12]], C.archSkin, 4.6); tEll(g, 9, 30, 6, 5.6, C.archSkin);   // a finger to the lips
  g.save(); g.translate(-27, 33); g.scale(1.05, 1.05); spikes(g); tBox(g, -14, -10.5, 28, 21, 5, PLAYER.book); g.fillStyle = C.hollow; g.beginPath(); g.roundRect(-11, -7.6, 22, 15.2, 3); g.fill(); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const y = -5.1 + i * 5.1; g.fillStyle = C.card; g.beginPath(); g.moveTo(s * 11.6, y - 2.4); g.lineTo(s * (i === 1 ? 4.4 : 2), y); g.lineTo(s * 11.6, y + 2.4); g.fill(); } fillEll(g, 0, 0, 2.6, 2.6, C.mint); g.restore();
}
function portraitDeputy(g) {
  for (const q of [-1, 1]) portraitBook(g, q * 30, 36, q * 0.2);
  toon(g, (q) => { q.moveTo(-26, 46); q.quadraticCurveTo(-27, 15, 0, 14); q.quadraticCurveTo(27, 15, 26, 46); q.closePath(); }, C.shirt, { cx: 0, cy: 30, rx: 26, ry: 17 }); for (const s of [-1, 1]) tPoly(g, [[s * 3, 46], [s * 5, 24], [s * 14, 16], [s * 19, 20], [s * 18, 46]], C.vest);
  tPoly(g, Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU - Math.PI / 2, r = i % 2 ? 2.6 : 6; return [12 + Math.cos(a) * r, 34 + Math.sin(a) * r]; }), C.star, undefined, 3);
  toon(g, (q) => q.ellipse(0, -2, 19, 19.5, 0, 0, TAU), C.depSkin, { cx: 0, cy: -2, rx: 19, ry: 19.5 }); tPoly(g, [[-17, 13], [17, 13], [10, 21], [1, 28], [-10, 21]], C.scarf, undefined, 4);
  for (const s of [-1, 1]) { fillEll(g, s * 8, -3, 6.8, 7.4, INK); fillEll(g, s * 8, -3, 5.4, 6, '#ffffff'); fillEll(g, s * 8 + 0.8, -2.5, 2.8, 3.1, INK); fillEll(g, s * 8 - 1.2, -5, 1.4, 1.4, '#ffffff'); stroke(g, [[s * 4, -12], [s * 12, -13.4]], INK, 2.4); }
  g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.arc(2, 4.4, 5.6, 0.2, 2.2); g.stroke();
  toon(g, (q) => { q.moveTo(-15, -17); q.quadraticCurveTo(-18, -44, -8, -44); q.quadraticCurveTo(0, -37, 8, -44); q.quadraticCurveTo(18, -44, 15, -17); q.closePath(); }, C.hat, { cx: 0, cy: -30, rx: 16, ry: 14 }); g.fillStyle = C.band; g.fillRect(-14.8, -25.5, 29.6, 5.6);
  toon(g, (q) => { q.moveTo(-35, -33); q.quadraticCurveTo(-24, -20, 0, -21); q.quadraticCurveTo(24, -20, 35, -33); q.quadraticCurveTo(31, -11, 0, -13.4); q.quadraticCurveTo(-31, -11, -35, -33); q.closePath(); }, C.hat, { cx: 0, cy: -19, rx: 35, ry: 10 });
}
First.registerWho('archivist', { name: 'The Archivist', short: 'Archivist', hearts: 5, line: 'Lays traps. SHHH! sets them all off.', book: 'horror', portrait: portraitArchivist });
First.registerWho('deputy', { name: 'The Deputy', short: 'Deputy', hearts: 5, line: 'Calls one enemy to a duel, in any book.', book: 'western', portrait: portraitDeputy });
