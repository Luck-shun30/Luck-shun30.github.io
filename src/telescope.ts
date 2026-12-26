/**
 * The view through the eyepiece in #dialog-telescope: Orion from the real star
 * catalogue, a ray-traced Saturn and a cratered first-quarter Moon. Each picture
 * is painted once and kept; the loop only drifts it and lays the eyepiece over it.
 */
export type Target = 'orion' | 'saturn' | 'moon';

const S = 640;
const C = S / 2;
const DEG = Math.PI / 180;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** mulberry32, so the sky through the glass is the same every time. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const layer = () => {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  return c;
};

/** Smooth 3D value noise, 0 to 1. */
function noise(x: number, y: number, z: number): number {
  const h = (i: number, j: number, k: number) => {
    let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  };
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const s = (t: number) => t * t * (3 - 2 * t);
  const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const face = (kk: number) => mix(mix(h(i, j, kk), h(i + 1, j, kk), u), mix(h(i, j + 1, kk), h(i + 1, j + 1, kk), u), v);
  return mix(face(k), face(k + 1), w);
}
const fbm = (x: number, y: number, z: number) => noise(x, y, z) * 0.55 + noise(x * 2.3, y * 2.3, z * 2.3) * 0.3 + noise(x * 5.1, y * 5.1, z * 5.1) * 0.15;

/* ---------------------------------------------------------------- Orion */

interface Star { ra: number; dec: number; mag: number; bv: number }

let stars: Star[] | undefined;
let loading: Promise<void> | undefined;

/** The record layout of public/stars.bin (scripts/stars.ts). */
function load(): Promise<void> {
  return (loading ??= fetch(`${import.meta.env.BASE_URL}${__STARS_BIN__}`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`stars: ${r.status}`))))
    .then((buffer) => {
      const view = new DataView(buffer);
      stars = [];
      for (let i = 0; i + 6 <= view.byteLength; i += 6) {
        stars.push({
          ra: (view.getUint16(i, true) / 65535) * 360,
          dec: (view.getInt16(i + 2, true) / 32767) * 90,
          mag: view.getUint8(i + 4) / 32 - 2,
          bv: view.getInt8(i + 5) / 50,
        });
      }
    })
    .catch((e) => {
      loading = undefined;
      console.warn(e);
    }));
}

/** Middle of the field, and pixels per degree. */
const RA0 = 83.7;
const DEC0 = -0.2;
const SCALE = 25;

/** Gnomonic projection as the eye sees it: north up, east to the left. */
function project(ra: number, dec: number): [number, number] {
  const d = dec * DEG;
  const d0 = DEC0 * DEG;
  const a = (ra - RA0) * DEG;
  const cos = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a);
  const east = (Math.cos(d) * Math.sin(a)) / cos;
  const north = (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / cos;
  return [C - (east / DEG) * SCALE, C - (north / DEG) * SCALE];
}

