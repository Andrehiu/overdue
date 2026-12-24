// Banner timing (v1.21.2). Pure, so the durations are unit-tested.
export const BANNER_SECS = 2.4;        // room / wave / clear banners: big strip across the middle
export const BOSS_BANNER_SECS = 1.2;   // boss intro: short, in the top strip, so it never hides the first attacks

/** Seconds a banner stays up: bosses 1.2, everything else 2.4 unless a duration is given. */
export function bannerDuration(boss = false, secs) { return secs ?? (boss ? BOSS_BANNER_SECS : BANNER_SECS); }

/** Fade in/out alpha (0..1) for a banner with `left` seconds remaining out of `dur`. */
export function bannerAlpha(left, dur) { return Math.max(0, Math.min(1, Math.min(left, dur - left) * 3)); }

export const LANDING_R = 74;   // px: the widest a boss's purple landing ring gets (drawTelegraph)
/** Top of the middle strip (`y`, height `h`): below a landing ring at `spot` = { y, r } when it would cover it. */
export const clearOfLanding = (y, h, spot) => (spot && y < spot.y + spot.r && y + h > spot.y - spot.r ? spot.y + spot.r + 4 : y);

const meet = (a, b) => !!b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
/** Where a boss's name strip lies ({ x: its middle, y: its top, w }, HUD px): at the top, or, when he stands there, just below him, below the player,
 *  or beside him, on the wider side. boss, player = { x, y, w, h }; floor = the lowest its bottom may come (his line and his bar are under it). */
export function stripSpot(UW, w, h, boss, player, floor) {
  const at = (x, y, wide = w) => ({ x, y, w: wide }), box = (q) => ({ x: q.x - q.w / 2, y: q.y, w: q.w, h }), top = at(UW / 2, 56);
  if (!meet(box(top), boss)) return top;
  for (const y of [boss.y + boss.h + 6, Math.max(boss.y + boss.h, player.y + player.h) + 6]) { const q = at(UW / 2, y); if (y + h <= floor && !meet(box(q), player)) return q; }
  const left = boss.x, right = UW - boss.x - boss.w, wide = Math.min(w, Math.max(left, right) - 70);
  return at(left >= right ? left - 10 - wide / 2 : UW - right + 10 + wide / 2, 120, wide);
}
