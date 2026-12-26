/**
 * Looks at the wildlife. Dev server first (port 5204).
 *   npx tsx scripts/life-shots.ts sheet                 close-ups of every animal and gait
 *   npx tsx scripts/life-shots.ts live [--sizes=1440x900] [--only=dome,camp] [--kind=fox]
 *   npx tsx scripts/life-shots.ts sim  [--sizes=1440x900,390x844] [--minutes=1]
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
  const views = arg('only', 'dome,workshop,camp,glide').split(',');
  await Promise.all(sizesArg('1440x900,390x844').map(async ([width, height]) => {
    const page = await open(width, height);
    const land = width > height;
    const ids: Record<string, string> = {
      dome: 'dome:summit', cabin: 'cabin:chalkboard', workshop: 'workshop:overview', tools: land ? 'tools:wall-left' : 'tools:finsight',
      camp: 'camp:fire', lookout: land ? 'lookout:post' : 'lookout:fbla', pitch: 'pitch:goal', glide: land ? 'glide:camp:tents' : 'glide:camp:supreme',
    };
    for (const name of views) {
      await goto(page, ids[name] ?? name);
      await page.waitForTimeout(700);
      const kind = arg('kind', '');
      if (kind) await page.evaluate((k) => (window as any).__life.spawn(k), kind);
      // Start the strip once someone is actually in the picture.
      await page.waitForFunction(() => (window as any).__life.actors.some((a: any) => a.active && a.animal.mesh.visible && a.unseen === 0), null, { timeout: 15000 }).catch(() => console.log(`${name} ${width}: nobody came`));
      await page.waitForTimeout(Number(arg('wait', '500')));
      const frames: string[] = [];
      for (let i = 0; i < 8; i++) {
        frames.push((await page.screenshot({ scale: 'css' })).toString('base64'));
        await page.waitForTimeout(430);
      }
      const seen = await page.evaluate(() => ({
        calls: (window as any).__hill.stats.calls,
        out: (window as any).__life.actors.filter((a: any) => a.active).map((a: any) => `${a.animal.species}@${Math.round((window as any).__life.view.camera.position.distanceTo(a.animal.mesh.position))}m`),
      }));
      // Lay the frames out as one contact sheet.
      const board = await browser.newPage({ viewport: { width: land ? 1440 : 1560, height: 900 } });
      const cell = land ? 720 : 390;
      await board.setContent(`<body style="margin:0;background:#000;display:grid;grid-template-columns:repeat(${land ? 2 : 4},${cell}px);gap:2px">${frames.map((f) => `<img width="${cell}" src="data:image/png;base64,${f}">`).join('')}</body>`);
      const file = `shots/life/${name}-${width}.png`;
      await board.screenshot({ path: file, fullPage: true });
      await board.close();
      console.log(file, `calls ${seen.calls}`, seen.out.join(' '));
    }
    await page.context().close();
  }));
}

if (mode === 'sim') {
  const minutes = Number(arg('minutes', '1'));
  for (const [width, height] of sizesArg('1440x900,390x844')) {
    const page = await open(width, height);
    const views: string[] = await page.evaluate(() => (window as any).__hill.views().map((v: any) => v.id));
    const total = { steps: 0, seen: 0, covered: 0, feet: 0, worst: 0, over: 0, most: 0, spawned: 0, ms: 0, worstMs: 0, firstMax: 0, none: [] as string[] };
    const stops = [...views, ...views.slice(0, -1).filter((_, i) => i % 3 === 0).map((v) => `glide:${v}`)];
    const until = Date.now() + minutes * 60000;
    let round = 0;
    while (Date.now() < until) {
      for (const id of stops) {
        if (Date.now() >= until) break;
        await goto(page, id);
        await page.waitForTimeout(1300);
        const r = await page.evaluate(() => {
          const life = (window as any).__life;
          const camera = life.view.camera;
          const faces = life.view.faces;
          const land = life.land();
          const box = { x: 0, y: 0, width: 0, height: 0 };
          const out = { steps: 0, seen: 0, covered: 0, feet: 0, worst: 0, over: 0, most: 0, spawned: 0, ms: 0, worstMs: 0, first: -1 };
          const frame = { time: 0, dt: 0.05, dawn: 0.3, camera, view: 'sim', faces, reducedMotion: false };
          for (const a of life.actors) { a.active = false; a.animal.mesh.visible = false; }
          const was = new Set();
          // Forty seconds of the hill's time.
          for (let i = 0; i < 800; i++) {
            frame.time = i * 0.05;
            const t = performance.now();
            life.update(frame);
            const ms = performance.now() - t;
            out.ms += ms;
            out.worstMs = Math.max(out.worstMs, ms);
            out.steps++;
            let count = 0;
            for (const a of life.actors) {
              if (!a.active || !a.animal.mesh.visible) { was.delete(a); continue; }
              count++;
              if (!was.has(a)) { was.add(a); out.spawned++; }
              const animal = a.animal;
              if (i % 2) continue;
              animal.mesh.updateMatrixWorld(true);
              if (life.screenBox(life.view, animal.x, animal.y, animal.z, a.body, box) && box.x + box.width > 0 && box.x < life.view.width && box.y + box.height > 0 && box.y < life.view.height) {
                out.seen++;
                if (out.first < 0) out.first = i * 0.05;
                if (animal.fade > 0.5 && life.hitsFace(faces, box, 0)) out.covered++;
              }
              // Where each ankle really ended up, against the ground under it.
              for (let leg = 0; leg < 4; leg++) {
                if (!animal.down[leg]) continue;
                const lower = animal.mesh.skeleton.bones[[12, 14, 16, 18][leg]];
                const e = lower.matrixWorld.elements;
                const sy = -animal.shape.lower;
                const x = e[12] + e[4] * sy, y = e[13] + e[5] * sy, z = e[14] + e[6] * sy;
                const off = Math.abs(y - animal.shape.paw * 0.85 * animal.scale - land.ground(x, z));
                out.feet++;
                out.worst = Math.max(out.worst, off);
                if (off > 0.1) out.over++;
              }
            }
            out.most = Math.max(out.most, count);
          }
          return out;
        });
        for (const k of ['steps', 'seen', 'covered', 'feet', 'over', 'spawned', 'ms'] as const) total[k] += r[k];
        total.worst = Math.max(total.worst, r.worst);
        total.worstMs = Math.max(total.worstMs, r.worstMs);
        total.most = Math.max(total.most, r.most);
        total.firstMax = Math.max(total.firstMax, r.first);
        if (r.first < 0) total.none.push(id);
      }
      round++;
    }
    const why = await page.evaluate(() => (window as any).__life.finder().why);
    console.log(`${width}x${height}: ${round} rounds, ${(total.steps * 0.05 / 60).toFixed(1)} simulated minutes, ${total.spawned} animals`);
    console.log(`  on-screen samples ${total.seen}, over a face ${total.covered}; most out at once ${total.most}`);
    console.log(`  planted-foot samples ${total.feet}, over 0.1m ${total.over} (${((100 * total.over) / total.feet).toFixed(2)}%), worst ${total.worst.toFixed(3)}m`);
    console.log(`  update mean ${(total.ms / total.steps).toFixed(3)}ms, worst ${total.worstMs.toFixed(2)}ms; slowest first sighting ${total.firstMax.toFixed(1)}s`);
    console.log(`  views where nobody showed in 40s: ${[...new Set(total.none)].join(', ') || 'none'}`);
    console.log(`  route tries: ${JSON.stringify(why)}`);
    await page.context().close();
  }
}

await browser.close();
for (const p of [...new Set(problems)]) console.log(p);
console.log(`${problems.length} console errors or warnings`);
