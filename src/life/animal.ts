/** One animal: its skeleton, its gaits and the legs that find the ground. */
import { Bone, SkinnedMesh, Skeleton, Vector3 } from 'three';
import { animalMaterial, BONE, BONES, shape, type Shape, type Species } from './models.ts';

export type Pace = 'walk' | 'run';

export interface Gait {
  /** Metres per second and per cycle, at scale 1. */
  speed: number;
  stride: number;
  /** Share of the cycle each foot is down. */
  duty: number;
  /** When each foot lands: front left, front right, hind left, hind right. */
  phase: [number, number, number, number];
  lift: number;
  /** Rise of the body, spine flex, nose-up rocking and side roll. */
  bounce: number;
  flex: number;
  pitch: number;
  roll: number;
  /** Bounces per cycle. */
  beat: number;
  /** The body only advances while airborne (a hop). */
  hop?: boolean;
  /** How far the feet fold up under the body in flight. */
  tuck: number;
  /** How far front legs reach ahead and hind legs kick back while off the ground. */
  fling: number;
}

const g = (speed: number, stride: number, duty: number, phase: Gait['phase'], lift: number, rest: Partial<Gait> = {}): Gait =>
  ({ speed, stride, duty, phase, lift, bounce: 0.02, flex: 0, pitch: 0, roll: 0, beat: 2, tuck: 0, fling: 0, ...rest });

