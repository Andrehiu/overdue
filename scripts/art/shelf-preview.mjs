// Art preview for the 2.0 books (dev only; not shipped, the game never imports it).
//   node scripts/art/shelf-preview.mjs            builds art-shots/shelf/{preview,looks}.html and takes the screenshots
//   node scripts/art/shelf-preview.mjs --build    pages only
// One file, two halves: run by node it bundles ITSELF for the browser with esbuild and drives Playwright; in the browser it is the preview page.
// The looks page also holds the directions that were not picked (Night Editor B and C, notice A and C), so the owner can still change their mind.
import * as shelf from '../../src/art/shelf.js';
import * as ned from '../../src/art/night-editor.js';
import { INK, GOLD, TAU, light, dark, tEll, tBox, tPoly, toon, fillEll, stroke, eyeWhite, spr, put } from '../../src/toon.js';

const F = shelf.FONT;
/** Phone landscape notch insets (iPhone 13: 47 / 47 / 21). */
const NOTCH = { l: 47, r: 47, t: 0, b: 21 };
export const chaptersOf = (id, cleared, found = []) => {
  const c = shelf.CHAPTERS[id] || { chapters: [1, 2, 3, 4, 5].map((n) => [`${id}${n}`, `Chapter ${n}`]), lost: [] };
  return { id, fines: 240, chapters: c.chapters.map(([i, name], k) => ({ id: i, name, state: k < cleared ? 'cleared' : k === cleared ? 'new' : 'locked' })), lost: c.lost.map(([i, name], k) => ({ id: i, name, found: found.includes(k) })), sel: `c${Math.min(cleared, 4)}` };
};
export const shelfModel = (states = ['done', 'open', 'locked', 'locked', 'locked', 'soon', 'soon']) => ({ fines: 240, books: shelf.BOOKS.map((b, i) => ({ id: b.id, state: states[i], done: states[i] === 'done' ? 5 : 2, total: 5 })), cont: { chapter: 3, name: 'Lantern Harbour' }, msg: '' });

