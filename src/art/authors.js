// The rogue authors' looks (2.1). PLACEHOLDER until the art session's bindings land: today's book, and plain floor marks.
//   drawAuthor(ctx, e, env)       origin at the boss's centre; env = { look, white, book(ctx, e, look, white) = today's book, time, motion }
//   drawAuthorMarks(ctx, e, env)  room coordinates, after the lights; env = { time, motion }
import { TAU } from '../util.js';

const RED = '#ff4d5e';

export function drawAuthor(ctx, e, env) {
  const au = e.au;
  if (au?.under) {   // diving: nothing to see but the wake; closed: only the eye
    if (au.kind === 'author-horror') {
      ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.ellipse(0, 0, 19, 14, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 16, 11, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(Math.cos(env.look) * 6, Math.sin(env.look) * 4, 6, 0, TAU); ctx.fill();
    }
    return;
  }
  env.book(ctx, e, env.look, env.white);
}

export function drawAuthorMarks(ctx, e, env) {
  const au = e.au;
  if (!au?.marks.length) return;
  ctx.save(); ctx.lineCap = 'round';
  for (const m of au.marks) {
    if (m.type === 'line') {
      ctx.strokeStyle = RED; ctx.globalAlpha = 0.18 + 0.22 * m.k; ctx.lineWidth = m.w; ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x2, m.y2); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.lineWidth = 2; ctx.setLineDash([10, 8]); ctx.stroke(); ctx.setLineDash([]);
    } else if (m.type === 'wake') {
      ctx.strokeStyle = '#bff0e6'; ctx.globalAlpha = 0.75; ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) { const t = i / 2; ctx.beginPath(); ctx.ellipse(m.x + (m.x2 - m.x) * t, m.y + (m.y2 - m.y) * t, 8 + 8 * t, 4 + 4 * t, 0, 0, TAU); ctx.stroke(); }
    } else if (m.type === 'track' || m.type === 'ring') {   // a band: the clock's lap, the draft's rubbing out
      const rx = m.rx ?? m.r, ry = m.ry ?? m.r;
      ctx.strokeStyle = RED; ctx.globalAlpha = 0.1 + 0.14 * m.k; ctx.lineWidth = m.w; ctx.beginPath(); ctx.ellipse(m.x, m.y, rx, ry, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.9; ctx.lineWidth = 2; ctx.setLineDash([10, 8]);
      if (m.dir) ctx.lineDashOffset = -m.dir * ((env.time * 80) % 18);   // the dashes run the way it will ride
      ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
    } else {   // a circle: it fills as the warning runs out
      const water = m.type === 'splash' || m.type === 'sink';
      if (water) { ctx.fillStyle = 'rgba(96,196,160,0.35)'; ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.fill(); }
      ctx.fillStyle = ctx.strokeStyle = m.type === 'sink' ? '#bff0e6' : RED;
      ctx.globalAlpha = m.k >= 1 ? 0.55 : 0.2; ctx.beginPath(); ctx.arc(m.x, m.y, Math.max(1, m.r * m.k), 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.9; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, TAU); ctx.stroke();
      if (m.type === 'stamp') { ctx.fillStyle = '#ffd9d9'; ctx.font = 'bold 18px ui-monospace, Menlo, monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('DUE', m.x, m.y); }
    }
  }
  ctx.restore();
}
