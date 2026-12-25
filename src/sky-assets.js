// Photographed skies from polyhaven.com (CC0), prepared by tools/process-skies.mjs. The small copies are
// decoded at start; a full-size photo only when it is first needed, and is given back when out of use.
import * as THREE from 'three';
import facts from '../assets/sky/skies.json';

import dayClear from '../assets/sky/dayClear.jpg';
import dayClearS from '../assets/sky/dayClear_s.jpg';
import dayScattered from '../assets/sky/dayScattered.jpg';
import dayScatteredS from '../assets/sky/dayScattered_s.jpg';
import dayBroken from '../assets/sky/dayBroken.jpg';
import dayBrokenS from '../assets/sky/dayBroken_s.jpg';
import overcast from '../assets/sky/overcast.jpg';
import overcastS from '../assets/sky/overcast_s.jpg';
import storm from '../assets/sky/storm.jpg';
import stormS from '../assets/sky/storm_s.jpg';
import sunsetClear from '../assets/sky/sunsetClear.jpg';
import sunsetClearS from '../assets/sky/sunsetClear_s.jpg';
import sunsetScattered from '../assets/sky/sunsetScattered.jpg';
import sunsetScatteredS from '../assets/sky/sunsetScattered_s.jpg';
import sunsetBroken from '../assets/sky/sunsetBroken.jpg';
import sunsetBrokenS from '../assets/sky/sunsetBroken_s.jpg';
import lowOvercast from '../assets/sky/lowOvercast.jpg';
import lowOvercastS from '../assets/sky/lowOvercast_s.jpg';
import dawnClear from '../assets/sky/dawnClear.jpg';
import dawnClearS from '../assets/sky/dawnClear_s.jpg';
import dawnScattered from '../assets/sky/dawnScattered.jpg';
import dawnScatteredS from '../assets/sky/dawnScattered_s.jpg';
import dawnBroken from '../assets/sky/dawnBroken.jpg';
import dawnBrokenS from '../assets/sky/dawnBroken_s.jpg';
import duskClear from '../assets/sky/duskClear.jpg';
import duskClearS from '../assets/sky/duskClear_s.jpg';
import duskScattered from '../assets/sky/duskScattered.jpg';
import duskScatteredS from '../assets/sky/duskScattered_s.jpg';
import duskBroken from '../assets/sky/duskBroken.jpg';
import duskBrokenS from '../assets/sky/duskBroken_s.jpg';
import nightClear from '../assets/sky/nightClear.jpg';
import nightClearS from '../assets/sky/nightClear_s.jpg';

const FILES = {
  dayClear: [dayClear, dayClearS], dayScattered: [dayScattered, dayScatteredS], dayBroken: [dayBroken, dayBrokenS],
  overcast: [overcast, overcastS], storm: [storm, stormS], sunsetClear: [sunsetClear, sunsetClearS],
  sunsetScattered: [sunsetScattered, sunsetScatteredS], sunsetBroken: [sunsetBroken, sunsetBrokenS],
  lowOvercast: [lowOvercast, lowOvercastS], dawnClear: [dawnClear, dawnClearS],
  dawnScattered: [dawnScattered, dawnScatteredS], dawnBroken: [dawnBroken, dawnBrokenS],
  duskClear: [duskClear, duskClearS], duskScattered: [duskScattered, duskScatteredS],
  duskBroken: [duskBroken, duskBrokenS], nightClear: [nightClear, nightClearS],
};

const KEEP = 4; // full photos left in memory
const IDLE = 25; // seconds out of use before one may go

// Equirectangular panorama, first row at the zenith. No mipmaps, so the wrap-around seam stays invisible.
function panorama(image) {
  const t = new THREE.Texture(image);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.wrapS = THREE.RepeatWrapping;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

async function decode(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

let limit = 0;
function maxTexture() {
  if (!limit) {
    const gl = document.createElement('canvas').getContext('webgl2');
    limit = gl ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 4096;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return limit;
}

// decode off the main thread, shrunk if the graphics card cannot hold it
async function bitmap(url, width, height) {
  const fit = Math.min(1, maxTexture() / width);
  try {
    const blob = await (await fetch(url)).blob();
    return await createImageBitmap(blob, {
      premultiplyAlpha: 'none', colorSpaceConversion: 'none',
      ...(fit < 1 && { resizeWidth: Math.floor(width * fit), resizeHeight: Math.floor(height * fit), resizeQuality: 'high' }),
    });
  } catch {
    return decode(url);
  }
}

async function load(name, [full, small]) {
  const image = await decode(small);
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(image, 0, 0);
  const sky = {
    name, ...facts[name], small: panorama(image), pixels: g.getImageData(0, 0, image.width, image.height),
    full: null, loading: null, idle: 0,
    // the sharp photo, or null while it is still being decoded
    want() {
      this.idle = 0;
      this.loading ??= bitmap(full, this.width, this.height).then((img) => { this.full = panorama(img); });
      return this.full;
    },
  };
  return sky;
}

export async function loadSkies() {
  const skies = Object.fromEntries(await Promise.all(Object.entries(FILES).map(async ([k, v]) => [k, await load(k, v)])));
  skies.sunsetClear.want();
  await skies.sunsetClear.loading;
  return skies;
}

// Frees full photos that have not been looked at for a while.
export function trimSkies(skies, dt) {
  const held = Object.values(skies).filter((s) => s.full);
  for (const s of held) s.idle += dt;
  held.sort((a, b) => b.idle - a.idle);
  for (let i = 0; i < held.length - KEEP && held[i].idle > IDLE; i++) {
    const s = held[i];
    s.full.image.close?.();
    s.full.dispose();
    s.full = s.loading = null;
  }
}
