// Book 5, The Overgrown Conservatory as a mechanic (src/mechanics.js): the vines here, the four monsters below them.
// Rules: src/vines.js and src/conservatory-enemies.js. Art: src/art/conservatory.js, joined only through src/fit/conservatory.js.
import { W, H, CELL, COLS, ROWS, isSolidPx } from './arena.js';
import { PLANTS, stepSnapdragon, stepPuff, stepHog, stepMantis, popPuff, addCloud, stepClouds, newSneeze, scatterAngle,
  newSnapdragon, newPuff, newHog, newMantis, placeSnapdragon, placeMantis, seedPages, newSeedRing, stepSeedRings } from './conservatory-enemies.js';
import { newVines, step as vineStep, cut, forget, crush, blockedRects, blockedShare, shut } from './vines.js';
import { vineView, fitVines, vineCut, fitSnap, fitPuff, fitCloud, fitBurst, fitSneeze, fitHog, fitMantis } from './fit/conservatory.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/conservatory.js';
import { game, player, arena, stats, enemies, books, cats, pickups, telegraphs, settings, sound, wingDef, isNoisy, tipSeen, markTip, orbiterPositions } from './state.js';
import { isStatusSource } from './status.js';
import { Rng, hashString, pushCircleOutOfRect } from './util.js';
import { addMechanic } from './mechanics.js';
import { addMonster } from './monsters.js';
import { resetFlow, seek, collideWorld } from './nav.js';
import { toast } from './screens.js';
import { floatText, burst } from './effects.js';
import { sim } from './sim.js';
import { shootHazard, setHazPat } from './hazards.js';
import { hurtable, rootKilled } from './boss-perennial.js';

export const VINE_TIP = 'Your books cut the vines. Loud makes them grow.';
const ORBIT_CUT = 9, CAT_CUT = 12, PICKUP_CLEAR = 14;   // px
let R = null;   // the running room

const roomSeed = (tag) => hashString(`${tag}:${game.seed}:${game.wingN}:${game.wave}`);
const env2 = { time: 0, motion: true, look: player };
const artEnv = () => { env2.time = game.time; env2.motion = settings.motion; env2.look = player; return env2; };

// ---------------------------------------------------------------- the four monsters
const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || isSolidPx(arena.solid, x, y);
/** The rules' view of the room. free: shelves and walls only (a puff drifts over vines, a rolling hog breaks them). */
const plantEnv = { player, get W() { return W; }, get H() { return H; }, free: (x, y) => !solid(x, y), friends: [], push: (m, r) => { collideWorld(m, r); },
  slide: (m, r) => { for (const q of arena.rects) pushCircleOutOfRect(m, r, q); m.x = Math.max(r, Math.min(W - r, m.x)); m.y = Math.max(r, Math.min(H - r, m.y)); },   // shelves only: pollen floats over vines
  path: (x, y) => { const s = seek({ x, y }); return { x: s.x, y: s.y }; } };
/** Where an ambusher may lie: open floor, not on a closed cell, away from where you came in. */
const lieEnv = () => ({ W, H, free: (x, y) => !solid(x, y) && !R.v.blocked[((y / CELL) | 0) * COLS + ((x / CELL) | 0)], start: { x: W / 2, y: H / 2 }, guards: pickups });

const KIND = {
  snapdragon: { make: newSnapdragon, step: stepSnapdragon, fit: fitSnap, draw: ART.drawSnap, tell: ART.drawSnapTell, place: placeSnapdragon },
  puff: { make: newPuff, step: stepPuff, fit: fitPuff, draw: ART.drawPuff, tell: ART.drawPuffTell },
  hog: { make: newHog, step: stepHog, fit: (m, f, p) => fitHog(m, f, p, plantEnv), draw: ART.drawHog, tell: ART.drawHogTell },
  mantis: { make: newMantis, step: stepMantis, fit: fitMantis, draw: ART.drawMantis, tell: ART.drawMantisTell, place: placeMantis },
};

