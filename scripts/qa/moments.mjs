// QA for the slow look moments: the 12 card loops, the 3/3 moment, the slow last hit and reduced motion (pictures in qa-report/moments/).
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const PERKS = ['leakypen', 'static', 'footnotes', 'bookmark', 'spinebreaker', 'plottwist', 'dewey', 'trilogy', 'audiobook', 'popup', 'librarycat', 'lastchapter'];
const LOOP = 2000;   // ms: one loop of a card picture (src/card-loops.js)

// Everything here moves on the page's clock, which Playwright holds and the test advances (page.clock): a frame is 16 ms of game however
// slow the machine is, so nothing depends on how many real frames were drawn between two looks.
const run = async (page, ms) => { for (let t = 0; t < ms; t += 16) await page.clock.runFor(16); };
/** Step frames until `fn` is true in the page (CSS animations run on the real clock: a short real pause between steps lets them land). */
async function until(page, fn, arg, steps = 600) {
  for (let i = 0; i < steps; i++) {
    if (await page.evaluate(fn, arg)) return true;
    await page.clock.runFor(16); await new Promise((r) => setTimeout(r, 10));   // wait-ok: paced for CSS animations
  }
  return false;
}

/** The 3/3 moment on a freshly opened ?debug=1 page. `held` = game time that ran while the room was held, read at the last frame that
 *  was still held (the frame that lets go also steps the room). null = the room was never held. */
async function threeThree(page, tap, shot) {
  await page.evaluate(() => {
    const o = window.__overdue; o.startRun('story', 1); for (let i = 0; i < 3; i++) o.grant('leakypen'); o.startWave(2); o.god();
    const t0 = o.game.time, was = o.holding;
    let still = t0;
    window.__held = null;
    const look = () => { if (o.holding) { still = o.game.time; requestAnimationFrame(look); } else window.__held = { end: o.game.time, held: was ? still - t0 : null }; };
    look();
  });
  const t = () => page.evaluate(() => window.__overdue.game.time);
  await run(page, 500);
  if (!tap) {
    await page.screenshot({ path: shot });
    await until(page, () => window.__held);
    const { end, held } = await page.evaluate(() => window.__held);
    await run(page, 700);
    return { held, later: (await t()) - end };
  }
  await page.touchscreen.tap(200, 150);
  const t1 = await t();
  await run(page, 600);
  return { then: (await t()) - t1 };
}

