# Books mix, session A: bursts capped at 8, books 3 and 4 filled with their own monsters

Quiet, `scripts/books-balance.mjs`, seed 100. Books 3 and 4 use max Renovations, books 1 and 2 campaign saves from the base build.
Noise about ±9 points at 120 games, ±15 at 40.

## Clear rate (%)
| Wings | Target | After | Games |
|---|---|---|---|
| Night Shift 1,2,4,7,10 | 90/80/70/60/45 | 92/80/78/62/40 | 40 |
| Sunken 11,13,15,17,18 | 55/47/40/35/28 | 57/47/42/38/32 | 40 |
| Horror 19-23 | 42/38/33/28/24 | **82/76**/30/**65/42** | 80 |
| Western 24-28 | 42/37/32/27/23 | 45/38/32/22/25 | 40 |

Horror 19, 20, 22, 23 are **not** within 8 points.

## Hearts lost, % (elite bursts / elite pages / own monsters and floor rule), 40-game before on 12b697f
Shares are of the eight largest sources the script prints.

| Wing | Before | After |
|---|---|---|
| 19 | 59/25/0 | 20/42/2 |
| 20 | 56/23/0 | 23/36/2 |
| 21 | 54/26/0 | 19/59/1 |
| 22 | 53/23/0 | 19/52/2 |
| 23 | 47/25/0 | 22/38/3 |
| 24 | 60/27/3 | 37/38/8 |
| 25 | 61/24/2 | 37/40/14 |
| 26 | 54/27/5 | 38/39/13 |
| 27 | 57/22/2 | 44/32/8 |
| 28 | 57/22/3 | 42/34/6 |

Neither wanted share is met (elite under 40%, own at least 25%).

## What limits it
- Elite share: `eliteChance` past wing 18 is pinned by story-meta. Tried scaling it inside `composeRoom`: at 0.35 and 1.7x budget wins went to
  70-97%. At 0.1 and 2.6x budget elite damage in wing 24 was 45%, but wins were 78%. Not kept.
- Horror's own arrivals are the Whisperer, which shouts and barely hurts. The bot dodges The Quiet One.
- Horror budget does not move the clear rate evenly: the same ladder gives 82% in wing 19 and 30% in wing 21 (deaths cluster in wing 21 room 3).
  Chapters must rise in budget, so one cannot be lowered past another.

## Open
- story-meta fails on wing 33 until books 5 to 7 give it at least about 1.85 spawnMult.
- Rooms in books 3 and 4 hold more enemies (spawnMult 2.55-3.2 and 1.55-1.82; were 1.36-1.75 and 1.18-1.36). Room length not measured.
- Not measured: 120-game rounds, finale fight lengths, lost chapters 12, 14, 16 (spawnMult raised too).
