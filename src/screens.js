// DOM screens: menus, settings, Renovations shop, story map, backup codes, leaderboard, game over.
// Split out of main.js in v1.24.1 with no behaviour change. Game actions it needs (start a run, resume ...) come in through
// `hooks` (state.js), which main.js fills at boot, so this file never imports main.js.
import { forfeit } from './noise.js';
import { $, contentRect, short, vh, tips, markTip, game, sound, progress, saveProgress, tipSeen, tester, effUnlocked, toContent, stats, rl, saveTips, keys, DEBUG, settings, saveJSON, SETTINGS_KEY, freeQueue, makePlayer, backend, isStory, loadJSON, wingDef, touch, hooks, setProgress, setTips, setPlayer } from './state.js';
import { unlockedMenus, MENUS, newUnlocks, UNLOCK_FLAG, unlockToast, whatsNewAction, hasPlayed, whatsNewFlag, badgeFlag, WHATS_NEW } from './newplayer.js';
import { BUILD } from './version.js';
import { NEW_IN_1_15, NEW_IN_1_27, pips, byId, normalizeTips } from './upgrades.js';
import { bagUnlocked, RENOVATIONS, level, nextCost, renoText, canBuy, buy, strapCost, slots, buyStrap, buyKit, normalizeProgress, recordRun, unlockEverything, PROGRESS_KEY } from './meta.js';
import { KITS, kitById } from './kits.js';
import { roomsIn, actOf, WINGS, WINGS_PER_ACT, difficulty, eliteRoom, bossRoom } from './story.js';
import { clamp } from './util.js';
import { ACTS } from './themes.js';
import { editionName } from './editions.js';
import { buildRecord, normalizeRuns, RUN_KEY, pushRun, encodeStats } from './runlog.js';
import { BACKUP_KEYS, encodeBackup, decodeBackup, describeBackup } from './backup.js';

const SCREENS = ['title', 'howto', 'settings', 'leaderboard', 'upgrade', 'doors', 'pause', 'gameover', 'codex', 'story', 'shop', 'bag', 'backup'];
let settingsReturn = 'title', shopReturn = 'title', currentScreen = 'title';
export function showScreen(id) {
  if (id) hooks.releaseTouches();   // a menu opened: any finger still on the stick is no longer steering
  for (const s of SCREENS) $('#' + s).hidden = s !== id;
  if (id !== currentScreen) $('#whatsNew').hidden = true;   // v1.16.1: no screen change leaves the What's-new card drawn on top
  if (id !== currentScreen) $('#bagUnlock').hidden = true;
  currentScreen = id;
  hooks.closeBuildPop(); $('#nudge').hidden = true;
  document.body.classList.toggle('in-game', id === null);
  if (id === 'title') { renderFineBadges(); renderMenus(); }
  if (id) fitPinnedRow(document.getElementById(id));
}

/** The pinned bottom button row is never wider than the content column above it (the widest block on that screen); buttons wrap. */
const pinnedObservers = new WeakMap();
function fitPinnedRow(scr) {
  const row = scr?.querySelector(':scope > .menu.row:last-child');
  if (!row) return;
  const fit = () => {
    const w = Math.max(0, ...[...scr.children].filter((c) => c !== row && !c.hidden && c.offsetParent !== null).map((c) => contentRect(c).width));
    // 12em floor so a very narrow block can't squash the buttons into a column of slivers
    // Short screens (phones): the row is one compact line as wide as the screen; the column cap applies to taller screens only.
    const short = vh() <= 640;
    // Taller screens keep the column cap, unless the buttons would have to wrap: then the row grows to one line.
    const btns = [...row.children].filter((b) => !b.hidden && b.offsetParent !== null);
    const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
    const one = btns.reduce((a, b) => a + b.offsetWidth, 0) + gap * Math.max(0, btns.length - 1);
    // v1.26.3: when the one-line row is wider than the screen minus its side padding (long wing name, wide fonts), it wraps onto a second line instead of clipping
    const cs = getComputedStyle(scr);
    row.classList.remove('wrap');
    const room = scr.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const wrap = one > room - btns.length;   // offsetWidth rounds each button, so keep a pixel each in hand
    row.classList.toggle('wrap', wrap);
    const nowrap = !wrap && getComputedStyle(row).flexWrap === 'nowrap';
    // v1.12.1: the band itself is full width; the cap now only insets the buttons (--row-cap drives the row's side padding)
    if (w && !short) row.style.setProperty('--row-cap', `max(${Math.ceil(w)}px, 12em${nowrap ? `, ${Math.ceil(one)}px` : ''})`); else row.style.removeProperty('--row-cap');
  };
  fit();
  if (pinnedObservers.has(scr) || typeof ResizeObserver === 'undefined') return;
  const ro = new ResizeObserver(fit);
  ro.observe(scr);
  for (const c of scr.children) if (c !== row) ro.observe(c);
  pinnedObservers.set(scr, ro);
}

