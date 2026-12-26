/**
 * Painted wooden toy kit. Every function returns painted, indexed geometry with
 * position, normal and colour only, so anything can be merged with anything.
 * Must run in plain Node (the bake script builds the world there).
 */
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DataTexture,
  Group, IcosahedronGeometry, LatheGeometry, LinearFilter, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, PlaneGeometry, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry,
  TubeGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const P = {
  pine: '#1F4D45', pineLight: '#2F6B58', moss: '#5E8450', timber: '#A8623A', timberDark: '#6B3D28',
  rock: '#5C6B73', rockLight: '#8697A0', cream: '#F3E6CC', barn: '#B5412F', sky: '#4F8FB5',
  ink: '#14202B', lamp: '#FFC84A', amber: '#C9803A', snow: '#DCEBF2', brass: '#B8893A',
  navy: '#24456E', grey: '#8E979C', pink: '#E47C9A', white: '#F7F1E3', black: '#1C242C',
} as const;

export type Rng = () => number;

/** mulberry32: identical sequence on every machine. */
export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The one matte material for painted geometry. `ao` is the baked shading, 1 = open. */
export const paintMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0 });
paintMaterial.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float ao;\nvarying float vAo;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAo = ao;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vAo;')
    .replace(
      '#include <color_fragment>',
      // Shade shifts towards a cool blue-green, never to black.
      '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(0.16, 0.30, 0.34), vec3(1.0), vAo);',
    );
};

const tmp = new Color();

/** Writes one flat colour into the vertex colours, with optional seeded variation. */
export function paint(geometry: BufferGeometry, hex: string, rng?: Rng, amount = 0.05): BufferGeometry {
  tmp.set(hex);
  if (rng) tmp.offsetHSL((rng() - 0.5) * amount * 0.25, (rng() - 0.5) * amount, (rng() - 0.5) * amount);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.deleteAttribute('uv');
  if (!geometry.attributes.ao) geometry.setAttribute('ao', new BufferAttribute(new Float32Array(count).fill(1), 1));
  if (!geometry.index) {
    const index = new Uint32Array(count);
    for (let i = 0; i < count; i++) index[i] = i;
    geometry.setIndex(new BufferAttribute(index, 1));
  }
  geometry.clearGroups();
  return geometry;
}

export interface At {
  x?: number; y?: number; z?: number;
  rx?: number; ry?: number; rz?: number;
  s?: number;
}

