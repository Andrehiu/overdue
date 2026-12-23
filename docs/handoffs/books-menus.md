You are a coder session for OVERDUE! (design and art). Follow CLAUDE.md. Base `claude/next-210` (v2.1/2.2 work; NOT claude/books-200). Branch `claude/menus-style`. Never touch main, no PR, no version bump, start no sessions. Commits: no personal data.

# 2.2, part 1: one look for every screen (sample first)
Critics (menus 4/10): "Two games' worth of menus." The bookshelf, "Who works tonight?" and the new title (branch `claude/books-title-art`, logo and buttons in src/art/title.js; read it, don't edit it) are rounded, thick-outlined, warm. Pause, settings, shop, Codex, perk cards, doors, Hall of Fame, How to play and the end screens are small monospace text on near-black, with four type families.

**Step 1 (60 minutes): the style and one sample page for the owner's yes.**
- Write the style down in `docs/style-menus.md` (short: colours, button, panel, card, three text sizes with minimum 11 px on a phone, spacing, icons drawn by us instead of system emoji where they matter, focus ring, disabled state). Fonts: only what phones already have (the bookshelf's stack), no downloads, no network.
- Show it on real screens, before and after, at 844x390 and 667x331: (1) chapter cleared / book finished, with the librarian's portrait, fines large, three numbers, room for rewards; (2) shift over, with a portrait of what stopped you ("Stopped by: ..." is being added on 2.0 now); (3) the perk choice with three cards; (4) pause with settings; (5) Renovations.
- One page `docs/plans/previews/menus.html` (self-contained, before/after, phone-readable), published as a private artifact if you can. For the perk card give 3 options A/B/C with your pick, the rest is one design.
Report to "@parent" (max 200 words) with link and SHA, then wait.

**Step 2 (after the owner's yes, in this same session): build it on every screen.** CSS first, same HTML, same ids, same tap areas or larger, same words, same gamepad focus order; paper-card metaphor stays. All QA areas for menus pass, contrast at least 4.5:1, no saved-data change. Cards keep the rule "just the gain" and never show internal units.
