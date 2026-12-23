// The two full-screen pictures: the art behind the title's buttons, and the ending after the last boss. What they look like is
// src/art/title.js and src/art/finale.js (drawing only); this file mounts them, keeps them the size of the screen and frees them.
import { TITLE_SKIN, titleSteps, titleMovers, drawLogo, logoFit, freeTitle } from './art/title.js';
import { drawFinale, freeFinale, tapCounts, WORDS } from './art/finale.js';
import { $, game, sound, vw, vh } from './state.js';
import { insets, motion } from './bookshelf.js';

const style = document.createElement('style'); style.textContent = TITLE_SKIN + `
#titleArt{position:fixed;inset:0;width:100%;height:100%;background:linear-gradient(#182a5c,#2f5794)}
#ending{position:fixed;inset:0;z-index:45;overflow:hidden;background:#6b4030}
#ending canvas{position:absolute;inset:0;width:100%;height:100%}
#ending button{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;border-radius:0;transform:none}`;
document.head.appendChild(style);
const density = () => Math.min(2, window.devicePixelRatio || 1);

// ---------------------------------------------------------------- the title
let art = null, broken = false;   // art = { canvas, ctx, key, steps, movers: [{ x, y, w, h, draw, under }] }; broken = it failed once: the plain title stays
/** True while a picture hides the game's own canvas completely, so render.js can skip the frame. */
export const covered = () => !!ending || (!!art && !$('#title').hidden);

/** The new typeface is narrower. Every button keeps the box it has without it, so no tap area moves: measure plain, dress, hold. */
function dress(title) {
  const held = [...title.querySelectorAll('button, .menu')], rows = [...title.children].filter((e) => !e.matches('.menu'));
  title.classList.remove('art'); for (const e of [...held, ...rows]) e.style.width = e.style.height = e.style.padding = '';
  const size = (e) => { const c = getComputedStyle(e); return e.offsetParent ? [c.width, c.height] : null; }, boxes = held.map(size), tall = rows.map(size);   // computed sizes: free of the screen's opening zoom and of the 90 degree turn
  const logo = $('#title .logo'), tag = $('#title .tag'), at = { bottom: logo.offsetTop + logo.offsetHeight, gap: tag.offsetTop - logo.offsetTop - logo.offsetHeight };
  title.classList.add('art');
  held.forEach((e, i) => { if (!boxes[i]) return; e.style.width = boxes[i][0]; if (e.matches('button')) { e.style.height = boxes[i][1]; e.style.padding = '0 .3em'; } });
  rows.forEach((e, i) => { if (!tall[i]) return; e.style.height = tall[i][1]; if (e.matches('.version-label')) e.style.width = tall[i][0]; });   // the version line takes taps too (tester switch)
  return at;
}
function layoutTitle() {
  const title = $('#title'), stage = $('#stage'), W = vw(), H = vh(), d = density(), at = dress(title), x = stage.offsetLeft, y = stage.offsetTop;
  const bottom = y + at.bottom + at.gap * 0.4 + 2, low = H / W < 0.6 && bottom > H * 0.3, logo = logoFit(W * (H / W > 0.6 || low ? 0.4 : 0.425), Math.min(bottom - 2, H * 0.31)).w;
  const { canvas } = art; canvas.classList.remove('done'); canvas.width = Math.round(W * d); canvas.height = Math.round(H * d);
  const ctx = art.ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0); ctx.lineJoin = ctx.lineCap = 'round';
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#182a5c'); sky.addColorStop(1, '#2f5794'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  freeTitle(); art.d = d; art.movers = null;
  const [back, ...rest] = titleSteps(W, H, d), name = () => drawLogo(ctx, x + stage.offsetWidth / 2, bottom, logo, { dpr: d });   // the name comes second, so it is there at once, and again last, over anything that touches it
  art.steps = [back, name, ...rest, name, () => { art.movers = titleMovers(W, H, d, low).map(lift); }];
}
/** Keep a copy of the picture under something that moves: a frame puts the copy back and draws the thing at its new place. Whole pixels, so it never smears. */
function lift(m) {
  const { d, canvas } = art, x = Math.max(0, Math.floor(m.x * d)), y = Math.max(0, Math.floor(m.y * d)), w = Math.min(canvas.width, Math.ceil((m.x + m.w) * d)) - x, h = Math.min(canvas.height, Math.ceil((m.y + m.h) * d)) - y;
  const under = document.createElement('canvas'); under.width = Math.max(1, w); under.height = Math.max(1, h); under.getContext('2d').drawImage(canvas, x, y, w, h, 0, 0, w, h);
  return { ...m, under, px: x, py: y };
}
function paintMovers(t) {
  const { ctx, d } = art;
  ctx.setTransform(1, 0, 0, 1, 0, 0); for (const m of art.movers) ctx.drawImage(m.under, m.px, m.py);
  ctx.setTransform(d, 0, 0, d, 0, 0); for (const m of art.movers) m.draw(ctx, t);
}
const titleKey = () => { const s = $('#stage'); return `${vw()}|${vh()}|${s.offsetWidth}|${density()}|${JSON.stringify(insets())}`; };
let beat = 0, raf = 0;
/** One small job a frame: the buttons answer from the first one on, and the picture is whole within about ten. */
function titleLoop() {
  raf = 0; if (!art || $('#title').hidden) return;
  try {
    if (beat++ % 15 === 0) { const key = titleKey(); if (key !== art.key) { art.key = key; layoutTitle(); } }
    if (art.steps.length) { art.steps.shift()(art.ctx); if (!art.steps.length) paintMovers(0); }
    else if (motion()) { if (beat % 2) paintMovers(performance.now() / 1000); }
    else if (art.moved) paintMovers(0);
    art.moved = motion();
  } catch (e) { broken = true; leaveTitle(); console.error(e); return; }
  raf = requestAnimationFrame(titleLoop);
}
function leaveTitle() {
  if (raf) cancelAnimationFrame(raf); raf = 0; if (!art) return;
  for (const c of [art.canvas, ...(art.movers || []).map((m) => m.under)]) c.width = c.height = 0;   // iOS gives the memory back at once
  art.canvas.remove(); art = null; freeTitle();
  if (broken) { const t = $('#title'); t.classList.remove('art'); for (const e of t.querySelectorAll('*')) e.style.width = e.style.height = e.style.padding = ''; }
}
/** Call after every screen change, once the screen's text is final. */
export function syncTitle(screenId) {
  if (screenId !== 'title') return leaveTitle();
  if (broken) return;
  if (!art) { const canvas = document.createElement('canvas'); canvas.id = 'titleArt'; canvas.setAttribute('aria-hidden', 'true'); $('#game').after(canvas); art = { canvas, ctx: null, key: '', steps: [], movers: null, moved: false }; }
  art.key = ''; beat = 0;
  if (!raf) titleLoop();   // the first job (sizes and sky) right away, so the plain title never flashes
}

// ---------------------------------------------------------------- the ending
let ending = null;
export const endsStory = (wing) => wing?.boss === 'ghostwriter';
/** The last picture, over everything, then `next` (the stats). The chapter is already saved when this opens. One tap, key or gamepad A goes on, after a second. */
export function showEnding(next) {
  if (ending) return;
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
    const ctx = canvas.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
    try { drawFinale(ctx, W, H, game.who, { t: age(), motion: motion(), dpr: d, safe: insets() }); } catch (e) { console.error(e); close(); }   // never between a player and their result
  };
  draw(); btn.focus();
}
