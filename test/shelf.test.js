// The bookshelf art (src/art/shelf.js): every draw function runs for every state on a stub canvas; layouts fit and tap targets are big enough.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
const { calls, ctx, reset } = stubCanvas();
const S = await import('../src/art/shelf.js');
const { WINGS } = await import('../src/story.js');
const { isEnemyHue } = await import('../src/palette.js');
const { BOOK_ART } = await import('../src/book-art.js');

const NOTCH = { l: 47, r: 47, t: 0, b: 21 };
const SCREENS = [[844, 390, NOTCH], [844, 390, {}], [667, 331, {}], [667, 375, {}], [750, 342, NOTCH], [932, 430, { l: 59, r: 59, t: 0, b: 21 }], [1180, 820, {}], [1024, 768, { l: 0, r: 0, t: 24, b: 20 }]];
const model = (states, extra) => ({ fines: 12345, books: S.BOOKS.map((b, i) => ({ id: b.id, state: states[i % states.length], done: 2, total: 5 })), cont: { chapter: 3, name: 'Lantern Harbour' }, msg: '', ...extra });
const book = (id, states, found, sel) => ({ id, fines: 5, sel, chapters: S.CHAPTERS[id].chapters.map(([i, name], k) => ({ id: i, name, state: states[k % states.length] })), lost: S.CHAPTERS[id].lost.map(([i, name]) => ({ id: i, name, found })) });
const clean = (g, what) => { assert.equal(g.depth, 0, `${what}: unbalanced save/restore`); assert.equal(calls.nan, 0, `${what}: NaN`); };

test('shelf: every spine state on every screen', () => {
  for (const [W, H, safe] of SCREENS) for (const motion of [true, false]) for (const m of [...S.SPINE_STATES.map((s) => model([s])), model(S.SPINE_STATES, { sel: 1 }), model(['done'], { msg: 'Finish The Sunken Stacks to open', cont: { chapter: 1, name: 'Front Desk', start: true } })]) {
    const g = ctx(); reset(); S.drawShelf(g, W, H, m, { t: 1.3, motion, safe }); clean(g, `shelf ${W}`); assert.ok(g.count.drawImage <= 2);
  }
});

test('open book: every row state, lost pages found or missing, every selection, the opening', () => {
  for (const [W, H, safe] of SCREENS) for (const id of S.COVER_IDS) for (const st of [...S.ROW_STATES.map((s) => [s]), S.ROW_STATES]) for (const found of [true, false]) for (const sel of ['c0', 'c4', 'l0']) {
    const g = ctx(); reset(); S.drawOpenBook(g, W, H, book(id, st, found, sel), { safe }); clean(g, `book ${id} ${W}`);
  }
  for (const open of [0, 0.3, 0.54, 0.56, 0.9, 1]) for (const motion of [true, false]) { const g = ctx(); reset(); S.drawOpenBook(g, 844, 390, book('sunken', ['new'], false, 'c0'), { open, motion }); clean(g, `opening ${open}`); }
});

test('sizes: the type is measured again after each cut, for a font that widens as it shrinks', () => {
  const wide = (q) => q * 10 * (1 + Math.max(0, 24 - q) * 0.02);   // like the iPhone's rounded font
  const q = S.fitSize(wide, 20, 120);
  assert.ok(wide(q) <= 120 && q > 8, String(q)); assert.ok(wide(20 * 120 / wide(20)) > 120, 'one cut in proportion would be too little');
  assert.equal(S.fitSize(wide, 20, 999), 20);
});

test('a book works before its art is registered, and after registerArt', () => {
  const b = { id: 'western', fines: 0, sel: 'c0', chapters: [1, 2, 3, 4, 5].map((n) => ({ id: `w${n}`, name: `Chapter ${n}`, state: 'new' })), lost: [] };
  S.drawOpenBook(ctx(), 844, 390, b, {}); S.drawCover(ctx(), 'western', 150);
  let used = 0; S.registerArt('western', { cover: () => used++, pictures: { w1: () => used++ } });
  S.drawCover(ctx(), 'western', 150); S.drawPicture(ctx(), 'w1', 60, 40); assert.equal(used, 2);
});

test('spines, covers, pictures, emblems, icons, torn page, both "found" moments and the notice all draw', () => {
  for (const { id } of S.BOOKS) { for (const st of S.SPINE_STATES) { const g = ctx(); reset(); S.drawSpine(g, id, 78, 230, st, 1, 5); clean(g, `${id} ${st}`); } S.drawEmblem(ctx(), id, 0, 0, 40); S.drawCover(ctx(), id, 150); }
  for (const id of [...S.PICTURE_IDS, 'nope']) { const g = ctx(); reset(); S.drawPicture(g, id, 60, 40); clean(g, id); }
  for (const i of [0, 1, 2]) { const g = ctx(); S.drawNoticeIcon(g, i, 0, 0, 64); clean(g, `icon ${i}`); }
  for (const motion of [true, false]) for (const [W, H, safe] of SCREENS) {
    const o = { id: 'maproom', name: 'Map Room', found: 3, total: 5 }, env = { t: 2, motion, safe };
    let g = ctx(); reset(); S.drawTornPage(g, 50, 60, env); clean(g, 'torn page'); assert.equal(g.count.drawImage, 2);
    for (const t of [-1, 0, 0.1, 0.6, 1.5, S.LOST_S, 9]) { g = ctx(); S.drawLostFound(g, W, H, { ...o, t }, env); clean(g, `found ${t}`); g = ctx(); S.drawLostCard(g, 0, 0, 300, 90, { ...o, t: Math.max(0, t) }, env); clean(g, `card ${t}`); }
    g = ctx(); reset(); S.drawNotice(g, W, H, env); clean(g, 'notice');
  }
});

