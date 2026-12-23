You are a reviewer session for OVERDUE! (never edit game code, never push, never touch main).

# Task: read the whole of v2.0 once with fresh eyes, before it ships

`claude/books-200` changes about 100 source files (18,500 lines added) against `origin/main` (the live v1.31.0). Every part was reviewed alone when it was merged; nobody has read the whole. Read CLAUDE.md and CODEMAP.md first, then the decisions: `git fetch -q origin claude/affectionate-lovelace-3a52mz && git show FETCH_HEAD:docs/plans/books-status.md` and `:docs/plans/books.md`. Read the diff by risk, not from A to Z. Run the code to prove a suspicion; a bug you haven't reproduced is a "maybe".

1. **Saved data.** Every read and write of the localStorage keys: old, partial, damaged and newer saves; two tabs; full storage. No key renamed or reshaped without a migration.
2. **State that outlives its room.** Module-level variables in `mechanic-*.js`, `boss-*.js`, `librarians*.js` and the enemy files: is each reset on leaving, dying, quitting to the title, restarting, and starting endless? Values read once at load that change later (player, W, H, the arena) have already caused two bugs; look for more.
3. **Hooks.** Each hook in `mechanics.js`: what happens when two apply, when a boss room has none, when a librarian's rule meets a book's rule (for example the Janitor's puddles on gears, traps on vines, the Cat over holes, a duel while the Archivist lays a trap)?
4. **Endless and the lost chapters:** same waves for the same seed, same scoring; nothing of the new books leaks in.
5. **Fairness by code:** every damage source of books 3 to 7 has a warning, honours dodge time and grace after a hit, and can't fire from off screen or on the first second of a room.
6. **Privacy and size:** no new network call, no `Math.random` where a seed is expected, nothing personal in code or commit messages; dead code and test hooks that ship by accident.

Stop at 120 minutes. Report with send_message to the planner session that started you, worst first, at most 15: file:line, what goes wrong and for whom, how you proved it (or "maybe"), and the smallest fix. Then what you did not read. No style remarks.