export async function captureMoments(browser, device, url, dir, name) {
  await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext(device), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: 0 });
  let opened = 0;
  const open = async (motion) => {
    await page.goto(`${url}?debug=1`);
    await page.evaluate((motion) => { localStorage.clear(); localStorage.setItem('overdue.settings.v1', JSON.stringify({ motion })); }, motion);
    await page.reload();
    await until(page, () => window.__overdue);
    await page.clock.pauseAt(3600000 * ++opened);   // from here the page moves only when the test steps it
  };
  const out = { errors };
  try {
    // the loops: put each of the 12 perks on a real card, three at a time
    const cards = async (motion) => {
      await open(motion);
      await page.evaluate(() => { const o = window.__overdue; o.startRun('story', 1); o.showUpgrades(); });
      await until(page, () => document.querySelectorAll('#cards .card').length >= 3);
      const list = [];
      const frames = () => run(page, 32);
      for (let i = 0; i < PERKS.length; i += 3) {
        await page.evaluate((ids) => document.querySelectorAll('#cards .card').forEach((c, n) => { if (n < 3) { c.dataset.perk = ids[n]; const q = c.querySelector('canvas'); if (q) delete q.dataset.still; } }), PERKS.slice(i, i + 3));
        // wait until the cards have landed (mid-deal they are tilted, so their boxes overlap), then for a frame drawn for these perks
        await until(page, () => document.getAnimations().every((a) => a.animationName !== 'deal' || a.playState === 'finished'));
        await frames();
        await until(page, () => [...document.querySelectorAll('#cards .card')].slice(0, 3).every((c) => { const q = c.querySelector('canvas'); return q && q.getContext('2d').getImageData(0, 0, q.width, q.height).data.some((v, k) => k % 4 === 3 && v > 0); }), null, LOOP / 16);   // not drawn: read() says so
        const read = () => page.evaluate(() => [...document.querySelectorAll('#cards .card')].slice(0, 3).map((c) => {
          const q = c.querySelector('canvas'), box = q?.getBoundingClientRect(), card = c.getBoundingClientRect();
          // the picture: at least 44 px high, across the card, inside it, over no text, and the icon still shown
          const text = [...c.querySelectorAll('.icon, strong, .kw, .why, .gain, .hint, .lvl')].filter((e) => e.offsetHeight && e.textContent).map((e) => e.getBoundingClientRect());
          const wide = !!box && box.height >= 43.5 && box.width >= card.width * 0.85 && getComputedStyle(c.querySelector('.icon')).visibility === 'visible';
          const clear = wide && box.bottom <= card.bottom && text.every((t) => box.bottom <= t.top + 1 || box.top >= t.bottom - 1);
          return { perk: c.dataset.perk, drawn: !!q && q.getContext('2d').getImageData(0, 0, q.width, q.height).data.some((v, k) => k % 4 === 3 && v > 0), clear, wide, tall: Math.round(box?.height || 0), fits: card.right <= innerWidth && card.bottom <= innerHeight, pic: q?.toDataURL() };
        }));
        const a = await read();
        await page.screenshot({ path: join(dir, `${name}-cards-${motion ? '' : 'still-'}${i / 3 + 1}.png`) });
        // moving: a different picture within one whole loop. Still: nothing may change over a while.
        if (motion) await until(page, (pics) => [...document.querySelectorAll('#cards .card')].slice(0, 3).every((c, n) => c.querySelector('canvas')?.toDataURL() !== pics[n]), a.map((c) => c.pic), LOOP / 16);   // not moved: read() says so
        else await run(page, 450);   // a still picture stays still
        const b = await read();
        list.push(...a.map((c, n) => ({ ...c, moved: c.pic !== b[n].pic, pic: undefined })));
      }
      return { list, cost: await page.evaluate(() => { const c = window.__overdue.cardCost; return { mean: c.ms / c.frames, max: c.max }; }) };
    };
    out.cards = await cards(true);
    // how many of the 36 perk-and-level cards get the wide window, and whether the screen still holds everything
    await open(true);
    await page.evaluate(() => { const o = window.__overdue; o.startRun('story', 1); });
    const seen = new Map();
    out.overflow = [];
    // fixed hands, not dealt ones: the 36 perk-and-level cards, three at a time in PERKS order, so a result repeats
    for (const level of [1, 2, 3]) {
      for (let i = 0; i < PERKS.length; i += 3) {
        await page.evaluate(({ level, all, ids }) => { const o = window.__overdue; for (const id of all) o.game.owned[id] = level - 1; o.showUpgrades(); o.showCards(ids); }, { level, all: PERKS, ids: PERKS.slice(i, i + 3) });
        // wait for the drawn state, however slow the machine: fonts in, the deal over, every card's window placed, and one more frame
        await page.evaluate(() => document.fonts.ready);
        await until(page, () => document.getAnimations().every((a) => a.animationName !== 'deal' || a.playState === 'finished') && [...document.querySelectorAll('#cards .card')].every((c) => c.querySelector('canvas')?.dataset.at));
        await run(page, 32);
        const hand = await page.evaluate(() => {
          const up = document.querySelector('#upgrade'), fits = [...up.querySelectorAll('.card, .banish, #buildStrip')].every((e) => { const b = e.getBoundingClientRect(); return !b.height || (b.top >= 0 && b.bottom <= innerHeight + 0.5); });
          return { fits: fits && up.scrollHeight <= up.clientHeight, cards: [...up.querySelectorAll('#cards .card')].map((c) => ({ perk: c.dataset.perk, wide: (() => { const b = c.querySelector('canvas')?.getBoundingClientRect(); return !!b && b.height >= 43.5 && b.width >= c.getBoundingClientRect().width * 0.85; })() })) };
        });
        if (!hand.fits) out.overflow.push(hand.cards.map((c) => c.perk).join(' '));
        for (const c of hand.cards) seen.set(`${c.perk}@${level}`, c.wide);
      }
      await run(page, 700);
      await page.screenshot({ path: join(dir, `${name}-level-${level}.png`) });
    }
    out.wide = { of: seen.size, narrow: [...seen].filter(([, wide]) => !wide).map(([card]) => card) };
    out.still = await cards(false);

    // 3/3: the room holds before anything moves, then goes on; a tap skips it
    const moment = async (tap) => { await open(true); return threeThree(page, tap, join(dir, `${name}-moment.png`)); };
    out.moment = await moment(false);
    out.skip = await moment(true);

    // the last hit of a room: a real thrown book kills the only enemy left
    const last = async (motion) => {
      await open(motion);
      await page.evaluate(() => {
        const o = window.__overdue; o.startRun('story', 1); o.startWave(2); o.god(); o.drive(true); o.stepN(5); o.killAll();
        const p = o.player, e = o.makeEnemy('bunny', p.x + 70, p.y); e.hp = 0.01; e.speed = 0; o.drive(false); p.aim = 0; o.fire();
      });
      // the share of the clock the simulation gets once the room is won, over a quarter of a second of 16 ms frames
      await until(page, () => window.__overdue.game.state === 'waveclear');
      const t = () => page.evaluate(() => window.__overdue.game.time);
      await run(page, 16);
      const t0 = await t();
      await run(page, 256);
      const d = ((await t()) - t0) / 0.256;
      await page.screenshot({ path: join(dir, `${name}-last-hit${motion ? '' : '-still'}.png`) });
      return d;
    };
    out.slow = await last(true);
    out.noSlow = await last(false);
  } catch (e) { errors.push(e.message); }
  await ctx.close();
  return out;
}
