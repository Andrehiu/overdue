// OVERDUE! — Night Shift at the Meme Library
// Engine: fixed-timestep loop, flow-field AI, dynamic lighting, procedural audio, roguelite perks.
import { sharpness, slowWatch } from './sharpness.js';
import { chooseTarget, leadPoint } from './autoaim.js';
import { bannerDuration } from './banner.js';
import { W, H, CELL, COLS, ROWS, PORTRAIT, setGrid, gridForAspect, areaK, generateArena, isSolidPx, cellOf } from './arena.js';
import { newCounters, addDealt, addTaken, bookEnded, sampleFlight } from './runlog.js';
import { BUILD, versionLabel, fetchLatestBuild } from './version.js';
import { lineOfSight } from './flowfield.js';
import { composeWave, ENEMY_TYPES } from './waves.js';
import { afterStep, trilogyShare } from './falloff.js';

import { EVENT_BANNER, THIEF, THIEF_YIELD, thiefOpen, dropOpen, pickProgress } from './events.js';
import { noCursedDeal, noCursedPrize, NEW_IN_1_15, NEW_IN_1_27, ORBIT_RING, baseStats, rollUpgrades, UPGRADES, byId, takeUpgrade, gainText, specialReason, levelInfo, goalLine, tagOf, quickGain, migrateCodex, perkTip, TIPS } from './upgrades.js';
import { goldTipDue } from './courier.js';
import { Rng, clamp, lerp, TAU, hashString, angleDiff, cornerAssist, aimSource, aimStick } from './util.js';
import { PLAYER, bookLook } from './palette.js';
import { stepCourier, courierEvent, resetCourier } from './courier-motion.js';
import { isStatusSource, canProc, procChance, applyChill, applyInk, tickInk, statusDamageMult, makeBurstBudget, zapChain, makeMetrics, tickMetrics, ZAP_REACH, ZAP_POOL, ZAP_LIFE, SPLASH_RADIUS, SPLASH_STRENGTH, POP_CHAIN_HITS } from './status.js';
import { BURST, wearDress } from './enemy-art.js';
import { dressOf } from './art/monster-dress.js';
import { bookOf, chapterOf } from './books.js';
import { writtenAt } from './music.js';
import { freeDark } from './art/dark-monsters.js';
import { bg, buildBackground, resetLights, render, statusSprite, aimStickShown, bossStripX0, noiseMeterShown, hudRightTop, hudSeen } from './render.js';

import { splits, splitHp, SPLIT, STAMP, MAX_STAMPS, stampStep, inStamp, hardbackHit, HARDBACK, TETHER, tetherHit, tetherStep, unbind, tethered, puddleExpire, puddleSlow, PUDDLE } from './editions.js';
import { tidePhase } from './tide.js';
import { chapterFor, WINGS, roomsIn, bossRoom, eliteRoom, SURVIVE_SECONDS, difficulty, composeRoom, layoutSeed, roomShape, openShape, specialRoom, composeExtra, bossFamilyMult, familyMult, ROOM_FAMILY, roomKind } from './story.js';
import { placeName } from './book-menu.js';
import { DOORS, doorLine, soleDoor, doorOffer, applyDoor, doorReward, mysteryPrize, rarePick } from './doors.js';
import { GUIDE_FLAG, shouldGuide, GUIDE_BEATS, badgeFlag, badgedCards } from './newplayer.js';
import { normalizeProgress, applyRenovations, runBonuses, unlockEverything } from './meta.js';
import { mapLine, stepsOf, snackOf, snackById } from './library.js';
import { applyKits, bagFlags, braceWeight, stampCards, applyStamp, healPickDue, kitField } from './kits.js';
import { perfInit, perfRecord, stressUpdate } from './perf.js';
import { FX, fxBind, fxClear, fxBounce, fxShelf, fxInkSplash, fxUnlock, fxUpdate } from './fx.js';
import { NOISE, newNoise, startRoom, onKill, onHit, fade, bank, reinforce, shhhNeed, shhhPower } from './noise.js';
import { DEBUG, PERF, DPR_OVERRIDE, stress, $, content, rotated, touch, bodyScale, vw, vh, arena, game, player, courier, uiK, UW, UH, stage, dpr, canvas, viewScale, sound, contentRect, toContent, keys, mouse, settings, progress, stats, rl, zaps, makePlayer, freeQueue, enemies, books, hazards, rings, telegraphs, pickups, particles, texts, flashes, cats, stamps, puddles, HITFX, spawnQueue, isStory, isSurvive, isNoisy, shhhReady, wingDef, tipSeen, markTip, loadJSON, saveJSON, tips, btnDash, btnShhh, BOSS_TRANS, comboMult, orbitRest, orbiterPositions, ORBIT_SCALE, tester, TESTER_KEY, saveProgress, hooks, setProgress, setStats, setRl, setPlayer, setArena, setSpawnQueue, setFps, setRotated, setView, setTester, fps } from './state.js';
import { showEnding, endsStory, covered, leaveEnding } from './pictures.js';
import { askOpening, cardThen, showCard, storyUp } from './letter-screen.js';
import { setSetting, toast, showScreen, BEST_KEY, showGameOver, bankRun, bankSoFar, lockLandscape, renderFineBadges, maybeNudge, isStandalone, askDrop, initScreens, stepBossLine, clearBossLine } from './screens.js';
import { newEvent, updateEvent, forceEvent } from './room-events.js';
import { freeFresh, renderBuild, closeBuildPop, renderReach } from './build-strip.js';
import { updateOrbiters, updateCats, ORBIT_RADIUS } from './companions.js';
import { sim } from './sim.js';
import { mech, setMechanic, addMechanic } from './mechanics.js';
import './mechanic-harbour.js';
import { bookById } from './books.js';
import { cardOf } from './letter.js';
import { pagesDue } from './book-pages.js';
import { PAGES_ON, showPages, closePages, pagesOpen, pagesKey, tipLater } from './page-screen.js';
import { specialAt, startSpecialRoom, specialState, prepareArena, dropSpot, clearSpot } from './special-rooms.js';
import { GAME_FIELDS, saveRoom, saveHit, letGo, endSavedRun, dropSavedRun, statsOf, noiseOf, countersOf } from './saved-run.js';
import { SPECIALS } from './specials/index.js';
import { HELP } from './specials/place.js';
import { quietRoom } from './mechanic-quiet-one.js';
import './boss-mort.js';
import { duelRoom } from './mechanic-duel.js';
import './boss-pen.js';
import { vineRoom } from './mechanic-vines.js';
import { gearRoom } from './mechanic-gears.js';
import { inkRoom } from './mechanic-ink.js';
import './boss-grandfather.js';
import './boss-ghostwriter.js';
import { tideState } from './mechanic-noise-tide.js';
import { inkEscape } from './boss-inkmaw.js';
import { storyMain, redrawNotice } from './bookshelf.js';
import { MONSTERS, BOSSES } from './monsters.js';
import { bossKind } from './bosses.js';
import * as authorProps from './art/author-props.js';
import { forceAuthor, fellAuthor, readyAuthor, leaveAuthor } from './boss-authors.js';
import { CHAPTER_AUTHORS } from './boss-names.js';
import { smallest } from './roomtext.js';
import { spared } from './entrance.js';
import { entranceRate, entranceOn, entranceStop, clearEntrance, readyEntrance, nameCard, poseEntrance } from './entrance-live.js';
import { renderCodexBooks } from './codex-books.js';
import { pageReset, pageRoom, pageStep, pageSpot } from './torn-pages-live.js';
import { RESUME_SCALE, rampTime } from './resume.js';
import { walkGrid, wallRects, collideWorld, updateFlow, resetFlow, dropFlow } from './nav.js';
import { setHazPat, radial } from './hazards.js';
import { shake, addLight, floatText, burst, hitFx, hideHitFx, updateHitFx, pages } from './effects.js';
import * as lib from './librarian-live.js';
import { startCardLoops, cardCost } from './card-loops.js';
import { iconEl, setText, upgradeIcon } from './icons.js';
import { icon } from './art/menu-icons.js';
import { PERK_COLOR } from './art/menu-colors.js';
import { lookRoomStart, lookKilled, lookCleared, lookRate, lookSkip, lookHolding, syncLook, thrownWears, clearLooks, lookThrown, lookBookHit, lookZap, lookPop, lookWall, lookPierce, lookBounce, lead as lookLead } from './looks-live.js';
import { makeEnemy, materialise, updateSpawning, updateEnemies, waterHunt, ghostStat, STORY_ENEMY_SCALE } from './enemies.js';

// ======================================================================
// Setup, settings, content
// ======================================================================
const LEGACY_ROOMS = DEBUG && new URLSearchParams(location.search).has('legacyrooms');   // balance bot: play story at the pre-1.14.0 room size

