// 2.1: the seven kinds of rogue author (story only; endless keeps the plain 'author' in bosses.js). Each kind keeps the fan and the
// charge, and has one attack of its own (src/authors/<kind>.js, pure) in place of the spiral phase and mixed into the last phase.
// This file is the glue: register a kind with addAuthor(rules, extra), extra = { on?(e, event), context?(c, e), spawnAt?, intro?, lead? }.
import { W, H, COLS, ROWS, CELL, isSolidPx } from './arena.js';
import { game, player, arena, enemies, telegraphs, books, sound, settings, isNoisy, isStory } from './state.js';
import { addBoss, BOSSES } from './monsters.js';
import { bookOf } from './books.js';
import { tierIndex } from './noise.js';
import { Rng, hashString, TAU } from './util.js';
import { walkGrid, spawnPoint } from './nav.js';
import { setHazPat, shootHazard, fan, radial } from './hazards.js';
import { shake, burst } from './effects.js';
import { sim } from './sim.js';
import { authorCharge, authorDrift } from './author-moves.js';
import { calm } from './authors/common.js';
import { warmHarbourmaster } from './art/harbourmaster.js';
import { propFor } from './art/author-props.js';
import { drawAuthor, drawAuthorMarks, drawAuthorFallen, warmAuthor, freeAuthor, AUTHOR_KINDS, AUTHOR_LOOK } from './art/authors.js';
import night from './authors/author-night.js';
import sunken from './authors/author-sunken.js';
import horror from './authors/author-horror.js';
import western from './authors/author-western.js';
import green from './authors/author-green.js';
import clock from './authors/author-clock.js';
import draft from './authors/author-draft.js';
import { gearRoom } from './mechanic-gears.js';
import { act as inkAct } from './mechanic-ink.js';

/** Which kind each book's rogue author is. A kind nobody has registered falls back to the plain 'author'. */
export const AUTHOR_OF_BOOK = { nightshift: 'author-night', sunken: 'author-sunken', horror: 'author-horror', western: 'author-western',
  conservatory: 'author-green', clockwork: 'author-clock', unwritten: 'author-draft' };
export const authorKind = (wing) => { const k = AUTHOR_OF_BOOK[bookOf(wing)?.id]; return BOSSES[k] ? k : 'author'; };
/** ?debug=1 (__overdue.startAuthor): this kind wherever a boss appears, until the next run. */
export let forcedAuthor = null;
export const forceAuthor = (kind) => { forcedAuthor = kind && (BOSSES[kind] ? kind : BOSSES[`author-${kind}`] ? `author-${kind}` : null); return forcedAuthor; };

const MAX_ADDS = 2;
const RECOVER = { 2: [1.4, 1.2, 0.95, 0.95], 3: [1.5, 1.4, 1.2, 1.2] };   // seconds after its own attack, by phase and boss tier

const wet = (x, y) => !!arena.tide && game.tidePh === 'flood' && !!arena.tide[Math.floor(y / CELL) * COLS + Math.floor(x / CELL)] && y >= 0 && y < ROWS * CELL;
const solid = (x, y) => isSolidPx(arena.solid, x, y);
const blocked = (x, y) => isSolidPx(walkGrid(), x, y);

function context(e, phase, extra) {
  const c = { x: e.x, y: e.y, r: e.r, W, H, player, rng: e.rng, tier: e.tier || 0, noise: isNoisy() ? tierIndex(game.noise.n) : 0, phase, solid, blocked, wet, books };
  extra.context?.(c, e);
  return c;
}

function act(e, ev, extra) {
  for (const v of ev) {
    if (v.type === 'hit') sim.hurtPlayer(v.x, v.y, `boss:${e.bossKind}`);
    else if (v.type === 'pages') { setHazPat(`page:${e.bossKind}`); for (const a of v.angles) shootHazard(v.x, v.y, a, v.speed); }
    else if (v.type === 'move') { e.x = v.x; e.y = v.y; e.vx = e.vy = 0; }
    else if (v.type === 'sound') sound.play(v.id);
    else if (v.type === 'burst') { shake(0.25); burst(v.x, v.y, 14, ['#ffd9d9', e.bar || '#6c3cff'], 170, 0.45); }
    else extra.on?.(e, v);
  }
}

/** Under = can't be hit (damageEnemy) and can't be bumped into. */
function sync(e) { e.under = e.au.under; e.cr = e.au.under ? -1000 : e.au.cr ?? e.cr0; }   // au.cr: an attack that narrows his body to its lane

