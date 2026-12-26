/** The 3D world: renderer, camera, loop and wiring. Loaded after the HTML has painted. */
import {
  ACESFilmicToneMapping, BufferGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshBasicMaterial, type Object3D, PCFShadowMap, PerspectiveCamera, PointLight, Points, PointsMaterial, Scene, Sprite, Vector3, WebGLRenderer,
} from 'three';
import { applyAO, parseAO } from './ao.ts';
import { Batch, UNDRAWN } from './batch.ts';
import { Boards } from './boards.ts';
import { fitPose } from './fit.ts';
import { Hotspots } from './hotspots.ts';
import * as kit from './kit.ts';
import { paintMaterial, type LampData } from './kit.ts';
import { pathLamps } from './hill.ts';
import { buildLife, type Life } from './life.ts';
import { NameStars } from './name.ts';
import { Occluders } from './occlude.ts';
import {
  basePose, dawnAt, measureRests, newPose, PER_VIEW, poseAt, progressAt, stopAt, terrace, terraces, viewList,
  type PathView, type Pose, type Rest,
} from './path.ts';
import { loadStars, Sky } from './sky.ts';
import type { Frame, Stop, StopId } from './types.ts';
import { type Built, type Chunk, landChunks, stopChunk } from './world.ts';

const MAX_RATIO = 1.75;
const LIGHTS = 3;
const SMOOTH = 0.25;
/** Frames are drawn at full rate for this long after the visitor last did anything. */
const BUSY_MS = 1000;
/** Otherwise ambient motion is drawn no more often than this (30fps). */
const IDLE_MS = 1000 / 30 - 4;

/** Longest stretch of building, in ms, before the page is given a turn. */
const SLICE = 10;

const turn = () => new Promise<void>((done) => {
  const channel = new MessageChannel();
  channel.port1.onmessage = () => done();
  channel.port2.postMessage(0);
});

/** Runs a builder in slices. */
async function sliced<T>(steps: Generator<void, T>): Promise<T> {
  let since = performance.now();
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
    if (performance.now() - since > SLICE) {
      await turn();
      since = performance.now();
    }
  }
}

export interface Engine {
  react(control: HTMLElement): number;
  /** Index of the view that shows an element, or -1. */
  viewOf(element: Element): number;
  scrollToView(i: number): void;
  /** True if the current view already shows the element. */
  showing(element: Element): boolean;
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

  const aoFile = fetch(`${import.meta.env.BASE_URL}ao.bin`).then((r) => (r.ok ? r.arrayBuffer() : new ArrayBuffer(0))).then(parseAO);
  const stars = await loadStars(`${import.meta.env.BASE_URL}stars.bin`);

  // Context, stars and sky each get a turn of their own, so none adds up to a stall.
  await turn();
  const scene = new Scene();
  scene.matrixWorldAutoUpdate = false;
  const sky = new Sky();
  scene.fog = sky.fog;
  scene.add(sky.group, sky.key, sky.key.target, sky.hemi);

  interface Live {
    stop: Stop;
    order: number;
    group: Group;
    statics: Mesh;
    batch: Batch;
    casters: Object3D[];
    glows: Sprite[];
    away: number;
  }
  const built: Live[] = [];
  const groups = new Map<StopId, Group>();
  let life: Life | null = null;
  const trees: Mesh[] = [];
  /** The planting of each leg, drawn only while the camera is near it. */
  const dressing: { mesh: Mesh; leg: number }[] = [];
  let treesCast = true;

  interface Lamp { data: LampData; position: Vector3; glow?: Sprite }
  const lamps: Lamp[] = [];
  const points = Array.from({ length: LIGHTS }, () => {
    const l = new PointLight('#ffffff', 0, 10, 1.6);
    scene.add(l);
    return l;
  });

  await turn();
  const camera = new PerspectiveCamera(35, 1, 0.5, 2000);
  const pose = newPose();
  const name = new NameStars(stars);

  let portrait = window.innerWidth < window.innerHeight;
  let views: PathView[] = viewList(portrait);
  /** Each view's stance, fitted to the window. */
  let poses: Pose[] = [];
  let rests: Rest[] = [];
  /** The fact the visitor is on, kept across resizes and rotation. */
  let fact = '';
  let lastInput = -BUSY_MS;
  let ambient = false;
  let lastDraw = 0;
  let width = 0;
  let height = 0;
  let ratio = Math.min(window.devicePixelRatio || 1, MAX_RATIO);
  let dirty = true;
  let shadowDirty = true;
  const markDirty = () => { dirty = true; };

