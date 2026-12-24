import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ROAD_HALF, roadX, roadY, groundY, biomeAt, hash } from './road.js';

export const CHUNK = 80;
const AHEAD = 13, BEHIND = 2;

/* ---------- shared textures, geometries, materials ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

const roadTex = canvasTex(512, 1024, (g, w, h) => {
  g.fillStyle = '#34323c'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16000; i++) {
    const v = 38 + Math.random() * 40;
    g.fillStyle = `rgb(${v},${v},${v + 8})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  g.fillStyle = '#e8e4da';
  g.fillRect(18, 0, 9, h); g.fillRect(w - 27, 0, 9, h);
  for (const x of [w * 0.25, w * 0.75]) g.fillRect(x - 4, 0, 8, h * 0.45);
  g.fillStyle = '#f0b63e';
  g.fillRect(w / 2 - 12, 0, 7, h); g.fillRect(w / 2 + 5, 0, 7, h);
});
roadTex.wrapS = roadTex.wrapT = THREE.RepeatWrapping;

const glowTex = canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.4, 'rgba(255,255,255,.35)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});

export const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.75, metalness: 0.05 });
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
const plantMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
const metalMat = new THREE.MeshStandardMaterial({ color: '#8a8f9e', roughness: 0.45, metalness: 0.8 });
const lampMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0' });
const poolMat = new THREE.MeshBasicMaterial({
  map: glowTex, color: '#ffb366', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
});

const nightUniform = { value: 0.5 };
const buildingMat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.4 });
buildingMat.onBeforeCompile = (sh) => {
  sh.uniforms.uNightB = nightUniform;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vBox; varying vec3 vBoxN; varying float vSeed;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vBox = position * sc; vBoxN = normal;
      vSeed = fract(sin(instanceMatrix[3].x*12.9 + instanceMatrix[3].z*78.2)*4375.8);`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uNightB; varying vec3 vBox; varying vec3 vBoxN; varying float vSeed;')
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (abs(vBoxN.y) < .5) {
        vec2 uv = vec2(abs(vBoxN.x) > .5 ? vBox.z : vBox.x, vBox.y) / vec2(2.4, 3.2);
        vec2 f = fract(uv), id = floor(uv);
        float win = step(.18,f.x)*step(f.x,.82)*step(.25,f.y)*step(f.y,.8);
        float r = fract(sin(dot(id + vSeed*91., vec2(12.98,78.23)))*43758.5);
        vec3 tint = r > .82 ? vec3(.3,.8,1.) : r > .7 ? vec3(1.,.35,.65) : vec3(1.,.72,.38);
        totalEmissiveRadiance += win * step(.52, fract(r*7.3)) * tint * (.1 + .65*uNightB);
        // neon crown on some towers
        if (vSeed > .55 && vBox.y > 0. && fract(vBox.y/1000.) >= 0.) {
          float edge = step(abs(uv.x - floor(uv.x/7.)*7.), .06);
          totalEmissiveRadiance += edge * (vSeed > .78 ? vec3(1.,.1,.55) : vec3(.05,.8,1.)) * (.3 + 1.1*uNightB);
        }
      }`);
};

function paint(geo, color) {
  const c = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.deleteAttribute('uv');
  return geo.index ? geo.toNonIndexed() : geo;
}

function palmGeo() {
  const parts = [];
  const H = 9, segs = 7;
  const lean = (t) => 1.6 * t * t;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const g = new THREE.CylinderGeometry(0.2 - t * 0.07, 0.26 - t * 0.07, H / segs + 0.05, 7);
    g.translate(lean(t + 0.5 / segs), (i + 0.5) * H / segs, 0);
    parts.push(paint(g, i % 2 ? '#6b4a35' : '#7a563d'));
  }
  for (let f = 0; f < 9; f++) {
    const g = new THREE.PlaneGeometry(4.6, 1.3, 12, 2);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) / 4.6 + 0.5;
      const teeth = i % 2 ? 1 : 0.45;
      const z = p.getZ(i) * Math.sin(Math.PI * Math.min(0.97, t * 0.85 + 0.08)) * teeth;
      p.setXYZ(i, t * 4.6, Math.sin(t * 2.4) * 1.3 - t * t * 1.9 - Math.abs(z) * 0.5, z);
    }
    g.computeVertexNormals();
    g.rotateY((f / 9) * Math.PI * 2 + (f % 2) * 0.2);
    g.translate(lean(1), H, 0);
    parts.push(paint(g, f % 2 ? '#1f6b4a' : '#2f8552'));
  }
  return mergeGeometries(parts);
}

function pineGeo() {
  const parts = [paint(new THREE.CylinderGeometry(0.18, 0.3, 2, 6).translate(0, 1, 0), '#4a3428')];
  for (let i = 0; i < 4; i++) {
    parts.push(paint(new THREE.ConeGeometry(2.2 - i * 0.4, 2.6, 8).translate(0, 2.4 + i * 1.3, 0),
      i % 2 ? '#1e4d3f' : '#245a45'));
  }
  return mergeGeometries(parts);
}

function rockGeo() {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.7 + 0.6 * hash(Math.round((p.getX(i) * 7 + p.getY(i) * 13 + p.getZ(i) * 29) * 100));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.65, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return paint(g, '#6d5d68');
}

const geos = {
  palm: palmGeo(),
  pine: pineGeo(),
  rock: rockGeo(),
  building: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
  pole: mergeGeometries([
    new THREE.CylinderGeometry(0.11, 0.16, 8, 6).translate(0, 4, 0),
    new THREE.BoxGeometry(2.6, 0.12, 0.12).translate(-1.2, 8, 0),
  ]),
  lamp: new THREE.BoxGeometry(0.8, 0.16, 0.34).translate(-2.4, 7.93, 0),
  pool: new THREE.PlaneGeometry(11, 15).rotateX(-Math.PI / 2),
  post: new THREE.BoxGeometry(0.12, 0.8, 0.12).translate(0, 0.4, 0),
};

/* ---------- neon signs (original names) ---------- */
const SIGNS = [['CÀ PHÊ ĐÊM', '#ff4fa3'], ['SÓNG BIỂN', '#35e0ff'], ['MƯA HẠ', '#b58cff'],
  ['ĐĨA THAN', '#ffb13d'], ['TRĂNG KHUYA', '#5dffb0'], ['GIÓ NAM', '#ff7a5c']].map(([text, color]) =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    map: canvasTex(512, 160, (g, w, h) => {
      g.fillStyle = 'rgba(12,6,28,.85)'; g.fillRect(0, 0, w, h);
      g.strokeStyle = color; g.lineWidth = 8; g.strokeRect(12, 12, w - 24, h - 24);
      g.font = '600 62px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = color; g.shadowBlur = 24; g.fillStyle = color;
      g.fillText(text, w / 2, h / 2 + 4, w - 60);
    }),
  }));
