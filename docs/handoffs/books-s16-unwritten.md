You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stages 16 and 17: The Unwritten, all five chapters, the floor that draws itself, The Ghostwriter and the ending

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage", "Balancing 35 chapters" and the owner's additions at the top of the plan, and every line about The Unwritten and stages 16-17 in the status file: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md` and `:docs/plans/books-status.md`.
Branch `claude/books-s16-unwritten` **from `origin/claude/books-s14-clockwork`** (wings 34 to 38 must exist before yours, 39 to 43). `src/book-clockwork.js`, `src/mechanic-gears.js` and `src/boss-grandfather.js` are your worked examples. Merge the Clockwork branch, then `origin/claude/books-200`, before your last checks. Don't push to main, books-200 or another session's branch, no PR. Version **1.48.0**.

**Your own files:** new `src/book-unwritten.js`, `src/mechanic-ink.js`, `src/boss-ghostwriter.js`, `src/fit/unwritten.js`, your tests; you also own `ink.js`, `unwritten-enemies.js`, `art/unwritten.js` (fix there only what you find broken). Only the smallest edits (a hook, an import, a table row) in `main.js`, `render.js`, `mechanics.js`, `story.js`, `bosses.js`.
Commit and push after every item, and note what is half done: a usage limit may stop you, and the planner wakes you.

## Build in this order, one commit and push each
The headers list everything the game must supply and act on: read the headers of `src/ink.js`, `src/unwritten-enemies.js` and `src/art/unwritten.js` whole. Art and rules meet only in `src/fit/unwritten.js`, which doesn't exist yet: write it like `src/fit/clockwork.js`, with a test that every rules state gives a drawable state.
| # | Item | Details that must be right |
|---|---|---|
| 1 | The book | `src/book-unwritten.js` through `NEW_BOOKS`: wings 39 to 43, 9 rooms, elite 5, boss 9, theme `UNWRITTEN_THEME`, `paintFloor` and `paintShelf`, names from the art file (First Page, The Margins, Crossed Out, The Rough Draft, The Ghostwriter), one taunt and one short line each. Speed never above wing 18's level; health rises gently from The Clockwork's, near 3x |
| 2 | The floor | Step it AFTER the player moved. Walls = `ink.blocked` (rebuild paths on a `paths` event); books, pages and line of sight = `ink.solid`; 'drawing' cells can be walked on (use the rules, not the art's `canStand()`). Holes: DASH, books and pages cross them. Pass doors, pickups, torn pages, librarians' traps and trapped librarians as things the eraser never takes. One new floor sheet a room, the old one dropped. One line, first time: "Noise rubs out the floor. Stay quiet and it stays." |
| 3 | Monsters | Typos (letters are harmless until the word is done; hitting a letter breaks it), Red Pen, Blot (`split()` when a big one dies), First Draft. Call `struck()` on every hit. Pass `env.fireRate`, `env.hole = ink.isHoleAt`, `env.free = ink.isClearAt` |
| 4 | Chapters 1 to 4 | 1 teach: the room draws itself, nearly no erasing, few monsters. 2 twist: Typos arrive, noise starts to cost floor. 3 mix: Red Pens cross out floor, Blots hide in ink, the normal monsters return. 4 flip: `INK.roughRate`, and holes become your weapon: lure what can't cross them, throw over them |
| 5 | The Ghostwriter, chapter 5 | The reveal on entering: two notes, he rises, 3 s at most, a tap skips it. Phases by health; pass `boss.keep` to ink as `env.keep`; no shelf inside `ghostKeepOut()`; draw him BEFORE the player, pass `env.look`. His letters: `ghostLettersAt()` for hits, `drawLetterPage` for pages, `struck()` decides when a letter is gone. Boss damage x `dmgMult`. 75% size stays (owner's choice). **Owner's rule: every attack can be dodged** on foot, 0.4 s reaction, from any spot, holes included: test it with the real room and floor. Fight 60 to 120 s |
| 6 | The ending | After he falls: his `defeated` scene, then two or three short plain lines that close the story (he wrote every author you beat; now the page is yours). Max 6 s, a tap skips it, saved like any other clear. The shelf shows all seven books finished. No new saved key |
| 7 | Speed and memory | Frame time in the 30-enemy room at most 1.5 ms (4x-throttled) above a plain wing 18 room without its water; floor 23 MB a room, boss 8 to 14 MB: free on leaving (`leave` hook) |
| 8 | Balance | One "how to play" function in `scripts/bot-books.mjs` (keeps quiet when floor goes, never walks at a hole, shoots letters). Repeatable runs (`scripts/sandbox.mjs`), 40 games per chapter, 120 where you tune and for the finale; one chapter per call (the browser dies near 350 fresh pages). Targets 39 / 34 / 29 / 24 / 20%, falling steadily; the finale at or below The Clockwork's. Its `mechanic` factor as in `story-meta.test.js`: measured and documented, 2 at most. Results in `docs/balance/1.48.0-unwritten.md` |

**Done when** noise costs you floor and you feel it, nobody is ever trapped or drops because of the floor alone, and the last fight feels like the end of seven books.

## Mistakes the other books already made (don't repeat them)
- `startRun` replaces `player`: never keep it, or W and H, from load time. Refresh every step and every frame.
- State that must not cross runs or rooms (counters, timers) is reset in the room start hook. Test a second run in the same page.
- Bosses' rooms: cap living monsters at about 14 (`crowd` in the wing), so the warnings stay readable.
- A quiet player must still meet the mechanic, a loud one must be able to survive it.

## Rules that hold everywhere
- Endless stays exactly as it is: replay (`scripts/qa/trace.mjs`) identical for all 76 existing rooms with the Book Courier.
- Mobile landscape, no new buttons, playable with the sound off, reduced motion respected. No new network calls. Saved keys are never renamed or reshaped.
- Every attack is warned and can be walked out of (react 0.4 s, walking only). Warnings are the loudest thing on screen; nothing covers the player.

## Tests
`npm run codemap`, `npm test`, read your own diff, one full `npm run qa` in the background, look at the screenshots, branch CI green. Known on slow machines, also on the base: the "4x-throttled frame" checks and `unwritten` 60-monster timing. Compare on the same machine, never loosen them.

**Halfway check:** after item 4, push and send the planner the SHA and what you saw in the screenshots, then keep working.

## Stop rule
Budget: 2 fix rounds or 300 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test, replay and QA counts; clear rate per chapter with the number of games, quiet and loud; share of floor gone (quiet and loud); the boss's fight length and hits per attack; what still reads badly; files touched; rework.
