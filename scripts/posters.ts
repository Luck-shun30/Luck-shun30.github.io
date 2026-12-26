/**
 * Renders the pictures that come from the scene, with the installed Chrome:
 *   public/stills/<stop>-{1600,800}.webp  one per stop, for the page without 3D
 *   public/og.png                         the summit, for link previews
 *   public/apple-touch-icon.png, icon-512.png   from public/favicon.svg
 *
 *   npm run posters                 starts its own dev server
 *   npm run posters -- --url=http://localhost:5206/
 *
 * Text lives in HTML, so the stills are the scene alone.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { arg, go, launch } from './browser.ts';
import { stopViews } from '../src/path.ts';
import type { StopId } from '../src/types.ts';

/** The view each still is taken from: [landscape, portrait]. */
const SHOTS: Record<StopId, [string, string]> = {
  dome: ['summit', 'summit'],
  cabin: ['chalkboard', 'chalkboard'],
  workshop: ['overview', 'lost'],
  tools: ['wall-left', 'wall-left'],
  camp: ['fire', 'fire'],
  lookout: ['post', 'post'],
  pitch: ['goal', 'goal'],
};
const BUDGET = 1.2 * 1024 * 1024;

const server = arg('url', '') ? undefined : await createServer({ server: { port: 0 } });
await server?.listen();
const url = arg('url', '') || server!.resolvedUrls!.local[0];
const browser = await launch();
mkdirSync('public/stills', { recursive: true });

async function scene(width: number, height: number) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  await context.addInitScript('globalThis.__name = (f) => f');
  const page = await context.newPage();
  await page.goto(`${url}?t=${arg('t', '6')}`);
  await page.waitForFunction(() => (window as any).__hill?.stats.frames > 0, null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: '.menu, .skip { visibility: hidden !important; }' });
  await page.waitForTimeout(500);
  return page;
}

let total = 0;
for (const [width, height] of [[1600, 1000], [800, 1000]]) {
  const page = await scene(width, height);
  const cdp = await page.context().newCDPSession(page);
  const portrait = width < height;
  for (const [stop, names] of Object.entries(SHOTS) as [StopId, [string, string]][]) {
    const list = stopViews[stop][portrait ? 'port' : 'land'];
    const view = list.find((v) => v.name === names[portrait ? 1 : 0]) ?? list[0];
    await go(page, `${stop}:${view.name}`);
    await page.waitForTimeout(300);
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'webp', quality: 72 });
    const file = `public/stills/${stop}-${width}.webp`;
    writeFileSync(file, Buffer.from(data, 'base64'));
    total += statSync(file).size;
    console.log(`${file}  ${Math.round(statSync(file).size / 1024)} KB (${view.name})`);
  }
  await page.context().close();
}

const card = await scene(1200, 630);
await go(card, 'dome:summit');
await card.waitForTimeout(300);
await card.screenshot({ path: 'public/og.png' });
await card.context().close();

const icon = readFileSync('public/favicon.svg', 'utf8');
for (const [file, size, square] of [['public/apple-touch-icon.png', 180, true], ['public/icon-512.png', 512, false]] as const) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  // iOS rounds the corners itself, so its icon is full bleed.
  const svg = square ? icon.replace(' rx="7"', '') : icon;
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`);
  await page.screenshot({ path: file, omitBackground: true });
  await page.close();
}

await browser.close();
await server?.close();
console.log(`stills total ${Math.round(total / 1024)} KB`);
if (total > BUDGET) throw new Error('Stills are over the 1.2 MB budget.');
