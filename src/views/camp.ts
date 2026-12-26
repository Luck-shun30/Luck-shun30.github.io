import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.6);
const close = (name: string, face: string, x: number) => v(name, [face], [x, 5.5, 15], [x, 1.8, 0], 46);

export const views: StopViews = {
  land: [
    v('fire', ['camp-sign'], [0, 6, 17], [0, 2.2, 0]),
    v('tents', ['tent-agency', 'tent-thirumalai', 'tent-supreme'], [0, 8, 21], [0, 2, -1]),
  ],
  port: [
    close('fire', 'camp-sign', 0),
    close('agency', 'tent-agency', -3.5),
    close('thirumalai', 'tent-thirumalai', 0.5),
    close('supreme', 'tent-supreme', 3.5),
  ],
};
