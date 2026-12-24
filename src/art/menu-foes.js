// Portraits of everything that can stop you (end of a shift) or that you have met (the Codex). A monster drawn from the side or the front poses with
// its own room art, at the size shown; the few seen from above get a front-facing one here. Contact sheet: node scripts/art/menus-preview.mjs
import { INK, light, tEll, tBox, tPoly, toon, fillEll, stroke, eyeWhite, inDetail, dropDetail } from '../toon.js';
import { COL, drawEnemy, drawWorms } from '../enemy-art.js';
import { drawHarbourmaster } from './harbourmaster.js';
import { drawEel, drawBoat, drawInkmaw } from './sunken.js';
import { drawTick, drawShark, drawCrab, drawCuckoo, drawGrandfather } from './clockwork.js';
import { drawTumblepage, drawRattlespine, drawDustJacket, drawVulture, drawGunslinger, drawFastestPen } from './western.js';
import { drawSnap, drawPuff, drawHog, drawMantis, drawPerennial } from './conservatory.js';
import { drawSqueaker, drawLongArm, drawWhisperer, drawQuietOne, drawMort } from './horror.js';
import { drawTypos, drawBlot, drawPen, drawDraft, drawGhostwriter } from './unwritten.js';
import { drawNightEditor } from './night-editor.js';
import { AUTHOR_KINDS, drawAuthor } from './authors.js';
import { propFor } from './author-props.js';

