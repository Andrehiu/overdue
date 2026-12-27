// The story's own screens with real taps (2.1.0): the opening, the library card in the back of a finished book, the open book's card and the letter in
// the Codex. `npm run qa -- --only=story`. No fixed waits: every step waits for what it needs.
import { join } from 'node:path';

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const READY = (page) => { const s = document.querySelector('#storyScreen'); return !!s && s.classList.contains('st-armed') && s.classList.contains('st-still') && (page === null || s.dataset.page === String(page)); };
/** Every text the next frame draws on the story canvas: smaller than 11 px, or off it. Skip must be a full tap target on the screen. */
const LAYOUT = () => new Promise((done) => {
  const P = CanvasRenderingContext2D.prototype, real = P.fillText, canvas = document.querySelector('#storyScreen canvas'), bad = [], seen = [], dpr = canvas.width / canvas.offsetWidth;
  P.fillText = function (s, x, y, ...a) {
    if (this.canvas === canvas) {
      const m = this.getTransform(), k = Math.hypot(m.a, m.b) / dpr, px = parseFloat(/([\d.]+)px/.exec(this.font)[1]) * k, w = this.measureText(s).width, l = this.textAlign === 'center' ? x - w / 2 : this.textAlign === 'right' ? x - w : x; seen.push(s);
      if (px < 10.95) bad.push(`"${s}" ${px.toFixed(1)} px`);
      for (const q of [l, l + w]) { const X = (m.a * q + m.c * y + m.e) / dpr, Y = (m.b * q + m.d * y + m.f) / dpr; if (X < 0 || Y < 10 || X > canvas.offsetWidth || Y > canvas.offsetHeight) bad.push(`"${s}" off the screen`); }
    }
    return real.call(this, s, x, y, ...a);
  };
  requestAnimationFrame(() => requestAnimationFrame(() => {
    P.fillText = real; const skip = document.querySelector('.st-skip');
    if (skip) { const r = skip.getBoundingClientRect(); if (skip.offsetWidth < 44 || skip.offsetHeight < 44 || r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad.push('Skip too small or off the screen'); }
    done({ bad: [...new Set(bad)], text: [...new Set(seen)].join(' ') });
  }));
});

export async function storyCheck(browser, dev, url, out, tag, ok) {
  const run = async (name, { cleared = [], seen = [], librarians = [], codex = [] }, fn) => {
    const ctx = await browser.newContext({ ...dev, pages: true }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    try {
      await page.goto(url);
      await page.evaluate(({ cleared, seen, librarians, codex }) => {
        localStorage.clear(); localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['a2hs-off', 'bag-unlock', ...seen] })); localStorage.setItem('overdue.codex.v1', JSON.stringify({ seen: codex, found: [] }));
        if (cleared.length) localStorage.setItem('overdue.progress.v1', JSON.stringify({ v: 1, fines: 5, lifetime: 5, cleared, books: { v: 1, opened: 1, librarians, notice: true } }));
      }, { cleared, seen, librarians, codex });
      await page.goto(url); await page.waitForFunction(() => window.__overdue); await fn(page); ok(`${name}: no page errors`, !errs.length, errs.join(' | '));
    } catch (e) { ok(`${name}: runs to the end`, false, e.message.split('\n')[0] + (e.stack.match(/story\.mjs:\d+/g) || []).join(' ')); } finally { await ctx.close(); }
  };
  const ready = (page, n = null) => page.waitForFunction(READY, n), up = (page) => page.evaluate(() => !!document.querySelector('#storyScreen'));
  const state = (page) => page.evaluate(() => ({ state: __overdue.game.state, guide: !!__overdue.game.guide, seen: __overdue.tipsSeen(), page: document.querySelector('#storyScreen')?.dataset.page ?? null }));
  const book = async (page, i) => { await page.tap('#title [data-act=story]'); await page.tap(`#story .art-hit[data-id="b${i}"]`); await page.waitForSelector('#shelfExtra:not([hidden])'); };
  const picture = (page, name) => page.screenshot({ path: join(out, `story-${name}-${tag}.png`) });

  await run('new player', {}, async (page) => {
    await book(page, 0); await page.tap('#story .art-hit[data-id="start"]');
    const words = [];
    for (const n of [0, 1, 2]) {
      await ready(page, n); const l = await page.evaluate(LAYOUT); words.push(l.text); ok(`opening ${n + 1}: letters 11 px or more, all on the screen, Skip 44 px`, !l.bad.length, l.bad.join(' | '));
      await picture(page, `opening${n + 1}`);
      if (n === 0) ok('it stands before anything has started', (await state(page)).state === 'title');
      await page.tap('.st-go');
      if (n === 0) { await page.evaluate(() => document.querySelector('.st-go').click()); ok('a double tap turns one page, not two', (await state(page)).page === '1'); }
    }
    ok('its words are the script', /seven books wake up/.test(words[0]) && /ever borrowed them\..*noticed/.test(words[1]) && /night shift\. Put them back/.test(words[2]), words.join(' / '));
    await page.waitForFunction(() => __overdue.game.state === 'playing'); const s = await state(page);
    ok('three taps, then the guided room; remembered', s.guide && !s.page && s.seen.includes('story-opening'), JSON.stringify({ guide: s.guide, page: s.page }));
    await page.evaluate(() => __overdue.startRun('story', 1, { noGuide: false, picked: true, dropOk: true })); ok('not a second time', !(await up(page)));
  });
  await run('returning player', { cleared: [1, 2], seen: ['firstrun', 'guided-room'], codex: ['worm'] }, async (page) => {
    await page.evaluate(() => __overdue.startRun('endless', 1, { noGuide: false })); ok('not in Endless', !(await up(page)));
    await page.evaluate(() => { __overdue.startRun('story', 4, { noPages: true }); __overdue.startWave(2); }); ok('not in a debug run', !(await up(page)));
    await page.reload(); await page.waitForFunction(() => window.__overdue); await page.tap('#btnContinue'); await page.waitForFunction(() => __overdue.game.state === 'paused'); ok('not over a waiting shift', !(await up(page)));
    await page.evaluate(() => { localStorage.removeItem('overdue.run.v1'); __overdue.startRun('story', 4, { noGuide: false, picked: true, dropOk: true }); }); await ready(page, 0);
    await page.evaluate(() => { window.__pad = Array(16).fill(false); navigator.getGamepads = () => [{ axes: [0, 0, 0, 0], buttons: window.__pad.map((pressed) => ({ pressed })) }]; });
    const press = async (b) => { for (const on of [true, false]) await page.evaluate(([b, on]) => { window.__pad[b] = on; return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); }, [b, on]); };
    await press(0); ok('gamepad A turns the page', (await state(page)).page === '1'); await ready(page, 1); await press(1);
    const s = await state(page); ok('gamepad B skips the rest; the book\'s own pages come after it', !s.page && s.seen.includes('story-opening') && await page.evaluate(() => !document.querySelector('#bookpage').hidden), JSON.stringify(s.page));
  });
  await run('a book finished', { cleared: [1, 2, 4, 7, 11], seen: ['story-opening', 'guided-room', 'firstrun', 'pages-nightshift'], librarians: ['cat'], codex: ['worm'] }, async (page) => {
    const win = () => page.evaluate(() => { const O = __overdue; O.startRun('story', 10, { noPages: false, dropOk: true }); O.startWave(10); O.god(); O.stats.maxHp = 999; const t = setInterval(() => { if (O.game.state === 'waveclear' || O.game.state === 'gameover') return clearInterval(t); if (O.game.state === 'playing') { O.player.hp = 999; O.killAll(); } }, 100); });
    await win(); await page.waitForSelector('#newLib.nl-armed', { timeout: 60000 }); ok('New librarian! comes first', !(await up(page)));
    await page.evaluate(() => {   // a thumb still fighting: a tap every 0.2 s, on whatever lies there. Notes when the whole line first stood there, and when the card went
      const P = CanvasRenderingContext2D.prototype, real = P.fillText, d = window.__drum = { taps: 0 };
      P.fillText = function (s, ...a) { if (this.canvas.parentElement?.id === 'storyScreen' && /bin\.$/.test(s)) d.full ??= performance.now(); return real.call(this, s, ...a); };
      const id = setInterval(() => { const go = document.querySelector('#storyScreen .st-go'); if (!go) { if (d.taps) { d.gone = performance.now(); clearInterval(id); P.fillText = real; } return; } d.taps++; go.click(); }, 200);
    });
    await page.tap('#newLib .nl-later'); await page.waitForFunction(() => window.__drum.gone, null, { timeout: 20000 });
    const drum = await page.evaluate(() => ({ taps: window.__drum.taps, stood: Math.round(window.__drum.gone - window.__drum.full) })); ok('a tap every 0.2 s: the whole line still stands for 0.8 s', drum.stood >= 750, JSON.stringify(drum));
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('overdue.progress.v1')); p.cleared = p.cleared.filter((n) => n !== 10); localStorage.setItem('overdue.progress.v1', JSON.stringify(p)); }); await page.reload(); await page.waitForFunction(() => window.__overdue); await win();
    await ready(page); const s = await page.evaluate(() => ({ saved: JSON.parse(localStorage.getItem('overdue.progress.v1')).cleared.includes(10), state: __overdue.game.state }));
    ok('the chapter is saved before the card shows, the result waits', s.saved && s.state === 'waveclear', JSON.stringify(s));
    const l = await page.evaluate(LAYOUT); ok('the line is written in full, 11 px or more, on the screen', /I wrote a book.*returns bin\./.test(l.text) && !/Verdue/.test(l.text) && !l.bad.length, l.text + l.bad.join(' | ')); await picture(page, 'card');
    await page.tap('.st-go'); await page.waitForFunction(() => __overdue.game.state === 'gameover'); ok('one tap, then the result', !(await up(page)) && await page.isVisible('#gameover'));
    await win(); await page.waitForFunction(() => __overdue.game.state === 'gameover' || document.querySelector('#storyScreen'), null, { timeout: 60000 }); ok('a replay goes straight to the result', !(await up(page)));
  });
  await run('a card that fails to draw', { cleared: [1, 2, 4, 7], seen: ['story-opening', 'guided-room', 'firstrun', 'pages-nightshift'] }, async (page) => {
    await page.evaluate(() => { const P = CanvasRenderingContext2D.prototype, real = P.roundRect; P.roundRect = function (...a) { if (this.canvas.parentElement?.id === 'storyScreen') throw new Error('qa: no picture'); return real.apply(this, a); }; window.__done = 0; });
    await page.evaluate(() => { const O = __overdue; O.startRun('story', 10, { noPages: false }); O.startWave(10); O.god(); const t = setInterval(() => { if (O.game.state === 'gameover') return clearInterval(t); if (O.game.state === 'playing') O.killAll(); }, 100); });
    await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 60000 }); ok('the result comes all the same', !(await up(page)));
  });
  await run('books finished before 2.1.0', { cleared: range(43), seen: ['story-opening', 'guided-room', 'firstrun', 'pages-nightshift'], codex: ['worm'] }, async (page) => {
    ok('no queue of cards on the title', !(await up(page)));
    for (const [i, line] of [[0, /returns bin/], [4, /they came back/]]) {
      await book(page, i); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await picture(page, `book${i}`);
      await page.tap('#story .art-hit[data-id="card"]'); await ready(page); const say = await page.getAttribute('.st-go', 'aria-label'); ok(`book ${i + 1}: its card opens`, line.test(say), say);
      await page.tap('.st-go'); ok(`book ${i + 1}: and closes back to the book`, !(await up(page)) && await page.isVisible('#story .art-hit[data-id="start"]'));
      await page.tap('#story .art-hit[data-id="back"]'); await page.tap('#story .art-hit[data-id="back"]');
    }
    await page.tap('#title [data-act=codex]'); const rows = await page.evaluate(() => [...document.querySelectorAll('#codexLetter li')].map((l) => l.querySelector('strong')?.textContent || l.textContent));
    ok('Codex: seven lines in order, unsigned before the ending', rows.length === 7 && /^I wrote/.test(rows[0]) && /^So I wrote someone/.test(rows[6]), rows.join(' / ')); await picture(page, 'codex');
    await page.tap('.letter-open'); await ready(page, 0); await page.tap('.st-skip'); ok('Codex: the opening again, Skip goes back to it', !(await up(page)) && await page.isVisible('#codex'));
    await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('overdue.tips.v1')); t.seen.push('story-ending'); localStorage.setItem('overdue.tips.v1', JSON.stringify(t)); }); await page.reload(); await page.waitForFunction(() => window.__overdue); await page.tap('#title [data-act=codex]');
    ok('Codex: signed after the ending', (await page.textContent('#codexLetter li.signed')) === 'O. Verdue');
  });
}
