// The ending after the last boss, over the whole screen. What it looks like is src/art/finale.js (drawing only); this file mounts it,
// keeps it the size of the screen and frees it.
import { drawFinale, freeFinale, tapCounts, WORDS } from './art/finale.js';
import { game, sound, vw, vh } from './state.js';
import { insets, motion } from './bookshelf.js';

const style = document.createElement('style'); style.textContent = `
#ending{position:fixed;inset:0;z-index:45;overflow:hidden;background:#6b4030}
#ending canvas{position:absolute;inset:0;width:100%;height:100%}
#ending button{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;border-radius:0;transform:none}`;
document.head.appendChild(style);
const density = () => Math.min(2, window.devicePixelRatio || 1);

// ---------------------------------------------------------------- the ending
let ending = null;
/** True while the picture hides the game's own canvas completely, so render.js can skip the frame. */
export const covered = () => !!ending;
export const endsStory = (wing) => wing?.boss === 'ghostwriter';
/** The last picture, over everything, then `next` (the stats). The chapter is already saved when this opens. One tap, key or gamepad A goes on, after a second. */
export function showEnding(next) {
  if (ending) return;
  try { openEnding(next); } catch (e) { console.error(e); document.getElementById('ending')?.remove(); if (ending) cancelAnimationFrame(ending.raf); ending = null; next(); }   // no picture: the stats at once
}
function openEnding(next) {
  const el = document.createElement('div'), canvas = document.createElement('canvas'), btn = document.createElement('button');
  el.id = 'ending'; canvas.setAttribute('aria-hidden', 'true'); btn.setAttribute('aria-label', `${WORDS.title}. ${WORDS.sub} ${WORDS.tap}`); el.append(canvas, btn); document.body.append(el);
  const from = performance.now(), age = () => (performance.now() - from) / 1000;
  const close = () => { if (ending?.el !== el) return; cancelAnimationFrame(ending.raf); ending = null; el.remove(); canvas.width = canvas.height = 0; freeFinale(); next(); };
  btn.addEventListener('click', () => { if (!tapCounts(age())) return; sound.init(); sound.play('click'); close(); });
  ending = { el, raf: 0 };
  const draw = () => {
    if (ending?.el !== el) return;
    ending.raf = requestAnimationFrame(draw);
    const W = vw(), H = vh(), d = density(), w = Math.round(W * d), h = Math.round(H * d); if (!W || !H) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    try { const ctx = canvas.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); drawFinale(ctx, W, H, game.who, { t: age(), motion: motion(), dpr: d, safe: insets() }); } catch (e) { console.error(e); close(); }   // never between a player and their result
  };
  draw(); if (ending?.el === el) btn.focus();
}
