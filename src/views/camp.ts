import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.6);
const close = (name: string, face: string, x: number, y: number, z: number) =>
  v(name, [face], [x * 0.7, y + 6.8, z + 9.5], [x, y, z], 46);

export const views: StopViews = {
  land: [
    v('fire', ['camp-sign'], [0, 9.5, 16.5], [0, 2.1, 0]),
    // Tipped up, so that the sign by the fire is wholly below the frame.
    v('tents', ['tent-agency', 'tent-thirumalai', 'tent-supreme'], [0, 15.5, 14.8], [0, 3.95, -0.3]),
  ],
  port: [
    // All six tents before any words, from the side so that they stack up the frame.
    v('overview', [], [-16.2, 27, 7.6], [-0.2, 1.4, -0.1], 51),
    // The sign with the fire and the tents behind it.
    v('fire', ['camp-sign'], [1.6, 11, 16.6], [3.0, 2.7, 3.8], 46),
    close('agency', 'tent-agency', -4.55, 2.7, 0.55),
    close('thirumalai', 'tent-thirumalai', 0, 1.65, -0.75),
    close('supreme', 'tent-supreme', 4.55, 4.1, 0.55),
  ],
};
