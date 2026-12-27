import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD_HALF, roadX, roadY, groundY, biomeAt, hash, route } from './road.js';
import { canvas, toTexture } from './textures.js';
import { createRoadSurface, lift } from './roadsurface.js';
import { steady, quality } from './perf.js';
import { place, region } from './regions.js';
import { parkingBay } from './parking.js';
import { hasTram, inTramCorridor } from './places/tram.js';
import { initStructures } from './structures.js';
import { weatherize } from './weather.js';
import { Forest, plantMaterial, swayByHeight } from './vegetation.js';
import { groundMaterial, setGroundDetail } from './ground.js';
import { Terrain, columns } from './ground-terrain.js';
import { coverLater, pumpCover } from './ground-cover.js';
import { plantScans, updateScans } from './scans.js';
import { canyonSide, canyonMaterial } from './canyon.js';

export const CHUNK = 80;
const AHEAD = 13, BEHIND = 2, DETAIL_AHEAD = 4;
// the small plants a struggling machine draws fewer of
const SOWN = /^(ground-|grass|fern|poppy|daisy|lupine|yellow)/;
const NEAR_ONLY = ['grass0', 'grass1', 'grass2', 'grass3', 'grass4', 'fern0', 'fern1', 'fern2', 'fern3'];

let lighting, M, G, structures, surface, forest;
const white = new THREE.Color('#ffffff');
const rgb = (r, g, b) => new THREE.Color(r, g, b);

/* ---------- materials ---------- */
// scanned ground plants: cut-out, lit as a volume and moving in the wind
const groundPlant = (map, color = '#ffffff') => plantMaterial({
  map, color, side: THREE.DoubleSide, alphaTest: 0.28, alphaToCoverage: true, envMapIntensity: 0.45,
}, { leaves: true });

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

// the outline of a concrete road barrier, drawn out along the box of the photographed one
function barrierProfile(model) {
  model.computeBoundingBox();
  const b = model.boundingBox, h = b.max.y, w = b.max.z - b.min.z, mid = (b.min.z + b.max.z) / 2;
  const shape = new THREE.Shape([[-0.5, 0], [0.5, 0], [0.5, 0.1], [0.2, 0.36], [0.13, 1], [-0.13, 1], [-0.2, 0.36], [-0.5, 0.1]].map(([z, y]) => new THREE.Vector2(z * w, y * h)));
  return new THREE.ExtrudeGeometry(shape, { depth: b.max.x - b.min.x, bevelEnabled: false }).rotateY(Math.PI / 2).translate(b.min.x, 0, mid);
}

function scanned(part, crease) {
  let g = part.geometry.clone();
  g.deleteAttribute('normal');
  if (crease) g = toCreasedNormals(g, crease);
  else g.computeVertexNormals();
  return g;
}

function build(A, scene) {
  surface = createRoadSurface();
  const [glow, gg] = canvas(128, 128);
  const r = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = r; gg.fillRect(0, 0, 128, 128);

  M = {
    road: surface.road,
    ground: groundMaterial(),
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
    // the same wall as a plain profile of a few dozen triangles, for chunks further off
    barrierLow: [barrierProfile(A.models.barrier[0].geometry), new THREE.MeshStandardMaterial({ color: '#8f8a80', roughness: 0.92 })],
    pole: [mergeGeometries([
      new THREE.CylinderGeometry(0.09, 0.15, 8, 10).translate(0, 4, 0),
      new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8).rotateZ(Math.PI / 2).translate(-1.2, 8, 0),
    ]), M.metal],
    lamp: [new THREE.BoxGeometry(0.8, 0.14, 0.34).translate(-2.4, 7.93, 0), M.lamp],
    pool: [new THREE.PlaneGeometry(11, 15).rotateX(-Math.PI / 2), M.pool],
    post: [new THREE.BoxGeometry(0.09, 0.75, 0.09).translate(0, 0.37, 0), M.metal],
    marker: [new THREE.BoxGeometry(0.12, 1.1, 0.12).translate(0, 0.55, 0), M.marker],
  };
  // (copied as they are: spreading them would model every rock and cliff at once)
  Object.defineProperties(G, Object.getOwnPropertyDescriptors(structures.parts));
  A.models.grass.forEach((p, i) => { G[`grass${i}`] = [swayByHeight(puff(scanned(p), 0, -0.1, 0)), groundPlant(p.map, '#d9d4a8')]; });
  A.models.fern.forEach((p, i) => { G[`fern${i}`] = [swayByHeight(puff(scanned(p), 0, -0.3, 0), 2), groundPlant(p.map)]; });
}

