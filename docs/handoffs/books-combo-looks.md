You are a coder session for OVERDUE! (art). Follow CLAUDE.md. Base `claude/books-200`, branch `claude/books-combo-looks`. Never touch main, no PR, no version bump, start no sessions. Commits: no personal data.

# Two perks together must look like two perks
Owner, 23 Dec: "when you merge 2 perks together the resulting seems to just be the first one". True: `leadLook()` in src/art/looks.js picks ONE build (highest level, on a tie the first taken) and everything else is invisible. The ten Collected Works in src/upgrades.js (kind `combo`) have no look, and their cards show no picture (`cardLook()` returns null).

1. **The ten combos each get their own thrown book and hit**, clearly made of BOTH perks: shape from one, material, tail or tip from the other, so either parent can be named from a picture, and the combo's own effect shows in the hit (e.g. Conductive Ink: a zigzag bolt dripping ink, zaps leave blots; Unreliable Narrator: a masked book that splits into two different halves; Inky Paws: the cat leaves ink prints). From the moment the combo is taken. Its parents' level still shows (level 3 = bigger, richer).
2. **Two strong perks without a combo card:** the lead look stays, and the second-highest perk (level 2 or more) adds one small accent of its own to the book: its tail or tip. Never more than two perks on one book.
3. **At 3/3 the costume stays the lead perk's**, plus one prop of the second (a combo's costume = both props). Must fit all five librarians (`costumeFit()`); hands, face and heart stay clear.
4. **Combo cards show the combined book** through `cardLook()`; keep its return shape so the card code (src/card-loops.js; the cards are being redesigned on `claude/menus-style`) needs no other change. Don't edit src/screens.js, src/menus.css or card styles.
5. **Which one leads for a combo with several owned?** The combo taken last. Pure rule with unit tests, extending `leadLook()` without changing results for owners of a single perk.

Limits: same shape language (ink blobs, zap zigzags, crit blades and so on), no enemy colours, warnings stay the loudest thing. Cached sprites; 100 books in flight cost at most 10% more than today's most expensive single look (measure before and after). Drawing only: replay identical, no seeded random numbers used, hitboxes unchanged. Endless gets it too (pictures only).

**First, within 45 minutes:** one page `docs/plans/previews/combo-looks.html` (self-contained, private artifact if you can) with all ten combos beside their two parents, at true size and 3x, thrown and hitting; for Conductive Ink and Unreliable Narrator give A/B/C ways to mix, with your pick. Send the link to "@parent", then go on building with your pick without waiting.
Done when: unit tests, npm test, codemap, looks QA areas pass; film strips of three combos in a packed room looked at by you. Budget 150 minutes. Report to "@parent" (max 200 words).