function updateSourceBadge() {
  const el = $('#source');
  if (el) setText(el, `📚 ${content.books.length} titles on the shelves · ${content.authors.length + CHAPTER_AUTHORS} bosses at large`);
}
const pickBook = () => content.books[(Math.random() * content.books.length) | 0];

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
    dropFlow();
  }
  document.body.classList.toggle('portrait', PORTRAIT);
  resize();
}
const slow = slowWatch();   // steps the canvas down when play stays slow; this session only
function resize() {
  const scale = Math.min(vw() / W, vh() / H);
  const [lc, lr] = gridForAspect(vw() / vh());   // the legacy (v1.13.1) grid for this screen
  const k = Math.max(1, Math.min(vw() / (lc * CELL), vh() / (lr * CELL)) / scale);
  const cw = Math.floor(W * scale), ch = Math.floor(H * scale);
  setView(DPR_OVERRIDE || sharpness(window.devicePixelRatio, cw, ch, slow.step), cw / W, k, W / k, H / k);   // dpr, viewScale, uiK, UW, UH (state.js)
  stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
  stage.style.setProperty('--ui-scale', String(Math.max(0.55, Math.min(1.25, scale * uiK))));
  document.body.style.setProperty('--room-text', `${smallest(cw)}px`);   // the buttons over play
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
  if (pagesKey(e)) return;
  const k = e.code;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k) && game.state === 'playing') e.preventDefault();
  if (!keys.has(k)) onKeyPress(k);
  keys.add(k);
});
addEventListener('keyup', (e) => { keys.delete(e.code); if ((e.code === 'KeyE' || e.code === 'KeyQ') && lib.shhhUp()) actions.shhh = true; });
addEventListener('blur', () => { keys.clear(); mouse.down = false; if (game.state === 'playing') pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && game.state === 'playing') pause(); });
// Closing or reloading mid-chapter keeps the fines: iOS may kill a hidden page without another event.
document.addEventListener('visibilitychange', () => { if (document.hidden) bankSoFar(); });
addEventListener('pagehide', () => bankSoFar());

function onKeyPress(k) {
  sound.init();
  if (game.state === 'playing') {
    if (k === 'Space' || k === 'ShiftLeft' || k === 'ShiftRight') actions.dash = true;
    if ((k === 'KeyE' || k === 'KeyQ') && !lib.shhhDown()) actions.shhh = true;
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
// A pressed button is never faded (:active is unreliable once pointerdown is prevented).
for (const b of [btnDash, btnShhh]) { b.addEventListener('pointerdown', () => b.classList.add('held')); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('held')); }
$('#btnShhh').addEventListener('pointerdown', (e) => { e.preventDefault(); if (!lib.shhhDown()) actions.shhh = true; });
for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) $('#btnShhh').addEventListener(t, () => { if (lib.shhhUp()) actions.shhh = true; });   // the Deputy: a short press is SHHH!, held it calls a duel
$('#btnPause').addEventListener('click', () => (game.state === 'playing' ? pause() : null));
// Whatever is tapped in play answers the touch itself: right after a joystick drag the browser may send no click. preventDefault also stops the click, so one tap does one thing.
const onTouch = (el, act) => el.addEventListener('touchstart', (e) => { e.preventDefault(); act(); }, { passive: false });
onTouch($('#btnPause'), () => pause());
onTouch($('#btnGuideSkip'), () => { if (game.guide && game.state === 'playing') { sound.play('click'); endGuide(true); } });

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
    if (!b(i) && pad.prev[i] && (i === 1 || i === 4) && lib.shhhUp()) actions.shhh = true;
    pad.prev[i] = b(i);
  }
}
const PAD_BACK = '.nl-later, .end-skip, .st-back, [data-act=back], [data-act=shopback], [data-act=bagback], [data-act=backupback], [data-act=resume], .art-hit[data-id=back], #btnPageGo';
const PAD_MAIN = '.end-go, .menu .primary, .st-go, .art-hit[data-id=start]';
function onPadPress(i) {
  sound.init();
  lookSkip();
  if (game.state === 'playing') {
    if (i === 0 || i === 5) actions.dash = true;
    if ((i === 1 || i === 4) && !lib.shhhDown()) actions.shhh = true;
    if (i === 9) pause();
    return;
  }
  if (game.state === 'paused' && i === 9) return resume();
  // Menus: the d-pad moves between the buttons you can see, A presses, B goes back.
  // The librarian choice, the ending, the 2.0 notice and the small cards lie over the screens, so they come first.
  const host = document.getElementById('newLib') || document.getElementById('storyScreen') || document.getElementById('whoScreen') || document.getElementById('ending') || document.querySelector('#notice2:not([hidden]), .nudge:not([hidden])') || document.querySelector('.screen:not([hidden])');
  if (!host) return;
  if (i === 1 && host.id === 'ending' && leaveEnding()) return;   // B backs out of an ending watched from the book
  // offsetWidth is 0 for anything hidden, itself or by its parent; it also holds for position: fixed and on the turned page.
  const usable = () => [...host.querySelectorAll('button')].filter((b) => b.offsetWidth && !b.disabled).sort((a, b) => a.matches('.back-tl') - b.matches('.back-tl'));   // Back stands first on the screen but is never the first stop
  const btns = usable();
  if (!btns.length) return;
  const cur = btns.indexOf(document.activeElement);
  if (cur < 0 && i >= 12 && host.id === 'story') storyMain()?.focus();   // start on the book with the Next tag, or on Start
  else if (i === 12 || i === 14) btns[cur < 0 ? btns.length - 1 : (cur - 1 + btns.length) % btns.length].focus();
  else if (i === 13 || i === 15) btns[(cur + 1) % btns.length].focus();
  else if (i === 1) { closeBuildPop(); btns.find((b) => b.matches(PAD_BACK))?.click(); }
  else if (i === 0) {
    // Nothing chosen yet: A presses the screen's one bright button. Without one (cards, shop) it only moves onto the first, so nothing is bought or picked unseen.
    const main = btns.length === 1 ? btns[0] : host.id === 'story' ? storyMain() : btns.find((b) => b.matches(PAD_MAIN));
    if (cur < 0 && !main) return btns[0].focus();
    (btns[cur] || main).click();
    // The Book Bag draws its buttons again: stay on the same slot, else go to Back, or a second A could buy something else. (The shop does this itself.)
    if (cur >= 0 && !btns[cur].isConnected && document.activeElement === document.body && host.matches('#shop, #bag') && !host.hidden) {
      const slot = btns[cur].matches('.bag-slot') ? btns.filter((b) => b.matches('.bag-slot')).indexOf(btns[cur]) : -1;
      (host.querySelectorAll('.bag-slot')[slot] || usable().find((b) => b.matches(PAD_BACK)))?.focus();
    }
  }
}

// ======================================================================
// World state that only the simulation touches (the shared world is in state.js)
// ======================================================================
let rng = new Rng(1);
let qaMechanic = null;   // debug hook: every story room uses this mechanic
/** Tell the room's mechanic about a sound the player made (or caused). */
const emit = (x, y, kind) => { mech.noise?.(x, y, undefined, kind); if (game.boss) BOSSES[game.boss.bossKind]?.heard?.(game.boss, kind, x, y); };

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
  if (mode === 'story' && !opts.resume && !opts.dropOk && !tester.on && askDrop(() => startRun(mode, wing, { ...opts, dropOk: true }), wing)) return;   // a run is waiting
  if (mode === 'story' && !opts.picked && !opts.noGuide && lib.askWho(() => startRun(mode, wing, { ...opts, picked: true }))) return;   // who works tonight?
  if (!opts.noGuide && !opts.opened && askOpening({ story: mode === 'story', resume: !!opts.resume }, () => startRun(mode, wing, { ...opts, picked: true, opened: true }))) return;   // once: what this night shift is
  lib.closeWho();
  keepAwake();
  forceAuthor(null);
  layoutStory = mode === 'story' && !LEGACY_ROOMS;   // endless keeps the legacy grid (same waves for the same seed)
  applyLayout();
  touch.aimed = false;
  game.seed = (Math.random() * 1e9) | 0;
  rng = new Rng(game.seed);
  const bonus = runBonuses(progress, mode);
  Object.assign(game, { wave: 0, score: 0, kills: 0, combo: 0, comboT: 0, bestCombo: 0, playTime: 0, owned: {}, renews: bonus.renews, banishes: bonus.banishes, banished: new Set(),
    freeze: 0, timeScale: 1, trauma: 0, flash: 0, boss: null, mode, wingN: mode === 'story' ? clamp(wing, 1, WINGS.length) : 1, diff: null,
    guide: null, noPages: opts.noPages ?? !!opts.noGuide, fines: 0, paid: 0, snack: (mode === 'story' && snackOf(progress)?.id) || null, fineRate: bonus.fineMult, cards: bonus.cards, banked: null, wingCleared: false, pageFound: null, door: null, bonusPicks: 0, bonusFrom: [], event: null, prevEvent: null, eventLog: [], pickIsBonus: false, afterBonus: false, rarePick: false, rareId: null, cursedOffer: null, healPick: false, headLeft: 0, headTotal: 0, noise: newNoise(), shushReady: false });
  setStats(applyKits(applyRenovations(lib.startRun(mode, baseStats()), progress), progress.bag, mode));
  game.flags = bagFlags(progress.bag, mode); game.kit = kitField(progress.bag, mode);
  syncLook();
  setRl(newCounters()); sm = makeMetrics(); zaps.length = 0; popGen = 0;
  Object.assign(game, { picks: [], doorLog: [], lastHit: null, lastHitElite: false, lastHitBoss: '', lastRun: null });
  setPlayer(makePlayer()); resetCourier(courier);
  player.hp = stats.maxHp;
  player.revives = bonus.revives;
  freeQueue.length = 0; hideFreePerk();
  // v2.0.1: a story run owns the saved-run slot; endless and tester runs leave what is in it alone.
  if (mode === 'story' && !tester.on && !opts.resume) dropSavedRun(); else letGo();
  if (opts.resume) return comeBack(opts.resume);
  // Bookend Brace: you start with Spine Breaker 1/3 (its +25% shelf bursts are a kit stat, see kits.js).
  if (game.flags.brace) { const u = byId('spinebreaker'); queueFreePerk(u, 'Bookend Brace'); take(u); }
  // Head Start: you pick your first perk(s) from 3 cards before room/wave 1 (level n = n picks; never specials or cursed books).
  game.headLeft = game.headTotal = bonus.startPerks;
  // v1.13.0: the very first story run opens with a short guided room (skippable). Debug hooks pass noGuide.
  if (opts.guide || (!opts.noGuide && shouldGuide(playerSaves(), mode, game.wingN))) game.guide = { beat: -1, t: 0, gap: 0.8, used: false, done: false };
  if (game.headLeft > 0) showHeadStart(); else startWave(1);
  if (touch.enabled && settings.autoaim === false && !game.guide) tipLater(0, () => toast('Auto-aim off: drag a second finger to aim and throw'));
}

