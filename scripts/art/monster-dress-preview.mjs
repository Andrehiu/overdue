// The common monsters in their book's clothes (dev only): builds docs/plans/previews/monster-dress.html, one file with nothing loaded from outside.
// The monsters are drawn by the game's own art in the page; the rooms are pictures of the real game, packed with monsters.
//   node scripts/art/monster-dress-preview.mjs            # the page
//   node scripts/art/monster-dress-preview.mjs --boxes    # only print the `box` every dress needs (src/art/monster-dress.js)
//   node scripts/art/monster-dress-preview.mjs --shots    # ...and three rooms per book at 844 x 390 in art-shots/monster-dress (gitignored)
const IN_BROWSER = typeof window !== 'undefined';
const BOOKS = [
  { id: 'nightshift', name: 'The Night Shift', say: 'Unchanged: the plain monsters. Lost chapters and endless keep them too.', rooms: [[7, 4]] },
  { id: 'sunken', name: 'The Sunken Stacks', say: 'Seaweed ears, swimming goggles, air tanks, barnacles and a diving helmet.', rooms: [[13, 4], [15, 4], [18, 4]] },
  { id: 'horror', name: 'The Horror', say: 'Rag dolls with one button eye, a slip under a bed sheet, bolts and bandages.', rooms: [[22, 4], [20, 3], [21, 4]] },
  { id: 'western', name: 'The Western', say: 'Straw hats, red scarves, and a tin star on the notice. Never a black hat: that one means a duel.', rooms: [[27, 4], [24, 3], [26, 4]] },
  { id: 'conservatory', name: 'The Overgrown Conservatory', say: 'Leaf ears, a daisy each, and moss on the golem.', rooms: [[32, 4], [29, 3], [31, 4]] },
  { id: 'clockwork', name: 'The Clockwork Archive', say: 'Wind-up keys, copper plates with rivets, a cog collar and a chimney. Copper, never gold.', rooms: [[37, 4], [34, 3], [36, 4]] },
  { id: 'unwritten', name: 'The Unwritten', say: "One part nobody coloured in, the builder's lines, and a red pencil through the bun.", rooms: [[41, 4], [39, 3], [42, 4]] },
];
const TYPES = [['bunny', 'Bunny'], ['notice', 'Notice'], ['patron', 'Patron'], ['worm', 'Worm'], ['golem', 'Golem'], ['coin', 'Coin']];

async function page() {
  const { drawEnemy, drawWorms, wearDress } = await import('../../src/enemy-art.js');
  const TRUE = (844 / 1470) * 1.2, density = 3;   // a story room on an 844 px wide phone, with its 20% bigger enemies
  for (const cv of document.querySelectorAll('canvas[data-book]')) {
    const { book, size } = cv.dataset, big = size === 'big', w = 330, cell = w / (big ? 3 : 6), h = big ? 236 : 58, g = cv.getContext('2d');
    cv.width = w * density; cv.height = h * density; g.scale(density, density); wearDress(book);
    TYPES.forEach(([type], i) => {
      {
        const s = big ? (type === 'golem' ? 1.45 : type === 'coin' ? 2.4 : 1.75) : TRUE, x = big ? (i % 3 + 0.5) * cell : (i + 0.5) * cell, y = big ? (i / 3 | 0) * 118 + 64 : 32;
        const e = { type, x: 0, y: 0, t: 0.12, elite: false, flash: 0, atkT: 9, shootT: 9, hp: 1, maxHp: 1, vs: 1, r: 12 }, env = { player: { x: -50, y: 80 }, playing: false, motion: false };
        g.save(); g.translate(x + (type === 'worm' ? -12 * s : 0), y); g.scale(s, s);
        if (type === 'worm') { let l = e; const all = [e]; for (let n = 1; n < 3; n++) all.push((l = { type, x: n * 15, y: n * -4, t: 0.12, leader: l, flash: 0, vs: 1 })); drawWorms(g, all, false); }
        drawEnemy(g, e, env); g.restore();
      }
    });
  }
}

/** One real room, packed: the room plays for a while, then the common monsters are put round the player and everything stops. */
const packed = ({ wing, room }) => {
  let a = 7; Math.random = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const O = window.__overdue; document.head.insertAdjacentHTML('beforeend', '<style>#toast,.toast,.debug-only{display:none!important}</style>');
  O.unlockAll(); O.startRun('story', wing); O.startWave(room); O.god(); O.drive(true); O.stepN(60);
  for (let n = 0; n < 60 && O.enemies.filter((e) => !e.dead).length < 20; n++) { O.stepN(30); O.game.freeze = 0; }
  const P = O.player;
  ['bunny', 'patron', 'notice', 'golem', 'coin', 'bunny', 'notice', 'bunny'].forEach((t, i) => { const q = i * 0.785 + 0.3, d = 130 + 45 * (i % 2), e = O.makeEnemy(t, P.x + Math.cos(q) * d * 1.3, P.y + Math.sin(q) * d * 0.85, { elite: i > 5 }); e.atkT = 9; });
  let l = null; for (let i = 0; i < 6; i++) l = O.makeEnemy('worm', P.x - 60 - i * 17, P.y + 75 + i * 4, l ? { leader: l } : { head: true });
  O.stepN(12); O.freeze(true); O.game.bannerT = 0; O.game.flash = 0; O.render();
};

