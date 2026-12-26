// Signage for every place: shopfronts, neon, hanging signs, posters, billboards and road signs.
//
//   const signs = initSigns();                       // once
//   const dressed = signs.begin(ctx);                // per chunk, ctx = what structures.populate receives
//   regions[ctx.region]?.(dressed, ...);             // every dressed.put(building) also gets its signs
//   dressed.end();                                   // adds roadside signs and the chunk's two meshes
//   signs.setNight(night);                           // with the other night lights
//
// All artwork is baked by tools/make-signs.mjs into one colour and one glow atlas per region.
import * as THREE from 'three';
import * as C from './signs-content.js';
import * as K from './signs-kinds.js';
import { mergeSolid, mergeFx } from './signs-geo.js';
import { hash } from './road.js';
import { REGIONS, plateSpeed } from './regions.js';

import atlasData from '../assets/signs/atlas.json';
import neonData from '../assets/signs/neon.json';
import usaMap from '../assets/signs/usa.webp';
import usaGlow from '../assets/signs/usa_e.webp';
import europeMap from '../assets/signs/europe.webp';
import europeGlow from '../assets/signs/europe_e.webp';
import japanMap from '../assets/signs/japan.webp';
import japanGlow from '../assets/signs/japan_e.webp';
import icelandMap from '../assets/signs/iceland.webp';
import icelandGlow from '../assets/signs/iceland_e.webp';

// fascias that only belong on a tavern front
const TAVERN = ['jp_sake', 'jp_yakitori', 'jp_izakaya', 'jp_oden'];
const URLS = { usa: [usaMap, usaGlow], europe: [europeMap, europeGlow], japan: [japanMap, japanGlow], iceland: [icelandMap, icelandGlow] };
const PI = Math.PI;
const KERB = 8.2;    // posts share the line of the street lamps; parked vehicles stand further out
const PAVEMENT = 12.9; // between the avenue trees and the shopfronts
const NEAR = 110; // metres: brackets, bolts, tubes and contact shadows are only drawn this close
const mod = (a, n) => ((a % n) + n) % n;
const Y = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);

