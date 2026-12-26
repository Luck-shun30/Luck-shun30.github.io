/**
 * Long timber workshop, three open bays: Lost & Found, Moiety and Give-a-Thon.
 * Bays 2 and 3 are built in workshop-bays.ts.
 */
import { BufferGeometry, Group, Mesh, Vector3 } from 'three';
import * as kit from '../kit.ts';
import { bays } from './workshop-bays.ts';
import { mark, stroke } from './cabin-shapes.ts';
import { BAY_X } from '../views/workshop.ts';
import type { Frame, Stop } from '../types.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

const HALF = 11.5;
const BACK = -3.9;
const FRONT = 0.3;
const WALL = 3.9;
const FLOOR = 0.24;
/** Where each bay's lantern hangs, from the bay centre. Bay 3's is clear of the jar. */
const LAMP_DX = [-1.7, -1.7, -3.15];

function roof(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const ridge = V(0, 5.75, -1.8);
  const eaves = [V(0, 3.95, 0.95), V(0, 3.95, -4.5)];
  for (const eave of eaves) {
    const dz = ridge.z - eave.z;
    const dy = ridge.y - eave.y;
    const len = Math.hypot(dz, dy);
    // Tilt about X so a board's local +Z runs up the slope and +Y faces out.
    const rx = -Math.atan2(dy, Math.abs(dz)) * Math.sign(dz);
    const under = kit.box(HALF * 2 + 0.7, 0.12, len, P.timberDark, rng, 0.04, 1.2);
    out.push(kit.place(under, { rx, y: (ridge.y + eave.y) / 2 - 0.09, z: (ridge.z + eave.z) / 2 }));
    const rows = 7;
    for (let r = 0; r < rows; r++) {
      const t = (r + 0.5) / rows;
      const y = eave.y + dy * t;
      const z = eave.z + dz * t;
      let x = -HALF - 0.45 - (r % 2) * 0.4;
      while (x < HALF + 0.45) {
        const w = 0.72 + rng() * 0.28;
        const x0 = Math.max(x, -HALF - 0.45);
        const x1 = Math.min(x + w, HALF + 0.45);
        if (x1 - x0 > 0.1) {
          const shingle = kit.box(x1 - x0 - 0.03, 0.11, len / rows + 0.13, rng() < 0.2 ? '#9C3428' : P.barn, rng, 0.045, 1.4);
          // Lap each row over the one below it.
          out.push(kit.place(kit.place(shingle, { rx: 0.09 * Math.sign(dz) }), { rx, x: (x0 + x1) / 2, y: y + 0.04, z }));
        }
        x += w;
      }
    }
  }
  out.push(kit.place(kit.cylinder(0.16, HALF * 2 + 1.0, P.timber, rng, 10, 0.05), { rz: Math.PI / 2, y: 5.82, z: -1.8 }));
  // Fascia along the front eave.
  out.push(kit.place(kit.box(HALF * 2 + 0.75, 0.24, 0.14, P.cream, rng, 0.05, 1.2), { y: 3.9, z: 0.98 }));
  // Gable ends.
  for (const x of [-HALF - 0.05, HALF + 0.05]) {
    for (let i = 0; i < 9; i++) {
      const z = -4.1 + i * 0.52;
      const h = z > -1.8 ? 1.75 * (1 - (z + 1.8) / 2.7) : 1.75 * (1 - (-1.8 - z) / 2.7);
      if (h > 0.1) out.push(kit.place(kit.box(0.14, h, 0.5, P.timber, rng, 0.04), { x, y: WALL + h / 2 - 0.05, z }));
    }
  }
  return out;
}

