/** The view through the eyepiece in #dialog-telescope. A stub until it is built. */
export type Target = 'orion' | 'saturn' | 'moon';

/** The dialog has opened. The pressed `.targets` button names the first target. */
export function openEyepiece(_canvas: HTMLCanvasElement, _reducedMotion: boolean): void {}

/** A target button was used; its `aria-pressed` and note are already updated. */
export function setTarget(_target: Target): void {}

/** The dialog has closed: stop any animation. */
export function closeEyepiece(): void {}
