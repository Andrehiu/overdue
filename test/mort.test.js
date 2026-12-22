// Mort Script's rules: books can't hurt him, noise beside him brings The Quiet One, and he never flees for ever.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MORT, newMort, mortStep, besideHim, bait, struck, untouched, fanAngles } from '../src/mort.js';
import { Rng } from '../src/util.js';

const DT = 1 / 60;
const env = (over = {}) => ({ W: 900, H: 420, player: { x: 700, y: 300, r: 11 }, rng: new Rng(1), coming: false, phase: 1, ...over });
function run(m, e, s) { const all = []; for (let t = 0; t < s; t += DT) all.push(...mortStep(m, DT, e)); return all; }

test('noise beside him carries: a dash or a SHHH! does, a footstep or a throw does not, and distance ends it', () => {
  const m = newMort(450, 140), near = { x: 500, y: 180 };
  for (const [loud, ok] of [[0.05, false], [0.1, false], [0.25, true], [1, true]]) assert.equal(besideHim(m, near, loud), ok, `loud ${loud}`);
  assert.equal(besideHim(m, { x: 450 + MORT.beside + 1, y: 140 }, 1), false);
});

test('after a blow he reels, and the next noise cannot carry until the guard is down', () => {
  const m = newMort(450, 140);
  bait(m); struck(m);
  assert.equal(m.state, 'hit'); assert.equal(m.strikes, 1); assert.equal(m.baited, 0);
  assert.equal(besideHim(m, { x: 450, y: 140 }, 1), false);
  run(m, env(), MORT.guard + 0.1);
  assert.equal(besideHim(m, { x: 450, y: 140 }, 1), true);
});

test('scared while The Quiet One comes: he stays where it can reach him, and is himself again if it gives up', () => {
  const m = newMort(450, 140), e = env({ coming: true });
  run(m, e, 6);
  assert.equal(m.state, 'scared'); assert.deepEqual([m.x, m.y], [450, 140]);
  e.coming = false; run(m, e, DT);
  assert.equal(m.state, 'idle');
});

test('a book only makes him show it, and never cuts a warning short', () => {
  const m = newMort(450, 140);
  untouched(m); assert.equal(m.state, 'untouched');
  run(m, env(), MORT.untouched + DT); assert.equal(m.state, 'idle');
  m.state = 'warnCape'; untouched(m); assert.equal(m.state, 'warnCape');
});

test('every attack is warned for at least 0.8 s, and all three come', () => {
  const m = newMort(450, 140), e = env(), seen = {};
  let warned = null;
  for (let t = 0; t < 40; t += DT) {
    for (const v of mortStep(m, DT, e)) if (v.type === 'state') {
      if (v.to.startsWith('warn')) warned = { to: v.to, at: t };
      else if (['quill', 'cape', 'pages'].includes(v.to)) { assert.ok(t - warned.at >= 0.8, `${v.to} after ${(t - warned.at).toFixed(2)} s`); seen[v.to] = true; }
    }
    if (t > 20) e.player = { x: m.x + 60, y: m.y, r: 11 };
  }
  assert.deepEqual(Object.keys(seen).sort(), ['cape', 'pages', 'quill']);
});

test('the pages leave an opening each side of the player', () => {
  const m = newMort(450, 140), e = env();
  for (let t = 0; t < 30; t += DT) if (mortStep(m, DT, e).some((v) => v.type === 'pages')) break;
  const a = fanAngles(m);
  const gaps = a.slice(1).map((x, i) => ({ mid: (x + a[i]) / 2 - m.aim, w: x - a[i] })).filter((g) => g.w > MORT.pages.step * 2);
  assert.ok(gaps.some((g) => g.mid < 0) && gaps.some((g) => g.mid > 0), JSON.stringify(gaps));
});

test('one line of help after 15 s without a blow, once; none if he has been struck', () => {
  const m = newMort(450, 140);
  assert.equal(run(m, env(), MORT.hint - 0.1).filter((v) => v.type === 'hint').length, 0);
  assert.equal(run(m, env(), 30).filter((v) => v.type === 'hint').length, 1);
  const n = newMort(450, 140); struck(n);
  assert.equal(run(n, env(), 30).filter((v) => v.type === 'hint').length, 0);
});
