// Every screen at one size, with the phone's status strip at the top (2.0.1: the owner's phone is 951 x 669, a size nothing else tests).
// Each stop is pictured (when `dir` is given) and checked: no visible words or rows reach outside their card or the screen.
import { join } from 'node:path';
import { BOOKS } from '../../src/books.js';
import { WINGS, roomsIn, chapterFor } from '../../src/story.js';

/** In the page: what sticks out. Looks at the top-most menu, dialog or screen that is up. */
export const outside = () => {
  const shown = (e) => e && !e.hidden && e.offsetWidth > 0 && e.offsetHeight > 0;
  const host = ['#whoScreen', '.nudge:not([hidden])', '.screen:not([hidden])'].map((q) => document.querySelector(q)).find(shown);
  if (!host) return [];
  const bad = [], name = (e) => (e.id ? `#${e.id}` : `.${[...e.classList].join('.') || e.tagName.toLowerCase()}`);
  const card = (e) => { const s = getComputedStyle(e); return parseFloat(s.borderTopWidth) > 0 || (s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') || s.backgroundImage.startsWith('linear'); };
  const scrolls = (e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1;
  const vw = innerWidth, vh = innerHeight;
  const check = (el, r, what) => {
    if (!r.width || !r.height) return;
    let inScroller = false;
    for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
      if (scrolls(a)) inScroller = true;
      if (a === host || !card(a)) continue;
      const q = a.getBoundingClientRect(), tall = inScroller;   // inside a list that scrolls, only the sides count
      if (r.left < q.left - 2 || r.right > q.right + 2 || (!tall && (r.top < q.top - 2 || r.bottom > q.bottom + 2))) { bad.push(`${what} outside ${name(a)}`); return; }
    }
    if (!inScroller && (r.left < -1 || r.right > vw + 1 || r.top < -1 || r.bottom > vh + 1)) bad.push(`${what} off the screen`);
  };
  for (const el of host.querySelectorAll('*')) {
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || !el.getClientRects().length || el.closest('.sr, [hidden], canvas')) continue;
    const words = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    for (const n of words) { const range = document.createRange(); range.selectNodeContents(n); for (const r of range.getClientRects()) check(el, r, `"${n.textContent.trim().slice(0, 24)}"`); }
    if (el.matches('button, i, input, img, canvas, .rooms')) check(el, el.getBoundingClientRect(), name(el));
    if (words.length && s.overflowX !== 'visible' && el.scrollWidth > el.clientWidth + 2) bad.push(`"${el.textContent.trim().slice(0, 24)}" cut`);
  }
  return [...new Set(bad)];
};

const SAVE = () => {
  const O = __overdue; O.unlockAll();
  O.setProgress({ ...O.progress, fines: 123456, lifetime: 200000, cleared: [1, 2, 3, 4, 5, 11], best: { 12: 7 }, books: { ...O.progress.books, librarians: ['cat', 'deputy'], notice: true } });
  localStorage.setItem('overdue.best.v1', '{"score":184250,"wave":23}');
  localStorage.setItem('overdue.codex.v1', '{"seen":["damage","bookmark","popup","plottwist","trilogy"],"found":["plottwist"]}');
  localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock","firstrun","duel-help"]}');
};

/** `size` = [w, h]; `top` = the status strip in px. Held upright, the strip is the logical left (game.css). */
const longest = (list) => list.map((x) => x.name).sort((a, b) => b.length - a.length)[0];
const LONGEST = [longest(BOOKS), longest(WINGS)];

export async function phoneTour(browser, devices, url, size, { top = 28, dir = null, record, area }) {
  const [width, height] = size, upright = height > width;
  const ctx = await browser.newContext({ ...devices['iPad Pro 11 landscape'], viewport: { width, height }, screen: { width, height }, deviceScaleFactor: 2, notice2: true });
  await ctx.addInitScript(({ top, upright }) => {
    if (!window.name.includes('notice')) window.__qaNoNotice = true;
    addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = `html { --sa-${upright ? 'l' : 't'}: ${top}px !important; }`; document.head.appendChild(s); });
  }, { top, upright });
  const page = await ctx.newPage(), errs = [], stops = [], found = [];
  page.on('pageerror', (e) => errs.push(e.message));
  const ev = (f, a) => page.evaluate(f, a);
  const boot = async () => { await page.goto(url); await page.waitForFunction(() => window.__overdue); };
  const frames = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const stop = async (name) => {
    await frames();
    if (dir) await page.screenshot({ path: join(dir, `${name}.png`), animations: 'disabled' });
    stops.push(name);
    const bad = await ev(outside);
    if (bad.length) found.push(`${name}: ${bad.slice(0, 4).join(', ')}`);
  };
  const tap = (sel) => ev((sel) => document.querySelector(sel).click(), sel);
  const play = (wing, room) => ev(([w, r]) => { const O = __overdue; O.drive(true); O.startRun('story', w); O.god(); O.startWave(r); for (const id of ['bookmark', 'popup', 'plottwist', 'footnotes', 'trilogy', 'leakypen', 'librarycat', 'spinebreaker']) O.grant(id); O.stepN(200); }, [wing, room]);
  const end = () => ev(() => { const O = __overdue; O.drive(true); for (let i = 0; i < 3000 && O.game.state !== 'gameover'; i++) { if (O.game.state === 'playing' || O.game.state === 'waveclear') O.killAll(); O.stepN(2); } return O.game.state; });
  try {
    await boot(); await stop('title-new');
    await ev(SAVE); await boot(); await stop('title');
    await tap('#title [data-act=story]'); await page.waitForSelector('#story .art-hit[data-id=b0]'); await stop('shelf');
    await tap('#story .art-hit[data-id=b1]'); await page.waitForSelector('#story .art-hit[data-id=start]'); await page.waitForFunction(() => !document.getElementById('shelfExtra').hidden); await stop('book');
    const coin = await ev(() => {   // the fines are drawn on the shelf canvas, at the top right: the buttons must end before the coin
      const g = document.createElement('canvas').getContext('2d'); g.font = `800 20px ${getComputedStyle(document.body).fontFamily}`;
      const turned = document.documentElement.classList.contains('rot'), r = document.querySelector('#shelfExtra').getBoundingClientRect(), safe = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sa-r')) || 0;
      return { buttons: Math.round(turned ? r.bottom : r.right), coin: Math.round((turned ? innerHeight : innerWidth) - safe - 8 - g.measureText(String(__overdue.progress.fines)).width - 29) };
    });
    record(area, 'open book: six-digit fines and their coin are clear of Renovations', coin.buttons <= coin.coin, JSON.stringify(coin));
    await tap('#story .art-hit[data-id=start]'); await page.waitForSelector('#whoScreen .art-hit'); await stop('who');
    await ev(() => { const O = __overdue; O.startRun('story', 11); O.startWave(3); }); await boot(); await stop('title-waiting');
    await tap('#title [data-act=story]'); await tap('#story .art-hit[data-id=b1]'); await tap('#story .art-hit[data-id=start]'); await stop('waiting-dialog');
    for (const [name, act] of [['renovations', 'shop'], ['codex', 'codex'], ['hall', 'leaderboard'], ['howto', 'howto'], ['settings', 'settings']]) { await boot(); await tap(`#title [data-act=${act}]`); await stop(name); }
    await tap('#btnBackup'); await stop('backup');
    await boot(); await tap('#title [data-act=shop]'); await tap('#shop .bag-btn'); await stop('bag');
    await boot(); await play(11, 3); await ev(() => { const O = __overdue; O.game.combo = 14; O.game.comboT = 2; O.drive(false); O.render(); }); await stop('room');
    if (Math.min(width, height) >= 600 && Math.max(width, height) <= 1000) {   // the owner's phone: its clock and wifi sit in the top right corner
      const at = await ev(() => { const r = document.getElementById('btnPause').getBoundingClientRect(); return { pause: Math.round(document.documentElement.classList.contains('rot') ? innerWidth - r.right : r.top), streak: Math.round(__overdue.hudRightTop()) }; });
      record(area, 'streak and pause stay 90 px clear of the top right corner, pause below the streak', at.streak >= 89 && at.pause >= at.streak + 24, JSON.stringify(at));
    }
    await tap('#btnPause'); await stop('pause');
    await boot(); await play(11, 9); await ev(() => { __overdue.stepN(400); __overdue.drive(false); }); await stop('boss');
    // each book's HUD piece fades over a boss like the noise bar: the water bar, and the signs of the vines, gears and ink books
    const faded = {};
    for (const [mechanic, key] of [['noise-tide', 'water'], ['vines', 'sign'], ['gears', 'sign'], ['ink', 'sign']]) {
      const wing = WINGS.findIndex((w, i) => (w.mechanic ?? chapterFor(i + 1).mechanic) === mechanic && (w.boss ?? chapterFor(i + 1).boss)) + 1;
      await boot(); await ev(([w, r]) => { const O = __overdue; O.drive(true); O.startRun('story', w, { dropOk: true, picked: true, noGuide: true }); O.god(); O.startWave(r); for (let i = 0; i < 1500 && !O.game.boss; i++) { O.player.inv = 9; O.stepN(1); } O.stepN(300); O.game.bannerT = 0; O.drive(false); }, [wing, roomsIn(wing)]);
      const draw = (on) => ev(async ([key, on]) => { const O = __overdue, at = O.hudSeen()[key], b = O.game.boss; if (at && b) { b.x = at.x; b.y = on ? at.y : at.y + 450; } O.render(); return O.hudSeen()[key]?.a; }, [key, on]);
      await frames(); faded[mechanic] = [await draw(true), await draw(false)];
    }
    record(area, 'a boss under the water bar or a book\'s sign: it fades as the noise bar does, and comes back', Object.values(faded).every(([on, off]) => on < 0.5 && off === 1), JSON.stringify(faded));
    await boot(); await play(11, 3); await ev(() => { const O = __overdue; O.showUpgrades(); O.showCards(['bookmark', 'plottwist', 'spinebreaker', 'trilogy']); document.getElementById('cards').classList.remove('dealing'); }); await page.waitForTimeout(900); await stop('perks');
    await boot(); await play(11, 3); await ev(() => __overdue.showDoors(['rare', 'mystery'])); await page.waitForTimeout(900); await stop('doors');
    await boot(); await play(11, 3); await ev(() => { __overdue.player.hp = 1; __overdue.player.revives = 0; __overdue.die(); }); await end(); await page.waitForTimeout(900); await stop('end-lost');
    await boot(); await play(11, 9); await end(); await page.waitForTimeout(900); await stop('end-won');
    // the longest book name with the longest chapter name, in the same end screen
    await ev(([book, chapter]) => { const w = document.querySelector('#goStats .s-where'); w.querySelector('dt').textContent = book; w.querySelector('dd').textContent = `Chapter 5 · ${chapter}`; }, LONGEST); await stop('end-longest');
    await boot(); await ev(() => { const O = __overdue; O.drive(true); O.startRun('endless'); O.startWave(12); for (const id of ['bookmark', 'popup', 'plottwist', 'footnotes', 'trilogy', 'leakypen', 'librarycat', 'spinebreaker']) O.grant(id); O.game.score = 1284250; O.stepN(60); O.die(); }); await end(); await page.waitForTimeout(900); await stop('end-endless');
    const caps = [];
    await ev((all) => { const O = __overdue; O.setProgress({ ...O.progress, cleared: all }); localStorage.setItem('overdue.progress.v1', JSON.stringify(O.progress)); }, WINGS.map((_, i) => i + 1));
    for (const b of BOOKS) {
      await ev((w) => { const O = __overdue; O.drive(true); O.startRun('story', w[0], { dropOk: true, picked: true, noGuide: true }); O.startWave(w[1]); }, [b.main[3], roomsIn(b.main[3])]); await boot();
      caps.push(await ev(() => { const c = document.querySelector('#btnContinue .cap'), s = getComputedStyle(c), box = c.parentElement;   // offset sizes: the game is turned when the phone is upright
        return { text: c.textContent, size: parseFloat(s.fontSize), ok: c.offsetHeight < parseFloat(s.fontSize) * 1.8 && c.scrollWidth <= c.clientWidth + 1 && c.offsetWidth <= box.clientWidth }; }));
    }
    const bad = caps.filter((c) => !c.ok || c.size < 11 || !/room \d/.test(c.text));
    record(area, `Continue's caption is one line, 11 px or more, for all ${caps.length} books`, !bad.length, bad.length ? JSON.stringify(bad) : caps.map((c) => c.text).sort((x, y) => y.length - x.length)[0]);
    for (const id of ['bagUnlock', 'nudge']) { await boot(); await ev((id) => { document.getElementById(id).hidden = false; }, id); await stop(id); }
    await boot(); await ev(() => __overdue.ending()); await page.waitForTimeout(2500); await stop('ending');
    await ev(() => { window.name = 'notice'; const p = JSON.parse(localStorage.getItem('overdue.progress.v1')); p.books.notice = false; localStorage.setItem('overdue.progress.v1', JSON.stringify(p)); localStorage.removeItem('overdue.run.v1'); });
    await boot(); await page.waitForSelector('#notice2:not([hidden]) .art-hit'); await stop('notice');
    record(area, `${stops.length} screens: no words or rows reach outside their card or the screen`, !found.length, found.join(' | ') || 'none');
    record(area, 'no page errors', !errs.length, errs.slice(0, 3).join('; '));
  } catch (e) { record(area, `phone tour (after ${stops.at(-1) || 'nothing'})`, false, e.message.split('\n')[0]); }
  await ctx.close();
}