// ================================================================ browser half
/** A piece of library floor under lamp light, like a room in play. */
function floor(g, W, H) {
  for (let y = 0, i = 0; y < H; y += 26, i++) { g.fillStyle = ['#5a3a27', '#553624', '#5e3d29'][i % 3]; g.fillRect(0, y, W, 25); g.fillStyle = 'rgba(0,0,0,0.25)'; for (let x = (i % 2) * 70; x < W; x += 140) g.fillRect(x, y, 2, 25); }
  g.fillStyle = 'rgba(74,22,34,0.75)'; g.beginPath(); g.roundRect(W * 0.2, H * 0.22, W * 0.6, H * 0.6, 14); g.fill();
}
function dusk(g, W, H, x = W / 2, y = H / 2, r = W * 0.45) { const q = g.createRadialGradient(x, y, r * 0.3, x, y, r * 1.3); q.addColorStop(0, 'rgba(10,6,20,0)'); q.addColorStop(1, 'rgba(10,6,20,0.62)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
const shadow = (g, x, y, rx) => fillEll(g, x, y, rx, rx * 0.3, 'rgba(0,0,0,0.35)');
const say = (g, s, x, y, size, c = '#f3ead2', a = 'center', w = 700) => { g.font = `${w} ${size}px ${F}`; g.textAlign = a; g.fillStyle = c; g.fillText(s, x, y); };

/** Night Editor B: the desk itself is the boss, a haunted typewriter. */
function typewriter(g, pose) {
  const c = '#c23b50', d = '#7c2546', up = pose === 'awake' ? 0 : pose === 'warn' ? 1 : -1;
  tPoly(g, [[-20, -40 - up * 10], [20, -40 - up * 10], [24, -14], [-24, -14]], '#fff1e2'); for (let i = 0; i < 3; i++) stroke(g, [[-13, -32 - up * 8 + i * 6], [13 - i * 5, -32 - up * 8 + i * 6]], '#c0182b', 2);
  tBox(g, -48, -18, 96, 12, 6, d); for (const s of [-1, 1]) tEll(g, s * 50, -12, 6, 8, GOLD);
  tPoly(g, [[-40, -8], [40, -8], [50, 34], [-50, 34]], c);
  for (const s of [-1, 1]) { eyeWhite(g, s * 17, 2, 11); if (up < 0) { fillEll(g, s * 17, 2, 12, 13.6, INK); fillEll(g, s * 17, 2, 10.6, 12, light(c, 0.2)); g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.arc(s * 17, 0, 7, 0.35, Math.PI - 0.35); g.stroke(); } else { fillEll(g, s * 17, 4, 5, 6, up ? '#ff1f3d' : INK); stroke(g, [[s * 28, -13], [s * 7, -4]], INK, 5); } }
  g.fillStyle = INK; g.beginPath(); g.roundRect(-40, 16, 80, up > 0 ? 24 : 15, 5); g.fill(); for (let r = 0; r < 2; r++) for (let i = 0; i < 7; i++) fillEll(g, -33 + i * 11, 20.5 + r * (up > 0 ? 14 : 7), 4, 3.4, '#fff1e2');
  if (up > 0) for (const [x, y, a] of [[-58, -34, -0.5], [58, -34, 0.5], [-38, -58, -0.2], [38, -58, 0.2]]) { g.save(); g.translate(x, y); g.rotate(a); tEll(g, 0, 0, 8, 7, '#fff1e2'); say(g, x < -50 ? 'N' : x > 50 ? 'O' : '!', 0, 4, 10, '#c0182b'); g.restore(); }
}
/** Night Editor C: a tired human editor in shirtsleeves. */
function human(g, pose) {
  const s1 = '#f0b98a', shirt = '#ffd3ce', vest = '#b83a4c', hair = '#8a3a2a', up = pose === 'sleep' ? 0 : 1;
  tEll(g, 0, 18, 25, 24, shirt); for (const s of [-1, 1]) tPoly(g, [[s * 23, 2], [s * 7, 0], [s * 12, 41], [s * 22, 34]], vest, undefined, 3); if (up) tPoly(g, [[-3, 0], [3, 0], [5, 22], [0, 28], [-5, 22]], '#ff4d5e', undefined, 3);
  const y = up ? -18 : 6; if (!up) { tBox(g, -56, 14, 112, 14, 4, '#b5623a'); for (const s of [-1, 1]) tBox(g, s * 38 - 13, 28, 26, 20, 3, '#8a452c'); }
  tEll(g, 0, y - 4, 24, 23, hair); tEll(g, 0, y, 20, 19, s1); for (const s of [-1, 1]) { if (up) { eyeWhite(g, s * 8.5, y - 1, 6.6); fillEll(g, s * 8, y, 3, 3.6, INK); stroke(g, [[s * 15, y - 13], [s * 3, y - 8]], INK, 4); } else { g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(s * 8.5, y - 2, 5, 0.3, Math.PI - 0.3); g.stroke(); } }
  toon(g, (p) => { p.moveTo(-27, y - 8); p.quadraticCurveTo(0, y - 32, 27, y - 8); p.quadraticCurveTo(0, y - 17, -27, y - 8); p.closePath(); }, '#ff6a3d', { cx: 0, cy: y - 15, rx: 27, ry: 9 }); fillEll(g, 0, y + 10, up ? 6 : 3, up ? 3.6 : 3.4, '#5a1810');
  if (pose === 'sleep') { for (const s of [-1, 1]) tEll(g, s * 24, 13, 11, 7, shirt); return; }
  const w = pose === 'warn'; for (const s of [-1, 1]) { const hx = s * (w && s > 0 ? 34 : 29), hy = w && s > 0 ? -34 : 26; stroke(g, [[s * 20, 6], [hx, hy]], INK, 16); stroke(g, [[s * 20, 6], [hx, hy]], shirt, 11); tEll(g, hx, hy, 7, 7, s1); }
  if (w) { g.save(); g.translate(34, -42); g.rotate(-0.8); tBox(g, -34, -5, 58, 10, 2, '#ff3b4e'); tPoly(g, [[24, -5], [38, 0], [24, 5]], '#ffd2b8'); g.restore(); }
}

const ICON = (g, i, x, y, s) => shelf.drawNoticeIcon(g, i, x, y, s);
const sheet = (g, pts, c) => { g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fillStyle = c; g.fill(); };
const btn = (g, x, y, w, h, s) => { g.beginPath(); g.roundRect(x, y, w, h, 12); g.fillStyle = '#2bb3a3'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); say(g, s, x + w / 2, y + h / 2 + 7, 20, '#081f1c', 'center', 800); };
/** Notice A: the front page of the library's own newspaper. */
function noticeA(g, W, H) {
  g.fillStyle = '#241612'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H / 2); g.rotate(-0.012);
  sheet(g, [[-352, -178], [352, -178], [352, 172], [330, 178], [-352, 178]], '#f6ecd0'); g.translate(-W / 2, -H / 2);
  say(g, 'The Overdue Gazette', W / 2, 52, 36, INK, 'center', 900); g.fillStyle = INK; g.fillRect(90, 62, W - 180, 3); g.fillRect(90, 82, W - 180, 1.5); say(g, 'Late edition  ·  Version 2.0', W / 2, 78, 13, '#5b4335');
  say(g, 'LIBRARY GROWS TO SEVEN BOOKS', W / 2, 118, 31, INK, 'center', 900);
  shelf.NOTICE.lines.forEach(([t, s], i) => { const x = 206 + i * 216; g.fillStyle = '#e2d3ae'; g.fillRect(x - 96, 132, 192, 84); ICON(g, i, x, 174, 80); say(g, t, x, 240, 21, INK, 'center', 800); const w = s.split(' '), m = Math.ceil(w.length / 2); say(g, w.slice(0, m).join(' '), x, 260, 14.5, '#5b4335', 'center', 600); say(g, w.slice(m).join(' '), x, 278, 14.5, '#5b4335', 'center', 600); if (i) { g.fillStyle = '#b9a684'; g.fillRect(x - 108, 134, 1.5, 148); } });
  btn(g, W / 2 - 170, 300, 340, 52, shelf.NOTICE.button); g.restore();
}
/** Notice C: a stamped library card pinned to the staff board. */
function noticeC(g, W, H) {
  g.fillStyle = '#9a6a3f'; g.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) fillEll(g, (i * 137) % W, (i * 71) % H, 1.4, 1.4, i % 2 ? '#7d5230' : '#b98452');
  g.save(); g.translate(W / 2, H / 2 + 4); g.rotate(0.012); sheet(g, [[-330, -164], [330, -164], [330, 172], [-330, 172]], '#fff4d8'); g.fillStyle = '#e0523f'; g.fillRect(-326, -116, 652, 2.4); say(g, 'LIBRARY CARD', -300, -130, 22, '#5b4335', 'left', 800); say(g, 'Overdue', 300, -128, 30, INK, 'right', 900);
  shelf.NOTICE.lines.forEach(([t, s], i) => { const y = -74 + i * 60; ICON(g, i, -270, y, 52); say(g, t, -228, y - 3, 21, INK, 'left', 800); say(g, s, -228, y + 17, 15, '#5b4335', 'left', 600); g.fillStyle = '#9fc4d8'; g.fillRect(-300, y + 29, 600, 1.5); });
  g.save(); g.translate(246, 26); g.rotate(-0.22); g.scale(0.9, 0.9); g.strokeStyle = '#7a4fd0'; g.lineWidth = 5; g.beginPath(); g.roundRect(-66, -36, 132, 72, 10); g.stroke(); say(g, '2.0', 0, 21, 58, '#7a4fd0', 'center', 900); g.restore();
  btn(g, -170, 108, 340, 52, shelf.NOTICE.button); g.restore(); tEll(g, W / 2, 26, 11, 11, '#2bb3a3');
}

