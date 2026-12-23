// Title screen, monsters in the dark and the ending: the page the owner picks from (dev only; the game never imports it).
//   node scripts/art/title-preview.mjs     builds docs/plans/previews/title-options.html (all pictures inside it) and prints contrast and cost
// Titles are the REAL title screen (index.html, real buttons and states) with the art canvas slipped behind it; dark rooms are real rooms drawn by render().
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

const ROOT = resolve(new URL('../..', import.meta.url).pathname), OUT = join(ROOT, 'docs/plans/previews'), SHOTS = join(ROOT, 'art-shots/title');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/blank') { r.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><body style="margin:0">'); return; } try { const f = join(ROOT, p === '/' ? 'index.html' : p); r.writeHead(200, { 'Content-Type': `${types[extname(f)] || 'application/octet-stream'}; charset=utf-8` }).end(await readFile(f)); } catch { r.writeHead(404).end(); } }).listen(0);
await new Promise((r) => server.once('listening', r));
const BASE = `http://localhost:${server.address().port}`, browser = await chromium.launch(), pics = {}, errors = [];
await Promise.all([mkdir(OUT, { recursive: true }), mkdir(SHOTS, { recursive: true })]);
const NOTCH = { l: 47, r: 47, b: 21 };
const DEV = { phone: [844, 390, 2], notch: [844, 390, 2, NOTCH], small: [667, 331, 1.5], ipad: [1180, 820, 1] };
const seed = (state) => {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1; const set = (k, v) => localStorage.setItem(`overdue.${k}.v1`, JSON.stringify(v));
  set('tips', { seen: ['a2hs-off', 'bag-unlock', 'guided-room'] }); set('settings', { motion: false });
  if (state !== 'new') { set('progress', { v: 1, fines: 240, lifetime: 900, unlocked: 7, best: { 1: 7, 2: 7, 3: 7 }, cleared: [1, 2, 3], reno: {}, books: { notice: state !== 'notice' } }); set('codex', { seen: ['dewey'], found: [] }); set('halloffame', [{ name: 'QA', score: 1000, wave: 3, kills: 5, at: 1 }]); }
};
async function game(dev, state) {
  const [width, height, deviceScaleFactor, safe] = DEV[dev], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor });
  await ctx.addInitScript(seed, state); const page = await ctx.newPage(); page.on('pageerror', (e) => errors.push(`${dev} ${state}: ${e.stack}`));
  await page.goto(`${BASE}/?debug=1`); await page.waitForFunction(() => document.body.classList.contains('ready') && window.__overdue);
  if (safe) await page.evaluate((s) => { for (const k of 'lrb') document.documentElement.style.setProperty(`--sa-${k}`, `${s[k]}px`); }, safe);
  await page.evaluate(() => document.fonts.ready.then(() => Promise.all(document.getAnimations().filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished))));
  return { page, safe, ctx };
}
const shot = async (page, name) => { const buffer = await page.screenshot({ type: 'jpeg', quality: 86 }); await writeFile(join(SHOTS, `${name}.jpg`), buffer); pics[name] = `data:image/jpeg;base64,${buffer.toString('base64')}`; };

