import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(1);

export const views: StopViews = {
  land: [v('goal', ['pitch-sign', 'pitch-note', 'ball-button'], [0, 8, 27], [-2, 2.6, 0], 36)],
  port: [
    v('goal', ['pitch-sign'], [-2, 7, 18], [-2, 2.2, 0], 46),
    v('note', ['pitch-note', 'ball-button'], [2, 7, 18], [2, 2.2, 0], 46),
  ],
};
