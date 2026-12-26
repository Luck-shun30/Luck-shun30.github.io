/**
 * The end of the walk: a small mown pitch at sunrise. A wooden scoreboard carries
 * the contact details, and the ball can be shot into a real net.
 */
import { BufferAttribute, BufferGeometry, CircleGeometry, Color, IcosahedronGeometry, Group, Mesh, MeshStandardMaterial, Shape, Vector3 } from 'three';
import * as kit from '../kit.ts';
import { BOARD_X, GOAL_X } from '../views/pitch.ts';
import type { Frame, Stop } from '../types.ts';
import { Faces, frame, slab } from './lookout-parts.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

const LINE = '#EFEBDD';
const GOAL_W = 4.5;
const GOAL_H = 2.5;
const GOAL_D = 1.7;
/** Goal line. */
const GOAL_Z = -1.1;
const R = 0.4;
const SPOT = V(GOAL_X - 0.15, R + 0.05, 2.7);

/* ---------------------------------------------------------------- turf */

/** A flat painted strip lying on the grass. */
function strip(x: number, z: number, w: number, d: number, hex: string, rng: kit.Rng, y = 0.03): BufferGeometry {
  return kit.place(kit.box(w, 0.05, d, hex, rng, 0.012, 0.7), { x, y, z });
}

function turf(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const x0 = -2.2;
  const x1 = 6.6;
  const z0 = GOAL_Z;
  const z1 = 5.6;
  // Mown stripes, running towards you.
  const n = 8;
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) out.push(strip(x0 + w * (i + 0.5), (z0 + z1) / 2 - 0.4, w, z1 - z0 + 1.2, i % 2 ? '#6FA253' : '#5A8D46', rng, 0.012));
  const line = (x: number, z: number, lw: number, ld: number) => out.push(strip(x, z, lw, ld, LINE, rng));
  const mid = (x0 + x1) / 2;
  line(mid, z0, x1 - x0, 0.1);
  line(mid, z1, x1 - x0, 0.1);
  line(x0, (z0 + z1) / 2, 0.1, z1 - z0);
  line(x1, (z0 + z1) / 2, 0.1, z1 - z0);
  // Penalty area, goal area, spot and arc.
  const box = (half: number, depth: number) => {
    line(GOAL_X, z0 + depth, half * 2, 0.09);
    for (const s of [-1, 1]) line(GOAL_X + s * half, z0 + depth / 2, 0.09, depth);
  };
  box(3.4, 4.9);
  box(2.6, 1.6);
  out.push(kit.place(kit.cylinder(0.13, 0.05, LINE, rng, 14, 0.012), { x: SPOT.x, y: 0.04, z: SPOT.z }));
  for (let i = 0; i < 9; i++) {
    const a = 0.55 + (i / 8) * (Math.PI - 1.1);
    out.push(kit.place(strip(0, 0, 0.3, 0.09, LINE, rng), { x: GOAL_X + Math.cos(a) * 1.5, z: z0 + 4.45 + Math.sin(a) * 1.0, ry: -Math.atan2(Math.cos(a), -Math.sin(a) * 1.5) }));
  }
  // Corner flags.
  for (const [fx, fz] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) {
    const flag = new Shape();
    flag.moveTo(0, 0.19);
    flag.lineTo(0.52, 0);
    flag.lineTo(0, -0.19);
    flag.closePath();
    out.push(
      kit.place(kit.cylinder(0.042, 1.15, P.cream, rng, 8, 0.015), { x: fx, y: 0.57, z: fz }),
      kit.place(kit.ball(0.07, P.barn, rng, 1), { x: fx, y: 1.17, z: fz }),
      kit.place(slab(flag, 0.04, P.barn, rng, 0.012), { x: fx + 0.03, y: 0.94, z: fz, ry: -0.3 }),
    );
  }
  return out;
}

function goalFrame(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const x = GOAL_X + (s * GOAL_W) / 2;
    out.push(
      kit.place(kit.cylinder(0.12, GOAL_H, P.white, rng, 12, 0.04), { x, y: GOAL_H / 2, z: GOAL_Z }),
      kit.place(kit.ball(0.135, P.white, rng, 2), { x, y: GOAL_H, z: GOAL_Z }),
      // Back stays.
      kit.tube([V(x, GOAL_H, GOAL_Z), V(x, GOAL_H - 0.08, GOAL_Z - 0.7), V(x, 0.05, GOAL_Z - GOAL_D)], 0.05, P.white, rng, 14),
      kit.place(kit.box(0.09, 0.09, GOAL_D, P.white, rng, 0.035), { x, y: 0.06, z: GOAL_Z - GOAL_D / 2 }),
    );
  }
  out.push(
    kit.place(kit.cylinder(0.12, GOAL_W, P.white, rng, 12, 0.04), { x: GOAL_X, y: GOAL_H, z: GOAL_Z, rz: Math.PI / 2 }),
    kit.place(kit.cylinder(0.05, GOAL_W, P.white, rng, 8, 0.02), { x: GOAL_X, y: 0.06, z: GOAL_Z - GOAL_D, rz: Math.PI / 2 }),
  );
  return out;
}

