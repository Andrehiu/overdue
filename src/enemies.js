// Enemies: creation, spawning and how each one behaves every step. Moved out of main.js unchanged.
// A new monster is one addMonster() call (src/monsters.js) from its own file; import that file here.
import { W, H, CELL, COLS, ROWS, cellOf, isSolidPx } from './arena.js';
import { computeFlowField, lineOfSight, wallRadius } from './flowfield.js';
import { isWaterType, DRY_SWAP, EEL, BOAT, eelInit, eelStep, boatInit, boatStep, moveInWater, waterSpawn, nearestWalkway, holdInWater, hasWater, HUNT, stepHunt, labelPonds, nearestInPond } from './water-enemies.js';
import { isEligible, EDITIONS, hardbackInit, hardbackPips, hardbackStep, overdueStep, OVERDUE, bind, dampStep, puddleAdd } from './editions.js';
import { chillFactor } from './status.js';
import { mech } from './mechanics.js';
import { curveRoom, ownPace, paceTier } from './story.js';
import { catchUp, facing } from './spawn-pace.js';
import { thiefBlocked } from './events.js';
import { speedMult } from './noise.js';
import { game, player, arena, stats, enemies, telegraphs, rings, puddles, spawnQueue, sound, isStory, isNoisy, tipSeen, markTip, wingDef } from './state.js';
import { toast } from './screens.js';
import { justLanded } from './entrance.js';
import { clamp, TAU } from './util.js';
import { MONSTERS, BOSSES, addMonster } from './monsters.js';
import { walkGrid, collideWorld, spawnPoint, seek } from './nav.js';
import { setHazPat, shootHazard, fan } from './hazards.js';
import { burst, floatText } from './effects.js';
import { spawnBoss, bossKind } from './bosses.js';
import { sim } from './sim.js';
import * as lib from './librarian-live.js';

/** Water enemies wander toward the player (+ jitter); when a step is refused (shore) they turn away. `jit` = how wild the wander is (rad). */
function waterHeading(e, dt, tx, ty, jit) {
  if (e.blk) { e.blk = false; e.hd += (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random()); e.hdT = 0.45; }
  else e.hdT -= dt;
  if (e.hdT <= 0) { e.hd = Math.atan2(ty - e.y, tx - e.x) + (Math.random() - 0.5) * jit; e.hdT = 0.7 + Math.random() * 0.5; }
}
/** Paper Boat: drop an Overdue Notice (telegraphed, 0.85 s) on the walkway cell nearest to the boat. */
function boatDrop(e) {
  if (game.state !== 'playing' || enemies.length > 40 || lib.hushed()) return;
  const live = enemies.filter((n) => n.boat && !n.dead).length + telegraphs.filter((t) => t.boat).length;
  if (live >= BOAT.maxNotices) return;
  const c = nearestWalkway(walkGrid(), COLS, ROWS, CELL, e.x, e.y);
  if (!c) return;
  telegraphs.push({ type: 'notice', x: c.x, y: c.y, t: 0, dur: 0.85, elite: false, boat: true });
  e.dropFlash = 0.35;
  sound.play('spawn');
}