/** The rule object rides on the enemy as e.w: the game owns x, y and hp; the rules own states and timers. */
function rules(e) {
  if (!e.w) {
    e.w = KIND[e.type].make(e.x, e.y, R ? R.seq : 0);
    e.fig = figure(R ? R.seq++ : 0);
    e.clamp = (dmg) => dmg * e.w.damageMult;   // curled up, lying flat or closed: books do less
    if (e.type === 'snapdragon') e.anchor = { x: e.x, y: e.y };
    if (e.type === 'puff') e.float = true;   // it drifts over the vines
    if (e.type !== 'hog') e.cr = -100;   // only their attack hurts
  }
  e.w.x = e.x; e.w.y = e.y; e.w.r = e.r; e.w.flash = e.flash > 0;
  return e.w;
}

/** One monster, one step: m = the velocity the game should give it. */
function stepPlant(e, dt, m) {
  plantEnv.player = player;
  const w = rules(e), was = w.state, pace = e.speed / (e.type === 'snapdragon' ? 1 : e.type === 'puff' ? PLANTS.puff.speed : e.type === 'hog' ? PLANTS.hog.walk : PLANTS.mantis.creep);
  if (e.type === 'hog') {
    plantEnv.friends.length = 0;
    enemies.forEach((o, id) => { if (o !== e && !o.dead && o.type !== 'hog' && o.type !== 'snapdragon' && o.type !== 'boss') plantEnv.friends.push({ id, x: o.x, y: o.y, r: o.r }); });
  }
  const events = KIND[e.type].step(w, dt, plantEnv);
  for (const v of events) {
    if (v.type === 'hit') sim.hurtPlayer(w.x, w.y, v.by, !!e.elite);
    else if (v.type === 'warn') sound.play('spawn');
    else if (v.type === 'pages') throwPages(v);
    else if (v.type === 'pop') { popCloud(v); throwPages(seedPages(v.x, v.y, R.rng.float(0, 6.283))); e.dead = true; }   // it swelled already
    else if (v.type === 'crush') handle(crush(R.v, v.x, v.y, v.r), w.angle);
    else if (v.type === 'knock') { const o = enemies[v.id]; if (o) { o.vx += v.dx * v.force; o.vy += v.dy * v.force; } }
  }
  if (e.type === 'snapdragon') return;
  if (e.type === 'hog') {
    e.cr = w.state === 'walk' ? undefined : -100;
    if (w.state === 'roll' || was === 'roll') { e.x = w.x; e.y = w.y; e.vx = e.vy = 0; return; }   // exactly along the lane it showed
  }
  m.x = ((w.x - e.x) / dt) * pace; m.y = ((w.y - e.y) / dt) * pace;
}

for (const type of Object.keys(KIND)) {
  const K = KIND[type];
  const pose = (e) => { const f = K.fit(rules(e), e.fig, player); f.x = e.x; f.y = e.y; f.r = e.r; f.flash = e.flash > 0; return f; };
  addMonster(type, {
    step(e, dt, m) { if (R && dt > 0) stepPlant(e, dt, m); },
    draw(ctx, e) { if (e.w) K.draw(ctx, pose(e), artEnv()); },
    tell(ctx, e) { if (e.w) K.tell(ctx, pose(e), artEnv()); },
  });
}

/** A monster's pages, at the rules' own speed. */
function throwPages(v) {
  setHazPat(`page:${v.by}`); sound.play('shoot');
  for (const p of v.list) shootHazard(p.x, p.y, Math.atan2(p.vy, p.vx), Math.hypot(p.vx, p.vy) / (game.diff?.hazardSpeed || 1));
}

function popCloud(pop) {
  addCloud(R.clouds, pop);
  const c = R.clouds[R.clouds.length - 1];
  c.fig = {}; c.burst = figure();
  sound.play('shoot');
}

