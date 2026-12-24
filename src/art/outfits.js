// The wardrobe's art (2.2): six outfits for the Book Courier and six covers for the books you throw. Drawing only; rules and prices: src/wardrobe.js.
//
//  outfitKey(id), coverKey(id)     what a sprite's cache key must carry, '' for the free ones: "|o:night", "|c:comic". Taking something off frees those sprites.
//  jacketOf(id)                    the jacket's colour
//  drawTrim(g, id)                 what is on the jacket seen from above (stripes, apron...), clipped to the body
//  drawHat(g, L, id, small)        the hat seen from above, around the cap's own middle. small = a plain cap in the outfit's colours, for under a perk's headwear
//  drawTome(g, id, L)              a book cover, 30 x 40 units around (0, 0): in the hand, in portraits, on the cards
//  flyingCover(id)                 the cached sprite of a thrown book, 14 x 10 px like the plain one, nose along +x
//  drawPerson(g, outfit, cover)    the courier from the front, 100 x 100 units around (0, 0)
import { TAU, INK, GOLD, spr, light, tEll, tBox, tPoly, toon, fillEll, stroke, cacheDrop } from '../toon.js';
import { worn, onWornChange } from '../wardrobe.js';
import { clearTurned } from './looks-turned.js';

const PAGE = '#f3ead2', STRAP = '#5a3818', SKIN = '#f1c27d', LEAF = '#6fbf5a', STAR = '#dfe6ee', SOFT = '#5b4335';
const OUT = {
  courier: { jacket: '#2bb3a3', hat: '#46d1be', brim: '#0d3d37' },
  night: { jacket: '#5a63b8', hat: '#7a82d6', brim: '#2a2d5e' },
  deckhand: { jacket: '#3a86a8', hat: '#2c3f63', brim: '#1a2540' },
  sheriff: { jacket: '#a3703e', hat: '#c28d54', brim: '#5a3818' },
  gardener: { jacket: '#5f9a4b', hat: '#e3cb8b', brim: '#4d7a3a' },
  professor: { jacket: '#7c5bb0', hat: '#3c3357', brim: '#2b2440' },
};
const COV = { plain: '#3f7fd6', comic: '#e06aa8', homework: '#58a86a', news: '#cfd2d6', atlas: '#c99a5b', starry: '#3a3f86' };
export const OUTFIT_COLORS = OUT, COVER_COLORS = COV;

export const outfitKey = (id = worn.outfit) => (id === 'courier' ? '' : `|o:${id}`);
export const coverKey = (id = worn.cover) => (id === 'plain' ? '' : `|c:${id}`);
onWornChange((was) => {
  if (was.outfit !== worn.outfit && was.outfit !== 'courier') cacheDrop(new RegExp(`\\|o:${was.outfit}(\\||$)`));
  if (was.cover !== worn.cover && was.cover !== 'plain') { cacheDrop(new RegExp(`\\|c:${was.cover}(\\||$)`)); clearTurned(); }
});
export const jacketOf = (id = worn.outfit) => OUT[id].jacket;
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const starShape = (g, x, y, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * 0.43 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };

