// Effects pass prototype (v1.28.0, behind ?fx=new): signature looks for Bouncy Bookmark, Spine Breaker and Leaky Pen that grow with
// perk level, plus a Masterwork unlock moment. Everything here is gated by FX_NEW (state.js), so with the flag off nothing runs or draws.
// Rules: enemies stay readable (floor effects sit UNDER enemies, the rest are strokes, small or very faint), no new lights,
// particles go through the shared 220 cap, and every pool is fixed-size.
import { FX_NEW, game, settings, particles, enemies, player } from './state.js';
import { PLAYER } from './palette.js';
import { TAU, clamp } from './util.js';

export const FX = FX_NEW;
const lvl = (id) => game.owned[id] || 0;
const OS_REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;   // read once at load
const calm = () => !settings.motion || OS_REDUCED;   // reduced motion: no nudge, no ring, still drips

const sparks = [];   // bounce sparks (cap 16)
const puffs = [];    // floor dust puffs + ink splash rings (cap 10)
const stains = [];   // ink stains on the floor (cap 24)
let unlock = null;   // Masterwork moment: { icon, t }
let hooks = { shake() {} };
let nudgeT = 0;

export function fxBind(h) { hooks = h; }
export function fxClear() { sparks.length = puffs.length = stains.length = 0; unlock = null; nudgeT = 0; }

// ---- Bouncy Bookmark: L2 a spark at each bounce; Infinite Bookmark: gold speed streak that grows with each bounce
export function fxBounce(b) {
  b.bn = (b.bn || 0) + 1;
  if (lvl('bookmark') >= 2 && sparks.length < 16) sparks.push({ x: b.x, y: b.y, life: 0.2 });
}
export function fxStreak(ctx, b) {
  if (!b.bn || !lvl('m_infinite')) return;
  const sp = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / sp, uy = b.vy / sp, len = Math.min(64, 12 + 11 * b.bn);
  ctx.lineCap = 'round'; ctx.strokeStyle = PLAYER.ribbon;
  for (let i = 0; i < 3; i++) {   // three segments instead of a gradient: no allocation per book per frame
    ctx.globalAlpha = 0.8 - i * 0.25; ctx.lineWidth = 5 - i;
    ctx.beginPath(); ctx.moveTo(b.x - ux * (len * i) / 3, b.y - uy * (len * i) / 3); ctx.lineTo(b.x - ux * (len * (i + 1)) / 3, b.y - uy * (len * (i + 1)) / 3); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

// ---- Spine Breaker: L1 dust puff the size of the burst, L2 paper shards, Demolition a bigger shard ring + a tiny camera nudge
export function fxShelf(x, y, r) {
  const L = lvl('spinebreaker'); if (!L) return;
  if (puffs.length < 10) puffs.push({ x, y, r, life: 0.38, max: 0.38, kind: 'dust' });
  if (L < 2 || particles.length > 150) return;
  const demo = !!lvl('m_demolition'), n = demo ? 14 : 6, off = Math.random() * TAU;
  for (let i = 0; i < n; i++) {
    const a = demo ? off + (i / n) * TAU : Math.random() * TAU, s = (demo ? 230 : 150) * (0.7 + Math.random() * 0.3);
    if (particles.length < 220) particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.55, max: 0.55, size: demo ? 4.5 : 3.5, color: i % 2 ? '#efe3c4' : '#b99b68', drag: 3.2, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 14, shape: 'page' });
  }
  if (demo && !calm() && game.time - nudgeT > 0.25) { nudgeT = game.time; hooks.shake(0.3); }
}

// ---- Leaky Pen: stains under inked enemies (fade ~2 s, cap 24); Indelible: a splash ring + flung drops on death
export function fxInkTick(dt) {
  if (!lvl('leakypen')) return;
  for (const e of enemies) {
    if (!(e.inkT > 0) || e.dead) continue;
    if ((e.fxT = (e.fxT ?? Math.random() * 0.4) - dt) > 0) continue;
    e.fxT = 0.45 + Math.random() * 0.25;
    if (stains.length < 24) stains.push({ x: e.x + (Math.random() - 0.5) * e.r, y: e.y + e.r * 0.55 + Math.random() * 4, r: 3 + Math.random() * 3, life: 2, max: 2 });
  }
}
export function fxInked(ctx, e) {   // darken a little + 1-3 drops by stack count
  const n = clamp(e.inkStacks || 1, 1, 3), t = calm() ? 0.3 : game.time;
  ctx.globalAlpha = 0.1 + 0.04 * n; ctx.fillStyle = '#1d0c44';   // at most 0.22: the body stays readable
  ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.92, 0, TAU); ctx.fill();
  for (let i = 0; i < n; i++) {
    const ph = calm() ? 0.3 : (t * 0.9 + i * 0.37) % 1, x = e.x + (i - (n - 1) / 2) * e.r * 0.55, y = e.y + e.r * 0.45 + ph * e.r * 0.9, rad = 2.6 * (1 - ph * 0.35);
    ctx.globalAlpha = 1 - ph * 0.8;
    ctx.fillStyle = PLAYER.ink; ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
    ctx.fillStyle = PLAYER.inkRim; ctx.fillRect(x - rad * 0.5, y - rad * 0.6, 1.2, 1.2);
  }
  ctx.globalAlpha = 1;
}
export function fxInkSplash(x, y, radius) {
  if (puffs.length < 10) puffs.push({ x, y, r: radius, life: 0.45, max: 0.45, kind: 'splash' });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.random() * 0.4, s = 120 + Math.random() * 60;
    if (particles.length < 220) particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5, max: 0.5, size: 4, color: PLAYER.ink, drag: 3, rot: 0, vr: 0, shape: 'circ' });
    if (stains.length < 24 && i % 2) stains.push({ x: x + Math.cos(a) * radius * 0.5, y: y + Math.sin(a) * radius * 0.5, r: 4 + Math.random() * 3, life: 2, max: 2 });
  }
}

