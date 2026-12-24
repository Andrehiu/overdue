// The "New librarian!" screen: one rescued librarian at a time, large, doing their move, before the chapter's end screen. librarian-live.js
// says who and what; this only draws it and reports the two buttons. The canvas is a picture; the words and buttons are the page's own.
import { motion, insets } from './bookshelf.js';
import { vw, vh } from './state.js';
import { drawLibrarian, drawTrap, drawTrapTop, drawCalledOut, drawDuelist } from './art/librarians-2.js';
import { drawHiss, drawHissTop, drawSweep, drawSweepTop, drawHurled } from './art/librarians.js';
import { makeCourier, poseOf } from './courier-motion.js';
import { newLibrarian, TUNE } from './librarians.js';
import { inDetail, dropDetail } from './toon.js';
import { unturned } from './art/looks-turned.js';

/** Taps and keys count from here on: the screen arrives under a thumb that was still fighting. */
export const ARM_MS = 500;
const still = makeCourier();   // never moves
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const span = (t, a, b) => clamp01((t - a) / (b - a));

// ---------------------------------------------------------------- the four moves, scripted in room units around the librarian at (0, 0).
// They face down, so a face seen from above is upright. In the scripts x is "ahead" and y is "to the side"; at() and page() turn that.
const DOWN = Math.PI / 2;
const at = (x, y) => ({ x: -y, y: x });
const page = (g, x, y, angle, t, move, scale) => drawHurled(g, -y, x, angle + DOWN, t, move, scale);
const LOOP = { cat: 3.2, janitor: 3.2, archivist: 3.8, deputy: 3.8 };
const STILL_AT = { cat: 1.35, janitor: 0.92, archivist: 1.4, deputy: 1.5 };   // reduced motion: the moment that says it
function figure(g, who, p, t, move, act, k, extra = {}) {
  const f = { ...newLibrarian(who, 1), act, k, t, motion: move, ...extra };
  drawLibrarian(g, who, p, poseOf(still, DOWN, move), 0, false, 1, f);
  return f;
}
const MOVE = {
  cat(g, t, move) {   // DASH in, a crouch, the hiss: the pages close in and are blown away
    const dash = span(t, 0.2, 0.7), p = at(-46 * (1 - dash), 0);
    const hiss = span(t, 0.95, 1.75), hissing = t >= 0.95 && t < 1.75;
    const act = t < 0.2 ? 'idle' : t < 0.7 ? 'dash' : t < 0.95 ? 'hiss-windup' : hissing ? 'hiss' : 'idle';
    const k = act === 'dash' ? dash : act === 'hiss-windup' ? span(t, 0.7, 0.95) : hiss;
    const f = { act, k, t, motion: move, reach: TUNE.cat.reach };
    if (act === 'hiss-windup' || act === 'hiss') drawHiss(g, p, f);
    figure(g, 'cat', p, t, move, act, k);
    if (act === 'hiss-windup' || act === 'hiss') drawHissTop(g, p, f);
    for (const a of [-0.55, 0.15, 0.8, 2.5]) {
      const d = t < 0.95 ? 72 - 24 * span(t, 0, 0.95) : 48 + 40 * span(t, 0.95, 1.4);
      if (t < 2.4) page(g, Math.cos(a) * d, Math.sin(a) * d, a + Math.PI, t, move);
    }
  },
  janitor(g, t, move) {   // the mop catches what flies at them, then the bucket goes back
    const c = TUNE.janitor, sweeping = t >= 0.75 && t < 1.15, k = span(t, 0.75, 1.15), hurl = span(t, 1.8, 2.3);
    const act = sweeping ? 'sweep' : t >= 1.8 && t < 2.3 ? 'hurl' : 'idle';
    const f = { angle: DOWN, k, half: c.half, reach: c.reach };
    if (sweeping) drawSweep(g, { x: 0, y: 0 }, f);
    figure(g, 'janitor', { x: 0, y: 0 }, t, move, act, sweeping ? k : hurl, { angle: DOWN, half: c.half, reach: c.reach, bucket: t < 1.8 ? 4 : 0 });
    if (sweeping) drawSweepTop(g, { x: 0, y: 0 }, f);
    if (t < 0.95) for (const [y, lag] of [[-18, 0], [2, 9], [22, 4]]) page(g, 92 - 52 * span(t, 0, 0.95) + lag, y, Math.PI, t, move);
    const out = span(t, 1.8 + 0.5 * c.release, 2.9);
    if (out > 0 && out < 1) for (let i = 0; i < c.fan; i++) { const a = (i - (c.fan - 1) / 2) * c.spread * 1.8; page(g, 18 + Math.cos(a) * out * 90, Math.sin(a) * out * 90, a, t, move); }
  },
  archivist(g, t, move) {   // a trap is laid; SHHH! sets it off
    const lay = span(t, 0.4, 1.0), shush = t >= 2.0 && t < 2.5;
    const state = t < 0.4 ? 'gone' : t < 1.0 ? 'lay' : t < 2.15 ? 'armed' : t < 3.0 ? 'burst' : 'gone';
    const trap = { ...at(30, 6), state, k: state === 'lay' ? lay : span(t, 2.15, 3.0) };
    drawTrap(g, trap, t, move);
    figure(g, 'archivist', at(-22, 0), t, move, t >= 0.4 && t < 1.0 ? 'lay' : shush ? 'shush' : 'idle', shush ? span(t, 2.0, 2.5) : lay);
    drawTrapTop(g, trap, t, move);
    if (t >= 1.0 && t < 2.15) for (const y of [-6, 16]) page(g, 84 - 46 * span(t, 1.0, 2.15), y, Math.PI, t, move);
  },
  deputy(g, t, move) {   // one enemy is called out, stared down and beaten
    const me = at(-30, 0), foe = { ...at(34, 0), r: 15 };
    const act = t < 0.3 ? 'idle' : t < 0.9 ? 'call' : t < 2.1 ? 'stare' : t < 2.7 ? 'draw' : 'cheer';
    figure(g, 'deputy', me, t, move, act, act === 'call' ? span(t, 0.3, 0.9) : act === 'stare' ? span(t, 0.9, 2.1) : span(t, 2.1, 2.7));
    if (t < 2.75) drawHurled(g, foe.x, foe.y, -DOWN, t, move, 2.3);
    if (act === 'call') drawCalledOut(g, foe, { k: span(t, 0.3, 0.9), t, motion: move });
    if (t >= 0.9) drawDuelist(g, foe, { state: t < 2.1 ? 'stare' : t < 2.7 ? 'draw' : 'beaten', k: t < 2.7 ? span(t, 0.9, 2.1) : span(t, 2.7, 3.5), t, motion: move, foe: me });
    if (t >= 2.4 && t < 2.75) page(g, -14 + 48 * span(t, 2.4, 2.75), 0, 0, t, move, 1.2);
  },
};

