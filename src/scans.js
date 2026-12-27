// The roadside in photo-scans (CC0, Poly Haven; tools/process-scans.mjs): patches of real grass, weeds,
// flowers, ferns and shrubs, and real rocks and dead wood, from the edge of the road to some forty metres.
//
//   plantScans(args)                    one per chunk: decides what grows there (a little each frame)
//   updateScans(scene, camera, chunks)  once a frame: draws what is near in the full model, further off in
//                                       a light one, everything else not at all
//
// What grows where is in scans-places.js, by destination; how much, by the same grid the ground is drawn
// from, so plants stand in the soil they are coloured after. Each kind of patch is one instanced mesh for
// the whole world, refilled as the car moves on.
import * as THREE from 'three';
import { hash } from './road.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { wind } from './vegetation.js';
import { noise, smooth, rng } from './places/terrain.js';
import { SURF } from './ground.js';
import { weatherize } from './weather.js';
import { quality } from './perf.js';
import { BIOMES, biomeFor, SEASONAL } from './scans-places.js';
import { rockPictures } from './rock.js';
import means from '../assets/ground/ground.json';
import meta from '../assets/scans/scans.json';
import leafUrl from '../assets/scans/leaf.webp';
import solidUrl from '../assets/scans/solid.webp';
import solidNormalUrl from '../assets/scans/solid_n.webp';
import plantsGlb from '../assets/scans/plants.glb';
import solidsGlb from '../assets/scans/solids.glb';
import grainUrl from '../assets/tex/rock_diff.jpg';

/* ---------- how far each kind is drawn: [full model up to, gone at] (metres from the camera) ---------- */
const RANGE = {
  turf: [12, 34], dryturf: [12, 34], clover: [12, 30], star: [14, 40], weeds: [14, 40], succulent: [17, 44],
  tuft: [14, 58], lush: [15, 60], tall: [17, 68], straw: [15, 60], drytuft: [15, 62], nettles: [15, 44], fern: [18, 56], broadleaf: [20, 64],
  yellow: [15, 58], daisy: [15, 60], poppy: [17, 66], orange: [15, 58], blue: [15, 58], pink: [15, 58], skyflower: [15, 58], lavender: [17, 66],
  heather: [15, 54], bush: [28, 110], shrublet: [21, 60], lowbush: [21, 60], rooibos: [24, 84], scrub: [28, 96],
  mossrock: [30, 150], boulder: [32, 160], dryrock: [32, 160], cliff: [70, 320], drycliff: [70, 320],
  stone: [15, 32], drystone: [15, 32], stump: [26, 80], log: [28, 86], twigs: [18, 42], snag: [26, 76],
  // the stones the packs set down (swapRocks): small ones, and the big ones that are seen from far off
  'mossrock@s': [22, 130], 'boulder@s': [22, 130], 'dryrock@s': [22, 130],
  'mossrock@b': [48, 430], 'boulder@b': [48, 430], 'dryrock@b': [48, 430],
};
const baseKind = (kind) => kind.split('@')[0]; // 'mossrock@b' is drawn as a mossrock
// kinds that are still worth having in the middle distance
const FAR_PLANTS = new Set(['tuft', 'lush', 'tall', 'straw', 'drytuft', 'fern', 'broadleaf', 'yellow', 'daisy', 'poppy', 'orange', 'blue', 'pink', 'skyflower', 'lavender']);
const BLOOMS = new Set(['yellow', 'daisy', 'poppy', 'orange', 'blue', 'pink', 'skyflower', 'lavender', 'star', 'clover']);
const CASTERS = new Set(['bush', 'scrub', 'rooibos', 'mossrock', 'boulder', 'dryrock', 'cliff', 'drycliff', 'stump', 'log', 'snag']);
const HARD = new Set(Object.keys(meta.solids));
const GRAIN = 26; // floats of one record: matrix 16, colour 3, soil 3, thinning number 1, spare 3

/* ================================ materials ================================ */
const shared = { uWindTime: wind.uWindTime, uWind: wind.uWind };

const VERT_PARS = /* glsl */`
  attribute float hn; attribute vec3 aSoil;
  uniform vec2 uLod; uniform float uWindTime, uWind, uBend;
  varying float vIn, vHn; varying vec3 vSoil;`;
const VERT_MAIN = /* glsl */`
  vHn = hn; vSoil = aSoil; vIn = 0.;
  #ifdef USE_INSTANCING
  {
    vec4 foot = modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.);
    float away = distance(foot.xz, cameraPosition.xz);
    vIn = smoothstep(uLod.x - 3., uLod.x + 3., away);
    if (uBend > 0.) {
      // the wind, in the plant's own turned frame: gusts cross the land as waves
      vec3 ix = normalize(instanceMatrix[0].xyz), iz = normalize(instanceMatrix[2].xyz), blow = vec3(.86, 0., .5);
      vec2 d = vec2(dot(ix, blow), dot(iz, blow));
      float t = uWindTime, travel = foot.x * .061 + foot.z * .043, own = fract(foot.x * 1.37 + foot.z * 2.11) * 6.28;
      float gust = .65 + .35 * sin(t * .83 - travel) * sin(t * .31 - travel * .5) + .25 * sin(t * 1.47 - travel * 1.9 + own);
      float bend = uBend * (.25 + 1.1 * uWind) * hn * hn;
      transformed.xz += d * bend * (.05 * gust + .025 * sin(t * 1.9 + own));
      float ph = position.x * 23. + position.z * 31.;
      transformed.xz += vec2(sin(t * 4.3 + ph), sin(t * 3.7 + ph * 1.3)) * bend * .012;
    }
    // the far end of its range: it sinks into the ground instead of popping out
    transformed *= 1. - smoothstep(uLod.y * .84, uLod.y, away);
  }
  #endif`;
const FRAG_PARS = /* glsl */`
  uniform float uSide, uGain; varying float vIn, vHn; varying vec3 vSoil;`;
// screen-door cross-fade: the full model keeps what the light one does not
const DITHER = /* glsl */`
  {
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    if (uSide > .5 ? n < vIn : uSide < -.5 ? n >= vIn : false) discard;
  }`;

// Stone and wood close to the eye: the scans' pictures are a few hundred pixels to the metre, so a fine
// grain of photographed rock is laid over them from three sides, in the colour and as relief.
const GRAIN_PARS = /* glsl */`
  uniform sampler2D uGrain; varying vec3 vStoneAt, vStoneUp;
  float stoneGrain(vec3 p, vec3 w){
    return texture2D(uGrain, p.zy * .62).g * w.x + texture2D(uGrain, p.xz * .62).g * w.y + texture2D(uGrain, p.xy * .62).g * w.z;
  }`;
const GRAIN_COLOUR = /* glsl */`
  float grainH = .41, grainNear = 1. - smoothstep(16., 40., length(vViewPosition));
  if (grainNear > 0.) {
    vec3 w = abs(normalize(vStoneUp)); w *= w * w; w /= w.x + w.y + w.z;
    grainH = stoneGrain(vStoneAt, w) * .68 + stoneGrain(vStoneAt * 3.7, w) * .32;
    diffuseColor.rgb *= mix(1., clamp(1. + (grainH - .41) * 2.8, .6, 1.4), .75 * grainNear);
  }`;
