// The story's own full screens: the opening (three pictures) and the library card in the back of a finished book. What and when: src/letter.js (pure);
// drawings: src/art/opening.js, src/art/library-card.js. Both lie over the screen that is up (#storyScreen) and only ever call `next`: nothing waits on a picture.
import { game, progress, tips, markTip, sound, vw, vh, touch } from './state.js';
import { insets, motion } from './bookshelf.js';
import { OPENING, OPENING_FLAG, openingDue, cardDue, cardOf, CARD, cardFull, cardTap } from './letter.js';
import { drawOpening, freeOpening } from './art/opening.js';
import { drawLibraryCard, cardHeight } from './art/library-card.js';
import { bookById } from './books.js';
import { dark, light, INK } from './toon.js';
import { ROUND } from './roomtext.js';

/** QA flows that aren't about the story switch it off with the book pages. */
const STORY_ON = !window.__qaNoPages;
const ARM_MS = 450;   // the tap that opened it, or the last throw of a fight, never turns the page too
const style = document.createElement('style'); style.textContent = `
#storyScreen{position:fixed;inset:0;z-index:46;overflow:hidden;background:#1d1630}
#storyScreen canvas{position:absolute;inset:0;width:100%;height:100%}
#storyScreen .st-go{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;border-radius:0;transform:none}
#storyScreen .st-skip{position:absolute;min-width:64px;min-height:44px;padding:4px 16px;font:800 16px var(--round);color:#f3ead2;background:#6b4636;border:3px solid #140a08;border-radius:12px;box-shadow:inset 0 3px 0 rgba(255,255,255,.18),0 3px 0 #140a08}`;
document.head.appendChild(style);

let open = null;
export const storyUp = () => !!open;
function close() { if (!open) return; cancelAnimationFrame(open.raf); removeEventListener('keydown', open.key, true); open.canvas.width = open.canvas.height = 0; open.el.remove(); open = null; }

/** pages = what a screen reader says per page; draw(ctx, W, H, env) with env.page and env.t (seconds on this page); still = seconds until all of it stands there; press(t), if given, decides a tap t seconds in: only 'close' goes on; done() once, whatever happens. */
function mount({ pages, draw, skip, still, press, done }) {
  const el = document.createElement('div'), canvas = document.createElement('canvas'), go = document.createElement('button');
  el.id = 'storyScreen'; canvas.setAttribute('aria-hidden', 'true'); go.type = 'button'; go.className = skip ? 'st-go' : 'st-go st-back'; el.append(canvas, go);
  let page = 0, from = performance.now();
  const finish = () => { if (open?.el !== el) return; close(); done(); };
  const armed = () => performance.now() - from >= ARM_MS;
  const say = () => { go.setAttribute('aria-label', `${pages[page]} Tap to go on`); el.dataset.page = page; el.classList.remove('st-armed', 'st-still'); };
  const on = () => { const did = press?.((performance.now() - from) / 1000); if (!armed() || did === null) return; sound.init(); sound.play('click'); if (did === 'show') return; if (page + 1 >= pages.length) return finish(); page++; from = performance.now(); say(); };
  go.addEventListener('click', on);
  let out = null;
  if (skip) { out = document.createElement('button'); out.type = 'button'; out.className = 'st-skip st-back'; out.textContent = 'Skip'; out.addEventListener('click', () => { if (!armed()) return; sound.init(); sound.play('click'); finish(); }); el.append(out); }
  const key = (e) => { e.stopPropagation(); if (e.repeat) return e.preventDefault(); if (e.code === 'Escape') { e.preventDefault(); if (press) on(); else if (armed()) finish(); } };
  document.body.append(el); addEventListener('keydown', key, true);
  open = { el, canvas, key, raf: 0 }; say();
  const frame = () => {
    if (open?.el !== el) return;
    open.raf = requestAnimationFrame(frame);
    const W = vw(), H = vh(), dpr = Math.min(2, window.devicePixelRatio || 1), w = Math.round(W * dpr), h = Math.round(H * dpr); if (!W || !H) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const safe = insets(), t = (performance.now() - from) / 1000; el.classList.toggle('st-armed', armed()); el.classList.toggle('st-still', t > (press ? still() : still));
    if (out) { out.style.left = `${safe.l + 12}px`; out.style.top = `${safe.t + 10}px`; }
    try { const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); draw(g, W, H, { page, t, dpr, safe, motion: motion(), tap: Math.max(0, Math.min(1, (t - ARM_MS / 1000) / 0.3)) }); }
    catch (e) { console.error(e); finish(); }   // never between a player and the next screen
  };
  frame(); if (open?.el === el && !touch.enabled) go.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- the opening