/* ---------------------------------------------------------------- net */

interface Net { mesh: Mesh; push(at: Vector3, amount: number): void }

/** Cord netting: thin ribbons along a grid, which can be pushed out where the ball hits. */
function net(): Net {
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  const t = 0.011;
  /** A cord through the points of `at(u)`, as two crossed ribbons. */
  const cord = (at: (u: number) => Vector3, steps: number) => {
    for (const axis of [0, 1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= steps; i++) {
        const p = at(i / steps);
        const d = at(Math.min(1, i / steps + 0.01)).sub(at(Math.max(0, i / steps - 0.01))).normalize();
        const side = d.clone().cross(axis ? V(0, 0, 1) : V(0.3, 1, 0.2)).normalize().multiplyScalar(t);
        for (const s of [1, -1]) {
          pos.push(p.x + side.x * s, p.y + side.y * s, p.z + side.z * s);
          nor.push(0, 0.7, 0.7);
        }
        if (i < steps) {
          const q = base + i * 2;
          idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q, q + 2, q + 1, q + 1, q + 2, q + 3);
        }
      }
    }
  };
  const hw = GOAL_W / 2;
  // The roof runs back a little, then the net falls to the ground.
  const profile = (v: number) => (v < 0.3
    ? V(0, GOAL_H - (v / 0.3) * 0.1, GOAL_Z - (v / 0.3) * 0.75)
    : V(0, (GOAL_H - 0.1) * (1 - (v - 0.3) / 0.7), GOAL_Z - 0.75 - ((v - 0.3) / 0.7) * (GOAL_D - 0.75)));
  for (let i = 0; i <= 18; i++) cord((u) => profile(u).setX(GOAL_X - hw + (GOAL_W * i) / 18), 24);
  for (let j = 1; j <= 13; j++) cord((u) => profile(j / 13).setX(GOAL_X - hw + GOAL_W * u), 30);
  for (const s of [-1, 1]) {
    const x = GOAL_X + s * hw;
    for (let j = 1; j <= 8; j++) {
      const y = (GOAL_H * j) / 9;
      const back = GOAL_Z - 0.75 - (GOAL_D - 0.75) * Math.max(0, 1 - y / (GOAL_H - 0.1));
      cord((u) => V(x, y, GOAL_Z + (back - GOAL_Z) * u), 6);
    }
    for (let j = 1; j <= 4; j++) {
      const z = GOAL_Z - (GOAL_D * j) / 5;
      const d = GOAL_Z - z;
      const top = d < 0.75 ? GOAL_H - (d / 0.75) * 0.1 : (GOAL_H - 0.1) * (1 - (d - 0.75) / (GOAL_D - 0.75));
      cord((u) => V(x, top * u, z), 8);
    }
  }
  const g = new BufferGeometry();
  const base = new Float32Array(pos);
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  const count = pos.length / 3;
  g.setAttribute('color', new BufferAttribute(new Float32Array(count * 3).fill(0.82), 3));
  g.setAttribute('ao', new BufferAttribute(new Float32Array(count).fill(1), 1));
  g.setIndex(idx);
  const mesh = new Mesh(g, kit.paintMaterial);
  const p = g.attributes.position as BufferAttribute;
  return {
    mesh,
    push(at, amount) {
      for (let i = 0; i < count; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        const z = base[i * 3 + 2];
        const back = Math.max(0, Math.min(1, (GOAL_Z - z) / 0.75));
        const d2 = (x - at.x) ** 2 + (y - at.y) ** 2;
        const k = amount * back * Math.exp(-d2 / 0.45);
        // Cords also drag towards the hit, so the bulge reads from the front.
        p.setXYZ(i, x + (at.x - x) * k * 0.35, y + (at.y - y) * k * 0.35, z - k);
      }
      p.needsUpdate = true;
      mesh.geometry.computeBoundingSphere();
    },
  };
}

