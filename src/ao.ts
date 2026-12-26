/**
 * Baked per-vertex shading: file format shared by scripts/bake.ts and the
 * engine. Header: magic, geometry hash, vertex count; then one byte a vertex.
 */
import { BufferAttribute, type BufferGeometry } from 'three';

const MAGIC = 0x31304f41; // "AO01"

export function hashGeometry(list: BufferGeometry[]): { hash: number; count: number } {
  let h = 0x811c9dc5;
  let count = 0;
  for (const g of list) {
    const p = g.attributes.position.array;
    count += g.attributes.position.count;
    for (let i = 0; i < p.length; i++) h = Math.imul(h ^ Math.round(p[i] * 500), 0x01000193) >>> 0;
  }
  return { hash: h, count };
}

export function encodeAO(list: BufferGeometry[], values: Uint8Array): Uint8Array {
  const { hash } = hashGeometry(list);
  const out = new Uint8Array(12 + values.length);
  new Uint32Array(out.buffer, 0, 3).set([MAGIC, hash, values.length]);
  out.set(values, 12);
  return out;
}

/** Writes the baked values into each geometry's `ao`. Returns false if the bake is stale. */
export function applyAO(list: BufferGeometry[], file: ArrayBuffer): boolean {
  if (file.byteLength < 12) return false;
  const [magic, hash, length] = new Uint32Array(file, 0, 3);
  const now = hashGeometry(list);
  if (magic !== MAGIC || hash !== now.hash || length !== now.count || file.byteLength !== 12 + length) return false;
  const values = new Uint8Array(file, 12);
  let at = 0;
  for (const g of list) {
    const n = g.attributes.position.count;
    g.setAttribute('ao', new BufferAttribute(values.slice(at, at + n), 1, true));
    at += n;
  }
  return true;
}