/** Back into the saved run: the room it was in, from its start, held on the Paused screen until the player says so. */
function comeBack(r) {
  game.seed = r.seed; rng = new Rng(r.rng);
  for (const k of GAME_FIELDS) game[k] = r.game[k];
  Object.assign(game, { banished: new Set(r.banished), noise: noiseOf(r), headLeft: 0, headTotal: 0 });
  setStats(statsOf(r)); setRl(countersOf(r)); syncLook();
  Object.assign(player, { hp: r.hp, revives: r.revives, throws: r.throws });
  lib.resumeRun(game.who);
  startWave(r.room, true);
  pause();
}

/** The common monsters' clothes: put on at a chapter's door, given back when the run is left (src/art/monster-dress.js). */
let dressed = 0;
function dress(book) { dressed++; if (wearDress(book)) freeDark(); }

function clearWorld() {
  fxClear();
  clearLooks();
  lookRoomStart();
  mech.leave?.();
  setMechanic(null);
  leaveAuthor();
  const left = ++dressed;
  queueMicrotask(() => { if (left === dressed) { dress(null); sound.setTheme(null); } });   // the next room may be this chapter's too: startWave() keeps the clothes on
  clearEntrance();
  pageReset();
  for (const arr of [enemies, books, hazards, rings, telegraphs, pickups, particles, texts, flashes, cats, stamps, puddles]) arr.length = 0;
  for (const q of HITFX) q.on = false;
  setSpawnQueue([]);
  game.boss = null; game.bannerT = 0; bannerQueue.length = 0; clearBossLine();
}