/** Colour index to the tint the eye picks up, a little strengthened. */
function tint(bv: number): [number, number, number] {
  const stops: [number, number, number, number][] = [[-0.3, 128, 166, 255], [0, 162, 194, 255], [0.3, 236, 241, 255], [0.6, 255, 244, 224], [1, 255, 214, 158], [1.5, 255, 164, 84], [1.9, 255, 128, 54]];
  let i = 1;
  while (i < stops.length - 1 && bv > stops[i][0]) i++;
  const [a, b] = [stops[i - 1], stops[i]];
  const t = clamp((bv - a[0]) / (b[0] - a[0]));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  f.addColorStop(0, `rgba(${rgb},${alpha})`);
  f.addColorStop(0.45, `rgba(${rgb},${alpha * 0.35})`);
  f.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = f;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** The figure, by catalogue position. */
const ORION = {
  betelgeuse: [88.793, 7.407], bellatrix: [81.283, 6.35], meissa: [83.784, 9.934], alnitak: [85.19, -1.943],
  alnilam: [84.053, -1.202], mintaka: [83.002, -0.299], saiph: [86.939, -9.67], rigel: [78.634, -8.202],
} as const;
const LINES: [keyof typeof ORION, keyof typeof ORION][] = [
  ['betelgeuse', 'meissa'], ['meissa', 'bellatrix'], ['betelgeuse', 'bellatrix'], ['betelgeuse', 'alnitak'], ['bellatrix', 'mintaka'],
  ['alnitak', 'alnilam'], ['alnilam', 'mintaka'], ['alnitak', 'saiph'], ['mintaka', 'rigel'], ['saiph', 'rigel'],
];

function paintOrion(g: CanvasRenderingContext2D): void {
  g.fillStyle = '#050d18';
  g.fillRect(0, 0, S, S);
  const random = seeded(12);
  // Unresolved stars.
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(200,218,245,${0.08 + random() * random() * 0.4})`;
    g.fillRect(random() * S, random() * S, 1.2, 1.2);
  }
  g.globalCompositeOperation = 'lighter';
  // The nebula in the sword (M42): a rose heart in blue-green wisps.
  const [nx, ny] = project(83.82, -5.39);
  for (let i = 0; i < 130; i++) {
    // Two wings sweeping back from a bright heart.
    const wing = i % 2 ? 1 : -1;
    const u = random();
    const x = nx + wing * u * 46 + (random() - 0.5) * 18 + 4;
    const y = ny - u * u * (wing > 0 ? 8 : 30) + (random() - 0.5) * (30 - u * 18) + 6;
    glow(g, x, y, 5 + random() * 13, u < 0.3 ? '206,124,146' : random() < 0.55 ? '78,146,168' : '138,108,132', 0.075 * (1 - u * 0.55));
  }
  glow(g, nx, ny, 72, '96,140,170', 0.13);
  glow(g, nx, ny, 11, '255,220,218', 0.34);

  g.globalCompositeOperation = 'source-over';
  g.strokeStyle = 'rgba(150,190,220,0.32)';
  g.lineWidth = 1.6;
  g.lineCap = 'round';
  for (const [from, to] of LINES) {
    const [x0, y0] = project(...ORION[from] as unknown as [number, number]);
    const [x1, y1] = project(...ORION[to] as unknown as [number, number]);
    const length = Math.hypot(x1 - x0, y1 - y0);
    // Stop short of each star.
    const k = 13 / length;
    g.beginPath();
    g.moveTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k);
    g.lineTo(x1 - (x1 - x0) * k, y1 - (y1 - y0) * k);
    g.stroke();
  }

  g.globalCompositeOperation = 'lighter';
  for (const s of stars ?? []) {
    if (Math.abs(s.dec - DEC0) > 20 || Math.abs(s.ra - RA0) > 22) continue;
    const [x, y] = project(s.ra, s.dec);
    if (Math.hypot(x - C, y - C) > C) continue;
    const rgb = tint(s.bv).map(Math.round).join(',');
    const r = 0.75 + Math.pow(Math.max(0, 6.5 - s.mag) / 6.5, 2.4) * 7.2;
    if (s.mag < 3.6) glow(g, x, y, r * 4.8, rgb, s.mag < 1 ? 0.6 : 0.34);
    g.fillStyle = `rgba(${rgb},${clamp(1.15 - s.mag / 9)})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    if (s.mag < 1) {
      g.fillStyle = 'rgba(255,255,255,0.55)';
      g.beginPath();
      g.arc(x, y, r * 0.36, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.globalCompositeOperation = 'source-over';
}

/* ---------------------------------------------------------------- Saturn */

type V3 = [number, number, number];
const unit = (x: number, y: number, z: number): V3 => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Radius of the globe in pixels, and how much it is flattened. */
const GLOBE = 112;
const FLAT = 0.9;

/** Ring colour and opacity at a radius in globe radii: C, B, Cassini gap, A, Encke gap. */
function ring(r: number): [number, number, number, number] {
  if (r < 1.24 || r > 2.28) return [0, 0, 0, 0];
  const grain = 0.86 + 0.28 * noise(r * 46, 0.5, 0.5);
  let c: V3;
  let a: number;
  if (r < 1.52) { c = [128, 112, 96]; a = 0.26 + 0.12 * smooth(1.24, 1.52, r); }
  else if (r < 1.95) { c = [232, 213, 176]; a = 0.82 + 0.16 * smooth(1.52, 1.75, r); }
  else if (r < 2.03) { c = [70, 62, 56]; a = 0.14; }
  else if (r > 2.2 && r < 2.216) { c = [60, 54, 50]; a = 0.12; }
  else { c = [198, 184, 160]; a = 0.74; }
  return [c[0] * grain, c[1] * grain, c[2] * grain, a * smooth(2.28, 2.25, r)];
}

/** Cloud bands by latitude. */
const BANDS: [number, number, number, number][] = [
  [-90, 108, 112, 112], [-66, 150, 138, 112], [-52, 188, 164, 122], [-40, 160, 132, 98], [-30, 214, 188, 142], [-20, 178, 142, 100],
  [-9, 236, 214, 170], [0, 246, 228, 188], [9, 232, 204, 156], [18, 172, 132, 92], [27, 222, 194, 146], [40, 182, 152, 112],
  [54, 198, 178, 136], [68, 148, 140, 118], [90, 104, 112, 116],
];
function band(lat: number): V3 {
  let i = 1;
  while (i < BANDS.length - 1 && lat > BANDS[i][0]) i++;
  const [a, b] = [BANDS[i - 1], BANDS[i]];
  const t = smooth(0, 1, (lat - a[0]) / (b[0] - a[0]));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
}

/** Orthographic ray tracing in ring coordinates, four samples to a pixel. */
function paintSaturn(g: CanvasRenderingContext2D): void {
  const tilt = 21 * DEG;
  const roll = -11 * DEG;
  /** Ring normal and the globe's axis. */
  const n: V3 = [0, Math.cos(tilt), Math.sin(tilt)];
  const sun = unit(-0.52, 0.3, 0.8);
  const squash = 1 / (FLAT * FLAT) - 1;
  /** Distances along o + t·d to the flattened globe, or null. */
  const hitGlobe = (o: V3, d: V3): [number, number] | null => {
    const on = dot(o, n);
    const dn = dot(d, n);
    const a = dot(d, d) + squash * dn * dn;
    const b = dot(o, d) + squash * on * dn;
    const c = dot(o, o) + squash * on * on - 1;
    const disc = b * b - a * c;
    if (disc < 0) return null;
    return [(-b - Math.sqrt(disc)) / a, (-b + Math.sqrt(disc)) / a];
  };

  const sample = (px: number, py: number): V3 => {
    // Undo the roll, in globe radii, y up.
    const dx = (px - C) / GLOBE;
    const dy = (C - py) / GLOBE;
    const x = dx * Math.cos(roll) + dy * Math.sin(roll);
    const y = -dx * Math.sin(roll) + dy * Math.cos(roll);
    const o: V3 = [x, y, 0];
    let out: V3 = [4, 9, 17];
    let globeZ = -Infinity;
    const hit = hitGlobe(o, [0, 0, 1]);
    if (hit) {
      globeZ = hit[1];
      const p: V3 = [x, y, globeZ];
      const h = dot(p, n);
      const normal = unit(p[0] + squash * h * n[0], p[1] + squash * h * n[1], p[2] + squash * h * n[2]);
      const lat = Math.asin(Math.max(-1, Math.min(1, h / FLAT))) / DEG;
      const colour = band(lat + (fbm(x * 3, h * 11, globeZ * 3) - 0.5) * 5);
      let light = Math.pow(clamp(dot(normal, sun)), 0.72) * (0.55 + 0.45 * Math.pow(clamp(normal[2]), 0.45));
      // The rings' shadow falls across the globe.
      const k = dot(sun, n);
      const t = -h / k;
      if (t > 0) light *= 1 - ring(Math.hypot(p[0] + sun[0] * t, p[1] + sun[1] * t, p[2] + sun[2] * t))[3] * 0.72;
      light = 0.03 + light * 1.04;
      out = [colour[0] * light, colour[1] * light, colour[2] * light];
    }
    const ringZ = (-y * n[1]) / n[2];
    if (ringZ > globeZ) {
      const p: V3 = [x, y, ringZ];
      const [r, gr, b, a] = ring(Math.hypot(x, y, ringZ));
      if (a > 0) {
        // And the globe's shadow falls across the rings.
        const shade = hitGlobe(p, sun);
        const light = shade && shade[1] > 0.001 ? 0.13 : 1;
        out = [out[0] + (r * light - out[0]) * a, out[1] + (gr * light - out[1]) * a, out[2] + (b * light - out[2]) * a];
      }
    }
    return out;
  };

  g.fillStyle = '#040911';
  g.fillRect(0, 0, S, S);
  const image = g.getImageData(0, 0, S, S);
  const reach = Math.ceil(GLOBE * 2.35);
  for (let py = C - reach; py < C + reach; py++) {
    for (let px = C - reach; px < C + reach; px++) {
      const sum = [0, 0, 0];
      for (let s = 0; s < 4; s++) {
        const c = sample(px + 0.25 + (s % 2) * 0.5, py + 0.25 + (s >> 1) * 0.5);
        sum[0] += c[0];
        sum[1] += c[1];
        sum[2] += c[2];
      }
      image.data.set([sum[0] / 4, sum[1] / 4, sum[2] / 4, 255], (py * S + px) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  // Titan and a few field stars.
  const random = seeded(5);
  for (let i = 0; i < 40; i++) {
    const x = random() * S;
    const y = random() * S;
    if (Math.abs(y - C) < 150 && Math.abs(x - C) < 280) continue;
    g.fillStyle = `rgba(214,228,250,${0.2 + random() * 0.5})`;
    g.fillRect(x, y, 1.6, 1.6);
  }
  g.globalCompositeOperation = 'lighter';
  glow(g, C + 196, C - 132, 9, '255,214,150', 0.8);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#f5d49a';
  g.beginPath();
  g.arc(C + 196, C - 132, 2.6, 0, Math.PI * 2);
  g.fill();
}

/* ---------------------------------------------------------------- the Moon */

const MOON = 278;

function paintMoon(g: CanvasRenderingContext2D): void {
  const random = seeded(29);
  const D = MOON * 2;
  const height = new Float32Array(D * D);
  const albedo = new Float32Array(D * D);
  /** Unit vector to the surface under a pixel of the D×D disc, or null off the edge. */
  const at = (i: number, j: number): V3 | null => {
    const x = (i + 0.5) / MOON - 1;
    const y = 1 - (j + 0.5) / MOON;
    const q = 1 - x * x - y * y;
    return q > 0 ? [x, y, Math.sqrt(q)] : null;
  };
  const seen = (lonDeg: number, latDeg: number): V3 => [Math.cos(latDeg * DEG) * Math.sin(lonDeg * DEG), Math.sin(latDeg * DEG), Math.cos(latDeg * DEG) * Math.cos(lonDeg * DEG)];

  // Bright highlands, then the dark seas about where they really are.
  const seas: [number, number, number][] = [
    [-17, 34, 20], [17, 28, 13], [31, 9, 14], [51, -6, 13], [59, 17, 9], [35, -15, 8], [-55, 20, 26], [-42, -2, 16],
    [-39, -23, 9], [-17, -21, 12], [2, 13, 7], [23, 17, 10], [-3, 56, 7], [16, 57, 6], [-30, 55, 8],
  ];
  const seaDirs = seas.map(([lon, lat, r]) => ({ c: seen(lon, lat), r: r * DEG }));
  for (let j = 0; j < D; j++) {
    for (let i = 0; i < D; i++) {
      const p = at(i, j);
      if (!p) continue;
      const rough = (fbm(p[0] * 7, p[1] * 7, p[2] * 7) - 0.5) * 0.17;
      let sea = 0;
      for (const s of seaDirs) sea = Math.max(sea, smooth(1.12, 0.78, (Math.acos(Math.min(1, dot(p, s.c))) + rough) / s.r));
      const fine = fbm(p[0] * 22, p[1] * 22, p[2] * 22);
      albedo[j * D + i] = (0.8 + (fine - 0.5) * 0.3) * (1 - sea * 0.46);
      height[j * D + i] = (fbm(p[0] * 34, p[1] * 34, p[2] * 34) - 0.5) * 1.5 * (1 - sea * 0.7);
    }
  }

  /** Presses a crater of angular radius a (with a bright rim) into the maps. */
  const crater = (c: V3, a: number, depth: number, peak: boolean) => {
    const reach = a * 1.55 * MOON + 2;
    const cx = (c[0] + 1) * MOON;
    const cy = (1 - c[1]) * MOON;
    for (let j = Math.max(0, Math.floor(cy - reach)); j < Math.min(D, cy + reach); j++) {
      for (let i = Math.max(0, Math.floor(cx - reach)); i < Math.min(D, cx + reach); i++) {
        const p = at(i, j);
        if (!p) continue;
        const d = Math.acos(Math.min(1, dot(p, c))) / a;
        if (d > 1.55) continue;
        const k = j * D + i;
        const bowl = d < 1 ? -depth * (1 - Math.pow(d, 4)) : 0;
        const rim = depth * 0.42 * Math.exp(-(((d - 1) / 0.2) ** 2));
        const hill = peak && d < 0.24 ? depth * 0.55 * (1 - d / 0.24) : 0;
        height[k] += bowl + rim + hill;
        albedo[k] += Math.exp(-(((d - 1) / 0.18) ** 2)) * 0.05;
      }
    }
  };
  // Many small, few large; thickest in the southern highlands.
  for (let n = 0; n < 1100; n++) {
    const lat = Math.asin(random() * 2 - 1) / DEG;
    const c = seen(random() * 180 - 90, n % 3 === 0 ? -Math.abs(lat) : lat);
    const a = (0.45 + 5 * Math.pow(random(), 5)) * DEG;
    crater(c, a, Math.pow(a * MOON, 0.8) * (0.1 + random() * random() * 0.5), a > 2.6 * DEG);
  }
  // The great ones along the middle, where the terminator shows them best.
  for (const [lon, lat, r] of [[-1.9, -9.3, 4.6], [-2.8, -13.4, 3.6], [-1.9, -18.2, 3], [4, -11.2, 3.2], [1, -33, 4.4], [6, -41, 4], [-4, 51.6, 3.2], [4.4, 50, 2.4], [2, 29.7, 2.4], [-11, -43, 2.6], [26.4, -11.4, 3], [17.4, 50.2, 2.7]]) {
    crater(seen(lon, lat), r * DEG, Math.pow(r * DEG * MOON, 0.8) * 0.55, r > 2.5);
  }
  // Tycho and its rays.
  const tycho = seen(-11, -43);
  for (let j = 0; j < D; j++) {
    for (let i = 0; i < D; i++) {
      const p = at(i, j);
      if (!p) continue;
      const d = Math.acos(Math.min(1, dot(p, tycho)));
      if (d > 1.1) continue;
      const angle = Math.atan2(p[1] - tycho[1], p[0] - tycho[0]);
      albedo[j * D + i] += smooth(0.6, 0.85, noise(angle * 9, 1.5, 0.5)) * Math.exp(-d * 2.2) * smooth(0.04, 0.12, d) * 0.2;
    }
  }

  // Sunlight from the right: the line between day and night runs down the middle.
  const sun = unit(1, 0.02, 0.035);
  g.fillStyle = '#040911';
  g.fillRect(0, 0, S, S);
  const image = g.getImageData(0, 0, S, S);
  const off = C - MOON;
  for (let j = 0; j < D; j++) {
    for (let i = 0; i < D; i++) {
      const p = at(i, j);
      if (!p) continue;
      const k = j * D + i;
      const h = height[k];
      // Slopes in pixels per pixel, eased towards the limb.
      const hx = ((i < D - 1 ? height[k + 1] : h) - (i > 0 ? height[k - 1] : h)) / 2;
      const hy = ((j > 0 ? height[k - D] : h) - (j < D - 1 ? height[k + D] : h)) / 2;
      const ease = 0.55 * p[2];
      const normal = unit(p[0] - hx * ease, p[1] - hy * ease, p[2]);
      const level = dot(p, sun);
      let light = clamp(dot(normal, sun));
      light = light > 0 ? Math.pow(light, 0.55) : 0;
      // Cast shadows: long where the sun is low.
      if (light > 0 && level < 0.34) {
        const rise = Math.max(0, level) / Math.max(0.2, p[2]);
        for (let s = 2; s < 46 && i + s < D; s += 1.5) {
          if (height[j * D + Math.round(i + s)] > h + s * rise * 1.15 + 0.4) {
            light *= 0.12;
            break;
          }
        }
      }
      // Past the terminator only the peaks catch light.
      light *= smooth(-0.045, 0.06, level + h * 0.004);
      const value = albedo[k] * (light * 1.12);
      const edge = clamp((1 - Math.hypot((i + 0.5) / MOON - 1, (j + 0.5) / MOON - 1)) * MOON);
      // Earthshine keeps the dark half just visible.
      const dark = 0.055 * albedo[k] * (1 - clamp(light * 3));
      const o = ((j + off) * S + i + off) * 4;
      image.data[o] = 4 + (clamp(value * 1.0 + dark * 0.55) * 255 - 4) * edge;
      image.data[o + 1] = 9 + (clamp(value * 0.975 + dark * 0.8) * 255 - 9) * edge;
      image.data[o + 2] = 17 + (clamp(value * 0.92 + dark * 1.25) * 255 - 17) * edge;
    }
  }
  g.putImageData(image, 0, 0);
}

/* ---------------------------------------------------------------- the eyepiece */

const PAINT: Record<Target, (g: CanvasRenderingContext2D) => void> = { orion: paintOrion, saturn: paintSaturn, moon: paintMoon };
const cache = new Map<Target, HTMLCanvasElement>();

let canvas: HTMLCanvasElement | undefined;
let still = false;
let current: Target = 'orion';
let frame = 0;
/** When the focus started to pull, in ms. */
let switched = 0;

function picture(target: Target): HTMLCanvasElement {
  let c = cache.get(target);
  if (!c) {
    c = layer();
    PAINT[target](c.getContext('2d', { willReadFrequently: true })!);
    // Orion waits for its catalogue before it is worth keeping.
    if (target !== 'orion' || stars) cache.set(target, c);
  }
  return c;
}

function draw(now: number): void {
  const g = canvas?.getContext('2d');
  if (!g) return;
  const t = still ? 0 : now / 1000;
  // The sky creeps through the field and is nudged back.
  const x = still ? 0 : Math.sin(t * 0.23) * 7 + Math.sin(t * 0.71) * 1.2;
  const y = still ? 0 : Math.cos(t * 0.17) * 5 + Math.sin(t * 0.93) * 0.9;
  const blur = still ? 0 : 16 * (1 - smooth(0, 1, (now - switched) / 550));
  g.fillStyle = '#040911';
  g.fillRect(0, 0, S, S);
  g.save();
  if (blur > 0.2) g.filter = `blur(${blur.toFixed(1)}px)`;
  g.drawImage(picture(current), x - 9, y - 9, S + 18, S + 18);
  g.restore();
  // Vignette, and the faint blue fringe of the glass at its edge.
  const v = g.createRadialGradient(C, C, C * 0.55, C, C, C);
  v.addColorStop(0, 'rgba(2,5,10,0)');
  v.addColorStop(0.72, 'rgba(2,5,10,0.3)');
  v.addColorStop(0.93, 'rgba(2,5,10,0.86)');
  v.addColorStop(1, 'rgba(1,2,5,1)');
  g.fillStyle = v;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(120,180,220,0.16)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(C, C, C - 12, 0, Math.PI * 2);
  g.stroke();
}

function loop(now: number): void {
  draw(now);
  frame = requestAnimationFrame(loop);
}

function show(target: Target): void {
  current = target;
  switched = performance.now();
  if (still) draw(switched);
}

/** The dialog has opened. The pressed `.targets` button names the first target. */
export function openEyepiece(element: HTMLCanvasElement, reducedMotion: boolean): void {
  closeEyepiece();
  canvas = element;
  still = reducedMotion;
  const pressed = element.closest('dialog')?.querySelector<HTMLElement>('[data-target][aria-pressed="true"]');
  show((pressed?.dataset.target as Target | undefined) ?? 'orion');
  if (!still) frame = requestAnimationFrame(loop);
  void load().then(() => {
    if (current === 'orion' && canvas && still) draw(performance.now());
  });
}

/** A target button was used; its `aria-pressed` and note are already updated. */
export function setTarget(target: Target): void {
  if (canvas && target !== current) show(target);
}

/** The dialog has closed: stop any animation. */
export function closeEyepiece(): void {
  cancelAnimationFrame(frame);
  canvas = undefined;
}
