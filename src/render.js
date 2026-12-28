// Rendering: the background, lighting, every draw* function, the HUD and touch controls. Reads state.js; changes nothing in the game.
// Split out of main.js in v1.24.1 with no behaviour change.
import { ROUND, readable, signScale } from './roomtext.js';
import { bossLit, faint, BOSS_FLASH } from './flash.js';
import { drawFallen } from './boss-authors.js';
import { entranceOn, entranceHides, entranceNamed, entranceShake, drawEntranceFloor, drawEntranceTop } from './entrance-live.js';
import { NOISE, tierIndex, shhhNeed } from './noise.js';
import { $, fps, game, arena, ctx, settings, player, courier, stats, books, hazards, enemies, rings, telegraphs, flashes, wingDef, viewScale, dpr, canvas, pickups, puddles, orbitCalm, orbiterPositions, orbitRest, ORBIT_SCALE, cats, zaps, stamps, texts, uiK, touch, mouse, BOSS_TRANS, short, particles, isStory, UW, comboMult, spawnQueue, isSurvive, btnDash, btnShhh, UH, DEBUG, HITFX, PERF, LIGHTRES, stress, isNoisy, shhhReady, contentRect } from './state.js';
import * as lib from './librarian-live.js';
import { drawLooksFloor, looksOnFloor, drawLooksTop, drawWarmHit, drawLookThrown, drawLookOrbiter, drawSplitEnemy, drawLooksUnderfoot, drawLooksUnder, drawLooksOver, looksShake, looksHeadwear, liveHits, setShare, ownBolts, setLookScale } from './looks-live.js';
import { worn } from './wardrobe.js';
import { flyingCover } from './art/outfits.js';
import { drawTurned } from './art/looks-turned.js';
import { W, H, SAFE, CELL, COLS, ROWS, areaK, PORTRAIT } from './arena.js';
import { SHAKE, strength, aged, loadOf, shareOf, follow, harmless, harmlessRing, glowEach, pickupLook, blink, CALM } from './attention.js';
import { RIM, poolRim, rimSides } from './pool-rim.js';
import { under } from './btnfade.js';
import { crowdAt, rimAlpha, overBoss, titleAlpha, UNDER_TITLE, bossBox } from './clarity.js';
import { drawRim } from './art/rim.js';
import { vineRoom } from './mechanic-vines.js';
import { vineCells } from './vines.js';
import { mech } from './mechanics.js';
import { drawPage, drawPageNews } from './torn-pages-live.js';
import { planProps, drawProp } from './props.js';
import { studCount, heartsView, HEART_ROW, HEART_TIERS } from './courier.js';
import { drawHeart, heartPath } from './heart-art.js';
import { Rng, hashString, TAU, clamp } from './util.js';
import { WINGS, roomsIn, SURVIVE_SECONDS, chapterFor } from './story.js';
import { themeFor, plankL, DARK, roomDark } from './themes.js';
import { bookOf } from './books.js';
import { pieceFor } from './centrepiece.js';
import { drawCentrepiece } from './art/centrepieces.js';
import { isWaterType } from './water-enemies.js';
import { drawPuddles, drawPuddlesTop } from './art/puddles.js';
import { drawWade } from './art/sunken.js';
import { shadowK, drawWorms, drawEnemy as drawArtEnemy } from './enemy-art.js';
import { drawHarbourmaster } from './art/harbourmaster.js';
import { covered } from './pictures.js';
import { storyUp } from './letter-screen.js';
import { titleCovers } from './title-shelf-live.js';
import { motion } from './bookshelf.js';
import { drawHelperCat } from './art/cat.js';
import { drawDarkEdges } from './art/dark-monsters.js';
import { FX, fxDrawFloor, fxDrawWorld, fxDrawTop, fxInked, fxStreak } from './fx.js';
import { PLAYER } from './palette.js';
import { perfMark } from './perf.js';
import { poseOf } from './courier-motion.js';
import { drawCourier, drawCourierBelow, drawCourierAbove, courierGhost } from './courier-art.js';
import { tethered, TETHER, PUDDLE, puddleReach, puddleSlow, stampProgress, STAMP, stampWarn } from './editions.js';
import { MONSTERS, BOSSES, addMonster, addBoss, tells } from './monsters.js';
import { bossKind } from './bosses.js';
import { dashIsNoise } from './special-rooms.js';
import { bannerAlpha, clearOfLanding, LANDING_R, stripSpot } from './banner.js';
import { GUIDE_BEATS, guidePrompt } from './newplayer.js';
import { THIEF, DROP } from './events.js';
import { ZAP_LIFE } from './status.js';


// ======================================================================
// Background and lighting
// ======================================================================
/** The pre-rendered floor, shelves and rug for the current room (rebuilt by buildBackground()). */
export let bg = null;
export function buildBackground() {
  poolAt = -1;   // the lamp layer holds this room's pool rims
  bg = document.createElement('canvas');
  bg.width = W * 2; bg.height = H * 2; // render at 2x for crispness on HiDPI
  const g = bg.getContext('2d');
  g.scale(2, 2);
  const r = new Rng(hashString(`bg:${game.seed}:${game.wave}`));
  // Story wings each have their own floor colour and rug.
  const wing = game.mode === 'story' ? WINGS[game.wingN - 1] : null;
  const theme = themeFor(wing, wing && chapterFor(game.wingN).theme);
  const hue = wing ? wing.floorHue : 25, sat = wing && (wing.floorHue < 10 || wing.floorHue > 60) ? 18 : 35;
  // Floor: Act I wooden planks (unchanged), Act II flagstones
  const ph = 18;
  if (theme.floor.kind === 'flagstone') drawFlagstones(g, r, theme);
  else for (let y = 0; y < H; y += ph) {
    let x = -r.int(0, 120);
    while (x < W) {
      const len = r.int(90, 210);
      const l = plankL(r.int(16, 23));
      g.fillStyle = `hsl(${hue} ${sat}% ${l}%)`;
      g.fillRect(x, y, len, ph);
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1;   // v1.24.0: flatter planks (gap lines 0.35 -> 0.25)
      g.strokeRect(x + 0.5, y + 0.5, len, ph);
      g.strokeStyle = 'rgba(255,220,180,0.05)';
      for (let k = 0; k < 3; k++) { const gy = y + 3 + r.int(0, ph - 6); g.beginPath(); g.moveTo(x + 4, gy); g.lineTo(x + len - 4, gy + r.float(-1, 1)); g.stroke(); }
      x += len;
    }
  }
  waterTheme = arena.waterRects && theme.floor.water ? theme : null;
  if (waterTheme) drawWater(g, theme);
  if (arena.deck && theme.deck) drawDeck(g, r, theme);   // v1.30.0: the Wreck's plank floor, over the stone and under the rug
  // The middle of the room: endless and the Night Shift have the rug, every book its own pieces (src/centrepiece.js says which, or none)
  const piece = wing ? pieceFor(game.wingN, game.wave, roomsIn(game.wingN)) : 'rug';
  if (piece === 'rug') drawRug(g, wing ? wing.rug : '#4a1622', theme.floor.rugLine || '#c9a227');
  mech.paintFloor?.(g);   // the room's mechanic: flat floor marks, never solid
  if (piece && piece !== 'rug' && !arena.hullRects) drawCentrepiece(g, piece, ((SAFE.x0 + SAFE.x1 + 1) / 2) * CELL, ((SAFE.y0 + SAFE.y1 + 1) / 2) * CELL, hashString(`piece:${game.wingN}:${game.wave}`));   // over the book's own floor marks; a ship's deck stays bare
  // v1.26.0: a few dark props against the shelves (decoration only; shelves and their shadows draw over them)
  for (const p of planProps(arena, game.seed, game.wave, { cols: COLS, rows: ROWS, cell: CELL, safe: SAFE })) drawProp(g, p);
  if (arena.hullRects) for (const h of arena.hullRects) drawHullRail(g, h);   // v1.30.0: the ship's rails, under the masts (shelves)
  if (arena.hullRects) for (const y of [Math.round(arena.hullRects[0].y / CELL), Math.round(arena.hullRects[arena.hullRects.length - 1].y / CELL)]) {   // the gaps: pale, wet planks with a foam edge on the sea side, so they read as openings in the hull
    const top = y < ROWS / 2;
    for (let x = 0; x < COLS; x++) {
      if (arena.walk[y * COLS + x]) continue;
      g.fillStyle = 'rgba(205,235,225,0.24)'; g.fillRect(x * CELL, y * CELL, CELL, CELL);
      g.fillStyle = 'rgba(235,255,250,0.7)'; g.fillRect(x * CELL, top ? y * CELL : (y + 1) * CELL - 3, CELL, 3);
    }
  }
  // Shelves: soft contact shadow, wooden case with a lit top edge and a dark front face,
  // then spines with the odd gap, leaning book and bookend.
  for (const s of arena.rects) {
    if (arena.shape === 'hull') { drawMast(g, s); continue; }   // v1.30.0: the Wreck's shelves are masts
    const horiz = s.w >= s.h;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 16; g.shadowOffsetX = 5; g.shadowOffsetY = 9;
    g.fillStyle = theme.shelf.shadow; g.fillRect(s.x, s.y, s.w, s.h);
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(s.x + 6, s.y + 6, s.w, s.h);  // contact shadow
    g.fillStyle = theme.shelf.body; g.fillRect(s.x, s.y, s.w, s.h);
    g.fillStyle = theme.shelf.top; g.fillRect(s.x, s.y, s.w, 3);                 // lit top edge
    g.fillStyle = theme.shelf.face; g.fillRect(s.x, s.y + s.h - 7, s.w, 7);        // front face in shadow
    g.fillStyle = theme.shelf.faceLine; g.fillRect(s.x, s.y + s.h - 7, s.w, 1);
    g.fillStyle = theme.shelf.inside; g.fillRect(s.x + 3, s.y + 3, s.w - 6, s.h - 10); // inside of the case
    let p = 4;
    const lenAxis = horiz ? s.w : s.h - 7;
    const across = horiz ? s.h - 10 : s.w - 6;
    // bookends at both ends
    g.fillStyle = theme.shelf.end;
    if (horiz) { g.fillRect(s.x + 3, s.y + 3, 4, across); g.fillRect(s.x + s.w - 7, s.y + 3, 4, across); }
    else { g.fillRect(s.x + 3, s.y + 3, across, 4); g.fillRect(s.x + 3, s.y + lenAxis - 4, across, 4); }
    p += 4;
    while (p < lenAxis - 10) {
      const thick = r.int(4, 8);
      if (r.chance(0.07)) { p += r.int(3, 6); continue; } // gap where a book is checked out
      const depth = across - r.int(0, 5);
      const col = r.pick(theme.books);
      const lean = r.chance(0.07);
      g.save();
      if (horiz) {
        g.translate(s.x + p, s.y + 3 + (across - depth));
        if (lean) { g.translate(0, depth); g.rotate(-0.28); g.translate(0, -depth); }
        g.fillStyle = col; g.fillRect(0, 0, thick - 1, depth);
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(0, 2, thick - 1, 1.5);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(thick - 2, 0, 1, depth);
      } else {
        g.translate(s.x + 3 + (across - depth), s.y + p);
        if (lean) { g.rotate(0.28); }
        g.fillStyle = col; g.fillRect(0, 0, depth, thick - 1);
        g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(2, 0, 1.5, thick - 1);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, thick - 2, depth, 1);
      }
      g.restore();
      p += thick + (lean ? 3 : 0);
    }
    g.strokeStyle = theme.shelf.rim; g.lineWidth = 1.5; g.strokeRect(s.x + 0.75, s.y + 0.75, s.w - 1.5, s.h - 1.5);
    mech.paintShelf?.(g, s);   // the room's mechanic may dress the shelf (the Conservatory's ivy)
  }
  // v1.25.0: brass wall sconces (were flat yellow discs that read as pickups). Pools and lighting are unchanged: only the fixture is drawn.
  for (const [x, y] of LAMPS) drawSconce(g, x, y, theme.lamp);
  // Walls
  g.strokeStyle = theme.wall; g.lineWidth = 10; g.strokeRect(0, 0, W, H);
}

