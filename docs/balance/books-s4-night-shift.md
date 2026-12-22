# The Night Shift balance (books stage 4B)

Command: `node scripts/books-balance.mjs --runs=120 --campaigns=12` (bot policy "rare", 844x390). Upgrades: each campaign plays the chapters in
order from a fresh save and spends every fine on the cheapest Renovation (no Book Bag kits). The bot is not a person: compare rows, don't read
them as real clear rates. Noise is about ±9 points at 120 runs, ±15 at 40.

| Chapter (wing) | 1 (1) | 2 (2) | 3 (4) | 4 (7) | 5 (10) |
|---|---|---|---|---|---|
| Target | 90% | | | | 45% |
| Bot, 120 runs | 99% | 99% | 83% | 79% | 32% |
| Human-like bot, 40 runs (`--human=1`) | 100% | 98% | 60% | 63% | 20% |
| Bot holding SHHH! for loud pages, 40 runs (`--hunt=1`) | 98% | 98% | 88% | 70% | 50% |
| Renovation levels on arrival | 0 | 4.3 | 8.7 | 13.4 | 19.4 |

- The Night Editor: 0 hits in 1594 s and 322 warnings for the bot that answers; a player standing still took 71 hits from 78 attacks. It never
  ends a run for a player who answers, so it was left as designed (no extra adds, pauses or page rings).
- Chapter 5 is below target, and not because of the boss: 53 of its 82 deaths are in room 3. Books 1 and 2 keep their wings' numbers (plan), so
  no room was changed.
- Torn pages in a normal run (bank at Rowdy): quiet pages found in 72/120 (chapter 2) and 110/120 (chapter 4) runs; loud pages 0/120.
  Holding SHHH!: chapter 1 40/40, chapter 3 40/40, chapter 5 38/40.
