# Books mix, session A: books 3 and 4 (books 1 and 2 frozen)

`scripts/books-balance.mjs`, max Renovations, quiet, seed 100. Noise about ±9 points at 120 games, ±13 at 60.
Dials: one `eliteShare` per chapter; spawnMult at most 1.3x claude/books-200. The Whisperer now throws pages with a leading aim,
twice per shout (warning unchanged: its whole fill, last step 1.4 s).

| Wing | Target | Clear % | Games | Elites, % of hearts | Own monsters, % |
|---|---|---|---|---|---|
| 19 | 55 | 62 | 120 | 53 | 21 |
| 20 | 50 | 58 | 120 | 50 | 20 |
| 21 | 46 | 45 | 60 | 49 | 21 |
| 22 | 42 | 45 | 120 | 57 | 21 |
| 23 | 37 | 33 | 120 | 54 | 18 |
| 24 | 53 | 63 | 60 | 62 | 32 |
| 25 | 48 | 58 | 120 | 66 | 27 |
| 26 | 44 | 43 | 60 | 68 | 26 |
| 27 | 40 | 47 | 120 | 69 | 20 |
| 28 | 35 | 33 | 60 | 71 | 19 |

All chapters are within 10 points. Elites stay above 50% of hearts in 8 of 10: an elite room is all elites, and more
`eliteShare` mostly lowers the clear rate, not the elite share.

## Open
- story-meta fails on wing 33 (2 tests) until books 5 to 7 are raised.
- Lost chapters 12, 14, 16 keep spawnMult 1.2, 1.4, 1.8: without it 4 ladder tests fail.
- Not measured: speed check, room length, finale fight lengths.

## Wings 17 and 18: at most 40 monsters alive (`roomCrowd`)
Packed rooms jammed into a standstill around the player. The rest of the wave waits, none are dropped.
Stuck check, all 9 rooms of each wing, seeds 1-10: 0 stuck. Clear rate at 48 games: wing 17 33% (target 35), wing 18 27% (target 28).
