You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stage 5: The Sunken Stacks in play, with the noise tide and Old Inkmaw

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage" and "Balancing 35 chapters" in the plan: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`.
Branch `claude/books-s5-play` from `origin/claude/books-200`. Don't push to main or books-200, no PR. Version **1.36.0**.

**Three sessions work side by side.** Stay in your part; where you must touch a shared file, make the smallest edit and keep the logic in your own file.
| Session | Branch | Owns |
|---|---|---|
| 4A, menus and saves | `claude/books-s4-menus` | `screens.js`, `meta.js`, `story.js` (unlocking), `book-progress.js`, `books.js`, `art/shelf.js`, `index.html`, `game.css` |
| 4B, The Night Shift in play | `claude/books-s4-play` | new `boss-editor.js`, `torn-pages.js`; `scripts/` bot players |
| 5, The Sunken Stacks in play | `claude/books-s5-play` | new `mechanic-noise-tide.js`, `boss-inkmaw.js`; `mechanic-tide.js` |
Shared, small edits only: `main.js`, `render.js`, `bosses.js`, `chapters.js`, `story.js` wing data.
Merge `origin/claude/books-200` into your branch before your last checks (CODEMAP.md conflicts are normal: regenerate it).

## Build in this order, one commit and push each
| # | Item | Details that must be right |
|---|---|---|
| 1 | The noise tide in every main chapter | Wings 11, 13, 15, 17, 18 only; lost chapters 12, 14, 16 keep what they have. Rules `src/noise-tide.js`, art `src/art/sunken.js`, joined through `src/fit/bosses.js` (`makeTide(tideRoom(s))`, not `artRoom`; `wadeLevel` for feet), as a mechanic with `addMechanic()` in `src/mechanic-noise-tide.js`. Loud play visibly raises the water, SHHH! lowers it. Slows add up as in the rules' header. It replaces wing 17's timed tide; wing 15 keeps the Harbourmaster and his boats, and boats, currents and existing water must still work with it |
| 2 | Rooms stay fair | Water never seals a path, never spawns on the player, and each door, pickup and spawn stays reachable at every level (test over all layouts and phone, tall and iPad sizes) |
| 3 | Old Inkmaw | The boss of wing 18, one `addBoss('inkmaw', ...)` from `src/boss-inkmaw.js`. Rules `src/inkmaw.js`, joined through `src/fit/bosses.js`. Supply W, H, player, playerVel, playerSpeed (without slows), free, dash, hpFrac, level, wetAt, slowAt = worst slow x pool slow. Act on its events: hit, pool, splash, stuck, dead; damage x `e.dmgMult`; `e.under` out of auto-aim; no contact damage. He gets stuck when the water drops: that is the moment to hit him |
| 4 | First-time lines | Wing 11: "Loud raises the water. SHHH! lowers it." Inkmaw: "Lower the water to strand him." One line each, once |
| 5 | Memory and speed | Inkmaw plus tide hold about 52 MB: build the four water levels while the room loads so the first change never stutters, and drop them when the room ends. Late-boss speed check before and after with `scripts/speed/time.mjs`; same look, faster code, never a trimmed effect |
| 6 | Balance | 40 bot games per main chapter with the upgrades a player would own by then. Targets: chapter 1 55%, chapter 5 25%, falling steadily. Session 4B teaches the bot to dodge warnings: merge `origin/claude/books-s4-play` when it is there, and add "bank with SHHH! when the water is up" for this book. The boss stays fully dodgeable (owner's wish): tune with ordinary monsters, pauses and warned attacks only |

## Rules that hold everywhere
- Endless stays exactly as it is: replay (`scripts/qa/trace.mjs`) identical for every endless room, and for every story room your task doesn't change. Name the rooms that differ on purpose.
- Mobile landscape, no new buttons, playable with the sound off, reduced motion respected. No new network calls. Saved keys are never renamed or reshaped.
- Cosmetics never use the game's random numbers.

## Tests
`npm run codemap`, `npm test`, read your own diff, one full `npm run qa` in the background, look at the screenshots, branch CI green. Known: on a slow machine the two "4x-throttled frame" checks also fail on the base; compare with the base on the same machine, never loosen them.

**Halfway check:** after about half the items, push and send the planner the SHA and what you saw in the screenshots, then keep working.

## Stop rule
Budget: 2 fix rounds or 210 min, whichever comes first. Hit it: stop, push what works, report what's left. Push after every item.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test, replay and QA counts; clear rate per chapter with the number of games; share of a run spent in water for a loud and a quiet player; speed and memory before and after; what the next stage must know; files touched; rework.
