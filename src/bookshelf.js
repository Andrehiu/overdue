// The story menus on screen: the bookshelf, the open book, the one-time 2.0 notice and the lost-chapter card on the end screen.
// What they show comes from src/book-menu.js (pure); how they look from src/art/shelf.js (drawing only). screens.js decides
// when each one appears and hands over what a tap may do, through initBookshelf().
import { libraryOpen } from './library.js';
import './book-art.js';
import { SHELF_CSS, OPEN_S, layoutShelf, drawShelf, shelfHits, layoutBook, drawOpenBook, bookHits, layoutNotice, drawNotice, noticeHits, drawLostCard, mountHits, freeShelf } from './art/shelf.js';
import { $, DEBUG, progress, saveProgress, setProgress, settings, sound, tester, touch } from './state.js';
import { BOOKS, bookOf } from './books.js';
import { bagUnlocked } from './meta.js';
import { bookModel, contInfo, lostNews, lockedWhy, playable, selFor, shelfModel, spineState, wingOfSel } from './book-menu.js';

/** The "Overdue 2.0" notice is built but not out: on with ?debug=1 only. Turn it on for everyone in v2.0.0. */
export const NOTICE_ON = DEBUG && !window.__qaNoNotice;

const act = { start: () => {}, leave: () => {}, shelf: () => {} };   // set by screens.js
const style = document.createElement('style'); style.textContent = SHELF_CSS; document.head.appendChild(style);
const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
export const motion = () => settings.motion && !reduced?.matches;

const view = { name: 'shelf', book: 'nightshift', sel: 'c0', msg: '', press: null, openAt: 0, played: true };
let raf = 0, shown = '';

/** Notch and home-bar insets of the logical (landscape) screen, from the --sa-* variables in game.css. */
let probe = null;
export function insets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;width:0;height:0;padding:var(--sa-t) var(--sa-r) var(--sa-b) var(--sa-l)';
    $('#stage').appendChild(probe);
  }
  const c = getComputedStyle(probe), n = (v) => parseFloat(v) || 0;
  return { t: n(c.paddingTop), r: n(c.paddingRight), b: n(c.paddingBottom), l: n(c.paddingLeft) };
}
/** Size a canvas to its host; returns what the draw calls need, or null while the host has no size. */
function surface(host) {
  const canvas = host.querySelector('canvas'), W = host.clientWidth, H = host.clientHeight;
  if (!W || !H) return null;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  return { ctx, W, H, env: { dpr, safe: insets(), motion: motion(), t: performance.now() / 1000 } };
}

// ---- the shelf and the open book (screen #story) ----
const shelfNow = () => { const m = shelfModel(progress, { tester: tester.on, msg: view.msg, sel: view.press }); return view.played ? m : { ...m, cont: null }; };
const bookNow = () => ({ ...bookModel(progress, view.book, view.sel, { tester: tester.on }), toTitle: !view.played });   // the back button says where it goes

function draw() {
  const host = $('#story'), s = surface(host);
  if (!s) return;
  const { ctx, W, H, env } = s;
  let hits, model;
  if (view.name === 'shelf') {
    model = shelfNow();
    drawShelf(ctx, W, H, model, env);
    hits = shelfHits(layoutShelf(W, H, env.safe), model);
  } else {
    model = bookNow();
    const open = view.openAt && env.motion ? Math.min(1, (performance.now() - view.openAt) / 1000 / OPEN_S) : 1;
    if (open < 1) drawShelf(ctx, W, H, shelfNow(), env); else view.openAt = 0;
    drawOpenBook(ctx, W, H, model, { ...env, open });
    const L = layoutBook(W, H, env.safe, model.lost.length);
    hits = bookHits(L, model);
    // Renovations and the Book Bag sit in the book's header row, left of the fines.
    const extra = $('#shelfExtra');
    extra.querySelector('.bag-btn').hidden = !bagUnlocked(progress);
    extra.querySelector('.lib-btn').hidden = !libraryOpen(progress);
    extra.style.top = `${L.back.y}px`; extra.style.right = `${W - L.fines.x + 90}px`; extra.style.height = `${L.back.h}px`;
  }
  // The hit boxes only move when the screen or what it shows changes.
  const key = `${view.name}|${W}|${H}|${JSON.stringify(model)}`;
  if (key !== shown) { shown = key; mountHits(host, hits, tap); }
  $('#shelfExtra').hidden = view.name !== 'book' || !!view.openAt;
  $('#shelfTester').hidden = !tester.on;
}
function loop() { raf = 0; if ($('#story').hidden) return; draw(); raf = requestAnimationFrame(loop); }
const focusMain = () => { if (!touch.enabled) $(`#story .art-hit[data-id="${view.name === 'shelf' ? 'go' : 'start'}"]`)?.focus(); };
function redraw() { draw(); focusMain(); }

