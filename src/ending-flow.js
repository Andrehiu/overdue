// The ending, step by step (2.1.0; the words are docs/plans/story.md): he holds out a book, the empty card, the player's stamp, the name in it,
// and the morning after. Pure: what a tap does and what is on the screen at which moment. Drawing: src/art/finale.js. Screen: src/pictures.js.
import { ENDING_FLAG } from './letter.js';
export const STEPS = ['offer', 'card', 'name', 'dawn'];
export const SAY = {
  offer: ["He doesn't disappear. He holds out a book.", '"Nobody has ever read this far."'],
  card: ['You turn to the back. The card is empty.'],
  name: ['O. Verdue. It was his name all along.'],
  dawn: ['Borrowed once. By you.'],
};
export const HINT = { offer: 'Tap to go on', card: 'Tap the stamp', name: 'Tap to go on', dawn: 'Tap to go on' };
/** No tap counts in the first second of the ending (the last shot of the fight), nor on the stamp before it has been seen for a second. */
export const TAP_AFTER = 1;
/** Seconds into the step: when each line comes, and when everything is there. */
export const LINE_AT = { offer: [0.4, 2.2], card: [0.3], name: [3], dawn: [0.5] };
export const FULL = { offer: 2.8, card: 0.9, name: 3.6, dawn: 1.2 };
/** The stamp: it comes down, lands, is read as OVERDUE, and the letters slide apart. */
export const STAMP = { down: 0.3, read: 1.6, split: 0.9 };
/** In `overdue.tips.v1` from the moment the stamp has landed: his name stands on the books, and the ending can be skipped. */
export { ENDING_FLAG };   // letter.js defines it: the letter is signed by it

const clamp01 = (v) => Math.max(0, Math.min(1, v)), ease = (k) => k * k * (3 - 2 * k);
export const newEnding = (seen = false) => ({ step: 'offer', t: 0, seen: !!seen, landed: false });
/** Time passes. True once: the stamp lands now (the thump). */
export function pass(e, dt, motion = true) {
  e.t += Math.max(0, dt);
  if (e.step !== 'name' || e.landed || e.t < (motion ? STAMP.down : 0)) return false;
  e.landed = true; return true;
}
const go = (e, step) => { e.step = step; e.t = 0; };
/**
 * A tap. on = 'go' (anywhere; in the card step: the stamp itself), 'beside' (the card step, not on the stamp) or 'skip'. Returns what happened:
 * null (too early), 'show' (the rest of this step at once), 'next', 'stamp', 'hop' (the stamp shows where it is) or 'done' (on to the result).
 */
export function tap(e, on = 'go') {
  if (e.t < TAP_AFTER && (e.step === 'offer' || e.step === 'card')) return null;
  if (on === 'skip') return e.seen ? 'done' : null;
  if (e.step === 'card') { if (on !== 'go') return 'hop'; go(e, 'name'); return 'stamp'; }
  if (e.step === 'name' && e.t < STAMP.down + (e.seen ? 0 : 1)) return null;   // the word is read before the letters move
  if (e.step === 'dawn' && e.t < FULL.dawn) return null;   // the last line is never tapped away unread
  if (e.t < FULL[e.step]) { e.t = FULL[e.step]; return 'show'; }
  if (e.step === 'dawn') return 'done';
  go(e, STEPS[STEPS.indexOf(e.step) + 1]); return 'next';
}
/** What shows now. lines = [{ s, a }] · hint = 0..1 · stamp, split = 0..1 for drawLibraryCard · tool = the stamp's way: 0 at rest, 1 on the card · shake 0..1 */
export function view(e, motion = true) {
  const { step, t } = e, fade = (from, s = 0.45) => (motion ? clamp01((t - from) / s) : t >= from ? 1 : 0), name = step === 'name', down = motion ? STAMP.down : 0;
  const since = t - down;
  return {
    step, lines: SAY[step].map((s, i) => ({ s, a: fade(LINE_AT[step][i]) })), hint: fade(step === 'card' ? TAP_AFTER - 0.2 : FULL[step], 0.3),
    stamp: !name || since < 0 ? 0 : motion ? 0.7 + 0.3 * clamp01(since / 0.2) : 1,   // it is under the tool until it has landed: 0.7 is where drawLibraryCard lands it
    split: name ? (motion ? ease(clamp01((since - STAMP.read + 0.3) / STAMP.split)) : since >= STAMP.read ? 1 : 0) : 0,
    tool: !name || !motion ? 0 : since < 0 ? (t / down) ** 2 : 1 - ease(clamp01((since - 0.16) / 0.5)),
    shake: name && motion && since >= 0 ? Math.max(0, 1 - since / 0.3) ** 2 : 0,
  };
}
