/**
 * Puts each board's HTML element on its face in the scene. Wide screens: a CSS
 * matrix3d homography. Narrow screens: a card in the lower part of the screen.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import { keys } from './path.ts';
import type { Board, StopId } from './types.ts';

interface Entry {
  board: Board;
  el: HTMLElement;
  stop: StopId;
  /** Workshop bay, or -1. */
  bay: number;
  focusable: boolean;
  last: string;
}

export const isNarrow = () => window.innerWidth < 760;

/** Maps a w×h rectangle onto four screen points (tl, tr, br, bl). */
export function homography(w: number, h: number, p: [number, number][]): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = p;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const det = dx1 * dy2 - dx2 * dy1;
  const g = det ? (dx3 * dy2 - dx2 * dy3) / det : 0;
  const k = det ? (dx1 * dy3 - dx3 * dy1) / det : 0;
  const a = x1 - x0 + g * x1;
  const b = x3 - x0 + k * x3;
  const d = y1 - y0 + g * y1;
  const e = y3 - y0 + k * y3;
  const f = (n: number) => +n.toFixed(8);
  return `matrix3d(${f(a / w)},${f(d / w)},0,${f(g / w)},${f(b / h)},${f(e / h)},0,${f(k / h)},0,0,1,0,${f(x0)},${f(y0)},0,1)`;
}

export class Boards {
  private entries: Entry[] = [];

  constructor(boards: { board: Board; stop: StopId }[]) {
    for (const { board, stop } of boards) {
      const el = document.querySelector<HTMLElement>(board.element);
      if (!el) {
        console.warn(`boards: no element ${board.element}`);
        continue;
      }
      const bay = el.classList.contains('bay') ? [...el.parentElement!.querySelectorAll('.bay')].indexOf(el) : -1;
      el.classList.add('on-board');
      this.entries.push({ board, el, stop, bay, focusable: !!el.querySelector('a, button'), last: '' });
    }
  }

  private hide(entry: Entry, off: boolean): void {
    entry.el.classList.toggle('off', off);
    // Visibility would take links out of the tab order, so only text loses it.
    entry.el.style.visibility = off && !entry.focusable ? 'hidden' : '';
  }

  /** `u` is the continuous key index the camera is at. */
  update(camera: PerspectiveCamera, u: number): void {
    const narrow = isNarrow();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;
    const current = keys[Math.round(u)];
    for (const entry of this.entries) {
      const { board, el, stop, bay } = entry;
      if (narrow) {
        if (entry.last !== 'card') {
          el.removeAttribute('style');
          el.classList.add('card');
          el.classList.remove('board');
          entry.last = 'card';
        }
        const on = current.stop === stop && current.bay === bay && Math.abs(u - Math.round(u)) < 0.3;
        this.hide(entry, !on);
        continue;
      }
      const first = keys.findIndex((k) => k.stop === stop);
      const last = keys.length - 1 - [...keys].reverse().findIndex((k) => k.stop === stop);
      const away = Math.max(0, first - u, u - last);

      const height = (board.cssWidth * board.height) / board.width;
      board.anchor.updateWorldMatrix(true, false);
      const corners = ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([sx, sy]) =>
        new Vector3((sx * board.width) / 2, (sy * board.height) / 2, 0).applyMatrix4(board.anchor.matrixWorld));
      const centre = new Vector3().setFromMatrixPosition(board.anchor.matrixWorld);
      const normal = new Vector3(0, 0, 1).transformDirection(board.anchor.matrixWorld);
      const facing = normal.dot(new Vector3().subVectors(camera.position, centre)) > 0;
      const projected = corners.map((c) => c.project(camera));
      const front = projected.every((p) => p.z < 1 && p.z > -1);
      const px = projected.map((p) => [((p.x + 1) / 2) * vw, ((1 - p.y) / 2) * vh] as [number, number]);
      const scale = (px[1][0] - px[0][0]) / board.cssWidth;
      const onScreen = Math.max(...px.map((p) => p[0])) > 0 && Math.min(...px.map((p) => p[0])) < vw
        && Math.max(...px.map((p) => p[1])) > 0 && Math.min(...px.map((p) => p[1])) < vh;
      const off = away > 0.55 || !facing || !front || !onScreen || scale < 0.3;
      this.hide(entry, off);
      el.classList.add('board');
      el.classList.remove('card');
      if (off) {
        entry.last = '';
        continue;
      }
      const transform = homography(board.cssWidth, height, px);
      if (transform !== entry.last) {
        el.style.width = `${board.cssWidth}px`;
        el.style.height = `${height.toFixed(2)}px`;
        el.style.transform = transform;
        entry.last = transform;
      }
      // Too far to read the body: show the heading alone, large.
      el.classList.toggle('far', scale < 0.66);
    }
  }
}