/** Scale, then rotate X, Z, Y (tilt first, turn last), then move. Returns the same geometry. */
export function place<T extends BufferGeometry>(g: T, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1 }: At): T {
  if (s !== 1) g.scale(s, s, s);
  if (rx) g.rotateX(rx);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

export function placeAll(list: BufferGeometry[], at: At): BufferGeometry[] {
  for (const g of list) place(g, at);
  return list;
}

export function merge(list: BufferGeometry[]): BufferGeometry {
  const out = mergeGeometries(list, false);
  if (!out) throw new Error('merge: mismatched geometry attributes');
  return out;
}

/** Merged painted mesh for dynamics. */
export function mesh(list: BufferGeometry[] | BufferGeometry, cast = true): Mesh {
  const m = new Mesh(Array.isArray(list) ? merge(list) : list, paintMaterial);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}

/* ---------------------------------------------------------------- shapes */

function knots(len: number, r: number, maxSeg: number): number[] {
  const h = len / 2;
  const inner = len - 2 * r;
  const n = Math.max(1, Math.ceil(inner / maxSeg));
  const out = [-h];
  for (let i = 0; i <= n; i++) out.push(-h + r + (inner * i) / n);
  out.push(h);
  return out;
}

/** Box with rounded bevels, centred on the origin. Large faces are tessellated for baked shading. */
export function box(w: number, h: number, d: number, hex: string, rng?: Rng, bevel = 0.06, maxSeg = 0.9): BufferGeometry {
  const r = Math.min(bevel, w * 0.45, h * 0.45, d * 0.45);
  const half = [w / 2, h / 2, d / 2];
  const k = [knots(w, r, maxSeg), knots(h, r, maxSeg), knots(d, r, maxSeg)];
  const pos: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3;
    const v = (a + 2) % 3;
    for (const s of [1, -1]) {
      const base = pos.length / 3;
      for (const cv of k[v]) {
        for (const cu of k[u]) {
          const p = [0, 0, 0];
          p[a] = s * half[a];
          p[u] = cu;
          p[v] = cv;
          const inner = p.map((c, i) => Math.max(-half[i] + r, Math.min(half[i] - r, c)));
          const dv = p.map((c, i) => c - inner[i]);
          const l = Math.hypot(dv[0], dv[1], dv[2]) || 1;
          for (let i = 0; i < 3; i++) {
            pos.push(inner[i] + (dv[i] / l) * r);
            nor.push(dv[i] / l);
          }
        }
      }
      const nu = k[u].length;
      for (let j = 0; j < k[v].length - 1; j++) {
        for (let i = 0; i < nu - 1; i++) {
          const q = base + j * nu + i;
          if (s > 0) idx.push(q, q + 1, q + nu + 1, q, q + nu + 1, q + nu);
          else idx.push(q, q + nu + 1, q + 1, q, q + nu, q + nu + 1);
        }
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setIndex(idx);
  return paint(g, hex, rng);
}

/** Surface of revolution from [radius, height] pairs, bottom to top. */
export function lathe(profile: [number, number][], segments: number, hex: string, rng?: Rng, phiStart = 0, phiLength = Math.PI * 2): BufferGeometry {
  const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), segments, phiStart, phiLength);
  return paint(g, hex, rng);
}

/** Cylinder with soft rims, centred on the origin. `top` defaults to the bottom radius. */
export function cylinder(radius: number, height: number, hex: string, rng?: Rng, segments = 16, bevel = 0.05, top = radius): BufferGeometry {
  const b = Math.min(bevel, radius * 0.4, top * 0.4, height * 0.4);
  const h = height / 2;
  const profile: [number, number][] = [[0, -h], [radius - b * 2, -h], [radius - b, -h], [radius, -h + b]];
  const n = Math.max(1, Math.ceil(height / 0.8));
  for (let i = 1; i < n; i++) profile.push([radius + (top - radius) * (i / n), -h + height * (i / n)]);
  profile.push([top, h - b], [top - b, h], [Math.max(0, top - b * 2), h], [0, h]);
  return lathe(profile, segments, hex, rng);
}

export function ball(radius: number, hex: string, rng?: Rng, detail = 2, squash = 1): BufferGeometry {
  const g = new IcosahedronGeometry(radius, detail);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = new Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    p.setXYZ(i, v.x * radius, v.y * radius * squash, v.z * radius);
    const m = new Vector3(v.x, v.y / squash, v.z).normalize();
    n.setXYZ(i, m.x, m.y, m.z);
  }
  return paint(g, hex, rng);
}

export function torus(radius: number, tube: number, hex: string, rng?: Rng, arc = Math.PI * 2, segments = 24): BufferGeometry {
  return paint(new TorusGeometry(radius, tube, 7, segments, arc), hex, rng);
}

/** Round tube along points: ropes, handles, cables. */
export function tube(points: Vector3[], radius: number, hex: string, rng?: Rng, segments = 16): BufferGeometry {
  return paint(new TubeGeometry(new CatmullRomCurve3(points), segments, radius, 6, false), hex, rng);
}

/** A wall of separate planks standing side by side, its base centred on the origin. */
export function plankWall(width: number, height: number, thickness: number, rng: Rng, hex: string = P.timber, plank = 0.55): BufferGeometry[] {
  const n = Math.max(1, Math.round(width / plank));
  const w = width / n;
  const out: BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const h = height - rng() * 0.05;
    out.push(place(box(w - 0.025, h, thickness, hex, rng, 0.04), {
      x: -width / 2 + w * (i + 0.5), y: h / 2, z: (rng() - 0.5) * 0.03,
    }));
  }
  return out;
}

/** Round log lying along X, with pale end grain. */
export function log(length: number, radius: number, rng: Rng, hex: string = P.timberDark): BufferGeometry[] {
  const body = place(cylinder(radius, length, hex, rng, 10, radius * 0.18), { rz: Math.PI / 2 });
  const ends = [-1, 1].map((s) => place(cylinder(radius * 0.72, 0.02, '#D9AE78', rng, 10, 0.008), { rz: Math.PI / 2, x: s * (length / 2) }));
  return [body, ...ends];
}

/** Faceted boulder sitting with its centre at the origin. */
export function rock(radius: number, rng: Rng, hex: string = P.rock): BufferGeometry {
  const g = new IcosahedronGeometry(radius, radius < 0.46 ? 0 : 1);
  const p = g.attributes.position;
  const seed = Math.floor(rng() * 1e9);
  const cache = new Map<string, number>();
  const sx = 0.85 + rng() * 0.4;
  const sy = 0.6 + rng() * 0.3;
  const sz = 0.85 + rng() * 0.4;
  for (let i = 0; i < p.count; i++) {
    const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    let k = cache.get(key);
    if (k === undefined) cache.set(key, (k = 0.78 + seeded(seed + cache.size)() * 0.4));
    p.setXYZ(i, p.getX(i) * k * sx, p.getY(i) * k * sy, p.getZ(i) * k * sz);
  }
  g.computeVertexNormals();
  return paint(g, hex, rng, 0.09);
}

