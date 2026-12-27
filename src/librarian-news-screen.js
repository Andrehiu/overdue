// The "New librarian!" screen: one rescued librarian at a time, large, with a small loop of their move, before the chapter's end screen. librarian-live.js
// says who and what; this only draws it and reports the two buttons. The canvas is a picture; the words and buttons are the page's own.
import { motion, insets } from './bookshelf.js';
import { vw, vh } from './state.js';
import { drawLibrarian, drawTrap, drawTrapTop, drawCalledOut, drawDuelist } from './art/librarians-2.js';
import { drawHiss, drawHissTop, drawSweep, drawSweepTop, drawHurled, drawWho } from './art/librarians.js';
import { drawFoe } from './art/menu-foes.js';
import { makeCourier, poseOf } from './courier-motion.js';
import { newLibrarian, TUNE } from './librarians.js';
import { inDetail, dropDetail } from './toon.js';
import { unturned } from './art/looks-turned.js';

/** Taps and keys count from here on: the screen arrives under a thumb that was still fighting. */
export const ARM_MS = 500;
const still = makeCourier();   // never moves
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const span = (t, a, b) => clamp01((t - a) / (b - a));

// ---------------------------------------------------------------- the four moves, in the small framed loop: room units, x -78..78, y -43..43
const FRAME = { w: 156, h: 86 };
const LOOP = { cat: 3.2, janitor: 3.4, archivist: 3.8, deputy: 3.8 };
const STILL_AT = { cat: 1.2, janitor: 0.92, archivist: 1.6, deputy: 1.5 };   // reduced motion: the moment that says it
const ME = 8;   // feet line, a little low: heads, hats and "YOU!" need the room above
function figure(g, who, p, t, move, act, k, extra = {}) {
  drawLibrarian(g, who, p, poseOf(still, 0, move), 0, false, 1, { ...newLibrarian(who, 1), act, k, t, motion: move, ...extra });
}
/** An enemy: the angry loose page, as on the lost-shift portrait. */
function foe(g, x, y, d, alpha = 1) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha; g.translate(x - 13, y - 17); drawFoe(g, 'slip', 26, 34, d); g.restore();
}
const shrunk = (g, x, y, z, draw) => { g.save(); g.translate(x, y); g.scale(z, z); g.translate(-x, -y); draw(); g.restore(); };   // effects made for a whole room, fitted to the frame
const MOVE = {
  cat(g, t, move, d) {   // DASH in, a crouch, the hiss: the enemy turns and flees
    const dash = span(t, 0.2, 0.7), p = { x: -50 + 40 * dash, y: ME };
    const act = t < 0.2 ? 'idle' : t < 0.7 ? 'dash' : t < 0.95 ? 'hiss-windup' : t < 1.75 ? 'hiss' : 'idle';
    const k = act === 'dash' ? dash : act === 'hiss-windup' ? span(t, 0.7, 0.95) : span(t, 0.95, 1.75);
    const hiss = act === 'hiss' || act === 'hiss-windup', f = { act, k, t, motion: move, reach: TUNE.cat.reach };
    if (hiss) shrunk(g, p.x, p.y, 0.46, () => drawHiss(g, p, f));
    figure(g, 'cat', p, t, move, act, k);
    if (hiss) shrunk(g, p.x, p.y, 0.46, () => drawHissTop(g, p, f));
    const flee = span(t, 1.0, 1.9);
    foe(g, 64 - 38 * span(t, 0, 0.95) + 36 * flee, ME - 4, d, 1 - span(t, 2.3, 2.8));
  },
  janitor(g, t, move, d) {   // the mop catches pages, then the bucket goes back at whoever threw them
    const c = TUNE.janitor, p = { x: -30, y: ME }, sweeping = t >= 0.75 && t < 1.15, k = span(t, 0.75, 1.15), hurling = t >= 1.8 && t < 2.3;
    const f = { angle: 0, k, half: c.half, reach: 39 };
    foe(g, 62, ME - 4, d, 1 - span(t, 2.55, 2.85));
    if (sweeping) drawSweep(g, p, f);
    figure(g, 'janitor', p, t, move, sweeping ? 'sweep' : hurling ? 'hurl' : 'idle', sweeping ? k : span(t, 1.8, 2.3), { angle: 0, half: c.half, reach: 39, bucket: t < 0.95 ? 0 : t < 1.8 ? 4 : 0 });
    if (sweeping) drawSweepTop(g, p, f);
    if (t < 0.95) for (const [y, lag] of [[-16, 0], [0, 9], [16, 4]]) drawHurled(g, 56 - 56 * span(t, 0, 0.95) + lag, ME + y, Math.PI, t, move);
    const out = span(t, 1.8 + 0.5 * c.release, 2.6);
    if (out > 0 && out < 1) for (let i = 0; i < c.fan; i++) { const a = (i - (c.fan - 1) / 2) * 0.22; drawHurled(g, p.x + 14 + Math.cos(a) * out * 74, ME + Math.sin(a) * out * 74, a, t, move); }
  },
  archivist(g, t, move, d) {   // a trap is laid; an enemy walks in; SHHH! sets it off
    const lay = span(t, 0.4, 1.0), shush = t >= 2.0 && t < 2.5;
    const state = t < 0.4 ? 'gone' : t < 1.0 ? 'lay' : t < 2.15 ? 'armed' : t < 3.0 ? 'burst' : 'gone';
    const trap = { x: 14, y: ME + 4, state, k: state === 'lay' ? lay : span(t, 2.15, 3.0) };
    shrunk(g, trap.x, trap.y, 0.7, () => drawTrap(g, trap, t, move));
    figure(g, 'archivist', { x: -46, y: ME }, t, move, t >= 0.4 && t < 1.0 ? 'lay' : shush ? 'shush' : 'idle', shush ? span(t, 2.0, 2.5) : lay);
    foe(g, 62 - 46 * span(t, 0.9, 2.1), ME - 4, d, 1 - span(t, 2.2, 2.5));
    shrunk(g, trap.x, trap.y, 0.7, () => drawTrapTop(g, trap, t, move));
  },
  deputy(g, t, move, d) {   // one enemy is called out, stared down and beaten
    const me = { x: -48, y: ME }, them = { x: 46, y: ME, r: 15 };
    const act = t < 0.3 ? 'idle' : t < 0.9 ? 'call' : t < 2.1 ? 'stare' : t < 2.7 ? 'draw' : 'cheer';
    figure(g, 'deputy', me, t, move, act, act === 'call' ? span(t, 0.3, 0.9) : act === 'stare' ? span(t, 0.9, 2.1) : span(t, 2.1, 2.7));
    foe(g, them.x, them.y - 2, d, 1 - span(t, 2.75, 3.1));
    if (act === 'call') shrunk(g, them.x, them.y, 0.75, () => drawCalledOut(g, them, { k: span(t, 0.3, 0.9), t, motion: move }));
    if (t >= 0.9) drawDuelist(g, them, { state: t < 2.1 ? 'stare' : t < 2.7 ? 'draw' : 'beaten', k: t < 2.7 ? span(t, 0.9, 2.1) : span(t, 2.7, 3.5), t, motion: move, foe: me });
    if (t >= 2.4 && t < 2.75) drawHurled(g, me.x + 18 + 68 * span(t, 2.4, 2.75), ME, 0, t, move, 1.2);
  },
};

