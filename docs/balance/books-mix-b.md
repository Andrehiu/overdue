# Books mix, session B: books 5 to 7 (wings 29 to 43)

`scripts/books-balance.mjs --renos=max --runs=40 --seed=100 --all=1`, quiet, door policy `mixed`. 40 games: about ±15 points per chapter. No 120-game round was run.

## Own monsters (share of arrivals, rooms 1 to 8)
Before 0 to 12%. After: at least 20 / 35 / 35 / 35 / 30% per chapter (`test/mix-b.test.js`).
Conservatory 1 and Unwritten 1 had none by design; they now have Puffs and Blots.

## Clear %
| Book | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Conservatory target | 41 | 36 | 31 | 26 | 22 |
| before | 42 | 50 | 40 | 32 | 30 |
| after | 80 | 58 | 32 | 30 | 10 |
| Clockwork target | 40 | 35 | 30 | 25 | 21 |
| before | 40 | 35 | 28 | 18 | 25 |
| after | 45 | 50 | 40 | 25 | 20 |
| Unwritten target | 39 | 34 | 29 | 24 | 20 |
| before | 52 | 40 | 40 | 25 | 30 |
| after | 52 | 72 | 50 | 45 | 58 |

Within 8 points: wings 31, 32, 34, 37, 38. The others need another pass.

## Hearts lost per source (all five chapters of a book, %)
| Book | | elite pages + bursts | own monsters | other old monsters | bosses |
|---|---|---|---|---|---|
| Conservatory | before | 82 | 0 | 17 | 2 |
| | after | 73 | 1 | 24 | 3 |
| Clockwork | before | 79 | 5 | 15 | 2 |
| | after | 59 | 24 | 14 | 4 |
| Unwritten | before | 80 | 3 | 16 | 2 |
| | after | 52 | 26 | 17 | 5 |

The goal (elite under 40%, own at least 25%) is met only for the own share of The Unwritten. The vines deal no damage, and the bot is rarely hit by Puffs, Hogs, Mantiscripts or Snapdragons.

## What moves what
- `eliteShare` (new, per wing: thins random elites in ordinary rooms; `difficulty()` and `threat()` do not see it) is the strongest dial: at 0.25, elite hearts fell to 0 to 60% but chapters were 70 to 95% clear.
- Room budget (`spawnMult` +60 to 90%) won back only part of that. It also raises boss health, so finale fights are longer (not timed).
- Patrons' shockwave ('ring') is the largest old-monster source.

## Speed (`scripts/speed/books.mjs`, 3 samples of 30 frames, against live wing 18; limit 1.10, Clockwork 1.33)
| Book | boss | busy |
|---|---|---|
| Conservatory | 0.93 | 0.56 |
| Unwritten | 1.06 | 0.90 |
| Clockwork | 1.44 (books-200: 1.20) | 1.50 (books-200: 1.24) |

Clockwork is over its limit. The cause was not investigated. The script holds 20 monsters, so the effect of the larger room budget on real screens is not measured.
