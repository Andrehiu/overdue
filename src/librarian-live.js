// The playable librarians in the game: who works tonight, their rules each step, what their events do and how they are drawn.
// Rules: src/librarians.js (+ small-duel.js). Art: src/art/librarians-2.js (covers all five), joined only through src/fit/librarians.js.
// Every call here does nothing for the Book Courier, so the courier plays and draws exactly as before.
import { game, player, stats, enemies, hazards, settings, courier, progress, setProgress, saveProgress, tester, sound, touch } from './state.js';
import { newLibrarian, tonight, applyLibrarian, stepLibrarian, tryHurl, librarianById, LIBRARIANS, planRescue, rescueSpot, rescueCleared } from './librarians.js';
import { drawLibrarian, drawLibrarianOver, drawLibrarianAbove, librarianGhost, warmLibrarian, drawTrap, drawTrapTop } from './art/librarians-2.js';
import { drawHiss, drawHissTop, drawSweep, drawSweepTop, drawHurled, drawBucketPips, drawHelpSign, FREED_LIFE } from './art/librarians.js';
import { W, H, COLS, ROWS, CELL, isSolidPx } from './arena.js';
import { roomsIn, roomKind } from './story.js';
import { addLibrarian } from './book-progress.js';
import { makeCourier, poseOf } from './courier-motion.js';
import { toast } from './screens.js';
import { mountWho } from './art/librarians.js';
import { SHELF_CSS } from './art/shelf.js';
import { baseStats } from './upgrades.js';
import { applyRenovations } from './meta.js';
import { applyKits } from './kits.js';
import { fitLibrarian } from './fit/librarians.js';
import { hashString } from './util.js';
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
export const active = () => !!s && !!s.rule;
export const note = (k) => { if (s?.rule) notes[k] = true; };

/** Run start: the one place that says who plays. Returns the stats with the librarian's hearts and speed. */
export function startRun(mode, stats) {
  game.who = tonight(progress.books?.who, mode, progress.books?.librarians);
  const kinds = mode === 'story' ? Array.from({ length: roomsIn(game.wingN) }, (_, i) => roomKind(game.wingN, i + 1)) : null;
  plan = kinds && planRescue(game.seed, game.wingN, kinds, progress.books?.librarians);
  roomStart(0);   // drawn as themselves at once, behind the Head Start cards too
  return applyLibrarian(stats, game.who);
}

export function roomStart(n) {
  s = game.who === 'courier' ? null : newLibrarian(game.who, hashString(`${game.seed}:${game.wingN}:${n}`));
  for (const k in notes) delete notes[k];
  if (s) warmLibrarian(s.id);
  for (const e of enemies) e.flee = 0;
  if (plan && plan.room === n && !plan.freed) {
    plan.spot = rescueSpot(`${game.seed}:${game.wingN}`, { W, H, free, player: { x: W / 2, y: H / 2 } });
    warmLibrarian(plan.id);
  }
}
const free = (x, y) => x > 0 && y > 0 && x < W && y < H && !isSolidPx(walkGrid(), x, y);

/** The room was cleared: whoever was trapped in it is free and saved at once, so a later loss keeps them. */
export function roomCleared() {
  for (const ev of rescueCleared(plan, game.wave)) {
    plan.at = game.time;
    if (!tester.on) { setProgress(addLibrarian(progress, ev.id)); saveProgress(); }   // tester runs unlock nothing
    toast(`${nameOf(ev.id)} is free. Pick who works tonight.`, 3600, true);
    sound.play('upgrade');
  }
}

/** The trapped figure, then a short freed hop. Drawn with the cats, under the pages and the lights. */
const rescueShown = () => !!plan?.spot && plan.room === game.wave && game.state !== 'title' && game.state !== 'gameover' && (!plan.freed || game.time - plan.at < FREED_LIFE);
const rf = {};
export function drawRescue(ctx) {
  if (!rescueShown()) return;
  rf.act = plan.freed ? 'freed' : 'trapped'; rf.k = plan.freed ? (game.time - plan.at) / FREED_LIFE : 0; rf.t = game.time; rf.motion = settings.motion;
  drawLibrarian(ctx, plan.id, plan.spot, poseOf(still, Math.PI / 2, settings.motion), 0, false, touch.enabled ? 1.3 : 1, rf);
}