/* ---------- chunk generation ---------- */
const dummy = new THREE.Object3D();
const FLORA = { usa: 'north-america', europe: 'europe', japan: 'asia', iceland: 'iceland' };
const INLAND_WALK = { usa: [10.2, 17.8], europe: [9.3, 13.2], japan: [8.7, 11.3] }; // as in props.js

// per region: [beach layer, tint, inland layer, tint] and [mountain layer, tint, rock tint]
const LAND = {
  usa: { coast: ['sand', [1, 1, 1], 'soil', [1, 1.05, 0.9]], hills: ['sand', [1.35, 0.72, 0.45], [1.5, 0.66, 0.42]] },
  europe: { coast: ['sand', [1, 0.95, 0.9], 'meadow', [1, 1.1, 0.85]], hills: ['meadow', [0.9, 1.35, 0.6], [1, 1.02, 1.05]] },
  japan: { coast: ['sand', [0.82, 0.78, 0.72], 'meadow', [0.8, 1.05, 0.65]], hills: ['meadow', [0.8, 1.1, 0.65], [0.75, 0.75, 0.72]] },
  iceland: { coast: ['sand', [0.13, 0.14, 0.17], 'meadow', [1.25, 1.2, 0.55]], hills: ['meadow', [1.2, 1.35, 0.45], [0.34, 0.36, 0.38]] },
};

// what lies on the ground at a vertex, for ground-terrain.js
function groundLook(s, d, y) {
  const [coast, city, hills] = biomeAt(s);
  const id = region().id, land = LAND[id];
  const a = Math.abs(d);
  const mix = [];
  const add = (layer, tint, w) => { if (w > 0) mix.push([layer, tint, w]); };
  // coast: beach on the sea side and by the road, greenery inland
  const [beachTex, beachTint, inTex, inTint] = land.coast;
  if (d < 0 || a < 12) add(beachTex, beachTint, coast);
  else add(inTex, inTint, coast);
  // city paving is grey, with a pale kerb right beside the road
  const urban = a < 7.8 ? 1.2 : a < 14 ? 0.55 : 0.32;
  add('paving', [urban, urban, urban], city);
  // mountains: rock takes over on high or steep ground
  const [hillTex, hillTint, rockTint] = land.hills;
  const rocky = id === 'usa' ? Math.min(1, Math.max(0, (y - roadY(s) - 1.5) / 4))
    : Math.min(1, Math.max(0, (y - roadY(s) - 22 + 9 * Math.sin(s / 33 + d / 11)) / 14));
  const soft = hills * (1 - rocky);
  if (a < 9) { add(hillTex, hillTint, soft * 0.65); add('sand', beachTint, soft * 0.35); }
  else add(hillTex, hillTint, soft);
  add('rock', rockTint, hills * rocky);
  return {
    mix, steep: hills > 0.5 ? rockTint : null, verge: 1 - city, relief: 1 - city,
    forest: id === 'europe' || id === 'japan' ? hills : 0, shade: y < 1.2 ? 0.55 : 1,
  };
}

const terrain = new Terrain({
  chunk: CHUNK, offsets: columns(ROAD_HALF, [7.6]), half: ROAD_HALF,
  roadX, roadY, base: groundY, describe: groundLook,
});
const surfaceY = (s, d) => terrain.surfaceY(s, d) + (Math.abs(d) > ROAD_HALF ? lift(s) : 0);

