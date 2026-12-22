// Book 6, The Clockwork Archive as a mechanic (src/mechanics.js): the gears in the floor here, the four monsters below them.
// Rules: src/gears.js and src/clockwork-enemies.js. Art: src/art/clockwork.js, joined only through src/fit/clockwork.js.
import { W, H, CELL, COLS, isSolidPx, cellOf } from './arena.js';
import { CLOCK, step as stepMonster, newTick, newShark, newCrab, newCuckoo, cuckooSpot, grandfatherKeepOut, grandfatherSpot } from './clockwork-enemies.js';
import { createGears, updateGears, reverseGears, carry, bend, aimThrough } from './gears.js';
import { fitTick, fitShark, fitCrab, fitCuckoo, fitLetter, fitGear, grandfatherCase } from './fit/clockwork.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/clockwork.js';
import { game, player, arena, stats, enemies, books, hazards, pickups, telegraphs, settings, sound, wingDef, isNoisy, tipSeen, markTip } from './state.js';
import { Rng, hashString, pushCircleOutOfRect } from './util.js';
import { addMechanic, mech, MECHANICS } from './mechanics.js';
import { addMonster } from './monsters.js';
import { resetFlow, seek } from './nav.js';
import { shootHazard, setHazPat } from './hazards.js';
import { toast } from './screens.js';
import { burst, shake } from './effects.js';
import { cacheDrop } from './toon.js';
import { sim } from './sim.js';

export const GEAR_TIP = 'The floor turns. Loud speeds it up, SHHH! turns it back.';
/** The chapter's own art, dropped when you leave the Archive (cover and chapter pictures, 'kwx|', stay with the menus). */
const OWN_ART = /^kw[gkqrstu]\|/;
let R = null;   // the running room

const roomSeed = (tag) => hashString(`${tag}:${game.wingN}:${game.wave}`);
const art = { time: 0, motion: true, look: player };
export const artEnv = () => { art.time = game.time; art.motion = settings.motion; art.look = player; return art; };   // `player` is replaced every run

// ---------------------------------------------------------------- the rules' view of the room
const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || isSolidPx(arena.walk || arena.solid, x, y);
const vel = { x: 0, y: 0 }, dashDir = { x: 0, y: 0 }, targets = [];
export const clockEnv = {
  player, playerVel: vel, W, H, playerSpeed: 210, gears: null, rng: null, dash: null, inv: false, enemies: targets, tickBusy: false, hpFrac: 1,
  free: (x, y) => !solid(x, y),
  path: (x, y) => { const s = seek({ x, y }); return { x: s.x, y: s.y }; },
};
/** Fill in what changes: the player's walking speed, velocity and dash. */
export function refreshEnv() {
  clockEnv.player = player;   // replaced every run (state.js setPlayer)
  clockEnv.W = W; clockEnv.H = H; clockEnv.gears = R?.gears || null; clockEnv.rng = R?.rng;
  clockEnv.playerSpeed = stats.speed; vel.x = player.vx; vel.y = player.vy;
  dashDir.x = player.dx; dashDir.y = player.dy;
  clockEnv.dash = player.dashT > 0 ? dashDir : null; clockEnv.inv = player.inv > 0;
  return clockEnv;
}

// ---------------------------------------------------------------- the four monsters
const KIND = {
  tick: { make: (x, y) => newTick(x, y), fit: fitTick, draw: ART.drawTick, tell: ART.drawTickTell },
  shark: { make: newShark, fit: fitShark, draw: ART.drawShark, tell: ART.drawSharkTell },
  crab: { make: (x, y) => newCrab(x, y), fit: fitCrab, draw: ART.drawCrab, tell: ART.drawCrabTell },
  cuckoo: { make: newCuckoo, fit: fitCuckoo, draw: ART.drawCuckoo, tell: ART.drawCuckooTell },
};
/** States where the rules own the exact position (a lane, a jump, a ride): the game's own movement would bend them off what was shown. */
const EXACT = { tick: new Set(['jump', 'ride', 'thrown', 'burst']), shark: new Set(['circle', 'warn', 'leap', 'stuck', 'fin']),
  crab: new Set(['type', 'ding', 'slide']), cuckoo: new Set(['shut', 'warn', 'shout']) };
const FLOATS = (e, w) => e.type === 'shark' || e.type === 'cuckoo' || w.state === 'jump' || w.state === 'ride' || w.state === 'thrown';