const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
function canvasOf(w, h, draw, label) { const d = 2, c = el('canvas', { width: w * d, height: h * d }); c.style.cssText = `aspect-ratio:${w}/${h}`; c.setAttribute('role', 'img'); c.setAttribute('aria-label', label); const g = c.getContext('2d'); g.scale(d, d); g.lineJoin = 'round'; g.lineCap = 'round'; draw(g); return c; }

function looksPage() {
  const S = 0.92;
  const boss = (draw, names = ['asleep', 'awake', 'warning']) => (g) => { floor(g, 750, 230); names.forEach((n, i) => { const x = 750 * (i + 0.5) / names.length; shadow(g, x, 160, 44); g.save(); g.translate(x, 122); g.scale(S, S); draw(g, i); g.restore(); say(g, n, x, 212, 17); }); };
  document.getElementById('nedA').append(canvasOf(750, 230, boss((g, i) => ned.drawNightEditor(g, { pose: ['asleep', 'awake', 'warnPen', 'warnStorm', 'warnStamp'][i], phase: [1, 2, 3, 3, 3][i], t: 1, k: 1, look: 1.4, aim: 0 }, { motion: false }), ['asleep', 'awake', 'pencil', 'pages', 'stamp']), 'Owl editor asleep, awake and its three warnings'));
  document.getElementById('nedB').append(canvasOf(750, 230, boss((g, i) => typewriter(g, ['sleep', 'awake', 'warn'][i])), 'Typewriter asleep, awake and warning'));
  document.getElementById('nedC').append(canvasOf(750, 230, boss((g, i) => human(g, ['sleep', 'awake', 'warn'][i])), 'Human editor asleep, awake and warning'));
  document.getElementById('notA').append(canvasOf(844, 390, (g) => noticeA(g, 844, 390), 'Notice A, newspaper front page'));
  document.getElementById('notB').append(canvasOf(844, 390, (g) => shelf.drawNotice(g, 844, 390, { motion: false, dpr: 2, safe: NOTCH }), 'Notice B, open book'));
  document.getElementById('notC').append(canvasOf(844, 390, (g) => noticeC(g, 844, 390), 'Notice C, stamped library card'));
  document.getElementById('shelfPic').append(canvasOf(844, 390, (g) => shelf.drawShelf(g, 844, 390, shelfModel(), { motion: false, dpr: 2, safe: NOTCH }), 'The bookshelf'));
  document.getElementById('bookPic').append(canvasOf(844, 390, (g) => shelf.drawOpenBook(g, 844, 390, chaptersOf('sunken', 2, [0]), { motion: false, dpr: 2, safe: NOTCH }), 'The open book'));
}