// ---------------------------------------------------------------- the screen
let open = null;
export const newsOpen = () => !!open;
export function closeNews() {
  if (!open) return;
  cancelAnimationFrame(open.raf); removeEventListener('keydown', open.key); open.el.remove(); open = null; dropDetail();
}

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

/** What to say under the name: hearts and speed, only where they differ from the Book Courier's. */
export function differences({ hearts, courierHearts, speed }) {
  const out = [];
  if (hearts !== courierHearts) out.push(`${hearts} hearts (Courier ${courierHearts})`);
  const pct = Math.round((speed - 1) * 100);
  if (pct) out.push(`${Math.abs(pct)}% ${pct > 0 ? 'faster' : 'slower'}`);
  return out.join(' · ');
}

/** o = { id, name, line, hearts, courierHearts, speed, onPlay(), onLater() }. A thrown drawing error goes to the caller. */
export function showNewLibrarian(o) {
  closeNews();
  const root = el('div'), canvas = el('canvas'), stage = el('div', 'nl-stage'), text = el('div', 'nl-text');
  root.id = 'newLib'; root.dataset.who = o.id; canvas.setAttribute('aria-hidden', 'true');
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', `New librarian: ${o.name}. ${o.line}`);
  const diff = differences(o), play = el('button', 'primary nl-play', `Play as ${o.name} next`), later = el('button', 'nl-later', 'Later'), row = el('div', 'nl-buttons');
  play.type = later.type = 'button';
  row.append(play, later);
  text.append(el('h2', '', 'New librarian!'), el('p', 'nl-name', o.name));
  if (diff) text.append(el('p', 'nl-diff', diff));
  text.append(el('p', 'nl-line', o.line), row, el('p', 'nl-hint', 'Choose who works tonight before each shift.'));
  root.append(canvas, stage, text);
  document.body.append(root);

  const from = performance.now(), armed = () => performance.now() - from >= ARM_MS;
  const press = (fn) => (e) => { e.stopPropagation(); if (armed()) fn(); };
  play.addEventListener('click', press(o.onPlay));
  later.addEventListener('click', press(o.onLater));
  const key = (e) => { if (e.code === 'Escape') { e.preventDefault(); if (armed()) o.onLater(); } };
  addEventListener('keydown', key);
  open = { el: root, key, raf: 0 };

  const draw = () => {
    if (open?.el !== root) return;
    open.raf = requestAnimationFrame(draw);
    const W = vw(), H = vh(), d = Math.min(3, window.devicePixelRatio || 1);
    if (!W || !H) return;
    const safe = insets(), k = Math.max(0.78, Math.min(1.5, Math.min(W / 844, H / 390)));
    root.style.setProperty('--k', String(k));
    root.style.padding = `${safe.t}px ${safe.r}px ${safe.b}px ${safe.l}px`;
    if (canvas.width !== Math.round(W * d) || canvas.height !== Math.round(H * d)) { canvas.width = Math.round(W * d); canvas.height = Math.round(H * d); }
    if (armed()) root.classList.add('nl-armed');
    const move = motion(), age = (performance.now() - from) / 1000, t = move ? age % LOOP[o.id] : STILL_AT[o.id];
    // offsets, not getBoundingClientRect: the page is turned in portrait
    const cx = stage.offsetLeft + stage.offsetWidth / 2, cy = stage.offsetTop + stage.offsetHeight / 2;
    const s = Math.min(stage.offsetWidth / 125, stage.offsetHeight / 130) * (move ? 0.7 + 0.3 * (1 - (1 - clamp01(age / 0.35)) ** 3) : 1);
    const g = canvas.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0); backdrop(g, W, H, cx, cy, s);
    g.save(); g.translate(cx, cy); g.scale(s, s);
    inDetail(s * d, () => unturned(() => MOVE[o.id](g, t, move)));
    g.restore();
  };
  try { draw(); } catch (e) { closeNews(); throw e; }
  play.focus({ preventScroll: true });
}

/** Night blue with gold rays, as behind the won portrait (end-screen.js), and a pool of lamp light to stand in. */
function backdrop(g, W, H, cx, cy, s) {
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#24508f'); q.addColorStop(1, '#5b8fc9'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const r = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6); r.addColorStop(0, 'rgba(255,214,120,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,236,170,.2)';
  const far = W + H;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - 0.12) * far, cy + Math.sin(a - 0.12) * far); g.lineTo(cx + Math.cos(a + 0.12) * far, cy + Math.sin(a + 0.12) * far); g.fill(); }
  g.fillStyle = 'rgba(255,244,216,.85)'; g.beginPath(); g.ellipse(cx, cy + 4 * s, 62 * s, 46 * s, 0, 0, 6.283); g.fill();
}
