/**
 * The five oversized tools and the paper tags under them. Each tool is built
 * about its own centre, roughly 2 across and 1.8 tall, facing +Z.
 */
import {
  BufferGeometry, Group, Mesh, MeshBasicMaterial, Object3D, Shape, ShapeGeometry, Vector3,
} from 'three';
import * as kit from '../kit.ts';

const P = kit.P;
const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

export interface Tool {
  /** Lifts off the hook as a whole. */
  group: Group;
  /** The tool's own movement, 0 at rest to 1 when pointed at. */
  play(amount: number): void;
  /** Painted on the board behind it; never moves. */
  backing: BufferGeometry[];
}


/** Brass-rimmed magnifier held over a long receipt. */
function magnifier(rng: kit.Rng): Tool {
  // The receipt: a paper strip with a torn foot and ruled marks.
  const backing: BufferGeometry[] = [kit.place(kit.box(1.15, 1.85, 0.05, P.white, rng, 0.02), { x: -0.25, y: 0.08 })];
  for (let i = 0; i < 6; i++) backing.push(kit.place(kit.cylinder(0.13, 0.05, P.white, rng, 3, 0.008), { rx: Math.PI / 2, rz: Math.PI, x: -0.73 + i * 0.19, y: -0.91 }));
  for (let i = 0; i < 7; i++) {
    const y = 0.75 - i * 0.22;
    backing.push(kit.place(kit.box(0.35 + rng() * 0.25, 0.055, 0.02, P.grey, undefined, 0.008), { x: -0.52, y, z: 0.03 }));
    backing.push(kit.place(kit.box(0.2, 0.055, 0.02, P.grey, undefined, 0.008), { x: 0.14, y, z: 0.03 }));
  }
  backing.push(kit.place(kit.ball(0.07, P.barn, rng, 1), { x: -0.25, y: 0.99, z: 0.05 }));

  const lens = new Group();
  lens.add(kit.mesh([
    kit.torus(0.56, 0.1, P.brass, rng, Math.PI * 2, 30),
    kit.torus(0.49, 0.035, '#8A6428', rng, Math.PI * 2, 30),
    kit.place(kit.cylinder(0.11, 0.24, P.brass, rng, 10, 0.03), { x: 0.47, y: -0.47, rz: Math.PI / 4 }),
    kit.place(kit.cylinder(0.14, 0.72, P.timber, rng, 12, 0.07), { x: 0.77, y: -0.77, rz: Math.PI / 4 }),
    // The line it is reading, drawn large.
    kit.place(kit.box(0.6, 0.11, 0.03, P.ink, undefined, 0.012), { x: -0.06, y: 0.08, z: -0.07 }),
    kit.place(kit.box(0.38, 0.11, 0.03, P.barn, undefined, 0.012), { x: -0.12, y: -0.16, z: -0.07 }),
  ]));
  const glass = new Mesh(kit.cylinder(0.5, 0.02, P.white, undefined, 28, 0.006), new MeshBasicMaterial({ color: '#A9DCEB', transparent: true, opacity: 0.3, depthWrite: false }));
  glass.rotation.x = Math.PI / 2;
  const shine = new Mesh(kit.torus(0.36, 0.028, P.white, undefined, 1.2, 12), kit.lit('#EAF6FA'));
  shine.rotation.z = 1.7;
  lens.add(glass, shine);
  lens.position.set(0.12, 0.12, 0.2);
  const group = new Group().add(lens);
  return {
    group,
    backing,
    play: (a) => { lens.position.set(0.12 - a * 0.22, 0.12 - a * 0.14, 0.2 + a * 0.1); },
  };
}