/** The rule object rides on the enemy as e.w: the game owns x, y and hp; the rules own states and timers. */
function rules(e) {
  if (!e.w) {
    e.w = KIND[e.type].make(e.x, e.y, R.rng);
    e.fig = figure(R.seq++);
    e.cr = -100;   // only their attacks hurt
    e.under = e.w.under;
  }
  e.w.x = e.x; e.w.y = e.y; e.w.r = e.r; e.w.flash = e.flash > 0;
  return e.w;
}

/** Enemy pages at the speed the rules (and their dodge tests) use: shootHazard scales by the room's hazardSpeed, so take it out first. */
export function rulePages(list, pat, own) {
  setHazPat(pat);
  for (const p of list) {
    const n = hazards.length;
    shootHazard(p.x, p.y, Math.atan2(p.vy, p.vx), Math.hypot(p.vx, p.vy) / (game.diff?.hazardSpeed || 1));
    if (hazards.length === n) return;
    const h = hazards[n];
    h.straight = true;   // warned lanes and rings are flown exactly as drawn: the gears never bend them
    if (own && p.ch) { h.own = own; h.letter = p.n; h.a = p.a; h.born = game.time; h.r = 7; }
  }
}

function busyTick(e) { const w = e.w; return e.type === 'tick' && !e.dead && w && (w.state === 'warn' || w.state === 'jump' || w.state === 'ride'); }

/** A tick goes off: it takes a share of everything near it, then itself. */
function tickBurst(e, v) {
  for (const o of enemies) if (o !== e && !o.dead && !o.under && o.type !== 'boss' && Math.hypot(o.x - v.x, o.y - v.y) <= v.r + o.r) sim.damageEnemy(o, v.share * o.maxHp, 0, 0, false, 'other');
  const fig = fitTick(e.w, figure(e.fig.seed), player);
  fig.x = e.x; fig.y = e.y; fig.r = e.r; fig.flash = false;
  R.corpses.push({ at: game.time, fig, draw: ART.drawTick, tell: ART.drawTickTell, keep: CLOCK.tick.pop, state: 'burst' });
  sound.play('explode'); shake(0.15);
  e.burst = true; e.under = false;
  sim.damageEnemy(e, e.hp + 999, 0, 0, false, 'other');
}

/** One monster, one step: m = the velocity the game should give it. */
function stepClockMonster(e, dt, m) {
  const w = rules(e), env = refreshEnv(), x = e.x, y = e.y;
  env.tickBusy = enemies.some(busyTick);
  targets.length = 0;
  if (w.state === 'thrown') for (const o of enemies) if (o !== e && !o.dead && !o.under) targets.push(o);
  let boom = null;
  for (const v of stepMonster(w, dt, env)) {
    if (v.type === 'hit') sim.hurtPlayer(v.x, v.y, v.by, !!e.elite);
    else if (v.type === 'warn') sound.play('spawn');
    else if (v.type === 'pages') { rulePages(v.list, `page:${v.by}`, v.by === 'crab' ? 'letter' : null); sound.play('shoot'); }
    else if (v.type === 'letter') sound.play('ping', 0.35);
    else if (v.type === 'ding') sound.play('ring');
    else if (v.type === 'count') sound.play('ping', 0.8);
    else if (v.type === 'thud') { shake(0.15); burst(v.x, v.y, 8, ['#fff3d6', '#e2643c'], 110, 0.4); }
    else if (v.type === 'burst') boom = v;
  }
  e.under = w.under;
  e.float = FLOATS(e, w);
  if (e.under || w.state === 'jump' || w.state === 'thrown') { e.ghostT = 0.2; e.vx = e.vy = 0; }
  if (EXACT[e.type].has(w.state)) { e.x = w.x; e.y = w.y; m.x = m.y = 0; }
  else { m.x = (w.x - x) / dt; m.y = (w.y - y) / dt; }
  if (boom) tickBurst(e, boom);
}

const pose = (e) => { const f = KIND[e.type].fit(rules(e), e.fig, player); f.x = e.x; f.y = e.y; f.r = e.r; f.flash = e.flash > 0; return f; };
const riding = (e) => e.type === 'tick' && e.w?.state === 'ride';
for (const type of Object.keys(KIND)) {
  const K = KIND[type];
  addMonster(type, {
    step(e, dt, m) { if (R && dt > 0) stepClockMonster(e, dt, m); },
    draw(ctx, e) { if (R && e.w && !riding(e) && e.w.state !== 'burst') K.draw(ctx, pose(e), artEnv()); },
    tell(ctx, e) { if (R && e.w && !riding(e) && e.w.state !== 'burst') K.tell(ctx, pose(e), artEnv()); },
  });
}

