/** Everything that stands still in and around the cabin, and the cat. */
import { BufferGeometry, Vector3 } from 'three';
import * as kit from '../kit.ts';
import { slab, stroke } from './cabin-shapes.ts';
import { FLOOR } from './cabin-shell.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

export const DESK = { x: 2.75, y: 0.86, z: -2.25 };

function books(rng: kit.Rng, x: number, y: number, z: number, width: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  let at = x - width / 2;
  const colors = [P.barn, P.navy, P.moss, P.cream, '#C26B45', P.sky];
  while (at < x + width / 2 - 0.1) {
    const w = 0.08 + rng() * 0.07;
    const h = 0.36 + rng() * 0.2;
    out.push(kit.place(kit.box(w, h, 0.36, colors[Math.floor(rng() * colors.length)], rng, 0.022), { x: at + w / 2, y: y + h / 2, z }));
    at += w + 0.015;
  }
  return out;
}

function bookshelf(rng: kit.Rng): BufferGeometry[] {
  const x = -6.14;
  const z = -2.66;
  const out: BufferGeometry[] = [];
  for (const s of [-0.38, 0.38]) out.push(kit.place(kit.box(0.11, 3.3, 0.55, P.timberDark, rng, 0.04), { x: x + s, y: FLOOR + 1.65, z }));
  [0.1, 0.9, 1.7, 2.5, 3.25].forEach((y, i) => {
    out.push(kit.place(kit.box(0.86, 0.11, 0.6, '#C98A55', rng, 0.04), { x, y: FLOOR + y, z }));
    if (i < 4) out.push(...books(rng, x, FLOOR + y + 0.055, z + 0.04, i === 2 ? 0.42 : 0.66));
  });
  out.push(kit.place(kit.ball(0.14, P.brass, rng, 2), { x: x + 0.2, y: FLOOR + 1.9, z: z + 0.06 }));
  out.push(...kit.placeAll(kit.bush(0.22, rng, P.moss), { x: x - 0.05, y: FLOOR + 3.55, z }));
  out.push(kit.place(kit.cylinder(0.18, 0.28, P.barn, rng, 10, 0.05, 0.22), { x: x - 0.05, y: FLOOR + 3.44, z }));
  return out;
}

