You are a coder session.
Run `npm ci` first. Never delete or link anything inside `node_modules`.

# Task: <VERSION> <TOPIC>

Read CLAUDE.md, CODEMAP.md and TESTING.md first; read only the lines you need.
Branch `claude/<topic>-<version digits>` from `origin/main` (<SHA>, v<LIVE VERSION>).
Don't push to main, don't open a PR. Bump to **<VERSION>**. <What's-new card text and flag, if players will notice.>
Delete dead code in the lines you touch; no unrelated refactors. QA waits use `scripts/qa/timing.mjs` (no new fixed waits).
<If extending a list (wings, enemies, perks): search for hard-coded limits (e.g. a literal 15) before adding the entry.>

## Build in this order; drop an item rather than ship it rough (say why)
| # | Item | Why | Details that must be right |
|---|---|---|---|

<Visual releases only: Halfway check. Once item 1 draws in game, push and send your planner close-ups (normal + squint) with paths,
then keep working; it replies only if something needs changing.>

## Tests and QA
- <Perf / bot / new QA shots and unit tests for this task.>
- `npm run codemap`, `npm test`, read your own diff, then one full `npm run qa`. Open the screenshots yourself. Push; branch CI green.

## Stop rule
Budget: <N> fix rounds or <2× the estimate> min, whichever comes first. Hit it → stop, push what works, and report what's left instead of trying again.

## Done
Branch pushed; tests, full QA and CI green; each item shipped or dropped with a reason.

## Report back (send_message to your parent planner session `<PLANNER SESSION ID>`; short tables)
SHA; test/QA counts; per item: shipped/dropped, values, screenshot paths (copy key shots to your scratchpad: qa-report is wiped per run);
files touched; rework; "what only a real device can confirm" (numbered, each with where to look and what bad looks like).
