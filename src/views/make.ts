/** Shorthand for writing a stop's views. */
import type { Vec, View } from '../types.ts';

export const viewsAt = (dawn: number) =>
  (name: string, faces: string[], position: Vec, target: Vec, fov = 35): View => ({ name, faces, position, target, fov, dawn });
