/** The freestanding pegboard wall, its shingle roof, and the mess on the ground before it. */
import { BufferGeometry, Vector3 } from 'three';
import * as kit from '../kit.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

/** Bay centres along local X, one tool each. */
export const BAY = [-5.8, -2.9, 0, 2.9, 5.8];
/** Front face of the pegboard. */
export const BOARD_Z = -0.55;
export const HOOK_Y = 3.36;

function wall(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  // The board, in upright sheets, and its holes.
  for (let i = 0; i < 5; i++) out.push(kit.place(kit.box(2.88, 5.5, 0.24, i % 2 ? '#2B604F' : P.pineLight, rng, 0.05), { x: BAY[i], y: 3.25, z: BOARD_Z - 0.12 }));
  for (let x = -7.05; x <= 7.06; x += 0.47) {
    for (let y = 0.85; y <= 5.7; y += 0.47) {
      out.push(kit.place(kit.cylinder(0.045, 0.02, '#123029', undefined, 6, 0.006), { rx: Math.PI / 2, x, y, z: BOARD_Z + 0.002 }));
    }
  }
  for (const x of [-4.35, -1.45, 1.45, 4.35]) out.push(kit.place(kit.box(0.14, 5.5, 0.1, P.timber, rng, 0.04), { x, y: 3.25, z: BOARD_Z + 0.02 }));
  // Posts, sill and the header the title hangs on.
  for (const s of [-1, 1]) {
    out.push(kit.place(kit.box(0.34, 7.0, 0.42, P.timberDark, rng, 0.09), { x: s * 7.36, y: 3.5, z: BOARD_Z - 0.08 }));
    out.push(kit.place(kit.box(0.22, 2.4, 0.22, P.timberDark, rng, 0.06), { x: s * 7.36, y: 0.95, z: -1.45, rx: 0.5 }));
    out.push(kit.place(kit.rock(0.42, rng), { x: s * 7.36, y: 0.2, z: BOARD_Z }));
    out.push(kit.place(kit.rock(0.3, rng, P.rockLight), { x: s * 7.36, y: 0.12, z: -1.85 }));
  }
  out.push(kit.place(kit.box(15.0, 0.3, 0.42, P.timber, rng, 0.08), { y: 0.45, z: BOARD_Z - 0.1 }));
  out.push(kit.place(kit.box(15.0, 0.95, 0.3, P.timberDark, rng, 0.07), { y: 6.45, z: BOARD_Z - 0.1 }));
  // Small roof: two slopes of shingles.
  const ridge = V(0, 8.05, -0.75);
  for (const eave of [V(0, 7.08, 0.3), V(0, 7.08, -1.8)]) {
    const dz = ridge.z - eave.z;
    const dy = ridge.y - eave.y;
    const len = Math.hypot(dz, dy);
    const rx = -Math.atan2(dy, Math.abs(dz)) * Math.sign(dz);
    out.push(kit.place(kit.box(15.6, 0.1, len, P.timberDark, rng, 0.03), { rx, y: (ridge.y + eave.y) / 2 - 0.08, z: (ridge.z + eave.z) / 2 }));
    for (let r = 0; r < 4; r++) {
      const t = (r + 0.5) / 4;
      let x = -7.85 - (r % 2) * 0.3;
      while (x < 7.85) {
        const w = 0.55 + rng() * 0.22;
        const x0 = Math.max(x, -7.85);
        const x1 = Math.min(x + w, 7.85);
        if (x1 - x0 > 0.1) {
          const s = kit.box(x1 - x0 - 0.03, 0.09, len / 4 + 0.1, rng() < 0.2 ? '#9C3428' : P.barn, rng, 0.04, 1.4);
          out.push(kit.place(kit.place(s, { rx: 0.09 * Math.sign(dz) }), { rx, x: (x0 + x1) / 2, y: eave.y + dy * t + 0.04, z: eave.z + dz * t }));
        }
        x += w;
      }
    }
  }
  out.push(kit.place(kit.cylinder(0.13, 15.9, P.timber, rng, 10, 0.04), { rz: Math.PI / 2, y: 8.1, z: -0.75 }));
  out.push(kit.place(kit.box(15.7, 0.16, 0.1, P.cream, rng, 0.04), { y: 7.03, z: 0.33 }));
  // Hooks: two for each tag, and one peg above for each tool.
  for (const x of BAY) {
    for (const s of [-1, 1]) {
      out.push(kit.place(kit.cylinder(0.04, 0.4, P.brass, rng, 7, 0.01), { rx: Math.PI / 2, x: x + s * 0.45, y: HOOK_Y, z: BOARD_Z + 0.2 }));
      out.push(kit.place(kit.ball(0.065, P.brass, rng, 1), { x: x + s * 0.45, y: HOOK_Y, z: BOARD_Z + 0.41 }));
    }
    out.push(kit.place(kit.cylinder(0.05, 0.34, P.brass, rng, 8, 0.012), { rx: Math.PI / 2, x, y: 5.55, z: BOARD_Z + 0.17 }));
  }
  return out;
}

