import test from 'node:test';
import assert from 'node:assert/strict';
import { newsFor, seenFlag, rescueFlag, playedFlag, isLibrarianFlag, isFresh } from '../src/librarian-news.js';
import { normalizeTips } from '../src/upgrades.js';
import { encodeBackup, decodeBackup } from '../src/backup.js';

const news = (o) => newsFor({ picked: 'courier', worked: 'courier', wing: 1, ...o });
const all = ['cat', 'janitor', 'archivist', 'deputy'];

test('one screen a chapter end: the oldest waiting first, the rest later, in the order rescued', () => {
  const seen = [];
  for (const id of ['janitor', 'cat']) { const n = news({ rescued: ['janitor', 'cat', 'cat'], seen }); assert.deepEqual(n, { show: id, quiet: [] }); seen.push(seenFlag(id)); }
  assert.equal(news({ rescued: ['janitor', 'cat'], seen }).show, null);
});

test('freed in this very chapter goes first; freed in another waits its turn', () => {
  const seen = [rescueFlag('deputy', 4)];
  assert.equal(news({ rescued: all, seen, wing: 4 }).show, 'deputy');
  assert.equal(news({ rescued: all, seen, wing: 1 }).show, 'cat');
});

test('the one picked or working is old news: seen, no screen, except when freed in this chapter', () => {
  assert.deepEqual(news({ rescued: all, picked: 'cat', worked: 'janitor' }), { show: 'archivist', quiet: ['cat', 'janitor'] });
  assert.deepEqual(news({ rescued: ['cat'], picked: 'cat' }), { show: null, quiet: ['cat'] });
  assert.deepEqual(news({ rescued: ['cat'], seen: [rescueFlag('cat', 1)], picked: 'cat' }), { show: 'cat', quiet: [] });
});

test('never the courier, unknown ids, endless or tester mode', () => {
  assert.equal(news({ rescued: ['courier', 'ghost', 'cat'], known: ['courier', 'cat'] }).show, 'cat');
  assert.deepEqual(news({ rescued: ['cat'], story: false, picked: 'cat' }), { show: null, quiet: [] });
  assert.deepEqual(news({ rescued: ['cat'], tester: true }), { show: null, quiet: [] });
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
