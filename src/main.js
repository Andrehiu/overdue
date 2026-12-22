// OVERDUE! — Night Shift at the Meme Library
// Engine: fixed-timestep loop, flow-field AI, dynamic lighting, procedural audio, roguelite perks.
import { chooseTarget, leadPoint } from './autoaim.js';
import { bannerDuration } from './banner.js';
import { W, H, CELL, COLS, ROWS, PORTRAIT, setGrid, gridForAspect, areaK, generateArena, isSolidPx, cellOf, edgeCells, idx } from './arena.js';
import { newCounters, addDealt, addTaken, bookEnded, sampleFlight } from './runlog.js';
import { BUILD, versionLabel, fetchLatestBuild } from './version.js';
import { computeFlowField, lineOfSight, wallRadius } from './flowfield.js';
import { composeWave, ENEMY_TYPES } from './waves.js';
import { afterStep, trilogyShare } from './falloff.js';
import { isWaterType, DRY_SWAP, EEL, BOAT, eelInit, eelStep, boatInit, boatStep, moveInWater, discInWater, waterSpawn, nearestWalkway, hasWater, HUNT, stepHunt, labelPonds, nearestInPond } from './water-enemies.js';
import { roomEvent, EVENT_BANNER, THIEF, DROP, fleeEdge, thiefHeading, thiefBlocked, THIEF_YIELD, thiefOpen, dropOpen, pickProgress, dropTime, dropWins } from './events.js';
import { NEW_IN_1_15, NEW_IN_1_27, ORBIT_DAMAGE, ORBIT_RING, baseStats, rollUpgrades, UPGRADES, byId, masterworkFor, takeUpgrade, gainText, comboPartners, combosInReach, pips, buildChips, specialReason, levelInfo, goalLine, tagOf, quickGain, migrateCodex, perkTip, TIPS } from './upgrades.js';
import { Rng, clamp, lerp, TAU, hashString, angleDiff, pushCircleOutOfRect, cornerAssist, aimSource, aimStick } from './util.js';
import { PLAYER, bookLook } from './palette.js';
import { stepCourier, courierEvent, resetCourier } from './courier-motion.js';
import { isStatusSource, canProc, procChance, chillFactor, applyChill, applyInk, tickInk, statusDamageMult, makeBurstBudget, zapChain, makeMetrics, tickMetrics, ZAP_REACH, ZAP_POOL, ZAP_LIFE, SPLASH_RADIUS, SPLASH_STRENGTH, POP_CHAIN_HITS } from './status.js';
import { BURST } from './enemy-art.js';
import { bg, buildBackground, resetLights, render, statusSprite, aimStickShown, bossStripX0, noiseMeterShown } from './render.js';
import { HM, newHarbour, harbourStep, harbourPhase, wallPages, contactRadius, laneYs } from './harbour.js';
import { isEligible, EDITIONS, splits, splitHp, SPLIT, STAMP, MAX_STAMPS, stampStep, inStamp, overdueStep, OVERDUE, hardbackInit, hardbackPips, hardbackHit, hardbackStep, HARDBACK, TETHER, tetherHit, tetherStep, bind, unbind, tethered, dampStep, puddleAdd, puddleExpire, puddleSlow, PUDDLE } from './editions.js';
import { tidePhase, tideMask, tideSlow } from './tide.js';
import { WINGS, roomsIn, bossRoom, eliteRoom, SURVIVE_SECONDS, curveRoom, difficulty, paceTier, composeRoom, layoutSeed, roomShape, composeExtra } from './story.js';
import { DOORS, soleDoor, doorOffer, applyDoor, doorReward, mysteryPrize, rarePick } from './doors.js';
import { GUIDE_FLAG, shouldGuide, GUIDE_BEATS, badgeFlag, badgedCards } from './newplayer.js';
import { normalizeProgress, applyRenovations, runBonuses } from './meta.js';
import { applyKits, bagFlags, braceWeight, stampCards, applyStamp, healPickDue, kitField } from './kits.js';
import { perfInit, perfRecord, stressUpdate } from './perf.js';
import { FX, fxBind, fxClear, fxBounce, fxShelf, fxInkSplash, fxUnlock, fxUpdate } from './fx.js';
import { NOISE, newNoise, startRoom, onKill, onHit, fade, bank, reinforce, shhhNeed, shhhPower, speedMult } from './noise.js';
import { DEBUG, PERF, DPR_OVERRIDE, stress, $, content, rotated, touch, vw, vh, arena, game, player, courier, uiK, UW, UH, stage, dpr, canvas, viewScale, sound, contentRect, toContent, keys, mouse, settings, progress, stats, rl, zaps, makePlayer, freeQueue, enemies, books, hazards, rings, telegraphs, pickups, particles, texts, flashes, cats, stamps, puddles, HITFX, spawnQueue, isStory, isSurvive, isNoisy, shhhReady, wingDef, tipSeen, markTip, loadJSON, saveJSON, tips, btnDash, btnShhh, BOSS_TRANS, comboMult, orbitRest, orbiterPositions, ORBIT_SCALE, tester, TESTER_KEY, saveProgress, hooks, setProgress, setStats, setRl, setPlayer, setArena, setSpawnQueue, setFps, setRotated, setView, setTester, fps } from './state.js';
import { setSetting, toast, showScreen, BEST_KEY, showGameOver, lockLandscape, renderFineBadges, maybeNudge, isStandalone, initScreens } from './screens.js';

// ======================================================================
// Setup, settings, content
// ======================================================================
const LEGACY_ROOMS = DEBUG && new URLSearchParams(location.search).has('legacyrooms');   // balance bot: play story at the pre-1.14.0 room size

function updateSourceBadge() {
  const el = $('#source');
  if (el) el.textContent = `📚 ${content.books.length} titles on the shelves · ${content.authors.length} rogue authors at large`;
}
const pickBook = () => content.books[(Math.random() * content.books.length) | 0];
const pickAuthor = () => {
  const a = content.authors && content.authors.length ? content.authors[(Math.random() * content.authors.length) | 0] : null;
  return (a && a.name) || 'The Anonymous Author';
};

// ======================================================================
// Canvas sizing (logical 960x540 or 540x960 on portrait phones, letterboxed, HiDPI aware)
// ======================================================================
let layoutStory = false, booted = false;
const isPortraitScreen = () => innerHeight > innerWidth * 1.15;
// Media queries read the REAL viewport, which is portrait while rotated. Heights of the logical page are the real width, so swap them in the stylesheet.
const mqOriginal = new Map();
function syncMediaRules() {
  const swap = (t) => t.replace(/\b(min|max)-(width|height)\b/g, (m, a, b) => `${a}-${b === 'width' ? 'height' : 'width'}`).replace(/\(orientation:\s*portrait\)/g, '(orientation: landscape)');
  const walk = (rules) => {
    for (const r of rules) {
      if (r.media && typeof r.media.mediaText === 'string' && /(width|height|orientation)/.test(r.media.mediaText)) {
        if (!mqOriginal.has(r)) mqOriginal.set(r, r.media.mediaText);
        const want = rotated ? swap(mqOriginal.get(r)) : mqOriginal.get(r);
        if (r.media.mediaText !== want) r.media.mediaText = want;
      }
      if (r.cssRules && r.cssRules.length) walk(r.cssRules);
    }
  };
  for (const sh of document.styleSheets) { try { walk(sh.cssRules); } catch { /* cross-origin sheet */ } }
}
function applyRotation() {
  const need = touch.enabled && isPortraitScreen(), was = rotated;
  setRotated(need);
  const st = document.body.style;
  document.body.classList.toggle('rot', need); document.documentElement.classList.toggle('rot', need);
  if (need) { st.width = innerHeight + 'px'; st.height = innerWidth + 'px'; st.transform = `translateX(${innerWidth}px) rotate(90deg)`; }
  else { st.width = ''; st.height = ''; st.transform = ''; }
  if (need !== was || (need && !mqOriginal.size)) syncMediaRules();
  return need !== was;
}
/** Pick the arena shape for the current screen. Only called between runs. */
function applyLayout(force = false) {
  const [cols, rows] = gridForAspect(vw() / vh(), layoutStory);
  if (force || cols !== COLS || rows !== ROWS) {
    setGrid(cols, rows);
    resetLights();
    setArena(generateArena(game.seed, Math.max(1, game.wave)));
    player.x = W / 2; player.y = H / 2;
    buildBackground();
    flow = null;
  }
  document.body.classList.toggle('portrait', PORTRAIT);
  resize();
}
function resize() {
  const scale = Math.min(vw() / W, vh() / H);
  const [lc, lr] = gridForAspect(vw() / vh());   // the legacy (v1.13.1) grid for this screen
  const k = Math.max(1, Math.min(vw() / (lc * CELL), vh() / (lr * CELL)) / scale);
  const cw = Math.floor(W * scale), ch = Math.floor(H * scale);
  setView(DPR_OVERRIDE || Math.min(2, window.devicePixelRatio || 1), cw / W, k, W / k, H / k);   // dpr, viewScale, uiK, UW, UH (state.js)
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
  stage.style.setProperty('--ui-scale', String(Math.max(0.55, Math.min(1.25, scale * uiK))));
  canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
}
/** Rotate the page for touch devices held in portrait (no overlay since v1.17.1). A real orientation change mid-run pauses it, so the player
 *  isn't hit while turning the phone; there is no auto-resume. */
function updateRotateOverlay(canPause = false) {
  const changed = applyRotation();
  if (canPause && changed && game.state === 'playing') pause();
  return changed;
}
/** Re-check orientation and layout. iOS fires a portrait-sized resize while the page is hidden (app switcher) and
 *  often none on return, so this also runs on visibility / pageshow / orientation changes and once more shortly after. */
function relayout(canPause = false) {
  if (document.hidden) return; // sizes reported while hidden are not the real ones
  updateRotateOverlay(canPause);   // first: the layout below measures the logical (maybe rotated) viewport
  // Re-shape the arena on rotation only while no run is in progress.
  if (game.state === 'title' || game.state === 'gameover') applyLayout(); else resize();
}
let relayoutTimer = 0;
function relayoutSoon(canPause = false) {
  relayout(canPause);
  clearTimeout(relayoutTimer);
  relayoutTimer = setTimeout(() => relayout(canPause), 300);
}
addEventListener('resize', () => relayout(true));
addEventListener('orientationchange', () => relayoutSoon(true));
addEventListener('pageshow', () => relayoutSoon());
document.addEventListener('visibilitychange', () => { if (!document.hidden) { relayoutSoon(); sound.resume(); } });
addEventListener('pageshow', () => sound.resume());
// Any touch/click/key also resumes a context iOS left suspended (the only reliable way: it needs a user gesture)
for (const ev of ['touchend', 'pointerdown', 'keydown']) addEventListener(ev, () => sound.resume(), { passive: true, capture: true });
try { matchMedia('(orientation: portrait)').addEventListener('change', () => relayoutSoon(true)); } catch { /* old browsers */ }

// ======================================================================
// Input: keyboard + mouse, touch (virtual stick), gamepad
// ======================================================================
const actions = { dash: false, shhh: false };
const pad = { connected: false, mx: 0, my: 0, ax: 0, ay: 0, fire: false, prev: [] };

function toLogical(e) {
  const r = contentRect(canvas), c = toContent(e.clientX, e.clientY);
  return { x: ((c.x - r.left) / r.width) * W, y: ((c.y - r.top) / r.height) * H };
}

addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT' && e.target.type === 'text') return;
  const k = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && game.state === 'playing') e.preventDefault();
  if (!keys.has(k)) onKeyPress(k);
  keys.add(k);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); mouse.down = false; if (game.state === 'playing') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'playing') pause(); });

function onKeyPress(k) {
  sound.init();
  if (game.state === 'playing') {
    if (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight') actions.dash = true;
    if (k === 'KeyE' || k === 'KeyQ') actions.shhh = true;
    if (k === 'KeyP' || k === 'Escape') pause();
  } else if (game.state === 'paused' && (k === 'KeyP' || k === 'Escape')) resume();
  else if (game.state === 'upgrade' && /^Digit[1-4]$/.test(k)) {
    const b = document.querySelectorAll('#cards .card')[+k.slice(5) - 1];
    if (b && cardsArmed()) b.click();
  } else if (game.state === 'doors' && /^Digit[1-2]$/.test(k)) {
    const b = document.querySelectorAll('#doorCards .door')[+k.slice(5) - 1];
    if (b) b.click();
  } else if (game.state === 'title' && (k === 'Enter') && !document.activeElement?.matches('button')) startRun();
  if (k === 'KeyM') { const on = !(settings.sfx || settings.music); setSetting('sfx', on); setSetting('music', on); toast(on ? '🔊 Sound on' : '🔇 Muted'); }
  if (k === 'KeyF' && game.state === 'playing') { setSetting('autofire', !settings.autofire); toast(`Auto-fire ${settings.autofire ? 'ON' : 'OFF'}`); }
}

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  sound.init();
  const p = toLogical(e);
  if (e.pointerType === 'touch') {
    e.preventDefault();
    enableTouch();
    if (touch.moveId === null) { touch.moveId = e.pointerId; touch.mx0 = touch.mx = p.x; touch.my0 = touch.my = p.y; }
    else if (touch.aimId === null) { touch.aimId = e.pointerId; touch.ax0 = touch.ax = p.x; touch.ay0 = touch.ay = p.y; touch.dead = 10 * W / contentRect(canvas).width; } // aim stick: origin = where the finger lands; deadzone ~10 CSS px
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or stale pointer */ }
    return;
  }
  if (touch.enabled) { touch.enabled = false; document.body.classList.remove('touch'); }
  try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic or stale pointer */ }
  mouse.x = p.x; mouse.y = p.y; mouse.seen = true;
  if (e.button === 0) mouse.down = true;
  if (e.button === 2 && game.state === 'playing') actions.shhh = true;
});
canvas.addEventListener('pointermove', (e) => {
  const p = toLogical(e);
  if (e.pointerType === 'touch') {
    if (e.pointerId === touch.moveId) { touch.mx = p.x; touch.my = p.y; }
    if (e.pointerId === touch.aimId) { touch.ax = p.x; touch.ay = p.y; }
    return;
  }
  mouse.x = p.x; mouse.y = p.y; mouse.seen = true;
});
const endPointer = (e) => {
  if (e.pointerId === touch.moveId) touch.moveId = null;
  if (e.pointerId === touch.aimId) touch.aimId = null;
  if (e.pointerType !== 'touch' && e.button === 0) mouse.down = false;
};
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch' && e.button === 0) mouse.down = false; });
// v1.16.4: a stick whose finger is gone must never linger (touchcancel, system gestures, a finger lifted over a menu).
function releaseTouches() { touch.moveId = null; touch.aimId = null; }
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') endPointer(e); }, true);
addEventListener('pointercancel', (e) => { if (e.pointerType === 'touch') endPointer(e); }, true);
canvas.addEventListener('lostpointercapture', (e) => { if (e.pointerType === 'touch') endPointer(e); });
// Safety net: more sticks held than fingers on the screen means one never got its end event. Drop the aim stick first.
function syncTouches(e) {
  const n = e.touches ? e.touches.length : 0, held = (touch.moveId !== null) + (touch.aimId !== null);
  if (n >= held) return;
  if (n === 0) releaseTouches(); else if (touch.aimId !== null) touch.aimId = null; else touch.moveId = null;
}
for (const t of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(t, syncTouches, { capture: true, passive: true });
addEventListener('blur', releaseTouches);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseTouches(); });

function enableTouch() {
  if (touch.enabled) return;
  touch.enabled = true;
  document.body.classList.add('touch');
  if (updateRotateOverlay() && booted) relayout();   // the first touch can reveal a portrait phone: reshape at once
}
// Show touch controls from the first touch anywhere on the page (e.g. tapping "Start shift").
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') enableTouch(); }, { capture: true });
if (window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches) enableTouch();
$('#btnDash').addEventListener('pointerdown', (e) => { e.preventDefault(); actions.dash = true; });
$('#btnShhh').addEventListener('pointerdown', (e) => { e.preventDefault(); actions.shhh = true; });
$('#btnPause').addEventListener('click', () => (game.state === 'playing' ? pause() : null));

function pollGamepad() {
  const gps = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null;
  for (const g of gps) if (g) { gp = g; break; }
  if (!gp) { pad.connected = false; pad.fire = false; return; }
  pad.connected = true;
  const dz = (v) => (Math.abs(v || 0) < 0.22 ? 0 : v);
  pad.mx = dz(gp.axes[0]); pad.my = dz(gp.axes[1]);
  pad.ax = dz(gp.axes[2]); pad.ay = dz(gp.axes[3]);
  const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
  pad.fire = Math.hypot(pad.ax, pad.ay) > 0.35 || b(7);
  for (const i of [0, 1, 4, 5, 9, 12, 13, 14, 15]) {
    if (b(i) && !pad.prev[i]) onPadPress(i);
    pad.prev[i] = b(i);
  }
}
function onPadPress(i) {
  sound.init();
  if (game.state === 'playing') {
    if (i === 0 || i === 5) actions.dash = true;
    if (i === 1 || i === 4) actions.shhh = true;
    if (i === 9) pause();
    return;
  }
  if (game.state === 'paused' && i === 9) return resume();
  // Menu navigation: move focus between visible buttons, A to activate.
  const btns = [...document.querySelectorAll('.screen:not([hidden]) button:not([disabled])')];
  if (!btns.length) return;
  const cur = btns.indexOf(document.activeElement);
  if (i === 12 || i === 14) btns[(cur - 1 + btns.length) % btns.length].focus();
  else if (i === 13 || i === 15) btns[(cur + 1) % btns.length].focus();
  else if (i === 0) (cur >= 0 ? btns[cur] : btns[0]).click();
}

// ======================================================================
// World state that only the simulation touches (the shared world is in state.js)
// ======================================================================
let hazPat = 'page';             // which attack the next hazard comes from (for 'what killed you')
let flow = null, flowCell = -1, flowT = 0;
let rng = new Rng(1);

// ======================================================================
// Run / wave flow
// ======================================================================
let wakeLock = null;
async function keepAwake() {
  try { if ('wakeLock' in navigator && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => (wakeLock = null)); } } catch { /* refused */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && game.state === 'playing') keepAwake(); });

/** mode 'endless' (classic waves) or 'story' (one wing of ROOMS_PER_WING rooms). */
function startRun(mode = 'endless', wing = 1, opts = {}) {
  sound.init();
  keepAwake();
  layoutStory = mode === 'story' && !LEGACY_ROOMS;   // endless keeps the legacy grid (same waves for the same seed)
  applyLayout();
  touch.aimed = false;
  game.seed = (Math.random() * 1e9) | 0;
  rng = new Rng(game.seed);
  const bonus = runBonuses(progress);
  Object.assign(game, { wave: 0, score: 0, kills: 0, combo: 0, comboT: 0, bestCombo: 0, playTime: 0, owned: {}, renews: bonus.renews, banishes: bonus.banishes, banished: new Set(),
    freeze: 0, timeScale: 1, trauma: 0, flash: 0, boss: null, mode, wingN: mode === 'story' ? clamp(wing, 1, WINGS.length) : 1, diff: null,
    guide: null, fines: 0, cards: bonus.cards, banked: null, wingCleared: false, door: null, bonusPicks: 0, bonusFrom: [], event: null, prevEvent: null, eventLog: [], pickIsBonus: false, afterBonus: false, rarePick: false, rareId: null, cursedOffer: null, healPick: false, headLeft: 0, headTotal: 0, noise: newNoise(), shushReady: false });
  setStats(applyKits(applyRenovations(baseStats(), progress), progress.bag, mode));
  game.flags = bagFlags(progress.bag, mode); game.kit = kitField(progress.bag, mode);
  setRl(newCounters()); sm = makeMetrics(); zaps.length = 0; popGen = 0;
  Object.assign(game, { picks: [], doorLog: [], lastHit: null, lastHitElite: false, lastRun: null });
  setPlayer(makePlayer()); resetCourier(courier);
  player.hp = stats.maxHp;
  player.revives = bonus.revives;
  freeQueue.length = 0; hideFreePerk();
  // Bookend Brace: you start with Spine Breaker 1/3 (its +25% shelf bursts are a kit stat, see kits.js).
  if (game.flags.brace) { const u = byId('spinebreaker'); queueFreePerk(u, 'Bookend Brace'); take(u); }
  // Head Start: you pick your first perk(s) from 3 cards before room/wave 1 (level n = n picks; never specials or cursed books).
  game.headLeft = game.headTotal = bonus.startPerks;
  // v1.13.0: the very first story run opens with a short guided room (skippable). Debug hooks pass noGuide.
  if (!opts.noGuide && shouldGuide(playerSaves(), mode, game.wingN)) game.guide = { beat: -1, t: 0, gap: 0.8, used: false, done: false };
  if (game.headLeft > 0) showHeadStart(); else startWave(1);
  if (touch.enabled && settings.autoaim === false && !game.guide) setTimeout(() => toast('Auto-aim off: drag a second finger to aim and throw'), 0);
}

function clearWorld() {
  fxClear();
  for (const arr of [enemies, books, hazards, rings, telegraphs, pickups, particles, texts, flashes, cats, stamps, puddles]) arr.length = 0;
  for (const q of HITFX) q.on = false;
  setSpawnQueue([]);
  game.boss = null; game.bannerT = 0; bannerQueue.length = 0;
}

