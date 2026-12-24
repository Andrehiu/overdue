// A story boss's entrance in play: rules in src/entrance.js, pictures in src/art/entrances.js (rogue authors) and entrances-books.js (book bosses).
// src/bosses.js calls bossArrives() as he is made. While he arrives the simulation gets no time (main.js), and afterwards his name stays on the
// floor for as long as the boss banner runs, in place of the strip that used to lie over his face.
import { game, player, sound, progress, fullMotion } from './state.js';
import { W, H } from './arena.js';
import { BOSS_BANNER_SECS } from './banner.js';
import * as rules from './entrance.js';
import { drawEntrance, drawNameCard, warmEntrance, cardBox, cardDrop, cardFor, NAMED_BOSSES } from './art/entrances.js';
import { BOOK_ENTRANCES, bakeShade, freeBooks } from './art/entrances-books.js';
import { BOSSES } from './monsters.js';
import { chapterBoss } from './boss-names.js';

const s = rules.newEntrance(), env = { time: 0, motion: true, player: null };
let named = null;   // whose name is on the floor
export function bossArrives(e, sub) {
  const book = NAMED_BOSSES.includes(e.bossKind);
  named = { kind: e.bossKind, x: e.x, y: e.y, vs: e.vs, name: e.name, book: book ? sub : e.book, sub: book, W, H, drop: dropOf(e), boss: e, at: game.time, banner: game.banner };
  if (book && !BOOK_ENTRANCES.includes(e.bossKind)) return;
  rules.arrive(s, named, game.wingN, { best: progress.best, motion: fullMotion() });
  game.trauma = 0;   // he shakes the room when he lands, not before
}
/** Real seconds -> the share of them the simulation gets. `tap` = a gamepad button. */
export function entranceRate(dt, tap) {
  if (!s.on) return 1;
  if (tap) rules.skip(s);
  if (s.on && game.time > s.on.at + 0.02) rules.stop(s);   // somebody stepped the game on by hand: he is long here
  const what = rules.tick(s, dt);
  if (what === 'land') sound.play('explode'); else if (what === 'stamp') sound.play('hit', 0.6);
  return s.on ? 0 : 1;
}
export const entranceOn = () => rules.holding(s);
/** Somebody steps the game by hand (the balance bot, QA): the picture must not hang over it. */
export const entranceStop = () => rules.stop(s);
export function clearEntrance() { rules.stop(s); freeBooks(); named = null; }
/** Has he an entrance (or, Old Inkmaw, who swims in by himself, only a name on the floor)? */
export const arrives = (e) => !!e.au || NAMED_BOSSES.includes(e.bossKind);
/** The name card's box for a boss who has one. */
export const cardOf = (e, drop = dropOf(e)) => { const at = cardFor(e.bossKind || e.kind, e.x, e.y); return cardBox(at.x, at.y, W, H, drop); };
const dropOf = (e) => { const at = cardFor(e.bossKind, e.x, e.y); return cardDrop(at.x, at.y, W, H, player); };   // read once, as he arrives
/** He is drawn by the entrance, not by the frame, until it fades. */
export const entranceHides = (e) => !!s.on && s.on.boss === e && rules.pose(s.on).fade <= 0;
/** Is his name shown on the floor (so the banner strip is not)? */
export const entranceNamed = () => !!named && game.boss === named.boss && game.banner === named.banner;   // a later banner is shown as usual
/** ?debug=1: where his name lies (world px), or null. */
export const nameCard = () => (entranceNamed() ? cardOf(named, named.drop) : null);
/** Px to add to the camera's y: the thump. */
export function entranceShake() { const q = s.on; if (!q || q.still) return 0; const k = rules.pose(q).since / 0.25; return k > 0 && k < 1 ? Math.sin(k * 18) * 6 * (1 - k) : 0; }
export function drawEntranceFloor(ctx) {
  if (s.on || !entranceNamed() || !game.bannerTop || game.bannerT <= 0) return;
  drawNameCard(ctx, named, Math.min(1, game.bannerT / (BOSS_BANNER_SECS * 0.35)));
}
/** `hero` draws the player: above the dark, under the name. `frame(ctx, e)` draws the boss at his place. */
export function drawEntranceTop(ctx, hero, frame) { if (!s.on) return; const e = s.on.boss;
  if (named.sub) { env.live = (g) => frame(g, e); s.on.shade ||= bakeShade(s.on, env.live); }
  env.time = game.time - (s.on.life - s.on.t);   // his bob ends where the game takes over
  env.motion = fullMotion(); env.player = player; env.hero = hero; drawEntrance(ctx, s.on, rules.pose(s.on), env); }
const titled = (s) => s.toLowerCase().replace(/(^|\s)\w/g, (c) => c.toUpperCase());
export function readyEntrance(kind) { const b = chapterBoss(game.wingN); if (kind.startsWith('author-')) warmEntrance(kind, b?.name, b?.book); else if (NAMED_BOSSES.includes(kind)) { const [name, sub] = BOSSES[kind].intro({}); warmEntrance(kind, titled(name), sub); } }
if (typeof addEventListener === 'function') for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => rules.skip(s), { capture: true });
/** ?debug=1: hold the entrance at share u (0..1) of its time, for a picture. */
export function poseEntrance(u) { if (!named) return; if (!s.on) rules.arrive(s, named, 0, { motion: true }); s.on.t = u * s.on.life; }
