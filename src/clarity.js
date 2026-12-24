// Who comes first in a full room: how strong the rim round the librarian is, how much your own books fade over a boss's face, and
// when the room title and noise meter make way for a boss under them. Pure; drawn by src/art/rim.js, src/render.js and src/looks-live.js.

export const RIM = { near: 170, few: 4, many: 15, rest: 0.6 };   // things within `near` px; at `many` the rim is at full strength
const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** How many of the lists' things ({x, y, dead?}) are within RIM.near of p. */
export function crowdAt(p, ...lists) {
  let n = 0; const r2 = RIM.near * RIM.near;
  for (const list of lists) for (const t of list) { const x = t.x - p.x, y = t.y - p.y; if (!t.dead && x * x + y * y < r2) n++; }
  return n;
}
/** Rim strength 0.6..1 for n things near. */
export const rimAlpha = (n) => RIM.rest + (1 - RIM.rest) * clamp01((n - RIM.few) / (RIM.many - RIM.few));

/** Gone from sight. `under` alone only says books can't hit him: the Ghostwriter writes in plain view. */
const away = (b) => !b || b.dead || (b.under && b.bossKind === 'inkmaw');

export const OVER_BOSS = 0.4, SOFT = 26;   // your books over a boss; px from full fade to none, so nothing blinks at his edge
/** How visible a book of yours is at (x, y): 0.4 on the boss, 1 away from him. */
export function overBoss(x, y, b) {
  if (away(b)) return 1;
  const d = Math.hypot(x - b.x, y - b.y) - b.r;
  return OVER_BOSS + (1 - OVER_BOSS) * clamp01(d / SOFT);
}

export const UNDER_TITLE = 0.35;
const TALL = { grandfather: 140, ghostwriter: 100, inkmaw: 180, pen: 110, mort: 95, perennial: 95 };   // px he reaches above his middle; 130 with a prop on (src/art/author-props.js); the others: their radius
const LOW = { harbourmaster: 126, inkmaw: 50, mort: 75, pen: 60, perennial: 75, grandfather: 305, ghostwriter: 230 }, SIDE = { harbourmaster: 130, inkmaw: 140, mort: 80, pen: 60, perennial: 80, grandfather: 95, ghostwriter: 110 };   // below his middle, to either side
/** The box his picture fills (world px), or null. Inkmaw's shadow counts: it is how he arrives. */
export const bossBox = (b) => { if (!b || b.dead) return null; const up = TALL[b.bossKind] || b.r, side = SIDE[b.bossKind] || b.r; return { x: b.x - side, y: b.y - up, w: side * 2, h: up + (LOW[b.bossKind] || b.r) }; };
/** How visible the room title is over a boss: hidden while the Harbourmaster's cap is on it, faint over the others. */
export const titleAlpha = (b, box) => (!bossUnder(b, box) ? 1 : b.bossKind === 'harbourmaster' ? 0 : UNDER_TITLE);
const WIDE = { inkmaw: 140 };   // px he reaches to either side: his head on one, his coils on the other; the others: their radius
/** Is the boss under the box {x, y, w, h} (world px)? */
export function bossUnder(b, box) {
  if (away(b)) return false;
  const w = WIDE[b.bossKind] || b.r;
  return b.x + w > box.x && b.x - w < box.x + box.w && b.y + b.r > box.y && b.y - (b.prop ? 130 : TALL[b.bossKind] || b.r) < box.y + box.h;
}
