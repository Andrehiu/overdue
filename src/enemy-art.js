// Enemy art: every enemy except the boss is drawn here. Look "Blend" (v1.12.0): library characters (own face per type) on their own
// silhouettes and size ladder, elites outlined in gold instead of a ring. v1.31.0 (Cast redesign R1): the bunny, notice, patron, worm and golem
// are redrawn in the shared toon look of src/toon.js (ink outline, shadow side, lamp-side highlight, big eyes that follow you); the coin, eel and
// boat keep the 1.12 look until R2. Spec and history: docs/plans/art-directions-enemies.md.
//
// Pure canvas code. Every body is pre-rendered ONCE into an offscreen canvas (per type / elite / pose / flash state)
// and then drawn with drawImage + a transform, so there is no shadowBlur / filter / path rebuild per enemy per frame.
// Bodies that turn (patron, worm head) are cached per light bucket (toon.js lightBucket) so the light stays upper-left in the world.
// Pupils are the one live part: a tiny cached sprite offset toward the player. Hitboxes are untouched: only the drawing changes (visual R below, DEF.r in main.js stays).

import { EEL } from './water-enemies.js';
import { DRESS } from './art/monster-dress.js';
import { spr, cacheGet, cacheSet, cacheDrop, white, goldOf, redOf, put as putAll, tEll, tBox, tPoly, fillEll, stroke, eyeWhite, pupilSprite, pupilAt, lightBucket, bucketVec, INK, light, dark, LIGHT } from './toon.js';

const TAU = Math.PI * 2;
const EEL_RISE = EEL.rise, EEL_DIVE = EEL.dive;
const OL = '#1a0d10';   // v1.24.0: outline colour at 1.5 px visible
const GOLD = '#ffd54a';

/** v1.24.0 readability: mix a body fill toward white by `k` (default 15%) so enemies sit above the floor in value (hue is kept). */
const lift = (hex, k = 0.15) => {
  const n = parseInt(hex.slice(1), 16), m = (v) => Math.round(v + (255 - v) * k);
  return '#' + [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => m(v).toString(16).padStart(2, '0')).join('');
};

/**
 * Body colours per type. Enemies own the red / orange / pink hues (see palette.js isEnemyHue, enforced in test/enemy-art.test.js);
 * the only exceptions are the gold golem and coin, allowed by name in GOLD_TYPES.
 */
export const COL = {
  bunny: { body: '#ffbdd5', shade: '#7a3f55', ear: '#ff5c8a', eye: '#c0182b' },
  notice: { paper: '#ffd3ce', fold: '#e8a09a', ink: '#b3202e' },
  patron: { head: '#f0b98a', shoulders: '#e8743c', hair: '#f8ae5c', rim: '#ff9f43' },
  worm: { head: '#ff8fb1', seg: '#e86a8a', seg2: '#d6537a', band: '#7a2a40', tail: '#c0182b', rim: '#ff9f43' },
  golem: { book: '#ea5a4a', book2: '#c93a46', book3: '#a02a3a', book4: '#f06a3a' },
  coin: { face: '#ffd54a', rim: '#b8860b' },
  // Act II (v1.16.0 part B). Ink fins are a very dark crimson (still an enemy hue), so the eel reads as an orange-red enemy.
  eel: { body: lift('#ff6a3d'), belly: lift('#ffb08a'), fin: '#3a0a1c', tell: '#ff8a5c' },
  boat: { paper: lift('#ffb3c1'), fold: lift('#f08a9e'), stripe: '#e0344a' },
};
/** Gold trim on the red golem (spine bands and glowing eyes). Gold is the one off-hue accent the golem keeps. */
export const GOLEM_TRIM = { band: '#e8b23a', eye: '#ffcf4a' };
export const GOLD_TYPES = ['coin'];

/** Death-burst colours per type (the boss keeps its own in main.js). Follow COL's hues. */
export const BURST = {
  bunny: [COL.bunny.body, COL.bunny.shade], notice: [COL.notice.paper, COL.notice.ink], patron: [COL.patron.head, '#ffd8a8'],
  worm: [COL.worm.seg, COL.worm.head], golem: [COL.golem.book, COL.golem.book3], coin: [COL.coin.face],
  eel: [COL.eel.body, COL.eel.belly], boat: [COL.boat.paper, COL.boat.stripe],
};

// ---------------------------------------------------------------- shape helpers (inside sprites)
const LW = 3; // dark outline = LW/2 = 1.5 visible px (v1.24.0; was 1.7)
function shape(g, fill, path, lw = LW) {
  g.beginPath(); path(g);
  if (lw) { g.lineWidth = lw; g.strokeStyle = OL; g.stroke(); }
  g.fillStyle = fill; g.fill();
}
const circ = (g, x, y, r, fill, lw = LW) => shape(g, fill, (g2) => g2.arc(x, y, r, 0, TAU), lw);
const ell = (g, x, y, rx, ry, rot, fill, lw = LW) => shape(g, fill, (g2) => g2.ellipse(x, y, rx, ry, rot, 0, TAU), lw);
function dot(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }

/** Bead / dot eye. Elites get a red iris in the type's own eye style. */
function bead(g, x, y, r, elite) {
  if (elite) { dot(g, x, y, r + 0.7, '#ff3b4e'); dot(g, x, y, r * 0.5, OL); } else dot(g, x, y, r, OL);
}

