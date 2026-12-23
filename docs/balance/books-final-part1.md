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

## Why Night Shift chapter 5 reads 23% here and 40% in stage 4B (same game)
| Wing 10, books-200, 120 games, 19.7 to 19.8 Renovation levels | Clear |
|---|---|
| This script, seed 100 (the baseline above) | 23% |
| This script, seed 1000 | 36% |
| This script, seed 2000 | 31% |
| Stage 4B's scripts (925bcbb) on today's game | 41% |

The game did not change (the old scripts still say 41%), and the upgrades are the same. About 7 points is an unlucky seed. The other 11 or so come from the
old harness (one page reused for many games, real clock, not repeatable). Use this script's **30%** (360 games). One run of 120 is about ±9 points, so a chapter near
a decision needs a second seed.

## After tuning (120 games, campaign saves from the base game, max Renovations for books 3 and 4)
| Book | | Chapter 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| The Night Shift | before | 96 | 99 | 87 | 73 | 23 |
| | after | 96 | 86 | 72 | 68 | 45 |
| | target | 90 | 80 | 70 | 60 | 45 |
| The Sunken Stacks | before | 69 | 52 | 83 | 78 | 75 |
| | after | 59 | 52 | 44 | 34 | 26 |
| | target | 55 | 47 | 40 | 35 | 28 |
| The Horror | before | 57 | 43 | 16 | 31 | 23 |
| | after | 41 | 43 | 27 | 31 | 23 |
| | target | 42 | 38 | 33 | 28 | 24 |
| The Western | before | 38 | 29 | 22 | 36 | 23 |
| | after | 38 | 33 | 35 | 26 | 23 |
| | target | 42 | 37 | 32 | 27 | 23 |

All 20 are within 8 points. Chapter 5 of the Night Shift re-checked with campaign saves rebuilt on the tuned game: 45% (unchanged).
Not strictly falling, inside the noise: Horror 1/2 (41/43) and 3/4 (27/31), Western 2/3 (33/35). Night Shift 2 to 5 and the Sunken Stacks fall in order.
These runs predate the merge of books 5 and 6, which touches no file of books 1 to 4.

## Changed
| Wings | Change |
|---|---|
| Night Shift 2, 4, 7 | chapter spawnMult 1.25 / 1.15 / 1.05; elite death burst 14 / 16 / 14 pages in every room; wing 2 patrons ×5, wing 4 bunnies ×2.4 |
| Night Shift 10 | elite death burst 5 pages in every room (room 3 keeps its smaller budget and fewer patrons) |
| Sunken 11, 15 | elite death burst 18 / 28 pages in every room; wing 15 bunnies ×3 |
| Sunken 17, 18 | chapter spawnMult 1.3 / 1.45; bunnies ×3 |
| Horror 19, 21 | bunnies ×1.5 / ×0.7 |
| Western 25, 26, 27, 28 | bunnies ×0.8 (25) and ×1.1 (27); wing 26 patrons ×0.3, tumblepages ×2, bookworms ×1.5, unlockShift 1; wing 28 crowd 16 |

## Tried and undone, or with no effect
- Spawn budget on Sunken 11, 13, 15: lost chapters 12, 14, 16 sit between them and `test/act2.test.js` requires 11 < 12 < ... < 16, so their budget cannot rise. Undone.
- Spawn budget alone on Night Shift 2, 4, 7: almost no effect (99→98, 87→82, 73→75).
- Sunken 11 bunnies ×1.8: no effect (69→68). Undone.
- Western 26: fewer bunnies (22→18), more tumblepages (20), bookworms ×2.5 (50→51, too easy). Settled on ×1.5 (35).
- The Fastest Pen crowd limit 16: no measurable effect (23→23); kept as the handoff asked.
- The Quiet One: not changed. It hits 0.00 to 0.01 times a minute for this bot, which dodges it; whether it scares is for testers. Horror 1 was fixed with the enemy mix.

## Replay against books-200 c3d68ea
Recorded numbers differ for wings 2, 4, 7, 10, 11, 15, 17, 18 only (plus 19, 21, 25 to 28, which the fixed recording does not cover); endless and lost chapters are identical.

## Round 2: every elite burst can be dodged
A page hits within 14 px (page 5 + reader 11 - 2). An N-page ring has a gap at 80 px only if 2 x 80 x sin(180/N) >= 28, so **N <= 17**
(`MAX_BURST` in src/story.js, checked over every wing and room by `test/burst.test.js`). This also lowers the 19-page bursts in books 5 and 6 to 17.

| Book | Chapter 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| The Night Shift | 96 | 89 | 72 | 68 | 45 |
| The Sunken Stacks | 56 | 52 | 53 | 37 | 23 |
| The Horror | 47 | 46 | 37 | 28 | 27 |
| The Western | 41 | 43 | 33 | 30 | 21 |

- Wing 2: bursts 8 pages (was 14).
- Wing 15: bursts 17 pages (was 28), bunnies x8, no golems or bookworms. 63 of 120 runs (53%); target 40, so it is level with chapter 2, not below it.
  Elite-burst pages are still its largest source of damage (662 hearts in 120 runs). Fewer bunnies or more big monsters made it easier (65 to 88%), because big monsters do not burst.
- Elites are marked by a gold outline and crown only; nothing warns of the burst itself. Nothing built.
