// Ground cover beside the road: clumps of grass, weeds, wild flowers and loose stones, one instanced mesh
// of each per chunk. The plants are cards cut from CC0 plant scans (tools/bake-ground-cover.mjs); what grows
// where, and in which colour, is read from the same grid the ground is drawn from, so the two agree.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { wind } from './vegetation.js';
import { noise, smooth, rng } from './places/terrain.js';
import { SURF, detail } from './ground.js';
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
const GREEN = ['grass0', 'grass1', 'grass4', 'grass0', 'grass1', 'grass4', 'grass2']; // (2 and 3 are pale)
const TALL = ['tall0', 'tall1', 'tall2'];
const STRAW = ['straw0', 'straw1', 'straw2', 'straw3'];
const WEEDS = ['weed0', 'weed1', 'weed4', 'weed5', 'weed0', 'weed4', 'weed2', 'weed3'];

// bushes and tussocks of the middle distance: bigger cards, sparser, seen much further off
const BUSHES = ['bush0', 'bush1', 'bush0', 'bush1', 'bush4', 'bush5', 'bush2', 'bush3'];
const DRY_BUSHES = ['scrub0', 'scrub1', 'scrub2', 'thorn2', 'scrub1', 'thorn0', 'thorn1'];
const HEATH = ['scrub1', 'scrub2', 'thorn2']; // low and brown, where nothing taller lasts
// Dry country is not one brown: much of its brush is in grey-green leaf, between the bare thorn.
const DRY_COUNTRY = ['bush0', 'bush1', 'bush3', 'scrub0', 'bush0', 'thorn0', 'scrub2', 'thorn1'];
// colour laid over the cards (they are dark in the picture, so a bush needs lifting to read as leaves)
const LEAF = [1.12, 1.3, 0.92], SAGE = [1.5, 1.55, 1.05], TWIG = [1.25, 1.1, 0.82];
const RUSSET = [1.65, 1.18, 0.75]; // bracken and old heather on the moor
const HEATHER = [1.55, 1.0, 4.2]; // ling in flower: mauve over the brown cards
const DEAD = [0.55, 0.47, 0.36]; // a dead tussock beside a living bush
const PALE_STRAW = { straw1: 0.78, straw3: 0.78 };
const SCRUB_END = 230; // metres at which the last of them has gone

let cardGeo = null, cardMat = null, scrubMat = null, atlasMap = null, stones = [], stoneMat = null, boulder = null;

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

