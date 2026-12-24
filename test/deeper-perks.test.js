// v1.27.0 deeper perks: codex migration, heal-or-heart, Head Start and Bookend Brace text. Pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { migrateCodex, FOLDED, byId, UPGRADES } from '../src/upgrades.js';
import { healPickDue, KITS } from '../src/kits.js';
import { runBonuses, normalizeProgress, RENOVATIONS } from '../src/meta.js';

test('codex migration: an old save keeps every id, folded perks add their new home, running twice changes nothing', () => {
  const old = { seen: ['hardcover', 'interlibrary', 'readingnook', 'margin', 'coldstorage', 'speedreader', 'dewey', 'enemy:eel'], found: ['m_tome', 'brittle', 'cyoa'] };
  const once = migrateCodex(old), twice = migrateCodex(once);
  for (const id of old.seen) assert.ok(once.seen.includes(id), `${id} kept`);
  for (const id of old.found) assert.ok(once.found.includes(id), `${id} kept`);
  for (const target of ['footnotes', 'bookmark', 'spinebreaker', 'trilogy', 'leakypen']) assert.ok(once.seen.includes(target), `${target} added`);
  assert.ok(!once.seen.includes('speedreader') || once.seen.filter((x) => x === 'speedreader').length === 1);
  assert.deepEqual(twice, once, 'idempotent');
  assert.deepEqual(Object.values(FOLDED).sort(), ['bookmark', 'footnotes', 'leakypen', 'spinebreaker', 'trilogy']);
  for (const target of Object.values(FOLDED)) assert.ok(byId(target));
  // empty, damaged and partial saves
  assert.deepEqual(migrateCodex(null), { seen: [], found: [] });
  assert.deepEqual(migrateCodex({ seen: 'x', found: [1, 'cyoa'] }), { seen: [], found: ['cyoa'] });
  assert.deepEqual(migrateCodex({ seen: ['dewey'] }), { seen: ['dewey'], found: [] }, 'same shape: { seen, found }');
});

test('progress save with kits and Renovations still loads (ids unchanged)', () => {
  const p = normalizeProgress({ unlocked: 3, reno: { headstart: 2 }, kits: { brace: true, coat: true }, bag: ['brace'] });
  assert.equal(runBonuses(p).startPerks, 2);
  assert.deepEqual(KITS.map((k) => k.id).sort(), ['badge', 'brace', 'cart', 'coat', 'lantern', 'stamp', 'tote']);
  assert.ok(RENOVATIONS.some((r) => r.id === 'headstart'));
});

test('heal-or-heart: after the elite room, Rare Books rooms with the Coat, and endless boss waves; never after the story boss', () => {
  const story = (o) => healPickDue({ story: true, wave: 4, isElite: false, wingEnd: false, coat: false, door: 'stacks', ...o });
  assert.equal(story({ isElite: true }), true);
  assert.equal(story({}), false, 'a normal room offers nothing');
  assert.equal(story({ door: 'rare' }), false, 'Rare Books rooms need the Patched Coat');
  assert.equal(story({ door: 'rare', coat: true }), true);
  assert.equal(story({ coat: true }), false);
  assert.equal(story({ wingEnd: true, isElite: false }), false, 'the boss room ends the wing');
  const endless = (wave) => healPickDue({ story: false, wave });
  assert.deepEqual([1, 4, 5, 9, 10, 15].map(endless), [false, false, true, false, true, true]);
});

test('heal-or-heart replaces the Reading break and the Patched Coat heart: no automatic heal is left at those points', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.ok(!/\+1 ♥ Reading break/.test(src), 'no "+1 ♥ Reading break"');
  assert.ok(!/\+1 ♥ Patched Coat/.test(src));
  assert.ok(!/Lifetime Membership/.test(src));
  assert.match(src, /game\.healPick = healPickDue\(/);
  // the choice is the only thing that heals at those points: both options are explicit
  assert.match(src, /name: 'Full heal'/); assert.match(src, /name: '\+1 max heart'/);
  for (const u of UPGRADES.filter((x) => x.kind === 'perk')) assert.ok(!/heal/i.test(u.desc), `${u.id} no longer heals`);
});

test('Head Start and Bookend Brace gain text match the new behaviour', () => {
  const hs = RENOVATIONS.find((r) => r.id === 'headstart');
  assert.match(hs.gain, /first perk/); assert.equal(hs.at(1), 'Choose your first perk before room 1'); assert.equal(hs.at(2), 'Choose your first 2 perks before room 1');
  assert.match(KITS.find((k) => k.id === 'brace').gain, /Spine Breaker 1\/3.*25%/);
  assert.match(KITS.find((k) => k.id === 'coat').gain, /Heal-or-heart/);
});

test('every perk text is plain: no px or rad', () => {
  for (const u of UPGRADES) assert.ok(!/\b(px|rad)\b/.test(`${u.desc} ${u.fx || ''} ${(u.quick || []).join(' ')}`), u.id);
});

test('the migrated codex is written back on load, and the Paused screen hides the pick toast', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(src, /saveCodex\(\);   \/\/ write the migration back once/);
  assert.match(src, /game\.state = 'paused';\n  \$\('#toast'\)\.hidden = true;/);
});
