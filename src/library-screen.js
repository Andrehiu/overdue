// The library tab of the Renovations screen (#libraryPanel): the three rooms side by side, and under them the picked one with
// its Restore button. Rules and prices: src/library.js. Pictures: src/art/library.js, drawn once per state and kept.
import { progress, saveProgress, setProgress, sound, fullMotion } from './state.js';
import { ROOMS, STEPS, SNACKS, roomById, stepsOf, roomOpen, lockLine, lockedLines, snackWaits, priceOf, canRestore, restore, snackOf, chooseSnack } from './library.js';
import { ROOM_W, ROOM_H, drawRoom } from './art/library.js';
import { BOOKS } from './books.js';
import { isBookFinished } from './book-progress.js';
import { LIBRARIANS } from './librarians.js';
import { setText } from './icons.js';

const DENSITY = 2, SETTLE_MS = 800;   // after a step is bought, a second tap inside this time buys nothing
let picked = 'cafe', settleUntil = 0, fresh = null;
const cache = new Map();

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const button = (cls, text) => { const b = el('button', cls, text); b.type = 'button'; return b; };

/** What the player really has, for the Gallery's walls. */
const hasNow = () => ({
  spines: BOOKS.map((b) => (isBookFinished(progress, b.id) ? b.spine : null)),
  who: LIBRARIANS.filter((l) => l.book).map((l) => ({ id: l.id, found: progress.books.librarians.includes(l.id) })),
  cleared: progress.cleared.length,
});

/** The room's picture in this state: drawn the first time only. */
function picture(id, n) {
  const has = id === 'gallery' ? hasNow() : null, key = `${id}:${n}:${has ? JSON.stringify(has) : ''}`;
  let c = cache.get(key);
  if (!c) {
    c = document.createElement('canvas'); c.width = ROOM_W * DENSITY; c.height = ROOM_H * DENSITY;
    const g = c.getContext('2d'); g.scale(DENSITY, DENSITY); drawRoom(g, id, n, has);
    cache.set(key, c);
  }
  return c;
}

function card(r, again) {
  const n = stepsOf(progress, r.id);
  const b = button('lib-card' + (r.id === picked ? ' picked' : '') + (fresh === r.id ? ' fresh' : ''));
  b.dataset.room = r.id; b.setAttribute('aria-pressed', String(r.id === picked));
  b.setAttribute('aria-label', `${r.name}, ${n} of ${STEPS} steps restored${roomOpen(progress, r.id) ? '' : `. ${lockLine(r.id)}`}`);
  const c = el('canvas'); c.width = ROOM_W * DENSITY; c.height = ROOM_H * DENSITY; c.getContext('2d').drawImage(picture(r.id, n), 0, 0);
  const locked = !n && !roomOpen(progress, r.id);
  const dots = el('span', locked ? 'lib-lock' : 'lib-dots');   // a shut room wears a padlock where the steps would be
  if (!locked) for (let i = 0; i < STEPS; i++) dots.appendChild(el('i', i < n ? 'on' : ''));
  const foot = el('span', 'lib-foot'); foot.append(el('span', 'lib-name', r.name), dots);
  b.append(c, foot);
  b.addEventListener('click', () => { picked = r.id; sound.play('click'); again(`.lib-card[data-room="${r.id}"]`); });
  return b;
}

/** `changed()` redraws the fines at the top; `waiting()` = the waiting shift or null. No toast: it would cover the picture that just changed. */
export function renderLibrary(panel, { changed, waiting }) {
  const again = (focus) => { renderLibrary(panel, { changed, waiting }); panel.querySelector(focus)?.focus(); };
  panel.textContent = '';

  const wall = el('div', 'lib-wall');
  for (const r of ROOMS) wall.appendChild(card(r, again));
  fresh = null;

  const r = roomById(picked), n = stepsOf(progress, r.id), open = roomOpen(progress, r.id);
  const info = el('div', 'lib-info'), text = el('div', 'lib-text');
  text.appendChild(el('strong', '', `${r.name}: ${r.line}`));
  if (r.id === 'gallery' && n) {
    const has = hasNow();
    text.appendChild(el('span', '', `${has.spines.filter(Boolean).length} of ${has.spines.length} books · ${has.who.filter((w) => w.found).length} of ${has.who.length} librarians · ${has.cleared} chapters cleared`));
  }
  if (r.now && n) text.appendChild(el('span', '', r.now[n - 1]));
  if (!open && !n) for (const line of lockedLines(r.id)) { const s = el('span'); setText(s, line); text.appendChild(s); }
  else text.appendChild(el('span', '', n < STEPS ? `Next: ${r.steps[n].replace(': ', ', ')}` : 'Fully restored.'));
  if (r.id === 'cafe' && n) {
    const tray = el('div', 'lib-snacks');
    for (const s of SNACKS.filter((x) => x.step <= n)) {
      const on = snackOf(progress)?.id === s.id;
      const b = button('lib-snack', `${s.icon} ${s.gain}`);
      b.dataset.snack = s.id; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', `${s.name}, ${s.gain}`);
      b.addEventListener('click', () => { setProgress(chooseSnack(progress, s.id)); saveProgress(); sound.play('click'); again(`[data-snack="${s.id}"]`); });
      tray.appendChild(b);
    }
    if (snackWaits(waiting(), snackOf(progress)?.id)) tray.appendChild(el('span', 'lib-from', 'From your next shift'));
    text.appendChild(tray);
  }
  info.appendChild(text);

  const price = priceOf(progress, r.id);
  if (price !== null && (open || n)) {
    const b = button('lib-restore' + (canRestore(progress, r.id) ? ' primary' : ''), `Restore ${price.toLocaleString()} 🪙`);
    b.disabled = !canRestore(progress, r.id);
    b.addEventListener('click', () => {
      if (performance.now() < settleUntil || !canRestore(progress, r.id)) return;
      settleUntil = performance.now() + SETTLE_MS;
      setProgress(restore(progress, r.id)); saveProgress(); sound.play('upgrade');
      fresh = fullMotion() ? r.id : null;   // less motion: the picture changes, nothing else
      changed(); again('.lib-restore:not(:disabled)');
    });
    info.appendChild(b);
  }
  panel.append(wall, info);
}