/* ---------------------------------------------------------------- ball */

/** White leather, twelve black pentagons and the seams of twenty hexagons. */
function football(): BufferGeometry {
  const g = new IcosahedronGeometry(R, 14);
  const t = (1 + Math.sqrt(5)) / 2;
  const fives = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(([x, y, z]) => V(x, y, z).normalize());
  const sixes: Vector3[] = [];
  for (let i = 0; i < 12; i++) {
    for (let j = i + 1; j < 12; j++) {
      for (let k = j + 1; k < 12; k++) {
        const [a, b, c] = [fives[i], fives[j], fives[k]];
        if (a.dot(b) > 0.4 && b.dot(c) > 0.4 && a.dot(c) > 0.4) sixes.push(a.clone().add(b).add(c).normalize());
      }
    }
  }
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const c = new Color();
  const d = new Vector3();
  for (let f = 0; f < p.count; f += 3) {
    d.set(0, 0, 0);
    for (let i = 0; i < 3; i++) d.add(V(p.getX(f + i), p.getY(f + i), p.getZ(f + i)));
    d.normalize();
    // Angular distance to each panel centre; hexagons reach a little further.
    let first = 9;
    let second = 9;
    let black = false;
    fives.concat(sixes).forEach((n, i) => {
      const a = Math.acos(Math.min(1, d.dot(n))) * (i < 12 ? 1.14 : 1);
      if (a < first) { second = first; first = a; black = i < 12; } else if (a < second) second = a;
    });
    c.set(black ? '#1C242C' : second - first < 0.035 ? '#8E979C' : '#F7F1E3');
    for (let i = 0; i < 3; i++) colors.set([c.r, c.g, c.b], (f + i) * 3);
  }
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = V(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute('color', new BufferAttribute(colors, 3));
  g.setAttribute('ao', new BufferAttribute(new Float32Array(p.count).fill(1), 1));
  g.deleteAttribute('uv');
  return g;
}

/* ---------------------------------------------------------------- props */

/** The scoreboard's timber: legs, a little roof, a ball badge and number pegs. */
function scoreboard(w: number, h: number, y: number, rng: kit.Rng): BufferGeometry[] {
  const x = BOARD_X;
  const out = frame(x, y, 0, w, h, rng, P.timber, 0.2);
  for (const s of [-1, 1]) {
    out.push(
      kit.place(kit.cylinder(0.16, y + h / 2 + 0.3, P.timberDark, rng, 10, 0.05), { x: x + s * (w / 2 + 0.3), y: (y + h / 2 + 0.3) / 2, z: -0.12 }),
      kit.place(kit.rock(0.34, rng), { x: x + s * (w / 2 + 0.3), y: 0.1, z: -0.1 }),
      kit.place(kit.box(w / 2 + 0.5, 0.14, 0.75, P.barn, rng, 0.06), { x: x + s * (w / 4 + 0.19), y: y + h / 2 + 0.46, rz: -s * 0.12 }),
    );
  }
  out.push(
    kit.place(kit.cylinder(0.32, 0.12, P.cream, rng, 20, 0.05), { x, y: y + h / 2 + 0.85, z: 0, rx: Math.PI / 2 }),
    kit.place(kit.cylinder(0.11, 0.05, P.ink, rng, 5, 0.012), { x, y: y + h / 2 + 0.85, z: 0.07, rx: Math.PI / 2 }),
  );
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    out.push(kit.place(kit.cylinder(0.055, 0.05, P.ink, rng, 5, 0.012), { x: x + Math.sin(a) * 0.23, y: y + h / 2 + 0.85 + Math.cos(a) * 0.23, z: 0.06, rx: Math.PI / 2 }));
  }
  return out;
}

function mailbox(x: number, z: number, rng: kit.Rng): BufferGeometry[] {
  const door = new Shape();
  door.moveTo(-0.36, -0.3);
  door.lineTo(0.36, -0.3);
  door.lineTo(0.36, 0.08);
  door.absarc(0, 0.08, 0.36, 0, Math.PI, false);
  door.lineTo(-0.36, -0.3);
  return kit.placeAll([
    kit.place(kit.box(0.18, 1.2, 0.18, P.timberDark, rng, 0.05), { y: 0.6 }),
    kit.place(slab(door, 1.05, P.sky, rng, 0.05), { y: 1.48 }),
    kit.place(slab(door, 0.06, '#3E7699', rng, 0.02), { y: 1.48, z: 0.54, s: 0.9 }),
    kit.place(kit.ball(0.05, P.cream, rng, 1), { y: 1.62, z: 0.55 }),
    // Flag up: there is room for your message.
    kit.place(kit.box(0.05, 0.75, 0.08, P.barn, rng, 0.02), { x: 0.4, y: 1.86, z: 0.1 }),
    kit.place(kit.box(0.05, 0.26, 0.38, P.barn, rng, 0.02), { x: 0.4, y: 2.1, z: 0.3 }),
  ], { x, z, ry: 0.25 });
}

