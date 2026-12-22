// The playable librarians in the game: who works tonight, their rules each step, what their events do and how they are drawn.
// Rules: src/librarians.js (+ small-duel.js). Art: src/art/librarians-2.js (covers all five), joined only through src/fit/librarians.js.
// Every call here does nothing for the Book Courier, so the courier plays and draws exactly as before.
import { game, player, enemies, hazards, settings, courier, progress, sound } from './state.js';
import { newLibrarian, tonight, applyLibrarian, stepLibrarian, tryHurl, librarianById } from './librarians.js';
import { drawLibrarian, drawLibrarianOver, drawLibrarianAbove, librarianGhost, warmLibrarian } from './art/librarians-2.js';
import { drawHiss, drawHissTop, drawSweep, drawSweepTop, drawHurled, drawBucketPips } from './art/librarians.js';
import { COLS, ROWS, CELL, isSolidPx } from './arena.js';
import { fitLibrarian } from './fit/librarians.js';
import { hashString } from './util.js';
import { walkGrid } from './nav.js';
import { isWaterType } from './water-enemies.js';
import { lead } from './looks-live.js';
import { burst } from './effects.js';
import { sim } from './sim.js';
import { PLAYER } from './palette.js';

let s = null;                 // the rules' state, fresh per room
const f = {};                 // the art's state, one object for good
const notes = {};             // what happened since the last step: threw, shushed, hurt, cheer
export const active = () => !!s && !!s.rule;
export const note = (k) => { if (s?.rule) notes[k] = true; };

/** Run start: the one place that says who plays. Returns the stats with the librarian's hearts and speed. */
export function startRun(mode, stats) {
  game.who = tonight(progress.books?.who, mode, progress.books?.librarians);
  roomStart(0);   // drawn as themselves at once, behind the Head Start cards too
  return applyLibrarian(stats, game.who);
}

export function roomStart(n) {
  s = game.who === 'courier' ? null : newLibrarian(game.who, hashString(`${game.seed}:${game.wingN}:${n}`));
  for (const k in notes) delete notes[k];
  if (s) warmLibrarian(s.id);
  for (const e of enemies) e.flee = 0;
}

export function step(dt) {
  if (!s) return;
  const p = player;
  const env = { x: p.x, y: p.y, moving: Math.hypot(p.vx, p.vy) > 20, dashing: p.dashT > 0, down: game.state === 'dying', ...notes };
  for (const k in notes) delete notes[k];
  if (s.rule === 'hiss') env.enemies = enemies.filter((e) => !(e.type === 'worm' && e.leader && !e.leader.dead));   // a worm's body follows its head
  if (s.rule === 'mop') env.pages = hazards;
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
}
/** After the lighting: what has to read in the dark. */
export function drawTop(ctx, gs) {
  if (!shown()) return;
  if (f.act === 'hiss' || f.act === 'hiss-windup') drawHissTop(ctx, player, f);
  else if (f.act === 'sweep') drawSweepTop(ctx, player, f);
  if (s.rule === 'mop') drawBucketPips(ctx, player, s.bucket, gs, game.time, settings.motion);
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
/** ?debug=1 only: what QA and the fairness bot look at. */
export const debug = { state: () => s };