/** back = a waiting shift comes back: the Paused screen opens over the room. */
function startWave(n, back = false) {
  releaseTouches();
  game.wave = n; game.settled = null;
  if (isStory() && !tester.on && (n !== 1 || !game.guide)) saveRoom({ wing: game.wingN, room: n, seed: game.seed, rng: rng.state, game, stats, player, noise: game.noise, counters: rl });   // before the room draws anything
  clearWorld();
  game.diff = isStory() ? applyDoor(difficulty(game.wingN, n), game.door) : null;
  if (game.diff && game.flags.stamp) game.diff = applyStamp(game.diff);   // Due-Date Stamp: a player-chosen cost on top of the curve
  // Story rooms keep the same shelf layout every time you play them, like handmade levels.
  const special = isStory() && !game.guide ? specialAt(game.wingN, n) : null;   // 2.1 (src/special-rooms.js)
  dress(dressOf(isStory(), game.wingN));
  sound.setTheme(isStory() ? bookOf(game.wingN)?.id : null, writtenAt(chapterOf(game.wingN), n, roomsIn(game.wingN)));   // each book its own music (music.js); lost chapters too
  setArena(isStory() ? generateArena(layoutSeed(game.wingN, n), n, Math.round(game.diff.shelvesPerHalf * areaK()), special ? openShape(game.wingN) : roomShape(game.wingN, n)) : generateArena(game.seed, n));
  if (special) prepareArena(special, arena);
  arena.tide = null; game.tideT = 0; game.tidePh = 'dry';
  setMechanic(isStory() ? qaMechanic || (special ? 'special' : wingDef().mechanic ?? chapterFor(game.wingN).mechanic) : null);   // src/mechanics.js
  mech.roomStart?.(n);
  lib.roomStart(n);
  buildBackground();
  resetFlow();
  player.x = W / 2; player.y = H / 2; player.vx = player.vy = 0;
  mech.placed?.(player);   // the room's mechanic may move the start spot (the Grandfather's clock stands in the middle)
  if (n !== 1) game.guide = null;
  setSpawnQueue(game.guide ? [] : (isStory() ? composeRoom(game.wingN, n, rng, game.diff, new Rng(hashString(`editions:${game.seed}:${game.wingN}:${n}`))) : composeWave(n, rng)).spawns);   // guided room: beats add their own spawns
  game.waveT = 0; game.noHitWave = true; game.boss = null;
  if (isStory() && game.diff.kind === 'boss') { readyAuthor(bossKind()); readyEntrance(bossKind()); }
  game.surviveT = isSurvive() ? SURVIVE_SECONDS : 0;
  game.event = isStory() && !game.guide ? newEvent(n) : null;   // v1.29.0: some story rooms get a twist (events.js)
  game.prevEvent = game.event?.kind ?? null;
  if (special) game.event = null;   // no twist on top; prevEvent keeps the next room's roll as it was
  game.ammo = pickBook(); game.ammoT = 0;
  player.dashStock = stats.dashCharges; player.dashCd = 0;
  if (isStory()) startNoiseRoom(n);
  if (special) startSpecialRoom(special);
  lib.placeRescue(n);
  pageRoom(n, { story: isStory(), boss: isStory() && game.diff.kind === 'boss' });
  if (goldTipDue(stats.maxHp, tipSeen('gold-heart'))) { markTip('gold-heart'); tipLater(1800, () => { if (game.state === 'playing') toast(TIPS['gold-heart'], 3600, true); }); }
  if (isStory()) {
    const kind = game.diff.kind;
    const door = doorText(DOORS[game.door])?.banner;
    const sub = kind === 'boss' ? BOSSES[bossKind()].lead || 'A boss approaches…' : kind === 'elite' ? '★ Elite room: they fight back' : n === 1 ? wingDef().intro : door || wingDef().name;
    const evSub = game.event ? EVENT_BANNER[game.event.kind] + (door && kind === 'normal' ? ' · ' + door.replace(/:.*/, '') : '') : '';
    const snack = n === 1 ? snackById(game.snack) : null;   // the Café's snack is named as the chapter starts
    game.kicker = game.guide ? '' : placeName(game.wingN) + (snack ? ` · ${snack.icon} ${snack.name}: ${snack.gain}` : '');   // shown over the ROOM banner (the guided room's prompt sits there)
    game.titleBanner = special ? special.title.toUpperCase() : null;   // a special room announces itself by name
    banner(game.titleBanner || `ROOM ${n}/${roomsIn(game.wingN)}`, special ? special.line : isSurvive() ? `SURVIVE ${SURVIVE_SECONDS} s: stay alive, no need to clear the room${door && kind === 'normal' && n > 1 ? ' · ' + door.replace(/:.*/, '') : ''}` : evSub || sub);
    if (isSurvive() && !tipSeen('survive-room')) { markTip('survive-room'); tipLater(1800, () => { if (game.state === 'playing' && isSurvive()) toast('⏱️ Survive rooms: the timer ends the room. Dodge, throw, stay alive.', 3600, true); }); }
  } else banner(`WAVE ${n}`, n % 5 === 0 ? 'A boss approaches…' : '');
  sound.setIntensity(1); sound.setMuffled(false);
  game.state = 'playing';
  showScreen(null);
  document.body.classList.toggle('guiding', !!game.guide);
  const pages = PAGES_ON && !game.noPages ? pagesDue({ story: isStory(), wing: game.wingN, guide: !!game.guide, boss: game.diff?.kind === 'boss', special: !!special, back, mechanic: isStory() ? wingDef().mechanic ?? chapterFor(game.wingN).mechanic : null, seen: tips.seen }) : null;
  if (pages) showPages(pages, 'room', flushFreePerks); else flushFreePerks();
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
  fade(s, dt); sound.setNoise(s.n);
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

/** The timer ran out (or a special room was won): whatever is left vanishes in a SHHH-style wave (no score), then the room clears. */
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

/** The room's takings, once: clear bonus, fines and, in a boss room, the chapter itself, saved at once. Quitting during the banner or
 *  The Ghostwriter's last scene (which calls this as it starts) must not lose it. */
function settleRoom() {
  if (game.settled) return game.settled;
  const bonus = Math.round((250 * game.wave + (game.noHitWave ? 500 : 0)) * stats.scoreMult);
  game.score += bonus;
  // Fines for the clear: story rooms pay by room type; endless pays more every 5 waves and for bosses.
  const won = mech.specialDone?.();   // a special room won after a Rare door (which already gives the better pick) pays double instead
  const fine = isStory() ? Math.round(doorReward(game.wingN, game.wave, game.door) * stats.fineMult * (game.event?.caught ? THIEF.fineMult : 1) * (won && game.door === 'rare' ? 2 : 1)) : 1 + Math.floor(game.wave / 5) + (game.wave % 5 === 0 ? 15 : 0);
  game.fines += fine;
  if (game.event?.kind === 'drop') for (let i = pickups.length - 1; i >= 0; i--) if (pickups[i].type === 'goldbook') pickups.splice(i, 1);   // books still on the floor don't count
  const wingDone = isStory() && game.wave >= bossRoom(game.wingN);
  if (wingDone) endSavedRun();
  const noisePay = wingDone ? bankNoise() : 0;   // clearing the wing banks the pot
  game.wingCleared = wingDone;
  game.firstClear = wingDone && !tester.on && !progress.cleared.includes(game.wingN);   // before it is banked: the card in the back of a finished book comes once
  if (wingDone) bankRun('c'); else bankSoFar();
  return (game.settled = { bonus, fine, wingDone, noisePay });
}

function waveCleared() {
  lookCleared();
  mech.roomEnd?.(true);
  lib.roomCleared();
  const { bonus, fine, wingDone, noisePay } = settleRoom();
  const won = mech.specialDone?.();
  if (won && game.door !== 'rare') game.rarePick = true;
  const word = mech.wonWord?.();
  if (word) { game.bannerT = 0; bannerQueue.length = 0; }
  banner(word || (wingDone ? 'CHAPTER CLEARED!' : isStory() ? 'ROOM CLEARED!' : 'WAVE CLEARED!'), `${won ? (game.door === 'rare' ? 'Double fines · ' : 'A better pick · ') : ''}${isStory() ? '' : `+${bonus.toLocaleString()} · `}+${fine} 🪙 fines${noisePay ? ` · +${noisePay} noise bonus banked` : ''}${game.noHitWave ? ' · flawless!' : ''}`);
  // Heal-or-heart (v1.27.0): replaces the Reading break and Patched Coat's heart. The story boss room ends the wing, so nothing is offered there.
  game.healPick = healPickDue({ story: isStory(), wave: game.wave, isElite: isStory() && game.wave === eliteRoom(game.wingN), wingEnd: wingDone, coat: game.flags.coat, door: game.door });
  if (isStory() && game.door === 'mystery') resolveMystery();
  if (isStory() && game.door === 'rare') game.rarePick = true;   // v1.14.1: the next perk pick is the Rare pick
  if (!sound.finish()) sound.play('wave');
  courierEvent(courier, 'cheer', { x: player.x, y: player.y }, settings.motion);
  lib.note('cheer');
  for (const h of hazards) burst(h.x, h.y, 3, ['#ff6b6b', '#fff'], 60, 0.3);
  hazards.length = 0; rings.length = 0; stamps.length = 0; puddles.length = 0;
  game.state = 'waveclear';
  game.clearT = wingDone ? 2.6 : 1.8;
  // Vacuum up leftover pickups for convenience.
  for (const p of pickups) p.magnet = true;
}

/** A door's words. Where the Mystery Shelf can't give a cursed book yet, it doesn't say it might. */
function doorText(d) {
  if (d?.id !== 'mystery' || !noCursedPrize(game.mode, game.wingN, progress.cleared)) return d;
  return { ...d, line: 'Same room · a bonus perk', gain: 'A bonus perk', banner: '🎲 Mystery Shelf: a bonus perk' };
}

/** Mystery Shelf prize: 50% a cursed book you don't own (offered: take it or walk away), otherwise a bonus perk pick before the normal one. */
function resolveMystery() {
  const prize = mysteryPrize(game.seed, game.wingN, game.wave, game.owned, { banned: game.banished, lights: settings.lights, reroll: game.flags.tote, noCursed: noCursedPrize(game.mode, game.wingN, progress.cleared) });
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
  setText(title, rare ? `Room ${game.wave}/${roomsIn(game.wingN)} cleared — 💰 Rare choice: one extra card` : bonus ? (bonusSrc === 'drop' ? '✨ Book drop' : '🎲 Mystery prize') + `: bonus perk (${prog.n} of ${prog.total})` : second ? `Room ${game.wave} cleared — your normal perk (${prog.n} of ${prog.total})` : isStory() ? `Room ${game.wave}/${roomsIn(game.wingN)} cleared — choose a perk` : `Wave ${game.wave} cleared — choose a perk`);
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
    { icon: 'heart', name: 'Full heal', kw: 'Survival', gain: `Hearts ${player.hp}/${stats.maxHp} → ${stats.maxHp}/${stats.maxHp}`, take: () => { player.hp = stats.maxHp; } },
    { icon: 'heartplus', name: '+1 max heart', kw: 'Survival', gain: `Max hearts ${stats.maxHp} → ${stats.maxHp + 1}`, take: () => { stats.maxHp += 1; player.hp += 1; } },
  ];
  opts.forEach((o, i) => {
    const wrap = document.createElement('div'); wrap.className = 'card-wrap';
    const b = document.createElement('button'); b.className = 'card heal';
    b.innerHTML = '<span class="key"></span><span class="pic"><span class="icon"></span></span><span class="kw"></span><strong></strong><span class="gain"></span>';
    b.querySelector('.key').textContent = String(i + 1);
    b.querySelector('.icon').innerHTML = icon(o.icon);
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
  setText(title, `🎒 Head Start: choose your first perk${n > 1 ? ` (${n - game.headLeft + 1} of ${n})` : ''}`);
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
  setText(title, '🎲 Mystery prize: a cursed book');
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
const MAP_KIND = { boss: 'the boss', elite: 'an elite room', normal: 'a normal room' };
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
  $('#doorsTitle').textContent = `Room ${game.wave}/${roomsIn(game.wingN)} cleared — ${offer.length > 1 ? 'choose your next door' : 'the next door'}`;
  // The Map Room (library): the doors behind the room being picked. Seeded like the offers, so it is what will be shown; only a
  // Break Room can still turn into The Stacks (you are at full health by then). It takes the place of the line under the heading.
  const map = mapLine(stepsOf(progress, 'map'), doorOffer(game.seed, game.wingN, game.wave + 1, { fewRest: game.flags.tote }).map((x) => DOORS[x].name),
    game.wave + 3 <= roomsIn(game.wingN) ? MAP_KIND[roomKind(game.wingN, game.wave + 3)] : '');
  $('#doorMap').textContent = map; $('#doorMap').hidden = !map;
  offer.forEach((id, i) => {
    const d = DOORS[id];
    const b = document.createElement('button');
    b.className = `door ${d.fixed ? 'fixed' : id}`;
    b.dataset.door = id;
    b.innerHTML = '<span class="key"></span><span class="icon"></span><strong></strong><span class="line"></span>';
    b.querySelector('.key').textContent = String(i + 1);
    b.querySelector('.icon').innerHTML = icon(d.id);
    b.querySelector('strong').textContent = d.name;
    b.querySelector('.line').textContent = doorLine(doorText(d), d.fixed ? null : specialAt(game.wingN, game.wave + 1));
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
  if (auto) toast(doorText(d).banner, 2600);
  // Break Room: a heart back on entering (never above max).
  if (d.heal && player.hp < stats.maxHp) {
    player.hp = Math.min(stats.maxHp, player.hp + d.heal);
    floatText(player.x, player.y - 24, `+${d.heal} ♥ Break Room`, '#ff6b81', 13, 1.4);
  }
}

const KIND_LABEL = { combo: 'Unlocked' };

const codexTip = () => { if (!tipSeen('codex')) setTimeout(() => { if (game.state === 'gameover' || tipSeen('codex')) return; markTip('codex'); toast(TIPS.codex); }, 1700); };

/** Take an upgrade by any route: a perk reaching 3/3 brings its Masterwork with it (takeUpgrade), with its toast and Codex entry. */
function take(u) {
  game.picks.push(u.id);
  const m = takeUpgrade(u, game.owned, stats, player);
  syncLook();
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
function rollOpts(extra = {}) { return { lights: settings.lights, banned: game.banished, ...(noCursedDeal(game.mode, game.wingN) ? { noCursed: true } : {}), ...(game.flags.brace ? { weightMult: braceWeight } : {}), ...extra }; }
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
  startCardLoops();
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
  toast(`✕ ${u.name}: not again this shift`);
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
  b.dataset.perk = u.id;
  // Picture first (docs/style-menus.md): the picture or, for a card that changes no look, its icon; a keyword tag, the name, the gain, ONE goal line, level dots.
  b.innerHTML = '<span class="key"></span><span class="stamp"></span><span class="pic"></span><span class="kw"></span><strong></strong><span class="why"></span><span class="gain"></span><span class="hint"></span><span class="lvl"></span>';
  b.querySelector('.key').textContent = String(i + 1);
  b.querySelector('.pic').appendChild(iconEl(u));   // card-loops.js puts the moving picture here when the card has one
  b.style.setProperty('--pc', PERK_COLOR[u.id] || PERK_COLOR[u.requires?.[0]] || '');
  setText(b.querySelector('.stamp'), u.id === game.rareId && mode === '' ? '💰 Rare choice' : (KIND_LABEL[u.kind] || ''));
  if (u.id === game.rareId && mode === '') { b.classList.add('rare'); b.dataset.rare = '1'; }
  b.querySelector('strong').textContent = u.name;
  b.querySelector('.kw').textContent = tagOf(u);
  b.querySelector('.gain').textContent = u.kind === 'cursed' ? gainText(u, stats, player).join(' · ') : quickGain(u, game.owned);
  const goal = goalLine(u, game.owned), hint = b.querySelector('.hint');
  hint.textContent = goal.text; hint.classList.add(goal.kind || 'none');
  if (goal.kind === 'combo' || goal.kind === 'effect') hint.classList.add('ready');
  setText(b.querySelector('.why'), specialReason(u, game.owned));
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
    x.append('✕ Banish', cap('not again this shift'));
    x.title = `${u.name}: not again this shift`;
    x.addEventListener('click', () => banishCard(wrap, u));
    wrap.appendChild(x);
  } else {
    const slot = document.createElement('span'); slot.className = 'banish-slot'; slot.setAttribute('aria-hidden', 'true'); wrap.appendChild(slot);
  }
  return wrap;
}

// ---- Free perks (Head Start, Mystery Shelf cursed book): a small card for ~3 s, never blocks play ----
let freeTimer = 0, freeEl = null;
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
  el.querySelector('.fp-icon').innerHTML = upgradeIcon(byId(f.id));
  el.querySelector('strong').textContent = f.name;
  el.querySelector('.fp-gain').textContent = f.gain;
  el.addEventListener('click', (e) => { e.stopPropagation(); showNextFree(); }); onTouch(el, showNextFree);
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

$('#btnRenew').addEventListener('click', () => {
  if (!(game.renews > 0) || game.state !== 'upgrade' || !cardsArmed()) return;
  game.renews--;
  sound.play('pickup');
  renderCards(rollUpgrades(rng, game.owned, cardCount(), rollOpts()));
  $('#cards button').focus();
});

/** Library Codex: every combo and Masterwork, found or still a mystery. */
function renderCodex() {
  renderCodexBooks(codex);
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
      const ic = document.createElement('span'); ic.className = 'icon'; if (has) ic.innerHTML = upgradeIcon(u); else ic.textContent = '?';
      const body = document.createElement('div');
      const name = document.createElement('strong'); name.textContent = has ? u.name : '???';
      const how = document.createElement('small');
      setText(how, has ? u.desc
        : kind === 'combo' ? `Recipe: ${u.requires.map((r) => `${byId(r).icon} ${byId(r).name}`).join(' + ')}` : `Take ${byId(u.requires[0]).name} to 3/3`);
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
  if (pagesOpen()) return closePages();   // Start or Escape on "How this book works"
  if (game.state !== 'paused') return;
  game.state = 'playing';
  game.timeScale = Math.min(game.timeScale, RESUME_SCALE);
  sound.setMuffled(false);
  showScreen(null);
}

function die() {
  mech.roomEnd?.(false);
  game.state = 'dying';
  game.deathT = 1.8;
  game.timeScale = 0.25;
  sound.play('death');
  sound.setIntensity(0);
  burst(player.x, player.y, 60, ['#2bb3a3', '#f1c27d', '#fff'], 260, 1.2);
  addLight(player.x, player.y, 300, 1.2, null, true);
  shake(1);
}

fxBind({ shake });
Object.assign(sim, { doShhh, spawnBook, critChance, damageEnemy, killEnemy, onBookHit, nearestEnemy, rollOpts, cardsArmed: () => cardsArmed(), hurtPlayer, banner, tickStatus, metrics: () => sm, discover: (id) => { if (!codex.seen.has(id)) { codex.seen.add(id); saveCodex(); } } });

// ======================================================================
// Update
// ======================================================================
function step(dt) {
  game.time += dt;
  if (game.freeze > 0) { game.freeze -= dt; return; }
  burstBudget.reset();
  if (game.state !== 'dying') game.timeScale = rampTime(game.timeScale, dt);
  const sdt = dt * game.timeScale;
  if (game.state === 'playing' || (game.state === 'waveclear' && !lib.newsUp() && !storyUp() && !covered())) game.playTime += dt;
  game.trauma = Math.max(0, game.trauma - dt * 1.5);
  game.flash = Math.max(0, game.flash - dt * 2.5);
  stepBossLine(dt);
  game.bannerT = Math.max(0, game.bannerT - dt);
  if (game.phaseTag) game.phaseTag.t -= dt;
  if (game.bannerT <= 0 && bannerQueue.length) { const [t, sb, sc, tp] = bannerQueue.shift(); banner(t, sb, sc, tp); }

  // A book's mechanic may stop the room (The Western's duel): no new monsters while `holdSpawns`, and nothing of theirs moves while `frozen`.
  const frozen = !!mech.frozen?.(), edt = frozen ? 0 : sdt;
  if (game.state === 'playing' && !mech.holdSpawns?.()) { if (!lib.hushed()) updateSpawning(sdt); updateEvent(sdt); }
  if (game.state !== 'dying') updatePlayer(sdt);
  lib.step(sdt);
  updateFlow(dt);
  if (!frozen) updateEnemies(sdt);
  updateStatusFx(edt);
  updateBooks(sdt);
  if (!frozen) { updateOrbiters(sdt); updateCats(sdt); updateHazards(sdt); updateRings(sdt); updateStamps(sdt); updateTethers(sdt); updatePuddles(sdt); }
  if (mech.step && game.state === 'playing') mech.step(sdt);
  updatePickups(sdt);
  updateParticles(sdt);

  if (game.comboT > 0) { game.comboT -= sdt; if (game.comboT <= 0) game.combo = 0; }
  game.ammoT += sdt;
  if (game.ammoT > 7) { game.ammoT = 0; game.ammo = pickBook(); }

  if (game.state === 'playing') updateGuide(sdt);
  if (game.state === 'playing' && isNoisy()) updateNoise(sdt);
  pageStep(sdt);
  if (game.state === 'playing' && mech.specialDone?.()) endSurvive();
  else if (game.state === 'playing' && isSurvive()) { game.surviveT -= sdt; if (game.surviveT <= 0 && mech.canFinish?.() !== false) endSurvive(); }
  else if (game.state === 'playing' && !game.guide && !spawnQueue.length && !telegraphs.length && !enemies.length && !thiefOpen(game.event) && !dropOpen(game.event) && mech.canFinish?.() !== false) waveCleared();
  if (game.state === 'waveclear') { game.clearT -= dt; if (game.clearT <= 0) (game.wingCleared ? endShift(() => (botDrive || !endsStory(wingDef()) ? showGameOver() : showEnding(showGameOver))) : showUpgrades()); }
  if (game.state === 'dying') { game.deathT -= dt; if (game.deathT <= 0) endShift(showGameOver); }
  actions.dash = actions.shhh = false;
}

/** A chapter is over, won or lost: anyone newly rescued is shown first. The bot goes straight on. */
// The result is banked and logged first: closing the app on that screen loses nothing. showGameOver() gets the same numbers back.
function endShift(next) { if (botDrive) next(); else if (!lib.newsUp() && !storyUp()) { bankRun(game.wingCleared ? 'c' : 'd'); releaseTouches(); lib.announce(() => cardThen(next)); } }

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
    const t = th && th.hp > 0 && Math.hypot(th.x - p.x, th.y - p.y) < rng && vis(th) && !enemies.some((e) => !e.under && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < THIEF_YIELD ** 2) ? th : aimVariant === 'today' ? nearestEnemy(p.x, p.y, rng) : chooseTarget(p, mech.targets ? enemies.concat(mech.targets()) : mech.aimable ? enemies.filter(mech.aimable) : enemies, rng, vis, aimVariant === 'open' ? null : autoTarget);
    autoTarget = t;
    if (t) {
      const L = aimVariant === 'all' ? leadPoint(t, p, stats.projSpeed) : t;
      p.aim = mech.aim ? mech.aim(p, L) : Math.atan2(L.y - p.y, L.x - p.x); firing = true;
      if (DEBUG) { p.autoAim = { n: (p.autoAim?.n || 0) + 1, ok: (p.autoAim?.ok ?? true) && (vis(t) || !enemies.some(vis)) }; } // QA only
    } else autoTarget = null;
  } else if (src === 'mouse') {
    p.aim = Math.atan2(mouse.y - p.y, mouse.x - p.x);
    firing = mouse.down;
  }
  if (pad.fire) firing = true;
  // auto-fire with auto-aim off keeps throwing in the last stick direction, but only once the stick has been deflected this run
  if (settings.autofire && enemies.length && (src !== 'none' || !touch.enabled || touch.aimed)) firing = true;
  if (game.state !== 'playing' || (mech.throwsOn && !mech.throwsOn()) || lib.hushed()) firing = false;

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
    sound.play('dash'); emit(p.x, p.y, 'dash');
    burst(p.x, p.y, 8, ['#9be7dc', '#fff'], 90, 0.3);
    courierEvent(courier, 'dash', { x: p.x, y: p.y }, settings.motion);
  }
  if (actions.shhh && game.state === 'playing') doShhh();

  if (p.dashT > 0) {
    p.dashT -= dt;
    p.vx = p.dx * stats.speed * 3.3; p.vy = p.dy * stats.speed * 3.3;
    if (settings.motion && (!p.trail.length || p.trail[p.trail.length - 1].life <= 0.15)) p.trail.push({ x: p.x, y: p.y, a: p.aim, life: 0.2 });   // v1.31.0: 4 fading copies over the dash (was 3), off with reduced motion
  } else {
    const k = 1 - Math.exp(-dt * 14), sp = stats.speed * (puddles.length ? puddleSlow(puddles, p.x, p.y, p.r) : 1) * (mech.playerSpeed ? mech.playerSpeed(p.x, p.y) : 1);   // Damp puddles slow walking by 30%, the room's mechanic may too (flooded stone: 40%) (a dash is not slowed; the two don't stack: the slower wins)
    p.vx = lerp(p.vx, mv.x * sp, k);
    p.vy = lerp(p.vy, mv.y * sp, k);
  }
  const px = p.x, py = p.y;
  p.x += p.vx * dt; p.y += p.vy * dt;
  // Against shelves and walls the player is a little slimmer than against enemies (9 vs 11 px),
  // and slides around a shelf corner they only clip by a few px instead of snagging on it.
  const walls = mech.playerWalls?.(p, px, py) || wallRects();   // The Unwritten: a DASH crosses holes
  if (p.dashT <= 0) for (const rect of walls) cornerAssist(p, { x: px, y: py }, PLAYER_WALL_R, rect, 8, 3);
  collideWorld(p, PLAYER_WALL_R, walls);
  stepCourier(courier, dt, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, aim: p.aim, moving: mv.x !== 0 || mv.y !== 0 }, settings.motion);
  for (let i = p.trail.length - 1; i >= 0; i--) if ((p.trail[i].life -= dt) <= 0) p.trail.splice(i, 1);

  p.fireT -= dt;
  if (stats.lastChapter && game.state === 'playing') { rl.lcT = (rl.lcT || 0) + dt; if (p.hp <= 1) rl.lcLow = (rl.lcLow || 0) + dt; }
  p.nookOn = stats.nook > 0 && nextToShelf(p);
  const rate = stats.fireRate * (stats.cliffhanger && p.hp <= 1 ? 1.5 : 1) * (p.rapidT > 0 ? 2 : 1) * (p.nookOn ? 1 + stats.nook : 1);
  if (firing && p.fireT <= 0) { p.fireT = 1 / rate; if (!mech.throw?.(p) && !lib.tryThrow(p.aim)) fire(); }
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
  return books[books.length - 1];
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
  lib.note('threw');
  if (DEBUG) p.lastThrow = { aim: p.aim }; // QA only
  // Trilogy (v1.16.3): the books of one throw fly side by side, parallel to the aim, in a centred row
  // (perpendicular offset), not fanned out. A book whose offset spot is inside a shelf starts on the centre line.
  const px = -Math.sin(p.aim), py = Math.cos(p.aim);
  const group = { n, hit: 0 };   // the straight books of this throw (Trilogy's "all three hit")
  for (let i = 0; i < n; i++) {
    const a = p.aim + (Math.random() - 0.5) * 0.04, side = (i - (n - 1) / 2) * BOOK_GAP;
    let x = p.x + Math.cos(a) * 14 + px * side, y = p.y + Math.sin(a) * 14 + py * side;
    if (side && isSolidPx(arena.solid, x, y)) { x = p.x + Math.cos(a) * 14; y = p.y + Math.sin(a) * 14; }
    const bk = spawnBook(x, y, a, i > 0 ? { share: trilogyShare(i) } : undefined);   // v1.23.0: Trilogy's extra books hit for TRILOGY_SHARE
    if (bk) lookThrown(bk, group);
  }
  // Trilogy level 2 (was Margin Notes): two books off at an angle. They never home and are skipped first at the book cap.
  if (stats.marginLvl) for (const off of MARGIN_SIDE) { marginBook(p, p.aim + off); marginBook(p, p.aim - off); }
  // Complete Saga: a fan of 7 every Nth throw
  if (stats.sagaEvery && p.throws % stats.sagaEvery === 0) {
    for (let i = 0; i < 7; i++) spawnBook(p.x, p.y, p.aim + (i - 3) * 0.16, { color: PLAYER.saga, bonus: true });
  }
  sound.play('throw'); emit(p.x, p.y, 'throw');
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
  if (lookZap(from)) hideHitFx();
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
  lookPop(x, y);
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

