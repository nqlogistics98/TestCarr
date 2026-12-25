// Ground cover beside the road: clumps of grass, weeds, wild flowers and loose stones, one instanced mesh
// of each per chunk. The plants are cards cut from CC0 plant scans (tools/bake-ground-cover.mjs); what grows
// where, and in which colour, is read from the same grid the ground is drawn from, so the two agree.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { wind } from './vegetation.js';
import { noise, smooth, rng } from './places/terrain.js';
import { SURF } from './ground.js';
import atlasUrl from '../assets/ground/cover.webp';
import atlas from '../assets/ground/cover.json';
import stonesGlb from '../assets/ground/stones.glb';
import boulderGlb from '../assets/ground/boulder.glb';
// (the light model carries no picture of its own: the game's rock material is handed in)

const FLOWERS = {
  europe: ['purple', 'yellow', 'white', 'purple'], mediterranean: ['red', 'yellow', 'white', 'red', 'purple'],
  asia: ['white', 'yellow', 'pink', 'white'],
  'north-america': ['yellow', 'orange', 'white'], 'south-america': ['purple', 'orange', 'yellow'],
  africa: ['orange', 'yellow', 'orange'], oceania: ['yellow', 'white', 'purple'], iceland: ['purple', 'purple', 'white'],
};
const GREEN = ['grass0', 'grass1', 'grass2', 'grass3', 'grass4', 'grass0', 'grass1'];
const TALL = ['tall0', 'tall1', 'tall2'];
const STRAW = ['straw0', 'straw1', 'straw2', 'straw3'];
const WEEDS = ['weed0', 'weed1', 'weed4', 'weed5', 'weed0', 'weed4', 'weed2', 'weed3'];

let cardGeo = null, cardMat = null, stones = [], stoneMat = null, boulder = null;

// three upright cards crossed about one foot, their tops leaning out so that they are not lines from above
function cards() {
  const pos = [], nor = [], uv = [], idx = [];
  for (let k = 0; k < 3; k++) {
    const a = (k * Math.PI) / 3 + 0.2, c = Math.cos(a) / 2, s = Math.sin(a) / 2, lean = (k === 1 ? -1 : 1) * 0.2;
    const nx = -Math.sin(a) * lean, nz = Math.cos(a) * lean;
    const base = pos.length / 3;
    pos.push(-c, 0, -s, c, 0, s, c + nx, 1, s + nz, -c + nx, 1, -s + nz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    // lit as the ground is, with a little volume: the foot is turned aside and stays darker (and free of snow)
    for (const [x, y] of [[-c, 0.2], [c, 0.2], [c, 1], [-c, 1]]) {
      const l = Math.hypot(x * 0.5, y);
      nor.push((x * 0.5) / l, y / l, 0);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

const fade = { value: new THREE.Vector2(42, 72) };
function cardMaterial() {
  const map = new THREE.TextureLoader().load(atlasUrl);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({
    map, side: THREE.DoubleSide, alphaTest: 0.34, alphaToCoverage: true, roughness: 0.92, envMapIntensity: 0.5,
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uFade: fade, uWindTime: wind.uWindTime, uWind: wind.uWind });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCell; uniform vec2 uFade; uniform float uWindTime, uWind;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv = vec2((mod(aCell, ${atlas.cols}.) + .01 + vMapUv.x * .98) / ${atlas.cols}.,
          1. - (floor(aCell / ${atlas.cols}.) + .99 - vMapUv.y * .98) / ${atlas.rows}.);`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
        { vec4 foot = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
          // plants shrink into the ground with distance instead of popping
          transformed *= 1. - smoothstep(uFade.x, uFade.y, length((viewMatrix * foot).xyz));
          float t = uWindTime * 1.9 + foot.x * .71 + foot.z * .93;
          transformed.xz += vec2(sin(t), sin(t * 1.3 + 2.)) * uv.y * uv.y * (.025 + .14 * uWind); }
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      // thin blades would melt away in the smaller copies of the atlas
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q = vMapUv * vec2(${atlas.cols * 256}., ${atlas.rows * 256}.);
          float lod = .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))));
          diffuseColor.a *= 1. + max(0., lod) * .3; }`)
      // both faces are lit the same way
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'ground-cover-1';
  return m;
}

new GLTFLoader().parseAsync(stonesGlb.slice().buffer, '').then((gltf) => {
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeVertexNormals();
    stones.push(o.geometry);
    stoneMat ||= new THREE.MeshStandardMaterial({ map: o.material.map, roughness: 0.92 });
  });
}).catch((e) => console.warn('ground stones', e));
new GLTFLoader().parseAsync(boulderGlb.slice().buffer, '').then((gltf) => {
  gltf.scene.traverse((o) => {
    if (!o.isMesh || boulder) return;
    o.geometry.computeVertexNormals();
    boulder = o.geometry;
  });
}).catch((e) => console.warn('ground boulders', e));

const dummy = new THREE.Object3D(), colour = new THREE.Color();

// shuffled, so that a chunk drawn with fewer instances thins evenly, and capped
function shuffle(items, most, rnd) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  if (items.length > most) items.length = most;
  return items;
}