const GRAIN_RELIEF = /* glsl */`#include <normal_fragment_maps>
  if (grainNear > 0.) {
    vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
    vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1);
    vec3 slope = sign(det) * (dFdx(grainH) * r1 + dFdy(grainH) * r2);
    normal = normalize(abs(det) * normal - slope * .11 * grainNear);
  }`;

// foliage lends snow a clumpy normal for a moment, so that it lies in tufts and not as one white cap
const CLUMPED_SNOW = /* glsl */`
  vec3 litNormal = normal;
  {
    vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
    float clump = scHash(floor(vMapUv * vec2(260., 195.))) * .7 + vHn * .3;
    float lie = clamp(.3 + (clump - .5) * 1.2 + vHn * .25, 0., 1.);
    vec3 level = normalize(normal - up * dot(normal, up) + 1e-4);
    normal = normalize(up * lie + level * sqrt(1. - lie * lie));
  }
  #include <lights_physical_fragment>`;

const TRANSLUCENT = /* glsl */`#include <lights_fragment_end>
  #if NUM_DIR_LIGHTS > 0
  {
    float back = pow(saturate(dot(geometryViewDir, -directionalLights[0].direction)), 4.);
    reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * RECIPROCAL_PI * (back * .7 + .1) * vHn;
  }
  #endif`;

function decorate(material, { leaf, lod, side, gain, bend }) {
  const uniforms = { uLod: { value: new THREE.Vector2(...lod) }, uSide: { value: side }, uGain: { value: gain }, uBend: { value: bend }, ...shared };
  if (!leaf) uniforms.uGrain = { value: loadTextures().grain };
  material.userData.lod = uniforms.uLod.value;
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>${VERT_PARS}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${VERT_MAIN}`);
    // blades and petals are lit as the ground they stand on is, with some shape of their own
    if (leaf) sh.vertexShader = sh.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(mix(objectNormal, vec3(0., 1., 0.), .58));');
    else {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vStoneAt, vStoneUp;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          {
            mat4 own = modelMatrix;
            #ifdef USE_INSTANCING
              own = modelMatrix * instanceMatrix;
            #endif
            // (in the stone's own place in the world, so that the grain stays on it as the car passes)
            vStoneAt = (own * vec4(transformed, 1.)).xyz;
            vStoneUp = mat3(own) * objectNormal;
          }`);
    }
    let f = sh.fragmentShader
      .replace('#include <common>', `#include <common>${FRAG_PARS}\nfloat scHash(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>${DITHER}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= uGain;
        {
          // the foot takes the colour of the soil and the shade of what stands around it
          float soil = step(.001, vSoil.r + vSoil.g) * (1. - smoothstep(0., ${leaf ? '.45' : '.34'}, vHn));
          ${leaf ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vSoil, soil * .5);'
    : // on stone the soil is a dusting over the picture, not a flat coat of paint
    `vec3 earth = vSoil * clamp(dot(diffuseColor.rgb, vec3(.3, .6, .1)) / max(.01, dot(vSoil, vec3(.3, .6, .1))), .6, 1.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, soil * .75);`}
          diffuseColor.rgb *= mix(${leaf ? '.6' : '.5'}, ${leaf ? '1.12' : '1.'}, smoothstep(0., ${leaf ? '.55' : '.3'}, vHn));
        }`);
    if (leaf) {
      f = f
        // thin blades would melt away in the smaller copies of the picture
        .replace('#include <map_fragment>', `#include <map_fragment>
          {
            vec2 q = vMapUv * vec2(${meta.leaf[0]}., ${meta.leaf[1]}.);
            diffuseColor.a *= 1. + max(0., .5 * log2(max(dot(dFdx(q), dFdx(q)), dot(dFdy(q), dFdy(q))))) * .28;
          }`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal); nonPerturbedNormal = normal;')
        .replace('#include <lights_fragment_end>', TRANSLUCENT)
        .replace('#include <lights_physical_fragment>', CLUMPED_SNOW)
        .replace('#include <lights_fragment_begin>', 'normal = litNormal;\n#include <lights_fragment_begin>');
    }
    else {
      f = f
        .replace('#include <common>', `#include <common>${GRAIN_PARS}`)
        .replace('#include <map_fragment>', `#include <map_fragment>${GRAIN_COLOUR}`)
        .replace('#include <normal_fragment_maps>', GRAIN_RELIEF);
    }
    sh.fragmentShader = f;
  };
  material.customProgramCacheKey = () => `scans2-${leaf ? 'leaf' : 'solid'}`;
  weatherize(material);
  return material;
}

let textures = null, arrived = null;
function loadTextures() {
  if (textures) return textures;
  const loader = new THREE.TextureLoader(), waits = [];
  const load = (url, srgb) => {
    let done;
    waits.push(new Promise((resolve) => { done = resolve; }));
    const t = loader.load(url, done, undefined, done);
    t.flipY = false;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  textures = { leaf: load(leafUrl, true), solid: load(solidUrl, true), normal: load(solidNormalUrl, false), grain: load(grainUrl, false) };
  textures.grain.wrapS = textures.grain.wrapT = THREE.RepeatWrapping;
  arrived = Promise.all(waits);
  return textures;
}

// Sends the large atlases to the graphics card while something still covers the screen: left to the
// first patch that wears them, each would stop the drive for a moment a few seconds in.
export async function primeScans(renderer) {
  const t = loadTextures(), rocks = rockPictures();
  await arrived;
  for (const x of [...Object.values(t), ...rocks]) if (x.image) renderer.initTexture(x);
}

function makeMaterial(kind, lod, side) {
  const t = loadTextures();
  if (HARD.has(baseKind(kind))) {
    const m = new THREE.MeshStandardMaterial({ map: t.solid, normalMap: t.normal, roughness: 0.93, envMapIntensity: 0.6 });
    m.normalScale.set(1.1, -1.1);
    return decorate(m, { leaf: false, lod, side, gain: 1.05, bend: 0 });
  }
  const m = new THREE.MeshStandardMaterial({
    map: t.leaf, side: THREE.DoubleSide, alphaTest: 0.32, alphaToCoverage: true, roughness: 0.82, envMapIntensity: 0.5,
  });
  const stiff = kind === 'bush' || kind === 'scrub' || kind === 'rooibos' || kind === 'heather' || kind === 'succulent';
  return decorate(m, { leaf: true, lod, side, gain: 1.14, bend: stiff ? 0.45 : 1 });
}

/* ================================ geometry ================================ */
const geometries = new Map(); // 'kind~v~lod' -> BufferGeometry
function withHeight(geometry, top) {
  const p = geometry.attributes.position, hn = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) hn[i] = Math.min(1, Math.max(0, p.getY(i) / top));
  geometry.setAttribute('hn', new THREE.BufferAttribute(hn, 1));
  return geometry;
}
let loaded = false;
async function loadModels() {
  const loader = new GLTFLoader();
  for (const [bytes, info] of [[plantsGlb, meta.plants], [solidsGlb, meta.solids]]) {
    const gltf = await loader.parseAsync(bytes.slice().buffer, '');
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const [kind, v] = o.name.split('~');
      const top = info[kind].variants[v].h;
      o.geometry.computeBoundingBox();
      o.geometry.computeBoundingSphere();
      geometries.set(o.name, withHeight(o.geometry, Math.max(0.1, HARD.has(kind) ? top : top * 0.85)));
    });
  }
  loaded = true;
}
loadModels().catch((e) => console.warn('scanned plants', e));

