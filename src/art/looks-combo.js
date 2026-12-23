// Two perks on one book. Combos ("Collected Works") are looks of their own; two strong perks without a combo card give the lead's book one accent of the second.
// Same calls and rules as src/art/looks.js, which passes these on, so the game only imports looks.js. What each looks like: looks-combo-art.js. Who leads: looks-rules.js.
//
// EXTRA STATE, in the last argument `s` of looks.js:
//   second  the second perk's build (secondLook(owned)), or null. Books and level 3 costume.
//   half    combo 'unreliable': 0 | 1 = this book is one half of a split one. drawLookBook.
//   all     drawLookHit / Top for a combo: false = an ordinary hit (smaller); anything else = the combo's own effect happened (a pop, a zap, a crit...).
//
// A combo shows its hit from level 1. A book is 1 drawImage here too, accent included. Measured: node scripts/art/looks-combo-preview.mjs --cost.
import { TAU, spr, white, outlineOf } from '../toon.js';
import { MARK } from './looks-base.js';
import { copySprite } from './looks-boxes.js';
import { drawTurned } from './looks-turned.js';
import { LOOKS2 } from './looks-2-builds.js';
import { lookFade } from './looks-2.js';
import { COMBOS, ACCENTS, ENDS, PROPS } from './looks-combo-art.js';
import { COMBO_PARTS } from './looks-rules.js';

const NONE = {}, MARK_HALF = 20, PROP_HALF = 26;
const stepOf = (t, x, n, motion) => (motion ? Math.floor(Math.max(0, t + x * 0.003) * 12) % n : 0);
function stamp(ctx, c, x, y, rot, sx = 1, sy = sx, alpha = 1, band = c.half) {
  ctx.save(); ctx.globalAlpha *= Math.max(0, Math.min(1, alpha)); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx, sy);
  copySprite(ctx, c, band);
  ctx.restore();
}
const blitBook = (ctx, c, back, band, x, y, rot, scale) => {
  const bx = x - Math.cos(rot) * back * scale, by = y - Math.sin(rot) * back * scale;
  if (!drawTurned(ctx, c, bx, by, rot, scale, band)) stamp(ctx, c, bx, by, rot, scale, scale, 1, band);
};

// ---------------------------------------------------------------- books
const comboBook = (b, level, f) => { const k = COMBOS[b].book; return spr(`lc|${b}|book|${level}|${f}`, k.half, (g) => { g.translate(k.back, 0); k.draw(g, level, f); }); };
export function bookC(ctx, b, level, x, y, angle, t = 0, motion = true, scale = 1, s = NONE) {
  const k = COMBOS[b].book, half = k.halves && (s.half === 0 || s.half === 1);
  const f = half ? 3 + s.half : stepOf(t, x, k.halves ? 3 : k.frames, motion);
  blitBook(ctx, comboBook(b, level, f), k.back, k.band, x, y, k.spin ? (motion ? t * k.spin : 0.6) : angle, scale);
}

/** The lead's own book with the second perk's accent on its nose or tail, in one sprite just long enough for both. `k` = the lead's book entry. */
const fits = new Map();
export function fitOf(b, level, second, k) {
  const key = `${b}|${level}|${second}`; let q = fits.get(key);
  if (!q) {
    const [nose, tail] = ENDS[b], [front, , reach] = ACCENTS[second], x1 = front ? Math.max(nose + reach, b === 'dewey' ? 24 : 0) : Math.min(k.half - k.back, nose + (b === 'dewey' ? 11 : 6)), x0 = front ? -k.half - k.back + (b === 'bookmark' ? 13 : 0) : tail(level) - reach;
    fits.set(key, (q = { back: -(x0 + x1) / 2, half: Math.ceil((x1 - x0) / 2), band: Math.max(k.band, 13), nose, tail: tail(level), front }));
  }
  return q;
}
const plusBook = (b, level, second, k, f) => {
  const q = fitOf(b, level, second, k);
  return spr(`lc|${b}+${second}|book|${level}|${f}`, q.half, (g) => {
    g.translate(q.back, 0);
    const accent = () => { g.save(); g.translate(q.front ? q.nose : q.tail, 0); ACCENTS[second][1](g, f & 1); g.restore(); };
    const over = q.front || b === 'bookmark' || b === 'librarycat';
    if (!over) accent();
    g.save(); if (k.spin) g.rotate(f * (Math.PI / plusFrames(k))); k.draw(g, b === 'bookmark' ? level - 1 : level, k.frame ? 2 : f % k.frames); g.restore();   // a record turns under its accent
    if (over) accent();
  });
};
const plusFrames = (k) => (k.spin ? 6 : k.frame ? 2 : Math.max(2, k.frames));
export function bookPlus(ctx, b, level, second, k, x, y, angle, t = 0, motion = true, scale = 1) {
  const q = fitOf(b, level, second, k); blitBook(ctx, plusBook(b, level, second, k, stepOf(t, x, plusFrames(k), motion)), q.back, q.band, x, y, angle, scale);
}

