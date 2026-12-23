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