/* ================================ planting a chunk ================================ */
const box = new THREE.Box3(), inverse = new THREE.Matrix4(), at = new THREE.Vector3(), size = new THREE.Vector3();
// where buildings, walls and the like stand: (x, y, z) => taken?
function footprints(solids) {
  const list = [];
  for (const { geometry, matrix } of solids) {
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    const b = geometry.boundingBox;
    size.setFromMatrixScale(matrix);
    const tall = (b.max.y - b.min.y) * size.y;
    if (tall < 0.6) continue;
    const reach = Math.hypot(Math.max(-b.min.x, b.max.x) * size.x, Math.max(-b.min.z, b.max.z) * size.z) + 2;
    if (reach > 60) continue;
    at.setFromMatrixPosition(matrix);
    list.push({ x: at.x, z: at.z, reach, box: b, inv: matrix.clone().invert(), pad: 0.6 / Math.max(0.05, size.x) });
  }
  return (x, y, z) => list.some((q) => {
    if (Math.abs(x - q.x) > q.reach || Math.abs(z - q.z) > q.reach) return false;
    at.set(x, y + 0.4, z).applyMatrix4(q.inv);
    const b = q.box, p = q.pad;
    return at.x > b.min.x - p && at.x < b.max.x + p && at.z > b.min.z - p && at.z < b.max.z + p;
  });
}

// Fields the packs have sown (rice, lavender, tulips, wheat, vines, flower beds): many low things set out
// in one instanced mesh. Returns (x, z) => does a crop stand there? Real grass must not grow through them.
const SPARSE = /^(grass|fern|lupine|poppy|daisy|yellow|rock|palm|barrier|post|marker|pool|lamp|scan)/;
const own = new THREE.Matrix4();
// A generator (a town chunk has tens of thousands of triangles to look at), so it works from the
// children the chunk has when it starts.
function* fieldsOf(group, floor) {
  const laid = group.children.slice();
  const cells = new Set();
  const key = (x, z) => Math.round(x) * 4096 + Math.round(z);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  // cycle tracks, yards, boardwalks, ponds: flat things laid on the ground by a pack
  for (const mesh of laid) {
    if (!mesh.isMesh || mesh.isInstancedMesh || mesh.userData.road || mesh.geometry.getAttribute('aW0')) continue;
    const p = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
    if (!p) continue;
    const count = index ? index.count : p.count;
    mesh.updateMatrix();
    for (let t = 0; t + 2 < count && t < 90000; t += 3) {
      if (t && t % 9000 === 0) yield;
      a.fromBufferAttribute(p, index ? index.getX(t) : t).applyMatrix4(mesh.matrix);
      b.fromBufferAttribute(p, index ? index.getX(t + 1) : t + 1).applyMatrix4(mesh.matrix);
      c.fromBufferAttribute(p, index ? index.getX(t + 2) : t + 2).applyMatrix4(mesh.matrix);
      ab.subVectors(b, a); ac.subVectors(c, a);
      const nx = ab.y * ac.z - ab.z * ac.y, ny = ab.z * ac.x - ab.x * ac.z, nz = ab.x * ac.y - ab.y * ac.x;
      const area = Math.hypot(nx, ny, nz);
      if (area < 0.05 || Math.abs(ny) < area * 0.8) continue; // walls, and trifles
      const cx = (a.x + b.x + c.x) / 3, cy = (a.y + b.y + c.y) / 3, cz = (a.z + b.z + c.z) / 3;
      const over = cy - floor(cx, cz);
      if (over > 0.6 || over < -0.15) continue; // roofs and decks
      const long = Math.max(ab.length(), ac.length(), b.distanceTo(c));
      const n = Math.min(60, Math.ceil(long / 0.8));
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n - i; j++) cells.add(key(a.x + (ab.x * i + ac.x * j) / n, a.z + (ab.z * i + ac.z * j) / n));
      }
    }
  }
  for (const mesh of laid) {
    if (!mesh.isInstancedMesh || mesh.count < 40 || SPARSE.test(mesh.name) || /^ground-/.test(mesh.name)) continue;
    const g = mesh.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    const tall = g.boundingBox.max.y - g.boundingBox.min.y;
    if (tall > 2.2 || tall < 0.08) continue;
    const reach = Math.min(1.1, Math.max(g.boundingBox.max.x, g.boundingBox.max.z, 0.4) * 0.7);
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, own);
      const x = own.elements[12], z = own.elements[14], r = Math.round(reach * Math.hypot(own.elements[0], own.elements[2]));
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) cells.add(key(x + a, z + b));
    }
  }
  return (x, z) => cells.size > 0 && cells.has(key(x, z));
}

const LAYER_NAMES = Object.keys(SURF);
const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3(), turn = new THREE.Quaternion(), spin = new THREE.Quaternion();
const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), scale = new THREE.Vector3();
const SEASON = { autumn: [1.14, 0.98, 0.76], winter: [1.08, 0.96, 0.8], spring: [0.97, 1.05, 0.93] };
const mixIn = (mix, r) => {
  let total = 0;
  for (const k in mix) total += mix[k];
  let x = r * total;
  for (const k in mix) if ((x -= mix[k]) < 0) return k;
  return null;
};

