// Lays out the end of a shift: the portrait, the fines, three numbers and the rewards. screens.js decides what to say (the rows); this only places it.
import { $, enemies, game, tipSeen } from './state.js';
import { ENDING_FLAG } from './ending-flow.js';
import { icon } from './art/menu-icons.js';
import { setText } from './icons.js';
import { drawWho } from './art/librarians.js';
import { drawPicture, drawCover, signCover } from './art/shelf.js';
import { drawFoe, foeFor } from './art/menu-foes.js';
import { bookOf } from './books.js';
import { LIBRARIANS } from './librarians.js';
import { WINGS } from './story.js';
import { ROOM_W, ROOM_H, drawRoom } from './art/library.js';

const el = (tag, cls = '', html = '') => { const n = document.createElement(tag); if (cls) n.className = cls; n.innerHTML = html; return n; };
/** Paint `fn(g, w, h)` on a canvas at the size it is shown, again whenever that size changes. */
function paint(c, fn) {
  const draw = () => {
    const w = c.clientWidth, h = c.clientHeight, d = Math.min(3, window.devicePixelRatio || 1);
    if (!w || !h || c.dataset.at === `${w} ${h}`) return;
    c.dataset.at = `${w} ${h}`; c.width = Math.round(w * d); c.height = Math.round(h * d);
    const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = g.lineCap = 'round'; fn(g, w, h, d);
  };
  new ResizeObserver(draw).observe(c);
}
function plate(g, w, h, top, low, glow) {
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, top); q.addColorStop(1, low); g.fillStyle = q; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.6); r.addColorStop(0, glow); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
}
function winner(g, w, h, d) {   // tonight's librarian on night blue with gold rays; a finished book is held up beside them
  plate(g, w, h, '#24508f', '#5b8fc9', 'rgba(255,214,120,.55)');
  g.fillStyle = 'rgba(255,236,170,.2)';
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, y = h * 0.52, far = w + h; g.beginPath(); g.moveTo(w / 2, y); g.lineTo(w / 2 + Math.cos(a - 0.12) * far, y + Math.sin(a - 0.12) * far); g.lineTo(w / 2 + Math.cos(a + 0.12) * far, y + Math.sin(a + 0.12) * far); g.fill(); }
  const book = bookOf(game.wingN);
  if (book.main.at(-1) === game.wingN) {
    const n = Math.min(w * 0.72, h * 0.74); g.save(); g.translate(w * 0.06, h * 0.05); g.rotate(-0.06); const cw = Math.min(w * 0.42, h * 0.5); drawCover(g, book.id, cw); if (tipSeen(ENDING_FLAG)) signCover(g, cw); g.restore(); drawWho(g, game.who, true, w - n * 0.98, h - n * 0.98, n, n, d);
  } else { const n = Math.min(w, h) * 0.97; drawWho(g, game.who, true, (w - n) / 2, h - n * 0.98, n, n, d); }
}
function loser(g, w, h, d) { plate(g, w, h, '#4a1c33', '#b04a42', 'rgba(255,190,110,.5)'); drawFoe(g, foeFor(game.lastHit, enemies.find((e) => e.bossKind)?.bossKind || '', game.wingN), w, h, d); }

/** The seven small books: how far you got. */
function pips(text) {
  const [at, of] = text.match(/\d+/g).map(Number), won = text.includes('✓');
  return el('span', 'rooms', `${Array.from({ length: of }, (_, i) => `<i class="${won || i < at - 1 ? 'on' : i === at - 1 ? 'stop' : ''}"></i>`).join('')}<span>${at}/${of}</span>`);
}

