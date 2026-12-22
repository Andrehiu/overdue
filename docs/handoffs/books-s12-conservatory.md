You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stages 12 and 13: The Overgrown Conservatory, all five chapters, the vines and The Perennial

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage", "Balancing 35 chapters" and the owner's additions at the top of the plan: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`.
Branch `claude/books-s12-conservatory` **from `origin/claude/books-s9-western`** (wings 24 to 28 must exist before yours, 29 to 33). `src/book-western.js`, `src/mechanic-duel.js`, `src/boss-pen.js`, `src/mechanic-quiet-one.js` and `src/mechanic-noise-tide.js` (on books-200) are your worked examples. Those books are still being balanced: merge the Western branch, then `origin/claude/books-200`, before your last checks. Don't push to main, books-200 or another session's branch, no PR. Version **1.44.0**.

**Your own files:** new `src/book-conservatory.js`, `src/mechanic-vines.js`, `src/boss-perennial.js`, your tests; you also own `vines.js`, `conservatory-enemies.js`, `fit/conservatory.js`, `art/conservatory.js` (fix there only what you find broken). Only the smallest edits (a hook, an import, a table row) in `main.js`, `render.js`, `mechanics.js`, `story.js`, `bosses.js`.
**The usage limit may stop you before 05:20 Singapore time:** commit and push after every item and note what is half done; the planner wakes you.

## Build in this order, one commit and push each
The headers list everything the game must supply and act on: read `src/vines.js`, `src/conservatory-enemies.js`, `src/art/conservatory.js` headers whole. Join art and rules only through `src/fit/conservatory.js` (worked example: `scripts/art/fit-preview.mjs`).
| # | Item | Details that must be right |
|---|---|---|
| 1 | The book | `src/book-conservatory.js` through `NEW_BOOKS`: wings 29 to 33, 9 rooms, elite 5, boss 9, theme `CONSERVATORY_THEME`, `paintFloor` and `paintShelf`, names from the art file, one taunt and one short line each. Speed never above wing 18's level; health rises gently from The Western's |
| 2 | The vines | Blocking vines stop the player AND walking monsters, and the walking paths know them. Books cut any vine they pass through, no aiming needed, every kind of throw counts (orbit, bookmark, pop-up, cat). They grow faster with noise. Never seal anything off, never trap the player or a pickup; a dash into a vine must not stick. One line, first time: "Your books cut the vines. Loud makes them grow." |
| 3 | Monsters | Snapdragon (rooted: no knock-back), Pollen Puff, Hedge Hog, Mantiscript. **Known gaps to fix:** the Puff pops with no warning: give it a short warning (0.4 s, state `warn` exists in the art). The Hog warns only its first leg: warn every leg, or stop it after the leg that was shown |
| 4 | Chapters 1 to 4 | 1 teach: vines alone, few monsters, slow growth. 2 twist: Pollen Puffs, a sneeze scatters your books. 3 mix: normal monsters return and vines close the short ways. 4 flip: use the vines, they hold monsters back and a rolling Hog breaks a way through. Names from the art file |
| 5 | The Perennial, chapter 5 | Three lives; between them its roots are bare and must be cut, else it comes back. Lash, roots, thorn ring with one gap: each warned, walked out of, the drawn edge is the edge that hurts, the gap always reachable. Fight 60 to 100 s |
| 6 | Speed and memory | Vines are drawn in every room: frame time in the 30-enemy room at most 1.5 ms (4x-throttled) above a plain wing 18 room without its water; free the vine sheets on leaving (`leave` hook) |
| 7 | Balance | One "how to play" function in `scripts/bot-books.mjs`. 40 games per chapter, 120 where you tune. Targets 41 / 36 / 31 / 26 / 22%, falling steadily |

**Done when** every room has a path at all times (test 200 seeded rooms at top noise), and cutting feels automatic: a player who never thinks about aiming still keeps a way open.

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
SHA; test, replay and QA counts; clear rate per chapter with the number of games, quiet and loud; share of floor closed by vines on average and at worst; the boss's fight length; what still reads badly; what the next stage must know; files touched; rework.
