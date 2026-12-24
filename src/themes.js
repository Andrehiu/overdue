// Act themes (v1.16.0): one object per act, read by buildBackground() and the lamp glow in main.js.
// Pure data (no DOM) so it is unit-tested. Act I is exactly what the game always looked like; the
// lighting system (dark room, lamp pools, lantern) is NOT part of a theme, only colours are.
// Later acts (Overgrown Conservatory, Clockwork Archive) are one more entry each.
export const ACTS = [
  { act: 1, name: 'The Library', short: 'Book I', blurb: 'Ten chapters of the library, front desk to Restricted Section.' },
  { act: 2, name: 'The Sunken Stacks', short: 'Book II', blurb: 'The basement flooded. Stone walkways, deep water, cold lanterns.' },
];

const BOOKS_WARM = ['#c0392b', '#2980b9', '#27ae60', '#8e44ad', '#d35400', '#16a085', '#f1c40f', '#7f8c8d', '#e84393', '#2c3e50', '#b33939', '#218c74'];
// Cool, desaturated spines: slate, teal, moss, dusty violet, bone (never warm, never enemy red).
const BOOKS_COOL = ['#3b6b8a', '#4f8a8b', '#58795e', '#6c6a99', '#8aa0a8', '#2f4f66', '#7a8f6a', '#9aa7b0', '#46607f', '#5b7f95', '#6a7d86', '#3f7f74'];

export const THEMES = {
  1: {
    act: 1,
    floor: { kind: 'planks' },                       // per-wing hue/rug still come from the wing
    shelf: { shadow: '#4a2f18', body: '#5b3a1e', top: '#86592f', face: '#1c1008', faceLine: 'rgba(255,220,170,0.12)', inside: '#140b05', end: '#8a6a3a', rim: '#8a5a2b' },
    books: BOOKS_WARM,
    lamp: { base: '#2b1d10', bulb: '#ffd27a', glow: 'rgba(255,190,90,0.6)', brass: '#b8893a', brassHi: '#e3bd68', halo: 'rgba(255,200,110,0.34)' },
    wall: '#120b06',
  },
  2: {
    act: 2,
    floor: { kind: 'flagstone', stone: [196, 9, 14, 22], gap: 'rgba(0,0,0,0.5)', hue: 196, rug: '#173a44', rugLine: '#c9a227',
      // v1.24.1: the rug border is brass like Act I (it used to match the grey water lip) · 2.0.0: deep pools almost black in a stone rim (lip)
      water: { deep: '#02070d', ripple: 'rgba(150,225,235,0.1)', glint: 'rgba(150,205,220,0.12)', edge: '#090c12', lip: '#6b7682', lipIn: '#4c5763', lipHi: '#8b97a3' } },
    shelf: { shadow: '#2a3238', body: '#434e55', top: '#7d8c95', face: '#161c20', faceLine: 'rgba(190,225,240,0.12)', inside: '#0c1114', end: '#7d8c95', rim: '#6e7f89' },
    books: BOOKS_COOL,
    lamp: { base: '#1b2a30', bulb: '#d6f6ff', glow: 'rgba(130,215,235,0.55)', brass: '#a58a4c', brassHi: '#d9c183', halo: 'rgba(170,225,235,0.3)' },
    wall: '#070d10',
  },
};

/** v1.26.0: each Act II wing gets its own floor stone hue (+ saturation) and lamp tint, the way Act I wings each have a floor hue.
 *  Stone stays dark and low-saturation so enemies keep their contrast; water, rug border and shelves are shared by the act. */
export const WING_TINTS = {
  flooded:   { hue: 196, sat: 9,  lamp: { bulb: '#d6f6ff', glow: 'rgba(130,215,235,0.55)', halo: 'rgba(170,225,235,0.3)' } },    // cold blue (as before)
  cistern:   { hue: 140, sat: 11, lamp: { bulb: '#d9ffd6', glow: 'rgba(130,230,150,0.55)', halo: 'rgba(170,235,185,0.3)' } },    // mossy green
  tidepools: { hue: 52,  sat: 12, lamp: { bulb: '#fff1c8', glow: 'rgba(240,205,120,0.55)', halo: 'rgba(245,220,150,0.3)' } },    // wet sand, amber
  drydock:   { hue: 14,  sat: 9,  lamp: { bulb: '#ffe3cc', glow: 'rgba(240,160,100,0.52)', halo: 'rgba(245,185,140,0.3)' } },    // brick quay, copper
  harbour:   { hue: 232, sat: 14, lamp: { bulb: '#ffdca0', glow: 'rgba(255,170,80,0.55)', halo: 'rgba(255,195,120,0.32)' } },     // indigo night, lantern orange
  reservoir: { hue: 275, sat: 10, lamp: { bulb: '#ecdcff', glow: 'rgba(185,150,240,0.55)', halo: 'rgba(205,180,245,0.3)' } },    // dusky violet
  floodgates: { hue: 172, sat: 10, lamp: { bulb: '#d8fff0', glow: 'rgba(110,235,190,0.55)', halo: 'rgba(160,240,205,0.3)' } },   // verdigris gates, sea-green
  wreck:     { hue: 340, sat: 8,  deck: { hue: 24, sat: 26 }, lamp: { bulb: '#fff0dc', glow: 'rgba(255,215,170,0.5)', halo: 'rgba(255,225,190,0.3)' } },   // wine-dark stone, wet timber deck
};
/** How dark a room is far from any light, 0..1 (renderLights() in render.js), by book id. Brighter since 2.0.0: pools, tide, gears and vines have to read on a phone. */
export const DARK = { room: 0.5, horror: 0.66, unwritten: 0.8, title: 0.55, lightsOut: 0.8, lastPhase: 0.06 };   // room = every book not named, lost chapters and endless · lightsOut = at least this while you own the cursed perk · lastPhase is added in a boss's last phase
export const roomDark = (book, lightsOut = false) => Math.max(DARK[book] ?? DARK.room, lightsOut ? DARK.lightsOut : 0);

const themeCache = new Map();
/** A book file's theme (and, with `page` = {act, name, short, blurb}, its story-map page). `key` is what the book's chapter.theme names. */
export function registerTheme(key, theme, page) {
  THEMES[key] = theme; themeCache.clear();
  if (page?.name && !ACTS.some((a) => a.act === page.act)) ACTS.push({ act: page.act, name: page.name, short: page.short, blurb: page.blurb });
}
/** The theme for a wing (or null = Act I): the theme `key` (its chapter's; default its act) with the wing's stone hue and lamp tint applied. Cached, so repeated calls are free. */
export function themeFor(wing, key = wing?.act) {
  const base = themeOf(wing ? key : 1), tint = wing && WING_TINTS[wing.id];
  if (!tint) return base;
  if (!themeCache.has(wing.id)) themeCache.set(wing.id, { ...base, floor: { ...base.floor, stone: [tint.hue, tint.sat, ...base.floor.stone.slice(2)] }, lamp: { ...base.lamp, ...tint.lamp }, ...(tint.deck ? { deck: tint.deck } : {}) });
  return themeCache.get(wing.id);
}

/** The theme for an act number (unknown acts fall back to Act I). */
export const themeOf = (act) => THEMES[act] || THEMES[1];

/** v1.24.0: plank / flagstone lightness squeezed toward its mean (PLANK_FLAT = 0.7, so ~30% less plank-to-plank contrast; shadows and props show better). Same RNG draws as before. */
export const PLANK_FLAT = 0.7;
export const plankL = (l, mean = 19.5) => mean + (l - mean) * PLANK_FLAT;