const signGeo = new THREE.PlaneGeometry(9, 2.8);

/* ---------- chunk generation ---------- */
const col = {
  sand: new THREE.Color('#d9a878'), grass: new THREE.Color('#3e6b4a'), pave: new THREE.Color('#2b2838'),
  hill: new THREE.Color('#2f5443'), hillHi: new THREE.Color('#6a6f5a'), verge: new THREE.Color('#5b5058'),
};
const OFFSETS = [-260, -150, -90, -60, -42, -30, -20, -14, -10, -ROAD_HALF, ROAD_HALF, 10, 14, 20, 30, 42, 60, 90, 150, 260];
const STEP = 20; // segments per chunk
const dummy = new THREE.Object3D();
const tmpC = new THREE.Color();

function ribbon(s0, offsets, yFn, uvFn, colorFn, skip) {
  const pos = [], uv = [], color = [], idx = [];
  const n = offsets.length;
  for (let i = 0; i <= STEP; i++) {
    const s = s0 + (i * CHUNK) / STEP;
    for (const d of offsets) {
      const y = yFn(s, d);
      pos.push(roadX(s) + d, y, -(s - s0));
      if (uvFn) uv.push(...uvFn(s, d));
      if (colorFn) { const c = colorFn(s, d, y); color.push(c.r, c.g, c.b); }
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
  if (uvFn) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colorFn) g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function groundColor(s, d, y) {
  const [coast, city, hills] = biomeAt(s);
  const a = Math.abs(d);
  const c1 = a < 8 ? col.verge : (d < 0 || a < 14 ? col.sand : col.grass);
  const c2 = a < 8 ? col.verge : col.pave;
  const high = Math.min(1, Math.max(0, (y - roadY(s)) / 30));
  tmpC.setRGB(0, 0, 0);
  tmpC.r = c1.r * coast + c2.r * city + (col.hill.r + (col.hillHi.r - col.hill.r) * high) * hills;
  tmpC.g = c1.g * coast + c2.g * city + (col.hill.g + (col.hillHi.g - col.hill.g) * high) * hills;
  tmpC.b = c1.b * coast + c2.b * city + (col.hill.b + (col.hillHi.b - col.hill.b) * high) * hills;
  return tmpC.multiplyScalar(0.9 + 0.2 * hash(Math.round(s) * 3.1 + d));
}

function buildChunk(k) {
  const s0 = k * CHUNK;
  const group = new THREE.Group();
  const owned = [];
  const addMesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); group.add(m); owned.push(geo); return m; };

  addMesh(ribbon(s0, [-ROAD_HALF, ROAD_HALF], (s) => roadY(s),
    (s, d) => [(d + ROAD_HALF) / (2 * ROAD_HALF), s / 20]), roadMat);
  addMesh(ribbon(s0, OFFSETS, (s, d) => (Math.abs(d) <= ROAD_HALF ? roadY(s) - 0.05 : groundY(s, d)),
    null, groundColor, OFFSETS.indexOf(-ROAD_HALF)), groundMat);

  let seed = k * 1009 + 7;
  const rnd = () => hash(seed++);
  const lists = {};
  const put = (name, s, d, { y, rot = 0, scale = [1, 1, 1], color } = {}) => {
    dummy.position.set(roadX(s) + d, y ?? groundY(s, d), -(s - s0));
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(...scale);
    dummy.updateMatrix();
    (lists[name] ||= []).push({ m: dummy.matrix.clone(), color });
  };
  const uni = (v) => [v, v, v];
  const inChunk = () => s0 + rnd() * CHUNK;

  const [coast, city, hills] = biomeAt(s0 + CHUNK / 2);

  // palms line the coast road and dot the city median
  for (let i = 0; i < 5; i++) {
    const s = s0 + i * 16 + rnd() * 6;
    if (rnd() < coast) put('palm', s, -(9.2 + rnd() * 2), { rot: rnd() * 6.3, scale: uni(0.8 + rnd() * 0.5) });
    if (rnd() < coast + city * 0.6) put('palm', s + 7, 9.5 + rnd() * 2, { rot: rnd() * 6.3, scale: uni(0.8 + rnd() * 0.5) });
  }
  for (let i = 0; i < 14; i++) {
    if (rnd() < coast) put('palm', inChunk(), 15 + rnd() * 60, { rot: rnd() * 6.3, scale: uni(0.6 + rnd() * 0.7) });
    if (rnd() < coast * 0.35) put('rock', inChunk(), -(28 + rnd() * 18), { rot: rnd() * 6.3, scale: uni(0.7 + rnd() * 2.6) });
  }
  // forest
  for (let i = 0; i < 90; i++) {
    const s = inChunk(), d = (rnd() < 0.5 ? -1 : 1) * (10 + Math.pow(rnd(), 1.5) * 110);
    if (rnd() < hills) put('pine', s, d, { rot: rnd() * 6.3, scale: uni(0.7 + rnd() * 1.1) });
  }
  // skyline
  for (let i = 0; i < 26; i++) {
    const s = inChunk(), side = rnd() < 0.5 ? -1 : 1, far = rnd();
    if (rnd() >= city) continue;
    const w = 8 + rnd() * 11;
    put('building', s, side * (17 + w / 2 + far * 100), {
      y: roadY(s) - 1, scale: [w, 9 + rnd() * rnd() * 55 + far * 30, 8 + rnd() * 10],
      color: new THREE.Color().setHSL(0.66 + rnd() * 0.2, 0.25, 0.1 + rnd() * 0.14),
    });
  }
  // distant skyline across the water
  if (coast > 0.5 && k % 3 === 0) {
    for (let i = 0; i < 9; i++) {
      const s = s0 + rnd() * 110;
      put('building', s, -(620 + rnd() * 160), {
        y: -1, scale: [18 + rnd() * 20, 20 + rnd() * rnd() * 110, 18], color: new THREE.Color('#241c3c'),
      });
    }
    put('rock', s0, -(690), { y: -4, scale: [120, 14, 90] });
  }
  // street lamps, alternating sides
  for (let i = 0; i < 2; i++) {
    const s = s0 + i * 40 + 12, side = i % 2 ? -1 : 1;
    const rot = side > 0 ? 0 : Math.PI, y = roadY(s) - 0.1;
    put('pole', s, side * 8.3, { y, rot });
    put('lamp', s, side * 8.3, { y, rot });
    put('pool', s, side * 4.6, { y: roadY(s) + 0.04 });
  }
  for (let s = s0; s < s0 + CHUNK; s += 8) {
    put('post', s, -7.6, { y: roadY(s) - 0.1 });
    put('post', s, 7.6, { y: roadY(s) - 0.1 });
  }

  const mats = { palm: plantMat, pine: plantMat, rock: plantMat, building: buildingMat,
    pole: metalMat, lamp: lampMat, pool: poolMat, post: metalMat };
  for (const [name, items] of Object.entries(lists)) {
    const mesh = new THREE.InstancedMesh(geos[name], mats[name], items.length);
    items.forEach((it, i) => { mesh.setMatrixAt(i, it.m); if (it.color) mesh.setColorAt(i, it.color); });
    mesh.computeBoundingSphere();
    group.add(mesh);
    owned.push(mesh);
  }

  if (city > 0.6) {
    const s = s0 + 30, side = k % 2 ? 1 : -1;
    const sign = new THREE.Mesh(signGeo, SIGNS[Math.floor(rnd() * SIGNS.length)]);
    sign.position.set(roadX(s) + side * 13, roadY(s) + 6 + rnd() * 3, -(s - s0));
    sign.rotation.y = -side * 0.45;
    group.add(sign);
  }
  return { group, owned };
}

export class World {
  constructor(scene) {
    this.scene = scene;
    this.chunks = new Map();
  }

  // origin: distance that maps to z = 0, kept near the car to avoid float jitter.
  update(s, origin, budget = 1) {
    const first = Math.floor(s / CHUNK) - BEHIND, last = first + BEHIND + AHEAD;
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
    for (const [k, c] of this.chunks) c.group.position.z = -(k * CHUNK - origin);
  }

  setNight(n, wet) {
    nightUniform.value = n;
    poolMat.opacity = 0.05 + n * 0.5;
    lampMat.color.setRGB(1, 0.72, 0.42).multiplyScalar(0.5 + n * 3);
    for (const s of SIGNS) s.color.setScalar(0.8 + n * 0.5);
    roadMat.roughness = 0.75 - wet * 0.55;
    roadMat.metalness = 0.05 + wet * 0.45;
  }
}
