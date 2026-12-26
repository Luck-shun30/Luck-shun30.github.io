/**
 * Canvas tent parts: thick sagging sheets, seam ropes, guys and pegs. Two
 * shapes: the big wall tent that carries lettering and the small ridge tent.
 */
import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import * as kit from '../kit.ts';

const P = kit.P;
export const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const ROPE = '#D8C49A';

export interface Paint { main: string; trim: string }

/** A curved sheet of canvas with a little thickness. `at(u, v)` gives the outer surface. */
export function sheet(at: (u: number, v: number) => Vector3, nu: number, nv: number, hex: string, rng?: kit.Rng, thick = 0.05): BufferGeometry {
  const front: Vector3[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) front.push(at(i / nu, j / nv));
  const row = nu + 1;
  const normals = front.map((_, k) => {
    const i = k % row;
    const j = Math.floor(k / row);
    const du = front[j * row + Math.min(nu, i + 1)].clone().sub(front[j * row + Math.max(0, i - 1)]);
    const dv = front[Math.min(nv, j + 1) * row + i].clone().sub(front[Math.max(0, j - 1) * row + i]);
    return du.cross(dv).normalize();
  });
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    front.forEach((p, k) => {
      const n = normals[k];
      pos.push(p.x + n.x * thick * 0.5 * side, p.y + n.y * thick * 0.5 * side, p.z + n.z * thick * 0.5 * side);
      nor.push(n.x * side, n.y * side, n.z * side);
    });
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = base + j * row + i;
        if (side > 0) idx.push(q, q + 1, q + row + 1, q, q + row + 1, q + row);
        else idx.push(q, q + row + 1, q + 1, q, q + row, q + row + 1);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  return kit.paint(g, hex, rng, 0.04);
}

/** Flat triangle (both sides), for dark interiors and glow. */
export function triangle(a: Vector3, b: Vector3, c: Vector3, hex: string): BufferGeometry {
  return sheet((u, v) => a.clone().lerp(b, u).lerp(c, v * 0.985), 4, 4, hex, undefined, 0.02);
}

function edge(points: Vector3[], rng: kit.Rng, hex: string, r = 0.045): BufferGeometry {
  return kit.tube(points, r, hex, rng, points.length * 3);
}

/** Guy rope from the canvas to a peg driven into the ground. */
export function guy(from: Vector3, to: Vector3, rng: kit.Rng): BufferGeometry[] {
  const lean = Math.sign(to.x - from.x) || 1;
  return [
    kit.tube([from, from.clone().lerp(to, 0.5).add(V(0, -0.04, 0)), to.clone().add(V(0, 0.12, 0))], 0.018, ROPE, rng, 4),
    kit.place(kit.cylinder(0.055, 0.32, P.timber, rng, 6, 0.02), { x: to.x, y: to.y + 0.1, z: to.z, rz: -lean * 0.4 }),
    kit.place(kit.ball(0.075, P.timberDark, rng, 0, 0.7), { x: to.x + lean * 0.06, y: to.y + 0.26, z: to.z }),
  ];
}

/* ------------------------------------------------------------ wall tent */

export const BIG = { w: 3.9, eave: 2.85, peak: 4.2, depth: 2.3 };

/**
 * Wall tent, front towards +Z at z = 0, on the origin. The front flap is not
 * here: it moves, so the stop hangs it from the eave.
 */
