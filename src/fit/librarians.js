// The librarians: rules (librarians.js, small-duel.js) to art (art/librarians.js, art/librarians-2.js; both through librarians-2.js). See fit/common.js.
// Use this instead of artState() in librarians.js: that one still speaks an older contract (one 'hiss' act, 'shhh'), which the art does not know.
//   once per frame:  fitLibrarian(s, f, motion)  then  drawLibrarian(ctx, s.id, p, pose, studs, coffee, gs, f) · drawHiss / drawSweep(ctx, p, f) and their Top · drawTrap / drawTrapTop for f.traps · drawDuelReady(ctx, p, f.charge, ...)
//   the small duel:  v = duelView(s), d = s.duel?.d; the ring, hand, button and result are fit/western.js's own with (d, v, ...); the rest is below
import { duelView, librarianState } from '../librarians.js';

const same = (l) => Object.fromEntries(l.map((s) => [s, s]));
/** Rule name -> art act, trap state, duellist figure. */
export const MAP = {
  act: same(['idle', 'run', 'throw', 'dash', 'hiss-windup', 'hiss', 'sweep', 'hurl', 'lay', 'call', 'stare', 'draw', 'shush', 'hurt', 'down', 'cheer']),
  trap: same(['lay', 'armed', 'burst', 'gone']),
  duelist: same(['stare', 'twitch', 'draw', 'beaten']),
};
/** The rescue is the game's to play (planRescue, rescueCleared); the small duel never bluffs. */
export const ART_ONLY = { act: ['trapped', 'freed'], trap: [], duelist: ['bluff'] };

export function fitLibrarian(s, f, motion = true) {
  const st = librarianState(s); f.act = MAP.act[st.name]; f.k = st.k; f.t = s.t; f.motion = motion; f.bucket = st.level; f.angle = st.angle; f.reach = st.reach; f.half = st.half; f.charge = st.charge; f.traps = st.traps;
  if (st.name === 'draw') {   // one draw over two rule states: the book leaves the hand when the rules' shot flies, and the arm stays out for the result
    const v = duelView(s); if (v.state === 'volley') f.k = v.shot ? 0.45 + 0.55 * v.shot : Math.min(0.44, st.k * 3); else if (v.result === 'clean') f.k = 1;
  }
  return f;
}
/** drawCalledOut(ctx, v.e, f) from the call until the ring starts, or null. */
export function fitCalledOut(v, t, f, motion = true) { if (!v || (v.state !== 'stepOut' && v.state !== 'stare')) return null; f.k = v.state === 'stepOut' ? v.k : 1; f.t = t; f.motion = motion; return f; }
/** drawDuelist(ctx, v.e, f) once the stare begins, or null. foe = the player. A clean draw's hat flies when the result comes. */
export function fitDuelist(v, foe, t, f, motion = true) { if (!v || v.state === 'stepOut') return null; f.state = MAP.duelist[v.figure]; f.k = v.k; f.t = t; f.foe = foe; f.motion = motion; return f; }
/** The one book of a clean draw for drawHugeBook, or null. s = SMALL_SHOT of the art. */
export function fitShot(v, p, size, f) {
  if (!v || !v.shot || v.shot >= 1) return null; const q = v.shot; f.x = p.x + (v.e.x - p.x) * q; f.y = p.y + (v.e.y - p.y) * q; f.angle = Math.atan2(v.e.y - p.y, v.e.x - p.x); f.s = size; f.t = q; return f;
}