/** Ambushers appear where they can lie in wait, not at the room's edge: their arrival marker moves there first. */
function placeAmbushers() {
  for (const t of telegraphs) {
    const K = KIND[t.type];
    if (!K?.place || t.placed) continue;
    t.placed = true;
    const spot = K.place(hashString(`lie:${game.seed}:${game.wingN}:${game.wave}:${R.seq++}`), lieEnv());
    if (spot) { t.x = spot.x; t.y = spot.y; }
  }
}

function stepPlants(dt) {
  placeAmbushers();
  for (const e of enemies) if (e.anchor) {   // rooted: nothing moves it, and no vine covers a bare root
    e.x = e.anchor.x; e.y = e.anchor.y; e.vx = e.vy = 0;
    if (e.type === 'root' && R.v.blocked[((e.y / CELL) | 0) * COLS + ((e.x / CELL) | 0)]) handle(crush(R.v, e.x, e.y, e.r));
  }
  for (const e of stepClouds(R.clouds, R.sneeze, dt, plantEnv)) if (e.type === 'sneeze') { sound.play('ping'); floatText(player.x, player.y - 30, 'SNEEZE!', '#ffe9a8', 14, 0.8); }
  for (const c of R.clouds) { fitCloud(c, c.fig, player); fitBurst(c, c.burst); }
}

function drawCorpses(ctx) {
  for (let i = R.corpses.length - 1; i >= 0; i--) {
    const c = R.corpses[i], age = game.time - c.at, keep = c.keep || 0.5;
    if (age > keep) R.corpses.splice(i, 1); else c.draw(ctx, override(c.fig, 'defeated', age, keep), artEnv());
  }
}

// ---------------------------------------------------------------- the vines
/** The vines changed shape: walkers' walls and paths follow at once. */
function rebuild() { arena.wrects = arena.rects.concat(blockedRects(R.v)); resetFlow(); }

/** Act on what the rules say happened. a = the way the thing that cut was flying. */
function handle(events, a = 0) {
  let paths = false;
  for (const e of events) {
    if (e.type === 'paths') paths = true;
    else if (e.type === 'snareWarn') sound.play('spawn');
    else if (e.type === 'snare') snared(e);
    else if (e.type === 'cut') { vineCut(R.view, e, a); if (R.cutT <= 0) { sound.play('hit', 0.5); R.cutT = 0.12; } R.cuts++; }
  }
  if (paths) rebuild();
}

/** A snare closed. If it caught you: one heart and a shove out of the cell (a dash slips through). Then the cell closes like any vine. */
function snared(e) {
  if (e.caught && player.dashT <= 0) { if (!(game.boss && !game.boss.landed)) sim.hurtPlayer(e.x, e.y, 'vine'); pushOut(e); }   // its warning lay under a boss who just landed on you: only the shove
  handle(shut(R.v, e.i, vineEnv(), e.max));
}
/** Put the player just outside the cell, by the shortest way that isn't a shelf or a closed vine. */
function pushOut(c) {
  const d = CELL / 2 + player.r + 1;
  const ways = [[c.x - d, player.y], [c.x + d, player.y], [player.x, c.y - d], [player.x, c.y + d]]
    .filter(([x, y]) => x > player.r && y > player.r && x < W - player.r && y < H - player.r && !R.v.blocked[((y / CELL) | 0) * COLS + ((x / CELL) | 0)])
    .sort((a, b) => Math.hypot(a[0] - player.x, a[1] - player.y) - Math.hypot(b[0] - player.x, b[1] - player.y));
  if (ways[0]) [player.x, player.y] = ways[0];
}

function vineEnv() {
  R.keep.length = 0;
  for (const t of telegraphs) R.keep.push({ x: t.x, y: t.y, r: 40 });
  if (game.boss?.pn) R.keep.push({ x: game.boss.x, y: game.boss.y, r: 80 });
  return { player, enemies, pickups, keepClear: R.keep, noise: isNoisy() ? game.noise.n : 0, noiseEffect: isNoisy(), noises: R.noises, thick: game.boss?.pn?.thick || 0 };
}

