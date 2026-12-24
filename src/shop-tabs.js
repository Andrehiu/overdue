// The Renovations screen's three tabs (2.2): Upgrades, Library, Looks. A panel plugs itself in with onShopTab(); this file
// knows nothing about what is inside one. No state is saved: the screen opens on Upgrades.
export const SHOP_TABS = ['upgrades', 'library', 'looks'];
const renderers = {};
let current = 'upgrades';

/** `render(panel)` is called each time tab `id` is shown (and again when the screen is redrawn). */
export function onShopTab(id, render) { renderers[id] = render; }
export const shopTab = () => current;

/** Show one tab: its button is marked, everything with another `data-tab` is hidden, its renderer runs. */
export function showShopTab(id = current) {
  current = SHOP_TABS.includes(id) ? id : 'upgrades';
  const screen = document.getElementById('shop');
  for (const b of screen.querySelectorAll('[data-shoptab]')) b.setAttribute('aria-selected', String(b.dataset.shoptab === current));
  for (const el of screen.querySelectorAll('[data-tab]')) el.hidden = el.dataset.tab !== current;
  renderers[current]?.(screen.querySelector(`#${current}Panel`));
}