// ---------------------------------------------------------------- hits
const hitSprite = (b, name, v) => { const [half, draw] = COMBOS[b].hits[name]; return spr(`lc|${b}|hit|${name}|${v}`, half, (g) => draw(g, v)); };
/** The hit as a thin hollow line, for the pass above the dark: its outline with the inside cut away. */
const glintSprite = (b, name, v) => { const c = hitSprite(b, name, v); return spr(`lc|${b}|glint|${name}|${v}`, c.half + 3, (g) => { const o = outlineOf(c, GLINT[b], 1.5); g.drawImage(o, -o.half, -o.half, o.half * 2, o.half * 2); g.globalCompositeOperation = 'destination-out'; g.drawImage(c, -c.half, -c.half, c.half * 2, c.half * 2); }); };
/** Colours of the glints, drawn at GLINT_ALPHA: they add light above the dark, and a pile of hits must stay quieter than a warning. */
const GLINT_ALPHA = 0.6, GLINT = { cyoa: '#35cf8d', unreliable: '#86a8ff', collapsing: '#35cf8d', annotated: '#cfe0ff', crossfire: '#4f7dff', conductive: '#c8ff4d', inkbombs: '#8f62ff', feedback: '#c8ff4d', inkypaws: '#8f62ff', irony: '#a9dcff' };
const q = {};   // the one hit being placed, reused
function hitAt(ctx, top, b, level, x, y, angle, k, r, motion, s) {
  q.x = x; q.y = y; q.angle = angle; q.k = k; q.motion = motion; q.level = level; q.full = s.all !== false; q.size = Math.min(1.5, r / 14) * [0.8, 0.8, 0.92, 1.15][level]; q.seed = Math.abs(Math.round(s.seed || 0));
  q.grow = motion ? Math.min(1, 0.45 + k * 3.4) : 1; q.fade = (k < 0.6 ? 1 : (1 - k) / 0.4) * lookFade(s);
  COMBOS[b].place((name, v, px, py, rot, sx, sy, alpha) => {
    const { band, dim } = COMBOS[b].hits[name][2] || NONE; if (top && dim) return;
    stamp(ctx, top ? glintSprite(b, name, v) : hitSprite(b, name, v), px, py, rot, sx, sy, top ? alpha * GLINT_ALPHA : alpha, band);
  }, q);
}
export const lookLifeC = (b) => COMBOS[b].life;
export function hitC(ctx, b, level, x, y, angle, k, r = 14, motion = true, s = NONE) { if (level > 0 && k < 1) hitAt(ctx, false, b, level, x, y, angle, k, r, motion, s); }
export function hitTopC(ctx, b, level, x, y, angle, k, r = 14, motion = true, s = NONE) {
  if (level < 1 || k >= 1) return;
  const was = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; hitAt(ctx, true, b, level, x, y, angle, k, r, motion, s); ctx.globalCompositeOperation = was;
}
/** The stain: the first perk's mark with the second's, smaller, beside it. */
const markDraw = (b) => MARK[b] || LOOKS2[b].mark;
const markSprite = (b, v) => spr(`lc|${b}|mark|${v}`, MARK_HALF, (g) => { const [a, c] = COMBO_PARTS[b]; for (const [p, x, y, z] of [[a, -4, -2, 0.78], [c, 6, 4, 0.6]]) { g.save(); g.translate(x, y); g.scale(z, z); markDraw(p)(g, v); g.restore(); } });
export function markC(ctx, b, level, x, y, k, seed = 0, s = NONE) {
  if (level < 1 || k >= 1) return; const z = level > 2 ? 1.45 : 1.1;
  stamp(ctx, markSprite(b, seed & 1), x, y, 0, z * (seed & 2 ? -1 : 1), z, 0.75 * Math.min(1, (1 - k) * 2) * lookFade(s));
}

// ---------------------------------------------------------------- the librarian (level 3): the second perk's prop, on the back under the librarian, so hands, face and heart stay clear
const propSprite = (b) => spr(`lc|prop|${b}`, PROP_HALF, (g) => PROPS[b](g));
export function drawProp(ctx, b, p, pose, gs = 1, t = 0, motion = true) {
  const c = propSprite(b);
  ctx.save();
  ctx.translate(p.x + pose.recoilX + pose.leanX, p.y + pose.recoilY + pose.leanY - pose.hopLift); ctx.scale(gs, gs);   // the same moves as drawCourier()
  ctx.rotate(pose.vA); ctx.scale(pose.along, 1 / pose.along); ctx.rotate(pose.rot - pose.vA);
  stamp(ctx, pose.flash ? white(c) : c, -24 + pose.satX * 0.5, pose.satY * 0.5, motion ? Math.sin(t * 5) * 0.08 : 0);
  ctx.restore();
}

// ---------------------------------------------------------------- the unlock moment
export function unlockC(ctx, b, x, y, k, motion = true) {
  if (k >= 1) return;
  const e = motion ? 1 - (1 - k) ** 3 : 0.8, a = k < 0.6 ? 1 : (1 - k) / 0.4;
  ctx.save(); ctx.globalAlpha *= 0.85;
  hitAt(ctx, false, b, 3, x, y, 0, motion ? 0.25 + k * 0.5 : 0.4, 20 + 14 * e, motion, NONE);
  ctx.restore();
  for (let i = 0; i < 8; i++) { const d = (i / 8) * TAU + 0.2, r = 40 + 92 * e; stamp(ctx, propSprite(COMBO_PARTS[b][i & 1]), x + Math.cos(d) * r, y + Math.sin(d) * r * 0.85, d + Math.PI, 1, undefined, a); }
}

/** Build every sprite these need (the parents' own parts are warmed by looks.js). */
export function warmC(b, level) {
  const k = COMBOS[b];
  for (let f = 0; f < k.book.frames; f++) comboBook(b, level, f);
  for (const [name, [, , { n = 1, dim } = NONE]] of Object.entries(k.hits)) for (let v = 0; v < n; v++) (dim ? hitSprite : glintSprite)(b, name, v);   // a glint makes its hit too
  markSprite(b, 0); markSprite(b, 1);
  if (level > 2) for (const p of COMBO_PARTS[b]) propSprite(p);
}
export function warmPlus(b, level, second, k) { for (let f = 0; f < plusFrames(k); f++) plusBook(b, level, second, k, f); if (level > 2) propSprite(second); }