function sawhorse(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [kit.place(kit.box(2.1, 0.18, 0.24, P.timber, rng, 0.06), { y: 0.78 })];
  for (const x of [-0.8, 0.8]) {
    for (const s of [-1, 1]) out.push(kit.place(kit.box(0.12, 0.88, 0.12, P.timberDark, rng, 0.04), { x, y: 0.4, z: s * 0.2, rx: -s * 0.4 }));
    out.push(kit.place(kit.box(0.1, 0.09, 0.5, P.timberDark, rng, 0.03), { x, y: 0.32 }));
  }
  // A plank being cut, and the saw left on it.
  out.push(kit.place(kit.box(1.7, 0.09, 0.42, '#D9AE78', rng, 0.03), { x: -0.35, y: 0.92, ry: 0.08 }));
  out.push(kit.place(kit.box(0.7, 0.025, 0.26, P.rockLight, rng, 0.008), { x: 0.05, y: 0.98, z: 0.02, ry: -0.25 }));
  out.push(kit.place(kit.torus(0.13, 0.045, P.barn, rng, Math.PI * 2, 12), { rx: Math.PI / 2, x: 0.47, y: 1.0, z: 0.12 }));
  return out;
}

/** A paint tin with its colour run down the side. */
function tin(hex: string, rng: kit.Rng, open: boolean): BufferGeometry[] {
  const out = [
    kit.place(kit.cylinder(0.26, 0.44, '#B8C2C6', rng, 16, 0.03), { y: 0.22 }),
    kit.place(kit.torus(0.262, 0.018, P.rockLight, rng), { rx: Math.PI / 2, y: 0.42 }),
    kit.place(kit.cylinder(0.235, 0.04, open ? hex : '#8E979C', rng, 16, 0.012), { y: 0.45 }),
    kit.place(kit.cylinder(0.268, 0.16, hex, rng, 16, 0.01), { y: 0.21 }),
    kit.place(kit.torus(0.25, 0.012, P.ink, rng, Math.PI, 16), { y: 0.3, rz: Math.PI, z: 0.05 }),
  ];
  for (const [a, len] of [[0.2, 0.17], [0.65, 0.1], [-0.35, 0.23]]) {
    out.push(kit.place(kit.cylinder(0.032, len, hex, rng, 7, 0.02), { x: Math.sin(a) * 0.26, y: 0.44 - len / 2, z: Math.cos(a) * 0.26 }));
  }
  return out;
}

function broom(rng: kit.Rng): BufferGeometry[] {
  const out = [
    kit.tube([V(0, 0.55, 0), V(0, 2.9, -0.55)], 0.055, P.timber, rng, 3),
    kit.place(kit.cylinder(0.16, 0.14, P.barn, rng, 12, 0.04), { y: 0.55 }),
    kit.place(kit.cylinder(0.33, 0.45, '#C9A15B', rng, 12, 0.05, 0.15), { y: 0.27 }),
  ];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    out.push(kit.place(kit.cylinder(0.025, 0.3, '#D9B46A', rng, 5, 0.006), { x: Math.cos(a) * 0.3, y: 0.14, z: Math.sin(a) * 0.3, rz: Math.cos(a) * 0.3, rx: -Math.sin(a) * 0.3 }));
  }
  return out;
}

