# Books mix, session B: books 5 to 7 (wings 29 to 43)

Stopped after the two rounds the planner allowed. `scripts/books-balance.mjs --renos=max --runs=40 --seed=100 --all=1`, quiet, door policy `mixed`.
40 games: about ±15 points per chapter. No 120-game round was run.

## Own monsters (share of arrivals, rooms 1 to 8)
Before 0 to 12%. Now at least 20 / 35 / 35 / 35 / 30% per chapter (`test/mix-b.test.js`).
Conservatory 1 and Unwritten 1 had none by design; they now have Puffs and Blots.

## Clear %
| Book | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Conservatory target | 51 | 46 | 42 | 38 | 33 |
| now | 98 | 95 | 65 | 80 | 60 |
| Clockwork target | 49 | 44 | 40 | 36 | 31 |
| now | 90 | 85 | 55 | 58 | 40 |
| Unwritten target | 47 | 42 | 38 | 34 | 28 |
| now | 72 | 98 | 75 | 72 | 78 |

Within 10 points: wing 38 only. Every chapter is too easy.

## Hearts lost per source (all five chapters of a book, %)
| Book | | elite pages + bursts | own monsters | other old monsters | bosses |
|---|---|---|---|---|---|
| Conservatory | books-200 | 82 | 0 | 17 | 2 |
| | now | 56 | 1 | 37 | 6 |
| Clockwork | books-200 | 79 | 5 | 15 | 2 |
| | now | 47 | 32 | 15 | 6 |
| Unwritten | books-200 | 80 | 3 | 16 | 2 |
| | now | 34 | 41 | 19 | 6 |

Elite under 40%: The Unwritten only. Own at least 25%: Clockwork and The Unwritten. The vines deal no damage and Puffs none, and the bot is
rarely hit by Hogs, Mantiscripts or Snapdragons, so The Conservatory cannot reach it without a change to how its monsters hurt.
Patrons' shockwave ('ring') is the largest old-monster source.

## Changed
- Mix per chapter; `eliteShare` (thins random elites in ordinary rooms; `difficulty()` does not see it); `eliteRate` 0.7 (elites fire 30% less often).
- `spawnMult` at most 1.3x books-200. Own monsters: 30% more health (rounded), about 25% shorter rests (warnings unchanged), `early` 0.7
  (they arrive sooner). Tick's one-at-a-time limit kept; no new cap on the others.
- Conservatory vines: a third of strands start in the open middle of the floor, one new strand every 1.4 s (was 1.6).
- The Perennial comes up somewhere else at each of its two phase changes.
- `MAX_BURST` 8. `test/fixtures/fixed.json` re-recorded (only `deathBurst` differs; endless identical).
- Two tests adjusted: Conservatory 1 now has Puffs; a middle strand may be refused and warn twice before it closes.

## Speed (`scripts/speed/books.mjs`, 3 samples of 30 frames, against live wing 18; limit 1.10, Clockwork 1.33)
| Book | boss | busy |
|---|---|---|
| Conservatory | 0.89 | 0.80 |
| Unwritten | 0.92 | 0.90 |
| Clockwork | 1.21 | 1.38 |

Clockwork's busy room is over its limit; repeated samples ranged 1.24 to 1.50. The script holds 20 monsters, so fuller rooms are not measured.

## Not measured
120-game rounds, finale fight lengths (boss health rises with `spawnMult`), warned kinds on screen at once, the vines and The Perennial by eye.

## Final round (replaces the earlier numbers above)

120 runs per chapter, all Renovations, bot with book play, seed 100 (five passes of 24). Win % noise is about ±9 points.
"Own" is the book's monsters and vines. Where a chapter is over target it is marked.

| Chapter | Target | Win | Elite hearts | Own hearts |
|---|---|---|---|---|
| Conservatory 1 | 51 | 63 (over) | 47 | 6 |
| Conservatory 2 | 46 | 86 (over) | 51 | 13 |
| Conservatory 3 | 42 | 58 (over) | 58 | 24 |
| Conservatory 4 | 38 | 56 (over) | 53 | 27 |
| Conservatory 5 | 33 | 38 | 49 | 24 |
| Clockwork 1 | 49 | 65 (over) | 52 | 0 |
| Clockwork 2 | 44 | 41 | 49 | 32 |
| Clockwork 3 | 40 | 48 | 57 | 31 |
| Clockwork 4 | 36 | 32 | 46 | 45 |
| Clockwork 5 | 31 | 26 | 44 | 40 |
| Unwritten 1 | 47 | 46 | 40 | 37 |
| Unwritten 2 | 42 | 60 (over) | 31 | 52 |
| Unwritten 3 | 38 | 44 | 48 | 40 |
| Unwritten 4 | 34 | 43 | 44 | 42 |
| Unwritten 5 | 28 | 40 (over) | 43 | 35 |

Open: Conservatory 2 is easier than Conservatory 1, and Unwritten 2 easier than Unwritten 1.
Health dial (`hpBoost`, at most 1.35): median time of cleared runs with it against without it, 8 runs each, is -5% to +12%.
Time against books-200 was not compared fairly (its runs mostly die early).
Not done: `npm run qa`, a look at the new warnings on screen, finale fight lengths, the same-crowd speed pair for Clockwork.

## Last round (new room layouts on; replaces the table above)

Snapdragons now join Conservatory 2 from room 3; a popped tick swells 0.6 s, then throws five slow pages.
120 runs per chapter except 31 and 42 (24 runs). Chapters 31, 33, 39, 41, 42 were not re-run after the last dial changes elsewhere.

| Chapter (target / win) | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Conservatory | 51 / 68 | 46 / 44 | 42 / 42 | 38 / 45 | 33 / 38 |
| Clockwork | 49 / 57 | 44 / 46 | 40 / 34 | 36 / 26 | 31 / 28 |
| Unwritten | 47 / 46 | 42 / 42 | 38 / 44 | 34 / 42 | 28 / 23 |

Only Conservatory 1 is more than 10 points off (68 against 51): elites are already 57% of its hearts and its health dial is at 1.35.
Warnings looked at at 844x390: snapdragon, hog, mantis and vine snare give 1.3 s or more before a heart; the two rings swell 0.6 s before their pages fly.
