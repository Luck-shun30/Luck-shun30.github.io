/** Everything round the fire: the log sign, seats, kettle, fox, bunting and small finds. */
import { BufferGeometry, Group, Mesh, Object3D, Vector3 } from 'three';
import * as kit from '../kit.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

export const FIRE = { x: -0.35, z: 2.55 };

export const LEDGE = 3.05;

/** A low plank deck on log ends, its top at `h`, centred on the origin. */
export function deck(w: number, d: number, h: number, rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [kit.place(kit.box(w - 0.15, 0.2, d - 0.1, P.timberDark, rng, 0.06), { y: h - 0.14 })];
  const n = Math.round(w / 0.45);
  for (let i = 0; i < n; i++) out.push(kit.place(kit.box(w / n - 0.025, 0.09, d, rng() < 0.5 ? '#B06C42' : '#9C5A37', rng, 0.03), { x: -w / 2 + (w / n) * (i + 0.5), y: h - 0.04 }));
  for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) out.push(kit.place(kit.cylinder(0.19, h - 0.1, P.timber, rng, 10, 0.06), { x, y: (h - 0.1) / 2, z: d / 2 - 0.3 }));
  return out;
}

/** The raised stone ledge the two back tents stand on. */
function ledge(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const x of [-2.45, 2.45]) {
    for (let i = 0; i < 11; i++) {
      out.push(kit.place(kit.rock(0.62 + rng() * 0.35, rng, rng() < 0.5 ? P.rock : P.rockLight), {
        x: x + (i % 4 - 1.5) * 0.66 + (rng() - 0.5) * 0.3, y: 0.3 + Math.floor(i / 4) * 0.98, z: -3.75 - rng() * 0.45, ry: rng() * 6,
      }));
    }
    out.push(kit.place(kit.box(2.75, 0.22, 1.75, P.timber, rng, 0.07), { x, y: LEDGE - 0.11, z: -3.7 }));
    for (let i = 0; i < 6; i++) out.push(kit.place(kit.box(0.42, 0.06, 1.72, rng() < 0.5 ? '#B06C42' : '#9C5A37', rng, 0.02), { x: x - 1.1 + i * 0.44, y: LEDGE + 0.01, z: -3.7 }));
    for (const s of [-1.2, 1.2]) out.push(kit.place(kit.cylinder(0.1, LEDGE - 0.15, P.timberDark, rng, 8, 0.03), { x: x + s, y: (LEDGE - 0.15) / 2, z: -3.0 }));
  }
  return out;
}

function fireRing(rng: kit.Rng): BufferGeometry[] {
  const { x, z } = FIRE;
  const out: BufferGeometry[] = [kit.place(kit.cylinder(0.82, 0.07, '#3A3330', rng, 18, 0.02), { x, y: 0.035, z })];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    out.push(kit.place(kit.rock(0.2 + rng() * 0.05, rng, rng() < 0.5 ? P.rock : P.rockLight), { x: x + Math.cos(a) * 0.82, y: 0.12, z: z + Math.sin(a) * 0.72, ry: rng() * 6 }));
  }
  for (let i = 0; i < 5; i++) {
    out.push(...kit.placeAll(kit.log(0.9, 0.1, rng), { rz: 0.45, x: 0.3, y: 0.24 }).map((g) => kit.place(g, { ry: (i / 5) * Math.PI * 2 + 0.4, x, z })));
  }
  return out;
}

/** Tripod with a kettle hung over the near side of the fire. */
function kettle(rng: kit.Rng): BufferGeometry[] {
  const x = FIRE.x - 1.45;
  const z = FIRE.z + 0.15;
  const out: BufferGeometry[] = [];
  const top = V(x, 1.75, z);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    out.push(kit.tube([V(x + Math.cos(a) * 0.62, 0, z + Math.sin(a) * 0.55), top, V(x - Math.cos(a) * 0.12, 1.98, z - Math.sin(a) * 0.1)], 0.045, P.timberDark, rng, 8));
  }
  out.push(
    kit.tube([top, V(x, 1.05, z)], 0.015, P.ink, rng, 3),
    kit.place(kit.torus(0.2, 0.022, P.ink, rng, Math.PI), { x, y: 0.84, z }),
    kit.lathe([[0.001, 0], [0.22, 0.02], [0.3, 0.14], [0.27, 0.3], [0.14, 0.4], [0.001, 0.41]], 14, '#3E5C6B', rng).translate(x, 0.5, z),
    kit.place(kit.ball(0.06, P.brass, rng, 1), { x, y: 0.94, z }),
    kit.tube([V(x + 0.24, 0.65, z), V(x + 0.45, 0.76, z), V(x + 0.52, 0.9, z)], 0.045, '#3E5C6B', rng, 6),
  );
  return out;
}

