// Before and after of the 2.2 menu style on the REAL screens (dev only; the game never imports it).
//   node scripts/art/menus-preview.mjs     builds docs/plans/previews/menus.html (all pictures inside it) and prints fit, text size and contrast
// Exits 1 if a new screen scrolls, clips, has text under 11 px or contrast under 4.5:1.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { open, ROOT, SCREENS, SIZES } from './menus-stage.mjs';

const S = await open(), OUT = join(ROOT, 'docs/plans/previews'), SHOTS = join(ROOT, 'art-shots/menus'), pics = {}, facts = {};
await Promise.all([mkdir(OUT, { recursive: true }), mkdir(SHOTS, { recursive: true })]);
const shot = async (p, name) => { const b = await p.screenshot({ type: 'jpeg', quality: 80 }); await writeFile(join(SHOTS, `${name}.jpg`), b); pics[name] = `data:image/jpeg;base64,${b.toString('base64')}`; };

// ---- in the page: every piece of text on the screen, its size and whether it fits
const texts = (id) => {
  const s = document.getElementById(id), out = [], w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const n = w.currentNode, e = n.parentElement, c = getComputedStyle(e); if (!n.data.trim() || !e.offsetParent || c.visibility === 'hidden') continue;
    const r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width < 2) continue;
    out.push({ t: n.data.trim().slice(0, 30), px: parseFloat(c.fontSize), col: c.color, x: b.x, y: b.y, w: b.width, h: b.height, off: b.x < 0 || b.y < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 });
  }
  const bs = [...s.querySelectorAll('button')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect().height);
  const pics = [...s.querySelectorAll('.pic')].map((c) => c.clientHeight), cut = [...s.querySelectorAll('.card')].filter((c) => { const b = c.getBoundingClientRect(); return [...c.children].some((e) => e.offsetHeight && !e.matches('.stamp, .key') && e.getBoundingClientRect().bottom > b.bottom - 3) || [...c.querySelectorAll('.hint, strong, .gain')].some((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1); }).map((c) => c.dataset.perk);
  return { out, pic: pics.length ? Math.min(...pics) : undefined, cut, scroll: s.scrollHeight - s.clientHeight, btn: Math.min(...bs) };
};
// ---- in the page: contrast of each text with the average of what is really painted behind it
const contrast = async ([src, list]) => {
  const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const k = im.width / innerWidth, lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (r, q, b) => 0.2126 * lin(r) + 0.7152 * lin(q) + 0.0722 * lin(b);
  return list.map((t) => { const d = g.getImageData(t.x * k, t.y * k, Math.max(1, t.w * k), Math.max(1, t.h * k)).data; let n = 0, s = 0; for (let i = 0; i < d.length; i += 4) { s += lum(d[i], d[i + 1], d[i + 2]); n++; } const a = lum(...t.col.match(/[\d.]+/g).map(Number)), b = s / n; return { t: t.t, r: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }; }).sort((a, b) => a.r - b.r);
};
async function one([size, name]) {
  const opts = name.startsWith('perks') ? ['a', 'b', 'c'] : [''];
  for (const o of opts) {
    const { p, id, ctx } = await S.page(size, name), key = `${size}-${name}${o}`;
    if (o === opts[0]) { await shot(p, `before-${size}-${name}`); facts[`before-${key}`] = { min: Math.min(...(await p.evaluate(texts, id)).out.map((t) => t.px)) }; }
    await p.evaluate(async ([n, q]) => (await import('/scripts/art/menus-dress.js')).dress(n, q || 'c'), [name, o]); await p.waitForTimeout(200); await shot(p, `after-${key}`);
    const T = await p.evaluate(texts, id); await p.evaluate((i) => { for (const e of document.querySelectorAll(`#${i} *`)) for (const [k, v] of [['-webkit-text-fill-color', 'transparent'], ['text-shadow', 'none']]) e.style.setProperty(k, v, 'important'); }, id); await p.waitForTimeout(300);   // colour changes on buttons take 0.15 s
    const low = await p.evaluate(contrast, [`data:image/png;base64,${(await p.screenshot()).toString('base64')}`, T.out]);
    facts[key] = { min: Math.min(...T.out.map((t) => t.px)), scroll: T.scroll, pic: T.pic, cut: T.cut, btn: T.btn, off: T.out.filter((t) => t.off).map((t) => t.t), low: low[0], under: low.filter((l) => l.r < 4.5).map((l) => `${l.t} ${l.r.toFixed(1)}`) };
    await ctx.close();
  }
}
const jobs = Object.keys(SIZES).flatMap((z) => SCREENS.map((n) => [z, n]));
await Promise.all(Array.from({ length: 6 }, async () => { for (let j; (j = jobs.shift());) await one(j); }));
await S.close();
const bad = Object.entries(facts).filter(([k, f]) => !k.startsWith('before') && !/perks(long|4)[ab]$/.test(k) && (f.min < 11 || f.scroll > 0 || f.off.length || f.cut.length || (/perks.*c$/.test(k) && f.pic < 44) || f.under.length));
for (const [k, f] of Object.entries(facts)) console.log(k, JSON.stringify(f, (q, v) => (typeof v === 'number' ? +v.toFixed(1) : v)));

