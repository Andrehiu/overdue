// A chapter is saved the moment its boss is beaten, not when the end screen opens: quitting (or swiping the app away) in between keeps it.
import { bossRoom } from '../../src/story.js';

/** `page` has window.__overdue (?debug=1). Beats the boss of `wing`, then reads the save at once and again on the end screen. */
export async function bossClear(page, wing) {
  await page.evaluate(([wing, room]) => { const o = window.__overdue; localStorage.removeItem('overdue.progress.v1'); o.startRun('story', wing); o.god(); o.startWave(room); }, [wing, bossRoom(wing)]);
  // Everything below is stepped, never waited for: the same game time passes however slow the machine is (limits are in game time).
  const stepTo = (src, seconds, sweep = false) => page.evaluate(([src, n, sweep]) => {
    const o = window.__overdue, done = new Function('o', 'wing', 'return ' + src[0]);
    o.freeze(true);   // the live loop stands still
    // swept every quarter second, not every step: each kill's hit-stop swallows steps
    for (let i = 0; i < n && !done(o, src[1]); i += 2) { if (sweep && i % 30 === 0 && o.game.state === 'playing') o.killAll(); o.stepN(2); }
    o.render();
  }, [[src, wing], seconds * 120, sweep]);
  await stepTo("o.enemies.some((e) => e.type === 'boss')", 60);
  const read = () => page.evaluate(() => { const o = window.__overdue, p = JSON.parse(localStorage.getItem('overdue.progress.v1')) || {}; return { state: o.game.state, cleared: p.cleared || [], fines: p.fines || 0, lifetime: p.lifetime || 0, best: p.best || {}, earned: o.game.fines, banked: o.game.banked?.banked }; });
  await page.evaluate(() => { const o = window.__overdue; for (let i = 0; i < 300 && o.enemies.some((e) => e.type === 'boss' && !e.dead); i++) { const b = o.enemies.find((e) => e.type === 'boss'); if (b.rev) b.rev.skip = true; o.stepN(2); o.damageEnemy(b, 1e7); o.stepN(2); } o.killAll(); o.stepN(6); });
  // until the chapter is saved, or the clear banner is up without it. The Ghostwriter's last scene stays 'playing', so there only the
  // save ends the wait early. (stragglers and late reinforcements are swept away meanwhile: a room with one left is not won yet)
  await stepTo("o.game.state !== 'playing' || (JSON.parse(localStorage.getItem('overdue.progress.v1'))?.cleared || []).includes(wing)", 120, true);
  const atOnce = await read();
  await page.evaluate(() => window.__overdue.freeze(false));   // the tap below is taken on the page's own clock, so the loop runs again
  // After The Ghostwriter one picture comes before the stats: tap it (it takes no tap in its first second)
  await page.waitForFunction(() => (window.__overdue.game.state === 'playing' && window.__overdue.killAll(), document.querySelector('#ending button')?.click(), window.__overdue.game.state === 'gameover'), null, { timeout: 90000, polling: 250 });
  return { atOnce, end: await read() };
}

/** The Ghostwriter falls while things are still on their way (a blot that splits a moment later, a queued helper, one being drawn in): nobody sweeps
 *  the room, the player stands still, and the last picture must come by itself. Returns { shown, wait: game seconds, left }. */
export async function lateArrivals(page) {
  await page.evaluate((room) => { const o = window.__overdue; o.unlockAll(); o.startRun('story', 43); o.god(); o.startWave(room); }, bossRoom(43));
  await page.waitForFunction(() => window.__overdue.enemies.some((e) => e.type === 'boss'), null, { timeout: 20000 });
  const from = await page.evaluate(() => {
    const o = window.__overdue, b = o.enemies.find((e) => e.type === 'boss'); if (b.rev) b.rev.skip = true; o.stepN(2);
    for (const [x, y] of [[200, 160], [700, 420]]) o.makeEnemy('blot', x, y);
    o.stepN(2); for (const e of [...o.enemies]) if (e.type === 'blot') o.damageEnemy(e, 1e7);   // they split a moment from now
    for (let i = 0; i < 300 && !b.dead; i++) { o.damageEnemy(b, 1e7); if (!b.dead) o.stepN(1); }
    o.spawnQueue?.push({ type: 'bunny', t: 0 }); o.telegraphs?.push({ type: 'notice', x: 300, y: 300, t: 0, dur: 0.85 });
    return { t: o.game.time, dead: !!b.dead };
  });
  const shown = await page.waitForSelector('#ending', { timeout: 60000 }).then(() => true, () => false);
  return { fell: from.dead, shown, ...(await page.evaluate((t) => ({ wait: +(window.__overdue.game.time - t).toFixed(1), left: window.__overdue.enemies.map((e) => e.type) }), from.t)) };
}

