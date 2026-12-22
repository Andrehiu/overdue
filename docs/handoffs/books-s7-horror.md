You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stages 7 and 8: The Horror, all five chapters

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage" and "Balancing 35 chapters" in the plan: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`, and the notes for your stage in `docs/plans/books-status.md` on the same branch.
Branch `claude/books-s7-horror` from `origin/claude/books-200`. Don't push to main or books-200, no PR. Version **1.39.0**.

**Five sessions work side by side.** Keep your logic in your own files. In `main.js`, `render.js`, `bosses.js`, `chapters.js`, `story.js` make only the smallest edits (a hook, an import, a table row).
| Session | Branch | Owns |
|---|---|---|
| 4A, menus and saves | `claude/books-s4-menus` | `screens.js`, `meta.js`, `book-progress.js`, `books.js`, `art/shelf.js`, `index.html`, `game.css`, unlocking |
| 4B, The Night Shift in play | `claude/books-s4-play` | `boss-editor.js`, `torn-pages.js`, the bot players in `scripts/` |
| 5, The Sunken Stacks in play | `claude/books-s5-play` | `mechanic-noise-tide.js`, `boss-inkmaw.js`, `mechanic-tide.js` |
| 6, playable librarians | `claude/books-s6-librarians` | `looks-live.js`, `librarians.js`, `small-duel.js`, `courier*.js`, `art/librarians*.js`, new `librarian-live.js` |
| 7 and 8, The Horror | `claude/books-s7-horror` | `quiet-one.js`, `horror-enemies.js`, `fit/horror.js`, `art/horror.js`, new `book-horror.js`, `mechanic-quiet-one.js`, `boss-mort.js`, `mort.js` |
CODEMAP.md conflicts are normal: regenerate it. Merge `origin/claude/books-200` into your branch before your last checks.

**The usage limit may stop everyone at any moment before 05:20 Singapore time:** commit and push after every item, and note in the commit what is half done. If you are cut off, the planner wakes you.

## Build in this order, one commit and push each
Rules: `src/quiet-one.js`, `src/horror-enemies.js`. Art: `src/art/horror.js`, joined only through `src/fit/horror.js` (working example: `scripts/art/fit-preview.mjs`).
| # | Item | Details that must be right |
|---|---|---|
| 1 | The book | `src/book-horror.js` through `NEW_BOOKS` in `story.js`: wings 19 to 23, 9 rooms, elite in room 5, boss in room 9, theme `HORROR_THEME`, chapter names from the art file, one taunt and one short line each. Monsters keep their own size: no `STORY_ENEMY_SCALE`. From book 3 on enemy speed never goes above wing 18's level; health from 2.6x rising gently |
| 2 | The Quiet One | A mechanic in `src/mechanic-quiet-one.js`, never in `enemies` (no health, no auto-aim, never blocks a room clear). Feed `env.sounds` with the player's own `step` (at least every 0.5 s while moving), `dash`, `throw`, kills and SHHH!, plus the monsters' sounds; pass the player's CURRENT speed, slows included, and `bookHits`. It rushes to where SHHH! was used. Lamps flicker along its path and ink footprints appear (drawn after the lights), so it can be followed with the sound off |
| 3 | Monsters | Squeaker (idle ones stay out of auto-aim), Long Arm, Whisperer |
| 4 | Chapters 1 to 4 | 1 Lights Low (teach): few monsters, stay quiet and it wanders past. 2 The Children's Corner (twist): Squeakers on the floor give you away. 3 The Long Corridor (mix): the normal monsters return, so every kill risks calling it. 4 The Bait (flip): lure it into the crowd; its blows hurt monsters |
| 5 | Mort Script, the boss of chapter 5 | **He has art but no rules: write them** in `src/mort.js` (pure, tested), using the art's states: idle, warnQuill, warnCape, warnPages, quill, cape, pages, untouched, scared, hit, defeated. **Books can't hurt him** (`untouched`: they bounce off, one clear sign). Make noise beside him and The Quiet One comes and strikes him: he turns `scared`, and each strike costs him about an eighth to a tenth of his health. Three warned attacks (quill line, cape around him, fan of pages with openings), each at least 0.8 s of warning. A player who understands it wins in 60 to 100 s; a player who doesn't gets one line after 15 s: "Books can't hurt him. Bring the noise to him." The Quiet One must stay able to reach him, and he must not flee from it for ever. Same dodge test as `test/unwritten-dodge.test.js`. `src/boss-mort.js` connects him |
| 6 | Balance | 40 bot games per chapter with the upgrades a player would own by then. Targets: chapter 1 40 to 45%, chapter 5 24%, falling steadily. Teach the bot to stay quiet, keep away from it, and lure it. Until session 4B's bot is merged, use your own small functions in your own file |

**Done when** The Quiet One can be followed and avoided with the sound off, and luring it is a real tactic: in chapter 4 at least a fifth of the damage to monsters comes from it in a run that lures. Known: loud and standing still cost 6.7 hits a minute against 5 hearts, check that this is fair. A room may never be unwinnable: a player who only stays quiet must still be able to finish chapter 1.

## Rules that hold everywhere
- Endless stays exactly as it is: replay (`scripts/qa/trace.mjs`) identical for all 76 existing rooms with the Book Courier.
- Mobile landscape, no new buttons, playable with the sound off, reduced motion respected. No new network calls. Saved keys are never renamed or reshaped.
- Every attack is warned and can be walked out of (react 0.4 s, walking only). Warnings are the loudest thing on screen; nothing covers the player.

## Tests
`npm run codemap`, `npm test`, read your own diff, one full `npm run qa` in the background, look at the screenshots, branch CI green. Known: on a slow machine the two "4x-throttled frame" checks also fail on the base; compare with the base on the same machine, never loosen them.

**Halfway check:** after about half the items, push and send the planner the SHA and what you saw in the screenshots, then keep working.

## Stop rule
Budget: 2 fix rounds or 270 min, whichever comes first. Hit it: stop, push what works, report what's left.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test, replay and QA counts; clear rate per chapter with the number of games; hits per minute from The Quiet One for a quiet, a loud and a luring player; Mort's fight length; what still reads badly; what the next stage must know; files touched; rework.
