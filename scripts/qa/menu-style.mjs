// The menu style rules (docs/style-menus.md) measured on every real screen: one type family, no text under 11 px, contrast 4.5:1 against what is
// really painted behind it, nothing cut, no button smaller to tap than it was before 2.2 (the title's rows, 33 px). Used by `npm run qa` (--only=menustyle) and by scripts/art/menus-preview.mjs.
import { open, SCREENS, SIZES } from '../art/menus-stage.mjs';

/** Long lists: these scroll under their pinned bottom row. */
const SCROLLS = ['codex'];
// ---- in the page: every piece of text on show, its size, colour and family, and what does not fit
const read = (id) => {
  const s = document.getElementById(id), out = [], w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  const rot = document.body.classList.contains('rot'), box = (r) => ({ x: r.x, y: r.y, w: r.width, h: r.height });
  const over = [...document.querySelectorAll(`.build-pop, #toast, #${id} > .menu.row:last-child`)].filter(seen).map((o) => ({ s: o, r: o.getBoundingClientRect() }));
  while (w.nextNode()) {
    const n = w.currentNode, e = n.parentElement; if (!n.data.trim() || !seen(e) || e.closest('.art-hits')) continue;
    const c = getComputedStyle(e), r = document.createRange(); r.selectNodeContents(n); const b = r.getBoundingClientRect(); if (b.width < 2 || b.height < 2) continue;
    if (over.some((o) => o.s !== e.closest('.build-pop, #toast, .menu.row') && b.right > o.r.left && b.left < o.r.right && b.bottom > o.r.top && b.top < o.r.bottom)) continue;   // under a tip or the pinned row
    out.push({ t: n.data.trim().slice(0, 30), px: parseFloat(c.fontSize), col: c.webkitTextFillColor, fam: c.fontFamily, dis: !!e.closest(':disabled'), ...box(b), off: b.x < -1 || b.y < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1 });
  }
  const cut = [...s.querySelectorAll('.card, .door, .reno, #goStats > div, .rewards > *, button')].filter(seen).filter((c) => !c.closest('.art-hits') && [...c.children].some((e) => seen(e) && !e.matches('.stamp, .key, .kw, canvas') && ((q, p) => q.right > p.right + 1.5 || q.bottom > p.bottom + 1.5)(e.getBoundingClientRect(), c.getBoundingClientRect()))).map((c) => c.id || c.className || c.textContent.slice(0, 20));
  // a thumb's area: the button's box plus its ::after, which some small ones carry
  const tap = [...s.querySelectorAll('button')].filter(seen).map((b) => { const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'), grow = a.content !== 'none' ? -(parseFloat(a.top) + parseFloat(a.bottom)) : 0; return { t: b.id || b.textContent.trim().slice(0, 20), h: (rot ? r.width : r.height) + grow }; });
  const pics = [...s.querySelectorAll('.card .pic')].map((p) => p.offsetHeight);
  return { out, cut, tap, pic: pics.length ? Math.min(...pics) : null, scroll: s.scrollHeight - s.clientHeight };
};
// ---- in the page: contrast of each text with the average of what is painted behind it
const contrast = async ([src, list]) => {
  const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
  const k = im.width / innerWidth, lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), lum = (r, q, b) => 0.2126 * lin(r) + 0.7152 * lin(q) + 0.0722 * lin(b);
  return list.map((t) => { const d = g.getImageData(t.x * k, t.y * k, Math.max(1, t.w * k), Math.max(1, t.h * k)).data; let n = 0, s = 0; for (let i = 0; i < d.length; i += 4) { s += lum(d[i], d[i + 1], d[i + 2]); n++; } const a = lum(...t.col.match(/[\d.]+/g).map(Number)), b = s / n; return { t: t.t, r: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) }; }).sort((x, y) => x.r - y.r);
};
/** Measure the screen `id` on page `p`. The page's text is hidden afterwards: take pictures first. */
export async function audit(p, id) {
  const T = await p.evaluate(read, id);
  await p.addStyleTag({ content: `#${id} * { -webkit-text-fill-color: transparent !important; text-shadow: none !important; }` });
  const low = await p.evaluate(contrast, [`data:image/png;base64,${(await p.screenshot()).toString('base64')}`, T.out.filter((t) => !t.off)]);
  return { min: Math.min(99, ...T.out.map((t) => t.px)), families: [...new Set(T.out.map((t) => t.fam))], off: T.out.filter((t) => t.off).map((t) => t.t), cut: T.cut, scroll: T.scroll, pic: T.pic, low: low[0], under: low.filter((l) => l.r < 4.5).map((l) => `${l.t} ${l.r.toFixed(1)}`), tap: T.tap.sort((a, b) => a.h - b.h)[0] };
}
/** What breaks the rules, in words ([] = fine). */
export const faults = (name, f) => [
  f.min < 10.99 && `text of ${f.min.toFixed(1)} px`, f.families.length > 1 && `${f.families.length} type families: ${f.families.join(' / ')}`, f.under.length && `contrast: ${f.under.join(', ')}`,
  !SCROLLS.includes(name) && f.scroll > 1 && `scrolls by ${f.scroll} px`, !SCROLLS.includes(name) && f.off.length && `off screen: ${f.off.join(', ')}`, f.cut.length && `cut: ${f.cut.join(', ')}`,
  f.pic !== null && f.pic < 44 && `picture ${f.pic} px high`, f.tap && f.tap.h < 32.5 && `"${f.tap.t}" is ${f.tap.h.toFixed(0)} px to tap`,
].filter(Boolean);
/** Every screen at every size. `each(size, name, page, facts?)` sees the page before it is measured. */
export async function auditAll({ sizes = ['big', 'small', 'mid', 'ipad', 'turned'], names = SCREENS, before = async () => {}, jobs = 4 } = {}) {
  const S = await open(), list = sizes.flatMap((z) => names.map((n) => [z, n])), out = [];
  try {
    await Promise.all(Array.from({ length: jobs }, async () => {
      for (let j; (j = list.shift());) {
        const [size, name] = j, { p, id, ctx } = await S.page(size, name); await before(size, name, p);
        const f = await audit(p, id); out.push({ size, name, f, bad: faults(name, f) }); await ctx.close();
      }
    }));
  } finally { await S.close(); }
  return { list: out, errors: S.errors };
}

