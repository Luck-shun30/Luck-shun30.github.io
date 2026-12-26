/** Sky dome, stars, Milky Way, moon, ridges, fog and the two lights that make night and morning. */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide,
  Fog, Group, HemisphereLight, IcosahedronGeometry, Mesh, MeshBasicMaterial, PerspectiveCamera,
  Points, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';
import { noise } from './hill.ts';
import { glow } from './kit.ts';

export interface Star {
  /** World direction. */
  dir: Vector3;
  mag: number;
  color: Color;
}

const DEG = Math.PI / 180;
const SKY_RADIUS = 800;

/** Equatorial J2000 to a unit vector. */
const equatorial = (raDeg: number, decDeg: number) => new Vector3(
  Math.cos(decDeg * DEG) * Math.cos(raDeg * DEG),
  Math.cos(decDeg * DEG) * Math.sin(raDeg * DEG),
  Math.sin(decDeg * DEG),
);

/**
 * The sky is fixed to the hill so that the winter Milky Way rises behind the dome
 * at the start, with Orion beside it: RA 6h32, Dec +6 sits near the middle.
 */
const orient = (() => {
  const f = equatorial(98, 6);
  const e = new Vector3(-Math.sin(98 * DEG), Math.cos(98 * DEG), 0);
  const n = new Vector3().crossVectors(f, e);
  const az = -8 * DEG;
  const el = 7 * DEG;
  const F = new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  const west = new Vector3().crossVectors(F, new Vector3(0, 1, 0)).normalize();
  const up = new Vector3().crossVectors(west, F);
  const roll = -30 * DEG;
  // East is to the left when you face the sky.
  const E = west.clone().multiplyScalar(-Math.cos(roll)).addScaledVector(up, Math.sin(roll));
  const N = up.clone().multiplyScalar(Math.cos(roll)).addScaledVector(west, Math.sin(roll));
  return (v: Vector3) => new Vector3()
    .addScaledVector(F, v.dot(f))
    .addScaledVector(E, v.dot(e))
    .addScaledVector(N, v.dot(n));
})();

/** Ballesteros: colour index to temperature, then to a soft tint. */
function starColor(bv: number): Color {
  const c = new Color();
  if (bv < 0) return c.setRGB(0.72, 0.82, 1);
  if (bv < 0.4) return c.setRGB(0.9, 0.94, 1);
  if (bv < 0.8) return c.setRGB(1, 0.96, 0.88);
  if (bv < 1.2) return c.setRGB(1, 0.85, 0.62);
  return c.setRGB(1, 0.72, 0.48);
}

export async function loadStars(url: string): Promise<Star[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`stars: ${res.status}`);
  const view = new DataView(await res.arrayBuffer());
  const out: Star[] = [];
  for (let i = 0; i + 6 <= view.byteLength; i += 6) {
    const ra = (view.getUint16(i, true) / 65535) * 360;
    const dec = (view.getInt16(i + 2, true) / 32767) * 90;
    out.push({ dir: orient(equatorial(ra, dec)), mag: view.getUint8(i + 4) / 32 - 2, color: starColor(view.getInt8(i + 5) / 50) });
  }
  return out;
}

const starVertex = /* glsl */ `
attribute float size;
attribute vec3 tint;
uniform float scale;
varying vec3 vTint;
varying float vFade;
void main() {
  vec3 dir = normalize(position);
  vFade = smoothstep(-0.2, -0.03, dir.y);
  vTint = tint;
  gl_PointSize = size * scale;
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0);
}`;
const starFragment = /* glsl */ `
uniform float opacity;
varying vec3 vTint;
varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float a = smoothstep(1.0, 0.0, d) * 0.4 + smoothstep(0.6, 0.2, d);
  gl_FragColor = vec4(vTint, a * opacity * vFade);
  #include <colorspace_fragment>
}`;

export function starMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    vertexShader: starVertex,
    fragmentShader: starFragment,
    uniforms: { scale: { value: 1 }, opacity: { value: 1 } },
    transparent: true,
    depthWrite: false,
  });
}

