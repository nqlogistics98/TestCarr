// Two-way traffic and kerbside parked vehicles, streamed around the player.
//
// Everything is simulated in the road frame: s is distance along the road and u is the
// lateral distance from the centre line on the vehicle's own carriageway, so the world
// offset is d = u * keep * dir (keep = -1 where traffic drives on the left, dir = -1
// for oncoming vehicles).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { roadX, roadY, biomeAt, hash } from './road.js';
import { place, region } from './regions.js';
import { buildVehicle, buildWheel, makeVehicleMaterials, vehicleUniforms, TRAILER_AXLE } from './vehicles.js';
import { weatherize } from './weather.js';
import { PARKING, ParkingBays, bayAt, parkingBay } from './parking.js';

const { min, max, abs, exp, floor, atan2, asin, random, sin, PI } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const rnd = (a, b) => a + random() * (b - a);
const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// The outer lane (by the kerb) is where one drives; the inner one is for passing.
// These are the built-in 14 m road; a destination brings its own lanes (setProfile).
const LANES = { IN: 1.75, OUT: 5.25, EDGE: 6.58 };
const KNOWN = new Set(['sedan', 'hatch', 'wagon', 'suv', 'pickup', 'minivan', 'van', 'kei', 'keitruck', 'boxtruck', 'semiUS', 'semiEU', 'bus', 'moto',
  'scooter', 'bicycle', 'camper', 'lifted', 'taxi']);
const BEHIND = 180, AHEAD = 620;
const ROOM = 1.2; // the least space left beside a cyclist
const BIKE_HW = 0.3;
export { PARKING, parkingBay };
const HERO = { front: 2.4, rear: 2.4, hw: 1.06 };

/* ---------- what drives where ---------- */
const MIX = {
  usa: { sedan: 22, suv: 22, pickup: 20, hatch: 5, minivan: 5, van: 6, boxtruck: 5, semiUS: 8, bus: 2, moto: 4, bicycle: 3 },
  europe: { hatch: 30, sedan: 12, wagon: 11, suv: 14, van: 10, minivan: 3, boxtruck: 4, semiEU: 7, bus: 4, moto: 4, scooter: 6, bicycle: 7 },
  japan: { kei: 22, hatch: 14, minivan: 12, sedan: 12, suv: 9, keitruck: 7, van: 7, boxtruck: 5, semiEU: 3, bus: 4, moto: 3, scooter: 8, bicycle: 8 },
  iceland: { suv: 24, lifted: 16, hatch: 17, wagon: 8, sedan: 8, pickup: 6, camper: 10, van: 5, boxtruck: 4, semiEU: 4, bus: 4, moto: 1, bicycle: 2 },
};
const SCENE_MIX = {
  coast: { keitruck: 1.2, camper: 1.3, moto: 1.3, semiUS: 0.5, semiEU: 0.5 },
  city: { bus: 2.5, semiUS: 0.15, semiEU: 0.15, boxtruck: 1.4, lifted: 0.5, camper: 0.4, bicycle: 1.5, scooter: 1.6 },
  hills: { semiUS: 1.5, semiEU: 1.2, bus: 0.7, scooter: 0.15, keitruck: 1.6, lifted: 1.6, camper: 1.6, moto: 1.8, bicycle: 0.45 },
};
const TAXIS = { usa: 17, europe: 5, japan: 11, iceland: 4 };
const PARKED_MIX = {
  usa: { sedan: 28, suv: 28, pickup: 18, hatch: 10, minivan: 8, van: 5, taxi: 4, moto: 3 },
  europe: { hatch: 38, sedan: 14, wagon: 12, suv: 14, van: 9, scooter: 9, moto: 3, bicycle: 4 },
  japan: { kei: 40, hatch: 30, keitruck: 7, scooter: 9, bicycle: 10 },
  iceland: { suv: 30, hatch: 28, lifted: 14, wagon: 12, sedan: 10, pickup: 5, camper: 6 },
};
const HEAVY = new Set(['bus', 'boxtruck', 'semiUS', 'semiEU']);

// What "a scooter" and "a motorbike" look like from country to country (and in one city).
// The type keeps its behaviour; only the model, its riders and its load differ.
const BIKE_MODELS = {
  vn: {
    scooter: [['cub', 34], ['cub2', 18], ['scooter', 22], ['scooter2', 14], ['cubCargo', 5], ['cubBasket', 4], ['cubBox', 3]],
    moto: [['cub', 5], ['cub2', 3], ['moto', 2], ['moto2', 1], ['cubCargo', 1]],
  },
  'vn-saigon': { scooter: [['cub', 30], ['cub2', 18], ['scooter', 24], ['scooter2', 16], ['cubBlossom', 6], ['cubBox', 5], ['cubCargo', 3]] },
  th: { scooter: [['scooter', 30], ['scooter2', 14], ['cub', 30], ['cub2', 14], ['cubBox', 6], ['cubCargo', 4]], moto: [['cub', 4], ['moto', 3], ['moto2', 2]] },
  id: { scooter: [['scooter', 40], ['scooter2', 24], ['cub', 24], ['cub2', 10], ['cubBasket', 4]], moto: [['cub', 4], ['moto', 3], ['moto2', 2]] },
  in: { scooter: [['scooter', 40], ['scooter2', 26], ['cub', 8], ['cubCargo', 4]], moto: [['moto', 10], ['moto2', 7], ['cubCargo', 1]] },
  np: { scooter: [['scooter', 40], ['scooter2', 22]], moto: [['moto', 10], ['moto2', 7]] },
  cn: { scooter: [['scooter', 40], ['scooterBox', 20], ['scooter2', 10], ['cubCargo', 6]] },
  kr: { scooter: [['scooter', 6], ['scooterBox', 2], ['cubBox', 3]] },
  japan: { scooter: [['scooter', 6], ['cub', 4], ['cubBox', 2]] },
  any: { scooter: [['scooter', 8], ['scooter2', 2], ['scooterBox', 1]], moto: [['moto', 6], ['moto2', 1]] },
};

// Vehicles that the destination packs name as their own and that are drawn here instead, so that they
// have glazing, riders, wheels that turn and lamps: by the pack's part name.
const LOCAL_MODELS = {
  enl_bus: { build: 'decker', paint: '#ad131b', paint2: '#e6dcb8', metal: 0.12, wide: true },
  sg_bus: { build: 'decker', paint: '#3d8c35', paint2: '#e9eae4', metal: 0.12, wide: true },
  se_bus: { build: 'bus', paint: '#1f55a5', paint2: '#e8e8e4', metal: 0.1, wide: true },
  enl_cab: { build: 'cab', paint: '#0c0e11', paint2: '#0c0e11', metal: 0.55, wide: true },
  ecz_tram: { build: 'tram', paint: '#b01a1c', paint2: '#e8e0c4', metal: 0.12, wide: true },
  lx_tram: { build: 'tramOld', paint: '#e6ab12', paint2: '#efe6c8', metal: 0.1, wide: true },
  am_ape: { build: 'ape', paint: '#2f6f8f', paint2: '#2f6f8f', metal: 0.2 },
  bk_tuktuk: { build: 'tuktuk', paint: '#1c4a9a', paint2: '#f0bd1a', metal: 0.3 },
  ag_autoT: { build: 'auto', paint: '#1f7a3a', paint2: '#e8b616', metal: 0.15 },
  ag_autoT2: { build: 'auto2', paint: '#1c6236', paint2: '#e4dcc0', metal: 0.15 },
  jp_autoT: { build: 'auto', paint: '#1f7a3a', paint2: '#e8b616', metal: 0.15 },
  kl_autoT: { build: 'auto2', paint: '#111316', paint2: '#e8b616', metal: 0.3 },
  ag_rickT: { build: 'rickshaw', paint: '#1d4a8a', paint2: '#a8261c', metal: 0.3 },
  jp_rickT: { build: 'rickshaw', paint: '#8a2a2a', paint2: '#1f6a8a', metal: 0.3 },
  vn1_cyclo: { build: 'cyclo', paint: '#1f3f7a', paint2: '#c9c2a8', metal: 0.4 },
  kb_songthaew: { build: 'songthaew', paint: '#e6e4de', paint2: '#1c62a8', metal: 0.15, wide: true },
  kb_sidecar: { build: 'sidecar', paint: '#1c3a6a', paint2: '#c8241a', metal: 0.45 },
  gw_trike: { build: 'trike', paint: '#a3261c', paint2: '#e9e9e6', metal: 0.25 },
  gl_ebike: { build: 'ebike', paint: '#2a7a86', paint2: '#e9e9e6', metal: 0.35 },
  sh_ebike: { build: 'courierCn', paint: '#1a1c20', paint2: '#e8b81a', metal: 0.35 },
  se_delivery: { build: 'courierKr', paint: '#22252a', paint2: '#c8241a', metal: 0.4 },
  bl_scooter: { build: 'sarong', paint: '#7a1c22', paint2: '#16181c', metal: 0.45 },
  bl_pickup: { build: 'bandPickup', paint: '#2a5a3a', paint2: '#2a5a3a', metal: 0.4, wide: true },
};
const BIKES = new Set(['moto', 'scooter', 'bicycle']);