/** The central rug, with its flower. */
function drawRug(g, colour, border) {
  const rx = SAFE.x0 * CELL + 6, ry = SAFE.y0 * CELL + 6, rw = (SAFE.x1 - SAFE.x0 + 1) * CELL - 12, rh = (SAFE.y1 - SAFE.y0 + 1) * CELL - 12;
  g.fillStyle = colour; g.fillRect(rx, ry, rw, rh);
  g.strokeStyle = border; g.lineWidth = 3; g.strokeRect(rx + 6, ry + 6, rw - 12, rh - 12);
  g.lineWidth = 1; g.strokeRect(rx + 12, ry + 12, rw - 24, rh - 24);
  g.save(); g.translate(rx + rw / 2, ry + rh / 2);
  for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.fillStyle = 'rgba(201,162,39,0.35)'; g.beginPath(); g.ellipse(26, 0, 18, 6, 0, 0, TAU); g.fill(); }
  g.restore();
}

/** A brass sconce on the wall: backplate, arm, flared shade, a warm bulb at the open end and a small halo. Faces into the room. Baked into the background. */
function drawSconce(g, x, y, lamp) {
  const dx = W / 2 - x, dy = H / 2 - y;
  if (Math.abs(dx) / W <= Math.abs(dy) / H) return drawBracket(g, x, y, dy > 0 ? 1 : -1, lamp);   // top / bottom wall
  const a = dx > 0 ? 0 : Math.PI;
  g.save(); g.translate(x, y); g.rotate(a);
  const halo = g.createRadialGradient(8, 0, 0, 8, 0, 30);
  halo.addColorStop(0, lamp.halo); halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(8, 0, 30, 0, TAU); g.fill();
  g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = lamp.base;
  g.fillStyle = lamp.brass; g.beginPath(); g.rect(-19, -8, 8, 16); g.fill(); g.stroke();   // backplate on the wall
  g.fillStyle = lamp.brassHi; g.fillRect(-18, -7, 1.5, 14);
  g.fillStyle = lamp.brass; g.fillRect(-11, -2, 7, 4);                                       // arm
  g.beginPath(); g.moveTo(-5, -4); g.lineTo(7, -9); g.lineTo(7, 9); g.lineTo(-5, 4); g.closePath(); g.fill(); g.stroke();   // flared shade
  g.fillStyle = lamp.brassHi; g.beginPath(); g.moveTo(-4, -3.2); g.lineTo(6, -7.6); g.lineTo(6, -5.6); g.lineTo(-4, -1.6); g.closePath(); g.fill();
  g.fillStyle = lamp.bulb; g.beginPath(); g.ellipse(7, 0, 2.6, 7.4, 0, 0, TAU); g.fill();    // warm light at the open end (not a round disc)
  g.restore();
}

/** Top / bottom wall sconce (dir = 1 faces down, -1 faces up): a flat bracket seen edge-on, so it never reads as a cup. Same colours as the side ones. */
function drawBracket(g, x, y, dir, lamp) {
  g.save(); g.translate(x, y); g.scale(1, dir);
  if (dir > 0) g.globalAlpha = 0.3;   // the top one hangs behind "ROOM 5/7": only a hint of the fixture, and no bright bulb (its light is drawn elsewhere, unchanged)
  const halo = g.createRadialGradient(0, 4, 0, 0, 4, 30);
  halo.addColorStop(0, lamp.halo); halo.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(0, 4, 30, 0, TAU); g.fill();
  g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = lamp.base; g.fillStyle = lamp.brass;
  g.beginPath(); g.rect(-8, -19, 16, 8); g.fill(); g.stroke();                       // backplate on the wall
  g.fillStyle = lamp.brassHi; g.fillRect(-7, -18, 14, 1.5);
  g.fillStyle = lamp.brass; g.fillRect(-2, -11, 4, 4);                              // short arm
  g.beginPath(); g.rect(-12, -7, 24, 5); g.fill(); g.stroke();                       // flat shade, edge-on
  if (dir < 0) {
    g.fillStyle = lamp.brassHi; g.fillRect(-11, -6, 22, 1.5);
    g.fillStyle = lamp.bulb; g.beginPath(); g.ellipse(0, -0.5, 9, 2.2, 0, 0, TAU); g.fill();   // thin warm light strip
  }
  g.restore();
}

/** Act II floor: dark flagstones with mortar lines and a few cracks. Own RNG calls only run for Act II, so Act I's background is untouched. */
function drawFlagstones(g, r, theme) {
  const [h, sat, l0, l1] = theme.floor.stone, th = 30;
  for (let y = 0; y < H; y += th) {
    let x = -r.int(0, 60);
    while (x < W) {
      const len = r.int(54, 96);
      g.fillStyle = `hsl(${h + r.int(-4, 4)} ${sat}% ${plankL(r.int(l0, l1), (l0 + l1) / 2)}%)`;
      g.fillRect(x, y, len, th);
      g.strokeStyle = theme.floor.gap; g.lineWidth = 1.5; g.strokeRect(x + 0.5, y + 0.5, len, th);
      g.fillStyle = 'rgba(190,225,240,0.04)'; g.fillRect(x + 2, y + 2, len - 4, 2);
      if (r.chance(0.08)) { g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + r.int(6, len - 6), y + 3); g.lineTo(x + r.int(6, len - 6), y + th - 3); g.stroke(); }
      x += len;
    }
  }
}


/** A broken mast standing in the deck (2x2 cells): a round timber post with iron bands, a lit rim and a long shadow. Solid cover, like a shelf. */
function drawMast(g, s) {
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2, r = Math.min(s.w, s.h) / 2 - 5;
  g.fillStyle = 'rgba(0,0,0,0.32)'; g.beginPath(); g.ellipse(cx + 5, cy + 7, r + 5, r + 2, 0, 0, TAU); g.fill();
  g.fillStyle = '#3a2616'; g.beginPath(); g.arc(cx, cy, r + 3, 0, TAU); g.fill();
  g.fillStyle = '#8a6a44'; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  g.fillStyle = '#c4a06a'; g.beginPath(); g.arc(cx - 3, cy - 3, r * 0.62, 0, TAU); g.fill();
  g.strokeStyle = '#2a2d31'; g.lineWidth = 3;
  g.beginPath(); g.arc(cx, cy, r - 3, 0, TAU); g.stroke();
  g.strokeStyle = 'rgba(255,235,200,0.6)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r + 1.5, 0, TAU); g.stroke();
}

/** v1.30.0 the Wreck: weathered deck planks (dark wet timber, its own hue so it never reads as Act I's floor), baked into the background. */
function drawDeck(g, r, theme) {
  const d = arena.deck, { hue, sat } = theme.deck, ph = 18;
  g.save(); g.beginPath(); g.rect(d.x, d.y, d.w, d.h); g.clip();
  for (let y = d.y; y < d.y + d.h; y += ph) {
    let x = d.x - r.int(0, 100);
    while (x < d.x + d.w) {
      const len = r.int(80, 190);
      g.fillStyle = `hsl(${hue + r.int(-3, 3)} ${sat}% ${plankL(r.int(12, 18), 15)}%)`;
      g.fillRect(x, y, len, ph);
      g.strokeStyle = 'rgba(0,0,0,0.38)'; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, len, ph);
      if (r.chance(0.5)) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.arc(x + r.int(8, len - 8), y + 5 + r.int(0, ph - 10), 1.6, 0, TAU); g.fill(); }   // a nail head
      x += len;
    }
  }
  g.restore();
}
/** The hull rail: a dark timber bar with a lit top edge and plank seams every cell; the gaps between rails are the breaches. */
function drawHullRail(g, h) {
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(h.x, h.y + h.h, h.w, 4);   // contact shadow on the deck side
  g.fillStyle = '#2c1d12'; g.fillRect(h.x, h.y, h.w, h.h);
  g.fillStyle = '#6e4e30'; g.fillRect(h.x, h.y + 2, h.w, 7);
  g.fillStyle = 'rgba(255,225,185,0.4)'; g.fillRect(h.x, h.y + 2, h.w, 1.5);
  g.fillStyle = 'rgba(255,230,190,0.6)'; g.fillRect(h.x, h.y + h.h - 3, h.w, 2);   // the deck-side edge catches the light: the rail reads as a line
  g.fillStyle = '#b08a58'; g.fillRect(h.x, h.y, 5, h.h); g.fillRect(h.x + h.w - 5, h.y, 5, h.h);   // end posts: a gap starts and ends with a bright post
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1;
  for (let x = h.x + CELL; x < h.x + h.w - 1; x += CELL) { g.beginPath(); g.moveTo(x + 0.5, h.y + 2); g.lineTo(x + 0.5, h.y + h.h); g.stroke(); }
  g.strokeStyle = '#8a6a44'; g.lineWidth = 1.5; g.strokeRect(h.x + 0.75, h.y + 0.75, h.w - 1.5, h.h - 1.5);
}

/** Deep water, drawn once into the cached background: almost black, with a raised stone rim just inside the edge (it means "no way through";
 *  the rising water, which you can walk in, is pale). The faint ripple is drawn per frame by drawWaterLive() from two cached tiles. */
let pools = null;   // the current room's stone (rim) and the water inside it (open), as paths
function drawWater(g, theme) {
  const wt = theme.floor.water, path = (list) => { const p = new Path2D(); for (const r of list) p.rect(r.x, r.y, r.w, r.h); return p; };
  const { rim, open } = poolRim(arena.water, COLS, ROWS, CELL), sides = rimSides(arena.water, COLS, ROWS, CELL), stone = path(rim);
  pools = { rim: stone, open: path(open) };
  g.fillStyle = wt.deep; for (const w of arena.waterRects) g.fillRect(w.x, w.y, w.w, w.h);
  g.save(); g.clip(stone);
  g.fillStyle = wt.lip; g.fill(stone);
  g.fillStyle = wt.lipIn; for (const [x0, y0, x1, , south] of sides) if (south) g.fillRect(x0, y0 - RIM, x1 - x0, RIM);   // the near side shows its face, in shadow
  const lines = (width, color) => { g.lineWidth = width; g.strokeStyle = color; g.beginPath(); for (const [x0, y0, x1, y1] of sides) { g.moveTo(x0, y0); g.lineTo(x1, y1); } g.stroke(); };
  g.lineCap = 'square';
  lines(8, wt.lipHi); lines(4, wt.edge);   // centred on the pool's edge and clipped to the rim: half of each shows
  g.fillStyle = wt.edge;   // joints between the stones
  for (const [x0, y0, x1, y1] of sides) if ((x0 + y0) / CELL % 2) { if (y0 === y1) g.fillRect(x0 - 1, y0 - RIM, 2, RIM * 2); else g.fillRect(x0 - RIM, y0 - 1, RIM * 2, 2); }
  g.restore();
}
// Water motion (v1.24.0): two small tiles built once, tiled across each water rect with a slow drift.
let waterTheme = null, waterPat = null, glintPat = null;
function waterTile(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); draw(g, size); return c; }
function drawWaterLive() {
  if (!waterTheme || !arena.waterRects) return;
  const wt = waterTheme.floor.water;
  if (!waterPat) {
    const wr = new Rng(hashString('water-tile'));
    const ripple = waterTile(192, (g, n) => {   // arcs wrap around the tile edges so the drift has no seam
      g.strokeStyle = wt.ripple; g.lineWidth = 1.5;
      for (let i = 0; i < 9; i++) {
        const x = wr.float(0, n), y = wr.float(0, n), rw = wr.float(10, 26);
        for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
          g.beginPath(); g.ellipse(x + ox, y + oy, rw, rw * 0.32, 0, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
          g.beginPath(); g.ellipse(x + ox + 3, y + oy + 5, rw * 0.6, rw * 0.2, 0, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
        }
      }
    });
    const glint = waterTile(256, (g, n) => {   // soft pale reflections (blobs, not lines)
      for (let i = 0; i < 6; i++) {
        const x = wr.float(0, n), y = wr.float(0, n), rw = wr.float(16, 30);
        for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) {
          g.save(); g.translate(x + ox, y + oy); g.scale(1, 0.4);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, rw); gr.addColorStop(0, wt.glint); gr.addColorStop(1, 'rgba(190,240,245,0)');
          g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rw, 0, TAU); g.fill(); g.restore();
        }
      }
    });
    waterPat = ctx.createPattern(ripple, 'repeat'); glintPat = ctx.createPattern(glint, 'repeat');
  }
  const t = settings.motion ? game.time : 0;
  const lay = (pat, dx, dy) => { pat.setTransform(new DOMMatrix([1, 0, 0, 1, dx, dy])); ctx.fillStyle = pat; ctx.fill(pools.open); };
  lay(waterPat, t * 1.5, t * 0.8);                       // ripples drift ~1.7 px/s
  ctx.globalAlpha = 0.4 + 0.3 * Math.sin(game.time * 1.4);   // reflections pulse
  lay(glintPat, -t * 1.2, t * 0.5);                      // and drift the other way
  ctx.globalAlpha = 1;
}
// Four wall lamps; story rooms (bigger than the legacy grid) add one on the top and bottom wall so the extra floor is not darker.
function lampPositions() {
  const l = [[26, H * 0.3], [W - 26, H * 0.3], [26, H * 0.66], [W - 26, H * 0.66]];
  if (areaK() > 1.2) l.push([W / 2, 26], [W / 2, H - 26]);
  return l;
}
let LAMPS = lampPositions();
/** Where the wall lamps are, for a book's mechanic (The Quiet One makes them flicker). */
export const lampList = () => LAMPS;
/** Layout changed (new grid): re-place the lamps and resize the light layer. Called by applyLayout() in main.js. */
export function resetLights() {
  LAMPS = lampPositions();
  poolAt = -1;   // the cached lamp pools belong to the old layout: rebuild on the next frame
  lightCanvas.width = W * LS; lightCanvas.height = H * LS;
}

