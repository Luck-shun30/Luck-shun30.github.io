import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.3);

/** Bay centres along the workshop's local X. */
export const BAY_X = [-7.6, 0, 7.6];
const [a, b, c] = BAY_X;

const bay = (name: string, face: string, x: number) => v(name, [face], [x + 0.3, 3.7, 11.6], [x + 0.15, 1.72, 0]);

export const views: StopViews = {
  land: [
    v('overview', ['workshop-title'], [0, 8.4, 29], [0, 3, 0]),
    bay('lost', 'bay-lost', a),
    v('moiety', ['bay-moiety'], [b + 0.15, 3.3, 9.4], [b + 0.15, 1.9, -1.5]),
    v('give', ['bay-give'], [c - 0.2, 3.5, 10.4], [c - 0.2, 1.85, -1.5]),
  ],
  port: [
    // The title over the first bay, the others running off beside it.
    v('overview', ['workshop-title'], [a - 3.5, 6.6, 17.5], [a + 0.4, 3.0, 0], 46),
    // Framed on the shelves, with the counter sign on the grass below them.
    v('lost', ['bay-lost'], [a - 1.1, 4.2, 9.5], [a - 1.1, 0.5, -1], 46),
    v('moiety', ['bay-moiety'], [b + 0.15, 3.1, 4.6], [b + 0.15, 1.75, -2.8], 46),
    // The jar above, its tag on the grass below.
    v('give', ['bay-give'], [c - 1.75, 5.6, 11], [c - 1.75, 1.3, 0], 46),
  ],
};
