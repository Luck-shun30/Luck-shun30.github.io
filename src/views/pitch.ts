import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(1);

export const BOARD_X = -4.9;
export const GOAL_X = 2.1;

export const views: StopViews = {
  // Low and nearly level: the sunrise fills the top third.
  land: [v('goal', ['pitch-sign', 'pitch-note', 'ball-button'], [0, 5.9, 18], [0, 3.7, 0], 36)],
  port: [
    v('goal', ['pitch-sign'], [BOARD_X, 6.2, 13], [BOARD_X, 4.1, 0], 46),
    v('note', ['pitch-note', 'ball-button'], [GOAL_X, 6.4, 14.5], [GOAL_X, 3.8, 0], 46),
  ],
};
