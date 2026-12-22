You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

> **Changed by the owner, 22 Dec:** a clean draw beats every enemy on the screen, bosses survive. This replaces "hits everything in the line" below.

# Task: books art, The Western (book 4) and the quick-draw duel

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. Look at `src/toon.js`, `src/enemy-art.js`, `src/art/horror.js` (the standard to match: contract, cost notes, preview script) and `src/art/shelf.js` (`registerArt`, the spine size and colour `#c98a45` for this book).
Branch `claude/art-western` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/western.js`, new `test/art-western.test.js`, new `scripts/art/western-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`: another session connects your work to the game.

**The book:** a dusty frontier town built out of a library. About once per room your throws stop for a quick-draw duel; the louder the room was, the faster the duel and the bigger the bounty.
**How a duel runs:** a bell tolls three times, then one gunslinger steps out and the others freeze. A ring shrinks around the gunslinger. Tap DRAW as it closes: one huge book flies and hits everything in the line. Too early misses. Too late, and the gunslinger shoots first.

| Piece | Must have |
|---|---|
| **The Fastest Pen**, the boss | A legendary gunslinger who draws with pens. Poses: idle, walk, 3 attack warnings and attacks for the normal fight, hit, tired, defeated, plus the duel poses below |
| Gunslinger | Duel poses for a normal one and for the boss: steps out, stare, hand twitch (honest), bluff (clearly different HAND, because players must watch the hand and not the ring), draw, shot, hit, defeated |
| The bell | A brass bell drops in at the top centre and swings once per toll; three pips under it fill, one each; every toll sends a gold ring across the floor from the side the gunslinger enters; "BANK NOW" pulse for the SHHH! button; then the screen edges darken and the button turns into DRAW. With reduced motion the bell stays still and only pips and button change |
| The duel | The shrinking ring with a clear "now" moment, the stutter of a bluff, the huge book, the result (clean, early, late), the bounty pop. It must be fair with the sound off |
| Four monsters | **Tumblepage:** a ball of loose pages that rolls and grows, 3 sizes. **Rattlespine:** a snake of book spines that rattles, then strikes in a straight line. **Dust Jacket:** a coat with nobody inside, kicks up dust that hides outlines of enemies but never their shots. **Paper Vulture:** circles overhead with a shadow on the floor and steals coins. Each: idle, move, warning, attack, hit, defeated |
| The place | Floor, shelves, lamp colour, cover, spine and five chapter pictures: High Noon, The Saloon, The Night Train, Wanted, The Fastest Pen |

The hidden librarian (the Deputy) comes from another session: skip.

## Order
1. **Three looks, one page:** three clearly different directions (A, B, C) for the boss plus the town, moving, at phone size, with the duel's "now" moment shown in each. Publish as a private artifact page with your recommendation and one line why. Send the planner the link and your pick, then **carry on with your pick without waiting**; the owner may change it later.
2. `src/art/western.js` with everything above. Start the file with a short contract: each draw function, its arguments, sizes, the states the game must supply, and what must be drawn after `renderLights()`.
3. **Preview page:** every pose on a button, plus one playable duel (honest and bluff, slow and fast), at phone size, with a reduced-motion switch. Publish as a private artifact page. `--shots` saves screenshots, normal and squinted (blurred).

## Style rules
- Thick ink outline, one shadow side, one highlight, big eyes: the same cast as `src/toon.js`.
- Red, orange and pink belong to enemies. The player's side never uses them, and neither do floor, shelves or lamps: this is a night-time town, so the sand must not swallow the enemies. Gold means coins, bounty and the bell only.
- No realistic guns: these are pens, ink and paper.
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. State the sprite count and per-frame cost. Keep the full look: don't cut effects for speed without asking.
- Reads at 844×390 and 667×331 in a dark, lamp-lit room. The lighting stays exactly as it is. Eyes and warnings must read far from any lamp.
- Every attack needs a warning pose that reads at phone size. Every sound needs something visible.
- Reduced motion: every state is still readable with movement off.
- Art never changes hitboxes, timing or behaviour.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas (`test/art-stub.mjs`); floor contrast as in `test/art-horror.test.js`. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; both page links; your pick and why; the contract; sprite count and draw cost; what is weakest; files touched.
