// The story refactor must change nothing: recompute every recorded number and compare with test/fixtures/fixed.json.
// If a change is intended, re-record with `node scripts/record-fixed.mjs` and say so in the commit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { record, differences, FIXTURE, WINGS_RECORDED, ENDLESS_SEEDS, ENDLESS_WAVES } = await import('../scripts/record-fixed.mjs');

const was = JSON.parse(readFileSync(FIXTURE, 'utf8'));

test('story and endless numbers match the recording', () => {
  const diff = differences(was, JSON.parse(JSON.stringify(record())));
  assert.equal(diff.length, 0, `${diff.length} differences, first:\n${diff.slice(0, 15).join('\n')}`);
});
test('the recording covers every wing, seed and wave', () => {
  assert.equal(Object.keys(was.story).length, WINGS_RECORDED);
  for (const w of Object.values(was.story)) assert.equal(Object.keys(w.room).length, w.rooms);
  assert.equal(Object.keys(was.endless).length, ENDLESS_SEEDS.length);
  for (const e of Object.values(was.endless)) assert.equal(Object.keys(e).length, ENDLESS_WAVES);
});
test('a mismatch names the wing, room and field', () => {
  const now = JSON.parse(JSON.stringify(was));
  now.story[3].room[5].fines += 1;
  now.endless[2][7].spawns = 'x';
  const diff = differences(was, now);
  assert.match(diff[0], /^story wing 3 room 5 fines: was \d+, now \d+$/);
  assert.match(diff[1], /^endless seed 2 wave 7 spawns: /);
});
