// The small slow loop on a perk card that changes the look: the new book at level 1, its hit at level 2, the librarian in costume at
// level 3. A window in the card's free space above the level dots; on a taller screen the row grows a little to make that space. Runs only while the perk screen is open. A picture only.
import { game, settings } from './state.js';
import { drawLookBook, drawLookHit, drawLookHitTop, drawLookCourierUnder, drawLookCourierOver, drawLookFloor } from './art/looks.js';
import { drawLibrarian, drawLibrarianOver, costumeFit } from './art/librarians-2.js';
import { drawCourier } from './courier-art.js';
import { makeCourier, poseOf } from './courier-motion.js';
import { newLibrarian } from './librarians.js';
import { fitLibrarian } from './fit/librarians.js';
import { cardLook } from './look-moments.js';

const LOOP = 2000, H = 46;   // the art is drawn on a box H units tall, whatever size it is shown at
const TALL = 72, LEAST = 44, SMALL = 32, SMALL_W = 78;   // px: the wide window at most and at least; the fallback over the icon
const GROW = 34, ROOMY = 370;   // px: the most a row of cards may grow, on a screen at least this tall
// The pictures that reach above or below the window: build + level: [scale, shift down in art units]. Measured over a whole loop (every librarian at level 3).
const FIT = { ink2: [0.71, -2], ink3: [0.95, -5], zap2: [0.72, 0], crit2: [0.56, -10], crit3: [0.9, 0], bookmark2: [0.95, -5], spinebreaker2: [0.58, -1], plottwist2: [0.72, 0],
  dewey1: [0.7, 0], dewey2: [0.83, 0], trilogy2: [0.57, 1], trilogy3: [0.59, 0], audiobook2: [0.61, 1], audiobook3: [0.7, -4], popup1: [0.84, 0], popup2: [0.73, -7], librarycat2: [0.56, 3], lastchapter2: [0.55, 1] };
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
  if (game.state !== 'upgrade') { running = false; return; }
  requestAnimationFrame(tick);
  const t0 = performance.now();
  let n = 0;
  makeRoom();
  for (const card of document.querySelectorAll('#cards .card[data-perk]')) {
    const look = cardLook(card.dataset.perk, game.owned);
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

/** The free strip between the card's last line of text and its level dots. Nothing in the card moves: the window is laid over it. */
function gap(card) {
  const lvl = card.querySelector('.lvl');
  let top = 0;
  for (const el of card.children) if (el !== lvl && !el.matches('.key, .stamp, canvas') && el.offsetHeight) top = Math.max(top, el.offsetTop + el.offsetHeight);
  return { top: top + 2, room: lvl.offsetTop - top - 4 };
}
/** Grows the whole row by what the wide window lacks, so the cards stay level. Never so far that the screen has to scroll. */
function makeRoom() {
  const cards = [...document.querySelectorAll('#cards .card')], screen = document.querySelector('#upgrade');
  const key = `${innerWidth}x${innerHeight} ${cards.map((c) => c.dataset.perk).join()}`;
  if (!cards.length || cards[0].dataset.room === key) return;
  cards[0].dataset.room = key;
  const size = (h) => { for (const c of cards) { c.style.minHeight = h ? `${h}px` : ''; c.style.paddingBottom = h ? '.35em' : ''; } };   // a grown card also gives the loop the blank strip under its dots
  size(0);
  if (screen.clientHeight < ROOMY) return;
  const short = cards.filter((c) => c.dataset.perk && cardLook(c.dataset.perk, game.owned)).map((c) => LEAST - gap(c).room);
  const tall = Math.max(...cards.map((c) => c.offsetHeight));
  for (let by = Math.min(GROW, Math.max(0, ...short)); by > 0; by -= 2) {
    size(tall + by);
    if (screen.scrollHeight <= screen.clientHeight) return;
  }
  size(0);
}
/** The card's canvas, in its place for this frame: the wide window where there is room, else small over the icon. */
function place(card) {
  const icon = card.querySelector('.icon');
  let c = card.querySelector('canvas');
  if (!c) {
    c = document.createElement('canvas');
    c.className = 'look-loop'; c.setAttribute('aria-hidden', 'true');
    card.appendChild(c);
  }
  const g = gap(card), wide = g.room >= LEAST;
  let x, y, w, h;
  if (wide) {
    const css = getComputedStyle(card), left = parseFloat(css.paddingLeft), right = parseFloat(css.paddingRight);
    h = Math.floor(Math.min(TALL, g.room)); w = Math.floor(card.clientWidth - left - right);
    x = left; y = Math.floor(g.top + (g.room - h) / 2);
  } else {
    const name = card.querySelector('strong');
    h = Math.min(SMALL, name.offsetTop - 3); w = SMALL_W;   // over the icon, inside the card and clear of the name
    x = Math.max(2, Math.round(icon.offsetLeft + (icon.offsetWidth - w) / 2)); y = Math.max(2, icon.offsetTop + icon.offsetHeight + 2 - h);
  }
  const key = `${x} ${y} ${w} ${h}`;
  if (c.dataset.at !== key) {
    const k = Math.min(2, window.devicePixelRatio || 1);
    c.dataset.at = key; c.dataset.wide = wide ? '1' : ''; delete c.dataset.still;
    c.width = w * k; c.height = h * k;
    c.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;pointer-events:none;border-radius:8px;background:#241a38`;
    icon.style.visibility = wide ? '' : 'hidden';   // the emoji keeps its box either way
  }
  return c;
}

/** One still of the loop at k (0..1). */
export function drawLoop(ctx, px, W, { build, level }, k, motion) {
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
  if (who === 'courier') drawCourier(ctx, at, pose, 0, false, gs);
  else { fitLibrarian(newLibrarian(who, 1), f, motion); drawLibrarian(ctx, who, at, pose, 0, false, gs, f); }
  drawLookCourierOver(ctx, build, 3, { x: px, y: py }, pose, cg, t, motion, s);
  if (who !== 'courier') drawLibrarianOver(ctx, who, build, at, pose, gs, f);
}