// ---------------------------------------------------------------- seen from above, facing +x
/** The body is an ellipse of 9.5 x 13.5; the hat hides its middle, so what matters sits on the shoulders and the chest. */
export function drawTrim(g, id = worn.outfit) {
  if (id === 'courier') return;
  g.save(); g.beginPath(); g.ellipse(0, 0, 9.5, 13.5, 0, 0, TAU); g.clip();
  if (id === 'deckhand') for (const y of [-12.4, -8, -3.6, 0.8, 5.2, 9.6]) rect(g, -10, y, 20, 2.2, '#e8eef2');
  if (id === 'night') for (const [x, y] of [[-3, -10.4], [4, -8.6], [-5, 9.4], [3, 10.4], [7, 2]]) fillEll(g, x, y, 1.3, 1.3, PAGE);
  if (id === 'gardener') rect(g, 4, -6, 8, 12, '#e3cb8b');
  if (id === 'professor') { g.fillStyle = PAGE; g.beginPath(); g.moveTo(12, -6); g.lineTo(3, 0); g.lineTo(12, 6); g.fill(); for (const y of [-11, 9.8]) rect(g, -10, y, 20, 1.4, GOLD); }
  if (id === 'sheriff') for (const y of [-11.4, 10]) rect(g, -10, y, 20, 1.4, STRAP);
  g.restore();
}
/** Always around the cap's middle; nothing reaches past the shoulders by more than a pixel, so the hitbox reads the same. */
export function drawHat(g, L, id = worn.outfit, small = false) {
  const o = OUT[id];
  if (id === 'courier' || small) {
    tEll(g, 0, 0, 6.2, 6.2, o.hat, L);
    g.globalAlpha = 0.6; g.strokeStyle = o.brim; g.lineWidth = 0.8;
    for (const a of [-0.9, 0.9]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 6, Math.sin(a) * 6); g.stroke(); }
    g.globalAlpha = 1;
    tEll(g, 9.2, 0, 4.4, 6.4, o.brim, L);
    g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.ellipse(9.2, 0, 3.3, 5.3, 0, -1.2, 1.2); g.stroke();
    fillEll(g, 0, 0, 1.6, 1.6, GOLD);
    return;
  }
  if (id === 'night') {
    tEll(g, 0.6, 0, 8.6, 8.6, PAGE, L); tEll(g, -1.4, 0, 7.4, 7.6, o.hat, L, 0, 2.4);
    for (const [x, y] of [[-3, -4], [2, 3.4], [-5, 2.6]]) fillEll(g, x, y, 1.1, 1.1, '#e9e2ff');
    tEll(g, -11, 5.6, 3.4, 3.4, PAGE, L);
  } else if (id === 'deckhand') {
    tPoly(g, [[11.5, 0], [-7.5, -12], [-5, 0], [-7.5, 12]], o.hat, L);
    fillEll(g, 2.6, 0, 1.9, 1.9, PAGE); stroke(g, [[-2.4, -2.4], [0.2, 2.4]], PAGE, 1.1); stroke(g, [[-2.4, 2.4], [0.2, -2.4]], PAGE, 1.1);
  } else if (id === 'sheriff' || id === 'gardener') {
    tEll(g, -0.5, 0, 12.5, 12.5, o.hat, L); fillEll(g, -1.5, 0, 7.4, 7.4, o.brim); tEll(g, -1.5, 0, 6, 6, light(o.hat, 0.12), L, 0, 2);
    if (id === 'sheriff') stroke(g, [[-5, 0], [2.4, 0]], o.brim, 1.6);
    else { tEll(g, -6, -7, 4.2, 2.5, LEAF, L, -0.6, 3); tEll(g, -9, -2.6, 3.4, 2.1, LEAF, L, 1.2, 3); }
  } else {
    tPoly(g, [[0.5, -11], [11.5, 0], [0.5, 11], [-10.5, 0]], o.hat, L);
    stroke(g, [[0.5, 0], [-4, 6.4]], GOLD, 1.7); fillEll(g, 0.5, 0, 1.6, 1.6, GOLD); fillEll(g, -4.6, 7.4, 1.7, 2.1, GOLD, 0.5);
  }
}

// ---------------------------------------------------------------- covers
const DECO = {
  plain(g) { rect(g, -15, -5, 25, 3.5, '#d4a72c'); },
  comic(g) {
    g.fillStyle = '#ffffff'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 5.5 : 10; g.lineTo(-3 + Math.cos(a) * r, -3 + Math.sin(a) * r); } g.closePath(); g.fill();
    g.fillStyle = '#7c3f9a'; g.beginPath(); g.moveTo(-5, -9); g.lineTo(-1, -9); g.lineTo(-2.1, -1); g.lineTo(-3.9, -1); g.fill(); fillEll(g, -3, 1.6, 1.5, 1.5, '#7c3f9a');
  },
  homework(g) { for (let y = -15; y < 18; y += 6) fillEll(g, -12, y, 2, 2, INK); rect(g, -6, -12, 13, 8, PAGE); stroke(g, [[-4, -8], [5, -8]], SOFT, 1.4); },
  news(g) { rect(g, -11, -15, 18, 5, '#2e3138'); for (let y = -6; y < 16; y += 4) stroke(g, [[-10, y], [6, y]], '#6d727b', 1.4); rect(g, -3, -6, 9, 9, '#8a909a'); },
  atlas(g) {
    g.strokeStyle = '#6b4420'; g.lineWidth = 1.8; g.setLineDash([3, 2.5]); g.beginPath(); g.moveTo(-10, 12); g.quadraticCurveTo(-12, -2, -2, 0); g.quadraticCurveTo(5, 2, 3, -10); g.stroke(); g.setLineDash([]);
    stroke(g, [[0, -14], [6, -8]], '#2c5f6b', 2.4); stroke(g, [[6, -14], [0, -8]], '#2c5f6b', 2.4);
  },
  starry(g) {
    for (const [x, y, r] of [[-8, -12, 1.6], [4, -15, 1.2], [2, -2, 1.4], [-9, 2, 1.1], [-3, 13, 1.6], [6, 9, 1.1]]) fillEll(g, x, y, r, r, '#ffffff');
    fillEll(g, -2, -7, 5.4, 5.4, PAGE); fillEll(g, 0.5, -8.5, 4.6, 4.6, COV.starry);
  },
};
export function drawTome(g, id = worn.cover, L) { tBox(g, -15, -20, 30, 40, 4, COV[id], L); rect(g, 10, -17, 3.4, 34, PAGE); DECO[id](g); }
/** The same book small, in a hand: w wide, its middle at (x, y). */
export function drawTomeAt(g, x, y, w, L, id = worn.cover) { g.save(); g.translate(x, y); g.scale(w / 30, w / 30); drawTome(g, id, L); g.restore(); }

