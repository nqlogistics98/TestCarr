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

import firA0 from '../assets/trees/fir_a_0.webp';
import firA1 from '../assets/trees/fir_a_1.webp';
import firB0 from '../assets/trees/fir_b_0.webp';
import firB1 from '../assets/trees/fir_b_1.webp';
import firC0 from '../assets/trees/fir_c_0.webp';
import firC1 from '../assets/trees/fir_c_1.webp';
import broad0 from '../assets/trees/broad_0.webp';
import broad1 from '../assets/trees/broad_1.webp';
import treeAspects from '../assets/trees/aspects.json';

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
  const cut = { repeat: false };
  const pair = async (a, b) => Promise.all([texture(a, cut), texture(b, cut)]);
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
      boulder: model(boulderGlb), barrier: model(barrierGlb), grass: model(grassGlb), fern: model(fernGlb),
    }),
    trees: all({
      fir_a: pair(firA0, firA1), fir_b: pair(firB0, firB1), fir_c: pair(firC0, firC1), broad: pair(broad0, broad1),
    }),
    treeAspects,
  });
}
