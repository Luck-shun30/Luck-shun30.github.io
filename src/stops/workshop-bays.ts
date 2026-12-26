/** Bay 2, Moiety: a phone as tall as a door. Bay 3, Give-a-Thon: a jar of coins. */
import {
  BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, Quaternion, Euler, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as kit from '../kit.ts';
import { flat, mark, slab, stroke } from './cabin-shapes.ts';
import { BAY_X } from '../views/workshop.ts';
import type { Board, Frame, Hotspot } from '../types.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);
const FLOOR = 0.24;
const BACK = -3.9;
/** Coins are bronze and copper: lamp yellow is kept for things to click. */
const COINS = ['#A8652F', '#C07A45', '#8C5232', '#B5703A'];

const PHONE = { x: BAY_X[1] + 0.15, y: FLOOR + 0.03, z: -2.75, w: 2.25, h: 3.46 };
const JAR = { x: BAY_X[2] - 1.9, z: -1.9, r: 1.08 };
const TAG = { x: BAY_X[2] + 1.15, y: 1.87, z: -1.35, w: 2.75, h: 2.4 };
const COIN_TOP = 1.55;

function moietyProps(rng: kit.Rng): BufferGeometry[] {
  const X = BAY_X[1];
  const out: BufferGeometry[] = [];
  const wall = BACK + 0.23;

  // Wireframe sketches: screens as boxes and lines, no words.
  const sketch = (x: number, y: number, w: number, h: number, tilt: number, kind: number) => {
    const sheet: BufferGeometry[] = [kit.place(kit.box(w, h, 0.03, '#EDE3C8', rng, 0.01), {})];
    const l = -w * 0.34;
    const r = w * 0.34;
    const line = (pts: [number, number][]) => sheet.push(...stroke(pts, 0.012, P.navy, 0.025));
    if (kind === 0) {
      line([[l, h * 0.34], [r, h * 0.34]]);
      line([[l, h * 0.18], [r, h * 0.18], [r, -h * 0.12], [l, -h * 0.12], [l, h * 0.18]]);
      line([[l, -h * 0.26], [0, -h * 0.26]]);
    } else if (kind === 1) {
      const ring: [number, number][] = [];
      for (let i = 0; i <= 12; i++) ring.push([Math.cos(i * 0.5236) * w * 0.27, h * 0.1 + Math.sin(i * 0.5236) * w * 0.27]);
      line(ring);
      line([[l, -h * 0.3], [r, -h * 0.3]]);
    } else {
      for (const y of [0.3, 0.06, -0.18]) line([[l, h * y], [l + 0.08, h * y]]), line([[l + 0.18, h * y], [r, h * y]]);
    }
    sheet.push(kit.place(kit.ball(0.04, P.barn, rng, 1), { y: h * 0.44, z: 0.03 }));
    out.push(...kit.placeAll(sheet, { rz: tilt, x, y, z: wall }));
  };
  sketch(X - 2.95, 2.6, 0.7, 0.95, 0.05, 0);
  sketch(X - 2.08, 2.45, 0.7, 0.95, -0.06, 1);
  sketch(X + 2.05, 2.75, 0.66, 0.9, 0.04, 2);
  sketch(X + 2.92, 2.6, 0.66, 0.9, -0.07, 0);

  // Workbench with little devices.
  const bx = X + 2.55;
  const bz = -2.75;
  out.push(kit.place(kit.box(2.0, 0.16, 0.95, '#C98A55', rng, 0.06), { x: bx, y: 1.2, z: bz }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push(kit.place(kit.box(0.15, 0.9, 0.15, P.timberDark, rng, 0.05), { x: bx + sx * 0.85, y: FLOOR + 0.45, z: bz + sz * 0.34 }));
  out.push(kit.place(kit.box(1.8, 0.1, 0.7, P.timber, rng, 0.04), { x: bx, y: 0.6, z: bz }));
  // A tablet on a stand, two phones, a watch.
  out.push(
    kit.place(slab(0.72, 0.55, 0.08, 0.08, P.black, rng), { rx: -0.22, x: bx - 0.45, y: 1.57, z: bz - 0.18 }),
    kit.place(slab(0.62, 0.45, 0.03, 0.04, P.sky, rng), { rx: -0.22, x: bx - 0.45, y: 1.575, z: bz - 0.125 }),
    kit.place(slab(0.26, 0.5, 0.07, 0.07, P.barn, rng), { rx: -0.16, x: bx + 0.2, y: 1.53, z: bz - 0.2 }),
    kit.place(slab(0.26, 0.5, 0.07, 0.07, P.moss, rng), { rx: -Math.PI / 2, ry: 0.5, x: bx + 0.55, y: 1.32, z: bz + 0.12 }),
    kit.place(kit.torus(0.13, 0.045, P.timberDark, rng), { rx: Math.PI / 2, x: bx - 0.15, y: 1.32, z: bz + 0.2 }),
    kit.place(slab(0.18, 0.2, 0.09, 0.05, P.black, rng), { rx: -Math.PI / 2, x: bx - 0.15, y: 1.36, z: bz + 0.33 }),
    kit.place(kit.cylinder(0.1, 0.22, P.cream, rng, 12, 0.03), { x: bx + 0.82, y: 1.39, z: bz - 0.15 }),
  );
  for (let i = 0; i < 3; i++) out.push(kit.place(kit.cylinder(0.018, 0.36, [P.barn, P.sky, P.navy][i], rng, 6, 0.004), { x: bx + 0.78 + i * 0.04, y: 1.6, z: bz - 0.15, rz: (i - 1) * 0.25 }));
  // Boxes on the lower shelf.
  for (const [dx, w, c] of [[-0.55, 0.5, P.navy], [0.05, 0.4, P.cream], [0.6, 0.45, P.barn]] as const) out.push(kit.place(kit.box(w, 0.3, 0.5, c, rng, 0.05), { x: bx + dx, y: 0.8, z: bz }));

  // A coiled charger cable from the foot of the phone to a plug block.
  const cx = X - 2.25;
  for (let i = 0; i < 4; i++) out.push(kit.place(kit.torus(0.42 - i * 0.012, 0.045, P.cream, rng), { rx: Math.PI / 2, x: cx + (i % 2) * 0.03, y: FLOOR + 0.05 + i * 0.075, z: -1.25 }));
  out.push(kit.tube([V(cx + 0.4, FLOOR + 0.28, -1.25), V(X - 1.4, FLOOR + 0.08, -1.7), V(X - 0.75, FLOOR + 0.07, -2.25), V(X - 0.2, FLOOR + 0.12, -2.4), V(PHONE.x, FLOOR + 0.07, PHONE.z + 0.14)], 0.05, P.cream, rng, 30));
  out.push(kit.tube([V(cx - 0.4, FLOOR + 0.06, -1.25), V(cx - 0.75, FLOOR + 0.06, -0.8), V(cx - 0.55, FLOOR + 0.12, -0.45)], 0.05, P.cream, rng, 12));
  out.push(kit.place(kit.box(0.42, 0.24, 0.36, P.white, rng, 0.09), { x: cx - 0.4, y: FLOOR + 0.13, z: -0.35, ry: -0.5 }));
  // Stool and a box of parts.
  out.push(kit.place(kit.cylinder(0.34, 0.12, P.sky, rng, 14, 0.045), { x: X + 1.95, y: 0.86, z: -1.3 }));
  for (let i = 0; i < 3; i++) out.push(kit.place(kit.cylinder(0.05, 0.6, P.timberDark, rng, 7, 0.015), { x: X + 1.95 + Math.cos(i * 2.1) * 0.18, y: 0.53, z: -1.3 + Math.sin(i * 2.1) * 0.18 }));
  out.push(...kit.placeAll(kit.crate(0.75, 0.5, 0.6, rng), { x: X - 3.0, y: FLOOR, z: -2.9, ry: 0.15 }));
  out.push(kit.place(slab(0.3, 0.55, 0.07, 0.07, P.grey, rng), { rz: 0.2, x: X - 3.05, y: FLOOR + 0.78, z: -2.85 }));
  return out;
}

function coinStack(rng: kit.Rng, x: number, z: number, n: number): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) out.push(kit.place(kit.cylinder(0.17, 0.07, COINS[i % 4], rng, 12, 0.02), { x: x + (rng() - 0.5) * 0.05, y: FLOOR + 0.04 + i * 0.072, z: z + (rng() - 0.5) * 0.05 }));
  return out;
}

function giveProps(rng: kit.Rng): BufferGeometry[] {
  const X = BAY_X[2];
  const out: BufferGeometry[] = [];
  const { x, z, r } = JAR;
  const coin = () => kit.cylinder(0.19, 0.065, COINS[Math.floor(rng() * 4)], rng, 10, 0.018);

  // Coins: a core, a ring of coins against the glass and a heap on top.
  out.push(kit.place(kit.cylinder(r - 0.22, COIN_TOP - 0.15, '#7C4A2C', rng, 18, 0.1), { x, y: FLOOR + (COIN_TOP - 0.15) / 2 + 0.04, z }));
  for (let row = 0; row < 14; row++) {
    for (let i = 0; i < 22; i++) {
      const a = ((i + (row % 2) * 0.5) / 22) * Math.PI * 2 + rng() * 0.1;
      const rad = r - 0.24 + rng() * 0.03;
      out.push(kit.place(coin(), { rx: (rng() - 0.5) * 0.45, rz: (rng() - 0.5) * 0.45, x: x + Math.cos(a) * rad, y: FLOOR + 0.1 + row * 0.1, z: z + Math.sin(a) * rad }));
    }
  }
  for (let i = 0; i < 90; i++) {
    const a = rng() * Math.PI * 2;
    const rad = Math.sqrt(rng()) * (r - 0.25);
    out.push(kit.place(coin(), { rx: (rng() - 0.5) * 0.7, rz: (rng() - 0.5) * 0.7, x: x + Math.cos(a) * rad, y: FLOOR + COIN_TOP - 0.12 + (1 - rad / r) * 0.3 + rng() * 0.08, z: z + Math.sin(a) * rad }));
  }
  // Base and mouth rims, and the lid set down beside it.
  out.push(kit.place(kit.torus(r - 0.08, 0.075, '#BFD8DC', rng), { rx: Math.PI / 2, x, y: FLOOR + 0.07, z }));
  out.push(kit.place(kit.torus(0.79, 0.07, '#D3E6E8', rng), { rx: Math.PI / 2, x, y: FLOOR + 3.08, z }));
  out.push(kit.place(kit.torus(0.77, 0.045, P.barn, rng), { rx: Math.PI / 2, x, y: FLOOR + 2.84, z }));
  out.push(...kit.placeAll([
    kit.place(kit.cylinder(0.82, 0.2, P.barn, rng, 24, 0.06), {}),
    kit.place(kit.cylinder(0.56, 0.05, '#C9563F', rng, 24, 0.015), { y: 0.12 }),
  ], { x: x + 1.55, y: FLOOR + 0.1, z: -3.05 }));
  // Loose coins on the floor.
  out.push(...coinStack(rng, x - 1.45, -0.7, 6), ...coinStack(rng, x - 1.05, -0.45, 3), ...coinStack(rng, x + 1.0, -0.55, 4));
  for (let i = 0; i < 7; i++) out.push(kit.place(coin(), { x: x - 1.6 + rng() * 2.6, y: FLOOR + 0.035, z: -0.5 + rng() * 0.5 }));

  // The crate the tag rests on.
  out.push(...kit.placeAll(kit.crate(1.9, 0.34, 0.7, rng), { x: TAG.x, y: FLOOR, z: TAG.z - 0.1 }));
  // Twine from the neck of the jar to the hole in the tag.
  out.push(kit.tube([V(x + 0.62, FLOOR + 2.86, z + 0.48), V(x + 1.6, 2.75, -1.3), V(TAG.x - 0.6, 3.1, TAG.z + 0.02), V(TAG.x, TAG.y + TAG.h / 2 + 0.2, TAG.z + 0.07)], 0.028, '#D8C49A', rng, 30));

  // Paper garland along the back wall.
  const colors = [P.barn, P.sky, P.cream, P.moss, P.pink];
  let n = 0;
  for (const [a, b] of [[X - 3.55, X], [X, X + 3.55]]) {
    const sag = (t: number) => V(a + (b - a) * t, 3.72 - Math.sin(t * Math.PI) * 0.3, BACK + 0.24);
    out.push(kit.tube([sag(0), sag(0.25), sag(0.5), sag(0.75), sag(1)], 0.018, '#D8C49A', rng, 24));
    for (let i = 0; i < 9; i++) {
      const p = sag((i + 0.5) / 9);
      const flag = kit.lathe([[0.001, -0.34], [0.16, 0]], 3, colors[n++ % 5], rng);
      flag.scale(1, 1, 0.12);
      out.push(kit.place(flag, { x: p.x, y: p.y, z: p.z + 0.03 }));
    }
  }

  // Wrapped gifts.
  const gift = (gx: number, y: number, gz: number, w: number, h: number, c: string, ribbon: string, ry: number) => {
    out.push(...kit.placeAll([
      kit.place(kit.box(w, h, w * 0.85, c, rng, 0.06), { y: h / 2 }),
      kit.place(kit.box(w + 0.03, h + 0.02, 0.11, ribbon, rng, 0.03), { y: h / 2 }),
      kit.place(kit.box(0.11, h + 0.02, w * 0.85 + 0.03, ribbon, rng, 0.03), { y: h / 2 }),
      kit.place(kit.torus(0.11, 0.035, ribbon, rng), { x: -0.11, y: h + 0.08, rz: 0.5 }),
      kit.place(kit.torus(0.11, 0.035, ribbon, rng), { x: 0.11, y: h + 0.08, rz: -0.5 }),
    ], { x: gx, y, z: gz, ry }));
  };
  gift(X + 3.05, FLOOR, -1.5, 0.85, 0.6, P.sky, P.cream, -0.2);
  gift(X + 3.0, FLOOR + 0.6, -1.5, 0.6, 0.45, P.barn, P.cream, 0.25);
  gift(X + 2.85, FLOOR, -0.5, 0.5, 0.4, P.moss, P.pink, 0.4);
  gift(X - 3.1, FLOOR, -2.7, 0.7, 0.55, P.pink, P.cream, 0.3);
  gift(X - 3.05, FLOOR + 0.55, -2.7, 0.45, 0.36, P.navy, P.sky, -0.2);

  // A small ladder leaning in the corner.
  for (const s of [-1, 1]) out.push(kit.tube([V(X + 3.1 + s * 0.3, FLOOR, -2.7), V(X + 3.1 + s * 0.25, 3.2, -3.65)], 0.06, P.timber, rng, 4));
  for (let i = 1; i < 7; i++) {
    const t = i / 7;
    out.push(kit.place(kit.cylinder(0.038, 0.56, '#C98A55', rng, 8, 0.012), { rz: Math.PI / 2, x: X + 3.1, y: FLOOR + (3.2 - FLOOR) * t, z: -2.7 - 0.95 * t }));
  }
  return out;
}

/** The cream swing tag the Give-a-Thon text is printed on. */
function tag(w: number, h: number, seed: number): { object: Group; anchor: Object3D } {
  const rng = kit.seeded(seed);
  const object = new Group();
  const top = h / 2 + 0.2;
  const paper = flat(w, h, 0.16, '#F6EDD3');
  const point = flat(1.0, 0.5, 0.24, '#F6EDD3').geometry.translate(0, h / 2 - 0.02, -0.001);
  const face = new Mesh(mergeGeometries([paper.geometry, point])!, paper.material);
  face.position.z = 0.055;
  object.add(kit.mesh([
    slab(w + 0.14, h + 0.14, 0.09, 0.2, '#C7A873', rng),
    kit.place(slab(1.14, 0.64, 0.09, 0.28, '#C7A873', rng), { y: h / 2 - 0.02 }),
    kit.place(kit.torus(0.09, 0.035, P.brass, rng), { y: top, z: 0.07 }),
    kit.place(kit.cylinder(0.075, 0.02, P.timberDark, rng, 12, 0.005), { rx: Math.PI / 2, y: top, z: 0.055 }),
  ], false), face);
  const anchor = new Object3D();
  anchor.position.set(0, -0.06, 0.07);
  object.add(anchor);
  return { object, anchor };
}

/** Three little coin piles, drawn on the tag while its text is away. */
function coinMark(): Mesh {
  const parts: BufferGeometry[] = [];
  [[-0.55, 3], [0, 6], [0.55, 4]].forEach(([x, n]) => {
    for (let i = 0; i < n; i++) parts.push(kit.place(slab(0.44, 0.13, 0.04, 0.05, COINS[(i + n) % 4]), { x, y: -0.55 + i * 0.16 }));
  });
  return mark(parts);
}

export function bays() {
  const rng = kit.seeded(71);
  const statics = [...moietyProps(rng), ...giveProps(rng)];
  const dynamics = new Group();

  /* ------------------------------------------------ Moiety */
  const phone = new Group();
  phone.position.set(PHONE.x, PHONE.y, PHONE.z);
  phone.rotation.x = -0.07;
  const { w, h } = PHONE;
  const body = kit.mesh([
    kit.place(slab(w, h, 0.24, 0.32, '#3A4A5C'), { y: h / 2 }),
    kit.place(slab(w + 0.09, h + 0.09, 0.12, 0.36, '#B9C6CE'), { y: h / 2, z: -0.02 }),
    kit.place(kit.box(0.1, 0.4, 0.13, '#B9C6CE', undefined, 0.04), { x: w / 2 + 0.07, y: 2.45 }),
    kit.place(kit.box(0.1, 0.24, 0.13, '#B9C6CE', undefined, 0.04), { x: -w / 2 - 0.07, y: 2.7 }),
    kit.place(kit.box(0.1, 0.24, 0.13, '#B9C6CE', undefined, 0.04), { x: -w / 2 - 0.07, y: 2.35 }),
    kit.place(slab(0.52, 0.13, 0.04, 0.06, '#05080B'), { y: h - 0.22, z: 0.13 }),
  ], false);
  const screen = flat(w - 0.18, h - 0.18, 0.24, '#101C27');
  screen.position.set(0, h / 2, 0.125);
  // One ring, split two to one.
  const third = (Math.PI * 2) / 3;
  const gap = 0.14;
  const arc = (from: number, length: number, color: string) => [
    kit.place(kit.torus(0.43, 0.115, color, undefined, length, 40), { rz: from }),
    ...[from, from + length].map((a) => kit.place(kit.ball(0.115, color, undefined, 2), { x: Math.cos(a) * 0.43, y: Math.sin(a) * 0.43 })),
  ];
  const start = Math.PI / 2 + gap / 2;
  const ring = new Mesh(
    kit.merge([...arc(start, 2 * third - gap, P.sky), ...arc(start + 2 * third, third - gap, '#D4553F')]),
    new MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  );
  ring.position.set(0, 2.52, 0.17);
  const phoneAnchor = new Object3D();
  phoneAnchor.position.set(0, 1.22, 0.14);
  phone.add(body, screen, ring, phoneAnchor);
  dynamics.add(phone);

  /* ------------------------------------------------ Give-a-Thon */
  const jar = new Group();
  jar.position.set(JAR.x, FLOOR, JAR.z);
  const r = JAR.r;
  const glass = new Mesh(
    kit.merge([
      kit.lathe([[0.001, 0.02], [r - 0.14, 0.02], [r, 0.18], [r + 0.02, 2.2], [r - 0.08, 2.55], [0.76, 2.8], [0.74, 3.02], [0.8, 3.1]], 32, P.white),
      // Two soft highlights down the glass.
      kit.tube([V(-0.72, 0.35, r * 0.74), V(-0.75, 1.3, r * 0.74), V(-0.72, 2.3, r * 0.71)], 0.05, P.white, undefined, 10),
      kit.tube([V(-0.52, 0.5, r * 0.89), V(-0.52, 1.0, r * 0.9)], 0.028, P.white, undefined, 6),
    ]),
    new MeshStandardMaterial({ color: '#BFE6EE', transparent: true, opacity: 0.28, roughness: 0.12, depthWrite: false }),
  );
  jar.add(glass);
  dynamics.add(jar);

  const DROPS = 10;
  const falling = new InstancedMesh(kit.cylinder(0.19, 0.065, '#A96A38', undefined, 12, 0.018), kit.paintMaterial, DROPS);
  falling.instanceMatrix.setUsage(DynamicDrawUsage);
  falling.visible = false;
  falling.frustumCulled = false;
  dynamics.add(falling);

  const land = tag(TAG.w, TAG.h, 81);
  land.object.position.set(TAG.x, TAG.y, TAG.z);
  // Portrait: a tag on the grass in front, low enough that the coins show above it.
  const port = tag(2.35, 2.1, 82);
  port.object.position.set(JAR.x + 0.15, 1.22, 2.5);
  port.object.rotation.x = -0.45;
  const marks = [coinMark(), coinMark()];
  marks[0].position.z = 0.075;
  marks[1].position.z = 0.075;
  land.object.add(marks[0]);
  port.object.add(marks[1]);
  dynamics.add(land.object, port.object);

  const boards: Board[] = [
    { element: '#bay-moiety', anchor: phoneAnchor, width: w - 0.2, height: 1.9, cssWidth: 270, portrait: { cssWidth: 343 } },
    {
      element: '#bay-give', anchor: land.anchor, object: land.object, width: TAG.w, height: TAG.h - 0.2, cssWidth: 300,
      portrait: { anchor: port.anchor, object: port.object, width: 2.35, height: 1.95, cssWidth: 343 },
    },
  ];

  let moiety = 0;
  let give = 0;
  let spin = false;
  let drop = false;
  let spunAt = -10;
  let droppedAt = -10;
  let last = '';
  let view = '';
  const m = new Matrix4();
  const q = new Quaternion();
  const e = new Euler();
  const one = V(1, 1, 1);

  const hotspots: Hotspot[] = [
    { object: phone, control: '#moiety-button', onHover: (a) => { moiety = a; }, onActivate: () => { spin = true; } },
    { object: jar, control: '#give-button', onHover: (a) => { give = a; }, onActivate: () => { drop = true; } },
  ];

  return {
    statics,
    dynamics,
    boards,
    hotspots,
    update(frame: Frame): boolean {
      if (spin) { spunAt = frame.time; spin = false; }
      if (drop) { droppedAt = frame.time; drop = false; }
      // The ring turns once; hovering tips it a little.
      const s = (frame.time - spunAt) / 1.3;
      const turning = !frame.reducedMotion && s >= 0 && s < 1;
      ring.rotation.z = turning ? -Math.PI * 2 * (s * s * (3 - 2 * s)) : -0.22 * moiety;
      ring.scale.setScalar(1 + moiety * 0.07);
      // Coins drop through the mouth and settle on the heap.
      const d = frame.time - droppedAt;
      const dropping = !frame.reducedMotion && d >= 0 && d < 1.8;
      falling.visible = dropping || give > 0.01;
      if (falling.visible) {
        for (let i = 0; i < DROPS; i++) {
          const t = dropping ? Math.max(0, d - i * 0.09) : 0;
          // At rest under a hover, three coins hang over the mouth.
          const rest = dropping ? 3.62 : i < 3 ? FLOOR + 3.4 - i * 0.26 * give : -5;
          const y = dropping ? Math.max(FLOOR + COIN_TOP + 0.12 + (i % 3) * 0.05, rest - 5.5 * t * t) : rest;
          const air = y > FLOOR + COIN_TOP + 0.25;
          e.set(air ? t * 9 + i : 0.15, i, air ? i * 0.7 : 0.1);
          m.compose(V(JAR.x + Math.sin(i * 2.4) * 0.34, y, JAR.z + Math.cos(i * 2.4) * 0.3), q.setFromEuler(e), one);
          falling.setMatrixAt(i, m);
        }
        falling.instanceMatrix.needsUpdate = true;
      }
      const state = `${moiety.toFixed(3)} ${give.toFixed(3)} ${turning} ${dropping}`;
      const moved = turning || dropping || state !== last;
      last = state;
      let changed = false;
      if (view !== frame.view) {
        view = frame.view;
        // Marks are only worth drawing from this stop.
        for (const k of marks) k.visible = view.startsWith('workshop:') && view !== 'workshop:give';
        changed = true;
      }
      return moved || changed;
    },
  };
}
