// Photo-scanned assets from polyhaven.com (CC0), inlined by the build.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadSkies } from './sky-assets.js';

import asphaltDiff from '../assets/tex/asphalt_diff.jpg';
import asphaltNor from '../assets/tex/asphalt_nor.jpg';
import asphaltRough from '../assets/tex/asphalt_rough.jpg';
import sandDiff from '../assets/tex/sand_diff.jpg';
import groundDiff from '../assets/tex/ground_diff.jpg';
import groundNor from '../assets/tex/ground_nor.jpg';
import pavingDiff from '../assets/tex/paving_diff.jpg';
import barkDiff from '../assets/tex/bark_diff.jpg';
import barkNor from '../assets/tex/bark_nor.jpg';
import brickDiff from '../assets/tex/brick_diff.jpg';
import plasterDiff from '../assets/tex/plaster_diff.jpg';
import concreteDiff from '../assets/tex/concrete_diff.jpg';

import meadowDiff from '../assets/tex/meadow_diff.jpg';
import rockDiff from '../assets/tex/rock_diff.jpg';

import boulderGlb from '../assets/models/boulder_01.glb';
import barrierGlb from '../assets/models/concrete_road_barrier.glb';
import grassGlb from '../assets/models/grass_medium_02.glb';
import fernGlb from '../assets/models/fern_02.glb';

import cards from '../assets/foliage/cards.webp';
import barkBroad from '../assets/foliage/bark_broad_diff.jpg';
import barkBroadNor from '../assets/foliage/bark_broad_nor.jpg';
import barkPine from '../assets/foliage/bark_pine_diff.jpg';
import barkPineNor from '../assets/foliage/bark_pine_nor.jpg';
import barkSakura from '../assets/foliage/bark_sakura_diff.jpg';
import barkSakuraNor from '../assets/foliage/bark_sakura_nor.jpg';
import boulderLowGlb from '../assets/foliage/boulder_low.glb';

const loader = new THREE.TextureLoader();

async function texture(url, { srgb = true, repeat = true } = {}) {
  const t = await loader.loadAsync(url);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

async function model(bytes) {
  const gltf = await new GLTFLoader().parseAsync(bytes.slice().buffer, '');
  const parts = [];
  gltf.scene.traverse((o) => { if (o.isMesh) parts.push({ geometry: o.geometry, map: o.material.map }); });
  return parts;
}

const all = async (obj) => Object.fromEntries(
  await Promise.all(Object.entries(obj).map(async ([k, v]) => [k, await v])),
);

export async function loadAssets() {
  const linear = { srgb: false };
  const bark = (a, b) => all({ map: texture(a), normal: texture(b, linear) });
  return all({
    skies: loadSkies(),
    tex: all({
      asphalt: texture(asphaltDiff), asphaltNor: texture(asphaltNor, linear), asphaltRough: texture(asphaltRough, linear),
      sand: texture(sandDiff), ground: texture(groundDiff), groundNor: texture(groundNor, linear),
      paving: texture(pavingDiff), bark: texture(barkDiff), barkNor: texture(barkNor, linear),
      brick: texture(brickDiff), plaster: texture(plasterDiff), concrete: texture(concreteDiff),
      meadow: texture(meadowDiff), rock: texture(rockDiff),
    }),
    models: all({
      boulder: model(boulderGlb), boulderLow: model(boulderLowGlb), barrier: model(barrierGlb), grass: model(grassGlb), fern: model(fernGlb),
    }),
    // leaf, needle, blossom and frond cards plus bark, for src/vegetation.js
    foliage: all({
      cards: new THREE.ImageLoader().loadAsync(cards),
      barks: all({
        broad: bark(barkBroad, barkBroadNor), pine: bark(barkPine, barkPineNor),
        sakura: bark(barkSakura, barkSakuraNor), palm: bark(barkDiff, barkNor),
      }),
    }),
  });
}
