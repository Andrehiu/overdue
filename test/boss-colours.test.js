// Every boss in his book's colour (BOSS_HUES in src/palette.js): by name, away from the player's colours and the gold of coins, and clear of his own floor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stubCanvas } from './art-stub.mjs';
stubCanvas();
const { PLAYER, BOSS_HUES, hueOf, isEnemyHue } = await import('../src/palette.js');
const [N, HM, S, H, W, G, C, U, A, E, T, { WINGS, chapterFor }, { bookOf }] = await Promise.all(['art/night-editor', 'art/harbourmaster', 'art/sunken', 'art/horror', 'art/western', 'art/conservatory', 'art/clockwork', 'art/unwritten', 'art/authors', 'enemy-art', 'themes', 'story', 'books'].map((f) => import(`../src/${f}.js`)));
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, L = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
function hsl(h, s, l) { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)); }
/** The colour that covers most of him, in every phase. */
const MAIN = {
  editor: N.COL.feather, harbourmaster: [HM.HARBOUR_COL.hull], inkmaw: [S.COL.inkmaw.body], mort: [H.COL.mort.cape], pen: [W.COL.boss.hat, W.COL.boss.coat], perennial: [G.COL.rose1.mid, G.COL.rose2.mid, G.COL.rose3.in], grandfather: [C.COL.clock.hood], ghostwriter: null,
  'author-night': [A.COL.night.cover], 'author-sunken': [A.COL.sunken.cover], 'author-horror': [A.COL.horror.cover], 'author-western': [A.COL.western.cover], 'author-green': [A.COL.green.cover], 'author-clock': [A.COL.clock.cover], 'author-draft': null,
};
/** The wings he fights in: his floors. */
const WHERE = { editor: [10], harbourmaster: [15], inkmaw: [18], mort: [23], pen: [28], perennial: [33], grandfather: [38], 'author-night': [1, 2, 4, 7], 'author-sunken': [11, 13, 17], 'author-horror': [19, 20, 21, 22], 'author-western': [24, 25, 26, 27], 'author-green': [29, 30, 31, 32], 'author-clock': [34, 35, 36, 37] };
const floorOf = (n) => { const wing = WINGS[n - 1], f = T.themeFor(wing, chapterFor(n).theme).floor, [h, s, lo, hi] = f.kind === 'flagstone' ? f.stone : [wing.floorHue, 18, 14, 23]; return hsl(h, s, T.plankL(hi, (lo + hi) / 2)); };

