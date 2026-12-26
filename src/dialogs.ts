/**
 * The data-dialog half of the hotspots, kept free of Three.js so the plain
 * page gets it in the small first chunk.
 */
import type { Target } from './telescope.ts';

/** Called with a control when it is used; returns how long to wait for the 3D reaction. */
export type React3d = (control: HTMLElement) => number;

/** data-dialog buttons. Works with or without the 3D world. */
export function initDialogs(reaction: () => React3d | undefined): void {
  document.addEventListener('click', (e) => {
    const control = (e.target as Element).closest<HTMLElement>('button, a');
    if (!control) return;
    const delay = reaction()?.(control) ?? 0;
    const name = control.dataset.dialog;
    if (!name) return;
    const dialog = document.querySelector<HTMLDialogElement>(`#dialog-${name}`);
    if (!dialog || dialog.open) return;
    window.setTimeout(() => {
      if (dialog.open) return;
      dialog.showModal();
      if (name === 'telescope') void openTelescope(dialog);
    }, delay);
  });
  initTargets();
}

const eyepiece = () => import('./telescope.ts');

async function openTelescope(dialog: HTMLDialogElement): Promise<void> {
  const telescope = await eyepiece();
  if (!dialog.open) return;
  telescope.openEyepiece(dialog.querySelector('canvas')!, window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  dialog.addEventListener('close', () => telescope.closeEyepiece(), { once: true });
}

/** The target buttons under the eyepiece: one pressed, one note showing. */
function initTargets(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>('#dialog-telescope [data-target]');
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      const target = button.dataset.target as Target;
      for (const b of buttons) b.setAttribute('aria-pressed', String(b === button));
      for (const note of document.querySelectorAll<HTMLElement>('#dialog-telescope [data-note]')) {
        note.hidden = note.dataset.note !== target;
      }
      (await eyepiece()).setTarget(target);
    });
  }
}