/** Hunt (v1.16.0 fix): when only water enemies are left they come to you. One flow field per pond, aimed at the pond cell nearest the player. */
export let waterHunt = false;
const huntSt = { only: 0, t: 0, active: false, sink: false };
const ponds = { arena: null, labels: null, count: 0, fields: [], notWater: null };
function huntDir(e) {
  if (ponds.arena !== arena) { const l = labelPonds(arena.water, COLS, ROWS); ponds.arena = arena; ponds.labels = l.labels; ponds.count = l.count; ponds.fields = []; ponds.notWater = Uint8Array.from(arena.water, (v) => (v ? 0 : 1)); }
  const [ex, ey] = cellOf(e.x, e.y), pond = ponds.labels[ey * COLS + ex];
  if (pond < 0) return null;
  const [pcx, pcy] = cellOf(player.x, player.y);
  let f = ponds.fields[pond];
  if (!f || game.time - f.t > 0.5) {
    // the spot to wait at: the nearest cell of this pond with a clear line to the player (so the surfaced eel can be hit); any nearest cell if none
    const see = (cx, cy) => lineOfSight(arena.solid, COLS, ROWS, CELL, (cx + 0.5) * CELL, (cy + 0.5) * CELL, player.x, player.y);
    const c = nearestInPond(ponds.labels, pond, COLS, ROWS, CELL, player.x, player.y, see) || nearestInPond(ponds.labels, pond, COLS, ROWS, CELL, player.x, player.y);
    f = ponds.fields[pond] = { pc: pcy * COLS + pcx, t: game.time, c, flow: c ? computeFlowField(ponds.notWater, COLS, ROWS, c[0], c[1]) : null };
  }
  if (!f.flow) return null;
  const i = ey * COLS + ex, fx = f.flow.dirX[i], fy = f.flow.dirY[i];
  if (!fx && !fy) return { a: e.hd, stay: true };   // already at the nearest spot: stay put there (surfaces in place), don't wander away
  return { a: Math.atan2(fy, fx) };
}

/** How each enemy moves and attacks: sets the wanted velocity on `m` (zero when it arrives). Stunned enemies are not stepped. */
const STEPS = {
  bunny(e, dt, m) {
  const s = seek(e); const hop = 0.55 + 0.75 * Math.abs(Math.sin(e.t * 7));
  m.x = s.x * e.speed * hop; m.y = s.y * e.speed * hop;
  },
  notice(e, dt, m) {
  const s = seek(e); const w = Math.sin(e.t * 6) * 0.9;
  m.x = (s.x - s.y * w) * e.speed; m.y = (s.y + s.x * w) * e.speed;
  },
  coin(e, dt, m) {
    const s = seek(e); m.x = s.x * e.speed; m.y = s.y * e.speed;
  },
  golem(e, dt, m) {
    const s = seek(e); m.x = s.x * e.speed; m.y = s.y * e.speed;
  },
  patron(e, dt, m) {
  const s = seek(e);
  const dir = s.d < 190 ? -1 : s.d > 260 ? 1 : 0;
  const strafe = Math.sin(e.t * 0.8) > 0 ? 1 : -1;
  m.x = (s.x * dir - s.y * strafe * 0.6) * e.speed; m.y = (s.y * dir + s.x * strafe * 0.6) * e.speed;
  e.atkT -= dt;
  if (e.atkT <= 0) {
    e.atkT = Math.max(1.6, 3 - (game.diff ? curveRoom(game.wave, game.wingN) : game.wave) * 0.06);
    rings.push({ x: e.x, y: e.y, r: e.r, max: 157, speed: 140, width: 12, life: 1 });
    sound.play('ring');
  }
  },
  worm(e, dt, m) {
  if (e.leader && !e.leader.dead) {
    const L = e.leader, dx = e.x - L.x, dy = e.y - L.y, d = Math.hypot(dx, dy) || 1;
    const gap = 15 * (e.vs || 1); if (d > gap) { e.x = L.x + (dx / d) * gap; e.y = L.y + (dy / d) * gap; }
  } else {
    if (e.leader) { e.leader = null; e.head = true; }
    const s = seek(e); const w = Math.sin(e.t * 5) * 0.5;
    m.x = (s.x - s.y * w) * e.speed; m.y = (s.y + s.x * w) * e.speed;
  }
  },
  eel(e, dt, m) {
    const p = player;
  const hd = waterHunt && huntDir(e);   // last water enemies: swim to the part of their pond nearest to you, and don't surface from far away
  if (hd && !hd.stay && e.ph === 'under' && Math.hypot(p.x - e.x, p.y - e.y) > HUNT.surfaceRange) e.phT = Math.max(e.phT, 0.2);
  // Under water it swims toward you (staying on water); then rises (ripple + fin: the tell), spits a 3-page fan, dives. It can only be hit while it is up.
  const st = eelStep(e, dt, Math.random, waterHunt);
  if (st.fire && game.state === 'playing' && !lib.hushed()) { const a = Math.atan2(p.y - e.y, p.x - e.x); setHazPat('page:eel'); fan(e.x, e.y, a, EEL.fanPages, EEL.fanSpread, EEL.pageSpeed); }
  const sp = e.ph === 'under' ? e.speed : e.ph === 'dive' ? e.speed * 0.25 : e.speed * 0.15;
  if (hd) { e.hd = hd.a; e.hdT = 0.3; } else waterHeading(e, dt, p.x, p.y, 1.2);
  const hk = hd ? (hd.stay ? 0 : e.ph === 'under' ? 1.4 : 1) : 1;
  m.x = Math.cos(e.hd) * sp * hk; m.y = Math.sin(e.hd) * sp * hk;
  },
  boat(e, dt, m) {
    const p = player;
  // Drifts slowly along the water and drops an Overdue Notice on the nearest walkway about every 4 s (never more than BOAT.maxNotices alive).
  const st = boatStep(e, dt);
  if (st.drop) boatDrop(e);
  const hd = waterHunt && huntDir(e);
  if (hd) { e.hd = hd.a; e.hdT = 0.3; } else waterHeading(e, dt, p.x, p.y, 2.2);
  const bk = hd ? (hd.stay ? 0 : 1.8) : 1;
  m.x = Math.cos(e.hd) * e.speed * bk; m.y = Math.sin(e.hd) * e.speed * bk;
  },
};