/** Every card at every level, with a small, middle and full build, with and without a tip: how many hands were dealt and which make the screen scroll. */
export const cardSweep = (p) => p.evaluate(async () => {
  const o = window.__overdue, { UPGRADES } = await import('/src/upgrades.js'), P = UPGRADES.filter((u) => u.kind === 'perk').map((u) => u.id), up = document.querySelector('#upgrade'), T = document.querySelector('#perkTip'), bad = []; let n = 0;
  for (const tip of [false, true]) for (const own of [0, 5, 12]) for (const lv of [0, 1, 2]) for (const { id } of UPGRADES) {
    for (const k in o.game.owned) delete o.game.owned[k];
    P.slice(0, own).forEach((q) => { o.game.owned[q] = lv || 1; }); if (P.includes(id)) o.game.owned[id] = lv;
    o.showUpgrades(); o.showCards([id, ...['footnotes', 'plottwist', 'trilogy'].filter((x) => x !== id).slice(0, 2)]);
    T.hidden = !tip; T.textContent = 'Perks stack: take the same one three times for its Masterwork.'; n++;
    if (up.scrollHeight > up.clientHeight) bad.push(`${id} at ${lv} with ${own} owned${tip ? ' and a tip' : ''}: ${up.scrollHeight - up.clientHeight} px`);
  }
  // 3 to 5 cards on the table: every line of every card ends inside its card
  T.hidden = true;
  for (const { id } of UPGRADES) for (const c of [3, 4, 5]) {
    o.showCards([id, ...['footnotes', 'plottwist', 'trilogy', 'dewey', 'bookmark'].filter((x) => x !== id).slice(0, c - 1)]); n++;
    const card = document.querySelector(`#cards .card[data-perk="${id}"]`), q = card.getBoundingClientRect(), r = document.createRange();
    for (const e of card.querySelectorAll('strong, .why, .gain, .hint, .lvl')) {
      r.selectNodeContents(e); const t = r.getBoundingClientRect();
      if (e.textContent && (t.left < q.left + 2 || t.right > q.right - 2 || t.top < q.top + 2 || t.bottom > q.bottom - 2)) bad.push(`${id}, ${c} cards: "${e.textContent}" leaves the card`);
    }
  }
  return { n, bad };
});

/** The open book: every chapter name of every book, with every tag, at the screen's own size. The name must end before its tag, at 11 px or more.
 *  `wide`: letters get relatively wider as they get smaller, as in the iPhone's rounded font (Chromium has no such font). */