export function* toolsProps(width: number, depth: number): Generator<void, BufferGeometry[]> {
  const rng = kit.seeded(302);
  const out: BufferGeometry[] = [...wall(rng)];
  yield;
  out.push(...kit.placeAll(sawhorse(rng), { x: -4.5, z: 2.5, ry: 0.12 }));
  out.push(...kit.placeAll(tin(P.barn, rng, true), { x: -1.75, z: 1.6 }));
  out.push(...kit.placeAll(tin(P.sky, rng, false), { x: -1.15, z: 2.05, ry: 0.6 }));
  out.push(...kit.placeAll(tin('#D9788F', rng, false), { x: -1.55, y: 0, z: 2.55, ry: 1.2, s: 0.82 }));
  // A brush across the open tin.
  out.push(
    kit.place(kit.box(0.6, 0.05, 0.08, P.timber, rng, 0.02), { x: -1.62, y: 0.5, z: 1.62, ry: 0.4 }),
    kit.place(kit.box(0.2, 0.07, 0.15, P.barn, rng, 0.025), { x: -1.97, y: 0.5, z: 1.77, ry: 0.4 }),
  );
  out.push(...kit.placeAll(broom(rng), { x: 7.78, z: 0.3 }));

  // Stool with a tape roll, and a stack of offcuts.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    out.push(kit.tube([V(1.9 + Math.cos(a) * 0.38, 0, 2.5 + Math.sin(a) * 0.38), V(1.9 + Math.cos(a) * 0.2, 0.66, 2.5 + Math.sin(a) * 0.2)], 0.06, P.timberDark, rng, 2));
  }
  out.push(kit.place(kit.cylinder(0.42, 0.13, P.timber, rng, 16, 0.05), { x: 1.9, y: 0.71, z: 2.5 }));
  out.push(kit.place(kit.torus(0.15, 0.065, '#C9A15B', rng, Math.PI * 2, 14), { rx: Math.PI / 2, x: 1.82, y: 0.84, z: 2.46 }));
  for (let i = 0; i < 4; i++) out.push(kit.place(kit.box(1.5 - i * 0.18, 0.13, 0.4, i % 2 ? '#B9784A' : '#D9AE78', rng, 0.04), { x: 4.6 + rng() * 0.2, y: 0.07 + i * 0.135, z: 2.3, ry: (rng() - 0.5) * 0.3 }));
  // A small toolbox.
  out.push(
    kit.place(kit.box(0.95, 0.42, 0.48, P.barn, rng, 0.08), { x: 6.3, y: 0.22, z: 1.6, ry: -0.3 }),
    kit.place(kit.box(0.99, 0.1, 0.52, '#8C3226', rng, 0.04), { x: 6.3, y: 0.48, z: 1.6, ry: -0.3 }),
    kit.place(kit.torus(0.24, 0.035, P.ink, rng, Math.PI, 14), { x: 6.3, y: 0.52, z: 1.6, ry: -0.3 }),
  );
  // Wood shavings and sawdust under the sawhorse.
  for (let i = 0; i < 46; i++) {
    const near = i < 30;
    const x = near ? -4.3 + (rng() - 0.5) * 3 : (rng() - 0.5) * 13;
    const z = near ? 2.7 + (rng() - 0.5) * 1.7 : 1.4 + rng() * 2.6;
    out.push(kit.place(kit.torus(0.07 + rng() * 0.05, 0.02, rng() < 0.5 ? '#E2BC85' : '#D9AE78', rng, 3.5 + rng() * 2.2, 10), { x, y: 0.06, z, rx: 0.4 + rng() * 1.2, ry: rng() * 6 }));
  }
  out.push(...kit.placeAll(kit.pine(2.9, 1, rng, 9), { x: -7.0, z: -3.2 }), ...kit.placeAll(kit.pine(2.3, 2, rng, 9), { x: 7.0, z: -3.3 }));
  out.push(...kit.scatter(rng, width - 1, depth - 1, 130, [[-4.5, 2.5, 1.5], [-1.5, 2.0, 1.1], [1.9, 2.5, 0.7], [4.6, 2.3, 1.1], [6.3, 1.6, 0.8], [7.8, 0.3, 0.6]]));
  return out;
}
