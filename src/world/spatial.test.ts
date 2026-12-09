import { describe, expect, it } from 'vitest';
import {
  Bone,
  Box3,
  BoxGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Raycaster,
  Scene,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { AssetLibrary, type AssetKey } from '../scene/assets';
import { Scenery } from '../scene/scenery';
import { preferences } from '../state/preferences';
import { ASSETS } from './catalog';
import {
  CHUNK_SIZE,
  WATER_LEVEL,
  FOOTPRINTS,
  SpatialHash,
  generateChunk,
  isWater,
  riverCenter,
  riverCycle,
  terrainHeight,
  transformedBounds,
  validatePlacements,
  type Placement,
} from './generation';

describe('independent placement geometry checks', () => {
  it('contains catalogue corners and sampled grazing poses at all rotations', () => {
    const keys = [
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
      'rock',
      'cow',
      'deer',
    ] as const;
    for (const kind of keys) {
      const entry = ASSETS[kind];
      const scale = FOOTPRINTS[kind][2] / entry.size[1];
      const bounds = [
        entry.bounds,
        ...('animationBounds' in entry ? Object.values(entry.animationBounds) : []),
      ];
      const cx = (entry.bounds.min[0] + entry.bounds.max[0]) / 2,
        cz = (entry.bounds.min[2] + entry.bounds.max[2]) / 2;
      for (const size of [0.72, 1, 1.22])
        for (let r = 0; r < Math.PI * 2; r += 0.17) {
          const reserve = transformedBounds(
            kind,
            0,
            -50,
            size,
            r,
            kind === 'cow' || kind === 'deer' ? 1.3 : 0,
          );
          const transform = new Matrix4()
            .makeRotationY(r)
            .multiply(new Matrix4().makeScale(scale * size, scale * size, scale * size));
          for (const b of bounds)
            for (const x of [b.min[0], b.max[0]])
              for (const z of [b.min[2], b.max[2]]) {
                const corner = new Vector3(x - cx, 0, z - cz).applyMatrix4(transform);
                expect(corner.x, `${kind} x`).toBeGreaterThanOrEqual(reserve.minX);
                expect(corner.x, `${kind} x`).toBeLessThanOrEqual(reserve.maxX);
                expect(corner.z - 50, `${kind} z`).toBeGreaterThanOrEqual(reserve.minZ);
                expect(corner.z - 50, `${kind} z`).toBeLessThanOrEqual(reserve.maxZ);
              }
        }
    }
  });
  it('finds collision queries spanning negative coordinates and cell corners once', () => {
    const h = new SpatialHash(16);
    const p: Placement = {
      id: 'boundary',
      kind: 'house',
      x: 0,
      y: 0,
      z: -32,
      scale: 1,
      rotation: 0,
      movement: 0,
      bounds: { minX: -17, maxX: 17, minZ: -49, maxZ: -15 },
    };
    h.add(p);
    expect(h.conflicts({ minX: -16, maxX: 16, minZ: -48, maxZ: -16 })).toEqual([p]);
    expect(h.conflicts({ minX: 17, maxX: 18, minZ: -49, maxZ: -15 })).toEqual([]);
  });
  it('rejects vegetation placed through a building, under water or in the railway', () => {
    const building =
      generateChunk(0, 42).find((p) => p.kind === 'windmill') ??
      generateChunk(-1, 42).find((p) => p.kind === 'windmill');
    expect(building).toBeDefined();
    const plant = (id: string, x: number, z: number): Placement => ({
      id,
      kind: 'grass',
      x,
      y: terrainHeight(x, z, 42),
      z,
      scale: 1,
      rotation: 0,
      movement: 0,
      bounds: transformedBounds('grass', x, z, 1, 0),
    });
    const plants = [
      plant('on railway', 0, -10),
      plant('inside windmill', building!.x, building!.z),
      plant('submerged', 4800, -120),
    ];
    expect(isWater(4800, -120)).toBe(true);
    expect(validatePlacements([building!, ...plants], 42).length).toBeGreaterThanOrEqual(3);
  });
});

// CPU-only scene geometry still uses the production normalisation, instancing,
// building assembly and procedural scenery. Catalogue-sized meshes avoid image
// decoding and WebGL dependencies while retaining authored dimensions/pivots.
function sceneFixture(seed: number, position: number, skinned = false) {
  const library = new AssetLibrary();
  for (const key of Object.keys(ASSETS) as AssetKey[]) {
    const entry = ASSETS[key];
    const scene = new Group();
    const geometry = new BoxGeometry(...entry.size);
    geometry.translate(
      ...(entry.bounds.min.map((n, i) => (n + entry.bounds.max[i]) / 2) as [
        number,
        number,
        number,
      ]),
    );
    if (skinned && (key === 'cow' || key === 'deer')) {
      const indices = new Uint16Array(geometry.attributes.position.count * 4),
        weights = new Float32Array(indices.length);
      for (let i = 0; i < weights.length; i += 4) weights[i] = 1;
      geometry.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4));
      geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
      const mesh = new SkinnedMesh(geometry, new MeshStandardMaterial()),
        bone = new Bone();
      mesh.add(bone);
      mesh.bind(new Skeleton([bone]));
      scene.add(mesh);
    } else scene.add(new Mesh(geometry, new MeshStandardMaterial()));
    scene.updateMatrixWorld(true);
    library.items.set(key, {
      scene,
      scenes: [scene],
      animations: [],
      cameras: [],
      asset: { version: '2.0' },
      userData: {},
    } as unknown as GLTF);
  }
  const scene = new Scene();
  const scenery = new Scenery(library, scene, seed);
  scenery.update(
    position,
    seed,
    3,
    0,
    { ...preferences.get(), quality: 'low', reducedMotion: false },
    0,
    0,
    false,
  );
  scene.updateMatrixWorld(true);
  return {
    scenery,
    library,
    scene,
    dispose: () => {
      scenery.dispose();
      library.dispose();
    },
  };
}
describe('rendered spatial reservations', () => {
  it('keeps actual procedural blade vertices outside neighbouring building and animal footprints', () => {
    const fixture = sceneFixture(1, 13 * CHUNK_SIZE);
    try {
      const chunk = fixture.scenery.chunks.get(13)!;
      const neighbours = [...generateChunk(12, 1), ...generateChunk(14, 1)].filter((p) =>
        ['house', 'barn', 'windmill', 'rock', 'cow', 'deer'].includes(p.kind),
      );
      expect(
        neighbours.some((p) => p.bounds.minX < 14 * CHUNK_SIZE && p.bounds.maxX > 14 * CHUNK_SIZE),
      ).toBe(true);
      const violations: string[] = [];
      chunk.root.traverse((object) => {
        if (!(object instanceof Mesh) || !object.geometry.hasAttribute('bend')) return;
        const positions = object.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const x = positions.getX(i) + 13 * CHUNK_SIZE,
            z = positions.getZ(i);
          for (const p of neighbours)
            if (x > p.bounds.minX && x < p.bounds.maxX && z > p.bounds.minZ && z < p.bounds.maxZ) {
              violations.push(`${p.id}: blade at ${x.toFixed(2)}, ${z.toFixed(2)}`);
              break;
            }
        }
      });
      expect(violations.slice(0, 8)).toEqual([]);
    } finally {
      fixture.dispose();
    }
  });
  it('keeps actual procedural blades clear of the adjacent train corridor', () => {
    const fixture = sceneFixture(42, 0);
    try {
      const violations: number[] = [];
      for (const chunk of fixture.scenery.chunks.values())
        chunk.root.traverse((object) => {
          if (!(object instanceof Mesh) || !object.geometry.hasAttribute('bend')) return;
          const positions = object.geometry.attributes.position;
          for (let i = 0; i < positions.count; i++)
            if (positions.getZ(i) > -18.6) violations.push(positions.getZ(i));
        });
      expect(violations.slice(0, 5)).toEqual([]);
    } finally {
      fixture.dispose();
    }
  });
  it('does not render lake water over accepted vegetation at a biome transition', () => {
    const fixture = sceneFixture(1, 27 * CHUNK_SIZE);
    try {
      const waters: Mesh[] = [];
      fixture.scene.traverse((object) => {
        if (
          object instanceof Mesh &&
          object.material instanceof MeshStandardMaterial &&
          object.material.transparent &&
          object.material.metalness > 0.1
        )
          waters.push(object);
      });
      expect(waters.length).toBeGreaterThan(0);
      const ray = new Raycaster();
      const submerged: string[] = [];
      for (const chunk of fixture.scenery.chunks.values())
        for (const p of chunk.placements) {
          ray.set(new Vector3(p.x - 27 * CHUNK_SIZE, 100, p.z), new Vector3(0, -1, 0));
          if (
            ray.intersectObjects(waters, false).some((hit) => {
              if (hit.point.y <= p.y + 0.1) return false;
              const mask = (hit.object as Mesh).geometry.getAttribute('lake');
              if (mask && hit.face && hit.barycoord) {
                const b = hit.barycoord,
                  f = hit.face;
                const lake = mask.getX(f.a) * b.x + mask.getX(f.b) * b.y + mask.getX(f.c) * b.z;
                if (lake < 0.04) return false;
              }
              return true;
            })
          )
            submerged.push(`${p.id}: ${p.kind} at ${p.x.toFixed(2)},${p.z.toFixed(2)}`);
        }
      expect(submerged.slice(0, 8)).toEqual([]);
    } finally {
      fixture.dispose();
    }
  });
  it('bounds resident chunks and releases cloned animal bone textures while retaining shared source meshes', () => {
    const fixture = sceneFixture(1, 1250, true);
    try {
      let textures = 0,
        disposed = 0,
        sharedGeometryDisposals = 0;
      fixture.library.get('cow').scene.traverse((object) => {
        if (object instanceof Mesh)
          object.geometry.addEventListener('dispose', () => sharedGeometryDisposals++);
      });
      for (const chunk of fixture.scenery.chunks.values())
        for (const animal of chunk.animals)
          animal.root.traverse((object) => {
            if (object instanceof SkinnedMesh) {
              object.skeleton.computeBoneTexture();
              textures++;
              object.skeleton.boneTexture!.addEventListener('dispose', () => disposed++);
            }
          });
      expect(textures).toBeGreaterThan(0);
      fixture.scenery.update(
        5250,
        1,
        60,
        0.016,
        { ...preferences.get(), quality: 'low' },
        0,
        0,
        false,
      );
      expect(fixture.scenery.chunks.size).toBe(5);
      expect(
        [...fixture.scenery.chunks.keys()].every(
          (index) => Math.abs(index - Math.floor(5250 / CHUNK_SIZE)) <= 2,
        ),
      ).toBe(true);
      expect(disposed).toBe(textures);
      expect(sharedGeometryDisposals).toBe(0);
    } finally {
      fixture.dispose();
    }
  });
  it('anchors chimney smoke to rotated building coordinates', () => {
    const fixture = sceneFixture(1, 13 * CHUNK_SIZE);
    try {
      let tested = 0;
      for (const chunk of fixture.scenery.chunks.values()) {
        const houses = chunk.placements.filter((p) => p.kind === 'house' || p.kind === 'barn');
        houses.forEach((p, i) => {
          const expected = new Vector3(1.2, 0, -1.8)
            .applyAxisAngle(new Vector3(0, 1, 0), p.rotation)
            .multiplyScalar(p.scale)
            .add(new Vector3(p.x - chunk.index * CHUNK_SIZE, p.y, p.z));
          const actual = chunk.smoke[i].userData.origin as Vector3;
          expect(Math.hypot(actual.x - expected.x, actual.z - expected.z), p.id).toBeLessThan(0.01);
          const chimneyTop = p.y + (4 + ASSETS.chimney.size[1] * 0.85) * p.scale;
          expect(actual.y - chimneyTop, p.id).toBeGreaterThanOrEqual(-0.05);
          expect(actual.y - chimneyTop, p.id).toBeLessThan(0.5);
          tested++;
        });
      }
      expect(tested).toBeGreaterThan(0);
    } finally {
      fixture.dispose();
    }
  });
});

