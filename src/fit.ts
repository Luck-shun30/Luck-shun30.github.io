/**
 * Adjusts an authored camera stance to the window, so that the view's faces are
 * large enough to read and wholly on screen. It only ever changes the lens (zoom
 * and shift), never where the camera stands.
 */
import { Vector3 } from 'three';
import type { Pose } from './path.ts';

export interface FaceBox {
  /** World corners: top left, top right, bottom right, bottom left. */
  corners: Vector3[];
  /** Layout height of the element in CSS pixels. */
  height: number;
  /** Smallest acceptable on-screen size of one CSS pixel. */
  minScale: number;
}

const MARGIN_X = 8;
const MARGIN_Y = 10;
const MAX_ZOOM = 2.4;
const UP = new Vector3(0, 1, 0);

/** The corner the Menu button holds: from `left` to the right edge, down to `bottom`. */
export interface Corner { left: number; bottom: number }

/**
 * `scales[i]` is the on-screen size of one CSS pixel on face i at rest. A fit
 * that would put a face under `keep` is made again with that much room on top.
 */
export function fitPose(base: Pose, faces: FaceBox[], width: number, height: number, keep?: Corner, top = MARGIN_Y): { pose: Pose; scales: number[] } {
  if (!faces.length) return { pose: base, scales: [] };
  const aspect = width / height;
  const forward = base.target.clone().sub(base.position).normalize();
  const right = forward.clone().cross(UP).normalize();
  const up = right.clone().cross(forward);
  // Corners in tangent units: independent of the lens.
  const flat = faces.map((face) => face.corners.map((c) => {
    const d = c.clone().sub(base.position);
    const depth = d.dot(forward);
    return [d.dot(right) / depth, d.dot(up) / depth] as const;
  }));
  const tall = flat.map(([tl, tr, br, bl]) => Math.min(Math.hypot(tl[0] - bl[0], tl[1] - bl[1]), Math.hypot(tr[0] - br[0], tr[1] - br[1])));

  const half = Math.tan((base.fov * Math.PI) / 360);
  const scaleAt = (i: number, h: number) => (tall[i] * height) / (2 * h) / faces[i].height;
  const zoom = Math.min(MAX_ZOOM, Math.max(1, ...faces.map((f, i) => f.minScale / scaleAt(i, half))));

  const all = flat.flat();
  const x0 = Math.min(...all.map((p) => p[0]));
  const x1 = Math.max(...all.map((p) => p[0]));
  const y0 = Math.min(...all.map((p) => p[1]));
  const y1 = Math.max(...all.map((p) => p[1]));
  const lens = Math.max(
    half / zoom,
    (y1 - y0) / (2 * (1 - (top + MARGIN_Y) / height)),
    (x1 - x0) / (2 * aspect * (1 - (2 * MARGIN_X) / width)),
  );
  // Shift the lens by as little as keeps every face inside the margins.
  const shift = (lo: number, hi: number, reach: number, under: number, over = under) =>
    Math.min(Math.max(0, hi + over - reach), lo - under + reach);
  const unit = (2 * lens) / height;
  const sx = shift(x0, x1, lens * aspect, MARGIN_X * unit);
  const sy = shift(y0, y1, lens, MARGIN_Y * unit, top * unit);
  if (keep && top === MARGIN_Y && flat.some((corners) => {
    const xs = corners.map((c) => ((c[0] - sx) / (2 * lens * aspect) + 0.5) * width);
    const ys = corners.map((c) => (0.5 - (c[1] - sy) / (2 * lens)) * height);
    return Math.max(...xs) > keep.left && Math.min(...ys) < keep.bottom;
  })) return fitPose(base, faces, width, height, keep, keep.bottom + 4);
  return {
    pose: {
      position: base.position,
      target: base.target,
      fov: (Math.atan(lens) * 360) / Math.PI,
      ox: sx / (2 * lens * aspect),
      oy: -sy / (2 * lens),
      crest: base.crest,
    },
    scales: faces.map((_, i) => scaleAt(i, lens)),
  };
}
