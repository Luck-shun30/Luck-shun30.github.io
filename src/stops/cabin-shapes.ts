/** Shapes the cabin and workshop share: rounded slabs, flat faces and simple wordless marks. */
import {
  BufferGeometry, ExtrudeGeometry, Mesh, Shape, ShapeGeometry, Vector3,
} from 'three';
import * as kit from '../kit.ts';

function rounded(w: number, h: number, r: number): Shape {
  const x = w / 2;
  const y = h / 2;
  const s = new Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r);
  s.quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

/** Slab with rounded corners and bevelled edges, centred, `d` thick along Z. */
export function slab(w: number, h: number, d: number, r: number, hex: string, rng?: kit.Rng): BufferGeometry {
  const b = Math.min(0.045, d * 0.3);
  const g = new ExtrudeGeometry(rounded(w - b * 2, h - b * 2, r), {
    depth: d - b * 2, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 6,
  });
  g.translate(0, 0, -(d - b * 2) / 2);
  return kit.paint(g, hex, rng);
}

/** An unlit rounded face in the exact colour given, for text to sit on. */
export function flat(w: number, h: number, r: number, hex: string): Mesh {
  return new Mesh(new ShapeGeometry(rounded(w, h, r), 6), kit.lit(hex));
}

/** A painted stroke along points on a flat surface facing +Z. */
export function stroke(points: [number, number][], radius: number, hex: string, z = 0): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    out.push(kit.tube([new Vector3(ax, ay, z), new Vector3((ax + bx) / 2, (ay + by) / 2, z), new Vector3(bx, by, z)], radius, hex, undefined, 2));
    out.push(kit.place(kit.ball(radius, hex, undefined, 0), { x: ax, y: ay, z }));
  }
  const [x, y] = points[points.length - 1];
  out.push(kit.place(kit.ball(radius, hex, undefined, 0), { x, y, z }));
  return out;
}

/** A merged mark drawn in flat colour, so it reads at night. */
export function mark(parts: BufferGeometry[]): Mesh {
  const m = kit.mesh(parts, false);
  m.receiveShadow = false;
  return m;
}
