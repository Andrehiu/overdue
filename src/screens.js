// DOM screens: menus, settings, Renovations shop, story menus, backup codes, leaderboard, game over.
// Split out of main.js in v1.24.1 with no behaviour change. Game actions it needs (start a run, resume ...) come in through
// `hooks` (state.js), which main.js fills at boot, so this file never imports main.js.
import { forfeit } from './noise.js';
import { $, contentRect, vh, tips, markTip, game, sound, progress, saveProgress, tipSeen, tester, stats, rl, saveTips, keys, DEBUG, settings, saveJSON, SETTINGS_KEY, freeQueue, makePlayer, backend, isStory, loadJSON, wingDef, touch, hooks, setProgress, setTips, setPlayer } from './state.js';
import { player, viewScale, uiK, isNoisy } from './state.js';
import { drawHeart } from './heart-art.js';
import { heartsView } from './courier.js';
import { H } from './arena.js';
import { isBossWave } from './waves.js';
import { BOOKS } from './books.js';
import { isBookOpen } from './book-progress.js';
import { unlockedMenus, MENUS, newUnlocks, UNLOCK_FLAG, unlockToast, whatsNewAction, hasPlayed, whatsNewFlag, badgeFlag } from './newplayer.js';
import { BUILD } from './version.js';
import { NEW_IN_1_15, NEW_IN_1_27, pips, byId, normalizeTips } from './upgrades.js';
import { bagUnlocked, RENOVATIONS, level, nextCost, renoText, canBuy, buy, strapCost, slots, buyStrap, buyKit, toggleBag, normalizeProgress, resetProgress, bankStep, runBonuses, unlockEverything, PROGRESS_KEY } from './meta.js';
import { KITS, kitById } from './kits.js';
import { fileLocal, autoName } from './backend.js';
import { roomsIn, WINGS } from './story.js';
import { bookOf, chapterOf } from './books.js';
import { chapterLabel, contInfo, nextUp, openBooks, placeName } from './book-menu.js';
import { stoppedBy } from './stopped.js';
import { iconize, setText, setLabel } from './icons.js';
import { icon } from './art/menu-icons.js';
import { layEnd } from './end-screen.js';
import { syncTitle } from './title-shelf-live.js';
import { initBookshelf, prepareStory, syncShelf, maybeNotice, hideNotice, showLostCard, openBookId } from './bookshelf.js';
import { buildRecord, normalizeRuns, RUN_KEY, pushRun, encodeStats } from './runlog.js';
import { waitingRun, savePaid, endSavedRun, dropSavedRun, owns, letGo } from './saved-run.js';
import { tonight } from './librarians.js';
import { isLibrarianFlag } from './librarian-news.js';
import { LIBRARY_FLAG, isRoomFlag, roomNews, roomFlagsNow, roomOpenedBy } from './room-news.js';
import { shiftLine, countShift, UNWRITTEN_FIRST } from './story-lines.js';
import { isStoryFlag, endingPending } from './letter.js';
import { showEnding } from './pictures.js';
import { showOpening, showCard } from './letter-screen.js';
import { newNames } from './librarian-live.js';
import { isOpen } from './book-progress.js';
import { pauseClue } from './torn-pages.js';
import { BACKUP_KEYS, encodeBackup, decodeBackup, describeBackup } from './backup.js';
import { buttonSpots } from './render.js';
import { showShopTab, onShopTab } from './shop-tabs.js';
import { renderLibrary } from './library-screen.js';
import { renderWardrobe } from './wardrobe-screen.js';
import { showPages, closePages } from './page-screen.js';

