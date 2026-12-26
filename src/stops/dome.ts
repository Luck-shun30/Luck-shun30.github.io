/** The summit: observatory dome, brass telescope, owl and the welcome sign. */
import { BufferAttribute, BufferGeometry, Group, Mesh, Vector3 } from 'three';
import * as kit from '../kit.ts';
import type { Frame, Stop } from '../types.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

const DOME = V(2.9, 0, -0.9);
/** The slit faces front-left, so the telescope is seen in profile against the sky. */
const TURN = -0.72;
const DRUM_TOP = 2.55;
const R = 2.55;

/**
 * Half of the dome shell, to one side of a slit of constant width. `side` is -1
 * or 1. Angle b runs from front (0) over the top to back (PI).
 */
function shell(side: number, radius: number, slit: number, rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const l0 = Math.asin(slit / radius);
  const gores = 4;
  for (let g = 0; g < gores; g++) {
    const a0 = l0 + ((Math.PI / 2 - l0) * g) / gores;
    const a1 = l0 + ((Math.PI / 2 - l0) * (g + 1)) / gores;
    const nu = 3;
    const nv = 18;
    const pos: number[] = [];
    const nor: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= nv; j++) {
      const b = (j / nv) * Math.PI;
      for (let i = 0; i <= nu; i++) {
        const l = a0 + ((a1 - a0) * i) / nu;
        const n = V(side * Math.sin(l), Math.cos(l) * Math.sin(b), Math.cos(l) * Math.cos(b));
        nor.push(n.x, n.y, n.z);
        pos.push(n.x * radius, n.y * radius, n.z * radius);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const q = j * (nu + 1) + i;
        const quad = [q, q + 1, q + nu + 2, q, q + nu + 2, q + nu + 1];
        if (side < 0) quad.reverse();
        idx.push(...quad);
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
    geo.setIndex(idx);
    out.push(kit.paint(geo, g % 2 ? '#EBDCBB' : P.cream, rng, 0.03));
  }
  // Ribs between the gores, and the rail along the slit.
  for (let g = 0; g <= gores - 1; g++) {
    const l = l0 + ((Math.PI / 2 - l0) * g) / gores;
    const pts: Vector3[] = [];
    for (let j = 0; j <= 14; j++) {
      const b = (j / 14) * Math.PI;
      const rr = radius + 0.015;
      pts.push(V(side * Math.sin(l) * rr, Math.cos(l) * Math.sin(b) * rr, Math.cos(l) * Math.cos(b) * rr));
    }
    out.push(kit.tube(pts, g === 0 ? 0.085 : 0.028, g === 0 ? P.timber : '#C9B68E', rng, 28));
  }
  return out;
}

function building(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  out.push(kit.place(kit.cylinder(2.95, 0.36, P.rockLight, rng, 24, 0.1), { y: 0.18 }));
  out.push(kit.place(kit.cylinder(2.45, 2.3, P.cream, rng, 28, 0.05), { y: 1.45 }));
  // Stone footing.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    out.push(kit.place(kit.box(0.6, 0.38, 0.36, i % 2 ? P.rock : '#728089', rng, 0.11), { x: Math.sin(a) * 2.55, y: 0.52, z: Math.cos(a) * 2.55, ry: a }));
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13;
    out.push(kit.place(kit.box(0.14, 1.7, 0.1, '#D9C7A0', rng, 0.035), { x: Math.sin(a) * 2.46, y: 1.55, z: Math.cos(a) * 2.46, ry: a }));
  }
  out.push(kit.place(kit.cylinder(2.72, 0.26, P.timber, rng, 28, 0.09), { y: DRUM_TOP - 0.02 }));
  out.push(kit.place(kit.cylinder(2.62, 0.12, P.timberDark, rng, 28, 0.04), { y: DRUM_TOP + 0.16 }));

  const dome: BufferGeometry[] = [...shell(-1, R, 0.52, rng), ...shell(1, R, 0.52, rng)];
  dome.push(kit.lathe([[2.4, 0], [2.3, 0.75], [1.9, 1.55], [1.25, 2.08], [0.001, 2.4]], 24, '#152530', rng));
  // The shutter, slid back over the top.
  dome.push(kit.place(kit.box(1.0, 0.11, 1.5, '#E3D2AC', rng, 0.045), { y: R + 0.02, z: -0.95, rx: -0.34 }));
  dome.push(kit.place(kit.cylinder(0.16, 0.22, P.brass, rng, 10), { y: R + 0.17, z: -0.55 }));
  out.push(...kit.placeAll(dome, { ry: TURN, y: DRUM_TOP + 0.18 }));

  // Door, facing front and a touch right.
  const door: BufferGeometry[] = [
    kit.place(kit.box(1.32, 1.95, 0.2, P.timberDark, rng, 0.06), { y: 1.3 }),
    kit.place(kit.cylinder(0.66, 0.2, P.timberDark, rng, 24, 0.05), { y: 2.02, rx: Math.PI / 2, s: 1 }),
    ...kit.placeAll(kit.plankWall(1.02, 1.72, 0.1, rng, P.barn, 0.26), { y: 0.36, z: 0.12 }),
    kit.place(kit.box(0.92, 0.09, 0.06, '#8E2F24', rng, 0.02), { y: 0.75, z: 0.19 }),
    kit.place(kit.box(0.92, 0.09, 0.06, '#8E2F24', rng, 0.02), { y: 1.7, z: 0.19 }),
    kit.place(kit.ball(0.07, P.brass, rng, 1), { x: 0.34, y: 1.2, z: 0.23 }),
    kit.place(kit.box(1.5, 0.2, 0.7, P.rockLight, rng, 0.08), { y: 0.3, z: 0.42 }),
    kit.place(kit.box(1.8, 0.18, 0.8, P.rock, rng, 0.08), { y: 0.09, z: 0.78 }),
  ];
  out.push(...kit.placeAll(kit.placeAll(door, { z: 2.42 }), { ry: 0.22 }));
  // Porthole frames.
  for (const a of [1.12, -0.5]) {
    out.push(...kit.placeAll([
      kit.place(kit.torus(0.34, 0.09, P.timber, rng), { y: 1.6, z: 2.47 }),
      kit.place(kit.box(0.05, 0.62, 0.05, P.timberDark, rng, 0.015), { y: 1.6, z: 2.49 }),
      kit.place(kit.box(0.62, 0.05, 0.05, P.timberDark, rng, 0.015), { y: 1.6, z: 2.49 }),
    ], { ry: a }));
  }
  return kit.placeAll(out, { x: DOME.x, z: DOME.z });
}