describe('mountain route geometry', () => {
  it('occludes the carriage view inside the tunnel while leaving the approach clear', () => {
    for (const position of [6770, 6900]) {
      const fixture = sceneFixture(42, position);
      try {
        const tunnels: Mesh[] = [];
        fixture.scene.traverse((object) => {
          if (object instanceof Mesh && object.geometry.type === 'ExtrudeGeometry')
            tunnels.push(object);
        });
        expect(tunnels.length).toBeGreaterThan(0);
        const ray = new Raycaster(new Vector3(0, 6.5, 4), new Vector3(0, -0.3, -204).normalize());
        const hits = ray.intersectObjects(tunnels, false);
        if (position === 6770) expect(hits).toHaveLength(0);
        else {
          expect(hits.length).toBeGreaterThan(0);
          expect(hits[0].point.z).toBeLessThan(-7);
          expect(hits[0].point.z).toBeGreaterThan(-9.3);
          expect(hits[0].distance).toBeLessThan(14);
        }
      } finally {
        fixture.dispose();
      }
    }
  });
  it('faces the river surface upward along its full winding length', () => {
    const position = 6330,
      fixture = sceneFixture(42, position);
    try {
      const rivers: Mesh[] = [];
      fixture.scene.traverse((object) => {
        if (object instanceof Mesh && object.name === 'river') rivers.push(object);
      });
      expect(rivers).toHaveLength(1);
      for (const z of [-40, -100, -180, -310]) {
        const x = riverCenter(z, riverCycle(position)) - position;
        const ray = new Raycaster(new Vector3(x, 40, z), new Vector3(0, -1, 0));
        const hits = ray.intersectObjects(rivers, false);
        expect(hits.length, `river at z ${z}`).toBeGreaterThan(0);
        expect(hits[0].point.y).toBeCloseTo(WATER_LEVEL, 3);
        expect(hits[0].face!.normal.y).toBeGreaterThan(0.99);
        ray.set(new Vector3(x, -5, z), new Vector3(0, 1, 0));
        expect(ray.intersectObjects(rivers, false)).toHaveLength(0);
      }
    } finally {
      fixture.dispose();
    }
  });
  it('joins both bridge approaches to the deck and to the actual terrain', () => {
    const position = 6330,
      fixture = sceneFixture(42, position);
    try {
      const decks: Mesh[] = [],
        approaches: Mesh[] = [];
      fixture.scene.traverse((object) => {
        if (!(object instanceof Mesh)) return;
        const geometry = object.geometry;
        if (
          geometry instanceof BoxGeometry &&
          geometry.parameters.width === 34 &&
          geometry.parameters.height === 0.65
        )
          decks.push(object);
        if (
          geometry instanceof PlaneGeometry &&
          geometry.parameters.width === 12 &&
          geometry.parameters.height === 6.2
        )
          approaches.push(object);
      });
      expect(decks).toHaveLength(1);
      expect(approaches).toHaveLength(2);
      const deck = new Box3().setFromObject(decks[0]);
      for (const approach of approaches) {
        const edge = new Box3().setFromObject(approach);
        const left = edge.max.x <= deck.min.x + 0.01;
        const innerX = left ? edge.max.x : edge.min.x,
          outerX = left ? edge.min.x : edge.max.x;
        expect(innerX).toBeCloseTo(left ? deck.min.x : deck.max.x, 3);
        let inner = 0,
          outer = 0;
        const positions = approach.geometry.attributes.position;
        for (let i = 0; i < positions.count; i++) {
          const point = new Vector3()
            .fromBufferAttribute(positions, i)
            .applyMatrix4(approach.matrixWorld);
          if (Math.abs(point.x - innerX) < 0.01) {
            expect(Math.abs(point.y - deck.max.y)).toBeLessThan(0.06);
            inner++;
          }
          if (Math.abs(point.x - outerX) < 0.01) {
            expect(Math.abs(point.y - terrainHeight(point.x + position, point.z, 42))).toBeLessThan(
              0.06,
            );
            outer++;
          }
        }
        expect(inner).toBeGreaterThanOrEqual(2);
        expect(outer).toBeGreaterThanOrEqual(2);
      }
    } finally {
      fixture.dispose();
    }
  });
});