// ---- the page
const img = (n, alt) => `<img src="${pics[n]}" alt="${alt}">`, least = (pre, size) => Math.min(...Object.entries(facts).filter(([k]) => k.startsWith(pre + size)).map(([, f]) => f.min)).toFixed(1);
const PARTS = [
  ['cleared', 'Chapter cleared', 'Tonight’s librarian, the fines you earned as the biggest thing, three numbers, and a row for rewards: the unlocked chapter and a found page.'],
  ['book', 'Book finished', 'The same page, with the finished book held up and the next book as the reward.'],
  ['over', 'Shift over', 'A portrait of what stopped you. The seven small books show how far you got, with the room you fell in red.'],
  ['pause', 'Pause', 'Buttons on the left under your thumb, your build and combos on paper on the right.'],
  ['settings', 'Settings', 'Real switches in two columns. Reset is the only red button.'],
  ['shop', 'Renovations', 'Our own icons and a bar for each level. Gold always means “this spends fines”.'],
];
const pair = (n, a, name) => `<div class="two"><figure>${img(`before-${n}`, `${name} today`)}<figcaption>Today</figcaption></figure><figure>${img(`after-${n}${a}`, `${name}, new`)}<figcaption>New</figcaption></figure></div>`;
const part = ([k, name, line]) => `<section><h2>${name}</h2><p>${line}</p>${pair(`big-${k}`, '', name)}<details><summary>On a small iPhone</summary>${pair(`small-${k}`, '', name)}</details></section>`;
const CARDS = [
  ['c', 'Picture first', 'The picture of what the perk does fills the top, then the name, then the gain in large type. The picture is our own art, so the emoji goes. It is the only one that shows the whole goal line and a good picture in every case.', true],
  ['b', 'A book off the shelf', 'Each card is a book in the perk’s colour with a paper label. Boldest and closest to the bookshelf, but three bright covers compete with the words.'],
  ['a', 'Index card, tidied', 'Today’s lined card with the new outlines and type. Closest to now, but it keeps the emoji and has no room for the picture on a small iPhone.'],
].sort(([x], [y]) => (x < y ? -1 : 1));
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Overdue! menu style</title><meta name="claude:search" content="Before and after pictures of the menus of the game Overdue!, in one new wood and paper style, plus three designs for the perk card. You read it and answer with a letter. Warm dark brown page with cream headings and gold letters."><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#2a1a14;color:#f3ead2;font:17px/1.45 ui-rounded,"SF Pro Rounded",system-ui,sans-serif}main{max-width:1180px;margin:0 auto;padding:22px 14px 60px}
h1{font-size:32px;line-height:1.1;margin:0 0 8px}h2{font-size:25px;line-height:1.15;margin:0 0 4px}h3{font-size:21px;margin:0 0 4px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}p{margin:0 0 12px;max-width:66ch}
section{margin-top:34px;padding-top:20px;border-top:3px solid #a56c43}article{margin:20px 0 26px}.letter{font-size:36px;line-height:1;width:54px;height:54px;display:grid;place-items:center;background:#ffd54a;color:#140a08;border:3px solid #140a08;border-radius:14px}.pick{font-size:15px;background:#2bb3a3;color:#081f1c;border-radius:99px;padding:3px 12px}
img{display:block;width:100%;height:auto;border-radius:10px}figure{margin:0}figcaption{font-size:15px;color:#d9c3a4;margin:4px 0 10px}.two{display:grid;gap:4px 14px}@media(min-width:760px){.two{grid-template-columns:1fr 1fr}}
summary{cursor:pointer;padding:11px 14px;background:#432a20;border-radius:10px;margin:4px 0 12px;font-weight:700}summary:focus-visible{outline:4px solid #ffd54a}ul{margin:0;padding-left:1.2em}li{margin:0 0 6px;max-width:66ch}
</style></head><body><main>
<h1>One look for every menu</h1><p>Every menu now matches the bookshelf and the new title: wood wall, cream paper, ink outlines, one typeface. Is this the look, yes or no? And which perk card: A, B or C? Nothing here is in the game yet.</p>
<p>The smallest text today is ${least('before-', 'big')} px on a normal iPhone and ${least('before-', 'small')} px on a small one. In the new style nothing is under 11 px.</p>
${pair('big-cleared', '', 'Chapter cleared')}
<section><h2>Pick the perk card</h2><p>The words are the same in all three. The goal line, such as “Library of Congress: near-perfect homing, double range”, must always show in full.</p>${CARDS.map(([o, name, line, mine]) => `<article><h3><b class="letter">${o.toUpperCase()}</b>${name}${mine ? '<span class="pick">My pick</span>' : ''}</h3><p>${line}</p><div class="two"><figure>${img(`after-big-perks${o}`, `Perk card ${o.toUpperCase()}`)}<figcaption>Normal iPhone</figcaption></figure><figure>${img(`after-small-perks${o}`, `Perk card ${o.toUpperCase()}, small iPhone`)}<figcaption>Small iPhone</figcaption></figure><figure>${img(`after-small-perkslong${o}`, `Perk card ${o.toUpperCase()}, longest goal lines`)}<figcaption>Small iPhone, the three longest goal lines. ${facts[`small-perkslong${o}`].pic ? `Smallest picture: ${facts[`small-perkslong${o}`].pic} px high` : 'No picture fits'}</figcaption></figure><figure>${img(`after-small-perks4${o}`, `Perk card ${o.toUpperCase()}, four cards`)}<figcaption>Small iPhone, four cards${facts[`small-perks4${o}`].cut.length ? ': the text does not fit' : ''}</figcaption></figure></div></article>`).join('')}<details><summary>The perk choice today</summary><div class="two"><figure>${img('before-big-perks', 'Perk choice today')}<figcaption>Normal iPhone</figcaption></figure><figure>${img('before-small-perks', 'Perk choice today, small iPhone')}<figcaption>Small iPhone</figcaption></figure></div></details></section>
${PARTS.map((q) => (q[0] === 'cleared' ? `<section><h2>${q[1]}</h2><p>${q[2]}</p><details><summary>On a small iPhone</summary>${pair('small-cleared', '', q[1])}</details></section>` : part(q))).join('\n')}
<section><h2>What changes besides the look</h2><ul><li>To fit at a readable size, a won screen shows your build as icons and dots, without the names. The perk choice does the same on a small iPhone. A tap still shows the name.</li><li>A won story screen drops the line “Story runs aren’t ranked”. It stays on Shift over.</li><li>“Stopped by” needs a front-facing portrait for each monster drawn from above. The Loud Patron is done as the example.</li><li>Run numbers in these pictures are made up.</li></ul></section>
</main></body></html>`;
await writeFile(join(OUT, 'menus.html'), html);
console.log(`${(html.length / 1e6).toFixed(1)} MB`, S.errors);
if (bad.length || S.errors.length) { console.error('NOT OK:', bad.map(([k]) => k).join(', ')); process.exit(1); }
