You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books 1 to 6, run the finished art and the finished rules together and fix what doesn't fit

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Art and rules for each book were written by different sessions and have never run together. Names, reaches and timings differ in places. Another session connects the books to the game later, one at a time: your work makes that step small and safe.
Branch `claude/books-fit` from `origin/claude/books-200`. Don't push to main or books-200, no PR, no version bump.
**Files you may touch:** new `src/fit/<book>.js`, one test per book, new `scripts/art/fit-preview.mjs`, small fixes in the matching `src/art/*.js` files, CODEMAP.md (generated). Never the rule modules, `main.js`, `render.js`, `screens.js`, `story.js`, `src/vines.js` or `src/art/unwritten.js`: other sessions own them. If a rule looks wrong, report it, don't change it.

| Book | Rules | Art |
|---|---|---|
| 3 The Horror | `quiet-one.js`, `horror-enemies.js` | `art/horror.js` |
| 4 The Western | `duel.js`, `western-enemies.js` | `art/western.js` |
| 5 The Conservatory | `vines.js`, `conservatory-enemies.js` | `art/conservatory.js` |
| 6 The Clockwork Archive | `gears.js`, `clockwork-enemies.js` | `art/clockwork.js` |
| 1 and 2, bosses and tide | `night-editor.js`, `inkmaw.js`, `noise-tide.js` | `art/night-editor.js`, `art/sunken.js` |
| Librarians | `librarians.js`, `small-duel.js` | `art/librarians-2.js` |

## For each row, in this order: 5, 6, 3, 4, bosses and tide, librarians. Push after each
1. `src/fit/<book>.js`: pure functions that turn a rule object into exactly what the art's draw call wants, reusing one object per figure (nothing allocated per frame). Every rule state maps to an art state; a unit test fails if either side gains a state that isn't mapped.
2. **The picture shows the truth:** warning shape, reach, radius, angle, safe gap and the moment of the hit must match the rules. Test it in numbers: sample points in and around every attack and compare "the rule says hit" with "inside the drawn shape", within 4 px. Where they differ, the art changes.
3. A preview that runs the real rules with the real art in a real room at 844x390, with a simple walking player and auto-throw. `--shots` saves a few key moments per book, all books side by side in under a minute. Look at them.
4. **Attack warnings are the loudest thing in the room,** and never cover the player: the player stays fully visible in every warning (see `env.look` in `art/unwritten.js` for a window that does this).

Known mismatches: Conservatory: Mantis flat = hidden; Puff drift = idle; boss lash / seeds / thorns against warnLash / warnRoots / warnPetals; vine stage numbers; Thorns is a ring with ONE gap, the art draws 8 petals. Clockwork: the crab's `walk` = `ready`; the pendulum hits along the bob's lane; gear arrows get busy in the boss fight, calm them. Horror: The Quiet One is not in `enemies`.

**Speed, same look:** a room full of vines costs 9 to 11 ms a frame and 22 to 28 ms while cells change, without a GPU. Redraw only what changed (tiles, as in `art/unwritten.js`). Report before and after. Never trim an effect.

## Tests
`npm run codemap`, `npm test`, read your own diff. No full `npm run qa` needed: nothing in the game imports these files. Branch CI green if CI runs.

## Stop rule
Budget: 240 min. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test counts; per book: states mapped, mismatches found and fixed, largest gap left in px, what the game must still do; rules that look wrong; vine speed before and after; files touched.