export function showOpening(next) {
  if (open) return;
  mount({ pages: OPENING, skip: true, still: 0.6, draw: (g, W, H, env) => drawOpening(g, W, H, { ...env, step: env.page, line: OPENING[env.page] }), done: () => { freeOpening(); markTip(OPENING_FLAG); next(); } });
}
/** Before the first chapter a player starts: true = the opening is up and `go` runs after it. */
export function askOpening(o, go) {
  if (!STORY_ON || open || !openingDue({ ...o, seen: tips.seen })) return false;
  showOpening(go); return true;
}

// ---------------------------------------------------------------- the card in the back of the book
function drawBack(g, W, H, card, env) {
  const b = bookById(card.book), u = Math.min(W / 844, H / 390), c = b.spine, s = env.safe, k = env.motion ? Math.min(1, env.t / 0.35) : 1;
  const w = Math.min(W * 0.62, (H - 96 * u) / 0.62 * 0.92, 620 * u), h = cardHeight(w), x = W / 2 - w / 2, y = (H - 34 * u - h) / 2, m = 20 * u;
  // the inside of the back cover: its colour, then the paper pasted on it, and the pocket the card lives in
  g.fillStyle = dark(c, 0.62); g.fillRect(0, 0, W, H); g.fillStyle = c; g.beginPath(); g.roundRect(m * 0.4 + s.l * 0.5, m * 0.4, W - m * 0.8 - (s.l + s.r) * 0.5, H - m * 0.8, 16 * u); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  g.beginPath(); g.roundRect(m + s.l * 0.5, m, W - m * 2 - (s.l + s.r) * 0.5, H - m * 2, 10 * u); g.fillStyle = '#ead9ac'; g.fill(); g.lineWidth = 3; g.stroke();
  g.fillStyle = 'rgba(120,80,30,0.16)'; g.fillRect(m + s.l * 0.5 + 3, m + 3, 26 * u, H - m * 2 - 6);
  g.save(); g.translate(W / 2, y + h / 2); g.rotate(-0.018); g.translate(-W / 2, -y - h / 2);
  const px = x - 18 * u, py = y + h * 0.5, pw = w + 36 * u, ph = h * 0.5 + 16 * u, up = (1 - k) * (1 - k) * h * 0.45;
  g.beginPath(); g.roundRect(px + 4, py + 7, pw, ph, 10 * u); g.fillStyle = 'rgba(60,35,10,0.3)'; g.fill();
  g.beginPath(); g.roundRect(px, py, pw, ph, 10 * u); g.fillStyle = light(c, 0.35); g.fill(); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke();
  drawLibraryCard(g, x, y + up, w, { ...card, k: env.t >= env.full ? 1 : Math.max(0, (env.t - CARD.from) / CARD.write) });
  g.restore();
  if (env.tap > 0) { g.globalAlpha = env.motion ? env.tap : 1; const size = Math.max(14, 17 * u); g.font = `800 ${size}px ${ROUND}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = size * 0.3; const ty = H - m - 11 * u - s.b * 0.3; g.strokeText('Tap to go on', W / 2, ty); g.fillStyle = '#ffd54a'; g.fillText('Tap to go on', W / 2, ty); g.globalAlpha = 1; }
}
export function showCard(card, next) {
  if (open || !card) return next?.();
  let shown = null;   // when a tap completed the line
  const full = () => cardFull(shown, motion());
  mount({ press: (t) => { const did = cardTap(t, shown, motion()); if (did === 'show') shown = t; return did; }, pages: [`The card in the back of ${bookById(card.book).name}: ${card.line}${card.sign ? ' O. Verdue.' : ''}`], still: () => full() + CARD.stand, draw: (g, W, H, env) => drawBack(g, W, H, card, { ...env, full: full(), tap: Math.max(0, Math.min(1, (env.t - full() - CARD.stand) / 0.3)) }), done: () => next?.() });
}
/** At a chapter's end, after New librarian!: the card if this chapter finished its book just now, then `next`. */
export function cardThen(next) {
  const id = STORY_ON && !game.noPages ? cardDue({ story: game.mode === 'story', wing: game.wingN, first: !!game.firstClear, progress }) : null;
  game.firstClear = false;
  if (id) showCard({ ...cardOf(progress, id, tips.seen), sign: false }, next); else next();
}
