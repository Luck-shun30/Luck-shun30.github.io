/**
 * The hill: ground, terrace platforms, the stepped path, trees and rocks.
 * Everything here is seeded, so the baked shading always matches.
 */
import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import * as kit from './kit.ts';
import { terraces, toWorld } from './path.ts';
import type { StopId, Terrace } from './types.ts';

const P = kit.P;

/* ------------------------------------------------------------ noise */

function hash2(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/* ------------------------------------------------------------ terraces */

/** Signed distance from a world point to a terrace's rounded footprint. */
export function terraceDistance(t: Terrace, x: number, z: number): number {
  const dx = x - t.position.x;
  const dz = z - t.position.z;
  const c = Math.cos(t.yaw);
  const s = Math.sin(t.yaw);
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  const r = 2.2;
  const qx = Math.abs(lx) - t.width / 2 + r;
  const qz = Math.abs(lz) - t.depth / 2 + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r;
}

/* ------------------------------------------------------------ path */

export interface PathPoint { p: Vector3; tangent: Vector3; leg: number }

/** Where the path meets a terrace: downhill (1) or uphill (-1), however the terrace is turned. */
function entry(t: Terrace, side: 1 | -1): Vector3 {
  const a = Math.atan2(t.position.x, t.position.z);
  const reach = Math.abs(Math.cos(t.yaw - a)) * t.width / 2 + Math.abs(Math.sin(t.yaw - a)) * t.depth / 2;
  return new Vector3(side * (reach + 0.2), 0, 1.2).applyAxisAngle(new Vector3(0, 1, 0), a).add(t.position);
}

function legPoints(i: number): PathPoint[] {
  const a = terraces[i];
  const b = terraces[i + 1];
  const start = entry(a, 1);
  const end = entry(b, -1);
  const r0 = Math.hypot(start.x, start.z);
  const r1 = Math.hypot(end.x, end.z);
  const a0 = Math.atan2(start.x, start.z);
  let da = Math.atan2(end.x, end.z) - a0;
  while (da < 0) da += Math.PI * 2;
  const at = (t: number) => {
    const r = r0 + (r1 - r0) * t + Math.sin(t * Math.PI) * 2.5;
    const ang = a0 + da * t;
    const y = start.y + (end.y - start.y) * smoothstep(0, 1, t * 0.7 + smoothstep(0, 1, t) * 0.3);
    return new Vector3(Math.sin(ang) * r, y, Math.cos(ang) * r);
  };
  let length = 0;
  for (let j = 1; j <= 60; j++) length += at(j / 60).distanceTo(at((j - 1) / 60));
  const n = Math.ceil(length / 0.72);
  const out: PathPoint[] = [];
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    out.push({ p: at(t), tangent: at(Math.min(1, t + 0.01)).sub(at(Math.max(0, t - 0.01))).normalize(), leg: i });
  }
  return out;
}

export const pathPoints: PathPoint[] = terraces.slice(0, -1).flatMap((_, i) => legPoints(i));

function pathDistance(x: number, z: number): [number, number] {
  let best = 1e9;
  let y = 0;
  for (const { p } of pathPoints) {
    const d = (p.x - x) ** 2 + (p.z - z) ** 2;
    if (d < best) { best = d; y = p.y; }
  }
  return [Math.sqrt(best), y];
}

/* ------------------------------------------------------------ height */

export function heightAt(x: number, z: number): number {
  const r = Math.hypot(x, z);
  let h = r < 10 ? 60 : Math.max(0, 60 - (r - 10) / 0.86);
  const rough = smoothstep(9, 18, r);
  h += rough * ((noise(x * 0.11 + 40, z * 0.11 + 40) - 0.5) * 4.2 + (noise(x * 0.31, z * 0.31) - 0.5) * 1.3);
  // Rock strata: grassy ledges over short cliffs.
  const step = 3.4;
  const at = h / step + (noise(x * 0.07, z * 0.07) - 0.5) * 0.5;
  const ledge = (Math.floor(at) + smoothstep(0.42, 0.96, at - Math.floor(at))) * step;
  h += (ledge - h) * 0.72 * smoothstep(11, 17, r) * (1 - smoothstep(64, 74, r));
  if (r > 70) h += (noise(x * 0.04, z * 0.04) - 0.35) * 5 * smoothstep(70, 95, r);
  const [pd, py] = pathDistance(x, z);
  if (pd < 3.5) h += (py - 0.42 - h) * (1 - smoothstep(1.1, 3.5, pd));
  for (let i = terraces.length - 1; i >= 0; i--) {
    const t = terraces[i];
    const d = terraceDistance(t, x, z);
    if (d < 5.5) h += (t.position.y - 0.45 - h) * (1 - smoothstep(0.3, 5.5, d));
  }
  return h;
}

