/** Finds a way across the part of the hill the camera can see, hidden at both ends. */
import { PerspectiveCamera, Vector3 } from 'three';
import type { ScreenRect } from '../boards.ts';
import type { Terrain } from './terrain.ts';

/** Metres between route points. */
export const STEP = 0.5;
const MAX_POINTS = 110;

export interface View {
  camera: PerspectiveCamera;
  faces: ScreenRect[];
  width: number;
  height: number;
  /** A view out over the meadow: animals are far off and drawn larger. */
  far?: boolean;
}

export interface Body { height: number; length: number; radius: number }

/** An animal's size at scale 1, and the scale it is drawn at when there is room. */
export interface Want { height: number; length: number; width: number; natural: number }

export interface Route {
  /** x,z pairs. */
  points: Float32Array;
  count: number;
  /** Index of the spot in full view where it may stop. */
  anchor: number;
  /** Scale that makes the animal big enough to see at this distance. */
  scale: number;
  /** An end that is in the open: the animal fades there instead. */
  soft: boolean;
  /** Indexes of the first and last points in the picture. */
  first: number;
  last: number;
}

export const newRoute = (): Route => ({ points: new Float32Array(MAX_POINTS * 2), count: 0, anchor: 0, scale: 1, soft: false, first: 0, last: 0 });

export const bodyAt = (w: Want, scale: number, out: Body): Body => {
  out.height = w.height * scale;
  out.length = w.length * scale;
  out.radius = Math.max(0.2, w.width * scale * 0.5);
  return out;
};

const v = new Vector3();
const eye = new Vector3();
const ray = new Vector3();

/** Screen box of a body standing at (x, y, z), written into `out`. */
export function screenBox(view: View, x: number, y: number, z: number, body: Body, out: ScreenRect): boolean {
  v.set(x, y + body.height * 0.5, z).applyMatrix4(view.camera.matrixWorldInverse);
  const depth = -v.z;
  if (depth < 1) return false;
  v.applyMatrix4(view.camera.projectionMatrix);
  const px = (view.height * view.camera.projectionMatrix.elements[5] * 0.5) / depth;
  const h = body.height * px;
  const w = body.length * px;
  out.x = (v.x * 0.5 + 0.5) * view.width - w / 2;
  out.y = (0.5 - v.y * 0.5) * view.height - h / 2;
  out.width = w;
  out.height = h;
  return true;
}

export function hitsFace(faces: ScreenRect[], box: ScreenRect, margin: number): boolean {
  for (let i = 0; i < faces.length; i++) {
    const f = faces[i];
    if (box.x < f.x + f.width + margin && box.x + box.width > f.x - margin && box.y < f.y + f.height + margin && box.y + box.height > f.y - margin) return true;
  }
  return false;
}

export const portrait = (view: View) => view.width < view.height;

/** Smallest and tallest an animal should be on screen, in CSS pixels. */
export const pixels = (view: View): [number, number] => (view.far ? [portrait(view) ? 58 : 64, 130] : portrait(view) ? [54, 130] : [46, 210]);

// A phone's faces fill the width, leaving only slim strips of hill to use.
const margin = (view: View, wide: number, soft: boolean) => (portrait(view) || soft ? 3 : wide);

const onScreen = (view: View, b: ScreenRect) => b.x + b.width > 0 && b.x < view.width && b.y + b.height > 0 && b.y < view.height;

export class Finder {
  private box = { x: 0, y: 0, width: 0, height: 0 };
  private half = [new Float32Array(MAX_POINTS), new Float32Array(MAX_POINTS)];
  private body: Body = { height: 0, length: 0, radius: 0 };
  /** Set when a walk ended in the open. */
  private stopped = false;
  private spot = new Vector3();
  /** Why tries fail, for tuning. */
  readonly why = { ground: 0, size: 0, face: 0, blocked: 0, open: 0, short: 0, ok: 0 };

  constructor(private land: Terrain) {}

  /** A random patch of ground in front of the camera, between two distances. */
  cast(view: View, near: number, far: number, out: Vector3): void {
    const m = view.camera.matrixWorld.elements;
    eye.setFromMatrixPosition(view.camera.matrixWorld);
    const half = Math.atan(1 / view.camera.projectionMatrix.elements[0]);
    // Favour the middle of the picture: at its very edge an animal is easy to miss.
    const a = Math.atan2(-m[8], -m[10]) + (Math.random() + Math.random() - 1) * half;
    const d = near + Math.random() * (far - near);
    out.x = eye.x + Math.sin(a) * d;
    out.z = eye.z + Math.cos(a) * d;
    out.y = this.land.ground(out.x, out.z);
  }