function startWave(n) {
  releaseTouches();
  game.wave = n;
  clearWorld();
  game.diff = isStory() ? applyDoor(difficulty(game.wingN, n), game.door) : null;
  if (game.diff && game.flags.stamp) game.diff = applyStamp(game.diff);   // Due-Date Stamp: a player-chosen cost on top of the curve
  // Story rooms keep the same shelf layout every time you play them, like handmade levels.
  setArena(isStory() ? generateArena(layoutSeed(game.wingN, n), n, Math.round(game.diff.shelvesPerHalf * areaK()), roomShape(game.wingN, n)) : generateArena(game.seed, n));
  arena.tide = isStory() && wingDef().tide ? tideMask(arena, COLS, ROWS) : null; game.tideT = 0; game.tidePh = 'dry';   // v1.30.0: wing 17's rising tide (src/tide.js); the mask is the same every time for a layout
  buildBackground();
  flowCell = -1;
  player.x = W / 2; player.y = H / 2; player.vx = player.vy = 0;
  if (n !== 1) game.guide = null;
  setSpawnQueue(game.guide ? [] : (isStory() ? composeRoom(game.wingN, n, rng, game.diff, new Rng(hashString(`editions:${game.seed}:${game.wingN}:${n}`))) : composeWave(n, rng)).spawns);   // guided room: beats add their own spawns
  game.waveT = 0; game.noHitWave = true; game.boss = null;
  game.surviveT = isSurvive() ? SURVIVE_SECONDS : 0;
  game.event = isStory() && !game.guide ? newEvent(n) : null;   // v1.29.0: some story rooms get a twist (events.js)
  game.prevEvent = game.event?.kind ?? null;
  game.ammo = pickBook(); game.ammoT = 0;
  player.dashStock = stats.dashCharges; player.dashCd = 0;
  if (isStory()) startNoiseRoom(n);
  if (isNoisy() && !tipSeen('noise-tip')) { markTip('noise-tip'); setTimeout(() => { if (game.state === 'playing') toast('Louder pays more. SHHH! to bank it.', 3600, true); }, 1800); }
  if (isStory()) {
    const kind = game.diff.kind;
    const door = DOORS[game.door]?.banner;
    const sub = game.guide ? 'Quick training: you can skip it' : kind === 'boss' ? 'A rogue author approaches…' : kind === 'elite' ? '★ Elite room: they fight back' : n === 1 ? wingDef().intro : door || wingDef().name;
    const evSub = game.event ? EVENT_BANNER[game.event.kind] + (door && kind === 'normal' ? ' · ' + door.replace(/:.*/, '') : '') : '';
    banner(`ROOM ${n}/${roomsIn(game.wingN)}`, isSurvive() ? `SURVIVE ${SURVIVE_SECONDS} s: stay alive, no need to clear the room${door && kind === 'normal' && n > 1 ? ' · ' + door.replace(/:.*/, '') : ''}` : evSub || sub);
    if (isSurvive() && !tipSeen('survive-room')) { markTip('survive-room'); setTimeout(() => { if (game.state === 'playing' && isSurvive()) toast('⏱️ Survive rooms: the timer ends the room. Dodge, throw, stay alive.', 3600, true); }, 1800); }
  } else banner(`WAVE ${n}`, n % 5 === 0 ? 'A rogue author approaches…' : '');
  sound.setIntensity(1); sound.setMuffled(false);
  game.state = 'playing';
  showScreen(null);
  document.body.classList.toggle('guiding', !!game.guide);
  flushFreePerks();
}

// ---- Noise (v1.32.0, story only). The rules and numbers live in src/noise.js. ----
let noiseRng = null;   // reinforcements have their own stream: layouts, doors, spawns and perk rolls never shift
/** A kill's threat cost: its share of the room. Golem coins and Annotated copies are free; a worm's cost is split over its 7 segments. */
const killCost = (e) => (e.copy || e.type === 'coin' ? 0 : e.type === 'boss' ? game.noise.bossCost : ENEMY_TYPES[e.type].cost / (e.type === 'worm' ? 7 : 1));
function startNoiseRoom(n) {
  noiseRng = new Rng(hashString(`noise:${game.seed}:${game.wingN}:${n}`));
  const cost = spawnQueue.reduce((a, s) => a + (ENEMY_TYPES[s.type]?.cost || 0), 0);
  const boss = spawnQueue.some((s) => s.type === 'boss');
  game.noise.bossCost = boss ? Math.max(1, cost) : 0;   // a boss is worth as much as the rest of its room
  startRoom(game.noise, Math.round(doorReward(game.wingN, n, game.door) * stats.fineMult), cost + game.noise.bossCost);
}

function updateNoise(dt) {
  const s = game.noise;
  fade(s, dt);
  const ready = shhhReady();
  if (ready && !game.shushReady) { game.shushReady = true; abilityReady('shhh'); }
  else if (s.n < shhhNeed(stats.shhhCd) / 2) game.shushReady = false;   // (hysteresis: a fading meter must not ping over and over)
  if (game.waveT < 2 || !(enemies.length || telegraphs.length || spawnQueue.length)) return;   // never into an empty room
  const open = !(isSurvive() && game.surviveT < NOISE.quietEnd) && !(game.diff.kind === 'boss' && !game.boss);
  const cost = reinforce(s, dt, open);
  if (!cost) return;
  composeExtra(game.wingN, game.wave, noiseRng, game.diff, cost).forEach((sp, i) => spawnQueue.push({ type: sp.type, elite: sp.elite, t: game.waveT + 0.3 + i * 0.2 }));
  spawnQueue.sort((a, b) => a.t - b.t);
}

/** The pot becomes safe fines. */
function bankNoise() {
  const coins = bank(game.noise);
  game.fines += coins;
  return coins;
}

// One big banner at a time: later ones wait their turn instead of stacking.
const bannerQueue = [];
function banner(text, sub = '', secs, top = false) {
  if (game.bannerT > 0.5 && game.banner !== text) { if (bannerQueue.length < 3) bannerQueue.push([text, sub, secs, top]); return; }
  game.banner = text; game.bannerSub = sub; game.bannerDur = bannerDuration(top, secs); game.bannerT = game.bannerDur; game.bannerTop = top;
}

/** Is this story room a Survive room (timer instead of "kill everything")? */

/** The timer ran out: whatever is left vanishes in a SHHH-style wave (no score), then the room clears. */
function endSurvive() {
  game.surviveT = 0;
  for (const e of enemies) burst(e.x, e.y, e.type === 'boss' ? 30 : 8, ['#9be7dc', '#fff'], 90, 0.4);
  enemies.length = 0; telegraphs.length = 0; spawnQueue.length = 0;
  rings.push({ x: player.x, y: player.y, r: 8, max: Math.max(W, H), speed: 900, friendly: true, life: 1 });
  addLight(W / 2, H / 2, Math.max(W, H), 0.6, '#9be7dc');
  floatText(player.x, player.y - 26, 'SHHH!', '#9be7dc', 22, 1);
  sound.play('shhh');
  waveCleared();
}

function waveCleared() {
  const bonus = Math.round((250 * game.wave + (game.noHitWave ? 500 : 0)) * stats.scoreMult);
  game.score += bonus;
  // Fines for the clear: story rooms pay by room type; endless pays more every 5 waves and for bosses.
  const fine = isStory() ? Math.round(doorReward(game.wingN, game.wave, game.door) * stats.fineMult * (game.event?.caught ? THIEF.fineMult : 1)) : 1 + Math.floor(game.wave / 5) + (game.wave % 5 === 0 ? 15 : 0);
  game.fines += fine;
  if (game.event?.kind === 'drop') for (let i = pickups.length - 1; i >= 0; i--) if (pickups[i].type === 'goldbook') pickups.splice(i, 1);   // books still on the floor don't count
  const wingDone = isStory() && game.wave >= bossRoom(game.wingN);
  const noisePay = wingDone ? bankNoise() : 0;   // clearing the wing banks the pot
  banner(wingDone ? 'WING CLEARED!' : 'SHELF CLEARED!', `${isStory() ? '' : `+${bonus.toLocaleString()} · `}+${fine} 🪙 fines${noisePay ? ` · +${noisePay} noise bonus banked` : ''}${game.noHitWave ? ' · flawless!' : ''}`);
  // Heal-or-heart (v1.27.0): replaces the Reading break and Patched Coat's heart. The story boss room ends the wing, so nothing is offered there.
  game.healPick = healPickDue({ story: isStory(), wave: game.wave, isElite: isStory() && game.wave === eliteRoom(game.wingN), wingEnd: wingDone, coat: game.flags.coat, door: game.door });
  if (isStory() && game.door === 'mystery') resolveMystery();
  if (isStory() && game.door === 'rare') game.rarePick = true;   // v1.14.1: the next perk pick is the Rare pick
  game.wingCleared = wingDone;
  sound.play('wave');
  courierEvent(courier, 'cheer', { x: player.x, y: player.y }, settings.motion);
  for (const h of hazards) burst(h.x, h.y, 3, ['#ff6b6b', '#fff'], 60, 0.3);
  hazards.length = 0; rings.length = 0; stamps.length = 0; puddles.length = 0;
  game.state = 'waveclear';
  game.clearT = wingDone ? 2.6 : 1.8;
  // Vacuum up leftover pickups for convenience.
  for (const p of pickups) p.magnet = true;
}

// ---- Room events (v1.29.0): Late return (a thief runs off with a book) and Book drop (grab golden books). Rules in src/events.js. ----
const RANDOM_EVENTS = !DEBUG || new URLSearchParams(location.search).has('events');   // ?debug=1 runs have no random events (QA stays deterministic) unless &events=1; the balance bot passes it
let forcedEvent = null;   // debug hook: the next story room gets this event
/** The event this room gets (or null), rolled from a per-room stream of the run seed so it never disturbs the main rng. */
function newEvent(n) {
  let kind = forcedEvent; forcedEvent = null;
  if (!kind && RANDOM_EVENTS) {
    kind = roomEvent(new Rng(hashString(`events:${game.seed}:${game.wingN}:${n}`)), game.wingN, n, game.diff.kind, game.diff.goal, game.prevEvent);
    if (kind === 'drop' && !rollUpgrades(new Rng(1), game.owned, 1, rollOpts()).length) kind = null;   // nothing left to pick: the reward would be empty
  }
  if (!kind) return null;
  const entry = { r: n, k: kind, o: kind === 'drop' ? 0 : 'escaped' };   // the run log entry; updated as the room goes
  game.eventLog.push(entry);
  return kind === 'thief' ? { kind, t: 0, th: null, caught: false, done: false, entry } : { kind, t: 0, fell: 0, got: 0, floor: 0, done: false, entry };
}

function updateEvent(dt) {
  const ev = game.event;
  if (!ev || ev.done) return;
  ev.t += dt;
  if (ev.kind === 'thief') updateThief(ev, dt); else updateDrop(ev, dt);
}

function updateThief(ev, dt) {
  if (!ev.th) {
    if (ev.t < THIEF.spawnT) return;
    let sp = spawnPoint();
    for (let i = 0; i < 20 && thiefBlocked(sp.x, sp.y, W, H); i++) sp = spawnPoint();   // never under the buttons
    sp = { x: clamp(sp.x, 30, W - 30), y: clamp(sp.y, 34, H - 34) };   // the walking box (the thief never touches the very edge)
    ev.th = { x: sp.x, y: sp.y, hp: THIEF.hp, t: 0, r: THIEF.r, hitT: 0, aimT: 0, tx: sp.x, ty: sp.y, pvx: 0, pvy: 0 };
    burst(sp.x, sp.y, 14, ['#4cc9f0', '#ffd54a', '#fff'], 120, 0.5); sound.play('spawn');
    return;
  }
  const th = ev.th;
  th.t += dt; th.hitT = Math.max(0, th.hitT - dt);
  if (!enemies.length && !spawnQueue.length && !telegraphs.length) ev.cleanT = (ev.cleanT || 0) + dt;   // the room is otherwise clear: the thief only lingers THIEF.lingerT more
  if (th.hp <= 0) {
    ev.caught = true; ev.done = true; ev.entry.o = 'caught';
    burst(th.x, th.y, 26, ['#ffd54a', '#4cc9f0', '#fff'], 220, 0.8); sound.play('pickup'); shake(0.3);
    floatText(th.x, th.y - 24, `+×${THIEF.fineMult} fines`, '#ffd54a', 22, 1.4);
    return;
  }
  if (th.t >= THIEF.escapeT || (ev.cleanT || 0) >= THIEF.lingerT) {
    ev.done = true;
    burst(th.x, th.y, 20, ['#4cc9f0', '#fff'], 100, 0.6);
    floatText(th.x, th.y - 24, 'Got away!', '#4cc9f0', 22, 1.4);
    return;
  }
  th.aimT -= dt;
  if (th.aimT <= 0) { th.aimT = 0.4; const e = fleeEdge(th, player, W, H); th.tx = e.x; th.ty = e.y; }
  const sp = stats.speed * THIEF.speedMult, grid = walkGrid(), reach = th.r + 6;
  const h = thiefHeading(th, player, { x: th.tx, y: th.ty }, th.t);
  let a = Math.atan2(h.y, h.x);
  for (const off of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) {   // steer round shelves: first free direction
    const aa = a + off, px = th.x + Math.cos(aa) * reach, py = th.y + Math.sin(aa) * reach;
    if (px > 8 && py > 8 && px < W - 8 && py < H - 8 && !isSolidPx(grid, px, py) && !thiefBlocked(px, py, W, H)) { a = aa; break; }
  }
  th.pvx = Math.cos(a) * sp; th.pvy = Math.sin(a) * sp;
  const nx = th.x + th.pvx * dt, ny = th.y + th.pvy * dt;
  if (!isSolidPx(grid, nx, th.y) && !thiefBlocked(nx, th.y, W, H)) th.x = clamp(nx, 30, W - 30); else th.pvx = 0;
  if (!isSolidPx(grid, th.x, ny) && !thiefBlocked(th.x, ny, W, H)) th.y = clamp(ny, 34, H - 34); else th.pvy = 0;
}

function updateDrop(ev, dt) {
  while (ev.fell < DROP.count && ev.t >= dropTime(ev.fell)) {
    for (let tries = 0; tries < 30; tries++) {
      const x = 30 + Math.random() * (W - 60), y = 50 + Math.random() * (H - 80);
      if (isSolidPx(walkGrid(), x, y) || isSolidPx(walkGrid(), x + 12, y) || isSolidPx(walkGrid(), x - 12, y) || isSolidPx(walkGrid(), x, y + 12) || isSolidPx(walkGrid(), x, y - 12)) continue;
      if (Math.hypot(x - player.x, y - player.y) < 50 && tries < 25) continue;
      pickups.push({ type: 'goldbook', x, y, t: 0, life: DROP.life, fall: DROP.fall });
      break;
    }
    ev.fell++;
  }
  let floor = 0;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const k = pickups[i];
    if (k.type !== 'goldbook') continue;
    k.t += dt; k.life -= dt;
    if (k.fall > 0) k.fall -= dt;
    else if (Math.hypot(player.x - k.x, player.y - k.y) < player.r + 20) {
      ev.got++; ev.entry.o = ev.got;
      burst(k.x, k.y, 14, ['#ffd54a', '#fff'], 140, 0.5); sound.play('pickup');
      if (dropWins(ev.got) && ev.got === DROP.need) {
        game.bonusPicks++; game.bonusFrom.push('drop');
        floatText(player.x, player.y - 40, '+1 perk pick', '#ffd54a', 20, 1.5);
      } else floatText(player.x, player.y - 28, `✨ ${ev.got}/${DROP.need}`, '#ffd54a', 15, 0.8);
      pickups.splice(i, 1); continue;
    }
    if (k.life <= 0) { pickups.splice(i, 1); burst(k.x, k.y, 6, ['#ffd54a'], 60, 0.3); continue; }
    floor++;
  }
  ev.floor = floor;
  if (ev.fell >= DROP.count && !floor) ev.done = true;
}

/** Mystery Shelf prize: 50% a cursed book you don't own (offered: take it or walk away), otherwise a bonus perk pick before the normal one. */
function resolveMystery() {
  const prize = mysteryPrize(game.seed, game.wingN, game.wave, game.owned, { banned: game.banished, lights: settings.lights, reroll: game.flags.tote });
  if (prize.kind === 'cursed') {
    game.cursedOffer = prize.id;   // v1.14.1: shown before the perk pick as Take it / Walk away
  } else {
    game.bonusPicks++; game.bonusFrom.push('mystery');   // the bonus pick screen is labelled "1 of 2" / "2 of 2"
  }
}

function showUpgrades() {
  if (game.healPick) return showHealPick();
  if (game.cursedOffer) return showCursedOffer();
  game.state = 'upgrade';
  game.bannerT = 0; texts.length = 0;
  sound.setMuffled(true);
  const bonus = game.bonusPicks > 0;
  const prog = pickProgress(game.bonusPicks, game.afterBonus ? game.pickTotal : 0);   // "n of total" counts every stacked bonus pick plus the normal one
  game.pickTotal = prog.total;
  const bonusSrc = bonus ? game.bonusFrom.shift() : null;
  if (bonus) game.bonusPicks--;
  const second = !bonus && game.afterBonus;   // the normal pick that follows a Mystery bonus pick
  if (bonus) game.afterBonus = true; else game.afterBonus = false;
  game.pickIsBonus = bonus;
  const rare = game.rarePick && !bonus; game.rarePick = false; game.rareId = null;
  let choices;
  if (rare) {
    // Rare Books: one more card than usual, and one of them is guaranteed to fit the build (combo / Masterwork path).
    const g = rarePick(rng, game.owned, { banned: game.banished, lights: settings.lights });
    choices = rollUpgrades(rng, game.owned, cardCount(), rollOpts(g ? { exclude: new Set([g.id]) } : {}));
    if (g) { choices.splice(rng.int(0, choices.length), 0, g); game.rareId = g.id; }
    else choices = rollUpgrades(rng, game.owned, cardCount() + 1, rollOpts());
  } else choices = rollUpgrades(rng, game.owned, cardCount(), rollOpts());
  if (!choices.length) return bonus ? showUpgrades() : nextRoom();
  const title = $('#upgradeTitle');
  title.textContent = rare ? `Room ${game.wave}/${roomsIn(game.wingN)} cleared — 💰 Rare pick: one extra card` : bonus ? (bonusSrc === 'drop' ? '✨ Book drop' : '🎲 Mystery prize') + `: bonus pick (${prog.n} of ${prog.total})` : second ? `Room ${game.wave} cleared — your normal pick (${prog.n} of ${prog.total})` : isStory() ? `Room ${game.wave}/${roomsIn(game.wingN)} cleared — choose a perk` : `Wave ${game.wave} cleared — choose a perk`;
  if (bonus || second) { const p = document.createElement('span'); p.className = 'pick-pips'; p.textContent = '●'.repeat(prog.n) + '○'.repeat(prog.total - prog.n); p.setAttribute('aria-hidden', 'true'); title.appendChild(p); }
  renderCards(choices);
  showScreen('upgrade');
  if (!touch.enabled) $('#cards button').focus();
}

/** Heal-or-heart: two cards, "Full heal" or "+1 max heart" (the new heart comes filled). Replaces the old automatic hearts. */
function showHealPick() {
  game.healPick = true;
  game.state = 'upgrade';
  game.bannerT = 0; texts.length = 0;
  sound.setMuffled(true);
  $('#upgradeTitle').textContent = `${isStory() ? `Room ${game.wave}/${roomsIn(game.wingN)}` : `Wave ${game.wave}`} cleared — catch your breath`;
  const box = $('#cards');
  box.textContent = '';
  cardsArmedAt = performance.now() + 550;
  box.classList.remove('dealing'); void box.offsetWidth; box.classList.add('dealing');
  currentChoices = [];
  const opts = [
    { icon: '💖', name: 'Full heal', kw: 'Survival', gain: `Hearts ${player.hp}/${stats.maxHp} → ${stats.maxHp}/${stats.maxHp}`, take: () => { player.hp = stats.maxHp; } },
    { icon: '❤️', name: '+1 max heart', kw: 'Survival', gain: `Max hearts ${stats.maxHp} → ${stats.maxHp + 1}`, take: () => { stats.maxHp += 1; player.hp += 1; } },
  ];
  opts.forEach((o, i) => {
    const wrap = document.createElement('div'); wrap.className = 'card-wrap';
    const b = document.createElement('button'); b.className = 'card heal';
    b.innerHTML = '<span class="key"></span><span class="icon"></span><strong></strong><span class="kw"></span><span class="gain"></span>';
    b.querySelector('.key').textContent = String(i + 1);
    b.querySelector('.icon').textContent = o.icon;
    b.querySelector('strong').textContent = o.name;
    b.querySelector('.kw').textContent = o.kw;
    b.querySelector('.gain').textContent = o.gain;
    b.addEventListener('click', () => {
      if (!cardsArmed() || game.state !== 'upgrade' || !game.healPick) return;
      o.take(); game.healPick = false;
      sound.play('upgrade');
      showUpgrades();
    });
    wrap.appendChild(b); box.appendChild(wrap);
  });
  $('#perkTip').hidden = true;
  $('#btnRenew').hidden = true;
  renderBuild($('#buildStrip'), []);
  showScreen('upgrade');
  if (!touch.enabled) $('#cards button').focus();
}

/** Head Start (Renovation): pick your first perk(s) from 3 cards before room 1. */
function showHeadStart() {
  game.state = 'upgrade';
  game.bannerT = 0; texts.length = 0;
  sound.setMuffled(true);
  const n = game.headTotal;
  const title = $('#upgradeTitle');
  title.textContent = `🎒 Head Start: pick your first perk${n > 1 ? ` (${n - game.headLeft + 1} of ${n})` : ''}`;
  renderCards(rollUpgrades(rng, game.owned, cardCount(), rollOpts({ noSpecial: true, noCursed: true })));
  showScreen('upgrade');
  if (!touch.enabled) $('#cards button').focus();
}

