/**
 * Looks at the wildlife. Dev server first (port 5204).
 *   npx tsx scripts/life-shots.ts sheet                 close-ups of every animal and gait
 *   npx tsx scripts/life-shots.ts live [--sizes=1440x900] [--only=dome,camp]
 *   npx tsx scripts/life-shots.ts sim  [--sizes=1440x900,390x844] [--only=dome,camp]
 */
import { mkdirSync } from 'node:fs';
import type { Page } from 'playwright-core';
import { arg, launch, sizesArg } from './browser.ts';

const URL = arg('url', 'http://localhost:5204/');
const mode = process.argv[2] ?? 'sheet';
const browser = await launch();
mkdirSync('shots/life', { recursive: true });
const problems: string[] = [];

async function open(width: number, height: number): Promise<Page> {
  const phone = width < 760;
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: phone ? 2 : 1, hasTouch: phone, isMobile: phone, reducedMotion: arg('reduced', '') ? 'reduce' : 'no-preference' });
  await context.addInitScript('globalThis.__name = (f) => f');
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`));
  await page.goto(URL);
  await page.waitForFunction(() => (window as any).__hill?.stats.frames > 0 && (window as any).__life?.land()?.ready, null, { timeout: 60000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  return page;
}

/** A view id, or `glide:<view id>` for half way to the next one. */
const goto = (page: Page, id: string) => page.evaluate((id) => {
  const hill = (window as any).__hill;
  const [a, b, c] = id.split(':');
  if (a === 'glide') hill.between(hill.views().findIndex((v: any) => v.id === `${b}:${c}`));
  else hill.go(id);
}, id);

if (mode === 'sheet') {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript('globalThis.__name = (f) => f');
  const page = await context.newPage();
  page.on('pageerror', (e) => problems.push(e.message));
  // A bare page on the dev server's origin, without the site's own engine.
  await page.route('**/__sheet', (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html><body style="margin:0"></body>' }));
  const only = arg('kind', '');
  const groups = only ? [only.split(',')] : [['fox', 'doe', 'buck'], ['rabbit', 'raccoon']];
  for (const [kind, list] of [['turn', only ? [only.split(',')] : [['fox', 'doe', 'buck'], ['rabbit', 'raccoon']]], ['gait', groups]] as const) {
    for (const [n, species] of list.entries()) {
      await page.goto(`${URL}__sheet`);
      await page.evaluate(async ({ species, kind }) => {
        const path = '/src/life/sheet.ts';
        (await import(path)).sheet(species, kind);
      }, { species, kind });
      await page.waitForTimeout(300);
      const file = `shots/life/${kind}-${n}.png`;
      await page.locator('#sheet').screenshot({ path: file });
      console.log(file);
    }
  }
}

if (mode === 'live') {
  // Twelve seconds in each view from the moment of arriving, a row of six frames per view.
  const only = arg('only', '').split(',').filter(Boolean);
  await Promise.all(sizesArg('1440x900,390x844').map(async ([width, height]) => {
    const page = await open(width, height);
    const land = width > height;
    const ids: string[] = (await page.evaluate(() => (window as any).__hill.views().map((v: any) => v.id) as string[])).filter((v) => !only.length || only.some((o) => v.startsWith(o)));
    const rows: string[] = [];
    let sheet = 0;
    const flush = async () => {
      const board = await browser.newPage({ viewport: { width: 1500, height: 300 } });
      await board.setContent(`<body style="margin:0;background:#f0f;font:14px monospace">${rows.join('')}</body>`);
      const file = `shots/life/strip-${width}-${sheet++}.png`;
      await board.screenshot({ path: file, fullPage: true });
      await board.close();
      console.log(file);
      rows.length = 0;
    };
    for (const id of ids) {
      await goto(page, id);
      const frames: string[] = [];
      for (let i = 0; i < 6; i++) {
        await page.waitForTimeout(2000);
        frames.push((await page.screenshot({ scale: 'css' })).toString('base64'));
      }
      rows.push(`<div style="color:#fff;background:#000">${id}</div><div style="display:grid;grid-template-columns:repeat(${land ? 3 : 6},1fr);gap:2px;margin-bottom:4px">${frames.map((f) => `<img style="width:100%" src="data:image/png;base64,${f}">`).join('')}</div>`);
      if (rows.length === (land ? 3 : 4)) await flush();
    }
    if (rows.length) await flush();
    console.log(`${width}: calls ${await page.evaluate(() => (window as any).__hill.stats.calls)}`);
    await page.context().close();
  }));
}

if (mode === 'sim') {
  // Each view for forty seconds of the hill's time, from the moment of arriving.
  const only = arg('only', '').split(',').filter(Boolean);
  await Promise.all(sizesArg('1440x900,390x844').map(async ([width, height]) => {
    const page = await open(width, height);
    const views: string[] = await page.evaluate(() => (window as any).__hill.views().map((v: any) => v.id));
    const total = { covered: 0, feet: 0, over: 0, worst: 0, most: 0 };
    const rows: string[] = [];
    for (const id of views.filter((v) => !only.length || only.some((o) => v.startsWith(o)))) {
      await goto(page, id);
      await page.waitForTimeout(1300);
      const r = await page.evaluate((id) => {
        const life = (window as any).__life;
        const camera = life.view.camera;
        const faces = life.view.faces;
        const land = life.land();
        const finder = life.finder();
        const box = { x: 0, y: 0, width: 0, height: 0 };
        const least = life.view.width < life.view.height ? 50 : 40;
        const out = { covered: 0, feet: 0, over: 0, worst: 0, most: 0, first: -1, gap: 0, share: 0, sightings: 0, tallest: 0, smallest: 1e4, ms: 0, worstMs: 0, who: {} as Record<string, number> };
        const frame = { time: 0, dt: 0.05, dawn: 0.3, camera, view: '-', faces, reducedMotion: false };
        // Arrive afresh.
        for (const a of life.actors) { a.active = false; a.animal.mesh.visible = false; }
        life.kept.clear();
        life.update(frame);
        frame.view = id;
        const was = new Set();
        let gap = 0;
        for (let i = 0; i < 800; i++) {
          frame.time = i * 0.05;
          const t = performance.now();
          life.update(frame);
          const ms = performance.now() - t;
          out.ms += ms / 800;
          out.worstMs = Math.max(out.worstMs, ms);
          if (i % 2) continue;
          let count = 0, sighted = false;
          for (const a of life.actors) {
            const animal = a.animal;
            if (!a.active || !animal.mesh.visible) { was.delete(a); continue; }
            count++;
            animal.mesh.updateMatrixWorld(true);
            // Where each ankle really ended up, against the ground under it.
            for (let leg = 0; leg < 4; leg++) {
              if (!animal.down[leg]) continue;
              const e = animal.mesh.skeleton.bones[[12, 14, 16, 18][leg]].matrixWorld.elements;
              const sy = -animal.shape.lower;
              const x = e[12] + e[4] * sy, y = e[13] + e[5] * sy, z = e[14] + e[6] * sy;
              const off = Math.abs(y - animal.shape.paw * 0.85 * animal.scale - land.ground(x, z));
              out.feet++;
              out.worst = Math.max(out.worst, off);
              if (off > 0.1) out.over++;
            }
            if (!life.screenBox(life.view, animal.x, animal.y, animal.z, a.body, box)) continue;
            const inFrame = box.x + box.width * 0.5 > 0 && box.x + box.width * 0.5 < life.view.width && box.y + box.height * 0.5 > 0 && box.y + box.height * 0.5 < life.view.height;
            if (!inFrame || animal.fade <= 0.5) continue;
            if (life.hitsFace(faces, box, 0)) out.covered++;
            // Seen means in frame, not behind anything, and big enough to notice.
            if (box.height < least || !finder.shows(life.view, animal.x, animal.z, a.body)) continue;
            sighted = true;
            out.tallest = Math.max(out.tallest, box.height);
            out.smallest = Math.min(out.smallest, box.height);
            if (!was.has(a)) { was.add(a); out.sightings++; out.who[animal.species] = (out.who[animal.species] ?? 0) + 1; }
          }
          out.most = Math.max(out.most, count);
          if (sighted) { out.share++; if (out.first < 0) out.first = i * 0.05; gap = 0; }
          else if (out.first >= 0) { gap += 0.1; out.gap = Math.max(out.gap, gap); }
        }
        return out;
      }, id);
      total.covered += r.covered; total.feet += r.feet; total.over += r.over;
      total.worst = Math.max(total.worst, r.worst);
      total.most = Math.max(total.most, r.most);
      rows.push(`  ${id.padEnd(20)} first ${r.first < 0 ? 'NEVER' : r.first.toFixed(1) + 's'}  longest bare ${r.gap.toFixed(1)}s  in view ${Math.round(r.share / 4)}%  sightings ${r.sightings}  ${r.sightings ? `${Math.round(r.smallest)}-${Math.round(r.tallest)}px` : ''}  ${Object.entries(r.who).map(([k, n]) => `${k} ${n}`).join(' ')}  update ${r.ms.toFixed(2)}/${r.worstMs.toFixed(1)}ms`);
    }
    console.log(`${width}x${height}: over a face ${total.covered}; most out at once ${total.most}; planted feet ${total.feet}, over 0.1m ${total.over} (${((100 * total.over) / Math.max(1, total.feet)).toFixed(2)}%), worst ${total.worst.toFixed(3)}m`);
    console.log(rows.join('\n'));
    await page.context().close();
  }));
}

await browser.close();
for (const p of [...new Set(problems)]) console.log(p);
console.log(`${problems.length} console errors or warnings`);
