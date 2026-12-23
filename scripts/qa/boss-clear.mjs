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
  await stepTo("o.game.state === 'gameover'", 180, true);
  await page.evaluate(() => window.__overdue.freeze(false));
  // The Ghostwriter's closing lines must be gone once the stats are up: collect the text drawn over two more frames
  const behind = await page.evaluate(() => new Promise((done) => {
    const proto = CanvasRenderingContext2D.prototype, real = proto.fillText, seen = new Set();
    proto.fillText = function (text, ...a) { if (/Every author|nobody left|page is yours/.test(text)) seen.add(text); return real.call(this, text, ...a); };
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => { proto.fillText = real; done([...seen]); })));
  }));
  return { atOnce, end: await read(), behind };
}
