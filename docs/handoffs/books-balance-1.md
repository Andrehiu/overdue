You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: final balance pass, part 1: books 1 to 4 (20 chapters), plus four small leftovers

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Balancing 35 chapters" in the plan and the balance notes in the status file: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md` and `:docs/plans/books-status.md`.
Branch `claude/books-balance-1` from the newest `origin/claude/books-200`. Don't push to main, books-200 or another session's branch, no PR, no version bump. Books 5 to 7 are being balanced by other sessions right now: never touch their files.

**Yours to change:** the wing rows of books 1 and 2 in `src/story.js`, `src/book-horror.js`, `src/book-western.js`, the crowd limit, `src/mechanic-tide.js` and `src/tide.js` numbers, `scripts/bot-books.mjs` (existing functions only).

## 1. Measure first, change nothing (one table)
Earlier numbers came from runs that were not repeatable. Measure all 20 chapters again with the repeatable scripts (`scripts/sandbox.mjs`), 120 games each, one chapter per process (the browser dies near 350 fresh pages), at most as many processes as there are cores. Books 1 and 2 with the upgrades a player owns on arrival (campaign saves), books 3 and 4 with all Renovations. Move The Horror's player from `scripts/balance-horror-bot.mjs` into `scripts/bot-books.mjs` so that one script measures all books. Push the table before tuning.

## 2. Tune only what is clearly off (more than 8 points at 120 games)
| Book | Target, chapters 1 to 5 | Known |
|---|---|---|
| The Night Shift | 90 / 80 / 70 / 60 / 45% | chapter 5 is a wall (73 to 40%): make the last step smaller by making chapters 3 and 4 a little harder, or chapter 5 a little easier |
| The Sunken Stacks | 55 / 47 / 40 / 35 / 28% | last measured 60 / 48 / 83 / 78 / 63%: chapters 3 to 5 are far too easy. The spawn budget alone broke the ladder test and a stronger tide did nothing. Look at what kills and what doesn't: health, page patterns, elite share, Old Inkmaw's health and pace, breaks between waves. If 28% can't be reached fairly, get chapters 3 to 5 falling steadily and below 50%, and say what stopped you |
| The Horror | 42 / 38 / 33 / 28 / 24% | chapter 1 at 55%: too easy. The Quiet One almost never hits a moving player: let it come closer to being felt (hunts sooner, or a slightly longer reach), never unfair: still avoidable on foot with 0.4 s to react |
| The Western | 42 / 37 / 32 / 27 / 23% | 40 / 42 / 28 / 33 / 27%: chapters 2, 4 and 5 a little easy. The Fastest Pen's room has no limit on living monsters: give it `crowd` (about 16; Mort's room has 14), then measure again |
Rules: one change at a time, 120 games before and after, keep or undo it, write it down. Enemy speed never above wing 18's level. Every chapter harder than the one before in its book, each finale harder than the last book's; `test/story-meta.test.js` keeps passing without being loosened. Endless and the lost chapters keep their numbers (replay: only the wings you changed on purpose may differ; list them).

## 3. Leftovers (small, after the balance table is pushed)
- `mechanic-quiet-one.js`: record Squeaker and Long Arm as met when they appear (one `discover()` each).
- SHHH! button in The Western: while the bell tolls and "BANK NOW" shows, the button's own label seemed to be missing in one screenshot (wing 24, room 3). Check it; the label must stay readable.
- iPad perk screen: the Masterwork message covered the title in one screenshot. Check, and move the message if it is real.
- Loud torn pages: a player who always stays quiet never finds one. Check that the hint tells them how.

## Tests
`npm run codemap`, `npm test`, read your own diff, replay, one full `npm run qa` in the background, look at the screenshots, CI green. Known on slow machines, also on the base: "4x-throttled frame" and the `unwritten` 60-monster timing: compare, never loosen.

## Stop rule
Budget: 240 min. Commit and push after every step; a usage limit may stop you. Hit the budget: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; one table with before, after and target for 20 chapters; what you changed and why; what you tried and undid; the four leftovers; test, replay and QA counts.