function previewPage() {
  const $ = (id) => document.getElementById(id), rm = matchMedia('(prefers-reduced-motion: reduce)');
  let motion = !rm.matches; const now = () => performance.now() / 1000;
  const stages = [];
  /** A live canvas that follows its CSS size at the chosen device shape. */
  function stage(host, size, draw, hits, onTap) {
    const c = el('canvas'), box = el('div', { className: 'dev' }, c); host.append(box);
    const s = { box, dirty: true, live: true, run() { const [W, H] = size(), k = Math.min(1.35, box.clientWidth / W), d = Math.min(3, (devicePixelRatio || 1) * Math.max(1, k)); box.style.height = `${H * k}px`; const pw = Math.round(W * d), ph = Math.round(H * d); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } c.style.cssText = `width:${W * k}px;height:${H * k}px`; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); draw(g, W, H, { t: now(), motion, dpr: d, safe: W > 1000 || W < 700 ? {} : NOTCH }); if (hits && s.dirty) { shelf.mountHits(box, hits(W, H, W > 1000 || W < 700 ? {} : NOTCH).map((q) => ({ ...q, x: q.x * k, y: q.y * k, w: q.w * k, h: q.h * k })), onTap); } s.dirty = false; } };
    stages.push(s); new ResizeObserver(() => { s.dirty = true; }).observe(box); return s;
  }
  // ---- the shelf and the open book
  const SIZES = { phone: [844, 390], small: [667, 331], ipad: [1180, 820] }; let dev = 'phone', view = 'shelf', m = shelfModel(), book = null, t0 = 0;
  const why = (i) => (m.books[i].state === 'soon' ? 'This book is still being written' : `Finish ${shelf.BOOKS[i - 1]?.name || 'the book before it'} to open`);
  const main = stage($('menus'), () => SIZES[dev], (g, W, H, env) => {
    if (view === 'notice') { shelf.drawNotice(g, W, H, env); return; }
    const open = view === 'book' ? (now() - t0) / shelf.OPEN_S : 0; if (view === 'shelf' || (motion && open < 1)) shelf.drawShelf(g, W, H, m, env); if (view === 'book') shelf.drawOpenBook(g, W, H, book, { ...env, open });
  }, (W, H, safe) => (view === 'notice' ? shelf.noticeHits(shelf.layoutNotice(W, H, safe)) : view === 'shelf' ? shelf.shelfHits(shelf.layoutShelf(W, H, safe), m) : shelf.bookHits(shelf.layoutBook(W, H, safe, book.lost.length), book)), (id) => {
    main.dirty = true; m.msg = '';
    if (view === 'notice') { view = 'shelf'; return; }
    if (view === 'shelf') { if (id === 'go') openBook(1); else if (id === 'back') m.msg = 'This goes to the title screen'; else { const i = +id[1], s = m.books[i].state; if (s === 'locked' || s === 'soon') m.msg = why(i); else openBook(i); } } else if (id === 'back') view = 'shelf'; else if (id === 'start') { view = 'shelf'; m.msg = 'The chapter starts here'; } else book.sel = id;
  });
  function openBook(i) { const b = m.books[i], id = b.id; book = chaptersOf(id, b.state === 'done' ? 5 : b.done, id === 'nightshift' ? [0, 3] : [0]); view = 'book'; t0 = now(); }
  const chips = (host, items, pick, cur) => { const bs = items.map(([k, label]) => el('button', { type: 'button', textContent: label, onclick: () => { bs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))); pick(k); } })); bs.forEach((b, i) => { b.dataset.k = items[i][0]; b.setAttribute('aria-pressed', String(items[i][0] === cur)); }); host.append(...bs); };
  chips($('devs'), [['phone', 'iPhone'], ['small', 'Small iPhone'], ['ipad', 'iPad']], (k) => { dev = k; main.dirty = true; }, 'phone');
  chips($('views'), [['shelf', 'Shelf'], ['new', 'New player'], ['all', 'All open'], ['book', 'Open book'], ['notice', '2.0 notice']], (k) => { main.dirty = true; if (k === 'notice') { view = 'notice'; return; } if (k === 'book') { openBook(0); return; } view = 'shelf'; m = shelfModel(k === 'new' ? ['open', 'locked', 'locked', 'locked', 'locked', 'soon', 'soon'] : k === 'all' ? ['done', 'done', 'done', 'open', 'open', 'open', 'open'] : undefined); if (k === 'new') { m.books[0].done = 0; m.cont = { chapter: 1, name: 'Front Desk', start: true }; } }, 'shelf');
  // ---- the boss
  let pose = 'asleep', phase = 1, p0 = now(), look = 1.2;
  const LABEL = { asleep: 'Asleep', stirring: 'Stirring', awake: 'Awake', warnPen: 'Pencil: warning', attackPen: 'Pencil: attack', warnStorm: 'Pages: warning', attackStorm: 'Pages: attack', warnStamp: 'Stamp: warning', attackStamp: 'Stamp: attack', hit: 'Hit', settling: 'Back to sleep', defeated: 'Defeated' };
  const tellOf = { warnPen: ['pen', { aim: 0.12, len: 300, w: 56 }], warnStorm: ['storm', { aim: Math.PI / 2, arc: 1.5, r: 140 }], warnStamp: ['stamp', { x: 190, y: 40, r: 62 }], attackPen: ['pen', { aim: 0.12, len: 300, w: 56 }], attackStamp: ['stamp', { x: 190, y: 40, r: 62 }] };
  const bs = stage($('boss'), () => [844, 390], (g, W, H, env) => {
    floor(g, W, H); const e = { pose, phase, t: now() - p0, look, aim: tellOf[pose]?.[1].aim ?? Math.PI / 2 }, x = pose.endsWith('Stamp') ? 330 : 422, y = 180, K = ned.POSE_S[pose];
    if (K && motion) { const c = e.t % (K + 0.9); e.t = c; e.k = Math.min(1, c / K); } if (pose === 'hit') e.flash = motion && e.t < 0.08;
    g.save(); g.translate(x, y); const T = tellOf[pose]; if (T && pose.startsWith('warn')) ned.drawEditorTell(g, T[0], { ...T[1], k: e.k ?? 1 }, env); if (T && pose.startsWith('attack')) ned.drawEditorHit(g, T[0], { ...T[1], k: motion ? Math.min(1, e.t / 1.2) : 0.2 }, env); fillEll(g, 0, 42, 46, 13, 'rgba(0,0,0,0.35)'); ned.drawNightEditor(g, e, env); g.restore(); dusk(g, W, H, W / 2, H / 2, W * 0.42);
  });
  chips($('phases'), [['1', 'Phase 1'], ['2', 'Phase 2'], ['3', 'Phase 3']], (k) => { phase = +k; p0 = now(); }, '1'); chips($('poses'), ned.POSES.map((p) => [p, LABEL[p]]), (k) => { pose = k; p0 = now(); }, 'asleep');
  bs.box.onpointermove = (e) => { const r = bs.box.getBoundingClientRect(); look = Math.atan2(e.clientY - r.top - r.height * 0.42, e.clientX - r.left - r.width / 2); };
  // ---- torn page
  let f0 = now(), card = 0;
  stage($('page'), () => [844, 390], (g, W, H, env) => {
    floor(g, W, H); const t = now();
    for (const [x, y] of [[250, 250], [280, 268], [300, 238], [560, 300]]) { fillEll(g, x, y, 9, 9, '#1a0d10'); fillEll(g, x, y, 7.4, 7.4, GOLD); }
    for (const [x, y, r] of [[540, 210, 0.3], [600, 250, 1], [330, 330, 2], [520, 150, 0.7]]) { g.save(); g.translate(x, y); g.rotate(r + (motion ? t : 0)); g.fillStyle = '#120a06'; g.fillRect(-6.5, -7.5, 13, 15); g.fillStyle = '#ff3b4e'; g.fillRect(-5, -6, 10, 12); g.fillStyle = '#ffd0d5'; g.fillRect(-3, -3, 6, 1.6); g.restore(); }
    shelf.drawTornPage(g, 422, 230, env); dusk(g, W, H, W / 2, H / 2, W * 0.42);
    if (card) { g.fillStyle = 'rgba(5,3,12,0.8)'; g.fillRect(0, 0, W, H); say(g, 'Shift complete', W / 2, 86, 34, GOLD, 'center', 800); shelf.drawLostCard(g, W / 2 - 200, 130, 400, 110, { id: 'maproom', name: 'Map Room', found: 3, total: 5, t: t - f0 }, env); } else shelf.drawLostFound(g, W, H, { id: 'maproom', name: 'Map Room', found: 3, total: 5, t: motion ? (t - f0) : Math.min(1, t - f0) }, env);
  });
  $('found').onclick = () => { card = 0; f0 = now(); }; $('end').onclick = () => { card = 1; f0 = now(); };
  // ---- pictures
  const all = [...shelf.CHAPTERS.nightshift.chapters, ...shelf.CHAPTERS.nightshift.lost, ...shelf.CHAPTERS.sunken.chapters, ...shelf.CHAPTERS.sunken.lost];
  $('covers').append(...['nightshift', 'sunken'].map((id) => el('figure', {}, canvasOf(300, 400, (g) => { g.translate(6, 6); shelf.drawCover(g, id, 288, 384); }, shelf.bookOf(id).name), el('figcaption', { textContent: shelf.bookOf(id).name }))));
  $('pics').append(...all.map(([id, name]) => el('figure', {}, canvasOf(240, 160, (g) => shelf.drawPicture(g, id, 240, 160), name), el('figcaption', { textContent: name }))));
  const sw = $('motion'); sw.checked = !motion; sw.onchange = () => { motion = !sw.checked; p0 = f0 = now(); };
  let last = 0; const loop = (ms) => { requestAnimationFrame(loop); if (!motion && ms - last < 120) return; last = ms; for (const s of stages) { const r = s.box.getBoundingClientRect(); if (s.dirty || (r.bottom > -50 && r.top < innerHeight + 50)) s.run(); } }; requestAnimationFrame(loop);
}
if (typeof window !== 'undefined') { window.artkit = { shelf, ned, chaptersOf, shelfModel, NOTCH, floor, dusk }; if (document.getElementById('menus')) previewPage(); else if (document.getElementById('nedA')) looksPage(); }

