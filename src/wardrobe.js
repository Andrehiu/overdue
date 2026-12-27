// The wardrobe (2.2): outfits for the Book Courier and covers for the books every librarian throws. Only looks: nothing here touches stats.
// Pure module (no DOM), unit-tested in test/wardrobe.test.js. ("Looks" in src/art/looks*.js are the perk builds, something else.)
//
// Saved as ONE optional field in overdue.progress.v1: wardrobe: { own: [ids], outfit, cover }. A save that never bought anything has no such field.

/** The owner's prices (24 Dec 2026): 9,000 fines in all. The first of each row is free. */
export const OUTFITS = [
  { id: 'courier', name: 'Book Courier', cost: 0 },
  { id: 'night', name: 'Night Owl', cost: 900 },
  { id: 'deckhand', name: 'Deckhand', cost: 900 },
  { id: 'sheriff', name: 'Sheriff', cost: 1200 },
  { id: 'gardener', name: 'Gardener', cost: 1200 },
  { id: 'professor', name: 'Professor', cost: 1500 },
];
export const COVERS = [
  { id: 'plain', name: 'Library blue', cost: 0 },
  { id: 'comic', name: 'Comic', cost: 500 },
  { id: 'homework', name: 'Homework', cost: 500 },
  { id: 'news', name: 'Night News', cost: 700 },
  { id: 'atlas', name: 'Old atlas', cost: 800 },
  { id: 'starry', name: 'Starry sky', cost: 800 },
];
const KINDS = { outfit: OUTFITS, cover: COVERS };
const FREE = { outfit: 'courier', cover: 'plain' };
const ALL = [...OUTFITS, ...COVERS];
const itemOf = (id) => ALL.find((i) => i.id === id);
export const kindOf = (id) => (OUTFITS.some((i) => i.id === id) ? 'outfit' : 'cover');

/** What was saved, repaired: unknown ids go, and only what is owned can be worn. Undefined when there is nothing to keep. */
export function normalizeWardrobe(raw) {
  const own = ALL.filter((i) => i.cost && Array.isArray(raw?.own) && raw.own.includes(i.id)).map((i) => i.id);
  if (!own.length) return undefined;
  const on = (kind) => (own.includes(raw[kind]) && kindOf(raw[kind]) === kind ? raw[kind] : FREE[kind]);
  return { own, outfit: on('outfit'), cover: on('cover') };
}

export const wearing = (progress) => ({ outfit: progress.wardrobe?.outfit || FREE.outfit, cover: progress.wardrobe?.cover || FREE.cover });
export const ownsItem = (progress, id) => itemOf(id)?.cost === 0 || !!progress.wardrobe?.own.includes(id);
export const canBuyItem = (progress, id) => !!itemOf(id) && !ownsItem(progress, id) && progress.fines >= itemOf(id).cost;

/** Put on something you own. The same object back when nothing changes. */
export function wearItem(progress, id) {
  if (!itemOf(id) || !ownsItem(progress, id) || wearing(progress)[kindOf(id)] === id) return progress;
  return { ...progress, wardrobe: { own: progress.wardrobe?.own || [], ...wearing(progress), [kindOf(id)]: id } };
}
/** Buy it and put it on. The same object back if it is owned already (a double tap) or costs too much. */
export function buyItem(progress, id) {
  if (!canBuyItem(progress, id)) return progress;
  const own = [...(progress.wardrobe?.own || []), id];
  return wearItem({ ...progress, fines: progress.fines - itemOf(id).cost, wardrobe: { own, ...wearing(progress) } }, id);
}

/** What is on right now, for whatever draws a librarian or a book. state.js keeps it in step with the save. */
export const worn = { ...FREE };
let changed = () => {};
/** `fn(before)` runs when something is taken off, so its sprites can be let go. */
export const onWornChange = (fn) => { changed = fn; };
export function setWorn(progress) {
  const next = wearing(progress), before = { ...worn };
  if (next.outfit === before.outfit && next.cover === before.cover) return;
  Object.assign(worn, next);
  changed(before);
}
/** Said under an outfit while someone else is picked: `who` = tonight's librarian. '' for the Book Courier and for books, which all throw. */
export const outfitNote = (id, who) => (kindOf(id) === 'outfit' && who !== 'courier' ? 'Only the Book Courier wears it.' : '');
export const priceOf = (id) => itemOf(id)?.cost ?? 0;
export const nameOfItem = (id) => itemOf(id)?.name || '';
export const itemsOf = (kind) => KINDS[kind];
