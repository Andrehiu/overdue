// What every book's fit file shares. A fit file turns a rule object into exactly what the art's draw call wants, writing into ONE figure
// object per monster (made once with figure()), so nothing is allocated per frame. Pure, no DOM. Tests: test/fit-<book>.test.js.
//
// A red shape in the art is where the MIDDLE of the player gets hit. The rules count a hit when 80% of the player's radius is inside an
// attack, so every fit adds `body(player)` to a half width or a radius: standing with your middle outside the red is always safe.

export const PLAYER_R = 11;
/** How far the player's middle may be from an attack and still be hit. share = the rules' own hitShare. */
export const body = (p, share = 0.8) => (p?.r ?? PLAYER_R) * share;

/** How far the player's middle may be from the middle of an enemy page and still be hit: the page's 5, the player's 11, less 2 (updateHazards in main.js). */
export const PAGE_REACH = 14;

/** One figure for one monster: keep it on the monster, give it to the fit and then to the art every frame. */
export const figure = (seed = 0) => ({ x: 0, y: 0, r: 0, state: '', t: 0, k: 0, facing: 0, flash: false, prev: '', seed });

/** Copy what every monster shares. `state` = the art's name for the state. */
export function pose(f, m, state, t = m.t, k = m.k) {
  if (f.state && f.state !== state) f.prev = f.state;
  f.x = m.x; f.y = m.y; f.r = m.r; f.state = state; f.t = t; f.k = k; f.facing = m.angle ?? m.facing ?? 0; f.flash = !!m.flash;
  return f;
}
/** The game's own moments, which the rules do not have: 'hit' (the white flash and wince) and 'defeated'. Call after the fit. t = seconds since, dur = how long it lasts. */
export function override(f, state, t, dur = 0.5) { f.state = state; f.t = t; f.k = Math.min(1, t / dur); return f; }
/** How close the player's middle must come to a monster's to be hurt by its body (enemies.js: both radii, less 3). */
export const contact = (m, p) => m.r + (p?.r ?? PLAYER_R) - 3;
