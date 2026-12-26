/**
 * A rock ledge over the valley, with the sunrise behind it: a trail signpost with
 * two swinging arms, the trophy plinth, and eight split boulders in two loose groups.
 * Everything is laid out facing +Z, the camera's side.
 */
import { BufferGeometry, Group, Object3D, Shape, Vector3 } from 'three';
import * as kit from '../kit.ts';
import { FIVES_X, FOURS_X, PLINTH_X, POST_X, STONES_X } from '../views/lookout.ts';
import type { Frame, Stop } from '../types.ts';
import { Faces, frame, slab } from './lookout-parts.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

const ARM_W = 4.1;
const ARM_H = 1.56;
/** How far an arm is turned away before it swings to face you. */
const REST = 0.2;
const STONE = '#C6CCC6';

/** Faces of the stones, left to right: fives, then fours. */
const FIVES = ['ap-statistics', 'ap-macroeconomics', 'ap-microeconomics', 'ap-english-language'];
const FOURS = ['ap-calculus-bc', 'ap-physics-1', 'ap-computer-science-a', 'ap-biology'];

/* ---------------------------------------------------------------- stones */

interface Set_ { object: Group; anchors: Map<string, Object3D>; title: Object3D; glints: Vector3[] }

type Outline = [number, number][];

/** Eight different rocks, each wide and low: x from the middle, y up from the ground. */
const BOULDERS: Outline[] = [
  // A lopsided hump, high on the left.
  [[-1.0, 0], [-1.04, 0.62], [-0.84, 1.2], [-0.38, 1.6], [0.12, 1.47], [0.62, 1.16], [1.02, 0.66], [0.94, 0]],
  // Table-topped, with one chipped corner.
  [[-0.9, 0], [-1.04, 0.5], [-0.94, 1.3], [-0.72, 1.46], [0.5, 1.5], [0.66, 1.3], [0.98, 1.24], [1.04, 0.3], [0.88, 0]],
  // A wedge rising to a point on the right.
  [[-1.02, 0], [-1.06, 0.6], [-0.86, 1.04], [-0.1, 1.34], [0.66, 1.68], [0.9, 1.4], [1.02, 0.5], [0.9, 0]],
  // Two shoulders and a saddle.
  [[-0.94, 0], [-1.06, 0.7], [-0.82, 1.42], [-0.44, 1.56], [-0.04, 1.3], [0.34, 1.4], [0.76, 1.56], [1.0, 1.02], [1.02, 0]],
  // A tipped slab, high on the right.
  [[-0.96, 0], [-1.08, 0.46], [-0.96, 1.18], [-0.5, 1.34], [0.8, 1.6], [1.02, 1.3], [0.9, 0.4], [0.98, 0]],
  // Broad and round, with a bite out of one side.
  [[-0.86, 0], [-1.08, 0.44], [-0.82, 0.66], [-0.98, 0.98], [-0.6, 1.4], [0.1, 1.54], [0.74, 1.38], [1.06, 0.84], [0.92, 0]],
  // Stepped.
  [[-1.0, 0], [-1.04, 1.1], [-0.8, 1.3], [-0.18, 1.32], [-0.02, 1.6], [0.7, 1.52], [0.92, 1.16], [1.06, 0.4], [0.92, 0]],
  // A leaning peak, left of centre.
  [[-0.98, 0], [-1.06, 0.4], [-0.72, 1.22], [-0.3, 1.68], [0.06, 1.5], [0.9, 1.14], [1.04, 0.5], [0.96, 0]],
];

/** The flat split face the words are on: a ragged six-sided break, centred on 0, 0. */
function split(rng: kit.Rng): Shape {
  const j = () => (rng() - 0.5) * 0.09;
  const points: Outline = [[-0.8, -0.5], [-0.76, 0.42], [-0.34, 0.57], [0.52, 0.55], [0.82, 0.28], [0.76, -0.54], [0.04, -0.6]];
  const shape = new Shape();
  points.forEach(([x, y], i) => {
    const px = x + j();
    const py = y + j();
    if (i) shape.lineTo(px, py);
    else shape.moveTo(px, py);
  });
  shape.closePath();
  return shape;
}