/** In flight a book is some 9 px long on a phone, so each cover keeps one bold mark. The pale edge says "yours" for every cover, as the plain book's pages do. */
const FLY = {   // the comic's burst is yellow here: enemy pages are red with a white middle
  comic(g) { g.fillStyle = '#ffe45c'; g.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, r = i % 2 ? 2 : 4; g.lineTo(1 + Math.cos(a) * r * 1.15, Math.sin(a) * r); } g.closePath(); g.fill(); },
  homework(g) { rect(g, 0, -2.4, 4.4, 4.8, PAGE); for (const y of [-3.2, 0, 3.2]) fillEll(g, -4.8, y, 0.9, 0.9, INK); },
  news(g) { rect(g, -5.4, -3.8, 2.6, 7.6, '#2e3138'); for (const x of [-0.8, 1.8, 4.4]) rect(g, x, -3.4, 1.1, 6.8, '#6d727b'); },
  atlas(g) { stroke(g, [[0.2, -2.4], [4.6, 2.4]], '#2c5f6b', 1.7); stroke(g, [[0.2, 2.4], [4.6, -2.4]], '#2c5f6b', 1.7); for (const x of [-5, -2.6]) rect(g, x, -0.6, 1.4, 1.4, '#6b4420'); },
  starry(g) { fillEll(g, 1.4, 0, 3.2, 3.2, PAGE); fillEll(g, 2.9, -1, 2.6, 2.6, COV.starry); for (const [x, y] of [[-4.4, -2.4], [-3.4, 2.6]]) fillEll(g, x, y, 0.9, 0.9, '#ffffff'); },
};
export const flyingCover = (id = worn.cover) => spr(`cover|c:${id}`, 9.5, (g) => {
  g.fillStyle = 'rgba(20,10,8,0.7)'; g.beginPath(); g.roundRect(-8.8, -6.8, 17.6, 13.6, 2.8); g.fill();   // for the pale paper floors of book 7
  g.fillStyle = PAGE; g.beginPath(); g.roundRect(-8, -6, 16, 12, 2.2); g.fill();
  g.fillStyle = COV[id]; g.beginPath(); g.roundRect(-6.8, -4.8, 13.6, 9.6, 1.4); g.fill();
  FLY[id](g);
});