function openBook(id, { wing = null, animate = true } = {}) {
  Object.assign(view, { name: 'book', book: id, sel: selFor(progress, id, wing, tester.on), msg: '', press: null, openAt: animate ? performance.now() : 0 });
}
function tap(id) {
  sound.init(); sound.play('click');
  if (view.name === 'shelf') {
    if (id === 'back') return act.leave();
    const again = id === 'go' && shelfModel(progress).cont.again;
    if (id === 'go' && !again) return act.start(view.played ? contInfo(progress).wing : 1);
    const i = again ? 0 : +id.slice(1), book = BOOKS[i], state = spineState(progress, book, tester.on);
    if (state === 'soon' || state === 'locked') Object.assign(view, { msg: lockedWhy(progress, book.id), press: i });
    else openBook(book.id);
  } else {
    if (id === 'back') { if (!view.played) return act.leave(); Object.assign(view, { name: 'shelf', openAt: 0 }); }
    else if (id === 'start') { const w = wingOfSel(view.book, view.sel); if (playable(progress, w, tester.on)) return act.start(w); }
    else view.sel = id;
  }
  redraw();
}

/** Before showing #story: `book` opens that book (with the opening if `animate`); otherwise the shelf, and for a player who has
 *  never finished a run (`played` false) the first book, straight away. */
export function prepareStory({ played = true, book = null, wing = null, animate = false } = {}) {
  view.played = played; view.msg = ''; view.press = null; shown = '';
  if (book) openBook(book, { wing, animate });
  else if (!played) openBook('nightshift', { animate: false });
  else Object.assign(view, { name: 'shelf', openAt: 0 });
}
/** Call after every screen change. */
export function syncShelf(screenId) {
  if (screenId === 'story') { shown = ''; draw(); focusMain(); if (!raf) raf = requestAnimationFrame(loop); }
  else { if (raf) cancelAnimationFrame(raf); raf = 0; freeShelf(); }
}

// ---- the one-time 2.0 notice, over the title ----
let noticeRaf = 0;
function drawNoticeNow() {
  const host = $('#notice2'), s = surface(host);
  if (!s) return;
  drawNotice(s.ctx, s.W, s.H, s.env);
  const key = `notice|${s.W}|${s.H}`;
  if (host.dataset.key !== key) { host.dataset.key = key; mountHits(host, noticeHits(layoutNotice(s.W, s.H, s.env.safe)), () => { sound.init(); sound.play('click'); markNotice(); hideNotice(); act.shelf(); }); }
}
function noticeLoop() { noticeRaf = 0; if ($('#notice2').hidden) return; drawNoticeNow(); noticeRaf = requestAnimationFrame(noticeLoop); }
/** The "seen" flag lives inside the saved `books` field: no new key. */
function markNotice() { setProgress({ ...progress, books: { ...progress.books, notice: true } }); saveProgress(); }
export function hideNotice() { $('#notice2').hidden = true; if (noticeRaf) cancelAnimationFrame(noticeRaf); noticeRaf = 0; }
/** On the title: returning players see the notice once; a brand-new player is marked as having seen it. */
export function maybeNotice(played) {
  if (!NOTICE_ON || progress.books?.notice) return false;
  if (!played) { markNotice(); return false; }
  const host = $('#notice2'); host.hidden = false; delete host.dataset.key;
  drawNoticeNow(); if (!noticeRaf) noticeRaf = requestAnimationFrame(noticeLoop);
  return true;
}

// ---- "Lost chapter found", on the end screen ----
export function showLostCard(wing) {
  const canvas = $('#goLost'), news = wing ? lostNews(progress, wing) : null;
  canvas.hidden = !news;
  if (!news) return;
  canvas.setAttribute('aria-label', `Lost chapter found: ${news.name}, in ${bookOf(wing).name}. ${news.found} of ${news.total} torn pages.`);
  const from = performance.now();
  const paint = () => {
    const W = canvas.clientWidth, H = canvas.clientHeight, t = (performance.now() - from) / 1000, dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.hidden || $('#gameover').hidden) return;
    if (W && H) {
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawLostCard(ctx, 0, 0, W, H, { ...news, t }, { dpr, motion: motion() });
    }
    if (t < 1 && motion()) requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
}

export function initBookshelf({ start, leave, shelf }) { Object.assign(act, { start, leave, shelf }); }