/** One boulder, base centred at x, y, z. */
function stone(out: BufferGeometry[], faces: Faces, parent: Object3D, kind: number, x: number, y: number, z: number, rng: kit.Rng): Object3D {
  const outline = BOULDERS[kind];
  const shape = new Shape();
  outline.forEach(([px, py], i) => (i ? shape.lineTo(px, py) : shape.moveTo(px, py)));
  shape.closePath();
  const body = kind % 2 ? '#6F8088' : '#7F8A86';
  out.push(kit.place(slab(shape, 0.62, body, rng, 0.17), { x, y, z }));
  // Bulk behind the break, so it reads as a rock and not a plank.
  for (const [px, py] of outline.filter((_, i) => i > 0 && i % 2 === 0)) {
    out.push(kit.place(kit.rock(0.42 + rng() * 0.14, rng, rng() < 0.5 ? body : '#68767C'), { x: x + px * 0.66, y: y + py * 0.62, z: z - 0.52, ry: rng() * 6 }));
  }
  // Loose chips lie on the ground only, not up on the bank.
  for (const s of y < 1 ? [-1, 1] : []) {
    out.push(kit.place(kit.rock(0.17 + rng() * 0.15, rng, rng() < 0.5 ? P.rock : '#77858A'), { x: x + s * (0.82 + rng() * 0.2), y: y + 0.08, z: z + 0.3 + rng() * 0.1, ry: rng() * 6 }));
  }
  // Moss along the highest edge.
  const top = outline.reduce((a, b) => (b[1] > a[1] ? b : a));
  for (let i = 0; i < 3; i++) {
    out.push(kit.place(kit.ball(0.08 + rng() * 0.07, rng() < 0.5 ? P.moss : '#6C9457', rng, 1, 0.5), { x: x + top[0] + (i - 1) * 0.17, y: y + top[1] - 0.03 - Math.abs(i - 1) * 0.04, z: z + 0.08 }));
  }
  if (y < 1 && rng() < 0.7) out.push(...kit.placeAll(kit.tuft(rng), { x: x + (rng() - 0.5) * 1.4, y, z: z + 0.46 }));
  return faces.add(parent, x, y + 0.66, z + 0.325, 1.62, 1.18, split(rng));
}

/**
 * A bank that lifts the back group clear of the front one: a few big, dark
 * blocks, so the stones above keep their own outlines against it.
 */
function heap(x: number, width: number, height: number, z: number, rng: kit.Rng): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let y = 0.25; y < height - 0.3; y += 0.58) {
    const reach = width / 2 - (y / height) * 0.5;
    for (let bx = x - reach + rng() * 0.3; bx < x + reach; bx += 0.92 + rng() * 0.2) {
      out.push(kit.place(kit.rock(0.56 + rng() * 0.1, rng, '#5B6C70'), { x: bx, y: y + (rng() - 0.5) * 0.08, z: z - 0.3 + rng() * 0.15, ry: rng() * 6 }));
    }
  }
  // A little green, low down.
  for (let i = 0; i < 4; i++) {
    const at = { x: x + ((i + 0.2 + rng() * 0.6) / 4 - 0.5) * width, y: rng() * height * 0.35, z: z + 0.3 };
    out.push(...(i % 2 ? kit.placeAll(kit.tuft(rng), at) : kit.placeAll(kit.bush(0.3 + rng() * 0.12, rng, '#3E7452'), at)));
  }
  return out;
}

/** The small "AP exams" board on two pegs above the stones. */
function titleBoard(out: BufferGeometry[], faces: Faces, parent: Object3D, x: number, y: number, z: number, rng: kit.Rng): Object3D {
  out.push(...frame(x, y, z, 2.1, 0.68, rng));
  for (const s of [-1, 1]) out.push(kit.place(kit.cylinder(0.07, 0.75, P.timberDark, rng, 8), { x: x + s * 0.7, y: y - 0.7, z: z - 0.06 }));
  return faces.add(parent, x, y, z + 0.0, 2.1, 0.68);
}

