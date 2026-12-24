// v2.0.1: an endless score files itself on this device; submitting renames that row, never adds one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBackend, fileLocal, autoName } from '../src/backend.js';

const KEY = 'overdue.halloffame.v1';
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => { store.set(k, String(v)); }, removeItem: (k) => { store.delete(k); } };
const rows = () => JSON.parse(store.get(KEY));
const run = { name: 'You', score: 500, wave: 4, kills: 30, kit: [] };

test('auto-save then Submit leaves one row, under the typed name, in the old shape', async () => {
  store.clear();
  store.set(KEY, JSON.stringify([{ name: 'Ann', score: 900, wave: 6, kills: 50, at: 1 }]));
  assert.equal(fileLocal(run, 1000), 2);
  const res = await createBackend().submit({ ...run, name: 'Bo' }, 1000);
  assert.equal(res.rank, 2);
  assert.deepEqual(rows().map((r) => r.name), ['Ann', 'Bo']);
  assert.deepEqual(Object.keys(rows()[1]), ['name', 'score', 'wave', 'kills', 'kit', 'at']);
});

test('a score outside the top 50 has no rank and pushes nobody out', () => {
  store.set(KEY, JSON.stringify(Array.from({ length: 50 }, (_, i) => ({ name: 'Ann', score: 1000 + i, wave: 9, kills: 1, at: i }))));
  assert.equal(fileLocal(run, 5000), 0);
  assert.equal(rows().length, 50);
});

test('the remembered name is used when it is a fit one', () => {
  assert.equal(autoName('Ann'), 'Ann');
  for (const bad of [undefined, '', '  ', 'way too long a name', '<b>']) assert.equal(autoName(bad), 'You');
});
