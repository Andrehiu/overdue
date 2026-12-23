// The library screen (#library): the picture (one bay per room), and under it the room that is picked.
import { $, progress, saveProgress, setProgress, sound } from './state.js';
import { STEPS, SNACKS, shownRooms, roomById, stepsOf, roomOpen, priceOf, canRestore, restore, snackOf, chooseSnack } from './library.js';
import { drawBay } from './art/library.js';
import { BOOKS, bookById } from './books.js';
import { isBookFinished } from './book-progress.js';
import { librarianById } from './librarians.js';

let picked = 'cafe';
const BAY = { w: 150, h: 124 };
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** What the Gallery shows for the steps restored so far. */
function gallery(n) {
  const names = (list, none) => (list.length ? list.join(' · ') : none);
  const out = [];
  if (n >= 1) out.push(`Spines: ${names(BOOKS.filter((b) => isBookFinished(progress, b.id)).map((b) => b.name), 'none finished yet')}`);
  if (n >= 2) out.push(`Librarians: ${names(progress.books.librarians.map((id) => librarianById(id)?.name).filter(Boolean), 'none rescued yet')}`);
  if (n >= 3) out.push(`Trophies: ${progress.cleared.length} chapters cleared · 🪙 ${progress.lifetime.toLocaleString()} earned in all`);
  return out;
}

export function renderLibrary(say) {
  const rooms = shownRooms();
  if (!rooms.some((r) => r.id === picked)) picked = rooms[0].id;
  $('#library .fine-balance').textContent = `🪙 ${progress.fines.toLocaleString()}`;

  const wall = $('#libWall');
  wall.textContent = '';
  for (const r of rooms) {
    const n = stepsOf(progress, r.id), open = roomOpen(progress, r.id);
    const b = el('button', 'lib-bay' + (r.id === picked ? ' picked' : ''));
    b.type = 'button'; b.dataset.room = r.id; b.setAttribute('aria-pressed', String(r.id === picked));
    const c = el('canvas'); c.width = BAY.w * 2; c.height = BAY.h * 2;
    const g = c.getContext('2d'); g.scale(2, 2); drawBay(g, BAY.w, BAY.h, r.id, n);
    b.append(c, el('span', 'lib-name', `${r.icon} ${r.name}`), el('small', '', open || n ? `${'●'.repeat(n)}${'○'.repeat(STEPS - n)}` : '🔒'));
    b.addEventListener('click', () => { picked = r.id; sound.play('click'); renderLibrary(say); document.querySelector(`#libWall [data-room="${r.id}"]`)?.focus(); });
    wall.appendChild(b);
  }

  const r = roomById(picked), n = stepsOf(progress, r.id), open = roomOpen(progress, r.id);
  const info = $('#libInfo');
  info.textContent = '';
  const text = el('div', 'lib-text');
  text.append(el('strong', '', `${r.name}: ${r.line}`));
  if (!open && !n) text.append(el('small', '', `Finish ${bookById(r.book).name} to start work here.`));
  else if (n < STEPS) text.append(el('small', '', `Next: ${r.steps[n]}`));
  else text.append(el('small', '', 'Fully restored.'));
  if (r.id === 'map' && n) text.append(el('small', 'lib-have', `Now: ${r.steps[n - 1]}. Shown on the door screen.`));
  if (r.id === 'gallery') for (const t of gallery(n)) text.append(el('small', 'lib-have', t));
  info.appendChild(text);

  const price = priceOf(progress, r.id);
  if (price !== null && (open || n)) {
    const b = el('button', 'buy' + (canRestore(progress, r.id) ? ' affordable' : ''), `Restore 🪙 ${price.toLocaleString()}`);
    b.type = 'button'; b.id = 'libRestore'; b.disabled = !canRestore(progress, r.id);
    b.addEventListener('click', () => {
      if (!canRestore(progress, r.id)) return;
      setProgress(restore(progress, r.id)); saveProgress(); sound.play('upgrade'); say(`${r.icon} ${r.name}: ${r.steps[stepsOf(progress, r.id) - 1]}`);
      renderLibrary(say);
    });
    info.appendChild(b);
  }

  const tray = $('#libSnacks');
  tray.textContent = '';
  tray.hidden = !(r.id === 'cafe' && n);
  if (!tray.hidden) {
    tray.append(el('small', '', 'Your snack:'));
    for (const s of SNACKS) {
      const on = snackOf(progress)?.id === s.id;
      const b = el('button', 'lib-snack' + (on ? ' picked' : ''), `${s.icon} ${s.gain}`);
      b.type = 'button'; b.dataset.snack = s.id; b.disabled = n < s.step; b.title = s.name; b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => { setProgress(chooseSnack(progress, s.id)); saveProgress(); sound.play('click'); renderLibrary(say); });
      tray.appendChild(b);
    }
  }
}