export function wallTent(paint: Paint, rng: kit.Rng): BufferGeometry[] {
  const { w, eave, peak, depth } = BIG;
  const h = w / 2;
  const out: BufferGeometry[] = [];
  const sag = (v: number) => Math.sin(Math.PI * v) * 0.2;
  // Roof: two slopes, the ridge and the sides dipping between the poles.
  for (const s of [-1, 1]) {
    out.push(sheet((u, v) => {
      const uu = s < 0 ? u : 1 - u;
      return V(
        s * (h + 0.16) * (1 - uu),
        eave - 0.04 + (peak - eave + 0.04) * uu - sag(v) * (0.35 + 0.65 * uu) - Math.sin(Math.PI * uu) * 0.07,
        0.12 - (depth + 0.24) * v,
      );
    }, 6, 8, paint.main, rng, 0.08));
    out.push(edge([V(s * (h + 0.16), eave - 0.06, 0.14), V(s * h * 0.5, (eave + peak) / 2 - 0.1, 0.14), V(0, peak, 0.14)], rng, paint.trim, 0.075));
    out.push(edge([0, 0.25, 0.5, 0.75, 1].map((v) => V(s * (h + 0.16), eave - 0.06 - sag(v) * 0.35, 0.12 - (depth + 0.24) * v)), rng, paint.trim, 0.06));
    // Scalloped valance down each eave.
    for (let i = 0; i < 6; i++) {
      const v = (i + 0.5) / 6;
      out.push(kit.place(kit.ball(0.16, paint.trim, rng, 1, 0.75), { x: s * (h + 0.13), y: eave - 0.14 - sag(v) * 0.35, z: -depth * v }));
    }
    // Side wall.
    out.push(sheet((u, v) => V(s * (h + Math.sin(Math.PI * u) * 0.05), eave * v, -depth * (s > 0 ? u : 1 - u)), 5, 4, paint.main, rng));
    // Front corner posts.
    out.push(kit.place(kit.cylinder(0.09, eave, P.timber, rng, 9, 0.035), { x: s * (h - 0.02), y: eave / 2, z: 0.02 }));
    out.push(kit.place(kit.ball(0.12, P.timberDark, rng, 1), { x: s * h, y: eave + 0.04, z: 0.06 }));
    out.push(...guy(V(s * (h + 0.14), eave - 0.1, 0.05), V(s * (h + 0.5), 0, 0.9), rng));
    out.push(...guy(V(s * (h + 0.14), eave - 0.1, -depth), V(s * (h + 0.55), 0, -depth - 0.3), rng));
  }
  out.push(edge([0, 0.25, 0.5, 0.75, 1].map((v) => V(0, peak - sag(v) + 0.02, 0.14 - (depth + 0.28) * v)), rng, paint.trim, 0.08));
  // Gables, front and back, in the second tone.
  for (const z of [0.03, -depth]) {
    out.push(sheet((u, v) => V((u - 0.5) * w * (1 - v * 0.98), eave + (peak - eave - 0.06) * v, z + Math.sin(Math.PI * u) * 0.02), 6, 4, paint.trim, rng));
  }
  // Back wall, inside.
  out.push(sheet((u, v) => V((u - 0.5) * w, eave * v, -depth + 0.02), 5, 4, '#2A2C33', rng, 0.02));
  // Ridge pole ends and their pennants.
  out.push(kit.place(kit.cylinder(0.065, 0.75, P.timber, rng, 8, 0.02), { y: peak + 0.28, z: 0.1 }));
  out.push(kit.place(kit.ball(0.1, P.brass, rng, 1), { y: peak + 0.68, z: 0.1 }));
  out.push(triangle(V(0.05, peak + 0.62, 0.1), V(0.62, peak + 0.5, 0.1), V(0.05, peak + 0.36, 0.1), paint.main));
  // Ground sheet.
  out.push(kit.place(kit.box(w + 0.1, 0.1, depth + 0.5, P.timberDark, rng, 0.04), { y: 0.05, z: -depth / 2 + 0.2 }));
  // A rolled blanket and a pack just inside the door.
  out.push(kit.place(kit.cylinder(0.22, 0.8, '#C26B45', rng, 10, 0.08), { x: -0.9, y: 0.32, z: -0.5, rz: Math.PI / 2 }));
  out.push(kit.place(kit.box(0.6, 0.66, 0.4, P.moss, rng, 0.16), { x: 1.0, y: 0.43, z: -0.55, ry: -0.3 }));
  return out;
}

/* ----------------------------------------------------------- ridge tent */

export const SMALL = { w: 2.3, peak: 1.9, depth: 2.0 };

/** Little A-frame, door towards +Z at z = 0, on the origin. */
export function ridgeTent(paint: Paint, rng: kit.Rng): BufferGeometry[] {
  const { w, peak, depth } = SMALL;
  const h = w / 2;
  const out: BufferGeometry[] = [];
  const sag = (v: number) => Math.sin(Math.PI * v) * 0.2;
  for (const s of [-1, 1]) {
    out.push(sheet((u, v) => {
      const uu = s < 0 ? u : 1 - u;
      return V(
        s * (h * (1 - uu) + Math.sin(Math.PI * uu) * -0.06),
        0.04 + (peak - 0.04) * uu - sag(v) * uu,
        0.14 - (depth + 0.14) * v,
      );
    }, 6, 8, paint.main, rng, 0.08));
    out.push(edge([V(s * h, 0.07, 0.17), V(s * h * 0.48, peak * 0.49, 0.17), V(0, peak + 0.02, 0.17)], rng, paint.trim, 0.075));
    out.push(edge([V(s * h, 0.07, 0.14), V(s * h, 0.07, -depth)], rng, paint.trim, 0.06));
    // The two halves of the door, tied back.
    out.push(sheet((u, v) => {
      const base = V(s * (h - 0.08) * (1 - u * 0.45), 0.06, 0.1 + u * 0.12);
      const top = V(s * 0.03, peak - 0.1, 0.11);
      return s < 0 ? base.lerp(top, v) : base.lerp(top, v);
    }, 3, 5, paint.trim, rng, 0.05));
    out.push(kit.place(kit.ball(0.09, ROPE, rng, 1), { x: s * h * 0.5, y: 0.62, z: 0.24 }));
    out.push(...guy(V(0, peak - 0.02, 0.2), V(s * (h + 0.25), 0, 0.75), rng));
  }
  out.push(edge([0, 0.25, 0.5, 0.75, 1].map((v) => V(0, peak + 0.03 - sag(v), 0.17 - (depth + 0.2) * v)), rng, paint.trim, 0.08));
  out.push(triangle(V(-h + 0.05, 0.05, -depth + 0.06), V(h - 0.05, 0.05, -depth + 0.06), V(0, peak - 0.08, -depth + 0.06), paint.main));
  out.push(kit.place(kit.cylinder(0.05, 0.45, P.timber, rng, 8, 0.02), { y: peak + 0.16, z: 0.14 }));
  out.push(kit.place(kit.ball(0.08, P.brass, rng, 1), { y: peak + 0.4, z: 0.14 }));
  out.push(kit.place(kit.box(w - 0.3, 0.07, depth, P.timberDark, rng, 0.03), { y: 0.035, z: -depth / 2 }));
  return out;
}