/* ================================================= materials ================================================= */
export function solidMaterial(uniforms) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, emissive: '#ffffff', alphaTest: 0.5 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = `attribute vec3 surf; varying vec3 vSurf;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSurf = surf;')}`;
    sh.fragmentShader = `uniform float uGlow, uNeon, uLamp, uRetro; varying vec3 vSurf;\n${sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vSurf.z > -.01) totalEmissiveRadiance *= vSurf.z * uGlow;
        else if (vSurf.z > -10.) totalEmissiveRadiance = vColor.rgb * -vSurf.z * uNeon;
        else if (vSurf.z > -19.5) totalEmissiveRadiance = vColor.rgb * (-vSurf.z - 10.) * uLamp;
        else // road sheeting throws headlights straight back
          totalEmissiveRadiance = diffuseColor.rgb * uRetro * pow(max(dot(normal, normalize(vViewPosition)), 0.), 4.)
            * (1. - smoothstep(25., 160., length(vViewPosition)));`)
      .replace('#include <aomap_fragment>', `
        // A board stands upright in the full beam, dozens of times brighter than the road beside it. By night the
        // direct light on its sheeting rolls off, so that it stays under the bloom and the lettering can be read.
        if (vSurf.z <= -19.5 && uRetro > 0.) {
          float onWhite = max(max(reflectedLight.directDiffuse.r, reflectedLight.directDiffuse.g), reflectedLight.directDiffuse.b)
            / max(max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b), .02);
          float held = onWhite < .2 ? onWhite : .2 + .3 * (1. - exp(-(onWhite - .2) / .3));
          float dim = mix(1., held / max(onWhite, 1e-4), min(uRetro * 4., 1.));
          reflectedLight.directDiffuse *= dim;
          reflectedLight.directSpecular *= dim;
        }
        #include <aomap_fragment>`)}`;
  };
  m.customProgramCacheKey = () => 'signs-solid';
  return m;
}

// contact shadows darken, lamp and neon halos add light: one premultiplied pass does both
function fxMaterial(uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms },
    vertexShader: `
      attribute vec3 tint; attribute float kind;
      varying vec2 vUv; varying vec3 vTint; varying float vKind;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv; vTint = tint; vKind = kind;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D map; uniform float uShadow, uHalo;
      varying vec2 vUv; varying vec3 vTint; varying float vKind;
      #include <fog_pars_fragment>
      void main() {
        float fade = 1.; // shadows and halos are simply faded out by fog rather than tinted by it
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            fade = exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            fade -= smoothstep(fogNear, fogFar, vFogDepth);
          #endif
        #endif
        vec4 sharp = texture2D(map, vUv), soft = texture2D(map, vUv, 2.6);
        if (vKind < .5) gl_FragColor = vec4(0., 0., 0., sharp.a * vTint.r * uShadow * fade);
        else if (vKind < 1.5) gl_FragColor = vec4(vTint * sharp.rgb * sharp.a * uHalo * fade, 0.);
        else if (vKind < 2.5) gl_FragColor = vec4(0., 0., 0., soft.a * vTint.r * uShadow * fade);
        else gl_FragColor = vec4(vTint * soft.a * uHalo * fade, 0.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    fog: true, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
}

function levelOfDetail(renderer, scene, camera, geometry) {
  // a chunk reaches from its origin 80 m up the road
  const near = Math.abs(camera.position.z - (this.matrixWorld.elements[14] - 40)) < NEAR;
  geometry.setDrawRange(0, near ? Infinity : geometry.userData.base);
}

/* ====================================== what hangs on which building ====================================== */
// These numbers mirror the buildings in structures.js (local x right, y up, z out to the street).
const HAUS_SHOPS = [[0, 1, 3], [0, 2, 3], [0, 1, 2]], HAUS_DOOR = [2, 1, 3];
const TOKYO = [
  [7.2, 6, 'band', 'konbini'], [9, 9, 'balcony', 'shop'], [5.8, 8, 'small', 'izakaya'], [8.2, 5, 'balcony', 'shop'],
  [10, 11, 'band', 'shop'], [6.4, 4, 'small', 'izakaya'], [7.8, 7, 'band', 'shop'], [9.4, 8, 'small', 'konbini'],
];
const ISLE = [[7.6, 2], [9.4, 2], [6.8, 2], [8.2, 1]];
const MED_W = [9, 7.6, 11, 6.2], JP_W = [8.4, 7.2, 9.4], CHALET_W = [10, 8.4, 11.6], DECO_W = [15, 12.5, 16], DECO_FLOORS = [3, 2, 3];

const DRESS = {
  haus(x, p, v) {
    if (Math.abs(p.d) > 26) return;
    const w = 15.9, z = 6, bw = w / 4;
    for (const i of HAUS_SHOPS[v]) {
      const a = -w / 2 + i * bw, cx = a + (0.45 + bw - 0.2) / 2;
      const t = x.shop(p, x.next('fascia'), 3.33, 0.66, cx, 3.36, z + 0.1); // proud of the rainwater pipes
      if (t.h && x.chance(0.6)) x.add(x.hanging(t.h), p, a + 0.14, 4.08, z + 0.03);
      else if (x.chance(0.08)) x.add(x.blade(x.next('vertical'), 0.72, 0.66), p, a + 0.14, 5.0, z);
      if (t.a && x.chance(0.45)) x.onGround(x.aboard(t.a), p, cx + x.spread(0.9), z + 1.7, x.spread(0.3));
      if (t.n && x.chance(0.35)) x.add(x.neon(t.n, 1.45), p, cx + x.spread(0.5), 2.1, z - 0.2);
    }
    x.add(x.number(0.3), p, -w / 2 + HAUS_DOOR[v] * bw + 0.45, 2.3, z + 0.045);
    // the end walls face the traffic: street names and bills go there
    for (const side of [-1, 1]) {
      if (x.chance(0.3)) x.add(x.plate(x.next('plates'), 1.15), p, side * (w / 2 + 0.012), 3.3, z - 0.85, (side * PI) / 2);
      if (x.chance(0.2)) x.add(x.wallPoster(x.next('poster')), p, side * (w / 2 + 0.012), 1.1, z - 2.6, (side * PI) / 2);
    }
  },

  tokyo(x, p, v) {
    const [w, floors, style, shop] = TOKYO[v], gh = 3.7, fh = 3, z = 5, H = gh + floors * fh, near = Math.abs(p.d) < 25;
    if (near) {
      const id = shop === 'konbini' ? 'jp_konbini' : shop === 'izakaya' ? x.next('tavern') : x.next('fascia');
      const width = shop === 'konbini' ? Math.min(w - 0.3, 8.6) : Math.min(w - 0.5, shop === 'izakaya' ? 4 : 4.6);
      const t = x.shop(p, id, width, 0.7, 0, 2.93, z + 0.22); // proud of the roller shutter box
      const gap = style === 'balcony' ? 0.66 : 0.14;
      if (shop !== 'konbini' || x.chance(0.5)) {
        const tenants = Array.from({ length: Math.min(floors - 1, 6) }, () => x.next('tenant'));
        x.add(x.stack(tenants, gap), p, -w / 2 + 0.34, gh + 0.55, z);
      }
      // blades start above the next building's tenant boards (which end near 6.7 m), so neither hides the other
      if (floors >= 5 && x.chance(0.7)) x.add(x.blade(x.next('vertical'), 0.78, gap), p, w / 2 - 0.34, gh + 3.9, z);
      if (floors > 8 && x.chance(0.6)) x.add(x.blade(x.next('vertical'), 0.78, gap), p, w / 2 - 0.34, gh + 7.5, z);
      if (style !== 'balcony' && x.chance(0.3)) x.add(x.neon(x.next('neon'), 1.7), p, x.spread(0.4), gh + 0.62, z + 0.02);
      // the curtain hangs over the first shop bay, which is where the door is
      const n = Math.max(1, Math.round((w - 0.4) / 3.6)), sw = (w - 0.4) / n;
      if (t.noren && (shop === 'izakaya' || x.chance(0.7))) x.add(x.noren(t.noren), p, -w / 2 + 0.2 + sw / 2, 2.22, z - 0.02);
      if (shop === 'izakaya') {
        for (const u of [-w / 2 + 0.45, w / 2 - 1, w / 2 - 0.45]) x.add(x.lantern(t.lantern), p, u, 2.32, z + 0.72);
      }
      if (t.a && x.chance(0.55)) x.onGround(x.aboard(t.a), p, x.spread(0.25), z + 1.05, x.spread(0.25)); // clear of the vending machines
      if ((v === 0 || v === 3 || v === 6) && x.chance(0.8)) x.add(x.billboard(x.next('billboard'), Math.min(w * 0.8, 6.6), 1.5), p, 0, H, z - 0.7);
    } else if (x.chance(0.14)) x.add(x.billboard(x.next('billboard'), 8, 1.6), p, 0, H, z - 0.9);
  },

  isle(x, p, v) {
    if (Math.abs(p.d) > 27) return;
    const kind = v < 4 ? v : v === 4 ? 1 : 3;
    const [w, floors] = ISLE[kind], z = 3.5, bays = Math.round(w / 2.6), bw = w / bays;
    const odd = kind % 2, door = -w / 2 + (odd ? bays - 0.5 : 0.5) * bw, corner = (odd ? -1 : 1) * (w / 2 - 0.3);
    if (v >= 4) {
      const t = x.shop(p, x.next('fascia'), w * 0.68, 0.72, 0, 2.92, z + 0.012);
      if (t.h) x.add(x.hanging(t.h), p, corner, 2.8, z);
      if (t.a) x.onGround(x.aboard(t.a), p, door - (odd ? 1.3 : -1.3), z + 1.4, x.spread(0.3));
    } else {
      x.add(x.number(0.46), p, door + (odd ? -1 : 1) * bw * 0.37, floors > 1 ? 1.95 : 1.9, z + 0.07);
      if (x.chance(0.07)) x.add(x.hanging('is_h_bed'), p, corner, 2.8, z);
    }
  },

  med(x, p, v) {
    if (Math.abs(p.d) > 27) return;
    const w = MED_W[v], z = 3.5, bays = Math.round(w / 2.5), bw = w / bays, door = -w / 2 + (Math.floor(bays / 2) + 0.5) * bw;
    if (x.chance(0.45)) {
      const t = x.shop(p, x.next('fascia'), Math.min(bw * 1.45, 2.4), 0.47, door, 2.42, z + 0.045, false);
      if (t.h && x.chance(0.7)) x.add(x.hanging(t.h), p, door + bw * 0.55, 2.86, z);
      if (t.a && x.chance(0.7)) x.onGround(x.aboard(t.a), p, door - bw * 0.7, z + 1.0, x.spread(0.4));
    } else x.add(x.number(0.3), p, door - bw * 0.36, 1.75, z + 0.045);
  },

  deco(x, p, v) {
    if (p.d > 30 || p.d < 0) return;
    const w = DECO_W[v], z = 4.5, fh = 3.3, H = DECO_FLOORS[v] * fh, top = H + 2.2, tall = Math.min(5.2, top - fh - 0.4);
    x.add(x.panel('us_v_hotel', tall / 4, tall), p, 0, top - tall, z + 0.712);
    const room = w / 2 - 2 - 2.75, open = [];
    for (const side of [-1, 1]) {
      if (room > 1.3) open.push(x.shop(p, x.next('fascia'), room - 0.1, 0.58, side * (2.75 + room / 2), 2.66, z + 0.45, false));
    }
    const side = x.chance(0.5) ? -1 : 1;
    if (x.chance(0.75)) x.add(x.neonFit(x.next('neon'), Math.min(3.4, w / 2 - 2.2), 0.66), p, side * (w / 4 + 0.2), H + 0.43, z + 0.05);
    if (x.chance(0.5)) x.add(x.neon('us_neon_open', 0.95), p, -side * (w / 2 - 3.4), 1.85, z + 0.05);
    const board = open.find((t) => t.a);
    if (board && x.chance(0.7)) x.onGround(x.aboard(board.a), p, side * 3.6, z + 2.3, x.spread(0.3));
  },

  // the glazed ground floor of the towers: a unit box scaled to [width, 4.8, depth]
  lobby(x, p) {
    const [w, , depth] = p.scale;
    if (Math.abs(p.d) - depth / 2 > 19) return;
    const flat = { ...p, scale: [1, 1, 1] }, z = depth / 2;
    const n = Math.max(1, Math.floor((w - 0.6) / 4.3)), slot = (w - 0.6) / n;
    for (let i = 0; i < n; i++) {
      const cx = -w / 2 + 0.3 + slot * (i + 0.5);
      if (x.chance(0.9)) {
        const t = x.shop(flat, x.next('fascia'), Math.min(slot - 0.35, 3.3), 0.68, cx, 3.88, z);
        if (t.n && x.chance(0.35)) x.add(x.neon(t.n, 1.45), flat, cx + x.spread(0.6), 2.3, z + 0.03);
        if (t.a && x.chance(0.4)) x.onGround(x.aboard(t.a), flat, cx + x.spread(1.2), z + 1.15, x.spread(0.4));
      }
      if (x.chance(0.2)) x.add(x.blade(x.next('vertical'), 0.82, 0.3), flat, cx + slot / 2 - 0.2, 5.5, z - 0.15);
    }
  },

  chalet(x, p, v) {
    if (Math.abs(p.d) > 40) return;
    // the house name goes on the first balcony, under the flower boxes
    const id = x.chance(0.5) ? x.next('chalet') : null;
    if (id) x.shop(p, id, 2.4, 0.48, 0, 2.86, 4.5 + 1.155, false);
    if (id === 'ch_gasthof' || (!id && x.chance(0.25))) x.add(x.hanging('ch_h_gasthof'), p, (CHALET_W[v] / 3) * 0.22 + 0.22, 2.56, 4.5);
  },

  jp(x, p, v) {
    if (Math.abs(p.d) > 30) return;
    const bw = JP_W[v] / 2, left = -JP_W[v] / 2 + (v === 1 ? 0 : bw) + bw * 0.3;
    x.add(x.number(0.3), p, left - 0.2, 1.4, 4.02);
  },

  column(x, p) {
    const bills = Array.from({ length: 6 }, () => x.next('poster'));
    x.add(x.columnBills(bills), p, 0, 0, 0);
  },

  torii(x, p) {
    const [sx, sy, sz] = p.scale, part = x.plaque(1.1 * sx, 1.45 * sy);
    x.add(part, p, 0, 8.75, 0.226 + 0.001 / sz);
    x.add(part, p, 0, 8.75, -0.226 - 0.001 / sz, PI);
  },

  seatorii(x, p) {
    const part = x.plaque(1.5, 2.2);
    x.add(part, p, 0, 10.65, 0.366);
    x.add(part, p, 0, 10.65, -0.366, PI);
  },
};

/* ================================================= roadside ================================================= */
// one entry per 80 m of road, repeated; an entry is a list of plates, or a word for something bigger.
// No advertising boards on the French coast and hill roads or in open Iceland: they are banned or very rare there.
// ('us_limit' and the like: the plate for the limit of the scene being driven)
const ROADSIDE = {
  usa: {
    coast: [['us_limit'], null, ['us_welcome'], 'billboard', ['us_w_ped'], ['us_g_ocean'], 'pylon', ['us_route'], 'billboard', ['us_g_downtown'], null, ['us_mile']],
    city: [['us_limit'], 'street', ['us_nopark'], ['us_g_nyc'], 'street', ['us_oneway'], 'poster', 'street', ['us_w_ped'], 'poster'],
    hills: [['us_limit'], ['us_w_rocks'], 'billboard', ['us_g_exit'], ['us_w_curve'], ['us_g_overlook'], ['us_w_deer'], 'pylon', ['us_g_mesa'], ['us_mile'], 'billboard', ['us_route']],
  },
  europe: {
    coast: [['eu_limit'], ['eu_d_nice', 'eu_d_cannes', 'eu_d_antibes'], null, ['eu_village'], ['eu_limit', 'eu_rappel'], null, ['eu_cross'], ['eu_village_end'], ['eu_noover'], null],
    city: [['eu_limit'], 'street', ['eu_d_centre', 'eu_d_toutes'], 'poster', ['eu_cross'], 'street', ['eu_park'], 'poster', ['eu_d_paris', 'eu_d_centre'], ['eu_limit']],
    // (the hill country is the Swiss scene, so its boards are Swiss)
    hills: [['eu_limit'], ['eu_w_deer'], ['ch_d_interlaken', 'ch_d_grindelwald', 'ch_d_schlucht'], ['eu_w_bends'], null, null, ['eu_w_rocks'], ['eu_noover'], ['ch_village'], ['ch_village_end']],
  },
  japan: {
    coast: [['jp_limit'], 'gantry:jp_g_coast', null, ['jp_route134'], 'billboard', ['jp_w_curve', 'jp_c_rocks'], ['jp_city'], ['jp_nopark'], null, ['jp_limit']],
    city: [['jp_limit'], 'gantry:jp_g_city', 'street', ['jp_stop'], 'poster', ['jp_nopark'], 'gantry:jp_g_city2', 'street', ['jp_w_curve'], 'poster', ['jp_limit']],
    hills: [['jp_limit'], ['jp_w_deer', 'jp_c_animal'], null, ['jp_route138'], ['jp_w_rocks', 'jp_c_rocks'], 'gantry:jp_g_mount', ['jp_city2'], ['jp_w_curve'], 'billboard', ['jp_limit']],
  },
  iceland: {
    coast: [['is_limit'], ['is_d_south'], null, ['is_w_bridge', 'is_c_bridge'], ['is_sight2'], null, ['is_w_sheep'], null, ['is_w_gravel', 'is_c_gravel'], null],
    city: [['is_limit'], 'street', ['is_d_city'], 'poster', ['is_town2'], 'street', ['is_limit'], 'poster'],
    hills: [['is_limit'], ['is_w_sheep'], ['is_d_high'], null, ['is_w_deer'], ['is_sight'], ['is_w_crest', 'is_c_crest'], null, ['is_town'], ['is_w_gravel', 'is_c_gravel'], null],
  },
};

function roadside(x) {
  const { ctx, region } = x, { k, s0 } = ctx;
  const [coast, city, hills] = ctx.weights;
  const biome = city >= coast && city >= hills ? 'city' : coast >= hills ? 'coast' : 'hills';
  const list = ROADSIDE[region][biome];
  const limit = plateSpeed(REGIONS.find((r) => r.id === region), ['coast', 'city', 'hills'].indexOf(biome));
  const player = region === 'japan' ? -1 : 1; // the side the player drives on
  const heading = (s) => -Math.atan((ctx.roadX(s + 1) - ctx.roadX(s - 1)) / 2);
  const spec = (id) => C.ROAD[region].find((r) => r.id === id);
  // by the sea the barrier stands at 8 m on the water side, so posts there go just beyond it
  const kerb = (side) => (biome === 'coast' && side < 0 && region !== 'iceland' ? 8.75 : KERB);
  // a board on a mast arm over the carriageway, used where the verge is full of parked cars
  const arm = (id, s, side, turn) => {
    const toRoad = turn ? -1 : 1; // the builder reaches towards +x from the mast, seen from the front
    x.put(x.gantry(id, -side * toRoad * 4.8), s, side * kerb(side), heading(s) + turn);
  };
  const plates = (entry, s, side, turn) => {
    const ids = entry.map((id) => id.replace(/_limit$/, `_sp${limit}`));
    const specs = ids.map(spec), wide = Math.max(...specs.map((q) => q.w));
    if (biome === 'city' && wide > 2.2) return arm(ids[0], s, side, turn);
    const base = wide > 2.5 ? 1.7 : specs.length > 2 ? 1.75 : 2.15;
    x.put(x.road(ids, base), s, side * (wide > 2.2 ? 7.9 + wide / 2 : kerb(side)), heading(s) + turn);
  };
  const put = (entry, s, side, turn) => {
    if (!entry) return;
    if (Array.isArray(entry)) plates(entry, s, side, turn);
    else if (entry === 'street') x.put(x.streetPost(x.next('plates'), x.next('plates')), s - 8, side * kerb(side), heading(s));
    else if (entry === 'poster') x.put(x.cityPoster(x.next('poster'), x.next('poster')), s + 8, side * PAVEMENT, heading(s) + turn);
  };

  const entry = list[mod(k, list.length)], s = s0 + 30;
  if (typeof entry === 'string' && entry.startsWith('gantry:')) {
    if (region === 'japan') arm(entry.slice(7), s, player, 0);
  } else if (entry === 'billboard') {
    // inland by the sea, either side among the hills
    const side = biome === 'coast' ? 1 : mod(k, 2) ? 1 : -1, w = region === 'usa' ? 7.4 : 5.4;
    x.put(x.billboard(x.next('billboard'), w, 2.5), s, side * (9.9 + w / 2), heading(s) - side * 0.3);
  } else if (entry === 'pylon') {
    const side = biome === 'coast' ? 1 : mod(k, 2) ? 1 : -1;
    x.put(x.pylon(x.next('pylon')), s + 6, side * 12.8, heading(s) - side * 0.5);
  } else put(entry, s, player, 0);

  // the other carriageway has its own, seen from behind by the player
  const other = list[mod(k + (list.length >> 1), list.length)];
  if (Array.isArray(other) && hash(k * 7.31 + 2) < 0.5) put(other, s0 + 68, -player, PI);
  // towns always get an extra street name or poster
  if (biome === 'city') put(mod(k, 2) ? 'street' : 'poster', s0 + 62, mod(k, 4) < 2 ? 1 : -1, 0);
}

/* ================================================== runtime ================================================== */
export function initSigns() {
  const uniforms = { uGlow: { value: 0.02 }, uNeon: { value: 0.45 }, uLamp: { value: 0 }, uRetro: { value: 0 } };
  const fxUniforms = { map: { value: null }, uShadow: { value: 0.6 }, uHalo: { value: 0 } };
  const solid = solidMaterial(uniforms), fx = fxMaterial(fxUniforms);
  const loader = new THREE.TextureLoader(), textures = {}, templates = {}, orders = {};
  let current = null;

  const load = (url) => {
    const t = loader.load(url);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  // only the region on screen keeps its atlas in video memory
  function use(region) {
    if (region === current) return;
    textures[current]?.forEach((t) => t.dispose());
    current = region;
    const [map, glow] = (textures[region] ||= URLS[region].map(load));
    solid.map = map;
    solid.emissiveMap = glow;
    fxUniforms.map.value = map;
  }

  // a fixed shuffle per region and kind, so that neighbours never repeat each other
  function order(key, n) {
    if (!orders[key]) {
      const list = Array.from({ length: n }, (_, i) => i);
      let seed = [...key].reduce((s, c) => s * 31 + c.charCodeAt(0), 7) % 9973;
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(hash(seed++) * (i + 1));
        [list[i], list[j]] = [list[j], list[i]];
      }
      orders[key] = list;
    }
    return orders[key];
  }

  function chunkKit(ctx) {
    const region = ctx.region, items = [], counters = {};
    const atlas = { cells: atlasData.regions[region], width: atlasData.width, height: atlasData.heights[region] };
    const cached = (key, make) => (templates[`${region}|${key}`] ||= make());
    const find = (table, id) => {
      const s = table.find((q) => q.id === id);
      if (!s) throw new Error(`unknown sign ${id}`);
      return s;
    };
    let seed = ctx.k * 613.7 + 91;
    const random = () => hash(seed++);

    // [ids, how many one chunk usually takes]
    const decks = {
      fascia: [C.FASCIA[region].map((q) => q.id).filter((id) => id !== 'jp_konbini' && !TAVERN.includes(id) && !id.startsWith('ch_')), 11],
      tavern: [TAVERN, 1],
      chalet: [['ch_gasthof', 'ch_baeckerei', 'ch_sport', 'ch_kaeserei', 'ch_weinstube'], 1],
      vertical: [C.VERTICAL[region].map((q) => q.id), 3],
      poster: [C.POSTER[region].map((q) => q.id), 3],
      billboard: [C.BILLBOARD[region].map((q) => q.id).filter((id) => id !== 'is_b_map'), 1],
      plates: [C.PLATES[region].map((q) => q.id), 2],
      numbers: [C.NUMBERS[region].map((_, i) => `num${i}`), 3],
      neon: [C.NEON[region].map((q) => q.id), 2],
      pylon: [C.PYLON[region].map((q) => q.id), 1],
      tenant: [C.TENANTS.map((q) => q.id), 13],
    };

    const x = {
      ctx, region, items,
      next(kind) {
        const [ids, stride] = decks[kind];
        counters[kind] = (counters[kind] ?? mod(ctx.k, 4096) * stride) + 1;
        return ids[order(`${region}|${kind}`, ids.length)[mod(counters[kind], ids.length)]];
      },
      chance: (p) => random() < p,
      spread: (a) => (random() - 0.5) * 2 * a,

      /* templates, built once per region */
      fascia: (id, w, h, lamps = true) => cached(`f|${id}|${w.toFixed(2)}|${h}|${lamps}`, () => K.fascia(atlas, find(C.FASCIA[region], id), w, h, { lamps })),
      panel: (id, w, h) => cached(`p|${id}|${w.toFixed(2)}`, () => K.panel(atlas, find(C.VERTICAL[region], id), w, h)),
      blade: (id, w, gap) => cached(`b|${id}|${w}|${gap}`, () => K.blade(atlas, find(C.VERTICAL[region], id), w, gap)),
      hanging: (id) => cached(`h|${id}`, () => K.hanging(atlas, find(C.HANGING[region], id))),
      aboard: (id) => cached(`a|${id}`, () => K.aboard(atlas, find(C.ABOARD[region], id))),
      cityPoster: (a, b) => cached(`cp|${a}|${b}`, () => K.cityPoster(atlas, find(C.POSTER[region], a), find(C.POSTER[region], b))),
      wallPoster: (id) => cached(`wp|${id}`, () => K.wallPoster(atlas, find(C.POSTER[region], id))),
      columnBills: (ids) => cached(`cb|${ids}`, () => K.columnBills(atlas, ids.map((id) => find(C.POSTER[region], id)))),
      billboard: (id, w, base) => cached(`bb|${id}|${w.toFixed(1)}|${base}`, () => K.billboard(atlas, find(C.BILLBOARD[region], id), w, base)),
      road: (ids, base) => cached(`r|${ids}|${base}`, () => K.roadSign(atlas, ids.map((id) => find(C.ROAD[region], id)), base)),
      gantry: (id, reach) => cached(`g|${id}|${reach}`, () => K.gantry(atlas, find(C.ROAD[region], id), reach)),
      streetPost: (a, b) => cached(`sp|${a}|${b}`, () => K.streetPost(atlas, find(C.PLATES[region], a), find(C.PLATES[region], b))),
      plate: (id, w) => cached(`pl|${id}|${w}`, () => K.wallPlate(atlas, id, w)),
      number: (w) => { const id = x.next('numbers'); return cached(`no|${id}|${w}`, () => K.wallPlate(atlas, id, w)); },
      neon: (id, w, board = true) => cached(`n|${id}|${w}|${board}`, () => K.neon(atlas, find(C.NEON[region], id), neonData[id], w, { board })),
      neonFit: (id, maxW, maxH) => x.neon(id, Math.round(Math.min(maxW, (maxH * neonData[id].w) / neonData[id].h) * 10) / 10),
      stack: (ids, gap) => cached(`st|${ids}|${gap}`, () => K.tenantStack(atlas, ids.map((id) => find(C.TENANTS, id)), gap)),
      lantern: (id) => cached(`l|${id}`, () => K.lantern(atlas, find(C.LANTERN, id))),
      noren: (id) => cached(`nr|${id}`, () => K.noren(atlas, find(C.NOREN, id))),
      pylon: (id) => cached(`y|${id}`, () => K.pylon(atlas, find(C.PYLON[region], id))),
      plaque: (w, h) => cached(`pq|${w.toFixed(2)}|${h.toFixed(2)}`, () => K.plaque(atlas, w, h)),

      // a shop's name board; returns what else goes with that trade
      shop(p, id, w, h, lx, ly, lz, lamps = true) {
        x.add(x.fascia(id, w, h, lamps), p, lx, ly, lz);
        return C.TRADE[id] || {};
      },

      /* placing: in chunk coordinates (x = road offset + d, z = -(s - s0)) */
      stamp(part, px, py, pz, ry) {
        items.push({ part, matrix: new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), new THREE.Quaternion().setFromAxisAngle(Y, ry), ONE) });
      },
      local(p, lx, lz) {
        const c = Math.cos(p.rot), s = Math.sin(p.rot), X = lx * p.scale[0], Z = lz * p.scale[2];
        return [p.x + X * c + Z * s, p.z - X * s + Z * c];
      },
      // fixed to a building: (lx, ly, lz) in the building's own frame
      add(part, p, lx, ly, lz, ry = 0) {
        const [px, pz] = x.local(p, lx, lz);
        x.stamp(part, px, p.y + ly * p.scale[1], pz, p.rot + ry);
      },
      // standing on the pavement in front of a building
      onGround(part, p, lx, lz, ry = 0) {
        const [px, pz] = x.local(p, lx, lz), s = ctx.s0 - pz;
        x.stamp(part, px, ctx.groundY(s, px - ctx.roadX(s)), pz, p.rot + ry);
      },
      // on the verge at distance s, offset d
      put(part, s, d, ry) { x.stamp(part, ctx.roadX(s) + d, ctx.groundY(s, d), -(s - ctx.s0), ry); },
    };
    return x;
  }

  function finish(x) {
    const { ctx, items } = x;
    for (const [merge, material, solidPass] of [[mergeSolid, solid, true], [mergeFx, fx, false]]) {
      const geometry = merge(items);
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = solidPass;
      mesh.receiveShadow = solidPass;
      mesh.renderOrder = solidPass ? 0 : 1;
      mesh.onBeforeRender = levelOfDetail;
      ctx.add(mesh, ctx.s0, -ctx.roadX(ctx.s0), 0, 0); // vertices are already in chunk coordinates
      // the chunk group is dropped as a whole; free the merged buffers with it
      const group = mesh.parent;
      const free = () => { geometry.dispose(); group.removeEventListener('removed', free); };
      group.addEventListener('removed', free);
    }
  }

  return {
    setNight(night) {
      const n = Math.min(1, Math.max(0, night));
      uniforms.uGlow.value = 0.015 + n * 1.05;
      uniforms.uNeon.value = 0.4 + n * 1.5;
      uniforms.uLamp.value = THREE.MathUtils.smoothstep(n, 0.12, 0.55);
      uniforms.uRetro.value = n * 0.55;
      fxUniforms.uShadow.value = 0.62 * (1 - 0.5 * n);
      fxUniforms.uHalo.value = THREE.MathUtils.smoothstep(n, 0.1, 0.95);
    },
    begin(ctx) {
      if (!URLS[ctx.region]) return { ...ctx, end() {} }; // a destination this kit has no artwork for
      use(ctx.region);
      const x = chunkKit(ctx);
      const put = (name, s, d, opts = {}) => {
        ctx.put(name, s, d, opts);
        const m = /^st_([a-z]+?)(\d)?$/.exec(name), dress = m && DRESS[m[1]];
        if (!dress) return;
        const p = {
          s, d, x: ctx.roadX(s) + d, z: -(s - ctx.s0),
          y: (opts.y ?? ctx.groundY(s, d)) - (opts.sink || 0), rot: opts.rot || 0, scale: opts.scale || [1, 1, 1],
        };
        dress(x, p, Number(m[2] ?? 0));
      };
      return { ...ctx, put, end() { roadside(x); finish(x); } };
    },
  };
}
