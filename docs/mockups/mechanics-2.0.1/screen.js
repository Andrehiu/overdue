// Pictures only: nothing here is loaded by the game. Builds each mock-up screen over a room captured from the real game.
import { drawTideGauge } from '../../../src/art/sunken.js';
import { drawVineNoise } from '../../../src/art/conservatory.js';
import { drawGearNoise } from '../../../src/art/clockwork.js';
import { drawEraserNoise } from '../../../src/art/unwritten.js';
import { drawCover } from '../../../src/art/shelf.js';
const ENV = { time: 0.35, motion: true, look: { x: 0, y: 0 } };
export const BOOKS = [
  { id: 'nightshift', n: 'The Night Shift', c: '#2f6fc0', a: ['1a', 'Loud pays a bonus for every kill, but more monsters come.'], b: ['1b', 'SHHH! banks the bonus. A hit drops half of it.'], tag: ['Loud', 'SHHH!'] },
  { id: 'sunken', n: 'The Sunken Stacks', c: '#1f9a8c', a: ['2a', 'Water rises to the green arrows, faster when loud. It slows you.'], b: ['2b', 'Each SHHH! lets the water down one mark.'], tag: ['Loud', 'SHHH!'] },
  { id: 'horror', n: 'The Horror', c: '#6a4fb0', a: ['3a', 'The Quiet One hunts by sound. Even SHHH! calls it.'], b: ['3b', 'Nothing can kill it. Go quiet and walk away.'], tag: ['Loud', 'Quiet'] },
  { id: 'western', n: 'The Western', c: '#c98a45', a: ['4a', 'The bell rings: a duel! Watch his hand, and wait.'], b: ['4b', 'His hand drops? Tap DRAW to clear the room.'], tag: ['Wait', 'Now!'] },
  { id: 'conservatory', n: 'The Overgrown Conservatory', c: '#4f9a45', a: ['5a', 'Vines close your path, and grow faster when you are loud.'], b: ['5b', 'Your books cut them. Throw to get through.'], tag: ['Loud', 'Throw'] },
  { id: 'clockwork', n: 'The Clockwork Archive', c: '#b08a2c', a: ['6a', 'The floor turns and carries you. Loud makes it faster.'], b: ['6b', 'SHHH! makes it turn the other way.'], tag: ['Loud', 'SHHH!'] },
  { id: 'unwritten', n: 'The Unwritten', c: '#8d86a8', a: ['7a', 'Loud rubs out the floor. Red lines go next.'], b: ['7b', 'SHHH! draws the floor back around you.'], tag: ['Loud', 'SHHH!'] },
];
export function canvas(w, h, draw, z = 1, css = '') {
  const c = document.createElement('canvas'), d = 3; c.width = w * z * d; c.height = h * z * d; c.style.cssText = `position:absolute;width:${w * z}px;height:${h * z}px;${css}`;
  const g = c.getContext('2d'); g.scale(d * z, d * z); g.lineCap = g.lineJoin = 'round'; draw(g); return c;
}
const el = (html, cls = '', css = '') => { const e = document.createElement('div'); e.className = cls; e.style.cssText = css; e.innerHTML = html; return e; };
const glass = (s, x, y, z = 1) => canvas(60, 116, (g) => drawTideGauge(g, 5, 5, s, ENV), z, `left:${x - 5 * z}px;top:${y - 5 * z}px`);
export const chev = (x, y, r, z = 1) => `<svg style="position:absolute;left:${x}%;top:${y}%;width:${30 * z}px;height:${30 * z}px;transform:rotate(${r}deg);overflow:visible" viewBox="0 0 30 30"><g fill="none" stroke-linejoin="round" stroke-linecap="round"><path d="M5 5l10 10L5 25M15 5l10 10-10 10" stroke="#12323a" stroke-width="8"/><path d="M5 5l10 10L5 25M15 5l10 10-10 10" stroke="#d9ff8a" stroke-width="4"/></g></svg>`;
const pic = (id) => `<div class="pic" style="background-image:url(img/${id}.webp)">${id === '2a' ? '<div class="fl">' + chev(37, 39, 215) + chev(63, 27, -90) + chev(83, 52, -20) + '</div>' : ''}</div>`;
/** Option A's page. small = the 667 x 331 phone. */
export function page(b) {
  const half = (k, i) => `<div class="pg"><b class="tag t${i}">${b.tag[i]}</b>${pic(b[k][0])}<p>${b[k][1]}</p></div>`;
  return el(`<h2>${b.n}</h2><div class="cover" style="background:${b.c}">${half('a', 0)}${half('b', 1)}</div><button class="go">Got it</button><small class="again">Read it again: Pause, or the open book</small>`, 'bookpage');
}
const word = (t, x, y, c = '', s = 14) => el(t, 'word ' + c, `left:${x}px;top:${y}px;font-size:${s}px`);
export function screen(name) {
  const small = name.endsWith('-s'), k = small ? name.slice(0, -2) : name, s = el('', 'scr' + (small ? ' small' : ''));
  const bg = (i) => { s.style.backgroundImage = `url(img/${i}${small && !['pause', 'book', 'demo'].includes(i) ? '-s' : ''}.webp)`; };
  const add = (...e) => s.append(...e), S = { level: 1, dir: 1, k: 0.45, noise: 0.72 };
  // where the game puts things today, per phone
  const P = small ? { gx: 10, gy: 74, gz: 0.62, shX: 579, shY: 291, shR: 28, pX: 561, slow: [408, 304] } : { gx: 14, gy: 90, gz: 1, shX: 800, shY: 598, shR: 47, pX: 776, slow: [571, 622] };
  if (k.startsWith('A1')) { const b = BOOKS[+(k[2] || 2) - 1]; bg('calm'); add(el('', 'dim'), el('', 'hush'), page(b)); }
  if (k === 'A2') { bg('rise'); add(glass(S, P.gx, P.gy, P.gz));
    if (small) add(word('RISING', 45, 82, 'up', 13), word('LOUD', 45, 114, 'up', 11.5), word('WATER', 9, 141, '', 11.5)); else add(word('RISING', 66, 104, 'up', 16), word('LOUD', 66, 150, 'up', 13), word('WATER', 13, 197, '', 14));
    add(el('SLOW', 'pill slow', `left:${P.slow[0]}px;top:${P.slow[1]}px`), el('▼ WATER', 'pill down', `left:${P.pX}px;top:${P.shY - P.shR - (small ? 9 : 13)}px`)); }
  if (k === 'B1') { bg('demo'); add(glass({ level: 0, dir: 1, k: 0.5, noise: 0.72 }, P.gx, P.gy));
    add(el(`<svg width="951" height="669"><defs><mask id="m"><rect width="951" height="669" fill="#fff"/><g fill="#000"><rect x="4" y="80" width="74" height="122" rx="18"/><circle cx="800" cy="598" r="56"/><ellipse cx="630" cy="585" rx="110" ry="80"/></g></mask></defs><rect width="951" height="669" fill="rgba(5,3,12,.78)" mask="url(#m)"/><g fill="none" stroke="#ffd54a" stroke-width="4"><rect x="4" y="80" width="74" height="122" rx="18"/><circle cx="800" cy="598" r="56"/></g><g fill="none" stroke="#ffd54a" stroke-width="4" stroke-linecap="round"><path d="M82 140h52M800 540v-58"/></g></svg>`),
      el('<h3>The water</h3>This glass fills, faster when you are loud.<br>Water slows you.', 'bub', 'left:134px;top:92px;width:452px'), el('<h3>SHHH!</h3>Tap it to let the water down.', 'bub', 'left:600px;top:378px;width:316px'), el('Tap to start<small>Read it again: Pause, or the open book</small>', 'tapbar')); }
  if (k === 'B2') { bg('rise'); add(el(`<svg viewBox="0 0 24 24" width="20" height="20"><path d="M12 2c5 7 7 10 7 13a7 7 0 0 1-14 0c0-3 2-6 7-13z" fill="#4fc3dc" stroke="#140a08" stroke-width="2.4"/></svg><i class="f"></i><i class="h"></i><i></i><b>WATER RISING</b>`, 'wbar'), el('SHHH! lowers it', 'pill down', `left:${P.pX - 10}px;top:${P.shY - P.shR - 13}px`)); }
  if (k === 'C1') { bg('calm'); const st = (i, t, sub, c) => `<div class="st" style="background-image:url(img/${i}.webp)"><b style="background:${c}">${t}</b></div>`;
    add(el('', 'dim'), el(`<h3>The louder you are, the deeper the water</h3><div class="strip">${st('lv0', 'SHHH!', '', '#8fe0d5')}${st('lv1', 'Quiet', '', '#7fb4ff')}${st('lv2', 'Loud', '', '#ffd54a')}</div><div class="nbar"><i style="background:#2bb3a3"></i><i style="background:#7fb4ff"></i><i style="background:#ffd54a"></i></div><p>Water slows you. SHHH! lets it down.</p><button class="go">Got it</button><small class="again">Read it again: Pause, or the open book</small>`, 'poster')); }
  if (k === 'C2') { bg('rise'); add(glass(S, P.gx, P.gy), el('Too loud! The water is rising.<br><b>Tap SHHH! to lower it.</b>', 'slide', 'left:78px;top:108px'), el('', 'pulse', `left:${P.shX}px;top:${P.shY}px`)); }
  if (k === 'pause') { bg('pause'); add(el('How this book works', 'fakebtn'), el('Quit to title', 'fakebtn two2')); }
  if (k === 'book') { bg('book'); add(el('<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="10" fill="#2bb3a3" stroke="#140a08" stroke-width="2.4"/><text x="12" y="17" text-anchor="middle" font-size="14" font-weight="900" fill="#081f1c">?</text></svg> How it works', 'howchip')); }
  return s;
}
/** The words beside the sign, for each book. */
export function sign(i) {
  const w = (t, c = '') => `<b class="${c}">${t}</b>`, box = el('', 'sign'), n = 0.72;
  const put = (d, words, zw = 60, zh = 82) => { const h = el('', 'sg', `width:${zw}px;height:${zh}px`), c = canvas(zw, zh, d); h.append(c); box.append(h, el(words, 'sw')); };
  if (i === 2) put((g) => drawTideGauge(g, 5, 5, { level: 1, dir: 1, k: 0.45, noise: n }, ENV), w('RISING', 'up') + w('LOUD', 'up') + w('WATER'), 60, 112);
  else if (i === 5) put((g) => drawVineNoise(g, 4, 6, { noise: n }, ENV), w('GROWING FAST', 'up') + w('VINES'));
  else if (i === 6) put((g) => drawGearNoise(g, 6, 6, n, ENV), w('TURNING FAST', 'up') + w('FLOOR'));
  else if (i === 7) put((g) => drawEraserNoise(g, 6, 6, n, ENV), w('RUBBING OUT', 'up') + w('FLOOR'));
  else box.append(el({ 1: '<span class="bar"><u></u></span><b style="color:#ffd54a">ROWDY</b> <b class="bk">BANK 24</b>', 3: 'No sign: the !! over its head says it heard you', 4: 'No sign: the bell and the DRAW button say it' }[i], 'sw one'));
  return box;
}