/** Cuckoos hang on a wall: their arrival marker moves there first. */
function placeCuckoos() {
  for (const t of telegraphs) {
    if (t.type !== 'cuckoo' || t.placed) continue;
    t.placed = true;
    const taken = enemies.filter((e) => e.type === 'cuckoo').concat(telegraphs.filter((o) => o !== t && o.type === 'cuckoo' && o.placed));
    const spot = cuckooSpot(refreshEnv(), taken);
    t.x = spot.x; t.y = spot.y;
  }
}

// ---------------------------------------------------------------- the gears
/** Everything that stands on a gear rides it: you, ordinary monsters and what lies on the floor. The clockwork monsters ride in their own step. */
function ride(dt) {
  const gs = R.gears;
  const push = (o, r, walk) => { const d = carry(gs, o.x, o.y, r, dt, walk); o.x += d.dx; o.y += d.dy; return d; };
  const d = push(player, player.r, stats.speed);
  if (d.dx || d.dy) { for (const q of arena.wrects || arena.rects) pushCircleOutOfRect(player, 9, q); player.x = Math.max(9, Math.min(W - 9, player.x)); player.y = Math.max(9, Math.min(H - 9, player.y)); }
  for (const e of enemies) if (e.type !== 'boss' && !KIND[e.type] && !e.under && !e.float) push(e, e.r, stats.speed);   // shelves push back in enemies.js
  for (const k of pickups) push(k, 6, stats.speed);
  for (const b of books) bend(gs, b, dt);
  for (const h of hazards) if (!h.straight) bend(gs, h, dt, true);
}

function stepRoom(dt) {
  placeCuckoos();
  for (const e of enemies) if (e.stun > 0 && (e.gf || riding(e))) e.stun = 0;   // a clock never stops for a SHHH!, and a tick on your back stays on
  updateGears(R.gears, dt, { noise: isNoisy() ? game.noise.n : 0, noiseEffect: isNoisy(), walkSpeed: stats.speed });
  ride(dt);
  R.tipT -= dt;
  if (R.tipT <= 0 && !tipSeen('gears-tip')) { markTip('gears-tip'); toast(GEAR_TIP, 4200, true); }
}

/** The Grandfather's room: his case stands on the floor. It blocks walkers, not books or sight. Shelves under it go. */
function standClock() {
  const pivot = grandfatherSpot(W, H), box = grandfatherCase(pivot);
  const over = (q) => box.some((c) => q.x < c.x + c.w + 20 && q.x + q.w > c.x - 20 && q.y < c.y + c.h && q.y + q.h > c.y);
  const gone = arena.rects.filter(over);
  if (gone.length) {
    arena.rects = arena.rects.filter((q) => !over(q));
    for (const q of gone) for (let y = q.y + 1; y < q.y + q.h; y += CELL) for (let x = q.x + 1; x < q.x + q.w; x += CELL) { const [cx, cy] = cellOf(x, y); arena.solid[cy * COLS + cx] = 0; }
  }
  const walk = Uint8Array.from(arena.walk || arena.solid);
  for (const c of box) for (let cy = Math.floor(c.y / CELL); cy * CELL < c.y + c.h; cy++) for (let cx = Math.floor(c.x / CELL); cx * CELL < c.x + c.w; cx++)
    if (cx >= 0 && cy >= 0 && cx < COLS && cy * CELL < H) walk[cy * COLS + cx] = 1;
  arena.walk = walk; arena.wrects = arena.rects.concat(box);
  return { x: Math.round(pivot.x - 250), y: Math.round(H * 0.7) };
}
/** He has run down: the case no longer blocks the way (so nothing he drops is out of reach). */
function dropClock() { arena.walk = undefined; arena.wrects = undefined; resetFlow(); R.start = null; }

function newRoom() {
  const boss = game.diff?.kind === 'boss' && wingDef().boss === 'grandfather';
  const start = boss ? standClock() : null;
  const opts = { ...wingDef().gears, ...(boss ? { start, keepOut: [grandfatherKeepOut(W, H)] } : {}) };
  return { gears: createGears(arena, W, H, roomSeed('gears'), opts), figs: [], start, boss, rng: new Rng(hashString(`clock:${game.seed}:${game.wingN}:${game.wave}`)),
    seq: 1, corpses: [], tipT: 1.2 };
}