// ---- in the page: put one option behind the real title screen, and check that no button moved
const dress = async ([o, safe]) => {
  const T = await import('/src/art/title.js'), t = document.querySelector('#title'), r = (e) => e.getBoundingClientRect(), bs = [...t.querySelectorAll('button')];
  document.querySelector('#skin')?.remove(); document.querySelector('#art')?.remove(); const kids = [...t.children].filter((e) => e.offsetParent); [...bs, ...kids].forEach((e) => { e.style.cssText = ''; });
  const boxes = () => JSON.stringify(bs.filter((e) => e.offsetParent).map((e) => [r(e).x, r(e).y, r(e).width, r(e).height].map((v) => Math.round(v * 2) / 2))), before = boxes();
  const size = bs.map((e) => e.offsetParent && [r(e).width, r(e).height]), tall = kids.map((e) => r(e).height), logo = r(t.querySelector('.logo')), tag = r(t.querySelector('.tag')), menu = t.querySelector('.menu'), mw = r(menu).width, stage = r(document.querySelector('#stage'));
  document.head.append(Object.assign(document.createElement('style'), { id: 'skin', textContent: T.TITLE_SKIN }));
  bs.forEach((e, i) => { if (size[i]) Object.assign(e.style, { width: `${size[i][0]}px`, height: `${size[i][1]}px`, padding: '0 .3em' }); }); kids.forEach((e, i) => { if (e === menu) e.style.width = `${mw}px`; else e.style.height = `${tall[i]}px`; });
  const W = innerWidth, H = innerHeight, d = devicePixelRatio, c = Object.assign(document.createElement('canvas'), { id: 'art', width: W * d, height: H * d }); c.style.cssText = `position:absolute;left:${-stage.x}px;top:${-stage.y}px;width:${W}px;height:${H}px`; document.querySelector('#game').after(c); t.style.zIndex = 1;
  const g = c.getContext('2d'); g.scale(d, d); const env = { t: 0, motion: false, dpr: d, safe }; T.freeTitle(); T.drawTitle(g, W, H, o, env);
  const bottom = logo.bottom + (tag.top - logo.bottom) * 0.4 + 2, f = T.logoFit(W * (H / W > 0.6 ? 0.4 : 0.425), Math.min(bottom - 2, H * 0.31)); T.drawLogo(g, W / 2, bottom, f.w, env);
  return before === boxes();
};
async function titles(dev, state) {
  const { page, safe, ctx } = await game(dev, state); let same = true;
  if (dev === 'phone' && state === 'back') await shot(page, 'now-phone-back');
  for (const o of state === 'notice' ? 'A' : 'ABC') { same = await page.evaluate(dress, [o, safe]) && same; if (safe) await page.evaluate(() => { const n = document.createElement('div'); n.style.cssText = 'position:fixed;left:11px;top:132px;width:36px;height:126px;border-radius:18px;background:#000;z-index:99'; document.body.append(n); }); await shot(page, `${o}-${dev}-${state}`); }
  await ctx.close(); return [`${dev} ${state}`, same];
}

// ---- in the page: the same dark room three times, measured
const darkRoom = async ([wing, room]) => {
  const O = window.__overdue, D = await import('/src/art/dark-monsters.js'), E = await import('/src/enemy-art.js'), R = await import('/src/render.js'), { enemies: list } = await import('/src/state.js'), write = CanvasRenderingContext2D.prototype.fillText, line = CanvasRenderingContext2D.prototype.strokeText;
  for (const [n, f] of [['fillText', write], ['strokeText', line]]) CanvasRenderingContext2D.prototype[n] = function (s, ...a) { if (!/^fps /.test(s)) f.call(this, s, ...a); };   // no debug line in the picture
  O.startRun('story', wing); O.god(); O.startWave(room); O.freeze(true); O.killAll(); O.game.bannerT = 0; O.texts.length = 0; const { W, H } = O, P = O.player, lamps = R.lampList(); P.inv = 0;
  const open = (x, y, q) => [-q, 0, q].every((a) => [-q, 0, q].every((z) => !O.isSolid(x + a, y + z) && x + a > 40 && x + a < W - 40 && y + z > 40 && y + z < H - 40)), PLACE = [[-62, -34], [0, -40], [62, -30], [-60, 34], [0, 30], [66, 36]];
  let best = null; for (let px = 140; px < W - 140; px += 40) for (let py = 140; py < H - 90; py += 40) if (open(px, py, 30)) for (let x = 160; x < W - 160; x += 20) for (let y = 130; y < H - 130; y += 20) { const d = Math.hypot(x - px, y - py); if (d < 270 || d > 420) continue; const s = PLACE.map(([a, z]) => [x + a, y + z]); if (!s.every(([a, z]) => open(a, z, 20))) continue; const k = Math.min(...s.map(([a, z]) => D.darkAt(a, z, lamps, { x: px, y: py }, 230, W, H))); if (!best || k > best.k) best = { k, px, py, x, y, s }; }
  P.x = best.px; P.y = best.py; P.aim = Math.atan2(best.y - best.py, best.x - best.px);
  const mine = best.s.map(([x, y], i) => Object.assign(O.makeEnemy(['bunny', 'notice', 'bunny', 'notice', 'bunny', 'bunny'][i], x, y, { elite: i === 5 }), { speed: 0, atkT: 99, shootT: 99, t: 0.12 + i * 0.13 }));
  const cv = document.querySelector('#game'), g = cv.getContext('2d'), { viewScale, dpr } = O.ui(), s = viewScale * dpr, env = { player: P, playing: false, motion: false };
  const over = (kind, es) => { g.setTransform(s, 0, 0, s, 0, 0); for (const e of es) D.drawInDark(g, e, env, E.drawEnemy, kind, D.darkAt(e.x, e.y, lamps, P, 230, W, H)); };
  const frame = (kind) => { O.render(); if (kind) over(kind, list); const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d', { willReadFrequently: true }).drawImage(cv, 0, 0); return c; };
  const shots = { A: frame(), B: frame('rim'), C: frame('glint') }; list.length = 0; const data = (c) => c.getContext('2d').getImageData(0, 0, c.width, c.height).data, bare = data(frame()); list.push(...mine);
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (d, i) => 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]), mean = (q) => q.reduce((a, b) => a + b, 0) / q.length, res = {};
  for (const o of 'ABC') { const d = data(shots[o]); res[o] = { crop: null, rows: {} }; for (const e of mine) { const on = [], floor = []; for (let y = Math.round((e.y - 30) * s); y < (e.y + 26) * s; y++) for (let x = Math.round((e.x - 24) * s); x < (e.x + 24) * s; x++) { const i = (y * cv.width + x) * 4; floor.push(lum(bare, i)); if (Math.abs(d[i] - bare[i]) + Math.abs(d[i + 1] - bare[i + 1]) + Math.abs(d[i + 2] - bare[i + 2]) > 6) on.push(lum(d, i)); } on.sort((a, b) => b - a); const f = mean(floor) + 0.05, n = e.elite ? 'elite' : e.type; (res[o].rows[n] ||= []).push([(mean(on) + 0.05) / f, (mean(on.slice(0, Math.ceil(on.length / 10))) + 0.05) / f]); }
    for (const n in res[o].rows) res[o].rows[n] = [0, 1].map((j) => mean(res[o].rows[n].map((q) => q[j])));
    const c = document.createElement('canvas'), w = 260, h = 170, z = 3 * s / dpr; c.width = w * z; c.height = h * z; const q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(shots[o], (best.x - w / 2) * s, (best.y - h / 2) * s, w * s, h * s, 0, 0, c.width, c.height); res[o].crop = c.toDataURL('image/webp', 0.9); res[o].full = shots[o].toDataURL('image/webp', 0.9); }
  const many = Array.from({ length: 30 }, (_, i) => ({ ...mine[i % 5], x: best.x + (i % 6) * 20 - 50, y: best.y })), cost = {};
  for (const kind of ['rim', 'glint']) { over(kind, many); g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < 300; i++) over(kind, many); g.getImageData(0, 0, 1, 1); cost[kind] = (performance.now() - t) / 300; }
  return { res, cost, dark: best.k };
};
async function dark(name, wing, room) { const { page, ctx } = await game('phone', 'back'), r = await page.evaluate(darkRoom, [wing, room]); for (const o of 'ABC') for (const k of ['full', 'crop']) { pics[`dark-${name}-${o}-${k}`] = r.res[o][k]; await writeFile(join(SHOTS, `dark-${name}-${o}-${k}.webp`), Buffer.from(r.res[o][k].split(',')[1], 'base64')); } await ctx.close(); return [name, r]; }

