/**
 * Whether geometry stands between the camera and a point on a face. The static
 * world is tested part by part (box first, then triangles); moving things are
 * ray cast as they are.
 */
import { Box3, type BufferGeometry, Mesh, type Object3D, Raycaster, Ray, Vector3 } from 'three';

/** One original piece of a merged static mesh: its bounds and its index range. */
export interface Part { box: Box3; start: number; end: number }

interface Solid { geometry: BufferGeometry; parts: Part[]; bounds: Box3 }

const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const hit = new Vector3();

export class Occluders {
  private solids: Solid[] = [];
  private moving: Object3D[] = [];
  private ray = new Ray();
  private caster = new Raycaster();

  /** World-space geometry. */
  addStatic(geometry: BufferGeometry, parts: Part[]): void {
    const bounds = new Box3();
    for (const p of parts) bounds.union(p.box);
    this.solids.push({ geometry, parts, bounds });
  }

  addMoving(root: Object3D): void {
    // Moved meshes may sit on the layer the camera skips.
    this.caster.layers.enableAll();
    this.moving.push(root);
  }

  /** True if something is in the way more than `slack` short of the point. */
  blocked(from: Vector3, to: Vector3, ignore: Object3D | undefined, slack = 0.12): boolean {
    const reach = from.distanceTo(to) - slack;
    this.ray.origin.copy(from);
    this.ray.direction.copy(to).sub(from).normalize();
    const near = reach * reach;
    for (const { geometry, parts, bounds } of this.solids) {
      if (!this.ray.intersectsBox(bounds)) continue;
      const position = geometry.attributes.position;
      const index = geometry.index!.array;
      for (const part of parts) {
        if (!this.ray.intersectBox(part.box, hit)) continue;
        if (!part.box.containsPoint(from) && hit.distanceToSquared(from) > near) continue;
        for (let i = part.start; i < part.end; i += 3) {
          a.fromBufferAttribute(position, index[i]);
          b.fromBufferAttribute(position, index[i + 1]);
          c.fromBufferAttribute(position, index[i + 2]);
          if (this.ray.intersectTriangle(a, b, c, true, hit) && hit.distanceToSquared(from) < near) return true;
        }
      }
    }
    this.caster.set(from, this.ray.direction);
    this.caster.far = reach;
    return this.moving.some((root) => this.cast(root, ignore));
  }

  private cast(o: Object3D, ignore: Object3D | undefined): boolean {
    if (!o.visible || o === ignore) return false;
    const m = o as Mesh & { isInstancedMesh?: boolean; isBatchedMesh?: boolean };
    // Sprites, glass and drifting puffs do not hide lettering.
    if (m.isMesh && !m.isInstancedMesh && !m.isBatchedMesh && !(m.material as { transparent?: boolean }).transparent
      && this.caster.intersectObject(m, false).length) return true;
    return o.children.some((child) => this.cast(child, ignore));
  }
}