/** `rows` = [label, value] pairs in reading order. */
export function layEnd(rows, { won, story, unlocked, librarians = [], room = null }) {
  const dl = $('#goStats'), main = $('#gameover .cols > div'), left = new Map(rows.map(([k, v]) => [k, String(v)]));
  for (const old of main.querySelectorAll('.go-face, .rewards')) { const lost = old.querySelector('#goLost'); if (lost) old.after(lost); old.remove(); }
  $('#gameover').className = `screen ${won ? 'won' : 'lost'} ${story ? 'story' : 'endless'}`;
  dl.textContent = '';
  const pair = (cls, label, value = left.get(label)) => {
    const d = el('div', cls), t = el('dt'), v = el('dd'); t.textContent = label; setText(v, value); d.append(t, v); left.delete(label); return d;
  };
  const face = el('div', 'go-face', '<canvas aria-hidden="true"></canvas>');
  const by = left.get('Stopped by'); left.delete('Stopped by');
  if (by) { const b = el('b', '', '<small>Stopped by</small>'); b.append(by); face.append(b); }
  main.prepend(face);
  if (story) {
    const room = left.get('Room reached'); left.delete('Room reached');
    const where = pair('s-where', rows[0][0]), r = el('dd', 'where-room'); r.append(pips(room)); const label = el('dt', 'sr'); label.textContent = 'Room reached'; where.append(label, r); dl.append(where);
  } else {   // "18,240 ★ new personal best": the number large, the rest a note
    const s = pair('s-score', 'Score'), d = s.lastChild, [n, ...rest] = d.textContent.split(' ');
    d.textContent = n; if (rest.length) { const b = el('dd', 's-best'); b.textContent = rest.join(' '); s.append(b); } dl.append(s);
  }
  // "+137 🪙 (first clear!) · 55 from noise": the amount large, the rest as small notes
  const banked = left.get('Fines banked'), [, amount] = banked.match(/^(\+[\d,]+)/), notes = banked.slice(amount.length).replace('🪙', '').split('·').map((s) => s.trim().replace(/^\(|\)$/g, '')).filter(Boolean);
  const fines = el('div', 's-fines', `<dt>Fines banked${notes.map((n) => `<span>${n}</span>`).join('')}</dt><dd class="big">${icon('coin')}<span>${amount}</span></dd>`);
  left.delete('Fines banked'); fines.append(...pair('', 'Fines to spend').childNodes); dl.append(fines);
  const prize = left.get('Unlocked'); left.delete('Unlocked');
  for (const k of [...left.keys()]) dl.append(pair('s-num', k));
  const rewards = el('div', 'rewards');
  if (prize) {
    const u = el('div', 's-unlock', '<canvas aria-hidden="true"></canvas><p><small>Unlocked</small></p>'); u.lastChild.append(prize.replace('🔓 ', '')); rewards.append(u);
    paint(u.firstChild, (g, w, h) => drawPicture(g, WINGS[unlocked - 1].id, w, h));
  }
  if (librarians.length) {
    const u = el('div', 's-unlock s-newlib', '<canvas aria-hidden="true"></canvas><p><small></small></p>'), ids = librarians.map((n) => LIBRARIANS.find((l) => l.name === n).id);
    u.lastChild.firstChild.textContent = 'New librarian';
    u.lastChild.append(librarians.join(', ')); rewards.append(u);
    paint(u.firstChild, (g, w, h, d) => ids.forEach((id, i) => drawWho(g, id, true, (i * w) / ids.length, 0, w / ids.length, h, d)));
  }
  if (room) {   // a finished book lets a room of the library be rebuilt: said once, here
    const u = el('div', 's-unlock s-room', '<canvas aria-hidden="true"></canvas><p><small>Renovations</small></p>'); u.lastChild.append(`The ${room.name} can be rebuilt`); rewards.append(u);
    paint(u.firstChild, (g, w, h) => { const k = Math.max(w / ROOM_W, h / ROOM_H); g.translate((w - ROOM_W * k) / 2, (h - ROOM_H * k) / 2); g.scale(k, k); drawRoom(g, room.id, 0, null); });
  }
  rewards.append($('#goLost')); dl.after(rewards);   // .rewards:empty-looking rows are hidden in CSS while #goLost is hidden
  paint(face.firstChild, won ? winner : loser);
}
