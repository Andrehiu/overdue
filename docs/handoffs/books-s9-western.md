You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stages 9 and 10: The Western, all five chapters, the duel and The Fastest Pen

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage", "Balancing 35 chapters" and the owner's additions at the top of the plan: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`.
Branch `claude/books-s9-western` **from `origin/claude/books-s7-horror`** (its wings 19 to 23 must exist before yours, 24 to 28; `src/book-horror.js`, `mechanic-quiet-one.js`, `boss-mort.js` and `mort-dodge.test.js` are your worked example). The Horror is still being balanced: merge its branch, then `origin/claude/books-200`, before your last checks. Don't push to main, books-200 or the Horror branch, no PR. Version **1.41.0**.

**Your own files:** new `src/book-western.js`, `src/mechanic-duel.js`, `src/boss-pen.js`, your tests; you also own `duel.js`, `western-enemies.js`, `fit/western.js`, `art/western.js` (fix there only what you find broken). Leave everything else alone except the smallest edits (a hook, an import, a table row) in `main.js`, `render.js`, `mechanics.js`, `story.js`, `bosses.js`. Other sessions own the shelf and saves, the water, the librarians (`librarian-live.js`, `small-duel.js`) and The Horror.
**The usage limit may stop you before 05:20 Singapore time:** commit and push after every item and note what is half done; the planner wakes you.

## Build in this order, one commit and push each
Every header lists what the game must supply and act on: read `src/duel.js`, `src/western-enemies.js`, `src/art/western.js` headers whole. Join art and rules only through `src/fit/western.js` (worked example: `scripts/art/fit-preview.mjs`).
| # | Item | Details that must be right |
|---|---|---|
| 1 | The book | `src/book-western.js` through `NEW_BOOKS`: wings 24 to 28, 9 rooms, elite 5, boss 9, theme `WESTERN_THEME`, names from the art file, floor marks with `drawFloorDecal`, one taunt and one short line each. No `STORY_ENEMY_SCALE`. Speed never above wing 18's level; health rises gently from The Horror's |
| 2 | Monsters | Tumblepage, Rattlespine, Dust Jacket with clouds, Paper Vulture. Clouds hide monsters from auto-aim (`aimable`), never a shot or the player. The Rattlespine's line stops at a shelf. Coins a Vulture took are never lost for good |
| 3 | The duel | Follow the event list in `duel.js` exactly. SHHH! turns into DRAW (no new button). No throwing in a duel. **Owner's rules:** no monsters arrive during a duel; a clean draw fans the hammer, one shot per monster in quick succession, the gunslinger last with the huge book, and kills everything on the screen; bosses survive with `bossDamage`; then a brief respite of 2 s before monsters come again. Longer rooms are fine. Kills in the volley add no noise. Shown words: `DUEL_HELP` |
| 4 | Seen, not only heard | Bell, toll rings, dark edges, close-up of the hand, the ring, the result: everything works with the sound off. `duelLayout` keeps it on screen at 667x331 and clear of the buttons. Reduced motion as the art file says |
| 5 | Chapters 1 to 4 | 1 High Noon (teach): slow honest duels, loud pays more. 2 The Saloon (twist): he bluffs, the crowd stays frozen. 3 The Night Train (mix): the crowd keeps fighting while you duel. 4 Wanted (flip): you call the duel by holding SHHH!. Settings are in `CHAPTERS` of `duel.js` |
| 6 | The Fastest Pen, chapter 5 | `src/boss-pen.js`: fan, lasso, blot, each warned and walked out of (`lassoHits`, `blotHits`; the drawn edge is the edge that hurts), duels at his health marks (`duelPending`, `bossFloor`). He bluffs: the hand never lies for the honest ring. Fight 60 to 100 s |
| 7 | The Deputy | The rescue spot of stage 6 already knows this book (`planRescue`). When stage 6 is merged into books-200, check that the Deputy appears trapped here and that a small duel never overlaps a room duel. Not merged yet: note it in your report |
| 8 | Balance | One "how to play" function in `scripts/bot-books.mjs` (draws with a 0.25 s reaction plus normal spread; a second, careless player misses half). 40 games per chapter, 120 where you tune. Targets 42 / 37 / 32 / 27 / 23%, falling steadily |

**Done when** the duel is clear and fair with the sound off, and bluffs feel fair: a player who watches the hand always wins. Losing every duel must still leave a room winnable.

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
SHA; test, replay and QA counts; clear rate per chapter with the number of games; duels per room, share won by a 0.25 s reaction and by a careless player; the boss's fight length; what still reads badly; what the next stage must know; files touched; rework.
