You are a coder session for OVERDUE!. Read `CLAUDE.md`, then `CODEMAP.md`. This is the integration lane: no other session edits `src/render.js`, `src/main.js`, `src/screens.js` or `src/story.js` while you work.

# Same-look speed work (books release, between stages 2 and 3)

**Goal:** fewer milliseconds per frame at peak, with the same picture. The live game slows slightly at peak on the owner's iPhone Duo (unfolded: 1772x1252 canvas).
**Branch:** `claude/books-speed`, from the latest `claude/books-200`. Budget: 180 minutes, 2 fix rounds. Never push to `main` or `claude/books-200`. No PR, no version bump.

## Hard rules
- No graphics lost: no quality tiers, no lower resolution, no fewer particles, lights, glows or books, no lower redraw rate.
- Stay on canvas 2D. A new drawing engine is not part of this task.
- Game rules, hitboxes, timing and saves don't change. `npm run trace` stays identical.
- No new network calls, storage keys or dependencies.

## Measured on v1.31.0 (wing 15 boss, 30 enemies, 109 enemy pages, no GPU, CPU slowed 4x)
Rules 1.2 ms, drawing 13.1 ms. Without `drawImage` drawing is 2.5 ms. Per frame: 434 `drawImage` from 116 canvases, 107 source switches, 97 `setTransform`, 2.8x overdraw. Shares: enemy pages 32%, enemies 32%, `renderLights` 27% (glows 22%), `pupilAt` 12%.
Measure again first: stage 2 moved code. Then work from the biggest share down.

## Ideas, in order (keep only what measures faster)
1. Pages: skip drawing an additive glow through a scaled 64 px canvas each time; pre-size glow sprites to their drawn size and pixel ratio. Glows must stay after the lights and additive, or the picture changes.
2. Pack small, often-used sprites (pages, pupils, glows, books, particles) into shared sheets so consecutive draws use one source. Leave a transparent gap so edges don't bleed.
3. Group draws that share a sheet and a blend mode only where the order can't be seen. Never change what overlaps what.
4. Remove repeated `save`/`restore`, transforms and state writes that change nothing.
5. Skip sprites, lights and glows that lie fully off screen.
6. `drawImage` at whole-sprite sizes where the size is fixed, instead of rescaling every frame.

## Prove it
- **Same look:** same seed, same frozen frame, before and after, at pixel ratio 2, on 12 scenes: wings 1, 7, 11, 15, 17, 18, a wave-15 boss, a full-build late room, title, perks, pause, game over. Freeze time and seed `Math.random`. Report the largest and mean pixel difference per scene and look at every pair. Anything visible to the eye is a fail; rounding on sprite edges is fine, and say how much.
- **Faster:** old and new alternating on the same machine, median of at least 5 samples: wing 15 boss, wing 17 flood, wave-15 boss with a stacked build. Report game update and drawing apart. No GPU here, so say that phone numbers will differ.
- Keep each change in its own commit with its before and after. Revert any change that gains under 2%.
- Add a unit test for the sheet packer if you write one. Keep the comparison script in `scripts/`.
- `npm test`, `npm run codemap`, then full `npm run qa`; open the title, perks and game-over shots. Never skip or loosen a check.

## Also do (small, test speed)
`npm test` takes about 51 s: split the "never sealed" test and the Quiet One simulation across files so they run side by side, with the same coverage.

## Report
Send one message to `@parent`: branch, SHA, the before/after table, the per-scene differences, what you tried and dropped, and what still costs the most.
