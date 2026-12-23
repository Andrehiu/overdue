// Our own icons in place of system emoji, wherever a menu shows one. The rules files keep their emoji (they are plain data and still reach
// canvas banners); this turns each into the drawing for that perk, combo, Masterwork, Renovation, kit or door.
import { icon, pairIcon, bestIcon } from './art/menu-icons.js';
import { UPGRADES } from './upgrades.js';
import { RENOVATIONS } from './meta.js';
import { KITS } from './kits.js';
import { DOORS } from './doors.js';

const MAP = new Map([['🪙', (c) => icon('coin', c)], ['🎒', (c) => icon('headstart', c)], ['🏆', (c) => icon('trophy', c)], ['🔓', (c) => icon('lock', c)], ['💖', (c) => icon('heart', c)], ['❤️', (c) => icon('heartplus', c)],
  ['🚶', (c) => icon('walk', c)], ['📲', (c) => icon('phone', c)], ['✨', (c) => icon('rare', c)], ['⏱', (c) => icon('timer', c)]]);
const put = (emoji, draw) => { if (emoji.length > 1 && !MAP.has(emoji)) MAP.set(emoji, draw); };
/** The drawing for an upgrade: a perk or cursed book its own, a combo its two perks, a Masterwork its perk on a gold rosette. */
export const upgradeIcon = (u, cls) => (u.kind === 'combo' ? pairIcon(...u.requires, cls) : u.kind === 'master' ? bestIcon(u.requires[0], cls) : icon(u.id, cls));
for (const u of UPGRADES) put(u.icon, (c) => upgradeIcon(u, c));
for (const x of [...Object.values(DOORS), ...KITS, ...RENOVATIONS]) put(x.icon, (c) => icon(x.id, c));

const ANY = new RegExp(`(${[...MAP.keys()].sort((a, b) => b.length - a.length).join('|')})\\uFE0F?`, 'u');
/** `text` as nodes, each known emoji drawn by us. */
export function iconNodes(text) {
  return String(text).split(ANY).filter(Boolean).map((part) => {
    const draw = MAP.get(part);
    if (!draw) return document.createTextNode(part);
    const t = document.createElement('template'); t.innerHTML = draw('m-ico');
    return t.content.firstChild;
  });
}
/** Sets an element's text, with our icons in it. */
export const setText = (el, text) => el.replaceChildren(...iconNodes(text));
/** Sets the label of a button that also holds a caption: everything before its .cap. */
export function setLabel(btn, text) { const cap = btn.querySelector('.cap'); btn.replaceChildren(...iconNodes(text), ...(cap ? [cap] : [])); }
/** Fixed text already on the page. */
export function iconize(root) {
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), found = [];
  while (w.nextNode()) if (ANY.test(w.currentNode.data)) found.push(w.currentNode);
  for (const n of found) n.replaceWith(...iconNodes(n.data));
}
/** An element of `cls` holding one upgrade's icon. */
export function iconEl(u, cls = 'icon') { const s = document.createElement('span'); s.className = cls; s.innerHTML = upgradeIcon(u, 'm-ico'); return s; }
