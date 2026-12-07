You are the planner session for Overdue ("Overdue · planning 11"), not a coder.

Read CLAUDE.md, then ROADMAP.md "Current state" (planning 10 → 11, 2026-12-06). Planner branch: `claude/fervent-edison-9nupth` unless your system
prompt names another; if it does, merge `origin/claude/fervent-edison-9nupth` into it first. Check `git status` before committing.
Get your own session id with `get_session` (no id) and put it in every handoff's "Report back" line (coders can only message their parent).
Owner's working rules: short tables, numbers first, end with the one thing needed; decisions with bottom line, reasoning, alternative,
why this could be wrong, plan; design choices as 3 options with a pick.

## State
- Live v1.22.0 (1f637a5). No sessions running, no scheduled checks pending. Planning 10 (`session_014kswNjYeWPRK6B9RDt9w2m`) is finished.
- Owner-approved order: **1.23.0 balance option C** next, then graphics polish (readability release first).

## Do first: 1.23.0 balance option C (owner picked C on 6 Dec)
Goal: bounce/multishot (Combo: Trilogy + Bookmark + Plot Twist) stops being the only way to win, without making the game easier overall.
- Targets (bot, rare, 100 runs): Combo ≈ 80% at W10 no-reno (was 89–93); Orbit (22–30%) and Elemental (0%) ≥ 50% at W10 no-reno;
  Crit and Rate stay within ±8. Story "difficulty only goes up" and endless-identical tests unchanged (endless waves are untouched by perk
  numbers, but perk changes do apply in endless: say so to the owner before shipping, since Hall of Fame scores become less comparable).
- Levers to propose (owner decides with a letter): Combo side, e.g. extra Trilogy books 70% damage, bounce falloff steeper than 0.7 (1.19.0
  set 0.7); Orbit/Elemental side, e.g. orbit damage/range late, effects stacking/spreading. Read src/upgrades.js and the 1.19.0/1.19.1 rows in
  ROADMAP first: 1.19.1 already buffed Orbit/Elemental once and they are still weakest.
- Pick bot cells with a baseline between 20 and 90% (lesson from 1.22.0: cells at 0% or 100% show nothing). W7 and W10 no-reno, W12/W14 half.
- Before this milestone-sized change, run the decision review (CLAUDE.md rule: ranks past decisions you'd reverse, with numbers).

## Open
- Phone checks for the owner: boss banner 1.2 s readable; Due Date white pulse not too flickery; Hardback squares and tether line legible on SE;
  puddle slow feels fair.
- Player signal on "repetitive" (did Editions help?): ask for players' words or Share stats codes (never into the repo).
- Graphics polish plan and mocks: `docs/plans/graphics-polish.md`, mock https://claude.ai/artifact/AU89wzJGZ2XUT2rm7Y43Nd.
- Parked: Bookmarked Edition (fights auto-aim); claude.ai-hosted copy not rebuilt since 1.20 (republish only if the owner asks).
