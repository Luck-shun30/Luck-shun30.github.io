/** Shared by shots.ts and check-text.ts: the installed Chrome on the dev server. */
import { chromium, type Browser, type Page } from 'playwright-core';
import { closeUps, stopViews, viewList } from '../src/path.ts';
import type { StopId } from '../src/types.ts';

export const arg = (name: string, fallback: string) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=') ?? fallback;
export const has = (name: string) => process.argv.includes(`--${name}`);

export const sizesArg = (fallback: string) => arg('sizes', fallback).split(',').map((s) => s.split('x').map(Number) as [number, number]);

/**
 * `--only=dome,camp:tents`: a stop, or one view of it. A view name from the
 * other orientation selects the views here that show the same faces.
 */
export function selectViews(width: number, height: number) {
  const portrait = closeUps(width, height);
  const list = viewList(portrait);
  const only = arg('only', '').split(',').filter(Boolean);
  if (!only.length) return list;
  return list.filter((view) => only.some((o) => {
    const [stop, name] = o.split(':');
    if (view.stop !== stop) return false;
    if (!name) return true;
    if (list.some((v) => v.id === o)) return view.id === o;
    const other = stopViews[stop as StopId]?.[portrait ? 'land' : 'port'].find((v) => v.name === name);
    return !!other?.faces.some((f) => view.faces.includes(f));
  }));
}

export const launch = () => chromium.launch({
  channel: 'chrome',
  headless: !has('headed'),
  args: [`--use-angle=${arg('gl', 'metal')}`, '--enable-gpu', '--ignore-gpu-blocklist'],
});

/** A loaded page with time frozen. Console errors and warnings are collected. */
export async function open(browser: Browser, width: number, height: number, problems: string[]): Promise<Page> {
  const phone = width < 760;
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone });
  // tsx wraps named functions in `__name`, which the page does not have.
  await context.addInitScript('globalThis.__name = (f) => f');
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${width}x${height} ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[pageerror] ${width}x${height} ${e.message}`));
  await page.goto(`${arg('url', 'http://localhost:5199/')}?t=${arg('t', '6')}`);
  await page.waitForFunction(() => (window as any).__hill?.stats.ready, null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  return page;
}

/** Jumps to a view and waits for the frame and the face fade. */
export async function go(page: Page, id: string): Promise<void> {
  await page.evaluate((id) => (window as any).__hill.go(id), id);
  await page.waitForTimeout(320);
}