  const measure = () => {
    rests = measureRests(document, views, window.scrollY);
    markDirty();
  };

  const occluders = new Occluders();
  const boards = new Boards(occluders);
  const hotspots = new Hotspots(camera, markDirty);

  const viewIndex = () => Math.round(progressAt(window.scrollY, rests));

  const jumpTo = (i: number) => {
    window.scrollTo({ top: rests[i].from + 1, behavior: 'instant' });
    u = i;
    velocity = 0;
    boards.stale();
    markDirty();
  };

  let starsAdded = false;
  let shape = '';
  const resize = () => {
    // The stop the visitor was on, before the list or the layout changes.
    const was = rests.length ? views[viewIndex()] : undefined;
    width = document.documentElement.clientWidth;
    height = window.innerHeight;
    portrait = width < height;
    views = viewList(portrait);
    for (const t of terraces) {
      const count = views.filter((v) => v.stop === t.id).length;
      document.getElementById(t.id)!.style.minHeight = `${count * PER_VIEW[portrait ? 'port' : 'land']}svh`;
    }
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;

    boards.prepare(portrait);
    scene.updateMatrixWorld(true);
    poses = [];
    fit();

    compose();
    if (!starsAdded) {
      sky.setStars(stars, name.used);
      starsAdded = true;
    }
    shadowDirty = true;
    measure();

    // A phone's address bar also fires resize: only move if the layout did.
    const next = `${width} ${portrait} ${document.documentElement.scrollHeight}`;
    if (was && next !== shape) {
      const i = views.findIndex((v) => v.stop === was.stop && v.faces.includes(fact));
      jumpTo(i >= 0 ? i : views.findIndex((v) => v.stop === was.stop));
    }
    shape = next;
  };

  /** Fits the camera to each view's faces, for one stop or all of them. */
  const fit = (only?: StopId) => {
    const scales = new Map<string, number>();
    views.forEach((view, at) => {
      if (only && view.stop !== only) return;
      const boxes = boards.boxes(view);
      const fitted = fitPose(basePose(view, camera.aspect), boxes, width, height);
      boxes.forEach((box, i) => scales.set(box.id, Math.min(fitted.scales[i], scales.get(box.id) ?? Infinity)));
      poses[at] = fitted.pose;
    });
    boards.settle(scales, only);
    boards.stale();
  };

  /** The name and moon are composed for the first view at this shape. */
  const compose = () => {
    aim(poses[0]);
    name.layout(camera, width, height, portrait ? 74 : 0);
    sky.placeMoon(camera, portrait ? 0.7 : 0.87, portrait ? 0.42 : 0.3);
  };

