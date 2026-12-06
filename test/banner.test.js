import test from 'node:test';
import assert from 'node:assert/strict';
import { bannerDuration, bannerAlpha } from '../src/banner.js';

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