/** The loop's window on the room: floor planks under a lamp, everything clipped to it. */
function room(g, x, y, w, h, s, d, paint) {
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, 12); g.clip();
  g.fillStyle = '#4a3226'; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(20,10,8,.55)'; g.lineWidth = Math.max(1, s);
  for (let i = 1; i < 6; i++) { const at = y + (h * i) / 6; g.beginPath(); g.moveTo(x, at); g.lineTo(x + w, at); g.stroke(); for (let q = (i % 2) * 0.17 + 0.2; q < 1; q += 0.42) { g.beginPath(); g.moveTo(x + w * q, at - h / 6); g.lineTo(x + w * q, at); g.stroke(); } }
  const lamp = g.createRadialGradient(x + w / 2, y + h / 2, 0, x + w / 2, y + h / 2, w * 0.6); lamp.addColorStop(0, 'rgba(255,214,140,.45)'); lamp.addColorStop(1, 'rgba(10,5,4,.45)'); g.fillStyle = lamp; g.fillRect(x, y, w, h);
  g.translate(x + w / 2, y + h / 2); g.scale(s, s);
  paint(s * d);
  g.restore();
  g.beginPath(); g.roundRect(x, y, w, h, 12); g.strokeStyle = '#140a08'; g.lineWidth = 3; g.stroke();
}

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