/** A big red pencil ticking a marked sheet. */
function pencil(rng: kit.Rng): Tool {
  const backing: BufferGeometry[] = [kit.place(kit.box(1.45, 1.75, 0.05, P.white, rng, 0.02), { x: 0.05, rz: 0.06 })];
  for (let i = 0; i < 6; i++) backing.push(kit.place(kit.box(0.7 + rng() * 0.3, 0.05, 0.02, P.grey, undefined, 0.008), { x: -0.02 - rng() * 0.08, y: 0.55 - i * 0.23, z: 0.04, rz: 0.06 }));
  backing.push(
    kit.tube([V(-0.55, -0.42, 0.07), V(-0.38, -0.62, 0.07), V(-0.02, -0.18, 0.07)], 0.045, P.barn, rng, 10),
    kit.place(kit.ball(0.07, P.sky, rng, 1), { x: 0.05, y: 0.82, z: 0.05 }),
  );
  const body: BufferGeometry[] = [
    kit.place(kit.cylinder(0.21, 1.45, P.barn, rng, 6, 0.03), {}),
    kit.place(kit.cylinder(0.07, 1.43, '#D4604A', rng, 6, 0.02), { z: 0.17 }),
    // Sharpened wood and its point.
    kit.place(kit.cylinder(0.21, 0.4, '#E2BC85', rng, 6, 0.01, 0.065), { y: -0.92, rx: Math.PI }),
    kit.place(kit.cylinder(0.078, 0.17, P.barn, rng, 6, 0.005, 0.008), { y: -1.19, rx: Math.PI }),
    kit.place(kit.cylinder(0.225, 0.22, P.brass, rng, 14, 0.02), { y: 0.83 }),
    kit.place(kit.torus(0.225, 0.02, '#8A6428', rng), { rx: Math.PI / 2, y: 0.78 }),
    kit.place(kit.torus(0.225, 0.02, '#8A6428', rng), { rx: Math.PI / 2, y: 0.88 }),
    kit.place(kit.cylinder(0.21, 0.27, P.pink, rng, 14, 0.09), { y: 1.07 }),
  ];
  const stick = kit.mesh(body);
  stick.rotation.z = -0.72;
  stick.position.set(0.2, 0.05, 0.3);
  const group = new Group().add(stick);
  return {
    group,
    backing,
    play: (a) => { stick.rotation.z = -0.72 + a * 0.2; },
  };
}

/** Claw hammer drawing a page out of a crate. */
function hammer(rng: kit.Rng): Tool {
  // The crate sits on a shelf against the board.
  const backing: BufferGeometry[] = [
    kit.place(kit.box(2.05, 0.14, 0.75, P.timber, rng, 0.05), { y: -0.93, z: 0.3 }),
    ...[-0.75, 0.75].map((x) => kit.place(kit.box(0.1, 0.5, 0.1, P.timberDark, rng, 0.03), { x, y: -1.1, z: 0.17, rx: 0.75 })),
    ...kit.placeAll(kit.crate(1.3, 0.62, 0.55, rng, '#B98B5C'), { x: -0.25, y: -0.86, z: 0.32 }),
  ];
  for (const [dx, h, rz] of [[-0.45, 0.42, 0.14], [-0.15, 0.55, -0.04], [0.15, 0.36, -0.18]]) {
    backing.push(kit.place(kit.box(0.42, h, 0.04, P.white, rng, 0.012), { x: -0.25 + dx, y: -0.3 + h / 2 - 0.08, z: 0.25, rz }));
  }
  const swing: BufferGeometry[] = [
    // Handle, from grip at the right up to the head.
    kit.tube([V(0.95, -0.25, 0.12), V(0.05, 0.62, 0.12)], 0.1, P.timber, rng, 3),
    kit.tube([V(1.0, -0.3, 0.12), V(0.56, 0.125, 0.12)], 0.135, P.sky, rng, 3),
    kit.place(kit.ball(0.135, P.sky, rng, 2), { x: 1.0, y: -0.3, z: 0.12 }),
    kit.place(kit.box(0.34, 0.36, 0.34, '#AEBAC0', rng, 0.08), { x: 0.02, y: 0.66, z: 0.12, rz: -0.77 }),
    kit.place(kit.cylinder(0.17, 0.34, '#AEBAC0', rng, 12, 0.05), { x: 0.24, y: 0.89, z: 0.12, rz: -0.77 }),
    kit.place(kit.cylinder(0.19, 0.08, '#8E979C', rng, 12, 0.02), { x: 0.36, y: 1.02, z: 0.12, rz: -0.77 }),
    // The split claw.
    ...[-0.08, 0.08].map((dz) => kit.tube([V(-0.1, 0.54, 0.12 + dz), V(-0.4, 0.3, 0.12 + dz), V(-0.52, -0.02, 0.12 + dz)], 0.06, '#AEBAC0', rng, 10)),
  ];
  const page: BufferGeometry[] = [kit.place(kit.box(0.58, 0.72, 0.04, '#FFFDF4', rng, 0.012), { x: -0.55, y: -0.23, z: 0.3, rz: 0.12 })];
  for (let i = 0; i < 4; i++) page.push(kit.place(kit.box(0.36, 0.04, 0.02, i ? P.grey : P.barn, undefined, 0.006), { x: -0.55 - i * 0.015, y: -0.03 - i * 0.13, z: 0.33, rz: 0.12 }));
  const head = kit.mesh([...swing, ...page]);
  const group = new Group().add(head);
  return {
    group,
    backing,
    play: (a) => { head.position.y = a * 0.12; head.rotation.z = -a * 0.06; },
  };
}