const skyVertex = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0);
}`;
const skyFragment = /* glsl */ `
uniform vec3 top, horizon, warm, below, sunDir, pole;
uniform float dawn, night, rise;
uniform vec3 sunAt;
varying vec3 vDir;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  vec3 d = normalize(vDir);
  vec3 col = mix(horizon, top, smoothstep(-0.07, 0.2, d.y));
  col = mix(col, below, smoothstep(-0.09, -0.3, d.y));
  float toSun = max(0.0, dot(normalize(d.xz), normalize(sunDir.xz)));
  // Coral into peach along the horizon, strongest towards the sun.
  float band = exp(-pow((d.y + 0.03) / 0.11, 2.0));
  col = mix(col, warm, band * dawn * (0.35 + 0.65 * toSun * toSun));
  float m = dot(d, pole);
  float n = vnoise(d * 14.0) * 0.4 + vnoise(d * 37.0) * 0.3 + vnoise(d * 90.0) * 0.2 + vnoise(d * 210.0) * 0.1;
  float way = exp(-m * m / 0.009) * (0.35 + 0.65 * smoothstep(0.3, 0.75, n)) + exp(-m * m / 0.05) * 0.2;
  way *= 1.0 - 0.55 * exp(-pow((m - 0.012) / 0.022, 2.0)) * smoothstep(0.35, 0.7, vnoise(d * 26.0 + 7.0) * 0.7 + vnoise(d * 80.0) * 0.3);
  // Cool at the edges, a little warm in the bright core.
  vec3 glowTint = mix(vec3(0.12, 0.23, 0.32), vec3(0.26, 0.29, 0.31), smoothstep(0.35, 1.0, way));
  col += glowTint * way * night * smoothstep(-0.12, 0.08, d.y) * 0.62;
  if (rise > 0.0) {
    // Sunrise: peach at the horizon, up through coral and rose into morning blue.
    float h = d.y;
    vec3 s = mix(vec3(1.0, 0.72, 0.39), vec3(1.0, 0.47, 0.22), smoothstep(0.0, 0.055, h));
    s = mix(s, vec3(0.88, 0.22, 0.16), smoothstep(0.05, 0.105, h));
    s = mix(s, vec3(0.55, 0.30, 0.27), smoothstep(0.095, 0.165, h));
    s = mix(s, vec3(0.19, 0.35, 0.48), smoothstep(0.15, 0.25, h));
    s = mix(s, vec3(0.105, 0.27, 0.43), smoothstep(0.25, 0.6, h));
    // Long thin clouds, lit from below.
    float az = atan(d.x, d.z);
    float c = vnoise(vec3(az * 5.0, h * 70.0, 3.0)) * 0.65 + vnoise(vec3(az * 14.0, h * 150.0, 9.0)) * 0.35;
    float streak = smoothstep(0.56, 0.78, c) * smoothstep(0.04, 0.07, h) * smoothstep(0.24, 0.13, h);
    s = mix(s, mix(vec3(1.0, 0.66, 0.36), vec3(0.96, 0.42, 0.33), smoothstep(0.06, 0.16, h)), streak * 0.85);
    // The sun, its halo and a warm wash along the horizon.
    float a = acos(clamp(dot(d, sunAt), -1.0, 1.0));
    s += vec3(1.0, 0.55, 0.2) * (exp(-a * 16.0) * 0.5 + exp(-a * 4.5) * 0.18);
    s = mix(s, vec3(1.0, 0.89, 0.62), smoothstep(0.027, 0.0245, a));
    col = mix(col, mix(s, below, smoothstep(-0.06, -0.3, h)), rise);
  }
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (hash(d * 911.0) - 0.5) / 255.0;
}`;

const mix = (a: string, b: string, t: number, out: Color) => out.set(a).lerp(new Color(b), t);
const ramp = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Far mountain silhouettes, so night has a distance. At sunrise their feet sink into mist. */
function ridge(radius: number, base: number, amp: number, seed: number, misty: { value: number }, mist: { value: Color }): Mesh {
  const n = 160;
  const pos: number[] = [];
  const idx: number[] = [];
  /** Height above this column's crest: 0 at the top edge, negative below. */
  const depth: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = ((i % n) / n) * Math.PI * 2;
    const x = Math.sin(a);
    const z = Math.cos(a);
    const h = base + amp * (noise(x * 4 + seed, z * 4) * 0.75 + noise(x * 13, z * 13 + seed) * 0.25);
    pos.push(x * radius, -80, z * radius, x * radius, h, z * radius);
    depth.push(-80 - h, 0);
    if (i < n) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 2, i * 2 + 3, i * 2 + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('depth', new BufferAttribute(new Float32Array(depth), 1));
  g.setIndex(idx);
  const material = new MeshBasicMaterial({ fog: false, side: DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { misty, mist });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float depth;\nvarying float vDepth;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDepth = depth;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float misty;\nuniform vec3 mist;\nvarying float vDepth;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, mist, misty * smoothstep(-1.0, -13.0, vDepth));');
  };
  const m = new Mesh(g, material);
  m.renderOrder = -1;
  return m;
}

function moonMesh(): Mesh {
  const g = new IcosahedronGeometry(1, 5);
  const p = g.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const seas: [number, number, number, number][] = [[-0.3, 0.4, 0.86, 0.42], [0.28, 0.18, 0.94, 0.3], [-0.05, -0.2, 0.98, 0.22], [0.45, -0.3, 0.84, 0.24], [-0.55, -0.05, 0.83, 0.26]];
  const c = new Color();
  for (let i = 0; i < p.count; i++) {
    const v = new Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    let sea = 0;
    for (const [x, y, z, r] of seas) sea = Math.max(sea, ramp(r, r * 0.55, v.distanceTo(new Vector3(x, y, z).normalize()) + (noise(v.x * 7, v.y * 7) - 0.5) * 0.18));
    c.set('#F4EEDC').lerp(new Color('#A9B4BC'), sea * 0.9);
    c.multiplyScalar(0.86 + 0.14 * ramp(-0.5, 0.6, v.dot(new Vector3(-0.6, 0.5, 0.62))));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(colors, 3));
  return new Mesh(g, new MeshBasicMaterial({ vertexColors: true, fog: false, toneMapped: false, transparent: true }));
}

export class Sky {
  readonly group = new Group();
  readonly fog = new Fog('#16303F', 30, 190);
  readonly key = new DirectionalLight('#9FC1DB', 2);
  readonly hemi = new HemisphereLight('#6FA0C0', '#2A3F33', 1.6);
  readonly uniforms = {
    top: { value: new Color() }, horizon: { value: new Color() }, warm: { value: new Color('#F2795B') },
    below: { value: new Color() }, sunDir: { value: new Vector3(0, 0, -1) }, pole: { value: orient(equatorial(192.86, 27.13)) },
    dawn: { value: 0 }, night: { value: 1 }, rise: { value: 0 }, sunAt: { value: new Vector3(0, 0, -1) },
  };
  private stars?: Points;
  private moon = moonMesh();
  private moonGlow = glow('#9FC1DB', 4.2, 0.3);
  private mist = { value: new Color('#FFD2A6') };
  /** Far, middle, and a near one that only the morning shows. */
  private ridges = [
    ridge(230, 4, 34, 5, this.uniforms.rise, this.mist),
    ridge(170, -8, 30, 17, this.uniforms.rise, this.mist),
    ridge(132, -14, 22, 29, this.uniforms.rise, this.mist),
  ];
  private shooting: Mesh;
  /** Direction of the moon from the first stop, and that camera's heading. */
  private moonHome = new Vector3(0.5, 0.1, -0.85);
  private homeAzimuth = 0;

  constructor() {
    const dome = new Mesh(new SphereGeometry(900, 48, 24), new ShaderMaterial({
      vertexShader: skyVertex, fragmentShader: skyFragment, uniforms: this.uniforms, side: BackSide, depthWrite: false,
    }));
    dome.renderOrder = -3;
    dome.frustumCulled = false;
    this.shooting = this.meteor();
    this.moonGlow.material.fog = false;
    this.group.add(dome, this.moon, this.moonGlow, ...this.ridges, this.shooting);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.035;
    this.key.shadow.radius = 4;
  }

  /** Unresolved stars of the Milky Way: fine grain that thickens towards its middle. */
  private dust(count: number): Star[] {
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const pole = this.uniforms.pole.value;
    const a = new Vector3(0.3, 1, 0.2).cross(pole).normalize();
    const b = new Vector3().crossVectors(pole, a);
    return Array.from({ length: count }, () => {
      const turn = rand() * Math.PI * 2;
      const off = (rand() + rand() + rand() - 1.5) * 0.2;
      const dir = a.clone().multiplyScalar(Math.cos(turn)).addScaledVector(b, Math.sin(turn)).addScaledVector(pole, off).normalize();
      const dim = 0.35 + rand() * 0.45;
      return { dir, mag: 6.5, color: new Color(dim * 0.92, dim * 0.96, dim) };
    });
  }

  setStars(stars: Star[], skip: Set<Star>): void {
    const list = stars.filter((s) => !skip.has(s)).concat(this.dust(14000));
    const pos = new Float32Array(list.length * 3);
    const tint = new Float32Array(list.length * 3);
    const size = new Float32Array(list.length);
    list.forEach((s, i) => {
      s.dir.clone().multiplyScalar(SKY_RADIUS).toArray(pos, i * 3);
      s.color.toArray(tint, i * 3);
      // Bright stars grow fast, faint ones stay as fine dust.
      size[i] = 2.9 + 12 * Math.pow(Math.max(0, 6.5 - s.mag) / 6.5, 2.1);
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('tint', new BufferAttribute(tint, 3));
    g.setAttribute('size', new BufferAttribute(size, 1));
    this.stars = new Points(g, starMaterial());
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -2;
    this.group.add(this.stars);
  }

  /** Places the moon on screen as seen from the first stop (x, y in -1..1). */
  placeMoon(camera: PerspectiveCamera, x: number, y: number): void {
    this.moonHome.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize();
    const f = camera.getWorldDirection(new Vector3());
    this.homeAzimuth = Math.atan2(f.x, f.z);
  }

  private meteor(): Mesh {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array([0, 0, 0, 0, 0, 0, 1, 1, 1]), 3));
    const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, blending: AdditiveBlending, transparent: true, depthWrite: false, fog: false, side: DoubleSide }));
    m.frustumCulled = false;
    m.visible = false;
    return m;
  }

  /** True while a shooting star is crossing. One every 25 seconds of night. */
  private updateMeteor(time: number, dawn: number, camera: PerspectiveCamera): boolean {
    const phase = (time - 9) % 25;
    const on = time > 9 && phase < 1.1 && dawn < 0.4;
    const was = this.shooting.visible;
    this.shooting.visible = on;
    if (!on) return was;
    const n = Math.floor((time - 9) / 25);
    const f = camera.getWorldDirection(new Vector3());
    const az = Math.atan2(f.x, f.z) + ((n * 0.37) % 1 - 0.5) * 0.7;
    const at = (t: number) => {
      const a = az + 0.22 - t * 0.3;
      // Below the name and above the hill.
      const el = -0.015 - t * 0.07 - ((n * 0.61) % 1) * 0.02;
      return new Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).multiplyScalar(500).add(camera.position);
    };
    const p = phase / 1.1;
    const head = at(p);
    const tail = at(Math.max(0, p - 0.3));
    const side = new Vector3().subVectors(head, tail).cross(f).setLength(0.55 * Math.sin(p * Math.PI));
    const pos = this.shooting.geometry.attributes.position as BufferAttribute;
    const l = head.clone().add(side);
    const r = head.clone().sub(side);
    pos.setXYZ(0, l.x, l.y, l.z);
    pos.setXYZ(1, r.x, r.y, r.z);
    pos.setXYZ(2, tail.x, tail.y, tail.z);
    // The bright end is the head.
    const col = this.shooting.geometry.attributes.color as BufferAttribute;
    col.array.set([0.9, 0.95, 1, 0.9, 0.95, 1, 0, 0, 0]);
    pos.needsUpdate = true;
    col.needsUpdate = true;
    return true;
  }

  update(camera: PerspectiveCamera, target: Vector3, dawn: number, time: number, pixelRatio: number, height: number): boolean {
    const u = this.uniforms;
    const day = ramp(0.25, 1, dawn);
    const night = 1 - ramp(0.3, 0.75, dawn);
    u.dawn.value = ramp(0.35, 1, dawn);
    u.night.value = night;
    mix('#081624', '#5B8FB0', day, u.top.value);
    mix('#1F445B', '#FFD9A8', day, u.horizon.value);
    mix('#16303F', '#EFA988', day, u.below.value);
    mix('#16303F', '#EFA988', day, this.fog.color);

    const forward = new Vector3().subVectors(target, camera.position);
    const distance = forward.length();
    this.fog.near = distance + 6;
    this.fog.far = distance + 150;
    const azimuth = Math.atan2(forward.x, forward.z);

    // Lights travel with the camera's heading: every stop is lit from front left.
    const back = azimuth + Math.PI;
    const lightAz = back - (0.75 + day * 0.25);
    const elevation = (46 - day * 22) * DEG;
    mix('#9FC1DB', '#FFC58F', day, this.key.color);
    this.key.intensity = 2.3 + day * 0.9;
    mix('#6C9DC4', '#C5DCEA', day, this.hemi.color);
    mix('#28402F', '#8A6650', day, this.hemi.groundColor);
    this.hemi.intensity = 1.7 - day * 0.1;
    const dir = new Vector3(Math.sin(lightAz) * Math.cos(elevation), Math.sin(elevation), Math.cos(lightAz) * Math.cos(elevation));
    this.key.target.position.copy(target);
    this.key.position.copy(target).addScaledVector(dir, 60);
    this.key.target.updateMatrixWorld();

    // Sunrise from here on. The sun keeps to one side of the frame, low over the ridges.
    const rise = ramp(0.5, 0.78, dawn);
    u.rise.value = rise;
    const halfWidth = Math.atan(Math.tan((camera.fov * DEG) / 2) * camera.aspect);
    const sunAz = azimuth + 0.42 * (1 - rise) + halfWidth * (camera.aspect < 1 ? 0.45 : -0.42) * rise;
    u.sunDir.value.set(Math.sin(sunAz), 0, Math.cos(sunAz));
    u.sunAt.value.set(Math.sin(sunAz), camera.aspect < 1 ? 0.088 : 0.048, Math.cos(sunAz)).normalize();

    const moonDir = this.moonHome.clone().applyAxisAngle(new Vector3(0, 1, 0), azimuth - this.homeAzimuth);
    // A constant size on screen: about 34 px at 900 tall.
    const size = (400 * Math.tan((camera.fov * DEG) / 2) * 2 * Math.max(17, height * 0.024)) / height;
    this.moon.position.copy(camera.position).addScaledVector(moonDir, 400);
    this.moon.scale.setScalar(size);
    this.moon.lookAt(camera.position);
    this.moonGlow.position.copy(camera.position).addScaledVector(moonDir, 396);
    this.moonGlow.scale.setScalar(size * 6);
    // The morning washes the moon out altogether.
    (this.moon.material as MeshBasicMaterial).opacity = (0.25 + night * 0.75) * (1 - ramp(0.55, 0.75, dawn));
    this.moon.visible = dawn < 0.75;
    this.moonGlow.material.opacity = 0.3 * night;

    this.ridges.forEach((m, i) => {
      const c = (m.material as MeshBasicMaterial).color;
      c.copy(u.below.value).lerp(u.horizon.value, i === 0 ? 0.45 : 0.12);
      if (i > 0) c.multiplyScalar(0.9);
      // Morning: each nearer layer is darker and greener, and all sit lower for the sky.
      if (rise > 0) c.lerp(new Color(['#D98C7C', '#A9756E', '#6E6B66'][i]), rise);
      m.position.y = -rise * [13, 9, 3][i];
    });
    this.ridges[2].visible = rise > 0.02;

    if (this.stars) {
      const m = this.stars.material as ShaderMaterial;
      m.uniforms.opacity.value = night;
      m.uniforms.scale.value = pixelRatio * Math.max(0.75, Math.min(1.15, height / 900));
      this.stars.visible = night > 0.01;
    }
    return this.updateMeteor(time, dawn, camera);
  }
}