/** Mystery Shelf cursed book: one card, "Take it" or "Walk away" (nothing happens), then the normal pick. */
function showCursedOffer() {
  const u = byId(game.cursedOffer);
  game.state = 'upgrade';
  game.bannerT = 0; texts.length = 0;
  sound.setMuffled(true);
  const title = $('#upgradeTitle');
  title.textContent = '🎲 Mystery prize: a cursed book';
  const box = $('#cards');
  box.textContent = '';
  cardsArmedAt = performance.now() + 550;
  box.classList.remove('dealing'); void box.offsetWidth; box.classList.add('dealing');
  codex.seen.add(u.id); saveCodex();
  const wrap = buildCard(u, 0, 'offer');
  box.appendChild(wrap);
  $('#perkTip').hidden = true;
  $('#btnRenew').hidden = true;
  renderBuild($('#buildStrip'), []);
  showScreen('upgrade');
  if (!touch.enabled) wrap.querySelector('[data-act="take"]').focus();
}

function resolveCursedOffer(accept) {
  if (!cardsArmed() || game.state !== 'upgrade' || !game.cursedOffer) return;
  const u = byId(game.cursedOffer);
  game.cursedOffer = null;
  if (accept) {
    take(u);
    freeFresh.add(u.id);
    sound.play('upgrade');
    toast(`💀 ${u.name} taken`);
  } else { sound.play('click'); toast(`🚶 Walked away from ${u.name}`); }
  showUpgrades();
}

/** After a perk pick: a bonus pick first if one is owed, then (story) the door screen, then the next room. */
function afterPick() {
  if (game.headLeft > 0) { game.headLeft--; return game.headLeft > 0 ? showHeadStart() : startWave(1); }
  if (game.pickIsBonus) { game.pickIsBonus = false; return showUpgrades(); }
  nextRoom();
}

function nextRoom() {
  game.pickIsBonus = false; game.afterBonus = false; game.rareId = null;
  const full = player.hp >= stats.maxHp;
  const offer = isStory() ? doorOffer(game.seed, game.wingN, game.wave, { atFullHp: full, fewRest: game.flags.tote }) : [];
  if (!offer.length) { game.door = null; return startWave(game.wave + 1); }
  const only = soleDoor(offer);
  if (only) return enterDoor(only, true);   // fixed Elite / Author door: nothing to choose, so skip the screen
  showDoors(offer);
}

// ---- Doors (story): choose the next room ----
let currentDoors = [];
function showDoors(offer) {
  game.state = 'doors';
  game.bannerT = 0; texts.length = 0;
  sound.setMuffled(true);
  currentDoors = offer;
  const box = $('#doorCards');
  box.textContent = '';
  box.classList.toggle('single', offer.length === 1);
  cardsArmedAt = performance.now() + 550;
  box.classList.remove('dealing'); void box.offsetWidth; box.classList.add('dealing');
  $('#doorsTitle').textContent = `Room ${game.wave}/${roomsIn(game.wingN)} cleared — ${offer.length > 1 ? 'pick your next door' : 'the next door'}`;
  offer.forEach((id, i) => {
    const d = DOORS[id];
    const b = document.createElement('button');
    b.className = `door ${d.fixed ? 'fixed' : id}`;
    b.dataset.door = id;
    b.innerHTML = '<span class="key"></span><span class="icon"></span><strong></strong><span class="line"></span>';
    b.querySelector('.key').textContent = String(i + 1);
    b.querySelector('.icon').textContent = d.icon;
    b.querySelector('strong').textContent = d.name;
    b.querySelector('.line').textContent = d.line;
    b.addEventListener('click', () => chooseDoor(id));
    box.appendChild(b);
  });
  showScreen('doors');
  if (!touch.enabled) box.querySelector('.door').focus();
}

function chooseDoor(id) {
  if (!cardsArmed() || game.state !== 'doors') return;
  sound.play('click');
  enterDoor(id, false);
}

/** Walk through a door: apply it and start the next room. `auto` = no screen was shown, so announce it. */
function enterDoor(id, auto) {
  const d = DOORS[id];
  game.door = id; game.doorLog.push(id);
  startWave(game.wave + 1);
  if (auto) toast(d.banner, 2600);
  // Break Room: a heart back on entering (never above max).
  if (d.heal && player.hp < stats.maxHp) {
    player.hp = Math.min(stats.maxHp, player.hp + d.heal);
    floatText(player.x, player.y - 24, `+${d.heal} ♥ Break Room`, '#ff6b81', 13, 1.4);
  }
}

const KIND_LABEL = { combo: 'Unlocked', cursed: 'Banned' };

const codexTip = () => { if (!tipSeen('codex')) setTimeout(() => { if (game.state === 'gameover' || tipSeen('codex')) return; markTip('codex'); toast(TIPS.codex); }, 1700); };

/** Take an upgrade by any route: a perk reaching 3/3 brings its Masterwork with it (takeUpgrade), with its toast and Codex entry. */
function take(u) {
  game.picks.push(u.id);
  const m = takeUpgrade(u, game.owned, stats, player);
  if (!m) return;
  game.picks.push(m.id);
  codex.seen.add(m.id); codex.found.add(m.id); saveCodex();
  toast(`🏆 Masterwork: ${m.name}`);
  if (FX) fxUnlock(m.icon);
  codexTip();
}


// ---- Codex: what this player has ever seen / discovered (per device) ----
const CODEX_KEY = 'overdue.codex.v1';
const codexRaw = loadJSON(CODEX_KEY), codexMig = migrateCodex(codexRaw);
const codex = { seen: new Set(codexMig.seen), found: new Set(codexMig.found) };   // v1.27.0: folded perks mark their new home as seen; old ids are never dropped
const saveCodex = () => saveJSON(CODEX_KEY, { seen: [...codex.seen], found: [...codex.found] });
if (codexMig.seen.length !== (Array.isArray(codexRaw.seen) ? codexRaw.seen.length : 0)) saveCodex();   // write the migration back once (only when it added ids)

// Cards ignore taps for a moment after appearing, so a thumb still steering can't pick one by accident.
let cardsArmedAt = 0;
const cardsArmed = () => performance.now() >= cardsArmedAt;

let currentChoices = [];
function rollOpts(extra = {}) { return { lights: settings.lights, banned: game.banished, ...(game.flags.brace ? { weightMult: braceWeight } : {}), ...extra }; }
/** Perk cards per pick: Catalogue bonus, plus the Due-Date Stamp's extra card every 3rd room. */
const cardCount = () => (game.cards || 3) + (game.flags.stamp && isStory() ? stampCards(game.wave) : 0);

/** One short tip strip above the cards (never covers them). Marked seen when shown. */
function showPerkTip(choices) {
  const el = $('#perkTip');
  const tip = perkTip(choices, game.owned, tips.seen);
  const pulse = !!tip && tip.id === 'combo-pair';
  $('#cards').querySelectorAll('.hint').forEach((h) => h.classList.remove('pulse'));
  if (!tip) { el.hidden = true; el.textContent = ''; return; }
  el.hidden = false; el.textContent = tip.text; el.dataset.tip = tip.id;
  if (pulse) { const h = $('#cards .hint.ready') || [...$('#cards').querySelectorAll('.hint')].find((x) => x.textContent); if (h) h.classList.add('pulse'); }
  markTip(tip.id);
}

/** Ids of cards this player had never seen when dealt; the NEW ribbon shows only when some (not all) cards are new. */
const NEW_BADGES = [...NEW_IN_1_15, ...NEW_IN_1_27];
let newIds = new Set();
let badgeIds = new Set();   // v1.15.0: cards on screen that carry the NEW badge for a release-new perk (shown once per id)
function applyNew() {
  const all = currentChoices.length > 0 && currentChoices.every((u) => newIds.has(u.id));
  document.querySelectorAll('#cards .card').forEach((b, i) => { const id = currentChoices[i]?.id; b.classList.toggle('new', badgeIds.has(id) || (!all && newIds.has(id))); });
}
/** Mark these cards' NEW badges as shown (cleared for next time). */
function badgeShown(cards) {
  badgeIds = new Set(badgedCards(cards.map((u) => u.id), NEW_BADGES, tips.seen));
  for (const id of badgeIds) markTip(badgeFlag(id));
}

function renderCards(choices) {
  currentChoices = choices;
  const box = $('#cards');
  box.textContent = '';
  cardsArmedAt = performance.now() + 550;
  box.classList.remove('dealing'); void box.offsetWidth; box.classList.add('dealing');
  newIds = new Set(choices.filter((u) => !codex.seen.has(u.id)).map((u) => u.id));
  choices.forEach((u, i) => box.appendChild(buildCard(u, i)));
  for (const u of choices) codex.seen.add(u.id);
  badgeShown(choices);
  applyNew();
  saveCodex();
  showPerkTip(choices);
  const renew = $('#btnRenew');
  renew.hidden = !(game.renews > 0);
  renew.innerHTML = '';
  renew.append(`↻ Reroll (${game.renews || 0})`);
  renderBuild($('#buildStrip'), choices);
}

/** Banish one card: only that card leaves (✕ stamp) and the replacement deals into the same slot. */
function banishCard(wrap, u) {
  if (!cardsArmed() || !(game.banishes > 0) || $('#cards .leaving')) return;
  game.banishes--; game.banished.add(u.id);
  const i = currentChoices.indexOf(u);
  const keep = new Set(currentChoices.map((c) => c.id));
  const [repl] = rollUpgrades(rng, game.owned, 1, rollOpts({ exclude: keep, noSpecial: true }));
  const next = currentChoices.slice();
  if (repl) next[i] = repl; else next.splice(i, 1);
  sound.play('click');
  toast(`✕ ${u.name} banished for this run`);
  cardsArmedAt = performance.now() + 150;
  const done = () => {
    currentChoices = next;
    const box = $('#cards');
    if (repl) {
      if (!codex.seen.has(repl.id)) newIds.add(repl.id);
      codex.seen.add(repl.id); saveCodex();
      for (const id of badgedCards([repl.id], NEW_BADGES, tips.seen)) { badgeIds.add(id); markTip(badgeFlag(id)); }
      const fresh = buildCard(repl, i);
      fresh.classList.add('dealt-one');
      wrap.replaceWith(fresh);
    } else wrap.remove();
    box.querySelectorAll('.card .key').forEach((k, n) => { k.textContent = String(n + 1); });
    cardsArmedAt = Math.max(cardsArmedAt, performance.now() + 150);
    applyNew(); showPerkTip(next); renderBuild($('#buildStrip'), next);
  };
  currentChoices = next;
  wrap.classList.add('leaving');
  const stamp = wrap.querySelector('.card .stamp'); if (stamp) stamp.textContent = '✕';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) done(); else setTimeout(done, 320);
}

/** A small plain-words caption under (or beside) a fun term. */
function cap(text, inline = false) { const c = document.createElement('small'); c.className = inline ? 'cap inl' : 'cap'; c.textContent = text; return c; }

function buildCard(u, i, mode = '') {
  const wrap = document.createElement('div');
  wrap.className = 'card-wrap';
  const b = document.createElement('button');
  b.className = `card ${u.kind}`;
  // Layout C (v1.27.0): icon + title, a keyword tag, a 2-3 word gain, ONE goal line (the closest payoff), then level dots.
  b.innerHTML = '<span class="key"></span><span class="stamp"></span><span class="icon"></span><strong></strong><span class="kw"></span><span class="why"></span><span class="gain"></span><span class="hint"></span><span class="lvl"></span>';
  b.querySelector('.key').textContent = String(i + 1);
  b.querySelector('.icon').textContent = u.icon;
  b.querySelector('.stamp').textContent = u.id === game.rareId && mode === '' ? '💰 Rare pick' : (KIND_LABEL[u.kind] || '');
  if (u.id === game.rareId && mode === '') { b.classList.add('rare'); b.dataset.rare = '1'; }
  b.querySelector('strong').textContent = u.name;
  b.querySelector('.kw').textContent = tagOf(u);
  b.querySelector('.gain').textContent = u.kind === 'cursed' ? gainText(u, stats, player).join(' · ') : quickGain(u, game.owned);
  const goal = goalLine(u, game.owned), hint = b.querySelector('.hint');
  hint.textContent = goal.text; hint.classList.add(goal.kind || 'none');
  if (goal.kind === 'combo' || goal.kind === 'effect') hint.classList.add('ready');
  b.querySelector('.why').textContent = specialReason(u, game.owned);
  const info = levelInfo(u, game.owned);
  b.querySelector('.lvl').textContent = info.pips;
  if (u.kind === 'combo') b.querySelector('.lvl').append(cap('perk combo', true));
  if (info.mw) b.classList.add(info.mw === 'finale' ? 'finale' : 'near');
  b.addEventListener('click', () => {
    if (mode === 'offer') return;   // the offer card is read-only: use its two buttons
    if (!cardsArmed() || game.state !== 'upgrade' || wrap.classList.contains('leaving')) return;
    sound.play('upgrade');
    take(u);
    if (u.kind === 'combo') { codex.found.add(u.id); saveCodex(); toast(`📚 ${u.name} added to your Collected Works`); codexTip(); }
    afterPick();
  });
  wrap.appendChild(b);
  if (mode === 'offer') {
    b.querySelector('.key').textContent = '';
    const row = document.createElement('div'); row.className = 'offer-actions';
    for (const [act, label, small] of [['take', 'Take it', 'gain and curse'], ['walk', 'Walk away', 'nothing changes']]) {
      const x = document.createElement('button'); x.type = 'button'; x.dataset.act = act; x.className = `offer-btn ${act}`;
      x.append(label, cap(small)); x.addEventListener('click', () => resolveCursedOffer(act === 'take'));
      row.appendChild(x);
    }
    wrap.appendChild(row);
    return wrap;
  }
  // Banish: remove a normal perk from this run's pool, and deal a replacement.
  if (game.banishes > 0 && (u.kind === 'perk' || u.kind === 'cursed')) {
    const x = document.createElement('button');
    x.className = 'banish';
    x.type = 'button';
    x.append('✕ Banish', cap('never offer again'));
    x.title = `Never offer ${u.name} again this run`;
    x.addEventListener('click', () => banishCard(wrap, u));
    wrap.appendChild(x);
  } else {
    const slot = document.createElement('span'); slot.className = 'banish-slot'; slot.setAttribute('aria-hidden', 'true'); wrap.appendChild(slot);
  }
  return wrap;
}

// ---- Free perks (Head Start, Mystery Shelf cursed book): a small card for ~3 s, never blocks play ----
let freeTimer = 0, freeEl = null;
const freeFresh = new Set();   // chips to pulse the next time the build strip is drawn
function queueFreePerk(u, label) {
  const gain = gainText(u, stats, player);   // read before the perk is applied: it is the gain this perk gives
  freeQueue.push({ id: u.id, icon: u.icon, name: u.name, gain: gain.length ? gain.join(' · ') : u.desc, label });
  freeFresh.add(u.id);
}
function flushFreePerks() { if (!freeEl && freeQueue.length) showNextFree(); }
function hideFreePerk() { clearTimeout(freeTimer); freeTimer = 0; if (freeEl) { freeEl.remove(); freeEl = null; } }
function showNextFree() {
  hideFreePerk();
  const f = freeQueue.shift();
  if (!f) return;
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'free-perk';
  el.innerHTML = '<span class="fp-label"></span><span class="fp-icon"></span><strong></strong><span class="fp-gain"></span>';
  el.querySelector('.fp-label').textContent = f.label;
  el.querySelector('.fp-icon').textContent = f.icon;
  el.querySelector('strong').textContent = f.name;
  el.querySelector('.fp-gain').textContent = f.gain;
  el.addEventListener('click', (e) => { e.stopPropagation(); showNextFree(); });
  $('#freePerks').appendChild(el);
  freeEl = el;
  sound.play('upgrade');
  freeTimer = setTimeout(showNextFree, 3000);
}

/** Title-screen hint is for brand-new players only: gone once a first run has finished (or saves show they have played). */
function hasFinishedRun() {
  return tipSeen('firstrun') || progress.lifetime > 0 || Object.keys(progress.best).length > 0 || !!loadJSON(BEST_KEY).score;
}
function updateFirstHint() { const h = $('#firstHint'); if (h) h.hidden = hasFinishedRun(); }

/**
 * "Your build": one chip per owned upgrade (icon + short name + pips). `offered` = the cards on screen, so chips
 * that pair with one of them glow and show 🔗. Tapping a chip opens a details popover (never picks a card).
 */
function renderBuild(el, offered = []) {
  closeBuildPop();
  el.textContent = '';
  const chips = buildChips(game.owned, offered);
  if (!chips.length) { el.hidden = true; return; }
  el.hidden = false;
  const label = document.createElement('span'); label.className = 'build-label'; label.textContent = 'Your build';
  el.appendChild(label);
  for (const c of chips) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `build-item ${c.kind}${c.linked ? ' linked' : ''}${el.id === 'buildStrip' && freeFresh.has(c.id) ? ' fresh' : ''}`;
    item.dataset.id = c.id;
    item.title = c.name;
    item.setAttribute('aria-label', `${c.name}, tap for details`);
    const ic = document.createElement('span'); ic.className = 'bi-icon'; ic.textContent = c.icon;
    const nm = document.createElement('span'); nm.className = 'bi-name'; nm.textContent = c.short;
    const sub = document.createElement('small');
    sub.textContent = c.kind === 'perk' ? pips(c.lvl, c.max) : c.kind === 'cursed' ? 'cursed' : c.kind === 'combo' ? 'combo' : 'master';
    item.append(ic, nm, sub);
    if (c.linked) { const l = document.createElement('span'); l.className = 'bi-link'; l.textContent = '🔗'; l.setAttribute('aria-hidden', 'true'); item.appendChild(l); }
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      if (game.state === 'upgrade' && !cardsArmed()) return;
      if (pop.item === item) closeBuildPop(); else openBuildPop(item, c);
    });
    el.appendChild(item);
  }
  if (el.id === 'buildStrip') freeFresh.clear();
}

// ---- Build chip details popover ----
const pop = { el: $('#buildPop'), item: null };
function closeBuildPop() {
  if (pop.item) pop.item.classList.remove('open');
  pop.item = null; pop.el.hidden = true;
}
function openBuildPop(item, c) {
  closeBuildPop();
  const u = byId(c.id), p = pop.el;
  p.textContent = '';
  const add = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; n.textContent = text; p.appendChild(n); return n; };
  add('strong', 'bp-title', `${u.icon} ${u.name}`);
  add('span', 'bp-desc', u.desc);
  if (u.kind === 'perk') {
    add('span', 'bp-lvl', `${pips(c.lvl, u.max)} ${c.lvl}/${u.max}`);
    const mw = c.lvl < u.max ? masterworkFor(u.id) : null;
    if (mw) add('span', 'bp-note', `Grants ${mw.icon} ${mw.name} at ${u.max}/${u.max}`);
    for (const cb of UPGRADES.filter((x) => x.kind === 'combo' && x.requires.includes(u.id))) {
      const partner = byId(cb.requires.find((r) => r !== u.id));
      const state = game.owned[cb.id] ? 'owned' : game.owned[partner.id] ? '✓' : 'needed';
      add('span', `bp-combo ${state === 'needed' ? 'need' : 'have'}`, `${cb.icon} ${cb.name}: ${partner.icon} ${partner.short} ${state}`);
    }
  } else if (u.kind === 'combo') {
    add('span', 'bp-note', `Made from ${u.requires.map((r) => `${byId(r).icon} ${byId(r).short}`).join(' + ')}`);
  } else if (u.kind === 'master') {
    add('span', 'bp-note', `${byId(u.requires[0]).icon} ${byId(u.requires[0]).short} mastered`);
  }
  p.hidden = false;
  // Place it just above the chip (below if there is no room), kept inside the stage.
  const sr = contentRect(stage), ir = contentRect(item);
  const pw = p.offsetWidth, ph = p.offsetHeight;
  const left = Math.max(4, Math.min(sr.width - pw - 4, ir.left - sr.left + ir.width / 2 - pw / 2));
  const above = ir.top - sr.top - ph - 6;
  p.style.left = `${left}px`;
  p.style.top = `${above >= 4 ? above : Math.min(sr.height - ph - 4, ir.bottom - sr.top + 6)}px`;
  item.classList.add('open'); pop.item = item;
}
// A tap outside the popover only closes it: the click that follows is swallowed so nothing underneath (a card, Renew, Resume) fires.
let swallowClickUntil = 0;
document.addEventListener('pointerdown', (e) => {
  if (pop.item && !e.target.closest('#buildPop, .build-item')) { closeBuildPop(); swallowClickUntil = performance.now() + 600; }
}, true);
document.addEventListener('click', (e) => {
  if (performance.now() < swallowClickUntil) { swallowClickUntil = 0; e.stopPropagation(); e.preventDefault(); }
}, true);
addEventListener('keydown', (e) => { if (e.code === 'Escape' && pop.item) { e.stopImmediatePropagation(); closeBuildPop(); } }, true);

$('#btnRenew').addEventListener('click', () => {
  if (!(game.renews > 0) || game.state !== 'upgrade' || !cardsArmed()) return;
  game.renews--;
  sound.play('pickup');
  renderCards(rollUpgrades(rng, game.owned, cardCount(), rollOpts()));
  $('#cards button').focus();
});

/** Pause screen: combos you're half-way to ("Annotated Edition: Hardcover ✓ + Footnotes"). */
const REACH_MAX = 3;
function renderReach(el) {
  const rows = combosInReach(game.owned);
  el.textContent = '';
  el.hidden = !rows.length;
  if (!rows.length) return;
  const h = document.createElement('p'); h.className = 'reach-label'; h.textContent = 'Combos in reach'; el.appendChild(h);
  for (const { combo, have, need } of rows.slice(0, REACH_MAX)) {   // closest first; with 12 perks every perk is in a combo, so an unbounded list would push the pause screen off a phone
    const li = document.createElement('div'); li.className = 'reach-row';
    const name = document.createElement('strong'); name.textContent = `${combo.icon} ${combo.name}`;
    const recipe = document.createElement('span');
    recipe.append(...[...have.map((u) => ['have', `${u.icon} ${u.name} ✓`]), ...need.map((u) => ['need', `${u.icon} ${u.name}`])]
      .flatMap(([cls, t], i) => { const s = document.createElement('span'); s.className = cls; s.textContent = t; return i ? [' + ', s] : [s]; }));
    li.append(name, recipe);
    el.appendChild(li);
  }
  if (rows.length > REACH_MAX) { const more = document.createElement('p'); more.className = 'reach-label'; more.textContent = `+${rows.length - REACH_MAX} more`; el.appendChild(more); }
}

