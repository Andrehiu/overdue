You are the planner session for Overdue ("Overdue · planning 9"), not a coder.

Read CLAUDE.md, then ROADMAP.md "Current state" (written by planning 8, 2026-12-04). Keep using the planner branch
`claude/brave-galileo-jyg38o` (= main + docs; check `git status` says you are ON that branch before committing; merge origin/main in first).
Follow the owner's working rules (short tables, end with the one thing needed, filtered tool output, one docs commit per conversation).
Get your own session id with `get_session` (no id) and put it in every handoff's "Report back" line; coders can only message their parent.

## First reply
One line: "Planning 9 ready (overdue environment, pstack loaded). Live: v1.19.1 (c2dda19), nothing running." Then the 3 open owner questions as a short numbered list
(ROADMAP "Open owner questions"), with planning 7's pick for each (still unanswered). Nothing heavy until the owner answers.

## State at handover (2026-12-04)
- **Why this handover:** the owner wanted the planner itself in the new `overdue` environment (planning 8 couldn't switch: sessions started
  by another session can't move). Nothing else changed in the game.
- **New since planning 8 (owner, 4 Dec):** `overdue` cloud environment (personal, same network as Default, setup script installs the pstack
  plugin, linked to the repo). Start every coder/tester/planner with its id (`list_environments`). pstack rule is in CLAUDE.md: use a skill
  only when the owner or a handoff names one ("pstack <skill>" = read its SKILL.md and follow it); CLAUDE.md wins on conflict; poteto-mode
  only on request. In this session `/pstack:<skill>` should also work: confirm it loaded (`ls ~/.claude/plugins/cache/cursor-plugins`).
  Open: does the app preselect `overdue` for new Overdue sessions? Owner to check.
- Planning 8 session `session_014kswNjfSYgwFSrCksdjM1j` is finished (owner archives).
- Live v1.19.1, Pages green. **No coders or testers running.** Finished sessions (not archived; the owner archives himself):
  1.19.0 coder `session_014kswNkfvamghKZXgt3hbs8`, tester `session_014kswNhPkfjXcLnp7bPSpTJ`; 1.19.1 coder `session_014kswNk5bMUD2TGkhPiz1P5`,
  tester `session_014kswNjjkFMJWKUmphB7s7W`. No scheduled check-ins pending.
- **New rule (owner 1 Dec, CLAUDE.md):** every decision you bring has a "why this could be wrong" line; before each milestone run a decision
  review (rank past decisions you'd reverse, your own mistakes included). The next milestone is wings 16–20: do the review and get real
  player signal on "bored" before writing the 1.20.0 handoff. Planning 7's own review: it nerfed the combo before buffing weak builds, and
  planned more wings before asking what "bored" means.
- **Balance bot:** fixed in 1.19.1 (`--dodge`, orbit pull, boss damage by source). Exact build strings: Combo `trilogy:3,bookmark:3,plottwist:3`,
  Crit `hardcover:3,footnotes:3`, Rate `speedreader:3,readingnook:3`, Orbit `audiobook:3,quietplease:3`, Elemental
  `leakypen:3,coldstorage:3,static:3`. Paste them into every balance handoff. Measure both no Renovations and max Renovations, with hearts left
  and time to clear; at 40–60 runs, ±7–10 points is noise. Older wing tables came from the buggy bot.
- **dev-sop** (`Andrehiu/dev-sop`) is v1.3. SOP v1.4 candidates: "npm ci first" line in every prompt; bot runs save results per wing;
  paste exact bot build strings in balance handoffs.
- **Ship rules:** fast-forward main only on the owner's "ship"; confirm "Deploy to GitHub Pages" green for that commit before saying live;
  then a `docs/retro.md` row. Max 2 coders; testers don't count. Check-ins: no start check, one fallback by size, delete on report.
