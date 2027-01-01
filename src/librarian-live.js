// The playable librarians in the game: who works tonight, their rules each step, what their events do and how they are drawn.
// Rules: src/librarians.js (+ small-duel.js). Art: src/art/librarians-2.js (covers all five), joined only through src/fit/librarians.js.
// Every call here does nothing for the Book Courier, so the courier plays and draws exactly as before.
import { game, player, stats, enemies, hazards, settings, courier, progress, setProgress, saveProgress, tester, sound, bodyScale, tips, markTip } from './state.js';
import { newLibrarian, tonight, applyLibrarian, stepLibrarian, duelCalm, tryHurl, librarianById, LIBRARIANS, planRescue, roster, savePick, rescueSpot, rescueCleared, canDuel, holdDuel, tapDuel, cancelDuel, duelView } from './librarians.js';
import { drawLibrarian, drawLibrarianOver, drawLibrarianAbove, librarianGhost, warmLibrarian, drawTrap, drawTrapTop, drawDuelReady, drawCalledOut, drawDuelist, SMALL_SHOT } from './art/librarians-2.js';
import { drawDuelRing, drawHandClose, drawHugeBook, drawDuelResult, duelLayout } from './art/western.js';
import { fitRing, fitHand, fitResult } from './fit/western.js';
import { SMALL } from './small-duel.js';
import { DUEL } from './duel.js';
import { floatText } from './effects.js';
import { mech } from './mechanics.js';
import { drawHiss, drawHissTop, drawSweep, drawSweepTop, drawHurled, drawBucketPips, drawHelpSign, FREED_LIFE } from './art/librarians.js';
import { W, H, COLS, ROWS, CELL, isSolidPx } from './arena.js';
import { roomsIn, roomKind } from './story.js';
import { addLibrarian } from './book-progress.js';
import { newsFor, seenFlag, rescueFlag, playedFlag, isFresh } from './librarian-news.js';
import { showNewLibrarian, closeNews, newsOpen } from './librarian-news-screen.js';
import { CUT } from './story-lines.js';
import { makeCourier, poseOf } from './courier-motion.js';
import { toast } from './screens.js';
import { mountWho } from './art/librarians.js';
import { SHELF_CSS } from './art/shelf.js';
import { baseStats } from './upgrades.js';
import { applyRenovations } from './meta.js';
import { applyKits } from './kits.js';
import { fitLibrarian, fitCalledOut, fitDuelist, fitShot } from './fit/librarians.js';
import { hashString } from './util.js';
import { clearSpot } from './special-rooms.js';
import { HELP, BODY } from './specials/place.js';
import { walkGrid } from './nav.js';
import { isWaterType } from './water-enemies.js';
import { lead } from './looks-live.js';
import { burst } from './effects.js';
import { sim } from './sim.js';
import { PLAYER } from './palette.js';

let s = null;                 // the rules' state, fresh per room
let plan = null;              // the trapped librarian of this run: { id, room, spot, freed, at }
const still = makeCourier();  // never moves: the trapped librarian's pose
const f = {};                 // the art's state, one object for good
const notes = {};             // what happened since the last step: threw, shushed, hurt, cheer
let beaten = 0;               // enemies beaten since the last step (the Deputy's meter)
let calm = false;             // the Deputy's duel is on: the room holds its breath
let hold = null;              // SHHH! held to call a duel: { t, k, called }
let shot = null;              // the page a missed draw sends back: { e, t, flight, x, y, dodged }
let steppedAt = 0;            // performance.now() of the last step, for a DRAW tapped between frames
export const active = () => !!s && !!s.rule;
export const note = (k) => { if (s?.rule) notes[k] = true; };

let testerPick = null;        // tester mode's choice, kept for this visit only
const picked = () => (tester.on && testerPick) || progress.books?.who;

