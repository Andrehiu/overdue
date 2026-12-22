You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, rules for The Overgrown Conservatory (book 5): vines, four monsters and the boss

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Patterns to copy: `src/tide.js` (floor that changes) and `src/quiet-one.js` on `claude/horror-rules` (pure rules with one block of numbers, connected to the game by someone else). See `src/flowfield.js` for paths, `src/state.js` and `src/waves.js` for player and enemy numbers.
Branch `claude/conservatory-rules` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/vines.js`, new `src/conservatory-enemies.js`, new tests for both, CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once and another one connects your work.

**The book:** vines close paths while you fight, and your thrown books cut them. Story mode has a noise meter 0 to 1 (Murmur from 0.30, Rowdy 0.60, Riot 0.88); loud play makes the vines grow faster. Throws are automatic, so any book that passes through a vine cuts it. The player must never have to aim at one.
Chapters: 1 The Glasshouse (vines alone with normal enemies), 2 Pollen Season (Pollen Puff), 3 The Hedge Maze (Hedge Hog; vines form walls), 4 The Night Garden (Mantiscript; vines grow towards noise, so you can steer them), 5 The Perennial (boss).

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | Vines, `src/vines.js` | Grow cell by cell from roots at walls and shelves, in 4 steps: sprout, thin, thick, blocking. Only blocking stops walking. Pure, no DOM, own seeded random stream, all numbers in one block. `step(vines, dt, env)` returns events (grew, blocked, cut, regrow). Growth speed rises with the noise tier, inside a cap. Paths for enemies must be updated only when a blocking cell changes, so say when |
| 2 | Cutting | Any thrown book, orbiting book or DASH cuts what it passes: one hit cuts sprout and thin, two cut thick, three cut blocking. Books are not used up and keep their damage. Cut cells rest a few seconds before growing back |
| 3 | Fairness | Never grows onto the player, an enemy, a pickup or a door, or within a safe distance of the player. "About to block" lasts at least 1.0 s. The player can never be sealed in: there is always an open way to every living enemy, to the doors and between any two open areas, or a single cuttable cell in the way of auto-throw. A room can always be finished, even by a player who never throws at a vine on purpose |
| 4 | Snapdragon | Rooted. Warns 0.6 s or more, bites along a straight line, then is stuck and open to hits. Place it where it guards something, never at a door |
| 5 | Pollen Puff | Drifts, harmless until it pops (beaten or touched). The cloud makes the player sneeze: throws scatter for about 2 s. Never stops throwing altogether, never stacks without end |
| 6 | Hedge Hog | Curls (0.6 s warning or more), rolls, bounces off walls and shelves up to a limit, knocks friends about, ends dizzy. Rolling breaks vines |
| 7 | Mantiscript | Lies flat like a loose page with a fair tell, unfolds (0.6 s or more), strikes, folds again. Never within a safe distance of the room's start or a door |
| 8 | The Perennial | Blooms three times. Each life has its own attacks (3 in all, warnings 0.6 s or more) and thicker vines. After the first two deaths it regrows from its roots; hurting the exposed roots makes the next life weaker, and cutting them all in the third ends it for good. It must be beatable without the player understanding the roots, just slower |
| 9 | Off switch | `vines: false` plays the book without them; `noiseEffect: false` keeps growth steady |

An art session is drawing all this now on `claude/art-conservatory`. Name states plainly, list them at the top of each file, give every timed state a progress 0–1, and give reaches and radii as fields.

## Tests
- Unit: every state change; cutting; no growth on forbidden cells; the never-sealed rule on every real room layout, phone and iPad sizes, 20 seeds, 3 minutes at Riot; same seed = same run.
- Simulated player with auto-throw (never aims at vines) over 100 rooms per noise tier: share of floor blocked over time, seconds spent unable to reach any enemy (goal: under 2% at Quiet, under 8% at Riot), hits per minute per monster.
- Time per step for a full room of vines: report it; stay under 0.3 ms.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` (nothing in the game should change). Push; branch CI green if CI runs. Push after every finished item, so nothing is lost if you are cut off.

## Stop rule
Budget: 2 fix rounds or 180 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the simulated-player table; exported functions with one line each; what the game must supply and act on; files touched; rework.
