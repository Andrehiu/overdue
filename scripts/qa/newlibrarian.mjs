// The "New librarian!" screen with real taps: a chapter won, a chapter lost, two waiting, a save from before the screen existed, quit and
// Endless, then its fit at every size. `npm run qa -- --only=newlibrarian`.
const SIZES = [['951', 951, 669, 'iPhone 13 landscape'], ['844', 844, 390, 'iPhone 13 landscape'], ['667', 667, 331, 'iPhone 13 landscape'], ['ipad', 1180, 820, 'iPad (gen 7) landscape'], ['portrait', 390, 844, 'iPhone 13']];
/** A save from before the screen: rescued, no `lib-` flags. */
const save = (librarians) => `try { if (localStorage.getItem('qa.news') === null) { localStorage.setItem('qa.news', '1');
  localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock","firstrun","duel-help","perk-stack","special-unlocked","combo-pair","masterwork-near"]}');
  localStorage.setItem('overdue.progress.v1', '{"v":1,"fines":5,"lifetime":5,"cleared":[],"books":{"v":1,"opened":1,"librarians":${JSON.stringify(librarians)},"notice":true}}'); } } catch {}`;

export async function newLibrarianFlow({ browser, devices, url, recorder, shot, rooms }) {
  const record = recorder();
  const open = async (size, librarians) => {
    const [, width, height, device] = SIZES.find((s) => s[0] === size), ctx = await browser.newContext({ ...devices[device], viewport: { width, height } });
    await ctx.addInitScript(save(librarians));
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url); await page.waitForFunction(() => window.__overdue, null, { timeout: 15000 });
    return { ctx, page, errors };
  };
  const start = (page, mode = 'story') => page.evaluate((mode) => __overdue.startRun(mode, 1), mode);
  const lose = (page) => page.evaluate(() => { const O = __overdue; O.stats.maxHp = 5; O.player.hp = 1; O.player.inv = 0; O.die(); });
  const win = (page, room) => page.evaluate((room) => { const O = __overdue; O.startWave(room); O.god(); window.__qaWin = setInterval(() => { if (O.game.state !== 'playing') return clearInterval(window.__qaWin); O.killAll(); }, 100); }, room);
  const news = async (page) => { await page.waitForSelector('#newLib.nl-armed', { timeout: 30000 }); return page.evaluate(() => ({ who: document.getElementById('newLib').dataset.who, text: document.querySelector('#newLib .nl-text').innerText.replace(/\s+/g, ' ') })); };
  const end = async (page) => { await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 30000 }); return page.evaluate(() => ({ news: !!document.getElementById('newLib'), row: document.querySelector('#gameover .s-newlib p')?.textContent || '' })); };
  const stored = (page) => page.evaluate(() => ({ seen: JSON.parse(localStorage.getItem('overdue.tips.v1')).seen.filter((x) => x.startsWith('lib-')), who: JSON.parse(localStorage.getItem('overdue.progress.v1')).books.who }));
  const state = (page) => page.evaluate(() => __overdue.game.state);
  const flow = async (name, size, librarians, run) => {
    const area = `newlibrarian/${name}`, o = await open(size, librarians);
    try { await run(o.page, area); record(area, 'no page errors', !o.errors.length, o.errors.join(' | ')); } catch (e) { record(area, 'flow runs to the end', false, e.message.split('\n')[0]); }
    await o.ctx.close();
  };

  await flow('won', '951', ['cat'], async (page, area) => {
    await start(page); await win(page, rooms);
    const n = await news(page);
    record(area, 'old save, chapter won: the screen comes before the end screen, with name, hearts, speed and line', n.who === 'cat' && /New librarian! The Cat 3 hearts \(Courier 5\) · 12% faster/.test(n.text) && await state(page) === 'waveclear', n.text);
    await shot(page, 'news-951-cat');
    await page.tap('#newLib .nl-play');
    const e = await end(page), s = await stored(page);
    record(area, '"Play as The Cat next" saves the pick, marks it seen, and the end screen says who', !e.news && /New librarianThe Cat/.test(e.row) && s.who === 'cat' && s.seen.includes('lib-cat'), JSON.stringify({ e, s }));
    await shot(page, 'news-951-end');
    await page.tap('#btnAgain');
    const who = await page.evaluate(() => __overdue.game.who);
    record(area, 'the next shift starts with them', who === 'cat', who);
    await lose(page);
    const again = await end(page);
    record(area, 'once per librarian: the next chapter end goes straight to the result', !again.news && !again.row, JSON.stringify(again));
  });

  await flow('lost-two', '951', ['cat', 'janitor'], async (page, area) => {
    await start(page); await lose(page);
    const a = await news(page);
    await page.tap('#newLib .nl-later');
    const first = await end(page);
    record(area, 'chapter lost with two waiting: one screen, the other waits', a.who === 'cat' && !first.news && /New librarianThe Cat$/.test(first.row) && (await stored(page)).seen.join() === 'lib-cat', JSON.stringify({ a: a.who, first }));
    await page.tap('#btnAgain'); await lose(page);
    const b = await news(page);
    record(area, '...and comes at the next chapter end', b.who === 'janitor' && /5% slower/.test(b.text), b.text);
    await shot(page, 'news-951-janitor');
    await page.tap('#newLib .nl-play');
    const e = await end(page), s = await stored(page);
    record(area, '"Later" keeps the courier, "Play as" picks', /New librarianThe Janitor$/.test(e.row) && s.who === 'janitor' && s.seen.join() === 'lib-cat,lib-janitor', JSON.stringify({ e, s }));
    await shot(page, 'news-951-end-two');
    await page.tap('#gameover [data-act=menu]'); await page.tap('#title [data-act=continue]');
    await page.waitForSelector('#whoScreen .art-hit');
    const labels = await page.evaluate(() => [...document.querySelectorAll('#whoScreen .art-hit')].map((h) => h.getAttribute('aria-label')).filter((l) => /^New: /.test(l)).map((l) => l.split(',')[0]));
    record(area, '"Who works tonight?" marks NEW whoever has not worked a shift', labels.join() === 'New: The Cat,New: The Janitor', labels.join());
    await shot(page, 'news-951-who');
  });

  await flow('picked-and-fresh', '951', ['cat', 'janitor'], async (page, area) => {
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('overdue.progress.v1')); p.books.who = 'cat'; localStorage.setItem('overdue.progress.v1', JSON.stringify(p)); });
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    await start(page); await lose(page);
    const n = await news(page), s = await stored(page);
    record(area, 'the one picked now is never announced: marked seen quietly, the next one shows', n.who === 'janitor' && s.seen.includes('lib-cat'), `${n.who} ${s.seen.join()}`);
    await page.tap('#newLib .nl-later'); await end(page);
    await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('overdue.tips.v1')), p = JSON.parse(localStorage.getItem('overdue.progress.v1'));
      p.books.librarians.push('archivist', 'deputy'); t.seen.push('lib-at-deputy-1'); localStorage.setItem('overdue.tips.v1', JSON.stringify(t)); localStorage.setItem('overdue.progress.v1', JSON.stringify(p)); });
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    await start(page); await lose(page);
    const f = await news(page);
    record(area, 'one freed in this chapter goes ahead of an older one still waiting', f.who === 'deputy', f.who);
  });

  await flow('archivist-deputy', '951', ['archivist', 'deputy'], async (page, area) => {
    await start(page); await lose(page);
    const a = await news(page); await shot(page, 'news-951-archivist');
    await page.keyboard.press('Escape');
    await end(page);
    await page.tap('#btnAgain'); await lose(page);
    await news(page); await shot(page, 'news-951-deputy');
    const focus = await page.evaluate(() => document.activeElement?.className);
    await page.keyboard.press('Enter');
    const e = await end(page);
    record(area, 'keys: Escape is "Later", Enter presses the focused "Play as"', a.who === 'archivist' && /nl-play/.test(focus) && (await stored(page)).who === 'deputy', `${focus} ${e.row}`);
  });

  await flow('quit-endless', '844', ['cat'], async (page, area) => {
    await start(page, 'endless'); await lose(page);
    const a = await end(page);
    record(area, 'Endless: no screen and no row', !a.news && !a.row && !(await stored(page)).seen.length, JSON.stringify(a));
    await page.tap('#gameover [data-act=menu]'); await start(page);
    await page.tap('#btnPause'); await page.tap('#pause [data-act=quit]');
    if (await page.isVisible('#pause')) await page.tap('#pause [data-act=quit]');   // a shift that waits quits in one tap
    const quit = await page.evaluate(() => !document.getElementById('newLib') && __overdue.game.state === 'title');
    record(area, 'a quit shift: nothing is shown and nothing is marked', quit && !(await stored(page)).seen.length);
    await start(page); await lose(page);
    const n = await news(page);
    record(area, '...it comes at the next chapter end', n.who === 'cat', n.who);
  });

  // Closing the app on the screen: the chapter's result is already saved, once, and the screen itself comes back later.
  const saves = (page) => page.evaluate(() => { const get = (k) => JSON.parse(localStorage.getItem(k) || 'null'), p = get('overdue.progress.v1');
    return { fines: p.fines, cleared: p.cleared.join(), waiting: !!get('overdue.run.v1'), log: (get('overdue.runs.v1') || []).map((r) => r.res).join(), seen: get('overdue.tips.v1').seen.filter((x) => x.startsWith('lib-')).join() }; });
  for (const how of ['won', 'lost']) await flow(`closed-${how}`, '951', ['cat'], async (page, area) => {
    await start(page);
    if (how === 'won') await win(page, rooms);
    else await page.evaluate(() => { const O = __overdue; O.startWave(1); O.game.fines = 40; O.stats.maxHp = 5; O.player.hp = 1;
      window.__qaHit = setInterval(() => { if (O.game.state !== 'playing') return clearInterval(window.__qaHit); for (const e of O.enemies) { e.x = O.player.x; e.y = O.player.y; } }, 100); });   // a real monster hit ends it
    await news(page);
    const on = await saves(page), result = how === 'won' ? on.cleared === '1' && on.log === 'c' : on.cleared === '' && on.log === 'd';
    record(area, 'on the screen the result is already saved: fines, run log, no waiting shift', result && on.fines > 5 && !on.waiting && !on.seen, JSON.stringify(on));
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    const back = await saves(page);
    record(area, 'closed and reopened: the same, the fines counted once', JSON.stringify(back) === JSON.stringify(on), JSON.stringify(back));
    await start(page); await lose(page);
    record(area, 'the screen comes at the next chapter end', (await news(page)).who === 'cat');
    await page.tap('#newLib .nl-later');
    await end(page);
  });

  // All four, at the owner's phone and the smallest one: pictures for the eye.
  for (const size of ['951', '667']) await flow(`four-${size}`, size, ['cat', 'janitor', 'archivist', 'deputy'], async (page, area) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });   // the still picture of each move
    await start(page); await lose(page);
    for (const who of ['cat', 'janitor', 'archivist', 'deputy']) {
      await page.waitForSelector(`#newLib[data-who=${who}].nl-armed`, { timeout: 30000 });
      await shot(page, `four-${size}-${who}`);
      await page.tap('#newLib .nl-later');
      await end(page);
      if (who !== 'deputy') { await page.tap('#btnAgain'); await lose(page); }
    }
    record(area, 'four waiting take four chapter ends', (await stored(page)).seen.length === 4);
  });

  for (const [size] of SIZES) await flow(`fit-${size}`, size, ['cat'], async (page, area) => {
    await start(page); await lose(page); await news(page);
    const bad = await page.evaluate(() => {
      const root = document.getElementById('newLib'), pad = getComputedStyle(root), out = [], W = root.clientWidth, H = root.clientHeight;
      const rect = (n) => { let x = 0, y = 0; for (let e = n; e && e !== root; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return { x, y, w: n.offsetWidth, h: n.offsetHeight }; };   // offsets: the page is turned in portrait
      const all = [...root.querySelectorAll('.nl-text > *, .nl-buttons button')];
      for (const n of all) {
        const r = rect(n), name = n.className || n.tagName;
        if (r.x < parseFloat(pad.paddingLeft) - 0.5 || r.y < parseFloat(pad.paddingTop) - 0.5 || r.x + r.w > W - parseFloat(pad.paddingRight) + 0.5 || r.y + r.h > H - parseFloat(pad.paddingBottom) + 0.5 || n.scrollWidth > n.clientWidth + 1) out.push(`${name} off screen`);
        if (n.tagName === 'BUTTON' && (r.w < 44 || r.h < 44)) out.push(`${name} ${r.w}x${r.h}`);
        if (n.textContent && parseFloat(getComputedStyle(n).fontSize) < 11) out.push(`${name} small type`);
      }
      return out;
    });
    record(area, 'everything inside the safe area, letters 11 px or more, buttons 44 px or more', !bad.length, bad.join(', '));
    const pic = await page.evaluate(() => { const r = document.getElementById('newLib'), s = r.querySelector('.nl-stage'), [x, y, w, h] = r.dataset.frame.split(' ').map(Number);
      return { hero: Number(r.dataset.hero), inside: x >= 0 && y >= 0 && x + w <= s.offsetWidth && y + h <= s.offsetHeight, w, h }; });
    record(area, 'the portrait is at least 55% of the height and the move\'s window sits whole under it', pic.hero >= 0.55 && pic.hero <= 0.66 && pic.inside && pic.h >= 80, JSON.stringify(pic));
    await shot(page, `news-fit-${size}`);
    await page.tap('#newLib .nl-later');
    record(area, 'a tap on "Later" gives the end screen', !(await end(page)).news);
    await shot(page, `news-end-${size}`);
  });
  return record.list;
}