const SCREENS = ['title', 'howto', 'settings', 'leaderboard', 'upgrade', 'doors', 'pause', 'gameover', 'codex', 'story', 'shop', 'bag', 'backup', 'bookpage'];
let settingsReturn = 'title', shopReturn = 'title', currentScreen = 'title';
export function showScreen(id) {
  if (id) hooks.releaseTouches();   // a menu opened: any finger still on the stick is no longer steering
  for (const s of SCREENS) $('#' + s).hidden = s !== id;
  if (id !== 'title') hideNotice();
  if (id !== currentScreen) { $('#bagUnlock').hidden = true; $('#story').classList.toggle('from-title', id === 'story' && currentScreen === 'title'); }
  currentScreen = id;
  hooks.closeBuildPop(); $('#nudge').hidden = true; closeDrop(); if (id && id !== 'pause') clearBossLine();
  if (id) showDueNudge(id);
  document.body.classList.toggle('in-game', id === null);
  if (id === 'title') { renderFineBadges(); renderMenus(); }
  if (id === 'pause') renderPauseWhere();
  disarmQuit();
  if (HEART_SCREENS.includes(id)) renderScreenHearts(id);
  syncShelf(id);
  syncTitle(id);
  if (id && id !== 'story') fitPinnedRow(document.getElementById(id));
}
/** Hearts now and at most, top left of the screens where you choose: the HUD's own hearts, with the numbers. */
const HEART_SCREENS = ['upgrade', 'doors', 'pause'];
function renderScreenHearts(id) {
  const scr = document.getElementById(id);
  let el = scr.querySelector(':scope > .scr-hearts');
  if (!el) { el = document.createElement('div'); el.className = 'scr-hearts'; el.setAttribute('role', 'img'); el.append(document.createElement('canvas'), document.createElement('b')); scr.prepend(el); }
  const hp = Math.max(0, player.hp), max = stats.maxHp, hv = heartsView(max, hp), c = el.firstChild, w = hv.hearts.length * 28, k = (window.devicePixelRatio || 1) * 0.6;
  c.width = Math.ceil(w * k); c.height = Math.ceil(26 * k); c.style.width = `${w * 0.6}px`; c.style.height = `${26 * 0.6}px`;
  const g = c.getContext('2d'); g.scale(k, k);
  hv.hearts.forEach((h, i) => drawHeart(g, 14 + i * 28, 2, 22, h));
  el.lastChild.textContent = `${hp}/${max}`;
  el.setAttribute('aria-label', `Hearts ${hp} of ${max}`);
}
/** A story shift is saved at each room, so quitting it is like closing the app: it waits. */
const shiftWaits = () => isStory() && owns();
/** Any other quit ends the shift, so it takes two taps within 3 s, like Reset progress. */
let quitArmedUntil = 0, quitTimer = 0;
function disarmQuit() {
  quitArmedUntil = 0; clearTimeout(quitTimer);
  const b = document.querySelector('#pause [data-act=quit]');
  if (!b) return;
  b.textContent = 'Quit to title'; b.classList.remove('armed', 'danger');
  if (shiftWaits()) b.insertAdjacentHTML('beforeend', `<span class="cap">your shift waits at room ${game.wave}</span>`);
}
function armQuit(b) {
  if (performance.now() < quitArmedUntil) return false;
  quitArmedUntil = performance.now() + 3000;
  b.textContent = 'Tap again to quit'; b.classList.add('armed', 'danger');
  clearTimeout(quitTimer); quitTimer = setTimeout(disarmQuit, 3000);
  return true;
}

/** Pause: which book, chapter and room this is (story only). */
function renderPauseWhere() {
  const el = $('#pauseWhere');
  el.hidden = !isStory();
  if (isStory()) el.textContent = `${placeName(game.wingN)} · Room ${game.wave}/${roomsIn(game.wingN)}`;
  $('#btnPausePages').hidden = !isNoisy();   // a book's rule: story only, and not in the guided room
  const clue = $('#pauseClue');
  clue.textContent = isStory() && !game.pageFound ? pauseClue({ wing: game.wingN, room: game.wave, boss: game.diff?.kind === 'boss', owned: progress.books.pages }) : '';
  clue.hidden = !clue.textContent;
}

/** The saved story run this player can go back to, or null (tester mode plays its own runs and leaves it be). */
const waiting = () => (tester.on ? null : waitingRun({ open: (w) => isOpen(progress, w), knownWho: (id) => tonight(id, 'story', progress.books?.librarians || []) === id }));
/** One line under Continue, so the book's name is shortened: "Conservatory · ch 4 · room 9". */
const shortBook = (name) => name.replace(/^The /, '').replace('Overgrown ', '');
const shortPlace = (wing) => (chapterOf(wing) ? `${shortBook(bookOf(wing).name)} · ch ${chapterOf(wing)}` : WINGS[wing - 1].name);
/** Starting a story run while another waits: one line and a choice. True = asked, and `go` runs if the player says so. */
let dropGo = null, keepGo = null;
export function askDrop(go, wing) {
  const run = waiting();
  if (!run) return false;
  // The picked chapter is the waiting one: go back to the room, or start it over. Any other: keep the run, or end it.
  const same = run.wing === wing;
  dropGo = same ? () => { dropSavedRun(); go(); } : go;
  keepGo = same ? () => hooks.startRun('story', run.wing, { resume: run, picked: true }) : null;
  $('#dropRunText').textContent = same ? `Your shift is waiting at room ${run.room}` : `This ends your shift in ${placeName(run.wing)}.`;
  $('#dropRun p').hidden = same;
  $('#btnDropNo').textContent = same ? 'Continue' : 'Keep it';
  $('#btnDropYes').textContent = same ? 'Start over' : 'Start new shift';
  $('#dropRun').hidden = false;
  if (!touch.enabled) $('#btnDropNo').focus();
  return true;
}
const closeDrop = () => { dropGo = keepGo = null; $('#dropRun').hidden = true; };