/* ------------------------------------------------------------ ground */

const SECTORS = 8;

/** The open ground, in sectors. */
export function* buildGround(): Generator<void, BufferGeometry[]> {
  const radii: number[] = [0];
  for (let r = 1.2; r < 76; r += 1.25) radii.push(r);
  for (let r = 79, step = 4; r < 200; r += step, step *= 1.3) radii.push(r);
  const seg = 208;
  const grid: Vector3[][] = [];
  for (const [i, r] of radii.entries()) {
    const row: Vector3[] = [];
    for (let j = 0; j < seg; j++) {
      const jr = i === 0 ? 0 : (hash2(i, j) - 0.5) * 0.45;
      const ja = i === 0 ? 0 : (hash2(j, i + 91) - 0.5) * 0.6;
      const a = ((j + ja) / seg) * Math.PI * 2;
      const rr = r + jr;
      const x = Math.sin(a) * rr;
      const z = Math.cos(a) * rr;
      row.push(new Vector3(x, heightAt(x, z), z));
      if (j % 52 === 51) yield;
    }
    grid.push(row);
  }

  const sectors = Array.from({ length: SECTORS }, () => ({ pos: [] as number[], col: [] as number[] }));
  const color = new Color();
  const ab = new Vector3();
  const ac = new Vector3();
  const face = (s: number, a: Vector3, b: Vector3, c: Vector3, id: number) => {
    const n = ab.subVectors(b, a).cross(ac.subVectors(c, a)).normalize();
    const cx = (a.x + b.x + c.x) / 3;
    const cy = (a.y + b.y + c.y) / 3;
    const cz = (a.z + b.z + c.z) / 3;
    const patch = noise(cx * 0.09 + 7, cz * 0.09 + 3);
    if (n.y < 0.52) color.set(patch > 0.5 ? '#63706F' : '#515F60');
    else if (cy > 56 && patch > 0.64 && n.y > 0.82) color.set(P.snow);
    else if (n.y < 0.76) color.set(patch > 0.55 ? '#527A55' : '#3F6450');
    else color.set(patch > 0.62 ? '#6C9457' : patch > 0.36 ? P.moss : '#4A7350');
    // Bands of stone show on the cliffs.
    const band = n.y < 0.62 ? (noise(cy * 0.85, patch * 1.5) - 0.5) * 0.11 : 0;
    color.offsetHSL(0, 0, (hash2(id, s) - 0.5) * 0.045 + band);
    for (const v of [a, b, c]) {
      sectors[s].pos.push(v.x, v.y, v.z);
      sectors[s].col.push(color.r, color.g, color.b);
    }
  };
  for (let i = 0; i < radii.length - 1; i++) {
    for (let j = 0; j < seg; j++) {
      const s = Math.floor((j / seg) * SECTORS);
      const a = grid[i][j];
      const b = grid[i + 1][j];
      const c = grid[i + 1][(j + 1) % seg];
      const d = grid[i][(j + 1) % seg];
      face(s, a, b, c, i * seg + j);
      if (i > 0) face(s, a, c, d, i * seg + j + 100000);
    }
    if (i % 6 === 5) yield;
  }
  const out: BufferGeometry[] = [];
  for (const { pos, col } of sectors) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.computeVertexNormals();
    g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    g.setAttribute('ao', new BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
    const index = new Uint32Array(pos.length / 3).map((_, i) => i);
    g.setIndex(new BufferAttribute(index, 1));
    out.push(g);
    yield;
  }
  return out;
}

/* ------------------------------------------------------------ platforms */