// Light layer: darkness with "holes" punched by light sprites (destination-out), at half resolution (?lightres= overrides it, measurement only).
const LS = LIGHTRES || 0.5;
const lightCanvas = document.createElement('canvas');
lightCanvas.width = W * LS; lightCanvas.height = H * LS;
const lctx = lightCanvas.getContext('2d');
const lightSprite = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); return c;
})();
const glowCache = new Map();
function glowSprite(color) {
  if (glowCache.has(color)) return glowCache.get(color);
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowCache.set(color, c); return c;
}

const RIM_LIFT = 0.5;
let poolBase = null, poolCtx = null, poolAt = -1;
function renderLights() {
  const room = roomDark(game.mode === 'story' ? bookOf(game.wingN)?.id : null, !!game.owned.lightsout);
  const darkness = game.state === 'title' ? DARK.title : game.boss && game.boss.phase === 3 ? room + DARK.lastPhase + Math.sin(game.time * 23) * 0.04 : room;
  // The lamp pools and the room-centre glow barely move (a ±4 px shimmer), so they are punched into a cached full-darkness layer that is rebuilt
  // at ~15 Hz and blitted once at the frame's darkness (same result as punching them every frame: darkness × Π(1 − alpha × sprite)).
  const L = (c, x, y, r, a = 1) => { c.globalAlpha = clamp(a, 0, 1); c.drawImage(lightSprite, (x - r) * LS, (y - r) * LS, r * 2 * LS, r * 2 * LS); };
  if (!poolBase || poolBase.width !== lightCanvas.width || poolBase.height !== lightCanvas.height || game.time - poolAt > 1 / 15 || game.time < poolAt) {
    if (!poolBase) { poolBase = document.createElement('canvas'); poolCtx = poolBase.getContext('2d'); }
    poolBase.width = lightCanvas.width; poolBase.height = lightCanvas.height; poolAt = game.time;   // (resizing clears it)
    poolCtx.fillStyle = 'rgb(6,4,18)'; poolCtx.fillRect(0, 0, poolBase.width, poolBase.height);
    poolCtx.globalCompositeOperation = 'destination-out';
    for (const [x, y] of LAMPS) L(poolCtx, x, y, 170 + Math.sin(game.time * 3 + x) * 4, 0.8);
    L(poolCtx, W / 2, H / 2, 200, 0.35);
    // The pools' stone rim keeps half its light far from the lamps, or "no way through" drowns in the dark. Thinner dark, not paint on top: a shot over the rim gets brighter, never dimmer.
    if (waterTheme && game.state !== 'title') { poolCtx.setTransform(LS, 0, 0, LS, 0, 0); poolCtx.globalAlpha = RIM_LIFT; poolCtx.fill(pools.rim); poolCtx.setTransform(1, 0, 0, 1, 0, 0); }
  }
  lctx.globalCompositeOperation = 'copy'; lctx.globalAlpha = darkness;
  lctx.drawImage(poolBase, 0, 0);
  lctx.globalCompositeOperation = 'destination-out';
  // Nearest-pixel for the moving punches: they are soft gradients, so it is within 3/255 of filtered, at a fraction of the cost (up to ~100 a frame).
  lctx.imageSmoothingEnabled = false;
  const Ld = (x, y, r, a = 1) => L(lctx, x, y, r, a);
  if (game.state !== 'gameover' && !(game.state === 'dying' && game.deathT < 1.2)) Ld(player.x, player.y, 230 * stats.lanternScale, 1);
  for (let i = 0; i < books.length && i < 24; i++) Ld(books[i].x, books[i].y, 55, 0.7); // light budget
  for (const h of hazards) Ld(h.x, h.y, 30, 0.5);
  if (arena.shape === 'hull') for (const m of arena.rects) Ld(m.x + m.w / 2, m.y + m.h / 2, 70, 0.55);   // v1.30.0: masts catch some light even far from a lamp, so the cover reads in a dim room
  let eliteLights = 0;
  for (const e of enemies) {
    if (e.type === 'boss') Ld(e.x, e.y, 160, 0.7);
    else if (e.elite && eliteLights++ < 12) Ld(e.x, e.y, 70, 0.5); // light budget for elites
    else if (e.type === 'golem') Ld(e.x, e.y, 60, 0.4);
    else if (arena.shape === 'hull' && isWaterType(e.type) && !e.under) Ld(e.x, e.y, 62, 0.75);   // v1.30.0: eels and boats out on the dark water stay readable in the hull room
  }
  for (const g of rings) Ld(g.x, g.y, g.r + 30, 0.3 * g.life);
  for (const t of telegraphs) Ld(t.x, t.y, 70, t.t / t.dur);
  for (const f of flashes) Ld(f.x, f.y, f.r, f.life / f.max);
  lctx.globalAlpha = 1;
  ctx.drawImage(lightCanvas, 0, 0, W, H);
  // Coloured additive glows on top
  ctx.globalCompositeOperation = 'lighter';
  const G = (x, y, r, c, a) => { ctx.globalAlpha = a; ctx.drawImage(glowSprite(c), x - r, y - r, r * 2, r * 2); };
  const lampGlow = themeFor(game.mode === 'story' ? wingDef() : null, game.mode === 'story' ? chapterFor(game.wingN).theme : undefined).lamp.glow;
  for (const [x, y] of LAMPS) { G(x, y, 90, lampGlow, 0.5); G(x, y, 42, lampGlow, 0.22); }   // v1.25.0: the pool is a little warmer at its centre
  const bookGlow = books.length > 24 ? 0.25 : 0.45;
  for (let i = 0; i < books.length && i < 24; i++) G(books[i].x, books[i].y, 22, books[i].color, bookGlow * strength('glow', share));
  for (const h of hazards) G(h.x, h.y, 18, 'rgba(255,80,80,1)', 0.6);
  const glowA = 0.4 * strength('glow', share) * glowEach(flashes.length);
  for (const f of flashes) if (f.color) G(f.x, f.y, f.r * 0.6, harmless(f.color), glowA * (f.life / f.max));
  if (game.boss) G(game.boss.x, game.boss.y, 120, game.boss.glow || 'rgba(120,70,255,1)', 0.35);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

// ======================================================================
// The frame: render() draws one frame, then the things it draws
// ======================================================================
// The floor is baked at 2x (bg). Rescaling it to the screen every frame costs more than copying it, so a copy at the canvas's own
// pixel size is kept and rebuilt when the room or the canvas scale changes. It is opaque, on the frame's clear colour.
const CLEAR = '#05030c';
let fit = null, fitOf = null, fitS = 0;
function fittedBg(s) {
  if (fitOf === bg && fitS === s) return fit;
  if (!fit) fit = document.createElement('canvas');
  fit.width = Math.ceil(W * s); fit.height = Math.ceil(H * s);
  const g = fit.getContext('2d', { alpha: false });
  g.fillStyle = CLEAR; g.fillRect(0, 0, fit.width, fit.height);
  g.scale(s, s); g.drawImage(bg, 0, 0, W, H);
  fitOf = bg; fitS = s;
  return fit;
}

// How full the room is, once a frame: every effect of yours takes its strength from this one share (src/attention.js).
let share = 1, shareT = 0;
function takeStock() {
  let scraps = 0, waves = 0; for (const q of HITFX) if (q.on && !q.hide) scraps++; for (const g of rings) if (g.friendly) waves++;
  const to = shareOf(loadOf({ hits: liveHits() + zaps.length, rings: waves, sparks: particles.length, scraps, books: books.length, foes: enemies.length, shots: hazards.length }));
  share = game.time < shareT ? to : follow(share, to, game.time - shareT); shareT = game.time; setShare(share);
}
export function render() {
  if (covered() || storyUp() || (game.state === 'title' && titleCovers())) return;   // the ending picture or the title fills the screen: nothing under it to draw
  const s = viewScale * dpr;
  setLookScale(s);
  const tr = game.trauma * game.trauma;
  const ox = settings.motion ? (Math.random() * 2 - 1) * tr * SHAKE : 0;
  const oy = (settings.motion ? (Math.random() * 2 - 1) * tr * SHAKE : 0) + looksShake() + entranceShake();
  const floor = bg && fittedBg(s), bx = Math.round(ox * s), by = Math.round(oy * s);   // whole pixels: a straight copy, even while shaking
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!floor || bx || by || canvas.width > floor.width || canvas.height > floor.height) { ctx.fillStyle = CLEAR; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  takeStock();
  ctx.setTransform(s, 0, 0, s, ox * s, oy * s);
  if (floor && !mech.drawRoom?.(ctx, floor, bg, lib.floorClear() ? looksOnFloor() : null)) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(floor, bx, by); ctx.setTransform(s, 0, 0, s, ox * s, oy * s); }
  if (waterTheme) drawWaterLive();
  drawLooksFloor(ctx);
  lib.drawFloor(ctx);

  mech.drawGround?.(ctx);   // the room's mechanic: under everything that lies on the floor (the Sunken Stacks' water)
  for (const t of telegraphs) drawTelegraph(t);
  mech.drawFloor?.(ctx);   // the room's mechanic: floor decals (wing 17's flooded stone)
  drawFallen(ctx);   // a beaten rogue author lies where it fell
  drawEntranceFloor(ctx);   // a new one's name, stamped on the floor
  drawPuddles(ctx, puddles, puddleReach(player.r), PUDDLE.life, settings.motion ? game.time : 0);   // floor decals: under every enemy, the player and the lighting (v1.22.0)
  if (FX) faint(ctx, strength('mark', share), () => fxDrawFloor(ctx));
  for (const e of enemies) { if (isWaterType(e.type) || e.fixed || entranceHides(e)) continue; const k = shadowK(e, settings.motion); ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(e.x + 2, e.y + e.r * 0.8, e.r * 0.75 * k, e.r * 0.32 * k, 0, 0, TAU); ctx.fill(); }
  const tE = PERF ? performance.now() : 0;
  drawWorms(ctx, enemies, settings.motion);
  for (let i = enemies.length - 1; i >= 0; i--) { if (entranceHides(enemies[i])) continue; drawSplitEnemy(ctx, enemies[i], drawEnemy); mech.drawWade?.(ctx, enemies[i]); }
  mech.drawOver?.(ctx);   // over the monsters, under the books, pages and player (The Western's dust)
  if (PERF) perfMark('enemies', performance.now() - tE);
  if (stats.ink || stats.chill || stats.staticChance) for (const e of enemies) if (e.inkT > 0 || e.chillT > 0 || e.frozenT > 0 || e.staticT > 0) { drawStatus(e); if (FX && e.inkT > 0) fxInked(ctx, e); }   // only runs with a status perk
  const calmBook = strength('book', share);
  for (const b of books) { if (FX && b.bn) faint(ctx, calmBook * 0.7, () => fxStreak(ctx, b)); ctx.globalAlpha = calmBook * overBoss(b.x, b.y, game.boss); drawThrownBook(b); ctx.globalAlpha = 1; }
  if (PERF) for (const b of stress.books) drawThrownBook(b);   // ?perf=1 stress (v1.28.2)
  for (const c of cats) drawHelperCat(ctx, c, game.time);   // behind the player, so a helper never covers your face
  if (game.state !== 'title' && game.state !== 'gameover' && !(game.state === 'dying' && game.deathT < 1.5)) {
    orbiterPositions().forEach((o, k) => { ctx.globalAlpha = Math.min(orbitRest[k] > 0 ? 0.4 : 1 - 0.55 * orbitCalm.k, overBoss(o.x, o.y, game.boss)); if (!drawLookOrbiter(ctx, o, ORBIT_SCALE)) drawBook(o.x, o.y, o.a * 2, PLAYER.orbit, ORBIT_SCALE); ctx.globalAlpha = 1; });
    const tP = PERF ? performance.now() : 0;
    drawPlayer();
    drawWading();
    if (PERF) perfMark('player', performance.now() - tP);
  }
  lib.drawRescue(ctx);
  for (const g of rings) if (g.friendly) drawRing(g);
  if (zaps.length && !ownBolts()) drawZaps();
  drawParticles();
  if (PERF) drawParticleList(stress.parts);
  if (FX) faint(ctx, strength('ring', share), () => fxDrawWorld(ctx));

  if (settings.lights) { renderLights(); darkEdges(); }
  drawPuddlesTop(ctx, puddles, puddleReach(player.r), player);
  drawLooksTop(ctx);
  drawWarmHit(ctx);
  mech.drawLit?.(ctx);   // after the lights, under every warning (the Conservatory's vine edges)
  lib.drawTop(ctx, touch.enabled ? 1.3 : 1);
  if (player.trail.length) drawDashTrail();
  if (FX) fxDrawTop(ctx);
  for (const k of pickups) drawPickup(k);   // above your own effects and the dark: rank 3 of src/attention.js
  mech.drawTells?.(ctx);
  if (tells) drawTells();   // after the lights, so a tell reads in the dark
  mech.drawAbove?.(ctx);
  if (game.state !== 'title' && game.state !== 'gameover' && game.state !== 'dying') drawPlayerRim();
  if (settings.lights && settings.motion && game.state !== 'gameover') drawMotes();   // above the dark overlay: they sit in the lamp pools
  // Bound Together tethers are hazards, so above the dark overlay like the stamps
  for (const e of enemies) if (e.lead && tethered(e)) drawTether(e, e.mate);
  for (const s of stamps) drawStamp(s);   // above the dark overlay on purpose: a hazard must read at a glance (lighting itself unchanged)
  for (const g of rings) if (!g.friendly) drawRing(g);
  drawHazards();   // rank 1: what can hurt you lies over everything in the room, the dark included
  drawPage(ctx);
  if (game.event) drawEvent(game.event);   // v1.29.0: thief and golden books also sit above the dark overlay, so they read in a dim room

  drawEntranceTop(ctx, drawPlayer, drawBossFrame);   // a story boss arrives: over everything in the room, under the HUD
  if (!entranceOn()) for (const t of texts) {
    ctx.globalAlpha = clamp(t.life / t.max * 1.5, 0, 1);
    ctx.font = `800 ${t.size}px ${ROUND}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(26,13,16,0.92)'; ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color; ctx.fillText(t.text, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  mech.drawMarker?.(ctx);   // a special room: the arrow over the next thing to do

  // Screen-space UI (no shake)
  ctx.setTransform(s, 0, 0, s, 0, 0);
  if (game.flash > 0) {
    ctx.fillStyle = `rgba(255,40,60,${(settings.motion ? 0.35 : 0.15) * game.flash})`;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.setTransform(s * uiK, 0, 0, s * uiK, 0, 0);   // HUD: drawn on the UW x UH canvas so it keeps its on-screen size
  if (game.state === 'playing' || game.state === 'waveclear' || game.state === 'dying') { drawHUD(); mech.drawHud?.(ctx, safeLeftHud() + 8, 70 * heartScale() + 8, HUD_UI); drawShhhHint(); drawPageNews(ctx); }
  ctx.setTransform(s, 0, 0, s, 0, 0);               // sticks and crosshair follow the finger in world coordinates (sizes scaled by uiK)
  if (touch.enabled && touch.moveId !== null) drawStick();
  if (aimStickShown()) drawAimStick();
  if (!touch.enabled && mouse.seen && (game.state === 'playing' || game.state === 'waveclear')) drawCrosshair();
}

/** A thrown book wearing its perk traits (see bookLook in palette.js). Rect-only drawing: 100+ can fly at once. */
function drawThrownBook(b) {
  if (b.hurled) return lib.drawPage(ctx, b);
  if (drawLookThrown(ctx, b)) return;
  const L = b.look;
  const own = worn.cover !== 'plain' && b.color === PLAYER.book;   // your own cover; a saga book keeps its green
  if (!L || L.plain) return own ? drawCover(b.x, b.y, b.rot, b.scale || 1) : drawBook(b.x, b.y, b.rot, b.color, b.scale || 1);
  const s = L.size * (b.scale || 1);
  ctx.save(); ctx.translate(b.x, b.y);
  ctx.rotate(L.pointed ? Math.atan2(b.vy, b.vx) : b.rot);
  const back = -7 * s;
  if (L.trail) { // Dewey: teal dots, longer per level
    const was = ctx.globalAlpha; ctx.fillStyle = PLAYER.trail;
    for (let i = 1, n = 2 + L.trail * 2; i <= n; i++) { ctx.globalAlpha = was * (1 - 0.8 * i / (n + 1)); ctx.fillRect(back - i * 6, -2 + Math.sin(i * 1.7 + game.time * 9) * 1.5, 4, 4); }
    ctx.globalAlpha = was;
  }
  if (L.ribbon) { // Bouncy Bookmark: gold ribbon flapping behind
    const w = Math.sin(game.time * 22 + b.spin) * 1.5;
    ctx.fillStyle = PLAYER.ribbon; ctx.fillRect(back - 6, 3 * s + w * 0.5, 8, 2); ctx.fillRect(back - 10, 4 * s + w, 5, 2);
  }
  ctx.scale(s, s);
  if (L.glint) { // Plot Twist: arrowhead
    ctx.fillStyle = PLAYER.glint; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(7, -4.5); ctx.lineTo(7, 4.5); ctx.fill();
  }
  if (own) { const c = flyingCover(); ctx.drawImage(c, -c.half, -c.half, c.half * 2, c.half * 2); }
  else {
    ctx.fillStyle = b.color; ctx.fillRect(-7, -5, 14, 10);
    ctx.fillStyle = '#f3ead2'; ctx.fillRect(-5, -4, 11, 8);
    ctx.fillStyle = b.color; ctx.fillRect(-7, -5, 3, 10);
  }
  if (L.crack) { ctx.fillStyle = PLAYER.crack; ctx.fillRect(-6.6, -4.5, 1.6, 3); ctx.fillRect(-5.6, -1.5, 1.6, 3); ctx.fillRect(-6.6, 1.5, 1.6, 3); }
  ctx.restore();
}

/** A plain throw in the cover you picked: one copy of a ready-made sprite. */
function drawCover(x, y, rot, scale) {
  const c = flyingCover();
  if (drawTurned(ctx, c, x, y, rot, scale)) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale); ctx.drawImage(c, -c.half, -c.half, c.half * 2, c.half * 2); ctx.restore();
}
function drawBook(x, y, rot, color, scale) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(scale, scale);
  ctx.fillStyle = color; ctx.fillRect(-7, -5, 14, 10);
  ctx.fillStyle = '#f3ead2'; ctx.fillRect(-5, -4, 11, 8);
  ctx.fillStyle = color; ctx.fillRect(-7, -5, 3, 10);
  ctx.restore();
}

/** v1.25.0 dash trail: up to 3 fading thin teal outlines of the cardigan (alpha <= 0.35), drawn after the dark overlay so they show at phone size. Outline only, so an enemy under one stays visible. Off with reduced motion (nothing is pushed). */
function drawDashTrail() {   // v1.31.0: up to 4 fading teal copies of the courier's silhouette
  const gs = touch.enabled ? 1.3 : 1, g = lib.active() ? lib.ghost() : courierGhost();
  for (const t of player.trail) {
    ctx.globalAlpha = 0.3 * clamp(t.life / 0.2, 0, 1);
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.a); ctx.scale(gs, gs);
    ctx.drawImage(g, -g.half, -g.half, g.half * 2, g.half * 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// v1.25.0 dust motes: 5 per lamp pool, 1-2 px, ~25% alpha, drifting slowly. Positions are a pure function of time (no allocation, no state).
const MOTES = 5;
function drawMotes() {
  const t = game.time;
  ctx.fillStyle = 'rgba(255,236,196,0.25)';
  for (let li = 0; li < LAMPS.length; li++) {
    const lx = LAMPS[li][0], ly = LAMPS[li][1];
    for (let m = 0; m < MOTES; m++) {
      const k = li * 7 + m * 13 + 1;                       // fixed per-mote seed
      const a = k * 2.399 + t * (0.05 + (k % 5) * 0.012);   // orbit angle, ~0.05-0.1 rad/s
      const r = 30 + (k * 37 % 90) + Math.sin(t * 0.3 + k) * 8;
      const sz = 1 + (k % 2);
      ctx.fillRect(lx + Math.cos(a) * r, ly + Math.sin(a) * r * 0.8 + Math.sin(t * 0.4 + k * 1.7) * 6, sz, sz);
    }
  }
}

/** The water line round the player's feet, whenever water slows them: the room's (mech.wading) or a Damp monster's puddle. */
const wadeEnv = { time: 0, motion: true }, wader = { x: 0, y: 0, r: 0 };
function drawWading() {
  const l = Math.max(mech.wading?.(player.x, player.y) || 0, puddles.length && puddleSlow(puddles, player.x, player.y, player.r) < 1 ? 1 : 0); if (!l) return;
  wadeEnv.time = game.time; wadeEnv.motion = settings.motion; wader.x = player.x; wader.y = player.y; wader.r = touch.enabled ? 21 : 16;   // as big as they are drawn, so it lies round the feet
  drawWade(ctx, wader, l, wadeEnv);
}
function drawPlayer() {
  const p = player, pose = poseOf(courier, p.aim, settings.motion), gs = touch.enabled ? 1.3 : 1;
  drawLooksUnderfoot(ctx, pose, gs);
  drawCourierBelow(ctx, courier);
  ctx.globalAlpha = p.inv > 0 && !lib.covered() && Math.floor(game.time * 18) % 2 ? 0.35 : 1;
  const sk = pose.shadowK;
  ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 10, 12 * sk, 5 * sk, 0, 0, TAU); ctx.fill();
  if (p.nookOn) { ctx.strokeStyle = 'rgba(123,216,143,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 9 + Math.sin(game.time * 8) * 1.5, 0, TAU); ctx.stroke(); }
  // Ground ring: always find yourself, even in a crowded fight
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 9 * gs, 18 * gs, 8 * gs, 0, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
  ctx.strokeStyle = 'rgba(243,230,200,0.65)'; ctx.lineWidth = 2.5; ctx.stroke();   // v1.24.0: pale ring (was gold, which read like a pickup)
  if (lib.active()) lib.drawBody(ctx, pose, studCount(game.kit), p.rapidT > 0, gs, () => drawLooksUnder(ctx, pose, gs), () => drawLooksOver(ctx, pose, gs));
  else {
    drawLooksUnder(ctx, pose, gs);
    drawCourier(ctx, p, pose, studCount(game.kit), p.rapidT > 0, gs, looksHeadwear());
    drawLooksOver(ctx, pose, gs);
  }
  ctx.save(); ctx.translate(p.x, p.y); if (touch.enabled) ctx.scale(1.3, 1.3); rim(13, 0.6); ctx.restore();
  if (lib.active()) lib.drawAbove(ctx, pose); else drawCourierAbove(ctx, courier, p, pose, looksHeadwear());
  ctx.globalAlpha = 1;
}

/** The rim round the body, above costume, effects and darkness, but under the due-date stamps: you find yourself first. Steady while the body blinks. */
function drawPlayerRim() {
  drawRim(ctx, game.who, player, poseOf(courier, player.aim, settings.motion), touch.enabled ? 1.3 : 1, rimAlpha(crowdAt(player, enemies, hazards, books)), looksHeadwear());
}

const OUTLINE = '#120a06';
/** Warm rim light on the upper-left edge (the lamps' side), in world orientation. */
function rim(r, a = 0.55) {
  ctx.strokeStyle = `rgba(255,226,170,${a})`; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, r - 1, Math.PI * 1.05, Math.PI * 1.6); ctx.stroke();
}

// What draws each type: its own `draw` in the monster table (src/monsters.js), else src/enemy-art.js.
const artEnv = { player: null, playing: false, motion: true };
const NEAR_GOAL = 80, GOAL_FLASH = 0.6;   // beside a special room's goal the white never gets stronger than this
function drawEnemy(e) {
  const draw = MONSTERS[e.type]?.draw;
  artEnv.player = player; artEnv.playing = game.state === 'playing'; artEnv.motion = settings.motion;
  const paint = draw || drawArtEnemy, spot = e.flash > 0 && !e.bossKind ? mech.goalSpot?.() : null;
  if (!(e.flash > 0) || e.bossKind) return paint(ctx, e, artEnv);
  const near = spot && Math.hypot(e.x - spot.x, e.y - spot.y) <= NEAR_GOAL, white = strength('white', share);
  const hit = e.flash; e.flash = 0; paint(ctx, e, artEnv); e.flash = hit; faint(ctx, near ? Math.min(GOAL_FLASH, white) : white, () => paint(ctx, e, artEnv));   // a tint over the monster, not a white blot
}
/** The common boss frame (turned toward the player, scaled, transforming); each boss draws itself inside it. `white` draws the art's white pose:
 *  bosses get it only as a faint copy on top (src/flash.js), so e.flash is off for the normal drawing. */
function drawBossFrame(ctx, e, white = false) {
  const look = Math.atan2(player.y - e.y, player.x - e.x), B = BOSSES[e.bossKind || 'author'], hit = e.flash;
  e.flash = white ? 1 : 0;
  ctx.save(); ctx.translate(e.x, e.y);
  if (B.plain) B.draw(ctx, e);   // draws its own poses: no turning, squash or shake
  else {
    if (e.vs !== 1) ctx.scale(e.vs, e.vs);
    if (e.trans > 0) { const k = 1 + 0.18 * Math.sin((e.trans / BOSS_TRANS) * Math.PI); ctx.scale(k, k); }
    if (e.stun > 0) { ctx.rotate(Math.sin(e.t * 20) * 0.15); }
    if (B.world) { ctx.restore(); ctx.save(); B.draw(ctx, e); } else B.draw(ctx, e, look, white);
  }
  ctx.restore(); e.flash = hit;
}
addMonster('boss', { draw: (ctx, e) => drawBossFrame(ctx, e) });
addBoss('author', { draw: (g, e, look, white) => drawBoss(e, look, white) });
addBoss('harbourmaster', { draw: drawHarbourmaster });

/** A thin moonlit edge on every monster outside the light (src/art/dark-monsters.js). The lights are untouched. */
const darkLight = { lamps: null, player: null, reach: 230, W: 0, H: 0, boss: null, hull: false };
let darkT = 0;
const drawOnto = (g, e) => { const draw = e.paint || MONSTERS[e.type]?.draw || drawArtEnemy; draw(g, e, artEnv); };
function darkEdges() {
  const dt = Math.max(0, Math.min(0.1, game.time - darkT)); darkT = game.time;
  if (!enemies.length || game.state === 'title' || game.state === 'gameover') return;
  Object.assign(darkLight, { lamps: LAMPS, player, reach: 230 * stats.lanternScale, W, H, boss: game.boss, hull: arena.shape === 'hull' });
  artEnv.player = player; artEnv.playing = game.state === 'playing'; artEnv.motion = settings.motion;
  const book = isStory() ? bookOf(game.wingN)?.id : ''; darkLight.bright = book === 'horror' || book === 'unwritten';
  drawDarkEdges(ctx, enemies, drawOnto, darkLight, dt);
  const more = mech.litToo?.(); if (more?.length) drawDarkEdges(ctx, more, drawOnto, darkLight, dt, true);
}
function drawTells() {
  for (const e of enemies) {
    if (entranceHides(e)) continue;
    if (!e.bossKind) { MONSTERS[e.type]?.tell?.(ctx, e); continue; }
    const hit = e.flash; e.flash = 0; MONSTERS[e.type]?.tell?.(ctx, e); BOSSES[e.bossKind].tell?.(ctx, e); e.flash = hit;
    // after the lit layer, or that would paint over it
    if (bossLit(e, game.time, hit > 0, e.trans, BOSS_TRANS)) faint(ctx, BOSS_FLASH.alpha, () => drawBossFrame(ctx, e, true));
  }
}

function drawBoss(e, look, white) {
  const flap = Math.sin(e.t * 6) * 0.25;
  if (e.mode === 'windup') { ctx.strokeStyle = 'rgba(255,60,60,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(e.cAim) * 600, Math.sin(e.cAim) * 600); ctx.stroke(); }
  // Open tome in this author's own binding: covers, gold corner foil, pages
  for (const s of [-1, 1]) {
    ctx.save(); ctx.scale(s, 1); ctx.rotate(flap * s * 0.3);
    ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.roundRect(-1, -36, 50, 72, 7); ctx.fill();
    ctx.fillStyle = white ? '#fff' : e.cover || '#3b1d8f'; ctx.beginPath(); ctx.roundRect(0, -34, 47, 68, 6); ctx.fill();
    ctx.fillStyle = '#d4a72c';
    for (const cy of [-34, 34]) { ctx.beginPath(); ctx.moveTo(47, cy); ctx.lineTo(39, cy); ctx.lineTo(47, cy - Math.sign(cy) * 8); ctx.fill(); }
    ctx.fillStyle = '#f3ead2'; ctx.fillRect(8, -26, 31, 52);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1;
    for (let y = -20; y < 22; y += 6) { ctx.beginPath(); ctx.moveTo(12, y); ctx.lineTo(35, y); ctx.stroke(); }
    ctx.restore();
  }
  // Spine with the author's name in gold
  ctx.fillStyle = e.spineCol || '#2a0f66'; ctx.fillRect(-6, -37, 12, 74);
  // Foil name plate under the tome
  const label = short(e.name.toUpperCase(), 16);
  const up = signScale(9); ctx.save(); ctx.translate(0, 38.5); ctx.scale(up, up); ctx.translate(0, -38.5);   // the plate hangs under the tome and grows downwards
  ctx.font = `800 9px ${ROUND}`;
  const pw = Math.max(48, ctx.measureText(label).width + 14);
  ctx.fillStyle = OUTLINE; ctx.beginPath(); ctx.roundRect(-pw / 2 - 1.5, 38.5, pw + 3, 17, 4); ctx.fill();
  ctx.fillStyle = e.spineCol || '#2a0f66'; ctx.beginPath(); ctx.roundRect(-pw / 2, 40, pw, 14, 3); ctx.fill();
  ctx.strokeStyle = '#d4a72c'; ctx.lineWidth = 1; ctx.strokeRect(-pw / 2 + 2.5, 42.5, pw - 5, 9);
  ctx.fillStyle = '#e8c35a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, 0, 47.5);
  ctx.textBaseline = 'alphabetic'; ctx.restore();
  // The eye, set into the spine
  ctx.fillStyle = '#120a06'; ctx.beginPath(); ctx.ellipse(0, 0, 18.5, 13.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 17, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = e.phase === 3 ? '#ff2d55' : e.iris || '#6c3cff'; ctx.beginPath(); ctx.arc(Math.cos(look) * 6, Math.sin(look) * 4, 7, 0, TAU); ctx.fill();
  ctx.fillStyle = '#000'; ctx.beginPath(); ctx.arc(Math.cos(look) * 7, Math.sin(look) * 5, 3, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(Math.cos(look) * 6 - 2.5, Math.sin(look) * 4 - 2.5, 1.6, 0, TAU); ctx.fill();
}

const TETHER_DASH = [5, 3];
/** Bound Together tether: a thin enemy-pink dashed line between the pair; pulses white while it is stretched toward snapping. */
function drawTether(a, b) {
  const stretch = a.farT > 0 ? Math.min(1, a.farT / TETHER_BREAK) : 0, pulse = stretch > 0 && Math.sin(game.time * 30) > 0;
  ctx.save();
  ctx.lineCap = 'round'; ctx.setLineDash(TETHER_DASH); ctx.lineDashOffset = -game.time * 14;
  ctx.strokeStyle = 'rgba(18,10,6,0.7)'; ctx.lineWidth = 4.5;   // dark under-line so it reads on any floor
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.strokeStyle = pulse ? '#ffffff' : '#ff6b81'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.restore();
}
const TETHER_BREAK = TETHER.breakAfter;
/** Due Date stamp (v1.21.1): bright enemy-red ring + faint fill, an arc that sweeps closed over 1.2 s, whiter pulse in the last 0.25 s. */
function drawStamp(s) {
  const k = stampProgress(s), r = STAMP.r, warn = stampWarn(s), pulse = warn && Math.sin(s.t * 50) > 0;
  ctx.fillStyle = pulse ? 'rgba(255,200,205,0.28)' : 'rgba(255,77,94,0.15)';
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,77,94,0.45)'; ctx.lineWidth = 2.5;   // full ring (the track)
  ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.stroke();
  ctx.strokeStyle = pulse ? '#ffffff' : '#ff4d5e'; ctx.lineWidth = warn ? 3.5 : 2.5;   // sweeping arc: closes at k = 1
  ctx.beginPath(); ctx.arc(s.x, s.y, r, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
}
function drawTelegraph(t) {
  const k = t.t / t.dur;
  const r = t.type === 'boss' ? 46 : 16;
  ctx.strokeStyle = `rgba(180,140,255,${0.3 + k * 0.6})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(t.x, t.y, r * (1.6 - k * 0.6), 0, TAU); ctx.stroke();
  ctx.fillStyle = `rgba(180,140,255,${k * 0.35})`; ctx.beginPath(); ctx.arc(t.x, t.y, r * k, 0, TAU); ctx.fill();
}

/** Room events (v1.29.0). Teal-blue ring on the thief and a white-gold shimmer on the books: neither is an enemy red/pink/orange, a hazard page or a coin. */
function drawEvent(ev) {
  const pulse = settings.motion ? 0.5 + 0.5 * Math.sin(game.time * 8) : 0.5;   // reduced motion: steady rings, no blinking
  if (ev.kind === 'thief' && ev.th && !ev.done) {
    const th = ev.th, left = 10 - th.t;
    if (left < 2.5 && settings.motion && Math.floor(game.time * 8) % 2) return;   // blinks when about to escape
    const x = th.x, y = th.y + Math.sin(th.t * 12) * 1.5, flash = th.hitT > 0;
    ctx.fillStyle = 'rgba(76,201,240,0.18)'; ctx.beginPath(); ctx.arc(x, y, 26 + pulse * 3, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(76,201,240,${0.75 + pulse * 0.25})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, 21 + pulse * 2, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, 24 + pulse * 2, 0, TAU); ctx.stroke();
    const face = th.pvx < 0 ? -1 : 1;
    ctx.fillStyle = '#10222c'; ctx.beginPath(); ctx.ellipse(x, y + 3, 11, 13, 0, 0, TAU); ctx.fill();           // hooded body
    ctx.fillStyle = flash ? '#fff' : '#27465a'; ctx.beginPath(); ctx.arc(x, y - 6, 8, 0, TAU); ctx.fill();       // hood
    ctx.fillStyle = '#4cc9f0'; ctx.fillRect(x + face * 2 - 1, y - 7, 2, 3); ctx.fillRect(x + face * 5 - 1, y - 7, 2, 3);   // eyes
    ctx.fillStyle = '#7a5410'; ctx.fillRect(x + face * 9 - 6, y + 1, 12, 14);                                      // the stolen book: glowing gold
    ctx.fillStyle = '#ffd54a'; ctx.fillRect(x + face * 9 - 5, y + 2, 10, 12);
    ctx.fillStyle = '#fff6c8'; ctx.fillRect(x + face * 9 - 3, y + 5, 6, 2); ctx.fillRect(x + face * 9 - 3, y + 9, 6, 2);
    for (let i = 0; i < THIEF.hp; i++) { ctx.fillStyle = i < th.hp ? '#4cc9f0' : 'rgba(255,255,255,0.2)'; ctx.fillRect(x - 11 + i * 8, y - 28, 6, 4); }   // hits left
  }
  if (ev.kind === 'drop') for (const k of pickups) {
    if (k.type !== 'goldbook') continue;
    const fade = k.life < 1 ? Math.max(0.15, k.life) : 1, drop = k.fall > 0 ? -(k.fall / 0.35) * 60 : 0, bob = k.fall > 0 ? 0 : Math.sin(k.t * 5) * 2;
    if (k.life < 1 && settings.motion && Math.floor(k.t * 12) % 2) continue;
    ctx.globalAlpha = fade;
    if (!drop) { ctx.fillStyle = 'rgba(255,240,170,0.2)'; ctx.beginPath(); ctx.arc(k.x, k.y, 20 + pulse * 3, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff6c8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(k.x, k.y, 17 + pulse * 2, 0, TAU); ctx.stroke(); }
    const y = k.y + drop + bob;
    ctx.fillStyle = '#7a5410'; ctx.fillRect(k.x - 9, y - 11, 18, 22);
    ctx.fillStyle = '#ffd54a'; ctx.fillRect(k.x - 8, y - 10, 16, 20);
    ctx.fillStyle = '#b8860b'; ctx.fillRect(k.x - 8, y - 10, 4, 20);
    ctx.fillStyle = '#fff6c8'; ctx.fillRect(k.x - 2, y - 5, 8, 2); ctx.fillRect(k.x - 2, y, 8, 2);
    ctx.fillStyle = '#fff'; ctx.fillRect(k.x + 8 + Math.sin(k.t * 9) * 2, y - 12, 3, 3);   // sparkle
    ctx.globalAlpha = 1;
  }
}

/** A light, a pale edge and a slow pulse behind what you can pick up (sizes: src/attention.js). Over your own effects and the dark, under every enemy shot. */
function drawPickup(k) {
  if (k.type === 'goldbook') return;   // drawn by drawEvent, above the dark overlay
  const look = pickupLook(k.type, player.hp, stats.maxHp), beat = settings.motion ? Math.sin(k.t * Math.PI * 2 * look.beat) : 0, s = look.s * (1 + 0.07 * beat), y = k.y + (settings.motion ? Math.sin(k.t * 3) * 1.5 : 0), halo = look.halo * (1 + 0.1 * beat);
  ctx.globalAlpha = blink(k.life, settings.motion ? k.t : k.t / 2) * look.glow;
  ctx.drawImage(glowSprite('rgba(255,250,225,1)'), k.x - halo, y - halo, halo * 2, halo * 2);
  ctx.globalAlpha = blink(k.life, settings.motion ? k.t : k.t / 2); ctx.lineJoin = ctx.lineCap = 'round';
  if (k.type === 'heart') {
    heartPath(ctx, k.x, y - s * 0.52, s);
    ctx.strokeStyle = '#120a06'; ctx.lineWidth = s * 0.34; ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.2; ctx.stroke();
    ctx.fillStyle = '#ff5c78'; ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(k.x - s * 0.22, y - s * 0.24, s * 0.1, s * 0.07, -0.7, 0, TAU); ctx.fill();
  } else {   // a coffee cup
    const u = s / 13, cup = () => { ctx.beginPath(); ctx.rect(k.x - 6 * u, y - 6 * u, 12 * u, 13 * u); ctx.moveTo(k.x + 7.6 * u, y - 2.4 * u); ctx.arc(k.x + 7 * u, y, 3 * u, -1.2, 1.2); };
    cup(); ctx.strokeStyle = '#120a06'; ctx.lineWidth = 5 * u; ctx.stroke(); ctx.strokeStyle = '#fff6dc'; ctx.lineWidth = 2 * u; ctx.stroke();
    ctx.fillStyle = '#fff6dc'; ctx.fillRect(k.x - 6 * u, y - 6 * u, 12 * u, 13 * u); ctx.fillStyle = '#6f4e37'; ctx.fillRect(k.x - 5 * u, y - 5 * u, 10 * u, 4.5 * u);
  }
  ctx.globalAlpha = 1;
}

/** Enemy pages: solid red with a dark outline and a pulsing hot rim, so they never read as your books.
 *  Drawn as a batch (one stroke for every rim, one pre-rendered sprite per page): a late boss puts 100+ on screen. */
const hazardSprite = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 32; // 2x for HiDPI
  const g = c.getContext('2d'); g.scale(2, 2); g.translate(8, 8);
  g.fillStyle = '#120a06'; g.fillRect(-6.5, -7.5, 13, 15);
  g.fillStyle = '#ffe9dc'; g.fillRect(-5.4, -6.4, 10.8, 12.8);   // the pale edge: a shot stands out on a red lane too
  g.fillStyle = '#ff2f45'; g.fillRect(-3.9, -4.9, 7.8, 9.8);
  g.fillStyle = '#ffe9dc'; g.fillRect(-2.4, -2.6, 4.8, 1.5); g.fillRect(-2.4, 0.8, 4.8, 1.5);
  return c;
})();
function drawHazards() {
  if (!hazards.length) return;
  const pulse = 0.5 + 0.5 * Math.sin(game.time * 14);
  ctx.beginPath();
  const r = 9.5 + pulse * 1.5;
  for (const h of hazards) { if (h.own) continue; ctx.moveTo(h.x + r, h.y); ctx.arc(h.x, h.y, r, 0, TAU); }
  ctx.strokeStyle = 'rgba(18,6,10,0.6)'; ctx.lineWidth = 7; ctx.stroke();   // a dark ground of its own: a shot stands out on a pale floor, a red lane and your own light
  ctx.strokeStyle = `rgba(255,60,80,${0.6 + pulse * 0.4})`; ctx.lineWidth = 2; ctx.stroke();
  const base = ctx.getTransform();
  for (const h of hazards) {
    if (h.own) continue;   // drawn by the room's mechanic (the Crab's letters)
    const c = Math.cos(h.rot), s = Math.sin(h.rot);
    ctx.setTransform(base.a * c, base.b + base.a * s, -base.d * s, base.d * c, base.a * h.x + base.e, base.d * h.y + base.f);
    ctx.drawImage(hazardSprite, -8, -8, 16, 16);
  }
  ctx.setTransform(base);
}