/** A returning player gets a one-tap Continue beside the books; a brand-new one a single Story button. */
function renderStoryButtons() {
  const run = waiting(), played = !!run || hasPlayed(hooks.playerSaves()), c = contInfo(progress);
  $('#title').classList.toggle('newcomer', !played);
  $('#btnContinue').hidden = !played;
  setLabel($('#btnContinue'), c.again && !run ? '▶ Play again' : '▶ Continue');
  $('#btnContinue .cap').textContent = run ? `${shortPlace(run.wing)} · room ${run.room}` : c.again || (c.chapter ? `${shortBook(c.book)} · ch ${c.chapter}` : `Lost: ${c.name}`);
  $('#btnStory').classList.toggle('primary', !played); $('#btnStory').classList.toggle('pick', played);
  setLabel($('#btnStory'), played ? '📚 Choose a book' : '▶ Story'); $('#btnStory .cap').textContent = endingPending(progress, tips.seen) ? 'a book is waiting' : played ? `${BOOKS.length} books · ${openBooks(progress, tester.on)} open` : 'choose a book';   // quiet, and gone once the ending was seen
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
  stampNewPlayer();
  renderStoryButtons();
  if (!maybeNotice(hasPlayed(hooks.playerSaves()))) maybeBagUnlock(1400);
}

// ---- New-player stamp (v1.15.0): a brand-new player gets the NEW badges marked as seen, so nothing is "new" to them ----
function stampNewPlayer() {
  if (whatsNewAction({ seen: tips.seen, played: hasPlayed(hooks.playerSaves()) }, BUILD.version) !== 'stamp') return;
  markTip(whatsNewFlag()); markTip(LIBRARY_FLAG);
  for (const id of [...NEW_IN_1_15, ...NEW_IN_1_27]) markTip(badgeFlag(id));
}

// ---- Late fees UI: fines balance, Renovations shop, story wing select ----
export function renderFineBadges() {
  for (const el of document.querySelectorAll('.fine-balance')) setText(el, `🪙 ${progress.fines.toLocaleString()} fines`);
  const spend = $('#title .shop-btn .cap');   // the amount is the caption: five digits don't fit beside the name
  spend.textContent = progress.fines ? `${progress.fines.toLocaleString()} fines to spend` : 'upgrades, library, looks';
  spend.classList.toggle('fine-count', !!progress.fines);
  const news = roomNews(progress, tips.seen);   // the library can be rebuilt, or a new room of it
  for (const b of document.querySelectorAll('[data-act=shop], [data-shoptab=library]')) { b.classList.toggle('has-news', news); if (news) b.setAttribute('aria-description', 'new'); else b.removeAttribute('aria-description'); }
}

/** A level as a row of small blocks: 3 of 10 filled. */
function levelBar(at, max) { const b = document.createElement('span'); b.className = 'bar'; for (let i = 0; i < max; i++) b.appendChild(document.createElement('i')).className = i < at ? 'on' : ''; return b; }
function renderShop() {
  renderFineBadges();
  for (const b of document.querySelectorAll('#shop .bag-btn')) b.hidden = !bagUnlocked(progress);
  const list = $('#shopList');
  list.textContent = '';
  for (const r of RENOVATIONS) {
    const lvl = level(progress, r.id), cost = nextCost(progress, r.id);
    const li = document.createElement('li');
    li.className = 'reno' + (lvl ? ' owned' : '');
    const ic = document.createElement('span'); ic.className = 'icon'; ic.innerHTML = icon(r.id);
    const body = document.createElement('div');
    const name = document.createElement('strong'); name.textContent = r.name;
    const gain = document.createElement('small'); gain.textContent = renoText(r, lvl);
    const lv = document.createElement('small'); lv.className = 'lvl'; if (r.max > 1) lv.append(levelBar(lvl, r.max), `${lvl}/${r.max}`); else lv.textContent = lvl ? 'Owned' : 'One-time';
    body.append(name, gain, lv);
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'buy'; b.dataset.reno = r.id;
    setText(b, cost === null ? '✓ Max' : `🪙 ${cost.toLocaleString()}`);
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
  showShopTab();
}

// ---- Book Bag (v1.18.0): buy kits and straps, and pack them (screen #bag, row #bagRow) ----
let bagReturn = 'shop';
function kitRow(opts) {
  const li = document.createElement('li');
  li.className = 'reno' + (opts.owned ? ' owned' : '');
  const ic = document.createElement('span'); ic.className = 'icon'; ic.innerHTML = icon(opts.id === 'strap' ? 'headstart' : opts.id);
  const body = document.createElement('div');
  const name = document.createElement('strong'); name.textContent = opts.name;
  const gain = document.createElement('small'); gain.textContent = opts.gain;
  body.append(name, gain);
  if (opts.price) { const c = document.createElement('small'); c.className = 'cost-line'; c.textContent = `Cost: ${opts.price}`; body.append(c); }
  if (opts.story) { const t = document.createElement('small'); t.className = 'tag-story'; t.textContent = 'Story only'; body.append(t); }
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'buy'; b.dataset.kit = opts.id;
  setText(b, opts.label); b.disabled = opts.disabled;
  if (!b.disabled && opts.affordable) b.classList.add('affordable');
  b.addEventListener('click', opts.onBuy);
  li.append(ic, body, b);
  return li;
}
function renderBag() {
  renderFineBadges();
  renderBagRow();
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
      onBuy: () => { if (progress.kits[k.id] || progress.fines < k.cost) return; setProgress(toggleBag(buyKit(progress, k.id), k.id)); saveProgress(); sound.play('upgrade'); toast(`${k.icon} ${k.name} bought! ${progress.bag.includes(k.id) ? 'Packed.' : 'Your bag is full: swap it in above.'}`); renderBag(); } }));
  }
}
/** The packed row: one button per slot; tap a slot to cycle through the kits you own. */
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
    b.type = 'button'; b.className = 'bag-slot' + (k ? ' packed' : ''); if (k) b.innerHTML = icon(k.id); else b.textContent = '＋';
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
  setText($('#bagInfo'), !owned.length ? 'No kits yet: buy one in Renovations → Book Bag'
    : packed.length ? packed.map((k) => `${k.icon} ${k.gain}${k.price ? ` · ${k.price}` : ''}`).join('  |  ') : 'Empty: tap ＋ to pack a kit');
}
// The one-time card (marked seen in the tips key, so it never shows twice).
function maybeBagUnlock(delay) {
  if (!bagUnlocked(progress) || tipSeen('bag-unlock') || tester.on) return;
  setTimeout(() => {
    if (tipSeen('bag-unlock') || !$('#notice2').hidden || !$('#nudge').hidden || game.state !== 'title' || currentScreen !== 'title') return;   // only on the title, one card at a time
    markTip('bag-unlock'); $('#bagUnlock').hidden = false;
  }, delay);
}

