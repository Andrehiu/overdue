// Phone performance meter (v1.28.2, URL only: ?perf=1). Imported by main.js but every export is a no-op unless state.js says PERF.
// Shows fps, frame interval (avg + p95 over 2 s), JS update ms, JS draw-call ms, "rest" (interval minus JS, about GPU + browser) and dropped frames (10 s).
// The slider adds 0-300 fake books (real drawThrownBook, every trim) and the same number of particles (no 220 cap), only drawn, never simulated.
import { PERF, LIGHTRES, stress, dpr } from './state.js';
import { W, H } from './arena.js';
import { PLAYER, bookLook } from './palette.js';
import { summarize, LONG_MS } from './perfmath.js';

export const STRESS_MAX = 300;
const frames = [];
let sect = {};   // v1.31.0: JS ms of named draw sections this frame (the courier, the enemies), see perfMark
let lastNow = 0, shownAt = 0, text = null, label = null;
const FULL_LOOK = bookLook({ bookmark: 1, dewey: 3, plottwist: 1, spinebreaker: 1 });   // every trim at once: the worst case a 3/3 build can throw
const SPARK = ['#9be7dc', '#ffd54a', '#b48cff', '#f3ead2', '#7fc8ff'];
const rnd = (a, b) => a + Math.random() * (b - a);

const newBook = () => { const a = rnd(0, 6.283), v = rnd(180, 340); return { x: rnd(0, W), y: rnd(0, H), vx: Math.cos(a) * v, vy: Math.sin(a) * v, rot: a, spin: 14, color: PLAYER.book, look: FULL_LOOK, scale: 1, age: 0 }; };
const newPart = () => { const a = rnd(0, 6.283), v = rnd(20, 120), shape = ['sq', 'circ', 'page'][(Math.random() * 3) | 0]; return { x: rnd(0, W), y: rnd(0, H), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.7, max: 1, size: rnd(2, 5), color: SPARK[(Math.random() * SPARK.length) | 0], rot: rnd(0, 6.283), vr: 6, shape }; };

function bounce(o, dt) {
  o.x += o.vx * dt; o.y += o.vy * dt;
  if (o.x < 0 || o.x > W) { o.vx = -o.vx; o.x = o.x < 0 ? 0 : W; }
  if (o.y < 0 || o.y > H) { o.vy = -o.vy; o.y = o.y < 0 ? 0 : H; }
}
/** Grow or shrink the fake books and particles to stress.n and move them (called every animation frame while PERF). */
export function stressUpdate(dt) {
  if (!PERF) return;
  for (const [list, make] of [[stress.books, newBook], [stress.parts, newPart]]) {
    while (list.length > stress.n) list.pop();
    while (list.length < stress.n) list.push(make());
    for (const o of list) { bounce(o, dt); o.rot += (o.spin || o.vr) * dt; }
  }
}

/** ?perf=1 only: add `ms` to the named draw section of this frame (render.js times the courier and the enemy loop). */
export function perfMark(name, ms) { if (PERF) sect[name] = (sect[name] || 0) + ms; }
/** Mean per-frame ms of each named section over the meter window (also read by the QA/dev measurement via window.__perfSect). */
export function perfSections() {
  const out = {};
  for (const name of new Set(frames.flatMap((f) => Object.keys(f.sec || {})))) { let t = 0; for (const f of frames) t += f.sec?.[name] || 0; out[name] = t / frames.length; }
  return out;
}

/** Called once per animation frame with the rAF time and the JS ms spent in the simulation and in render(). */
export function perfRecord(now, upd, drw) {
  if (!PERF) return;
  if (lastNow) frames.push({ t: now, dt: now - lastNow, upd, drw, sec: sect });
  sect = {};
  lastNow = now;
  while (frames.length && frames[0].t < now - LONG_MS) frames.shift();
  if (now - shownAt < 250 || !text) return;   // repaint the text 4x a second: the meter must not become the load
  shownAt = now;
  const s = summarize(frames, now), f = (v) => v.toFixed(1), sec = perfSections();
  text.textContent = `${Math.round(s.fps)} fps · ${f(s.avg)} ms/frame\nSlowest 5%: ${f(s.p95)} ms\nGame logic ${f(s.upd)} ms\nDrawing ${f(s.drw)} ms (JS)\nRest ${f(s.rest)} ms (GPU etc.)\nCourier draw ${f(sec.player || 0)} ms\nEnemy draw ${f(sec.enemies || 0)} ms\nDropped in 10 s: ${s.dropped}\nPixels ${dpr}x · light ${LIGHTRES || 0.5}`;
}

/** Build the overlay (top-right, just left of the pause button; clear of hearts, coin, DASH / SHHH and the notch). */
export function perfInit() {
  if (!PERF) return;
  window.__perfSect = perfSections;
  const box = document.createElement('div');
  box.id = 'perfBox';
  box.style.cssText = 'position:fixed;z-index:25;top:calc(4px + var(--sa-t,0px));right:max(58px,calc(5em + var(--sa-r,0px)));width:190px;box-sizing:border-box;padding:6px 8px;border-radius:6px;background:rgba(5,3,12,.7);color:#9be7dc;user-select:none;-webkit-user-select:none;touch-action:none';
  const inner = document.createElement('div'); inner.style.cssText = 'font:13px/1.25 ui-monospace,Menlo,Consolas,monospace';   // the box keeps the page's em (to clear the pause button); the text is a fixed 13 px
  text = document.createElement('div'); text.style.cssText = 'white-space:pre;pointer-events:none';
  label = document.createElement('div'); label.style.cssText = 'margin-top:4px;color:#ffd54a;pointer-events:none';
  const range = document.createElement('input');
  range.type = 'range'; range.min = '0'; range.max = String(STRESS_MAX); range.step = '10'; range.value = '0';
  range.setAttribute('aria-label', 'Extra books and particles');
  range.style.cssText = 'display:block;width:100%;height:36px;margin:0;touch-action:none;accent-color:#ffd54a';
  const show = () => { label.textContent = `Stress: +${stress.n} books, +${stress.n} sparks`; };
  range.addEventListener('input', () => { stress.n = Number(range.value); show(); });
  show();
  inner.append(text, label, range);
  box.append(inner);
  document.body.appendChild(box);
}
