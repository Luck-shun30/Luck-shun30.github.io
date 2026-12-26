/**
 * Draws a stop's many small moving meshes in a few calls. The originals stay in
 * the scene, unseen, and stay in charge: they are still animated, clicked and
 * hidden as before, and their places are copied across on each drawn frame.
 */
import { BatchedMesh, type BufferGeometry, Matrix4, Mesh, type Material, type Object3D } from 'three';

/** Meshes on this layer are not drawn; rays that must still find them enable it. */
export const UNDRAWN = 1;

interface Item { mesh: Mesh; batch: BatchedMesh; instance: number; geometry: number; version: number; shown: boolean; at: Matrix4 }

const signature = (g: BufferGeometry) => Object.keys(g.attributes).sort()
  .map((k) => `${k}${g.attributes[k].itemSize}${g.attributes[k].array.constructor.name}`).join() + (g.index ? 'i' : '');

const versions = (g: BufferGeometry) => Object.values(g.attributes).reduce((n, a) => n + (a as { version: number }).version, 0);

export class Batch {
  private items: Item[] = [];
  readonly meshes: BatchedMesh[] = [];
  private inverse = new Matrix4();
  private matrix = new Matrix4();

  constructor(private root: Object3D) {
    const groups = new Map<string, Mesh[]>();
    root.traverse((o) => {
      const m = o as Mesh & { isInstancedMesh?: boolean; isBatchedMesh?: boolean };
      if (!m.isMesh || m.isInstancedMesh || m.isBatchedMesh || Array.isArray(m.material)) return;
      const material = m.material as Material;
      if (material.transparent || m.geometry.morphAttributes.position) return;
      const key = `${material.uuid} ${m.castShadow} ${m.renderOrder} ${signature(m.geometry)}`;
      groups.set(key, [...(groups.get(key) ?? []), m]);
    });
    for (const list of groups.values()) {
      if (list.length < 2) continue;
      const unique = [...new Set(list.map((m) => m.geometry))];
      const sum = (f: (g: BufferGeometry) => number) => unique.reduce((n, g) => n + f(g), 0);
      const batch = new BatchedMesh(list.length, sum((g) => g.attributes.position.count), sum((g) => g.index?.count ?? 0), list[0].material as Material);
      batch.castShadow = list[0].castShadow;
      batch.receiveShadow = list[0].receiveShadow;
      batch.renderOrder = list[0].renderOrder;
      batch.userData.casts = list[0].castShadow;
      batch.frustumCulled = false;
      const ids = new Map(unique.map((g) => [g, batch.addGeometry(g)]));
      for (const mesh of list) {
        const geometry = ids.get(mesh.geometry)!;
        const instance = batch.addInstance(geometry);
        this.items.push({ mesh, batch, instance, geometry, version: versions(mesh.geometry), shown: true, at: new Matrix4() });
        mesh.layers.set(UNDRAWN);
      }
      this.meshes.push(batch);
      root.add(batch);
    }
  }

  /** Call with world matrices up to date. */
  sync(): void {
    this.inverse.copy(this.root.matrixWorld).invert();
    for (const item of this.items) {
      const { mesh, batch, instance } = item;
      let shown = true;
      for (let o: Object3D | null = mesh; o && o !== this.root; o = o.parent) shown &&= o.visible;
      if (shown !== item.shown) {
        item.shown = shown;
        batch.setVisibleAt(instance, shown);
      }
      if (!shown) continue;
      this.matrix.multiplyMatrices(this.inverse, mesh.matrixWorld);
      if (!this.matrix.equals(item.at)) {
        item.at.copy(this.matrix);
        batch.setMatrixAt(instance, this.matrix);
      }
      // Cloth and nets are rewritten in place.
      const version = versions(mesh.geometry);
      if (version !== item.version) {
        item.version = version;
        batch.setGeometryAt(item.geometry, mesh.geometry);
      }
    }
  }
}
