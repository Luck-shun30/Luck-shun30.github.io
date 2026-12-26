/** Dev only: a turntable sheet of every animal. Loaded by scripts/life-shots.ts. */
import {
  ACESFilmicToneMapping, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera,
  PlaneGeometry, Scene, WebGLRenderer,
} from 'three';
import { Animal, type Pace } from './animal.ts';
import type { Species } from './models.ts';

const flat = { ground: () => 0 };
type Cell = [label: string, pace: Pace | null, phase: number, yaw: number];

const TURN: Cell[] = [
  ['side', null, 0, Math.PI / 2], ['three-quarter', null, 0, 0.75], ['front', null, 0, 0], ['back', null, 0, Math.PI * 0.8],
];
const moving = (pace: Pace): Cell[] => [0, 0.17, 0.34, 0.5, 0.67, 0.84].map((p) => [`${pace} ${p}`, pace, p, Math.PI / 2]);

export function sheet(species: Species[], mode: 'turn' | 'gait'): void {
  const rows: { s: Species; cells: Cell[] }[] = [];
  for (const s of species) {
    if (mode === 'turn') rows.push({ s, cells: TURN });
    else rows.push({ s, cells: moving('walk') }, { s, cells: moving('run') });
  }
  const cols = rows[0].cells.length;
  const w = mode === 'turn' ? 360 : 240;
  const h = mode === 'turn' ? 320 : 190;
  const canvas = document.createElement('canvas');
  canvas.id = 'sheet';
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(w * cols, h * rows.length);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setScissorTest(true);
  Object.assign(canvas.style, { position: 'absolute', left: '0', top: '0', zIndex: '999' });
  document.body.replaceChildren(canvas);

  const scene = new Scene();
  scene.background = new Color('#24424C');
  const sun = new DirectionalLight('#9FC1DB', 2);
  sun.position.set(3, 5, 4);
  scene.add(sun, new HemisphereLight('#5D86A8', '#26443A', 1.4));
  const ground = new Mesh(new PlaneGeometry(40, 40), new MeshStandardMaterial({ color: '#4A7350' }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  const camera = new PerspectiveCamera(20, w / h, 0.5, 100);

  rows.forEach(({ s, cells }, row) => {
    const animal = new Animal(s, 1);
    scene.add(animal.mesh);
    const tall = animal.shape.size.height;
    const span = Math.max(tall * 1.15, animal.shape.size.length * 1.2 * (h / w));
    cells.forEach(([label, pace, phase, yaw], col) => {
      animal.reset(0, 0, yaw, pace ?? 'walk', !!pace);
      animal.mesh.visible = true;
      // Let the stride settle, then hold it at the wanted point of the cycle.
      for (let i = 0; i < 60; i++) animal.advance(pace, 0.03);
      animal.phase = phase;
      for (let i = 0; i < 3; i++) animal.pose(flat, 0, 0);
      const d = span / 2 / Math.tan((camera.fov * Math.PI) / 360);
      camera.position.set(0, tall * 0.5 + d * 0.16, d);
      camera.lookAt(0, tall * 0.46, 0);
      renderer.setViewport(col * w, (rows.length - 1 - row) * h, w, h);
      renderer.setScissor(col * w, (rows.length - 1 - row) * h, w, h);
      renderer.render(scene, camera);
      const tag = document.createElement('div');
      tag.textContent = `${s} ${label}`;
      Object.assign(tag.style, { position: 'absolute', left: `${col * w + 6}px`, top: `${row * h + 4}px`, color: '#F3E6CC', font: '12px sans-serif', zIndex: '1000' });
      document.body.appendChild(tag);
    });
    scene.remove(animal.mesh);
  });
}
