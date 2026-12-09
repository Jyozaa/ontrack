import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
function roundedShape(x: number, y: number, w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function ring(w: number, h: number, thickness: number, depth: number, color: string) {
  const outer = roundedShape(
    -w / 2 - thickness,
    -h / 2 - thickness,
    w + thickness * 2,
    h + thickness * 2,
    0.4,
  );
  const inner = roundedShape(-w / 2, -h / 2, w, h, 0.3);
  outer.holes.push(new THREE.Path(inner.getPoints(18)));
  return new THREE.Mesh(
    new THREE.ExtrudeGeometry(outer, {
      depth,
      bevelEnabled: true,
      bevelSegments: 4,
      steps: 1,
      bevelSize: 0.055,
      bevelThickness: 0.055,
      curveSegments: 16,
    }),
    new THREE.MeshStandardMaterial({ color, roughness: 0.63, metalness: 0.08 }),
  );
}
function cloth() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9a9c7d';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2)
    for (let x = 0; x < 128; x += 2) {
      const v = (x * 13 + y * 7) % 17;
      ctx.fillStyle = `rgba(${v > 8 ? '237,219,184' : '47,42,28'},${0.06 + v * 0.003})`;
      ctx.fillRect(x, y, 1, 2);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
}
export class Carriage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-8, 8, 5, -5, 0.1, 50);
  readonly lamp = new THREE.PointLight('#ffdc9a', 0, 14, 2);
  private geometry = new THREE.Group();
  private texture = cloth();
  private clothMaterial = new THREE.MeshStandardMaterial({
    color: '#dfddc8',
    map: this.texture,
    roughness: 1,
  });
  private ambient = new THREE.HemisphereLight('#fff2d8', '#665240', 2.3);
  private daylight = new THREE.DirectionalLight('#fff6d9', 2.1);
  private glass: THREE.Mesh;
  private latch = new THREE.Group();
  private reflection: THREE.Mesh;
  constructor(aspect: number) {
    this.camera.position.set(0, 0, 12);
    this.daylight.position.set(-4, 7, 10);
    this.scene.add(this.geometry, this.ambient, this.daylight, this.lamp);
    this.lamp.position.set(5, 2.4, 4);
    this.glass = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#f7dab7',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.glass.position.z = -0.1;
    this.reflection = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        color: '#f7d8a4',
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.reflection.rotation.z = -0.17;
    this.reflection.position.set(2, 2, -0.08);
    this.scene.add(this.glass, this.reflection);
    this.resize(aspect);
  }
  resize(aspect: number) {
    this.camera.left = -5 * aspect;
    this.camera.right = 5 * aspect;
    this.camera.updateProjectionMatrix();
    this.geometry.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        if (o.material !== this.clothMaterial) (o.material as THREE.Material).dispose();
      }
    });
    this.geometry.clear();
    const w = aspect * 9.05,
      h = 7.75,
      cy = 0.3;
    const wall = roundedShape(-aspect * 10, -10, aspect * 20, 20, 0.1);
    const opening = roundedShape(-w / 2 - 0.2, cy - h / 2 - 0.2, w + 0.4, h + 0.4, 0.5);
    wall.holes.push(new THREE.Path(opening.getPoints(18)));
    const wallMesh = new THREE.Mesh(
      new THREE.ExtrudeGeometry(wall, {
        depth: 0.25,
        bevelEnabled: true,
        bevelSize: 0.08,
        bevelThickness: 0.08,
        bevelSegments: 4,
        curveSegments: 18,
      }),
      new THREE.MeshStandardMaterial({ color: '#d6c8af', roughness: 0.94 }),
    );
    wallMesh.position.z = 0.05;
    this.geometry.add(wallMesh);
    const trim = ring(w + 0.18, h + 0.18, 0.16, 0.32, '#9e896b');
    trim.position.set(0, cy, 0.3);
    this.geometry.add(trim);
    const inner = ring(w, h, 0.075, 0.15, '#e9d9b8');
    inner.position.set(0, cy, 0.66);
    this.geometry.add(inner);
    const sill = new THREE.Mesh(
      new RoundedBoxGeometry(w + 0.3, 0.15, 0.52, 3, 0.065),
      new THREE.MeshStandardMaterial({ color: '#998064', roughness: 0.56 }),
    );
    sill.position.set(0, cy - h / 2 - 0.08, 0.75);
    this.geometry.add(sill);
    for (const side of [-1, 1]) {
      const sofa = new THREE.Group();
      sofa.position.set(side * aspect * 4.9, -4.2, 1.8);
      sofa.rotation.z = side * -0.035;
      const material = this.clothMaterial;
      const box = (
        sx: number,
        sy: number,
        sz: number,
        x: number,
        y: number,
        z: number,
        r = 0.12,
      ) => {
        const mesh = new THREE.Mesh(new RoundedBoxGeometry(sx, sy, sz, 5, r), material);
        mesh.position.set(x, y, z);
        sofa.add(mesh);
        return mesh;
      };
      // The backs sit against opposing carriage walls, with generously filled seat cushions.
      box(1.15, 2.8, 1.35, side * 0.18, 0.55, -0.12, 0.24);
      box(2.5, 0.48, 2.25, -side * 0.65, -0.6, 0.4, 0.18);
      box(2.32, 0.31, 1.95, -side * 0.66, -0.28, 0.56, 0.15);
      box(0.34, 1.05, 2.25, -side * 1.78, -0.18, 0.45, 0.14);
      box(0.76, 1.25, 0.35, -side * 0.13, 0.58, 0.6, 0.17).rotation.z = side * 0.08;
      const seamMat = new THREE.MeshStandardMaterial({ color: '#c0bca0', roughness: 1 });
      for (const yy of [-0.16, 0.16]) {
        const piping = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 1.8, 3, 8), seamMat);
        piping.rotation.z = Math.PI / 2;
        piping.position.set(-side * 0.65, -0.27 + yy, 1.54);
        sofa.add(piping);
      }
      const base = new THREE.Mesh(
        new RoundedBoxGeometry(2.4, 0.25, 1.9, 3, 0.06),
        new THREE.MeshStandardMaterial({ color: '#50453a', roughness: 0.6 }),
      );
      base.position.set(-side * 0.6, -0.95, 0.3);
      sofa.add(base);
      this.geometry.add(sofa);
    }
    this.latch = new THREE.Group();
    const brass = new THREE.MeshStandardMaterial({
      color: '#80755b',
      metalness: 0.72,
      roughness: 0.37,
    });
    const bar = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.07, 0.09, 3, 0.03), brass);
    bar.position.set(0, 0.04, 0);
    this.latch.add(bar);
    this.latch.position.set(w / 2 - 0.24, cy - h / 2 + 0.24, 0.9);
    this.geometry.add(this.latch);
    this.glass.scale.set(w, h, 1);
    this.glass.position.y = cy;
    this.reflection.scale.set(w * 0.025, h * 0.5, 1);
  }
  update(night: number, reading: boolean, windowOpen: boolean, elapsed: number, motion: boolean) {
    this.ambient.intensity = 2.3 - night * 0.9;
    this.daylight.intensity = 2.1 - night * 1.8;
    this.lamp.intensity = reading ? 11 : night * 5;
    (this.glass.material as THREE.MeshBasicMaterial).opacity = night * 0.035;
    (this.reflection.material as THREE.MeshBasicMaterial).opacity =
      night * 0.018 + (reading ? 0.006 : 0);
    this.latch.rotation.z = THREE.MathUtils.damp(
      this.latch.rotation.z,
      windowOpen ? 0.8 : 0,
      5,
      0.016,
    );
    this.camera.position.y = motion ? Math.sin(elapsed * 1.4) * 0.004 : 0;
  }
  dispose() {
    this.scene.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        o.geometry.dispose();
        for (const mat of Array.isArray(o.material) ? o.material : [o.material]) mat.dispose();
      }
    });
    this.texture.dispose();
  }
}
