/**
 * `npm run bake`: ray-cast ambient occlusion for every static vertex into
 * public/ao.bin, on all but two cores. A mesh whose own shape and surroundings
 * are unchanged keeps its old values. `--threads=1` and `--all` for checking.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { Box3, BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { type Baked, encodeAO, hashGeometry, parseAO } from '../src/ao.ts';
import { buildWorld } from '../src/world.ts';

const RAYS = 28;
const REACH = 2.4;
const STRENGTH = 1.15;
const FLOOR = 0.22;
/** Vertices handed to a thread at a time. */
const RUN = 6000;

const started = Date.now();
const flag = (name: string) => process.argv.find((a) => a.startsWith(`--${name}`))?.split('=')[1] ?? (process.argv.includes(`--${name}`) ? '' : undefined);
const threads = Number(flag('threads') ?? Math.max(1, availableParallelism() - 2));
const file = new URL('../public/ao.bin', import.meta.url);
const statics = buildWorld().chunks.map((c) => c.geometry);

let vertices = 0;
let corners = 0;
for (const g of statics) {
  vertices += g.attributes.position.count;
  corners += g.index!.count;
}
const positions = new Float32Array(new SharedArrayBuffer(vertices * 12));
const index = new Uint32Array(new SharedArrayBuffer(corners * 4));
let v = 0;
let c = 0;
for (const g of statics) {
  positions.set(g.attributes.position.array as Float32Array, v * 3);
  const src = g.index!.array;
  for (let i = 0; i < src.length; i++) index[c++] = src[i] + v;
  v += g.attributes.position.count;
}

// What each mesh's shading depends on: itself, and whatever lies within a ray of it.
const bounds = statics.map((g) => {
  g.computeBoundingBox();
  return g.boundingBox!.clone();
});
const near = bounds.map((box) => box.clone().expandByScalar(REACH + 0.1));
const hashes = statics.map((g) => hashGeometry(g));
const keys = statics.map((g, i) => {
  let h = hashes[i];
  const normals = g.attributes.normal.array;
  for (let k = 0; k < normals.length; k++) h = Math.imul(h ^ Math.round(normals[k] * 50), 0x01000193) >>> 0;
  const tri = new Box3();
  const point = new Vector3();
  statics.forEach((other, j) => {
    if (j === i || !near[i].intersectsBox(bounds[j])) return;
    const p = other.attributes.position;
    const idx = other.index!.array;
    for (let k = 0; k < idx.length; k += 3) {
      tri.makeEmpty();
      for (let e = 0; e < 3; e++) tri.expandByPoint(point.fromBufferAttribute(p, idx[k + e]));
      if (!near[i].intersectsBox(tri)) continue;
      for (const q of [tri.min, tri.max]) for (const n of [q.x, q.y, q.z]) h = Math.imul(h ^ Math.round(n * 500), 0x01000193) >>> 0;
    }
  });
  return h;
});

const old = flag('all') === undefined && existsSync(file) ? parseAO(new Uint8Array(readFileSync(file)).buffer) : new Map<number, Baked>();
const out: Baked[] = statics.map((g, i) => {
  const before = old.get(hashes[i]);
  const keep = before && before.key === keys[i] && before.values.length === g.attributes.position.count;
  return { hash: hashes[i], key: keys[i], values: keep ? before.values.slice() : new Uint8Array(g.attributes.position.count) };
});

const runs: { mesh: number; from: number; to: number }[] = [];
statics.forEach((g, mesh) => {
  if (old.get(hashes[mesh])?.key === keys[mesh]) return;
  const count = g.attributes.position.count;
  for (let from = 0; from < count; from += RUN) runs.push({ mesh, from, to: Math.min(count, from + RUN) });
});

if (runs.length) {
  const soup = new BufferGeometry();
  soup.setAttribute('position', new BufferAttribute(positions, 3));
  soup.setIndex(new BufferAttribute(index, 1));
  // Sorts the shared index in place.
  const { roots } = MeshBVH.serialize(new MeshBVH(soup, { useSharedArrayBuffer: true }), { cloneBuffers: false });
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(threads, runs.length) }, () => new Promise<void>((done, fail) => {
    const worker = new Worker(new URL('./bake-worker.mjs', import.meta.url), {
      workerData: { positions, index, roots, rays: RAYS, reach: REACH, strength: STRENGTH, floor: FLOOR },
    });
    const feed = () => {
      if (next >= runs.length) {
        void worker.terminate();
        done();
        return;
      }
      const id = next++;
      const { mesh, from, to } = runs[id];
      const g = statics[mesh];
      worker.postMessage({
        id,
        points: (g.attributes.position.array as Float32Array).slice(from * 3, to * 3),
        normals: (g.attributes.normal.array as Float32Array).slice(from * 3, to * 3),
      });
    };
    worker.on('message', ({ id, values }: { id: number; values: Uint8Array }) => {
      out[runs[id].mesh].values.set(values, runs[id].from);
      feed();
    });
    worker.on('error', fail);
    feed();
  })));
}

const bytes = encodeAO(out);
writeFileSync(file, bytes);
const redone = new Set(runs.map((r) => r.mesh)).size;
console.log(`ao.bin: ${vertices} vertices, ${corners / 3} triangles, ${(bytes.length / 1024).toFixed(0)} KB, `
  + `${redone} of ${statics.length} meshes baked on ${threads} threads, ${((Date.now() - started) / 1000).toFixed(1)}s`);
