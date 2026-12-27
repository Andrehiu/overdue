// The ending after the last boss, over the whole screen. What happens when is src/ending-flow.js, what it looks like src/art/finale.js (drawing only);
// this file mounts it, keeps it the size of the screen, takes the taps and frees it.
import { drawFinale, freeFinale, layoutFinale } from './art/finale.js';
import { newEnding, pass, tap, view, SAY, HINT, ENDING_FLAG } from './ending-flow.js';
import { game, sound, vw, vh, tester, tipSeen, markTip } from './state.js';
import { insets, motion } from './bookshelf.js';

const style = document.createElement('style'); style.textContent = `
#ending{position:fixed;inset:0;z-index:45;overflow:hidden;background:#140a18}
#ending canvas{position:absolute;inset:0;width:100%;height:100%}
#ending button{position:absolute;transform:none}
#ending .end-go{opacity:0;border:0;border-radius:0;padding:0}
#ending .end-skip{min-width:64px;min-height:44px;padding:0 16px;font:800 16px var(--round);border:2px solid #140a08;border-radius:12px;background:#6b4636;color:#f3ead2}`;
document.head.appendChild(style);
const density = () => Math.min(2, window.devicePixelRatio || 1);

let ending = null;
/** True while the picture hides the game's own canvas completely, so render.js can skip the frame. */
export const covered = () => !!ending;
export const endsStory = (wing) => wing?.boss === 'ghostwriter';
/** An ending watched from the book can be left (Escape, gamepad B): it stays offered unless the stamp has landed. After the fight there is no way out. */
export const leaveEnding = () => !!ending?.leave && (ending.leave(), true);
/** The ending, over everything, then `next` (the result, or the open book). The chapter is already saved when this opens. Taps, keys and gamepad A go on; the stamp has to be
 *  hit itself. Once seen, Skip goes straight to the result. `seen` can be forced by the debug hook. */
export function showEnding(next, { seen = tipSeen(ENDING_FLAG), fromBook = false, who = game.who } = {}) {
  if (ending) return;
  try { openEnding(next, seen, fromBook, who); } catch (e) { console.error(e); document.getElementById('ending')?.remove(); if (ending) cancelAnimationFrame(ending.raf); ending = null; next(); }   // no picture: the result at once
}
function openEnding(next, seen, fromBook, who) {
  const el = document.createElement('div'), canvas = document.createElement('canvas'), go = document.createElement('button'), skip = document.createElement('button'), flow = newEnding(seen);
  el.id = 'ending'; canvas.setAttribute('aria-hidden', 'true'); go.type = skip.type = 'button'; go.className = 'end-go'; skip.className = 'end-skip'; skip.textContent = 'Skip'; el.append(canvas, go); if (seen) el.append(skip); document.body.append(el);
  const from = performance.now(); let was = from, hop = 0, at = '';
  const key = (e) => { if (e.code !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) leaveEnding(); };
  const close = () => { if (ending?.el !== el) return; removeEventListener('keydown', key, true); cancelAnimationFrame(ending.raf); ending = null; el.remove(); canvas.width = canvas.height = 0; freeFinale(); next(); };
  /** The one button lies over the whole screen, and in the card step over the stamp. */
  const place = (W, H) => {
    const s = insets(), key = `${flow.step}|${W}|${H}|${JSON.stringify(s)}`; if (key === at) return; at = key;
    const r = flow.step === 'card' ? layoutFinale(W, H, s).stamp : { x: 0, y: 0, w: W, h: H };
    Object.assign(go.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    Object.assign(skip.style, { left: `${Math.max(s.l, 14)}px`, bottom: `${Math.max(s.b * 0.7, 10)}px` });
    el.dataset.step = flow.step; el.dataset.t = flow.t.toFixed(2); go.setAttribute('aria-label', `${SAY[flow.step].join(' ')} ${HINT[flow.step]}`);
  };
  const press = (on) => (ev) => {
    ev.stopPropagation(); const did = tap(flow, on); if (!did) return;
    sound.init(); sound.play('click');
    if (did === 'hop') hop = performance.now();
    if (did === 'done') close(); else if (vw() && vh()) place(vw(), vh());
  };
  go.addEventListener('click', press('go')); skip.addEventListener('click', press('skip'));
  el.addEventListener('click', press('beside'));   // only the card step leaves room beside the button
  ending = { el, raf: 0, leave: fromBook ? close : null };
  if (fromBook) addEventListener('keydown', key, true);
  const draw = () => {
    if (ending?.el !== el) return;
    ending.raf = requestAnimationFrame(draw);
    const now = performance.now(), W = vw(), H = vh(), d = density(), w = Math.round(W * d), h = Math.round(H * d), move = motion(), dt = Math.min(0.1, (now - was) / 1000); was = now; if (!W || !H) return;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    try {
      if (pass(flow, dt, move)) { sound.play('stamp'); if (!tester.on) markTip(ENDING_FLAG); }
      place(W, H); el.dataset.t = flow.t.toFixed(2);
      const ctx = canvas.getContext('2d'); ctx.setTransform(d, 0, 0, d, 0, 0);
      drawFinale(ctx, W, H, who, { v: view(flow, move), t: flow.t, age: (now - from) / 1000, motion: move, hop: Math.max(0, 1 - (now - hop) / 350), dpr: d, safe: insets() });
    } catch (e) { console.error(e); close(); }   // never between a player and their result
  };
  draw(); if (ending?.el === el) go.focus({ preventScroll: true });
}
