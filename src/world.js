import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD_HALF, roadX, roadY, groundY, biomeAt, hash, route } from './road.js';
import { canvas, toTexture } from './textures.js';
import { createRoadSurface, lift } from './roadsurface.js';
import { steady, quality } from './perf.js';
import { place, region } from './regions.js';
import { parkingBay } from './parking.js';
import { initStructures } from './structures.js';
import { weatherize } from './weather.js';
import { Forest, plantMaterial, swayByHeight, clumpGeometry } from './vegetation.js';

export const CHUNK = 80;
const AHEAD = 13, BEHIND = 2, DETAIL_AHEAD = 4;
const FLOWERS = ['lupine', 'poppy', 'daisy', 'yellow'];
const SWARDS = ['grass_a', 'grass_b'];
const NEAR_ONLY = ['grass0', 'grass1', 'grass2', 'grass3', 'grass4', 'fern0', 'fern1', 'fern2', 'fern3', ...SWARDS, ...FLOWERS];

let lighting, M, G, structures, surface, forest;
const white = new THREE.Color('#ffffff');
const rgb = (r, g, b) => new THREE.Color(r, g, b);

/* ---------- materials ---------- */
// scanned ground plants: cut-out, lit as a volume and moving in the wind
const groundPlant = (map, color = '#ffffff') => plantMaterial({
  map, color, side: THREE.DoubleSide, alphaTest: 0.28, alphaToCoverage: true, envMapIntensity: 0.45,
}, { leaves: true });

// sand / forest floor / paving / meadow are blended by weight; whatever is left is bare rock
function groundMaterial(T) {
  const m = new THREE.MeshStandardMaterial({ map: T.sand, normalMap: T.groundNor, vertexColors: true, roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, {
      uGround: { value: T.ground }, uPaving: { value: T.paving }, uMeadow: { value: T.meadow }, uRock: { value: T.rock },
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 splat; varying vec4 vSplat; varying float vHeight;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat; vHeight = position.y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>',
        '#include <common>\nuniform sampler2D uGround, uPaving, uMeadow, uRock; varying vec4 vSplat; varying float vHeight;')
      .replace('#include <map_fragment>', `
        float stone = clamp(1. - dot(vSplat, vec4(1.)), 0., 1.);
        vec3 albedo = texture2D(map, vMapUv).rgb * vSplat.x + texture2D(uGround, vMapUv).rgb * vSplat.y
          + texture2D(uPaving, vMapUv).rgb * vSplat.z + texture2D(uMeadow, vMapUv * .5).rgb * vSplat.w
          + texture2D(uRock, vec2(vMapUv.y * .45, vHeight / 11.)).rgb * stone
          * (1. + .28 * sin(vHeight * .83) * sin(vHeight * .29 + 1.3));
        // large soft patches hide the texture repeating
        float patches = texture2D(uGround, vMapUv * .061).g;
        diffuseColor.rgb *= albedo * (.65 + patches * 1.6);`);
  };
  return m;
}

/* ---------- geometry ---------- */
// Light leaf cards as if the whole crown were one rounded volume.
function puff(geo, cx, cy, cz) {
  const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i) - cx, p.getY(i) - cy, p.getZ(i) - cz).normalize();
    v.y += 0.6;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}

function scanned(part, crease) {
  let g = part.geometry.clone();
  g.deleteAttribute('normal');
  if (crease) g = toCreasedNormals(g, crease);
  else g.computeVertexNormals();
  return g;
}

