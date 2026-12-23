// A tip during a duel covers neither the bell (and its count) nor the hand panel the tip says to watch.

/** `page` has window.__overdue (?debug=1). Puts a two-line tip up in a duel room of `wing` and reads where it sits under the bell and by the hand. */
export async function duelTip(page, wing, room) {
  const until = (states) => page.evaluate((states) => { const o = window.__overdue; for (let i = 0; i < 5400 && !states.includes(o.duel?.duel?.state); i++) { o.stepN(1); o.player.hp = 999; } o.stepN(2); o.render(); }, states);
  const read = () => page.evaluate(() => {
    const o = window.__overdue, c = document.querySelector('canvas').getBoundingClientRect(), t = document.querySelector('#toast').getBoundingClientRect(), H = c.height, h = o.duel?.layout?.hand, s = Math.min(1, H / 375);
    const hit = (x, y, w, hh) => t.width > 0 && t.left < c.left + x + w && t.right > c.left + x && t.top < c.top + y + hh && t.bottom > c.top + y;
    return { state: o.duel?.duel?.state, tip: [t.left, t.top, t.width, t.height].map(Math.round), bell: hit(c.width / 2 - 40 * s, 0, 80 * s, 92 * s), hand: h ? hit(h.x, h.y, h.w, h.h) : null };
  });
  await page.evaluate(([wing, room]) => { const o = window.__overdue; o.drive(true); o.unlockAll(); o.freeze(false); o.startRun('story', wing); o.startWave(1); o.startWave(room); o.god(); }, [wing, room]);   // room 1 first: the chapter's duel starts over
  await until(['toll']);
  await page.evaluate(() => window.__overdue.toast('When the bell rings, watch his hand. Tap DRAW when it drops to clear the room.', 60000, true));
  await until(['toll']);
  const bell = await read();
  await until(['stare', 'ring', 'now']);
  const hand = await read();
  await page.evaluate(() => { const o = window.__overdue; document.querySelector('#toast').hidden = true; o.drive(false); });
  return { bell, hand };
}
