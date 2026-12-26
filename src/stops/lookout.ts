/** Not furnished yet: replace the body of build() (see kit.ts and dome.ts). */
import { Group } from 'three';
import * as kit from '../kit.ts';
import { terrace } from '../path.ts';
import { placeholderFaces } from '../placeholder.ts';
import type { Stop } from '../types.ts';

export function build(): Stop {
  const { width, depth } = terrace('lookout');
  const temp = placeholderFaces('lookout');
  const dynamics = new Group().add(...temp.objects);
  return { id: 'lookout', statics: kit.bareTerrace(width, depth, 204), dynamics, hotspots: [], boards: temp.boards };
}