function shell(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  // Stone footing and floorboards.
  out.push(kit.place(kit.box(HALF * 2 + 0.3, 0.14, 4.9, P.rock, rng, 0.05, 0.8), { y: 0.07, z: -1.7 }));
  for (let x = -HALF + 0.3; x < HALF; x += 0.6) {
    out.push(kit.place(kit.box(0.575, 0.12, 4.9, rng() < 0.5 ? '#B06C42' : '#9C5A37', rng, 0.035, 0.7), { x, y: 0.18, z: -1.7 }));
  }
  for (let x = -HALF + 0.6; x < HALF; x += 1.25) {
    out.push(kit.place(kit.box(1.15, 0.26, 0.4, rng() < 0.5 ? P.rock : P.rockLight, rng, 0.12), { x, y: 0.1, z: 0.82 }));
  }
  // Back wall: planks in a slightly darker timber so goods stand out.
  out.push(...kit.placeAll(kit.plankWall(HALF * 2, WALL, 0.2, rng, '#8A5233', 0.62), { y: FLOOR, z: BACK }));
  out.push(kit.place(kit.box(HALF * 2, 0.2, 0.12, P.timberDark, rng, 0.04), { y: 2.05 + FLOOR, z: BACK + 0.14 }));
  // End walls and bay dividers.
  for (const [x, depth] of [[-HALF, 4.1], [-3.8, 2.5], [3.8, 2.5], [HALF, 4.1]] as const) {
    out.push(...kit.placeAll(kit.plankWall(depth, WALL, 0.18, rng, P.timber, 0.5), { ry: Math.PI / 2, x, y: FLOOR, z: BACK + depth / 2 }));
    out.push(kit.place(kit.box(0.36, WALL, 0.36, P.timberDark, rng, 0.08), { x, y: WALL / 2 + FLOOR - 0.1, z: FRONT }));
    out.push(kit.place(kit.box(0.5, 0.2, 0.5, P.rockLight, rng, 0.07), { x, y: FLOOR + 0.06, z: FRONT }));
    for (const s of [-1, 1]) {
      if (Math.abs(x + s * 0.5) <= HALF) out.push(kit.place(kit.box(0.13, 0.95, 0.13, P.timberDark, rng, 0.04), { x: x + s * 0.4, y: 3.45, z: FRONT, rz: -s * 0.75 }));
    }
  }
  out.push(kit.place(kit.box(HALF * 2 + 0.6, 0.3, 0.34, P.timberDark, rng, 0.08, 1.2), { y: WALL + 0.02, z: FRONT }));
  // Hooks for the lanterns.
  BAY_X.forEach((x, i) => out.push(kit.place(kit.cylinder(0.018, 0.34, P.ink, rng, 5, 0.005), { x: x + LAMP_DX[i], y: 3.95, z: 0.55 })));
  return out;
}

/* ---------------------------------------------------------------- bay 1 */

function backpack(rng: kit.Rng): BufferGeometry[] {
  const out = [
    kit.place(kit.box(0.86, 0.98, 0.46, P.sky, rng, 0.2, 0.4), { y: 0.49 }),
    kit.place(kit.box(0.66, 0.44, 0.18, '#3E7699', rng, 0.08), { y: 0.32, z: 0.25 }),
    kit.place(kit.box(0.6, 0.035, 0.03, P.cream, rng, 0.012), { y: 0.48, z: 0.345 }),
    kit.place(kit.box(0.78, 0.035, 0.03, P.cream, rng, 0.012), { y: 0.72, z: 0.225 }),
    kit.place(kit.torus(0.16, 0.045, '#2C556F', rng, Math.PI), { y: 0.97 }),
    kit.place(kit.box(0.07, 0.12, 0.02, P.cream, rng, 0.01), { x: 0.22, y: 0.43, z: 0.36, rz: 0.2 }),
  ];
  for (const s of [-1, 1]) out.push(kit.place(kit.box(0.14, 0.6, 0.2, '#2C556F', rng, 0.07), { x: s * 0.46, y: 0.42, z: -0.02 }));
  return out;
}

function hoodie(rng: kit.Rng): BufferGeometry[] {
  const g = P.grey;
  const out = [
    kit.place(kit.box(0.96, 1.12, 0.26, g, rng, 0.12, 0.4), { y: -0.62 }),
    kit.place(kit.box(0.98, 0.14, 0.28, '#737C82', rng, 0.06), { y: -1.14 }),
    kit.place(kit.ball(0.34, g, rng, 2, 1.05), { y: -0.02, z: -0.02 }),
    kit.place(kit.ball(0.23, '#4E575D', rng, 2, 1.05), { y: -0.05, z: 0.15 }),
    kit.place(kit.box(0.58, 0.3, 0.07, '#7B858B', rng, 0.03), { y: -0.88, z: 0.13 }),
  ];
  for (const s of [-1, 1]) {
    out.push(
      kit.place(kit.box(0.3, 0.96, 0.24, g, rng, 0.11, 0.4), { x: s * 0.6, y: -0.66, rz: s * 0.24 }),
      kit.place(kit.box(0.3, 0.13, 0.25, '#737C82', rng, 0.05), { x: s * 0.73, y: -1.14, rz: s * 0.24 }),
      kit.tube([V(s * 0.09, -0.28, 0.14), V(s * 0.11, -0.45, 0.17), V(s * 0.1, -0.62, 0.16)], 0.018, P.cream, rng, 6),
    );
  }
  return out;
}