function* grow({ terrain, k, s0, length, group, place, segment = 0, continent = 'europe', season = '', skip = null, lift = null, solids = [] }) {
  const name = biomeFor(place, segment, continent), B = BIOMES[name] || BIOMES.meadow;
  const rnd = rng(k * 911 + 53), { half, offsets, step, level } = terrain;
  const taken = footprints(solids);
  const sown = yield* fieldsOf(group, (x, z) => {
    const s = s0 - z, d = x - terrain.roadX(s);
    return terrain.surfaceY(s, d) + (lift && Math.abs(d) > half ? lift(s) : 0);
  });
  const lists = new Map();
  const year = SEASONAL.has(name) && SEASON[season] || [1, 1, 1];
  const cover = { lush: 1, dry: 0.92, wood: 0.85, bare: 0.4, ...({
    desert: { bare: 0.16 }, canyon: { bare: 0.34 }, drymed: { bare: 0.26 }, outback: { bare: 0.34 }, steppe: { bare: 0.62, dry: 0.85 }, blacksand: { bare: 0.1 },
    savanna: { bare: 0.55 }, aegean: { bare: 0.3 }, city: { bare: 0.08, dry: 0.5 }, drytown: { bare: 0.1, dry: 0.3, lush: 0.5 }, moor: { bare: 0.65 },
    fynbos: { bare: 0.65 }, volcanic: { bare: 0.3 }, med: { bare: 0.5 }, tuscany: { bare: 0.5 }, mexico: { bare: 0.5 },
  })[name] };

  const column = (d) => {
    let lo = 0, hi = offsets.length - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (d >= offsets[m]) lo = m; else hi = m - 1; }
    return lo < offsets.length - 1 && d - offsets[lo] > offsets[lo + 1] - d ? lo + 1 : lo;
  };
  const stand = (s, d) => terrain.surfaceY(s, d) + (lift && Math.abs(d) > half ? lift(s) : 0);

  // what lies on the ground at (s, d): the shares of each sort and the colour it is drawn in
  const spot = (s, d) => {
    const row = terrain.row(Math.round(s / step)), j = column(d), w = j * 12;
    const W = (n) => row.w[w + SURF[n]];
    return {
      row, j, paving: W('paving'), snow: W('snow'), canopy: W('canopy'), verge: row.verge[j],
      lush: W('grass') + W('rough'), dry: W('dry'), wood: W('forest') + W('canopy') * 0.6,
      bare: W('soil') + W('stony') + W('sand') + (W('rock') + W('rock2')) * 0.25,
      rock: W('rock') + W('rock2') + W('stony') * 0.4, sand: W('sand'),
    };
  };
  const soilOf = (q) => {
    const c = [0, 0, 0], w = q.j * 12;
    for (let L = 0; L < 12; L++) {
      const share = q.row.w[w + L];
      if (share <= 0.01) continue;
      const mean = means[LAYER_NAMES[L]];
      for (let i = 0; i < 3; i++) {
        const tint = L === SURF.rock || L === SURF.rock2 ? q.row.stone[q.j * 4 + i] : L === SURF.snow ? 1 : q.row.tint[q.j * 3 + i];
        c[i] += share * mean[i] * (L === SURF.grass ? 0.6 * tint + 0.4 : tint);
      }
    }
    return c;
  };

  const set = (kind, s, d, y, yaw, wide, tall, lean, colour, soil, chance = rnd) => {
    const v = Math.floor(chance() * (meta.plants[kind] || meta.solids[kind]).variants.length);
    const e = 0.45;
    normal.set(-(stand(s, d + e) - stand(s, d - e)) / (2 * e) * lean, 1, (stand(s + e, d) - stand(s - e, d)) / (2 * e) * lean).normalize();
    turn.setFromUnitVectors(up, normal);
    turn.multiply(spin.setFromAxisAngle(up, yaw));
    matrix.compose(position.set(terrain.roadX(s) + d, y, -(s - s0)), turn, scale.set(wide, tall, wide));
    const key = `${kind}~${v}`;
    let list = lists.get(key);
    if (!list) lists.set(key, list = []);
    const n = list.length;
    for (let i = 0; i < 16; i++) list[n + i] = matrix.elements[i];
    list[n + 16] = colour[0]; list[n + 17] = colour[1]; list[n + 18] = colour[2];
    list[n + 19] = soil[0]; list[n + 20] = soil[1]; list[n + 21] = soil[2];
    list[n + 22] = chance(); list[n + 23] = 0; list[n + 24] = 0; list[n + 25] = 0;
  };

  // The colour a plant is given: its own, drawn towards that of the ground it stands on (by `lean`, so that
  // meadow and soil read as one growth), then the season's and a little chance.
  const tone = (kind, soil, lean, extra, chance = rnd) => {
    // (a tint named for this planting stands for the country's usual one, it is not laid on top of it)
    const own = extra || B.tints?.[kind] || [1, 1, 1], shade = 0.84 + chance() * 0.32, warm = (chance() - 0.5) * 0.12;
    const bloom = BLOOMS.has(kind), seen = (meta.plants[kind] || meta.solids[kind]).tone;
    const bright = 0.3 * soil[0] + 0.6 * soil[1] + 0.1 * soil[2], mine = 0.3 * seen[0] + 0.6 * seen[1] + 0.1 * seen[2];
    return [0, 1, 2].map((i) => {
      // hue after the ground, brightness half way there
      const hue = Math.min(1.6, Math.max(0.6, (soil[i] / Math.max(0.01, bright)) / Math.max(0.05, seen[i] / mine)));
      const light = Math.min(1.35, Math.max(0.7, Math.sqrt((bright * 1.1) / Math.max(0.01, mine * 1.25))));
      return (1 + (hue - 1) * (bloom ? lean * 0.35 : lean)) * (bloom ? 1 : light * year[i]) * own[i] * shade * (i === 0 ? 1 + warm : i === 2 ? 1 - warm : 1);
    });
  };

  /* -- the sward, the drifts of flowers -- */
  const F = B.flowers, D = B.drifts;
  const threshold = (share) => 0.5 + (0.5 - share) * 0.46;
  const density = B.density ?? 1;
  let tries = 0;
  // [from, to (metres from the road edge), spacing, share of plants]
  // (the last pass lays low turf between the tufts beside the road, where the eye is closest to the soil)
  for (const [from, to, cell, keep, far, under] of [[0.25, 7.2, 0.72, 1, 0], [7.2, 16, 1.12, 0.92, 0], [16, 40, 2.0, 0.8, 1], [0.25, 8, 1.05, 0.85, 0, 1]]) {
    for (const side of [-1, 1]) {
      for (let a = from; a < to; a += cell) {
        for (let t = 0; t < length; t += cell) {
          if ((++tries & 63) === 0) yield;
          const s = s0 + t + rnd() * cell, out = a + rnd() * cell, d = side * (half + out);
          const roll = rnd(), pickClass = rnd(), pickKind = rnd(), r4 = rnd();
          const q = spot(s, d);
          if (q.paving > 0.25 || q.snow > 0.55) continue;
          const lush = q.lush * cover.lush, dry = q.dry * cover.dry, wood = q.wood * cover.wood, bare = q.bare * cover.bare;
          const total = lush + dry + wood + bare;
          // thick in places and thin in others
          const clump = smooth(0.3, 0.72, noise(s / 4.6 + side * 9, out / 3.4));
          let p = total * density * keep * (0.3 + 1.25 * clump);
          const shoulder = q.verge > 0.3 && out < 1 + noise(s / 6, side * 3) * 0.7;
          if (shoulder) p *= 0.18;
          if (roll > p) continue;
          const sum = lush + dry + wood + bare || 1;
          let x = pickClass * sum, kind = null;
          const cls = (x -= lush) < 0 ? 'lush' : (x -= dry) < 0 ? 'dry' : (x -= wood) < 0 ? 'wood' : 'bare';
          let flower = false;
          if (under) {
            if (cls !== 'bare') kind = dry > lush ? 'dryturf' : B.lush.turf || !B.lush.dryturf ? 'turf' : 'dryturf';
            if (!kind) continue;
          }
          if (!under && F && !shoulder && q.sand < 0.5 && (cls !== 'bare' || F.share > 0.5)) {
            const run = F.run || 12;
            if (noise(s / run * 1.7 + side * 31, out / 3.6 + side) > threshold(F.share) && r4 < 0.86) {
              const which = noise(s / (run * 2.2) + side * 13 + 5, out / 11 + 3) * F.kinds.length * 2.2;
              kind = F.kinds[Math.floor(which) % F.kinds.length];
              flower = true;
            }
          }
          if (!under && !flower && D && !shoulder && out > 1.6 && noise(s / 19 + side * 23, out / 8 + 1) > threshold(D.share)) {
            kind = D.kinds[Math.floor(rnd() * D.kinds.length)];
          }
          kind ||= mixIn(B[cls], pickKind);
          if (!kind) continue;
          if (far && !FAR_PLANTS.has(kind) && kind !== 'rooibos' && kind !== 'heather') continue;
          if (skip?.(s, d)) continue;
          const y = stand(s, d);
          if (y < level + (q.sand > 0.5 ? 1.7 : 0.4)) continue;
          if (Math.abs(stand(s, d + 0.7) - y) > 0.8) continue;
          // flower beds, paddies and terraces made by hand are left to their crops
          if (B.fields && out > 3.5 && terrain.stepped(terrain.baseRow(Math.round(s / step)), q.j)) continue;
          const xw = terrain.roadX(s) + d, z = -(s - s0);
          if (taken(xw, y, z) || (out > 1.8 && sown(xw, z))) continue;
          const soil = soilOf(q);
          // taller and shorter stretches; short by the road, as if mown now and then
          const swell = noise(s / 8.5 + side * 41, out / 5.5 + 7);
          const nearRoad = 0.66 + 0.34 * smooth(0.4, B.mown ? 9 : 2.6, out);
          let h = (0.78 + 0.66 * rnd()) * (0.78 + 0.56 * swell) * nearRoad * (shoulder ? 0.6 : 1) * (under ? 0.75 : 1);
          if (B.mown) h *= 0.7;
          let w = (0.92 + 0.46 * rnd()) * (far ? 1.55 : 1) * Math.max(0.8, Math.min(1.1, nearRoad + 0.25));
          if (flower) h *= 0.95 + 0.3 * rnd();
          if (D && D.kinds.includes(kind)) { h *= D.scale; w *= D.scale * 1.2; }
          if (kind === 'fern' || kind === 'broadleaf') { h *= 1.05; w *= 1.05; }
          set(kind, s, d, y - 0.015 - 0.02 * h, rnd() * 6.283, w, h, 0.7, tone(kind, soil, kind === 'fern' || kind === 'broadleaf' ? 0.2 : 0.55), soil);
        }
      }
    }
  }

  // What gathers at the foot of a big stone: chips broken from it, and grass in the lee where nothing mows
  // or grazes. It ties the stone into the ground instead of leaving it sitting on top. (A stream of its own:
  // what grows elsewhere does not move.)
  const lee = rng(k * 613 + 29);
  const skirt = (sn, d, reach, tint) => {
    const chips = 3 + Math.floor(lee() * 5), turf = B.wood.fern && lee() < 0.3 ? 'fern' : B.lush.turf ? 'tuft' : 'drytuft';
    for (let c = 0; c < chips + 4; c++) {
      const a = lee() * 6.283, r = reach * (0.8 + lee() * 0.45), plant = c >= chips;
      const s2 = sn + Math.cos(a) * r, d2 = d + Math.sin(a) * r;
      if (Math.abs(d2) < half + 0.5) continue;
      const q = spot(s2, d2);
      if (q.paving > 0.25 || q.snow > 0.55) continue;
      const soil = soilOf(q), y = stand(s2, d2), sc = 0.5 + lee() * lee() * 2;
      if (plant) {
        if (q.lush + q.dry + q.wood < 0.25 || y < level + 0.4) continue;
        const h = 0.35 + lee() * 0.45;
        set(turf, s2, d2, y - 0.03, lee() * 6.283, 0.55 + lee() * 0.4, h, 0.5, tone(turf, soil, 0.55, null, lee), soil, lee);
      } else {
        const info = meta.solids.stone.variants[0];
        set('stone', s2, d2, y - 0.3 * info.h * sc, lee() * 6.283, sc, sc * (0.6 + lee() * 0.5), 0.8,
          greyed('stone', [0, 1, 2].map((i) => (tint?.[i] ?? 1) * (0.85 + 0.3 * lee())), tint), soil, lee);
      }
    }
  };

  /* -- rocks, bushes, dead wood -- */
  for (const [kind, per100, from, to, o = {}] of B.extras) {
    const [lo, hi] = o.scale || [0.7, 1.15], herd = o.herd || 1, hard = HARD.has(kind);
    const many = per100 * ((to - from) * length * 2 / 100) / ((herd + 1) / 2);
    const count = Math.floor(many) + (rnd() < many % 1 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      if ((++tries & 15) === 0) yield;
      // (more of them near the road, where they are seen)
      const s = s0 + rnd() * length, side = rnd() < 0.5 ? -1 : 1, out = from + Math.pow(rnd(), 1.35) * (to - from);
      const members = 1 + Math.floor(rnd() * rnd() * herd * 1.6), big = rnd();
      for (let n = 0; n < members; n++) {
        const grow = n ? 0.35 + rnd() * 0.45 : 1;
        const sc = (lo + (hi - lo) * big * big) * grow;
        const spread = hard && kind !== 'stone' ? 1.5 * sc + 0.2 : kind === 'stone' ? 0.5 : 1.1;
        const sn = s + (n ? (rnd() - 0.5) * spread * 2.4 : 0), on = out + (n ? (rnd() - 0.5) * spread * 2 : 0);
        const info = (meta.plants[kind] || meta.solids[kind]).variants[0];
        const clear = kind === 'stone' ? 0.15 : Math.min(3.5, info.r * sc * 0.9);
        if (on < Math.max(from, clear * 0.9)) continue;
        const d = side * (half + on), q = spot(sn, d);
        if (q.paving > 0.25 || q.snow > 0.6) continue;
        if (o.on === 'wood' && q.wood + q.canopy < 0.22) continue;
        if (o.on === 'steep' && (q.row.stone[q.j * 4 + 3] < 0.5 || Math.abs(stand(sn, d + side * 2) - stand(sn, d - side * 2)) < 2.2)) continue;
        if (skip?.(sn, d)) continue;
        const y = stand(sn, d);
        if (y < level + 0.3) continue;
        if (B.fields && on > 3.5 && terrain.stepped(terrain.baseRow(Math.round(sn / step)), q.j)) continue;
        const xw = terrain.roadX(sn) + d, z = -(sn - s0);
        if (taken(xw, y, z) || (on > 1.8 && sown(xw, z))) continue;
        const soil = soilOf(q);
        const tall = sc * (hard ? 0.75 + rnd() * 0.45 : 0.85 + rnd() * 0.35);
        const sink = hard ? (o.sink ?? 0.1) * info.h * tall : 0.03;
        const tint = o.tint || (hard && kind !== 'log' && kind !== 'stump' && kind !== 'twigs' && kind !== 'snag' ? B.rockTint : null);
        const colour = hard
          ? greyed(kind, [0, 1, 2].map((c) => (tint?.[c] ?? 1) * (0.84 + 0.3 * rnd())), tint)
          : tone(kind, soil, 0.25, o.tint);
        set(kind, sn, d, y - sink, rnd() * 6.283, sc, tall, hard ? 0.85 : 0.35, colour, soil);
        if ((kind === 'mossrock' || kind === 'boulder' || kind === 'dryrock') && sc > 0.42 && on < 26) skirt(sn, d, info.r * sc * 0.9, tint);
      }
    }
  }

  /* -- where water meets the land: stones in and out of it, so that the edge is not one ruled line -- */
  if (!B.fields && !B.mown && level > -50) {
    for (const side of [-1, 1]) {
      for (let t = 0; t < length; t += 1.1) {
        if ((++tries & 15) === 0) yield;
        const s = s0 + t + rnd() * 1.1;
        let dry = stand(s, side * (half + 1.5)) - level;
        for (let out = 3; out < 46 && dry > 0; out += 1.5) {
          const wet = stand(s, side * (half + out)) - level;
          if (wet > 0) { dry = wet; continue; }
          // (the crossing, found between the last dry sample and the first wet one)
          const edge = out - 1.5 + 1.5 * dry / (dry - wet);
          for (let n = 0; n < 4; n++) {
            if (rnd() > 0.7) continue;
            const on = edge + (rnd() - 0.55) * 1.5, d = side * (half + on), sn = s + (rnd() - 0.5) * 1.4;
            const big = rnd(), kind = big > 0.86 ? B.rock || 'mossrock' : 'stone';
            const sc = kind === 'stone' ? 0.7 + rnd() * 1.6 : 0.2 + rnd() * 0.4;
            const y = stand(sn, d);
            // (a dip in the road's own gravel shoulder is not a shore: wet stones there read as litter)
            if (on < 4 || y > level + 0.6 || skip?.(sn, d)) continue;
            const xw = terrain.roadX(sn) + d, z = -(sn - s0);
            if (taken(xw, y, z)) continue;
            // (river stones are washed pale unless the country's rock is dark)
            const info = meta.solids[kind].variants[0], wetStone = 0.7 + rnd() * 0.5, tint = B.rockTint || [1.3, 1.26, 1.2];
            set(kind, sn, d, Math.max(y, level - 0.04) - 0.25 * info.h * sc, rnd() * 6.283, sc, sc * (0.6 + rnd() * 0.4), 0.5, greyed(kind, tint.map((v) => v * wetStone), B.rockTint), [0, 0, 0]);
          }
          break;
        }
      }
    }
  }

  /* -- what a built rock face has shed, and what has taken root on its ledges (group.userData.scree:
        { s, d, y?, kind, size, tall, sink, tint }; y only for things on a ledge above the ground) -- */
  const strewn = rng(k * 389 + 71);
  for (const it of group.userData.scree || []) {
    if ((++tries & 31) === 0) yield;
    const kind = it.kind || B.rock || 'mossrock', hard = HARD.has(kind);
    const info = (meta.plants[kind] || meta.solids[kind]).variants[0];
    const sc = it.size ?? 1, tall = sc * (it.tall ?? 1), grounded = it.y === undefined;
    const y = (it.y ?? stand(it.s, it.d)) - (it.sink ?? 0.15) * info.h * tall;
    const soil = soilOf(spot(it.s, it.d));
    const tint = it.tint || (hard ? B.rockTint : null);
    const colour = hard ? greyed(kind, [0, 1, 2].map((c) => (tint?.[c] ?? 1) * (0.84 + 0.3 * strewn())), tint)
      : tone(kind, soil, 0.3, it.tint, strewn);
    set(kind, it.s, it.d, y, strewn() * 6.283, sc, tall, grounded ? 0.8 : 0, colour, grounded ? soil : [0, 0, 0], strewn);
  }

  const data = [];
  for (const [key, list] of lists) data.push({ key, kind: key.split('~')[0], values: Float32Array.from(list) });
  // the height of the ground at a place of the chunk, for bedding the packs' stones into it
  const ground = (x, z) => { const s = s0 - z; return stand(s, x - terrain.roadX(s)); };
  const earth = (x, z) => soilOf(spot(s0 - z, x - terrain.roadX(s0 - z)));
  return { data, ground, earth, biome: name, rock: B.rock || 'mossrock', rockTint: B.rockTint || null, cards: B.cards ?? (name === 'city' ? 0.8 : 0.45) };
}

