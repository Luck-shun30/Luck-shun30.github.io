/** Simple painted marks, no wording, that fill a face while its text is not showing. */
import { BufferGeometry, Group, Vector3 } from 'three';
import * as kit from '../kit.ts';
import { triangle } from './camp-tent.ts';

const P = kit.P;
const V = (x: number, y: number) => new Vector3(x, y, 0);

const disc = (r: number, x: number, y: number, hex: string) => kit.place(kit.cylinder(r, 0.012, hex, undefined, 20, 0.004), { rx: Math.PI / 2, x, y });
const bar = (w: number, h: number, x: number, y: number, hex: string, rz = 0) => kit.place(kit.box(w, h, 0.014, hex, undefined, 0.005), { x, y, rz });

/** 0 house (web design), 1 flask (chemicals), 2 drop (surfactants), 3 tent and pine. */
export function emblem(kind: number): Group {
  const list: BufferGeometry[] = [];
  if (kind === 0) {
    // A browser window with a little house in it.
    list.push(bar(1.5, 1.1, 0, 0, P.barn), bar(1.36, 0.8, 0, -0.1, '#F1E4C4'));
    for (let i = 0; i < 3; i++) list.push(disc(0.045, -0.58 + i * 0.14, 0.42, '#F1E4C4'));
    list.push(bar(0.56, 0.36, 0, -0.26, P.pineLight), triangle(V(-0.4, -0.09), V(0.4, -0.09), V(0, 0.24), P.barn), bar(0.14, 0.22, 0, -0.33, '#F1E4C4'));
  } else if (kind === 1) {
    list.push(triangle(V(-0.55, -0.55), V(0.55, -0.55), V(0, 0.4), '#A57A24'), bar(0.26, 0.45, 0, 0.3, '#A57A24'), bar(0.42, 0.08, 0, 0.56, '#A57A24'));
    list.push(disc(0.09, -0.12, -0.34, '#F1E4C4'), disc(0.06, 0.16, -0.2, '#F1E4C4'), disc(0.04, 0, -0.04, '#F1E4C4'));
  } else if (kind === 2) {
    list.push(disc(0.42, -0.12, -0.18, P.sky), triangle(V(-0.5, 0), V(0.26, 0), V(-0.12, 0.62), P.sky), disc(0.19, 0.55, 0.18, P.sky), disc(0.1, 0.4, -0.4, P.sky), disc(0.11, -0.26, -0.1, '#F1E4C4'));
  } else {
    list.push(triangle(V(-0.95, -0.55), V(0.25, -0.55), V(-0.35, 0.45), P.barn), triangle(V(-0.55, -0.55), V(-0.15, -0.55), V(-0.35, 0.05), P.ink));
    for (const y of [-0.45, -0.1, 0.25]) list.push(triangle(V(0.32 + y * 0.1, y), V(1.0 - y * 0.1, y), V(0.66, y + 0.55), P.pine));
    list.push(bar(0.1, 0.16, 0.66, -0.52, P.timberDark), bar(2.3, 0.06, 0, -0.62, P.timber), disc(0.14, 0.2, 0.55, '#C9803A'));
  }
  // Later shapes sit in front of earlier ones, so none fight for depth.
  list.forEach((g, i) => g.translate(0, 0, i * 0.0022));
  const group = new Group();
  group.add(kit.mesh(list, false));
  return group;
}