/** o = { id, name, line, cut, hearts, courierHearts, speed, onPlay(), onLater() }. A thrown drawing error goes to the caller. */
export function showNewLibrarian(o) {
  closeNews();
  const root = el('div'), canvas = el('canvas'), stage = el('div', 'nl-stage'), text = el('div', 'nl-text');
  root.id = 'newLib'; root.dataset.who = o.id; canvas.setAttribute('aria-hidden', 'true');
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', `New librarian: ${o.name}. ${o.line} ${o.cut || ''}`);
  const diff = differences(o), play = el('button', 'primary nl-play', `Play as ${o.name} next`), later = el('button', 'nl-later', 'Later'), row = el('div', 'nl-buttons');
  play.type = later.type = 'button';
  row.append(play, later);
  text.append(el('h2', '', 'New librarian!'), el('p', 'nl-name', o.name));
  if (diff) text.append(el('p', 'nl-diff', diff));
  const what = el('p', 'nl-line', o.line);
  if (o.cut) what.append(el('span', 'nl-cut', o.cut));
  text.append(what, row, el('p', 'nl-hint', 'Choose who works tonight before each shift.'));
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
    const sx = stage.offsetLeft, sy = stage.offsetTop, sw = stage.offsetWidth, sh = stage.offsetHeight;
    // the portrait is the hero: 60-65% of the height, with the move in its own window underneath
    const fh = Math.max(84, Math.min(170, H * 0.21)), fw = Math.min(fh * (FRAME.w / FRAME.h), sw - 16), fs = Math.min(fw / FRAME.w, fh / FRAME.h), gap = Math.max(4, H * 0.015);
    const side = Math.min(H * 0.63, sw * 0.92, sh - FRAME.h * fs - gap - 8);
    const top = sy + Math.max(4, (sh - side - gap - FRAME.h * fs) / 2), cx = sx + sw / 2, cy = top + side / 2;
    const fx = cx - (FRAME.w * fs) / 2, fy = top + side + gap;
    root.dataset.hero = (side / H).toFixed(2); root.dataset.frame = [fx - sx, fy - sy, FRAME.w * fs, FRAME.h * fs].map(Math.round).join(' ');
    const g = canvas.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0); backdrop(g, W, H, cx, cy, side / 2);
    const enter = move ? 0.8 + 0.2 * (1 - (1 - clamp01(age / 0.35)) ** 3) : 1, breathe = move ? Math.sin(age * 2.4) * 0.014 : 0, n = side * 0.94 * enter;
    g.save(); g.translate(cx, cy + n * 0.45); g.scale(1 - breathe * 0.5, 1 + breathe);   // breathes from the shoulders down: the bottom stays put
    drawWho(g, o.id, true, -n / 2, -n * 0.95, n, n, d); g.restore();
    room(g, fx, fy, FRAME.w * fs, FRAME.h * fs, fs, d, (px) => inDetail(px, () => unturned(() => MOVE[o.id](g, t, move, d))));
  };
  try { draw(); } catch (e) { closeNews(); throw e; }
  play.focus({ preventScroll: true });
}

/** Night blue with gold rays, as behind the won portrait (end-screen.js), and a round spotlight of radius r. */
function backdrop(g, W, H, cx, cy, r) {
  const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#24508f'); q.addColorStop(1, '#5b8fc9'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.6); glow.addColorStop(0, 'rgba(255,214,120,.55)'); glow.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,236,170,.2)';
  const far = W + H;
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a - 0.12) * far, cy + Math.sin(a - 0.12) * far); g.lineTo(cx + Math.cos(a + 0.12) * far, cy + Math.sin(a + 0.12) * far); g.fill(); }
  const spot = g.createRadialGradient(cx, cy, r * 0.3, cx, cy, r); spot.addColorStop(0, 'rgba(255,248,224,.97)'); spot.addColorStop(1, 'rgba(255,232,170,.8)');
  g.fillStyle = spot; g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill();
}
