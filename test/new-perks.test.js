// v1.15.0 part B: Margin Notes, Last Chapter, Library Cat, Crossfire, plus the "What's new" card and NEW badges. Pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { UPGRADES, byId, baseStats, gainText, rollUpgrades, partnerBias, PARTNER_BIAS, normalizeTips, NEW_IN_1_15, NEW_IN_1_27, masterworkFor, unlockedCombos } from '../src/upgrades.js';
import { NOTICE } from '../src/art/shelf.js';
import { WHATS_NEW, cmpVersion, whatsNewAction, whatsNewFlag, badgeFlag, badgedCards } from '../src/newplayer.js';
import { Rng } from '../src/util.js';
import { PLAYER, isEnemyHue } from '../src/palette.js';

const take = (id, n) => { const s = baseStats(); for (let i = 0; i < n; i++) byId(id).apply(s, null); return s; };

test('folded perks (v1.27.0): each effect arrives at the right level of its new home', () => {
  const at = (id, n) => take(id, n);
  assert.deepEqual([1, 2, 3].map((n) => at('bookmark', n).wraps), [0, 1, 1], 'Bouncy Bookmark level 2 wraps books through walls');
  assert.deepEqual([1, 2, 3].map((n) => at('trilogy', n).marginLvl), [0, 1, 1], 'Trilogy level 2 adds the angled extras');
  assert.deepEqual([1, 2, 3].map((n) => +at('spinebreaker', n).nook.toFixed(2)), [0.25, 0.5, 0.75], 'Spine Breaker: +throw rate by shelves, each level');
  assert.deepEqual([1, 2, 3].map((n) => at('leakypen', n).chill), [0.25, 0.35, 0.45], 'Leaky Pen: ink also slows');
  assert.deepEqual([1, 2, 3].map((n) => at('footnotes', n).critMult), [2.75, 3, 3.25], 'Footnotes: crit damage each level');
  assert.equal(masterworkFor('bookmark').id, 'm_infinite');
  assert.equal(gainText(byId('trilogy'), at('trilogy', 1), null).includes('Two extra books fly off at an angle'), true);
});

test('12 perks: each has a Masterwork and sits in at least one combo; retired ids are gone', () => {
  const perks = UPGRADES.filter((u) => u.kind === 'perk');
  assert.equal(perks.length, 12);
  for (const p of perks) {
    assert.ok(masterworkFor(p.id), `${p.id} has a Masterwork`);
    assert.ok(UPGRADES.some((c) => c.kind === 'combo' && c.requires.includes(p.id)), `${p.id} is in a combo`);
    assert.ok(p.kw && p.quick.length === p.max && p.max === 3, `${p.id} has a keyword and a gain per level`);
  }
  assert.equal(UPGRADES.filter((u) => u.kind === 'master').length, 12);
  assert.equal(UPGRADES.filter((u) => u.kind === 'combo').length, 10);
  for (const id of ['hardcover', 'speedreader', 'coffee', 'extendedloan', 'quietplease', 'graceperiod', 'readingnook', 'interlibrary', 'margin', 'coldstorage',
    'm_tome', 'm_zone', 'm_caffeine', 'm_lifetime', 'm_silence', 'm_amnesty', 'm_fortress', 'm_interdim', 'm_compass', 'm_deepfreeze', 'silentreading', 'allnighter', 'brittle', 'superconductor']) assert.equal(byId(id), undefined, id);
  assert.deepEqual(byId('annotated').requires, ['footnotes', 'trilogy']);
  assert.deepEqual(byId('crossfire').requires, ['trilogy', 'spinebreaker']);
});

test('new combos: Feedback, Inky Paws and Dramatic Irony', () => {
  const s = baseStats();
  for (const id of ['feedback', 'inkypaws', 'irony']) { byId(id).apply(s); assert.ok(NEW_IN_1_27.includes(id)); }
  assert.ok(s.feedback && s.inkyPaws && s.irony);
  assert.deepEqual(byId('feedback').requires, ['audiobook', 'static']);
  assert.deepEqual(byId('inkypaws').requires, ['librarycat', 'leakypen']);
  assert.deepEqual(byId('irony').requires, ['lastchapter', 'footnotes']);
});

test('Last Chapter: +20 / 30 / 40% per missing heart, Cliffhanger is the Masterwork', () => {
  assert.deepEqual([1, 2, 3].map((n) => +take('lastchapter', n).lastChapter.toFixed(2)), [0.2, 0.3, 0.4]);
  assert.match(gainText(byId('lastchapter'), baseStats(), null)[0], /^\+20% damage per missing heart/);
  assert.equal(masterworkFor('lastchapter').id, 'm_cliffhanger');
  assert.ok(take('lastchapter', 1).cliffhanger === false);
  const s = baseStats(); byId('m_cliffhanger').apply(s); assert.ok(s.cliffhanger);
});

