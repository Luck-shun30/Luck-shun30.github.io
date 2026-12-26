import type { StopViews } from '../types.ts';
import { viewsAt } from './make.ts';

const v = viewsAt(0.8);
/**
 * A breath of pure sunrise before the pitch, with nothing to read. It also carries
 * the camera over the ledge instead of through it.
 */
const valley = (fov: number) => viewsAt(0.92)('valley', [], [2, 14.4, 15], [-1, 12.9, 0], fov);

// Cameras stay low and nearly level, so the sunrise fills the top of the frame.
const POST = -3.9;
/** Middle of the two rows of stones. */
export const STONES_X = 6.3;
/** Portrait has its own stones, two by two: the fives, then the fours. */
export const FIVES_X = 3.1;
export const FOURS_X = 7.7;
export const PLINTH_X = -6.85;
export const POST_X = -4.45;

const AP = ['ap-statistics', 'ap-macroeconomics', 'ap-microeconomics', 'ap-english-language', 'ap-calculus-bc', 'ap-physics-1', 'ap-computer-science-a', 'ap-biology'];

export const views: StopViews = {
  land: [
    // The way down from camp crests a shoulder, and the sunrise comes up over it.
    { ...v('post', ['lookout-title', 'award-fbla', 'arm-gpa', 'arm-act'], [POST - 0.6, 5.8, 15], [POST - 0.6, 3.9, 0], 30), crest: [6, 10.5] },
    v('stones', ['ap-title', ...AP], [STONES_X, 5.6, 13.6], [STONES_X, 3.4, 0], 33),
    valley(38),
  ],
  port: [
    { ...v('fbla', ['lookout-title', 'award-fbla'], [PLINTH_X, 5.3, 9.6], [PLINTH_X, 3.6, 0], 46), crest: [5, 7.5] },
    v('arms', ['arm-gpa', 'arm-act'], [-2.2, 5.7, 11.4], [-2.2, 4.0, 0], 46),
    v('fives', ['ap-title', ...AP.slice(0, 4)], [FIVES_X, 5.6, 11.2], [FIVES_X, 3.6, 0], 46),
    v('fours', AP.slice(4), [FOURS_X, 5.6, 11.2], [FOURS_X, 3.6, 0], 46),
    valley(48),
  ],
};
