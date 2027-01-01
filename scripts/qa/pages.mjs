// "How this book works": real taps from the title into every book, the read-again buttons, and the water bar and signs in play.
import { join } from 'node:path';

const BOOKS = [['nightshift', 1], ['sunken', 11], ['horror', 19], ['western', 24], ['conservatory', 29], ['clockwork', 34], ['unwritten', 39]];
/** Everything on the pages lies on the screen, letters are 11 px or more, the text fits its two lines. */
const LAYOUT = () => {
  const s = document.querySelector('#bookpage'), bad = [], seen = (q) => { const r = q.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
  for (const el of s.querySelectorAll('h2, .bp-pic, .bp-tag, p, button')) {
    const r = seen(el), name = el.className || el.id || el.tagName;
    if (r.l < 0 || r.t < 0 || r.r > innerWidth || r.b > innerHeight) bad.push(`${name} off the screen`);
    if (el.scrollHeight > el.clientHeight + (el.tagName === 'H2' ? 6 : 1) || el.scrollWidth > el.clientWidth + 1) bad.push(`${name} spills`);
    if (el.textContent && parseFloat(getComputedStyle(el).fontSize) < 11) bad.push(`${name} under 11 px`);
  }
  const go = document.querySelector('#btnPageGo'); if (Math.min(go.offsetWidth, go.offsetHeight) < 44) bad.push('button under 44 px');
  for (const p of s.querySelectorAll('.bp-pic')) if (Math.min(p.offsetWidth, p.offsetHeight) < 100) bad.push('picture too small');
  return bad;
};

/** ok(what, pass, detail). Returns nothing; throws only when the page breaks. */
export async function pagesCheck(browser, dev, url, out, tag, ok) {
  const open = async (seen = [], extra = '') => {
    const ctx = await browser.newContext({ ...dev, pages: true }), page = await ctx.newPage(), errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    await page.goto(url); await page.evaluate((seen) => { localStorage.clear(); localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['a2hs-off', 'bag-unlock', 'guided-room', 'firstrun', 'story-opening', ...seen] })); }, seen);
    await page.goto(url + extra); await page.waitForFunction(() => window.__overdue); await page.evaluate(() => (__overdue.unlockAll(), __overdue.setProgress({ ...__overdue.progress, cleared: Array.from({ length: 42 }, (_, i) => i + 1) })));
    return { ctx, page, errs, state: () => page.evaluate(() => ({ state: __overdue.game.state, pages: !document.querySelector('#bookpage').hidden, t: __overdue.game.waveT, seen: __overdue.tipsSeen() })) };
  };
  const ready = (page) => page.waitForFunction(() => { const s = document.querySelector('#bookpage'); if (s.hidden) return false; window.__pagesAt = window.__pagesAt || performance.now(); return performance.now() - window.__pagesAt > 450; }).then(() => page.evaluate(() => { window.__pagesAt = 0; }));
  const start = async (page, i) => {
    await page.tap('#title [data-act=story]'); await page.tap(`#story .art-hit[data-id="b${i}"]`);
    await page.waitForSelector('#shelfExtra:not([hidden])'); await page.tap('#story .art-hit[data-id="c0"]'); await page.tap('#story .art-hit[data-id="start"]');
    if (await page.$('#whoScreen')) await page.tap('#whoScreen button');
  };
  // ---- every book, by real taps: the pages, the still room, "Got it", play, and not again
  for (const [i, [id, wing]] of BOOKS.entries()) {
    const { ctx, page, errs, state } = await open();
    try {
      await start(page, i); await ready(page);
      const a = await state(), bad = await page.evaluate(LAYOUT), foes = await page.evaluate(() => __overdue.enemies.length);
      await page.screenshot({ path: join(out, `pages-${id}-${tag}.png`) });
      ok(`${id}: the pages stand before the first room, no enemies yet, the game still`, a.pages && a.state === 'paused' && a.t === 0 && !foes, JSON.stringify(a));
      ok(`${id}: all on the screen, two lines, 11 px or more, button 44 px or more`, !bad.length, bad.join(' | '));
      await page.tap('#btnPageGo'); await page.waitForFunction(() => __overdue.game.state === 'playing' && __overdue.game.waveT > 0);
      const b = await state();
      ok(`${id}: a tap on Got it starts the room, and it is remembered`, !b.pages && b.seen.includes(`pages-${id}`));
      const again = await page.evaluate((w) => { __overdue.startRun('story', w, { noPages: false }); return document.querySelector('#bookpage').hidden && __overdue.game.state; }, wing);
      ok(`${id}: not a second time`, again === 'playing', String(again));
      // Pause: read it again, back to Pause, then play
      await page.tap('#btnPause'); await page.waitForSelector('#pause:not([hidden])'); await page.tap('#btnPausePages'); await ready(page);
      const name = await page.textContent('#bookPageName'); await page.tap('#btnPageGo'); await page.waitForSelector('#pause:not([hidden])');
      await page.tap('#pause [data-act=resume]');
      ok(`${id}: Pause opens the same pages and comes back`, (await state()).state === 'playing' && !!name, name);
      ok(`${id}: no page errors`, !errs.length, errs.join(' | '));
    } finally { await ctx.close(); }
  }
  // ---- where they must not appear, and the open book
  {
    const { ctx, page, errs, state } = await open();
    try {
      const shown = (f, ...a) => page.evaluate(([src, a]) => { new Function('O', 'a', src)(__overdue, a); return !document.querySelector('#bookpage').hidden; }, [f, a]);
      ok('not in endless', !(await shown("O.startRun('endless', 1, { noPages: false })")));
      ok('not in the guided first room, there after it', !(await shown("O.startRun('story', 1, { noGuide: false, picked: true, guide: true, noPages: false })")) && await shown("document.querySelector('#btnGuideSkip').dispatchEvent(new Event('touchstart', { cancelable: true }))"));
      await ready(page); await page.evaluate(() => { document.querySelector('#btnPageGo').click(); });
      await page.evaluate(() => __overdue.startRun('story', 20)); // a run without pages, to move on from
      const rooms = await page.evaluate(() => { const O = __overdue, hidden = () => document.querySelector('#bookpage').hidden; O.startRun('story', 21, { noPages: false, guide: false }); return hidden(); });
      ok('a book never read shows them in its middle too', !rooms); await ready(page); await page.keyboard.press('Escape');
      ok('Escape closes them', (await state()).state === 'playing');
      const boss = await page.evaluate(() => { const O = __overdue; O.startRun('story', 24, { noPages: true }); O.game.noPages = false; O.startWave(9); return { hidden: document.querySelector('#bookpage').hidden, state: O.game.state }; });
      ok('not over a boss entrance', boss.hidden && boss.state === 'playing');
      const next = await page.evaluate(() => { const O = __overdue; O.startWave(2); return !document.querySelector('#bookpage').hidden; });
      ok('the next room shows them instead', next); await ready(page); await page.keyboard.press('Enter');
      ok('Enter closes them', (await state()).state === 'playing');
      await page.goto(url); await page.waitForFunction(() => window.__overdue); await page.evaluate(() => { localStorage.removeItem('overdue.run.v1'); }); await page.reload(); await page.waitForFunction(() => window.__overdue); await page.evaluate(() => (__overdue.unlockAll(), __overdue.setProgress({ ...__overdue.progress, cleared: Array.from({ length: 42 }, (_, i) => i + 1) })));
      await page.tap('#title [data-act=story]'); await page.tap('#story .art-hit[data-id="b4"]'); await page.waitForSelector('#shelfExtra:not([hidden])');
      const row = await page.evaluate(() => { const r = [...document.querySelectorAll('#shelfExtra button')].filter((b) => b.offsetWidth).map((b) => b.getBoundingClientRect()), back = document.querySelector('#story .art-hit[data-id=back]').getBoundingClientRect(), hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; return { n: r.length, over: r.some((q) => hit(q, back)), off: r.some((q) => q.left < 0 || q.top < 0 || q.right > innerWidth || q.bottom > innerHeight) }; });
      ok('open book: "How it works" stands clear in the top row', row.n >= 2 && !row.over && !row.off, JSON.stringify(row));
      await page.screenshot({ path: join(out, `pages-openbook-${tag}.png`) });
      await page.tap('#shelfExtra [data-act=pages]'); await ready(page);
      ok('open book: it opens that book\'s pages', (await page.textContent('#bookPageName')) === 'The Overgrown Conservatory' && !(await page.evaluate(LAYOUT)).length);
      await page.tap('#btnPageGo'); await page.waitForSelector('#story:not([hidden])');
      ok('open book: Got it goes back to it', !!(await page.$('#story .art-hit[data-id="start"]')));
      ok('no page errors', !errs.length, errs.join(' | '));
    } finally { await ctx.close(); }
  }
  // ---- a gamepad's A, and a waiting shift: only Paused, never the pages on top
  {
    const { ctx, page, errs, state } = await open();
    try {
      await page.evaluate(() => { window.__pad = Array(16).fill(false); navigator.getGamepads = () => [{ axes: [0, 0, 0, 0], buttons: window.__pad.map((pressed) => ({ pressed })) }]; });
      const press = async (b) => { for (const on of [true, false]) await page.evaluate(([b, on]) => { window.__pad[b] = on; return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); }, [b, on]); };
      for (const [b, name, id, wing] of [[0, 'A', 'horror', 19], [9, 'Start', 'western', 24]]) {
        await page.evaluate((w) => __overdue.startRun('story', w, { noPages: false }), wing); await ready(page); await press(b);
        const s = await state(); ok(`gamepad ${name} closes them and the room starts`, s.state === 'playing' && !s.pages && s.seen.includes(`pages-${id}`), JSON.stringify(s));
      }
      await page.evaluate(() => { const O = __overdue; O.startRun('story', 29, { noPages: true }); O.startWave(2); }); await page.goto(url); await page.waitForFunction(() => window.__overdue);
      await page.evaluate(() => (__overdue.unlockAll(), __overdue.setProgress({ ...__overdue.progress, cleared: Array.from({ length: 42 }, (_, i) => i + 1) }))); await page.tap('#btnContinue'); await page.waitForFunction(() => __overdue.game.state === 'paused');
      const back = await page.evaluate(() => ({ pause: !document.querySelector('#pause').hidden, pages: !document.querySelector('#bookpage').hidden, room: __overdue.game.wave }));
      ok('a waiting shift comes back on Paused, without the pages', back.pause && !back.pages && back.room === 2, JSON.stringify(back));
      await page.tap('#pause [data-act=resume]'); ok('and plays on', (await state()).state === 'playing');
      await page.evaluate(() => __overdue.startWave(3)); ok('its next room shows them', (await state()).pages);
      ok('gamepad and return: no page errors', !errs.length, errs.join(' | '));
    } finally { await ctx.close(); }
  }
  // ---- in play: the water's sign, the small label at SHHH!, the words by the signs
  {
    const { ctx, page, errs } = await open(BOOKS.map(([id]) => `pages-${id}`));
    try {
      // player.inv: a hit in the last steps would make the room calmer and take the words away, so nothing can hit during a look.
      const look = (wing, set) => page.evaluate(([wing, set]) => {
        const O = __overdue, P = CanvasRenderingContext2D.prototype, fill = P.fillText, words = [], c = document.querySelector('#game'), box = c.getBoundingClientRect(), z = c.width / c.offsetWidth;
        O.freeze(true); O.startRun('story', wing); O.startWave(3); O.god(); O.player.inv = 1e9; O.stepN(200); O.game.bannerT = 0; O.game.event = null; new Function('O', set)(O); O.stepN(2); O.player.hp = O.stats.maxHp;
        P.fillText = function (t, x, y, ...r) { if (this.canvas === c) { const m = this.getTransform(), q = this.measureText(t), k = Math.hypot(m.a, m.b) / z, left = this.textAlign === 'center' ? x - q.width / 2 : this.textAlign === 'right' ? x - q.width : x; words.push({ t: String(t), x: (m.a * left + m.e) / z, y: (m.d * y + m.f) / z, w: q.width * k, px: parseFloat(/([\d.]+)px/.exec(this.font)[1]) * k }); } return fill.call(this, t, x, y, ...r); };
        try { O.render(); } finally { P.fillText = fill; }
        // the buttons, in the canvas's own (upright) pixels
        const at = (id) => { const b = document.querySelector(id), o = b.closest('#touchUI'); return { x: b.offsetLeft + o.offsetLeft - c.offsetLeft, y: b.offsetTop + o.offsetTop - c.offsetTop, w: b.offsetWidth, h: b.offsetHeight }; };
        return { words, dash: at('#btnDash'), shhh: at('#btnShhh'), pause: at('#btnPause'), seen: box.width > 0 };
      }, [wing, set]);
      const min = Math.max(dev.viewport.width, dev.viewport.height) >= 740 ? 10.95 : 9.95, hit = (w, b) => w.x < b.x + b.w && w.x + w.w > b.x && w.y - w.px < b.y + b.h && w.y > b.y;
      const tide = (level, dir, noise) => `const t = O.noiseTide(); Object.assign(t, { level: ${level}, dir: ${dir}, phase: '${dir > 0 ? 'rising' : dir < 0 ? 'falling' : level ? 'hold' : 'calm'}', t: 0.5, wait: 99, k: 0.4 }); O.game.noise.n = ${noise};`;
      const has = (r, t) => r.words.find((w) => w.t === t);
      for (const [level, dir, noise, word, hint] of [[1, 1, 0.8, 'WATER RISING', 1], [2, 0, 0.8, 'WATER', 1], [1, -1, 0.8, 'WATER FALLING', 1], [0, 0, 0.8, 'WATER', 0], [2, 0, 0.02, 'WATER', 1]]) {
        const r = await look(11, tide(level, dir, noise)), w = has(r, word), h = has(r, 'SHHH! lowers it'), loud = has(r, 'LOUD: IT RISES FASTER');
        ok(`water ${level}/${dir}: "${word}" at the left${noise > 0.5 ? " with the line that loud play speeds it up" : ", no line about loud play"}${hint ? ', "SHHH! lowers it" at the button' : ', no label at the button'}`, w && w.x < 40 && w.px >= min && !!loud === noise > 0.5 && (!loud || (loud.px >= min && loud.y > w.y && loud.x < 40)) && !!h === !!hint && ![r.dash, r.shhh, r.pause].some((b) => hit(w, b) || (h && hit(h, b))) && (!h || h.px >= min), JSON.stringify({ w, h, loud }));
      }
      await page.screenshot({ path: join(out, `pages-water-${tag}.png`) });
      for (const [wing, fast, what] of [[29, 'GROWING FAST', 'VINES'], [34, 'TURNING FAST', 'FLOOR'], [39, 'RUBBING OUT', 'FLOOR']]) {
        const loud = await look(wing, 'for (let i = 0; i < 240; i++) { O.game.noise.n = 0.95; O.stepN(1); }'), calm = await look(wing, 'for (let i = 0; i < 240; i++) { O.game.noise.n = 0; O.stepN(1); }'), a = has(loud, fast), b = has(loud, what);
        ok(`wing ${wing}: "${fast}" and "${what}" while it is loud, no words while it is quiet`, a && b && a.px >= min && b.px >= min && !has(calm, fast) && !has(calm, what), JSON.stringify({ a, b, calm: !!has(calm, fast) }));
      }
      ok('play: no page errors', !errs.length, errs.join(' | '));
    } finally { await ctx.close(); }
  }
}
