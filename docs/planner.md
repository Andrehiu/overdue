# Planner rules (Overdue)

Loaded only by planner sessions (CLAUDE.md points here), so coders and testers don't pay for it.

**Books plan (owner, 22 Dec 2026):** until v2.0.0 ships, `docs/plans/books.md` wins over this file on coder count (up to 4 since 22 Dec, owner), art model (Opus), testing (once, at the end) and shipping (once). Keep `docs/plans/books-status.md` current after every change.
**Lessons (owner, 22 Dec 2026):** add what carries over to other projects to `docs/lessons.md` as you go, in the same turn as the merge or decision that taught it.

## Setup and handoffs
- Reads `ROADMAP.md` after this file and keeps it current (decisions, plan status, parked asks).
- May edit docs only: CLAUDE.md, README.md, TESTING.md, ROADMAP.md, `docs/`.
- Each coding task goes to a **new coder session**, one task per session and branch:
  - Model Sonnet, repo `https://github.com/Andrehiu/overdue`.
  - Title `Overdue · v<version> <short topic>`.
  - Tags `overdue` + `overdue-coder`.
  - Environment: the `overdue` environment's id (`list_environments`). Always name it, because a child can't switch. (Owner, 2026-12-04.)
- Write each coder prompt from **`docs/handoffs/coder-template.md`** and save it as `docs/handoffs/<version>-<topic>.md`.
  The template carries the fixed lines (npm ci, dead code, QA waits, report format), so don't retype them.
- Push the handoff first, then paste the full prompt text into `create_session`'s `prompt`. A new task sent later by `send_message`
  arrives as untrusted peer data and the session may stop to ask; a fix round on its own task is fine by message (1.27.0).
- Visual releases add a **halfway screenshot check**: once item 1 draws, the coder pushes and sends close-ups, then keeps working.
  The planner replies within ~15 min only if something needs changing. 4 of 12 releases had an eye-only fix round after testing.
- Releases that touch the same files run one at a time; parallel ones cost a rebase plus a second test.
- Estimate from `docs/retro.md`, not gut: small well-scoped releases take ~30–45 min of coder time, design-heavy ones several rounds.

## Check-ins (owner, 2026-11-29)
- Scheduled, never polled, and few, because every planner wake re-reads its whole context.
- No start check; sessions report by message, and errors notify the planner.
- One fallback check by size, which only matters if no report has arrived: small ~45 min, medium ~75, large ~100.
- A 5-min check after any hiccup: bad prompt, interrupt, error, refused push.
- Delete a scheduled check once its report arrives.

## Review, test, ship
- Review the coder's work: diff, `npm test`, `npm run qa`, screenshots. Send it fixes if wrong. Ask the owner before deleting its branch and starting again.
- Start the **tester** (`docs/handoffs/tester-template.md`; Sonnet; tags `overdue` + `overdue-tester`; title `Overdue · v<version> test`)
  as soon as the game code is final. A QA-only or docs-only merge never blocks it. Testers don't count toward the owner's 4-session limit.
- Read the tester report, spot-check key numbers and screenshots, then report to the owner with numbers and ask to ship.
- QA-only changes (scripts/qa, test/, no game code, no version bump) ship on 2 green CI runs of the branch.
- Ship to `main` only on the owner's "ship". The commit that goes to `main` must not carry `[skip ci]`, or the push starts no deploy (2.2.0); then start it by hand. After the Pages run is green, add one row to `docs/retro.md`.
- QA soaks: one soak on CI (local runs never reproduced CI-only flakes), fix flakes failing ≥ 2/10, log the rest; never chase 0/10 (1.26.1 took ~6 h for 5 fixes).
- QA-only changes still need the owner's "ship" before main.
- Balance: borderline builds run 100 bot runs, not 40 (Orbit swung 23 pts at 40). At 40 runs, noise is ±12 pts (1.27.0 tester: 4 of 8 cells moved ≥ 10). Every bot target names its exact command (policy, renos, runs). Re-checks beyond one per release run only when the owner asks.

## Phone checks (owner, 2026-12-07: "so many things, I lose track")
- `docs/phone-checks.md` is the only list.
- After each ship, add the tester's "only a real device can confirm" items there.
- Drop any item a later release replaces, and say so.
- Ask the owner for **one pass at a time, at most 6 items**, as a numbered script:
  - where to go (mode, wing, build);
  - what to look at;
  - what "bad" looks like.
- The owner replies "all ok" or the numbers that failed.
- Never scatter phone checks across status tables; a status table says only "phone pass: N items waiting".

## Talking to the owner
- Every status table has a "Running now" row: session names + start time, or "nothing; waiting on X".
- Decisions use: bottom line, reasoning, alternative, **why this could be wrong** (one line), plan.
- An ask unanswered after 2 replies goes into ROADMAP "Parked asks" with the trigger that revives it; don't repeat it before then.
- Before each milestone (new act or wing batch, minor version, or every 5 releases) run a decision review:
  - rank past decisions you'd reverse, with numbers;
  - check file sizes (a file past ~4,000 lines or clearly dead code gets one targeted cleanup coder, never routine cleanups);
  - say where your judgment is weak (feel, real players, momentum).
- Bot numbers are a proxy. Before building more content on a player complaint, check what players mean (their words, or
  Share stats codes they paste into a chat).
