// The Unwritten, chapter 5: The Ghostwriter, the last boss. He writes the fight: words you can shoot, a red line, rubbed-out floor and two
// borrowed bosses (rules: unwritten-enemies.js stepGhost; every attack starts only when there is a way out of it on foot). Art: art/unwritten.js.
// He arrives by writing himself in (a tap skips it); when he falls, mechanic-ink.js closes the story.
import { W, H } from './arena.js';
import { newGhostwriter, ghostSpot, struck, stepAll } from './unwritten-enemies.js';
import { fitGhost } from './fit/unwritten.js';
import { figure } from './fit/common.js';
import * as ART from './art/unwritten.js';
import { addBoss, addMonster } from './monsters.js';
import { refreshEnv, act, artEnv, inkRoom, startEnding } from './mechanic-ink.js';
import { game, player, enemies, hazards, texts, sound, wingDef } from './state.js';
import { shake, burst } from './effects.js';
import { makeEnemy } from './enemies.js';
import { bossLine } from './screens.js';

export const GHOSTWRITER = { hp: 1.65, reveal: 3, note: ['I WROTE', 'THEM ALL'] };   // hp: share of the story boss HP (his dmgMult and open time come on top)

const isTest = () => typeof addEventListener !== 'function';
/** A tap (or a key) skips the arrival. */
function listenForSkip(e) {
  if (isTest()) return;
  const skip = () => { if (e.rev) e.rev.skip = true; };
  addEventListener('pointerdown', skip, { capture: true });
  addEventListener('keydown', skip, { capture: true });
  e.rev.off = () => { removeEventListener('pointerdown', skip, { capture: true }); removeEventListener('keydown', skip, { capture: true }); };
}
function endReveal(e) {
  e.rev.off?.(); e.rev = null; e.under = false; if (e.calm !== undefined) e.calm = game.time;
  bossLine(e.name, wingDef().taunt);
}

function init(e) {
  e.name = 'The Ghostwriter'; e.r = 50; e.vs = 1; e.cr = -100; e.fixed = true; e.rooted = true; e.ghostT = 0;
  e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * GHOSTWRITER.hp));
  e.gw = newGhostwriter(refreshEnv());
  e.x = e.gw.x; e.y = e.gw.y; e.fig = figure(11);
  e.rev = { t: 0, skip: false }; e.under = true; e.dmgMult = e.gw.dmgMult;
  listenForSkip(e);
  e.remains = remains;
  e.bar = '#a8a4b0'; e.glow = 'rgba(240,238,230,1)';
}

/** What happened in his step that only he has to deal with; the rest is the same as for any monster. */
function deal(e, events) {
  for (const v of events) {
    if (v.type === 'spawn') for (const l of v.list) makeEnemy('letter', l.x, l.y, { w: l, copy: true, fixed: true, float: true, ghostT: 1e9, cr: -100, clamp: (dmg) => shot(e, l, dmg) });
    else if (v.type === 'phase') { game.phaseTag = { text: `PHASE ${v.phase}`, t: 1.1 }; shake(0.2); sound.play('boss'); }
    else if (v.type === 'hit') act([{ ...v, by: `boss:${v.by}` }], null);
    else act([v], null);
  }
}
/** A book on a letter of his word: the rules say when it is gone; no HP is ever taken off it. */
function shot(e, l, dmg) {
  if (l.dead || !(dmg > 0)) return 0;
  deal(e, struck(l, refreshEnv()));
  burst(l.x, l.y, 4, ['#fff3ea', '#e0243c'], 90, 0.25); sound.play('ping', 0.7);
  return 0;
}

function step(e, dt) {
  const w = e.gw;
  e.vx = e.vy = 0; e.stun = 0;
  if (!inkRoom()) return;
  if (e.rev) {
    game.bannerT = 0; texts.length = 0;   // nothing over the notes: his taunt is said when he has arrived
    e.rev.t += dt; player.inv = Math.max(player.inv, 0.1);
    if (e.rev.skip || e.rev.t >= GHOSTWRITER.reveal) endReveal(e);
    return;
  }
  const env = refreshEnv();
  env.hpFrac = e.hp / e.maxHp;
  w.r = e.r;
  deal(e, stepAll([w], dt, env));
  e.x = w.x; e.y = w.y; e.under = w.under; e.dmgMult = w.dmgMult; e.keep = w.keep; e.mode = w.state; e.phase = w.phase;
}

function pose(e) {
  const f = fitGhost(e.gw, e.fig, player);
  f.x = e.x; f.y = e.y; f.r = e.r; f.flash = e.flash > 0;
  if (e.rev) {
    f.state = 'reveal'; f.t = e.rev.t; f.k = e.rev.t / GHOSTWRITER.reveal; f.note = GHOSTWRITER.note;
    f.y += 70 * Math.min(1, (1 - f.k) * 2.7);   // the notes start clear of the meter at the top, then he rises to his place
  }
  return f;
}
// The common boss frame is centred on the boss; this art draws in the room's own px (lines, spots and words are places in the room).
function draw(g, e) { g.translate(-e.x, -e.y); ART.drawGhostwriter(g, pose(e), artEnv()); }
function tell(g, e) { ART.drawGhostwriterTell(g, pose(e), artEnv()); }

/** He is beaten: his words and whatever he wrote go with him, and the story closes. */
function remains(e) {
  if (e.rev) endReveal(e);
  e.gw.dead = true;
  for (const l of e.gw.letters) l.dead = true;
  for (const o of enemies) if (o !== e) o.dead = true;
  hazards.length = 0;
  const f = fitGhost(e.gw, figure(11), player);
  f.x = e.x; f.y = e.y; f.r = e.r; f.flash = false; f.state = 'defeated'; f.targets = null; f.cast = null;
  startEnding(f);
  return null;
}

addMonster('letter', { step(e) { if (e.w.dead || e.w.owner.dead) e.dead = true; }, draw() {} });
addBoss('ghostwriter', {
  ownPhases: true, plain: true,
  spawnAt: () => ghostSpot(W, H), lead: 'Somebody is writing you in…',
  intro: () => ['THE GHOSTWRITER', 'Somebody has to write the ending.'],
  init, step, draw, tell,
  shushed: () => {},
});

