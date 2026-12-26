/**
 * Log cabin, open to the front. The research text is chalked on a slate on the
 * back wall; the two results are paper posters pinned to the logs beside it.
 */
import {
  Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, Sprite, Vector3,
} from 'three';
import * as kit from '../kit.ts';
import { flat, mark, slab, stroke } from './cabin-shapes.ts';
import { CHIMNEY, FLOOR, shell, WALL_Z } from './cabin-shell.ts';
import { cat, DESK, props } from './cabin-props.ts';
import type { Board, Frame, Hotspot, Stop } from '../types.ts';

const P = kit.P;
const BOARD = { x: -3.4, y: 2.95, z: WALL_Z + 0.1, w: 4.5, h: 4.45 };
const POSTER = { w: 3.1, h: 2.8, y: 3.22 };
const STEP = 0.25;

interface Poster { pivot: Group; board: Board; lift: number; tilt: number; doodle: Mesh }

/** A paper poster hanging from one red pin. */
function poster(id: string, view: string, x: number, tilt: number, doodle: Mesh, rng: kit.Rng): Poster {
  const { w, h } = POSTER;
  const pivot = new Group();
  const pin = h / 2 - 0.14;
  pivot.position.set(x, POSTER.y + pin, WALL_Z + 0.12);
  pivot.rotation.z = tilt;
  const sheet = new Group();
  sheet.position.y = -pin;
  const surface = flat(w, h, 0.05, '#EADFC0');
  surface.position.z = 0.025;
  sheet.add(kit.mesh([
    kit.place(slab(w + 0.05, h + 0.05, 0.05, 0.06, '#C9B891', rng), { z: -0.012 }),
    // Red pin.
    kit.place(kit.ball(0.12, P.barn, rng, 2, 1), { y: pin, z: 0.11 }),
    kit.place(kit.cylinder(0.075, 0.09, '#8F2F21', rng, 10, 0.02), { rx: Math.PI / 2, y: pin, z: 0.05 }),
  ], false));
  const anchor = new Object3D();
  anchor.position.z = 0.04;
  doodle.position.set(0, -0.15, 0.045);
  sheet.add(surface, anchor, doodle);
  pivot.add(sheet);
  doodle.userData.view = view;
  return { pivot, lift: 0, tilt, doodle, board: { element: id, anchor, width: w, height: h - 0.3, cssWidth: 300, portrait: { cssWidth: 343 } } };
}

/** A rosette, for the trading result. No words. */
function rosette(): Mesh {
  const parts = [
    ...stroke([[-0.22, -0.1], [-0.42, -0.85], [-0.2, -0.68], [-0.02, -0.82], [0, -0.3]], 0.05, P.navy),
    ...stroke([[0.22, -0.1], [0.42, -0.85], [0.2, -0.68], [0.02, -0.82], [0, -0.3]], 0.05, P.navy),
  ];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    parts.push(kit.place(kit.ball(0.11, P.barn, undefined, 1), { x: Math.cos(a) * 0.4, y: 0.22 + Math.sin(a) * 0.4 }));
  }
  parts.push(kit.place(kit.cylinder(0.38, 0.05, P.barn, undefined, 24, 0.015), { rx: Math.PI / 2, y: 0.22 }));
  parts.push(kit.place(kit.cylinder(0.25, 0.05, P.brass, undefined, 24, 0.015), { rx: Math.PI / 2, y: 0.22, z: 0.04 }));
  return mark(parts);
}

/** Two crossed hockey sticks and a puck. */
function sticks(): Mesh {
  return mark([
    ...stroke([[-0.75, 0.6], [0.35, -0.5], [0.75, -0.45]], 0.065, P.timber),
    ...stroke([[0.75, 0.6], [-0.35, -0.5], [-0.75, -0.45]], 0.065, P.timberDark, 0.05),
    kit.place(kit.cylinder(0.19, 0.08, P.ink, undefined, 20, 0.03), { rx: Math.PI / 2, y: -0.72 }),
  ]);
}

