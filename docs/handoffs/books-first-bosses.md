You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, rules for The Night Editor (book 1), Old Inkmaw (book 2) and the noise-driven tide (book 2)

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Patterns to copy: `src/clockwork-enemies.js` (`step()` returns events, one block of numbers, connected to the game by someone else), `src/tide.js`, `src/noise.js` (tiers). Today's boss for comparison: `src/bosses.js`, `src/waves.js`. The art is done: the contracts at the top of `src/art/night-editor.js` and `src/art/sunken.js` name every state, reach and timing. Match those names.
Branch `claude/first-boss-rules` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/night-editor.js`, new `src/inkmaw.js`, new `src/noise-tide.js`, a test for each, CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once and another one connects your work.

Story mode has a noise meter 0 to 1 (Murmur from 0.30, Rowdy 0.60, Riot 0.88); SHHH! banks it for fines and resets it.

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | The Night Editor | The boss of chapter 5 of The Night Shift: an owl asleep at a desk. **Noise wakes each of the three phases:** loud players wake it early. While it sleeps it can be hurt, at half damage, and the room's ordinary monsters keep coming; it wakes by itself after a set time, so a quiet player can't stall. Between phases it settles back to sleep for a moment. The louder the wake-up, the angrier that phase (a little faster, never harder to dodge) and the more fines it pays |
| 2 | Its attacks | Pen (a lane struck out, warning 0.8 s), storm (a cone of pages with gaps, 0.9 s), stamp (a circle, 1.0 s). Phase 1 uses two of them, phase 3 chains two. SHHH! while it stirs sends it back to sleep once per phase |
| 3 | The tide by noise | Water level 0 to 3 for a whole room: rises and falls in a cycle, and loud play raises it higher and sooner; SHHH! lowers it by one. `depth` per cell for the art's `makeTide()`. At least 55% of the floor stays dry up to level 2 and 40% at level 3; dry floor stays connected and reaches every door. Water only slows, as today: 0.8 / 0.7 / 0.6 by level. Rising warns for 1.5 s. Every chapter of the book gets its own strength in one table, from gentle in chapter 1. The old wing 17 tide in `src/tide.js` stays as it is |
| 4 | Old Inkmaw | The boss of chapter 5 of The Sunken Stacks: a giant eel. Swims under (can't be hit, out of auto-aim), rises (0.8 s warning, hurts at k 0.5), lunge, tail sweep, ink spit that leaves slowing pools. Higher water makes him bolder; **when the water drops he is left stuck on the dry floor: the moment to hit him**, so SHHH! is the clever play. The water also falls by itself now and then, so every build can win. He only surfaces where the floor lets the player get away |

Rules for both bosses: health as a multiple of the chapter's normal boss health, no contact damage before a warning, every attack leaves a safe spot that the player can reach in time at their current speed, slows included. `noiseEffect: false` plays them without noise. Own seeded random stream, no DOM, list the states at the top, progress 0 to 1 for every timed state.

## Tests
- Unit: every state change; a safe spot for every attack in every real room shape, phone and iPad sizes, 20 seeds; dry floor connected at every level; a silent player and a Riot player can both finish; same seed = same run.
- Simulated player with auto-throw, 100 fights per noise tier: length of the fight, hits taken per minute (answers warnings after 0.25 s / ignores them), next to today's wing 10 and wing 18 bosses in the same simulation. Goal: within 20% of today's length and hits at Murmur. Default test run under 15 s; the full table behind an environment switch.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` in the background (it can take 30 minutes; nothing in the game should change). Push after every finished item. Branch CI green if CI runs.

## Stop rule
Budget: 2 fix rounds or 180 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the simulation table; exported functions with one line each; what the game must supply and act on; files touched; rework.
