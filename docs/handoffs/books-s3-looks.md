You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stage 3: the 12 perk looks and gold hearts

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need.
Branch `claude/books-s3` from `origin/claude/books-200`. Don't push to main or books-200, no PR. Version **1.34.0**, no what's-new card.
**You hold the integration lane:** you are the only session that may edit `src/main.js`, `src/render.js`, `src/screens.js`, `src/story.js`. Don't touch `src/fit/*`, `src/art/unwritten.js` or the book rule modules.

## Build in this order, one commit and push each
| # | Item | Details that must be right |
|---|---|---|
| 1 | Connect the looks | Follow the contracts at the top of `src/art/looks.js` and `src/art/looks-2.js` exactly: layers, pools, caps and lives. All 12 perks at once (this also covers stage 11). `leadLook(game.owned)` when a perk is picked and at run start, then `warmLooks()`. Books at level 1, hits and marks at level 2, the full costume at level 3 (3/3). Story and endless |
| 2 | Keep what is there | Side, split and orbit books keep their own look. Hitboxes, damage, timing, lighting and the random stream stay exactly as they are: cosmetics never use the game's random numbers |
| 3 | Gold hearts (owner's pick) | Never more than 5 hearts on screen, in one row. Every 5 extra max hearts add a colour: pink, gold, teal, purple. The top colour is lost first; a heart that lost its top colour keeps a coloured edge, so the player sees what can be healed. Gold and higher also carry a small white heart inside. Past 20 max hearts: a "+" after the row. First time a heart turns gold, one tip, once per save: "Gold hearts are extra. You lose them first." Display only: health, healing and damage don't change |
| 4 | Space | One row instead of two frees space in the HUD: check the boss strip, noise meter and room plate next to it, on both phone sizes and iPad |

## Same look, fast
100 books cost about 4.6 ms in the looks against 0.7 ms today, without a GPU. Make the code faster, never trim an effect. The late-boss speed check must stay within the budget in CLAUDE.md; report it before and after. Use `scripts/speed/` (`time.mjs`, `look.mjs`). Known: the two QA checks "4x-throttled frame <= 16.7 ms" (boss rooms of wings 15 and 17) also fail on the base commit on a slow machine (17 to 24 ms, measured 22 Dec). Compare against the base on the same machine; never loosen them.

## Tests
- Replay (`scripts/qa/trace.mjs`) without `--pixels`: identical to the base commit.
- Unit: `heartsView()` for 1 to 25 max hearts at every health; the tip shows once.
- QA: each of the 12 looks at levels 1, 2 and 3 on a phone, plus hearts at 5, 7, 10, 13 and 21. Look at the screenshots: **the build can be named from a picture**, the player is the easiest thing to find, enemy warnings stay the loudest thing on screen.
- `npm run codemap`, `npm test`, read your own diff, one full `npm run qa` in the background, branch CI green.

**Halfway check:** after item 2, push and send the planner the SHA and what you saw in the screenshots, then keep working.

## Stop rule
Budget: 2 fix rounds or 150 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; replay, test and QA counts; speed before and after; which looks read worst; what a stage 4 session must know; files touched; rework.