export const GAITS: Record<Species, Record<Pace, Gait>> = {
  fox: {
    walk: g(1.9, 1.05, 0.5, [0, 0.5, 0.5, 0], 0.13, { bounce: 0.035, pitch: 0.02, flex: 0.03 }),
    run: g(4.6, 2.2, 0.3, [0.52, 0.64, 0, 0.1], 0.2, { bounce: 0.14, flex: 0.3, pitch: 0.13, beat: 1, fling: 0.22 }),
  },
  doe: {
    walk: g(1.3, 1.3, 0.64, [0.25, 0.75, 0, 0.5], 0.16, { bounce: 0.025 }),
    run: g(5.0, 3.2, 0.24, [0.12, 0.17, 0, 0.04], 0.3, { bounce: 0.46, flex: 0.1, pitch: 0.17, beat: 1, tuck: 0.34, hop: true, fling: 0.1 }),
  },
  buck: {
    walk: g(1.3, 1.3, 0.64, [0.25, 0.75, 0, 0.5], 0.16, { bounce: 0.025 }),
    run: g(4.8, 3.1, 0.24, [0.12, 0.17, 0, 0.04], 0.3, { bounce: 0.42, flex: 0.09, pitch: 0.15, beat: 1, tuck: 0.34, hop: true, fling: 0.1 }),
  },
  rabbit: {
    walk: g(1.3, 0.62, 0.36, [0.06, 0.1, 0, 0], 0.08, { bounce: 0.2, flex: 0.2, pitch: 0.24, beat: 1, tuck: 0.05, hop: true, fling: 0.13 }),
    run: g(3.2, 1.25, 0.24, [0.08, 0.11, 0, 0], 0.12, { bounce: 0.36, flex: 0.3, pitch: 0.33, beat: 1, tuck: 0.05, hop: true, fling: 0.22 }),
  },
  raccoon: {
    walk: g(1.15, 0.7, 0.66, [0.25, 0.75, 0, 0.5], 0.09, { bounce: 0.03, roll: 0.13, pitch: 0.02 }),
    run: g(2.7, 1.1, 0.42, [0.5, 0.62, 0, 0.12], 0.14, { bounce: 0.09, flex: 0.2, pitch: 0.1, roll: 0.06, beat: 1 }),
  },
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export interface Ground { ground(x: number, z: number): number }

export class Animal {
  readonly mesh: SkinnedMesh;
  readonly shape: Shape;
  private bones: Bone[];
  private fadeUniform: { value: number };
  readonly lift: { value: number };
  /** Ankle positions found on the last pose, in the world (for checks). */
  readonly feet = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  readonly down = [false, false, false, false];

  x = 0;
  z = 0;
  y = 0;
  heading = 0;
  private pitch = 0;
  phase = 0;
  speed = 0;
  /** 0 standing, 1 in full stride. */
  private drive = 0;
  private gaitMix: Gait;
  private clock = Math.random() * 100;
  private look = 0;
  private lookGoal = 0;
  private sniff = 0;
  private nextMood = 0;
  private sniffing = false;
  private twitch = [0, 0];

  scale = 1;

  constructor(readonly species: Species, scale: number) {
    this.shape = shape(species);
    const { material, fade, lift } = animalMaterial();
    this.fadeUniform = fade;
    this.lift = lift;
    this.bones = Array.from({ length: BONES }, () => new Bone());
    this.bones.forEach((bone, i) => {
      bone.position.copy(this.shape.offsets[i]);
      const parent = this.shape.parents[i];
      if (parent >= 0) this.bones[parent].add(bone);
    });
    this.mesh = new SkinnedMesh(this.shape.geometry, material);
    this.mesh.add(this.bones[0]);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new Skeleton(this.bones));
    this.resize(scale);
    this.mesh.rotation.order = 'YXZ';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    this.gaitMix = { ...GAITS[species].walk };
  }

  resize(scale: number): void {
    this.scale = scale;
    this.mesh.scale.setScalar(scale);
  }

  get fade(): number { return this.fadeUniform.value; }
  set fade(v: number) { this.fadeUniform.value = v; }

  /** Puts the animal down somewhere, standing or already under way. */
  reset(x: number, z: number, heading: number, pace: Pace, moving: boolean): void {
    this.x = x;
    this.z = z;
    this.heading = heading;
    Object.assign(this.gaitMix, GAITS[this.species][pace]);
    this.speed = moving ? this.gaitMix.speed * this.scale : 0;
    this.drive = moving ? 1 : 0;
    this.phase = Math.random();
    this.pitch = 0;
    this.look = this.lookGoal = this.sniff = 0;
    this.sniffing = false;
    this.nextMood = 0.3;
    this.fade = 1;
    this.settled = false;
  }

  private settled = false;

  /**
   * Moves the cycle on and returns the distance travelled this tick. `want` is
   * a pace, or null to stand.
   */
  advance(want: Pace | null, dt: number): number {
    const target = GAITS[this.species][want ?? 'walk'];
    const k = ease(5, dt);
    const mix = this.gaitMix;
    for (const key of ['speed', 'stride', 'duty', 'lift', 'bounce', 'flex', 'pitch', 'roll', 'tuck', 'fling'] as const) mix[key] += (target[key] - mix[key]) * k;
    mix.phase = target.phase;
    mix.beat = target.beat;
    mix.hop = target.hop;
    const goal = want ? mix.speed * this.scale : 0;
    this.speed += clamp(goal - this.speed, -dt * 7 * this.scale, dt * 6 * this.scale);
    this.drive = clamp(this.speed / (GAITS[this.species].walk.speed * this.scale * 0.8), 0, 1);
    if (this.speed <= 0.01) return 0;
    const cycles = (this.speed * dt) / (mix.stride * this.scale);
    const before = this.phase;
    this.phase = (this.phase + cycles) % 1;
    if (!mix.hop) return this.speed * dt;
    // A hopper stays put while its feet are down and covers the ground in the air.
    const down = mix.duty;
    const air = (p: number) => clamp((p - down) / (1 - down), 0, 1);
    let flown = air(before + cycles > 1 ? 1 : before + cycles) - air(before);
    if (before + cycles > 1) flown += air(this.phase);
    return flown * mix.stride * this.scale;
  }

  /** Idle business: looking about, sniffing, ears. `towards` is the yaw to the viewer. */
  private moods(dt: number, moving: boolean, towards: number): void {
    this.nextMood -= dt;
    if (moving) {
      this.lookGoal = 0;
      this.sniffing = false;
    } else if (this.nextMood <= 0) {
      this.nextMood = 0.7 + Math.random() * 1.1;
      const roll = Math.random();
      this.sniffing = roll < 0.3;
      this.lookGoal = this.sniffing ? 0 : roll < 0.62 ? clamp(towards, -1.2, 1.2) : (Math.random() - 0.5) * 2.2;
      this.twitch[Math.random() < 0.5 ? 0 : 1] = 0.35;
    }
    this.look += (this.lookGoal - this.look) * ease(6, dt);
    this.sniff += ((this.sniffing ? 1 : 0) - this.sniff) * ease(5, dt);
    for (let i = 0; i < 2; i++) this.twitch[i] = Math.max(0, this.twitch[i] - dt);
    if (Math.random() < dt * 0.5) this.twitch[Math.random() < 0.5 ? 0 : 1] = 0.3;
  }

  /** Poses the skeleton on the ground at (x, z, heading). */
  pose(land: Ground, dt: number, towards = 0): void {
    this.clock += dt;
    const s = this.scale;
    const sh = this.shape;
    const gait = this.gaitMix;
    const drive = this.drive;
    const moving = this.speed > 0.05;
    this.moods(dt, moving, towards);

    const sin = Math.sin(this.heading);
    const cos = Math.cos(this.heading);
    const front = sh.joints[0][2] * s;
    const back = sh.joints[2][2] * s;
    const yf = land.ground(this.x + sin * front, this.z + cos * front);
    const yb = land.ground(this.x + sin * back, this.z + cos * back);
    const slope = clamp(Math.atan2(yf - yb, front - back), -0.5, 0.5);
    const snap = !this.settled;
    this.settled = true;
    this.pitch = snap ? slope : this.pitch + (slope - this.pitch) * ease(9, dt);
    const p = this.pitch;
    this.y = yb + ((yf - yb) * -back) / (front - back);
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.set(-p, this.heading, 0);

    // Body: up in flight, rocking and flexing with the stride.
    const ph = this.phase;
    const hop = !!gait.hop;
    const air = hop ? clamp((ph - gait.duty) / (1 - gait.duty), 0, 1) : 0;
    const wave = Math.sin(ph * Math.PI * 2 * gait.beat);
    const rise = drive * gait.bounce * (hop ? Math.sin(air * Math.PI) - (air ? 0 : Math.sin((ph / gait.duty) * Math.PI) * 0.18) : (1 - Math.cos((ph * gait.beat + 0.1) * Math.PI * 2)) * 0.5);
    const rock = drive * gait.pitch * (hop ? (air ? Math.cos(air * Math.PI) : -1 + 2 * (ph / gait.duty)) : wave);
    const flex = drive * gait.flex * (hop ? (air ? Math.cos(air * Math.PI * 2) * -0.6 : -0.8 + (ph / gait.duty) * 1.2) : Math.sin((ph + 0.2) * Math.PI * 2));
    const breathe = Math.sin(this.clock * 2.6) * 0.006 * (1 - drive);
    const body = this.bones[BONE.body];
    const bodyY = sh.height + rise + breathe;
    const bodyPitch = -rock;
    body.position.set(Math.sin(ph * Math.PI * 2) * drive * gait.roll * 0.12, bodyY, 0);
    body.rotation.set(bodyPitch, drive * gait.roll * Math.sin(ph * Math.PI * 2) * 0.5, drive * gait.roll * Math.sin(ph * Math.PI * 2));
    // Squash on landing, stretch in flight.
    const stretch = hop ? 1 + drive * (air ? Math.sin(air * Math.PI) * 0.14 : -Math.sin((ph / gait.duty) * Math.PI) * 0.14) : 1;
    body.scale.set(1 / Math.sqrt(stretch), 1 / Math.sqrt(stretch), stretch);
    this.bones[BONE.rear].rotation.x = -flex * 0.6;
    this.bones[BONE.front].rotation.x = flex * 0.6;

    // Legs: stance feet stay on the spot they landed on, swinging feet arc over.
    const cp = Math.cos(p);
    const sp = Math.sin(p);
    for (let i = 0; i < 4; i++) {
      const [jx, jy, jz] = sh.joints[i];
      const spine = (i < 2 ? flex : -flex) * 0.6;
      // The joint, carried by the spine and then the body.
      const a = bodyPitch + spine;
      const jyr = jy * Math.cos(a) - jz * Math.sin(a) * stretch;
      const jzr = jy * Math.sin(a) + jz * Math.cos(a) * stretch;
      const hipY = bodyY + jyr;
      const hipZ = jzr;

      const q = (ph - gait.phase[i] + 1) % 1;
      const reach = gait.stride * gait.duty * (hop ? 0.45 : 1);
      let along = 0;
      let high = 0;
      this.down[i] = true;
      if (q < gait.duty) {
        along = hop ? 0 : reach * (0.5 - q / gait.duty);
      } else {
        const t = (q - gait.duty) / (1 - gait.duty);
        // Hinds kick out behind as they leave; fronts stretch ahead before landing.
        const out = i < 2 ? Math.sin(Math.PI * t) * t * 1.6 : -Math.sin(Math.PI * t) * (1 - t) * 1.6;
        along = hop ? Math.sin(t * Math.PI * 2) * gait.fling * (i < 2 ? 1 : -1) : reach * (-0.5 + t * t * (3 - 2 * t)) + out * gait.fling;
        high = Math.sin(t * Math.PI) * gait.lift;
        if (drive > 0.05) this.down[i] = false;
      }
      if (hop) {
        // All feet leave the ground with the body, folded up under it.
        high = air ? drive * (rise + Math.sin(air * Math.PI) * gait.tuck) : 0;
        if (air && drive > 0.05) this.down[i] = false;
        if (!air) along = 0;
      }
      const ahead = (jz + along * drive) * s;
      const side = jx * s;
      const wx = this.x + sin * ahead + cos * side;
      const wz = this.z + cos * ahead - sin * side;
      const wy = land.ground(wx, wz) + (sh.paw * 0.85 + high * (hop ? 1 : drive)) * s;
      this.feet[i].set(wx, wy, wz);
      // Into the body's own tilted frame.
      const dy = (wy - this.y) / s;
      const f = ahead / s;
      const tz = f * cp + dy * sp;
      const ty = -f * sp + dy * cp;
      this.reach(BONE.leg[i], sh.joints[i][0], hipY, hipZ, ty, tz, i < 2 ? -1 : 1);
    }

    // Head: nods with the stride, turns to look, drops to sniff.
    const neck = this.bones[BONE.neck];
    const head = this.bones[BONE.head];
    const nod = Math.sin(ph * Math.PI * 4) * drive * 0.05;
    const down = this.species === 'rabbit' ? 0.5 : this.species === 'doe' || this.species === 'buck' ? 1.55 : 0.85;
    neck.rotation.set(sh.neckPitch + rock * 0.8 - flex * 0.5 + nod + this.sniff * down + drive * (gait.flex > 0.2 ? 0.2 : 0), this.look * 0.45, 0);
    head.rotation.set(-this.sniff * down * 0.45 + Math.sin(this.clock * 17) * 0.06 * this.sniff - rock * 0.3, this.look * 0.6, this.look * -0.1);
    for (let i = 0; i < 2; i++) {
      const ear = this.bones[BONE.earL + i];
      const flick = Math.sin(this.twitch[i] * 34) * this.twitch[i] * 1.1;
      const flat = this.species === 'rabbit' ? -drive * (0.5 + air * 0.5) : -drive * 0.2;
      ear.rotation.set(flat + flick * 0.5, 0, (i ? -1 : 1) * flick * 0.6);
    }

    // Tail: low and curled at rest, streaming behind at speed.
    const sway = Math.sin(this.clock * 1.7) * 0.25 * (1 - drive) + Math.sin(ph * Math.PI * 2) * drive * 0.16;
    const lift = this.species === 'fox' ? -0.5 + drive * 0.62 : this.species === 'raccoon' ? -0.3 + drive * 0.42 : (this.species === 'doe' || this.species === 'buck') ? drive * 1.3 : 0;
    for (let i = 0; i < 3; i++) {
      const tail = this.bones[BONE.tail1 + i];
      const follow = Math.sin(ph * Math.PI * 2 * gait.beat - i * 1.1) * drive * 0.13;
      tail.rotation.set((i ? (this.species === 'fox' ? (1 - drive) * 0.3 + 0.04 : 0.1 * (1 - drive)) : lift) + follow, sway * (0.6 + i * 0.3), 0);
    }
  }

  /** Two-bone reach in the side plane: hip at (y, z), ankle wanted at (ty, tz). */
  private reach(bone: number, x: number, y: number, z: number, ty: number, tz: number, bend: number): void {
    const dy = ty - y;
    const dz = tz - z;
    const raw = Math.hypot(dy, dz);
    // A leg that cannot reach stretches a little rather than leaving its paw in the air.
    const long = clamp(raw / (this.shape.upper + this.shape.lower - 0.001), 1, 1.5);
    const upper = this.shape.upper * long;
    const lower = this.shape.lower * long;
    const d = clamp(raw, Math.abs(upper - lower) + 0.01, upper + lower - 0.001);
    const towards = Math.atan2(-dz, -dy);
    const hip = towards + bend * Math.acos(clamp((upper * upper + d * d - lower * lower) / (2 * upper * d), -1, 1));
    const ky = -Math.cos(hip) * upper;
    const kz = -Math.sin(hip) * upper;
    const scale = d / (raw || 1);
    const shin = Math.atan2(-(dz * scale - kz), -(dy * scale - ky));
    const top = this.bones[bone];
    const knee = this.bones[bone + 1];
    top.position.set(x, y, z);
    top.rotation.x = hip;
    knee.position.y = -upper;
    knee.scale.y = long;
    knee.rotation.x = shin - hip;
  }
}
