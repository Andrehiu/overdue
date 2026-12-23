You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: final balance pass, part 2: books 5 to 7, then all seven finales side by side

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Balancing 35 chapters" in the plan, the balance notes in the status file, and part 1's results: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`, `:docs/plans/books-status.md`, and `docs/balance/books-final-part1.md` on books-200.
Branch `claude/books-balance-2` from the newest `origin/claude/books-200`. No push to main or books-200, no PR, no version bump.

**Yours to change:** `src/book-conservatory.js`, `src/book-clockwork.js`, `src/book-unwritten.js`, the numbers in their mechanic and boss files, `scripts/bot-books.mjs`. Books 1 to 4 only through their finale rows, and only if step 3 needs it.

## 1. Measure first, change nothing
Same script as part 1 (`scripts/balance.mjs`, sandboxed, one process per chapter, as many processes as cores), 120 games, all Renovations, the same player policy for all three books. One 120-game set can sit 7 points low, so repeat any chapter within 4 points of a limit with a second `--seed`. Push the table.

## 2. Tune what is more than 8 points off
| Book | Target, chapters 1 to 5 |
|---|---|
| The Overgrown Conservatory | 41 / 36 / 31 / 26 / 22% |
| The Clockwork Archive | 40 / 35 / 30 / 25 / 21% |
| The Unwritten | 39 / 34 / 29 / 24 / 20% |
Every chapter harder than the one before in its book. One change at a time, before and after, keep or undo, write it down. At most three rounds per chapter; then leave it and say so.

## 3. The seven finales side by side
Wings 10, 18, 23, 28, 33, 38 and the last wing of The Unwritten: 200 games each (about 7 points either way), max Renovations except the first two (upgrades owned on arrival). The bot can't separate finales 1 point apart: the order is proven by `threat` times the measured `mechanic` factor in `test/story-meta.test.js` (max 2, reason in `docs/balance`). No finale may measure more than 7 points easier than the one before it.

## 4. What always being loud costs
Loud (never SHHH) for chapters 1 and 5 of all seven books, 40 games: a table only. Under 3% in a chapter 1 is too harsh: say so, and propose a change.

## Tests
`npm run codemap`, `npm test`, your own diff, replay (list the wings that differ on purpose), CI green. Known on slow machines: "4x-throttled frame" checks and the `unwritten` 60-monster timing: compare with the base, never loosen.

## Stop rule
Budget 180 min. Push after every step. Hit it: stop, push what works, report what's left.

## Report back (send_message to the planner session that started you; short tables)
SHA; before, after and target for 15 chapters; the seven finales; the loud table; what you undid.
