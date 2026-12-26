import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.45);
const close = (name: string, faces: string[], x: number) => v(name, faces, [x, 5.5, 15], [x, 2.2, 0], 46);

export const views: StopViews = {
  land: [
    v('wall-left', ['tools-title', 'tool-finsight', 'tool-grader', 'tool-pdf'], [-2.5, 5, 15], [-2.5, 2.4, 0]),
    v('wall-right', ['tool-shorts', 'tool-accounting'], [2.5, 5, 15], [2.5, 2.4, 0]),
  ],
  port: [
    close('finsight', ['tools-title', 'tool-finsight'], -4),
    close('grader', ['tool-grader'], -2),
    close('pdf', ['tool-pdf'], 0),
    close('shorts', ['tool-shorts'], 2),
    close('accounting', ['tool-accounting'], 4),
  ],
};
