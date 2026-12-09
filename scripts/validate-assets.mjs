import { NodeIO } from '@gltf-transform/core';
import { readFile, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const catalog = JSON.parse(await readFile(resolve(root, 'public/models/catalog.json'), 'utf8'));
const io = new NodeIO();
let bytes = 0;
for (const [id, asset] of Object.entries(catalog)) {
  const path = resolve(root, 'public', asset.url.slice(1));
  const doc = await io.read(path);
  const content = await readFile(path);
  if (content.subarray(0, 4).toString() !== 'glTF') throw new Error(`${id}: invalid GLB`);
  if (!doc.getRoot().listMeshes().length) throw new Error(`${id}: empty model`);
  if (asset.bounds.min.some((v) => !Number.isFinite(v)) || asset.size.some((v) => v <= 0))
    throw new Error(`${id}: invalid bounds`);
  for (const texture of doc.getRoot().listTextures()) {
    if (!texture.getImage()?.byteLength)
      throw new Error(`${id}: missing texture ${texture.getName()}`);
    if (texture.getSize()?.some((n) => n > 512)) throw new Error(`${id}: oversized texture`);
  }
  if (id.startsWith('tree-')) {
    const leaves = doc
      .getRoot()
      .listMaterials()
      .find((m) => m.getName() === 'Leaves_NormalTree');
    if (
      !leaves ||
      leaves.getAlphaMode() !== 'MASK' ||
      Math.abs(leaves.getAlphaCutoff() - 0.2) > 0.0001 ||
      !leaves.getDoubleSided()
    )
      throw new Error(`${id}: foliage alpha material changed`);
    const image = leaves.getBaseColorTexture()?.getImage();
    if (!image || !(await sharp(Buffer.from(image)).metadata()).hasAlpha)
      throw new Error(`${id}: foliage alpha channel missing`);
  }
  const animations = doc
    .getRoot()
    .listAnimations()
    .map((a) => a.getName());
  if (JSON.stringify(animations) !== JSON.stringify(asset.animations))
    throw new Error(`${id}: animation mismatch`);
  if (
    ['cow', 'deer'].includes(id) &&
    !['Eating', 'Walk', 'Idle'].every((name) => animations.includes(name))
  )
    throw new Error(`${id}: grazing animations missing`);
  if (['cow', 'deer'].includes(id)) {
    for (const name of ['Idle', 'Eating', 'Walk']) {
      const envelope = asset.animationBounds?.[name];
      if (!envelope || [...envelope.min, ...envelope.max].some((v) => !Number.isFinite(v)))
        throw new Error(`${id}: invalid animation envelope ${name}`);
      if (envelope.min.some((v, axis) => v > envelope.max[axis]))
        throw new Error(`${id}: inverted animation envelope ${name}`);
    }
  }
  const size = (await stat(path)).size;
  if (size !== asset.bytes) throw new Error(`${id}: stale catalogue`);
  bytes += size;
}
console.log(
  `Validated ${Object.keys(catalog).length} embedded GLBs, ${(bytes / 1024 / 1024).toFixed(2)} MiB, texture dependencies and retained animal animation clips.`,
);