/** Everything of yours that moves through a vine cuts it: thrown books, orbiting books, the cat, a dash. */
function cutting(dt) {
  const v = R.v;
  for (const b of books) {
    let x0 = b.cutX ?? b.x - b.vx * dt, y0 = b.cutY ?? b.y - b.vy * dt;
    if (Math.abs(b.x - x0) > 90 || Math.abs(b.y - y0) > 90) { x0 = b.x; y0 = b.y; }   // Bouncy Bookmark: it came in through the far wall
    b.cutX = b.x; b.cutY = b.y;
    const ev = cut(v, b, x0, y0, b.x, b.y, b.r);
    if (ev.length) handle(ev, Math.atan2(b.vy, b.vx));
  }
  const orbs = stats.orbiters ? orbiterPositions() : [];
  for (let i = 0; i < orbs.length; i++) swing(`orbit${i}`, orbs[i].x, orbs[i].y, ORBIT_CUT);
  for (let i = 0; i < cats.length; i++) swing(`cat${i}`, cats[i].x, cats[i].y, CAT_CUT);
  if (player.dashT > 0) { swing('dash', player.x + player.dx * 14, player.y + player.dy * 14, player.r + 4); R.dashing = true; }
  else if (R.dashing) { R.dashing = false; forget(v, 'dash'); R.last.delete('dash'); }
}
function swing(source, x, y, r) {
  let p = R.last.get(source);
  if (!p) R.last.set(source, (p = { x, y }));
  const far = Math.abs(x - p.x) > 90 || Math.abs(y - p.y) > 90;
  const ev = cut(R.v, source, far ? x : p.x, far ? y : p.y, x, y, r);
  if (ev.length) handle(ev, Math.atan2(y - p.y, x - p.x));
  p.x = x; p.y = y;
}

function stepVines(dt) {
  cutting(dt);
  R.cutT = Math.max(0, R.cutT - dt);
  // a pickup that fell into a closed cell (a monster died over it) is cut free: nothing is ever walled in
  for (const k of pickups) if (R.v.blocked[((k.y / CELL) | 0) * COLS + ((k.x / CELL) | 0)]) handle(crush(R.v, k.x, k.y, PICKUP_CLEAR));
  handle(vineStep(R.v, dt, vineEnv()));
  R.noises.length = 0;
  fitVines(R.v, R.view, dt, isNoisy() ? game.noise.n : 0, isNoisy());
  stepPlants(dt);
  for (const v of stepSeedRings(R.seeds, dt)) throwPages(v);
  R.tipT -= dt;
  if (R.tipT <= 0 && !tipSeen('vines-tip')) { markTip('vines-tip'); toast(VINE_TIP, 4200, true); }
}

/** A few seconds of growth before you arrive, so the room opens with vines in it (never near you). */
function headStart(seconds) {
  const e = { player: { x: W / 2, y: H / 2, r: player.r }, noise: 0 };
  for (let t = 0; t < seconds; t += 1 / 20) vineStep(R.v, 1 / 20, e);
}

function newRoom() {
  const opts = wingDef().vines || {}, room = { cols: COLS, rows: ROWS, cell: CELL, solid: arena.solid, walk: arena.walk || arena.solid };
  const v = newVines(roomSeed('vines'), room, opts);
  return { v, view: vineView(v), art: ART.makeVines({ w: W, h: H, cell: CELL, cols: COLS, rows: ROWS, solid: arena.solid }),
    keep: [], noises: [], last: new Map(), dashing: false, cutT: 0, cuts: 0, tipT: 1.2,
    seq: 1, seeds: [], clouds: [], sneeze: newSneeze(), sneezeFig: {}, corpses: [], rng: new Rng(roomSeed('sneeze')) };
}