/** Library Codex: every combo and Masterwork, found or still a mystery. */
/** Creatures met (Act II): ids `enemy:<type>` in codex.seen (same saved shape, just new ids). */
const CREATURES = [
  { id: 'enemy:eel', icon: '🐍', name: 'Ink Eel', how: 'Swims under the water, then surfaces and spits a fan of pages. Only hittable while it is up.', hint: 'Lives in Act II water' },
  { id: 'enemy:boat', icon: '⛵', name: 'Paper Boat', how: 'Drifts on the water and drops an Overdue Notice on the walkway every few seconds. Fragile.', hint: 'Lives in Act II water' },
];
function renderCodex() {
  const cl = $('#codexCreatures');
  cl.textContent = '';
  for (const c of CREATURES) {
    const has = codex.seen.has(c.id);
    const li = document.createElement('li'); li.className = has ? 'found' : 'locked';
    const ic = document.createElement('span'); ic.className = 'icon'; ic.textContent = has ? c.icon : '?';
    const body = document.createElement('div');
    const name = document.createElement('strong'); name.textContent = has ? c.name : '???';
    const how = document.createElement('small'); how.textContent = has ? c.how : c.hint;
    body.append(name, how); li.append(ic, body); cl.appendChild(li);
  }
  const specials = UPGRADES.filter((u) => u.kind === 'combo' || u.kind === 'master');
  const found = specials.filter((u) => codex.found.has(u.id)).length;
  $('#codexProgress').textContent = `${found} of ${specials.length} discovered`;
  for (const [kind, listId] of [['combo', '#codexCombos'], ['master', '#codexMasters']]) {
    const list = $(listId);
    list.textContent = '';
    for (const u of specials.filter((x) => x.kind === kind)) {
      const has = codex.found.has(u.id);
      const li = document.createElement('li');
      li.className = has ? 'found' : 'locked';
      const ic = document.createElement('span'); ic.className = 'icon'; ic.textContent = has ? u.icon : '?';
      const body = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = has ? u.name : '???';
      const how = document.createElement('small');
      how.textContent = has ? u.desc
        : kind === 'combo' ? `Recipe: ${u.requires.map((r) => `${byId(r).icon} ${byId(r).name}`).join(' + ')}` : `Take ${byId(u.requires[0]).name} to 3/3`;
      body.append(name, how);
      li.append(ic, body);
      list.appendChild(li);
    }
  }
}

function pause() {
  if (game.state !== 'playing') return;
  game.state = 'paused';
  $('#toast').hidden = true;   // v1.27.0: a pick toast ("Masterwork: …") never sits on the Paused heading
  releaseTouches();
  sound.setMuffled(true);
  mouse.down = false;
  renderBuild($('#pauseBuild'));
  renderReach($('#pauseCombos'));
  showScreen('pause');
  $('#pause button').focus();
}
function resume() {
  if (game.state !== 'paused') return;
  game.state = 'playing';
  sound.setMuffled(false);
  showScreen(null);
}

function die() {
  game.state = 'dying';
  game.deathT = 1.8;
  game.timeScale = 0.25;
  sound.play('death');
  sound.setIntensity(0);
  burst(player.x, player.y, 60, ['#2bb3a3', '#f1c27d', '#fff'], 260, 1.2);
  addLight(player.x, player.y, 300, 1.2, null, true);
  shake(1);
}

// ======================================================================
// Spawning
// ======================================================================
/** Story only: every enemy (boss and elites too, so they keep their size above normals) is drawn 20% bigger; the hitbox grows 10% (20% made the bot stall on elites in the elite room: see ROADMAP). */
const STORY_ENEMY_SCALE = 1.2, STORY_HIT_SCALE = 1.1;
const DEF = {
  bunny: { r: 11, hp: 2, speed: 88, score: 50 },
  notice: { r: 10, hp: 1, speed: 150, score: 70 },
  patron: { r: 14, hp: 5, speed: 70, score: 150 },
  worm: { r: 9, hp: 2, speed: 105, score: 40 },
  golem: { r: 22, hp: 14, speed: 42, score: 300 },
  coin: { r: 7, hp: 1, speed: 140, score: 20 },
  eel: { r: 13, hp: 5, speed: 100, score: 160 },   // Act II: swims under water, surfaces to spit (src/water-enemies.js)
  boat: { r: 12, hp: 1, speed: 36, score: 90 },    // Act II: drifts on water, drops Overdue Notices on the walkways (hp is set in materialise)
  boss: { r: 40, hp: 1, speed: 60, score: 2000 },
};

/** Enemy HP multiplier for the current wave/room (story wings multiply on top of the room curve). */
const hpScaleNow = () => (game.diff ? game.diff.hpMult : 1 + Math.max(0, game.wave - 1) * 0.08);
function makeEnemy(type, x, y, extra = {}) {
  const d = DEF[type];
  const hpScale = hpScaleNow();
  // Story: even 1-HP enemies toughen up in later wings (only the wing part of the curve).
  const oneHp = game.diff ? Math.max(1, Math.floor(1 + 0.22 * paceTier(game.wingN))) : 1;
  const hp = Math.max(1, Math.round(d.hp > 1 ? d.hp * hpScale : oneHp));
  const speedScale = game.diff ? game.diff.speedMult : 1 + Math.min(0.35, game.wave * 0.015);
  const e = { type, x, y, vx: 0, vy: 0, r: d.r, hp, maxHp: hp, speed: d.speed * speedScale * stats.enemySpeedMult,
    score: d.score, t: Math.random() * 10, stun: 0, flash: 0, dead: false, leader: null, atkT: 1.5 + Math.random() * 1.5, orbitHit: 0, vs: 1, trans: 0, ...extra };
  // Story rooms are ~20% bigger than 1.13 (everything draws smaller on a phone): enemies are drawn 20% bigger, hitbox with them. Endless unchanged.
  if (game.diff) { e.vs = STORY_ENEMY_SCALE; e.r = Math.round(e.r * STORY_HIT_SCALE * 10) / 10; }
  // Elites: bigger, ~2.2x HP, worth double, and they fire aimed pages (story mode).
  if (e.elite) {
    e.hp = e.maxHp = Math.max(2, Math.round(e.hp * 2.2 * (game.diff?.eliteHpMult || 1)));
    e.r = Math.round(e.r * 1.25); e.score *= 2;
    e.shootT = 1.2 + Math.random() * (game.diff ? game.diff.eliteShootEvery : 3);
  }
  enemies.push(e);
  return e;
}

function spawnPoint() {
  const cells = edgeCells(walkGrid());
  for (let i = 0; i < 20; i++) {
    const [cx, cy] = cells[(Math.random() * cells.length) | 0];
    const x = cx * CELL + CELL / 2, y = cy * CELL + CELL / 2;
    if (Math.hypot(x - player.x, y - player.y) > 260) return { x, y };
  }
  return { x: 15, y: 15 };
}

let bondSeq = 0, bondPt = null;   // Bound Together: the pair being spawned (first one's spawn point, and the pair's id)
/** A free spot 55-90 px from `from` for a Bound Together partner (never inside a shelf; falls back to the same spot). */
function pairPoint(from) {
  for (let i = 0; i < 12; i++) {
    const a = Math.random() * TAU, d = 55 + Math.random() * 35, x = from.x + Math.cos(a) * d, y = from.y + Math.sin(a) * d;
    if (x > 14 && y > 14 && x < W - 14 && y < H - 14 && !isSolidPx(arena.solid, x, y)) return { x, y };
  }
  return { x: from.x, y: from.y };
}

function updateSpawning(dt) {
  game.waveT += dt;
  while (spawnQueue.length && spawnQueue[0].t <= game.waveT) {
    const s = spawnQueue.shift();
    // Water enemies spawn on water; in a room without water they swap for a dry enemy of about the same cost.
    const type = isWaterType(s.type) && !hasWater(arena) ? DRY_SWAP[s.type] : s.type;
    if (s.pair === 1) { bondSeq++; bondPt = null; }
    let p = s.pair === 2 && bondPt ? pairPoint(bondPt) : null;
    if (!p) p = type === 'boss' ? (arena.shape === 'harbour' ? { x: W / 2, y: laneYs(H, CELL)[0] + 40 } : { x: W / 2, y: 130 }) : isWaterType(type) ? (waterSpawn(arena.water, COLS, ROWS, CELL, player.x, player.y, Math.random, 260, 1, arena.shape === 'hull' ? (x, y) => !thiefBlocked(x, y, W, H) : null) || waterSpawn(arena.water, COLS, ROWS, CELL, player.x, player.y) || spawnPoint()) : spawnPoint();
    if (s.pair === 1) bondPt = p;
    telegraphs.push({ type, x: p.x, y: p.y, t: 0, dur: type === 'boss' ? 1.6 : 0.85, elite: !!s.elite, edition: isEligible(type) ? s.edition : undefined, bond: s.pair ? bondSeq : 0 });
    sound.play('spawn');
  }
  for (let i = telegraphs.length - 1; i >= 0; i--) {
    const tg = telegraphs[i];
    tg.t += dt;
    if (tg.t >= tg.dur) {
      telegraphs.splice(i, 1);
      materialise(tg.type, tg.x, tg.y, tg.elite, tg.boat, tg.edition, tg.bond);
    }
  }
}

function materialise(type, x, y, elite = false, fromBoat = false, edition, bond = 0) {
  if (type !== 'boss' && !isWaterType(type)) { x += (Math.random() - 0.5) * 8; y += (Math.random() - 0.5) * 8; }
  burst(x, y, 14, elite ? ['#ffd54a', '#fff'] : ['#b48cff', '#fff'], 120, 0.5);
  let carrier = null;   // the enemy that carries the Edition (a worm's head)
  if (type === 'worm') {
    const headHp = game.diff ? 4 * (1 + curveRoom(game.wave, game.wingN) * 0.08) * (1 + 0.22 * paceTier(game.wingN)) : 4 * (1 + game.wave * 0.08);
    let prev = makeEnemy('worm', x, y, { hp: Math.round(headHp), head: true, ...(edition ? { edition } : {}), ...(bond ? { bond } : {}) });
    prev.maxHp = prev.hp; carrier = prev;
    for (let i = 0; i < 6; i++) prev = makeEnemy('worm', x, y, { leader: prev });
  } else if (type === 'boss') {
    const hp = game.diff ? game.diff.bossHp : 110 + game.wave * 22;
    const name = pickAuthor(), hue = hashString(name) % 360;
    const e = makeEnemy('boss', x, y, { hp, maxHp: hp, name, atkT: 2, spiral: 0, summonT: 6, mode: 'idle', modeT: 0, tier: game.diff ? game.diff.bossTier : 0,
      cover: `hsl(${hue} 45% 30%)`, spineCol: `hsl(${hue} 50% 16%)`, iris: `hsl(${(hue + 180) % 360} 75% 60%)`,
      glow: `hsla(${hue}, 80%, 60%, 1)`, bar: `hsl(${hue} 65% 55%)` });
    if (arena.shape === 'harbour') {   // v1.17.0: wing 15's boss is the Harbourmaster, not an author
      e.harbour = true; e.name = 'The Harbourmaster'; e.hp = e.maxHp = Math.max(1, Math.round(e.maxHp * HM.hpMult)); e.r = Math.round(e.r * HM.scale); e.h = newHarbour(W, H, CELL); e.x = e.h.x; e.y = e.h.y; e.cr = 0;
      e.bar = '#e0344a'; e.glow = 'hsla(350, 80%, 60%, 1)';
    }
    game.boss = e;
    banner(e.harbour ? `THE HARBOURMASTER` : `ROGUE AUTHOR`, e.harbour ? 'Flagship of the Lantern Harbour' : e.name, undefined, true);
    if (isStory()) floatText(x, y + 60, `${e.name}: ${wingDef().taunt}`, '#ffe9a8', 13, 2.5);
    sound.play('boss'); sound.setIntensity(2);
    shake(0.7);
  } else if (isWaterType(type)) {
    const e = makeEnemy(type, x, y, { ...(elite ? { elite: true } : {}), ...(type === 'boat' ? { hp: BOAT.hp, maxHp: BOAT.hp } : {}) });
    e.hd = Math.random() * TAU; e.hdT = 0; e.wx = e.x; e.wy = e.y;
    if (type === 'eel') eelInit(e); else boatInit(e);
    if (!codex.seen.has(`enemy:${type}`)) { codex.seen.add(`enemy:${type}`); saveCodex(); }
  } else carrier = makeEnemy(type, x, y, { ...(elite ? { elite: true } : {}), ...(fromBoat ? { boat: true } : {}), ...(edition ? { edition } : {}), ...(bond ? { bond } : {}) });
  if (edition && carrier) { editionInit(carrier); editionTip(edition); }
}

/** v1.22.0: per-Edition state for a freshly spawned Edition enemy: Hardback gets its pips; the 2nd of a Bound Together pair links up with the 1st. */
function editionInit(e) {
  if (e.edition === 'hardback') hardbackInit(e, hardbackPips(game.wingN));
  else if (e.edition === 'bound' && e.bond) {
    for (const o of enemies) if (o !== e && !o.dead && o.bond === e.bond && !o.mate && o.edition === 'bound') { bind(o, e); break; }   // the first of the pair leads
  }
}

/** v1.21.0: the first time a player meets each Edition, a one-line tip (once per player, same store as the other tips). */
function editionTip(id) {
  const tip = EDITIONS[id]?.tip, flag = `edition-${id}`;
  if (!tip || tipSeen(flag) || game.state !== 'playing') return;
  markTip(flag);
  const room = game.wave;
  setTimeout(() => { if (game.state === 'playing' && game.wave === room) toast(`🏷️ ${tip}`, 3400, true); }, 600);
}

// ======================================================================
// Effects helpers
// ======================================================================
function shake(a) { if (settings.motion) game.trauma = Math.min(1, game.trauma + a); }
fxBind({ shake });
// Effect budget: big moments (boss, Masterworks, deaths) always show; routine flashes are capped
// so a screen full of perks doesn't drown the player in bloom.
function addLight(x, y, r, life, color = null, big = false) {
  if (!big && flashes.length >= 10) return;
  flashes.push({ x, y, r, life, max: life, color });
}
function floatText(x, y, text, color = '#fff', size = 14, life = 0.8) {
  texts.push({ x: clamp(x, 70, W - 70), y: Math.max(y, (game.boss && PORTRAIT ? 120 : 78) * uiK), text, color, size: size * uiK, life, max: life, vy: -40 });
}
function particle(p) { if (particles.length < 220) particles.push(p); }   // v1.15.0: 320 -> 220 (canvas raster is the late-game cost)
function burst(x, y, n, colors, speed = 160, life = 0.6, shape = 'sq') {
  if (particles.length > 110) n = Math.ceil(n * (particles.length > 170 ? 0.25 : 0.5));
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7);
    particle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.5 + Math.random() * 0.5), max: life,
      size: 2 + Math.random() * 3, color: colors[(Math.random() * colors.length) | 0], drag: 3, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, shape });
  }
}
// v1.24.0 hit feedback: one fixed pool of 40 slots (a ring 6 -> 22 px over 120 ms, or a page scrap). No allocation per hit; a full pool just skips the effect.
function hitFxSlot() { for (let i = 0; i < HITFX.length; i++) if (!HITFX[i].on) return HITFX[i]; return null; }
function hitFx(x, y) {
  let q = hitFxSlot();
  if (q) { q.on = true; q.ring = true; q.x = x; q.y = y; q.vx = q.vy = 0; q.life = q.max = 0.12; q.rot = q.vr = 0; }
  for (let i = 0; i < 3; i++) {
    q = hitFxSlot(); if (!q) return;
    const a = Math.random() * TAU, sp = 70 + Math.random() * 90;
    q.on = true; q.ring = false; q.x = x; q.y = y; q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; q.life = q.max = 0.4; q.rot = Math.random() * TAU; q.vr = (Math.random() - 0.5) * 12;
  }
}
function updateHitFx(dt) {
  const d = Math.exp(-3 * dt);
  for (let i = 0; i < HITFX.length; i++) {
    const q = HITFX[i]; if (!q.on) continue;
    if ((q.life -= dt) <= 0) { q.on = false; continue; }
    if (!q.ring) { q.vx *= d; q.vy *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt; }
  }
}
function pages(x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, s = 60 + Math.random() * 140;
    particle({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.9, max: 0.9, size: 5, color: '#f3ead2', drag: 2.5, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 10, shape: 'page' });
  }
}

// ======================================================================
// Update
// ======================================================================
function step(dt) {
  game.time += dt;
  if (game.freeze > 0) { game.freeze -= dt; return; }
  burstBudget.reset();
  if (game.state !== 'dying') game.timeScale = Math.min(1, game.timeScale + dt * 2);
  const sdt = dt * game.timeScale;
  if (game.state === 'playing' || game.state === 'waveclear') game.playTime += dt;
  game.trauma = Math.max(0, game.trauma - dt * 1.5);
  game.flash = Math.max(0, game.flash - dt * 2.5);
  game.bannerT = Math.max(0, game.bannerT - dt);
  if (game.phaseTag) game.phaseTag.t -= dt;
  if (game.bannerT <= 0 && bannerQueue.length) { const [t, sb, sc, tp] = bannerQueue.shift(); banner(t, sb, sc, tp); }

  if (game.state === 'playing') { updateSpawning(sdt); updateEvent(sdt); }
  if (game.state !== 'dying') updatePlayer(sdt);
  updateFlow(dt);
  updateEnemies(sdt);
  updateStatusFx(sdt);
  updateBooks(sdt);
  updateOrbiters(sdt);
  updateCats(sdt);
  updateHazards(sdt);
  updateRings(sdt);
  updateStamps(sdt);
  updateTethers(sdt);
  updatePuddles(sdt);
  if (arena.tide && game.state === 'playing') { game.tideT += sdt; game.tidePh = tidePhase(game.tideT).phase; }
  updatePickups(sdt);
  updateParticles(sdt);

  if (game.comboT > 0) { game.comboT -= sdt; if (game.comboT <= 0) game.combo = 0; }
  game.ammoT += sdt;
  if (game.ammoT > 7) { game.ammoT = 0; game.ammo = pickBook(); }

  if (game.state === 'playing') updateGuide(sdt);
  if (game.state === 'playing' && isNoisy()) updateNoise(sdt);
  if (game.state === 'playing' && isSurvive()) { game.surviveT -= sdt; if (game.surviveT <= 0) endSurvive(); }
  else if (game.state === 'playing' && !game.guide && !spawnQueue.length && !telegraphs.length && !enemies.length && !thiefOpen(game.event) && !dropOpen(game.event)) waveCleared();
  if (game.state === 'waveclear') { game.clearT -= dt; if (game.clearT <= 0) (game.wingCleared ? showGameOver() : showUpgrades()); }
  if (game.state === 'dying') { game.deathT -= dt; if (game.deathT <= 0) showGameOver(); }
  actions.dash = actions.shhh = false;
}

// ---- Guided first room (v1.13.0): three beats (move, DASH, SHHH), skippable, only on a brand-new player's first story run ----
function playerSaves() {
  const hof = (() => { try { const v = JSON.parse(localStorage.getItem('overdue.halloffame.v1')); return Array.isArray(v) ? v.length : 0; } catch { return 0; } })();
  return { progress, bestScore: loadJSON(BEST_KEY).score || 0, hallCount: hof, seen: tips.seen, codexCount: codex.seen.size + codex.found.size };
}
function startGuideBeat(i) {
  const g = game.guide, b = GUIDE_BEATS[i];
  g.beat = i; g.t = 0; g.used = false; g.waiting = false;
  for (const sp of b.spawns) spawnQueue.push({ type: sp.type, t: game.waveT + sp.dt });
  spawnQueue.sort((a, c) => a.t - c.t);
}
/** Runs every frame in a guided room: starts the next beat when the last was cleared, tunes the beat's enemies, ends the guide. */
function updateGuide(dt) {
  const g = game.guide;
  if (!g || g.done) return;
  g.t += dt;
  if (g.beat >= 0) {
    const b = GUIDE_BEATS[g.beat];
    for (const e of enemies) if (!e.guided) { e.guided = true; e.speed *= b.speed; e.hp = e.maxHp = b.hp; }
    if (g.beat === 1 && player.dashT > 0) g.used = true;
    if (g.beat === 2 && player.shhhT > 0) g.used = true;
  }
  const empty = !spawnQueue.length && !telegraphs.length && !enemies.length;
  if (g.beat < 0) { g.gap -= dt; if (g.gap <= 0) startGuideBeat(0); return; }
  if (!empty) { g.waiting = false; return; }
  if (!g.waiting) { g.waiting = true; g.gap = 1; if (g.beat < GUIDE_BEATS.length - 1) floatText(player.x, player.y - 30, 'Nice!', '#9be7dc', 18, 1); }
  g.gap -= dt;
  if (g.gap > 0) return;
  if (g.beat < GUIDE_BEATS.length - 1) startGuideBeat(g.beat + 1); else endGuide(false);
}
function endGuide(skipped) {
  markTip(GUIDE_FLAG);
  game.guide = null;
  document.body.classList.remove('guiding');
  btnDash.classList.remove('guide-hl'); btnShhh.classList.remove('guide-hl');
  if (skipped) startWave(1);   // Skip: straight into the regular room 1 (the guided one was never "the room")
}