/** A fox curled up asleep, nose under its tail. Faces +Z, about 1.2 across. */
function fox(rng: kit.Rng): BufferGeometry[] {
  const coat = '#C8622B';
  return [
    kit.place(kit.ball(0.5, coat, rng, 2, 0.62), { y: 0.29 }),
    kit.place(kit.ball(0.33, coat, rng, 2, 0.8), { x: -0.26, y: 0.31, z: 0.04 }),
    // Tail wrapped round the front.
    kit.tube([V(-0.52, 0.2, 0.05), V(-0.36, 0.14, 0.42), V(0.1, 0.14, 0.53), V(0.46, 0.16, 0.36)], 0.14, coat, rng, 14),
    kit.place(kit.ball(0.15, P.cream, rng, 1), { x: 0.5, y: 0.16, z: 0.34 }),
    // Head resting on the tail.
    kit.place(kit.ball(0.24, coat, rng, 2, 0.85), { x: 0.36, y: 0.38, z: 0.2 }),
    kit.place(kit.cylinder(0.11, 0.3, P.cream, rng, 10, 0.03, 0.035), { x: 0.3, y: 0.3, z: 0.43, rx: 1.75, ry: -0.4 }),
    kit.place(kit.ball(0.045, P.ink, rng, 1), { x: 0.24, y: 0.29, z: 0.57 }),
    ...[-1, 1].flatMap((s) => [
      kit.place(kit.cylinder(0.1, 0.24, coat, rng, 4, 0.02, 0.01), { x: 0.36 + s * 0.16, y: 0.62, z: 0.14, rz: -s * 0.25 }),
      kit.place(kit.cylinder(0.05, 0.13, P.black, rng, 4, 0.01, 0.006), { x: 0.36 + s * 0.163, y: 0.62, z: 0.2, rz: -s * 0.25 }),
      // Closed eyes.
      kit.place(kit.box(0.1, 0.022, 0.03, P.ink, undefined, 0.008), { x: 0.36 + s * 0.105, y: 0.42, z: 0.42, rz: -s * 0.2, ry: s * 0.4 }),
    ]),
  ];
}

function mug(hex: string, rng: kit.Rng): BufferGeometry[] {
  return [
    kit.place(kit.cylinder(0.1, 0.2, hex, rng, 12, 0.03), { y: 0.1 }),
    kit.place(kit.cylinder(0.075, 0.015, '#5A3322', rng, 10, 0.004), { y: 0.202 }),
    kit.place(kit.torus(0.07, 0.022, hex, rng, Math.PI, 10), { rz: -Math.PI / 2, x: 0.1, y: 0.1 }),
  ];
}

/** A small model rocket on its stand. */
function rocket(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [
    kit.lathe([[0.001, 0.26], [0.13, 0.26], [0.17, 0.45], [0.17, 0.86], [0.15, 1.0]], 14, P.white, rng),
    kit.lathe([[0.15, 1.0], [0.1, 1.17], [0.001, 1.34]], 14, P.barn, rng),
    kit.place(kit.torus(0.17, 0.022, P.barn, rng), { rx: Math.PI / 2, y: 0.5 }),
    kit.place(kit.cylinder(0.09, 0.1, P.ink, rng, 10, 0.02, 0.12), { y: 0.21 }),
    kit.place(kit.cylinder(0.075, 0.03, P.sky, rng, 12, 0.008), { rx: Math.PI / 2, y: 0.78, z: 0.165 }),
    kit.place(kit.torus(0.08, 0.018, P.brass, rng, Math.PI * 2, 12), { y: 0.78, z: 0.18 }),
    kit.place(kit.cylinder(0.3, 0.14, P.timber, rng, 14, 0.04), { y: 0.07 }),
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.55;
    out.push(kit.place(kit.box(0.26, 0.28, 0.05, P.barn, rng, 0.02), { x: 0.22, y: 0.36, rz: 0.12 }).rotateY(a));
  }
  return out;
}

