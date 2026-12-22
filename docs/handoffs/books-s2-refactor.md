You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stage 2: make story mode ready for seven books (players see no change)

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Also `src/books.js`, `src/book-progress.js`, `scripts/record-fixed.mjs`, `scripts/qa/trace.mjs`.
Branch `claude/books-s2` from `origin/claude/books-200` (a3a52dc or later). Don't push to main or books-200, no PR. Set the version to **1.33.0**, no what's-new card.
**You hold the integration lane:** you are the only session that may edit `src/main.js`, `src/render.js`, `src/screens.js`, `src/story.js`. Don't touch `src/art/*` or the unconnected rule modules (`quiet-one.js`, `horror-enemies.js`, `librarians.js`); other sessions own them.

**Goal:** new books can be added as new files, without editing one huge file. The proof is that every wing, and endless, plays exactly as before.

## Rules
- Nothing a player can see changes: rooms, spawns, fines, difficulty, unlocks, look, lighting, sound. Endless too.
- Move code first, tidy never. If you find an old bug, report it; don't fix it here.
- No saved key is renamed or reshaped. Wings 1-18 keep their numbers.

## Build in this order, one commit and push each
| # | Item | Details that must be right |
|---|---|---|
| 1 | Record first | `npm run trace -- --record` on the untouched code, twice, to prove both files are identical. The trace barely covers perks: add cases with builds (each of the 12 perks at 3/3 with its Masterwork somewhere, plus noise at Riot with a SHHH!), and record those on the untouched game code too. Keep the baseline outside the repo; say how big it is. After every item below: `--compare` finds no difference, and `test/record-fixed.test.js` passes without rewriting its fixture |
| 2 | Save field | `normalizeProgress()` keeps `books: normalizeBooks(raw)`; everything that rewrites progress keeps it. Unlocking stays exactly as today: the switch to books rules comes in stage 4. Test with real old saves: new player, mid Act I, wing 10 cleared, all 18 cleared, an old backup code |
| 3 | Chapter data instead of acts | Rooms per chapter, elite and boss room, room curve, budget multiplier, spawn-unlock shift and theme are read per wing from its book (defaults per book, overridable per wing), not from `act === 2`. Same values for 1-18. `src/themes.js` can take a theme registered by a book file |
| 4 | Difficulty tier | `difficulty()` uses a stored tier (`tierOf()` in `books.js`), not the wing's place. Tiers 0-17 give today's numbers. For tiers above 17: speed, page speed and spawn gaps stay at wing 18's level, budget stays at wing 18's, and health climbs evenly from 2.6x to about 3x at the last chapter (wing 43). The threat score must rise with every chapter; a unit test covers all 43 |
| 5 | Enemy and boss code in its own files | `updateEnemies()`, `bossAI()`, `harbourAI()` and enemy creation move out of `main.js` (e.g. `src/enemies.js`, `src/bosses.js`), with one table: type -> step function, so a new monster is one new entry from its own file. Same for drawing: type -> draw function, plus an optional "tell" drawn after `renderLights()` |
| 6 | Mechanic hooks | One small interface a book's mechanic can use: `roomStart`, `step`, `kill`, `hit`, `throw`, `noise`, `shhh`, `drawFloor`, `drawAbove` (after the lights), `drawHud`, `roomEnd`, plus "may the room finish?", "are throws on?" and a change to the player's speed. Rewire the tide (wing 17) and the Harbourmaster (wing 15) through it as proof. An empty hook costs nothing. No allocation per frame |
| 7 | Tools | `scripts/codemap.mjs` also scans `src/art/`. In `books.js`: name book 1 "The Night Shift" and take spine colours from `src/art/shelf.js`, so there is one list. Leave The Western's `rule` sentence alone; another session is changing it |
| 8 | Two unsteady QA checks | (a) "enemy body luminance" in `scripts/qa/readability.mjs` reads a bunny at a random moment of its hop: about 1 run in 7 dips to 0.216 against 0.22, on v1.31.0 as well (measured). Read it at a fixed pose and time. Don't lower the limit; if the fixed pose is below it, report. (b) iPad mini "dragging that finger past the deadzone shows the circle" (`scripts/qa/run.mjs`, about line 661): the finger was already released before the drag. Find the cause. Never skip or loosen a check |

## What comes next (so the hooks fit; don't build it)
Look at the contracts at the top of these files: `src/quiet-one.js` (a hunter that is not in `enemies`, needs every sound with a position), `src/duel.js` on `claude/western-rules` (freezes enemies, stops throws, changes the SHHH! button, keeps the room from finishing), `src/librarians.js` (changes stats, throws and SHHH!), and `src/vines.js` when it appears on `claude/conservatory-rules` (blocks floor cells, books cut them). End your report with one line per file: does it fit the hooks, and what is missing?

## Tests
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa`, branch CI green. Late-boss speed check no worse than before (state both numbers).
- Size report: lines in `main.js` and `render.js` before and after. Aim for `main.js` under 1,900.

## Stop rule
Budget: 2 fix rounds or 300 min, whichever comes first. Hit it → stop, push the last item that compares clean, report what's left. Never push a commit whose trace differs.

**Halfway check:** after item 4, push and send the planner the SHA and the compare results, then keep working; a reply comes only if something should change.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; trace and fixed-recording results per item; test and QA counts; old-save results; speed before and after; the hook interface in 15 lines or fewer; how to add a new monster, boss, mechanic and theme (one line each); file sizes; the fit check; rework.
