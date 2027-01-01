// You see what can be hit: the ring is the shot test's own circle, and no perk makes the librarian look bigger (src/hit-area.js, src/art/hit-ring.js, src/art/dressed.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stubCanvas } from './art-stub.mjs';
import { SHOT_INSET, shotRadius, TOUCH_BODY } from '../src/hit-area.js';
import { isEnemyHue } from '../src/palette.js';
const { calls, ctx } = stubCanvas(), read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const { drawHitRing, RING } = await import('../src/art/hit-ring.js'), { RIM_COLOR } = await import('../src/art/rim.js'), { drawInCostume } = await import('../src/art/dressed.js');
const L = await import('../src/art/looks.js'), { COMBO_PARTS } = await import('../src/art/looks-rules.js'), { makeCourier, poseOf } = await import('../src/courier-motion.js');

test('the ring is the circle the shot test uses', () => {
  const r = Number(/return \{ x: W \/ 2, y: H \/ 2, vx: 0, vy: 0, r: (\d+)/.exec(read('state.js'))[1]), arcs = [], g = ctx();
  assert.equal(shotRadius({ r }), 9);
  g.arc = (...a) => arcs.push(a.slice(0, 3)); drawHitRing(g, 40, 50, shotRadius({ r }));
  assert.deepEqual(arcs, [[40, 50, r - SHOT_INSET]], 'a true circle round the tested point');
  assert.equal(Number(/< \(h\.r \+ player\.r - (\d+)\) \*\* 2 && player\.inv <= 0/.exec(read('main.js'))?.[1]), SHOT_INSET, 'the number in the shot test');
  assert.ok(read('render.js').includes('drawHitRing(ctx, player.x, player.y, shotRadius(player))'), 'the ring sits on the tested point, not on the leaning body');
});
test('ring and outline never look like danger, and the body is drawn small on touch', () => {
  for (const c of [RING.color, RIM_COLOR]) assert.equal(isEnemyHue(c), false, c);
  assert.notEqual(RIM_COLOR, RING.color, 'the only pale line is the ring'); assert.ok(TOUCH_BODY <= 1.05);
});
test('every perk and combo at level 3 paints only on the librarian, as one picture', () => {
  const pose = poseOf(makeCourier(() => 0.5), 1, true), p = { x: 50, y: 60 }, s = { lost: 3, heartsK: 1, streak: 1, who: 'cat', second: 'ink' };
  for (const b of [...L.BUILDS, ...Object.keys(COMBO_PARTS)]) {
    const g = ctx(), seen = []; let layer = null, drawn = 0;
    g.drawImage = () => drawn++;
    const note = (k) => (c) => { layer ??= c; assert.equal(c, layer); seen.push([k, c.globalCompositeOperation]); };
    drawInCostume(g, b, 3, p, pose, 1.05, { p, gs: 1.05 }, 0.4, true, s, note('body'), note('head'), note('face'));
    assert.deepEqual(seen, [['body', 'source-over'], ['head', 'source-atop'], ['face', 'source-atop']], b);
    assert.ok(layer.count.drawImage > 0, `${b}: a costume is drawn`); assert.equal(drawn, 1, b); assert.equal(layer.depth, 0, b);
  }
  assert.equal(calls.nan, 0);
});
