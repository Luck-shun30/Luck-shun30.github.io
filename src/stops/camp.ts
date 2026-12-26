/**
 * The camp: six ridge tents in six paints round a stone-ringed fire. The three
 * big front flaps carry the work; a log sign by the fire carries the mentoring
 * and the button that lights the six lanterns.
 */
import {
  AdditiveBlending, BufferGeometry, Color, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  Object3D, type Sprite,
} from 'three';
import * as kit from '../kit.ts';
import { terrace } from '../path.ts';
import type { Board, Frame, Hotspot, Stop } from '../types.ts';
import { BIG, SMALL, V, guy, ridgeTent, sheet, triangle, wallTent, type Paint } from './camp-tent.ts';
import { campProps, campSign, deck, FIRE, LEDGE } from './camp-props.ts';
import { emblem } from './camp-marks.ts';

const P = kit.P;

interface Pitch { x: number; y: number; z: number; ry: number; s?: number; paint: Paint; big: boolean }

const DECK = 1.1;

/** Left to right, which is also the order the lanterns light in. */
const TENTS: Pitch[] = [
  { x: -5.0, y: 0, z: 3.5, ry: 0.36, s: 0.92, big: false, paint: { main: '#D9788F', trim: '#F0DCC8' } },
  { x: -4.6, y: DECK, z: 0.35, ry: 0.19, big: true, paint: { main: P.barn, trim: '#E7C9A0' } },
  { x: -2.45, y: LEDGE, z: -3.2, ry: 0.06, big: false, paint: { main: '#6E9A4E', trim: '#D9E2B0' } },
  { x: 0, y: 0, z: -0.95, ry: 0, big: true, paint: { main: '#C0902F', trim: '#F0DCB0' } },
  { x: 2.45, y: LEDGE, z: -3.2, ry: -0.06, big: false, paint: { main: '#D9703C', trim: '#F2D7AE' } },
  { x: 4.6, y: DECK, z: 0.35, ry: -0.19, big: true, paint: { main: P.sky, trim: '#D5E4E8' } },
];
const PROP = -0.15;
/** The faces, in the order of the big tents above. */
const LETTERED = ['#tent-agency', '#tent-thirumalai', '#tent-supreme'];

/** Flap: hangs from the eave; the panel is the flat part that takes the text. */
const FLAP = { w: 3.62, h: 2.58, top: 2.86 };

const world = (p: Pitch, x: number, y: number, z: number) =>
  V(x, y, z).multiplyScalar(p.s ?? 1).applyAxisAngle(V(0, 1, 0), p.ry).add(V(p.x, p.y, p.z));

const stand = <T extends BufferGeometry>(list: T[], p: Pitch): T[] => kit.placeAll(list, { s: p.s, ry: p.ry, x: p.x, y: p.y, z: p.z }) as T[];

const hang = (p: Pitch) => (p.big ? { y: 3.42, z: 0.32, s: 0.85 } : { y: 1.16, z: 0.24, s: 0.68 });

/* ---------------------------------------------------------------- the flap */

/**
 * The open front flap: unlit canvas with soft folds, so ink on it keeps its
 * contrast at night, inside a painted hem with stitching, rolled at the top.
 */
