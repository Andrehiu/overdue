# Editions: enemy twists per wing (proposal, planning 10, 2026-12-06)

**Problem.** Players say the game gets repetitive. We have 7 enemy types and 4 of them only walk at you. Wings 13–16 added none
(the last new ones were eel and boat in 1.16.0). Later wings only re-weight the same mix and add HP. 15 of 16 wings end on the same
tome boss.

**Idea.** An **Edition** is a twist on an enemy we already have, shown by a small badge. Each wing gets one or two signature Editions,
so every wing plays differently with no new enemy art. Story mode only; endless stays as it was (product rule).

## The six Editions
Each one has to pass four checks: you can read it at phone size, there's a counter you can learn, it changes *how you move or aim*
(not just HP), and no build is shut out by it.

| Edition | Does | Tell (enemy hues only) | Counter | Helps / hurts |
|---|---|---|---|---|
| **Annotated** | On death splits into 2 half-size copies with 30% HP; the copies don't split again | Scribble lines in the margins of the sprite | Bounce, pierce, ink, zap | Helps Elemental and Orbit (our weakest builds); hurts single-target Crit a little |
| **Due Date** | On death drops a stamp ring that goes off after 1.2 s: 1 heart to you, damage to enemies inside | The existing red telegraph ring, counting down | Step out; lure enemies into it | Rewards Combo chain kills; punishes Orbit hugging, so its radius stays small (~40) |
| **Overdue** | Speeds up +50% after 6 s alive (one step, with a flash) | Clock badge that fills up; a flash when it trips | Kill it first: target order matters | Helps Rate and Crit; tests Orbit |
| **Hardback** | 2 armour pips: each pip blocks one hit completely; pips grow back after 4 s with no hits | 2 dots above the enemy | Fast hits, zap chains, keep the pressure on | Helps Rate; hurts slow big hits |
| **Bound Together** | Spawns as a pair linked by a tether line; touching the line costs a heart; kill one and the other gets +40% speed | A thin line between the pair | Don't cross; kill both close together | Changes movement the most; no build is shut out |
| **Damp** (Act II) | Leaves a puddle trail (1.5 s) that slows you 30% | Drips and a wet sheen; dark-blue puddles | Kill at range, or route around | Fits the water wings; tests Orbit (it needs contact) |

Parked: **Bookmarked** (hops sideways when hit). It fights auto-aim's sticky lead (a product rule), so hits would feel like misses.

## Which wing gets what
Wing 1 stays clean, since it teaches the basics. Each wing introduces at most one new Edition. Pairs start at wing 7.

| Wing | Edition(s) | Why |
|---|---|---|
| 1 Front Desk | none | Tutorial wing |
| 2 Children's | Annotated | Bunnies splitting reads at once |
| 3 Periodicals | Due Date | Fast notices dropping stamps |
| 4 Reference | Hardback | Patrons already stand and shoot, so armour makes target order matter |
| 5 Stacks | Bound Together | Tethered bunny pairs between narrow shelves |
| 6 Archive | Overdue | Slow golems that turn fast |
| 7 Study Hall | Annotated + Overdue | First pair |
| 8 Vault | Hardback + Due Date | |
| 9 Map Room | Bound Together + Annotated | |
| 10 Restricted | Due Date + Overdue | End of Act I |
| 11 Flooded | Damp | Act II intro |
| 12 Cistern | Damp + Hardback | |
| 13 Tidepools | Damp + Annotated | |
| 14 Drydock | Bound Together + Due Date | |
| 15 Harbour | Damp + Overdue | |
| 16 Reservoir | Hardback + Bound Together | |

**How many carry one:** in normal rooms, 25% of land enemies in a wing's first room, rising to 40% by its last room. Elites always carry
the wing's Edition. Bosses never do. Water enemies (eel, boat) and coins never do.

## Difficulty: different, not harder
- An Edition enemy costs extra room budget (start: +40% of its type cost; the bot sets the final number). Rooms get fewer, trickier
  enemies, so the `threat()` curve and "difficulty only goes up" stay exactly as they are, with no test churn.
- Bot check: every build's clear % on wings 4, 10 and 15 stays within ±8 of v1.20.0 (100 runs on borderline builds, the new rule).
- The bot must learn two things: step out of Due Date rings (as it already dodges Patron rings) and not walk through tethers or puddles.

## Teaching it
- The first time a player meets an Edition, a one-line banner shows: "Annotated: splits when it falls". It uses the existing tip
  mechanism (seen once, stored with the other tips).
- Wing map tile: one small line, "Editions: Annotated · Overdue".
- Codex: add Editions only if it fits the existing `overdue.codex.v1` shape additively. Otherwise skip the codex this release (saved-data rule).

## Releases (one at a time; both touch main.js)
| Release | Scope | Size |
|---|---|---|
| **1.21.0** | Edition system (pure module `src/editions.js` + unit tests) + Annotated, Due Date, Overdue on wings 2, 3, 6, 7, 10 | Medium-large |
| **1.22.0** | Hardback, Bound Together, Damp + the remaining wings 4, 5, 8, 9, 11–16 | Medium |

Why split: the first three need no new terrain or collision (no puddles, no tethers). That makes them a cheap way to learn whether
Editions fix "repetitive" before we build the harder three.

## Risks
- **"Repetitive" may mean builds, not enemies** (30 Nov feedback named one dominant build). Ask players: "What feels the same: the
  enemies, the rooms, your build, or the boss?"
- **Readability on a phone.** Badges at 20% scale inside the lantern light. QA screenshots at iPhone size, plus your phone check.
- **Perf.** Cap stamps and puddles (start: 12 each). The perf budget (late boss ≥ 0.85x speed) must hold.
- **Orbit stays the weakest build.** Due Date and Damp both punish standing close. Watch the Orbit numbers on wings 10 and 15.

## Owner decisions (2026-12-06)
- Budget-neutral: same difficulty, more variety.
- Names kept: Annotated / Due Date / Overdue / Hardback / Bound Together / Damp.

## Art needed (small; all procedural canvas in `src/enemy-art.js`, cached like the existing sprites)
No new characters and no new animation rigs. Per Edition: one badge glyph plus one small effect:
- Annotated: scribble overlay; the split copies reuse the same sprite at 60% size.
- Due Date: reuses the boss telegraph ring, with a stamp glyph in the middle.
- Overdue: clock badge with a pie fill, and a white flash when it trips (reuses the hit flash).
- Hardback: 2 pip dots that pop with a few particles when broken (reuses `burst`).
- Bound Together: a thin line drawn each frame (1 line per pair).
- Damp: drip particles, plus a puddle decal (one cached circle sprite).
- The badge must not clash with the elite gold outline: put it above the head, ~8 px at phone size, enemy hues only.
- **Badge style: A+C (owner, 2026-12-06).** A dark disc with a pink glyph above the head (A), and the badge shows state (C): Overdue's clock
  fills as its 6 s runs, and Hardback's two dots break off as pips are lost. Mock-up: https://claude.ai/artifact/KuDMPXXhooTs9E8Rp9XyfN