/** Run start: the one place that says who plays. Returns the stats with the librarian's hearts and speed. */
export function startRun(mode, stats) {
  game.who = tonight(picked(), mode, roster(progress.books?.librarians, tester.on));
  const kinds = mode === 'story' ? Array.from({ length: roomsIn(game.wingN) }, (_, i) => roomKind(game.wingN, i + 1)) : null;
  plan = kinds && planRescue(game.seed, game.wingN, kinds, [...(progress.books?.librarians || []), game.who]);   // never the one you are playing (a tester may play one not found)
  roomStart(0);   // drawn as themselves at once, behind the Head Start cards too
  announced = [];
  worked(mode);
  return applyLibrarian(stats, game.who);
}

/** A shift starts with them: the NEW mark in "Who works tonight?" goes. */
function worked(mode) { if (mode === 'story' && !tester.on && game.who !== 'courier') markTip(playedFlag(game.who)); }

/** A saved run comes back with the librarian it had, whatever is picked now. */
export function resumeRun(who) {
  game.who = who;
  announced = [];
  worked('story');
  plan = planRescue(game.seed, game.wingN, Array.from({ length: roomsIn(game.wingN) }, (_, i) => roomKind(game.wingN, i + 1)), [...(progress.books?.librarians || []), who]);
}

export function roomStart(n) {
  s = game.who === 'courier' ? null : newLibrarian(game.who, hashString(`${game.seed}:${game.wingN}:${n}`));
  for (const k in notes) delete notes[k];
  if (s) warmLibrarian(s.id);
  for (const e of enemies) e.flee = 0;
  beaten = 0; calm = false; hold = null; shot = null;
}
/** Whoever is trapped in this room gets a place: once the room is whole, so never on a special room's own things. */
export function placeRescue(n) {
  if (!plan || plan.room !== n || plan.freed) return;
  plan.spot = null;
  for (const size of [HELP, BODY, null]) plan.spot ??= rescueSpot(`${game.seed}:${game.wingN}`, { W, H, free: (x, y) => free(x, y) && (!size || clearSpot(x, y, size)), player: { x: W / 2, y: H / 2 } });
  warmLibrarian(plan.id);
}
const free = (x, y) => x > 0 && y > 0 && x < W && y < H && !isSolidPx(walkGrid(), x, y);

/** The room was cleared: whoever was trapped in it is free and saved at once, so a later loss keeps them. */
export function roomCleared() {
  if (s?.rule === 'duel') { cancelDuel(s).forEach(run); calm = false; hold = null; shot = null; }
  for (const ev of rescueCleared(plan, game.wave)) {
    plan.at = game.time;
    if (!tester.on) { setProgress(addLibrarian(progress, ev.id)); saveProgress(); markTip(rescueFlag(ev.id, game.wingN)); }   // tester runs unlock nothing
    toast(`You freed ${nameOf(ev.id)}!`, 3600, true);
    sound.play('upgrade');
  }
}

/** The trapped figure, then a short freed hop. Drawn with the cats, under the pages and the lights. */
const rescueShown = () => !!plan?.spot && plan.room === game.wave && game.state !== 'title' && game.state !== 'gameover' && (!plan.freed || game.time - plan.at < FREED_LIFE);
const rf = {};
export function drawRescue(ctx) {
  if (!rescueShown()) return;
  rf.act = plan.freed ? 'freed' : 'trapped'; rf.k = plan.freed ? (game.time - plan.at) / FREED_LIFE : 0; rf.t = game.time; rf.motion = settings.motion;
  drawLibrarian(ctx, plan.id, plan.spot, poseOf(still, Math.PI / 2, settings.motion), 0, false, bodyScale(), rf);
}

export function step(dt) {
  if (!s) return;
  const p = player;
  const env = { x: p.x, y: p.y, moving: Math.hypot(p.vx, p.vy) > 20, dashing: p.dashT > 0, down: game.state === 'dying', ...notes };
  for (const k in notes) delete notes[k];
  if (s.rule === 'hiss') env.enemies = enemies.filter((e) => !(e.type === 'worm' && e.leader && !e.leader.dead));   // a worm's body follows its head
  if (s.rule === 'mop') env.pages = hazards;
  if (s.rule === 'traps') { env.enemies = enemies; env.aim = p.aim; env.free = free; }
  if (s.rule === 'duel') { Object.assign(env, duelEnv(), { beaten }); beaten = 0; steppedAt = performance.now(); if (game.state === 'playing') stepHold(dt); }
  for (const ev of stepLibrarian(s, dt, env)) run(ev);
  if (s.rule === 'duel') { calm = duelCalm(s).running; stepShot(dt); }
}
const run = (ev) => ON[ev.type]?.(ev);

