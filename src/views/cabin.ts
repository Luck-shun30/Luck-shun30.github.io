import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.15);

export const views: StopViews = {
  land: [
    v('chalkboard', ['cabin-board'], [-2, 5.5, 15], [-2, 2.4, 0]),
    v('posters', ['poster-kansas', 'poster-wharton'], [3, 5.5, 15], [3, 2.4, 0]),
  ],
  port: [
    v('chalkboard', ['cabin-board'], [-2.5, 5.5, 15], [-2.5, 2, 0], 46),
    v('kansas', ['poster-kansas'], [1.5, 5.5, 15], [1.5, 2, 0], 46),
    v('wharton', ['poster-wharton'], [4.5, 5.5, 15], [4.5, 2, 0], 46),
  ],
};