// Balance bot (debug only): when set, the bot's move vector replaces the keyboard/touch stick and the player auto-aims like on touch.
let botInput = null, botDrive = false, debugFreeze = false;
function moveInput() {
  if (botInput) return botInput;
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  if (pad.connected && (pad.mx || pad.my)) { x = pad.mx; y = pad.my; }
  if (touch.moveId !== null) { x = (touch.mx - touch.mx0) / (45 * uiK); y = (touch.my - touch.my0) / (45 * uiK); }
  const l = Math.hypot(x, y);
  return l > 1 ? { x: x / l, y: y / l } : { x, y };
}

let autoTarget = null;   // sticky auto-aim target (v1.15.3)
let aimVariant = 'all';  // balance measuring only (debug hook): 'today' | 'open' | 'sticky' | 'all'
function nearestEnemy(x, y, maxD = Infinity) {
  let best = null, bd = maxD * maxD;
  for (const e of enemies) {
    if (e.under) continue;
    const d = (e.x - x) ** 2 + (e.y - y) ** 2;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

const PLAYER_WALL_R = 9; // player radius vs shelves/walls; enemy hits still use p.r (11)
function updatePlayer(dt) {
  const p = player;
  const mv = moveInput();
  if (mv.x || mv.y) { const l = Math.hypot(mv.x, mv.y); p.lastDx = mv.x / l; p.lastDy = mv.y / l; p.lastMoveT = 0.45; }
  else p.lastMoveT = Math.max(0, (p.lastMoveT || 0) - dt);
  // Aim: gamepad stick > touch aim > auto-aim (touch/gamepad, setting; the bot always) > mouse. See aimSource() in util.js.
  let firing = false;
  const stick = touch.aimId !== null ? aimStick(touch.ax0, touch.ay0, touch.ax, touch.ay, touch.dead) : { deflected: false, angle: 0 };
  if (stick.deflected) touch.aimed = true;
  const src = aimSource({ autoaim: settings.autoaim !== false, bot: !!botInput, touchEnabled: touch.enabled, touchAiming: stick.deflected,
    padConnected: pad.connected, padStick: !!(pad.ax || pad.ay), mouseSeen: mouse.seen });
  if (src === 'pad') { p.aim = Math.atan2(pad.ay, pad.ax); firing = pad.fire; }
  else if (src === 'touch') { p.aim = stick.angle; firing = true; }
  else if (src === 'auto') {
    const vis = (e) => lineOfSight(arena.solid, COLS, ROWS, CELL, p.x, p.y, e.x, e.y);
    const rng = waterHunt ? Infinity : PORTRAIT ? 600 : 460;   // the last eels / boats can be anywhere: no range cap
    const th = game.event?.th;
    const t = th && th.hp > 0 && Math.hypot(th.x - p.x, th.y - p.y) < rng && vis(th) && !enemies.some((e) => !e.under && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < THIEF_YIELD ** 2) ? th : aimVariant === 'today' ? nearestEnemy(p.x, p.y, rng) : chooseTarget(p, enemies, rng, vis, aimVariant === 'open' ? null : autoTarget);
    autoTarget = t;
    if (t) {
      const L = aimVariant === 'all' ? leadPoint(t, p, stats.projSpeed) : t;
      p.aim = Math.atan2(L.y - p.y, L.x - p.x); firing = true;
      if (DEBUG) { p.autoAim = { n: (p.autoAim?.n || 0) + 1, ok: (p.autoAim?.ok ?? true) && (vis(t) || !enemies.some(vis)) }; } // QA only
    } else autoTarget = null;
  } else if (src === 'mouse') {
    p.aim = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    firing = mouse.down;
  }
  if (pad.fire) firing = true;
  // auto-fire with auto-aim off keeps throwing in the last stick direction, but only once the stick has been deflected this run
  if (settings.autofire && enemies.length && (src !== 'none' || !touch.enabled || touch.aimed)) firing = true;
  if (game.state !== 'playing') firing = false;

  p.inv = Math.max(0, p.inv - dt);
  // Dash charges recharge one at a time (Caffeine Overdose gives 2).
  if (p.dashStock < stats.dashCharges) {
    p.dashCd -= dt;
    if (p.dashCd <= 0) { p.dashStock++; p.dashCd = p.dashStock < stats.dashCharges ? stats.dashCd : 0; abilityReady('dash'); }
  } else p.dashCd = 0;
  const shhhWasCooling = p.shhhT > 0;
  p.shhhT = Math.max(0, p.shhhT - dt);
  if (shhhWasCooling && p.shhhT <= 0) abilityReady('shhh');
  p.rapidT = Math.max(0, p.rapidT - dt);

  if (actions.dash && p.dashStock > 0 && game.state !== 'dying') {
    const l = Math.hypot(mv.x, mv.y);
    if (l) { p.dx = mv.x / l; p.dy = mv.y / l; }
    else if (p.lastMoveT > 0) { p.dx = p.lastDx; p.dy = p.lastDy; } // thumb just lifted to tap DASH
    else if (touch.enabled || pad.connected) {
      // Standing still on touch/gamepad: dash AWAY from the closest threat, never into it.
      const t = nearestEnemy(p.x, p.y);
      const a = t ? Math.atan2(p.y - t.y, p.x - t.x) : p.aim + Math.PI;
      p.dx = Math.cos(a); p.dy = Math.sin(a);
    } else { p.dx = Math.cos(p.aim); p.dy = Math.sin(p.aim); } // mouse: dash where you aim
    p.dashT = 0.17; p.dashHits = new Set();
    p.dashStock--; if (p.dashCd <= 0) p.dashCd = stats.dashCd;
    sound.play('dash');
    burst(p.x, p.y, 8, ['#9be7dc', '#fff'], 90, 0.3);
    courierEvent(courier, 'dash', { x: p.x, y: p.y }, settings.motion);
  }
  if (actions.shhh && game.state === 'playing') doShhh();

  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dx * stats.speed * 3.3; p.vy = p.dy * stats.speed * 3.3;
    if (settings.motion && (!p.trail.length || p.trail[p.trail.length - 1].life <= 0.15)) p.trail.push({ x: p.x, y: p.y, a: p.aim, life: 0.2 });   // v1.31.0: 4 fading copies over the dash (was 3), off with reduced motion
  } else {
    const k = 1 - Math.exp(-dt * 14), sp = stats.speed * (puddles.length ? puddleSlow(puddles, p.x, p.y, p.r) : 1) * tideSlow(arena.tide, game.tidePh, COLS, ROWS, CELL, p.x, p.y);   // Damp puddles slow walking by 30%, flooded stone by 40% (a dash is not slowed; the two don't stack: the slower wins)
    p.vx = lerp(p.vx, mv.x * sp, k);
    p.vy = lerp(p.vy, mv.y * sp, k);
  }
  const px = p.x, py = p.y;
  p.x += p.vx * dt; p.y += p.vy * dt;
  // Against shelves and walls the player is a little slimmer than against enemies (9 vs 11 px),
  // and slides around a shelf corner they only clip by a few px instead of snagging on it.
  if (p.dashT <= 0) for (const rect of wallRects()) cornerAssist(p, { x: px, y: py }, PLAYER_WALL_R, rect, 8, 3);
  collideWorld(p, PLAYER_WALL_R);
  stepCourier(courier, dt, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, aim: p.aim, moving: mv.x !== 0 || mv.y !== 0 }, settings.motion);
  for (let i = p.trail.length - 1; i >= 0; i--) if ((p.trail[i].life -= dt) <= 0) p.trail.splice(i, 1);

  p.fireT -= dt;
  if (stats.lastChapter && game.state === 'playing') { rl.lcT = (rl.lcT || 0) + dt; if (p.hp <= 1) rl.lcLow = (rl.lcLow || 0) + dt; }
  p.nookOn = stats.nook > 0 && nextToShelf(p);
  const rate = stats.fireRate * (stats.cliffhanger && p.hp <= 1 ? 1.5 : 1) * (p.rapidT > 0 ? 2 : 1) * (p.nookOn ? 1 + stats.nook : 1);
  if (firing && p.fireT <= 0) { p.fireT = 1 / rate; fire(); }
}

// Act II water: walkers treat deep water like a wall (arena.walk / wrects = shelves + water); books, pages and line of sight only see shelves (arena.solid / rects).
const walkGrid = () => arena.walk || arena.solid;
const wallRects = () => arena.wrects || arena.rects;
function collideWorld(o, r) {
  let hit = null;
  for (const rect of wallRects()) {
    const n = pushCircleOutOfRect(o, r, rect);
    if (n) hit = n;
  }
  if (o.x < r) { o.x = r; hit = { nx: 1, ny: 0 }; }
  if (o.x > W - r) { o.x = W - r; hit = { nx: -1, ny: 0 }; }
  if (o.y < r) { o.y = r; hit = { nx: 0, ny: 1 }; }
  if (o.y > H - r) { o.y = H - r; hit = { nx: 0, ny: -1 }; }
  return hit;
}
const MAX_BOOKS = 110;
function spawnBook(x, y, a, extra = {}) {
  // Cap books in flight: bonus books (saga fans, splits, volleys) are skipped first; your own throws
  // replace the oldest book instead, so firing never feels like it stopped working.
  if (books.length >= MAX_BOOKS) {
    if (extra.child || extra.bonus) return;
    books.shift(); rl.evict++;
  }
  rl.thrown++;
  const book = game.ammo || pickBook();
  books.push({ x, y, vx: Math.cos(a) * stats.projSpeed, vy: Math.sin(a) * stats.projSpeed,
    r: 6, life: stats.bookLife, age: 0, hitAny: false, rot: a, dmgMult: 1, share: 1, fall: 1, scale: 1, spin: (Math.random() < 0.5 ? -1 : 1) * 14, bounces: stats.bounces, pierce: stats.pierce,
    wraps: stats.wraps, child: false, hit: new Set(), color: PLAYER.book, title: book.title,
    look: extra.color || extra.child ? null : currentLook, ...extra });
}

let currentLook = bookLook({});
const MARGIN_SIDE = [Math.PI / 8 * 0.7];   // Trilogy level 2 angle: ±15.75°
function marginBook(p, a) { spawnBook(p.x + Math.cos(a) * 14, p.y + Math.sin(a) * 14, a, { bonus: true, nohome: true, margin: true, pierce: stats.pierce + 1 }); }
const BOOK_GAP = 6; // px between side-by-side Trilogy books (about half a book's width)
function fire() {
  const p = player, n = stats.projectiles;
  currentLook = bookLook(game.owned); // perks change how books look (cheap: a few flags per throw)
  p.throws++;
  courierEvent(courier, 'throw', {}, settings.motion);
  if (DEBUG) p.lastThrow = { aim: p.aim }; // QA only
  // Trilogy (v1.16.3): the books of one throw fly side by side, parallel to the aim, in a centred row
  // (perpendicular offset), not fanned out. A book whose offset spot is inside a shelf starts on the centre line.
  const px = -Math.sin(p.aim), py = Math.cos(p.aim);
  for (let i = 0; i < n; i++) {
    const a = p.aim + (Math.random() - 0.5) * 0.04, side = (i - (n - 1) / 2) * BOOK_GAP;
    let x = p.x + Math.cos(a) * 14 + px * side, y = p.y + Math.sin(a) * 14 + py * side;
    if (side && isSolidPx(arena.solid, x, y)) { x = p.x + Math.cos(a) * 14; y = p.y + Math.sin(a) * 14; }
    spawnBook(x, y, a, i > 0 ? { share: trilogyShare(i) } : undefined);   // v1.23.0: Trilogy's extra books hit for TRILOGY_SHARE
  }
  // Trilogy level 2 (was Margin Notes): two books off at an angle. They never home and are skipped first at the book cap.
  if (stats.marginLvl) for (const off of MARGIN_SIDE) { marginBook(p, p.aim + off); marginBook(p, p.aim - off); }
  // Complete Saga: a fan of 7 every Nth throw
  if (stats.sagaEvery && p.throws % stats.sagaEvery === 0) {
    for (let i = 0; i < 7; i++) spawnBook(p.x, p.y, p.aim + (i - 3) * 0.16, { color: PLAYER.saga, bonus: true });
  }
  sound.play('throw');
}

/** Feedback the moment an ability is usable again. */
function abilityReady(kind) {
  const btn = kind === 'dash' ? btnDash : btnShhh;
  btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop');
  if (kind === 'shhh' && game.state === 'playing') {
    sound.play('ready');
    buzz(15);
    rings.push({ x: player.x, y: player.y, r: player.r + 4, max: player.r + 30, speed: 90, friendly: true, life: 1, color: '180,140,255' });
  }
}

/** Spine Breaker / Annotated Edition / Collapsing Stacks: damage everything in a radius. */
function inkBurst(x, y, radius, dmg, color = '#e8d9b0', src = 'burst') {
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d < radius + e.r) damageEnemy(e, dmg, ((e.x - x) / (d || 1)) * 120, ((e.y - y) / (d || 1)) * 120, false, src);
  }
  // Visual budget (v1.15.0): a crowd of shelf bursts (Margin Notes, Crossfire, Demolition) keeps its damage but stops adding rings,
  // pages and lights once 12 rings are already on screen. Each ring is a big canvas draw, a light and a stroke.
  burst(x, y, 7, [color, '#3a2a1a'], 140, 0.35);
  if (rings.length < 12) {
    pages(x, y, 3);
    rings.push({ x, y, r: 4, max: radius, speed: radius * 6, friendly: true, life: 1, faint: true, color: '255,184,107' });
    addLight(x, y, radius * 1.2, 0.18, color);
  }
  sound.play('hit', 0.7);
}

// ======================================================================
// Status effects (v1.15.0 part A: ink, chill, static, pops). The maths lives in src/status.js.
// Chain rule: damage with source ink / zap / pop never starts more ink, zaps or pops (the source travels with the damage).
// ======================================================================
const burstBudget = makeBurstBudget();   // at most 6 pops / splashes per frame; extras are dropped
let sm = makeMetrics();                  // per-second counters (balance bot reads them)
let popGen = 0;                          // while a pop's damage runs: 1 + that pop's generation
let popBudget = 0, popChain = 0;         // one pop chain (a pop + its Grand Finale round) hurts at most POP_CHAIN_HITS enemies
const hitsPerSec = () => stats.fireRate * stats.projectiles;

function zapArc(from, targets) {
  const pts = [from.x, from.y];
  for (const t of targets) {   // jagged: one random kink per segment, built once
    const x0 = pts[pts.length - 2], y0 = pts[pts.length - 1], mx = (x0 + t.x) / 2, my = (y0 + t.y) / 2, k = (Math.random() - 0.5) * 18;
    const d = Math.hypot(t.x - x0, t.y - y0) || 1;
    pts.push(mx - ((t.y - y0) / d) * k, my + ((t.x - x0) / d) * k, t.x, t.y);
  }
  if (zaps.length >= ZAP_POOL) zaps.shift();
  zaps.push({ pts, life: ZAP_LIFE });
}

/** A thrown book (or orbit book) hit `e`: maybe ink, chill, Deep Freeze and a zap. Status damage never calls this. */
function onBookHit(e, base, src) {
  if (!canProc(src)) return;
  if (!e.dead) {
    if (stats.ink) applyInk(e, base, stats.ink, stats.inkDur, 0);
    if (stats.chill) {
      applyChill(e, stats.chill);
    }
  }
  if (stats.staticChance && (Math.random() < procChance(stats.staticChance, hitsPerSec()) || (src === 'orbit' && stats.feedback))) doZap(e, base);   // Feedback: orbiting books always zap
}

function doZap(from, base) {
  const targets = zapChain(from, enemies, 1 + stats.staticJumps, ZAP_REACH, stats.conductive ? (t) => t.inkT > 0 : null);
  if (!targets.length) return;
  zapArc(from, targets);
  for (const t of targets) {
    t.staticT = 0.25;
    damageEnemy(t, base * stats.staticDmg, 0, 0, false, 'zap');
    if (t.dead) continue;
    if (stats.conductive && stats.ink) applyInk(t, base, stats.ink * SPLASH_STRENGTH, stats.inkDur, 1);   // Conductive Ink: zaps spread (weaker) ink
  }
  sound.play('ping', 0.35);
}

/** Pop-up Book: a defeated enemy pops. gen 0 = a normal pop, 1 = a Grand Finale pop (pops no further). */
function popAt(x, y, gen) {
  if (!burstBudget.take()) return;
  sm.bursts++; sm.burstsThisSec++;
  const r = stats.popRadius, dmg = stats.damage * stats.popMult, prev = popGen;
  if (gen === 0) { popBudget = POP_CHAIN_HITS; popChain = 0; }
  popGen = gen + 1;
  const n = enemies.length;   // coins a golem drops mid-pop are not hit by the same pop
  for (let i = 0; i < n; i++) {
    const e = enemies[i];
    if (e.dead) continue;
    const d = Math.hypot(e.x - x, e.y - y);
    if (d >= r + e.r) continue;
    if (popBudget <= 0) break;
    popBudget--;
    damageEnemy(e, dmg, ((e.x - x) / (d || 1)) * 90, ((e.y - y) / (d || 1)) * 90, false, 'pop');
    if (e.dead) popChain++;
    if (stats.inkBombs && stats.ink && !e.dead) applyInk(e, dmg, stats.ink, stats.inkDur, 1);   // Ink Bombs: pops spread ink
  }
  popGen = prev;
  if (gen === 0 && popChain > sm.maxPopChain) sm.maxPopChain = popChain;   // metric: most kills from one pop chain
  burst(x, y, 6, [PLAYER.pop, '#ffffff'], 120, 0.35);
  rings.push({ x, y, r: 4, max: r, speed: r * 7, friendly: true, life: 1, faint: true, color: '155,231,220' });
  addLight(x, y, r * 1.1, 0.14, PLAYER.pop);
  if (game.time - (game.lastPopSound || -1) > 0.06) { game.lastPopSound = game.time; sound.play('ping', 0.5); }
}

/** Indelible: an inked enemy that dies splashes half-strength ink on everything nearby (which never splashes again). */
function inkSplash(e) {
  if (!burstBudget.take()) return;
  sm.bursts++; sm.burstsThisSec++;
  const total = e.inkDps * stats.inkDur;
  for (const t of enemies) {
    if (t.dead || t === e) continue;
    if (Math.hypot(t.x - e.x, t.y - e.y) < SPLASH_RADIUS + t.r) applyInk(t, total, SPLASH_STRENGTH, stats.inkDur, 1);
  }
  burst(e.x, e.y, 7, [PLAYER.ink, PLAYER.inkRim], 130, 0.4);
  if (FX) fxInkSplash(e.x, e.y, SPLASH_RADIUS);   // flag on: the ink splash ring in fx.js replaces the faint violet ring
  else rings.push({ x: e.x, y: e.y, r: 4, max: SPLASH_RADIUS, speed: SPLASH_RADIUS * 6, friendly: true, life: 1, faint: true, color: '154,107,255' });
}

/** Per-enemy status tick (called from updateEnemies only for enemies that have a status). */
function tickStatus(e, dt) {
  const due = tickInk(e, dt);
  if (due > 0) damageEnemy(e, due, 0, 0, false, 'ink');
  if (e.chillT > 0) { e.chillT -= dt; if (e.chillT <= 0) e.chillHits = 0; }
  if (e.staticT > 0) e.staticT -= dt;
  if (e.frozenT > 0) e.frozenT -= dt;
}

function updateStatusFx(dt) {
  for (let i = zaps.length - 1; i >= 0; i--) if ((zaps[i].life -= dt) <= 0) zaps.splice(i, 1);
  if (game.state === 'playing') tickMetrics(sm, dt);
}


// ======================================================================
// Enemies and bosses: SHHH, flow field, updateEnemies, the boss and Harbourmaster AI, hazards
// ======================================================================
/** Reading Nook: is a shelf (not the outer wall) within reach of the player? */
function nextToShelf(p) {
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, x = p.x + Math.cos(a) * (p.r + 16), y = p.y + Math.sin(a) * (p.r + 16);
    if (x > 0 && y > 0 && x < W && y < H && isSolidPx(arena.solid, x, y)) return true;
  }
  return false;
}

function doShhh() {
  // Endless and the guided room: a recharge timer. Story: no timer, it needs noise, grows with it, and banks the pot.
  const p = player, noisy = isNoisy();
  if (!shhhReady()) return;
  if (!noisy) p.shhhT = stats.shhhCd;
  const pw = noisy ? shhhPower(game.noise.n, shhhNeed(stats.shhhCd)) : { reach: 1, stun: 1, dmg: 1, riot: false };
  const R = stats.shhhRadius * pw.reach;
  rings.push({ x: p.x, y: p.y, r: 8, max: R, speed: 700, friendly: true, life: 1 });
  for (const e of enemies) {
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < R + e.r) {
      const kb = e.type === 'boss' ? 60 : 420;
      e.vx += (dx / d) * kb; e.vy += (dy / d) * kb;
      e.stun = (e.type === 'boss' ? 0.4 : 1.5) * stats.shhhStun * pw.stun;
      damageEnemy(e, pw.dmg, 0, 0, false, 'shhh');
    }
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    if (Math.hypot(h.x - p.x, h.y - p.y) < R) {
      burst(h.x, h.y, 4, ['#ff6b6b', '#fff'], 80, 0.3); hazards.splice(i, 1);
      if (pw.riot) spawnBook(h.x, h.y, Math.atan2(h.y - p.y, h.x - p.x), { bonus: true });   // Riot: their pages become your books (inside MAX_BOOKS)
    }
  }
  floatText(p.x, p.y - 26, 'SHHH!', '#9be7dc', pw.riot ? 34 : 22, 1);
  sound.play('shhh');
  shake(0.35);
  addLight(p.x, p.y, R * 1.4, 0.5, '#9be7dc');
  if (!noisy) return;
  const coins = bankNoise();   // after the blast, so its own kills are in the pot
  if (coins) floatText(p.x, p.y - (pw.riot ? 68 : 52), `Banked +${coins} 🪙`, '#ffd54a', 18, 1.4);
  game.noise.n = 0; game.noise.shushes++; game.shushReady = false;
}

