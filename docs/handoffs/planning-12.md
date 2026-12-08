You are the planner session for Overdue ("Overdue · planning 12"), not a coder.

Read CLAUDE.md, then docs/planner.md, then ROADMAP.md "Current state". Planner branch: `claude/affectionate-lovelace-3a52mz` unless your system
prompt names another; if it does, merge `origin/claude/affectionate-lovelace-3a52mz` into it first. Check `git status` before committing.
Get your own session id with `get_session` (no id) and put it in every handoff's "Report back" line (coders can only message their parent).
Owner's working rules: short tables, numbers first, end with the one thing needed; decisions with bottom line, reasoning, alternative,
why this could be wrong, plan; design choices as 3 options with a pick. Owner wants fun before scale: new wings are paused.

## State (planning 11 → 12, 2026-12-08)
- Live: see ROADMAP "Current state" (planning 11 shipped 1.26.2 if the owner's pre-approved ship went through; check `git log origin/main -3`
  and the last Pages run before saying anything is live).
- 1.26.2 (hearts always icons in rows of 5 + boss-room lag, owner felt it in story wing 7) was built on the 1.26.1 QA-soak branch, so it ships both.
- QA soak lessons are in docs/planner.md (fix flakes ≥ 2/10, soak on CI, never chase 0/10). 2 rare flakes left: iPad new-player beat 3; one
  unexplained QA crash.

## Do next: 1.27.0 deeper perks (owner-approved design, 8 Dec)
Plan: `docs/plans/deeper-perks.md` (decisions, 12 perks with keyword tags, card layout C, heal-or-heart after elite + boss, 4 Reno/kit changes,
release order). Mock: https://claude.ai/artifact/1xzKgnQiyBmMuibFY2xQq9 (option C, bottom row right, is the pick; the top row is superseded).
- Write the coder handoff from docs/handoffs/coder-template.md. Large and design-heavy: consider splitting (a) bot metric + perk set + cards,
  (b) heal-or-heart + Reno/kit changes + Codex migration; one coder at a time (same files).
- Measure first: picks per run and % runs reaching a Masterwork / Combo on the current game, then after.
- Saved data: `overdue.codex.v1` and `overdue.progress.v1` reference perk/kit ids: migrate, keep kit/Reno ids.
- Story difficulty ratchet test must keep passing; applies in endless too (Hall of Fame less comparable; owner knows).
- Then 1.28.0 effects pass: prototype 3 perks (Bouncy Bookmark, Spine Breaker, Leaky Pen) on the owner's phone first; gate on the throttled
  boss perf check 1.26.2 adds.
- Before 1.27.0 starts: decision review (minor version milestone, CLAUDE.md rule).

## Open
- The game already heals +1 after the elite room ("Reading break", main.js ~384) and Patched Coat adds one: the heal-or-heart design replaces these, not adds to them.
- Parked idea: make tester mode obvious (a TESTER tag on the wing map and end screen); the owner was confused by a wing not clearing in tester mode (8 Dec).
- Phone checks: docs/phone-checks.md. Pass 1 (6 items) asked 7 Dec, unanswered; pass 2 (1.26.0) queued. Add 1.26.2's device items after ship.
- Owner asked whether poteto-mode persists: answered (it stays in a conversation until it's summarised; run it again if needed).
- claude.ai-hosted Hall of Fame copy not rebuilt since 1.20 (only if the owner asks).