// ---- How to play, second page: the rule of every later book that is open ----
function renderBookRules() {
  const open = BOOKS.slice(1).filter((b) => isBookOpen(progress, b.id)), list = $('#bookRules');
  list.textContent = '';
  for (const b of open) {
    const li = document.createElement('li'), name = document.createElement('b');
    li.style.setProperty('--spine', b.spine); name.textContent = b.name; li.append(name, ` ${b.rule}`); list.append(li);
  }
  $('#btnBookRules').hidden = !open.length;
  showBookRules(false);
}
function showBookRules(on) {
  $('#howto').classList.toggle('rules', on); $('#bookRules').hidden = !on;
  setText($('#btnBookRules'), on ? 'Basics' : 'Book rules');
}

/** Run log (v1.14.0): append this run to `overdue.runs.v1` (newest 50). Never throws: a full or blocked store just skips it. */
function logRun(result) {
  try {
    const rec = buildRecord({ version: BUILD.version, mode: game.mode, wing: game.wingN, room: game.wave, result, killer: game.lastHit, elite: game.lastHitElite,
      perks: game.picks, banished: [...game.banished], cursed: game.picks.filter((id) => byId(id)?.kind === 'cursed'), doors: game.doorLog,
      reno: progress.reno, time: game.playTime, maxHp: stats.maxHp, counters: rl, events: game.eventLog, noise: game.mode === 'story' ? game.noise : null });
    game.lastRun = rec;
    let runs = []; try { runs = normalizeRuns(JSON.parse(localStorage.getItem(RUN_KEY))); } catch { /* none yet */ }
    const next = pushRun(runs, rec);
    localStorage.setItem(RUN_KEY, JSON.stringify(next));
    if (game.mode === 'story' && !tester.on) { setTips({ seen: countShift(tips.seen, next.filter((r) => r.mode === 's').length) }); saveTips(); }
  } catch { /* storage blocked or full */ }
}

/** What is saved now, read again before adding so another tab's purchases and fines are never undone. Memory if storage is blocked or empty. */
function savedProgress() {
  const raw = loadJSON(PROGRESS_KEY);
  return typeof raw.fines === 'number' ? normalizeProgress(raw) : progress;
}
/** Add what this run has earned and not yet banked. The Renovation multiplier is the one the run started with. */
function bankToDate() {
  const res = bankStep(savedProgress(), { fines: game.fines, fineMult: game.fineRate, mode: tester.on ? 'tester' : game.mode, wing: game.wingN, room: game.wave, cleared: game.wingCleared }, game.paid);
  game.paid = res.paid; setProgress(res.progress); saveProgress(); savePaid(res.paid);
  return res;
}
/** Mid-run: a cleared room or wave, or the page hidden or closed. The run goes on. */
export function bankSoFar() { if (inRun() && !game.banked) bankToDate(); }

/** End the run's banking once (game over, wing cleared, or quitting mid-run). */
export function bankRun(result = 'q') {
  if (game.banked) return game.banked;
  forfeit(game.noise);   // death or quitting: the unbanked noise bonus is lost (a cleared wing banked it already)
  logRun(result);
  const res = bankToDate();
  game.banked = res;
  return res;
}
const inRun = () => ['playing', 'paused', 'upgrade', 'doors', 'waveclear', 'dying'].includes(game.state);

