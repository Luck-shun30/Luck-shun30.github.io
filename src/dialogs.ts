/**
 * The data-dialog half of the hotspots and the copy button, kept free of
 * Three.js so the plain page gets them in the small first chunk.
 */
import type { Target } from './telescope.ts';

/** Called with a control when it is used; returns how long to wait for the 3D reaction. */
export type React3d = (control: HTMLElement) => number;

/** data-dialog buttons. Works with or without the 3D world. */
export function initDialogs(reaction: () => React3d | undefined): void {
  document.addEventListener('click', (e) => {
    const control = (e.target as Element).closest<HTMLElement>('button, a');
    if (!control) return;
    const react = reaction();
    const delay = react?.(control) ?? 0;
    // A switch for something in the scene says which way it is.
    if (react && 'toggle' in control.dataset) control.setAttribute('aria-pressed', String(control.getAttribute('aria-pressed') !== 'true'));
    const name = control.dataset.dialog;
    if (!name) return;
    const dialog = document.querySelector<HTMLDialogElement>(`#dialog-${name}`);
    if (!dialog || dialog.open) return;
    window.setTimeout(() => {
      if (dialog.open) return;
      dialog.showModal();
      const page = dialog.querySelector<HTMLElement>('.case-page');
      if (page) {
        page.scrollTop = 0;
        page.focus({ preventScroll: true });
      }
      // Not every browser gives focus back to a button that was clicked.
      dialog.addEventListener('close', () => control.focus({ preventScroll: true }), { once: true });
      if (name === 'telescope') void openTelescope(dialog);
    }, delay);
  });
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog')) closeOnOutside(dialog);
  initTargets();
  initCopy();
}

/**
 * A press and release outside the panel closes it. The eyepiece fills the
 * window, so for it "outside" is the dark around the glass and the controls.
 */
function closeOnOutside(dialog: HTMLDialogElement): void {
  const outside = (e: MouseEvent) => {
    if (e.target !== dialog) return false;
    if (dialog.classList.contains('eyepiece')) return true;
    const box = dialog.getBoundingClientRect();
    return e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom;
  };
  let began = false;
  dialog.addEventListener('pointerdown', (e) => { began = outside(e); });
  dialog.addEventListener('click', (e) => {
    if (began && outside(e)) dialog.close();
    began = false;
  });
}

/** Copies the address and says so; if the clipboard is refused, selects it instead. */
function initCopy(): void {
  const status = document.querySelector<HTMLElement>('#status')!;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-copy]')) {
    const label = button.textContent!;
    let timer = 0;
    button.addEventListener('click', async () => {
      const address = button.dataset.copy!;
      try {
        await navigator.clipboard.writeText(address);
      } catch {
        const shown = button.parentElement?.querySelector(`a[href="mailto:${address}"]`);
        if (shown) window.getSelection()?.selectAllChildren(shown);
        status.textContent = address;
        return;
      }
      status.textContent = 'Email copied';
      // Hold the width so the row does not move.
      button.style.minWidth = `${button.offsetWidth}px`;
      button.textContent = 'Copied';
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        button.textContent = label;
        status.textContent = '';
      }, 2000);
    });
  }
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
