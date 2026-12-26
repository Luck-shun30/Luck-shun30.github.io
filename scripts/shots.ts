/**
 * Screenshots of every view with the installed Chrome. Dev server first.
 *   npx tsx scripts/shots.ts [--only=dome,camp:tents] [--sizes=1440x900,390x844]
 *     [--t=6] [--between] [--headed] [--gl=metal|swiftshader]
 */
import { mkdirSync } from 'node:fs';
import { go, has, launch, open, selectViews, sizesArg } from './browser.ts';
import { viewList } from '../src/path.ts';

/** Pages per size. */
const PAGES = 2;

const browser = await launch();
mkdirSync('shots', { recursive: true });
const problems: string[] = [];
const calls: number[] = [];
let gpu = '';

await Promise.all(sizesArg('1440x900,390x844').flatMap(([width, height]) => {
  const chosen = selectViews(width, height);
  const all = viewList(width < height);
  return Array.from({ length: Math.min(PAGES, chosen.length) }, async (_, n) => {
    const page = await open(browser, width, height, problems);
    const shot = async (name: string) => {
      await page.screenshot({ path: `shots/${name}-${width}.png` });
      const stats = await page.evaluate(() => (window as any).__hill.stats);
      calls.push(stats.calls);
      console.log(`shots/${name}-${width}.png  calls ${stats.calls} tris ${stats.triangles}`);
    };
    for (const view of chosen.filter((_, i) => i % PAGES === n)) {
      await go(page, view.id);
      await shot(view.id.replace(':', '-'));
      const i = all.findIndex((v) => v.id === view.id);
      if (has('between') && i < all.length - 1) {
        await page.evaluate((i) => (window as any).__hill.between(i), i);
        await page.waitForTimeout(320);
        await shot(`between-${view.id.replace(':', '-')}`);
      }
    }
    gpu = await page.evaluate(() => (window as any).__hill.gpu);
    await page.context().close();
  });
}));

await browser.close();
for (const p of problems) console.log(p);
console.log(`gpu: ${gpu}\nmost draw calls ${Math.max(0, ...calls)}; ${problems.length} console errors or warnings`);