/** Story only: every enemy (boss and elites too, so they keep their size above normals) is drawn 20% bigger; the hitbox grows 10% (20% made the bot stall on elites in the elite room: see ROADMAP). */
export const STORY_ENEMY_SCALE = 1.2;
const STORY_HIT_SCALE = 1.1;
const DEF = {
  bunny: { r: 11, hp: 2, speed: 88, score: 50 },
  notice: { r: 10, hp: 1, speed: 150, score: 70 },
  patron: { r: 14, hp: 5, speed: 70, score: 150 },
  worm: { r: 9, hp: 2, speed: 105, score: 40 },
  golem: { r: 22, hp: 14, speed: 42, score: 300 },
  coin: { r: 7, hp: 1, speed: 140, score: 20 },
  eel: { r: 13, hp: 5, speed: 100, score: 160 },   // Act II: swims under water, surfaces to spit (src/water-enemies.js)
  boat: { r: 12, hp: 1, speed: 36, score: 90 },    // Act II: drifts on water, drops Overdue Notices on the walkways (hp is set in materialise)
};
for (const [type, def] of Object.entries(DEF)) addMonster(type, { def, step: STEPS[type] });


/** Enemy HP multiplier for the current wave/room (story wings multiply on top of the room curve). */
const hpScaleNow = () => (game.diff ? game.diff.hpMult : 1 + Math.max(0, game.wave - 1) * 0.08);
export function makeEnemy(type, x, y, extra = {}) {
  const d = MONSTERS[type].def;
  const hpScale = hpScaleNow() * ((game.diff && type !== 'boss' && wingDef()?.hpBoost) || 1);   // a chapter's own health dial
  // Story: even 1-HP enemies toughen up in later wings (only the wing part of the curve).
  const oneHp = game.diff ? Math.max(1, Math.floor(1 + 0.22 * paceTier(game.wingN))) : 1;
  const hp = Math.max(1, Math.round(d.hp > 1 ? d.hp * hpScale : oneHp));
  const speedScale = game.diff ? game.diff.speedMult : 1 + Math.min(0.35, game.wave * 0.015);
  const e = { type, x, y, vx: 0, vy: 0, r: d.r, hp, maxHp: hp, speed: d.speed * speedScale * stats.enemySpeedMult,
    score: d.score, t: Math.random() * 10, stun: 0, flash: 0, dead: false, leader: null, atkT: 1.5 + Math.random() * 1.5, orbitHit: 0, vs: 1, trans: 0, ...extra };
  // Story rooms are ~20% bigger than 1.13 (everything draws smaller on a phone): enemies are drawn 20% bigger, hitbox with them. Endless unchanged.
  if (game.diff && !d.noScale) { e.vs = STORY_ENEMY_SCALE; e.r = Math.round(e.r * STORY_HIT_SCALE * 10) / 10; }
  // Elites: bigger, ~2.2x HP, worth double, and they fire aimed pages (story mode).
  if (e.elite) {
    e.hp = e.maxHp = Math.max(2, Math.round(e.hp * 2.2 * (game.diff?.eliteHpMult || 1)));
    e.r = Math.round(e.r * 1.25); e.score *= 2;
    e.shootT = 1.2 + Math.random() * (game.diff ? game.diff.eliteShootEvery : 3);
  }
  enemies.push(e);
  return e;
}

