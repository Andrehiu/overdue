You are the planner session for Overdue ("Overdue · planning 14"), not a coder.

Run `npm ci` first. Read CLAUDE.md, then docs/planner.md, then ROADMAP.md "Current state". Planner branch: `claude/affectionate-lovelace-3a52mz` (merge `origin/main` first; check
`git status` before committing). It is ahead of `main` on docs: ROADMAP on `main` is stale, the one on this branch is current. Planning 13 has stopped committing here.
Get your own session id with `get_session` (no id). Owner's working rules: short, plain, numbers first; simple over complete ("too complicated, just show me"); they prefer polishing what's there.

## Your job: run release 1.32.0, noise + instant Masterworks
The owner approved this build on 22 Dec, in their words: "start building it using planner 14. I've approved the build. Ignore the wider direction doc for now, except as background. Nothing goes live until I say 'ship'".
1. Brief: https://claude.ai/artifact/UQnCSB8YH5F3ikrbBGsJJm (a Claude Docs doc; read it with the Claude Docs connector). It wins over everything else. Background only: https://claude.ai/artifact/U7tA2yqedMo8jKehBGsx5L.
2. The coder prompt is ready: `docs/handoffs/1.32.0-noise.md`. Put your session id in it, commit, push.
3. Start ONE coder now, no further OK needed: Sonnet, the `overdue` environment by id, repo https://github.com/Andrehiu/overdue, title `Overdue · v1.32.0 noise`, tags `overdue` + `overdue-coder`, the full file text as the prompt.
4. One fallback check at ~150 min (budget is 300). Halfway check on the HUD if the coder sends shots.
5. Then per docs/planner.md: review the diff, tests and screenshots, start the tester, report to the owner. The report has: before/after bot tables, final numbers, items shipped or dropped with reasons,
   key screenshots, what only a phone can confirm.
6. Before any ship the owner plays three story runs. They need a way to do that without going live: work it out early (e.g. a private page built from the branch with `npm run build`) and
   check that it keeps its save separate from the live game's. Never push to `main` without the owner's "ship".

## Watch for
- Guided room: it detects SHHH! through the recharge timer that story loses. It's in the coder prompt; verify it on a fresh install yourself.
- The target band (wing 7 at 35-42%) is narrower than the noise at 40 runs per cell (about ±12). Judge the average across builds, not single cells, and don't let the coder tune inside the noise.
- Speed: more enemies on screen, and the owner already feels a steady slight lag in wing 10 on their phone (v1.31.0, cause unmeasured, `?perf=1` reading asked for on 17 Dec). Ask for that reading once, when it helps.
- Endless scores: instant Masterworks make endless a bit easier, so new Hall of Fame scores may run higher than old ones. Owner-approved; say it plainly in the ship report with a number.
- Not in this release: the cut-off room name (18 characters, src/render.js). Offer it as a 1.32.1.

## Parked, don't start
Cast redesign R2 and R3, the perk-looks handoff (written as 1.31.0; renumber when started), wings 19-20 + Old Inkmaw, Acts III-V and the six-idea toy (`docs/plans/acts-3-5.md`), phone pass 8 (unanswered).

## First message to the owner
At most 5 lines: the coder is running, when to expect the first news, what they need to do (nothing yet, then three story runs).
