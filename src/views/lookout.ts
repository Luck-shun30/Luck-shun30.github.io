import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.8);
const close = (name: string, faces: string[], x: number) => v(name, faces, [x, 5.5, 15], [x, 2.2, 0], 46);

export const views: StopViews = {
  land: [
    v('post', ['lookout-title', 'award-fbla', 'arm-gpa', 'arm-act'], [-1.5, 6, 17], [-1.5, 2.6, 0]),
    v('stones', ['ap-title', 'ap-statistics', 'ap-macroeconomics', 'ap-microeconomics', 'ap-english-language', 'ap-calculus-bc', 'ap-physics-1', 'ap-computer-science-a', 'ap-biology'], [2, 6, 17], [2, 2.2, 0]),
  ],
  port: [
    close('fbla', ['lookout-title', 'award-fbla'], -3),
    close('arms', ['arm-gpa', 'arm-act'], -1),
    close('fives', ['ap-title', 'ap-statistics', 'ap-macroeconomics', 'ap-microeconomics', 'ap-english-language'], 1.5),
    close('fours', ['ap-calculus-bc', 'ap-physics-1', 'ap-computer-science-a', 'ap-biology'], 3.5),
  ],
};
