# Phone checks (owner's real-device list)

The only list of things a real phone must confirm. Rules: `docs/planner.md` → Phone checks.
The owner gets one pass at a time (≤ 6 items) and replies "all ok" or the numbers that failed.

## Pass 1 (asked 2026-12-07; covers live v1.25.0) ~5 min
| # | Where | Look at | Bad looks like | From |
|---|---|---|---|---|
| 1 | Story, any Act I wing, a room with few lamps | Enemies at the dark edges | You get hit by something you couldn't see | 1.24 |
| 2 | Same room | The wall lamps (sconces) | The room feels busy, or lamps pull your eye off enemies | 1.25 |
| 3 | A pickup near the bottom wall | Pickup vs the bottom-wall lamp | You mistake one for the other | 1.25 |
| 4 | Act II, wing 11+ (water) | Water vs floor and rugs | You walk into water by surprise, or its motion is distracting | 1.24 |
| 5 | Wing 15 boss | Smoothness during the fight | Stutter or slow motion | 1.24 (0.89x in QA, thin) |
| 6 | Three runs: Orbit, Elemental (ink), Combo | Does each build feel worth picking? | One feels useless, or Combo wins on autopilot | 1.23 |

## Pass 2 (after 1.26.0 ships; ask once pass 1 is answered)
| # | Where | Look at | Bad looks like | From |
|---|---|---|---|---|
| 1 | Any story run | The player (Book Courier) | A teal blob; you can't tell which way it faces without the aim line | 1.26 |
| 2 | Same run, take a hit with 2–3 kits packed | Hit flash, blink, dash rings on the new sprite | You can't tell you were hit or are invulnerable | 1.26 (not checked in QA) |
| 3 | Notch iPhone, landscape, notch on the left | First heart and the coin | Cut by the notch or rounded corner | 1.26 |
| 4 | A dim room at arm's length | Floor props (book piles, carts, chairs) | You only notice them when told, or they look like pickups | 1.26 |
| 5 | Wings 11–16 in order | Floor and lamp colours | Wings 13–15 feel the same | 1.26 (floors known faint, B4) |
| 6 | Wing 10 and the wing 15 boss, 2 min | Smoothness | Stutter on dash or lantern | 1.26 |
Player ring, bob and dash trail checks from 1.24/1.25 are folded into #1–2 (1.26 replaced the sprite).

## Done
(none recorded before 2026-12-07)
