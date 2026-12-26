/**
 * Clickable things. The behaviour lives on the HTML control; the 3D object only
 * forwards to it, and hover or focus on either lights both.
 */
import { Object3D, PerspectiveCamera, Raycaster, Vector2 } from 'three';
import { UNDRAWN } from './batch.ts';
import type { Hotspot } from './types.ts';

interface Live {
  spot: Hotspot;
  control: HTMLElement | null;
  amount: number;
  focused: boolean;
  hovered: boolean;
}

export class Hotspots {
  private live: Live[] = [];
  private ray = new Raycaster();
  private pointed: Live | null = null;

  constructor(private camera: PerspectiveCamera, private dirty: () => void) {
    this.ray.layers.enable(UNDRAWN);
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      this.point(this.pick(e));
    }, { passive: true });
    window.addEventListener('click', (e) => {
      // Synthetic clicks on controls have no pointer position: ignore them.
      if (!e.isTrusted) return;
      // A hovered object may have moved out from under a still cursor.
      const under = e.target === document.querySelector('#scene') ? this.pointed : null;
      (this.pick(e) ?? under)?.control?.click();
    });
  }

  /** The picture can run below the window, under a phone's toolbar. */
  private canvasHeight(): number {
    return document.querySelector('#scene')!.clientHeight || window.innerHeight;
  }

  add(spots: Hotspot[]): void {
    for (const spot of spots) {
      const l: Live = { spot, control: document.querySelector<HTMLElement>(spot.control), amount: 0, focused: false, hovered: false };
      const set = (key: 'focused' | 'hovered', value: boolean) => () => {
        l[key] = value;
        this.dirty();
      };
      l.control?.addEventListener('pointerenter', set('hovered', true));
      l.control?.addEventListener('pointerleave', set('hovered', false));
      l.control?.addEventListener('focus', set('focused', true));
      l.control?.addEventListener('blur', set('focused', false));
      this.live.push(l);
    }
  }

  private pick(e: MouseEvent): Live | null {
    const target = e.target as Element | null;
    if (target?.closest?.('a, button, .face, dialog, nav')) return null;
    const ndc = new Vector2((e.clientX / document.documentElement.clientWidth) * 2 - 1, 1 - (e.clientY / this.canvasHeight()) * 2);
    this.ray.setFromCamera(ndc, this.camera);
    let best: Live | null = null;
    let distance = Infinity;
    for (const l of this.live) {
      const hit = this.ray.intersectObject(l.spot.object, true).find((h) => (h.object as Object3D & { isSprite?: boolean }).isSprite !== true);
      if (hit && hit.distance < distance) {
        best = l;
        distance = hit.distance;
      }
    }
    return best;
  }

  private point(next: Live | null): void {
    if (next === this.pointed) return;
    this.pointed?.control?.classList.remove('hot');
    this.pointed = next;
    next?.control?.classList.add('hot');
    // Some objects only light their sign: a pointer would promise a click.
    document.body.style.cursor = next?.control?.matches('a, button') ? 'pointer' : '';
    this.dirty();
  }

  /** Runs the 3D reaction for a control. Returns the delay before any dialog opens. */
  activate(control: HTMLElement, reducedMotion: boolean): number {
    const l = this.live.find((x) => x.control === control);
    if (!l) return 0;
    l.spot.onActivate?.();
    this.dirty();
    return reducedMotion ? 0 : 650;
  }

  /** Eases hover amounts. True while any is changing. */
  update(dt: number): boolean {
    let moving = false;
    for (const l of this.live) {
      const goal = l.focused || l.hovered || this.pointed === l ? 1 : 0;
      if (l.amount === goal) continue;
      l.amount += (goal - l.amount) * Math.min(1, dt * 12);
      if (Math.abs(goal - l.amount) < 0.004) l.amount = goal;
      l.spot.onHover?.(l.amount);
      moving = true;
    }
    return moving;
  }
}
