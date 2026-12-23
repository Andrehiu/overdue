// The portraits on one sheet: node scripts/art/foes-sheet.mjs out.png
import { open } from './menus-stage.mjs';
const S = await open(), { p } = await S.page('ipad', 'titlenew'), bad = await p.evaluate(async () => (await import('/scripts/art/foes-page.js')).sheet());
await p.screenshot({ path: process.argv[2] || 'foes.png' }); console.log(bad, S.errors); await S.close();