// ================================================================ node half
const CSS = `:root{color-scheme:dark}*{box-sizing:border-box;min-width:0}html,body{overflow-x:clip}
body{margin:0;background:#231613;color:#f3ead2;font:400 17px/1.5 Fredoka,ui-rounded,system-ui,sans-serif}
.band{padding-block:clamp(26px,4vw,52px);padding-left:max(4vw,16px,env(safe-area-inset-left,0px));padding-right:max(4vw,16px,env(safe-area-inset-right,0px))}
.band>*{max-width:1100px;margin-inline:auto}.alt{background:#12312c}
h1,h2,h3{font-weight:600;line-height:1.1;margin:0 auto 8px}h1{font-size:clamp(32px,5vw,46px)}h2{font-size:clamp(26px,4vw,34px)}h3{font-size:21px;margin-top:22px}
p{margin:0 auto 12px}p.w{max-width:1100px}canvas{display:block;max-width:100%}
.shot canvas{width:100%;border:3px solid #140a08;border-radius:14px}
.pick{background:#ffd54a;color:#231613;border-radius:8px;padding:2px 10px;font-size:15px;margin-left:8px;white-space:nowrap}
.dev{position:relative;max-width:1100px;margin:14px auto;overflow:hidden;border-radius:14px}
.row{display:flex;flex-wrap:wrap;gap:8px;margin-block:10px}
.row button{font:600 16px Fredoka,system-ui,sans-serif;min-height:44px;padding:0 14px;border-radius:12px;border:2px solid #140a08;background:#5a3b30;color:#f3ead2;cursor:pointer}
.row button[aria-pressed=true]{background:#2bb3a3;color:#081f1c}
:focus-visible{outline:3px solid #ffd54a;outline-offset:2px}
label.sw{display:inline-flex;gap:10px;align-items:center;min-height:44px;font-weight:600;cursor:pointer}label.sw input{width:24px;height:24px;accent-color:#2bb3a3}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(150px,44%),1fr));gap:14px}.covers{display:grid;grid-template-columns:repeat(2,minmax(0,240px));gap:20px;margin-bottom:22px}
figure{margin:0}figure canvas{width:100%;border-radius:10px}.grid canvas{border:3px solid #140a08}figcaption{font-size:15px;margin-top:4px}`;
const PAGES = {
  looks: ['Overdue art looks', 'Compare three designs for a sleeping boss and three designs for a one-time update notice in a phone arcade game about a library at night, plus the finished bookshelf menu. Static drawings at phone size on a dark wood page.', `
<section class="band"><h1>Three looks each</h1><p class="w">Everything is drawn at phone size by the game's own drawing code. Answer with letters, for example "A and B". Work continues with my picks until you say otherwise.</p></section>
<section class="band alt"><h2>The Night Editor</h2><p class="w">Boss of The Night Shift. Asleep at the desk until noise wakes it, angrier each time.</p>
<h3>A. The night owl <span class="pick">my pick</span></h3><p class="w">Huge eyes and wide wings, so asleep, awake and all three warnings (pencil, pages, stamp) have different outlines even at phone size.</p><div class="shot" id="nedA"></div>
<h3>B. The haunted typewriter</h3><p class="w">The desk itself wakes up, with keys for teeth. It can only rattle and spit, so its three warnings would look alike.</p><div class="shot" id="nedB"></div>
<h3>C. The tired editor</h3><p class="w">A person in shirtsleeves with a red pencil. Funny, but small features, and easy to confuse with the loud patrons.</p><div class="shot" id="nedC"></div></section>
<section class="band"><h2>The 2.0 notice</h2><p class="w">Shown once to returning players on the title screen.</p>
<h3>A. The library newspaper</h3><p class="w">Funny headline, but the most to read, and grey next to the rest of the game.</p><div class="shot" id="notA"></div>
<h3>B. The opened book <span class="pick">my pick</span></h3><p class="w">Shows the seven books straight away, and the button leads to a shelf that looks the same.</p><div class="shot" id="notB"></div>
<h3>C. The stamped card</h3><p class="w">The simplest and quickest to read. It doesn't show what the new menu looks like.</p><div class="shot" id="notC"></div></section>
<section class="band alt"><h2>The shelf you chose</h2><p class="w">Your mock-up's layout in the finished style. Progress and fines are samples.</p><div class="shot" id="shelfPic"></div><h3>A book opened</h3><div class="shot" id="bookPic"></div></section>`],
  preview: ['Overdue art preview', 'Interactive preview of art for a phone arcade game about a library at night: tap through a bookshelf menu and open books, try every pose of an owl boss, and see a torn-page pickup. Dark wood and lamp-light look, with a switch that turns movement off.', `
<section class="band"><h1>Books, boss and torn pages</h1><p class="w">Turn your phone sideways for game size. Progress and fines are samples.</p><p class="w"><label class="sw" for="motion"><input type="checkbox" id="motion"> Reduced motion</label></p>
<h2>Shelf, open book and 2.0 notice</h2><p class="w">Tap a book, a chapter or a button, or jump to a state.</p><div class="row" id="views"></div><div class="row" id="devs"></div><div id="menus"></div></section>
<section class="band alt"><h2>The Night Editor</h2><p class="w">Pick a phase, then a pose. The eyes follow your pointer or finger.</p><div class="row" id="phases"></div><div id="boss"></div><div class="row" id="poses"></div></section>
<section class="band"><h2>The torn page</h2><p class="w">Next to coins and enemy pages, as in a room.</p><div class="row"><button type="button" id="found">Pick it up</button><button type="button" id="end">End screen</button></div><div id="page"></div></section>
<section class="band alt"><h2>Covers and chapter pictures</h2><div class="covers" id="covers"></div><div class="grid" id="pics"></div></section>`],
};