function desk(rng: kit.Rng): BufferGeometry[] {
  const { x, y, z } = DESK;
  const out: BufferGeometry[] = [kit.place(kit.box(2.3, 0.13, 0.95, '#C98A55', rng, 0.05), { x, y, z })];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) out.push(kit.place(kit.box(0.13, y - FLOOR - 0.04, 0.13, P.timberDark, rng, 0.045), { x: x + sx * 1.0, y: (y + FLOOR) / 2 - 0.04, z: z + sz * 0.36 }));
  }
  out.push(kit.place(kit.box(0.6, 0.32, 0.8, P.timber, rng, 0.05), { x: x + 0.72, y: y - 0.23, z }));
  out.push(kit.place(kit.ball(0.05, P.brass, rng, 1), { x: x + 0.72, y: y - 0.23, z: z + 0.43 }));
  // Chunky monitor; the plain blue screen is added by the stop.
  const m = x - 0.2;
  out.push(
    kit.place(kit.box(0.34, 0.06, 0.3, '#D9CBA8', rng, 0.025), { x: m, y: y + 0.095, z: z - 0.08 }),
    kit.place(kit.box(0.14, 0.12, 0.14, '#C9BB98', rng, 0.03), { x: m, y: y + 0.17, z: z - 0.1 }),
    kit.place(slab(0.98, 0.7, 0.42, 0.1, '#E4D7B5', rng), { x: m, y: y + 0.56, z: z - 0.1 }),
    kit.place(kit.box(0.7, 0.07, 0.25, '#D9CBA8', rng, 0.025), { x: m, y: y + 0.1, z: z + 0.28 }),
    kit.place(kit.box(0.1, 0.06, 0.15, '#D9CBA8', rng, 0.03), { x: m + 0.5, y: y + 0.095, z: z + 0.3 }),
  );
  for (let i = 0; i < 9; i++) out.push(kit.place(kit.box(0.05, 0.02, 0.14, P.grey, rng, 0.008), { x: m - 0.28 + i * 0.07, y: y + 0.142, z: z + 0.28 }));
  // Papers, mug, pencil pot.
  for (let i = 0; i < 4; i++) out.push(kit.place(kit.box(0.42, 0.016, 0.54, i % 2 ? P.white : P.cream, rng, 0.006), { x: x - 0.9, y: y + 0.075 + i * 0.017, z: z + 0.05, ry: (rng() - 0.5) * 0.4 }));
  out.push(kit.place(kit.cylinder(0.1, 0.22, P.barn, rng, 12, 0.03), { x: x + 0.55, y: y + 0.17, z: z + 0.18 }));
  out.push(kit.place(kit.torus(0.06, 0.02, P.barn, rng), { x: x + 0.66, y: y + 0.17, z: z + 0.18 }));
  out.push(kit.place(kit.cylinder(0.09, 0.2, P.navy, rng, 10, 0.02), { x: x + 0.85, y: y + 0.16, z: z - 0.2 }));
  for (let i = 0; i < 3; i++) out.push(kit.place(kit.cylinder(0.014, 0.3, [P.barn, P.moss, P.cream][i], rng, 5, 0.003), { x: x + 0.82 + i * 0.035, y: y + 0.34, z: z - 0.2, rz: (i - 1) * 0.22 }));
  // Stool pulled out.
  out.push(kit.place(kit.cylinder(0.33, 0.13, P.barn, rng, 14, 0.05), { x: x + 0.45, y: 0.82, z: -1.25 }));
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + 0.6;
    out.push(kit.place(kit.cylinder(0.045, 0.56, P.timberDark, rng, 7, 0.015), { x: x + 0.45 + Math.cos(a) * 0.2, y: 0.5, z: -1.25 + Math.sin(a) * 0.2 }));
  }
  // Waste basket with crumpled ideas.
  out.push(kit.place(kit.cylinder(0.2, 0.4, P.timber, rng, 10, 0.03, 0.26), { x: x - 1.45, y: FLOOR + 0.2, z: -1.9 }));
  for (let i = 0; i < 4; i++) out.push(kit.place(kit.rock(0.09, rng, P.white), { x: x - 1.45 + (rng() - 0.5) * 0.3, y: FLOOR + 0.4 + rng() * 0.08, z: -1.9 + (rng() - 0.5) * 0.2 }));
  return out;
}

