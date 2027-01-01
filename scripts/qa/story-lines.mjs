// The 2.1.0 lines in places that already exist, with real taps, and whether each fits. `npm run qa -- --only=storylines`.
const SIZES = [['951', 951, 669], ['844', 844, 390], ['667', 667, 331]];
const PROGRESS = (cleared) => ({ v: 1, fines: 5, lifetime: 5, cleared, best: {}, books: { v: 1, opened: 1, pages: [3, 5, 6, 8, 9, 12, 14, 16], librarians: ['cat', 'janitor', 'archivist', 'deputy'], notice: true } });
const save = (cleared, news) => `try { if (localStorage.getItem('qa.story') === null) { localStorage.setItem('qa.story', '1');
  localStorage.setItem('overdue.tips.v1', JSON.stringify({ seen: ['a2hs-off','bag-unlock','firstrun','duel-help','perk-stack','special-unlocked','combo-pair','masterwork-near','codex','torn-page','survive-room','gold-heart'${news ? '' : ",'lib-cat','lib-janitor','lib-archivist','lib-deputy'"}] }));
  localStorage.setItem('overdue.progress.v1', '${JSON.stringify(PROGRESS(cleared))}');
  localStorage.setItem('overdue.settings.v1', '{"motion":false}');
  localStorage.setItem('overdue.codex.v1', '{"seen":["enemy:bunny"],"found":[]}'); } } catch {}`;
const FIVES = [10, 18, 23, 28, 33, 38, 43];

