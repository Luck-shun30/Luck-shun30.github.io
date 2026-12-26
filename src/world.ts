/**
 * Assembles the static world, a piece at a time so that the page can draw
 * between pieces. Runs in the browser and in the Node bake.
 */
import { Box3, type BufferGeometry } from 'three';
import { buildForest, buildGround, buildLedge } from './hill.ts';
import * as kit from './kit.ts';
import type { Part } from './occlude.ts';
import { terrace, terraces } from './path.ts';
import { builders } from './stops/index.ts';
import type { Stop } from './types.ts';

/** One static mesh in world space. */
export interface Chunk {
  geometry: BufferGeometry;
  /** Its original pieces, for asking what hides a face. */
  parts: Part[];
  kind: 'ground' | 'trees' | 'dressing' | 'stop';
  /** Which leg of the path a dressing belongs to. */
  leg?: number;
  /** Index count of the leading pieces that can be walked on. */
  walk: number;
}

export interface Built { stop: Stop; chunk: Chunk }

function combine(list: BufferGeometry[], kind: Chunk['kind'], walkable = 0): Chunk {
  const parts: Part[] = [];
  let at = 0;
  let walk = 0;
  list.forEach((g, i) => {
    const end = at + g.index!.count;
    g.computeBoundingBox();
    parts.push({ box: g.boundingBox ?? new Box3(), start: at, end });
    at = end;
    if (i < walkable) walk = end;
  });
  return { geometry: list.length === 1 ? list[0] : kit.merge(list), parts, kind, walk };
}

export function* landChunks(): Generator<void, Chunk[]> {
  const ground = yield* buildGround();
  const out = ground.map((g) => combine([g], 'ground'));
  const { sectors, legs } = yield* buildForest();
  for (const list of sectors) {
    if (!list.length) continue;
    out.push(combine(list, 'trees'));
    yield;
  }
  for (const [leg, list] of legs.entries()) {
    out.push({ ...combine(list, 'dressing'), leg });
    yield;
  }
  return out;
}

/** A stop with its terrace, the path on from it and its own props, as one mesh. */
export function* stopChunk(order: number): Generator<void, Built> {
  const ledge = yield* buildLedge(order);
  const stop = yield* builders[order]();
  const t = terrace(stop.id);
  const own = kit.placeAll(stop.statics, { ry: t.yaw, x: t.position.x, y: t.position.y, z: t.position.z });
  stop.statics = [];
  yield;
  return { stop, chunk: combine([...ledge, ...own], 'stop', ledge.length) };
}

export function drain<T>(steps: Generator<void, T>): T {
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** Everything at once, in the order the bake files it. */
export function buildWorld(): { stops: Stop[]; chunks: Chunk[] } {
  const land = drain(landChunks());
  const built = terraces.map((_, i) => drain(stopChunk(i)));
  return { stops: built.map((b) => b.stop), chunks: [...land, ...built.map((b) => b.chunk)] };
}
