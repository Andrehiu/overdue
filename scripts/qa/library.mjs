// The library tab (2.2), with real taps: fit on a short phone, a phone, an iPad and portrait; restoring; the snack in a story
// shift and in the waiting one; the Map Room's line on the door screen. Rules: test/library.test.js.
const SIZES = [
  { name: '667x331', viewport: { width: 667, height: 331 }, min: 40 },
  { name: '844x390', viewport: { width: 844, height: 390 }, min: 44 },
  { name: '951x669', viewport: { width: 951, height: 669 }, min: 44 },   // the clock lies over its top right 90 px
  { name: 'ipad', viewport: { width: 1180, height: 820 }, min: 44 },
  { name: 'portrait', viewport: { width: 390, height: 844 }, min: 44 },
];
const SAVE = ({ fines, cleared }) => {
  localStorage.setItem('overdue.progress.v1', JSON.stringify({ v: 1, fines, lifetime: fines + 500, cleared, books: { v: 1, opened: 1, pages: [], librarians: ['cat', 'janitor'], notice: true } }));
  localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['bag-unlock', 'a2hs-off', 'whatsnew-2.0.0', 'firstrun'] }));
};
const chapters = (n) => Array.from({ length: n }, (_, i) => i + 1);

/** What is wrong with the tab as it stands: scrolling, a button off screen or small, small or cut letters. Screen pixels. */
const FAULTS = (min) => {
  const scr = document.getElementById('shop'), bad = [], W = innerWidth, H = innerHeight;
  if (scr.scrollHeight > scr.clientHeight + 1) bad.push(`scrolls ${scr.scrollHeight} > ${scr.clientHeight}`);
  for (const b of scr.querySelectorAll('button')) {
    if (!b.offsetParent) continue;
    const r = b.getBoundingClientRect(), name = b.textContent.trim().slice(0, 18);
    if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) bad.push(`off screen: ${name}`);
    if (Math.min(b.offsetWidth, b.offsetHeight) < min) bad.push(`small: ${name} ${b.offsetWidth}x${b.offsetHeight}`);
    if (b.scrollWidth > b.clientWidth + 1) bad.push(`cut: ${name}`);
  }
  for (const e of scr.querySelectorAll('#libraryPanel :is(span, strong, button)')) {
    if (!e.offsetParent || !e.textContent.trim()) continue;
    if (parseFloat(getComputedStyle(e).fontSize) < 11) bad.push(`letters under 11 px: ${e.textContent.slice(0, 18)}`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') bad.push(`cut: ${e.textContent.slice(0, 18)}`);
  }
  const panel = document.getElementById('libraryPanel'), head = document.querySelector('.shop-tabs').getBoundingClientRect();
  const wall = panel.querySelector('.lib-wall').getBoundingClientRect(), info = panel.querySelector('.lib-info').getBoundingClientRect();
  if (!document.body.classList.contains('rot') && (wall.top < head.bottom - 2 || info.top < wall.bottom - 1 || info.bottom > H + 1)) bad.push('rooms and card overlap the head, each other or the edge');
  const coin = document.querySelector('#shop .fine-balance'), cx = coin.offsetLeft, near = [...scr.querySelectorAll('.back-tl, .shop-tabs button')].find((b) => { const p = b.getBoundingClientRect(), q = coin.getBoundingClientRect(); return p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom; });
  if (cx + coin.offsetWidth > scr.clientWidth - 90) bad.push('the fines lie in the top right corner'); if (near) bad.push(`the fines lie on ${near.textContent}`);
  return bad;
};

