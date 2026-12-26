/** Soft green fireflies: one Points object, no real lights. */
import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector2, Vector3 } from 'three';
import { hitsFace, type Finder, type View } from './routes.ts';
import type { Terrain } from './terrain.ts';

const CLUSTERS = 12;
const PER = 8;
/** Loose ones drifting near the lens. */
const CLOSE = 18;
export const FLIES = CLUSTERS * PER + CLOSE;

interface Cluster { x: number; y: number; z: number; age: number; life: number; live: boolean }

export class Fireflies {
  readonly points: Points;
  private position = new Float32Array(FLIES * 3);
  private glow = new Float32Array(FLIES);
  private size = new Float32Array(FLIES);
  private seed = new Float32Array(FLIES * 6);
  private clusters: Cluster[] = Array.from({ length: CLUSTERS + CLOSE }, () => ({ x: 0, y: 0, z: 0, age: 0, life: 0, live: false }));
  private shade = new Float32Array(FLIES).fill(1);
  private viewport = { value: 900 };
  private spot = new Vector3();
  private v = new Vector3();
  private box = { x: 0, y: 0, width: 4, height: 4 };
  private next = 0;
  private clock = 0;
  private strength = { value: 0 };
  /** A phone's are a little bigger and brighter. */
  private boost = { value: 1 };

