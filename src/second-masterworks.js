// The twelve second Masterworks (2.3): one per perk, chosen before a story run instead of the first. Different, not stronger.
// Pure: the cards and the rules' maths (test/second-masterworks.test.js). What they do in a room is in src/second-live.js.
// Without a choice nothing here is ever applied: every flag below is missing from `stats`, and the game plays exactly as before.
// Balance: scripts/masterworks-balance.mjs (clear rate within 7 points of the perk's first Masterwork, same chapter and seeds).

export const TUNE = {
  back: { mult: 0.9, speed: 1.25, life: 1.6, pierce: 1 },                    // books on their way back: damage, speed, longest way (s), extra enemies hit
  pile: { life: 3.5, r: 20, max: 6, near: 34, burst: 2 },                    // a pile of books that stops pages
  turn: { secs: 0.9, again: 5, pierce: 1 }  ,                                // a turned monster, and how soon it can be turned again
  bird: { share: 0.8, speed: 380, turn: 7, again: 0.45, scale: 2.7, r: 17 },
  volume: { mult: 1.15, scale: 2.3, r: 15, pierce: 1, saga: 1.2 },           // saga: what the first Masterwork's fan is worth per throw, in books
  fling: { mult: 5, pierce: 3, away: 0.8, scale: 1.4, orbit: 3 },
  pool: { r: 32, life: 1.3, max: 4, near: 22, tick: 0.3, ink: 0.35 }  ,
  bolt: { zaps: 8, mult: 1.9, r: 70, side: 0.5 },
  paper: { life: 3.5, max: 2, speed: 190, hit: 0.35, again: 0.45, r: 11 },
  guard: { range: 170, reach: 74, again: 0.85, back: 3 },                     // reach: how close a page must be; back: a batted page's damage
  sure: { every: 5, mult: 2 },
  word: { r: 170, mult: 7 },
};

const second = (perk, id, icon, short, name, fx, desc, apply) => ({ kind: 'master', second: true, max: 1, weight: 0, requires: [perk], id, icon, short, name, fx, desc, apply: (s) => { s.second = true; apply(s); } });
export const SECONDS = [
  second('bookmark', 's_return', '🪃', 'Return Slip', 'Return Slip', 'books fly back to you', 'Books fly back to you, hitting enemies on the way.', (s) => { s.flyback = true; }),
  second('spinebreaker', 's_barricade', '🧱', 'Barricade', 'Barricade', 'bursts leave piles that stop pages', 'Bursts hit twice as hard and leave a pile of books. Piles stop pages for a moment.', (s) => { s.barricade = true; s.burstMult *= TUNE.pile.burst; }),
  second('plottwist', 's_reversal', '↩️', 'Reversal', 'Role Reversal', 'pierced enemies walk the wrong way', 'Enemies your books pierce turn around and walk the wrong way. Books pierce 1 more.', (s) => { s.turnaround = true; s.pierce += TUNE.turn.pierce; }),
  second('dewey', 's_bird', '🦅', 'Great Bird', 'The Great Bird', 'one giant bird hunts for you', 'One giant bird hunts through everything until the room is clear.', (s) => { s.bird = true; }),
  second('trilogy', 's_volume', '📕', 'Omnibus', 'The Omnibus', 'all books merge into one', 'All the books of a throw merge into one enormous volume.', (s) => { s.volume = true; }),
  second('audiobook', 's_fling', '💿', 'Full Volume', 'Full Volume', 'a dash flings your orbit', '+3 orbiting books. Dashing flings them all outward; they come back a moment later.', (s) => { s.fling = true; s.orbiters += TUNE.fling.orbit; }),
  second('leakypen', 's_pools', '🫗', 'Spilled Ink', 'Spilled Ink', 'hits leave ink pools', 'Hits leave ink pools. Enemies that walk in are soaked and slowed.', (s) => { s.inkPools = true; }),
  second('static', 's_bolt', '⛈️', 'Thunderbolt', 'Thunderbolt', 'zaps charge one big bolt', 'Zaps charge up, then land as one big bolt.', (s) => { s.bolt = true; }),
  second('popup', 's_paper', '🦢', 'Paper Friends', 'Paper Friends', 'pops leave a paper creature', 'Pops leave a paper creature that fights for a few seconds. Up to 2 at once.', (s) => { s.paper = true; }),
  second('librarycat', 's_guard', '😼', 'Guard Cat', 'Guard Cat', 'the cat bats pages away', 'The cat stays close to you and bats pages back.', (s) => { s.guardCat = true; }),
  second('footnotes', 's_cited', '🖐️', 'Fifth Edition', 'Fifth Edition', 'every 5th throw always crits', 'Every 5th throw always crits, and hits twice as hard.', (s) => { s.sureEvery = TUNE.sure.every; }),
  second('lastchapter', 's_lastword', '📣', 'Last Word', 'The Last Word', 'losing a heart bursts around you', 'Losing a heart releases a huge burst around you, and sweeps nearby pages away.', (s) => { s.lastWord = true; }),
];
export const secondFor = (perkId) => SECONDS.find((u) => u.requires[0] === perkId);

let chosen = new Set();
/** The perks whose second Masterwork this run uses (startRun; story only). Unknown ids are dropped. */
export function chooseSeconds(perkIds = []) { chosen = new Set([...perkIds].filter(secondFor)); }
export const chosenSecond = (perkId) => (chosen.has(perkId) ? secondFor(perkId) : undefined);

/** Turn a velocity toward (dx, dy) by at most `max` radians and give it speed `sp`. Changes and returns b. */
export function steerTo(b, dx, dy, max, sp) {
  const cur = Math.atan2(b.vy, b.vx); let d = Math.atan2(dy, dx) - cur; d = Math.atan2(Math.sin(d), Math.cos(d));
  const a = cur + Math.max(-max, Math.min(max, d)); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; return b;
}
/** The Omnibus: what one volume hits for, in books: the straight books (each at its share), the angled ones, and the fan it replaces. */
export const volumeShare = (n, shareOf, angled) => { let sum = 1; for (let i = 1; i < n; i++) sum += shareOf(i); return (sum + angled + TUNE.volume.saga) * TUNE.volume.mult; };
/** Add a spot to a list with a cap: one close by is renewed instead, and a full list loses its oldest. Returns the spot. */
export function addSpot(list, spot, near, max) {
  const old = list.find((q) => (q.x - spot.x) ** 2 + (q.y - spot.y) ** 2 < near * near);
  if (old) { Object.assign(old, spot, { x: old.x, y: old.y }); return old; }
  if (list.length >= max) list.shift();
  list.push(spot); return spot;
}
export const age = (list, dt) => { for (let i = list.length - 1; i >= 0; i--) if ((list[i].life -= dt) <= 0) list.splice(i, 1); };
/** Thunderbolt: one more zap into the charge c = { n, sum }. Returns the bolt's damage when it is full, else 0. */
export function charge(c, hit) { c.n++; c.sum += hit; if (c.n < TUNE.bolt.zaps) return 0; const d = c.sum * TUNE.bolt.mult; c.n = 0; c.sum = 0; return d; }
export const isSure = (every, throws) => !!every && throws % every === 0;
/** Role Reversal: turn a monster for a moment. Bosses never turn; nobody turns twice within `again` seconds. */
export function turnBack(e, now) { if (e.type === 'boss' || e.fixed || now < (e.turnReady || 0)) return false; e.turnT = TUNE.turn.secs; e.turnReady = now + TUNE.turn.again; return true; }
