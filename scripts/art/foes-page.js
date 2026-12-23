// In the page: every portrait of src/art/menu-foes.js on one sheet over the screen. Returns what failed to draw.
import { FOES, drawFoe } from '/src/art/menu-foes.js';
export function sheet() {
  const box = document.createElement('div'), bad = [];
  box.id = 'sheet'; box.style = 'position:fixed;inset:0;z-index:99;background:#fff4d8;color:#2a1a14;display:grid;grid-template-columns:repeat(10,1fr);gap:2px;padding:4px;font:700 13px sans-serif;text-align:center';
  for (const id of FOES) { const f = document.createElement('div'), c = document.createElement('canvas'); c.width = 240; c.height = 260; c.style = 'width:112px;height:118px;background:linear-gradient(#4a1c33,#b04a42);border-radius:9px;display:block;margin:auto'; const g = c.getContext('2d'); g.scale(2, 2); try { drawFoe(g, id, 120, 130, 2); } catch (e) { bad.push(`${id}: ${e.message}`); } f.append(c, id); box.append(f); }
  document.body.append(box); return bad;
}
