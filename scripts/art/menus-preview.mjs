// Before and after of every menu (dev only; the game never imports it).
//   node scripts/art/menus-preview.mjs <folder of an older checkout>     builds docs/plans/previews/menus.html, all pictures inside it
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { open, ROOT } from './menus-stage.mjs';

const OLD = process.argv[2]; if (!OLD) { console.error('usage: node scripts/art/menus-preview.mjs <folder of an older checkout>'); process.exit(1); }
const OUT = join(ROOT, 'docs/plans/previews');
const PARTS = [
  ['The perk choice', [['perks', 'Three perks'], ['perkslong', 'The longest goal lines'], ['perks4', 'Four cards'], ['perks5', 'Five cards'], ['perks14', 'A 14-perk build'], ['cursed', 'Cursed books'], ['combo', 'A combo'], ['offer', 'A cursed prize'], ['heal', 'A break room'], ['chip', 'A tap on your build']]],
  ['The end of a shift', [['cleared', 'Chapter cleared'], ['book', 'Book finished'], ['over', 'Shift over'], ['over14', 'Shift over with 14 perks'], ['endless', 'Endless shift over']]],
  ['During a shift', [['doors', 'Doors'], ['pause', 'Pause'], ['pause14', 'Pause with 14 perks'], ['toast', 'A tip']]],
  ['From the title', [['title', 'Title'], ['titlenew', 'Title, first visit'], ['shelf', 'Bookshelf'], ['openbook', 'An open book'], ['shop', 'Renovations'], ['bag', 'Book Bag'], ['settings', 'Settings'], ['backup', 'Backup and restore'], ['codex', 'Codex'], ['howto', 'How to play'], ['fame', 'Hall of Fame'], ['nudge', 'Install box'], ['bagcard', 'Book Bag unlocked']]],
];
const names = PARTS.flatMap(([, l]) => l.map(([n]) => n)), EXTRA = ['perks', 'cleared', 'endless', 'pause', 'shop', 'howto'], pics = {}, lost = [];
const shoot = async (root, tag, sizes, list) => {
  const S = await open(root), jobs = sizes.flatMap((z) => list.map((n) => [z, n]));
  await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = jobs.shift());) {
    try { const { p, ctx } = await S.page(...j); pics[`${tag}-${j.join('-')}`] = `data:image/jpeg;base64,${(await p.screenshot({ type: 'jpeg', quality: 92 })).toString('base64')}`; await ctx.close(); } catch (e) { lost.push(`${tag} ${j.join(' ')}: ${e.message.split('\n')[0]}`); }
  } }));
  await S.close(); lost.push(...S.errors);
};
await shoot(OLD, 'old', ['big', 'small'], names); await shoot(undefined, 'new', ['big', 'small'], names); await shoot(undefined, 'new', ['ipad', 'turned'], EXTRA);
{ const S = await open(), { p } = await S.page('ipad', 'titlenew'); await p.evaluate(async () => (await import('/scripts/art/foes-page.js')).sheet()); pics.foes = `data:image/jpeg;base64,${(await p.screenshot({ type: 'jpeg', quality: 92 })).toString('base64')}`; await S.close(); }

{ // 1200 px WebP: a third of the weight, and the page never shows a picture wider than that
  const S = await open(), { p } = await S.page('big', 'titlenew');
  for (const k of Object.keys(pics)) pics[k] = await p.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const s = Math.min(1, 1200 / i.width), c = document.createElement('canvas'); c.width = i.width * s; c.height = i.height * s; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/webp', 0.72); }, pics[k]);
  await S.close();
}

const fig = (k, cap) => (pics[k] ? `<figure><img loading="lazy" src="${pics[k]}" alt="${cap}"><figcaption>${cap}</figcaption></figure>` : '');
const two = (z, n, name) => `<div class="two">${fig(`old-${z}-${n}`, `${name}, before`)}${fig(`new-${z}-${n}`, `${name}, now`)}</div>`;
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Overdue! menu style</title><meta name="claude:search" content="Before and after pictures of every menu of the game Overdue!"><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#2a1a14;color:#f3ead2;font:17px/1.45 ui-rounded,"SF Pro Rounded",system-ui,sans-serif}main{max-width:1180px;margin:0 auto;padding:22px 14px 60px}
h1{font-size:32px;line-height:1.1;margin:0 0 8px}h2{font-size:25px;line-height:1.15;margin:0 0 4px}h3{font-size:21px;margin:0 0 4px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}p{margin:0 0 12px;max-width:66ch}
section{margin-top:34px;padding-top:20px;border-top:3px solid #a56c43}article{margin:20px 0 26px}.letter{font-size:36px;line-height:1;width:54px;height:54px;display:grid;place-items:center;background:#ffd54a;color:#140a08;border:3px solid #140a08;border-radius:14px}.pick{font-size:15px;background:#2bb3a3;color:#081f1c;border-radius:99px;padding:3px 12px}
img{display:block;width:100%;height:auto;border-radius:10px}figure{margin:0}figcaption{font-size:15px;color:#d9c3a4;margin:4px 0 10px}.two{display:grid;gap:4px 14px}@media(min-width:760px){.two{grid-template-columns:1fr 1fr}}
summary{cursor:pointer;padding:11px 14px;background:#432a20;border-radius:10px;margin:4px 0 12px;font-weight:700}summary:focus-visible{outline:4px solid #ffd54a}ul{margin:0;padding-left:1.2em}li{margin:0 0 6px;max-width:66ch}
</style></head><body><main>
<h1>One look for every menu</h1><p>Card C and the new style are built on every screen, with your picture 30% smaller. The title keeps its original look. Before is on the left, now is on the right. It is on a branch, not live.</p>
${PARTS.map(([t, l]) => `<section><h2>${t}</h2>${l.map(([n, name]) => `${two('big', n, name)}<details><summary>${name} on a small iPhone</summary>${two('small', n, name)}</details>`).join('')}</section>`).join('')}
<section><h2>What stopped you</h2><p>Every monster and boss has a portrait. The end screen and the Codex use them.</p>${fig('foes', 'All portraits')}</section>
<section><h2>On an iPad and with the phone held upright</h2>${EXTRA.map((n) => `<div class="two">${fig(`new-ipad-${n}`, 'iPad')}${fig(`new-turned-${n}`, 'iPhone held upright')}</div>`).join('')}</section>
</main></body></html>`;
await mkdir(OUT, { recursive: true }); await writeFile(join(OUT, 'menus.html'), html);
console.log(`${(html.length / 1e6).toFixed(1)} MB, ${Object.keys(pics).length} pictures`, lost);
