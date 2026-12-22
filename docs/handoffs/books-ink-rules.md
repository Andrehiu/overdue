You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, rules for The Unwritten (book 7, the last): the drawn floor, four monsters and the boss

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Patterns to copy: `src/vines.js` (a floor mask on the 30 px grid that changes with noise and never seals a path), `src/gears.js` and `src/clockwork-enemies.js` (pure rules, one block of numbers, connected to the game by someone else). See `src/flowfield.js` for paths and `src/arena.js` for room shapes.
Branch `claude/unwritten-rules` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/ink.js`, new `src/unwritten-enemies.js`, new tests for both, CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once and another one connects your work.

**The book:** past the last shelf, the library hasn't been written yet: white paper, pencil lines. The room draws itself around you. Beyond the ink it isn't there yet, and neither are the walls. Story mode has a noise meter 0 to 1 (Murmur from 0.30, Rowdy 0.60, Riot 0.88); loud play erases the floor. Throws are automatic: the player never has to aim at anything.
Chapters, 9 rooms each (elite 5, boss 9): 1 First Page (the drawn floor and Typos), 2 The Margins (Blot; shelves appear only once inked), 3 Crossed Out (Red Pen), 4 The Rough Draft (First Draft; noise erases faster), 5 The Ghostwriter (boss).

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | The drawn floor, `src/ink.js` | A cell is `blank`, `drawing` (k), `inked`, `erasing` (warning, k) or `erased`. Cells near the player draw themselves ahead of their walk, so the player never waits for floor, at any speed and through a DASH. Inked cells stay. Pure, no DOM, own seeded random stream, one block of numbers |
| 2 | What is real | A shelf blocks walking, books and pages only once inked. Blank paper: enemies cross it, books and pages fly over it. A shelf never draws itself onto the player or an enemy |
| 3 | Erased floor | Can't be walked on by the player or by ordinary enemies; DASH crosses it; books and pages fly over it. It draws itself back after a few seconds. Warns for 0.9 s or more before it goes. Never under the player, a door or a pickup, and it never cuts the player off from the doors or an enemy from the player |
| 4 | Noise | Louder erases more cells and redraws slower, by tier, with a cap on the share of erased floor. Changes ease in. SHHH! draws a circle around the player back at once |
| 5 | Typos | 3 to 6 loose letters drift about, harmless, no contact damage. When they line up (0.8 s warning) the word happens, then they scatter. Hitting any letter breaks the word. Three words: `BITE` (lunges along the line), `BLOT` (leaves a patch of erased floor), `BANG` (a ring of pages with gaps). A room can always be finished |
| 6 | Red Pen | Aims a line across the room (warning 0.9 s or more), strikes along it: one hit if you stand on it, and the floor under it is erased. Stuck and open to hits for a moment afterwards |
| 7 | Blot | One big blot becomes three small ones when beaten. Small ones hide (can't be hit, out of auto-aim) in the dark ink for a limited time, then must come out. A room can always be finished |
| 8 | First Draft | Copies the player's last moves one second late, a bit off: walks the same path, throws pages when the player threw, dashes when the player dashed. Warns before a dash that would hit |
| 9 | The Ghostwriter | Three phases. Writes a word letter by letter (1.2 s or more); shooting the letters breaks the word and leaves the boss open for a few seconds: the moment to hit it. Words: `RAIN` (pages fall on marked spots), `WALL` (a row of letters crosses the room with a gap the player fits through), `SPIN` (letters spiral out). Also strikes a line through the room, and erases a circle of floor. From phase 2 it borrows one attack each from two beaten bosses, drawn in ink: Old Inkmaw's rise (a circle on the floor, 0.8 s warning or more) and The Grandfather's swing (reuse `sweepOf`, `inSweep`, `safeSpot` from `src/clockwork-enemies.js`). Always a safe spot the player can reach in time. If nobody breaks a word it still opens up now and then, so every build can win |
| 10 | Off switch | `ink: false` plays the book on a normal floor; `noiseEffect: false` keeps the erasing at its quietest level |

An art session is drawing all this now on `claude/art-unwritten` (`src/art/unwritten.js`). Fetch it when you name states and match its names. Name states plainly, list them at the top of each file, give every timed state a progress 0 to 1, and give reaches, radii and lines as fields. Put an inked cell mask where the flow field can read it as walls.

## Tests
- Unit: every state change; the floor under the player is always real, at every noise level, speed and DASH, in every real room shape, phone and iPad sizes, 20 seeds; no path ever sealed; same seed = same run; a reachable safe spot for every boss attack.
- Simulated player with auto-throw, 100 rooms per noise tier: share of floor erased, hits taken per minute per monster (answers warnings after 0.25 s / ignores them), time to clear a room of Blots. Keep the default test run under 15 s; put the full table behind an environment switch.
- Time per step with 60 enemies: report it, stay under 0.3 ms.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` in the background (it can take 30 minutes; nothing in the game should change). Push after every finished item. Branch CI green if CI runs.

## Stop rule
Budget: 2 fix rounds or 180 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the simulated-player table; exported functions with one line each; what the game must supply and act on; files touched; rework.