function stones(portrait: boolean): Set_ {
  const rng = kit.seeded(portrait ? 612 : 611);
  const object = new Group();
  const wood: BufferGeometry[] = [];
  const faces = new Faces();
  const titles = new Faces();
  const anchors = new Map<string, Object3D>();
  const glints: Vector3[] = [];
  const put = (id: string, x: number, y: number, z: number) => {
    const kind = [...FIVES, ...FOURS].indexOf(id);
    anchors.set(id, stone(wood, faces, object, kind, x, y, z, rng));
    glints.push(V(x + 0.55, y + 1.4, z + 0.4));
  };
  let title: Object3D;
  if (!portrait) {
    // Set down unevenly, as they fell: the fives in front, the fours up on the heap.
    [[-2.98, 0.04, 1.15], [-0.98, 0.26, 0.82], [1.02, 0.02, 1.28], [3.0, 0.2, 0.9]].forEach(([dx, y, z], i) => put(FIVES[i], STONES_X + dx, y, z));
    wood.push(...heap(STONES_X + 0.1, 7.9, 1.9, -0.75, rng));
    [[-2.7, 1.98, -0.7], [-0.72, 2.2, -0.98], [1.26, 1.92, -0.62], [3.16, 2.1, -0.9]].forEach(([dx, y, z], i) => put(FOURS[i], STONES_X + dx, y, z));
    title = titleBoard(wood, titles, object, STONES_X, 4.75, -0.95, rng);
  } else {
    for (const [ids, x] of [[FIVES, FIVES_X], [FOURS, FOURS_X]] as const) {
      // Read across the top two first, then the bottom.
      wood.push(...heap(x, 4.0, 1.95, -0.45, rng));
      [[-0.98, 2.1, -0.3], [0.96, 2.22, -0.4], [-0.94, 0.16, 1.1], [0.98, 0.04, 1.2]].forEach(([dx, y, z], i) => put(ids[i], x + dx, y, z));
    }
    title = titleBoard(wood, titles, object, FIVES_X, 4.85, -0.45, rng);
  }
  object.add(kit.mesh(wood), faces.mesh(STONE), titles.mesh('#EEDFBE'));
  return { object, anchors, title, glints };
}

/* ---------------------------------------------------------------- signpost */

/** A thick carved arrow plank pointing right, its pivot at the origin. */
function arm(rng: kit.Rng): { object: Group; anchor: Object3D } {
  const object = new Group();
  const x0 = 0.12;
  const x1 = x0 + ARM_W + 0.24;
  const h = ARM_H / 2 + 0.13;
  const plank = new Shape();
  plank.moveTo(x0, -h);
  plank.lineTo(x1, -h);
  plank.quadraticCurveTo(x1 + 0.2, -h * 0.8, x1 + 0.62, 0);
  plank.quadraticCurveTo(x1 + 0.2, h * 0.8, x1, h);
  plank.lineTo(x0, h);
  plank.closePath();
  const wood = [slab(plank, 0.26, P.timber, rng, 0.07)];
  // Iron straps and pegs where it meets the post.
  for (const y of [-h + 0.14, h - 0.14]) wood.push(kit.place(kit.cylinder(0.05, 0.06, P.ink, rng, 8), { x: x0 + 0.05, y, z: 0.14, rx: Math.PI / 2 }));
  wood.push(kit.place(kit.ball(0.09, P.cream, rng, 1), { x: x1 + 0.22, z: 0.13 }));
  // Routed lines above and below the words.
  for (const y of [-1, 1]) wood.push(kit.place(kit.box(ARM_W - 0.3, 0.035, 0.03, '#D9AE78', rng, 0.012), { x: x0 + 0.1 + ARM_W / 2, y: y * (ARM_H / 2 - 0.08), z: 0.155 }));
  object.add(kit.mesh(wood));
  const faces = new Faces();
  const anchor = faces.add(object, x0 + 0.1 + ARM_W / 2, 0, 0.142, ARM_W, ARM_H);
  object.add(faces.mesh('#5A3322'));
  return { object, anchor };
}

function signpost(rng: kit.Rng): BufferGeometry[] {
  const out = [
    kit.place(kit.cylinder(0.2, 5.9, P.timberDark, rng, 10, 0.07), { x: POST_X, y: 2.95, z: -0.3 }),
    kit.place(kit.lathe([[0.001, 0], [0.27, 0], [0.2, 0.14], [0.001, 0.34]], 8, P.barn, rng), { x: POST_X, y: 5.9, z: -0.3 }),
  ];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    out.push(kit.place(kit.rock(0.28 + rng() * 0.12, rng, rng() < 0.5 ? P.rock : P.rockLight), { x: POST_X + Math.cos(a) * 0.42, y: 0.12, z: -0.3 + Math.sin(a) * 0.42, ry: rng() * 6 }));
  }
  return out;
}