function drawRing(g) {
  ctx.strokeStyle = g.friendly ? `rgba(${harmlessRing(g.color || '155,231,220')},${g.life * (g.faint ? 0.45 : 1) * strength('ring', share)})` : `rgba(255,159,67,${0.4 + g.life * 0.6})`;
  ctx.lineWidth = g.friendly ? (g.faint ? 2 : 6 * g.life + 1) : g.width;
  ctx.beginPath(); ctx.arc(g.x, g.y, g.r, 0, TAU); ctx.stroke();
  if (!g.friendly) { ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke(); }
}

function drawParticles() {
  drawHitFx();
  drawParticleList(particles);
}
function drawParticleList(list) {
  for (const q of list) {
    const f = 1 - aged('spark', 1 - q.life / q.max, share); if (f <= 0) continue;
    ctx.globalAlpha = Math.min(1, f) * strength('spark', share);
    ctx.fillStyle = harmless(q.color);
    if (q.shape === 'circ') { ctx.beginPath(); ctx.arc(q.x, q.y, q.size * CALM.spark.z * (q.life / q.max), 0, TAU); ctx.fill(); }
    else if (q.shape === 'page') {
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(Math.cos(q.rot * 2) * CALM.spark.z, CALM.spark.z);
      ctx.fillRect(-q.size, -q.size * 0.7, q.size * 2, q.size * 1.4); ctx.restore();
    } else ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
  }
  ctx.globalAlpha = 1;
}

