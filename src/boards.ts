/**
 * Puts each board's HTML element on its face in the scene with a CSS matrix3d
 * homography, at every window size. Faces fade in when their view is near.
 */
import { PerspectiveCamera, Vector3 } from 'three';
import type { FaceBox } from './fit.ts';
import type { PathView } from './path.ts';
import type { Board, Placement, StopId } from './types.ts';

/** A face shows while the camera is within this many views of one that lists it. */
const NEAR = 0.62;
/** Smallest on-screen size of a CSS pixel. Face body text is 18px, so 17px or more. */
const MIN_SCALE = { land: 0.96, port: 0.93, heading: 0.6 };
const MAX_SCALE = 1.35;

export interface ScreenRect { x: number; y: number; width: number; height: number }

interface Entry {
  board: Board;
  el: HTMLElement;
  stop: StopId;
  id: string;
  /** A title on its own: no body text to keep legible. */
  heading: boolean;
  place: Placement;
  /** Layout width that holds the content, then the one in use. */
  roomy: number;
  css: number;
  minScale: number;
  on: boolean;
  last: string;
  points: [number, number][];
}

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
      el.classList.add('on-board', 'off');
      el.classList.toggle('temp', !!board.temporary);
      this.entries.push({
        board, el, stop, id: el.id, heading: /^H\d$/.test(el.tagName), place: board,
        roomy: board.cssWidth, css: board.cssWidth, minScale: 1, on: false, last: '', points: [],
      });
    }
    if (import.meta.env.DEV) {
      for (const el of document.querySelectorAll('.face, .spot')) {
        if (!el.classList.contains('on-board')) console.warn(`boards: #${el.id} has no board`);
      }
    }
  }

  private size(entry: Entry, width: number): void {
    const { place, el } = entry;
    entry.css = width;
    el.style.width = `${width.toFixed(1)}px`;
    el.style.height = `${((width * place.height) / place.width).toFixed(1)}px`;
    entry.last = '';
  }

  /** Picks each face's placement and surface, and a layout width its content fits. */
  prepare(portrait: boolean): void {
    for (const entry of this.entries) {
      const { board, el } = entry;
      entry.place = portrait ? { ...board, ...board.portrait } : board;
      const other = board.portrait?.object;
      if (board.object) board.object.visible = !portrait || !other;
      if (other) other.visible = portrait;
      if (board.temporary && entry.place.object) entry.place.object.visible = entry.on;
      entry.minScale = entry.heading ? MIN_SCALE.heading : MIN_SCALE[portrait ? 'port' : 'land'];
      let width = entry.place.cssWidth;
      this.size(entry, width);
      while ((el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && width < entry.place.cssWidth * 1.6) {
        this.size(entry, (width *= 1.04));
      }
      entry.roomy = width;
    }
  }

  /** The faces a view lists, as boxes to fit the camera to. */
  boxes(view: PathView): (FaceBox & { id: string })[] {
    return this.entries.filter((e) => view.faces.includes(e.id)).map((entry) => {
      const { place } = entry;
      return {
        id: entry.id,
        corners: this.corners(place),
        height: (entry.roomy * place.height) / place.width,
        minScale: entry.minScale,
      };
    });
  }

  private corners({ anchor, width, height }: Placement): Vector3[] {
    anchor.updateWorldMatrix(true, false);
    return ([[-1, 1], [1, 1], [1, -1], [-1, -1]] as const).map(([sx, sy]) =>
      new Vector3((sx * width) / 2, (sy * height) / 2, 0).applyMatrix4(anchor.matrixWorld));
  }

  /** Reflows faces that would still be too small (or far too large) at rest. */
  settle(scales: Map<string, number>): void {
    for (const entry of this.entries) {
      const scale = scales.get(entry.id);
      let width = entry.roomy;
      if (scale !== undefined && scale < entry.minScale - 0.005) width *= scale / entry.minScale;
      else if (scale !== undefined && scale > MAX_SCALE) width *= scale / MAX_SCALE;
      this.size(entry, width);
    }
  }

  /** `u` is the continuous view index. True if a temporary surface appeared or left. */
  update(camera: PerspectiveCamera, u: number, views: PathView[], width: number, height: number): boolean {
    const active = new Set<string>();
    for (let i = Math.ceil(u - NEAR); i <= u + NEAR; i++) views[i]?.faces.forEach((f) => active.add(f));
    let changed = false;
    for (const entry of this.entries) {
      const { el, place } = entry;
      let on = active.has(entry.id);
      // Faces stay placed while they fade out.
      const corners = this.corners(place);
      const centre = new Vector3().setFromMatrixPosition(place.anchor.matrixWorld);
      const normal = new Vector3(0, 0, 1).transformDirection(place.anchor.matrixWorld);
      const facing = normal.dot(new Vector3().subVectors(camera.position, centre)) > 0;
      const projected = corners.map((c) => c.project(camera));
      const front = projected.every((p) => p.z < 1 && p.z > -1);
      entry.points = projected.map((p) => [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height] as [number, number]);
      on &&= facing && front;
      if (on !== entry.on) {
        entry.on = on;
        if (entry.board.temporary && place.object) {
          place.object.visible = on;
          changed = true;
        }
      }
      el.classList.toggle('off', !on);
      if (!facing || !front) {
        // Out of sight but still in the tab order.
        if (entry.last !== 'away') el.style.transform = 'translate(-200vw, 0)';
        entry.last = 'away';
        continue;
      }
      const transform = homography(entry.css, (entry.css * place.height) / place.width, entry.points);
      if (transform !== entry.last) {
        el.style.transform = transform;
        entry.last = transform;
      }
    }
    return changed;
  }

  /** Screen rectangles of the faces now showing. */
  rects(): ScreenRect[] {
    return this.entries.filter((e) => e.on).map((e) => {
      const xs = e.points.map((p) => p[0]);
      const ys = e.points.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
    });
  }

  /** For scripts/check-text.ts. */
  report() {
    return this.entries.map((e) => ({
      id: e.id, stop: e.stop, on: e.on, temporary: !!e.board.temporary,
      cssWidth: e.css, cssHeight: (e.css * e.place.height) / e.place.width, points: e.points,
    }));
  }
}
