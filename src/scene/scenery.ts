import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { AssetLibrary, type AssetKey } from './assets';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  TERRAIN_DEPTH,
  TERRAIN_X_SEGMENTS,
  TERRAIN_Z_SEGMENTS,
  generateChunk,
  groundHeight,
  biomeWeight,
  regionAt,
  hash,
  FOOTPRINTS,
  isWater,
  isCropField,
  riverCenter,
  riverCycle,
  type Placement,
} from '../world/generation';
import type { Preferences } from '../state/preferences';
interface Chunk {
  index: number;
  root: THREE.Group;
  placements: Placement[];
  blockers: Placement[];
  geometries: THREE.BufferGeometry[];
  instances: THREE.InstancedMesh[];
  mixers: THREE.AnimationMixer[];
  animals: { root: THREE.Group; placement: Placement; phase: number }[];
  blades: THREE.Group[];
  smoke: THREE.Points[];
  lights: THREE.Mesh[];
  debug: THREE.Group;
}
const transform = new THREE.Object3D();
function matrix(x: number, y: number, z: number, s = 1, r = 0) {
  transform.position.set(x, y, z);
  transform.rotation.set(0, r, 0);
  transform.scale.setScalar(s);
  transform.updateMatrix();
  return transform.matrix.clone();
}
export class Scenery {
  readonly group = new THREE.Group();
  readonly chunks = new Map<number, Chunk>();
  readonly timeUniform = { value: 0 };
  readonly windUniform = { value: 0.15 };
  readonly originUniform = { value: 0 };
  private groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
  private mountainMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  private waterMat = new THREE.MeshStandardMaterial({
    color: '#719d9d',
    roughness: 0.28,
    metalness: 0.17,
    transparent: true,
    opacity: 0.88,
  });
  private buildingMat = new THREE.MeshStandardMaterial({ color: '#c3b497', roughness: 0.98 });
  private foundationMat = new THREE.MeshStandardMaterial({ color: '#8c8c77', roughness: 1 });
  private windowMat = new THREE.MeshStandardMaterial({
    color: '#b7b899',
    emissive: '#f1c477',
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  private tunnelMat = new THREE.MeshStandardMaterial({
    color: '#626b62',
    roughness: 1,
    emissive: '#494a3e',
    emissiveIntensity: 0.18,
    side: THREE.DoubleSide,
  });
  private darkWood = new THREE.MeshStandardMaterial({ color: '#6b6250', roughness: 0.86 });
  private smokeMat = new THREE.PointsMaterial({
    color: '#d4d4c8',
    size: 1.2,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  private debugMat = new THREE.LineBasicMaterial({ color: '#ffae70', depthTest: false });
  private animatedMaterials = new Set<THREE.Material>();
  private train: THREE.Group;
  private birds: THREE.InstancedMesh;
  private birdGeo = new THREE.BufferGeometry();
  private trainMaterials: THREE.Material[] = [];
  private seed: number;
  private plans = new Map<number, Placement[]>();
  constructor(
    private library: AssetLibrary,
    scene: THREE.Scene,
    seed: number,
  ) {
    this.seed = seed;
    scene.add(this.group);
    this.groundMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.timeUniform;
      shader.uniforms.uOrigin = this.originUniform;
      shader.vertexShader = 'uniform float uOrigin;varying vec3 vGround;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvGround=(modelMatrix*vec4(position,1.)).xyz;vGround.x+=uOrigin;',
      );
      shader.fragmentShader =
        `varying vec3 vGround;uniform float uTime;
float groundHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float groundNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(groundHash(i),groundHash(i+vec2(1.,0.)),f.x),mix(groundHash(i+vec2(0.,1.)),groundHash(i+1.),f.x),f.y);}
` + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float pigment=groundNoise(vGround.xz*.065)*.15+groundNoise(vGround.xz*.8)*.06;float cloud=groundNoise(vGround.xz*.012+vec2(uTime*.003,0.));diffuseColor.rgb*=.85+pigment+cloud*.06;`,
      );
    };
    this.library.items.forEach((gltf, key) => {
      if (
        [
          'tree-1',
          'tree-2',
          'tree-3',
          'tree-5',
          'pine-1',
          'pine-2',
          'bush',
          'grass',
          'flowers',
          'fern',
        ].includes(key)
      )
        gltf.scene.traverse((o) => {
          if (o instanceof THREE.Mesh)
            for (const material of Array.isArray(o.material) ? o.material : [o.material]) {
              if (this.animatedMaterials.has(material)) continue;
              this.animatedMaterials.add(material);
              material.onBeforeCompile = (shader: THREE.WebGLProgramParametersWithUniforms) => {
                shader.uniforms.uTime = this.timeUniform;
                shader.uniforms.uWind = this.windUniform;
                shader.uniforms.uOrigin = this.originUniform;
                shader.vertexShader =
                  'uniform float uTime;uniform float uWind;uniform float uOrigin;\n' +
                  shader.vertexShader;
                shader.vertexShader = shader.vertexShader.replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>\nfloat worldX=0.;\n#ifdef USE_INSTANCING\nworldX=modelMatrix[3].x+instanceMatrix[3].x+uOrigin;\n#endif\nfloat strength=smoothstep(.15,5.,position.y)*uWind;transformed.x+=sin(uTime*.65+worldX*.08+position.z*.8)*strength;transformed.z+=sin(uTime*.45+worldX*.05)*strength*.4;`,
                );
              };
            }
        });
    });
    this.waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.timeUniform;
      shader.uniforms.uOrigin = this.originUniform;
      shader.vertexShader =
        'uniform float uTime,uOrigin;varying vec3 vWater;attribute float lake;varying float vLake;\n' +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWater=(modelMatrix*vec4(position,1.)).xyz;vWater.x+=uOrigin;vLake=lake;transformed.y+=sin(vWater.x*.2+uTime*.7)*.035+sin(vWater.z*.31-uTime*.5)*.025;',
      );
      shader.fragmentShader =
        'varying vec3 vWater;varying float vLake;uniform float uTime;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\nif(vLake<.04)discard;float ripple=pow(max(0.,sin(vWater.x*.35+vWater.z*.19+sin(vWater.z*.25+uTime*.2)+sin(vWater.x*.16-uTime*.2)+uTime*.5)),18.);diffuseColor.rgb+=ripple*.022;',
      );
    };

    this.tunnelMat.onBeforeCompile = (shader) => {
      shader.vertexShader = 'varying vec3 vStone;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvStone=position;',
      );
      shader.fragmentShader = 'varying vec3 vStone;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float row=floor(vStone.y/.7);vec2 brick=vec2(vStone.x/1.8+mod(row,2.)*.5,vStone.y/.7);vec2 joint=abs(fract(brick)-.5);float mortar=smoothstep(.46,.49,max(joint.x,joint.y));float pigment=fract(sin(dot(floor(brick),vec2(127.1,311.7)))*43758.5453);diffuseColor.rgb*=mix(.92+pigment*.12,.78,mortar);`,
      );
    };
    this.train = this.makeTrain();
    scene.add(this.train);
    this.birdGeo.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(
        [-0.9, 0, 0, 0, -0.12, 0, 0, 0.05, 0.12, 0, 0.05, 0.12, 0, -0.12, 0, 0.9, 0, 0],
        3,
      ),
    );
    this.birdGeo.computeVertexNormals();
    this.birds = new THREE.InstancedMesh(
      this.birdGeo,
      new THREE.MeshBasicMaterial({ color: '#52665b', side: THREE.DoubleSide }),
      9,
    );
    this.birds.frustumCulled = false;
    scene.add(this.birds);
  }
  private terrain(index: number, chunk: Chunk) {
    const w = CHUNK_SIZE,
      depth = TERRAIN_DEPTH,
      nx = TERRAIN_X_SEGMENTS,
      nz = TERRAIN_Z_SEGMENTS,
      start = index * w;
    const geo = new THREE.PlaneGeometry(w, depth, nx, nz);
    geo.rotateX(-Math.PI / 2);
    geo.translate(w / 2, 0, -depth / 2 - 4);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + start,
        z = pos.getZ(i);
      pos.setY(i, groundHeight(x, z, this.seed));
      const n =
        0.5 + Math.sin(x * 0.026 + z * 0.042) * 0.12 + Math.sin(x * 0.091 - z * 0.072) * 0.05;
      const farm = biomeWeight(x, 'farmland');
      const forest = biomeWeight(x, 'woodland');
      color
        .set('#657e45')
        .lerp(new THREE.Color('#8b9c5e'), n)
        .lerp(new THREE.Color('#a49b61'), farm * 0.28)
        .lerp(new THREE.Color('#566f45'), forest * 0.3);
      colors.set([color.r, color.g, color.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, this.groundMat);
    mesh.receiveShadow = true;
    chunk.root.add(mesh);
    chunk.geometries.push(geo);
    for (let layer = 0; layer < 3; layer++) {
      const ridge = new THREE.PlaneGeometry(w, 360, 32, 36);
      ridge.rotateX(-Math.PI / 2);
      ridge.translate(w / 2, 0, -540 - layer * 190);
      const p = ridge.attributes.position,
        c = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const xx = p.getX(i),
          x = xx + start,
          z = p.getZ(i);
        const t = Math.max(0, Math.min(1, (-z - 360 - layer * 190) / 360));
        const envelope = Math.pow(Math.sin(t * Math.PI), 0.8);
        let peaks = 0;
        const cell = Math.floor(x / 310);
        for (let k = cell - 1; k <= cell + 1; k++) {
          const px = k * 310 + hash(k, 51, layer + this.seed) * 180;
          const pz = -535 - layer * 190 + (hash(k, 52, this.seed) - 0.5) * 90;
          const height = 45 + layer * 35 + hash(k, 53, layer + this.seed) * 45;
          const radial =
            Math.pow(Math.abs((x - px) / (105 + hash(k, 54, this.seed) * 85)), 1.65) +
            Math.pow(Math.abs((z - pz) / 160), 1.65);
          peaks = Math.max(peaks, height * Math.exp(-radial));
        }
        const h =
          12 +
          envelope *
            (peaks + Math.sin(x * 0.043 + z * 0.029) * 5 + Math.sin(x * 0.08 - z * 0.035) * 2);

        p.setY(i, h);
        color.set(['#698d77', '#7e9f96', '#a2bbb2'][layer]);
        const slopeColor = 0.5 + Math.sin(x * 0.019 + z * 0.027) * 0.5;
        color.multiplyScalar(0.86 + slopeColor * 0.2);
        if (layer > 0 && h > 113 + Math.sin(x * 0.03) * 10)
          color.lerp(new THREE.Color('#e3e7d9'), Math.min(0.78, (h - 106) / 28));
        c.set([color.r, color.g, color.b], i * 3);
      }
      ridge.setAttribute('color', new THREE.BufferAttribute(c, 3));
      ridge.computeVertexNormals();
      const mountain = new THREE.Mesh(ridge, this.mountainMat);
      chunk.root.add(mountain);
      chunk.geometries.push(ridge);
    }
    {
      const water = new THREE.PlaneGeometry(w, 155, 20, 28);
      water.rotateX(-Math.PI / 2);
      water.translate(w / 2, WATER_LEVEL, -130);
      water.setAttribute(
        'lake',
        new THREE.Float32BufferAttribute(
          Array.from({ length: water.attributes.position.count }, (_, i) =>
            biomeWeight(start + water.attributes.position.getX(i), 'lakeside'),
          ),
          1,
        ),
      );
      const m = new THREE.Mesh(water, this.waterMat);
      m.name = 'lake';
      chunk.root.add(m);
      chunk.geometries.push(water);
    }
    const cycle = riverCycle(start + 80),
      center = riverCenter(-95, cycle);
    if (Math.floor(center / CHUNK_SIZE) === index) {
      const river = new THREE.PlaneGeometry(28, 321, 2, 80);
      const rp = river.attributes.position;
      for (let i = 0; i < rp.count; i++) {
        const z = -184.5 + rp.getY(i);
        rp.setXYZ(i, riverCenter(z, cycle) - start + rp.getX(i), WATER_LEVEL, z);
      }
      river.setAttribute('lake', new THREE.Float32BufferAttribute(new Array(rp.count).fill(1), 1));
      const ri = river.index!;
      for (let k = 0; k < ri.count; k += 3) {
        const a = ri.getX(k);
        ri.setX(k, ri.getX(k + 1));
        ri.setX(k + 1, a);
      }
      river.computeVertexNormals();
      const riverMesh = new THREE.Mesh(river, this.waterMat);
      riverMesh.name = 'river';
      chunk.root.add(riverMesh);
      chunk.geometries.push(river);
    }
    // The neighbouring line follows the same reserved, level railway corridor.
    for (const z of [-16.2, -17.8])
      this.addBox(chunk, CHUNK_SIZE, 0.12, 0.11, CHUNK_SIZE / 2, 0.14, z, this.darkWood);
    const sleepers: THREE.Matrix4[] = [];
    for (let x = 0; x < CHUNK_SIZE; x += 1.6) sleepers.push(matrix(x, 0.055, -17));
    const sleeperGeo = new THREE.BoxGeometry(0.23, 0.11, 3.0);
    const sleeper = new THREE.InstancedMesh(sleeperGeo, this.darkWood, sleepers.length);
    sleepers.forEach((m, i) => sleeper.setMatrixAt(i, m));
    chunk.root.add(sleeper);
    chunk.instances.push(sleeper);
    chunk.geometries.push(sleeperGeo);
  }
  private addBox(
    chunk: Chunk,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    material: THREE.Material,
    rotation = 0,
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);
    geo.rotateY(rotation);
    geo.translate(x, y, z);
    chunk.geometries.push(geo);
    const m = new THREE.Mesh(geo, material);
    m.castShadow = true;
    m.receiveShadow = true;
    chunk.root.add(m);
    return m;
  }
  private structures(chunk: Chunk, batches: Map<AssetKey, THREE.Matrix4[]>) {
    const put = (key: AssetKey, local: THREE.Matrix4) => {
      const list = batches.get(key) ?? [];
      list.push(local);
      batches.set(key, list);
    };
    for (const p of chunk.placements.filter((p) =>
      ['house', 'barn', 'windmill', 'station', 'bridge', 'pole', 'tunnel'].includes(p.kind),
    )) {
      const localX = p.x - chunk.index * CHUNK_SIZE;
      const root = matrix(localX, p.y, p.z, p.scale, p.rotation);
      const place = (key: AssetKey, x: number, y: number, z: number, r = 0, s = 1) => {
        put(key, root.clone().multiply(matrix(x, y, z, s, r)));
      };
      if (p.kind === 'tunnel') {
        const outer = new THREE.Shape();
        outer.moveTo(-11, -2);
        outer.lineTo(-11, 3);
        for (let i = 0; i <= 32; i++) {
          const a = Math.PI - (i / 32) * Math.PI;
          outer.lineTo(Math.cos(a) * 11, 3 + Math.sin(a) * 11);
        }
        outer.lineTo(11, -2);
        outer.closePath();
        const hole = new THREE.Path();
        hole.moveTo(-9, 0);
        hole.lineTo(-9, 3);
        for (let i = 0; i <= 32; i++) {
          const a = Math.PI - (i / 32) * Math.PI;
          hole.lineTo(Math.cos(a) * 9, 3 + Math.sin(a) * 9);
        }
        hole.lineTo(9, 0);
        hole.closePath();
        outer.holes.push(hole);
        const geo = new THREE.ExtrudeGeometry(outer, {
          depth: 180,
          bevelEnabled: true,
          bevelSize: 0.18,
          bevelThickness: 0.18,
          bevelSegments: 2,
          steps: 1,
        });
        geo.rotateY(Math.PI / 2);
        geo.translate(localX - 90, 0, 0);
        const tunnel = new THREE.Mesh(geo, this.tunnelMat);
        tunnel.name = 'tunnel';
        tunnel.castShadow = true;
        tunnel.receiveShadow = true;
        chunk.root.add(tunnel);
        chunk.geometries.push(geo);
        for (let x = -75; x <= 75; x += 30) {
          const lamp = this.addBox(chunk, 0.8, 0.25, 0.08, localX + x, 5.5, -8.82, this.windowMat);
          chunk.lights.push(lamp);
        }
        continue;
      }
      if (p.kind === 'pole') {
        this.addBox(chunk, 0.18, 7.4, 0.18, localX, p.y + 3.7, p.z, this.darkWood);
        this.addBox(chunk, 2.2, 0.12, 0.16, localX, p.y + 6.6, p.z, this.darkWood);
        const points: THREE.Vector3[] = [];
        for (let i = 0; i <= 12; i++) {
          const x = p.x + (i * 90) / 12;
          const y =
            THREE.MathUtils.lerp(p.y, groundHeight(p.x + 90, p.z, this.seed), i / 12) +
            6.6 -
            Math.sin((i / 12) * Math.PI) * 0.7;
          points.push(new THREE.Vector3(x - chunk.index * CHUNK_SIZE, y, p.z));
        }
        const wireGeo = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(points),
          16,
          0.015,
          3,
          false,
        );
        chunk.root.add(new THREE.Mesh(wireGeo, this.darkWood));
        chunk.geometries.push(wireGeo);
        continue;
      }
      if (p.kind === 'station') {
        this.addBox(chunk, 29, 0.7, 10, localX, p.y + 0.05, p.z, this.foundationMat);
        this.addBox(chunk, 26, 0.28, 8, localX, p.y + 4.8, p.z, this.darkWood);
        this.addBox(chunk, 17, 3.4, 0.25, localX, p.y + 2, p.z - 3.6, this.buildingMat);
        for (const x of [-12, -6, 6, 12])
          this.addBox(chunk, 0.19, 4.7, 0.19, localX + x, p.y + 2.7, p.z + 3, this.darkWood);
        for (const x of [-7, 7]) {
          this.addBox(chunk, 3.7, 0.16, 0.75, localX + x, p.y + 1.15, p.z, this.darkWood);
          this.addBox(chunk, 3.7, 0.65, 0.13, localX + x, p.y + 1.6, p.z - 0.4, this.darkWood);
          for (const dx of [-1.5, 1.5])
            this.addBox(chunk, 0.12, 0.9, 0.12, localX + x + dx, p.y + 0.7, p.z, this.darkWood);
        }
        put(
          'roof',
          root
            .clone()
            .multiply(matrix(0, 4.65, 0, 1, Math.PI / 2))
            .multiply(new THREE.Matrix4().makeScale(1.5, 0.65, 2.7)),
        );
        continue;
      }
      if (p.kind === 'bridge') {
        const leftY = groundHeight(p.x - 25, p.z, this.seed),
          rightY = groundHeight(p.x + 25, p.z, this.seed),
          deckY = Math.max(leftY, rightY) + 1;
        this.addBox(chunk, 34, 0.65, 6.2, localX, deckY - 0.35, p.z, this.foundationMat);
        for (const z of [-3.1, 3.1]) {
          this.addBox(chunk, 34, 0.8, 0.34, localX, deckY + 0.45, p.z + z, this.foundationMat);
          for (const x of [-13, 13])
            this.addBox(
              chunk,
              1.4,
              deckY + 3,
              1.5,
              localX + x,
              (deckY - 3) / 2,
              p.z + z * 0.75,
              this.foundationMat,
            );
        }
        for (const side of [-1, 1]) {
          const approach = new THREE.PlaneGeometry(12, 6.2, 8, 1);
          approach.rotateX(-Math.PI / 2);
          approach.translate(localX + side * 23, 0, p.z);
          const pos = approach.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const wx = pos.getX(i) + chunk.index * CHUNK_SIZE,
              zz = pos.getZ(i),
              t = Math.max(0, Math.min(1, (Math.abs(wx - p.x) - 17) / 12));
            pos.setY(i, THREE.MathUtils.lerp(deckY, groundHeight(wx, zz, this.seed) + 0.04, t));
          }
          approach.computeVertexNormals();
          chunk.root.add(new THREE.Mesh(approach, this.buildingMat));
          chunk.geometries.push(approach);
        }
        continue;
      }
      const foundation = this.addBox(
        chunk,
        5,
        2,
        8.8,
        localX,
        p.y - 0.55,
        p.z,
        this.foundationMat,
        p.rotation,
      );
      foundation.name = 'grounded foundation';
      if (p.kind === 'windmill') {
        const bodyGeo = new THREE.CylinderGeometry(1.7, 2.8, 10, 14);
        const body = new THREE.Mesh(bodyGeo, this.buildingMat);
        body.position.set(localX, p.y + 4.5, p.z);
        chunk.root.add(body);
        chunk.geometries.push(bodyGeo);
        for (const height of [2.8, 6.0]) {
          const pane = this.addBox(
            chunk,
            0.65,
            1.1,
            0.08,
            localX,
            p.y + height,
            p.z + 2.2,
            this.windowMat,
          );
          chunk.lights.push(pane);
        }
        this.addBox(chunk, 1.1, 2.1, 0.12, localX, p.y + 0.85, p.z + 2.75, this.darkWood);
        const roofGeo = new THREE.ConeGeometry(2.2, 3.5, 24);
        const roof = new THREE.Mesh(roofGeo, this.darkWood);
        roof.position.set(localX, p.y + 11, p.z);
        chunk.root.add(roof);
        chunk.geometries.push(roofGeo);
        const blades = new THREE.Group();
        blades.position.set(localX, p.y + 8, p.z + 2.6);
        for (let i = 0; i < 4; i++) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.4, 0.12), this.darkWood);
          arm.geometry.translate(0, 2.7, 0);
          arm.rotation.z = (i * Math.PI) / 2;
          blades.add(arm);
          chunk.geometries.push(arm.geometry);
          const sail = new THREE.Mesh(new THREE.BoxGeometry(1.0, 3.8, 0.08), this.buildingMat);
          sail.geometry.translate(0.45, 3.0, 0);
          sail.rotation.z = (i * Math.PI) / 2;
          blades.add(sail);
          chunk.geometries.push(sail.geometry);
        }
        chunk.root.add(blades);
        chunk.blades.push(blades);
        continue;
      }
      place('roof', 0, 3.15, 0);

      for (const z of [-4, 4])
        for (const x of [-1, 1])
          place(z === 4 && x === 1 ? 'door-wall' : 'window-wall', x, 0, z, z < 0 ? Math.PI : 0);
      for (const x of [-2, 2])
        for (const z of [-3, -1, 1, 3]) place('wall', x, 0, z, x < 0 ? -Math.PI / 2 : Math.PI / 2);
      place('chimney', 1.2, 4.0, -1.8, 0, 0.85);
      const doorGeo = new THREE.BoxGeometry(
        p.kind === 'barn' ? 3.0 : 0.82,
        p.kind === 'barn' ? 2.6 : 2.05,
        0.09,
      );
      doorGeo.applyMatrix4(
        root
          .clone()
          .multiply(matrix(p.kind === 'barn' ? 0 : 1, p.kind === 'barn' ? 1.3 : 1.025, 4.2)),
      );
      const door = new THREE.Mesh(doorGeo, this.darkWood);
      chunk.root.add(door);
      chunk.geometries.push(doorGeo);
      if (p.kind === 'barn') {
        for (const sign of [-1, 1]) {
          const brace = new THREE.BoxGeometry(0.09, 2.9, 0.055);
          const local = new THREE.Matrix4().makeRotationZ(sign * -0.52);
          local.setPosition(sign * 0.72, 1.32, 4.27);
          brace.applyMatrix4(root.clone().multiply(local));
          chunk.root.add(new THREE.Mesh(brace, this.buildingMat));
          chunk.geometries.push(brace);
        }
      }

      if (p.kind === 'barn') place('barrel', 3.2, 0, 2.8);
      const groundLocal = (x: number, z: number) => {
        const pt = new THREE.Vector3(x, 0, z).applyMatrix4(root);
        return groundHeight(pt.x + chunk.index * CHUNK_SIZE, pt.z, this.seed) - p.y;
      };
      for (const x of [-4, -2, 0, 2, 4])
        for (const z of [-6, 6]) if (z < 0 || x !== 0) place('fence', x, groundLocal(x, z), z);
      for (const x of [-5, 5])
        for (const z of [-5, -3, -1, 1, 3, 5]) place('fence', x, groundLocal(x, z), z, Math.PI / 2);
      for (const x of [-3.5, 3.5])
        for (const z of [-4, -2, 0, 2, 4])
          place(
            'flowers',
            x,
            groundLocal(x, z),
            z,
            hash(Math.floor(p.x + x), z, this.seed) * 6,
            0.7,
          );
      const pathGeo = new THREE.PlaneGeometry(1.2, 3, 1, 6);
      pathGeo.rotateX(-Math.PI / 2);
      pathGeo.translate(1, 0, 5.6);
      const pathPos = pathGeo.attributes.position;
      for (let i = 0; i < pathPos.count; i++) {
        const pt = new THREE.Vector3(pathPos.getX(i), 0, pathPos.getZ(i)).applyMatrix4(root);
        pathPos.setXYZ(
          i,
          pt.x,
          groundHeight(pt.x + chunk.index * CHUNK_SIZE, pt.z, this.seed) + 0.035,
          pt.z,
        );
      }
      pathGeo.computeVertexNormals();
      const path = new THREE.Mesh(pathGeo, this.buildingMat);
      path.receiveShadow = true;
      chunk.root.add(path);
      chunk.geometries.push(pathGeo);

      // Panes close the authored window openings and become warm at dusk.
      for (const side of [-1, 1]) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 1.12), this.windowMat);
        const loc = new THREE.Vector3(-1, 1.65, side * 4.22).applyMatrix4(root);
        pane.position.copy(loc);
        pane.rotation.y = p.rotation + (side === 1 ? 0 : Math.PI);
        chunk.root.add(pane);
        chunk.lights.push(pane);
        chunk.geometries.push(pane.geometry);
      }
      const smokeOrigin = new THREE.Vector3(1.2, 7.0, -1.8).applyMatrix4(root);
      const smokePositions = new Float32Array(12 * 3);
      for (let i = 0; i < 12; i++) {
        smokePositions[i * 3] = smokeOrigin.x;
        smokePositions[i * 3 + 1] = smokeOrigin.y + i * 0.55;
        smokePositions[i * 3 + 2] = smokeOrigin.z;
      }
      const smoke = new THREE.Points(
        new THREE.BufferGeometry().setAttribute(
          'position',
          new THREE.BufferAttribute(smokePositions, 3),
        ),
        this.smokeMat,
      );
      smoke.userData.origin = smokeOrigin;
      chunk.root.add(smoke);
      chunk.smoke.push(smoke);
      chunk.geometries.push(smoke.geometry);
    }
  }
  private meadowGrass(chunk: Chunk) {
    const index = chunk.index,
      start = index * CHUNK_SIZE,
      vertices: number[] = [],
      colors: number[] = [],
      bends: number[] = [];
    const color = new THREE.Color();
    const count = 18000;
    const blockers = chunk.blockers.filter((p) =>
      [
        'house',
        'barn',
        'windmill',
        'station',
        'bridge',
        'pole',
        'tunnel',
        'rock',
        'cow',
        'deer',
      ].includes(p.kind),
    );
    for (let i = 0; i < count; i++) {
      const x = hash(i, 21, index + this.seed) * CHUNK_SIZE,
        z = -20 - hash(i, 22, index + this.seed) * 135,
        wx = start + x;
      if (isWater(wx, z, this.seed) || isCropField(wx, z)) continue;
      if (
        blockers.some(
          (p) =>
            wx > p.bounds.minX - 0.2 &&
            wx < p.bounds.maxX + 0.2 &&
            z > p.bounds.minZ - 0.2 &&
            z < p.bounds.maxZ + 0.2,
        )
      )
        continue;
      const y = groundHeight(wx, z, this.seed),
        r = hash(i, 23, index + this.seed),
        height = 0.22 + r * 0.37,
        width = 0.032 + r * 0.035,
        angle = hash(i, 24, this.seed) * Math.PI * 2;
      const dx = Math.cos(angle) * width,
        dz = Math.sin(angle) * width,
        bend = 0.12 * Math.sin(angle);
      color.set('#718c4e').lerp(new THREE.Color('#8f9f5c'), r);
      vertices.push(
        x - dx,
        y - 0.03,
        z - dz,
        x + dx,
        y - 0.03,
        z + dz,
        x + bend,
        y + height,
        z + 0.06,
      );
      for (let j = 0; j < 3; j++) {
        const shade = j === 2 ? 0.98 : 0.74;
        colors.push(color.r * shade, color.g * shade, color.b * shade);
        bends.push(j === 2 ? 1 : 0);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('bend', new THREE.Float32BufferAttribute(bends, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      side: THREE.DoubleSide,
      emissive: '#678344',
      emissiveIntensity: 0.22,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.timeUniform;
      shader.uniforms.uWind = this.windUniform;
      shader.vertexShader =
        'attribute float bend;uniform float uTime,uWind;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x+=sin(uTime*.8+position.x*.09+position.z*.11)*bend*uWind*.6;',
      );
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.userData.ownedMaterial = true;
    chunk.root.add(mesh);
    chunk.geometries.push(geo);
  }
  private crops(chunk: Chunk) {
    const start = chunk.index * CHUNK_SIZE;
    if (biomeWeight(start + 80, 'farmland') < 0.2) return;
    const vertices: number[] = [],
      colors: number[] = [],
      bends: number[] = [];
    const color = new THREE.Color();
    const add = (coords: number[], tip: boolean) => {
      vertices.push(...coords);
      color.set(tip ? '#b2a16a' : '#7c8c4d');
      for (let i = 0; i < 3; i++) {
        colors.push(color.r, color.g, color.b);
        bends.push(tip ? 1 : i === 2 ? 0.8 : 0);
      }
    };
    for (let x = 1; x < 160; x += 2.2)
      for (let z = -43; z > -104; z -= 2.4) {
        const wx = start + x;
        if (
          !isCropField(wx, z) ||
          isWater(wx, z, this.seed) ||
          chunk.blockers.some(
            (p) =>
              [
                'house',
                'barn',
                'windmill',
                'station',
                'bridge',
                'pole',
                'tunnel',
                'cow',
                'deer',
                'rock',
              ].includes(p.kind) &&
              wx > p.bounds.minX - 1 &&
              wx < p.bounds.maxX + 1 &&
              z > p.bounds.minZ - 1 &&
              z < p.bounds.maxZ + 1,
          )
        )
          continue;
        const corn = ((wx % 320) + 320) % 320 > 82;
        for (let j = 0; j < 3; j++) {
          const ox = x + (hash(Math.floor(wx), Math.floor(z + j), this.seed) - 0.5) * 1.5,
            oz = z + (hash(Math.floor(wx + j), Math.floor(z), this.seed + 2) - 0.5) * 1.5,
            y = groundHeight(start + ox, oz, this.seed);
          const height = (corn ? 1.65 : 0.8) + hash(j, Math.floor(wx + z), this.seed) * 0.3;
          if (corn) {
            for (const side of [-1, 1])
              for (const level of [0.35, 0.6, 0.8])
                add(
                  [
                    ox,
                    y + height * level,
                    oz,
                    ox + side * 0.28,
                    y + height * level + 0.13,
                    oz + 0.16,
                    ox + side * 0.62,
                    y + height * level - 0.1,
                    oz + 0.3,
                  ],
                  false,
                );
          }
          add([ox - 0.018, y, oz, ox + 0.018, y, oz, ox + 0.08, y + height, oz], false);
          add(
            [
              ox - 0.065 + 0.08,
              y + height - 0.05,
              oz,
              ox + 0.065 + 0.08,
              y + height - 0.05,
              oz,
              ox + 0.08,
              y + height + 0.25,
              oz,
            ],
            true,
          );
          add(
            [
              ox + 0.08,
              y + height - 0.05,
              oz - 0.065,
              ox + 0.08,
              y + height - 0.05,
              oz + 0.065,
              ox + 0.08,
              y + height + 0.25,
              oz,
            ],
            true,
          );
        }
      }
    if (!vertices.length) return;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setAttribute('bend', new THREE.Float32BufferAttribute(bends, 1));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      side: THREE.DoubleSide,
    });
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.timeUniform;
      shader.uniforms.uWind = this.windUniform;
      shader.vertexShader =
        'uniform float uTime,uWind;attribute float bend;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\ntransformed.x+=sin(uTime*.7+position.x*.08+position.z*.08)*bend*uWind;',
      );
    };
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.userData.ownedMaterial = true;
    chunk.root.add(mesh);
    chunk.geometries.push(geo);
  }

  private plan(index: number) {
    let p = this.plans.get(index);
    if (!p) {
      p = generateChunk(index, this.seed);
      this.plans.set(index, p);
    }
    return p;
  }
  private build(index: number) {
    const chunk: Chunk = {
      index,
      root: new THREE.Group(),
      placements: this.plan(index),
      blockers: [...this.plan(index - 1), ...this.plan(index), ...this.plan(index + 1)],
      geometries: [],
      instances: [],
      mixers: [],
      animals: [],
      blades: [],
      smoke: [],
      lights: [],
      debug: new THREE.Group(),
    };
    this.terrain(index, chunk);
    this.meadowGrass(chunk);
    const batches = new Map<AssetKey, THREE.Matrix4[]>();
    this.structures(chunk, batches);
    this.crops(chunk);
    for (const p of chunk.placements) {
      if (['house', 'barn', 'windmill', 'station', 'bridge', 'pole', 'tunnel'].includes(p.kind))
        continue;
      if (p.kind === 'cow' || p.kind === 'deer') {
        const gltf = this.library.get(p.kind);
        const animal = cloneSkeleton(gltf.scene);
        const norm = this.library.normalization(p.kind, FOOTPRINTS[p.kind][2]);
        animal.applyMatrix4(norm);
        const root = new THREE.Group();
        root.add(animal);
        root.position.set(p.x - index * CHUNK_SIZE, p.y, p.z);
        root.rotation.y = p.rotation;
        root.scale.setScalar(p.scale);
        const mixer = new THREE.AnimationMixer(animal);
        const clip =
          gltf.animations.find((a) => /eating/i.test(a.name)) ??
          gltf.animations.find((a) => /idle/i.test(a.name));
        if (clip) {
          mixer.clipAction(clip).play();
          mixer.setTime(hash(index, Math.floor(p.x), this.seed) * clip.duration);
        }
        chunk.mixers.push(mixer);
        chunk.animals.push({
          root,
          placement: p,
          phase: hash(index, Math.floor(p.x), this.seed) * 20,
        });
        chunk.root.add(root);
        continue;
      }
      const key = p.kind as AssetKey;
      let groundedY = p.y;
      if (p.kind === 'rock') {
        const world = matrix(p.x, p.y, p.z, p.scale, p.rotation).multiply(
          this.library.normalization(key),
        );
        let clearance = Infinity;
        const v = new THREE.Vector3();
        this.library.get(key).scene.traverse((node) => {
          if (node instanceof THREE.Mesh) {
            const transformed = world.clone().multiply(node.matrixWorld),
              positions = node.geometry.attributes.position;
            for (let k = 0; k < positions.count; k++) {
              v.fromBufferAttribute(positions, k).applyMatrix4(transformed);
              clearance = Math.min(clearance, v.y - groundHeight(v.x, v.z, this.seed));
            }
          }
        });
        if (Number.isFinite(clearance)) groundedY -= clearance + 0.06;
      }
      const list = batches.get(key) ?? [];
      list.push(matrix(p.x - index * CHUNK_SIZE, groundedY, p.z, p.scale, p.rotation));
      batches.set(key, list);
    }
    for (const [key, matrices] of batches) {
      const height =
        key === 'roof'
          ? 4.229
          : key === 'chimney'
            ? 3.178
            : key.includes('wall')
              ? 3.125
              : key === 'barrel'
                ? 0.898
                : key === 'fence'
                  ? 0.838
                  : undefined;
      const group = this.library.instance(key, matrices, height);
      chunk.root.add(group);
      group.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) chunk.instances.push(o);
      });
    }
    chunk.root.add(chunk.debug);
    this.group.add(chunk.root);
    this.chunks.set(index, chunk);
    return chunk;
  }
  update(
    position: number,
    seed: number,
    elapsed: number,
    dt: number,
    p: Preferences,
    night: number,
    rain: number,
    debug: boolean,
  ) {
    if (seed !== this.seed) {
      for (const c of this.chunks.values()) this.disposeChunk(c);
      this.chunks.clear();
      this.plans.clear();
      this.seed = seed;
    }
    this.timeUniform.value = elapsed;
    this.originUniform.value = position;
    this.windUniform.value = p.reducedMotion ? 0 : 0.12 + rain * 0.1;
    const center = Math.floor(position / CHUNK_SIZE);
    const radius = p.quality === 'low' ? 2 : 3;
    for (const index of this.plans.keys())
      if (Math.abs(index - center) > radius + 2) this.plans.delete(index);
    for (const [index, chunk] of this.chunks)
      if (Math.abs(index - center) > radius) {
        this.disposeChunk(chunk);
        this.chunks.delete(index);
      }
    for (let index = center - radius; index <= center + radius; index++) {
      const chunk = this.chunks.get(index) ?? this.build(index);
      chunk.root.position.x = index * CHUNK_SIZE - position;
      for (const m of chunk.mixers) m.update(p.reducedMotion ? 0 : dt * 0.48);
      chunk.animals.forEach((a) => {
        const step = p.reducedMotion ? 0 : Math.sin(elapsed * 0.045 + a.phase) * 0.65;
        a.root.position.x = a.placement.x - index * CHUNK_SIZE + step;
        a.root.position.y = groundHeight(a.placement.x + step, a.placement.z, this.seed);
      });
      chunk.blades.forEach((b) => {
        if (!p.reducedMotion) b.rotation.z += dt * (0.12 + rain * 0.05);
      });
      for (const smoke of chunk.smoke) {
        const origin = smoke.userData.origin as THREE.Vector3;
        const pos = smoke.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const age = (i / pos.count + elapsed * 0.04) % 1;
          pos.setXYZ(
            i,
            origin.x + age * age * 2.5,
            origin.y + age * 8,
            origin.z + Math.sin(i + elapsed * 0.2) * age * 0.5,
          );
        }
        pos.needsUpdate = true;
      }
      if (debug && chunk.debug.children.length === 0) {
        for (const item of chunk.placements.filter(
          (a) => !['grass', 'flowers', 'fern'].includes(a.kind),
        )) {
          const b = item.bounds;
          const geo = new THREE.EdgesGeometry(
            new THREE.BoxGeometry(b.maxX - b.minX, FOOTPRINTS[item.kind][2], b.maxZ - b.minZ),
          );
          const box = new THREE.LineSegments(geo, this.debugMat);
          box.position.set(
            item.x - index * CHUNK_SIZE,
            item.y + FOOTPRINTS[item.kind][2] / 2,
            item.z,
          );
          chunk.debug.add(box);
          chunk.geometries.push(geo);
        }
      }
      chunk.debug.visible = debug;
    }
    this.windowMat.emissiveIntensity = night * 1.5;
    this.groundMat.roughness = 0.98 - rain * 0.17;
    this.waterMat.color.set('#729c9d').lerp(new THREE.Color('#526477'), night * 0.4);
    this.waterMat.roughness = 0.3 + rain * 0.2;
    // Encounters use seeded route blocks. The same route never changes with timer actions.
    const block = Math.floor(position / 2000),
      encounter = block * 2000 + 760 + hash(block, 40, seed) * 540;
    const relative = position - encounter;
    this.train.visible = Math.abs(relative) < 220 && hash(block, 41, seed) > 0.28;
    this.train.position.set(-relative * 2.9, 0, -17);
    this.train.scale.setScalar(1);
    for (let i = 0; i < 9; i++) {
      const phase = elapsed * 0.11 + i * 0.4;
      const birdBlock = Math.floor(position / 1700),
        birdAt = birdBlock * 1700 + 350 + hash(birdBlock, 43, seed) * 800;
      transform.position.set(
        (birdAt - position) * 1.6 + i * 2.5,
        27 + Math.sin(phase) * 1.2,
        -100 - i * 2,
      );
      transform.rotation.set(0.1, 0, Math.sin(elapsed * 3 + i) * 0.12);
      transform.scale.setScalar(0.7);
      transform.updateMatrix();
      this.birds.setMatrixAt(i, transform.matrix);
    }
    this.birds.instanceMatrix.needsUpdate = true;
    const birdBlock = Math.floor(position / 1700),
      birdAt = birdBlock * 1700 + 350 + hash(birdBlock, 43, seed) * 800;
    this.birds.visible =
      !p.reducedMotion && rain < 0.7 && night < 0.7 && Math.abs(birdAt - position) < 160;
  }
  private makeTrain() {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: '#65786c', roughness: 0.8 }),
      roofMat = new THREE.MeshStandardMaterial({ color: '#6d7066', roughness: 0.8 }),
      window = new THREE.MeshStandardMaterial({ color: '#a8c4bb', roughness: 0.25 });
    this.trainMaterials.push(mat, roofMat, window);
    for (let i = 0; i < 5; i++) {
      const car = new THREE.Mesh(new RoundedBoxGeometry(17, 3.5, 3, 3, 0.35), mat);
      car.position.set(i * 18.2, 2.5, 0);
      group.add(car);
      const roof = new THREE.Mesh(new RoundedBoxGeometry(17.2, 0.5, 3.2, 3, 0.24), roofMat);
      roof.position.set(i * 18.2, 4.3, 0);
      group.add(roof);
      for (let j = 0; j < 7; j++) {
        const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.4), window);
        pane.position.set(i * 18.2 - 6 + j * 2, 3, 1.52);
        group.add(pane);
      }
      for (const x of [-5, 5]) {
        const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 3.1, 12), roofMat);
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(i * 18.2 + x, 0.6, 0);
        group.add(wheel);
      }
    }
    return group;
  }
  private disposeChunk(chunk: Chunk) {
    chunk.root.removeFromParent();
    chunk.geometries.forEach((g) => g.dispose());
    chunk.instances.forEach((i) => i.dispose());
    chunk.mixers.forEach((m) => {
      m.stopAllAction();
      m.uncacheRoot(m.getRoot());
    });
    const skeletons = new Set<THREE.Skeleton>();
    chunk.animals.forEach((a) =>
      a.root.traverse((o) => {
        if (o instanceof THREE.SkinnedMesh) skeletons.add(o.skeleton);
      }),
    );
    skeletons.forEach((s) => s.dispose());
    chunk.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.userData.ownedMaterial)
        (o.material as THREE.Material).dispose();
    });
  }
  stats() {
    return {
      chunks: this.chunks.size,
      placements: [...this.chunks.values()].reduce((s, c) => s + c.placements.length, 0),
      biome: regionAt(this.originUniform.value),
    };
  }
  dispose() {
    for (const c of this.chunks.values()) this.disposeChunk(c);
    this.chunks.clear();
    this.plans.clear();
    this.group.removeFromParent();
    this.train.removeFromParent();
    this.birds.removeFromParent();
    this.train.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
    this.trainMaterials.forEach((m) => m.dispose());
    this.birdGeo.dispose();
    (this.birds.material as THREE.Material).dispose();
    this.birds.dispose();
    for (const mat of [
      this.groundMat,
      this.mountainMat,
      this.waterMat,
      this.buildingMat,
      this.foundationMat,
      this.windowMat,
      this.darkWood,
      this.tunnelMat,
      this.smokeMat,
      this.debugMat,
    ])
      mat.dispose();
  }
}