async function node() {
  const { build } = await import('esbuild'), { mkdir, writeFile } = await import('node:fs/promises'), { resolve, join } = await import('node:path'), { fileURLToPath } = await import('node:url');
  const me = fileURLToPath(import.meta.url), out = resolve(me, '../../../art-shots/shelf'); await mkdir(out, { recursive: true });
  const js = (await build({ entryPoints: [me], bundle: true, write: false, format: 'iife', minify: true, target: 'es2020', external: ['node:*', 'esbuild', 'playwright'], define: { 'import.meta.url': '""' }, logLevel: 'error' })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const files = {}; for (const [k, [title, search, html]] of Object.entries(PAGES)) { files[k] = join(out, `${k}.html`); await writeFile(files[k], `<title>${title}</title>\n<meta name="claude:search" content="${search}">\n<meta name="claude:viewport-fit-sides" content="cover">\n<link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;600&display=swap" rel="stylesheet">\n<style>${CSS}${shelf.SHELF_CSS}</style>\n${html}\n<script>${js}</script>\n`); }
  console.log('pages:', Object.values(files).join(' ')); if (process.argv.includes('--build')) return;
  const { chromium } = await import('playwright'), b = await chromium.launch(), errs = [];
  const wrap = join(out, 'kit.html'); await writeFile(wrap, `<!doctype html><meta charset="utf-8"><body style="margin:0;background:#000"><canvas id="c" style="display:block"></canvas><script>${js}</script>`);
  await Promise.all([['844x390', 844, 390, 1], ['667x331', 667, 331, 0], ['ipad', 1180, 820, 0]].map(async ([dev, W, H, notch]) => {   // side by side: about 15 s in all
    const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 }); p.on('pageerror', (e) => errs.push(String(e))); await p.goto(`file://${wrap}`);
    for (const name of ['shelf', 'shelf-new', 'shelf-locked-tap', 'book1', 'book2', 'book2-lost', 'opening', 'notice', 'boss', 'boss-warn', 'tornpage', 'lost-end']) {
      await p.evaluate(([n, W0, H0, nt]) => {
        const { shelf: S, ned: N, chaptersOf: C, shelfModel: M, NOTCH: Q, floor: fl, dusk: du } = window.artkit, c = document.getElementById('c'); c.width = W0 * 2; c.height = H0 * 2; c.style.width = `${W0}px`; const g = c.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); g.lineJoin = g.lineCap = 'round';
        const env = { t: 1.1, motion: true, dpr: 2, safe: nt ? Q : {} }, m = M();
        if (n === 'shelf') S.drawShelf(g, W0, H0, m, env); if (n === 'shelf-new') { const a = M(['open', 'locked', 'locked', 'locked', 'locked', 'soon', 'soon']); a.books[0].done = 0; a.cont = { chapter: 1, name: 'Front Desk', start: true }; S.drawShelf(g, W0, H0, a, env); } if (n === 'shelf-locked-tap') S.drawShelf(g, W0, H0, { ...M(['done', 'done', 'open', 'open', 'open', 'open', 'open']), sel: 4, msg: 'Finish The Sunken Stacks to open' }, env);
        if (n === 'book1') S.drawOpenBook(g, W0, H0, C('nightshift', 5, [0, 3]), env); if (n === 'book2') S.drawOpenBook(g, W0, H0, C('sunken', 2, [0]), env); if (n === 'book2-lost') S.drawOpenBook(g, W0, H0, { ...C('sunken', 1, [0, 1, 2]), sel: 'l1' }, env); if (n === 'opening') { S.drawShelf(g, W0, H0, m, env); S.drawOpenBook(g, W0, H0, C('nightshift', 5, [0]), { ...env, open: 0.5 }); }
        if (n === 'notice') S.drawNotice(g, W0, H0, env); if (n === 'lost-end') { g.fillStyle = '#0b0714'; g.fillRect(0, 0, W0, H0); S.drawLostCard(g, W0 / 2 - 190, H0 / 2 - 55, 380, 110, { id: 'maproom', name: 'Map Room', found: 3, total: 5, t: 9 }, env); }
        if (n.startsWith('boss')) { fl(g, W0, H0); const s = 0.8 * H0 / 390, ps = n === 'boss' ? ['asleep', 'stirring', 'awake', 'hit', 'defeated'] : ['warnPen', 'attackPen', 'warnStorm', 'attackStorm', 'warnStamp', 'attackStamp']; [1, 2, 3].forEach((ph) => ps.forEach((pose, i) => { g.save(); g.translate(W0 * (i + 0.5) / ps.length, H0 * (ph - 0.46) / 3); g.scale(s, s); N.drawNightEditor(g, { pose, phase: ph, t: 1, k: pose === 'attackPen' || pose === 'attackStorm' ? 0.6 : 1, look: 1.2, aim: 0.6 }, env); g.restore(); })); du(g, W0, H0); }
        if (n === 'tornpage') { fl(g, W0, H0); for (const [x, y] of [[-90, 20], [-66, 34], [80, 60]]) { g.fillStyle = '#1a0d10'; g.beginPath(); g.arc(W0 / 2 + x, H0 * 0.6 + y, 9, 0, 7); g.fill(); g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(W0 / 2 + x, H0 * 0.6 + y, 7.4, 0, 7); g.fill(); } for (const [x, y] of [[90, -20], [120, 24], [-120, -30]]) { g.fillStyle = '#120a06'; g.fillRect(W0 / 2 + x - 6.5, H0 * 0.6 + y - 7.5, 13, 15); g.fillStyle = '#ff3b4e'; g.fillRect(W0 / 2 + x - 5, H0 * 0.6 + y - 6, 10, 12); } S.drawTornPage(g, W0 / 2, H0 * 0.6, env); du(g, W0, H0); S.drawLostFound(g, W0, H0, { id: 'maproom', name: 'Map Room', found: 3, total: 5, t: 1.2 }, env); }
      }, [name, W, H, notch]);
      await p.screenshot({ path: join(out, `${dev}-${name}.png`) }); await p.evaluate(() => { document.getElementById('c').style.filter = 'blur(5px)'; }); await p.screenshot({ path: join(out, `${dev}-${name}-squint.png`) }); await p.evaluate(() => { document.getElementById('c').style.filter = ''; });
    }
    await p.close();
  }));
  for (const [n, w] of [['looks', 1000], ['preview', 1000], ['preview', 400]]) { const p = await b.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 1 }); p.on('pageerror', (e) => errs.push(`${n}: ${e}`)); await p.route(/googleapis/, (r) => r.abort()); await p.goto(`file://${files[n]}`); await p.waitForTimeout(700); await p.screenshot({ path: join(out, `page-${n}-${w}.png`), fullPage: true }); console.log(n, w, 'sideways scroll:', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)); await p.close(); }
  console.log(errs.length ? `errors: ${errs.join('\n')}` : 'no page errors'); await b.close();
}
if (typeof window === 'undefined' && process.argv[1]?.endsWith('shelf-preview.mjs')) node().catch((e) => { console.error(e); process.exitCode = 1; });
