# Graphics polish (option A, zoom unchanged): plan after art review (2026-12-06)

Mock: https://claude.ai/artifact/AU89wzJGZ2XUT2rm7Y43Nd. Reviewed by an art-director subagent (Opus); its notes are below.

## The real problems (art review)
1. Low value contrast: floor, enemies and props share one dark mid-grey band; pink bunnies sink into the planks.
2. Weak player identity: teal player on a navy/teal rug almost vanishes; lost inside swarms.
3. Water reads as darker floor, not a hazard.
The mock fixed 3, half-fixed 2, barely touched 1.

## Rule: value hierarchy
Floor darkest → props just above → enemies mid-bright and saturated → player and thrown books brightest.
Squint test on a phone screenshot: find yourself and the threats in 1 second, or it fails.

## Release 1: readability
- Enemy sprites: 1.5 px dark outline (#1a0d10), body fill ~15% lighter (bunny ≈ #e9a3b4), ground shadow (ellipse 60% of body width, black 35%). Baked into cached sprites.
- Player: pale ring underneath (~18 px, #f3e6c8 at 50%) + light outline.
- Hit: 2-frame white flash, ring 6 → 22 px over 120 ms, 3–4 page scraps; particle pool capped at ~40. Hit numbers 12–14 px with outline, or drop them.
- Water: stone lip (#8d939a, 3–4 px, 1 px darker inner edge), foam line, ripple texture drifting 1–2 px/s, reflections pulsing. Water layer drawn once; only offset/alpha change per frame.
- Floor planks ~30% flatter so shadows and props show.
## Release 2: atmosphere (mock, 3 options: https://claude.ai/artifact/BDLt8JXQ7swF5tZ33EEWnZ)
- Brass sconce lamps with a small warm halo (flat yellow discs read as pickups or bullets); pools a little warmer at the centre.
- Dust motes ≤ 5 per pool, 1–2 px, 25% alpha, slow.
- Baked shelf and rug shadows; rug pattern within ±10% of its base value.
- Rim light; elites get a thin gold rim, not a big halo (several halos turn to mush).
- Motion: 2-frame bob/squash on enemy movement, player lean, dash trail.
## Release 3: dressing (1.26.0 handoff: docs/handoffs/1.26.0-dressing.md; adds Act II wing variety, cuts the font change)
- Floor props: desaturated, darker than anything interactive, off the main walkways.
- Book Courier player sprite. HUD: heart icons up to 5 HP, "♥ × N" above; coin readable at ≥ 14 px; slab-serif font, icons on DASH/SHHH.
- Lamp reflections on water.

## Cut from the mock
Dashed lines inside water pools (look like UI); the high-contrast starry rug.

## To check in code first
Enemy bullets vs pickups vs props need distinct shapes, not only colours. Wind-up telegraphs: the boss has them, elites' shots need checking.