function floorThings(rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  // Oval rug: stacked thin discs.
  for (const [r, c, y] of [[1, P.barn, 0], [0.82, P.cream, 0.008], [0.72, P.navy, 0.016], [0.36, P.cream, 0.024]] as const) {
    const disc = kit.cylinder(1.9 * r, 0.04, c, rng, 36, 0.015);
    disc.scale(1, 1, 0.5);
    out.push(kit.place(disc, { x: -0.6, y: FLOOR + 0.02 + y, z: -1.15 }));
  }
  // The cat's cushion.
  const cushion = kit.ball(0.6, P.navy, rng, 3, 0.3);
  out.push(kit.place(cushion, { x: -0.55, y: FLOOR + 0.18, z: -1.55 }));
  // Floor lamp in the right corner.
  out.push(
    kit.place(kit.cylinder(0.24, 0.08, P.ink, rng, 14, 0.03), { x: 6.55, y: FLOOR + 0.04, z: -2.5 }),
    kit.place(kit.cylinder(0.04, 2.0, P.brass, rng, 8, 0.01), { x: 6.55, y: FLOOR + 1.0, z: -2.5 }),
    kit.place(kit.cylinder(0.28, 0.4, '#D99A55', rng, 14, 0.04, 0.17), { x: 6.55, y: FLOOR + 2.15, z: -2.5 }),
  );
  // Paper piles by the desk.
  for (let i = 0; i < 9; i++) out.push(kit.place(kit.box(0.55, 0.05, 0.42, i % 3 ? P.cream : '#E2D2AC', rng, 0.015), { x: 4.7 + (rng() - 0.5) * 0.08, y: FLOOR + 0.03 + i * 0.052, z: -2.3, ry: (rng() - 0.5) * 0.35 }));
  out.push(kit.place(kit.box(0.5, 0.11, 0.38, P.barn, rng, 0.03), { x: 4.7, y: FLOOR + 0.54, z: -2.3, ry: 0.2 }));
  // Stacked firewood by the right post, ends to the camera.
  [[0, 5], [1, 4], [2, 3]].forEach(([row, n]) => {
    for (let i = 0; i < n; i++) {
      out.push(...kit.placeAll(kit.log(1.1, 0.17, rng, rng() < 0.5 ? P.timber : P.timberDark), { ry: Math.PI / 2, x: 4.9 + i * 0.35 + row * 0.175, y: FLOOR + 0.17 + row * 0.29, z: -0.15 }));
    }
  });
  // Chopping stump with an axe.
  out.push(kit.place(kit.cylinder(0.38, 0.55, P.timberDark, rng, 11, 0.06), { x: 6.0, y: 0.27, z: 1.9 }));
  out.push(kit.place(kit.cylinder(0.3, 0.03, '#D9AE78', rng, 11, 0.01), { x: 6.0, y: 0.56, z: 1.9 }));
  out.push(kit.place(kit.box(0.09, 0.85, 0.09, P.timber, rng, 0.03), { x: 6.23, y: 0.92, z: 1.9, rz: -0.55 }));
  out.push(kit.place(kit.box(0.34, 0.24, 0.1, P.grey, rng, 0.035), { x: 6.02, y: 0.66, z: 1.9, rz: -0.55 }));
  // Boots left at the step.
  for (const [dx, turn] of [[0, 0.3], [0.4, -0.1]]) {
    out.push(...kit.placeAll([
      kit.place(kit.box(0.29, 0.42, 0.28, P.timberDark, rng, 0.1), { y: 0.32 }),
      kit.place(kit.box(0.31, 0.21, 0.5, P.timberDark, rng, 0.1), { y: 0.11, z: 0.11 }),
      kit.place(kit.box(0.31, 0.08, 0.29, P.cream, rng, 0.03), { y: 0.53 }),
    ], { x: -5.4 + dx, y: FLOOR, z: 0.3, ry: turn }));
  }
  // Watering can and pots.
  out.push(kit.place(kit.cylinder(0.26, 0.4, P.sky, rng, 14, 0.06), { x: -6.0, y: 0.2, z: 1.7 }));
  out.push(kit.tube([V(-5.78, 0.22, 1.7), V(-5.55, 0.42, 1.7), V(-5.4, 0.52, 1.7)], 0.045, P.sky, rng, 6));
  out.push(kit.place(kit.torus(0.17, 0.035, P.sky, rng, Math.PI), { x: -6.05, y: 0.4, z: 1.7 }));
  for (const [x, z, s] of [[-4.5, 1.55, 1], [-4.05, 1.75, 0.7]]) {
    out.push(kit.place(kit.cylinder(0.2 * s, 0.34 * s, P.barn, rng, 10, 0.04, 0.26 * s), { x, y: 0.17 * s, z }));
    out.push(...kit.placeAll(kit.bush(0.22 * s, rng, P.moss), { x, y: 0.3 * s, z }));
  }
  return out;
}