function flap(paint: Paint, seed: number) {
  const rng = kit.seeded(seed);
  const { w, h } = FLAP;
  const root = new Group();
  const cloth = sheet((u, v) => V((u - 0.5) * w, -h + h * v, 0), 24, 12, P.white, undefined, 0.02);
  const pos = cloth.attributes.position;
  const colors = cloth.attributes.color;
  const base = new Color('#E6D5AE');
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / w + 0.5;
    const v = pos.getY(i) / h + 1;
    const fold = Math.sin(u * Math.PI * 6) * 0.018 + Math.sin(u * 17 + v * 5) * 0.008;
    const rim = Math.max(0, Math.abs(u - 0.5) - 0.4) * 0.9 + Math.max(0, v - 0.86) * 0.7;
    c.copy(base).offsetHSL(0, 0, fold - rim * 0.5);
    colors.setXYZ(i, c.r, c.g, c.b);
  }
  const panel = new Mesh(cloth, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  root.add(panel);

  const trim: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    trim.push(kit.tube([V(s * w / 2, 0, 0), V(s * (w / 2 + 0.03), -h / 2, 0.01), V(s * w / 2, -h, 0)], 0.065, paint.main, rng, 10));
    for (let i = 0; i < 9; i++) trim.push(kit.place(kit.box(0.03, 0.12, 0.02, P.timberDark, undefined, 0.008), { x: s * (w / 2 - 0.12), y: -0.24 - i * 0.24, z: 0.02 }));
    // Toggles that would tie the flap shut.
    trim.push(kit.place(kit.cylinder(0.05, 0.22, P.timber, rng, 8, 0.02), { x: s * (w / 2 - 0.05), y: -h + 0.05, z: 0.08, rz: s * 0.5 }));
  }
  trim.push(kit.place(kit.cylinder(0.13, w + 0.16, paint.main, rng, 10, 0.05), { rz: Math.PI / 2, y: 0.05, z: 0.02 }));
  for (const x of [-1.35, 1.35]) trim.push(kit.place(kit.torus(0.14, 0.03, '#D8C49A', rng, Math.PI * 2, 12), { ry: Math.PI / 2, x, y: 0.05, z: 0.02 }));
  root.add(kit.mesh(trim, false));

  // The hem below the panel, the part that waves.
  const hem = sheet((u, v) => {
    const scallop = Math.abs(Math.sin(u * Math.PI * 9));
    return V((u - 0.5) * w, -h - (1 - v) * (0.1 + 0.11 * scallop), 0);
  }, 36, 2, paint.main, rng, 0.03);
  const fringe = kit.mesh(hem, false);
  const rest = Float32Array.from(hem.attributes.position.array);
  root.add(fringe);

  const anchor = new Object3D();
  anchor.position.set(0, -h / 2, 0.05);
  root.add(anchor);

  const wave = (amount: number, time: number) => {
    const p = hem.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const free = Math.max(0, -h - rest[i * 3 + 1]) / 0.2;
      p.setZ(i, rest[i * 3 + 2] + Math.sin(rest[i * 3] * 3.2 - time * 5) * 0.09 * free * amount);
    }
    p.needsUpdate = true;
  };
  return { root, anchor, panel, wave };
}

/* ---------------------------------------------------------------- lanterns */

const DARK = new Color('#26343E');
const LIT = new Color(P.lamp);

/** Six panes of glass in one mesh, each recoloured on its own. */
function lanternGlass() {
  const parts: BufferGeometry[] = [];
  const counts: number[] = [];
  for (const p of TENTS) {
    const at = hang(p);
    const g = kit.cylinder(0.125, 0.32, P.white, undefined, 10, 0.05);
    g.scale(at.s, at.s, at.s);
    const w = world(p, 0, at.y, at.z);
    g.translate(w.x, w.y, w.z);
    parts.push(g);
    counts.push(g.attributes.position.count);
  }
  const geometry = kit.merge(parts);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
  const colors = geometry.attributes.color;
  const c = new Color();
  const set = (i: number, level: number) => {
    let start = 0;
    for (let k = 0; k < i; k++) start += counts[k];
    c.copy(DARK).lerp(LIT, level);
    for (let v = start; v < start + counts[i]; v++) colors.setXYZ(v, c.r, c.g, c.b);
    colors.needsUpdate = true;
  };
  return { mesh, set };
}

