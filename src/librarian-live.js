// The playable librarians in the game: who works tonight, their rules each step, what their events do and how they are drawn.
// Rules: src/librarians.js (+ small-duel.js). Art: src/art/librarians-2.js (covers all five), joined only through src/fit/librarians.js.
// Every call here does nothing for the Book Courier, so the courier plays and draws exactly as before.
import { game, player, settings, courier, progress } from './state.js';
import { newLibrarian, tonight, applyLibrarian, stepLibrarian, librarianById } from './librarians.js';
import { drawLibrarian, drawLibrarianOver, drawLibrarianAbove, librarianGhost, warmLibrarian } from './art/librarians-2.js';
import { fitLibrarian } from './fit/librarians.js';
import { hashString } from './util.js';
import { lead } from './looks-live.js';

let s = null;                 // the rules' state, fresh per room
const f = {};                 // the art's state, one object for good
const notes = {};             // what happened since the last step: threw, shushed, hurt, cheer
export const active = () => !!s && !!s.rule;
export const note = (k) => { if (s?.rule) notes[k] = true; };

/** Run start: the one place that says who plays. Returns the stats with the librarian's hearts and speed. */
export function startRun(mode, stats) {
  game.who = tonight(progress.books?.who, mode, progress.books?.librarians);
  s = null;
  return applyLibrarian(stats, game.who);
}

export function roomStart(n) {
  s = game.who === 'courier' ? null : newLibrarian(game.who, hashString(`${game.seed}:${game.wingN}:${n}`));
  for (const k in notes) delete notes[k];
  if (s) warmLibrarian(s.id);
}

export function step(dt) {
  if (!s) return;
  const p = player;
  const env = { x: p.x, y: p.y, moving: Math.hypot(p.vx, p.vy) > 20, dashing: p.dashT > 0, down: game.state === 'dying', ...notes };
  for (const k in notes) delete notes[k];
  stepLibrarian(s, dt, env);
}

// ---------------------------------------------------------------- drawing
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