/** A film clapper whose top stick opens. */
function clapper(rng: kit.Rng): Tool {
  const stripes = (w: number): BufferGeometry[] => Array.from({ length: 5 }, (_, i) => kit.place(kit.box(0.17, 0.24, 0.02, P.cream, undefined, 0.006), { x: -w / 2 + 0.24 + i * 0.36, z: 0.105, rz: -0.6 }));
  const slate: BufferGeometry[] = [
    kit.place(kit.box(1.85, 1.1, 0.18, P.ink, rng, 0.06), { y: -0.3 }),
    kit.place(kit.box(1.85, 0.27, 0.2, '#28323C', rng, 0.04), { y: 0.34 }),
    ...kit.placeAll(stripes(1.85), { y: 0.34 }),
    // Ruled boxes and a play mark, no words.
    kit.place(kit.box(1.65, 0.03, 0.02, P.cream, undefined, 0.006), { y: -0.14, z: 0.1 }),
    kit.place(kit.box(1.65, 0.03, 0.02, P.cream, undefined, 0.006), { y: -0.46, z: 0.1 }),
    kit.place(kit.box(0.03, 0.3, 0.02, P.cream, undefined, 0.006), { y: -0.62, z: 0.1 }),
    kit.place(kit.cylinder(0.14, 0.02, P.barn, undefined, 3, 0.004), { rx: Math.PI / 2, rz: Math.PI / 2, x: -0.4, y: -0.63, z: 0.11 }),
    kit.place(kit.cylinder(0.09, 0.02, P.sky, undefined, 14, 0.004), { rx: Math.PI / 2, x: 0.45, y: -0.63, z: 0.11 }),
    kit.place(kit.cylinder(0.09, 0.26, P.brass, rng, 10, 0.03), { rx: Math.PI / 2, x: -0.88, y: 0.5 }),
  ];
  const arm = kit.mesh([kit.place(kit.box(1.85, 0.27, 0.2, '#28323C', rng, 0.04), { x: 0.9 }), ...kit.placeAll(stripes(1.85), { x: 0.9 }).map((g) => g)]);
  arm.position.set(-0.9, 0.62, 0.01);
  arm.rotation.z = 0.2;
  const group = new Group().add(kit.mesh(slate), arm);
  return { group, backing: [], play: (a) => { arm.rotation.z = 0.2 + a * 0.3; } };
}

/** An abacus whose beads slide across. */
function abacus(rng: kit.Rng): Tool {
  const frame: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    frame.push(kit.place(kit.box(2.1, 0.2, 0.26, P.timber, rng, 0.07), { y: s * 0.82 }));
    frame.push(kit.place(kit.box(0.2, 1.84, 0.26, P.timber, rng, 0.07), { x: s * 0.98 }));
    for (const t of [-1, 1]) frame.push(kit.place(kit.ball(0.07, P.brass, rng, 1), { x: s * 0.98, y: t * 0.82, z: 0.13 }));
  }
  const rows = [0.49, 0.16, -0.17, -0.5];
  const colors = [P.barn, P.sky, P.cream, '#D9788F'];
  const counts = [3, 4, 2, 5];
  const beads: Mesh[] = [];
  rows.forEach((y, r) => {
    frame.push(kit.place(kit.cylinder(0.025, 1.8, P.brass, rng, 8, 0.006), { rz: Math.PI / 2, y }));
    const left: BufferGeometry[] = [];
    const right: BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const moving = i >= counts[r] - 1;
      const bead = kit.place(kit.ball(0.15, colors[r], rng, 2), {});
      bead.scale(0.78, 1, 1);
      // A gap between the counted and uncounted beads.
      const x = i < counts[r] ? -0.74 + i * 0.235 : 0.74 - (5 - i) * 0.235;
      bead.translate(x, y, 0);
      (moving && i < counts[r] ? right : left).push(bead);
    }
    frame.push(...left);
    const m = kit.mesh(right);
    beads.push(m);
  });
  const group = new Group().add(kit.mesh(frame), ...beads);
  return { group, backing: [], play: (a) => { beads.forEach((b, r) => { b.position.x = a * (6 - counts[r]) * 0.19; }); } };
}

