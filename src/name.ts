/**
 * The signature: bright stars leave their true places, spell LAKSHAN SURESH
 * above the dome joined by constellation lines, and drift home on scroll.
 */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, type Material, PerspectiveCamera, Points, ShaderMaterial, Vector3 } from 'three';
import { starMaterial, type Star } from './sky.ts';

type Stroke = [number, number][];
/** Letters on a 4 wide, 6 tall grid. */
const FONT: Record<string, Stroke[]> = {
  L: [[[0, 6], [0, 0], [4, 0]]],
  A: [[[0, 0], [2, 6], [4, 0]], [[0.75, 2.2], [3.25, 2.2]]],
  K: [[[0, 6], [0, 0]], [[4, 6], [0, 2.4]], [[1.45, 3.7], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3.1], [3, 2.9], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]],
  H: [[[0, 6], [0, 0]], [[4, 6], [4, 0]], [[0, 3], [4, 3]]],
  N: [[[0, 0], [0, 6], [4, 0], [4, 6]]],
  U: [[[0, 6], [0, 1.2], [1.2, 0], [2.8, 0], [4, 1.2], [4, 6]]],
  R: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[2, 3], [4, 0]]],
  E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
};
const ADVANCE = 5.7;
const SPACING = 1.75;
const DISTANCE = 400;

interface Node { x: number; y: number; major: boolean }

function word(text: string, x0: number, y0: number, nodes: Node[], links: [number, number][]): void {
  [...text].forEach((ch, i) => {
    const seen = new Map<string, number>();
    const add = (x: number, y: number, major: boolean) => {
      const key = `${x.toFixed(2)},${y.toFixed(2)}`;
      let n = seen.get(key);
      if (n === undefined) {
        seen.set(key, (n = nodes.length));
        nodes.push({ x: x0 + i * ADVANCE + x, y: y0 + y, major });
      }
      return n;
    };
    for (const stroke of FONT[ch]) {
      for (let s = 0; s < stroke.length - 1; s++) {
        const [ax, ay] = stroke[s];
        const [bx, by] = stroke[s + 1];
        const steps = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / SPACING));
        let prev = add(ax, ay, true);
        for (let k = 1; k <= steps; k++) {
          const t = k / steps;
          const cur = add(ax + (bx - ax) * t, ay + (by - ay) * t, k === steps);
          links.push([prev, cur]);
          prev = cur;
        }
      }
    }
  });
}

const width = (text: string) => text.length * ADVANCE - (ADVANCE - 4);

/** cubic-bezier(.2,.8,.2,1) */
function ease(x: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bez = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (bez(mid, 0.2, 0.2) < x) lo = mid;
    else hi = mid;
  }
  return bez(lo, 0.8, 1);
}

const lineVertex = /* glsl */ `
varying float vAcross;
attribute float across;
void main() {
  vAcross = across;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const lineFragment = /* glsl */ `