let bondSeq = 0, bondPt = null;   // Bound Together: the pair being spawned (first one's spawn point, and the pair's id)
/** A free spot 55-90 px from `from` for a Bound Together partner (never inside a shelf; falls back to the same spot). */
function pairPoint(from) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * TAU, d = 55 + Math.random() * 35, x = from.x + Math.cos(a) * d, y = from.y + Math.sin(a) * d;
    if (x > 14 && y > 14 && x < W - 14 && y < H - 14 && !isSolidPx(arena.solid, x, y)) return { x, y };
  }
  return { x: from.x, y: from.y };
}

const WORM_PARTS = 7;   // a head and six segments
export function updateSpawning(dt) {
  game.waveT += dt;
  // A room may cap its living ordinary monsters (Mort Script's, so he and The Quiet One stay readable): the rest wait, none are dropped.
  // `roomCrowd` does the same for every room of a wing: packed rooms jam into a standstill.
  const cap = wingDef()?.roomCrowd || (game.diff?.kind === 'boss' && wingDef()?.crowd) || Infinity;
  // a worm is a chain of WORM_PARTS; a waiting one holds until the whole chain fits
  const parts = (s) => (s.type === 'worm' ? WORM_PARTS : s.type === 'boss' ? 0 : 1);
  const crowd = () => enemies.filter((e) => e.type !== 'boss').length + telegraphs.reduce((a, t) => a + parts(t), 0);
  if (isStory() && !game.guide && ownPace(game.wingN, game.wave)) {   // nearly empty: the next group now, everything behind it as much sooner
    const by = catchUp(spawnQueue, game.waveT, facing(enemies, telegraphs));
    if (by) for (const s of spawnQueue) s.t -= by;
  }
  while (spawnQueue.length && spawnQueue[0].t <= game.waveT && (cap === Infinity || spawnQueue[0].type === 'boss' || crowd() + parts(spawnQueue[0]) <= cap)) {
    const s = spawnQueue.shift();
    // Water enemies spawn on water; in a room without water they swap for a dry enemy of about the same cost.
    const type = isWaterType(s.type) && !hasWater(arena) ? DRY_SWAP[s.type] : s.type;
    if (s.pair === 1) { bondSeq++; bondPt = null; }
    let p = s.pair === 2 && bondPt ? pairPoint(bondPt) : null;
    if (!p) p = type === 'boss' ? BOSSES[bossKind()].spawnAt() : isWaterType(type) ? (waterSpawn(arena.water, COLS, ROWS, CELL, player.x, player.y, Math.random, 260, 1, arena.shape === 'hull' ? (x, y) => !thiefBlocked(x, y, W, H) : null) || waterSpawn(arena.water, COLS, ROWS, CELL, player.x, player.y) || spawnPoint()) : spawnPoint();
    if (s.pair === 1) bondPt = p;
    telegraphs.push({ type, x: p.x, y: p.y, t: 0, dur: type === 'boss' ? 1.6 : 0.85, elite: !!s.elite, edition: isEligible(type) ? s.edition : undefined, bond: s.pair ? bondSeq : 0 });
    sound.play('spawn');
  }
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const tg = telegraphs[i];
    tg.t += dt;
    if (tg.t >= tg.dur) {
      telegraphs.splice(i, 1);
      materialise(tg.type, tg.x, tg.y, tg.elite, tg.boat, tg.edition, tg.bond);
    }
  }
}