function build(A, scene) {
  const T = A.tex;
  surface = createRoadSurface();
  const [glow, gg] = canvas(128, 128);
  const r = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = r; gg.fillRect(0, 0, 128, 128);

  M = {
    road: surface.road,
    ground: groundMaterial(T),
    rock: new THREE.MeshStandardMaterial({ map: A.models.boulder[0].map, roughness: 0.95 }),
    barrier: new THREE.MeshStandardMaterial({ map: A.models.barrier[0].map, roughness: 0.9 }),
    metal: new THREE.MeshStandardMaterial({ color: '#6d727c', roughness: 0.4, metalness: 0.85 }),
    marker: new THREE.MeshStandardMaterial({ color: '#d8a21c', roughness: 0.6 }),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffd9a0' }),
    pool: new THREE.MeshBasicMaterial({
      map: toTexture(glow, { repeat: false }), color: '#ffb366', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }),
  };

  structures = initStructures(A);
  forest = new Forest(scene, A.foliage);
  forest.materials.forEach((m) => weatherize(m));
  G = {
    rock: [scanned(A.models.boulder[0]), M.rock],
    rockLow: [scanned(A.models.boulderLow[0]), M.rock],
    barrier: [scanned(A.models.barrier[0], Math.PI / 5), M.barrier],
    pole: [mergeGeometries([
      new THREE.CylinderGeometry(0.09, 0.15, 8, 10).translate(0, 4, 0),
      new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8).rotateZ(Math.PI / 2).translate(-1.2, 8, 0),
    ]), M.metal],
    lamp: [new THREE.BoxGeometry(0.8, 0.14, 0.34).translate(-2.4, 7.93, 0), M.lamp],
    pool: [new THREE.PlaneGeometry(11, 15).rotateX(-Math.PI / 2), M.pool],
    post: [new THREE.BoxGeometry(0.09, 0.75, 0.09).translate(0, 0.37, 0), M.metal],
    marker: [new THREE.BoxGeometry(0.12, 1.1, 0.12).translate(0, 0.55, 0), M.marker],
    ...structures.parts,
  };
  A.models.grass.forEach((p, i) => { G[`grass${i}`] = [swayByHeight(puff(scanned(p), 0, -0.1, 0)), groundPlant(p.map, '#d9d4a8')]; });
  A.models.fern.forEach((p, i) => { G[`fern${i}`] = [swayByHeight(puff(scanned(p), 0, -0.3, 0), 2), groundPlant(p.map)]; });
  const petals = plantMaterial({
    map: forest.cards, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: true, envMapIntensity: 0.5,
  }, { leaves: true });
  for (const name of FLOWERS) G[name] = [clumpGeometry(name), petals];
  for (const name of SWARDS) G[name] = [clumpGeometry(name, 1.05), petals];
}

/* ---------- chunk generation ---------- */
const OFFSETS = [-600, -300, -150, -90, -60, -48, -42, -36, -30, -25, -20, -14, -10, -7.6, -ROAD_HALF, ROAD_HALF, 7.6, 10, 14, 20, 25, 30, 36, 42, 48, 60, 90, 130, 180, 260, 400, 600];
const STEP = 20; // segments per chunk
const dummy = new THREE.Object3D();