/** Light through the canvas: additive shells over each tent, black while unlit. */
function tentGlow() {
  const parts: BufferGeometry[] = [];
  const ranges: { from: number; to: number; base: Float32Array }[] = [];
  let from = 0;
  const warm = new Color('#FF9A3C').multiplyScalar(0.55);
  for (const p of TENTS) {
    const own: { g: BufferGeometry; k: (x: number, y: number, z: number) => number }[] = [];
    const size = p.big ? BIG : SMALL;
    const h = size.w / 2;
    if (p.big) {
      const { eave, peak, depth, w } = BIG;
      // The open doorway behind the flap.
      own.push({ g: sheet((u, v) => V((u - 0.5) * (w - 0.1), 0.1 + (eave - 0.1) * v, -depth + 0.06), 8, 6, P.white, undefined, 0.01), k: (x, y) => 0.85 * Math.max(0.15, 1 - Math.hypot(x * 0.45, y - 1.1) / 2) });
      own.push({ g: triangle(V(-h + 0.1, eave, 0.09), V(h - 0.1, eave, 0.09), V(0, peak - 0.14, 0.09), P.white), k: (x, y) => 0.55 * Math.max(0, 1 - Math.hypot(x * 0.6, y - 3.3) / 1.4) });
      for (const s of [-1, 1]) {
        own.push({
          g: sheet((u, v) => {
            const uu = s < 0 ? u : 1 - u;
            const sag = Math.sin(Math.PI * v) * 0.2;
            return V(s * (h + 0.16) * (1 - uu), eave + 0.04 + (peak - eave + 0.04) * uu - sag * (0.35 + 0.65 * uu) - Math.sin(Math.PI * uu) * 0.07, 0.1 - (depth + 0.2) * v);
          }, 6, 6, P.white, undefined, 0.01),
          k: (_x, _y, z) => 0.3 * Math.max(0.2, Math.sin(Math.PI * Math.min(1, Math.max(0, -z / depth)))),
        });
      }
    } else {
      const { peak, depth } = SMALL;
      own.push({ g: triangle(V(-h + 0.1, 0.1, -depth + 0.14), V(h - 0.1, 0.1, -depth + 0.14), V(0, peak - 0.16, -depth + 0.14), P.white), k: (x, y) => Math.max(0.25, 1 - Math.hypot(x, y - 0.7) / 1.4) });
      for (const s of [-1, 1]) {
        own.push({
          g: sheet((u, v) => {
            const uu = s < 0 ? u : 1 - u;
            return V(s * (h * (1 - uu) + 0.04), 0.08 + (peak - 0.04) * uu - Math.sin(Math.PI * v) * 0.2 * uu, 0.1 - depth * v);
          }, 6, 6, P.white, undefined, 0.01),
          k: (_x, y) => 0.42 * Math.max(0.25, 1 - y / peak),
        });
      }
    }
    // A pool of light on the ground before the door.
    const rings = sheet((u, v) => {
      const a = u * Math.PI * 2;
      return V(Math.cos(a) * v * h * 1.05, 0.03, 0.55 - Math.sin(a) * v * 0.8);
    }, 20, 5, P.white, undefined, 0.002);
    own.push({ g: rings, k: (x, _y, z) => 0.3 * Math.max(0, 1 - Math.hypot(x / (h * 1.05), (z - 0.55) / 0.8)) });

    for (const { g, k } of own) {
      const pos = g.attributes.position;
      const base = new Float32Array(pos.count * 3);
      for (let i = 0; i < pos.count; i++) {
        const f = k(pos.getX(i), pos.getY(i), pos.getZ(i));
        base.set([warm.r * f, warm.g * f, warm.b * f], i * 3);
      }
      stand([g], p);
      parts.push(g);
      ranges.push({ from, to: from + pos.count, base });
      from += pos.count;
    }
  }
  const per = ranges.length;
  const owner: number[] = [];
  TENTS.forEach((p, i) => { for (let k = 0; k < (p.big ? 5 : 4); k++) owner.push(i); });
  if (owner.length !== per) throw new Error('camp: glow parts');
  const geometry = kit.merge(parts);
  const colors = geometry.attributes.color;
  (colors.array as Float32Array).fill(0);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false,
  }));
  mesh.renderOrder = 1;
  const set = (tent: number, level: number) => {
    ranges.forEach((r, n) => {
      if (owner[n] !== tent) return;
      for (let v = r.from; v < r.to; v++) {
        const b = (v - r.from) * 3;
        colors.setXYZ(v, r.base[b] * level, r.base[b + 1] * level, r.base[b + 2] * level);
      }
    });
    colors.needsUpdate = true;
  };
  return { mesh, set };
}

/* ---------------------------------------------------------------- the fire */

function flame(r: number, h: number, hex: string): Mesh {
  const g = kit.lathe([[0.001, 0], [r * 0.75, h * 0.08], [r, h * 0.26], [r * 0.66, h * 0.52], [r * 0.28, h * 0.76], [0.001, h]], 7, P.white);
  const m = new Mesh(g, kit.lit(hex));
  return m;
}