/* ---------- a little at a time ---------- */
let jobs = [], serial = 0;
// args: { terrain, k, s0, length, group, place, segment, continent, season, skip, lift, solids }
export function plantScans(args) {
  const job = { work: grow(args), group: args.group };
  jobs.push(job);
  return job;
}
function pump(budget, camera) {
  if (!jobs.length) return;
  // (a chunk that has been dropped is no longer in the scene)
  jobs = jobs.filter((j) => j.work && j.group.parent);
  if (!jobs.length) return;
  // nearest first
  jobs.sort((a, b) => b.group.position.z - a.group.position.z);
  const until = performance.now() + budget;
  for (const job of jobs) {
    // (a chunk far down the road can wait; what is already close, at a start or after a jump, cannot)
    const ahead = camera.position.z - job.group.position.z;
    const now = ahead < 160;
    if (!now && performance.now() >= until) continue;
    let step;
    do step = job.work.next(); while (!step.done && (now || performance.now() < until));
    if (!step.done) continue;
    job.work = null;
    step.value.id = ++serial;
    job.group.userData.scans = step.value;
  }
}

/* ================================ drawing ================================ */
const root = new THREE.Group();
root.name = 'scans';
root.userData.plants = []; // (the forest looks through the groups of the scene for things to grow: not here)
const pools = new Map(); // 'kind~v~lod' -> pool
const materials = new Map(); // 'kind~lod' -> material

