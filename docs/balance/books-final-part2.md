# Final balance pass, part 2: books 5 to 7 and the seven finales

Part 1's `scripts/books-balance.mjs --renos=max --measure=<wing> --runs=120 --jobs=1` (one chapter per process, 4 at a time),
door policy `mixed` for all three books. Noise about ±9 points per 120 games.

## Before any change (books-200 de599f9), seed 100, quiet
| Book (wings) | Chapter | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| Conservatory (29-33) | target | 41 | 36 | 31 | 26 | 22 |
| | bot | 53 | 51 | 32 | 38 | 33 |
| Clockwork (34-38) | target | 40 | 35 | 30 | 25 | 21 |
| | bot | 47 | 30 | 31 | 26 | 22 |
| The Unwritten (39-43) | target | 39 | 34 | 29 | 24 | 20 |
| | bot | 43 | 37 | 44 | 28 | 18 |

These differ from the earlier books' own notes (other script and policy), so only this table is compared against.

## After the merge of part 1 (elite bursts capped at 17 pages, were 31 to 45 here) and after tuning
120 games, seed 100, max Renovations, quiet. The table above predates the cap.

| Book | Chapter | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| Conservatory | target | 41 | 36 | 31 | 26 | 22 |
| | before | 52 | 42 | 37 | 37 | 32 |
| | after | 44 | 42 | 37 | 33 | 26 |
| Clockwork | target | 40 | 35 | 30 | 25 | 21 |
| | before | 60 | 43 | 42 | 33 | 31 |
| | after | 43 | 30 | 25 | 27 | 17 (240) |
| The Unwritten | target | 39 | 34 | 29 | 24 | 20 |
| | before | 52 | 38 | 33 | 33 | 25 |
| | after | 46 (240) | 38 | 33 | 25 | 19 (100) |

All within 8 points. Not remeasured after the vine change: wings 30 and 31. Clockwork 3 and 4 (25 / 27) are level inside the noise.

## The seven finales (quiet; wings 10 and 18 with campaign saves, the rest max Renovations)
| Wing | 10 | 18 | 23 | 28 | 33 | 38 | 43 |
|---|---|---|---|---|---|---|---|
| Clear % | 47 | 23 | 27 | 22 | 26 | 17 | 19 |
| Target % | 45 | 28 | 24 | 23 | 22 | 21 | 20 |
| Median boss fight, won runs (s) | 41 | - | 98 | 99 | 97 | 65 | 84 |

No finale is more than 7 points easier than the one before it. 43 at its final `spawnMult` 1.48 is one seed, 100 games (the second run timed out).
The Fastest Pen's health went from 3.1x to 2.85x (median fight 104 s, now 99 s; aim 60 to 100). Wing 10's 41 s is books 1's own and was left alone.

## Never SHHH!, chapter 1 of each book, 40 games
| Wing | 1 | 11 | 19 | 24 | 29 | 34 | 39 |
|---|---|---|---|---|---|---|---|
| Clear % | 98 | 18 | 25 | 20 | 18 | 23 | 18 |

None is under 3%, so no change is proposed. Measured with SHHH! blocked in a local copy of the script.

## What moved the numbers
- More dust bunnies brought wings 30, 32 and 41 down by 13 to 14 points (before the burst cap).
- Room budget (`spawnMult`) plus more patrons moved wings 34 to 37 and 33.
- Undone: more bunnies in wing 39 (52% to 60%, easier); golems alone in wing 33 (no effect).
