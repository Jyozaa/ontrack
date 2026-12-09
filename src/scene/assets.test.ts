import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Bone,
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Texture,
} from 'three';
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js';
const loader = vi.hoisted(() => ({ loadAsync: vi.fn() }));
vi.mock('three/addons/loaders/GLTFLoader.js', () => ({
  GLTFLoader: class {
    loadAsync = loader.loadAsync;
  },
}));
import { AssetLibrary } from './assets';
import { ASSETS } from '../world/catalog';
function model() {
  const scene = new Group(),
    geometry = new BoxGeometry(),
    image = { close: vi.fn() },
    texture = new Texture(image as unknown as TexImageSource),
    material = new MeshStandardMaterial({ map: texture, normalMap: texture });
  const mesh = new SkinnedMesh(geometry, material),
    bone = new Bone();
  mesh.add(bone);
  mesh.bind(new Skeleton([bone]));
  mesh.skeleton.computeBoneTexture();
  scene.add(mesh, new Mesh(geometry, material));
  const disposed = { geometry: vi.fn(), material: vi.fn(), texture: vi.fn(), boneTexture: vi.fn() };
  geometry.addEventListener('dispose', disposed.geometry);
  material.addEventListener('dispose', disposed.material);
  texture.addEventListener('dispose', disposed.texture);
  mesh.skeleton.boneTexture!.addEventListener('dispose', disposed.boneTexture);
  const gltf = {
    scene,
    scenes: [scene],
    animations: [],
    cameras: [],
    asset: { version: '2.0' },
    userData: {},
  } as unknown as GLTF;
  return { gltf, image, disposed };
}
describe('asset loading lifecycle', () => {
  beforeEach(() => {
    loader.loadAsync.mockReset();
  });
  it('deduplicates shared geometry, maps and bitmap disposal across primitives', async () => {
    const fixture = model();
    loader.loadAsync.mockResolvedValue(fixture.gltf);
    const library = new AssetLibrary();
    await library.load(() => {});
    expect(library.items.size).toBe(Object.keys(ASSETS).length);
    library.dispose();
    library.dispose();
    for (const spy of Object.values(fixture.disposed)) expect(spy).toHaveBeenCalledTimes(1);
    expect(fixture.image.close).toHaveBeenCalledTimes(1);
    expect(library.items.size).toBe(0);
  });
  it('disposes late model completions after the engine was closed without progress callbacks', async () => {
    const pending: { resolve: (gltf: GLTF) => void }[] = [];
    loader.loadAsync.mockImplementation(
      () => new Promise<GLTF>((resolve) => pending.push({ resolve })),
    );
    const library = new AssetLibrary(),
      progress = vi.fn();
    const loading = library.load(progress);
    library.dispose();
    const fixtures = pending.map(() => model());
    pending.forEach((entry, index) => entry.resolve(fixtures[index].gltf));
    await loading;
    expect(library.items.size).toBe(0);
    expect(progress).not.toHaveBeenCalled();
    for (const fixture of fixtures) {
      expect(fixture.image.close).toHaveBeenCalledTimes(1);
      expect(fixture.disposed.boneTexture).toHaveBeenCalledTimes(1);
      expect(fixture.disposed.geometry).toHaveBeenCalledTimes(1);
    }
    await expect(library.load(progress)).rejects.toThrow('closed');
  });
  it('releases already loaded and late assets when one request fails', async () => {
    const early = model(),
      late = model();
    let resolveLate!: (gltf: GLTF) => void;
    loader.loadAsync
      .mockResolvedValue(early.gltf)
      .mockImplementationOnce(() => Promise.reject(Error('Missing model')))
      .mockImplementationOnce(
        () =>
          new Promise<GLTF>((resolve) => {
            resolveLate = resolve;
          }),
      );
    const library = new AssetLibrary();
    const loading = library.load(() => {});
    await expect(loading).rejects.toThrow('Missing model');
    resolveLate(late.gltf);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(library.items.size).toBe(0);
    expect(early.image.close).toHaveBeenCalledTimes(1);
    expect(late.image.close).toHaveBeenCalledTimes(1);
  });
});
