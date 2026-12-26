/** `npm run bake`: ray-cast ambient occlusion for every static vertex into public/ao.bin. */
import { writeFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { encodeAO } from '../src/ao.ts';
import { buildWorld } from '../src/world.ts';

const RAYS = 28;
const REACH = 2.4;
const STRENGTH = 1.15;
const FLOOR = 0.22;

const started = Date.now();
const { statics } = buildWorld();

let vertices = 0;
let corners = 0;
for (const g of statics) {
  vertices += g.attributes.position.count;
  corners += g.index!.count;
}
const positions = new Float32Array(vertices * 3);
const index = new Uint32Array(corners);
let v = 0;
let c = 0;
for (const g of statics) {
  positions.set(g.attributes.position.array as Float32Array, v * 3);
  const src = g.index!.array;
  for (let i = 0; i < src.length; i++) index[c++] = src[i] + v;
  v += g.attributes.position.count;
}
const soup = new BufferGeometry();
soup.setAttribute('position', new BufferAttribute(positions, 3));
soup.setIndex(new BufferAttribute(index, 1));
const bvh = new MeshBVH(soup);

// Cosine-weighted directions on a golden spiral, the same every run.
const dirs = Array.from({ length: RAYS }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / RAYS);
  const a = i * 2.399963;
  return new Vector3(r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r));
});

const out = new Uint8Array(vertices);
const cache = new Map<string, number>();
const ray = new Ray();
const n = new Vector3();
const t = new Vector3();
const b = new Vector3();
let at = 0;
for (const g of statics) {
  const p = g.attributes.position;
  const normals = g.attributes.normal;
  for (let i = 0; i < p.count; i++, at++) {
    n.fromBufferAttribute(normals, i).normalize();
    const key = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)},${n.x.toFixed(1)},${n.y.toFixed(1)},${n.z.toFixed(1)}`;
    let value = cache.get(key);
    if (value === undefined) {
      t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
      b.crossVectors(n, t);
      ray.origin.fromBufferAttribute(p, i).addScaledVector(n, 0.035);
      let hit = 0;
      for (const d of dirs) {
        ray.direction.set(0, 0, 0).addScaledVector(t, d.x).addScaledVector(b, d.y).addScaledVector(n, d.z);
        const h = bvh.raycastFirst(ray, DoubleSide, 0, REACH);
        if (h) hit += 1 - (h.distance / REACH) * 0.75;
      }
      value = Math.round(Math.max(FLOOR, 1 - (hit / RAYS) * STRENGTH) * 255);
      cache.set(key, value);
    }
    out[at] = value;
  }
}

const file = encodeAO(statics, out);
writeFileSync(new URL('../public/ao.bin', import.meta.url), file);
console.log(`ao.bin: ${vertices} vertices, ${corners / 3} triangles, ${(file.length / 1024).toFixed(0)} KB, ${((Date.now() - started) / 1000).toFixed(1)}s`);
