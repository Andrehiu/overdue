# The Sunken Stacks balance (books stage 5)

Command: `node scripts/books-balance.mjs --wings=1,2,4,7,10,11,13,15,17,18 --measure=11,13,15,17,18 --campaigns=8 --runs=40`
(bot policy "rare", 844x390; `--loud=1` never SHHHs). The bot is not a person: compare rows. Noise is about ±15 points at 40 runs.

| Chapter (wing) | 1 (11) | 2 (13) | 3 (15) | 4 (17) | 5 (18) |
|---|---|---|---|---|---|
| Target | 55% | 47% | 40% | 32% | 25% |
| Bot, banks with SHHH! | 60% | 48% | 83% | 78% | 63% |
| Time standing in water | 1% | 2% | 3% | 11% | 11% |
| Bot, never SHHH! | 25% | 8% | 40% | 35% | 28% |
| Time standing in water | 10% | 13% | 21% | 30% | 34% |
| Renovation levels on arrival | 25.6 | 31.5 | 35.3 | 36.0 | 36.0 |

No numbers were changed. What was tried, then reverted:

- Spawn budget (`budgetBoost`) 2.05 / 2.05 / 2.02 / 2.3 for wings 15-18: 80-run clear 40% / - / 19% / 19%. Above about 1.33 room 8 outranks
  the boss room, so `test/story-meta.test.js` fails. Wing 16 (a lost chapter) has to move with 15.
- A much stronger tide (peak 3, calm 3 s, up to 75% of the floor): time in water 13% / 26% / 23%, clear 33 / 30 / 27 of 40. No real change.

## Same bot, same upgrades, old game (ff85f8e), 40 games each

| Story wing | 11 | 13 | 15 | 17 | 18 |
|---|---|---|---|---|---|
| Old game | 18/40 (45%) | 20/40 (50%) | 36/40 (90%) | 27/40 (68%) | 25/40 (63%) |
| Stage 5 | 24/40 (60%) | 19/40 (48%) | 33/40 (83%) | 31/40 (78%) | 25/40 (63%) |
| Change | +15 pts | -2 pts | -7 pts | +10 pts | 0 |

No new chapter is more than 15 points easier than the old one, so no numbers changed. The gap to the targets comes mostly from the better bot (planner: keep the numbers).