// ---- Menus appear as they're earned (v1.13.0): derived from saves, flags only in the tips store ----
let menusAnnounce = false;   // false at boot: a returning player is never greeted with "unlocked" toasts for old progress
function renderMenus() {
  const unlocked = unlockedMenus(hooks.playerSaves());
  for (const m of MENUS) { const el = document.querySelector(`#title [data-menu="${m.id}"]`); if (el) el.hidden = !unlocked[m.id]; }
  const fresh = newUnlocks(unlocked, tips.seen);
  for (const id of fresh) markTip(UNLOCK_FLAG[id]);
  if (menusAnnounce) fresh.forEach((id, i) => setTimeout(() => { if (game.state === 'title') toast(unlockToast(id), 3000); }, 350 + i * 3200));
  menusAnnounce = true;
  hooks.updateFirstHint();
  maybeWhatsNew();
  maybeBagUnlock(1400);
  const grid = document.querySelector('#title .menu-grid');
  if (grid) grid.classList.toggle('three', [...grid.children].filter((b) => !b.hidden).length % 2 === 1);
}

// ---- "What's new" card (v1.15.0): once, for big releases only, to returning players; a brand-new player just gets it stamped ----
function maybeWhatsNew() {
  const act = whatsNewAction({ seen: tips.seen, played: hasPlayed(hooks.playerSaves()) }, BUILD.version);
  if (!act) return;
  markTip(whatsNewFlag());
  if (act === 'stamp') { for (const id of [...NEW_IN_1_15, ...NEW_IN_1_27]) markTip(badgeFlag(id)); return; }   // fresh install: nothing is "new" to them

  $('#wnTitle').textContent = WHATS_NEW.title;
  $('#wnLines').replaceChildren(...WHATS_NEW.lines.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
  $('#btnWnOk').textContent = WHATS_NEW.button;
  setTimeout(() => {
    if (game.state !== 'title') return;
    // The backdrop stops above the title's version line so its 7-tap tester switch stays reachable.
    $('#whatsNew').hidden = false;
    const v = contentRect(document.querySelector('#title .version-label')), host = contentRect($('#whatsNew'));
    $('#whatsNew').style.setProperty('--wn-clear', `${Math.max(0, Math.ceil(host.bottom - v.top) + 2)}px`);
  }, 500);
}

// ---- Late fees UI: fines balance, Renovations shop, story wing select ----
export function renderFineBadges() {
  for (const el of document.querySelectorAll('.fine-balance')) el.textContent = `🪙 ${progress.fines.toLocaleString()} fines`;
  for (const el of document.querySelectorAll('.fine-count')) el.textContent = progress.fines ? `· ${progress.fines.toLocaleString()} fines` : '';
}

function renderShop() {
  renderFineBadges();
  for (const b of document.querySelectorAll('#shop .bag-btn')) b.hidden = !bagUnlocked(progress);
  const list = $('#shopList');
  list.textContent = '';
  for (const r of RENOVATIONS) {
    const lvl = level(progress, r.id), cost = nextCost(progress, r.id);
    const li = document.createElement('li');
    li.className = 'reno' + (lvl ? ' owned' : '');
    const ic = document.createElement('span'); ic.className = 'icon'; ic.textContent = r.icon;
    const body = document.createElement('div');
    const name = document.createElement('strong'); name.textContent = r.name;
    const gain = document.createElement('small'); gain.textContent = renoText(r, lvl);
    const lv = document.createElement('small'); lv.className = 'lvl'; lv.textContent = r.max > 1 ? `${pips(lvl, r.max)}  ${lvl}/${r.max}` : lvl ? 'Owned' : 'One-time';
    body.append(name, gain, lv);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'buy'; b.dataset.reno = r.id;
    b.textContent = cost === null ? '✓ Max' : `🪙 ${cost.toLocaleString()}`;
    b.disabled = cost === null || !canBuy(progress, r.id);
    if (cost !== null && !b.disabled) b.classList.add('affordable');
    b.addEventListener('click', () => {
      if (!canBuy(progress, r.id)) return;
      setProgress(buy(progress, r.id)); saveProgress();
      sound.play('upgrade'); toast(`${r.icon} ${r.name} ${level(progress, r.id) > 1 ? `level ${level(progress, r.id)}` : 'built'}!`);
      renderShop();
      const again = document.querySelector(`#shopList button[data-reno="${r.id}"]`);
      if (again && !again.disabled) again.focus();
    });
    li.append(ic, body, b);
    list.appendChild(li);
  }
}

// ---- Book Bag (v1.18.0): buy kits and straps (screen #bag), pack them on the story screen (#bagRow) ----
let bagReturn = 'shop';
function kitRow(opts) {
  const li = document.createElement('li');
  li.className = 'reno' + (opts.owned ? ' owned' : '');
  const ic = document.createElement('span'); ic.className = 'icon'; ic.textContent = opts.icon;
  const body = document.createElement('div');
  const name = document.createElement('strong'); name.textContent = opts.name;
  const gain = document.createElement('small'); gain.textContent = opts.gain;
  body.append(name, gain);
  if (opts.price) { const c = document.createElement('small'); c.className = 'cost-line'; c.textContent = `Cost: ${opts.price}`; body.append(c); }
  if (opts.story) { const t = document.createElement('small'); t.className = 'tag-story'; t.textContent = 'Story only'; body.append(t); }
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'buy'; b.dataset.kit = opts.id;
  b.textContent = opts.label; b.disabled = opts.disabled;
  if (!b.disabled && opts.affordable) b.classList.add('affordable');
  b.addEventListener('click', opts.onBuy);
  li.append(ic, body, b);
  return li;
}
function renderBag() {
  renderFineBadges();
  const list = $('#bagList');
  list.textContent = '';
  const sc = strapCost(progress), n = slots(progress);
  list.appendChild(kitRow({ id: 'strap', icon: '🎒', name: n === 1 ? 'Second Strap' : n === 2 ? 'Third Strap' : 'Straps', owned: n > 1,
    gain: n >= 3 ? 'All 3 kit slots unlocked' : `Pack ${n + 1} kits at once (now ${n})`, price: '', story: false,
    label: sc === null ? '✓ Max' : `🪙 ${sc.toLocaleString()}`, disabled: sc === null || progress.fines < sc, affordable: sc !== null && progress.fines >= sc,
    onBuy: () => { if (strapCost(progress) === null || progress.fines < strapCost(progress)) return; setProgress(buyStrap(progress)); saveProgress(); sound.play('upgrade'); toast(`🎒 Bag slot ${slots(progress)} unlocked!`); renderBag(); } }));
  for (const k of KITS) {
    const owned = !!progress.kits[k.id];
    list.appendChild(kitRow({ id: k.id, icon: k.icon, name: k.name, gain: k.gain, price: k.price, story: !!k.story, owned,
      label: owned ? '✓ Owned' : `🪙 ${k.cost.toLocaleString()}`, disabled: owned || progress.fines < k.cost, affordable: !owned && progress.fines >= k.cost,
      onBuy: () => { if (progress.kits[k.id] || progress.fines < k.cost) return; setProgress(buyKit(progress, k.id)); saveProgress(); sound.play('upgrade'); toast(`${k.icon} ${k.name} bought! Pack it on the story screen.`); renderBag(); } }));
  }
}
/** The story screen's bag row: one button per slot; tap a slot to cycle through the kits you own. */
function renderBagRow() {
  const row = $('#bagRow'), show = bagUnlocked(progress);
  row.hidden = !show;
  for (const b of document.querySelectorAll('.bag-btn')) b.hidden = !show;
  if (!show) return;
  const box = $('#bagSlots'); box.textContent = '';
  const owned = KITS.filter((k) => progress.kits[k.id]);
  for (let i = 0; i < slots(progress); i++) {
    const k = kitById(progress.bag[i]);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'bag-slot' + (k ? ' packed' : ''); b.textContent = k ? k.icon : '＋';
    b.setAttribute('aria-label', k ? `Slot ${i + 1}: ${k.name}. Tap to change` : `Slot ${i + 1}: empty. Tap to pack a kit`);
    b.disabled = !owned.length;
    b.addEventListener('click', () => {
      const free = owned.filter((x) => x.id === progress.bag[i] || !progress.bag.includes(x.id));   // kits not already in another slot
      const at = free.findIndex((x) => x.id === progress.bag[i]);
      const nextKit = at + 1 < free.length ? free[at + 1] : null;                                    // cycle: kit… kit → empty → first kit
      const bag = progress.bag.slice(); while (bag.length < slots(progress)) bag.push(null); bag[i] = nextKit ? nextKit.id : null;   // slots keep their position
      setProgress(normalizeProgress({ ...progress, bag })); saveProgress(); sound.play('click'); renderBagRow();
    });
    box.appendChild(b);
  }
  const packed = progress.bag.map(kitById).filter(Boolean);
  $('#bagInfo').textContent = !owned.length ? 'No kits yet: buy one in Renovations → Book Bag'
    : packed.length ? packed.map((k) => `${k.icon} ${k.gain}${k.price ? ` · ${k.price}` : ''}`).join('  |  ') : 'Empty: tap ＋ to pack a kit';
}
// The one-time card (marked seen in the tips key, so it never shows twice).
function maybeBagUnlock(delay = 700) {
  if (!bagUnlocked(progress) || tipSeen('bag-unlock') || tester.on) return;
  setTimeout(() => {
    if (tipSeen('bag-unlock') || !$('#whatsNew').hidden || (game.state !== 'title' && game.state !== 'gameover')) return;
    markTip('bag-unlock'); $('#bagUnlock').hidden = false;
  }, delay);
}

let selectedWing = 1;
/** The first unlocked wing you haven't cleared yet (or the last unlocked one). */
function defaultWing() {
  for (let w = 1; w <= effUnlocked(); w++) if (!progress.cleared.includes(w) && (!tester.on || w <= progress.unlocked)) return w;
  return Math.min(effUnlocked(), progress.unlocked);
}
function wingStatus(w) {
  if (w > effUnlocked()) return 'Locked';
  if (progress.cleared.includes(w)) return '✓ Cleared';
  const best = progress.best[w];
  return best ? `Best: room ${best}/${roomsIn(w)}` : 'New';
}
// Wing map: one page per act (10 wings each). Swipe or the arrows move between pages; Act II shows locked until wing 10 is cleared.
let storyAct = 1;
const LAST_ACT = Math.max(...WINGS.map((w) => w.act || 1));
function setStoryAct(a) { storyAct = clamp(a, 1, LAST_ACT); renderStory(); }
function renderStory() {
  renderFineBadges();
  renderBagRow();
  const unlocked = effUnlocked();
  if (selectedWing > unlocked) selectedWing = unlocked;
  if (actOf(selectedWing) !== storyAct) { const first = WINGS.findIndex((w) => (w.act || 1) === storyAct) + 1; selectedWing = Math.min(first, unlocked) || selectedWing; }
  const th = ACTS.find((a) => a.act === storyAct);
  $('#actTitle').textContent = `${th.short} · ${th.name}`;
  $('#actPrev').disabled = storyAct <= 1; $('#actNext').disabled = storyAct >= LAST_ACT;
  const grid = $('#wingGrid');
  grid.textContent = '';
  const onPage = WINGS.map((def, i) => ({ def, w: i + 1 })).filter((x) => (x.def.act || 1) === storyAct);
  onPage.forEach(({ def, w }) => {
    const locked = w > unlocked;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'wing' + (locked ? ' locked' : '') + (progress.cleared.includes(w) ? ' cleared' : '') + (w === selectedWing ? ' selected' : '');
    b.dataset.wing = String(w);
    b.disabled = locked;
    b.innerHTML = '<span class="icon"></span><span class="num"></span><strong></strong><small></small>';
    b.querySelector('.icon').textContent = locked ? '🔒' : def.icon;
    b.querySelector('.num').textContent = String(w);
    b.querySelector('strong').textContent = def.name;
    b.querySelector('small').textContent = wingStatus(w);
    b.addEventListener('click', () => { selectedWing = w; renderStory(); $('#btnEnterWing').focus(); });
    grid.appendChild(b);
  });
  // Wings that are planned but not built yet: dim placeholders, so the page shows the act's full size.
  for (let k = onPage.length; k < WINGS_PER_ACT && storyAct > 1; k++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'wing locked soon'; b.disabled = true;
    b.innerHTML = '<span class="icon">🔒</span><span class="num"></span><strong>Coming soon</strong><small>?</small>';
    b.querySelector('.num').textContent = String((storyAct - 1) * WINGS_PER_ACT + k + 1);
    grid.appendChild(b);
  }
  const def = WINGS[selectedWing - 1];
  const pageUnlocked = onPage.some(({ w }) => w <= unlocked);
  const nextLocked = WINGS[unlocked];   // the wing that unlocks next (undefined once every built wing is open)
  if (tester.on) $('#wingLock').textContent = 'TESTER mode: every wing is open. Runs here don’t unlock or clear anything.';
  else if (nextLocked && (nextLocked.act || 1) === storyAct) $('#wingLock').textContent = `🔒 Clear ${WINGS[unlocked - 1].name} to unlock ${nextLocked.name}.`;
  else if (!pageUnlocked) { const first = onPage[0].w; $('#wingLock').textContent = `🔒 Locked: clear ${WINGS[first - 2].name} (wing ${first - 1}) to open ${th.short}.`; }
  else $('#wingLock').textContent = '';
  if (!pageUnlocked) {   // a locked act page shows the act, not the last Act I wing that was selected
    const first = onPage[0].w;
    $('#wingName').textContent = `🔒 ${th.short} · ${th.name}`;
    $('#wingBlurb').textContent = th.blurb;
    $('#wingInfo').textContent = '';   // the lock line below already says what to clear
    $('#btnEnterWing').textContent = '🔒 Locked';
    $('#btnEnterWing').disabled = true;
    return;
  }
  $('#wingName').textContent = `${def.icon} Wing ${selectedWing}: ${def.name}`;
  $('#wingBlurb').textContent = def.blurb;
  const d1 = difficulty(selectedWing, 1);
  $('#wingInfo').textContent = selectedWing === 1
    ? `${roomsIn(1)} rooms · room ${eliteRoom(1)} is elite · a Rogue Author waits in room ${bossRoom(1)}`
    : `${roomsIn(selectedWing) !== roomsIn(1) ? `${roomsIn(selectedWing)} rooms · ` : ''}Enemies ×${d1.hpMult.toFixed(2)} tougher · ${Math.round(d1.eliteChance * 100)}% elites${d1.deathBurst ? ' · elites burst into pages' : ''}`;
  if (def.editions && def.editions.length) $('#wingInfo').textContent += ` · Editions: ${def.editions.map(editionName).join(' · ')}`;   // v1.21.0
  $('#btnEnterWing').textContent = `▶ Enter ${def.name}`;
  $('#btnEnterWing').disabled = selectedWing > unlocked;
}
// Swipe left / right on the wing map to change act (the arrow buttons do the same).

/** Run log (v1.14.0): append this run to `overdue.runs.v1` (newest 50). Never throws: a full or blocked store just skips it. */
function logRun(result) {
  try {
    const rec = buildRecord({ version: BUILD.version, mode: game.mode, wing: game.wingN, room: game.wave, result, killer: game.lastHit, elite: game.lastHitElite,
      perks: game.picks, banished: [...game.banished], cursed: game.picks.filter((id) => byId(id)?.kind === 'cursed'), doors: game.doorLog,
      reno: progress.reno, time: game.playTime, maxHp: stats.maxHp, counters: rl, events: game.eventLog, noise: game.mode === 'story' ? game.noise : null });
    game.lastRun = rec;
    let runs = []; try { runs = normalizeRuns(JSON.parse(localStorage.getItem(RUN_KEY))); } catch { /* none yet */ }
    localStorage.setItem(RUN_KEY, JSON.stringify(pushRun(runs, rec)));
  } catch { /* storage blocked or full */ }
}

/** Bank the run's fines once (game over, wing cleared, or quitting mid-run). */
function bankRun(result = 'q') {
  if (game.banked) return game.banked;
  forfeit(game.noise);   // death or quitting: the unbanked noise bonus is lost (a cleared wing banked it already)
  logRun(result);
  const res = recordRun(progress, { fines: game.fines, mode: tester.on ? 'tester' : game.mode, wing: game.wingN, room: game.wave, cleared: game.wingCleared });
  setProgress(res.progress); saveProgress();
  game.banked = res;
  return res;
}
const inRun = () => ['playing', 'paused', 'upgrade', 'doors', 'waveclear', 'dying'].includes(game.state);

// ---- Progress tools (Settings): reset for a fresh start; debug helpers with ?debug=1 ----
// ---- Backup code (v1.13.1): copy all player keys as one code; restore validates fully before writing anything ----
const backupMsg = (t, bad = false) => { const m = $('#backupMsg'); m.textContent = t; m.style.color = bad ? '#ff8a9b' : ''; };
// ---- Share stats (v1.14.0): the on-device run log (`overdue.runs.v1`) as one OVS1: code. Not part of the backup code. ----
let pendingRestore = null;
function readAllKeys() { const o = {}; for (const k of BACKUP_KEYS) { try { o[k] = localStorage.getItem(k); } catch { /* blocked */ } } return o; }

let resetArmedUntil = 0;
const btnReset = $('#btnResetProgress');

export function setSetting(k, v) {
  settings[k] = v;
  saveJSON(SETTINGS_KEY, settings);
  if (k === 'sfx') sound.setSfx(v);
  if (k === 'music') sound.setMusic(v);
  const box = document.querySelector(`#settings input[data-k="${k}"]`);
  if (box) box.checked = v;
}

let toastTimer = 0;
export function toast(msg, ms = 1600, low = false) {
  const el = $('#toast');
  if (game.state === 'gameover') return; // v1.12.1: toasts never sit on the end-screen headings
  el.textContent = msg; el.hidden = false; el.classList.toggle('low', low);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}


/** Ask the OS for landscape where it can (Android installs). Never throws or blocks; iPhone ignores it, hence the rotated page. */
export function lockLandscape() {
  try { const p = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (p && p.catch) p.catch(() => {}); } catch { /* unsupported */ }
}
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      lockLandscape();
    }
  } catch { toast('Fullscreen isn\u2019t available here'); }
}