// ---------------------------------------------------------------- from the front
const HAT = {
  courier(g, o) { toon(g, (q) => { q.moveTo(-21, -11); q.quadraticCurveTo(-20, -36, 0, -36); q.quadraticCurveTo(20, -36, 21, -11); q.closePath(); }, o.hat, { cx: 0, cy: -22, rx: 21, ry: 13 }); tEll(g, 2, -12, 23, 4.6, o.brim); fillEll(g, 0, -25, 3.6, 3.6, GOLD); },
  night(g, o) {
    toon(g, (q) => { q.moveTo(-20, -12); q.quadraticCurveTo(-18, -40, 8, -42); q.quadraticCurveTo(32, -42, 35, -18); q.quadraticCurveTo(26, -32, 18, -27); q.quadraticCurveTo(21, -20, 20, -12); q.closePath(); }, o.hat, { cx: 4, cy: -26, rx: 24, ry: 15 });
    for (const [x, y] of [[-6, -24], [7, -33], [12, -20]]) fillEll(g, x, y, 2.2, 2.2, '#e9e2ff'); tEll(g, 35, -15, 5.5, 5.5, PAGE); tBox(g, -22, -16, 44, 8, 4, PAGE);
  },
  deckhand(g, o) {
    toon(g, (q) => { q.moveTo(-32, -13); q.quadraticCurveTo(-27, -29, -13, -29); q.quadraticCurveTo(0, -50, 13, -29); q.quadraticCurveTo(27, -29, 32, -13); q.quadraticCurveTo(0, -23, -32, -13); q.closePath(); }, o.hat, { cx: 0, cy: -26, rx: 30, ry: 14 });
    fillEll(g, 0, -30, 4, 4, PAGE); stroke(g, [[-5, -24], [5, -20]], PAGE, 2); stroke(g, [[5, -24], [-5, -20]], PAGE, 2);
  },
  sheriff(g, o) { tEll(g, 0, -15, 35, 7.5, o.hat); toon(g, (q) => { q.moveTo(-18, -16); q.quadraticCurveTo(-18, -42, -7, -40); q.quadraticCurveTo(0, -34, 7, -40); q.quadraticCurveTo(18, -42, 18, -16); q.closePath(); }, o.hat, { cx: 0, cy: -28, rx: 18, ry: 13 }); rect(g, -17, -21, 34, 5, o.brim); },
  gardener(g, o) { tEll(g, 0, -15, 34, 8, o.hat); toon(g, (q) => { q.moveTo(-18, -16); q.quadraticCurveTo(-18, -38, 0, -38); q.quadraticCurveTo(18, -38, 18, -16); q.closePath(); }, o.hat, { cx: 0, cy: -27, rx: 18, ry: 12 }); rect(g, -17, -21, 34, 5, o.brim); tEll(g, 16, -31, 8, 4.5, LEAF, undefined, -0.7); tEll(g, 22, -24, 7, 4, LEAF, undefined, 0.3); },
  professor(g, o) { tBox(g, -17, -25, 34, 14, 4, o.brim); tPoly(g, [[0, -44], [34, -31], [0, -19], [-34, -31]], o.hat); stroke(g, [[0, -32], [25, -29], [26, -13]], GOLD, 2.6); fillEll(g, 26, -12, 3.4, 4.6, GOLD); },
};
const TORSO = (q) => { q.moveTo(-26, 46); q.quadraticCurveTo(-27, 14, 0, 13); q.quadraticCurveTo(27, 14, 26, 46); q.closePath(); };
export function drawPerson(g, outfit = worn.outfit, cover = worn.cover) {
  const o = OUT[outfit];
  tBox(g, -37, 12, 20, 26, 5, '#8a5a2b'); toon(g, TORSO, o.jacket, { cx: 0, cy: 30, rx: 26, ry: 17 });
  if (outfit === 'deckhand' || outfit === 'gardener') {
    g.save(); g.beginPath(); g.moveTo(-24, 45); g.quadraticCurveTo(-25, 16, 0, 15); g.quadraticCurveTo(25, 16, 24, 45); g.closePath(); g.clip();
    if (outfit === 'deckhand') for (const y of [21, 30, 39]) rect(g, -30, y, 60, 4, '#e8eef2'); else rect(g, -13, 24, 26, 24, '#e3cb8b');
    g.restore();
  }
  if (outfit === 'night') for (const y of [24, 33, 42]) fillEll(g, 4, y, 2.4, 2.4, PAGE);
  if (outfit === 'professor') tPoly(g, [[-9, 14], [0, 27], [9, 14]], PAGE, undefined, 3);
  stroke(g, [[17, 17], [-24, 38]], INK, 7); stroke(g, [[17, 17], [-24, 38]], STRAP, 4.4);
  if (outfit === 'sheriff') { starShape(g, 13, 30, 7); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.fillStyle = STAR; g.fill(); }
  tEll(g, 0, -4, 20, 20, SKIN);
  for (const s of [-1, 1]) { fillEll(g, s * 8, -3, 7, 7.56, INK); fillEll(g, s * 8, -3, 5.6, 6.16, '#ffffff'); fillEll(g, s * 8 + 0.8, -2.5, 2.912, 3.248, INK); fillEll(g, s * 8 - 1.4, -5.24, 1.344, 1.344, '#ffffff'); }
  g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.arc(0, 6, 5, 0.3, 2.8); g.stroke();
  HAT[outfit](g, o);
  g.save(); g.translate(29, 30); g.rotate(-0.15);
  if (cover === 'plain') { tBox(g, -9, -13, 18, 24, 2.5, COV.plain); rect(g, -9, -3, 18, 2.4, '#d4a72c'); } else drawTomeAt(g, 0, -1, 18.6, undefined, cover);
  g.restore(); tEll(g, 22, 36, 5.4, 5.4, SKIN);
}