/** Flat top with a soft lip, plus the boulders that hold it up. Terrace local frame. */
function* platform(t: Terrace, seed: number): Generator<void, BufferGeometry[]> {
  const rng = kit.seeded(seed);
  const w = t.width;
  const d = t.depth;
  const R = 2.2;
  const nx = Math.ceil(w / 0.55);
  const nz = Math.ceil(d / 0.55);
  const clampRound = (x: number, z: number): [number, number] => {
    const ix = Math.max(-w / 2 + R, Math.min(w / 2 - R, x));
    const iz = Math.max(-d / 2 + R, Math.min(d / 2 - R, z));
    const l = Math.hypot(x - ix, z - iz);
    return l > R ? [ix + ((x - ix) / l) * R, iz + ((z - iz) / l) * R] : [x, z];
  };
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const color = new Color();
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const [x, z] = clampRound(-w / 2 + (w * i) / nx, -d / 2 + (d * j) / nz);
      pos.push(x, 0, z);
      const n = noise(x * 0.45 + seed, z * 0.45);
      color.set(P.moss).lerp(new Color(n > 0.5 ? '#7BA262' : '#46704E'), Math.min(1, Math.abs(n - 0.5) * 2.2));
      if (noise(x * 0.3 - seed, z * 0.3 + 5) > 0.68) color.lerp(new Color('#9A8763'), 0.55);
      col.push(color.r, color.g, color.b);
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const q = j * (nx + 1) + i;
      idx.push(q, q + nx + 1, q + nx + 2, q, q + nx + 2, q + 1);
    }
  }
  const top = new BufferGeometry();
  top.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  top.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  top.setIndex(idx);
  top.computeVertexNormals();
  top.setAttribute('ao', new BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));

  // Rim: walk the rounded outline.
  const outline: Vector3[] = [];
  const corners: [number, number, number][] = [[w / 2 - R, d / 2 - R, 0], [-w / 2 + R, d / 2 - R, 1], [-w / 2 + R, -d / 2 + R, 2], [w / 2 - R, -d / 2 + R, 3]];
  for (const [cx, cz, q] of corners) {
    for (let i = 0; i <= 8; i++) {
      const a = (q + i / 8) * (Math.PI / 2);
      outline.push(new Vector3(cx + Math.cos(a) * R, 0, cz + Math.sin(a) * R));
    }
  }
  const skirt: number[] = [];
  const skirtIdx: number[] = [];
  outline.forEach((p, i) => {
    const l = Math.hypot(p.x / (w / 2), p.z / (d / 2)) || 1;
    skirt.push(p.x, 0, p.z, p.x + (p.x / l / w) * 0.5, -0.9, p.z + (p.z / l / d) * 0.5);
    const a = i * 2;
    const b = ((i + 1) % outline.length) * 2;
    skirtIdx.push(a, b + 1, a + 1, a, b, b + 1);
  });
  const side = new BufferGeometry();
  side.setAttribute('position', new BufferAttribute(new Float32Array(skirt), 3));
  side.setIndex(skirtIdx);
  side.computeVertexNormals();
  kit.paint(side, '#4E5F55');

  const out: BufferGeometry[] = [top, side];
  let along = 0;
  yield;
  for (let i = 0; i < outline.length; i++) {
    if (i % 3 === 2) yield;
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    const len = a.distanceTo(b);
    while (along < len) {
      const p = a.clone().lerp(b, along / len);
      const r = 0.3 + rng() * 0.3;
      out.push(kit.place(kit.rock(r, rng, rng() < 0.6 ? P.rock : P.rockLight), { x: p.x, y: -r * 0.72 - 0.04, z: p.z, ry: rng() * 6 }));
      // Second course on the side the camera sees.
      if (p.z > 0 || Math.abs(p.x) > w / 2 - 1) {
        const r2 = 0.55 + rng() * 0.45;
        out.push(kit.place(kit.rock(r2, rng, rng() < 0.7 ? '#4C5D63' : P.rock), { x: p.x * 1.02 + (rng() - 0.5) * 0.5, y: -1.1 - rng() * 0.5, z: p.z + (p.z > 0 ? 0.15 : 0), ry: rng() * 6 }));
      }
      if (rng() < 0.3) out.push(...kit.placeAll(kit.tuft(rng), { x: p.x * 0.97, z: p.z * 0.96 }));
      along += 0.55 + rng() * 0.25;
    }
    along -= len;
  }
  return out;
}