// ---------------------------------------------------------------- Act II: ink eel (swims in water) and paper boat
/** Ink Eel, seen when it is up: an S-curve of orange-red coils, a pale belly, dark ink fins along the back, an open mouth. Faces +x. */
function eelBody(g, k, elite) {
  const c = COL.eel, pts = [];
  for (let i = 0; i < 8; i++) pts.push([(-15 + i * 3.6) * k, Math.sin(i * 0.95) * 3.2 * k, (2.6 + i * 0.5) * k]);   // tail -> neck, growing
  for (let i = 0; i < 7; i++) { // dark fins on the back, behind the body
    const [x, y, r] = pts[i]; g.fillStyle = c.fin; g.beginPath();
    g.moveTo(x - 2.2 * k, y - r * 0.6); g.lineTo(x + 0.6 * k, y - r - 4.6 * k); g.lineTo(x + 2.6 * k, y - r * 0.6); g.closePath(); g.fill();
  }
  g.fillStyle = OL; for (const [x, y, r] of pts) { g.beginPath(); g.arc(x, y, r + 1.5, 0, TAU); g.fill(); }
  g.fillStyle = c.body; for (const [x, y, r] of pts) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  g.fillStyle = c.belly; for (const [x, y, r] of pts) { g.beginPath(); g.ellipse(x, y + r * 0.35, r * 0.7, r * 0.4, 0, 0, TAU); g.fill(); }
  const [hx, hy, hr] = pts[7];
  shape(g, '#7a1d12', (g2) => { g2.moveTo(hx + hr * 0.2, hy - hr * 0.1); g2.lineTo(hx + hr * 1.6, hy - hr * 0.55); g2.lineTo(hx + hr * 1.6, hy + hr * 0.55); g2.closePath(); }, 1.6);   // open mouth
  bead(g, hx + hr * 0.1, hy - hr * 0.45, 1.9 * k, elite);
}
/** Just the rising fin (the tell), drawn scaled from the water line. */
function eelFin(g, k) {
  const c = COL.eel;
  shape(g, c.fin, (g2) => { g2.moveTo(-5 * k, 4 * k); g2.lineTo(0.5 * k, -12 * k); g2.lineTo(6 * k, 4 * k); g2.closePath(); }, 1.6);
  g.strokeStyle = c.tell; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-3 * k, 3 * k); g.lineTo(0.5 * k, -9 * k); g.stroke();
}
/** Paper Boat: a folded pink hull with a red stripe, one sail and one worried eye. */
function boatBody(g, k, elite) {
  const c = COL.boat, R = 11 * k;
  shape(g, c.paper, (g2) => { g2.moveTo(-R * 1.15, 0); g2.lineTo(R * 1.15, 0); g2.lineTo(R * 0.7, R * 0.62); g2.lineTo(-R * 0.7, R * 0.62); g2.closePath(); });   // hull
  shape(g, c.stripe, (g2) => { g2.moveTo(-R * 1.02, R * 0.12); g2.lineTo(R * 1.02, R * 0.12); g2.lineTo(R * 0.92, R * 0.3); g2.lineTo(-R * 0.92, R * 0.3); g2.closePath(); }, 0);
  shape(g, c.paper, (g2) => { g2.moveTo(-R * 0.05, 0); g2.lineTo(-R * 0.05, -R * 1.25); g2.lineTo(R * 0.85, -R * 0.1); g2.closePath(); });   // sail
  shape(g, c.fold, (g2) => { g2.moveTo(-R * 0.05, 0); g2.lineTo(-R * 0.05, -R * 1.25); g2.lineTo(-R * 0.75, -R * 0.1); g2.closePath(); }, 1.6);   // folded half
  bead(g, R * 0.2, -R * 0.38, 1.7 * k, elite);
}

// ---------------------------------------------------------------- toon kit: draw in mock units, scaled by m (outlines stay 3.4 px)
const kit = (g, m, L) => ({
  g, m, L,
  ell: (x, y, rx, ry, c, rot = 0, lw) => tEll(g, x * m, y * m, rx * m, ry * m, c, L, rot, lw),
  box: (x, y, w, h, r, c) => tBox(g, x * m, y * m, w * m, h * m, r * m, c, L),
  poly: (pts, c, lw) => tPoly(g, pts.map(([x, y]) => [x * m, y * m]), c, L, lw),
  flat: (x, y, rx, ry, c, rot = 0) => fillEll(g, x * m, y * m, rx * m, ry * m, c, rot),
  line: (pts, c, w) => stroke(g, pts.map(([x, y]) => [x * m, y * m]), c, Math.max(1, w * m)),
  eye: (x, y, r) => eyeWhite(g, x * m, y * m, r * m),
});
const irisOf = (base, elite) => (elite ? '#ff3b4e' : base);   // elites get a red iris in their own eye style

// ---------------------------------------------------------------- bunny: dusty-rose fluff ball, long ears with hot-pink insides, red bead eyes
const BUNNY_M = 0.62, BUNNY_EARS = [0.25, 0.05, 0.75];   // ear splay: rest, perked (in the air), flopped (landing)
const BUNNY_EYE = [[-4, -1], [4, -1]], BUNNY_ER = 2.8;
function bunnyBody(g, k, elite, ear, D) {
  const m = BUNNY_M * k, K = kit(g, m), c = COL.bunny;
  D?.back?.(K);
  for (const s of [-1, 1]) {   // ears first (behind the ball), splayed away from the middle
    g.save(); g.translate(s * 4 * m, -9 * m); g.rotate(s * ear);
    if (D?.ear) D.ear(K, s); else { K.ell(0, -8, 3.4, 9, c.body); K.flat(0, -8, 1.6, 6, c.ear); }
    g.restore();
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; K.ell(Math.cos(a) * 10, Math.sin(a) * 9, 4, 4, c.body, 0, 3); }   // fluff tufts (a thinner ink line, so the ball stays pink)
  K.ell(0, 0, 11, 10, c.body);
  K.flat(0, 2.5, 8, 6, '#ffe3ee');   // a lighter face patch under the eyes
  D?.under?.(K);
  for (const [x, y] of BUNNY_EYE) K.eye(x, y, BUNNY_ER);
  K.flat(0, 4, 1.6, 1.1, c.ear);   // nose
  K.line([[-7, -5.2], [-2, -3.6]], INK, 1.8); K.line([[7, -5.2], [2, -3.6]], INK, 1.8);   // angry brows
  D?.front?.(K);
}
const bunnyPupil = (k, elite) => pupilSprite(BUNNY_ER * BUNNY_M * k, irisOf(COL.bunny.eye, elite));