async function loadLeaderboard(list, highlight = null) {
  for (const h of document.querySelectorAll('.lb-title')) h.textContent = backend.label;
  list.textContent = '';
  const li = document.createElement('li'); li.className = 'muted'; li.textContent = 'Checking the records…'; list.appendChild(li);
  try {
    const rows = await backend.top(10);
    list.textContent = '';
    if (!rows.length) { li.textContent = 'No scores yet — be the first!'; list.appendChild(li); return; }
    rows.forEach((row, i) => {
      const el = document.createElement('li');
      if (highlight && row.name === highlight.name && row.score === highlight.score) el.className = 'me';
      const rank = document.createElement('span'); rank.textContent = `#${i + 1}`;
      const name = document.createElement('span'); name.textContent = row.kit ? `${row.name} 🎒` : row.name;   // Book Bag run (v1.18.0); old entries have no kit
      const sc = document.createElement('span'); sc.textContent = `${row.score.toLocaleString()} · W${row.wave}`;
      el.append(rank, name, sc);
      list.appendChild(el);
    });
  } catch (err) {
    li.textContent = (err && err.message) || 'The Hall of Fame is unavailable right now.';
  }
}

// ---- Home Screen nudge (v1.13.1): once, after the first cleared wing or first run of 3+ minutes; never in an installed app ----
export const isStandalone = () => navigator.standalone === true || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
export function maybeNudge(won, playTime) {
  if (isStandalone() || tipSeen('a2hs') || tipSeen('a2hs-off') || !(won || playTime >= 180)) return false;
  markTip('a2hs'); // shown at most once, ever
  setTimeout(() => { if (game.state === 'gameover') $('#nudge').hidden = false; }, 700);
  return true;
}
const closeNudge = () => { $('#nudge').hidden = true; };
export const BEST_KEY = 'overdue.best.v1';
export function showGameOver() {
  const story = isStory(), won = story && game.wingCleared;
  const res = bankRun(won ? 'c' : 'd');
  game.state = 'gameover';
  sound.setMuffled(true);
  if (won) sound.play('wave');
  markTip('firstrun'); if (!story) markTip('endless-run'); hooks.updateFirstHint(); freeQueue.length = 0; hooks.hideFreePerk();
  const score = Math.floor(game.score);
  // Personal best + Hall of Fame stay endless-only, so the numbers keep meaning the same thing.
  maybeBagUnlock(1200);
  const best = loadJSON(BEST_KEY);
  const isBest = !story && score > (best.score || 0);
  if (isBest) saveJSON(BEST_KEY, { score, wave: game.wave });
  $('#goTitle').textContent = won ? `${wingDef().name}: cleared!` : 'Shift over';
  $('#goSub').textContent = won ? wingDef().cleared : ''; $('#goSub').hidden = !won;
  $('#goStats').innerHTML = '';
  const fineLine = `+${res.banked.toLocaleString()} 🪙${res.firstClear ? ' (first clear!)' : ''}${story && game.noise.banked ? ` · ${game.noise.banked} from noise` : ''}`;
  const rows = [
    ...(story ? [['Wing', `${game.wingN} · ${wingDef().name}`], ['Room reached', won ? `${roomsIn(game.wingN)}/${roomsIn(game.wingN)} ✓` : `${game.wave}/${roomsIn(game.wingN)}`]] : []),
    ['Fines banked', fineLine], ['Fines to spend', `${progress.fines.toLocaleString()} 🪙`],
    ...(res.unlockedWing ? [['Unlocked', `🔓 Wing ${res.unlockedWing}: ${WINGS[res.unlockedWing - 1].name}`]] : []),
    ...(story ? [] : [['Score', score.toLocaleString() + (isBest ? ' ★ new personal best' : '')]]),
    ...(story ? [] : [['Wave reached', game.wave]]), ['Disturbances shushed', game.kills], ['Best combo', game.bestCombo],
    ['Time on shift', `${Math.floor(game.playTime / 60)}m ${Math.floor(game.playTime % 60)}s`],
    ...(Object.keys(game.owned).length ? [] : [['Perks', 'none']]),
  ];
  for (const [k, v] of rows) {
    const dt = document.createElement('dt'); dt.textContent = k;
    const dd = document.createElement('dd'); dd.textContent = String(v);
    $('#goStats').append(dt, dd);
  }
  const form = $('#scoreForm');
  form.hidden = story;
  $('#submitMsg').textContent = story ? 'Story runs aren’t ranked. Endless shift scores go to the Hall of Fame.' : '';
  const nextBtn = $('#btnNextWing');
  nextBtn.hidden = !(won && game.wingN < WINGS.length);
  if (!nextBtn.hidden) nextBtn.textContent = `▶ Wing ${game.wingN + 1}: ${WINGS[game.wingN].name}`;
  $('#btnAgain').textContent = story ? (won ? '↻ Replay wing' : '↻ Retry wing') : '↻ Another shift';
  $('#btnAgain').classList.toggle('primary', nextBtn.hidden);
  $('#nameInput').value = loadJSON('overdue.name.v1').name || '';
  hooks.renderBuild($('#goBuild'));
  $('#goBoard').hidden = story;
  $('#toast').hidden = true; clearTimeout(toastTimer);
  showScreen('gameover');
  if (!story) loadLeaderboard($('#goList'));
  maybeNudge(won, game.playTime);
  if (!touch.enabled) (story ? (nextBtn.hidden ? $('#btnAgain') : nextBtn) : $('#nameInput')).focus();
}

