// Shared game state: the world (game, player, arena, entity lists), the canvas handles and the saved-data stores.
// Every other module reads these through live imports; a module that needs to REASSIGN one calls its setXxx below
// (an importer cannot assign to an imported binding). main.js, render.js and screens.js all import from here, and this file
// imports no game module, so there are no import cycles.
import { TOUCH_BODY } from './hit-area.js';
import { SoundEngine } from './audio.js';
import { CATALOGUE } from './catalogue.js';
import { normalizeProgress, PROGRESS_KEY } from './meta.js';
import { WINGS } from './story.js';
import { createBackend } from './backend.js';
import { W, H, generateArena } from './arena.js';
import { baseStats, normalizeTips, ORBIT_RING } from './upgrades.js';
import { newCounters } from './runlog.js';
import { newNoise, shhhNeed } from './noise.js';
import { TAU } from './util.js';
import { setRoomText } from './roomtext.js';
import { makeCourier } from './courier-motion.js';
import { setWorn } from './wardrobe.js';

export const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d');
export const stage = document.getElementById('stage');
export const $ = (s) => document.querySelector(s);
export const DEBUG = new URLSearchParams(location.search).has('debug');
const QS = new URLSearchParams(location.search);
export const FX_NEW = QS.get('fx') === 'new';   // v1.28.0 effects prototype; off = today's look
// v1.28.2 phone meter, URL only: no params = nothing changes and nothing extra runs per frame.
export const PERF = QS.get('perf') === '1';                                                  // overlay + stress slider
export const DPR_OVERRIDE = ['1', '1.5', '2'].includes(QS.get('dpr')) ? Number(QS.get('dpr')) : 0;   // canvas pixel ratio (0 = automatic, max 2)
export const LIGHTRES = ['0.25', '0.35', '0.5'].includes(QS.get('lightres')) ? Number(QS.get('lightres')) : 0;   // light layer scale (0 = 0.5)
/** ?perf=1 stress: extra fake books and particles (not part of the simulation, only drawn) so the owner can find the count where the phone stutters. */
export const stress = { n: 0, books: [], parts: [] };
export const loadJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
export const saveJSON = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } };
export const SETTINGS_KEY = 'overdue.settings.v1';
export const settings = Object.assign({ sfx: true, music: true, lights: true, motion: true, autofire: false, autoaim: true }, loadJSON(SETTINGS_KEY));
export const sound = new SoundEngine();
sound.sfxOn = settings.sfx; sound.musicOn = settings.music;
export const content = CATALOGUE;
// Late fees: permanent progression (fines + Renovations + story unlocks). Its own key; no old save is touched.
export let progress = normalizeProgress(loadJSON(PROGRESS_KEY));
setWorn(progress);
export const saveProgress = () => saveJSON(PROGRESS_KEY, progress);
// Hidden tester switch (v1.16.0): 7 taps on the title's version line. Its own additive key; progress is never touched.
// In tester mode every wing is playable, but runs don't count for first-clear bonuses, best rooms or unlocks (fines still bank).
export const TESTER_KEY = 'overdue.tester.v1';
export let tester = { on: !!loadJSON(TESTER_KEY).on };
const OS_REDUCED = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;   // read once at load
/** False when the game's own switch or the phone asks for less motion. */
export const fullMotion = () => settings.motion && !OS_REDUCED;
export const isStory = () => game.mode === 'story';
export const wingDef = () => WINGS[(game.wingN || 1) - 1];
export const backend = createBackend();
export const short = (s, n = 28) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
export let dpr = 1, viewScale = 1;
// v1.14.0: story rooms are bigger than the screen-fitting legacy grid, so the world draws smaller. uiK (>= 1) is how much
// smaller; HUD, touch sticks and floating text are scaled up by it so they keep exactly their v1.13.1 on-screen size.
// UW x UH is the screen-space "UI canvas" (equal to W x H whenever uiK is 1).
export let uiK = 1, UW = W, UH = H;
// v1.17.1: a touch device held in portrait shows the game rotated 90 degrees clockwise, so it is always landscape (works with the phone's rotation lock
// on; a web page can't lock orientation on iPhone). Content's top edge is the screen's right edge, so the home side / Dynamic Island is on the content's
// left, just as if the phone had been turned left. vw() x vh() is the LOGICAL (landscape) viewport; use them, never innerWidth / innerHeight.
export let rotated = false;
export const vw = () => (rotated ? innerHeight : innerWidth);
export const vh = () => (rotated ? innerWidth : innerHeight);
/** Bounding rect of an element in logical (unrotated) page coordinates. getBoundingClientRect reports the rotated box, so swap it back. */
export function contentRect(el) {
  const r = el.getBoundingClientRect();
  if (!rotated) return r;
  const left = r.top, top = innerWidth - r.right, width = r.height, height = r.width;
  return { left, top, width, height, right: left + width, bottom: top + height, x: left, y: top };
}
/** Screen (client) point -> logical point. */
export const toContent = (cx, cy) => (rotated ? { x: cy, y: innerWidth - cx } : { x: cx, y: cy });
export const keys = new Set();
export const mouse = { x: W / 2, y: H / 2, down: false, seen: false };
export const touch = { enabled: false, moveId: null, mx0: 0, my0: 0, mx: 0, my: 0, aimId: null, ax0: 0, ay0: 0, ax: 0, ay: 0, dead: 10, aimed: false };
/** How big the librarian is drawn (the hit area never changes: src/hit-area.js). */
export const bodyScale = () => (touch.enabled ? TOUCH_BODY : 1);
export const btnDash = $('#btnDash'), btnShhh = $('#btnShhh');
// ======================================================================
// World state
// ======================================================================
export const game = {
  state: 'title', wave: 0, score: 0, kills: 0, combo: 0, comboT: 0, bestCombo: 0, time: 0, playTime: 0,
  seed: 1, freeze: 0, timeScale: 1, trauma: 0, flash: 0, banner: '', bannerSub: '', bannerT: 0, bannerDur: 2.4, bannerTop: false,
  owned: {}, noise: newNoise(), shushReady: false, noHitWave: true, clearT: 0, boss: null, deathT: 0, waveT: 0, tideT: 0, tidePh: 'dry', surviveT: 0, ammoT: 0, ammo: null,
  mode: 'endless', who: 'courier', wingN: 1, diff: null, fines: 0, paid: 0, fineRate: 1, snack: null, cards: 3, banked: null, wingCleared: false,
  door: null, bonusPicks: 0, bonusFrom: [], event: null, prevEvent: null, eventLog: [], pickIsBonus: false, rarePick: false, rareId: null, cursedOffer: null, picks: [], doorLog: [], banished: new Set(), lastHit: null, lastHitElite: false, lastRun: null,
  flags: { brace: false, tote: false, coat: false, stamp: false }, kit: '',   // Book Bag: flags for the packed kits, and the Hall of Fame kit field
};
export let stats = baseStats();
export let rl = newCounters();          // run log counters (damage by source, book stats); reset every run
export let player = makePlayer();
export const courier = makeCourier();   // v1.31.0: the courier's motion state (springs, pose timers, particles); see src/courier-motion.js
export let arena = generateArena(1, 1);
export let spawnQueue = [];
export const enemies = [], books = [], hazards = [], rings = [], particles = [], texts = [], pickups = [], telegraphs = [], flashes = [], stamps = [], puddles = [];   // stamps: Due Date rings (v1.21.0); puddles: Damp trail (v1.22.0)

