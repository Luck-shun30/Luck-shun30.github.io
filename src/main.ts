/**
 * Boot: the small things that work without 3D, then the world, loaded once the
 * HTML has painted. If WebGL2 is missing or setup throws, the plain page stays.
 */
import { initDialogs, type React3d } from './dialogs.ts';
import type { Engine } from './engine.ts';
import { initMenu } from './menu.ts';
import { initPlace } from './place.ts';
import { showStills } from './stills.ts';

let engine: Engine | undefined;
let react: React3d | undefined;

initDialogs(() => react);

initMenu();
initPlace();

// Keyboard focus walks the camera to whatever has it.
let pointerDown = false;
window.addEventListener('pointerdown', () => { pointerDown = true; }, true);
window.addEventListener('pointerup', () => { window.setTimeout(() => { pointerDown = false; }); }, true);
document.querySelector('main')!.addEventListener('focusin', (e) => {
  if (!engine || pointerDown || !document.documentElement.classList.contains('world')) return;
  const element = e.target as Element;
  if (engine.showing(element)) return;
  const i = engine.viewOf(element);
  if (i >= 0) engine.scrollToView(i);
});

// A lost context drops back to the plain page too.
document.querySelector('#scene')!.addEventListener('webglcontextlost', showStills);

// After the first paint.
requestAnimationFrame(() => {
  window.setTimeout(async () => {
    try {
      const { start } = await import('./engine.ts');
      engine = await start(document.querySelector<HTMLCanvasElement>('#scene')!);
      react = engine.react;
    } catch (error) {
      document.documentElement.classList.remove('world');
      console.info('3D world unavailable, showing the plain page.', error);
      showStills();
    }
  });
});
