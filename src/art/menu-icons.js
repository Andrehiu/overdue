// Menu icons drawn by us (2.2 menu style, not wired in yet): SVG text in a 48 x 48 box, ink outlines like the cast. Pure strings: no DOM, no network.
//   icon(name, cls) -> '<svg ...>'   names: coin and the ids of RENOVATIONS in src/meta.js.   MENU_ICONS lists them.
const I = '#140a08', G = '#ffd54a', P = '#fff4d8', T = '#2bb3a3', R = '#d8464f', B = '#3f7fd6', W = '#a56c43';
const shape = (d, fill, w = 3) => `<path d="${d}" fill="${fill}" stroke="${I}" stroke-width="${w}"/>`, line = (d, c = I, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const ring = (x, y, r, fill, w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${I}" stroke-width="${w}"/>`;
const coin = (x, y, r) => `${ring(x, y, r, G)}<circle cx="${x}" cy="${y}" r="${r * 0.58}" fill="none" stroke="#c9941c" stroke-width="${r * 0.17}"/><path d="M${x - r * 0.62} ${y - r * 0.3}a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.5} -${r * 0.42}" fill="none" stroke="#fff6cf" stroke-width="${r * 0.17}"/>`;
const ART = {
  coin: coin(24, 24, 20),
  spines: shape('M9 7h9v34H9z', R) + shape('M18 11h10v30H18z', B) + shape('M29.5 12.5l8.5-2.6 9 29-8.5 2.600z', T) + line('M9 14h9M9 34h9M18 18h10M18 34h10', G, 2.6),
  armchair: shape('M12 25V14q0-7 7-7h10q7 0 7 7v11z', '#d8646c') + shape('M5 23q0-4 4-4t4 4v7h22v-7q0-4 4-4t4 4v15H5z', R) + line('M10 38v5M38 38v5', I, 4) + line('M17 13h8', '#ffc2c2', 2.6),
  chute: shape('M8 42V17Q8 6 24 6t16 11v25z', B) + shape('M14 18h20v7H14z', '#1b1330') + shape('M18 11h12v11H18z', P, 2.6) + line('M8 33h32', I, 2.6),
  shoes: shape('M5 35V18q6 4 11 0l3-3 11 11q13 1 13 9z', T) + shape('M4 34h40v6H4z', P) + line('M20 23l5-3M25 27l5-3', P, 2.8),
  catalogue: shape('M6 7h36v34H6z', W) + shape('M10 11h13v11H10zM25 11h13v11H25zM10 26h13v11H10zM25 26h13v11H25z', '#d39a68', 2.4) + line('M14 17h5M29 17h5M14 32h5M29 32h5', G, 3),
  headstart: shape('M17 13V9q0-4 7-4t7 4v4', 'none') + shape('M9 43V24q0-13 15-13t15 13v19z', '#8a5a2b') + shape('M14 28h20v11H14z', '#c98a45') + line('M14 32h20', I, 2.4) + ring(24, 32.5, 2.4, G, 2),
  librarycard: shape('M4 11h40v27H4z', P) + shape('M4 11h40v7H4z', T) + ring(14, 26, 4.4, '#f1c27d', 2.4) + line('M8 35q6-6 12 0', I, 2.4) + line('M25 25h14M25 31h10', '#8b7561', 3),
  renewals: line('M38 17A16 16 0 0 0 10 19', I, 10) + line('M10 31A16 16 0 0 0 38 29', I, 10) + shape('M41 8v13H28z', T) + shape('M7 40V27h13z', T) + line('M36.5 17.500A15.5 15.5 0 0 0 11 19', T, 4.6) + line('M11.5 30.500A15.5 15.5 0 0 0 37 29', T, 4.6),
  collector: coin(17, 31, 12) + coin(31, 18, 13),
  secondwind: shape('M24 42C8 31 5 24 5 17.5 5 11 9.5 7 15 7c4 0 7 2 9 5.500C26 9 29 7 33 7c5.5 0 10 4 10 10.500C43 24 40 31 24 42z', R) + line('M24 33V19M17.5 25L24 18.5 30.5 25', P, 4.4),
};
export const MENU_ICONS = Object.keys(ART);
export const icon = (name, cls = 'm-ico') => `<svg class="${cls}" viewBox="0 0 48 48" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ART[name] || ART.coin}</svg>`;
