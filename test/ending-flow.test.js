// The ending, step by step (src/ending-flow.js): the words as the owner read them, and what a tap may do when.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STEPS, SAY, LINE_AT, FULL, STAMP, ENDING_FLAG, newEnding, pass, tap, view } from '../src/ending-flow.js';
import { isStoryFlag } from '../src/letter.js';
import { normalizeTips } from '../src/upgrades.js';
const run = (e, s, motion = true) => { let thumps = 0; for (let i = 0; i < s * 60; i++) thumps += pass(e, 1 / 60, motion); return thumps; };

test('the words are the script, at most two short lines at a time', () => {
  assert.deepEqual(STEPS.flatMap((s) => SAY[s]), ["He doesn't disappear. He holds out a book.", '"Nobody has ever read this far."', 'You turn to the back. The card is empty.', 'O. Verdue. It was his name all along.', 'Borrowed once. By you.']);
  for (const s of STEPS) { assert.ok(SAY[s].length <= 2 && SAY[s].every((l) => l.length <= 60)); assert.equal(LINE_AT[s].length, SAY[s].length); assert.ok(FULL[s] > LINE_AT[s].at(-1)); }
});
test('a tap meant for the fight does nothing, and never stamps', () => {
  const e = newEnding(); run(e, 0.9); assert.equal(tap(e), null); assert.equal(tap(e, 'skip'), null); run(e, 0.2);
  assert.equal(tap(e), 'show'); assert.equal(e.step, 'offer'); assert.equal(tap(e), 'next'); assert.equal(e.step, 'card');
  for (const on of ['go', 'beside']) assert.equal(tap(e, on), null, 'drumming on the screen does not stamp'); run(e, 1.1);
  assert.equal(tap(e, 'beside'), 'hop'); assert.equal(e.step, 'card'); assert.equal(tap(e), 'stamp'); assert.equal(e.step, 'name');
});
test('the stamp lands once, is read as OVERDUE, then the letters slide apart, then the line comes', () => {
  for (const motion of [true, false]) {
    const e = { ...newEnding(), step: 'name' }, seen = []; let thumps = 0; for (let i = 0; i < 300; i++) { thumps += pass(e, 1 / 60, motion); seen.push({ t: e.t, ...view(e, motion) }); }
    assert.equal(thumps, 1); const landed = seen.find((v) => v.stamp > 0), apart = seen.find((v) => v.split > 0), done = seen.find((v) => v.split === 1), line = seen.find((v) => v.lines[0].a > 0);
    assert.ok(apart.t - landed.t > 1.2 && line.t > done.t - 0.01, JSON.stringify([landed.t, apart.t, done.t, line.t]));
    if (!motion) assert.ok(seen.every((v) => v.shake === 0 && v.tool === 0 && (v.split === 0 || v.split === 1)));
  }
  const e = { ...newEnding(), step: 'name' }; pass(e, STAMP.down + 0.5); assert.equal(tap(e), null, 'the word is read first'); pass(e, 0.6); assert.equal(tap(e), 'show'); assert.equal(view(e).split, 1); assert.equal(tap(e), 'next'); assert.equal(e.step, 'dawn');
  let t = 0; for (; tap(e) !== 'done'; t += 0.1) pass(e, 0.1); assert.ok(t >= 1.19 && t < 1.35, `quick taps leave the last line alone for 1.2 s: ${t}`);
});
test('the first time there is no Skip; after that one tap goes to the result from every step', () => {
  for (const step of STEPS) { assert.equal(tap({ ...newEnding(false), step, t: 9 }, 'skip'), null); assert.equal(tap({ ...newEnding(true), step, t: 1 }, 'skip'), 'done'); }
});
test('the flag lives in the tips and survives "Show tips again"', () => { assert.ok(isStoryFlag(ENDING_FLAG) && !isStoryFlag('endless-run')); assert.deepEqual(normalizeTips({ seen: [ENDING_FLAG] }).seen, [ENDING_FLAG]); });