function updateFlow(dt) {
  flowT -= dt;
  const [cx, cy] = cellOf(player.x, player.y);
  const c = idx(cx, cy);
  if (c !== flowCell || flowT <= 0 || !flow) {
    flow = computeFlowField(walkGrid(), COLS, ROWS, cx, cy, isStory());
    flowCell = c; flowT = 0.5;
  }
}

/** Direction toward the player: straight line if visible, otherwise follow the flow field. */
function seek(e) {
  const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy) || 1;
  // v1.16.1: walkers only "see" the player across ground they can walk (water blocks them, shelves too); before, an enemy across a pond
  // headed straight for the player, bumped into the water and stood at the shore forever (Act II islands rooms never cleared).
  if (lineOfSight(walkGrid(), COLS, ROWS, CELL, e.x, e.y, player.x, player.y)) return { x: dx / d, y: dy / d, d };
  const [cx, cy] = cellOf(e.x, e.y);
  const i = idx(cx, cy);
  const fx = flow.dirX[i], fy = flow.dirY[i];
  if (!fx && !fy) return { x: dx / d, y: dy / d, d };
  // Aim at the centre of the next cell to avoid scraping shelf corners.
  const tx = (cx + fx + 0.5) * CELL - e.x, ty = (cy + fy + 0.5) * CELL - e.y, tl = Math.hypot(tx, ty) || 1;
  return { x: tx / tl, y: ty / tl, d };
}

/** Water enemies wander toward the player (+ jitter); when a step is refused (shore) they turn away. `jit` = how wild the wander is (rad). */
function waterHeading(e, dt, tx, ty, jit) {
  if (e.blk) { e.blk = false; e.hd += (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random()); e.hdT = 0.45; }
  else e.hdT -= dt;
  if (e.hdT <= 0) { e.hd = Math.atan2(ty - e.y, tx - e.x) + (Math.random() - 0.5) * jit; e.hdT = 0.7 + Math.random() * 0.5; }
}
/** Paper Boat: drop an Overdue Notice (telegraphed, 0.85 s) on the walkway cell nearest to the boat. */
function boatDrop(e) {
  if (game.state !== 'playing' || enemies.length > 40) return;
  const live = enemies.filter((n) => n.boat && !n.dead).length + telegraphs.filter((t) => t.boat).length;
  if (live >= BOAT.maxNotices) return;
  const c = nearestWalkway(walkGrid(), COLS, ROWS, CELL, e.x, e.y);
  if (!c) return;
  telegraphs.push({ type: 'notice', x: c.x, y: c.y, t: 0, dur: 0.85, elite: false, boat: true });
  e.dropFlash = 0.35;
  sound.play('spawn');
}

/** Hunt (v1.16.0 fix): when only water enemies are left they come to you. One flow field per pond, aimed at the pond cell nearest the player. */
let waterHunt = false;
const huntSt = { only: 0, t: 0, active: false, sink: false };
const ponds = { arena: null, labels: null, count: 0, fields: [], notWater: null };
function huntDir(e) {
  if (ponds.arena !== arena) { const l = labelPonds(arena.water, COLS, ROWS); ponds.arena = arena; ponds.labels = l.labels; ponds.count = l.count; ponds.fields = []; ponds.notWater = Uint8Array.from(arena.water, (v) => (v ? 0 : 1)); }
  const [ex, ey] = cellOf(e.x, e.y), pond = ponds.labels[ey * COLS + ex];
  if (pond < 0) return null;
  const [pcx, pcy] = cellOf(player.x, player.y);
  let f = ponds.fields[pond];
  if (!f || game.time - f.t > 0.5) {
    // the spot to wait at: the nearest cell of this pond with a clear line to the player (so the surfaced eel can be hit); any nearest cell if none
    const see = (cx, cy) => lineOfSight(arena.solid, COLS, ROWS, CELL, (cx + 0.5) * CELL, (cy + 0.5) * CELL, player.x, player.y);
    const c = nearestInPond(ponds.labels, pond, COLS, ROWS, CELL, player.x, player.y, see) || nearestInPond(ponds.labels, pond, COLS, ROWS, CELL, player.x, player.y);
    f = ponds.fields[pond] = { pc: pcy * COLS + pcx, t: game.time, c, flow: c ? computeFlowField(ponds.notWater, COLS, ROWS, c[0], c[1]) : null };
  }
  if (!f.flow) return null;
  const i = ey * COLS + ex, fx = f.flow.dirX[i], fy = f.flow.dirY[i];
  if (!fx && !fy) return { a: e.hd, stay: true };   // already at the nearest spot: stay put there (surfaces in place), don't wander away
  return { a: Math.atan2(fy, fx) };
}

const ghostStat = { n: 0, g: 0 };   // debug only: share of enemy-ticks spent ghosting (v1.17.0 measurement)
function updateEnemies(dt) {
  const p = player;
  if (game.state === 'playing') stepHunt(huntSt, enemies, spawnQueue.length + telegraphs.filter((t) => !t.boat).length, dt); else { huntSt.only = 0; huntSt.t = 0; huntSt.active = false; huntSt.sink = false; }
  waterHunt = huntSt.active;
  if (huntSt.sink) {   // safety net: stragglers nobody can reach sink ("the water drains"), so a room can never stall
    for (const e of enemies) if (isWaterType(e.type) && !e.dead) { e.dead = true; burst(e.x, e.y, 14, ['#9ad8e0', '#fff'], 100, 0.6); floatText(e.x, e.y - 14, 'Sunk', '#bfeaf0', 13, 1); }
  }
  const loud = isNoisy() ? speedMult(game.noise.n) : 1;   // noise only ever speeds enemies up (bosses keep their own pace)
  for (const e of enemies) {
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);
    e.orbitHit = Math.max(0, e.orbitHit - dt);
    if (e.edition === 'overdue' && game.state === 'playing' && overdueStep(e, dt)) { e.speed *= OVERDUE.speedMult; e.flash = 0.3; burst(e.x, e.y, 8, ['#ffffff', '#ff8fa0'], 110, 0.35); sound.play('spawn'); }   // Overdue: +50% speed after 6 s, once
    if (e.edition === 'hardback' && hardbackStep(e, dt)) burst(e.x, e.y - e.r - 10, 4, ['#ff8fa0'], 60, 0.25);   // a pip grows back
    else if (e.edition === 'damp' && game.state === 'playing' && !e.under && dampStep(e, dt)) puddleAdd(puddles, e.x, e.y + e.r * 0.5);   // Damp: a puddle every 0.4 s
    if (e.inkT > 0 || e.chillT > 0 || e.staticT > 0 || e.frozenT > 0) { tickStatus(e, dt); if (e.dead) continue; }
    if (e.elite || e.type === 'boss') { const bossy = e.type === 'boss'; if (bossy) sm.bossSec += dt; else sm.eliteSec += dt; if (e.frozenT > 0) { if (bossy) sm.bossFrozenSec += dt; else sm.eliteFrozenSec += dt; } }
    // Knockback decays
    const kd = Math.exp(-dt * 6);
    e.vx *= kd; e.vy *= kd;
    let mx = 0, my = 0;
    if (e.stun > 0) { e.stun -= dt; }
    else if (game.state === 'dying') { /* freeze AI */ }
    else switch (e.type) {
      case 'bunny': {
        const s = seek(e); const hop = 0.55 + 0.75 * Math.abs(Math.sin(e.t * 7));
        mx = s.x * e.speed * hop; my = s.y * e.speed * hop; break;
      }
      case 'notice': {
        const s = seek(e); const w = Math.sin(e.t * 6) * 0.9;
        mx = (s.x - s.y * w) * e.speed; my = (s.y + s.x * w) * e.speed; break;
      }
      case 'coin': { const s = seek(e); mx = s.x * e.speed; my = s.y * e.speed; break; }
      case 'golem': { const s = seek(e); mx = s.x * e.speed; my = s.y * e.speed; break; }
      case 'patron': {
        const s = seek(e);
        const dir = s.d < 190 ? -1 : s.d > 260 ? 1 : 0;
        const strafe = Math.sin(e.t * 0.8) > 0 ? 1 : -1;
        mx = (s.x * dir - s.y * strafe * 0.6) * e.speed; my = (s.y * dir + s.x * strafe * 0.6) * e.speed;
        e.atkT -= dt;
        if (e.atkT <= 0) {
          e.atkT = Math.max(1.6, 3 - (game.diff ? curveRoom(game.wave, game.wingN) : game.wave) * 0.06);
          rings.push({ x: e.x, y: e.y, r: e.r, max: 157, speed: 140, width: 12, life: 1 });
          sound.play('ring');
        }
        break;
      }
      case 'worm': {
        if (e.leader && !e.leader.dead) {
          const L = e.leader, dx = e.x - L.x, dy = e.y - L.y, d = Math.hypot(dx, dy) || 1;
          const gap = 15 * (e.vs || 1); if (d > gap) { e.x = L.x + (dx / d) * gap; e.y = L.y + (dy / d) * gap; }
        } else {
          if (e.leader) { e.leader = null; e.head = true; }
          const s = seek(e); const w = Math.sin(e.t * 5) * 0.5;
          mx = (s.x - s.y * w) * e.speed; my = (s.y + s.x * w) * e.speed;
        }
        break;
      }
      case 'eel': {
        const hd = waterHunt && huntDir(e);   // last water enemies: swim to the part of their pond nearest to you, and don't surface from far away
        if (hd && !hd.stay && e.ph === 'under' && Math.hypot(p.x - e.x, p.y - e.y) > HUNT.surfaceRange) e.phT = Math.max(e.phT, 0.2);
        // Under water it swims toward you (staying on water); then rises (ripple + fin: the tell), spits a 3-page fan, dives. It can only be hit while it is up.
        const st = eelStep(e, dt, Math.random, waterHunt);
        if (st.fire && game.state === 'playing') { const a = Math.atan2(p.y - e.y, p.x - e.x); hazPat = 'page:eel'; fan(e.x, e.y, a, EEL.fanPages, EEL.fanSpread, EEL.pageSpeed); }
        const sp = e.ph === 'under' ? e.speed : e.ph === 'dive' ? e.speed * 0.25 : e.speed * 0.15;
        if (hd) { e.hd = hd.a; e.hdT = 0.3; } else waterHeading(e, dt, p.x, p.y, 1.2);
        const hk = hd ? (hd.stay ? 0 : e.ph === 'under' ? 1.4 : 1) : 1;
        mx = Math.cos(e.hd) * sp * hk; my = Math.sin(e.hd) * sp * hk; break;
      }
      case 'boat': {
        // Drifts slowly along the water and drops an Overdue Notice on the nearest walkway about every 4 s (never more than BOAT.maxNotices alive).
        const st = boatStep(e, dt);
        if (st.drop) boatDrop(e);
        const hd = waterHunt && huntDir(e);
        if (hd) { e.hd = hd.a; e.hdT = 0.3; } else waterHeading(e, dt, p.x, p.y, 2.2);
        const bk = hd ? (hd.stay ? 0 : 1.8) : 1;
        mx = Math.cos(e.hd) * e.speed * bk; my = Math.sin(e.hd) * e.speed * bk; break;
      }
      case 'boss': bossAI(e, dt); break;
    }
    e.tryMove = e.stun <= 0 && game.state === 'playing' && e.speed > 0 && Math.hypot(mx, my) > e.speed * 0.3 && Math.hypot(p.x - e.x, p.y - e.y) > p.r + e.r + 40;   // v1.17.0: ghosting only while it is really trying to walk
    if (e.type !== 'boss') { mx *= loud; my *= loud; }
    if (e.chillT > 0) { const f = chillFactor(e); mx *= f; my *= f; }   // Cold Storage (bosses get half the slow)
    if (arena.tide && game.tidePh === 'flood' && e.type !== 'boss' && !isWaterType(e.type)) { const f = tideSlow(arena.tide, game.tidePh, COLS, ROWS, CELL, e.x, e.y); mx *= f; my *= f; }   // v1.30.0: flooded stone slows walkers too
    // Elites return fire: an aimed page (a 3-page fan from wing 7) when they can see you.
    if (e.elite && e.stun <= 0 && !e.under && game.state === 'playing') {
      e.shootT -= dt;
      if (e.shootT <= 0) {
        e.shootT = (game.diff ? game.diff.eliteShootEvery : 3) * (0.8 + Math.random() * 0.4);
        if (lineOfSight(arena.solid, COLS, ROWS, CELL, e.x, e.y, p.x, p.y)) {
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          hazPat = 'page:elite';
          if (game.diff && game.diff.bossTier >= 2) fan(e.x, e.y, a, 3, 0.2, 150); else { shootHazard(e.x, e.y, a, 150); sound.play('shoot'); }
        }
      }
    }
    if (isWaterType(e.type)) {   // water enemies only ever move into water cells
      const r = moveInWater(arena.water, COLS, ROWS, CELL, e.x, e.y, (mx + e.vx) * dt, (my + e.vy) * dt, e.r * 0.6);
      if (arena.shape === 'hull' && thiefBlocked(r.x, r.y, W, H) && !thiefBlocked(e.x, e.y, W, H)) { r.x = e.x; r.y = e.y; r.blocked = true; }   // v1.30.0: in the hull room boats and eels stay out of the HUD zones (room label, hearts, buttons), like the thief
      e.x = r.x; e.y = r.y; if (r.blocked) e.blk = true;
    } else if ((e.type !== 'boss' || e.mode !== 'charge') && !e.harbour) { e.x += (mx + e.vx) * dt; e.y += (my + e.vy) * dt; }
  }
  // Separation (cheap O(n²); n stays < ~100) + world collision
  for (let i = 0; i < enemies.length; i++) {
    const a = enemies[i];
    for (let j = i + 1; j < enemies.length; j++) {
      const b = enemies[j];
      if (a.type === 'worm' && b.type === 'worm') continue;
      if (a.ghostT > 0 || b.ghostT > 0) continue;   // v1.16.2 stuck recovery: a walker that made no progress passes through others for a moment
      const dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, d2 = dx * dx + dy * dy;
      if (d2 < min * min && d2 > 0.01) {
        const d = Math.sqrt(d2), push = (min - d) / 2, nx = dx / d, ny = dy / d;
        const wa = a.type === 'boss' ? 0 : 1, wb = b.type === 'boss' ? 0 : 1;
        a.x -= nx * push * wa * (wb ? 1 : 2); a.y -= ny * push * wa * (wb ? 1 : 2);
        b.x += nx * push * wb * (wa ? 1 : 2); b.y += ny * push * wb * (wa ? 1 : 2);
      }
    }
  }
  for (const e of enemies) {
    if (e.harbour) e.x = clamp(e.x, e.r * 0.5, W - e.r * 0.5);
    else if (e.type === 'boss') { e.x = clamp(e.x, e.r, W - e.r); e.y = clamp(e.y, e.r, H - e.r); }
    else if (isWaterType(e.type)) {   // separation may nudge them: if that left the water, go back to the last good spot
      if (discInWater(arena.water, COLS, ROWS, CELL, e.x, e.y, e.r * 0.6)) { e.wx = e.x; e.wy = e.y; } else { e.x = e.wx; e.y = e.wy; }
    }
    else if (!(e.type === 'worm' && e.leader)) collideWorld(e, isStory() ? wallRadius(e.r, CELL) : e.r);   // v1.16.2: story only, Endless stays as it was
    // observed velocity (smoothed) for auto-aim lead; capped so teleports/boss charges stay sane
    if (e.lx !== undefined && dt > 0) { const k = 0.4; e.pvx = clamp((e.pvx || 0) * (1 - k) + ((e.x - e.lx) / dt) * k, -450, 450); e.pvy = clamp((e.pvy || 0) * (1 - k) + ((e.y - e.ly) / dt) * k, -450, 450); }
    e.lx = e.x; e.ly = e.y;
    if (e.type !== 'boss') { ghostStat.n++; if (e.ghostT > 0) ghostStat.g++; }
    // v1.16.2 stuck recovery (story only; Endless stays as it was): big walkers jam head-on in 2-cell gaps (separation cancels each pair's forward step
    // and nobody moves). A walker that moved < 10 px in a second while it could walk passes through other enemies for the next second.
    if (isStory() && e.type !== 'boss' && e.type !== 'coin' && e.type !== 'notice' && !isWaterType(e.type) && !(e.type === 'worm' && e.leader)) {
      e.ghostT = Math.max(0, (e.ghostT || 0) - dt);
      if (!e.tryMove) { e.sT = 0; e.sx = undefined; }   // shooting, shouting, standing its ground or stunned: not stuck, restart the clock
      else {
        e.sT = (e.sT || 0) + dt;
        if (e.sT >= 1) {
          if (e.sx !== undefined && Math.hypot(e.x - e.sx, e.y - e.sy) < 10) e.ghostT = 1;
          e.sx = e.x; e.sy = e.y; e.sT = 0;
        }
      }
    }
    // Contact damage
    if (game.state === 'playing' || game.state === 'waveclear') {
      const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
      if (d < p.r + (e.cr ?? e.r) - 3 && !(e.trans > 0) && !e.under) hurtPlayer(e.x, e.y, e.type === 'boss' && (e.mode === 'charge' || (e.harbour && e.mode === 'ram')) ? 'boss:charge' : e.type, !!e.elite);
    }
  }
  for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].dead) enemies.splice(i, 1);
}

const HM_RNG = { next: Math.random, chance: (p) => Math.random() < p };
/** v1.17.0: the Harbourmaster. Timers and geometry live in src/harbour.js; this runs its events: pages, boats, anchors. */
function harbourAI(e, dt, phase) {
  const h = e.h;
  const boats = enemies.reduce((n, x) => n + (x.type === 'boat' && !x.dead ? 1 : 0), 0) + telegraphs.reduce((n, t) => n + (t.type === 'boat' ? 1 : 0), 0);
  h.x = e.x; h.y = e.y;
  const ev = harbourStep(h, dt, { phase, W, H, cell: CELL, r: e.r, player, boats, rng: HM_RNG, hold: game.bannerT > 0 });
  e.x = h.x; e.y = h.y; e.mode = h.mode; e.cr = contactRadius(h, e.r);
  for (const v of ev) {
    if (v.type === 'wallTell' || v.type === 'ramWindup') sound.play('spawn');
    else if (v.type === 'wallFire') { hazPat = 'page:wall'; for (const x of wallPages(v.plan, W)) shootHazard(x, v.y, v.dy > 0 ? Math.PI / 2 : -Math.PI / 2, HM.wall.speed); sound.play('shoot'); }
    else if (v.type === 'boats') for (const b of v.list) telegraphs.push({ type: 'boat', x: b.x, y: b.y, t: 0, dur: 0.85, elite: false });
    else if (v.type === 'anchor') sound.play('dash');
    else if (v.type === 'anchorLand') {
      shake(0.3); sound.play('explode'); burst(v.x, v.y, 18, ['#ff6b6b', '#fff'], 180, 0.5);
      if (Math.hypot(player.x - v.x, player.y - v.y) < HM.anchor.r + player.r - 4) hurtPlayer(v.x, v.y, 'boss:anchor');
      hazPat = 'page:anchor'; radial(v.x, v.y, HM.anchor.pages, HM.anchor.speed, Math.random() * TAU);
    }
    else if (v.type === 'ramGo') sound.play('dash');
    else if (v.type === 'ramSide') { hazPat = 'page:broadside'; shootHazard(v.x + v.nx * e.r * 0.6, v.y + v.ny * e.r * 0.6, Math.atan2(v.ny, v.nx), 200); }
    else if (v.type === 'ramEnd' && v.wall) { shake(0.5); sound.play('explode'); }
  }
}

