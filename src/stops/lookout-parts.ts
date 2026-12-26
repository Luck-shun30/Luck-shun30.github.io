/** Shapes shared by the last two stops: dressed slabs and flat text faces. */
import { BufferGeometry, ExtrudeGeometry, Mesh, Object3D, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import * as kit from '../kit.ts';

/** Outline with rounded lower corners and a softly arched top, centred on the origin. */
export function arch(w: number, h: number, rise: number, r = 0.14): Shape {
  const x = w / 2;
  const y = h / 2;
  const s = new Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y);
  s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - rise);
  s.bezierCurveTo(x, y - rise * 0.1, x * 0.55, y, 0, y);
  s.bezierCurveTo(-x * 0.55, y, -x, y - rise * 0.1, -x, y - rise);
  s.lineTo(-x, -y + r);
  s.quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

/** A bevelled slab cut from an outline, centred on z = 0. */
export function slab(shape: Shape, depth: number, hex: string, rng?: kit.Rng, bevel = 0.06): BufferGeometry {
  const g = new ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 7 });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return kit.paint(g, hex, rng, 0.06);
}

/** Flat surfaces for text, all of one colour, merged into one unlit mesh. */
export class Faces {
  private list: BufferGeometry[] = [];

  /** A rectangle (or `shape`) centred at x, y, z. Returns the anchor for its board. */
  add(parent: Object3D, x: number, y: number, z: number, w: number, h: number, shape?: Shape): Object3D {
    const g = shape ? new ShapeGeometry(shape, 7) : new PlaneGeometry(w, h);
    this.list.push(g.translate(x, y, z));
    const anchor = new Object3D();
    anchor.position.set(x, y, z + 0.03);
    parent.add(anchor);
    return anchor;
  }

  mesh(hex: string): Mesh {
    return new Mesh(kit.merge(this.list), kit.lit(hex));
  }
}

/** A timber frame round a face of w by h centred at x, y, z. */
export function frame(x: number, y: number, z: number, w: number, h: number, rng: kit.Rng, hex: string = kit.P.timber, t = 0.14): BufferGeometry[] {
  const at = (g: BufferGeometry, dx: number, dy: number, dz = 0) => kit.place(g, { x: x + dx, y: y + dy, z: z + dz });
  return [
    at(kit.box(w + t * 2, t, 0.22, hex, rng), 0, h / 2 + t / 2),
    at(kit.box(w + t * 2, t, 0.22, hex, rng), 0, -h / 2 - t / 2),
    at(kit.box(t, h, 0.22, hex, rng), w / 2 + t / 2, 0),
    at(kit.box(t, h, 0.22, hex, rng), -w / 2 - t / 2, 0),
    at(kit.box(w + 0.04, h + 0.04, 0.12, kit.P.timberDark, undefined, 0.02, 4), 0, 0, -0.08),
  ];
}
