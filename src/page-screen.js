// The screen "How this book works" (#bookpage): two pages of the open book. Which room opens with it: src/book-pages.js (pure).
// Over a room the game stands still (state 'paused'); from Pause and the open book it is a screen like any other, and closes back to there.
import { $, game, hooks, markTip, sound, touch } from './state.js';
import { bookById } from './books.js';
import { BOOK_PAGES, pagesFlag } from './book-pages.js';
import { PICS } from './page-pics.js';
import { showScreen } from './screens.js';

/** QA flows that aren't about the pages switch them off, or they would stand in front of every first room. */
export const PAGES_ON = !window.__qaNoPages;
const ARM_MS = 400;   // the tap or key that chose the door never closes the pages too
let open = null, held = [];
export const pagesOpen = () => !!open;

const half = (p, i) => {
  const pg = document.createElement('div'), tag = document.createElement('b'), pic = document.createElement('div'), text = document.createElement('p');
  pg.className = 'bp-page'; tag.className = `bp-tag t${i}`; tag.textContent = p.tag; pic.className = 'bp-pic'; pic.style.backgroundImage = `url(data:image/webp;base64,${PICS[p.pic]})`; text.textContent = p.text;
  pg.append(tag, pic, text);
  return pg;
};

/** back: 'room' (play goes on), 'pause' or 'story' (the screen it was opened from). then() runs when it closes. */
export function showPages(id, back, then) {
  const book = bookById(id);
  if (!BOOK_PAGES[id] || open) return;
  open = { id, back, then, at: performance.now() };
  $('#bookPageName').textContent = book.name;
  const cover = $('#bookPageCover');
  cover.style.setProperty('--spine', book.spine); cover.replaceChildren(...BOOK_PAGES[id].map(half));
  const scr = $('#bookpage');
  scr.classList.toggle('over', back !== 'story');
  if (back === 'room') { game.state = 'paused'; $('#toast').hidden = true; sound.setMuffled(true); }
  showScreen('bookpage');
  if (touch.enabled) document.activeElement?.blur(); else $('#btnPageGo').focus({ preventScroll: true });
}
export function closePages() {
  if (!open || performance.now() - open.at < ARM_MS) return;
  const { id, back, then } = open;
  open = null; markTip(pagesFlag(id)); $('#bookPageCover').replaceChildren();   // the pictures are freed until the next reading
  if (back === 'room') { hooks.resume(); then?.(); for (const [ms, fn] of held.splice(0)) setTimeout(fn, ms); return; }
  showScreen(back);
  if (back === 'pause') $('#pause button').focus();
}
/** A keyboard: Escape and P always close it; Enter and Space do when the button doesn't hold the focus (then the browser clicks it). True = the key was for the pages. */
export function pagesKey(e) {
  if (!open) return false;
  const go = $('#btnPageGo'), press = e.code === 'Enter' || e.code === 'Space';
  if (press && document.activeElement === go) { if (e.repeat) e.preventDefault(); return true; }   // a held key is no answer
  if (press || e.code === 'Escape' || e.code === 'KeyP') { e.preventDefault(); if (!e.repeat) closePages(); }
  return true;
}
/** A room's own tip, ms after it starts; while the pages are up it waits for them. */
export const tipLater = (ms, fn) => setTimeout(() => (open?.back === 'room' ? held.push([ms, fn]) : fn()), ms);