function benchAndBoots(x: number, z: number, rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (const dz of [-0.17, 0.17]) out.push(kit.place(kit.box(2.1, 0.12, 0.3, P.timber, rng, 0.04), { y: 0.66, z: dz }));
  out.push(kit.place(kit.box(2.1, 0.26, 0.1, P.timber, rng, 0.04), { y: 1.14, z: -0.36, rx: -0.12 }));
  for (const s of [-1, 1]) {
    out.push(
      kit.place(kit.box(0.14, 0.66, 0.62, P.timberDark, rng, 0.05), { x: s * 0.85, y: 0.31 }),
      kit.place(kit.box(0.12, 0.66, 0.1, P.timberDark, rng, 0.04), { x: s * 0.85, y: 0.95, z: -0.36, rx: -0.12 }),
    );
  }
  // A folded towel on the seat.
  out.push(kit.place(kit.box(0.5, 0.14, 0.4, P.cream, rng, 0.06), { x: -0.55, y: 0.79 }), kit.place(kit.box(0.52, 0.03, 0.1, P.barn, rng, 0.01), { x: -0.55, y: 0.86 }));
  // Boots, side by side in front.
  for (const [dx, turn] of [[0.15, 0.45], [0.6, 0.2]]) {
    out.push(...kit.placeAll([
      kit.place(kit.box(0.24, 0.3, 0.24, P.ink, rng, 0.09), { y: 0.26 }),
      kit.place(kit.box(0.26, 0.17, 0.46, P.ink, rng, 0.08), { y: 0.14, z: 0.12 }),
      kit.place(kit.box(0.27, 0.035, 0.3, P.white, rng, 0.012), { y: 0.17, z: 0.14 }),
      kit.place(kit.box(0.2, 0.05, 0.2, P.cream, rng, 0.02), { y: 0.42 }),
      ...[-0.02, 0.28].flatMap((sz) => [-0.07, 0.07].map((sx) => kit.place(kit.cylinder(0.028, 0.07, P.grey, rng, 6, 0.01), { x: sx, y: 0.035, z: sz }))),
    ], { x: dx, z: 0.75, ry: turn }));
  }
  // Water bottle.
  out.push(...kit.placeAll([
    kit.lathe([[0.001, 0], [0.13, 0], [0.15, 0.04], [0.13, 0.22], [0.15, 0.4], [0.14, 0.46], [0.06, 0.52], [0.001, 0.52]], 14, '#4F8FB5', rng),
    kit.place(kit.cylinder(0.07, 0.1, P.white, rng, 10, 0.025), { y: 0.57 }),
    kit.place(kit.cylinder(0.145, 0.09, P.cream, rng, 14, 0.015), { y: 0.3 }),
  ], { x: 0.62, y: 0.72 }));
  return kit.placeAll(out, { x, z, ry: -0.3 });
}

