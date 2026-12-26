// Artificial light and how it travels: hundreds of lamps, shop fronts, signs and vehicle lamps without
// any three.js lights. Every frame the emitters near the camera are sorted into slices along the road
// and written to a small data texture; patched materials read the slice they stand in. See
// lighting-shader.js (surfaces and wet reflections), lighting-glow.js (air and sky),
// lighting-emitters.js (where light comes from) and lighting-lamps.js (lamp posts and lanterns).
import * as THREE from 'three';
import { LuminosityHighPassShader } from 'three/examples/jsm/shaders/LuminosityHighPassShader.js';
import { BIN, BINS, REFS, SLOTS, injectLightField, injectWaterMirror } from './lighting-shader.js';
import { KELVIN, TOWN_GLOW, deriveEmitters, fixedEmitters, glowEmitters, lampSpec } from './lighting-emitters.js';
import { Glows, MAX_GLOWS, SkyGlow } from './lighting-glow.js';
import { HEAD_AT, bonboriParts, lampClock, lampLevel, luminaire } from './lighting-lamps.js';
import { region } from './regions.js';
import { route } from './road.js';

export { KELVIN, lampSpec };
export const EMITTER = { LAMP: 0, LOBE: 1, BEAM: 2 };

/* ---------- no fireflies ---------- */
// A sun glint on a mirror-like pane or bonnet, or a sliver of a triangle, can come out thousands of times
// brighter than any lamp, and the bloom then spreads that single pixel into a great coloured ball of light.
// So the highlight of a lit surface is capped, and so is what the bloom is fed (which also drops any NaN).
// Lamps, lit windows and the sun's disc are not brighter than the caps. This module is loaded before the
// first shader is compiled and before main.js builds its bloom pass.
const GLINT_CAP = 8, BLOOM_CAP = 10;
const capped = (v, most) => `${v} *= min(1., ${most.toFixed(1)} / max(max(${v}.r, ${v}.g), max(${v}.b, 1e-4)));`;
THREE.ShaderChunk.lights_fragment_end += `
  ${capped('reflectedLight.directSpecular', GLINT_CAP)}
  #ifdef USE_CLEARCOAT
    ${capped('clearcoatSpecularDirect', GLINT_CAP)}
  #endif
`;
LuminosityHighPassShader.fragmentShader = LuminosityHighPassShader.fragmentShader.replace('float v = luminance( texel.xyz );',
  `if ( any( isnan( texel.rgb ) ) ) texel = vec4( 0.0 );
   ${capped('texel.rgb', BLOOM_CAP)}
   float v = luminance( texel.xyz );`);

export const QUALITY = [
  { slots: 6, spec: 0, refs: 12, glows: 120, cones: 0, reach: 220 },   // weak GPUs
  { slots: 9, spec: 1, refs: 22, glows: 220, cones: 22, reach: 320 },
  { slots: 12, spec: 1, refs: REFS, glows: MAX_GLOWS, cones: 56, reach: 420 },
];

/* ---------- tuning, all in one place ---------- */
const LAMP_POWER = { cobra: 520, slim: 430, lantern: 330 };
const LAMP_RANGE = 33;
const SPILL_GAIN = 2.6;          // painted shop emission -> light thrown on the pavement
const BEAM_POWER = 21000, BEAM_RANGE = 85, TAIL_POWER = 3.2;
const BEAM_COLOR = [1.0, 0.9, 0.74], TAIL_COLOR = [1.0, 0.035, 0.012];

const MAX_CANDIDATES = 3600, STRIDE = 12;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = new THREE.Vector3(), W = new THREE.Vector3(), F = new THREE.Vector3(), R = new THREE.Vector3();
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), ONE = new THREE.Vector3(1, 1, 1);

// keeps the n best scoring rows of a flat list (a heap with the weakest on top)
class Best {
  constructor(n, width) { this.score = new Float32Array(n); this.row = new Int32Array(n); this.data = new Float32Array(n * width); this.width = width; this.cap = n; this.n = 0; }
  begin(limit) { this.cap = Math.min(this.score.length, limit); this.n = 0; }
  slot(score) {
    const s = this.score, r = this.row;
    let i, row;
    if (this.n < this.cap) {
      row = i = this.n++;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (s[up] <= score) break;
        s[i] = s[up]; r[i] = r[up]; i = up;
      }
    } else {
      if (this.cap === 0 || score <= s[0]) return -1;
      row = r[0]; i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= this.n) break;
        if (c + 1 < this.n && s[c + 1] < s[c]) c++;
        if (s[c] >= score) break;
        s[i] = s[c]; r[i] = r[c]; i = c;
      }
    }
    s[i] = score; r[i] = row;
    return row * this.width;
  }
}