/** Chalk tray, frame and the little brass cups under the five step marks. */
function chalkFrame(rng: kit.Rng, x: number, y: number, z: number, w: number, h: number, marks: number[]): BufferGeometry[] {
  const t = 0.18;
  const out = [
    kit.place(kit.box(w + t * 2, t, 0.24, P.timber, rng), { x, y: y + h / 2 + t / 2, z }),
    kit.place(kit.box(w + t * 2, t, 0.24, P.timber, rng), { x, y: y - h / 2 - t / 2, z }),
    kit.place(kit.box(t, h, 0.24, P.timber, rng), { x: x - w / 2 - t / 2, y, z }),
    kit.place(kit.box(t, h, 0.24, P.timber, rng), { x: x + w / 2 + t / 2, y, z }),
    kit.place(kit.box(w + 0.1, 0.11, 0.55, '#C98A55', rng, 0.045), { x, y: y - h / 2 - t - 0.04, z: z + 0.2 }),
  ];
  for (const dx of [-1, 1]) {
    for (const dy of [-1, 1]) out.push(kit.place(kit.ball(0.07, P.brass, rng, 1), { x: x + dx * (w / 2 + t / 2), y: y + dy * (h / 2 + t / 2), z: z + 0.13 }));
  }
  const top = y - h / 2 - t + 0.015;
  marks.forEach((mx, i) => {
    out.push(kit.place(kit.cylinder(0.13, 0.08, P.brass, rng, 12, 0.02, 0.16), { x: mx, y: top + 0.04, z: z + 0.3 }));
    // One to five dots on the tray edge, so the order reads.
    for (let d = 0; d <= i; d++) out.push(kit.place(kit.ball(0.028, P.white, rng, 0), { x: mx + (d - i / 2) * 0.075, y: top - 0.055, z: z + 0.485 }));
  });
  // Chalk sticks and a duster.
  for (let i = 0; i < 3; i++) out.push(kit.place(kit.cylinder(0.028, 0.2, [P.white, P.sky, P.white][i], rng, 6, 0.008), { x: x - w / 2 + 0.2 + i * 0.09, y: top + 0.028, z: z + 0.34 + i * 0.04, rz: Math.PI / 2, ry: 0.5 * i }));
  out.push(kit.place(kit.box(0.34, 0.14, 0.17, P.timberDark, rng, 0.05), { x: x + w / 2 - 0.2, y: top + 0.07, z: z + 0.3 }));
  return out;
}

export function props(rng: kit.Rng, board: { x: number; y: number; z: number; w: number; h: number }, marks: number[]): BufferGeometry[] {
  const out = [
    ...chalkFrame(rng, board.x, board.y, board.z, board.w, board.h, marks),
    ...bookshelf(rng), ...desk(rng), ...floorThings(rng),
  ];
  // A wall clock in the gap above the posters.
  const cx = 2.83;
  const cy = 4.92;
  out.push(
    kit.place(kit.cylinder(0.36, 0.12, P.timberDark, rng, 24, 0.04), { rx: Math.PI / 2, x: cx, y: cy, z: -2.93 }),
    kit.place(kit.cylinder(0.28, 0.04, P.cream, rng, 24, 0.01), { rx: Math.PI / 2, x: cx, y: cy, z: -2.86 }),
    ...stroke([[cx, cy + 0.19], [cx, cy], [cx + 0.13, cy]], 0.018, P.ink, -2.82),
  );
  return out;
}

/** A ginger cat asleep, curled, base on the origin. */
export function cat(rng: kit.Rng): BufferGeometry[] {
  const fur = '#D68C45';
  const dark = '#A9622C';
  const body = kit.ball(0.4, fur, rng, 3, 0.62);
  body.scale(1.2, 1, 0.95);
  const out = [kit.place(body, { y: 0.25 })];
  for (const x of [-0.1, 0.08, 0.25]) out.push(kit.place(kit.torus(0.245, 0.028, dark, rng, Math.PI), { ry: Math.PI / 2, x, y: 0.25 }));
  out.push(kit.place(kit.ball(0.23, fur, rng, 2, 0.9), { x: -0.42, y: 0.25, z: 0.2 }));
  for (const s of [-1, 1]) {
    out.push(kit.place(kit.lathe([[0.001, 0], [0.09, 0], [0.001, 0.15]], 6, dark, rng), { x: -0.42 + s * 0.13, y: 0.39, z: 0.2, rz: -s * 0.35 }));
    out.push(...stroke([[-0.42 + s * 0.14, 0.27], [-0.42 + s * 0.09, 0.245], [-0.42 + s * 0.04, 0.27]], 0.012, P.ink, 0.415));
  }
  out.push(kit.place(kit.ball(0.028, P.pink, rng, 0), { x: -0.42, y: 0.2, z: 0.43 }));
  out.push(kit.tube([V(0.43, 0.2, 0), V(0.42, 0.12, 0.32), V(0.1, 0.1, 0.45), V(-0.18, 0.1, 0.42)], 0.075, fur, rng, 14));
  out.push(kit.place(kit.ball(0.085, P.cream, rng, 1), { x: -0.18, y: 0.1, z: 0.42 }));
  return out;
}
