/** Ambient life on the hill (animals, fireflies). A stub until it is built. */
import { Group, type Object3D, type PerspectiveCamera } from 'three';
import type { ScreenRect } from './boards.ts';

export interface LifeFrame {
  /** Seconds since start. Frozen when reduced motion is on. */
  time: number;
  /** Seconds since the last tick, clamped to 0.05. */
  dt: number;
  /** 0 is 1am, 1 is just after sunrise. */
  dawn: number;
  camera: PerspectiveCamera;
  /** Active view as `stop:name`. */
  view: string;
  /** Screen rectangles (CSS pixels) of the faces showing: stay out from in front of them. */
  faces: ScreenRect[];
  reducedMotion: boolean;
}

export interface Life {
  /** Added to the scene in world space. */
  object: Object3D;
  /** Called every tick. Return true while something is moving: it is then drawn at up to 30fps. */
  update(frame: LifeFrame): boolean;
}

export function buildLife(): Life {
  return { object: new Group(), update: () => false };
}
