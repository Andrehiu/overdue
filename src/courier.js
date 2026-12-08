// The Book Courier (v1.26.0): the pure rules behind the new player sprite and HUD hearts. No DOM, unit-tested.
import { cleanKitField } from './kits.js';

/** Gold studs on the satchel clasp: one per kit packed (0-3). `kit` is game.kit, the comma list of active kit ids. */
export const studCount = (kit) => { const k = cleanKitField(kit); return k ? k.split(',').length : 0; };

export const HEART_ROW = 5, HEART_DRAWN_MAX = 15;
/** How the HUD shows health: always one icon per max HP (filled = current HP), in rows of 5. Debug god mode (huge max HP) draws at most 15 and sets `more`. */
export function heartsView(maxHp, hp) {
  const icons = Math.max(0, Math.min(HEART_DRAWN_MAX, Math.round(maxHp)));
  return { icons, rows: Math.ceil(icons / HEART_ROW), full: Math.max(0, Math.min(icons, Math.ceil(hp))), more: maxHp > HEART_DRAWN_MAX };
}