function around(rng: kit.Rng): BufferGeometry[] {
  const out = [
    ...mailbox(-8.9, 2.2, rng),
    ...benchAndBoots(8.9, 2.2, rng),
  ];
  // Bushes round the edges, and pines at the far corners.
  const bushes: [number, number, number][] = [[-10.5, -2.5, 0.9], [-8.2, -3.8, 0.7], [-2.6, -3.6, 0.8], [6.8, -3.4, 0.85], [10.6, -1, 0.75], [-11.4, 3.6, 0.6], [11.4, 3.8, 0.7], [0.2, -4.4, 0.55]];
  for (const [x, z, r] of bushes) out.push(...kit.placeAll(kit.bush(r, rng, rng() < 0.5 ? P.pineLight : '#3E7452'), { x, z, ry: rng() * 6 }));
  for (const [x, z, h] of [[-12, -3.5, 4.2], [-10.8, -5, 3], [12, -4, 4.6], [10.6, -5.2, 3.2]]) out.push(...kit.placeAll(kit.pine(h, Math.floor(rng() * 3), rng), { x, z }));
  // A practice cone or two, a spare ball bag of cones.
  for (const [x, z] of [[-3.1, 3.4], [-3.5, 4.3], [-2.9, 5.0]]) {
    out.push(
      kit.place(kit.box(0.46, 0.05, 0.46, '#D9694F', rng, 0.015), { x, y: 0.03, z }),
      kit.place(kit.lathe([[0.19, 0], [0.04, 0.4], [0.001, 0.42]], 12, '#D9694F', rng), { x, z }),
      kit.place(kit.cylinder(0.105, 0.07, P.white, rng, 12, 0.01), { x, y: 0.2, z }),
    );
  }
  out.push(...kit.scatter(rng, 24, 12, 170, [[2.2, 2, 5.2], [BOARD_X, 0, 2.8], [8.9, 2.6, 1.6], [-8.9, 2.2, 0.8]]));
  // Daisies.
  for (let i = 0; i < 90; i++) {
    const x = (rng() - 0.5) * 23;
    const z = -4.5 + rng() * 11;
    if (x > -2.5 && x < 7 && z > -3.2) continue;
    out.push(kit.place(kit.ball(0.07, P.white, rng, 0, 0.5), { x, y: 0.1, z }), kit.place(kit.ball(0.03, '#D29A45', rng, 0), { x, y: 0.14, z }));
  }
  return out;
}

/* ---------------------------------------------------------------- stop */

/** Where each shot goes, relative to the goal: the corner changes every time. */
const SHOTS: [number, number][] = [[-1.6, 1.85], [1.65, 0.6], [1.55, 1.85], [-1.6, 0.6]];

