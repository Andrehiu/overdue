// Preview of the combo looks (dev only): src/art/looks-combo.js, each combo between its two parents, thrown and hitting. Nothing here ships.
//   node scripts/art/looks-combo-preview.mjs            -> docs/plans/previews/combo-looks.html (one self-contained page)
//   ... --shots [outDir]   also pictures of the page and sheets (default art-shots/looks-combo, gitignored)    --cost   the draw cost of every look, single, combined and with an accent
// The same file is the page's script: esbuild bundles it, and `document` decides which half runs.
import * as looks from '../../src/art/looks.js';
import { COMBO_PARTS } from '../../src/art/looks-rules.js';
import { COMBOS } from '../../src/art/looks-combo-art.js';
import { LOOKS2 } from '../../src/art/looks-2-builds.js';
import { LOOK_COL as F, blobs, rnd, spikes } from '../../src/art/looks-base.js';
import { UPGRADES } from '../../src/upgrades.js';
import { INK, toon, tEll, tPoly, stroke, TAU } from '../../src/toon.js';
import { drawEnemy } from '../../src/enemy-art.js';
import { makeCourier, poseOf } from '../../src/courier-motion.js';
import { drawCourier } from '../../src/courier-art.js';
import { drawLibrarian, drawLibrarianOver, costumeFit } from '../../src/art/librarians-2.js';
import { newLibrarian } from '../../src/librarians.js';
import { fitLibrarian } from '../../src/fit/librarians.js';

const PERK = (b) => looks.LOOK_PERKS[b][0], nameOf = (id) => UPGRADES.find((u) => u.id === id).name, SCALE = 844 / 1320, WHO = ['courier', 'cat', 'janitor', 'archivist', 'deputy'];
const MID = [0, 0], T = LOOKS2.plottwist.col, V = LOOKS2.trilogy.col;
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const on = (g, x, y, r, z, f) => { g.save(); g.translate(x, y); g.rotate(r); g.scale(z, z); f(); g.restore(); };
const volume = (...v) => LOOKS2.trilogy.art.volume(...v);

