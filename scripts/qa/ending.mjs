// The ending with real taps (2.1.0): the last boss falls, the five pictures, the stamp, the result; seen again with Skip; gamepad; no motion; a drawing
// that fails; then his name on the shelf and the title. `npm run qa -- --only=ending`.
const SIZES = [['951', 951, 669, 'iPhone 13 landscape'], ['844', 844, 390, 'iPhone 13 landscape'], ['667', 667, 331, 'iPhone 13 landscape'], ['ipad', 1180, 820, 'iPad (gen 7) landscape'], ['portrait', 390, 844, 'iPhone 13']];
const save = `try { if (localStorage.getItem('qa.end') === null) { localStorage.setItem('qa.end', '1');
  localStorage.setItem('overdue.tips.v1', '{"seen":["a2hs-off","bag-unlock","firstrun","duel-help"]}');
  localStorage.setItem('overdue.progress.v1', JSON.stringify({ v: 1, fines: 5, lifetime: 5, cleared: Array.from({ length: 42 }, (_, i) => i + 1), books: { v: 1, opened: 7, librarians: [], notice: true } })); } } catch {}`;

export async function endingFlow({ browser, devices, url, recorder, shot, rooms }) {
  const record = recorder();
  const flow = async (name, size, run, more = {}) => {
    const area = `ending/${name}`, [, width, height, device] = SIZES.find((s) => s[0] === size), ctx = await browser.newContext({ ...devices[device], viewport: { width, height }, ...more });
    await ctx.addInitScript(save); const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(e.message));
    try { await page.goto(url); await page.waitForFunction(() => window.__overdue, null, { timeout: 15000 }); await run(page, area); record(area, 'no page errors', !errors.length, errors.join(' | ')); } catch (e) { record(area, 'flow runs to the end', false, e.message.split('\n')[0]); }
    await ctx.close();
  };
  const win = async (page) => {
    await page.evaluate((room) => { const O = __overdue; O.startRun('story', 43, { dropOk: true, picked: true, noGuide: true }); O.startWave(room); O.god(); window.__qaWin = setInterval(() => { if (O.game.state !== 'playing') return clearInterval(window.__qaWin); O.killAll(); }, 100); }, rooms);
    await page.waitForSelector('#ending', { timeout: 60000 });
  };
  const at = (page, step) => page.waitForSelector(`#ending[data-step=${step}]`, { timeout: 15000 });
  /** Until this many seconds of the step have been shown. */
  const until = (page, step, t) => page.waitForFunction(([s, t]) => { const e = document.getElementById('ending'); return e?.dataset.step === s && +e.dataset.t >= t; }, [step, t], { timeout: 20000 });
  const step = (page) => page.evaluate(() => document.getElementById('ending')?.dataset.step ?? null);
  const over = (page) => page.waitForFunction(() => __overdue.game.state === 'gameover' && !document.getElementById('ending'), null, { timeout: 15000 });
  const seen = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('overdue.tips.v1')).seen.includes('story-ending'));
  const tap = (page) => page.tap('#ending .end-go');
  /** A tap at a point of the turned or straight page, well away from the stamp. */
  const beside = async (page) => { const p = await page.evaluate(() => { const r = document.getElementById('ending').getBoundingClientRect(); return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 }; }); await page.touchscreen.tap(p.x, p.y); };

  for (const [size] of SIZES) await flow(`first-${size}`, size, async (page, area) => {
    await win(page);
    const s0 = await page.evaluate(() => ({ saved: JSON.parse(localStorage.getItem('overdue.progress.v1')).cleared.includes(43), skip: !!document.querySelector('#ending .end-skip') }));
    record(area, 'the chapter is saved before the ending opens; the first time has no Skip', s0.saved && !s0.skip, JSON.stringify(s0));
    if (size === '844') { const early = await page.evaluate(() => { const e = document.getElementById('ending'), t = +e.dataset.t; document.querySelector('#ending .end-go').click(); return { t, step: e.dataset.step }; }); record(area, 'a tap in the first second does nothing', early.t >= 1 || early.step === 'offer', JSON.stringify(early)); }
    const worked = () => page.evaluate(() => __overdue.game.playTime), before = await worked();
    await until(page, 'offer', 2.9); await shot(page, `ending-${size}-1-offer`);
    record(area, 'the ending is not time on shift', (await worked()) === before, `${before} then ${await worked()}`);
    await tap(page); await at(page, 'card'); await until(page, 'card', 1.2); await shot(page, `ending-${size}-2-card`);
    await beside(page); const still = await step(page), tool = await page.evaluate(() => { const b = document.querySelector('#ending .end-go'); return Math.min(b.offsetWidth, b.offsetHeight); });
    record(area, 'a tap beside the stamp does not stamp; the stamp is big enough for a thumb', still === 'card' && tool >= 80 && !(await seen(page)), `${still}, ${Math.round(tool)} px`);
    await tap(page); await until(page, 'name', 0.8); await shot(page, `ending-${size}-3-overdue`);
    record(area, 'from the stamp on, it is remembered', await seen(page));
    await until(page, 'name', 3.7); await shot(page, `ending-${size}-4-name`);
    await tap(page); await at(page, 'dawn');
    if (size === '844') { const early = await page.evaluate(() => { const e = document.getElementById('ending'), t = +e.dataset.t; document.querySelector('#ending .end-go').click(); return { t, up: !!document.getElementById('ending') }; }); record(area, 'the last line: a quick tap does nothing', early.t < 1.2 && early.up, JSON.stringify(early)); }
    await until(page, 'dawn', 1.3); await shot(page, `ending-${size}-5-dawn`);
    await tap(page); await over(page); record(area, 'five pictures, then the result', await page.evaluate(() => !document.getElementById('gameover').hidden));
    await shot(page, `ending-${size}-6-result`);
    await page.evaluate(() => __overdue.toMenu?.()); await page.reload(); await page.waitForFunction(() => window.__overdue);
    const tag = await page.evaluate(() => { const t = document.querySelector('#title .tag'), l = document.querySelector('#title .logo'); return { text: t.textContent, fits: t.offsetHeight < parseFloat(getComputedStyle(t).fontSize) * 1.8 && t.offsetTop >= l.offsetTop + l.offsetHeight * 0.8 }; });
    record(area, 'the title says so, on one line', tag.text === 'Borrowed once. By you.' && tag.fits, JSON.stringify(tag)); await shot(page, `ending-${size}-7-title`);
    await page.tap('#title [data-act=story]'); await page.waitForSelector('#story .art-hit'); await shot(page, `ending-${size}-8-shelf`);
  });

  await flow('again', '844', async (page, area) => {
    await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('overdue.tips.v1')); t.seen.push('story-ending'); localStorage.setItem('overdue.tips.v1', JSON.stringify(t)); }); await page.reload(); await page.waitForFunction(() => window.__overdue);
    await win(page); await until(page, 'offer', 1.1); await shot(page, 'ending-again'); await page.tap('#ending .end-skip'); await over(page); record(area, 'seen before: one tap on Skip goes to the result', true);
  });
  // closed before the stamp, or finished before 2.1.0: every chapter cleared, the ending never seen
  const finishAll = () => { const p = JSON.parse(localStorage.getItem('overdue.progress.v1')); p.cleared = Array.from({ length: 43 }, (_, i) => i + 1); localStorage.setItem('overdue.progress.v1', JSON.stringify(p)); };
  const hit = (id) => `#story .art-hit[data-id=${id}]`;
  for (const size of ['951', '667', 'portrait']) await flow(`offered-${size}`, size, async (page, area) => {
    await page.evaluate(finishAll); await page.reload(); await page.waitForFunction(() => window.__overdue);
    // a shift waits in the last chapter: watching the ending leaves it alone
    await page.evaluate(() => __overdue.startRun('story', 43, { dropOk: true, picked: true, noGuide: true })); await page.waitForTimeout(400); await page.reload(); await page.waitForFunction(() => window.__overdue);
    const run = () => page.evaluate(() => localStorage.getItem('overdue.run.v1')), waiting = await run();
    const cap = () => page.textContent('#btnStory .cap'), first = await cap(); await shot(page, `ending-offered-${size}-title`);
    await page.tap('#title [data-act=story]'); await page.tap(hit('b6')); await page.waitForSelector(hit('ending')); await page.waitForTimeout(900); await shot(page, `ending-offered-${size}-book`);
    const box = await page.evaluate(() => { const b = document.querySelector('#story .art-hit[data-id=ending]'), s = document.querySelector('#story .art-hit[data-id=start]'); return { h: b.offsetHeight, clear: b.offsetTop + b.offsetHeight <= s.offsetTop, card: !!document.querySelector('#story .art-hit[data-id=card]') }; });
    record(area, 'the title and the open book offer the ending', first === 'a book is waiting' && box.h >= 44 && box.clear && !box.card && !(await step(page)), JSON.stringify({ first, ...box }));
    await page.tap(hit('ending')); await at(page, 'offer'); await page.waitForTimeout(600); await page.keyboard.press('Escape');
    record(area, 'Escape goes back to the book, still offered', !(await step(page)) && !(await seen(page)) && !!(await page.$(hit('ending'))));
    await page.tap(hit('ending')); await until(page, 'offer', 2.9);
    record(area, 'it plays as after the fight: no Skip the first time', !(await page.$('#ending .end-skip')));
    await tap(page); await until(page, 'card', 1.1); await tap(page); await until(page, 'name', 3.7); await tap(page); await until(page, 'dawn', 1.2); await tap(page);
    await page.waitForSelector(hit('card')); await page.waitForTimeout(300); await shot(page, `ending-offered-${size}-signed`);
    record(area, 'then the open book again, signed, the offer gone, the waiting shift untouched', (await seen(page)) && !(await page.$(hit('ending'))) && /Start|Continue/.test(await page.getAttribute(hit('start'), 'aria-label')) && waiting !== null && (await run()) === waiting);
    await page.reload(); await page.waitForFunction(() => window.__overdue);
    record(area, 'the pointer on the title is gone', (await cap()) !== 'a book is waiting', await cap());
  });
  await flow('offered-gamepad', '844', async (page, area) => {
    await page.evaluate(finishAll); await page.reload(); await page.waitForFunction(() => window.__overdue);
    await page.evaluate(() => { window.__pad = []; navigator.getGamepads = () => [{ axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: window.__pad.includes(i) })) }]; });
    const press = async (i) => { await page.evaluate((i) => new Promise((r) => { window.__pad = [i]; requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { window.__pad = []; requestAnimationFrame(() => requestAnimationFrame(r)); }))); }), i); };
    await page.tap('#title [data-act=story]'); await page.tap(hit('b6')); await page.waitForSelector(hit('ending')); await page.waitForTimeout(900);
    for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.dataset.id === 'ending')); i++) await press(13);
    await press(0); await at(page, 'offer'); await page.waitForTimeout(600); await press(1);
    record(area, 'the pad reaches the button, and B leaves the ending', !(await step(page)) && !!(await page.$(hit('ending'))));
  });
  await flow('gamepad', '844', async (page, area) => {
    await page.evaluate(() => { window.__pad = []; navigator.getGamepads = () => [{ axes: [0, 0, 0, 0], buttons: Array.from({ length: 16 }, (_, i) => ({ pressed: window.__pad.includes(i) })) }]; });
    const press = async (i) => { await page.evaluate((i) => new Promise((r) => { window.__pad = [i]; requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { window.__pad = []; requestAnimationFrame(() => requestAnimationFrame(r)); }))); }), i); };
    await win(page); await until(page, 'offer', 2.9); await press(0); await until(page, 'card', 1.1); await press(0); await until(page, 'name', 3.7); await press(0); await until(page, 'dawn', 1.3); await press(0); await over(page);
    record(area, 'button A goes through all of it, the stamp too', await seen(page));
  });
  await flow('no-motion', '844', async (page, area) => {
    await win(page); await until(page, 'offer', 2.9); await tap(page); await until(page, 'card', 1.1); await tap(page); await until(page, 'name', 0.5); await shot(page, 'ending-still-overdue'); await until(page, 'name', 3.7); await shot(page, 'ending-still-name'); await tap(page); await until(page, 'dawn', 1.3); await tap(page); await over(page);
    record(area, 'the same steps with motion off', await seen(page));
  }, { reducedMotion: 'reduce' });
  await flow('broken-picture', '844', async (page, area) => {
    await page.evaluate(() => { const real = CanvasRenderingContext2D.prototype.drawImage; CanvasRenderingContext2D.prototype.drawImage = function (...a) { if (this.canvas.parentElement?.id === 'ending') throw new Error('qa: no picture'); return real.apply(this, a); }; });
    await page.evaluate((room) => { const O = __overdue; O.startRun('story', 43, { dropOk: true, picked: true, noGuide: true }); O.startWave(room); O.god(); window.__qaWin = setInterval(() => { if (O.game.state !== 'playing') return clearInterval(window.__qaWin); O.killAll(); }, 100); }, rooms);
    await page.waitForFunction(() => __overdue.game.state === 'gameover', null, { timeout: 60000 });
    record(area, 'a picture that fails to draw: the result comes at once, saved', await page.evaluate(() => !document.getElementById('ending') && JSON.parse(localStorage.getItem('overdue.progress.v1')).cleared.includes(43)));
  });
  return record.list;
}