/** The Ghostwriter falls to real damage (killAll() skips his last scene): saved that moment, no words over it, nothing hurts, and the ending's first
 *  picture follows by itself after about 2 game seconds (0.3 more for the hit itself), or with a tap after its first second (quick taps before that do nothing). `shot(name)` takes a picture. */
export async function farewell(page, shot) {
  const fall = () => page.evaluate((room) => {
    const o = window.__overdue; localStorage.removeItem('overdue.progress.v1'); o.unlockAll(); o.freeze(true); o.startRun('story', 43, { dropOk: true, picked: true, noGuide: true }); o.startWave(room);
    const boss = () => o.enemies.find((e) => e.type === 'boss');
    for (let i = 0; i < 6000 && !boss(); i++) o.stepN(1);
    const b = boss(); if (b.rev) b.rev.skip = true; o.stepN(2);
    b.hp = b.maxHp * 0.15; for (let i = 0; i < 6000 && !(b.phase === 3 && !b.under); i++) { o.player.inv = 1; o.stepN(1); }   // as in a real fight: his last page, torn
    for (let i = 0; i < 600 && !b.dead; i++) { o.damageEnemy(b, 1e7); if (!b.dead) o.stepN(1); }
    window.__words = new Set(); const P = CanvasRenderingContext2D.prototype, real = P.fillText;
    P.fillText = function (s, ...a) { if (this.canvas === document.querySelector('canvas')) window.__words.add(String(s)); return real.call(this, s, ...a); };
    return { dead: !!b.dead, saved: (JSON.parse(localStorage.getItem('overdue.progress.v1'))?.cleared || []).includes(43), hp: o.player.hp, t: o.game.time };
  }, bossRoom(43));
  const first = await fall(), out = { ...first };
  for (const [name, n] of [['1', 24], ['2', 60], ['3', 132]]) { await page.evaluate((n) => { const o = window.__overdue; o.makeEnemy('bunny', o.player.x, o.player.y); o.stepN(n); o.render(); }, n); await shot?.(`farewell-${name}`); }
  Object.assign(out, await page.evaluate((t) => {
    const o = window.__overdue; for (let i = 0; i < 600 && o.game.state === 'playing'; i++) o.stepN(1); const scene = +(o.game.time - t).toFixed(2), hpAfter = o.player.hp;
    for (let i = 0; i < 1200 && !document.getElementById('ending'); i++) { o.stepN(1); if (i % 20 === 0) o.render(); }
    return { hpAfter, scene, wait: +(o.game.time - t).toFixed(2), step: document.getElementById('ending')?.dataset.step ?? null, words: [...window.__words] };
  }, first.t));
  await page.reload(); await page.waitForFunction(() => window.__overdue);
  const again = await fall();
  out.tapped = await page.evaluate((t) => { const o = window.__overdue; const tap = () => dispatchEvent(new PointerEvent('pointerdown')); for (let i = 0; i < 6; i++) { o.stepN(18); tap(); } const early = o.game.state === 'playing' ? +(o.game.time - t).toFixed(2) : 0; while (o.game.state === 'playing' && o.game.time - t < 1.45) o.stepN(1); tap(); for (let i = 0; i < 600 && o.game.state === 'playing'; i++) o.stepN(1); return { early, end: +(o.game.time - t).toFixed(2) }; }, again.t);
  return out;
}
