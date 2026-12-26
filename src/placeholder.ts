/**
 * Temporary timber signs for faces whose real object is not built yet, so the
 * page reads now. Each hangs in front of the camera of the view that lists it
 * and is only drawn while its text shows. A finished stop deletes its call.
 */
import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import * as kit from './kit.ts';
import { stopViews } from './path.ts';
import type { Board, Placement, StopId, View } from './types.ts';

/** Virtual screens the signs are laid out on, in CSS pixels. */
const SCREEN = { land: { w: 1440, h: 900, row: 1240 }, port: { w: 390, h: 844, row: 366 } };
const GAP = 18;

function sizeOf(id: string, portrait: boolean): [number, number] {
  if (id.endsWith('-title')) return [260, 80];
  if (id.endsWith('-button')) return [240, 80];
  if (id.startsWith('ap-')) return [portrait ? 165 : 220, 116];
  if (id === 'pitch-sign') return [portrait ? 343 : 380, 390];
  return [portrait ? 343 : 360, portrait ? 320 : 290];
}

function layout(view: View, faces: string[], portrait: boolean, seed: number): Map<string, Placement> {
  const screen = SCREEN[portrait ? 'port' : 'land'];
  const rows: { ids: string[]; w: number; h: number }[] = [];
  for (const id of faces) {
    const [w, h] = sizeOf(id, portrait);
    const row = rows.at(-1);
    if (row && row.w + GAP + w <= screen.row) {
      row.ids.push(id);
      row.w += GAP + w;
      row.h = Math.max(row.h, h);
    } else rows.push({ ids: [id], w, h });
  }
  const position = new Vector3(...view.position);
  const forward = new Vector3(...view.target).sub(position);
  const depth = forward.length() * 0.6;
  forward.normalize();
  const right = forward.clone().cross(new Vector3(0, 1, 0)).normalize();
  const up = right.clone().cross(forward);
  const facing = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(right, up, forward.clone().negate()));
  /** World units per virtual pixel at that depth. */
  const k = (2 * depth * Math.tan((view.fov * Math.PI) / 360)) / screen.h;

  const out = new Map<string, Placement>();
  let y = -(rows.reduce((sum, r) => sum + r.h + GAP, -GAP)) / 2;
  for (const row of rows) {
    let x = -row.w / 2;
    for (const id of row.ids) {
      const [w, h] = sizeOf(id, portrait);
      const width = w * k;
      const height = h * k;
      const sign = kit.signBoard(width, height, 0, kit.seeded(seed++));
      sign.object.position.copy(position)
        .addScaledVector(forward, depth)
        .addScaledVector(right, (x + w / 2) * k)
        .addScaledVector(up, -(y + row.h / 2) * k);
      sign.object.quaternion.copy(facing);
      sign.object.visible = false;
      out.set(id, { anchor: sign.anchor, object: sign.object, width, height, cssWidth: w });
      x += w + GAP;
    }
    y += row.h + GAP;
  }
  return out;
}

/** `built` lists the face ids the stop already has real surfaces for. */
export function placeholderFaces(stopId: StopId, built: string[] = []): { objects: Object3D[]; boards: Board[] } {
  const place = (portrait: boolean) => {
    const all = new Map<string, Placement>();
    stopViews[stopId][portrait ? 'port' : 'land'].forEach((view, i) => {
      const faces = view.faces.filter((f) => !built.includes(f));
      for (const [id, p] of layout(view, faces, portrait, 700 + i * 20)) all.set(id, p);
    });
    return all;
  };
  const land = place(false);
  const port = place(true);
  const boards = [...land].map(([id, p]): Board => ({ element: `#${id}`, ...p, portrait: port.get(id), temporary: true }));
  const objects = [...land.values(), ...port.values()].map((p) => p.object!);
  return { objects, boards };
}