/** Triangular flags on a sagging line. */
function bunting(from: Vector3, to: Vector3, rng: kit.Rng): BufferGeometry[] {
  const at = (t: number) => from.clone().lerp(to, t).add(V(0, -Math.sin(Math.PI * t) * 0.6, 0));
  const out = [kit.tube([0, 0.25, 0.5, 0.75, 1].map(at), 0.02, '#D8C49A', rng, 20)];
  const colors = [P.barn, P.cream, P.sky, '#C0902F', '#6E9A4E', '#D9788F'];
  const n = 13;
  for (let i = 0; i < n; i++) {
    const p = at((i + 0.7) / (n + 0.4));
    out.push(kit.place(kit.cylinder(0.2, 0.36, colors[i % colors.length], rng, 3, 0.015, 0.012), { rx: Math.PI }).scale(1, 1, 0.22).translate(p.x, p.y - 0.2, p.z));
  }
  return out;
}

export function campProps(width: number, depth: number): BufferGeometry[] {
  const rng = kit.seeded(205);
  const out: BufferGeometry[] = [...ledge(rng), ...fireRing(rng), ...kettle(rng)];

  // Log seats, on the near side of the fire and to the right of it.
  for (const [x, z, ry] of [[FIRE.x - 0.5, 4.1, 0.14], [FIRE.x + 1.7, 2.45, 1.35]]) {
    out.push(...kit.placeAll(kit.log(1.55, 0.21, rng), { ry, x, y: 0.22, z }));
  }
  out.push(...kit.placeAll(fox(rng), { x: 1.05, z: 3.65, ry: -0.35 }));

  // Marshmallow sticks leaning in from the near log.
  for (const [dx, lean] of [[-0.15, 0.0], [0.25, -0.35]]) {
    const a = V(FIRE.x + dx - 0.35, 0.42, 4.05);
    const b = V(FIRE.x + dx * 0.4 - 0.1 + lean * 0.3, 0.92, 3.05);
    out.push(kit.tube([a, b], 0.022, '#B98B5C', rng, 3));
    out.push(kit.place(kit.cylinder(0.085, 0.16, P.white, rng, 10, 0.05), { rz: 0.4, x: b.x, y: b.y, z: b.z }));
  }

  // A stump table with the notebook and two mugs, and the rocket on another.
  const stump = (x: number, z: number, r: number, h: number) => out.push(
    kit.place(kit.cylinder(r, h, P.timberDark, rng, 12, 0.05), { x, y: h / 2, z }),
    kit.place(kit.cylinder(r * 0.82, 0.03, '#D9AE78', rng, 12, 0.01), { x, y: h + 0.005, z }),
  );
  stump(-2.8, 3.9, 0.52, 0.45);
  out.push(
    kit.place(kit.box(0.5, 0.07, 0.62, P.navy, rng, 0.025), { x: -2.93, y: 0.51, z: 3.9, ry: 0.35 }),
    kit.place(kit.box(0.46, 0.04, 0.58, P.white, rng, 0.012), { x: -2.92, y: 0.565, z: 3.89, ry: 0.35 }),
    kit.place(kit.cylinder(0.018, 0.5, P.barn, rng, 6, 0.004), { rz: Math.PI / 2, ry: 1.1, x: -2.85, y: 0.605, z: 3.92 }),
    ...kit.placeAll(mug(P.barn, rng), { x: -2.5, y: 0.47, z: 3.75 }),
    ...kit.placeAll(mug(P.cream, rng), { x: -2.55, y: 0.47, z: 4.18, ry: 2.4 }),
  );
  stump(1.2, 4.3, 0.28, 0.22);
  out.push(...kit.placeAll(rocket(rng), { x: 1.2, y: 0.22, z: 4.3, s: 0.72 }));

  // Firewood and an axe block at the left, a pack at the right edge of the fire.
  for (const [dx, dy] of [[0, 0], [0.3, 0], [0.15, 0.26]]) out.push(...kit.placeAll(kit.log(0.9, 0.15, rng), { ry: Math.PI / 2, x: 6.8 + dx, y: 0.16 + dy, z: 1.9 }));

  // Stepping stones from the fire to the front edge.
  for (let i = 0; i < 4; i++) out.push(kit.place(kit.cylinder(0.27 + rng() * 0.08, 0.08, P.rockLight, rng, 9, 0.03), { x: 0.4 + i * 0.35 + (rng() - 0.5) * 0.3, y: 0.02, z: 4.2 + (i % 2) * 0.15 - i * 0.02 }));

  // Two pines carry the bunting.
  for (const [s, v] of [[-1, 0], [1, 3]]) out.push(...kit.placeAll(kit.pine(5.6, v, rng, 11), { x: s * 6.95, z: -3.5 }));
  out.push(...kit.placeAll(kit.pine(2.6, 2, rng, 9), { x: -5.5, z: -3.6 }), ...kit.placeAll(kit.pine(2.4, 1, rng, 9), { x: 5.6, z: -3.7 }));
  out.push(...bunting(V(-6.95, 4.55, -3.2), V(0, 5.25, -3.6), rng), ...bunting(V(0, 5.25, -3.6), V(6.95, 4.55, -3.2), rng));
  out.push(kit.place(kit.cylinder(0.09, 5.3, P.timberDark, rng, 9, 0.03), { y: 2.65, z: -3.65 }), kit.place(kit.ball(0.14, P.brass, rng, 1), { y: 5.35, z: -3.65 }));

  out.push(...kit.scatter(rng, width - 1, depth - 0.8, 150, [
    [FIRE.x, FIRE.z, 1.5], [-5.25, 3.0, 1.4], [-4.75, -0.5, 2.2], [0, -1.9, 2.2], [4.75, -0.5, 2.2], [-2.45, -3.6, 1.6], [2.45, -3.6, 1.6],
    [4.4, 3.8, 1.4], [-2.8, 3.9, 0.7], [1.55, 3.75, 0.7], [2.85, 4.15, 0.5], [-0.9, 4.1, 0.9],
  ]));
  return out;
}