  /** The ground seen at a point on the screen. */
  private under(view: View, sx: number, sy: number, out: Vector3): boolean {
    eye.setFromMatrixPosition(view.camera.matrixWorld);
    ray.set((sx / view.width) * 2 - 1, 1 - (sy / view.height) * 2, 0.5).unproject(view.camera).sub(eye).normalize();
    for (let t = 3; t < 150; t += t < 30 ? 0.3 : 0.7) {
      out.copy(ray).multiplyScalar(t).add(eye);
      const g = this.land.ground(out.x, out.z);
      if (g > -100 && out.y <= g) {
        out.y = g;
        return true;
      }
    }
    return false;
  }

  /** Is any of a body standing here visible to the camera? Or, with `whole`, all of it? */
  shows(view: View, x: number, z: number, body: Body, whole = false): boolean {
    const y = this.land.ground(x, z);
    if (!screenBox(view, x, y, z, body, this.box) || !onScreen(view, this.box)) return false;
    eye.setFromMatrixPosition(view.camera.matrixWorld);
    // Head, back and the two ends, seen across the line of sight.
    const rx = view.camera.matrixWorld.elements[0] * body.length * 0.4;
    const rz = view.camera.matrixWorld.elements[2] * body.length * 0.4;
    let seen = 0;
    if (!this.land.hidden(eye, x, y + body.height * 0.9, z)) seen++;
    if (!this.land.hidden(eye, x - rx, y + body.height * 0.45, z - rz)) seen++;
    if (!this.land.hidden(eye, x + rx, y + body.height * 0.45, z + rz)) seen++;
    return whole ? seen >= 2 : seen > 0;
  }

  private walk(view: View, x: number, z: number, heading: number, body: Body, out: Float32Array, soft: boolean): number {
    let y = this.land.ground(x, z);
    let turn = 0;
    let hidden = 0;
    this.stopped = false;
    let n = 0;
    for (; n < MAX_POINTS / 2 - 1; n++) {
      let found = false;
      for (let k = 0; k < 13 && !found; k++) {
        // Carry on, then try ever wider turns, favouring the way it was bending.
        const off = k === 0 ? turn * 0.6 + (Math.random() - 0.5) * 0.16 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.27 * (turn < 0 ? -1 : 1);
        const h = heading + off;
        const nx = x + Math.sin(h) * STEP, nz = z + Math.cos(h) * STEP;
        const ny = this.land.ground(nx, nz);
        if (Math.abs(ny - y) > STEP * 0.72 || !this.land.clear(nx, nz, body.radius)) continue;
        if (screenBox(view, nx, ny, nz, body, this.box) && onScreen(view, this.box) && hitsFace(view.faces, this.box, margin(view, 20, soft))) continue;
        turn = off;
        heading = h;
        x = nx;
        z = nz;
        y = ny;
        found = true;
      }
      if (!found) break;
      out[n * 2] = x;
      out[n * 2 + 1] = z;
      hidden = this.shows(view, x, z, body) ? 0 : hidden + 1;
      if (hidden >= 2) return n + 1;
    }
    if (n >= MAX_POINTS / 2 - 1) this.why.open++;
    else this.why.blocked++;
    this.stopped = true;
    return soft ? n : -1;
  }