test('Library Cat: three levels, Stray Colony adds a second cat', () => {
  assert.deepEqual([1, 2, 3].map((n) => take('librarycat', n).catLvl), [1, 2, 3]);
  assert.match(gainText(byId('librarycat'), baseStats(), null)[0], /2× damage every 1\.6 seconds/);
  assert.equal(masterworkFor('librarycat').id, 'm_colony');
  const s = baseStats(); byId('m_colony').apply(s); assert.ok(s.colony);
  assert.ok(!isEnemyHue(PLAYER.cat) && !isEnemyHue(PLAYER.catCollar), 'cat colours stay out of the enemy hues');
});

test('Crossfire unlocks from Trilogy + Spine Breaker', () => {
  const c = byId('crossfire');
  assert.ok(unlockedCombos({ trilogy: 1, spinebreaker: 1 }).includes(c));
  assert.ok(!unlockedCombos({ trilogy: 1 }).includes(c));
  const s = baseStats(); c.apply(s); assert.ok(s.crossfire);
});

test('card text speaks plainly: no internal units', () => {
  for (const id of ['trilogy', 'bookmark', 'leakypen', 'footnotes', 'lastchapter', 'librarycat']) for (let n = 0; n < 3; n++) {
    const txt = gainText(byId(id), take(id, n), null).join(' ');
    assert.ok(txt && !/\b(px|rad)\b/.test(txt), `${id} L${n + 1}: ${txt}`);
  }
});

test('pool bias: a perk that completes a combo with one you own is a little more likely', () => {
  assert.equal(partnerBias(byId('trilogy'), { spinebreaker: 1 }), PARTNER_BIAS);
  assert.equal(partnerBias(byId('trilogy'), { popup: 1 }), 1);
  assert.equal(partnerBias(byId('trilogy'), { spinebreaker: 1, crossfire: 1, unreliable: 1, annotated: 1 }), 1, 'taken combos: no bias');
  const count = (owned) => { const rng = new Rng(7); let n = 0; for (let i = 0; i < 3000; i++) if (rollUpgrades(rng, owned, 3, { noSpecial: true }).some((u) => u.id === 'trilogy')) n++; return n; };
  assert.ok(count({ spinebreaker: 1 }) > count({ popup: 1 }) * 1.05, 'bias shows in rolls');
  assert.ok(count({ popup: 1 }) > 0, 'unbiased perks still appear');
});

test('every id added in 1.15.0 is in the NEW list and exists (once the status perks land)', () => {
  assert.equal(new Set(NEW_IN_1_15).size, NEW_IN_1_15.length);
  for (const id of NEW_IN_1_15) assert.ok(byId(id), `${id} still exists (retired ids are dropped from the list)`);
});

test('tips store keeps its shape: flags are plain ids in `seen`', () => {
  assert.deepEqual(normalizeTips({ seen: ['a', 'a', 'b', 'badge-margin', 'whatsnew-1.15.0'] }), { seen: ['a', 'b', 'badge-margin', 'whatsnew-1.15.0'] });
  assert.deepEqual(normalizeTips(null), { seen: [] });
});

test("What's new: once for a returning player, never for a fresh install, never on small releases", () => {
  const ret = { seen: [], played: true }, fresh = { seen: [], played: false }, done = { seen: [whatsNewFlag()], played: true };
  assert.equal(whatsNewAction(ret, '2.0.0'), 'show');
  assert.equal(whatsNewAction(fresh, '2.0.0'), 'stamp', 'fresh install: recorded, not shown');
  assert.equal(whatsNewAction(done, '2.0.0'), null, 'only once');
  assert.equal(whatsNewAction(done, '2.0.1'), null, 'a small release after it shows nothing');
  assert.equal(whatsNewAction(ret, '1.32.1'), null, 'older build: no card yet');
  assert.equal(whatsNewAction(ret, '2.0.1'), 'show', 'a 1.32 player jumping to 2.0.1 still sees it once');
  assert.equal(whatsNewAction(ret, 'dev'), 'show');
  assert.equal(WHATS_NEW.release, '2.0.0');
  assert.ok(NOTICE.lines.length <= 4 && /Seven books/.test(NOTICE.lines[0][0]), 'the notice returning players read tells of the bookshelf');
  assert.equal(cmpVersion('1.9.0', '1.15.0'), -1);
});

test('NEW badge: only on release-new ids that were not badged before', () => {
  assert.deepEqual(badgedCards(['leakypen', 'footnotes', 'crossfire'], NEW_IN_1_15, []), ['leakypen', 'crossfire']);
  assert.deepEqual(badgedCards(['leakypen', 'footnotes'], NEW_IN_1_15, [badgeFlag('leakypen')]), []);
});
