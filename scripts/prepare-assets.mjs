import { NodeIO } from '@gltf-transform/core';
import { dedup, prune, weld } from '@gltf-transform/functions';
import sharp from 'sharp';
import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AnimationMixer, Box3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const nature = 'Stylized Nature MegaKit[Standard]/glTF';
const village = 'Medieval Village MegaKit[Standard]/glTF';
const props = 'Fantasy Props MegaKit[Standard]/Exports/glTF';
const animals = 'Ultimate Animated Animals - July 2021/glTF';
export const selections = [
  ['tree-1', nature, 'CommonTree_1'],
  ['tree-2', nature, 'CommonTree_2'],
  ['tree-3', nature, 'CommonTree_3'],
  ['tree-5', nature, 'CommonTree_5'],
  ['pine-1', nature, 'Pine_1'],
  ['pine-2', nature, 'Pine_2'],
  ['bush', nature, 'Bush_Common'],
  ['grass', nature, 'Grass_Common_Short'],
  ['flowers', nature, 'Flower_3_Group'],
  ['fern', nature, 'Fern_1'],
  ['rock', nature, 'Rock_Medium_1'],
  ['roof', village, 'Roof_RoundTiles_4x8'],
  ['wall', village, 'Wall_Plaster_Straight'],
  ['window-wall', village, 'Wall_Plaster_Window_Wide_Flat'],
  ['door-wall', village, 'Wall_Plaster_Door_Flat'],
  ['chimney', village, 'Prop_Chimney'],
  ['fence', village, 'Prop_WoodenFence_Single'],
  ['barrel', props, 'Barrel'],
  ['cow', animals, 'Cow'],
  ['deer', animals, 'Deer'],
];

const io = new NodeIO();

async function measureAnimation(path) {
  const data = await readFile(path);
  const gltf = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
    '',
  );
  const mixer = new AnimationMixer(gltf.scene);
  const envelopes = {};
  const round = (n) => Math.round(n * 100000) / 100000;
  for (const name of ['Idle', 'Eating', 'Walk']) {
    const clip = gltf.animations.find((a) => a.name === name);
    if (!clip) throw new Error(`Missing ${name} clip in ${path}`);
    mixer.stopAllAction();
    mixer.clipAction(clip).reset().play();
    const envelope = new Box3();
    // Includes the rest pose and 41 samples per used clip. Renderer adds a safety margin.
    for (let i = 0; i <= 40; i++) {
      mixer.setTime((clip.duration * i) / 40);
      gltf.scene.updateMatrixWorld(true);
      envelope.union(new Box3().setFromObject(gltf.scene, true));
    }
    envelopes[name] = {
      min: envelope.min.toArray().map(round),
      max: envelope.max.toArray().map(round),
    };
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(gltf.scene);
  return envelopes;
}

export function measure(document) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  let vertices = 0;
  let triangles = 0;
  let meshes = 0;
  document
    .getRoot()
    .listScenes()[0]
    .traverse((node) => {
      const mesh = node.getMesh();
      if (!mesh) return;
      meshes++;
      const m = node.getWorldMatrix();
      for (const primitive of mesh.listPrimitives()) {
        const positions = primitive.getAttribute('POSITION');
        if (!positions) continue;
        vertices += positions.getCount();
        triangles += (primitive.getIndices()?.getCount() ?? positions.getCount()) / 3;
        const p = [0, 0, 0];
        for (let i = 0; i < positions.getCount(); i++) {
          positions.getElement(i, p);
          const v = [
            m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
            m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
            m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
          ];
          for (let a = 0; a < 3; a++) {
            min[a] = Math.min(min[a], v[a]);
            max[a] = Math.max(max[a], v[a]);
          }
        }
      }
    });
  const round = (n) => Math.round(n * 100000) / 100000;
  return {
    bounds: { min: min.map(round), max: max.map(round) },
    size: max.map((v, i) => round(v - min[i])),
    vertices,
    triangles: Math.round(triangles),
    meshes,
  };
}

async function prepare() {
  await mkdir(resolve(root, 'public/models'), { recursive: true });
  await mkdir(resolve(root, 'public/licenses'), { recursive: true });
  const catalogue = {};
  for (const [id, folder, name] of selections) {
    const source = `${folder}/${name}.gltf`;
    const doc = await io.read(resolve(root, source));
    // Keep the painterly colour and normal maps. No external texture requests at runtime.
    for (const texture of doc.getRoot().listTextures()) {
      const input = texture.getImage();
      if (!input) throw new Error(`Missing texture in ${source}`);
      const image = await sharp(Buffer.from(input))
        .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
        .png({ compressionLevel: 9, effort: 10 })
        .toBuffer();
      texture.setImage(new Uint8Array(image)).setMimeType('image/png');
    }
    for (const material of doc.getRoot().listMaterials()) {
      material
        .setMetallicFactor(0)
        .setRoughnessFactor(Math.max(0.8, material.getRoughnessFactor()));
    }
    await doc.transform(dedup(), weld(), prune());
    const path = resolve(root, `public/models/${id}.glb`);
    await io.write(path, doc);
    catalogue[id] = {
      url: `/models/${id}.glb`,
      source,
      ...measure(doc),
      materials: doc
        .getRoot()
        .listMaterials()
        .map((m) => m.getName()),
      textures: doc
        .getRoot()
        .listTextures()
        .map((t) => ({ name: t.getName(), mimeType: t.getMimeType(), size: t.getSize() })),
      animations: doc
        .getRoot()
        .listAnimations()
        .map((a) => a.getName()),
      bytes: (await stat(path)).size,
      license: 'CC0-1.0',
    };
    if (['cow', 'deer'].includes(id)) catalogue[id].animationBounds = await measureAnimation(path);
    console.log(
      `${id}: ${catalogue[id].bytes} bytes, ${catalogue[id].size.join(' × ')} m, ${catalogue[id].triangles} triangles`,
    );
  }
  for (const [name, source] of [
    ['stylized-nature-CC0.txt', 'Stylized Nature MegaKit[Standard]/License_Standard.txt'],
    ['medieval-village-CC0.txt', 'Medieval Village MegaKit[Standard]/License_Standard.txt'],
    ['fantasy-props-CC0.txt', 'Fantasy Props MegaKit[Standard]/License_Standard.txt'],
    ['animated-animals-CC0.txt', 'Ultimate Animated Animals - July 2021/License.txt'],
  ])
    await writeFile(
      resolve(root, 'public/licenses', name),
      (await readFile(resolve(root, source), 'utf8'))
        .split(/\r?\n/)
        .map((line) => line.trimEnd())
        .join('\n')
        .trimEnd() + '\n',
    );
  await writeFile(
    resolve(root, 'public/models/catalog.json'),
    `${JSON.stringify(catalogue, null, 2)}\n`,
  );
  await mkdir(resolve(root, 'src/world'), { recursive: true });
  await writeFile(
    resolve(root, 'src/world/catalog.ts'),
    `// Generated by scripts/prepare-assets.mjs. Bounds use unscaled, authored coordinates.\nexport const ASSETS = ${JSON.stringify(catalogue, null, 2)} as const;\nexport type AssetId = keyof typeof ASSETS;\n`,
  );
  const total = Object.values(catalogue).reduce((n, a) => n + a.bytes, 0);
  console.log(`Prepared ${selections.length} GLBs, ${(total / 1024 / 1024).toFixed(2)} MiB total.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await prepare();
