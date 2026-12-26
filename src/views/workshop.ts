import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.3);

/** Bay centres along the workshop's local X. */
export const BAY_X = [-7.6, 0, 7.6];
const [a, b, c] = BAY_X;

const bay = (name: string, face: string, x: number) => v(name, [face], [x + 0.3, 3.7, 11.6], [x + 0.15, 1.72, 0]);
const close = (name: string, face: string, x: number) => v(name, [face], [x, 4.7, 11], [x, 1.3, -1], 46);

export const views: StopViews = {
  land: [
    v('overview', ['workshop-title'], [0, 8.4, 29], [0, 3, 0]),
    bay('lost', 'bay-lost', a),
    bay('moiety', 'bay-moiety', b),
    bay('give', 'bay-give', c),
  ],
  port: [
    v('overview', ['workshop-title'], [0, 12, 50], [0, 1.5, 0], 48),
    // Framed on the shelves, with the counter sign on the grass below them.
    v('lost', ['bay-lost'], [a - 1.1, 4.2, 9.5], [a - 1.1, 0.5, -1], 46),
    close('moiety', 'bay-moiety', b),
    close('give', 'bay-give', c),
  ],
};
