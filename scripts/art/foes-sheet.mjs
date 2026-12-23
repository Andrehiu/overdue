// The portraits on one sheet: node scripts/art/foes-sheet.mjs out.png
import { open } from './menus-stage.mjs';
const S = await open(), { p, ctx } = await S.page('ipad', 'titlenew');
const bad = await p.evaluate(async () => {
  const { FOES, drawFoe } = await import('/src/art/menu-foes.js'), box = document.createElement('div'), bad = [];
  box.id = 'sheet'; box.style = 'position:fixed;inset:0;z-index:99;background:#fff4d8;color:#2a1a14;display:grid;grid-template-columns:repeat(9,1fr);gap:6px;padding:8px;font:700 13px sans-serif;text-align:center';
  for (const id of FOES) { const f = document.createElement('div'), c = document.createElement('canvas'); c.width = 240; c.height = 260; c.style = 'width:120px;height:130px;background:linear-gradient(#4a1c33,#b04a42);border-radius:9px;display:block;margin:auto'; const g = c.getContext('2d'); g.scale(2, 2); try { drawFoe(g, id, 120, 130, 2); } catch (e) { bad.push(`${id}: ${e.message}`); } f.append(c, id); box.append(f); }
  document.body.append(box); return bad;
});
await p.screenshot({ path: process.argv[2] || 'foes.png' }); console.log(bad, S.errors); await ctx.close(); await S.close();
