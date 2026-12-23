// The Overgrown Conservatory, chapter 5: The Perennial. Rooted; three lives, each with its own warned attack (rules:
// conservatory-enemies.js stepPerennial). Between lives its roots are bare: they are monsters for a while, so auto-aim throws at
// them by itself, and every root left in the ground brings it back stronger.
import { bossLit } from './flash.js';
import { W, H, isSolidPx, cellOf, COLS } from './arena.js';
import { newPerennial, stepPerennial, hurtPerennial, hurtRoot } from './conservatory-enemies.js';
import { fitPerennial } from './fit/conservatory.js';
import { figure, override } from './fit/common.js';
import * as ART from './art/conservatory.js';
import { addBoss, addMonster } from './monsters.js';
import { makeEnemy } from './enemies.js';
import { statusDamageMult } from './status.js';
import { game, player, arena, enemies, settings, sound, tipSeen, markTip } from './state.js';
import { hashString } from './util.js';
import { floatText, shake, burst } from './effects.js';
import { toast } from './screens.js';
import { sim } from './sim.js';

export const PERENNIAL = { hp: 0.45, contact: 22 };   // hp: one life's share of the story boss HP
export const ROOT_TIP = 'Cut the roots, or it comes back.';
const HURTABLE = new Set(['idle', 'warn', 'attack', 'rest']);
export const hurtable = (e) => !e.pn || HURTABLE.has(e.pn.state);

const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || isSolidPx(arena.solid, x, y);
const closed = (x, y) => { if (solid(x, y)) return true; const [cx, cy] = cellOf(x, y); return !!arena.walk?.[cy * COLS + cx]; };
const env = { player, free: (x, y) => !solid(x, y), open: (x, y) => !closed(x, y), get W() { return W; }, get H() { return H; } };
const art = { time: 0, motion: true, look: player };
const artEnv = () => { art.time = game.time; art.motion = settings.motion; art.look = player; return art; };

function init(e) {
  e.name = 'The Perennial'; e.vs = 1; e.anchor = { x: e.x, y: e.y };
  const hp = Math.max(1, Math.round(e.maxHp * PERENNIAL.hp));
  e.pn = newPerennial(hashString(`perennial:${game.seed}:${game.wingN}`), e.x, e.y, hp, env);
  e.r = e.pn.r; e.cr = PERENNIAL.contact; e.hp = e.maxHp = hp; e.fig = figure(5); e.roots = [];
  e.clamp = (dmg) => {
    const b = e.pn;
    if (!HURTABLE.has(b.state)) return 0;
    const mult = statusDamageMult(e, false), real = dmg * mult, last = real >= b.hp;
    handle(e, hurtPerennial(b, real));
    return last ? Math.max(0, (e.hp - 1) / mult) : dmg;   // it withers, it doesn't die: only its rules can finish it
  };
  e.remains = remains;
  e.bar = '#e8577a'; e.glow = 'hsla(345, 80%, 65%, 1)';
}

function bareRoots(e) {
  e.pn.roots.forEach((r, i) => {
    if (r.cut) return;
    const n = makeEnemy('root', r.x, r.y, { hp: Math.ceil(r.hp), maxHp: Math.ceil(r.maxHp), r: r.r, cr: -100, rootI: i, boss: e, anchor: { x: r.x, y: r.y } });
    e.roots[i] = n;
  });
}
function coverRoots(e) {
  for (const n of e.roots) if (n && !n.dead) n.dead = true;
  e.roots = [];
}

function handle(e, events) {
  const b = e.pn;
  for (const v of events) {
    if (v.type === 'warn') sound.play('spawn');
    else if (v.type === 'hit') sim.hurtPlayer(b.x, b.y, `boss:${b.attack}`);
    else if (v.type === 'death') { sound.play('explode'); shake(0.4); burst(b.x, b.y, 30, ['#ff8fa0', '#c8f08a'], 200, 0.8); }
    else if (v.type === 'moved') {
      e.anchor = { x: v.x, y: v.y }; e.x = v.x; e.y = v.y;
      burst(v.from.x, v.from.y, 18, ['#c8f08a', '#8ecb52'], 160, 0.6); burst(v.x, v.y, 18, ['#c8f08a', '#8ecb52'], 160, 0.6);
    } else if (v.type === 'regrow') {
      bareRoots(e); sound.play('ring');
      floatText(b.x, b.y - 46, 'CUT THE ROOTS!', '#ffe9a8', 16, 1.6);
      if (!tipSeen('perennial-roots')) { markTip('perennial-roots'); toast(ROOT_TIP, 4200, true); }
    } else if (v.type === 'rootCut') floatText(v.x, v.y - 18, 'SNIP', '#d9ff8c', 14, 0.8);
    else if (v.type === 'bloom') {
      coverRoots(e);
      e.maxHp = e.hp = v.maxHp; sound.play('boss'); shake(0.4);
      floatText(b.x, b.y - 46, 'IT BLOOMS AGAIN', '#ff8fa0', 16, 1.4);
    }
  }
}

function step(e, dt) {
  const b = e.pn;
  e.x = e.anchor.x; e.y = e.anchor.y; e.vx = e.vy = 0;
  env.player = player;
  handle(e, stepPerennial(b, dt, env));
  e.mode = b.state;
  e.cr = b.state === 'regrow' ? -100 : PERENNIAL.contact;   // only roots left: walk where you like
  if (!b.dead && HURTABLE.has(b.state)) e.hp = Math.max(1, Math.min(e.hp, b.hp));
  if (b.dead) { coverRoots(e); e.clamp = undefined; sim.damageEnemy(e, e.hp + 999, 0, 0, false, 'other'); }
}

/** The art's figure for it now. */
function pose(e) {
  const f = fitPerennial(e.pn, e.fig, player);
  f.flash = e.flash > 0;
  return f;
}
// The common boss frame is centred on the boss; this art draws in the room's own px (its roots and rings are places in the room).
function draw(g, e, look, white) { g.translate(-e.x, -e.y); const f = pose(e); f.flash = white; ART.drawPerennial(g, f, artEnv()); }
function tell(g, e) { ART.drawPerennialTell(g, pose(e), artEnv()); }
function remains(e) {
  const f = figure(5);
  fitPerennial(e.pn, f, player);
  f.flash = false; f.roots = []; f.lanes = f.targets = f.ring = null;
  return { at: game.time, fig: f, keep: 2.5, draw: (g, c, a) => ART.drawPerennial(g, c, a) };
}

addBoss('perennial', { noPhases: true, spawnAt: () => ({ x: W / 2, y: H * 0.3 }), intro: () => ['THE PERENNIAL', 'Cut down every year. Back every spring.'], init, step, draw, tell });

// A bare root: it only lies there. The boss's art draws it (with a crack for every hit), so it draws nothing itself.
addMonster('root', { def: { r: 14, hp: 1, speed: 0, score: 100, noScale: true }, wave: { cost: 0.25, unlock: 99, weight: 0, maxGroup: 1 }, burst: ['#ff8fa0', '#fff0e6'],
  step(e) { e.vx = e.vy = 0; const r = e.boss.pn.roots[e.rootI]; r.hp = Math.min(r.hp, e.hp); r.flash = bossLit(e, game.time, e.flash > 0); },
  draw() {},
});

/** A root was killed (the mechanic's kill hook): tell the rules. */
export function rootKilled(e) { const b = e.boss; if (b && !b.dead && b.pn) handle(b, hurtRoot(b.pn, e.rootI, 1e9, env)); }