// ---------------------------------------------------------------- drawing
function drawFloor(ctx) {
  if (!R) return;
  const gs = R.gears, a = artEnv();
  for (let i = 0; i < gs.list.length; i++) ART.drawGear(ctx, fitGear(gs.list[i], (R.figs[i] ||= {}), R.boss), a);
  for (let i = R.corpses.length - 1; i >= 0; i--) {
    const c = R.corpses[i], age = game.time - c.at;
    if (age > c.keep) { R.corpses.splice(i, 1); continue; }
    if (c.state) { c.fig.state = c.state; c.fig.t = age; c.fig.k = age / c.keep; } else override(c.fig, 'defeated', age, c.keep);
    c.draw(ctx, c.fig, a);
  }
}
const letter = {};
function eachLetter(fn) {
  for (const h of hazards) if (h.own === 'letter') fn(fitLetter({ x: h.x, y: h.y, a: h.a, n: h.letter, r: 9 }, letter, game.time - h.born));
  for (const e of enemies) {
    const w = e.w;
    if (!w?.row || (w.state !== 'type' && w.state !== 'ding')) continue;
    for (let i = 0; i < w.typed; i++) fn(fitLetter(w.row.letters[i], letter, w.t));
  }
}
function drawOver(ctx) { if (R) eachLetter((l) => ART.drawLetter(ctx, l, artEnv())); }
function drawLit(ctx) {
  if (!R) return;
  const a = artEnv(), gs = R.gears;
  for (let i = 0; i < gs.list.length; i++) ART.drawGearTell(ctx, fitGear(gs.list[i], (R.figs[i] ||= {}), R.boss), a);
  eachLetter((l) => ART.drawLetterTell(ctx, l, a));
}
function drawAbove(ctx) {
  if (!R) return;
  const a = artEnv();
  for (const c of R.corpses) if (c.tell) c.tell(ctx, c.fig, a);
  for (const e of enemies) if (riding(e)) { const f = pose(e); f.x = player.x; f.y = player.y; ART.drawTick(ctx, f, a); ART.drawTickTell(ctx, f, a); }
}

addMechanic('gears', {
  roomStart() { R = newRoom(); resetFlow(); },
  /** The player starts in the middle of the room, which is where his clock stands. */
  placed(p) { if (R?.start) { p.x = R.start.x; p.y = R.start.y; } },
  step(dt) { if (R) stepRoom(dt); },
  noise(x, y, loud, kind) { if (R && kind === 'shhh') reverseGears(R.gears); },
  kill(e, src) {
    if (!R) return;
    if (e.type === 'boss') { if (e.remains) R.corpses.push(e.remains(e)); if (e.gf) dropClock(); }
    else if (KIND[e.type] && e.w && !e.burst) {
      const fig = KIND[e.type].fit(e.w, figure(e.fig.seed), player);
      fig.x = e.x; fig.y = e.y; fig.r = e.r; fig.flash = false;
      R.corpses.push({ at: game.time, fig, draw: KIND[e.type].draw, keep: 0.5 });
    }
  },
  aim: (from, to) => (R ? aimThrough(R.gears, from, to, stats.projSpeed) : Math.atan2(to.y - from.y, to.x - from.x)),
  leave() {
    R = null;
    queueMicrotask(() => { if (mech !== MECHANICS.gears) cacheDrop(OWN_ART); });   // the next room may be this chapter's too
  },
  drawFloor,
  drawOver,
  drawLit,
  drawAbove,
  drawHud(ctx, left = 8, top = 78) { if (R) ART.drawGearNoise(ctx, left, top, R.gears.list[0]?.noise || 0, artEnv()); },
  paintFloor(g) { ART.paintFloor(g, W, H, (roomSeed('floor') % 97) + 1); },
  paintShelf(g, s) { ART.paintShelf(g, s.x, s.y, s.w, s.h, (((s.x * 7 + s.y * 13) / 30) | 0) % 89 + 1); },
});

/** The running room's gears (null outside one): the boss, the debug hook, the bot and QA read it. */
export const gearRoom = () => R && { gears: R.gears, boss: R.boss };