/**
 * Pine of stacked chunky cones, base on the origin, about `height` tall.
 * Variants: 0 tall, 1 round, 2 young, 3 snow-dusted tall.
 */
export function pine(height: number, variant: number, rng: Rng, segments = 9): BufferGeometry[] {
  const v = variant % 4;
  const tiers = v === 1 ? 3 : v === 2 ? 3 : 4;
  const width = height * (v === 1 ? 0.36 : v === 2 ? 0.3 : 0.27);
  const green = v === 2 ? P.pineLight : v === 1 ? '#28604F' : P.pine;
  const out = [place(cylinder(height * 0.055, height * 0.25, P.timberDark, rng, 7, 0.02), { y: height * 0.12 })];
  const base = height * 0.18;
  const span = height - base;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const r = width * (1 - t * 0.62);
    const y = base + span * t * 0.86;
    const th = (span / tiers) * 1.75 * (1 - t * 0.12);
    const top = Math.min(height, y + th);
    const g = lathe([[0, y + th * 0.14], [r * 0.72, y - th * 0.03], [r, y + th * 0.07], [r * 0.93, y + th * 0.16], [r * 0.42, y + th * 0.55], [0.001, top]], segments, green, rng);
    place(g, { ry: rng() * 6.283 });
    out.push(g);
    if (v === 3 && i > 0) {
      out.push(lathe([[r * 0.5, y + th * 0.52], [r * 0.44, y + th * 0.6], [0.001, top + 0.04]], segments, P.snow, rng));
    }
  }
  return out;
}

/** A rounded shrub of three soft mounds, base on the origin. */
export function bush(radius: number, rng: Rng, hex: string = P.pineLight): BufferGeometry[] {
  return [[0, 0, 1], [0.75, 0.2, 0.68], [-0.6, -0.35, 0.6]].map(([dx, dz, k]) => {
    const r = radius * k;
    return place(lathe([[0.001, 0], [r * 0.82, 0.02], [r, r * 0.4], [r * 0.72, r * 0.82], [0.001, r]], 7, hex, rng), { x: dx * radius, z: dz * radius, ry: rng() });
  });
}

export function tuft(rng: Rng, hex: string = '#86AD66'): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  const n = 4 + Math.floor(rng() * 2);
  for (let i = 0; i < n; i++) {
    const h = 0.18 + rng() * 0.22;
    const a = (i / n) * 6.283 + rng();
    out.push(place(lathe([[0.001, 0], [0.045, 0.03], [0.001, h]], 4, hex, rng), {
      x: Math.cos(a) * 0.09, z: Math.sin(a) * 0.09, rz: -Math.cos(a) * 0.45, rx: Math.sin(a) * 0.45,
    }));
  }
  return out;
}

export function mushroom(rng: Rng, hex: string = P.barn, s = 1): BufferGeometry[] {
  const h = 0.22 * s;
  const out = [
    place(cylinder(0.055 * s, h, P.cream, rng, 8, 0.02), { y: h / 2 }),
    lathe([[0.001, h * 0.9], [0.17 * s, h * 0.88], [0.18 * s, h], [0.12 * s, h + 0.09 * s], [0.001, h + 0.13 * s]], 10, hex, rng),
  ];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + rng();
    out.push(place(ball(0.024 * s, P.white, rng, 0), { x: Math.cos(a) * 0.1 * s, z: Math.sin(a) * 0.1 * s, y: h + 0.08 * s }));
  }
  return out;
}

/** Posts at `points` (ground positions) with a sagging rope between neighbours. */
export function ropeFence(points: Vector3[], rng: Rng, height = 0.85): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  points.forEach((p, i) => {
    out.push(place(cylinder(0.09, height + 0.3, P.timberDark, rng, 8, 0.04), { x: p.x, y: p.y + height / 2 - 0.15, z: p.z }));
    out.push(place(ball(0.11, P.timber, rng, 1, 0.8), { x: p.x, y: p.y + height + 0.02, z: p.z }));
    const q = points[i + 1];
    if (!q) return;
    const a = p.clone().setY(p.y + height - 0.12);
    const b = q.clone().setY(q.y + height - 0.12);
    const m = a.clone().lerp(b, 0.5);
    m.y -= 0.18;
    out.push(tube([a, m, b], 0.028, '#D8C49A', rng, 8));
  });
  return out;
}