/** Every painted pixel must lie inside its `box`, or the game cuts it off. Returns [book, type, what the box should be] for each that is wrong (all of them with `all`). */
async function boxes(all) {
  const { DRESS } = await import('/src/art/monster-dress.js'), { wearDress } = await import('/src/enemy-art.js'), { cacheGet } = await import('/src/toon.js'), out = [];
  const was = structuredClone(Object.fromEntries(Object.entries(DRESS).map(([b, d]) => [b, Object.fromEntries(Object.entries(d).map(([t, q]) => [t, q.box]))])));
  for (const d of Object.values(DRESS)) for (const q of Object.values(d)) q.box = [-60, -60, 60, 60];
  for (const book in DRESS) {
    wearDress(book);
    for (const type in DRESS[book]) {
      const set = cacheGet(`dress|${book}|${type}|n`), list = set.pb ? set.pb.flatMap((p) => [p.sh, p.head, p.shout]) : set.hb || set.frames || [set.body], b = [0, 0, 0, 0];
      for (const c of list) { const w = c.width, d = c.getContext('2d').getImageData(0, 0, w, w).data; for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 6) { const u = x / 3 - 60, v = y / 3 - 60; b[0] = Math.min(b[0], u); b[1] = Math.min(b[1], v); b[2] = Math.max(b[2], u + 1 / 3); b[3] = Math.max(b[3], v + 1 / 3); } }
      const need = b.map((v) => Math.sign(v) * Math.ceil((Math.abs(v) + 0.2) * 2) / 2), have = was[book][type];
      if (all || need.some((v, i) => Math.abs(v) > Math.abs(have[i]))) out.push([book, type, need]);
    }
  }
  return out;
}

async function build() {
  const { chromium } = await import('playwright'), { build: bundle } = await import('esbuild'), { spawn } = await import('node:child_process'), { writeFileSync, mkdirSync } = await import('node:fs'), { fileURLToPath } = await import('node:url');
  const self = fileURLToPath(import.meta.url), root = new URL('../../', import.meta.url).pathname, shots = process.argv.includes('--shots'), PORT = process.env.PORT || '5196';
  const js = (await bundle({ entryPoints: [self], bundle: true, write: false, format: 'iife', minify: true, platform: 'browser', external: ['playwright', 'esbuild', 'node:*', '/src/*'], logLevel: 'error', define: { 'import.meta.url': '""' } })).outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const server = spawn('node', ['scripts/serve.mjs'], { cwd: root, env: { ...process.env, PORT } }); await new Promise((r) => setTimeout(r, 900));
  const browser = await chromium.launch(), pics = {};
  try {
    const q = await browser.newPage(); await q.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: 'x' })); await q.goto(`http://localhost:${PORT}/blank`);
    const wrong = await q.evaluate(boxes, process.argv.includes('--boxes')); await q.close();
    if (wrong.length) { console.log(wrong.map(([b, t, n]) => `${b} ${t} box: [${n.join(', ')}]`).join('\n')); if (process.argv.includes('--boxes')) return; throw new Error('a piece sticks out of its box'); }
    const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    const jobs = BOOKS.flatMap((b) => b.rooms.slice(0, shots ? 3 : 1).map(([wing, room], i) => ({ b, wing, room, i }))); if (shots) mkdirSync(`${root}art-shots/monster-dress`, { recursive: true });
    const one = async ({ b, wing, room, i }) => {
      const p = await ctx.newPage(); p.on('pageerror', (e) => console.log(b.id, e.message)); await p.goto(`http://localhost:${PORT}/?debug=1`); await p.waitForFunction(() => window.__overdue); await p.evaluate(packed, { wing, room }); await p.waitForTimeout(700);
      if (!i) pics[b.id] = (await p.screenshot({ type: 'jpeg', quality: 72 })).toString('base64');
      if (shots) await p.screenshot({ path: `${root}art-shots/monster-dress/${b.id}-wing${wing}.png` }); await p.close();
    };
    await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await one(jobs.shift()); }));
  } finally { await browser.close(); server.kill(); }
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Monsters in their book's clothes</title><meta name="claude:search" content="A picture page of the six common monsters of a library arcade game, dressed for each of its seven books: seaweed and goggles, rag dolls, straw hats, leaves, wind-up keys, pencil lines. Each book shows them big, at true phone size, and in one packed room. Dark ground, character sheet or costume line-up."><style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0 auto;max-width:900px;padding:20px 14px 40px;background:#1c1822;color:#efe8dc;font:16px/1.45 system-ui,sans-serif}h1{font-size:24px;line-height:1.2;margin:0 0 8px}p{margin:0 0 12px;color:#c9bfcf}
section{margin:30px 0 0}h2{font-size:19px;margin:0 0 2px}canvas{display:block;width:100%;max-width:330px;background:#2e2836;border-radius:8px}.set{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(290px,330px))}
.set small{display:block;color:#a99fb2;margin:0 0 4px;font-size:13px}img{display:block;width:100%;height:auto;border-radius:8px;margin-top:10px}</style></head><body>
<h1>Monsters in their book's clothes</h1><p>The six common monsters, dressed for each book. Same body colour, same hit circle, same warnings. The order is always ${TYPES.map((t) => t[1].toLowerCase()).join(', ')}.</p>
${BOOKS.map((b) => `<section><h2>${b.name}</h2><p>${b.say}</p><div class="set"><div><small>Big</small><canvas data-book="${b.id}" data-size="big" style="aspect-ratio:330/236"></canvas></div><div><small>True size on a phone</small><canvas data-book="${b.id}" data-size="true" style="aspect-ratio:330/58"></canvas></div></div><img alt="A packed room in ${b.name}" width="844" height="390" src="data:image/jpeg;base64,${pics[b.id]}"></section>`).join('\n')}
<script>${js}</script></body></html>`;
  const out = `${root}docs/plans/previews/monster-dress.html`; writeFileSync(out, html); console.log(`${out}: ${(html.length / 1024).toFixed(0)} KB`);
}
if (IN_BROWSER) page(); else build().catch((e) => { console.error(e); process.exit(1); });
