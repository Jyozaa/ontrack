import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { ASSETS } from '../world/catalog';
import { FOOTPRINTS, type Kind } from '../world/generation';
export type AssetKey = keyof typeof ASSETS;
// One disposal pass deduplicates meshes and maps shared by glTF primitives.
function disposeAssets(gltfs: Iterable<GLTF>) {
  const geometries = new Set<THREE.BufferGeometry>(),
    materials = new Set<THREE.Material>(),
    textures = new Set<THREE.Texture>(),
    skeletons = new Set<THREE.Skeleton>(),
    images = new Set<object>();
  for (const gltf of gltfs)
    gltf.scene.traverse((node) => {
      if (node instanceof THREE.SkinnedMesh) skeletons.add(node.skeleton);
      if (node instanceof THREE.Mesh) {
        geometries.add(node.geometry);
        for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
          materials.add(material);
          for (const value of Object.values(material))
            if (value instanceof THREE.Texture) textures.add(value);
        }
      }
    });
  skeletons.forEach((skeleton) => skeleton.dispose());
  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
  const closeImage = (image: unknown) => {
    if (!image || typeof image !== 'object' || images.has(image)) return;
    images.add(image);
    if ('close' in image && typeof image.close === 'function') image.close();
  };
  textures.forEach((texture) => {
    texture.dispose();
    const image: unknown = texture.source.data;
    if (Array.isArray(image)) image.forEach(closeImage);
    else closeImage(image);
  });
}
export class AssetLibrary {
  readonly items = new Map<AssetKey, GLTF>();
  private loader = new GLTFLoader();
  private disposed = false;
  async load(onProgress: (progress: number) => void) {
    if (this.disposed) throw Error('This scenery library has been closed.');
    const keys = Object.keys(ASSETS) as AssetKey[];
    let completed = 0;
    try {
      await Promise.all(
        keys.map(async (key) => {
          const gltf = await this.loader.loadAsync(
            `${import.meta.env.BASE_URL}${ASSETS[key].url.replace(/^\//, '')}`,
          );
          if (this.disposed) {
            disposeAssets([gltf]);
            return;
          }
          gltf.scene.updateMatrixWorld(true);
          gltf.scene.traverse((node) => {
            if (node instanceof THREE.Mesh) {
              node.castShadow = true;
              node.receiveShadow = true;
              const materials = Array.isArray(node.material) ? node.material : [node.material];
              for (const m of materials)
                if (m instanceof THREE.MeshStandardMaterial) {
                  m.roughness = Math.max(0.82, m.roughness);
                  m.metalness = 0;
                  if (m.normalScale)
                    m.normalScale.set(
                      /Leaves/.test(m.name) ? 0.12 : 0.3,
                      /Leaves/.test(m.name) ? 0.12 : 0.3,
                    );
                  if (/Leaves/.test(m.name)) {
                    m.emissive.set('#5a713f');
                    m.emissiveIntensity = 0.1;
                  }
                }
            }
          });
          this.items.set(key, gltf);
          onProgress(++completed / keys.length);
        }),
      );
    } catch (error) {
      this.dispose();
      throw error;
    }
  }
  get(key: AssetKey) {
    const value = this.items.get(key);
    if (!value) throw Error(`The ${key} model could not be loaded.`);
    return value;
  }
  normalization(key: AssetKey, desiredHeight?: number) {
    const entry = ASSETS[key];
    const h = desiredHeight ?? FOOTPRINTS[key as Kind]?.[2] ?? entry.size[1];
    const scale = h / entry.size[1];
    const min = entry.bounds.min,
      max = entry.bounds.max;
    return new THREE.Matrix4()
      .makeScale(scale, scale, scale)
      .multiply(
        new THREE.Matrix4().makeTranslation(
          -(min[0] + max[0]) / 2,
          -min[1],
          -(min[2] + max[2]) / 2,
        ),
      );
  }
  // glTF mesh primitives remain separate material groups. Instances share their geometry and maps.
  instance(key: AssetKey, transforms: THREE.Matrix4[], desiredHeight?: number) {
    const group = new THREE.Group();
    const original = this.get(key).scene;
    const norm = this.normalization(key, desiredHeight);
    original.traverse((node) => {
      if (node instanceof THREE.Mesh && !(node instanceof THREE.SkinnedMesh)) {
        const mesh = new THREE.InstancedMesh(node.geometry, node.material, transforms.length);
        mesh.castShadow = !['grass', 'flowers', 'fern'].includes(key);
        mesh.receiveShadow = true;
        const matrix = new THREE.Matrix4();
        transforms.forEach((t, i) =>
          mesh.setMatrixAt(i, matrix.copy(t).multiply(norm).multiply(node.matrixWorld)),
        );
        mesh.computeBoundingBox();
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
    });
    return group;
  }
  dispose() {
    this.disposed = true;
    disposeAssets(this.items.values());
    this.items.clear();
  }
}
