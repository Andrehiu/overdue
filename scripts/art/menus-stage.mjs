// Puts the REAL menu screens on stage for the 2.2 menu style (dev only; the game never imports it). Used by menus-preview.mjs.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

export const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export const SIZES = { big: [844, 390], small: [667, 331] };
export const SCREENS = ['cleared', 'book', 'over', 'perks', 'perkslong', 'perks4', 'pause', 'settings', 'shop'];

const seed = () => {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  const set = (k, v) => localStorage.setItem(`overdue.${k}.v1`, JSON.stringify(v));
  set('tips', { seen: ['a2hs', 'a2hs-off', 'bag-unlock', 'guided-room', 'perk-stack', 'combo-pair', 'special-unlocked', 'codex'] });
  set('settings', { sfx: false, music: false, motion: false });
  set('progress', { v: 1, fines: 318, lifetime: 2400, unlocked: 7, best: { 1: 7, 2: 7, 4: 7 }, cleared: [1, 2, 4], reno: { spines: 3, armchair: 1, shoes: 2, librarycard: 1 }, books: { notice: true } });
  set('codex', { seen: ['dewey', 'trilogy', 'footnotes', 'bookmark', 'static', 'plottwist'], found: [] });
};
// ---- runs in the page
const PLAY = (name) => {
  const O = window.__overdue, ids = ['trilogy', 'trilogy', 'dewey', 'bookmark', 'static', 'librarycat'];
  if (name === 'settings') return document.querySelector('#title [data-act=settings]').click();
  if (name === 'shop') return document.querySelector('#title [data-act=shop]').click();
  O.startRun('story', name === 'book' ? 10 : name === 'cleared' ? 7 : 2); O.freeze(true);
  for (const id of name.startsWith('perks') && name !== 'perks' ? ['dewey', 'dewey', 'audiobook', 'audiobook', 'librarycat', 'librarycat'] : ids) O.grant(id);
  Object.assign(O.game, { fines: name === 'over' ? 46 : 137, kills: name === 'over' ? 88 : 212, bestCombo: name === 'over' ? 17 : 41, playTime: name === 'over' ? 201 : 512 });
  if (name.startsWith('perks')) { O.game.renews = 1; O.game.banishes = 1; O.game.wave = 3; O.showUpgrades(); O.showCards(name === 'perks' ? ['trilogy', 'footnotes', 'plottwist'] : ['dewey', 'audiobook', 'librarycat', 'bookmark'].slice(0, name === 'perks4' ? 4 : 3)); return; }
  if (name === 'pause') { O.game.wave = 4; O.freeze(false); return; }
  O.freeze(false);
  if (name === 'over') { O.startWave(5); O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); O.game.lastHit = 'touch:patron'; }
  else { O.startWave(7); O.god(); O.game.wingCleared = true; if (name === 'cleared') O.game.pageFound = 8; O.killAll(); }
};
export async function open() {
  const server = createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); try { const f = join(ROOT, p === '/' ? 'index.html' : p), body = await readFile(f); r.writeHead(200, { 'Content-Type': `${types[extname(f)] || 'application/octet-stream'}; charset=utf-8` }).end(body); } catch { r.writeHead(404).end(); } }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const browser = await chromium.launch(), errors = [];
  const page = async (size, name) => {
    const [width, height] = SIZES[size], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(seed); const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${size} ${name}: ${e.message}`));
    await p.goto(`http://localhost:${server.address().port}/?debug=1`); await p.waitForFunction(() => document.body.classList.contains('ready') && window.__overdue);
    await p.addStyleTag({ content: '#settings .debug-only{display:none!important}.screen{animation:none!important}' });
    await p.evaluate(PLAY, name);
    if (name === 'pause') { await p.waitForTimeout(600); await p.keyboard.press('Escape'); }
    const id = { cleared: 'gameover', book: 'gameover', over: 'gameover', perks: 'upgrade', perkslong: 'upgrade', perks4: 'upgrade' }[name] || name;
    await p.waitForFunction((i) => !document.getElementById(i).hidden, id, { timeout: 15000 });
    await p.evaluate(() => { for (const i of ['nudge', 'notice2', 'toast', 'bagUnlock']) document.getElementById(i).hidden = true; });
    await p.waitForTimeout(700);
    return { p, id, ctx };
  };
  return { page, errors, close: async () => { await browser.close(); server.close(); } };
}
