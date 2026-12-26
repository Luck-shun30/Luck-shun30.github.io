/** Not furnished yet: replace the body of build() (see kit.ts and dome.ts). */
import { Group } from 'three';
import * as kit from '../kit.ts';
import { terrace } from '../path.ts';
import type { Stop } from '../types.ts';

export function build(): Stop {
  const { width, depth } = terrace('tools');
  return { id: 'tools', statics: kit.bareTerrace(width, depth, 202), dynamics: new Group(), hotspots: [], boards: [] };
}
