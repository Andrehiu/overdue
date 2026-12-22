// Torn pages in the game: the drop, the pickup, the save and the drawing. Rules in torn-pages.js, art in art/shelf.js.
// Own random stream; nothing here touches the game's.
import { CELL, COLS, ROWS } from './arena.js';
import { game, player, enemies, progress, setProgress, saveProgress, tester, sound, settings, viewScale, dpr, uiK, UW, UH } from './state.js';
import { newHunt, stepHunt, landingSpot } from './torn-pages.js';
import { addPage, normalizeBooks } from './book-progress.js';
import { bookOf } from './books.js';
import { WINGS } from './story.js';
import { drawTornPage, drawLostFound, LOST_S } from './art/shelf.js';
import { walkGrid } from './nav.js';
import { addLight } from './effects.js';
import { Rng, hashString } from './util.js';

let hunt = null, spot = null, news = null;

/** The page on the floor, or null (the bot and the QA hooks read this). */
export const pageSpot = () => spot;
export function pageReset() { hunt = null; spot = null; news = null; }
export function pageRoom(room, { story, boss }) {
  hunt = newHunt({ story, wing: game.wingN, room, boss, owned: normalizeBooks(progress).pages });
}

export function pageStep(dt) {
  if (news && (news.t += dt) > LOST_S) news = null;
  if (game.state !== 'playing' && game.state !== 'waveclear') return;
  if (game.state === 'playing' && stepHunt(hunt, dt, { noise: game.noise.n, alive: enemies.length > 0 })) {
    spot = landingSpot({ walk: walkGrid(), cols: COLS, rows: ROWS, cell: CELL, x: player.x, y: player.y, rng: new Rng(hashString(`page:${game.seed}:${game.wingN}:${game.wave}`)) });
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
  news = { t: 0, id: WINGS[lost - 1].id, name: WINGS[lost - 1].name, found: next.books.pages.filter((w) => book.lost.includes(w)).length, total: book.lost.length };
}

/** On the floor, drawn after the lights so it reads in a dark corner. */
export function drawPage(ctx) {
  if (spot && game.state !== 'gameover') drawTornPage(ctx, spot.x, spot.y, { t: game.time, motion: settings.motion, dpr: viewScale * dpr });
}
/** The "Lost chapter found" strip, on the HUD canvas. */
export function drawPageNews(ctx) {
  if (news) drawLostFound(ctx, UW, UH, news, { motion: settings.motion, dpr: viewScale * dpr * uiK });
}
