// Puts the REAL menu screens on stage for the 2.2 menu style (dev only; the game never imports it). Used by menus-preview.mjs.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';

export const ROOT = resolve(new URL('../..', import.meta.url).pathname);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
export const SIZES = { big: [844, 390], small: [667, 331], mid: [750, 342], ipad: [1180, 820], turned: [390, 844], max: [932, 430], bar: [844, 340] };   // turned = an iPhone held upright: the page turns itself
/** Every menu, by the state it is shown in. */
export const SCREENS = ['cleared', 'book', 'over', 'over14', 'endless', 'endless14', 'perks', 'perkslong', 'perks4', 'perks5', 'perks14', 'cursed', 'combo', 'heal', 'offer', 'doors', 'pause', 'pause14', 'settings', 'backup', 'shop', 'bag', 'codex', 'howto', 'fame', 'title', 'titlenew', 'shelf', 'openbook', 'nudge', 'bagcard', 'toast', 'chip'];

const seed = () => {
  if (sessionStorage.seeded) return; sessionStorage.seeded = 1;
  const set = (k, v) => localStorage.setItem(`overdue.${k}.v1`, JSON.stringify(v));
  set('tips', { seen: ['a2hs', 'a2hs-off', 'bag-unlock', 'whatsnew-2.0.0', 'guided-room', 'perk-stack', 'combo-pair', 'special-unlocked', 'codex'] });
  set('settings', { sfx: false, music: false, motion: false });
  set('progress', { v: 1, fines: 318, lifetime: 2400, unlocked: 7, best: { 1: 7, 2: 7, 4: 7 }, cleared: [1, 2, 4], reno: { spines: 3, armchair: 1, shoes: 2, librarycard: 1 }, books: { notice: true } });
  set('halloffame', [18240, 15110, 12020, 9900, 8210, 7430, 6100, 5220, 4300, 3100].map((score, i) => ({ name: `Reader ${i + 1}`, score, wave: 20 - i, kills: 90, at: 1, kit: i === 2 ? 'cart' : '' })));
  set('codex', { seen: ['dewey', 'trilogy', 'footnotes', 'bookmark', 'static', 'plottwist'], found: ['annotated', 'm_twist'] });
};
// ---- runs in the page
const PLAY = (name) => {
  const O = window.__overdue, tap = (s) => document.querySelector(s).click(), MANY = ['trilogy', 'dewey', 'bookmark', 'static', 'librarycat', 'footnotes', 'plottwist', 'leakypen', 'popup', 'audiobook', 'lastchapter', 'spinebreaker', 'bannedbook', 'annotated'];
  const at = { settings: 'settings', shop: 'shop', howto: 'howto', codex: 'codex', fame: 'leaderboard' }[name];
  if (at) return tap(`#title [data-act=${at}]`);
  if (name === 'title' || name === 'titlenew') return;
  if (name === 'nudge' || name === 'bagcard') return void (document.getElementById(name === 'nudge' ? 'nudge' : 'bagUnlock').hidden = false);
  if (name === 'backup') { tap('#title [data-act=settings]'); tap('#btnBackup'); tap('#btnCopyBackup'); document.querySelector('#backupIn').value = document.querySelector('#backupOut').value; return tap('#btnRestoreBackup'); }
  if (name === 'bag') { O.setProgress({ ...O.progress, straps: 1, kits: { cart: true, badge: true }, bag: ['cart', 'badge'] }); tap('#title [data-act=shop]'); return tap('#shop [data-act=bag]'); }
  if (name === 'shelf' || name === 'openbook') { tap('#title [data-act=story]'); return name === 'openbook' && setTimeout(() => tap('#story .art-hit[data-id=b0]'), 200); }
  if (name === 'book') O.setProgress({ ...O.progress, cleared: [1, 2, 4, 7] });   // the first book's last chapter: the next book, and the Café can be rebuilt
  O.startRun(name.startsWith('endless') ? 'endless' : 'story', name === 'book' ? 10 : name === 'cleared' ? 7 : 2); O.freeze(true);
  const own = /14$/.test(name) ? MANY : ['perkslong', 'perks4', 'perks5'].includes(name) ? ['dewey', 'dewey', 'audiobook', 'audiobook', 'librarycat', 'librarycat'] : ['trilogy', 'trilogy', 'dewey', 'bookmark', 'static', 'librarycat'];
  for (const id of own) O.grant(id);
  const lost = /^over/.test(name);
  Object.assign(O.game, { fines: lost ? 46 : 137, kills: lost ? 88 : 212, bestCombo: lost ? 17 : 41, playTime: lost ? 201 : 512, renews: 1, banishes: 1 });
  const CARDS = { perks: ['trilogy', 'footnotes', 'plottwist'], perkslong: ['dewey', 'audiobook', 'librarycat'], perks4: ['dewey', 'audiobook', 'librarycat', 'bookmark'], perks5: ['dewey', 'audiobook', 'librarycat', 'bookmark', 'lastchapter'], perks14: ['trilogy', 'footnotes', 'plottwist'], cursed: ['bannedbook', 'loudreader', 'lightsout'], combo: ['cyoa', 'footnotes', 'plottwist'], toast: ['trilogy', 'footnotes', 'plottwist'], chip: ['trilogy', 'footnotes', 'plottwist'] }[name];
  if (CARDS) { O.game.wave = 3; O.showUpgrades(); O.showCards(CARDS); if (name === 'toast') setTimeout(() => tap('#cards .banish'), 700); if (name === 'chip') setTimeout(() => tap('#buildStrip .build-item'), 700); return; }
  if (name === 'heal') return O.showHealPick();
  if (name === 'offer') { O.game.cursedOffer = 'bannedbook'; return O.showUpgrades(); }
  if (name === 'doors') { O.game.wave = 3; return O.showDoors(['rare', 'mystery']); }
  if (name.startsWith('pause')) { O.game.wave = 4; O.freeze(false); return; }
  O.freeze(false);
  if (lost || name.startsWith('endless')) { if (name.startsWith('endless')) O.game.score = 18240; else O.startWave(5); O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); O.game.lastHit = 'patron'; }
  else { O.startWave(7); O.god(); O.game.wingCleared = true; if (name === 'cleared') O.game.pageFound = 8; O.killAll(); }
};
const ID = { cleared: 'gameover', book: 'gameover', over: 'gameover', over14: 'gameover', endless: 'gameover', endless14: 'gameover', perks: 'upgrade', perkslong: 'upgrade', perks4: 'upgrade', perks5: 'upgrade', perks14: 'upgrade', cursed: 'upgrade', combo: 'upgrade', heal: 'upgrade', offer: 'upgrade', toast: 'upgrade', chip: 'upgrade', pause14: 'pause', fame: 'leaderboard', titlenew: 'title', shelf: 'story', openbook: 'story', bagcard: 'bagUnlock' };
/** `root`: the checkout to serve (another one gives the "before" pictures). */
export async function open(root = ROOT, init = null) {
  const server = createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, 'http://x').pathname); try { const f = join(root, p === '/' ? 'index.html' : p), body = await readFile(f); r.writeHead(200, { 'Content-Type': `${types[extname(f)] || 'application/octet-stream'}; charset=utf-8` }).end(body); } catch { r.writeHead(404).end(); } }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const browser = await chromium.launch(), errors = [];
  const page = async (size, name) => {
    const [width, height] = SIZES[size], ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
    await ctx.addInitScript(() => { window.__qaNoNotice = true; }); if (name !== 'titlenew') await ctx.addInitScript(seed);
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(`${size} ${name}: ${e.message}`));
    await p.goto(`http://localhost:${server.address().port}/?debug=1`); await p.waitForFunction(() => document.body.classList.contains('ready') && window.__overdue);
    await p.addStyleTag({ content: '#settings .debug-only{display:none!important}.screen,.card-wrap,.door{animation:none!important}' });
    await p.evaluate(PLAY, name);
    if (name.startsWith('pause')) { await p.waitForTimeout(600); await p.keyboard.press('Escape'); }
    const id = ID[name] || name;
    await p.waitForFunction((i) => !document.getElementById(i).hidden, id, { timeout: 15000 });
    await p.waitForTimeout(name === 'toast' || name === 'chip' || name === 'openbook' ? 1500 : 700);
    await p.evaluate((keep) => { for (const i of ['nudge', 'notice2', 'toast', 'bagUnlock']) if (i !== keep) document.getElementById(i).hidden = true; }, { nudge: 'nudge', bagcard: 'bagUnlock', toast: 'toast' }[name]);
    return { p, id, ctx };
  };
  return { page, errors, close: async () => { await browser.close(); server.close(); } };
}
