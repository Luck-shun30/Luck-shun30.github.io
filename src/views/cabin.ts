import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.15);

export const views: StopViews = {
  land: [
    v('chalkboard', ['cabin-board'], [-2.5, 5.0, 11.8], [-2.5, 3.0, -3]),
    v('posters', ['poster-kansas', 'poster-wharton'], [2.8, 5.0, 11.8], [2.8, 2.9, -3]),
  ],
  port: [
    v('chalkboard', ['cabin-board'], [-3.4, 4.8, 10.5], [-3.4, 2.6, -3], 46),
    v('kansas', ['poster-kansas'], [1.1, 4.4, 7], [1.1, 2.7, -3], 46),
    v('wharton', ['poster-wharton'], [4.56, 4.4, 7], [4.56, 2.7, -3], 46),
  ],
};
