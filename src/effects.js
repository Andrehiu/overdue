// Effects helpers: shake, lights, floating text, particles, hit feedback. Moved out of main.js unchanged.
import { W, PORTRAIT } from './arena.js';
import { game, settings, flashes, texts, particles, HITFX, uiK } from './state.js';
import { clamp, TAU } from './util.js';
import { readable } from './roomtext.js';

export function shake(a) { if (settings.motion) game.trauma = Math.min(1, game.trauma + a); }
// Effect budget: big moments (boss, Masterworks, deaths) always show; routine flashes are capped
// so a screen full of perks doesn't drown the player in bloom.
export function addLight(x, y, r, life, color = null, big = false) {
  if (!big && flashes.length >= 10) return;
  flashes.push({ x, y, r, life, max: life, color });
}
export function floatText(x, y, text, color = '#fff', size = 14, life = 0.8) {
  const px = readable(size * uiK), side = Math.min(W / 2, Math.max(70, String(text).length * px * 0.31 + 8));   // a long line stays inside the room
  texts.push({ x: clamp(x, side, W - side), y: Math.max(y, (game.boss && PORTRAIT ? 120 : 78) * uiK), text, color, size: px, life, max: life, vy: -40 });
}
export function particle(p) { if (particles.length < 220) particles.push(p); }   // v1.15.0: 320 -> 220 (canvas raster is the late-game cost)
export function burst(x, y, n, colors, speed = 160, life = 0.6, shape = 'sq') {
  if (particles.length > 110) n = Math.ceil(n * (particles.length > 170 ? 0.25 : 0.5));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7);
    particle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.5 + Math.random() * 0.5), max: life,
      size: 2 + Math.random() * 3, color: colors[(Math.random() * colors.length) | 0], drag: 3, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, shape });
  }
}
// v1.24.0 hit feedback: one fixed pool of 40 slots (a ring 6 -> 22 px over 120 ms, or a page scrap). No allocation per hit; a full pool just skips the effect.
export function hitFxSlot() { for (let i = 0; i < HITFX.length; i++) if (!HITFX[i].on) return HITFX[i]; return null; }
const lastFx = [];
/** A build look draws the last hit itself: keep its slots (same pool, same random numbers), don't draw them. */
export function hideHitFx() { for (const q of lastFx) q.hide = true; lastFx.length = 0; }
export function hitFx(x, y) {
  let q = hitFxSlot();
  lastFx.length = 0;
  if (q) { lastFx.push(q); q.hide = false; q.on = true; q.ring = true; q.x = x; q.y = y; q.vx = q.vy = 0; q.life = q.max = 0.12; q.rot = q.vr = 0; }
  for (let i = 0; i < 3; i++) {
    q = hitFxSlot(); if (!q) return;
    const a = Math.random() * TAU, sp = 70 + Math.random() * 90;
    lastFx.push(q); q.hide = false; q.on = true; q.ring = false; q.x = x; q.y = y; q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; q.life = q.max = 0.4; q.rot = Math.random() * TAU; q.vr = (Math.random() - 0.5) * 12;
  }
}
export function updateHitFx(dt) {
  const d = Math.exp(-3 * dt);
  for (let i = 0; i < HITFX.length; i++) {
    const q = HITFX[i]; if (!q.on) continue;
    if ((q.life -= dt) <= 0) { q.on = false; continue; }
    if (!q.ring) { q.vx *= d; q.vy *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
  }
}
export function pages(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = 60 + Math.random() * 140;
    particle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.9, max: 0.9, size: 5, color: '#f3ead2', drag: 2.5, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10, shape: 'page' });
  }
}