// ---------------------------------------------------------------- the ways not picked
const RIP = [[17, 0], [11, 3.4], [6, -3], [0, 3.4], [-6, -3], [-11, 3], [-17, 0]];
const torn = (g, s, z = 1) => on(g, 0, 0, 0, z, () => { const e = [...RIP, [-17, s * 13], [17, s * 13]]; tPoly(g, e, s < 0 ? V.vol : T.black, MID, 4.4 / z); for (const y of [7, 10]) stroke(g, [[-10, s * y], [9, s * y]], s < 0 ? V.pale : T.grey, 1.8); rect(g, -16.6, s < 0 ? -12.6 : 4, 2.6, 8.6, s < 0 ? V.trim : T.white); });
const ALT = {
  conductive: {
    A: ['The dipped bolt', 'The zigzag bolt is the book, its tail end dipped in ink. Every zap leaves a blot with bolts running out of it.'],
    B: ['Storm in a drop', 'The round ink drop is the book, with a bolt inside and a zigzag tail. The splash has one big bolt across it.', {
      life: 0.34, book: { half: 38, back: 12, band: 15, frames: 3, draw(g, level, f) {
        const j = [0, 2, -2][f]; for (const [c, w] of [[INK, 9], [F.zap, 5], [F.zapPale, 1.6]]) { g.lineJoin = 'miter'; stroke(g, [[-10, 0], [-17, -6 - j], [-22, 5], [-29, -5 + j], [-32 - level * 3, 3]], c, w); }
        toon(g, (q) => { q.moveTo(-16, 0); q.quadraticCurveTo(-5, -11, 5, -11); q.arc(5, 0, 11, -Math.PI / 2, Math.PI / 2); q.quadraticCurveTo(-5, 11, -16, 0); }, F.ink, { cx: 3, cy: 0, rx: 13, ry: 11 }, [-0.3, 0]); tPoly(g, [[7, -9], [-4, 1.4], [2, 1.4], [-1, 9], [11, -2], [5, -2]], F.zap, MID, 3);
      } },
      hits: { a: [56, (g) => { const l = [[0, 0, 24]]; for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = 25 + rnd(i + 2) * 9; l.push([Math.cos(a) * r, Math.sin(a) * r, 6 + rnd(i) * 4]); } toon(g, blobs(l), F.ink, { cx: 0, cy: 0, rx: 36, ry: 36 }); g.lineJoin = 'miter'; tPoly(g, [[20, -48], [-20, 8], [-3, 8], [-16, 48], [22, -8], [4, -8]], F.zap, MID, 5); }] },
      place(put, q) { const z = q.size * q.grow; put('a', 0, q.x, q.y, 0, z, z, q.fade); },
    }],
    C: ['Electric ink', 'Round blobs and zigzags swapped round: a purple star of lightning with bright drops. Boldest, but the ink stops looking like ink.', {
      life: 0.34, book: { half: 36, back: 10, band: 17, frames: 3, draw(g, level, f) {
        for (let i = 0; i <= level; i++) tEll(g, -20 - i * 6 - f, (i + f) % 2 ? 3 : -3, 3.8 - i * 0.4, 3.6 - i * 0.4, F.zap, MID, 0, 3);
        const j = [0, 1.6, -1.4][f]; tPoly(g, [[25, -1], [7, -11], [6, -4.8], [-9, -11 - j], [-8, -3.6], [-21, -1 + j], [-5, 11], [-4, 4.8], [9, 11 - j], [8, 3.6]], F.ink, MID); rect(g, -4.6, -4.2, 9.6, 8.4, INK); rect(g, -3.4, -3, 7.2, 6, F.page); rect(g, -3.4, -3, 2, 6, F.zapDeep);
      } },
      hits: { a: [56, (g) => { tPoly(g, spikes(9, 18, 46, 5), F.ink, MID); for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35; tEll(g, Math.cos(a) * 36, Math.sin(a) * 36, 4, 4, F.zap, MID, 0, 3); } tPoly(g, spikes(9, 10, 24, 5), F.zap, MID, 0.1); }] },
      place(put, q) { const z = q.size * q.grow; put('a', 0, q.x, q.y, q.angle, z, z, q.fade); },
    }],
  },
  unreliable: {
    A: ['The masked book', 'A half white, half black mask on two blue volumes. It splits into the smiling half and the frowning half, and each flies on.'],
    B: ['Three spears', 'Trilogy\'s row of three, each a black and white spear. Clean, but it reads as Plot Twist thrown three times.', {
      life: 0.42, book: { half: 34, back: 5, band: 19, frames: 2, draw(g, level, f) { for (const [y, x] of [[-11, -3], [11, -3], [0, 4]]) on(g, x, y, 0, 0.78, () => LOOKS2.plottwist.book.draw(g, level, f)); } },
      hits: { half: [56, (g, v) => { LOOKS2.plottwist.hits.half[1](g, v); const s = v ? 1 : -1; for (const x of [-24, 0, 24]) on(g, x, s * 36, Math.PI / 2, 1, () => volume(g, 0, 0, 2, 17, 9)); }, 2] },
      place(put, q) { for (const v of [0, 1]) { const s = v ? 1 : -1; put('half', v, q.x - Math.sin(q.angle) * 9 * s, q.y + Math.cos(q.angle) * 9 * s, q.angle, q.size * 0.8, undefined, q.fade); } },
    }],
    C: ['The torn volume', 'One big volume torn along its length: one half blue, the other half black. The split is clear, the narrator is missing.', {
      life: 0.42, book: { half: 30, back: 4, band: 17, frames: 2, draw(g, level, f) { for (let i = 0; i <= level; i++) stroke(g, [[-20 - i * 3, [-9, 9, -3, 4][i]], [-25 - i * 3 - f, [-9, 9, -3, 4][i]]], i % 2 ? T.grey : V.pale, 2); for (const s of [-1, 1]) on(g, 0, s * (0.8 + f * 0.6), 0, 1, () => torn(g, s)); } },
      hits: { half: [56, (g, v) => torn(g, v ? 1 : -1, 2.3), 2] },
      place(put, q) { for (const v of [0, 1]) { const s = v ? 1 : -1, gap = 11 * q.size; put('half', v, q.x - Math.sin(q.angle) * gap * s, q.y + Math.cos(q.angle) * gap * s, q.angle + s * 0.16, q.size * 0.9, undefined, q.fade); } },
    }],
  },
};

