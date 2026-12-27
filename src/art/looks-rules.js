// Which look a build wears (pure rules, no drawing). A combo ("Collected Work") has a look of its own, made of its two perks' looks.

/** Combo -> its two builds. At level 3 the first gives the costume, the second one prop. */
export const COMBO_PARTS = {
  cyoa: ['dewey', 'bookmark'], unreliable: ['plottwist', 'trilogy'], collapsing: ['spinebreaker', 'bookmark'], annotated: ['crit', 'trilogy'], crossfire: ['trilogy', 'spinebreaker'],
  conductive: ['ink', 'zap'], inkbombs: ['popup', 'ink'], feedback: ['audiobook', 'zap'], inkypaws: ['librarycat', 'ink'], irony: ['lastchapter', 'crit'],
};
export const isCombo = (build) => !!build && Object.hasOwn(COMBO_PARTS, build);
/** Is `part` this look, or one of the two perks in it? */
export const looksLike = (build, part) => build === part || (isCombo(build) && COMBO_PARTS[build].includes(part));
/** The build whose costume (and its fit) a look wears. */
export const costumeOf = (build) => (isCombo(build) ? COMBO_PARTS[build][0] : build);
/** Level 3 costumes with something of their own on the head: an outfit's hat gives way to it (never two hats). */
const HEADWEAR = ['ink', 'crit', 'audiobook', 'popup', 'librarycat'];
export const perkHeadwear = (build, level) => level > 2 && HEADWEAR.includes(costumeOf(build));
/** A bought cover stays on the thrown book while its perk is at level 1 or 2; from level 3, and with a combo, the perk's own book is the reward. */
export const coverStays = (build, level, cover) => cover !== 'plain' && !!build && level > 0 && level < 3 && !isCombo(build);
/** A combo is drawn in full from the moment it is taken, so its parents' level 2 effects (bolts, tears) show at level 1 too. */
export const effectLevel = (build, level) => (isCombo(build) ? Math.max(2, level) : level);

/** Level of one build: 3 with its Masterwork. `perks` = LOOK_PERKS. */
const levelOf = (owned, [perk, master]) => (owned[master] ? 3 : Math.min(3, owned[perk] || 0));
/** Highest level wins; on a tie the one taken first (game.owned keeps the order perks were first picked). */
function strongest(owned, perks, not = null, least = 1) {
  let build = null, level = 0;
  for (const id of Object.keys(owned || {})) {
    const b = Object.keys(perks).find((k) => perks[k].includes(id));
    if (!b || b === not) continue;
    const l = levelOf(owned, perks[b]);
    if (l > level && l >= least) { build = b; level = l; }
  }
  return { build, level };
}
/** The combo taken last leads, at the level of its stronger perk; without one, the strongest perk. */
export function leadOf(owned, perks) {
  const combo = Object.keys(owned || {}).filter((id) => isCombo(id) && owned[id]).pop();
  const level = combo ? Math.max(...COMBO_PARTS[combo].map((b) => levelOf(owned, perks[b]))) : 0;
  return level ? { build: combo, level } : strongest(owned, perks);
}
/** The second perk on the lead's book: the next highest at level 2 or more. None with a combo: never more than two perks on one book. */
export function secondOf(owned, perks) {
  const { build } = leadOf(owned, perks);
  return !build || isCombo(build) ? null : strongest(owned, perks, build, 2).build;
}
/** What a combo card shows, whatever its perks' levels: the combined book, then its hit (level 2 of the card loop; level 3 would show only the costume). */
export const comboCard = (id) => (isCombo(id) ? { build: id, level: 2 } : null);
