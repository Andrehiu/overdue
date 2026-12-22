// The Clockwork Archive, chapter 5: The Grandfather. A standing clock that never moves: pendulum, chime and falling weights (rules:
// clockwork-enemies.js stepGrandfather), each warned and walked out of while the gears keep turning. His case blocks the way and
// takes your books wherever it is drawn (mechanic-gears.js stands it on the floor). When he runs down he is open.
import { W, H } from './arena.js';
import { CLOCK, newGrandfather, step as stepClock, grandfatherSpot } from './clockwork-enemies.js';
import { fitGrandfather, grandfatherCase } from './fit/clockwork.js';
import { figure } from './fit/common.js';
import * as ART from './art/clockwork.js';
import { addBoss } from './monsters.js';
import { refreshEnv, rulePages, artEnv, gearRoom } from './mechanic-gears.js';
import { game, player, sound } from './state.js';
import { floatText, shake, burst } from './effects.js';
import { sim } from './sim.js';

export const GRANDFATHER = { hp: 1.15 };   // share of the story boss HP (his dmgMult and open time come on top: see CLOCK.grandfather)

/** Books hit what is drawn: the case, or the dial's circle. */
export function hitsClock(e, b) {
  if (Math.hypot(b.x - e.x, b.y - e.y) < e.r + b.r) return true;
  return e.box.some((q) => Math.hypot(b.x - Math.max(q.x, Math.min(q.x + q.w, b.x)), b.y - Math.max(q.y, Math.min(q.y + q.h, b.y))) < b.r);
}

function init(e) {
  e.name = 'The Grandfather'; e.r = CLOCK.def.grandfather.r; e.vs = 1; e.cr = -100;
  e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * GRANDFATHER.hp));
  e.gf = newGrandfather(refreshEnv()); e.fig = figure(7);
  e.x = e.gf.x; e.y = e.gf.y; e.box = grandfatherCase(e.gf.pivot);
  e.clamp = (dmg) => dmg * e.gf.dmgMult;
  e.hits = (b) => hitsClock(e, b);
  e.remains = remains;
  e.bar = '#e2643c'; e.glow = 'hsla(15, 80%, 62%, 1)';
}

function step(e, dt) {
  const m = e.gf, was = m.state;
  e.x = m.pivot.x; e.y = m.pivot.y; e.vx = e.vy = 0;
  if (!gearRoom()) return;
  const env = refreshEnv();
  env.hpFrac = e.hp / e.maxHp;
  m.r = e.r;
  for (const v of stepClock(m, dt, env)) {
    if (v.type === 'warn') sound.play('spawn');
    else if (v.type === 'hit') sim.hurtPlayer(v.x, v.y, `boss:${v.by}`);
    else if (v.type === 'pages') { rulePages(v.list, 'page:chime'); sound.play('boss'); shake(0.15); }
    else if (v.type === 'thud') { shake(0.3); sound.play('explode'); burst(v.x, v.y, 14, ['#ffd9a0', '#e2643c'], 160, 0.5); }
    else if (v.type === 'phase') { game.phaseTag = { text: `PHASE ${v.phase}`, t: 1.1 }; shake(0.2); sound.play('boss'); }
    else if (v.type === 'gear') sound.play('ring');
  }
  if (m.state === 'stopped' && was !== 'stopped') floatText(e.x, e.y + 120, 'WOUND DOWN!', '#fff3d6', 22, 1.6);
  e.mode = m.state;
}

/** The art's figure for him now. */
function pose(e) {
  const f = fitGrandfather(e.gf, e.fig, player);
  f.x = e.gf.x; f.y = e.gf.y; f.flash = e.flash > 0;
  return f;
}
// The common boss frame is centred on the boss; this art draws in the room's own px (the pendulum's lane and the weights are places in the room).
function draw(g, e, look, white) { g.translate(-e.x, -e.y); const f = pose(e); f.flash = white; ART.drawGrandfather(g, f, artEnv()); }
function tell(g, e) { ART.drawGrandfatherTell(g, pose(e), artEnv()); }
function remains(e) {
  const f = figure(7);
  fitGrandfather(e.gf, f, player);
  f.flash = false; f.targets = []; f.gap = null;
  return { at: game.time, fig: f, keep: 3, draw: (g, c, a) => ART.drawGrandfather(g, c, a) };
}

addBoss('grandfather', { noPhases: true, spawnAt: () => grandfatherSpot(W, H), intro: () => ['THE GRANDFATHER', 'He has counted every day you are late.'], init, step, draw, tell });
