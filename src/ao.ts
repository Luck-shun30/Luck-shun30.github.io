/**
 * Baked per-vertex shading: file format shared by scripts/bake.ts and the
 * engine. Header: magic, mesh count; then hash, cache key and vertex count for
 * each mesh; then one byte a vertex. Meshes are found by their own hash, so
 * they can be loaded in any order.
 */
import { BufferAttribute, type BufferGeometry } from 'three';

const MAGIC = 0x32304f41; // "AO02"

export interface Baked { hash: number; key: number; values: Uint8Array }

export function hashGeometry(g: BufferGeometry, h = 0x811c9dc5): number {
  const p = g.attributes.position.array;
  for (let i = 0; i < p.length; i++) h = Math.imul(h ^ Math.round(p[i] * 500), 0x01000193) >>> 0;
  return h;
}

export function encodeAO(list: Baked[]): Uint8Array {
  const head = 8 + list.length * 12;
  const out = new Uint8Array(head + list.reduce((n, b) => n + b.values.length, 0));
  const words = new Uint32Array(out.buffer, 0, head / 4);
  words.set([MAGIC, list.length]);
  let at = head;
  list.forEach((b, i) => {
    words.set([b.hash, b.key, b.values.length], 2 + i * 3);
    out.set(b.values, at);
    at += b.values.length;
  });
  return out;
}

/** By geometry hash. Empty for a missing or foreign file. */
export function parseAO(file: ArrayBuffer): Map<number, Baked> {
  const out = new Map<number, Baked>();
  if (file.byteLength < 8) return out;
  const [magic, n] = new Uint32Array(file, 0, 2);
  if (magic !== MAGIC || file.byteLength < 8 + n * 12) return out;
  const words = new Uint32Array(file, 8, n * 3);
  let at = 8 + n * 12;
  for (let i = 0; i < n; i++) {
    const [hash, key, count] = words.subarray(i * 3, i * 3 + 3);
    if (at + count > file.byteLength) break;
    out.set(hash, { hash, key, values: new Uint8Array(file, at, count) });
    at += count;
  }
  return out;
}

/** Writes the baked values into the geometry's `ao`. Returns false if the bake is stale. */
export function applyAO(g: BufferGeometry, table: Map<number, Baked>): boolean {
  const baked = table.get(hashGeometry(g));
  if (!baked || baked.values.length !== g.attributes.position.count) return false;
  g.setAttribute('ao', new BufferAttribute(baked.values.slice(), 1, true));
  return true;
}