/** Stacked stone plinth with a dressed block for the words. */
function plinth(rng: kit.Rng): BufferGeometry[] {
  const x = PLINTH_X;
  const out = [
    kit.place(kit.box(3.3, 0.34, 1.5, P.rock, rng, 0.14), { x, y: 0.12, z: 0.1 }),
    kit.place(kit.box(2.86, 2.16, 0.9, P.rockLight, rng, 0.12), { x, y: 1.36, z: -0.02 }),
    kit.place(kit.box(3.14, 0.26, 1.2, '#9AAAB2', rng, 0.1), { x, y: 2.57, z: 0.02 }),
    kit.place(kit.box(1.5, 0.18, 0.85, P.rock, rng, 0.07), { x, y: 2.78, z: 0 }),
  ];
  for (const s of [-1, 1]) {
    out.push(kit.place(kit.ball(0.22, P.moss, rng, 1, 0.45), { x: x + s * 1.3, y: 2.7, z: 0.3 }));
    out.push(...kit.placeAll(kit.tuft(rng), { x: x + s * 1.75, z: 0.8 }));
  }
  return out;
}

/** A chunky two-handled cup on a dark foot, base at the origin. */
function trophy(rng: kit.Rng): BufferGeometry[] {
  const gold = '#D29A45';
  const out = [
    kit.place(kit.box(0.86, 0.24, 0.6, P.ink, rng, 0.07), { y: 0.12 }),
    kit.place(kit.box(0.4, 0.1, 0.02, P.cream, rng, 0.008), { y: 0.12, z: 0.31 }),
    kit.lathe([[0.001, 0.24], [0.34, 0.24], [0.32, 0.32], [0.13, 0.4], [0.09, 0.56], [0.16, 0.62], [0.11, 0.68], [0.34, 0.78], [0.52, 1.02], [0.6, 1.42], [0.65, 1.46], [0.65, 1.53], [0.55, 1.53], [0.5, 1.42], [0.001, 1.34]], 18, gold, rng),
  ];
  for (const s of [-1, 1]) out.push(kit.place(kit.torus(0.27, 0.07, gold, rng, Math.PI * 1.25, 18), { x: s * 0.6, y: 1.14, rz: s > 0 ? -Math.PI * 0.62 : Math.PI * 0.37 }));
  // A star on the bowl, both sides.
  for (const s of [-1, 1]) {
    const star = new Shape();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
      const r = i % 2 ? 0.08 : 0.18;
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    out.push(kit.place(slab(star, 0.07, P.cream, rng, 0.015), { y: 1.14, z: s * 0.56 }));
  }
  return out;
}

/* ---------------------------------------------------------------- around */

function flower(x: number, z: number, hex: string, rng: kit.Rng): BufferGeometry[] {
  const h = 0.22 + rng() * 0.2;
  const out = [kit.place(kit.cylinder(0.018, h, '#5E8450', rng, 5, 0.005), { x, y: h / 2, z })];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.256 + x;
    out.push(kit.place(kit.ball(0.05, hex, rng, 0, 0.55), { x: x + Math.cos(a) * 0.06, y: h, z: z + Math.sin(a) * 0.06 }));
  }
  out.push(kit.place(kit.ball(0.035, P.cream, rng, 0), { x, y: h + 0.02, z }));
  return out;
}