const fade = { value: new THREE.Vector2(42, 72) }, farFade = { value: new THREE.Vector2(SCRUB_END - 60, SCRUB_END) };
// shade: how much darker the foot of a card is than its crown (bushes are thick, tufts are not)
// fill: how much the far copies are thickened; bushes keep ragged edges, or they turn into boulders
function cardMaterial(range, shade = 0, fill = 0.3) {
  const map = atlasMap ||= new THREE.TextureLoader().load(atlasUrl);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({
    map, side: THREE.DoubleSide, alphaTest: 0.34, alphaToCoverage: true, roughness: 0.92, envMapIntensity: 0.5,
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uFade: range, uShade: { value: shade }, uFill: { value: fill }, uWindTime: wind.uWindTime, uWind: wind.uWind });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCell; uniform vec2 uFade; uniform float uWindTime, uWind; varying float vUp;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vUp = vMapUv.y;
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
      .replace('#include <common>', '#include <common>\nuniform float uShade, uFill; varying float vUp;')
      // thin blades would melt away in the smaller copies of the atlas
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q = vMapUv * vec2(${atlas.cols * 256}., ${atlas.rows * 256}.);
          float lod = .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))));
          diffuseColor.a *= 1. + max(0., lod) * uFill; }
        diffuseColor.rgb *= 1. - uShade * (1. - smoothstep(0., .85, vUp));`)
      // both faces are lit the same way
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal); nonPerturbedNormal = normal;');
  };
  m.customProgramCacheKey = () => 'ground-cover-3';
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

function* instanced(geometry, material, items) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  for (let i = 0; i < items.length; i++) {
    if ((i & 511) === 511) yield;
    const it = items[i];
    dummy.position.set(it.x, it.y, it.z);
    dummy.rotation.set(it.tilt || 0, it.rot, it.lean || 0);
    dummy.scale.set(it.w, it.h, it.w);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, colour.setRGB(it.c[0], it.c[1], it.c[2]));
  }
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/* ---------- where buildings and walls stand ---------- */
const box = new THREE.Box3(), inverse = new THREE.Matrix4(), at = new THREE.Vector3(), scale = new THREE.Vector3();
// solids: [{ geometry, matrix }] in chunk coordinates. Returns (x, y, z) => is that spot taken?
function footprints(solids) {
  const list = [];
  for (const { geometry, matrix } of solids) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const b = geometry.boundingBox;
    scale.setFromMatrixScale(matrix);
    const tall = (b.max.y - b.min.y) * scale.y;
    if (tall < 0.6) continue;
    const reach = Math.hypot(Math.max(-b.min.x, b.max.x) * scale.x, Math.max(-b.min.z, b.max.z) * scale.z) + 2;
    if (reach > 60) continue; // something that spans the whole chunk says nothing about where
    at.setFromMatrixPosition(matrix);
    list.push({ x: at.x, z: at.z, reach, box: b, inv: matrix.clone().invert(), pad: 1.1 / Math.max(0.05, scale.x) });
  }
  return (x, y, z) => list.some((q) => {
    if (Math.abs(x - q.x) > q.reach || Math.abs(z - q.z) > q.reach) return false;
    at.set(x, y + 0.5, z).applyMatrix4(q.inv);
    const b = q.box, p = q.pad;
    return at.x > b.min.x - p && at.x < b.max.x + p && at.z > b.min.z - p && at.z < b.max.z + p;
  });
}

// Bushes, heather and big tussocks from the verge to a couple of hundred metres out: what turns a smooth
// painted slope into land with things growing on it. What grows follows the ground under it.
function* scrubItems({ terrain, k, s0, length, flora, skip, lift, taken, heather }) {
  const rnd = rng(k * 389 + 101), { half, offsets, step, level } = terrain;
  const items = [], iceland = flora === 'iceland';
  const stand = (s, d) => terrain.surfaceY(s, d) + (lift && Math.abs(d) > half ? lift(s) : 0);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  let tries = 0; // a pause every so many spots, so that a chunk can be grown over several frames
  // one card: its colour is the plant's own (`tone`), leaning by `soil` towards that of the ground (`tint`)
  const add = (name, x, y, z, height, tone, tint, lum, soil, light, broad) => {
    const c = atlas.cards[name], col = [0, 1, 2].map((i) => (1 + (Math.min(1.35, tint[i] / lum) - 1) * soil) * light * tone[i]);
    items.push({ x, y: y - height * 0.1, z, rot: rnd() * 6.3, w: height * Math.min(broad, c.aspect), h: height, cell: c.cell, c: col });
  };
  // [from, to (metres from the road edge), spacing]
  for (const [from, to, cell] of [[9, 44, 3.4], [44, 100, 5.2], [100, SCRUB_END - 10, 7.8]]) {
    for (const side of [-1, 1]) {
      for (let a = from; a < to; a += cell) {
        for (let t = 0; t < length; t += cell) {
          if ((++tries & 63) === 0) yield;
          const s = s0 + t + rnd() * cell, out = half + a + rnd() * cell, d = side * out;
          const roll = rnd(), kind = rnd();
          let lo = 0, hi = offsets.length - 1;
          while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d >= offsets[m]) lo = m; else hi = m - 1; }
          if (lo < offsets.length - 1 && d - offsets[lo] > offsets[lo + 1] - d) lo++;
          const row = terrain.row(Math.round(s / step)), j = lo, w = j * 12;
          const W = (name) => row.w[w + SURF[name]];
          if (W('paving') > 0.2 || W('snow') > 0.35) continue;
          const rockable = row.stone[j * 4 + 3];
          const lush = W('grass'), rough = W('rough'), woods = W('forest'), dry = W('dry'), canopy = W('canopy');
          const earth = W('soil') + W('stony') + W('sand') * rockable, rock = W('rock') + W('rock2');
          const beach = W('sand') * (1 - rockable);
          // growth comes in patches, with open ground between
          const patch = noise(s / 37 + side * 11, out / 29) * 0.65 + noise(s / 11 + 5, out / 9 + side * 3) * 0.35;
          const thick = smooth(0.44, 0.72, patch);
          let bush = (0.07 + 0.93 * thick) * (lush * 0.45 + rough * 0.75 + woods * 1.2 + dry * 0.6 + earth * 0.7 + rock * 0.55) + canopy * 0.85;
          let tuft = (0.3 + 0.7 * smooth(0.3, 0.65, patch)) * (lush * 0.3 + rough * 0.8 + dry * 0.9 + woods * 0.4 + earth * 0.45 + rock * 0.1) + beach * 0.05;
          if (iceland) bush *= 0.25;
          // mown and grazed ground close to the road
          bush *= smooth(9, 22, a);
          if (roll > bush + tuft) continue;
          const isBush = roll < bush;
          if (skip?.(s, d)) continue;
          // flat terraces and fields made by hand are left to their crops
          if (out < 160 && terrain.stepped(terrain.baseRow(Math.round(s / step)), j)) continue;
          const y = stand(s, d);
          if (y < level + 0.7) continue;
          if (Math.abs(stand(s, d + 1.2) - y) > (isBush ? 2.6 : 1.9)) continue; // a sheer face holds nothing
          const x = terrain.roadX(s) + d, z = -(s - s0);
          if (a < 60 && taken(x, y, z)) continue;
          const parched = dry + earth > lush + rough + woods + canopy;
          const heath = iceland || (!parched && woods + canopy < 0.15 && noise(s / 53 + 7, out / 41) > (heather ? 0.44 : 0.56));
          // heather comes in broad drifts, not one plant at a time
          const flowering = heather && heath && noise(s / 27 + side * 19, out / 17) > 0.43;
          let name, height, tone;
          const tint = [row.tint[j * 3], row.tint[j * 3 + 1], row.tint[j * 3 + 2]];
          const lum = Math.max(0.05, 0.3 * tint[0] + 0.6 * tint[1] + 0.1 * tint[2]);
          const shade = 0.78 + rnd() * 0.44;
          // the ground colours straw and tufts; leaves keep their own
          let soil = 0.45;
          if (isBush) {
            name = heath ? pick(HEATH) : parched ? pick(DRY_COUNTRY) : pick(BUSHES);
            height = heath ? 0.3 + kind * 0.45 : 0.55 + kind * kind * 1.7;
            // (further off only the larger ones count: a small one would be less than a dot)
            height *= a > 100 ? 1.9 : a > 44 ? 1.4 : 1;
            if (canopy > 0.3) height = 2.6 + kind * 3.2;
            const green = name.startsWith('bush');
            tone = flowering ? HEATHER : heath ? (kind < 0.45 ? LEAF : RUSSET) : parched ? (green ? SAGE : TWIG) : green ? LEAF : TWIG;
            soil = 0.18;
          } else {
            const straw = dry + earth * 0.7 > lush + rough * 0.6 || (rough > lush && rnd() < 0.12);
            name = straw ? pick(STRAW) : pick(GREEN);
            height = (0.22 + kind * 0.36) * (a > 44 ? 1.6 : 1);
            const fair = PALE_STRAW[name] || 1;
            tone = straw ? [0.52 * fair, 0.45 * fair, 0.38 * fair] : [0.62, 0.68, 0.56];
          }
          const light = Math.min(1.2, Math.max(0.6, 1 + (lum - 1) * 0.5)) * shade;
          add(name, x, y, z, height, tone, tint, lum, soil, light, isBush ? (flowering ? 1.9 : 1.15 + rnd() * 0.45) : 1.6);
          // a bush seldom stands alone: a smaller one or a tussock leans on it, and the outline is broken
          if (isBush && a < 100 && rnd() < 0.45) {
            const turn = rnd() * 6.3, off = height * (0.45 + rnd() * 0.4), sn = s + Math.cos(turn) * off, dn = d + Math.sin(turn) * off;
            if (Math.abs(dn) > half + 8 && !skip?.(sn, dn)) {
              const small = rnd() < 0.55 ? (parched ? 'straw0' : 'tall2') : name;
              add(small, terrain.roadX(sn) + dn, stand(sn, dn), -(sn - s0), height * (0.4 + rnd() * 0.3),
                small === 'straw0' ? DEAD : small === 'tall2' ? LEAF : tone, tint, lum, soil, light, 1.5);
            }
          }
        }
      }
    }
  }
  // small shrubs that have rooted in the cracks of rock faces, right down to the road
  for (const side of [-1, 1]) {
    for (let a = 1.4; a < 46; a += 2.1) {
      for (let t = 0; t < length; t += 2.1) {
        if ((++tries & 63) === 0) yield;
        const s = s0 + t + rnd() * 2.1, out = half + a + rnd() * 2.1, d = side * out, roll = rnd(), kind = rnd();
        const grown = 0.09 + 0.4 * smooth(0.38, 0.7, noise(s / 13 + side * 3, out / 7 + 2));
        if (iceland || roll > grown * 3) continue;
        let j = 0;
        while (j < offsets.length - 1 && offsets[j + 1] <= d) j++;
        const row = terrain.row(Math.round(s / step)), w = j * 12;
        // (where a town hands over to the cliffs some paving is still mixed in)
        if (row.stone[j * 4 + 3] < 0.45 || row.w[w + SURF.paving] > 0.45 || row.w[w + SURF.snow] > 0.2) continue;
        if (row.w[w + SURF.rock] + row.w[w + SURF.rock2] < 0.35) continue;
        if (skip?.(s, d)) continue;
        const y = stand(s, d), rise = Math.abs(stand(s, d + side * 1.2) - y);
        // (a steep face holds far more than the plan of it shows)
        if (y < level + 0.8 || rise < 0.55 || roll > grown * Math.min(3, 0.6 + rise)) continue;
        const name = row.warm[j] > 0.6 ? pick(DRY_BUSHES) : pick(BUSHES);
        const c = atlas.cards[name], height = 0.45 + kind * kind * 1.3, shade = 0.8 + rnd() * 0.4;
        const tone = name.startsWith('bush') ? LEAF : TWIG;
        items.push({
          x: terrain.roadX(s) + d, y: y - height * 0.2, z: -(s - s0), rot: rnd() * 6.3, lean: (rnd() - 0.5) * 0.5,
          w: height * Math.min(1.6, c.aspect), h: height, cell: c.cell, c: tone.map((v) => v * shade),
        });
      }
    }
  }
  return shuffle(items, [1300, 2200, 3200, 4200][detail] ?? 4200, rnd);
}

// terrain: the chunk's ground (ground-terrain.js). skip(s, d): somewhere nothing may grow.
// flora: continent or 'iceland'. Returns the meshes (all of them detail) and what to dispose of.
export function coverChunk(args) {
  const work = growCover(args);
  let step;
  do step = work.next(); while (!step.done);
  return step.value;
}

/* ---------- a little at a time ---------- */
// Growing a chunk's plants takes some tens of milliseconds, too long for one frame. A chunk is built about a
// kilometre ahead of the car and none of its plants can be seen before some 230 m (the cards are scaled to
// nothing beyond), so they are grown a few milliseconds a frame. Only what is already close (at the start,
// or after a jump along the road) is finished at once.
const SOON = 300; // metres ahead of the car within which a chunk must be complete
let jobs = [];
// attach(result) is called once with what coverChunk would have returned; cancel() if the chunk is dropped
export function coverLater(args, attach) {
  const job = { work: growCover(args), s0: args.s0, attach, cancel() { this.work = null; } };
  jobs.push(job);
  return job;
}
// call once a frame; s is where the car is, budget the milliseconds to spend on chunks that are not close yet
export function pumpCover(s, budget = 2.5) {
  if (!jobs.length) return;
  jobs = jobs.filter((j) => j.work).sort((a, b) => a.s0 - b.s0); // nearest first
  const until = performance.now() + budget;
  for (const job of jobs) {
    const now = job.s0 - s < SOON;
    if (!now && performance.now() >= until) break;
    let step;
    do step = job.work.next(); while (!step.done && (now || performance.now() < until));
    if (!step.done) break;
    job.work = null;
    job.attach(step.value);
  }
}

function* growCover({ terrain, k, s0, length, flora = 'europe', skip = null, lift = null, rockMaterial = null, solids = [], heather = false }) {
  cardGeo ||= cards();
  cardMat ||= cardMaterial(fade);
  scrubMat ||= cardMaterial(farFade, 0.34, 0.13);
  const taken = footprints(solids);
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

  let tries = 0;
  const scatter = function* (from, to, cell, far) {
    for (const side of [-1, 1]) {
      for (let a = from; a < to; a += cell) {
        for (let t = 0; t < length; t += cell) {
          if ((++tries & 127) === 0) yield;
          const s = s0 + t + rnd() * cell, out = a + rnd() * cell, d = side * out;
          const roll = rnd(), roll2 = rnd();
          const row = terrain.row(Math.round(s / step)), j = column(d), w = j * 12;
          const W = (name) => row.w[w + SURF[name]];
          if (W('paving') > 0.2 || W('canopy') > 0.3) continue;
          const green = W('grass') + W('rough') * 0.85 + W('forest') * 0.45, straw = W('dry');
          const bare = W('soil') * 1.6 + W('stony') + W('sand') * 0.9 + W('snow') * 0.15 + W('rock') * 0.2 + W('rock2') * 0.2;
          const beach = W('sand') > 0.6;
          const edge = out - half, shoulder = row.verge[j] > 0.3 && edge < 1.0 + noise(s / 6, side * 3) * 0.7;
          // thick in places and bare in others
          const clump = smooth(0.34, 0.7, noise(s / 3.7 + side * 9, out / 2.6));
          let p = (green * 0.95 + straw * 0.75 + bare * 0.16) * (0.1 + 1.7 * clump);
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
          if (drift > 0.72 && green > 0.4 && rnd() < (drift - 0.72) * 2.2) { name = bloomers[species % bloomers.length]; own = 0; size = 0.75; }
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
          const dryBlade = name.startsWith('straw');
          const col = dryBlade ? 0.7 : own ? 0.65 : 0;
          const bright = shade * (dryBlade ? 0.45 * (PALE_STRAW[name] || 1) : own ? 0.95 : 0.62);
          const warm = dryBlade ? [1, 0.9, 0.74] : [1, 1, 1];
          const tone = [0, 1, 2].map((i) => (1 + (Math.min(1.35, tint[i] / lum) - 1) * col) * Math.min(1.05, Math.max(0.55, 1 + (lum - 1) * col)) * bright * warm[i]);
          plants.push({ x, y: y - h * 0.08, z, rot: rnd() * 6.3, w: h * c.aspect, h, cell: c.cell, c: tone });
          // grass grows as tussocks: a few more blades' worth crowd about the same root
          if (own && !far && !shoulder && rnd() < 0.55) {
            for (let n = 0, more = 1 + Math.floor(rnd() * 2.4); n < more; n++) {
              const small = h * (0.45 + rnd() * 0.45), turn = rnd() * 6.3, off = 0.06 + rnd() * h * 0.6;
              const dx = Math.cos(turn) * off, dz = Math.sin(turn) * off;
              plants.push({ x: x + dx, y: y - small * 0.12, z: z + dz, rot: rnd() * 6.3, w: small * c.aspect, h: small, cell: c.cell, c: tone.map((v) => v * (0.85 + rnd() * 0.3)) });
            }
          }
          // low heather reaches down to the road
          if (heather && !far && edge > 1.6 && green > 0.3 && noise(s / 27 + side * 19, out / 17) > 0.56 && rnd() < 0.3) {
            const ling = card(rnd() < 0.5 ? 'scrub1' : 'scrub2'), lh = 0.18 + rnd() * 0.2;
            plants.push({ x: x + 0.2, y: y - lh * 0.12, z: z + 0.2, rot: rnd() * 6.3, w: lh * 1.7, h: lh, cell: ling.cell, c: HEATHER.map((v) => v * shade) });
          }
        }
      }
    }
  };
  yield* scatter(half + 0.3, half + 13, 0.78, false);
  yield* scatter(half + 13, half + 34, 1.9, true);

  // the sward: a fuzz of very small tufts beside the road, so that the ground is not a flat picture
  for (const side of detail > 1 ? [-1, 1] : []) {
    for (let a = half + 0.35; a < half + 8; a += 0.56) {
      for (let t = 0; t < length; t += 0.56) {
        if ((++tries & 127) === 0) yield;
        const s = s0 + t + rnd() * 0.56, out = a + rnd() * 0.56, d = side * out, roll = rnd();
        const row = terrain.row(Math.round(s / step)), j = column(d), w = j * 12;
        const W = (name) => row.w[w + SURF[name]];
        if (W('paving') > 0.1 || W('canopy') > 0.3) continue;
        const green = W('grass') + W('rough') * 0.9 + W('forest') * 0.4, straw = W('dry');
        let p = (green + straw * 0.8 + W('soil') * 0.2) * (0.05 + 1.35 * smooth(0.34, 0.68, noise(s / 2.3 + side * 3, out / 1.7)));
        if (row.verge[j] > 0.3 && out - half < 1.1 + noise(s / 6, side * 3) * 0.7) p *= 0.22;
        if (roll > p * 0.85 || skip?.(s, d)) continue;
        const y = stand(s, d);
        if (y < level + 0.5) continue;
        const c = card(straw > green ? pick(STRAW) : pick(GREEN));
        const tint = [row.tint[j * 3], row.tint[j * 3 + 1], row.tint[j * 3 + 2]];
        const lum = Math.max(0.05, 0.3 * tint[0] + 0.6 * tint[1] + 0.1 * tint[2]);
        const h = 0.07 + rnd() * rnd() * 0.15, bright = (0.8 + rnd() * 0.4) * (straw > green ? 0.4 : 1.05);
        plants.push({
          x: terrain.roadX(s) + d, y: y - h * 0.18, z: -(s - s0), rot: rnd() * 6.3,
          w: h * Math.min(1.8, c.aspect) * 1.4, h, cell: c.cell,
          c: [0, 1, 2].map((i) => (1 + (Math.min(1.35, tint[i] / lum) - 1) * 0.7) * Math.min(1.05, Math.max(0.55, lum)) * bright),
        });
      }
    }
  }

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

  yield;
  const meshes = [], owned = [];
  if (plants.length) {
    shuffle(plants, 9000, rnd);
    const geo = cardGeo.clone();
    const mesh = yield* instanced(geo, cardMat, plants);
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(Float32Array.from(plants, (p) => p.cell), 1));
    mesh.name = 'ground-cover';
    mesh.userData.reach = 1; // the cards have shrunk away by 72 m
    meshes.push(mesh);
    owned.push(geo, mesh);
  }
  if (rocks.length && stones.length) {
    shuffle(rocks, 1400, rnd);
    const mesh = yield* instanced(stones[((k % stones.length) + stones.length) % stones.length], stoneMat, rocks);
    mesh.name = 'ground-stones';
    mesh.userData.reach = 1;
    meshes.push(mesh);
    owned.push(mesh);
  }
  if (boulders.length && boulder && rockMaterial) {
    const mesh = yield* instanced(boulder, rockMaterial, boulders);
    mesh.name = 'ground-boulders';
    mesh.castShadow = true;
    meshes.push(mesh);
    owned.push(mesh);
  }
  // the middle distance. It stands in its own object that drops it once the whole chunk is out of range,
  // so it is not part of the near detail above.
  const far = [];
  const scrub = yield* scrubItems({ terrain, k, s0, length, flora, skip, lift, taken, heather });
  if (scrub.length) {
    const geo = cardGeo.clone();
    const mesh = yield* instanced(geo, scrubMat, scrub);
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(Float32Array.from(scrub, (p) => p.cell), 1));
    mesh.name = 'ground-scrub';
    const lod = new THREE.LOD();
    lod.position.z = -length / 2;
    mesh.position.z = length / 2;
    mesh.updateMatrix();
    lod.addLevel(mesh, 0);
    lod.addLevel(new THREE.Object3D(), SCRUB_END + 130);
    far.push(lod);
    owned.push(geo, mesh);
  }
  return { meshes, far, owned };
}
