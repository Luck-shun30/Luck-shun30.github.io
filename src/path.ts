/** Where the seven terraces sit on the hill, and where the camera stands for each. */
import { Vector3 } from 'three';
import type { StopId, Terrace } from './types.ts';

const spot = (id: StopId, degrees: number, radius: number, y: number, width: number, depth: number): Terrace => {
  const a = (degrees * Math.PI) / 180;
  return { id, position: new Vector3(Math.sin(a) * radius, y, Math.cos(a) * radius), yaw: a, width, depth };
};

/** +yaw is the way down: each terrace's +X points at the next stop. */
export const terraces: Terrace[] = [
  spot('dome', 0, 2, 60, 15, 9.5),
  spot('cabin', 68, 19, 50, 15, 9),
  spot('workshop', 140, 30, 39, 24, 9),
  spot('tools', 210, 34, 34, 15, 9),
  spot('camp', 270, 41, 25, 15, 9),
  spot('lookout', 333, 50, 14, 15, 9),
  spot('pitch', 400, 65, 0, 26, 14),
];

export const terrace = (id: StopId): Terrace => terraces.find((t) => t.id === id)!;

export function toWorld(t: Terrace, local: Vector3): Vector3 {
  return local.clone().applyAxisAngle(new Vector3(0, 1, 0), t.yaw).add(t.position);
}

/** A camera stance in a terrace's local frame: position, target, vertical fov. */
type V = [number, number, number];
interface Local { p: V; t: V; fov: number }
const k = (p: V, t: V, fov: number): Local => ({ p, t, fov });

export interface Key {
  stop: StopId;
  /** Workshop bay 0..2, or -1. */
  bay: number;
  dawn: number;
  /** Designed for 16:10. */
  land: Local;
  /** Designed for 390x844. */
  port: Local;
}

const key = (stop: StopId, dawn: number, land: Local, port: Local, bay = -1): Key => ({ stop, bay, dawn, land, port });

/** Bay centres along the workshop's local X. */
export const BAY_X = [-7.6, 0, 7.6];

const bayKey = (i: number): Key => key(
  'workshop', 0.3,
  k([BAY_X[i] + 0.3, 3.7, 11.6], [BAY_X[i] + 0.15, 1.72, 0], 35),
  k([BAY_X[i] - 0.7, 4.6, 17.5], [BAY_X[i] - 0.7, 0.5, 0], 46),
  i,
);

const simple = (stop: StopId, dawn: number): Key => key(
  stop, dawn,
  k([0, 7.5, 20], [-1.5, 2, 0], 35),
  k([0, 9, 30], [0, -0.5, 0], 48),
);

export const keys: Key[] = [
  key('dome', 0, k([0, 6.9, 19.8], [0, 3.95, 0], 35), k([2.2, 6.6, 24.5], [2.2, 1.0, 0], 49)),
  simple('cabin', 0.15),
  key('workshop', 0.3, k([0, 8.4, 29], [0, 3.0, 0], 35), k([-3, 9.5, 35], [-3, 1.4, 0], 48)),
  bayKey(0),
  bayKey(1),
  bayKey(2),
  simple('tools', 0.45),
  simple('camp', 0.6),
  simple('lookout', 0.8),
  key('pitch', 1, k([0, 8, 27], [-2, 2.6, 0], 36), k([0, 10, 40], [0, 0, 0], 50)),
];

export interface Pose {
  position: Vector3;
  target: Vector3;
  fov: number;
}

export function keyPose(i: number, aspect: number): Pose {
  const key = keys[i];
  const portrait = aspect < 1;
  const s = portrait ? key.port : key.land;
  const t = terrace(key.stop);
  let fov = s.fov;
  // Narrow landscape windows widen the lens so nothing is cropped at the sides.
  if (!portrait && aspect < 1.6) fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (1.6 / aspect)) * 180) / Math.PI;
  return { position: toWorld(t, new Vector3(...s.p)), target: toWorld(t, new Vector3(...s.t)), fov };
}

/* Interpolation goes round the hill's axis, so the camera can never cut through it. */

interface Cyl { r: number; a: number; y: number }
const cyl = (v: Vector3): Cyl => ({ r: Math.hypot(v.x, v.z), a: Math.atan2(v.x, v.z), y: v.y });

function mixCyl(a: Vector3, b: Vector3, t: number, out: Vector3): Vector3 {
  const p = cyl(a);
  const q = cyl(b);
  let d = q.a - p.a;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  const r = p.r + (q.r - p.r) * t;
  const ang = p.a + d * t;
  return out.set(Math.sin(ang) * r, p.y + (q.y - p.y) * t, Math.cos(ang) * r);
}

/** Camera for a continuous key index u in [0, keys.length - 1]. */
export function poseAt(u: number, aspect: number, out: Pose): Pose {
  const i = Math.max(0, Math.min(keys.length - 2, Math.floor(u)));
  const f = Math.max(0, Math.min(1, u - i));
  const a = keyPose(i, aspect);
  const b = keyPose(i + 1, aspect);
  mixCyl(a.position, b.position, f, out.position);
  mixCyl(a.target, b.target, f, out.target);
  out.fov = a.fov + (b.fov - a.fov) * f;
  return out;
}

export function dawnAt(u: number): number {
  const i = Math.max(0, Math.min(keys.length - 2, Math.floor(u)));
  const f = Math.max(0, Math.min(1, u - i));
  return keys[i].dawn + (keys[i + 1].dawn - keys[i].dawn) * f;
}

/* ---------------------------------------------------------------- scroll */

export interface Rest {
  /** Scroll range over which the camera holds still on this key. */
  from: number;
  to: number;
}

/**
 * One rest per key, measured from the real sections. A section holds the camera
 * while its top is above the viewport and its bottom below; the long workshop
 * section is split between its overview and three bays.
 */
export function measureRests(doc: Document, viewport: number, scrollY: number): Rest[] {
  const rests: Rest[] = [];
  for (let i = 0; i < keys.length; i++) {
    const id = keys[i].stop;
    const el = doc.getElementById(id)!;
    const top = el.getBoundingClientRect().top + scrollY;
    const span = Math.max(0, el.offsetHeight - viewport);
    const siblings = keys.filter((x) => x.stop === id).length;
    if (siblings === 1) {
      rests.push({ from: top, to: top + span });
    } else {
      const n = keys.slice(0, i).filter((x) => x.stop === id).length;
      // Equal holds with a short glide between them.
      const glide = Math.min(viewport * 0.5, span / (siblings * 2));
      const hold = (span - glide * (siblings - 1)) / siblings;
      const from = top + n * (hold + glide);
      rests.push({ from, to: from + hold });
    }
  }
  return rests;
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export function progressAt(y: number, rests: Rest[]): number {
  if (y <= rests[0].to) return 0;
  for (let i = 1; i < rests.length; i++) {
    const a = rests[i - 1].to;
    const b = rests[i].from;
    if (y < b) return i - 1 + smooth((y - a) / Math.max(1, b - a));
    if (y <= rests[i].to) return i;
  }
  return rests.length - 1;
}
