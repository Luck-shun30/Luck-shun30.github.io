/** Not furnished yet: replace the body of build() (see kit.ts and dome.ts). */
import { Group } from 'three';
import * as kit from '../kit.ts';
import { terrace } from '../path.ts';
import { placeholderFaces } from '../placeholder.ts';
import type { Stop } from '../types.ts';

export function build(): Stop {
  const { width, depth } = terrace('camp');
  const temp = placeholderFaces('camp');
  const dynamics = new Group().add(...temp.objects);
  return { id: 'camp', statics: kit.bareTerrace(width, depth, 203), dynamics, hotspots: [], boards: temp.boards };
}
