// Before/after sheet of the 14 bosses in their book's colour: each on his own floor in the game, in the lamp light and in the dark, at iPhone size.
//   node scripts/art/boss-colours.mjs [before ref, default 1fcd460]   -> qa-report/boss-colours.png (drawn at 2 px per CSS px)
import { chromium } from 'playwright';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..'), REF = process.argv[2] || '1fcd460', OLD = join(mkdtempSync(join(tmpdir(), 'overdue-')), 'before');
/** [wing of the rogue author, wing of the book's boss] */
const BOOKS = [['The Night Shift', 2, 10], ['The Sunken Stacks', 13, 18], ['The Horror', 20, 23], ['The Western', 24, 28], ['The Overgrown Conservatory', 29, 33], ['The Clockwork Archive', 35, 38], ['The Unwritten', 39, 43]];
const CW = 190, CH = 200;   // one picture, CSS px
execFileSync('git', ['worktree', 'add', '-q', '--detach', OLD, REF], { cwd: ROOT });
const servers = [], browser = await chromium.launch();
try {
  const shots = {};
  await Promise.all([['before', OLD, 5601], ['after', ROOT, 5602]].map(async ([when, cwd, port]) => {
    servers.push(spawn('node', ['scripts/serve.mjs'], { cwd, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' })); await new Promise((r) => setTimeout(r, 1200));
    const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true, deviceScaleFactor: 2 }); page.on('pageerror', (e) => console.log(when, e.message));
    await page.goto(`http://localhost:${port}/?debug=1`); await page.waitForFunction(() => window.__overdue); await page.evaluate(() => { const o = window.__overdue; o.freeze(true); o.drive(true); o.unlockAll(); });
    await page.addStyleTag({ content: '#stage>*:not(#game){visibility:hidden!important}' });
    for (const [, a, b] of BOOKS) for (const wing of [a, b]) {
      const ok = await page.evaluate((wing) => {
        const o = window.__overdue; let room = 0; o.startRun('story', wing, { noGuide: true });
        for (let n = 3; n <= 12 && !room; n++) { o.startWave(n); if (o.game.diff?.kind === 'boss') room = n; }
        o.god(); for (let i = 0; i < 2500 && !o.game.boss; i++) { o.player.inv = 1; o.stepN(1); }
        // on until he shows himself and rests: The Night Editor awake, Old Inkmaw up, The Ghostwriter after his entrance
        const B = o.game.boss, rests = () => (B.ed ? B.fig.pose === 'awake' : B.ink ? B.fig.state === 'up' : B.gw ? !B.rev && B.fig.state === 'idle' : true);
        for (let i = 0; i < 4000 && !(i > 200 && o.game.bannerT <= 0 && rests()); i++) { o.player.inv = 1; o.player.hp = 99; B.hp = B.maxHp; if (B.ed) o.game.noise.n = 1; o.hazards.length = 0; o.stepN(1); o.render(); }
        return !!o.game.boss && room;
      }, wing);
      if (!ok) { console.log(when, 'no boss in wing', wing); continue; }
      for (const light of ['lit', 'dark']) {
        const at = await page.evaluate((light) => {
          const o = window.__overdue, B = o.game.boss, W = o.W, H = o.H; for (let i = o.enemies.length - 1; i >= 0; i--) if (o.enemies[i] !== B) o.enemies.splice(i, 1);
          for (const k of ['hazards', 'particles', 'books', 'texts']) if (Array.isArray(o[k])) o[k].length = 0;
          if (B.au) { B.au.move = 'idle'; B.au.k = 0; B.au.stun = 0; B.au.under = false; B.au.marks.length = 0; }
          if (B.au || B.bossKind === 'mort' || B.bossKind === 'pen') { B.x = W * (light === 'lit' ? 0.5 : 0.33); B.y = H * (light === 'lit' ? 0.42 : 0.5); }   // the others stay where their rules put them
          B.flash = 0; B.trans = 0; o.game.time += 1; o.game.shake = 0; o.player.inv = 0; o.player.x = light === 'lit' ? B.x - 70 : (B.x > W / 2 ? 60 : W - 60); o.player.y = light === 'lit' ? Math.min(H - 40, B.y + 105) : H - 50; o.render();
          const c = document.querySelector('#game').getBoundingClientRect(), z = c.width / W; return { x: c.left + B.x * z, y: c.top + B.y * z };
        }, light);
        const x = Math.max(0, Math.min(844 - CW, at.x - CW / 2)), y = Math.max(0, Math.min(390 - CH, at.y - CH * 0.5));
        shots[`${when}|${wing}|${light}`] = (await page.screenshot({ clip: { x, y, width: CW, height: CH } })).toString('base64');
      }
    }
    await page.close();
  }));
  const pic = (k) => (shots[k] ? `<img src="data:image/png;base64,${shots[k]}">` : '<i></i>'), four = (w) => `<td>${pic(`before|${w}|lit`)}${pic(`after|${w}|lit`)}</td><td>${pic(`before|${w}|dark`)}${pic(`after|${w}|dark`)}</td>`;
  const sheet = await browser.newPage({ viewport: { width: 1640, height: 900 }, deviceScaleFactor: 2 });
  await sheet.setContent(`<style>body{margin:16px;background:#17141c;color:#f3ead8;font:600 15px system-ui}img,i{width:${CW}px;height:${CH}px;display:inline-block;margin-right:3px}td{padding:3px 8px 3px 0;white-space:nowrap}th{font-size:14px;color:#b9ae9c;text-align:left}h3{margin:10px 0 0}</style>
    <table><tr><th>Rogue author, lit: before / after<th>dark: before / after<th>Boss, lit: before / after<th>dark: before / after</tr>${BOOKS.map(([n, a, b]) => `<tr><td colspan=4><h3>${n}</h3></tr><tr>${four(a)}${four(b)}</tr>`).join('')}</table>`);
  mkdirSync(join(ROOT, 'qa-report'), { recursive: true }); await sheet.locator('table').screenshot({ path: join(ROOT, 'qa-report/boss-colours.png') }); console.log('qa-report/boss-colours.png', Object.keys(shots).length, 'pictures');
} finally {
  await browser.close(); for (const s of servers) s.kill(); execFileSync('git', ['worktree', 'remove', '--force', OLD], { cwd: ROOT }); rmSync(dirname(OLD), { recursive: true, force: true });
}
