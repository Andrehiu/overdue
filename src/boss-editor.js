// The Night Editor in the game: the boss of chapter 5 of The Night Shift. Rules in night-editor.js, art in art/night-editor.js,
// joined by fit/bosses.js. This file only feeds the rules and acts on their events.
import { W, H, CELL, isSolidPx } from './arena.js';
import { game, player, hazards, telegraphs, puddles, stats, sound, settings, isNoisy, tipSeen, markTip } from './state.js';
import { addBoss } from './monsters.js';
import { newEditor, stepEditor, editorHp, editorHome, EDITOR } from './night-editor.js';
import { drawNightEditor, drawEditorDesk, drawEditorTell, drawEditorHit, DESK_POSES, EDITOR_BURST } from './art/night-editor.js';
import { fitEditor, fitEditorTell, fitEditorHit } from './fit/bosses.js';
import { walkGrid, spawnPoint } from './nav.js';
import { puddleSlow } from './editions.js';
import { shake, floatText, burst } from './effects.js';
import { sim } from './sim.js';
import { toast } from './screens.js';

const NAME = 'The Night Editor';
const PAGE = 'page:editor';
const MAX_PAGES = 260;   // = the hazard cap in hazards.js (these bring their own speed, so they don't go through shootHazard)
const free = (x, y) => !isSolidPx(walkGrid(), x, y);
const slowAt = (x, y) => (puddles.length ? puddleSlow(puddles, x, y, player.r) : 1);

function init(e) {
  e.name = NAME; e.hp = e.maxHp = editorHp(e.maxHp); e.bar = '#e0455a'; e.glow = 'hsla(350, 75%, 62%, 1)';
  e.rooted = true;          // never pushed or stunned
  e.cr = -1000;             // touching it never hurts: only warned attacks do
  e.ed = newEditor(`${game.seed}:${game.wingN}`, { W, H });
  e.dmgMult = e.ed.dmgMult;
  e.env = { W, H, player, playerVel: { x: 0, y: 0 }, free, slowAt, noise: 0, shhh: false, noiseEffect: true, lastX: null, lastY: 0 };
  e.fig = {}; e.tellO = {}; e.hitO = {};
  if (!tipSeen('editor-wake')) {
    markTip('editor-wake');
    setTimeout(() => { if (game.state === 'playing' && game.boss === e) toast('Shh! It wakes when you\'re loud.', 3600, true); }, 1200);
  }
}

function env(e, dt) {
  const v = e.env;
  if (v.lastX !== null && dt > 0) {
    const k = 0.4, max = stats.speed;   // smoothed walking velocity, capped so a dash doesn't throw the aim across the room
    v.playerVel.x = v.playerVel.x * (1 - k) + Math.max(-max, Math.min(max, (player.x - v.lastX) / dt)) * k;
    v.playerVel.y = v.playerVel.y * (1 - k) + Math.max(-max, Math.min(max, (player.y - v.lastY) / dt)) * k;
  }
  v.lastX = player.x; v.lastY = player.y;
  v.playerSpeed = stats.speed; v.dash = player.dashT > 0;
  v.noiseEffect = isNoisy(); v.noise = v.noiseEffect ? game.noise.n : 0;
  v.hpFrac = e.down ? 0 : e.hp / e.maxHp;
  return v;
}

function step(e, dt) {
  const v = env(e, dt), ev = stepEditor(e.ed, dt, v);
  v.shhh = false;
  e.x = e.ed.x; e.y = e.ed.y; e.vx = e.vy = 0;
  e.phase = e.ed.phase; e.dmgMult = e.ed.dmgMult;
  e.under = e.dmgMult === 0;   // settling or beaten: books fly over it
  for (const q of ev) act(e, q);
}

function act(e, q) {
  if (q.type === 'warn') sound.play('spawn');
  else if (q.type === 'state' && q.to === 'stirring') sound.play('ready');
  else if (q.type === 'hit') sim.hurtPlayer(q.x, q.y, `boss:editor-${q.by}`);
  else if (q.type === 'pages') {
    for (const p of q.list) if (hazards.length < MAX_PAGES) hazards.push({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, r: EDITOR.storm.pageR, life: p.life, rot: Math.atan2(p.vy, p.vx), pat: PAGE, orb: false });
    sound.play('shoot');
  } else if (q.type === 'thud') { shake(0.35); sound.play('explode'); burst(q.x, q.y, 16, EDITOR_BURST, 170, 0.45); }
  else if (q.type === 'adds') {
    for (let i = 0; i < q.n; i++) telegraphs.push({ type: i ? 'notice' : 'bunny', ...spawnPoint(), t: 0, dur: 0.85, elite: false });
    sound.play('spawn');
  } else if (q.type === 'woke') {
    const coins = Math.round(game.noise.roomFines * q.bonus);
    if (coins > 0) { game.noise.pot += coins; floatText(e.x, e.y - 70, `+${coins} 🪙 at risk`, '#ffd54a', 14, 1.4); }
  } else if (q.type === 'shushed') floatText(e.x, e.y - 60, 'Back to sleep', '#9be7dc', 16, 1.3);
  else if (q.type === 'phase') { game.phaseTag = { text: `PHASE ${q.phase}`, t: 1.1 }; shake(0.2); sound.play('boss'); }
  else if (q.type === 'dead') { e.under = false; sim.killEnemy(e, e.by); }
}

/** The last hit: it slumps over its desk first, then dies like any boss (the step's 'dead'). */
function fall(e, src) {
  if (!e.down) {
    e.down = true; e.by = src; e.hp = 0.001; e.under = true;
    for (let i = hazards.length - 1; i >= 0; i--) if (hazards[i].pat === PAGE) hazards.splice(i, 1);
  }
  return true;
}

const art = { motion: true, time: 0 };
const artEnv = () => { art.motion = settings.motion; art.time = game.time; return art; };

/** Drawn at the boss's position, under the player: the last attack's mark, the desk, then the owl. */
function draw(ctx, e) {
  const env2 = artEnv(), ed = e.ed;
  ed.flash = e.flash > 0;
  const f = fitEditor(ed, e.fig), hit = fitEditorHit(ed, e.hitO);
  if (hit) drawEditorHit(ctx, hit.kind, hit, env2);
  if (!DESK_POSES.includes(f.pose)) { ctx.save(); ctx.translate(0, 26); drawEditorDesk(ctx, ed.phase - 1); ctx.restore(); }
  drawNightEditor(ctx, f, env2);
}

/** After the lights, with a window left clear over the player. */
function tell(ctx, e) {
  const o = fitEditorTell(e.ed, player, e.tellO);
  if (!o) return;
  ctx.save(); ctx.translate(e.x, e.y); drawEditorTell(ctx, o.kind, o, artEnv()); ctx.restore();
}

addBoss('editor', {
  spawnAt: () => editorHome(W, H),
  intro: () => ['THE NIGHT EDITOR', 'Asleep at the desk'],
  lead: 'Someone is asleep at the desk…',
  ownPhases: true, plain: true,
  init, step, draw, tell, fall,
  shushed: (e) => { e.env.shhh = true; },
});