export function materialise(type, x, y, elite = false, fromBoat = false, edition, bond = 0) {
  if (type !== 'boss' && !isWaterType(type)) { x += (Math.random() - 0.5) * 8; y += (Math.random() - 0.5) * 8; }
  burst(x, y, 14, elite ? ['#ffd54a', '#fff'] : ['#b48cff', '#fff'], 120, 0.5);
  let carrier = null;   // the enemy that carries the Edition (a worm's head)
  if (type === 'worm') {
    const headHp = game.diff ? 4 * (1 + curveRoom(game.wave, game.wingN) * 0.08) * (1 + 0.22 * paceTier(game.wingN)) : 4 * (1 + game.wave * 0.08);
    let prev = makeEnemy('worm', x, y, { hp: Math.round(headHp), head: true, ...(edition ? { edition } : {}), ...(bond ? { bond } : {}) });
    prev.maxHp = prev.hp; carrier = prev;
    for (let i = 1; i < WORM_PARTS; i++) prev = makeEnemy('worm', x, y, { leader: prev });
  } else if (type === 'boss') {
    spawnBoss(x, y);
  } else if (isWaterType(type)) {
    const e = makeEnemy(type, x, y, { ...(elite ? { elite: true } : {}), ...(type === 'boat' ? { hp: BOAT.hp, maxHp: BOAT.hp } : {}) });
    e.hd = Math.random() * TAU; e.hdT = 0; e.wx = e.x; e.wy = e.y;
    if (type === 'eel') eelInit(e); else boatInit(e);
  } else carrier = makeEnemy(type, x, y, { ...(elite ? { elite: true } : {}), ...(fromBoat ? { boat: true } : {}), ...(edition ? { edition } : {}), ...(bond ? { bond } : {}) });
  if (type !== 'boss') sim.discover(`enemy:${type}`);   // the Codex's Field Notes
  if (edition && carrier) { editionInit(carrier); editionTip(edition); }
}

/** v1.22.0: per-Edition state for a freshly spawned Edition enemy: Hardback gets its pips; the 2nd of a Bound Together pair links up with the 1st. */
function editionInit(e) {
  if (e.edition === 'hardback') hardbackInit(e, hardbackPips(game.wingN));
  else if (e.edition === 'bound' && e.bond) {
    for (const o of enemies) if (o !== e && !o.dead && o.bond === e.bond && !o.mate && o.edition === 'bound') { bind(o, e); break; }   // the first of the pair leads
  }
}

/** v1.21.0: the first time a player meets each Edition, a one-line tip (once per player, same store as the other tips). */
function editionTip(id) {
  const tip = EDITIONS[id]?.tip, flag = `edition-${id}`;
  if (!tip || tipSeen(flag) || game.state !== 'playing') return;
  markTip(flag);
  const room = game.wave;
  setTimeout(() => { if (game.state === 'playing' && game.wave === room) toast(`🏷️ ${tip}`, 3400, true); }, 600);
}

