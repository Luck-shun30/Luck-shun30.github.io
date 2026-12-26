/** The 3D world: renderer, camera, loop and wiring. Loaded after the HTML has painted. */
import {
  ACESFilmicToneMapping, Group, Mesh, Object3D, PCFShadowMap, PerspectiveCamera, PointLight, Scene, Sprite,
  Vector3, WebGLRenderer,
} from 'three';
import { applyAO } from './ao.ts';
import { Boards, isNarrow } from './boards.ts';
import { Hotspots } from './hotspots.ts';
import { GROUND_MESHES } from './hill.ts';
import { paintMaterial, type LampData } from './kit.ts';
import { NameStars } from './name.ts';
import { dawnAt, keyPose, keys, measureRests, poseAt, progressAt, terrace, type Pose, type Rest } from './path.ts';
import { loadStars, Sky } from './sky.ts';
import type { Frame, StopId } from './types.ts';
import { buildWorld } from './world.ts';

const MAX_RATIO = 1.75;
const LIGHTS = 3;
const SMOOTH = 0.25;

export interface Engine {
  react(control: HTMLElement): number;
  /** Index of the key a section or bay belongs to. */
  keyOf(element: Element): number;
  scrollToKey(i: number): void;
  currentKey(): number;
}

export async function start(canvas: HTMLCanvasElement): Promise<Engine> {
  const context = canvas.getContext('webgl2', { antialias: true, powerPreference: 'high-performance' });
  if (!context) throw new Error('WebGL2 unavailable');
  const renderer = new WebGLRenderer({ canvas, context, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    document.documentElement.classList.remove('world');
  });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  const params = new URLSearchParams(import.meta.env.DEV ? location.search : '');
  const frozen = params.has('t') ? Number(params.get('t')) : null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const [stars, ao] = await Promise.all([
    loadStars(`${import.meta.env.BASE_URL}stars.bin`),
    fetch(`${import.meta.env.BASE_URL}ao.bin`).then((r) => (r.ok ? r.arrayBuffer() : new ArrayBuffer(0))),
  ]);

  const world = buildWorld();
  if (!applyAO(world.statics, ao)) console.warn('Baked shading is stale or missing: run `npm run bake`.');

  const scene = new Scene();
  const sky = new Sky();
  scene.fog = sky.fog;
  scene.add(sky.group, sky.key, sky.key.target, sky.hemi);

  world.statics.forEach((g, i) => {
    const m = new Mesh(g, paintMaterial);
    // The open ground skips the shadow pass; its shading is baked.
    m.castShadow = i >= GROUND_MESHES;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    scene.add(m);
  });

  const groups = new Map<StopId, Group>();
  const signs: Object3D[] = [];
  for (const stop of world.stops) {
    const t = terrace(stop.id);
    const g = new Group();
    g.position.copy(t.position);
    g.rotation.y = t.yaw;
    g.add(stop.dynamics);
    scene.add(g);
    groups.set(stop.id, g);
    stop.dynamics.traverse((o) => {
      if (o.userData.signboard) signs.push(o);
    });
  }
  scene.updateMatrixWorld(true);

  interface Lamp { data: LampData; position: Vector3; glow?: Sprite }
  const lamps: Lamp[] = [];
  scene.traverse((o) => {
    if (o.userData.lamp) {
      const glow = o.parent?.children.find((c) => (c as Sprite).isSprite) as Sprite | undefined;
      lamps.push({ data: o.userData.lamp as LampData, position: o.getWorldPosition(new Vector3()), glow });
    }
  });
  const points = Array.from({ length: LIGHTS }, () => {
    const l = new PointLight('#ffffff', 0, 10, 1.6);
    scene.add(l);
    return l;
  });

  const camera = new PerspectiveCamera(35, 1, 0.5, 2000);
  const pose: Pose = { position: new Vector3(), target: new Vector3(), fov: 35 };
  const name = new NameStars(stars);

  let rests: Rest[] = [];
  let width = 0;
  let height = 0;
  let ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
  let dirty = true;
  let shadowDirty = true;
  const markDirty = () => { dirty = true; };

  const measure = () => {
    rests = measureRests(document, window.innerHeight, window.scrollY);
    markDirty();
  };

  const boards = new Boards(world.stops.flatMap((s) => s.boards.map((board) => ({ board, stop: s.id }))));
  const hotspots = new Hotspots(world.stops.flatMap((s) => s.hotspots), camera, markDirty);

  let starsAdded = false;
  const resize = () => {
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // The name and moon are composed for the first stop at this shape.
    const home = keyPose(0, camera.aspect);
    camera.position.copy(home.position);
    camera.fov = home.fov;
    camera.lookAt(home.target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    name.layout(camera, width, height, width < 760 ? 74 : 0);
    sky.placeMoon(camera, camera.aspect < 1 ? 0.7 : 0.87, camera.aspect < 1 ? 0.42 : 0.3);
    if (!starsAdded) {
      sky.setStars(stars, name.used);
      starsAdded = true;
    }
    for (const s of signs) s.visible = !isNarrow();
    shadowDirty = true;
    measure();
  };
  scene.add(name.group);

  const keyOf = (element: Element) => {
    const section = element.closest('section.stop');
    if (!section) return -1;
    const bay = element.closest('.bay');
    const bayIndex = bay ? [...section.querySelectorAll('.bay')].indexOf(bay) : -1;
    const i = keys.findIndex((k) => k.stop === section.id && k.bay === bayIndex);
    return i >= 0 ? i : keys.findIndex((k) => k.stop === section.id);
  };
  const scrollToKey = (i: number) => {
    window.scrollTo({ top: rests[i].from + 1, behavior: reduced.matches ? 'auto' : 'smooth' });
  };

  // `.world` changes the page layout, so it must be on before rests are measured.
  const root = document.documentElement;
  root.classList.add('world');
  try {
    resize();
  } catch (e) {
    root.classList.remove('world');
    throw e;
  }
  window.addEventListener('resize', resize);
  new ResizeObserver(measure).observe(document.querySelector('main')!);
  window.addEventListener('scroll', markDirty, { passive: true });

  if (params.has('stop')) {
    const bay = params.has('bay') ? Number(params.get('bay')) : -1;
    const i = keys.findIndex((k) => k.stop === params.get('stop') && k.bay === bay);
    if (i >= 0) window.scrollTo({ top: rests[i].from + 1, behavior: 'instant' });
  }

  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || reduced.matches) return;
    parallax.tx = e.clientX / width - 0.5;
    parallax.ty = e.clientY / height - 0.5;
  }, { passive: true });

  let u = progressAt(window.scrollY, rests);
  let velocity = 0;
  let last = performance.now();
  const began = last;
  let slow = 0;
  let frameMs = 16;
  let wasBusy = false;
  const lastTarget = new Vector3(1e9, 0, 0);
  let lastDawn = -1;
  const stats = { calls: 0, triangles: 0, frameMs: 0, ratio, frames: 0, u: 0 };

  const tick = (now: number) => {
    const raw = now - last;
    const dt = Math.min(0.05, raw / 1000);
    last = now;
    const reducedMotion = reduced.matches;
    const time = frozen ?? (reducedMotion ? 0 : (now - began) / 1000);

    // Critically damped follow of the scroll position along the path.
    const goal = progressAt(window.scrollY, rests);
    if (reducedMotion || frozen !== null) {
      if (u !== goal) dirty = true;
      u = goal;
    } else if (Math.abs(goal - u) > 0.0002 || Math.abs(velocity) > 0.0005) {
      const omega = 2 / SMOOTH;
      const x = omega * dt;
      const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
      const change = u - goal;
      const temp = (velocity + omega * change) * dt;
      velocity = (velocity - omega * temp) * decay;
      u = goal + (change + temp) * decay;
      dirty = true;
    } else {
      u = goal;
      velocity = 0;
    }
    if (Math.abs(parallax.tx - parallax.x) + Math.abs(parallax.ty - parallax.y) > 0.002) {
      const k = Math.min(1, dt * 4);
      parallax.x += (parallax.tx - parallax.x) * k;
      parallax.y += (parallax.ty - parallax.y) * k;
      dirty = true;
    }

    if (hotspots.update(dt)) {
      dirty = true;
      shadowDirty = true;
    }

    const dawn = dawnAt(u);
    world.stops.forEach((stop) => {
      const first = keys.findIndex((k) => k.stop === stop.id);
      let near = 0;
      for (let i = first; keys[i]?.stop === stop.id; i++) near = Math.max(near, 1 - Math.abs(u - i));
      const group = groups.get(stop.id)!;
      const visible = near > -1.2;
      if (group.visible !== visible) {
        group.visible = visible;
        shadowDirty = true;
      }
      if (!visible || !stop.update) return;
      const frame: Frame = { time, dt, dawn, near: Math.max(0, near), reducedMotion };
      if (stop.update(frame)) {
        dirty = true;
        shadowDirty = true;
      }
    });

    poseAt(u, camera.aspect, pose);
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);
    camera.translateX(parallax.x * 0.7);
    camera.translateY(-parallax.y * 0.4);
    camera.lookAt(pose.target);
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();

    const night = 1 - Math.max(0, Math.min(1, (dawn - 0.3) / 0.45));
    if (name.update(time, u, night, ratio, reducedMotion)) dirty = true;
    // The sky also runs its shooting star, so it is asked every frame.
    if (sky.update(camera, pose.target, dawn, time, ratio, height) && !reducedMotion) dirty = true;

    if (!dirty) {
      wasBusy = false;
      return;
    }
    dirty = false;

    // Lend the real lights to the lamps nearest the view.
    const key = keys[Math.round(u)];
    const near = lamps
      .map((l) => ({ l, d: l.position.distanceToSquared(pose.target) }))
      .sort((a, b) => a.d - b.d);
    const dim = 1 - dawn * 0.65;
    const level = (d: LampData) => (d.bay === undefined || key.bay < 0 ? 1 : d.bay === key.bay ? 2.1 : 0.3) * (1 + (d.boost ?? 0));
    for (const { l } of near) {
      if (l.glow) l.glow.material.opacity = (l.glow.userData.glow as number) * Math.min(1.4, level(l.data)) * dim;
    }
    points.forEach((p, i) => {
      const n = near[i];
      if (!n) return;
      p.position.copy(n.l.position);
      p.color.set(n.l.data.color);
      p.distance = n.l.data.distance;
      p.intensity = n.l.data.intensity * level(n.l.data) * dim * 2.2;
    });

    if (shadowDirty || lastTarget.distanceToSquared(pose.target) > 0.0004 || Math.abs(dawn - lastDawn) > 0.002) {
      const size = Math.max(14, Math.min(30, camera.position.distanceTo(pose.target) * 0.75));
      const s = sky.key.shadow.camera;
      s.left = s.bottom = -size;
      s.right = s.top = size;
      s.near = 10;
      s.far = 120;
      s.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
      lastTarget.copy(pose.target);
      lastDawn = dawn;
      shadowDirty = false;
    }

    renderer.info.reset();
    renderer.render(scene, camera);
    boards.update(camera, u);

    stats.calls = renderer.info.render.calls;
    stats.triangles = renderer.info.render.triangles;
    stats.u = u;
    stats.frames++;
    // Step the resolution down if continuous drawing cannot keep up.
    if (wasBusy && raw < 200) {
      frameMs += (raw - frameMs) * 0.08;
      slow = frameMs > 22 ? slow + 1 : 0;
      if (slow > 45 && ratio > 1) {
        ratio = Math.max(1, ratio - 0.25);
        slow = 0;
        frameMs = 16;
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        dirty = true;
      }
    }
    wasBusy = true;
    stats.frameMs = frameMs;
    stats.ratio = ratio;
  };

  // Compile every material up front so the first scroll does not hitch.
  renderer.compile(scene, camera);
  // First frame before the page switches over, so there is never a blank flash.
  tick(performance.now());
  renderer.setAnimationLoop(tick);
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    wasBusy = false;
    renderer.setAnimationLoop(document.hidden ? null : tick);
    markDirty();
  });
  if (import.meta.env.DEV) {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    Object.assign(window, {
      __hill: {
        stats,
        gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown',
        redraw: () => { dirty = true; shadowDirty = true; },
        keyTops: () => rests.map((r) => r.from),
      },
    });
  }
  void document.fonts.ready.then(measure);

  return {
    react: (control) => hotspots.activate(control, reduced.matches),
    keyOf,
    scrollToKey,
    currentKey: () => Math.round(progressAt(window.scrollY, rests)),
  };
}