export const TOOLS = [magnifier, pencil, hammer, clapper, abacus];

/* ---------------------------------------------------------------- tags */

export const TAG = { w: 2.76, h: 2.56 };

/** Paper with its two top corners snipped. */
function paper(w: number, h: number, hex: string): Mesh {
  const c = 0.22;
  const s = new Shape();
  s.moveTo(-w / 2, -h / 2).lineTo(w / 2, -h / 2).lineTo(w / 2, h / 2 - c).lineTo(w / 2 - c, h / 2).lineTo(-w / 2 + c, h / 2).lineTo(-w / 2, h / 2 - c).closePath();
  return new Mesh(new ShapeGeometry(s), kit.lit(hex));
}

/**
 * A card tag on two strings. The group's origin is at the hooks, so it sways
 * from them, and the anchor for the words sways with it.
 */
export function tag(rng: kit.Rng): { group: Group; anchor: Object3D } {
  const { w, h } = TAG;
  const top = 0.24;
  const cy = -top - h / 2;
  const group = new Group();
  const parts: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    parts.push(kit.tube([V(s * 0.45, 0.02, 0.02), V(s * 0.62, -top - 0.06, 0.05)], 0.022, '#D8C49A', rng, 3));
    parts.push(kit.place(kit.torus(0.065, 0.024, P.brass, rng, Math.PI * 2, 12), { x: s * 0.62, y: -top - 0.07, z: 0.045 }));
  }
  // A wooden backing board a little larger than the card.
  parts.push(kit.place(kit.box(w + 0.13, h + 0.1, 0.09, P.timber, rng, 0.04), { y: cy, z: -0.05 }));
  const card = paper(w, h, '#EFD9A8');
  card.position.set(0, cy, 0.005);
  const anchor = new Object3D();
  anchor.position.set(0, cy - 0.06, 0.03);
  group.add(kit.mesh(parts), card, anchor);
  return { group, anchor };
}

/** A painted picture of the tool, no words, for a tag whose text is elsewhere. */
export function mark(kind: number): Mesh {
  const disc = (r: number, x: number, y: number, hex: string) => kit.place(kit.cylinder(r, 0.012, hex, undefined, 20, 0.004), { rx: Math.PI / 2, x, y });
  const bar = (w: number, h: number, x: number, y: number, hex: string, rz = 0) => kit.place(kit.box(w, h, 0.012, hex, undefined, 0.005), { x, y, rz });
  const ink = '#8A5A32';
  const list: BufferGeometry[] = [];
  if (kind === 0) list.push(disc(0.42, -0.1, 0.12, ink), disc(0.3, -0.1, 0.12, '#EFD9A8'), bar(0.55, 0.16, 0.34, -0.32, ink, -Math.PI / 4));
  else if (kind === 1) list.push(bar(0.3, 0.14, -0.26, -0.12, P.barn, -0.8), bar(0.82, 0.14, 0.14, 0.06, P.barn, 0.8));
  else if (kind === 2) {
    list.push(bar(0.7, 0.92, 0, 0, ink), bar(0.56, 0.78, 0, 0, '#FFFDF4'));
    for (let i = 0; i < 4; i++) list.push(bar(0.36, 0.05, 0, 0.22 - i * 0.15, ink));
  } else if (kind === 3) list.push(disc(0.48, 0, 0, P.navy), kit.place(kit.cylinder(0.27, 0.012, P.cream, undefined, 3, 0.004), { rx: Math.PI / 2, rz: Math.PI / 2, x: 0.04 }));
  else {
    for (let r = 0; r < 3; r++) {
      const y = 0.28 - r * 0.28;
      list.push(bar(1.0, 0.035, 0, y, ink));
      for (let i = 0; i < 4; i++) if (i !== (r % 2) + 1) list.push(disc(0.1, -0.36 + i * 0.24, y, [P.barn, P.sky, P.pineLight][r]));
    }
  }
  // Later shapes sit in front of earlier ones, so none fight for depth.
  list.forEach((g, i) => g.translate(0, 0, i * 0.0022));
  return kit.mesh(list, false);
}