// ---------------------------------------------------------------- the Deputy
const duelEnv = () => ({ x: player.x, y: player.y, enemies, bigDuel: !!game.boss || !!mech.bigDuel?.(), down: game.state === 'dying', noise: game.noise.n });
function stepHold(dt) {
  if (auto !== null) autoDuel();
  if (!hold || hold.called) return;
  hold.t += dt;
  const r = holdDuel(s, hold.t, duelEnv());
  hold.k = r.k; hold.called = r.k >= 1;
  r.events.forEach(run);
  if (!hold.called && !canDuel(s, duelEnv())) hold = null;   // nobody left in reach: the release is a plain SHHH! again
}
/** The Deputy's own duel is on: The Western's room duel waits for it. */
export const duelling = () => !!(s?.rule === 'duel' && s.duel);
/** SHHH! (button, key or pad) went down. True = the duel used it, so no SHHH! now. */
export function shhhDown() {
  if (s?.rule !== 'duel' || game.state !== 'playing') return false;
  if (s.duel) {
    const r = tapDuel(s, Math.min(0.05, Math.max(0, (performance.now() - steppedAt) / 1000)));
    r.events.forEach(run);
    return r.used;
  }
  if (!canDuel(s, duelEnv())) return false;
  hold = { t: 0, k: 0, called: false };
  return true;
}
/** SHHH! was let go. True = it was held too short to call a duel: do the ordinary SHHH! now. */
export function shhhUp() {
  const plain = !!hold && !hold.called;
  hold = null;
  return plain;
}
/** What the SHHH button shows instead of its own face, or null: { k: ring 0..1, label }. */
export function button() {
  if (s?.rule !== 'duel') return null;
  if (s.duel) { const v = duelView(s); return v && { k: 1, label: v.button === 'draw' ? 'DRAW' : 'DUEL' }; }
  if (hold && !hold.called) return { k: hold.k, label: 'DUEL' };
  return canDuel(s, duelEnv()) ? { k: 1, label: 'HOLD\nDUEL' } : null;
}
export const hushed = () => calm;
/** A missed draw: the page flies for `flight` seconds; a DASH in that time gets out of its way. */
function stepShot(dt) {
  if (!shot) return;
  shot.t += dt;
  if (player.dashT > 0) shot.dodged = true;
  if (shot.t < shot.flight) return;
  if (!shot.dodged) sim.hurtPlayer(shot.x, shot.y, shot.type);
  shot = null;
}

