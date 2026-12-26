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
}

export interface Body { height: number; length: number; radius: number }

export interface Route {
  /** x,z pairs. */
  points: Float32Array;
  count: number;
  /** Index of the spot in full view where it may stop. */
  anchor: number;
}

export const newRoute = (): Route => ({ points: new Float32Array(MAX_POINTS * 2), count: 0, anchor: 0 });

const v = new Vector3();
const eye = new Vector3();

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

// A phone's faces fill the width, leaving only slim strips of hill to use.
const margin = (view: View, wide: number) => (view.width < view.height ? 3 : wide);

const onScreen = (view: View, b: ScreenRect) => b.x + b.width > 0 && b.x < view.width && b.y + b.height > 0 && b.y < view.height;

export class Finder {
  private box = { x: 0, y: 0, width: 0, height: 0 };
  private half = [new Float32Array(MAX_POINTS), new Float32Array(MAX_POINTS)];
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
    return whole ? seen === 3 : seen > 0;
  }

  private walk(view: View, x: number, z: number, heading: number, body: Body, out: Float32Array): number {
    let y = this.land.ground(x, z);
    let turn = 0;
    let hidden = 0;
    for (let n = 0; n < MAX_POINTS / 2 - 1; n++) {
      let found = false;
      for (let k = 0; k < 13 && !found; k++) {
        // Carry on, then try ever wider turns, favouring the way it was bending.
        const off = k === 0 ? turn * 0.6 + (Math.random() - 0.5) * 0.16 : (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.27 * (turn < 0 ? -1 : 1);
        const h = heading + off;
        const nx = x + Math.sin(h) * STEP, nz = z + Math.cos(h) * STEP;
        const ny = this.land.ground(nx, nz);
        if (Math.abs(ny - y) > STEP * 0.72 || !this.land.clear(nx, nz, body.radius)) continue;
        if (screenBox(view, nx, ny, nz, body, this.box) && onScreen(view, this.box) && hitsFace(view.faces, this.box, margin(view, 22))) continue;
        turn = off;
        heading = h;
        x = nx;
        z = nz;
        y = ny;
        found = true;
      }
      if (!found) {
        this.why.blocked++;
        return -1;
      }
      out[n * 2] = x;
      out[n * 2 + 1] = z;
      hidden = this.shows(view, x, z, body) ? 0 : hidden + 1;
      if (hidden >= 2) return n + 1;
    }
    this.why.open++;
    return -1;
  }

  /**
   * One attempt. Starts from a random spot in view and walks both ways until
   * the animal would be out of sight. `tall` is its wanted height on screen.
   */
  find(view: View, body: Body, out: Route, ends = true): boolean {
    const spot = this.spot;
    this.cast(view, 7, 48, spot);
    if (!this.land.clear(spot.x, spot.z, body.radius)) return this.fail('ground');
    if (!screenBox(view, spot.x, spot.y, spot.z, body, this.box)) return this.fail('size');
    if (this.box.height < (view.width < view.height ? 22 : 44) || this.box.height > 210) return this.fail('size');
    const spare = view.width < view.height ? this.box.width * 0.6 : this.box.width * 0.2;
    if (this.box.x < -spare || this.box.x + this.box.width > view.width + spare || this.box.y < 0 || this.box.y + this.box.height > view.height) return this.fail('size');
    if (hitsFace(view.faces, this.box, margin(view, 24))) return this.fail('face');
    // Where it may stop and stand it must be wholly in the open, on fairly level ground.
    if (!this.shows(view, spot.x, spot.z, body, true)) return this.fail('ground');
    const half = body.length * 0.35;
    // Level along the way it will stand: side on to the camera.
    const e = view.camera.matrixWorld.elements;
    for (let side = -1; side <= 1; side += 2) {
      if (Math.abs(this.land.ground(spot.x + e[0] * half * side, spot.z + e[2] * half * side) - spot.y) > half * 0.4) return this.fail('ground');
    }
    if (!ends) {
      out.points[0] = spot.x;
      out.points[1] = spot.z;
      out.count = 1;
      out.anchor = 0;
      return true;
    }
    // Mostly across the view, so the animal is seen side on.
    const m = view.camera.matrixWorld.elements;
    const across = Math.atan2(m[0], m[2]) + (Math.random() - 0.5) * (view.width < view.height ? 0.5 : 1.5) + (Math.random() < 0.5 ? Math.PI : 0);
    const a = this.walk(view, spot.x, spot.z, across, body, this.half[0]);
    if (a < 0) return false;
    const b = this.walk(view, spot.x, spot.z, across + Math.PI, body, this.half[1]);
    if (b < 0) return false;
    if (a + b < 9) return this.fail('short');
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
    // Round off the corners, then make sure rounding did not cut into anything.
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 1; i < n - 1; i++) {
        p[i * 2] = (p[i * 2 - 2] + 2 * p[i * 2] + p[i * 2 + 2]) / 4;
        p[i * 2 + 1] = (p[i * 2 - 1] + 2 * p[i * 2 + 1] + p[i * 2 + 3]) / 4;
      }
    }
    for (let i = 0; i < n; i++) {
      const x = p[i * 2], z = p[i * 2 + 1];
      if (!this.land.clear(x, z, body.radius * 0.8)) return this.fail('blocked');
      if (screenBox(view, x, this.land.ground(x, z), z, body, this.box) && onScreen(view, this.box) && hitsFace(view.faces, this.box, margin(view, 18))) return this.fail('face');
    }
    this.why.ok++;
    return true;
  }

  private spot = new Vector3();
  private fail(reason: keyof Finder['why']): false {
    this.why[reason]++;
    return false;
  }
}
