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
  /** Active view as `stop:name`, for example `workshop:lost`. */
  view: string;
  /** True when the portrait view list is in use (window taller than wide). */
  portrait: boolean;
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

/** Where a face sits and how wide its HTML is laid out. */
export interface Placement {
  /** Empty object at the centre of the face. Local +Z points out of the surface. */
  anchor: Object3D;
  /** Size of the face in world units. */
  width: number;
  height: number;
  /**
   * CSS pixel width the element is laid out at before projection. Choose the
   * width the surface has on screen at 1440x900 (390x844 in portrait), so the
   * text is drawn near 1:1. The engine widens it if the content overflows and
   * narrows it if the text would render too small.
   */
  cssWidth: number;
  /**
   * The 3D surface under the text. Needed only when portrait uses a different
   * one (each is then shown in its own orientation) or with `temporary`.
   */
  object?: Object3D;
}

/**
 * A flat face in the scene that an HTML element is projected onto. The anchor
 * may hang under a moving object (tag, tent flap, arm): the element follows it
 * on every drawn frame, so the stop only has to return true from update().
 */
export interface Board extends Placement {
  /** Selector of the HTML element to place on the board. */
  element: string;
  /** Overrides for portrait windows. */
  portrait?: Partial<Placement>;
  /** Placeholder: the surface is only drawn while its text shows. */
  temporary?: boolean;
  /** View ids (`stop:name`) in which the face stays blank although it could be seen. */
  hiddenIn?: string[];
}

/* ---------------------------------------------------------------- views */

export type Vec = [number, number, number];

/** One resting stance of the camera, in the stop's local frame. */
export interface View {
  /** Unique within the stop and orientation. */
  name: string;
  /** Ids (no #) of the faces and plaques that show here. List each id once per orientation. */
  faces: string[];
  position: Vec;
  target: Vec;
  /** Vertical field of view in degrees. */
  fov: number;
  /** Night to day, 0 to 1. */
  dawn: number;
  /**
   * How far the camera and what it looks at rise, in metres, halfway through
   * the glide between this view and the one before it.
   */
  crest?: [camera: number, target: number];
}

/** Scroll order. Portrait has its own list: one close-up per fact. */
export interface StopViews {
  land: View[];
  port: View[];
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
  /** Return true while something is still moving, so rendering keeps going, or 'light' when no shadow changes. */
  update?(frame: Frame): boolean | 'light';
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