/** A small gold coin (drawn, not an emoji): dark outline, bright face, inner ring. */
function drawCoin(x, y) {
  ctx.fillStyle = '#1a0d10'; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffd54a'; ctx.beginPath(); ctx.arc(x, y, 7.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#b98a16'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 4.6, 0, TAU); ctx.stroke();
}


// ======================================================================
// HUD, touch controls and text
// ======================================================================
const FONT = (px, w = 800) => `${w} ${px}px ${ROUND}`;
/** HUD text, never smaller than can be read. max: the room it has, in HUD px (a long name shrinks to fit, then narrows). */
function txt(t, x, y, px, color, align = 'left', max = 0) {
  px = readable(px * uiK) / uiK; ctx.font = FONT(px);
  if (max) { const w = ctx.measureText(t).width; if (w > max) { px = readable(px * max / w * uiK) / uiK; ctx.font = FONT(px); if (ctx.measureText(t).width > max) { ctx.save(); ctx.translate(x, y); ctx.scale(max / ctx.measureText(t).width, 1); txt(t, 0, 0, px, color, align); ctx.restore(); return; } } }
  ctx.textAlign = align;
  ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(t, x, y);
  ctx.fillStyle = color; ctx.fillText(t, x, y);
}

// Left safe-area inset (notch) in HUD units: how far the canvas's left edge sits inside the inset, measured through a probe that reads --sa-l. Cached until the view changes.
let safeKey = '', safeLeft = 0, safeProbe = null, clearTop = 0;
window.addEventListener('resize', () => { safeKey = ''; });
function safeLeftHud() {
  const key = `${viewScale}|${uiK}`;
  if (key !== safeKey) {
    safeKey = key;
    if (!safeProbe) { safeProbe = document.createElement('div'); safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding-left:var(--sa-l,0px);padding-top:var(--sa-t,0px);margin-top:var(--corner,0px)'; document.body.appendChild(safeProbe); }
    const at = getComputedStyle(safeProbe); clearTop = Math.max(parseFloat(at.paddingTop) || 0, parseFloat(at.marginTop) || 0);   // the status strip, or the corner it sits in
    safeLeft = Math.max(0, (parseFloat(getComputedStyle(safeProbe).paddingLeft) || 0) - canvas.getBoundingClientRect().left) / (viewScale * uiK);
  }
  return safeLeft;
}

/** How far (HUD units) the top right block moves down so that its top, drawn at `y`, is below the phone's clock and wifi. */
let rightTop = 0;
function rightDrop(y) {
  safeLeftHud();   // refreshes the insets when the view changes
  const box = canvas.getBoundingClientRect(), k = viewScale * uiK, top = document.documentElement.classList.contains('rot') ? innerWidth - box.right : box.top;
  const dy = Math.max(0, (clearTop - top) / k - y); rightTop = top + (y + dy) * k; return dy;
}
/** For QA: the book's HUD pieces, and where the noise bar starts. */
export const hudSeen = () => ({ ...seenAt, noiseTop: noiseY() - 2 });
/** For QA: where the score or streak starts, in px from the top of the game. */
export const hudRightTop = () => rightTop;

/** Hearts are drawn at least ~14 css px tall on phones (21 css px with the outline): HUD-unit scale of the hearts/fines block. */
const heartScale = () => clamp(21 / (22 * viewScale * uiK), 1, 2.2);

/** Left edge (HUD units) of the boss-intro strip: right of the hearts block, which is scaled up on phones. */
export const bossStripX0 = () => Math.max(150, safeLeftHud() + heartScale() * (26 + (Math.min(stats.maxHp, HEART_ROW) - 1) * 28 + 22 + (stats.maxHp > HEART_ROW * HEART_TIERS ? 14 : 0)) + 8);

function drawHUD() {
  // Hearts: one row of at most five, extra max health adds a colour (heartsView); the fines coin + number sits under it
  const hv = heartsView(stats.maxHp, player.hp);
  const f = heartScale();
  ctx.save(); ctx.translate(safeLeftHud(), 0); ctx.scale(f, f);
  for (let i = 0; i < hv.hearts.length; i++) drawHeart(ctx, 26 + i * 28, 10, 22, hv.hearts[i]);
  if (hv.more) txt('+', 26 + HEART_ROW * 28 - 8, 29, 18, '#fff');
  const coinY = 52;
  drawCoin(24, coinY);
  txt(String(game.fines), 36, coinY + 6, 16, '#ffd54a');
  if (isNoisy() && game.noise.pot >= 0.5) txt(`+${Math.round(game.noise.pot)}`, 44 + ctx.measureText(String(game.fines)).width, coinY + 6, 16, '#9be7dc');   // unbanked noise bonus
  if (game.event?.kind === 'drop' && game.state === 'playing') txt(`✨ ${game.event.got}/${DROP.need}`, 14, coinY + 28, 16, game.event.got >= DROP.need ? '#9be7dc' : '#ffd54a');   // Book drop counter
  ctx.restore();
  // Score + combo
  ctx.save(); ctx.translate(0, rightDrop(isStory() ? 40 : 10));
  if (!isStory()) txt(Math.floor(game.score).toLocaleString(), UW - 16, 32, 24, '#fff', 'right');   // story runs aren't ranked: no score
  const m = comboMult();
  if (game.combo > 1) {
    txt(`${game.combo} streak  ×${m}`, UW - 16, 52, 13, m >= 3 ? '#ffd54a' : '#9be7dc', 'right');
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(UW - 136, 58, 120, 4);
    ctx.fillStyle = '#9be7dc'; ctx.fillRect(UW - 136, 58, 120 * clamp(game.comboT / 2.5, 0, 1), 4);
  }
  ctx.restore();
  // Wave info
  const left = enemies.length + telegraphs.length + spawnQueue.length;
  const seen = mech.hidesTitle?.() ? 0 : titleSeen(); ctx.globalAlpha = seen;
  if (isStory()) {
    txt(`ROOM ${game.wave}/${roomsIn(game.wingN)}`, UW / 2, 26, 18, game.diff && game.diff.kind !== 'normal' ? '#ffd54a' : '#e8d9b0', 'center');
    if (game.state === 'playing' && isSurvive()) drawSurviveTimer();
    else if (game.state === 'playing' && !game.boss && !mech.ownsStrip?.()) txt(`${short(wingDef().name, 28)} · ${left} left`, UW / 2, 44, 11, 'rgba(232,217,176,0.8)', 'center');
  } else {
    txt(`WAVE ${game.wave}`, UW / 2, 26, 18, '#e8d9b0', 'center');
    if (game.state === 'playing' && !game.boss) txt(`${left} ${left === 1 ? 'enemy' : 'enemies'} left`, UW / 2, 44, 11, 'rgba(232,217,176,0.8)', 'center');
  }
  ctx.globalAlpha = Math.max(seen, UNDER_TITLE);
  if (noiseMeterShown()) drawNoise(noiseY());
  ctx.globalAlpha = 1;
  drawGuidePrompt();
  // Cooldowns
  const dashReady = player.dashStock > 0;
  const noisy = isNoisy(), kDash = dashReady ? 1 : clamp(1 - player.dashCd / stats.dashCd, 0, 1);
  // Story (v1.32.0): the SHHH ring fills with noise, and shows what a SHHH! would bank. Endless: the recharge timer.
  const kShhh = noisy ? (shhhReady() ? 1 : clamp(game.noise.n / shhhNeed(stats.shhhCd), 0, 0.99)) : clamp(1 - player.shhhT / stats.shhhCd, 0, 1);
  const shhhSecs = noisy ? 0 : player.shhhT, shhhLabel = noisy && kShhh >= 1 && game.noise.pot >= 0.5 ? `BANK\n${Math.round(game.noise.pot)}` : 'SHHH!';
  const dashLabel = stats.dashCharges > 1 ? `DASH×${player.dashStock}` : 'DASH';
  if (touch.enabled) {
    // On touch the on-screen buttons show their own cooldown rings + countdown.
    btnDash.classList.toggle('hushed', dashIsNoise());
    setTouchButton(btnDash, kDash, dashReady ? 0 : player.dashCd, dashLabel);
    const duel = lib.button();   // the Deputy: hold to duel, then DRAW
    setTouchButton(btnShhh, duel ? duel.k : kShhh, duel ? 0 : shhhSecs, duel ? duel.label : shhhLabel);
    fadeButtons(!duel && shhhLabel.startsWith('BANK') && shhhReady());
    if (player.rapidT > 0) cooldown(30, UH - 30, '☕x2', player.rapidT / 6, '#c69c6d');
  } else {
    cooldown(30, UH - 30, dashLabel, kDash, '#9be7dc', dashReady ? 0 : player.dashCd);
    cooldown(80, UH - 30, shhhLabel, kShhh, '#b48cff', shhhSecs);
    if (player.rapidT > 0) cooldown(130, UH - 30, '☕x2', player.rapidT / 6, '#c69c6d');
  }
  // Boss bar
  if (game.boss) {
    const b = game.boss, bw = Math.min(460, UW - 120), bx = (UW - bw) / 2, by = PORTRAIT ? 86 : UH - 34;
    txt(`${b.name}`, UW / 2, by - 6, 13, '#d6c8ff', 'center', UW - 40);
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 14);
    ctx.fillStyle = b.phase === 3 ? '#ff2d55' : b.bar || '#6c3cff'; ctx.fillRect(bx, by, bw * clamp(b.hp / b.maxHp, 0, 1), 10);
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(bx + bw * 0.33, by, 2, 10); ctx.fillRect(bx + bw * 0.66, by, 2, 10);
  }
  // Phase tag: small, top of the screen, never covers the play area
  if (game.phaseTag && game.phaseTag.t > 0) {
    ctx.globalAlpha = clamp(game.phaseTag.t * 4, 0, 1); txt(game.phaseTag.text, UW / 2, 70 * uiK + 22, 22, '#fff3c4', 'center'); ctx.globalAlpha = 1;
  }
  // Banner
  if (game.bannerT > 0 && !(game.bannerTop && entranceNamed())) {   // a story author's name is on the floor instead
    const a = bannerAlpha(game.bannerT, game.bannerDur);
    const slide = (1 - a) * 30;
    if (game.bannerTop) {   // boss intro: a short strip under the HUD row (hearts, room plate, score stay clear), arena untouched
      const x0 = bossStripX0(), { x: cx, y: y0, w } = stripSpot(UW, Math.max(200, UW - 2 * x0), game.bannerSub ? 62 : 42, hudBox(bossBox(game.boss)), hudBox({ x: player.x - 28, y: player.y - 34, w: 56, h: 62 }), UH * 0.72);   // starts right of the hearts block (it is scaled up on phones), but never over his face
      ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#000'; ctx.fillRect(cx - w / 2, y0, w, game.bannerSub ? 62 : 42);
      ctx.globalAlpha = a;
      txt(game.banner, cx + slide, y0 + 32, 30, '#fff3c4', 'center', w - 20);
      if (game.bannerSub) txt(game.bannerSub, cx - slide, y0 + 53, 14, '#d6c8ff', 'center', w - 20);
    } else {
    const kicker = isStory() && (game.banner.startsWith('ROOM ') || game.banner === game.titleBanner) ? game.kicker : '';   // book and chapter over the room number
    const h = (game.bannerSub ? 84 : 60) + (kicker ? 22 : 0), top = UH / 2 - (kicker ? 114 : 92), y = clearOfLanding(top, h, bossSpot()) - top + UH / 2;   // y = the strip's middle line
    ctx.globalAlpha = a * 0.6; ctx.fillStyle = '#000'; ctx.fillRect(0, y - UH / 2 + top, UW, h);
    ctx.globalAlpha = a;
    if (kicker) txt(kicker, UW / 2 + slide, y - 93, 16, '#9be7dc', 'center', UW - 60);
    txt(game.banner, UW / 2 + slide, y - 50, 44, '#fff3c4', 'center', UW - 60);
    if (game.bannerSub) txt(game.bannerSub, UW / 2 - slide, y - 22, 16, '#d6c8ff', 'center', UW - 60);
    }
    ctx.globalAlpha = 1;
  }
  if (DEBUG) txt(`fps ${fps.toFixed(0)}  e${enemies.length} p${particles.length} seed ${game.seed}`, 10, UH - 60, 11, '#0f0');
}

