# v1.46.0: The Clockwork Archive (wings 34-38), bot measurements

Bot: `scripts/balance-bot.mjs` with `playClockwork` (scripts/bot-books.mjs), policy `rare`, max Renovations, 844x390,
repeatable runs (scripts/sandbox.mjs), seeds 100 upward. `loud` never SHHHs. 120 games is about ±8 points, 40 about ±13.

## Follow-up: the floor turns (claude/books-clockwork-2, no version bump)
Designed gear layouts turn about 36-43% of the open floor in chapters 2 to 4 (phone and iPad; chapter 1 about 9-15%, The Grandfather's room 25-30%).
Shelves a gear displaced are put back between the gears: without that cover, chapters 2 to 4 cleared 0 to 10%, nearly all hits being elite pages.

| Chapter | spawnMult | Target | Clear (quiet) | Hits/min |
|---|---|---|---|---|
| 1 Clocking On | 0.88 | 40% | 43% (120) | 4.1 |
| 2 The Card Room | 0.881 | 35% | 24% (120), loud 5% (40) | 4.2 |
| 3 The Typing Pool | 0.882 | 30% | 24% (120) | 4.7 |
| 4 The Belfry | 0.883 | 25% | 22% (120) | 4.6 |
| 5 The Grandfather | 0.89 | 21% | 19% (80) | not recorded |

- Chapter 2 is about 11 points under target: the one number still to tune.
- Riding against fighting the push, chapter 3, 40 games each: ride 28% and 4.79 hits/min, stand-your-ground 35% and 4.70, normal 30% and 4.75.
  All within the noise (about 13 points): the bot still shows no gain or cost from the push. It does not steer a crowd with the floor.
- Finale factor (test/story-meta.test.js) is now 1.56: wing 38 at 0.89 against wing 33 at 1.38.
- Monster mixes moved clear rates less than the noise; spawnMult moved them more. Chapters must rise in budget, so their multipliers are nearly equal.

The sections below are the v1.46.0 measurements, before the floor turned.

| Chapter | spawnMult | Target | Clear (quiet, 120) | Clear (loud, 40) | Hits/min quiet / loud |
|---|---|---|---|---|---|
| 1 Clocking On | 0.93 | 40% | 53% | 18% | 3.8 / 5.6 |
| 2 The Card Room | 0.935 | 35% | 38% | 0% | 3.6 / 5.4 |
| 3 The Typing Pool | 0.938 | 30% | 29% | 13% | 4.4 / 5.7 |
| 4 The Belfry | 0.943 | 25% | 23% | 3% | 4.3 / 5.3 |
| 5 The Grandfather | 0.975 | 21% | 23% | 8% | 4.2 / 5.0 |

The Grandfather's fight in won runs: median 70 s, 27 wins (aim 60 to 100).

Chapter 1 stays 13 points above target. Its monster mix moved it only between 43% and 59%, so it was left as the teaching chapter.
Most hits in every chapter are elite pages (the late-tier rule, shared by all books), not the Archive's own monsters.

## Do the gears matter?
- Gears on against off (80 games, chapters 3 and 4, an earlier tuning): 4.56 against 4.63 and 4.48 against 4.36 hits a minute.
  The push costs a player who walks against it nothing measurable.
- Riding (keeping the push when it helps) against fighting it, chapters 3 / 4 / 5, 40 games riding: 25 / 23 / 23% against
  29 / 23 / 23%. **The bot shows no gain from riding.** It does not steer a crowd with the floor, so this needs a person.
- SHHH! matters a lot (quiet against loud above), but that is its stun as well as the gears turning back.

## The finale check's mechanic factor (test/story-meta.test.js): 1.45
Wing 38 at spawnMult 0.975 clears 23% (120 games); wing 33 at spawnMult 1.38 clears 22% (1.44.0-conservatory.md, `mixed` policy).
So the same difficulty takes 1.38 / 0.975 = 1.42 times less budget here.

## Speed
30-enemy room, 4x-throttled, 5 samples, update + draw (headless, no GPU): plain wing 18 room 14.9 ms, wing 35 15.5 ms (+0.6),
wing 36 12.2 ms (-2.7). A 3-sample run read wing 35 at +2.1 ms, so one run is about ±2 ms.
The Grandfather's room read 19.4 ms against 15.9 for the plain room in that run (37 enemies, 42 pages).
Art memory freed on leaving (`cacheDrop`) was not measured.
