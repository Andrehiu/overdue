// The small slow loop on a perk card that changes the look: the new book at level 1, its hit at level 2, the librarian in costume at
// level 3. It fills the card's picture window (.pic, sized by src/menus.css, at least 44 px high). Runs only while the perk screen is open. A picture only.
import { game, settings } from './state.js';
import { drawLookBook, drawLookHit, drawLookHitTop, drawLookCourierUnder, drawLookCourierOver, drawLookFloor } from './art/looks.js';
import { drawLibrarian, drawLibrarianOver, costumeFit } from './art/librarians-2.js';
import { drawCourier } from './courier-art.js';
import { perkHeadwear } from './art/looks-rules.js';
import { makeCourier, poseOf } from './courier-motion.js';
import { newLibrarian } from './librarians.js';
import { fitLibrarian } from './fit/librarians.js';
import { cardLook } from './look-moments.js';
import { inDetail, dropDetail } from './toon.js';
import { unturned } from './art/looks-turned.js';

const LOOP = 2000, H = 46;   // the art is drawn on a box H units tall, whatever size it is shown at
// The pictures that reach above or below the window: build + level: [scale, shift down in art units]. Measured over a whole loop (every librarian at level 3).
const FIT = { ink2: [0.71, -2], ink3: [0.95, -5], zap2: [0.72, 0], crit2: [0.56, -10], crit3: [0.9, 0], bookmark2: [0.95, -5], spinebreaker2: [0.58, -1], plottwist2: [0.72, 0],
  dewey1: [0.7, 0], dewey2: [0.83, 0], trilogy2: [0.57, 1], trilogy3: [0.59, 0], audiobook2: [0.61, 1], audiobook3: [0.7, -4], popup1: [0.84, 0], popup2: [0.73, -7], librarycat2: [0.56, 3], lastchapter2: [0.55, 1] };
// Combos always show their book and hit (cardLook), measured the same way.
Object.assign(FIT, { cyoa2: [0.59, 4], unreliable2: [0.59, 0], collapsing2: [0.66, 0], annotated2: [0.55, 0], crossfire2: [0.69, 0], conductive2: [0.6, 0], inkbombs2: [0.6, 2], feedback2: [0.52, 0], inkypaws2: [0.5, 1], irony2: [0.56, 0] });
const still = makeCourier();   // never moves
const at = { x: 0, y: 0 }, f = {};
const s = { crowd: 0, seed: 1, age: undefined, all: true, side: 0, who: 'courier', streak: 0, lost: 0, heartsK: 0 };
export const cardCost = { ms: 0, max: 0, frames: 0, cards: 0 };   // ?debug=1: what a frame of the loops costs
let running = false;

export function startCardLoops() {
  if (running) return;
  running = true;
  requestAnimationFrame(tick);
}
function tick(now) {
  if (game.state !== 'upgrade') { running = false; dropDetail(); return; }
  requestAnimationFrame(tick);
  const t0 = performance.now();
  let n = 0;
  for (const card of document.querySelectorAll('#cards .card[data-perk]')) {
    const look = card.querySelector('.pic') && cardLook(card.dataset.perk, game.owned);
    if (!look) continue;
    const c = place(card);
    n++;
    if (!settings.motion && c.dataset.still) continue;
    drawLoop(c.getContext('2d'), c.height / H, c.width / (c.height / H), look, settings.motion ? (now % LOOP) / LOOP : 0.6, settings.motion);
    c.dataset.still = settings.motion ? '' : '1';
  }
  const ms = performance.now() - t0;
  cardCost.cards = n; cardCost.frames++; cardCost.ms += ms; cardCost.max = Math.max(cardCost.max, ms);
}

/** The canvas in the card's picture window, as sharp as the screen. */
function place(card) {
  let c = card.querySelector('canvas');
  if (!c) {
    c = document.createElement('canvas');
    c.className = 'look-loop'; c.setAttribute('aria-hidden', 'true');
    card.querySelector('.pic').replaceChildren(c);
  }
  const w = c.offsetWidth, h = c.offsetHeight, key = `${w} ${h}`;
  if (c.dataset.at !== key) {
    const k = Math.min(3, window.devicePixelRatio || 1);
    c.dataset.at = key; delete c.dataset.still;
    c.width = w * k; c.height = h * k;
  }
  return c;
}

/** One still of the loop at k (0..1). The parts are drawn at the size shown, never enlarged from the room's small copies. */
export function drawLoop(ctx, px, W, look, k, motion) { inDetail(px, () => unturned(() => loopArt(ctx, px, W, look, k, motion))); }
function loopArt(ctx, px, W, { build, level }, k, motion) {
  const t = (k * LOOP) / 1000;
  ctx.setTransform(px, 0, 0, px, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2);
  const [z, dy] = FIT[build + level] || [1, 0];
  ctx.scale(z, z); ctx.translate(0, dy);
  s.who = game.who; s.age = k;
  if (level === 1) drawLookBook(ctx, build, 1, motion ? (k - 0.5) * (W - 36) : 0, 0, 0, t, motion, 1.3, s);
  else if (level === 2) {
    if (k < 0.4) drawLookBook(ctx, build, 2, -W / 2 + 14 + (W / 2 - 4) * (k / 0.4), 0, 0, t, motion, 1.1, s);
    else { const h = (k - 0.4) / 0.6; drawLookHit(ctx, build, 2, 10, 0, 0, h * 0.95, 11, motion, s); drawLookHitTop(ctx, build, 2, 10, 0, 0, h * 0.95, 11, motion, s); }
  } else librarian(ctx, build, t, motion);
}

function librarian(ctx, build, t, motion) {
  const who = game.who, pose = poseOf(still, 0, motion), gs = 0.8;
  let p = at, cg = gs;
  if (who !== 'courier') { const fit = costumeFit(who, build, at, pose, gs); p = fit.p; cg = fit.gs; }
  const px = p.x, py = p.y;   // costumeFit() answers with one shared object
  drawLookFloor(ctx, build, 3, { x: px, y: py }, pose, cg, t, motion, s);
  drawLookCourierUnder(ctx, build, 3, { x: px, y: py }, pose, cg, t, motion, s);
  if (who === 'courier') drawCourier(ctx, at, pose, 0, false, gs, perkHeadwear(build, 3));
  else { fitLibrarian(newLibrarian(who, 1), f, motion); drawLibrarian(ctx, who, at, pose, 0, false, gs, f); }
  drawLookCourierOver(ctx, build, 3, { x: px, y: py }, pose, cg, t, motion, s);
  if (who !== 'courier') drawLibrarianOver(ctx, who, build, at, pose, gs, f);
}