export interface CampSign {
  object: Group;
  anchor: Object3D;
  width: number;
  height: number;
  /** The lit lantern on its post: the thing that says "press me". */
  lamp: Group;
}

/** A board of carved half logs between two post logs, with a smooth face for the words. */
export function campSign(rng: kit.Rng, width: number, height: number, z = 3.65, x = 4.35): CampSign {
  const object = new Group();
  object.position.set(x, 0.12 + height / 2, z);
  object.rotation.set(-0.28, -0.13, 0);
  const parts: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = s * (width / 2 + 0.2);
    parts.push(kit.place(kit.cylinder(0.17, height + 0.75, P.timberDark, rng, 10, 0.06), { x, y: -0.05, z: -0.08 }));
    parts.push(kit.place(kit.cylinder(0.12, 0.03, '#D9AE78', rng, 10, 0.01), { x, y: height / 2 + 0.34, z: -0.08 }));
    parts.push(kit.place(kit.rock(0.27, rng), { x, y: -height / 2 - 0.2, z: 0 }));
  }
  for (const s of [-1, 1]) {
    parts.push(...kit.placeAll(kit.log(width + 0.75, 0.13, rng, P.timber), { y: s * (height / 2 + 0.09), z: 0.02 }));
  }
  parts.push(kit.place(kit.box(width + 0.1, height, 0.12, P.timber, rng, 0.03), { z: -0.06 }));
  const face = kit.panel(width, height, '#EEDFBE');
  face.position.z = 0.02;
  const anchor = new Object3D();
  anchor.position.z = 0.09;
  object.add(kit.mesh(parts), face, anchor);

  // Placed in the stop's frame by the caller's group, so hover can scale it.
  const lamp = new Group();
  const glass = new Mesh(kit.cylinder(0.125, 0.32, P.white, undefined, 10, 0.05), kit.lit(P.lamp));
  lamp.add((kit.lantern(P.lamp).children[0] as Mesh).clone(), glass, kit.glow(P.lamp, 1.1, 0.4));
  const post = new Vector3(width / 2 + 0.2, height / 2 + 0.62, -0.08).applyEuler(object.rotation).add(object.position);
  lamp.position.copy(post);
  return { object, anchor, width, height, lamp };
}
