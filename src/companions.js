// What fights beside you: the orbiting books and the Library Cat. Moved out of main.js unchanged.
import { ORBIT_DAMAGE, ORBIT_RING } from './upgrades.js';
import { applyInk } from './status.js';
import { PLAYER } from './palette.js';
import { game, player, stats, enemies, cats, rings, sound, orbitRest, orbitCalm, orbiterPositions, ORBIT_SCALE } from './state.js';
import { burst, hideHitFx } from './effects.js';
import { sim } from './sim.js';
import { mech } from './mechanics.js';
import { lookOrbitHit, lookPounce } from './looks-live.js';

export const ORBIT_RADIUS = ORBIT_RING[0], ORBIT_REHIT = 0.18, ORBIT_KNOCK = 90, ORBIT_CRIT_MAX = 2.5;   // (ORBIT_SCALE, ORBIT_SPIN: state.js)
export function updateOrbiters(dt) {
  if (!stats.orbiters || game.state === 'dying') return;
  for (let i = 0; i < orbitRest.length; i++) orbitRest[i] = Math.max(0, orbitRest[i] - dt);
  const calm = !!mech.calm?.();
  orbitCalm.k = Math.max(0, Math.min(1, orbitCalm.k + (calm ? dt : -dt) * 3));
  if (calm) return;
  for (const o of orbiterPositions()) {
    for (const e of enemies) {
      if (e.dead || e.orbitHit > 0) continue;
      if ((e.x - o.x) ** 2 + (e.y - o.y) ** 2 < (e.r + 8 * ORBIT_SCALE / 1.1) ** 2) {
        e.orbitHit = ORBIT_REHIT;
        const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy) || 1;
        // Crits use your crit chance but never more than x2.5 (Bibliography doesn't apply, and no Annotated splash).
        const crit = Math.random() < sim.critChance();
        const dmg = stats.damage * ORBIT_DAMAGE * stats.orbitDmg * (crit ? Math.min(stats.critMult, ORBIT_CRIT_MAX) : 1);
        sim.damageEnemy(e, dmg, (dx / d) * ORBIT_KNOCK, (dy / d) * ORBIT_KNOCK, crit, 'orbit');
        if (lookOrbitHit(o.x, o.y, e, crit)) hideHitFx();
        sim.onBookHit(e, stats.damage * ORBIT_DAMAGE * stats.orbitDmg, 'orbit');
      }
    }
  }
}

// Library Cat (v1.15.0): pounces on the nearest enemy (ignores line of sight, it's a cat). Level 1: 2x damage every 1.6 s;
// level 2: 30% more often and 50% harder; level 3: the pounce hits everything nearby. Stray Colony: a second cat, and pounces stun
// (never bosses or elites; a normal enemy can be stunned once per 3 s).
const CAT_RANGE = 380, CAT_LEAP = 0.28, CAT_AREA = 70, CAT_STUN = 0.6, CAT_STUN_CD = 3;
export function updateCats(dt) {
  if (!stats.catLvl || game.state === 'dying') { if (cats.length) cats.length = 0; return; }
  const want = stats.colony ? 2 : 1, lvl = stats.catLvl;
  while (cats.length < want) { const i = cats.length; cats.push({ x: player.x, y: player.y, i, cd: 0.5 + i * 0.8, leap: 0, from: null, tx: 0, ty: 0, target: null, face: 1, hop: 0 }); }
  const cd = 1.6 / (lvl >= 2 ? 1.3 : 1), dmg = stats.damage * 2 * (lvl >= 2 ? 1.5 : 1);
  const calm = !!mech.calm?.();
  for (const c of cats) {
    c.calm = calm;
    if (c.leap > 0 && calm) { c.leap = c.hop = 0; }
    if (c.leap > 0) {
      c.leap -= dt;
      const t = 1 - Math.max(0, c.leap) / CAT_LEAP;
      if (c.target && !c.target.dead) { c.tx = c.target.x; c.ty = c.target.y; }
      c.x = c.fx + (c.tx - c.fx) * t; c.y = c.fy + (c.ty - c.fy) * t; c.hop = Math.sin(t * Math.PI) * 22;
      c.face = c.tx >= c.fx ? 1 : -1;
      if (c.leap <= 0) { c.hop = 0; catLand(c, dmg, lvl); c.cd = cd; }
      continue;
    }
    // follow: sit a little behind the player (second cat on the other side)
    const side = c.i ? -1 : 1, hx = player.x - side * 26, hy = player.y + 14;
    const dx = hx - c.x, dy = hy - c.y, d = Math.hypot(dx, dy);
    if (d > 4) { const sp = Math.min(d * 6, 320) * dt; c.x += (dx / d) * sp; c.y += (dy / d) * sp; c.face = dx >= 0 ? 1 : -1; }
    c.cd = calm ? 0 : c.cd - dt;   // a calm cat only walks along, and is ready the moment it may pounce again
    if (calm) continue;
    if (c.cd <= 0 && game.state === 'playing') {
      const t = sim.nearestEnemy(player.x, player.y, CAT_RANGE);
      if (t) { c.target = t; c.fx = c.x; c.fy = c.y; c.tx = t.x; c.ty = t.y; c.leap = CAT_LEAP; }
      else c.cd = 0.2;
    }
  }
}
function catLand(c, dmg, lvl) {
  const hits = [];
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - c.tx, e.y - c.ty);
    if (e === c.target || (lvl >= 3 && d < CAT_AREA + e.r)) hits.push(e);
  }
  for (const e of hits) {
    const dx = e.x - c.fx, dy = e.y - c.fy, d = Math.hypot(dx, dy) || 1;
    sim.damageEnemy(e, dmg, (dx / d) * 140, (dy / d) * 140, false, 'cat');
    if (lookPounce(c.fx, c.fy, e)) hideHitFx();
    if (stats.inkyPaws && !e.dead) applyInk(e, dmg, stats.ink, stats.inkDur, 0);   // Inky Paws
    if (stats.colony && !e.dead && e.type !== 'boss' && !e.elite && game.time >= (e.catStunUntil || 0)) { e.stun = Math.max(e.stun || 0, CAT_STUN); e.catStunUntil = game.time + CAT_STUN_CD; }
  }
  burst(c.tx, c.ty, 6, [PLAYER.cat, PLAYER.catCollar], 110, 0.3);
  if (lvl >= 3) rings.push({ x: c.tx, y: c.ty, r: 4, max: CAT_AREA, speed: 300, friendly: true, life: 1, faint: true, color: '120,200,190' });
  sound.play('hit', 0.6);
}
