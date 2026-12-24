// Photographed skies from polyhaven.com (CC0).
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

import sunsetJpg from '../assets/sky/sunset.jpg';
import nightJpg from '../assets/sky/night.jpg';
import dawnJpg from '../assets/sky/dawn.jpg';
import dayJpg from '../assets/sky/day.jpg';
import overcastJpg from '../assets/sky/overcast.jpg';
import overcastHdr from '../assets/sky/overcast.hdr';
import sunsetHdr from '../assets/sky/sunset.hdr';
import nightHdr from '../assets/sky/night.hdr';
import dawnHdr from '../assets/sky/dawn.hdr';
import dayHdr from '../assets/sky/day.hdr';

const loader = new THREE.TextureLoader();

async function texture(url) {
  const t = await loader.loadAsync(url);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Equirectangular panoramas: no mipmaps, so the wrap-around seam stays invisible.
function panorama(t) {
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.generateMipmaps = false;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  return t;
}

async function sky(jpg, hdr) {
  const photo = panorama(await texture(jpg));
  const raw = new HDRLoader().parse(hdr.slice().buffer);
  const light = new THREE.DataTexture(raw.data, raw.width, raw.height, THREE.RGBAFormat, raw.type);
  light.flipY = true;
  panorama(light);
  light.needsUpdate = true;
  return { photo, light };
}

const all = async (obj) => Object.fromEntries(
  await Promise.all(Object.entries(obj).map(async ([k, v]) => [k, await v])),
);

export function loadSkies() {
  return all({
      sunset: sky(sunsetJpg, sunsetHdr), night: sky(nightJpg, nightHdr),
      dawn: sky(dawnJpg, dawnHdr), day: sky(dayJpg, dayHdr), overcast: sky(overcastJpg, overcastHdr),
    });
}
