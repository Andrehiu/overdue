// Sheets of the 15 bosses in their book's colour, each on his own floor in the game, by the lantern and away from it, at iPhone size.
//   node scripts/art/boss-colours.mjs           -> qa-report/boss-colours.png  the 15, and the two who change colour in a later phase; what changed after 121e2d0 is marked
//                                                  qa-report/boss-props.png    the 27 rogue authors with their props
//                                                  qa-report/inkmaw-tide.png   Old Inkmaw at every level of the water
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), PORT = '5602', CW = 190, CH = 200;   // one picture, CSS px
/** [name, wing, late phase or 0, what changed after 121e2d0] */
const CAST = [
  ['The Night Shift: author', 2], ['The Night Editor', 10], ['The Night Editor, last phase', 10, 3, 'brighter rust'],
  ['The Sunken Stacks: author', 13], ['The Harbourmaster', 15, 0, 'blue health bar'], ['Old Inkmaw', 18, 0, 'kelp green, pale outline'],
  ['The Horror: author', 20, 0, 'lighter purple'], ['Mort Script', 23], ['The Western: author', 24], ['The Fastest Pen', 28],
  ['The Overgrown Conservatory: author', 29], ['The Perennial', 33], ['The Perennial, third life', 33, 3, 'redder violet'],
  ['The Clockwork Archive: author', 35, 0, 'more brass'], ['The Grandfather', 38], ['The Unwritten: author', 39], ['The Ghostwriter', 43],
];
const PROPS = [1, 2, 4, 7, 11, 13, 17, 19, 20, 21, 22, 24, 25, 26, 27, 29, 30, 31, 32, 34, 35, 36, 37, 39, 40, 41, 42];
const server = spawn('node', ['scripts/serve.mjs'], { cwd: ROOT, env: { ...process.env, PORT }, stdio: 'ignore' }), browser = await chromium.launch();
try {
  await new Promise((r) => setTimeout(r, 1200));
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, deviceScaleFactor: 2 }); page.on('pageerror', (e) => console.log(e.message));
  await page.goto(`http://localhost:${PORT}/?debug=1`); await page.waitForFunction(() => window.__overdue); await page.evaluate(() => { const o = window.__overdue; o.freeze(true); o.drive(true); o.unlockAll(); });
  await page.addStyleTag({ content: '#stage>*:not(#game){visibility:hidden!important}' });
  /** Into the boss's room, on until he shows himself and rests. */
  const enter = (wing, late = 0) => page.evaluate(([wing, late]) => {
    const o = window.__overdue; o.startRun('story', wing, { noGuide: true });
    for (let n = 3; n <= 12; n++) { o.startWave(n); if (o.game.diff?.kind === 'boss') break; }
    o.god(); for (let i = 0; i < 2500 && !o.game.boss; i++) { o.player.inv = 1; o.stepN(1); }
    const B = o.game.boss, rests = () => (B.ed ? B.fig.pose === 'awake' && (!late || B.ed.phase === late) : B.ink ? B.fig.state === 'up' : B.gw ? !B.rev && B.fig.state === 'idle' : true);
    for (let i = 0; i < 6000 && !(i > 200 && o.game.bannerT <= 0 && rests()); i++) { o.player.inv = 1; o.player.hp = 99; B.hp = B.maxHp * (late && B.ed ? 0.2 : 1); if (B.ed) o.game.noise.n = 1; o.hazards.length = 0; o.stepN(1); o.render(); }
    return B.name;
  }, [wing, late]);
  const take = async (light, late = 0, tide = null) => {
    const at = await page.evaluate(([light, late, tide]) => {
      const o = window.__overdue, B = o.game.boss, W = o.W, H = o.H, lit = light === 'lit'; for (let i = o.enemies.length - 1; i >= 0; i--) if (o.enemies[i] !== B) o.enemies.splice(i, 1);
      for (const k of ['hazards', 'particles', 'books', 'texts']) if (Array.isArray(o[k])) o[k].length = 0;
      if (B.au) { B.au.move = 'idle'; B.au.k = 0; B.au.stun = 0; B.au.under = false; B.au.marks.length = 0; }
      if (B.au || B.bossKind === 'mort' || B.bossKind === 'pen') { B.x = W * (lit ? 0.5 : 0.33); B.y = H * (lit ? 0.42 : 0.5); }   // the others stay where their rules put them
      if (B.bossKind === 'perennial' && late) { for (const f of Object.values(B)) if (f && typeof f === 'object' && 'life' in f) f.life = late; }
      if (tide !== null) { const t = o.noiseTide(); t.level = tide; t.dir = 0; t.k = 0; }
      B.flash = 0; B.trans = 0; o.game.time += 1; o.game.shake = 0; o.player.inv = 0; o.player.x = lit ? B.x - 70 : (B.x > W / 2 ? 60 : W - 60); o.player.y = lit ? Math.min(H - 40, B.y + 105) : H - 50; o.render(); o.render();
      const c = document.querySelector('#game').getBoundingClientRect(), z = c.width / W; return { x: c.left + B.x * z, y: c.top + B.y * z };
    }, [light, late, tide]);
    if (tide !== null) return (await page.screenshot({ clip: { x: Math.max(0, Math.min(444, at.x - 200)), y: 0, width: 400, height: 300 } })).toString('base64');
    const x = Math.max(0, Math.min(844 - CW, at.x - CW / 2)), y = Math.max(0, Math.min(390 - CH, at.y - CH * 0.5));
    return (await page.screenshot({ clip: { x, y, width: CW, height: CH } })).toString('base64');
  };
  const bar = async () => (await page.screenshot({ clip: { x: 222, y: 340, width: 400, height: 30 } })).toString('base64');
  const cells = [], props = [], tides = [];
  for (const [name, wing, late = 0, note = ''] of CAST) { await enter(wing, late); cells.push({ name, note, pics: [await take('lit', late), await take('dark', late)], bar: await bar() }); if (wing === 18) for (const l of [0, 1, 2, 3]) tides.push({ name: ['Low water', 'Ripple', 'Knee-high', 'Flood'][l], note: '', pics: [await take('lit', 0, l)] }); }
  for (const wing of PROPS) { const name = await enter(wing); props.push({ name: `${wing}. ${name}`, note: '', pics: [await take('lit'), await take('dark')] }); }
  await page.close(); mkdirSync(join(ROOT, 'qa-report'), { recursive: true });
  for (const [file, list, cols] of [['boss-colours', cells, 4], ['boss-props', props, 5], ['inkmaw-tide', tides, 2]]) {
    const sheet = await browser.newPage({ viewport: { width: cols * (CW * 2 + 20) + 20, height: 900 }, deviceScaleFactor: 2 });
    await sheet.setContent(`<style>body{margin:0;background:#17141c;color:#f3ead8;font:600 14px system-ui}main{display:grid;grid-template-columns:repeat(${cols},${CW * 2 + 4}px);gap:14px 16px;padding:14px;width:max-content}img{width:${CW}px;height:${CH}px;margin-right:2px;display:inline-block}img.bar{width:${CW * 2 + 2}px;height:auto}.wide img{width:${CW * 2 + 2}px;height:auto}p{margin:0 0 4px;white-space:nowrap}b{background:#ffd54a;color:#17141c;border-radius:4px;padding:1px 6px;margin-left:6px;font-size:12px}</style>
      <main class="${file === 'inkmaw-tide' ? 'wide' : ''}">${list.map((c) => `<div><p>${c.name}${c.note ? `<b>NEW: ${c.note}</b>` : ''}</p><div style="white-space:nowrap;font-size:0">${c.pics.map((p) => `<img src="data:image/png;base64,${p}">`).join('')}${c.bar ? `<br><img class=bar src="data:image/png;base64,${c.bar}">` : ''}</div></div>`).join('')}</main>`);
    await sheet.locator('main').screenshot({ path: join(ROOT, `qa-report/${file}.png`) }); await sheet.close(); console.log(`qa-report/${file}.png`, list.length);
  }
} finally { await browser.close(); server.kill(); }