// ---- the ending, and what a frame of each costs
const canvasPage = async (w, h, d) => { const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: d }); page.on('pageerror', (e) => errors.push(e.stack)); await page.goto(`${BASE}/blank`); return page; };
async function ending(name, w, h, d, who, safe) {
  const page = await canvasPage(w, h, d); await page.evaluate(async ([w, h, d, who, safe]) => { const F = await import('/src/art/finale.js'), c = Object.assign(document.createElement('canvas'), { width: w * d, height: h * d }); c.style.cssText = `width:${w}px;display:block`; document.body.append(c); const g = c.getContext('2d'); g.scale(d, d); F.drawFinale(g, w, h, who, { t: 3, dpr: d, safe }); }, [w, h, d, who, safe]);
  await shot(page, `end-${name}`); await page.close();
}
async function costs() {   // alone on the machine, after the pictures: middle of 5 runs of 100 frames, 844 x 390 at 2x, software drawing
  const page = await canvasPage(844, 390, 2), r = await page.evaluate(async () => {
    const T = await import('/src/art/title.js'), F = await import('/src/art/finale.js'), g = Object.assign(document.createElement('canvas'), { width: 1688, height: 780 }).getContext('2d'); g.scale(2, 2); const out = {}, flush = () => g.getImageData(0, 0, 1, 1);
    for (const [n, f] of [...T.TITLES.map((o) => [o, (t) => { T.drawTitle(g, 844, 390, o, { t, dpr: 2 }); T.drawLogo(g, 422, 60, 270, { dpr: 2 }); }]), ['ending', (t) => F.drawFinale(g, 844, 390, 'courier', { t, dpr: 2 })]]) { T.freeTitle(); let t0 = performance.now(); f(0); flush(); const first = performance.now() - t0, runs = []; for (let k = 0; k < 5; k++) { t0 = performance.now(); for (let i = 0; i < 100; i++) { f(2 + i / 60); flush(); } runs.push((performance.now() - t0) / 100); } runs.sort((a, b) => a - b); let imgs = 0; const draw = g.drawImage; g.drawImage = function (...a) { imgs++; draw.apply(g, a); }; f(9); delete g.drawImage; out[n] = { first, frame: runs[2], imgs, mb: n === 'ending' ? 844 * 390 * 16 / 1e6 : T.titleStats().bytes / 1e6 }; }
    return out;
  }); await page.close(); return r;
}

