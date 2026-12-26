import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.6);
const close = (name: string, face: string, x: number, y: number, z: number) =>
  v(name, [face], [x * 0.7, y + 6.8, z + 9.5], [x, y, z], 46);

export const views: StopViews = {
  land: [
    v('fire', ['camp-sign'], [0, 9.5, 16.5], [0, 2.1, 0]),
    v('tents', ['tent-agency', 'tent-thirumalai', 'tent-supreme'], [0, 13.2, 16], [0, 1.9, -0.2]),
  ],
  port: [
    // All six tents before any words.
    v('overview', [], [0, 23, 25], [0, 1.0, 0.3], 51),
    close('fire', 'camp-sign', 3.7, 1.55, 4.5),
    close('agency', 'tent-agency', -4.55, 2.7, 0.55),
    close('thirumalai', 'tent-thirumalai', 0, 1.65, -0.75),
    close('supreme', 'tent-supreme', 4.55, 4.1, 0.55),
  ],
};