export async function libraryFlow({ browser, devices, url, record, shot }) {
  const area = 'library';
  const open = async (size, save) => {
    const ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport: size.viewport });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url); await page.waitForFunction(() => window.__overdue);
    await page.evaluate(SAVE, save);
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    return { ctx, page, errors };
  };
  const toLibrary = async (page) => { await page.tap('#title [data-act=shop]'); await page.tap('[data-shoptab=library]'); await page.waitForSelector('#libraryPanel .lib-card'); };
  const restoreOnce = async (page, id) => {   // one step, then wait out the double-tap guard
    const was = await page.evaluate((i) => window.__overdue.progress.library?.[i] || 0, id);
    await page.tap('.lib-restore');
    await page.waitForFunction(([i, n]) => (window.__overdue.progress.library?.[i] || 0) === n + 1, [id, was]);
    await page.waitForTimeout(850); // fixed-wait ok: the 800 ms double-tap guard is wall-clock time
  };
  try {
    {   // the ruins: nothing finished yet
      const { ctx, page, errors } = await open(SIZES[0], { fines: 4200, cleared: [] });
      await toLibrary(page);
      const got = await page.evaluate(() => ({ line: document.querySelector('.lib-info').textContent, restore: !!document.querySelector('.lib-restore') }));
      record(area, 'a new save sees three ruins, which book opens them, the price and the gain, with nothing to buy', /Finish .+ to start hereThen 750 .*: Night tea, \+1 Reroll/.test(got.line) && !got.restore && !errors.length, JSON.stringify(got));
      await shot(page, 'library-ruins');
      await ctx.close();
    }
    for (const size of SIZES) {
      const { ctx, page, errors } = await open(size, { fines: 30000, cleared: chapters(23) });
      await toLibrary(page);
      const faults = [], tops = new Set(), check = async (at) => { faults.push(...(await page.evaluate(FAULTS, size.min)).map((f) => `${at}: ${f}`)); tops.add(await page.evaluate(() => { const r = document.querySelector('.lib-wall').getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)}`; })); };
      for (const id of ['cafe', 'map', 'gallery']) {
        await page.tap(`.lib-card[data-room=${id}]`);
        await check(`${id} 0`);
        for (let i = 0; i < 3; i++) { await restoreOnce(page, id); await check(`${id} ${i + 1}`); }
        await shot(page, `library-${size.name}-${id}`);
      }
      record(area, `${size.name}: the pictures stay where they are, whichever room and step`, tops.size === 1, [...tops].join(' | '));
      for (const t of ['upgrades', 'looks', 'library']) { await page.tap(`[data-shoptab=${t}]`); const f = (await page.evaluate(FAULTS, size.min)).filter((x) => x.startsWith('the fines')); record(area, `${size.name}: ${t}: the fines are clear of the top right corner, Back and the tabs`, !f.length, f.join(' | ')); }
      const got = await page.evaluate(() => ({ lib: window.__overdue.progress.library, fines: window.__overdue.progress.fines, shown: document.querySelector('#shop .fine-balance').textContent }));
      record(area, `${size.name}: every room and step fits, letters 11 px or more, targets ${size.min} px or more`, !faults.length, [...new Set(faults)].slice(0, 6).join(' | '));
      record(area, `${size.name}: nine steps cost 11,600 and the corner shows what is left`, got.fines === 30000 - 11600 && got.shown.includes('18,400') && got.lib.cafe === 3 && got.lib.map === 3 && got.lib.gallery === 3, JSON.stringify(got));
      await page.tap('#shop [data-act=shopback]');
      record(area, `${size.name}: Back leaves; no page errors`, !(await page.isVisible('#shop')) && !errors.length, errors.join('; '));
      await ctx.close();
    }
    {   // a double tap buys one step; the snack; the waiting shift keeps the snack it started with
      const { ctx, page, errors } = await open(SIZES[0], { fines: 9000, cleared: chapters(10) });
      await toLibrary(page);
      const b = await page.locator('.lib-restore').boundingBox();
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      const two = await page.evaluate(() => ({ lib: window.__overdue.progress.library, fines: window.__overdue.progress.fines }));
      record(area, 'a double tap buys one step', two.lib.cafe === 1 && two.fines === 8250, JSON.stringify(two));
      const start = await page.evaluate(() => { const O = window.__overdue; O.startRun('endless'); const e = [O.game.renews, O.game.fineRate]; O.startRun('story', 1); return { extra: O.game.renews - e[0], snack: O.game.snack, renews: O.game.renews }; });
      record(area, 'the snack counts in a story shift and not in endless', start.extra === 1 && start.snack === 'tea', JSON.stringify(start));
      await shot(page, 'library-snack-banner');
      await page.evaluate(() => { const p = window.__overdue.progress; window.__overdue.setProgress({ ...p, library: { cafe: 2, snack: 'biscuit' } }); localStorage.setItem('overdue.progress.v1', JSON.stringify(window.__overdue.progress)); });
      await page.reload(); await page.waitForFunction(() => window.__overdue);
      await toLibrary(page);
      record(area, 'a snack the waiting shift does not carry says so', await page.evaluate(() => document.querySelector('.lib-from')?.textContent) === 'From your next shift');
      await page.tap('[data-snack=tea]'); record(area, 'the snack it does carry says nothing', !(await page.$('.lib-from'))); await page.tap('[data-snack=biscuit]');
      await page.tap('#shop [data-act=shopback]'); await page.tap('#title [data-act=continue]');
      await page.waitForFunction(() => window.__overdue.game.state === 'paused');
      const back = await page.evaluate(() => ({ snack: window.__overdue.game.snack, renews: window.__overdue.game.renews }));
      record(area, 'the waiting shift keeps the snack it started with', back.snack === 'tea' && back.renews === start.renews && !errors.length, JSON.stringify(back));
      await ctx.close();
    }
    {   // an updating player: a dot on Renovations and on the tab until the tab is opened, and never again
      const { ctx, page, errors } = await open(SIZES[1], { fines: 100, cleared: chapters(9) });
      const dots = () => page.evaluate(() => ['#title [data-act=shop]', '[data-shoptab=library]'].map((s) => document.querySelector(s).classList.contains('has-news')).join());
      const got = [await dots()]; await page.tap('#title [data-act=shop]'); got.push(await dots()); await page.tap('[data-shoptab=library]'); got.push(await dots());
      await page.reload(); await page.waitForFunction(() => window.__overdue); got.push(await dots());
      record(area, 'the "new" dot stays until the Library tab was opened, then never comes back', got.join(' ') === 'true,true true,true false,false false,false', got.join(' '));
      await page.evaluate(() => { const O = window.__overdue; O.startRun('story', 10); O.startWave(7); O.god(); O.drive(true); O.game.wingCleared = true; O.game.state = 'waveclear'; O.game.clearT = 0.01; O.stepN(5); });
      await page.waitForSelector('#gameover:not([hidden])');
      record(area, 'finishing the first book says the Café can be rebuilt, and the dot is back', (await page.textContent('.s-room')) === 'RenovationsThe Café can be rebuilt' && await dots() === 'true,true' && !errors.length, errors.join('; '));
      await shot(page, 'library-end');
      await ctx.close();
    }
    {   // the Map Room's line on the door screen, with the longest doors there are (a special room next)
      const { ctx, page, errors } = await open(SIZES[0], { fines: 0, cleared: chapters(23) });
      const worst = [], lines = [];
      await page.evaluate(() => { const O = window.__overdue; O.setProgress({ ...O.progress, library: { map: 3 } }); });
      for (const [wing, wave] of [[1, 1], [2, 4], [22, 6], [13, 2]]) {
        const got = await page.evaluate(([w, n]) => {
          const O = window.__overdue; O.startRun('story', w); O.startWave(n); O.showDoors(['rare', 'mystery']);
          const s = document.getElementById('doors'), doors = [...s.querySelectorAll('.door')].map((d) => d.getBoundingClientRect());
          return { line: document.getElementById('doorMap').textContent, ok: s.scrollHeight <= s.clientHeight + 1 && doors.every((r) => r.top >= 0 && r.bottom <= innerHeight) };
        }, [wing, wave]);
        lines.push(got.line); if (!got.ok) worst.push(`chapter ${wing} room ${wave}`);
      }
      await shot(page, 'library-doors');
      record(area, '667x331: the Map Room line is told and the doors stay on the screen', !worst.length && lines.every((l) => /After the next room: .+ or .+ · then /.test(l)) && !errors.length, `${worst.join(', ')} ${lines[0]}`);
      await ctx.close();
    }
  } catch (e) { record(area, 'library flow completed', false, e.message.split('\n')[0]); }
}