const moved = await Promise.all([['phone', 'back'], ['phone', 'new'], ['phone', 'notice'], ['notch', 'back'], ['small', 'back'], ['small', 'new'], ['ipad', 'back'], ['ipad', 'new']].map((a) => titles(...a)));
const D = Object.fromEntries(await Promise.all([dark('front', 1, 1), dark('restricted', 10, 5)]));
await Promise.all([ending('phone', 844, 390, 2, 'courier', NOTCH), ...['cat', 'janitor', 'archivist', 'deputy'].map((w) => ending(w, 844, 390, 1, w)), ending('small', 667, 331, 1, 'courier'), ending('ipad', 1180, 820, 1, 'cat')]);
const C = await costs(); await browser.close(); server.close();
if (errors.length || moved.some(([, ok]) => !ok)) { console.error(errors.join('\n'), moved); process.exit(1); }

// ---- the page
const img = (n, alt, cls = '') => `<img class="${cls}" src="${pics[n]}" alt="${alt}">`, ms = (v) => `${v.toFixed(v < 1 ? 2 : 1)} ms`, x = (v) => v.toFixed(1);
const T = { A: ['Special delivery', 'The courier throws a book across the screen at monsters bursting out of a bookcase. It shows the whole game in one look.', true], B: ['They live in the books', 'Six bosses look out of their own books on the shelf. The last boss stays a secret.'], C: ['What’s under the stacks', 'Old Inkmaw winds round the whole screen, and the courier is tiny in a paper boat with a lantern.'] };
const titleOption = ([o, [name, line, mine]]) => `<article><h3><b class="letter">${o}</b>${name}${mine ? '<span class="pick">My pick</span>' : ''}</h3><p>${line}</p>${img(`${o}-phone-back`, `Title ${o}, returning player`)}
<details><summary>New player, small iPhone, notch, iPad</summary><div class="two">${[['phone-new', 'New player'], ['notch-back', 'With a notch (black pill)'], ['small-back', 'Small iPhone, 667 x 331'], ['small-new', 'Small iPhone, new player'], ['ipad-back', 'iPad'], ['ipad-new', 'iPad, new player']].map(([k, c]) => `<figure>${img(`${o}-${k}`, `Title ${o}, ${c}`)}<figcaption>${c}</figcaption></figure>`).join('')}</div></details></article>`;
const M = { A: ['As now', 'Nothing changes. Outside the light, only the elite stands out.'], B: ['Moonlit edge', 'A thin pale blue line round monsters outside the light. You see the shape, so you know what is coming.', true], C: ['Glinting eyes', 'Only the eyes catch the light. Creepier, but a bunny is just two dots at phone size.'] };
const ratios = (o) => `<table><tr><th>Contrast with the floor</th><th>Bunny</th><th>Notice</th><th>Elite</th></tr>${[['Whole monster', 0], ['Its brightest tenth', 1]].map(([n, j]) => `<tr><td>${n}</td>${['bunny', 'notice', 'elite'].map((k) => { const v = ['front', 'restricted'].map((r) => D[r].res[o].rows[k][j]); return `<td>${x((v[0] + v[1]) / 2)}:1</td>`; }).join('')}</tr>`).join('')}</table>`;
const darkOption = ([o, [name, line, mine]]) => `<article><h3><b class="letter">${o}</b>${name}${mine ? '<span class="pick">My pick</span>' : ''}</h3><p>${line}</p><div class="two">${[['front', 'Front Desk, room 1'], ['restricted', 'The Restricted Section, room 5']].map(([r, c]) => `<figure>${img(`dark-${r}-${o}-crop`, `${name}, ${c}, 3 times bigger`)}<figcaption>${c}, 3x bigger</figcaption></figure>`).join('')}</div>${ratios(o)}<details><summary>The whole room at phone size</summary>${['front', 'restricted'].map((r) => img(`dark-${r}-${o}-full`, `${name}, whole room`)).join('')}</details></article>`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Overdue! title options</title><meta name="claude:search" content="Side by side pictures for the game Overdue!: three title screens, three ways monsters look in the dark, and one ending picture. You read it and answer with letters. Warm dark brown page with large yellow letters."><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#2a1a14;color:#f3ead2;font:17px/1.45 ui-rounded,"SF Pro Rounded",system-ui,sans-serif}main{max-width:900px;margin:0 auto;padding:20px 14px 60px}
h1{font-size:28px;line-height:1.15;margin:0 0 8px}h2{font-size:24px;margin:44px 0 6px;padding-top:18px;border-top:3px solid #a56c43}h3{font-size:21px;margin:0 0 4px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}p{margin:0 0 10px}
article{margin:22px 0 34px}.letter{font-size:40px;line-height:1;width:58px;height:58px;display:grid;place-items:center;background:#ffd54a;color:#140a08;border:3px solid #140a08;border-radius:14px}.pick{font-size:14px;background:#2bb3a3;color:#081f1c;border-radius:99px;padding:3px 12px}
img{display:block;width:100%;height:auto;border-radius:10px;margin:0 0 10px}figure{margin:0}figcaption{font-size:14px;color:#d9c3a4;margin:-4px 0 12px}.two{display:grid;gap:4px 12px}@media(min-width:620px){.two{grid-template-columns:1fr 1fr}}
summary{cursor:pointer;padding:11px 14px;background:#432a20;border-radius:10px;margin:6px 0 12px;font-weight:700}table{border-collapse:collapse;width:100%;font-size:15px;margin:4px 0 12px;font-variant-numeric:tabular-nums}td,th{text-align:left;padding:6px 8px 6px 0;border-bottom:1px solid #5b4335}.small{font-size:15px;color:#d9c3a4}
</style></head><body><main>
<h1>Pick the title screen and how monsters look in the dark</h1><p>Answer with two letters, for example “A, B”, and yes or no to the ending. Nothing here is in the game yet.</p>
<h2>1. Title screen</h2><p>The words are the same, and every button keeps its exact place and size. The logo and the button colours are new in all three.</p>
${Object.entries(T).map(titleOption).join('\n')}
<details><summary>The title today, and with the 2.0 notice open</summary>${img('now-phone-back', 'The title screen today')}${img('A-phone-notice', 'The 2.0 notice')}<p class="small">The 2.0 notice covers the whole screen, so it looks the same with every option.</p></details>
<h2>2. Monsters in the dark</h2><p>The lighting is untouched. B and C only show outside the light, and elites keep their gold outline.</p>
${Object.entries(M).map(darkOption).join('\n')}
<p class="small">1:1 means invisible. The numbers are averages of both rooms, in the darkest open spot of each. The picture shows bunnies and notices; other monsters without separate eyes would need their eye positions added for C.</p>
<h2>3. The ending</h2><article><p>Shown once The Ghostwriter falls, before the stats. The sun comes up, seven finished books are on the shelf, and your librarian is at the desk. “Tap to go on” appears after 1 second, and taps count from then.</p>${img('end-phone', 'The ending with the courier')}
<details><summary>The other librarians, small iPhone, iPad</summary><div class="two">${[['cat', 'The Cat'], ['janitor', 'The Janitor'], ['archivist', 'The Archivist'], ['deputy', 'The Deputy'], ['small', 'Small iPhone'], ['ipad', 'iPad']].map(([k, c]) => `<figure>${img(`end-${k}`, `The ending, ${c}`)}<figcaption>${c}</figcaption></figure>`).join('')}</div></details></article>
<h2>What it costs to draw</h2><table><tr><th></th><th>Each frame</th><th>First time</th><th>Memory</th></tr>${['A', 'B', 'C', 'ending'].map((k) => `<tr><td>${k === 'ending' ? 'Ending' : `Title ${k}`}</td><td>${ms(C[k].frame)}</td><td>${Math.round(C[k].first)} ms</td><td>${Math.round(C[k].mb)} MB</td></tr>`).join('')}${[['rim', 'Monsters B'], ['glint', 'Monsters C']].map(([k, n]) => `<tr><td>${n}, 30 in the dark</td><td>${ms((D.front.cost[k] + D.restricted.cost[k]) / 2)}</td><td>–</td><td>–</td></tr>`).join('')}</table>
<p class="small">Measured on a test computer without a graphics chip, not on a phone. A frame at 60 per second has 16.7 ms.</p>
</main></body></html>`;
await writeFile(join(OUT, 'title-options.html'), html);
console.log(JSON.stringify({ moved, cost: C, dark: Object.fromEntries(Object.entries(D).map(([k, r]) => [k, { dark: r.dark, cost: r.cost, rows: Object.fromEntries(Object.entries(r.res).map(([o, q]) => [o, q.rows])) }])), mb: html.length / 1e6 }, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v)));