/** Wire up the screens' buttons and listeners. main.js calls this once at boot, at the point where these listeners used to be registered (the order of listeners on `document` matters). */
export function initScreens() {
  $('#btnWnOk').addEventListener('click', () => { $('#whatsNew').hidden = true; sound.play('click'); maybeBagUnlock(500); });
  $('#btnBagOk').addEventListener('click', () => { $('#bagUnlock').hidden = true; sound.play('click'); });
  {
    let sx = 0, sy = 0, on = false;
    const st = $('#story');
    st.addEventListener('touchstart', (e) => { const t = e.changedTouches[0]; sx = t.clientX; sy = t.clientY; on = true; }, { passive: true });
    st.addEventListener('touchend', (e) => {
      if (!on) return; on = false;
      const t = e.changedTouches[0], a0 = toContent(sx, sy), a1 = toContent(t.clientX, t.clientY), dx = a1.x - a0.x, dy = a1.y - a0.y;
      if (Math.abs(dx) > 60 && Math.abs(dy) < 50 && Math.abs(dx) > 1.5 * Math.abs(dy)) setStoryAct(storyAct + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }
  $('#btnShowTips').addEventListener('click', () => { setTips(normalizeTips(null)); saveTips(); toast('Tips will show again'); });
  $('#btnShareStats').addEventListener('click', async () => {
    const btn = $('#btnShareStats'), say = (t) => { btn.textContent = t; setTimeout(() => { btn.textContent = 'Share stats'; }, 2400); };   // the label is the message: a toast would cover the settings
    let runs = []; try { runs = normalizeRuns(JSON.parse(localStorage.getItem(RUN_KEY))); } catch { /* none */ }
    const out = $('#statsOut');
    if (!runs.length) { out.hidden = true; say('No runs yet'); return; }
    const code = encodeStats(runs);
    out.value = code;
    try { await navigator.clipboard.writeText(code); out.hidden = true; say(`Copied ${runs.length} run${runs.length === 1 ? '' : 's'} ✓`); }
    catch { out.hidden = false; out.focus(); out.select(); say('Copy the code below'); }
  });
  $('#btnBackup').addEventListener('click', () => { pendingRestore = null; $('#restoreConfirm').hidden = true; $('#backupOut').hidden = true; $('#backupIn').value = ''; backupMsg(''); showScreen('backup'); });
  $('#btnCopyBackup').addEventListener('click', async () => {
    const code = encodeBackup(readAllKeys());
    const out = $('#backupOut'); out.value = code; out.hidden = false;
    try { await navigator.clipboard.writeText(code); backupMsg('Copied! Paste it somewhere safe.'); }
    catch { out.focus(); out.select(); backupMsg('Tap the code above, select all and copy it.'); }
  });
  $('#btnRestoreBackup').addEventListener('click', () => {
    const r = decodeBackup($('#backupIn').value);
    if (!r.ok) { pendingRestore = null; $('#restoreConfirm').hidden = true; backupMsg(r.error + ' Nothing was changed.', true); return; }
    pendingRestore = r.keys;
    $('#restoreWarn').textContent = `This replaces your progress on this phone with the backup (${describeBackup(r.keys)}).`;
    $('#restoreConfirm').hidden = false; backupMsg('');
  });
  $('#btnRestoreNo').addEventListener('click', () => { pendingRestore = null; $('#restoreConfirm').hidden = true; });
  $('#btnRestoreYes').addEventListener('click', () => {
    if (!pendingRestore) return;
    const keys = pendingRestore; pendingRestore = null;
    // Already validated. Keys the code doesn't have are removed so the phone matches the backup exactly.
    try {
      for (const k of BACKUP_KEYS) { if (k in keys) localStorage.setItem(k, k === PROGRESS_KEY ? JSON.stringify(normalizeProgress(JSON.parse(keys[k]))) : keys[k]); else localStorage.removeItem(k); }
    } catch { backupMsg('Couldn’t write to this phone’s storage. Nothing may have changed.', true); return; }
    backupMsg('Restored! Reloading…'); $('#restoreConfirm').hidden = true;
    setTimeout(() => location.reload(), 700); // reload so every part of the game starts from the restored data
  });
  btnReset.addEventListener('click', () => {
    if (game.state !== 'title' && game.state !== 'gameover') { toast('Finish or quit this shift first'); return; }
    if (performance.now() > resetArmedUntil) {
      // Two taps: the first one only arms it, so a stray tap can't wipe anything.
      resetArmedUntil = performance.now() + 3000;
      btnReset.textContent = 'Tap again to erase progress';
      btnReset.classList.add('armed');
      setTimeout(() => { if (performance.now() > resetArmedUntil) { btnReset.textContent = 'Reset progress'; btnReset.classList.remove('armed'); } }, 3100);
      return;
    }
    resetArmedUntil = 0;
    setProgress(normalizeProgress(null)); saveProgress();
    btnReset.textContent = 'Reset progress'; btnReset.classList.remove('armed');
    renderFineBadges(); sound.play('click'); toast('Progress reset: 0 fines, wing 1, no Renovations');
  });
  document.body.classList.toggle('debug', DEBUG);
  $('#btnDebugFines').addEventListener('click', () => { setProgress({ ...progress, fines: progress.fines + 500 }); saveProgress(); renderFineBadges(); toast(`🪙 ${progress.fines} fines`); });
  $('#btnDebugUnlock').addEventListener('click', () => { setProgress(unlockEverything(progress)); saveProgress(); toast('All chapters unlocked'); });
  document.querySelectorAll('#settings input[data-k]').forEach((box) => {
    box.checked = !!settings[box.dataset.k];
    box.addEventListener('change', () => setSetting(box.dataset.k, box.checked));
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    sound.init(); sound.play('click');
    const act = b.dataset.act;
    if (act === 'play') hooks.startRun('endless');
    else if (act === 'again') hooks.startRun(game.mode, game.wingN);
    else if (act === 'guideskip') { if (game.guide && game.state === 'playing') hooks.endGuide(true); }
    else if (act === 'story') { selectedWing = defaultWing(); storyAct = actOf(selectedWing); renderStory(); showScreen('story'); }
    else if (act === 'actprev') setStoryAct(storyAct - 1);
    else if (act === 'actnext') setStoryAct(storyAct + 1);
    else if (act === 'enterwing') hooks.startRun('story', selectedWing);
    else if (act === 'nextwing') hooks.startRun('story', Math.min(WINGS.length, game.wingN + 1));
    else if (act === 'shop') { shopReturn = currentScreen || 'title'; renderShop(); showScreen('shop'); }
    else if (act === 'bag') { bagReturn = currentScreen === 'story' ? 'story' : 'shop'; renderBag(); showScreen('bag'); }
    else if (act === 'bagback') { if (bagReturn === 'story') renderStory(); else renderShop(); showScreen(bagReturn); }
    else if (act === 'shopback') { if (shopReturn === 'story') renderStory(); showScreen(shopReturn); }
    else if (act === 'fullscreen') toggleFullscreen();
    else if (act === 'howto') showScreen('howto');
    else if (act === 'codex') { hooks.renderCodex(); showScreen('codex'); }
    else if (act === 'settings') { settingsReturn = game.state === 'paused' ? 'pause' : 'title'; showScreen('settings'); }
    else if (act === 'leaderboard') { showScreen('leaderboard'); loadLeaderboard($('#lbList')); }
    else if (act === 'backupback') showScreen('settings');
    else if (act === 'back') showScreen(game.state === 'paused' ? settingsReturn : 'title');
    else if (act === 'resume') hooks.resume();
    else if (act === 'quit' || act === 'menu') {
      // Quitting mid-run still banks what you earned: every run counts.
      if (act === 'quit' && inRun()) { const res = bankRun('q'); if (res.banked) setTimeout(() => toast(`🪙 +${res.banked} fines banked`), 50); }
      game.state = 'title'; sound.setIntensity(0); sound.setMuffled(false); hooks.clearWorld(); freeQueue.length = 0; hooks.hideFreePerk(); setPlayer(makePlayer()); showScreen('title');
    }
  });
  $('#btnNudgeOk').addEventListener('click', closeNudge);
  $('#btnNudgeOff').addEventListener('click', () => { markTip('a2hs-off'); closeNudge(); });
  $('#scoreForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#nameInput').value.trim();
    const msg = $('#submitMsg');
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) { msg.textContent = 'Name: 1–12 letters, numbers, spaces, _ or -'; return; }
    saveJSON('overdue.name.v1', { name });
    const payload = { name, score: Math.floor(game.score), wave: game.wave, kills: game.kills, durationMs: Math.floor(game.playTime * 1000), kit: game.kit };
    const btn = e.submitter || $('#scoreForm button');
    btn.disabled = true; msg.textContent = 'Filing your record…';
    try {
      const res = await backend.submit(payload);
      msg.textContent = res.message;
      $('#scoreForm').hidden = true;
      loadLeaderboard($('#goList'), payload);
    } catch (err) {
      msg.textContent = `Couldn't submit: ${err.message}`;
    } finally { btn.disabled = false; }
  });
}