// ---- Progress tools (Settings): reset for a fresh start; debug helpers with ?debug=1 ----
// ---- Backup code (v1.13.1): copy all player keys as one code; restore validates fully before writing anything ----
const backupMsg = (t, bad = false) => { const m = $('#backupMsg'); m.textContent = t; m.classList.toggle('bad', bad); };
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
  // In play, a tip (`low`), and any toast in a boss room, is a thin strip at the bottom middle: clear of the hearts, the room counter and the buttons.
  const strip = game.state === 'playing' && (low || game.diff?.kind === 'boss');
  if (strip && lineT > 0) { heldTip = [msg, ms, low]; return; }   // one thing to read at a time: the tip follows the boss's line
  if (strip) { liftOffBar(); lastTip = [msg, ms, low]; }
  setText(el, msg); el.hidden = false; el.classList.toggle('low', low && !strip); el.classList.toggle('strip', strip);
  el.classList.remove('duel');   // the duel's drawing puts 'duel' back while it runs
  el.classList.toggle('foot', game.state === 'upgrade' || game.state === 'doors');   // card screens: under the cards, never on the title
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}

// ---- The boss's opening line: a paper panel at the bottom middle, over his health bar; if the player stands there it goes above them ----
export const LINE_SECS = 2.6;
let lineT = 0, heldTip = null, lastTip = null;
/** A boss is up, or due in this room (story: the last room; endless: every fifth wave): his bar is, or will be, at the bottom. */
const bossDue = () => !!game.boss || (isStory() ? game.diff?.kind === 'boss' : isBossWave(game.wave));
let lifted = false;
/** Bottom offset (css px) of the strip and the line: the edge of the screen, or just over the boss's name and bar. */
function liftOffBar() {
  const c = $('#game'), stage = $('#stage'), under = stage.offsetHeight - c.offsetTop - c.offsetHeight;
  lifted = bossDue();
  const up = lifted ? Math.max(0, under) + 58 * viewScale * uiK : 5;
  stage.style.setProperty('--floor', `${Math.round(up)}px`);
  return up;
}
/** `card` = his name card on the floor (world px), or null: the panel never lies on it. */
export function bossLine(name, words, card = null) {
  const el = $('#bossLine'), tip = $('#toast');
  setText(el.children[0], name); setText(el.children[1], words);
  let up = liftOffBar();
  if (!tip.hidden && tip.classList.contains('strip')) { heldTip = lastTip; tip.hidden = true; }
  el.hidden = false; el.style.maxWidth = ''; el.style.left = '50%'; lineT = LINE_SECS;
  const c = $('#game'), z = c.offsetHeight / H, py = c.offsetTop + player.y * z, px = player.x * z + c.offsetLeft, h = $('#stage').offsetHeight;
  const wide = $('#stage').offsetWidth, tall = el.offsetHeight; let mid = wide / 2, w = el.offsetWidth;
  if (Math.abs(px - mid) < w / 2 + 30 && py + 30 > h - up - tall) {   // above the player, or beside them where his name card lies there
    const over = h - py + 44, foot = card ? c.offsetTop + (card.y + card.h) * z : 0;
    if (h - over - tall >= foot) up = over;
    else {   // on the roomier side, wrapped to fit between the player and the edge or the buttons
      const end = Math.min(wide, ...buttonSpots().map((q) => c.offsetLeft + (q.x - q.r) * z)) - 8, left = px - 38, right = end - px - 30, room = Math.max(left, right);
      if (w > room) { el.style.maxWidth = `${Math.floor(room)}px`; w = el.offsetWidth; }
      mid = left >= right ? px - 30 - w / 2 : px + 30 + w / 2;
    }
  }
  el.style.bottom = `${Math.round(up)}px`; el.style.left = `${Math.round(mid)}px`;
}
export function stepBossLine(dt) {
  if (bossDue() !== lifted) liftOffBar();   // a tip still up when the boss's room starts makes way too
  if (lineT <= 0) return;
  lineT -= dt;
  if (lineT > 0 && game.boss) return;
  const tip = heldTip; clearBossLine();
  if (tip) toast(...tip);
}
export function clearBossLine() { lineT = 0; heldTip = null; $('#bossLine').hidden = true; }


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

/** An endless shift is over (death or quit): the personal best and the Hall of Fame row. Story shifts aren't ranked, so the numbers keep meaning the same thing. */
function keepScore() {
  const score = Math.floor(game.score), isBest = score > (loadJSON(BEST_KEY).score || 0);
  if (isBest) saveJSON(BEST_KEY, { score, wave: game.wave });
  return { score, isBest, filed: autoFile(score) };
}
/** An endless score files itself on this device the moment the shift ends, so closing the app can't lose it. Submit renames that row.
 *  The name row says so (a line of its own doesn't fit a phone); returns a line only when saving failed. */