export function build(): Stop {
  const rng = kit.seeded(51);
  const marks = [0, 1, 2, 3, 4].map((i) => BOARD.x + (i - 2) * 0.62);
  const statics = [...shell(rng), ...props(rng, BOARD, marks)];
  statics.push(...kit.scatter(rng, 14, 2.6, 70, [[6.0, -1.2, 1.1], [-5.6, -1.2, 1.0], [-4.3, -1.2, 0.8]]).map((g) => g.translate(0, 0, 2.9)));
  for (const [x, z, h, v] of [[-7.35, -3.2, 3.6, 0], [7.4, -3.4, 4.2, 3]]) statics.push(...kit.placeAll(kit.pine(h, v, rng), { x, z }));

  const dynamics = new Group();

  // The slate. Its frame is static; the slate and the step marks are the hotspot.
  const chalk = new Group();
  const slate = flat(BOARD.w, BOARD.h, 0.04, '#243B34');
  slate.position.set(BOARD.x, BOARD.y, BOARD.z);
  const boardAnchor = new Object3D();
  // The text stops short of the foot of the slate, clear of the step marks.
  boardAnchor.position.set(BOARD.x, BOARD.y + 0.12, BOARD.z + 0.03);
  const trayY = BOARD.y - BOARD.h / 2 - 0.18 + 0.19;
  const bulbs = new InstancedMesh(kit.ball(0.115, P.white, undefined, 2), new MeshBasicMaterial({ toneMapped: false }), 5);
  bulbs.instanceMatrix.setUsage(DynamicDrawUsage);
  const off = new Color('#5F7A6C');
  const on = new Color(P.lamp);
  const halos: Sprite[] = marks.map((x, i) => {
    bulbs.setMatrixAt(i, new Matrix4().makeTranslation(x, trayY, BOARD.z + 0.3));
    bulbs.setColorAt(i, off);
    const halo = kit.glow(P.lamp, 0.85, 0.55);
    halo.position.set(x, trayY, BOARD.z + 0.42);
    halo.visible = false;
    chalk.add(halo);
    return halo;
  });
  // From the posters' side the slate carries a chalk doodle instead of text.
  const doodle = mark([
    ...stroke([[-1.6, 0.5], [-0.8, 1.1], [0.1, 0.4], [0.9, 0.9], [1.6, 0.2]], 0.03, '#C9D6CD'),
    ...[[-1.6, 0.5], [-0.8, 1.1], [0.1, 0.4], [0.9, 0.9], [1.6, 0.2]].map(([x, y]) => kit.place(kit.ball(0.09, P.white, undefined, 1), { x, y })),
    ...stroke([[-1.5, -0.9], [-0.3, -0.9]], 0.03, '#C9D6CD'),
    ...stroke([[-1.5, -1.25], [0.5, -1.25]], 0.03, '#C9D6CD'),
  ]);
  doodle.position.set(BOARD.x, BOARD.y, BOARD.z + 0.02);
  chalk.add(slate, bulbs);
  dynamics.add(chalk, boardAnchor, doodle);

  // Lamp yellow lantern on the porch beam: this stop has something to open.
  const lantern = kit.lantern(P.lamp, 1.05, { intensity: 6, distance: 9, view: 'cabin:chalkboard' });
  lantern.position.set(-5.75, 4.75, -0.6);
  dynamics.add(lantern);
  for (const [x, y, z, intensity] of [[6.3, 2.3, -2.2, 5], [1.8, 4.4, -0.8, 5]]) {
    const l = kit.lightSource({ color: P.amber, intensity, distance: 9 });
    l.position.set(x, y, z);
    dynamics.add(l);
  }

  // The plain blue screen.
  const screen = flat(0.78, 0.52, 0.05, '#4F8FB5');
  screen.position.set(DESK.x - 0.2, DESK.y + 0.56, DESK.z - 0.1 + 0.215);
  dynamics.add(screen);

  const posters = [
    poster('#poster-kansas', 'cabin:kansas', 1.1, 0.022, rosette(), kit.seeded(61)),
    poster('#poster-wharton', 'cabin:wharton', 4.56, -0.028, sticks(), kit.seeded(62)),
  ];
  dynamics.add(...posters.map((p) => p.pivot));

  const sleeper = kit.mesh(cat(kit.seeded(63)), false);
  sleeper.position.set(-0.55, FLOOR + 0.3, -1.55);
  dynamics.add(sleeper);

  // Chimney smoke: soft puffs that rise, swell and thin out.
  const PUFFS = 7;
  const smoke = new InstancedMesh(
    kit.ball(0.3, P.white, undefined, 1),
    new MeshStandardMaterial({ color: '#9FB6C2', transparent: true, opacity: 0.32, depthWrite: false, roughness: 1 }),
    PUFFS,
  );
  smoke.instanceMatrix.setUsage(DynamicDrawUsage);
  smoke.frustumCulled = false;
  const puff = new Matrix4();
  const at = new Vector3();
  const drift = (time: number) => {
    for (let i = 0; i < PUFFS; i++) {
      const k = (time * 0.09 + i / PUFFS) % 1;
      at.set(CHIMNEY.x + k * k * 1.3 + Math.sin(k * 7 + i) * 0.14, CHIMNEY.y + 0.15 + k * 2.6, CHIMNEY.z);
      puff.makeScale(1, 1, 1).multiplyScalar(0.45 + Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.75).setPosition(at);
      smoke.setMatrixAt(i, puff);
    }
    smoke.instanceMatrix.needsUpdate = true;
  };
  drift(0);
  dynamics.add(smoke);

  const boards: Stop['boards'] = [
    { element: '#cabin-board', anchor: boardAnchor, width: BOARD.w, height: BOARD.h - 0.25, cssWidth: 440, portrait: { cssWidth: 356 } },
    ...posters.map((p) => p.board),
  ];

  let hover = 0;
  let pressed = false;
  let activated = -100;
  let lighting = -1;
  let shown = -1;
  let view = '';

  const hotspots: Hotspot[] = [
    { object: chalk, control: '#apex-button', onHover: (a) => { hover = a; }, onActivate: () => { pressed = true; } },
    // Posters are not buttons: hovering the paper only lifts it off its pin.
    ...posters.map((p): Hotspot => ({ object: p.pivot, control: p.board.element, onHover: (a) => { p.lift = a; } })),
  ];

  return {
    id: 'cabin',
    statics,
    dynamics,
    boards,
    hotspots,
    update(frame: Frame) {
      let moved = false;
      if (pressed) { activated = frame.time; pressed = false; }
      // Marks light one after another while the button is hot, and a while after use.
      const wanted = hover > 0.02 || (frame.time - activated >= 0 && frame.time - activated < 3);
      if (!wanted) lighting = -1;
      else if (lighting < 0) lighting = frame.time;
      let lit = 0;
      if (wanted) lit = frame.reducedMotion ? 5 : Math.min(5, 1 + Math.floor((frame.time - lighting) / STEP));
      if (lit !== shown) {
        shown = lit;
        halos.forEach((h, i) => {
          h.visible = i < lit;
          bulbs.setColorAt(i, i < lit ? on : off);
        });
        bulbs.instanceColor!.needsUpdate = true;
        moved = true;
      }
      moved ||= wanted && lit < 5;

      for (const p of posters) {
        const x = -0.19 * p.lift;
        if (p.pivot.rotation.x !== x) {
          p.pivot.rotation.x = x;
          p.pivot.rotation.z = p.tilt * (1 - p.lift);
          moved = true;
        }
      }
      // From the next stop down these are too small to see: save the draw calls.
      const close = frame.near > 0.2;
      if (sleeper.visible !== close) {
        for (const o of [sleeper, screen, chalk, ...posters.map((p) => p.pivot)]) o.visible = close;
        moved = true;
      }
      if (view !== frame.view) {
        view = frame.view;
        const here = view.startsWith('cabin:');
        doodle.visible = here && view !== 'cabin:chalkboard';
        for (const p of posters) p.doodle.visible = here && view !== 'cabin:posters' && view !== p.doodle.userData.view;
        moved = true;
      }
      if (!frame.reducedMotion && frame.near > 0.4) {
        sleeper.scale.set(1, 1 + Math.sin(frame.time * 1.6) * 0.035, 1);
        drift(frame.time);
        moved = true;
      }
      return moved;
    },
  };
}