// ---------------------------------------------------------------- drawing one cell: thrown and hitting at 3x, and both again at true size
const CW = 420, CH = 300, still = makeCourier();
function floor(g, w, h) { g.fillStyle = '#2b2140'; g.fillRect(0, 0, w, h); g.strokeStyle = '#231a36'; g.lineWidth = 2; for (let y = 0; y < h; y += 24) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
const foe = (g, x, y, t) => drawEnemy(g, { type: 'bunny', x, y, i: 1, vs: 0, vx: 0, vy: 0, t, r: 13, flash: 0, hp: 5, maxHp: 5, atkT: 1, stun: 0 }, ENV);
const ENV = { player: { x: -200, y: 0 }, playing: true, motion: false };
function cell(g, look, level, t, z3 = 3 * SCALE) {
  floor(g, CW, CH);
  const life = looks.lookLife(look), k = ((t % 1.3) / 1.3) * 1.25, s = { seed: 0, all: true, lost: 2, heartsK: 0.6, streak: 1 }, single = !looks.isCombo(look), hl = single ? Math.max(2, level) : level;
  const pair = (x, y, z, hx, hy) => {
    on(g, x, y, 0, z, () => looks.drawLookBook(g, look, level, 0, 0, 0, t, true, 1, s));
    on(g, hx, hy, 0, z, () => { if (k < 1) looks.drawLookHit(g, look, hl, 0, 0, 0, k, 13, true, s); foe(g, 0, 0, t); if (k < 1) looks.drawLookHitTop(g, look, hl, 0, 0, 0, k, 13, true, s); });
  };
  pair(105, 118, z3, 296, 118); g.fillStyle = '#1d1530'; g.fillRect(0, 236, CW, 64); pair(105, 268, SCALE, 296, 268);
  return life;
}
/** The librarian at 3/3 in a combo's costume, or in `build` with a prop of `second`. */
function dressed(g, who, build, x, y, z, second = null, t = 0) {
  const pose = poseOf(still, 0, false), at = { x: 0, y: 0 }, s = { who, lost: 1, heartsK: 0.3, streak: 1, second }, f = {};
  on(g, x, y, 0, z, () => {
    const c = who === 'courier' ? { p: at, gs: 1 } : costumeFit(who, build, at, pose, 1), p = { x: c.p.x, y: c.p.y }, cg = c.gs;
    looks.drawLookFloor(g, build, 3, p, pose, cg, t, false, s); looks.drawLookCourierUnder(g, build, 3, p, pose, cg, t, false, s);
    if (who === 'courier') drawCourier(g, at, pose, 0, false, 1); else { fitLibrarian(newLibrarian(who, 1), f, false); drawLibrarian(g, who, at, pose, 0, false, 1, f); }
    looks.drawLookCourierOver(g, build, 3, p, pose, cg, t, false, s); if (who !== 'courier') drawLibrarianOver(g, who, build, at, pose, 1, f);
  });
}
function page() {
  for (const [id, set] of Object.entries(ALT)) for (const v of ['B', 'C']) { COMBOS[id + v] = set[v][2]; COMBO_PARTS[id + v] = COMBO_PARTS[id]; }
  const cur = { level: 3 }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, list = [...document.querySelectorAll('canvas[data-look]')];
  const size = (cv, w, h) => { cv.width = w * 2; cv.height = h * 2; const g = cv.getContext('2d'); g.setTransform(2, 0, 0, 2, 0, 0); return g; };
  for (const cv of list) cv.g = size(cv, CW, CH);
  const paint = (t) => { for (const cv of list) if (cv.on !== false) cell(cv.g, cv.dataset.look, cur.level, t); };
  for (const cv of document.querySelectorAll('canvas[data-wear]')) { const g = size(cv, 560, 120); floor(g, 560, 120); WHO.forEach((w, i) => dressed(g, w, cv.dataset.wear, 62 + i * 109, 60, 1.35)); }
  for (const cv of document.querySelectorAll('canvas[data-plus]')) { const [b, second] = cv.dataset.plus.split('+'), g = size(cv, 260, 96); floor(g, 260, 96); on(g, 90, 48, 0, 1.92, () => looks.drawLookBook(g, b, 3, 0, 0, 0, 0, false, 1, { second })); dressed(g, 'courier', b, 200, 48, 1.3, second); }
  for (const b of document.querySelectorAll('button[data-level]')) b.onclick = () => { cur.level = +b.dataset.level; for (const o of document.querySelectorAll('button[data-level]')) o.setAttribute('aria-pressed', String(o === b)); paint(0.42); };
  const io = new IntersectionObserver((l) => { for (const e of l) e.target.on = e.isIntersecting; }); for (const cv of list) io.observe(cv);
  paint(0.42); let last = 0; const tick = (now) => { if (!globalThis.__stop && !calm && now - last > 30) { last = now; paint(now / 1000); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  globalThis.__combo = { looks, paint, cur, pose: () => ({ ...poseOf(makeCourier(), 0, true), flash: false }) };
}
if (globalThis.document && document.querySelector('canvas[data-look]')) page();

// ---------------------------------------------------------------- build it (node half)
const fig = (look, cap, cls = '') => `<figure class="${cls}"><canvas data-look="${look}"></canvas><figcaption>${cap}</figcaption></figure>`;
const rows = () => Object.entries(COMBO_PARTS).map(([id, [a, b]]) => `<section><h2>${nameOf(id)}</h2><p>${COMBOS[id].from}</p><div class="g">${fig(a, nameOf(PERK(a)))}${fig(id, `<b>${nameOf(id)}</b>`, 'new')}${fig(b, nameOf(PERK(b)))}</div></section>`).join('');
const ways = () => Object.entries(ALT).map(([id, set]) => `<section><h2>${nameOf(id)}: three ways</h2><div class="g">${['A', 'B', 'C'].map((v) => fig(v === 'A' ? id : id + v, `<b>${v}. ${set[v][0]}${v === 'A' ? ' (my pick)' : ''}</b><br>${set[v][1]}`, v === 'A' ? 'new' : '')).join('')}</div></section>`).join('');
const wear = () => Object.entries(COMBO_PARTS).map(([id, [a, b]]) => `<figure><canvas class="w" data-wear="${id}"></canvas><figcaption><b>${nameOf(id)}</b>: ${nameOf(PERK(a))} costume, ${nameOf(PERK(b))} prop</figcaption></figure>`).join('');
export const PLUS = ['ink+dewey', 'zap+plottwist', 'crit+ink', 'bookmark+crit', 'spinebreaker+lastchapter', 'plottwist+librarycat', 'dewey+zap', 'trilogy+popup', 'audiobook+bookmark', 'popup+spinebreaker', 'librarycat+audiobook', 'lastchapter+trilogy'];
const plus = () => PLUS.map((v) => { const [a, b] = v.split('+'); return `<figure><canvas class="p" data-plus="${v}"></canvas><figcaption>${nameOf(PERK(a))} + ${nameOf(PERK(b))}</figcaption></figure>`; }).join('');
const HTML = (js) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Combo looks</title><meta name="claude:search" content="Moving preview of the art for ten perk combos in a night library arcade game: each combo's thrown book and hit between its two parent perks, at true phone size and three times larger, with three ways to mix two of them. Level buttons, costumes on five librarians, dark page.">
<style>
:root{color-scheme:dark}*{box-sizing:border-box;min-width:0}
body{background:#171029;color:#f3ead2;font:16px/1.5 system-ui,sans-serif;margin:0;padding-block:24px 44px;padding-inline:max(3vw,16px)}
main{max-width:1180px;margin:auto}h1,h2{line-height:1.15;margin:0}h1{font-size:32px}h2{font-size:22px}section{margin-top:34px}p{margin:6px 0 12px;max-width:72ch}
.bar{position:sticky;top:0;background:#171029;padding:10px 0;display:flex;gap:8px;z-index:1}
button{min-height:44px;padding:0 14px;border:2px solid #6d5fa0;border-radius:8px;background:#251a42;color:inherit;font:700 16px system-ui,sans-serif;cursor:pointer}button[aria-pressed=true]{background:#f3ead2;border-color:#f3ead2;color:#171029}button:focus-visible{outline:3px solid #7bd88f;outline-offset:2px}
.g{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.p2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr));gap:12px}.w2{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:12px}
figure{margin:0}canvas{display:block;width:100%;height:auto;border-radius:6px;background:#2b2140}figcaption{font-size:15px;color:#cbbfe6;margin-top:4px}.new canvas{outline:3px solid #f3ead2}.new figcaption{color:#f3ead2}
@media(max-width:760px){.g{grid-template-columns:1fr}.g .new{order:-1}}
</style></head><body><main>
<h1>Ten combos that look like both perks</h1>
<p>Each combo sits between its two perks. Left in each picture: the thrown book. Right: the hit. Big is 3 times the size on a phone; the strip below is true size.</p>
<div class="bar"><button data-level="1" aria-pressed="false">Level 1</button><button data-level="2" aria-pressed="false">Level 2</button><button data-level="3" aria-pressed="true">Level 3</button></div>
<p>A single perk has no hit of its own at level 1, so its level 2 hit is shown there. A combo has its hit from the moment you take it.</p>
${ways()}${rows()}
<section><h2>The costume at 3/3</h2><p>The first perk's costume, with one prop of the second on the back, on all five librarians.</p><div class="w2">${wear()}</div></section>
<section><h2>Two strong perks without a combo card</h2><p>The leading perk keeps its book and costume. The second adds one small nose or tail to the book, and one prop at 3/3. Twelve of the possible pairs:</p><div class="p2">${plus()}</div></section>
</main><script type="module">${js}</script></body></html>
`;
async function main() {
  const { writeFileSync, mkdirSync } = await import('node:fs'), { resolve, join } = await import('node:path'), { build } = await import('esbuild');
  const args = process.argv.slice(2), root = resolve(new URL('../..', import.meta.url).pathname), out = resolve(args.find((v) => !v.startsWith('--')) || join(root, 'art-shots/looks-combo'));
  const js = (await build({ entryPoints: [new URL(import.meta.url).pathname], bundle: true, format: 'esm', minify: true, write: false, external: ['node:*', 'esbuild', 'playwright'] })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const file = join(root, 'docs/plans/previews/combo-looks.html'); mkdirSync(join(root, 'docs/plans/previews'), { recursive: true }); writeFileSync(file, HTML(js)); console.log(`Wrote ${file} (${Math.round(HTML(js).length / 1024)} KB)`);
  if (!args.includes('--shots') && !args.includes('--cost')) return;
  mkdirSync(out, { recursive: true });
  const { chromium } = await import('playwright'), browser = await chromium.launch(), errors = [];
  try {
    const p = await browser.newPage({ viewport: { width: 1240, height: 900 } }); p.on('pageerror', (e) => { errors.push(String(e)); console.error(String(e)); });
    await p.goto(`file://${file}`); await p.waitForFunction(() => globalThis.__combo); await p.evaluate(() => { globalThis.__stop = true; });
    if (args.includes('--shots')) {
      for (const level of [3, 1]) { await p.click(`button[data-level="${level}"]`); await p.evaluate(() => { for (const c of document.querySelectorAll('canvas')) c.on = true; __combo.paint(0.42); }); const n = await p.locator('section').count(); for (let i = 0; i < (level === 3 ? n : 0); i++) await p.locator('section').nth(i).screenshot({ path: join(out, `s${i}.png`) }); await p.screenshot({ path: join(out, `page-${level}.png`), fullPage: true }); }
      await p.setViewportSize({ width: 390, height: 844 }); await p.screenshot({ path: join(out, 'page-phone.png') }); const wide = await p.evaluate(() => document.documentElement.scrollWidth); if (wide > 390) errors.push(`page scrolls sideways at 390: ${wide}`);
    }
    if (args.includes('--cost')) console.table(await p.evaluate(cost, PLUS));
    console.log(errors.length ? errors : 'no page errors'); if (errors.length) process.exitCode = 1;
  } finally { await browser.close(); }
}
/** 100 books, a full pool of hits and of marks on a 2x phone canvas, as looks-2-preview.mjs --cost: ms, median of 9. */
function cost(pairs) {
  const K = globalThis.__combo.looks, pose = globalThis.__combo.pose(), c = document.createElement('canvas'); c.width = 1688; c.height = 780; const g = c.getContext('2d'); g.scale(1.279, 1.279);
  K.setLookScale(1.279);   // as in play: a book is turned once per angle, then copied
  let n = 0; const d = g.drawImage.bind(g); g.drawImage = (...v) => { n++; d(...v); };
  const once = (f) => { g.getImageData(0, 0, 1, 1); const t = performance.now(); for (let i = 0; i < 8; i++) f(); g.getImageData(0, 0, 1, 1); return (performance.now() - t) / 8; }, jobs = [], out = {};
  for (const key of [...K.BUILDS, ...K.COMBO_BUILDS, ...pairs]) {
    const [b, second = null] = key.split('+'), s = { seed: 0, streak: 1, lost: 3, heartsK: 1, second }, row = (out[key] = {});
    const fs = { books100: () => { for (let i = 0; i < 100; i++) K.drawLookBook(g, b, 3, (i * 137) % 1300, (i * 71) % 600, i, i * 0.1, true, 1, s); }, hits16: () => { for (let i = 0; i < K.HIT_CAP; i++) { s.seed = i; K.drawLookHit(g, b, 3, i * 80, 200, i, 0.3, 14, true, s); K.drawLookHitTop(g, b, 3, i * 80, 200, i, 0.3, 14, true, s); } }, marks24: () => { for (let i = 0; i < K.MARK_CAP; i++) K.drawLookMark(g, b, 3, i * 50, 400, 0.2, i, s); } };
    n = 0; for (const f of [K.drawLookFloor, K.drawLookCourierUnder, K.drawLookCourierOver]) f(g, b, 3, { x: 300, y: 300 }, pose, 1.3, 1, true, s); row.worn = n;
    for (const [name, f] of Object.entries(fs)) { f(); jobs.push([row, name, f, []]); }
  }
  for (let k = 0; k < 9; k++) for (const v of jobs) v[3].push(once(v[2]));
  const books = []; for (const b of [...K.BUILDS, ...K.COMBO_BUILDS]) for (const second of K.isCombo(b) ? [null] : [null, ...K.BUILDS]) if (b !== second) { const s = { second }, f = () => { for (let i = 0; i < 100; i++) K.drawLookBook(g, b, 3, (i * 137) % 1300, (i * 71) % 600, i, i * 0.1, true, 1, s); }; f(); books.push([second ? 'pair ' + b + '+' + second : (K.isCombo(b) ? 'combo ' : 'single ') + b, f, []]); }
  for (let k = 0; k < 9; k++) for (const v of books) v[2].push(once(v[1]));
  for (const v of books) v[2] = v[2].sort((x, y) => x - y)[4]; books.sort((u, v) => v[2] - u[2]);
  for (const kind of ['single', 'combo', 'pair']) for (const [key, , ms] of books.filter((v) => v[0].startsWith(kind)).slice(0, 3)) out[`dearest ${key}`] = { books100: +ms.toFixed(2) };
  for (const [row, name, , l] of jobs) row[name] = +l.sort((u, v) => u - v)[4].toFixed(2);
  return out;
}
if (!globalThis.document && process.argv[1]?.endsWith('looks-combo-preview.mjs')) await main();
