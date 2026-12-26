import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0);

export const views: StopViews = {
  land: [v('summit', ['dome-sign', 'telescope-button'], [0, 6.9, 19.8], [0, 3.95, 0])],
  // The sign stands on the grass in front; the name and dome stay clear above it.
  port: [v('summit', ['dome-sign', 'telescope-button'], [2.7, 9, 14.5], [2.7, 3.8, 0], 49)],
};
