// Ratchet: scripts/qa/run.mjs may not gain fixed-time waits. Fixed waits made QA flaky in v1.21.0, v1.21.2, v1.23.0 and v1.23.1
// (they race hit-stop, spawns, AI wander and slow CI frame pacing). Lower BASELINE whenever you remove one; never raise it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const BASELINE = 186; // unmarked fixed waits allowed in scripts/qa/run.mjs (the count after the flaky-check fixes, December 2026)

export function countUnmarked(src) {
  let n = 0;
  for (const line of src.split('\n')) {
    if (line.includes('fixed-wait ok:')) continue;
    n += (line.match(/waitForTimeout\(|setTimeout\(r/g) || []).length;
  }
  return n;
}

test('QA harness gains no new fixed waits (use stepUntil / __stepUntil / waitForFunction on a state)', () => {
  const n = countUnmarked(readFileSync(new URL('../scripts/qa/run.mjs', import.meta.url), 'utf8'));
  assert.ok(n <= BASELINE,
    `scripts/qa/run.mjs has ${n} unmarked fixed waits (allowed: ${BASELINE}). ` +
    'Do not add page.waitForTimeout() / setTimeout waits to a check. Use window.__stepUntil(fn, maxSteps) or stepUntil() from scripts/qa/timing.mjs (steps the sim until the state flips, with a cap), ' +
    'or page.waitForFunction(state). A wait that is only a screenshot/animation settle may stay if its line ends with `// fixed-wait ok: <reason>`.');
});

test('countUnmarked ignores lines marked fixed-wait ok', () => {
  assert.equal(countUnmarked("await page.waitForTimeout(300); // fixed-wait ok: css settle\nawait page.waitForTimeout(5);"), 1);
});
