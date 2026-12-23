// The "Your build" chips, their details popover and the pause screen's combos in reach.
import { UPGRADES, byId, masterworkFor, combosInReach, pips, buildChips } from './upgrades.js';
import { $, game, stage, contentRect } from './state.js';
import { sim } from './sim.js';
import { iconEl, setText, upgradeIcon } from './icons.js';

export const freeFresh = new Set();   // chips to pulse the next time the build strip is drawn

/**
 * "Your build": one chip per owned upgrade (icon + short name + pips). `offered` = the cards on screen, so chips
 * that pair with one of them glow and show +. Tapping a chip opens a details popover (never picks a card).
 */
export function renderBuild(el, offered = []) {
  closeBuildPop();
  el.textContent = '';
  const chips = buildChips(game.owned, offered);
  if (!chips.length) { el.hidden = true; return; }
  el.hidden = false;
  const label = document.createElement('span'); label.className = 'build-label'; label.textContent = 'Your build';
  el.appendChild(label);
  for (const c of chips) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = `build-item ${c.kind}${c.linked ? ' linked' : ''}${el.id === 'buildStrip' && freeFresh.has(c.id) ? ' fresh' : ''}`;
    item.dataset.id = c.id;
    item.title = c.name;
    item.setAttribute('aria-label', `${c.name}, tap for details`);
    const ic = iconEl(byId(c.id), 'bi-icon');
    const nm = document.createElement('span'); nm.className = 'bi-name'; nm.textContent = c.short;
    const sub = document.createElement('small');
    sub.textContent = c.kind === 'perk' ? pips(c.lvl, c.max) : c.kind === 'cursed' ? 'cursed' : c.kind === 'combo' ? 'combo' : 'master';
    item.append(ic, nm, sub);
    if (c.linked) { const l = document.createElement('span'); l.className = 'bi-link'; l.textContent = '+'; l.setAttribute('aria-hidden', 'true'); item.appendChild(l); }
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      if (game.state === 'upgrade' && !sim.cardsArmed()) return;
      if (pop.item === item) closeBuildPop(); else openBuildPop(item, c);
    });
    el.appendChild(item);
  }
  if (el.id === 'buildStrip') freeFresh.clear();
}

// ---- Build chip details popover ----
const pop = { el: $('#buildPop'), item: null };
export function closeBuildPop() {
  if (pop.item) pop.item.classList.remove('open');
  pop.item = null; pop.el.hidden = true;
}
function openBuildPop(item, c) {
  closeBuildPop();
  const u = byId(c.id), p = pop.el;
  p.textContent = '';
  const add = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; setText(n, text); p.appendChild(n); return n; };
  add('strong', 'bp-title', `${u.icon} ${u.name}`);
  add('span', 'bp-desc', u.desc);
  if (u.kind === 'perk') {
    add('span', 'bp-lvl', `${pips(c.lvl, u.max)} ${c.lvl}/${u.max}`);
    const mw = c.lvl < u.max ? masterworkFor(u.id) : null;
    if (mw) add('span', 'bp-note', `Grants ${mw.icon} ${mw.name} at ${u.max}/${u.max}`);
    for (const cb of UPGRADES.filter((x) => x.kind === 'combo' && x.requires.includes(u.id))) {
      const partner = byId(cb.requires.find((r) => r !== u.id));
      const state = game.owned[cb.id] ? 'owned' : game.owned[partner.id] ? '✓' : 'needed';
      add('span', `bp-combo ${state === 'needed' ? 'need' : 'have'}`, `${cb.icon} ${cb.name}: ${partner.icon} ${partner.short} ${state}`);
    }
  } else if (u.kind === 'combo') {
    add('span', 'bp-note', `Made from ${u.requires.map((r) => `${byId(r).icon} ${byId(r).short}`).join(' + ')}`);
  } else if (u.kind === 'master') {
    add('span', 'bp-note', `${byId(u.requires[0]).icon} ${byId(u.requires[0]).short} mastered`);
  }
  p.hidden = false;
  // Place it just above the chip (below if there is no room), kept inside the stage.
  const sr = contentRect(stage), ir = contentRect(item);
  const pw = p.offsetWidth, ph = p.offsetHeight;
  const left = Math.max(4, Math.min(sr.width - pw - 4, ir.left - sr.left + ir.width / 2 - pw / 2));
  const above = ir.top - sr.top - ph - 6;
  p.style.left = `${left}px`;
  p.style.top = `${above >= 4 ? above : Math.min(sr.height - ph - 4, ir.bottom - sr.top + 6)}px`;
  item.classList.add('open'); pop.item = item;
}
// A tap outside the popover only closes it: the click that follows is swallowed so nothing underneath (a card, Renew, Resume) fires.
let swallowClickUntil = 0;
document.addEventListener('pointerdown', (e) => {
  if (pop.item && !e.target.closest('#buildPop, .build-item')) { closeBuildPop(); swallowClickUntil = performance.now() + 600; }
}, true);
document.addEventListener('click', (e) => {
  if (performance.now() < swallowClickUntil) { swallowClickUntil = 0; e.stopPropagation(); e.preventDefault(); }
}, true);
addEventListener('keydown', (e) => { if (e.code === 'Escape' && pop.item) { e.stopImmediatePropagation(); closeBuildPop(); } }, true);

/** Pause screen: combos you're half-way to ("Annotated Edition: Hardcover ✓ + Footnotes"). */
const REACH_MAX = 3;
export function renderReach(el) {
  const rows = combosInReach(game.owned);
  el.textContent = '';
  el.hidden = !rows.length;
  if (!rows.length) return;
  const h = document.createElement('p'); h.className = 'reach-label'; h.textContent = 'Combos in reach'; el.appendChild(h);
  for (const { combo, have, need } of rows.slice(0, REACH_MAX)) {   // closest first; with 12 perks every perk is in a combo, so an unbounded list would push the pause screen off a phone
    const li = document.createElement('div'); li.className = 'reach-row';
    const name = document.createElement('strong'); name.innerHTML = upgradeIcon(combo, 'm-ico'); name.append(` ${combo.name}`);
    const recipe = document.createElement('span');
    recipe.append(...[...have.map((u) => ['have', `${u.icon} ${u.name} ✓`]), ...need.map((u) => ['need', `${u.icon} ${u.name}`])]
      .flatMap(([cls, t], i) => { const s = document.createElement('span'); s.className = cls; setText(s, t); return i ? [' + ', s] : [s]; }));
    li.append(name, recipe);
    el.appendChild(li);
  }
  if (rows.length > REACH_MAX) { const more = document.createElement('p'); more.className = 'reach-label'; more.textContent = `+${rows.length - REACH_MAX} more`; el.appendChild(more); }
}