  constructor() {
    for (let i = 0; i < this.seed.length; i++) this.seed[i] = Math.random();
    for (let i = 0; i < FLIES; i++) this.size[i] = i < CLUSTERS * PER ? 0.17 + Math.random() * 0.09 : 0.16 + Math.random() * 0.08;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.position, 3));
    g.setAttribute('glow', new BufferAttribute(this.glow, 1));
    g.setAttribute('size', new BufferAttribute(this.size, 1));
    const material = new ShaderMaterial({
      uniforms: { uHeight: this.viewport, uStrength: this.strength, uBoost: this.boost },
      vertexShader: `
        attribute float glow; attribute float size;
        uniform float uHeight; uniform float uStrength; uniform float uBoost;
        varying float vGlow; varying float vNear;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(size * 2.6 * uBoost * uHeight * projectionMatrix[1][1] * 0.5 / -mv.z, uHeight * 0.05 * uBoost);
          gl_PointSize = max(gl_PointSize, uHeight * 0.006 * uBoost);
          vGlow = glow * uStrength * uBoost;
          vNear = smoothstep(13.0, 6.0, -mv.z);
        }`,
      fragmentShader: `
        varying float vGlow; varying float vNear;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          // Far ones have a bright heart; near ones are soft discs, out of focus.
          float core = smoothstep(0.34, 0.12, r) * (1.0 - vNear);
          float halo = pow(max(0.0, 1.0 - r), 2.0);
          float a = (core * 0.9 + halo * mix(0.45, 0.7, vNear)) * vGlow;
          // #C8E66A, a little whiter at the heart.
          gl_FragColor = vec4(mix(vec3(0.784, 0.902, 0.416), vec3(0.86, 0.96, 0.55), core * 0.4), min(1.0, a));
        }`,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    this.points = new Points(g, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    const size = new Vector2();
    this.points.onBeforeRender = (renderer) => { this.viewport.value = renderer.getDrawingBufferSize(size).y; };
  }

  /** Puts one group somewhere new in the current view. */
  private place(i: number, view: View, finder: Finder, land: Terrain): void {
    const c = this.clusters[i];
    const close = i >= CLUSTERS;
    const camera = view.camera;
    if (close) {
      // Down the sides and along the bottom, a few metres from the lens.
      const side = Math.random() < 0.5 ? -1 : 1;
      this.spot.set(side * (view.width < view.height ? 0.75 + Math.random() * 0.23 : 0.45 + Math.random() * 0.5), (view.width < view.height ? 0.8 - Math.random() * 1.75 : -Math.random() * 0.9), 0.5).unproject(view.camera).sub(view.camera.position).normalize();
      this.spot.multiplyScalar(6 + Math.random() * 5).add(view.camera.position);
      if (this.spot.y < land.ground(this.spot.x, this.spot.z) + 0.3) return;
    } else {
      finder.cast(view, 8, 44, this.spot);
      this.v.copy(this.spot).project(camera);
      if (Math.abs(this.v.x) > 1 || Math.abs(this.v.y) > 1 || land.topAt(this.spot.x, this.spot.z) > this.spot.y + 2) return;
      // Groups keep their distance, so they never pile into one swarm.
      for (let j = 0; j < CLUSTERS; j++) {
        const o = this.clusters[j];
        if (j !== i && o.live && (o.x - this.spot.x) ** 2 + (o.z - this.spot.z) ** 2 < 36) return;
      }
      this.spot.y += 0.8;
    }
    c.x = this.spot.x;
    c.y = this.spot.y;
    c.z = this.spot.z;
    c.age = 0;
    c.life = 14 + Math.random() * 22;
    c.live = true;
  }

  /** True while anything is changing. */
  update(view: View, finder: Finder, land: Terrain, dt: number, dawn: number, still: boolean): boolean {
    this.boost.value = view.width < view.height ? 1.4 : 1;
    const t = Math.max(0, Math.min(1, (dawn - 0.62) / 0.18));
    this.strength.value = 1 - t * t * (3 - 2 * t);
    this.points.visible = this.strength.value > 0.001;
    if (!this.points.visible) return false;
    if (!still) this.clock += dt;
    const camera = view.camera;

    // A few group checks per tick: fill empty ones and move strays into view.
    let changed = false;
    for (let n = 0; n < 3; n++) {
      const i = this.next;
      this.next = (this.next + 1) % this.clusters.length;
      const c = this.clusters[i];
      let lost = !c.live || c.age > c.life;
      if (!lost) {
        this.v.set(c.x, c.y, c.z).project(camera);
        const far = Math.hypot(c.x - camera.position.x, c.y - camera.position.y, c.z - camera.position.z);
        const away = Math.abs(this.v.x) > 1.15 || Math.abs(this.v.y) > 1.15 || this.v.z > 1 || far > 58 || (i >= CLUSTERS && far > 16);
        // Standing still they cannot age out, so a stray just goes.
        if (away && still) lost = true;
        else if (away) c.life = Math.min(c.life, c.age + 1.5);
      }
      if (lost) {
        c.live = false;
        this.place(i, view, finder, land);
        changed = changed || c.live;
      }
    }
    if (still && !changed && this.clock === 0) this.clock = 7;

    for (let i = 0; i < FLIES; i++) {
      const close = i >= CLUSTERS * PER;
      const k = close ? CLUSTERS + i - CLUSTERS * PER : Math.floor(i / PER);
      const c = this.clusters[k];
      if (i % PER === 0 || close) if (!still) c.age += dt;
      const s = this.seed;
      const o = i * 6;
      const T = this.clock;
      const spread = close ? 0.5 : 2.9;
      // Two slow sines per axis make a wandering, smooth curve.
      const x = c.x + ((s[o] - 0.5) * 1.4 + Math.sin(T * (0.14 + s[o + 1] * 0.2) + s[o + 2] * 6.3) * 0.55 + Math.sin(T * 0.47 + s[o + 3] * 6.3) * 0.18) * spread;
      const z = c.z + ((s[o + 4] - 0.5) * 1.4 + Math.cos(T * (0.12 + s[o + 2] * 0.2) + s[o + 5] * 6.3) * 0.55 + Math.sin(T * 0.39 + s[o + 1] * 6.3) * 0.18) * spread;
      let y = c.y + ((s[o + 3] - 0.5) * 1.1 + Math.sin(T * (0.2 + s[o + 4] * 0.3) + s[o] * 6.3) * 0.32) * (close ? 0.5 : 1);
      if (!close) y = Math.max(y, land.ground(x, z) + 0.2);
      this.position[i * 3] = x;
      this.position[i * 3 + 1] = y;
      this.position[i * 3 + 2] = z;

      // Each has its own slow blink: mostly lit, a gentle dip to dark.
      const blink = still ? 0.75 : Math.max(0, Math.min(1, 0.3 + Math.sin(T * (0.7 + s[o + 5] * 1.1) + s[o + 1] * 40) * 0.85));
      const born = !c.live ? 0 : still ? 1 : Math.min(1, c.age / 2.5) * Math.max(0, Math.min(1, (c.life - c.age) / 1.5));
      // Never over words.
      this.v.set(x, y, z).project(camera);
      this.box.x = (this.v.x * 0.5 + 0.5) * view.width - 2;
      this.box.y = (0.5 - this.v.y * 0.5) * view.height - 2;
      const over = hitsFace(view.faces, this.box, close ? (view.width < view.height ? 8 : 40) : 4) ? 0 : 1;
      this.shade[i] = still ? over : this.shade[i] + (over - this.shade[i]) * Math.min(1, dt * 6);
      this.glow[i] = blink * born * this.shade[i] * (close ? 0.7 : 1);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = true;
    a.glow.needsUpdate = true;
    return !still || changed;
  }
}