function material(kind, lod) {
  const key = `${kind}~${lod}`;
  let m = materials.get(key);
  if (!m) materials.set(key, m = makeMaterial(kind, RANGE[kind] || [24, 60], lod ? -1 : 1));
  return m;
}

function pool(key, kind, lod, need) {
  const id = `${key}~${lod}`;
  let p = pools.get(id);
  if (p && p.capacity >= need) return p;
  const geometry = geometries.get(id.replace(/@\w/, ''));
  if (!geometry) return null;
  const capacity = Math.max(32, 2 ** Math.ceil(Math.log2(need + 8)));
  p?.dispose();
  const g = new THREE.BufferGeometry();
  g.index = geometry.index;
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
  const soil = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aSoil', soil);
  const mesh = new THREE.InstancedMesh(g, material(kind, lod), capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  mesh.name = `scan-${id}`;
  mesh.frustumCulled = false; // only what can be seen is put in
  mesh.receiveShadow = true;
  mesh.castShadow = !lod && CASTERS.has(baseKind(kind));
  mesh.count = 0;
  root.add(mesh);
  p = {
    mesh, soil, capacity, count: 0,
    dispose() { root.remove(mesh); mesh.dispose(); g.dispose(); },
  };
  pools.set(id, p);
  return p;
}

const eye = new THREE.Vector3(), facing = new THREE.Vector3(), lastEye = new THREE.Vector3(1e9, 0, 0), lastFacing = new THREE.Vector3();
let signature = '';
const staged = new Map(); // 'key~lod' -> [record offsets...] reused each time

function fill(camera, chunks) {
  const reach = quality.lodDistance, share = Math.min(1, quality.vegetation + 0.05);
  camera.getWorldDirection(facing);
  const fl = Math.hypot(facing.x, facing.z) || 1, fx = facing.x / fl, fz = facing.z / fl;
  // a wide lens sees further round to the sides
  const half = Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect) + 0.22;
  const cone = Math.cos(Math.min(Math.PI * 0.9, half));
  for (const s of staged.values()) s.n = 0;
  const list = (key, kind, lod) => {
    let s = staged.get(`${key}~${lod}`);
    if (!s) staged.set(`${key}~${lod}`, s = { key, kind, lod, n: 0, values: [], index: [], offset: [] });
    return s;
  };
  for (const c of chunks.values()) {
    const scans = c.group.userData.scans;
    if (!scans) continue;
    const off = c.group.position;
    const gap = Math.max(0, eye.z - off.z, off.z - 80 - eye.z); // along the road
    if (gap > 430 * reach) continue;
    for (const { key, kind, values } of scans.data) {
      const range = RANGE[kind] || [24, 60];
      const near = range[0] * reach, far = range[1] * reach;
      if (gap > far) continue;
      const soft = !HARD.has(baseKind(kind));
      const a = list(key, kind, 0), b = list(key, kind, 1);
      for (let i = 0; i < values.length; i += GRAIN) {
        const dx = values[i + 12] + off.x - eye.x, dz = values[i + 14] + off.z - eye.z, d2 = dx * dx + dz * dz;
        if (d2 > far * far) continue;
        if (soft && values[i + 22] > share) continue;
        const d = Math.sqrt(d2);
        // (slot 23 holds the reach of a big stone, whose edge may be in view when its middle is not)
        if (d > 11 && dx * fx + dz * fz + values[i + 23] < cone * d) continue;
        // (a band is in both: the shader shares it out between them, pixel by pixel)
        if (d < near + 5) { a.values[a.n] = values; a.index[a.n] = i; a.offset[a.n++] = off; }
        if (d > near - 5) { b.values[b.n] = values; b.index[b.n] = i; b.offset[b.n++] = off; }
      }
    }
  }
  for (const [id, s] of staged) {
    const p = s.n ? pool(s.key, s.kind, s.lod, s.n) : pools.get(id);
    if (!p) continue;
    const m = p.mesh.instanceMatrix.array, c = p.mesh.instanceColor.array, soil = p.soil.array;
    for (let n = 0; n < s.n; n++) {
      const values = s.values[n], i = s.index[n], off = s.offset[n];
      for (let k = 0; k < 16; k++) m[n * 16 + k] = values[i + k];
      m[n * 16 + 12] += off.x; m[n * 16 + 13] += off.y; m[n * 16 + 14] += off.z;
      for (let k = 0; k < 3; k++) { c[n * 3 + k] = values[i + 16 + k]; soil[n * 3 + k] = values[i + 19 + k]; }
    }
    p.mesh.count = s.n;
    p.mesh.visible = s.n > 0;
    for (const a of [p.mesh.instanceMatrix, p.mesh.instanceColor, p.soil]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, Math.max(1, s.n) * a.itemSize);
      a.needsUpdate = true;
    }
    // (nothing of a dropped chunk is kept alive)
    s.values.length = s.index.length = s.offset.length = s.n;
  }
}

