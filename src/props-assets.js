// CC0 scans from polyhaven.com for roadside objects and buildings, inlined by the build.
// Produced by tools/fetch-props.mjs + tools/process-props.mjs; see assets/props/LICENSE.txt.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

import modelsGlb from '../assets/props/models.glb';
import atlasDiff from '../assets/props/atlas_diff.webp';
import atlasNor from '../assets/props/atlas_nor.webp';
import atlasArm from '../assets/props/atlas_arm.webp';

import brickNor from '../assets/props/brick_nor.webp';
import plasterNor from '../assets/props/plaster_nor.webp';
import concreteNor from '../assets/props/concrete_nor.webp';
import ashlarDiff from '../assets/props/ashlar_diff.webp';
import ashlarNor from '../assets/props/ashlar_nor.webp';
import rubbleDiff from '../assets/props/rubble_diff.webp';
import rubbleNor from '../assets/props/rubble_nor.webp';
import drystoneDiff from '../assets/props/drystone_diff.webp';
import drystoneNor from '../assets/props/drystone_nor.webp';
import terracottaDiff from '../assets/props/terracotta_diff.webp';
import terracottaNor from '../assets/props/terracotta_nor.webp';
import shingleDiff from '../assets/props/shingle_diff.webp';
import shingleNor from '../assets/props/shingle_nor.webp';
import kawaraDiff from '../assets/props/kawara_diff.webp';
import kawaraNor from '../assets/props/kawara_nor.webp';
import planksDiff from '../assets/props/planks_diff.webp';
import planksNor from '../assets/props/planks_nor.webp';
import corrugatedDiff from '../assets/props/corrugated_diff.webp';
import corrugatedNor from '../assets/props/corrugated_nor.webp';
import slabDiff from '../assets/props/pave_slab_diff.webp';
import slabNor from '../assets/props/pave_slab_nor.webp';
import settDiff from '../assets/props/pave_sett_diff.webp';
import settNor from '../assets/props/pave_sett_nor.webp';
import lockDiff from '../assets/props/pave_lock_diff.webp';
import lockNor from '../assets/props/pave_lock_nor.webp';

const URLS = {
  brick_nor: brickNor, plaster_nor: plasterNor, concrete_nor: concreteNor,
  ashlar_diff: ashlarDiff, ashlar_nor: ashlarNor, rubble_diff: rubbleDiff, rubble_nor: rubbleNor,
  drystone_diff: drystoneDiff, drystone_nor: drystoneNor, terracotta_diff: terracottaDiff, terracotta_nor: terracottaNor,
  shingle_diff: shingleDiff, shingle_nor: shingleNor, kawara_diff: kawaraDiff, kawara_nor: kawaraNor,
  planks_diff: planksDiff, planks_nor: planksNor, corrugated_diff: corrugatedDiff, corrugated_nor: corrugatedNor,
  slab_diff: slabDiff, slab_nor: slabNor, sett_diff: settDiff, sett_nor: settNor,
  lock_diff: lockDiff, lock_nor: lockNor, atlas_diff: atlasDiff, atlas_nor: atlasNor, atlas_arm: atlasArm,
};

let images = null;
// Decoded images, shared by every caller.
export function surfaceImages() {
  images ||= (async () => {
    const out = {};
    await Promise.all(Object.entries(URLS).map(async ([key, url]) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      out[key] = img;
    }));
    return out;
  })();
  return images;
}

function tiling(image, srgb) {
  const t = new THREE.Texture(image);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// Everything src/props.js needs: scanned meshes (uv in the shared atlas), the atlas and paving.
export async function loadPropAssets() {
  const [img, gltf] = await Promise.all([surfaceImages(), new GLTFLoader().parseAsync(modelsGlb.slice().buffer, '')]);
  const models = {};
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, n = g.attributes.position.count;
    const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      position.set([g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)], i * 3);
      normal.set([g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)], i * 3);
      uv.set([g.attributes.uv.getX(i), g.attributes.uv.getY(i)], i * 2);
    }
    models[o.name] = { position, normal, uv, index: g.index.array };
  });
  const paving = Object.fromEntries(['slab', 'sett', 'lock', 'drystone', 'planks'].map((k) => [k, {
    map: tiling(img[`${k}_diff`], true), normalMap: tiling(img[`${k}_nor`], false),
  }]));
  return { models, paving, images: img };
}