function instanced(geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  items.forEach((it, i) => {
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.tilt || 0, it.rot, it.lean || 0);
    dummy.scale.set(it.w, it.h, it.w);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, colour.setRGB(it.c[0], it.c[1], it.c[2]));
  });
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

// terrain: the chunk's ground (ground-terrain.js). skip(s, d): somewhere nothing may grow.
// flora: continent or 'iceland'. Returns the meshes (all of them detail) and what to dispose of.
export function coverChunk({ terrain, k, s0, length, flora = 'europe', skip = null, lift = null, rockMaterial = null }) {
  cardGeo ||= cards();
  cardMat ||= cardMaterial();
  const rnd = rng(k * 613 + 29), { half, offsets, step, level } = terrain;
  const plants = [], rocks = [];
  const bloomers = FLOWERS[flora] || FLOWERS.europe;
  const card = (name) => atlas.cards[name];
  const pick = (list) => list[Math.floor(rnd() * list.length)];

  // the grid vertex nearest to (s, d), and the column to search from
  const column = (d) => {
    let lo = 0, hi = offsets.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d >= offsets[m]) lo = m; else hi = m - 1; }
    return lo < offsets.length - 1 && d - offsets[lo] > offsets[lo + 1] - d ? lo + 1 : lo;
  };
  const stand = (s, d) => terrain.surfaceY(s, d) + (lift && Math.abs(d) > half ? lift(s) : 0);

  const scatter = (from, to, cell, far) => {
    for (const side of [-1, 1]) {
      for (let a = from; a < to; a += cell) {
        for (let t = 0; t < length; t += cell) {
          const s = s0 + t + rnd() * cell, out = a + rnd() * cell, d = side * out;
          const roll = rnd(), roll2 = rnd();
          const row = terrain.row(Math.round(s / step)), j = column(d), w = j * 12;
          const W = (name) => row.w[w + SURF[name]];
          if (W('paving') > 0.2 || W('canopy') > 0.3) continue;
          const green = W('grass') + W('rough') * 0.85 + W('forest') * 0.45, straw = W('dry');
          const bare = W('soil') * 1.6 + W('stony') + W('sand') * 0.9 + W('snow') * 0.15 + W('rock') * 0.2 + W('rock2') * 0.2;
          const beach = W('sand') > 0.6;
          const edge = out - half, shoulder = row.verge[j] > 0.3 && edge < 1.0 + noise(s / 6, side * 3) * 0.7;
          const clump = smooth(0.2, 0.8, noise(s / 4.3 + side * 9, out / 3.1));
          let p = (green * 0.95 + straw * 0.75 + bare * 0.16) * (0.35 + 1.3 * clump);
          if (far) p *= 0.75;
          else p *= 1 - smooth(9, 13, edge) * 0.5;
          if (shoulder) p *= 0.3;
          const stony = !far && (shoulder ? 0.34 : W('stony') * 0.16 + W('soil') * 0.035 + (W('rock') + W('rock2')) * 0.12);
          const plant = roll < p, stone = !plant && roll2 < stony && edge < 13;
          if (!plant && !stone) continue;
          if (skip?.(s, d)) continue;
          const y = stand(s, d);
          if (y < level + (plant && beach ? 1.6 : 0.15)) continue;
          // no plants on a face too steep to hold soil
          if (out > half + 3 && Math.abs(stand(s, d + 0.6) - y) > 0.75) continue;
          const x = terrain.roadX(s) + d, z = -(s - s0);
          const tint = [row.tint[j * 3], row.tint[j * 3 + 1], row.tint[j * 3 + 2]];
          const lum = Math.max(0.05, 0.3 * tint[0] + 0.6 * tint[1] + 0.1 * tint[2]);
          const shade = 0.82 + rnd() * 0.36;
          if (stone) {
            const big = rnd();
            const size = shoulder ? 0.035 + big * big * big * 0.13 : 0.07 + big * big * big * 0.55;
            rocks.push({
              x, y: y - size * 0.12, z, rot: rnd() * 6.3, tilt: (rnd() - 0.5) * 0.5, lean: (rnd() - 0.5) * 0.5,
              w: size, h: size * (0.8 + rnd() * 0.6), c: [shade * 1.05, shade, shade * 0.93],
            });
            continue;
          }
          // flowers come in drifts, weeds in patches, tall grass in tufts left unmown
          const drift = noise(s / 17 + side * 31, out / 7), species = Math.floor(noise(s / 41 + side * 5, out / 23) * bloomers.length * 1.3);
          let name, size = 1, own = 1;
          if (drift > 0.69 && green > 0.4 && rnd() < (drift - 0.69) * 2.6) { name = bloomers[species % bloomers.length]; own = 0; size = 0.85; }
          else if (straw > green && straw > 0.2) name = pick(STRAW);
          else if (green < 0.25) name = rnd() < 0.7 ? pick(STRAW) : pick(WEEDS);
          else if (noise(s / 9 + 71, out / 5 + side) > 0.68 && rnd() < 0.55) name = pick(WEEDS);
          else if (noise(s / 13 + 13, out / 6 + side * 2) > 0.66 && edge > 1.2) { name = pick(TALL); size = 1.25; }
          else name = straw > 0.25 && rnd() < straw ? pick(STRAW) : pick(GREEN);
          const c = card(name);
          let h = Math.min(0.62, c.height * (1.15 + rnd() * 0.95) * size) * (shoulder ? 0.65 : 1) * (far ? 1.45 : 1);
          if (name.startsWith('weed')) h *= 0.8;
          if (!own) h = Math.min(h, 0.42);
          // tinted like the ground it grows from
          const col = name.startsWith('straw') ? 0.55 : own ? 0.65 : 0;
          const bright = shade * (name.startsWith('straw') ? 0.7 : own ? 1.3 : 0.75);
          plants.push({
            x, y: y - h * 0.08, z, rot: rnd() * 6.3, w: h * c.aspect, h, cell: c.cell,
            c: [0, 1, 2].map((i) => (1 + (Math.min(1.9, tint[i] / lum) - 1) * col) * Math.min(1.25, Math.max(0.55, 1 + (lum - 1) * col)) * bright),
          });
        }
      }
    }
  };
  scatter(half + 0.3, half + 13, 0.78, false);
  scatter(half + 13, half + 34, 1.9, true);

  // boulders that have come down the slopes and lie where they stopped
  const boulders = [];
  for (let i = 0; i < 48; i++) {
    const s = s0 + rnd() * length, side = rnd() < 0.5 ? -1 : 1, out = half + 5 + rnd() * rnd() * 85, d = side * out;
    const roll = rnd(), row = terrain.row(Math.round(s / step)), j = column(d), w = j * 12;
    if (row.stone[j * 4 + 3] < 0.6 || row.w[w + SURF.paving] > 0.1 || row.w[w + SURF.canopy] > 0.2 || row.w[w + SURF.snow] > 0.6) continue;
    const y = stand(s, d);
    const slope = Math.abs(stand(s, d + side * 3) - y) / 3;
    const rocky = row.w[w + SURF.rock] + row.w[w + SURF.rock2] + row.w[w + SURF.stony];
    // none on open meadow, many under crags
    if (y < level + 0.2 || roll > rocky * 0.9 + Math.min(0.8, slope * 1.3) - 0.12 + (noise(s / 37, side * 7) - 0.6)) continue;
    const big = rnd(), size = 0.35 + big * big * big * 2.3;
    for (let n = 0, herd = 1 + Math.floor(rnd() * rnd() * 4); n < herd; n++) {
      const sn = s + (n ? (rnd() - 0.5) * size * 4 : 0), dn = d + (n ? (rnd() - 0.5) * size * 4 : 0), sz = size * (n ? 0.25 + rnd() * 0.4 : 1);
      if (skip?.(sn, dn) || Math.abs(dn) < half + 4) continue;
      const tint = [row.stone[j * 4], row.stone[j * 4 + 1], row.stone[j * 4 + 2]];
      const lum = Math.max(0.05, 0.3 * tint[0] + 0.6 * tint[1] + 0.1 * tint[2]), shade = 0.85 + rnd() * 0.35;
      boulders.push({
        x: terrain.roadX(sn) + dn, y: stand(sn, dn) - sz * 0.28, z: -(sn - s0), rot: rnd() * 6.3,
        tilt: (rnd() - 0.5) * 0.7, lean: (rnd() - 0.5) * 0.7, w: sz * (0.8 + rnd() * 0.5), h: sz * (0.55 + rnd() * 0.5),
        c: tint.map((v) => (1 + (v / lum - 1) * 0.6) * shade),
      });
    }
  }

  const meshes = [], owned = [];
  if (plants.length) {
    shuffle(plants, 5200, rnd);
    const geo = cardGeo.clone();
    const mesh = instanced(geo, cardMat, plants);
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(Float32Array.from(plants, (p) => p.cell), 1));
    mesh.name = 'ground-cover';
    meshes.push(mesh);
    owned.push(geo, mesh);
  }
  if (rocks.length && stones.length) {
    shuffle(rocks, 1400, rnd);
    const mesh = instanced(stones[((k % stones.length) + stones.length) % stones.length], stoneMat, rocks);
    mesh.name = 'ground-stones';
    meshes.push(mesh);
    owned.push(mesh);
  }
  if (boulders.length && boulder && rockMaterial) {
    const mesh = instanced(boulder, rockMaterial, boulders);
    mesh.name = 'ground-boulders';
    mesh.castShadow = true;
    meshes.push(mesh);
    owned.push(mesh);
  }
  return { meshes, owned };
}