/** What each event of the rules does to the game. */
const ON = {
  hissStart(ev) { player.inv = Math.max(player.inv, ev.cover); },
  hiss({ scared, flinched }) {
    for (const { e, t, vx, vy } of scared) {
      e.vx += vx; e.vy += vy; e.flee = t; e.flash = 0.09;
      if (e.atkT !== undefined) e.atkT = Math.max(e.atkT, 1.2);   // the wind-up is dropped
      if (e.shootT !== undefined) e.shootT = Math.max(e.shootT, 1);
    }
    for (const { e, t } of flinched) e.stun = Math.max(e.stun, t);   // a boss only flinches: its timers stand still that long
    sound.play('shhh');
  },
  sweep({ pages }) {
    for (const h of pages) { const i = hazards.indexOf(h); if (i >= 0) { hazards.splice(i, 1); burst(h.x, h.y, 4, ['#d9fff2', '#7fd8e8'], 80, 0.25); } }
    sound.play('pickup');
  },
  bucketFull() { sound.play('ready'); },
  hurl({ x, y, angles, damage }) {
    for (const a of angles) sim.spawnBook(x + Math.cos(a) * 14, y + Math.sin(a) * 14, a, { bonus: true, hurled: true, dmgMult: damage, look: null, color: PLAYER.book });
    sound.play('throw', 1.3);
  },
  trapLaid({ x, y }) { burst(x, y, 5, ['#cdd8a6', '#fff'], 50, 0.25); },
  trapBurst({ traps, hits }) {
    for (const { x, y } of traps) burst(x, y, 16, ['#d3fff3', '#cdd8a6', '#fff'], 200, 0.45);
    for (const { e, damage } of hits) sim.damageEnemy(e, damage * stats.damage, 0, 0, false, 'other');
    sound.play('explode', 1.2);
  },
  duelReady() { floatText(player.x, player.y - 30, 'DUEL ready: hold SHHH!', '#8ff0dc', 16, 1.6); sound.play('ready'); },
  duelStart() { sound.play('boss', 1.6); },
  duelCue({ cue }) { if (cue === 'stare' || cue === 'ring') sound.play('ring'); else if (cue === 'now') sound.play('ready'); },
  duelResult({ result }) { sound.play(result === 'clean' ? 'upgrade' : 'hurt', result === 'clean' ? 1.3 : 0.7); },
  duelClean({ e, damage }) {
    if (e.edition === 'hardback') e.edition = undefined;   // the one big book goes through the cover
    burst(e.x, e.y, 24, ['#ffffff', '#8ff0dc'], 240, 0.5);
    sim.damageEnemy(e, damage, 0, 0, false, 'other');
  },
  duelShot({ e, flight }) { shot = { type: e.type, x: e.x, y: e.y, t: 0, flight, dodged: false }; sound.play('shoot'); },
  duelEnd() { calm = false; },
};
/** A kill. A bookworm's seven pieces count as one. */
export const killed = (e) => { if (s?.rule === 'duel') beaten += e.type === 'worm' ? 1 / 7 : 1; };

/** A throw is due: true = the Janitor's bucket is full and this throw is the hurl instead. */
export const tryThrow = (aim) => !!s && tryHurl(s, aim);
/** A book of the hurled bucket is drawn as a page. */
export const drawPage = (ctx, b) => drawHurled(ctx, b.x, b.y, Math.atan2(b.vy, b.vx), game.time, settings.motion, b.scale || 1);

// ---------------------------------------------------------------- scared enemies walk away (called by enemies.js)
const TURNS = [0, 1.2, -1.2, 2.3, -2.3];
/** True = this enemy is busy walking away: `move` is set and its own behaviour is skipped. */
export function steer(e, dt, move) {
  if (calm && s.duel?.e === e) return true;   // the one called out stands still
  if (!(e.flee > 0)) return false;
  e.flee -= dt;
  const away = Math.atan2(e.y - player.y, e.x - player.x), look = e.r + 10;
  for (const t of TURNS) {   // round a shelf rather than into it
    const a = away + t, x = e.x + Math.cos(a) * look, y = e.y + Math.sin(a) * look;
    if (!isWaterType(e.type) && (x < 0 || y < 0 || x >= COLS * CELL || y >= ROWS * CELL || isSolidPx(walkGrid(), x, y))) continue;
    move.x = Math.cos(a) * e.speed; move.y = Math.sin(a) * e.speed;
    break;
  }
  return true;
}
/** While a duel runs, after an enemy's own step: slower, and its next attack waits. */
export function slow(e, dt, move) {
  if (!calm) return;
  move.x *= SMALL.pace; move.y *= SMALL.pace;
  if (e.atkT !== undefined) e.atkT += dt;
}

