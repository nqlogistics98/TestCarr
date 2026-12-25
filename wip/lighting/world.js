import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD_HALF, roadX, roadY, groundY, biomeAt, hash } from './road.js';
import { canvas, toTexture, roadTexture } from './textures.js';
import { place, region } from './regions.js';
import { initStructures } from './structures.js';
import { weatherize } from './weather.js';

export const CHUNK = 80;
const AHEAD = 13, BEHIND = 2, DETAIL_AHEAD = 4;
const NEAR_ONLY = ['grass0', 'grass1', 'grass2', 'grass3', 'grass4', 'fern0', 'fern1', 'fern2', 'fern3'];

let M, G, structures, roads, asphalt, lighting;
const white = new THREE.Color('#ffffff');
const rgb = (r, g, b) => new THREE.Color(r, g, b);

/* ---------- materials ---------- */
// Foliage is lit as a rounded volume, so back faces must not flip their normals.
function foliage(opts) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.7, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\n normal = normalize(vNormal);');
  };
  return m;
}
const cutout = (map, color = '#ffffff') => foliage({ map, color, alphaTest: 0.28, alphaToCoverage: true, envMapIntensity: 0.45 });

// Turns the green leaves of a scanned tree into cherry blossom.
function blossom(map) {
  const m = cutout(map);
  const flat = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    flat(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float leaf = smoothstep(-.004, .012, diffuseColor.g - diffuseColor.r);
      float lum = dot(diffuseColor.rgb, vec3(.3,.6,.1));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .4, .5) * (lum * 5. + .24), leaf);`);
  };
  m.customProgramCacheKey = () => 'blossom';
  return m;
}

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

const H = 9, lean = (t) => 1.7 * t * t;
function palmTrunk() {
  const g = new THREE.CylinderGeometry(0.16, 0.3, H, 12, 18).translate(0, H / 2, 0);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / H;
    const flare = 1 + 0.7 * Math.max(0, 1 - t * 9);
    p.setX(i, p.getX(i) * flare + lean(t));
    p.setZ(i, p.getZ(i) * flare);
    uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * 6);
  }
  g.computeVertexNormals();
  return g;
}

// Every frond is an arching rib carrying dozens of separate leaflets.
function palmCrown() {
  const pos = [], col = [], c = new THREE.Color();
  const push = (v) => { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); };
  const top = new THREE.Vector3(lean(1), H, 0);
  for (let f = 0; f < 15; f++) {
    const yaw = (f / 15) * Math.PI * 2 + hash(f) * 0.5;
    const rise = 0.1 + hash(f * 3.7) * 2.4, len = 3.8 + hash(f * 1.9) * 1.4;
    const dir = new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw)), side = new THREE.Vector3(-dir.z, 0, dir.x);
    const rib = (t) => new THREE.Vector3().copy(top).addScaledVector(dir, len * t * (1 - 0.1 * t))
      .setY(H + Math.sin(t * 1.6) * rise - t * t * 2.4);
    const dead = f === 14;
    for (let i = 0; i < 8; i++) {
      c.set(dead ? '#6b5330' : '#6c7034');
      const a = rib(i / 8), b = rib((i + 1) / 8), w = 0.05 * (1 - i / 9);
      for (const v of [a.clone().addScaledVector(side, w), a.clone().addScaledVector(side, -w), b]) push(v);
    }
    for (let i = 0; i < 34; i++) {
      const t = 0.08 + (i / 34) * 0.9;
      const at = rib(t), next = rib(Math.min(1, t + 0.035));
      const length = 1.25 * Math.sin(Math.PI * (0.12 + t * 0.8)) * (0.8 + hash(f * 50 + i) * 0.35);
      for (const s of [-1, 1]) {
        c.setHSL(dead ? 0.09 : 0.23 + hash(f + i * 0.13) * 0.06, dead ? 0.45 : 0.52, 0.12 + hash(f * 7 + i + s) * 0.09);
        const tip = at.clone().addScaledVector(side, s * length * 0.8).addScaledVector(dir, length * 0.45);
        tip.y -= length * (0.35 + hash(i + f + s) * 0.3);
        const mid = at.clone().lerp(tip, 0.5);
        mid.y += length * 0.14;
        const half = next.clone().sub(at).setLength(0.055);
        push(at); push(next); push(mid.clone().add(half));
        push(at); push(mid.clone().add(half)); push(mid.clone().sub(half));
        push(mid.clone().sub(half)); push(mid.clone().add(half)); push(tip);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return puff(g, top.x, top.y - 1, top.z);
}

// Two crossed photographs of a scanned tree, 1 unit tall.
function impostor(aspect) {
  const a = new THREE.PlaneGeometry(aspect, 1).translate(0, 0.49, 0);
  const b = a.clone().rotateY(Math.PI / 2);
  puff(a, 0, 0.35, 0); puff(b, 0, 0.35, 0);
  return mergeGeometries([a, b], true);
}

// A cypress is a tall spindle of small upward sprigs around a dark core.
const SPINDLE = [[0, 0.02], [0.04, 0.07], [0.12, 0.13], [0.16, 0.34], [0.14, 0.58], [0.09, 0.78], [0.04, 0.92], [0, 1]];
function cypressGeo() {
  const radiusAt = (y) => {
    const i = SPINDLE.findIndex(([, h]) => h >= y);
    const [r0, y0] = SPINDLE[Math.max(0, i - 1)], [r1, y1] = SPINDLE[Math.max(0, i)];
    return r0 + (r1 - r0) * ((y - y0) / (y1 - y0 || 1));
  };
  const parts = [new THREE.CylinderGeometry(0.012, 0.022, 0.2, 6).translate(0, 0.09, 0)];
  for (let i = 0; i < 230; i++) {
    const y = 0.09 + (i / 230) * 0.86, a = i * 2.39996, r = radiusAt(y) * (0.45 + hash(i) * 0.55);
    const size = 0.07 + 0.06 * (1 - y);
    const g = new THREE.PlaneGeometry(size, size * 1.7).rotateX(-0.28).rotateY(Math.PI / 2 - a + (hash(i + 5) - 0.5));
    parts.push(g.translate(Math.cos(a) * r, y + 0.02, Math.sin(a) * r));
  }
  return puff(mergeGeometries(parts), 0, 0.45, 0);
}
function sprigTexture() {
  const [c, g] = canvas(128, 192);
  g.lineCap = 'round';
  for (let i = 0; i < 420; i++) {
    const t = hash(i + 0.2), spread = 52 * Math.sin(Math.PI * (0.12 + t * 0.8));
    const x = 64 + (hash(i + 0.4) - 0.5) * 2 * spread, y = 182 - t * 165;
    g.strokeStyle = `hsl(${88 + hash(i + 1) * 30}, ${24 + hash(i + 2) * 18}%, ${14 + hash(i + 3) * 20}%)`;
    g.lineWidth = 3 + hash(i + 4) * 3;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x - 64) * 0.12, y - 9 - hash(i + 6) * 9); g.stroke();
  }
  return toTexture(c, { repeat: false });
}

function scanned(part, crease) {
  let g = part.geometry.clone();
  g.deleteAttribute('normal');
  if (crease) g = toCreasedNormals(g, crease);
  else g.computeVertexNormals();
  return g;
}

function build(A) {
  const T = A.tex;
  asphalt = T.asphalt.image;
  roads = {};
  for (const t of [T.asphaltNor, T.asphaltRough]) t.repeat.set(2.8, 4);
  const [glow, gg] = canvas(128, 128);
  const r = gg.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  gg.fillStyle = r; gg.fillRect(0, 0, 128, 128);

  M = {
    road: new THREE.MeshStandardMaterial({ normalMap: T.asphaltNor, roughnessMap: T.asphaltRough, roughness: 1 }),
    ground: groundMaterial(T),
    bark: new THREE.MeshStandardMaterial({ map: T.bark, normalMap: T.barkNor, roughness: 1 }),
    fronds: foliage({ vertexColors: true }),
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
  G = {
    palm: [palmTrunk(), M.bark],
    fronds: [palmCrown(), M.fronds],
    rock: [scanned(A.models.boulder[0]), M.rock],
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
  for (const [name, maps] of Object.entries(A.trees)) {
    G[name] = [impostor(A.treeAspects[name]), maps.map((m) => cutout(m, name === 'broad' ? '#e2e8cc' : '#dcecc4'))];
  }
  G.cypress = [cypressGeo(), cutout(sprigTexture())];
  G.sakura = [impostor(A.treeAspects.broad), A.trees.broad.map(blossom)];
  A.models.grass.forEach((p, i) => { G[`grass${i}`] = [puff(scanned(p), 0, -0.1, 0), cutout(p.map, '#d9d4a8')]; });
  A.models.fern.forEach((p, i) => { G[`fern${i}`] = [puff(scanned(p), 0, -0.3, 0), cutout(p.map)]; });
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
  return near + (far - near) * ts;
}

function buildChunk(k) {
  const s0 = k * CHUNK;
  const group = new THREE.Group();
  const owned = [], detail = [];
  const addMesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; group.add(m); owned.push(geo); return m; };

  addMesh(ribbon(s0, [-ROAD_HALF, ROAD_HALF], (s) => roadY(s),
    (s, d) => [(d + ROAD_HALF) / (2 * ROAD_HALF), (s - s0) / 20 + (k & 1023) * 4]), M.road);
  addMesh(ribbon(s0, OFFSETS, (s, d) => (Math.abs(d) <= ROAD_HALF ? roadY(s) - 0.05 : groundY(s, d)),
    (s, d) => [(roadX(s) + d) / 6, (s - s0 + (k & 255) * CHUNK) / 6], groundLook, OFFSETS.indexOf(-ROAD_HALF)), M.ground);

  let seed = k * 1009 + 7;
  const rnd = () => hash(seed++);
  const lists = {};
  const put = (name, s, d, { y, rot = 0, scale = [1, 1, 1], color, sink = 0 } = {}) => {
    dummy.position.set(roadX(s) + d, (y ?? surfaceY(s, d)) - sink, -(s - s0));
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(...scale);
    dummy.updateMatrix();
    (lists[name] ||= []).push({ m: dummy.matrix.clone(), color });
    if (name === 'palm') (lists.fronds ||= []).push({ m: dummy.matrix.clone() });
  };
  const uni = (v) => [v, v, v];
  const inChunk = () => s0 + rnd() * CHUNK;
  const turn = () => rnd() * 6.3;
  const side = () => (rnd() < 0.5 ? -1 : 1);
  const tree = (name, s, d, h, color, width = 1) => put(name, s, d, {
    rot: turn(), scale: [h * width, h, h * width], sink: 0.15, color,
  });
  const palm = (s, d, sink = 0.2) => put('palm', s, d, { rot: turn(), scale: uni(0.8 + rnd() * 0.6), sink });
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
  const fir = () => ['fir_a', 'fir_b', 'fir_c'][Math.floor(rnd() * 3)];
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

  if (id === 'usa') {
    if (scene === 'coast') {
      for (let i = 0; i < 5; i++) { palm(s0 + i * 16 + rnd() * 6, -(10 + rnd() * 3)); palm(s0 + i * 16 + 9, 10.5 + rnd() * 2); }
      for (let i = 0; i < 8; i++) palm(inChunk(), 16 + rnd() * 50, 0.3);
      for (let i = 0; i < 8; i++) tree('broad', inChunk(), 30 + rnd() * 100, 5 + rnd() * 5);
      for (let i = 0; i < 8; i++) rock(inChunk(), -(24 + rnd() * 18), 0.5 + rnd() * rnd() * 3);
      tufts(120);
    } else if (scene === 'city') {
      avenue('broad', 16, 6, 0.6);
    } else {
      for (let i = 0; i < 26; i++) rock(inChunk(), side() * (10 + rnd() * 45), 0.4 + rnd() * rnd() * 4, redRock);
      tufts(150, dry, 0.7);
      for (let i = 0; i < 6; i++) tree('broad', inChunk(), side() * (14 + rnd() * 30), 2 + rnd() * 2, rgb(1.2, 1.05, 0.7));
    }
  } else if (id === 'europe') {
    if (scene === 'coast') {
      for (let i = 0; i < 22; i++) tree('cypress', inChunk(), 11 + rnd() * 90, 6 + rnd() * 5);
      for (let i = 0; i < 16; i++) tree('broad', inChunk(), 14 + rnd() * 100, 3 + rnd() * 3, rgb(1.05, 1.15, 1));
      for (let i = 0; i < 4; i++) palm(inChunk(), -(10 + rnd() * 2));
      for (let i = 0; i < 16; i++) rock(inChunk(), -(20 + rnd() * 20), 0.6 + rnd() * rnd() * 4);
      tufts(130);
    } else if (scene === 'city') {
      avenue('broad', 8, 7, 0.85);
    } else {
      for (let i = 0; i < 80; i++) tree(fir(), inChunk(), side() * (16 + Math.pow(rnd(), 1.3) * 130), 7 + rnd() * 9);
      for (let i = 0; i < 10; i++) rock(inChunk(), side() * (12 + rnd() * 40), 0.4 + rnd() * rnd() * 2.5);
      tufts(200, rgb(1, 1.25, 0.6));
      ferns(20, 0.6);
    }
  } else if (id === 'japan') {
    if (scene === 'coast') {
      for (let i = 0; i < 16; i++) tree(fir(), inChunk(), 12 + rnd() * 80, 5 + rnd() * 5, rgb(0.8, 0.95, 0.75), 1.25);
      for (let i = 0; i < 8; i++) tree('sakura', inChunk(), 11 + rnd() * 40, 5 + rnd() * 3);
      for (let i = 0; i < 14; i++) rock(inChunk(), -(16 + rnd() * 24), 0.6 + rnd() * 2.2, rgb(0.7, 0.7, 0.68));
      tufts(130);
    } else if (scene === 'city') {
      avenue('sakura', 14, 5, 0.55);
    } else {
      avenue('sakura', 9, 6, 0.9);
      for (let i = 0; i < 26; i++) tree('sakura', inChunk(), side() * (18 + rnd() * 70), 6 + rnd() * 5);
      for (let i = 0; i < 55; i++) tree(fir(), inChunk(), side() * (26 + Math.pow(rnd(), 1.3) * 120), 9 + rnd() * 9, rgb(0.75, 0.9, 0.75), 0.75);
      tufts(150, rgb(1, 1.15, 0.7));
      ferns(30, 0.7);
    }
  } else if (scene === 'coast') {
    for (let i = 0; i < 26; i++) rock(inChunk(), -(13 + rnd() * 30), 0.3 + rnd() * rnd() * 3, darkRock);
    for (let i = 0; i < 12; i++) rock(inChunk(), 12 + rnd() * 80, 0.5 + rnd() * 2.5, mossRock);
    tufts(150, straw, 0.75);
  } else if (scene === 'city') {
    for (let i = 0; i < 3; i++) tree('broad', inChunk(), side() * (12 + rnd() * 20), 3 + rnd() * 2);
    tufts(40, straw, 0.6);
  } else {
    for (let i = 0; i < 60; i++) rock(inChunk(), side() * (11 + Math.pow(rnd(), 1.4) * 80), 0.4 + rnd() * rnd() * 3.5, rnd() < 0.7 ? mossRock : darkRock);
    tufts(230, straw, 0.65);
  }

  // street lamps only near towns; remote roads get marker posts
  if (rnd() < coast + city) {
    for (let i = 0; i < 2; i++) {
      const s = s0 + i * 40 + 12, sd = i % 2 ? -1 : 1;
      const rot = sd > 0 ? 0 : Math.PI, y = roadY(s) - 0.1;
      put('pole', s, sd * 8.3, { y, rot }); // lighting.js mounts the lamp head on it
    }
  }
  const barrier = coast > 0.5 && id !== 'iceland';
  for (let s = s0; barrier && s < s0 + CHUNK; s += 1.6) {
    const rot = Math.PI / 2 - Math.atan((roadX(s + 1) - roadX(s - 1)) / 2);
    put('barrier', s, -8, { y: roadY(s) - 0.12, rot, scale: [1.02, 0.8, 0.8] });
  }
  const post = id === 'iceland' ? 'marker' : 'post';
  for (let s = s0; s < s0 + CHUNK; s += 8) {
    if (!barrier) put(post, s, -7.6, { y: roadY(s) - 0.1 });
    put(post, s, 7.6, { y: roadY(s) - 0.1 });
  }

  const add = (object, s, d, y, rotY = 0) => {
    object.position.set(roadX(s) + d, y ?? surfaceY(s, d), -(s - s0));
    object.rotation.y = rotY;
    group.add(object);
  };
  structures.populate({
    region: id, weights: [coast, city, hills], k, s0, length: CHUNK, rnd, put, add, roadX, roadY, groundY: surfaceY,
  });

  // lamp heads, paper lanterns and everything that shines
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
  }
  group.traverse((o) => { if (o.material) weatherize(o.material, o.material === M.road); });
  return { group, owned, detail };
}

export class World {
  constructor(scene, assets, lightField) {
    lighting = lightField;
    build(assets);
    lighting.patch(M.road, { reflect: true, paint: true });
    lighting.patch(M.ground, { reflect: true });
    this.scene = scene;
    this.chunks = new Map();
    this.details = true;
    this.reset();
  }

  // Drops every chunk so the next update builds the newly chosen place.
  reset() {
    for (const c of this.chunks.values()) {
      this.scene.remove(c.group);
      c.owned.forEach((o) => o.dispose());
    }
    this.chunks.clear();
    const id = region().id;
    M.road.map = roads[id] ||= roadTexture(asphalt, id);
    M.road.needsUpdate = true;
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
      const c = buildChunk(k);
      this.scene.add(c.group);
      this.chunks.set(k, c);
      budget--;
    }
    for (const [k, c] of this.chunks) {
      c.group.position.z = -(k * CHUNK - origin);
      const near = this.details && k - here <= DETAIL_AHEAD && here - k <= 1;
      for (const m of c.detail) m.visible = near;
    }
  }

  setNight(n, wet) {
    structures.setNight(n, wet);
    M.road.metalness = wet * 0.15;
    M.road.normalScale.setScalar(1 - wet * 0.8);
  }
}
