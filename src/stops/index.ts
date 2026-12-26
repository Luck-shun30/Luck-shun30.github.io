import type { Stop } from '../types.ts';
import { build as cabin } from './cabin.ts';
import { build as camp } from './camp.ts';
import { build as dome } from './dome.ts';
import { build as lookout } from './lookout.ts';
import { build as pitch } from './pitch.ts';
import { build as tools } from './tools.ts';
import { build as workshop } from './workshop.ts';

/** In path order. The bake relies on this order. */
export const buildStops = (): Stop[] => [dome(), cabin(), workshop(), tools(), camp(), lookout(), pitch()];
