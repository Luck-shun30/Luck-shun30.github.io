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
import { bodyAt, Finder, hitsFace, newRoute, portrait, screenBox, STEP, type Body, type Route, type View, type Want } from './life/routes.ts';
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
/** Ways across a view that are kept, so that the next animal need not be searched for. */
const KEPT = 6;

interface Actor {
  animal: Animal;
  want: Want;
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
  /** After stopping, goes back the way it came. */
  duck: boolean;
  seen: boolean;
  unseen: number;
}

/** Species and the scale each is drawn at when there is room. */
const CAST: [Species, number][] = [['fox', 1.15], ['doe', 1.1], ['doe', 0.85], ['buck', 1.12], ['rabbit', 1.25], ['rabbit', 0.98], ['rabbit', 0.9], ['raccoon', 1.45]];
type Kind = 'fox' | 'doe' | 'buck' | 'rabbit' | 'rabbits' | 'raccoon' | 'herd';
const WEIGHTS: Record<Kind, number> = { fox: 3, doe: 2, buck: 2, rabbit: 2.5, rabbits: 1.5, raccoon: 2.5, herd: 0 };
/** Deer bounding over the meadow in the sunrise. */
const MEADOW: Record<Kind, number> = { fox: 0, doe: 1, buck: 1, rabbit: 0, rabbits: 0, raccoon: 0, herd: 8 };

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
    const s = animal.shape.size;
    const want = { height: s.height, length: s.length, width: s.width, natural: scale };
    actors.push({
      animal,
      want,
      body: bodyAt(want, scale, { height: 0, length: 0, radius: 0 }),
      route: newRoute(), active: false, at: 0, halt: -1, pause: 0, pace: 'walk' as Pace, then: 'walk' as Pace, duck: false, seen: false, unseen: 0,
    });
    yield;
  }
  const blobs = shadows(MOST);
  object.add(blobs);
  const flies = new Fireflies();
  object.add(flies.points);

  let land: Terrain | null = null;
  let finder: Finder;
  const view: View = { camera: null as unknown as PerspectiveCamera, faces: [], width: 0, height: 0 };
  let viewName = '';
  let next = 0.5;
  let settle = 0;
  /** Seconds with no animal in the picture. */
  let bare = 0;
  let last: Kind | null = null;
  let wasStill = false;
  const found = newRoute();
  const kept = new Map<string, { kind: Kind; route: Route }[]>();
  /** Searches for this view since the last one that worked. */
  let tries = 0;
  let seeking: Kind | null = null;
  const lastEye = new Vector3(1e9, 0, 0);
  let moving = 0;

  const box = { x: 0, y: 0, width: 0, height: 0 };
  const m = new Matrix4();
  const q = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const normal = new Vector3();
  const size = new Vector3();
  const spot = new Vector3();

  const free = (species: Species) => actors.filter((a) => !a.active && a.animal.species === species);

  /** Who would come, or an empty list if they are not all to be had. */
  const members = (kind: Kind): Actor[] => {
    if (kind === 'rabbits') return free('rabbit').length === 3 ? free('rabbit') : [];
    if (kind === 'herd') {
      const herd = [...free('buck'), ...free('doe')];
      return herd.length === 3 ? herd : [];
    }
    return free(kind).slice(0, 1);
  };

  const room = () => MOST - actors.reduce((n, a) => n + (a.active ? 1 : 0), 0);

  const weight = (kind: Kind): number => {
    const camp = viewName.startsWith('camp:');
    // The camp has its own fox, asleep by the fire: the live one stays out.
    if (camp && kind === 'fox') return 0;
    // A phone has no room for a family filing past.
    if (kind === 'rabbits' && portrait(view)) return 0;
    return (viewName === 'lookout:valley' ? MEADOW : WEIGHTS)[kind];
  };

  const pick = (): Kind | null => {
    let total = 0;
    const share = (k: Kind) => weight(k) * (k === last ? 0.2 : 1);
    for (const k in WEIGHTS) total += share(k as Kind);
    let r = Math.random() * total;
    for (const k in WEIGHTS) {
      r -= share(k as Kind);
      if (r <= 0 && share(k as Kind) > 0) return k as Kind;
    }
    return null;
  };

  /** Whose size a route for this kind is searched with. */
  const leader = (kind: Kind): Actor => actors.find((a) => a.animal.species === (kind === 'rabbits' ? 'rabbit' : kind === 'herd' ? 'buck' : kind))!;

  const copy = (from: Route, to: Route) => {
    to.points.set(from.points);
    to.count = from.count;
    to.anchor = from.anchor;
    to.scale = from.scale;
    to.soft = from.soft;
    to.first = from.first;
    to.last = from.last;
  };

  /** Turns a route round, from point `end` back to its start. */
  const reverse = (r: Route, end = r.count - 1) => {
    const p = r.points;
    for (let i = 0, j = end; i < j; i++, j--) {
      const x = p[i * 2], z = p[i * 2 + 1];
      p[i * 2] = p[j * 2];
      p[i * 2 + 1] = p[j * 2 + 1];
      p[j * 2] = x;
      p[j * 2 + 1] = z;
    }
    r.count = end + 1;
    r.anchor = Math.max(0, end - r.anchor);
    const first = Math.max(0, end - r.last);
    r.last = Math.max(0, end - r.first);
    r.first = first;
  };

  const retire = (a: Actor) => {
    a.active = false;
    a.animal.mesh.visible = false;
  };

  /** Sets a kind off along a route. */
  const launch = (kind: Kind, way: Route): boolean => {
    const who = members(kind);
    if (!who.length || who.length > room()) return false;
    const gliding = moving > 0.5;
    const flip = Math.random() < 0.5;
    const meadow = kind === 'herd';
    const pace: Pace = meadow || Math.random() < (gliding ? 0.9 : 0.55) ? 'run' : 'walk';
    const stops = !gliding && !meadow && Math.random() < 0.6;
    who.forEach((a, i) => {
      const r = a.route;
      copy(way, r);
      if (flip) reverse(r);
      // A herd is of mixed sizes.
      const scale = meadow ? way.scale * (a.want.natural / who[0].want.natural) : way.scale;
      a.animal.resize(scale);
      bodyAt(a.want, scale, a.body);
      a.active = true;
      a.seen = false;
      a.pace = kind === 'raccoon' && Math.random() < 0.6 ? 'walk' : pace;
      a.then = Math.random() < 0.6 ? 'run' : a.pace;
      // Set off just short of the picture, so nobody waits for it to arrive.
      const start = Math.max(0, r.first * STEP - (r.soft ? 0 : 1));
      // A family or a herd files past one after another.
      const gap = meadow ? 2.6 * scale : 1.2;
      a.at = start - i * gap;
      a.halt = stops && r.anchor * STEP > start + 0.5 ? r.anchor * STEP - i * 1.15 : -1;
      a.pause = rand(1.2, 3);
      // A raccoon peeks out and ducks back.
      a.duck = kind === 'raccoon' && a.halt >= 0 && Math.random() < 0.5;
      a.unseen = 0;
      const p = r.points;
      const j = Math.max(0, Math.min(r.count - 2, Math.floor(a.at / STEP)));
      a.animal.reset(p[j * 2], p[j * 2 + 1], Math.atan2(p[j * 2 + 2] - p[j * 2], p[j * 2 + 3] - p[j * 2 + 1]), a.pace, a.at >= 0);
      if (r.soft) a.animal.fade = 0;
      a.animal.mesh.visible = false;
    });
    last = kind;
    return true;
  };

  /** Stands a few animals in good spots, for reduced motion. */
  const stand = () => {
    for (const a of actors) retire(a);
    let placed = 0;
    for (let tried = 0; tried < 900 && placed < 3; tried++) {
      const kind = pick();
      if (!kind || kind === 'rabbits' || kind === 'herd') continue;
      const a = members(kind)[0];
      if (!a || !finder.find(view, a.want, found, tried > 450, false)) continue;
      const x = found.points[0], z = found.points[1];
      if (actors.some((o) => o.active && Math.hypot(o.animal.x - x, o.animal.z - z) < 3)) continue;
      const e = view.camera.matrixWorld.elements;
      a.active = true;
      a.animal.resize(found.scale);
      bodyAt(a.want, found.scale, a.body);
      a.animal.reset(x, z, Math.atan2(e[0], e[2]) + rand(-0.5, 0.5) + (Math.random() < 0.5 ? Math.PI : 0), 'walk', false);
      a.animal.mesh.visible = true;
      a.animal.pose(land!, 0, 0);
      placed++;
    }
  };

  const step = (a: Actor, dt: number) => {
    const animal = a.animal;
    const r = a.route;
    let want: Pace | null = a.pace;
    if (a.halt >= 0 && a.at >= a.halt - animal.speed * 0.12) {
      want = null;
      if (animal.speed < 0.05) {
        a.pause -= dt;
        if (a.pause <= 0) {
          a.halt = -1;
          a.pace = a.then;
          if (a.duck) {
            const i = Math.max(1, Math.min(r.count - 1, Math.round(a.at / STEP)));
            reverse(r, i);
            a.at = 0;
            a.pace = 'run';
          }
        }
      }
    }
    const length = (r.count - 1) * STEP;
    if (a.at < 0) {
      // Waiting its turn, still out of sight.
      a.at += dt * 3;
      if (a.at < 0) return;
      animal.speed = 1;
    }
    animal.mesh.visible = true;
    a.at += animal.advance(want, dt);
    if (a.at >= length) {
      retire(a);
      return;
    }
    const i = Math.max(0, Math.min(r.count - 2, Math.floor(a.at / STEP)));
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
    const leaving = r.soft && length - a.at < 0.9;
    animal.fade = Math.max(0, Math.min(1, animal.fade + (covered || leaving ? -dt * 6 : dt * 3)));
    if (covered && a.halt >= 0) {
      a.halt = -1;
      a.pace = 'run';
    }
    a.seen ||= seen;
    a.unseen = seen ? 0 : a.unseen + dt;
    // Long gone from view: free the place for another.
    if (a.unseen > (a.seen ? 1.5 : 5)) retire(a);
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

  /** Looks for ways across this view for a few milliseconds. */
  const search = (ways: { kind: Kind; route: Route }[], ms: number) => {
    const until = performance.now() + ms;
    do {
      seeking ??= pick();
      if (!seeking) return;
      // After a long hunt, take a way that ends in the open.
      if (finder.find(view, leader(seeking).want, found, tries > (moving > 0.5 ? 25 : 70))) {
        const route = newRoute();
        copy(found, route);
        ways.push({ kind: seeking, route });
        seeking = null;
        tries = 0;
        return;
      }
      // Too hard for this one here: try another kind.
      if (++tries % 40 === 0) seeking = null;
    } while (performance.now() < until);
  };

  /** Sends out one of the ways kept for this view. */
  const send = (ways: { kind: Kind; route: Route }[]): boolean => {
    let start = Math.floor(Math.random() * ways.length);
    // Somebody different from last time, if there is a choice.
    const other = ways.findIndex((_, i) => ways[(start + i) % ways.length].kind !== last && members(ways[(start + i) % ways.length].kind).length > 0);
    if (other >= 0) start = (start + other) % ways.length;
    for (let i = 0; i < ways.length; i++) {
      const k = (start + i) % ways.length;
      const way = ways[k];
      // The faces may have changed since it was found.
      if (!finder.still(view, leader(way.kind).want, way.route)) {
        ways.splice(k, 1);
        return false;
      }
      if (launch(way.kind, way.route)) return true;
    }
    return false;
  };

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
    view.far = frame.view === 'lookout:valley';
    view.width = document.documentElement.clientWidth;
    view.height = document.getElementById('scene')!.clientHeight || window.innerHeight;

    moving = lastEye.distanceToSquared(camera.position) > 1e-4 ? Math.min(1, moving + dt * 4) : Math.max(0, moving - dt * 3);
    // With reduced motion the camera follows the scroll exactly: wait until it rests.
    const shifted = lastEye.distanceToSquared(camera.position) > 0.05;
    lastEye.copy(camera.position);
    if (frame.view !== viewName) {
      viewName = frame.view;
      if (viewName.startsWith('camp:')) {
        for (const a of actors) if (a.active && a.animal.species === 'fox') retire(a);
      }
      // Whoever was left behind makes room, and someone turns up soon.
      for (const a of actors) if (a.active && a.unseen > 0.2) retire(a);
      next = Math.min(next, 0.4);
      seeking = null;
      tries = 0;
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
    bare = watched ? 0 : bare + dt;
    next -= dt;

    const key = `${viewName}|${view.width}x${view.height}`;
    let ways = kept.get(key);
    if (!ways) kept.set(key, (ways = []));
    const gliding = moving > 0.5;
    if (!gliding) {
      // Ways are only good from where the camera will rest.
      if (moving === 0 && settle <= 0 && ways.length < KEPT) search(ways, ways.length ? 0.6 : tries > 900 ? 0.3 : 4);
    } else if (!ways.length && !watched && room() > 0) {
      // Nothing known here yet: find something for the camera as it flies.
      const fresh: { kind: Kind; route: Route }[] = [];
      search(fresh, 2);
      if (fresh.length && launch(fresh[0].kind, fresh[0].route)) changed = true;
    }
    // A bare view does not wait out the full gap, nor does a glide.
    const due = next <= 0 || (bare > (gliding ? 0.2 : 3.5) && !actors.some((a) => a.active && !a.seen));
    if (due && ways.length && (gliding || moving === 0) && send(ways)) {
      next = view.faces.length ? rand(5, 9) : rand(3, 6);
      bare = 0;
      changed = true;
    }
    shade();
    return changed;
  };

  if (import.meta.env.DEV) {
    Object.assign(window, {
      __life: {
        actors, flies, view, update, kept, finder: () => finder, land: () => land, object, screenBox, hitsFace,
        spawn: (kind: Kind) => {
          for (const a of actors) retire(a);
          for (let i = 0; i < 4000; i++) if (finder.find(view, leader(kind).want, found, i > 2000) && launch(kind, found)) return true;
          return false;
        },
      },
    });
  }

  return { object, update };
}
