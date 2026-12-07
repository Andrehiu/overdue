// The Book Courier (v1.26.0): the pure rules behind the new player sprite and HUD hearts. No DOM, unit-tested.
import { cleanKitField } from './kits.js';

/** Gold studs on the satchel clasp: one per kit packed (0-3). `kit` is game.kit, the comma list of active kit ids. */
export const studCount = (kit) => { const k = cleanKitField(kit); return k ? k.split(',').length : 0; };

export const HEART_ICONS_MAX = 5;
/** How the HUD shows health: a heart icon per max HP up to 5, otherwise one heart and "♥ × N". */
export function heartsView(maxHp, hp) {
  return maxHp <= HEART_ICONS_MAX ? { icons: maxHp, full: Math.max(0, Math.min(maxHp, hp)), label: null } : { icons: 0, full: 0, label: `♥ × ${Math.max(0, hp)}` };
}
