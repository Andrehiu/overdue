import test from 'node:test';
import assert from 'node:assert/strict';
import { bannerDuration, bannerAlpha, clearOfLanding, LANDING_R } from '../src/banner.js';

test('boss banners last 1.2 s, others 2.4 s, an explicit duration wins', () => {
  assert.equal(bannerDuration(true), 1.2);
  assert.equal(bannerDuration(false), 2.4);
  assert.equal(bannerDuration(), 2.4);
  assert.equal(bannerDuration(false, 1.2), 1.2);
});

test('banner fade uses the banner\'s own duration', () => {
  assert.equal(bannerAlpha(1.2, 1.2), 0);          // just started
  assert.equal(bannerAlpha(0.6, 1.2), 1);          // fully faded in
  assert.equal(bannerAlpha(0.1, 1.2) < 1, true);   // fading out
  assert.equal(bannerAlpha(0, 1.2), 0);
});

test('the room banner keeps clear of the ring where a boss lands', () => {
  const free = (y, h, s) => y >= s.y + s.r || y + h <= s.y - s.r;
  for (const y of [90, 130, 171, 205, 285]) { const s = { y: y / 1.5, r: LANDING_R / 1.5 }; assert.ok(free(clearOfLanding(76, 106, s), 106, s), `${y}`); }
  assert.equal(clearOfLanding(76, 106, null), 76); assert.equal(clearOfLanding(76, 106, { y: 300, r: 40 }), 76, 'out of the way: it stays');
});
