/** Where the seven terraces sit on the hill, and the path the camera takes past them. */
import { Vector3 } from 'three';
import type { StopId, Terrace, View } from './types.ts';
import { views as cabin } from './views/cabin.ts';
import { views as camp } from './views/camp.ts';
import { views as dome } from './views/dome.ts';
import { views as lookout } from './views/lookout.ts';
import { views as pitch } from './views/pitch.ts';
import { views as tools } from './views/tools.ts';
import { views as workshop } from './views/workshop.ts';

/** `turn` faces a terrace away from straight out from the hill, in degrees. */
const spot = (id: StopId, degrees: number, radius: number, y: number, width: number, depth: number, turn = 0): Terrace => {
  const a = (degrees * Math.PI) / 180;
  return { id, position: new Vector3(Math.sin(a) * radius, y, Math.cos(a) * radius), yaw: a + (turn * Math.PI) / 180, width, depth };
};

/** +yaw is the way down: each terrace's +X points at the next stop. */
export const terraces: Terrace[] = [
  spot('dome', 0, 2, 60, 15, 9.5),
  spot('cabin', 68, 19, 50, 15, 9),
  spot('workshop', 140, 30, 39, 24, 9),
  spot('tools', 210, 34, 34, 15, 9),
  spot('camp', 270, 41, 25, 15, 9),
  // The last two look outwards, at the sunrise: along the slope, then over the valley.
  spot('lookout', 333, 66, 14, 21, 10, -130),
  spot('pitch', 400, 86, 0, 26, 14, 180),
];

export const terrace = (id: StopId): Terrace => terraces.find((t) => t.id === id)!;

export function toWorld(t: Terrace, local: Vector3): Vector3 {
  return local.clone().applyAxisAngle(new Vector3(0, 1, 0), t.yaw).add(t.position);
}

export const stopViews = { dome, cabin, workshop, tools, camp, lookout, pitch };

export interface PathView extends View {
  stop: StopId;
  /** `stop:name`. */
  id: string;
  /** Index of the stop along the path. */
  order: number;
}

/** Every view in scroll order for one orientation. */
export function viewList(portrait: boolean): PathView[] {
  return terraces.flatMap((t, order) => stopViews[t.id][portrait ? 'port' : 'land']
    .map((view) => ({ ...view, stop: t.id, id: `${t.id}:${view.name}`, order })));
}

export interface Pose {
  position: Vector3;
  target: Vector3;
  fov: number;
  /** Lens shift as a fraction of the viewport (see camera.setViewOffset). */
  ox: number;
  oy: number;
  crest?: [number, number];
}

export const newPose = (): Pose => ({ position: new Vector3(), target: new Vector3(), fov: 35, ox: 0, oy: 0 });

/** The authored stance in world space, before it is fitted to the window. */
export function basePose(view: PathView, aspect: number): Pose {
  const t = terrace(view.stop);
  let fov = view.fov;
  // Narrow landscape windows widen the lens so nothing is cropped at the sides.
  if (aspect >= 1 && aspect < 1.6) fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * (1.6 / aspect)) * 180) / Math.PI;
  return { position: toWorld(t, new Vector3(...view.position)), target: toWorld(t, new Vector3(...view.target)), fov, ox: 0, oy: 0, crest: view.crest };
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

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const segment = (u: number, count: number) => {
  const i = Math.max(0, Math.min(count - 2, Math.floor(u)));
  return { i, j: Math.min(count - 1, i + 1), f: Math.max(0, Math.min(1, u - i)) };
};

/** Camera for a continuous view index u in [0, poses.length - 1]. */
export function poseAt(u: number, poses: Pose[], out: Pose): Pose {
  const { i, j, f } = segment(u, poses.length);
  const a = poses[i];
  const b = poses[j];
  mixCyl(a.position, b.position, f, out.position);
  mixCyl(a.target, b.target, f, out.target);
  if (b.crest) {
    const swell = Math.sin(Math.PI * f);
    out.position.y += b.crest[0] * swell;
    out.target.y += b.crest[1] * swell;
  }
  out.fov = lerp(a.fov, b.fov, f);
  out.ox = lerp(a.ox, b.ox, f);
  out.oy = lerp(a.oy, b.oy, f);
  return out;
}

export function dawnAt(u: number, views: PathView[]): number {
  const { i, j, f } = segment(u, views.length);
  return lerp(views[i].dawn, views[j].dawn, f);
}

/** Continuous stop index (0 to 6) at view index u. */
export function stopAt(u: number, views: PathView[]): number {
  const { i, j, f } = segment(u, views.length);
  return lerp(views[i].order, views[j].order, f);
}

/* ---------------------------------------------------------------- scroll */

/** A tall window, or one as short as a phone on its side, gets one face to a view. */
export const closeUps = (width: number, height: number) => width < height || height < 500;

/** Scroll distance per view, in svh. */
export const PER_VIEW = { land: 110, port: 95 };
/** Share of that distance during which the camera holds still. */
const HOLD = 0.35;

export interface Rest {
  /** Scroll range over which the camera holds still on this view. */
  from: number;
  to: number;
}

/** One rest per view: each stop's section is divided equally between its views. */
export function measureRests(doc: Document, views: PathView[], scrollY: number): Rest[] {
  const end = doc.documentElement.scrollHeight - window.innerHeight;
  return views.map((view) => {
    const el = doc.getElementById(view.stop)!;
    const own = views.filter((x) => x.stop === view.stop);
    const slot = el.offsetHeight / own.length;
    const from = Math.min(end, el.getBoundingClientRect().top + scrollY + own.indexOf(view) * slot);
    return { from, to: Math.min(end, from + slot * HOLD) };
  });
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