export async function storyLinesFlow({ browser, devices, url, recorder, shot, rooms }) {
  const record = recorder();
  const flow = async (name, size, cleared, run, news = false) => {
    const [, width, height] = SIZES.find((s) => s[0] === size), ctx = await browser.newContext({ ...devices['iPhone 13 landscape'], viewport: { width, height } });
    await ctx.addInitScript(save(cleared, news));
    const page = await ctx.newPage(), errors = [], area = `storylines/${name}-${size}`;
    page.on('pageerror', (e) => errors.push(e.message));
    try {
      await page.goto(url); await page.waitForFunction(() => window.__overdue, null, { timeout: 15000 });
      await run(page, area); record(area, 'no page errors', !errors.length, errors.join(' | '));
    } catch (e) { record(area, 'flow runs to the end', false, e.message.split('\n')[0]); }
    await ctx.close();
  };
  const start = (page, wing) => page.evaluate((w) => __overdue.startRun('story', w, { noPages: true, noGuide: true, dropOk: true }), wing);
  const lose = async (page) => {
    await page.evaluate(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); });
    await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 30000 });
    return page.textContent('#goSub');
  };
  const inside = (page, sel) => page.evaluate((sel) => { const e = document.querySelector(sel), r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 && e.scrollWidth <= e.clientWidth + 1; }, sel);

  for (const [size] of SIZES) {
    await flow('shift-over', size, [], async (page, area) => {
      await start(page, 1); const a = await lose(page);
      await shot(page, `story-${size}-shiftover`);
      record(area, 'a lost shift says one line', /clocking in|badge|do this|goes through|turns back/.test(a) && await inside(page, '#goSub'), a);
      await page.tap('#btnAgain'); const b = await lose(page);
      record(area, '...not the same one the next time', b && b !== a, b);
      await start(page, 39); await lose(page);
      await page.evaluate(() => __overdue.startRun('endless')); const c = await lose(page);
      record(area, 'Endless says nothing', c === '' && await page.isHidden('#goSub'), c);
    });
    await flow('draft', size, [38], async (page, area) => {
      await start(page, 39); const a = await lose(page);
      await page.tap('#btnAgain'); const b = await lose(page);
      await page.tap('#btnAgain'); const c = await lose(page);
      record(area, 'once The Unwritten is open: the second list, with the shift count', [a, b, c].includes('Draft 1. Getting better.') || [a, b, c].some((s) => /^Draft \d+\./.test(s)), [a, b, c].join(' / '));
    });
  }
  // The chapter 5 lines where they show: the room 1 banner, the boss's line, the cleared line.
  for (const [size] of SIZES) await flow('chapters', size, [], async (page, area) => {
    for (const w of [1, ...FIVES]) {
      await start(page, w);
      await page.waitForFunction(() => __overdue.game.bannerT > 0.3 && __overdue.game.bannerT < 1.4, null, { timeout: 15000 }).catch(() => {});
      await shot(page, `story-${size}-intro-${w}`);
      if (w === 1) continue;
      await page.evaluate((n) => { const O = __overdue; O.god(); O.startWave(n); }, rooms(w));
      await page.waitForSelector('#bossLine:not([hidden])', { timeout: 30000 });
      record(area, `chapter ${w}: the boss's line is on screen whole`, await inside(page, '#bossLine'), await page.textContent('#bossLine'));
      await shot(page, `story-${size}-taunt-${w}`);
    }
  });
  for (const [size] of SIZES) {
    await flow('cleared', size, [], async (page, area) => {
      for (const w of FIVES) {
        await start(page, w);
        await page.evaluate(() => { __overdue.game.wingCleared = true; __overdue.game.state = 'waveclear'; __overdue.game.clearT = 0.01; });
        await page.waitForFunction(() => __overdue.game.state === 'gameover' || document.querySelector('.ending, #ending'), null, { timeout: 30000 });
        if (await page.evaluate(() => __overdue.game.state !== 'gameover')) continue;
        record(area, `chapter ${w}: the cleared line fits`, await inside(page, '#goSub'), await page.textContent('#goSub'));
        await shot(page, `story-${size}-cleared-${w}`);
      }
    });
    // New librarian! with its red line, the Codex, the open book.
    await flow('cut', size, [], async (page, area) => {
      for (const who of ['cat', 'janitor', 'archivist', 'deputy']) {
        await start(page, 1); await page.evaluate(() => __overdue.game.who = 'courier'); await page.evaluate(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); });
        await page.waitForSelector('#newLib.nl-armed', { timeout: 30000 });
        const fits = await page.evaluate(() => [...document.querySelectorAll('#newLib .nl-text > *, #newLib .nl-cut')].every((e) => { const r = e.getBoundingClientRect(); return !r.height || (r.top >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1); }));
        record(area, `${who}: the red "Cut" line and the buttons fit`, fits && /^Cut: /.test(await page.textContent('#newLib .nl-cut')), await page.textContent('#newLib .nl-cut'));
        await shot(page, `story-${size}-news-${who}`);
        await page.tap('#newLib .nl-later');
        await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 30000 });
      }
    }, true);
    await flow('codex', size, [1, 10, 43], async (page, area) => {
      await page.tap('#title [data-act=codex]');
      const text = await page.innerText('#codex');
      record(area, 'the Codex has the pages, the Cut lines and the made-up names', /Who\?/.test(text) && /Right on the front/.test(text) && /Cut: sleeps/.test(text) && /made-up names/.test(text), '');
      await page.evaluate(() => [...document.querySelectorAll('#codexCreatures li')].find((l) => /made-up names/.test(l.textContent))?.scrollIntoView({ block: 'center' }));
      await shot(page, `story-${size}-codex-boss`);
      for (const card of ['codexPages', 'codexWho', 'codexCreatures']) { await page.tap(`.codex-jump [data-jump=${card}]`); await shot(page, `story-${size}-codex-${card.slice(5).toLowerCase()}`); }
    });
    await flow('book', size, [], async (page, area) => {
      await page.tap('#title [data-act=story]');
      await page.waitForSelector('#story .art-hit');
      await page.tap('#story .art-hit[aria-label*="Night Shift"]');
      await page.tap('#story .art-hit[aria-label^="Lost chapter "]');
      record(area, 'the found page opens its chapter', true, '');
      await page.waitForSelector('#story .art-hit[aria-label^="Chapter 1,"]');
      await shot(page, `story-${size}-book-page`);
      for (const n of ['Archive', 'Map Room']) { await page.tap(`#story .art-hit[aria-label^="Lost chapter ${n},"]`); await shot(page, `story-${size}-book-${n[0].toLowerCase()}`); }
    });
  }
  for (const [size] of SIZES) await flow('pickup', size, [], async (page, area) => {
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('overdue.progress.v1')); p.books.pages = []; p.books.opened = 1; localStorage.setItem('overdue.progress.v1', JSON.stringify(p)); });
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    await start(page, 4);
    await page.evaluate(() => { const O = __overdue; O.god(); O.startWave(2); window.__qaHunt = setInterval(() => { if (!O.page) { O.game.combo = 15; O.game.comboT = 2; } if (O.page) { O.player.x = O.page.x; O.player.y = O.page.y; clearInterval(window.__qaHunt); } }, 50); });
    await page.waitForFunction(() => document.getElementById('toast').textContent.includes('card in the back'), null, { timeout: 30000 });
    record(area, 'the page says its line when picked up, whole', await inside(page, '#toast'), await page.textContent('#toast'));
    await shot(page, `story-${size}-pickup`);
  });
  return record.list;
}
