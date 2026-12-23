// What every rogue author does with its body: the drift and the charge. Moved out of bosses.js unchanged (endless uses them too).
import { W, H } from './arena.js';
import { sound } from './state.js';
import { clamp } from './util.js';
import { setHazPat, radial } from './hazards.js';
import { shake, particle } from './effects.js';

/** Runs a wind-up or a charge; false when the author is doing neither. */
export function authorCharge(e, dt) {
  if (e.mode === 'windup') {
    e.x += (Math.random() - 0.5) * 3; e.y += (Math.random() - 0.5) * 3;
    if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = 0.75; e.cdx = Math.cos(e.cAim); e.cdy = Math.sin(e.cAim); sound.play('dash'); }
    return true;
  }
  if (e.mode === 'charge') {
    e.x += e.cdx * 430 * dt; e.y += e.cdy * 430 * dt;
    particle({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.4, max: 0.4, size: 14, color: '#6c3cff', drag: 0, rot: 0, vr: 0, shape: 'circ' });
    const hitWall = e.x < e.r || e.x > W - e.r || e.y < e.r || e.y > H - e.r;
    if (hitWall || e.modeT <= 0) {
      e.mode = 'idle'; e.modeT = 0;
      e.x = clamp(e.x, e.r, W - e.r); e.y = clamp(e.y, e.r, H - e.r);
      if (hitWall) { shake(0.6); sound.play('explode'); setHazPat('page:charge'); radial(e.x, e.y, 14, 170, 0); }
    }
    return true;
  }
  return false;
}

/** Drift to keep a menacing distance. */
export function authorDrift(e, dt, dx, dy, d) {
  const want = d > 220 ? 1 : d < 150 ? -1 : 0;
  e.x += ((dx / d) * want * e.speed + Math.cos(e.t * 0.7) * 30) * dt;
  e.y += ((dy / d) * want * e.speed + Math.sin(e.t * 0.9) * 20) * dt;
}
