You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

> **Changed by the owner, 22 Dec:** a clean draw beats every enemy on the screen, bosses survive. This replaces "hits everything in the line" below.

# Task: books, rules for The Western (book 4): the quick-draw duel, the bell and four monsters

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Pattern to copy: `src/harbour.js` and `src/tide.js` (pure rules, unit-tested, connected to the game by someone else). See `src/state.js` for the player's numbers and `src/waves.js` for enemy numbers.
Branch `claude/western-rules` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/duel.js`, new `src/western-enemies.js`, new tests for both, CODEMAP.md (generated). Nothing else in `src/`: several sessions run at once and another one connects your work.

**The book:** about once per room, your throws stop for a quick-draw duel. Story mode has a noise meter from 0 to 1 (Murmur from 0.30, Rowdy 0.60, Riot 0.88). The louder the room was, the faster the duel and the bigger the bounty. Killing makes noise; SHHH! banks the bonus and resets it.

## The duel
1. A bell tolls three times. This is the last chance to use SHHH! and bank.
2. Auto-throw stops, one gunslinger steps out, the other enemies and their pages freeze.
3. The SHHH! button becomes DRAW. A ring shrinks around the gunslinger.
4. Tap as it closes: one huge book flies along the line and hits everything on it, and the bounty joins the unbanked bonus. Tap early: a miss. Tap late: the gunslinger shoots first, but DASH can still dodge that shot.
5. A clean draw adds no noise. A miss or a late draw raises noise by one tier.
The player never aims by hand. No new buttons.

**Chapters:** 1 High Noon (slow ring, one duel per room). 2 The Saloon (bluffs: the ring stutters or stops, so watch the hand, not the ring). 3 The Night Train (the crowd no longer freezes). 4 Wanted (you are the outlaw: from Rowdy up, you call the duel, on any enemy, when you like). 5 The Fastest Pen (the boss duels three times: honest, bluff, then with the crowd moving; a normal fight in between).

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Details that must be right |
|---|---|---|
| 1 | Duel state machine, `src/duel.js` | Pure, no DOM, own seeded random stream, all numbers in one block. States: idle, toll 1–3, step-out, stare, ring, now, result (clean, early, late), over. `step(duel, dt, env)` returns events for the game to act on (freeze, unfreeze, toll, swap button, huge book, enemy shot, bounty, noise tier up). Chapter options are plain settings: bluffs, crowd frozen or not, who calls it, ring speed |
| 2 | Fairness | Honest timing window at least 0.30 s at the slowest and never under 0.18 s at Riot. Input is judged at the moment of the tap, not at the next frame. The bluff always shows in the HAND before the ring lies, at least 0.35 s earlier. Bluffs never come twice in a row. A tap during the tolls uses SHHH!, never DRAW; a short dead time after the swap stops an accidental early draw |
| 3 | When it happens | At a calm-enough moment: never in the first 5 s, never while the player is stunned or during a boss warning, never when no enemy is left. The room can't be finished during a duel, and a duel can never block the room from being finished. If the gunslinger dies or the player goes down mid-duel, everything unfreezes cleanly |
| 4 | Bounty | Grows with the noise tier, joins the unbanked bonus. A player who ignores the duel (never taps) loses at most one normal hit per duel and can still win the chapter |
| 5 | The boss's three duels | Honest, bluff, crowd moving, with the triggers at health marks. Between them he is a normal boss: three attacks with warnings of 0.6 s or more |
| 6 | Four monsters, `src/western-enemies.js` | Tumblepage: rolls with a wind direction, grows over time, 3 sizes. Rattlespine: rattles (0.6 s warning or more), then strikes in a straight line. Dust Jacket: kicks up dust that hides enemies, never their shots or warnings. Paper Vulture: circles overhead, takes coins from the floor, drops them all when beaten |
| 7 | Off switch | `duels: false` plays the book without duels, so it can be softened later |

An art session is drawing all this now on `claude/art-western`. Name states plainly and list them at the top of each file; give every timed state a progress 0–1.

## Tests
- Unit: every state change; each result; timing window at each tier; hand before ring in every bluff over 200 seeds; no double bluff; tap during tolls; duel interrupted by death on either side; no soft lock in any chapter setting (simulate 200 rooms each); same seed = same run.
- Simulated players (perfect, average with 250 ms ± 60 ms reaction, never taps): clean, early and late rates per noise tier, bounty and hits per duel, for honest and bluff. Goal: average player clean on about 80% at Quiet, about 50% at Riot. Adjust the ring to reach it.
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa` (nothing in the game should change). Push; branch CI green if CI runs.

## Stop rule
Budget: 2 fix rounds or 150 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test/QA counts; per item shipped/dropped with final numbers; the simulated-player table; exported functions with one line each; what the game must supply and act on; files touched; rework.
