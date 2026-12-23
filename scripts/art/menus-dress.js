// Runs in the page (served by menus-stage.mjs): puts the 2.2 menu style on the screen that is showing. Only ADDS classes, wrappers and pictures
// to what the game already built; step 2 moves these few additions into screens.js and main.js. dress(name, opt): opt = perk card option a, b or c.
import { icon } from '/src/art/menu-icons.js';
import { drawWho } from '/src/art/librarians.js';
import { drawPicture, drawCover, CHAPTERS } from '/src/art/shelf.js';
import { FOE_PORTRAIT } from '/src/art/menu-foes.js';
import { drawLoop } from '/src/card-loops.js';
import { cardLook } from '/src/look-moments.js';
import { PERK_COLOR } from '/src/art/menu-colors.js';

const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
const el = (tag, cls, html = '') => { const n = document.createElement(tag); if (cls) n.className = cls; n.innerHTML = html; return n; };
/** The coin emoji becomes our coin, wherever it stands in a text. */
function coins(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), t = []; while (w.nextNode()) if (w.currentNode.data.includes('🪙')) t.push(w.currentNode);
  for (const n of t) { const s = el('span', '', n.data.replace(/🪙/g, icon('coin', 'coin-i'))); n.replaceWith(...s.childNodes); }
}
function paint(c, fn) { const w = c.clientWidth, h = c.clientHeight, d = 2; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = 'round'; g.lineCap = 'round'; fn(g, w, h); }
function plate(g, w, h, a, b, glow) {
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h);
  const r = g.createRadialGradient(w / 2, h * 0.5, 0, w / 2, h * 0.5, w * 0.6); r.addColorStop(0, glow); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h);
}
function end(name) {
  const O = window.__overdue, won = name !== 'over', dl = $('#goStats'), main = $('#gameover .cols > div'), rows = new Map(); let k = null;
  for (const n of [...dl.children]) if (n.tagName === 'DT') k = n; else rows.set(k.textContent, [k, n]);
  dl.textContent = ''; const put = (cls, label) => { const d = el('div', cls), [t, v] = rows.get(label); d.append(t, v); rows.delete(label); return d; };
  const book = [...rows.keys()][0], where = put('s-where', book), room = rows.get('Room reached')[1].textContent, [at, of] = room.match(/\d+/g).map(Number);
  where.append(el('span', 'rooms', `${Array.from({ length: of }, (_, i) => `<i class="${won || i < at - 1 ? 'on' : i === at - 1 ? 'stop' : ''}"></i>`).join('')}<span>${at}/${of}</span>`)); $('.rooms', where).title = 'Room reached';
  const f = el('div', 's-fines'), v = rows.get('Fines banked')[1].textContent, more = v.replace(/^\+[\d,]+ 🪙/, '').split('·').map((s) => s.trim().replace(/[()]/g, '')).filter(Boolean);
  f.innerHTML = `<div class="big">${icon('coin')}<span>${v.match(/^\+[\d,]+/)[0]}</span></div><div class="note"><span>Fines banked</span>${more.map((m) => `<span>${m}</span>`).join('')}</div>`; const left = put('left', 'Fines to spend'); f.append(left);
  dl.append(where, f, put('s-num', 'Disturbances shushed'), put('s-num', 'Best combo'), put('s-num', 'Time on shift'));
  const face = el('div', 'go-face', `<canvas></canvas>${won ? '' : '<b><small>Stopped by</small>Loud Patron</b>'}`); main.prepend(face);
  const rew = el('div', 'rewards');
  if (rows.has('Unlocked')) { const u = put('s-unlock', 'Unlocked'), c = el('canvas'); $('dd', u).textContent = $('dd', u).textContent.replace('🔓 ', ''); const w = el('dl', ''); w.style.cssText = 'margin:0;display:flex'; u.style.flex = 1; u.prepend(c); const tx = el('div'); tx.append(...$$('dt,dd', u)); u.append(tx); w.append(u); rew.append(w); }
  const lost = $('#goLost'); if (!lost.hidden) rew.append(lost); if (rew.children.length) { dl.after(rew); main.classList.add('won'); }
  coins($('#gameover'));
  paint($('canvas', face), (g, w, h) => {
    if (won) {
      plate(g, w, h, '#24508f', '#5b8fc9', 'rgba(255,214,120,.55)');
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.fillStyle = 'rgba(255,236,170,.2)'; g.beginPath(); g.moveTo(w / 2, h * 0.52); g.lineTo(w / 2 + Math.cos(a - 0.12) * w, h * 0.52 + Math.sin(a - 0.12) * w); g.lineTo(w / 2 + Math.cos(a + 0.12) * w, h * 0.52 + Math.sin(a + 0.12) * w); g.fill(); }
      if (name === 'book') { const bw = w * 0.42; g.save(); g.translate(w * 0.06, h * 0.05); g.rotate(-0.06); drawCover(g, 'nightshift', bw); g.restore(); const n = Math.min(w * 0.72, h * 0.74); drawWho(g, 'courier', true, w - n * 0.98, h - n * 0.98, n, n, 2); }
      else { const n = Math.min(w, h) * 0.97; drawWho(g, 'courier', true, (w - n) / 2, h - n * 0.98, n, n, 2); }
    } else {
      plate(g, w, h, '#4a1c33', '#b04a42', 'rgba(255,190,110,.5)'); const k2 = Math.min(w, h) / 104;
      for (const m of [50, 66, 82, 98]) { g.strokeStyle = `rgba(255,214,120,${26 / m})`; g.lineWidth = 4; g.beginPath(); g.arc(w / 2 + 12 * k2, h * 0.52, m * k2, 0, 7); g.stroke(); }
      g.translate(w / 2, h * 0.52); g.scale(k2, k2); FOE_PORTRAIT.patron(g);
    }
  });
  if (won) paint($('.s-unlock canvas'), (g, w, h) => (name === 'book' ? drawPicture(g, CHAPTERS.sunken.chapters[0][0], w, h) : drawPicture(g, 'restricted', w, h)));
}
async function perks(opt) {
  const O = window.__overdue; O.game.state = 'preview'; await new Promise((r) => setTimeout(r, 60));   // the game's own card loop stops, so it leaves these pictures alone
  $('#cards').classList.add(`opt-${opt}`); $('#cards').classList.toggle('dealing', false);
  for (const card of $$('#cards .card')) {
    for (const p of ['minHeight', 'paddingBottom']) card.style[p] = ''; card.style.setProperty('--pc', PERK_COLOR[card.dataset.perk] || '#2f6fc0');
    const look = cardLook(card.dataset.perk, O.game.owned); if (!look) continue;
    const c = el('canvas', 'pic'); card.insertBefore(c, $('.lvl', card));
  }
  for (const c of $$('#cards .pic')) { const look = cardLook(c.closest('.card').dataset.perk, O.game.owned), w = c.clientWidth, h = c.clientHeight; c.width = w * 2; c.height = h * 2; drawLoop(c.getContext('2d'), h * 2 / 46, w / (h / 46), look, 0.6, false); }
}
function shop() {
  $('#shop').classList.add('dressed'); coins($('#shop'));
  const ids = $$('#shopList .buy').map((b) => b.dataset.reno);
  $$('#shopList .reno').forEach((li, i) => {
    $('.icon', li).innerHTML = icon(ids[i]); const lv = $('.lvl', li), m = lv.textContent.match(/(\d+)\/(\d+)/);
    if (m) lv.innerHTML = `<span class="bar">${Array.from({ length: +m[2] }, (_, k) => `<i class="${k < +m[1] ? 'on' : ''}"></i>`).join('')}</span>${m[0]}`;
  });
}
export async function dress(name, opt = 'c') {
  const link = el('link'); link.rel = 'stylesheet'; link.href = '/src/menus.css'; await new Promise((r) => { link.onload = r; document.head.append(link); });
  if (['cleared', 'book', 'over'].includes(name)) end(name); else if (name.startsWith('perks')) await perks(opt); else if (name === 'shop') shop();
}
