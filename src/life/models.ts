/**
 * The animals as painted toys. Each is one skinned mesh: rigid parts on a small
 * skeleton, so a whole animal costs one draw call. +Z is forward, the origin is
 * on the ground under the middle of the body.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, MeshStandardMaterial, Vector3 } from 'three';
import * as kit from '../kit.ts';

export const BONE = {
  root: 0, body: 1, rear: 2, front: 3, neck: 4, head: 5, earL: 6, earR: 7, tail1: 8, tail2: 9, tail3: 10,
  /** Upper bone of each leg; the lower one follows it. Front left, front right, hind left, hind right. */
  leg: [11, 13, 15, 17],
} as const;
export const BONES = 19;

export type Species = 'fox' | 'doe' | 'buck' | 'rabbit' | 'raccoon';

export interface Shape {
  geometry: BufferGeometry;
  /** Bind position of every bone, relative to its parent. */
  offsets: Vector3[];
  parents: number[];
  /** Height of the body bone above the ground. */
  height: number;
  /** Leg joints relative to the body bone: [x, y, z]. */
  joints: [number, number, number][];
  upper: number;
  lower: number;
  /** Radius of the paw: the ankle rides this far above the ground. */
  paw: number;
  /** For screen tests and shadows, in model units. */
  size: { height: number; length: number; width: number };
  neckPitch: number;
}

type V = [number, number, number];

/** `blend` shares the skin between bones according to z: [bone, z] pairs, back to front. */
interface Part { g: BufferGeometry; bone: number; blend?: [number, number][]; glint?: number }

/** A cross-section of a loft: [z, centre height, half width, half height]. */
type Section = [number, number, number, number];

const spline = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/**
 * One smooth skin through a row of sections, listed back to front, so torsos and
 * tails do not read as beads. `colour` is asked once per band along the length,
 * which keeps rings and tips crisp.
 */