const hudBox = (b) => b && { x: b.x / uiK, y: b.y / uiK, w: b.w / uiK, h: b.h / uiK };
/** Where a boss is about to land, in HUD px, or null: the room's banner keeps clear of his ring. */
function bossSpot() {
  const due = (t) => t.type === 'boss'; if (!spawnQueue.some(due) && !telegraphs.some(due)) return null;
  return { y: BOSSES[bossKind()].spawnAt().y / uiK, r: LANDING_R / uiK };
}

/** A boss under the room title and noise meter: they fade, as DASH and SHHH! do. */
const TITLE_BOX = { x: 0, y: 0, w: 0, h: 0 };
function titleSeen() {
  if (!game.boss) return 1;
  Object.assign(TITLE_BOX, { x: W / 2 - 95 * uiK, w: 190 * uiK, h: 72 * uiK });
  return titleAlpha(game.boss, TITLE_BOX);
}

/** Story rooms show the meter, except while the boss-intro strip covers its spot. */
export const noiseMeterShown = () => isNoisy() && game.state === 'playing' && !(game.bannerT > 0 && game.bannerTop) && !mech.hidesTitle?.();

/** Noise meter under the room label: the bar, the tier marks and the tier name. No red or pink: those mean enemies. */
const noiseY = () => (isSurvive() ? 108 : mech.ruleLine?.() ? 76 : mech.ownsStrip?.() ? 68 : 58);
const seenAt = {};   // for QA: how strongly each of a book's HUD pieces was last drawn, and its middle in world px
let signOn = false;
/** What a mechanic's own HUD may use. under = where a second bar goes, right under the noise bar (null while that is hidden). */
const HUD_UI = {
  txt,
  /** A book's own HUD piece (`key`: its box in HUD units) fades over a boss exactly as the noise bar does. */
  seen(key, x, y, w, h) {
    const box = { x: x * uiK, y: y * uiK, w: w * uiK, h: h * uiK }, a = game.boss ? Math.max(titleAlpha(game.boss, box), UNDER_TITLE) : 1;
    seenAt[key] = { a, x: box.x + box.w / 2, y: box.y + box.h / 2 }; return a;
  },
  get under() { return noiseMeterShown() ? { x: UW / 2 - 90, y: noiseY() + 17, w: 120 } : null; },
  /** The words beside a book's sign, only while it runs fast (from Rowdy). They hold until the noise is well down, so they never flicker. */
  sign(n, x, y, fast, what, dx = 54) { signOn = n >= (signOn ? 0.5 : 0.6); if (signOn) { txt(fast, x + dx, y + 34, 14, '#e6ff9e'); txt(what, x + dx, y + 54, 13, '#f3ead2'); } },
};
/** "SHHH! lowers it": a small label over the SHHH! button while the room's mechanic wants it, and SHHH! can go off. Never under DASH. */
function drawShhhHint() {
  const say = game.state === 'playing' && shhhReady() && mech.shhhHint?.();
  if (!say) return;
  const px = readable(13 * uiK) / uiK, h = px + 9;
  ctx.font = FONT(px, 900);
  const w = ctx.measureText(say).width + 18;
  let right = 80 + w / 2, bottom = UH - 62;   // without touch: over the ring in the corner
  if (touch.enabled) {
    const [dash, shhh] = buttonSpots();
    if (!shhh) return;
    right = Math.min(shhh.x + shhh.r, dash.x - dash.r - 10) / uiK; bottom = (shhh.y - shhh.r) / uiK - 8;
  }
  const x = Math.max(6, right - w), y = bottom - h;
  ctx.fillStyle = '#8fe0d5'; ctx.strokeStyle = '#140a08'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#081f1c'; ctx.textAlign = 'center'; ctx.fillText(say, x + w / 2, y + h / 2 + px * 0.36);
}
function drawNoise(y) {
  const n = game.noise.n, i = tierIndex(n), t = NOISE.tiers[i], w = 120, x = UW / 2 - 90, was = ctx.globalAlpha;
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(x - 2, y - 2, w + 4, 13);
  ctx.fillStyle = t.color;
  if (i === 3 && settings.motion) ctx.globalAlpha = was * (0.75 + 0.25 * Math.sin(game.time * 9));
  ctx.fillRect(x, y, w * n, 9);
  ctx.globalAlpha = was;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  for (const m of NOISE.tiers.slice(1)) ctx.fillRect(x + w * m.at, y - 2, 1.5, 13);
  txt(t.name.toUpperCase(), x + w + 10, y + 10, 14, t.color);
}

