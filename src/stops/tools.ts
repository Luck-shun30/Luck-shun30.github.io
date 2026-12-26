/** Not furnished yet: replace the body of build() (see kit.ts and dome.ts). */
import { Group } from 'three';
import * as kit from '../kit.ts';
import { terrace } from '../path.ts';
import { placeholderFaces } from '../placeholder.ts';
import type { Stop } from '../types.ts';

export function build(): Stop {
  const { width, depth } = terrace('tools');
  const temp = placeholderFaces('tools');
  const dynamics = new Group().add(...temp.objects);
  return { id: 'tools', statics: kit.bareTerrace(width, depth, 202), dynamics, hotspots: [], boards: temp.boards };
}