// One stretch of the built-in roads, in stages: the caller may spread them over frames. `group` is
// already in the scene (hidden), so that the planting jobs that start here are not taken for orphans.
// Returned early (return()), it frees what it had made.
function* buildChunk(k, group) {
  const s0 = k * CHUNK;
  const owned = [], detail = [], rocks = [];
  let coverJob = null, done = false;
  try {
  const addMesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; group.add(m); owned.push(geo); return m; };

  const paved = surface.chunk({ k, s0, length: CHUNK });
  group.add(...paved.meshes);
  owned.push(...paved.owned);
  detail.push(...paved.detail);
  yield;
  addMesh(terrain.geometry(k), M.ground);
  yield;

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
  const rock = (s, d, size, color) => put('rock', s, d, { rot: turn(), scale: uni(size), sink: 0.25, color });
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
  const redRock = rgb(3, 1.35, 0.85);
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
    } else if (scene === 'city') {
      avenue('broad', 16, 6, 0.6); // this city is New York: no palms on its pavements
    } else {
      for (let i = 0; i < 26; i++) rock(inChunk(), side() * (10 + rnd() * 45), 0.4 + rnd() * rnd() * 4, redRock);
      shrubs(14, 9.5, 34, 1.1, sage);
      shrubs(10, 12, 80, 1.5, scrub);
      for (let i = 0; i < 5; i++) tree('airy', inChunk(), side() * (13 + rnd() * 30), 2.6 + rnd() * 2.4, rgb(1.12, 0.8, 0.72));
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
    } else if (scene === 'city') {
      avenue('broad', 9, 7, 0.85);
    } else {
      for (let i = 0; i < 100; i++) tree('fir', inChunk(), side() * (15 + Math.pow(rnd(), 1.3) * 140), 7 + rnd() * 10);
      for (let i = 0; i < 14; i++) tree('broad', inChunk(), side() * (13 + rnd() * 60), 5 + rnd() * 5, rgb(1.05, 1.12, 0.9));
      shrubs(16, 9.5, 28, 1.2);
      for (let i = 0; i < 10; i++) rock(inChunk(), side() * (12 + rnd() * 40), 0.4 + rnd() * rnd() * 2.5);
      ferns(9, 0.6);
    }
  } else if (id === 'japan') {
    if (scene === 'coast') {
      for (let i = 0; i < 18; i++) tree('pine', inChunk(), 11 + Math.pow(rnd(), 1.3) * 80, 5 + rnd() * 5);
      for (let i = 0; i < 8; i++) tree('sakura', inChunk(), 11 + rnd() * 40, 5 + rnd() * 3);
      for (let i = 0; i < 8; i++) tree('fir', inChunk(), 30 + rnd() * 90, 7 + rnd() * 6, rgb(0.82, 0.95, 0.8));
      shrubs(14, 10, 40, 1.3, undefined, inland);
      // (on Shonan the coast train's sea wall stands where the nearest rocks would lie)
      const clear = hasTram() ? 21 : 16;
      for (let i = 0; i < 14; i++) rock(inChunk(), -(clear + rnd() * 24), 0.6 + rnd() * 2.2, rgb(0.7, 0.7, 0.68));
    } else if (scene === 'city') {
      avenue('sakura', 14, 5.5, 0.55);
    } else {
      avenue('sakura', 9, 6, 0.9);
      for (let i = 0; i < 26; i++) tree('sakura', inChunk(), side() * (18 + rnd() * 70), 6 + rnd() * 5);
      for (let i = 0; i < 80; i++) tree('fir', inChunk(), side() * (26 + Math.pow(rnd(), 1.3) * 130), 9 + rnd() * 10, rgb(0.78, 0.92, 0.8), 0.72);
      shrubs(10, 12, 30, 1.2);
      ferns(12, 0.7);
    }
  } else if (scene === 'coast') {
    for (let i = 0; i < 26; i++) rock(inChunk(), -(13 + rnd() * 30), 0.3 + rnd() * rnd() * 3, darkRock);
    for (let i = 0; i < 12; i++) rock(inChunk(), 12 + rnd() * 80, 0.5 + rnd() * 2.5, mossRock);
  } else if (scene === 'city') {
    for (let i = 0; i < 4; i++) tree('broad', inChunk(), side() * (12 + rnd() * 20), 3 + rnd() * 2);
    shrubs(6, 10, 24, 1);
  } else {
    // highland stones: not many, lying in groups, pale with lichen (dark identical lumps read as molehills)
    for (let i = 0; i < 7; i++) {
      const s = inChunk(), d = side() * (11 + Math.pow(rnd(), 1.4) * 70), tint = rnd() < 0.6 ? rgb(0.95, 1.08, 0.7) : rgb(0.82, 0.82, 0.8);
      rock(s, d, 0.5 + rnd() * rnd() * 1.6, tint);
      for (let j = Math.floor(rnd() * 3); j > 0; j--) rock(s + (rnd() - 0.5) * 5, d + (rnd() - 0.5) * 4, 0.2 + rnd() * 0.5, tint);
    }
    shrubs(10, 10, 50, 0.8, rgb(1.15, 1.05, 0.7));
  }

  yield;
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
    region: id, weights: [coast, city, hills], k, s0, length: CHUNK, rnd, add, roadX, roadY: (s) => roadY(s) + lift(s), groundY: surfaceY,
    // beach huts step back behind the coast train
    put: hasTram() ? (name, s, d, o) => (name === 'st_uminoie' ? put(name, s, d - 6, { ...o, y: surfaceY(s, d - 6) + 0.1 }) : put(name, s, d, o)) : put,
  });

  // the desert canyon's walls: bedded red rock in front of the slopes, its rubble and the shrubs on its
  // benches (a side a frame)
  const scree = [], walls = [];
  for (const sd of id === 'usa' ? [-1, 1] : []) {
    yield;
    const wall = yield* canyonSide({ k, s0, length: CHUNK, side: sd, roadX, roadY: (s) => roadY(s) + lift(s), surfaceY, hillsAt: (s) => biomeAt(s)[2] });
    if (!wall) continue;
    walls.push(wall);
    scree.push(...wall.scree);
    for (const b of wall.shrubs) put(b.name, b.s, b.d, { y: b.y, rot: b.s * 7.3, scale: uni(b.scale) });
  }
  if (walls.length) {
    // both sides as one draw call, in a near and a far version
    const [near, lod] = ['near', 'lod'].map((v) => {
      const g = mergeGeometries(walls.map((w) => w[v]));
      walls.forEach((w) => w[v].dispose());
      g.computeBoundingSphere();
      owned.push(g);
      return g;
    });
    const mesh = new THREE.Mesh(lod, canyonMaterial());
    mesh.name = 'canyon';
    Object.assign(mesh.userData, { near, lod, reach: 3 });
    mesh.receiveShadow = true; // (like the ground it stands for, it throws no shadow of its own)
    group.add(mesh);
    detail.push(mesh);
  }
  group.userData.scree = scree; // strewn by scans.js with the rest of the roadside
  // is (s, d) inside a wall (between where its rubble starts and the slopes behind it)?
  const inWall = (s, d, reach = 0) => walls.some((w) => Math.sign(d) === w.side && Math.abs(d) < 54
    && Math.abs(d) + reach > w.edges[Math.min(CHUNK, Math.max(0, Math.round(s - s0)))] - 0.3);
  // boulders that would now stick out of the rock face are left out
  if (walls.length && lists.rock) {
    lists.rock = lists.rock.filter(({ m }) => {
      const s = s0 - m.elements[14];
      return !inWall(s, m.elements[12] - roadX(s), 0.9 * Math.hypot(m.elements[0], m.elements[2]));
    });
    if (!lists.rock.length) delete lists.rock;
  }

  yield;
  // grass, weeds, flowers and stones beside the road
  // nothing grows through the paving of a town, a parking bay or the seaside footway that props.js lays
  const walk = INLAND_WALK[id];
  const nearBay = (s, d) => (Math.abs(d) < 13 && (lift(s) > 0.15 || parkingBay(s, Math.sign(d), 0.5)))
    || (biomeAt(s)[0] > 0.5 && ((d < -8 && d > -12.7) || (walk && d > walk[0] - 0.3 && d < walk[1] + 0.3)))
    || (hasTram() && inTramCorridor(s, d));
  const solids = [];
  for (const [name, items] of Object.entries(lists)) {
    const geometry = G[name]?.[0];
    if (geometry && !/^(grass|fern)/.test(name)) for (const it of items) solids.push({ geometry, matrix: it.m });
  }
  // (grown over the following frames, see ground-cover.js)
  // photo-scanned plants and rocks beside the road (scans.js; a little each frame)
  const bare = walls.length ? (s, d) => nearBay(s, d) || inWall(s, d) : nearBay;
  plantScans({ terrain, k, s0, length: CHUNK, group, place: `${id}-${scene}`, continent: FLORA[id], skip: bare, lift, solids });
  coverJob = coverLater(
    { terrain, k, s0, length: CHUNK, flora: FLORA[id], skip: bare, lift, rockMaterial: M.rock, solids },
    (cover) => {
      // (one at a time: a paved chunk grows nothing, and add() with nothing to add logs an error)
      for (const m of [...cover.meshes, ...cover.far]) {
        m.traverse((o) => { if (o.material) weatherize(o.material); });
        group.add(m);
      }
      detail.push(...cover.meshes);
      owned.push(...cover.owned);
    },
  );

  yield;
  // the light of the built-in buildings, reflector tabs on the posts, paper lanterns under the blossom
  owned.push(...lighting.chunk(group, { lists, parts: G, region: id, weights: [coast, city, hills], s0, roadX, roadY }));

  for (const [name, items] of Object.entries(lists)) {
    const [geo, material] = G[name];
    const mesh = new THREE.InstancedMesh(geo, material, items.length);
    mesh.name = name; // the forest recognises the desert juniper and prickly pear by it, and replants them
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
    if (name === 'barrier') {
      // swapped by distance with the rocks' twins (a pair each: the full one, the light one)
      const low = new THREE.InstancedMesh(...G.barrierLow, items.length);
      low.instanceMatrix = mesh.instanceMatrix;
      low.boundingSphere = mesh.boundingSphere;
      low.receiveShadow = true;
      rocks.push(mesh, low);
      group.add(low);
      owned.push(low);
    }
  }
  group.traverse((o) => { if (o.material) weatherize(o.material, o.material === M.road); });
  steady(group); // instanced meshes keep their shader programs from frame to frame
  done = true;
  return { group, owned, detail, rocks, plants, coverJob };
  } finally {
    if (!done) { // dropped half built
      coverJob?.cancel();
      owned.forEach((o) => o.dispose());
    }
  }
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
    this.origin = 0;
    this.job = null;
    this.compile = null; // (object) -> promise, set by the game once it can compile ahead
    // trees pick their level of detail for the exact camera of each frame
    const before = scene.onBeforeRender;
    scene.onBeforeRender = (renderer, sc, camera, target) => {
      before.call(sc, renderer, sc, camera, target);
      forest.update(renderer, camera, this.chunks, this.details ? quality.lodDistance : 0.65);
      updateScans(scene, camera, this.chunks);
    };
    this.reset();
  }

  // Drops every chunk so the next update builds the newly chosen place.
  reset() {
    this.abandon();
    for (const c of this.chunks.values()) {
      c.coverJob?.cancel();
      this.scene.remove(c.group);
      c.owned.forEach((o) => o.dispose());
    }
    this.chunks.clear();
    this.held = null;
    terrain.reset();
  }

  // A stretch under construction: { k, group, steps }. Hidden until it is whole.
  begin(k) {
    const group = new THREE.Group();
    group.visible = false;
    group.position.z = -(k * CHUNK - this.origin); // the planting jobs that start before it is whole order by it
    this.scene.add(group);
    return { k, group, steps: route ? route.chunkSteps(k, group) : buildChunk(k, group) };
  }

  // Runs stages of the job until `ms` have passed (always at least one). True when the stretch is whole.
  advance(job, ms) {
    const until = performance.now() + ms;
    let step;
    try {
      do step = job.steps.next(); while (!step.done && performance.now() < until);
    } catch (e) { // forget the stretch, so that it is begun afresh rather than taken for finished
      this.job = null;
      this.scene.remove(job.group);
      throw e;
    }
    if (!step.done) return false;
    this.chunks.set(job.k, step.value);
    return true;
  }

  abandon() {
    const job = this.job;
    if (!job) return;
    this.job = null;
    job.steps.return();
    this.scene.remove(job.group);
  }

  // what a destination borrows: shared materials, parts and the forest
  library() { return { M, G, forest }; }

  // shows a finished stretch: next frame while driving (after compile(), if the game gave one)
  reveal(group, later) {
    if (!later) { group.visible = true; return; }
    const ready = this.compile?.(group);
    if (ready) ready.then(() => { group.visible = true; });
    else this.held = group;
  }

  // true once every chunk around the car is in place
  full(s) {
    const first = Math.floor(s / CHUNK) - BEHIND;
    for (let k = first; k <= first + BEHIND + AHEAD; k++) if (!this.chunks.has(k)) return false;
    return true;
  }

  // origin: distance that maps to z = 0, kept near the car to avoid float jitter.
  // stream: the car is driving, so a new stretch may be built over several frames.
  update(s, origin, budget = 1, stream = false) {
    this.origin = origin;
    const here = Math.floor(s / CHUNK), first = here - BEHIND, last = first + BEHIND + AHEAD;
    for (const [k, c] of this.chunks) {
      if (k < first || k > last) {
        c.coverJob?.cancel();
        this.scene.remove(c.group);
        c.owned.forEach((o) => o.dispose());
        this.chunks.delete(k);
      }
    }
    // While driving, a new stretch (a kilometre off) is built a stage or two per frame, shown a frame after
    // it is whole (that frame sends it to the graphics card), and only once its new materials are compiled.
    if (this.held) { this.held.visible = true; this.held = null; }
    if (this.job && (this.job.k < first || this.job.k > last || this.chunks.has(this.job.k))) this.abandon();
    if (this.job) this.job.group.position.z = -(this.job.k * CHUNK - origin);
    let built = 0;
    const spread = stream && budget === 1 && this.chunks.size > 0;
    for (let k = first; k <= last && budget > 0; k++) {
      if (this.chunks.has(k)) continue;
      // one that is close already (a jump, a start) cannot wait
      const later = spread && k - here > 3;
      if (this.job && this.job.k !== k) {
        if (later) k = this.job.k; // finish what was begun
        else this.abandon();
      }
      const job = this.job ||= this.begin(k);
      budget--;
      built++;
      if (!this.advance(job, later ? 3 : Infinity)) break;
      this.job = null;
      this.reveal(job.group, later);
    }
    // nothing to build this frame: get the ground of the next chunk ready bit by bit
    if (budget > 0) (route ? route.terrain : terrain).prepare(last + 1);
    // the plants of chunks built earlier; next to nothing in a frame that has just built one
    pumpCover(s, built ? 0.5 : 2.5);
    setGroundDetail(quality.level);
    for (const [k, c] of this.chunks) {
      c.group.position.z = -(k * CHUNK - origin);
      const near = this.details && k - here <= Math.min(DETAIL_AHEAD, quality.detailChunks) && here - k <= 1;
      for (const m of c.detail) {
        if (m.userData.lod) { // not detail to hide: a lighter model takes over further off
          m.geometry = near && k - here <= (m.userData.reach ?? DETAIL_AHEAD) ? m.userData.near : m.userData.lod;
          continue;
        }
        m.visible = near && k - here <= (m.userData.reach ?? DETAIL_AHEAD); // small things end sooner
        // thin the grass out towards the edge of its range (and on machines that are struggling)
        const share = (k - here > 2 ? 0.6 : 1) * (SOWN.test(m.name) ? quality.vegetation : 1);
        m.count = Math.ceil(m.instanceMatrix.count * share);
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
