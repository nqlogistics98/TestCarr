// Shrinks the raw downloads in .cache/ into the small files under assets/ that ship with the game.
import { mkdir, copyFile, stat, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { NodeIO } from '@gltf-transform/core';
import { dedup, prune, weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const root = new URL('../', import.meta.url).pathname;
const src = `${root}.cache/`, out = `${root}assets/`;
for (const d of ['sky', 'tex', 'models']) await mkdir(out + d, { recursive: true });

for (const name of ['sunset', 'night', 'dawn', 'day', 'overcast']) {
  await sharp(`${src}sky/${name}.jpg`, { limitInputPixels: false }).resize(4096, 2048).jpeg({ quality: 80, mozjpeg: true })
    .toFile(`${out}sky/${name}.jpg`);
  await copyFile(`${src}sky/${name}.hdr`, `${out}sky/${name}.hdr`);
}

const TEX = {
  asphalt_diff: 1024, asphalt_nor: 1024, asphalt_rough: 512, sand_diff: 1024, sand_nor: 512,
  ground_diff: 1024, ground_nor: 512, paving_diff: 512, paving_nor: 512, bark_diff: 512, bark_nor: 512,
  meadow_diff: 1024, rock_diff: 1024, brick_diff: 512, plaster_diff: 512, concrete_diff: 512,
};
for (const [name, size] of Object.entries(TEX)) {
  await sharp(`${src}tex/${name}.jpg`).resize(size, size).jpeg({ quality: 80, mozjpeg: true }).toFile(`${out}tex/${name}.jpg`);
}

await MeshoptSimplifier.ready;
const MODELS = {
  boulder_01: { tris: 2500, tex: 512, error: 1 },
  concrete_road_barrier: { tris: 600, tex: 512 },
  grass_medium_02: { tris: 3000, tex: 512, error: 1 },
  fern_02: { tris: 3000, tex: 512, error: 1 },
};
for (const [id, opt] of Object.entries(MODELS)) {
  const dir = `${src}models/${id}/`;
  const doc = await new NodeIO().read(`${dir}${id}.gltf`);
  const total = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  for (const p of doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives())) {
    p.setAttribute('NORMAL', null);
    p.setAttribute('TANGENT', null);
  }
  await doc.transform(dedup(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio: Math.min(1, opt.tris / total), error: opt.error ?? 0.05 }), prune());
  const alpha = await stat(`${dir}alpha.png`).catch(() => null);
  for (const mat of doc.getRoot().listMaterials()) {
    mat.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setNormalTexture(null);
    const tex = mat.getBaseColorTexture();
    if (!tex) continue;
    let img = sharp(Buffer.from(tex.getImage())).resize(opt.tex, opt.tex);
    if (alpha) {
      const a = await sharp(`${dir}alpha.png`).resize(opt.tex, opt.tex).extractChannel(0).raw().toBuffer();
      img = sharp(await img.removeAlpha().raw().toBuffer(), { raw: { width: opt.tex, height: opt.tex, channels: 3 } })
        .joinChannel(a, { raw: { width: opt.tex, height: opt.tex, channels: 1 } });
      tex.setImage(await img.webp({ quality: 85 }).toBuffer()).setMimeType('image/webp');
      mat.setAlphaMode('MASK').setAlphaCutoff(0.4);
    } else {
      tex.setImage(await img.jpeg({ quality: 80 }).toBuffer()).setMimeType('image/jpeg');
    }
  }
  await doc.transform(prune());
  const glb = await new NodeIO().writeBinary(doc);
  await writeFile(`${out}models/${id}.glb`, glb);
  const after = doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
  console.log(id, `${total} -> ${after} tris, ${(glb.length / 1024).toFixed(0)} KB`);
}
