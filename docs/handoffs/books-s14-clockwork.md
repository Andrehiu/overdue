You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stages 14 and 15: The Clockwork Archive, all five chapters, the gears and The Grandfather

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage", "Balancing 35 chapters" and the owner's additions at the top of the plan, and every line about stages 14-15 and book 6 in the status file: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md` and `:docs/plans/books-status.md`.
Branch `claude/books-s14-clockwork` **from `origin/claude/books-s12-conservatory`** (wings 29 to 33 must exist before yours, 34 to 38). `src/book-conservatory.js`, `src/mechanic-vines.js` and `src/boss-pen.js` are your worked examples. Those books are still being balanced: merge the Conservatory branch, then `origin/claude/books-200`, before your last checks. Don't push to main, books-200 or another session's branch, no PR. Version **1.46.0**.

**Your own files:** new `src/book-clockwork.js`, `src/mechanic-gears.js`, `src/boss-grandfather.js`, your tests; you also own `gears.js`, `clockwork-enemies.js`, `fit/clockwork.js`, `art/clockwork.js` (fix there only what you find broken). Only the smallest edits (a hook, an import, a table row) in `main.js`, `render.js`, `mechanics.js`, `story.js`, `bosses.js`.
**A usage limit may stop you before 05:20 Singapore time:** commit and push after every item and note what is half done; the planner wakes you.

## Build in this order, one commit and push each
The headers list everything the game must supply and act on: read `src/gears.js`, `src/clockwork-enemies.js`, `src/art/clockwork.js` headers whole. Join art and rules only through `src/fit/clockwork.js` (worked example: `scripts/art/fit-preview.mjs`).
| # | Item | Details that must be right |
|---|---|---|
| 1 | The book | `src/book-clockwork.js` through `NEW_BOOKS`: wings 34 to 38, 9 rooms, elite 5, boss 9, theme `CLOCKWORK_THEME`, `paintFloor` and `paintShelf`, names from the art file (Clocking On, The Card Room, The Typing Pool, The Belfry, The Grandfather), one taunt and one short line each. Speed never above wing 18's level; health rises gently from The Conservatory's, near 2.9x |
| 2 | The gears | `carry()` moves the player and ordinary enemies, never the five clockwork monsters (their own step does it). They turn faster with noise; SHHH! calls `reverseGears()`. The push must never carry anyone into a wall or shelf and pin them, never beat walking speed (you can always walk off), and coins and pages of a librarian ride along or stay still, whichever the rules file says. One line, first time: "The floor turns. Loud speeds it up, SHHH! turns it back." |
| 3 | Monsters | Tick (rides on your back; dash throws it), Card Shark, Qwerty Crab (draw `walk` as `ready` without a tell), Cuckoo. All readable on a turning gear |
| 4 | Chapters 1 to 4 | 1 teach: one or two slow gears, few monsters, a Tick now and then. 2 twist: Card Sharks swim across the gears. 3 mix: the Crab's rows of letters and the normal monsters return. 4 flip: use the gears, SHHH! turns the floor and carries the crowd away from you or into a Tick's burst |
| 5 | The Grandfather, chapter 5 | Pendulum, chime, weights: warned, walked out of with the gears still turning (**the dodge test must include the push**), the drawn edge is the edge that hurts. **Known gap:** his case is drawn room-high but his hit circle is r 60: his case must block walking and books must hit what is drawn. Pass `keepOut: [grandfatherKeepOut(W, H)]`. Boss damage x `dmgMult`. When he runs down he is open. Quiet signs on the gears in this fight (`calm: true`), so the arrows don't drown the warnings. Fight 60 to 100 s |
| 6 | Speed and memory | Frame time in the 30-enemy room at most 1.5 ms (4x-throttled) above a plain wing 18 room without its water; about 39 MB of art if all is loaded: load only the chapter's own, free it on leaving (`leave` hook) |
| 7 | Balance | One "how to play" function in `scripts/bot-books.mjs`. 40 games per chapter, 120 where you tune. Targets 40 / 35 / 30 / 25 / 21%, falling steadily. The finale's `mechanic` factor as in `story-meta.test.js`: measured and documented, 2 at most |

**Done when** the floor is something you use: a player who rides the gears does better than one who fights them, and nobody is ever carried into a hit they couldn't avoid.

## Rules that hold everywhere
- Endless stays exactly as it is: replay (`scripts/qa/trace.mjs`) identical for all 76 existing rooms with the Book Courier.
- Mobile landscape, no new buttons, playable with the sound off, reduced motion respected. No new network calls. Saved keys are never renamed or reshaped.
- Every attack is warned and can be walked out of (react 0.4 s, walking only). Warnings are the loudest thing on screen; nothing covers the player.

## Tests
`npm run codemap`, `npm test`, read your own diff, one full `npm run qa` in the background, look at the screenshots, branch CI green. Known: on a slow machine the two "4x-throttled frame" checks also fail on the base; compare with the base on the same machine, never loosen them.

**Halfway check:** after about half the items, push and send the planner the SHA and what you saw in the screenshots, then keep working.

## Stop rule
Budget: 2 fix rounds or 270 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test, replay and QA counts; clear rate per chapter with the number of games, quiet and loud; hits per minute caused by the gears' push (carried into a warned attack); the boss's fight length; what still reads badly; what the next stage must know; files touched; rework.
