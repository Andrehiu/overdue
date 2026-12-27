// The Codex by book: Field Notes grouped by the book each creature lives in, the torn pages and the librarians.
// Only books that are built are listed. It reads the save (progress.books) and never writes it.
import './book-art.js';
import { drawPicture } from './art/shelf.js';
import { drawWho } from './art/librarians.js';
import { drawFoe, foeFor } from './art/menu-foes.js';
import { $, progress, tips } from './state.js';
import { BOOKS, isBuilt } from './books.js';
import { isOpen } from './book-progress.js';
import { LIBRARIANS } from './librarians.js';
import { hintFor } from './torn-pages.js';
import { WINGS, bossRoom } from './story.js';
import { chapterBoss } from './boss-names.js';
import { CUT, PAGE_LINES, bossNote } from './story-lines.js';
import { letterRows, isSigned } from './letter.js';
import { NAME } from './art/library-card.js';
import { CREATURES, isMet } from './codex-creatures.js';

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const built = () => BOOKS.filter((b) => isBuilt(b, WINGS.length));
function entry(list, has, icon, name, note) {
  const li = el('li', has ? 'found' : 'locked'), body = el('div');
  body.append(el('strong', '', name), el('small', '', note)); li.append(icon, body); list.appendChild(li);
}
function canvas(w, h, draw) {
  const c = el('canvas', 'codex-art'), d = Math.min(2, window.devicePixelRatio || 1);
  c.width = w * d; c.height = h * d; c.style.width = `${w}px`; c.style.height = `${h}px`; c.setAttribute('aria-hidden', 'true');
  const g = c.getContext('2d'); g.scale(d, d); draw(g, d);
  return c;
}

/** Every line he wrote on the library cards, in order; his name under it once the ending has told it. */
function renderLetter() {
  const list = $('#codexLetter'); list.textContent = '';
  for (const r of letterRows(progress)) { const li = el('li', r.line ? 'found' : 'locked'), body = el('div'); body.append(el('strong', '', r.line || '???'), el('small', '', r.line ? r.book : `In the back of ${r.book}`)); li.append(body); list.appendChild(li); }
  if (isSigned(progress, tips.seen)) list.appendChild(el('li', 'signed', NAME));
}

export function renderCodexBooks(codex) {
  renderLetter();
  const notes = $('#codexCreatures'), pages = $('#codexPages'), who = $('#codexWho');
  notes.textContent = pages.textContent = who.textContent = '';
  for (const b of built()) {
    notes.appendChild(el('li', 'group', b.name));
    for (const c of CREATURES.filter((x) => x.book === b.id)) {
      const has = isMet(c, BOOKS, codex.seen, progress.best);
      entry(notes, has, has ? canvas(40, 40, (g, d) => drawFoe(g, c.type, 40, 40, d)) : el('span', 'icon', '?'), has ? c.name : '???', has ? c.how : `Lives in ${b.name}`);
    }
    for (const w of b.main) {   // the chapter bosses you have reached
      const boss = chapterBoss(w);
      if (boss && (progress.cleared.includes(w) || (progress.best?.[w] || 0) >= bossRoom(w))) entry(notes, true, canvas(40, 40, (g, d) => drawFoe(g, foeFor('author', '', w), 40, 40, d)), boss.name, bossNote(boss, progress.cleared));
    }
    if (b.lost.length) pages.appendChild(el('li', 'group', b.name));
    for (const w of b.lost) {
      const has = isOpen(progress, w), def = WINGS[w - 1];
      entry(pages, has, has ? canvas(48, 32, (g) => drawPicture(g, def.id, 48, 32)) : el('span', 'icon', '?'), has ? def.name : '???', has ? PAGE_LINES[w] || 'Lost chapter, found' : hintFor(w));
    }
    for (const l of LIBRARIANS.filter((x) => x.book === b.id)) {
      const has = !!progress.books?.librarians?.includes(l.id);
      entry(who, has, canvas(40, 40, (g, d) => drawWho(g, l.id, has, 0, 0, 40, 40, d)), has ? l.name : '???', has ? l.line : `Hidden in ${b.name}`);
      if (has && CUT[l.id]) who.lastChild.lastChild.append(el('small', 'cut', CUT[l.id]));
    }
  }
}
