You are a coder session (art, drawn in code).
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books art, The Sunken Stacks: Old Inkmaw, the tide, and the coin, eel and boat in the new look

Read CLAUDE.md and CODEMAP.md first; read only the lines you need. Look at `src/toon.js`, `src/enemy-art.js`, `src/tide.js`, `src/water-enemies.js`, `src/harbour.js`, the flood drawing in `src/render.js`, and `src/art/horror.js` (the standard to match: contract, cost notes, preview script).
Branch `claude/art-sunken` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/art/sunken.js`, new `test/art-sunken.test.js`, new `scripts/art/sunken-preview.mjs`, CODEMAP.md (generated). Nothing else in `src/`: another session connects your work to the game.

**The book:** The Sunken Stacks is book 2, a flooded library. The tide rises and falls in every chapter, and loud play raises it faster and higher.

| Piece | Must have |
|---|---|
| **Old Inkmaw**, the final boss | A giant old eel made of ink and drowned books, living in the water under the wrecked library. Much bigger than today's boss: seen in parts (head, coils, tail) as it surfaces. Three phases tied to the water level. Poses: under water (a shape you can follow), rising warning, head up, 3 attack warnings, attacks (a lunge along a line, a tail sweep, spitting ink pools), hit, stuck on dry floor when the water drops (its weak moment), defeated |
| The tide | Water art in 4 levels (dry, ripple, knee-high, flood), with a clear edge line, a "rising" and a "falling" sign, and foam at shelves. Floor, enemies, pages and coins must stay readable through it. Include a small water gauge that shows the level and that noise is pushing it up |
| Coin, eel, boat | Today's three older-look enemies redrawn in the toon look at the same size, with every state they have now. Match the cast chosen by the owner (option A): https://claude.ai/artifact/FaUAmYmGRTwAnNdK1fpf1J |

The cover, spine and chapter pictures for this book come from the bookshelf session: skip them. The Harbourmaster stays as it is.

## Order
1. **Three looks, one page:** three clearly different directions (A, B, C) for Old Inkmaw plus the flooded room, moving, at phone size, lit and dim. Publish it as a private artifact page with your recommendation and one line why. Send the planner the link and your pick, then **carry on with your pick without waiting**; the owner may change it later.
2. `src/art/sunken.js` with everything above. Start the file with a short contract: each draw function, its arguments, sizes, the states the game must supply, and what must be drawn after `renderLights()`.
3. **Preview page:** every pose and water level on a button, at phone size, with a reduced-motion switch. Publish as a private artifact page. `--shots` saves screenshots, normal and squinted (blurred).

## Style rules
- Thick ink outline, one shadow side, one highlight, big eyes: the same cast as `src/toon.js`.
- Red, orange and pink belong to enemies. The player's side never uses them, and neither does the water.
- Drawn in code only, no image files. Pre-draw each sprite once and reuse it. State the sprite count and per-frame cost, water included. Keep the full look: don't cut effects for speed without asking.
- Reads at 844×390 and 667×331 in a dark, lamp-lit room. The lighting stays exactly as it is. Eyes and warnings must read far from any lamp.
- Every attack needs a warning pose that reads at phone size. Every sound needs something visible.
- Reduced motion: every state is still readable with movement off.
- Art never changes hitboxes, timing or behaviour.

## Tests
Unit test: every draw function runs for every state without throwing on a stub canvas; floor contrast as in `test/art-horror.test.js`. `npm run codemap`, `npm test`, read your own diff. Full `npm run qa` once: nothing in the game should change yet. Look at your screenshots yourself and fix what doesn't read.

## Stop rule
Budget: 2 fix rounds or 240 min, whichever comes first. Hit it → stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short)
SHA; both page links; your pick and why; the contract; sprite count and draw cost; what is weakest; files touched.
