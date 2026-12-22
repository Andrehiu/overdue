You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stage 6: playable librarians

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage" and "Balancing 35 chapters" in the plan: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`, and the notes for your stage in `docs/plans/books-status.md` on the same branch.
Branch `claude/books-s6-librarians` from `origin/claude/books-200`. Don't push to main or books-200, no PR. Version **1.37.0**.

**Five sessions work side by side.** Keep your logic in your own files. In `main.js`, `render.js`, `bosses.js`, `chapters.js`, `story.js` make only the smallest edits (a hook, an import, a table row).
| Session | Branch | Owns |
|---|---|---|
| 4A, menus and saves | `claude/books-s4-menus` | `screens.js`, `meta.js`, `book-progress.js`, `books.js`, `art/shelf.js`, `index.html`, `game.css`, unlocking |
| 4B, The Night Shift in play | `claude/books-s4-play` | `boss-editor.js`, `torn-pages.js`, the bot players in `scripts/` |
| 5, The Sunken Stacks in play | `claude/books-s5-play` | `mechanic-noise-tide.js`, `boss-inkmaw.js`, `mechanic-tide.js` |
| 6, playable librarians | `claude/books-s6-librarians` | `looks-live.js`, `librarians.js`, `small-duel.js`, `courier*.js`, `art/librarians*.js`, new `librarian-live.js` |
| 7 and 8, The Horror | `claude/books-s7-horror` | `quiet-one.js`, `horror-enemies.js`, `fit/horror.js`, `art/horror.js`, new `book-horror.js`, `mechanic-quiet-one.js`, `boss-mort.js`, `mort.js` |
CODEMAP.md conflicts are normal: regenerate it. Merge `origin/claude/books-200` into your branch before your last checks.

**The usage limit may stop everyone at any moment before 05:20 Singapore time:** commit and push after every item, and note in the commit what is half done. If you are cut off, the planner wakes you.

## Build in this order, one commit and push each
Rules: `src/librarians.js`, `src/small-duel.js` (headers list all the game must supply and act on). Art: `src/art/librarians-2.js` (it covers all five). Join them only through `src/fit/librarians.js`; never use `artState()`.
| # | Item | Details that must be right |
|---|---|---|
| 1 | One place for "who" | `game.who` for the run, from `tonight(pick, mode, rescued)`. Endless is always the courier. Hearts and speed through `applyLibrarian()`. In `looks-live.js` set `s.who` and pass `who` to `warmLooks`, so each perk costume fits each librarian. The courier plays and draws exactly as today |
| 2 | The Cat | 3 hearts, speed 1.2. DASH ends in a hiss that scares enemies off: enemies need a "walk away" state (bosses only flinch). Hiss scares at k = 0 of `hiss` |
| 3 | The Janitor | Mops pages out of the air, throws the bucket back; hurled pages leave at k = 0.5 of `hurl`; bucket pips under the feet |
| 4 | Rescue | `planRescue`, `rescueSpot`, `rescueCleared`: the Cat hides in The Night Shift, the Janitor in The Sunken Stacks, the Archivist in The Horror, the Deputy in The Western. Trapped figure with a help sign, freed when the room is cleared, saved at once with `addLibrarian()`, one short line: "The Cat is free. Pick who works tonight." |
| 5 | Who works tonight | `mountWho` from the art file, opened before a story run once at least one librarian is rescued; the last pick is remembered inside the `books` save field. Session 4A owns `screens.js` and the open book: build the screen in your own file and add one small call. Hearts there use `heart-art.js` |
| 6 | The Archivist | 4 hearts, traps that SHHH! sets off (damage 4x a book, 6 traps) |
| 7 | The Deputy | 5 hearts, small duel after 12 beaten enemies; SHHH! fires on release while `canDuel()`; no small duel while a boss is alive (`bigDuel: true`) |
| 8 | Fair | Same seeds, 40 bot games each in wings 4 and 7 with the same upgrades: every librarian within 8 points of the courier. Tune numbers in `TUNE` and `LIBRARIANS` only |

**Done when each one plays differently within one room.**

## Rules that hold everywhere
- Endless stays exactly as it is: replay (`scripts/qa/trace.mjs`) identical for all 76 existing rooms with the Book Courier.
- Mobile landscape, no new buttons, playable with the sound off, reduced motion respected. No new network calls. Saved keys are never renamed or reshaped.
- Every attack is warned and can be walked out of (react 0.4 s, walking only). Warnings are the loudest thing on screen; nothing covers the player.

## Tests
`npm run codemap`, `npm test`, read your own diff, one full `npm run qa` in the background, look at the screenshots, branch CI green. Known: on a slow machine the two "4x-throttled frame" checks also fail on the base; compare with the base on the same machine, never loosen them.

**Halfway check:** after about half the items, push and send the planner the SHA and what you saw in the screenshots, then keep working.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test, replay and QA counts; clear rate per librarian with the number of games; a screenshot check of each librarian in each of the 12 costumes; which costume fits worst; what the next stage must know; files touched; rework.