function autoFile(score) {
  filedAt = 0;
  const label = $('#scoreForm label'), btn = $('#scoreForm button');
  label.textContent = 'Your name:'; btn.textContent = 'Submit';
  if (!score) return '';
  const at = Date.now(), remembered = loadJSON('overdue.name.v1').name, name = autoName(remembered);
  let rank = 0;
  try { rank = fileLocal({ name, score, wave: game.wave, kills: game.kills, kit: game.kit }, at); } catch (e) { return e.message; }
  if (!rank) return '';
  filedAt = at;
  if (backend.kind !== 'device') label.textContent = 'Saved here. Name:';
  else if (name === remembered) { label.textContent = `Saved #${rank} as`; btn.textContent = 'Rename'; }
  else label.textContent = `Saved #${rank}. Your name:`;
  return '';
}
let filedAt = 0;   // the `at` of this shift's row on this device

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
      const name = document.createElement('span'); name.textContent = row.name; if (row.kit) name.insertAdjacentHTML('beforeend', ` ${icon('headstart')}`);   // Book Bag run (v1.18.0); old entries have no kit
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
  return (nudgeDue = true);   // never over an end screen: it waits for the title
}
let nudgeDue = false;
function showDueNudge(screen) {
  if (!nudgeDue || screen !== 'title') return;
  nudgeDue = false; markTip('a2hs');   // shown at most once, ever
  $('#nudge').hidden = false;
}
const closeNudge = () => { $('#nudge').hidden = true; };
export const BEST_KEY = 'overdue.best.v1';
let nextWing = null;
/** After chapter 5 the book closes and the next one opens. */
const opensNextBook = (next) => bookOf(next) !== bookOf(game.wingN) && chapterOf(game.wingN) === 5 && chapterOf(next) === 1;
const unlockedName = (wing) => (chapterOf(wing) === 1 ? bookOf(wing).name : `Chapter ${chapterOf(wing)}: ${WINGS[wing - 1].name}`);
/** A lost shift's one small line (story-lines.js), never the one said last. */
function lostLine() {
  const said = shiftLine(tips.seen, isOpen(progress, UNWRITTEN_FIRST));
  if (!tester.on) { setTips({ seen: said.seen }); saveTips(); }
  return said.text;
}
/** Open the story menus. */
function openStory(opts) { prepareStory(opts); showScreen('story'); }
export function showGameOver() {
  const story = isStory(), won = story && game.wingCleared;
  const res = bankRun(won ? 'c' : 'd');
  game.state = 'gameover';
  sound.setMuffled(true);
  if (won) sound.play('wave');
  markTip('firstrun'); if (!story) markTip('endless-run'); hooks.updateFirstHint(); freeQueue.length = 0; hooks.hideFreePerk();
  const { score, isBest, filed } = story ? { score: 0, isBest: false, filed: '' } : keepScore();
  $('#goTitle').textContent = won ? `${wingDef().name}: cleared!` : 'Shift over';
  $('#goSub').textContent = won ? wingDef().cleared : story ? lostLine() : ''; $('#goSub').hidden = !story;
  const fineLine = `+${res.banked.toLocaleString()} 🪙${res.firstClear ? ' (first clear!)' : ''}${story && game.noise.banked ? ` · ${game.noise.banked} from noise` : ''}`;
  const rows = [
    ...(story ? [[bookOf(game.wingN).name, `${chapterLabel(game.wingN)} · ${wingDef().name}`], ['Room reached', won ? `${roomsIn(game.wingN)}/${roomsIn(game.wingN)} ✓` : `${game.wave}/${roomsIn(game.wingN)}`]] : []),
    ...(!won && stoppedBy(game.lastHit, game.lastHitBoss, game.lastHitElite) ? [['Stopped by', stoppedBy(game.lastHit, game.lastHitBoss, game.lastHitElite)]] : []),
    ['Fines banked', fineLine], ['Fines to spend', `${progress.fines.toLocaleString()} 🪙`],
    ...(res.unlockedWing ? [['Unlocked', `🔓 ${unlockedName(res.unlockedWing)}`]] : []),
    ...(story ? [] : [['Score', score.toLocaleString() + (isBest ? ' ★ new personal best' : '')]]),
    ...(story ? [] : [['Wave reached', game.wave]]), ['Enemies shushed', game.kills], ['Best streak', game.bestCombo],
    ['Time on shift', `${Math.floor(game.playTime / 60)}m ${Math.floor(game.playTime % 60)}s`],
    ...(Object.keys(game.owned).length ? [] : [['Perks', 'none']]),
  ];
  layEnd(rows, { won, story, unlocked: res.unlockedWing, librarians: story ? newNames() : [], room: won ? roomOpenedBy(progress, game.wingN, res.firstClear) : null });
  renderFineBadges();
  const form = $('#scoreForm');
  form.hidden = story;
  $('#submitMsg').textContent = story && !won ? 'Story shifts aren’t ranked. Endless shift scores go to the Hall of Fame.' : filed;
  const nextBtn = $('#btnNextWing'), next = won ? nextUp(progress, game.wingN, tester.on) : null;
  nextBtn.hidden = !next;
  nextWing = next;
  if (next) nextBtn.textContent = opensNextBook(next) ? `▶ Open ${bookOf(next).name}` : `▶ Next chapter: ${WINGS[next - 1].name}`;
  $('#btnAgain').textContent = story ? (won ? '↻ Replay chapter' : '↻ Retry chapter') : '↻ Another shift';
  $('#btnAgain').classList.toggle('primary', nextBtn.hidden);
  $('#nameInput').value = loadJSON('overdue.name.v1').name || '';
  hooks.renderBuild($('#goBuild'));
  $('#goBoard').hidden = story;
  $('#toast').hidden = true; clearTimeout(toastTimer);
  showScreen('gameover');
  showLostCard(story ? game.pageFound : null);
  if (!story) loadLeaderboard($('#goList'), filedAt && backend.kind === 'device' ? { name: autoName(loadJSON('overdue.name.v1').name), score } : null);
  maybeNudge(won, game.playTime);
  if (!touch.enabled) (story ? (nextBtn.hidden ? $('#btnAgain') : nextBtn) : $('#nameInput')).focus();
}