function bottle(rng: kit.Rng): BufferGeometry[] {
  return [
    kit.lathe([[0.001, 0], [0.17, 0], [0.2, 0.05], [0.2, 0.5], [0.17, 0.6], [0.09, 0.66], [0.09, 0.7], [0.001, 0.7]], 16, P.navy, rng),
    kit.place(kit.cylinder(0.11, 0.12, P.cream, rng, 14, 0.03), { y: 0.74 }),
    kit.place(kit.torus(0.075, 0.022, P.cream, rng), { y: 0.83 }),
    kit.place(kit.cylinder(0.205, 0.09, P.cream, rng, 16, 0.02), { y: 0.33 }),
  ];
}

function glove(rng: kit.Rng): BufferGeometry[] {
  const c = '#3F8062';
  const out = [
    kit.place(kit.box(0.36, 0.36, 0.14, c, rng, 0.07), { y: 0.3 }),
    kit.place(kit.box(0.4, 0.16, 0.17, P.cream, rng, 0.06), { y: 0.08 }),
    kit.place(kit.box(0.1, 0.3, 0.11, c, rng, 0.05), { x: 0.22, y: 0.36, rz: -0.7 }),
  ];
  [0.21, 0.27, 0.25, 0.19].forEach((h, i) => out.push(kit.place(kit.box(0.085, h, 0.11, c, rng, 0.042), { x: -0.135 + i * 0.09, y: 0.46 + h / 2 })));
  return out;
}

function umbrella(rng: kit.Rng): BufferGeometry[] {
  const out = [
    kit.lathe([[0.001, 0.32], [0.05, 0.4], [0.21, 1.25], [0.19, 1.34], [0.04, 1.5], [0.001, 1.52]], 8, P.barn, rng),
    kit.place(kit.cylinder(0.022, 0.3, P.timberDark, rng, 6), { y: 0.2 }),
    kit.place(kit.cylinder(0.028, 0.34, P.timberDark, rng, 6), { y: 1.66 }),
    kit.place(kit.torus(0.13, 0.042, P.timber, rng, Math.PI), { x: 0.13, y: 1.83 }),
    kit.place(kit.cylinder(0.092, 0.09, P.cream, rng, 10, 0.02), { y: 0.83 }),
  ];
  return out;
}

function keysOnTag(rng: kit.Rng): BufferGeometry[] {
  const out = [kit.place(kit.torus(0.17, 0.028, '#C9CFD3', rng), { y: -0.17 })];
  [-0.34, 0.06].forEach((a, i) => {
    const key = [
      kit.place(kit.torus(0.085, 0.035, i ? P.brass : '#C9CFD3', rng), { y: -0.4 }),
      kit.place(kit.box(0.065, 0.34, 0.045, i ? P.brass : '#C9CFD3', rng, 0.02), { y: -0.63 }),
      kit.place(kit.box(0.09, 0.06, 0.045, i ? P.brass : '#C9CFD3', rng, 0.02), { x: 0.06, y: -0.74 }),
      kit.place(kit.box(0.07, 0.05, 0.045, i ? P.brass : '#C9CFD3', rng, 0.02), { x: 0.05, y: -0.64 }),
    ];
    out.push(...kit.placeAll(kit.placeAll(key, { y: 0.34 }), { rz: a, y: -0.34, z: i * 0.05 }));
  });
  out.push(...kit.placeAll([
    kit.place(kit.box(0.27, 0.46, 0.07, P.pink, rng, 0.07), { y: -0.34 }),
    kit.place(kit.torus(0.04, 0.014, P.cream, rng), { y: -0.17, z: 0.04 }),
    kit.place(kit.box(0.16, 0.025, 0.01, P.white, rng, 0.004), { y: -0.36, z: 0.04 }),
    kit.place(kit.box(0.16, 0.025, 0.01, P.white, rng, 0.004), { y: -0.44, z: 0.04 }),
  ], { rz: 0.55, x: 0.06, y: -0.17, z: 0.09 }));
  return out;
}