// colour, how metallic, weight
const CAR_PAINT = [['#e9eaec', 0.08, 24], ['#b9bec6', 0.85, 17], ['#70757d', 0.82, 13], ['#383c43', 0.8, 9], ['#101114', 0.55, 15],
  ['#1b2f55', 0.7, 8], ['#7c1417', 0.62, 7], ['#27463a', 0.65, 3], ['#e6e1d3', 0.05, 2], ['#4d7189', 0.7, 2], ['#8b7656', 0.75, 2]];
const PALETTES = {
  kei: [['#efeee8', 0.05, 5], ['#bfd2da', 0.3, 2], ['#e3c3c0', 0.25, 2], ['#b4d2bf', 0.25, 2], ['#efe0a4', 0.1, 1], ['#9aa0a8', 0.8, 3], ['#22252b', 0.6, 2], ['#7c1a22', 0.6, 1]],
  keitruck: [['#ecebe5', 0.05, 8], ['#b9bec6', 0.8, 1], ['#3c5a46', 0.3, 1]],
  pickup: [['#8d1a15', 0.6, 3], ['#e9e9e6', 0.08, 4], ['#15161a', 0.55, 3], ['#2e4a70', 0.7, 2], ['#80848a', 0.8, 2], ['#a39274', 0.75, 1]],
  lifted: [['#e9e9e6', 0.08, 4], ['#ad1f17', 0.4, 3], ['#1c1e21', 0.55, 3], ['#35533e', 0.4, 2], ['#2b4f74', 0.5, 2], ['#cf7417', 0.25, 1]],
  van: [['#eceded', 0.06, 9], ['#b9bec6', 0.8, 2], ['#1b2f55', 0.6, 1], ['#8d1a15', 0.4, 1], ['#d6c23a', 0.1, 1]],
  camper: [['#eceae2', 0.05, 7], ['#d9cfb4', 0.1, 1], ['#8fa9a2', 0.2, 1]],
  cab: [['#eceded', 0.06, 6], ['#a3201a', 0.2, 3], ['#1d406f', 0.35, 2], ['#2f6a45', 0.2, 1], ['#e0a41c', 0.1, 1], ['#c3c7cc', 0.8, 1], ['#141518', 0.4, 1]],
  moto: [['#8d1418', 0.5, 3], ['#111215', 0.5, 4], ['#1d3f78', 0.6, 2], ['#d9d9d6', 0.2, 1], ['#31503a', 0.5, 1], ['#c95c12', 0.3, 1]],
  scooter: [['#e9e7df', 0.05, 3], ['#aed0c2', 0.15, 2], ['#a11d20', 0.2, 2], ['#16181c', 0.4, 2], ['#3f6a96', 0.4, 1], ['#e3b33c', 0.1, 1]],
  bicycle: [['#22252a', 0.5, 3], ['#9c1c1c', 0.5, 2], ['#1d4f86', 0.5, 2], ['#d8d8d4', 0.2, 1], ['#2e6b4a', 0.4, 1]],
};
const BOX_COLOURS = ['#eceded', '#eceded', '#eceded', '#c9ccd0', '#a7342a', '#2b527f', '#3d6c4b', '#d9a72b'];
const HELMETS = ['#e9e9e6', '#121316', '#121316', '#b3201a', '#d0781e', '#2b5fa8', '#e3b312'];
const BUS_LIVERY = {
  usa: [['#eceae4', '#2a4f8f'], ['#c7ccd2', '#8d2a24']], europe: [['#2f7050', '#e8e4d4'], ['#a82c26', '#e8e4d4'], ['#e8e6de', '#2b5fa8']],
  japan: [['#e8e2cc', '#2f7a52'], ['#e9e9e6', '#c4572a'], ['#d8e4ea', '#24589a']], iceland: [['#e5b414', '#1c1e22'], ['#e5b414', '#1c1e22'], ['#2b5fa8', '#e8e6de']],
};

function weighted(entries, r) {
  let total = 0;
  for (const e of entries) total += e[e.length - 1];
  let x = r * total;
  for (const e of entries) if ((x -= e[e.length - 1]) < 0) return e;
  return entries[entries.length - 1];
}

function livery(type, r1, r2, id, taxi) {
  if (type === 'taxi') {
    if (taxi) return { paint: taxi[0], metal: 0.12, paint2: taxi[1] || taxi[0] };
    if (id === 'usa') return { paint: '#e9b512', metal: 0.08, paint2: '#e9b512' };
    if (id === 'japan') return r1 < 0.6 ? { paint: '#121417', metal: 0.6, paint2: '#121417' } : { paint: r1 < 0.8 ? '#1f5a44' : '#d9a52c', metal: 0.35, paint2: '#eceae4' };
    return { paint: r1 < 0.6 ? '#e8e8e4' : '#17191d', metal: 0.15, paint2: '#e8e8e4' };
  }
  if (type === 'bus') {
    const l = BUS_LIVERY[id][floor(r1 * BUS_LIVERY[id].length)];
    return { paint: l[0], metal: 0.12, paint2: l[1] };
  }
  const key = type === 'boxtruck' || type.startsWith('semi') ? 'cab' : PALETTES[type] ? type : null;
  const [paint, metal] = weighted(key ? PALETTES[key] : CAR_PAINT, r1);
  let paint2 = paint;
  if (BIKES.has(type)) paint2 = HELMETS[floor(r2 * HELMETS.length)];
  else if (type === 'boxtruck' || type.startsWith('semi')) paint2 = BOX_COLOURS[floor(r2 * BOX_COLOURS.length)];
  else if (type === 'camper') paint2 = ['#2d4b6e', '#8d2a24', '#3d6c4b', '#d0781e'][floor(r2 * 4)];
  return { paint, metal, paint2 };
}

const colorCache = new Map();
const linear = (hex) => colorCache.get(hex) || colorCache.set(hex, new THREE.Color(hex)).get(hex);

/* ---------- instanced storage ---------- */
function instanced(geometry, material, capacity, attributes) {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (const [name, attr] of Object.entries(attributes || {})) geometry.setAttribute(name, attr);
  mesh.frustumCulled = false; // instances are culled one by one before they are written
  mesh.count = 0;
  mesh.visible = false;
  return mesh;
}
const attribute = (capacity, size) => new THREE.InstancedBufferAttribute(new Float32Array(capacity * size), size).setUsage(THREE.DynamicDrawUsage);
function commit(mesh, attributes) {
  const n = mesh.count;
  mesh.visible = n > 0;
  if (!n) return;
  for (const a of [mesh.instanceMatrix, ...(attributes || [])]) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * a.itemSize);
    a.needsUpdate = true;
  }
}

/* ---------- little shaders: contact shadow, lamp glare, light on the road ---------- */
function shadowMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv;
      void main(){
        vec2 q = abs(vUv - .5) * 2.;
        vec2 e = max(q - vec2(.45, .62), 0.) / vec2(.55, .38);
        float a = 1. - smoothstep(.05, 1., length(e));
        gl_FragColor = vec4(0., 0., 0., a * .62);
      }`,
  });
}

function glowMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms, fog: false,
    vertexShader: `attribute vec3 aColor, aDir; varying vec2 vUv; varying vec3 vCol;
      uniform float uGlare, uFar;
      void main(){
        vUv = uv;
        vec3 c = instanceMatrix[3].xyz;
        vec3 to = cameraPosition - c;
        float dist = length(to);
        float facing = smoothstep(.35, .98, dot(to / dist, aDir));
        float size = instanceMatrix[0].x * max(1., dist * .014);
        vec4 mv = viewMatrix * vec4(c, 1.);
        // never more than a tenth of the picture's height, however near the lens or long the lens
        size = min(size, .2 * max(-mv.z, 0.) / projectionMatrix[1][1]);
        mv.z += .25;
        mv.xy += position.xy * size;
        vCol = aColor * facing * uGlare * (1. - smoothstep(uFar * .5, uFar, dist));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `varying vec2 vUv; varying vec3 vCol;
      void main(){
        float r = length(vUv - .5) * 2.;
        float a = pow(max(0., 1. - r), 2.6);
        gl_FragColor = vec4(vCol * a, 1.);
      }`,
  });
}

function poolMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms, fog: false,
    polygonOffset: true, polygonOffsetFactor: -3,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uPool;
      void main(){
        // uv.y runs from the bumper forwards
        float y = vUv.y, x = (vUv.x - .5) * 2.;
        float spread = .3 + .7 * y;
        float a = (1. - smoothstep(.2, 1., abs(x) / spread)) * smoothstep(0., .1, y) * pow(1. - y, 1.7);
        gl_FragColor = vec4(vec3(1., .83, .58) * a * uPool, 1.);
      }`,
  });
}

/* ================================================================== */
// options: parked     cars in parking bays along city streets (world.js has to leave the bays clear)
//          bicycles   cyclists on the road (switch off if another module rides them)
//          density    how crowded the road is, 1 = normal
export class Traffic {
  constructor(scene, { parked = true, bicycles = true, density = 1 } = {}) {
    this.root = new THREE.Group();
    this.root.name = 'traffic';
    scene.add(this.root);
    this.parkedOn = this.parkedWanted = parked;
    this.bicycles = bicycles;
    this.profile = null;
    Object.assign(this, LANES);
    this.density = density;
    this.reach = 1; // scales the distances at which simpler models take over
    this.bays = new ParkingBays(this.root);
    // everything near the player that a camera should not sit inside, in render space
    this.obstacles = [];
    this.mats = makeVehicleMaterials();
    this.kinds = new Map(); // `${type}:${region}:${scene}` -> geometry and meshes
    this.wheelMeshes = new Map();
    this.cars = [];
    this.parked = new Map();
    this.list = [];
    this.stats = { triangles: 0, moving: 0, parked: 0, drawCalls: 0 };
    this.lodScale = 1;
    this.lightUniforms = { uGlare: { value: 0 }, uFar: { value: 900 }, uPool: { value: 0 } };

    this.shadows = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), shadowMaterial(), 420);
    this.shadows.renderOrder = 1;
    const glow = new THREE.PlaneGeometry(1, 1);
    this.glowColor = attribute(420, 3);
    this.glowDir = attribute(420, 3);
    this.glows = instanced(glow, glowMaterial(this.lightUniforms), 420, { aColor: this.glowColor, aDir: this.glowDir });
    this.glows.renderOrder = 4;
    // the pool starts at the instance origin and reaches forwards (-z)
    this.pools = instanced(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2).translate(0, 0, -0.5), poolMaterial(this.lightUniforms), 96);
    this.pools.renderOrder = 2;
    this.root.add(this.shadows, this.glows, this.pools);

    // the player's car as the traffic sees it
    this.hero = { isHero: true, dir: 1, p: 0, s: 0, v: 0, u: this.OUT, u1: this.OUT, off: 0, lc: null, since: 99, think: 0, ...HERO };
    this.lastS = null;
    this.key = '';
    this.clock = 0;

    this.frustum = new THREE.Frustum();
    this.tmp = {
      m: new THREE.Matrix4(), m2: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(0, 0, 0, 'YXZ'),
      p: new THREE.Vector3(), sc: new THREE.Vector3(), v: new THREE.Vector3(), fwd: new THREE.Vector3(), cam: new THREE.Vector3(),
      sphere: new THREE.Sphere(), pv: new THREE.Matrix4(),
    };
  }

  /* ---------------- the road we are on ---------------- */
  // null: the built-in region. Otherwise a destination: { id, style: 'usa'|'europe'|'japan'|'iceland', keep: 1|-1,
  // half, laneWidth, lanes, oneWay, mix: {type: weight}, taxi: [paint, paint2], density: 0..1, speed: m/s,
  // locals: [{ geometry, material, kmh, share, lane: 'edge'|'road', oneWay }] }
  setProfile(profile) {
    // the vehicles of a destination are built for it: drop them on the way out
    for (const [key, k] of this.kinds) if (k.local || k.model || this.profile) this.dropKind(key, k);
    this.profile = profile;
    if (profile) {
      const lw = profile.laneWidth, two = profile.lanes < 4;
      this.OUT = two ? lw / 2 : lw * 1.5;
      this.IN = lw / 2;
      this.EDGE = profile.half - 0.42;
    } else Object.assign(this, LANES);
    this.parkedOn = !profile && this.parkedWanted;
    this.lastS = null; // the next check() starts the road afresh
  }

  get style() { return this.profile ? this.profile.style : region().id; }
  get keep() { return this.profile ? this.profile.keep : region().leftHand ? -1 : 1; }
  get country() { return this.profile ? this.profile.id.slice(0, 2) : null; }
  get twoLane() { return !!this.profile && this.profile.lanes < 4; }
  get wide() { return !this.profile || this.profile.half >= 4.5; }

  /* ---------------- geometry ---------------- */
  // people's own vehicles of a destination (cyclo, ox cart, e-bike), drawn from the pack's parts
  bikeModels(type) {
    const table = (this.profile && (BIKE_MODELS[this.profile.id]?.[type] ?? BIKE_MODELS[this.country]?.[type])) ||
      (!this.profile && this.style === 'japan' && BIKE_MODELS.japan[type]) || BIKE_MODELS.any[type];
    return table || [[type, 1]];
  }

  localModel(type) {
    return type.startsWith('local:') ? LOCAL_MODELS[this.profile.locals[Number(type.slice(6))].part] : null;
  }

  dropKind(key, k) {
    for (const L of k.lods) {
      for (const mesh of L.meshes) {
        this.root.remove(mesh);
        if (!k.local) mesh.geometry.dispose(); // a pack's own geometry stays the pack's
        mesh.dispose();
      }
    }
    k.material?.userData.sheet?.dispose();
    if (!k.local) k.material?.dispose();
    this.kinds.delete(key);
  }

  localKind(type) {
    const key = `${type}:${this.profile.id}`;
    let k = this.kinds.get(key);
    if (k) return k;
    const item = this.profile.locals[Number(type.slice(6))];
    item.geometry.computeBoundingBox();
    const box = item.geometry.boundingBox;
    // A cart with its animal comes with several materials. The animal's coat takes its breathing and its
    // step from where its instance stands, which would jump every frame on a thing that moves: so each such
    // cart is a mesh of its own, its one instance left at the origin and the mesh itself moved along.
    const L = { meshes: [], attrs: {}, capacity: 40, tris: (item.geometry.index?.count ?? item.geometry.attributes.position.count) / 3,
      cart: Array.isArray(item.material) ? item : null, used: 0 };
    if (L.cart) this.cartMesh(L);
    else {
      const mesh = instanced(item.geometry, item.material, 40);
      mesh.castShadow = mesh.receiveShadow = true;
      this.root.add(mesh);
      L.meshes.push(mesh);
    }
    k = {
      key, type, local: true, region: null, lods: [L, L, L], lodWheels: [[], [], []],
      front: max(0.5, -box.min.z), rear: max(0.5, box.max.z), hw: max(0.25, box.max.x, -box.min.x), height: box.max.y,
    };
    this.kinds.set(key, k);
    return k;
  }

  cartMesh(L) {
    const mesh = instanced(L.cart.geometry, L.cart.material, 1);
    mesh.setMatrixAt(0, STILL);
    mesh.matrixAutoUpdate = false;
    mesh.castShadow = mesh.receiveShadow = true;
    this.root.add(mesh);
    L.meshes.push(mesh);
    return mesh;
  }

  // The destination's own carts that its profile came without (those with several materials: the animal
  // brings its own coat). Call after setProfile() with the destination's route.
  addLocals(route) {
    const locals = this.profile?.locals;
    if (!locals) return;
    for (const item of route.def.traffic?.local || []) {
      const part = route.part(item.part);
      if (!part || !Array.isArray(part.material) || locals.some((l) => l.part === item.part)) continue;
      weatherize(part.material);
      locals.push({ ...item, geometry: part.geometry, material: part.material });
    }
  }

  // type: a kind of the mix, a bike model, or 'local:n'
  kind(type) {
    const model = this.localModel(type);
    if (type.startsWith('local:') && !model) return this.localKind(type);
    const id = this.style, left = this.keep < 0, country = this.country;
    const scene = type === 'bus' ? this.sceneName() : '';
    const key = `${type}:${id}:${scene}:${left ? 'l' : 'r'}:${model ? this.profile.id : country ?? ''}`;
    let k = this.kinds.get(key);
    if (k) return k;
    const build = model ? model.build : type === 'semiUS' ? 'tractorUS' : type === 'semiEU' ? 'tractorEU' : type;
    k = { key, type, region: id, lods: [], model, rail: !!model && model.build.startsWith('tram') };
    for (const lod of [0, 1, 2]) {
      const v = buildVehicle(build, id, model?.build === 'bus' ? 'city' : scene, lod, left, country);
      if (lod === 0) Object.assign(k, { wheels: v.wheels, front: v.front, rear: v.rear, hw: v.half, height: v.height, head: v.head, tail: v.tail, kingpin: v.kingpin, pedal: v.pedal });
      k.lodWheels ||= [];
      k.lodWheels.push(v.wheels);
      const capacity = lod ? 140 : 40;
      const attrs = { aPaint: attribute(capacity, 4), aPaint2: attribute(capacity, 3), aState: attribute(capacity, 4), aExtra: attribute(capacity, 2) };
      // far away the windows are simply dark gloss inside the same mesh
      const body = lod && v.glass ? mergeGeometries([v.body, v.glass]) : v.body;
      // each type wears its own side sheet; the two closer models share it
      if (lod === 0) k.material = this.mats.forVehicle(v.sheet, v.pedal);
      const material = lod < 2 ? k.material : v.pedal ? this.mats.pedal : this.mats.body;
      const mesh = instanced(body, material, capacity, attrs);
      mesh.castShadow = lod === 0;
      mesh.receiveShadow = true;
      this.root.add(mesh);
      const L = { meshes: [mesh], attrs, capacity, tris: body.index.count / 3 };
      if (!lod && v.glass) {
        const glass = instanced(v.glass, this.mats.glass, capacity, attrs);
        glass.instanceMatrix = mesh.instanceMatrix;
        glass.castShadow = true;
        glass.renderOrder = 3;
        this.root.add(glass);
        L.meshes.push(glass);
        L.tris += v.glass.index.count / 3;
      }
      k.lods.push(L);
    }
    this.kinds.set(key, k);
    return k;
  }

  wheelMesh(kind, lod) {
    const key = kind + lod;
    let w = this.wheelMeshes.get(key);
    if (w) return w;
    const geo = buildWheel(kind, lod);
    const mesh = instanced(geo, this.mats.wheel, lod ? 760 : 200);
    mesh.castShadow = lod === 0;
    mesh.receiveShadow = true;
    this.root.add(mesh);
    w = { mesh, tris: geo.index.count / 3 };
    this.wheelMeshes.set(key, w);
    return w;
  }

  /* ---------------- population ---------------- */
  sceneName(s = this.hero.s) {
    if (this.profile) return 'city';
    const w = biomeAt(s);
    return ['coast', 'city', 'hills'][w.indexOf(max(...w))];
  }

  mix(scene) {
    if (this.profile) return Object.entries(this.profile.mix).filter(([type, w]) => KNOWN.has(type) && w > 0);
    const id = this.style;
    const out = [];
    for (const [type, w] of Object.entries(MIX[id])) out.push([type, w * (SCENE_MIX[scene][type] ?? 1)]);
    if (scene === 'city') out.push(['taxi', TAXIS[id]]);
    return out;
  }

  pickType(lane, scene) {
    if (lane.local !== undefined) return `local:${lane.local}`;
    if (lane.u === this.EDGE) return 'bicycle';
    const list = this.mix(scene).filter(([type]) => {
      if (type === 'bicycle') return false;
      if (lane.u === this.IN && !this.twoLane) return !HEAVY.has(type) && type !== 'scooter' && type !== 'keitruck';
      return true;
    });
    return list.length ? weighted(list, random())[0] : 'hatch';
  }

  // desired speed; same-way traffic moves around the player's chosen pace
  desired(type, dir, lane, scene, cruise) {
    if (type.startsWith('local:')) return (this.profile.locals[Number(type.slice(6))].kmh / 3.6) * rnd(0.9, 1.1);
    const base = this.profile ? this.profile.speed : scene === 'city' ? 15 : scene === 'hills' ? 21 : 23;
    if (type === 'bicycle') return rnd(4, 6.5);
    if (type === 'scooter') return rnd(9.5, 13);
    if (dir < 0) {
      if (HEAVY.has(type)) return base * rnd(0.72, 0.95);
      return base * rnd(0.85, 1.25) + (type === 'moto' ? 3 : 0);
    }
    if (type === 'bus') return cruise * rnd(0.55, 0.75);
    if (HEAVY.has(type) || type === 'keitruck') return cruise * rnd(0.66, 0.84);
    if (type === 'moto') return cruise * rnd(0.95, 1.16);
    // the passing lane moves quicker than the player, the kerb lane slower
    return cruise * (lane === this.IN && !this.twoLane ? rnd(1.04, 1.2) : rnd(0.72, 0.96));
  }

  spawn(lane, s, scene, cruise) {
    const type = this.pickType(lane, scene);
    const k = this.kind(BIKES.has(type) && type !== 'bicycle' ? weighted(this.bikeModels(type), random())[0] : type);
    const trailer = type.startsWith('semi') ? this.kind('trailer') : null;
    const colors = k.model ?? livery(type, random(), random(), this.style, this.profile?.taxi);
    const v0 = this.desired(type, lane.dir, lane.u, scene, cruise);
    const car = {
      type, k, trailer, dir: lane.dir, s, p: s * lane.dir, u: lane.u, u1: lane.u, off: 0, lc: null,
      v: v0, v0, a: 0, hw: max(k.hw, trailer?.hw ?? 0), front: k.front, rear: k.rear,
      paint: colors.paint, paint2: colors.paint2, trailerPaint: trailer ? livery('semi', random(), random(), this.style).paint2 : null,
      edge: lane.local !== undefined && lane.u > this.OUT + 0.5,
      metal: colors.metal, seed: random(), phase: random() * 6, spin: random() * 6,
      think: random(), cooldown: rnd(1, 6), brake: 0, group: new THREE.Object3D(),
    };
    if (trailer) car.rear = k.kingpin + trailer.rear;
    return car;
  }

  // add a newcomer unless it would sit on someone, including cars changing lanes and cyclists
  add(car) {
    this.nudge(car, 100);
    const [a, b] = this.span(car);
    let clear = true;
    this.others(car, (o) => {
      const [x, y] = this.roomFor(car, o);
      if (x > b + 0.15 || y < a - 0.15) return;
      const room = 7 + (o.p > car.p ? max(0, car.v - o.v) : max(0, o.v - car.v)) * 3;
      if (o.p - o.rear < car.p + car.front + room && car.p - car.rear < o.p + o.front + room) clear = false;
    });
    if (!clear) return false;
    this.cars.push(car);
    this.root.add(car.group);
    return true;
  }

  remove(i) {
    this.root.remove(this.cars[i].group);
    this.cars.splice(i, 1);
  }

  spacing(lane, night) {
    const p = this.profile;
    if (lane.local !== undefined) return (320 / max(0.3, (p.locals[lane.local].share ?? 1) * (0.5 + p.density * 2))) * (night > 0.6 ? 2 : 1);
    const w = biomeAt(this.hero.s);
    const id = this.style;
    let d = p ? 32 + 190 * (1 - clamp(p.density, 0, 1)) ** 1.5 : 46 * w[1] + 95 * w[0] + 160 * w[2];
    if (!p) d *= { usa: 1, europe: 0.95, japan: 0.9, iceland: 1.5 }[id];
    if (lane.u === this.IN && !this.twoLane) d *= 1.3;
    if (lane.u === this.EDGE) d = (id === 'usa' ? 420 : 240) * (w[2] > 0.6 ? 1.6 : 1) * (night > 0.6 ? 3 : 1);
    return (d * (1 + night * 0.35)) / this.density;
  }

  lanes() {
    const out = [], p = this.profile;
    const bikes = this.bicycles && (!p || (p.half >= 4.5 && p.mix.bicycle > 0));
    for (const dir of p?.oneWay ? [1] : [1, -1]) {
      for (const u of this.twoLane ? [this.OUT] : [this.IN, this.OUT]) out.push({ dir, u, key: `${dir}:${u}` });
      if (bikes) out.push({ dir, u: this.EDGE, key: `${dir}:${this.EDGE}` });
    }
    (p?.locals || []).forEach((item, local) => {
      // full width vehicles belong in the lane; narrow ones hug the edge without hanging over the kerb
      const model = LOCAL_MODELS[item.part];
      // narrow ones: far enough out for a car in the lane to pass, without hanging far over the kerb
      const u = item.lane === 'road' || model?.wide ? this.OUT
        : model ? clamp(this.OUT + 1.8, p.half - 0.8, p.half - 0.35) : p.half - 0.35;
      for (const dir of item.oneWay || p.oneWay ? [1] : [1, -1]) out.push({ dir, u, local, key: `l${local}:${dir}` });
    });
    return out;
  }

  inLane(car, lane) {
    if (lane.local !== undefined) return car.dir === lane.dir && car.type === `local:${lane.local}`;
    return car.dir === lane.dir && !car.type.startsWith('local:') && abs(abs(car.u1) - lane.u) < 0.6;
  }

  populate(cruise, night) {
    const s = this.hero.s;
    for (const lane of this.lanes()) {
      const mean = this.spacing(lane, night);
      // keep a little company close by when a scene opens
      let at = s - BEHIND * 0.8 + random() * mean * 0.7;
      if (lane.u === this.OUT && lane.dir > 0) at = s + 34 + random() * 30;
      if (lane.u === this.IN && !this.twoLane && lane.dir > 0) at = s + 14 + random() * 30;
      while (at < s + AHEAD) {
        const car = this.spawn(lane, at, this.sceneName(at), cruise);
        if (lane.dir < 0 || abs(at - s) > (lane.u === this.IN && !this.twoLane ? 12 : 24) + car.rear) this.add(car);
        at += mean * rnd(0.45, 1.55);
      }
    }
  }

  reset() {
    for (let i = this.cars.length - 1; i >= 0; i--) this.remove(i);
    this.parked.clear();
    this.bays.clear();
    this.gaps = {};
    const h = this.hero;
    Object.assign(h, { u: this.OUT, u1: this.OUT, off: 0, lc: null, since: 99 });
    this.trim();
    this.needsFill = true;
  }

  // free the vehicles of regions we have left (the current and the previous one are kept)
  trim() {
    const id = this.style;
    this.recent = [id, ...(this.recent || []).filter((r) => r !== id)].slice(0, 2);
    for (const [key, k] of this.kinds) {
      if (k.local || this.recent.includes(k.region)) continue;
      this.dropKind(key, k);
    }
  }

  // for perf.js: onQuality((q) => traffic.setQuality(q))
  setQuality({ traffic = 1, lodDistance = 1 } = {}) {
    this.density = traffic;
    this.reach = lodDistance;
  }

  // Optional: call while a scene change still covers the screen, so that building the
  // new region's vehicles does not show as a hitch.
  warm(s) {
    this.check(s);
    this.hero.s = this.hero.p = s;
    this.prepare();
  }

  // build every vehicle this place can show now, while the screen is still covered
  prepare() {
    const types = new Set(this.profile ? this.mix().map(([type]) => type)
      : [...Object.keys(MIX[this.style]), ...Object.keys(PARKED_MIX[this.style]), 'taxi']);
    for (const type of types) {
      if (type === 'scooter' || type === 'moto') for (const [model] of this.bikeModels(type)) this.kind(model);
      if (type !== 'scooter' && type !== 'moto' || !this.profile) this.kind(type);
    }
    if (types.has('semiUS') || types.has('semiEU')) this.kind('trailer');
    (this.profile?.locals || []).forEach((item, i) => this.kind(`local:${i}`));
    for (const lod of [0, 1]) for (const k of ['alloy', 'steel', 'truck', 'offroad', 'moto', 'bicycle']) this.wheelMesh(k, lod);
  }

  /* ---------------- the player's car ---------------- */
  // Call once per frame before moving the player. Returns the speed and lane to use.
  // keepInner: stay in (or go back to) the inside lane, for a camera that sits on the verge.
  drive(dt, s, speed, cruise, keepInner = false) {
    const h = this.hero;
    this.check(s);
    h.s = h.p = s;
    h.v = speed;
    this.cruise = cruise;
    const keep = this.keep;
    const uBefore = h.u;
    h.since += dt;

    // drive by the kerb, pull out to pass something slower, then move back in
    if (!this.twoLane && !h.lc && (h.think -= dt) < 0) {
      h.think = 0.35;
      const lead = this.leader(h);
      const inner = abs(h.u1 - this.IN) < 1;
      let to = null;
      if (keepInner) to = inner ? null : this.IN;
      else if (!inner) {
        if (lead && lead.gap < speed * 2.6 + 25 && lead.car.v < cruise - 2 && h.since > 2.5 && this.gapAhead(h, this.IN) > lead.gap + 14) to = this.IN;
      } else if (h.since > 4.5 && this.gapAhead(h, this.OUT) > speed * 2.5 + 25) to = this.OUT;
      if (to !== null && this.free(h, to)) {
        h.lc = { from: h.u, to, t: 0, T: to === this.IN ? 3.2 : 3.8, wait: 0 };
        h.u1 = to;
        h.since = 0;
      }
    }
    this.advanceLane(h, dt);
    this.nudge(h, dt);

    let v = speed + (cruise - speed) * (1 - exp(-dt * 0.6));
    const lead = this.leader(h);
    if (lead) {
      const want = 5 + max(0, speed * 0.9 + (speed * (speed - lead.car.v)) / 7);
      const gap = max(0.5, lead.gap);
      const a = 2.5 * (1 - (speed / max(cruise, 1)) ** 4 - (want / gap) ** 2);
      v = min(v, speed + clamp(a, -12, 2.5) * dt);
      if (lead.gap < 2) v = min(v, max(0, lead.car.v - 0.5));
    }
    h.v = max(0, v);
    const du = dt > 0 ? (h.u - uBefore) / dt : 0;
    return {
      speed: h.v,
      lane: keep * (h.u + h.off + sin(this.clock * 0.23) * 0.1),
      yaw: -atan2(du * keep, max(speed, 6)),
      braking: h.v < speed - dt * 2,
    };
  }

  check(s) {
    const key = this.profile ? this.profile.id : `${place.region}:${place.scene}`;
    if (key !== this.key || this.lastS === null || abs(s - this.lastS) > 60) {
      this.key = key;
      this.hero.s = this.hero.p = s;
      this.reset();
    }
    this.lastS = s;
  }

  /* ---------------- car following ---------------- */
  // lateral span a vehicle currently occupies
  span(c, claim = false) {
    const u = c.u + c.off;
    const moving = c.lc && (claim || c.lc.wait <= 0);
    const t = moving ? c.lc.to + c.off : u;
    return [min(u, t) - c.hw, max(u, t) + c.hw];
  }

  others(c, fn) {
    for (const o of this.cars) if (o !== c && o.dir === c.dir) fn(o);
    if (c !== this.hero && c.dir === 1) fn(this.hero);
  }

  leader(c) {
    const [a, b] = this.span(c);
    let best = null;
    this.others(c, (o) => {
      if (o.p <= c.p) return;
      const [x, y] = this.span(o);
      if (x > b - 0.05 || y < a + 0.05) return;
      const gap = o.p - o.rear - (c.p + c.front);
      if (!best || gap < best.gap) best = { car: o, gap };
    });
    if (c.type === 'bicycle' || !this.wide) return best;
    // A cyclist who cannot be passed with ROOM to spare has to be followed; one still far
    // ahead is something to pull out for later, not to queue behind yet.
    for (const o of this.cars) {
      if (o.type !== 'bicycle' || o.dir !== c.dir || o.p <= c.p) continue;
      const gap = o.p - o.rear - (c.p + c.front);
      if (gap > (c.isHero ? 85 : 55) || b + ROOM <= o.u - BIKE_HW) continue;
      if (!best || gap < best.gap) best = { car: o, gap };
    }
    return best;
  }

  // the nearest vehicle coming up behind in the same lane
  follower(c) {
    const [a, b] = this.span(c);
    let best = null;
    this.others(c, (o) => {
      if (o.p >= c.p) return;
      const [x, y] = this.span(o);
      if (x > b - 0.05 || y < a + 0.05) return;
      const gap = c.p - c.rear - (o.p + o.front);
      if (!best || gap < best.gap) best = { car: o, gap };
    });
    return best;
  }

  gapAhead(c, u) {
    let best = 1e4;
    this.others(c, (o) => {
      const [x, y] = this.span(o, true);
      if (o.p <= c.p || x > u + c.hw - 0.05 || y < u - c.hw + 0.05) return;
      best = min(best, o.p - o.rear - (c.p + c.front));
    });
    return best;
  }

  // the span o takes up as far as c is concerned: cyclists and whoever passes them need ROOM
  roomFor(c, o) {
    const [x, y] = this.span(o, true);
    const beside = (c.type === 'bicycle') !== (o.type === 'bicycle');
    return beside && c.dir === o.dir ? [x - ROOM, y + ROOM] : [x, y];
  }

  // may c move into the lane at u without cutting anyone up?
  free(c, u) {
    let ok = true;
    this.others(c, (o) => {
      const [x, y] = this.roomFor(c, o);
      if (!ok || x > u + c.hw - 0.05 || y < u - c.hw + 0.05) return;
      if (o.p > c.p) {
        const gap = o.p - o.rear - (c.p + c.front);
        if (gap < 6 + max(0, c.v - o.v) * 2.5 + c.v * 0.35) ok = false;
      } else {
        const gap = c.p - c.rear - (o.p + o.front);
        if (gap < 7 + max(0, o.v - c.v) * 3 + o.v * 0.45) ok = false;
      }
    });
    return ok;
  }

  advanceLane(c, dt) {
    const lc = c.lc;
    if (!lc) return;
    if (lc.wait > 0) {
      lc.wait -= dt;
      // think again at the last moment: the gap may have closed while signalling
      if (lc.wait <= 0 && !this.free(c, lc.to)) {
        c.lc = null;
        c.u1 = c.u;
        c.cooldown = 3;
      }
      return;
    }
    lc.t += dt;
    const k = min(1, lc.t / lc.T);
    c.u = lc.from + (lc.to - lc.from) * ease(k);
    if (k >= 1) { c.u = c.u1 = lc.to; c.lc = null; c.cooldown = rnd(6, 14); }
  }

  // is there nobody in the way if c slides across to u without changing lane properly?
  clearBeside(c, u) {
    let ok = true;
    this.others(c, (o) => {
      if (!ok || o.type === 'bicycle' || o.p - o.rear > c.p + c.front + 10 || o.p + o.front < c.p - c.rear - 8) return;
      const [x, y] = this.span(o, true);
      if (x < u + c.hw + 0.2 && y > u - c.hw - 0.2) ok = false;
    });
    return ok;
  }

  // move over for cyclists, if the lane beside allows it
  nudge(c, dt) {
    let want = 0;
    // (a tram stays on its rails)
    if (c.type !== 'bicycle' && !c.edge && !c.k?.rail && abs(c.u - this.OUT) < 1.2) {
      for (const o of this.cars) {
        if (o.dir !== c.dir || (o.type !== 'bicycle' && !o.edge)) continue;
        const d = o.p - c.p;
        if (d > -c.rear - 3 && d < 90) {
          // generous room for a cyclist on a wide road; on a narrow lane just clear, never over the middle
          const room = this.wide && o.type === 'bicycle' ? ROOM : 0.12;
          want = max(min(0, o.u - (o.type === 'bicycle' ? BIKE_HW : o.hw) - room - 0.03 - c.hw - c.u), min(0, c.hw - c.u));
          break;
        }
      }
      if (want < c.off - 0.02 && !this.clearBeside(c, c.u + want)) want = min(0, c.off);
    }
    c.off += (want - c.off) * (1 - exp(-dt * 1.8));
  }

  think(c) {
    if (this.twoLane || c.lc || c.cooldown > 0 || c.type === 'bicycle' || c.type === 'scooter' || c.type.startsWith('local:')) return;
    const inner = abs(c.u1 - this.IN) < 1;
    const other = inner ? this.OUT : this.IN;
    let go = false;
    if (!inner) {
      // pull out only to get past something slower
      if (HEAVY.has(c.type) && random() > 0.04) return;
      const lead = this.leader(c);
      go = !!lead && lead.gap < c.v * 2 + 14 && lead.car.v < c.v0 - 1.5 && this.gapAhead(c, other) > lead.gap + 14;
    } else {
      // make way for anything quicker, and move back once there is room
      const behind = this.follower(c);
      const pressed = behind && behind.gap < behind.car.v * 1.6 + 18 && (behind.car.isHero ? this.cruise : behind.car.v0) > c.v + 1.5;
      const room = this.gapAhead(c, this.OUT);
      if (pressed || c.v0 < this.cruise) go = room > c.v * 1.5 + 14;
      else go = room > c.v * 4 + 20 && random() < 0.05;
    }
    if (!go || !this.free(c, other)) return;
    c.lc = { from: c.u, to: other, t: 0, T: rnd(3.2, 4.4), wait: rnd(0.9, 1.6) };
    c.u1 = other;
  }

  simulate(dt) {
    const h = this.hero;
    for (const c of this.cars) {
      c.cooldown -= dt;
      if ((c.think -= dt) < 0) { c.think = rnd(0.4, 0.7); this.think(c); }
      this.advanceLane(c, dt);
      this.nudge(c, dt);
      const lead = this.leader(c);
      let a = 1.8 * (1 - (c.v / c.v0) ** 4);
      if (lead) {
        const T = lead.car === h ? 1.3 : 1.1;
        const want = 4 + max(0, c.v * T + (c.v * (c.v - lead.car.v)) / 5);
        a -= 1.8 * (want / max(0.5, lead.gap)) ** 2;
        // never brake much harder than the closing speed really calls for
        const closing = max(0, c.v - lead.car.v);
        a = max(a, -max(3, (closing * closing) / max(1, lead.gap - 3)));
      }
      c.a = clamp(a, -9, 1.8);
      c.lead = lead;
    }
    // front to back, so that nobody can ever drive into the one ahead
    this.cars.sort((a, b) => b.p - a.p);
    for (const c of this.cars) {
      const v = max(0, c.v + c.a * dt);
      c.v = v;
      c.p += v * dt;
      const lead = c.lead;
      if (lead && lead.gap > -0.3) {
        const limit = lead.car.p - lead.car.rear - c.front - 0.4;
        if (c.p > limit) { c.p = limit; c.v = min(c.v, lead.car.v); }
      }
      c.s = c.p * c.dir;
      c.brake += ((c.a < -1.3 || c.v < 0.5 ? 1 : 0) - c.brake) * min(1, dt * 10);
      c.spin += c.v * dt;
      if (c.type === 'bicycle' || c.k.pedal) c.phase = (c.phase + (c.v * dt) / 0.34 / 2.4) % (PI * 2);
    }
  }

  // is a point on the road out of the camera's sight?
  hidden(s) {
    const t = this.tmp;
    t.v.set(roadX(s), roadY(s) + 1, -(s - this.origin)).sub(t.cam);
    const d = t.v.length();
    if (d > 520) return true;
    return d > 45 && t.v.dot(t.fwd) / d < 0.15;
  }

  stream(night) {
    const h = this.hero;
    const back = this.tmp.fwd.z > 0.35; // the rear-facing shot
    for (let i = this.cars.length - 1; i >= 0; i--) {
      const c = this.cars[i];
      const ds = c.s - h.s;
      if ((ds < -(BEHIND + 40) && (this.hidden(c.s) || ds < -700)) || ds > AHEAD + 110) { this.remove(i); continue; }
      // vehicles that have left the picture behind are not needed again if they cannot return
      if (c.dir < 0 && ds < -90 && this.hidden(c.s)) this.remove(i);
    }
    this.gaps ||= {};
    for (const lane of this.lanes()) {
      const mean = this.spacing(lane, night);
      const gap = (this.gaps[lane.key] ||= { front: rnd(0.5, 1.6), rear: rnd(0.8, 2) });
      let far = h.s - 60, near = h.s + AHEAD;
      for (const c of this.cars) {
        if (!this.inLane(c, lane)) continue;
        far = max(far, c.s);
        near = min(near, c.s);
      }
      // new arrivals from the far distance (not in the passing lane: quicker than the
      // player, they would only drive away again) ...
      const passing = lane.dir > 0 && lane.u === this.IN && !this.twoLane && lane.local === undefined;
      if (!passing && far < h.s + AHEAD - mean * gap.front) {
        const at = h.s + AHEAD + rnd(0, 40);
        const car = this.spawn(lane, at, this.sceneName(at), this.cruise);
        // most are a little slower than the player; the inside lane barely
        if (lane.dir > 0 && lane.u === this.OUT && lane.local === undefined) {
          car.v0 = min(car.v0, max(min(12, this.cruise * 0.6), this.cruise * rnd(0.62, 0.92)));
          car.v = car.v0;
        }
        if (this.add(car)) gap.front = rnd(0.5, 1.6);
      }
      // ... and quicker ones catching up from behind, only while out of sight
      if (passing && !back && near > h.s - BEHIND + mean * gap.rear) {
        const at = h.s - BEHIND;
        if (this.hidden(at)) {
          const car = this.spawn(lane, at, this.sceneName(at), this.cruise);
          if (car.type !== 'scooter' && !HEAVY.has(car.type) && car.type !== 'keitruck') {
            car.v0 = max(car.v0, this.cruise + rnd(2.5, 7.5));
            car.v = car.v0;
            if (this.add(car)) gap.rear = rnd(1, 3);
          }
        }
      }
    }
  }

  /* ---------------- parking bays ---------------- */
  // the vehicles standing in one bay
  parkIn(bay) {
    const id = region().id;
    const keep = region().leftHand ? -1 : 1;
    const density = { usa: 0.66, europe: 0.78, japan: 0.36, iceland: 0.46 }[id];
    const { side } = bay;
    const dir = side * keep;
    const out = [];
    for (let n = 0; n < bay.slots; n++) {
      const h = bay.i * 37 + bay.j * 11 + n * 3 + (side > 0 ? 1 : 0) + place.region * 7919;
      if (hash(h * 1.618 + 0.13) >= density) continue;
      let type = weighted(Object.entries(PARKED_MIX[id]), hash(h * 2.71 + 0.57))[0];
      let kind = this.kind(type);
      if (kind.front + kind.rear > bay.length - 0.35) { type = id === 'japan' ? 'kei' : 'hatch'; kind = this.kind(type); }
      const room = max(0, bay.length - kind.front - kind.rear);
      const middle = bay.s0 + 1 + (n + 0.5) * bay.length + (hash(h + 0.31) - 0.5) * room * 0.6;
      const s = middle + (dir * (kind.rear - kind.front)) / 2;
      const two = BIKES.has(type);
      const d = side * ((two ? PARKING.outer - 0.65 : PARKING.centre) + (hash(h + 0.47) - 0.5) * 0.14);
      const colors = livery(type, hash(h + 0.7), hash(h + 0.9));
      out.push({
        type, k: kind, trailer: null, parked: true, dir, s, d, y: roadY(s) - 0.004,
        v: 0, hw: kind.hw, front: kind.front, rear: kind.rear, lean: two && type !== 'bicycle' ? 0.13 : 0,
        paint: colors.paint, paint2: colors.paint2, metal: colors.metal, seed: hash(h + 0.2), phase: 0, spin: hash(h) * 3, brake: 0,
        group: null,
      });
    }
    return out;
  }

  // For whatever else stands or walks beside the road: is (s, d) part of a parking bay?
  // d is the world offset from the centre line. Pure, so it also answers far ahead.
  blocked(s, d, margin = 0) {
    const a = abs(d);
    return this.parkedOn && a > 7 && a < PARKING.reach + margin && !!parkingBay(s, d, margin);
  }

  // true where a parked vehicle stands, so other scenery can keep clear (d is the world offset)
  parkedAt(s, d, margin = 0.3) {
    for (const cars of this.parked.values()) {
      for (const c of cars) if (abs(s - c.s) < c.front + margin && abs(d - c.d) < c.hw + margin) return true;
    }
    return false;
  }

  streamParked() {
    if (!this.parkedOn) return;
    const h = this.hero;
    const back = this.tmp.fwd.z > 0.35;
    const from = h.s - (back ? 420 : 170), to = h.s + 440;
    this.bays.update(from, to, this.origin);
    const i0 = floor(from / 80), i1 = floor(to / 80);
    for (const [key, cars] of this.parked) {
      const i = cars.block;
      if (i < i0 - 1 || i > i1 + 1) this.parked.delete(key);
    }
    for (let i = i0; i <= i1; i++) {
      for (let j = 0; j < 3; j++) {
        for (const side of [1, -1]) {
          const key = `${i}:${j}:${side}`;
          if (this.parked.has(key)) continue;
          const bay = bayAt(i, j, side);
          const cars = bay ? this.parkIn(bay) : [];
          cars.block = i;
          this.parked.set(key, cars);
        }
      }
    }
  }

  /* ---------------- drawing ---------------- */
  // position and heading of a body whose reference points ride the road at s + a and s - b
  pose(s, d, dir, a, b, y, yawExtra, pitchExtra, roll) {
    const t = this.tmp;
    const s1 = s + a * dir, s0 = s - b * dir;
    const fx = roadX(s1) - roadX(s0), fy = roadY(s1) - roadY(s0), fz = -(s1 - s0);
    const len = Math.hypot(fx, fy, fz) || 1;
    t.e.set(asin(fy / len) + pitchExtra, atan2(-fx, -fz) + yawExtra, roll);
    t.q.setFromEuler(t.e);
    t.p.set(roadX(s) + d, y, -(s - this.origin));
    return t.m.compose(t.p, t.q, t.sc.set(1, 1, 1));
  }

  put(kindRec, lod, matrix, car, paint2, state) {
    const L = kindRec.lods[lod];
    if (L.cart) {
      const own = L.meshes[L.used] || this.cartMesh(L);
      L.used++;
      own.count = 1;
      own.matrix.copy(matrix);
      own.matrixWorldNeedsUpdate = true;
      this.triangles += L.tris;
      return true;
    }
    const mesh = L.meshes[0];
    const i = mesh.count;
    if (i >= L.capacity) return false;
    for (const m of L.meshes) m.count = i + 1;
    mesh.setMatrixAt(i, matrix);
    if (kindRec.local) { this.triangles += L.tris; return true; }
    const c = linear(car.paint), c2 = linear(paint2), a = L.attrs;
    a.aPaint.setXYZW(i, c.r, c.g, c.b, car.metal);
    a.aPaint2.setXYZ(i, c2.r, c2.g, c2.b);
    a.aState.setXYZW(i, state[0], state[1], state[2], state[3]);
    a.aExtra.setXY(i, car.seed, car.phase);
    this.triangles += L.tris * (lod ? 1 : 2);
    return true;
  }

  wheels(list, lod, matrix, spin) {
    const t = this.tmp;
    for (const w of list) {
      const rec = this.wheelMesh(w.kind, lod), mesh = rec.mesh;
      if (mesh.count >= mesh.instanceMatrix.count) continue;
      t.e.set((-spin / w.r) % (PI * 2), 0, 0);
      t.q.setFromEuler(t.e);
      t.p.set(w.x, w.y, w.z);
      t.m2.compose(t.p, t.q, t.sc.set(1, 1, 1));
      if (w.side < 0) t.m2.multiply(FLIP);
      t.m2.scale(t.sc.set(w.w, w.r, w.r));
      t.m2.premultiply(matrix);
      mesh.setMatrixAt(mesh.count++, t.m2);
      this.triangles += rec.tris * (lod ? 1 : 2);
    }
  }

  contact(matrix, front, rear, hw) {
    if (this.shadows.count >= 420) return;
    const t = this.tmp;
    t.m2.makeScale(hw * 2.5, 1, (front + rear) * 1.1);
    t.m2.setPosition(0, 0.016, (rear - front) / 2);
    t.m2.premultiply(matrix);
    this.shadows.setMatrixAt(this.shadows.count++, t.m2);
  }

  glow(matrix, x, y, z, size, color, forward) {
    const i = this.glows.count;
    if (i >= 420) return;
    const t = this.tmp;
    t.v.set(x, y, z).applyMatrix4(matrix);
    t.m2.makeScale(size, size, size).setPosition(t.v);
    this.glows.setMatrixAt(i, t.m2);
    this.glowColor.setXYZ(i, color[0], color[1], color[2]);
    t.v.set(0, 0, forward).transformDirection(matrix);
    this.glowDir.setXYZ(i, t.v.x, t.v.y, t.v.z);
    this.glows.count++;
  }

  lamps(matrix, k, night, brake) {
    if (night > 0.22 && k.head) {
      const [x, y, z] = k.head;
      for (const sx of x ? [-1, 1] : [1]) this.glow(matrix, x * sx, y, z, x ? 0.95 : 1.1, [1.5, 1.38, 1.1], -1);
    }
    if ((night > 0.22 || brake > 0.5) && k.tail) {
      const [x, y, z] = k.tail;
      const power = 0.35 + brake * 0.55;
      for (const sx of x ? [-1, 1] : [1]) this.glow(matrix, x * sx, y, z, 0.55, [power, 0.02 * power, 0.01], 1);
    }
  }

  draw(camera, night) {
    const t = this.tmp, h = this.hero;
    const keep = this.keep;
    this.triangles = 0;
    for (const kind of this.kinds.values()) for (const L of kind.lods) { L.used = 0; for (const m of L.meshes) m.count = 0; }
    for (const w of this.wheelMeshes.values()) w.mesh.count = 0;
    this.shadows.count = this.glows.count = this.pools.count = 0;
    this.list.length = 0;
    this.obstacles.length = 0;

    const inView = (x, y, z, radius) => {
      t.sphere.center.set(x, y, z);
      t.sphere.radius = radius;
      return this.frustum.intersectsSphere(t.sphere);
    };

    for (const c of this.cars) {
      const d = (c.u + c.off) * keep * c.dir;
      const y = roadY(c.s), x = roadX(c.s) + d, z = -(c.s - this.origin);
      const dist = Math.hypot(x - t.cam.x, y - t.cam.y, z - t.cam.z);
      // wobble of a ridden two-wheeler, and the lean of the nose under braking
      const du = c.lc && c.lc.wait <= 0 ? ((c.lc.to - c.lc.from) * dEase(c.lc.t / c.lc.T)) / c.lc.T : 0;
      const yaw = -atan2(du * keep, max(c.v, 4));
      const roll = BIKES.has(c.type) ? (c.type === 'bicycle' ? sin(c.phase) * 0.035 : -atan2(du * keep, 9) * 0.5) : 0;
      const wb = max(1, (c.k.front + c.k.rear) * 0.33);
      const M = this.pose(c.s, d, c.dir, wb, wb, y, yaw, -c.brake * 0.01, roll);
      const g = c.group;
      g.position.copy(t.p);
      g.quaternion.copy(t.q);
      if (dist < 90) {
        this.list.push({ group: g, v: c.v, type: c.type, rear: c.k.rear, track: c.k.hw * 0.82, dist });
        this.obstacles.push({ group: g, hw: c.k.hw, front: c.k.front, rear: c.k.rear, k: c.k });
      }
      const length = c.front + c.rear;
      if (dist > 30 + length && !inView(x, y + 1, z - (c.dir * (c.front - c.rear)) / 2, length * 0.75)) continue;
      const near = this.lodScale * this.reach;
      // two wheelers are small and dense: their fine model is only needed close by
      const lod = dist < (BIKES.has(c.type) ? 32 : 55 + (c.trailer ? 15 : 0)) * near ? 0 : dist < 150 * near ? 1 : 2;
      const right = c.lc ? ((c.lc.to - c.lc.from) * keep > 0 ? 1 : 0) : 0;
      const state = [c.lc ? 1 - right : 0, right, c.brake, 1];
      // the matrix is shared scratch space, so keep a copy while wheels are placed
      const body = MAT.copy(M);
      if (!this.put(c.k, lod, body, c, c.paint2, state)) continue;
      this.wheels(c.k.lodWheels[lod], lod && 1, body, c.spin);
      this.contact(body, c.k.front, c.k.rear, c.k.hw);
      this.lamps(body, c.trailer ? { head: c.k.head } : c.k, night, c.brake);
      if (night > 0.45 && c.type !== 'bicycle' && !c.k.local && !c.k.pedal && dist < 260 && this.pools.count < 96) {
        t.m2.makeScale(BIKES.has(c.type) ? 3 : 5, 1, c.type === 'scooter' ? 10 : 18);
        t.m2.setPosition(0, 0.03, -c.k.front - 0.1);
        this.pools.setMatrixAt(this.pools.count++, t.m2.premultiply(body));
      }
      if (c.trailer) {
        const pin = c.s - c.dir * c.k.kingpin;
        const TM = this.pose(pin, d, c.dir, 0, TRAILER_AXLE, roadY(pin), yaw * 0.4, 0, 0);
        const tb = MAT2.copy(TM);
        this.put(c.trailer, lod, tb, c, c.trailerPaint, state);
        if (dist < 90) {
          const tg = (c.trailerGroup ||= new THREE.Object3D());
          tg.position.copy(t.p);
          tg.quaternion.copy(t.q);
          this.obstacles.push({ group: tg, hw: c.trailer.hw, front: 0.8, rear: c.trailer.rear, k: c.trailer });
        }
        this.wheels(c.trailer.lodWheels[lod], lod && 1, tb, c.spin);
        this.contact(tb, 1.0, c.trailer.rear, c.trailer.hw);
        this.lamps(tb, { tail: c.trailer.tail }, night, c.brake);
      }
    }

    for (const cars of this.parked.values()) {
      for (const c of cars) {
        const x = roadX(c.s) + c.d, z = -(c.s - this.origin);
        const dist = Math.hypot(x - t.cam.x, c.y - t.cam.y, z - t.cam.z);
        if (dist > 460) continue;
        if (dist > 22 && !inView(x, c.y + 1, z, c.front + 1)) continue;
        const near = this.lodScale * this.reach;
        const lod = dist < (BIKES.has(c.type) ? 30 : 55) * near ? 0 : dist < 130 * near ? 1 : 2;
        const M = this.pose(c.s, c.d, c.dir, 1.3, 1.3, c.y, 0, 0, c.lean);
        if (dist < 40) {
          const g = (c.group ||= new THREE.Object3D());
          g.position.copy(t.p);
          g.quaternion.copy(t.q);
          this.obstacles.push({ group: g, hw: c.hw, front: c.front, rear: c.rear, k: c.k });
        }
        const body = MAT.copy(M);
        if (!this.put(c.k, lod, body, c, c.paint2, PARKED_STATE)) continue;
        this.wheels(c.k.lodWheels[lod], lod && 1, body, c.spin);
        this.contact(body, c.k.front, c.k.rear, c.k.hw);
      }
    }

    this.list.sort((a, b) => a.dist - b.dist); // nearest first, for effects with a fixed budget
    let calls = 0;
    for (const kind of this.kinds.values()) {
      for (const L of kind.lods) {
        if (L.cart) {
          for (const m of L.meshes) { m.visible = m.count > 0; if (m.visible) calls++; }
          continue;
        }
        commit(L.meshes[0], Object.values(L.attrs));
        for (let i = 1; i < L.meshes.length; i++) L.meshes[i].visible = L.meshes[0].visible;
        if (L.meshes[0].visible) calls += L.meshes.length;
      }
    }
    for (const w of this.wheelMeshes.values()) { commit(w.mesh); if (w.mesh.visible) calls++; }
    commit(this.shadows);
    commit(this.glows, [this.glowColor, this.glowDir]);
    commit(this.pools);
    calls += [this.shadows, this.glows, this.pools].filter((m) => m.visible).length;

    // trim detail a little if a crowded street pushes past the triangle budget
    if (this.triangles > 430000) this.lodScale = max(0.5, this.lodScale * 0.94);
    else if (this.triangles < 340000) this.lodScale = min(1, this.lodScale * 1.02);
    Object.assign(this.stats, {
      triangles: this.triangles, moving: this.cars.length, parked: [...this.parked.values()].reduce((n, cars) => n + cars.length, 0), drawCalls: calls,
    });
  }

  // Call once per frame after the camera has been placed.
  update(dt, t, s, origin, camera, night) {
    const tmp = this.tmp;
    this.clock += dt;
    this.origin = origin;
    this.check(s);
    this.hero.s = this.hero.p = s;
    this.cruise ||= 26;

    camera.updateMatrixWorld();
    camera.getWorldDirection(tmp.fwd);
    tmp.cam.copy(camera.position);
    this.frustum.setFromProjectionMatrix(tmp.pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));

    if (this.needsFill) { this.needsFill = false; this.prepare(); this.populate(this.cruise, night); }
    this.simulate(dt);
    this.stream(night);
    this.streamParked();

    vehicleUniforms.uTime.value = t;
    vehicleUniforms.uNight.value = night;
    vehicleUniforms.uLeft.value = this.keep < 0 ? 1 : 0;
    this.lightUniforms.uGlare.value = clamp((night - 0.2) * 1.4, 0, 1);
    this.lightUniforms.uPool.value = clamp((night - 0.45) * 0.55, 0, 0.28);
    this.draw(camera, night);
  }
}

const dEase = (k) => { const t = clamp(k, 0, 1); return 30 * t * t * (t - 1) * (t - 1); };
const FLIP = new THREE.Matrix4().makeRotationY(PI);
const MAT = new THREE.Matrix4(), MAT2 = new THREE.Matrix4();
const STILL = new THREE.Matrix4();
const PARKED_STATE = [0, 0, 0, 0];
