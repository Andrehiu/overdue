import test from 'node:test';
import assert from 'node:assert/strict';
import { SoundEngine } from '../src/audio.js';

const heard = (name, on = true) => {
  const s = new SoundEngine(), parts = [];
  s.ctx = { currentTime: 1 }; s.sfxOn = on; s.tone = s.noise = (o) => parts.push(o);
  s.play(name);
  return parts;
};
const length = (parts) => Math.max(...parts.map((p) => (p.at || 0) + p.dur));
const loud = (parts) => parts.reduce((a, p) => a + p.vol, 0);

test("the ending's stamp: defined, quieter and shorter than the explosion", () => {
  const stamp = heard('stamp'), boom = heard('explode');
  assert.ok(stamp.length >= 2, 'a thump and a click');
  assert.ok(length(stamp) < length(boom) / 2, String(length(stamp)));
  assert.ok(loud(stamp) < loud(boom), String(loud(stamp)));
});

test('the stamp is silent with sound off', () => assert.deepEqual(heard('stamp', false), []));
