// Books 3 and 4: each book's own monsters fill its rooms. Shares are of arrivals over rooms 1 to 8 (not the boss room),
// pooled over many run seeds. Floor rules (The Quiet One, squeakers, arms) are not arrivals and don't count.
import test from 'node:test';
import assert from 'node:assert/strict';

const OWN = { horror: ['whisperer'], western: ['tumble', 'rattler', 'dust', 'vulture'] };
const MIN = [0.2, 0.35, 0.35, 0.35, 0.3];

export async function shares(wing) {
  const { composeRoom } = await import('../src/story.js');
  const { Rng } = await import('../src/util.js');
  const n = {}; let all = 0;
  for (let seed = 1; seed <= 200; seed++) for (let room = 1; room <= 8; room++) {
    for (const s of composeRoom(wing, room, new Rng(seed * 31 + room)).spawns) { n[s.type] = (n[s.type] || 0) + 1; all++; }
  }
  return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, v / all]));
}

for (const [book, first] of [['horror', 19], ['western', 24]]) {
  for (let c = 0; c < 5; c++) {
    test(`wing ${first + c}: the ${book} monsters make up at least ${MIN[c] * 100}% of arrivals, old ones stay in the background`, async () => {
      await import('../src/enemies.js').catch(() => {});
      const got = await shares(first + c);
      const own = OWN[book].reduce((a, t) => a + (got[t] || 0), 0);
      const text = Object.entries(got).map(([k, v]) => `${k} ${(100 * v).toFixed(0)}%`).join(', ');
      assert.ok(own >= MIN[c], `own ${(100 * own).toFixed(0)}% (${text})`);
      for (const [type, v] of Object.entries(got)) if (!OWN[book].includes(type)) assert.ok(v <= (type === 'bunny' ? 0.3 : 0.25), `${type}: ${text}`);
    });
  }
}
