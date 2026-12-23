// QA for the slow look moments: the 12 card loops, the 3/3 moment, the slow last hit and reduced motion (pictures in qa-report/moments/).
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const PERKS = ['leakypen', 'static', 'footnotes', 'bookmark', 'spinebreaker', 'plottwist', 'dewey', 'trilogy', 'audiobook', 'popup', 'librarycat', 'lastchapter'];
const LOOP = 2000;   // ms: one loop of a card picture (src/card-loops.js)

/** The 3/3 moment on a freshly opened ?debug=1 page. `held` = game time that ran while the room was held, watched in the page frame by
 *  frame (a clock read from outside drifts: a slow screenshot outlasts the whole moment). null = the room was never held. */
export async function threeThree(page, tap, shot) {
  await page.evaluate(() => {
    const o = window.__overdue; o.startRun('story', 1); for (let i = 0; i < 3; i++) o.grant('leakypen'); o.startWave(2); o.god();
    const t0 = o.game.time, was = o.holding;
    window.__hold = new Promise((done) => { const look = () => { if (o.holding) requestAnimationFrame(look); else done({ end: o.game.time, held: was ? o.game.time - t0 : null }); }; look(); });
  });
  const t = () => page.evaluate(() => window.__overdue.game.time);
  await page.waitForTimeout(500);   // wait-ok: the moment runs on the real clock
  if (!tap) {
    await page.screenshot({ path: shot });
    const { end, held } = await page.evaluate(() => window.__hold);
    await page.waitForFunction((end) => window.__overdue.game.time > end + 0.45, end, { timeout: 20000 }).catch(() => {});   // not moving: `later` says so
    return { held, later: (await t()) - end };
  }
  await page.touchscreen.tap(200, 150);
  const t1 = await t();
  await page.waitForTimeout(600);   // wait-ok
  return { then: (await t()) - t1 };
}

export async function captureMoments(browser, device, url, dir, name) {
  await mkdir(dir, { recursive: true });
  const ctx = await browser.newContext(device), page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const open = async (motion) => {
    await page.goto(`${url}?debug=1`);
    await page.evaluate((motion) => { localStorage.clear(); localStorage.setItem('overdue.settings.v1', JSON.stringify({ motion })); }, motion);
    await page.reload();
    await page.waitForFunction(() => window.__overdue);
  };
  const out = { errors };
  try {
    // the loops: put each of the 12 perks on a real card, three at a time
    const cards = async (motion) => {
      await open(motion);
      await page.evaluate(() => { const o = window.__overdue; o.startRun('story', 1); o.showUpgrades(); });
      await page.waitForFunction(() => document.querySelectorAll('#cards .card').length >= 3);
      const list = [];
      const frames = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      for (let i = 0; i < PERKS.length; i += 3) {
        await page.evaluate((ids) => document.querySelectorAll('#cards .card').forEach((c, n) => { if (n < 3) { c.dataset.perk = ids[n]; const q = c.querySelector('canvas'); if (q) delete q.dataset.still; } }), PERKS.slice(i, i + 3));
        // wait until the cards have landed (mid-deal they are tilted, so their boxes overlap), then for a frame drawn for these perks
        await page.waitForFunction(() => document.getAnimations().every((a) => a.animationName !== 'deal' || a.playState === 'finished'));
        await frames();
        await page.waitForFunction(() => [...document.querySelectorAll('#cards .card')].slice(0, 3).every((c) => { const q = c.querySelector('canvas'); return q && q.getContext('2d').getImageData(0, 0, q.width, q.height).data.some((v, k) => k % 4 === 3 && v > 0); }), null, { timeout: LOOP }).catch(() => {});   // not drawn: read() says so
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
        if (motion) await page.waitForFunction((pics) => [...document.querySelectorAll('#cards .card')].slice(0, 3).every((c, n) => c.querySelector('canvas')?.toDataURL() !== pics[n]), a.map((c) => c.pic), { timeout: LOOP }).catch(() => {});   // not moved: read() says so
        else { await page.waitForTimeout(450); await frames(); }   // wait-ok: a still picture stays still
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
        await page.waitForFunction(() => document.getAnimations().every((a) => a.animationName !== 'deal' || a.playState === 'finished') && [...document.querySelectorAll('#cards .card')].every((c) => c.querySelector('canvas')?.dataset.at));
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        const hand = await page.evaluate(() => {
          const up = document.querySelector('#upgrade'), fits = [...up.querySelectorAll('.card, .banish, #buildStrip')].every((e) => { const b = e.getBoundingClientRect(); return !b.height || (b.top >= 0 && b.bottom <= innerHeight + 0.5); });
          return { fits: fits && up.scrollHeight <= up.clientHeight, cards: [...up.querySelectorAll('#cards .card')].map((c) => ({ perk: c.dataset.perk, wide: (() => { const b = c.querySelector('canvas')?.getBoundingClientRect(); return !!b && b.height >= 43.5 && b.width >= c.getBoundingClientRect().width * 0.85; })() })) };
        });
        if (!hand.fits) out.overflow.push(hand.cards.map((c) => c.perk).join(' '));
        for (const c of hand.cards) seen.set(`${c.perk}@${level}`, c.wide);
      }
      await page.waitForTimeout(700);   // wait-ok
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
      // the share of each frame the simulation gets, measured in the page so a loaded machine reads the same
      const d = await page.evaluate(() => new Promise((done) => {
        const g = window.__overdue.game;
        let last = null, seen = 0, sim = 0, real = 0, waited = 0;
        const tick = (now) => {
          const dt = last === null ? 0 : Math.min(0.1, (now - last) / 1000);
          if (g.state === 'waveclear' || real > 0) { if (seen !== 0 && dt) { sim += g.time - seen; real += dt; } seen = g.time; }
          last = now;
          if (real >= 0.25 || ++waited > 600) done(sim / real); else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }));
      await page.screenshot({ path: join(dir, `${name}-last-hit${motion ? '' : '-still'}.png`) });
      return d;
    };
    out.slow = await last(true);
    out.noSlow = await last(false);
  } catch (e) { errors.push(e.message); }
  await ctx.close();
  return out;
}