/** Wire up the screens' buttons and listeners. main.js calls this once at boot, at the point where these listeners used to be registered (the order of listeners on `document` matters). */
export function initScreens() {
  iconize(document.getElementById('stage'));
  // the Codex is long: each button brings its card up under the heading
  for (const b of document.querySelectorAll('.codex-jump button')) b.addEventListener('click', () => {
    const scr = $('#codex'), card = $('#' + b.dataset.jump).parentElement;
    sound.play('click'); scr.scrollTop = card.offsetTop - scr.querySelector('h2').offsetHeight - 6;
  });
  $('#btnBagOk').addEventListener('click', () => { $('#bagUnlock').hidden = true; sound.play('click'); });
  initBookshelf({ card: (c) => showCard(c), ending: (back) => showEnding(back, { fromBook: true, who: tonight(progress.books?.who, 'story', progress.books?.librarians || []) }), waitingWing: () => waiting()?.wing, start: (wing) => hooks.startRun('story', wing), leave: () => showScreen('title'), shelf: () => openStory() });
  $('#btnShowTips').addEventListener('click', () => { setTips(normalizeTips({ seen: tips.seen.filter((id) => isLibrarianFlag(id) || isStoryFlag(id) || isRoomFlag(id) || id === LIBRARY_FLAG) })); saveTips();   // who was announced and what the story told are not tips
    toast('Tips will show again'); });
  $('#btnShareStats').addEventListener('click', async () => {
    const btn = $('#btnShareStats'), say = (t) => { btn.textContent = t; setTimeout(() => { btn.textContent = 'Share stats'; }, 2400); };   // the label is the message: a toast would cover the settings
    let runs = []; try { runs = normalizeRuns(JSON.parse(localStorage.getItem(RUN_KEY))); } catch { /* none */ }
    const out = $('#statsOut');
    if (!runs.length) { out.hidden = true; say('No shifts yet'); return; }
    const code = encodeStats(runs);
    out.value = code;
    try { await navigator.clipboard.writeText(code); out.hidden = true; say(`Copied ${runs.length} shift${runs.length === 1 ? '' : 's'} ✓`); }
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
    dropSavedRun();   // a run from before the restore would rewind it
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
    setProgress(resetProgress(progress)); saveProgress(); dropSavedRun();
    setTips(normalizeTips({ seen: tips.seen.filter((id) => !isLibrarianFlag(id) && !isStoryFlag(id) && !isRoomFlag(id)) })); saveTips();   // rescued again = announced again; the story is told again too
    btnReset.textContent = 'Reset progress'; btnReset.classList.remove('armed');
    renderFineBadges(); sound.play('click'); toast('Progress reset: 0 fines, chapter 1, no Renovations, library or looks');
  });
  document.body.classList.toggle('debug', DEBUG);
  $('#btnDebugFines').addEventListener('click', () => { setProgress({ ...progress, fines: progress.fines + 500 }); saveProgress(); renderFineBadges(); toast(`🪙 ${progress.fines} fines`); });
  $('#btnDebugUnlock').addEventListener('click', () => { setProgress(unlockEverything(progress)); saveProgress(); toast('All chapters unlocked'); });
  document.querySelectorAll('#settings input[data-k]').forEach((box) => {
    box.checked = !!settings[box.dataset.k];
    box.addEventListener('change', () => setSetting(box.dataset.k, box.checked));
  });
  onShopTab('library', (panel) => { roomFlagsNow(progress).forEach(markTip); renderFineBadges(); renderLibrary(panel, { changed: renderFineBadges, waiting }); });
  onShopTab('looks', (panel) => renderWardrobe(panel, renderFineBadges));
  for (const tab of document.querySelectorAll('#shop [data-shoptab]')) tab.addEventListener('click', () => { sound.init(); sound.play('click'); showShopTab(tab.dataset.shoptab); });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    sound.init(); sound.play('click');
    const act = b.dataset.act;
    if (act === 'play') hooks.startRun('endless');
    else if (act === 'again') hooks.startRun(game.mode, game.wingN, { picked: true });   // no "Who works tonight?": the last librarian
    else if (act === 'guideskip') { if (game.guide && game.state === 'playing') hooks.endGuide(true); }
    else if (act === 'story') openStory();
    else if (act === 'continue') { const run = waiting(), c = contInfo(progress); if (run) hooks.startRun('story', run.wing, { resume: run, picked: true }); else if (c.again) openStory({ book: 'nightshift', animate: true }); else hooks.startRun('story', c.wing); }
    else if (act === 'nextwing') {
      if (!nextWing) return;
      if (opensNextBook(nextWing)) { game.state = 'title'; hooks.clearWorld(); setPlayer(makePlayer()); openStory({ book: bookOf(nextWing).id, wing: nextWing, animate: true }); }
      else hooks.startRun('story', nextWing, { picked: true });
    }
    else if (act === 'shop') { shopReturn = currentScreen || 'title'; showShopTab('upgrades'); renderShop(); showScreen('shop'); }
    else if (act === 'bag') { bagReturn = currentScreen === 'story' ? 'story' : 'shop'; renderBag(); showScreen('bag'); }
    else if (act === 'bagback') { if (bagReturn === 'shop') renderShop(); showScreen(bagReturn); }
    else if (act === 'shopback') showScreen(shopReturn);
    else if (act === 'fullscreen') toggleFullscreen();
    else if (act === 'pages') { if (currentScreen === 'pause') showPages(bookOf(game.wingN).id, 'pause'); else showPages(openBookId(), 'story'); }
    else if (act === 'pagesgo') closePages();
    else if (act === 'opening') showOpening(() => {});
    else if (act === 'howto') { renderBookRules(); showScreen('howto'); }
    else if (act === 'bookrules') showBookRules($('#bookRules').hidden);
    else if (act === 'codex') { hooks.renderCodex(); showScreen('codex'); }
    else if (act === 'settings') { settingsReturn = game.state === 'paused' ? 'pause' : 'title'; showScreen('settings'); }
    else if (act === 'leaderboard') { showScreen('leaderboard'); loadLeaderboard($('#lbList')); }
    else if (act === 'backupback') showScreen('settings');
    else if (act === 'back') showScreen(game.state === 'paused' ? settingsReturn : 'title');
    else if (act === 'resume') hooks.resume();
    else if (act === 'quit' || act === 'menu') {
      const waits = act === 'quit' && shiftWaits();
      if (act === 'quit' && !waits && armQuit(b)) return;
      // Quitting mid-run still banks what you earned: every run counts.
      if (act === 'quit' && inRun()) {
        let res;
        if (waits) { res = bankToDate(); letGo(); }   // exactly what closing the app does: fines banked so far, the noise pot stays with the room
        else { if (isStory()) endSavedRun(); else keepScore(); res = bankRun('q'); }
        if (res.banked) setTimeout(() => toast(`🪙 +${res.banked} fines banked`), 50);
      }
      game.state = 'title'; sound.setIntensity(0); sound.setMuffled(false); hooks.clearWorld(); freeQueue.length = 0; hooks.hideFreePerk(); setPlayer(makePlayer()); showScreen('title');
    }
  });
  $('#btnDropNo').addEventListener('click', () => { const go = keepGo; sound.play('click'); closeDrop(); go?.(); });
  $('#btnDropYes').addEventListener('click', () => { const go = dropGo; sound.play('click'); closeDrop(); go?.(); });
  $('#btnNudgeOk').addEventListener('click', closeNudge);
  $('#btnNudgeOff').addEventListener('click', () => { markTip('a2hs-off'); closeNudge(); });
  $('#scoreForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isStory()) return;   // story runs aren't ranked; the form is hidden, but a gamepad or a key could still send it
    const name = $('#nameInput').value.trim();
    const msg = $('#submitMsg');
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) { msg.textContent = 'Name: 1–12 letters, numbers, spaces, _ or -'; return; }
    saveJSON('overdue.name.v1', { name });
    const payload = { name, score: Math.floor(game.score), wave: game.wave, kills: game.kills, durationMs: Math.floor(game.playTime * 1000), kit: game.kit };
    const btn = e.submitter || $('#scoreForm button');
    btn.disabled = true; msg.textContent = 'Filing your record…';
    try {
      const res = await backend.submit(payload, filedAt || undefined);
      if (backend.kind !== 'device' && filedAt) { try { fileLocal(payload, filedAt); } catch { /* the shared board has it */ } }
      msg.textContent = res.message;
      $('#scoreForm').hidden = true;
      loadLeaderboard($('#goList'), payload);
    } catch (err) {
      msg.textContent = `Couldn't submit: ${err.message}`;
    } finally { btn.disabled = false; }
  });
}
