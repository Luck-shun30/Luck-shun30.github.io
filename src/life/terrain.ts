/**
 * What the animals know about the hill: a height grid read from the meshes that
 * are actually drawn, so feet meet the triangles and routes avoid whatever has
 * been built, including props added later.
 */
import { Matrix4, Mesh, Object3D, Vector3 } from 'three';

export const CELL = 0.3;
// Wide enough for the meadow beyond the lookout.
const HALF = 126;
export const N = Math.ceil((HALF * 2) / CELL);
const NONE = -1e4;
/** Geometry this far above the surface is in an animal's way (less is hopped or brushed)... */
const STEP_OVER = 0.41;
/** ...unless it is higher than this. */
const HEAD_ROOM = 1.9;

export class Terrain {
  /** Walkable surface at each cell centre. */
  readonly height = new Float32Array(N * N).fill(NONE);
  /** Highest thing standing in each cell: what can hide an animal. */
  readonly top = new Float32Array(N * N).fill(NONE);
  /** Roofs and the like, kept apart so that what is beneath them stays in sight. */
  private over = new Float32Array(N * N).fill(NONE);
  private under = new Float32Array(N * N).fill(-NONE);
  private solid = new Uint8Array(N * N);
  private jobs: { mesh: Mesh; pass: number; from: number; to?: number }[] = [];
  ready = false;

