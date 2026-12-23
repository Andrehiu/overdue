You are a coder session for OVERDUE! Follow CLAUDE.md. Base `claude/books-200` (12b697f or newer), your branch below. Never touch main, no PR, no version bump, start no sessions.

# Task: each book's own monsters fill its rooms, and a dying elite is no longer what kills you

Three outside critics judged 2.0. Both game reviewers (6.5/10 each) put the same two things first, and the planner measured them:
1. **Elite death bursts and elite pages cause 75 to 80% of all hearts lost in books 3 to 7.** Auto-aim chooses when and where an elite dies, so the player can't. A 17-page ring can be dodged from afar, not beside it.
2. **The new monsters hardly appear.** Share of a book's own monsters in rooms 3, 6 and 8 (kills every 0.3 s, noise free): Horror 1: 0%, Horror 3: 1%; Western 1/3/4: 7/12/6%; Conservatory 1/3/4: 0/6/7%; Clockwork 1/3/4: 1/5/10%; Unwritten 1/3/4: 0/11/13%. Bunnies are 30 to 74%. The mix (`weights` in src/book-*.js) was tuned with bunnies because they moved the win rate best.

| Session | Branch | Chapters |
|---|---|---|
| A | `claude/books-mix-a` | bursts for books 1 and 2; mix and balance for books 3 and 4 (wings 19 to 28) |
| B | `claude/books-mix-b` | mix and balance for books 5, 6 and 7 (wings 29 to 43) |

## Rules for the result
- **Bursts:** both sessions set `MAX_BURST = 8` in src/story.js (story only; endless untouched). Chapters already below 8 stay as they are. test/burst.test.js gets the new number.
- **Own monsters** (by arrivals over rooms 1 to 8, not the boss room): chapter 1 at least 20%, chapters 2 to 4 at least 35%, chapter 5 at least 30%. In chapters where the design has only one or two of them (see the book's design in docs/plans/books.md) those carry the share. Dust bunnies at most 30%, any other old monster at most 25%. Things a floor rule adds (The Quiet One, letters) don't count.
- At most two kinds of new monster with a big warning on screen at once, as now; keep every existing cap for safety and speed (`crowd`, per-type caps).
- **Targets unchanged** (`npm run`-able balance scripts, quiet, 120 games): Night Shift 90/80/70/60/45, Sunken 55/47/40/35/28, Horror 42/38/33/28/24, Western 42/37/32/27/23, Conservatory 41/36/31/26/22, Clockwork 40/35/30/25/21, Unwritten 39/34/29/24/20. Within 8 points is done; don't chase less. Use `spawnMult`, the elite share and the mix, never bigger bursts or undodgeable things.
- **What hits the player matters as much as the win rate:** report the share of hearts lost per source before and after. Wanted: elite bursts plus elite pages under 40% in books 3 to 7, and the book's own monsters and floor rule at least 25%.
- `test/story-meta.test.js` stays green without loosening it. Endless and the recorded replay of endless stay identical.
- Speed: scripts/speed/books.mjs for your books, not above 1.10 (Clockwork 1.33).

## Order, budget 150 minutes
1. A test that counts arrivals per chapter and enforces the shares above (A writes it for wings 19 to 28 and B for 29 to 43, as `test/mix-a.test.js` / `test/mix-b.test.js`, from the pure room composer, no browser). See it fail.
2. Set the mix, 40-game runs, then at most two 120-game rounds. Read docs/balance/books-final-part1.md and part2.md first: what was tried, and what didn't work.
3. Look at screenshots of three rooms per book: you should recognise the book from its monsters alone.
4. npm test, `npm run codemap`, push. Report to "@parent" (max 300 words): SHA, table of own-monster share before/after, win rates, hearts lost per source before/after, what you didn't measure. Send one interim message after the first 40-game round.

How many games a machine runs at once: 4. Lean runs: no full `npm run qa` (CI does it). Commit messages: no personal data.