function bossAI(e, dt) {
  const p = player;
  const frac = e.hp / e.maxHp;
  const phase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
  if (phase !== e.phase) {
    if (e.phase) {
      // Phase change: the player keeps full control. The boss transforms for BOSS_TRANS seconds (no attacks, no contact damage, can't be hit);
      // the PHASE label is a small non-blocking tag, not the big screen-centre banner.
      e.trans = BOSS_TRANS; e.mode = 'idle'; e.modeT = 0; e.atkT = Math.max(e.atkT, 0.6);
      if (e.harbour) harbourPhase(e.h, phase);
      game.phaseTag = { text: `PHASE ${phase}`, t: 1.1 };
      shake(0.2); sound.play('boss');
    }
    e.phase = phase;
  }
  if (e.trans > 0) { e.trans = Math.max(0, e.trans - dt); return; }
  if (e.harbour) { harbourAI(e, dt, phase); return; }
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  const aim = Math.atan2(dy, dx);
  e.modeT -= dt;
  if (e.mode === 'windup') {
    e.x += (Math.random() - 0.5) * 3; e.y += (Math.random() - 0.5) * 3;
    if (e.modeT <= 0) { e.mode = 'charge'; e.modeT = 0.75; e.cdx = Math.cos(e.cAim); e.cdy = Math.sin(e.cAim); sound.play('dash'); }
    return;
  }
  if (e.mode === 'charge') {
    e.x += e.cdx * 430 * dt; e.y += e.cdy * 430 * dt;
    particle({ x: e.x, y: e.y, vx: 0, vy: 0, life: 0.4, max: 0.4, size: 14, color: '#6c3cff', drag: 0, rot: 0, vr: 0, shape: 'circ' });
    const hitWall = e.x < e.r || e.x > W - e.r || e.y < e.r || e.y > H - e.r;
    if (hitWall || e.modeT <= 0) {
      e.mode = 'idle'; e.modeT = 0;
      e.x = clamp(e.x, e.r, W - e.r); e.y = clamp(e.y, e.r, H - e.r);
      if (hitWall) { shake(0.6); sound.play('explode'); hazPat = 'page:charge'; radial(e.x, e.y, 14, 170, 0); }
    }
    return;
  }
  // Drift to keep a menacing distance
  const want = d > 220 ? 1 : d < 150 ? -1 : 0;
  e.x += ((dx / d) * want * e.speed + Math.cos(e.t * 0.7) * 30) * dt;
  e.y += ((dy / d) * want * e.speed + Math.sin(e.t * 0.9) * 20) * dt;
  e.atkT -= dt;
  // Story bosses learn a pattern every 3 wings (tier 0..3): wider fans, more spiral arms, elite summons.
  const tier = e.tier || 0;
  if (phase === 1 && e.atkT <= 0) { e.atkT = 1.25; hazPat = 'page:fan'; fan(e.x, e.y, aim, tier >= 1 ? 7 : 5, 0.22, 210); }
  if (phase === 2) {
    e.spiral += dt * 2.3;
    const arms = tier >= 2 ? [0, TAU / 3, (2 * TAU) / 3] : [0, Math.PI];
    if (e.atkT <= 0) { e.atkT = tier >= 2 ? 0.17 : 0.14; hazPat = 'page:spiral'; for (const o of arms) shootHazard(e.x, e.y, e.spiral + o, 165); }
    e.summonT -= dt;
    if (e.summonT <= 0) {
      e.summonT = 7;
      for (let i = 0; i < 3; i++) telegraphs.push({ type: tier >= 3 ? 'notice' : 'bunny', ...spawnPoint(), t: 0, dur: 0.85, elite: tier >= 3 && i === 0 });
    }
  }
  if (phase === 3) {
    if (e.atkT <= 0) {
      if (Math.random() < 0.5) { e.mode = 'windup'; e.modeT = 0.6; e.cAim = aim; e.atkT = tier >= 1 ? 1.9 : 2.2; }
      else { e.atkT = 1.4; hazPat = 'page:radial'; radial(e.x, e.y, tier >= 1 ? 22 : 18, 190, e.t); fan(e.x, e.y, aim, tier >= 2 ? 5 : 3, 0.15, 260); }
    }
  }
}
const MAX_HAZARDS = 260;
function shootHazard(x, y, a, s) {
  if (hazards.length >= MAX_HAZARDS) return;
  s *= game.diff ? game.diff.hazardSpeed : 1; // story: pages fly faster in later rooms and wings
  hazards.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 5, life: 6, rot: a, pat: hazPat, orb: false });
}
function fan(x, y, a, n, spread, s) { for (let i = 0; i < n; i++) shootHazard(x, y, a + (i - (n - 1) / 2) * spread, s); sound.play('shoot'); }
function radial(x, y, n, s, off) { for (let i = 0; i < n; i++) shootHazard(x, y, off + (i / n) * TAU, s); sound.play('shoot'); }

/** Small 'immune' cue (rate-limited) while the boss transforms. */
function bossImmune(e) {
  if (game.time - (e.immuneCue || -1) < 0.3) return;
  e.immuneCue = game.time; floatText(e.x, e.y - e.r - 6, 'IMMUNE', '#cfc4ff', 13, 0.5);
}
/**
 * `indirect` (v1.22.0): this hit comes from a book that has already bounced or pierced. Hardback armour only lets a DIRECT hit break a pip.
 * Returns true when the hit was absorbed by armour (no damage, so a book's on-hit procs don't fire either).
 */
// ======================================================================
// Damage and death: damageEnemy, killEnemy, Edition death effects, hurting the player
// ======================================================================
function damageEnemy(e, dmg, kx, ky, crit, src = 'other', indirect = false) {
  if (e.dead) return false;
  if (e.under) return false;   // a submerged Ink Eel can't be hurt by anything (books, orbit, cat, ink, SHHH)
  if (e.trans > 0) { bossImmune(e); return false; }   // boss is mid-transformation
  if (e.edition === 'hardback') {
    const r = hardbackHit(e, indirect, crit && src !== 'dash');   // (a dash always counts as a crit for its damage number, but it only breaks one pip)
    if (r !== 'pass') {
      e.flash = 0.09;
      if (r === 'glance') burst(e.x, e.y - e.r * 0.4, 3, ['#ffffff', '#ff8fa0'], 80, 0.18);   // a small spark: it bounced off the cover
      else { burst(e.x, e.y - e.r - 10, 6, ['#ff8fa0', '#ffffff'], 110, 0.3); if (!isStatusSource(src)) sound.play('ping', 0.7); }   // a pip breaks off the badge
      return true;
    }
  }
  const quiet = isStatusSource(src);   // ink / zap / pop damage is silent and never chains
  if (e.type === 'boss') dmg *= statusDamageMult(e, false);   // chilled bosses take +50%
  addDealt(rl, src, dmg < e.hp ? dmg : e.hp);   // effective damage: overkill is not counted
  if (e.type === 'boss') { const b = rl.bossDealt || (rl.bossDealt = {}); b[src] = (b[src] || 0) + Math.min(dmg, e.hp); }   // balance bot: boss damage by source
  e.hp -= dmg;
  e.flash = 0.09;
  if (!quiet) hitFx(e.x, e.y);
  const kbScale = e.type === 'boss' ? 0.05 : e.type === 'golem' ? 0.3 : 1;
  e.vx += kx * kbScale; e.vy += ky * kbScale;
  const shown = Number.isInteger(dmg) ? dmg : dmg.toFixed(1);
  // Damage numbers: crits and boss hits always; routine hits only while the screen is calm.
  // Rapid hits on one target merge into a single climbing number instead of a smear.
  const prev = e.dmgText;
  if (prev && prev.life > prev.max - 0.25 && texts.includes(prev)) {
    prev.sum += dmg; prev.crit = prev.crit || crit;
    const tot = Number.isInteger(prev.sum) ? prev.sum : prev.sum.toFixed(1);
    prev.text = `${tot}`; prev.life = prev.max; prev.x = clamp(e.x, 70, W - 70);
    if (crit) { prev.color = '#ffd54a'; prev.size = 18 * uiK; }
  } else if (crit || e.type === 'boss' || texts.length < 8) {
    floatText(e.x + (Math.random() - 0.5) * 10, e.y - e.r, `${shown}`, crit ? '#ffd54a' : src === 'ink' ? PLAYER.inkRim : src === 'zap' ? PLAYER.static : src === 'pop' ? PLAYER.pop : '#e8e0cc', crit ? 18 : 13, crit ? 0.7 : 0.5);
    e.dmgText = texts[texts.length - 1]; e.dmgText.sum = dmg; e.dmgText.crit = crit;
  }
  if (!quiet) sound.play(crit ? 'crit' : 'hit', e.type === 'boss' ? 0.6 : 1);
  // Hit-stop on the boss sells impact, but chained on every hit it slowed late fights to ~0.4x speed.
  // Budget: only crits / big hits, and at most one micro-freeze per 0.3s of game time.
  if (e.type === 'boss' && (crit || dmg >= stats.damage * 3) && game.time - (game.lastBossStop || -1) > 0.3) {
    game.lastBossStop = game.time;
    game.freeze = Math.max(game.freeze, 0.012);
  }
  if (e.hp <= 0) killEnemy(e, src);
  return false;
}

function killEnemy(e, src = 'other') {
  e.dead = true;
  sm.kills++; if (isStatusSource(src)) { sm.statusKillsSec++; if (src === 'ink') sm.inkKills++; }
  if (e.type === 'boss') rl.bossKills.push(Math.round(game.waveT * 10) / 10);   // run log: seconds from room start to boss kill
  if (isNoisy() && src !== 'cleanup') onKill(game.noise, killCost(e), { elite: !!e.elite });
  game.kills++;
  game.combo++;
  game.comboT = 2.5;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  const gained = Math.round(e.score * comboMult() * stats.scoreMult);
  game.score += gained;
  const burstColors = e.type === 'boss' ? ['#6c3cff', '#b48cff', '#fff'] : BURST[e.type];
  burst(e.x, e.y, e.type === 'boss' ? 90 : 16, burstColors, e.type === 'boss' ? 360 : 170, e.type === 'boss' ? 1.4 : 0.6);
  pages(e.x, e.y, e.type === 'boss' ? 40 : 3);
  addLight(e.x, e.y, e.r * 5, 0.35, burstColors[0]);
  sound.play('kill', 1 + Math.min(game.combo, 20) * 0.03);
  if (game.combo > 0 && game.combo % 10 === 0) floatText(player.x, player.y - 34, `${game.combo} COMBO!`, '#ffd54a', 18, 1.1);
  // Pop-up Book / Indelible: only kills NOT caused by ink, zaps or pops start them (one Grand Finale round: popGen 1 -> one more pop)
  if (stats.popRadius && (!isStatusSource(src) || (src === 'pop' && stats.finale && popGen === 1))) popAt(e.x, e.y, src === 'pop' ? 1 : 0);
  if (stats.indelible && e.inkT > 0 && e.inkGen === 0 && !isStatusSource(src)) inkSplash(e);
  if (e.type === 'coin') { game.fines += 1; floatText(e.x, e.y - 12, '+1 🪙', '#ffd54a', 12, 0.7); }
  // From wing 4, elites burst into a ring of pages as they go down: don't stand on them.
  if (e.elite && game.diff && game.diff.deathBurst && game.state === 'playing') { hazPat = 'page:elite-burst'; radial(e.x, e.y, game.diff.deathBurst, 120, Math.random() * TAU); }
  if (e.edition && game.state === 'playing' && src !== 'cleanup') editionDeath(e);   // (debug killAll must not spawn copies / stamps)
  if (e.type === 'golem') {
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; const c = makeEnemy('coin', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14); c.vx = Math.cos(a) * 200; c.vy = Math.sin(a) * 200; }
    shake(0.3);
  }
  if (e.type === 'boss') {
    game.boss = null;
    game.timeScale = 0.2; game.freeze = 0.15;
    shake(1); game.flash = 0.6;
    sound.play('explode'); sound.setIntensity(1);
    hazards.length = 0;
    if (isStory()) banner('AUTHOR DEFEATED', `${e.name} has been… shelved.`);
    else { banner('AUTHOR DEFEATED', `${e.name} has been… shelved. +1 Reroll`); game.renews = (game.renews || 0) + 1; }
    pickups.push({ type: 'heart', x: e.x, y: e.y, t: 0, life: 20 });
  }
  // Drops
  if (e.type !== 'worm' || Math.random() < 0.3) {
    const r = Math.random();
    if (r < 0.035 && player.hp < stats.maxHp) pickups.push({ type: 'heart', x: e.x, y: e.y, t: 0, life: 10 });
    else if (r < 0.06) pickups.push({ type: 'coffee', x: e.x, y: e.y, t: 0, life: 10 });
  }
}

/** v1.21.0 Editions on death: Annotated splits into 2 small copies (which never split), Due Date drops a stamp ring. */
function editionDeath(e) {
  if (splits(e)) {
    for (let i = 0; i < SPLIT.count; i++) {
      const a = (i / SPLIT.count) * TAU + Math.random() * 0.8;
      const c = makeEnemy(e.type, e.x + Math.cos(a) * 6, e.y + Math.sin(a) * 6, { copy: true, ...(e.type === 'worm' ? { head: true } : {}) });
      c.hp = c.maxHp = splitHp(e.maxHp); c.r = Math.round(e.r * SPLIT.size * 10) / 10; c.size = SPLIT.size; c.score = Math.round(e.score * 0.25);
      c.vx = Math.cos(a) * 220; c.vy = Math.sin(a) * 220;
    }
  } else if (e.edition === 'duedate' && stamps.length < MAX_STAMPS) stamps.push({ x: e.x, y: e.y, t: 0, done: false });
  else if (e.edition === 'bound') {   // Bound Together: the partner is freed and speeds up by 40% (one step, white flash)
    const m = unbind(e);
    if (m) { m.speed *= TETHER.speedMult; m.flash = 0.3; burst(m.x, m.y, 8, ['#ffffff', '#ff8fa0'], 110, 0.35); sound.play('spawn'); }
  }
}

/** v1.22.0: tethers (Bound Together) snap when stretched, and cost the player a heart on touch; puddles (Damp) age out. */
function updateTethers(dt) {
  const p = player;
  for (const e of enemies) {
    if (!e.lead || !tethered(e)) continue;
    const m = e.mate;
    if (tetherStep(e, m, dt)) { e.lead = false; e.mate = null; m.mate = null; floatText((e.x + m.x) / 2, (e.y + m.y) / 2 - 10, 'Snap!', '#ff8fa0', 12, 0.7); burst((e.x + m.x) / 2, (e.y + m.y) / 2, 8, ['#ff8fa0', '#fff'], 100, 0.35); continue; }
    if (game.state === 'playing' && !e.under && !m.under && tetherHit(e, m, p.x, p.y, p.r)) hurtPlayer((e.x + m.x) / 2, (e.y + m.y) / 2, 'tether');
  }
}
function updatePuddles(dt) { puddleExpire(puddles, dt); }
function updateStamps(dt) {
  for (let i = stamps.length - 1; i >= 0; i--) {
    const s = stamps[i];
    if (stampStep(s, dt)) {
      burst(s.x, s.y, 14, ['#ff4d5e', '#ffffff'], 160, 0.4); rings.push({ x: s.x, y: s.y, r: STAMP.r, max: STAMP.r + 26, speed: 160, friendly: true, faint: true, life: 1, color: '255,255,255' }); shake(0.15); sound.play('ring');
      if (game.state === 'playing' && inStamp(s, player.x, player.y, -player.r * 0.3)) hurtPlayer(s.x, s.y, 'stamp');
      for (const en of enemies) if (!en.dead && !en.under && en.type !== 'boss' && inStamp(s, en.x, en.y)) damageEnemy(en, stats.damage, 0, 0, false, 'other');
    }
    if (s.done) stamps.splice(i, 1);
  }
}

/** Haptic feedback on phones; silently ignored where unsupported or blocked. */
function buzz(pattern) {
  if (!settings.motion || !touch.enabled) return;
  try { navigator.vibrate && navigator.vibrate(pattern); } catch { /* not allowed */ }
}

function hurtPlayer(sx, sy, src = 'other', elite = false) {
  const p = player;
  if (p.inv > 0 || p.dashT > 0 || game.state !== 'playing') return;
  if (game.guide && p.hp <= 1) {   // guided room: you can't lose here, you just get a breather
    p.inv = 1.6; shake(0.3); sound.play('hurt'); floatText(p.x, p.y - 28, 'Careful!', '#ffd54a', 16, 1);
    const dx = p.x - sx, dy = p.y - sy, d = Math.hypot(dx, dy) || 1; p.vx += (dx / d) * 380; p.vy += (dy / d) * 380;
    return;
  }
  p.hp -= 1; addTaken(rl, src); game.lastHit = src; game.lastHitElite = elite;
  buzz(p.hp <= 0 ? [60, 40, 120] : 35);
  p.inv = stats.iframes;
  game.noHitWave = false;
  if (isNoisy()) { const drop = Math.round(onHit(game.noise)); if (drop) floatText(p.x, p.y - 30, `Dropped ${drop} 🪙`, '#ffd54a', 15, 1); }
  game.combo = 0; game.comboT = 0;
  const dx = p.x - sx, dy = p.y - sy, d = Math.hypot(dx, dy) || 1;
  p.vx += (dx / d) * 380; p.vy += (dy / d) * 380;
  shake(0.6); game.flash = 0.5; game.freeze = 0.06;   // v1.31.0: 60 ms freeze (was 70) + the courier's flinch
  courierEvent(courier, 'hurt', { aim: p.aim }, settings.motion);
  sound.play('hurt');
  burst(p.x, p.y, 18, ['#ff6b6b', '#fff'], 200, 0.5);
  if (p.hp <= 0 && p.revives > 0) {
    // Second Wind (Renovation): back up with 2 hearts, and the room's pages are swept away.
    p.revives--; p.hp = Math.min(2, stats.maxHp); p.inv = 2.2;
    hazards.length = 0; rings.length = 0; stamps.length = 0; puddles.length = 0;
    banner('SECOND WIND', 'Back on your feet');
    burst(p.x, p.y, 40, ['#ffd54a', '#fff'], 260, 0.8); sound.play('upgrade');
    rings.push({ x: p.x, y: p.y, r: 10, max: 200, speed: 600, friendly: true, life: 1 });
    for (const e of enemies) { const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < 200 && e.type !== 'boss') { e.vx += (dx / d) * 500; e.vy += (dy / d) * 500; e.stun = 1.2; } }
    return;
  }
  if (p.hp <= 0) die();
}


/** Last Chapter: +X% damage per missing heart, counting at most 3. Read live, so it follows every hit and heal. */
// ======================================================================
// Books in flight, orbiters, cats, hazards, rings, pickups, particles
// ======================================================================
/** Crit chance now: Dramatic Irony adds +10% for every heart you are missing. */
function critChance() { return stats.critChance + (stats.irony ? 0.1 * Math.max(0, stats.maxHp - player.hp) : 0); }
function lastChapterMult() {
  if (!stats.lastChapter) return 1;
  const m = 1 + stats.lastChapter * Math.min(3, Math.max(0, stats.maxHp - player.hp));
  rl.lcHits = (rl.lcHits || 0) + 1; rl.lcSum = (rl.lcSum || 0) + m;   // balance bot: average multiplier
  return m;
}

// Crossfire (Trilogy + Spine Breaker): the angled books burst 50% bigger on shelves, radius capped, at most 8 such bursts a second.
const CROSS_MAX_R = 160, CROSS_PER_SEC = 8;
let crossWin = 0, crossN = 0;
function shelfBurstAt(b, x, y, bounce = false) {
  let r = stats.shelfBurst || (bounce ? 50 : 0);
  if (!r) return;
  if (stats.crossfire && b.margin) {
    if (game.time - crossWin >= 1) { crossWin = game.time; crossN = 0; }
    if (crossN >= CROSS_PER_SEC) return;
    crossN++;
    r = Math.min(CROSS_MAX_R, Math.round(r * 1.5));
  }
  inkBurst(x, y, r, stats.damage * stats.burstMult, '#ffb86b');
  if (FX) fxShelf(x, y, r);
}

function updateBooks(dt) {
  if (game.state === 'playing') sampleFlight(rl, books.length);
  for (let i = books.length - 1; i >= 0; i--) {
    const b = books[i];
    b.life -= dt; b.age += dt;
    b.rot += b.spin * dt;
    // Homing only on a book's first trip (it stops once the book comes back through a wall).
    const trips = b.wrapN || 0;
    const homing = trips === 0 ? stats.homing : 0;
    if (homing > 0 && !b.nohome) {
      const t = nearestEnemy(b.x, b.y, Math.max(stats.homingRange, 240));
      if (t) {
        const cur = Math.atan2(b.vy, b.vx), want = Math.atan2(t.y - b.y, t.x - b.x);
        const na = cur + clamp(angleDiff(cur, want), -homing * dt, homing * dt);
        const s = Math.hypot(b.vx, b.vy);
        b.vx = Math.cos(na) * s; b.vy = Math.sin(na) * s;
      }
    }
    let ox = b.x, oy = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    let remove = b.life <= 0;
    // Bouncy Bookmark level 2: leave through one wall, come back through the opposite one.
    if (b.wraps > 0 && (b.x < 0 || b.y < 0 || b.x >= W || b.y >= H)) {
      b.x = (b.x + W) % W; b.y = (b.y + H) % H; ox = b.x; oy = b.y;
      b.wraps--; b.life += 0.4; b.hit.clear(); b.wrapN = trips + 1;
      b.dmgMult = Math.min(2, b.dmgMult * 1.25);   // +25% per trip, capped at x2
      burst(b.x, b.y, 6, ['#9be7dc', '#fff'], 90, 0.3);
    }
    if (isSolidPx(arena.solid, b.x, b.y)) {
      if (!b.shelf) { b.shelf = true; rl.shelf = (rl.shelf || 0) + 1; }   // run log: books that reached a shelf/wall (balance measuring)
      if (b.bounces > 0) {
        b.bounces--; b.indirect = true; b.fall = afterStep(b.fall, b);   // each ricochet hits softer
        if (stats.bounceAccel) { b.vx *= 1 + stats.bounceAccel; b.vy *= 1 + stats.bounceAccel; }
        // Reflect on the axis whose crossing put us into the wall.
        if (isSolidPx(arena.solid, b.x, oy)) b.vx = -b.vx;
        if (isSolidPx(arena.solid, ox, b.y)) b.vy = -b.vy;
        if (!isSolidPx(arena.solid, b.x, oy) && !isSolidPx(arena.solid, ox, b.y)) { b.vx = -b.vx; b.vy = -b.vy; }
        b.x = ox; b.y = oy;
        if (stats.retarget) {
          const t = nearestEnemy(b.x, b.y, 700);
          if (t) { const sp = Math.hypot(b.vx, b.vy), a = Math.atan2(t.y - b.y, t.x - b.x); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.hit.clear(); }
        }
        if (FX) fxBounce(b);
        if (stats.bounceBurst) shelfBurstAt(b, b.x, b.y, true);
        sound.play('ping');
      } else {
        remove = true; pages(b.x, b.y, 2);
        if (stats.shelfBurst) shelfBurstAt(b, ox, oy);
      }
    }
    if (!remove) {
      for (const e of enemies) {
        if (e.dead || e.under || b.hit.has(e)) continue;   // books fly over a submerged eel
        const rr = e.r + b.r;
        if (e.trans > 0 && (e.x - b.x) ** 2 + (e.y - b.y) ** 2 < rr * rr) { bossImmune(e); continue; }   // books pass through
        if ((e.x - b.x) ** 2 + (e.y - b.y) ** 2 < rr * rr) {
          b.hit.add(e);
          const crit = Math.random() < critChance();
          const base = stats.damage * b.dmgMult * (b.share ?? 1) * b.fall * lastChapterMult();
          const dmg = crit ? base * stats.critMult : base;
          const s = Math.hypot(b.vx, b.vy) || 1;
          const blocked = damageEnemy(e, dmg, (b.vx / s) * 160, (b.vy / s) * 160, crit, crit ? 'crit' : 'throw', !!b.indirect);   // b.indirect: bounced or pierced already (Hardback only yields to a direct hit)
          if (!blocked) onBookHit(e, base, 'throw');
          b.hitAny = true;
          if (!b.bonus || particles.length < 110) burst(b.x, b.y, 5, [b.color, '#fff'], 120, 0.3);   // side/rear/fan books skip hit sparks in a busy screen
          if (crit && stats.critBurst) inkBurst(e.x, e.y, stats.critBurst, stats.damage, '#7a5cff', 'splash');
          if (b.pierce > 0) {
            b.pierce--; b.indirect = true; b.fall = afterStep(b.fall, b);   // each pierce hits softer (the giant Tome keeps full damage)
            // Unreliable Narrator: the story forks.
            if (stats.splitOnPierce && !b.child) {
              const a = Math.atan2(b.vy, b.vx);
              for (const off of [-0.45, 0.45]) spawnBook(b.x, b.y, a + off, { child: true, indirect: true, share: b.share ?? 1, fall: b.fall, pierce: 0, bounces: 0, life: 0.8, hit: new Set(b.hit), color: b.color, title: b.title });
            }
          } else { remove = true; break; }
        }
      }
    }
    const th = game.event?.th;
    if (!remove && th && th.hp > 0 && !b.hit.has(th) && (th.x - b.x) ** 2 + (th.y - b.y) ** 2 < (th.r + b.r) ** 2) {   // Late return: every hit counts one, pierce and bounce too
      b.hit.add(th); th.hp--; th.hitT = 0.2; b.hitAny = true; sound.play('hit'); burst(b.x, b.y, 6, ['#ffd54a', '#fff'], 120, 0.3);
      if (b.pierce > 0) { b.pierce--; b.indirect = true; b.fall = afterStep(b.fall, b); } else remove = true;
    }
    if (remove) { bookEnded(rl, b.age, b.hitAny); books.splice(i, 1); }
  }
}