  /**
   * One attempt. Starts from the ground under a random clear point of the screen
   * and walks both ways until the animal would be out of sight. `soft` also
   * takes routes that end in the open. Without `ends`, only a place to stand.
   */
  find(view: View, want: Want, out: Route, soft = false, ends = true): boolean {
    const spot = this.spot;
    const tall = portrait(view);
    const sx = view.width * (0.04 + Math.random() * 0.92);
    // Low in the frame more often: that is where the ground is.
    const sy = view.height * (0.995 - Math.pow(Math.random(), 1.4) * 0.72);
    for (const f of view.faces) if (sx > f.x && sx < f.x + f.width && sy > f.y && sy < f.y + f.height + 8) return this.fail('face');
    if (!this.under(view, sx, sy, spot)) return this.fail('ground');
    v.copy(spot).applyMatrix4(view.camera.matrixWorldInverse);
    const px = (view.height * view.camera.projectionMatrix.elements[5] * 0.5) / Math.max(1, -v.z);
    const [least, most] = pixels(view);
    const h = want.height * px;
    const scale = Math.max(least / h, Math.min(most / h, want.natural));
    if (scale > want.natural * (view.far ? 3.2 : 2.4) || scale < want.natural * 0.45) return this.fail('size');
    const body = bodyAt(want, scale, this.body);
    if (!this.land.clear(spot.x, spot.z, body.radius)) return this.fail('ground');
    if (!screenBox(view, spot.x, spot.y, spot.z, body, this.box)) return this.fail('size');
    const spare = tall ? this.box.width * 0.5 : this.box.width * 0.2;
    if (this.box.x < -spare || this.box.x + this.box.width > view.width + spare || this.box.y < 0 || this.box.y + this.box.height > view.height + this.box.height * 0.1) return this.fail('size');
    if (hitsFace(view.faces, this.box, margin(view, 16, soft))) return this.fail('face');
    // Where it may stop and stand it must be in the open, on fairly level ground.
    if (!this.shows(view, spot.x, spot.z, body, true)) return this.fail('ground');
    const half = body.length * 0.35;
    // Level along the way it will stand: side on to the camera.
    const e = view.camera.matrixWorld.elements;
    for (let side = -1; side <= 1; side += 2) {
      if (Math.abs(this.land.ground(spot.x + e[0] * half * side, spot.z + e[2] * half * side) - spot.y) > half * 0.4) return this.fail('ground');
    }
    out.scale = scale;
    out.soft = false;
    if (!ends) {
      out.points[0] = spot.x;
      out.points[1] = spot.z;
      out.count = 1;
      out.anchor = out.first = out.last = 0;
      return true;
    }
    // Mostly across the view, so the animal is seen side on.
    const m = view.camera.matrixWorld.elements;
    const across = Math.atan2(m[0], m[2]) + (Math.random() - 0.5) * (tall ? 0.6 : 1.3) + (Math.random() < 0.5 ? Math.PI : 0);
    const a = this.walk(view, spot.x, spot.z, across, body, this.half[0], soft);
    if (a < 0) return false;
    let open = this.stopped;
    const b = this.walk(view, spot.x, spot.z, across + Math.PI, body, this.half[1], soft);
    if (b < 0) return false;
    open ||= this.stopped;
    if (a + b < (soft ? 5 : 9)) return this.fail('short');
    const p = out.points;
    let n = 0;
    const push = (x: number, z: number) => {
      p[n * 2] = x;
      p[n * 2 + 1] = z;
      n++;
    };
    for (let i = b - 1; i >= 0; i--) push(this.half[1][i * 2], this.half[1][i * 2 + 1]);
    push(spot.x, spot.z);
    for (let i = 0; i < a; i++) push(this.half[0][i * 2], this.half[0][i * 2 + 1]);
    out.count = n;
    out.anchor = b;
    out.soft = open;
    // Round off the corners, then make sure rounding did not cut into anything.
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < n - 1; i++) {
        p[i * 2] = (p[i * 2 - 2] + 2 * p[i * 2] + p[i * 2 + 2]) / 4;
        p[i * 2 + 1] = (p[i * 2 - 1] + 2 * p[i * 2 + 1] + p[i * 2 + 3]) / 4;
      }
    }
    out.first = -1;
    for (let i = 0; i < n; i++) {
      const x = p[i * 2], z = p[i * 2 + 1];
      if (!this.land.clear(x, z, body.radius * 0.8)) return this.fail('blocked');
      if (screenBox(view, x, this.land.ground(x, z), z, body, this.box) && onScreen(view, this.box)) {
        if (hitsFace(view.faces, this.box, margin(view, 12, soft))) return this.fail('face');
        if (this.shows(view, x, z, body)) {
          if (out.first < 0) out.first = i;
          out.last = i;
        }
      }
    }
    if (out.first < 0) return this.fail('short');
    this.why.ok++;
    return true;
  }

  /** Does a route found earlier still keep clear of the faces? */
  still(view: View, want: Want, r: Route): boolean {
    const body = bodyAt(want, r.scale, this.body);
    for (let i = 0; i < r.count; i++) {
      const x = r.points[i * 2], z = r.points[i * 2 + 1];
      if (screenBox(view, x, this.land.ground(x, z), z, body, this.box) && onScreen(view, this.box) && hitsFace(view.faces, this.box, 2)) return false;
    }
    return true;
  }

  private fail(reason: keyof Finder['why']): false {
    this.why[reason]++;
    return false;
  }
}