test('tap targets: at least 44 px, on screen, clear of the notch, not overlapping', () => {
  for (const [W, H, safe] of SCREENS) {
    const sets = { shelf: S.shelfHits(S.layoutShelf(W, H, safe), model(['open'])), notice: S.noticeHits(S.layoutNotice(W, H, safe)) };
    for (const id of S.COVER_IDS) sets[id] = S.bookHits(S.layoutBook(W, H, safe, S.CHAPTERS[id].lost.length), book(id, ['new'], true, 'c0'));
    for (const [name, hits] of Object.entries(sets)) hits.forEach((h, i) => {
      const at = `${name} ${h.id} at ${W}x${H}`;
      assert.ok(h.w >= 44 && h.h >= 44, `${at} is ${h.w.toFixed(1)}x${h.h.toFixed(1)}`);
      assert.ok(h.x >= (safe.l || 0) && h.x + h.w <= W - (safe.r || 0) && h.y >= (safe.t || 0) && h.y + h.h <= H, `${at} off screen`);
      assert.ok(h.label, at);
      for (const q of hits.slice(i + 1)) assert.ok(h.x + h.w <= q.x + 0.01 || q.x + q.w <= h.x + 0.01 || h.y + h.h <= q.y + 0.01 || q.y + q.h <= h.y + 0.01, `${at} overlaps ${q.id}`);
    });
  }
});

test('chapter ids and names match src/story.js, every one has a picture, and every wing is in one book', () => {
  const bare = (s) => s.replace(/^The /, ''), all = Object.values(S.CHAPTERS).flatMap((b) => [...b.chapters, ...b.lost]);
  for (const [id, name] of all) { const w = WINGS.find((x) => x.id === id); assert.ok(w, id); assert.equal(bare(name), bare(w.name)); assert.ok(S.PICTURE_IDS.includes(id) || Object.values(BOOK_ART).some((a) => a.pictures[id]), id); }
  assert.deepEqual(all.map(([id]) => id).sort(), WINGS.filter((w) => w.act < 3 || S.CHAPTERS.horror).map((w) => w.id).sort());   // a book shows once the shelf lists it
});

test('full-screen layers do not pile up, and freeShelf drops them', () => {
  for (let i = 0; i < 12; i++) S.drawShelf(ctx(), 844, 390, model(['open'], { fines: i }), {});
  const n = S.shelfStats().sprites; S.drawShelf(ctx(), 844, 390, model(['open'], { fines: 99 }), {}); assert.equal(S.shelfStats().sprites, n);
  S.freeShelf(); assert.ok(S.shelfStats().sprites < n);
});

test('the torn page keeps out of enemy hues', () => { for (const hex of ['#fffbe9', '#14806f', '#d6ead9', '#6ef0de', '#12463f']) assert.ok(!isEnemyHue(hex), hex); });

test('a cleared chapter keeps 6 px between its name and the tick or New badge, all 35 names', () => {
  let names = 0;
  for (const [W, H, safe] of [[667, 331, {}], [844, 390, {}], [844, 390, NOTCH]]) for (const id of S.BOOKS.map((q) => q.id).filter((q) => S.CHAPTERS[q]?.chapters.length)) for (const sel of ['c0', 'l0']) {
    const g = ctx(), b = book(id, ['cleared'], false, sel), rows = S.layoutBook(W, H, safe, b.lost.length).rows, text = [], circles = [];
    const size = () => parseFloat(/([\d.]+)px/.exec(g.font)[1]);
    g.measureText = (s) => ({ width: s.length * size() * 0.6 });
    g.fillText = (s, x, y) => text.push({ s, x, right: x + g.measureText(s).width, size: size() });
    g.ellipse = (x, y, r) => circles.push({ x, y, r });
    // a long name may stand on two lines: its words in order, the widest line counts
    const nameAt = (from, want) => { const i = text.findIndex((t, k) => k >= from && want.startsWith(t.s)); if (i < 0) return null; const l = text[i].s === want ? [text[i]] : [text[i], text[i + 1]]; return l.map((t) => t?.s).join(' ') === want ? { right: Math.max(...l.map((t) => t.right)), size: l[0].size } : null; };
    b.chapters.forEach((c, i) => {
      const from = text.length;
      S.chapterRow(g, rows[i], i, c, sel === `c${i}`, '#336699');
      const name = nameAt(from, `${i + 1}. ${c.name}`), r = rows[i];
      const tick = circles.filter((q) => q.x > r.x + r.w / 2 && q.x < r.x + r.w && Math.abs(q.y - (r.y + r.h / 2 - 1)) < 0.5);
      assert.ok(name && tick.length, `${c.name}: name and tick drawn`);
      const gap = Math.min(...tick.map((q) => q.x - q.r)) - name.right - (i === 0 && sel === 'c0' ? 1.8 : 0);   // 1.8 = half the selected row's text outline
      assert.ok(gap >= 6, `${W}x${H} ${c.name}: ${gap.toFixed(1)} px`);
      assert.ok(name.size >= 11, `${W}x${H} ${c.name}: ${name.size.toFixed(1)} px type`);
      const n = text.length; S.chapterRow(g, r, i, { ...c, state: 'new' }, sel === `c${i}`, '#336699');   // not done: the same room before the New badge
      const z = Math.min(1.45, Math.max(1, r.h / 54)), free = r.x + r.w - 54 * z - nameAt(n, `${i + 1}. ${c.name}`).right - (i === 0 && sel === 'c0' ? 1.8 : 0);
      assert.ok(free >= 6, `${W}x${H} ${c.name}: ${free.toFixed(1)} px to New`);
      if (W === 844 && !safe.l && sel === 'c0') names++;
    });
  }
  assert.equal(names, 35);
});