const move = { x: 0, y: 0 };   // scratch for the step functions: no allocation per enemy
export const ghostStat = { n: 0, g: 0 };   // debug only: share of enemy-ticks spent ghosting (v1.17.0 measurement)
export function updateEnemies(dt) {
  const p = player, sm = sim.metrics();
  if (game.state === 'playing') stepHunt(huntSt, enemies, spawnQueue.length + telegraphs.filter((t) => !t.boat).length, dt); else { huntSt.only = 0; huntSt.t = 0; huntSt.active = false; huntSt.sink = false; }
  waterHunt = huntSt.active;
  if (huntSt.sink) {   // safety net: stragglers nobody can reach sink ("the water drains"), so a room can never stall
    for (const e of enemies) if (isWaterType(e.type) && !e.dead) { e.dead = true; burst(e.x, e.y, 14, ['#9ad8e0', '#fff'], 100, 0.6); floatText(e.x, e.y - 14, 'Sunk', '#bfeaf0', 13, 1); }
  }
  const loud = isNoisy() ? speedMult(game.noise.n) : 1;   // noise only ever speeds enemies up (bosses keep their own pace)
  for (const e of enemies) {
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    e.orbitHit = Math.max(0, e.orbitHit - dt);
    if (e.edition === 'overdue' && game.state === 'playing' && overdueStep(e, dt)) { e.speed *= OVERDUE.speedMult; e.flash = 0.3; burst(e.x, e.y, 8, ['#ffffff', '#ff8fa0'], 110, 0.35); sound.play('spawn'); }   // Overdue: +50% speed after 6 s, once
    if (e.edition === 'hardback' && hardbackStep(e, dt)) burst(e.x, e.y - e.r - 10, 4, ['#ff8fa0'], 60, 0.25);   // a pip grows back
    else if (e.edition === 'damp' && game.state === 'playing' && !e.under && dampStep(e, dt)) puddleAdd(puddles, e.x, e.y + e.r * 0.5);   // Damp: a puddle every 0.4 s
    if (e.inkT > 0 || e.chillT > 0 || e.staticT > 0 || e.frozenT > 0) { sim.tickStatus(e, dt); if (e.dead) continue; }
    if (e.elite || e.type === 'boss') { const bossy = e.type === 'boss'; if (bossy) sm.bossSec += dt; else sm.eliteSec += dt; if (e.frozenT > 0) { if (bossy) sm.bossFrozenSec += dt; else sm.eliteFrozenSec += dt; } }
    // Knockback decays
    const kd = Math.exp(-dt * 6);
    e.vx *= kd; e.vy *= kd;
    move.x = move.y = 0;
    if (e.stun > 0) { e.stun -= dt; }
    else if (game.state === 'dying') { /* freeze AI */ }
    else if (!lib.steer(e, dt, move)) { MONSTERS[e.type]?.step?.(e, dt, move); lib.slow(e, dt, move); }
    let mx = move.x, my = move.y;
    e.tryMove = e.stun <= 0 && game.state === 'playing' && e.speed > 0 && Math.hypot(mx, my) > e.speed * 0.3 && Math.hypot(p.x - e.x, p.y - e.y) > p.r + e.r + 40;   // v1.17.0: ghosting only while it is really trying to walk
    if (e.type !== 'boss') { mx *= loud; my *= loud; }
    if (e.chillT > 0) { const f = chillFactor(e); mx *= f; my *= f; }   // Cold Storage (bosses get half the slow)
    if (mech.enemyPace) { const f = mech.enemyPace(e); mx *= f; my *= f; }   // the room's mechanic (wing 17's flooded stone slows walkers)
    // Elites return fire: an aimed page (a 3-page fan from wing 7) when they can see you.
    if (e.elite && e.stun <= 0 && !(e.flee > 0) && !lib.hushed() && !e.under && game.state === 'playing') {
      e.shootT -= dt;
      if (e.shootT <= 0) {
        e.shootT = (game.diff ? game.diff.eliteShootEvery / (wingDef()?.eliteRate || 1) : 3) * (0.8 + Math.random() * 0.4);
        if (lineOfSight(arena.solid, COLS, ROWS, CELL, e.x, e.y, p.x, p.y)) {
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          setHazPat('page:elite');
          if (game.diff && game.diff.bossTier >= 2) fan(e.x, e.y, a, 3, 0.2, 150); else { shootHazard(e.x, e.y, a, 150); sound.play('shoot'); }
        }
      }
    }
    if (isWaterType(e.type)) {   // water enemies only ever move into water cells
      const r = moveInWater(arena.water, COLS, ROWS, CELL, e.x, e.y, (mx + e.vx) * dt, (my + e.vy) * dt, e.r * 0.6);
      if (arena.shape === 'hull' && thiefBlocked(r.x, r.y, W, H) && !thiefBlocked(e.x, e.y, W, H)) { r.x = e.x; r.y = e.y; r.blocked = true; }   // v1.30.0: in the hull room boats and eels stay out of the HUD zones (room label, hearts, buttons), like the thief
      e.x = r.x; e.y = r.y; if (r.blocked) e.blk = true;
    } else if ((e.type !== 'boss' || e.mode !== 'charge') && !e.harbour && !e.fixed) { e.x += (mx + e.vx) * dt; e.y += (my + e.vy) * dt; }
  }
  // Separation (cheap O(n²); n stays < ~100) + world collision
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (a.type === 'worm' && b.type === 'worm') continue;
      if (a.ghostT > 0 || b.ghostT > 0 || (a.fixed && a.under) || (b.fixed && b.under)) continue;   // v1.16.2 stuck recovery: a walker that made no progress passes through others for a moment
      const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2), push = (min - d) / 2, nx = dx / d, ny = dy / d;
        const wa = a.type === 'boss' ? 0 : 1, wb = b.type === 'boss' ? 0 : 1;
        a.x -= nx * push * wa * (wb ? 1 : 2); a.y -= ny * push * wa * (wb ? 1 : 2);
        b.x += nx * push * wb * (wa ? 1 : 2); b.y += ny * push * wb * (wa ? 1 : 2);
      }
    }
  }
  for (const e of enemies) {
    if (e.fixed) { /* a boss its own rules place */ }
    else if (e.harbour) e.x = clamp(e.x, e.r * 0.5, W - e.r * 0.5);
    else if (e.type === 'boss') { e.x = clamp(e.x, e.r, W - e.r); e.y = clamp(e.y, e.r, H - e.r); }
    else if (isWaterType(e.type)) {   // separation may nudge them: if that left the water, go back to the last good spot
      holdInWater(e, arena.water, COLS, ROWS, CELL);
    }
    else if (e.float) { e.x = clamp(e.x, e.r, W - e.r); e.y = clamp(e.y, e.r, H - e.r); }   // floats over shelves (book 3's Whisperer)
    else if (!(e.type === 'worm' && e.leader)) collideWorld(e, isStory() ? wallRadius(e.r, CELL) : e.r);   // v1.16.2: story only, Endless stays as it was
    // observed velocity (smoothed) for auto-aim lead; capped so teleports/boss charges stay sane
    if (e.lx !== undefined && dt > 0) { const k = 0.4; e.pvx = clamp((e.pvx || 0) * (1 - k) + ((e.x - e.lx) / dt) * k, -450, 450); e.pvy = clamp((e.pvy || 0) * (1 - k) + ((e.y - e.ly) / dt) * k, -450, 450); }
    e.lx = e.x; e.ly = e.y;
    if (e.type !== 'boss') { ghostStat.n++; if (e.ghostT > 0) ghostStat.g++; }
    // v1.16.2 stuck recovery (story only; Endless stays as it was): big walkers jam head-on in 2-cell gaps (separation cancels each pair's forward step
    // and nobody moves). A walker that moved < 10 px in a second while it could walk passes through other enemies for the next second.
    if (isStory() && e.type !== 'boss' && e.type !== 'coin' && e.type !== 'notice' && !isWaterType(e.type) && !(e.type === 'worm' && e.leader)) {
      e.ghostT = Math.max(0, (e.ghostT || 0) - dt);
      if (!e.tryMove) { e.sT = 0; e.sx = undefined; }   // shooting, shouting, standing its ground or stunned: not stuck, restart the clock
      else {
        e.sT = (e.sT || 0) + dt;
        if (e.sT >= 1) {
          if (e.sx !== undefined && Math.hypot(e.x - e.sx, e.y - e.sy) < 10) e.ghostT = 1;
          e.sx = e.x; e.sy = e.y; e.sT = 0;
        }
      }
    }
    // Contact damage
    if (game.state === 'playing' || game.state === 'waveclear') {
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy), landing = e.type === 'boss' && justLanded(e, p);
      if (d < p.r + (e.cr ?? e.r) - 3 && !(e.trans > 0) && !e.under && !landing) sim.hurtPlayer(e.x, e.y, e.type === 'boss' && (e.mode === 'charge' || (e.harbour && e.mode === 'ram')) ? 'boss:charge' : e.type, !!e.elite);
    }
  }
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
}