/** Survive rooms: a big countdown at the top centre (digits + a shrinking bar); pulses red in the last 5 s. */
function drawSurviveTimer() {
  const left = Math.max(0, game.surviveT), t = Math.ceil(left), last = left <= 5;
  const pulse = last ? 1 + 0.12 * Math.abs(Math.sin(left * Math.PI * 2)) : 1;
  const cx = UW / 2, cy = 74, col = last ? '#ff6b6b' : '#ffd54a';
  ctx.save();
  ctx.globalAlpha = 0.55; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.roundRect(cx - 74, 36, 148, 62, 14); ctx.fill();
  ctx.globalAlpha = 1;
  txt('SURVIVE', cx, 50, 11, 'rgba(232,217,176,0.85)', 'center');
  ctx.translate(cx, cy); ctx.scale(pulse, pulse);
  txt(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, 0, 12, 36, col, 'center');
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(cx - 62, 90, 124, 4);
  ctx.fillStyle = col; ctx.fillRect(cx - 62, 90, 124 * clamp(left / SURVIVE_SECONDS, 0, 1), 4);
}

/** Guided room: the one-line prompt near the top, and a glow on the button it points at. */
function drawGuidePrompt() {
  const g = game.guide;
  if (!g || g.beat < 0) { if (btnDash.classList.contains('guide-hl') || btnShhh.classList.contains('guide-hl')) { btnDash.classList.remove('guide-hl'); btnShhh.classList.remove('guide-hl'); } return; }
  const b = GUIDE_BEATS[g.beat], aimOff = touch.enabled && settings.autoaim === false;
  const text = guidePrompt(g.beat, { aimOff, used: g.used });
  ctx.font = FONT(18);
  const w = Math.min(UW - 40, ctx.measureText(text).width + 36), y = 118;
  ctx.globalAlpha = 0.65; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.roundRect((UW - w) / 2, y - 22, w, 34, 17); ctx.fill(); ctx.globalAlpha = 1;
  txt(text, UW / 2, y + 1, 18, '#fff3c4', 'center', w - 16);
  btnDash.classList.toggle('guide-hl', b.hl === 'dash' && !g.used);
  btnShhh.classList.toggle('guide-hl', b.hl === 'shhh' && !g.used);
}

