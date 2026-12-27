// Puts the title's bookshelf (src/art/title-shelf.js) on the screen: one canvas behind the title's words, painted once when the title
// is shown or changes size. It costs nothing while it stands still; every 20 to 30 s one quiet touch plays for a few seconds
// (eyes blink among the shut books, or the cat breathes). Reduced motion holds still.
import { $, progress, tester, tipSeen } from './state.js';
import { ENDING_FLAG, SAY } from './ending-flow.js';
import { insets, motion } from './bookshelf.js';
import { shelfModel } from './book-menu.js';
import { layoutTitleShelf, drawTitleBack, drawTitleCat, drawTitleNight, drawBlink, breathAt, QUIET } from './art/title-shelf.js';

let canvas = null, L = null, back = null, night = null, timer = 0, raf = 0, turn = 0, seen = null, title0 = null;

const sheet = (w, h, d, draw) => {
  const c = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d);
  const g = c.getContext('2d'); g.scale(d, d); draw(g); return c;
};
function frame(breath = 0, blink = null) {
  const g = canvas.getContext('2d'), d = canvas.width / L.W;
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0);
  g.setTransform(d, 0, 0, d, 0, 0); drawTitleCat(g, L, breath);
  g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(night, 0, 0);
  if (blink !== null) { g.setTransform(d, 0, 0, d, 0, 0); drawBlink(g, L, blink); }
}
/** Lay out and paint again (the title was shown, its buttons changed, or the screen did). */
export function paintTitle() {
  title0 ??= $('#title .tag').textContent; $('#title .tag').textContent = tipSeen(ENDING_FLAG) ? SAY.dawn[0] : title0;   // after the ending
  const title = $('#title'), menu = title.querySelector('.menu'), W = title.clientWidth, H = title.clientHeight;
  if (title.hidden || !W || !H) return;
  if (!canvas) { canvas = document.createElement('canvas'); canvas.className = 'title-shelf'; canvas.setAttribute('aria-hidden', 'true'); title.appendChild(canvas); }
  title.classList.toggle('tall', H > 600);   // an iPad: the words and buttons stand lower, the lamp with them
  const d = Math.min(2, window.devicePixelRatio || 1), books = shelfModel(progress, { tester: tester.on }).books;
  L = layoutTitleShelf(W, H, { left: menu.offsetLeft, right: menu.offsetLeft + menu.offsetWidth }, books, insets(), title.querySelector('.logo').offsetTop - 8);
  const key = JSON.stringify([d, L]);
  if (key !== seen) {
    seen = key; canvas.width = Math.ceil(W * d); canvas.height = Math.ceil(H * d);
    back = sheet(W, H, d, (g) => drawTitleBack(g, L)); night = sheet(W, H, d, (g) => drawTitleNight(g, L));
  }
  frame();
}
function play() {
  const kind = turn++ % 2 && L?.cat ? 'breath' : L?.dim.length ? 'blink' : 'breath', from = performance.now(), s = QUIET.s[kind];
  const step = () => {
    const t = (performance.now() - from) / 1000;
    if (t >= s || $('#title').hidden) { raf = 0; if (!$('#title').hidden) frame(); wait(); return; }
    if (kind === 'blink') frame(0, t); else frame(breathAt(t / s));
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
function wait() {
  clearTimeout(timer);
  const [lo, hi] = QUIET.every;
  timer = setTimeout(() => { if (motion() && !document.hidden && L) play(); else wait(); }, (lo + Math.random() * (hi - lo)) * 1000);
}
/** Call after every screen change. */
export function syncTitle(screenId) {
  clearTimeout(timer); cancelAnimationFrame(raf); raf = 0;
  if (screenId !== 'title') return;
  paintTitle(); wait();
}
/** The title is up and hides the game's canvas: nothing under it needs drawing. */
export const titleCovers = () => !$('#title').hidden;
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => paintTitle()).observe($('#title'));
window.addEventListener('resize', () => paintTitle());   // turning the phone moves the notch without changing the size