// The rock scans come from brown country. Where the place's stone is limestone, granite or basalt (a
// tint that is not warm) most of the brown is taken out, keeping the brightness.
function greyed(kind, colour, placeTint) {
  const t = meta.solids[kind]?.tone;
  if (!t || !placeTint || placeTint[2] < placeTint[0] * 0.8) return colour;
  const lum = 0.3 * t[0] + 0.6 * t[1] + 0.1 * t[2];
  return colour.map((v, c) => v * (1 + (lum / t[c] - 1) * 0.7));
}

/* ---------- rocks the packs have set down, in scanned shapes ---------- */
const ROCKISH = /boulder|^rock(~\d+)?$|_rock\d*$|_gran\d*$|_bigrock$/;
// outcrops that a pack builds as several blocks in one mesh: each block gets a scan of its own
const HEAPS = /^(sp_crag|hl_rocks)$/;
const corner = new THREE.Vector3(), stretch = new THREE.Matrix4(), placed = new THREE.Matrix4(), centre = new THREE.Vector3(), dims = new THREE.Vector3(), hue = new THREE.Color();
const shift = new THREE.Matrix4(), faceUp = new THREE.Vector3();

// a pack's tint was chosen for the pack's own picture: on a photograph it only leans the colour
function calm(c) {
  const lum = Math.max(0.01, 0.3 * c.r + 0.6 * c.g + 0.1 * c.b), light = Math.min(1.1, Math.max(0.4, lum));
  return [c.r, c.g, c.b].map((v) => (1 + (Math.min(1.7, v / lum) - 1) * 0.5) * light);
}

