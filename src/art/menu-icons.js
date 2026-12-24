// Menu icons drawn by us: SVG text in a 48 x 48 box, ink outlines like the cast. Pure strings: no DOM, no network.
//   icon(name, cls) -> '<svg ...>'   names (MENU_ICONS): coin and other small signs, the ids of RENOVATIONS, the 12 perks and 3 cursed books, KITS and DOORS.
//   pairIcon(a, b, cls)  two perks side by side (a combo).   bestIcon(name, cls)  a perk on a gold rosette (its Masterwork).
const I = '#140a08', G = '#ffd54a', P = '#fff4d8', T = '#2bb3a3', R = '#d8464f', B = '#3f7fd6', W = '#a56c43', V = '#8f62ff', L = '#7fbf4a';
const shape = (d, fill, w = 3) => `<path d="${d}" fill="${fill}" stroke="${I}" stroke-width="${w}"/>`, line = (d, c = I, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
const edge = (d, c, w = 4) => line(d, I, w + 4.6) + line(d, c, w);   // an outlined line
const ring = (x, y, r, fill, w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${I}" stroke-width="${w}"/>`, dot = (x, y, r, c = I) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const coin = (x, y, r) => `${ring(x, y, r, G)}<circle cx="${x}" cy="${y}" r="${r * 0.58}" fill="none" stroke="#c9941c" stroke-width="${r * 0.17}"/><path d="M${x - r * 0.62} ${y - r * 0.3}a${r * 0.7} ${r * 0.7} 0 0 1 ${r * 0.5} -${r * 0.42}" fill="none" stroke="#fff6cf" stroke-width="${r * 0.17}"/>`;
const HEART = 'M24 42C8 31 5 24 5 17.500 5 11 9.500 7 15 7c4 0 7 2 9 5.500C26 9 29 7 33 7c5.500 0 10 4 10 10.500C43 24 40 31 24 42z';
const bag = shape('M17 13V9q0-4 7-4t7 4v4', 'none') + shape('M9 43V24q0-13 15-13t15 13v19z', '#8a5a2b') + shape('M14 28h20v11H14z', '#c98a45') + line('M14 32h20', I, 2.4) + ring(24, 32.5, 2.4, G, 2);
const star = (n, r0, r1, fill, w = 3) => shape(`${Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, r = i % 2 ? r0 : r1; return `${i ? 'L' : 'M'}${(24 + Math.cos(a) * r).toFixed(1)} ${(24 + Math.sin(a) * r).toFixed(1)}`; }).join('')}z`, fill, w);
const book = (c) => shape('M8 8q0-4 4-4h27v32H12q-4 0-4 4z', c) + shape('M8 40q0-4 4-4h27v8H12q-4 0-4-4z', P);
const CATEYE = (x) => ring(x, 25, 5.9, '#d9a034', 1.8) + dot(x, 25, 3.2) + dot(x - 1.6, 23.2, 1.6, '#ffffff');
const ART = {
  coin: coin(24, 24, 20),
  // Renovations
  spines: shape('M9 7h9v34H9z', R) + shape('M18 11h10v30H18z', B) + shape('M29.5 12.5l8.500-2.600 9 29-8.500 2.600z', T) + line('M9 14h9M9 34h9M18 18h10M18 34h10', G, 2.6),
  armchair: shape('M12 25V14q0-7 7-7h10q7 0 7 7v11z', '#d8646c') + shape('M5 23q0-4 4-4t4 4v7h22v-7q0-4 4-4t4 4v15H5z', R) + line('M10 38v5M38 38v5', I, 4) + line('M17 13h8', '#ffc2c2', 2.6),
  chute: shape('M8 42V17Q8 6 24 6t16 11v25z', B) + shape('M14 18h20v7H14z', '#1b1330') + shape('M18 11h12v11H18z', P, 2.6) + line('M8 33h32', I, 2.6),
  shoes: shape('M5 35V18q6 4 11 0l3-3 11 11q13 1 13 9z', T) + shape('M4 34h40v6H4z', P) + line('M20 23l5-3M25 27l5-3', P, 2.8),
  catalogue: shape('M6 7h36v34H6z', W) + shape('M10 11h13v11H10zM25 11h13v11H25zM10 26h13v11H10zM25 26h13v11H25z', '#d39a68', 2.4) + line('M14 17h5M29 17h5M14 32h5M29 32h5', G, 3),
  headstart: bag,
  librarycard: shape('M4 11h40v27H4z', P) + shape('M4 11h40v7H4z', T) + ring(14, 26, 4.4, '#f1c27d', 2.4) + line('M8 35q6-6 12 0', I, 2.4) + line('M25 25h14M25 31h10', '#8b7561', 3),
  renewals: line('M38 17A16 16 0 0 0 10 19', I, 10) + line('M10 31A16 16 0 0 0 38 29', I, 10) + shape('M41 8v13H28z', T) + shape('M7 40V27h13z', T) + line('M36.5 17.500A15.500 15.500 0 0 0 11 19', T, 4.6) + line('M11.5 30.500A15.500 15.500 0 0 0 37 29', T, 4.6),
  collector: coin(17, 31, 12) + coin(31, 18, 13),
  secondwind: shape(HEART, R) + line('M24 33V19M17.5 25L24 18.500 30.500 25', P, 4.4),
  // perks
  bookmark: shape('M14 4h20v38l-10-9-10 9z', R) + line('M20 12h8', '#ffc2c2', 3) + edge('M4 38q4-9 9-2', G, 3),
  spinebreaker: star(9, 13, 23, '#ff9a3c') + star(9, 6, 12, G, 2),
  plottwist: edge('M40 26a16 16 0 1 1-9-15M33 25a9 9 0 1 1-6-9', V, 5) + shape('M28 3l13 5-9 10z', V, 2.6),
  dewey: ring(24, 24, 20, P) + shape('M33 13l-5 15-9-8z', R, 2.4) + shape('M15 35l5-15 9 8z', T, 2.4) + dot(24, 24, 2.6),
  trilogy: shape('M5 33h36v10H5z', B) + shape('M9 21h34v12H9z', G) + shape('M4 9h34v12H4z', R) + line('M11 9v12M16 21v12M12 33v10', P, 3),
  audiobook: edge('M8 28V24a16 16 0 0 1 32 0v4', '#b46fd0', 5) + shape('M4 26h11v16H9q-5 0-5-5z', V) + shape('M44 26H33v16h6q5 0 5-5z', V),
  leakypen: shape('M41 4l4 4-20 26-10 4 3-11z', B) + shape('M18 27l7 7-10 4z', G, 2.4) + shape('M10 34q6 7 0 11-7-3 0-11z', '#8f62ff', 2.6),
  static: shape('M28 3L9 27h12l-4 18 21-26H26z', '#c8ff4d'),
  popup: shape('M4 40l20-6 20 6v4H4z', P) + star(6, 8, 17, '#ff6fae') + dot(24, 24, 4.4, G) + line('M24 40V36', I, 3),
  librarycat: shape('M6.500 20Q5 6 9.500 6q4 0 8.500 6zM41.500 20Q43 6 38.500 6q-4 0-8.500 6z', '#98a4b8') + shape('M24 9.500C34 9.500 40 14 41.500 21c5.500 6 4 15.500-4 18-4 1.500-9 2-13.500 2s-9.500-.5-13.500-2c-8-2.500-9.500-12-4-18C8 14 14 9.500 24 9.500z', '#98a4b8') + `<ellipse cx="24" cy="33.500" rx="7.500" ry="4.600" fill="#d3deec"/>` + CATEYE(15) + CATEYE(33) + `<path d="M21.500 29.500h5L24 32.500z" fill="#46536b"/>` + line('M19.500 33q2.200 3.400 4.500 0 2.300 3.400 4.500 0', I, 1.8),
  footnotes: edge('M24 7v34M9 15.500l30 17M39 15.500l-30 17', G, 6),
  lastchapter: shape(HEART, '#6d3b52') + shape('M24 42C8 31 5.5 26 5 20h38c-.5 6-3 11-19 22z', R, 0) + shape('M26 8l-6 12 8 5-6 15', 'none', 3.4),
  // cursed books
  bannedbook: book('#3a2a3a') + shape('M15 17q0-8 9-8t9 8q0 5-3 6v5H18v-5q-3-1-3-6z', P, 2.4) + dot(20.5, 18, 2.6) + dot(27.5, 18, 2.6),
  loudreader: shape('M6 19h9L36 6v36L15 29H6z', G) + shape('M10 29h8l3 13h-8z', '#c9941c', 2.6) + line('M41 17q5 7 0 14', I, 3.4),
  lightsout: shape('M15 23h18v20H15z', P) + shape('M24 4q9 9 0 17-9-8 0-17z', '#ff9a3c') + line('M24 23v-4', I, 3) + line('M20 30v7', '#d9c592', 3),
  // kits
  lantern: shape('M16 10q0-6 8-6t8 6', 'none') + shape('M12 10h24v6H12z', W) + shape('M14 16h20v21H14z', G) + shape('M11 37h26v7H11z', W) + shape('M24 20q6 7 0 12-6-5 0-12z', '#ff9a3c', 2),
  brace: shape('M7 6h9v28h26v9H7z', '#9aa7b8') + shape('M20 12h8v22h-8z', R) + shape('M28 16h8v18h-8z', T),
  cart: shape('M7 12h34v19H7z', W) + shape('M12 6h6v17h-6zM20 8h6v15h-6zM28 5h7v18h-7z', B, 2.4) + line('M7 23h34', I, 2.6) + ring(14, 38, 5, P) + ring(34, 38, 5, P),
  badge: shape('M24 4l17 6v13q0 14-17 21Q7 37 7 23V10z', T) + shape('M21 13q3-3 6 0v14h-6z', P, 2.4) + line('M17 33h14', I, 3),
  tote: shape('M9 9h30v30H9z', P) + dot(17, 17, 3.4, R) + dot(31, 17, 3.4, R) + dot(24, 24, 3.4, R) + dot(17, 31, 3.4, R) + dot(31, 31, 3.4, R),
  coat: shape('M15 6h18l10 10-6 7-3-3v23H14V20l-3 3-6-7z', B) + shape('M23 25h8v8h-8z', G, 2.4) + line('M19 6q5 7 10 0', I, 2.6),
  stamp: shape('M18 6q0-3 6-3t6 3q0 6-3 10v8h-6v-8q-3-4-3-10z', W) + shape('M9 24h30v10H9z', R) + line('M11 42h26', R, 4.6),
  // doors
  rare: book('#7f2a38') + star(5, 5, 11, G, 2.2),
  rest: shape('M8 18h26v14q0 10-10 10h-6Q8 42 8 32z', T) + edge('M34 22q9 0 7 7t-9 6', T, 3) + line('M16 5q-4 4 0 8M26 5q-4 4 0 8', P, 3.4),
  mystery: ring(24, 24, 20, '#54407c') + line('M17 19q0-8 7-8t7 7q0 5-7 8v4', P, 5) + dot(24, 36, 3.2, P),
  stacks: shape('M10 44V18Q10 4 24 4t14 14v26z', W) + line('M24 5v39', I, 2.6) + dot(19.5, 27, 2.4, G) + dot(28.5, 27, 2.4, G),
  elite: shape('M5 38l-1-24 11 9 9-16 9 16 11-9-1 24z', G) + dot(24, 29, 4, R) + dot(12, 31, 2.8, B) + dot(36, 31, 2.8, B),
  author: book('#3b1d8f') + `<ellipse cx="24" cy="20" rx="10.500" ry="8" fill="#fff" stroke="${I}" stroke-width="2.600"/>` + dot(25, 20, 4.6, R) + dot(25.5, 20, 2),
  // small signs
  heart: shape(HEART, R) + line('M12 17q1-4 5-4', '#ffc2c2', 3.4),
  heartplus: shape(HEART, R) + line('M24 15v16M16 23h16', P, 5),
  trophy: edge('M12 10H6q0 11 9 12M36 10h6q0 11-9 12', G, 3) + shape('M12 5h24v13q0 13-12 13T12 18z', G) + shape('M21 31h6v6h-6zM14 37h20v7H14z', '#c9941c'),
  lock: line('M15 22v-7a9 9 0 0 1 18 0v7', I, 8) + line('M15 22v-7a9 9 0 0 1 18 0v7', '#cfd8e2', 3.4) + shape('M9 21h30v22H9z', G) + dot(24, 30, 3.4) + line('M24 31v6', I, 3.4),
  shelf: shape('M4 4h40v40H4z', '#6d4329') + shape('M9 9h6v13H9z', R, 2.2) + shape('M15 11h7v11h-7z', G, 2.2) + shape('M26 8h7v14h-7z', B, 2.2) + shape('M33 11h6v11h-6z', T, 2.2) + shape('M10 28h7v12h-7z', T, 2.2) + shape('M22 27h7v13h-7z', R, 2.2) + shape('M29 30h8v10h-8z', P, 2.2) + line('M4 24h40', I, 3),
  timer: ring(24, 28, 15, P) + line('M24 28V18M24 28l7 4', I, 3.4) + line('M24 12V6M19 5h10', I, 4),
  walk: ring(27, 9, 5.5, P) + edge('M26 18l-5 12 8 6 1 9M21 30l-8 12M25 20l9 7', L, 4),
  phone: shape('M13 3h22v42H13z', B) + shape('M17 9h14v26H17z', P, 2.2) + line('M24 31V16M19 21l5-5 5 5', I, 3),
};
export const MENU_ICONS = Object.keys(ART);
const svg = (w, cls, body) => `<svg class="${cls}" viewBox="0 0 ${w} 48" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${body}</svg>`;
export const icon = (name, cls = 'm-ico') => svg(48, cls, ART[name] || ART.coin);
export const pairIcon = (a, b, cls = 'm-ico') => svg(82, `${cls} two`, `${ART[a]}<g transform="translate(34 0)">${ART[b]}</g>`);
export const bestIcon = (a, cls = 'm-ico') => svg(48, cls, `${star(14, 20, 23.4, G, 2)}<g transform="translate(9.600 9.600) scale(.6)">${ART[a]}</g>`);