function windows(): Mesh {
  const glass = [1.12, -0.5].map((a) => kit.place(kit.cylinder(0.31, 0.06, P.white, undefined, 20, 0.02), { rx: Math.PI / 2, z: 2.45, y: 1.6, ry: 0 }).rotateY(a));
  const m = new Mesh(kit.merge(glass), kit.lit(P.amber));
  m.position.copy(DOME);
  return m;
}

/** Brass tube on a pivot inside the dome. Built pointing along +Z. */
function telescope(): { root: Group; pivot: Group } {
  const rng = kit.seeded(12);
  const alongZ = (g: BufferGeometry, z: number) => kit.place(g, { rx: Math.PI / 2, z });
  const parts = [
    alongZ(kit.cylinder(0.3, 3.1, P.brass, rng, 18, 0.05), 2.05),
    alongZ(kit.cylinder(0.4, 0.75, '#C99A45', rng, 18, 0.08), 3.65),
    alongZ(kit.cylinder(0.36, 0.14, P.timberDark, rng, 18, 0.04), 2.7),
    alongZ(kit.cylinder(0.36, 0.14, P.timberDark, rng, 18, 0.04), 1.7),
    alongZ(kit.cylinder(0.32, 0.04, '#0E1A24', rng, 18, 0.01), 4.04),
    // Finder.
    kit.place(alongZ(kit.cylinder(0.09, 1.0, P.brass, rng, 10), 2.3), { y: 0.45 }),
    kit.place(kit.box(0.08, 0.24, 0.1, P.timberDark, rng, 0.02), { y: 0.31, z: 2.0 }),
    kit.place(kit.box(0.08, 0.24, 0.1, P.timberDark, rng, 0.02), { y: 0.31, z: 2.6 }),
  ];
  const pivot = new Group();
  pivot.add(kit.mesh(parts));
  // Lamp yellow ring: this is the clickable thing.
  const ring = new Mesh(kit.torus(0.41, 0.065, P.white), kit.lit(P.lamp));
  ring.position.z = 3.98;
  const halo = kit.glow(P.lamp, 1.6, 0.28);
  halo.position.z = 4.1;
  pivot.add(ring, halo);
  const root = new Group();
  root.position.set(DOME.x, DRUM_TOP + 0.45, DOME.z);
  root.rotation.y = TURN;
  root.add(pivot);
  return { root, pivot };
}

