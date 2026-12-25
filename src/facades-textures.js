// CC0 scans from polyhaven.com (assets/facade, tools/process-facades.mjs) as two texture arrays:
// colour, and normal x / normal y / roughness. Flat grey until the images have decoded.
import * as THREE from 'three';

import plasterC from '../assets/facade/plaster_c.webp';
import plasterN from '../assets/facade/plaster_n.jpg';
import peelC from '../assets/facade/peel_c.webp';
import peelN from '../assets/facade/peel_n.jpg';
import brickC from '../assets/facade/brick_c.webp';
import brickN from '../assets/facade/brick_n.jpg';
import stoneC from '../assets/facade/stone_c.webp';
import stoneN from '../assets/facade/stone_n.jpg';
import rubbleC from '../assets/facade/rubble_c.webp';
import rubbleN from '../assets/facade/rubble_n.jpg';
import woodC from '../assets/facade/wood_c.webp';
import woodN from '../assets/facade/wood_n.jpg';
import tileC from '../assets/facade/tile_c.webp';
import tileN from '../assets/facade/tile_n.jpg';
import darktileC from '../assets/facade/darktile_c.webp';
import darktileN from '../assets/facade/darktile_n.jpg';
import thatchC from '../assets/facade/thatch_c.webp';
import thatchN from '../assets/facade/thatch_n.jpg';
import metalC from '../assets/facade/metal_c.webp';
import metalN from '../assets/facade/metal_n.jpg';
import concreteC from '../assets/facade/concrete_c.webp';
import concreteN from '../assets/facade/concrete_n.jpg';
import marbleC from '../assets/facade/marble_c.webp';
import marbleN from '../assets/facade/marble_n.jpg';
import rockC from '../assets/facade/rock_c.webp';
import rockN from '../assets/facade/rock_n.jpg';
import paintC from '../assets/facade/paint_c.webp';
import paintN from '../assets/facade/paint_n.jpg';

// name: [colour, normal + roughness, metres covered by one tile in the game]
export const SCANS = {
  plaster: [plasterC, plasterN, 2.4], peel: [peelC, peelN, 2.6], brick: [brickC, brickN, 1.15], stone: [stoneC, stoneN, 2.8],
  rubble: [rubbleC, rubbleN, 1.8], wood: [woodC, woodN, 2], tile: [tileC, tileN, 2.1], darktile: [darktileC, darktileN, 2.4],
  thatch: [thatchC, thatchN, 2.2], metal: [metalC, metalN, 1.8], concrete: [concreteC, concreteN, 3], marble: [marbleC, marbleN, 2],
  rock: [rockC, rockN, 7], paint: [paintC, paintN, 2.2],
};
export const SLICES = Object.keys(SCANS);
const SIZE = 512;

export const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

let shared = null;
export function scanLibrary() {
  if (shared) return shared;
  const make = (fill, srgb) => {
    const data = new Uint8Array(SIZE * SIZE * 4 * SLICES.length);
    new Uint32Array(data.buffer).fill(fill);
    const t = new THREE.DataArrayTexture(data, SIZE, SIZE, SLICES.length);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  const colour = make(0xff909090, true), normal = make(0xffd98080, false);
  const mean = SLICES.map(() => new THREE.Vector3(0.28, 0.28, 0.28));
  const ready = { value: 0 };

  const load = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext('2d', { willReadFrequently: true });
    const lut = Float32Array.from({ length: 256 }, (_, i) => toLinear(i / 255));
    const row = SIZE * 4;
    // decode side by side (each await can cost a whole frame on a busy machine), then copy
    const images = await Promise.all(SLICES.flatMap((name) => SCANS[name].slice(0, 2).map(async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    })));
    const read = (img, out, layer) => {
      g.drawImage(img, 0, 0, SIZE, SIZE);
      const px = g.getImageData(0, 0, SIZE, SIZE).data;
      // data textures are not flipped on upload: v = 0 is the foot of the picture
      for (let y = 0; y < SIZE; y++) out.set(px.subarray(y * row, y * row + row), layer * SIZE * row + (SIZE - 1 - y) * row);
      return px;
    };
    for (let i = 0; i < SLICES.length; i++) {
      const px = read(images[i * 2], colour.image.data, i);
      let r = 0, gr = 0, b = 0;
      for (let k = 0; k < px.length; k += 16) { r += lut[px[k]]; gr += lut[px[k + 1]]; b += lut[px[k + 2]]; }
      const count = px.length / 16;
      mean[i].set(r / count, gr / count, b / count);
      read(images[i * 2 + 1], normal.image.data, i);
      await new Promise((done) => setTimeout(done, 0)); // do not stall the drive
    }
    colour.needsUpdate = normal.needsUpdate = true;
    ready.value = 1;
  };
  shared = { colour, normal, mean, ready, loading: null };
  shared.loading = load().catch((err) => console.error(err));
  return shared;
}
