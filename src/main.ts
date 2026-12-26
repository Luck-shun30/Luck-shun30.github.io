/**
 * Boot: the small things that work without 3D, then the world, loaded once the
 * HTML has painted. If WebGL2 is missing or setup throws, the plain page stays.
 */
import { initDialogs, type React3d } from './dialogs.ts';
import type { Engine } from './engine.ts';

let engine: Engine | undefined;
let react: React3d | undefined;

initDialogs(() => react);

const menu = document.querySelector<HTMLButtonElement>('#menu-button')!;
const trail = document.querySelector<HTMLElement>('#trail')!;
const setMenu = (open: boolean) => {
  menu.setAttribute('aria-expanded', String(open));
  trail.hidden = !open;
};
menu.addEventListener('click', () => setMenu(trail.hidden !== false));
trail.addEventListener('click', (e) => {
  if ((e.target as Element).closest('a')) setMenu(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !trail.hidden) {
    setMenu(false);
    menu.focus();
  }
});

const status = document.querySelector<HTMLElement>('#status')!;
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy!);
      status.textContent = 'Email copied';
    } catch {
      status.textContent = button.dataset.copy!;
    }
  });
}

// Keyboard focus walks the camera to whatever has it.
let pointerDown = false;
window.addEventListener('pointerdown', () => { pointerDown = true; }, true);
window.addEventListener('pointerup', () => { window.setTimeout(() => { pointerDown = false; }); }, true);
document.querySelector('main')!.addEventListener('focusin', (e) => {
  if (!engine || pointerDown) return;
  const element = e.target as Element;
  if (engine.showing(element)) return;
  const i = engine.viewOf(element);
  if (i >= 0) engine.scrollToView(i);
});

// After the first paint.
requestAnimationFrame(() => {
  window.setTimeout(async () => {
    try {
      const { start } = await import('./engine.ts');
      engine = await start(document.querySelector<HTMLCanvasElement>('#scene')!);
      react = engine.react;
    } catch (error) {
      document.documentElement.classList.remove('world');
      console.warn('3D world unavailable, showing the plain page.', error);
    }
  });
});
