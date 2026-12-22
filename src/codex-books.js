// The Codex by book: Field Notes grouped by the book each creature lives in, the torn pages and the librarians.
// Only books that are built are listed. It reads the save (progress.books) and never writes it.
import './book-art.js';
import { drawPicture } from './art/shelf.js';
import { drawWho } from './art/librarians.js';
import { $, progress } from './state.js';
import { BOOKS, isBuilt } from './books.js';
import { isOpen } from './book-progress.js';
import { LIBRARIANS } from './librarians.js';
import { hintFor } from './torn-pages.js';
import { WINGS } from './story.js';

/** Creatures, by book. `enemy:<type>` goes into codex.seen the first time one appears (same saved shape, only new ids). */
export const CREATURES = [
  { book: 'nightshift', id: 'enemy:bunny', icon: '🐰', name: 'Dust Bunny', how: 'Hops after you.' },
  { book: 'nightshift', id: 'enemy:notice', icon: '📄', name: 'Overdue Notice', how: 'Fast, zig-zagging paperwork.' },
  { book: 'nightshift', id: 'enemy:patron', icon: '📢', name: 'Loud Patron', how: 'Keeps away and shouts sound rings. Dash through them.' },
  { book: 'nightshift', id: 'enemy:worm', icon: '🐛', name: 'Bookworm', how: 'A chain. Shoot the head and the next segment takes over.' },
  { book: 'nightshift', id: 'enemy:golem', icon: '🗿', name: 'Late Fee Golem', how: 'Tanky, bursts into coins.' },
  { book: 'sunken', id: 'enemy:eel', icon: '🐍', name: 'Ink Eel', how: 'Swims under the water, then surfaces and spits a fan of pages. Only hittable while it is up.' },
  { book: 'sunken', id: 'enemy:boat', icon: '⛵', name: 'Paper Boat', how: 'Drifts on the water and drops an Overdue Notice on the walkway every few seconds. Fragile.' },
];

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const built = () => BOOKS.filter((b) => isBuilt(b, WINGS.length));
function entry(list, has, icon, name, note) {
  const li = el('li', has ? 'found' : 'locked'), body = el('div');
  body.append(el('strong', '', name), el('small', '', note)); li.append(icon, body); list.appendChild(li);
}
function canvas(w, h, draw) {
  const c = el('canvas', 'codex-art'), d = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * d; c.height = h * d; c.style.width = `${w / 16}em`; c.style.height = `${h / 16}em`; c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d'); g.scale(d, d); draw(g, d);
  return c;
}

export function renderCodexBooks(codex) {
  const notes = $('#codexCreatures'), pages = $('#codexPages'), who = $('#codexWho');
  notes.textContent = pages.textContent = who.textContent = '';
  for (const b of built()) {
    notes.appendChild(el('li', 'group', b.name));
    for (const c of CREATURES.filter((x) => x.book === b.id)) {
      const has = codex.seen.has(c.id);
      entry(notes, has, el('span', 'icon', has ? c.icon : '?'), has ? c.name : '???', has ? c.how : `Lives in ${b.name}`);
    }
    if (b.lost.length) pages.appendChild(el('li', 'group', b.name));
    for (const w of b.lost) {
      const has = isOpen(progress, w), def = WINGS[w - 1];
      entry(pages, has, has ? canvas(48, 32, (g) => drawPicture(g, def.id, 48, 32)) : el('span', 'icon', '?'), has ? def.name : '???', has ? 'Lost chapter, found' : hintFor(w));
    }
    for (const l of LIBRARIANS.filter((x) => x.book === b.id)) {
      const has = !!progress.books?.librarians?.includes(l.id);
      entry(who, has, canvas(40, 40, (g, d) => drawWho(g, l.id, has, 0, 0, 40, 40, d)), has ? l.name : '???', has ? l.line : `Hidden in ${b.name}`);
    }
  }
}
