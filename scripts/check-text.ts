/**
 * Legibility and framing of every face in every view. Dev server first.
 *   npx tsx scripts/check-text.ts [--only=dome,workshop] [--sizes=...] [--quiet]
 * Exits 1 on small body text, clipped content, a face partly off screen or
 * hidden in its own view, or a console error.
 */
import { go, has, launch, open, selectViews, sizesArg } from './browser.ts';

interface Row {
  view: string; id: string; temporary: boolean;
  body: number | null; metric: number | null; bodyCss: number | null; metricCss: number | null;
  clipped: boolean; off: boolean; hidden: boolean; overlaps: string[];
}

const browser = await launch();
const problems: string[] = [];
let failures = 0;

const results = await Promise.all(sizesArg('1440x900,1280x720,768x1024,390x844').map(async ([width, height]) => {
  const page = await open(browser, width, height, problems);
  const rows: Row[] = [];
  for (const view of selectViews(width, height)) {
    await go(page, view.id);
    rows.push(...await page.evaluate(({ view, faces }) => {
      const all: any[] = (window as any).__hill.faces();
      const box = (points: number[][]) => ({
        x0: Math.min(...points.map((p) => p[0])), x1: Math.max(...points.map((p) => p[0])),
        y0: Math.min(...points.map((p) => p[1])), y1: Math.max(...points.map((p) => p[1])),
      });
      const shown = all.filter((f) => faces.includes(f.id));
      return faces.map((id) => {
        const f = all.find((x) => x.id === id);
        if (!f) return { view, id, temporary: false, body: null, metric: null, bodyCss: null, metricCss: null, clipped: false, off: false, hidden: true, overlaps: [] };
        const el = document.getElementById(id)!;
        const [tl, tr, br, bl] = f.points as [number, number][];
        const scale = Math.min(Math.hypot(tl[0] - bl[0], tl[1] - bl[1]), Math.hypot(tr[0] - br[0], tr[1] - br[1])) / f.cssHeight;
        const texts = [el, ...el.querySelectorAll<HTMLElement>('*')]
          .filter((n) => [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()));
        const smallest = (list: HTMLElement[]) => (list.length ? Math.min(...list.map((n) => parseFloat(getComputedStyle(n).fontSize))) : null);
        const bodyCss = smallest(texts.filter((n) => !n.closest('h1, h2, h3, .metric')));
        const metricCss = smallest(texts.filter((n) => n.matches('.metric')));
        const a = box(f.points);
        return {
          view, id, temporary: f.temporary,
          bodyCss, metricCss,
          body: bodyCss && bodyCss * scale,
          metric: metricCss && metricCss * scale,
          clipped: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1,
          off: a.x0 < -0.5 || a.y0 < -0.5 || a.x1 > window.innerWidth + 0.5 || a.y1 > window.innerHeight + 0.5,
          hidden: !f.on,
          overlaps: shown.filter((o) => o.id !== id).filter((o) => {
            const b = box(o.points);
            return Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 6 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 6;
          }).map((o) => o.id),
        };
      });
    }, { view: view.id, faces: view.faces }));
  }
  await page.context().close();
  return { width, height, rows };
}));

for (const { width, height, rows } of results) {
  const min = width >= 1440 ? 17 : width <= 390 ? 16 : 15;
  console.log(`\n${width}x${height} (body at least ${min}px)`);
  for (const r of rows) {
    const bad = [
      r.body !== null && r.body < min - 0.05 && 'SMALL',
      r.metricCss !== null && r.bodyCss !== null && r.metricCss < r.bodyCss * 2 && 'METRIC<2x',
      r.clipped && 'CLIPPED', r.off && 'OFFSCREEN', r.hidden && 'HIDDEN',
    ].filter(Boolean);
    if (bad.length) failures++;
    if (has('quiet') && !bad.length && !r.overlaps.length) continue;
    const px = (n: number | null) => (n === null ? '   -' : n.toFixed(1).padStart(4));
    console.log(`  ${r.view.padEnd(18)} ${r.id.padEnd(24)} body ${px(r.body)} metric ${px(r.metric)}${r.temporary ? '  placeholder' : ''}`
      + `${bad.length ? `  FAIL ${bad.join(' ')}` : ''}${r.overlaps.length ? `  overlaps ${r.overlaps.join(',')}` : ''}`);
  }
}

await browser.close();
for (const p of problems) console.log(p);
failures += problems.filter((p) => !p.startsWith('[warning]')).length;
console.log(`\n${failures} failures, ${problems.length} console errors or warnings`);
process.exit(failures ? 1 : 0);