function cooldown(x, y, label, k, color, secs = 0) {
  k = clamp(k, 0, 1);
  const ready = k >= 1;
  if (ready) { ctx.globalAlpha = 0.35 + 0.15 * Math.sin(game.time * 5); ctx.drawImage(glowSprite(color), x - 30, y - 30, 60, 60); ctx.globalAlpha = 1; }
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.beginPath(); ctx.arc(x, y, 18, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, 16, 0, TAU); ctx.stroke();
  ctx.strokeStyle = ready ? color : 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.textAlign = 'center';
  if (!ready && secs > 0) {
    ctx.font = FONT(12); ctx.fillStyle = '#ddd'; ctx.fillText(secs < 1 ? secs.toFixed(1) : String(Math.ceil(secs)), x, y + 4);
    ctx.font = FONT(readable(7 * uiK) / uiK); ctx.fillStyle = '#888'; ctx.fillText(label, x, y - 24);   // above the ring: under it is off the screen
  } else { ctx.font = FONT(readable((label.length > 5 ? 7 : 9) * uiK) / uiK); ctx.fillStyle = '#fff'; ctx.fillText(label, x, y + 3); }
}

/** Touch buttons: ring fills as it recharges, a countdown shows, and it lights up when ready. */
const btnCache = new WeakMap();
function setTouchButton(btn, k, secs, label) {
  const ready = k >= 1;
  const text = ready || !secs ? '' : secs < 1 ? secs.toFixed(1) : String(Math.ceil(secs));
  const key = `${ready}|${text}|${label}|${k.toFixed(2)}`;
  if (btnCache.get(btn) === key) return;
  btnCache.set(btn, key);
  btn.style.setProperty('--k', k.toFixed(3));
  btn.classList.toggle('cooling', !ready); btn.classList.toggle('two', label.includes('\n'));
  btn.querySelector('.cd').textContent = text;
  btn.querySelector('.lbl').textContent = label;
}

/** Where DASH and SHHH! sit, in room pixels. Read from the page only when the window changes (a layout read every frame costs). */
let spots = null, spotsFor = '';
export function buttonSpots() {
  const key = `${innerWidth}x${innerHeight} ${W}x${H}`;   // the room grid is refitted at the start of a run
  if (key === spotsFor) return spots;
  const c = contentRect(canvas), z = c.width / W;
  const list = [btnDash, btnShhh].map((btn) => { const q = contentRect(btn); return { btn, x: (q.left - c.left + q.width / 2) / z, y: (q.top - c.top + q.height / 2) / z, r: q.width / 2 / z }; });
  if (!list.every((s) => s.r > 0)) return [];   // not shown yet
  spotsFor = key; return (spots = list);
}
function fadeButtons(bankReady) {
  if (game.state !== 'playing') return;
  const v = vineRoom()?.vines, vines = v ? vineCells(v).filter((q) => q.left > 0).map((q) => ({ x: q.x, y: q.y, r: v.cell / 2 })) : [];
  for (const s of buttonSpots()) {
    const hit = !(s.btn === btnShhh && (bankReady || s.btn.classList.contains('tolling')))
      && (under(s.x, s.y, s.r, enemies) || under(s.x, s.y, s.r, hazards) || under(s.x, s.y, s.r, vines));
    s.btn.classList.toggle('under', hit);
  }
}

function drawCrosshair() {
  const x = mouse.x, y = mouse.y;
  ctx.strokeStyle = 'rgba(255,243,196,0.9)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU);
  ctx.moveTo(x - 13, y); ctx.lineTo(x - 5, y); ctx.moveTo(x + 5, y); ctx.lineTo(x + 13, y);
  ctx.moveTo(x, y - 13); ctx.lineTo(x, y - 5); ctx.moveTo(x, y + 5); ctx.lineTo(x, y + 13);
  ctx.stroke();
}

function drawStick() {
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3 * uiK;
  ctx.beginPath(); ctx.arc(touch.mx0, touch.my0, 45 * uiK, 0, TAU); ctx.stroke();
  const dx = touch.mx - touch.mx0, dy = touch.my - touch.my0, d = Math.hypot(dx, dy), k = d > 45 * uiK ? 45 * uiK / d : 1;
  ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.beginPath(); ctx.arc(touch.mx0 + dx * k, touch.my0 + dy * k, 18 * uiK, 0, TAU); ctx.fill();
}

/** v1.16.4: with auto-aim, the aim stick appears only once a finger has dragged past the deadzone; manual aim shows it from the first touch. */
export function aimStickShown() {
  if (!touch.enabled || touch.aimId === null) return false;
  return settings.autoaim === false || Math.hypot(touch.ax - touch.ax0, touch.ay - touch.ay0) > touch.dead;
}
/** The aim stick: same ring + knob as the move stick, in library blue, with a tick on the ring showing the aim direction. */
function drawAimStick() {
  const { ax0: x0, ay0: y0 } = touch, dx = touch.ax - x0, dy = touch.ay - y0, d = Math.hypot(dx, dy), k = d > 45 * uiK ? 45 * uiK / d : 1;
  const on = d > touch.dead;
  ctx.strokeStyle = on ? 'rgba(125,190,255,0.75)' : 'rgba(125,190,255,0.4)'; ctx.lineWidth = 3 * uiK;
  ctx.beginPath(); ctx.arc(x0, y0, 45 * uiK, 0, TAU); ctx.stroke();
  ctx.fillStyle = on ? 'rgba(125,190,255,0.6)' : 'rgba(125,190,255,0.35)';
  ctx.beginPath(); ctx.arc(x0 + dx * k, y0 + dy * k, 18 * uiK, 0, TAU); ctx.fill();
  if (on) {
    const a = Math.atan2(dy, dx), c = Math.cos(a), s = Math.sin(a);
    ctx.lineWidth = 4 * uiK; ctx.beginPath(); ctx.moveTo(x0 + c * 66 * uiK, y0 + s * 66 * uiK); ctx.lineTo(x0 + c * 80 * uiK, y0 + s * 80 * uiK); ctx.stroke();
  }
}

// ======================================================================
// Status marks and hit feedback (their state lives in state.js; main.js updates it)
// ======================================================================
const statusSprites = {};
/** One cached 32x32 sprite per status (built once, like glowSprite), drawn small beside the enemy. No shadowBlur. */
export function statusSprite(kind) {
  if (statusSprites[kind]) return statusSprites[kind];
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  g.translate(16, 16); g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'ink') {   // violet drop with a light rim
    g.beginPath(); g.moveTo(0, -13); g.bezierCurveTo(10, -1, 11, 4, 11, 6); g.arc(0, 6, 11, 0, Math.PI); g.bezierCurveTo(-11, 4, -10, -1, 0, -13); g.closePath();
    g.fillStyle = PLAYER.ink; g.fill(); g.lineWidth = 2.5; g.strokeStyle = PLAYER.inkRim; g.stroke();
  } else if (kind === 'chill') {   // snowflake
    g.strokeStyle = PLAYER.chill; g.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; g.beginPath(); g.moveTo(Math.cos(a) * 13, Math.sin(a) * 13); g.lineTo(-Math.cos(a) * 13, -Math.sin(a) * 13); g.stroke(); }
    g.strokeStyle = '#ffffff'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, -13); g.lineTo(0, 13); g.stroke();
  } else {   // static: a lime spark
    g.beginPath(); g.moveTo(3, -14); g.lineTo(-7, 2); g.lineTo(0, 2); g.lineTo(-4, 14); g.lineTo(8, -4); g.lineTo(1, -4); g.closePath();
    g.fillStyle = PLAYER.static; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#4a5a10'; g.stroke();
  }
  return (statusSprites[kind] = c);
}
/** Status marks beside an enemy: a faint cold tint on the body, plus one small sprite per active status. */
function drawStatus(e) {
  if (e.chillT > 0 || e.frozenT > 0) {
    ctx.globalAlpha = e.frozenT > 0 ? 0.4 : 0.16; ctx.fillStyle = PLAYER.chill;
    ctx.beginPath(); ctx.arc(e.x, e.y, e.r * 0.95, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  }
  const kinds = [];
  if (e.inkT > 0) kinds.push('ink');
  if (e.chillT > 0 || e.frozenT > 0) kinds.push('chill');
  if (e.staticT > 0) kinds.push('static');
  if (!kinds.length) return;
  const sz = e.type === 'boss' ? 26 : 18, x0 = e.x - (kinds.length * sz) / 2, y0 = e.y - e.r - sz - 2;
  for (let i = 0; i < kinds.length; i++) {
    ctx.drawImage(statusSprite(kinds[i]), x0 + i * sz, y0, sz, sz);
    if (kinds[i] === 'ink' && e.inkStacks > 1) {   // v1.23.0: ink stacks show as a count on the drop
      ctx.font = FONT(readable(sz * 0.55)); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 3; ctx.strokeStyle = '#1a1030'; ctx.fillStyle = '#fff';
      const tx = x0 + i * sz + sz / 2, ty = y0 + sz * 0.62, t = '×' + e.inkStacks;
      ctx.strokeText(t, tx, ty); ctx.fillText(t, tx, ty);
    }
  }
}
function drawZaps() {
  if (!zaps.length) return;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const z of zaps) {
    ctx.globalAlpha = clamp(z.life / ZAP_LIFE, 0, 1) * strength('bolt', share);
    ctx.beginPath(); ctx.moveTo(z.pts[0], z.pts[1]);
    for (let i = 2; i < z.pts.length; i += 2) ctx.lineTo(z.pts[i], z.pts[i + 1]);
    ctx.strokeStyle = PLAYER.static; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.globalAlpha = 1;
}
function drawHitFx() {
  for (let i = 0; i < HITFX.length; i++) {
    const q = HITFX[i]; if (!q.on || q.hide) continue;
    const f = 1 - aged('spark', 1 - q.life / q.max, share), a = strength('spark', share); if (f <= 0) continue;
    if (q.ring) {
      ctx.globalAlpha = 0.85 * f * a; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(q.x, q.y, 5 + 9 * (1 - f), 0, TAU); ctx.stroke();
    } else {
      ctx.globalAlpha = Math.min(1, f * 1.6) * a; ctx.fillStyle = '#f3ead2';
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(Math.cos(q.rot * 2), 1);
      ctx.fillRect(-3.5, -2.5, 7, 5); ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
}