export function* build(): Generator<void, Stop> {
  const rng = kit.seeded(205);
  yield;
  const statics = [...turf(rng), ...goalFrame(rng), ...around(rng)];
  yield;
  const dynamics = new Group();
  yield;
  const boards: Stop['boards'] = [];

  // Scoreboard.
  yield;
  const W = 4.5;
  yield;
  const H = 4.05;
  yield;
  const Y = 2.95;
  yield;
  statics.push(...scoreboard(W, H, Y, rng));
  yield;
  const green = new Faces();
  yield;
  const sign = green.add(dynamics, BOARD_X, Y, 0.02, W, H);
  yield;
  dynamics.add(green.mesh('#16362F'));
  yield;
  boards.push({ element: '#pitch-sign', anchor: sign, width: W, height: H, cssWidth: 362, portrait: { cssWidth: 343 } });

  // The off-hours board: beside the goal, or in portrait above it.
  yield;
  const note = (x: number, y: number, z: number, w: number, h: number, portrait: boolean) => {
    const object = new Group();
    const wood = frame(x, y, z, w, h, kit.seeded(portrait ? 661 : 660));
    for (const s of [-1, 1]) {
      const px = x + s * (portrait ? w / 2 + 0.05 : w * 0.34);
      wood.push(kit.place(kit.cylinder(0.08, y, P.timberDark, undefined, 9, 0.03), { x: px, y: y / 2, z: z - (portrait ? 0.5 : 0.16) }));
    }
    const faces = new Faces();
    const anchor = faces.add(object, x, y, z, w, h);
    object.add(kit.mesh(wood), faces.mesh('#EEDFBE'));
    dynamics.add(object);
    return { object, anchor, width: w, height: h };
  };
  yield;
  boards.push({
    element: '#pitch-note', ...note(7.0, 2.45, -0.2, 3.0, 1.9, false), cssWidth: 260,
    portrait: { ...note(GOAL_X, 4.35, -1.3, 4.1, 1.55, true), cssWidth: 300 },
  });

  // The shot button on its plaque, by the ball.
  yield;
  const plaque = (x: number, y: number, z: number, w: number) => {
    const p = kit.plaque(w, 0.66, y - 0.33, kit.seeded(662));
    p.object.position.set(x, y, z);
    dynamics.add(p.object);
    return { object: p.object, anchor: p.anchor, width: w, height: 0.66 };
  };
  yield;
  const landPlaque = plaque(5.0, 0.8, 3.3, 2.2);
  yield;
  const portPlaque = plaque(GOAL_X + 1.15, 0.65, 4.2, 1.7);
  yield;
  boards.push({ element: '#ball-button', ...landPlaque, cssWidth: 190, portrait: { ...portPlaque, cssWidth: 160 } });

  yield;
  const lamp = kit.lantern(P.lamp, 0.8, { intensity: 3, distance: 6 });
  yield;
  lamp.position.set(SPOT.x - 1.25, 0.24, 3.15);

  yield;
  const goalNet = net();
  yield;
  dynamics.add(goalNet.mesh);

  yield;
  const ball = new Mesh(football(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  yield;
  ball.castShadow = true;
  yield;
  ball.position.copy(SPOT);
  yield;
  ball.rotation.set(0.5, 0.3, 0);
  // What a click in the scene can hit: the ball and its lamp.
  yield;
  const kickable = new Group().add(ball, lamp);
  yield;
  dynamics.add(kickable);
  yield;
  const shade = new Mesh(new CircleGeometry(R * 0.85, 18).rotateX(-Math.PI / 2), kit.lit('#3F6436'));
  yield;
  dynamics.add(shade);

  // Low mist lying behind the goal.
  yield;
  for (const [x, z, s] of [[-9, -6, 9], [-1, -7, 11], [8, -6.5, 10]]) {
    const m = kit.glow('#FFD9C0', 1, 0.2);
    m.position.set(x, 0.5, z);
    m.scale.set(s, 1.7, 1);
    dynamics.add(m);
  }

  yield;
  let pending = false;
  yield;
  let started = -1;
  yield;
  let shots = 0;
  yield;
  let hover = 0;
  yield;
  let dirty = false;
  yield;
  const target = new Vector3();

  /** Reduced motion: no flight, the ball is simply in the net until the next press. */
  let scored = false;
  yield;
  const rest = () => {
    ball.position.copy(scored ? target : SPOT);
    ball.position.y += hover * 0.12;
  };
  yield;
  const FLIGHT = 0.7;
  return {
    id: 'pitch',
    statics,
    dynamics,
    boards,
    hotspots: [{
      object: kickable,
      control: '#ball-button',
      onHover: (a) => { hover = a; dirty = true; },
      onActivate: () => { pending = true; },
    }],
    update(frame: Frame) {
      let moving = dirty;
      dirty = false;
      if (pending) {
        pending = false;
        if (frame.reducedMotion) {
          scored = !scored;
          if (scored) target.set(GOAL_X + SHOTS[shots % SHOTS.length][0], R + 0.04, GOAL_Z - 0.9);
          else shots++;
          moving = true;
        } else if (started < 0) {
          scored = false;
          started = frame.time;
          const [x, y] = SHOTS[shots++ % SHOTS.length];
          target.set(GOAL_X + x, y, GOAL_Z - (y > 1 ? 0.55 : 0.9));
        }
      }
      if (started < 0) rest();
      else {
        moving = true;
        const t = frame.time - started;
        const floor = R + 0.04;
        if (t < FLIGHT) {
          // A fast, lifted arc with spin.
          const u = t / FLIGHT;
          ball.position.lerpVectors(SPOT, target, u);
          ball.position.y += Math.sin(u * Math.PI) * 0.75;
          ball.rotation.x -= frame.dt * 17;
          ball.rotation.z += frame.dt * 5;
          goalNet.push(target, 0);
        } else if (t < 2.4) {
          // Into the net, which bulges and settles while the ball drops.
          const s = t - FLIGHT;
          const bulge = Math.exp(-s * 3.6) * Math.cos(s * 13) * 0.65;
          goalNet.push(target, bulge);
          const fall = Math.min(1, s / 0.55);
          ball.position.set(target.x, target.y + (floor - target.y) * fall * fall + (s > 0.55 && s < 0.85 ? Math.sin(((s - 0.55) / 0.3) * Math.PI) * 0.14 : 0), target.z - Math.max(0, bulge) * 0.5 + fall * 0.35);
          ball.rotation.x -= frame.dt * 6 * Math.max(0, 1 - s);
        } else if (t < 3.8) {
          // And rolls back to the spot.
          const u = (t - 2.4) / 1.4;
          const e = u * u * (3 - 2 * u);
          const from = V(target.x, floor, ball.position.z);
          from.z = target.z + 0.35;
          const x = from.x + (SPOT.x - from.x) * e;
          const z = from.z + (SPOT.z - from.z) * e;
          ball.rotation.x += (z - ball.position.z) / R;
          ball.rotation.z -= (x - ball.position.x) / R;
          ball.position.set(x, floor, z);
          goalNet.push(target, 0);
        } else {
          started = -1;
          rest();
        }
      }
      shade.position.set(ball.position.x, 0.055, ball.position.z);
      shade.scale.setScalar(Math.max(0.35, 1 - (ball.position.y - R) * 0.3));
      return moving;
    },
  };
}