/** The goods that stay put: shelves, counter, boxes, small things. */
function lostAndFound(rng: kit.Rng): BufferGeometry[] {
  const X = BAY_X[0];
  const out: BufferGeometry[] = [];
  const z = BACK + 0.55;
  const cx = X - 0.85;
  // Shelf unit.
  for (const s of [-1.55, 0, 1.55]) out.push(kit.place(kit.box(0.13, 3.0, 0.72, P.timberDark, rng, 0.04), { x: cx + s, y: FLOOR + 1.5, z }));
  const levels = [0.55, 1.55, 2.55];
  for (const y of levels) out.push(kit.place(kit.box(3.35, 0.13, 0.8, '#C98A55', rng, 0.045), { x: cx, y: FLOOR + y, z: z + 0.03 }));
  const on = (l: number) => FLOOR + levels[l] + 0.065;
  // A tag on the shelf edge under each find.
  for (const y of levels) {
    for (const s of [-1.05, -0.35, 0.45, 1.1]) {
      if (rng() < 0.7) out.push(kit.place(kit.box(0.2, 0.15, 0.025, rng() < 0.5 ? P.cream : '#E9D7B4', rng, 0.01), { x: cx + s, y: FLOOR + y - 0.09, z: z + 0.45, rz: (rng() - 0.5) * 0.35 }));
    }
  }
  // Boxes and baskets.
  const boxes: [number, number, number, number, string][] = [
    [-1.0, 0, 0.8, 0.55, '#B98B5C'], [0.75, 0, 0.62, 0.5, '#6D8F80'], [-1.05, 2, 0.7, 0.42, '#6D8F80'], [1.05, 2, 0.62, 0.5, '#B98B5C'], [0.35, 2, 0.45, 0.3, P.barn],
  ];
  for (const [s, l, w, h, c] of boxes) {
    out.push(kit.place(kit.box(w, h, 0.6, c, rng, 0.07), { x: cx + s, y: on(l) + h / 2, z }));
    out.push(kit.place(kit.box(w + 0.06, 0.09, 0.66, P.cream, rng, 0.03), { x: cx + s, y: on(l) + h + 0.03, z }));
  }
  // Books, a ball, a lunch tin, a cap.
  let bx = cx + 0.2;
  for (const c of [P.barn, P.navy, P.moss, P.cream, '#C26B45']) {
    const h = 0.42 + rng() * 0.18;
    out.push(kit.place(kit.box(0.13, h, 0.45, c, rng, 0.025), { x: bx, y: on(1) + h / 2, z, rz: bx > cx + 0.7 ? 0.14 : 0 }));
    bx += 0.15;
  }
  out.push(kit.place(kit.ball(0.27, P.white, rng, 2), { x: cx + 1.22, y: on(1) + 0.27, z }));
  for (let i = 0; i < 5; i++) out.push(kit.place(kit.ball(0.085, P.black, rng, 1, 0.9), { x: cx + 1.22 + Math.cos(i * 1.26) * 0.17, y: on(1) + 0.27 + Math.sin(i * 1.26) * 0.17, z: z + 0.175 }));
  out.push(kit.place(kit.ball(0.27, P.barn, rng, 2, 0.75), { x: cx - 0.2, y: on(2) + 0.12, z }));
  out.push(kit.place(kit.box(0.34, 0.07, 0.34, P.barn, rng, 0.03), { x: cx - 0.2, y: on(2) + 0.04, z: z + 0.28 }));
  out.push(kit.place(kit.box(0.62, 0.36, 0.45, P.pink, rng, 0.1), { x: cx + 0.02, y: on(0) + 0.18, z }));
  out.push(...kit.placeAll(glove(rng), { x: cx - 0.42, y: on(1), z: z + 0.22, rz: -0.08 }));

  // Peg rail for the hoodie.
  out.push(kit.place(kit.box(1.55, 0.2, 0.1, P.timberDark, rng, 0.04), { x: X - 3.02, y: 2.98, z: BACK + 0.18 }));
  out.push(kit.place(kit.cylinder(0.05, 0.3, P.brass, rng, 8), { x: X - 3.02, y: 2.96, z: BACK + 0.33, rx: Math.PI / 2 }));

  // Counter.
  const counterX = X - 1.3;
  out.push(...kit.placeAll(kit.plankWall(2.5, 0.92, 0.12, rng, '#B9784A', 0.31), { x: counterX, y: FLOOR, z: -0.62 }));
  out.push(kit.place(kit.box(2.45, 0.9, 0.55, P.timberDark, rng, 0.05), { x: counterX, y: FLOOR + 0.45, z: -0.96 }));
  out.push(kit.place(kit.box(2.75, 0.14, 0.95, P.cream, rng, 0.055), { x: counterX, y: FLOOR + 0.99, z: -0.85 }));
  // A claim form and pencil.
  out.push(kit.place(kit.box(0.46, 0.03, 0.58, P.white, rng, 0.012), { x: counterX + 0.95, y: FLOOR + 1.085, z: -0.7, ry: -0.25 }));
  out.push(kit.place(kit.cylinder(0.022, 0.46, P.barn, rng, 6, 0.005), { x: counterX + 1.0, y: FLOOR + 1.12, z: -0.66, rz: Math.PI / 2, ry: 0.7 }));
  // Key stand.
  out.push(kit.place(kit.cylinder(0.17, 0.09, P.timber, rng, 12), { x: counterX + 0.28, y: FLOOR + 1.1, z: -0.85 }));
  out.push(kit.place(kit.cylinder(0.035, 1.02, P.timber, rng, 8), { x: counterX + 0.28, y: FLOOR + 1.6, z: -0.95 }));
  out.push(kit.place(kit.box(0.05, 0.05, 0.3, P.timber, rng, 0.015), { x: counterX + 0.28, y: FLOOR + 2.08, z: -0.83 }));

  // Umbrella barrel.
  const ux = X - 3.15;
  out.push(kit.lathe([[0.001, 0], [0.33, 0], [0.4, 0.28], [0.4, 0.42], [0.35, 0.66], [0.3, 0.68], [0.28, 0.45]], 14, P.timber, rng).translate(ux, FLOOR, -0.15));
  for (const y of [0.15, 0.53]) out.push(kit.place(kit.torus(0.39, 0.03, P.ink, rng), { rx: Math.PI / 2, x: ux, y: FLOOR + y, z: -0.15 }));

  // Outside: a lost scarf over a crate, a pot and a stool.
  out.push(...kit.placeAll(kit.crate(0.85, 0.6, 0.7, rng), { x: X - 3.0, z: 2.0, ry: 0.35 }));
  out.push(
    kit.place(kit.box(0.34, 0.08, 0.82, P.barn, rng, 0.035), { x: X - 3.0, y: 0.66, z: 2.02, ry: 0.35 }),
    kit.place(kit.box(0.34, 0.44, 0.08, P.barn, rng, 0.035), { x: X - 2.86, y: 0.45, z: 2.42, ry: 0.35 }),
    kit.place(kit.box(0.35, 0.07, 0.09, P.cream, rng, 0.025), { x: X - 2.86, y: 0.33, z: 2.43, ry: 0.35 }),
    kit.place(kit.ball(0.27, P.sky, rng, 2), { x: X - 1.55, y: 0.27, z: 2.15 }),
    kit.place(kit.torus(0.272, 0.022, P.cream, rng), { x: X - 1.55, y: 0.27, z: 2.15, ry: 0.5 }),
  );
  // A pair of boots somebody left behind.
  for (const [dx, turn] of [[0, 0.25], [0.36, -0.15]]) {
    out.push(...kit.placeAll([
      kit.place(kit.box(0.27, 0.38, 0.26, P.timberDark, rng, 0.09), { y: 0.3 }),
      kit.place(kit.box(0.29, 0.2, 0.46, P.timberDark, rng, 0.09), { y: 0.11, z: 0.1 }),
      kit.place(kit.box(0.29, 0.07, 0.27, P.cream, rng, 0.025), { y: 0.48 }),
    ], { x: X - 0.75 + dx, z: 1.5, ry: turn }));
  }
  return out;
}