uniform float opacity;
uniform vec3 color;
varying float vAcross;
void main() {
  gl_FragColor = vec4(color, opacity * smoothstep(1.0, 0.35, abs(vAcross)));
  #include <colorspace_fragment>
}`;

export class NameStars {
  readonly group = new Group();
  /** The stars borrowed from the sky, so they are not drawn twice. */
  readonly used = new Set<Star>();
  private nodes: Node[] = [];
  private links: [number, number][] = [];
  private from: Vector3[] = [];
  private to: Vector3[] = [];
  private sizes: number[] = [];
  private delays: number[] = [];
  private points?: Points;
  private lines?: Mesh;
  private lineHalf = 0;
  private origin = new Vector3();
  private state = -1;

  constructor(private stars: Star[]) {}

  /**
   * Lays the name out for the first stop's camera. `top` is the height in CSS
   * pixels that the name must start below.
   */
  layout(camera: PerspectiveCamera, viewWidth: number, viewHeight: number, top: number): void {
    const portrait = viewWidth < viewHeight;
    this.nodes = [];
    this.links = [];
    let gridW: number;
    let gridH: number;
    if (portrait) {
      gridW = width('LAKSHAN');
      gridH = 15;
      word('LAKSHAN', 0, 9, this.nodes, this.links);
      word('SURESH', (gridW - width('SURESH')) / 2, 0, this.nodes, this.links);
    } else {
      gridW = width('LAKSHAN') + 4 + width('SURESH');
      gridH = 6;
      word('LAKSHAN', 0, 0, this.nodes, this.links);
      word('SURESH', width('LAKSHAN') + 4, 0, this.nodes, this.links);
    }
    const unit = Math.min(
      (viewWidth * (portrait ? 0.87 : 0.74)) / gridW,
      // On the narrowest phones the dome stands higher, so the name is shorter.
      (viewHeight * (portrait ? (viewWidth < 360 ? 0.095 : 0.165) : 0.12)) / gridH,
    );
    const left = (viewWidth - gridW * unit) / 2;
    const upper = Math.max(top, viewHeight * (portrait ? 0.075 : 0.095));

    this.origin.copy(camera.position);
    const world = (px: number, py: number) => new Vector3((px / viewWidth) * 2 - 1, 1 - (py / viewHeight) * 2, 0.5)
      .unproject(camera).sub(camera.position);
    const forward = camera.getWorldDirection(new Vector3());
    const onPlane = (v: Vector3) => v.multiplyScalar(DISTANCE / v.dot(forward)).add(camera.position);
    const px = this.nodes.map((n) => ({ x: left + n.x * unit, y: upper + (gridH - n.y) * unit }));
    this.to = px.map((p) => onPlane(world(p.x, p.y)));

    // Borrow the brightest stars in the sky around the view, matched left to right.
    const near = this.stars.filter((s) => s.dir.y > -0.05 && s.dir.dot(forward) > 0.35).slice(0, this.nodes.length);
    const screen = (s: Star) => s.dir.clone().multiplyScalar(DISTANCE).add(camera.position).project(camera).x;
    near.sort((a, b) => screen(a) - screen(b));
    const order = this.nodes.map((_, i) => i).sort((a, b) => px[a].x - px[b].x || px[a].y - px[b].y);
    this.used.clear();
    this.from = new Array(this.nodes.length);
    this.delays = new Array(this.nodes.length);
    const colors = new Float32Array(this.nodes.length * 3);
    const gold = new Color('#FFF3D6');
    order.forEach((n, i) => {
      const star = near[i % Math.max(1, near.length)];
      this.used.add(star);
      this.from[n] = star.dir.clone().multiplyScalar(DISTANCE).add(camera.position);
      this.delays[n] = (px[n].x - left) / (gridW * unit);
      star.color.clone().lerp(gold, 0.6).toArray(colors, n * 3);
    });
    const big = Math.max(7.5, Math.min(13, unit * 0.86));
    this.sizes = this.nodes.map((n, i) => (n.major ? big : big * 0.66) * (0.92 + ((i * 37) % 11) / 66));
    this.lineHalf = ((Math.max(2.6, Math.min(3.8, unit * 0.27)) / viewHeight) * Math.tan((camera.fov * Math.PI) / 360) * DISTANCE);

    for (const old of [this.points, this.lines]) {
      old?.geometry.dispose();
      (old?.material as Material | undefined)?.dispose();
    }
    this.group.clear();

    const pg = new BufferGeometry();
    pg.setAttribute('position', new BufferAttribute(new Float32Array(this.nodes.length * 3), 3));
    pg.setAttribute('tint', new BufferAttribute(colors, 3));
    pg.setAttribute('size', new BufferAttribute(new Float32Array(this.sizes), 1));
    const pm = starMaterial();
    // Positions here are world space, not sky directions.
    pm.vertexShader = pm.vertexShader
      .replace('vFade = smoothstep(-0.2, -0.03, dir.y);', 'vFade = 1.0;')
      .replace('vec4(cameraPosition + position, 1.0)', 'vec4(position, 1.0)');
    this.points = new Points(pg, pm);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;

    const lg = new BufferGeometry();
    lg.setAttribute('position', new BufferAttribute(new Float32Array(this.links.length * 12), 3));
    const across = new Float32Array(this.links.length * 4);
    const index: number[] = [];
    this.links.forEach((_, i) => {
      across.set([-1, 1, -1, 1], i * 4);
      const q = i * 4;
      index.push(q, q + 1, q + 3, q, q + 3, q + 2);
    });
    lg.setAttribute('across', new BufferAttribute(across, 1));
    lg.setIndex(index);
    this.lines = new Mesh(lg, new ShaderMaterial({
      vertexShader: lineVertex, fragmentShader: lineFragment, transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { opacity: { value: 0 }, color: { value: new Color('#CFE3F2') } },
    }));
    this.lines.frustumCulled = false;
    this.lines.renderOrder = 1;
    this.group.add(this.lines, this.points);
    this.state = -1;
  }

  /**
   * `time` since load, `away` how far the camera has scrolled from the dome
   * (in stops). Returns true while the stars are moving.
   */
  update(time: number, away: number, night: number, pixelRatio: number, reducedMotion: boolean): boolean {
    if (!this.points || !this.lines) return false;
    const hold = 1 - Math.max(0, Math.min(1, (away - 0.03) / 0.5));
    const t = reducedMotion ? 10 : Math.min(time, 3.2);
    const state = Math.round(t * 1000) + hold * 1e7;
    const pm = this.points.material as ShaderMaterial;
    pm.uniforms.scale.value = pixelRatio;
    pm.uniforms.opacity.value = night;
    this.group.visible = night > 0.01;
    if (state === this.state) return false;
    this.state = state;

    const pos = this.points.geometry.attributes.position as BufferAttribute;
    const sizes = this.points.geometry.attributes.size as BufferAttribute;
    const at: Vector3[] = [];
    const progress: number[] = [];
    for (let i = 0; i < this.nodes.length; i++) {
      const p = ease((t - 0.6 - this.delays[i] * 0.9) / 1.5) * ease(hold);
      progress.push(p);
      at.push(new Vector3().lerpVectors(this.from[i], this.to[i], p));
      pos.setXYZ(i, at[i].x, at[i].y, at[i].z);
      sizes.setX(i, 3 + (this.sizes[i] - 3) * p);
    }
    pos.needsUpdate = true;
    sizes.needsUpdate = true;

    const line = this.lines.geometry.attributes.position as BufferAttribute;
    const view = new Vector3();
    const side = new Vector3();
    const a = new Vector3();
    const b = new Vector3();
    const dir = new Vector3();
    this.links.forEach(([i, j], n) => {
      // Lines draw themselves once both ends have arrived.
      const grow = Math.max(0, Math.min(1, (Math.min(progress[i], progress[j]) - 0.9) / 0.1));
      dir.subVectors(at[j], at[i]);
      a.copy(at[i]).addScaledVector(dir, 0.08);
      b.copy(at[i]).addScaledVector(dir, 0.08 + 0.84 * grow);
      view.subVectors(a, this.origin);
      side.crossVectors(dir, view).setLength(grow > 0 ? this.lineHalf : 0);
      line.setXYZ(n * 4, a.x - side.x, a.y - side.y, a.z - side.z);
      line.setXYZ(n * 4 + 1, a.x + side.x, a.y + side.y, a.z + side.z);
      line.setXYZ(n * 4 + 2, b.x - side.x, b.y - side.y, b.z - side.z);
      line.setXYZ(n * 4 + 3, b.x + side.x, b.y + side.y, b.z + side.z);
    });
    line.needsUpdate = true;
    (this.lines.material as ShaderMaterial).uniforms.opacity.value = 0.85 * night * hold;
    return true;
  }
}