function toWorldGeometry(t: Terrace, list: BufferGeometry[]): BufferGeometry[] {
  return kit.placeAll(list, { ry: t.yaw, x: t.position.x, y: t.position.y, z: t.position.z });
}

/* ------------------------------------------------------------ path steps */

/** Where the lantern glass of one leg hangs. */
export function pathLamps(leg: number): Vector3[] {
  const out: Vector3[] = [];
  pathPoints.filter((p) => p.leg === leg).forEach(({ p, tangent }, i) => {
    if (i % 9 !== 4) return;
    const n = new Vector3(tangent.z, 0, -tangent.x).normalize();
    if (n.dot(new Vector3(p.x, 0, p.z)) > 0) n.negate();
    const at = p.clone().addScaledVector(n, 1.1);
    at.y = p.y + 1.15;
    if (terraces.every((t) => terraceDistance(t, at.x, at.z) > 0.8)) out.push(at);
  });
  return out;
}

function steps(leg: number): BufferGeometry[] {
  const rng = kit.seeded(700 + leg);
  const pts = pathPoints.filter((p) => p.leg === leg);
  const out: BufferGeometry[] = [];
  const posts: Vector3[] = [];
  pts.forEach(({ p, tangent }, i) => {
    const yaw = Math.atan2(tangent.x, tangent.z);
    const w = 1.55 + rng() * 0.2;
    out.push(kit.place(kit.box(w, 0.5, 0.7, rng() < 0.75 ? '#848D88' : '#9C8260', rng, 0.09, 2), { x: p.x, y: p.y - 0.27, z: p.z, ry: yaw + (rng() - 0.5) * 0.14 }));
    if (i % 4 === 2) {
      // Outer side of the spiral.
      const n = new Vector3(tangent.z, 0, -tangent.x).normalize();
      if (n.dot(new Vector3(p.x, 0, p.z)) < 0) n.negate();
      const post = p.clone().addScaledVector(n, 1.05);
      post.y = p.y - 0.15;
      if (terraces.every((t) => terraceDistance(t, post.x, post.z) > 0.6)) posts.push(post);
    }
  });
  out.push(...kit.ropeFence(posts, rng, 0.8));
  // Lantern posts on the inner side of the way down; their light is the engine's.
  for (const at of pathLamps(leg)) {
    out.push(
      kit.place(kit.cylinder(0.06, 1.35, P.timberDark, rng, 7, 0.02), { x: at.x, y: at.y - 0.72, z: at.z }),
      kit.place(kit.box(0.34, 0.07, 0.34, P.ink, rng, 0.02), { x: at.x, y: at.y + 0.19, z: at.z }),
      kit.place(kit.box(0.26, 0.06, 0.26, P.ink, rng, 0.02), { x: at.x, y: at.y - 0.18, z: at.z }),
      kit.place(kit.rock(0.2, rng), { x: at.x, y: at.y - 1.38, z: at.z }),
    );
  }
  return out;
}

/* ------------------------------------------------------------ forest */

interface Sight { from: Vector3; to: Vector3[] }

type V3 = [number, number, number];
/**
 * Where cameras stand, per terrace (local frame). Deliberately its own list, not
 * the views: tuning a view must not move trees and so invalidate the bake.
 */
const bayStances = [-7.6, 0, 7.6].flatMap((x): V3[] => [[x + 0.3, 3.7, 11.6], [x - 0.7, 4.6, 17.5]]);
const simple: V3[] = [[0, 7.5, 20], [0, 9, 30]];
const STANCES: [StopId, V3[]][] = [
  ['dome', [[0, 6.9, 19.8], [2.2, 6.6, 24.5]]],
  ['cabin', simple],
  ['workshop', [[0, 8.4, 29], [-3, 9.5, 35], ...bayStances]],
  ['tools', simple],
  ['camp', simple],
  ['lookout', [[-3.9, 5.8, 15], [4.5, 5.8, 13], [0, 7, 22]]],
  ['pitch', [[0, 6, 18], [0, 8, 28], [-5, 6, 13]]],
];

