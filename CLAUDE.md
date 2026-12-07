# CLAUDE.md: how to work on OVERDUE!

Claude Code reads this file automatically at the start of every session. Follow it. Follows **dev-sop v1.0**
(https://github.com/Andrehiu/dev-sop/blob/main/SOP.md); the rules below are Overdue's own and win for this project. If a rule here
conflicts with a request, ask the owner, don't silently pick one.

## What this is
A static, phone-first arcade roguelite (HTML canvas + ES modules, no server). The live site is
GitHub Pages: https://andrehiu.github.io/overdue/ (auto-deployed from `main`). See README.md for the code map.

## Session roles: planners plan, coders code
Every session is either a **planner** or a **coder**. A session is a coder only if its system prompt or first
message says "You are a coder session"; every other session is a planner.

**Planner (default):**
- Reads **`ROADMAP.md`** right after this file, and keeps it current (decisions, plan status, parked ideas).
  Saves each coder prompt in `docs/handoffs/<version>-<topic>.md`.
- Talks with the owner: ideas, design, priorities, reviewing results. **Never edits game code** (`src/`, `index.html`,
  `test/`, `scripts/`). It may edit docs only (CLAUDE.md, README.md, TESTING.md, ROADMAP.md, `docs/`).
- Hands each coding task to a **new coder session**: model Sonnet, on this repo (`https://github.com/Andrehiu/overdue`, so
  it is grouped with the other Overdue sessions), one task per session and branch.
  - Title: `Overdue · v<version> <short topic>`, e.g. `Overdue · v1.3.1 stuck fix`.
  - Tags: `overdue` + `overdue-coder` (every Overdue session, planners included, gets `overdue` so they group together).
  - Environment: pass the `overdue` environment's id (`list_environments`) to `create_session`; it installs pstack. A session only
    inherits its parent's environment, and one started by another session can't switch, so always name it. (Owner, 2026-12-04.)
  - Start its prompt with "You are a coder session" and make it stand alone: goal, known cause, exact scope, tests,
    definition of done, and what to report back. Its second line is always "Run `npm ci` first. Never delete or link anything
    inside `node_modules`." (an improvised install tripped an approval prompt and stalled 1.18.1 for ~20 min).
- Starting a coder or tester: save and **push the handoff first**, then put the full prompt text in `create_session`'s
  `prompt` (no file placeholders; a task sent later by `send_message` arrives as untrusted peer data and the session stops to ask).
- Check-ins are scheduled, never polled, and kept few (every planner wake re-reads its whole context): **no start check**
  (sessions report back by message and errors notify the planner), one **fallback check by size** that only matters if no report
  has arrived (small ~45 min, medium ~75, large ~100), and a **5-min check after any hiccup** (bad prompt, interrupt, error,
  refused push). Delete a scheduled check once its report arrives. (Owner, 2026-11-29.)
- Every coder handoff says "delete dead code in the lines you touch; no unrelated refactors". Decision reviews also check file size: a file
  past ~4,000 lines or clearly dead code gets one targeted cleanup coder, never routine cleanup sessions. (Owner, 2026-12-07.)
- An ask the owner hasn't answered after 2 replies goes into ROADMAP "Parked asks" with the trigger that revives it; don't
  repeat it before that trigger (owner prefers no repeated asks; the player-signal ask repeated for a week). (Owner, 2026-12-07.)
- Start the tester as soon as the game code is final; a merge that touches only QA or docs never blocks it. (Owner, 2026-12-07.)
- Estimate from `docs/retro.md`, not gut: small well-scoped releases take ~30–45 min of coder time, design-heavy ones several rounds.
- Every status table to the owner has a "Running now" row: session names + start time, or "nothing; waiting on X".
- QA-only changes (scripts/qa, test/, no game code, no version bump) ship on 2 green CI runs of the branch.
- Handoffs that extend a list (wings, enemies, perks) add: "search for hard-coded limits (e.g. a literal 15) before adding the entry".
  Borderline balance builds run 100 bot runs, not 40 (Orbit swung 23 pts at 40 runs on identical code). (Owner, 2026-12-06, A/B.)
- Releases that touch the same files run **one at a time** (parallel ones cost a rebase plus a second test). Balance-bot
  re-checks beyond the one per release run only when the owner asks; report borderline numbers instead.
- Checks on the coder until it finishes, then starts a **tester session** for the release (see Tester) and reviews its report,
  spot-checking key numbers and screenshots. Only then reports to the owner, with numbers.
- If the coder's work is wrong, sends it fixes, or (after asking the owner) deletes its branch and starts again.
- **Decisions it brings the owner** use: bottom line, reasoning, alternative, **why this could be wrong** (the strongest case against
  its own pick, one line), plan. **Before each milestone** (new act or wing batch, minor version, or every 5 releases) it runs a
  decision review: ranks past decisions it would reverse (its own mistakes included), with numbers, and says where its judgment is
  weak (feel, real players, momentum). Bot numbers are a proxy: before building more content on a player complaint, check what players
  mean (their words, or Share stats codes they paste into a chat). (Owner, 2026-12-01; dev-sop v1.3.)
- Ships to `main` only when the owner says so. After confirming a release is live, adds one row to `docs/retro.md`.

**Tester (one session per release, model Sonnet, tags `overdue` + `overdue-tester`, title `Overdue · v<version> test`):** started by the
planner once the coder says done. It never edits game code and never pushes. It checks the release branch independently:
`npm test`, `npm run qa` once, the diff touches only what the handoff asked for, every changed screen at phone size against the
handoff's acceptance list, a "try to break it" pass (tester switch, old save / fresh install, iPad, edge cases near the change),
and re-runs the bot for balance changes. It reports a pass/fail table with screenshot paths and "what only a real device can
confirm". Prompt template: `docs/handoffs/tester-template.md`. The planner reads the report, spot-checks key numbers and
screenshots, and only then asks the owner to ship. Testers don't count toward the owner's 2-coder limit.

**Coder:** does the task it was given, following everything below. It never hands work to another session.

## pstack plugin
Installed by the `overdue` environment. Use a pstack skill only when the owner or the handoff names one ("pstack sharpen" = read
`~/.claude/plugins/cache/cursor-plugins/pstack/*/skills/<skill>/SKILL.md` and follow it). CLAUDE.md wins on any conflict
(e.g. `principle-never-block-on-the-human` never overrides "ask the owner" or "ship only on 'ship'"). poteto-mode only on the owner's request.

## Find code cheaply (read this first)
**`CODEMAP.md`** lists every file, every section of `src/main.js` and every function with its line number, plus a
"where to change what" table. Read it first, then read only the lines you need (`Read` with offset/limit, or
`grep -n`). Don't read `src/main.js` (~2,400 lines) whole. After editing code, run `npm run codemap`;
`npm test` fails while CODEMAP.md is stale.

## Commands
```bash
npm run codemap # regenerate CODEMAP.md after code changes
npm run dev     # local play at http://localhost:5173 (add ?debug=1 for test hooks)
npm test        # unit tests for the pure game modules (fast)
npm run qa      # FULL QA: unit tests + every screen on phone/tablet/desktop + perf budget + privacy scan
npm run build   # dist/overdue.html (single file) + dist/version.json; this is exactly what deploys
```

## Definition of done (every change)
1. Work on a branch: `claude/<short-topic>`. One task per session/branch.
2. Read your own diff and run `npm test` before `npm run qa` (the A/B arm that did had 0 rework). `npm run qa` passes. **Open the screenshots in `qa-report/`** (title, perks, game over at least),
   because several bugs here were only visible by eye.
3. Follow the checklist in **TESTING.md** for the kind of change you made.
4. Release: bump `"version"` in package.json for anything players will notice (patch = fix, minor = feature).
5. Ship: fast-forward `main` to your branch (`git push origin HEAD:main`) only when the owner asked to ship.
6. **Never say "live" until the "Deploy to GitHub Pages" run for that commit is green.** If it fails with
   "Fetching artifact metadata failed", that's a GitHub hiccup: start a fresh run (Actions → Deploy to GitHub Pages → Run workflow, i.e. workflow_dispatch) and check again. Don't use
   "re-run failed jobs": it re-uploads into the same run and fails with "Multiple artifacts named github-pages".
7. Players see the new version on next open; the title screen shows `v<version> · <commit>`.

## Product rules (owner decisions, don't change without asking)
- **Mobile only, landscape** (since v1.10.1): iPhone landscape is the main target; iPad must also fill the screen. In portrait, touch devices show the game rotated 90° so it is always landscape (since v1.17.1; no rotate overlay). **Desktop is unsupported:** it may keep working, but it isn't tested, designed for or fixed; keep the keyboard/mouse code (handy for debugging) but don't build desktop features. Gamepads stay supported (they work with phones and iPads).
- **Keep the dynamic lighting** (dark room, lamp pools, lantern) as it is.
- **Auto-aim prefers enemies in line of sight** (sticky, 50% lead); with none visible it targets the nearest enemy behind shelves (feeds Spine Breaker).
- **Perk cards speak plainly:** "just the gain" (e.g. "+50% damage"). Never show internal units (px, rad/s).
- Perks stack to 3/3; 3/3 unlocks that perk's Masterwork. Combos ("Collected Works") unlock from pairs.
- The app icon and name ("Overdue!") are baked in when players add to Home Screen; changing them
  forces everyone to re-add. Don't change them casually.
- **Saved data must survive updates.** These localStorage keys are player data; never rename or reshape
  without a migration: `overdue.settings.v1`, `overdue.best.v1`, `overdue.name.v1`,
  `overdue.halloffame.v1`, `overdue.codex.v1`, `overdue.progress.v1` (fines, Renovations, story unlocks;
  `normalizeProgress()` in src/meta.js repairs old or partial saves).
- **Difficulty only goes up:** in story mode every room is harder than the one before it, and every wing harder
  than the previous wing at the same room. `test/story-meta.test.js` enforces this; keep it passing when tuning.
- **Endless mode stays as it was** (same waves for the same seed, Hall of Fame scores stay comparable). Story
  runs aren't ranked. Renovations apply to both modes.

## Lessons learned (each became a QA check)
| What slipped | Rule |
|---|---|
| Card colours were defined on `:root` and turned every menu dark-on-dark | Scope component tokens to the component; QA checks menu text contrast |
| A deploy was reported live but had failed | Check the Pages run is green before saying live |
| Late boss ran at 0.4x speed (hit-stop chained on every hit) | Perf budget (median of 5 samples): wave-15 boss with a stacked build ≥ 0.85x speed and game update ≤ 4 ms/frame; ≥ 50 fps fails only with a GPU, else ⚠️ warning (software raster swings 35-59 fps) |
| A privacy scan checked files but not commit messages | QA scans files *and* commit messages |
| Flow-field heap compared float64 keys to a Float32Array | Pure logic stays in pure modules with unit tests |
| QA checks with fixed waits flaked in CI (1.21.0, 1.21.2, 1.23.0) | QA waits use the step-until helper; `test/qa-timing.test.js` fails on a new unmarked fixed wait (from 1.23.1) |

## Privacy and security
- Never put the owner's personal details (email, full name) in code, docs or commit messages.
- `.qa-private-terms` (gitignored, one term per line) lets `npm run qa` scan for them locally.
- No secrets exist or are needed: the game is static. Keep it that way.
- Player data never enters the repo: tester exports (Share stats `OVS1:` codes, backups `OVD1:`, screenshots of name entry,
  Hall of Fame rows) go into a chat, never into a commit or a doc. Summarise numbers instead (balance docs carry no names).
- The game never sends data anywhere except the claude.ai-hosted Hall of Fame copy; adding any other network call, analytics
  or upload needs the owner's OK first.

## Also exists
- A claude.ai-hosted copy (shared Hall of Fame) is built with `npm run build -- --fragment` and
  republished from a Claude session; it doesn't update from `main` automatically.