function* around(rng: kit.Rng): Generator<void, BufferGeometry[]> {
  const out: BufferGeometry[] = [];
  // Rail along the drop, behind everything.
  const posts: Vector3[] = [];
  for (let i = 0; i <= 10; i++) posts.push(V(-9.6 + i * 1.92, 0, -4.35 + Math.abs(i - 5) * 0.07));
  out.push(...kit.ropeFence(posts, rng, 0.95));
  // Coin binoculars looking out over the valley.
  const bx = -0.55;
  const bz = -3.5;
  out.push(
    kit.place(kit.cylinder(0.34, 0.14, P.ink, rng, 12), { x: bx, y: 0.07, z: bz }),
    kit.place(kit.cylinder(0.11, 1.3, P.sky, rng, 10), { x: bx, y: 0.75, z: bz }),
    kit.place(kit.box(0.34, 0.3, 0.24, P.sky, rng, 0.1), { x: bx, y: 1.5, z: bz }),
    kit.place(kit.box(0.09, 0.13, 0.04, P.ink, rng, 0.015), { x: bx, y: 1.5, z: bz + 0.13 }),
  );
  for (const s of [-1, 1]) {
    out.push(
      kit.place(kit.cylinder(0.17, 0.62, '#3E7699', rng, 12, 0.06), { x: bx + s * 0.19, y: 1.76, z: bz - 0.05, rx: -Math.PI / 2 }),
      kit.place(kit.cylinder(0.19, 0.1, P.cream, rng, 12, 0.03), { x: bx + s * 0.19, y: 1.76, z: bz - 0.38, rx: -Math.PI / 2 }),
      kit.place(kit.cylinder(0.11, 0.14, P.ink, rng, 10, 0.03), { x: bx + s * 0.19, y: 1.76, z: bz + 0.3, rx: -Math.PI / 2 }),
    );
  }
  // Pennant.
  const pennant = new Shape();
  pennant.moveTo(0, 0.36);
  pennant.lineTo(1.35, 0);
  pennant.lineTo(0, -0.36);
  pennant.closePath();
  out.push(
    kit.place(kit.cylinder(0.075, 4.3, P.cream, rng, 8), { x: 10, y: 2.15, z: -2.6 }),
    kit.place(kit.ball(0.14, P.barn, rng, 1), { x: 10, y: 4.38, z: -2.6 }),
    kit.place(slab(pennant, 0.09, P.barn, rng, 0.025), { x: 10.05, y: 3.9, z: -2.6, ry: 0.25 }),
  );
  yield;
  // Wildflowers in drifts, and grass.
  const colors = [P.white, P.pink, '#7FB2D9', '#D9694F'];
  const patches: [number, number][] = [[-7.8, 2.6], [-4.6, 2.2], [-2.2, 1.6], [-0.4, 2.9], [-6, -3], [2.6, -3.4], [6.4, -3.1], [3.6, 3.1], [6.4, 3.4], [-2.6, -1.8], [10, 1.6]];
  patches.forEach(([px, pz], i) => {
    for (let k = 0; k < 7; k++) out.push(...flower(px + (rng() - 0.5) * 1.3, pz + (rng() - 0.5) * 0.9, colors[(i + (k > 4 ? 1 : 0)) % 4], rng));
    out.push(...kit.placeAll(kit.tuft(rng), { x: px + 0.5, z: pz - 0.2 }));
  });
  out.push(...kit.scatter(rng, 19.5, 8.5, 90, [[POST_X, 0, 1], [PLINTH_X, 0.3, 1.8], [STONES_X, 0.5, 3.9]]));
  yield;
  // The rock the ledge stands on, stepping down into the valley.
  for (let i = 0; i < 150; i++) {
    if (i % 12 === 11) yield;
    const a = rng() * Math.PI * 2;
    const drop = rng();
    const r = 1.1 + rng() * 0.9;
    const k = 0.93 + drop * 0.16;
    out.push(kit.place(kit.rock(r, rng, rng() < 0.3 ? P.rockLight : rng() < 0.6 ? '#4C5D63' : P.rock), {
      x: Math.cos(a) * 10 * k, y: -1.6 - drop * 6.5, z: Math.sin(a) * 4.4 * k, ry: rng() * 6,
    }));
  }
  return out;
}

/* ---------------------------------------------------------------- stop */