export class Lighting {
  constructor(scene) {
    this.scene = scene;
    this.data = new Float32Array(SLOTS * 3 * BINS * 4);
    this.texture = new THREE.DataTexture(this.data, SLOTS * 3, BINS, THREE.RGBAFormat, THREE.FloatType);
    this.texture.minFilter = this.texture.magFilter = THREE.NearestFilter;
    this.texture.needsUpdate = true;
    this.uniforms = {
      uLfData: { value: this.texture },
      uLfGrid: { value: new THREE.Vector4(0, 1 / BIN, BINS, SLOTS) },
      uLfAmb: { value: new THREE.Vector4() },
      uLfGlow: { value: new THREE.Vector4() },
      uLfMisc: { value: new THREE.Vector4(1, 420, 0, 0) },
      uLfRefP: { value: Array.from({ length: REFS }, () => new THREE.Vector4()) },
      uLfRefC: { value: Array.from({ length: REFS }, () => new THREE.Vector3()) },
      uLfWetRef: { value: new THREE.Vector4() },
    };
    this.binCount = new Int32Array(BINS);
    this.binItem = new Int32Array(BINS * SLOTS);
    this.binScore = new Float32Array(BINS * SLOTS);
    this.cand = new Float32Array(MAX_CANDIDATES * STRIDE);
    this.cands = 0;
    this.refs = new Best(REFS, 7);
    this.farRefs = new Best(REFS, 7); // over water: sources well off the road
    this.halos = new Best(MAX_GLOWS, 12);
    this.cones = new Best(64, 16);
    this.glows = new Glows(scene);
    this.skyGlow = new SkyGlow(scene);
    this.patched = new WeakMap(); // material -> the hook installed on it
    this.wanted = new WeakMap(); // material -> the options it was patched with
    this.matrices = [];
    this.derived = new Map();
    this.chunks = [];
    this.fixed = new Set();
    this.frameLights = [];
    this.vehicles = new WeakSet();
    this.driving = [];
    this.seen = new WeakSet(); // scene children already searched for lamps
    this.waters = 0;
    this.quality = 2;
    this.scanAge = 0;
    this.first = true;
    this.lampsOn = false;
    // results read by the caller each frame
    this.dark = 0;
    this.exposure = 1;
    this.moon = 1;
    this.bloom = { strength: 0.2, radius: 0.35, threshold: 1.7 };
    this.fogAdd = new THREE.Color();
    this.stats = { emitters: 0, binned: 0, glows: 0, mirrored: 0, dropped: 0 };
  }

  setQuality(level) { this.quality = Math.max(0, Math.min(2, level | 0)); }

