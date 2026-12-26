/**
 * Puts each board's HTML element on its face in the scene with a CSS matrix3d
 * homography, at every window size. A face carries its words for as long as it
 * can be seen: whole when they are large enough to read, the heading alone when
 * it is far off.
 */
import { type Object3D, PerspectiveCamera, Vector3 } from 'three';
import type { FaceBox } from './fit.ts';
import type { Occluders } from './occlude.ts';
import type { PathView } from './path.ts';
import type { Board, Placement, StopId } from './types.ts';

/** Below this on-screen size of a CSS pixel only the heading is kept, in large type. */
const FAR = 0.45;
/** A face narrower than this on screen, in pixels, is left blank. */
const TINY = 14;
/** How often, in ms, what stands in front of each face is looked at again. */
const LOOK_EVERY = 160;
/** Sample points across a face, as shares of its width and height. */
const SAMPLES = [0.1, 0.5, 0.9].flatMap((x) => [0.12, 0.5, 0.88].map((y) => [x, y] as const));
/** Hidden once this many samples are behind something. */
const COVERED = 2;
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
  far: boolean;
  covered: boolean;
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
  private looked = 0;
  /** A look is owed: the camera has moved since the last one. */
  pending = false;
  private seenFrom = new Vector3();

  constructor(private occluders: Occluders) {
    // Every face is out of the page's flow and dark until its stop is built.
    for (const el of document.querySelectorAll('.face, .spot')) el.classList.add('on-board', 'off');
  }

  add(boards: { board: Board; stop: StopId }[]): void {
    for (const { board, stop } of boards) {
      const el = document.querySelector<HTMLElement>(board.element);
      if (!el) {
        console.warn(`boards: no element ${board.element}`);
        continue;
      }
      el.classList.toggle('temp', !!board.temporary);
      this.entries.push({
        board, el, stop, id: el.id, heading: /^H\d$/.test(el.tagName), place: board,
        roomy: board.cssWidth, css: board.cssWidth, minScale: 1, on: false, far: false, covered: false, last: '', points: [],
      });
    }
  }

  /** Gives every element back to the plain page. */
  release(): void {
    for (const el of document.querySelectorAll<HTMLElement>('.face, .spot')) {
      el.style.transform = el.style.width = el.style.height = '';
      el.style.removeProperty('--far');
    }
  }

  /** Dev check once every stop is in. */
  verify(): void {
    for (const el of document.querySelectorAll('.face, .spot')) {
      if (!this.entries.some((e) => e.el === el)) console.warn(`boards: #${el.id} has no board`);
    }
  }

  private size(entry: Entry, width: number): void {
    const { place, el } = entry;
    entry.css = width;
    el.style.width = `${width.toFixed(1)}px`;
    const height = (width * place.height) / place.width;
    el.style.height = `${height.toFixed(1)}px`;
    // The heading alone, as large as the face allows: its longest word across, all of it down.
    const title = el.matches('h2, h3') ? el : el.querySelector('h2, h3');
    if (title) {
      const words = title.textContent!.trim().split(/\s+/);
      const longest = Math.max(...words.map((w) => w.length));
      el.style.setProperty('--far', `${Math.min((width * 0.82) / (longest * 0.6), (height * 0.74) / (Math.min(words.length, 3) * 1.15)).toFixed(1)}px`);
    }
    entry.last = '';
  }

  /** Widens the layout, up to `limit` times the authored width, until nothing is clipped. */
  private grow(entry: Entry, limit: number): void {
    const { el, place } = entry;
    while ((el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) && entry.css < place.cssWidth * limit) {
      this.size(entry, entry.css * 1.04);
    }
  }

  /** Picks each face's placement and surface, and a layout width its content fits. */
  prepare(portrait: boolean, only?: StopId): void {
    for (const entry of this.entries) {
      if (only && entry.stop !== only) continue;
      const { board, el } = entry;
      // Measured as the whole card.
      entry.far = false;
      el.classList.remove('far');
      entry.place = portrait ? { ...board, ...board.portrait } : board;
      const other = board.portrait?.object;
      if (board.object) board.object.visible = !portrait || !other;
      if (other) other.visible = portrait;
      if (board.temporary && entry.place.object) entry.place.object.visible = entry.on;
      entry.minScale = entry.heading ? MIN_SCALE.heading : MIN_SCALE[portrait ? 'port' : 'land'];
      this.size(entry, entry.place.cssWidth);
      this.grow(entry, 1.6);
      entry.roomy = entry.css;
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
  settle(scales: Map<string, number>, only?: StopId): void {
    for (const entry of this.entries) {
      if (only && entry.stop !== only) continue;
      const scale = scales.get(entry.id);
      let width = entry.roomy;
      if (scale !== undefined && scale < entry.minScale - 0.005) width *= scale / entry.minScale;
      else if (scale !== undefined && scale > MAX_SCALE) width *= scale / MAX_SCALE;
      this.size(entry, width);
      // Small words can be zoomed; clipped ones are gone.
      this.grow(entry, 2);
    }
  }

  /**
   * Places every face of the stops in `live`. `view` is the view being rested on
   * or approached. True if a temporary surface appeared or left.
   */
  update(camera: PerspectiveCamera, live: Set<StopId>, view: string, width: number, height: number, now: number): boolean {
    let changed = false;
    const moved = this.seenFrom.distanceToSquared(camera.position) > 0.0009;
    const look = now - this.looked >= (moved ? LOOK_EVERY : LOOK_EVERY * 3);
    this.pending = moved && !look;
    if (look) {
      this.looked = now;
      this.seenFrom.copy(camera.position);
    }
    for (const entry of this.entries) {
      const { el, place, board } = entry;
      let on = live.has(entry.stop) && !board.hiddenIn?.includes(view) && this.shown(place.anchor);
      let facing = false;
      let front = false;
      let far = false;
      if (on) {
        const corners = this.corners(place);
        const centre = new Vector3().setFromMatrixPosition(place.anchor.matrixWorld);
        const normal = new Vector3(0, 0, 1).transformDirection(place.anchor.matrixWorld);
        const toward = new Vector3().subVectors(camera.position, centre).normalize();
        facing = normal.dot(toward) > 0.12;
        const projected = corners.map((c) => c.clone().project(camera));
        front = projected.every((p) => p.z < 1 && p.z > -1);
        entry.points = projected.map((p) => [((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height] as [number, number]);
        const [tl, tr, br, bl] = entry.points;
        const tall = Math.min(Math.hypot(tl[0] - bl[0], tl[1] - bl[1]), Math.hypot(tr[0] - br[0], tr[1] - br[1]));
        const scale = tall / ((entry.css * place.height) / place.width);
        const xs = entry.points.map((p) => p[0]);
        const ys = entry.points.map((p) => p[1]);
        on = facing && front && Math.max(...xs) - Math.min(...xs) >= TINY
          && Math.max(...xs) > 0 && Math.min(...xs) < width && Math.max(...ys) > 0 && Math.min(...ys) < height;
        // A little give either side, so it does not flutter at the threshold.
        far = scale < FAR * (entry.far ? 1.05 : 0.97) && !!el.querySelector('h2, h3');
        if (on && look) entry.covered = this.covered(camera, corners, normal, board.object ?? place.object);
        on &&= !entry.covered;
      }
      if (far !== entry.far) {
        entry.far = far;
        el.classList.toggle('far', far);
      }
      if (on !== entry.on) {
        entry.on = on;
        if (board.temporary && place.object) {
          place.object.visible = on;
          changed = true;
        }
        el.classList.toggle('off', !on);
      }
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

  /** False under a hidden parent: the other orientation's surface, or a stop put away. */
  private shown(o: Object3D | null): boolean {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  private covered(camera: PerspectiveCamera, corners: Vector3[], normal: Vector3, own: Object3D | undefined): boolean {
    const [tl, tr, br, bl] = corners;
    let hidden = 0;
    for (const [x, y] of SAMPLES) {
      const top = tl.clone().lerp(tr, x);
      const point = top.lerp(bl.clone().lerp(br, x), y).addScaledVector(normal, 0.03);
      if (this.occluders.blocked(camera.position, point, own) && ++hidden >= COVERED) return true;
    }
    return false;
  }

  /** Look again on the next frame. */
  stale(): void {
    this.looked = -LOOK_EVERY * 3;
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
