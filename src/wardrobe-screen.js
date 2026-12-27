// The Looks tab of the Renovations screen (2.2): try on outfits and book covers, buy them, wear them. Rules and prices: src/wardrobe.js; art: src/art/outfits.js.
// Tapping a card only tries it on. Plain buttons and small canvases: the page is built once and then only repainted.
import { progress, saveProgress, setProgress, sound } from './state.js';
import { COVERS, OUTFITS, buyItem, canBuyItem, kindOf, nameOfItem, outfitNote, ownsItem, priceOf, wearItem, wearing } from './wardrobe.js';
import { drawPerson, drawTome } from './art/outfits.js';
import { setText } from './icons.js';
import { tonight } from './librarians.js';

const el = (tag, cls = '', text = '') => { const n = document.createElement(tag); if (cls) n.className = cls; n.textContent = text; return n; };
const view = { outfit: 'courier', cover: 'plain', at: 'courier' };   // what is tried on, and the card tapped last
let onSpent = () => {};
const looks = new Map();   // panel -> its parts

/** A canvas that draws `fn(g, w, h)` at the size it is shown; `again()` redraws it. */
function picture(cls, fn) {
  const c = el('canvas', cls); c.setAttribute('aria-hidden', 'true');
  c.again = () => {
    const w = c.clientWidth, h = c.clientHeight, d = Math.min(3, window.devicePixelRatio || 1); if (!w || !h) return;
    c.width = Math.round(w * d); c.height = Math.round(h * d);
    const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = g.lineCap = 'round'; fn(g, w, h);
  };
  new ResizeObserver(c.again).observe(c);
  return c;
}
/** The courier standing on the bottom edge of the box, hat and all. */
function person(g, w, h, outfit, cover) { const k = Math.min(h / 96, w / 90); g.translate(w / 2, h - 44 * k); g.scale(k, k); drawPerson(g, outfit, cover); }
function book(g, w, h, id) { const k = Math.min(h / 50, w / 42); g.translate(w / 2, h / 2); g.rotate(-0.12); g.scale(k, k); drawTome(g, id); }

function build(panel) {
  const box = el('div', 'wardrobe'), side = el('div', 'wr-try'), rows = el('div', 'wr-rows'), cards = new Map();
  const big = picture('wr-big', (g, w, h) => person(g, w, h, view.outfit, view.cover));
  const name = el('strong'), note = el('small'), act = el('button', 'primary wr-go'); act.type = 'button'; name.setAttribute('aria-live', 'polite');
  side.append(big, name, note, act);
  for (const [title, who, items] of [['Outfits', 'for the Book Courier', OUTFITS], ['Books you throw', 'for every librarian', COVERS]]) {
    const h = el('h3', '', title), list = el('div', 'wr-cards'); h.append(el('small', '', who));
    for (const it of items) {
      const b = el('button', 'wr-card'), state = el('small'); b.type = 'button'; b.dataset.look = it.id;
      b.append(picture('', items === OUTFITS ? (g, w, h) => person(g, w, h, it.id, 'plain') : (g, w, h) => book(g, w, h, it.id)), el('span', '', it.name), state);
      b.addEventListener('click', () => { view[kindOf(it.id)] = view.at = it.id; sound.play('click'); show(panel); });
      cards.set(it.id, { b, state }); list.append(b);
    }
    rows.append(h, list);
  }
  act.addEventListener('click', () => {
    const id = view.at, own = ownsItem(progress, id), next = own ? wearItem(progress, id) : buyItem(progress, id);
    if (next === progress) return;
    setProgress(next); saveProgress(); sound.play(own ? 'click' : 'upgrade'); onSpent(); show(panel);
  });
  box.append(side, rows); panel.replaceChildren(box);
  return { cards, big, name, note, act };
}
function show(panel) {
  const p = looks.get(panel), on = wearing(progress), id = view.at, own = ownsItem(progress, id), isOn = on[kindOf(id)] === id, short = priceOf(id) - progress.fines;
  for (const [i, { b, state }] of p.cards) {
    b.setAttribute('aria-pressed', String(i === id));
    const mine = ownsItem(progress, i); setText(state, on[kindOf(i)] === i ? 'On' : mine ? 'Yours' : `${priceOf(i).toLocaleString('en-US')} 🪙`); state.className = mine ? 'mine' : '';
  }
  p.name.textContent = nameOfItem(id); p.note.textContent = !own && short > 0 ? `${short.toLocaleString('en-US')} more fines to go.` : outfitNote(id, tonight(progress.books?.who, 'story', progress.books?.librarians || [])) || 'Only a look. Plays the same.';
  setText(p.act, isOn ? 'On' : own ? (kindOf(id) === 'outfit' ? 'Wear' : 'Use') : `Buy ${priceOf(id).toLocaleString('en-US')} 🪙`);
  p.act.disabled = isOn || (!own && !canBuyItem(progress, id));
  p.big.again();
}
/** Shown (again): what you wear is what you see. `spent` runs after a purchase, to redraw the fines. */
export function renderWardrobe(panel, spent) {
  onSpent = spent || onSpent;
  Object.assign(view, wearing(progress)); view.at = view.outfit;
  if (!looks.has(panel)) looks.set(panel, build(panel));
  show(panel);
}
