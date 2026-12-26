/** Assembles the static world. Runs in the browser and in the Node bake. */
import type { BufferGeometry } from 'three';
import { buildHill } from './hill.ts';
import * as kit from './kit.ts';
import { terrace } from './path.ts';
import { buildStops } from './stops/index.ts';
import type { Stop } from './types.ts';

export interface World {
  stops: Stop[];
  /** World-space geometry, one mesh each, in an order the bake relies on. */
  statics: BufferGeometry[];
}

export function buildWorld(): World {
  const hill = buildHill();
  const stops = buildStops();
  const merged = stops.filter((s) => s.statics.length).map((s) => {
    const t = terrace(s.id);
    return kit.place(kit.merge(s.statics), { ry: t.yaw, x: t.position.x, y: t.position.y, z: t.position.z });
  });
  return { stops, statics: [...hill, ...merged] };
}
