/** One of bake.ts's threads: ray-casts the runs of vertices it is handed. */
import { parentPort, workerData } from 'node:worker_threads';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const { positions, index, roots, rays, reach, strength, floor } = workerData;
const soup = new BufferGeometry();
soup.setAttribute('position', new BufferAttribute(positions, 3));
soup.setIndex(new BufferAttribute(index, 1));
const bvh = MeshBVH.deserialize({ version: 1, roots, index, indirectBuffer: null }, soup, { setIndex: false });

// Cosine-weighted directions on a golden spiral, the same every run.
const dirs = Array.from({ length: rays }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / rays);
  const a = i * 2.399963;
  return new Vector3(r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r));
});
const ray = new Ray();
const n = new Vector3();
const t = new Vector3();
const b = new Vector3();

parentPort.on('message', ({ id, points, normals }) => {
  const count = points.length / 3;
  const values = new Uint8Array(count);
  // Shared only within a run, so the result does not depend on who ran it.
  const seen = new Map();
  for (let i = 0; i < count; i++) {
    n.fromArray(normals, i * 3).normalize();
    const x = points[i * 3];
    const y = points[i * 3 + 1];
    const z = points[i * 3 + 2];
    const key = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)},${n.x.toFixed(1)},${n.y.toFixed(1)},${n.z.toFixed(1)}`;
    let value = seen.get(key);
    if (value === undefined) {
      t.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize();
      b.crossVectors(n, t);
      ray.origin.set(x, y, z).addScaledVector(n, 0.035);
      let hit = 0;
      for (const d of dirs) {
        ray.direction.set(0, 0, 0).addScaledVector(t, d.x).addScaledVector(b, d.y).addScaledVector(n, d.z);
        const h = bvh.raycastFirst(ray, DoubleSide, 0, reach);
        if (h) hit += 1 - (h.distance / reach) * 0.75;
      }
      value = Math.round(Math.max(floor, 1 - (hit / rays) * strength) * 255);
      seen.set(key, value);
    }
    values[i] = value;
  }
  parentPort.postMessage({ id, values }, [values.buffer]);
});