export function* build(): Generator<void, Stop> {
  const rng = kit.seeded(204);
  yield;
  const statics = [...signpost(rng), ...plinth(rng)];
  yield;
  statics.push(...(yield* around(rng)));
  yield;
  const dynamics = new Group();
  yield;
  const boards: Stop['boards'] = [];

  // Title on top of the signpost; in portrait, a board over the trophy.
  yield;
  const title = (x: number, y: number, z: number, w: number, post: boolean) => {
    const object = new Group();
    const wood = frame(x, y, z, w, 0.92, kit.seeded(620));
    if (!post) wood.push(...[-1, 1].map((s) => kit.place(kit.cylinder(0.075, 3.2, P.timberDark, undefined, 8), { x: x + s * w * 0.46, y: y - 1.9, z: z - 0.55 })));
    const faces = new Faces();
    const anchor = faces.add(object, x, y, z, w, 0.92);
    object.add(kit.mesh(wood), faces.mesh('#EEDFBE'));
    dynamics.add(object);
    return { object, anchor, width: w, height: 0.92 };
  };
  yield;
  boards.push({
    element: '#lookout-title', ...title(POST_X, 5.72, -0.02, 4.3, true), cssWidth: 420,
    portrait: { ...title(PLINTH_X, 5.15, -0.1, 3.05, false), cssWidth: 315 },
  });

  yield;
  const faces = new Faces();
  yield;
  const plinthAnchor = faces.add(dynamics, PLINTH_X, 1.38, 0.445, 2.72, 2.02);
  yield;
  dynamics.add(faces.mesh('#E3C488'));
  yield;
  boards.push({ element: '#award-fbla', anchor: plinthAnchor, width: 2.72, height: 2.02, cssWidth: 270, portrait: { cssWidth: 285 } });

  yield;
  const cup = kit.mesh(trophy(kit.seeded(630)));
  yield;
  cup.position.set(PLINTH_X, 2.86, 0);
  yield;
  cup.scale.setScalar(0.98);
  yield;
  cup.rotation.y = 0.18;
  yield;
  dynamics.add(cup);

  yield;
  const arms = (['#arm-gpa', '#arm-act'] as const).map((element, i) => {
    const a = arm(kit.seeded(640 + i));
    a.object.position.set(POST_X, i ? 2.55 : 4.3, -0.22);
    a.object.rotation.y = REST;
    dynamics.add(a.object);
    boards.push({ element, anchor: a.anchor, width: ARM_W, height: ARM_H, cssWidth: 385, portrait: { cssWidth: 385 } });
    return a.object;
  });

  yield;
  const land = stones(false);
  yield;
  const port = stones(true);
  yield;
  dynamics.add(land.object, port.object);
  yield;
  boards.push({
    element: '#ap-title', object: land.object, anchor: land.title, width: 2.1, height: 0.68, cssWidth: 230,
    portrait: { object: port.object, anchor: port.title, cssWidth: 200 },
  });
  yield;
  for (const id of [...FIVES, ...FOURS]) {
    boards.push({
      element: `#${id}`, object: land.object, anchor: land.anchors.get(id)!, width: 1.62, height: 1.18, cssWidth: 185,
      portrait: { object: port.object, anchor: port.anchors.get(id)!, cssWidth: 176 },
    });
  }

  // A stone catches the sun now and then.
  yield;
  const glint = kit.glow('#FFF4DA', 0.9, 0.9);
  yield;
  glint.visible = false;
  yield;
  dynamics.add(glint);

  yield;
  let spin = 0;
  yield;
  const armHover = [0, 0];
  yield;
  let dirty = false;
  return {
    id: 'lookout',
    statics,
    dynamics,
    boards,
    hotspots: [
      { object: cup, control: '#award-fbla', onHover: (a) => { spin = a; dirty = true; } },
      ...arms.map((object, i) => ({ object, control: ['#arm-gpa', '#arm-act'][i], onHover: (a: number) => { armHover[i] = a; dirty = true; } })),
    ],
    update(frame: Frame) {
      let moving = dirty;
      dirty = false;
      arms.forEach((o, i) => { o.rotation.y = REST * (1 - armHover[i]); });
      if (spin > 0 && !frame.reducedMotion) {
        cup.rotation.y += frame.dt * spin * 1.4;
        moving = true;
      }
      const set = frame.portrait ? port : land;
      const phase = frame.time % 4.5;
      const on = !frame.reducedMotion && frame.near > 0.5 && phase < 0.7;
      if (on) {
        glint.position.copy(set.glints[(Math.floor(frame.time / 4.5) * 3) % set.glints.length]);
        glint.scale.setScalar(Math.sin((phase / 0.7) * Math.PI) * 0.8);
      }
      if (on || glint.visible) moving = true;
      glint.visible = on;
      return moving;
    },
  };
}
