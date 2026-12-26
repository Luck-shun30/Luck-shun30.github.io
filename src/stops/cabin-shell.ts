/** The log cabin itself: footing, floor, log walls, shingled roof and chimney. */
import { BufferGeometry, Vector3 } from 'three';
import * as kit from '../kit.ts';

const P = kit.P;
export const FLOOR = 0.24;
/** Inside face of the back wall. */
export const WALL_Z = -2.98;
export const CHIMNEY = new Vector3(5.3, 7.75, -2.9);

const HALF = 6.8;
const BACK = -3.2;
const FRONT = -0.7;
const R = 0.21;
const COURSES = 14;
const LOGS = ['#9A5A36', '#8C5031', '#A4633C'];

export function shell(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const wood = () => LOGS[Math.floor(rng() * LOGS.length)];

  // Stone footing, floorboards and a step.
  out.push(kit.place(kit.box(HALF * 2 + 0.5, 0.14, 4.5, P.rock, rng, 0.05, 0.8), { y: 0.07, z: -1.45 }));
  for (let x = -HALF + 0.3; x < HALF; x += 0.6) {
    out.push(kit.place(kit.box(0.575, 0.12, 4.2, rng() < 0.5 ? '#B06C42' : '#9C5A37', rng, 0.035, 0.7), { x, y: 0.18, z: -1.35 }));
  }
  for (let x = -HALF + 0.55; x < HALF; x += 1.23) {
    out.push(kit.place(kit.box(1.14, 0.26, 0.4, rng() < 0.5 ? P.rock : P.rockLight, rng, 0.12), { x, y: 0.1, z: 0.85 }));
  }

  // Walls: whole logs, notched so their ends stick out at the corners.
  for (let i = 0; i < COURSES; i++) {
    const y = FLOOR + R * 0.9 + i * 0.395;
    out.push(...kit.placeAll(kit.log(HALF * 2 + 0.75, R + rng() * 0.012, rng, wood()), { y, z: BACK }));
    const depth = FRONT - BACK;
    // The side walls stop a course short, under the slope of the roof.
    for (const s of i < COURSES - 1 ? [-1, 1] : []) {
      out.push(...kit.placeAll(kit.log(depth + 0.65, R, rng, wood()), { ry: Math.PI / 2, x: s * HALF, y: y + 0.19, z: BACK + depth / 2 }));
    }
  }
  // Front posts and the beam they carry.
  for (const s of [-1, 1]) {
    out.push(kit.place(kit.cylinder(0.24, 5.2, P.timberDark, rng, 10, 0.08), { x: s * HALF, y: 2.75, z: FRONT + 0.1 }));
    out.push(kit.place(kit.box(0.62, 0.24, 0.62, P.rockLight, rng, 0.09), { x: s * HALF, y: 0.3, z: FRONT + 0.1 }));
    out.push(kit.place(kit.box(0.14, 1.0, 0.14, P.timberDark, rng, 0.05), { x: s * (HALF - 0.38), y: 4.95, z: FRONT + 0.1, rz: -s * 0.75 }));
  }
  out.push(kit.place(kit.cylinder(0.2, HALF * 2 + 0.9, P.timberDark, rng, 10, 0.06), { rz: Math.PI / 2, y: 5.45, z: FRONT + 0.05 }));

  // Gables.
  const ridge = new Vector3(0, 7.15, -2.05);
  for (let i = 0; i < 4; i++) {
    const y = 5.5 + i * 0.38;
    const len = 2.6 * (1 - (i + 0.3) / 4.4);
    for (const s of [-1, 1]) out.push(...kit.placeAll(kit.log(len, R, rng, wood()), { ry: Math.PI / 2, x: s * HALF, y, z: ridge.z }));
  }

  // Roof: two slopes of lapped shingles.
  for (const eave of [new Vector3(0, 5.55, -0.25), new Vector3(0, 5.3, -3.85)]) {
    const dz = ridge.z - eave.z;
    const dy = ridge.y - eave.y;
    const len = Math.hypot(dz, dy);
    const rx = -Math.atan2(dy, Math.abs(dz)) * Math.sign(dz);
    const mid = { y: (ridge.y + eave.y) / 2, z: (ridge.z + eave.z) / 2 };
    out.push(kit.place(kit.box(HALF * 2 + 1.1, 0.12, len, P.timberDark, rng, 0.04, 1.2), { rx, y: mid.y - 0.09, z: mid.z }));
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      const t = (r + 0.5) / rows;
      let x = -HALF - 0.65 - (r % 2) * 0.35;
      while (x < HALF + 0.65) {
        const w = 0.66 + rng() * 0.3;
        const x0 = Math.max(x, -HALF - 0.65);
        const x1 = Math.min(x + w, HALF + 0.65);
        if (x1 - x0 > 0.1) {
          const shingle = kit.box(x1 - x0 - 0.03, 0.11, len / rows + 0.14, rng() < 0.25 ? P.pineLight : '#2A5E4C', rng, 0.045, 1.4);
          out.push(kit.place(kit.place(shingle, { rx: 0.09 * Math.sign(dz) }), { rx, x: (x0 + x1) / 2, y: eave.y + dy * t + 0.04, z: eave.z + dz * t }));
        }
        x += w;
      }
    }
  }
  out.push(kit.place(kit.cylinder(0.17, HALF * 2 + 1.4, P.timber, rng, 10, 0.05), { rz: Math.PI / 2, y: 7.22, z: ridge.z }));

  // Stone chimney up the back slope.
  for (let i = 0; i < 7; i++) {
    for (const s of [-1, 1]) {
      out.push(kit.place(kit.box(0.46, 0.33, 0.74, rng() < 0.5 ? P.rock : P.rockLight, rng, 0.1), {
        x: CHIMNEY.x + s * 0.23 + (i % 2) * 0.05, y: 5.45 + i * 0.32, z: CHIMNEY.z,
      }));
    }
  }
  out.push(kit.place(kit.box(1.16, 0.18, 0.96, P.rockLight, rng, 0.07), { x: CHIMNEY.x, y: 7.66, z: CHIMNEY.z }));
  out.push(kit.place(kit.cylinder(0.2, 0.12, P.ink, rng, 10, 0.03), { x: CHIMNEY.x, y: 7.77, z: CHIMNEY.z }));
  return out;
}