  const aim = (p: Pose) => {
    camera.position.copy(p.position);
    camera.lookAt(p.target);
    camera.fov = p.fov;
    if (p.ox || p.oy) camera.setViewOffset(width, height, p.ox * width, p.oy * height, width, height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };
  scene.add(name.group);

  const idsOf = (element: Element) => element.closest('.face, .spot')?.id ?? '';
  const viewOf = (element: Element) => {
    const id = idsOf(element);
    const i = views.findIndex((v) => v.faces.includes(id));
    return i >= 0 ? i : views.findIndex((v) => v.stop === element.closest('section.stop')?.id);
  };
  const scrollToView = (i: number) => {
    window.scrollTo({ top: rests[i].from + 1, behavior: reduced.matches ? 'auto' : 'smooth' });
  };

  let u = 0;
  let velocity = 0;
  await turn();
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
  for (const type of ['scroll', 'wheel', 'pointermove', 'pointerdown', 'keydown', 'touchstart', 'touchmove']) {
    window.addEventListener(type, () => { lastInput = performance.now(); }, { passive: true });
  }

  // A link straight to a stop: the plain page scrolled before the sections grew.
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  if (params.has('view')) {
    const i = views.findIndex((v) => v.id === params.get('view'));
    if (i >= 0) window.scrollTo({ top: rests[i].from + 1, behavior: 'instant' });
  }
  u = progressAt(window.scrollY, rests);

  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || reduced.matches) return;
    parallax.tx = e.clientX / width - 0.5;
    parallax.ty = e.clientY / height - 0.5;
  }, { passive: true });

  let last = performance.now();
  const began = last;
  let slow = 0;
  let frameMs = 16;
  let wasBusy = false;
  const lastTarget = new Vector3(1e9, 0, 0);
  let lastDawn = -1;
  const stats = { calls: 0, triangles: 0, frameMs: 0, ratio, frames: 0, u: 0, ready: false };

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

    const dawn = dawnAt(u, views);
    const active = views[Math.round(u)];
    fact = views[Math.round(goal)].faces.includes(fact) ? fact : (views[Math.round(goal)].faces[0] ?? '');
    const at = stopAt(u, views);
    for (const d of dressing) d.mesh.visible = Math.abs(at - d.leg - 0.5) < (portrait ? 0.9 : 1.2);
    const reading = new Set<StopId>();
    for (const b of built) {
      const { stop, group } = b;
      const away = Math.abs(at - b.order);
      const visible = away < 2.2;
      if (group.visible !== visible) {
        group.visible = visible;
        shadowDirty = true;
      }
      if (away < 0.99) reading.add(stop.id);
      // Shadows only from the stops close enough to show them.
      if ((away < 0.75) !== (b.away < 0.75)) {
        for (const c of b.casters) c.castShadow = away < 0.75;
        shadowDirty = true;
      }
      const casting = away < (portrait ? 0.6 : 1.2);
      if (casting !== b.statics.castShadow) {
        b.statics.castShadow = casting;
        shadowDirty = true;
      }
      // Far lamps keep their light but not their halo.
      if ((away < 1.5) !== (b.away < 1.5)) for (const g of b.glows) g.layers.set(away < 1.5 ? 0 : UNDRAWN);
      b.away = away;
      if (!visible || !stop.update) continue;
      const frame: Frame = { time, dt, dawn, near: Math.max(0, 1 - away), reducedMotion, view: active.id, portrait };
      if (stop.update(frame)) {
        ambient = true;
        shadowDirty = true;
      }
    }

    poseAt(u, poses, pose);
    // On a phone's close-ups the trees are too far off for their shadows to show.
    const woods = !portrait || pose.position.distanceTo(pose.target) > 16;
    if (woods !== treesCast) {
      treesCast = woods;
      for (const t of trees) t.castShadow = woods;
      shadowDirty = true;
    }
    aim(pose);
    camera.translateX(parallax.x * 0.7);
    camera.translateY(-parallax.y * 0.4);
    camera.lookAt(pose.target);
    camera.updateMatrixWorld();

    const night = 1 - Math.max(0, Math.min(1, (dawn - 0.3) / 0.45));
    // The name drifts apart over the first stretch of the path.
    if (name.update(time, u, night, ratio, reducedMotion)) ambient = true;
    // The sky also runs its shooting star, so it is asked every frame.
    if (sky.update(camera, pose.target, dawn, time, ratio, height) && !reducedMotion) ambient = true;
    if (life?.update({ time, dt, dawn, camera, view: active.id, faces: boards.rects(), reducedMotion })) ambient = true;

    if (!dirty && !(ambient && (now - lastInput < BUSY_MS || now - lastDraw >= IDLE_MS))) {
      wasBusy = false;
      return;
    }
    dirty = false;
    ambient = false;
    lastDraw = now;
    scene.updateMatrixWorld();
    // Faces first: a temporary surface must be in the frame that shows its text.
    if (boards.update(camera, reading, views[Math.round(goal)].id, width, height, now)) shadowDirty = true;
    // The camera came to rest between two looks: take one more.
    if (boards.pending) dirty = true;
    for (const b of built) if (b.group.visible) b.batch.sync();

    // Lend the real lights to the lamps nearest the view.
    const near = lamps
      .map((l) => ({ l, d: l.position.distanceToSquared(pose.target) }))
      .sort((a, b) => a.d - b.d);
    const dim = 1 - dawn * 0.65;
    const focused = lamps.some((l) => l.data.view === active.id);
    const level = (d: LampData) => (!d.view || !focused ? 1 : d.view === active.id ? 2.1 : 0.3) * (1 + (d.boost ?? 0));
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

  /** Adds one static mesh with its baked shading. */
  const addChunk = async (chunk: Chunk) => {
    if (!applyAO(chunk.geometry, ao)) console.warn('Baked shading is stale or missing: run `npm run bake`.');
    occluders.addStatic(chunk.geometry, chunk.parts);
    const mesh = new Mesh(chunk.geometry, paintMaterial);
    // The open ground skips the shadow pass; its shading is baked.
    mesh.castShadow = chunk.kind !== 'ground' && chunk.kind !== 'dressing';
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    if (chunk.kind === 'ground') mesh.userData.ground = true;
    if (chunk.walk) mesh.userData.walk = chunk.walk;
    if (chunk.kind === 'trees') {
      trees.push(mesh);
      mesh.castShadow = treesCast;
    }
    await renderer.compileAsync(mesh, camera, scene);
    if (chunk.kind === 'dressing') dressing.push({ mesh, leg: chunk.leg! });
    scene.add(mesh);
    mesh.updateMatrixWorld();
    shadowDirty = true;
    markDirty();
    return mesh;
  };

  const addStop = async ({ stop, chunk }: Built, order: number) => {
    const statics = await addChunk(chunk);
    await turn();
    const t = terrace(stop.id);
    const group = new Group();
    group.position.copy(t.position);
    group.rotation.y = t.yaw;
    group.add(stop.dynamics);
    group.updateMatrixWorld(true);
    const batch = new Batch(group);
    const casters: Object3D[] = [];
    const glows: Sprite[] = [];
    group.traverse((o) => {
      if (o.castShadow) casters.push(o);
      if ((o as Sprite).isSprite) glows.push(o as Sprite);
      if (o.userData.lamp) {
        const glow = o.parent?.children.find((c) => (c as Sprite).isSprite) as Sprite | undefined;
        lamps.push({ data: o.userData.lamp as LampData, position: o.getWorldPosition(new Vector3()), glow });
      }
    });
    await turn();
    await renderer.compileAsync(group, camera, scene);
    scene.add(group);
    groups.set(stop.id, group);
    occluders.addMoving(group);
    built.push({ stop, order, group, statics, batch, casters, glows, away: 0 });
    hotspots.add(stop.hotspots);
    boards.add(stop.boards.map((board) => ({ board, stop: stop.id })));
    scene.updateMatrixWorld(true);
    await turn();
    boards.prepare(portrait, stop.id);
    fit(stop.id);
    // The first view's lens is only settled once its faces are in.
    if (order === 0) compose();
    shadowDirty = true;
    markDirty();
  };

  /** The lit glass of the lanterns along the path, all in two draws. */
  const pathLights = (): Object3D[] => {
    const at = terraces.slice(0, -1).flatMap((_, leg) => pathLamps(leg));
    const glass = new InstancedMesh(new CylinderGeometry(0.11, 0.11, 0.3, 8), new MeshBasicMaterial({ color: kit.P.amber, toneMapped: false }), at.length);
    at.forEach((p, i) => glass.setMatrixAt(i, new Matrix4().makeTranslation(p.x, p.y, p.z)));
    const halo = kit.glow(kit.P.amber, 1, 0.5).material;
    const haloes = new Points(new BufferGeometry().setFromPoints(at), new PointsMaterial({
      map: halo.map, color: halo.color, size: 2.4, opacity: 0.5, transparent: true, depthWrite: false, blending: halo.blending,
    }));
    glass.computeBoundingSphere();
    for (const o of [glass, haloes]) o.updateMatrixWorld();
    return [glass, haloes];
  };

  // The sky and the name first.
  await turn();
  await renderer.compileAsync(scene, camera);
  tick(performance.now());
  renderer.setAnimationLoop(tick);

  // Then the stop the visitor is on, the hill, and the rest outwards from there.
  const first = views[Math.round(u)].order;
  const ao = await aoFile;
  await addStop(await sliced(stopChunk(first)), first);
  const rest = async () => {
    await turn();
    for (const chunk of await sliced(landChunks())) {
      await addChunk(chunk);
      await turn();
    }
    for (const order of terraces.map((_, i) => i).filter((i) => i !== first).sort((a, b) => Math.abs(a - first) - Math.abs(b - first))) {
      await addStop(await sliced(stopChunk(order)), order);
      await turn();
    }
    scene.add(...pathLights());
    life = await sliced(buildLife());
    await turn();
    scene.add(life.object);
    boards.verify();
    stats.ready = true;
    markDirty();
  };
  rest().catch((e: unknown) => console.error(e));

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
        views: () => views.map((v) => ({ id: v.id, faces: v.faces })),
        go: (id: string) => jumpTo(views.findIndex((v) => v.id === id)),
        /** Scroll to the middle of the glide after view i. */
        between: (i: number) => window.scrollTo({ top: (rests[i].to + rests[i + 1].from) / 2, behavior: 'instant' }),
        faces: () => boards.report(),
      },
    });
  }
  if (document.fonts.status !== 'loaded') void document.fonts.ready.then(resize);

  return {
    react: (control) => hotspots.activate(control, reduced.matches),
    viewOf,
    scrollToView,
    showing: (element) => views[viewIndex()].faces.includes(idsOf(element)),
  };
}