test('the list names the book bosses and the seven bodies of the authors, nobody else', () => {
  const src = readFileSync(new URL('../src/story.js', import.meta.url), 'utf8'), kinds = new Set([...src.matchAll(/boss: '([\w-]+)'/g)].map((m) => m[1]));
  for (const k of kinds) if (k !== 'author') assert.ok(k in BOSS_HUES, `${k} has a colour of his own`);
  assert.deepEqual(Object.keys(BOSS_HUES).sort(), Object.keys(MAIN).sort()); assert.ok(A.AUTHOR_KINDS.every((k) => k in BOSS_HUES)); assert.ok(!('author' in BOSS_HUES), 'the plain author of endless keeps his look');
});
test('each main colour is in his book\'s family', () => {
  for (const [k, cols] of Object.entries(MAIN)) { const [lo, hi] = BOSS_HUES[k] || []; if (cols) for (const hex of cols) assert.ok(hueOf(hex) >= lo && hueOf(hex) <= hi, `${k} ${hex}: hue ${hueOf(hex).toFixed(0)}`); }
  for (const [a, b] of [['inkmaw', 'harbourmaster'], ['inkmaw', 'author-sunken'], ['author-sunken', 'harbourmaster'], ['inkmaw', 'author-green']]) { const d = far(rgb(MAIN[a][0]), rgb(MAIN[b][0])); assert.ok(d >= 40, `${a} against ${b}: ${d.toFixed(0)}`); }   // the three of the Sunken Stacks, and the two greens
  const grey = (hex) => Math.max(...rgb(hex)) - Math.min(...rgb(hex)) < 60; for (const n of ['robe', 'fold']) if (U.COL.ghost[n]) assert.ok(grey(U.COL.ghost[n]), n); for (const n of ['page', 'page2', 'mark']) assert.ok(grey(A.COL.draft[n]), n);
});
test('small monsters, and what hurts, stay in the enemy hues', () => {
  const own = { S: ['inkmaw', 'books'], H: ['mort'], W: ['boss'], G: ['rose1', 'rose2', 'rose3'], C: ['clock'], U: ['ghost'] };
  for (const [k, art] of Object.entries({ S, H, W, G, C })) for (const [who, cols] of Object.entries(art.COL)) if (!own[k].includes(who)) for (const [n, hex] of Object.entries(cols)) assert.ok(isEnemyHue(hex) || L(rgb(hex)) > 0.55, `${who}.${n} ${hex}`);
  for (const hex of [S.SIGN.danger, H.SIGN.danger, W.SIGN.danger, G.SIGN.danger, C.SIGN.danger, U.SIGN.danger, A.COL.draft.red, W.COL.boss.pen, U.COL.ghost.quill, N.COL.pen, N.COL.stamp].filter(Boolean)) assert.ok(isEnemyHue(hex), hex);
});
test('no boss can be taken for something of the player\'s, a coin or an elite', () => {
  const mine = { book: PLAYER.book, orbit: PLAYER.orbit, ink: PLAYER.ink, teal: PLAYER.catCollar, saga: PLAYER.saga }, gold = [E.COL.coin?.body, '#ffd54a'].filter(Boolean);
  for (const [k, cols] of Object.entries(MAIN)) for (const hex of cols || []) {
    for (const [n, m] of Object.entries(mine)) { const d = far(rgb(hex), rgb(m)); if (k === 'harbourmaster' && n === 'book') continue;   // his blue is the owner's pick: size and rim tell them apart
      assert.ok(d >= 40, `${k} ${hex} against ${n}: ${d.toFixed(0)}`); }
    assert.ok(Math.abs(hueOf(hex) - hueOf(PLAYER.catCollar)) > 25, `${k} is not teal`); for (const g of gold) { const d = far(rgb(hex), rgb(g)); assert.ok(d >= 60, `${k} ${hex} against gold ${g}: ${d.toFixed(0)}`); }
  }
  for (const rim of [HM.HARBOUR_COL.rim, S.COL.inkmaw.rim]) assert.ok(Math.min(...rgb(rim)) > 200, 'the two in the water have a pale rim');
});
test('each stands out from his own floors by the game\'s margin, and still in the dark', () => {
  for (const [k, wings] of Object.entries(WHERE)) for (const hex of MAIN[k]) for (const n of wings) {
    const f = floorOf(n), c = rgb(hex), d = L(c) - L(f), dark = T.roomDark(bookOf(n).id), night = far(c, f) * (1 - T.roomDark(null, true)); console.log(`${k} ${hex} wing ${n}: +${d.toFixed(3)}, ${(far(c, f) * (1 - dark)).toFixed(0)} apart in his dark (${dark}), ${night.toFixed(0)} with Lights Out`);
    assert.ok(d >= 0.1, `${k} ${hex} on the floor of wing ${n}: ${d.toFixed(3)}`); assert.ok(night >= 12, `${k} in the dark of wing ${n}: ${night.toFixed(0)}`);
  }
});
test('Old Inkmaw against every depth, of the water', () => {
  const body = rgb(S.COL.inkmaw.body); let c = hsl(196, 9, T.plankL(22));
  S.WATER.tint.forEach((t, i) => { c = mix(c, rgb(t), S.WATER.alpha[i]); const d = L(body) - L(c); console.log(`level ${i + 1}: +${d.toFixed(3)}, distance ${far(body, c).toFixed(0)}`); assert.ok(d >= 0.1 && far(body, c) >= 90, `level ${i + 1}: ${d.toFixed(3)}`); });
});
