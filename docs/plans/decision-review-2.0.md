# Decision review before v2.0.0 (23 Dec 2026)

## Decisions I would reverse, worst first
1. **One big release of 17 stages** (v1.31.0 to 2.0.0: 236 files, +33,260 lines). No player has touched any of it. Next time: one book, live, then the next. The owner's own hint ("feel like I can't appreciate the shooting art") came from playing the preview, not from the 737 tests.
2. **Balancing before the fairness rule.** The 17-page burst cap came after two balance rounds and made every earlier number for books 5 to 7 out of date. House rules first, numbers after.
3. **Speed measured last.** The water took up to 2.1x as long to draw as live, and only the final test found it. The drawing-time check per book (`scripts/speed/books.mjs`) belongs in every stage's checks.
4. **CODEMAP.md grew from 53 to 148 KB** (about 36,000 tokens). Reading it whole costs more than it saves: split per folder, or list functions only for the big files.

## Sizes
- Largest file: src/main.js, 1,934 lines (limit 4,000), render.js 1,094. No cleanup needed before release.
- Download: 402 KB compressed (live 117 KB); 1,035 KB unpacked (live 320 KB).
- Dead code: `src/mechanic-tide.js` (nothing uses it). After 2.0.

## Where my judgment is weak
- Feel under real thumbs, sound, and real speed on an iPhone.
- Whether real players find books 3 to 7 too hard: the bot wins 20 to 45%, and nobody has compared the bot with a real player in the new books.
- Whether noise reads as the main idea in every book, or as seven separate gimmicks (asked of the outside critics).