// The box of every separate block of a mesh (blocks share no corners with one another).
function blocksOf(geometry) {
  if (geometry.userData.blocks) return geometry.userData.blocks;
  const p = geometry.attributes.position, index = geometry.index, parent = new Int32Array(p.count).map((_, i) => i);
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
  const join = (a, b) => { parent[find(a)] = find(b); };
  const seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) * 500)},${Math.round(p.getY(i) * 500)},${Math.round(p.getZ(i) * 500)}`;
    if (seen.has(key)) join(i, seen.get(key)); else seen.set(key, i);
  }
  for (let t = 0; t < (index ? index.count : p.count); t += 3) {
    const a = index ? index.getX(t) : t, b = index ? index.getX(t + 1) : t + 1, c = index ? index.getX(t + 2) : t + 2;
    join(a, b); join(a, c);
  }
  const boxes = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const r = find(i);
    let b = boxes.get(r);
    if (!b) boxes.set(r, b = new THREE.Box3());
    b.expandByPoint(v.fromBufferAttribute(p, i));
  }
  return (geometry.userData.blocks = [...boxes.values()]);
}

// Each stone becomes a scanned one stretched over its box, one record in the chunk's scans: it is culled,
// drawn light or full by its own distance, and lowered until its foot is in the ground.
function swapRocks(group, scans) {
  if (!loaded || scans.seen === group.children.length) return false;
  const rocks = group.children.filter((m) => m.isInstancedMesh && (ROCKISH.test(m.name) || HEAPS.test(m.name)));
  const kind = scans.rock, variants = meta.solids[kind].variants.length;
  const lists = new Map();
  const gone = [];
  for (const mesh of rocks) {
    const source = mesh.userData.near || mesh.geometry;
    if (!source.boundingBox) source.computeBoundingBox();
    const heap = HEAPS.test(mesh.name), boxes = heap ? blocksOf(source) : [source.boundingBox];
    // (a landform that happens to be called a rock stays as its pack made it)
    if (boxes.length > 40 || boxes.some((b) => Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z) > 9)) continue;
    let h = 0;
    for (const ch of mesh.name) h = (h * 31 + ch.charCodeAt(0)) | 0;
    mesh.updateMatrix();
    for (let n0 = 0; n0 < mesh.count * boxes.length; n0++) {
      const i = Math.floor(n0 / boxes.length), to = boxes[n0 % boxes.length];
      const v = Math.abs(h + i * 7 + (n0 % boxes.length) * 3) % variants;
      const geometry = geometries.get(`${kind}~${v}~0`);
      const from = geometry.boundingBox;
      const sx = (to.max.x - to.min.x) / (from.max.x - from.min.x), sy = (to.max.y - to.min.y) / (from.max.y - from.min.y), sz = (to.max.z - to.min.z) / (from.max.z - from.min.z);
      const mean = Math.cbrt(sx * sy * sz), limit = (q) => Math.min(mean * 1.5, Math.max(mean * 0.66, q));
      const lx = limit(sx), ly = limit(sy), lz = limit(sz);
      stretch.makeScale(lx, ly, lz).setPosition(
        (to.min.x + to.max.x) / 2 - ((from.min.x + from.max.x) / 2) * lx,
        to.min.y - from.min.y * ly,
        (to.min.z + to.max.z) / 2 - ((from.min.z + from.max.z) / 2) * lz);
      mesh.getMatrixAt(i, placed);
      placed.premultiply(mesh.matrix).multiply(stretch);
      // its foot, height and reach in the chunk
      from.getCenter(centre); from.getSize(dims);
      const e = placed.elements;
      const tall = dims.y * Math.hypot(e[4], e[5], e[6]);
      const radius = 0.5 * Math.max(dims.x * Math.hypot(e[0], e[1], e[2]), dims.z * Math.hypot(e[8], e[9], e[10]));
      corner.set(centre.x, from.min.y, centre.z).applyMatrix4(placed);
      // (the blocks of an outcrop keep the places their pack gave them, leaning on one another)
      if (scans.ground && !heap) {
        const g = scans.ground(corner.x, corner.z), r = radius * 0.7;
        // (one that stands well clear of the ground was put on a wall or a ledge on purpose)
        if (corner.y - g < 0.35 + tall * 0.4) {
          const gw = scans.ground(corner.x - r, corner.z), ge = scans.ground(corner.x + r, corner.z), gn = scans.ground(corner.x, corner.z - r), gs = scans.ground(corner.x, corner.z + r);
          const gx = (ge - gw) / Math.max(0.5, 2 * r), gz = (gs - gn) / Math.max(0.5, 2 * r);
          if (Math.hypot(gx, gz) > 0.55) {
            // on a steep face a level slab hangs in the air downhill: it is laid back against the face
            turn.setFromUnitVectors(up, faceUp.set(-gx, 1, -gz).normalize());
            placed.premultiply(shift.makeTranslation(-corner.x, -corner.y, -corner.z))
              .premultiply(shift.makeRotationFromQuaternion(turn))
              .premultiply(shift.makeTranslation(corner.x - faceUp.x * tall * 0.22, g - faceUp.y * tall * 0.22, corner.z - faceUp.z * tall * 0.22));
          } else {
            const want = Math.min(g - tall * 0.16, Math.min(g, gw, ge, gn, gs) + tall * 0.08);
            if (want < corner.y) e[13] -= corner.y - Math.max(want, corner.y - tall * 0.5);
          }
        }
      }
      // (a heap is a handful of middling blocks: the light model from a couple of dozen metres is enough)
      const tag = !heap && Math.max(tall, radius * 2) > 1.7 ? 'b' : 's';
      const key = `${kind}@${tag}~${v}`;
      let list = lists.get(key);
      if (!list) lists.set(key, list = []);
      const n = list.length;
      for (let k = 0; k < 16; k++) list[n + k] = e[k];
      if (mesh.instanceColor) mesh.getColorAt(i, hue); else hue.setRGB(1, 1, 1);
      const c = greyed(kind, calm(hue), scans.rockTint);
      // (the packs' outcrops are pale weathered stone, paler than the mossy boulders of the scans)
      if (heap) for (let k = 0; k < 3; k++) c[k] *= 1.3;
      list[n + 16] = c[0]; list[n + 17] = c[1]; list[n + 18] = c[2];
      // (a stone on the ground is dusted with the earth it lies in)
      const bedded = scans.ground && corner.y - scans.ground(corner.x, corner.z) < 0.5;
      const soil = bedded && scans.earth ? scans.earth(corner.x, corner.z) : [0, 0, 0];
      list[n + 19] = soil[0]; list[n + 20] = soil[1]; list[n + 21] = soil[2];
      list[n + 22] = 0; list[n + 23] = radius; list[n + 24] = 0; list[n + 25] = 0;
      // and the big ones have shed chips about their feet
      if (!heap && bedded && radius > 0.45 && radius < 4) {
        for (let k = 0; k < 5; k++) {
          const a = hash(corner.x * 3.1 + corner.z + k * 7.7) * 6.283, r = radius * (0.85 + hash(k + corner.z * 5.3) * 0.45);
          const x = corner.x + Math.cos(a) * r, z = corner.z + Math.sin(a) * r, sc = 0.5 + hash(x * 9.1 + k) * 1.3;
          const chip = Math.abs(h + i * 3 + k) % meta.solids.stone.variants.length, info = meta.solids.stone.variants[chip];
          shift.makeRotationY(a * 3).scale(faceUp.set(sc, sc * 0.8, sc)).setPosition(x, scans.ground(x, z) - 0.3 * info.h * sc, z);
          let bits = lists.get(`stone~${chip}`);
          if (!bits) lists.set(`stone~${chip}`, bits = []);
          const m = bits.length;
          for (let q = 0; q < 16; q++) bits[m + q] = shift.elements[q];
          const under = scans.earth ? scans.earth(x, z) : soil;
          bits.push(c[0], c[1], c[2], under[0], under[1], under[2], 0, 0, 0, 0);
        }
      }
    }
    // the mesh and the lighter twin that world.js draws at a distance are both spent
    gone.push(mesh, ...group.children.filter((m) => m !== mesh && m.isInstancedMesh && m.instanceMatrix === mesh.instanceMatrix));
  }
  if (gone.length) group.remove(...gone);
  scans.seen = group.children.length;
  for (const [key, list] of lists) scans.data.push({ key, kind: key.split('~')[0], values: Float32Array.from(list) });
  return lists.size > 0;
}

export function updateScans(scene, camera, chunks) {
  if (root.parent !== scene) scene.add(root);
  // The cube camera of the car's reflections (90 degrees a face) goes without: the pools are not culled by
  // the renderer, so half a million triangles of grass would be drawn again for a few pixels of paint.
  root.visible = camera.fov > 0 && camera.fov < 89;
  if (!root.visible) return;
  pump(1.6, camera);
  if (!loaded) return;
  let now = '';
  for (const c of chunks.values()) {
    const scans = c.group.userData.scans;
    if (!scans) continue;
    // (ground-cover.js adds its fallen boulders some frames later)
    if (swapRocks(c.group, scans)) signature = '';
    now += `${scans.id},${Math.round(c.group.position.z)};`;
    // the flat cards of ground-cover.js step back where real plants stand
    for (const m of c.detail) if (m.name === 'ground-cover') m.count = Math.ceil(m.instanceMatrix.count * scans.cards);
  }
  now += `${quality.level}/${camera.fov | 0}`;
  eye.setFromMatrixPosition(camera.matrixWorld);
  camera.getWorldDirection(facing);
  if (now === signature && eye.distanceToSquared(lastEye) < 6.5 && facing.dot(lastFacing) > 0.992) return;
  signature = now;
  lastEye.copy(eye);
  lastFacing.copy(facing);
  fill(camera, chunks);
}

// counts for tests and the frame budget
export function scanStats() {
  let instances = 0, triangles = 0, draws = 0;
  for (const p of pools.values()) {
    if (!p.mesh.count) continue;
    draws++;
    instances += p.mesh.count;
    triangles += p.mesh.count * p.mesh.geometry.index.count / 3;
  }
  return { instances, triangles, draws };
}