export function makePlayer() {
  return { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 11, hp: 5, aim: 0, fireT: 0, dashT: 0, dashCd: 0, dashStock: 1, throws: 0, dx: 1, dy: 0, revives: 0,
    inv: 0, shhhT: 0, rapidT: 0, trail: [] };
}

export const comboMult = () => Math.min(4, 1 + Math.floor(game.combo / 5) * 0.5);

export const isSurvive = () => isStory() && game.diff?.goal === 'survive';
/** Noise rules apply (v1.32.0): story only, and not the guided room. */
export const isNoisy = () => isStory() && !game.guide;
/** Can SHHH! go off now? Story: enough noise. Endless and the guided room: the recharge timer. */
export const shhhReady = () => (isNoisy() ? game.noise.n >= shhhNeed(stats.shhhCd) : player.shhhT <= 0);
// ---- Tips: each one shows once per player ever (v1.11.0). Own key; additive. ----
const TIPS_KEY = 'overdue.tips.v1';
export let tips = normalizeTips(loadJSON(TIPS_KEY));   // reassigned only by the Settings 'Show tips again' button (setTips)
export const saveTips = () => saveJSON(TIPS_KEY, tips);
export const tipSeen = (id) => tips.seen.includes(id);
export function markTip(id) { if (!tipSeen(id)) { tips.seen.push(id); saveTips(); } }
export const freeQueue = [];
export const HITFX = Array.from({ length: 40 }, () => ({ on: false, ring: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 0, rot: 0, vr: 0 }));
export const zaps = [];                         // pool: at most ZAP_POOL short polylines
export const BOSS_TRANS = 1.0;   // seconds the boss is busy (and immune) at a phase change
// Audiobook Orbit (v1.14.0 fair version; the rest of its constants live next to updateOrbiters in main.js): no page blocking, no stun. Only Surround Sound blocks, one page per book, then it rests.
export const ORBIT_SCALE = 1.6, ORBIT_SPIN = 3.6;
export const orbitRest = [];   // Surround Sound: seconds until each book can block another page
export const orbitCalm = { k: 0 };   // 0..1: the books draw in close and dim while they may not attack (companions.js)
export function orbiterPositions() {
  const n = stats.orbiters, out = [];
  for (let i = 0; i < n; i++) {
    const a = game.time * ORBIT_SPIN + (i / n) * TAU;
    const rad = (ORBIT_RING[Math.min(2, Math.max(0, stats.orbitLvl - 1))] + (stats.orbitPulse ? 30 * (0.5 + 0.5 * Math.sin(game.time * 2.2)) : 0)) * (1 - 0.45 * orbitCalm.k);
    out.push({ x: player.x + Math.cos(a) * rad, y: player.y + Math.sin(a) * rad, a });
  }
  return out;
}
export const cats = [];

// Frames per second, smoothed by the main loop; only the ?debug=1 overlay reads it.
export let fps = 60;

// Setters: an importing module cannot assign to an imported `let`, so each reassigned one has a setter here.
export const setTester = (v) => { tester = v; };
export const setProgress = (v) => { progress = v; setWorn(v); };
export const setTips = (v) => { tips = v; };
export const setStats = (v) => { stats = v; };
export const setRl = (v) => { rl = v; };
export const setPlayer = (v) => { player = v; };
export const setArena = (v) => { arena = v; };
export const setSpawnQueue = (v) => { spawnQueue = v; };
export const setFps = (v) => { fps = v; };
export const setRotated = (v) => { rotated = v; };
/** Canvas metrics, set together by resize() in main.js. */
export const setView = (_dpr, _viewScale, _uiK, _UW, _UH) => { dpr = _dpr; viewScale = _viewScale; uiK = _uiK; UW = _UW; UH = _UH; setRoomText(W * viewScale, viewScale); };

// Game actions that live in main.js but that screens.js must call. main.js fills this at boot (before the first frame),
// so screens.js never imports main.js. Called by name: hooks.startRun(...).
export const hooks = {};
