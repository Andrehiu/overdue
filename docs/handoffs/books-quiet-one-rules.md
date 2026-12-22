You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books wave 2, The Quiet One's hunting rules (and The Horror's three small monsters)

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Pattern to copy: `src/harbour.js` and `src/tide.js` (pure rules, unit-tested, connected to the game by someone else). See `src/flowfield.js` for paths and line of sight, `src/state.js` for player and enemy speeds.
Branch `claude/horror-rules` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/quiet-one.js`, new `src/horror-enemies.js`, new tests for both, CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once and another one connects your work.

**The book:** The Horror is book 3. The Quiet One, a former librarian with no mouth, hunts you by sound and can't be killed. Killing enemies makes noise (0 to 1; story mode's noise meter), so every fight risks calling it. Goal for the player: track it, avoid it, and later use it as a weapon.
Chapters: 1 Lights Low (it alone: stay quiet and it wanders past), 2 The Children's Corner (Squeakers give you away), 3 The Long Corridor (normal enemies return), 4 The Bait (it attacks anything near a loud noise, so lure it into the crowd), 5 The Author (books can't hurt the boss; make noise beside him and The Quiet One turns on him).

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | The Quiet One, `src/quiet-one.js` | Pure state machine, no DOM, own seeded random stream, all numbers in one block. States (the art is being drawn with these names): wander, listen, notice, hunt, warn, strike, lose, rush, driven. `step(state, dt, env)` returns events for the game to act on. Env is plain data: positions, room size, noise 0–1, sounds this step ({x, y, loud, kind}), a path function, reduced options. It knows only what it hears, never the player's position by magic: quiet play lets it wander past. |
| 2 | Hearing | Kills, squeaks, shouts and SHHH! are sounds with a place and loudness; louder reaches further. After a sound it goes to WHERE the sound was, not to the player. SHHH! resets the noise meter, but it rushes to the spot where SHHH! was used: bank, then move. A noise tier raises its hearing and speed, inside a cap. |
| 3 | Fairness | Slower than the player at every noise level. At least 0.6 s of clear warning before a strike, and the strike goes where it aimed, so a side-step or DASH avoids it. One strike costs one normal hit, then it backs off for a few seconds. Never appears within a safe distance, never camps the player or a door, never blocks the room from being finished. Getting stuck on shelves resolves itself. |
| 4 | Lure | Its strike hits ANYTHING in reach, enemies included, for heavy damage. Report targets as events so the game applies the damage. The boss of chapter 5 is one of those targets. Books only push it back briefly (state driven), with a cooldown so auto-throw can't hold it still forever. |
| 5 | Seen, not only heard | Emit what the art needs with the sound off: footprints (place, direction, age), which lamps flicker along its path and when, and a "how alert" number 0–1. |
| 6 | Three small monsters, `src/horror-enemies.js` | Squeaker: lies still, warns, squeals when stepped on or hit, then runs down. Long Arm: hides in a shelf gap, fingers show, warns, grabs along a short straight line. Whisperer: floats, fills in 3 steps, then shouts (a loud sound) unless beaten first. Pure rules, same style. |
| 7 | Off switch | `noiseEffect: false` makes The Quiet One ignore the noise meter and react only to single sounds, so noise can be softened later without rebuilding the book. |

## Tests
- Unit: each state change; quiet play is not found in a 60 s wander on real room layouts across 20 seeds (report the rate); a loud room is found; warning time; slower than the player at Riot; SHHH! rush goes to the old spot; push-back can't be chained; never stuck for more than 3 s; same seed = same run.
- A small simulated player (quiet, loud, careless) over 100 rooms each: report hits per minute for each.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` (nothing in the game should change). Push; branch CI green if CI runs.

## Stop rule
Budget: 2 fix rounds or 150 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the simulated-player table; exported functions with one line each; what the game must supply and act on; files touched; rework.
