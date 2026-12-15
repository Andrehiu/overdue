# Phone checks (owner's real-device list)

The only list of things a real phone must confirm. Rules: `docs/planner.md` → Phone checks.
The owner gets one pass at a time (≤ 6 items) and replies "all ok" or the numbers that failed.

## Pass 8 (live v1.31.0 cast R1; tester: ship, 0 bugs) ~10 min
| # | Where | Look at | Bad looks like | From |
|---|---|---|---|---|
| 1 | Any story run, 10+ min | Courier motion (Punchy) | Laggy, rubbery, or hard to judge where you are | 1.31.0 |
| 2 | Move one way, aim another | Cap brim + book hand | Can't tell which way you throw without the aim line | 1.31.0 |
| 3 | Get hit in a crowd; dash 10× in a row | 60 ms freeze + cap pop; dash ghosts | Freeze feels like a stutter, cap/stars hide you, or dashes dip the frame rate | 1.31.0 |
| 4 | Wing 1 and wing 6, outside the lantern (and once on iPad) | Normal bunny (dimmest) and notice | Still a smudge on the floor; outline heavy on phone or too thin on iPad | 1.31.0 |
| 5 | Near a patron | Head swells, mouth opens just before the shout | Swell and shout out of step | 1.31.0 |
| 6 | Safari `?perf=1`, a big swarm | "Courier draw" / "Enemy draw" lines | Enemy draw above ~1 ms | 1.31.0 |

## Pass 7 (live v1.30.0; with friends' week) ~10 min
| # | Where | Look at | Bad looks like | From |
|---|---|---|---|---|
| 1 | Story wing 2+, a thief room | Catch it with auto-aim + one dash | Never catchable, or caught instantly | 1.29.0 |
| 2 | A Book drop room | Golden books vs coins | Can't tell them apart | 1.29.0 |
| 3 | Wing 17 (unlock via wing 16) | Ripples warn, flood reads as pale green, slow feels like a nudge | Stepping into flood by surprise, or feeling stuck | 1.30.0 |
| 4 | Wing 18, lights dim | Masts, rail and gaps | Bumping into a mast or rail you couldn't see | 1.30.0 |
| 5 | Wing 18 boss | Smoothness | Stutter | 1.30.0 |
| 6 | Any | Is it fun? Best and worst moment | (your words) | brief |

## Pass 6 (live v1.28.2; ask first) ~10 min
| # | Where | Look at | Bad looks like | From |
|---|---|---|---|---|
| 1 | Safari `andrehiu.github.io/overdue/?perf=1`, lights on, story wing 7 boss, slider 0 | fps, "slowest 5%", Rest, Dropped over ~10 s | (just note the numbers) | 1.28.2 |
| 2 | Same, slider up in steps of 50 | Count where Dropped climbs or slowest 5% > 25 ms | (note the count) | 1.28.2 |
| 3 | Reload with `&dpr=1.5`, repeat 2 | Stutter count, sharpness | Blurry enough to bother you | 1.28.2 |
| 4 | Reload with `&lightres=0.35`, repeat 2 | Stutter count, lamp edges | Lamp light looks blocky | 1.28.2 |
| 5 | Normal app, story wings 1–3 | Feel | Early rooms tougher than before (they shouldn't be) | 1.28.1 |
| 6 | Normal app, story wing 7+ | Feel | A wall rather than a ramp | 1.28.1 |

## Pass 5 (live v1.28.0; ask first) ~5 min
| # | Where | Look at | Bad looks like | From |
|---|---|---|---|---|
| 1 | Normal app, story wing 7 | After taking a perk, how often it is offered again | Same card in nearly every offer (little variety) | 1.27.1 |
| 2 | Safari `andrehiu.github.io/overdue/?fx=new`, Bouncy Bookmark to 3/3 | Spark on bounce, gold streak | Too thin to see, or hides enemies | 1.28.0 |
| 3 | Same, Spine Breaker in a dim room | Dust puff, shards, Demolition nudge | Burst invisible, or the nudge feels like taking a hit | 1.28.0 |
| 4 | Same, Leaky Pen on a crowd + Indelible kills | Drips, stains, violet ring | Purple smear hides enemies, or you dodge your own ring | 1.28.0 |
| 5 | Same, take any Masterwork | Ring + icon over the player | Icon shows as a box, or covers the player | 1.28.0 |
| 6 | Same, late boss with a stacked build | Smoothness, flag on vs off | Visible stutter only with the flag on | 1.28.0 |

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
| 6 | Story wing 7 boss and wing 15 boss, 4+ min each | Smoothness with 15+ enemies and lots of flying pages | Stutter or slow-motion (if so: next fix = lower light-layer resolution) | 1.26.3 (was the top owner complaint) |
Player ring, bob and dash trail checks from 1.24/1.25 are folded into #1–2 (1.26 replaced the sprite).

## Pass 3 (live v1.26.3; ask with pass 2, top 3 only if pass 2 runs long)
| # | Where | Look at | Bad looks like | From |
|---|---|---|---|---|
| 1 | Same boss fights as pass 2 #6 | Rows of flying pages | Some pages glow, others don't; spirals look darker | 1.26.3 |
| 2 | iPhone, a build with 10–15 max hearts | Hearts top-left | Pages or shelves vanish under the heart rows | 1.26.2 |
| 3 | iPad, clear a wing (not in tester mode) | Buttons on the cleared screen | First button cut off on the left, or buttons on 2 lines look broken | 1.26.3 |

## Done
(none recorded before 2026-12-07)
| Pass 4 (v1.27.0 deeper perks: heal-or-heart, cards, old save, Head Start, build feel, wing 7) | 2026-12-09 | owner: all ok |