// ---- Masterwork unlock moment: ~0.6 s ring + the perk icon pops over the player (no pause, no flash)
export function fxUnlock(icon) { unlock = { icon, t: 0 }; }

export function fxUpdate(dt) {
  for (let i = sparks.length - 1; i >= 0; i--) if ((sparks[i].life -= dt) <= 0) sparks.splice(i, 1);
  for (let i = puffs.length - 1; i >= 0; i--) if ((puffs[i].life -= dt) <= 0) puffs.splice(i, 1);
  for (let i = stains.length - 1; i >= 0; i--) if ((stains[i].life -= dt) <= 0) stains.splice(i, 1);
  if (unlock && (unlock.t += dt) > 0.6) unlock = null;
  fxInkTick(dt);
}

// Under the enemies (floor decals)
export function fxDrawFloor(ctx) {
  for (const s of stains) { ctx.globalAlpha = 0.5 * (s.life / s.max); ctx.fillStyle = '#4a2a8c'; ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r * 1.3, s.r * 0.8, 0, 0, TAU); ctx.fill(); }
  for (const p of puffs) {
    if (p.kind !== 'dust') continue;
    const k = 1 - p.life / p.max;
    ctx.globalAlpha = 0.28 * (1 - k); ctx.fillStyle = '#d9c9a3';
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.6 + 0.4 * k), 0, TAU); ctx.fill();
    ctx.globalAlpha = 0.4 * (1 - k); ctx.strokeStyle = '#efe3c4'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
// With the particles (strokes and small shapes only)
export function fxDrawWorld(ctx) {
  for (const p of puffs) {
    if (p.kind !== 'splash') continue;
    const k = 1 - p.life / p.max;
    ctx.globalAlpha = 0.85 * (1 - k); ctx.strokeStyle = PLAYER.ink; ctx.lineWidth = 5 * (1 - k) + 1;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.3 + 0.7 * k), 0, TAU); ctx.stroke();
  }
  for (const s of sparks) {   // four-point gold star
    const k = s.life / 0.2, r = 4 + 7 * (1 - k);
    ctx.globalAlpha = k; ctx.fillStyle = '#fff3b0';
    ctx.beginPath(); ctx.moveTo(s.x, s.y - r); ctx.lineTo(s.x + r * 0.28, s.y - r * 0.28); ctx.lineTo(s.x + r, s.y); ctx.lineTo(s.x + r * 0.28, s.y + r * 0.28);
    ctx.lineTo(s.x, s.y + r); ctx.lineTo(s.x - r * 0.28, s.y + r * 0.28); ctx.lineTo(s.x - r, s.y); ctx.lineTo(s.x - r * 0.28, s.y - r * 0.28); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
// Above the dark overlay, so the moment reads in a dim room (lighting itself is untouched)
export function fxDrawTop(ctx) {
  if (!unlock) return;
  const k = unlock.t / 0.6, c = calm();
  if (!c) { ctx.globalAlpha = 1 - k; ctx.strokeStyle = PLAYER.ribbon; ctx.lineWidth = 7 * (1 - k) + 1.5; ctx.beginPath(); ctx.arc(player.x, player.y, 14 + 46 * k, 0, TAU); ctx.stroke(); }
  const pop = c ? 1 : k < 0.25 ? 0.5 + 2 * (k / 0.25) * 0.6 : 1.1 - 0.1 * ((k - 0.25) / 0.75), y = player.y - 34 - (c ? 0 : 14 * k);
  ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
  ctx.font = `${Math.round(26 * pop)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(unlock.icon, player.x, y);
  ctx.globalAlpha = 1;
}