function owl(rng: kit.Rng): BufferGeometry[] {
  const out = [
    kit.place(kit.ball(0.34, '#9A6B45', rng, 2, 1.25), { y: 0.42 }),
    kit.place(kit.ball(0.25, '#D9BC91', rng, 2, 1.2), { y: 0.37, z: 0.15 }),
    kit.place(kit.ball(0.32, '#A9784F', rng, 2, 0.85), { y: 0.86 }),
  ];
  for (const s of [-1, 1]) {
    out.push(
      kit.place(kit.ball(0.15, P.cream, rng, 2), { x: s * 0.13, y: 0.89, z: 0.21 }),
      kit.place(kit.ball(0.066, P.black, rng, 1), { x: s * 0.125, y: 0.89, z: 0.34 }),
      kit.place(kit.cylinder(0.085, 0.22, '#7E5436', rng, 7, 0.02, 0.005), { x: s * 0.2, y: 1.14, rz: -s * 0.35 }),
      kit.place(kit.ball(0.2, '#7E5436', rng, 1, 1.5), { x: s * 0.29, y: 0.43, z: -0.03, rz: s * 0.18 }),
      kit.place(kit.box(0.14, 0.09, 0.2, '#D58A3A', rng, 0.04), { x: s * 0.13, y: 0.03, z: 0.1 }),
    );
  }
  out.push(kit.place(kit.cylinder(0.06, 0.14, '#D58A3A', rng, 6, 0.01, 0.004), { y: 0.8, z: 0.34, rx: 2.5 }));
  return out;
}

