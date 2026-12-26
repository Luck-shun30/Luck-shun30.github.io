import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.45);
const close = (name: string, faces: string[], x: number, y = 3.0, eye = 4.1) => v(name, faces, [x, eye, 8.4], [x, y, 0], 46);

export const views: StopViews = {
  land: [
    v('wall-left', ['tools-title', 'tool-finsight', 'tool-grader', 'tool-pdf'], [-2.9, 4.8, 14], [-2.9, 3.68, 0]),
    v('wall-right', ['tool-shorts', 'tool-accounting'], [4.35, 4.8, 14], [4.35, 3.55, 0]),
  ],
  port: [
    close('finsight', ['tools-title', 'tool-finsight'], -5.8, 3.95, 4.6),
    close('grader', ['tool-grader'], -2.9),
    close('pdf', ['tool-pdf'], 0),
    close('shorts', ['tool-shorts'], 2.9),
    close('accounting', ['tool-accounting'], 5.8),
  ],
};
