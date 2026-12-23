You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: the fix round for v2.0

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need. Branch `claude/books-fixes` from the newest `origin/claude/books-200`. No push to main or books-200, no PR, no version bump. Two other sessions own the numbers in the books' wing rows (`src/story.js`, `src/book-*.js`) and the QA timing: don't touch those.

Testers and a reviewer are looking at the game right now. Your planner sends you their findings one by one; start with these:

1. **Title screen after everything is finished:** its Continue still reads "The Unwritten · chapter 5" on a save with all 35 chapters done. Make it match the shelf ("Play again: The Night Shift", `cont.again` in `src/book-menu.js`), and check a save in the middle, one that finished only the lost chapters, and a new player.
2. **The 2.0 notice (`NOTICE_ON` in `src/bookshelf.js`, still off):** switch it on in a scratch copy only and check that it shows once, never again after closing, never to somebody who starts fresh with 2.0 unless that was the design (see the status file), and that it fits at 667x331. Leave it off; fix what is wrong.

For every finding: reproduce it first; write a test that fails; fix; push; one line back. If it can't be reproduced, say so instead of guessing. Never widen a fix into a redesign. When you have nothing left, report and wait; your session gets more findings by message.

Tests: `npm run codemap`, `npm test`, replay identical unless the fix is about play (say which rooms), your own diff, CI green.
Report with send_message to the planner session that started you.