/** SHHH! tapped before it is ready: say why, cost nothing. */
function shhhNope(noisy) {
  floatText(player.x, player.y - 26, noisy ? 'Needs noise' : 'Not ready yet', '#d9c6ff', 14, 0.9);
  btnShhh.classList.remove('nope'); void btnShhh.offsetWidth; btnShhh.classList.add('nope');
}
function doShhh() {
  // Endless and the guided room: a recharge timer. Story: no timer, it needs noise, grows with it, and banks the pot.
  const p = player, noisy = isNoisy();
  if (mech.shhh?.()) return;
  if (!shhhReady()) return shhhNope(noisy);
  if (!noisy) p.shhhT = stats.shhhCd;
  const pw = noisy ? shhhPower(game.noise.n, shhhNeed(stats.shhhCd)) : { reach: 1, stun: 1, dmg: 1, riot: false };
  const R = stats.shhhRadius * pw.reach;
  rings.push({ x: p.x, y: p.y, r: 8, max: R, speed: 700, friendly: true, life: 1 });
  for (const e of enemies) {
    if (e.type === 'boss') BOSSES[e.bossKind]?.shushed?.(e);   // heard anywhere in the room
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1;
    if (d < R + e.r && !e.rooted) {
      const kb = e.type === 'boss' ? 60 : 420;
      e.vx += (dx / d) * kb; e.vy += (dy / d) * kb;
      e.stun = (e.type === 'boss' ? 0.4 : 1.5) * stats.shhhStun * pw.stun;
      damageEnemy(e, pw.dmg, 0, 0, false, 'shhh');
    } else if (e.rooted && d < R + e.r) damageEnemy(e, pw.dmg, 0, 0, false, 'shhh');
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    if (Math.hypot(h.x - p.x, h.y - p.y) < R) {
      burst(h.x, h.y, 4, ['#ff6b6b', '#fff'], 80, 0.3); hazards.splice(i, 1);
      if (pw.riot && !mech.calm?.()) spawnBook(h.x, h.y, Math.atan2(h.y - p.y, h.x - p.x), { bonus: true });   // Riot: their pages become your books (inside MAX_BOOKS)
    }
  }
  floatText(p.x, p.y - 26, 'SHHH!', '#9be7dc', pw.riot ? 34 : 22, 1);
  lib.note('shushed');
  sound.play('shhh'); emit(p.x, p.y, 'shhh');
  shake(0.35);
  addLight(p.x, p.y, R * 1.4, 0.5, '#9be7dc');
  if (!noisy) return;
  const coins = bankNoise();   // after the blast, so its own kills are in the pot
  if (coins) floatText(p.x, p.y - (pw.riot ? 68 : 52), `Banked +${coins} 🪙`, '#ffd54a', 18, 1.4);
  game.noise.n = 0; game.noise.shushes++; game.shushReady = false;
}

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
/** Everything that hurts without a tap of yours. It waits while the room's mechanic says calm(). */
const BY_ITSELF = new Set(['throw', 'crit', 'orbit', 'cat', 'burst', 'splash', 'ink', 'zap', 'pop', 'dash', 'stamp']);
function damageEnemy(e, dmg, kx, ky, crit, src = 'other', indirect = false) {
  if (e.dead) return false;
  if (BY_ITSELF.has(src) && mech.calm?.()) return true;   // "Don't wake it": only what you do on purpose hurts
  if (e.under) return false;   // a submerged Ink Eel can't be hurt by anything (books, orbit, cat, ink, SHHH)
  if (e.trans > 0) { bossImmune(e); return false; }   // boss is mid-transformation
  if (game.mode === 'story') {   // a weak perk family's own damage (src/story.js); before the clamp, so no duel is skipped
    const trick = indirect || stats.homing > 0;
    dmg *= e.type === 'boss' ? bossFamilyMult(e.bossKind, game.owned, src, trick) : familyMult(ROOM_FAMILY, game.owned, src, trick);
  }
  if (e.clamp) { dmg = e.clamp(dmg, src); if (!(dmg > 0)) return true; }   // The Fastest Pen: no hit skips one of his duels
  if (e.ward?.(src)) return true;   // Mort Script: nothing of yours hurts him, only The Quiet One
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
  if (e.dmgMult !== undefined) dmg *= e.dmgMult;   // a boss's weak (or hard) moment: a stranded eel, a sleeping editor
  addDealt(rl, src, dmg < e.hp ? dmg : e.hp);   // effective damage: overkill is not counted
  if (e.type === 'boss') { const b = rl.bossDealt || (rl.bossDealt = {}); b[src] = (b[src] || 0) + Math.min(dmg, e.hp); }   // balance bot: boss damage by source
  e.hp -= dmg;
  e.flash = 0.09;
  mech.hit?.(e, dmg, src);
  if (!quiet) hitFx(e.x, e.y);
  const kbScale = e.type === 'boss' ? 0.05 : e.type === 'golem' ? 0.3 : 1;
  e.vx += kx * kbScale; e.vy += ky * kbScale;
  if (!quiet) sound.play(crit ? 'crit' : 'hit', e.type === 'boss' ? 0.6 : 1);
  // Hit-stop on the boss sells impact, but chained on every hit it slowed late fights to ~0.4x speed.
  // Budget: only crits / big hits, and at most one micro-freeze per 0.3s of game time.
  if (e.type === 'boss' && (crit || dmg >= stats.damage * 3) && game.time - (game.lastBossStop || -1) > 0.3) {
    game.lastBossStop = game.time;
    game.freeze = Math.max(game.freeze, 0.012);
  }
  if (e.hp <= 0 && !(e.type === 'boss' && BOSSES[e.bossKind]?.fall?.(e, src))) killEnemy(e, src);
  return false;
}