function ribbon(s0, offsets, yFn, uvFn, extra, skip) {
  const pos = [], uv = [], idx = [], attrs = {}, sizes = {};
  const n = offsets.length;
  for (let i = 0; i <= STEP; i++) {
    const s = s0 + (i * CHUNK) / STEP;
    for (const d of offsets) {
      const y = yFn(s, d);
      pos.push(roadX(s) + d, y, -(s - s0));
      uv.push(...uvFn(s, d));
      if (extra) for (const [k, v] of Object.entries(extra(s, d, y))) {
        (attrs[k] ||= []).push(...v);
        sizes[k] = v.length;
      }
    }
  }
  for (let i = 0; i < STEP; i++) {
    for (let j = 0; j < n - 1; j++) {
      if (skip === j) continue;
      const a = i * n + j, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (const [k, v] of Object.entries(attrs)) g.setAttribute(k, new THREE.Float32BufferAttribute(v, sizes[k]));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// vertex colour = tint, splat = [sand, forest floor, paving, meadow], the rest is rock
const LAND = {
  usa: { coast: ['sand', [1, 1, 1], 'soil', [1, 1.05, 0.9]], hills: ['sand', [1.35, 0.72, 0.45], [1.5, 0.66, 0.42]] },
  europe: { coast: ['sand', [1, 0.95, 0.9], 'meadow', [1, 1.1, 0.85]], hills: ['meadow', [0.9, 1.35, 0.6], [1, 1.02, 1.05]] },
  japan: { coast: ['sand', [0.82, 0.78, 0.72], 'meadow', [0.8, 1.05, 0.65]], hills: ['meadow', [0.8, 1.1, 0.65], [0.75, 0.75, 0.72]] },
  iceland: { coast: ['sand', [0.13, 0.14, 0.17], 'meadow', [1.25, 1.2, 0.55]], hills: ['meadow', [1.2, 1.35, 0.45], [0.34, 0.36, 0.38]] },
};
const CHANNEL = { sand: 0, soil: 1, paving: 2, meadow: 3 };

function groundLook(s, d, y) {
  const [coast, city, hills] = biomeAt(s);
  const land = LAND[region().id];
  const a = Math.abs(d);
  const splat = [0, 0, 0, 0], color = [0, 0, 0];
  const add = (channel, tint, weight) => {
    if (channel) splat[CHANNEL[channel]] += weight;
    for (let i = 0; i < 3; i++) color[i] += tint[i] * weight;
  };
  const verge = a < 9;
  // coast: beach on the sea side and by the road, greenery inland
  const [beachTex, beachTint, inTex, inTint] = land.coast;
  if (d < 0 || a < 12) add(beachTex, beachTint, coast);
  else add(inTex, inTint, coast);
  // city paving is grey, with a pale kerb right beside the road
  const urban = a < 7.8 ? 1.2 : a < 14 ? 0.55 : 0.32;
  add('paving', [urban, urban, urban], city);
  // mountains: rock takes over on high or steep ground
  const [hillTex, hillTint, rockTint] = land.hills;
  const rocky = region().id === 'usa' ? Math.min(1, Math.max(0, (y - roadY(s) - 1.5) / 4))
    : Math.min(1, Math.max(0, (y - roadY(s) - 22 + 9 * Math.sin(s / 33 + d / 11)) / 14));
  add(verge ? 'sand' : hillTex, verge ? beachTint : hillTint, hills * (1 - rocky));
  add(null, rockTint, hills * rocky);

  const wet = y < 1.2 ? 0.55 : 1;
  const shade = (verge ? 0.66 : 1) * wet;
  return { color: color.map((c) => c * shade), splat };
}

function surfaceY(s, d) {
  const step = CHUNK / STEP, s1 = Math.floor(s / step) * step, ts = (s - s1) / step;
  let j = 0;
  while (j < OFFSETS.length - 2 && d > OFFSETS[j + 1]) j++;
  const d0 = OFFSETS[j], d1 = OFFSETS[j + 1], td = (d - d0) / (d1 - d0);
  const at = (a, b) => (Math.abs(b) <= ROAD_HALF ? roadY(a) - 0.05 : groundY(a, b));
  const near = at(s1, d0) + (at(s1, d1) - at(s1, d0)) * td;
  const far = at(s1 + step, d0) + (at(s1 + step, d1) - at(s1 + step, d0)) * td;
  return near + (far - near) * ts + (Math.abs(d) > ROAD_HALF ? lift(s) : 0);
}

function buildChunk(k) {
  const s0 = k * CHUNK;
  const group = new THREE.Group();
  const owned = [], detail = [], rocks = [];
  const addMesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; group.add(m); owned.push(geo); return m; };

  const paved = surface.chunk({ k, s0, length: CHUNK });
  group.add(...paved.meshes);
  owned.push(...paved.owned);
  detail.push(...paved.detail);
  addMesh(ribbon(s0, OFFSETS, (s, d) => (Math.abs(d) <= ROAD_HALF ? roadY(s) - 0.05 : groundY(s, d)),
    (s, d) => [(roadX(s) + d) / 6, (s - s0 + (k & 255) * CHUNK) / 6], groundLook, OFFSETS.indexOf(-ROAD_HALF)), M.ground);

  let seed = k * 1009 + 7;
  const rnd = () => hash(seed++);
  const lists = {}, plants = [];
  const put = (name, s, d, { y, rot = 0, tilt = 0, scale = [1, 1, 1], color, sink = 0 } = {}) => {
    dummy.position.set(roadX(s) + d, (y ?? surfaceY(s, d)) - sink, -(s - s0));
    dummy.rotation.set(tilt, rot, 0);
    dummy.scale.set(...scale);
    dummy.updateMatrix();
    (lists[name] ||= []).push({ m: dummy.matrix.clone(), color });
  };
  const uni = (v) => [v, v, v];
  const inChunk = () => s0 + rnd() * CHUNK;
  const turn = () => rnd() * 6.3;
  const side = () => (rnd() < 0.5 ? -1 : 1);
  const tree = (name, s, d, h, color, width = 1) => plants.push(forest.plant(
    name, roadX(s) + d, surfaceY(s, d) - 0.1, -(s - s0), h, { rot: turn(), width, color, pick: rnd() },
  ));
  const palm = (s, d) => tree('palm', s, d, 7.5 + rnd() * 5);
  // low shrubs scattered on both sides (negative `from` keeps them on the sea side)
  const shrubs = (count, from, to, size, color, sides = side) => {
    for (let i = 0; i < count; i++) {
      const s = inChunk(), d = sides() * (from + rnd() * (to - from)), h = size * (0.6 + rnd() * 0.9);
      if (lift(s) <= 0.15 || Math.abs(d) >= 26.2) tree('bush', s, d, h, color, 1.15);
    }
  };
  // wild flowers grow in drifts
  const bloom = new THREE.Color(0.78, 0.76, 0.82);
  const meadow = (name, drifts, each, from = 9, to = 30, size = 1) => {
    for (let i = 0; i < drifts; i++) {
      const s = inChunk(), d = side() * (from + Math.pow(rnd(), 1.5) * (to - from));
      for (let j = 0; j < each; j++) {
        const h = (0.45 + rnd() * 0.45) * size;
        const sj = s + (rnd() - 0.5) * 7, dj = d + (rnd() - 0.5) * 4;
        put(name, sj, Math.sign(d) * (8.4 + Math.abs(Math.abs(dj) - 8.4)), { rot: turn(), scale: [h * 1.15, h, h * 1.15], sink: 0.06, color: bloom });
      }
    }
  };
  // a carpet of grass clumps, thickest beside the road; the sea side of a coast stays bare
  const sward = (count, color, to = 28, size = 1) => {
    for (let i = 0; i < count; i++) {
      const s = inChunk(), sd = coast > 0.5 ? 1 : side();
      const d = sd * (8.4 + Math.pow(rnd(), 1.8) * (to - 8.4));
      const h = (0.18 + rnd() * rnd() * 0.42) * size;
      put(SWARDS[i & 1], s, d, { rot: turn(), scale: [h * 1.5, h, h * 1.5], sink: 0.04, color });
    }
  };
  const rock = (s, d, size, color) => put('rock', s, d, { rot: turn(), scale: uni(size), sink: 0.25, color });
  const tufts = (count, color, size = 1) => {
    for (let i = 0; i < count; i++) {
      const s = inChunk(), sd = side();
      const d = sd * (8.7 + Math.pow(rnd(), 1.7) * (sd < 0 && coast > 0.5 ? 9 : 30));
      put(`grass${Math.floor(rnd() * 5)}`, s, d, { rot: turn(), scale: uni((3 + rnd() * 4) * size), sink: 0.06, color });
    }
  };
  const ferns = (count, chance) => {
    for (let i = 0; i < count; i++) {
      const s = inChunk(), d = side() * (10 + rnd() * 26);
      if (rnd() < chance) put(`fern${Math.floor(rnd() * 4)}`, s, d, { rot: turn(), scale: uni(1 + rnd() * 1.4), sink: 0.08 });
    }
  };
  // a row of street trees along both pavements
  const avenue = (name, gap, h, chance) => {
    for (let s = s0; s < s0 + CHUNK; s += gap) {
      for (const sd of [-1, 1]) if (rnd() < chance) tree(name, s + rnd() * 2, sd * (11 + rnd()), h + rnd() * 2);
    }
  };

  const [coast, city, hills] = biomeAt(s0 + CHUNK / 2);
  const id = region().id;
  // which scenery this chunk gets for planting; neighbours mix during a cross-fade
  const pick = rnd();
  const scene = pick < coast ? 'coast' : pick < coast + city ? 'city' : 'hills';
  const dry = rgb(1.7, 1.25, 0.7), straw = rgb(1.6, 1.35, 0.65), redRock = rgb(3, 1.35, 0.85);
  const mossRock = rgb(0.55, 0.72, 0.3), darkRock = rgb(0.32, 0.34, 0.37);
  // desert leaves are dusty: grey sage and dry olive, never the green of a garden
  const sage = rgb(1.3, 0.98, 1.0), scrub = rgb(1.5, 1.02, 0.78);
  const seaward = () => -1, inland = () => 1;

  if (id === 'usa') {
    if (scene === 'coast') {
      for (let i = 0; i < 5; i++) { palm(s0 + i * 16 + rnd() * 6, -(10 + rnd() * 3)); palm(s0 + i * 16 + 9, 10.5 + rnd() * 2); }
      for (let i = 0; i < 9; i++) palm(inChunk(), 16 + rnd() * 50);
      for (let i = 0; i < 14; i++) tree('broad', inChunk(), 30 + rnd() * 100, 5 + rnd() * 5);
      shrubs(16, 11, 40, 1.4, undefined, inland);
      for (let i = 0; i < 8; i++) rock(inChunk(), -(24 + rnd() * 18), 0.5 + rnd() * rnd() * 3);
      tufts(120);
      sward(320, rgb(0.82, 0.8, 0.56), 22, 0.75);
    } else if (scene === 'city') {
      avenue('broad', 16, 6, 0.6);
      for (let i = 0; i < 2; i++) if (rnd() < 0.6) palm(s0 + 8 + i * 40, side() * (10.8 + rnd()));
    } else {
      for (let i = 0; i < 26; i++) rock(inChunk(), side() * (10 + rnd() * 45), 0.4 + rnd() * rnd() * 4, redRock);
      tufts(150, dry, 0.7);
      shrubs(14, 9.5, 34, 1.1, sage);
      sward(200, rgb(1.45, 0.92, 0.5), 30, 0.7);
      shrubs(10, 12, 80, 1.5, scrub);
      for (let i = 0; i < 5; i++) tree('airy', inChunk(), side() * (13 + rnd() * 30), 2.6 + rnd() * 2.4, rgb(1.12, 0.8, 0.72));
      meadow('yellow', 3, 7, 9, 22, 0.7);
    }
  } else if (id === 'europe') {
    if (scene === 'coast') {
      for (let i = 0; i < 9; i++) {
        // cypresses stand in little rows
        const s = inChunk(), d = 12 + rnd() * 80;
        for (let j = 0; j < 1 + Math.floor(rnd() * 5); j++) tree('cypress', s + j * 3.2, d + rnd(), 6.5 + rnd() * 5);
      }
      for (let i = 0; i < 24; i++) tree('olive', inChunk(), 13 + Math.pow(rnd(), 1.2) * 110, 3.4 + rnd() * 2.4);
      for (let i = 0; i < 14; i++) tree('pine', inChunk(), 14 + rnd() * 140, 7 + rnd() * 5);
      shrubs(14, 10, 45, 1.3, undefined, inland);
      for (let i = 0; i < 4; i++) palm(inChunk(), -(10 + rnd() * 2));
      for (let i = 0; i < 16; i++) rock(inChunk(), -(20 + rnd() * 20), 0.6 + rnd() * rnd() * 4);
      tufts(130);
      sward(600, rgb(0.92, 0.8, 0.46));
      meadow('poppy', 4, 11);
      meadow('daisy', 2, 8);
    } else if (scene === 'city') {
      avenue('broad', 9, 7, 0.85);
    } else {
      for (let i = 0; i < 100; i++) tree('fir', inChunk(), side() * (15 + Math.pow(rnd(), 1.3) * 140), 7 + rnd() * 10);
      for (let i = 0; i < 14; i++) tree('broad', inChunk(), side() * (13 + rnd() * 60), 5 + rnd() * 5, rgb(1.05, 1.12, 0.9));
      shrubs(16, 9.5, 28, 1.2);
      for (let i = 0; i < 10; i++) rock(inChunk(), side() * (12 + rnd() * 40), 0.4 + rnd() * rnd() * 2.5);
      tufts(200, rgb(1, 1.25, 0.6));
      sward(1300, rgb(0.56, 0.66, 0.38), 32);
      ferns(20, 0.6);
      meadow('daisy', 4, 9);
      meadow('yellow', 4, 9);
    }
  } else if (id === 'japan') {
    if (scene === 'coast') {
      for (let i = 0; i < 18; i++) tree('pine', inChunk(), 11 + Math.pow(rnd(), 1.3) * 80, 5 + rnd() * 5);
      for (let i = 0; i < 8; i++) tree('sakura', inChunk(), 11 + rnd() * 40, 5 + rnd() * 3);
      for (let i = 0; i < 8; i++) tree('fir', inChunk(), 30 + rnd() * 90, 7 + rnd() * 6, rgb(0.82, 0.95, 0.8));
      shrubs(14, 10, 40, 1.3, undefined, inland);
      for (let i = 0; i < 14; i++) rock(inChunk(), -(16 + rnd() * 24), 0.6 + rnd() * 2.2, rgb(0.7, 0.7, 0.68));
      tufts(130);
      sward(420, rgb(0.62, 0.7, 0.45), 24);
    } else if (scene === 'city') {
      avenue('sakura', 14, 5.5, 0.55);
    } else {
      avenue('sakura', 9, 6, 0.9);
      for (let i = 0; i < 26; i++) tree('sakura', inChunk(), side() * (18 + rnd() * 70), 6 + rnd() * 5);
      for (let i = 0; i < 80; i++) tree('fir', inChunk(), side() * (26 + Math.pow(rnd(), 1.3) * 130), 9 + rnd() * 10, rgb(0.78, 0.92, 0.8), 0.72);
      shrubs(10, 12, 30, 1.2);
      tufts(150, rgb(1, 1.15, 0.7));
      sward(1100, rgb(0.55, 0.66, 0.4), 30);
      ferns(30, 0.7);
      meadow('yellow', 5, 11, 9, 24);
    }
  } else if (scene === 'coast') {
    for (let i = 0; i < 26; i++) rock(inChunk(), -(13 + rnd() * 30), 0.3 + rnd() * rnd() * 3, darkRock);
    for (let i = 0; i < 12; i++) rock(inChunk(), 12 + rnd() * 80, 0.5 + rnd() * 2.5, mossRock);
    tufts(150, straw, 0.75);
    sward(460, rgb(1.05, 0.86, 0.36), 30, 0.85);
    meadow('lupine', 4, 18, 9, 40, 1.4);
  } else if (scene === 'city') {
    for (let i = 0; i < 4; i++) tree('broad', inChunk(), side() * (12 + rnd() * 20), 3 + rnd() * 2);
    shrubs(6, 10, 24, 1);
    tufts(40, straw, 0.6);
    meadow('lupine', 2, 10, 9, 16, 1.3);
  } else {
    for (let i = 0; i < 60; i++) rock(inChunk(), side() * (11 + Math.pow(rnd(), 1.4) * 80), 0.4 + rnd() * rnd() * 3.5, rnd() < 0.7 ? mossRock : darkRock);
    tufts(230, straw, 0.65);
    // dwarf birch and purple lupine fields
    sward(1000, rgb(0.92, 0.82, 0.32), 36, 0.8);
    shrubs(10, 10, 50, 0.8, rgb(1.15, 1.05, 0.7));
    meadow('lupine', 7, 26, 9, 48, 1.45);
  }

  // street lamps and the rest of the street furniture are props.js's work
  const barrier = coast > 0.5 && id !== 'iceland';
  for (let s = s0; barrier && s < s0 + CHUNK; s += 1.6) {
    const rot = Math.PI / 2 - Math.atan((roadX(s + 1) - roadX(s - 1)) / 2);
    put('barrier', s, -8, { y: roadY(s) - 0.12, rot, scale: [1.02, 0.8, 0.8] });
  }
  const post = id === 'iceland' ? 'marker' : 'post';
  for (let s = s0; s < s0 + CHUNK; s += 8) {
    // no posts across the mouth of a parking bay, nor on town paving
    if (lift(s) > 0.15) continue;
    if (city < 0.5 && !barrier && !parkingBay(s, -1, 0.3)) put(post, s, -7.6, { y: roadY(s) - 0.1 });
    if (city < 0.5 && !parkingBay(s, 1, 0.3)) put(post, s, 7.6, { y: roadY(s) - 0.1 });
  }

  const add = (object, s, d, y, rotY = 0) => {
    object.position.set(roadX(s) + d, y ?? surfaceY(s, d), -(s - s0));
    object.rotation.y = rotY;
    group.add(object);
  };
  structures.populate({
    region: id, weights: [coast, city, hills], k, s0, length: CHUNK, rnd, put, add, roadX, roadY: (s) => roadY(s) + lift(s), groundY: surfaceY,
  });

  // the light of the built-in buildings, reflector tabs on the posts, paper lanterns under the blossom
  owned.push(...lighting.chunk(group, { lists, parts: G, region: id, weights: [coast, city, hills], s0, roadX, roadY }));

  for (const [name, items] of Object.entries(lists)) {
    const [geo, material] = G[name];
    const mesh = new THREE.InstancedMesh(geo, material, items.length);
    const tinted = items.some((it) => it.color);
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m);
      if (tinted) mesh.setColorAt(i, it.color || white);
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = name !== 'pool' && name !== 'lamp' && !NEAR_ONLY.includes(name);
    mesh.receiveShadow = name !== 'pool' && name !== 'lamp';
    if (NEAR_ONLY.includes(name)) detail.push(mesh);
    group.add(mesh);
    owned.push(mesh);
    if (name === 'rock') {
      // the same stones with far fewer triangles for when they are a long way off
      const low = new THREE.InstancedMesh(...G.rockLow, items.length);
      low.instanceMatrix = mesh.instanceMatrix;
      low.instanceColor = mesh.instanceColor;
      low.boundingSphere = mesh.boundingSphere;
      low.receiveShadow = true;
      rocks.push(mesh, low);
      group.add(low);
      owned.push(low);
    }
  }
  group.traverse((o) => { if (o.material) weatherize(o.material, o.material === M.road); });
  steady(group); // instanced meshes keep their shader programs from frame to frame
  return { group, owned, detail, rocks, plants };
}

export class World {
  constructor(scene, assets, lightField) {
    lighting = lightField;
    build(assets, scene);
    lighting.patch(M.road, { reflect: true, paint: true });
    lighting.patch(M.ground, { reflect: true });
    this.scene = scene;
    this.chunks = new Map();
    this.details = true;
    // trees pick their level of detail for the exact camera of each frame
    const before = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, sc, camera, target) => {
      before.call(sc, renderer, sc, camera, target);
      forest.update(renderer, camera, this.chunks, this.details ? quality.lodDistance : 0.65);
    };
    this.reset();
  }

  // Drops every chunk so the next update builds the newly chosen place.
  reset() {
    for (const c of this.chunks.values()) {
      this.scene.remove(c.group);
      c.owned.forEach((o) => o.dispose());
    }
    this.chunks.clear();
    if (route) return;
  }

  // what a destination borrows: shared materials, parts and the forest
  library() { return { M, G, forest }; }

  // true once every chunk around the car is in place
  full(s) {
    const first = Math.floor(s / CHUNK) - BEHIND;
    for (let k = first; k <= first + BEHIND + AHEAD; k++) if (!this.chunks.has(k)) return false;
    return true;
  }

  // origin: distance that maps to z = 0, kept near the car to avoid float jitter.
  update(s, origin, budget = 1) {
    const here = Math.floor(s / CHUNK), first = here - BEHIND, last = first + BEHIND + AHEAD;
    for (const [k, c] of this.chunks) {
      if (k < first || k > last) {
        this.scene.remove(c.group);
        c.owned.forEach((o) => o.dispose());
        this.chunks.delete(k);
      }
    }
    for (let k = first; k <= last && budget > 0; k++) {
      if (this.chunks.has(k)) continue;
      const c = route ? route.buildChunk(k) : buildChunk(k);
      this.scene.add(c.group);
      this.chunks.set(k, c);
      budget--;
    }
    for (const [k, c] of this.chunks) {
      c.group.position.z = -(k * CHUNK - origin);
      const near = this.details && k - here <= Math.min(DETAIL_AHEAD, quality.detailChunks) && here - k <= 1;
      for (const m of c.detail) {
        if (m.userData.lod) { // not detail to hide: a lighter model takes over further off
          m.geometry = near ? m.userData.near : m.userData.lod;
          continue;
        }
        m.visible = near;
        // thin the grass out towards the edge of its range
        m.count = k - here > 2 ? Math.ceil(m.instanceMatrix.count * 0.6) : m.instanceMatrix.count;
      }
      const sharp = k - here <= 1 && here - k <= 1;
      c.rocks.forEach((m, i) => { m.visible = i % 2 ? !sharp : sharp; });
    }
  }

  setNight(n, wet) {
    route?.setNight(n, wet);
    structures.setNight(n, wet);
    M.pool.opacity = 0.03 + n * 0.45;
    M.lamp.color.setRGB(1, 0.72, 0.42).multiplyScalar(0.5 + n * 3);
    M.road.metalness = wet * 0.15;
    surface.setNight(n);
  }
}
