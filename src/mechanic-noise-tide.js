// The Sunken Stacks' noise tide as a mechanic (src/mechanics.js). Rules: src/noise-tide.js. Art: src/art/sunken.js. Joined by src/fit/bosses.js.
// Wings pick 'noise-tide'; wing 15 picks 'noise-tide-harbour', the same hooks plus the Harbourmaster's tells.
import { CELL, COLS, ROWS } from './arena.js';
import { newNoiseTide, stepTide, tideSlow } from './noise-tide.js';
import { poolSlow } from './inkmaw.js';
import { tideRoom, wadeLevel } from './fit/bosses.js';
import { makeTide, freeBaked, drawTide, drawHeldFloor, drawTideTell, drawWaterBar, drawWade, drawInkPool } from './art/sunken.js';
import { chapterOf } from './books.js';
import { layoutSeed } from './story.js';
import { isWaterType } from './water-enemies.js';
import { game, arena, settings, sound } from './state.js';
import { MECHANICS, addMechanic } from './mechanics.js';
import './mechanic-harbour.js';

let tide = null, art = null, shushed = false;
/** The running room's tide (null outside the Sunken Stacks): the boss, the debug hooks and the bot read it. */
export const tideState = () => tide;
const env = { time: 0, motion: true };
const artEnv = () => { env.time = game.time; env.motion = settings.motion; return env; };

/** Build all the water now, while the room loads, so the first change never stutters. The art caches each level the first time it is drawn. */
function warm() {
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d');
  for (let l = 1; l <= 3; l++) {
    drawTide(g, art, { level: l, dir: 0, k: 0 }, env);
    drawTideTell(g, art, { level: l - 1, dir: 1, k: 0 }, env);
    drawTideTell(g, art, { level: l, dir: -1, k: 0 }, env);
  }
}
/** Give the water's canvases back at once (iPhones count canvas memory until they are collected). */
function drop() {
  for (const layers of Object.values(art?.layers || {})) for (const c of Object.values(layers)) c.width = c.height = 0;
  if (art) freeBaked(art);
  tide = art = null; shushed = false;
}

// Water only slows walkers: not the player's dash, not bosses, swimmers or paper that flies.
const wades = (e) => !e.under && e.type !== 'boss' && e.type !== 'notice' && !isWaterType(e.type);

const hooks = {
  roomStart(n) {
    drop();
    tide = newNoiseTide({ cols: COLS, rows: ROWS, cell: CELL, solid: arena.solid, block: arena.walk }, { chapter: chapterOf(game.wingN) || 1, seed: layoutSeed(game.wingN, n) });
    art = makeTide(tideRoom(tide));
    tide.art = art;   // for QA: which levels are built
    artEnv(); warm();
  },
  leave: drop,
  step(dt) {
    for (const ev of stepTide(tide, dt, { noise: game.noise.n, shhh: shushed })) if (ev.type === 'rising') sound.play('ring', 0.6);
    shushed = false;
  },
  noise(x, y, loud, kind) { if (kind === 'shhh') shushed = true; },
  playerSpeed: (x, y) => tideSlow(tide, x, y) * (game.boss?.ink ? poolSlow(game.boss.ink, x, y) : 1),   // the tide and his ink add up
  enemyPace: (e) => (wades(e) ? tideSlow(tide, e.x, e.y) : 1),
  drawRoom: (ctx, floor, id, boxes) => !!art && game.state !== 'title' && drawHeldFloor(ctx, art, tide, artEnv(), floor, id, boxes),
  drawGround(ctx) {   // under pickups, enemies and pages, so the water never covers them
    if (!art || game.state === 'title') return;
    drawTide(ctx, art, tide, artEnv());
    for (const q of game.boss?.ink?.pools || []) drawInkPool(ctx, q, env);
  },
  wading: (x, y) => (tide ? Math.max(wadeLevel(tide, x, y), game.boss?.ink && poolSlow(game.boss.ink, x, y) < 1 ? 1 : 0) : 0),   // the tide, or his ink on dry floor
  drawWade(ctx, o) { if (tide && wades(o)) drawWade(ctx, o, wadeLevel(tide, o.x, o.y), env); },
  drawAbove(ctx) { if (art && game.state !== 'title') drawTideTell(ctx, art, tide, artEnv()); },
  drawHud(ctx, left = 8, top = 78, ui) {   // the water's own sign, where the other books have theirs
    if (!tide || !ui) return;
    ctx.save(); ctx.globalAlpha = ui.seen('water', left, top, 150, 62);
    drawWaterBar(ctx, left + 18, top + 4, 96, tide);
    ui.txt(tide.dir > 0 ? 'WATER RISING' : tide.dir < 0 ? 'WATER FALLING' : 'WATER', left + 4, top + 36, 14, tide.dir > 0 ? '#e6ff9e' : '#bfeef0');
    if (ui.loud(tide.noise)) ui.txt('LOUD: IT RISES FASTER', left + 4, top + 55, 13, '#f3ead2');
    ctx.restore();
  },
  shhhHint: () => (tide && (tide.level > 0 || tide.dir > 0) ? 'SHHH! lowers it' : ''),
};

addMechanic('noise-tide', hooks);
addMechanic('noise-tide-harbour', { ...MECHANICS.harbour, ...hooks });
