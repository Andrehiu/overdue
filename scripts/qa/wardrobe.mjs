// The Looks tab (2.2): real taps at every size asked for. Try on, buy with a double tap, too dear, wear, close and open again; nothing cut off, text 11 px, taps 44 px (40 at 667x331).
export const SIZES = [['844x390', 844, 390], ['667x331', 667, 331], ['951x669', 951, 669], ['ipad', 1180, 740], ['ipad-4x3', 1024, 768], ['portrait', 390, 844]];

export async function wardrobeCheck(browser, [name, width, height], url, shot) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  await ctx.addInitScript(() => {
    window.__qaNoNotice = true;
    if (!localStorage.getItem('overdue.progress.v1')) localStorage.setItem('overdue.progress.v1', JSON.stringify({ v: 1, fines: 1300, lifetime: 9000, cleared: [1, 2], unlocked: 3, reno: { spines: 10 } }));
  });
  const page = await ctx.newPage(), bad = [], errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${url}${url.includes('?') ? '&' : '?'}debug=1`); await page.waitForFunction(() => window.__overdue);
  const look = (id) => page.tap(`[data-look="${id}"]`), state = () => page.evaluate(() => ({ go: document.querySelector('.wr-go').textContent.trim(), off: document.querySelector('.wr-go').disabled, fines: __overdue.progress.fines, w: JSON.stringify(JSON.parse(localStorage.getItem('overdue.progress.v1')).wardrobe) }));
  const is = async (step, want) => { const s = await state(); for (const [k, v] of Object.entries(want)) if (s[k] !== v) bad.push(`${step}: ${k} is ${s[k]}, not ${v}`); };
  const open = async () => { await page.tap('#title [data-act="shop"]'); await page.tap('[data-shoptab="looks"]'); };
  const on = (outfit) => JSON.stringify({ own: ['sheriff'], outfit, cover: 'plain' });
  await open(); await is('open', { go: 'On', off: true, fines: 1300, w: undefined });
  const contrast = await page.evaluate(() => { const l = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, s = getComputedStyle(document.querySelector('.wr-go')), a = l(s.color), b = l(s.backgroundColor); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
  if (contrast < 4.5) bad.push(`"On" is ${contrast.toFixed(1)}:1`);
  if (await page.evaluate(() => { const b = document.querySelector('#shopList .buy:disabled'); return b && getComputedStyle(b).backgroundColor !== 'rgb(229, 213, 172)'; })) bad.push('a price tag too dear is not on paper');
  const note = (who) => page.evaluate((w) => { const O = __overdue; O.setProgress({ ...O.progress, books: { ...O.progress.books, librarians: ['cat'], who: w } }); document.querySelector('[data-shoptab="looks"]').click(); return document.querySelector('.wr-try small').textContent; }, who);
  if (await note('cat') !== 'Only the Book Courier wears it.' || await note('courier') !== 'Only a look. Plays the same.') bad.push('an outfit does not say who wears it');
  await look('sheriff'); await is('try on', { go: 'Buy 1,200', off: false, fines: 1300, w: undefined });
  const b = await page.locator('.wr-go').boundingBox(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.touchscreen.tap(x, y); await page.touchscreen.tap(x, y); await is('double tap on Buy', { go: 'On', fines: 100, w: on('sheriff') });
  await look('comic'); await page.touchscreen.tap(x, y); await is('too dear', { go: 'Buy 500', off: true, fines: 100, w: on('sheriff') });
  await look('courier'); await page.tap('.wr-go'); await is('take off', { go: 'On', w: on('courier') });
  await look('sheriff'); await is('owned', { go: 'Wear', off: false }); await page.tap('.wr-go'); await is('wear', { go: 'On', fines: 100, w: on('sheriff') });
  await page.reload(); await page.waitForFunction(() => window.__overdue); await open(); await is('after a reload', { go: 'On', fines: 100, w: on('sheriff') });
  await look('atlas');
  bad.push(...await page.evaluate((min) => {
    const s = document.querySelector('#shop'), out = [];
    if (s.scrollHeight > s.clientHeight + 1) out.push('the page scrolls');
    for (const e of s.querySelectorAll('.wardrobe :is(span, small, strong, h3, button)')) {
      if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) out.push(`cut off: ${e.textContent}`);
      if (parseFloat(getComputedStyle(e).fontSize) < 11) out.push(`under 11 px: ${e.textContent}`);
      if (e.tagName === 'BUTTON' && Math.min(e.offsetWidth, e.offsetHeight) < min) out.push(`small target: ${e.textContent}`);
    }
    return out;
  }, width === 667 ? 40 : 44));
  if (shot) await page.screenshot({ path: shot });
  await ctx.close();
  return [...bad, ...errors];
}
