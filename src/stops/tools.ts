/**
 * Small tools: a freestanding pegboard wall with five oversized tools, each
 * over the tag that says what it stands for.
 */
import { BufferGeometry, Group, Mesh, Object3D } from 'three';
import * as kit from '../kit.ts';
import { terrace } from '../path.ts';
import type { Board, Frame, Hotspot, Stop } from '../types.ts';
import { TAG, TOOLS, tag } from './tools-kit.ts';
import { BAY, BOARD_Z, HOOK_Y, toolsProps } from './tools-wall.ts';

const P = kit.P;
const IDS = ['finsight', 'grader', 'pdf', 'shorts', 'accounting'];
/** These have code to open, so the tool itself can be clicked. */
const LINKED = 3;
const TOOL_Y = 4.62;
const TOOL_Z = BOARD_Z + 0.08;

export function* build(): Generator<void, Stop> {
  const { width, depth } = terrace('tools');
  yield;
  const statics: BufferGeometry[] = yield* toolsProps(width, depth);
  yield;
  const dynamics = new Group();
  yield;
  const boards: Board[] = [];
  yield;
  const hotspots: Hotspot[] = [];

  yield;
  const bays = IDS.map((id, i) => {
    const x = BAY[i];
    const tool = TOOLS[i](kit.seeded(310 + i));
    statics.push(...kit.placeAll(tool.backing, { x, y: TOOL_Y, z: TOOL_Z }));
    tool.group.position.set(x, TOOL_Y, TOOL_Z + 0.1);
    const card = tag(kit.seeded(320 + i));
    card.group.position.set(x, HOOK_Y, BOARD_Z + 0.36);
    dynamics.add(tool.group, card.group);
    boards.push({ element: `#tool-${id}`, anchor: card.anchor, width: TAG.w - 0.06, height: TAG.h - 0.16, cssWidth: 303, portrait: { cssWidth: 330 } });

    const bay = { x, id, tool, card: card.group, face: 0, object: 0, drawn: 0, since: 10 };
    // Hovering or focusing the words; nothing in the scene to pick.
    hotspots.push({ object: new Object3D(), control: `#tool-${id}`, onHover: (a) => { bay.face = a; } });
    if (i < LINKED) {
      hotspots.push({ object: tool.group, control: `#tool-${id} a`, onHover: (a) => { bay.object = a; }, onActivate: () => { bay.since = 0; } });
    }
    return bay;
  });

  // Lamp yellow pins mark the three tools that open something.
  yield;
  const pins: BufferGeometry[] = BAY.slice(0, LINKED).map((x) => kit.ball(0.11, P.white, undefined, 2).translate(x, 5.55, BOARD_Z + 0.36));
  yield;
  dynamics.add(new Mesh(kit.merge(pins), kit.lit(P.lamp)));
  yield;
  for (const x of BAY.slice(0, LINKED)) {
    const halo = kit.glow(P.lamp, 0.75, 0.3);
    halo.position.set(x, 5.55, BOARD_Z + 0.42);
    dynamics.add(halo);
  }

  // The title hangs on the header, over the first bay.
  yield;
  const title = kit.signBoard(2.55, 0.74, 0, kit.seeded(330));
  yield;
  title.object.position.set(BAY[0], 6.4, BOARD_Z + 0.3);
  yield;
  dynamics.add(title.object);
  yield;
  boards.push({ element: '#tools-title', anchor: title.anchor, width: 2.55, height: 0.74, cssWidth: 250, portrait: { cssWidth: 210 } });

  yield;
  const lamp = kit.lantern(P.amber, 1.1, { intensity: 9, distance: 10 });
  yield;
  lamp.position.set(-1.45, 6.3, 0.25);
  yield;
  const other = kit.lantern(P.amber, 1.1, { intensity: 9, distance: 10 });
  yield;
  other.position.set(4.35, 6.3, 0.25);
  yield;
  dynamics.add(lamp, other);

  return {
    id: 'tools',
    statics,
    dynamics,
    boards,
    hotspots,
    update(f: Frame) {
      let moving = false;
      for (const bay of bays) {
        bay.since += f.dt;
        const a = Math.max(bay.face, bay.object, !f.reducedMotion && bay.since < 0.65 ? 1 : 0);
        // A small swing that settles while the tool is held off its hook.
        const swinging = !f.reducedMotion && a > 0;
        if (a === bay.drawn && !swinging) continue;
        const sway = f.reducedMotion ? 0 : Math.sin(f.time * 4.2) * a;
        bay.tool.group.position.y = TOOL_Y + a * 0.16;
        bay.tool.group.position.z = TOOL_Z + 0.1 + a * 0.3;
        bay.tool.group.rotation.z = a * 0.07 + sway * 0.05;
        bay.tool.play(a);
        bay.card.rotation.z = sway * 0.022;
        bay.drawn = a;
        moving = true;
      }
      return moving;
    },
  };
}
