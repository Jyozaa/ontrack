import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash, smooth } from '../world/generation';
import type { Preferences } from '../state/preferences';
export function environmentTargets(hour: number, weather: Preferences['weather']) {
  const day = smooth(5, 8, hour) * (1 - smooth(18, 21, hour));
  const night = 1 - day;
  const golden = (1 - smooth(0, 2, Math.abs(hour - 17.5))) * day;
  return {
    night,
    golden,
    cloud: weather === 'clear' ? 0.12 : weather === 'overcast' ? 0.8 : 1,
    rain: weather === 'rain' ? 1 : 0,
    fog: weather === 'fog' ? 1 : weather === 'rain' ? 0.3 : 0,
  };
}
export class Atmosphere {
  readonly hemi = new THREE.HemisphereLight('#e9f3eb', '#8c9971', 1.4);
  readonly sun = new THREE.DirectionalLight('#fff4da', 2.5);
  readonly fog = new THREE.FogExp2('#b7ccc3', 0.0009);
  readonly sky: THREE.Mesh;
  readonly clouds = new THREE.Group();
  readonly stars: THREE.Points;
  private cloudMat = new THREE.MeshStandardMaterial({
    color: '#fff8e7',
    roughness: 1,
    transparent: true,
    opacity: 0.93,
    depthWrite: false,
  });
  night = 0;
  rain = 0;
  wetness = 0;
  fogAmount = 0;
  cloud = 0.12;
  golden = 0;
  hour = 14.5;
  constructor(scene: THREE.Scene) {
    this.sun.position.set(-60, 100, 60);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    this.sun.shadow.camera.left = -90;
    this.sun.shadow.camera.right = 90;
    this.sun.shadow.camera.top = 100;
    this.sun.shadow.camera.bottom = -60;
    this.sun.shadow.camera.far = 340;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.bias = -0.0002;
    this.sun.shadow.radius = 4;
    const skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color('#7ab4be') },
        horizon: { value: new THREE.Color('#e1e7cc') },
      },
      vertexShader:
        'varying vec3 vPosition; void main(){vPosition=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform vec3 top;uniform vec3 horizon;varying vec3 vPosition;void main(){float h=normalize(vPosition).y;gl_FragColor=vec4(mix(horizon,top,smoothstep(-.06,.35,h)),1.);#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    // Shader chunks need their own preprocessor line.
    skyMaterial.fragmentShader = skyMaterial.fragmentShader.replace(';#include', ';\n#include');
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1600, 32, 20), skyMaterial);
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.cloudMat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a*=smoothstep(0.,.35,abs(dot(normalize(normal),normalize(vViewPosition))));\n#include <opaque_fragment>',
      );
    };
    const pieces: THREE.BufferGeometry[] = [];
    for (let j = 0; j < 9; j++) {
      const g = new THREE.SphereGeometry(1, 12, 8);
      g.scale(12 + hash(j, 1, 4) * 18, 5 + hash(j, 2, 4) * 7, 8 + hash(j, 3, 4) * 9);
      g.translate((j % 5) * 14 - 26, hash(j, 4, 5) * 8, Math.floor(j / 5) * 10);
      pieces.push(g);
    }
    const cloudGeometry = mergeGeometries(pieces);
    pieces.forEach((g) => g.dispose());
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(cloudGeometry, this.cloudMat);
      c.position.set(
        (hash(i, 5, 42) - 0.5) * 1600,
        150 + hash(i, 6, 42) * 100,
        -420 - hash(i, 7, 42) * 650,
      );
      c.scale.setScalar(0.65 + hash(i, 8, 42) * 0.8);
      this.clouds.add(c);
    }
    const positions = new Float32Array(480 * 3);
    for (let i = 0; i < 480; i++) {
      positions[i * 3] = (hash(i, 9, 8) - 0.5) * 1600;
      positions[i * 3 + 1] = 80 + hash(i, 10, 8) * 700;
      positions[i * 3 + 2] = -200 - hash(i, 11, 8) * 800;
    }
    this.stars = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(positions, 3)),
      new THREE.PointsMaterial({
        color: '#e7e6ca',
        size: 1.2,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    scene.fog = this.fog;
    scene.add(this.sky, this.hemi, this.sun, this.clouds, this.stars);
  }
  update(p: Preferences, dt: number, elapsed: number) {
    if (p.timeMode === 'local') {
      const d = new Date();
      this.hour = d.getHours() + d.getMinutes() / 60;
    } else if (p.timeMode === 'cycle') this.hour = (p.hour + elapsed / 90) % 24;
    else {
      let diff = p.hour - this.hour;
      if (diff > 12) diff -= 24;
      if (diff < -12) diff += 24;
      this.hour = (this.hour + diff * (1 - Math.exp(-dt * 0.5)) + 24) % 24;
    }
    const t = environmentTargets(this.hour, p.weather);
    for (const key of ['night', 'golden', 'cloud', 'rain'] as const)
      this[key] = THREE.MathUtils.damp(this[key], t[key], 0.45, dt);
    this.fogAmount = THREE.MathUtils.damp(this.fogAmount, t.fog, 0.35, dt);
    this.wetness = THREE.MathUtils.damp(
      this.wetness,
      this.rain,
      this.rain > 0.05 ? 0.22 : 0.045,
      dt,
    );
    const top = new THREE.Color('#4793a8')
      .lerp(new THREE.Color('#838f9b'), this.cloud * 0.6)
      .lerp(new THREE.Color('#182a48'), this.night)
      .lerp(new THREE.Color('#b7a395'), this.golden * 0.3);
    const horizon = new THREE.Color('#c2d8c4')
      .lerp(new THREE.Color('#b7bfc0'), this.cloud * 0.65)
      .lerp(new THREE.Color('#566778'), this.night)
      .lerp(new THREE.Color('#e9c9a2'), this.golden * 0.6);
    const uniforms = (this.sky.material as THREE.ShaderMaterial).uniforms;
    uniforms.top.value.copy(top);
    uniforms.horizon.value.copy(horizon);
    this.fog.color.copy(horizon);
    this.fog.density = 0.0009 + this.fogAmount * 0.01 + this.rain * 0.0018;
    this.hemi.color.copy(new THREE.Color('#eaf3e9').lerp(new THREE.Color('#97aecb'), this.night));
    this.hemi.intensity = 1.45 - this.night * 0.62 + this.cloud * 0.1;
    this.sun.intensity = (2.3 - this.night * 1.95) * (1 - this.cloud * 0.72);
    this.sun.color
      .set('#fff3d4')
      .lerp(new THREE.Color('#ffd4a4'), this.golden * 0.65)
      .lerp(new THREE.Color('#b4c9e9'), this.night);
    const angle = ((this.hour - 6) / 12) * Math.PI;
    this.sun.position.set(-Math.cos(angle) * 100, 35 + Math.abs(Math.sin(angle)) * 100, 70);
    this.sun.shadow.intensity = 0.48 * (1 - this.cloud * 0.7);
    this.cloudMat.color.copy(
      new THREE.Color('#f5f6ed')
        .lerp(new THREE.Color('#91a5b9'), this.night)
        .lerp(new THREE.Color('#c0c6c4'), this.cloud * 0.5),
    );
    this.cloudMat.opacity = 0.9 - this.night * 0.2;
    this.clouds.children.forEach((c, i) => {
      c.position.x = (hash(i, 5, 42) - 0.5) * 1600 + Math.sin(elapsed * 0.005 + i) * 9;
    });
    (this.stars.material as THREE.PointsMaterial).opacity =
      this.night * (1 - this.cloud * 0.6) * 0.8;
  }
  dispose() {
    this.sun.shadow.dispose();
    const geometries = new Set<THREE.BufferGeometry>(),
      materials = new Set<THREE.Material>();
    for (const root of [this.sky, this.clouds, this.stars])
      root.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          geometries.add(o.geometry);
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => materials.add(m));
        }
      });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  }
}