const SKIN = '#f1b98a', HAIR = COL.patron.hair || '#d9742e', COAT = '#5a2f52';
const face = (g, y, w, r) => { for (const s of [-1, 1]) { eyeWhite(g, s * w, y, r); fillEll(g, s * w + 1, y + 1, r * 0.42, r * 0.5, INK); stroke(g, [[s * (w + r), y - r * 1.5], [s * (w - r), y - r * 0.75]], INK, 4.5); } };
const OWN = {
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
  /** The Rogue Author: an open book with a temper. */
  author(g) {
    for (const s of [-1, 1]) tPoly(g, [[0, -34], [s * 50, -44], [s * 50, 34], [0, 44]], '#8f2433');
    for (const s of [-1, 1]) { tPoly(g, [[0, -28], [s * 43, -38], [s * 43, 25], [0, 36]], '#fff4d8', undefined, 3); for (const y of [20, 27]) stroke(g, [[s * 8, y], [s * 34, y - 6]], '#c9b48a', 2.6); }
    face(g, -12, 19, 10); toon(g, (q) => { q.moveTo(-15, 8); q.quadraticCurveTo(0, 2, 15, 8); q.lineTo(0, 17); q.closePath(); }, '#7a1d32', { cx: 0, cy: 9, rx: 12, ry: 5 }, undefined, 3);
  },
  /** Anything without a portrait: a late slip. */
  slip(g) {
    g.save(); g.rotate(-0.08); tPoly(g, [[-30, -44], [30, -44], [30, 40], [18, 33], [6, 42], [-6, 33], [-18, 42], [-30, 35]], '#fff4d8'); g.fillStyle = '#c9394a'; g.fillRect(-28, -42, 56, 13); face(g, -10, 12, 8); stroke(g, [[-10, 12], [10, 9]], INK, 4); g.restore();
  },
};
const DOWN = Math.PI / 2, foe = (more) => ({ x: 0, y: 0, vx: 0, vy: 0, r: 16, vs: 1, t: 1, k: 0.5, hp: 1, maxHp: 1, facing: 0, angle: 0, seed: 1, flash: 0, spawn: 0, state: 'idle', ...more });
const room = (type, more) => [drawEnemy, { type, a: 0, ...more }], art = (fn, more) => [fn, more];
const worms = (g) => { const w = []; for (let i = 0; i < 4; i++) w.push(foe({ type: 'worm', x: -i * 15, y: [0, 5, 1, -4][i], r: 12, leader: w[i - 1] })); for (const e of w) e.leader ||= null; drawWorms(g, w, false); drawEnemy(g, w[0], ENV); };
/** Who poses with its own room art, and how. */
const POSE = {
  bunny: room('bunny'), notice: room('notice'), golem: room('golem', { r: 26 }), worm: art(worms), eel: art(drawEel, { type: 'eel', ph: 'up', fired: true }), boat: art(drawBoat, { type: 'boat' }),
  squeaker: art(drawSqueaker, { r: 14, state: 'warn' }), longarm: art(drawLongArm, { state: 'grab', reach: 90, len: 90 }), whisperer: art(drawWhisperer, { state: 'shout' }),
  tumble: art(drawTumblepage, { r: 24 }), rattler: art(drawRattlespine, { state: 'warn' }), dust: art(drawDustJacket), vulture: art(drawVulture, { state: 'glide' }), slinger: art(drawGunslinger, { r: 18, facing: 0 }),
  snapdragon: art(drawSnap, { state: 'warn' }), puff: art(drawPuff), hog: art(drawHog, { state: 'walk' }), mantis: art(drawMantis),
  tick: art(drawTick, { state: 'walk' }), shark: art(drawShark, { state: 'stuck' }), crab: art(drawCrab, { state: 'ready', facing: DOWN }), cuckoo: art(drawCuckoo, { state: 'shout' }),
  typo: art(drawTypos, { state: 'loose' }), pen: art(drawPen), blot: art(drawBlot, { state: 'big' }), draft: art(drawDraft, { state: 'walk' }), quiet: art(drawQuietOne, { state: 'hunt', r: 30 }),
  harbourmaster: art((g, e) => drawHarbourmaster(g, e, 0, false), { r: 50, h: null }), inkmaw: art(drawInkmaw, { r: 50, state: 'up', phase: 1 }), grandfather: art(drawGrandfather, { r: 60, phase: 1, aim: 'left', targets: [] }), fastestpen: art(drawFastestPen, { r: 34 }),
  perennial: art(drawPerennial, { r: 50, life: 1, phase: 1 }), mort: art(drawMort, { r: 44 }), ghostwriter: art(drawGhostwriter, { r: 50, phase: 1 }), editor: art(drawNightEditor, { pose: 'awake', phase: 1, look: 0.6, k: 1 }),
  ...Object.fromEntries(AUTHOR_KINDS.map((kind) => [kind, art((g, e) => drawAuthor(g, { ...e, au: { kind, move: 'idle', k: 0, t: 1, stun: 0, under: false, marks: [] } }, ENV), { r: 40, phase: 1 })])),
};
/** Bosses whose kind is not their portrait's name: The Fastest Pen shares 'pen' with the Red Pen. */
const BOSS = { pen: 'fastestpen' };
const ENV = { time: 1, motion: false, playing: false, player: { x: 60, y: 60 }, look: { x: 60, y: 60 } };
export const FOES = [...Object.keys(OWN), ...Object.keys(POSE)];
const shots = new Map();
/** One monster on a canvas cut to its outline, `px` pixels on its longer side. Drawn once and kept. */
function shot(id, px) {
  const key = `${id} ${px}`; if (shots.has(key)) return shots.get(key);
  const [who, wing] = id.split('#'), paint = (g) => { g.lineJoin = g.lineCap = 'round'; if (OWN[who]) OWN[who](g); else { const [fn, more] = POSE[who]; fn(g, foe({ ...more, prop: propFor(who, +wing) }), ENV); } };
  const c = document.createElement('canvas'), n = c.width = c.height = 640, g = c.getContext('2d', { willReadFrequently: true });
  g.translate(n / 2, n / 2); g.save(); paint(g); g.restore();
  const a = g.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = 0, y1 = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (a[(y * n + x) * 4 + 3] > 100) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const w = x1 - x0 + 3, h = y1 - y0 + 3, k = px / Math.max(w, h), out = document.createElement('canvas'); out.width = Math.ceil(w * k); out.height = Math.ceil(h * k);
  const q = out.getContext('2d'); q.scale(k, k); q.translate(n / 2 - x0 + 1, n / 2 - y0 + 1); inDetail(k, () => paint(q)); dropDetail();
  shots.set(key, out); return out;
}
/** Which portrait, as a name for drawFoe; a rogue author in his own chapter gets '#' and its wing, for his prop. `src` is the last heart's source (game.lastHit), `boss` the kind of the boss in the room ('' = none). */
export function foeFor(src, boss = '', wing = 0) {
  const id = likeness(src, boss); return propFor(id, wing) ? `${id}#${wing}` : id;
}
function likeness(src, boss) {
  const id = String(src || '').split(':').find((s) => OWN[s] || POSE[s]), b = BOSS[boss] || boss;
  if ((id === 'pen' && b === 'fastestpen') || (id === 'author' && POSE[b])) return b;   // the boss in the room is the closer likeness
  return id || (OWN[b] || POSE[b] ? b : src === 'duel' ? 'slinger' : 'slip');
}
/** A monster, as large as fits in w x h with a little air. `d` = device pixels per unit. */
export function drawFoe(g, id, w, h, d = 2) {
  const probe = shot(id, 64), k = Math.min(w * 0.88 / probe.width, h * 0.84 / probe.height), c = shot(id, Math.ceil(64 * k * d)), W = probe.width * k, H = probe.height * k;
  g.imageSmoothingQuality = 'high'; g.drawImage(c, (w - W) / 2, Math.max((h - H) / 2, OWN[id] && id === 'patron' ? h - H : 0), W, H);
}