/** Scatter of stones, tufts and the odd mushroom over a rectangle, avoiding the given circles. */
export function scatter(rng: Rng, width: number, depth: number, count: number, avoid: [number, number, number][] = []): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const x = (rng() - 0.5) * width;
    const z = (rng() - 0.5) * depth;
    if (avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r)) continue;
    const k = rng();
    if (k < 0.55) out.push(...placeAll(tuft(rng, rng() < 0.5 ? '#7FA761' : '#98B872'), { x, z }));
    else if (k < 0.9) {
      const r = 0.07 + rng() * 0.16;
      out.push(place(rock(r, rng, rng() < 0.5 ? P.rock : P.rockLight), { x, y: r * 0.3, z, ry: rng() * 6 }));
    } else out.push(...placeAll(mushroom(rng, rng() < 0.6 ? P.barn : '#D9A05B', 0.7 + rng() * 0.6), { x, z }));
  }
  return out;
}

/** Wooden crate with corner battens, base on the origin. */
export function crate(w: number, h: number, d: number, rng: Rng, hex: string = P.timber): BufferGeometry[] {
  const out = [place(box(w, h, d, hex, rng, 0.05), { y: h / 2 })];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) out.push(place(box(0.1, h + 0.04, 0.1, P.timberDark, rng, 0.03), { x: (sx * (w - 0.06)) / 2, y: h / 2, z: (sz * (d - 0.06)) / 2 }));
  }
  for (const y of [0.07, h - 0.05]) {
    out.push(place(box(w + 0.02, 0.09, 0.05, P.timberDark, rng, 0.02), { y, z: d / 2 }));
    out.push(place(box(0.05, 0.09, d + 0.02, P.timberDark, rng, 0.02), { y, x: w / 2 }));
    out.push(place(box(0.05, 0.09, d + 0.02, P.timberDark, rng, 0.02), { y, x: -w / 2 }));
  }
  return out;
}

/* ---------------------------------------------------------------- light */

function glowTexture(): DataTexture {
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - n / 2 + 0.5, y - n / 2 + 0.5) / (n / 2);
      const a = Math.pow(Math.max(0, 1 - d), 2.2);
      data.set([255, 255, 255, Math.round(a * 255)], (y * n + x) * 4);
    }
  }
  const t = new DataTexture(data, n, n);
  t.colorSpace = SRGBColorSpace;
  t.magFilter = LinearFilter;
  t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return t;
}

let glowMap: DataTexture | undefined;

export function glow(hex: string, size: number, opacity = 0.6): Sprite {
  const s = new Sprite(new SpriteMaterial({
    map: (glowMap ??= glowTexture()), color: hex, opacity, transparent: true, depthWrite: false, blending: AdditiveBlending,
  }));
  s.scale.setScalar(size);
  s.userData.glow = opacity;
  return s;
}

const litCache = new Map<string, MeshBasicMaterial>();
/** Unshaded material for lit windows and lamp glass. */
export function lit(hex: string): MeshBasicMaterial {
  let m = litCache.get(hex);
  if (!m) litCache.set(hex, (m = new MeshBasicMaterial({ color: hex, toneMapped: false })));
  return m;
}

export interface LampData {
  color: string;
  intensity: number;
  distance: number;
  /** `stop:view` this lamp brightens for; other such lamps dim meanwhile. */
  view?: string;
  /** Set by hover or a stop's reaction, 0 to 1. */
  boost?: number;
}

/**
 * A light source. The engine reads `userData.lamp` and lends its few real point
 * lights to the lamps nearest the camera target.
 */
export function lightSource(data: LampData): Object3D {
  const o = new Object3D();
  o.userData.lamp = data;
  return o;
}

/** A lantern, its glass centred on the origin. Use P.lamp only for clickable things. */
export function lantern(hex: string = P.amber, scale = 1, light: Partial<LampData> = {}): Group {
  const g = new Group();
  const parts = [
    place(cylinder(0.17, 0.07, P.ink, undefined, 10), { y: -0.2 }),
    place(lathe([[0.001, 0.17], [0.24, 0.17], [0.2, 0.22], [0.07, 0.3], [0.001, 0.31]], 10, P.ink), {}),
    place(torus(0.07, 0.017, P.ink), { y: 0.36 }),
  ];
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    parts.push(place(cylinder(0.014, 0.36, P.ink, undefined, 5, 0.005), { x: Math.cos(a) * 0.15, z: Math.sin(a) * 0.15 }));
  }
  g.add(mesh(parts, false));
  const glass = new Mesh(cylinder(0.125, 0.32, P.white, undefined, 10, 0.05), lit(hex));
  g.add(glass, glow(hex, 1.7, 0.42));
  const l = lightSource({ color: hex, intensity: 7, distance: 9, ...light });
  l.position.z = 0.25;
  g.add(l);
  g.scale.setScalar(scale);
  return g;
}

