// The Book Courier (v1.26.0): the pure rules behind the new player sprite and HUD hearts. No DOM, unit-tested.
import { cleanKitField } from './kits.js';

/** Gold studs on the satchel clasp: one per kit packed (0-3). `kit` is game.kit, the comma list of active kit ids. */
export const studCount = (kit) => { const k = cleanKitField(kit); return k ? k.split(',').length : 0; };

export const HEART_ROW = 5, HEART_TIERS = 4;
/** How the HUD shows health: never more than 5 hearts, one row. Every 5 extra max health adds a colour (1 pink, 2 gold, 3 teal, 4 purple).
 *  Per heart: `fill` = its top colour still held (0 = empty), `cap` = its top colour when healed. `more` (a "+") past 20 max health. Display only. */
export function heartsView(maxHp, hp) {
  const max = Math.max(0, Math.round(maxHp)), have = Math.max(0, Math.min(max, Math.ceil(hp)));
  const tiers = (n, i) => Math.max(0, Math.min(HEART_TIERS, Math.ceil((n - i) / HEART_ROW)));
  return { hearts: Array.from({ length: Math.min(HEART_ROW, max) }, (_, i) => ({ fill: tiers(have, i), cap: tiers(max, i) })), more: max > HEART_ROW * HEART_TIERS };
}
/** The one-time gold-heart tip: due the first time a heart is gold. */
export const goldTipDue = (maxHp, seen) => !seen && Math.round(maxHp) > HEART_ROW;
