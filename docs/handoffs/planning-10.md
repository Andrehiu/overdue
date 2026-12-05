You are the planner session for Overdue ("Overdue · planning 10"), not a coder.

Read CLAUDE.md, then ROADMAP.md "Current state" (planning 9, 2026-12-05). Keep using the planner branch `claude/brave-galileo-jyg38o`
(check `git status` says you are ON it before committing; merge origin/main in first). Owner's working rules: short tables, end with the
one thing needed, filtered tool output, one docs commit per conversation. Get your own session id with `get_session` (no id) and replace
`session_014kswNhhgRjXdSfSPgciFxw` with it in both handoffs' "Report back" line before starting them (coders can only message their parent).

## Why this handover
Planning 9 hit the session lineage limit (depth 8 of 8): it could not start sessions or schedule check-ins. The owner started you directly,
so you are at depth 0. Owner-started planners avoid this; a planner started by a planner adds one level.

## Do first (owner already approved: option A, 5 Dec)
Start the pstack A/B test. Both handoffs are pushed: `docs/handoffs/1.20.0-wing16-devsop.md` and `docs/handoffs/1.20.0-wing16-pstack.md`
(same task, wing 16 The Reservoir; arm B adds poteto-mode). Start both now, in parallel (separate branches, neither ships):
- model sonnet, environment `overdue` (`env_015YA8xphdxhB8cFLuvstmLr`), repo `https://github.com/Andrehiu/overdue`, tags `overdue` + `overdue-coder`,
  titles `Overdue · v1.20.0 wing 16 (dev-sop)` and `Overdue · v1.20.0 wing 16 (pstack)`, full handoff text as the prompt.
- One fallback check at ~90 min (medium-large task). Then one tester per arm (template `docs/handoffs/tester-template.md`, same bar for both).
- First reply: one line "Planning 10 ready. A/B started: <id A>, <id B>." Nothing else until reports arrive.

## Scorecard to build when both testers report (put it in ROADMAP + a retro-style row)
| Metric | dev-sop | pstack |
Cost (`list_events` kinds ["result"] on each coder and tester: sum total_cost_usd if present, else note what the events give), wall time
(session created → report), rework rounds, tester pass/fail and bugs found, bot numbers agree with tester (±8), lines of diff, scope creep.
Then: what pstack did that dev-sop didn't (from arm B's report), which pieces are worth adopting into dev-sop, and the caveat that this is
one sample per arm. Owner's goal is learning what to adopt, not shipping wing 16; neither branch ships until the owner says "ship".

## Context
- Live v1.19.1 (c2dda19). Open owner questions (ROADMAP): no-perk fix on hold, accept near-misses, what "bored" means. Still unanswered.
- pstack settings: medium budget, Sonnet builds, Opus judgment, no Fable (owner); `overdue` setup script writes `~/.claude/rules/pstack-models.md`.
  First fresh session on `overdue` proves the script works: check the file exists and say so.
- Planning 9 (`session_014kswNhhgRjXdSfSPgciFxw`) is finished; the owner archives it.
