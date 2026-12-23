# Final balance pass, part 1: books 1 to 4

`node scripts/books-balance.mjs --wings=1,2,4,7,10,11,13,15,17,18 --campaigns=12 --runs=120 --jobs=1 --measure=<wing> --saves=<file>` (books 1, 2: campaign saves),
`--renos=max` for books 3 and 4. One chapter per process, 4 at a time (54 min for all 20). Repeatable (scripts/sandbox.mjs). Noise about ±9 points.

## Before any change (books-200 07296bf)
| Book (wings) | Chapter | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| The Night Shift (1,2,4,7,10) | target | 90 | 80 | 70 | 60 | 45 |
| | bot | 96 | 99 | 87 | 73 | 23 |
| The Sunken Stacks (11,13,15,17,18) | target | 55 | 47 | 40 | 35 | 28 |
| | bot | 69 | 52 | 83 | 78 | 75 |
| The Horror (19-23) | target | 42 | 38 | 33 | 28 | 24 |
| | bot | 57 | 43 | 16 | 31 | 23 |
| The Western (24-28) | target | 42 | 37 | 32 | 27 | 23 |
| | bot | 38 | 29 | 22 | 36 | 23 |
