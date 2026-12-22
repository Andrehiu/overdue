You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, build looks for Ink, Zap and Crit

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. In `src/upgrades.js` find the perks tagged Ink, Zap and Crit, and see how the courier and books are drawn today (`src/courier-motion.js`, `src/courier.js`, `src/fx.js`, the book and courier drawing in `src/render.js`).
Branch `claude/art-looks-1` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/looks.js`, new `test/art-looks.test.js`, new `scripts/art/looks-preview.mjs` (or .html), CODEMAP.md (generated). Nothing else in `src/`: another session connects your work to the game.

**Goal:** someone can name the build from one screenshot. Players say every perk looks like "the same book in a different colour".
**Owner's direction:** perk level 1 changes the thrown book, level 2 changes the hit, level 3 (Masterwork) changes the librarian, with a short unlock moment. The strongest perk sets the main look.
- Ink: dripping hooded cloak, ink drops, floor stains.
- Zap: crackling hands, jagged bolts that jump between enemies.
- Crit: gold-trimmed coat, circling quills, large slashes.

## Order
1. **Three looks, one page.** For the set of three builds, draw three clearly different directions (A, B, C) side by side at phone size, moving, lit and dim. Publish it as a private artifact page with your recommendation and one line why. Send the planner the link and your pick, then **carry on with your pick without waiting**; the owner may change it later.
2. **`src/art/looks.js`.** Pure helper leadLook(owned) → which build leads and its level (highest level wins; ties: the one taken first). Draw functions for: book in flight, hit effect, floor mark, courier overlay (works with every pose in courier-motion.js), and the unlock moment (≤ 1 s, never hides enemies). Start the file with a short contract: each function, its arguments, when the game should call it, and which z-order it needs.
3. **Preview page:** all three builds at levels 1–3, moving, at real phone size, with a crowd of enemies for contrast, plus a reduced-motion switch. Publish as a private artifact page. Save screenshots at normal size and squinted (blurred).

100+ books can fly at once and effects must stay inside the existing particle cap. Hits must never cover enemy warnings.

## Style rules
- Build on `src/toon.js` (thick ink outline, one shadow side, one highlight, big eyes). Read it and `src/enemy-art.js` first and match them: new art must look like the same cast.
- Red, orange and pink belong to enemies. The player's side never uses them.
- Drawn in code only, no image files. Pre-draw each sprite once into the toon cache and reuse it: per frame only `drawImage` and tiny shapes. State the sprite count and per-frame cost.
- Must read at phone size (iPhone landscape, 844×390 and 667×331) against the dark, lamp-lit room. The lighting stays exactly as it is.
- Reduced motion: every state is still readable with movement off.
- Art never changes hitboxes, timing or behaviour.

## Tests
Unit tests: leadLook (levels, ties, none), every draw function runs for every level without throwing on a stub canvas. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 180 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; both page links; your pick and why; the contract; sprite count and draw cost; what is weakest; files touched.