// ---------------------------------------------------------------- notice: paper slip, folded corner, one huge angry eye, paper teeth, red DUE stamp
const NOTICE_M = 0.8, NOTICE_EYE = [0, -3], NOTICE_ER = 5.2;
function noticeBody(g, k, elite, D) {
  const m = NOTICE_M * k, K = kit(g, m), c = COL.notice;
  D?.back?.(K);
  K.poly([[-12, -16], [8, -16], [13, -11], [13, 16], [-12, 16]], c.paper);
  K.poly([[8, -16], [8, -11], [13, -11]], c.fold, 1.6);
  for (let i = 0; i < 4; i++) K.line([[-8, -9 + i * 5], [6, -9 + i * 5]], 'rgba(120,50,50,0.3)', 1);
  D?.over?.(K);
  g.fillStyle = '#3a0d12'; g.fillRect(-9 * m, 9 * m, 19 * m, 2 * m);   // mouth with five paper teeth
  for (let i = 0; i < 5; i++) K.flat(-7 + i * 4, 9.4, 1.6, 1.8, '#fff1e6');
  D?.under?.(K);
  K.eye(NOTICE_EYE[0], NOTICE_EYE[1], NOTICE_ER);
  K.line([[-5.7, -10.8], [5.7, -7.7]], INK, 1.8);   // angry brow
  g.save(); g.translate(4 * m, 6 * m); g.rotate(-0.25);
  g.strokeStyle = c.ink; g.lineWidth = Math.max(1, 1.6 * m); g.strokeRect(-7 * m, -4 * m, 14 * m, 8 * m);
  g.fillStyle = c.ink; g.font = `900 ${6.5 * m}px ui-monospace, Menlo, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('DUE', 0, 0.3); g.restore();
  D?.front?.(K);
}
const noticePupil = (k, elite) => pupilSprite(NOTICE_ER * NOTICE_M * k, irisOf(COL.notice.ink, elite));

// ---------------------------------------------------------------- patron: orange cardigan, hair bun, cat-eye glasses, lit phone (faces +x; rotated toward the player)
// Rotates every frame, so each part is cached per light bucket (8) and built the first time it is needed.
function patronShoulders(g, k, L, D) {
  const R = 17 * k, c = COL.patron, K = D && kit(g, R, L);
  D?.back?.(K);
  if (D?.shoulders) K.poly(D.shoulders, c.shoulders); else tEll(g, -0.12 * R, 0, 0.52 * R, 1.0 * R, c.shoulders, L);
  D?.pads?.(K);
  stroke(g, [[-0.5 * R, 0], [0.3 * R, 0]], dark(c.shoulders, 0.4), 1.2);   // cardigan placket
  for (const x of [-0.2, 0.08]) fillEll(g, x * R, 0, 1, 1, '#ffd8a8');
  fillEll(g, 0.43 * R, 0.86 * R, 0.5 * R, 0.5 * R, 'rgba(255,240,170,0.22)');   // glow of the phone on the cardigan
  tBox(g, 0.28 * R, 0.62 * R, 0.3 * R, 0.5 * R, 1.2, '#2a2a34', L);   // the phone
  fillEll(g, 0.43 * R, 0.87 * R, 0.09 * R, 0.17 * R, 'rgba(255,240,170,0.95)');   // its lit screen
}
function patronHead(g, k, elite, shout, L, D) {
  const R = 17 * k, hr = 0.56 * R, hx = 0.2 * R, c = COL.patron;
  tEll(g, hx, 0, hr, hr, c.head, L);
  tEll(g, hx - hr * 0.42, 0, hr * 0.62, hr * 0.84, c.hair, L);   // hair swept back
  tEll(g, hx - hr * 0.78, 0, hr * 0.36, hr * 0.38, dark(c.hair, 0.15), L);   // the bun
  for (const s of [-1, 1]) {   // cat-eye glasses: pink rims, the pupil looks forward (the whole patron already faces you)
    const lx = hx + hr * 0.5, ly = s * hr * 0.42;
    fillEll(g, lx, ly, hr * 0.27, hr * 0.31, '#fff');
    g.strokeStyle = '#d02a8a'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(lx, ly, hr * 0.27, hr * 0.31, s * 0.4, 0, TAU); g.stroke();
    fillEll(g, lx + 0.8, ly, hr * 0.13, hr * 0.15, elite ? '#ff3b4e' : INK);
  }
  if (shout) {   // the 0.5 s charge-up: the mouth opens wide and the "))" arcs show
    g.fillStyle = '#3a0d0d'; g.beginPath(); g.roundRect(hx + hr * 0.62, -hr * 0.42, hr * 0.38, hr * 0.84, 1.2); g.fill();
    g.strokeStyle = c.rim; g.lineWidth = 1.3;
    for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(hx + hr * 1.0, 0, hr * (0.55 + i * 0.4), -0.7, 0.7); g.stroke(); }
  } else fillEll(g, hx + hr * 0.82, 0, hr * 0.12, hr * 0.2, '#5a1810');
  if (D?.front) { const K = kit(g, R, L); K.elite = elite; D.front(K); }
}
/** The patron's cached parts for light bucket `bk`: { sh, head, shout, body }. */
function patronParts(set, bk) {
  let p = set.pb[bk];
  if (p) return p;
  const { k, elite, key, D } = set, L = bucketVec(bk), half = halfOf(D, 22) * k;
  p = set.pb[bk] = {
    sh: spr(`${key}|sh${bk}`, half, (g) => patronShoulders(g, k, L, D)),
    head: spr(`${key}|hd${bk}`, half, (g) => patronHead(g, k, elite, false, L, D)),
    shout: spr(`${key}|hs${bk}`, half, (g) => patronHead(g, k, elite, true, L, D)),
  };
  p.body = spr(`${key}|bd${bk}`, half, (g) => { patronShoulders(g, k, L, D); patronHead(g, k, elite, false, L, D); });   // only the outlines (elite, dark) are cut from it
  for (const c of [p.sh, p.head, p.shout, p.body]) boxed(c, D, k);
  p.sh.edge = set.pe ||= p.body; p.head.edge = p.shout.edge = false;
  return p;
}

/** The worm head sprite for light bucket `bk` (mouth closed or open), built the first time it is needed. */
function wormHeadFor(set, bk, open) {
  const i = bk * 2 + (open ? 1 : 0);
  if (!set.hb[i]) { set.hb[i] = spr(`${set.key}|wh${i}`, halfOf(set.D, 18) * set.k, (g) => wormHead(g, set.k, set.elite, open, bucketVec(bk), set.D)); boxed(set.hb[i], set.D, set.k).edge = set.he ||= set.hb[i]; }
  return set.hb[i];
}

// ---------------------------------------------------------------- worm: pink head with reading glasses and buck teeth; the body is one tube (drawWorms) ending in a bookmark
function wormHead(g, k, elite, open, L, D) {
  const R = 11 * k, c = COL.worm, K = D && kit(g, R, L);
  D?.back?.(K);
  tEll(g, 0, 0, R, R * 0.95, c.head, L);
  D?.under?.(K);
  g.strokeStyle = c.rim; g.lineWidth = 1.1;
  for (const s of [-1, 1]) {
    const ex = R * 0.3, ey = s * R * 0.42, er = 2.9 * k;
    eyeWhite(g, ex, ey, er);
    g.beginPath(); g.arc(ex, ey, er + 1.8, 0, TAU); g.stroke();   // round reading glasses
    g.beginPath(); g.moveTo(ex - er - 1.6, ey + s * (er * 0.4)); g.lineTo(-R * 0.55, s * R * 0.8); g.stroke();   // temple arm
  }
  g.beginPath(); g.moveTo(R * 0.3, -R * 0.1); g.lineTo(R * 0.3, R * 0.1); g.stroke();   // bridge
  if (open) fillEll(g, R * 0.82, 0, R * 0.3, R * 0.42, '#3a0d12');   // mouth open (something is close)
  else fillEll(g, R * 0.95, 0, R * 0.08, R * 0.3, '#3a0d12');
  for (const s of [-1, 1]) tBox(g, R * 0.78, s * R * 0.2 - R * 0.1, R * 0.28, R * 0.2, 1, '#fff1e6', L);   // buck teeth
  D?.front?.(K);
}
const WORM_ER = (k) => 2.9 * k;
const wormPupil = (k, elite) => pupilSprite(WORM_ER(k), irisOf(INK, elite));
export const wormRad = (depth) => 9 - depth * 0.33;   // tube radius: 9 at the head tapering to 7
const dressedTail = () => spr(`${pre}tail`, 16, (g) => DRESS[worn].worm.tail(kit(g, 1)));
const bookmarkTail = () => (worn && DRESS[worn].worm.tail ? dressedTail() : spr('worm|bookmark', 9, (g) => {
  tPoly(g, [[0, -3.6], [11, -4.6], [7, 0], [11, 4.6], [0, 3.6]], COL.worm.tail, undefined, 2.4);
}));

// ---------------------------------------------------------------- golem: a stack of red and maroon hardbacks with gold spine bands, eyes glowing in the gap
function golemStack(g, k, elite, D) {
  const K = D && kit(g, k);
  D?.back?.(K);
  const c = COL.golem, T = GOLEM_TRIM, h = 11 * k;
  const books = [[c.book3, 28, 12 * k], [c.book2, 24, 1 * k], [c.book, 26, -10 * k], [c.book4, 20, -21 * k]];   // bottom to top: [colour, width, top y]
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {   // book-stack arms hang at the sides
    tBox(g, s * 19 * k - 4.5 * k, (-5 + i * 6.2) * k, 9 * k, 6.2 * k, 1.4 * k, D?.arm === s ? '#f4efe2' : i % 2 ? c.book3 : c.book2);
  }
  books.forEach(([col, w, y]) => {
    tBox(g, (-w / 2) * k, y, w * k, h, 2.2 * k, col);
    g.fillStyle = T.band; g.fillRect((-w / 2 + 2.5) * k, y + h * 0.42, (w - 5) * k, 1.7 * k);   // gold spine band
  });
  g.fillStyle = T.band; g.font = `bold ${8 * k}px ui-monospace, monospace`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('$', 0, 12 * k + h * 0.48 - 3 * k);
  g.fillStyle = '#1a0808'; g.beginPath(); g.roundRect(-10 * k, -7 * k, 20 * k, 5.4 * k, 1.2 * k); g.fill();   // the gap between the books
  for (const sx of [-1, 1]) { fillEll(g, sx * 5 * k, -4.3 * k, 2.8 * k, 1.8 * k, elite ? '#ff3b4e' : T.eye); stroke(g, [[sx * 8 * k, -8.2 * k], [sx * 2.4 * k, -6.9 * k]], INK, 1.6); }
  stroke(g, [[-8 * k, -21 * k], [-10 * k, -27 * k]], T.band, 1.6); stroke(g, [[6 * k, -21 * k], [8.5 * k, -26 * k]], c.book3, 1.6);   // bookmark ribbons
  D?.front?.(K);
}

// ---------------------------------------------------------------- coin
function coinBody(g, k, D) {
  const K = D && kit(g, k);
  D?.back?.(K);
  circ(g, 0, 0, 7 * k, COL.coin.face);
  g.strokeStyle = COL.coin.rim; g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, 5.2 * k, 0, TAU); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(-3 * k, -3.4 * k, 2 * k, 1.3);
  D?.front?.(K);
}
function coinFace(g, k, elite) {
  for (const s of [-1, 1]) dot(g, s * 2 * k, -1 * k, 0.8, elite ? '#ff3b4e' : '#6b4f0c');
  g.strokeStyle = '#6b4f0c'; g.lineWidth = 0.9; g.beginPath(); g.arc(0.4 * k, 1.2 * k, 2.4 * k, 0.2, Math.PI - 0.5); g.stroke();
}

// ---------------------------------------------------------------- crown (elites)
function crownSprite() {
  return spr('crown', 9, (g) => {
    g.fillStyle = GOLD; g.strokeStyle = OL; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(-7, 5); g.lineTo(-7, -2); g.lineTo(-3.5, 1.5); g.lineTo(0, -4); g.lineTo(3.5, 1.5); g.lineTo(7, -2); g.lineTo(7, 5); g.closePath();
    g.fill(); g.stroke();
  });
}

// ---------------------------------------------------------------- the book's clothes (src/art/monster-dress.js)
let worn = null, pre = '';
const halfOf = (D, plain) => (D ? Math.max(...D.box.map(Math.abs)) : plain);
/** Sprites are squares round the middle, but a hat or a key fills only a part of one. A dressed sprite knows its `box` (x0, y0, x1, y1 in px), so the empty
 *  rest is never painted. The moonlit edge (`ctx.whole`) needs the full square. */
function put(ctx, c, s = 1) {
  const b = c.box;
  if (!b || ctx.whole) return putAll(ctx, c, s);
  const d = c.width / (c.half * 2), w = b[2] - b[0], h = b[3] - b[1];
  ctx.drawImage(c, (b[0] + c.half) * d, (b[1] + c.half) * d, w * d, h * d, b[0] * s, b[1] * s, w * s, h * s);
}
const boxed = (c, D, k) => { if (D) c.box = D.box.map((v) => v * k); return c; };
/** A copy of a sprite (white flash, gold or red outline) with the same box, `by` px bigger. */
const like = (o, c, by = 0) => { if (c.box && !o.box) { const [a, b, x, y] = c.box; o.box = [a - by, b - by, x + by, y + by]; } return o; };
const PLAIN = /^(bunny|notice|patron|worm|golem|coin)\|/;
/** Dress the common monsters for a book ('sunken'...), or null for the plain ones. Builds every body sprite of that book now (the chapter's door) and gives the
 *  other set back, so there is never more than one set in memory. Returns true if the clothes changed. */
export function wearDress(book) {
  const id = DRESS[book] ? book : null;
  if (id === worn) return false;
  cacheDrop(/^dress\|/); worn = id; pre = id ? `dress|${id}|` : '';
  if (!id) return true;
  cacheDrop(PLAIN);
  for (const type in DRESS[id]) for (const elite of [false, true]) {
    const s = setFor(type, elite);
    if (s.pb) for (let b = 0; b < 8; b++) patronParts(s, b);
    if (s.hb) for (let b = 0; b < 16; b++) wormHeadFor(s, b >> 1, !!(b & 1));
  }
  bookmarkTail();
  return true;
}
export const dressWorn = () => worn;

// ---------------------------------------------------------------- sprite sets
/** Everything cached for one (type, elite). `top` = how far above the centre the silhouette reaches (crown height). */
function setFor(type, elite) {
  const D = worn ? DRESS[worn][type] : undefined, key = `${D ? pre : ''}${type}|${elite ? 'e' : 'n'}`;
  let s = cacheGet(key);
  if (s) return s;
  const k = elite ? 1.25 : 1, id = (n) => `${key}|${n}`;
  s = { top: 12 * k, k, elite, key, D };
  const half = (plain) => halfOf(D, plain) * k;
  switch (type) {
    case 'bunny':   // three ear poses (rest, perked in the air, flopped on landing), each its own cached body
      s.frames = BUNNY_EARS.map((ear, i) => spr(id(`b${i}`), half(19), (g) => bunnyBody(g, k, elite, ear, D)));
      s.body = s.frames[0];
      s.pupil = bunnyPupil(k, elite);
      s.eyes = D?.blind === undefined ? BUNNY_EYE : BUNNY_EYE.filter((_, i) => i !== D.blind);
      s.top = 16 * k;
      break;
    case 'notice':
      s.body = spr(id('b'), half(15), (g) => noticeBody(g, k, elite, D));
      s.pupil = noticePupil(k, elite);
      s.top = 13.2 * k;
      break;
    case 'patron':
      s.pb = [];   // per light bucket, see patronParts
      s.top = 17 * k;
      break;
    case 'worm': // heads only (closed and open mouth, per light bucket); the rest of the chain is one tube
      s.hb = [];
      s.eyes = D?.blind === undefined ? [-1, 1] : [D.blind ? -1 : 1];
      s.pupil = wormPupil(k, elite);
      s.top = 11 * k;
      break;
    case 'golem':
      s.body = spr(id('b'), half(32), (g) => golemStack(g, k, elite, D));
      s.top = 27 * k;
      break;
    case 'eel':
      s.body = spr(id('b'), 30 * k, (g) => eelBody(g, k, elite));
      s.fin = spr(id('f'), 16 * k, (g) => eelFin(g, k));
      s.top = 16 * k;
      break;
    case 'boat':
      s.body = spr(id('b'), 20 * k, (g) => boatBody(g, k, elite));
      s.top = 16 * k;
      break;
    case 'coin':
      s.body = spr(id('b'), half(10), (g) => coinBody(g, k, D));
      s.face = spr(id('f'), 10 * k, (g) => coinFace(g, k, elite)); s.face.edge = false;
      s.top = 8 * k;
      break;
    default: return null;
  }
  if (D) { s.top = D.top * k; for (const c of s.frames || (s.body ? [s.body] : [])) boxed(c, D, k); }
  cacheSet(key, s);
  return s;
}

function bodyWithOutline(ctx, c, e, flash, warn) {
  if (e.elite) {
    const o = like(warn ? redOf(c) : goldOf(c), c, 3);
    ctx.globalAlpha = warn ? 0.95 : 0.9;
    put(ctx, o, warn ? 1 + Math.sin(e.t * 40) * (1.5 / o.half) : 1);
    ctx.globalAlpha = 1;
  }
  put(ctx, flash ? like(white(c), c) : c);
}

/**
 * v1.25.0 walk bob for the types with no motion of their own (patron, worm head): 2 frames at 8 Hz, 1.5 px up and a 5% squash.
 * `e._bs` is how fast the enemy actually moved over its last sim step; stunned, frozen, dead or reduced-motion enemies stay still. Drawing only: hitboxes never move.
 */
function bobOf(e, env) {
  if (!env.motion || e.dead || e.stun > 0 || e.frozenT > 0) return 0;
  if (e._bt !== e.t) { const dt = e.t - (e._bt ?? e.t); e._bs = dt > 0 ? Math.hypot(e.x - (e._bx ?? e.x), e.y - (e._by ?? e.y)) / dt : 0; e._bt = e.t; e._bx = e.x; e._by = e.y; }
  return e._bs > 12 && Math.floor(e.t * 8) % 2 ? 1 : 0;
}
const BOB_UP = 1.5, BOB_SQUASH = 0.05;

/** Bunny hop phase 0..1 (1 = top of the hop). It follows the real movement: the bunny's speed pulses with |sin(t * 7)| in main.js, so it is fastest at the top. */
const hopPhase = (e) => Math.abs(Math.sin(e.t * 7));
/** Ground-shadow scale for the shared shadow pass in main.js (the hop's shadow shrinks at the top of each hop; none when motion is off). */
export function shadowK(e, motion = true) {
  return e.type === 'bunny' && motion ? 1 - 0.3 * hopPhase(e) : 1;
}

/**
 * Patron charge-up ripple. Only while charging (the last 0.5 s before the shout; ch = 0..1), never otherwise.
 * One thin, faint ring (1 px, alpha <= 0.3, within R+10) pulsing outward, so it never reads as a SHHH ring (teal, 2 px+)
 * or the real shout ring (orange, thick, expanding across the room).
 */
export const rippleOf = (ch) => (ch > 0 ? { phase: ch * 2 % 1, alpha: 0.3 } : null);

// ---------------------------------------------------------------- the enemy dispatcher
export const depthOf = (e) => { if (e._d === undefined) { let d = 0, l = e.leader; while (l && d < 8) { d++; l = l.leader; } e._d = d; } return e._d; };
export const isHead = (e) => !e.leader || e.leader.dead;

/** Draw one enemy (not the boss). env = { player, playing }. Worm bodies are drawn by drawWorms(); here only their heads. */
export function drawEnemy(ctx, e, env) {
  const type = e.type;
  if (type === 'worm' && !isHead(e)) return;
  const flash = e.flash > 0;
  const warn = !!e.elite && e.shootT !== undefined && e.shootT < 0.4 && env.playing;
  const look = Math.atan2(env.player.y - e.y, env.player.x - e.x), lookX = Math.cos(look), lookY = Math.sin(look);
  const set = setFor(type, !!e.elite);
  if (!set) return;
  let lift = 0;
  ctx.save(); ctx.translate(e.x, e.y);
  if (e.vs > 1) ctx.scale(e.vs, e.vs);   // story rooms: 20% bigger (hitbox scaled in main.js)
  if (e.size) ctx.scale(e.size, e.size);   // Annotated copies: 60% size (hitbox scaled in main.js)
  if (e.stun > 0) ctx.rotate(Math.sin(e.t * 20) * 0.15);
  const bob = type === 'patron' || type === 'worm' ? bobOf(e, env) : 0;
  if (bob) { lift = -BOB_UP; ctx.translate(0, lift); ctx.scale(1 - BOB_SQUASH, 1 + BOB_SQUASH); }   // rotation inside the cases (patron look, worm heading) stays untouched
  switch (type) {
    case 'bunny': {   // real states: it hops (speed pulses with |sin(t*7)|). Landing = ears flop and a small squash; in the air = ears up.
      const ph = hopPhase(e), land = env.motion && ph < 0.22, air = env.motion && ph > 0.75;
      if (env.motion) { lift = -ph * 4; ctx.translate(0, lift); if (land) { ctx.translate(0, 7); ctx.scale(1.1, 0.9); ctx.translate(0, -7); } }
      const body = set.frames[land ? 2 : air ? 1 : 0];
      bodyWithOutline(ctx, body, e, flash, warn);
      if (!flash) for (const [x, y] of set.eyes) pupilAt(ctx, set.pupil, x * BUNNY_M * set.k, y * BUNNY_M * set.k, lookX, lookY, BUNNY_ER * BUNNY_M * set.k);
      break;
    }
    case 'notice': {   // contact only, so idle flutter and a lean into its drift; the eye follows you
      let rot = 0;
      if (env.motion) { rot = Math.sin(e.t * 6) * 0.35; ctx.rotate(rot); ctx.scale(Math.max(0.75, Math.abs(Math.cos(e.t * 4)) * 0.5 + 0.6), 1); }
      bodyWithOutline(ctx, set.body, e, flash, warn);
      if (!flash) { const c = Math.cos(rot), s2 = Math.sin(rot); pupilAt(ctx, set.pupil, NOTICE_EYE[0] * NOTICE_M * set.k, NOTICE_EYE[1] * NOTICE_M * set.k, lookX * c + lookY * s2, -lookX * s2 + lookY * c, NOTICE_ER * NOTICE_M * set.k); }
      break;
    }
    case 'patron': {   // real states: it paces, then a 0.5 s charge-up (atkT) before the shout ring. The head swell + open mouth start and end with that charge-up.
      const ch = e.atkT < 0.5 ? (0.5 - e.atkT) / 0.5 : 0; // 0..1 charge-up before the shout
      const pp = patronParts(set, lightBucket(look));
      ctx.rotate(look);
      if (e.elite) { ctx.globalAlpha = warn ? 0.95 : 0.9; put(ctx, like(warn ? redOf(pp.body) : goldOf(pp.body), pp.body, 3)); ctx.globalAlpha = 1; }
      ctx.save();
      if (env.motion) ctx.rotate(Math.sin(e.t * 8) * 0.1);
      put(ctx, flash ? like(white(pp.sh), pp.sh) : pp.sh);
      ctx.restore();
      ctx.save();
      if (ch > 0) { ctx.translate(0.2 * 17 * set.k, 0); const hs = 1 + 0.3 * ch; ctx.scale(hs, hs); ctx.translate(-0.2 * 17 * set.k, 0); }
      const head = ch > 0 ? pp.shout : pp.head;
      put(ctx, flash ? like(white(head), head) : head);
      ctx.restore();
      ctx.rotate(-look);
      const rip = rippleOf(ch);
      if (rip) {
        ctx.strokeStyle = COL.patron.rim; ctx.lineWidth = 1;
        ctx.globalAlpha = rip.alpha * (1 - rip.phase);
        ctx.beginPath(); ctx.arc(0, 0, 17 + 10 * rip.phase, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
      break;
    }
    case 'worm': {
      // face the way the head is moving (last frame's displacement), else toward the player
      const dx = e.x - (e._px ?? e.x), dy = e.y - (e._py ?? e.y);
      if (dx * dx + dy * dy > 0.04) e._ang = Math.atan2(dy, dx);
      e._px = e.x; e._py = e.y;
      const rot = (e._ang ?? look) + (env.motion ? Math.sin(e.t * 8) * 0.2 : 0);
      const open = Math.hypot(env.player.x - e.x, env.player.y - e.y) < 64 * (e.vs || 1);   // the mouth opens when you are close
      const head = wormHeadFor(set, lightBucket(rot), open);
      ctx.rotate(rot);
      bodyWithOutline(ctx, head, e, flash, warn);
      if (!flash) {
        const c = Math.cos(rot), s2 = Math.sin(rot), lx = lookX * c + lookY * s2, ly = -lookX * s2 + lookY * c, R = 11 * set.k;
        for (const sy of set.eyes) pupilAt(ctx, set.pupil, R * 0.3, sy * R * 0.42, lx, ly, WORM_ER(set.k));
      }
      break;
    }
    case 'golem': {   // contact only: a slow sway, a lean into its walk, and its stomp squash
      const st = Math.abs(Math.sin(e.t * 6));
      if (env.motion) {
        ctx.rotate(Math.sin(e.t * 1.5) * 0.04 + Math.cos(look) * 0.05);
        ctx.translate(0, 24); ctx.scale(1 + st * 0.03, 1 - st * 0.06); ctx.translate(0, -24);
      }
      bodyWithOutline(ctx, set.body, e, flash, warn);
      ctx.restore(); ctx.save(); ctx.translate(e.x, e.y); if (e.vs > 1) ctx.scale(e.vs, e.vs); // HP bar stays level
      if (e.hp < e.maxHp) { ctx.fillStyle = '#000'; ctx.fillRect(-18, 29, 36, 4); ctx.fillStyle = GOLD; ctx.fillRect(-18, 29, 36 * (e.hp / e.maxHp), 4); }
      break;
    }
    case 'eel': {   // phases come from src/water-enemies.js: under (a dark patch + faint ripple), rise (fin + bright rings = the tell), up (full body), dive
      const ph = e.ph || 'under', pt = ph === 'rise' ? 1 - e.phT / EEL_RISE : ph === 'dive' ? 1 - e.phT / EEL_DIVE : 0;
      const ring = (rad, a, col) => { ctx.strokeStyle = col; ctx.globalAlpha = a; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(0, 4, rad, rad * 0.45, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; };
      if (ph === 'under') {
        ctx.fillStyle = 'rgba(2,14,20,0.35)'; ctx.beginPath(); ctx.ellipse(0, 3, 15, 7, 0, 0, TAU); ctx.fill();
        ring(11 + 3 * Math.sin(e.t * 3), 0.16, 'rgb(190,240,245)');
      } else if (ph === 'rise') {
        ring(10 + 18 * pt, 0.75 * (1 - pt * 0.4), COL.eel.tell); ring(6 + 12 * pt, 0.55, 'rgb(255,255,255)');
        ctx.translate(0, 4 - 4 * pt); ctx.scale(0.4 + 0.6 * pt, 0.3 + 0.7 * pt); put(ctx, flash ? white(set.fin) : set.fin);
      } else {
        const sc = ph === 'dive' ? 1 - pt * 0.85 : 1;
        if (ph === 'up') ring(24 + 2 * Math.sin(e.t * 6), 0.4, COL.eel.tell);
        ctx.rotate(ph === 'dive' ? look : look + Math.sin(e.t * 9) * 0.06); ctx.scale(sc, sc); ctx.translate(0, ph === 'dive' ? 6 * pt : 0);
        bodyWithOutline(ctx, set.body, e, flash, warn);
      }
      break;
    }
    case 'boat': {
      const bob = Math.sin(e.t * 2.2) * 1.6, drop = e.dropFlash > 0 ? e.dropFlash / 0.35 : 0;
      ctx.fillStyle = 'rgba(190,240,245,0.22)'; ctx.beginPath(); ctx.ellipse(0, 9, 16, 5, 0, 0, TAU); ctx.fill();   // wake
      ctx.translate(0, bob); ctx.rotate(Math.sin(e.t * 1.7) * 0.12 + drop * 0.25); ctx.scale(1 + drop * 0.12, 1 - drop * 0.12);
      bodyWithOutline(ctx, set.body, e, flash, warn);
      break;
    }
    case 'coin': {
      const sx = 0.3 + Math.abs(Math.cos(e.t * 8)) * 0.7;
      ctx.scale(sx, 1);
      bodyWithOutline(ctx, set.body, e, flash, warn);
      if (sx > 0.6 && !flash) put(ctx, set.face);
      break;
    }
  }
  ctx.restore();
  if (e.elite && !(type === 'eel' && e.ph !== 'up')) { // crown stays upright, perched on the top of the own silhouette
    const c = crownSprite();
    ctx.drawImage(c, e.x - c.half, e.y + (lift - set.top - 7) * (e.vs || 1) * (e.size || 1) - c.half, c.half * 2, c.half * 2);
  }
  if (e.edition && !(type === 'eel')) drawBadge(ctx, e, (lift - set.top) * (e.vs || 1) * (e.size || 1));
}

// ---------------------------------------------------------------- Edition badges (v1.21.0, style A+C)
// A dark disc with a pink glyph floating above the head; Overdue's clock pie fills over its 6 s. Enemy hues only (pink/red). Cached like the other sprites.
// Glyph paths come from the owner-picked mock-up (12x12 view box, disc radius 5.4).
const BADGE = { disc: '#1b0b10', rim: '#ff6b81', glyph: '#ff8fa0', half: 6.5 };
const GLYPH = {
  annotated: 'M-3.6 0.8 q1.2 -2.8 2.4 0 t2.4 0 t2.4 0',
  duedate: 'M-1.6 -3.6 h3.2 v2.2 h-3.2z M-3.6 -0.6 h7.2 v2.6 h-7.2z',
  overdue: 'M-3.4 0 a3.4 3.4 0 1 0 6.8 0 a3.4 3.4 0 1 0 -6.8 0 M0 -2 v2 h1.8',
  // v1.22.0 (same mock-up). Hardback's two dots are drawn by hand (one per pip, so a lost pip shows hollow).
  bound: 'M-2.4 -1.5 h4.8 a1.5 1.5 0 0 1 0 3 h-4.8 a1.5 1.5 0 0 1 0 -3z',   // one chain link (a stadium), drawn tilted; no dots
  damp: 'M0 -3.6 C1.9 -1.1 2.6 0.4 2.6 1.1 A2.6 2.6 0 0 1 -2.6 1.1 C-2.6 0.4 -1.9 -1.1 0 -3.6Z',
};
const PIP_X = [-2, 2];   // Hardback pip centres (squares of 2.6)
export const PIE_STEPS = 12;
export const pieStep = (fill) => Math.max(0, Math.min(PIE_STEPS, Math.round(fill * PIE_STEPS)));
function badgeSprite(edition, step) {
  return spr(`badge:${edition}:${step}`, BADGE.half, (g) => {
    g.fillStyle = BADGE.disc; g.strokeStyle = BADGE.rim; g.lineWidth = 0.6;
    g.beginPath(); g.arc(0, 0, 5.4, 0, TAU); g.fill(); g.stroke();
    if (edition === 'overdue' && step > 0) {   // the clock face fills like a pie
      g.fillStyle = 'rgba(255,143,160,0.6)'; g.beginPath(); g.moveTo(0, 0);
      g.arc(0, 0, 3.4, -Math.PI / 2, -Math.PI / 2 + TAU * (step / PIE_STEPS)); g.closePath(); g.fill();
    }
    if (edition === 'hardback') {   // `step` = pips left (0..2): a lost pip is an empty ring
      g.strokeStyle = BADGE.glyph; g.fillStyle = BADGE.glyph; g.lineWidth = 0.9;
      const left = step % 3, xs = step >= 3 ? [0] : PIP_X;   // one pip on wings 11-15
      xs.forEach((x, i) => { g.beginPath(); g.rect(x - 1.3, -1.3, 2.6, 2.6); if (i < left) g.fill(); else g.stroke(); });   // two small squares (book corners)
      return;
    }
    if (edition === 'bound') g.rotate(-0.6);
    g.strokeStyle = BADGE.glyph; g.lineWidth = 0.9; g.stroke(new Path2D(GLYPH[edition]));
  });
}
/** Draw the badge above the head (`top` = y offset of the head's top, already scaled). Elites sit higher so it never touches the crown. */
function drawBadge(ctx, e, top) {
  const step = e.edition === 'overdue' ? pieStep(e.tripped ? 1 : Math.min(1, (e.edT || 0) / 6)) : e.edition === 'hardback' ? Math.max(0, Math.min(2, e.pips ?? 2)) + 3 * (2 - (e.pipMax ?? 2)) : 0;   // hardback: pips left + 3 if it only had 1 pip at spawn (step >= 3 = the one-square layout)
  const c = badgeSprite(e.edition, step);
  const k = 1.05 * (e.vs || 1);   // 5.5 px disc radius at 1x
  const y = e.y + top - (e.elite ? 19 : 8) * (e.vs || 1) * (e.size || 1) - 2;
  const flash = e.edition === 'overdue' && e.tripped && e.flash > 0;
  ctx.drawImage(flash ? white(c) : c, e.x - c.half * k, y - c.half * k, c.half * 2 * k, c.half * 2 * k);
}

/** Damp puddle decal: one cached dark-blue circle with a lighter rim (v1.22.0). Drawn scaled to the puddle's radius. */
export const PUDDLE_HALF = 16;
export function puddleSprite() {
  return spr('puddle', PUDDLE_HALF, (g) => {
    g.fillStyle = 'rgba(40,90,160,0.7)'; g.beginPath(); g.ellipse(0, 0, 14, 11, 0, 0, TAU); g.fill();
    g.strokeStyle = 'rgba(150,205,255,0.8)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, 0, 14, 11, 0, 0, TAU); g.stroke();
    g.strokeStyle = 'rgba(190,230,255,0.5)'; g.lineWidth = 0.9; g.beginPath(); g.ellipse(-3, -2, 5, 3, 0, 3.4, 5.6); g.stroke();   // a glint
  });
}

/**
 * Every worm is ONE tube per colour (an outline pass, a base pass, a shadow side and a highlight toward the lamps, joint bands) instead of a row of circles.
 * With motion on, each segment sways a little sideways in a wave that travels down the chain (drawing only). The last segment wears a bookmark. Call before the enemy loop.
 */
export function drawWorms(ctx, enemies, motion = true) {
  const outl = new Map(), body = new Map(), bands = [], tails = [];
  const pos = (e) => {   // drawn position: the real one plus a travelling sideways wave
    if (!motion) return e;
    const L = e.leader, d = depthOf(e), a = Math.atan2(L.y - e.y, L.x - e.x) + Math.PI / 2, w = Math.sin(e.t * 8 - d * 0.9) * 1.3 * (e.vs || 1);
    return { x: e.x + Math.cos(a) * w, y: e.y + Math.sin(a) * w };
  };
  const hasFollower = new Set();
  for (const e of enemies) if (e.type === 'worm' && e.leader && !e.leader.dead) hasFollower.add(e.leader);
  for (const e of enemies) {
    if (e.type !== 'worm' || isHead(e)) continue;
    const d = depthOf(e), flash = e.flash > 0, col = flash ? '#fff' : d & 1 ? COL.worm.seg2 : COL.worm.seg;
    e._p = pos(e); e._lp = e.leader.type === 'worm' && !isHead(e.leader) ? pos(e.leader) : e.leader;
    (outl.get(d) || outl.set(d, []).get(d)).push(e);
    const k = `${d}|${col}`;
    (body.get(k) || body.set(k, []).get(k)).push(e);
    bands.push(e);
    if (!hasFollower.has(e)) tails.push(e);
  }
  if (!outl.size) return;
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const pass = (list, style, width, ox = 0, oy = 0, alpha = 1) => {
    ctx.strokeStyle = style; ctx.lineWidth = width * (list[0].vs || 1); ctx.globalAlpha = alpha; ctx.beginPath();
    for (const e of list) { ctx.moveTo(e._p.x + ox, e._p.y + oy); ctx.lineTo(e._lp.x + ox, e._lp.y + oy); }
    ctx.stroke();
  };
  for (const [d, list] of outl) pass(list, INK, wormRad(d) * 2 + 3.4);
  const [lx, ly] = [Math.cos(LIGHT), Math.sin(LIGHT)];
  for (const [k, list] of body) {
    const [d, col] = k.split('|'), w = wormRad(+d) * 2, flash = col === '#fff';
    pass(list, col, w);
    if (!flash) {   // toon shading: a shadow on the far side, a highlight on the lamp side
      pass(list, dark(col), w * 0.5, -lx * w * 0.26, -ly * w * 0.26, 0.55);
      pass(list, light(col), w * 0.26, lx * w * 0.2, ly * w * 0.2, 0.6);
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = COL.worm.band; ctx.lineWidth = 1; ctx.lineCap = 'butt'; ctx.beginPath();
  for (const e of bands) {
    const L = e._lp, a = Math.atan2(L.y - e._p.y, L.x - e._p.x) + Math.PI / 2, r = wormRad(depthOf(e)) * 0.92 * (e.vs || 1);
    ctx.moveTo(e._p.x - Math.cos(a) * r, e._p.y - Math.sin(a) * r); ctx.lineTo(e._p.x + Math.cos(a) * r, e._p.y + Math.sin(a) * r);
  }
  ctx.stroke();
  const bm = bookmarkTail();   // the tail end is a curled bookmark, pointing away from the head
  for (const e of tails) {
    const a = Math.atan2(e._p.y - e._lp.y, e._p.x - e._lp.x), r = (wormRad(depthOf(e)) + 1) * (e.vs || 1);
    ctx.save(); ctx.translate(e._p.x + Math.cos(a) * r * 0.6, e._p.y + Math.sin(a) * r * 0.6); ctx.rotate(a); if (e.vs > 1) ctx.scale(e.vs, e.vs);
    if (e.flash > 0) ctx.drawImage(white(bm), -bm.half, -bm.half, bm.half * 2, bm.half * 2); else ctx.drawImage(bm, -bm.half, -bm.half, bm.half * 2, bm.half * 2);
    ctx.restore();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- The Harbourmaster (v1.17.0, wing 15 boss): a huge folded-paper flagship in the Paper Boat palette
/** Drawn at the boss's position (main.js already translated and scaled). About 2.5x the tome's width; in the top channel it hangs sails-down into the room. */
export function drawHarbourmaster(ctx, e, look, white) {
  const c = COL.boat, h = e.h, flip = h && h.lane === 0 && (h.mode === 'sail' || h.mode === 'swap' || h.mode === 'back');
  const P = (fill) => (white ? '#fff' : fill), bob = Math.sin(e.t * 2) * 1.5, k = 1;
  ctx.save(); ctx.lineJoin = 'round';
  if (h && h.mode === 'windup') ctx.translate((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3);
  ctx.translate(0, (flip ? 12 : -12) + bob);   // the hull sits on the middle of its channel
  if (flip) ctx.scale(1, -1);
  const path = (pts, fill, lw = 3.4) => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = OL; ctx.stroke(); } ctx.fillStyle = fill; ctx.fill(); };
  // hull
  path([[-104, -6], [104, -6], [78, 30], [-78, 30]], P(c.paper));
  path([[-98, 2], [98, 2], [90, 12], [-90, 12]], P(c.stripe), 0);
  // two sails (folded halves darker)
  for (const [mx, top, side] of [[-38, -78, 1], [38, -66, 1]]) {
    path([[mx, -6], [mx, top], [mx + 52 * side, -14]], P(c.paper));
    path([[mx, -6], [mx, top], [mx - 40 * side, -14]], P(c.fold), 1.6);
    ctx.strokeStyle = OL; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx, -6); ctx.lineTo(mx, top - 6); ctx.stroke();
  }
  // bow flag
  path([[0, -6], [0, -40], [22, -33], [0, -26]], P(c.stripe), 2);
  ctx.restore();
  // the angry eye on the hull (never flipped), looking at the player
  ctx.save(); ctx.translate(0, (flip ? 12 : -12) + bob);
  const ey = flip ? -12 : 12;
  ctx.fillStyle = OL; ctx.beginPath(); ctx.ellipse(0, ey, 17, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, ey, 15.5, 10.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = e.phase === 3 ? '#ff2d55' : '#e0344a'; ctx.beginPath(); ctx.arc(Math.cos(look) * 5, ey + Math.sin(look) * 3.5, 6.5, 0, TAU); ctx.fill();
  ctx.fillStyle = OL; ctx.beginPath(); ctx.arc(Math.cos(look) * 6, ey + Math.sin(look) * 4, 3, 0, TAU); ctx.fill();
  ctx.strokeStyle = OL; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-20, ey - 9); ctx.lineTo(16, ey - 16); ctx.stroke();   // angry brow
  // name plate
  ctx.font = 'bold 9px ui-monospace, Menlo, monospace';
  const label = 'THE HARBOURMASTER', pw = ctx.measureText(label).width + 14, py = flip ? 8 : -26;
  ctx.fillStyle = OL; ctx.beginPath(); ctx.roundRect(-pw / 2 - 1.5, py - 1.5, pw + 3, 17, 4); ctx.fill();
  ctx.fillStyle = '#8f1d2e'; ctx.beginPath(); ctx.roundRect(-pw / 2, py, pw, 14, 3); ctx.fill();
  ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, py + 7.5); ctx.textBaseline = 'alphabetic';
  ctx.restore();
}
