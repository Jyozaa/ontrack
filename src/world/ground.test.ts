import { describe, it, expect } from 'vitest';
import { Mesh, MeshBasicMaterial, PlaneGeometry, Raycaster, Vector3 } from 'three';
import {
  CHUNK_SIZE,
  TERRAIN_DEPTH,
  TERRAIN_X_SEGMENTS,
  TERRAIN_Z_SEGMENTS,
  terrainHeight,
  groundHeight,
  hash,
} from './generation';
describe('the rendered ground surface', () => {
  it('matches independent mesh raycasts including narrow riverbanks and triangle diagonals', () => {
    for (const chunk of [0, 1, 39]) {
      const geometry = new PlaneGeometry(
        CHUNK_SIZE,
        TERRAIN_DEPTH,
        TERRAIN_X_SEGMENTS,
        TERRAIN_Z_SEGMENTS,
      );
      geometry.rotateX(-Math.PI / 2);
      geometry.translate(chunk * CHUNK_SIZE + CHUNK_SIZE / 2, 0, -TERRAIN_DEPTH / 2 - 4);
      const pos = geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i), 42));
      geometry.computeVertexNormals();
      const material = new MeshBasicMaterial(),
        mesh = new Mesh(geometry, material);
      mesh.updateMatrixWorld();
      const ray = new Raycaster();
      for (let i = 0; i < 180; i++) {
        const x = chunk * CHUNK_SIZE + 0.001 + hash(i, 10, 42) * (CHUNK_SIZE - 0.002),
          z = -5 - hash(i, 11, 42) * 420;
        ray.set(new Vector3(x, 200, z), new Vector3(0, -1, 0));
        const hits = ray.intersectObject(mesh);
        expect(hits.length).toBeGreaterThan(0);
        expect(
          Math.abs(hits[0].point.y - groundHeight(x, z, 42)),
          JSON.stringify({
            chunk,
            x,
            z,
            actual: hits[0].point.y,
            expected: groundHeight(x, z, 42),
          }),
        ).toBeLessThan(0.0003);
      }
      geometry.dispose();
      material.dispose();
    }
  });
  it('has shared elevations across chunk ownership boundaries at the river and hills', () => {
    for (let chunk = -1; chunk < 50; chunk++)
      for (const z of [-10, -35, -90, -200, -330])
        expect(
          Math.abs(
            groundHeight(chunk * CHUNK_SIZE - 0.000001, z) -
              groundHeight(chunk * CHUNK_SIZE + 0.000001, z),
          ),
        ).toBeLessThan(0.0001);
  });
});
