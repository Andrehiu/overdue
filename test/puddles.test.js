// Damp puddles: drawn exactly as wide as they slow, one outline for a pool of them, plain to see until the slowing ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
stubCanvas();
const { puddleEdge, puddleAlpha } = await import('../src/art/puddles.js'), { PUDDLE, puddleReach, inPuddle } = await import('../src/editions.js');

const R = puddleReach(11);   // 11 = the player's radius
const points = (list) => { const out = []; puddleEdge({ moveTo: (x, y) => out.push([x, y]), lineTo: (x, y) => out.push([x, y]) }, list, R); return out; };
test('the drawn edge is where the slowing ends', () => {
  const p = { x: 100, y: 80, t: 0 }, edge = points([p]); assert.ok(edge.length > 20);
  for (const [x, y] of edge) { const a = Math.atan2(y - 80, x - 100); assert.ok(inPuddle([p], 100 + Math.cos(a) * (R - 0.5), 80 + Math.sin(a) * (R - 0.5), 11) && !inPuddle([p], 100 + Math.cos(a) * (R + 0.5), 80 + Math.sin(a) * (R + 0.5), 11)); }
});
test('puddles that touch share one edge, and none is lost', () => {
  const list = [{ x: 100, y: 80, t: 0 }, { x: 118, y: 84, t: 0.4 }]; for (const [x, y] of points(list)) assert.ok(list.every((p) => Math.hypot(x - p.x, y - p.y) > R - 3), `${x},${y} lies inside the pool`);
  assert.equal(points([list[0], { x: 400, y: 80, t: 0 }]).length, points([list[0]]).length * 2);
});
test('a puddle never fades out while it still slows', () => { for (let t = 0; t <= PUDDLE.life; t += 0.05) assert.ok(puddleAlpha({ t }, PUDDLE.life) >= 0.6); });