// ---------------------------------------------------------------- drawing
const shown = () => s?.rule && game.state !== 'title' && game.state !== 'gameover';
/** Floor layer: called every frame before the telegraphs; also fits the rules' state to the art. */
export function drawFloor(ctx) {
  if (!shown()) return;
  fitLibrarian(s, f, settings.motion);
  if (f.act === 'hiss' || f.act === 'hiss-windup') drawHiss(ctx, player, f);
  else if (f.act === 'sweep') drawSweep(ctx, player, f);
  for (const tr of f.traps) drawTrap(ctx, tr, game.time, settings.motion);
}
/** True when drawFloor() will draw nothing. */
export const floorClear = () => !shown() || (!s.traps?.length && !['hiss', 'hiss-windup', 'sweep'].includes(f.act));
/** After the lighting: what has to read in the dark. */
export function drawTop(ctx, gs) {
  if (rescueShown() && !plan.freed) {   // drawn again after the lights: found at a glance in a dark corner
    ctx.save(); ctx.globalAlpha = 0.85; drawRescue(ctx); ctx.restore();
    drawHelpSign(ctx, plan.spot, game.time, settings.motion);
  }
  if (!shown()) return;
  if (f.act === 'hiss' || f.act === 'hiss-windup') drawHissTop(ctx, player, f);
  else if (f.act === 'sweep') drawSweepTop(ctx, player, f);
  if (s.rule === 'mop') drawBucketPips(ctx, player, s.bucket, gs, game.time, settings.motion);
  for (const tr of f.traps) drawTrapTop(ctx, tr, game.time, settings.motion);
  if (s.rule === 'duel') drawDuel(ctx, gs);
}
const called = {}, duelist = {}, ring = {}, hand = {}, book = {}, card = {}, artEnv = { motion: true };
function drawDuel(ctx, gs) {
  const t = game.time, motion = (artEnv.motion = settings.motion), v = duelView(s);
  if (!v) { if (!s.duel) drawDuelReady(ctx, player, f.charge, gs, t, motion); }
  else {
    const d = s.duel.d, e = v.e, hit = Math.max(46, e.r * 3), at = duelLayout(W, H, e, hit, { x: W - 80, y: H - 80, r: 60 }, player);
    if (fitCalledOut(v, t, called, motion)) drawCalledOut(ctx, e, called);
    if (fitDuelist(v, player, t, duelist, motion)) drawDuelist(ctx, e, duelist);
    if (fitRing(d, v, e.x, e.y, hit, at.r0, ring)) drawDuelRing(ctx, ring, artEnv);
    const hx = at.hand.x, hudSide = hx + at.hand.w > W - 190 || hx < 230;   // keep the close-up under the hearts, combo and pause button
    if (fitHand(d, v, hand)) drawHandClose(ctx, hx, hudSide ? Math.max(at.hand.y, 150) : at.hand.y, at.hand.w, at.hand.h, hand, artEnv);
    if (fitShot(v, player, SMALL_SHOT, book)) drawHugeBook(ctx, book, artEnv);
    if (fitResult(d, v, card)) drawDuelResult(ctx, e.x, e.y - e.r - 44, card, artEnv);
  }
  if (shot) {   // the page coming back: red like every enemy page, and bigger
    const k = shot.t / shot.flight, x = shot.x + (player.x - shot.x) * k, y = shot.y + (player.y - shot.y) * k;
    ctx.save(); ctx.translate(x, y); ctx.rotate(motion ? t * 9 : 0.4);
    ctx.fillStyle = '#ff4d5e'; ctx.fillRect(-9, -9, 18, 18); ctx.fillStyle = '#ffffff'; ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  }
}
/** No hurt blink for the Cat's own cover after a DASH. */
export const covered = () => !!s && s.cover > 0;
/** The player, instead of the courier's puppet. */
export function drawBody(ctx, pose, studs, coffee, gs) {
  fitLibrarian(s, f, settings.motion);
  drawLibrarian(ctx, s.id, player, pose, studs, coffee, gs, f);
}
/** What says who this is, once more over a level 3 costume. After drawBody(). */
export const drawFace = (ctx, pose, gs) => drawLibrarianOver(ctx, s.id, lead.build, player, pose, gs, f);
export const drawAbove = (ctx, pose) => drawLibrarianAbove(ctx, s.id, courier, player, pose);
export const ghost = () => librarianGhost(s.id);
export const nameOf = (id) => librarianById(id).name;
// ---------------------------------------------------------------- "Who works tonight?", before a story run once someone is rescued
/** True = the choice is on screen and `go` runs from its Start button. False = nobody to choose from: start as before. */
export function askWho(go) {
  const rescued = roster(progress.books?.librarians, tester.on);
  if (!LIBRARIANS.some((l) => l.book && rescued.includes(l.id))) return false;
  closeWho();
  if (!document.getElementById('whoCss')) document.head.append(Object.assign(document.createElement('style'), { id: 'whoCss', textContent: SHELF_CSS }));
  const el = document.createElement('div');
  el.id = 'whoScreen';
  el.style.cssText = 'position:fixed;inset:0;z-index:40;overflow:hidden;background:#35211a';
  document.body.append(el);
  const pick = (id) => { if (tester.on) testerPick = id; else { setProgress(savePick(progress, id)); saveProgress(); } sound.play('click'); };
  const back = document.getElementById('story')?.hidden === false ? 'Books' : 'Title';   // what is underneath
  const list = LIBRARIANS.map((l) => ({
    id: l.id, found: !l.book || rescued.includes(l.id), book: l.book, line: l.line, fresh: rescued.includes(l.id) && isFresh(l.id, tips.seen),
    hearts: applyKits(applyRenovations(applyLibrarian(baseStats(), l.id), progress), progress.bag, 'story').maxHp,   // as the HUD will show them
  }));
  const screen = mountWho(el, {
    list, back, tonight: tonight(picked(), 'story', rescued), safe: safeArea(),
    onPick: pick, onBack: () => { sound.play('click'); closeWho(); }, onStart: (id) => { pick(id); closeWho(); go(); },
  });
  onResize = () => screen.paint();
  addEventListener('resize', onResize);
  el.querySelector('.art-hit[data-id="start"]')?.focus();
  return true;
}
let onResize = null;
export function closeWho() {
  if (onResize) removeEventListener('resize', onResize);
  onResize = null;
  document.getElementById('whoScreen')?.remove();
}
// ---------------------------------------------------------------- "New librarian!": once each, when their chapter ends, before the end screen
let announced = [];           // names shown at this chapter end, for the end screen's row
export const newsUp = newsOpen;
export const newNames = () => announced;

