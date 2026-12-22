You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, rules for The Clockwork Archive (book 6): gears, four monsters and the boss

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Patterns to copy: `src/quiet-one.js` and `src/harbour.js` (pure rules, one block of numbers, connected to the game by someone else). See `src/flowfield.js` for paths, `src/arena.js` for room shapes, `src/state.js` and `src/waves.js` for player and enemy numbers.
Branch `claude/clockwork-rules` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/gears.js`, new `src/clockwork-enemies.js`, new tests for both, CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once and another one connects your work.

**The book:** the floor turns, and everything rides the gears: you, the enemies and your thrown books. Story mode has a noise meter 0 to 1 (Murmur from 0.30, Rowdy 0.60, Riot 0.88); loud play speeds the gears up. Throws are automatic, so the player must never have to aim by hand to allow for a gear.
Chapters: 1 Clocking On (gears and Ticks), 2 The Card Room (Card Shark; neighbouring gears turn opposite ways), 3 The Typing Pool (Qwerty Crab, with enemies the player knows), 4 The Belfry (Cuckoo; SHHH! reverses every gear, so the player can use the floor), 5 The Grandfather (boss).

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | Gears, `src/gears.js` | Round plates in the floor: centre, radius, angle, turning speed. Pure, no DOM, own seeded random stream, all numbers in one block. `placeGears()` fits 2 to 4 gears into every real room shape, never under a door or the start spot, never overlapping a shelf. Neighbours turn opposite ways when they touch |
| 2 | Riding | `carry(gears, x, y, r, dt)` gives the push for anything standing on a gear. The player's own walking always wins: the push is never more than 45% of the player's current speed, at any noise level, slows included. Never pushes anything into a shelf, a wall, a warning or an enemy's body faster than the player can walk out. Nothing jumps at a gear's edge: the push fades in over the outer rim |
| 3 | Books and pages | Thrown books and enemy pages curve gently while over a gear. Enemy pages stay dodgeable. Give the auto-aim a helper that says where to throw so a straight throw still hits; the average hit rate on gears must be within 5 points of a normal floor |
| 4 | Noise | Turning speed rises with the noise tier, inside the cap of item 2. Changes ease over 1 s or more. A direction change warns for 1.0 s or more |
| 5 | Tick | Walks up, crouches (0.6 s warning or more), jumps on the player's back, counts from five. DASH throws it off along the dash, and it bursts among enemies. If it reaches zero: one hit. Never more than one on the player at a time |
| 6 | Card Shark | Swims under the floor and shelves, can't be hit while under (leave it out of auto-aim), circles, warns 0.7 s or more, leaps along a line, then lies stuck and open |
| 7 | Qwerty Crab | Types a row of letter bullets with gaps the player fits through, moving one way; "Ding!"; slides back for the next line |
| 8 | Cuckoo | Sits in its clock on a wall. Safe while shut (out of auto-aim), opens with 0.6 s of warning, shouts pages, open to hits while it shouts. A room can always be finished: it opens often enough even with nobody else left |
| 9 | The Grandfather | Stands still at one side. The pendulum sweeps an arc of the floor; the moustache points to the next swing at least 0.8 s before. 3 phases; each speeds up one gear. Two more attacks that fit a clock, warnings of 0.6 s or more. After a run of swings he runs down and stops for a few seconds: the moment to hit him. There is always a safe spot that the player can reach in time |
| 10 | Off switch | `gears: false` plays the book on a still floor; `noiseEffect: false` keeps the speed steady |

An art session is drawing all this now on `claude/art-clockwork`. Name states plainly, list them at the top of each file, give every timed state a progress 0–1, and give reaches and radii as fields.

## Tests
- Unit: every state change; the 45% cap at every noise level and with slows; gear placement in every real room shape, phone and iPad sizes, 20 seeds; same seed = same run; a reachable safe spot for every pendulum swing.
- Simulated player with auto-throw over 100 rooms per noise tier, with gears on and off: hit rate of throws, hits taken per minute per monster, and how far from the intended path a walking player ends up after 1 s (goal: under 40 px at Quiet, under 90 px at Riot).
- Time per step with 4 gears, 60 enemies and 100 books: report it; stay under 0.3 ms.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` (nothing in the game should change). Push; branch CI green if CI runs. Push after every finished item, so nothing is lost if you are cut off.

## Stop rule
Budget: 2 fix rounds or 180 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the simulated-player table; exported functions with one line each; what the game must supply and act on; files touched; rework.