function sightLines(): Sight[] {
  return STANCES.flatMap(([id, stances]) => {
    const t = terraces.find((x) => x.id === id)!;
    const to: Vector3[] = [];
    for (const x of [-0.5, -0.25, 0, 0.25, 0.5]) {
      for (const z of [-0.2, 0.5]) {
        for (const y of [0, 2.5]) to.push(toWorld(t, new Vector3(x * t.width, y, z * t.depth)));
      }
    }
    return stances.map((p) => ({ from: toWorld(t, new Vector3(...p)), to }));
  });
}

function blocks(sights: Sight[], x: number, z: number, base: number, height: number, radius: number): boolean {
  for (const { from, to } of sights) {
    if (Math.hypot(from.x - x, from.z - z) < radius + 3 && base + height > from.y - 3) return true;
    for (const e of to) {
      const dx = e.x - from.x;
      const dz = e.z - from.z;
      const u = ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz);
      if (u <= 0 || u >= 1) continue;
      if (Math.hypot(from.x + dx * u - x, from.z + dz * u - z) > radius) continue;
      if (from.y + (e.y - from.y) * u < base + height) return true;
    }
  }
  return false;
}

/** Trees, shrubs and rocks by sector, and the extra planting along each leg of the way down. */
export function* buildForest(): Generator<void, { sectors: BufferGeometry[][]; legs: BufferGeometry[][] }> {
  const rng = kit.seeded(31);
  const sights = sightLines();
  yield;
  const sectors: BufferGeometry[][] = Array.from({ length: SECTORS }, () => []);
  const sector = (x: number, z: number) => Math.floor(((Math.atan2(x, z) / (Math.PI * 2) + 1) % 1) * SECTORS) % SECTORS;
  const taken: Vector3[] = [];

  const free = (x: number, z: number, pad: number) =>
    terraces.every((t) => terraceDistance(t, x, z) > pad) && pathDistance(x, z)[0] > pad * 0.8;

  for (let i = 0; i < 7000 && taken.length < 760; i++) {
    if (i % 40 === 39) yield;
    const r = i % 7 === 0 ? 70 + rng() * 75 : 4 + Math.sqrt(rng()) * 70;
    const a = rng() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    // Clumps rather than an even sprinkle.
    if (noise(x * 0.1 + 11, z * 0.1 + 29) < 0.36) continue;
    const h = 2.2 + rng() * 2.8;
    const radius = h * 0.34;
    if (!free(x, z, radius + 0.7)) continue;
    if (taken.some((p) => Math.hypot(p.x - x, p.z - z) < (p.y + h) * 0.18)) continue;
    const y = heightAt(x, z) - 0.25;
    if (blocks(sights, x, z, y, h, radius)) continue;
    taken.push(new Vector3(x, h, z));
    const variant = y > 45 && rng() < 0.45 ? 3 : Math.floor(rng() * 3);
    const far = r > 68;
    sectors[sector(x, z)].push(...kit.placeAll(kit.pine(h, variant, rng, far ? 5 : 7), { x, y, z }));
  }

  // Low shrubs soften the ledges where a tree would block a view.
  for (let i = 0; i < 2600; i++) {
    if (i % 40 === 39) yield;
    const r = 9 + Math.sqrt(rng()) * 62;
    const a = rng() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    if (noise(x * 0.16 + 3, z * 0.16 + 8) < 0.55) continue;
    const size = 0.35 + rng() * 0.5;
    if (!free(x, z, size + 0.5)) continue;
    const y = heightAt(x, z);
    if (blocks(sights, x, z, y, size, size)) continue;
    const green = ['#2F6B58', '#3E7452', '#527F50'][Math.floor(rng() * 3)];
    sectors[sector(x, z)].push(...kit.placeAll(kit.bush(size, rng, green), { x, y: y - 0.1, z, ry: rng() * 6 }));
  }

  for (let i = 0; i < 900; i++) {
    if (i % 40 === 39) yield;
    const r = 6 + Math.sqrt(rng()) * 68;
    const a = rng() * Math.PI * 2;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const big = rng() < 0.1;
    const size = big ? 0.9 + rng() * 1.1 : 0.15 + rng() * 0.5;
    if (!free(x, z, size + 0.5)) continue;
    const y = heightAt(x, z);
    if (big && blocks(sights, x, z, y, size, size)) continue;
    sectors[sector(x, z)].push(kit.place(kit.rock(size, rng, rng() < 0.55 ? P.rock : P.rockLight), { x, y: y + size * 0.15, z, ry: rng() * 6 }));
  }

  // The slopes the camera looks at on its way between two stops get more to see.
  const legs: BufferGeometry[][] = terraces.slice(1).map(() => []);
  for (let leg = 0; leg < terraces.length - 1; leg++) {
    const a = terraces[leg].position;
    const b = terraces[leg + 1].position;
    const from = Math.atan2(a.x, a.z);
    let turn = Math.atan2(b.x, b.z) - from;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    const angle = from + turn / 2;
    const radius = (Math.hypot(a.x, a.z) + Math.hypot(b.x, b.z)) / 2;
    for (let i = 0; i < 190; i++) {
      if (i % 20 === 19) yield;
      const d = Math.sqrt(rng()) * 14;
      const around = rng() * Math.PI * 2;
      const x = Math.sin(angle) * radius + Math.cos(around) * d;
      const z = Math.cos(angle) * radius + Math.sin(around) * d;
      const kind = rng();
      const size = 0.35 + rng() * 0.45;
      if (!free(x, z, size + 0.35)) continue;
      const y = heightAt(x, z);
      if (blocks(sights, x, z, y, size * 3, size)) continue;
      // Toadstools and pines want level ground; on a cliff they look stuck on.
      const slope = Math.max(Math.abs(heightAt(x + 0.5, z) - y), Math.abs(heightAt(x, z + 0.5) - y));
      if (slope > (kind >= 0.75 && kind < 0.9 ? 0.3 : kind < 0.26 ? 0.9 : 2)) continue;
      const list = legs[leg];
      const green = ['#3E7452', '#527F50', '#6C9457'][Math.floor(rng() * 3)];
      if (kind < 0.26) list.push(...kit.placeAll(kit.pine(1.3 + rng() * 1.6, Math.floor(rng() * 3), rng, 6), { x, y: y - 0.2, z }));
      else if (kind < 0.55) list.push(...kit.placeAll(kit.bush(size, rng, green), { x, y: y - 0.08, z, ry: rng() * 6 }));
      else if (kind < 0.75) {
        // A shelf of rock with a little grass on it.
        for (let k = 0; k < 3; k++) list.push(kit.place(kit.rock(size * (1.1 - k * 0.2), rng, k ? P.rockLight : P.rock), { x: x + (rng() - 0.5) * size * 2, y: y + size * 0.2, z: z + (rng() - 0.5) * size * 2, ry: rng() * 6 }));
        list.push(...kit.placeAll(kit.tuft(rng), { x, y: y + size * 0.75, z }));
      } else if (kind < 0.9) {
        for (let k = 0; k < 4; k++) {
          const at = { x: x + (rng() - 0.5) * 0.9, z: z + (rng() - 0.5) * 0.9 };
          const h = 0.18 + rng() * 0.22;
          const foot = heightAt(at.x, at.z);
          list.push(
            kit.place(kit.cylinder(h * 0.22, h, P.cream, rng, 6, 0.02), { ...at, y: foot + h / 2 - 0.04 }),
            kit.place(kit.ball(h * 0.7, rng() < 0.7 ? P.barn : '#D9703C', rng, 1, 0.55), { ...at, y: foot + h }),
          );
        }
      } else list.push(...kit.placeAll(kit.tuft(rng), { x, y, z }), ...kit.placeAll(kit.tuft(rng), { x: x + 0.4, y: heightAt(x + 0.4, z), z }));
    }
  }
  return { sectors, legs };
}

/** One terrace's platform and the path down to the next, in world space. */
export function* buildLedge(i: number): Generator<void, BufferGeometry[]> {
  const out = toWorldGeometry(terraces[i], yield* platform(terraces[i], 100 + i));
  yield;
  if (i < terraces.length - 1) out.push(...steps(i));
  yield;
  return out;
}