const ORBIT_RADIUS = ORBIT_RING[0], ORBIT_REHIT = 0.18, ORBIT_KNOCK = 90, ORBIT_CRIT_MAX = 2.5, ORBIT_BLOCK_REST = 2.5;   // (ORBIT_SCALE, ORBIT_SPIN: state.js)
function updateOrbiters(dt) {
  if (!stats.orbiters || game.state === 'dying') return;
  for (let i = 0; i < orbitRest.length; i++) orbitRest[i] = Math.max(0, orbitRest[i] - dt);
  for (const o of orbiterPositions()) {
    for (const e of enemies) {
      if (e.dead || e.orbitHit > 0) continue;
      if ((e.x - o.x) ** 2 + (e.y - o.y) ** 2 < (e.r + 8 * ORBIT_SCALE / 1.1) ** 2) {
        e.orbitHit = ORBIT_REHIT;
        const dx = e.x - player.x, dy = e.y - player.y, d = Math.hypot(dx, dy) || 1;
        // Crits use your crit chance but never more than x2.5 (Bibliography doesn't apply, and no Annotated splash).
        const crit = Math.random() < critChance();
        const dmg = stats.damage * ORBIT_DAMAGE * stats.orbitDmg * (crit ? Math.min(stats.critMult, ORBIT_CRIT_MAX) : 1);
        damageEnemy(e, dmg, (dx / d) * ORBIT_KNOCK, (dy / d) * ORBIT_KNOCK, crit, 'orbit');
        onBookHit(e, stats.damage * ORBIT_DAMAGE * stats.orbitDmg, 'orbit');
      }
    }
  }
}

// Library Cat (v1.15.0): pounces on the nearest enemy (ignores line of sight, it's a cat). Level 1: 2x damage every 1.6 s;
// level 2: 30% more often and 50% harder; level 3: the pounce hits everything nearby. Stray Colony: a second cat, and pounces stun
// (never bosses or elites; a normal enemy can be stunned once per 3 s).
const CAT_RANGE = 380, CAT_LEAP = 0.28, CAT_AREA = 70, CAT_STUN = 0.6, CAT_STUN_CD = 3;
function updateCats(dt) {
  if (!stats.catLvl || game.state === 'dying') { if (cats.length) cats.length = 0; return; }
  const want = stats.colony ? 2 : 1, lvl = stats.catLvl;
  while (cats.length < want) { const i = cats.length; cats.push({ x: player.x, y: player.y, i, cd: 0.5 + i * 0.8, leap: 0, from: null, tx: 0, ty: 0, target: null, face: 1, hop: 0 }); }
  const cd = 1.6 / (lvl >= 2 ? 1.3 : 1), dmg = stats.damage * 2 * (lvl >= 2 ? 1.5 : 1);
  for (const c of cats) {
    if (c.leap > 0) {
      c.leap -= dt;
      const t = 1 - Math.max(0, c.leap) / CAT_LEAP;
      if (c.target && !c.target.dead) { c.tx = c.target.x; c.ty = c.target.y; }
      c.x = c.fx + (c.tx - c.fx) * t; c.y = c.fy + (c.ty - c.fy) * t; c.hop = Math.sin(t * Math.PI) * 22;
      c.face = c.tx >= c.fx ? 1 : -1;
      if (c.leap <= 0) { c.hop = 0; catLand(c, dmg, lvl); c.cd = cd; }
      continue;
    }
    // follow: sit a little behind the player (second cat on the other side)
    const side = c.i ? -1 : 1, hx = player.x - side * 26, hy = player.y + 14;
    const dx = hx - c.x, dy = hy - c.y, d = Math.hypot(dx, dy);
    if (d > 4) { const sp = Math.min(d * 6, 320) * dt; c.x += (dx / d) * sp; c.y += (dy / d) * sp; c.face = dx >= 0 ? 1 : -1; }
    c.cd -= dt;
    if (c.cd <= 0 && game.state === 'playing') {
      const t = nearestEnemy(player.x, player.y, CAT_RANGE);
      if (t) { c.target = t; c.fx = c.x; c.fy = c.y; c.tx = t.x; c.ty = t.y; c.leap = CAT_LEAP; }
      else c.cd = 0.2;
    }
  }
}
function catLand(c, dmg, lvl) {
  const hits = [];
  for (const e of enemies) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - c.tx, e.y - c.ty);
    if (e === c.target || (lvl >= 3 && d < CAT_AREA + e.r)) hits.push(e);
  }
  for (const e of hits) {
    const dx = e.x - c.fx, dy = e.y - c.fy, d = Math.hypot(dx, dy) || 1;
    damageEnemy(e, dmg, (dx / d) * 140, (dy / d) * 140, false, 'cat');
    if (stats.inkyPaws && !e.dead) applyInk(e, dmg, stats.ink, stats.inkDur, 0);   // Inky Paws
    if (stats.colony && !e.dead && e.type !== 'boss' && !e.elite && game.time >= (e.catStunUntil || 0)) { e.stun = Math.max(e.stun || 0, CAT_STUN); e.catStunUntil = game.time + CAT_STUN_CD; }
  }
  burst(c.tx, c.ty, 6, [PLAYER.cat, PLAYER.catCollar], 110, 0.3);
  if (lvl >= 3) rings.push({ x: c.tx, y: c.ty, r: 4, max: CAT_AREA, speed: 300, friendly: true, life: 1, faint: true, color: '120,200,190' });
  sound.play('hit', 0.6);
}

function updateHazards(dt) {
  const orbs = stats.orbiters && hazards.length ? orbiterPositions() : null;   // run log: which pages fly through an orbit book
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    if (!h) continue;   // Second Wind (in hurtPlayer) empties this list mid-loop
    h.life -= dt; h.x += h.vx * dt; h.y += h.vy * dt; h.rot += dt * 6;
    let blockedByBook = false;
    if (orbs && !h.orb) for (let k = 0; k < orbs.length; k++) {
      const o = orbs[k];
      if ((o.x - h.x) ** 2 + (o.y - h.y) ** 2 < (h.r + 9) ** 2) {
        // Surround Sound only: a book that is ready catches this page, then rests.
        if (stats.orbitPulse && !(orbitRest[k] > 0)) { orbitRest[k] = ORBIT_BLOCK_REST; blockedByBook = true; rl.pages.blocked++;
          { const px = player.x - h.x, py = player.y - h.y, sp = Math.hypot(h.vx, h.vy) || 1;   // run log: would this page have hit you? (heading at you, passing within reach)
            if (px * h.vx + py * h.vy > 0 && Math.abs(px * h.vy - py * h.vx) / sp < h.r + player.r) rl.pages.blockedHit++; } burst(h.x, h.y, 4, ['#9be7dc', '#fff'], 80, 0.25); break; }
        h.orb = true; rl.pages.crossed++; break;
      }
    }
    let remove = blockedByBook || h.life <= 0 || h.x < -20 || h.x > W + 20 || h.y < -20 || h.y > H + 20;
    if (!remove && isSolidPx(arena.solid, h.x, h.y) && h.x > 0 && h.y > 0 && h.x < W && h.y < H) { remove = true; burst(h.x, h.y, 3, ['#ff6b6b'], 60, 0.25); }
    if (!remove && (h.x - player.x) ** 2 + (h.y - player.y) ** 2 < (h.r + player.r - 2) ** 2 && player.inv <= 0 && player.dashT <= 0) {
      rl.pages.hits++; if (h.orb) rl.pages.crossedHit++; hurtPlayer(h.x, h.y, h.pat, h.pat.startsWith('page:elite')); remove = true;
    }
    if (remove) hazards.splice(i, 1);
  }
}

function updateRings(dt) {
  for (let i = rings.length - 1; i >= 0; i--) {
    const g = rings[i];
    if (!g) continue;   // Second Wind (in hurtPlayer) empties this list mid-loop
    g.r += g.speed * dt;
    g.life = 1 - g.r / g.max;
    if (!g.friendly) {
      const d = Math.hypot(player.x - g.x, player.y - g.y);
      if (Math.abs(d - g.r) < g.width / 2 + player.r * 0.5) hurtPlayer(g.x, g.y, 'ring');
    }
    if (g.r >= g.max) rings.splice(i, 1);
  }
}

function updatePickups(dt) {
  const p = player;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const k = pickups[i];
    if (k.type === 'goldbook') continue;   // updateEvent owns them
    k.t += dt; k.life -= dt;
    const dx = p.x - k.x, dy = p.y - k.y, d = Math.hypot(dx, dy) || 1;
    if (d < 90 || k.magnet) { const s = k.magnet ? 500 : 260; k.x += (dx / d) * s * dt; k.y += (dy / d) * s * dt; }
    if (d < p.r + 10) {
      if (k.type === 'heart') { p.hp = Math.min(stats.maxHp, p.hp + 1); floatText(p.x, p.y - 22, '+1 ♥', '#ff6b81', 16); }
      else { p.rapidT = 6; floatText(p.x, p.y - 22, 'ESPRESSO RUSH!', '#c69c6d', 16); }
      sound.play('pickup');
      burst(k.x, k.y, 12, [k.type === 'heart' ? '#ff6b81' : '#c69c6d', '#fff'], 120, 0.4);
      pickups.splice(i, 1);
    } else if (k.life <= 0) pickups.splice(i, 1);
  }
}

function updateParticles(dt) {
  updateHitFx(dt);
  if (FX) fxUpdate(dt);
  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    q.life -= dt;
    if (q.life <= 0) { particles[i] = particles[particles.length - 1]; particles.pop(); continue; }
    const d = Math.exp(-q.drag * dt);
    q.vx *= d; q.vy *= d; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
  }
  for (let i = texts.length - 1; i >= 0; i--) {
    const t = texts[i];
    t.life -= dt; t.y += t.vy * dt; t.vy *= Math.exp(-dt * 2);
    if (t.life <= 0) texts.splice(i, 1);
  }
  for (let i = flashes.length - 1; i >= 0; i--) if ((flashes[i].life -= dt) <= 0) flashes.splice(i, 1);
}

// The game actions screens.js calls (it cannot import this file), then its buttons and listeners (the DOM screens used to be defined here).
Object.assign(hooks, { releaseTouches, closeBuildPop, playerSaves, updateFirstHint, startRun, endGuide, renderCodex, resume, clearWorld, hideFreePerk, renderBuild });
initScreens();

// ======================================================================
// Main loop (fixed 120 Hz simulation, render every animation frame)
// ======================================================================
const STEP = 1 / 120;
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (debugFreeze) { last = now; render(); return; } // debug: simulation frozen, still drawing (art screenshots)
  if (botDrive) { last = now; return; } // balance bot steps the simulation itself, faster than real time
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  setFps(lerp(fps, 1 / Math.max(dt, 1e-3), 0.05));
  const p0 = PERF ? performance.now() : 0;   // ?perf=1 only: JS time of the simulation and of render()
  if (PERF) stressUpdate(dt);
  pollGamepad();
  if (game.state === 'playing' || game.state === 'waveclear' || game.state === 'dying') {
    acc += dt;
    while (acc >= STEP) { acc -= STEP; step(STEP); }
  } else {
    acc = 0;
    game.time += dt;
    updateParticles(dt);
  }
  if (!PERF) { render(); return; }
  const p1 = performance.now();
  render();
  perfRecord(now, p1 - p0, performance.now() - p1);
}

perfInit();
lockLandscape();
applyRotation();
applyLayout(true);
booted = true;
// ---- Version label + "update available" ----
const drawVersionLabels = () => document.querySelectorAll('.version-label').forEach((el) => {
  el.textContent = versionLabel();
  if (tester.on) { const t = document.createElement('span'); t.className = 'tester-tag'; t.textContent = 'TESTER'; el.appendChild(t); }
});
drawVersionLabels();
// Tester switch: 7 quick taps on the title's version line.
{
  let taps = 0, last = 0;
  const el = document.querySelector('#title .version-label');
  el.addEventListener('click', () => {
    const now = performance.now();
    taps = now - last < 1500 ? taps + 1 : 1; last = now;
    if (taps < 7) return;
    taps = 0;
    setTester({ on: !tester.on });
    saveJSON(TESTER_KEY, tester);
    drawVersionLabels();
    toast(tester.on ? 'Tester mode on' : 'Tester mode off');
  });
}
let updateOffered = false;
async function checkForUpdate() {
  if (updateOffered || BUILD.commit === 'local') return;
  const live = await fetchLatestBuild();
  if (!live || live.commit === BUILD.commit) return;
  updateOffered = true;
  swReg?.update().catch(() => {}); // fetch the new build in the background so the tap is instant
  const bar = $('#updateBar');
  bar.textContent = `🔄 New version v${live.version} (${live.commit}) — tap to update`;
  bar.hidden = false;
}
// ---- Offline play (v1.13.1): a service worker caches the game. Only real builds register one (BUILD.sw), never dev or the claude.ai fragment. ----
let swReg = null;
if ('serviceWorker' in navigator && BUILD.sw === true) {
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((r) => { swReg = r; }).catch(() => { /* offline play just isn't available */ });
} else if ('serviceWorker' in navigator && BUILD.sw === false && BUILD.commit !== 'local') {
  // Kill switch build: remove any worker + caches left by earlier releases.
  navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
  if (window.caches) caches.keys().then((ks) => ks.forEach((k) => k.startsWith('overdue-') && caches.delete(k))).catch(() => {});
}
/** Switch to the newest build: let the waiting worker take over (it already holds the new page), then reload. */
async function applyUpdate() {
  try {
    const reg = swReg || (await navigator.serviceWorker?.getRegistration());
    if (reg) {
      await reg.update().catch(() => {});
      if (reg.installing) await new Promise((res) => { const w = reg.installing; const t = setTimeout(res, 8000); w.addEventListener('statechange', () => { if (w.state === 'installed' || w.state === 'activated' || w.state === 'redundant') { clearTimeout(t); res(); } }); });
      if (reg.waiting) {
        await new Promise((res) => { const t = setTimeout(res, 3000); navigator.serviceWorker.addEventListener('controllerchange', () => { clearTimeout(t); res(); }, { once: true }); reg.waiting.postMessage('skipWaiting'); });
      }
    }
  } catch { /* fall back to a plain reload */ }
  location.reload();
}
$('#updateBar').addEventListener('click', () => {
  // Never yank a run out from under the player: only reload outside of play.
  if (game.state === 'playing' || game.state === 'waveclear' || game.state === 'dying') { toast('Finish or pause this shift first'); return; }
  applyUpdate();
});
setTimeout(checkForUpdate, 2500);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkForUpdate(); });
setInterval(() => { if (game.state === 'title' || game.state === 'gameover' || game.state === 'paused') checkForUpdate(); }, 10 * 60 * 1000);
// iPhones have no Fullscreen API: hide the button rather than show one that does nothing.
if (!document.fullscreenEnabled) document.querySelectorAll('.fs-only').forEach((el) => el.remove());
updateSourceBadge();
updateFirstHint();
showScreen('title');
document.body.classList.add('ready');
requestAnimationFrame(frame);

// Test hooks (only with ?debug) — used by the automated Playwright smoke test.
if (DEBUG) {
  window.__overdue = {
    game, get bg() { return bg; }, get arena() { return arena; }, get tester() { return tester; }, get cats() { return cats; }, grid: () => `${COLS}x${ROWS}`, get player() { return player; }, get rings() { return rings; }, get stamps() { return stamps; }, stampR: STAMP.r, get puddles() { return puddles; }, puddleR: PUDDLE.r, tethers: () => enemies.filter((e) => e.lead && tethered(e)).map((e) => ({ e, ax: e.x, ay: e.y, bx: e.mate.x, by: e.mate.y })), HARDBACK, TETHER, damageEnemy, counts: () => ({ books: books.length, hazards: hazards.length, rings: rings.length, particles: particles.length, texts: texts.length, flashes: flashes.length, enemies: enemies.length }), get stats() { return stats; }, ghostStat, enemies, get content() { return content; },
    fire, damageEnemy, orbiterPositions, consts: { STORY_ENEMY_SCALE, ORBIT_RADIUS, ORBIT_RING, ORBIT_SCALE, BOSS_TRANS, MARGIN_SIDE },   // QA only (v1.15.1 look & feel checks)
    get waterHunt() { return waterHunt; }, shhhReady, doShhh, get noisy() { return isNoisy(); }, noiseMeterShown, materialise, makeEnemy, freeze: (on) => { debugFreeze = !!on; }, startRun: (m, w) => startRun(m, w, { noGuide: true }), startWave, get guide() { return game.guide; }, tipsSeen: () => tips.seen.slice(), setSurviveT: (t) => { game.surviveT = t; }, killAll: () => { for (const e of [...enemies]) killEnemy(e, 'cleanup'); spawnQueue.length = 0; telegraphs.length = 0; },
    get progress() { return progress; }, setFines: (n) => { setProgress({ ...progress, fines: n }); saveProgress(); renderFineBadges(); },
    unlockAll: () => { setProgress({ ...progress, unlocked: WINGS.length }); saveProgress(); },

    setTide: (t) => { game.tideT = t; game.tidePh = tidePhase(t).phase; },   // QA: jump to a point of the tide cycle (v1.30.0)
    bossStripX0, render, god: () => { player.hp = 999; stats.maxHp = 999; },
    grant: (id) => { if (!game.owned[id] || byId(id).kind !== 'master') take(byId(id)); },   // a Masterwork already granted by its 3/3 is not applied twice
    get statusMetrics() { return sm; }, zaps, statusSprite, get runCounters() { return rl; }, get lastRun() { return game.lastRun; }, ui: () => ({ uiK, viewScale, dpr, W, H, UW, UH }),
    showCards: (ids) => renderCards(ids.map(byId)),
    showHealPick, waveCleared, forceEvent: (id) => { forcedEvent = id; }, pickupsList: () => pickups, get event() { return game.event; },
    showFreePerk: (id, label) => { queueFreePerk(byId(id), label); flushFreePerks(); }, showUpgrades, showDoors, nextRoom, texts, get cursedOffer() { return game.cursedOffer; }, takeCursed: (take) => { cardsArmedAt = 0; resolveCursedOffer(take); }, get rareId() { return game.rareId; }, get door() { return game.door; },
    // isSolid = what WALKERS can't enter (shelves + Act II water): bot steering and QA
    // ---- balance bot (scripts/balance.mjs): drives the sim headless, faster than real time ----
    aimStickShown, releaseTouches, actions, hazards, STEP, books, touch, settings, setSetting, get W() { return W; }, get H() { return H; }, isSolid: (x, y) => isSolidPx(walkGrid(), x, y), setAimVariant: (v) => { aimVariant = v; autoTarget = null; }, setSolid: (x, y, v) => { const [cx, cy] = cellOf(x, y); arena.solid[cy * COLS + cx] = v ? 1 : 0; },
    get choices() { return currentChoices; }, get doors() { return currentDoors; },
    setBotInput: (mv) => { botInput = mv; }, drive: (on) => { botDrive = !!on; if (!on) botInput = null; },
    stepN: (n) => { for (let i = 0; i < n; i++) step(STEP); },
    courier, resetCourier: () => resetCourier(courier), courierEvent: (k) => courierEvent(courier, k, { x: player.x, y: player.y, aim: player.aim }, settings.motion),   // v1.31.0: courier motion hooks (QA)
    stress,   // v1.28.2: set stress.n to add fake books + particles (needs ?perf=1)
    fxTest: { fxShelf, fxBounce, fxInkSplash, fxUnlock },   // v1.28.0 QA: trigger the ?fx=new effects on demand
    pickCard: (i) => { cardsArmedAt = 0; document.querySelectorAll('#cards .card')[i]?.click(); },
    pickDoor: (id) => { cardsArmedAt = 0; chooseDoor(id); },
    maybeNudge: (won, secs) => maybeNudge(won, secs), isStandalone,
    setProgress: (raw) => { setProgress(normalizeProgress(raw)); saveProgress(); }, setRenews: (n) => { game.renews = n; }, die: () => { player.hp = 1; player.inv = 0; hurtPlayer(player.x + 1, player.y); },
  };
}
