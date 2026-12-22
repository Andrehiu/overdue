You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: books, stage 4A: the bookshelf, the open book and saves

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Then read "Rules for every stage" and "Balancing 35 chapters" in the plan: `git show origin/claude/affectionate-lovelace-3a52mz:docs/plans/books.md`.
Branch `claude/books-s4-menus` from `origin/claude/books-200`. Don't push to main or books-200, no PR. Version **1.35.0**.

**Three sessions work side by side.** Stay in your part; where you must touch a shared file, make the smallest edit and keep the logic in your own file.
| Session | Branch | Owns |
|---|---|---|
| 4A, menus and saves | `claude/books-s4-menus` | `screens.js`, `meta.js`, `story.js` (unlocking), `book-progress.js`, `books.js`, `art/shelf.js`, `index.html`, `game.css` |
| 4B, The Night Shift in play | `claude/books-s4-play` | new `boss-editor.js`, `torn-pages.js`; `scripts/` bot players |
| 5, The Sunken Stacks in play | `claude/books-s5-play` | new `mechanic-noise-tide.js`, `boss-inkmaw.js`; `mechanic-tide.js` |
Shared, small edits only: `main.js`, `render.js`, `bosses.js`, `chapters.js`, `story.js` wing data.
Merge `origin/claude/books-200` into your branch before your last checks (CODEMAP.md conflicts are normal: regenerate it).

## Build in this order, one commit and push each
| # | Item | Details that must be right |
|---|---|---|
| 1 | One book list | `src/books.js` is the source for names, rules and lists; `src/art/shelf.js` keeps drawing only. All seven books have art (`registerArt`): covers and chapter pictures of books 3 to 7 come from their art files |
| 2 | Unlocking by books | Use `openWings`, `isOpen`, `continueChapter`, `afterClear` from `book-progress.js` everywhere story mode asks "is this wing open" or "what is next". Clearing a chapter opens the next one in its book; finishing chapter 5 opens the next book. Books that aren't built yet show as "soon" |
| 3 | Old saves | Players jump from v1.31.0 straight to 2.0. Test real v1.31.0 saves: new player, mid Act I, wing 10 cleared, all 18 cleared, a backup code from v1.31.0. Nobody loses a wing, a fine, a renovation or a score. `books.opened` is taken once and survives reload, backup and restore |
| 4 | The shelf | Replaces the wing map, follows the contract at the top of `art/shelf.js`. Title: one-tap **Continue** to the next chapter; from the title a returning player starts it in at most two taps. A brand-new player sees one open book and one Start button |
| 5 | The open book | Five chapters, lost chapters as torn edges, the mechanic in one sentence, best result, Start. A lost chapter not found yet shows a hint: "Hidden in chapter 2. It comes out when it's loud." or "... when it's quiet." (from `torn-pages.js`, session 4B; use the table below until it is merged) |
| 6 | Ends and labels | End of run: "Next chapter"; after chapter 5 the book closes and the next opens. Pause and room banner: book, chapter, room. If `game.pageFound` (a wing number, set by 4B) is set, the end screen shows `drawLostCard` |
| 7 | Two small fixes | The room label no longer cuts names at 18 characters ("The Restricted Section" has 22; it must fit both phone sizes). The Codex pop-up no longer covers the game-over heading |
| 8 | 2.0 notice | `drawNotice` once for returning players, never for new ones; the "seen" flag goes inside the `books` field, not a new key. It replaces the 1.32 noise card. Keep it behind one constant that is on in `?debug=1` and off otherwise until v2.0.0, and make sure QA covers it on |
| 9 | Codex | Pages for torn pages and librarians per book, and monsters by book for the built books. Only if the time allows; else report it as left |
| 10 | Difficulty rule | Replace "every wing harder than the last" in `test/story-meta.test.js` with: every main chapter is harder than the one before it in its book, and each book ends harder than the last book did. Update that one line in CLAUDE.md too (the owner approved it) |

Lost chapters: chapter 1 to 5 of The Night Shift hide wings 3, 5, 6, 8, 9; loud, quiet, loud, quiet, loud. Chapters 1, 2, 4 of The Sunken Stacks hide 12, 14, 16; loud, quiet, loud.

State is never shown by colour alone. Everything fits a landscape iPhone (844x390 and 667x331) without scrolling, clear of the notch, and fills an iPad. The Hall of Fame and endless stay as easy to reach as today.

## Rules that hold everywhere
- Endless stays exactly as it is: replay (`scripts/qa/trace.mjs`) identical for every endless room, and for every story room your task doesn't change. Name the rooms that differ on purpose.
- Mobile landscape, no new buttons, playable with the sound off, reduced motion respected. No new network calls. Saved keys are never renamed or reshaped.
- Cosmetics never use the game's random numbers.

## Tests
`npm run codemap`, `npm test`, read your own diff, one full `npm run qa` in the background, look at the screenshots, branch CI green. Known: on a slow machine the two "4x-throttled frame" checks also fail on the base; compare with the base on the same machine, never loosen them.

**Halfway check:** after about half the items, push and send the planner the SHA and what you saw in the screenshots, then keep working.

## Stop rule
Budget: 2 fix rounds or 210 min, whichever comes first. Hit it: stop, push what works, report what's left. Push after every item.

## Report back (send_message to your parent planner session `session_014kswNkPim7gw48MMmaDYwY`; short tables)
SHA; test, replay and QA counts; taps from title to playing for a new and a returning player; which old saves were tested and how; screenshots looked at; what the next stage must know; files touched; rework.