/** Timber post with an arm; hang a lantern at (0.45, height - 0.45). */
export function lampPost(height: number, rng: Rng): BufferGeometry[] {
  return [
    place(cylinder(0.11, height, P.timberDark, rng, 9, 0.04), { y: height / 2 }),
    place(box(0.62, 0.09, 0.09, P.timberDark, rng, 0.03), { x: 0.26, y: height - 0.06 }),
    place(box(0.06, 0.45, 0.06, P.timberDark, rng, 0.02), { x: 0.18, y: height - 0.26, rz: -0.75 }),
    place(cylinder(0.012, 0.16, P.ink, rng, 5, 0.004), { x: 0.45, y: height - 0.14 }),
    place(rock(0.26, rng, P.rock), { y: 0.06 }),
  ];
}

/* ---------------------------------------------------------------- signs */

export interface Sign {
  /** Frame and face. Goes in dynamics (or under something that moves). */
  object: Group;
  /** Put in Board.anchor. */
  anchor: Object3D;
}

/**
 * A flat surface for text, in the exact colour given: unlit, so the contrast of
 * the text on it does not change with the time of night.
 */
export function panel(width: number, height: number, hex: string): Mesh {
  return new Mesh(new PlaneGeometry(width, height), lit(hex));
}

/**
 * A trail sign: cream face in a timber frame. The face centre is at the origin
 * and the posts reach `post` metres below the bottom edge (0 = no posts).
 */
export function signBoard(width: number, height: number, post: number, rng: Rng, face: string = '#EEDFBE'): Sign {
  const object = new Group();
  const t = 0.13;
  const parts = [
    place(box(width + t * 2, t, 0.2, P.timber, rng), { y: height / 2 + t / 2 }),
    place(box(width + t * 2, t, 0.2, P.timber, rng), { y: -height / 2 - t / 2 }),
    place(box(t, height, 0.2, P.timber, rng), { x: width / 2 + t / 2 }),
    place(box(t, height, 0.2, P.timber, rng), { x: -width / 2 - t / 2 }),
    place(box(width, height, 0.1, P.timberDark, undefined, 0.02, 4), { z: -0.03 }),
  ];
  if (post > 0) {
    for (const s of [-1, 1]) {
      const h = post + height * 0.6;
      parts.push(place(cylinder(0.11, h, P.timberDark, rng, 9, 0.04), { x: s * width * 0.36, y: -height / 2 - post + h / 2, z: -0.18 }));
      parts.push(place(rock(0.24, rng), { x: s * width * 0.36, y: -height / 2 - post + 0.05, z: -0.12 }));
    }
  }
  object.add(mesh(parts));
  const surface = panel(width, height, face);
  surface.position.z = 0.03;
  const anchor = new Object3D();
  anchor.position.z = 0.11;
  object.add(surface, anchor);
  return { object, anchor };
}

/**
 * A small wooden plaque that carries a button (class `spot`). The button brings
 * its own face. `post` metres of post reach below it (0 = it is fixed to
 * something behind).
 */
export function plaque(width: number, height: number, post: number, rng: Rng): Sign {
  const object = new Group();
  const parts = [place(box(width + 0.16, height + 0.16, 0.14, P.timber, rng, 0.06), {})];
  if (post > 0) parts.push(place(cylinder(0.09, post + 0.2, P.timberDark, rng, 9, 0.03), { y: -height / 2 - post / 2, z: -0.05 }));
  object.add(mesh(parts));
  const anchor = new Object3D();
  anchor.position.z = 0.09;
  object.add(anchor);
  return { object, anchor };
}

/* ---------------------------------------------------------------- terraces */

/** Rocks, a few pines along the back and a scatter: a terrace not yet furnished. */
export function bareTerrace(width: number, depth: number, seed: number): BufferGeometry[] {
  const rng = seeded(seed);
  const out: BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const x = (i / 4 - 0.5) * (width - 2.5) + (rng() - 0.5);
    const z = -depth / 2 + 0.9 + rng() * 0.8;
    if (i % 2 === 0) out.push(...placeAll(pine(2.4 + rng() * 1.6, i, rng), { x, z }));
    else out.push(place(rock(0.55 + rng() * 0.4, rng), { x, y: 0.2, z, ry: rng() * 6 }));
  }
  out.push(...scatter(rng, width - 1.5, depth - 1.5, Math.round(width * 3)));
  return out;
}