export function build(): Stop {
  const rng = kit.seeded(21);
  const rest = bays();
  const statics = [...shell(rng), ...roof(rng), ...lostAndFound(rng), ...rest.statics];

  // Ends of the terrace and the ground in front.
  for (const [dx, dy] of [[0, 0], [0.4, 0], [0.2, 0.34]]) statics.push(...kit.placeAll(kit.log(2.2, 0.2, rng), { x: 9.6, y: 0.2 + dy, z: 2.2 + dx }));
  statics.push(...kit.placeAll(kit.crate(0.9, 0.7, 0.8, rng), { x: -10.9, z: 2.4, ry: -0.3 }));
  statics.push(...kit.placeAll(kit.crate(0.6, 0.45, 0.55, rng, '#B98B5C'), { x: -10.85, y: 0.72, z: 2.4, ry: 0.2 }));
  statics.push(...kit.scatter(rng, 23, 3.2, 120, [[BAY_X[0] - 3, -0.5, 0.8], [BAY_X[0] - 3, 0.5, 0.8], [BAY_X[0] - 1.6, 0, 0.5], [9.8, 0.6, 1.4], [5.85, -0.1, 1.5]]).map((g) => g.translate(0, 0, 2.7)));

  const dynamics = new Group();
  const boards: Stop['boards'] = [];
  ['lost', 'moiety', 'give'].forEach((id, i) => {
    const lamp = kit.lantern(P.lamp, 1.05, { intensity: 5, distance: 9, view: `workshop:${id}` });
    lamp.position.set(BAY_X[i] + LAMP_DX[i], 3.52, 0.55);
    dynamics.add(lamp);
  });

  // Lost & Found hangs from the beam, to the right of the shelves.
  const hanging = kit.signBoard(2.7, 2.35, 0, kit.seeded(30));
  hanging.object.position.set(BAY_X[0] + 2.35, 2.2, 0.35);
  hanging.object.add(kit.mesh([-1.05, 1.05].map((x) => kit.place(kit.cylinder(0.025, 0.55, P.ink, undefined, 6, 0.008), { x, y: 1.5 }))));
  // Portrait: a sign on the grass below the shelves.
  // No posts: their foot stones would tip up in front of the leaning face.
  const standing = kit.signBoard(1.98, 1.51, 0, kit.seeded(31));
  standing.object.position.set(BAY_X[0] - 1.1, 0.88, 4.6);
  standing.object.rotation.x = -0.4;
  dynamics.add(hanging.object, standing.object);

  // A key painted on the counter sign while its words are away.
  const key = (scale: number) => {
    const ring: [number, number][] = [];
    for (let i = 0; i <= 16; i++) ring.push([-0.42 + Math.cos(i * 0.3927) * 0.3, Math.sin(i * 0.3927) * 0.3]);
    const m = mark([
      ...stroke(ring, 0.075, '#8F5A2E'),
      ...stroke([[-0.12, 0], [0.7, 0]], 0.075, '#8F5A2E'),
      ...stroke([[0.45, 0], [0.45, -0.25]], 0.07, '#8F5A2E'),
      ...stroke([[0.68, 0], [0.68, -0.3]], 0.07, '#8F5A2E'),
    ]);
    m.scale.setScalar(scale);
    m.position.z = 0.04;
    return m;
  };
  const keyMarks = [key(1.2), key(1)];
  hanging.object.add(keyMarks[0]);
  standing.object.add(keyMarks[1]);
  boards.push({
    element: '#bay-lost', anchor: hanging.anchor, object: hanging.object, width: 2.7, height: 2.35, cssWidth: 338,
    portrait: { anchor: standing.anchor, object: standing.object, width: 1.98, height: 1.51, cssWidth: 343 },
  });

  const title = kit.signBoard(4.6, 1.25, 0, kit.seeded(33));
  title.object.position.set(0, 6.55, -0.2);
  // Its posts stand on the roof.
  title.object.add(kit.mesh([-1.6, 1.6].map((x) => kit.place(kit.cylinder(0.09, 1.4, P.timberDark, undefined, 8, 0.03), { x, y: -1.1, z: -0.15 }))));
  // Portrait sees the whole length from far off, so it needs a bigger sign.
  const big = kit.signBoard(9.4, 2.6, 0, kit.seeded(34));
  big.object.position.set(0, 7.3, -0.1);
  big.object.add(kit.mesh([-3.4, 3.4].map((x) => kit.place(kit.cylinder(0.17, 2.0, P.timberDark, undefined, 8, 0.05), { x, y: -1.9, z: -0.2 }))));
  // Its shadow would fall on the roof behind, out of sight from so far.
  big.object.children[0].castShadow = false;
  dynamics.add(title.object, big.object, rest.dynamics);
  boards.push({
    element: '#workshop-title', anchor: title.anchor, object: title.object, width: 4.6, height: 1.25, cssWidth: 224,
    portrait: { anchor: big.anchor, object: big.object, width: 9.4, height: 2.6, cssWidth: 150 },
  });
  boards.push(...rest.boards);

  // Bay 1 finds that react.
  const X = BAY_X[0];
  const finds = new Group();
  const item = (list: BufferGeometry[], x: number, y: number, z: number, ry = 0, rz = 0): Mesh => {
    const m = kit.mesh(list);
    m.position.set(x, y, z);
    m.rotation.set(0, ry, rz);
    finds.add(m);
    return m;
  };
  const bag = item(backpack(kit.seeded(40)), X - 1.95, FLOOR + 1.06, -0.82, 0.22);
  const keys = item(keysOnTag(kit.seeded(41)), X - 1.02, FLOOR + 2.06, -0.68);
  keys.scale.setScalar(1.15);
  const coat = item(hoodie(kit.seeded(42)), X - 3.02, 2.92, BACK + 0.42);
  const flask = item(bottle(kit.seeded(43)), X - 0.55, FLOOR + 1.615, BACK + 0.7);
  const brolly = item(umbrella(kit.seeded(44)), X - 3.15, FLOOR - 0.08, -0.15, 0.3, -0.13);
  brolly.scale.setScalar(1.12);
  // The claim bell is lamp yellow: it marks the bay as something to open.
  const bell = new Mesh(kit.lathe([[0.001, 0.19], [0.06, 0.18], [0.14, 0.13], [0.18, 0.05], [0.21, 0]], 18, P.white), kit.lit(P.lamp));
  bell.position.set(X - 0.55, FLOOR + 1.12, -0.6);
  const bellBase = kit.mesh([
    kit.place(kit.cylinder(0.24, 0.06, P.ink, undefined, 18, 0.015), { y: -0.02 }),
    kit.place(kit.ball(0.04, P.ink, undefined, 1), { y: 0.22 }),
  ]);
  bell.add(bellBase, kit.glow(P.lamp, 0.9, 0.25));
  finds.add(bell);
  dynamics.add(finds);

  const base = [bag.position.y, flask.position.y];
  let hover = 0;
  let pending = false;
  let started = -10;
  let lastHover = -1;
  let view = '';

  return {
    id: 'workshop',
    statics,
    dynamics,
    boards,
    hotspots: [{
      object: finds,
      control: '#lost-button',
      onHover: (a) => { hover = a; },
      onActivate: () => { pending = true; },
    }, ...rest.hotspots],
    update(frame: Frame) {
      let changed = rest.update(frame);
      if (view !== frame.view) {
        view = frame.view;
        for (const k of keyMarks) k.visible = view.startsWith('workshop:') && view !== 'workshop:lost';
        changed = true;
      }
      if (pending) { started = frame.time; pending = false; }
      const t = frame.time - started;
      const live = !frame.reducedMotion && t >= 0 && t < 1.6;
      const hop = (delay: number) => (live && t > delay && t < delay + 0.45 ? Math.sin(((t - delay) / 0.45) * Math.PI) * 0.22 : 0);
      bag.position.y = base[0] + hop(0.05) + hover * 0.08;
      flask.position.y = base[1] + hop(0.2) + hover * 0.05;
      coat.rotation.z = live ? Math.sin(t * 9) * 0.07 * (1 - t / 1.6) : 0;
      keys.rotation.z = live ? Math.sin(t * 12) * 0.5 * (1 - t / 1.6) : hover * 0.18;
      brolly.rotation.z = -0.13 + (live ? Math.sin(t * 8) * 0.06 * (1 - t / 1.6) : 0);
      bell.scale.setScalar(1 + hover * 0.18 + hop(0));
      const moved = live || Math.abs(hover - lastHover) > 0.001;
      lastHover = hover;
      return moved || changed;
    },
  };
}
