# Retro

One row per release, added by the planner when it confirms the release is live (dev-sop v1.0). A problem in 2 rows (any
project) becomes a one-line SOP proposal for the owner.

| Version | Date | Sessions (cost) | Planner wakes | Rework rounds | What slipped | Proposed fix |
|---|---|---|---|---|---|---|
| 1.21.1 + 1.21.2 | 2026-12-06 | 2 coders, 2 testers (lean) | ~4 | 1 each (ring dim under light overlay → draw order; banner QA counted steps vs hit-stop) | Shipped together (1.21.2 built on 1.21.1, same files) in one push; endless-wave-4 QA flake existed on main too and was fixed in 1.21.2 | Chain small same-file releases on the previous branch and ship together |
| 1.21.0 | 2026-12-06 | 1 coder, 1 tester | ~4 | 1 (surcharge +40% → +20%, one re-run) | Editions at +40% made rooms easier for the bot (Rate W10 +17); owner shipped before the tester reported (tester then passed it); 1 flaky QA check (Overdue timing vs hit-stop) | QA checks step until a state flips, not fixed game-time margins |
| 1.20.0 (A/B; arm B live 6 Dec) | 2026-12-05 | 2 coders ($1.01 dev-sop, $1.60 pstack), 2 testers ($0.55, $0.67) | 5 | A: 5 QA fixes + 1 dial trial; B: 0 | Orbit W15 78 vs 55 on identical code (40 runs); A spent a dial trial chasing it | Borderline builds: 100 runs or same-seed paired comparison; coders read own diff + `npm test` before QA |
| 1.19.1 | 2026-12-01 | 1 coder (3 rounds), 1 tester | ~6 | 1 extra round (boss chill) | All earlier balance used a bot that never dodged rings and kited orbit builds; coder used wrong Crit/Rate force strings; Orbit W7 72 (coder) vs 57 (tester) | Handoffs paste exact force strings; bot fixes kept; borderline numbers reported, not re-run |
| 1.19.0 | 2026-12-01 | 1 coder (2 rounds + fix), 1 tester | ~8 | 1 fix round (0.6 → 0.7, Tome) | Bot at max Renos saturated (clear % blind to the nerf); 0.6 over-nerfed; falloff hit the Tome Masterwork; container restart stalled coder ~6 h | Balance bots measure no-Reno too, plus hearts/time; decisions carry "why this could be wrong" + milestone review (SOP 1.3) |
| 1.18.1 | 2026-11-30 | 1 coder, 1 tester (lean) | ~6 | 0 | Coder improvised an install (rm in node_modules + npm install), tripped an approval prompt, stalled ~20 min; no start check to catch it | Every coder/tester prompt starts with "Run `npm ci` first" (done) |
| 1.18.0 | 2026-11-29 | 1 coder (~$2.85), 1 tester | ~6 | 1 rebase + new branch (force push refused) | Ran in parallel with 1.17.1 → rebase, second test; tester's fallback check fired after its report | One release at a time (done, SOP 1.0); delete fallback check on report (done) |
| 1.17.1 | 2026-11-29 | 1 coder, 1 tester | ~9 | 1 bot re-check (720 runs) | Start checks on every session (all found it working); islands rooms walkable share was worse on real grids (35%) than planner's 32×18 measure (48%) | No start checks (done, SOP 1.0); planner measures on real story grid sizes |
