import type { BufferGeometry, Object3D, Vector3 } from 'three';

export type StopId = 'dome' | 'cabin' | 'workshop' | 'tools' | 'camp' | 'lookout' | 'pitch';

/** Passed to every update. Nothing in a stop may read the clock or the DOM itself. */
export interface Frame {
  /** Seconds since start. Frozen when reduced motion is on. */
  time: number;
  /** Seconds since the last frame, clamped to 0.05. */
  dt: number;
  /** Night to day: 0 is 1am, 1 is just after sunrise. */
  dawn: number;
  /** How close the camera is to this stop: 1 at rest on it, 0 a full stop away. */
  near: number;
  reducedMotion: boolean;
}

/**
 * A 3D object the visitor can click. The behaviour always lives on a real HTML
 * control: clicking the object clicks that control, and hovering or focusing
 * either one highlights both.
 */
export interface Hotspot {
  object: Object3D;
  /** Selector of the HTML button or link this object stands for. */
  control: string;
  /** Called with a 0 to 1 eased value as hover or focus comes and goes. */
  onHover?(amount: number): void;
  /** Called when the control is used, for the 3D reaction. */
  onActivate?(): void;
}

/** A flat face in the scene that an HTML element is projected onto. */
export interface Board {
  /** Selector of the HTML element to place on the board. */
  element: string;
  /** Empty object at the centre of the face. Local +Z points out of the board. */
  anchor: Object3D;
  /** Size of the face in world units. */
  width: number;
  height: number;
  /** CSS pixel width the element is laid out at before projection. */
  cssWidth: number;
}

export interface Stop {
  id: StopId;
  /**
   * Static, painted geometry in the stop's local frame. It is merged into one
   * mesh and gets baked shading, so it can never move.
   */
  statics: BufferGeometry[];
  /** Everything that moves, glows or is clickable, in the local frame. */
  dynamics: Object3D;
  hotspots: Hotspot[];
  boards: Board[];
  /** Return true while something is still moving, so rendering keeps going. */
  update?(frame: Frame): boolean;
}

/**
 * Local frame of a stop: origin at the centre of its terrace on the ground,
 * +Z towards the camera, +X to the camera's right, +Y up, 1 unit = 1 metre.
 */
export interface Terrace {
  id: StopId;
  position: Vector3;
  /** Rotation about Y that turns local +Z towards the camera. */
  yaw: number;
  /** Flat, buildable size in metres. */
  width: number;
  depth: number;
}
