// Wing 15's harbour as a mechanic (src/mechanics.js): the Harbourmaster's tells, under the pages and the lights. The boss itself is in src/bosses.js.
import { W } from './arena.js';
import { HM, wallPages } from './harbour.js';
import { game } from './state.js';
import { clamp, TAU } from './util.js';
import { addMechanic } from './mechanics.js';

/** The Harbourmaster's tells in world space: the wall's flashing line (gaps left open), anchor circles and the ram's red line. */
function drawHarbourTells(ctx) {
  const e = game.boss;
  if (!e || !e.harbour) return;
  const h = e.h;
  if (h.wall) {
    const k = h.wall.t / HM.wall.tell, xs = wallPages(h.wall.plan, W);
    ctx.fillStyle = `rgba(255,90,100,${0.15 + 0.3 * k * (0.6 + 0.4 * Math.sin(h.wall.t * 40))})`;
    for (const x of xs) ctx.fillRect(x - 3, h.wall.y - 3, 6, 6);
    ctx.strokeStyle = `rgba(255,120,130,${0.12 + 0.2 * k})`; ctx.lineWidth = 2; ctx.beginPath();
    for (const g of h.wall.plan.gaps) { ctx.moveTo(g.c - g.w / 2, h.wall.y); ctx.lineTo(g.c - g.w / 2, h.wall.y + h.wall.dy * 40); ctx.moveTo(g.c + g.w / 2, h.wall.y); ctx.lineTo(g.c + g.w / 2, h.wall.y + h.wall.dy * 40); }
    ctx.stroke();
  }
  for (const a of h.anchors) {
    const k = clamp(a.t / HM.anchor.delay, 0, 1);
    ctx.strokeStyle = `rgba(255,50,60,${0.5 + 0.4 * k})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(a.x, a.y, HM.anchor.r, 0, TAU); ctx.stroke();
    ctx.fillStyle = `rgba(255,50,60,${0.1 + 0.3 * k})`; ctx.beginPath(); ctx.arc(a.x, a.y, HM.anchor.r * k, 0, TAU); ctx.fill();
  }
  if (h.mode === 'windup') { ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + Math.cos(h.cAim) * 700, e.y + Math.sin(h.cAim) * 700); ctx.stroke(); }
}

addMechanic('harbour', { drawTells: drawHarbourTells });