function props(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];

  // Low stone wall round the back and sides.
  for (let course = 0; course < 2; course++) {
    for (let x = -6.8 + course * 0.35; x <= 6.8; x += 0.72) {
      out.push(kit.place(kit.box(0.68, 0.38, 0.55, rng() < 0.5 ? P.rock : P.rockLight, rng, 0.14), { x, y: 0.19 + course * 0.36, z: -4.25 + (rng() - 0.5) * 0.08, ry: (rng() - 0.5) * 0.14 }));
    }
    for (const side of [-1, 1]) {
      for (let z = -3.6 + course * 0.3; z <= 1.2 - course; z += 0.72) {
        out.push(kit.place(kit.box(0.55, 0.38, 0.68, rng() < 0.5 ? P.rock : P.rockLight, rng, 0.14), { x: side * 7.0, y: 0.19 + course * 0.36, z, ry: (rng() - 0.5) * 0.14 }));
      }
    }
  }

  // Owl on a rail, front right.
  for (const x of [3.9, 5.3, 6.7]) out.push(kit.place(kit.cylinder(0.12, 1.05, P.timberDark, rng, 9, 0.04), { x, y: 0.5, z: 3.35 }));
  out.push(kit.place(kit.box(3.3, 0.16, 0.18, P.timber, rng, 0.06), { x: 5.3, y: 0.92, z: 3.35 }));
  out.push(...kit.placeAll(owl(rng), { x: 4.6, y: 0.98, z: 3.35, ry: -0.25, s: 1 }));

  // Instrument crate with thermos, mug and rolled charts.
  out.push(...kit.placeAll(kit.crate(1.25, 0.8, 0.9, rng), { x: 6.0, z: 1.3, ry: -0.3 }));
  out.push(
    kit.place(kit.cylinder(0.17, 0.62, P.barn, rng, 14, 0.06), { x: 5.7, y: 1.12, z: 1.35 }),
    kit.place(kit.cylinder(0.175, 0.14, P.cream, rng, 14, 0.04), { x: 5.7, y: 1.5, z: 1.35 }),
    kit.place(kit.cylinder(0.14, 0.24, P.sky, rng, 12, 0.04), { x: 6.3, y: 0.93, z: 1.45 }),
    kit.place(kit.torus(0.085, 0.028, P.sky, rng), { x: 6.45, y: 0.93, z: 1.45 }),
    kit.place(kit.cylinder(0.09, 0.95, P.cream, rng, 10, 0.02), { x: 6.2, y: 0.9, z: 1.05, rz: Math.PI / 2, ry: 0.6 }),
  );

  // Folding stool.
  for (const s of [-1, 1]) {
    out.push(
      kit.place(kit.box(0.09, 1.0, 0.09, P.timber, rng, 0.03), { x: -0.45, y: 0.4, z: 2.55, rx: s * 0.6 }),
      kit.place(kit.box(0.09, 1.0, 0.09, P.timber, rng, 0.03), { x: 0.4, y: 0.4, z: 2.55, rx: s * 0.6 }),
    );
  }
  out.push(kit.place(kit.box(1.02, 0.12, 0.66, P.barn, rng, 0.05), { x: -0.02, y: 0.84, z: 2.55 }));

  // Small spotting scope on a tripod, between the sign and the dome.
  const hub = V(-0.55, 1.35, 0.3);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    out.push(kit.tube([hub, V(hub.x + Math.cos(a) * 0.55, 0.02, hub.z + Math.sin(a) * 0.55)], 0.05, P.timberDark, rng, 2));
  }
  out.push(
    kit.place(kit.cylinder(0.17, 1.15, P.sky, rng, 14, 0.04), { rx: 1.0, x: hub.x, y: 1.6, z: hub.z, ry: -0.9 }),
    kit.place(kit.ball(0.11, P.brass, rng, 1), { x: hub.x, y: 1.4, z: hub.z }),
  );

  // Weather vane.
  const vx = 6.35;
  const vz = -2.6;
  out.push(
    kit.place(kit.cylinder(0.08, 4.3, P.timberDark, rng, 9, 0.03), { x: vx, y: 2.15, z: vz }),
    kit.place(kit.box(1.15, 0.05, 0.05, P.ink, rng, 0.015), { x: vx, y: 3.75, z: vz }),
    kit.place(kit.box(0.05, 0.05, 1.15, P.ink, rng, 0.015), { x: vx, y: 3.75, z: vz }),
    kit.place(kit.box(1.4, 0.08, 0.08, P.brass, rng, 0.02), { x: vx, y: 4.35, z: vz, ry: 0.35 }),
    kit.place(kit.cylinder(0.19, 0.34, P.brass, rng, 4, 0.02, 0.005), { x: vx + 0.73, y: 4.35, z: vz - 0.27, rz: -Math.PI / 2, ry: 0.35 }),
    kit.place(kit.box(0.34, 0.34, 0.05, P.barn, rng, 0.02), { x: vx - 0.63, y: 4.35, z: vz + 0.23, ry: 0.35 }),
    kit.place(kit.ball(0.1, P.brass, rng, 1), { x: vx, y: 4.5, z: vz }),
  );
  for (const x of [-4.4, -3.35]) out.push(kit.place(kit.ball(0.06, P.ink, rng, 0), { x: vx + (x + 3.9) * 1.1, y: 3.75, z: vz }));

  // Snow lying in soft patches.
  const snow: [number, number, number][] = [[-6.2, -3.3, 0.9], [-5.3, -3.6, 0.6], [6.6, -3.5, 0.8], [0.2, -3.6, 0.7], [-6.4, 2.6, 0.75], [-5.5, 3.2, 0.45], [1.1, 3.7, 0.55], [6.8, 3.9, 0.5], [-2.2, 3.9, 0.4]];
  for (const [x, z, r] of snow) {
    out.push(kit.place(kit.ball(r, P.snow, rng, 2, 0.17), { x, y: 0.02, z }));
    out.push(kit.place(kit.ball(r * 0.6, P.snow, rng, 2, 0.2), { x: x + r * 0.6, y: 0.02, z: z + r * 0.25 }));
  }
  for (const [x, z] of [[-6.6, 4.0], [-1.0, -3.6], [6.9, -1.4]]) out.push(...kit.placeAll(kit.tuft(rng), { x, z }));

  // Pines at the back corners.
  out.push(...kit.placeAll(kit.pine(4.3, 3, rng, 12), { x: -6.0, z: -3.0 }));
  out.push(...kit.placeAll(kit.pine(2.9, 3, rng, 12), { x: -4.5, z: -3.4 }));
  out.push(...kit.placeAll(kit.pine(3.2, 3, rng, 12), { x: -0.6, z: -3.3 }));

  // Lantern post by the sign, and a stack of firewood.
  out.push(...kit.placeAll(kit.lampPost(2.7, rng), { x: -7.0, z: 2.3 }));
  for (const [dx, dy] of [[0, 0], [0.34, 0], [0.68, 0], [0.17, 0.29], [0.51, 0.29]]) {
    out.push(...kit.placeAll(kit.log(1.0, 0.17, rng), { ry: Math.PI / 2, x: -0.2 + dx, y: 0.18 + dy, z: -1.9 }));
  }

  // Stepping stones from the door to the front edge.
  for (let i = 0; i < 5; i++) {
    out.push(kit.place(kit.cylinder(0.36 + rng() * 0.12, 0.1, P.rockLight, rng, 9, 0.04), { x: 3.35 - i * 0.42 + (rng() - 0.5) * 0.2, y: 0.03, z: 2.35 + i * 0.52 }));
  }

  out.push(...kit.scatter(rng, 14, 8.4, 95, [[DOME.x, DOME.z, 3.2], [-3.9, 1.1, 1.0], [-0.02, 2.55, 0.8], [6.0, 1.3, 0.9]]));
  return out;
}