function killEnemy(e, src = 'other') {
  e.dead = true;
  mech.kill?.(e, src); emit(e.x, e.y, 'kill');
  if (src !== 'cleanup') { lib.killed(e); lookKilled(e); }
  sm.kills++; if (isStatusSource(src)) { sm.statusKillsSec++; if (src === 'ink') sm.inkKills++; }
  if (e.type === 'boss') rl.bossKills.push(Math.round(game.waveT * 10) / 10);   // run log: seconds from room start to boss kill
  if (isNoisy() && src !== 'cleanup' && src !== 'duel') onKill(game.noise, killCost(e), { elite: !!e.elite });
  game.kills++;
  game.combo++;
  game.comboT = 2.5;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
  const gained = Math.round(e.score * comboMult() * stats.scoreMult);
  game.score += gained;
  const burstColors = e.type === 'boss' ? ['#6c3cff', '#b48cff', '#fff'] : BURST[e.type] || MONSTERS[e.type].burst;
  burst(e.x, e.y, e.type === 'boss' ? 90 : 16, burstColors, e.type === 'boss' ? 360 : 170, e.type === 'boss' ? 1.4 : 0.6);
  pages(e.x, e.y, e.type === 'boss' ? 40 : 3);
  addLight(e.x, e.y, e.r * 5, 0.35, burstColors[0]);
  sound.play('kill', 1 + Math.min(game.combo, 20) * 0.03);
  if (game.combo > 0 && game.combo % 10 === 0) floatText(player.x, player.y - 34, `${game.combo} STREAK!`, '#ffd54a', 18, 1.1);
  // Pop-up Book / Indelible: only kills NOT caused by ink, zaps or pops start them (one Grand Finale round: popGen 1 -> one more pop)
  if (mech.calm?.()) { /* no pops, no ink splashes */ }
  else if (stats.popRadius && (!isStatusSource(src) || (src === 'pop' && stats.finale && popGen === 1))) popAt(e.x, e.y, src === 'pop' ? 1 : 0);
  if (!mech.calm?.() && stats.indelible && e.inkT > 0 && e.inkGen === 0 && !isStatusSource(src)) inkSplash(e);
  if (e.type === 'coin') { game.fines += 1; }
  // From wing 4, elites burst into a ring of pages as they go down: don't stand on them.
  if (e.elite && game.diff && game.diff.deathBurst && game.state === 'playing' && src !== 'duel') { setHazPat('page:elite-burst'); radial(e.x, e.y, game.diff.deathBurst, 120, Math.random() * TAU); }
  if (e.edition && game.state === 'playing' && src !== 'cleanup' && src !== 'duel') editionDeath(e);   // (debug killAll must not spawn copies / stamps)
  if (e.type === 'golem' && src === 'duel') { game.fines += 4; floatText(e.x, e.y - 12, '+4 🪙', '#ffd54a', 12, 0.7); }   // its coins, paid at once
  else if (e.type === 'golem') {
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; const c = makeEnemy('coin', e.x + Math.cos(a) * 14, e.y + Math.sin(a) * 14); c.vx = Math.cos(a) * 200; c.vy = Math.sin(a) * 200; }
    shake(0.3);
  }
  if (e.type === 'boss') {
    fellAuthor(e);
    game.boss = null;
    game.timeScale = 0.2; game.freeze = 0.15;
    shake(1); game.flash = 0.6;
    sound.play('explode'); sound.setIntensity(1);
    hazards.length = 0;
    if (isStory()) { if (!endsStory(wingDef())) banner('AUTHOR DEFEATED', `${e.name} has been… shelved.`); }   // the last one falls without a word
    else { banner('AUTHOR DEFEATED', `${e.name} has been… shelved. +1 Reroll`); game.renews = (game.renews || 0) + 1; }
    pickups.push({ type: 'heart', x: e.x, y: e.y, t: 0, life: 20 });
  }
  // Drops
  if (e.type !== 'worm' || Math.random() < 0.3) {
    const r = Math.random();
    if (r < 0.035 && player.hp < stats.maxHp) pickups.push({ type: 'heart', ...dropSpot(e.x, e.y), t: 0, life: 10 });
    else if (r < 0.06) pickups.push({ type: 'coffee', ...dropSpot(e.x, e.y), t: 0, life: 10 });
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
      for (const en of enemies) if (!en.dead && !en.under && en.type !== 'boss' && inStamp(s, en.x, en.y)) damageEnemy(en, stats.damage, 0, 0, false, 'stamp');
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
  if (p.inv > 0 || p.dashT > 0 || game.state !== 'playing' || spared(game.boss, game.time)) return;
  if (game.guide && p.hp <= 1) {   // guided room: you can't lose here, you just get a breather
    p.inv = 1.6; shake(0.3); sound.play('hurt'); floatText(p.x, p.y - 28, 'Careful!', '#ffd54a', 16, 1);
    const dx = p.x - sx, dy = p.y - sy, d = Math.hypot(dx, dy) || 1; p.vx += (dx / d) * 380; p.vy += (dy / d) * 380;
    return;
  }
  p.hp -= 1; addTaken(rl, src); game.lastHit = src; game.lastHitElite = elite; game.lastHitBoss = game.boss?.name || '';
  mech.hurt?.(src);
  buzz(p.hp <= 0 ? [60, 40, 120] : 35);
  p.inv = stats.iframes;
  game.noHitWave = false;
  if (isNoisy()) { const drop = Math.round(onHit(game.noise)); if (drop) floatText(p.x, p.y - 30, `Dropped ${drop} 🪙`, '#ffd54a', 15, 1); }
  game.combo = 0; game.comboT = 0;
  const dx = p.x - sx, dy = p.y - sy, d = Math.hypot(dx, dy) || 1;
  p.vx += (dx / d) * 380; p.vy += (dy / d) * 380;
  shake(0.6); game.flash = 0.5; game.freeze = 0.06;   // v1.31.0: 60 ms freeze (was 70) + the courier's flinch
  courierEvent(courier, 'hurt', { aim: p.aim }, settings.motion);
  lib.note('hurt');
  sound.play('hurt');
  burst(p.x, p.y, 18, ['#ff6b6b', '#fff'], 200, 0.5);
  const revived = p.hp <= 0 && p.revives > 0;
  if (isStory()) { if (p.hp <= 0 && !revived) endSavedRun(); else saveHit(revived ? Math.min(2, stats.maxHp) : p.hp, p.revives - (revived ? 1 : 0), revived); }
  if (revived) {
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
  lookWall(b, x, y);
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
        lookBounce(b);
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
        if (e.hits ? e.hits(b) : (e.x - b.x) ** 2 + (e.y - b.y) ** 2 < rr * rr) {   // e.hits: a boss drawn bigger than a circle
          b.hit.add(e);
          if (e.ward) { e.ward('throw', b); break; }   // books bounce off him
          const crit = Math.random() < critChance();
          const base = stats.damage * b.dmgMult * (b.share ?? 1) * b.fall * lastChapterMult();
          const dmg = crit ? base * stats.critMult : base;
          const s = Math.hypot(b.vx, b.vy) || 1;
          const blocked = damageEnemy(e, dmg, (b.vx / s) * 160, (b.vy / s) * 160, crit, crit ? 'crit' : 'throw', !!b.indirect);   // b.indirect: bounced or pierced already (Hardback only yields to a direct hit)
          if (!blocked) {
            if (lookBookHit(b, e, crit)) hideHitFx();   // the look draws this hit in place of the ring and scraps
            onBookHit(e, base, 'throw');
          }
          b.hitAny = true;
          if (!b.bonus || particles.length < 110) burst(b.x, b.y, 5, [b.color, '#fff'], 120, 0.3);   // side/rear/fan books skip hit sparks in a busy screen
          if (crit && stats.critBurst) inkBurst(e.x, e.y, stats.critBurst, stats.damage, '#7a5cff', 'splash');
          if (b.pierce > 0) {
            b.pierce--; b.indirect = true; b.fall = afterStep(b.fall, b);   // each pierce hits softer (the giant Tome keeps full damage)
            if (!blocked && lookPierce(b, e)) hideHitFx();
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

const ORBIT_BLOCK_REST = 2.5;   // Catalogue: an orbiting book that stopped a page rests this long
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
Object.assign(hooks, { releaseTouches, closeBuildPop, playerSaves, updateFirstHint, startRun, endGuide, renderCodex, resume, clearWorld, hideFreePerk, renderBuild, bossFell: settleRoom });
initScreens();

// ======================================================================
// Main loop (fixed 120 Hz simulation, render every animation frame)
// ======================================================================
const STEP = 1 / 120;
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (debugFreeze || botDrive) entranceStop();
  if (debugFreeze) { last = now; render(); return; } // debug: simulation frozen, still drawing (art screenshots)
  if (botDrive) { last = now; return; } // balance bot steps the simulation itself, faster than real time
  const dt = Math.min(0.1, (now - last) / 1000);
  if (!DPR_OVERRIDE && !DEBUG && slow.frame((now - last) / 1000, game.state === 'playing' || game.state === 'waveclear')) resize();   // drawn again below, so no flicker
  last = now;
  setFps(lerp(fps, 1 / Math.max(dt, 1e-3), 0.05));
  const p0 = PERF ? performance.now() : 0;   // ?perf=1 only: JS time of the simulation and of render()
  if (PERF) stressUpdate(dt);
  pollGamepad();
  if (game.state === 'playing' || game.state === 'waveclear' || game.state === 'dying') {
    acc += dt * (entranceOn() ? entranceRate(dt, actions.dash || actions.shhh) : lookRate(dt));   // a boss arriving, the slow look moments: the same steps, later
    while (acc >= STEP && !entranceOn()) { acc -= STEP; step(STEP); }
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
  setText(bar, `🔄 New version v${live.version} (${live.commit}) — tap to update`);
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
  window.__overdue = { sound, authorProps,
    startSpecial: (id, tier = 1) => {   // 2.1: a special room in its chapter (tier 1 = chapter 2, 2 = chapter 4)
      const mod = SPECIALS.find((m) => m.id === id), wing = mod && bookById(mod.book).main[tier === 2 ? 3 : 1];
      if (!wing) return false;
      startRun('story', wing, { noGuide: true, dropOk: true });
      startWave(specialRoom(wing));
      return true;
    },
    redrawNotice, ending: (o) => showEnding(() => {}, o), bookCard: (id) => showCard(cardOf({ cleared: bookById(id).main }, id)), hudRightTop: () => hudRightTop(), hudSeen: () => hudSeen(), get special() { return specialState(); }, clearSpot: (x, y) => clearSpot(x, y, HELP),
    startAuthor: (kind, wing = 1, room) => {   // 2.1: any rogue author in any room
      startRun('story', wing, { noGuide: true, dropOk: true });
      const k = forceAuthor(kind);
      startWave(room ?? roomsIn(game.wingN));
      spawnQueue.length = 0; telegraphs.length = 0; spawnQueue.push({ type: 'boss', t: 0.2 });
      return k;
    },
    lib: lib.debug, game, get bg() { return bg; }, get arena() { return arena; }, get tester() { return tester; }, get cats() { return cats; }, grid: () => `${COLS}x${ROWS}`, get player() { return player; }, get rings() { return rings; }, get stamps() { return stamps; }, stampR: STAMP.r, get puddles() { return puddles; }, puddleR: PUDDLE.r, tethers: () => enemies.filter((e) => e.lead && tethered(e)).map((e) => ({ e, ax: e.x, ay: e.y, bx: e.mate.x, by: e.mate.y })), HARDBACK, TETHER, damageEnemy, counts: () => ({ books: books.length, hazards: hazards.length, rings: rings.length, particles: particles.length, texts: texts.length, flashes: flashes.length, enemies: enemies.length }), get stats() { return stats; }, ghostStat, enemies, get content() { return content; },
    clearSpawns: () => { spawnQueue.length = 0; telegraphs.length = 0; },   // scripts/danger.mjs: a room with one kind only
    fire, orbiterPositions, consts: { STORY_ENEMY_SCALE, ORBIT_RADIUS, ORBIT_RING, ORBIT_SCALE, BOSS_TRANS, MARGIN_SIDE },   // QA only (v1.15.1 look & feel checks)
    get waterHunt() { return waterHunt; }, get holding() { return lookHolding(); }, get entrance() { return entranceOn(); }, poseEntrance, nameCard, toast, shhhReady, doShhh, get noisy() { return isNoisy(); }, noiseMeterShown, telegraphs, materialise, makeEnemy, freeze: (on) => { debugFreeze = !!on; }, startRun: (m, w, o = {}) => startRun(m, w, { noGuide: true, dropOk: true, ...o }), startWave, get guide() { return game.guide; }, tipsSeen: () => tips.seen.slice(), setSurviveT: (t) => { game.surviveT = t; }, killAll: () => { for (const e of [...enemies]) killEnemy(e, 'cleanup'); spawnQueue.length = 0; telegraphs.length = 0; },
    get progress() { return progress; }, setFines: (n) => { setProgress({ ...progress, fines: n }); saveProgress(); renderFineBadges(); },
    unlockAll: () => { setProgress(unlockEverything(progress)); saveProgress(); },

    get vineRoom() { return vineRoom(); },   // book 5: the vines (balance bot, QA)
    get gearRoom() { return gearRoom(); },   // book 6: the gears
    get inkRoom() { return inkRoom(); },   // book 7: the drawn floor
    get duel() { return duelRoom(); },   // book 4: the duel and the monsters (balance bot, QA)
    get quietRoom() { return quietRoom(); },   // book 3: The Quiet One and the floor monsters (balance bot, QA)
    noiseTide: tideState, inkEscape, useMechanic: (hooks) => { addMechanic('qa', hooks); qaMechanic = 'qa'; }, setTide: (t) => { game.tideT = t; game.tidePh = tidePhase(t).phase; },   // QA: jump to a point of the tide cycle (v1.30.0)
    bossStripX0, render, god: () => { player.hp = 999; stats.maxHp = 999; },
    grant: (id) => { if (!game.owned[id] || byId(id).kind !== 'master') take(byId(id)); },   // a Masterwork already granted by its 3/3 is not applied twice
    get statusMetrics() { return sm; }, get look() { return lookLead; }, bodyScale, thrownWears, cardCost, zaps, statusSprite, get runCounters() { return rl; }, get lastRun() { return game.lastRun; }, ui: () => ({ uiK, viewScale, dpr, W, H, UW, UH }), sharpness: (d) => { setView(d, viewScale, uiK, UW, UH); canvas.width = Math.round(parseFloat(stage.style.width) * d); canvas.height = Math.round(parseFloat(stage.style.height) * d); },
    showCards: (ids) => renderCards(ids.map(byId)),
    showHealPick, waveCleared, forceEvent, pickupsList: () => pickups, hazardsList: () => hazards, get page() { return pageSpot(); }, get event() { return game.event; },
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
    setProgress: (raw) => { setProgress(normalizeProgress(raw)); saveProgress(); }, setRenews: (n) => { game.renews = n; }, die: () => { player.hp = 1; player.inv = 0; hurtPlayer(player.x + 1, player.y); }, hurt: () => { player.inv = 0; hurtPlayer(player.x + 1, player.y); },
  };
}