/** At most MAX_ADDS of his Overdue little ones at a time. */
function summon(e, dt, tier) {
  e.summonT -= dt;
  if (e.summonT > 0) return;
  e.summonT = 7;
  const type = tier >= 3 ? 'notice' : 'bunny';
  const live = enemies.reduce((n, x) => n + (x.type === type && !x.dead ? 1 : 0), 0) + telegraphs.reduce((n, t) => n + (t.type === type ? 1 : 0), 0);
  for (let i = live; i < MAX_ADDS; i++) telegraphs.push({ type, ...spawnPoint(), t: 0, dur: 0.85, elite: false });
}

function step(rules, extra, e, dt, phase) {
  const au = e.au, tier = e.tier || 0, dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1, aim = Math.atan2(dy, dx);
  e.modeT -= dt;
  if (phase === 2) summon(e, dt, tier);
  if (au.move !== 'idle') {
    act(e, rules.step(au, dt, context(e, phase, extra)), extra);
    sync(e);
    if (au.move === 'idle') e.atkT = RECOVER[phase === 3 ? 3 : 2][tier] || 1.2;
    return;
  }
  sync(e);
  if (authorCharge(e, dt)) return;
  authorDrift(e, dt, dx, dy, d);
  if (game.bannerT > 0) return;
  e.atkT -= dt;
  if (e.atkT > 0) return;
  if (phase === 1) { e.atkT = 1.25; setHazPat('page:fan'); fan(e.x, e.y, aim, tier >= 1 ? 7 : 5, 0.22, 210); return; }
  const roll = phase === 3 ? e.rng.next() : 1;
  if (roll < 0.3) { e.mode = 'windup'; e.modeT = 0.6; e.cAim = aim; e.atkT = tier >= 1 ? 1.9 : 2.2; }
  else if (roll < 0.6) { e.atkT = 1.4; setHazPat('page:radial'); radial(e.x, e.y, tier >= 1 ? 17 : 16, 190, e.t); fan(e.x, e.y, aim, tier >= 2 ? 5 : 3, 0.15, 260); }
  else { rules.start(au, context(e, phase, extra)); sync(e); }
}

const art = { look: 0, white: false, time: 0, motion: true, player: null };
const artEnv = (white = false) => { art.time = game.time; art.motion = settings.motion; art.player = player; art.white = white; return art; };

// The beaten book stays where it fell, and the sprites of the room's author are built at its door and given back on leaving.
let fallen = null, warmed = null;
export function fellAuthor(e) { if (e.au) fallen = { kind: e.au.kind, prop: e.prop, x: e.x, y: e.y, phase: e.phase, vs: e.vs, at: game.time, t: 0 }; }
export function drawFallen(ctx) { if (fallen) { fallen.t = game.time - fallen.at; drawAuthorFallen(ctx, fallen, artEnv()); } }
const propHere = (kind) => (isStory() ? propFor(kind, game.wingN) : 0);
export function readyAuthor(kind) { if (kind === 'harbourmaster') { warmed = kind; warmHarbourmaster(); } if (AUTHOR_KINDS.includes(kind)) warmAuthor((warmed = kind), propHere(kind)); }
export function leaveAuthor() { if (warmed) freeAuthor(warmed); fallen = warmed = null; }

export function addAuthor(rules, extra = {}) {
  return addBoss(rules.kind, {
    spawnAt: extra.spawnAt || (() => ({ x: W / 2, y: 130 })),
    intro: extra.intro || ((e) => ['ROGUE AUTHOR', e.book ? `${e.name}, “${e.book}”` : e.name]),
    lead: extra.lead,
    init(e) { const look = AUTHOR_LOOK[rules.kind]; if (look) { e.bar = look.bar; e.glow = look.glow; }
      e.prop = propHere(rules.kind); e.au = rules.create(); e.cr0 = e.cr; e.rng = new Rng(hashString(`${rules.kind}:${game.seed}:${isStory() ? game.wingN : 0}`)); },
    step: (e, dt, phase) => step(rules, extra, e, dt, phase),
    phase(e) { rules.stop?.(e.au); calm(e.au); sync(e); },   // the phase change: he does nothing
    heard: (e, kind, x, y) => rules.heard?.(e.au, kind, x, y),
    draw(g, e, look, white) { const a = artEnv(white); a.look = look; drawAuthor(g, e, a); },
    tell(g, e) { drawAuthorMarks(g, e, artEnv()); },
  });
}
addAuthor(night);
addAuthor(sunken);
addAuthor(horror);
addAuthor(western);
addAuthor(green);
addAuthor(clock, { context: (c) => { c.dir = gearRoom()?.gears.list[0]?.dir || 1; } });
addAuthor(draft, { on: (e, v) => { if (v.type === 'erase') inkAct([v], e); } });