function fire() {
  const root = new Group();
  root.position.set(FIRE.x, 0.16, FIRE.z);
  const tongues = [
    { m: flame(0.34, 1.0, '#E0481F'), x: 0, z: -0.05, k: 0 },
    { m: flame(0.22, 0.72, '#FF7A2E'), x: -0.18, z: 0.14, k: 2.1 },
    { m: flame(0.2, 0.62, '#FF8F38'), x: 0.22, z: 0.1, k: 4.4 },
    { m: flame(0.13, 0.42, '#FFB066'), x: 0.02, z: 0.22, k: 1.2 },
  ];
  for (const t of tongues) {
    t.m.position.set(t.x, 0, t.z);
    root.add(t.m);
  }
  const halo = kit.glow('#FF7A2E', 3.2, 0.5);
  halo.position.y = 0.5;
  const light = kit.lightSource({ color: '#FF8438', intensity: 11, distance: 12 });
  light.position.set(0, 1.2, 0.3);
  root.add(halo, light);

  const dummy = new Object3D();
  const embers = new InstancedMesh(kit.ball(0.03, P.white, undefined, 0), kit.lit('#FFA04A'), 14);
  const smoke = new InstancedMesh(kit.ball(0.085, P.white, undefined, 1), new MeshBasicMaterial({ color: '#8FA3AE', transparent: true, opacity: 0.11, depthWrite: false }), 7);
  embers.frustumCulled = smoke.frustumCulled = false;
  root.add(embers, smoke);

  const move = (time: number) => {
    for (const { m, k } of tongues) {
      const a = Math.sin(time * 3.1 + k);
      const b = Math.sin(time * 5.3 + k * 2);
      m.scale.set(1 + b * 0.06, 1 + a * 0.13 + b * 0.05, 1 + b * 0.06);
      m.rotation.z = a * 0.07;
    }
    for (let i = 0; i < 14; i++) {
      const t = (time * 0.32 + i * 0.137) % 1;
      dummy.position.set(Math.sin(i * 2.4 + t * 3) * (0.15 + t * 0.35), 0.4 + t * 1.25, Math.cos(i * 1.7 + t * 2) * 0.2);
      dummy.scale.setScalar((1 - t) * (0.7 + (i % 3) * 0.3));
      dummy.updateMatrix();
      embers.setMatrixAt(i, dummy.matrix);
    }
    // Smoke stays low: above it is the middle flap's lettering.
    for (let i = 0; i < 7; i++) {
      const t = (time * 0.14 + i / 7) % 1;
      dummy.position.set(Math.sin(i * 3 + t * 2.5) * 0.18 + t * 0.35, 0.95 + t * 0.65, -0.15);
      dummy.scale.setScalar(Math.sin(t * Math.PI) * (0.7 + t));
      dummy.updateMatrix();
      smoke.setMatrixAt(i, dummy.matrix);
    }
    embers.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true;
  };
  move(1.3);
  return { root, move, halo };
}

/* ---------------------------------------------------------------- build */

