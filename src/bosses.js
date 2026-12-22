// Bosses: creation and AI. Moved out of main.js unchanged. A new boss is one addBoss() call (src/monsters.js) from its own file
// ({ spawnAt, init?, intro, step, phase?, draw, tell? }); a wing picks it with `boss: '<kind>'`.
import { W, H, CELL } from './arena.js';
import { HM, newHarbour, harbourStep, harbourPhase, wallPages, contactRadius, laneYs } from './harbour.js';
import { game, player, arena, enemies, telegraphs, content, sound, isStory, wingDef, BOSS_TRANS } from './state.js';
import { clamp, hashString, TAU } from './util.js';
import { BOSSES, addMonster, addBoss } from './monsters.js';
import { spawnPoint } from './nav.js';
import { setHazPat, shootHazard, fan, radial } from './hazards.js';
import { shake, particle, floatText, burst } from './effects.js';
import { makeEnemy } from './enemies.js';
import { sim } from './sim.js';
import './boss-editor.js';

const pickAuthor = () => {
  const a = content.authors && content.authors.length ? content.authors[(Math.random() * content.authors.length) | 0] : null;
  return (a && a.name) || 'The Anonymous Author';
};
/** Which boss this room gets: the harbour room has the Harbourmaster, else the wing's `boss`, else a rogue author. */
export const bossKind = () => (arena.shape === 'harbour' ? 'harbourmaster' : (isStory() && BOSSES[wingDef().boss] && wingDef().boss !== 'harbourmaster' && wingDef().boss) || 'author');
export function spawnBoss(x, y) {
  const hp = game.diff ? game.diff.bossHp : 110 + game.wave * 22;
  const kind = bossKind(), name = pickAuthor(), hue = hashString(name) % 360;
  const e = makeEnemy('boss', x, y, { hp, maxHp: hp, name, atkT: 2, spiral: 0, summonT: 6, mode: 'idle', modeT: 0, tier: game.diff ? game.diff.bossTier : 0,
    cover: `hsl(${hue} 45% 30%)`, spineCol: `hsl(${hue} 50% 16%)`, iris: `hsl(${(hue + 180) % 360} 75% 60%)`,
    glow: `hsla(${hue}, 80%, 60%, 1)`, bar: `hsl(${hue} 65% 55%)` });
  e.bossKind = kind; BOSSES[kind].init?.(e);
  game.boss = e;
  const [title, sub] = BOSSES[kind].intro(e);
  sim.banner(title, sub, undefined, true);
  if (isStory()) floatText(x, y + 60, `${e.name}: ${wingDef().taunt}`, '#ffe9a8', 13, 2.5);
  sound.play('boss'); sound.setIntensity(2);
  shake(0.7);
}

function harbourInit(e) {
  e.harbour = true; e.name = 'The Harbourmaster'; e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * HM.hpMult)); e.r = Math.round(e.r * HM.scale); e.h = newHarbour(W, H, CELL); e.x = e.h.x; e.y = e.h.y; e.cr = 0;
  e.bar = '#e0344a'; e.glow = 'hsla(350, 80%, 60%, 1)';
}
const HM_RNG = { next: Math.random, chance: (p) => Math.random() < p };
/** v1.17.0: the Harbourmaster. Timers and geometry live in src/harbour.js; this runs its events: pages, boats, anchors. */
function harbourStepAI(e, dt, phase) {
  const h = e.h;
  const boats = enemies.reduce((n, x) => n + (x.type === 'boat' && !x.dead ? 1 : 0), 0) + telegraphs.reduce((n, t) => n + (t.type === 'boat' ? 1 : 0), 0);
  h.x = e.x; h.y = e.y;
  const ev = harbourStep(h, dt, { phase, W, H, cell: CELL, r: e.r, player, boats, rng: HM_RNG, hold: game.bannerT > 0 });
  e.x = h.x; e.y = h.y; e.mode = h.mode; e.cr = contactRadius(h, e.r);
  for (const v of ev) {
    if (v.type === 'wallTell' || v.type === 'ramWindup') sound.play('spawn');
    else if (v.type === 'wallFire') { setHazPat('page:wall'); for (const x of wallPages(v.plan, W)) shootHazard(x, v.y, v.dy > 0 ? Math.PI / 2 : -Math.PI / 2, HM.wall.speed); sound.play('shoot'); }
    else if (v.type === 'boats') for (const b of v.list) telegraphs.push({ type: 'boat', x: b.x, y: b.y, t: 0, dur: 0.85, elite: false });
    else if (v.type === 'anchor') sound.play('dash');
    else if (v.type === 'anchorLand') {
      shake(0.3); sound.play('explode'); burst(v.x, v.y, 18, ['#ff6b6b', '#fff'], 180, 0.5);
      if (Math.hypot(player.x - v.x, player.y - v.y) < HM.anchor.r + player.r - 4) sim.hurtPlayer(v.x, v.y, 'boss:anchor');
      setHazPat('page:anchor'); radial(v.x, v.y, HM.anchor.pages, HM.anchor.speed, Math.random() * TAU);
    }
    else if (v.type === 'ramGo') sound.play('dash');
    else if (v.type === 'ramSide') { setHazPat('page:broadside'); shootHazard(v.x + v.nx * e.r * 0.6, v.y + v.ny * e.r * 0.6, Math.atan2(v.ny, v.nx), 200); }
    else if (v.type === 'ramEnd' && v.wall) { shake(0.5); sound.play('explode'); }
  }
}

