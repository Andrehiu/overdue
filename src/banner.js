// Banner timing (v1.21.2). Pure, so the durations are unit-tested.
export const BANNER_SECS = 2.4;        // room / wave / clear banners: big strip across the middle
export const BOSS_BANNER_SECS = 1.2;   // boss intro: short, in the top strip, so it never hides the first attacks

/** Seconds a banner stays up: bosses 1.2, everything else 2.4 unless a duration is given. */
export function bannerDuration(boss = false, secs) { return secs ?? (boss ? BOSS_BANNER_SECS : BANNER_SECS); }

/** Fade in/out alpha (0..1) for a banner with `left` seconds remaining out of `dur`. */
export function bannerAlpha(left, dur) { return Math.max(0, Math.min(1, Math.min(left, dur - left) * 3)); }
