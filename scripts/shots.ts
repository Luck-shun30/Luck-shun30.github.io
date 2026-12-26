/**
 * Screenshots of every stop with the installed Chrome. Dev server first.
 *   npx tsx scripts/shots.ts [--only=dome,workshop] [--sizes=1440x900,390x844]
 *     [--t=6] [--between] [--headed] [--gl=metal|swiftshader]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const arg = (name: string, fallback: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=')[1] ?? fallback;
const has = (name: string) => process.argv.includes(`--${name}`);
const base = arg('url', 'http://localhost:5199/');
const sizes = arg('sizes', '1440x900,390x844').split(',').map((s) => s.split('x').map(Number));
const all = ['dome', 'cabin', 'workshop', 'workshop:0', 'workshop:1', 'workshop:2', 'tools', 'camp', 'lookout', 'pitch'];
const only = arg('only', '');
const stops = only ? all.filter((s) => only.split(',').some((o) => s === o || s.startsWith(`${o}:`))) : all;
const t = arg('t', '6');
const gl = arg('gl', 'metal');

const browser = await chromium.launch({
  channel: 'chrome',
  headless: !has('headed'),
  args: [`--use-angle=${gl}`, '--enable-gpu', '--ignore-gpu-blocklist'],
});
mkdirSync('shots', { recursive: true });
let errors = 0;

for (const [width, height] of sizes) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 760 ? 2 : 1, hasTouch: width < 760, isMobile: width < 760 });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') { errors++; console.log(`[${m.type()}] ${m.text()}`); }
  });
  page.on('pageerror', (e) => { errors++; console.log(`[pageerror] ${e.message}`); });
  const report = async (label: string) => {
    const s = await page.evaluate(() => (window as any).__hill?.stats);
    console.log(`${width}x${height} ${label}: calls ${s?.calls} tris ${s?.triangles}`);
  };
  for (const id of stops) {
    const [stop, bay] = id.split(':');
    await page.goto(`${base}?stop=${stop}${bay ? `&bay=${bay}` : ''}&t=${t}`);
    await page.waitForFunction(() => (window as any).__hill?.stats.frames > 0, null, { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `shots/${stop}${bay ? `-${bay}` : ''}-${width}.png` });
    await report(id);
  }
  if (has('between')) {
    await page.goto(`${base}?t=${t}`);
    await page.waitForFunction(() => (window as any).__hill?.stats.frames > 0, null, { timeout: 60000 });
    const tops: number[] = await page.evaluate(() => (window as any).__hill.keyTops());
    const vh = height;
    for (let i = 0; i < tops.length - 1; i++) {
      // Halfway through the glide into the next stop.
      const y = tops[i + 1] - Math.min(tops[i + 1] - tops[i], vh) / 2;
      await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y);
      await page.waitForTimeout(350);
      await page.screenshot({ path: `shots/between-${i}-${width}.png` });
      await report(`between ${i}`);
    }
  }
  console.log('gpu:', await page.evaluate(() => (window as any).__hill?.gpu));
  await context.close();
}
await browser.close();
console.log(`${errors} console errors or warnings (headless=${!has('headed')}, angle=${gl})`);
