You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, the next two librarians (the Archivist and the Deputy)

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. `src/art/librarians.js` (the Cat and the Janitor) is the pattern: same contract, same layers, same poses; add yours through `registerWho()`. Also see `drawCourier` in `src/courier-art.js`, `src/art/horror.js`, and the duel pieces in `src/art/western.js`.
Branch `claude/art-librarians-2` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/librarians-2.js`, new `test/art-librarians-2.test.js`, new `scripts/art/librarians-2-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`: another session is editing `librarians.js` and `looks.js` right now. If you need a change there, describe it in your report.

**What it's for:** each book hides a librarian to rescue and then play as. Each must play differently within one room, and the picture has to say how.

| Piece | Must have |
|---|---|
| **The Archivist** (hidden in The Horror) | Lays traps that SHHH! sets off, all at once. Poses: idle, walk, throw, DASH, lay a trap, SHHH! (sets them off), hurt, down, cheering. Quiet and careful, at home in the dark. Must not be mistaken for The Quiet One, the mouthless monster of the same book |
| The Archivist's trap | A small thing on the floor: being laid, armed, set off, gone. A burst with radius and progress as inputs. Armed traps read in the dark, clearly the player's, never like a pickup or an enemy warning. Up to 6 at once |
| **The Deputy** (hidden in The Western) | Can call a small duel in any book. Poses: idle, walk, throw, DASH, calling the duel, stare, draw, SHHH!, hurt, down, cheering. Must not be mistaken for the gunslingers: player's side at a glance, by shape as well as colour |
| The Deputy's small duel | Reuse the ring, hand and DRAW button from `western.js`. Add only what is new: a sign on the enemy that was called out, the "duel ready" mark on the Deputy, and how an ordinary monster of another book looks when it stands in a duel (a small overlay that works on any enemy, no new sprites per monster) |
| Locked and rescue poses | For each: trapped, freed, and the dark outline with "?" for the choice screen |

An owner decision about the duel that you should know: a clean draw beats every enemy on the screen, one quick shot each. The Deputy's small duel beats only the enemy called out; its picture must not promise more.

## Order
1. **Three looks, one page:** three clearly different directions (A, B, C) for each, moving, at phone size, lit and dim, next to today's librarian, the Cat and the Janitor. Publish as a private artifact page with your recommendation and one line why. Send the planner the link and your picks, then **carry on with your picks without waiting**; the owner may change them later.
2. `src/art/librarians-2.js`, starting with a short contract: each draw function, its arguments, sizes, the states the game must supply, and what must be drawn after `renderLights()`. Push after each finished librarian, so nothing is lost if you are cut off.
3. **Preview page:** every pose on a button, traps and the small duel playable, the choice screen with all five librarians, and a reduced-motion switch. Publish as a private artifact page. `--shots` saves screenshots at 844×390, 667×331 and iPad, normal and squinted (blurred); keep a run under 2 minutes.

## Must fit the game
- Same inputs as `drawLibrarian`, so the game can swap one for another.
- The hitbox stays the same size. The drawing must not look much bigger than it.
- The level 3 costumes in `looks.js` (Ink, Zap, Crit) must sit properly on both. Give their fit in the shape `costumeFit()` returns. The other nine costumes are being drawn now: name the anchor points (head, shoulders, hands, back) they will need.
- The player must be the easiest thing to find in a busy room, as now.

## Style rules
- Thick ink outline, one shadow side, one highlight, big eyes: the same cast as `src/toon.js`.
- Red, orange and pink belong to enemies: never use them here. Gold is coins, bounty and trim only, so a Deputy's badge stays small.
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. State the sprite count and per-frame cost. Keep the full look: don't cut effects for speed without asking.
- The lighting stays exactly as it is. Reduced motion: every state is still readable with movement off. Every sound needs something visible.
- Art never changes hitboxes, timing or behaviour. Reaches and radii are inputs.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas (`test/art-stub.mjs`); no enemy hue in the colours; floor contrast as in `test/art-horror.test.js`. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 210 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; both page links; your picks and why; the contract; costume fit; sprite count and draw cost; what is weakest; files touched.