  /* ---------- materials ---------- */
  // Teaches a lit material about the light field. `reflect` adds wet-ground mirroring.
  // `paint` = retroreflective road markings, `retro` = [r, g, b] for reflector studs and road signs.
  patch(material, options = {}) {
    if (!material) return;
    if (Array.isArray(material)) { material.forEach((m) => this.patch(m, options)); return; }
    if (Object.keys(options).length) this.wanted.set(material, options);
    const { reflect = false, paint = false, retro = null } = this.wanted.get(material) || options;
    if (this.patched.get(material) === material.onBeforeCompile || material.userData.noLightField) return;
    if (!(material.isMeshStandardMaterial || material.isMeshLambertMaterial || material.isMeshPhongMaterial)) return;
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    // road materials announce themselves through their program key (weather.js, roadsurface.js)
    const road = /weather2-road|roadsurface-road/.test(key) || material.userData.road === true;
    const mirrored = (reflect || road) && !!material.isMeshStandardMaterial;
    const towers = !!material.emissiveMap;
    // foliage overdraws heavily and its lighting is rough anyway: it reads only the strongest lamps
    const slots = material.alphaTest > 0 ? 5 : SLOTS;
    const uniforms = this.uniforms;
    material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
      before.call(this, shader, renderer);
      if (injectLightField(shader, { mirrored, paint: paint || road, retro, towers, slots })) Object.assign(shader.uniforms, uniforms);
    };
    const flags = `${mirrored ? '-wet' : ''}${paint || road ? '-paint' : ''}${retro ? `-retro${retro}` : ''}`;
    material.customProgramCacheKey = () => `${key}|lightfield${slots}${flags}`;
    this.patched.set(material, material.onBeforeCompile);
    material.needsUpdate = true;
  }

  patchTree(object) {
    object.traverse((o) => {
      if (!o.material) return;
      if (o.userData.road === true) o.material.userData.road = true;
      this.patch(o.material);
    });
  }

  // Lamps shine back from a custom water shader (a ShaderMaterial; `position` = its world position varying).
  patchWater(material, position = 'vW') {
    if (!material || this.patched.get(material) === material.onBeforeCompile) return;
    const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    const uniforms = this.uniforms;
    material.onBeforeCompile = function onBeforeCompile(shader, renderer) {
      before.call(this, shader, renderer);
      if (injectWaterMirror(shader, position)) Object.assign(shader.uniforms, uniforms);
    };
    material.customProgramCacheKey = () => `${key}|lightwater-${position}`;
    this.patched.set(material, material.onBeforeCompile);
    material.needsUpdate = true;
    this.waters++;
  }

  /* ---------- finding lamps by itself ---------- */
  // Reads the lamps, lanterns, shop fronts and windows out of destination-kit geometry under `root`, and any
  // hand-placed list in root.userData.lights = [{ position: [x,y,z], color, intensity, range, ... }] (root space,
  // same fields as addEmitter). update() calls this for every new direct child of the scene.
  adopt(root) {
    if (this.seen.has(root)) return;
    this.seen.add(root);
    this.patchTree(root);
    const lights = [];
    let moving = false;
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const at = o.geometry?.attributes;
      if (!o.isMesh || !at?.surf || at.glow?.itemSize !== 3) return;
      const list = glowEmitters(o.userData.full || o.geometry);
      if (!list.length) return;
      if (o.isInstancedMesh) {
        M2.copy(root.matrixWorld).invert().multiply(o.matrixWorld);
        const n = o.instanceMatrix.count;
        for (let i = 0; i < n; i++) {
          o.getMatrixAt(i, M);
          M.premultiply(M2);
          for (const s of list) this.glowLight(lights, s, M, null);
        }
      } else {
        moving = true;
        for (const s of list) this.glowLight(lights, s, null, o);
      }
    });
    for (const spec of root.userData.lights || []) lights.push(spec.lamp ? this.streetLamp(spec) : Object.assign(this.normalise(spec), { kind: 'lamp-fixed' }));
    if (!lights.length) return;
    // the stretch of road these lamps stand on, so that whole chunks out of reach are skipped at once
    let z0 = moving ? -1e9 : 1e9, z1 = -z0;
    if (!moving) for (const e of lights) { z0 = Math.min(z0, e.z - e.range); z1 = Math.max(z1, e.z + e.range); }
    else { z0 = -500; z1 = 500; }
    this.chunks.push({ group: root, lights, moving, z0, z1 });
  }

  // a street luminaire that another module built: { lamp: region id, position: head of the lamp, height }
  streetLamp({ lamp, position, height = 8 }) {
    const { style, color } = lampSpec(lamp, [0, 1, 0]);
    const [x, y, z] = position.isVector3 ? [position.x, position.y, position.z] : position;
    // a low post needs far less power for the same light on the pavement
    const power = LAMP_POWER[style] * Math.min(1, (height / 8) ** 1.6);
    return { type: EMITTER.LAMP, kind: 'glow', x, y, z, r: color[0] * power, g: color[1] * power, b: color[2] * power,
      power: power * Math.max(...color), range: LAMP_RANGE, dx: 0, dy: -1, dz: 0, p: 0, size: 0.3, sw: x, light: true, refl: true, halo: 1 };
  }

  // Adopt everything now in the scene (before shaders are compiled ahead of time).
  prepare() {
    for (const o of this.scene.children) if (o.isGroup && o.name !== 'traffic') this.adopt(o);
    this.patchTree(this.scene);
  }

  // one emitter from the kit, placed by an instance matrix or carried by a mesh
  glowLight(out, s, matrix, node) {
    let { p, n } = s, scale = 1;
    const m = matrix || node.matrixWorld;
    V.set(...p).applyMatrix4(m);
    W.set(...n).transformDirection(m);
    scale = Math.hypot(m.elements[0], m.elements[1], m.elements[2]);
    const height = s.p[1] * scale;
    const max = Math.max(s.color[0], s.color[1], s.color[2]) || 1;
    // a street lamp: a small bright face looking down from a few metres up
    const street = s.peak >= 1.5 && s.down < -0.35 && s.area < 1.5 && height > 3 && height < 14;
    let e;
    if (street) {
      const power = LAMP_POWER.cobra * 0.8 / max;
      e = { type: EMITTER.LAMP, kind: 'glow', r: s.color[0] * power, g: s.color[1] * power, b: s.color[2] * power,
        range: LAMP_RANGE, dx: 0, dy: -1, dz: 0, p: 0, size: 0.3, halo: 0.9, light: true, refl: true };
    } else {
      const small = s.peak >= 0.8 && s.area < 3;
      const k = SPILL_GAIN * (small ? 3.5 : 1) * scale * scale;
      const flux = s.flux * scale * scale * (small ? 4 : 1);
      e = { type: EMITTER.LOBE, kind: 'glow', r: s.color[0] * k, g: s.color[1] * k, b: s.color[2] * k,
        range: Math.min(17, 5 + Math.sqrt(flux) * 6), dx: W.x, dy: W.y, dz: W.z, p: s.oneSided,
        size: Math.max(0.25, s.size * scale), halo: small ? 0.45 : 0, light: height < 10, refl: true, small };
    }
    e.power = Math.max(e.r, e.g, e.b);
    if (node) { e.node = node; e.lx = p[0]; e.ly = p[1]; e.lz = p[2]; e.x = e.y = e.z = 0; } else { e.x = V.x; e.y = V.y; e.z = V.z; }
    e.sw = e.x;
    out.push(e);
  }

  studs() {
    if (!this.stud) {
      // amber on the driver's side, white on the other
      const materials = [['#8a4a0c', [3.6, 1.3, 0.12]], ['#aeb4bb', [3.2, 3.2, 3.0]]].map(([color, retro]) => {
        const m = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.2 });
        this.patch(m, { retro });
        return m;
      });
      this.stud = { geometry: new THREE.PlaneGeometry(0.075, 0.11), materials };
    }
    return this.stud;
  }

  /* ---------- static emitters ---------- */
  emittersFor(name, part) {
    if (!this.derived.has(name)) {
      const [geometry, material] = part || [];
      this.derived.set(name, fixedEmitters(name) || (name === 'st_lobby' ? [] : deriveEmitters(geometry, material)));
    }
    return this.derived.get(name);
  }

  // Call once for every new road chunk, after its instance lists are complete and before they are
  // turned into meshes. `lists` = { name: [{ m: Matrix4 }] } in chunk space, `parts` = { name: [geo, mat] }.
  // Adds lamp heads (on every 'pole') and lanterns to the group, and returns them for disposal.
  chunk(group, { lists, parts, region, weights, s0, roadX, roadY }) {
    const lights = [], owned = [];
    const roadAt = (z) => roadX(s0 - z);
    const addMesh = (geometry, material, count, shadow) => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.castShadow = shadow;
      mesh.receiveShadow = true;
      mesh.name = 'lighting';
      group.add(mesh);
      owned.push(mesh);
      return mesh;
    };
    const push = (e) => {
      e.power = Math.max(e.r, e.g, e.b);
      lights.push(e);
    };

    if (lists.pole?.length) {
      const spec = lampSpec(region, weights);
      const [geometry, material] = luminaire(spec.style, spec.tone, spec.color);
      const mesh = addMesh(geometry, material, lists.pole.length, true);
      const power = LAMP_POWER[spec.style], [hx, hy, hz] = HEAD_AT[spec.style], c = spec.color;
      lists.pole.forEach((item, i) => {
        mesh.setMatrixAt(i, item.m);
        V.set(hx, hy, hz).applyMatrix4(item.m);
        push({ type: EMITTER.LAMP, kind: 'lamp', x: V.x, y: V.y, z: V.z, r: c[0] * power, g: c[1] * power, b: c[2] * power,
          range: LAMP_RANGE, dx: 0, dy: -1, dz: 0, p: 0, size: 0.3, sw: item.m.elements[12], light: true, refl: true, halo: 1 });
      });
      mesh.computeBoundingSphere();
    }

    for (const [name, items] of Object.entries(lists)) {
      if (!name.startsWith('st_')) continue;
      const list = this.emittersFor(name, parts?.[name]);
      for (const item of items) {
        const e = item.m.elements;
        const off = Math.abs(e[12] - roadAt(e[14]));
        if (off > 70) continue;
        if (name === 'st_lobby') {
          // the glazed ground floor of a tower: two soft panels along its street face
          const w = Math.hypot(e[0], e[1], e[2]);
          for (const x of [-0.26, 0.26]) {
            V.set(x, 0.42, 0.53).applyMatrix4(item.m);
            W.set(0, 0, 1).transformDirection(item.m);
            const area = w * 0.5 * 2.6 * 0.3;
            push({ type: EMITTER.LOBE, kind: 'shop', x: V.x, y: V.y, z: V.z, r: area * 2.4, g: area * 1.7, b: area, range: 13,
              dx: W.x, dy: W.y, dz: W.z, p: 0.85, size: 1.6, sw: 0, light: off < 36, refl: true, halo: 0 });
          }
          continue;
        }
        if (!list.length) continue;
        const grow = Math.hypot(e[4], e[5], e[6]) * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[8], e[9], e[10]));
        for (const s of list) {
          V.set(...s.p).applyMatrix4(item.m);
          W.set(...s.n).transformDirection(item.m);
          const flux = s.flux * grow, k = SPILL_GAIN * Math.min(grow, 4);
          const height = V.y - (roadY ? roadY(s0 - V.z) : 0);
          push({ type: EMITTER.LOBE, kind: 'shop', x: V.x, y: V.y, z: V.z, r: s.color[0] * k, g: s.color[1] * k, b: s.color[2] * k,
            range: Math.min(17, 5 + Math.sqrt(flux) * 6), dx: W.x, dy: W.y, dz: W.z, p: s.omni ? 0 : 0.82, size: Math.max(0.25, s.size),
            sw: 0, light: off < 38 && height < 8.5, refl: off < 45, halo: s.glow || off < 30 ? 0.35 : 0 });
        }
      }
    }

    // reflector tabs on the roadside posts: they light up only in someone's headlamps
    const posts = [...(lists.post || []), ...(lists.marker || [])];
    if (posts.length) {
      const kerb = region === 'japan' ? -1 : 1; // the driver's side of the road
      const sides = [[], []];
      for (const item of posts) {
        const e = item.m.elements, rel = e[12] - roadAt(e[14]), s = s0 - e[14];
        M.makeRotationY(-Math.atan((roadX(s + 1) - roadX(s - 1)) / 2));
        M.setPosition(e[12], e[13] + 0.66, e[14] + 0.052);
        sides[rel * kerb > 0 ? 0 : 1].push(M.clone());
      }
      const studs = this.studs();
      sides.forEach((places, i) => {
        if (!places.length) return;
        const mesh = addMesh(studs.geometry, studs.materials[i], places.length, false);
        places.forEach((m, k) => mesh.setMatrixAt(k, m));
        mesh.computeBoundingSphere();
      });
    }

    // cherry-blossom road: paper lanterns under the trees
    if (region === 'japan' && weights[2] > 0.6) {
      const spots = [];
      for (const side of [-1, 1]) {
        for (let s = s0 + (side > 0 ? 3 : 11); s < s0 + 80; s += 16) spots.push([s, side * 9.25]);
      }
      const places = spots.map(([s, d]) => {
        M.makeRotationY(-Math.atan((roadX(s + 1) - roadX(s - 1)) / 2));
        M.setPosition(roadX(s) + d, roadY(s) - 0.3, -(s - s0));
        return M.clone();
      });
      for (const [geometry, material] of bonboriParts()) {
        const mesh = addMesh(geometry, material, places.length, material.emissiveMap == null);
        places.forEach((m, i) => mesh.setMatrixAt(i, m));
        mesh.computeBoundingSphere();
      }
      const c = KELVIN.lantern;
      for (const m of places) {
        const e = m.elements;
        push({ type: EMITTER.LOBE, kind: 'lamp', x: e[12], y: e[13] + 1.68, z: e[14], r: c[0] * 11, g: c[1] * 11, b: c[2] * 11,
          range: 11, dx: 0, dy: -1, dz: 0, p: 0, size: 0.45, sw: e[12], light: true, refl: true, halo: 0.6 });
      }
    }

    for (const mesh of owned) this.patch(mesh.material);
    this.patchTree(group);
    this.chunks.push({ group, lights, z0: -140, z1: 40 });
    return owned;
  }

  // A light that stays until removed. position/direction are in `parent` space when one is given
  // (and the light disappears with the parent), else in world space.
  addEmitter(spec) {
    const e = this.normalise(spec);
    this.fixed.add(e);
    return e;
  }

  removeEmitter(e) { this.fixed.delete(e); }

  // A light for this frame only.
  dynamic(spec) { this.frameLights.push(this.normalise(spec)); }

  normalise({ position, color = [1, 0.8, 0.6], intensity = 10, range = 10, direction = null, oneSided = direction ? 0.8 : 0,
    size = 0.3, parent = null, reflect = true, halo = 0.4, light = true, type = EMITTER.LOBE }) {
    const c = color.isColor ? [color.r, color.g, color.b] : color;
    const p = position.isVector3 ? [position.x, position.y, position.z] : position;
    const d = direction ? (direction.isVector3 ? [direction.x, direction.y, direction.z] : direction) : [0, -1, 0];
    const r = c[0] * intensity, g = c[1] * intensity, b = c[2] * intensity;
    return { type, kind: 'custom', x: p[0], y: p[1], z: p[2], r, g, b, power: Math.max(r, g, b), range,
      dx: d[0], dy: d[1], dz: d[2], p: oneSided, size, sw: 0, light, refl: reflect, halo, parent };
  }

  /* ---------- vehicles ---------- */
  // Call every frame for every vehicle that is a three.js group, before update(). Only the light it throws
  // is made here; the model draws its own lamps. headAt / tailAt are [half spacing, height, z] in the car's
  // frame (-z is forwards).
  vehicle(group, { brake = 0, leftHand = false, headAt = [0.62, 0.72, -2.32], tailAt = [0.66, 0.9, 2.36],
    spread = true, glare = true, power = 1, beam = true } = {}) {
    if (!this.vehicles.has(group)) { this.patchTree(group); this.vehicles.add(group); }
    this.driving.push({ group, matrix: null, brake, leftHand, glare, power, noBeam: !beam,
      headAt: headAt && (spread ? headAt : [0, headAt[1], headAt[2]]), tailAt: tailAt && (spread ? tailAt : [0, tailAt[1], tailAt[2]]) });
  }

  // The instanced traffic of traffic.js: beams and tail lights for every moving vehicle near the camera
  // (it draws its own lamp glare). Call every frame after traffic.update() and before update().
  traffic(traffic, camera) {
    if (traffic.pools) traffic.pools.material.visible = false; // the painted patches the beams replace
    const leftHand = region().leftHand;
    for (const c of traffic.cars) {
      const p = c.group.position;
      if (Math.abs(p.x - camera.position.x) + Math.abs(p.z - camera.position.z) > 380) continue;
      const i = this.driving.length;
      const m = this.matrices[i] || (this.matrices[i] = new THREE.Matrix4());
      m.compose(p, c.group.quaternion, ONE);
      const two = c.type === 'bicycle' || c.type === 'scooter' || c.type === 'moto';
      this.driving.push({ matrix: m, brake: c.brake || 0, leftHand, glare: false, headAt: c.k.head, tailAt: c.k.tail,
        power: c.type === 'bicycle' ? 0.06 : two ? 0.45 : 1 });
    }
  }

  // Instanced or merged traffic: the body's world matrix instead of a group (the matrix is copied).
  // head / tail as above, a half spacing of 0 is one centre lamp, null is none. power scales the beam
  // (1 car, 0.5 motorbike, 0.08 bicycle). glare: false if the caller draws its own lamp sprites.
  lampsAt(matrix, { head = null, tail = null, brake = 0, leftHand = false, glare = true, power = 1 } = {}) {
    const i = this.driving.length;
    const m = this.matrices[i] || (this.matrices[i] = new THREE.Matrix4());
    this.driving.push({ matrix: m.copy(matrix), brake, leftHand, glare, power, headAt: head, tailAt: tail });
  }

  /* ---------- per frame ---------- */
  // ctx: { dt, t, camera, night, weather, region, weights, weightsAhead, origin, roadY, roadSlope, flash }
  update({ dt, t, camera, night = 0, weather = {}, region = 'usa', weights = [0, 0, 0], weightsAhead = weights,
    origin = 0, roadY = 0, roadSlope = 0, flash = 0 }) {
    const q = QUALITY[this.quality];
    const { storm = 0, haze = 0, rain = 0, snow = 0, wet = 0, sand = 0, cloud = 0, cover = 0 } = weather;
    const dark = this.dark = clamp01(night + storm * 0.35 + haze * 0.15 + sand * 0.2);

    // street lamps switch with a little hysteresis, each one a moment after the last
    const want = this.lampsOn ? dark > 0.13 : dark > 0.22;
    lampClock.value.z = t;
    if (this.first || want !== this.lampsOn) {
      this.lampsOn = want;
      lampClock.value.x = this.first ? t - 100 : t;
      lampClock.value.y = want ? 1 : 0;
      this.first = false;
    }
    // shop fronts and signs throw light in step with structures.js's emissive; by day there is none
    const shops = dark > 0.04 ? clamp01((0.03 + dark * 1.5) / 1.53) : 0;
    const glare = 0.25 + 0.75 * dark;

    // lit air: how much of a lamp's light the weather scatters back to the eye
    const scatter = 0.0007 + 0.009 * haze * haze + 0.005 * rain + 0.009 * snow + 0.014 * sand;
    const extinct = scatter * 0.3;
    this.glows.uniforms.uScatter.value = 1;
    this.glows.uniforms.uExtinct.value = extinct;
    this.glows.uniforms.uDrops.value = rain;
    this.glows.uniforms.uFlakes.value = snow;
    this.glows.uniforms.uTime.value = t % 600;

    // new road chunks and set pieces: give their materials the light field before they are first drawn
    for (const o of this.scene.children) {
      if (!this.seen.has(o) && o.isGroup && o.name !== 'traffic') this.adopt(o);
    }

    camera.updateMatrixWorld();
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    // street bounce light on destinations: biomeAt() is zero there, so main.js's city term never applies.
    // main.js sets the hemisphere light afresh every frame before this runs.
    const street = route?.streetAt?.(origin - cz) ?? 0;
    if (street > 0) {
      this.hemi ||= this.scene.children.find((o) => o.isHemisphereLight);
      if (this.hemi) this.hemi.intensity += street * 0.45 * (1 - night);
    }
    camera.getWorldDirection(F);
    const z0 = Math.ceil((cz + 90) / BIN) * BIN, zFar = z0 - BINS * BIN;
    const mirror = (wet > 0.06 && cover < 0.6) || this.waters > 0;

    this.cands = 0;
    this.binCount.fill(0);
    const across = mirror && this.waters ? q.refs >> 1 : 0;
    this.farRefs.begin(across);
    this.refs.begin(mirror ? q.refs - across : 0);
    this.halos.begin(q.glows - q.cones);
    this.cones.begin(scatter > 0.004 ? q.cones : 0);
    this.stats.dropped = 0;
    let local = 0, total = 0;

    const consider = (e, x, y, z, level) => {
      if (level < 0.004) return;
      total++;
      const dx = x - cx, dy = y - cy, dz = z - cz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 360000 || (dz > 130 && e.type !== EMITTER.BEAM)) return;
      const ahead = (dx * F.x + dy * F.y + dz * F.z) / Math.sqrt(d2 + 1e-6);
      const lamp = e.type === EMITTER.LAMP, beam = e.type === EMITTER.BEAM;
      if (e.light && z - e.range < z0 && z + e.range > zFar && (lamp || beam || d2 < 210 * 210)) {
        this.bin(e, x, y, z, level, z0);
      }
      if (lamp && d2 < 2500) local += e.power * level / (d2 + 60);
      // mirrored in wet ground: only things in front of the camera matter
      if (mirror && e.refl && ahead > 0.2 && d2 < 330 * 330) {
        // over water the streaks one sees come from the far bank, not from the lamps beside the road
        const far = this.farRefs.cap > 0 && Math.abs(dx) > 18;
        const list = far ? this.farRefs : this.refs;
        // (far ones count only inside the picture, or those abreast of the car would take every place)
        const i = far && ahead < 0.72 ? -1 : list.slot(e.power * level / (d2 + (far ? 40000 : 400)) * (beam ? 0.06 : 1));
        if (i >= 0) {
          const a = list.data;
          const k = level * (beam ? 0.11 : lamp ? 0.11 : 0.5) * (far ? 2.5 : 1);
          a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = e.size;
          a[i + 4] = e.r * k; a[i + 5] = e.g * k; a[i + 6] = e.b * k;
        }
      }
      if (e.halo > 0 && ahead > 0.1 && d2 < 600 * 600 && !beam) {
        const fade = 1 - smooth(350, 600, Math.sqrt(d2));
        // glare round the source; strongest for bare lamps seen from below
        // (many lamps in a row would otherwise pile into one white blot at the end of a straight street)
        const k = level * glare * fade * e.halo * (lamp ? 0.0036 : 0.026) * Math.min(1, 6400 / (d2 + 1)) ** 0.35;
        const i = this.halos.slot(e.power * level * e.halo / (d2 + 900));
        if (i >= 0) {
          const a = this.halos.data;
          a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = 0; a[i + 4] = e.r * k; a[i + 5] = e.g * k; a[i + 6] = e.b * k;
          a[i + 7] = lamp ? 0.75 : Math.min(1.4, e.size * 1.6);
        }
        // the lit volume of air beneath a lamp
        if (ahead > -0.2 && d2 < 260 * 260 && !e.small) { // (small bulbs keep to their glare)
          const reach = lamp ? 4.5 + 7.5 * clamp01(haze + snow * 0.5 + sand) : 2.6 + e.size * 2;
          const j = this.cones.slot(e.power * level / (d2 + 500));
          if (j >= 0) {
            const a = this.cones.data;
            const s = level * scatter * (lamp ? 0.036 : 0.4) * (1 - smooth(180, 260, Math.sqrt(d2)));
            a[j] = x; a[j + 1] = y; a[j + 2] = z; a[j + 3] = reach;
            a[j + 4] = e.dx; a[j + 5] = e.dy; a[j + 6] = e.dz; a[j + 7] = lamp ? 0.42 : e.p > 0.3 ? 0.2 : -1;
            a[j + 8] = e.r * s; a[j + 9] = e.g * s; a[j + 10] = e.b * s;
            a[j + 11] = 0;
            a[j + 12] = e.dx * reach * 0.45; a[j + 13] = e.dy * reach * 0.45; a[j + 14] = e.dz * reach * 0.45; a[j + 15] = reach * 0.95;
          }
        }
      }
    };

    this.glows.begin();

    // chunks that have been dropped from the scene take their lights with them
    let kept = 0;
    for (const c of this.chunks) {
      if (!c.group.parent) continue;
      this.chunks[kept++] = c;
      if (!c.group.visible) continue;
      const gz = c.group.position.z, gx = c.group.position.x, gy = c.group.position.y;
      // halos are seen to 600 m ahead; nothing matters far behind the camera
      if (gz + c.z0 > cz + 130 || gz + c.z1 < cz - 600) continue;
      if (c.moving) c.group.updateMatrixWorld();
      for (const e of c.lights) {
        const level = e.kind === 'lamp' ? lampLevel(e.sw) : e.kind === 'glow' && e.type === EMITTER.LAMP ? lampLevel(e.sw + gx) : e.kind === 'lamp-fixed' ? (this.lampsOn ? 1 : 0) : shops;
        if (level < 0.004) continue;
        if (e.node) {
          V.set(e.lx, e.ly, e.lz).applyMatrix4(e.node.matrixWorld);
          if (e.node.visible) consider(e, V.x, V.y, V.z, level);
        } else consider(e, e.x + gx, e.y + gy, e.z + gz, level);
      }
    }
    this.chunks.length = kept;

    for (const list of [this.fixed, this.frameLights]) {
      for (const e of list) {
        if (e.parent) {
          if (!e.parent.parent) { this.fixed.delete(e); continue; }
          V.set(e.x, e.y, e.z).applyMatrix4(e.parent.matrixWorld);
          consider(e, V.x, V.y, V.z, 1);
        } else consider(e, e.x, e.y, e.z, 1);
      }
    }
    this.frameLights.length = 0;

    this.vehicleLights(consider, { dt, dark, haze, rain, snow, sand, scatter, cx, cy, cz });

    this.writeGrid(z0, q);

    /* wet reflections */
    const refP = this.uniforms.uLfRefP.value, refC = this.uniforms.uLfRefC.value;
    let refs = 0;
    for (const list of [this.refs, this.farRefs]) {
      for (let i = 0; i < list.n; i++, refs++) {
        const a = list.data, o = i * 7;
        refP[refs].set(a[o], a[o + 1], a[o + 2], a[o + 3]);
        refC[refs].set(a[o + 4], a[o + 5], a[o + 6]);
      }
    }
    this.uniforms.uLfWetRef.value.set(refs, smooth(0.06, 0.6, wet) * (1 - clamp01(cover * 1.6)), rain, 9);

    /* halos and cones */
    const g = this.glows;
    {
      const a = this.cones.data;
      for (let i = 0; i < this.cones.n; i++) {
        const o = i * 16;
        g.push(a[o], a[o + 1], a[o + 2], a[o + 3], a[o + 4], a[o + 5], a[o + 6], a[o + 7], a[o + 8], a[o + 9], a[o + 10], 0,
          a[o + 12], a[o + 13], a[o + 14], a[o + 15]);
      }
      const h = this.halos.data;
      for (let i = 0; i < this.halos.n; i++) {
        const o = i * 12;
        g.push(h[o], h[o + 1], h[o + 2], 0, 0, -1, 0, -1, h[o + 4], h[o + 5], h[o + 6], 1, 0, 0, 0, h[o + 7]);
      }
    }
    g.end();

    /* the town in the sky and in the shadows */
    const tone = TOWN_GLOW[region] || TOWN_GLOW.usa;
    const nightSky = smooth(0.35, 0.95, night);
    const town = (w) => 0.2 * w[0] + 1.0 * w[1] + 0.07 * w[2];
    const here = town(weights), ahead = town(weightsAhead);
    const air = 0.028 + 0.075 * cloud + 0.03 * haze;
    const sky = this.skyGlow;
    const strength = nightSky * air * Math.max(here, ahead);
    sky.mesh.visible = strength > 0.001;
    sky.mesh.position.copy(camera.position);
    sky.uniforms.uColor.value.setRGB(tone[0] * strength, tone[1] * strength, tone[2] * strength);
    sky.uniforms.uCloud.value = cloud;
    const top = Math.max(here, ahead, 1e-3);
    sky.uniforms.uAhead.value = ahead / top;
    sky.uniforms.uBehind.value = here / top * 0.8;
    sky.uniforms.uDrift.value = (t * 0.004) % 100;

    const lit = smooth(0.2, 0.75, dark);
    const bounce = lit * (0.012 + 0.1 * weights[1] + 0.015 * weights[0]);
    this.uniforms.uLfAmb.value.set(tone[0] * bounce, tone[1] * bounce, tone[2] * bounce, roadY);
    const glow = lit * (0.008 + here * (0.035 + 0.06 * cloud));
    this.uniforms.uLfGlow.value.set(tone[0] * glow, tone[1] * glow, tone[2] * glow, roadSlope);
    // by day nothing is lit, so the shaders skip their loop
    this.uniforms.uLfMisc.value.set(q.spec, this.stats.binned ? q.reach : 0, t % 600, origin);

    // fog and haze over a town take the colour of its lamps
    const fog = lit * (haze * 0.012 + rain * 0.004 + snow * 0.008) * (0.25 + here);
    this.fogAdd.setRGB(tone[0] * fog, tone[1] * fog, tone[2] * fog);

    /* a calm camera: the eye adapts slowly, and only bright sources bloom */
    const brightness = clamp01(local * 0.045 + here * 0.45);
    const target = dark > 0.4 ? 1.1 - 0.2 * brightness : 1;
    this.exposure += (target * (1 - flash * 0.12) * (1 - (0.3 * cover + 0.1 * snow) * dark) - this.exposure) * (1 - Math.exp(-dt * 0.8));
    this.moon = 1 - 0.55 * weights[1] * night - 0.2 * night;
    this.bloom.strength = 0.1 + 0.22 * dark + 0.05 * haze * dark;
    this.bloom.threshold = 1.85 - 0.25 * dark;

    this.stats.emitters = total;
    this.stats.glows = g.count;
    this.stats.mirrored = refs;

    // materials added by others (people, trees, traffic) get the light too
    if ((this.scanAge += dt) > 1) { this.scanAge = 0; this.patchTree(this.scene); }
  }

  vehicleLights(consider, { dark, haze, rain, snow, sand, scatter, cx, cy, cz }) {
    const lampsNeeded = dark > 0.18 || haze > 0.35 || rain > 0.2 || snow > 0.2 || sand > 0.3;
    const night = Math.max(dark, haze * 0.6);
    const g = this.glows;
    // only the nearest few beams light the world, so that street lamps keep their places
    let beams = 0;
    for (const v of this.driving) {
      if (v.group) v.group.updateMatrixWorld();
      const e = (v.matrix || v.group.matrixWorld).elements;
      v.d2 = (e[12] - cx) ** 2 + (e[14] - cz) ** 2;
    }
    this.driving.sort((a, b) => a.d2 - b.d2);
    for (const v of this.driving) {
      const world = v.matrix || v.group.matrixWorld;
      F.set(0, 0, -1).transformDirection(world);
      R.set(1, 0, 0).transformDirection(world);
      const braking = v.brake > 0.05 ? 1 : 0;
      // dipped beam
      if (lampsNeeded && !v.noBeam && v.headAt && v.d2 < 240 * 240 && beams < [3, 4, 6][this.quality]) {
        const power = BEAM_POWER * v.power * (0.3 + 0.7 * smooth(0.15, 0.85, night));
        V.set(0, v.headAt[1], v.headAt[2]).applyMatrix4(world);
        const e = { type: EMITTER.BEAM, x: V.x, y: V.y, z: V.z, r: BEAM_COLOR[0] * power, g: BEAM_COLOR[1] * power, b: BEAM_COLOR[2] * power,
          power, range: BEAM_RANGE, dx: F.x, dy: F.y, dz: F.z, p: v.leftHand ? -1 : 1, size: 0.14, light: true, refl: false, halo: 0 };
        consider(e, e.x, e.y, e.z, 1);
        beams++;
      }
      if (v.tailAt && (lampsNeeded || braking)) {
        const tail = (lampsNeeded ? 1 : 0.15) * TAIL_POWER * (1 + 3 * v.brake);
        V.set(0, v.tailAt[1], v.tailAt[2] + 0.12).applyMatrix4(world);
        consider({ type: EMITTER.LOBE, x: V.x, y: V.y, z: V.z, r: TAIL_COLOR[0] * tail, g: TAIL_COLOR[1] * tail, b: TAIL_COLOR[2] * tail,
          power: tail, range: 7, dx: -F.x, dy: -F.y, dz: -F.z, p: 0.55, size: 0.5, light: true, refl: false, halo: 0 }, V.x, V.y, V.z, 1);
      }

      // each lamp on its own: reflections on the wet road, glare and beams in the air
      for (const [at, front] of [[v.headAt, 1], [v.tailAt, -1]]) {
        if (!at || (!lampsNeeded && !(braking && front < 0))) continue;
        const colour = front > 0 ? BEAM_COLOR : TAIL_COLOR;
        for (const side of at[0] > 0.01 ? [-1, 1] : [0]) {
          V.set(at[0] * side, at[1], at[2]).applyMatrix4(world);
          const dx = cx - V.x, dy = cy - V.y, dz = cz - V.z, dist = Math.hypot(dx, dy, dz);
          if (dist > 450) continue;
          const facing = front * (dx * F.x + dy * F.y + dz * F.z) / (dist || 1);
          if (facing > 0.05) {
            const shine = front > 0 ? smooth(0.55, 0.995, facing) * 5 + 0.5 * smooth(0.05, 0.5, facing) : (0.6 + 1.6 * v.brake) * smooth(0.05, 0.7, facing);
            const e = { refl: true, size: 0.16, halo: 0, light: false, type: EMITTER.LOBE, range: 1,
              r: colour[0] * shine * (front > 0 ? 9 : 4), g: colour[1] * shine * (front > 0 ? 9 : 4), b: colour[2] * shine * (front > 0 ? 9 : 4) };
            e.power = Math.max(e.r, e.g, e.b);
            consider(e, V.x, V.y, V.z, night);
            const k = shine * night * (front > 0 ? 0.26 : 0.4);
            if (v.glare) g.push(V.x, V.y, V.z, 0, 0, -1, 0, -1, colour[0] * k, colour[1] * k, colour[2] * k, 1, 0, 0, 0, front > 0 ? 0.55 : 0.35);
          }
        }
        // the beam itself standing in fog, rain and snow
        if (scatter > 0.004 && this.quality > 0) {
          const reach = front > 0 ? 13 : 3;
          V.set(0, at[1], at[2]).applyMatrix4(world);
          if (Math.hypot(cx - V.x, cz - V.z) < 220) {
            const k = scatter * night * (front > 0 ? 2.2 : 1.6);
            g.push(V.x, V.y, V.z, reach, F.x * front, F.y * front, F.z * front, front > 0 ? 0.9 : 0.3,
              colour[0] * k, colour[1] * k, colour[2] * k, 0, F.x * front * reach * 0.55, 0.1, F.z * front * reach * 0.55, reach * 0.75);
          }
        }
      }
    }
    this.driving.length = 0;
  }

  bin(e, x, y, z, level, z0) {
    if (this.cands >= MAX_CANDIDATES) { this.stats.dropped++; return; }
    const id = this.cands++, o = id * STRIDE, c = this.cand;
    c[o] = x; c[o + 1] = y; c[o + 2] = z; c[o + 3] = e.range;
    c[o + 4] = e.r * level; c[o + 5] = e.g * level; c[o + 6] = e.b * level;
    c[o + 7] = e.type === EMITTER.LOBE ? 1 + Math.min(4, e.size) / 10 : e.type;
    c[o + 8] = e.dx; c[o + 9] = e.dy; c[o + 10] = e.dz; c[o + 11] = e.p;
    // a headlamp only reaches forwards
    let near = z + e.range, far = z - e.range;
    if (e.type === EMITTER.BEAM) { near = z + Math.max(0, e.dz) * e.range + 6; far = z + Math.min(0, e.dz) * e.range - 6; }
    const first = Math.max(0, Math.floor((z0 - near) / BIN)), last = Math.min(BINS - 1, Math.floor((z0 - far) / BIN));
    const weight = e.power * level * (e.type === EMITTER.BEAM ? 3 : e.type === EMITTER.LAMP ? 0.5 : 1);
    for (let row = first; row <= last; row++) {
      const mid = z0 - (row + 0.5) * BIN, gap = Math.max(0, Math.abs(mid - z) - BIN / 2);
      const score = e.type === EMITTER.BEAM ? 1e9 - id : weight / (gap * gap + 30);
      const base = row * SLOTS, n = this.binCount[row];
      if (n < SLOTS) {
        this.binItem[base + n] = id;
        this.binScore[base + n] = score;
        this.binCount[row] = n + 1;
      } else {
        let m = 0;
        for (let k = 1; k < SLOTS; k++) if (this.binScore[base + k] < this.binScore[base + m]) m = k;
        if (score > this.binScore[base + m]) { this.binItem[base + m] = id; this.binScore[base + m] = score; }
      }
    }
  }

  writeGrid(z0, q) {
    const data = this.data, cand = this.cand;
    const limit = q.slots, order = this.order || (this.order = new Int32Array(SLOTS));
    let binned = 0;
    for (let row = 0; row < BINS; row++) {
      const base = row * SLOTS;
      let n = this.binCount[row];
      for (let k = 0; k < n; k++) order[k] = base + k;
      {
        // strongest first: leaves and grass read only the first few, and low quality keeps fewer
        for (let a = 0; a < Math.min(n, limit); a++) {
          let best = a;
          for (let b = a + 1; b < n; b++) if (this.binScore[order[b]] > this.binScore[order[best]]) best = b;
          const tmp = order[a]; order[a] = order[best]; order[best] = tmp;
        }
        n = Math.min(n, limit);
      }
      let at = row * SLOTS * 3 * 4;
      for (let k = 0; k < n; k++, at += STRIDE) {
        const o = this.binItem[order[k]] * STRIDE;
        for (let j = 0; j < STRIDE; j++) data[at + j] = cand[o + j];
      }
      if (n < SLOTS) data[at + 3] = 0;
      binned += n;
    }
    this.texture.needsUpdate = true;
    this.uniforms.uLfGrid.value.set(z0, 1 / BIN, BINS, limit);
    this.stats.binned = binned;
  }
}
