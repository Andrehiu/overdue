You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stage 4B: The Night Editor, torn pages and the Night Shift balance

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage" and "Balancing 35 chapters" in the plan: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`.
Branch `claude/books-s4-play` from `origin/claude/books-200`. Don't push to main or books-200, no PR. No version bump (4A does it).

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
| 1 | The Night Editor | The boss of story wing 10 only (Night Shift, chapter 5), added with one `addBoss('editor', ...)` from `src/boss-editor.js`. Rules `src/night-editor.js`, art `src/art/night-editor.js`, joined through `src/fit/bosses.js` (its header and `scripts/art/fit-preview.mjs` show how). Supply W, H, player, playerVel, playerSpeed (without slows), free, slowAt, dash, hpFrac, noise, shhh, noiseEffect. Act on its events: hit, pages (they bring their own speed and life: no wing speed multiplier on top), thud, adds, woke, dead. Its desk under it; warnings drawn after the lights; the player drawn after the boss and never covered |
| 2 | How it reads | Asleep at its desk; noise wakes it, SHHH! while it stirs sends it back to sleep, once per phase. One short line the first time: "Shh! It wakes when you're loud." Boss strip, name, taunt, defeat and the win screen as for other bosses |
| 3 | Torn pages | `src/torn-pages.js`, pure and tested, plus small hooks. Each main chapter hides one page (table below). **Loud:** it drops the first time noise reaches Riot from room 2 on. **Quiet:** it drops after 12 s in a row below Murmur while monsters are alive, from room 2 on. It lands on open floor the player can reach, 100 to 220 px away, and stays until the room ends; if missed, it can come again in the next room. Never in endless, in lost chapters, in a boss room, or once it is owned. Picking it up: `addPage()`, saved at once so a death doesn't lose it, `drawLostFound`, a sound, and `game.pageFound = wing` for the end screen |
| 4 | The bot | `scripts/` bot players learn: answer a warning by walking out of it, wake or shush the Editor, bank with SHHH! at Rowdy, pick up torn pages. Every later book will reuse this, so keep one clean "how to play this mechanic" function per book |
| 5 | Balance | 40 bot games per main chapter, with the upgrades a player would own by then (from fines earned so far). Targets: chapter 1 90%, chapter 5 45%, falling steadily in between. **The boss stays fully dodgeable** (owner's wish): if chapter 5 is too easy, add ordinary monsters to the fight, shorten the pauses or add warned page rings with openings; never add unwarned hits. Check the jumps 4 to 7 and 7 to 10 |

| Chapter (wing) | 1 (1) | 2 (2) | 3 (4) | 4 (7) | 5 (10) |
|---|---|---|---|---|---|
| Hides lost chapter | 3 | 5 | 6 | 8 | 9 |
| Comes out when | loud | quiet | loud | quiet | loud |

For The Sunken Stacks (used from stage 5): chapters 1, 2, 4 (wings 11, 13, 17) hide 12 loud, 14 quiet, 16 loud. Put both in one table in `torn-pages.js` with `hintFor(lostWing)`; 4A shows the hints.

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
SHA; test, replay and QA counts; clear rate per chapter with the number of games; hits per minute from the Editor for a player who answers; how often a normal run finds its page; what the next stage must know; files touched; rework.