export function* build(): Generator<void, Stop> {
  const rng = kit.seeded(11);
  yield;
  const statics = [...building(rng), ...props(rng)];
  yield;
  const dynamics = new Group();

  yield;
  const scope = telescope();
  yield;
  dynamics.add(scope.root, windows());

  yield;
  const doorLamp = kit.lantern(P.lamp, 1, { intensity: 14, distance: 10 });
  yield;
  doorLamp.position.set(DOME.x + 1.75, 2.0, DOME.z + 2.15);
  yield;
  dynamics.add(doorLamp);
  yield;
  const postLamp = kit.lantern(P.amber, 1, { intensity: 9 });
  yield;
  postLamp.position.set(-6.55, 2.25, 2.3);
  yield;
  dynamics.add(postLamp);

  yield;
  const sign = kit.signBoard(5.2, 3.3, 0.7, kit.seeded(13));
  yield;
  sign.object.position.set(-3.85, 2.35, 1.2);
  yield;
  sign.object.rotation.y = 0.07;
  // Portrait: a smaller sign leaning on the grass in front of the dome.
  yield;
  const front = kit.signBoard(4.36, 2.5, 0.15, kit.seeded(14));
  yield;
  front.object.position.set(2.7, 1.2, 5.0);
  yield;
  front.object.rotation.x = -0.42;
  yield;
  const plate = kit.plaque(2.7, 1.0, 0.5, kit.seeded(15));
  yield;
  plate.object.position.set(0.75, 1.05, 3.5);
  yield;
  plate.object.rotation.y = 0.05;
  // Portrait: a small plate under the telescope, left of the door.
  yield;
  const hung = kit.plaque(2.3, 0.95, 0.6, kit.seeded(16));
  yield;
  hung.object.position.set(1.15, 2.55, 2.5);
  yield;
  dynamics.add(sign.object, front.object, plate.object, hung.object);

  yield;
  const REST = -0.56;
  yield;
  let hover = 0;
  yield;
  let until = -1;
  yield;
  let now = 0;
  yield;
  let angle = REST;
  yield;
  let opening = false;
  yield;
  scope.pivot.rotation.x = angle;

  return {
    id: 'dome',
    statics,
    dynamics,
    boards: [
      {
        element: '#dome-sign', anchor: sign.anchor, object: sign.object, width: 5.2, height: 3.3, cssWidth: 396,
        portrait: { anchor: front.anchor, object: front.object, width: 4.36, height: 2.5, cssWidth: 343 },
      },
      {
        element: '#telescope-button', anchor: plate.anchor, object: plate.object, width: 2.7, height: 1.0, cssWidth: 216,
        portrait: { anchor: hung.anchor, object: hung.object, width: 2.3, height: 0.95, cssWidth: 170 },
      },
    ],
    hotspots: [{
      object: scope.root,
      control: '#telescope-button',
      onHover: (a) => { hover = a; },
      onActivate: () => { opening = true; },
    }],
    update(frame: Frame) {
      now = frame.time;
      if (opening) { until = now + 2.2; opening = false; }
      const goal = now < until ? -1.02 : REST - hover * 0.05;
      const next = frame.reducedMotion ? goal : angle + (goal - angle) * Math.min(1, frame.dt * 5);
      const moving = Math.abs(next - angle) > 0.0004;
      angle = next;
      scope.pivot.rotation.x = angle;
      return moving || now < until;
    },
  };
}