function bossAI(e, dt) {
  if (BOSSES[e.bossKind]?.ownPhases) { BOSSES[e.bossKind].step(e, dt); return; }   // the Night Editor changes phase by its own rules
  const frac = e.hp / e.maxHp;
  const phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
  if (phase !== e.phase && !BOSSES[e.bossKind]?.noPhases) {
    if (e.phase) {
      // Phase change: the player keeps full control. The boss transforms for BOSS_TRANS seconds (no attacks, no contact damage, can't be hit);
      // the PHASE label is a small non-blocking tag, not the big screen-centre banner.
      e.trans = BOSS_TRANS; e.mode = 'idle'; e.modeT = 0; e.atkT = Math.max(e.atkT, 0.6);
      BOSSES[e.bossKind || 'author'].phase?.(e, phase);
      game.phaseTag = { text: `PHASE ${phase}`, t: 1.1 };
      shake(0.2); sound.play('boss');
    }
    e.phase = phase;
  }
  if (e.trans > 0) { e.trans = Math.max(0, e.trans - dt); return; }
  BOSSES[e.bossKind || 'author'].step(e, dt, phase);
}
/** A rogue author: fans, spirals and charges, one pattern per health phase. */
function authorStepAI(e, dt, phase) {
  const p = player;
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  const aim = Math.atan2(dy, dx);
  e.modeT -= dt;
  if (e.mode === 'windup') {
    e.x += (Math.random() - 0.5) * 3; e.y += (Math.random() - 0.5) * 3;
    if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = 0.75; e.cdx = Math.cos(e.cAim); e.cdy = Math.sin(e.cAim); sound.play('dash'); }
    return;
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
    return;
  }
  // Drift to keep a menacing distance
  const want = d > 220 ? 1 : d < 150 ? -1 : 0;
  e.x += ((dx / d) * want * e.speed + Math.cos(e.t * 0.7) * 30) * dt;
  e.y += ((dy / d) * want * e.speed + Math.sin(e.t * 0.9) * 20) * dt;
  e.atkT -= dt;
  // Story bosses learn a pattern every 3 wings (tier 0..3): wider fans, more spiral arms, elite summons.
  const tier = e.tier || 0;
  if (phase === 1 && e.atkT <= 0) { e.atkT = 1.25; setHazPat('page:fan'); fan(e.x, e.y, aim, tier >= 1 ? 7 : 5, 0.22, 210); }
  if (phase === 2) {
    e.spiral += dt * 2.3;
    const arms = tier >= 2 ? [0, TAU / 3, (2 * TAU) / 3] : [0, Math.PI];
    if (e.atkT <= 0) { e.atkT = tier >= 2 ? 0.17 : 0.14; setHazPat('page:spiral'); for (const o of arms) shootHazard(e.x, e.y, e.spiral + o, 165); }
    e.summonT -= dt;
    if (e.summonT <= 0) {
      e.summonT = 7;
      for (let i = 0; i < 3; i++) telegraphs.push({ type: tier >= 3 ? 'notice' : 'bunny', ...spawnPoint(), t: 0, dur: 0.85, elite: tier >= 3 && i === 0 });
    }
  }
  if (phase === 3) {
    if (e.atkT <= 0) {
      if (Math.random() < 0.5) { e.mode = 'windup'; e.modeT = 0.6; e.cAim = aim; e.atkT = tier >= 1 ? 1.9 : 2.2; }
      else { e.atkT = 1.4; setHazPat('page:radial'); radial(e.x, e.y, tier >= 1 ? 22 : 18, 190, e.t); fan(e.x, e.y, aim, tier >= 2 ? 5 : 3, 0.15, 260); }
    }
  }
}

addMonster('boss', { def: { r: 40, hp: 1, speed: 60, score: 2000 }, step: bossAI });
addBoss('author', { spawnAt: () => ({ x: W / 2, y: 130 }), intro: (e) => ['ROGUE AUTHOR', e.name], step: authorStepAI });
addBoss('harbourmaster', { spawnAt: () => ({ x: W / 2, y: laneYs(H, CELL)[0] + 40 }), intro: () => ['THE HARBOURMASTER', 'Flagship of the Lantern Harbour'], init: harbourInit, step: harbourStepAI, phase: (e, phase) => harbourPhase(e.h, phase) });