function loft(sections: Section[], colour: (x: number, y: number, z: number) => string): BufferGeometry {
  const rings: Section[] = [];
  const last = sections.length - 1;
  for (let i = 0; i < last; i++) {
    for (let j = 0; j < 5; j++) {
      const q = [0, 1, 2, 3].map((k) => spline(sections[Math.max(0, i - 1)][k], sections[i][k], sections[i + 1][k], sections[Math.min(last, i + 2)][k], j / 5));
      rings.push([q[0], q[1], Math.max(0.004, q[2]), Math.max(0.004, q[3])]);
    }
  }
  rings.push(sections[last]);
  const SIDES = 20;
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new Color();
  const n = new Vector3();
  for (let k = 0; k < rings.length - 1; k++) {
    const mid = (rings[k][0] + rings[k + 1][0]) / 2;
    const base = pos.length / 3;
    for (const r of [k, k + 1]) {
      const [z, y, rx, ry] = rings[r];
      const a = rings[Math.max(0, r - 1)];
      const b = rings[Math.min(rings.length - 1, r + 1)];
      const dz = b[0] - a[0] || 1e-6;
      for (let i = 0; i < SIDES; i++) {
        const t = (i / SIDES) * Math.PI * 2;
        const ct = Math.cos(t), st = Math.sin(t);
        const x = ct * rx, yy = y + st * ry;
        pos.push(x, yy, z);
        n.set(ct / rx, st / ry, -((ct * ct * (b[2] - a[2])) / rx + (st * st * (b[3] - a[3])) / ry + (st * (b[1] - a[1])) / ry) / dz).normalize();
        nor.push(n.x, n.y, n.z);
        c.set(colour(x, yy, mid));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let i = 0; i < SIDES; i++) {
      const j = (i + 1) % SIDES;
      idx.push(base + i, base + j, base + SIDES + j, base + i, base + SIDES + j, base + SIDES + i);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('ao', new BufferAttribute(new Float32Array(pos.length / 3).fill(1), 1));
  g.setIndex(idx);
  return g;
}

/** Smooth ellipsoid. */
function egg(rx: number, ry: number, rz: number, hex: string, at: V, detail = 2): BufferGeometry {
  const g = kit.ball(1, hex, undefined, detail);
  g.scale(rx, ry, rz);
  g.translate(...at);
  return g;
}

/** Tapered limb from a to b, rounded at both ends. */
function limb(a: V, b: V, ra: number, rb: number, hex: string): BufferGeometry[] {
  const from = new Vector3(...a);
  const to = new Vector3(...b);
  const dir = to.clone().sub(from);
  const length = dir.length();
  const g = kit.cylinder(ra, length, hex, undefined, 10, 0.004, rb);
  g.translate(0, length / 2, 0);
  const up = new Vector3(0, 1, 0);
  dir.normalize();
  const axis = up.clone().cross(dir);
  if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
  g.applyMatrix4(new Matrix4().makeRotationAxis(axis.normalize(), up.angleTo(dir)));
  g.translate(...a);
  return [g, egg(ra * 0.96, ra * 0.96, ra * 0.96, hex, a, 1), egg(rb * 0.96, rb * 0.96, rb * 0.96, hex, b, 1)];
}

/** Recolours the vertices a test picks out: bellies, bibs, masks, tail tips. */
function dip(g: BufferGeometry, hex: string, test: (x: number, y: number, z: number) => boolean): BufferGeometry {
  const p = g.attributes.position;
  const c = g.attributes.color;
  const color = new Color(hex);
  for (let i = 0; i < p.count; i++) if (test(p.getX(i), p.getY(i), p.getZ(i))) c.setXYZ(i, color.r, color.g, color.b);
  return g;
}

interface Spec {
  height: number;
  joints: [number, number, number][];
  upper: number;
  lower: number;
  paw: number;
  neck: V;
  head: V;
  ears: V;
  tail: V[];
  neckPitch: number;
  size: Shape['size'];
}

/** Skins the parts to their bones and merges them into one geometry. */
function assemble(spec: Spec, parts: Part[]): Shape {
  const { height, joints } = spec;
  const bind: Vector3[] = [];
  const parents: number[] = [];
  const set = (i: number, parent: number, x: number, y: number, z: number) => {
    bind[i] = new Vector3(x, y, z);
    parents[i] = parent;
  };
  set(BONE.root, -1, 0, 0, 0);
  set(BONE.body, BONE.root, 0, height, 0);
  set(BONE.rear, BONE.body, 0, height, 0);
  set(BONE.front, BONE.body, 0, height, 0);
  set(BONE.neck, BONE.front, ...spec.neck);
  set(BONE.head, BONE.neck, ...spec.head);
  set(BONE.earL, BONE.head, spec.ears[0], spec.ears[1], spec.ears[2]);
  set(BONE.earR, BONE.head, -spec.ears[0], spec.ears[1], spec.ears[2]);
  set(BONE.tail1, BONE.rear, ...spec.tail[0]);
  set(BONE.tail2, BONE.tail1, ...spec.tail[1]);
  set(BONE.tail3, BONE.tail2, ...spec.tail[2]);
  BONE.leg.forEach((bone, i) => {
    const [x, y, z] = joints[i];
    set(bone, BONE.root, x, height + y, z);
    set(bone + 1, bone, x, height + y - spec.upper, z);
  });

  const list = parts.map(({ g, bone, blend, glint }) => {
    const n = g.attributes.position.count;
    const index = new Uint16Array(n * 4);
    const weight = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      if (blend) {
        const z = g.attributes.position.getZ(i);
        let k = 0;
        while (k < blend.length - 2 && z > blend[k + 1][1]) k++;
        const t = Math.max(0, Math.min(1, (z - blend[k][1]) / (blend[k + 1][1] - blend[k][1])));
        index.set([blend[k][0], blend[k + 1][0], 0, 0], i * 4);
        weight.set([1 - t, t, 0, 0], i * 4);
      } else {
        index[i * 4] = bone;
        weight[i * 4] = 1;
      }
    }
    g.setAttribute('skinIndex', new BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new BufferAttribute(weight, 4));
    g.setAttribute('glint', new BufferAttribute(new Float32Array(n).fill(glint ?? 0), 1));
    return g;
  });
  const geometry = kit.merge(list);
  const offsets = bind.map((p, i) => (parents[i] < 0 ? p.clone() : p.clone().sub(bind[parents[i]])));
  return { geometry, offsets, parents, height, joints, upper: spec.upper, lower: spec.lower, paw: spec.paw, size: spec.size, neckPitch: spec.neckPitch };
}

/** Two bright eyes with a catchlight, on the head bone. */
function eyes(x: number, y: number, z: number, r: number, white?: string): Part[] {
  const out: Part[] = [];
  for (const s of [1, -1]) {
    if (white) out.push({ g: egg(r * 1.35, r * 1.4, r * 0.7, white, [s * x, y, z - r * 0.35]), bone: BONE.head });
    out.push({ g: egg(r * 0.85, r, r * 0.75, '#0E1318', [s * x, y, z]), bone: BONE.head, glint: 0.02 });
    out.push({ g: egg(r * 0.34, r * 0.34, r * 0.25, '#FFFFFF', [s * x + r * 0.25, y + r * 0.35, z + r * 0.68], 1), bone: BONE.head, glint: 1 });
  }
  return out;
}

/** Both segments of all four legs. `foot` lengthens the paw forward. */
function legs(spec: Spec, ra: number, rk: number, rf: number, thigh: string, shin: string, paw: string, haunch: number, foot: [number, number] = [1, 1]): Part[] {
  const out: Part[] = [];
  BONE.leg.forEach((bone, i) => {
    const [x, y, z] = spec.joints[i];
    const top = spec.height + y;
    const knee: V = [x, top - spec.upper, z];
    const toe: V = [x, top - spec.upper - spec.lower, z];
    const hind = i > 1;
    for (const g of limb([x, top, z], knee, ra * (hind ? haunch : 1), rk, thigh)) out.push({ g, bone });
    for (const g of limb(knee, toe, rk * 0.9, rf, shin)) out.push({ g, bone: bone + 1 });
    const long = foot[hind ? 1 : 0];
    out.push({ g: egg(spec.paw, spec.paw * 0.85, spec.paw * 1.3 * long, paw, [x, toe[1], z + spec.paw * 0.45 * long], 1), bone: bone + 1 });
  });
  return out;
}

const four = (x: number, y: number, front: number, hind: number): [number, number, number][] =>
  [[x, y, front], [-x, y, front], [x, y, hind], [-x, y, hind]];

function fox(): Shape {
  const orange = '#D9642B';
  const dark = '#2A2426';
  const cream = '#F6E9D2';
  const H = 0.58;
  const spec: Spec = {
    height: H, joints: four(0.13, -0.1, 0.25, -0.25), upper: 0.22, lower: 0.23, paw: 0.065,
    neck: [0, H + 0.06, 0.3], head: [0, H + 0.3, 0.46], ears: [0.13, H + 0.46, 0.43],
    tail: [[0, H + 0.05, -0.42], [0, H + 0.04, -0.66], [0, H + 0.03, -0.9]],
    neckPitch: 0, size: { height: 1.2, length: 1.9, width: 0.55 },
  };
  const p: Part[] = [];
  const spineBlend: [number, number][] = [[BONE.rear, -0.22], [BONE.front, 0.22]];
  p.push({ g: loft([
    [-0.5, H + 0.04, 0.01, 0.01], [-0.45, H + 0.03, 0.13, 0.14], [-0.3, H + 0.01, 0.21, 0.22], [-0.08, H, 0.19, 0.195],
    [0.08, H + 0.005, 0.205, 0.215], [0.22, H + 0.02, 0.235, 0.255], [0.36, H + 0.02, 0.18, 0.21], [0.43, H + 0.02, 0.01, 0.01],
  ], (x, y, z) => (y < H - 0.11 || (z > 0.28 && y < H + 0.03 && Math.abs(x) < 0.16) ? cream : orange)), bone: 0, blend: spineBlend });
  p.push({ g: egg(0.165, 0.19, 0.12, cream, [0, H - 0.04, 0.33]), bone: BONE.front });
  for (const g of limb([0, H + 0.02, 0.28], [0, H + 0.27, 0.44], 0.17, 0.14, orange)) p.push({ g: dip(g, cream, (_x, y, z) => z > 0.42 && y < H + 0.2), bone: BONE.neck });
  // Head: wide cheeks, a sharp muzzle and very big ears.
  p.push({ g: dip(egg(0.24, 0.21, 0.22, orange, [0, H + 0.34, 0.5]), cream, (_x, y, z) => y < H + 0.3 && z > 0.52), bone: BONE.head });
  for (const s of [1, -1]) {
    const cheek = egg(0.13, 0.058, 0.075, cream, [0, 0, 0]);
    cheek.rotateZ(s * 0.5);
    cheek.translate(s * 0.15, H + 0.265, 0.53);
    p.push({ g: cheek, bone: BONE.head });
  }
  for (const g of limb([0, H + 0.3, 0.64], [0, H + 0.265, 0.85], 0.115, 0.04, orange)) p.push({ g: dip(g, cream, (_x, y) => y < H + 0.29), bone: BONE.head });
  p.push({ g: egg(0.05, 0.043, 0.04, dark, [0, H + 0.285, 0.885]), bone: BONE.head, glint: 0.02 });
  p.push(...eyes(0.12, H + 0.385, 0.69, 0.043));
  for (const [s, bone] of [[1, BONE.earL], [-1, BONE.earR]] as const) {
    const ear = kit.cylinder(0.145, 0.31, orange, undefined, 12, 0.012, 0.016);
    ear.scale(1, 1, 0.6);
    ear.translate(0, 0.15, 0);
    dip(ear, dark, (_x, y) => y > 0.17);
    const inner = kit.cylinder(0.088, 0.2, cream, undefined, 10, 0.008, 0.01);
    inner.scale(1, 1, 0.4);
    inner.translate(0, 0.11, 0.055);
    for (const g of [ear, inner]) {
      g.rotateZ(-s * 0.28);
      g.translate(s * 0.13, H + 0.46, 0.43);
      p.push({ g, bone });
    }
  }
  // A tail as long as the body, fattest in the middle, with a white tip.
  p.push({ g: loft([
    [-1.27, H + 0.03, 0.005, 0.005], [-1.18, H + 0.03, 0.08, 0.08], [-1.0, H + 0.03, 0.17, 0.17], [-0.78, H + 0.04, 0.19, 0.19],
    [-0.56, H + 0.05, 0.125, 0.125], [-0.42, H + 0.05, 0.075, 0.075], [-0.34, H + 0.05, 0.05, 0.05],
  ], (_x, _y, z) => (z < -1.02 ? cream : orange)), bone: 0, blend: [[BONE.tail3, -1.0], [BONE.tail2, -0.76], [BONE.tail1, -0.52], [BONE.rear, -0.36]] });
  p.push(...legs(spec, 0.095, 0.058, 0.048, orange, dark, dark, 1.35));
  return assemble(spec, p);
}

function deer(antlers: boolean): Shape {
  const coat = antlers ? '#A96F40' : '#BD8450';
  const cream = '#F2E2C4';
  const dark = '#33261F';
  const H = 1.08;
  const spec: Spec = {
    height: H, joints: four(0.16, -0.14, 0.3, -0.32), upper: 0.44, lower: 0.47, paw: 0.066,
    neck: [0, H + 0.12, 0.36], head: [0, H + 0.64, 0.62], ears: [0.13, H + 0.76, 0.56],
    tail: [[0, H + 0.14, -0.6], [0, H + 0.18, -0.68], [0, H + 0.2, -0.72]],
    neckPitch: 0, size: { height: antlers ? 2.35 : 2.1, length: 1.7, width: 0.6 },
  };
  const p: Part[] = [];
  p.push({ g: loft([
    [-0.68, H + 0.06, 0.01, 0.01], [-0.62, H + 0.04, 0.17, 0.19], [-0.45, H + 0.02, 0.27, 0.29], [-0.18, H, 0.24, 0.26],
    [0.05, H, 0.245, 0.27], [0.27, H + 0.02, 0.28, 0.32], [0.48, H + 0.04, 0.22, 0.27], [0.545, H + 0.05, 0.13, 0.17], [0.565, H + 0.05, 0.006, 0.006],
  ], (_x, y, z) => (y < H - 0.16 || (z < -0.56 && y < H + 0.2) ? cream : coat)), bone: 0, blend: [[BONE.rear, -0.28], [BONE.front, 0.28]] });
  for (const g of limb([0, H + 0.06, 0.35], [0, H + 0.62, 0.6], 0.195, 0.1, coat)) p.push({ g: dip(g, cream, (_x, y, z) => z > 0.34 + (y - H) * 0.45 + 0.08), bone: BONE.neck });
  p.push({ g: egg(0.165, 0.165, 0.19, coat, [0, H + 0.68, 0.65]), bone: BONE.head });
  for (const g of limb([0, H + 0.66, 0.74], [0, H + 0.58, 0.95], 0.11, 0.065, coat)) p.push({ g: dip(g, cream, (_x, _y, z) => z > 0.87), bone: BONE.head });
  p.push({ g: egg(0.058, 0.048, 0.042, dark, [0, H + 0.6, 1.01]), bone: BONE.head, glint: 0.02 });
  p.push(...eyes(0.115, H + 0.72, 0.78, 0.04, cream));
  for (const [s, bone] of [[1, BONE.earL], [-1, BONE.earR]] as const) {
    const ear = egg(0.08, 0.2, 0.038, coat, [0, 0.17, 0]);
    const inner = egg(0.048, 0.14, 0.02, '#E9BFA0', [0, 0.17, 0.028]);
    for (const g of [ear, inner]) {
      g.rotateZ(-s * 0.95);
      g.translate(s * 0.12, H + 0.75, 0.56);
      p.push({ g, bone });
    }
    if (antlers) {
      const bone3 = (a: V, b: V, r: number) => {
        for (const g of limb(a, b, r, r * 0.72, '#E3CDA2')) p.push({ g, bone: BONE.head });
      };
      bone3([s * 0.07, H + 0.81, 0.62], [s * 0.19, H + 1.08, 0.56], 0.036);
      bone3([s * 0.19, H + 1.08, 0.56], [s * 0.25, H + 1.28, 0.66], 0.028);
      bone3([s * 0.19, H + 1.08, 0.56], [s * 0.33, H + 1.18, 0.5], 0.026);
      bone3([s * 0.12, H + 0.93, 0.59], [s * 0.14, H + 1.05, 0.72], 0.024);
    }
  }
  p.push({ g: dip(egg(0.085, 0.11, 0.13, cream, [0, H + 0.16, -0.65]), coat, (_x, y) => y > H + 0.22), bone: BONE.tail1 });
  // Fawn-like dapples on the flanks of the doe.
  if (!antlers) for (const [y, z] of [[0.17, -0.34], [0.12, -0.18], [0.2, -0.04], [0.1, -0.42], [0.18, -0.48]]) {
    for (const s of [1, -1]) p.push({ g: egg(0.012, 0.022, 0.028, cream, [s * (z < -0.3 ? 0.252 : 0.228), H + y * 0.62, z], 1), bone: BONE.rear });
  }
  p.push(...legs(spec, 0.105, 0.055, 0.042, coat, coat, dark, 1.55));
  return assemble(spec, p);
}

function rabbit(): Shape {
  const fur = '#BFA78C';
  const pale = '#F4EAD8';
  const H = 0.29;
  const spec: Spec = {
    height: H, joints: four(0.1, -0.09, 0.14, -0.12), upper: 0.12, lower: 0.13, paw: 0.048,
    neck: [0, H + 0.05, 0.14], head: [0, H + 0.19, 0.23], ears: [0.07, H + 0.34, 0.2],
    tail: [[0, H + 0.04, -0.3], [0, H + 0.04, -0.34], [0, H + 0.04, -0.36]],
    neckPitch: 0, size: { height: 0.95, length: 0.75, width: 0.45 },
  };
  const p: Part[] = [];
  p.push({ g: loft([
    [-0.33, H + 0.02, 0.01, 0.01], [-0.28, H + 0.03, 0.15, 0.16], [-0.12, H + 0.04, 0.215, 0.23], [0.04, H + 0.02, 0.195, 0.205],
    [0.17, H + 0.01, 0.175, 0.18], [0.27, H + 0.01, 0.1, 0.11], [0.31, H + 0.01, 0.01, 0.01],
  ], (_x, y, z) => (y < H - 0.09 || (z > 0.17 && y < H + 0.02) ? pale : fur)), bone: 0, blend: [[BONE.rear, -0.12], [BONE.front, 0.12]] });
  p.push({ g: egg(0.19, 0.175, 0.17, fur, [0, H + 0.23, 0.25]), bone: BONE.head });
  p.push({ g: egg(0.1, 0.075, 0.07, pale, [0, H + 0.17, 0.385]), bone: BONE.head });
  p.push({ g: egg(0.03, 0.022, 0.018, '#C9707C', [0, H + 0.21, 0.455], 1), bone: BONE.head });
  p.push(...eyes(0.105, H + 0.265, 0.375, 0.038));
  for (const [s, bone] of [[1, BONE.earL], [-1, BONE.earR]] as const) {
    const ear = egg(0.062, 0.21, 0.035, fur, [0, 0.19, 0]);
    const inner = egg(0.036, 0.16, 0.018, '#E8A9A4', [0, 0.19, 0.028]);
    for (const g of [ear, inner]) {
      g.rotateZ(-s * 0.17);
      g.rotateX(-0.12);
      g.translate(s * 0.07, H + 0.34, 0.2);
      p.push({ g, bone });
    }
  }
  p.push({ g: egg(0.1, 0.1, 0.095, '#FFFBF2', [0, H + 0.08, -0.33]), bone: BONE.tail1, glint: 0.12 });
  for (const s of [1, -1]) p.push({ g: egg(0.085, 0.13, 0.15, fur, [s * 0.14, H - 0.02, -0.12]), bone: BONE.rear });
  p.push(...legs(spec, 0.06, 0.045, 0.038, fur, fur, pale, 1.3, [1, 2.2]));
  return assemble(spec, p);
}

function raccoon(): Shape {
  const grey = '#8C9096';
  const dark = '#24262D';
  const pale = '#ECE8DF';
  const H = 0.4;
  const spec: Spec = {
    height: H, joints: four(0.16, -0.12, 0.2, -0.2), upper: 0.13, lower: 0.14, paw: 0.066,
    neck: [0, H + 0.04, 0.26], head: [0, H + 0.14, 0.4], ears: [0.17, H + 0.31, 0.37],
    tail: [[0, H + 0.02, -0.36], [0, H + 0.02, -0.55], [0, H + 0.02, -0.74]],
    neckPitch: 0, size: { height: 0.9, length: 1.5, width: 0.62 },
  };
  const p: Part[] = [];
  p.push({ g: loft([
    [-0.44, H + 0.04, 0.01, 0.01], [-0.38, H + 0.04, 0.2, 0.19], [-0.2, H + 0.04, 0.3, 0.29], [0.02, H + 0.01, 0.27, 0.26],
    [0.2, H, 0.26, 0.25], [0.35, H + 0.01, 0.18, 0.18], [0.41, H + 0.01, 0.01, 0.01],
  ], (_x, y) => (y < H - 0.11 ? '#B7B5AF' : grey)), bone: 0, blend: [[BONE.rear, -0.16], [BONE.front, 0.16]] });
  const head = egg(0.27, 0.21, 0.2, pale, [0, H + 0.17, 0.43], 3);
  // Grey crown with a dark stripe, then the bandit mask across the eyes.
  dip(head, grey, (_x, y) => y > H + 0.27);
  dip(head, dark, (x, y, z) => z > 0.45 && Math.abs(x) < 0.035 && y > H + 0.2);
  p.push({ g: head, bone: BONE.head });
  for (const s of [1, -1]) {
    const mask = egg(0.11, 0.07, 0.05, dark, [0, 0, 0]);
    mask.rotateZ(-s * 0.35);
    mask.rotateY(s * 0.5);
    mask.translate(s * 0.125, H + 0.175, 0.575);
    p.push({ g: mask, bone: BONE.head });
  }
  p.push({ g: egg(0.1, 0.082, 0.11, pale, [0, H + 0.11, 0.6]), bone: BONE.head });
  p.push({ g: egg(0.042, 0.034, 0.03, dark, [0, H + 0.14, 0.71]), bone: BONE.head, glint: 0.02 });
  p.push(...eyes(0.112, H + 0.19, 0.625, 0.036));
  for (const [s, bone] of [[1, BONE.earL], [-1, BONE.earR]] as const) {
    p.push({ g: egg(0.085, 0.095, 0.045, pale, [s * 0.18, H + 0.35, 0.38]), bone });
    p.push({ g: egg(0.052, 0.062, 0.028, dark, [s * 0.18, H + 0.345, 0.415]), bone });
  }
  p.push({ g: loft([
    [-1.02, H + 0.02, 0.005, 0.005], [-0.95, H + 0.02, 0.085, 0.085], [-0.8, H + 0.02, 0.13, 0.13], [-0.6, H + 0.03, 0.14, 0.14],
    [-0.44, H + 0.03, 0.11, 0.11], [-0.34, H + 0.03, 0.08, 0.08],
  ], (_x, _y, z) => (z < -0.9 || Math.floor((-z - 0.36) / 0.105) % 2 === 1 ? dark : grey)), bone: 0, blend: [[BONE.tail3, -0.8], [BONE.tail2, -0.62], [BONE.tail1, -0.45], [BONE.rear, -0.34]] });
  p.push(...legs(spec, 0.095, 0.065, 0.052, grey, dark, dark, 1.3));
  return assemble(spec, p);
}

const cache = new Map<Species, Shape>();
export function shape(species: Species): Shape {
  let s = cache.get(species);
  if (!s) {
    s = species === 'fox' ? fox() : species === 'rabbit' ? rabbit() : species === 'raccoon' ? raccoon() : deer(species === 'buck');
    cache.set(species, s);
  }
  return s;
}

/**
 * The toy paint, with a little self-light and a moonlit rim so a small animal
 * still reads against the night. `fade` dissolves it where a face takes over.
 */
export function animalMaterial(): { material: MeshStandardMaterial; fade: { value: number }; lift: { value: number } } {
  const fade = { value: 1 };
  const lift = { value: 1 };
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFade = fade;
    shader.uniforms.uLift = lift;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float glint;\nvarying float vGlint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlint = glint;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlint;\nuniform float uFade;\nuniform float uLift;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (uFade < 0.99 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uFade) discard;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5);
        totalEmissiveRadiance += diffuseColor.rgb * 0.2 * uLift + vec3(0.2, 0.34, 0.42) * rim * 0.55 * uLift + vec3(vGlint * 0.85);`);
  };
  material.customProgramCacheKey = () => 'animal';
  return { material, fade, lift };
}