  /** Static meshes carry `ground`, or `walk`: how much of the front of their index can be stood on. */
  constructor(scene: Object3D, skip: Object3D) {
    const statics = scene.children.filter((o): o is Mesh => (o as Mesh).isMesh && o !== skip);
    const ground = new Set(statics.filter((m) => m.userData.ground));
    const all: Mesh[] = [];
    const walk = (o: Object3D) => {
      // Hidden parts are spares that are not there to bump into. (Whole stops are hidden when far off.)
      if (o === skip || (!o.visible && o.parent !== scene)) return;
      const m = o as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
      // Only painted solids: the sky dome and far ridges are not things to bump into.
      if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && !(m as { isBatchedMesh?: boolean }).isBatchedMesh && !Array.isArray(m.material) && (m.material as { isMeshStandardMaterial?: boolean }).isMeshStandardMaterial && !m.material.transparent) all.push(m);
      for (const child of o.children) walk(child);
    };
    walk(scene);
    for (const mesh of ground) this.jobs.push({ mesh, pass: 0, from: 0 });
    for (const mesh of statics) if (mesh.userData.walk) this.jobs.push({ mesh, pass: 1, from: 0, to: mesh.userData.walk as number });
    // The open ground is already in the height grid: it must not count as an obstacle too.
    // Decks and floors first, so that they are stood on rather than walked into.
    for (const mesh of all) if (!ground.has(mesh)) this.jobs.push({ mesh, pass: 3, from: 0 });
    for (const mesh of all) if (!ground.has(mesh)) this.jobs.push({ mesh, pass: 2, from: 0 });
  }

  /** Reads meshes for at most `ms`. Returns true when the whole hill is in. */
  build(ms: number): boolean {
    const until = performance.now() + ms;
    const a = new Vector3();
    const b = new Vector3();
    const c = new Vector3();
    while (this.jobs.length) {
      const job = this.jobs[0];
      const g = job.mesh.geometry;
      const pos = g.attributes.position;
      const index = g.index;
      const count = job.to ?? (index ? index.count : pos.count);
      const m: Matrix4 = job.mesh.matrixWorld;
      let i = job.from;
      for (; i < count; i += 3) {
        if ((i & 1023) === 0 && performance.now() > until) break;
        a.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(m);
        b.fromBufferAttribute(pos, index ? index.getX(i + 1) : i + 1).applyMatrix4(m);
        c.fromBufferAttribute(pos, index ? index.getX(i + 2) : i + 2).applyMatrix4(m);
        this.add(a, b, c, job.pass);
      }
      if (i < count) {
        job.from = i;
        return false;
      }
      this.jobs.shift();
    }
    this.ready = true;
    return true;
  }

  private add(a: Vector3, b: Vector3, c: Vector3, pass: number): void {
    const minX = Math.min(a.x, b.x, c.x);
    const maxX = Math.max(a.x, b.x, c.x);
    const minZ = Math.min(a.z, b.z, c.z);
    const maxZ = Math.max(a.z, b.z, c.z);
    if (maxX < -HALF || minX > HALF || maxZ < -HALF || minZ > HALF) return;
    const den = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
    const flat = Math.abs(den) > 1e-7;
    const i0 = Math.max(0, Math.floor((minX + HALF) / CELL));
    const i1 = Math.min(N - 1, Math.floor((maxX + HALF) / CELL));
    const j0 = Math.max(0, Math.floor((minZ + HALF) / CELL));
    const j1 = Math.min(N - 1, Math.floor((maxZ + HALF) / CELL));
    const small = i1 - i0 < 4 && j1 - j0 < 4;
    const maxY = Math.max(a.y, b.y, c.y);
    let upward = false;
    if (pass === 1) {
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
      const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
      const ny = uz * vx - ux * vz;
      upward = ny > 0.7 * Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
      if (!upward) return;
    }
    if (pass === 3) {
      const ux = b.x - a.x, uy = b.y - a.y, uz = b.z - a.z;
      const vx = c.x - a.x, vy = c.y - a.y, vz = c.z - a.z;
      const ny = uz * vx - ux * vz;
      const twice = Math.hypot(uy * vz - uz * vy, ny, ux * vy - uy * vx);
      // Broad and level: a plank, not a pebble.
      if (ny < 0.95 * twice || twice < 0.2) return;
    }
    for (let j = j0; j <= j1; j++) {
      const z = (j + 0.5) * CELL - HALF;
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) * CELL - HALF;
        const k = j * N + i;
        let y = NONE;
        if (flat) {
          const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / den;
          const v = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / den;
          if (u >= -0.001 && v >= -0.001 && u + v <= 1.001) y = u * a.y + v * b.y + (1 - u - v) * c.y;
        }
        if (pass === 0) {
          if (y > this.height[k]) this.height[k] = y;
        } else if (pass === 3) {
          if (y !== NONE && y > this.height[k] && y < this.height[k] + 0.8) this.height[k] = y;
        } else if (pass === 1) {
          // Terrace tops and steps lie just above the ground; post caps do not count.
          if (y !== NONE && y > this.height[k] && y < this.height[k] + 0.75) this.height[k] = y;
        } else {
          let low = y;
          if (y === NONE) {
            if (!small) continue;
            y = maxY;
            low = Math.min(a.y, b.y, c.y);
          }
          // What lies at or below the surface hides nothing the surface does not.
          if (y < this.height[k] + 0.2) continue;
          if (low - this.height[k] >= HEAD_ROOM) {
            if (y > this.over[k]) this.over[k] = y;
            if (low < this.under[k]) this.under[k] = low;
            continue;
          }
          if (y > this.top[k]) this.top[k] = y;
          // In the body's way: low enough to bump into, or tall enough to pass right through.
          if (y - this.height[k] > STEP_OVER) this.solid[k] = 1;
        }
      }
    }
  }

  private cell(x: number, z: number): number {
    const i = Math.floor((x + HALF) / CELL);
    const j = Math.floor((z + HALF) / CELL);
    return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i;
  }

  /** Ground height, interpolated between cell centres. */
  ground(x: number, z: number): number {
    const fx = (x + HALF) / CELL - 0.5;
    const fz = (z + HALF) / CELL - 0.5;
    const i = Math.max(0, Math.min(N - 2, Math.floor(fx)));
    const j = Math.max(0, Math.min(N - 2, Math.floor(fz)));
    const u = Math.max(0, Math.min(1, fx - i));
    const v = Math.max(0, Math.min(1, fz - j));
    const k = j * N + i;
    const h = this.height;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + N] * (1 - u) + h[k + N + 1] * u) * v;
  }

  topAt(x: number, z: number): number {
    const k = this.cell(x, z);
    return k < 0 ? NONE : Math.max(this.top[k], this.over[k], this.height[k]);
  }

  /** Can a body of this radius stand here? */
  clear(x: number, z: number, radius: number): boolean {
    const r = Math.ceil(radius / CELL);
    const i = Math.floor((x + HALF) / CELL);
    const j = Math.floor((z + HALF) / CELL);
    if (i - r < 0 || j - r < 0 || i + r >= N || j + r >= N) return false;
    const here = this.height[j * N + i];
    if (here <= NONE) return false;
    for (let dj = -r; dj <= r; dj++) {
      for (let di = -r; di <= r; di++) {
        if (di * di + dj * dj > r * r + 1) continue;
        const k = (j + dj) * N + i + di;
        // Blocked, or a drop or wall right beside the body.
        if (this.solid[k] || Math.abs(this.height[k] - here) > 0.25 + 0.95 * CELL * Math.hypot(di, dj)) return false;
      }
    }
    return true;
  }

  /** True if ground, trees or buildings stand between the eye and the point. */
  hidden(eye: Vector3, x: number, y: number, z: number): boolean {
    const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z;
    const length = Math.hypot(dx, dy, dz);
    const n = Math.ceil(length / 0.45);
    for (let s = 4; s < n - 1; s++) {
      const t = s / n;
      const px = eye.x + dx * t, py = eye.y + dy * t - 0.05, pz = eye.z + dz * t;
      const k = this.cell(px, pz);
      // Tufts and flowers hide nothing.
      if (k < 0) continue;
      if (this.height[k] > py || (this.top[k] > py && this.top[k] - this.height[k] > 0.35) || (this.over[k] > py && this.under[k] < py)) return true;
    }
    return false;
  }
}
