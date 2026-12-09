// v1.27.1 Masterwork reach: owned perks below max are offered more often. Pure rules, no DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rollUpgrades, UPGRADES, OWNED_BIAS, ownedBias, partnerBias, PARTNER_BIAS } from '../src/upgrades.js';
import { Rng } from '../src/util.js';

const perks = UPGRADES.filter((u) => u.kind === 'perk' && u.max === 3);
const count = (owned, rolls = 2000) => {
  const rng = new Rng(7), seen = {};
  for (let i = 0; i < rolls; i++) for (const u of rollUpgrades(rng, owned, 3, { noSpecial: true })) seen[u.id] = (seen[u.id] || 0) + 1;
  return seen;
};

test('an owned 1/3 perk is offered more often than an unowned one; a 3/3 perk never', () => {
  const [a, b] = perks;
  const seen = count({ [a.id]: 1, [b.id]: 3 });
  const other = perks.find((p) => p.id !== a.id && p.id !== b.id && p.weight === a.weight && partnerBias(p, { [a.id]: 1 }) === 1 && partnerBias(a, {}) === 1);
  assert.ok(other, 'comparison perk with equal weight');
  assert.ok(seen[a.id] > seen[other.id] * 1.3, `${seen[a.id]} vs ${seen[other.id]}`);
  assert.equal(seen[b.id] || 0, 0);
});

test('bias table: perks by owned level; cursed books and one-time perks unaffected; partnerBias still applies', () => {
  const p = perks[0], cursed = UPGRADES.find((u) => u.kind === 'cursed');
  assert.deepEqual(OWNED_BIAS.length, 3);
  for (let l = 0; l < 3; l++) assert.equal(ownedBias(p, { [p.id]: l }), OWNED_BIAS[l]);
  assert.equal(ownedBias(cursed, { [cursed.id]: 0 }), 1);
  assert.ok(PARTNER_BIAS > 1);
  const combo = UPGRADES.find((u) => u.kind === 'combo');
  const [x, y] = combo.requires;
  assert.equal(partnerBias(byIdOf(x), { [y]: 1 }), PARTNER_BIAS);
});
const byIdOf = (id) => UPGRADES.find((u) => u.id === id);
