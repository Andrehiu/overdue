// Torn pages in the game: the drop, the pickup, the save and the drawing. Rules in torn-pages.js, art in art/shelf.js.
// Own random stream; nothing here touches the game's.
import { CELL, COLS, ROWS } from './arena.js';
import { game, player, enemies, progress, setProgress, saveProgress, tester, sound, settings, viewScale, dpr, uiK, UW, UH } from './state.js';
import { PAGES, newHunt, stepHunt, huntProgress, landingSpot } from './torn-pages.js';
import { addPage, isOpen } from './book-progress.js';
import { bookOf } from './books.js';
import { WINGS } from './story.js';
import { drawTornPage, drawLostFound, LOST_S } from './art/shelf.js';
import { walkGrid } from './nav.js';
import { addLight } from './effects.js';
import { Rng, hashString } from './util.js';
import { clearSpot } from './special-rooms.js';
import { toast } from './screens.js';
import { PAGE_LINES } from './story-lines.js';
import { PAGE } from './specials/place.js';

let hunt = null, spot = null, news = null, hit = false;

/** The page on the floor, or null (the bot and the QA hooks read this). */
export const pageSpot = () => spot;
export function pageReset() { hunt = null; spot = null; news = null; hit = false; }
/** The player was hit (main.js). */
export const pageHit = () => { hit = true; };
export function pageRoom(room, { story, boss }) {
  hunt = newHunt({ story, wing: game.wingN, room, boss, owned: isOpen(progress, PAGES[game.wingN]?.lost) ? [PAGES[game.wingN].lost] : [] });   // found, or open anyway (old saves)
}

export function pageStep(dt) {
  if (news && (news.t += dt) > LOST_S) news = null;
  if (game.state !== 'playing' && game.state !== 'waveclear') return;
  const was = hit; hit = false;
  if (game.state === 'playing' && stepHunt(hunt, dt, { streak: game.combo, hit: was, alive: enemies.length > 0 })) {
    spot = landingSpot({ walk: walkGrid(), cols: COLS, rows: ROWS, cell: CELL, x: player.x, y: player.y, rng: new Rng(hashString(`page:${game.seed}:${game.wingN}:${game.wave}`)), clear: (x, y) => clearSpot(x, y, PAGE) });
    sound.play('ready'); addLight(spot.x, spot.y, 120, 0.8, '#9be7dc');
  }
  if (spot && Math.hypot(player.x - spot.x, player.y - spot.y) < player.r + 14) take();
}

function take() {
  const lost = hunt.lost, book = bookOf(lost);
  addLight(spot.x, spot.y, 150, 0.6, '#9be7dc'); sound.play('upgrade');   // (no particles: burst() draws from the game's random numbers)
  spot = null; hunt = null;
  const next = addPage(progress, lost);
  if (!tester.on) { setProgress(next); saveProgress(); }   // saved at once, so a death doesn't lose it; tester runs don't unlock
  game.pageFound = lost;                                    // the lost chapter, for the end screen
  if (PAGE_LINES[lost]) toast(PAGE_LINES[lost], 4200, true);   // what was written on it
  news = { t: 0, id: WINGS[lost - 1].id, name: WINGS[lost - 1].name, found: book.lost.filter((w) => isOpen(next, w)).length, total: book.lost.length };
}

/** On the floor, drawn after the lights so it reads in a dark corner. */
export function drawPage(ctx) {
  if (spot && game.state !== 'gameover') drawTornPage(ctx, spot.x, spot.y, { t: game.time, motion: settings.motion, dpr: viewScale * dpr });
}
/** How far the hunt is: one line and a thin bar under the room's name (`y` = the bar's top, HUD units). `txt` = render.js's. */
export function drawHunt(ctx, y, txt) {
  const p = game.state === 'playing' ? huntProgress(hunt, game.combo) : null;
  if (!p) return;
  const w = 150, k = p.when === 'streak' ? p.now / p.of : hunt.t / p.of;
  txt(p.when === 'streak' ? `TORN PAGE: ${p.now}/${p.of} STREAK` : `TORN PAGE: ${p.now}/${p.of} s WITHOUT A HIT`, UW / 2, y + 7, 13, '#9be7dc', 'center');
  ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(UW / 2 - w / 2 - 1, y + 12, w + 2, 6);
  ctx.fillStyle = '#9be7dc'; ctx.fillRect(UW / 2 - w / 2, y + 13, w * Math.max(0, Math.min(1, k)), 4);
}
/** The "Lost chapter found" strip, on the HUD canvas: just under the room's name (`y`). In a Survive room the big timer is there, so it
 *  sits left of the timer instead and never reaches the middle of the room. */
export function drawPageNews(ctx, y) {
  if (!news) return;
  const survive = game.surviveT > 0, W = survive ? UW / 2 - 74 : UW;   // 74 = half the timer's plate (render.js)
  const top = survive ? 58 : y;
  const drop = 54 * Math.max(0.9, Math.min(1.5, W / 844, UH / 390));  // where art/shelf.js puts the strip by itself
  drawLostFound(ctx, W, UH, news, { motion: settings.motion, dpr: viewScale * dpr * uiK, safe: { t: top - drop } });
}
