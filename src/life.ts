/**
 * Ambient life on the hill. Animals come out of hiding, cross the part of the
 * hill in view, sometimes stop to look about, and go. Fireflies drift until
 * dawn. Everything here is random at run time: none of it is baked.
 */
import {
  CircleGeometry, Group, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3, type Object3D, type PerspectiveCamera,
} from 'three';
import type { ScreenRect } from './boards.ts';
import { Animal, type Pace } from './life/animal.ts';
import { Fireflies } from './life/fireflies.ts';
import type { Species } from './life/models.ts';
import { Finder, hitsFace, newRoute, screenBox, STEP, type Body, type Route, type View } from './life/routes.ts';
import { Terrain } from './life/terrain.ts';

export interface LifeFrame {
  /** Seconds since start. Frozen when reduced motion is on. */
  time: number;
  /** Seconds since the last tick, clamped to 0.05. */
  dt: number;
  /** 0 is 1am, 1 is just after sunrise. */
  dawn: number;
  camera: PerspectiveCamera;
  /** Active view as `stop:name`. */
  view: string;
  /** Screen rectangles (CSS pixels) of the faces showing: stay out from in front of them. */
  faces: ScreenRect[];
  reducedMotion: boolean;
}

export interface Life {
  /** Added to the scene in world space. */
  object: Object3D;
  /** Called every tick. Return true while something is moving: it is then drawn at up to 30fps. */
  update(frame: LifeFrame): boolean;
}

/** Never more than this many animals out at once. */
const MOST = 3;

interface Actor {
  animal: Animal;
  /** Scale on a wide screen. */
  full: number;
  body: Body;
  route: Route;
  active: boolean;
  /** Metres along the route; negative while waiting to set off. */
  at: number;
  /** Where it means to stop, or -1. */
  halt: number;
  pause: number;
  pace: Pace;
  /** Pace after the stop. */
  then: Pace;
  unseen: number;
}