function drawFloor(ctx) {
  if (!R) return;
  for (const c of R.clouds) ART.drawPollen(ctx, c.fig, artEnv());
  ART.drawVines(ctx, R.art, R.view, artEnv());
  drawCorpses(ctx);
}
function drawOver(ctx) { if (R) for (const c of R.clouds) if (c.t < 0.3) ART.drawPuff(ctx, c.burst, artEnv()); }
function drawLit(ctx) {
  if (!R) return;
  for (const c of R.clouds) ART.drawPollenTell(ctx, c.fig, artEnv());
  ART.drawVinesTell(ctx, R.art, R.view, artEnv());
  drawWarnings(ctx);
}
/** The two warnings with no art of their own: the cell a snare will close, and a beaten puff swelling before its seeds. */
function drawWarnings(ctx) {
  const s = R.v.snare;
  ctx.save();
  ctx.strokeStyle = '#ff4d5e'; ctx.fillStyle = 'rgba(255, 77, 94, 0.35)'; ctx.lineWidth = 3;
  if (s) {
    const h = CELL / 2, in_ = h * s.k;
    ctx.strokeRect(s.x - h, s.y - h, CELL, CELL); ctx.fillRect(s.x - in_, s.y - in_, in_ * 2, in_ * 2);
    ctx.beginPath(); ctx.arc(s.x, s.y, 34 - 14 * s.k, 0, 6.283); ctx.stroke();   // closing in, so it shows around you
  }
  for (const r of R.seeds) { ctx.beginPath(); ctx.arc(r.x, r.y, 10 + 14 * (r.t / r.dur), 0, 6.283); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}
function drawAbove(ctx) { if (R && R.sneeze.left > 0) ART.drawSneeze(ctx, fitSneeze(R.sneeze, player, player.aim, R.sneezeFig), artEnv()); }

function paintFloor(g) {
  ART.paintFloor(g, W, H, (roomSeed('floor') % 97) + 1);
}

addMechanic('vines', {
  roomStart() {
    R = newRoom();
    headStart(wingDef().vines?.head ?? 9);
    arena.walk = R.v.blocked;   // the rules keep it up to date: shelves and closed cells (nav.js reads it for walls, spawns and paths)
    fitVines(R.v, R.view, 0);
    rebuild();
  },
  step(dt) { if (R) { plantEnv.player = player; stepVines(dt); } },
  noise(x, y, loud) { if (R?.v.steer && R.noises.length < 8) R.noises.push({ x, y, loud: loud ?? 1 }); },
  kill(e, src) {
    if (!R) return;
    // Pop-up Book: its burst cuts too
    if (stats.popRadius && !(isStatusSource(src) && src !== 'pop')) handle(crush(R.v, e.x, e.y, stats.popRadius));
    if (e.type === 'root') rootKilled(e);
    else if (e.type === 'boss') { if (e.remains) R.corpses.push(e.remains(e)); }
    else if (e.type === 'puff' && e.w) for (const v of popPuff(e.w)) { if (v.type === 'pop') { popCloud(v); R.seeds.push(newSeedRing(v.x, v.y, R.rng.float(0, 6.283))); } }   // beaten, it still bursts
    else if (KIND[e.type] && e.w) {
      const K = KIND[e.type], fig = K.fit(e.w, figure(e.fig.seed), player);
      fig.x = e.x; fig.y = e.y; fig.flash = false;
      R.corpses.push({ at: game.time, fig, draw: K.draw });
    }
  },
  throw(p) { if (R && R.sneeze.left > 0) p.aim += scatterAngle(R.sneeze, R.rng); return false; },   // a sneeze scatters your books
  leave() { R = null; },   // the vine sheets (two canvases) go with it
  drawFloor,
  drawOver,
  drawLit,
  drawAbove,
  aimable: (e) => e.type !== 'boss' || hurtable(e),   // while it regrows, the books go for the roots
  drawHud(ctx, left = 8, top = 78) { if (R) ART.drawVineNoise(ctx, left, top, R.view, artEnv()); },
  paintFloor,
  paintShelf(g, s) { ART.paintShelf(g, s.x, s.y, s.w, s.h, (((s.x * 7 + s.y * 13) / 30) | 0) % 89 + 1); },
});

/** The running room's vines (null outside one): the debug hook, the bot and QA read it. */
export const vineRoom = () => R && { vines: R.v, share: blockedShare(R.v), cuts: R.cuts };