export function build(): Stop {
  const { width, depth } = terrace('camp');
  const rng = kit.seeded(203);
  const statics: BufferGeometry[] = [...campProps(width, depth)];
  const dynamics = new Group();
  const boards: Board[] = [];
  const hotspots: Hotspot[] = [];

  // Tents, and the hardware each lantern hangs from.
  const frame = (kit.lantern(P.amber).children[0] as Mesh).geometry;
  TENTS.forEach((p) => {
    statics.push(...stand(p.big ? wallTent(p.paint, rng) : ridgeTent(p.paint, rng), p));
    const at = hang(p);
    const hook = [
      kit.place(frame.clone(), { s: at.s, y: at.y, z: at.z }),
      kit.tube([V(0, at.y + 0.42 * at.s, at.z), V(0, at.y + 0.5 * at.s, p.big ? 0.1 : 0.16)], 0.022, P.ink, undefined, 4),
    ];
    statics.push(...stand(hook, p));
  });
  for (const p of TENTS) if (p.big && p.y > 0) statics.push(...stand(deck(BIG.w + 0.45, BIG.depth + 0.7, p.y, rng).map((g) => g.translate(0, -p.y, -0.85)), p));
  // Guys that hold the flaps out.
  for (const p of TENTS) {
    if (!p.big) continue;
    for (const s of [-1, 1]) statics.push(...stand(guy(V(s * (FLAP.w / 2 - 0.05), 0.55, 0.3), V(s * (BIG.w / 2 + 0.12), -p.y, 0.95), rng), p));
  }

  // The lettered flaps.
  const flaps = TENTS.filter((p) => p.big).map((p, i) => {
    const f = flap(p.paint, 60 + i);
    const at = world(p, 0, FLAP.top, 0.22);
    const yaw = new Group();
    yaw.position.copy(at);
    yaw.rotation.y = p.ry;
    // Propped out at the foot, so it faces a camera that looks down.
    f.root.rotation.x = PROP;
    yaw.add(f.root);
    dynamics.add(yaw);
    boards.push({ element: LETTERED[i], anchor: f.anchor, width: FLAP.w - 0.22, height: FLAP.h - 0.14, cssWidth: 320, portrait: { cssWidth: 320 } });
    const mark = emblem(i);
    mark.position.set(0, -FLAP.h / 2, 0.035);
    f.root.add(mark);
    const live = { ...f, mark, hover: 0 };
    // Hovering the lettering ripples the cloth. Nothing to click, so no pick shape.
    hotspots.push({ object: new Object3D(), control: LETTERED[i], onHover: (a) => { live.hover = a; } });
    return live;
  });

  // A broad sign for wide screens and a taller one for phones, on one spot.
  const sign = campSign(kit.seeded(204), 4.4, 2.7);
  const tall = campSign(kit.seeded(206), 3.6, 3.3, 4.2);
  const signMarks = [sign, tall].map((s) => {
    const mark = emblem(3);
    mark.position.z = 0.045;
    s.object.add(mark);
    dynamics.add(s.object);
    return mark;
  });
  boards.push({
    element: '#camp-sign', anchor: sign.anchor, object: sign.object, width: sign.width, height: sign.height, cssWidth: 430,
    portrait: { anchor: tall.anchor, object: tall.object, width: tall.width, height: tall.height, cssWidth: 352 },
  });

  const glass = lanternGlass();
  const shine = tentGlow();
  const halos: Sprite[] = TENTS.map((p) => {
    const at = hang(p);
    const s = kit.glow('#FFB04A', p.big ? 1.5 : 1.15, 0.55);
    s.position.copy(world(p, 0, at.y, at.z + 0.12));
    s.visible = false;
    dynamics.add(s);
    return s;
  });
  const flames = fire();
  dynamics.add(flames.root, shine.mesh);

  // Clicking any lantern (or the lit one on the sign) uses the sign's button.
  const lamps = new Group().add(glass.mesh, sign.lamp);
  dynamics.add(lamps);
  const levels = TENTS.map(() => 0);
  levels.forEach((_, i) => glass.set(i, 0));
  let on = false;
  let since = 100;
  let toggled = false;
  let lampHover = 0;
  let drawn = -1;
  hotspots.push({
    object: lamps,
    control: '#lantern-button',
    onHover: (a) => { lampHover = a; },
    onActivate: () => { on = !on; since = 0; toggled = true; },
  });

  return {
    id: 'camp',
    statics,
    dynamics,
    boards,
    hotspots,
    update(f: Frame) {
      let moving = false;
      since += f.dt;
      levels.forEach((level, i) => {
        const due = f.reducedMotion || since >= i * 0.18;
        if (!due) { moving = true; return; }
        const goal = on ? 1 : 0;
        if (level === goal) return;
        const next = f.reducedMotion ? goal : goal > level ? Math.min(1, level + f.dt * 5) : Math.max(0, level - f.dt * 5);
        levels[i] = next;
        glass.set(i, next);
        shine.set(i, next);
        halos[i].visible = next > 0;
        halos[i].material.opacity = 0.55 * next;
        moving = true;
      });
      if (toggled) { toggled = false; moving = true; }
      if (lampHover !== drawn) {
        sign.lamp.scale.setScalar(1 + lampHover * 0.16);
        drawn = lampHover;
        moving = true;
      }
      // A painted mark fills a face while its words are elsewhere.
      const tents = f.view === 'camp:tents';
      const marks: [Object3D, boolean][] = [
        ...signMarks.map((m): [Object3D, boolean] => [m, f.view !== 'camp:fire']),
        ...flaps.map((x, i): [Object3D, boolean] => [x.mark, !tents && f.view !== `camp:${LETTERED[i].slice(6)}`]),
      ];
      for (const [mark, show] of marks) {
        if (mark.visible === show) continue;
        mark.visible = show;
        moving = true;
      }
      for (const flapped of flaps) {
        const a = flapped.hover;
        const still = f.reducedMotion;
        const swing = PROP + a * (-0.045 - (still ? 0 : Math.sin(f.time * 3.4) * 0.035));
        if (flapped.root.rotation.x !== swing) {
          flapped.root.rotation.x = swing;
          flapped.wave(still ? 0 : a, f.time);
          moving = true;
        }
      }
      if (!f.reducedMotion && f.near > 0) {
        flames.move(f.time);
        moving = true;
      }
      return moving;
    },
  };
}