export const rowSweep = (p, wide = false) => p.evaluate(async (wide) => {
  const A = await import('/src/art/shelf.js'), { bookModel } = await import('/src/book-menu.js'), { normalizeProgress } = await import('/src/meta.js'), { BOOKS } = await import('/src/books.js');
  const host = document.querySelector('#stage'), W = host.clientWidth, H = host.clientHeight, c = document.createElement('canvas'), g = c.getContext('2d'), bad = []; let n = 0, gap = 1e9, small = 99, said = [];
  c.width = W; c.height = H;
  const px = () => parseFloat(g.font.match(/([\d.]+)px/)[1]), real = g.measureText.bind(g), width = (s) => real(s).width * (wide ? 1 + Math.max(0, 24 - px()) * 0.01 : 1);
  g.measureText = (s) => ({ width: width(s) });
  g.fillText = (s, x) => { const w = width(s), a = g.textAlign; said.push({ s, px: px(), l: a === 'right' ? x - w : a === 'center' ? x - w / 2 : x, r: a === 'right' ? x : a === 'center' ? x + w / 2 : x + w }); };
  const notch = { t: 0, r: 47, b: 21, l: 47 }, none = { t: 0, r: 0, b: 0, l: 0 };   // phones under 800 px wide have no notch
  for (const safe of W >= 800 ? [none, notch] : [none, none]) for (const b of BOOKS) {
    const m = bookModel(normalizeProgress({}), b.id, 'c0'), L = A.layoutBook(W, H, safe, m.lost.length);
    m.chapters.forEach((ch, i) => { for (const tag of [{ state: 'new' }, { state: 'new', best: 'Room 8/9' }, { state: 'locked' }, { state: 'cleared' }]) for (const on of [false, true]) {
      const r = L.rows[i], z = Math.min(1.45, Math.max(1, r.h / 54)); said = []; A.chapterRow(g, r, i, { id: ch.id, name: ch.name, ...tag }, on, b.spine); n++;
      const at = said.findIndex((t) => t.s.startsWith(`${i + 1}. `)), one = said[at].s === `${i + 1}. ${ch.name}`, parts = said.slice(at, at + (one ? 1 : 2)), word = said.slice(at + parts.length).find((t) => /^(New|Locked|Room )/.test(t.s));
      const name = { s: parts.map((t) => t.s).join(' '), r: Math.max(...parts.map((t) => t.r)), px: parts[0].px, tall: parts.length * parts[0].px * 1.04 };
      const edge = tag.state === 'cleared' ? r.x + r.w - 32 * z : word.s === 'New' ? r.x + r.w - 55.2 * z : word.l, d = edge - name.r;
      gap = Math.min(gap, d); small = Math.min(small, name.px);
      if (d < 4 || name.px < 11 || name.tall > r.h - 4 || name.s !== `${i + 1}. ${ch.name}`) bad.push(`${name.s} / ${word?.s || 'tick'}: ${d.toFixed(1)} px, ${name.px.toFixed(1)} px type`);
    } });
  }
  return { n, bad, gap: +gap.toFixed(1), small: +small.toFixed(1) };
}, wide);

/** Where the TESTER line lies on the shelf or the open book: what it touches, and whether all of it is on the screen. */
export const testerLine = (p) => p.evaluate(() => {
  const e = document.querySelector('#shelfTester'), r = document.createRange(); r.selectNodeContents(e); const t = r.getBoundingClientRect();
  const on = [...document.querySelectorAll('#story .art-hit, #shelfExtra button')].filter((b) => b.checkVisibility() && ((q) => t.left < q.right && t.right > q.left && t.top < q.bottom && t.bottom > q.top)(b.getBoundingClientRect())).map((b) => b.dataset.id || b.textContent);
  return { shown: !e.hidden && t.width > 50, on, inside: t.left >= 0 && t.top >= 0 && t.right <= innerWidth && t.bottom <= innerHeight, px: parseFloat(getComputedStyle(e).fontSize) };
});

/** The menus with a Back button, by the stage name that shows them. */
export const BACK_MENUS = ['openbook', 'settings', 'backup', 'shop', 'bag', 'codex', 'howto', 'fame'];
/** Back on the open menu, at the top and after scrolling to the end: where it is, how high, and what it lies on (words, cards, buttons). [] = fine. */
export const backSpot = (p, id) => p.evaluate((id) => {
  const s = document.getElementById(id), b = s.querySelector('.back-tl') || s.querySelector('.art-hit[data-id=back]'), out = [], at = [];
  if (!b) return { at: '', bad: ['no Back button'] };
  for (const end of [0, 1e6]) {
    s.scrollTop = end;
    const r = b.getBoundingClientRect(), hits = (q) => q.width > 1 && q.height > 1 && q.left < r.right - 1 && q.right > r.left + 1 && q.top < r.bottom - 1 && q.bottom > r.top + 1, where = end ? ' at the end' : '';
    at.push([r.left, r.top].map(Math.round).join());
    if (b.offsetHeight < 44) out.push(`${b.offsetHeight} px high`);
    if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) out.push(`off the screen${where}`);
    const top = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); if (top !== b) out.push(`covered by ${top?.id || top?.className}${where}`);
    // what scrolls away under a heading band is out of sight: the heading itself must still be clear of the button
    const head = s.querySelector(':scope > h2'), band = head && getComputedStyle(head).backgroundImage !== 'none', w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) { const e = n.parentElement; if (!n.data.trim() || b.contains(e) || !e.checkVisibility() || e.closest('.art-hits') || (band && !head.contains(e))) continue; const g = document.createRange(); g.selectNodeContents(n); if ([...g.getClientRects()].some(hits)) out.push(`lies on "${n.data.trim().slice(0, 24)}"${where}`); }
    if (!band) for (const e of s.querySelectorAll('button, .shop-list, .cols > *, .backup-box, #lbList, .toggles, #bookRules')) if (e !== b && e.checkVisibility() && hits(e.getBoundingClientRect())) out.push(`lies on ${e.id || e.className || e.dataset.id}${where}`);
  }
  if (at[0] !== at[1]) out.push(`moves from ${at[0]} to ${at[1]}`);
  return { at: at[0], bad: out };
}, id);
