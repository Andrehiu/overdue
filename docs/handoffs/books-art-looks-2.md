You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, build looks for the other 9 perks

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. `src/art/looks.js` (Ink, Zap, Crit) is the pattern to extend: same contract, same layers, same levels. Also see `src/art/librarians.js` `costumeFit()`, `src/toon.js`, and the perks in `src/upgrades.js`.
Branch `claude/art-looks-2` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/looks-2.js` (split it if it passes about 700 lines), `src/art/looks.js` (only to add the new builds to its lists and pass calls on), `costumeFit()` in `src/art/librarians.js`, new `test/art-looks-2.test.js` and the existing looks test, new `scripts/art/looks-2-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`: another session connects your work.

**The owner has already chosen these looks**, so skip the three-looks page. Level 1 changes the book, level 2 the hit too, level 3 (3/3, the Masterwork) the librarian too, with a short unlock moment. The strongest perk leads. Looks only: never damage, reach or timing.

| Perk (id) | Book | Hit | Librarian at level 3 |
|---|---|---|---|
| Bouncy Bookmark (`bookmark`) | Trails a long ribbon | The ribbon stays briefly, drawing the zigzag path | Ribbon scarf that whips on each throw |
| Spine Breaker (`spinebreaker`) | Huge brass-cornered book | Shelves crack and rain books | Stone gauntlets, a small shake per step |
| Plot Twist (`plottwist`) | Long, thin paper spear | Enemies split like a torn page, then snap back | Half black, half white coat that swaps sides |
| Dewey (`dewey`) | Folded paper birds | Birds circle the target, then dive | Birds perch on the shoulders and take off to throw |
| Trilogy (`trilogy`) | Three matching volumes | Hitting with all three spells "THE END" | Two ghost copies throw alongside |
| Audiobook Orbit (`audiobook`) | Spinning records | Each hit plays a note (drawn) and sends out a ring | Big headphones, the floor pulses to a beat |
| Pop-up Book (`popup`) | Opens in mid-flight | A paper castle, whale or dragon springs up | Paper wings unfold on a kill streak |
| Library Cat (`librarycat`) | Paw-print trail | A giant paw slams down | The cat rides on the head, ears on the hood |
| Last Chapter (`lastchapter`) | Pages burn away in white fire | Torn pages swirl inward | The coat gets more tattered and glows brighter with each lost heart |

## Rules that matter most
- "Huge" and "giant" are drawings, not hitboxes. The book must not look like it hits more than it does; the librarian must not look much bigger than the hitbox.
- With reduced motion, footstep shake and floor pulse are off, and every look still reads.
- Effects never hide an enemy, a page or a warning: full hits go on the floor layer, only thin outlines above the light, as in `looks.js`. Offer a `crowd` value 0–1 that fades effects when the room is full.
- All 12 looks must differ in SHAPE, checked side by side, blurred. Done means someone can name the build from a screenshot.
- Red, orange and pink belong to enemies: never use them here. Gold is coins, bounty and trim only. The Library Cat look must not be mistaken for the playable Cat.
- Costumes fit today's librarian, the Cat and the Janitor (`costumeFit()`). The Janitor's mop and bucket stay visible.
- Build on `src/toon.js`. Drawn in code only, no image files, each sprite drawn once and reused. State sprite count and per-frame cost, and compare 100 books per look with `looks.js`. Keep the full look: don't cut effects for speed without asking. The lighting stays exactly as it is.

## Order
Finish and push one perk at a time, in the table's order, so nothing is lost if you are cut off. Then the **preview page**: all 12 builds by level and librarian on buttons, normal, dim, squinted and reduced motion, at 844×390 and 667×331. Publish as a private artifact page. `--shots` saves screenshots; keep a run under 2 minutes.

## Tests
Unit tests: every draw function runs for every build, level and librarian on a stub canvas (`test/art-stub.mjs`); no enemy hue; the lead look is right on ties. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; the page link; what the game must supply beyond `looks.js` (such as hearts lost, kill streak, ribbon path); sprite count and draw cost; the two looks most easily confused; what is weakest; files touched.