/** Scale and, for each, how likely it is to be picked. */
const CAST: [Species, number][] = [['fox', 1.15], ['doe', 1.1], ['buck', 1.12], ['rabbit', 1.25], ['rabbit', 0.98], ['rabbit', 0.9], ['raccoon', 1.45]];
type Kind = 'fox' | 'doe' | 'buck' | 'rabbits' | 'raccoon';
const WEIGHTS: Record<Kind, number> = { fox: 3, doe: 2, buck: 2, rabbits: 2.5, raccoon: 2 };

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Soft contact shadows: the moon's shadow map only redraws when the world does. */
function shadows(count: number): InstancedMesh {
  const g = new CircleGeometry(1, 20);
  g.rotateX(-Math.PI / 2);
  const material = new ShaderMaterial({
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vAt;
      void main() { gl_FragColor = vec4(0.02, 0.08, 0.09, 0.55 * smoothstep(1.0, 0.15, length(vAt))); }`,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new InstancedMesh(g, material, count);
  mesh.frustumCulled = false;
  mesh.count = 0;
  return mesh;
}

/** Yields between animals: each one is modelled from scratch. */
export function* buildLife(): Generator<void, Life> {
  const object = new Group();
  const actors: Actor[] = [];
  for (const [species, scale] of CAST) {
    const animal = new Animal(species, scale);
    object.add(animal.mesh);
    actors.push({
      animal,
      full: scale,
      body: { height: 0, length: 0, radius: 0 },
      route: newRoute(), active: false, at: 0, halt: -1, pause: 0, pace: 'walk' as Pace, then: 'walk' as Pace, unseen: 0,
    });
    yield;
  }
  /** Phones have only slim strips of hill between their faces, so the animals are smaller there. */
  const fit = (narrow: boolean) => {
    for (const a of actors) {
      if (a.active) continue;
      // A phone's rabbits are all kit-sized, which is what fits under its faces.
      const scale = !narrow ? a.full : a.animal.species === 'rabbit' ? 0.7 : a.full * 0.76;
      a.animal.resize(scale);
      const s = a.animal.shape.size;
      a.body.height = s.height * scale;
      a.body.length = s.length * scale;
      a.body.radius = Math.max(0.24, s.width * scale * 0.55);
    }
  };
  fit(false);
  const blobs = shadows(MOST);
  object.add(blobs);
  const flies = new Fireflies();
  object.add(flies.points);

  let land: Terrain | null = null;
  let finder: Finder;
  const view: View = { camera: null as unknown as PerspectiveCamera, faces: [], width: 0, height: 0 };
  let viewName = '';
  let next = 1.2;
  let settle = 0;
  let pending: Kind | null = null;
  let tries = 0;
  let last: Kind | null = null;
  let wasStill = false;
  const found = newRoute();
  const lastEye = new Vector3(1e9, 0, 0);
  let moving = 0;

  const box = { x: 0, y: 0, width: 0, height: 0 };
  const m = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const normal = new Vector3();
  const size = new Vector3();
  const spot = new Vector3();

  const members = (kind: Kind): Actor[] => actors.filter((a) => (kind === 'rabbits' ? a.animal.species === 'rabbit' : a.animal.species === kind));

  const out = () => actors.reduce((n, a) => n + (a.active ? 1 : 0), 0);

  const pick = (): Kind | null => {
    const free = MOST - out();
    let total = 0;
    // The camp has its own fox, asleep by the fire: the live one stays out.
    const fits = (k: Kind) => k !== last && !(k === 'fox' && viewName.startsWith('camp:')) && members(k).every((a) => !a.active) && (k === 'rabbits' ? 3 : 1) <= free
      // One deer at a time is plenty.
      && !((k === 'doe' || k === 'buck') && actors.some((a) => a.active && (a.animal.species === 'doe' || a.animal.species === 'buck')));
    for (const k in WEIGHTS) if (fits(k as Kind)) total += WEIGHTS[k as Kind];
    let r = Math.random() * total;
    for (const k in WEIGHTS) {
      if (!fits(k as Kind)) continue;
      r -= WEIGHTS[k as Kind];
      if (r <= 0) return k as Kind;
    }
    return null;
  };

  const copy = (from: Route, to: Route) => {
    to.points.set(from.points);
    to.count = from.count;
    to.anchor = from.anchor;
  };

  const retire = (a: Actor) => {
    a.active = false;
    a.animal.mesh.visible = false;
  };

  /** Sets a kind off along the route just found. */
  const launch = (kind: Kind) => {
    const gliding = moving > 0.5;
    const pace: Pace = Math.random() < (gliding ? 0.85 : 0.5) ? 'run' : 'walk';
    const stops = !gliding && Math.random() < 0.7;
    const halt = found.anchor * STEP;
    members(kind).forEach((a, i) => {
      copy(found, a.route);
      a.active = true;
      a.pace = kind === 'raccoon' && Math.random() < 0.7 ? 'walk' : pace;
      a.then = Math.random() < 0.6 ? 'run' : a.pace;
      // The family files past one after another and stops in a short line.
      a.at = -i * 1.2;
      a.halt = stops ? halt - i * 1.15 : -1;
      a.pause = rand(1.8, 4);
      a.unseen = 0;
      const p = a.route.points;
      a.animal.reset(p[0], p[1], Math.atan2(p[2] - p[0], p[3] - p[1]), a.pace, i === 0);
      a.animal.mesh.visible = i === 0;
    });
    last = kind;
  };

  /** Stands a few animals in good spots, for reduced motion. */
  const stand = () => {
    for (const a of actors) retire(a);
    let placed = 0;
    const kinds: Kind[] = viewName.startsWith('camp:') ? ['doe', 'raccoon', 'rabbits', 'buck'] : ['fox', 'doe', 'raccoon', 'rabbits', 'buck'];
    for (let tried = 0; tried < 700 && placed < 3; tried++) {
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const a = members(kind).find((x) => !x.active);
      if (!a || !finder.find(view, a.body, found, false)) continue;
      const x = found.points[0], z = found.points[1];
      if (actors.some((o) => o.active && Math.hypot(o.animal.x - x, o.animal.z - z) < 4)) continue;
      const e = view.camera.matrixWorld.elements;
      a.active = true;
      a.animal.reset(x, z, Math.atan2(e[0], e[2]) + rand(-0.5, 0.5) + (Math.random() < 0.5 ? Math.PI : 0), 'walk', false);
      a.animal.mesh.visible = true;
      a.animal.pose(land!, 0, 0);
      placed++;
    }
  };

  const step = (a: Actor, dt: number) => {
    const animal = a.animal;
    const r = a.route;
    const length = (r.count - 1) * STEP;
    let want: Pace | null = a.pace;
    if (a.halt >= 0 && a.at >= a.halt - animal.speed * 0.12) {
      want = null;
      if (animal.speed < 0.05) {
        a.pause -= dt;
        if (a.pause <= 0) {
          a.halt = -1;
          a.pace = a.then;
        }
      }
    }
    if (a.at < 0) {
      // Waiting its turn, still out of sight.
      a.at += dt * 2.4;
      if (a.at < 0) return;
      animal.mesh.visible = true;
      animal.speed = 1;
    }
    a.at += animal.advance(want, dt);
    if (a.at >= length) {
      retire(a);
      return;
    }
    const i = Math.min(r.count - 2, Math.floor(a.at / STEP));
    const f = a.at / STEP - i;
    const p = r.points;
    animal.x = p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f;
    animal.z = p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f;
    // Look a little ahead, so turns are eased into.
    const j = Math.min(r.count - 1, i + 3);
    let turn = Math.atan2(p[j * 2] - animal.x, p[j * 2 + 1] - animal.z) - animal.heading;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    if (animal.speed > 0.05) animal.heading += turn * Math.min(1, dt * 7);
    const towards = Math.atan2(view.camera.position.x - animal.x, view.camera.position.z - animal.z) - animal.heading;
    animal.pose(land!, dt, Math.atan2(Math.sin(towards), Math.cos(towards)));

    // The camera may have moved since the route was chosen.
    const seen = screenBox(view, animal.x, animal.y, animal.z, a.body, box) && box.x + box.width > 0 && box.x < view.width && box.y + box.height > 0 && box.y < view.height;
    const covered = seen && hitsFace(view.faces, box, 0);
    animal.fade = Math.max(0, Math.min(1, animal.fade + (covered ? -dt * 6 : dt * 3)));
    if (covered && a.halt >= 0) {
      a.halt = -1;
      a.pace = 'run';
    }
    a.unseen = seen ? 0 : a.unseen + dt;
    // Long gone from view: free the place for another.
    if (a.unseen > 2.5) retire(a);
  };

  const shade = () => {
    let n = 0;
    for (const a of actors) {
      if (!a.active || !a.animal.mesh.visible || n >= MOST) continue;
      const animal = a.animal;
      const x = animal.x, z = animal.z;
      normal.set(land!.ground(x - 0.4, z) - land!.ground(x + 0.4, z), 0.8, land!.ground(x, z - 0.4) - land!.ground(x, z + 0.4)).normalize();
      q.setFromUnitVectors(up, normal);
      q.multiply(rotation.setFromAxisAngle(up, animal.heading));
      m.compose(spot.set(x, land!.ground(x, z) + 0.05, z), q, size.set(a.body.radius * 1.1, 1, a.body.length * 0.36 * animal.fade));
      blobs.setMatrixAt(n++, m);
    }
    blobs.count = n;
    blobs.visible = n > 0;
    blobs.instanceMatrix.needsUpdate = true;
  };
  const rotation = new Quaternion();

  const update = (frame: LifeFrame): boolean => {
    const { dt, camera, reducedMotion: still } = frame;
    if (!land) {
      if (!object.parent) return false;
      land = new Terrain(object.parent, object);
      finder = new Finder(land);
    }
    if (!land.ready) {
      land.build(6);
      return false;
    }
    view.camera = camera;
    view.faces = frame.faces;
    view.width = document.documentElement.clientWidth;
    view.height = window.innerHeight;
    fit(view.width < view.height);

    moving = lastEye.distanceToSquared(camera.position) > 1e-4 ? Math.min(1, moving + dt * 4) : Math.max(0, moving - dt * 2);
    // With reduced motion the camera follows the scroll exactly: wait until it rests.
    const shifted = lastEye.distanceToSquared(camera.position) > 0.05;
    lastEye.copy(camera.position);
    if (frame.view !== viewName) {
      viewName = frame.view;
      if (viewName.startsWith('camp:')) {
        for (const a of actors) if (a.active && a.animal.species === 'fox') retire(a);
        if (pending === 'fox') pending = null;
      }
      // Something should turn up soon after arriving.
      next = Math.min(next, rand(0.3, 1.2));
      settle = 0.45;
    }
    const lift = 1 - frame.dawn * 0.75;
    for (const a of actors) a.animal.lift.value = lift;

    let changed = flies.update(view, finder, land, dt, frame.dawn, still);

    if (still) {
      if (shifted) settle = 0.45;
      if (settle > 0 || !wasStill) {
        // Wait for the faces of the new view before choosing spots.
        settle -= dt;
        if (settle <= 0) {
          stand();
          shade();
          wasStill = true;
          changed = true;
        }
      }
      return changed;
    }
    if (wasStill) {
      wasStill = false;
      for (const a of actors) retire(a);
    }
    settle = Math.max(0, settle - dt);

    let watched = 0;
    for (const a of actors) {
      if (!a.active) continue;
      step(a, dt);
      changed = true;
      if (a.active && a.unseen === 0 && a.animal.mesh.visible) watched++;
    }
    // An empty hill does not wait out the full gap.
    next -= dt * (watched === 0 && next > 3 ? 1.8 : 1);
    if (next <= 0 && !pending && settle <= 0) {
      pending = pick();
      tries = 0;
      if (!pending) next = 2;
    }
    if (pending) {
      const lead = members(pending)[0];
      const until = performance.now() + 0.7;
      do {
        tries++;
        if (finder.find(view, lead.body, found)) {
          launch(pending);
          pending = null;
          // Long bare stretches between stops get company sooner.
          next = view.faces.length ? rand(5, 12) : rand(3, 7);
          changed = true;
          break;
        }
      } while (performance.now() < until);
      // Too hard for this one here: try another kind.
      if (pending && tries > 90) {
        last = pending;
        pending = pick();
        tries = 0;
        next = 0;
      }
    }
    shade();
    return changed;
  };

  if (import.meta.env.DEV) {
    Object.assign(window, {
      __life: { actors, flies, view, update, finder: () => finder, land: () => land, spawn: (kind: Kind) => { pending = kind; tries = -100000; }, object, screenBox, hitsFace },
    });
  }

  return { object, update };
}