export function step(dt) {
  if (!s) return;
  const p = player;
  const env = { x: p.x, y: p.y, moving: Math.hypot(p.vx, p.vy) > 20, dashing: p.dashT > 0, down: game.state === 'dying', ...notes };
  for (const k in notes) delete notes[k];
  if (s.rule === 'hiss') env.enemies = enemies.filter((e) => !(e.type === 'worm' && e.leader && !e.leader.dead));   // a worm's body follows its head
  if (s.rule === 'mop') env.pages = hazards;
  if (s.rule === 'traps') { env.enemies = enemies; env.aim = p.aim; env.free = free; }
  for (const ev of stepLibrarian(s, dt, env)) ON[ev.type]?.(ev);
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
};

/** A throw is due: true = the Janitor's bucket is full and this throw is the hurl instead. */
export const tryThrow = (aim) => !!s && tryHurl(s, aim);
/** A book of the hurled bucket is drawn as a page. */
export const drawPage = (ctx, b) => drawHurled(ctx, b.x, b.y, Math.atan2(b.vy, b.vx), game.time, settings.motion, b.scale || 1);

// ---------------------------------------------------------------- scared enemies walk away (called by enemies.js)
const TURNS = [0, 1.2, -1.2, 2.3, -2.3];
/** True = this enemy is busy walking away: `move` is set and its own behaviour is skipped. */
export function steer(e, dt, move) {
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
/** After the lighting: what has to read in the dark. */
export function drawTop(ctx, gs) {
  if (rescueShown() && !plan.freed) drawHelpSign(ctx, plan.spot, game.time, settings.motion);
  if (!shown()) return;
  if (f.act === 'hiss' || f.act === 'hiss-windup') drawHissTop(ctx, player, f);
  else if (f.act === 'sweep') drawSweepTop(ctx, player, f);
  if (s.rule === 'mop') drawBucketPips(ctx, player, s.bucket, gs, game.time, settings.motion);
  for (const tr of f.traps) drawTrapTop(ctx, tr, game.time, settings.motion);
}
/** No hurt blink for the Cat's own cover after a DASH. */
export const covered = () => !!s && s.cover > 0;
/** The player, instead of the courier's puppet. under/over are the level-3 costume's two halves. */
export function drawBody(ctx, pose, studs, coffee, gs, under, over) {
  fitLibrarian(s, f, settings.motion);
  under();
  drawLibrarian(ctx, s.id, player, pose, studs, coffee, gs, f);
  over();
  drawLibrarianOver(ctx, s.id, lead.level > 2 ? lead.build : null, player, pose, gs, f);
}
export const drawAbove = (ctx, pose) => drawLibrarianAbove(ctx, s.id, courier, player, pose);
export const ghost = () => librarianGhost(s.id);
export const nameOf = (id) => librarianById(id).name;
// ---------------------------------------------------------------- "Who works tonight?", before a story run once someone is rescued
/** True = the choice is on screen and `go` runs from its Start button. False = nobody to choose from: start as before. */
export function askWho(go) {
  const rescued = progress.books?.librarians || [];
  if (!LIBRARIANS.some((l) => l.book && rescued.includes(l.id))) return false;
  closeWho();
  if (!document.getElementById('whoCss')) document.head.append(Object.assign(document.createElement('style'), { id: 'whoCss', textContent: SHELF_CSS }));
  const el = document.createElement('div');
  el.id = 'whoScreen';
  el.style.cssText = 'position:fixed;inset:0;z-index:40;overflow:hidden;background:#35211a';
  document.body.append(el);
  const pick = (id) => { setProgress({ ...progress, books: { ...progress.books, who: id } }); saveProgress(); sound.play('click'); };
  const list = LIBRARIANS.map((l) => ({
    id: l.id, found: !l.book || rescued.includes(l.id), book: l.book, line: l.line,
    hearts: applyKits(applyRenovations(applyLibrarian(baseStats(), l.id), progress), progress.bag, 'story').maxHp,   // as the HUD will show them
  }));
  const screen = mountWho(el, {
    list, tonight: tonight(progress.books?.who, 'story', rescued), safe: safeArea(),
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
/** The notch and home-bar insets in px (game.css sets --sa-*, turned with the page). */
function safeArea() {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;padding:var(--sa-t) var(--sa-r) var(--sa-b) var(--sa-l)';
  document.body.append(probe);
  const c = getComputedStyle(probe), out = { t: parseFloat(c.paddingTop) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0, l: parseFloat(c.paddingLeft) || 0 };
  probe.remove();
  return out;
}

/** ?debug=1 only: what QA and the fairness bot look at. */
export const debug = { state: () => s, plan: () => plan };
