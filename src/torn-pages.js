// Torn pages, rules only (pure, unit-tested in test/torn-pages.test.js): which main chapter hides which lost chapter's page,
// when it comes out, and where it lands. torn-pages-live.js connects it to the game; the shelf shows hintFor().
import { bookOf, chapterOf, isLost } from './books.js';
import { NOISE } from './noise.js';
import { WINGS } from './story.js';

const at = (id) => NOISE.tiers.find((t) => t.id === id).at - 1e-9;
/** hiding wing -> the lost chapter its page opens, and how it comes out. */
export const PAGES = {
  // The Night Shift
  1: { lost: 3, when: 'loud' }, 2: { lost: 5, when: 'quiet' }, 4: { lost: 6, when: 'loud' }, 7: { lost: 8, when: 'quiet' }, 10: { lost: 9, when: 'loud' },
  // The Sunken Stacks
  11: { lost: 12, when: 'loud' }, 13: { lost: 14, when: 'quiet' }, 17: { lost: 16, when: 'loud' },
};
export const FIRST_ROOM = 2;
export const QUIET_S = 12;                     // seconds in a row below Murmur, counted while monsters are alive
export const NEAR = 100, FAR = 220;            // the page lands this far from the player, px

/** One line for the shelf: where to look for this lost chapter's page. '' for a wing that hides none. */
export function hintFor(lostWing) {
  const w = Object.keys(PAGES).find((k) => PAGES[k].lost === lostWing);
  if (!w || !isLost(lostWing)) return '';
  const name = WINGS[w - 1].name.replace(/^The /, 'the ');
  const where = `chapter ${chapterOf(+w)} (${name}) of ${bookOf(+w).name}`;
  return PAGES[w].when === 'loud' ? `Skip SHHH! and get loud to Riot in ${where}.` : `Stay quiet for ${QUIET_S} s in ${where}.`;
}

/** The same hint as two short sentences, for the narrow page of the open book; null for a wing that hides none. */
export function hintLines(lostWing) {
  const w = Object.keys(PAGES).find((k) => PAGES[k].lost === lostWing);
  if (!w) return null;
  return [`Hidden in chapter ${chapterOf(+w)}.`, PAGES[w].when === 'loud' ? 'Skip SHHH!, get to Riot there.' : `Stay quiet for ${QUIET_S} s there.`];
}

/** The line on the Paused screen: only where a page can drop right now (same rooms as newHunt). */
export function pauseClue(where) {
  const h = newHunt({ story: true, ...where });
  return h ? `A torn page hides here. ${h.when === 'loud' ? 'Skip SHHH! and get to Riot.' : `Stay quiet for ${QUIET_S} s.`}` : '';
}

/** The hunt for this room, or null: story rooms of a hiding chapter from room 2, never the boss room, never once it is owned. */
export function newHunt({ story, wing, room, boss, owned = [] }) {
  const p = PAGES[wing];
  if (!story || !p || boss || room < FIRST_ROOM || owned.includes(p.lost)) return null;
  return { wing, lost: p.lost, when: p.when, quiet: 0, out: false };
}

/** True once: the moment the page should drop. `alive` = monsters are in the room. */
export function stepHunt(h, dt, { noise, alive }) {
  if (!h || h.out) return false;
  if (h.when === 'loud') h.out = noise >= at('riot');
  else {
    if (noise >= at('murmur')) h.quiet = 0;
    else if (alive) h.quiet += dt;               // an empty moment between two waves neither counts nor resets
    h.out = h.quiet >= QUIET_S;
  }
  return h.out;
}

/**
 * A spot on open floor the player can walk to, NEAR..FAR px away (flood fill over the walk grid). Falls back to the reachable
 * cell closest to that band in a very cramped room. `clear(x, y)` = nothing important lies there; ignored when no spot is. { x, y } in px.
 */
export function landingSpot({ walk, cols, rows, cell, x, y, rng, clear = null }) {
  const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / cell))), cy = Math.max(0, Math.min(rows - 1, Math.floor(y / cell)));
  const seen = new Uint8Array(cols * rows), stack = [cy * cols + cx], good = [];
  let best = { x, y }, bestOff = Infinity;
  seen[stack[0]] = 1;
  while (stack.length) {
    const i = stack.pop(), a = i % cols, b = (i / cols) | 0;
    // away from the outer wall, so the glow is never cut off or under a corner button
    if (!walk[i] && a > 0 && b > 1 && a < cols - 1 && b < rows - 2) {
      const px = (a + 0.5) * cell, py = (b + 0.5) * cell, d = Math.hypot(px - x, py - y), off = Math.max(NEAR - d, d - FAR, 0);
      if (!off) good.push({ x: px, y: py });
      else if (off < bestOff) { bestOff = off; best = { x: px, y: py }; }
    }
    for (const [u, v] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) {
      const j = v * cols + u;
      if (u >= 0 && v >= 0 && u < cols && v < rows && !seen[j] && !walk[j]) { seen[j] = 1; stack.push(j); }
    }
  }
  const on = clear && good.length ? good.filter((p) => clear(p.x, p.y)) : [];
  if (on.length) return on[rng.int(0, on.length - 1)];
  return good.length ? good[rng.int(0, good.length - 1)] : best;
}
