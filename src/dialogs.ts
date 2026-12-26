/**
 * The data-dialog half of the hotspots, kept free of Three.js so the plain
 * page gets it in the small first chunk.
 */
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
      if (!dialog.open) dialog.showModal();
    }, delay);
  });
}
