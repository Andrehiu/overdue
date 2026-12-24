import test from 'node:test';
import assert from 'node:assert/strict';
import { pendingLibrarians, seenFlag, playedFlag, isLibrarianFlag, isFresh } from '../src/librarian-news.js';
import { normalizeTips } from '../src/upgrades.js';
import { encodeBackup, decodeBackup } from '../src/backup.js';

test('pending: rescued and unseen, in rescue order, once each', () => {
  assert.deepEqual(pendingLibrarians({ rescued: ['janitor', 'cat', 'cat'], seen: [] }), ['janitor', 'cat']);
  assert.deepEqual(pendingLibrarians({ rescued: ['janitor', 'cat'], seen: [seenFlag('janitor')] }), ['cat']);
  assert.deepEqual(pendingLibrarians({ rescued: ['cat'], seen: [seenFlag('cat')] }), []);
});

test('pending: an old save with no flags queues everyone already rescued', () => {
  assert.deepEqual(pendingLibrarians({ rescued: ['cat', 'archivist'], seen: ['firstrun'] }), ['cat', 'archivist']);
  assert.deepEqual(pendingLibrarians({ rescued: undefined }), []);
});

test('pending: never the courier, unknown ids, endless or tester mode', () => {
  assert.deepEqual(pendingLibrarians({ rescued: ['courier', 'ghost', 'cat'], known: ['courier', 'cat'] }), ['cat']);
  assert.deepEqual(pendingLibrarians({ rescued: ['cat'], story: false }), []);
  assert.deepEqual(pendingLibrarians({ rescued: ['cat'], tester: true }), []);
});

test('NEW until a shift starts with them; showing the screen does not count', () => {
  assert.equal(isFresh('cat', [seenFlag('cat')]), true);
  assert.equal(isFresh('cat', [playedFlag('cat')]), false);
  assert.equal(isFresh('courier', []), false);
});

test('the flags survive tips repair and the backup code', () => {
  const seen = ['firstrun', seenFlag('cat'), playedFlag('cat')];
  assert.deepEqual(normalizeTips({ seen }).seen, seen);
  assert.ok(seen.filter(isLibrarianFlag).length === 2);
  const back = decodeBackup(encodeBackup({ 'overdue.tips.v1': JSON.stringify({ seen }) }));
  assert.ok(JSON.stringify(back).includes(seenFlag('cat')));
});