/** At most one screen a chapter end (newsFor says whose), then `next()`. Nobody to show: `next()` at once. */
export function announce(next) {
  if (newsOpen()) return;
  const { show: id, quiet } = newsFor({ rescued: progress.books?.librarians, seen: tips.seen, story: game.mode === 'story', tester: tester.on, known: LIBRARIANS.map((l) => l.id), picked: progress.books?.who, worked: game.who, wing: game.wingN });
  for (const q of quiet) markTip(seenFlag(q));
  if (!id) { next(); return; }
  const hearts = (who) => applyKits(applyRenovations(applyLibrarian(baseStats(), who), progress), progress.bag, 'story').maxHp;
  const l = librarianById(id);
  const done = () => { markTip(seenFlag(id)); announced = [l.name]; sound.play('click'); closeNews(); next(); };
  try {
    showNewLibrarian({ id, name: l.name, line: l.line, cut: CUT[id], speed: l.speed, hearts: hearts(id), courierHearts: hearts('courier'), onLater: done, onPlay: () => { setProgress(savePick(progress, id)); saveProgress(); done(); } });
    sound.play('upgrade');
  } catch (e) { console.error(e); closeNews(); next(); }   // no picture: the result at once, and they are announced next time
}

/** The notch and home-bar insets in px (game.css sets --sa-*, turned with the page). */
function safeArea() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;padding:var(--sa-t) var(--sa-r) var(--sa-b) var(--sa-l)';
  document.body.append(probe);
  const c = getComputedStyle(probe), out = { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 };
  probe.remove();
  return out;
}

/** ?debug=1 only: what QA and the fairness bot look at. autoDuel(p) lets the bot duel: it calls when it can and draws clean with chance p. */
let auto = null, autoClean = null;
function autoDuel() {
  if (!s.duel) { autoClean = null; if (!hold && canDuel(s, duelEnv())) hold = { t: DUEL.callHold, k: 1, called: false }; return; }
  if (duelView(s)?.state !== 'now') return;
  autoClean ??= Math.random() < auto;
  if (autoClean) tapDuel(s, 0.02).events.forEach(run);
}
export const debug = { state: () => s, plan: () => plan, autoDuel: (p) => { auto = p; }, down: () => shhhDown(), up: () => shhhUp() };
