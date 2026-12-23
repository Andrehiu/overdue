// A boss is big and hit often, so it never turns solid white: the hit lays a faint white copy over the normal drawing. Pure but for faint()'s canvas.
export const BOSS_FLASH = { on: 0.06, gap: 0.33, alpha: 0.34, pulses: 3 };
const last = new WeakMap();

/** Is this boss (or part) lit now? A hit shows 60 ms, a new one at most every 0.33 s; a phase change (trans counts down from total) gives three pulses instead. */
export function bossLit(o, now, hit, trans = 0, total = 1) {
  if (trans > 0) return (((1 - trans / total) * BOSS_FLASH.pulses) % 1) < 0.3;
  let at = last.get(o);
  if (hit && (at === undefined || now < at || now - at >= BOSS_FLASH.gap)) last.set(o, (at = now));
  return at !== undefined && now >= at && now - at < BOSS_FLASH.on;
}

/** Run a drawing with every alpha it sets multiplied by a, so the art's own white pose becomes a tint over what is there. */
export function faint(ctx, a, draw) {
  const d = typeof CanvasRenderingContext2D !== 'undefined' && Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'globalAlpha');
  ctx.save();
  if (d) { d.set.call(ctx, a); Object.defineProperty(ctx, 'globalAlpha', { configurable: true, get: () => d.get.call(ctx) / a, set: (v) => d.set.call(ctx, v * a) }); } else ctx.globalAlpha = a;
  try { draw(); } finally { if (d) delete ctx.globalAlpha; ctx.restore(); }
}
