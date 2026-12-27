// SOUTHERN EUROPE destination pack: Amalfi coast, Val d'Orcia, Santorini, Provence, Lisbon,
// Dalmatia, Barcelona, the Venetian lagoon. Everything here is original geometry; nothing is built
// until a place is chosen. Shared toolkit first, then one block per destination.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as terrain from './terrain.js';
import { figure, hug, cloth as drape, strap, prewarm, adopt } from '../animals.js';

const { sides, flat, clamp01, smooth, lerp, fbm, noise, ridged, hash, rng } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const UP = V(0, 1, 0);
const COL = new Map();
const col = (h) => { let c = COL.get(h); if (!c) COL.set(h, (c = new THREE.Color(h))); return c; };
const pick = (rnd, list) => list[Math.min(list.length - 1, (rnd() * list.length) | 0)];
const range = (rnd, a, b) => a + (b - a) * rnd();
// chunk positions on a fixed grid, so rebuilding a chunk gives the same thing
// (i is kept non-negative: chunks behind the start would otherwise ask for parts like 'am_gozzo-1')
const grid = (f, step, phase, fn) => { for (let s = Math.ceil((f.s0 - phase) / step) * step + phase; s < f.s0 + f.length; s += step) fn(s, Math.abs(Math.round((s - phase) / step))); };

/* ============================ one painted leaf and flower atlas ============================ */
const LEAF = { broad: 0, citrus: 1, vine: 2, lavender: 3, bract: 4, sunflower: 5, wheat: 6, flower: 7, blades: 8, big: 9, ivy: 10, needle: 11, herb: 12, frond: 13 };

function paintAtlas() {
  const S = 1024, Q = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = rng(517);
  const rgb = (R, G, B) => `rgb(${Math.min(255, R) | 0},${Math.min(255, G) | 0},${Math.min(255, B) | 0})`;
  // pale greens: the vertex colour decides the hue
  const pale = (k = 1) => { const l = (172 + r() * 80) * k; return rgb(l * 0.93, l, l * 0.8); };
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * Q, Math.floor(i / 4) * Q); g.beginPath(); g.rect(3, 3, Q - 6, Q - 6); g.clip(); fn(); g.restore(); };
  const oval = (x, y, len, wid, ang, fill, rib) => {
    g.save(); g.translate(x, y); g.rotate(ang); g.fillStyle = fill; g.beginPath();
    g.moveTo(-len / 2, 0); g.quadraticCurveTo(-len * 0.1, -wid, len / 2, 0); g.quadraticCurveTo(-len * 0.1, wid, -len / 2, 0); g.fill();
    if (rib) { g.strokeStyle = 'rgba(40,60,20,.35)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-len / 2, 0); g.lineTo(len * 0.42, 0); g.stroke(); }
    g.restore();
  };
  const twig = (x0, y0, x1, y1, w = 3, fill = '#6d5a42') => { g.strokeStyle = fill; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 30, (y0 + y1) / 2, x1, y1); g.stroke(); };
  const inDisc = (k = 1) => { const a = r() * TAU, d = Math.sqrt(r()) * 118 * k; return [128 + Math.cos(a) * d, 128 + Math.sin(a) * d]; };
  cell(LEAF.broad, () => { for (let i = 0; i < 7; i++) twig(128, 250, ...inDisc(0.8), 3); for (let i = 0; i < 230; i++) { const [x, y] = inDisc(); oval(x, y, 24 + r() * 16, 9 + r() * 5, r() * TAU, pale(), r() < 0.5); } });
  cell(LEAF.citrus, () => { for (let i = 0; i < 6; i++) twig(128, 250, ...inDisc(0.8), 3.5); for (let i = 0; i < 170; i++) { const [x, y] = inDisc(); oval(x, y, 34 + r() * 16, 13 + r() * 5, r() * TAU, pale(r() < 0.3 ? 1.12 : 0.95), true); } });
  cell(LEAF.vine, () => {
    for (let i = 0; i < 6; i++) twig(128, 250, ...inDisc(0.8), 3);
    for (let i = 0; i < 78; i++) {
      const [x, y] = inDisc(0.92), R = 17 + r() * 13, a0 = r() * TAU;
      g.fillStyle = pale(); g.beginPath();
      for (let k = 0; k <= 14; k++) { const a = a0 + (k / 14) * TAU, q = R * (k % 3 === 0 ? 1.15 : k % 3 === 1 ? 0.92 : 0.68); g[k ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); }
      g.fill();
      g.strokeStyle = 'rgba(60,80,30,.4)'; g.lineWidth = 1.2;
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a0 + k * 1.3) * R * 0.8, y + Math.sin(a0 + k * 1.3) * R * 0.8); g.stroke(); }
    }
  });
  cell(LEAF.lavender, () => {
    for (let i = 0; i < 100; i++) {
      const x = 30 + r() * 196, top = 14 + r() * 92 + Math.abs(x - 128) * 0.42, bx = 128 + (x - 128) * 0.45;
      g.strokeStyle = rgb(104 + r() * 36, 128 + r() * 36, 92); g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(bx, 254); g.quadraticCurveTo((bx + x) / 2, 170, x, top + 30); g.stroke();
      for (let k = 0; k < 13; k++) { const t = k / 13; oval(x + (r() - 0.5) * 9 * (1 - t * 0.4), top + 52 * (1 - t), 11 - t * 4, 4.5 - t, Math.PI / 2 + (r() - 0.5), rgb(122 + r() * 60, 84 + r() * 46, 188 + r() * 60)); }
    }
    for (let i = 0; i < 110; i++) oval(40 + r() * 176, 196 + r() * 58, 30, 4, -Math.PI / 2 + (r() - 0.5), rgb(120 + r() * 40, 148 + r() * 40, 112), false);
  });
  cell(LEAF.bract, () => {
    for (let i = 0; i < 7; i++) twig(128, 240, ...inDisc(0.9), 2.5, '#5a6b30');
    for (let i = 0; i < 170; i++) {
      const [x, y] = inDisc(), k = 205 + r() * 50;
      if (i % 7 === 0) { oval(x, y, 22, 9, r() * TAU, rgb(70, 110, 45)); continue; }
      for (let p = 0; p < 3; p++) oval(x + Math.cos(p * 2.09) * 6, y + Math.sin(p * 2.09) * 6, 17, 9, p * 2.09, rgb(k, k * 0.95, k * 0.97));
      g.fillStyle = '#f4eaa0'; g.fillRect(x - 1.5, y - 1.5, 3, 3);
    }
  });
  cell(LEAF.sunflower, () => {
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU + ring * 0.14; oval(128 + Math.cos(a) * (76 - ring * 10), 128 + Math.sin(a) * (76 - ring * 10), 84 - ring * 12, 15, a, rgb(250, 196 - ring * 22 + r() * 22, 22), true); }
    g.fillStyle = '#4a2c10'; g.beginPath(); g.arc(128, 128, 52, 0, 7); g.fill();
    for (let i = 0; i < 420; i++) { const a = i * 2.39996, d = Math.sqrt(i / 420) * 49; g.fillStyle = i % 3 ? '#2c1a08' : '#8a6420'; g.fillRect(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 3.4, 3.4); }
  });
  cell(LEAF.wheat, () => {
    for (let i = 0; i < 90; i++) {
      const x = 14 + r() * 228, top = 20 + r() * 80, bx = x + (r() - 0.5) * 40;
      g.strokeStyle = rgb(188 + r() * 50, 156 + r() * 44, 76 + r() * 30); g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(bx, 255); g.quadraticCurveTo(bx, 140, x, top + 30); g.stroke();
      for (let k = 0; k < 7; k++) for (const s of [-1, 1]) oval(x + s * 3.6, top + k * 6.4, 13, 3.4, -Math.PI / 2 + s * 0.45, rgb(226 + r() * 28, 188 + r() * 40, 90 + r() * 30));
      g.strokeStyle = 'rgba(232,206,128,.8)'; g.lineWidth = 0.8;
      for (const s of [-1, 0, 1]) { g.beginPath(); g.moveTo(x, top + 6); g.lineTo(x + s * 9, top - 16); g.stroke(); }
    }
  });
  cell(LEAF.flower, () => {
    for (let i = 0; i < 90; i++) { const [x, y] = inDisc(); oval(x, y, 20, 8, r() * TAU, rgb(88 + r() * 30, 118 + r() * 30, 60)); }
    for (let i = 0; i < 70; i++) {
      const [x, y] = inDisc(0.92), k = 214 + r() * 40;
      for (let p = 0; p < 5; p++) { const a = p * 1.2566 + i; oval(x + Math.cos(a) * 7, y + Math.sin(a) * 7, 15, 7, a, rgb(k, k, k)); }
      g.fillStyle = '#e8c23a'; g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill();
    }
  });
  cell(LEAF.blades, () => { for (let i = 0; i < 130; i++) { const x = 30 + r() * 196, tx = x + (x - 128) * 0.55 + (r() - 0.5) * 50, ty = 8 + r() * 130; g.fillStyle = pale(); g.beginPath(); g.moveTo(128 + (x - 128) * 0.5 - 4, 256); g.quadraticCurveTo(x, 150, tx, ty); g.quadraticCurveTo(x + 5, 150, 128 + (x - 128) * 0.5 + 4, 256); g.fill(); } });
  cell(LEAF.big, () => {
    g.fillStyle = rgb(196, 214, 164); g.beginPath();
    for (let k = 0; k <= 40; k++) { const a = -Math.PI / 2 + (k / 40) * TAU, q = 112 * (1 - 0.3 * Math.abs(Math.sin(a * 2.5 + 1.25)) ** 1.6); g[k ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * q, 128 + Math.sin(a) * q); }
    g.fill();
    g.strokeStyle = 'rgba(245,250,200,.8)'; g.lineWidth = 3;
    for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 1.05; g.beginPath(); g.moveTo(128, 190); g.lineTo(128 + Math.cos(a) * 92, 140 + Math.sin(a) * 92); g.stroke(); }
  });
  cell(LEAF.ivy, () => { for (let i = 0; i < 260; i++) { const x = 14 + r() * 228, y = 14 + r() * 228; oval(x, y, 18 + r() * 12, 10 + r() * 5, Math.PI / 2 + (r() - 0.5) * 1.6, pale(0.95), true); } });
  cell(LEAF.needle, () => { for (let i = 0; i < 9; i++) { const [x, y] = inDisc(0.85); twig(128, 250, x, y, 3); for (let k = 0; k < 46; k++) { const t = r(); oval(lerp(128, x, t) + (r() - 0.5) * 34, lerp(250, y, t) + (r() - 0.5) * 34, 22, 2.6, r() * TAU, pale(0.92)); } } });
  cell(LEAF.herb, () => { for (let i = 0; i < 640; i++) { const [x, y] = inDisc(); oval(x, y, 11 + r() * 7, 4, r() * TAU, pale()); } });
  cell(LEAF.frond, () => { twig(128, 254, 128, 8, 6, '#8a8c44'); for (let i = 0; i < 46; i++) { const y = 20 + i * 4.8, w = 112 * Math.sin(Math.PI * (0.12 + i / 56)); for (const s of [-1, 1]) oval(128 + s * w * 0.5, y + w * 0.26, w * 1.14, 4.4, s * 0.5 + (s < 0 ? Math.PI : 0), pale()); } });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Foliage is lit as a soft volume and keeps its density at a distance.
function leafMaterial(atlas) {
  const m = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.75, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 tx = vMapUv * 1024.; vec2 dx = dFdx(tx), dy = dFdy(tx);
          float lv = .5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1.));
          diffuseColor.a = clamp(diffuseColor.a * (1. + lv * .3), 0., 1.); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .04;');
  };
  m.customProgramCacheKey = () => 'eus-leaf';
  return m;
}

// Cliffs and crags: photographed rock projected from three sides, bedding bands of the place's own
// colours, weathering streaks, and green where the vertices say something grows.
function rockMaterial(map) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRockMap = { value: map };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float veg; varying float vVeg; varying vec3 vOP, vON;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 op = vec4(position, 1.); vec3 on = normal;
          #ifdef USE_INSTANCING
            op = instanceMatrix * op; on = mat3(instanceMatrix) * on;
          #endif
          vOP = (modelMatrix * op).xyz; vON = normalize(on); vVeg = veg; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uRockMap; varying float vVeg; varying vec3 vOP, vON;
        float euH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float euN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(mix(euH(i), euH(i+vec3(1,0,0)), f.x), mix(euH(i+vec3(0,1,0)), euH(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(euH(i+vec3(0,0,1)), euH(i+vec3(1,0,1)), f.x), mix(euH(i+vec3(0,1,1)), euH(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 wt = abs(vON); wt = wt*wt*wt; wt /= (wt.x + wt.y + wt.z);
          vec3 tp = texture2D(uRockMap, vOP.zy / 9.).rgb * wt.x + texture2D(uRockMap, vOP.xz / 9.).rgb * wt.y + texture2D(uRockMap, vOP.xy / 9.).rgb * wt.z;
          float lum = dot(tp, vec3(.3, .6, .1));
          float streak = euN(vec3(vOP.x*.4, vOP.y*.05, vOP.z*.4));
          float bands = euN(vec3(vOP.x*.04, vOP.y*.55, vOP.z*.04));
          vec3 stone = diffuseColor.rgb * (.55 + lum * 1.9) * (.74 + .52 * smoothstep(.25, .75, streak)) * (.84 + .32 * bands);
          float leafy = euN(vOP * .8) * .55 + euN(vOP * 2.6) * .45;
          vec3 green = vec3(.10, .15, .045) * (.45 + 1.5 * leafy);
          diffuseColor.rgb = mix(stone, green, smoothstep(.42, .62, vVeg + (leafy - .5) * .8));
        }`);
  };
  m.customProgramCacheKey = () => 'eus-rock';
  return m;
}

/* ============================ geometry for those two materials ============================ */
class Soup {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.v = []; }
  vert(p, n, u, v, c, veg = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c.r, c.g, c.b); this.v.push(veg); }
  // a textured quad of atlas cell `cell`; corners bottom-left, bottom-right, top-right, top-left
  quad(pts, cell, colour, normals = UP, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    const cx = (cell % 4) * 0.25, cy = 0.75 - Math.floor(cell / 4) * 0.25, e = 0.004;
    const U = [cx + e + u0 * (0.25 - 2 * e), cx + e + u1 * (0.25 - 2 * e)], W = [cy + e + v0 * (0.25 - 2 * e), cy + e + v1 * (0.25 - 2 * e)];
    const uv = [[U[0], W[0]], [U[1], W[0]], [U[1], W[1]], [U[0], W[1]]];
    for (const i of [0, 1, 2, 0, 2, 3]) this.vert(pts[i], Array.isArray(normals) ? normals[i] : normals, uv[i][0], uv[i][1], colour);
  }
  get count() { return this.p.length / 3; }
  geometry() {
    const g = new THREE.BufferGeometry();
    const set = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    set('position', this.p, 3); set('normal', this.n, 3); set('uv', this.u, 2); set('color', this.c, 3); set('veg', this.v, 1);
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
const crownNormal = (p, o, up = 0.7) => p.clone().sub(o).normalize().add(V(0, up, 0)).normalize();
// one flat card of leaves centred at p, turned by (yaw, pitch, roll)
function card(soup, cell, p, w, h, colour, centre, yaw, pitch = 0, roll = 0) {
  const e = new THREE.Euler(pitch, yaw, roll, 'YXZ');
  const R = V(w / 2, 0, 0).applyEuler(e), U = V(0, h / 2, 0).applyEuler(e);
  const pts = [p.clone().sub(R).sub(U), p.clone().add(R).sub(U), p.clone().add(R).add(U), p.clone().sub(R).add(U)];
  soup.quad(pts, cell, colour, centre ? pts.map((q) => crownNormal(q, centre)) : UP);
}
// a rounded mass of cards: a crown, a shrub, a flowering tumble
function mass(soup, rnd, { x = 0, y = 0, z = 0, rx = 1, ry = 1, rz = 1, n = 14, size = 1, cell = LEAF.broad, colours = ['#4f7a24'], shell = 0.55 }) {
  const centre = V(x, y, z);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + rnd(), h = 1 - 2 * ((i + 0.5) / n), r = Math.sqrt(1 - h * h) * (shell + (1 - shell) * rnd());
    const p = V(x + Math.cos(a) * r * rx, y + h * ry * 0.92, z + Math.sin(a) * r * rz);
    const s = size * (0.8 + rnd() * 0.45);
    card(soup, cell, p, s, s, col(colours[i % colours.length]), centre, a + 1.57 + (rnd() - 0.5), (rnd() - 0.5) * 1.1, (rnd() - 0.5) * 0.8);
  }
}
// cards standing crosswise on the ground: tufts, flower clumps, crops
function cross(soup, cell, x, z, w, h, colour, { n = 3, yaw = 0, y = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = yaw + (i / n) * Math.PI, dx = (Math.cos(a) * w) / 2, dz = (Math.sin(a) * w) / 2;
    soup.quad([V(x - dx, y, z - dz), V(x + dx, y, z + dz), V(x + dx, y + h, z + dz), V(x - dx, y + h, z - dz)], cell, colour, UP);
  }
}

// one part from kit geometry (walls, trunks, fruit) and leaf cards: two draw groups
function woody(kit, leafMat, fn) {
  const b = new kit.Builder(), soup = new Soup();
  fn(b, soup);
  const [solid, solidMat] = b.part(kit);
  const n = solid.attributes.position.count, m = soup.count;
  const g = new THREE.BufferGeometry();
  const set = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  const join = (attr, size, extra, fill = 0) => {
    const a = solid.attributes[attr];
    const out = new Float32Array((n + m) * size).fill(fill);
    if (a) out.set(a.array.subarray(0, n * size), 0); else out.fill(0, 0, n * size);
    if (extra) out.set(extra, n * size);
    set(attr, out, size);
  };
  join('position', 3, soup.p); join('normal', 3, soup.n); join('color', 3, soup.c);
  join('tuv', 2, null); join('glow', 3, null); join('surf', 4, null); join('uv', 2, soup.u);
  g.computeBoundingSphere(); g.computeBoundingBox();
  const signs = solid.groups.length > 1;
  const materials = [];
  if (signs) {
    g.addGroup(0, solid.groups[0].count, 0); g.addGroup(solid.groups[1].start, solid.groups[1].count, 1);
    materials.push(solidMat[0], solidMat[1]);
  } else if (n) { g.addGroup(0, n, 0); materials.push(solidMat); }
  if (m) { g.addGroup(n, m, materials.length); materials.push(leafMat); }
  solid.dispose();
  return [g, materials];
}

// ragged rock: a displaced ball, flattened underneath, green on its ledges if asked
function crag(soup, rnd, x, y, z, rx, ry, rz, tint = '#b4a48a', { veg = 0, detail = 5, rough = 0.34, facet = 0.35, mottle = 0, cuts = 0 } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position, seed = rnd() * 50, v = V(), c = col(tint);
  const pts = [];
  const planes = Array.from({ length: cuts }, () => ({ n: V(rnd() - 0.5, rnd() * 0.8 - 0.25, rnd() - 0.5).normalize(), at: 0.55 + rnd() * 0.25 }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.7 + seed, v.y * 2.6 + v.z * 1.7, 3), m = fbm(v.z * 4.2 + seed * 2, v.x * 4.2 + v.y * 3, 2);
    for (const q of planes) { const over = v.dot(q.n) - q.at; if (over > 0) v.addScaledVector(q.n, -over); } // broken faces
    // squared off like broken limestone
    const k = 1 + n * rough * 1.6 + m * rough * 0.7;
    const sq = (t) => Math.sign(t) * Math.pow(Math.abs(t), 0.8);
    pts.push(V(x + sq(v.x) * rx * k, y + Math.max(-0.5, sq(v.y)) * ry * k, z + sq(v.z) * rz * k));
  }
  const a = V(), b = V(), faces = [], sum = new Map();
  const key = (q) => `${Math.round(q.x * 40)},${Math.round(q.y * 40)},${Math.round(q.z * 40)}`;
  for (let i = 0; i < pts.length; i += 3) {
    const n = a.subVectors(pts[i + 1], pts[i]).cross(b.subVectors(pts[i + 2], pts[i])).normalize().clone();
    faces.push(n);
    for (let k = 0; k < 3; k++) { const id = key(pts[i + k]); if (!sum.has(id)) sum.set(id, V()); sum.get(id).add(n); }
  }
  for (let i = 0; i < pts.length; i += 3) {
    const n = faces[i / 3];
    for (let k = 0; k < 3; k++) {
      // half way between a faceted and a smooth surface: broken rock, not folded paper
      const m = sum.get(key(pts[i + k])).clone().normalize().multiplyScalar(1 - facet).addScaledVector(n, facet).normalize();
      const g = veg ? clamp01(veg * (0.35 + m.y * 0.9 + 0.5 * noise(pts[i + k].x * 0.4 + seed, pts[i + k].z * 0.4))) : 0;
      let tone = c;
      if (mottle) { // darker weathering in patches and along the beds
        const q = pts[i + k], patch = fbm(q.x * 1.3 + seed, q.z * 1.3 + q.y * 1.7, 3), bed = Math.abs(((q.y * 2.3 + patch * 1.6) % 1 + 1) % 1 - 0.5);
        tone = c.clone().multiplyScalar(1 - mottle * clamp01(0.45 - patch * 1.4) - (bed < 0.09 ? mottle * 0.7 : 0));
      }
      soup.vert(pts[i + k], m, 0, 0, tone, g);
    }
  }
  geo.dispose();
}

// one block of pale karst in the kit's grained rock: pitted, a few broken faces, lichen and dust on top
function limestone(b, rnd, x, y, z, rx, ry, rz, detail = 3) {
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, k = rnd() * 90, v = V();
  const cut = [0, 1, 2].map(() => ({ n: V(rnd() - 0.5, rnd() * 0.7 - 0.2, rnd() - 0.5).normalize(), at: 0.66 + rnd() * 0.22 }));
  const pts = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + 0.5 * fbm(v.x * 1.8 + k, v.y * 1.8 + v.z * 1.3) + 0.32 * fbm(v.z * 4.6 + k, v.x * 4.1 - v.y * 3.3));
    for (const c of cut) { const over = v.dot(c.n) - c.at; if (over > 0) v.addScaledVector(c.n, -over); }
    v.y = Math.max(v.y, -0.45);
    pts.push(V(x + v.x * rx, y + v.y * ry, z + v.z * rz));
  }
  const n = V(), e = V(), round = new Map(), key = (q) => `${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)}`, faces = [];
  for (let i = 0; i < pts.length; i += 3) {
    faces.push(n.subVectors(pts[i + 1], pts[i]).cross(e.subVectors(pts[i + 2], pts[i])).clone());
    for (let j = 0; j < 3; j++) { const q = key(pts[i + j]); if (!round.has(q)) round.set(q, V()); round.get(q).add(faces[i / 3]); }
  }
  for (let i = 0; i < pts.length; i += 3) {
    const face = faces[i / 3].normalize(), mid = V().add(pts[i]).add(pts[i + 1]).add(pts[i + 2]).divideScalar(3);
    const normals = [0, 1, 2].map((j) => round.get(key(pts[i + j])).clone().normalize().multiplyScalar(0.65).addScaledVector(face, 0.35).normalize());
    const patch = fbm(mid.x * 2.1 + k, mid.z * 2.1 + mid.y * 1.4);
    const tone = face.y > 0.7 && patch > 0.22 ? '#a9a47e' : patch > 0.12 ? '#e2ddcc' : patch < -0.14 ? '#b0aa98' : '#ccc6b4';
    b.tri(pts[i], pts[i + 1], pts[i + 2], `rock${tone}`, null, normals);
  }
  g.dispose();
}

/* ============================ parts shared by the destinations ============================ */
// The engine's street dresser asks for a mirrored twin of each house (name~v). Its own copy keeps only
// two draw groups, which paints our boards and leaf cards with the wall shader, so we supply the twin.
function mirrored(geometry, signAt) {
  const g = geometry.clone(), P = g.attributes.position, N = g.attributes.normal;
  const groups = g.groups.length ? g.groups : [{ start: 0, count: P.count, materialIndex: 0 }];
  for (const { start, count, materialIndex } of groups) {
    if (materialIndex === signAt) { // a board keeps its reading direction: it moves as a whole
      for (let v = start; v < start + count; v += 6) {
        let cx = 0, cz = 0;
        for (let j = 0; j < 6; j++) { cx += P.getX(v + j) / 6; cz += P.getZ(v + j) / 6; }
        const front = Math.abs(N.getZ(v)) > Math.abs(N.getX(v));
        for (let j = 0; j < 6; j++) {
          if (front) P.setX(v + j, P.getX(v + j) - 2 * cx);
          else { P.setXYZ(v + j, -P.getX(v + j), P.getY(v + j), 2 * cz - P.getZ(v + j)); N.setX(v + j, -N.getX(v + j)); }
        }
      }
      continue;
    }
    for (let v = start; v < start + count; v += 3) {
      for (let i = 0; i < 3; i++) { P.setX(v + i, -P.getX(v + i)); N.setX(v + i, -N.getX(v + i)); }
      for (const a of Object.values(g.attributes)) { // turn the winding back
        for (let k = 0; k < a.itemSize; k++) { const x = a.array[(v + 1) * a.itemSize + k]; a.array[(v + 1) * a.itemSize + k] = a.array[(v + 2) * a.itemSize + k]; a.array[(v + 2) * a.itemSize + k] = x; }
      }
    }
  }
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

function toolbox(assets, kit, seed, pk) {
  const atlas = kit.own(paintAtlas());
  const leafMat = kit.own(leafMaterial(atlas));
  const rockMat = kit.own(rockMaterial(assets.tex.rock));
  const parts = {};
  // (a part that holds animals gets light ones for the far chunks)
  const solid = (name, fn) => { const [geometry, material] = kit.make(fn); parts[name] = adopt({ geometry, material }); return name; };
  const t = {
    kit, pk, parts, leafMat, rockMat, seed,
    make(name, fn) { return solid(`${pk}_${name}`, fn); },
    lod(name, fn, far) { parts[`${pk}_${name}`] = kit.makeLod(fn, far); return `${pk}_${name}`; },
    small(name, fn) { solid(`${pk}_${name}`, fn); parts[`${pk}_${name}`].detail = true; return `${pk}_${name}`; },
    // no shadow: thin, hanging or distant things
    airy(name, fn) { solid(`${pk}_${name}`, fn); parts[`${pk}_${name}`].castShadow = false; return `${pk}_${name}`; },
    // walls or wood together with foliage
    green(name, fn, far, opt) {
      const [geometry, material] = woody(kit, leafMat, fn);
      const p = { geometry, material, ...opt };
      if (far) p.lod = woody(kit, leafMat, far)[0];
      parts[`${pk}_${name}`] = p;
      // houses the street dresser would mirror (see `mirrored`); the cliff towns are never mirrored
      if (/^(pv|dm|bc|lx)$/.test(pk) && /^(house|shop|h|e|g)\d$/.test(name)) {
        const signAt = [material].flat().indexOf(kit.signMaterial);
        parts[`${pk}_${name}~v`] = { ...p, geometry: mirrored(geometry, signAt), lod: p.lod && mirrored(p.lod, signAt), mirrored: true };
      }
      return `${pk}_${name}`;
    },
    leaves(name, fn, { detail = false, shadow = false } = {}) {
      const s = new Soup(); fn(s, kit.rng(seed + name.length * 13));
      parts[`${pk}_${name}`] = { geometry: s.geometry(), material: leafMat, detail, castShadow: shadow };
      return `${pk}_${name}`;
    },
    stone(name, fn, far) {
      const s = new Soup(); fn(s, kit.rng(seed + name.length * 7));
      const p = { geometry: s.geometry(), material: rockMat };
      if (far) { const l = new Soup(); far(l, kit.rng(seed + name.length * 7)); p.lod = l.geometry(); }
      parts[`${pk}_${name}`] = p;
      return `${pk}_${name}`;
    },
    // a one-off mesh of rock or foliage for a set piece
    rocks(f, fn, s, d, y) { const soup = new Soup(); fn(soup, f.rnd); const geo = f.own(soup.geometry()); const m = new THREE.Mesh(geo, rockMat); m.castShadow = m.receiveShadow = true; return f.add(m, s, d, { y }); },
    foliage(f, fn, s, d, y, opts) { const soup = new Soup(); fn(soup, f.rnd); const geo = f.own(soup.geometry()); const m = new THREE.Mesh(geo, leafMat); m.receiveShadow = true; return f.add(m, s, d, { y, ...opts }); },
    // walls and foliage in one set piece
    mixed(f, fn, s, d, y, opts) { const [geo, mat] = woody(kit, leafMat, fn); f.own(geo); const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return f.add(m, s, d, { y, ...opts }); },
  };
  return t;
}

// Trees planted by set pieces. The engine hands only the verge rules to the forest, so these are
// drawn here from the forest's own mid-distance models and materials. Same arguments as Forest.plant.
const TREE_GEO = new Map();
const TREE_MAX = 80;
function plantTree(f, species, x, y, z, height, opts) {
  const forest = f.route.lib.forest;
  if (!forest) return;
  const t = forest.plant(species, x, y, z, height, opts);
  const v = t.variant;
  if (!v.lods?.[1] || !v.buckets?.[1]) return; // the forest was rebuilt differently: leave the tree out
  const frames = (f.trees ||= new Map());
  let meshes = frames.get(v);
  if (!meshes) {
    let geos = TREE_GEO.get(v);
    if (!geos) {
      geos = ['wood', 'leaves'].map((k) => {
        const src = v.lods[1][k], g = new THREE.BufferGeometry();
        for (const [name, a] of Object.entries(src.attributes)) g.setAttribute(name, a);
        g.setIndex(src.index);
        g.setAttribute('aFade', new THREE.InstancedBufferAttribute(new Float32Array(TREE_MAX).fill(1), 1));
        return g;
      });
      TREE_GEO.set(v, geos);
    }
    meshes = geos.map((g, i) => {
      const src = v.buckets[1].meshes[i];
      const m = new THREE.InstancedMesh(g, src.material, TREE_MAX);
      m.count = 0;
      m.castShadow = m.receiveShadow = true;
      m.customDepthMaterial = src.customDepthMaterial;
      f.group.add(m);
      f.own(m);
      return m;
    });
    frames.set(v, meshes);
  }
  const matrix = new THREE.Matrix4().fromArray(t.matrix), colour = new THREE.Color(t.r, t.g, t.b);
  for (const m of meshes) {
    if (m.count >= TREE_MAX) return;
    m.setMatrixAt(m.count, matrix);
    m.setColorAt(m.count, colour);
    m.count++;
  }
}

// a mesh that follows the road through one chunk: walls, parapets, rails, kerbs, pergolas
function along(f, fn, { shadow = true } = {}) {
  const x0 = f.roadX(f.s0);
  const P = (s, d, y) => V(f.roadX(s) + d - x0, y, -(s - f.s0));
  const b = new f.kit.Builder();
  fn(b, P);
  if (!b.p.length) return;
  const [geometry, material] = b.part(f.kit);
  f.own(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  f.add(mesh, f.s0, 0, { y: 0 });
}
// a solid low wall beside the road; y0/y1 are measured from the road surface
function wallRun(b, P, f, { s0 = f.s0, s1 = f.s0 + f.length, d, y0 = -1.5, y1 = 0.7, t = 0.35, mat, cap, step = 4, when }) {
  for (let s = s0; s < s1 - 0.01; s += step) {
    if (when && !when(s + step / 2)) continue;
    const e = Math.min(s1, s + step), a = d - t / 2, c = d + t / 2, r0 = f.roadY(s), r1 = f.roadY(e);
    b.quad(P(e, a, r1 + y0), P(s, a, r0 + y0), P(s, a, r0 + y1), P(e, a, r1 + y1), mat);
    b.quad(P(s, c, r0 + y0), P(e, c, r1 + y0), P(e, c, r1 + y1), P(s, c, r0 + y1), mat);
    b.quad(P(s, a, r0 + y1), P(s, c, r0 + y1), P(e, c, r1 + y1), P(e, a, r1 + y1), cap || mat);
    b.quad(P(s, a, r0 + y0), P(s, c, r0 + y0), P(s, c, r0 + y1), P(s, a, r0 + y1), mat);
    b.quad(P(e, c, r1 + y0), P(e, a, r1 + y0), P(e, a, r1 + y1), P(e, c, r1 + y1), mat);
  }
}

/* ============================ building pieces ============================ */
const tintWall = (c = '#ffffff', layer = 'plaster') => ({ l: layer, c, tint: true });

// A town house with a recessed front, windowed sides and a proper roof. Front faces +z.
//   roof: 'flat' | 'tile' (gable, ridge across) | 'hip' | 'vault' | 'front' (gable to the street)
function house(b, rnd, {
  w = 7, d = 7, floors = 3, fh = 2.9, wall = 'plaster#e8c89a', trim = 'plaster#f4efe2', win = 'shutters#4a6a52', frame = 'stone#d8d0c0',
  roof = 'tile', roofMat = 'tile#c9754a', rise = 1.5, bays = 3, door = 1, doorFill = 'door#5a4634', shop = false, sign = null,
  balcony = -1, rail = 'metal#2c3034', awning = null, base = 3, plinth = 'stone#a89c88', chimney = true, sideBays = 2, plain = false,
} = {}) {
  const H = floors * fh, x0 = -w / 2, x1 = w / 2, zf = d / 2;
  b.box(x0 - 0.06, -base, -d / 2 - 0.06, x1 + 0.06, 0.35, d / 2 + 0.02, plinth, { top: false });
  b.facade({ x0, x1, y0: 0, z: zf, floors, fh, bays, wall, win, ww: 0.44, wh: 0.54, frame, door, doorFill, shop, awning, cornice: false });
  if (balcony >= 0) {
    const y = balcony * fh;
    b.box(x0 + 0.35, y - 0.14, zf, x1 - 0.35, y, zf + 0.85, frame, { bottom: true });
    b.railing(V(x0 + 0.4, y, zf + 0.8), V(x1 - 0.4, y, zf + 0.8), 0.95, rail, { gap: 0.3 });
    for (let x = x0 + 0.7; x <= x1 - 0.6; x += (w - 1.4) / 2) b.beam(V(x, y - 0.14, zf + 0.6), V(x, y - 0.6, zf), 0.09, frame);
  }
  if (plain) {
    for (const s of [-1, 1]) b.quad(V(s * w / 2, 0, s * d / 2), V(s * w / 2, 0, -s * d / 2), V(s * w / 2, H, -s * d / 2), V(s * w / 2, H, s * d / 2), wall);
  } else {
    for (const s of [-1, 1]) b.at(s * w / 2, 0, 0, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 0, z: 0, floors, fh, bays: sideBays, wall, win, ww: 0.3, wh: 0.46, frame, cornice: false }));
  }
  b.quad(V(x1, 0, -d / 2), V(x0, 0, -d / 2), V(x0, H, -d / 2), V(x1, H, -d / 2), wall);
  if (roof === 'flat') {
    b.quad(V(x0, H - 0.05, zf), V(x1, H - 0.05, zf), V(x1, H - 0.05, -d / 2), V(x0, H - 0.05, -d / 2), 'paving#c8bba6');
    for (const [a, c, p, q] of [[x0, zf - 0.22, x1, zf], [x0, -d / 2, x1, -d / 2 + 0.22], [x0, -d / 2 + 0.22, x0 + 0.22, zf - 0.22], [x1 - 0.22, -d / 2 + 0.22, x1, zf - 0.22]]) b.box(a, H - 0.05, c, p, H + 0.55, q, wall, { top: true });
    b.box(x0 - 0.05, H + 0.55, zf - 0.27, x1 + 0.05, H + 0.62, zf + 0.06, trim);
    if (rnd() < 0.7) b.box(-w * 0.2, H, -d * 0.3, w * 0.1, H + 1.9, -d * 0.05, wall);
  } else if (roof === 'vault') {
    const geo = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).scale(w / 2, rise, d);
    geo.computeVertexNormals();
    b.mesh(geo, roofMat, new THREE.Matrix4().makeTranslation(0, H, 0));
    for (const s of [-1, 1]) for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI, c = ((i + 1) / 14) * Math.PI, z = s * d / 2;
      const p = V((Math.cos(a) * w) / 2, H + Math.sin(a) * rise, z), q = V((Math.cos(c) * w) / 2, H + Math.sin(c) * rise, z);
      if (s > 0) b.tri(V(0, H, z), p, q, wall); else b.tri(V(0, H, z), q, p, wall);
    }
    geo.dispose();
  } else if (roof === 'front') {
    b.at(0, 0, 0, Math.PI / 2, () => b.gable(0, H, 0, d, w, rise, roofMat, { over: 0.35, wall }));
  } else if (roof === 'hip') {
    b.hip(0, H, 0, w, d, rise, roofMat, { over: 0.45 });
  } else {
    b.gable(0, H, 0, w, d, rise, roofMat, { over: 0.4, wall });
  }
  if (roof !== 'flat') b.box(x0 - 0.03, H - 0.16, zf - 0.02, x1 + 0.03, H, zf + 0.09, trim);
  if (chimney && roof !== 'flat' && roof !== 'vault') { const x = (rnd() - 0.5) * w * 0.6; b.box(x - 0.3, H, -d * 0.22, x + 0.3, H + rise + 0.45, -d * 0.08, wall).box(x - 0.4, H + rise + 0.45, -d * 0.24, x + 0.4, H + rise + 0.6, -d * 0.06, roofMat); }
  if (sign) b.sign(sign, 0, fh * 0.93, zf + (awning ? 0.06 : 0.12), { width: Math.min(sign.w, w - 0.8), back: true, edge: 'wood#3a2a1a' });
  // drainpipe and a shallow string course
  b.beam(V(x1 - 0.18, 0.2, zf + 0.09), V(x1 - 0.18, H, zf + 0.09), 0.09, 'metal#8a8478');
}
// the same house seen from far away: walls, roof, painted windows
function farHouse(b, rnd, { w = 7, d = 7, floors = 2, fh = 3, wall = tintWall(), roof = 'tile', roofMat = 'tile#c9754a', win = 'window', base = 4, trim = null } = {}) {
  const H = floors * fh;
  b.box(-w / 2, -base, -d / 2, w / 2, H, d / 2, wall, { top: roof === 'flat' });
  if (trim) { // white stone surrounds, a socle, a cornice and the thin iron balconies of a town front
    const bays = Math.max(2, Math.round(w / 2.4)), bw = w / bays, z = d / 2;
    const panel = (x0, y0, x1, y1, out, m) => b.quad(V(x0, y0, z + out), V(x1, y0, z + out), V(x1, y1, z + out), V(x0, y1, z + out), m);
    panel(-w / 2, -0.5, w / 2, 1.0, 0.04, 'stone#b9ad98');
    b.box(-w / 2 - 0.12, H - 0.22, z - 0.05, w / 2 + 0.12, H + 0.06, z + 0.18, trim);
    for (let j = 0; j < floors; j++) for (let i = 0; i < bays; i++) {
      const x = -w / 2 + (i + 0.5) * bw, door = j === 0 && i === (rnd() * bays | 0), y = j * fh + (door ? 0.05 : 0.95), h = door ? 2.3 : 1.45;
      panel(x - 0.56, y - 0.12, x + 0.56, y + h + 0.14, 0.035, trim);
      panel(x - 0.42, y, x + 0.42, y + h, 0.065, door ? 'door#5a4230' : win);
      if (j > 0 && (i + j) % 3 !== 0) { panel(x - 0.66, y - 0.14, x + 0.66, y - 0.04, 0.2, 'metal#33363a'); panel(x - 0.66, y + 0.5, x + 0.66, y + 0.56, 0.2, 'metal#33363a'); for (const k of [-0.6, -0.2, 0.2, 0.6]) panel(x + k - 0.02, y - 0.04, x + k + 0.02, y + 0.5, 0.2, 'metal#33363a'); }
    }
  }
  for (let j = 0; j < floors; j++) for (let i = 0; i < 2; i++) {
    const x = -w / 4 + (i * w) / 2, y = j * fh + 0.9;
    if (!trim) b.quad(V(x - 0.55, y, d / 2 + 0.03), V(x + 0.55, y, d / 2 + 0.03), V(x + 0.55, y + 1.45, d / 2 + 0.03), V(x - 0.55, y + 1.45, d / 2 + 0.03), win);
    b.quad(V(w / 2 + 0.03, y, x * 0.7 + 0.5), V(w / 2 + 0.03, y, x * 0.7 - 0.5), V(w / 2 + 0.03, y + 1.3, x * 0.7 - 0.5), V(w / 2 + 0.03, y + 1.3, x * 0.7 + 0.5), win);
    b.quad(V(-w / 2 - 0.03, y, x * 0.7 - 0.5), V(-w / 2 - 0.03, y, x * 0.7 + 0.5), V(-w / 2 - 0.03, y + 1.3, x * 0.7 + 0.5), V(-w / 2 - 0.03, y + 1.3, x * 0.7 - 0.5), win);
  }
  if (roof === 'tile') b.gable(0, H, 0, w, d, 1.4, roofMat, { over: 0.35, wall, ridge: false });
  else if (roof === 'hip') b.hip(0, H, 0, w, d, 1.4, roofMat, { over: 0.4, ridge: false });
}

// an arched opening in a thick wall running along x; spans [x0,x1], springing height h
function archWall(b, { x0, x1, z0, z1, h, top, mat, spring = null, seg = 10, under }) {
  const cx = (x0 + x1) / 2, r = (x1 - x0) / 2, base = spring ?? h - r;
  const Y = (x) => base + Math.sqrt(Math.max(0, r * r - (x - cx) ** 2)) * ((h - base) / r);
  for (let i = 0; i < seg; i++) {
    const a = x0 + ((x1 - x0) * i) / seg, c = x0 + ((x1 - x0) * (i + 1)) / seg;
    b.quad(V(a, Y(a), z1), V(c, Y(c), z1), V(c, top, z1), V(a, top, z1), mat);
    b.quad(V(c, Y(c), z0), V(a, Y(a), z0), V(a, top, z0), V(c, top, z0), mat);
    b.quad(V(a, Y(a), z0), V(c, Y(c), z0), V(c, Y(c), z1), V(a, Y(a), z1), under || mat);
  }
  b.quad(V(x0, top, z1), V(x1, top, z1), V(x1, top, z0), V(x0, top, z0), mat);
}

// little dome with a coloured tile pattern
function tiledDome(b, x, y, z, r, h, colours, { seg = 24, steps = 9 } = {}) {
  for (let j = 0; j < steps; j++) {
    const a0 = (j / steps) * Math.PI / 2, a1 = ((j + 1) / steps) * Math.PI / 2;
    for (let i = 0; i < seg; i++) {
      const u = (i / seg) * TAU, v = ((i + 1) / seg) * TAU;
      const P = (a, t) => V(x + Math.sin(t) * Math.cos(a) * r, y + Math.sin(a) * h, z + Math.cos(t) * Math.cos(a) * r);
      const c = colours[(i + j * 2 + ((i + j) % 3 === 0 ? 1 : 0)) % colours.length];
      b.quad(P(a0, u), P(a0, v), P(a1, v), P(a1, u), { l: 'paint', c, rough: 0.25, metal: 0.25 });
    }
  }
}

/* ============================ street things ============================ */
function parasol(b, x, z, colour, { r = 1.2, h = 2.2, alt = null } = {}) {
  b.beam(V(x, 0, z), V(x, h, z), 0.06, 'metal#d8d4c8');
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, c = ((i + 1) / 8) * TAU, m = `fabric${alt && i % 2 ? alt : colour}`;
    const p = V(x + Math.sin(a) * r, h - 0.34, z + Math.cos(a) * r), q = V(x + Math.sin(c) * r, h - 0.34, z + Math.cos(c) * r);
    b.tri(p, q, V(x, h + 0.12, z), m); b.tri(q, p, V(x, h + 0.08, z), m);
  }
}
// bistro table with two chairs
function bistro(b, x, z, { top = 'marble', chair = 'metal#2f5a4a', cloth = null } = {}) {
  b.cyl(x, 0, z, 0.05, 0.04, 0.72, 'metal#3a3a3a', { seg: 7 });
  b.cyl(x, 0.72, z, 0.36, 0.36, 0.035, cloth ? `fabric${cloth}` : top, { seg: 12 });
  b.cyl(x + 0.08, 0.76, z, 0.035, 0.045, 0.11, 'glass#d8e4e8', { seg: 7 });
  for (const s of [-1, 1]) {
    const cx = x + s * 0.66;
    b.box(cx - 0.2, 0.44, z - 0.2, cx + 0.2, 0.48, z + 0.2, chair, { bottom: true });
    for (const [dx, dz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) b.beam(V(cx + dx, 0, z + dz), V(cx + dx * 0.85, 0.45, z + dz * 0.85), 0.03, chair);
    b.beam(V(cx + s * 0.18, 0.46, z - 0.17), V(cx + s * 0.24, 0.92, z - 0.17), 0.035, chair).beam(V(cx + s * 0.18, 0.46, z + 0.17), V(cx + s * 0.24, 0.92, z + 0.17), 0.035, chair);
    b.beam(V(cx + s * 0.23, 0.82, z - 0.17), V(cx + s * 0.23, 0.82, z + 0.17), 0.07, chair);
  }
}
// a market table heaped with round goods under a striped awning
function stall(b, rnd, { goods = ['#f2c81e', '#f6d63a'], cloth = '#c8402a', stripe = '#f2ead8', sign = null, size = 0.085, roof = true } = {}) {
  for (const [x, z] of [[-1.15, -0.55], [1.15, -0.55], [-1.15, 0.55], [1.15, 0.55]]) b.beam(V(x, 0, z), V(x, 0.82, z), 0.07, 'wood#7a5636');
  b.box(-1.3, 0.8, -0.68, 1.3, 0.88, 0.68, 'wood#a07c50', { bottom: true });
  b.box(-1.3, 0.3, 0.66, 1.3, 0.88, 0.7, `fabric${cloth}`);
  for (let c = 0; c < 4; c++) {
    const x = -0.98 + c * 0.65;
    b.box(x - 0.29, 0.88, -0.5, x + 0.29, 1.02, 0.52, 'wood#8a6a44', { top: false });
    const g = goods[c % goods.length];
    for (let k = 0; k < 16; k++) {
      const gx = x + (rnd() - 0.5) * 0.46, gz = (rnd() - 0.5) * 0.9;
      b.dome(gx, 0.94 + rnd() * 0.06 + (k > 10 ? 0.09 : 0), gz, size, `paint${g}`, { seg: 6, steps: 2 });
    }
  }
  if (roof) {
    for (const x of [-1.28, 1.28]) b.beam(V(x, 0.82, -0.66), V(x, 2.35, -0.66), 0.05, 'wood#6a4a30');
    for (let i = 0; i < 9; i++) {
      const a = -1.42 + i * 0.3156, c = a + 0.3156, m = `fabric${i % 2 ? stripe : cloth}`;
      b.quad(V(a, 2.12, 0.85), V(c, 2.12, 0.85), V(c, 2.46, -0.7), V(a, 2.46, -0.7), m, { double: true });
      b.quad(V(a, 1.92, 0.85), V(c, 1.92, 0.85), V(c, 2.12, 0.85), V(a, 2.12, 0.85), m, { double: true });
    }
  }
  if (sign) b.sign(sign, 0, 0.56, 0.73, { width: 2.2, back: false });
}
// terracotta or glazed pot, optionally with a clipped plant of cards
function pot(b, x, z, { r = 0.24, h = 0.42, mat = 'tile#c47a50', y = 0 } = {}) {
  b.lathe(x, y, z, [[r * 0.6, 0], [r * 0.95, h * 0.7], [r, h * 0.82], [r * 1.1, h]], mat, { seg: 10 });
}
function lantern(b, x, z, { h = 3.6, arm = 0, mat = 'metal#24282c' } = {}) {
  b.cyl(x, 0, z, 0.09, 0.06, h, mat, { seg: 8 });
  b.cyl(x, 0, z, 0.16, 0.12, 0.35, mat, { seg: 8 });
  const lx = x + arm;
  if (arm) b.beam(V(x, h, z), V(lx, h + 0.1, z), 0.05, mat);
  b.box(lx - 0.15, h + 0.02, z - 0.15, lx + 0.15, h + 0.42, z + 0.15, { l: 'glass', c: '#ffe2a8', glow: 2.2 });
  b.pyramid(lx, h + 0.42, z, 0.44, 0.44, 0.22, mat);
}
function bench(b, x, z, mat = 'wood#7a5636') {
  b.box(x - 0.8, 0.42, z - 0.22, x + 0.8, 0.48, z + 0.22, mat, { bottom: true });
  b.box(x - 0.8, 0.6, z - 0.28, x + 0.8, 0.92, z - 0.22, mat, { bottom: true });
  for (const s of [-0.7, 0.7]) b.beam(V(x + s, 0, z), V(x + s, 0.42, z), 0.08, 'metal#2c3034').beam(V(x + s, 0.4, z - 0.22), V(x + s, 0.9, z - 0.27), 0.05, 'metal#2c3034');
}
// open wooden fishing boat, bow towards +x
function gozzo(b, { hull = '#f2efe6', band = '#2b6a9a', len = 5.4, y = 0, awning = null } = {}) {
  b.hull(0, y, 0, len, len * 0.34, 0.55, `paint${hull}`, { sheer: 0.45, rim: `paint${band}` });
  b.box(-len * 0.3, y + 0.4, -len * 0.13, -len * 0.18, y + 0.5, len * 0.13, 'wood#9a7450');
  b.box(len * 0.05, y + 0.4, -len * 0.15, len * 0.16, y + 0.5, len * 0.15, 'wood#9a7450');
  b.beam(V(len * 0.47, y + 0.6, 0), V(len * 0.5, y + 1.25, 0), 0.12, `paint${band}`);
  if (awning) {
    for (const x of [-len * 0.28, len * 0.08]) for (const s of [-1, 1]) b.beam(V(x, y + 0.5, s * len * 0.14), V(x, y + 1.7, s * len * 0.13), 0.04, 'metal#d8d8d8');
    b.gable(-len * 0.1, y + 1.7, 0, len * 0.4, len * 0.29, 0.14, `fabric${awning}`, { over: 0.05, ridge: false });
  }
}
function sailboat(b, { hull = '#f4f2ec', len = 9, sail = '#f6f1e4', band = '#24486a' } = {}) {
  b.hull(0, 0, 0, len, len * 0.28, 0.8, `paint${hull}`, { sheer: 0.35, rim: `paint${band}`, stern: 0.75 });
  b.box(-len * 0.2, 0.6, -len * 0.07, len * 0.12, 1.15, len * 0.07, `paint${hull}`);
  const H = len * 1.15;
  b.cyl(len * 0.08, 0.6, 0, 0.08, 0.05, H, 'metal#d8dade', { seg: 7 });
  b.beam(V(len * 0.08, 1.7, 0), V(-len * 0.32, 1.7, 0.2), 0.09, 'metal#d8dade');
  const cloth = { l: 'fabric', c: sail };
  for (let i = 0; i < 6; i++) {
    const t0 = i / 6, t1 = (i + 1) / 6, y0 = 1.75 + (H - 1.4) * t0, y1 = 1.75 + (H - 1.4) * t1;
    const belly = (t) => 0.35 * Math.sin(Math.PI * t) + 0.04;
    b.quad(V(-len * 0.32 * (1 - t0), y0, belly(t0)), V(len * 0.06, y0, 0), V(len * 0.06, y1, 0), V(-len * 0.32 * (1 - t1), y1, belly(t1)), cloth, { double: true });
    b.blade(V(len * 0.1, y0 * 0.93, 0), V(len * 0.46 * (1 - t0), y0 * 0.93, -belly(t0) * 0.6), V(len * 0.1, y1 * 0.93, 0), cloth);
  }
}
// three-wheeled delivery van, front at -z, about 3.1 m long, with a load on the flatbed
function threeWheeler(b, { paint = '#3d7ab0', load = null, rnd } = {}) {
  const wheel = (x, z) => { const g = new THREE.CylinderGeometry(0.25, 0.25, 0.16, 14).rotateZ(Math.PI / 2); b.mesh(g, 'paint#141416', new THREE.Matrix4().makeTranslation(x, 0.25, z)); const h = new THREE.CylinderGeometry(0.1, 0.1, 0.18, 10).rotateZ(Math.PI / 2); b.mesh(h, 'metal#c8c8c8', new THREE.Matrix4().makeTranslation(x, 0.25, z)); g.dispose(); h.dispose(); };
  wheel(0, -1.3); wheel(-0.62, 0.95); wheel(0.62, 0.95);
  const P = `paint${paint}`;
  // rounded nose and cab
  b.quad(V(-0.5, 0.35, -1.55), V(0.5, 0.35, -1.55), V(0.58, 1.0, -1.42), V(-0.58, 1.0, -1.42), P, { double: true });
  b.box(-0.62, 0.35, -1.42, 0.62, 1.0, -0.2, P, { bottom: true });
  b.quad(V(0.56, 1.0, -1.42), V(-0.56, 1.0, -1.42), V(-0.52, 1.55, -1.2), V(0.52, 1.55, -1.2), { l: 'glass', c: '#9ab0bc' }, { double: true });
  b.box(-0.6, 1.0, -1.2, 0.6, 1.55, -0.2, P);
  for (const s of [-1, 1]) b.quad(V(s * 0.605, 1.05, -1.1), V(s * 0.605, 1.05, -0.35), V(s * 0.605, 1.48, -0.35), V(s * 0.605, 1.48, -1.1), { l: 'glass', c: '#8aa4b4' }, { double: true });
  b.gable(0, 1.55, -0.72, 1.24, 1.05, 0.14, P, { over: 0.03, ridge: false });
  for (const s of [-1, 1]) b.dome(s * 0.34, 0.78, -1.52, 0.09, { l: 'glass', c: '#fff4d0', glow: 1.6 }, { seg: 8, steps: 2 });
  // flatbed
  b.box(-0.72, 0.46, -0.1, 0.72, 0.56, 1.5, P, { bottom: true });
  for (const s of [-1, 1]) b.box(s * 0.72 - 0.04, 0.56, -0.1, s * 0.72 + 0.04, 0.92, 1.5, P);
  b.box(-0.72, 0.56, 1.46, 0.72, 0.92, 1.52, P);
  b.box(-0.3, 0.55, 1.5, 0.3, 0.66, 1.56, { l: 'paint', c: '#c42a20', glow: 1.0 });
  if (load) {
    for (let k = 0; k < 90; k++) b.dome((rnd() - 0.5) * 1.2, 0.62 + rnd() * 0.3 * (k / 90) + (k > 60 ? 0.2 : 0), 0.05 + rnd() * 1.3, 0.085, `paint${load[(rnd() * load.length) | 0]}`, { seg: 5, steps: 2 });
  }
}
// a small sitting cat, for walls and doorsteps
function cat(b, x, y, z, colour = '#c9893a', ry = 0) {
  const coat = { '#c9893a': 'gingercat', '#e8e4dc': 'whitecat', '#3a3432': 'blackcat' }[colour] || 'tabbycat';
  // (dozens along the walls, a quarter of a metre long: the lighter model)
  figure(b, 'cat', { coat, x, y, z, ry, detail: 2 });
}
// painted wall shrine with a little roof and flowers (no likeness: a plain cross and lamp)
function shrine(b, soup, rnd, { wall = 'plaster#e9ded0', niche = 'mosaic#7ab0c8', roof = 'tile#c4704a' } = {}) {
  b.box(-0.55, -0.8, -0.3, 0.55, 1.7, 0.3, wall);
  b.quad(V(-0.3, 0.85, 0.31), V(0.3, 0.85, 0.31), V(0.3, 1.52, 0.31), V(-0.3, 1.52, 0.31), niche);
  b.box(-0.025, 0.95, 0.32, 0.025, 1.4, 0.35, 'paint#8a6a2a').box(-0.12, 1.2, 0.32, 0.12, 1.25, 0.35, 'paint#8a6a2a');
  b.gable(0, 1.7, 0, 1.2, 0.6, 0.35, roof, { over: 0.1, wall });
  b.box(-0.42, 0.72, 0.3, 0.42, 0.8, 0.52, 'stone#d0c8b8');
  b.cyl(0.22, 0.8, 0.41, 0.04, 0.04, 0.14, { l: 'glass', c: '#ffb050', glow: 2 }, { seg: 7 });
  for (let i = 0; i < 4; i++) cross(soup, LEAF.flower, -0.3 + i * 0.13, 0.42, 0.22, 0.24, col(i % 2 ? '#ff5a4a' : '#fff0d0'), { y: 0.78, n: 2 });
}

// board maker bound to a kit
const board = (kit, { bg = '#f4ead2', fg = '#1f3a5a', w = 2.6, h = 0.5, size = 0.28, border, lit = 0.3 } = {}) => (text, opt = {}) =>
  kit.sign({ w: opt.w || w, h, lines: [{ t: text, size, font: kit.fonts.serif }], bg: opt.bg || bg, fg: opt.fg || fg, border: border === false ? null : opt.fg || fg, lit, wear: 0.7 });

/* =====================================================================================
   COSTIERA AMALFITANA, June: driving west from Amalfi to Positano with the sea on the left.
   ===================================================================================== */
const AM_H = (s) => 5.2 + 27 * smooth(620, 1500, s) + 4.5 * Math.sin(s / 290) * smooth(900, 1500, s) * (1 - smooth(5100, 5500, s)) + 13 * smooth(3900, 4700, s) - 9 * smooth(5100, 5600, s);
const AM_FURORE = 1760;
const amTownL = (s, a, ry) => (a < 12 ? ry - 0.3 : a < 15 ? lerp(ry - 0.3, 1.0, (a - 12) / 3) : a < 34 + 5 * noise(s / 40, 1) ? 0.9 - (a - 15) * 0.03 : -4);
const amTownR = (s, a, ry) => (a < 30 ? ry - 0.3 : ry - 0.3 + smooth(30, 80, a) * 22 + smooth(55, 260, a) * (55 + 110 * ridged(s / 170, a / 150)));
const amSeaL = (s, a, ry) => {
  if (a < 5.5) return ry - 0.3;
  const k = smooth(5.5, 17 + 10 * noise(s / 37, 3), a);
  return lerp(ry - 0.3, -4.5, Math.pow(k, 0.75)) + 3 * fbm(s / 9, a / 7) * Math.sin(Math.PI * k);
};
const amCliffR = (s, a, ry) => {
  if (a < 5) return ry - 0.3;
  const up = smooth(6, 12 + 6 * noise(s / 31, 9), a);
  return ry - 0.3 + up * (9 + 11 * noise(s / 53, 2)) + Math.max(0, a - 14) * 0.55 + smooth(14, 70, a) * 30 * ridged(s / 120, a / 90) + 2.2 * fbm(s / 8, a / 6) * up + smooth(110, 300, a) * 60 * ridged(s / 210 + 3, a / 170);
};
const amTerraces = (s, a, ry) => {
  if (a < 7) return ry - 0.3;
  const u = (a - 7) / 8.5, i = Math.min(12, Math.floor(u)), k = smooth(0.8, 1, u - i);
  return ry - 0.4 + 2.5 * (i + (i < 12 ? k : 0)) + Math.max(0, a - 112) * 0.6 + smooth(100, 250, a) * 60 * ridged(s / 190, a / 140);
};
const amVillageL = (s, a, ry) => (a < 7 ? ry - 0.3 : lerp(ry - 0.3, -4.5, smooth(7, 52 + 12 * noise(s / 80, 4), a)));
const amVillageR = (s, a, ry) => ry - 0.3 + smooth(7, 62, a) * 46 + Math.max(0, a - 58) * 0.6 + smooth(90, 240, a) * 60 * ridged(s / 160, a / 130);
const amBeachL = (s, a, ry) => (a < 7 ? ry - 0.3 : a < 92 ? lerp(ry - 0.3, 2.2, Math.pow(smooth(5, 92, a), 0.62)) : a < 116 ? 2.2 - (a - 92) * 0.04 : lerp(1.2, -4.5, smooth(116, 130, a)));
const amFuroreSide = (base, side) => (s, a, ry, level, sd) => {
  const k = smooth(30, 12, Math.abs(s - AM_FURORE) + 3 * fbm(a / 17, side));
  const y = base(s, a, ry, level, sd);
  if (k <= 0) return y;
  const bed = side < 0 ? (a < 24 ? 0.55 : -3) : a < 30 ? -0.6 + Math.max(0, a - 12) * 0.05 : (a - 30) * 0.9;
  return lerp(y, Math.min(y, bed), k);
};

const AM_PASTEL = ['#f6efe0', '#f3d9b4', '#eec274', '#e8a688', '#d9735a', '#f4e3c0', '#f9f6ee', '#e9b9a4', '#cf8a6a', '#f2cf8e'];

function lemonTree(b, soup, rnd, { h = 2.9, lite = false } = {}) {
  b.cyl(0, -0.3, 0, 0.1, 0.07, h * 0.45, 'bark#8a7a62', { seg: 6 });
  mass(soup, rnd, { y: h * 0.68, rx: h * 0.46, ry: h * 0.36, rz: h * 0.46, n: lite ? 8 : 26, size: h * (lite ? 0.55 : 0.36), cell: LEAF.citrus, colours: ['#3f6a22', '#4e7d28', '#629030'] });
  if (!lite) for (let i = 0; i < 26; i++) {
    const a = i * 2.4, y = h * (0.45 + rnd() * 0.4), r = h * 0.4 * (0.7 + rnd() * 0.4);
    b.dome(Math.cos(a) * r, y, Math.sin(a) * r, 0.075, { l: 'paint', c: '#f7d21e', glow: 0.04 }, { seg: 5, steps: 2, h: 0.1 });
  }
}
// pergola di limoni: chestnut poles, a flat roof of branches, black shade net, lemons hanging under it
function lemonPergola(b, soup, rnd, far = false) {
  for (const x of [-3, -1, 1, 3]) for (const z of [-2, 2]) b.cyl(x, -2.2, z, 0.075, 0.06, 4.8, 'wood#7a6248', { seg: 6 });
  for (const z of [-2, 0, 2]) b.beam(V(-3.4, 2.55, z), V(3.4, 2.55, z), 0.09, 'wood#6a5440');
  for (const x of [-3, -1, 1, 3]) b.beam(V(x, 2.62, -2.4), V(x, 2.62, 2.4), 0.08, 'wood#6a5440');
  // from a distance: the same roof of leaves in fewer, bigger pieces, without single lemons
  for (let i = 0; i < (far ? 16 : 46); i++) {
    const x = -3.2 + rnd() * 6.4, z = -2.2 + rnd() * 4.4;
    card(soup, LEAF.citrus, V(x, 2.66 + rnd() * 0.3, z), far ? 2.4 : 1.4, far ? 2.4 : 1.4, col(i % 3 ? '#3f6a24' : '#56862c'), V(x, 1.6, z), rnd() * TAU, -1.35 + rnd() * 0.4);
  }
  for (let i = 0; i < 16; i++) card(soup, LEAF.citrus, V(-3.2 + i * 0.42, 2.35 - rnd() * 0.25, 2.25), 0.8, 0.8, col('#4a7826'), V(0, 3.2, 0), rnd() - 0.5);
  for (let i = 0; i < (far ? 0 : 28); i++) {
    const x = -3 + rnd() * 6, z = -2 + rnd() * 4.3, y = 1.9 + rnd() * 0.5;
    b.dome(x, y, z, 0.085, { l: 'paint', c: '#f7d21e', glow: 0.05 }, { seg: 5, steps: 2, h: 0.12 });
    b.lathe(x, y, z, [[0.001, -0.08], [0.085, 0]], 'paint#eec318', { seg: 5 });
  }
}
function agave(b, rnd) {
  for (let i = 0; i < 22; i++) {
    const a = i * 2.4, lift = 0.25 + (i / 22) * 1.15, len = 0.9 + rnd() * 0.45, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x);
    const tip = d.clone().multiplyScalar(len * Math.cos(lift * 0.9)).setY(0.15 + len * Math.sin(lift * 0.9));
    const mid = tip.clone().multiplyScalar(0.55).add(V(0, -0.02, 0));
    const c = i % 2 ? 'leaf#7e9a72' : 'leaf#92ac84';
    b.blade(V(0, 0.08, 0), mid.clone().addScaledVector(s, 0.14), tip, c).blade(V(0, 0.08, 0), tip, mid.clone().addScaledVector(s, -0.14), c);
  }
}
function opuntia(b, rnd) {
  const pad = (p, r, ry, roll) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    b.mesh(g, 'leaf#6f9a48', new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, roll)), V(r, r * 1.3, r * 0.2)));
    g.dispose();
  };
  for (let k = 0; k < 3; k++) {
    let p = V((rnd() - 0.5) * 0.9, 0.25, (rnd() - 0.5) * 0.9), ry = rnd() * TAU;
    for (let i = 0; i < 3; i++) {
      const r = 0.34 - i * 0.05, roll = (rnd() - 0.5) * 0.9;
      pad(p, r, ry, roll);
      if (i === 2) for (let q = -1; q <= 1; q++) b.dome(p.x + q * 0.11, p.y + r * 1.25, p.z, 0.05, 'paint#d8702c', { seg: 6, steps: 2 });
      p = p.clone().add(V(-Math.sin(roll) * r * 1.9, Math.cos(roll) * r * 2.0, (rnd() - 0.5) * 0.1));
      ry += rnd() - 0.5;
    }
  }
}
// a tumble of bougainvillea over a wall: origin at the top edge, front +z
function tumble(soup, rnd, { w = 3, drop = 1.8, colours = ['#d21f7a', '#e83a92', '#b81a86'], n = 70 } = {}) {
  for (let i = 0; i < n; i++) {
    const u = rnd() - 0.5, x = u * w, y = 0.45 - rnd() * rnd() * drop * (1 - Math.abs(u)) - rnd() * 0.2, z = 0.1 + rnd() * 0.45;
    const leaf = i % 6 === 0;
    card(soup, leaf ? LEAF.broad : LEAF.bract, V(x, y, z), 0.72, 0.72, col(leaf ? '#3c6424' : colours[i % colours.length]), V(x, y - 0.6, -0.6), rnd() - 0.5, -0.3 + rnd() * 0.5, rnd() * 6);
  }
}
// majolica-domed church with its bell tower (Praiano, Positano)
function amDomeChurch(b, soup, rnd, { wall = '#efe0c0', tiles = ['#e8b62c', '#3f7f46', '#e8b62c', '#2c5c9c', '#f0e8d0'] } = {}) {
  const W = `plaster${wall}`, white = 'plaster#f6f1e6';
  b.box(-9, -8, -12, 9, 0.6, 9, 'rubble#c0b4a0');
  b.facade({ x0: -7, x1: 7, y0: 0.6, z: 6, floors: 1, fh: 7.4, bays: 3, wall: W, win: 'door#6a4a30', ww: 0.42, wh: 0.56, frame: 'stone#f0eadc', door: 1, doorFill: 'door#5a3a24', cornice: false });
  for (const x of [-6.8, -2.45, 2.45, 6.8]) b.box(x - 0.28, 0.6, 6, x + 0.28, 8, 6.22, white);
  b.box(-7.3, 8, 5.6, 7.3, 8.55, 6.4, white);
  b.tri(V(-5.2, 8.55, 6.05), V(5.2, 8.55, 6.05), V(0, 11.4, 6.05), W);
  b.beam(V(-5.4, 8.6, 6.2), V(0, 11.55, 6.2), 0.3, white).beam(V(0, 11.55, 6.2), V(5.4, 8.6, 6.2), 0.3, white);
  b.cyl(0, 9.0, 6.1, 0.6, 0.6, 0.1, 'archwindow', { seg: 12 });
  b.box(-0.07, 11.5, 6.1, 0.07, 12.9, 6.24, 'metal#4a4a4a').box(-0.45, 12.3, 6.1, 0.45, 12.44, 6.24, 'metal#4a4a4a');
  for (const s of [-1, 1]) b.quad(V(s * 7, 0.6, s * 6), V(s * 7, 0.6, -s * 9), V(s * 7, 8, -s * 9), V(s * 7, 8, s * 6), W);
  b.quad(V(7, 0.6, -9), V(-7, 0.6, -9), V(-7, 8, -9), V(7, 8, -9), W);
  b.gable(0, 8, -1.5, 14, 14, 1.6, 'tile#cf8458', { over: 0.3, wall: W, ridge: false });
  b.cyl(0, 8.6, -3.6, 4.7, 4.7, 3.4, W, { seg: 16 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; b.at(Math.sin(a) * 4.74, 0, -3.6 + Math.cos(a) * 4.74, a, () => b.opening(-0.55, 9.3, 0.55, 11.2, 0.06, 'archwindow', { wall: W, frame: white, depth: 0.12 })); }
  b.cyl(0, 12, -3.6, 5.0, 5.0, 0.45, white, { seg: 24 });
  tiledDome(b, 0, 12.45, -3.6, 4.75, 5.1, tiles, { seg: 36, steps: 10 });
  b.cyl(0, 17.4, -3.6, 0.8, 0.8, 1.5, white, { seg: 10 });
  tiledDome(b, 0, 18.9, -3.6, 0.95, 1.0, tiles, { seg: 12, steps: 4 });
  b.box(-0.05, 19.8, -3.65, 0.05, 20.9, -3.55, 'metal#8a7a3a').box(-0.32, 20.4, -3.65, 0.32, 20.5, -3.55, 'metal#8a7a3a');
  // bell tower
  const x = 10.8;
  b.box(x - 2.2, -6, -0.4, x + 2.2, 10, 4, W);
  for (const y of [5, 10]) b.box(x - 2.4, y, -0.6, x + 2.4, y + 0.35, 4.2, white);
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.at(x, 0, 1.8, ry, () => {
    archWall(b, { x0: -1.1, x1: 1.1, z0: 1.75, z1: 2.15, h: 14.4, top: 15, mat: W });
    for (const s of [-1, 1]) b.box(s * 2.2 - (s > 0 ? 1.1 : 0), 10.35, 1.75, s * 2.2 + (s < 0 ? 1.1 : 0), 15, 2.15, W);
    b.lathe(0, 12.6, 1.4, [[0.6, 0], [0.45, 0.3], [0.34, 0.85], [0.001, 1.0]], 'metal#5a4a30', { seg: 10 });
  });
  b.box(x - 2.5, 15, -0.7, x + 2.5, 15.4, 4.3, white);
  tiledDome(b, x, 15.4, 1.8, 2.1, 2.3, tiles, { seg: 20, steps: 7 });
  for (const s of [-1, 1]) cross(soup, LEAF.flower, x + s * 1.2, 4.6, 1.4, 1.1, col('#d83a6a'), { y: 0, n: 2 });
}
// the cathedral of Sant'Andrea: a great stair, a striped arcade, a gilded mosaic gable and the
// Arab-Norman bell tower with majolica turrets
function amDuomo(b) {
  const white = 'stone#efe7d6', dark = 'stone#3c3631', gold = { l: 'mosaic', c: '#e8b85a', rough: 0.3, metal: 0.45, glow: 0.12 };
  const H = 8.4, steps = 30;
  for (let i = 0; i < steps; i++) b.box(-9.5, -1.5, 3 + (i * 10) / steps, 9.5, H - (i * H) / steps, 3 + ((i + 1) * 10) / steps, i % 2 ? 'stone#cfc6b4' : 'stone#d8d0bf');
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) b.box(s * 9.7 - 0.35, -1.5, 3 + i, s * 9.7 + 0.35, H + 1 - i * 0.84, 4 + i, 'rubble#d8ccb4');
  b.box(-12.5, -3, -16, 12.5, H, 3, 'rubble#cbbfa6');
  // the pointed arches of the atrium, voussoirs black and white
  const arches = 5, bw = 4;
  for (let i = 0; i <= arches; i++) {
    const x = -10 + i * bw;
    b.cyl(x, H, 2.4, 0.27, 0.23, 3.2, 'marble', { seg: 10 });
    b.box(x - 0.38, H + 3.2, 2.05, x + 0.38, H + 3.55, 2.75, white);
  }
  for (let i = 0; i < arches; i++) {
    const x0 = -10 + i * bw + 0.25, x1 = x0 + bw - 0.5, cx = (x0 + x1) / 2, base = H + 3.55, rise = 2.5, n = 12;
    const pt = (t) => { const u = Math.abs(t * 2 - 1); return V(x0 + (x1 - x0) * t, base + rise * (1 - Math.pow(u, 1.7)), 2.6); };
    for (let k = 0; k < n; k++) {
      const p = pt(k / n), q = pt((k + 1) / n), m = k % 2 ? dark : white;
      const up = (v, d) => V(v.x + (v.x - cx) * 0.14 * d, v.y + 0.55 * d, v.z);
      b.quad(p, q, up(q, 1), up(p, 1), m);
      b.quad(V(p.x, p.y, 2.0), V(q.x, q.y, 2.0), q, p, m);
      b.quad(up(p, 1), up(q, 1), V(up(q, 1).x, H + 7.2, 2.6), V(up(p, 1).x, H + 7.2, 2.6), (k + i) % 3 ? white : 'stone#d8c9a8');
    }
    b.opening(cx - 1.1, H, cx + 1.1, H + 3.4, -1.4, i === 2 ? 'door#6a4a2a' : 'archwindow', { wall: white, frame: dark, depth: 0.1, sill: false });
  }
  b.quad(V(-10, H, -1.45), V(10, H, -1.45), V(10, H + 7.2, -1.45), V(-10, H + 7.2, -1.45), 'stone#e6dcc6');
  for (let k = 0; k < 4; k++) b.box(-10.3, H + 7.2 + k * 0.28, -2, 10.3, H + 7.34 + k * 0.28, 2.75 + (k === 3 ? 0.15 : 0), k % 2 ? dark : white);
  // upper front with three windows and the golden gable
  b.facade({ x0: -8, x1: 8, y0: H + 8.32, z: 1.6, floors: 1, fh: 4, bays: 5, wall: white, win: 'archwindow', ww: 0.4, wh: 0.72, frame: dark, cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * 8, H + 8.3, s > 0 ? 1.6 : -10), V(s * 8, H + 8.3, s > 0 ? -10 : 1.6), V(s * 8, H + 12.3, s > 0 ? -10 : 1.6), V(s * 8, H + 12.3, s > 0 ? 1.6 : -10), white);
  b.box(-8.4, H + 12.32, -10, 8.4, H + 12.8, 2, white);
  b.tri(V(-8, H + 12.8, 1.7), V(8, H + 12.8, 1.7), V(0, H + 18.4, 1.7), gold);
  b.beam(V(-8.3, H + 12.9, 1.85), V(0, H + 18.6, 1.85), 0.42, white).beam(V(0, H + 18.6, 1.85), V(8.3, H + 12.9, 1.85), 0.42, white);
  for (let x = -5; x <= 5; x += 2.5) b.box(x - 0.34, H + 13, 1.72, x + 0.34, H + 13.9 + (x === 0 ? 1.4 : 0) - Math.abs(x) * 0.1, 1.78, 'mosaic#3a5a9a');
  b.box(-0.08, H + 18.6, 1.7, 0.08, H + 20.4, 1.86, 'metal#c8a850').box(-0.55, H + 19.6, 1.7, 0.55, H + 19.76, 1.86, 'metal#c8a850');
  b.gable(0, H + 12.8, -5, 10, 16.4, 4.6, 'tile#b86a44', { over: 0.3, ridge: false });
  // the flanks, seen as one comes along the road: the nave wall with its windows and cornice, and
  // vaulted shop doors in the retaining wall under the parvis
  for (const s of [-1, 1]) {
    b.at(s * 8.02, 0, -8.7, s * Math.PI / 2, () => {
      b.facade({ x0: -7.2, x1: 7.2, y0: H, z: 0, floors: 1, fh: 8.3, bays: 4, wall: 'plaster#ecd9b8', win: 'archwindow', ww: 0.34, wh: 0.5, frame: white, cornice: false });
      for (let x = -7.2; x <= 7.25; x += 3.6) b.box(x - 0.28, H, -0.05, x + 0.28, H + 8.3, 0.28, white);
      b.box(-7.4, H + 8.2, -0.2, 7.4, H + 8.55, 0.45, white, { bottom: true });
    });
    b.box(s * 4.2 - 3.8, H + 8.3, -16, s * 4.2 + 3.8, H + 12.3, -10, 'plaster#ecd9b8');
    b.at(s * 12.52, 0, -6.5, s * Math.PI / 2, () => {
      for (const [i, x] of [-6, -2, 2, 6].entries()) {
        b.opening(x - 1.25, 0.2, x + 1.25, 3.4, 0.03, i % 2 ? 'window' : 'door#4a3424', { wall: 'rubble#cbbfa6', frame: white, depth: 0.12, sill: false });
        for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI, c = ((k + 1) / 8) * Math.PI; b.beam(V(x + Math.cos(a) * 1.3, 3.4 + Math.sin(a) * 0.9, 0.1), V(x + Math.cos(c) * 1.3, 3.4 + Math.sin(c) * 0.9, 0.1), 0.22, white); }
        b.box(x - 0.55, 4.9, 0, x + 0.55, 6.6, 0.1, 'shutters#3f6a52').box(x - 0.75, 4.72, 0, x + 0.75, 4.9, 0.3, white, { bottom: true });
      }
      b.box(-9.5, H - 0.2, -0.1, 9.5, H + 0.12, 0.4, white, { bottom: true });
      b.railing(V(-9.3, H + 0.12, 0.2), V(9.3, H + 0.12, 0.2), 1.05, 'metal#2c3034', { gap: 0.28 });
    });
  }
  // bell tower to the left
  const x = -15, brick = 'brick#c99a78';
  b.box(x - 3.3, -3, -5.3, x + 3.3, H + 14, 1.3, brick);
  for (const y of [H + 3, H + 8.6, H + 14]) b.box(x - 3.5, y, -5.5, x + 3.5, y + 0.4, 1.5, white);
  for (const y of [H + 4.2, H + 9.8]) for (const ry of [0, Math.PI / 2, -Math.PI / 2]) b.at(x, 0, -2, ry, () => { for (const o of [-1.3, 1.3]) b.opening(o - 0.7, y, o + 0.7, y + 3, 3.35, 'archwindow', { wall: brick, frame: white, depth: 0.1 }); });
  const turret = (tx, tz, r, h, y) => {
    b.cyl(tx, y, tz, r, r, h, 'brick#d8b090', { seg: 14 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, c = ((i + 2) / 9) * TAU; b.beam(V(tx + Math.sin(a) * r, y + 0.2, tz + Math.cos(a) * r), V(tx + Math.sin((a + c) / 2) * r * 1.02, y + h * 0.82, tz + Math.cos((a + c) / 2) * r * 1.02), 0.11, white).beam(V(tx + Math.sin(c) * r, y + 0.2, tz + Math.cos(c) * r), V(tx + Math.sin((a + c) / 2) * r * 1.02, y + h * 0.82, tz + Math.cos((a + c) / 2) * r * 1.02), 0.11, dark); }
    b.cyl(tx, y + h, tz, r * 1.1, r * 1.1, 0.25, white, { seg: 14 });
    tiledDome(b, tx, y + h + 0.25, tz, r, r * 1.15, ['#e0b030', '#2f7a4a', '#e0b030', '#f0e8d0'], { seg: 16, steps: 6 });
  };
  turret(x, -2, 2.3, 4.6, H + 14.4);
  for (const [dx, dz] of [[-2.5, -2.5], [2.5, -2.5], [-2.5, 2.5], [2.5, 2.5]]) turret(x + dx, -2 + dz, 0.85, 2.6, H + 14.4);
}
function amTower(b) {
  b.cyl(0, -12, 0, 5.6, 5.0, 14, 'rubble#b8a88c', { seg: 16 });
  b.cyl(0, 2, 0, 5.0, 4.6, 8.4, 'rubble#c4b498', { seg: 16 });
  b.cyl(0, 10.4, 0, 4.9, 4.9, 0.5, 'stone#b0a088', { seg: 16 });
  for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.at(Math.sin(a) * 4.55, 10.9, Math.cos(a) * 4.55, a, () => b.box(-0.55, 0, -0.3, 0.55, 1.15, 0.3, 'rubble#c4b498')); }
  for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; b.at(Math.sin(a) * 4.82, 0, Math.cos(a) * 4.82, a, () => b.box(-0.28, 6 + (i % 2), -0.1, 0.28, 7.1 + (i % 2), 0.08, 'paint#2a241e')); }
}
// painted ceramic shop: the plates of Vietri hung all over the front, big jars at the door
function amCeramics(b, soup, rnd, sign) {
  b.box(-4.2, -3, -3, 4.2, 0.2, 0.2, 'rubble#c0b4a0');
  b.facade({ x0: -4, x1: 4, y0: 0.2, z: 0, floors: 2, fh: 2.9, bays: 3, wall: 'plaster#f6efdc', win: 'shutters#2f6a8a', ww: 0.4, wh: 0.55, frame: 'stone#e4d8c0', door: 1, doorFill: 'shop' });
  for (const s of [-1, 1]) b.quad(V(s * 4, 0.2, s > 0 ? 0 : -4), V(s * 4, 0.2, s > 0 ? -4 : 0), V(s * 4, 6, s > 0 ? -4 : 0), V(s * 4, 6, s > 0 ? 0 : -4), 'plaster#f6efdc');
  b.gable(0, 6, -2, 8, 4, 1.1, 'tile#cf8458', { over: 0.35, wall: 'plaster#f6efdc' });
  b.sign(sign, 0, 2.98, 0.14, { width: 4.2 });
  const glaze = ['#1f5fa8', '#e8b420', '#2f8a5a', '#d8502c', '#f4f0e4'];
  for (const sx of [-1, 1]) for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
    const x = sx * (1.55 + i * 0.72), y = 0.85 + j * 0.62, R = 0.27;
    b.at(x, y, 0.08, 0, () => {
      b.mesh(new THREE.CircleGeometry(R, 14), { l: 'paint', c: '#f6f2e6', rough: 0.2 });
      b.mesh(new THREE.RingGeometry(R * 0.66, R * 0.86, 14).translate(0, 0, 0.005), { l: 'paint', c: glaze[(i + j * 2 + (sx > 0 ? 1 : 0)) % 4], rough: 0.2 });
      b.mesh(new THREE.CircleGeometry(R * 0.4, 8).translate(0, 0, 0.008), { l: 'paint', c: glaze[(i * 2 + j + 1) % 4], rough: 0.2 });
    });
  }
  for (const [x, k] of [[-1.1, 0], [1.1, 1], [-3.6, 2], [3.6, 3], [-2.9, 4]]) {
    b.lathe(x, 0.2, 0.55, [[0.18, 0], [0.34, 0.3], [0.3, 0.6], [0.14, 0.78], [0.18, 0.9]], { l: 'paint', c: glaze[k % 5], rough: 0.2 }, { seg: 12 });
    b.lathe(x, 0.48, 0.55, [[0.345, 0], [0.33, 0.16]], { l: 'paint', c: glaze[(k + 2) % 5], rough: 0.2 }, { seg: 12 });
    mass(soup, rnd, { x, y: 1.2, z: 0.55, rx: 0.3, ry: 0.28, rz: 0.25, n: 8, size: 0.34, cell: k % 2 ? LEAF.flower : LEAF.herb, colours: k % 2 ? ['#e8402c'] : ['#4a7a2a'] });
  }
}
// linen dresses and hand-made sandals hung out, the Positano trade
function amBoutique(b, rnd, sign) {
  b.box(-4, -3, -3.4, 4, 0.2, 0.2, 'rubble#c8bca6');
  b.facade({ x0: -3.8, x1: 3.8, y0: 0.2, z: 0, floors: 2, fh: 2.9, bays: 3, wall: 'plaster#f4a98a', win: 'shutters#f2ead8', ww: 0.4, wh: 0.55, frame: 'plaster#fbf4e6', door: 1, doorFill: 'shop', shop: true });
  b.box(-3.8, 0.2, -3.2, 3.8, 6, -0.3, 'plaster#f4a98a');
  b.sign(sign, 0, 3.0, 0.14, { width: 4 });
  const cloth = ['#ffffff', '#f6c8cc', '#bcd8ec', '#f6e2a4', '#ffffff', '#cfe6c4', '#f0a890'];
  b.beam(V(-3.7, 2.45, 0.8), V(-0.9, 2.45, 0.8), 0.04, 'metal#5a5a5a').beam(V(0.9, 2.45, 0.8), V(3.7, 2.45, 0.8), 0.04, 'metal#5a5a5a');
  for (let i = 0; i < 10; i++) {
    const x = i < 5 ? -3.45 + i * 0.58 : 1.15 + (i - 5) * 0.58, c = `fabric${cloth[(rnd() * cloth.length) | 0]}`, L = 0.9 + rnd() * 0.45;
    b.quad(V(x - 0.26, 2.38 - L, 0.8), V(x + 0.26, 2.38 - L, 0.8), V(x + 0.13, 2.0, 0.8), V(x - 0.13, 2.0, 0.8), c, { double: true });
    b.quad(V(x - 0.13, 2.0, 0.8), V(x + 0.13, 2.0, 0.8), V(x + 0.17, 2.34, 0.8), V(x - 0.17, 2.34, 0.8), c, { double: true });
    b.beam(V(x, 2.34, 0.8), V(x, 2.45, 0.8), 0.015, 'metal#5a5a5a');
  }
  b.box(-0.8, 0.2, 0.5, 0.8, 0.8, 1.0, 'wood#9a7450');
  for (let i = 0; i < 12; i++) { const x = -0.65 + (i % 6) * 0.26, z = 0.62 + Math.floor(i / 6) * 0.25; b.box(x - 0.07, 0.8, z - 0.1, x + 0.07, 0.84, z + 0.1, `wood${['#a8744a', '#8a5a34', '#c9a06a'][i % 3]}`); b.beam(V(x - 0.06, 0.85, z), V(x + 0.06, 0.85, z), 0.02, `paint${cloth[i % 7]}`); }
}
function fountain(b, soup, rnd) {
  b.cyl(0, -0.3, 0, 2.3, 2.3, 0.95, 'stone#cfc4b0', { seg: 8 });
  b.cyl(0, 0.56, 0, 2.05, 2.05, 0.1, { l: 'glass', c: '#5aa8b8', rough: 0.05 }, { seg: 8 });
  b.lathe(0, 0.6, 0, [[0.34, 0], [0.22, 0.5], [0.3, 0.9], [0.9, 1.05], [0.95, 1.2]], 'marble', { seg: 12 });
  b.lathe(0, 1.8, 0, [[0.18, 0], [0.12, 0.5], [0.5, 0.65], [0.52, 0.75]], 'marble', { seg: 12 });
  b.dome(0, 2.55, 0, 0.18, 'marble', { seg: 8, steps: 3 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.quad(V(Math.sin(a - 0.39) * 2.32, -0.1, Math.cos(a - 0.39) * 2.32), V(Math.sin(a + 0.39) * 2.32, -0.1, Math.cos(a + 0.39) * 2.32), V(Math.sin(a + 0.39) * 2.32, 0.5, Math.cos(a + 0.39) * 2.32), V(Math.sin(a - 0.39) * 2.32, 0.5, Math.cos(a - 0.39) * 2.32), 'mosaic#9ac4d8'); }
}
// a stone stair climbing between houses
function alley(b, soup, rnd) {
  b.box(-1.4, -4, -0.3, 1.4, 0.05, 0.3, 'stone#b8ac98');
  for (let i = 0; i < 26; i++) b.box(-1.3, -4, -0.3 - (i + 1) * 0.42, 1.3, 0.2 + i * 0.27, -0.3 - i * 0.42, i % 2 ? 'stone#b4a894' : 'stone#c4b8a4');
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) b.box(s * 1.45 - 0.2, -4, -0.3 - (i + 1) * 1.82, s * 1.45 + 0.2, 1.4 + i * 1.17, -0.3 - i * 1.82, 'plaster#f4ecdc');
    pot(b, s * 0.95, -0.1, { y: 0.05 });
    mass(soup, rnd, { x: s * 0.95, y: 0.7, z: -0.1, rx: 0.3, ry: 0.3, rz: 0.3, n: 9, size: 0.34, cell: LEAF.flower, colours: ['#e8342c', '#f06a9a'] });
  }
  for (let i = 0; i < 20; i++) card(soup, LEAF.bract, V(-1.6 + rnd() * 0.5, 2.8 + rnd() * 1.2, -2 - rnd() * 3), 0.9, 0.9, col('#d8247c'), V(0, 2, -3), rnd() * TAU, rnd() - 0.5);
}

function amInit(assets, kit) {
  const T = toolbox(assets, kit, 101, 'am');
  const P = T.parts, R = kit.rng(11);
  const boardIt = board(kit, { bg: '#f6efdc', fg: '#1f4a7a' });
  const signs = {
    cer: boardIt('CERAMICHE DIPINTE A MANO', { w: 3.2 }), lim: boardIt('LIMONCELLO ARTIGIANALE', { bg: '#f7d648', fg: '#244a22', w: 2.8 }),
    gel: boardIt('GELATERIA', { bg: '#fbe2e0', fg: '#8a2a3a' }), ali: boardIt('ALIMENTARI', { bg: '#2f5a3a', fg: '#f6efdc' }),
    tra: boardIt('TRATTORIA DEL PORTO', { bg: '#7a2a20', fg: '#f6e8c8', w: 3 }), moda: boardIt('SANDALI SU MISURA · LINO', { bg: '#ffffff', fg: '#b84a5a', w: 3.2 }),
    bar: boardIt('BAR · PASTICCERIA', { bg: '#1f3a5a', fg: '#f6efdc' }), tab: boardIt('TABACCHI', { bg: '#1c1c1e', fg: '#ffffff', w: 1.8 }),
  };

  // houses: four fronts, coloured per instance
  const walls = tintWall(), H = [
    { w: 6.4, d: 7, floors: 3, roof: 'flat', bays: 2, balcony: 1, win: 'shutters#3f6a52', shop: false, door: 0 },
    { w: 7.6, d: 7, floors: 2, roof: 'vault', bays: 3, balcony: 1, win: 'shutters#2f5f86', rise: 1.5 },
    { w: 5.6, d: 6.5, floors: 4, roof: 'flat', bays: 2, balcony: 2, win: 'shutters#7a4a30' },
    { w: 7, d: 7, floors: 3, roof: 'tile', bays: 3, balcony: -1, win: 'shutters#4a7a5a', rise: 1.3 },
  ];
  H.forEach((o, v) => T.make(`h${v}`, (b) => house(b, kit.rng(20 + v), { ...o, fh: 2.85, wall: walls, roofMat: v === 1 ? 'plaster#e8e2d4' : 'tile#cf8458', trim: 'plaster#fbf6ea', frame: 'stone#e8dfcc', base: 7 })));
  [{ w: 7, floors: 3, roof: 'flat' }, { w: 8, floors: 2, roof: 'tile' }, { w: 6, floors: 2, roof: 'flat' }].forEach((o, v) =>
    T.make(`f${v}`, (b) => farHouse(b, kit.rng(30 + v), { ...o, fh: 2.8, d: 6.5, win: 'shutters#4a6a68', base: 9 })));
  const shopNames = ['gel', 'ali', 'tra', 'bar'];
  shopNames.forEach((n, i) => T.make(`shop${i}`, (b) => house(b, kit.rng(40 + i), { w: 7.4, d: 6, floors: 3, roof: i % 2 ? 'flat' : 'tile', wall: `plaster${['#f2d49a', '#f6efe0', '#e8a688', '#f3e1c2'][i]}`, shop: true, sign: signs[n], awning: { c: ['#c8402a', '#2f6a4a', '#e8a420', '#2f5a8a'][i], out: 1.3 }, balcony: 2, roofMat: 'tile#cf8458', win: 'shutters#3f6a52', base: 4 })));

  // planting
  for (let i = 0; i < 3; i++) T.stone(`crag${i}`, (s, rnd) => { crag(s, rnd, 0, 0.4, 0, 2.4 + i * 0.7, 2.6 + i, 2, '#958870', { veg: 0.5, detail: 4 }); crag(s, rnd, 1.6, -0.6, 0.8, 1.4, 1.8, 1.3, '#877a63', { veg: 0.4, detail: 3 }); });
  T.green('lemon', (b, s) => lemonTree(b, s, kit.rng(51)), (b, s) => lemonTree(b, s, kit.rng(51), { lite: true }));
  T.green('pergola', (b, s) => lemonPergola(b, s, kit.rng(52)), (b, s) => lemonPergola(b, s, kit.rng(52), true));
  T.make('agave', (b) => agave(b, kit.rng(53)));
  T.make('fico', (b) => opuntia(b, kit.rng(54)));
  T.leaves('ginestra', (s, rnd) => { mass(s, rnd, { y: 0.5, rx: 0.75, ry: 0.55, rz: 0.75, n: 9, size: 0.75, cell: LEAF.needle, colours: ['#5a7a32'] }); mass(s, rnd, { y: 0.85, rx: 0.65, ry: 0.4, rz: 0.65, n: 9, size: 0.55, cell: LEAF.bract, colours: ['#f4c818', '#f8d832'] }); });
  T.leaves('bouga', (s, rnd) => tumble(s, rnd));
  T.leaves('ivy', (s, rnd) => tumble(s, rnd, { colours: ['#4a7028', '#5c8432'], w: 3.4, drop: 2.2 }));
  T.green('geran', (b, s) => {
    const rnd = kit.rng(71);
    for (const x of [-0.6, 0.6]) pot(b, x, 0, { r: 0.3, h: 0.5 });
    for (const x of [-0.6, 0.6]) { mass(s, rnd, { x, y: 0.72, rx: 0.34, ry: 0.28, rz: 0.34, n: 8, size: 0.4, cell: LEAF.herb, colours: ['#4a7a2a'] }); mass(s, rnd, { x, y: 0.88, rx: 0.3, ry: 0.22, rz: 0.3, n: 7, size: 0.34, cell: LEAF.flower, colours: ['#e8342c', '#f05a7a'] }); }
  });

  // furniture and boats
  T.make('umbO', (b) => { parasol(b, 0, 0, '#e8702a', { r: 1.15, alt: '#f6f0e0' }); for (const s of [-0.7, 0.7]) b.box(s - 0.3, 0.22, -0.2, s + 0.3, 0.3, 1.5, 'fabric#e8702a', { bottom: true }).box(s - 0.3, 0.3, -0.35, s + 0.3, 0.62, -0.2, 'fabric#f6f0e0'); });
  T.make('umbB', (b) => { parasol(b, 0, 0, '#1f5a9a', { r: 1.15, alt: '#f6f0e0' }); for (const s of [-0.7, 0.7]) b.box(s - 0.3, 0.22, -0.2, s + 0.3, 0.3, 1.5, 'fabric#2a6aa8', { bottom: true }).box(s - 0.3, 0.3, -0.35, s + 0.3, 0.62, -0.2, 'fabric#f6f0e0'); });
  T.make('gozzo0', (b) => gozzo(b, { band: '#1f6a9a' }));
  T.make('gozzo1', (b) => gozzo(b, { hull: '#2a5a8a', band: '#f2efe6', awning: '#f2efe6' }));
  T.make('yacht', (b) => sailboat(b, { len: 10 }));
  T.make('cafe', (b) => { bistro(b, 0, 0, { cloth: '#f4f0e4', chair: 'metal#2a5a8a' }); });
  T.make('umbC', (b) => parasol(b, 0, 0, '#f2e8d0', { r: 1.5, h: 2.5 }));
  T.make('lampost', (b) => lantern(b, 0, 0));
  T.make('bench', (b) => bench(b, 0, 0, 'paint#2f5a46'));

  // the lemon sellers' three-wheeler, also in traffic
  T.make('ape', (b) => threeWheeler(b, { paint: '#2f8a9a', load: ['#f7d21e', '#f2c414'], rnd: kit.rng(61) }));
  T.green('lemstall', (b, s) => {
    stall(b, kit.rng(62), { goods: ['#f7d21e', '#f6c814', '#e8d840', '#f08a1c'], cloth: '#f7d21e', stripe: '#f8f4e4', sign: signs.lim, size: 0.1 });
    for (let i = 0; i < 7; i++) { b.lathe(-0.9 + i * 0.3, 0.88, -0.6, [[0.06, 0], [0.065, 0.24], [0.022, 0.3], [0.022, 0.38]], { l: 'glass', c: '#f8e070', glow: 0.12 }, { seg: 8 }); }
    for (const x of [-1.2, 1.2]) for (let k = 0; k < 8; k++) b.dome(x + (k % 2) * 0.09, 1.95 - k * 0.11, 0.62, 0.075, 'paint#f7d21e', { seg: 6, steps: 2, h: 0.1 });
    mass(s, kit.rng(63), { x: -1.55, y: 0.55, z: 0.3, rx: 0.35, ry: 0.5, rz: 0.35, n: 12, size: 0.45, cell: LEAF.citrus, colours: ['#4a7826'] });
    pot(b, -1.55, 0.3, { r: 0.3, h: 0.4 });
  });
  T.green('ceramics', (b, s) => amCeramics(b, s, kit.rng(64), signs.cer));
  T.make('boutique', (b) => amBoutique(b, kit.rng(65), signs.moda));
  T.green('church', (b, s) => amDomeChurch(b, s, kit.rng(66)));
  T.green('church2', (b, s) => amDomeChurch(b, s, kit.rng(67), { wall: '#f6ead2', tiles: ['#e8c23a', '#2a6a9a', '#e8c23a', '#3f8a5a'] }));
  T.make('duomo', amDuomo);
  T.make('tower', amTower);
  T.green('shrine', (b, s) => shrine(b, s, kit.rng(68)));
  T.green('fountain', (b, s) => fountain(b, s, kit.rng(69)));
  T.green('alley', (b, s) => alley(b, s, kit.rng(70)));

  const TOWNS = new Set(['amalfi', 'praiano', 'positano']);
  const SHOPS = [0, 1, 2, 3];

  const populate = (f) => {
    const { s0 } = f, half = f.half;
    // parapet on the sea side, retaining wall on the mountain side
    along(f, (b, Q) => {
      const notTown = (s) => f.segmentAt(s).id !== 'furore';
      wallRun(b, Q, f, { d: -(half + 0.55), y0: -0.9, y1: 0.62, t: 0.34, mat: 'rubble#cfc2aa', cap: 'stone#e6ddca', when: notTown });
      for (let s = s0; s < s0 + 79; s += 8) if (notTown(s + 4)) { const r = f.roadY(s + 4); b.beam(Q(s + 1, -(half + 0.55), r + 0.95), Q(s + 7, -(half + 0.55), r + 0.95 + (f.roadY(s + 7) - f.roadY(s + 1))), 0.06, 'metal#2c4a5a'); for (let q = 1; q <= 7; q += 2) b.beam(Q(s + q, -(half + 0.55), f.roadY(s + q) + 0.62), Q(s + q, -(half + 0.55), f.roadY(s + q) + 0.95), 0.05, 'metal#2c4a5a'); }
      wallRun(b, Q, f, { d: half + 0.95, y0: -0.6, y1: 1.05, t: 0.5, mat: 'rubble#b9ac94', cap: 'stone#d0c6b0', when: (s) => !TOWNS.has(f.segmentAt(s).id) && f.segmentAt(s).id !== 'furore' && noise(s / 57, 4) > 0.3 });
    });
    grid(f, 11, 3, (s, i) => {
      const id = f.segmentAt(s).id;
      const walled = !TOWNS.has(id) && id !== 'furore' && noise(s / 57, 4) > 0.3;
      if (walled && hash(i * 3.7) < 0.45) f.put(hash(i * 9.1) < 0.6 ? 'am_bouga' : 'am_ivy', s, half + 0.7, { y: f.roadY(s) + 1.05, rot: -Math.PI / 2 + f.heading(s), scale: 0.6 + hash(i) * 0.6 });
    });
    // rock faces
    grid(f, 5.5, 1, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id === 'conca' || id === 'furore' || id === 'lemons') {
        const k = id === 'lemons' ? 0.45 : 1;
        if (id !== 'lemons' && hash(i * 1.9) < 0.8 && f.free(s, 10, 1)) f.put(`am_crag${i % 3}`, s, half + 5.5 + hash(i * 4.4) * 7, { sink: 2.2, rot: f.rnd() * 6, scale: [0.9, 0.8 + f.rnd() * 1.1, 0.9] });
        if (hash(i * 2.7) < 0.75 * k && f.free(s, -12, 1) && Math.abs(s - AM_FURORE) > 34) f.put(`am_crag${(i + 1) % 3}`, s + 2, -(half + 6 + hash(i * 5.2) * 9), { sink: 2.6, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 1.2 });
        if (hash(i * 6.1) < 0.3 * k && f.free(s, 30, 2)) f.put(`am_crag${(i + 2) % 3}`, s, half + 24 + hash(i * 8.8) * 40, { sink: 2, rot: f.rnd() * 6, scale: 2 + f.rnd() * 2 });
      }
    });
    // lemon terraces
    grid(f, 7.5, 2, (s, i) => {
      if (f.segmentAt(s).id !== 'lemons') return;
      for (let row = 0; row < 5; row++) {
        const d = half + 8.6 + row * 8.5;
        if (!f.free(s, d, 2.5)) continue;
        if (hash(i * 1.3 + row * 7.7) < (row < 3 ? 0.72 : 0.45)) f.put('am_pergola', s, d, { y: f.groundY(s, d + 1.2), rot: f.heading(s) + Math.PI / 2 + Math.PI });
        else for (const k of [-0.75, 0.75]) f.put('am_lemon', s + k * 2.4, d + f.rnd() - 0.5, { rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.35 });
      }
      // the drystone faces of the terraces
    });
    along(f, (b, Q) => {
      for (let row = 0; row < 5; row++) {
        const a = 7 + (row + 1) * 8.5 - 1.0;
        for (let s = s0; s < s0 + 79; s += 4) {
          if (f.segmentAt(s + 2).id !== 'lemons') continue;
          const y0 = f.roadY(s) - 0.6 + 2.5 * row, y1 = f.roadY(s + 4) - 0.6 + 2.5 * row;
          b.quad(Q(s, a, y0), Q(s + 4, a, y1), Q(s + 4, a, y1 + 2.95), Q(s, a, y0 + 2.95), 'rubble#c4b498');
          b.quad(Q(s, a, y0 + 2.95), Q(s + 4, a, y1 + 2.95), Q(s + 4, a + 0.45, y1 + 2.95), Q(s, a + 0.45, y0 + 2.95), 'stone#d8ccb0');
        }
      }
    });
    // the towns: houses stacked on the slopes
    grid(f, 6.2, 2.5, (s, i) => {
      const seg = f.segmentAt(s), id = seg.id;
      if (!TOWNS.has(id)) return;
      const rows = id === 'amalfi' ? [[1, 33], [1, 42], [1, 52], [1, 63], [1, 76]]
        : id === 'praiano' ? [[1, 9.5], [1, 20], [1, 33], [1, 47], [-1, 12], [-1, 24]]
          : [[1, 9.5], [1, 17], [1, 24.5], [1, 32], [1, 40], [1, 49], [1, 59], [1, 70], [-1, 11.5], [-1, 19.5], [-1, 28], [-1, 37], [-1, 47], [-1, 58], [-1, 70], [-1, 81]];
      rows.forEach(([side, dist], row) => {
        const d = side * (half + dist + (hash(i * 7.1 + row) - 0.5) * 2.4);
        const q = s + (row % 2) * 3.1 + (hash(i * 3 + row * 9) - 0.5) * 1.4;
        const gap = id === 'praiano' ? 0.72 - row * 0.03 : 0.96;
        if (hash(i * 13.3 + row * 5.7) > gap || !f.free(q, d, 3.2)) return;
        // gaps in the seaward front row, so one looks over the roofs to the water
        if (id === 'positano' && side < 0 && dist < 14 && noise(s / 38, 7) < 0.55) return;
        const colour = AM_PASTEL[(hash(i * 17.9 + row * 2.3) * AM_PASTEL.length) | 0];
        const near = dist < 13;
        // Positano climbs its hill: a low, broken front along the street, with stairs running up
        // between the houses, so the town stacked behind shows over it
        const front = id === 'positano' && side > 0 && dist < 13;
        if (front && i % 4 && hash(i * 5.9 + 2) < 0.3) { f.put('am_alley', q, d - 3.6, { face: 'road', y: f.roadY(q) - 0.1 }); return; }
        if (near && side > 0 && i % 4 === 0 && id !== 'amalfi') f.put(`am_shop${SHOPS[(i / 4) % 4 | 0]}`, q, d + (hash(i * 3.3) < 0.5 ? 2.2 : 0), { face: 'road', y: f.roadY(q) - 0.2, scale: [1, front ? 0.82 : 1, 1] });
        else if (dist < (id === 'positano' ? 21 : 34) || (id === 'amalfi' && row === 0)) f.put(`am_h${[[0, 1], [2, 3], [0, 2], [1, 3]][Math.abs(f.k) % 4][(hash(i * 5.5 + row * 1.7) * 2) | 0]}`, q, d + (front ? hash(i * 8.3) * 2.8 : 0), { face: 'road', color: colour, sink: 0.6, rot: (hash(i * 9.9 + row) - 0.5) * 0.22, scale: [1, front ? 0.66 + hash(i * 2.7) * 0.4 : 0.92 + hash(i + row) * 0.2, 1] });
        else f.put(`am_f${(hash(i * 5.5 + row * 1.7) * 3) | 0}`, q, d, { face: 'road', color: colour, sink: 0.4, scale: 0.9 + hash(i + row * 3) * 0.3 });
        if (hash(i * 2.1 + row * 8) < 0.12) f.put('am_bouga', q + 2, d - side * 3.8, { face: 'road', y: f.groundY(q, d) + 3.2 });
      });
      // the street edge of a town: flower boxes and lamps
      if (i % 3 === 0 && f.free(s, half + 3.4, 0.6)) f.put('am_geran', s, half + 3.6, { face: 'road', y: f.roadY(s) });
      if (i % 4 === 1) f.put('am_lampost', s, -(half + 1.0), { y: f.roadY(s) });
    });
    // fishing boats drawn up and lying off the two beaches
    grid(f, 9, 4, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id === 'amalfi') {
        if (hash(i * 4.2) < 0.65) f.put(`am_gozzo${i % 2}`, s, -(half + 36 + hash(i) * 14), { y: 0.05, rot: f.heading(s) + Math.PI / 2 + (hash(i * 2) - 0.5) * 0.7 });
        if (i % 9 === 0) f.put('am_yacht', s, -(half + 80 + hash(i * 3) * 60), { y: -0.05, rot: f.rnd() * 6 });
      } else if (i % 7 === 0 && hash(i * 7.7) < 0.7) f.put(hash(i) < 0.4 ? 'am_yacht' : 'am_gozzo1', s, -(half + (id === 'positano' ? 150 : 45) + hash(i * 3) * 130), { y: -0.05, rot: f.rnd() * 6 });
    });
  };

  const beach = (f, from, to, d0, rows, colour) => {
    for (let s = from; s < to; s += 3.4) for (let r = 0; r < rows; r++) {
      const d = -(f.half + d0 + r * 3.8);
      f.put(colour(r, s), s + (r % 2) * 0.8, d, { rot: f.heading(s) - Math.PI / 2 });
    }
  };
  const events = {
    porto(f) {
      for (let i = 0; i < 9; i++) f.put(`am_gozzo${i % 2}`, f.at + i * 8 + f.rnd() * 3, -(f.half + 34 + (i % 3) * 7), { y: 0.05, rot: f.heading(f.at) + Math.PI / 2 + (f.rnd() - 0.5) * 0.6 });
      // the stone mole with its green and red lamps
      f.build((b) => { b.box(-42, -3, -2.2, 0, 1.6, 2.2, 'rubble#c0b49c'); b.cyl(-41, 1.6, 0, 0.5, 0.35, 3.2, 'paint#2a7a4a', { seg: 10 }).dome(-41, 4.8, 0, 0.4, { l: 'glass', c: '#8affb0', glow: 2.5 }, { seg: 8, steps: 3 }); }, f.at + 46, -(f.half + 30), { y: 0, rot: 0 });
      for (const [ds, d] of [[6, -20], [24, -23], [52, -19]]) f.put(`am_gozzo${ds % 2}`, f.at + ds, -f.half + d, { rot: f.rnd() * 6 });
    },
    duomo(f) {
      f.put('am_duomo', f.at + 6, f.half + 26, { face: 'road', y: f.roadY(f.at) - 0.3, rot: 0.45 });
      for (const [ds, d, v] of [[-22, 24, 0], [30, 23, 2], [-24, 33, 1], [34, 33, 3]]) f.put(`am_h${v}`, f.at + ds, f.half + d, { face: 'road', y: f.roadY(f.at) - 0.3, color: AM_PASTEL[(v * 3 + 1) % 10] });
      for (let i = 0; i < 4; i++) { f.put('am_cafe', f.at - 14 + i * 2.6, f.half + 8 + (i % 2) * 2, { y: f.roadY(f.at) - 0.25, rot: f.rnd() * 3 }); if (i % 2) f.put('am_umbC', f.at - 14 + i * 2.6, f.half + 9, { y: f.roadY(f.at) - 0.3 }); }
      f.put('am_fountain', f.at + 20, f.half + 9.5, { y: f.roadY(f.at) - 0.25 });
      for (let i = 0; i < 9; i++) f.put('am_geran', f.at - 34 + i * 8.5, f.half + 4, { face: 'road', y: f.roadY(f.at) - 0.3 });
      for (const [ds, d] of [[-30, 14], [-16, 17], [34, 14], [44, 18], [-38, 20]]) f.put('am_lemon', f.at + ds, f.half + d, { y: f.roadY(f.at) - 0.3, scale: 1.4, rot: ds });
      for (let i = 0; i < 3; i++) f.put(`am_shop${i}`, f.at - 36 - i * 8, f.half + 15, { face: 'road', y: f.roadY(f.at) - 0.3 });
      for (let i = 0; i < 3; i++) f.put(`am_shop${3 - i}`, f.at + 44 + i * 8, f.half + 15, { face: 'road', y: f.roadY(f.at) - 0.3 });
    },
    spiaggia(f) {
      const posi = f.route.segmentAt(f.at).id === 'positano';
      if (posi) {
        beach(f, f.at - 20, f.at + 90, 93, 5, (r, s) => (Math.floor(s / 27) % 2 ? 'am_umbB' : 'am_umbO'));
        for (let i = 0; i < 9; i++) f.put(`am_gozzo${i % 2}`, f.at - 10 + i * 11, -(f.half + 113 + (i % 2) * 3), { y: 1.0, rot: f.heading(f.at) + (f.rnd() - 0.5) * 0.5 });
      } else {
        beach(f, f.at, f.at + 80, 15.5, 4, (r) => (r % 2 ? 'am_umbB' : 'am_umbO'));
        for (let i = 0; i < 6; i++) f.put(`am_gozzo${i % 2}`, f.at + 4 + i * 12, -(f.half + 31), { y: 0.55, rot: f.heading(f.at) + 0.2 * f.rnd() });
      }
    },
    caffe(f) {
      for (let i = 0; i < 6; i++) { const s = f.at + i * 3.4; f.put('am_cafe', s, f.half + 2.3, { y: f.roadY(s) - 0.05, rot: f.heading(s) + Math.PI / 2 }); if (i % 2 === 0) f.put('am_umbC', s + 1.7, f.half + 2.6, { y: f.roadY(s) - 0.1 }); }
      f.put('am_shop3', f.at + 9, f.half + 8.6, { face: 'road', y: f.roadY(f.at + 9) - 0.2 });
      for (let i = 0; i < 4; i++) f.put('am_geran', f.at + i * 6, f.half + 4.4, { face: 'road', y: f.roadY(f.at + i * 6) });
    },
    ceramiche(f) {
      f.put('am_ceramics', f.at + 4, f.half + 5.4, { face: 'road', y: f.roadY(f.at + 4) - 0.25 });
      for (const ds of [-3, 11]) f.put('am_geran', f.at + ds, f.half + 2.6, { face: 'road', y: f.roadY(f.at + ds) });
    },
    boutique(f) {
      f.put('am_boutique', f.at + 4, f.half + 5.2, { face: 'road', y: f.roadY(f.at + 4) - 0.25 });
      f.put('am_shop1', f.at + 13, f.half + 7.6, { face: 'road', y: f.roadY(f.at + 13) - 0.25 });
      f.put('am_bouga', f.at + 0.2, f.half + 4.9, { face: 'road', y: f.roadY(f.at) + 5.4, scale: 1.2 });
    },
    torre(f) {
      // on its own spur above the sea
      const s = f.at + 6, d = -(f.half + 27), top = f.roadY(s) - 3;
      T.rocks(f, (soup, rnd) => { crag(soup, rnd, 0, -13, 0, 11, 17, 10, '#a29378', { veg: 0.35 }); crag(soup, rnd, 7, -20, 3, 8, 14, 7, '#8f8269', { veg: 0.3 }); crag(soup, rnd, -6, -24, -3, 9, 12, 8, '#978a70', { veg: 0.4 }); }, s, d, top);
      f.put('am_tower', s, d, { y: top - 1, rot: f.heading(s) + Math.PI / 2 });
    },
    edicola(f) {
      f.put('am_shrine', f.at, f.half + 1.5, { face: 'road', y: f.roadY(f.at) - 0.05 });
      for (const ds of [-4, 4]) f.put('am_fico', f.at + ds, f.half + 2.6, { y: f.roadY(f.at + ds) - 0.2, rot: f.rnd() * 6 });
    },
    bougain(f) {
      for (let i = 0; i < 9; i++) f.put('am_bouga', f.at + i * 2.6, f.half + 0.68, { y: f.roadY(f.at + i * 2.6) + 1.05 + 0.6 * Math.sin((i / 8) * Math.PI), rot: -Math.PI / 2 + f.heading(f.at + i * 2.6), scale: 0.9 + 0.4 * Math.sin((i / 8) * Math.PI) });
      along2(f, f.at, (b, Q) => wallRun(b, Q, f, { s0: f.at - 2, s1: f.at + 24, d: f.half + 0.9, y0: -0.6, y1: 2.0, t: 0.45, mat: 'plaster#f2e4c8', cap: 'tile#cf8458' }));
    },
    furore(f) {
      // the arch that carries the road over the fjord, fishermen's huts and boats on the little beach
      along2(f, f.at, (b, Q) => {
        const half = f.half + 0.5, W = 21;
        for (let s = AM_FURORE - 27; s < AM_FURORE + 27; s += 1.5) {
          const e = s + 1.5, arch = (q) => { const u = (q - AM_FURORE) / W; return Math.abs(u) < 1 ? 3 + Math.sqrt(1 - u * u) * (f.roadY(AM_FURORE) - 7) : -3; };
          const a = arch(s), c = arch(e), t0 = f.roadY(s) - 1.25, t1 = f.roadY(e) - 1.25;
          for (const k of [-1, 1]) {
            const d = k * half;
            if (k < 0) b.quad(Q(e, d, c), Q(s, d, a), Q(s, d, t0), Q(e, d, t1), 'rubble#cbbb9c'); else b.quad(Q(s, d, a), Q(e, d, c), Q(e, d, t1), Q(s, d, t0), 'rubble#cbbb9c');
          }
          b.quad(Q(s, -half, a), Q(e, -half, c), Q(e, half, c), Q(s, half, a), 'rubble#a89878');
          if (Math.abs(s + 0.75 - AM_FURORE) < W) for (const k of [-1, 1]) b.beam(Q(s, k * (half + 0.12), a), Q(e, k * (half + 0.12), c), 0.42, 'stone#e0d4bc');
        }
      });
      T.rocks(f, (soup, rnd) => { for (const k of [-1, 1]) for (let i = 0; i < 7; i++) crag(soup, rnd, -6 - i * 6, -19 + i * 3.2 + rnd() * 2, k * (28 + rnd() * 4), 6 + rnd() * 2, 10 + rnd() * 4, 5, i % 2 ? '#968870' : '#857861', { veg: 0.45 }); }, AM_FURORE, 2, f.roadY(AM_FURORE) - 8);
      for (const [ds, d, ry, v] of [[-7, -17, 0.3, 0], [6, -19, -0.4, 1], [1, -28, 1.4, 1], [-3, -22, 1.1, 0]]) f.put(`am_gozzo${v}`, AM_FURORE + ds, d, { y: v ? 0.5 : 0.1, rot: ry });
      for (const [ds, d, v, c] of [[-13, -14, 2, '#e8a688'], [13, -15, 0, '#f2cf8e'], [-14, -23, 1, '#f6efe0']]) f.put(`am_h${v}`, AM_FURORE + ds, d, { y: 0.45, rot: Math.PI / 2 * -Math.sign(ds) + f.heading(AM_FURORE), color: c, scale: 0.55 });
    },
    limoni(f) {
      f.put('am_lemstall', f.at + 3, f.half + 2.8, { face: 'road', y: f.roadY(f.at + 3) - 0.05 });
      f.put('am_ape', f.at + 9, f.half + 2.4, { y: f.roadY(f.at + 9) - 0.02, rot: f.heading(f.at + 9) });
      for (let i = 0; i < 3; i++) f.put('am_lemon', f.at - 4 + i * 8, f.half + 6, { y: f.roadY(f.at) - 0.2, rot: i, scale: 1.1 });
    },
    pergole(f) {
      // a lemon walk right against the road
      for (let i = 0; i < 6; i++) f.put('am_pergola', f.at + i * 6.8, f.half + 4.2, { y: f.roadY(f.at + i * 6.8) - 0.1, rot: f.heading(f.at + i * 6.8) - Math.PI / 2 });
    },
    scalinata(f) {
      f.put('am_alley', f.at, f.half + 2.6, { face: 'road', y: f.roadY(f.at) - 0.1 });
      for (const [ds, c, v] of [[-5.4, '#f3d9b4', 0], [5.8, '#d9735a', 2]]) f.put(`am_h${v}`, f.at + ds, f.half + 6.2, { face: 'road', y: f.roadY(f.at + ds) - 0.3, color: c });
    },
    fontana(f) {
      f.put('am_fountain', f.at, f.half + 4.6, { y: f.roadY(f.at) - 0.15 });
      for (const ds of [-4.5, 4.5]) f.put('am_bench', f.at + ds, f.half + 3.6, { face: 'road', y: f.roadY(f.at + ds) - 0.1 });
      for (const ds of [-7, 7]) f.put('am_lampost', f.at + ds, f.half + 2.2, { y: f.roadY(f.at + ds) - 0.1 });
    },
    chiesa(f) {
      const posi = f.route.segmentAt(f.at).id === 'positano';
      // the Positano church stands below the road by the beach; Praiano's on a shoulder above the sea
      if (posi) f.put('am_church', f.at + 8, -(f.half + 58), { face: 'road', y: f.groundY(f.at + 8, -(f.half + 55)) + 1 });
      else {
        const d = -(f.half + 23), y = f.roadY(f.at) - 2.5;
        f.build((b) => b.box(-13, -30, -15, 15, 0, 11, 'rubble#c4b498'), f.at + 6, d, { face: 'road', y });
        f.put('am_church2', f.at + 6, d, { face: 'road', y });
      }
    },
    belvedere(f) {
      along2(f, f.at, (b, Q) => {
        for (let s = f.at; s < f.at + 24; s += 4) {
          const r = f.roadY(s), d0 = -(f.half + 0.6), d1 = -(f.half + 5.4);
          b.quad(Q(s, d1, r + 0.02), Q(s, d0, r + 0.02), Q(s + 4, d0, f.roadY(s + 4) + 0.02), Q(s + 4, d1, f.roadY(s + 4) + 0.02), 'tile#c9855a');
          b.box(Q(s, d1, 0).x - 0.3, r - 16, Q(s + 2, d1, 0).z - 0.4, Q(s, d1, 0).x + 0.3, r, Q(s + 2, d1, 0).z + 0.4, 'rubble#c4b498');
        }
        wallRun(b, Q, f, { s0: f.at, s1: f.at + 24, d: -(f.half + 5.4), y0: -0.5, y1: 0.55, t: 0.35, mat: 'mosaic#e8d8a8', cap: 'mosaic#7ab4c8' });
      });
      for (let i = 0; i < 4; i++) f.put('am_bench', f.at + 3 + i * 6, -(f.half + 3.6), { y: f.roadY(f.at + 3 + i * 6), rot: f.heading(f.at) - Math.PI / 2 });
      for (const ds of [1, 23]) { f.put('am_fico', f.at + ds, -(f.half + 4.4), { y: f.roadY(f.at + ds), rot: ds }); f.put('am_lampost', f.at + ds, -(f.half + 1.2), { y: f.roadY(f.at + ds) }); }
    },
    galli(f) {
      T.rocks(f, (soup, rnd) => {
        crag(soup, rnd, 0, -4, 0, 52, 30, 34, '#8c7f68', { veg: 0.55 }); crag(soup, rnd, 34, 0, -10, 24, 22, 20, '#968a72', { veg: 0.35 });
        crag(soup, rnd, -120, -6, 60, 30, 20, 24, '#887c64', { veg: 0.5 }); crag(soup, rnd, 90, -10, 110, 18, 18, 16, '#968a72', { veg: 0.3 });
      }, f.at + 260, -560, 0);
    },
    barche(f) {
      const boats = Array.from({ length: 5 }, (_, i) => ({ s: f.at + i * 24, d: -(f.half + 62 + (i % 3) * 30 + f.rnd() * 14), v: i % 2 }));
      const meshes = boats.map((o) => f.add(new THREE.Mesh(P[o.v ? 'am_gozzo1' : 'am_yacht'].geometry, P[o.v ? 'am_gozzo1' : 'am_yacht'].material), o.s, o.d, { y: 0, rot: Math.PI / 2 }));
      return { update: ({ t }) => meshes.forEach((m, i) => { m.position.y = -0.05 + 0.08 * Math.sin(t * 1.1 + i * 2); m.rotation.z = 0.025 * Math.sin(t * 0.8 + i); }) };
    },
    vicolo(f) {
      // a street of little shops under bougainvillea
      for (let i = 0; i < 4; i++) f.put(`am_shop${i}`, f.at + i * 7.8, f.half + 7, { face: 'road', y: f.roadY(f.at + i * 7.8) - 0.2 });
      for (let i = 0; i < 5; i++) { const s = f.at - 3 + i * 7.8; f.cable([s, -(f.half + 1.2), f.roadY(s) + 5.6], [s, f.half + 3.6, f.roadY(s) + 5.6], { sag: 0.25, radius: 0.03, color: '#5a4a32' }); for (let k = 0; k < 4; k++) f.put('am_bouga', s, -f.half + 0.6 + k * (f.half * 0.66), { y: f.roadY(s) + 5.05, rot: f.heading(s), scale: [0.8, 0.45, 0.8] }); }
    },
  };
  // like along(), for set pieces: a mesh that follows the road from s
  function along2(f, s, fn) {
    const x0 = f.roadX(s);
    const Q = (q, d, y) => V(f.roadX(q) + d - x0, y, -(q - s));
    f.build((b) => fn(b, Q), s, 0, { y: 0 });
  }

  return {
    parts: P, populate, events,
    backdrop(b) {
      // the Lattari mountains climbing behind the coast, headland after headland ahead
      b.range({ r0: 930, r1: 1900, na: 900, nr: 30, height: (x, z, th, t) => b.inland(th) * b.crest(t, x, z) * (50 + 200 * b.ridged(x / 460, z / 460) ** 1.2) },
        { rock: '#7d725f', rock2: '#6a604e', veg: '#35452a', vegLine: 520, vegAmt: 1, haze: 0.42, bump: 0.9, streak: 0.25 }, -20);
      b.range({ r0: 1900, r1: 2500, na: 720, nr: 16, height: (x, z, th, t) => b.crest(t, x, z) * Math.exp(-((b.angle(th, -112 * b.DEG) / 0.2) ** 2)) * (70 + 80 * b.ridged(x / 380, z / 380)) },
        { rock: '#70685a', veg: '#44552e', vegLine: 260, vegAmt: 0.85, haze: 0.62, bump: 0.7 }, -24);
      // Capri, far out
      b.range({ r0: 2300, r1: 2750, na: 720, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * (130 * Math.exp(-((b.angle(th, -134 * b.DEG) / 0.07) ** 2)) + 92 * Math.exp(-((b.angle(th, -143 * b.DEG) / 0.045) ** 2))) },
        { rock: '#a8a498', veg: '#4c5c3c', vegLine: 200, vegAmt: 0.7, haze: 0.7, bump: 0.7 }, -30);
    },
  };
}

const AM_ROCK_GROUND = (dropSide) => (s, d, y, ry) => {
  const a = Math.abs(d);
  if (a > 6.2 && a < 30 && (d < 0) === dropSide) return ['rock', [1.05, 1.08, 0.98]];
  if (a > 5.4 && a < 15 && d > 0) return ['rock', [1.0, 1.02, 0.94]];
  return null;
};
const AM_LAND = { verge: ['soil', [1.05, 0.92, 0.72]], land: ['meadow', [0.68, 0.84, 0.46]], shore: ['sand', [0.82, 0.76, 0.68]], rock: { above: 45, tint: [0.95, 0.98, 0.9] } };
const AM_TOWN = { pave: ['paving', [0.95, 0.82, 0.66]], verge: ['paving', [0.9, 0.82, 0.7]], land: ['paving', [0.86, 0.76, 0.6]], shore: ['sand', [0.8, 0.74, 0.66]] };
const AM_WILD = (extra = []) => [
  { kind: 'bush', per100: 34, d: [11, 75], h: [0.9, 2.4], tints: ['#8aa070', '#6c8a4c', '#9aa878'] },
  { kind: 'olive', per100: 7, d: [16, 90], h: [4, 6.5] },
  { kind: 'pine', per100: 2.4, d: [14, 75], h: [7, 11], tint: '#c8d0a8' },
  { kind: 'cypress', per100: 1.6, d: [18, 80], h: [7, 12] },
  { kind: 'am_ginestra', per100: 16, d: [6.5, 28], scale: [0.7, 1.4] },
  { kind: 'am_agave', per100: 3, d: [5, 14], side: 'left', scale: [0.8, 1.3] },
  { kind: 'am_fico', per100: 3, d: [6, 18], scale: [0.7, 1.2] },
  { kind: 'grass', per100: 45, d: [3.8, 9], h: [0.25, 0.65], tint: '#c8c488' },
  ...extra,
];

const AMALFI = {
  id: 'it-amalfi', country: 'Ý', name: 'Amalfi · Positano', flag: '🇮🇹', continent: 'europe', leftHand: false,
  blurb: 'Đường ven vách đá, vườn chanh, nhà màu kẹo đổ xuống biển',
  kind: ['coast', 'cliff', 'town'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.25, surface: 'asphalt', bend: 1.1, height: AM_H, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#12667e', mix: 0.62, waves: 0.75 },
  times: { day: 5, sunset: 4, dawn: 2, night: 1 },
  weather: { clear: 8, overcast: 1, rain: 0, storm: 0, snow: 0, fog: 0.4 },
  air: { tint: '#cfdcec', mix: 0.1, near: 250, far: 1700 },
  life: ['gulls'],
  traffic: {
    density: 0.5,
    mix: { hatch: 4, sedan: 1, suv: 1, van: 1, bus: 0.5, scooter: 6, moto: 2, bicycle: 0.4 },
    local: [{ id: 'ape', part: 'am_ape', kmh: 30, share: 0.7, reason: 'Xe ba bánh chở chanh và rau trên đường ven biển Ý' }],
  },
  people: { density: 0.5, dress: ['váy linen trắng', 'áo sơ mi kẻ xanh', 'mũ rơm', 'đồ bơi và khăn choàng', 'tạp dề người bán chanh'], activities: ['ngồi cà phê espresso', 'bán chanh và limoncello', 'vẽ đĩa gốm', 'tắm nắng trên bãi biển', 'kéo thuyền gozzo', 'leo bậc thang xách giỏ'] },
  signs: { style: 'vienna', lang: 'it', name: 'AMALFI', alt: 'Costiera Amalfitana', board: { bg: '#ffffff', fg: '#111111' } },
  authentic: {
    porto: 'Cảng nhỏ của Amalfi với thuyền gozzo và kè đá',
    duomo: 'Nhà thờ chính tòa Sant’Andrea: bậc thang lớn, vòm sọc đen trắng, mặt tiền khảm vàng và tháp chuông lợp gốm',
    spiaggia: 'Bãi tắm với hàng dù cam, xanh đặc trưng của Amalfi và Positano',
    caffe: 'Quán cà phê, tiệm bánh ngay mép đường phố biển',
    ceramiche: 'Gốm Vietri vẽ tay bán dọc bờ biển Amalfi',
    boutique: 'Đồ linen và sandal đóng tay, nghề nổi tiếng của Positano',
    torre: 'Tháp canh chống cướp biển Saracen trên các mũi đá',
    edicola: 'Khám thờ nhỏ bên đường, nét quen thuộc ở miền nam Ý',
    bougain: 'Hoa giấy đổ qua tường quét vôi',
    furore: 'Vịnh hẹp Fiordo di Furore và cây cầu vòm bắc ngang',
    limoni: 'Quầy chanh sfusato amalfitano và rượu limoncello',
    pergole: 'Giàn chanh trên cọc gỗ dẻ, kiểu trồng riêng của vùng Amalfi',
    scalinata: 'Lối bậc thang đá luồn giữa các nhà',
    fontana: 'Vòi nước đá và gạch men ở quảng trường làng',
    chiesa: 'Mái vòm gạch men vàng xanh của Praiano và Positano',
    belvedere: 'Ban công ngắm biển lát gạch gốm',
    galli: 'Quần đảo Li Galli ngoài khơi Positano',
    barche: 'Thuyền buồm và gozzo dạo quanh bờ biển',
    vicolo: 'Phố hàng nhỏ dưới giàn hoa giấy',
    birds: 'Hải âu trên Địa Trung Hải',
    boats: 'Thuyền buồm ngoài vịnh Salerno',
  },
  route: {
    length: 5600, limit: 40,
    zones: [{ from: 0, limit: 30 }, { from: 900, limit: 40 }, { from: 4300, limit: 30 }],
    blend: 110,
    segments: [
      { at: 0, id: 'amalfi', name: 'Phố biển Amalfi', terrain: sides(amTownL, amTownR), ground: AM_TOWN, pavement: 2.2, kerb: '#d0c4ac',
        plants: [
          { kind: 'palm', every: 22, d: [10, 10.4], side: 'left', h: [5.5, 7.5] },
          { kind: 'bush', per100: 45, d: [80, 150], side: 'right', h: [1.4, 3], tint: '#7c9460' },
          { kind: 'pine', per100: 5, d: [70, 160], side: 'right', h: [7, 11] },
          { kind: 'cypress', per100: 3, d: [60, 130], side: 'right', h: [8, 13] },
        ] },
      { at: 900, id: 'conca', name: 'Vách đá Conca dei Marini', terrain: sides(amSeaL, amCliffR), ground: { ...AM_LAND, at: AM_ROCK_GROUND(true) }, plants: AM_WILD() },
      { at: 1560, id: 'furore', name: 'Vịnh hẹp Furore', bridge: { rail: 'iron', color: '#cfc3a8', pier: 1e5 }, terrain: sides(amFuroreSide(amSeaL, -1), amFuroreSide(amCliffR, 1)), ground: { ...AM_LAND, at: AM_ROCK_GROUND(true) }, plants: AM_WILD() },
      { at: 2060, id: 'lemons', name: 'Vườn chanh bậc thang', terrain: sides(amSeaL, amTerraces), ground: { ...AM_LAND, land: ['soil', [1.0, 0.82, 0.6]] },
        plants: [
          { kind: 'olive', per100: 6, d: [55, 130], side: 'right', h: [4, 6] },
          { kind: 'cypress', per100: 3, d: [52, 120], side: 'right', h: [8, 12] },
          { kind: 'bush', per100: 22, d: [9, 40], side: 'left', h: [0.9, 2.2], tint: '#809860' },
          { kind: 'bush', per100: 24, d: [50, 130], side: 'right', h: [1.4, 3], tint: '#7c9460' },
          { kind: 'am_ginestra', per100: 12, d: [6.5, 18], side: 'left' },
          { kind: 'am_agave', per100: 4, d: [5, 14], side: 'left' },
          { kind: 'grass', per100: 40, d: [3.8, 7], h: [0.25, 0.6], tint: '#c8c488' },
          { kind: 'daisy', per100: 30, d: [8, 50], side: 'right', h: [0.2, 0.45] },
        ] },
      { at: 3200, id: 'praiano', name: 'Làng Praiano', terrain: sides(amVillageL, amVillageR), ground: { ...AM_LAND, verge: ['paving', [0.9, 0.82, 0.7]] },
        plants: AM_WILD([{ kind: 'am_lemon', per100: 9, d: [9, 45], scale: [0.9, 1.3] }]) },
      { at: 4300, id: 'positano', name: 'Positano', terrain: sides(amBeachL, amVillageR), ground: { ...AM_TOWN, land: ['paving', [0.78, 0.7, 0.55]], verge: ['paving', [0.86, 0.78, 0.66]], shore: ['sand', [0.72, 0.66, 0.6]] },
        plants: [
          { kind: 'bush', per100: 20, d: [9, 90], h: [1, 2.4], tint: '#809860' },
          { kind: 'am_lemon', per100: 8, d: [9, 70], scale: [0.9, 1.3] },
          { kind: 'cypress', per100: 3, d: [20, 80], h: [7, 11] },
          { kind: 'pine', per100: 3, d: [60, 140], side: 'right', h: [7, 11] },
          { kind: 'olive', per100: 5, d: [70, 150], side: 'right', h: [4, 6] },
        ] },
    ],
    events: [
      { at: 60, span: 70, kind: 'porto', name: 'Cảng Amalfi', clear: [-70, -10] },
      { at: 250, span: 16, kind: 'duomo', name: 'Nhà thờ Sant’Andrea', clear: [4, 48], lead: 800 },
      { at: 430, span: 80, kind: 'spiaggia', name: 'Bãi tắm Marina Grande', clear: [-40, -12] },
      { at: 600, span: 20, kind: 'caffe', name: 'Cà phê phố biển', clear: [3.5, 14] },
      { at: 790, span: 10, kind: 'ceramiche', name: 'Gốm vẽ tay', clear: [3.5, 14] },
      { at: 950, kind: 'boats', name: 'Thuyền buồm ngoài vịnh', params: { type: 'sail', d: -150, count: 5 } },
      { at: 1090, span: 20, kind: 'torre', name: 'Tháp canh Saracen', clear: [-45, -8], lead: 900 },
      { at: 1270, kind: 'edicola', name: 'Khám thờ bên đường', clear: [3.5, 7] },
      { at: 1400, span: 24, kind: 'bougain', name: 'Giàn hoa giấy' },
      { at: 1540, kind: 'birds', name: 'Hải âu', params: { species: 'gull', d: -30, count: 14, height: 10 } },
      { at: 1736, span: 48, kind: 'furore', name: 'Vịnh hẹp Furore', lead: 900, trail: 200 },
      { at: 1940, span: 90, kind: 'barche', name: 'Thuyền ngoài khơi' },
      { at: 2120, span: 12, kind: 'limoni', name: 'Quầy chanh Amalfi', clear: [3.5, 9] },
      { at: 2300, span: 40, kind: 'pergole', name: 'Giàn chanh', clear: [3.5, 9] },
      { at: 2500, span: 10, kind: 'ceramiche', name: 'Xưởng gốm', clear: [3.5, 14] },
      { at: 2660, span: 20, kind: 'torre', name: 'Tháp canh trên mũi đá', clear: [-45, -8], lead: 900 },
      { at: 2860, span: 40, kind: 'pergole', name: 'Lối đi dưới giàn chanh', clear: [3.5, 9] },
      { at: 3040, kind: 'edicola', name: 'Khám thờ', clear: [3.5, 7] },
      { at: 3140, span: 12, kind: 'limoni', name: 'Limoncello nhà làm', clear: [3.5, 9] },
      { at: 3360, kind: 'scalinata', name: 'Lối bậc thang', clear: [3, 18] },
      { at: 3560, span: 14, kind: 'chiesa', name: 'Nhà thờ Praiano', clear: [-48, -5], lead: 900 },
      { at: 3760, kind: 'fontana', name: 'Vòi nước gạch men', clear: [3.5, 9] },
      { at: 3960, span: 24, kind: 'belvedere', name: 'Ban công ngắm biển', clear: [-26, -3.5] },
      { at: 4140, span: 100, kind: 'galli', name: 'Quần đảo Li Galli', lead: 1000, trail: 300 },
      { at: 4340, span: 26, kind: 'vicolo', name: 'Phố hoa giấy', clear: [3.5, 12] },
      { at: 4520, span: 12, kind: 'boutique', name: 'Lụa linen Positano', clear: [3.5, 18] },
      { at: 4720, span: 24, kind: 'belvedere', name: 'Ngắm Positano', clear: [-60, -3.5] },
      { at: 4900, span: 16, kind: 'chiesa', name: 'Santa Maria Assunta', clear: [-90, -6], lead: 1000, trail: 200 },
      { at: 5100, span: 90, kind: 'spiaggia', name: 'Spiaggia Grande', clear: [-128, -44], lead: 1000 },
      { at: 5270, span: 20, kind: 'caffe', name: 'Cà phê Positano', clear: [3.5, 14] },
      { at: 5390, span: 24, kind: 'bougain', name: 'Hoa giấy tạm biệt' },
      { at: 5500, span: 12, kind: 'limoni', name: 'Chanh đầu làng', clear: [3.5, 9] },
    ],
  },
  init: amInit,
};

/* =====================================================================================
   TOSCANA, early summer: the Val d'Orcia's golden hills, the cypress avenue of Bolgheri,
   vineyards, olive groves with an old abbey, and a stone hill town.
   ===================================================================================== */
const TS_H = (s) => 18 + 6.5 * Math.sin(s / 300) + 3 * Math.sin(s / 121 + 1) * (1 - smooth(1250, 1400, s) * (1 - smooth(2150, 2300, s)));
// soft, deep folds of clay hills, falling away far enough that one looks across them
const tsRoll = (x, y) => Math.max(-1, Math.min(1, fbm(x, y, 3) * 2));
const tsHills = (s, a, ry, level, side) => {
  const near = smooth(9, 62, a), far = smooth(70, 250, a);
  return ry - 0.45 - near * 3.5 + near * (13 * tsRoll(s / 150 + side * 7, a / 95) + 2 * fbm(s / 47, a / 41 + side))
    + far * (34 * tsRoll(s / 270 + side * 3, a / 190) - 2) + smooth(280, 600, a) * 20;
};
const tsFlatter = (s, a, ry, level, side) => ry - 0.35 - smooth(10, 50, a) * 0.8 + smooth(34, 150, a) * (15 * fbm(s / 170 + side * 5, a / 120)) + smooth(160, 420, a) * (36 * fbm(s / 260, a / 200) + 12);
const tsTown = (s, a, ry, level, side) => (side < 0 ? (a < 17 ? ry - 0.35 : ry - 0.35 - smooth(17, 90, a) * 26 + smooth(140, 420, a) * 22 * ridged(s / 200, a / 170))
  : a < 17 ? ry - 0.35 : ry - 0.35 + smooth(17, 70, a) * 13);

function wheatPatch(soup, rnd, { w = 3.2, h = 0.62, n = 16 } = {}) {
  for (let i = 0; i < n; i++) {
    const x = (rnd() - 0.5) * w, z = (rnd() - 0.5) * w;
    cross(soup, LEAF.wheat, x, z, 1.0, h * (0.82 + rnd() * 0.3), col(rnd() < 0.3 ? '#e8d8a0' : '#fff0c0'), { n: 2, yaw: rnd() * 3 });
  }
}
// a three-metre run of vines trained on wires, running along x
function vineRow(b, soup, rnd, { lite = false, green = ['#4c7a24', '#5c8a2a', '#6e9a30'] } = {}) {
  for (const x of [-1.9, 0, 1.9]) b.beam(V(x, -0.4, 0), V(x, 1.25, 0), 0.08, 'wood#8a7458');
  if (!lite) for (const y of [0.55, 1.15]) b.beam(V(-2, y, 0), V(2, y, 0), 0.015, 'metal#8a8a82');
  const n = lite ? 7 : 22;
  for (let i = 0; i < n; i++) {
    const x = -1.9 + (i / n) * 3.9 + rnd() * 0.15, y = 0.72 + rnd() * 0.55, s = (lite ? 1.0 : 0.7) * (0.85 + rnd() * 0.3);
    card(soup, LEAF.vine, V(x, y, (rnd() - 0.5) * 0.34), s, s, col(green[i % 3]), V(x, 0.6, 0), (rnd() - 0.5) * 1.6, (rnd() - 0.5) * 0.7, rnd() * 6);
  }
}
function sunflowers(b, soup, rnd, { lite = false } = {}) {
  for (let i = 0; i < (lite ? 4 : 8); i++) {
    const x = (rnd() - 0.5) * 2.4, z = (rnd() - 0.5) * 2.4, h = 1.15 + rnd() * 0.45;
    b.beam(V(x, -0.2, z), V(x, h, z), 0.035, 'leaf#6a8a34');
    if (!lite) for (let k = 0; k < 4; k++) card(soup, LEAF.big, V(x + (rnd() - 0.5) * 0.35, h * (0.25 + k * 0.18), z + (rnd() - 0.5) * 0.35), 0.4, 0.4, col('#5c8a28'), V(x, 0, z), rnd() * TAU, -1.0);
    // every head turned the same way, towards the morning
    card(soup, LEAF.sunflower, V(x + 0.05, h + 0.05, z + 0.04), lite ? 0.6 : 0.48, lite ? 0.6 : 0.48, col('#ffffff'), V(x - 1, h - 1.5, z - 1), 0.55, -0.22);
  }
}
function hayBale(b) {
  const g = new THREE.CylinderGeometry(0.8, 0.8, 1.25, 18, 1, true).rotateZ(Math.PI / 2);
  b.mesh(g, 'thatch#e2bc62', new THREE.Matrix4().makeTranslation(0, 0.72, 0));
  g.dispose();
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const ring = new THREE.RingGeometry(k * 0.2, k * 0.2 + 0.2, 18).rotateY((s * Math.PI) / 2);
      b.mesh(ring, k % 2 ? 'thatch#c49a48' : 'thatch#d8b05a', new THREE.Matrix4().makeTranslation(s * 0.625, 0.72, 0));
      ring.dispose();
    }
  }
}
// the stone farmhouse of the region: a low house, a loggia, a dovecote tower, an outside stair
function podere(b, soup, rnd, v) {
  const stone = v ? 'rubble#d8bc94' : 'rubble#ceb088', roof = 'tile#c27a52', frame = 'stone#d8cab0';
  b.box(-9, -3, -4.6, 9, 0.2, 4.6, 'rubble#b4a084');
  b.facade({ x0: -8.5, x1: 3, y0: 0.2, z: 4, floors: 2, fh: 2.9, bays: 4, wall: stone, win: 'shutters#6a4a32', ww: 0.34, wh: 0.46, frame, door: 1, doorFill: 'door#6a4a30', cornice: false });
  for (const [a, c] of [[-8.5, 1], [3, -1]]) b.quad(V(a, 0.2, -4 * c), V(a, 0.2, 4 * c), V(a, 6, 4 * c), V(a, 6, -4 * c), stone);
  b.quad(V(3, 0.2, -4), V(-8.5, 0.2, -4), V(-8.5, 6, -4), V(3, 6, -4), stone);
  b.gable(-2.75, 6, 0, 11.5, 8, 1.9, roof, { over: 0.35, wall: stone });
  // dovecote tower
  b.facade({ x0: 3, x1: 7.4, y0: 0.2, z: 3.4, floors: 3, fh: 2.85, bays: 1, wall: stone, win: 'shutters#6a4a32', ww: 0.24, wh: 0.4, frame, cornice: false });
  for (const [x, c] of [[3, 1], [7.4, -1]]) b.quad(V(x, 0.2, -2 * c + -0.3), V(x, 0.2, 3.4 * c - (c < 0 ? 0 : 0)), V(x, 8.75, 3.4 * c), V(x, 8.75, -2 * c - 0.3), stone);
  b.box(3, 0.2, -2.3, 7.4, 8.75, 3.2, stone);
  b.hip(5.2, 8.75, 0.55, 4.4, 5.7, 1.25, roof, { over: 0.45 });
  for (let i = 0; i < 4; i++) b.box(3.8 + i * 0.7, 7.7, 3.42, 4.05 + i * 0.7, 8.0, 3.46, 'paint#241c14');
  // loggia on arches, and the stair up to it
  for (const x of [-8.5, -6, -3.5]) b.box(x - 0.22, 0.2, 6.3, x + 0.22, 2.3, 6.74, stone);
  for (const x of [-8.5, -6]) archWall(b, { x0: x + 0.22, x1: x + 2.28, z0: 6.3, z1: 6.74, h: 2.75, spring: 2.0, top: 3.1, mat: stone });
  b.box(-8.75, 3.1, 4, -3.25, 3.3, 6.9, stone);
  for (const x of [-8.4, -6, -3.6]) b.beam(V(x, 3.3, 6.6), V(x, 5.0, 6.6), 0.16, 'wood#6a5038');
  b.quad(V(-9, 4.95, 7.2), V(-3, 4.95, 7.2), V(-3, 5.55, 4), V(-9, 5.55, 4), roof, { double: true });
  for (let i = 0; i < 11; i++) b.box(-3.25 + i * 0.36, 0.2, 4, -2.89 + i * 0.36, 3.2 - i * 0.28, 5.5, 'stone#c4b498');
  // wine jars and geraniums
  for (const x of [-1.9, 1.7]) b.lathe(x + 2.6, 0.2, 5, [[0.2, 0], [0.46, 0.45], [0.4, 0.85], [0.22, 1.0], [0.27, 1.08]], 'tile#c47448', { seg: 12 });
  for (const x of [-7.3, -4.8, 2.3, 6.2]) { pot(b, x, 5.2, { y: 0.2 }); mass(soup, rnd, { x, y: 0.85, z: 5.2, rx: 0.3, ry: 0.3, rz: 0.3, n: 8, size: 0.36, cell: LEAF.flower, colours: ['#e8342c'] }); }
}
// the little travertine chapel between two cypresses
function chapel(b) {
  const w = 'stone#e4d2b0', trim = 'stone#f0e4c8';
  b.box(-4.6, -3, -6.6, 4.6, 0.35, 5.2, 'rubble#c0ac88');
  b.box(-3.4, 0.35, -5.6, 3.4, 5.2, 3.8, w);
  b.gable(0, 5.2, -0.9, 9.4, 6.8, 0.001, w, { over: 0, ridge: false });
  b.at(0, 0, -0.9, Math.PI / 2, () => b.gable(0, 5.2, 0, 9.4, 6.8, 1.7, 'tile#bc7a54', { over: 0.25, wall: w }));
  b.tri(V(-3.4, 5.2, 3.82), V(3.4, 5.2, 3.82), V(0, 6.95, 3.82), w);
  for (const x of [-3.2, -1.7, 1.7, 3.2]) { b.box(x - 0.2, 0.35, 3.8, x + 0.2, 4.6, 4.02, trim); b.box(x - 0.3, 4.6, 3.75, x + 0.3, 4.95, 4.08, trim); }
  b.box(-3.55, 4.95, 3.7, 3.55, 5.25, 4.12, trim);
  b.beam(V(-3.6, 5.3, 4.0), V(0, 7.15, 4.0), 0.25, trim).beam(V(0, 7.15, 4.0), V(3.6, 5.3, 4.0), 0.25, trim);
  b.opening(-0.95, 0.35, 0.95, 3.2, 3.86, 'door#5a3c24', { wall: w, frame: trim, depth: 0.04, sill: false });
  b.tri(V(-1.15, 3.35, 3.93), V(1.15, 3.35, 3.93), V(0, 4.2, 3.93), trim);
  b.cyl(0, 5.75, 3.86, 0.36, 0.36, 0.08, 'archwindow', { seg: 12 });
  // bell gable
  for (const s of [-1, 1]) b.box(s * 0.65 - 0.15, 6.6, -5.55, s * 0.65 + 0.15, 8.1, -5.05, w);
  b.box(-0.95, 8.1, -5.6, 0.95, 8.35, -5.0, trim);
  b.tri(V(-0.95, 8.35, -5.05), V(0.95, 8.35, -5.05), V(0, 8.95, -5.05), trim);
  b.tri(V(0.95, 8.35, -5.55), V(-0.95, 8.35, -5.55), V(0, 8.95, -5.55), trim);
  b.lathe(0, 7.2, -5.3, [[0.38, 0], [0.3, 0.2], [0.2, 0.55], [0.001, 0.65]], 'metal#5a5040', { seg: 10 });
  b.box(-0.04, 8.9, -5.34, 0.04, 9.7, -5.26, 'metal#3a3a3a').box(-0.24, 9.35, -5.34, 0.24, 9.43, -5.26, 'metal#3a3a3a');
}
// a Romanesque abbey church of pale travertine with its square bell tower, apse towards the road
function abbey(b) {
  const w = 'stone#e6d8b8', trim = 'stone#f2e8d0', roof = 'tile#b87650';
  b.box(-10, -4, -16, 10, 0.4, 14, 'rubble#c4b290');
  // nave and aisles, ridge running back
  b.at(0, 0, -3, Math.PI / 2, () => {
    b.box(-11, 0.4, -4.5, 11, 11.5, 4.5, w);
    b.gable(0, 11.5, 0, 22, 9, 2.8, roof, { over: 0.35, wall: w });
    for (const s of [-1, 1]) {
      b.box(-11, 0.4, s > 0 ? 4.5 : -7.6, 11, 6.2, s > 0 ? 7.6 : -4.5, w);
      b.quad(V(-11, 6.2, s * 7.95), V(11, 6.2, s * 7.95), V(11, 7.9, s * 4.45), V(-11, 7.9, s * 4.45), roof, { double: true });
      for (let x = -8.5; x <= 8.5; x += 3.4) { b.box(x - 0.24, 7.7, s * 4.5 - 0.09, x + 0.24, 9.9, s * 4.5 + 0.09, 'archwindow'); b.box(x + 1.45, 0.4, s * 7.62 - 0.12, x + 1.95, 5.9, s * 7.62 + 0.12, trim); }
    }
  });
  // the three round apses, facing the road
  for (const [x, r, h] of [[0, 3.6, 9.2], [-6.1, 1.8, 5], [6.1, 1.8, 5]]) {
    const z = 8;
    b.cyl(x, 0.4, z, r, r, h, w, { seg: 18, cap: false });
    b.lathe(x, h + 0.4, z, [[r + 0.25, 0], [r * 0.55, r * 0.35], [0.05, r * 0.62]], roof, { seg: 18 });
    b.lathe(x, h + 0.15, z, [[r + 0.14, 0], [r + 0.22, 0.3]], trim, { seg: 18 });
    for (let k = -2; k <= 2; k++) {
      const a = k * 0.52;
      b.at(x + Math.sin(a) * r, 0, z + Math.cos(a) * r, a, () => {
        b.box(-0.09, 0.4, -0.02, 0.09, h - 0.2, 0.13, trim);
        if (Math.abs(k) < 2) b.box(r * 0.11, h * 0.45, -0.02, r * 0.11 + 0.36, h * 0.72, 0.07, 'archwindow');
      });
    }
  }
  b.tri(V(-4.5, 11.5, 8.05), V(4.5, 11.5, 8.05), V(0, 14.3, 8.05), w);
  b.cyl(0, 12.3, 8.1, 0.6, 0.6, 0.08, 'archwindow', { seg: 14 });
  b.box(-0.05, 14.3, 8, 0.05, 15.4, 8.1, 'metal#3a3a3a').box(-0.35, 14.9, 8, 0.35, 15.0, 8.1, 'metal#3a3a3a');
  // the bell tower beside the choir
  const x = 12.2;
  b.box(x - 2.7, -4, -2, x + 2.7, 19.5, 3.4, w);
  for (const y of [5, 10, 15, 19.5]) b.box(x - 2.85, y, -2.15, x + 2.85, y + 0.28, 3.55, trim);
  for (const [y, n] of [[11, 1], [15.7, 2]]) for (const ry of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) b.at(x, 0, 0.7, ry, () => {
    for (let k = 0; k < n; k++) b.box((n > 1 ? (k - 0.5) * 1.5 : 0) - 0.42, y, 2.66, (n > 1 ? (k - 0.5) * 1.5 : 0) + 0.42, y + 2.6, 2.76, 'paint#2a2218');
  });
  b.pyramid(x, 19.78, 0.7, 6, 6, 2.2, roof);
}
// an old house of the hill town: stone, narrow, green shutters, flower pots at the door
function borgoHouse(b, soup, rnd, v, sign) {
  const stone = ['rubble#d4b58a', 'stone#d8bc90', 'rubble#c8a878', 'plaster#d8a878'][v];
  house(b, rnd, { w: [6.6, 7.8, 5.8, 7][v], d: 7, floors: [3, 2, 3, 3][v], fh: 3, wall: stone, win: `shutters#${['4a6a4a', '6a4a32', '3f5a4a', '7a5a3a'][v]}`, frame: 'stone#e0d2b4', trim: 'stone#c8b494', roof: 'tile', roofMat: 'tile#c07850', rise: 1.2, bays: v === 2 ? 2 : 3, door: v === 1 ? 0 : 1, sign, plinth: 'rubble#a8947a' });
  const w = [6.6, 7.8, 5.8, 7][v];
  for (const s of [-1, 1]) {
    const x = s * (w / 2 - 0.55);
    pot(b, x, 4.0);
    mass(soup, rnd, { x, y: 0.75, z: 4.0, rx: 0.3, ry: 0.32, rz: 0.3, n: 8, size: 0.38, cell: s > 0 ? LEAF.flower : LEAF.herb, colours: s > 0 ? ['#d82a3a'] : ['#4a7a2a'] });
  }
}
// the gate of the town walls
// The way into a hill town as at Pienza or Montepulciano: a gatehouse of warm sandstone with a brick
// arch, a dwelling over it under a low tiled roof, and the town wall running off both sides with
// houses standing above it.
function townGate(b, soup, rnd) {
  const w = 'stone#d6b98c', t = 'stone#e6d6b4', br = 'brick#c08460';
  for (const s of [-1, 1]) {
    b.box(s * 5.2 - 1.6, -3, -2, s * 5.2 + 1.6, 7.6, 2, w, { top: false });
    b.box(s * 4.0 - 0.5, 3.2, -2.14, s * 4.0 + 0.5, 3.5, 2.14, t, { bottom: true });
  }
  archWall(b, { x0: -3.6, x1: 3.6, z0: -2, z1: 2, h: 6.2, spring: 3.4, top: 7.6, mat: w, under: br, seg: 16 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI, c = ((i + 1) / 16) * Math.PI;
    for (const z of [-2.02, 2.02]) b.beam(V(Math.cos(a) * 3.85, 3.4 + Math.sin(a) * 3.05, z), V(Math.cos(c) * 3.85, 3.4 + Math.sin(c) * 3.05, z), 0.42, i % 2 ? br : t);
  }
  b.box(-6.8, 7.6, -2, 6.8, 11, 2, 'stone#d9bd90', { top: false });
  b.box(-6.95, 7.45, -2.15, 6.95, 7.68, 2.15, t, { bottom: true });
  b.box(-7.05, 11, -2.3, 7.05, 11.25, 2.3, t, { bottom: true });
  b.hip(0, 11.25, 0, 13.8, 4.3, 1.5, 'tile#bc744c', { over: 0.55 });
  for (const z of [-2.03, 2.03]) {
    for (const x of [-4.6, -1.9, 1.9, 4.6]) {
      b.box(x - 0.62, 8.35, z - 0.05, x + 0.62, 10.35, z + 0.05, t);
      b.quad(V(x - 0.45, 8.5, z * 1.033), V(x + 0.45, 8.5, z * 1.033), V(x + 0.45, 10.15, z * 1.033), V(x - 0.45, 10.15, z * 1.033), 'window', { double: true });
      for (const k of [-1, 1]) b.box(x + k * 0.72 - 0.23, 8.45, z - 0.09, x + k * 0.72 + 0.23, 10.2, z + 0.09, 'wood#4a6248');
      b.box(x - 0.7, 8.2, z - 0.14, x + 0.7, 8.38, z + 0.14, t, { bottom: true });
    }
    // a weathered carved shield over the arch
    b.box(-0.55, 7.75, z - 0.08, 0.55, 8.9, z + 0.08, t).box(-0.34, 7.95, z - 0.12, 0.34, 8.65, z + 0.12, 'stone#b89a72');
  }
  // the wall with its stone coping, and the town standing behind and above it
  for (const s of [-1, 1]) {
    b.box(s * 15.4 - 8.6, -6, -1.2, s * 15.4 + 8.6, 4.6, 0.7, 'stone#cfae84', { top: false });
    b.box(s * 15.4 - 8.65, 4.6, -1.3, s * 15.4 + 8.65, 4.85, 0.82, t, { bottom: true });
    for (const [x, floors, ww, col2, z] of [[10.6, 3, 7, '#dcb286', -5.4], [17.8, 2, 7.2, '#e6c696', -6.4]]) {
      b.at(s * x, 1.6, z, 0, () => house(b, rnd, { w: ww, d: 7, floors, fh: 2.8, bays: 2, wall: `plaster${col2}`, win: 'shutters#4e6446', frame: 'stone#e4d6b8', trim: 'stone#d8c6a0', roof: 'tile', roofMat: 'tile#bc744c', rise: 1.3, door: 0, base: 7, plinth: w, sideBays: 2 }));
    }
    for (let i = 0; i < 26; i++) card(soup, LEAF.ivy, V(s * 8.4 + (rnd() - 0.5) * 3, rnd() * rnd() * 4.6, 0.78 + rnd() * 0.12), 0.95, 0.95, col(['#4c6a2a', '#5c7a30', '#3e5a24'][i % 3]), V(s * 8.4, 1.5, -1), rnd() - 0.5, rnd() - 0.5, rnd() * 6);
  }
}
// a whole walled town on its hill, to be seen from across the fields
function hillTown(b, soup, rnd) {
  const prof = [[62, -26], [46, -8], [34, 4], [27, 11], [24, 13]];
  b.lathe(0, 0, 0, prof, 'leaf#8a9a4a', { seg: 28 });
  b.lathe(0, 13, 0, [[24, 0], [23.6, 4.4]], 'rubble#c8a87c', { seg: 28 });
  b.cyl(0, 16.6, 0, 23.6, 23.6, 0.3, 'paving#c4ac88', { seg: 28 });
  for (let i = 0; i < 46; i++) {
    const a = i * 2.39996, r = 3 + Math.sqrt(i / 46) * 18.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const wdt = 3.6 + rnd() * 3, h = 4 + rnd() * 4.5 + (r < 9 ? 3 : 0), m = ['rubble#d4b58a', 'plaster#d8a878', 'stone#dcc096', 'plaster#e0c090'][i % 4];
    b.at(x, 16.8, z, a + rnd(), () => {
      b.box(-wdt / 2, 0, -2.2, wdt / 2, h, 2.2, m, { top: false });
      b.gable(0, h, 0, wdt, 4.4, 1.2, 'tile#c07c52', { over: 0.2, wall: m, ridge: false });
      for (let k = 0; k < 2; k++) for (let j = 0; j < Math.floor(h / 2.6); j++) b.quad(V(-wdt / 4 + k * wdt / 2 - 0.3, 1 + j * 2.6, 2.23), V(-wdt / 4 + k * wdt / 2 + 0.3, 1 + j * 2.6, 2.23), V(-wdt / 4 + k * wdt / 2 + 0.3, 2.2 + j * 2.6, 2.23), V(-wdt / 4 + k * wdt / 2 - 0.3, 2.2 + j * 2.6, 2.23), 'window');
    });
  }
  // campanile, dome and the town hall tower
  b.box(-2, 16, -2, 2, 38, 2, 'stone#d8c098');
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.at(0, 0, 0, ry, () => b.box(-0.8, 32.5, 1.9, 0.8, 35.8, 2.05, 'paint#2a2018'));
  b.pyramid(0, 38, 0, 4.6, 4.6, 3.6, 'tile#a8684a');
  b.cyl(8, 16.6, -4, 4.4, 4.4, 8, 'stone#dcc49c', { seg: 12 });
  b.dome(8, 24.6, -4, 4.6, 'tile#b8704a', { seg: 16, steps: 6 });
  b.box(-11, 16, 3, -7.6, 31, 6.4, 'brick#c89a78');
  for (let i = 0; i < 3; i++) b.box(-10.9 + i * 1.2, 31, 3, -10.4 + i * 1.2, 32, 6.4, 'brick#c89a78');
  for (let i = 0; i < 90; i++) {
    const a = rnd() * TAU, r = 27 + rnd() * 28, y = r < 34 ? lerp(11, 4, (r - 27) / 7) : r < 46 ? lerp(4, -8, (r - 34) / 12) : lerp(-8, -22, (r - 46) / 16);
    mass(soup, rnd, { x: Math.cos(a) * r, y: y + 1.6, z: Math.sin(a) * r, rx: 2, ry: i % 5 === 0 ? 5 : 1.8, rz: 2, n: 5, size: 3, cell: i % 5 === 0 ? LEAF.needle : LEAF.broad, colours: i % 5 === 0 ? ['#2f4a24'] : ['#5a7436', '#6c8440', '#7e8c58'] });
  }
}
function tractor(b) {
  const tyre = (x, z, r, w) => { const g = new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2); b.mesh(g, 'paint#1a1a1c', new THREE.Matrix4().makeTranslation(x, r, z)); const h = new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.04, 12).rotateZ(Math.PI / 2); b.mesh(h, 'paint#d8c030', new THREE.Matrix4().makeTranslation(x, r, z)); g.dispose(); h.dispose(); };
  for (const s of [-1, 1]) { tyre(s * 0.82, 0.8, 0.78, 0.42); tyre(s * 0.68, -1.05, 0.42, 0.26); }
  const red = 'paint#c4321f';
  b.box(-0.42, 0.62, -1.5, 0.42, 1.28, 0.1, red, { bottom: true }).box(-0.46, 0.7, 0.1, 0.46, 1.0, 1.2, red, { bottom: true });
  for (const s of [-1, 1]) b.box(s * 0.82 - 0.26, 1.55, 0.2, s * 0.82 + 0.26, 1.66, 1.4, red);
  b.cyl(-0.3, 1.28, -0.5, 0.06, 0.06, 1.0, 'metal#3a3a3a', { seg: 8 });
  b.box(-0.24, 1.0, 0.7, 0.24, 1.12, 1.1, 'paint#222222').box(-0.24, 1.12, 1.05, 0.24, 1.6, 1.13, 'paint#222222');
  for (const [x, z] of [[-0.62, 0.15], [0.62, 0.15], [-0.62, 1.35], [0.62, 1.35]]) b.beam(V(x, 1.0, z), V(x, 2.55, z), 0.05, 'metal#2c3034');
  b.box(-0.68, 2.55, 0.08, 0.68, 2.65, 1.42, red);
  b.beam(V(0, 1.3, 0.15), V(0, 1.55, 0.55), 0.04, 'metal#222222');
}
function barrel(b, x, y, z, r = 0.45) {
  b.lathe(x, y, z, [[r * 0.82, 0], [r, r * 0.55], [r * 1.05, r], [r, r * 1.45], [r * 0.82, r * 2]], 'wood#8a5a34', { seg: 14 });
  b.cyl(x, y + r * 2 - 0.03, z, r * 0.8, r * 0.8, 0.03, 'wood#6a4426', { seg: 14 });
  for (const k of [0.25, 0.7, 1.3, 1.75]) b.lathe(x, y + r * k, z, [[r * (k === 0.7 || k === 1.3 ? 1.055 : 0.94), 0], [r * (k === 0.7 || k === 1.3 ? 1.055 : 0.94), 0.05]], 'metal#4a4a4a', { seg: 14 });
}
function fence(b) { for (const x of [-2, 0, 2]) b.beam(V(x, -0.3, 0), V(x, 1.05, 0), 0.11, 'wood#9a8468'); for (const y of [0.55, 0.95]) b.beam(V(-2, y, 0), V(2, y, 0), 0.07, 'wood#a89474'); }

function tsInit(assets, kit) {
  const T = toolbox(assets, kit, 202, 'ts');
  const P = T.parts;
  const boardIt = board(kit, { bg: '#e8d8b4', fg: '#4a2a18' });
  const signs = {
    pec: boardIt('PECORINO DI PIENZA', { w: 2.6 }), vino: boardIt('CANTINA · VENDITA DIRETTA', { bg: '#4a1a20', fg: '#f0e0c0', w: 3 }),
    olio: boardIt('OLIO DEL FRANTOIO', { bg: '#3a4a24', fg: '#f4ecd0' }), eno: boardIt('ENOTECA', { bg: '#5a1a1a', fg: '#f4e4c0', w: 2 }),
    ali: boardIt('ALIMENTARI', { bg: '#2f4a3a', fg: '#f4ecd8', w: 2.2 }), for: boardIt('FORNO · PANIFICIO', { w: 2.4 }), tra: boardIt('TRATTORIA', { bg: '#6a3a20', fg: '#f8ecd0', w: 2.2 }),
  };
  for (let v = 0; v < 2; v++) T.green(`podere${v}`, (b, s) => podere(b, s, kit.rng(21 + v), v));
  T.make('chapel', chapel);
  T.make('abbey', abbey);
  [signs.ali, signs.eno, signs.for, signs.tra].forEach((sg, v) => T.green(`casa${v}`, (b, s) => borgoHouse(b, s, kit.rng(31 + v), v, sg)));
  [0, 1, 2].forEach((v) => T.green(`borgo${v}`, (b, s) => borgoHouse(b, s, kit.rng(41 + v), v, null)));
  T.green('gate', (b, s) => townGate(b, s, kit.rng(91)));
  T.green('town', (b, s) => hillTown(b, s, kit.rng(5)));
  T.leaves('wheat', (s, rnd) => wheatPatch(s, rnd), { detail: true });
  T.leaves('wheatbig', (s, rnd) => wheatPatch(s, rnd, { w: 7, n: 24, h: 0.7 }), { detail: true });
  T.green('vine', (b, s) => vineRow(b, s, kit.rng(51)), (b, s) => vineRow(b, s, kit.rng(51), { lite: true }), { castShadow: false });
  T.green('sun', (b, s) => sunflowers(b, s, kit.rng(52)), (b, s) => sunflowers(b, s, kit.rng(52), { lite: true }), { castShadow: false });
  T.make('bale', hayBale);
  T.make('tractor', tractor);
  T.make('fence', fence);
  T.leaves('rose', (s, rnd) => { mass(s, rnd, { y: 0.55, rx: 0.45, ry: 0.5, rz: 0.45, n: 10, size: 0.5, cell: LEAF.herb, colours: ['#3f6a24'] }); mass(s, rnd, { y: 0.75, rx: 0.4, ry: 0.35, rz: 0.4, n: 9, size: 0.42, cell: LEAF.flower, colours: ['#d8202c', '#e83a48'] }); });
  T.green('pecstall', (b, s) => {
    const rnd = kit.rng(61);
    stall(b, rnd, { goods: ['#e8c06a'], cloth: '#7a2a20', stripe: '#f0e4c8', sign: signs.pec, size: 0.01 });
    for (let i = 0; i < 14; i++) b.cyl(-0.95 + (i % 7) * 0.31, 1.02 + Math.floor(i / 7) * 0.12, -0.2 + (i % 2) * 0.28, 0.14, 0.14, 0.1, `paint${['#e8c878', '#a8622c', '#d89a48', '#5a3420'][i % 4]}`, { seg: 12 });
    for (let i = 0; i < 6; i++) b.lathe(-0.8 + i * 0.3, 0.9, 0.45, [[0.055, 0], [0.06, 0.2], [0.018, 0.27], [0.018, 0.36]], 'glass#3a1a1c', { seg: 8 });
    for (const x of [-1.6, 1.6]) { pot(b, x, 0.2, { r: 0.3, h: 0.45 }); mass(s, rnd, { x, y: 0.75, z: 0.2, rx: 0.35, ry: 0.3, rz: 0.35, n: 8, size: 0.4, cell: LEAF.needle, colours: ['#6a8456'] }); }
  });
  T.make('cantina', (b) => {
    b.box(-6, -3, -4, 6, 0.1, 0.4, 'rubble#b8a080');
    b.facade({ x0: -5.5, x1: 5.5, y0: 0.1, z: 0, floors: 1, fh: 4, bays: 3, wall: 'rubble#d0b088', win: 'shutters#5a3a28', ww: 0.3, wh: 0.34, frame: 'stone#dcccac', door: 1, doorFill: 'door#5a3420' });
    b.box(-5.5, 0.1, -3.8, 5.5, 4.1, -0.2, 'rubble#d0b088');
    b.gable(0, 4.1, -2, 11, 4.2, 1.4, 'tile#bc7850', { over: 0.4, wall: 'rubble#d0b088' });
    b.sign(signs.vino, 0, 3.66, 0.12, { width: 4 });
    for (const x of [-4.4, -3.4, 3.4, 4.4]) barrel(b, x, 0.1, 0.9);
    barrel(b, -3.9, 1.0, 0.9);
    barrel(b, 2.2, 0.1, 1.4, 0.42);
    for (let i = 0; i < 4; i++) b.lathe(1.95 + i * 0.18, 0.94, 1.4, [[0.055, 0], [0.06, 0.2], [0.018, 0.27], [0.018, 0.36]], 'glass#2a3a1c', { seg: 8 });
  });
  T.make('frantoio', (b) => {
    // the old olive press: millstones on their bed beside jars of oil
    b.cyl(0, -0.3, 0, 1.6, 1.6, 1.0, 'stone#b8a888', { seg: 18 });
    for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(0.85, 0.85, 0.4, 18).rotateZ(Math.PI / 2); b.mesh(g, 'stone#a89878', new THREE.Matrix4().makeTranslation(s * 0.6, 1.55, 0)); g.dispose(); }
    b.cyl(0, 0.7, 0, 0.12, 0.1, 1.9, 'wood#6a4a30', { seg: 8 });
    for (const x of [-2.6, -3.4, 2.7]) b.lathe(x, 0, 0.6, [[0.2, 0], [0.48, 0.5], [0.42, 0.95], [0.2, 1.12], [0.26, 1.2]], 'tile#c47448', { seg: 12 });
    b.beam(V(2.2, 0, -0.8), V(2.2, 1.8, -0.8), 0.1, 'wood#6a4a30');
    b.sign(signs.olio, 2.2, 2.0, -0.74, { width: 2.2 });
  });
  T.make('well', (b) => {
    b.cyl(0, -0.3, 0, 1.25, 1.25, 1.25, 'stone#d4c4a0', { seg: 8 });
    b.cyl(0, 0.95, 0, 0.9, 0.9, 0.02, 'paint#181410', { seg: 8 });
    b.lathe(0, 0.95, 0, [[1.4, 0], [1.4, 0.14], [0.9, 0.14]], 'stone#e4d8bc', { seg: 8, flat: true });
    for (const s of [-1, 1]) b.cyl(s * 1.05, 1.0, 0, 0.14, 0.12, 2.0, 'stone#d4c4a0', { seg: 8 });
    b.box(-1.35, 3.0, -0.22, 1.35, 3.32, 0.22, 'stone#e4d8bc');
    b.tri(V(-1.35, 3.32, 0.2), V(1.35, 3.32, 0.2), V(0, 3.95, 0.2), 'stone#d4c4a0');
    b.tri(V(1.35, 3.32, -0.2), V(-1.35, 3.32, -0.2), V(0, 3.95, -0.2), 'stone#d4c4a0');
    b.beam(V(0, 3.0, 0), V(0, 1.6, 0), 0.02, 'metal#3a3a3a');
    b.lathe(0, 1.3, 0, [[0.14, 0], [0.19, 0.3]], 'metal#5a5a52', { seg: 10 });
  });
  T.make('lampost', (b) => lantern(b, 0, 0, { h: 3.2 }));
  T.make('cafe', (b) => bistro(b, 0, 0, { cloth: '#c8402a', chair: 'wood#8a6038' }));
  T.make('umb', (b) => parasol(b, 0, 0, '#e8dcc0', { r: 1.4, h: 2.4 }));
  T.make('bench', (b) => bench(b, 0, 0));
  T.make('signpost', (b) => {
    b.cyl(0, -0.2, 0, 0.05, 0.05, 3, 'metal#8a9096', { seg: 7 });
    const brown = board(kit, { bg: '#7a4a24', fg: '#ffffff', w: 1.9, h: 0.34, size: 0.19, lit: 0.1 });
    [brown('Strada del Vino'), brown('Abbazia · 2 km'), brown('Centro storico')].forEach((r, i) => b.sign(r, 0.6, 2.8 - i * 0.4, 0.06, { width: 1.7 }));
  });

  // fields: each block of land has its own crop
  const field = (s, d) => { const i = Math.floor((s + 60 * noise(d / 70, 3)) / 150), j = Math.floor((Math.abs(d) + 30 * noise(s / 90, 8)) / 85) * (d < 0 ? -1 : 1); return hash(i * 13.1 + j * 77.7); };

  const populate = (f) => {
    const half = f.half;
    const r = kit.rng(f.k * 97 + 3);
    // standing wheat, ripe, filling the near fields
    for (let s = f.s0; s < f.s0 + f.length; s += 3) {
      const id = f.segmentAt(s).id;
      if (id !== 'crete' && id !== 'colli') continue;
      for (const side of [-1, 1]) {
        for (let d = half + 4.2; d < half + 24; d += 3.1) {
          if (field(s, side * d) < 0.62 && f.free(s, side * d, 1.5)) f.put('ts_wheat', s + r() * 1.4, side * (d + r()), { rot: r() * 6, sink: 0.05 });
        }
        for (let d = half + 27; d < half + 62; d += 7) if ((s - f.s0) % 6 === 0 && field(s, side * d) < 0.62 && f.free(s, side * d, 3)) f.put('ts_wheatbig', s + r() * 2, side * (d + r() * 2), { rot: r() * 6, sink: 0.08 });
      }
    }
    // vineyards: rows across the slope, a rose at the head of each row
    grid(f, 2.6, 0, (s, i) => {
      if (f.segmentAt(s).id !== 'vigne') return;
      for (const side of [-1, 1]) {
        if (noise(s / 190, side * 9) < 0.28) continue;
        if (i % 14 === 0) continue;
        for (let k = 0; k < 9; k++) {
          const d = half + 5.4 + k * 4.02;
          if (f.free(s, side * d, 1)) f.put('ts_vine', s, side * d, { rot: f.heading(s), sink: 0.05 });
        }
        if (f.free(s, side * (half + 2.9), 0.4)) f.put('ts_rose', s, side * (half + 2.9), { scale: 0.8 + hash(i * side) * 0.3 });
      }
    });
    // sunflower country beside the olive road
    grid(f, 2.5, 1, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id !== 'olivi' && id !== 'crete') return;
      for (const side of [-1, 1]) {
        if (!(id === 'olivi' ? side > 0 && noise(s / 210, 2) > 0.42 : field(s, side * 20) > 0.84)) continue;
        for (let k = 0; k < 8; k++) {
          const d = half + 4.6 + k * 2.5;
          if (f.free(s, side * d, 1.5)) f.put('ts_sun', s + hash(i + k * 3) * 0.8, side * d, { rot: f.heading(s) + (hash(i * k) - 0.5) * 0.4, sink: 0.05, scale: 0.9 + hash(i * 3 + k) * 0.25 });
        }
      }
    });
    // white rail fences along the pasture
    grid(f, 4, 0, (s, i) => {
      const id = f.segmentAt(s).id;
      if ((id === 'crete' || id === 'colli') && noise(i / 14, 5) > 0.62 && f.free(s, half + 2.6, 0.3)) f.put('ts_fence', s, half + 2.6, { rot: Math.PI / 2 + f.heading(s) });
    });
    // the town: houses wall to wall on the uphill side, low and open towards the valley
    grid(f, 7.2, 3, (s, i) => {
      const seg = f.segmentAt(s);
      if (seg.id !== 'borgo') return;
      for (const side of [1, -1]) {
        if (side < 0 && noise(s / 70, 4) < 0.62) continue;
        const d = side * (half + seg.pavement + 4.6);
        if (!f.free(s, d, 3.6)) continue;
        const v = (hash(i * 5.3 + side) * 4) | 0, shop = side > 0 && i % 3 === 0;
        f.put(shop ? `ts_casa${v}` : `ts_borgo${v % 3}`, s, d, { face: 'road', y: f.roadY(s) - 0.15, scale: [(7.25 / [6.6, 7.8, 5.8, 7][shop ? v : v % 3]), 0.95 + hash(i + side) * 0.16, 1] });
        if (side > 0 && i % 2 === 0) f.put(`ts_borgo${(v + 1) % 3}`, s + 2, d + 11, { face: 'road', y: f.roadY(s) + 3.5 });
        if (side > 0 && i % 4 === 1) f.put(`ts_borgo${(v + 2) % 3}`, s, d + 20, { face: 'road', y: f.roadY(s) + 8 });
      }
      if (i % 3 === 1) f.put('ts_lampost', s, half + 0.7, { y: f.roadY(s) });
    });
  };

  const put = (f, name, ds, d, o = {}) => f.put(name, f.at + ds, d, o);
  const cypressAt = (f, s, d, h, w = 1) => { if (!f.route.lib.forest) return; plantTree(f, 'cypress', f.roadX(s) + d, f.groundY(s, d) - 0.2, -(s - f.zero), h, { rot: (s % 7), width: w, pick: (s * 0.37) % 1 }); };
  const events = {
    podere(f, p) {
      const side = p.side || 1, H = f.half;
      const d = side * (H + 34), s = f.at + 6;
      put(f, `ts_podere${p.v || 0}`, 6, d, { face: 'road', y: f.groundY(s, d) + 0.4 });
      // the drive, lined with cypresses
      for (let k = 0; k < 7; k++) for (const e of [-3.4, 3.4]) if (k || true) cypressAt(f, s + e, side * (H + 6 + k * 3.4), 6.5 + (k % 3), 1);
      for (const [ds, dd] of [[-13, 3], [13, 0], [-11, 8]]) cypressAt(f, s + ds, d + side * dd, 10 + (ds % 3), 1.1);
    },
    chapel(f) {
      const d = f.half + 17, y = f.groundY(f.at + 4, d) + 0.7;
      put(f, 'ts_chapel', 4, d, { face: 'road', y });
      for (const [ds, dd, h] of [[-4, -3, 12], [12, -3, 11.5], [-8, 4, 8], [16, 5, 9], [-10, 6, 7]]) cypressAt(f, f.at + ds, d + dd, h, 1.15);
      for (let i = 0; i < 24; i++) f.put('ts_wheat', f.at - 12 + i * 1.4, f.half + 4.5 + (i % 3) * 2.4, { rot: i });
    },
    grove(f) {
      // the oval wood of cypresses alone among the wheat
      const c = -(f.half + 34);
      for (let i = 0; i < 46; i++) {
        const a = i * 2.39996, r = Math.sqrt(i / 46);
        cypressAt(f, f.at + 10 + Math.cos(a) * r * 17, c + Math.sin(a) * r * 9, 9 + f.rnd() * 4, 1.1);
      }
    },
    bales(f, p) {
      const side = p.side || -1;
      for (let i = 0; i < 16; i++) { const s = f.at + f.rnd() * 110, d = side * (f.half + 8 + f.rnd() * 46); f.put('ts_bale', s, d, { rot: f.rnd() * 6, sink: 0.12, scale: 1.05 }); }
      for (let i = 0; i < 3; i++) f.put('ts_bale', f.at + 40 + i * 1.4, side * (f.half + 4.6), { rot: 0.2 * i });
    },
    tratturo(f) {
      // the famous zigzag lane climbing the clay hill between its cypresses
      const side = -1, pts = [];
      for (let k = 0; k <= 72; k++) {
        const t = k / 72, seg = t * 5, i = Math.floor(seg), u = seg - i;
        const s = f.at + (i % 2 ? 1 - u : u) * 46 + t * 14, d = side * (f.half + 34 + t * 80);
        pts.push([s, d, f.groundY(s, d) + 0.25 + 9 * smooth(0.15, 1, t)]);
      }
      const base = f.roadX(f.at);
      f.build((b) => {
        const Q = ([s, d, y], o = 0) => V(f.roadX(s) + d - base, y, -(s - f.at) + o);
        for (let k = 0; k < pts.length - 1; k++) {
          const a = pts[k], c = pts[k + 1];
          const q = [Q(a, 2), Q(c, 2), Q(c, -2), Q(a, -2)];
          b.quad(q[0], q[1], q[2], q[3], 'paving#e8d4a8', { double: true });
          // the bank under the lane, down into the slope
          b.quad(Q(a, 2).setY(a[2] - 9), Q(c, 2).setY(c[2] - 9), q[1].clone(), q[0].clone(), 'leaf#b49c5c', { double: true });
        }
      }, f.at, 0, { y: 0 });
      const forest = f.route.lib.forest;
      for (let k = 0; k < pts.length; k += 2) {
        const [s, d, y] = pts[k];
        if (forest) plantTree(f, 'cypress', f.roadX(s) + d, y - 0.4, -(s - f.zero) - 3.2, 6.5, { rot: k, pick: (k % 5) / 5 });
      }
      const top = pts[pts.length - 1];
      put(f, 'ts_podere1', top[0] - f.at + 12, top[1] - 6, { y: top[2] - 0.6, rot: Math.PI / 2 });
    },
    pecorino(f) {
      put(f, 'ts_pecstall', 3, f.half + 3.2, { face: 'road', y: f.groundY(f.at + 3, f.half + 3) });
      put(f, 'ts_podere0', 12, f.half + 22, { face: 'road', y: f.groundY(f.at + 12, f.half + 22) + 0.3 });
      put(f, 'ts_signpost', -6, f.half + 1.4, { face: 'driver', y: f.roadY(f.at - 6) - 0.1 });
    },
    cantina(f) {
      put(f, 'ts_cantina', 5, f.half + 8.5, { face: 'road', y: f.roadY(f.at + 5) - 0.2 });
      for (let i = 0; i < 6; i++) { cypressAt(f, f.at - 6 - i * 3.5, f.half + 6, 7, 1); cypressAt(f, f.at + 17 + i * 3.5, f.half + 6, 7, 1); }
    },
    viale(f) {
      // the head of the avenue: two brick gate piers
      for (const side of [-1, 1]) f.build((b) => {
        b.box(-0.7, -1, -0.7, 0.7, 3.4, 0.7, 'brick#c4825c').box(-0.9, 3.4, -0.9, 0.9, 3.65, 0.9, 'stone#e0d4b8').dome(0, 3.65, 0, 0.42, 'stone#e0d4b8', { seg: 12, steps: 4 });
      }, f.at, side * (f.half + 2), { y: f.roadY(f.at) - 0.1 });
    },
    tractor(f) {
      const s = f.at + 4;
      put(f, 'ts_tractor', 4, f.half + 4, { y: f.groundY(s, f.half + 4), rot: 0.4 });
      for (let i = 0; i < 7; i++) f.put('ts_bale', f.at + 12 + i * 3, f.half + 7 + (i % 2) * 2, { rot: f.rnd() * 6, sink: 0.1 });
    },
    frantoio(f) {
      put(f, 'ts_frantoio', 6, f.half + 6, { face: 'road', y: f.groundY(f.at + 6, f.half + 6) });
      put(f, 'ts_podere0', 8, f.half + 20, { face: 'road', y: f.groundY(f.at + 8, f.half + 20) + 0.3 });
    },
    abbazia(f) {
      const d = -(f.half + 38), s = f.at + 10, y = f.roadY(f.at) - 1;
      f.build((b) => b.box(-19, -16, -22, 19, 0, 17, 'leaf#a89858'), s, d, { face: 'road', y });
      put(f, 'ts_abbey', 10, d, { face: 'road', y });
      for (const [ds, dd] of [[-22, -6], [-25, 4], [30, 0], [33, -10], [28, 10]]) cypressAt(f, f.at + ds, d + dd, 12, 1.1);
    },
    sunfield(f) {
      for (let s = f.at; s < f.at + 70; s += 2.5) for (let k = 0; k < 11; k++) {
        const d = -(f.half + 3.8 + k * 2.4);
        f.put('ts_sun', s + (k % 2), d, { rot: f.heading(s) + (f.rnd() - 0.5) * 0.4, scale: 0.9 + f.rnd() * 0.25, sink: 0.05 });
      }
    },
    borgoview(f, p) {
      // far enough ahead that the hill town stays in view as one climbs towards it
      const side = p.side || -1, d = side * (p.d || 135);
      put(f, 'ts_town', 170, d, { y: Math.max(f.roadY(f.at) - 4, f.groundY(f.at + 170, d) - 7), rot: side * 0.4 });
    },
    porta(f) {
      f.put('ts_gate', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) });
    },
    piazza(f) {
      put(f, 'ts_well', 6, -(f.half + 7), { y: f.roadY(f.at) - 0.1 });
      for (let i = 0; i < 4; i++) { put(f, 'ts_cafe', 14 + i * 3, -(f.half + 3.6), { y: f.roadY(f.at + 14 + i * 3) - 0.05, rot: f.heading(f.at) + Math.PI / 2 }); if (i % 2 === 0) put(f, 'ts_umb', 15.5 + i * 3, -(f.half + 4.2), { y: f.roadY(f.at + 15) - 0.1 }); }
      for (const ds of [-2, 30]) put(f, 'ts_bench', ds, -(f.half + 6), { face: 'road', y: f.roadY(f.at + ds) - 0.1 });
      f.build((b) => wallLow(b, 34), f.at + 14, -(f.half + 10), { y: f.roadY(f.at) - 0.2, face: 'road' });
      for (const ds of [-4, 8, 26, 36]) cypressAt(f, f.at + ds, -(f.half + 12), 8, 1);
    },
    enoteca(f) {
      put(f, 'ts_casa1', 4, f.half + 5.4, { face: 'road', y: f.roadY(f.at + 4) - 0.15, scale: 1.02 });
      for (let i = 0; i < 3; i++) f.build((b) => { barrel(b, 0, 0, 0); b.cyl(0, 0.92, 0, 0.55, 0.55, 0.04, 'wood#a07c50', { seg: 14 }); b.lathe(0.1, 0.96, 0, [[0.055, 0], [0.06, 0.2], [0.018, 0.27], [0.018, 0.36]], 'glass#3a1a1c', { seg: 8 }); }, f.at + i * 3, f.half + 1.9, { y: f.roadY(f.at + i * 3) });
    },
    stemma(f) {
      for (const side of [-1, 1]) put(f, 'ts_signpost', 0, side * (f.half + 1.5), { face: 'driver', y: f.roadY(f.at) - 0.1 });
      for (let i = 0; i < 8; i++) cypressAt(f, f.at + i * 4, -(f.half + 5.5), 6 + (i % 3), 1);
    },
  };
  function wallLow(b, L) { b.box(-L / 2, -6, -0.3, L / 2, 0.9, 0.3, 'rubble#c8ac84').box(-L / 2, 0.9, -0.4, L / 2, 1.05, 0.4, 'stone#dccca8'); }

  return {
    parts: P, populate, events,
    backdrop(b) {
      // fold after fold of hills going blue, and the old volcano of Monte Amiata
      b.range({ r0: 950, r1: 1500, na: 900, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * (16 + 46 * Math.max(0, b.fbm(x / 340, z / 340) + 0.35)) },
        { rock: '#9a9460', rock2: '#b4a468', veg: '#4e6230', vegLine: 46, vegAmt: 0.55, haze: 0.42, bump: 0.3, mist: 0.4 }, -26);
      b.range({ r0: 1600, r1: 2300, na: 720, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * (40 + 80 * Math.max(0, b.fbm(x / 520, z / 520) + 0.3)) },
        { rock: '#8a8a70', veg: '#46603a', vegLine: 300, vegAmt: 0.8, haze: 0.66, bump: 0.3 }, -28);
      b.range({ r0: 2350, r1: 2850, na: 600, nr: 10, height: (x, z, th, t) => b.crest(t, x, z) * (60 + 210 * Math.exp(-((b.angle(th, -118 * b.DEG) / 0.22) ** 2))) },
        { rock: '#8890a0', veg: '#54685a', vegLine: 400, vegAmt: 0.7, haze: 0.74, bump: 0.3 }, -30);
    },
  };
}

// the colour of each field: ripe wheat, fresh green, ploughed clay, lucerne
const TS_FIELD = [['meadow', [2.0, 1.55, 0.62]], ['meadow', [2.15, 1.7, 0.72]], ['meadow', [1.85, 1.45, 0.62]], ['meadow', [0.86, 1.14, 0.5]], ['soil', [1.25, 0.98, 0.7]], ['meadow', [1.15, 1.25, 0.56]]];
const tsFields = (s, d, y, ry) => {
  const a = Math.abs(d);
  if (a < 6.4) return null;
  const i = Math.floor((s + 60 * noise(d / 70, 3)) / 150), j = Math.floor((a + 30 * noise(s / 90, 8)) / 85) * (d < 0 ? -1 : 1);
  const h = hash(i * 13.1 + j * 77.7);
  return TS_FIELD[h < 0.62 ? (hash(i * 3 + j) * 3) | 0 : 3 + ((h - 0.62) / 0.38 * 3 | 0)];
};
const TS_LAND = { verge: ['soil', [1.1, 0.95, 0.7]], land: ['meadow', [1.3, 1.25, 0.62]], at: tsFields };
const TS_GRASS = [
  { kind: 'grass', per100: 70, d: [3.6, 6], h: [0.25, 0.6], tint: '#d8c878' },
  { kind: 'poppy', per100: 46, d: [3.8, 8], h: [0.25, 0.5] },
  { kind: 'daisy', per100: 16, d: [4, 9], h: [0.2, 0.4] },
];

const TOSCANA = {
  id: 'it-toscana', country: 'Ý', name: 'Toscana · Val d’Orcia', flag: '🇮🇹', continent: 'europe', leftHand: false,
  blurb: 'Đồi lúa vàng, hàng bách thẳng tắp, vườn nho và phố đá trên đỉnh đồi',
  kind: ['countryside', 'town', 'hills'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.9, shoulder: 0.3, surface: 'asphalt', bend: 0.95, height: TS_H, markings: { centre: 'dashed-white', edge: 'white' } },
  times: { sunset: 5, dawn: 3, day: 3, night: 1 },
  weather: { clear: 7, overcast: 1.5, rain: 0.5, storm: 0, snow: 0, fog: 1.2 },
  air: { tint: '#e8d4b0', mix: 0.14, near: 260, far: 1900 },
  life: [],
  traffic: {
    density: 0.25,
    mix: { hatch: 3, sedan: 1, suv: 1, wagon: 1, van: 0.6, scooter: 1.4, moto: 1, bicycle: 2.2, camper: 0.4 },
  },
  people: { density: 0.25, dress: ['áo sơ mi vải lanh', 'váy hoa', 'mũ cói', 'tạp dề làm rượu', 'đồ đạp xe cổ điển bằng len'], activities: ['đạp xe đường đất', 'thử rượu vang', 'bán phô mai pecorino', 'tỉa nho', 'ngồi ghế đá quảng trường', 'vẽ phong cảnh'] },
  signs: { style: 'vienna', lang: 'it', name: 'PIENZA', alt: 'Val d’Orcia', board: { bg: '#ffffff', fg: '#111111' } },
  authentic: {
    podere: 'Nhà trại đá (podere) có tháp bồ câu và lối vào trồng bách',
    chapel: 'Nhà nguyện Vitaleta nhỏ giữa hai hàng bách, hình ảnh của Val d’Orcia',
    grove: 'Cụm bách hình bầu dục giữa đồng lúa gần San Quirico',
    bales: 'Cuộn rơm tròn sau vụ gặt tháng sáu',
    tratturo: 'Con đường đất ngoằn ngoèo viền bách kiểu La Foce',
    pecorino: 'Phô mai cừu pecorino của Pienza bán ngay ven đường',
    cantina: 'Hầm rượu gia đình bán vang tại chỗ',
    viale: 'Cổng đầu đại lộ bách Bolgheri',
    tractor: 'Máy cày trên đồng mùa gặt',
    frantoio: 'Cối đá ép dầu ô liu và chum đất nung',
    abbazia: 'Tu viện La Mã bằng đá travertine giữa vườn ô liu, như Sant’Antimo',
    sunfield: 'Đồng hoa hướng dương đầu hè',
    borgoview: 'Thị trấn tường thành trên đỉnh đồi như Pienza, Montepulciano',
    porta: 'Cổng thành đá dẫn vào phố cổ',
    piazza: 'Quảng trường nhỏ có giếng đá và quán cà phê',
    enoteca: 'Quán rượu vang với thùng gỗ sồi',
    stemma: 'Biển chỉ đường du lịch nâu kiểu Ý',
    balloons: 'Khinh khí cầu bay trên Val d’Orcia lúc sớm mai',
    animals: 'Đàn cừu cho sữa làm pecorino',
  },
  route: {
    length: 5600, limit: 55,
    zones: [{ from: 0, limit: 55 }, { from: 4650, limit: 30 }],
    blend: 100,
    segments: [
      { at: 0, id: 'crete', name: 'Đồi lúa Val d’Orcia', terrain: sides(tsHills), ground: TS_LAND,
        plants: [...TS_GRASS,
          { kind: 'broad', per100: 1.6, d: [40, 180], h: [6, 10] },
          { kind: 'cypress', per100: 0.8, d: [30, 140], h: [9, 13] },
          { kind: 'bush', per100: 3, d: [20, 110], h: [1.2, 2.4] },
          { kind: 'olive', per100: 1.5, d: [30, 90], h: [3.5, 5] },
        ] },
      { at: 1350, id: 'bolgheri', name: 'Đại lộ bách Bolgheri', terrain: sides(tsFlatter), ground: TS_LAND,
        plants: [...TS_GRASS,
          { kind: 'cypress', every: 6.2, jitter: 0.4, d: [5.5, 5.8], h: [11, 13.5], width: 1.05 },
          { kind: 'olive', per100: 9, d: [14, 60], h: [3.5, 5] },
          { kind: 'broad', per100: 3, d: [60, 160], h: [6, 10] },
          { kind: 'cypress', per100: 1, d: [50, 150], h: [8, 12] },
        ] },
      { at: 2250, id: 'vigne', name: 'Vườn nho Montalcino', terrain: sides(tsFlatter), ground: { ...TS_LAND, at: (s, d) => (Math.abs(d) > 6.4 && Math.abs(d) < 46 ? ['soil', [1.28, 1.02, 0.74]] : tsFields(s, d)) },
        plants: [...TS_GRASS,
          { kind: 'olive', per100: 4, d: [46, 120], h: [3.5, 5] },
          { kind: 'cypress', per100: 1.6, d: [46, 150], h: [9, 13] },
          { kind: 'broad', per100: 3, d: [60, 180], h: [6, 10] },
        ] },
      { at: 3050, id: 'olivi', name: 'Rừng ô liu và tu viện', terrain: sides(tsFlatter), ground: TS_LAND,
        plants: [...TS_GRASS,
          { kind: 'olive', every: 8.5, jitter: 1.5, d: [8, 9], side: 'left', h: [4, 5.2] },
          { kind: 'olive', every: 8.5, jitter: 1.5, d: [17, 18], side: 'left', h: [4, 5.2] },
          { kind: 'olive', every: 8.5, jitter: 1.5, d: [27, 28], side: 'left', h: [4, 5.2] },
          { kind: 'olive', per100: 10, d: [34, 110], h: [3.8, 5] },
          { kind: 'cypress', per100: 1.4, d: [30, 140], h: [9, 13] },
          { kind: 'broad', per100: 2, d: [60, 180], h: [6, 10] },
        ] },
      { at: 3900, id: 'colli', name: 'Đường lên Pienza', terrain: sides(tsHills), ground: TS_LAND,
        plants: [...TS_GRASS,
          { kind: 'cypress', every: 17, jitter: 3, d: [6, 7], side: 'right', h: [9, 12] },
          { kind: 'olive', per100: 6, d: [30, 100], h: [3.8, 5] },
          { kind: 'broad', per100: 3, d: [50, 160], h: [6, 10] },
          { kind: 'pine', per100: 1, d: [40, 120], h: [8, 12] },
        ] },
      { at: 4700, id: 'borgo', name: 'Phố đá Pienza', terrain: sides(tsTown), pavement: 1.8, kerb: '#d0c0a0',
        ground: { pave: ['paving', [1.05, 0.9, 0.68]], verge: ['paving', [1.0, 0.88, 0.68]], land: ['meadow', [1.05, 1.12, 0.55]] },
        plants: [
          { kind: 'olive', per100: 14, d: [20, 70], side: 'left', h: [3.5, 5] },
          { kind: 'cypress', per100: 6, d: [18, 60], side: 'left', h: [8, 12] },
          { kind: 'broad', per100: 6, d: [30, 120], h: [6, 10] },
          { kind: 'cypress', per100: 3, d: [40, 110], side: 'right', h: [8, 12] },
        ] },
    ],
    events: [
      { at: 70, span: 30, kind: 'podere', name: 'Nhà trại đá', params: { side: 1 }, clear: [4, 52] },
      { at: 270, span: 110, kind: 'bales', name: 'Cuộn rơm vàng', params: { side: -1 }, clear: [-12, -3] },
      { at: 480, kind: 'balloons', name: 'Khinh khí cầu', params: { d: -150, count: 5, height: 70 }, lead: 900, trail: 300 },
      { at: 620, span: 24, kind: 'grove', name: 'Cụm bách San Quirico', clear: [-70, -34], lead: 900 },
      { at: 820, span: 20, kind: 'chapel', name: 'Nhà nguyện Vitaleta', clear: [4, 30], lead: 900 },
      { at: 1010, span: 40, kind: 'animals', name: 'Đàn cừu', params: { species: 'sheep', d: -22, count: 22 }, clear: [-38, -9] },
      { at: 1140, span: 60, kind: 'tratturo', name: 'Đường bách ngoằn ngoèo', clear: [-135, -30], lead: 1000, trail: 200 },
      { at: 1345, kind: 'viale', name: 'Đại lộ bách' },
      { at: 1520, span: 40, kind: 'stemma', name: 'Đường vang' },
      { at: 1700, span: 30, kind: 'podere', name: 'Trang trại sau hàng cây', params: { side: -1, v: 1 }, clear: [-52, -4] },
      { at: 1920, kind: 'viale', name: 'Cổng điền trang' },
      { at: 2100, span: 20, kind: 'tractor', name: 'Máy cày', clear: [3, 14] },
      { at: 2300, span: 12, kind: 'cantina', name: 'Hầm rượu vang', clear: [3, 17] },
      { at: 2500, span: 30, kind: 'podere', name: 'Nhà giữa vườn nho', params: { side: -1 }, clear: [-52, -4] },
      { at: 2720, span: 12, kind: 'pecorino', name: 'Phô mai pecorino', clear: [3, 30] },
      { at: 2900, span: 12, kind: 'cantina', name: 'Cantina gia đình', clear: [3, 17] },
      { at: 3100, span: 14, kind: 'frantoio', name: 'Cối ép dầu ô liu', clear: [3, 28] },
      { at: 3320, span: 30, kind: 'abbazia', name: 'Tu viện Sant’Antimo', clear: [-66, -12], lead: 1000, trail: 250 },
      { at: 3540, span: 70, kind: 'sunfield', name: 'Đồng hướng dương', clear: [-32, -3] },
      { at: 3760, span: 24, kind: 'pecorino', name: 'Quầy nông sản', clear: [3, 30] },
      { at: 3900, span: 60, kind: 'borgoview', name: 'Pienza trên đồi', params: { side: -1, d: 135 }, lead: 1200, trail: 500, clear: [-205, -70] },
      { at: 4120, span: 110, kind: 'bales', name: 'Mùa gặt', params: { side: 1 }, clear: [3, 12] },
      { at: 4320, span: 20, kind: 'chapel', name: 'Nhà nguyện bên đường', clear: [4, 30], lead: 900 },
      { at: 4520, span: 40, kind: 'stemma', name: 'Sắp đến thị trấn' },
      { at: 4680, kind: 'porta', name: 'Cổng thành', clear: [-24, 24], lead: 900 },
      { at: 4830, span: 24, kind: 'enoteca', name: 'Enoteca', clear: [3, 10] },
      { at: 5010, span: 36, kind: 'piazza', name: 'Quảng trường giếng đá', clear: [-20, -3] },
      { at: 5200, span: 24, kind: 'enoteca', name: 'Quán vang', clear: [3, 10] },
      { at: 5380, kind: 'porta', name: 'Cổng thành phía tây', clear: [-24, 24] },
      { at: 5500, span: 20, kind: 'grove', name: 'Bách trong chiều' },
    ],
  },
  init: tsInit,
};

/* =====================================================================================
   SANTORINI, late June: from the vine fields of Pyrgos along the caldera rim to Oia, the
   volcano's drowned crater on the left all the way, blue domes and windmills at sunset.
   ===================================================================================== */
const SN_H = (s) => 66 + 5 * Math.sin(s / 340) + 2 * Math.sin(s / 131 + 2) + 7 * smooth(300, 800, s) * (1 - smooth(900, 1500, s));
// the east flank runs gently down to the far shore; the west side is the wall of the crater
const snEast = (s, a, ry) => (a < 12 ? ry - 0.3 : ry - 0.3 + smooth(12, 40, a) * 2.4 * fbm(s / 60, a / 40) - smooth(45, 340, a) * (ry + 3));
const snCrater = (edge) => (s, a, ry) => {
  const start = edge + 7 * noise(s / 45, 2) + 3 * noise(s / 13, 5);
  if (a < start) return ry - 0.3;
  const k = smooth(start, start + 62, a);
  // ledges of harder lava stand out of the slope
  let drop = Math.pow(k, 0.62) * (ry + 4);
  const step = 9, t = drop / step, u = t - Math.floor(t);
  drop = (Math.floor(t) + smooth(0.25, 0.8, u)) * step;
  return ry - 0.3 - drop + 2.4 * fbm(s / 8, a / 6) * Math.sin(Math.PI * k);
};
// Fira and Imerovigli: a low white wall by the road, then the village stepping down the lip of the
// crater on a slope of one in two, and below it the banded wall plunging to the sea
const SN_RIM_END = 32;
const snRimDrop = (a) => 3.2 * smooth(4.6, 8, a) + 0.52 * Math.max(0, Math.min(a, SN_RIM_END) - 8);
// The engine holds the ground up to road level for 7 m past the pavement or verge (4.45 m out on both
// crater-side stretches), which would lift the first houses into the view: the profile digs that back.
const SN_EDGE = 4.45;
const snRim = (s, a, ry) => {
  if (a <= SN_RIM_END) {
    const want = snRimDrop(a), held = smooth(SN_EDGE, SN_EDGE + 7, a);
    return held > 0.012 && want > 0 ? ry - 0.25 - (want + 0.05) / held : ry - 0.3;
  }
  const top = snRimDrop(SN_RIM_END), k = smooth(SN_RIM_END, SN_RIM_END + 56, a);
  let drop = top + Math.pow(k, 0.65) * (ry + 4 - top);
  const step = 9, t = drop / step, u = t - Math.floor(t);
  drop = Math.max(top, (Math.floor(t) + smooth(0.25, 0.8, u)) * step);
  return ry - 0.3 - drop + 2.4 * fbm(s / 8, a / 6) * Math.sin(Math.PI * k);
};
const SN_STEPS = [9.6, 15.4, 21.2, 27]; // the rows of houses on it, metres from the road's centre
const snPyrgosR = (s, a, ry) => {
  if (a < 11) return ry - 0.3;
  const hill = 26 * Math.exp(-(((s - 560) / 190) ** 2)) * smooth(14, 80, a) * (1 - smooth(120, 260, a));
  return ry - 0.3 + hill + 1.6 * fbm(s / 50, a / 35) - smooth(130, 420, a) * (ry + 3);
};
const snPyrgosL = (s, a, ry) => (a < 10 ? ry - 0.3 : ry - 0.3 + 3 * fbm(s / 70, a / 55) * smooth(10, 40, a) - smooth(150, 430, a) * (ry + 4));
const snOiaL = (s, a, ry) => {
  if (a < 8) return ry - 0.3;
  if (a < 50) { const t = (a - 8) / 7.5, i = Math.floor(t); return ry - 0.3 - 3.1 * (i + smooth(0.75, 1, t - i)); }
  return lerp(ry - 17.5, -4, Math.pow(smooth(50, 92, a), 0.7)) + 2 * fbm(s / 8, a / 6) * smooth(50, 60, a) * (1 - smooth(80, 95, a));
};
const snOiaR = (s, a, ry) => (a < 7 ? ry - 0.3 : ry - 0.3 + smooth(7, 44, a) * 7 - smooth(60, 330, a) * (ry + 9));

const SN_WALL = ['#ffffff', '#ffffff', '#ffffff', '#ffffff', '#ffffff', '#fff1df', '#ffe9e4', '#fbfaf4', '#fff0cc', '#e6f0fb'];
const SN_BLUE = '#1c56a8';
let ROUNDED = null;
// a whitewashed block with soft edges
function soft(b, x0, y0, z0, x1, y1, z1, mat, r = 0.32) {
  const g = new RoundedBoxGeometry(x1 - x0, y1 - y0, z1 - z0, 1, Math.min(r, (x1 - x0) / 3, (y1 - y0) / 3, (z1 - z0) / 3));
  b.mesh(g, mat, new THREE.Matrix4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  g.dispose();
}
// half a cylinder lying front to back: the vaulted roof of the island
function vault(b, x, y, z0, z1, w, h, mat, end) {
  const n = 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI, c = ((i + 1) / n) * Math.PI;
    const P = (t, zz) => V(x + (Math.cos(t) * w) / 2, y + Math.sin(t) * h, zz);
    b.quad(P(a, z1), P(a, z0), P(c, z0), P(c, z1), mat);
    b.tri(V(x, y, z1), P(a, z1), P(c, z1), end || mat);
    b.tri(V(x, y, z0), P(c, z0), P(a, z0), end || mat);
  }
}
function arched(b, x, y, z, w, h, mat, frame) {
  b.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h - w / 2, z), V(x - w / 2, y + h - w / 2, z), mat);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI, c = ((i + 1) / n) * Math.PI;
    b.tri(V(x, y + h - w / 2, z), V(x + (Math.cos(a) * w) / 2, y + h - w / 2 + (Math.sin(a) * w) / 2, z), V(x + (Math.cos(c) * w) / 2, y + h - w / 2 + (Math.sin(c) * w) / 2, z), mat);
    if (frame) b.beam(V(x + Math.cos(a) * (w / 2 + 0.06), y + h - w / 2 + Math.sin(a) * (w / 2 + 0.06), z + 0.02), V(x + Math.cos(c) * (w / 2 + 0.06), y + h - w / 2 + Math.sin(c) * (w / 2 + 0.06), z + 0.02), 0.1, frame);
  }
  if (frame) for (const s of [-1, 1]) b.beam(V(x + s * (w / 2 + 0.06), y, z + 0.02), V(x + s * (w / 2 + 0.06), y + h - w / 2, z + 0.02), 0.1, frame);
}
const BLUE_DOOR = { l: 'door', c: '#2a6ac0' };
// an opening on a side wall (x = const, facing sx): an arched door or a shuttered window with a whitewashed
// brow, a sill and a painted frame that stands a little proud, so the wall carries light and shade
function sideOpening(b, x, sx, y, z, kind, blue, white) {
  b.at(x, 0, z, (sx * Math.PI) / 2, () => {
    if (kind === 0) {
      arched(b, 0, y, 0.008, 1.14, 2.09, white);
      arched(b, 0, y, 0.018, 0.9, 1.95, BLUE_DOOR);
      b.box(-0.66, y - 0.14, -0.02, 0.66, y + 0.02, 0.34, white);
    } else {
      const w = kind === 1 ? 0.7 : 0.58, h = kind === 1 ? 0.88 : 0.95;
      if (kind === 2) { arched(b, 0, y + 0.8, 0.008, w + 0.18, h + 0.09, blue); arched(b, 0, y + 0.85, 0.018, w, h - 0.06, 'window'); }
      else {
        b.quad(V(-w / 2, y + 0.85, 0.012), V(w / 2, y + 0.85, 0.012), V(w / 2, y + 0.85 + h, 0.012), V(-w / 2, y + 0.85 + h, 0.012), 'window');
        for (const s of [-1, 1]) b.box(s * (w / 2 + 0.19) - 0.17, y + 0.83, -0.01, s * (w / 2 + 0.19) + 0.17, y + 0.87 + h, 0.055, blue);
        b.box(-0.035, y + 0.85, 0, 0.035, y + 0.85 + h, 0.03, blue);
      }
      b.box(-w / 2 - 0.1, y + 0.74, -0.02, w / 2 + 0.1, y + 0.84, 0.13, white);
      b.box(-w / 2 - 0.14, y + 0.92 + h, -0.02, w / 2 + 0.14, y + 1.0 + h, 0.12, white);
    }
  });
}
// a cluster house: two or three rooms stacked and stepped, terraces, a stair, blue joinery
function cycladic(b, soup, rnd, v) {
  const W = tintWall('#ffffff'), blue = `wood${['#1c56a8', '#2a78b0', '#1c56a8', '#5a8a8a', '#a0522d'][v]}`, trim = tintWall('#eeeae0');
  const win = (x, y, z) => { b.quad(V(x - 0.4, y, z), V(x + 0.4, y, z), V(x + 0.4, y + 0.95, z), V(x - 0.4, y + 0.95, z), 'window'); for (const s of [-1, 1]) b.box(x + s * 0.62 - 0.19, y - 0.02, z - 0.02, x + s * 0.62 + 0.19, y + 0.98, z + 0.06, blue); b.box(x - 0.5, y - 0.09, z - 0.02, x + 0.5, y, z + 0.11, trim); };
  const door = (x, y, z) => { arched(b, x, y, z + 0.015, 1.05, 2.25, BLUE_DOOR, trim); };
  const parapet = (x0, x1, z0, z1, y) => { soft(b, x0, y - 0.1, z1 - 0.28, x1, y + 0.45, z1, W, 0.13); soft(b, x0, y - 0.1, z0, x0 + 0.28, y + 0.45, z1, W, 0.13); soft(b, x1 - 0.28, y - 0.1, z0, x1, y + 0.45, z1, W, 0.13); };
  b.box(-3.6, -6, -3, 3.6, 0.2, 2.9, W);
  if (v === 0) {
    soft(b, -3.6, 0, -3, 3.6, 3.1, 1.6, W);
    soft(b, -3.6, 3, -3, 0.4, 5.6, 0.2, W);
    vault(b, -1.6, 5.5, -2.9, 0.1, 3.4, 1.1, W);
    door(-2, 0.1, 1.6); win(1.6, 1.1, 1.61); win(-1.6, 3.9, 0.21);
    parapet(0.4, 3.6, -3, 1.6, 3.1);
    for (let i = 0; i < 9; i++) b.box(3.6, -0.2, 1.6 - i * 0.42 - 0.42, 4.5, 3.1 - i * 0.34, 1.6 - i * 0.42, W);
  } else if (v === 1) {
    soft(b, -3.4, 0, -3, 3.4, 3.4, 1.2, W);
    vault(b, -1.7, 3.3, -2.9, 1.15, 3.3, 1.35, W);
    vault(b, 1.7, 3.3, -2.9, 1.15, 3.3, 1.35, W);
    door(-1.7, 0.1, 1.2); door(1.7, 0.1, 1.2); win(0, 1.2, 1.21);
    soft(b, -3.6, -0.2, 2.55, 3.6, 0.95, 2.9, W, 0.16);
  } else if (v === 2) {
    soft(b, -3, 0, -3, 1.4, 6.0, 0.8, W);
    soft(b, 1.2, 0, -2.6, 3.6, 3.2, 2, W);
    parapet(1.2, 3.6, -2.6, 2, 3.2);
    door(-0.8, 0.1, 0.8); win(-0.8, 3.7, 0.81); win(2.4, 1.1, 2.01);
    soft(b, -3.2, 5.9, -3.1, 1.6, 6.35, 0.95, W, 0.18);
    b.box(-2.4, 6.3, -2.4, -1.7, 7.2, -1.7, W).dome(-2.05, 7.2, -2.05, 0.4, W, { seg: 8, steps: 3 });
    // a small wooden balcony
    b.box(-2.6, 3.35, 0.8, 0.9, 3.5, 1.65, blue);
    b.railing(V(-2.55, 3.5, 1.6), V(0.85, 3.5, 1.6), 0.9, blue, { gap: 0.28 });
  } else if (v === 3) {
    soft(b, -3.6, 0, -3, -0.2, 3.0, 2.2, W);
    soft(b, -0.4, 0, -3, 3.5, 4.2, 0.4, W);
    b.dome(1.55, 4.1, -1.3, 1.6, W, { seg: 16, steps: 5, h: 1.25 });
    parapet(-3.6, -0.2, -3, 2.2, 3.0);
    door(1.5, 0.1, 0.4); win(-1.9, 1.0, 2.21); win(2.8, 2.4, 0.41);
  } else {
    soft(b, -2.8, 0, -3, 2.8, 3.3, 1.4, W);
    vault(b, 0, 3.2, -2.9, 1.3, 5.6, 1.5, W);
    door(0, 0.1, 1.4); win(-1.8, 1.0, 1.41); win(1.8, 1.0, 1.41);
    b.cyl(2.1, 3.6, -2, 0.22, 0.2, 1.4, W, { seg: 8 }).dome(2.1, 5.0, -2, 0.28, blue, { seg: 8, steps: 3 });
  }
  // both flanks open too: they are what one sees from up the road
  const flank = [[-3.6, 3.6], [-3.4, 3.4], [-3, 3.6], [-3.6, 3.5], [-2.8, 2.8]][v];
  sideOpening(b, flank[0] - 0.01, -1, 0.15, -1.5, v % 3, blue, trim);
  sideOpening(b, flank[0] - 0.01, -1, 0.15, 0.2, (v + 1) % 3, blue, trim);
  if (v !== 0) sideOpening(b, flank[1] + 0.01, 1, 0.15, -1.1, (v + 2) % 3, blue, trim);
  // pots, a bench step and sometimes bougainvillea
  for (const [x, z] of [[-3.1, 2.55], [3.0, 2.55]]) if (rnd() < 0.8) {
    pot(b, x, z, { r: 0.28, h: 0.45, mat: v % 2 ? 'tile#c47a50' : 'paint#1c56a8', y: 0.15 });
    mass(soup, rnd, { x, y: 0.85, z, rx: 0.36, ry: 0.34, rz: 0.36, n: 9, size: 0.42, cell: LEAF.flower, colours: [v % 2 ? '#e8303a' : '#ec3a8a'] });
  }
  if (v === 0 || v === 2) for (let i = 0; i < 34; i++) card(soup, i % 5 ? LEAF.bract : LEAF.broad, V(-3.5 + rnd() * 1.9 * (i < 20 ? 1 : 0.5), i < 20 ? 2.5 + rnd() * 0.9 : rnd() * 2.6, 1.75 - (v === 2 ? 0.7 : 0) + rnd() * 0.4), 0.8, 0.8, col(i % 5 ? (i % 2 ? '#d21f7a' : '#ee3a96') : '#3c6424'), V(-2.6, 2, 0), rnd() - 0.5, rnd() - 0.5, rnd() * 6);
}
function cycladicFar(b, v) {
  const W = tintWall('#ffffff');
  b.box(-3.2, -6, -3, 3.2, v === 1 ? 5 : 3.2, 2, W);
  if (v === 2) vault(b, 0, 3.2, -3, 2, 6, 1.4, W);
  if (v === 0) b.box(-3.2, 3.2, -3, 0.5, 5.4, 0.5, W);
  for (const sx of [-1, 1]) b.quad(V(sx * 3.21, 1.0, sx * 0.9), V(sx * 3.21, 1.0, -sx * 0.1), V(sx * 3.21, 2.0, -sx * 0.1), V(sx * 3.21, 2.0, sx * 0.9), BLUE_DOOR);
  for (const [x, y] of [[-1.8, 1], [1.6, 1], [0, v === 1 ? 3.2 : 1.9]]) b.quad(V(x - 0.4, y, 2.02), V(x + 0.4, y, 2.02), V(x + 0.4, y + 1.1, 2.02), V(x - 0.4, y + 1.1, 2.02), v === 1 ? 'window' : BLUE_DOOR);
}
// the wall of bells that stands above a church door
function bellWall(b, x, z, n = 3) {
  const W = 'plaster#fbfaf6';
  const bell = (bx, by, k) => { b.lathe(bx, by - 0.62 * k, z, [[0.3 * k, 0], [0.22 * k, 0.12 * k], [0.18 * k, 0.45 * k], [0.02, 0.55 * k]], 'metal#8a6a2a', { seg: 10 }); b.beam(V(bx, by - 0.1 * k, z), V(bx, by + 0.06, z), 0.04, 'metal#4a3a1a'); };
  const tier = (y, xs, w, h) => {
    const x0 = x + xs[0] - w / 2 - 0.34, x1 = x + xs[xs.length - 1] + w / 2 + 0.34;
    let at = x0;
    for (const o of xs) {
      b.box(at, y, z - 0.3, x + o - w / 2, y + h + 0.35, z + 0.3, W);
      archWall(b, { x0: x + o - w / 2, x1: x + o + w / 2, z0: z - 0.3, z1: z + 0.3, h: y + h, spring: y + h - w / 2, top: y + h + 0.35, mat: W, seg: 8 });
      bell(x + o, y + h - 0.15, w * 0.85);
      at = x + o + w / 2;
    }
    b.box(at, y, z - 0.3, x1, y + h + 0.35, z + 0.3, W);
    b.box(x0 - 0.1, y + h + 0.35, z - 0.36, x1 + 0.1, y + h + 0.5, z + 0.36, `plaster${SN_BLUE}`);
    return y + h + 0.5;
  };
  let y = tier(0, n === 3 ? [-1.3, 0, 1.3] : [-0.7, 0.7], 0.95, 1.55);
  y = tier(y, n === 3 ? [-0.65, 0.65] : [0], 0.9, 1.4);
  if (n === 3) y = tier(y, [0], 0.8, 1.2);
  b.dome(x, y, z, 0.3, W, { seg: 8, steps: 3 });
  b.box(x - 0.035, y + 0.25, z - 0.035, x + 0.035, y + 1.05, z + 0.035, 'metal#d8c060').box(x - 0.25, y + 0.72, z - 0.035, x + 0.25, y + 0.8, z + 0.035, 'metal#d8c060');
}
// a white church under a blue dome
function blueChurch(b, soup, rnd, v) {
  const W = 'plaster#fbfaf6', blue = { l: 'paint', c: SN_BLUE, rough: 0.35, metal: 0.15 };
  b.box(-4.8, -8, -5.5, 4.8, 0.2, 4.8, W);
  soft(b, -4, 0, -5, 4, 4.3, 3, W, 0.45);
  vault(b, 0, 4.15, -4.9, 2.9, 3.6, 1.7, v ? blue : W, W);
  const R = v ? 2.5 : 2.9;
  b.cyl(v ? 1.6 : 0, 4.1, -1.6, R + 0.1, R + 0.1, 2.0, W, { seg: 20 });
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; b.at((v ? 1.6 : 0) + Math.sin(a) * (R + 0.14), 0, -1.6 + Math.cos(a) * (R + 0.14), a, () => arched(b, 0, 4.55, 0.02, 0.55, 1.15, 'archwindow', W)); }
  b.cyl(v ? 1.6 : 0, 6.05, -1.6, R + 0.3, R + 0.3, 0.25, W, { seg: 24 });
  b.dome(v ? 1.6 : 0, 6.3, -1.6, R, blue, { seg: 28, steps: 9, h: R * 0.98 });
  const top = 6.3 + R * 0.98, cx = v ? 1.6 : 0;
  b.cyl(cx, top - 0.05, -1.6, 0.34, 0.26, 0.45, W, { seg: 10 }).dome(cx, top + 0.4, -1.6, 0.3, blue, { seg: 10, steps: 3 });
  b.box(cx - 0.04, top + 0.65, -1.64, cx + 0.04, top + 1.6, -1.56, 'metal#e0c860').box(cx - 0.3, top + 1.2, -1.64, cx + 0.3, top + 1.28, -1.56, 'metal#e0c860');
  arched(b, v ? -1.4 : 0, 0.05, 3.02, 1.5, 2.9, BLUE_DOOR, `plaster${SN_BLUE}`);
  for (const x of [-2.7, 2.7]) arched(b, x, 1.4, 3.02, 0.7, 1.35, 'archwindow', W);
  if (v) bellWall(b, -5.9, 2.2, 3); else bellWall(b, 6.1, 2.2, 2);
  soft(b, v ? -8 : 4, -6, 1.8, v ? -4 : 8, 0.1, 2.8, W, 0.2);
  for (let i = 0; i < 26; i++) card(soup, i % 4 ? LEAF.bract : LEAF.broad, V((v ? 4.1 : -4.1) + (rnd() - 0.5) * 1.1, rnd() * 3.6, 3.1 + rnd() * 0.45), 0.85, 0.85, col(i % 4 ? '#e02a80' : '#3c6424'), V(v ? 4 : -4, 1.5, 0), rnd() - 0.5, rnd() - 0.5, rnd() * 6);
}
/* The village on the caldera lip is built as it is there: small houses stepped down the slope, the roof
   or forecourt of one the terrace of the next, so from the road one looks over vaults, terraces, pools
   and parasols to the sea. Fronts (+z) face up the slope to the road; the ground falls away behind, and
   each house stands on a base deep enough to meet it. kind 0: a flat roof used as a terrace; 1: a barrel
   vault with an outside stair; 2: a pool terrace with a cave room. */
function terraceHouse(b, rnd, kind) {
  const W = tintWall('#ffffff'), trim = tintWall('#efebe2'), floor = 'plaster#e9e5da';
  const blue = kind === 1 ? 'wood#2a78b0' : 'wood#1c56a8';
  const win = (x, y, z) => {
    b.quad(V(x - 0.36, y, z), V(x + 0.36, y, z), V(x + 0.36, y + 0.9, z), V(x - 0.36, y + 0.9, z), 'window');
    for (const s of [-1, 1]) b.box(x + s * 0.55 - 0.17, y - 0.02, z - 0.03, x + s * 0.55 + 0.17, y + 0.93, z + 0.05, blue);
    b.box(x - 0.46, y - 0.1, z - 0.02, x + 0.46, y, z + 0.11, trim);
  };
  const lamp = (x, y, z) => b.box(x - 0.08, y, z, x + 0.08, y + 0.2, z + 0.11, { l: 'glass', c: '#ffd89a', glow: 2.2 });
  const wall = (x0, z0, x1, z1, h = 0.6) => b.box(x0, -0.05, z0, x1, h, z1, W); // plain: a rounded block costs ten times as much
  // blooms and leaves as little blades in the kit's own material, so that a house is one draw, not two
  const blooms = (x, y, z, rx, ry, rz, n, size, colours) => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + rnd(), h = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - h * h) * (0.55 + 0.45 * rnd());
      const p = V(x + Math.cos(a) * r * rx, y + h * ry * 0.9, z + Math.sin(a) * r * rz), t = size * (0.8 + rnd() * 0.45), tilt = rnd() * TAU;
      const u = V(Math.cos(tilt) * t, Math.sin(tilt) * t * 0.7, (rnd() - 0.5) * t), w = V(-Math.sin(tilt) * t * 0.7, Math.cos(tilt) * t * 0.7, (rnd() - 0.5) * t);
      b.blade(p.clone().sub(u), p.clone().add(w), p.clone().add(u), `leaf${colours[i % colours.length]}`);
    }
  };
  const flowers = (x, z, y, c) => { pot(b, x, z, { r: 0.22, h: 0.36, y, mat: rnd() < 0.5 ? 'tile#c47a50' : 'paint#1c56a8' }); blooms(x, y + 0.56, z, 0.3, 0.26, 0.3, 22, 0.11, [c, c, '#4a7a30']); };
  b.box(-3, -5.5, -2.6, 3, 0, 2.4, W, { top: false });
  b.quad(V(-3, 0.01, 2.4), V(3, 0.01, 2.4), V(3, 0.01, -2.6), V(-3, 0.01, -2.6), floor);
  if (kind === 0) {
    soft(b, -2.8, 0, -2.5, 2.8, 2.7, 0.9, W, 0.3);
    b.quad(V(-2.7, 2.71, 0.82), V(2.7, 2.71, 0.82), V(2.7, 2.71, -2.42), V(-2.7, 2.71, -2.42), floor);
    for (const [x0, z0, x1, z1] of [[-2.8, 0.66, 2.8, 0.9], [-2.8, -2.5, -2.56, 0.66], [2.56, -2.5, 2.8, 0.66], [-2.56, -2.5, 2.56, -2.28]]) b.box(x0, 2.62, z0, x1, 3.14, z1, W);
    arched(b, -1.55, 0.02, 0.915, 1.0, 2.1, BLUE_DOOR, trim);
    win(0.35, 0.95, 0.91); win(1.95, 0.95, 0.91);
    lamp(-0.7, 1.75, 0.9);
    soft(b, -2.55, 2.7, -2.3, -1.2, 3.85, -1.05, W, 0.22);
    b.dome(-1.87, 3.83, -1.67, 0.48, W, { seg: 10, steps: 3 });
    b.at(1.15, 2.71, -0.7, 0, () => {
      parasol(b, 0.55, -0.35, rnd() < 0.5 ? '#f4efe2' : '#2a62a8', { r: 1.05, h: 2.05 });
      b.cyl(0, 0, 0.1, 0.05, 0.05, 0.68, 'metal#d8dadc', { seg: 6 }).cyl(0, 0.68, 0.1, 0.36, 0.36, 0.04, 'paint#f4f2ec', { seg: 10 });
      for (const s of [-0.75, 0.75]) { b.box(s - 0.22, 0.4, -0.12, s + 0.22, 0.46, 0.32, blue); b.box(s + Math.sign(s) * 0.16, 0.46, -0.12, s + Math.sign(s) * 0.22, 0.92, 0.32, blue); }
    });
    wall(-3, 2.18, 0.2, 2.4); wall(1.5, 2.18, 3, 2.4);
    b.box(-0.45, 0, 1.0, 0.95, 0.4, 1.4, 'plaster#e4e0d4');
    for (const sx of [-1, 1]) {
      sideOpening(b, sx * 2.81, sx, 0, -1.55, sx > 0 ? 0 : 1, blue, trim);
      sideOpening(b, sx * 2.81, sx, 0, 0.0, sx > 0 ? 2 : 0, blue, trim);
    }
    // the stair house on the roof has its own little door and window, and a water tank hides beside it
    arched(b, -1.87, 2.72, -1.035, 0.6, 1.0, BLUE_DOOR, trim);
    sideOpening(b, -1.19, 1, 2.1, -1.68, 2, blue, trim);
    for (const x of [1.55, 2.0]) b.cyl(x, 2.72, -2.0, 0.17, 0.17, 0.7, 'paint#dfe2e2', { seg: 7 });
    flowers(-2.5, 1.85, 0.02, '#e8303a'); flowers(2.55, 1.2, 0.02, '#ec3a8a');
  } else if (kind === 1) {
    soft(b, -2.9, 0, -2.5, 1.35, 2.8, 1.4, W, 0.32);
    vault(b, -0.77, 2.74, -2.45, 1.36, 4.15, 1.35, W, W);
    arched(b, -0.77, 2.95, 1.375, 0.62, 0.72, 'archwindow', trim);
    arched(b, -1.85, 0.02, 1.415, 1.05, 2.15, BLUE_DOOR, trim);
    win(0.15, 1.0, 1.41);
    lamp(-1.0, 1.85, 1.4);
    // the outside stair climbing to the next terrace, its wall whitewashed with it
    for (let i = 0; i < 10; i++) b.box(1.45, -0.2, 2.02 - (i + 1) * 0.37, 2.72, 0.28 * (i + 1), 2.02 - i * 0.37, i % 2 ? W : trim);
    for (let i = 0; i < 5; i++) b.box(2.72, -0.1, 2.05 - (i + 1) * 0.74, 3.0, 0.56 * (i + 1) + 0.5, 2.05 - i * 0.74, W);
    b.box(1.45, -0.2, -2.5, 3.0, 2.8, -1.68, W);
    b.dome(2.2, 2.8, -2.1, 0.62, W, { seg: 12, steps: 3, h: 0.5 });
    b.box(-2.3, 3.4, -1.9, -1.75, 4.55, -1.35, W).dome(-2.02, 4.55, -1.62, 0.3, W, { seg: 8, steps: 2 });
    for (const [z, k] of [[-1.7, 1], [-0.3, 2], [0.75, 1]]) sideOpening(b, -2.91, -1, 0, z, k, blue, trim);
    sideOpening(b, 3.01, 1, 0, -2.05, 0, blue, trim);
    b.box(-2.98, 2.72, -2.55, -2.82, 2.98, 1.45, W); // the parapet lip along the open flank
    b.box(1.45, 2.78, -2.5, 3.0, 3.05, -2.34, W);
    blooms(-2.25, 2.7, 1.62, 0.95, 0.45, 0.22, 110, 0.14, ['#d21f7a', '#ee3a96', '#d21f7a', '#3c6424', '#ee3a96']);
    blooms(-2.72, 1.6, 1.58, 0.3, 1.0, 0.16, 60, 0.13, ['#ee3a96', '#d21f7a', '#3c6424']);
    flowers(0.85, 1.95, 0.02, '#f4f0e8');
  } else {
    soft(b, -3, 0, -2.6, -0.5, 2.45, -0.3, W, 0.34);
    vault(b, -1.75, 2.4, -2.55, -0.34, 2.45, 0.95, W, W);
    arched(b, -1.75, 0.02, -0.285, 0.95, 2.0, BLUE_DOOR, trim);
    lamp(-0.95, 1.6, -0.3);
    for (const [z, k] of [[-1.95, 2], [-0.95, 1]]) sideOpening(b, -3.01, -1, 0, z, k, blue, trim);
    sideOpening(b, -0.49, 1, 0, -1.45, 0, blue, trim);
    b.box(-2.55, 2.4, -2.2, -2.05, 3.45, -1.7, W).dome(-2.3, 3.45, -1.95, 0.28, W, { seg: 8, steps: 2 });
    // the plunge pool, turquoise to the brim
    for (const [x0, z0, x1, z1] of [[-0.15, -2.15, 2.75, -1.85], [-0.15, 0.55, 2.75, 0.85], [-0.15, -1.85, 0.15, 0.55], [2.45, -1.85, 2.75, 0.55]]) b.box(x0, -0.05, z0, x1, 0.42, z1, W);
    b.quad(V(0.15, 0.3, 0.55), V(2.45, 0.3, 0.55), V(2.45, 0.3, -1.85), V(0.15, 0.3, -1.85), { l: 'glass', c: '#46c8dc', rough: 0.05, metal: 0.3, glow: 0.45 });
    for (const x of [-0.35, 0.9]) {
      b.box(x - 0.34, 0.2, 1.05, x + 0.34, 0.34, 2.05, 'paint#f2f0ea');
      b.box(x - 0.28, 0.34, 1.08, x + 0.28, 0.39, 2.0, rnd() < 0.5 ? 'fabric#2a62a8' : 'fabric#e8e0cc');
      b.beam(V(x - 0.28, 0.36, 1.05), V(x - 0.28, 0.82, 0.92), 0.05, 'paint#f2f0ea').beam(V(x + 0.28, 0.36, 1.05), V(x + 0.28, 0.82, 0.92), 0.05, 'paint#f2f0ea').beam(V(x - 0.28, 0.72, 0.95), V(x + 0.28, 0.72, 0.95), 0.18, 'fabric#e8e0cc');
    }
    parasol(b, 2.15, 1.35, '#f4efe2', { r: 1.15, h: 2.2 });
    wall(-3, 2.18, 3, 2.4, 0.66); wall(-3, -0.3, -2.78, 2.18, 0.66); wall(2.78, -2.6, 3, 2.18, 0.66);
    flowers(-2.4, 1.6, 0.02, '#e8303a');
    pot(b, -2.4, 0.4, { r: 0.3, h: 0.5, mat: 'tile#c47a50' });
    blooms(-2.4, 0.86, 0.4, 0.34, 0.4, 0.34, 40, 0.13, ['#5a7a46', '#6e8a50', '#4e6a3c']);
  }
}
function terraceHouseFar(b, kind) {
  const W = tintWall('#ffffff');
  const front = (x, y, w, h, z, m) => b.quad(V(x - w / 2, y, z), V(x + w / 2, y, z), V(x + w / 2, y + h, z), V(x - w / 2, y + h, z), m);
  b.box(-3, -5.5, -2.6, 3, 0, 2.4, W);
  for (const sx of [-1, 1]) b.quad(V(sx * (kind === 2 ? 3.01 : 2.91), 0.9, sx * 0.4 - 0.9), V(sx * (kind === 2 ? 3.01 : 2.91), 0.9, -sx * 0.4 - 0.9), V(sx * (kind === 2 ? 3.01 : 2.91), 1.8, -sx * 0.4 - 0.9), V(sx * (kind === 2 ? 3.01 : 2.91), 1.8, sx * 0.4 - 0.9), 'window');
  if (kind === 0) {
    b.box(-2.8, 0, -2.5, 2.8, 3.1, 0.9, W);
    front(-1.55, 0, 1.0, 2.1, 0.92, BLUE_DOOR); front(0.35, 0.95, 0.72, 0.9, 0.92, 'window'); front(1.95, 0.95, 0.72, 0.9, 0.92, 'window');
  } else if (kind === 1) {
    b.box(-2.9, 0, -2.5, 1.35, 2.8, 1.4, W);
    b.gable(-0.77, 2.8, -0.55, 4.15, 3.9, 1.1, W, { over: 0, wall: W, ridge: false });
    b.box(1.45, 0, -2.5, 3.0, 2.8, -0.4, W);
    front(-1.85, 0, 1.05, 2.15, 1.42, BLUE_DOOR);
  } else {
    b.box(-3, 0, -2.6, -0.5, 3.0, -0.3, W);
    b.quad(V(0.1, 0.3, 0.6), V(2.5, 0.3, 0.6), V(2.5, 0.3, -1.9), V(0.1, 0.3, -1.9), { l: 'glass', c: '#46c8dc', rough: 0.05, glow: 0.45 });
    b.box(-3, 0, 2.18, 3, 0.66, 2.4, W);
  }
}
// Between the road wall and the first roofs the crater side is not left as bare bank: it is built as the
// island builds it, in small whitewashed steps (planted terraces, the vault of a cave house below the
// road, a patio with two blue chairs). `g(a)` is the drawn ground a metres left of the road's centre,
// b's frame has x running away from the road (toward the sea) and z along it.
function snBank(b, rnd, g, len, kind) {
  const white = 'plaster#fbfaf6', top = 'plaster#e9e4d6', blue = 'wood#1c56a8', hl = len / 2;
  const bloom = (x, y, z, r, colours, count) => {
    const n = Math.ceil(count * 0.45);
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996 + rnd(), h = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - h * h) * (0.55 + 0.45 * rnd());
      const p = V(x + Math.cos(a) * q * r, y + h * r * 0.75, z + Math.sin(a) * q * r), t = 0.13 + rnd() * 0.09, k = rnd() * TAU;
      b.blade(p.clone().add(V(-Math.cos(k) * t, -t * 0.3, -Math.sin(k) * t)), p.clone().add(V(0, t, 0)), p.clone().add(V(Math.cos(k) * t, -t * 0.3, Math.sin(k) * t)), `leaf${colours[i % colours.length]}`);
    }
  };
  // one step of the bank: a block from a0 to a1, its top at y, its seaward face running into the ground
  const step = (a0, a1, y, surface) => {
    const foot = Math.min(g(a1), y) - 0.9;
    b.box(a0, foot, -hl, a1, y, hl, white, { top: false });
    b.quad(V(a0, y, hl), V(a1, y, hl), V(a1, y, -hl), V(a0, y, -hl), surface);
    b.box(a1 - 0.18, y, -hl, a1 + 0.02, y + 0.14, hl, white);
  };
  const y1 = Math.max(g(4.05), g(4.25), g(4.6)) + 0.07;
  if (kind === 0) { // two garden steps: oleander, bougainvillea spilling over the face, clay jars
    step(4.0, 5.25, y1, top);
    b.quad(V(4.3, y1 + 0.012, hl - 0.3), V(5.0, y1 + 0.012, hl - 0.3), V(5.0, y1 + 0.012, -hl + 0.3), V(4.3, y1 + 0.012, -hl + 0.3), 'rubble#8a7866'); // the planting bed
    bloom(4.66, y1 + 0.24, hl * 0.3, 0.4, ['#6e8a50', '#5a7a46', '#7e9458'], 30);
    const y2 = g(5.35) + 0.07;
    step(5.27, 6.85, y2, top);
    bloom(4.65, y1 + 0.3, -hl * 0.45, 0.55, ['#4f7a34', '#5f8a3c', rnd() < 0.5 ? '#f08ab0' : '#f4f0e6'], 46);
    bloom(5.25, y1 - 0.25, hl * 0.35, 0.62, ['#d21f7a', '#ee3a96', '#d21f7a', '#3c6424'], 70);
    bloom(5.33, y1 - 0.85, hl * 0.42, 0.34, ['#ee3a96', '#3c6424'], 26);
    for (const z of [-0.55, 0.15]) pot(b, 6.2, z, { r: 0.22, h: 0.4, y: y2, mat: z < 0 ? 'tile#c47a50' : 'paint#1c56a8' });
    bloom(6.2, y2 + 0.6, -0.55, 0.26, ['#e8303a', '#4a7a30'], 18);
    b.box(5.25, y2, hl - 0.16, 6.85, y2 + 0.42, hl, white);
  } else if (kind === 1) { // the vaulted roof of a cave house dug under the road, with its chimney and skylight
    step(4.0, 4.85, y1, top);
    const y2 = g(5.6) + 0.03, n = 10, a0 = 4.85, a1 = 7.0, w = len - 0.3;
    b.box(a0, y2 - 1.6, -w / 2 - 0.05, a1, y2, w / 2 + 0.05, white, { top: false });
    const P = (t, x) => V(x, y2 + Math.sin(t) * w * 0.34, (Math.cos(t) * w) / 2);
    for (let i = 0; i < n; i++) {
      const u = (i / n) * Math.PI, v = ((i + 1) / n) * Math.PI;
      b.quad(P(u, a1), P(u, a0), P(v, a0), P(v, a1), white);
      b.tri(V(a1, y2, 0), P(v, a1), P(u, a1), white);
      b.tri(V(a0, y2, 0), P(u, a0), P(v, a0), white);
    }
    b.box(5.5, y2 + w * 0.3, -0.18, 5.86, y2 + w * 0.34 + 0.55, 0.18, white).box(5.44, y2 + w * 0.34 + 0.55, -0.24, 5.92, y2 + w * 0.34 + 0.65, 0.24, blue);
    b.at(a1 + 0.012, 0, 0, Math.PI / 2, () => { arched(b, 0, y2 - 1.15, 0, 1.14, 1.83, white); arched(b, 0, y2 - 1.15, 0.012, 0.9, 1.7, BLUE_DOOR); });
    bloom(4.45, y1 + 0.18, hl * 0.5, 0.36, ['#4a7a30', '#d21f7a'], 26);
  } else { // a patio cut into the bank: low wall, a round table, two blue chairs, a parasol
    step(4.0, 4.7, y1, top);
    const y2 = g(4.8) + 0.07;
    step(4.72, 7.0, y2, 'marble#e4ded0');
    b.box(4.72, y2, -hl, 7.0, y2 + 0.5, -hl + 0.2, white);
    b.cyl(5.85, y2, 0.1, 0.05, 0.05, 0.66, 'metal#d8dadc', { seg: 6 }).cyl(5.85, y2 + 0.66, 0.1, 0.33, 0.33, 0.035, 'paint#f4f2ec', { seg: 12 });
    for (const s of [-1, 1]) {
      const z = 0.1 + s * 0.62;
      b.box(5.63, y2 + 0.4, z - 0.2, 6.07, y2 + 0.46, z + 0.2, blue);
      b.box(5.63, y2 + 0.46, z + s * 0.16 - 0.02, 6.07, y2 + 0.92, z + s * 0.16 + 0.02, blue);
      for (const x of [5.67, 6.03]) b.quad(V(x, y2, z + 0.18), V(x, y2, z - 0.18), V(x, y2 + 0.4, z - 0.18), V(x, y2 + 0.4, z + 0.18), blue, { double: true }); // its sides
    }
    if (rnd() < 0.6) b.at(0, y2, 0, 0, () => parasol(b, 6.4, -0.55, rnd() < 0.5 ? '#f4efe2' : '#2a62a8', { r: 0.95, h: 2.0 }));
    bloom(4.95, y2 + 0.45, hl - 0.4, 0.4, ['#4a7a30', '#d21f7a', '#ee3a96'], 34);
    pot(b, 4.95, hl - 0.4, { r: 0.24, h: 0.36, y: y2, mat: 'tile#c47a50' });
  }
}
// a flight of whitewashed steps down between the houses, from the road wall to the lip of the cliff
function snStair(b, Q, f, s) {
  const run = 0.62, drop = (a) => f.roadY(s) - f.groundY(s, -a);
  for (let a = 4.9; a < 30; a += run) {
    const top = f.roadY(s) - drop(a) + 0.16, y = top - 0.9;
    const p = Q(s, -a, 0), q = Q(s, -(a + run), 0);
    b.box(q.x, y, p.z - 0.75, p.x, top, p.z + 0.75, a % 1.24 < 0.62 ? 'plaster#f2eee4' : 'plaster#e2dccd');
    if (Math.floor(a / run) % 3 === 0) for (const z of [p.z - 0.92, p.z + 0.74]) b.box(q.x - run * 2, y - 0.6, z, p.x, top + 0.42, z + 0.18, 'plaster#fbfaf6');
  }
}

// the windmill tower of the Cyclades with its thatched cone; the sails turn on their own mesh
function millTower(b) {
  b.cyl(0, -5, 0, 3.1, 2.9, 6, 'plaster#f8f6f0', { seg: 22 });
  b.cyl(0, 1, 0, 2.9, 2.6, 6.2, 'plaster#fbfaf4', { seg: 22 });
  b.lathe(0, 7.2, 0, [[2.95, 0], [2.7, 0.3], [1.5, 1.6], [0.12, 2.6]], 'thatch#b09468', { seg: 22 });
  b.cyl(0, 7.05, 0, 2.75, 2.75, 0.2, 'wood#6a5038', { seg: 22 });
  b.at(0, 0, 2.78, 0, () => arched(b, 0, 1.05, 0.06, 1.0, 2.1, 'door#7a4a2a', 'plaster#d8d0c0'));
  for (const a of [-0.8, 0.8, 2.6, -2.6]) b.at(Math.sin(a) * 2.68, 0, Math.cos(a) * 2.68, a, () => b.box(-0.32, 4.6, -0.04, 0.32, 5.45, 0.07, `wood${SN_BLUE}`));
  b.beam(V(0, 6.2, 2.4), V(0, 6.2, 3.7), 0.22, 'wood#5a4028');
}
function millSails(b) {
  const R = 4.4;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, c = ((i + 1) / 12) * TAU, P = (t, r) => V(Math.cos(t) * r, Math.sin(t) * r, 0);
    b.beam(V(0, 0, 0), P(a, R), 0.09, 'wood#7a5c3c');
    b.beam(P(a, R), P(c, R), 0.02, 'fabric#d8d0c0');
    b.blade(P(a, R * 0.98), P(a, R * 0.3), P(a + 0.24, R * 0.9).setZ(0.12), 'fabric#f6f0e2');
  }
  b.beam(V(0, 0, 0), V(0, 0, 1.3), 0.14, 'wood#5a4028').beam(V(0, 0, 1.3), V(0, R * 0.7, 0), 0.015, 'fabric#b8b0a0');
  b.dome(0, -0.18, 0.06, 0.25, 'wood#4a3420', { seg: 10, steps: 3 });
}
// vines coiled into low baskets against the wind, on black ash
function kouloura(soup, rnd, { lite = false } = {}) {
  const n = lite ? 7 : 18;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = 0.58 + rnd() * 0.12;
    card(soup, LEAF.vine, V(Math.cos(a) * r, 0.2 + rnd() * 0.16, Math.sin(a) * r), lite ? 0.85 : 0.5, lite ? 0.6 : 0.42, col(['#5a7038', '#6e8044', '#48602e'][i % 3]), V(0, -0.4, 0), a + 1.57, -0.5 + rnd() * 0.4, rnd() - 0.5);
  }
}
// a donkey standing or walking, saddled with a bright woven cloth; faces +x
function donkey(b, rnd, { cloth = '#c8302a', walk = false } = {}) {
  const coat = ['donkey', 'donkeybrown', 'donkeypale', 'donkeydark'][(rnd() * 4) | 0];
  const look = { coat, pose: walk ? 'walk' : 'stand' };
  const h = hug('donkey', look), leather = 'fabric#3a2616';
  b.at(0, 0, 0, Math.PI / 2, () => {
    figure(b, 'donkey', { ...look, still: true });
    // the woven cloth, the wooden pack saddle on its pad and the girth under the belly
    drape(b, h, { z0: -0.36, z1: 0.2, a: 1.75, lift: 0.016, mat: `fabric${cloth}`, trim: 'fabric#f0d040', stripe: 'fabric#f6f0e2', fringe: 0.07 });
    const top = h.top(-0.08) + 0.015;
    b.box(-0.15, top, -0.25, 0.15, top + 0.07, 0.09, 'fabric#7a5a3a');
    for (const z of [-0.2, 0.05]) for (const s of [-1, 1]) b.beam(V(s * 0.21, top - 0.03, z), V(-s * 0.04, top + 0.19, z), 0.032, 'wood#6a4a2a');
    strap(b, h.ring(-0.08, -3.0, 3.0, 22, 0.024), 0.055, leather);
    // headstall of rope: noseband, cheek pieces, brow band and the lead back to the saddle
    const nose = h.loop(V(0, 1.19, 1.065), V(0, -0.72, 0.62), 16, 0.008, 0.45), brow = h.loop(V(0, 1.4, 0.89), V(0, -0.66, 0.66), 18, 0.008, 0.5);
    strap(b, nose.slice(0, -1), 0.026, leather, { closed: true });
    for (const s of [-1, 1]) {
      const side = [0, 0.33, 0.66, 1].map((u) => { const y = 1.2 + 0.22 * u, z = 1.04 - 0.16 * u; return V(h.flank(z, y, s) + s * 0.007, y, z); });
      strap(b, side, 0.022, leather);
    }
    strap(b, brow.slice(0, 6), 0.022, leather);
    strap(b, brow.slice(-6), 0.022, leather);
    b.beam(V(0.07, 1.18, 1.05), V(0.2, 1.0, 0.55), 0.014, 'fabric#b8a478').beam(V(0.2, 1.0, 0.55), V(0.08, top + 0.1, 0.02), 0.014, 'fabric#b8a478');
  });
}

async function snInit(assets, kit) {
  await prewarm(kit, [['donkey', {}, 0], ['donkey', {}, 3], ['cat', {}, 2], ['cat', {}, 3]]);
  const T = toolbox(assets, kit, 303, 'sn');
  const P = T.parts;
  const boardIt = board(kit, { bg: '#fbf8f0', fg: SN_BLUE, border: false, lit: 0.35 });
  const signs = {
    wine: boardIt('ΟΙΝΟΠΟΙΕΙΟ · WINERY', { w: 3 }), tav: boardIt('ΤΑΒΕΡΝΑ', { bg: SN_BLUE, fg: '#ffffff', w: 2.2 }), caf: boardIt('ΚΑΦΕΝΕΙΟ', { w: 2 }),
    four: boardIt('ΦΟΥΡΝΟΣ', { w: 1.8 }), art: boardIt('ΚΕΡΑΜΙΚΑ · ΤΕΧΝΗ', { w: 2.6 }), fava: boardIt('ΦΑΒΑ · ΝΤΟΜΑΤΑΚΙΑ', { bg: '#f4e4b8', fg: '#8a2a1a', w: 2.6 }),
    bib: boardIt('ΒΙΒΛΙΟΠΩΛΕΙΟ', { bg: '#1c3a6a', fg: '#f4ead0', w: 2.4 }),
  };
  for (let k = 0; k < 3; k++) T.lod(`c${k}`, (b) => terraceHouse(b, kit.rng(60 + k), k), (b) => terraceHouseFar(b, k));
  for (let v = 0; v < 5; v++) T.green(`h${v}`, (b, s) => cycladic(b, s, kit.rng(20 + v), v), (b) => cycladicFar(b, v === 4 ? 2 : v % 3));
  for (let v = 0; v < 3; v++) T.make(`f${v}`, (b) => cycladicFar(b, v));
  T.green('church0', (b, s) => blueChurch(b, s, kit.rng(31), 0));
  T.green('church1', (b, s) => blueChurch(b, s, kit.rng(32), 1));
  T.green('chapel', (b) => {
    const W = 'plaster#fbfaf6';
    b.box(-2.4, -4, -3, 2.4, 0.2, 2.6, W);
    soft(b, -2, 0, -2.8, 2, 2.6, 2, W, 0.3);
    vault(b, 0, 2.5, -2.75, 1.95, 4, 1.6, { l: 'paint', c: SN_BLUE, rough: 0.35 }, W);
    arched(b, 0, 0.05, 2.02, 1.0, 2.1, BLUE_DOOR, W);
    b.at(0, 3.9, 0, 0, () => bellWall(b, 0, 1.75, 2));
  });
  T.make('bells', (b) => { b.box(-2.6, -5, -0.4, 2.6, 0.1, 0.4, 'plaster#fbfaf6'); bellWall(b, 0, 0, 3); });
  T.make('mill', millTower);
  T.make('sails', millSails);
  T.green('winery', (b, s) => {
    const rnd = kit.rng(40), W = 'plaster#fbfaf6';
    b.box(-6.5, -5, -4, 6.5, 0.15, 1, W);
    soft(b, -6, 0, -4, 6, 3.6, 0, W, 0.35);
    for (const x of [-3, 3]) vault(b, x, 3.5, -3.9, -0.1, 5.8, 1.7, W);
    arched(b, 0, 0.05, 0.02, 1.9, 3.0, 'door#7a4a2a', 'stone#c8b498');
    for (const x of [-4, 4]) arched(b, x, 1, 0.02, 1.0, 1.7, 'archwindow', `plaster${SN_BLUE}`);
    b.sign(signs.wine, 0, 3.35, 0.14, { width: 3.6 });
    for (const x of [-2.4, -1.5, 1.5, 2.4]) barrel(b, x, 0.1, 0.55, 0.4);
    barrel(b, -1.95, 0.9, 0.55, 0.4);
    for (const x of [-5.4, 5.4]) { pot(b, x, 0.6, { r: 0.45, h: 0.8 }); mass(s, rnd, { x, y: 1.3, z: 0.6, rx: 0.5, ry: 0.55, rz: 0.5, n: 12, size: 0.6, cell: LEAF.bract, colours: ['#d8247c', '#ee4a94'] }); }
  });
  T.green('tomato', (b, s) => {
    const rnd = kit.rng(41);
    stall(b, rnd, { goods: ['#d8281c', '#c81e14', '#e8c058', '#d8281c'], cloth: '#1c56a8', sign: signs.fava, size: 0.065 });
    // strings of tomatoes drying in the sun
    for (const x of [-2.6, -1.9]) { b.beam(V(x, 0, 0), V(x, 1.9, 0), 0.07, 'wood#7a5636'); }
    for (let k = 0; k < 3; k++) { b.beam(V(-2.6, 1.8 - k * 0.45, 0), V(-1.9, 1.8 - k * 0.45, 0), 0.015, 'fabric#8a7a60'); for (let i = 0; i < 9; i++) b.dome(-2.55 + i * 0.075, 1.68 - k * 0.45 - (i % 2) * 0.06, 0, 0.045, 'paint#c8281a', { seg: 5, steps: 2 }); }
    pot(b, 1.9, 0.2, { r: 0.3, h: 0.5 }); mass(s, rnd, { x: 1.9, y: 0.85, z: 0.2, rx: 0.4, ry: 0.4, rz: 0.4, n: 10, size: 0.45, cell: LEAF.flower, colours: ['#f06aa0'] });
  });
  ['tav', 'caf', 'four', 'art', 'bib'].forEach((n, i) => T.green(`shop${i}`, (b, s) => {
    const rnd = kit.rng(50 + i), W = tintWall('#ffffff');
    b.box(-3.6, -6, -4, 3.6, 0.15, 0.1, W);
    soft(b, -3.4, 0, -4, 3.4, 3.7, 0, W, 0.28);
    if (i % 2) vault(b, 0, 3.6, -3.9, -0.1, 6.6, 1.3, W);
    else for (const x of [-3.2, 3.2]) soft(b, x - 0.2, 3.6, -4, x + 0.2, 4.2, 0, W, 0.14);
    arched(b, -1.7, 0.05, 0.02, 1.3, 2.5, i % 2 ? 'shop' : BLUE_DOOR, `plaster${SN_BLUE}`);
    arched(b, 1.3, 0.5, 0.02, 2.2, 2.2, 'shop', `plaster${SN_BLUE}`);
    b.sign(signs[n], 0, 3.15, 0.12, { width: 3.2, back: false });
    if (i < 2) { for (const x of [-1.9, 1.9]) bistro(b, x, 1.5, { chair: 'wood#1c56a8', cloth: '#f4f0e8' }); }
    else for (let k = 0; k < 8; k++) pot(b, -2.6 + k * 0.72 + (k > 3 ? 0.4 : 0), 0.55 + (k % 2) * 0.2, { r: 0.16 + (k % 3) * 0.05, h: 0.3 + (k % 3) * 0.12, mat: ['tile#c47a50', 'paint#1c56a8', 'paint#f0ece0'][k % 3] });
    mass(s, rnd, { x: 3.2, y: 2.7, z: 0.3, rx: 0.8, ry: 0.9, rz: 0.4, n: 18, size: 0.75, cell: LEAF.bract, colours: ['#d21f7a', '#ee3a96'] });
    b.beam(V(3.25, 0, 0.15), V(3.2, 2.3, 0.2), 0.09, 'wood#6a4a30');
  }));
  T.leaves('kouloura', (s, rnd) => kouloura(s, rnd), { detail: true });
  T.leaves('koulfar', (s, rnd) => { for (const [x, z] of [[0, 0], [2.4, 0.7], [-2, 2], [0.5, -2.4]]) { const t = new Soup(); kouloura(t, rnd, { lite: true }); for (let i = 0; i < t.p.length; i += 3) { s.p.push(t.p[i] + x, t.p[i + 1], t.p[i + 2] + z); } s.n.push(...t.n); s.u.push(...t.u); s.c.push(...t.c); s.v.push(...t.v); } }, { detail: true });
  T.leaves('oleander', (s, rnd) => { mass(s, rnd, { y: 0.9, rx: 0.9, ry: 0.85, rz: 0.9, n: 14, size: 0.95, cell: LEAF.broad, colours: ['#4a6c34'] }); mass(s, rnd, { y: 1.25, rx: 0.85, ry: 0.6, rz: 0.85, n: 12, size: 0.6, cell: LEAF.flower, colours: ['#f27aa8', '#fbe0ea'] }); });
  T.leaves('caper', (s, rnd) => { mass(s, rnd, { y: 0.22, rx: 0.8, ry: 0.3, rz: 0.8, n: 11, size: 0.65, cell: LEAF.herb, colours: ['#7a8a52', '#8a945a'] }); });
  for (let i = 0; i < 3; i++) { const lump = (detail) => (s, rnd) => crag(s, rnd, 0, 0.3, 0, 2.2 + i, 2.2 + i * 0.6, 1.8 + i * 0.5, ['#7a5444', '#4a3c38', '#9a6c50'][i], { detail, rough: 0.42 }); T.stone(`lava${i}`, lump(4), lump(1)); }
  T.make('agave', (b) => agave(b, kit.rng(53)));
  T.make('fico', (b) => opuntia(b, kit.rng(54)));
  T.make('donkey', (b) => donkey(b, kit.rng(55)));
  T.make('donkey2', (b) => donkey(b, kit.rng(57), { cloth: '#1c6ab0' }));
  T.make('cat0', (b) => cat(b, 0, 0, 0, '#c9893a'));
  T.make('cat1', (b) => cat(b, 0, 0, 0, '#e8e4dc'));
  T.make('cat2', (b) => cat(b, 0, 0, 0, '#3a3432'));
  T.make('umb', (b) => parasol(b, 0, 0, '#f4efe2', { r: 1.4, h: 2.4 }));
  T.make('cafe', (b) => bistro(b, 0, 0, { cloth: '#f4f2ea', chair: 'wood#1c56a8' }));
  T.make('lamp', (b) => lantern(b, 0, 0, { h: 3.0, mat: 'metal#2a3a4a' }));
  T.make('yacht', (b) => sailboat(b, { len: 12 }));
  T.make('caique', (b) => gozzo(b, { hull: '#f4f2ea', band: '#1c56a8', len: 7, awning: '#e8e0cc' }));

  const VILLAGE = new Set(['fira', 'oia']);
  const populate = (f) => {
    const half = f.half, r = kit.rng(f.k * 53 + 11);
    // whitewashed wall along the road edge, broken for set pieces
    along(f, (b, Q) => {
      wallRun(b, Q, f, { d: -(half + 0.75), y0: -0.8, y1: 0.55, t: 0.38, mat: 'plaster#f6f3ea', cap: 'plaster#fdfcf8', when: (s) => { const id = f.segmentAt(s).id; return id !== 'pyrgos' && id !== 'fields' ? f.free(s, -(half + 0.75), 0) : false; } });
      wallRun(b, Q, f, { d: half + 0.8, y0: -0.8, y1: 0.42, t: 0.42, mat: 'rubble#77716c', cap: 'rubble#8e8882', when: (s) => { const id = f.segmentAt(s).id; return (id === 'pyrgos' || id === 'fields') && noise(s / 40, 6) > 0.4 && f.free(s, half + 0.8, 0); } });
      // Imerovigli's inland side: whitewashed courtyard walls with their blue gates
      const gate = (s) => ((s % 14) + 14) % 14 < 2;
      wallRun(b, Q, f, { d: half + 3.4, y0: -0.6, y1: 0.95, t: 0.3, step: 2, mat: 'plaster#f7f5ee', cap: 'plaster#fdfcf8', when: (s) => f.segmentAt(s).id === 'imerovigli' && !gate(s - 1) && f.free(s, half + 3.4, 0) });
      for (let s = Math.ceil(f.s0 / 14) * 14 + 1; s < f.s0 + f.length; s += 14) {
        if (f.segmentAt(s).id !== 'imerovigli' || !f.free(s, half + 3.4, 0.8)) continue;
        const p = Q(s, half + 3.4, f.roadY(s) - 0.25);
        b.at(p.x, p.y, p.z, -Math.PI / 2, () => {
          for (const x of [-0.82, 0.82]) soft(b, x - 0.26, -0.3, -0.24, x + 0.26, 2.35, 0.24, 'plaster#fbfaf6', 0.1);
          soft(b, -1.08, 2.2, -0.26, 1.08, 2.55, 0.26, 'plaster#fbfaf6', 0.12);
          arched(b, 0, 0.02, 0.02, 1.06, 2.05, BLUE_DOOR, 'plaster#fbfaf6');
        });
      }
      // the stairs down through the village
      for (let s = Math.ceil((f.s0 - 4.45) / 27.6) * 27.6 + 4.45; s < f.s0 + f.length; s += 27.6) {
        const id = f.segmentAt(s).id;
        if (id !== 'fira' && id !== 'imerovigli') continue;
        if (!f.free(s, -8, 0.5) || !f.free(s, -18, 0.5) || !f.free(s, -28, 0.5)) continue;
        snStair(b, Q, f, s);
        f.reserve(s - 1.2, s + 1.2, -31, -4.8);
      }
      // Oia's lane-side terrace: café tables, a bench wall with cushions, great jars, where one stops
      // for the view (all low, so the domes below stay in sight; not across the sunset café itself)
      for (let s = Math.ceil(f.s0 / 6.4) * 6.4; s < f.s0 + f.length; s += 6.4) {
        const d = -(half + 2.7);
        if (f.segmentAt(s).id !== 'oia' || (s > 5334 && s < 5368)) continue;
        const p = Q(s, d, f.roadY(s) - 0.24), k = hash(s * 1.7);
        b.at(p.x, p.y, p.z, Math.PI / 2, () => {
          if (k < 0.34) {
            bistro(b, 0, -0.2, { chair: 'wood#1c56a8', cloth: '#f4f2ea' });
            if (k < 0.17) parasol(b, 0.1, -0.9, '#f4efe2', { r: 1.15, h: 2.15 });
          } else if (k < 0.74) {
            soft(b, -1.7, -0.2, -1.15, 1.7, 0.45, -0.7, 'plaster#fbfaf6', 0.14);
            soft(b, -1.7, 0.4, -1.3, 1.7, 0.85, -1.08, 'plaster#fbfaf6', 0.09);
            for (const x of [-1.2, 0, 1.2]) b.box(x - 0.34, 0.45, -1.08, x + 0.34, 0.54, -0.72, k > 0.54 ? 'fabric#2a62a8' : 'fabric#e8e0cc');
            pot(b, 2.15, -0.9, { r: 0.3, h: 0.55, mat: 'paint#1c56a8' });
          } else {
            for (const [x, z, r] of [[-0.9, -0.8, 0.42], [0.1, -1.0, 0.3], [0.85, -0.7, 0.24]]) b.lathe(x, 0, z, [[r * 0.5, 0], [r, r * 0.9], [r * 0.86, r * 1.5], [r * 0.4, r * 2], [r * 0.52, r * 2.2]], 'tile#c88860', { seg: 10 });
            soft(b, -1.6, -0.2, -1.5, 1.7, 0.3, -1.25, 'plaster#fbfaf6', 0.1);
          }
        });
        if (k >= 0.34 && k < 0.74) f.put('sn_oleander', s + 2.15, d - 0.9, { y: f.roadY(s) + 0.25, scale: 0.42 });
        else if (k >= 0.74 && k < 0.87) f.put('sn_fico', s - 2.4, d - 1.2, { y: f.roadY(s) - 0.35, scale: 0.7 });
      }
    });
    // the bank under the road wall on the crater side, built in little white steps: seven to each run
    // between two flights of stairs, so that no bare ground is left showing. It is drawn at every
    // distance, so it casts no shadow of its own.
    along(f, (b, Q) => {
      const span = 27.6 - 1.9, piece = span / 7;
      for (let k = Math.floor((f.s0 - 30) / 27.6); 4.45 + k * 27.6 < f.s0 + f.length; k++) for (let j = 0; j < 7; j++) {
        const s = 4.45 + k * 27.6 + 0.95 + (j + 0.5) * piece;
        if (s < f.s0 || s >= f.s0 + f.length) continue;
        const id = f.segmentAt(s).id;
        // a set piece close under the wall keeps the strip to itself; the blue-dome views clear a wide
        // swathe of houses but stand well below, so the bank is built there too
        if ((id !== 'fira' && id !== 'imerovigli') || (!f.free(s, -5.6, 1.2) && f.free(s, -42, 0.5))) continue;
        const p = Q(s, 0, 0), n = k * 7 + j, h = hash(n * 1.37);
        const g = (a) => f.groundY(s, -a);
        b.at(p.x, 0, p.z, Math.PI, () => snBank(b, kit.rng((Math.abs(n) % 997) + 3), g, piece + 0.02, h < 0.46 ? 0 : h < 0.76 ? 1 : 2));
      }
    }, { shadow: false });
    // vine baskets on the black earth
    for (let s = f.s0; s < f.s0 + f.length; s += 2.6) {
      const id = f.segmentAt(s).id;
      if (id !== 'pyrgos' && id !== 'fields') continue;
      for (const side of [-1, 1]) {
        if (id === 'fields' && noise(s / 120, side * 3) < 0.45) continue;
        for (let k = 0; k < 7; k++) {
          const d = side * (half + 3.6 + k * 2.7);
          if (f.free(s, d, 1) && r() < 0.86) f.put('sn_kouloura', s + (k % 2) * 1.3 + r() * 0.5, d + r() * 0.5, { rot: r() * 6, sink: 0.05, scale: 0.85 + r() * 0.35 });
        }
        if ((s - f.s0) % 5.2 < 0.1) for (let k = 0; k < 5; k++) { const d = side * (half + 26 + k * 7); if (f.free(s, d, 3)) f.put('sn_koulfar', s + r() * 2, d + r() * 2, { rot: r() * 6 }); }
      }
    }
    // the crater side of Fira and Imerovigli: house below house down the slope
    grid(f, 6.9, 1, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id !== 'fira' && id !== 'imerovigli') return;
      SN_STEPS.forEach((a, row) => {
        const q = s + (hash(i * 3.7 + row) - 0.5), at = a + (hash(i * 5.1 + row * 2.2) - 0.5), d = -at;
        if (!f.free(q, d, 2.2)) return;
        const roll = hash(i * 9.3 + row * 4.4), y = f.groundY(q, -(at - 2.4));
        if (roll < (row === 3 ? 0.35 : 0.05)) { // a gap of bare rock where the prickly pear has taken hold
          f.put('sn_fico', q, d, { y: f.groundY(q, d) - 0.1, rot: i, scale: 0.9 + hash(i + row) * 0.6 });
          return;
        }
        // two of the three builds per stretch, taking turns: each build costs its own draws
        const pair = [[0, 1], [0, 2], [1, 2]][((f.k % 3) + 3) % 3];
        f.put(`sn_c${pair[roll < 0.55 ? 0 : 1]}`, q, d, { face: 'road', y: y + (hash(i + row * 7) - 0.35) * 0.55, rot: (hash(i * 1.3 + row) - 0.5) * 0.28, color: SN_WALL[(hash(i * 3.3 + row * 9.7) * SN_WALL.length) | 0], scale: [0.94 + hash(i * 4.1 + row) * 0.13, 0.86 + hash(i * 6.7 + row) * 0.28, 1] });
        f.reserve(q - 3, q + 3, d - 2.8, d + 2.8);
      });
    });
    // the villages: white rooms stacked over one another
    grid(f, 6.8, 2, (s, i) => {
      const id = f.segmentAt(s).id;
      let rows = null, gap = 0.9;
      if (id === 'fira') { rows = [[1, 8.5], [1, 16.5], [1, 25], [1, 35]]; gap = 0.82; }
      else if (id === 'oia') rows = [[1, 8.5], [1, 17], [1, 26], [1, 36], [-1, 11.5], [-1, 19], [-1, 26.5], [-1, 34], [-1, 42]];
      else if (id === 'imerovigli') { rows = [[1, 15], [1, 28]]; gap = 0.5 * smooth(0.35, 0.6, noise(s / 90, 3)) + 0.45; }
      else if (id === 'pyrgos' && Math.abs(s - 560) < 190) { rows = [[1, 24], [1, 33], [1, 42], [1, 52], [1, 62]]; gap = 0.9 - Math.abs(s - 560) / 400; }
      else if (id === 'fields' && i % 9 === 4) rows = [[1, 24]];
      if (!rows) return;
      rows.forEach(([side, dist], row) => {
        // no two neighbours stand on the same line, turn the same way or rise to the same height
        const d = side * (half + dist + (hash(i * 7.7 + row) - 0.5) * (row && row !== 4 ? 6 : 3.4)), q = s + (row % 2) * 3.4 + (hash(i + row * 4) - 0.5) * 3.2;
        const size = [0.84 + hash(i * 4.1 + row * 2.3) * 0.34, 0.78 + hash(i * 6.7 + row * 5.9) * 0.55, 0.9 + hash(i * 2.9 + row) * 0.2];
        if (hash(i * 11.9 + row * 3.1) > gap || !f.free(q, d, 3)) return;
        const colour = SN_WALL[(hash(i * 3.3 + row * 9.7) * SN_WALL.length) | 0];
        const turn = (hash(i + row * 13) - 0.5) * 1.05;
        // the outermost row on the crater side looks out over the sea
        const face = 'road';
        // below the rim the roofs stay under the road, so the sea is never shut out
        const low = side < 0 && id === 'imerovigli' ? { y: Math.min(f.groundY(q, d) - 0.2, f.roadY(q) - (dist < 15 ? 4.4 : 8)) } : { sink: dist < 20 ? 0.15 : 0.2 };
        // two of the near builds and one far one per stretch: every build in a chunk costs its own draws
        if (dist < 20) f.put(`sn_h${[[0, 1], [2, 4], [3, 1]][Math.abs(f.k) % 3][(hash(i * 5.5 + row * 1.3) * 2) | 0]}`, q, d, { face, rot: turn, color: colour, scale: size, ...low });
        else f.put(`sn_f${Math.abs(f.k) % 3}`, q, d, { face, rot: turn, color: colour, scale: size, ...low });
        if (hash(i * 2.7 + row) < 0.07) f.put(`sn_cat${Math.abs(f.k) % 3}`, q + 1.6, d - side * 2.9, { y: f.groundY(q, d) + 0.95, rot: hash(i) * 6 });
      });
      if (VILLAGE.has(id) && i % 3 === 0 && f.free(s, half + 3.2, 1)) f.put(i % 2 ? 'sn_oleander' : 'sn_lamp', s, half + (i % 2 ? 3.0 : 1.6), { y: f.roadY(s) - 0.15, scale: i % 2 ? 0.8 : 1 });
    });
    // broken lava down the crater wall
    grid(f, 7, 4, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id !== 'imerovigli' && id !== 'fira') return;
      for (let k = 0; k < 2; k++) {
        const d = -(half + 34 + k * 14 + hash(i * 3 + k) * 8); // below the last houses
        if (hash(i * 8.1 + k * 3.3) < 0.55 && f.free(s, d, 3)) f.put(`sn_lava${Math.abs(i + k) % 3}`, s + k * 2, d, { sink: 1.6, rot: hash(i + k) * 6, scale: 0.8 + hash(i * k + 2) * 1.6 });
      }
    });
  };

  const put = (f, name, ds, d, o = {}) => f.put(name, f.at + ds, d, o);
  const ground = (f, ds, d) => f.groundY(f.at + ds, d);
  const spinMills = (f, list) => {
    const [geo, mat] = [P.sn_sails.geometry, P.sn_sails.material];
    const meshes = list.map(([ds, d, rot, y]) => {
      const s = f.at + ds, yy = y ?? ground(f, ds, d);
      put(f, 'sn_mill', ds, d, { y: yy, rot });
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(f.pos(s, d, yy + 6.2));
      m.position.x += Math.sin(rot) * 3.75; m.position.z += Math.cos(rot) * 3.75;
      m.rotation.order = 'YXZ';
      m.rotation.y = rot;
      m.castShadow = true;
      f.group.add(m);
      return m;
    });
    return { update: ({ t }) => meshes.forEach((m, i) => { m.rotation.z = -t * 0.55 - i * 0.7; }) };
  };
  const events = {
    oinopoieio(f) { put(f, 'sn_winery', 6, f.half + 9, { face: 'road', y: f.roadY(f.at + 6) - 0.2 }); put(f, 'sn_lamp', -2, f.half + 1.8, { y: f.roadY(f.at - 2) }); },
    xoklisi(f, p) {
      const side = p.side || 1, d = side * (f.half + (p.d || 9));
      put(f, 'sn_chapel', 4, d, { face: 'road', y: side < 0 ? f.roadY(f.at + 4) - 0.6 : f.roadY(f.at + 4) });
      for (const [ds, dd] of [[-1, -2.5], [9, -2.5]]) put(f, 'sn_oleander', ds, d + side * dd, { y: ground(f, ds, d) - 0.1 });
    },
    tomata(f) { put(f, 'sn_tomato', 4, f.half + 3.4, { face: 'road', y: f.roadY(f.at + 4) - 0.05 }); },
    mylos(f, p) {
      const side = p.side || 1, n = p.n || 1;
      return spinMills(f, Array.from({ length: n }, (_, i) => {
        const d = side * (f.half + 15 + (i % 2) * 3);
        return [6 + i * 17, d, side > 0 ? -0.55 + i * 0.06 : 0.55, side < 0 ? f.roadY(f.at) - 0.6 : f.roadY(f.at) + 0.4];
      }));
    },
    kampanario(f, p) {
      const side = p.side || -1, d = side * (f.half + 5.5);
      put(f, 'sn_bells', 4, d, { face: 'driver', y: f.roadY(f.at + 4) - 0.2 });
      put(f, 'sn_fico', 9, d + side * 2, { y: f.roadY(f.at) - 0.3 });
    },
    trouloi(f, p) {
      // blue domes below the road with the crater behind them
      const side = p.side || -1;
      put(f, 'sn_church0', 8, side * (f.half + 14), { face: 'road', y: f.roadY(f.at + 8) + (side < 0 ? -2.6 : 0) });
      put(f, 'sn_church1', 27, side * (f.half + 24), { face: 'road', y: f.roadY(f.at + 27) + (side < 0 ? -5.5 : 0.5), rot: 0.35 });
      // on the slope the neighbours stand on the ground under them; on Oia's terraces they step gently down
      const onSlope = side < 0 && f.route.segmentAt(f.at).id !== 'oia';
      for (const [ds, dd, v] of [[-6, 13, 1], [18, 12, 3], [38, 13, 0], [-4, 25, 4], [14, 30, 2], [42, 24, 1]]) put(f, `sn_h${v}`, ds, side * (f.half + dd), { face: 'road', y: onSlope ? ground(f, ds, side * (f.half + dd - 2)) : f.roadY(f.at + ds) + (side < 0 ? -dd * 0.24 : 0), color: SN_WALL[v] });
    },
    kafeneio(f) {
      // a terrace over the crater
      const d0 = -(f.half + 1.4);
      const x0 = f.roadX(f.at), y = f.roadY(f.at) - 0.1;
      f.build((b) => {
        for (let ds = 0; ds < 24; ds += 4) {
          const Q = (q, d, dy) => V(f.roadX(f.at + q) + d - x0, dy, -q);
          b.quad(Q(ds, d0 - 5.6, 0), Q(ds, d0, 0), Q(ds + 4, d0, 0), Q(ds + 4, d0 - 5.6, 0), 'paving#e8e0d0');
          b.beam(Q(ds, d0 - 5.6, 0.75), Q(ds + 4, d0 - 5.6, 0.75), 0.4, 'plaster#fbfaf6');
          b.quad(Q(ds + 4, d0 - 5.6, -7), Q(ds, d0 - 5.6, -7), Q(ds, d0 - 5.6, 0.75), Q(ds + 4, d0 - 5.6, 0.75), 'plaster#f4f0e6');
        }
      }, f.at, 0, { y });
      for (let i = 0; i < 5; i++) {
        put(f, 'sn_cafe', 3 + i * 4.4, d0 - 3.4, { y, rot: f.heading(f.at) + Math.PI / 2 });
        if (i % 2 === 0) put(f, 'sn_umb', 4.4 + i * 4.4, d0 - 3.8, { y });
      }
      for (const [ds, i] of [[1, 0], [22, 1]]) put(f, `sn_cat${i}`, ds, d0 - 5.6, { y: y + 0.95, rot: 1.6 });
    },
    gaidaros(f, p) {
      const side = p.side || 1, d = side * (f.half + 3.6);
      const n = 4;
      for (let i = 0; i < n; i++) put(f, i % 2 ? 'sn_donkey2' : 'sn_donkey', 3 + i * 3.3, d + Math.sin(i * 2) * 0.5, { y: f.roadY(f.at + 3 + i * 3.3) - 0.2, rot: Math.PI / 2 + f.heading(f.at) + (i === 3 ? 0.4 : 0.05 * i) });
      put(f, 'sn_caper', -2, d + side * 1.6, { y: f.roadY(f.at) - 0.25 });
    },
    karavia(f) {
      // yachts and caiques anchored in the drowned crater
      const list = Array.from({ length: 9 }, (_, i) => ({ s: f.at + i * 26 + f.rnd() * 18, d: -(f.half + 130 + f.rnd() * 220), v: i % 3 === 0 }));
      const meshes = list.map((o) => f.add(new THREE.Mesh(P[o.v ? 'sn_yacht' : 'sn_caique'].geometry, P[o.v ? 'sn_yacht' : 'sn_caique'].material), o.s, o.d, { y: 0, rot: f.rnd() * 6 }));
      return { update: ({ t }) => meshes.forEach((m, i) => { m.position.y = 0.1 * Math.sin(t + i); }) };
    },
    yposkafa(f) {
      // cave houses dug into the soft ash of the cliff
      for (let i = 0; i < 6; i++) put(f, `sn_h${[1, 4, 1, 3, 4, 1][i]}`, i * 7.4, f.half + 8.4, { face: 'road', y: f.roadY(f.at + i * 7.4) - 0.1, color: SN_WALL[[5, 0, 6, 8, 9, 0][i]] });
      T.rocks(f, (soup, rnd) => { for (let i = 0; i < 6; i++) crag(soup, rnd, rnd() * 3, 1, -i * 8, 5, 6.5 + rnd() * 2, 6, i % 2 ? '#a87858' : '#8a5c48', { rough: 0.3 }); }, f.at, f.half + 17, f.roadY(f.at));
    },
    skaros(f) {
      // the great rock of Skaros standing out into the crater, a white chapel at its foot
      const s = f.at + 30, d = -(f.half + 92), y = f.roadY(f.at);
      T.rocks(f, (soup, rnd) => {
        crag(soup, rnd, 0, -46, 0, 32, 52, 26, '#8a6050', { rough: 0.24 });
        crag(soup, rnd, -6, -6, -3, 13, 22, 12, '#6a4c42', { rough: 0.3 });
        crag(soup, rnd, -8, 12, -4, 8, 12, 8, '#a0745c', { rough: 0.36 });
        crag(soup, rnd, 24, -30, 8, 18, 30, 15, '#54423c', { rough: 0.3 });
      }, s, d, y - 14);
      put(f, 'sn_chapel', 40, -(f.half + 54), { y: y - 13, face: 'road', scale: 0.9 });
    },
    bougainvillea(f) {
      for (let i = 0; i < 7; i++) {
        const s = f.at + i * 4;
        put(f, 'sn_oleander', i * 4, f.half + 2.6, { y: f.roadY(s) - 0.2, scale: 1.15 });
        if (i % 2) put(f, 'sn_h0', i * 4, f.half + 8.4, { face: 'road', y: f.roadY(s) - 0.1, color: SN_WALL[i % 6] });
      }
      T.foliage(f, (soup, rnd) => { for (let i = 0; i < 260; i++) { const t = rnd(), x = -(f.half + 1.6) + t * (f.half * 2 + 3.6), y = 5.6 + 0.8 * Math.sin(Math.PI * t) + (rnd() - 0.5) * 0.9 - (t < 0.06 || t > 0.94 ? rnd() * 3 : 0); card(soup, i % 6 ? LEAF.bract : LEAF.broad, V(x, y, (rnd() - 0.5) * 1.8), 0.95, 0.95, col(i % 6 ? ['#d21f7a', '#ee3a96', '#c01a8a'][i % 3] : '#3c6424'), V(x, 4.6, 0), rnd() * 3, rnd() - 0.5, rnd() * 6); } }, f.at + 12, 0, f.roadY(f.at + 12));
      for (const side of [-1, 1]) f.build((b) => soft(b, -0.45, -1, -0.45, 0.45, 5.6, 0.45, 'plaster#fbfaf6', 0.2), f.at + 12, side * (f.half + 1.7), { y: f.roadY(f.at + 12) });
    },
    gates(f) {
      for (let i = 0; i < 5; i++) {
        put(f, `sn_cat${i % 3}`, i * 3.2, f.half + 0.8, { y: f.roadY(f.at + i * 3.2) + 0.6, rot: -1.4 + i * 0.5, scale: 1.25 });
      }
      f.build((b) => { for (let i = 0; i < 6; i++) pot(b, i * 0.55 - 1.4, (i % 2) * 0.3, { r: 0.2, h: 0.4, mat: i % 2 ? 'paint#1c56a8' : 'tile#c47a50' }); }, f.at + 17, f.half + 1.7, { y: f.roadY(f.at + 17) - 0.1 });
    },
    kastro(f) {
      // the ruined corner bastion at the tip of Oia where everyone waits for the sun to go down
      const s = f.at + 8, d = -(f.half + 30), y = f.roadY(s) - 6;
      f.build((b) => {
        b.cyl(0, -14, 0, 8, 7, 17, 'rubble#c89a70', { seg: 18 });
        for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU, h = 0.5 + hash(i * 3.1) * 1.6; b.at(Math.sin(a) * 6.8, 3, Math.cos(a) * 6.8, a, () => b.box(-0.9, 0, -0.45, 0.9, h, 0.45, 'rubble#b8885c')); }
        b.box(-13, -14, -1.6, -6, 2.2, 1.6, 'rubble#c09068');
      }, s, d, { y });
      spinNothing();
    },
    agora(f) {
      for (let i = 0; i < 5; i++) put(f, `sn_shop${(i + (f.at > 4700 ? 2 : 0)) % 5}`, i * 7.4, f.half + 6, { face: 'road', y: f.roadY(f.at + i * 7.4) - 0.12, color: SN_WALL[(i * 3) % 8] });
      for (let i = 0; i < 4; i++) put(f, 'sn_lamp', 3.7 + i * 7.4, f.half + 1.4, { y: f.roadY(f.at + 3.7 + i * 7.4) });
    },
  };
  function spinNothing() {}

  return {
    parts: P, populate, events,
    backdrop(b) {
      // the far rim of the crater: the island of Therasia and the cliffs closing the ring
      b.range({ r0: 1500, r1: 2000, na: 900, nr: 18, height: (x, z, th, t) => b.crest(t, x, z) * Math.exp(-((b.angle(th, 196 * b.DEG) / 0.5) ** 2)) * (60 + 28 * b.ridged(x / 260, z / 260)) },
        { rock: '#8a5a48', rock2: '#5a4038', veg: '#5a5a3a', vegLine: 40, vegAmt: 0.25, strata: 1, haze: 0.34, bump: 0.9, mist: 0.2 }, -20);
      // the young black volcano in the middle of the water
      b.range({ r0: 850, r1: 1150, na: 900, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * Math.exp(-((b.angle(th, 172 * b.DEG) / 0.2) ** 2)) * (20 + 14 * b.ridged(x / 110, z / 110)) },
        { rock: '#2e2624', rock2: '#453430', veg: '#2e3424', vegLine: 14, vegAmt: 0.3, haze: 0.2, bump: 1, mist: 0.1 }, -18);
      // islands far off towards the sunset
      b.range({ r0: 2400, r1: 2850, na: 600, nr: 10, height: (x, z, th, t) => b.crest(t, x, z) * (50 * Math.exp(-((b.angle(th, -140 * b.DEG) / 0.12) ** 2)) + 70 * Math.exp(-((b.angle(th, 120 * b.DEG) / 0.2) ** 2))) },
        { rock: '#7a7080', veg: '#5a6070', vegLine: 200, vegAmt: 0.5, haze: 0.74, bump: 0.3 }, -30);
    },
  };
}

// bands of black, rust and ochre ash down the wall of the crater; black earth where the vines grow
const SN_STRATA = [['rock', [0.55, 0.45, 0.42]], ['rock', [1.15, 0.68, 0.5]], ['rock', [0.8, 0.6, 0.5]], ['rock', [1.3, 1.05, 0.82]], ['rock', [0.62, 0.42, 0.36]]];
const snGround = (crater) => (s, d, y, ry) => (d < 0 && Math.abs(d) > crater && y < ry - 1.5 ? SN_STRATA[Math.floor(y / 8.5 + 1.6 * noise(s / 70, y / 30) + 40) % 5] : null);
const SN_LAND = { verge: ['soil', [1.0, 0.86, 0.68]], land: ['soil', [1.12, 0.95, 0.72]], shore: ['sand', [0.42, 0.36, 0.34]] };
const SN_VILLAGE = { pave: ['paving', [1.1, 1.05, 0.95]], verge: ['paving', [1.05, 0.98, 0.86]], land: ['paving', [1.1, 1.0, 0.84]], shore: ['sand', [0.42, 0.36, 0.34]] };
const SN_ASH = { verge: ['sand', [0.66, 0.64, 0.62]], land: ['sand', [0.5, 0.49, 0.49]], shore: ['sand', [0.42, 0.36, 0.34]] };
// among the houses of the slope: whitewashed terraces and paths, the rust-red rock showing between
const snTerraces = (s, d, y, ry) => (d < -4.8 && d > -SN_RIM_END - 1 ? (noise(s / 9, d / 4) > 0.7 ? ['rock', [0.95, 0.74, 0.58]] : ['paving', [1.16, 1.1, 0.98]]) : snGround(SN_RIM_END + 1)(s, d, y, ry));
const snInland = (s, d, y, ry) => (d > 0 && d < 8 ? ['paving', [1.06, 1.0, 0.88]] : snTerraces(s, d, y, ry));
const SN_SCRUB = [
  { kind: 'sn_caper', per100: 14, d: [4.6, 40], scale: [0.6, 1.3] },
  { kind: 'grass', per100: 45, d: [3.6, 20], h: [0.22, 0.55], tint: '#d0b878' },
  { kind: 'yellow', per100: 10, d: [4, 14], h: [0.2, 0.45] },
];

const SANTORINI = {
  id: 'gr-santorini', country: 'Hy Lạp', name: 'Santorini', flag: '🇬🇷', continent: 'europe', leftHand: false,
  blurb: 'Đường trên miệng núi lửa, nhà trắng, mái vòm xanh và hoàng hôn Oia',
  kind: ['island', 'coast', 'town', 'volcano'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.3, surface: 'asphalt', bend: 0.95, height: SN_H, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#0e4474', mix: 0.82, waves: 0.6 },
  times: { sunset: 6, day: 3, dawn: 2, night: 2 },
  weather: { clear: 9, overcast: 0.4, rain: 0, storm: 0, snow: 0, fog: 0.2 },
  air: { tint: '#e4cfc4', mix: 0.1, near: 300, far: 2000 },
  life: ['gulls'],
  traffic: {
    density: 0.35,
    mix: { hatch: 3, suv: 1, van: 1, minivan: 1, bus: 0.6, scooter: 4, moto: 1.4, pickup: 0.6, taxi: 0.7 },
  },
  people: { density: 0.45, dress: ['váy trắng dài', 'váy xanh cobalt', 'áo linen', 'mũ cói rộng vành', 'ông lão mũ lưỡi trai đen'], activities: ['chụp ảnh mái vòm xanh', 'ngắm hoàng hôn', 'ngồi kafeneio', 'dắt lừa', 'phơi cà chua bi', 'tỉa nho kouloura', 'vẽ tranh'] },
  signs: { style: 'vienna', lang: 'el', name: 'ΟΙΑ · OIA', alt: 'Σαντορίνη · Santorini', board: { bg: '#1c4f9c', fg: '#ffffff' } },
  authentic: {
    oinopoieio: 'Nhà làm vang Assyrtiko trong hầm vòm trắng',
    xoklisi: 'Nhà nguyện nhỏ mái vòm xanh rải khắp đảo',
    tomata: 'Cà chua bi và đậu fava là đặc sản đất tro núi lửa',
    mylos: 'Cối xay gió trắng mái tranh của quần đảo Cyclades',
    kampanario: 'Tường chuông vòm ba tầng trước nhà thờ Santorini',
    trouloi: 'Mái vòm xanh nhìn xuống miệng núi lửa',
    kafeneio: 'Sân cà phê trên mép vách caldera',
    gaidaros: 'Đàn lừa thồ quen thuộc trên các lối bậc thang của đảo',
    karavia: 'Du thuyền và thuyền caique neo trong lòng miệng núi lửa',
    yposkafa: 'Nhà hang yposkafo đào vào tầng tro mềm',
    skaros: 'Mỏm đá Skaros nhô ra biển ở Imerovigli',
    bougainvillea: 'Giàn hoa giấy bắc ngang lối vào làng',
    gates: 'Mèo nằm sưởi trên tường vôi trắng',
    kastro: 'Tàn tích pháo đài Oia, chỗ ngắm hoàng hôn nổi tiếng',
    agora: 'Phố quán nhỏ, tiệm gốm và hiệu sách ở Oia',
    birds: 'Chim yến bay dọc vách núi lửa',
    boats: 'Phà ra cảng Athinios',
  },
  route: {
    length: 5600, limit: 40,
    zones: [{ from: 0, limit: 45 }, { from: 1000, limit: 35 }, { from: 3200, limit: 45 }, { from: 4100, limit: 30 }],
    blend: 100,
    segments: [
      { at: 0, id: 'pyrgos', name: 'Ruộng nho Pyrgos', terrain: sides(snPyrgosL, snPyrgosR), ground: SN_ASH, plants: [...SN_SCRUB, { kind: 'broad', per100: 1, d: [40, 110], h: [3, 5], tint: '#b8c090' }] },
      { at: 950, id: 'fira', name: 'Mép caldera Fira', terrain: sides(snRim, snEast), ground: { ...SN_VILLAGE, at: snTerraces }, pavement: 1.4, verge: 0, kerb: '#e8e4d8',
        plants: [...SN_SCRUB, { kind: 'sn_oleander', per100: 5, d: [42, 90], side: 'right' }, { kind: 'sn_fico', per100: 3, d: [4.5, 9], side: 'left', scale: [0.6, 1.1] }, { kind: 'palm', per100: 1.2, d: [40, 80], side: 'right', h: [4, 6] }] },
      { at: 2200, id: 'imerovigli', name: 'Vách núi lửa Imerovigli', terrain: sides(snRim, snEast), ground: { ...SN_LAND, at: snInland }, verge: 1.4,
        plants: [...SN_SCRUB, { kind: 'sn_agave', per100: 5, d: [4.6, 13], scale: [0.6, 1.2] }, { kind: 'sn_fico', per100: 4, d: [5, 14], scale: [0.6, 1.1] }, { kind: 'bush', per100: 8, d: [8, 60], h: [0.8, 1.6], tint: '#a8a878' }] },
      { at: 3250, id: 'fields', name: 'Đồng cối xay Finikia', terrain: sides(snPyrgosL, snEast), ground: SN_ASH, plants: [...SN_SCRUB, { kind: 'sn_oleander', per100: 2, d: [5, 9] }] },
      { at: 4100, id: 'oia', name: 'Làng Oia', terrain: sides(snOiaL, snOiaR), ground: { ...SN_VILLAGE, at: snGround(52) }, pavement: 1.6, kerb: '#eeeae0',
        plants: [...SN_SCRUB, { kind: 'palm', per100: 1, d: [30, 50], side: 'right', h: [4, 6] }] },
    ],
    events: [
      { at: 90, span: 14, kind: 'oinopoieio', name: 'Nhà làm vang', clear: [3, 19] },
      { at: 260, kind: 'xoklisi', name: 'Nhà nguyện giữa ruộng nho', params: { side: -1, d: 10 }, clear: [-18, -4] },
      { at: 430, span: 10, kind: 'tomata', name: 'Quầy cà chua bi và fava', clear: [3, 9] },
      { at: 620, span: 12, kind: 'mylos', name: 'Cối xay gió cũ', params: { side: -1, n: 1 }, clear: [-26, -10], lead: 900 },
      { at: 800, kind: 'kampanario', name: 'Tường chuông Pyrgos', params: { side: 1 }, clear: [3, 14] },
      { at: 1010, span: 24, kind: 'kafeneio', name: 'Cà phê trên miệng núi lửa', clear: [-12, -3] },
      { at: 1180, span: 40, kind: 'trouloi', name: 'Mái vòm xanh Firostefani', params: { side: -1 }, clear: [-52, -4], lead: 900 },
      { at: 1380, span: 16, kind: 'gaidaros', name: 'Đàn lừa thồ', params: { side: 1 }, clear: [3, 7] },
      { at: 1500, span: 240, kind: 'karavia', name: 'Thuyền trong caldera', lead: 900, trail: 300 },
      { at: 1760, span: 30, kind: 'agora', name: 'Phố Fira', clear: [3, 12] },
      { at: 1960, kind: 'kampanario', name: 'Tháp chuông vôi trắng', params: { side: -1 }, clear: [-14, -3] },
      { at: 2140, kind: 'birds', name: 'Đàn yến', params: { species: 'swallow', d: -30, count: 30, height: 10 } },
      { at: 2300, span: 60, kind: 'skaros', name: 'Mỏm đá Skaros', clear: [-110, -40], lead: 1100, trail: 200 },
      { at: 2520, span: 40, kind: 'yposkafa', name: 'Nhà hang yposkafa', clear: [3, 22] },
      { at: 2740, kind: 'xoklisi', name: 'Nhà nguyện mép vực', params: { side: -1, d: 7 }, clear: [-15, -4] },
      { at: 2900, span: 20, kind: 'gates', name: 'Mèo trên tường trắng', clear: [3, 6] },
      { at: 3060, span: 24, kind: 'bougainvillea', name: 'Cổng hoa giấy', clear: [3, 13] },
      { at: 3330, span: 40, kind: 'mylos', name: 'Ba cối xay gió', params: { side: 1, n: 3 }, clear: [8, 30], lead: 1000 },
      { at: 3540, span: 14, kind: 'gaidaros', name: 'Lừa về chuồng', params: { side: -1 }, clear: [-8, -3] },
      { at: 3720, span: 14, kind: 'oinopoieio', name: 'Hầm vang Assyrtiko', clear: [3, 19] },
      { at: 3900, kind: 'xoklisi', name: 'Nhà nguyện Finikia', params: { side: 1, d: 8 }, clear: [3, 16] },
      { at: 4070, kind: 'kampanario', name: 'Cổng vào Oia', params: { side: 1 }, clear: [3, 12] },
      { at: 4200, span: 36, kind: 'agora', name: 'Phố Oia', clear: [3, 12] },
      { at: 4420, span: 40, kind: 'trouloi', name: 'Ba mái vòm Oia', params: { side: -1 }, clear: [-52, -4], lead: 900 },
      { at: 4620, span: 24, kind: 'bougainvillea', name: 'Hoa giấy Oia', clear: [3, 13] },
      { at: 4800, span: 36, kind: 'agora', name: 'Tiệm gốm và hiệu sách', clear: [3, 12] },
      { at: 5010, span: 24, kind: 'mylos', name: 'Cối xay gió Oia', params: { side: -1, n: 2 }, clear: [-28, -9], lead: 1000 },
      { at: 5180, span: 16, kind: 'kastro', name: 'Pháo đài ngắm hoàng hôn', clear: [-48, -10], lead: 900 },
      { at: 5340, span: 20, kind: 'kafeneio', name: 'Sân ngắm hoàng hôn', clear: [-12, -3] },
      { at: 5480, span: 40, kind: 'trouloi', name: 'Mái vòm trong chiều', params: { side: -1 }, clear: [-52, -4] },
    ],
  },
  init: snInit,
};

/* =====================================================================================
   PROVENCE, first week of July: lavender to the horizon on the Valensole plateau, sunflowers,
   a plane-tree avenue, the grey Cistercian abbey in its hollow, dry-stone country and a
   village of shutters, fountains and a wrought-iron bell cage.
   ===================================================================================== */
const PV_H = (s) => 26 + 4.5 * Math.sin(s / 390 + 1) + 2 * Math.sin(s / 143);
const pvPlateau = (s, a, ry, level, side) => ry - 0.35 - smooth(8, 40, a) * 0.3 + smooth(45, 180, a) * 5 * fbm(s / 210 + side * 3, a / 150) + smooth(240, 600, a) * (14 * fbm(s / 300, a / 220) - 8);
// the narrow hollow that hides the abbey: ground falls gently to the left, the hillside stands behind
const pvHollow = (s, a, ry) => ry - 0.35 - smooth(8, 26, a) * 3.2 + smooth(84, 170, a) * 34 + smooth(90, 220, a) * 7 * fbm(s / 80, a / 60);
const pvHillR = (s, a, ry) => ry - 0.35 + smooth(9, 70, a) * 9 + 4 * fbm(s / 70, a / 50) * smooth(12, 40, a);
const pvGarrigueL = (s, a, ry) => ry - 0.35 - smooth(9, 130, a) * 13 + 5 * fbm(s / 90, a / 60) * smooth(12, 50, a) + smooth(240, 520, a) * 6;
const pvGarrigueR = (s, a, ry) => ry - 0.35 + smooth(10, 110, a) * 11 + 5 * fbm(s / 75 + 4, a / 55) * smooth(10, 40, a);
const pvTown = (s, a, ry) => ry - 0.35 + smooth(24, 120, a) * 4 * fbm(s / 90, a / 70);

function lavenderRow(soup, rnd, { lite = false } = {}) {
  const tint = ['#ffffff', '#f0e4ff', '#dcd0ff', '#fff0ff'];
  const n = lite ? 5 : 9;
  for (let i = 0; i < n; i++) {
    const x = -3 + (i + 0.5) * (6 / n) + (rnd() - 0.5) * 0.12, h = 0.58 + rnd() * 0.16, c = col(tint[(rnd() * 4) | 0]);
    if (lite) cross(soup, LEAF.lavender, x, 0, 1.5, h, c, { n: 2, yaw: 0.6 + rnd() * 0.4 });
    else {
      cross(soup, LEAF.lavender, x, (rnd() - 0.5) * 0.1, 1.05, h, c, { n: 2, yaw: rnd() * 3 });
      // the rounded shoulders of the clump
      for (const s of [-1, 1]) card(soup, LEAF.lavender, V(x, h * 0.34, s * 0.24), 0.7, h * 0.8, c, V(x, -0.2, 0), s > 0 ? 0 : Math.PI, -0.65, (rnd() - 0.5) * 0.4);
    }
  }
}
// a whole block of rows seen from afar
function lavenderFar(soup, rnd) {
  for (let r = -5.25; r <= 5.3; r += 1.75) for (let x = -5.2; x <= 5.3; x += 1.74) {
    card(soup, LEAF.lavender, V(x, 0.34, r), 2.1, 0.72, col('#f4eaff'), V(x, -0.6, r - 0.8), (rnd() - 0.5) * 0.2, -0.3);
  }
}
function beehives(b, rnd) {
  const paints = ['#e8e4d8', '#6a9ac0', '#e8c860', '#8ab080', '#d87868'];
  for (let i = 0; i < 9; i++) {
    const x = (i % 5) * 0.95 - 2 + (i > 4 ? 0.45 : 0), z = i > 4 ? -1.3 : 0, m = `wood${paints[(rnd() * 5) | 0]}`;
    for (const s of [-0.26, 0.26]) b.box(x + s - 0.04, -0.2, z - 0.24, x + s + 0.04, 0.24, z + 0.24, 'wood#6a5036');
    b.box(x - 0.34, 0.24, z - 0.28, x + 0.34, 0.62, z + 0.28, m);
    b.box(x - 0.34, 0.63, z - 0.28, x + 0.34, 0.95, z + 0.28, m);
    b.box(x - 0.39, 0.95, z - 0.33, x + 0.39, 1.04, z + 0.33, 'metal#a8acb0');
    b.box(x - 0.18, 0.28, z + 0.28, x + 0.18, 0.31, z + 0.34, 'paint#2a2018');
  }
}
// the low stone farmhouse of the plateau with its blue shutters
function mas(b, soup, rnd, v) {
  const stone = v ? 'rubble#d8ccb4' : 'rubble#ccbea4', roof = 'tile#c4825a', frame = 'stone#e4dccc', sh = `shutters#${v ? '7c90b8' : '8a86b0'}`;
  b.box(-10, -3, -4.6, 9.6, 0.2, 4.6, 'rubble#b8ac94');
  const wing = (x0, x1, floors, z, bays, door, roofY) => {
    b.facade({ x0, x1, y0: 0.2, z, floors, fh: 2.85, bays, wall: stone, win: sh, ww: 0.3, wh: 0.46, frame, door, doorFill: 'door#6a7aa0', cornice: false });
    b.quad(V(x0, 0.2, -4), V(x0, 0.2, z), V(x0, roofY, z), V(x0, roofY, -4), stone, { double: true });
    b.quad(V(x1, 0.2, -4), V(x1, 0.2, z), V(x1, roofY, z), V(x1, roofY, -4), stone, { double: true });
    b.quad(V(x0, 0.2, -4), V(x1, 0.2, -4), V(x1, roofY, -4), V(x0, roofY, -4), stone, { double: true });
    b.gable((x0 + x1) / 2, roofY, (z - 4) / 2, x1 - x0, z + 4, 1.35, roof, { over: 0.3, wall: stone });
  };
  wing(-9.4, -3.4, 1, 3.2, 2, -1, 3.4);
  wing(-3.4, 3.8, 2, 4, 3, 1, 5.9);
  wing(3.8, 9, 2, 3.5, 2, -1, 5.2);
  for (const x of [-1.9, 2.2]) b.box(x, 6.5, -1.4, x + 0.6, 7.8, -0.8, stone).box(x - 0.08, 7.8, -1.48, x + 0.68, 7.95, -0.72, 'tile#b0704a');
  for (const x of [-7.6, -4.6, -2.2, 3, 5.4]) { pot(b, x, 4.6, { y: 0.2, r: 0.3, h: 0.5, mat: 'tile#c88858' }); mass(soup, rnd, { x, y: 1.0, z: 4.6, rx: 0.36, ry: 0.36, rz: 0.36, n: 9, size: 0.42, cell: x % 2 > 0 ? LEAF.flower : LEAF.lavender, colours: x % 2 > 0 ? ['#f04858'] : ['#ffffff'] }); }
  // a climbing vine over the door and a stone bench
  for (let i = 0; i < 44; i++) card(soup, LEAF.vine, V(-3.2 + rnd() * 6, 2.75 + rnd() * 0.45, 4.2 + rnd() * 0.3), 0.7, 0.7, col(i % 2 ? '#5c8a2a' : '#74a034'), V(0, 1.5, 2), rnd() - 0.5, rnd() - 0.5, rnd() * 6);
  b.box(6, 0.2, 4, 8, 0.65, 4.5, 'stone#d4ccb8');
}
function borie(b) {
  b.lathe(0, -0.3, 0, [[2.5, 0], [2.45, 1.4], [2.2, 2.0], [1.7, 2.7], [1.05, 3.25], [0.4, 3.55], [0.05, 3.62]], 'rubble#c4baa4', { seg: 18 });
  for (const [y, r] of [[1.7, 2.45], [2.4, 2.08], [3.0, 1.5]]) b.lathe(0, y, 0, [[r + 0.14, 0], [r + 0.1, 0.12], [r - 0.3, 0.2]], 'stone#b0a690', { seg: 18 });
  b.box(-0.55, -0.3, 2.3, 0.55, 1.5, 2.56, 'paint#1c1814');
  b.box(-0.75, 1.5, 2.28, 0.75, 1.78, 2.66, 'stone#d0c6ae');
  for (const s of [-1, 1]) b.box(s * 0.68 - 0.14, -0.3, 2.3, s * 0.68 + 0.14, 1.5, 2.64, 'stone#c8bea6');
}
// the Cistercian abbey: plain pale stone, stone-slab roofs, a squat bell tower over the crossing
function cistercian(b) {
  const w = 'stone#d8ceb6', roof = 'stone#a8a090', trim = 'stone#e4dcc6', dark = 'paint#2c2820';
  b.box(-22, -5, -15, 24, 0.3, 14, 'rubble#b8ae96');
  // church along x with its apses at the east end
  b.box(-19, 0.3, -12, 9, 9.5, -4, w);
  b.gable(-5, 9.5, -8, 28, 8, 2.3, roof, { over: 0.25, wall: w });
  for (const z of [-13.8, -2.2]) b.box(-19, 0.3, Math.min(z, z < -8 ? -12 : -4), 9, 5.8, Math.max(z, z < -8 ? -12 : -4), w);
  for (const [z0, z1] of [[-13.95, -12], [-4, -2.05]]) b.quad(V(-19, z0 < -8 ? 5.7 : 7.4, z0), V(9, z0 < -8 ? 5.7 : 7.4, z0), V(9, z0 < -8 ? 7.4 : 5.7, z1), V(-19, z0 < -8 ? 7.4 : 5.7, z1), roof, { double: true });
  // transept and crossing tower
  b.box(5, 0.3, -15.5, 13, 9.5, 0.5, w);
  b.at(9, 0, -7.5, Math.PI / 2, () => b.gable(0, 9.5, 0, 16, 8, 2.3, roof, { over: 0.25, wall: w }));
  b.box(6.6, 9.5, -10.4, 11.4, 16, -5.6, w).box(6.4, 16, -10.6, 11.6, 16.3, -5.4, trim);
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.at(9, 0, -8, ry, () => { for (const x of [-0.75, 0.75]) { b.box(x - 0.35, 12.8, 2.36, x + 0.35, 14.6, 2.46, dark); b.cyl(x, 14.6, 2.41, 0.35, 0.02, 0.4, dark, { seg: 8 }); } });
  b.pyramid(9, 16.3, -8, 5.4, 5.4, 2.6, roof);
  for (const [z, r, h] of [[-8, 3, 7], [-13, 1.5, 4.6], [-2.6, 1.5, 4.6]]) {
    const x = 13;
    b.cyl(x, 0.3, z, r, r, h, w, { seg: 16, cap: false });
    b.lathe(x, h + 0.3, z, [[r + 0.2, 0], [r * 0.5, r * 0.34], [0.05, r * 0.55]], roof, { seg: 16 });
    for (const a of [Math.PI / 2 - 0.6, Math.PI / 2, Math.PI / 2 + 0.6]) b.at(x + Math.sin(a) * r, 0, z + Math.cos(a) * r, a, () => b.box(-0.16, h * 0.5, -0.02, 0.16, h * 0.8, 0.07, dark));
  }
  // the monks' long wing and cloister, towards the viewer
  b.box(-4, 0.3, -2, 3.5, 7.6, 12, w);
  b.at(-0.25, 0, 5, Math.PI / 2, () => b.gable(0, 7.6, 0, 14, 7.5, 2, roof, { over: 0.25, wall: w }));
  b.box(3.5, 0.3, 6, 22, 6.2, 12, w);
  b.gable(12.75, 6.2, 9, 18.5, 6, 1.7, roof, { over: 0.25, wall: w });
  for (let x = -17; x <= 3; x += 4) { b.box(x - 0.2, 2.4, -2.02, x + 0.2, 4.2, -1.95, dark); b.box(x + 1.75, 0.3, -2.15, x + 2.25, 5.4, -1.6, trim); }
  for (let x = 5.5; x <= 20; x += 2.6) for (const y of [1.3, 3.9]) b.box(x - 0.28, y, 12.01, x + 0.28, y + 1.1, 12.07, dark);
  for (let z = 0; z <= 10; z += 2.5) for (const y of [1.4, 4.6]) b.box(-4.07, y, z - 0.28, -4.01, y + 1.2, z + 0.28, dark);
  b.box(-19.06, 3.4, -8.5, -19.0, 6.4, -7.5, dark);
  b.box(-19.06, 0.3, -5.8, -19.0, 2.8, -4.6, 'door#5a4028');
}
/* A perched village of the Luberon (Gordes above all): houses of pale dry limestone stepped round a
   rocky spur, their terracotta roofs overhanging, shutters closed against the sun; dry-stone terrace
   walls and cypresses between them; on the crown the château with its round towers and the church,
   its square tower carrying a wrought-iron bell cage. About 38 m from the foot to the tower cross. */
function perched(b, soup, rnd) {
  const R = 34, H = 24, sx = 1.18, sz = 0.88;
  const hill = (x, z) => H * (1 - Math.pow(Math.min(1, Math.hypot(x / sx, z / sz) / R), 1.45));
  const stones = ['rubble#ead9b8', 'stone#eedfc0', 'rubble#dccaa8', 'rubble#f0e2c6', 'plaster#e8cea4', 'rubble#d8c8a8', 'plaster#f2dcb4', 'stone#e2d0ac'];
  // weathered Luberon terracotta, dusty rather than red, laid in courses
  const roofs = ['stone#cc9070', 'stone#bc8264', 'stone#d8a07a', 'stone#ac8a78', 'stone#cc9a78'];
  const shutters = ['shutters#8a98ac', 'shutters#94a890', 'shutters#a098b4', 'shutters#b0a488', 'shutters#7c94a4'];
  const pickOf = (list) => list[(rnd() * list.length) | 0];
  // the rock of the spur itself, with its scree running down below the lowest houses
  const rings = [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.98, 1.1, 1.24, 1.42], seg = 40, grid = [];
  rings.forEach((k, j) => {
    const row = [];
    for (let i = 0; i <= seg; i++) {
      const a = ((i % seg) / seg) * TAU, wob = 1 + 0.12 * fbm(Math.cos(a) * 2.3 + 4, Math.sin(a) * 2.3 + k);
      const x = Math.cos(a) * R * k * wob * sx, z = Math.sin(a) * R * k * wob * sz;
      const y = k <= 1 ? hill(x / wob, z / wob) - 2.2 - 1.2 * noise((i % seg) * 1.3, j * 2.1) : -2 - (k - 1) * 46 - 2 * noise((i % seg) * 0.9, j);
      row.push(V(x, y, z));
    }
    grid.push(row);
  });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) {
    const m = hash(i * 7.1 + j * 3.3), mat = m < 0.6 ? 'rock#cfc0a2' : 'rock#bcae92';
    b.tri(grid[j][i], grid[j + 1][i + 1], grid[j + 1][i], mat);
    b.tri(grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], mat);
  }
  const tree = (x, y, z, kind) => {
    if (kind < 0.45) { // a cypress: a narrow dark flame
      const h = 7 + rnd() * 4.5;
      for (let k = 0; k < 7; k++) mass(soup, rnd, { x, y: y + 1.2 + (k / 7) * h, z, rx: 0.95 * (1 - k / 9), ry: h / 10, rz: 0.95 * (1 - k / 9), n: 6, size: 1.8 * (1 - k / 12), cell: LEAF.needle, colours: ['#2a4424', '#355030'] });
    } else mass(soup, rnd, { x, y: y + 1.5, z, rx: 1.7 + rnd(), ry: 1.4, rz: 1.7 + rnd(), n: 11, size: 1.7, cell: LEAF.broad, colours: kind < 0.75 ? ['#4a6430', '#5c7838', '#425a2c'] : ['#8a9674', '#9ca684'] });
  };
  const house = (x, y, z, ry, w, d, floors) => {
    const h = floors * 2.55 + rnd() * 0.7, wall = pickOf(stones), roof = pickOf(roofs), sh = pickOf(shutters), trim = 'stone#e8dcc2';
    b.at(x, y, z, ry, () => {
      const zf = d / 2;
      b.box(-w / 2, -3.6, -d / 2, w / 2, h, zf, wall, { top: false });
      if (rnd() < 0.8) b.gable(0, h, 0, w, d, 1.25 + rnd() * 0.4, roof, { over: 0.45, wall });
      else b.at(0, 0, 0, Math.PI / 2, () => b.gable(0, h, 0, d, w, 0.95 + rnd() * 0.35, roof, { over: 0.4, wall }));
      if (rnd() < 0.7) { const cx = (rnd() - 0.5) * w * 0.6; b.box(cx - 0.25, h + 0.1, -0.6, cx + 0.25, h + 1.75, -0.1, wall).box(cx - 0.32, h + 1.75, -0.66, cx + 0.32, h + 1.9, -0.04, roof); }
      const cols = w > 5.6 ? 3 : 2;
      for (let f = 0; f < floors; f++) for (let c = 0; c < cols; c++) {
        const wx = -w / 2 + ((c + 0.5) * w) / cols + (rnd() - 0.5) * 0.3, wy = f * 2.55 + 0.85;
        if (f === 0 && c === 0 && rnd() < 0.7) { b.quad(V(wx - 0.5, 0, zf + 0.02), V(wx + 0.5, 0, zf + 0.02), V(wx + 0.5, 2.05, zf + 0.02), V(wx - 0.5, 2.05, zf + 0.02), pickOf(['door#7a6450', 'door#8a9aa8', 'door#6a5040'])); b.box(wx - 0.66, 2.05, zf, wx + 0.66, 2.25, zf + 0.1, trim); continue; }
        if (rnd() < 0.12) continue;
        b.quad(V(wx - 0.44, wy, zf + 0.02), V(wx + 0.44, wy, zf + 0.02), V(wx + 0.44, wy + 1.15, zf + 0.02), V(wx - 0.44, wy + 1.15, zf + 0.02), rnd() < 0.7 ? sh : 'window');
        b.box(wx - 0.54, wy - 0.12, zf - 0.02, wx + 0.54, wy, zf + 0.12, trim);
      }
      for (const s of [-1, 1]) for (let f = 0; f < floors; f++) if (rnd() < 0.55) {
        const zz = (rnd() - 0.5) * d * 0.5, wy = f * 2.55 + 0.9, xx = s * (w / 2 + 0.02);
        b.quad(V(xx, wy, zz + s * 0.38), V(xx, wy, zz - s * 0.38), V(xx, wy + 1.05, zz - s * 0.38), V(xx, wy + 1.05, zz + s * 0.38), rnd() < 0.6 ? sh : 'window');
      }
    });
  };
  for (let ring = 0, r = 11.5; r <= R - 1; ring++, r += 4.7) {
    const n = Math.round((TAU * r) / 6.3);
    for (let i = 0; i < n; i++) {
      const a = ((i + (rnd() - 0.5) * 0.35) / n) * TAU + ring * 0.41, rr_ = r + (rnd() - 0.5) * 1.6;
      const x = Math.cos(a) * rr_ * sx, z = Math.sin(a) * rr_ * sz, y = hill(x, z) - 0.8, out = Math.atan2(x, z) + (rnd() - 0.5) * 0.55;
      const u = rnd();
      if (u < 0.2) { tree(x, y, z, rnd()); continue; }
      // long, low houses: two floors and a broad roof, a few taller, sheds of one floor lower down
      house(x, y, z, out, 4.8 + rnd() * 3.4, 4.2 + rnd() * 1.4, u > 0.86 && r < 24 ? 3 : u < 0.52 && r > 17 ? 1 : 2);
      if (u > 0.55) tree(x + Math.sin(out) * 3.6 + 1.2, y - 1.4, z + Math.cos(out) * 3.6, rnd());
      // the dry-stone terrace the row stands on
      if (ring % 2 === 1) {
        const a1 = a + TAU / n, P = (ang, yy) => V(Math.cos(ang) * (r + 2.9) * sx, yy, Math.sin(ang) * (r + 2.9) * sz), top = hill(Math.cos(a) * (r + 1) * sx, Math.sin(a) * (r + 1) * sz) - 0.6;
        b.quad(P(a1, top - 4), P(a, top - 4), P(a, top), P(a1, top), 'rubble#b8a88a');
      }
    }
  }
  // the slopes below are green: holm oaks, olives in their terraces, cypresses
  for (let i = 0; i < 120; i++) { const a = rnd() * TAU, r = R * (0.92 + rnd() * rnd() * 0.46); tree(Math.cos(a) * r * sx, -3.2 - Math.max(0, r / R - 0.98) * 44, Math.sin(a) * r * sz, 0.2 + rnd() * 0.8); }
  // the château on the crown: a broad keep of pale stone between two round towers
  const keep = 'stone#dccaa8';
  b.at(-6, H - 3.5, 0, 0.12, () => {
    b.box(-7.5, -6, -5, 7.5, 9.5, 5, keep);
    b.box(-7.9, 9.5, -5.4, 7.9, 10.1, 5.4, 'stone#e6d8ba');
    for (let x = -7.4; x <= 7.0; x += 1.2) for (const z of [-5.4, 4.8]) b.box(x, 10.1, z, x + 0.55, 10.7, z + 0.6, keep);
    for (const z of [-5.02, 5.02]) for (let x = -5.4; x <= 5.5; x += 2.15) for (const y of [2.2, 5.4]) b.quad(V(x - 0.36 * Math.sign(z), y, z), V(x + 0.36 * Math.sign(z), y, z), V(x + 0.36 * Math.sign(z), y + 1.5, z), V(x - 0.36 * Math.sign(z), y + 1.5, z), 'window');
    for (const [x, z] of [[-7.5, 5], [7.5, 5]]) {
      b.cyl(x, -7, z, 2.7, 2.5, 18, keep, { seg: 16, cap: false });
      b.cyl(x, 11, z, 2.95, 2.95, 0.5, 'stone#e6d8ba', { seg: 16 });
      for (let k = 0; k < 8; k++) { const t = (k / 8) * TAU; b.box(x + Math.cos(t) * 2.55 - 0.32, 11.5, z + Math.sin(t) * 2.55 - 0.32, x + Math.cos(t) * 2.55 + 0.32, 12.15, z + Math.sin(t) * 2.55 + 0.32, keep); }
      for (const y of [1.5, 5, 8.2]) b.quad(V(x - 0.22, y, z + 2.62), V(x + 0.22, y, z + 2.62), V(x + 0.22, y + 0.95, z + 2.62), V(x - 0.22, y + 0.95, z + 2.62), 'window');
    }
  });
  // the church and its bell tower, the iron cage against the sky
  b.at(8, H - 3, -2, -0.15, () => {
    b.box(-1, -6, -4.5, 9, 6.5, 2.5, 'stone#d8c6a4', { top: false });
    b.gable(4, 6.5, -1, 10, 7, 2.1, 'stone#b8947e', { over: 0.45, wall: 'stone#d8c6a4' });
    for (const x of [1.4, 4, 6.6]) arched(b, x, 2.2, 2.52, 0.75, 1.9, 'archwindow', 'stone#e8dcc2');
    b.box(-4.6, -6, -2.6, -0.8, 12, 1.2, 'stone#e0ceac');
    for (const y of [7.6, 11.6]) b.box(-4.85, y, -2.85, -0.55, y + 0.4, 1.45, 'stone#eadcbe');
    for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.at(-2.7, 0, -0.7, ry, () => arched(b, 0, 8.3, 1.93, 1.15, 2.6, 'paint#2c261e', 'stone#eadcbe'));
    b.at(-2.7, -0.9, -0.7, 0, () => ironCage(b));
  });
}
// the wrought-iron bell cage of Provence, standing on a tower top at y = 12.9
function ironCage(b) {
  const iron = 'metal#2a2a2c', R = 1.7;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, c = Math.cos(a), s = Math.sin(a);
    const pts = [[R, 12.9], [R * 1.04, 14.2], [R * 1.0, 15.0], [R * 0.66, 15.9], [R * 0.3, 16.3], [0.12, 16.8]];
    for (let k = 0; k < pts.length - 1; k++) b.beam(V(c * pts[k][0], pts[k][1], s * pts[k][0]), V(c * pts[k + 1][0], pts[k + 1][1], s * pts[k + 1][0]), 0.08, iron);
    for (const [r, y] of [[R * 1.04, 14.2], [R * 0.66, 15.9], [R, 13.1]]) b.beam(V(c * r, y, s * r), V(Math.cos(a + TAU / 8) * r, y, Math.sin(a + TAU / 8) * r), 0.07, iron);
  }
  b.lathe(0, 13.4, 0, [[0.6, 0], [0.45, 0.2], [0.34, 0.85], [0.05, 1.05]], 'metal#8a6a30', { seg: 12 });
  b.beam(V(0, 14.4, 0), V(0, 15.6, 0), 0.06, iron).beam(V(0, 16.8, 0), V(0, 18.2, 0), 0.06, iron);
  b.tri(V(0, 17.9, 0), V(0.9, 18.05, 0), V(0, 18.2, 0), iron); b.tri(V(0, 18.2, 0), V(0.9, 18.05, 0), V(0, 17.9, 0), iron);
}
// a village clock tower crowned by its wrought-iron bell cage
function campanile(b) {
  const w = 'plaster#e8c898', trim = 'stone#e8dcc4', iron = 'metal#2a2a2c';
  b.box(-2.1, -2, -2.1, 2.1, 12.5, 2.1, w);
  for (const x of [-2.1, 2.1]) for (const z of [-2.1, 2.1]) for (let y = 0; y < 12.4; y += 0.7) b.box(x - (y % 1.4 < 0.1 ? 0.42 : 0.28), y, z - (y % 1.4 < 0.1 ? 0.28 : 0.42), x + (y % 1.4 < 0.1 ? 0.42 : 0.28), y + 0.62, z + (y % 1.4 < 0.1 ? 0.28 : 0.42), trim);
  b.box(-2.45, 12.5, -2.45, 2.45, 12.9, 2.45, trim);
  b.opening(-0.9, 0, 0.9, 2.9, 2.14, 'door#7a8ab0', { wall: w, frame: trim, depth: 0.05, sill: false });
  for (const ry of [0, Math.PI / 2, -Math.PI / 2]) b.at(0, 0, 0, ry, () => {
    b.cyl(0, 10.4, 2.12, 1.0, 1.0, 0.06, trim, { seg: 20 });
    const face = new THREE.CircleGeometry(0.82, 24);
    b.mesh(face, 'paint#f4efe2', new THREE.Matrix4().makeTranslation(0, 10.4, 2.2));
    face.dispose();
    b.beam(V(0, 10.4, 2.22), V(0, 11.05, 2.22), 0.06, iron).beam(V(0, 10.4, 2.22), V(0.42, 10.4, 2.22), 0.07, iron);
  });
  ironCage(b);
}
function mossFountain(b, soup, rnd) {
  b.cyl(0, -0.3, 0, 2.5, 2.5, 1.0, 'stone#d4c8ac', { seg: 8, cap: false });
  b.lathe(0, 0.7, 0, [[2.65, 0], [2.65, 0.16], [2.3, 0.16], [2.3, -0.1]], 'stone#e4d8bc', { seg: 8, flat: true });
  b.cyl(0, 0.52, 0, 2.32, 2.32, 0.02, 'glass#4a7a78', { seg: 8 });
  b.cyl(0, 0, 0, 0.42, 0.34, 2.3, 'stone#c8bc9c', { seg: 10 });
  b.lathe(0, 2.3, 0, [[0.34, 0], [0.95, 0.3], [1.0, 0.45], [0.3, 0.5]], 'stone#c8bc9c', { seg: 14 });
  mass(soup, rnd, { y: 2.95, rx: 0.95, ry: 0.6, rz: 0.95, n: 26, size: 0.62, cell: LEAF.herb, colours: ['#4e6a22', '#66842c', '#3c561c'] });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; b.beam(V(Math.sin(a) * 0.4, 1.6, Math.cos(a) * 0.4), V(Math.sin(a) * 0.85, 1.55, Math.cos(a) * 0.85), 0.07, 'metal#8a7a50'); b.beam(V(Math.sin(a) * 0.86, 1.55, Math.cos(a) * 0.86), V(Math.sin(a) * 1.1, 0.56, Math.cos(a) * 1.1), 0.03, 'glass#b8dce0'); }
}
function distillery(b, rnd) {
  const w = 'rubble#d0c0a0';
  b.box(-7, -3, -4.5, 7, 0.15, 1, 'rubble#b8ac94');
  b.box(-6.5, 0.15, -4.5, 1.5, 5, -0.6, w);
  b.gable(-2.5, 5, -2.55, 8, 3.9, 1.3, 'tile#b87650', { over: 0.35, wall: w });
  b.box(-4.8, 0.15, -0.62, -2.2, 3.4, -0.54, 'paint#201a14');
  b.cyl(2.4, -0.2, -3.4, 0.55, 0.42, 9.6, 'brick#c4785a', { seg: 12 }).cyl(2.4, 9.3, -3.4, 0.52, 0.52, 0.3, 'brick#a86048', { seg: 12 });
  // copper stills and the swan neck to the cooling tank
  for (const x of [-4.4, -2.6]) {
    b.cyl(x, 0.15, 0.3, 0.68, 0.68, 1.7, 'metal#b06a3a', { seg: 16 });
    b.dome(x, 1.85, 0.3, 0.68, 'metal#b06a3a', { seg: 16, steps: 5 });
    b.beam(V(x, 2.5, 0.3), V(x + 0.3, 2.9, 0.3), 0.16, 'metal#c07c48').beam(V(x + 0.3, 2.9, 0.3), V(0, 1.9, 0.7), 0.13, 'metal#c07c48');
  }
  b.box(-0.5, 0.15, 0.2, 1.4, 1.7, 1.4, 'stone#c8bca0').box(-0.38, 1.66, 0.32, 1.28, 1.72, 1.28, 'glass#3a5a5a');
  // a cart heaped with cut lavender, and bundles drying
  b.box(3.2, 0.75, -0.3, 6.4, 0.95, 1.5, 'wood#7a5636');
  for (const x of [3.9, 5.7]) for (const z of [-0.42, 1.62]) { const g = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16).rotateX(Math.PI / 2); b.mesh(g, 'wood#5a3e28', new THREE.Matrix4().makeTranslation(x, 0.55, z)); g.dispose(); }
  b.beam(V(6.4, 0.85, 0.6), V(7.8, 0.3, 0.6), 0.1, 'wood#7a5636');
}
function distilleryGreen(b, soup, rnd) {
  distillery(b, rnd);
  for (let i = 0; i < 46; i++) { const x = 3.4 + rnd() * 2.8, z = -0.1 + rnd() * 1.4; card(soup, LEAF.lavender, V(x, 1.3 + rnd() * 0.5 - Math.abs(x - 4.8) * 0.15, z), 0.85, 0.8, col(i % 3 ? '#e8dcff' : '#c8c0e0'), V(4.8, 0.6, 0.6), rnd() * 6, (rnd() - 0.5) * 1.8, rnd() * 6); }
}
function lavStall(b, soup, rnd, signRect) {
  stall(b, rnd, { goods: ['#d8a838'], cloth: '#7a5ab0', stripe: '#f4efe2', sign: signRect, size: 0.01 });
  for (let i = 0; i < 12; i++) b.cyl(-1.0 + (i % 6) * 0.2, 0.9 + Math.floor(i / 6) * 0.15, 0.3, 0.085, 0.085, 0.14, i % 2 ? 'glass#c88a1c' : 'glass#e0a830', { seg: 10 }).cyl(-1.0 + (i % 6) * 0.2, 1.04 + Math.floor(i / 6) * 0.15, 0.3, 0.09, 0.09, 0.02, 'fabric#c8302a', { seg: 10 });
  for (let i = 0; i < 18; i++) b.box(0.25 + (i % 6) * 0.17, 0.9 + Math.floor(i / 6) * 0.08, 0.15, 0.38 + (i % 6) * 0.17, 0.97 + Math.floor(i / 6) * 0.08, 0.4, `paint${['#c8b0e0', '#e8d890', '#a8c890', '#f0e8d8'][(i + Math.floor(i / 6)) % 4]}`);
  for (let i = 0; i < 16; i++) card(soup, LEAF.lavender, V(-1.3 + i * 0.17, 1.85, 0.05), 0.32, 0.5, col('#ece0ff'), V(0, 3, 0), (rnd() - 0.5) * 1.5, Math.PI, 0);
  for (const x of [-1.9, 1.9]) { b.cyl(x, 0, 0.3, 0.3, 0.36, 0.5, 'thatch#c8a060', { seg: 12 }); for (let i = 0; i < 16; i++) card(soup, LEAF.lavender, V(x + (rnd() - 0.5) * 0.4, 0.8 + rnd() * 0.15, 0.3 + (rnd() - 0.5) * 0.4), 0.5, 0.65, col('#f0e4ff'), V(x, 0, 0.3), rnd() * 6, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6); }
}
function boules(b, rnd) {
  b.box(-6, -0.3, -2.2, 6, 0.03, 2.2, 'paving#e0d0b0');
  for (const z of [-2.3, 2.3]) b.box(-6.1, -0.1, z - 0.08, 6.1, 0.14, z + 0.08, 'wood#8a6a48');
  for (let i = 0; i < 8; i++) b.dome(1 + rnd() * 3, 0.07, (rnd() - 0.5) * 2.4, 0.075, 'metal#b8bcc4', { seg: 10, steps: 4 }).cyl(0, -9, 0, 0.001, 0.001, 0.001, 'metal#b8bcc4');
  b.dome(2.4, 0.05, 0.2, 0.04, 'paint#e84020', { seg: 8, steps: 3 });
}
// a Provençal village house: rendered walls, painted shutters, a low tiled roof over a "génoise" (two
// courses of tiles laid out from the wall under the eave), dressed-stone corners and door frame, and no
// two of the four the same shape: a dovecote tower, a balcony, little attic windows, a vine on a frame
const PV = {
  wall: ['#eac088', '#e8b098', '#f0dcb4', '#dca070'], shutter: ['#7a8ab8', '#8aa08a', '#9a90b8', '#6a98a8'],
  w: [7, 8, 6.4, 7.4], floors: [3, 2, 3, 2],
};
function pvHouse(b, soup, rnd, v, sign) {
  const wall = PV.wall[v], sh = PV.shutter[v], W = PV.w[v], floors = PV.floors[v], fh = 3, H = floors * fh, zf = 3.7;
  const open = v % 2 === 1, bays = v === 2 ? 2 : 3, door = v % 2 ? 0 : 1, bw = W / bays;
  house(b, rnd, { w: W, d: 7.4, floors, fh, wall: `plaster${wall}`, win: open ? 'window' : `shutters${sh}`, frame: 'stone#eee4d0', trim: 'stone#dccfb4', roof: 'tile', roofMat: 'tile#cc8c62', rise: 1.25, bays, door, doorFill: `door${sh}`, sign, plinth: 'stone#c8bca4', chimney: false, balcony: v === 3 && !sign ? 1 : -1, rail: 'metal#24262a' });
  // the génoise
  for (const [y, out] of [[H - 0.2, 0.2], [H - 0.34, 0.11]]) {
    b.box(-W / 2 - 0.02, y + 0.02, zf - 0.01, W / 2 + 0.02, y + 0.07, zf + out, 'plaster#efe4cc', { bottom: true });
    b.tileEnds(V(-W / 2, y - 0.01, zf + out - 0.035), V(W / 2, y - 0.01, zf + out - 0.035), V(0, 0, 1), 'tile#d29466');
  }
  // dressed stone up the corners, long and short by turns
  if (v % 2 === 0) for (const s of [-1, 1]) for (let i = 0; 0.42 + i * 0.34 < H - 0.6; i++) {
    const y = 0.36 + i * 0.34, l = i % 2 ? 0.3 : 0.52, x = s * (W / 2 + 0.03), z = zf + 0.04, m = i % 3 ? 'stone#e2d6ba' : 'stone#d4c6a8';
    const x0 = Math.min(x, x - s * l), x1 = Math.max(x, x - s * l);
    b.quad(V(x0, y, z), V(x1, y, z), V(x1, y + 0.3, z), V(x0, y + 0.3, z), m);
    b.quad(V(x, y, z - (s > 0 ? 0 : 0.12)), V(x, y, z - (s > 0 ? 0.12 : 0)), V(x, y + 0.3, z - (s > 0 ? 0.12 : 0)), V(x, y + 0.3, z - (s > 0 ? 0 : 0.12)), m);
  }
  // the door in its stone frame, a heavy lintel with its keystone, two worn steps
  const dx = -W / 2 + (door + 0.5) * bw, dw = Math.min(bw * 0.7, 1.7);
  for (const s of [-1, 1]) b.box(dx + s * (dw / 2 + 0.13) - 0.12, 0, zf - 0.02, dx + s * (dw / 2 + 0.13) + 0.12, 2.42, zf + 0.09, 'stone#d8ccb0');
  b.box(dx - dw / 2 - 0.3, 2.42, zf - 0.02, dx + dw / 2 + 0.3, 2.68, zf + 0.13, 'stone#ddd2b8', { bottom: true });
  b.box(dx - 0.14, 2.4, zf, dx + 0.14, 2.76, zf + 0.17, 'stone#c8b894', { bottom: true });
  for (let k = 0; k < 2; k++) b.box(dx - dw / 2 - 0.35, -0.4, zf, dx + dw / 2 + 0.35, 0.2 - k * 0.11, zf + 0.34 + k * 0.3, 'stone#c4b8a0');
  // shutters swung back against the wall, their louvres catching the light
  if (open) for (let j = 0; j < floors; j++) for (let i = 0; i < bays; i++) {
    if (j === 0 && (i === door || sign)) continue;
    const x = -W / 2 + (i + 0.5) * bw, ww = bw * 0.44, y = j * fh + 0.76, h = 1.62, lw = Math.min(ww / 2, (bw - ww) / 2 - 0.04);
    b.box(x - 0.03, y, zf - 0.15, x + 0.03, y + h, zf - 0.12, 'wood#ece4d4').box(x - ww / 2, y + h * 0.62, zf - 0.15, x + ww / 2, y + h * 0.62 + 0.05, zf - 0.12, 'wood#ece4d4');
    for (const s of [-1, 1]) {
      const x0 = x + s * (ww / 2 + 0.04), x1 = x0 + s * lw;
      b.box(Math.min(x0, x1), y, zf + 0.02, Math.max(x0, x1), y + h, zf + 0.065, `wood${sh}`, { bottom: true });
      const u0 = Math.min(x0, x1) + 0.05, u1 = Math.max(x0, x1) - 0.05;
      for (let q = y + 0.14; q < y + h - 0.1; q += 0.19) b.quad(V(u0, q, zf + 0.11), V(u1, q, zf + 0.11), V(u1, q + 0.11, zf + 0.067), V(u0, q + 0.11, zf + 0.067), `wood${sh}`);
    }
  }
  // chimneys with their clay pots
  const chimney = (x, z, h) => {
    b.box(x - 0.34, H, z - 0.25, x + 0.34, H + h, z + 0.25, `plaster${wall}`).box(x - 0.42, H + h, z - 0.32, x + 0.42, H + h + 0.12, z + 0.32, 'stone#c8bca4', { bottom: true });
    for (const s of [-0.18, 0.18]) b.cyl(x + s, H + h + 0.12, z, 0.11, 0.09, 0.34, 'tile#b86a44', { seg: 8, cap: false });
  };
  if (v === 0) chimney(-W * 0.26, -0.7, 2.1);
  if (v === 1) { chimney(W * 0.3, -1.1, 1.75); chimney(-W * 0.32, 0.9, 1.45); }
  if (v === 3) chimney(W * 0.18, -0.9, 1.95);
  if (v === 2) { // the pigeonnier: a square tower standing up out of the roof, under its own little hip roof
    const x = -W / 2 + 1.35, top = H + 2.5;
    b.box(x - 1.3, H - 0.1, 0.3, x + 1.3, top, 2.9, `plaster${wall}`, { top: false });
    b.box(x - 1.38, top - 0.2, 0.22, x + 1.38, top - 0.12, 2.98, 'stone#dccfb4', { bottom: true });
    b.hip(x, top, 1.6, 2.6, 2.6, 0.95, 'tile#c4825a', { over: 0.32 });
    for (const s of [-0.5, 0.5]) arched(b, x + s, H + 1.0, 2.915, 0.55, 0.95, `shutters${sh}`, 'stone#e8dec4');
  }
  if (v === 1) for (const x of [-W * 0.27, W * 0.27]) { // small square attic lights tucked under the génoise
    b.quad(V(x - 0.26, H - 0.82, zf + 0.012), V(x + 0.26, H - 0.82, zf + 0.012), V(x + 0.26, H - 0.46, zf + 0.012), V(x - 0.26, H - 0.46, zf + 0.012), 'glass#3a4652');
    for (const [y0, y1] of [[H - 0.9, H - 0.82], [H - 0.46, H - 0.39]]) b.box(x - 0.34, y0, zf - 0.02, x + 0.34, y1, zf + 0.06, 'stone#e4dac0', { bottom: true });
    for (const s of [-1, 1]) b.box(x + s * 0.3 - 0.04, H - 0.82, zf - 0.02, x + s * 0.3 + 0.04, H - 0.46, zf + 0.05, 'stone#e4dac0');
  }
  // an iron hook and the lamp bracket by the door, pots on either side
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.5);
    pot(b, x, 4.15, { r: 0.26, h: 0.45, mat: 'tile#c88858' });
    mass(soup, rnd, { x, y: 0.8, z: 4.15, rx: 0.32, ry: 0.34, rz: 0.32, n: 8, size: 0.4, cell: s > 0 ? LEAF.flower : LEAF.herb, colours: s > 0 ? ['#e8385a'] : ['#5a7a3a'] });
  }
  if (v % 2 === 0) for (let i = 0; i < 40; i++) card(soup, i % 3 ? LEAF.broad : LEAF.flower, V(-W / 2 + rnd() * 1.1, rnd() * 3.6 + (i > 30 ? 0.4 : 0), 3.85 + rnd() * 0.3), 0.75, 0.75, col(i % 3 ? '#4c7a30' : (v ? '#f4a0c0' : '#e8304a')), V(-W / 2, 1.8, 2), rnd() - 0.5, rnd() - 0.5, rnd() * 6);
  if (v === 0 && !sign) { // a wisteria trained along a beam over the door, heavy with leaf
    for (const x of [dx - 1.5, dx + 1.5]) b.beam(V(x, 2.95, zf), V(x, 2.95, zf + 0.95), 0.08, 'wood#5a4430');
    b.beam(V(dx - 1.75, 3.02, zf + 0.9), V(dx + 1.75, 3.02, zf + 0.9), 0.09, 'wood#5a4430');
    b.beam(V(dx + 1.55, 0, zf + 0.12), V(dx + 1.5, 2.95, zf + 0.2), 0.1, 'wood#6a5440');
    for (let i = 0; i < 46; i++) { const u = rnd() * 3.6 - 1.8, hang = i % 5 === 0; card(soup, hang ? LEAF.lavender : LEAF.broad, V(dx + u, 3.12 - (hang ? 0.42 : rnd() * 0.12), zf + 0.25 + rnd() * 0.75), 0.6, 0.6, col(hang ? '#c8b4f0' : (i % 2 ? '#587e34' : '#6a9040')), V(dx, 3.6, zf), rnd() - 0.5, rnd() - 0.5, rnd() * 6); }
  }
}
// the same house from far off: walls, roof, the line of the génoise, painted windows
function pvHouseFar(b, v) {
  const W = PV.w[v], floors = PV.floors[v], H = floors * 3;
  farHouse(b, null, { w: W, d: 7.4, floors, fh: 3, wall: `plaster${PV.wall[v]}`, win: `shutters${PV.shutter[v]}`, roofMat: 'tile#cc8c62', base: 3 });
  b.box(-W / 2 - 0.03, H - 0.3, 3.68, W / 2 + 0.03, H - 0.06, 3.86, 'tile#d29466', { bottom: true });
  if (v === 2) { b.box(-W / 2 + 0.05, H, 0.3, -W / 2 + 2.65, H + 2.5, 2.9, `plaster${PV.wall[v]}`, { top: false }); b.hip(-W / 2 + 1.35, H + 2.5, 1.6, 2.6, 2.6, 0.95, 'tile#c4825a', { over: 0.32, ridge: false }); }
}

function pvInit(assets, kit) {
  const T = toolbox(assets, kit, 404, 'pv');
  const P = T.parts;
  const boardIt = board(kit, { bg: '#f4ead8', fg: '#4a3070' });
  const signs = {
    miel: boardIt('MIEL · LAVANDE · SAVON', { w: 3 }), dist: boardIt('DISTILLERIE DE LAVANDE', { w: 3.4, fg: '#5a2a70' }),
    boul: boardIt('BOULANGERIE', { bg: '#2f4a5a', fg: '#f4ead8', w: 2.4 }), cafe: boardIt('CAFÉ DE LA PLACE', { bg: '#5a2030', fg: '#f4e8d0', w: 2.6 }),
    epi: boardIt('ÉPICERIE FINE', { bg: '#3a5040', fg: '#f4ead8', w: 2.2 }), sav: boardIt('SAVONNERIE', { bg: '#6a5a8a', fg: '#fff8ea', w: 2.2 }),
  };
  T.green('lav', (b, s) => lavenderRow(s, kit.rng(70)), (b, s) => lavenderRow(s, kit.rng(70), { lite: true }), { castShadow: false });
  T.green('lav2', (b, s) => lavenderRow(s, kit.rng(71)), (b, s) => lavenderRow(s, kit.rng(71), { lite: true }), { castShadow: false });
  T.leaves('lavfar', (s, rnd) => lavenderFar(s, rnd), { shadow: false });
  T.green('sun', (b, s) => sunflowers(b, s, kit.rng(72)), (b, s) => sunflowers(b, s, kit.rng(72), { lite: true }), { castShadow: false });
  T.leaves('wheat', (s, rnd) => wheatPatch(s, rnd), { detail: true });
  T.make('bale', hayBale);
  T.make('tractor', tractor);
  for (let v = 0; v < 2; v++) T.green(`mas${v}`, (b, s) => mas(b, s, kit.rng(73 + v), v));
  T.make('borie', borie);
  T.make('hives', (b) => beehives(b, kit.rng(75)));
  T.make('abbey', cistercian);
  T.green('village', (b, s) => perched(b, s, kit.rng(76)));
  T.make('campanile', campanile);
  T.green('fountain', (b, s) => mossFountain(b, s, kit.rng(77)));
  T.green('distil', (b, s) => distilleryGreen(b, s, kit.rng(78)));
  T.green('stall', (b, s) => lavStall(b, s, kit.rng(79), signs.miel));
  T.make('boules', (b) => boules(b, kit.rng(80)));
  [signs.boul, signs.cafe, signs.epi, signs.sav].forEach((sg, v) => T.green(`shop${v}`, (b, s) => pvHouse(b, s, kit.rng(81 + v), v, sg), (b) => pvHouseFar(b, v)));
  [0, 1, 2, 3].forEach((v) => T.green(`house${v}`, (b, s) => pvHouse(b, s, kit.rng(91 + v), v, null), (b) => pvHouseFar(b, v)));
  [0, 1, 2, 3].forEach((v) => T.make(`back${v}`, (b) => pvHouseFar(b, v))); // the row behind: only roofs and gables show
  T.make('cafe', (b) => bistro(b, 0, 0, { cloth: '#7a9ac0', chair: 'metal#3a5a6a' }));
  T.make('umb', (b) => parasol(b, 0, 0, '#d8c070', { r: 1.4, h: 2.4 }));
  T.make('bench', (b) => bench(b, 0, 0));
  T.make('lamp', (b) => lantern(b, 0, 0, { h: 3.4, mat: 'metal#2a3028' }));
  T.green('cross', (b, s) => {
    const rnd = kit.rng(82);
    b.box(-0.8, -0.4, -0.8, 0.8, 0.35, 0.8, 'stone#c8c0aa').box(-0.55, 0.35, -0.55, 0.55, 0.7, 0.55, 'stone#d0c8b2').box(-0.3, 0.7, -0.3, 0.3, 1.5, 0.3, 'stone#d8d0ba');
    b.beam(V(0, 1.5, 0), V(0, 3.3, 0), 0.07, 'metal#3a342c').beam(V(-0.55, 2.7, 0), V(0.55, 2.7, 0), 0.07, 'metal#3a342c');
    for (let i = 0; i < 18; i++) card(s, LEAF.lavender, V((rnd() - 0.5) * 2.4, 0.35, (rnd() - 0.5) * 2.4), 0.7, 0.7, col('#f0e4ff'), null, rnd() * 6);
  });
  const sv = new THREE.SpriteMaterial({ color: 0xf4f0ee, transparent: true, opacity: 0.3, depthWrite: false });
  {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    sv.map = new THREE.CanvasTexture(c);
  }

  // which way the rows of a field run: across the road, or along it to the horizon
  const block = (s, side) => Math.floor((s + side * 57) / 170);
  const along = (s, side) => hash(block(s, side) * 7.3 + side * 2.9) > 0.55;
  const gap = (s, side) => (s + side * 57) / 170 - block(s, side) < 0.05;
  const lavSeg = (id) => id === 'valensole' || id === 'retour';

  const populate = (f) => {
    const half = f.half;
    // across the road: one row every 1.75 m
    for (let s = Math.ceil(f.s0 / 1.75) * 1.75; s < f.s0 + f.length; s += 1.75) {
      const id = f.segmentAt(s).id;
      if (!lavSeg(id)) continue;
      for (const side of [-1, 1]) {
        if (id === 'retour' && side > 0) continue;
        if (along(s, side) || gap(s, side)) continue;
        for (let k = 0; k < 6; k++) {
          const d = side * (half + 6 + k * 6);
          if (f.free(s, d, 1)) f.put(k % 2 ? 'pv_lav2' : 'pv_lav', s, d, { rot: f.heading(s), sink: 0.05 });
        }
      }
    }
    // along the road: rows that run away to the horizon
    for (let s = Math.ceil(f.s0 / 6) * 6; s < f.s0 + f.length; s += 6) {
      const id = f.segmentAt(s).id;
      if (!lavSeg(id)) continue;
      for (const side of [-1, 1]) {
        if (id === 'retour' && side > 0) continue;
        if (!along(s, side) || gap(s, side)) continue;
        for (let k = 0; k < 20; k++) {
          const d = side * (half + 3.3 + k * 1.75);
          if (f.free(s, d, 1)) f.put(k % 2 ? 'pv_lav2' : 'pv_lav', s, d, { rot: Math.PI / 2 + f.heading(s), sink: 0.05 });
        }
      }
    }
    // no wild tufts or stones among the tended rows (the scatter planted after us honours this)
    for (let s = Math.ceil(f.s0 / 8) * 8; s < f.s0 + f.length; s += 8) {
      const id = f.segmentAt(s).id;
      if (!lavSeg(id)) continue;
      for (const side of [-1, 1]) if (!(id === 'retour' && side > 0) && !gap(s, side)) f.reserve(s, s + 8, side * (half + 5.6), side * (half + 40));
    }
    grid(f, 12, 5, (s) => {
      const id = f.segmentAt(s).id;
      if (!lavSeg(id)) return;
      for (const side of [-1, 1]) {
        if (id === 'retour' && side > 0) continue;
        for (let k = 0; k < 5; k++) {
          const d = side * (half + 44 + k * 12);
          if (hash(block(s, side) * 3.1 + Math.floor(k / 2) * 5 + side) < 0.72 && f.free(s, d, 5)) f.put('pv_lavfar', s, d, { rot: (along(s, side) ? Math.PI / 2 : 0) + f.heading(s), sink: 0.08 });
        }
      }
    });
    // sunflowers and ripe wheat either side of the avenue
    grid(f, 2.5, 1, (s, i) => {
      if (f.segmentAt(s).id !== 'tournesols') return;
      for (let k = 0; k < 11; k++) {
        const d = half + 6.2 + k * 2.5;
        const side = Math.floor(s / 260) % 2 ? 1 : -1;
        if (f.free(s, side * d, 1.5)) f.put('pv_sun', s + hash(i + k * 3) * 0.8, side * d, { rot: f.heading(s) + (hash(i * k) - 0.5) * 0.4, sink: 0.05, scale: 0.9 + hash(i * 3 + k) * 0.25 });
        if (i % 2 === 0 && k < 7 && f.free(s, -side * (d + k), 1.5)) f.put('pv_wheat', s + hash(i * 5 + k), -side * (d + k * 1.2), { rot: hash(i + k) * 6, sink: 0.05 });
      }
    });
    // the village street
    grid(f, 7.6, 3, (s, i) => {
      const seg = f.segmentAt(s);
      if (seg.id !== 'village') return;
      for (const side of [-1, 1]) {
        const d = side * (half + seg.pavement + 4.7);
        if (!f.free(s, d, 3.6)) continue;
        const v = (hash(i * 5.3 + side) * 4) | 0, shop = (i + (side > 0 ? 0 : 2)) % 4 === 0;
        const W = PV.w[v], back = shop ? 0 : hash(i * 3.1 + side * 7) * 0.9;
        f.put(shop ? `pv_shop${v}` : `pv_house${v}`, s, d + side * back, { face: 'road', y: f.roadY(s) - 0.15, scale: [7.7 / W, 0.88 + hash(i + side) * 0.26, 1] });
        f.put(`pv_back${(v + 1) % 4}`, s + 3, d + side * 11, { face: 'road', y: f.roadY(s) + 0.6 });
      }
      if (i % 3 === 1) f.put('pv_lamp', s, half + 0.7, { y: f.roadY(s) });
    });
  };

  const put = (f, name, ds, d, o = {}) => f.put(name, f.at + ds, d, o);
  const g = (f, ds, d) => f.groundY(f.at + ds, d);
  const events = {
    mas(f, p) {
      const side = p.side || 1, d = side * (f.half + (p.d || 30));
      put(f, `pv_mas${p.v || 0}`, 8, d, { face: 'road', y: g(f, 8, d) + 0.15 });
      for (const [ds, dd, h] of [[-4, -2, 12], [-6, 2, 10], [22, 3, 11]]) if (f.route.lib.forest) plantTree(f, 'cypress', f.roadX(f.at + ds) + d + side * dd, g(f, ds, d + side * dd) - 0.2, -(f.at + ds - f.zero), h, { width: 1.1, pick: 0.4 });
    },
    ruches(f, p) {
      const side = p.side || 1;
      put(f, 'pv_hives', 4, side * (f.half + 3.6), { face: 'road', y: g(f, 4, side * (f.half + 3.6)) });
      put(f, 'pv_hives', 10, side * (f.half + 4.4), { face: 'road', y: g(f, 10, side * (f.half + 4.4)), scale: 0.95 });
    },
    distillerie(f) {
      const d = f.half + 10, s = f.at + 8, y = g(f, 8, d);
      put(f, 'pv_distil', 8, d, { face: 'road', y });
      f.build((b) => b.sign(signs.dist, 0, 0, 0, { width: 4.4 }), s - 2.6, d - 0.7, { face: 'driver', y: y + 4.3 });
      const puffs = Array.from({ length: 9 }, () => f.add(new THREE.Sprite(sv), s - 2.4, d + 3.4, { y: y + 9.8 }));
      const base = puffs[0].position.clone();
      return { update: ({ t }) => puffs.forEach((m, i) => { const k = (t * 0.16 + i / 9) % 1; m.position.set(base.x + k * 2.6 + Math.sin(t + i) * 0.2, base.y + k * 6, base.z + k * 1.4); m.scale.setScalar(0.8 + k * 3.4); }) };
    },
    miel(f, p) {
      const side = p.side || 1, d = side * (f.half + 3.3);
      put(f, 'pv_stall', 4, d, { face: 'road', y: f.roadY(f.at + 4) - 0.2 });
      put(f, 'pv_umb', -0.5, d + side * 0.6, { y: f.roadY(f.at) - 0.25 });
    },
    oratoire(f, p) {
      const side = p.side || 1;
      put(f, 'pv_cross', 3, side * (f.half + 3), { y: f.roadY(f.at + 3) - 0.2 });
    },
    borie(f, p) {
      const side = p.side || 1, n = p.n || 1;
      for (let i = 0; i < n; i++) { const d = side * (f.half + 9 + i * 5); put(f, 'pv_borie', 4 + i * 9, d, { y: g(f, 4 + i * 9, d), rot: -side * 1.2 + i * 0.4, scale: 1 - i * 0.18 }); }
      f.build((b) => { for (let i = 0; i < 16; i++) b.box(i * 1.3, -0.5, -0.3 + Math.sin(i) * 0.12, i * 1.3 + 1.32, 0.6 + (i % 3) * 0.07, 0.3, 'rubble#beb4a0'); }, f.at - 6, side * (f.half + 2.4), { y: f.roadY(f.at) - 0.3, rot: Math.PI / 2 });
    },
    tracteur(f) {
      const d = -(f.half + 4.2);
      put(f, 'pv_tractor', 6, d, { y: g(f, 6, d), rot: -0.2 });
      for (let i = 0; i < 6; i++) put(f, 'pv_bale', 14 + i * 4, d - (i % 3) * 2.4, { y: g(f, 14 + i * 4, d - (i % 3) * 2.4) - 0.1, rot: i });
    },
    abbaye(f) {
      const d = -(f.half + 62), s = f.at + 20, y = g(f, 20, d) + 0.1;
      put(f, 'pv_abbey', 20, d, { face: 'road', y, rot: -Math.PI / 2 - 0.5 });
      // the lavender of the abbey garden, rows running up to its walls
      for (let ds = -26; ds <= 66; ds += 1.8) for (let k = 0; k < 5; k++) {
        const dd = -(f.half + 10 + k * 6);
        f.put(k % 2 ? 'pv_lav2' : 'pv_lav', f.at + ds, dd, { y: g(f, ds, dd) - 0.05, rot: f.heading(f.at + ds) });
      }
      for (const [ds, dd] of [[-12, -4], [-8, -14], [52, -6], [58, 6]]) if (f.route.lib.forest) plantTree(f, 'broad', f.roadX(f.at + ds) + d + dd, g(f, ds, d + dd) - 0.2, -(f.at + ds - f.zero), 13, { pick: 0.5 });
    },
    perche(f, p) {
      // the spur stands out of the valley: its foot a little below the road, its crown high above it
      const side = p.side || 1, d = side * (p.d || 170);
      put(f, 'pv_village', 40, d, { y: f.roadY(f.at) + 4, rot: -side * 0.5 });
    },
    platanes(f) {
      for (const side of [-1, 1]) f.build((b) => {
        b.box(-0.5, -1, -0.5, 0.5, 2.6, 0.5, 'stone#d8ceb6').box(-0.65, 2.6, -0.65, 0.65, 2.85, 0.65, 'stone#e4dcc6').dome(0, 2.85, 0, 0.36, 'stone#e4dcc6', { seg: 12, steps: 4 });
      }, f.at, side * (f.half + 1.5), { y: f.roadY(f.at) - 0.1 });
    },
    place(f) {
      // the square: clock tower, mossy fountain, café tables under the trees
      const y = f.roadY(f.at + 10);
      // pale setts under the whole square
      f.build((b) => b.quad(V(-20, 0, 9.5), V(20, 0, 9.5), V(20, 0, -9.5), V(-20, 0, -9.5), 'paving#d8c8a4'), f.at + 18, -(f.half + 11.3), { face: 'road', y: y - 0.2 });
      put(f, 'pv_campanile', 24, -(f.half + 9), { face: 'road', y });
      put(f, 'pv_fountain', 9, -(f.half + 6.4), { y });
      for (let i = 0; i < 4; i++) { put(f, 'pv_cafe', 1 + i * 2.6, -(f.half + 3.4 + (i % 2) * 7.6), { y: y - 0.05, rot: i }); }
      for (const ds of [2, 30]) put(f, 'pv_umb', ds, -(f.half + 8), { y: y - 0.1 });
      for (const ds of [17, 34]) put(f, 'pv_bench', ds, -(f.half + 5.5), { face: 'road', y: y - 0.1 });
      for (const [ds, dd] of [[0, 13], [16, 15], [34, 12]]) if (f.route.lib.forest) plantTree(f, 'broad', f.roadX(f.at + ds) - (f.half + dd), y - 0.3, -(f.at + ds - f.zero), 12, { pick: 0.3 });
    },
    petanque(f) {
      const y = f.roadY(f.at + 6) - 0.12;
      put(f, 'pv_boules', 8, f.half + 4.8, { y, rot: Math.PI / 2 + f.heading(f.at + 8) });
      for (const ds of [-1, 17]) put(f, 'pv_bench', ds, f.half + 6.4, { face: 'road', y });
    },
    marche(f) {
      for (let i = 0; i < 4; i++) put(f, 'pv_stall', i * 5.4, -(f.half + 4), { face: 'road', y: f.roadY(f.at + i * 5.4) - 0.18 });
    },
    fontaine(f) {
      put(f, 'pv_fountain', 5, f.half + 6, { y: f.roadY(f.at + 5) - 0.1 });
      put(f, 'pv_shop1', 5, f.half + 13, { face: 'road', y: f.roadY(f.at + 5) - 0.15 });
      for (let i = 0; i < 3; i++) put(f, 'pv_cafe', 10 + i * 2.6, f.half + 4, { y: f.roadY(f.at + 10 + i * 2.6) - 0.1, rot: i * 2 });
    },
  };

  return {
    parts: P, populate, events,
    backdrop(b) {
      // Mont Ventoux with its bare white summit, and the blue pre-Alps of Haute-Provence
      b.range({ r0: 2350, r1: 2850, na: 900, nr: 18, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (55 + 300 * Math.exp(-((b.angle(th, -52 * b.DEG) / 0.34) ** 2)) + 40 * Math.max(0, b.fbm(x / 500, z / 500))) },
        { rock: '#d8d2c8', rock2: '#c4beb4', veg: '#4a5a58', vegLine: 175, vegAmt: 1, haze: 0.56, bump: 0.35 }, -30);
      b.range({ r0: 1500, r1: 2100, na: 900, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.35) * (20 + 90 * Math.max(0, b.ridged(x / 620, z / 620) - 0.25)) },
        { rock: '#a8a298', rock2: '#8c8478', veg: '#46603a', vegLine: 120, vegAmt: 0.8, haze: 0.56, bump: 0.6 }, -28);
      b.range({ r0: 950, r1: 1350, na: 720, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * (6 + 30 * Math.max(0, b.fbm(x / 300, z / 300) + 0.15)) },
        { rock: '#8a8a60', veg: '#465c34', vegLine: 60, vegAmt: 0.75, haze: 0.4, bump: 0.3, mist: 0.3 }, -26);
    },
  };
}

// bare pale earth between the lavender rows; further off whole fields turn violet or gold
const PV_FIELDS = [['soil', [0.95, 0.66, 1.3]], ['soil', [1.02, 0.7, 1.35]], ['meadow', [1.9, 1.5, 0.7]], ['soil', [0.9, 0.62, 1.22]], ['meadow', [0.95, 1.1, 0.55]]];
const PV_LAND = {
  verge: ['soil', [1.2, 1.08, 0.86]], land: ['soil', [1.3, 1.14, 0.9]],
  at: (s, d) => (Math.abs(d) > 46 ? PV_FIELDS[(hash(Math.floor((s + 40 * noise(d / 60, 2)) / 140) * 9.7 + Math.floor(Math.abs(d) / 80) * (d < 0 ? -3.3 : 4.1)) * 5) | 0] : null),
};
const PV_GRASSY = { verge: ['soil', [1.15, 1.02, 0.78]], land: ['meadow', [1.45, 1.3, 0.68]] };
// the wooded valleys of the Luberon stay green all summer
const PV_GREEN = { verge: ['soil', [1.12, 1.02, 0.82]], land: ['meadow', [0.92, 1.08, 0.6]] };
const PV_WILD = [
  { kind: 'grass', per100: 46, d: [3.3, 5], h: [0.2, 0.5], tint: '#d0c080' },
  { kind: 'poppy', per100: 18, d: [3.4, 5.4], h: [0.25, 0.5] },
  { kind: 'daisy', per100: 14, d: [3.6, 5.4], h: [0.2, 0.4] },
];

const PROVENCE = {
  id: 'fr-provence', country: 'Pháp', name: 'Provence · Valensole', flag: '🇫🇷', continent: 'europe', leftHand: false,
  blurb: 'Oải hương tím đến chân trời, tu viện đá xám và làng cửa chớp xanh',
  kind: ['countryside', 'village', 'hills'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.25, surface: 'asphalt', bend: 0.75, height: PV_H, markings: { centre: 'dashed-white', edge: 'white' } },
  times: { sunset: 5, day: 4, dawn: 3, night: 1 },
  weather: { clear: 8, overcast: 1, rain: 0.3, storm: 0.2, snow: 0, fog: 0.5 },
  air: { tint: '#dccce4', mix: 0.12, near: 280, far: 2100 },
  life: [],
  traffic: { density: 0.22, mix: { hatch: 3, wagon: 1, suv: 0.8, van: 1, sedan: 0.6, moto: 1, bicycle: 2.4, camper: 0.8, scooter: 0.5 } },
  people: { density: 0.25, dress: ['áo thủy thủ kẻ sọc', 'váy hoa in kiểu Provence', 'mũ rơm', 'tạp dề vải lanh', 'ông cụ mũ bê rê chơi bi sắt'], activities: ['cắt oải hương', 'bó hoa', 'chơi pétanque', 'bán mật ong', 'đạp xe', 'chụp ảnh giữa luống hoa', 'uống cà phê dưới tán tiêu huyền', 'mua bánh mì baguette'] },
  signs: { style: 'vienna', lang: 'fr', name: 'VALENSOLE', alt: 'Plateau de Valensole', board: { bg: '#ffffff', fg: '#111111' } },
  authentic: {
    mas: 'Nhà trại đá (mas) cửa chớp xanh lam giữa đồng oải hương',
    ruches: 'Thùng ong lấy mật oải hương đặt ven ruộng',
    distillerie: 'Xưởng chưng cất tinh dầu với nồi đồng và xe chở hoa vừa cắt',
    miel: 'Quầy bán mật ong, túi thơm và xà phòng oải hương',
    oratoire: 'Thập giá đá ven đường ở nông thôn Pháp',
    borie: 'Lều đá xếp khan (borie) của vùng Luberon',
    tracteur: 'Máy cày và cuộn rơm mùa gặt',
    abbaye: 'Tu viện Xitô Sénanque nằm trong thung lũng, phía trước là oải hương',
    perche: 'Làng trên mỏm đá vôi kiểu Gordes',
    platanes: 'Đầu đại lộ cây tiêu huyền',
    place: 'Quảng trường làng: tháp đồng hồ lồng chuông sắt, đài phun phủ rêu',
    petanque: 'Sân chơi bi sắt pétanque',
    marche: 'Phiên chợ làng Provence',
    fontaine: 'Đài phun nước rêu xanh bên quán cà phê',
    balloons: 'Khinh khí cầu trên cao nguyên lúc sớm mai',
    animals: 'Đàn cừu vùng núi Provence',
  },
  route: {
    length: 5600, limit: 60,
    zones: [{ from: 0, limit: 60 }, { from: 2350, limit: 45 }, { from: 3300, limit: 55 }, { from: 4250, limit: 30 }, { from: 5150, limit: 50 }],
    blend: 100,
    segments: [
      { at: 0, id: 'valensole', name: 'Cao nguyên Valensole', terrain: sides(pvPlateau), ground: PV_LAND,
        plants: [...PV_WILD, { kind: 'broad', per100: 0.5, d: [70, 220], h: [7, 11] }, { kind: 'olive', per100: 0.8, d: [60, 160], h: [3, 4.5] }] },
      { at: 1400, id: 'tournesols', name: 'Đại lộ tiêu huyền', terrain: sides(pvPlateau), ground: PV_GRASSY,
        plants: [...PV_WILD,
          { kind: 'broad', every: 9, jitter: 0.5, d: [4.6, 4.9], h: [11, 14] },
          { kind: 'cypress', per100: 1, d: [50, 160], h: [9, 13] },
          { kind: 'broad', per100: 3, d: [60, 180], h: [7, 11] },
        ] },
      { at: 2300, id: 'senanque', name: 'Thung lũng tu viện', terrain: sides(pvHollow, pvHillR), ground: PV_GREEN,
        plants: [...PV_WILD,
          { kind: 'broad', per100: 16, d: [70, 180], side: 'left', h: [6, 10] },
          { kind: 'pine', per100: 6, d: [90, 200], side: 'left', h: [7, 11] },
          { kind: 'broad', per100: 14, d: [8, 80], side: 'right', h: [5, 9] },
          { kind: 'pine', per100: 8, d: [12, 100], side: 'right', h: [7, 11] },
          { kind: 'bush', per100: 14, d: [6, 40], side: 'right', h: [0.8, 1.8] },
        ] },
      { at: 3050, id: 'garrigue', name: 'Đồi đá Luberon', terrain: sides(pvGarrigueL, pvGarrigueR), ground: PV_GREEN,
        plants: [...PV_WILD,
          { kind: 'olive', per100: 2, d: [10, 40], h: [3, 4.8] },
          { kind: 'broad', per100: 17, d: [12, 140], h: [4, 7], tint: '#8a9c68' },
          { kind: 'pine', per100: 7, d: [14, 120], h: [7, 12] },
          { kind: 'cypress', per100: 1.5, d: [12, 70], h: [7, 11] },
          { kind: 'bush', per100: 22, d: [6, 70], h: [0.6, 1.6], tint: '#a8b088' },
          { kind: 'yellow', per100: 12, d: [3.8, 14], h: [0.4, 0.9] },
          { kind: 'rock', per100: 5, d: [6, 40], h: [0.4, 1.4] },
        ] },
      { at: 4250, id: 'village', name: 'Làng Provence', terrain: sides(pvTown), pavement: 1.6, kerb: '#d8ccb0',
        ground: { pave: ['paving', [1.15, 1.02, 0.82]], verge: ['paving', [1.1, 0.96, 0.76]], land: ['meadow', [1.2, 1.2, 0.62]] },
        plants: [{ kind: 'broad', per100: 8, d: [26, 90], h: [7, 11] }, { kind: 'cypress', per100: 3, d: [24, 80], h: [8, 12] }, { kind: 'olive', per100: 4, d: [24, 70], h: [3, 5] }] },
      { at: 5150, id: 'retour', name: 'Đường về giữa oải hương', terrain: sides(pvPlateau), ground: PV_LAND,
        plants: [...PV_WILD, { kind: 'broad', per100: 1, d: [70, 200], h: [7, 11] }, { kind: 'olive', per100: 6, d: [8, 40], side: 'right', h: [3, 4.8] }] },
    ],
    events: [
      { at: 110, span: 26, kind: 'mas', name: 'Nhà trại giữa oải hương', params: { side: 1, d: 30 }, clear: [4, 46] },
      { at: 330, kind: 'oratoire', name: 'Thập giá đá', params: { side: -1 }, clear: [-6, -2] },
      { at: 440, kind: 'balloons', name: 'Khinh khí cầu', params: { d: -170, count: 4, height: 80 }, lead: 900, trail: 300 },
      { at: 600, span: 16, kind: 'ruches', name: 'Thùng ong', params: { side: 1 }, clear: [2, 9] },
      { at: 840, span: 18, kind: 'distillerie', name: 'Xưởng chưng cất oải hương', clear: [3, 20], lead: 800 },
      { at: 1060, span: 12, kind: 'miel', name: 'Quầy mật ong', params: { side: -1 }, clear: [-9, -2] },
      { at: 1230, span: 26, kind: 'mas', name: 'Mas cuối cao nguyên', params: { side: -1, d: 34, v: 1 }, clear: [-50, -4] },
      { at: 1400, kind: 'platanes', name: 'Đại lộ tiêu huyền' },
      { at: 1650, span: 40, kind: 'tracteur', name: 'Mùa gặt', clear: [-14, -3] },
      { at: 1900, span: 26, kind: 'mas', name: 'Trang trại hoa hướng dương', params: { side: -1, d: 26 }, clear: [-44, -4] },
      { at: 2130, kind: 'platanes', name: 'Cổng điền trang' },
      { at: 2350, kind: 'oratoire', name: 'Lối xuống thung lũng', params: { side: 1 }, clear: [2, 6] },
      { at: 2560, span: 60, kind: 'abbaye', name: 'Tu viện Sénanque', clear: [-98, -8], lead: 1000, trail: 250 },
      { at: 2860, span: 14, kind: 'ruches', name: 'Ong của tu viện', params: { side: 1 }, clear: [2, 9] },
      { at: 3080, span: 60, kind: 'perche', name: 'Làng Gordes trên đá', params: { side: -1, d: 130 }, lead: 1100, trail: 400, clear: [-185, -82] },
      { at: 3320, span: 30, kind: 'borie', name: 'Lều đá borie', params: { side: 1, n: 2 }, clear: [2, 24] },
      { at: 3520, kind: 'animals', name: 'Đàn cừu', params: { species: 'sheep', d: -26, count: 20 }, clear: [-40, -12] },
      { at: 3720, span: 12, kind: 'miel', name: 'Mật ong rừng', params: { side: 1 }, clear: [2, 9] },
      { at: 3910, span: 20, kind: 'borie', name: 'Nhà đá xếp', params: { side: -1 }, clear: [-18, -2] },
      { at: 4090, span: 26, kind: 'mas', name: 'Nhà đá đầu làng', params: { side: 1, d: 24, v: 1 }, clear: [4, 40] },
      { at: 4250, kind: 'platanes', name: 'Vào làng' },
      { at: 4420, span: 24, kind: 'marche', name: 'Phiên chợ', clear: [-10, -3] },
      { at: 4600, span: 38, kind: 'place', name: 'Quảng trường tháp chuông', clear: [-22, -3], lead: 800 },
      { at: 4800, span: 18, kind: 'petanque', name: 'Sân pétanque', clear: [3, 9] },
      { at: 4980, span: 18, kind: 'fontaine', name: 'Đài phun rêu', clear: [3, 17] },
      { at: 5150, kind: 'oratoire', name: 'Rời làng', params: { side: 1 }, clear: [2, 6] },
      { at: 5300, span: 26, kind: 'mas', name: 'Nhà trại chiều tà', params: { side: 1, d: 28 }, clear: [4, 44] },
      { at: 5480, span: 16, kind: 'ruches', name: 'Ong trên ruộng', params: { side: -1 }, clear: [-9, -2] },
    ],
  },
  init: pvInit,
};

/* =====================================================================================
   LISBOA in June: from Belém along the Tagus, under the red suspension bridge, past the
   yellow arcades of the river square and up into Alfama, dressed for the feast of
   Santo António.
   ===================================================================================== */
const LX_H = (s) => 4.2 + 0.4 * Math.sin(s / 260) + 25 * smooth(3400, 4850, s) - 6 * smooth(5200, 5600, s);
// the river bank: a stone quay on the right, water to the far shore
const lxRiver = (s, a, ry) => (a < 24 ? ry - 0.3 : a < 24.6 ? lerp(ry - 0.3, -6, (a - 24) / 0.6) : -6);
const lxCity = (s, a, ry) => (a < 26 ? ry - 0.3 : ry - 0.3 + smooth(26, 190, a) * 40 + 8 * fbm(s / 130, a / 90) * smooth(40, 90, a) - smooth(330, 560, a) * 16);
const lxAlfL = (s, a, ry) => (a < 14 ? ry - 0.3 : ry - 0.3 + smooth(14, 90, a) * 30 + smooth(90, 220, a) * 12);
const lxAlfR = (s, a, ry) => {
  if (a < 13) return ry - 0.3;
  const hill = smooth(3500, 4600, s);
  return ry - 0.3 - smooth(13, 92, a) * (ry - 3.4) * (0.35 + 0.65 * hill) - smooth(118, 124, a) * 14;
};

const LX_PASTEL = ['#f2c96a', '#eea68c', '#f6e2b0', '#b8d0e4', '#d86a54', '#f4efe2', '#a8c8a0', '#e8b4b8'];
const LX_ROOF = 'tile#c86a42';

// jacaranda: a pale trunk and a crown that is more violet than green
function jacaranda(b, soup, rnd, { lite = false } = {}) {
  b.beam(V(0, -0.3, 0), V(0.2, 2.6, 0), 0.34, 'wood#8a7a68');
  const forks = [[-1.8, 4.6, 0.6], [1.9, 4.9, -0.4], [0.2, 5.6, -1.4], [0.4, 5.2, 1.5]];
  for (const [x, y, z] of forks) b.beam(V(0.2, 2.5, 0), V(x, y, z), 0.14, 'wood#8a7a68');
  for (const [x, y, z] of [...forks, [0, 6.1, 0]]) {
    mass(soup, rnd, { x, y, z, rx: 1.9, ry: 1.2, rz: 1.9, n: lite ? 8 : 20, size: lite ? 2.1 : 1.35, cell: LEAF.flower, colours: ['#9b7ae8', '#8a66d8', '#b496f0'] });
    mass(soup, rnd, { x, y: y - 0.4, z, rx: 1.7, ry: 0.9, rz: 1.7, n: lite ? 2 : 6, size: 1.4, cell: LEAF.frond, colours: ['#5c8a34'] });
  }
}
function lxTram(b) {
  const Y = 'paint#f2bc18', C = 'paint#f4ecd4', D = 'paint#2a2a2e';
  // front faces -z
  b.box(-1.1, 0.5, -3.6, 1.1, 1.65, 3.6, Y, { bottom: true });
  for (const s of [-1, 1]) {
    b.box(-0.9, 0.5, s * 3.6 + (s > 0 ? 0 : -0.45), 0.9, 1.65, s * 3.6 + (s > 0 ? 0.45 : 0), Y, { bottom: true });
    for (const x of [-0.92, -0.32, 0.32, 0.92]) b.box(x - 0.04, 1.65, s * 4.0 - 0.05, x + 0.04, 2.75, s * 4.0 + 0.05, C);
    b.quad(V(-0.92 * s, 1.65, s * 3.96), V(0.92 * s, 1.65, s * 3.96), V(0.92 * s, 2.7, s * 3.96), V(-0.92 * s, 2.7, s * 3.96), 'window');
    b.cyl(0, 1.0, s * 4.06, 0.14, 0.14, 0.08, 'window', { seg: 10 });
    b.box(-0.95, 0.42, s * 4.1 - 0.1, 0.95, 0.56, s * 4.1 + 0.1, D);
    b.box(-0.42, 2.82, s * 3.98 - 0.04, 0.42, 3.05, s * 3.98 + 0.04, D);
  }
  for (const x of [-1.1, 1.1]) {
    for (let z = -3.6; z <= 3.61; z += 0.9) b.box(x - 0.04, 1.65, z - 0.06, x + 0.04, 2.75, z + 0.06, C);
    b.quad(V(x * 0.98, 1.65, x > 0 ? 3.6 : -3.6), V(x * 0.98, 1.65, x > 0 ? -3.6 : 3.6), V(x * 0.98, 2.72, x > 0 ? -3.6 : 3.6), V(x * 0.98, 2.72, x > 0 ? 3.6 : -3.6), 'window');
    b.box(x - 0.05, 1.55, -3.6, x + 0.05, 1.68, 3.6, C);
    b.box(x - 0.03, 0.82, -3.6, x + 0.03, 0.9, 3.6, C);
  }
  b.box(-1.14, 2.72, -4.05, 1.14, 2.96, 4.05, C, { bottom: true });
  b.box(-0.92, 2.96, -3.7, 0.92, 3.18, 3.7, C).box(-0.6, 3.18, -3.2, 0.6, 3.32, 3.2, C);
  b.beam(V(0, 3.3, 0.4), V(0, 4.9, 3.3), 0.05, D).box(-0.18, 3.28, 0.2, 0.18, 3.42, 0.6, D);
  for (const z of [-2.2, 2.2]) {
    b.box(-0.8, 0.22, z - 0.9, 0.8, 0.52, z + 0.9, D, { bottom: true });
    for (const x of [-0.62, 0.62]) for (const dz of [-0.55, 0.55]) { const g = new THREE.CylinderGeometry(0.3, 0.3, 0.14, 12).rotateZ(Math.PI / 2); b.mesh(g, 'metal#4a4a4e', new THREE.Matrix4().makeTranslation(x, 0.3, z + dz)); g.dispose(); }
  }
}
// the river tower of Belém: pale limestone, a low bastion in the water and little domed turrets
function belemTower(b) {
  const w = 'stone#efe6d0', t = 'stone#f8f2e0', dk = 'paint#38302a';
  const turret = (x, y, z, r = 1) => {
    b.lathe(x, y - 1.4, z, [[0.1, 0], [r * 0.9, 1.0], [r, 1.4]], t, { seg: 12 });
    b.cyl(x, y, z, r, r, 2.0, w, { seg: 12 });
    b.lathe(x, y + 2, z, [[r + 0.14, 0], [r * 0.98, 0.3], [r * 0.7, 0.9], [r * 0.25, 1.2], [0.05, 1.7]], t, { seg: 14 });
  };
  const merlons = (x0, x1, z, y, along = 'x') => {
    for (let v = x0; v <= x1; v += 1.3) {
      const [x, zz] = along === 'x' ? [v, z] : [z, v];
      b.box(x - 0.42, y, zz - 0.42, x + 0.42, y + 0.8, zz + 0.42, t).pyramid(x, y + 0.8, zz, 0.85, 0.85, 0.45, t);
    }
  };
  // bastion
  b.box(-9, -10, -6, 9, 3.6, 9, w);
  b.tri(V(-9, 3.6, 9), V(0, 3.6, 15), V(9, 3.6, 9), t);
  b.quad(V(-9, -10, 9), V(0, -10, 15), V(0, 3.6, 15), V(-9, 3.6, 9), w).quad(V(0, -10, 15), V(9, -10, 9), V(9, 3.6, 9), V(0, 3.6, 15), w);
  b.box(-9.3, 3.6, -6.3, 9.3, 4.0, 9.3, t);
  for (let x = -7; x <= 7; x += 2.8) b.opening(x - 0.5, 0.8, x + 0.5, 2.1, 9.05, dk, { wall: w, frame: t, depth: 0.05, sill: false });
  merlons(-8.4, 8.4, 9, 4);
  for (const x of [-9, 9]) merlons(-5.4, 7.8, x, 4, 'z');
  for (const [x, z] of [[-9, 9], [9, 9], [0, 15]]) turret(x, 4, z, 1.1);
  // the tower behind it
  b.box(-5, -10, -14, 5, 24, -6, w);
  for (const y of [9, 15.5, 24]) b.box(-5.35, y, -14.35, 5.35, y + 0.45, -5.65, t);
  b.box(-3.6, 10.4, -6.0, 3.6, 10.7, -4.8, t);
  b.railing(V(-3.6, 10.7, -4.85), V(3.6, 10.7, -4.85), 1.1, t, { gap: 0.55 });
  for (const x of [-2.6, -0.9, 0.9, 2.6]) b.box(x - 0.45, 11.9, -5.98, x + 0.45, 14.0, -5.9, dk).cyl(x, 14, -5.94, 0.45, 0.02, 0.5, dk, { seg: 8 });
  for (const x of [-2, 2]) b.box(x - 0.5, 17, -5.98, x + 0.5, 19, -5.9, dk);
  b.box(-0.8, 5, -5.98, 0.8, 7.4, -5.9, dk);
  merlons(-4.4, 4.4, -6, 24.45);
  merlons(-4.4, 4.4, -14, 24.45);
  for (const [x, z] of [[-5, -6], [5, -6], [-5, -14], [5, -14]]) turret(x, 23.4, z, 0.95);
  b.box(-3, 24, -12.5, 3, 29.5, -7.5, w).box(-3.2, 29.5, -12.7, 3.2, 29.9, -7.3, t);
  merlons(-2.6, 2.6, -7.5, 29.9);
  merlons(-2.6, 2.6, -12.5, 29.9);
}
// the long carved front of the monastery at Belém
function monastery(b) {
  const w = 'stone#eadfc2', t = 'stone#f6eed8', dk = 'paint#3a322a', roof = 'tile#b8805a';
  b.box(-40, -2, -6, 40, 9.5, 0, w);
  b.gable(0, 9.5, -3, 80, 6, 1.6, roof, { over: 0.3, wall: w });
  for (const y of [4.4, 9.3]) b.box(-40.2, y, -0.1, 40.2, y + 0.4, 0.35, t);
  for (let x = -37.5; x <= 38; x += 3.6) {
    if (Math.abs(x - 14) < 5) continue;
    b.box(x + 1.6, -0.5, -0.02, x + 2.0, 10.3, 0.45, t);
    b.pyramid(x + 1.8, 10.3, 0.2, 0.5, 0.5, 1.6, t);
    for (const [y0, y1] of [[0.6, 3.2], [5.3, 7.9]]) {
      b.box(x - 0.7, y0, 0.01, x + 0.7, y1, 0.08, dk).cyl(x, y1, 0.04, 0.7, 0.02, 0.7, dk, { seg: 10 });
      b.box(x - 0.95, y0, 0, x - 0.72, y1 + 0.3, 0.2, t).box(x + 0.72, y0, 0, x + 0.95, y1 + 0.3, 0.2, t);
      b.box(x - 0.06, y0, 0.05, x + 0.06, y1, 0.14, t);
    }
  }
  // the south portal, a cliff of carving
  b.box(9.5, -2, -5, 18.5, 17, 0.8, w);
  for (let i = 0; i < 4; i++) {
    const r = 3.3 - i * 0.55, z = 0.82 + i * 0.03;
    b.box(14 - r, 0, z, 14 - r + 0.3, 5, z + 0.12, t).box(14 + r - 0.3, 0, z, 14 + r, 5, z + 0.12, t);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI, c = ((k + 1) / 10) * Math.PI; b.beam(V(14 + Math.cos(a) * r, 5 + Math.sin(a) * r, z + 0.06), V(14 + Math.cos(c) * r, 5 + Math.sin(c) * r, z + 0.06), 0.3, t); }
  }
  b.box(12.4, 0, 0.82, 15.6, 4.6, 0.9, 'door#5a3c28');
  for (let k = 0; k < 9; k++) for (const s of [-1, 1]) b.box(14 + s * 3.9 - 0.25, 1.5 + k * 1.6, 0.8, 14 + s * 3.9 + 0.25, 2.5 + k * 1.6, 1.15, t);
  b.box(13, 9.2, 0.82, 15, 13.6, 0.9, dk).cyl(14, 13.6, 0.86, 1, 0.02, 1, dk, { seg: 10 });
  for (let x = 9.8; x <= 18.3; x += 1.4) b.box(x - 0.2, 17, 0.3, x + 0.2, 17.6, 0.8, t).pyramid(x, 17.6, 0.55, 0.45, 0.45, x === 14 ? 3.5 : 1.8, t);
  // the church tower with its mitre dome
  b.box(-34, -2, -11, -24, 22, -1, w);
  for (const y of [15, 22]) b.box(-34.3, y, -11.3, -23.7, y + 0.5, -0.7, t);
  for (const x of [-31.4, -26.6]) b.box(x - 0.9, 16.5, -1.02, x + 0.9, 20, -0.94, dk).cyl(x, 20, -0.98, 0.9, 0.02, 0.9, dk, { seg: 10 });
  b.dome(-29, 22.5, -6, 4.8, t, { seg: 18, steps: 6, h: 6 });
  b.cyl(-29, 28.3, -6, 0.6, 0.5, 2, w, { seg: 8 }).dome(-29, 30.3, -6, 0.7, t, { seg: 8, steps: 3 });
}
// the prow-shaped monument to the navigators, figures gathered on its two ramps
function caravel(b) {
  const w = 'stone#ece2cc', d = 'stone#d8ccb0';
  b.box(-8, -12, -10, 8, 1, 10, d);
  const sail = [[1, -7], [10, -5.5], [20, -3], [30, 1.5], [38, 6]];
  for (let i = 0; i < sail.length - 1; i++) {
    const [y0, z0] = sail[i], [y1, z1] = sail[i + 1];
    const P = (x, y, z) => V(x, y, z);
    for (const s of [-1.6, 1.6]) b.quad(P(s, y0, s > 0 ? 5 : -7), P(s, y0, s > 0 ? -7 : 5), P(s, y1, s > 0 ? z1 : 6), P(s, y1, s > 0 ? 6 : z1), w);
    b.quad(P(1.6, y0, z0), P(-1.6, y0, z0), P(-1.6, y1, z1), P(1.6, y1, z1), w);
    b.quad(P(-1.6, y0, 5 + (y0 / 38) * 1), P(1.6, y0, 5 + (y0 / 38) * 1), P(1.6, y1, 6), P(-1.6, y1, 6), w);
  }
  b.box(-1.62, 37.6, 5.4, 1.62, 40, 6.2, w);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const z = 8.6 - i * 1.55, y = 1 + i * 0.95, x = s * 2.6;
      b.box(x - 0.8, -0.5, z - 0.8, x + 0.8, y, z + 0.8, d);
      // a standing figure in a long coat
      b.lathe(x, y, z, [[0.42, 0], [0.34, 1.1], [0.42, 1.75], [0.18, 2.0]], w, { seg: 8 });
      b.dome(x, y + 2.05, z, 0.22, w, { seg: 8, steps: 3, h: 0.34 });
      if (i % 3 === 0) b.beam(V(x + s * 0.4, y + 0.4, z + 0.2), V(x + s * 0.55, y + 3.4, z + 0.5), 0.08, d);
    }
  }
}
// the great red suspension bridge, drawn across the whole sky: x runs across the road
function bridge25(b) {
  const R = 'paint#c4432c', G = 'metal#8a8c90';
  const deckY = 58, towers = [95, 460], H = 138;
  for (const x of towers) {
    for (const z of [-10, 10]) {
      b.beam(V(x, -12, z * 1.25), V(x, H, z * 0.9), 4.2, R);
      b.box(x - 4, -12, z * 1.25 - 4, x + 4, 3, z * 1.25 + 4, 'stone#c8c0b0');
    }
    for (const [y0, y1] of [[8, 46], [66, 96], [96, 124]]) { b.beam(V(x, y0, -11), V(x, y1, 10), 1.3, R).beam(V(x, y0, 11), V(x, y1, -10), 1.3, R); }
    for (const y of [46, 66, 96, 124, H - 2]) b.box(x - 1.8, y - 1.2, -10.5, x + 1.8, y + 1.2, 10.5, R);
  }
  const x0 = -190, x1 = 800;
  b.box(x0, deckY + 4.6, -10, x1, deckY + 6, 10, G, { bottom: true });
  for (const z of [-9, 9]) {
    b.beam(V(x0, deckY + 4.6, z), V(x1, deckY + 4.6, z), 0.9, R).beam(V(x0, deckY - 2, z), V(x1, deckY - 2, z), 0.9, R);
    for (let x = x0; x < x1; x += 9) b.beam(V(x, deckY - 2, z), V(x + 4.5, deckY + 4.6, z), 0.42, R).beam(V(x + 4.5, deckY + 4.6, z), V(x + 9, deckY - 2, z), 0.42, R).beam(V(x, deckY - 2, z), V(x, deckY + 4.6, z), 0.3, R);
  }
  for (let x = x0; x < x1; x += 18) b.beam(V(x, deckY - 2, -9), V(x, deckY - 2, 9), 0.4, R);
  // piers of the approach on the near bank
  for (const x of [-140, -76, -30, 30]) for (const z of [-7, 7]) b.box(x - 1.4, -4, z - 1.4, x + 1.4, deckY - 2, z + 1.4, 'stone#d0c8b8');
  // the cables and their hangers
  const mid = (towers[0] + towers[1]) / 2, half = (towers[1] - towers[0]) / 2;
  const cableY = (x) => {
    if (x < towers[0]) return lerp(deckY + 5, H, Math.pow(Math.min(1, Math.max(0, (x - (towers[0] - 185)) / 185)), 1.5));
    if (x > towers[1]) return lerp(H, deckY + 5, 1 - Math.pow(1 - Math.min(1, Math.max(0, (x - towers[1]) / 185)), 1.5));
    return deckY + 9 + (H - deckY - 9) * ((x - mid) / half) ** 2;
  };
  for (const z of [-9.4, 9.4]) for (let x = towers[0] - 185; x < towers[1] + 185; x += 12) {
    const c = Math.min(x + 12, towers[1] + 185);
    b.beam(V(x, cableY(x), z), V(c, cableY(c), z), 0.85, R);
    b.beam(V(x, deckY + 5, z), V(x, cableY(x), z), 0.16, R);
  }
}
// a distant statue with open arms on its tall pylon on the south bank
function cristoRei(b) {
  const w = 'stone#e8e2d4';
  for (const [x, z] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) b.beam(V(x * 1.5, 0, z * 1.5), V(x * 0.8, 70, z * 0.8), 2.6, w);
  b.box(-5, 68, -5, 5, 74, 5, w);
  b.lathe(0, 74, 0, [[2.8, 0], [2.0, 8], [2.3, 14], [1.6, 17], [0.7, 18]], w, { seg: 10 });
  b.dome(0, 92, 0, 1.4, w, { seg: 10, steps: 4, h: 3 });
  b.beam(V(-10, 87.5, 0), V(10, 87.5, 0), 1.8, w);
}
// one bay of the yellow river-front palaces with their white arcade
function arcade(b) {
  const Y = 'plaster#eeb62c', W = 'stone#f4ede0';
  b.box(-6.2, -4, -5, 6.2, 0.15, 1.6, 'stone#d8d0c0');
  for (const x of [-6, -2, 2, 6]) b.box(x - 0.45, 0.15, 0.3, x + 0.45, 3.2, 1.2, W);
  for (const x of [-4, 0, 4]) {
    archWall(b, { x0: x - 1.55, x1: x + 1.55, z0: 0.3, z1: 1.2, h: 5.0, spring: 3.2, top: 5.4, mat: W, under: Y, seg: 10 });
    b.quad(V(x - 1.55, 0.15, -1.6), V(x + 1.55, 0.15, -1.6), V(x + 1.55, 4.6, -1.6), V(x - 1.55, 4.6, -1.6), 'shop');
  }
  b.box(-6, 5.4, -5, 6, 12.4, 0.9, Y);
  b.box(-6.1, 5.4, 0.9, 6.1, 5.75, 1.35, W).box(-6.1, 8.9, 0.9, 6.1, 9.15, 1.15, W).box(-6.2, 12.4, -5.2, 6.2, 12.9, 1.45, W);
  for (const x of [-4, 0, 4]) for (const [y, h] of [[6.0, 2.3], [9.6, 1.8]]) {
    b.box(x - 0.85, y - 0.14, 0.9, x + 0.85, y + h + 0.14, 0.98, W);
    b.quad(V(x - 0.68, y, 0.99), V(x + 0.68, y, 0.99), V(x + 0.68, y + h, 0.99), V(x - 0.68, y + h, 0.99), 'window');
    b.box(x - 1, y + h + 0.14, 0.9, x + 1, y + h + 0.38, 1.18, W);
  }
  b.gable(0, 12.9, -2.1, 12.2, 6.4, 1.8, LX_ROOF, { over: 0.1, wall: Y, ridge: true });
  for (const x of [-6, -2, 2, 6]) b.lathe(x, 12.9, 1.0, [[0.18, 0], [0.1, 0.2], [0.34, 0.55], [0.12, 0.9], [0.02, 1.1]], W, { seg: 8 });
}
// the triumphal arch at the head of the square
function augusta(b) {
  const w = 'stone#efe7d4', t = 'stone#faf4e6', dk = 'paint#4a4036';
  for (const s of [-1, 1]) {
    b.box(s * 8.2 - 2.6, -2, -3, s * 8.2 + 2.6, 17, 3, w);
    for (const x of [s * 6.4, s * 10]) for (const z of [-3.35, 3.35]) {
      b.box(x - 0.8, 0, z - 0.6, x + 0.8, 3, z + 0.6, w);
      b.cyl(x, 3, z, 0.56, 0.48, 10.4, t, { seg: 12 });
      b.box(x - 0.75, 13.4, z - 0.6, x + 0.75, 14.1, z + 0.6, t);
      b.lathe(x, 17.9, z * 0.9, [[0.5, 0], [0.34, 1.3], [0.44, 2.0], [0.2, 2.3]], t, { seg: 8 });
      b.dome(x, 20.25, z * 0.9, 0.24, t, { seg: 8, steps: 3, h: 0.36 });
    }
  }
  archWall(b, { x0: -5.6, x1: 5.6, z0: -3, z1: 3, h: 14.6, spring: 9, top: 17, mat: w, under: 'stone#d8ceb8', seg: 18 });
  b.box(-11.2, 14.1, -3.7, 11.2, 14.9, 3.7, t).box(-11, 17, -3.5, 11, 17.9, 3.5, t);
  b.box(-7, 17.9, -2.2, 7, 21.2, 2.2, w).box(-7.4, 21.2, -2.6, 7.4, 21.8, 2.6, t);
  for (const z of [-2.25, 2.25]) for (let x = -5.5; x <= 5.5; x += 1.1) b.box(x - 0.34, 19, z - 0.04, x + 0.34, 19.5, z + 0.04, dk);
  b.box(-2.4, 21.8, -1.4, 2.4, 23.2, 1.4, w);
  for (const [x, k] of [[-1.6, 0.85], [0, 1.2], [1.6, 0.85]]) { b.lathe(x, 23.2, 0, [[0.62 * k, 0], [0.4 * k, 1.4 * k], [0.55 * k, 2.3 * k], [0.2, 2.7 * k]], t, { seg: 8 }); b.dome(x, 23.2 + 2.75 * k, 0, 0.28 * k, t, { seg: 8, steps: 3, h: 0.44 * k }); }
  for (const z of [-3.06, 3.06]) { const face = new THREE.CircleGeometry(0.9, 20); b.mesh(face, 'paint#f8f4e8', new THREE.Matrix4().compose(V(0, 15.9, z), new THREE.Quaternion().setFromAxisAngle(UP, z > 0 ? 0 : Math.PI), V(1, 1, 1))); face.dispose(); b.beam(V(0, 15.9, z * 1.01), V(0, 16.6, z * 1.01), 0.08, dk).beam(V(0, 15.9, z * 1.01), V(0.45, 15.9, z * 1.01), 0.08, dk); }
}
// a king on horseback in green bronze on a high stone plinth
function equestrian(b) {
  const st = 'stone#e8dfcc', br = 'metal#4a6a58';
  for (let i = 0; i < 3; i++) b.box(-3.6 + i * 0.6, -1 + i * 0.5, -4.6 + i * 0.6, 3.6 - i * 0.6, -0.5 + i * 0.5 + 0.5, 4.6 - i * 0.6, st);
  b.box(-1.4, 0.8, -2.3, 1.4, 6, 2.3, st).box(-1.7, 6, -2.6, 1.7, 6.5, 2.6, st);
  const ball = new THREE.SphereGeometry(1, 14, 10);
  const blob = (x, y, z, rx, ry, rz, rot = 0) => b.mesh(ball, br, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), rot), V(rx, ry, rz)));
  blob(0, 8.3, 0, 0.62, 0.72, 1.3); blob(0, 8.45, -0.75, 0.55, 0.65, 0.6); blob(0, 8.4, 0.75, 0.55, 0.65, 0.62);
  blob(0, 9.3, 1.35, 0.3, 0.85, 0.42, 0.55); blob(0, 9.85, 1.92, 0.24, 0.3, 0.52, 0.5); blob(0, 9.55, 2.3, 0.15, 0.18, 0.25, 0.7);
  for (const x of [-0.36, 0.36]) {
    b.beam(V(x, 7.9, -0.9), V(x, 7.3, -1.15), 0.28, br).beam(V(x, 7.3, -1.15), V(x, 6.5, -0.95), 0.18, br);
    const up = x > 0;
    b.beam(V(x, 7.9, 0.95), V(x, up ? 7.7 : 7.2, up ? 1.6 : 1.05), 0.27, br).beam(V(x, up ? 7.7 : 7.2, up ? 1.6 : 1.05), V(x, up ? 7.0 : 6.5, up ? 1.55 : 1.0), 0.17, br);
    b.beam(V(x * 1.4, 9.2, 0.1), V(x * 1.9, 8.2, 0.35), 0.2, br);
  }
  b.beam(V(0, 8.8, -1.3), V(0, 7.4, -1.9), 0.3, br);
  blob(0, 9.75, 0.05, 0.36, 0.6, 0.3, -0.1); blob(0, 10.6, 0.1, 0.2, 0.23, 0.2); blob(0, 10.85, 0.0, 0.2, 0.14, 0.3, -0.4);
  b.tri(V(-0.4, 10.1, -0.2), V(0.4, 10.1, -0.2), V(0, 8.6, -1.1), br); b.tri(V(0.4, 10.1, -0.2), V(-0.4, 10.1, -0.2), V(0, 8.6, -1.1), br);
  ball.dispose();
}
// the fortress-like cathedral: two crenellated towers and a rose window
function seCathedral(b) {
  const w = 'stone#dccba8', t = 'stone#eee2c6', dk = 'paint#382c22';
  b.box(-13, -16, -30, 13, 0.3, 3, 'rubble#b8a888');
  b.box(-6, 0.3, -30, 6, 17, -2, w);
  b.gable(0, 17, -16, 12, 28, 2.2, 'tile#b87048', { over: 0.1, wall: w });
  for (const s of [-1, 1]) {
    b.box(s * 8.6 - 3.4, 0.3, -7, s * 8.6 + 3.4, 23, 0, w);
    for (const y of [9, 16]) b.box(s * 8.6 - 3.55, y, -7.15, s * 8.6 + 3.55, y + 0.3, 0.15, t);
    for (const x of [-1.2, 1.2]) b.box(s * 8.6 + x - 0.55, 17.4, 0.02, s * 8.6 + x + 0.55, 20.2, 0.1, dk).cyl(s * 8.6 + x, 20.2, 0.06, 0.55, 0.02, 0.6, dk, { seg: 8 });
    b.box(s * 8.6 - 0.2, 11.5, 0.02, s * 8.6 + 0.2, 13.5, 0.09, dk);
    for (let i = 0; i < 6; i++) for (const z of [-7, 0]) b.box(s * 8.6 - 3.4 + i * 1.24, 23, z - 0.35 + (z ? 0.35 : -0.35), s * 8.6 - 3.4 + i * 1.24 + 0.7, 24.2, z + 0.35 + (z ? 0.35 : -0.35), w);
  }
  b.box(-5.2, 0.3, -2, 5.2, 18, -0.6, w);
  for (let i = -3; i <= 3; i++) b.box(i * 1.45 - 0.4, 18, -1.7, i * 1.45 + 0.4, 19.1, -0.6, w);
  for (let i = 0; i < 4; i++) {
    const r = 3.2 - i * 0.45, z = -0.55 + i * 0.05;
    for (const s of [-1, 1]) b.box(s * r - 0.18, 0.3, z, s * r + 0.18, 3.6, z + 0.14, i % 2 ? t : w);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI, c = ((k + 1) / 10) * Math.PI; b.beam(V(Math.cos(a) * r, 3.6 + Math.sin(a) * r, z + 0.07), V(Math.cos(c) * r, 3.6 + Math.sin(c) * r, z + 0.07), 0.34, i % 2 ? t : w); }
  }
  b.box(-1.5, 0.3, -0.56, 1.5, 4.6, -0.5, 'door#4a3424');
  const rose = new THREE.CircleGeometry(2.1, 24);
  b.mesh(rose, 'stainedglass', new THREE.Matrix4().makeTranslation(0, 12.3, -0.52));
  rose.dispose();
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU, c = ((k + 1) / 24) * TAU; b.beam(V(Math.cos(a) * 2.25, 12.3 + Math.sin(a) * 2.25, -0.46), V(Math.cos(c) * 2.25, 12.3 + Math.sin(c) * 2.25, -0.46), 0.36, t); if (k % 3 === 0) b.beam(V(0, 12.3, -0.46), V(Math.cos(a) * 2.1, 12.3 + Math.sin(a) * 2.1, -0.46), 0.12, t); }
}
// the white dome that stands over the roofs of Alfama
function pantheon(b) {
  const w = 'stone#f2ecdc', t = 'stone#fbf6ea', dk = 'paint#4a4238';
  b.box(-17, -20, -17, 17, 1, 17, 'rubble#c8bca0');
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, (k * Math.PI) / 2, () => {
    b.box(-6, 1, 6, 6, 17, 15, w).box(-6.4, 17, 6, 6.4, 18, 15.4, t);
    b.tri(V(-6, 18, 15.2), V(6, 18, 15.2), V(0, 20.6, 15.2), w);
    for (const x of [-3.4, 0, 3.4]) { b.box(x - 0.9, 2, 15.01, x + 0.9, 6, 15.08, x ? dk : 'door#5a3c28'); b.box(x - 0.8, 9, 15.01, x + 0.8, 12.6, 15.08, 'window'); }
    for (const x of [-5.6, -1.9, 1.9, 5.6]) b.box(x - 0.4, 1, 15, x + 0.4, 17, 15.35, t);
  });
  for (const x of [-10, 10]) for (const z of [-10, 10]) { b.box(x - 4, 1, z - 4, x + 4, 19, z + 4, w).box(x - 4.3, 19, z - 4.3, x + 4.3, 19.7, z + 4.3, t); b.dome(x, 19.7, z, 2.4, t, { seg: 12, steps: 4 }); }
  b.cyl(0, 17, 0, 9, 9, 10, w, { seg: 28 });
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; b.at(Math.sin(a) * 9.1, 0, Math.cos(a) * 9.1, a, () => { b.box(-0.55, 19.5, -0.05, 0.55, 24, 0.08, dk); b.box(0.9, 17, -0.3, 1.5, 26.5, 0.35, t); }); }
  b.cyl(0, 26.6, 0, 10, 10, 0.8, t, { seg: 28 });
  b.dome(0, 27.4, 0, 8.8, t, { seg: 28, steps: 10, h: 10.5 });
  b.cyl(0, 37.6, 0, 2, 1.8, 3.6, w, { seg: 12 }).dome(0, 41.2, 0, 2, t, { seg: 12, steps: 4 });
  b.beam(V(0, 43, 0), V(0, 45.5, 0), 0.25, 'metal#8a7a50');
}
// an old Lisbon house, faced with tiles or painted, iron balconies and washing
function lxHouse(b, soup, rnd, v, sign) {
  const tiled = v === 0 || v === 2;
  const wall = [`mosaic#a9c4ea`, 'plaster#f2b84e', 'mosaic#a8d0b4', 'plaster#e98a78', 'plaster#f4ead4'][v];
  const W = [6.4, 7.2, 6, 7.6, 6.8][v], floors = [4, 3, 3, 3, 4][v];
  house(b, rnd, { w: W, d: 7, floors, fh: 2.85, wall, win: 'window', frame: 'stone#f4efe2', trim: tiled ? 'stone#e8e0cc' : 'stone#f4efe2', roof: 'tile', roofMat: LX_ROOF, rise: 1.3, bays: v === 3 ? 3 : 2, door: v % 2, doorFill: ['door#3a6a5a', 'door#6a2a2a', 'door#2a4a7a', 'door#4a5a3a', 'door#7a4a2a'][v], sign, balcony: v === 1 || v === 4 ? 'iron' : null, plinth: 'stone#c8bca6' });
  // shallow iron balconies and a washing line
  for (let fl = 1; fl < floors; fl++) if ((fl + v) % 2 === 0) {
    const y = fl * 2.85 + 0.2;
    b.box(-W / 2 + 0.5, y, 3.5, W / 2 - 0.5, y + 0.12, 4.0, 'stone#d8d0bc');
    b.railing(V(-W / 2 + 0.55, y + 0.12, 3.95), V(W / 2 - 0.55, y + 0.12, 3.95), 0.85, 'metal#22282c', { gap: 0.22 });
  }
  if (v !== 3) {
    const y = 2 * 2.85 - 0.35;
    b.beam(V(-W / 2 + 0.4, y, 4.15), V(W / 2 - 0.4, y - 0.08, 4.15), 0.02, 'metal#8a8a8a');
    for (let x = -W / 2 + 0.6; x < W / 2 - 0.9; x += 0.62 + rnd() * 0.3) {
      const c = ['#f4f2ec', '#c8383a', '#3a6ab0', '#f2c84a', '#f4f2ec', '#5aa08a'][(rnd() * 6) | 0], h = 0.5 + rnd() * 0.55, w = 0.42 + rnd() * 0.18;
      b.quad(V(x, y - h, 4.16), V(x + w, y - h - 0.03, 4.18), V(x + w, y - 0.04, 4.16), V(x, y - 0.02, 4.16), `fabric${c}`, { double: true });
    }
  }
  if (v % 2 === 0) for (let i = 0; i < 30; i++) card(soup, i % 4 ? LEAF.bract : LEAF.broad, V(W / 2 - rnd() * 1.3, rnd() * 3.4 + (i > 22 ? 1 : 0), 3.65 + rnd() * 0.35), 0.75, 0.75, col(i % 4 ? '#d02870' : '#3c6424'), V(W / 2, 2, 2), rnd() - 0.5, rnd() - 0.5, rnd() * 6);
}
function festa(b, half, rnd) {
  const colours = ['#e8303a', '#f4c020', '#2a9a5a', '#2a6ac8', '#f07ab0', '#f4f2ec'];
  for (let k = 0; k < 7; k++) {
    const z = -k * 4.2, y = 6.2 + (k % 2) * 0.4, tilt = k % 2 ? 2.2 : -2.2;
    const n = 26;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const t = i / n, p = V(-(half + 2.4) + t * (half + 2.4) * 2, y - 0.75 * Math.sin(Math.PI * t), z + (t - 0.5) * tilt);
      if (prev) {
        b.beam(prev, p, 0.02, 'metal#6a6a6a');
        const m = prev.clone().lerp(p, 0.5);
        if (i % 7 === 3) { b.lathe(m.x, m.y - 0.62, m.z, [[0.08, 0], [0.22, 0.16], [0.24, 0.32], [0.1, 0.5]], `paint${colours[(k + i) % 5]}`, { seg: 10 }); }
        else b.tri(prev.clone(), p.clone(), V(m.x, m.y - 0.45, m.z), `fabric${colours[(i + k * 2) % 6]}`); b.tri(p.clone(), prev.clone(), V(m.x, m.y - 0.45, m.z), `fabric${colours[(i + k * 2) % 6]}`);
      }
      prev = p;
    }
  }
}
function sardineGrill(b, rnd) {
  b.box(-0.9, 0.7, -0.35, 0.9, 1.02, 0.35, 'metal#2c2c2e', { bottom: true });
  for (const x of [-0.8, 0.8]) for (const z of [-0.28, 0.28]) b.beam(V(x, 0, z), V(x, 0.72, z), 0.05, 'metal#2c2c2e');
  b.box(-0.82, 1.02, -0.28, 0.82, 1.03, 0.28, 'paint#e8581c');
  for (let i = 0; i < 12; i++) b.dome(-0.7 + (i % 6) * 0.28, 1.07, -0.12 + Math.floor(i / 6) * 0.24, 0.11, 'metal#b8c0c8', { seg: 8, steps: 2, h: 0.04 }).box(-0.7 + (i % 6) * 0.28 - 0.02, 1.07, -0.12 + Math.floor(i / 6) * 0.24 - 0.02, -0.7 + (i % 6) * 0.28 + 0.02, 1.085, -0.12 + Math.floor(i / 6) * 0.24 + 0.14, 'metal#8a949c');
  b.box(1.3, 0.72, -0.4, 2.5, 0.8, 0.4, 'wood#8a6038');
  for (const x of [1.4, 2.4]) b.beam(V(x, 0, 0), V(x, 0.72, 0), 0.06, 'wood#7a5030');
  for (let i = 0; i < 4; i++) b.cyl(1.55 + i * 0.26, 0.8, 0.1 * (i % 2), 0.11, 0.11, 0.04, 'paint#f4f0e6', { seg: 10 });
}
function manjerico(b, soup, rnd, x, z, y) {
  pot(b, x, z, { r: 0.19, h: 0.26, mat: 'tile#c47a50', y });
  mass(soup, rnd, { x, y: y + 0.45, z, rx: 0.26, ry: 0.22, rz: 0.26, n: 12, size: 0.24, cell: LEAF.herb, colours: ['#5a9a30', '#6cae3a'] });
  b.beam(V(x, y + 0.5, z), V(x + 0.06, y + 1.05, z), 0.015, 'wood#8a6a40');
  b.quad(V(x + 0.06, y + 0.86, z), V(x + 0.36, y + 0.86, z), V(x + 0.36, y + 1.05, z), V(x + 0.06, y + 1.05, z), 'fabric#f4f2ec', { double: true });
  b.dome(x - 0.05, y + 0.66, z + 0.1, 0.09, 'fabric#d8283a', { seg: 8, steps: 3 });
}

/* Calçada portuguesa: thousands of hand-set cubes of white limestone, black basalt drawing the pattern.
   One tile is 8 m across the promenade by 4 m along it: the waves of the "mar largo" beside the kerb,
   plain setts, then a basalt rosette. */
function calcadaTexture() {
  const W = 1024, H = 512, ppm = 128, r = rng(911);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#9d9484'; g.fillRect(0, 0, W, H);
  const dark = (u, v) => { // u metres across (0..8), v metres along (0..4)
    if (u < 0.14 || u > 7.86 || (u > 3.72 && u < 3.92)) return true; // the straight borders
    if (u < 3.55) {
      if (u < 0.34) return false;
      const k = (u - 0.34 - 0.26 * Math.sin(v * Math.PI)) / 0.82;
      return ((k % 1) + 1) % 1 < 0.43;
    }
    if (u < 3.92) return false;
    const du = Math.abs(u - 5.9), dv = Math.abs(v - 2), m = du + dv;
    return (m > 1.3 && m < 1.52) || (m < 0.62 && Math.max(du, dv) > 0.2) || (du < 0.09 && dv > 1.52) || (dv < 0.09 && du > 1.52 && du < 1.95);
  };
  const size = 11.6, cols = Math.round(W / size), rows = Math.round(H / size), sw = W / cols, sh = H / rows;
  const j = () => (r() - 0.5) * 2.6;
  for (let row = 0; row < rows; row++) {
    const off = (row % 2) * 0.5 + (r() - 0.5) * 0.2;
    for (let i = -1; i <= cols; i++) {
      const x = (i + off) * sw, y = row * sh;
      const black = dark(((((x + sw / 2) / ppm) % 8) + 8) % 8, (y + sh / 2) / ppm);
      const L = black ? 52 + r() * 26 : 196 + r() * 40;
      g.fillStyle = black ? `rgb(${L | 0},${L | 0},${(L + 5) | 0})` : `rgb(${Math.min(255, L + 3) | 0},${(L * 0.975) | 0},${(L * 0.915) | 0})`;
      g.beginPath();
      g.moveTo(x + 0.9 + j(), y + 0.9 + j()); g.lineTo(x + sw - 0.9 + j(), y + 0.9 + j());
      g.lineTo(x + sw - 0.9 + j(), y + sh - 0.9 + j()); g.lineTo(x + 0.9 + j(), y + sh - 0.9 + j());
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
// a varino of the estuary, moored: painted stem and strake, one mast, its ochre sail furled along the gaff
function varino(b, { hull = '#1d3f6e', band = '#e8b422', trim = '#c8342a' } = {}) {
  b.hull(0, -0.35, 0, 11, 3.3, 1.2, `paint${hull}`, { sheer: 0.75, rim: `paint${band}`, deck: 'wood#a8845c', stern: 0.55, seg: 16 });
  for (const s of [-1, 1]) for (let i = 2; i < 13; i++) {
    const u = i / 16, w = 1.65 * Math.pow(Math.sin(u * Math.PI), u < 0.5 ? 0.45 : 0.7) * 0.97, x = (u - 0.5) * 11;
    const u2 = (i + 1) / 16, w2 = 1.65 * Math.pow(Math.sin(u2 * Math.PI), u2 < 0.5 ? 0.45 : 0.7) * 0.97, x2 = (u2 - 0.5) * 11;
    b.beam(V(x, 0.45, s * w), V(x2, 0.45, s * w2), 0.13, `paint${trim}`);
  }
  b.beam(V(5.35, 1.3, 0), V(6.0, 2.55, 0), 0.24, `paint${trim}`).beam(V(6.0, 2.55, 0), V(5.75, 2.95, 0), 0.18, `paint${band}`);
  b.beam(V(-5.3, 1.1, 0), V(-5.55, 2.0, 0), 0.2, `paint${trim}`);
  b.cyl(0.9, 0.4, 0, 0.14, 0.08, 9, 'wood#8a6238', { seg: 8 });
  const gaff = [V(0.75, 5.6, 0), V(-3.9, 8.1, 0)];
  b.beam(gaff[0], gaff[1], 0.13, 'wood#8a6238').beam(V(0.75, 1.9, 0), V(-4.6, 2.25, 0), 0.15, 'wood#8a6238');
  for (let i = 0; i < 9; i++) {
    const p = gaff[0].clone().lerp(gaff[1], i / 9), q = gaff[0].clone().lerp(gaff[1], (i + 1) / 9);
    p.y -= 0.24 + 0.08 * (i % 2); q.y -= 0.24 + 0.08 * ((i + 1) % 2);
    b.beam(p, q, 0.34, i % 3 ? 'fabric#b0582c' : 'fabric#9c4a24');
    b.beam(V(p.x, p.y + 0.24, 0.0), V(p.x, p.y - 0.2, 0), 0.05, 'fabric#e8dcc0');
  }
  for (const [x, y] of [[5.6, 1.7], [-5.1, 1.8]]) b.beam(V(0.9, 9.3, 0), V(x, y, 0), 0.025, 'metal#777777');
  b.tri(V(0.9, 9.4, 0), V(0.9, 8.9, 0), V(0.1, 9.15, 0), 'fabric#c8342a'); b.tri(V(0.1, 9.15, 0), V(0.9, 8.9, 0), V(0.9, 9.4, 0), 'fabric#c8342a');
  b.box(-2.9, 0.5, -0.75, -1.2, 0.95, 0.75, 'wood#8a6a44');
  for (let i = 0; i < 4; i++) b.cyl(2.2 + (i % 2) * 0.55, 0.55, -0.35 + Math.floor(i / 2) * 0.6, 0.24, 0.24, 0.52, 'wood#7a5030', { seg: 9 });
}
// a squat cast-iron bollard of the Lisbon kerbs
const lxBollard = (b, x, y, z) => b.lathe(x, y, z, [[0.13, 0], [0.085, 0.08], [0.065, 0.5], [0.1, 0.56], [0.075, 0.66], [0.001, 0.71]], 'metal#1c2024', { seg: 8 });

function lxInit(assets, kit) {
  const T = toolbox(assets, kit, 505, 'lx');
  const P = T.parts;
  const boardIt = board(kit, { bg: '#f4ecd8', fg: '#1f3a6a' });
  const signs = {
    nata: boardIt('PASTÉIS DE NATA', { w: 2.6 }), tasca: boardIt('TASCA · PETISCOS', { bg: '#5a1f1a', fg: '#f4e8c8', w: 2.6 }),
    cons: boardIt('CONSERVAS', { bg: '#1f4a5a', fg: '#f4e8c8', w: 2 }), azu: boardIt('AZULEJOS', { bg: '#f8f6ee', fg: '#1c4a9a', w: 2 }),
    merc: boardIt('MERCEARIA', { bg: '#2f4a34', fg: '#f4ecd8', w: 2 }), fado: boardIt('CASA DE FADO', { bg: '#1c1418', fg: '#e8c060', w: 2.2 }),
  };
  T.green('jaca', (b, s) => jacaranda(b, s, kit.rng(90)), (b, s) => jacaranda(b, s, kit.rng(90), { lite: true }));
  T.make('tram', lxTram);
  T.make('torre', belemTower);
  T.make('mosteiro', monastery);
  T.make('padrao', caravel);
  T.make('ponte', bridge25, 0);
  T.make('cristo', cristoRei);
  T.make('arcade', arcade);
  T.make('arco', augusta);
  T.make('statue', equestrian);
  T.make('se', seCathedral);
  T.make('pantheon', pantheon);
  [0, 1, 2, 3, 4].forEach((v) => T.green(`h${v}`, (b, s) => lxHouse(b, s, kit.rng(100 + v), v, null), (b) => farHouse(b, kit.rng(100 + v), { w: [6.4, 7.2, 6, 7.6, 6.8][v], d: 7, floors: [4, 3, 3, 3, 4][v], fh: 2.85, wall: ['mosaic#a9c4ea', 'plaster#f2b84e', 'mosaic#a8d0b4', 'plaster#e98a78', 'plaster#f4ead4'][v], roof: 'tile', roofMat: LX_ROOF })));
  ['nata', 'tasca', 'cons', 'azu', 'merc', 'fado'].forEach((n, i) => T.green(`shop${i}`, (b, s) => {
    const rnd = kit.rng(110 + i);
    lxHouse(b, s, rnd, [4, 3, 1, 0, 2, 3][i], signs[n]);
    if (i < 2) for (const x of [-2.2, 2.2]) bistro(b, x, 5.0, { cloth: i ? '#c83a30' : '#2a5a9a', chair: 'metal#c8ccd0' });
    else { for (const x of [-2.4, 2.4]) { pot(b, x, 4.2, { r: 0.3, h: 0.5, mat: 'mosaic#3a6ab0' }); mass(s, rnd, { x, y: 0.95, z: 4.2, rx: 0.38, ry: 0.4, rz: 0.38, n: 9, size: 0.45, cell: LEAF.flower, colours: ['#e8385a'] }); } }
  }));
  for (let v = 0; v < 3; v++) T.make(`far${v}`, (b) => farHouse(b, kit.rng(120 + v), { w: [8, 11, 9][v], d: 8, floors: [3, 4, 3][v], fh: 2.9, wall: tintWall(), roof: 'tile', roofMat: LX_ROOF, trim: 'stone#f2eee2' }));
  T.green('kiosk', (b, s) => {
    b.cyl(0, -0.2, 0, 1.5, 1.5, 1.35, 'paint#2a5a44', { seg: 8 });
    b.cyl(0, 1.15, 0, 1.38, 1.38, 1.3, 'shop', { seg: 8, cap: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.beam(V(Math.sin(a) * 1.42, 1.1, Math.cos(a) * 1.42), V(Math.sin(a) * 1.42, 2.5, Math.cos(a) * 1.42), 0.08, 'paint#2a5a44'); }
    b.lathe(0, 2.45, 0, [[2.1, 0], [1.9, 0.14], [1.2, 0.55], [0.7, 1.05], [0.25, 1.3], [0.06, 1.75]], 'metal#2f6a50', { seg: 8, flat: true });
    b.cyl(0, 1.1, 0, 1.68, 1.68, 0.07, 'marble', { seg: 8 });
    bistro(b, 2.8, 0.6, { chair: 'metal#2f6a50' });
    bistro(b, -2.7, 0.9, { chair: 'metal#2f6a50' });
  });
  T.green('festa', (b, s) => {
    const rnd = kit.rng(130);
    sardineGrill(b, rnd);
    for (let i = 0; i < 6; i++) manjerico(b, s, rnd, -2.6 + i * 0.5, 0.5, 0.75);
    b.box(-2.9, 0.68, 0.2, -0.05, 0.75, 0.8, 'wood#8a6038').box(-2.8, 0, 0.45, -2.72, 0.7, 0.55, 'wood#7a5030').box(-0.2, 0, 0.45, -0.12, 0.7, 0.55, 'wood#7a5030');
  });
  T.make('garlands', (b) => festa(b, 2.9, kit.rng(131)));
  T.make('umb', (b) => parasol(b, 0, 0, '#c8382c', { r: 1.4, h: 2.4 }));
  T.make('cafe', (b) => bistro(b, 0, 0, { cloth: '#f4f0e4', chair: 'metal#c8ccd0' }));
  T.make('lamp', (b) => lantern(b, 0, 0, { h: 3.8, mat: 'metal#20262a' }));
  T.make('bench', (b) => bench(b, 0, 0, 'wood#a0343a'));
  T.make('yacht', (b) => sailboat(b, { len: 11 }));
  T.make('fragata', (b) => gozzo(b, { hull: '#b8302a', band: '#f4c430', len: 10, awning: null }));
  T.make('skiff', (b) => gozzo(b, { hull: '#e8e4d8', band: '#1d5a8a', len: 5.6, awning: null }));
  T.make('varinoA', (b) => varino(b));
  T.make('varinoB', (b) => varino(b, { hull: '#8a1e18', band: '#f4efe2', trim: '#1f5a3c' }));
  const calcada = kit.own(new THREE.MeshStandardMaterial({ map: kit.own(calcadaTexture()), roughness: 0.78, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  // the paving of one chunk: the pavement bands either side and the whole river promenade
  const RIVER = new Set(['belem', 'ponte', 'baixa']);
  const paving = (f) => {
    const x0 = f.roadX(f.s0), pos = [], nor = [], uv = [], idx = [];
    const strip = (s0, s1, side, a0, a1, from, lift) => {
      const n = pos.length / 3;
      for (const s of [s0, s1]) {
        const rx = f.roadX(s) - x0, y = f.roadY(s) + lift, z = -(s - f.s0);
        for (const a of side > 0 ? [a0, a1] : [a1, a0]) { pos.push(rx + side * a, y, z); nor.push(0, 1, 0); uv.push((a - from) / 8, s / 4); }
      }
      idx.push(n, n + 1, n + 3, n, n + 3, n + 2);
    };
    for (let s = f.s0; s < f.s0 + f.length; s += 2) {
      const seg = f.segmentAt(s + 1);
      if (!RIVER.has(seg.id)) continue;
      const kerb = f.half + 0.3, pave = f.half + seg.pavement;
      for (const side of [-1, 1]) if (seg.pavement) strip(s, s + 2, side, kerb, pave, kerb, 0.114);
      strip(s, s + 2, 1, pave + 0.02, 23.42, pave, -0.262);
    }
    if (!pos.length) return;
    const geo = f.own(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, calcada);
    mesh.receiveShadow = true;
    f.add(mesh, f.s0, 0, { y: 0 });
  };
  T.make('ferry', (b) => {
    // the orange river ferry, long axis along x
    b.hull(0, -0.5, 0, 26, 8, 2.4, 'paint#e86a1c', { sheer: 0.4, rim: 'paint#f4f2ea', deck: 'paint#d8d0c0', stern: 0.7 });
    b.box(-9, 1.2, -3, 7, 4.0, 3, 'paint#f4f2ea');
    for (const z of [-3.02, 3.02]) for (let x = -8; x <= 5.4; x += 1.5) b.box(x, 2.1, z - 0.02, x + 1.1, 3.2, z + 0.02, 'window');
    b.box(-1, 4.0, -2.2, 4, 5.8, 2.2, 'paint#f4f2ea').box(-0.8, 4.6, -2.22, 3.8, 5.4, 2.22, 'window');
    b.cyl(-4, 4.0, 0, 0.7, 0.6, 1.8, 'paint#2a2a2e', { seg: 12 });
  });
  T.make('pergola', (b) => {
    for (const x of [-4, 0, 4]) for (const z of [-1.4, 1.4]) b.cyl(x, -0.2, z, 0.14, 0.12, 2.9, 'stone#e8e0cc', { seg: 8 });
    for (const z of [-1.4, 1.4]) b.beam(V(-4.5, 2.75, z), V(4.5, 2.75, z), 0.16, 'wood#7a5636');
    for (let x = -4.4; x <= 4.4; x += 0.8) b.beam(V(x, 2.86, -1.8), V(x, 2.86, 1.8), 0.09, 'wood#8a6a48');
    b.box(-4.6, -0.3, -1.9, 4.6, 0.02, 1.9, 'paving#e8ddc8');
  });
  T.leaves('bouga', (s, rnd) => { for (let i = 0; i < 240; i++) { const x = (rnd() - 0.5) * 9.6, z = (rnd() - 0.5) * 3.8; card(s, i % 6 ? LEAF.bract : LEAF.broad, V(x, 3.0 + rnd() * 0.35 - (Math.abs(z) > 1.7 ? rnd() * 0.9 : 0), z), 0.85, 0.85, col(i % 6 ? ['#d8247c', '#ee4a94', '#b81a8a'][i % 3] : '#3c6424'), V(x, 2, 0), rnd() * 6, -1.2 + rnd(), rnd() * 6); } });
  T.make('azwall', (b) => {
    // a long wall with a blue-and-white tile panel: sails on the river, drawn in cobalt
    b.box(-6, -4, -0.4, 6, 2.6, 0, 'plaster#f4efe2').box(-6.2, 2.6, -0.5, 6.2, 2.85, 0.1, 'stone#e0d6c0');
    b.box(-4.6, 0.3, 0.01, 4.6, 2.35, 0.05, 'mosaic#e8eef8');
    b.box(-4.6, 0.3, 0.05, 4.6, 0.46, 0.07, 'mosaic#e8c040').box(-4.6, 2.19, 0.05, 4.6, 2.35, 0.07, 'mosaic#e8c040');
    for (let x = -4.2; x < 4.2; x += 0.5) b.box(x, 0.62 + 0.06 * Math.sin(x * 4), 0.055, x + 0.36, 0.69 + 0.06 * Math.sin(x * 4), 0.065, 'mosaic#1c4a9a').box(x + 0.2, 0.86 + 0.05 * Math.cos(x * 3), 0.055, x + 0.5, 0.9 + 0.05 * Math.cos(x * 3), 0.065, 'mosaic#3a6ac0');
    for (const [x, k] of [[-2.6, 1], [0.4, 0.75], [2.7, 0.9]]) {
      b.tri(V(x, 1.05, 0.07), V(x + 0.8 * k, 1.1, 0.07), V(x, 1.1 + 1.0 * k, 0.07), 'mosaic#1c4a9a'); b.tri(V(x - 0.08, 1.1, 0.07), V(x - 0.62 * k, 1.1, 0.07), V(x - 0.08, 1.0 + 0.85 * k, 0.07), 'mosaic#3a6ac0');
      b.box(x - 0.7 * k, 0.9, 0.055, x + 0.85 * k, 1.04, 0.07, 'mosaic#16386a');
    }
  });

  const smoke = new THREE.SpriteMaterial({ color: 0xdcd8d4, transparent: true, opacity: 0.22, depthWrite: false });
  {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    smoke.map = new THREE.CanvasTexture(c);
  }

  const TRAMWAY = new Set(['baixa', 'alfama']);
  const populate = (f) => {
    const half = f.half;
    along(f, (b, at) => {
      // heights here are measured from the road
      const Q = (s, d, dy = 0) => at(s, d, f.roadY(s) + dy);
      for (let s = f.s0; s < f.s0 + f.length; s += 2) {
        const seg = f.segmentAt(s), id = seg.id;
        // tram rails set in the roadway
        if (TRAMWAY.has(id)) for (const lane of [-1, 1]) for (const r of [-0.56, 0.56]) {
          const d = lane * 1.5 + r;
          b.quad(Q(s, d - 0.05, 0.03), Q(s, d + 0.05, 0.03), Q(s + 2, d + 0.05, 0.03), Q(s + 2, d - 0.05, 0.03), 'metal#9aa0a8');
        }
        // the quay: a stone coping, the wall down to the water, mooring bollards with lines to the boats
        if (RIVER.has(id)) {
          b.quad(Q(s, 23.4, -0.24), Q(s, 24.7, -0.24), Q(s + 2, 24.7, -0.24), Q(s + 2, 23.4, -0.24), 'stone#e0d6c0');
          b.quad(Q(s + 2, 24.7, -7), Q(s, 24.7, -7), Q(s, 24.7, -0.24), Q(s + 2, 24.7, -0.24), 'rubble#b8ac94', { double: true });
          if (s % 8 < 2 && f.free(s, 23.9, 0)) {
            const p = Q(s, 23.9, -0.25);
            b.lathe(p.x, p.y, p.z, [[0.2, 0], [0.14, 0.4], [0.24, 0.55], [0.08, 0.66]], 'metal#22282c', { seg: 8 });
          }
          // kerb bollards and the stone frames round the jacarandas
          const kerb = half + 0.5;
          if (s % 4 < 2 && f.free(s, kerb, 0)) { const p = Q(s + 1, kerb, 0.1); lxBollard(b, p.x, p.y, p.z); }
          if (s % 16 === 8 && f.free(s, 11, 1)) {
            const p = Q(s, 11, -0.24);
            for (const [x0, z0, x1, z1] of [[-0.95, -0.95, 0.95, -0.7], [-0.95, 0.7, 0.95, 0.95], [-0.95, -0.7, -0.7, 0.7], [0.7, -0.7, 0.95, 0.7]]) b.box(p.x + x0, p.y - 0.1, p.z + z0, p.x + x1, p.y + 0.09, p.z + z1, 'stone#cfc6b0');
            b.quad(V(p.x - 0.7, p.y + 0.04, p.z + 0.7), V(p.x + 0.7, p.y + 0.04, p.z + 0.7), V(p.x + 0.7, p.y + 0.04, p.z - 0.7), V(p.x - 0.7, p.y + 0.04, p.z - 0.7), 'rubble#6a5a48');
          }
        }
      }
    });
    paving(f);
    // the promenade's life: benches to the river, jacarandas, lamps along the water, kiosks, boats
    for (let s = Math.ceil(f.s0 / 2) * 2; s < f.s0 + f.length; s += 2) {
      const id = f.segmentAt(s).id;
      if (!RIVER.has(id)) continue;
      const y = f.roadY(s) - 0.27;
      if (s % 16 === 8 && f.free(s, 11, 1.5)) f.put('lx_jaca', s, 11, { y, rot: s * 0.7, scale: 0.86 + hash(s) * 0.24 });
      if (s % 16 === 0 && f.free(s, 20, 1)) f.put('lx_bench', s, 20, { y, face: 'road', rot: Math.PI });
      if (s % 26 === 6 && f.free(s, 22.2, 0.8)) f.put('lx_lamp', s, 22.2, { y });
      if (s % 116 === 62 && f.free(s, 15, 3.5)) {
        f.put('lx_kiosk', s, 15, { y, rot: -Math.PI / 2 });
        for (const [ds, dd] of [[-4.2, -1.2], [4.4, 1.0]]) { f.put('lx_cafe', s + ds, 15 + dd, { y: y + 0.02, rot: s + ds }); f.put('lx_umb', s + ds, 15 + dd, { y }); }
        f.reserve(s - 5.5, s + 5.5, 12, 18);
      }
      // painted boats and river skiffs lying along the wall
      if (s % 28 === 14 && f.free(s, 27, 0)) f.put(hash(s * 0.37) < 0.5 ? 'lx_varinoA' : 'lx_varinoB', s, 26.7 + hash(s) * 0.5, { y: 0, rot: f.heading(s) + Math.PI / 2 + (hash(s * 3) < 0.5 ? Math.PI : 0) });
      else if (s % 28 === 0 && hash(s * 1.3) < 0.6 && f.free(s, 26.4, 0)) f.put('lx_skiff', s, 26.4, { y: -0.05, rot: f.heading(s) + Math.PI / 2 + (hash(s) - 0.5) * 0.3 });
    }
    // the hill of houses behind the river front
    grid(f, 11, 4, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id !== 'belem' && id !== 'ponte' && id !== 'baixa') return;
      for (let row = 0; row < 9; row++) {
        const d = -(half + 38 + row * 14 + hash(i * 3.3 + row) * 7), q = s + (row % 2) * 5 + (hash(i * 4.9 + row) - 0.5) * 4;
        if (hash(i * 7.1 + row * 2.3) < (id === 'ponte' ? 0.42 : 0.7) && f.free(q, d, 5)) f.put(`lx_far${Math.abs(i + row) % 3}`, q, d, { face: 'road', color: LX_PASTEL[(hash(i + row * 5.7) * LX_PASTEL.length) | 0], rot: (hash(i * row + 1) - 0.5) * 0.4, sink: 0.5, scale: [1, 0.78 + hash(i * 2.9 + row * 7.7) * 0.42, 1] });
      }
    });
    // the Baixa: an unbroken Pombaline frontage beside the road, open where the river square is
    grid(f, 7.2, 6, (s, i) => {
      const seg = f.segmentAt(s);
      if (seg.id !== 'baixa') return;
      const d = -(half + seg.pavement + 9), v = (hash(i * 4.1) * 5) | 0, W = [6.4, 7.2, 6, 7.6, 6.8][v];
      if (f.free(s, d, 4)) f.put(`lx_h${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.15, scale: [7.25 / W, 0.96 + hash(i * 6.3) * 0.1, 1] });
    });
    grid(f, 6.9, 2, (s, i) => {
      const seg = f.segmentAt(s);
      if (seg.id === 'alfama' || seg.id === 'graca') {
        for (const side of [-1, 1]) {
          if (seg.id === 'graca' && side > 0) continue;
          const d = side * (half + seg.pavement + 4.0), v = (hash(i * 5.3 + side) * 5) | 0;
          const W = [6.4, 7.2, 6, 7.6, 6.8][v];
          if (f.free(s, d, 3.4)) f.put(`lx_h${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.15, scale: [7 / W, 0.93 + hash(i + side) * 0.16, 1] });
          const d2 = side * (half + seg.pavement + 12.5);
          if (f.free(s, d2, 3.4)) f.put(`lx_h${(v + 2) % 5}`, s + 3, d2, { face: 'road', y: side < 0 ? f.roadY(s) + 3 : f.groundY(s, d2) });
          for (let row = 0; row < 5; row++) {
            const d3 = side * (half + 26 + row * 14 + hash(i + row) * 4);
            if (hash(i * 9.1 + row * 4.7 + side) < 0.75 && f.free(s, d3, 5) && f.groundY(s, d3) > 1) f.put(`lx_far${Math.abs(i + row) % 3}`, s + (row % 2) * 3, d3, { face: 'road', color: LX_PASTEL[(hash(i * 2 + row * 5.7 + side) * LX_PASTEL.length) | 0], sink: 1 });
          }
        }
        if (i % 4 === 2) f.put('lx_lamp', s, -(half + 0.6), { y: f.roadY(s) });
      } else if (i % 3 === 0) f.put('lx_lamp', s, half + (seg.pavement ? 0.6 : 1.4), { y: f.roadY(s) - 0.1 });
    });
  };

  const put = (f, name, ds, d, o = {}) => f.put(name, f.at + ds, d, o);
  const floating = (f, list) => {
    const meshes = list.map(([name, ds, d, rot]) => f.add(new THREE.Mesh(P[name].geometry, P[name].material), f.at + ds, d, { y: 0, rot }));
    return { meshes, update: ({ t }) => meshes.forEach((m, i) => { m.position.y = 0.09 * Math.sin(t * 1.1 + i * 1.7); }) };
  };
  const events = {
    mosteiro(f) { put(f, 'lx_mosteiro', 30, -(f.half + 34), { face: 'road', y: f.roadY(f.at + 30) - 0.2 }); },
    torre(f) { put(f, 'lx_torre', 20, f.half + 52, { y: 0.4, rot: Math.PI / 2 + 0.25 }); },
    padrao(f) { put(f, 'lx_padrao', 14, f.half + 30, { y: f.roadY(f.at) - 0.2, rot: Math.PI / 2 }); },
    pasteis(f) {
      put(f, 'lx_shop0', 6, -(f.half + 7.6), { face: 'road', y: f.roadY(f.at + 6) - 0.15 });
      for (let i = 0; i < 4; i++) { put(f, 'lx_cafe', 1 + i * 3.4, -(f.half + 2.6), { y: f.roadY(f.at + 1 + i * 3.4) - 0.1, rot: i }); }
      for (const ds of [2.5, 9]) put(f, 'lx_umb', ds, -(f.half + 3.2), { y: f.roadY(f.at + ds) - 0.15 });
    },
    jacarandas(f) {
      for (let i = 0; i < 7; i++) for (const side of [-1, 1]) {
        const s = f.at + i * 9 + (side > 0 ? 4 : 0);
        f.put('lx_jaca', s, side * (f.half + 3.4), { y: f.roadY(s) - 0.2, rot: i * 2.3 + side, scale: 0.95 + (i % 3) * 0.08 });
      }
    },
    quiosque(f, p) {
      const side = p.side || 1;
      put(f, 'lx_kiosk', 4, side * (f.half + 6), { y: f.roadY(f.at + 4) - 0.15, rot: -side * Math.PI / 2 });
      put(f, 'lx_jaca', -4, side * (f.half + 7.5), { y: f.roadY(f.at) - 0.2 });
      put(f, 'lx_jaca', 12, side * (f.half + 8), { y: f.roadY(f.at) - 0.2, rot: 2 });
    },
    veleiros(f) {
      return floating(f, Array.from({ length: 8 }, (_, i) => [i % 3 === 1 ? 'lx_fragata' : 'lx_yacht', i * 19 + f.rnd() * 12, f.half + 48 + f.rnd() * 170, f.rnd() * 6]));
    },
    cacilheiro(f) {
      const h = floating(f, [['lx_ferry', 40, f.half + 120, 0.25]]);
      const m = h.meshes[0], x0 = m.position.x;
      return { update: ({ t }) => { m.position.x = x0 + ((t * 2.2) % 160) - 40; m.position.y = 0.08 * Math.sin(t); } };
    },
    ponte(f) {
      const y = 0;
      put(f, 'lx_ponte', 90, 0, { y, rot: f.heading(f.at + 90) });
    },
    cristo(f) { put(f, 'lx_cristo', 140, f.half + 760, { y: 30 }); f.build((b) => { b.box(-60, -34, -60, 60, 0, 60, 'leaf#5a6a44'); }, f.at + 140, f.half + 760, { y: 30 }); },
    docas(f) {
      for (let i = 0; i < 4; i++) {
        put(f, `lx_shop${[1, 2, 5, 1][i]}`, i * 8, -(f.half + 8), { face: 'road', y: f.roadY(f.at + i * 8) - 0.15 });
        put(f, 'lx_cafe', i * 8 + 2, f.half + 6, { y: f.roadY(f.at + i * 8) - 0.2 });
        put(f, 'lx_umb', i * 8 + 3, f.half + 7, { y: f.roadY(f.at + i * 8) - 0.2 });
      }
      return floating(f, Array.from({ length: 7 }, (_, i) => ['lx_yacht', i * 7, f.half + 31 + (i % 2) * 8, Math.PI / 2]));
    },
    praca(f) {
      // the arcades line three sides of the open square, the statue in its middle
      const y = f.roadY(f.at);
      for (let i = 0; i < 8; i++) if (i !== 3 && i !== 4) put(f, 'lx_arcade', i * 12.3, -(f.half + 34), { face: 'road', y });
      for (let k = 0; k < 2; k++) {
        put(f, 'lx_arcade', -8, -(f.half + 13 + k * 12.3), { rot: Math.PI + f.heading(f.at), y });
        put(f, 'lx_arcade', 94, -(f.half + 13 + k * 12.3), { rot: f.heading(f.at + 94), y });
      }
      put(f, 'lx_arco', 43, -(f.half + 37), { face: 'road', y });
      put(f, 'lx_statue', 43, -(f.half + 14), { rot: Math.PI / 2 + f.heading(f.at + 43), y: y - 0.1 });
      f.build((b) => { for (let i = 0; i < 40; i++) for (let k = 0; k < 10; k++) if ((i + k) % 2) b.quad(V(i * 2.2 - 44, 0, -k * 2.4), V(i * 2.2 - 41.8, 0, -k * 2.4), V(i * 2.2 - 41.8, 0, -k * 2.4 - 2.4), V(i * 2.2 - 44, 0, -k * 2.4 - 2.4), 'paving#c8b8a0', { double: true }); }, f.at + 43, -(f.half + 4), { face: 'road', y: y - 0.22 });
    },
    azulejos(f, p) {
      const side = p.side || 1;
      put(f, 'lx_azwall', 6, side * (f.half + 3.6), { face: 'road', y: f.roadY(f.at + 6) - 0.15 });
      put(f, 'lx_shop3', 18, side * (f.half + 7.4), { face: 'road', y: f.roadY(f.at + 18) - 0.15 });
    },
    festa(f) {
      const s = f.at + 4, y = f.roadY(s) - 0.05;
      for (const ds of [0, 30]) put(f, 'lx_garlands', ds, 0, { y: f.roadY(f.at + ds + 12) + 0.1, rot: f.heading(f.at + ds) });
      put(f, 'lx_festa', 10, f.half + 1.5, { face: 'road', y });
      put(f, 'lx_festa', 34, -(f.half + 1.5), { face: 'road', y: f.roadY(f.at + 34) - 0.05 });
      const puffs = Array.from({ length: 10 }, () => f.add(new THREE.Sprite(smoke), f.at + 10, f.half + 1.5, { y: y + 1.3 }));
      const base = puffs[0].position.clone();
      return { update: ({ t }) => puffs.forEach((m, i) => { const k = (t * 0.22 + i / 10) % 1; m.position.set(base.x - k * 1.2 + Math.sin(t * 2 + i) * 0.15, base.y + k * 3.4, base.z + k * 0.6); m.scale.setScalar(0.3 + k * 1.7); }) };
    },
    tasca(f, p) {
      const side = p.side || 1;
      put(f, `lx_shop${p.v ?? 1}`, 4, side * (f.half + 5.6), { face: 'road', y: f.roadY(f.at + 4) - 0.15 });
      put(f, 'lx_festa', 9, side * (f.half + 1.6), { face: 'road', y: f.roadY(f.at + 9) - 0.05 });
    },
    electrico(f, p) {
      // a yellow tram waiting at its stop
      const side = p.side || 1;
      put(f, 'lx_tram', 8, side * (f.half + 1.3), { y: f.roadY(f.at + 8) - 0.1, rot: f.heading(f.at + 8) + (side > 0 ? 0 : Math.PI) });
      put(f, 'lx_bench', 15, side * (f.half + 3), { face: 'road', y: f.roadY(f.at + 15) - 0.1 });
    },
    se(f) { put(f, 'lx_se', 20, -(f.half + 17), { rot: Math.PI / 2 - 0.45 + f.heading(f.at + 20), y: f.roadY(f.at + 20) - 0.2 }); },
    pantheon(f) { const d = f.half + 70; put(f, 'lx_pantheon', 60, d, { y: f.groundY(f.at + 60, d) + 9, face: 'road' }); },
    miradouro(f) {
      // the belvedere: tiled bench wall, bougainvillea overhead, the roofs falling to the river
      const y = f.roadY(f.at + 10) - 0.05;
      put(f, 'lx_pergola', 8, f.half + 4.4, { y, rot: Math.PI / 2 + f.heading(f.at + 8) });
      put(f, 'lx_bouga', 8, f.half + 4.4, { y, rot: Math.PI / 2 + f.heading(f.at + 8) });
      for (const ds of [-3, 24]) put(f, 'lx_azwall', ds, f.half + 8.6, { face: 'road', y: y - 1.4, scale: [0.9, 0.65, 1] });
      for (const ds of [5, 11]) put(f, 'lx_cafe', ds, f.half + 4.2, { y, rot: ds });
      f.build((b) => { b.box(-22, -12, -0.3, 22, 0.55, 0.3, 'plaster#f4efe2').box(-22, 0.55, -0.4, 22, 0.72, 0.4, 'stone#e0d6c0'); }, f.at + 12, f.half + 9.2, { y, face: 'road' });
      put(f, 'lx_jaca', 27, f.half + 5, { y: y - 0.2 });
    },
  };

  return {
    parts: P, populate, events,
    backdrop(b) {
      // the south bank across the broad river, and the hills of the city to the north
      b.range({ r0: 1150, r1: 1650, na: 900, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * Math.exp(-((b.angle(th, 10 * b.DEG) / 1.25) ** 2)) * (26 + 36 * Math.max(0, b.fbm(x / 260, z / 260) + 0.3)) },
        { rock: '#a89880', rock2: '#c4b498', veg: '#4a5e3c', vegLine: 55, vegAmt: 0.7, haze: 0.46, bump: 0.5, mist: 0.35 }, -18);
      b.range({ r0: 1700, r1: 2400, na: 720, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * (30 + 80 * Math.max(0, b.fbm(x / 500, z / 500) + 0.2)) * b.inland(-th + Math.PI) },
        { rock: '#8a8478', veg: '#4a5c46', vegLine: 200, vegAmt: 0.75, haze: 0.62, bump: 0.3 }, -24);
    },
  };
}

const LX_QUAY = { pave: ['paving', [1.2, 1.14, 1.02]], verge: ['paving', [1.15, 1.08, 0.94]], land: ['paving', [1.05, 0.98, 0.84]], shore: ['rock', [0.8, 0.75, 0.66]] };
// Belém and Alcântara: lawns between the riverside road and the houses, not one bare forecourt
const LX_PARK = { ...LX_QUAY, at: (s, d) => (d < -10 && d > -36 ? ['meadow', [0.86, 1.02, 0.62]] : null) };
const LX_STREET = { pave: ['paving', [1.18, 1.12, 1.0]], verge: ['paving', [1.1, 1.02, 0.88]], land: ['paving', [0.95, 0.86, 0.72]] };

const LISBOA = {
  id: 'pt-lisboa', country: 'Bồ Đào Nha', name: 'Lisboa · Sông Tejo', flag: '🇵🇹', continent: 'europe', leftHand: false,
  blurb: 'Cầu đỏ bên sông Tejo, quảng trường vàng, xe điện và hẻm gạch men Alfama',
  kind: ['city', 'river', 'coast', 'old-town'], season: 'summer',
  road: { lanes: 2, laneWidth: 3, shoulder: 0.2, surface: 'asphalt', bend: 0.6, height: LX_H, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#3a6a84', mix: 0.55, waves: 0.55 },
  times: { sunset: 5, day: 4, dawn: 2, night: 3 },
  weather: { clear: 8, overcast: 1.2, rain: 0.4, storm: 0.1, snow: 0, fog: 0.6 },
  air: { tint: '#e4d4c8', mix: 0.12, near: 260, far: 2000 },
  life: [],
  traffic: {
    density: 0.42,
    mix: { hatch: 3, sedan: 1.4, taxi: 1.2, suv: 0.8, van: 1, bus: 0.6, scooter: 1.6, moto: 0.8, bicycle: 0.8 },
    local: [{ id: 'electrico', part: 'lx_tram', kmh: 22, share: 0.08, reason: 'xe điện vàng của Lisboa' }],
  },
  people: { density: 0.55, dress: ['áo sơ mi trắng', 'váy hoa', 'khăn choàng fado đen', 'áo kẻ sọc ngư phủ', 'mũ phớt rơm'], activities: ['nướng cá mòi', 'ăn pastel de nata', 'uống bica ở quầy', 'chờ xe điện', 'nhảy múa lễ Santo António', 'phơi đồ', 'đàn guitarra', 'ngắm sông ở miradouro', 'câu cá bên bờ sông Tejo'] },
  signs: { style: 'vienna', lang: 'pt', name: 'ALFAMA', alt: 'Lisboa', board: { bg: '#ffffff', fg: '#111111' } },
  authentic: {
    mosteiro: 'Mặt tiền chạm trổ kiểu Manueline của tu viện Jerónimos ở Belém',
    torre: 'Tháp Belém bằng đá vôi trắng đứng giữa sông',
    padrao: 'Đài kỷ niệm các nhà hàng hải hình mũi thuyền',
    pasteis: 'Tiệm bánh trứng pastel de nata',
    jacarandas: 'Hoa phượng tím nở khắp Lisboa đầu hè',
    quiosque: 'Ki-ốt cà phê sắt xanh đặc trưng',
    veleiros: 'Thuyền buồm và thuyền gỗ đỏ trên sông Tejo',
    cacilheiro: 'Phà cam chở khách qua sông',
    ponte: 'Cầu treo đỏ 25 de Abril bắc qua sông',
    cristo: 'Tượng Cristo Rei bên bờ nam, nhìn từ xa',
    docas: 'Bến du thuyền với quán ăn ở khu Docas',
    praca: 'Praça do Comércio: dãy cuốn vàng, cổng Rua Augusta và tượng vua cưỡi ngựa',
    azulejos: 'Tranh gạch men azulejo xanh trắng',
    festa: 'Lễ Santo António: dây cờ giấy, cá mòi nướng và chậu húng manjerico',
    tasca: 'Quán tasca và nhà hát fado',
    electrico: 'Xe điện vàng cổ leo đồi',
    se: 'Nhà thờ chính toà Sé hai tháp như pháo đài',
    pantheon: 'Mái vòm trắng Panteão trên đồi Alfama',
    miradouro: 'Đài ngắm cảnh (miradouro) phủ hoa giấy',
    birds: 'Mòng biển sông Tejo',
  },
  route: {
    length: 5600, limit: 50,
    zones: [{ from: 0, limit: 50 }, { from: 2350, limit: 40 }, { from: 3400, limit: 30 }],
    blend: 90,
    segments: [
      { at: 0, id: 'belem', name: 'Belém', terrain: sides(lxCity, lxRiver), ground: LX_PARK, pavement: 2.6, kerb: '#e4dccc', anglers: 23.15,
        plants: [{ kind: 'palm', every: 16, jitter: 1, d: [15, 16], side: 'right', h: [6, 8] }, { kind: 'lx_jaca', every: 21, jitter: 3, d: [9, 12], side: 'left' }, { kind: 'broad', per100: 5, d: [14, 34], side: 'left', h: [6, 9] }, { kind: 'olive', per100: 3, d: [8, 20], side: 'right', h: [3, 5] }, { kind: 'broad', per100: 6, d: [80, 220], side: 'left', h: [6, 10] }] },
      { at: 1400, id: 'ponte', name: 'Dưới cầu 25 de Abril', terrain: sides(lxCity, lxRiver), ground: LX_PARK, pavement: 2.6, kerb: '#e4dccc', anglers: 23.15,
        plants: [{ kind: 'palm', every: 24, jitter: 2, d: [13, 14], side: 'right', h: [6, 8] }, { kind: 'broad', per100: 7, d: [10, 34], side: 'left', h: [6, 9] }, { kind: 'broad', per100: 8, d: [80, 220], side: 'left', h: [6, 10] }, { kind: 'pine', per100: 3, d: [70, 200], side: 'left', h: [8, 12] }] },
      { at: 2400, id: 'baixa', name: 'Baixa và quảng trường sông', terrain: sides(lxCity, lxRiver), ground: LX_QUAY, pavement: 3, kerb: '#e8e0d0', anglers: 23.15,
        plants: [{ kind: 'palm', every: 30, jitter: 2, d: [18, 19], side: 'right', h: [6, 8] }] },
      { at: 3300, id: 'alfama', name: 'Hẻm Alfama', terrain: sides(lxAlfL, lxAlfR), ground: LX_STREET, pavement: 1.7, kerb: '#d8d0c0',
        plants: [{ kind: 'broad', per100: 3, d: [40, 120], h: [5, 9] }, { kind: 'palm', per100: 0.8, d: [30, 80], h: [6, 9] }] },
      { at: 4700, id: 'graca', name: 'Đồi Graça', terrain: sides(lxAlfL, lxAlfR), ground: LX_STREET, pavement: 2, kerb: '#d8d0c0',
        plants: [{ kind: 'lx_jaca', every: 19, jitter: 3, d: [7, 8], side: 'right' }, { kind: 'pine', per100: 2, d: [30, 90], h: [8, 11] }, { kind: 'broad', per100: 3, d: [40, 110], h: [5, 9] }] },
    ],
    events: [
      { at: 80, span: 16, kind: 'pasteis', name: 'Tiệm pastel de nata', clear: [-14, -2] },
      { at: 250, span: 66, kind: 'mosteiro', name: 'Tu viện Jerónimos', clear: [-50, -10], lead: 900 },
      { at: 500, span: 40, kind: 'torre', name: 'Tháp Belém', clear: [8, 24], lead: 900 },
      { at: 680, span: 56, kind: 'jacarandas', name: 'Hàng phượng tím' },
      { at: 850, span: 30, kind: 'padrao', name: 'Đài các nhà hàng hải', clear: [14, 44], lead: 900 },
      { at: 1060, span: 14, kind: 'quiosque', name: 'Ki-ốt cà phê', params: { side: -1 }, clear: [-14, -3] },
      { at: 1200, span: 150, kind: 'veleiros', name: 'Thuyền trên sông', lead: 900, trail: 300 },
      { at: 1420, kind: 'cristo', name: 'Cristo Rei bên kia sông', lead: 1500, trail: 700 },
      { at: 1600, span: 20, kind: 'ponte', name: 'Cầu 25 de Abril', clear: [-42, 22], lead: 1400, trail: 600 },
      { at: 1880, span: 40, kind: 'docas', name: 'Bến du thuyền Docas', clear: [-16, 9] },
      { at: 2120, kind: 'birds', name: 'Đàn mòng biển', params: { species: 'gull', d: 40, count: 24, height: 14 } },
      { at: 2250, kind: 'cacilheiro', name: 'Phà qua sông', lead: 900, trail: 300 },
      { at: 2420, span: 14, kind: 'quiosque', name: 'Ki-ốt bên bến', params: { side: 1 }, clear: [3, 14] },
      { at: 2640, span: 96, kind: 'praca', name: 'Praça do Comércio', clear: [-70, -3], lead: 1000, trail: 250 },
      { at: 2900, span: 50, kind: 'jacarandas', name: 'Phố phượng tím' },
      { at: 3120, span: 14, kind: 'electrico', name: 'Trạm xe điện', params: { side: -1 }, clear: [-8, -2] },
      { at: 3330, span: 40, kind: 'se', name: 'Nhà thờ Sé', clear: [-40, -4], lead: 800 },
      { at: 3560, span: 40, kind: 'festa', name: 'Hội Santo António', clear: [-4, 4] },
      { at: 3760, span: 24, kind: 'azulejos', name: 'Tranh gạch azulejo', params: { side: -1 }, clear: [-14, -2] },
      { at: 3940, span: 14, kind: 'electrico', name: 'Xe điện số leo dốc', params: { side: 1 }, clear: [2, 8] },
      { at: 4100, span: 40, kind: 'festa', name: 'Đêm cá mòi nướng', clear: [-4, 4] },
      { at: 4300, span: 12, kind: 'tasca', name: 'Quán fado', params: { side: -1, v: 5 }, clear: [-12, -2] },
      { at: 4480, kind: 'pantheon', name: 'Mái vòm Panteão', clear: [50, 92], lead: 900, trail: 250 },
      { at: 4660, span: 40, kind: 'festa', name: 'Phố giăng cờ', clear: [-4, 4] },
      { at: 4860, span: 30, kind: 'miradouro', name: 'Miradouro Graça', clear: [2, 14] },
      { at: 5060, span: 24, kind: 'azulejos', name: 'Xưởng gạch men', params: { side: -1 }, clear: [-14, -2] },
      { at: 5240, span: 30, kind: 'miradouro', name: 'Đài ngắm hoàng hôn', clear: [2, 14] },
      { at: 5430, span: 14, kind: 'tasca', name: 'Quán petiscos', params: { side: -1, v: 1 }, clear: [-12, -2] },
    ],
  },
  init: lxInit,
};

/* =====================================================================================
   DALMACIJA in September: the Adriatic highway under white karst, islands lying on clear
   water, the salt pans and long wall of Ston, olive terraces, a stone fishing harbour and
   the walled city of red roofs seen from the road above.
   ===================================================================================== */
const DM_H = (s) => {
  const low = smooth(1100, 1400, s) * (1 - smooth(2200, 2500, s)) + smooth(2850, 3100, s) * (1 - smooth(3800, 4100, s));
  return lerp(19 + 3 * Math.sin(s / 210), 3, low) + 17 * smooth(3900, 4150, s) * (1 - 0.75 * smooth(4250, 4900, s));
};
const dmShore = (start, width) => (s, a, ry) => {
  const e = start + 4 * noise(s / 38, 3) + 2 * noise(s / 11, 6);
  if (a < e) return ry - 0.3;
  return lerp(ry - 0.3, -5, Math.pow(smooth(e, e + width, a), 0.75)) + 1.8 * fbm(s / 9, a / 6) * smooth(e, e + 6, a) * (1 - smooth(e + width - 8, e + width, a));
};
const dmKarst = (s, a, ry) => ry - 0.3 + smooth(8, 70, a) * 20 + smooth(70, 260, a) * 34 + (5 * fbm(s / 80, a / 55) + 1.6 * fbm(s / 19, a / 17)) * smooth(9, 30, a);
const dmPanL = (s, a, ry) => (a < 62 ? ry - 0.35 : ry - 0.35 - smooth(62, 70, a) * 9);
const dmPanR = (s, a, ry) => ry - 0.35 + smooth(34, 150, a) * (30 + 14 * fbm(s / 160, 1)) + 4 * fbm(s / 70, a / 50) * smooth(40, 70, a);
const dmGroveL = (s, a, ry) => ry - 0.35 - smooth(12, 140, a) * (ry + 6) + 2 * fbm(s / 60, a / 40) * smooth(10, 30, a);
const dmGroveR = (s, a, ry) => ry - 0.35 + smooth(10, 180, a) * 34 + 3 * fbm(s / 60, a / 45) * smooth(10, 30, a);
const dmQuay = (s, a, ry) => (a < 21 ? ry - 0.3 : a < 21.6 ? lerp(ry - 0.3, -6, (a - 21) / 0.6) : -6);
const dmBack = (s, a, ry) => ry - 0.3 + smooth(30, 200, a) * 48 + 5 * fbm(s / 90, a / 70) * smooth(36, 70, a);
const DM_ROOF = ['tile#c8603a', 'tile#d47848', 'tile#b85432', 'tile#dc8c54'];
const DM_STONE = ['rubble#e0d4ba', 'stone#e8dcc2', 'rubble#d8c8a8', 'plaster#efe0c0'];

// a konoba / dwelling of squared limestone with green shutters and a red roof
function dmHouse(b, soup, rnd, v, sign) {
  const W = [7, 8.4, 6.2, 7.6][v], wall = DM_STONE[v];
  house(b, rnd, { w: W, d: 7.2, floors: [3, 2, 3, 2][v], fh: 2.9, wall, win: `shutters#${['3a6a4a', '2f5a44', '4a7a8a', '5a6a3a'][v]}`, frame: 'stone#f2ead8', trim: 'stone#e4d8bc', roof: 'tile', roofMat: DM_ROOF[v], rise: 1.4, bays: v === 2 ? 2 : 3, door: v % 2, doorFill: 'door#3a5a44', sign, plinth: 'rubble#b8ac94' });
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.5);
    pot(b, x, 4.0, { r: 0.28, h: 0.46, mat: 'tile#c87850' });
    mass(soup, rnd, { x, y: 0.82, z: 4.0, rx: 0.34, ry: 0.36, rz: 0.34, n: 9, size: 0.42, cell: s > 0 ? LEAF.flower : LEAF.herb, colours: s > 0 ? ['#e8303a'] : ['#4a7a30'] });
  }
  if (v % 2 === 0) {
    // vine pergola over the door
    for (const x of [-W / 2 + 0.3, W / 2 - 0.3]) b.beam(V(x, 0, 5.4), V(x, 2.7, 5.4), 0.1, 'wood#7a5a3a');
    b.beam(V(-W / 2, 2.72, 5.4), V(W / 2, 2.72, 5.4), 0.1, 'wood#7a5a3a');
    for (let x = -W / 2 + 0.4; x < W / 2; x += 0.9) b.beam(V(x, 2.76, 3.6), V(x, 2.76, 5.5), 0.07, 'wood#8a6a48');
    for (let i = 0; i < 60; i++) card(soup, LEAF.vine, V((rnd() - 0.5) * W, 2.85 + rnd() * 0.3, 3.8 + rnd() * 1.8), 0.75, 0.75, col(i % 2 ? '#5c8a2a' : '#74a036'), V(0, 1, 4.6), rnd() * 6, -1.3 + rnd() * 0.6, rnd() * 6);
  }
}
// the bell tower with a pointed stone cap that marks every Dalmatian village
function dmBell(b, h = 16) {
  const w = 'stone#e6dac0', t = 'stone#f4ecd8', dk = 'paint#3a3028';
  b.box(-2, -3, -2, 2, h, 2, w);
  for (const y of [h * 0.42, h * 0.72, h]) b.box(-2.2, y, -2.2, 2.2, y + 0.28, 2.2, t);
  for (const ry of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) b.at(0, 0, 0, ry, () => {
    b.box(-0.55, h * 0.76, 1.99, 0.55, h * 0.76 + 2.0, 2.07, dk).cyl(0, h * 0.76 + 2.0, 2.03, 0.55, 0.02, 0.55, dk, { seg: 8 });
    b.box(-0.28, h * 0.48, 1.99, 0.28, h * 0.48 + 1.1, 2.06, dk);
  });
  b.cyl(0, h + 0.28, 0, 1.7, 1.6, 2, w, { seg: 8 });
  b.lathe(0, h + 2.28, 0, [[1.9, 0], [1.0, 1.6], [0.06, 3.4]], t, { seg: 8, flat: true });
  b.beam(V(0, h + 5.6, 0), V(0, h + 6.7, 0), 0.08, 'metal#3a3a3a').beam(V(-0.35, h + 6.3, 0), V(0.35, h + 6.3, 0), 0.08, 'metal#3a3a3a');
}
function dmChurch(b) {
  const w = 'stone#e6dac0', t = 'stone#f4ecd8';
  b.box(-5, -4, -8, 5, 0.3, 5, 'rubble#c4b498');
  b.box(-4, 0.3, -7, 4, 6.5, 4, w);
  b.at(0, 0, -1.5, Math.PI / 2, () => b.gable(0, 6.5, 0, 11, 8, 2.2, DM_ROOF[0], { over: 0.25, wall: w }));
  b.tri(V(-4, 6.5, 4.02), V(4, 6.5, 4.02), V(0, 8.7, 4.02), w);
  b.opening(-0.9, 0.3, 0.9, 3.2, 4.06, 'door#5a3c28', { wall: w, frame: t, depth: 0.05, sill: false });
  b.cyl(0, 5.7, 4.02, 0.75, 0.75, 0.08, 'archwindow', { seg: 16 });
  for (let k = 0; k < 18; k++) { const a = (k / 18) * TAU, c = ((k + 1) / 18) * TAU; b.beam(V(Math.cos(a) * 0.85, 5.7 + Math.sin(a) * 0.85, 4.1), V(Math.cos(c) * 0.85, 5.7 + Math.sin(c) * 0.85, 4.1), 0.18, t); }
  b.at(6.6, 0, 1, 0, () => dmBell(b, 13));
}
function dmChapel(b) {
  const w = 'rubble#e2d6bc';
  b.box(-2.3, -3, -3.2, 2.3, 3.4, 2.2, w);
  b.at(0, 0, -0.5, Math.PI / 2, () => b.gable(0, 3.4, 0, 5.4, 4.6, 1.3, DM_ROOF[1], { over: 0.2, wall: w }));
  b.opening(-0.6, 0, 0.6, 2.1, 2.24, 'door#4a5a3a', { wall: w, frame: 'stone#f2ead8', depth: 0.05, sill: false });
  b.box(-0.8, 4.4, 2.0, -0.45, 6.0, 2.3, w).box(0.45, 4.4, 2.0, 0.8, 6.0, 2.3, w).box(-0.95, 6.0, 1.95, 0.95, 6.25, 2.35, 'stone#f2ead8');
  b.tri(V(-0.95, 6.25, 2.3), V(0.95, 6.25, 2.3), V(0, 6.9, 2.3), w);
  b.lathe(0, 4.9, 2.15, [[0.34, 0], [0.26, 0.18], [0.17, 0.5], [0.02, 0.6]], 'metal#7a6a3a', { seg: 9 });
  b.box(-0.4, 3.0, 2.22, 0.4, 3.02, 2.3, 'paint#3a3028');
}
function lighthouse(b) {
  const w = 'plaster#f4f0e4', t = 'stone#e0d6c0';
  b.box(-5, -8, -4, 5, 0.3, 4, t);
  b.box(-4, 0.3, -3, 4, 3.8, 3, 'stone#e8dcc4');
  b.gable(0, 3.8, 0, 8, 6, 1.4, DM_ROOF[0], { over: 0.3, wall: 'stone#e8dcc4' });
  for (const x of [-2.6, 2.6]) b.box(x - 0.5, 1.1, 3.0, x + 0.5, 2.6, 3.06, 'window');
  b.box(-0.6, 0.3, 3.0, 0.6, 2.5, 3.07, 'door#3a5a44');
  b.cyl(0, 3.8, -1, 1.7, 1.35, 9, w, { seg: 16 });
  b.cyl(0, 12.8, -1, 2.0, 2.0, 0.35, t, { seg: 16 });
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.beam(V(Math.sin(a) * 1.9, 13.1, -1 + Math.cos(a) * 1.9), V(Math.sin(a) * 1.9, 14.0, -1 + Math.cos(a) * 1.9), 0.05, 'metal#2a2e32'); }
  b.cyl(0, 13.15, -1, 1.05, 1.05, 1.5, { l: 'window', c: '#ffe8a0', glow: 2 }, { seg: 10 });
  b.dome(0, 14.65, -1, 1.3, 'metal#3a4a52', { seg: 14, steps: 5 }).cyl(0, 15.9, -1, 0.1, 0.05, 0.8, 'metal#2a2e32', { seg: 6 });
}
// shallow salt pans in their stone dykes with heaps of white salt and a wooden rake
function saltPan(b, rnd, v) {
  b.box(-6, -0.5, -4.5, 6, -0.12, 4.5, 'soil#8a7a6a');
  b.quad(V(-5.7, -0.08, 4.2), V(5.7, -0.08, 4.2), V(5.7, -0.08, -4.2), V(-5.7, -0.08, -4.2), ['glass#c09a90', 'glass#93a6a4', 'glass#b4ac9c'][v]);
  for (const [x0, z0, x1, z1] of [[-6.2, -4.8, 6.2, -4.3], [-6.2, 4.3, 6.2, 4.8], [-6.2, -4.3, -5.7, 4.3], [5.7, -4.3, 6.2, 4.3]]) b.box(x0, -0.5, z0, x1, 0.14, z1, 'rubble#b8aa90');
  // a plank sluice and, on one pan in three, salt raked into low uneven heaps along a dyke
  b.box(-0.5, -0.1, 4.3, 0.5, 0.2, 4.8, 'wood#7a5c3c');
  if (v !== 2) return;
  for (let i = 0; i < 5; i++) {
    const x = -4.4 + i * 1.5 + rnd() * 1.2, z = -3.3 + rnd() * 0.8, r = 0.35 + rnd() * 0.5, h = r * (0.35 + rnd() * 0.3);
    b.lathe(x, -0.1, z, [[r, 0], [r * 0.72, h * 0.6], [r * 0.3, h * 0.95], [0.02, h]], 'plaster#eeeae2', { seg: 7, flat: true });
  }
  b.beam(V(2, 0.1, 3.4), V(4.6, 0.5, 3.9), 0.06, 'wood#8a6a44').box(1.7, -0.02, 3.0, 2.3, 0.14, 3.8, 'wood#8a6a44');
}
// the old city on its rock: a ring of huge walls, round bastions, and red roofs packed inside
function oldCity(b, rnd) {
  const wall = 'rubble#dccfb0', cap = 'stone#ece2c8';
  const ring = [[-78, -40], [-40, -66], [8, -70], [52, -58], [82, -28], [86, 14], [62, 46], [20, 60], [-28, 54], [-68, 30], [-86, -6]];
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i], [x1, z1] = ring[(i + 1) % ring.length];
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, a, () => {
      b.box(-len / 2, -6, -2.2, len / 2, 15, 2.2, wall);
      b.box(-len / 2, 15, -2.4, len / 2, 15.5, 2.4, cap);
      for (let x = -len / 2 + 1.2; x < len / 2 - 0.5; x += 2.6) for (const z of [-2.1, 2.1]) b.box(x - 0.75, 15.5, z - 0.35, x + 0.75, 16.6, z + 0.35, wall);
    });
    const big = i % 3 === 0, r = big ? 9 : 5.5, h = big ? 23 : 18.5;
    b.cyl(x0, -6, z0, r * 1.14, r, h + 6, wall, { seg: 18 });
    b.cyl(x0, h, z0, r + 0.5, r + 0.5, 0.6, cap, { seg: 18 });
    for (let k = 0; k < 14; k++) { const t = (k / 14) * TAU; b.at(x0 + Math.sin(t) * (r + 0.1), h + 0.6, z0 + Math.cos(t) * (r + 0.1), t, () => b.box(-0.9, 0, -0.4, 0.9, 1.3, 0.4, wall)); }
  }
  // streets of houses; one broad straight street left open through the middle
  for (let z = -52; z <= 44; z += 8.6) {
    if (Math.abs(z - 2) < 7) continue;
    for (let x = -70; x <= 70; x += 7.6) {
      if ((x / 80) ** 2 + ((z + 6) / 58) ** 2 > 0.86) continue;
      if (Math.abs(x - 18) < 11 && Math.abs(z + 24) < 10) continue;
      const w = 6.4 + rnd() * 1.6, h = 10 + rnd() * 6, d = 6.6, m = DM_STONE[(rnd() * 4) | 0], roof = DM_ROOF[(rnd() * 4) | 0];
      const xx = x + (rnd() - 0.5), zz = z + (rnd() - 0.5);
      b.box(xx - w / 2, -2, zz - d / 2, xx + w / 2, h, zz + d / 2, m, { top: false });
      b.gable(xx, h, zz, w, d, 2.2, roof, { over: 0.15, wall: m, ridge: false });
      for (let k = 0; k < 2; k++) for (const y of [h - 2.6, h - 5.6]) b.quad(V(xx - w / 4 + (k * w) / 2 - 0.5, y, zz + d / 2 + 0.03), V(xx - w / 4 + (k * w) / 2 + 0.5, y, zz + d / 2 + 0.03), V(xx - w / 4 + (k * w) / 2 + 0.5, y + 1.6, zz + d / 2 + 0.03), V(xx - w / 4 + (k * w) / 2 - 0.5, y + 1.6, zz + d / 2 + 0.03), 'window');
    }
  }
  b.box(-70, -2, -4, 70, 4, 8, 'paving#f0e6d0');
  // the cathedral dome and two bell towers over the roofs
  b.box(8, -2, -34, 30, 18, -15, 'stone#e8dcc2');
  b.gable(19, 18, -24.5, 22, 19, 4, DM_ROOF[2], { over: 0.2, wall: 'stone#e8dcc2' });
  b.cyl(19, 18, -24.5, 6, 6, 9, 'stone#e8dcc2', { seg: 16 }).dome(19, 27, -24.5, 6.4, 'stone#c8c0b0', { seg: 20, steps: 7, h: 7 });
  b.cyl(19, 34, -24.5, 1.4, 1.2, 2.4, 'stone#e8dcc2', { seg: 8 }).dome(19, 36.4, -24.5, 1.4, 'stone#c8c0b0', { seg: 8, steps: 3 });
  b.at(52, 0, 2, 0, () => dmBell(b, 26));
  b.at(-52, 0, 2, 0, () => dmBell(b, 20));
}
// a fortress standing alone on a sea rock beside the city
function fortress(b) {
  const w = 'rubble#d4c6a6', cap = 'stone#e8dec4';
  const pts = [[-16, -9], [14, -13], [20, 4], [4, 13], [-18, 8]];
  for (let i = 0; i < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
    b.at((x0 + x1) / 2, 0, (z0 + z1) / 2, a, () => {
      b.box(-len / 2 - 0.8, -6, -1.6, len / 2 + 0.8, 17, 1.6, w);
      b.box(-len / 2 - 0.8, 12.4, -1.95, len / 2 + 0.8, 13, 1.95, cap);
      for (let x = -len / 2 + 1; x < len / 2; x += 2.4) b.box(x - 0.6, 17, -1.6, x + 0.6, 18.3, 1.6, w);
      for (let x = -len / 2 + 3; x < len / 2 - 2; x += 5) b.box(x - 0.4, 8, -1.66, x + 0.4, 10, 1.66, 'paint#2a2418');
    });
  }
  b.box(-6, 0, -5, 6, 23, 4, w).box(-6.4, 23, -5.4, 6.4, 23.7, 4.4, cap);
}
// a stretch of the Ston wall: it climbs whatever ground it is given
function stonWall(f, pts) {
  const base = f.roadX(f.at);
  f.build((b) => {
    const Q = ([s, d], dy) => V(f.roadX(s) + d - base, f.groundY(s, d) + dy, -(s - f.at));
    for (let k = 0; k < pts.length - 1; k++) {
      const [s0, d0] = pts[k], [s1, d1] = pts[k + 1], n = Math.ceil(Math.hypot(s1 - s0, d1 - d0) / 3.2);
      for (let i = 0; i < n; i++) {
        const a = [lerp(s0, s1, i / n), lerp(d0, d1, i / n)], c = [lerp(s0, s1, (i + 1) / n), lerp(d0, d1, (i + 1) / n)];
        const len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, ns = (-(c[1] - a[1]) / len) * 1.0, nd = ((c[0] - a[0]) / len) * 1.0;
        const L = [a[0] + ns, a[1] + nd], L2 = [c[0] + ns, c[1] + nd], R = [a[0] - ns, a[1] - nd], R2 = [c[0] - ns, c[1] - nd];
        b.quad(Q(L, -1.5), Q(L2, -1.5), Q(L2, 4), Q(L, 4), 'rubble#dccfb2', { double: true });
        b.quad(Q(R, -1.5), Q(R2, -1.5), Q(R2, 4), Q(R, 4), 'rubble#dccfb2', { double: true });
        b.quad(Q(L, 4), Q(L2, 4), Q(R2, 4), Q(R, 4), 'stone#e8ddc0', { double: true });
        if (i % 2 === 0) for (const [p, q] of [[L, L2], [R, R2]]) {
          const m = [lerp(p[0], q[0], 0.6), lerp(p[1], q[1], 0.6)];
          b.quad(Q(p, 4), Q(m, 4), Q(m, 5), Q(p, 5), 'rubble#dccfb2', { double: true });
        }
      }
      const t = Q(pts[k], 0);
      b.cyl(t.x, t.y - 2, t.z, 3.1, 2.8, 9.4, 'rubble#d8caac', { seg: 12 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; b.box(t.x + Math.sin(a) * 2.7 - 0.45, t.y + 7.4, t.z + Math.cos(a) * 2.7 - 0.45, t.x + Math.sin(a) * 2.7 + 0.45, t.y + 8.4, t.z + Math.cos(a) * 2.7 + 0.45, 'rubble#d8caac'); }
    }
  }, f.at, 0, { y: 0 });
}
function kayak(b, c) {
  b.hull(0, -0.05, 0, 3.6, 0.8, 0.28, `paint${c}`, { sheer: 0.14, deck: `paint${c}`, stern: 0.3 });
  b.box(-0.3, 0.2, -0.2, 0.3, 0.3, 0.2, 'paint#1c1c1e');
  b.beam(V(-0.5, 0.5, -1.2), V(0.6, 0.42, 1.2), 0.05, 'metal#c8ccd0');
  for (const s of [-1, 1]) b.box(0.05 + s * 0.55 - 0.13, 0.42, s * 1.2 - 0.22, 0.05 + s * 0.55 + 0.13, 0.46, s * 1.2 + 0.22, 'paint#f4f2ea');
}

async function dmInit(assets, kit) {
  await prewarm(kit, [['donkey', {}, 0], ['donkey', {}, 3]]);
  const T = toolbox(assets, kit, 606, 'dm');
  const P = T.parts;
  const boardIt = board(kit, { bg: '#f4ecd6', fg: '#1c3a5a' });
  const signs = {
    kon: boardIt('KONOBA', { bg: '#5a2a1c', fg: '#f4e8c8', w: 2 }), pek: boardIt('PEKARA', { w: 1.9 }),
    ulje: boardIt('MASLINOVO ULJE · VINO', { bg: '#3a4a24', fg: '#f4ecd0', w: 3 }), sla: boardIt('SLADOLED', { bg: '#f8f4e8', fg: '#c83a5a', w: 2 }),
    sol: boardIt('SOL IZ STONA', { w: 2.4 }), lav: boardIt('LAVANDA · SMOKVE · MED', { bg: '#f4ecd6', fg: '#4a2a6a', w: 3 }),
  };
  [signs.kon, signs.pek, signs.sla, signs.kon].forEach((sg, v) => T.green(`shop${v}`, (b, s) => dmHouse(b, s, kit.rng(140 + v), v, sg)));
  [0, 1, 2, 3].forEach((v) => T.green(`h${v}`, (b, s) => dmHouse(b, s, kit.rng(150 + v), v, null)));
  for (let v = 0; v < 3; v++) T.make(`far${v}`, (b) => farHouse(b, kit.rng(160 + v), { w: [8, 10, 7][v], d: 7, floors: [2, 3, 3][v], fh: 2.8, wall: DM_STONE[v], roof: 'tile', roofMat: DM_ROOF[v] }));
  T.make('church', dmChurch);
  T.make('chapel', dmChapel);
  T.make('light', lighthouse);
  for (let v = 0; v < 3; v++) T.make(`pan${v}`, (b) => saltPan(b, kit.rng(161 + v), v));
  T.make('city', (b) => oldCity(b, kit.rng(162)), 0);
  T.make('fort', fortress);
  // weathered limestone breaking out of the ground: a knot of pitted, grained blocks, not one sheet
  for (let i = 0; i < 3; i++) T.make(`crag${i}`, (b) => {
    const rnd = kit.rng(170 + i);
    for (let k = 0; k < 9; k++) {
      const big = k < 2, a = k * 2.4 + rnd(), out = big ? k * 0.9 : 1 + rnd() * 2.4, q = big ? 0.9 + rnd() * 0.35 + i * 0.15 : 0.28 + rnd() * 0.5;
      limestone(b, rnd, Math.cos(a) * out, q * 0.2, Math.sin(a) * out * 0.8, q * (0.85 + rnd() * 0.5), q * (0.65 + rnd() * 0.45), q * (0.75 + rnd() * 0.4), big ? 3 : 2);
    }
  });
  T.stone('isle', (s, rnd) => { crag(s, rnd, 0, -9, 0, 34, 20, 30, '#cfc4a8', { rough: 0.24 }); crag(s, rnd, 14, -10, -14, 20, 17, 18, '#bcb096', { rough: 0.3 }); });
  T.leaves('rosemary', (s, rnd) => mass(s, rnd, { y: 0.35, rx: 0.75, ry: 0.45, rz: 0.75, n: 13, size: 0.6, cell: LEAF.needle, colours: ['#5c7448', '#728a5c'] }));
  T.leaves('oleander', (s, rnd) => { mass(s, rnd, { y: 1.0, rx: 1.0, ry: 0.95, rz: 1.0, n: 14, size: 1.0, cell: LEAF.broad, colours: ['#46682e'] }); mass(s, rnd, { y: 1.45, rx: 0.95, ry: 0.65, rz: 0.95, n: 12, size: 0.62, cell: LEAF.flower, colours: ['#f27aa8', '#fbe4ec'] }); });
  T.make('agave', (b) => agave(b, kit.rng(163)));
  T.make('yacht', (b) => sailboat(b, { len: 11 }));
  T.make('yacht2', (b) => sailboat(b, { len: 8, hull: '#1c3a5a', band: '#f4f2ec' }));
  T.make('barka', (b) => gozzo(b, { hull: '#f4f2ea', band: '#2a6aa8', len: 6 }));
  T.make('barka2', (b) => gozzo(b, { hull: '#f4f2ea', band: '#b83a2a', len: 5.2, awning: '#e8e0cc' }));
  T.make('kayak', (b) => kayak(b, '#f26a1c'), 0);
  T.make('kayak2', (b) => kayak(b, '#f4c81c'), 0);
  T.make('ferry', (b) => {
    b.hull(0, -0.6, 0, 34, 10, 3.2, 'paint#f4f4ee', { sheer: 0.5, rim: 'paint#1c3a7a', deck: 'paint#d8d0c0', stern: 0.8 });
    b.box(-12, 2.4, -4, 9, 6, 4, 'paint#f4f4ee');
    for (const z of [-4.02, 4.02]) for (let x = -11; x <= 7.4; x += 1.6) b.box(x, 3.6, z - 0.02, x + 1.15, 4.8, z + 0.02, 'window');
    b.box(-2, 6, -3, 6, 8.2, 3, 'paint#f4f4ee').box(-1.8, 6.8, -3.02, 5.8, 7.7, 3.02, 'window');
    b.cyl(-7, 6, 0, 1.1, 0.9, 2.6, 'paint#1c3a7a', { seg: 12 });
  });
  T.green('stall', (b, s) => {
    const rnd = kit.rng(164);
    stall(b, rnd, { goods: ['#6a3a6a', '#7a4a7a', '#5a6a2a'], cloth: '#b83a2a', sign: signs.lav, size: 0.065 });
    for (let i = 0; i < 8; i++) b.lathe(-1.1 + i * 0.22, 0.92, 0.35, [[0.06, 0], [0.07, 0.18], [0.02, 0.24], [0.022, 0.31]], i % 2 ? 'glass#6a7a1c' : 'glass#8a6a1c', { seg: 9 });
    for (const x of [-1.9, 1.9]) { b.cyl(x, 0, 0.3, 0.3, 0.36, 0.5, 'thatch#c8a060', { seg: 12 }); for (let i = 0; i < 12; i++) card(s, LEAF.lavender, V(x + (rnd() - 0.5) * 0.4, 0.78 + rnd() * 0.15, 0.3 + (rnd() - 0.5) * 0.4), 0.5, 0.62, col('#f0e4ff'), V(x, 0, 0.3), rnd() * 6, (rnd() - 0.5) * 0.6, (rnd() - 0.5) * 0.6); }
  });
  T.make('solstall', (b) => {
    stall(b, kit.rng(165), { goods: ['#f4f2ea'], cloth: '#2a5a8a', sign: signs.sol, size: 0.01 });
    for (let i = 0; i < 12; i++) b.lathe(-1.0 + (i % 6) * 0.4, 0.9, -0.1 + Math.floor(i / 6) * 0.35, [[0.13, 0], [0.15, 0.12], [0.07, 0.2], [0.09, 0.25]], 'fabric#e8e0c8', { seg: 9 });
  });
  T.make('press', (b) => {
    b.sign(signs.ulje, 0, 2.3, -0.3, { width: 3 });
    for (const x of [-1.4, 1.4]) b.beam(V(x, 0, -0.34), V(x, 2.1, -0.34), 0.09, 'wood#6a4a30');
    b.box(-1.5, 0.75, -0.3, 1.5, 0.85, 0.5, 'wood#8a6038');
    for (let i = 0; i < 9; i++) b.lathe(-1.2 + i * 0.3, 0.85, 0.1, [[0.07, 0], [0.08, 0.22], [0.025, 0.3], [0.028, 0.4]], i % 3 ? 'glass#6a7a1c' : 'glass#3a1a1c', { seg: 9 });
    for (const x of [-2.4, 2.4]) b.lathe(x, 0, 0.2, [[0.22, 0], [0.5, 0.5], [0.42, 0.95], [0.2, 1.14], [0.26, 1.22]], 'tile#c47448', { seg: 12 });
    barrel(b, 3.4, 0, 0.1);
  });
  T.make('bench', (b) => bench(b, 0, 0));
  T.make('cafe', (b) => bistro(b, 0, 0, { cloth: '#f4f0e4', chair: 'wood#2a5a8a' }));
  T.make('umb', (b) => parasol(b, 0, 0, '#f4efe2', { r: 1.5, h: 2.4 }));
  T.make('lamp', (b) => lantern(b, 0, 0, { h: 3.4, mat: 'metal#20262a' }));
  T.make('donkey', (b) => donkey(b, kit.rng(166), { cloth: '#8a2a20' }));

  const populate = (f) => {
    const half = f.half;
    along(f, (b, at) => {
      const Q = (s, d, dy = 0) => at(s, d, f.roadY(s) + dy);
      // white kerb stones above the sea
      for (let s = f.s0; s < f.s0 + f.length; s += 2.4) {
        const id = f.segmentAt(s).id;
        if ((id === 'magistrala' || id === 'grad') && f.free(s, -(half + 0.9), 0)) {
          const x = -(half + 0.9) + (hash(s * 1.7) - 0.5) * 0.14, L = 0.85 + hash(s * 3.1) * 0.5, H = 0.32 + hash(s * 5.3) * 0.16, t = (hash(s * 7.7) - 0.5) * 0.1, m = hash(s) < 0.5 ? 'rubble#e8e0cc' : 'stone#ded6c0';
          b.quad(Q(s, x + 0.2, -0.3), Q(s + L, x + 0.2 + t, -0.3), Q(s + L, x + 0.15 + t, H), Q(s, x + 0.15, H + 0.04), m, { double: true });
          b.quad(Q(s, x - 0.2, -0.3), Q(s + L, x - 0.2 + t, -0.3), Q(s + L, x - 0.15 + t, H), Q(s, x - 0.15, H + 0.04), m, { double: true });
          b.quad(Q(s, x - 0.15, H + 0.04), Q(s, x + 0.15, H + 0.04), Q(s + L, x + 0.15 + t, H), Q(s + L, x - 0.15 + t, H), 'stone#f2ecdc', { double: true });
          b.quad(Q(s, x - 0.2, -0.3), Q(s, x + 0.2, -0.3), Q(s, x + 0.15, H + 0.04), Q(s, x - 0.15, H + 0.04), m, { double: true });
          b.quad(Q(s + L, x - 0.2 + t, -0.3), Q(s + L, x + 0.2 + t, -0.3), Q(s + L, x + 0.15 + t, H), Q(s + L, x - 0.15 + t, H), m, { double: true });
        }
        if (id === 'luka') {
          b.quad(Q(s, -20.4, -0.24), Q(s + 2.4, -20.4, -0.24), Q(s + 2.4, -21.7, -0.24), Q(s, -21.7, -0.24), 'stone#e8e0ca', { double: true });
          b.quad(Q(s, -21.7, -7), Q(s + 2.4, -21.7, -7), Q(s + 2.4, -21.7, -0.24), Q(s, -21.7, -0.24), 'rubble#c4b89c', { double: true });
        }
      }
      // drystone walls
      for (const side of [-1, 1]) wallRun(b, at, f, { d: side * (half + 2.0), y0: -0.8, y1: 0.75, t: 0.55, mat: 'rubble#d4cab2', cap: 'rubble#e2dac6', when: (s) => { const id = f.segmentAt(s).id; return id === 'maslinik' && noise(s / 37, side * 4) > 0.3 && f.free(s, side * (half + 2), 0); } });
      // and across the olive terraces
      for (let k = 0; k < 4; k++) for (const side of [-1, 1]) {
        const d = side * (half + 12 + k * 10);
        for (let s = f.s0; s < f.s0 + f.length; s += 4) if (f.segmentAt(s).id === 'maslinik' && noise(s / 45, k + side) > 0.34) {
          const y0 = f.groundY(s, d), y1 = f.groundY(s + 4, d);
          b.quad(at(s, d, y0 - 0.6), at(s + 4, d, y1 - 0.6), at(s + 4, d, y1 + 0.85), at(s, d, y0 + 0.85), 'rubble#d4cab2', { double: true });
          b.quad(at(s, d - 0.25, y0 + 0.85), at(s + 4, d - 0.25, y1 + 0.85), at(s + 4, d + 0.25, y1 + 0.85), at(s, d + 0.25, y0 + 0.85), 'rubble#e8e0cc', { double: true });
        }
      }
    });
    // broken white limestone on the slopes and along the shore
    grid(f, 6.5, 2, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id !== 'magistrala' && id !== 'grad' && id !== 'maslinik') return;
      for (let k = 0; k < 4; k++) {
        const side = k < 2 ? 1 : -1;
        if (side < 0 && id !== 'magistrala') continue;
        const d = side > 0 ? half + 7 + k * 11 + hash(i * 3 + k) * 9 : -(half + 8 + (k - 2) * 9 + hash(i * 5 + k) * 6);
        if (hash(i * 8.1 + k * 3.3) < (side > 0 ? 0.5 : 0.62) && f.free(s, d, 3)) {
          const y = f.groundY(s, d);
          if (y > -0.5) f.put(`dm_crag${Math.abs(i + k) % 3}`, s + k * 1.7, d, { sink: 0.55, rot: hash(i + k) * 6, scale: 0.45 + hash(i * k + 2) * (side > 0 ? 0.8 : 0.4) });
        }
      }
    });
    grid(f, 40, 13, (s, i) => {
      if (f.segmentAt(s).id !== 'solana') return;
      for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) {
        const d = -(half + 8 + k * 13.6);
        if (f.free(s + j * 10, d, 5)) f.put(`dm_pan${(hash(i * 3.7 + k * 5.1 + j * 1.9) * 3) | 0}`, s + j * 10, d, { y: f.roadY(s) - 0.12, rot: f.heading(s) + Math.PI / 2 });
      }
    });
    grid(f, 8, 3, (s, i) => {
      const seg = f.segmentAt(s);
      if (seg.id !== 'luka') return;
      const d = half + seg.pavement + 4.8, v = (hash(i * 5.3) * 4) | 0, W = [7, 8.4, 6.2, 7.6][v];
      if (f.free(s, d, 3.6)) f.put(i % 4 === 1 ? `dm_shop${v}` : `dm_h${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.15, scale: [8.1 / W, 0.94 + hash(i) * 0.16, 1] });
      for (let row = 0; row < 4; row++) {
        const d2 = half + 17 + row * 10.5 + hash(i + row) * 3, q = s + (row % 2) * 4;
        if (hash(i * 9.1 + row * 4.7) < 0.8 && f.free(q, d2, 4)) f.put(`dm_far${Math.abs(i + row) % 3}`, q, d2, { face: 'road', y: row < 2 ? f.roadY(q) + row * 1.8 : f.groundY(q, d2) - 0.4, rot: (hash(i * row + 1) - 0.5) * 0.4 });
      }
      if (i % 3 === 0) f.put('dm_lamp', s, -(half + 1.0), { y: f.roadY(s) - 0.1 });
      // boats tied along the quay
      if (i % 2 === 0 && f.free(s, -(half + 22), 0)) f.put(hash(i * 2.2) > 0.5 ? 'dm_barka' : 'dm_barka2', s, -24.4 - hash(i) * 1.5, { y: 0.06, rot: (hash(i * 4) - 0.5) * 0.3 });
    });
  };

  const put = (f, name, ds, d, o = {}) => f.put(name, f.at + ds, d, o);
  const g = (f, ds, d) => f.groundY(f.at + ds, d);
  const forest = (f, kind, ds, d, h, o = {}) => { const lib = f.route.lib.forest; if (lib) plantTree(f, kind, f.roadX(f.at + ds) + d, (o.y ?? g(f, ds, d)) - 0.2, -(f.at + ds - f.zero), h, { rot: ds % 7, width: o.w || 1, pick: (Math.abs(ds * 0.37 + d) % 1) }); };
  const floating = (f, list) => {
    const meshes = list.map(([name, ds, d, rot]) => f.add(new THREE.Mesh(P[name].geometry, P[name].material), f.at + ds, d, { y: 0.04, rot }));
    return { update: ({ t }) => meshes.forEach((m, i) => { m.position.y = 0.04 + 0.07 * Math.sin(t * 1.1 + i * 1.7); }) };
  };
  const events = {
    jedrilice(f) { return floating(f, Array.from({ length: 8 }, (_, i) => [i % 3 ? 'dm_yacht' : 'dm_yacht2', i * 18 + f.rnd() * 14, -(f.half + 55 + f.rnd() * 190), f.rnd() * 6])); },
    kajaci(f) { return floating(f, Array.from({ length: 7 }, (_, i) => [i % 2 ? 'dm_kayak' : 'dm_kayak2', i * 7 + f.rnd() * 3, -(f.half + 36 + f.rnd() * 16), 1.3 + (f.rnd() - 0.5) * 0.5])); },
    trajekt(f) {
      const m = f.add(new THREE.Mesh(P.dm_ferry.geometry, P.dm_ferry.material), f.at + 60, -(f.half + 170), { y: 0, rot: Math.PI / 2 - 0.2 });
      const z0 = m.position.z;
      return { update: ({ t }) => { m.position.z = z0 - ((t * 3) % 200) + 100; } };
    },
    otok(f, p) {
      // an islet with its chapel and cypresses
      const d = -(f.half + (p.d || 130)), s = f.at + 30;
      put(f, 'dm_isle', 30, d, { y: 0 });
      put(f, 'dm_chapel', 30, d, { y: 8.6, rot: 1.2, scale: 1.25 });
      for (let i = 0; i < 12; i++) forest(f, i % 3 ? 'cypress' : 'pine', 30 + Math.cos(i * 2.4) * (8 + i), d + Math.sin(i * 2.4) * (7 + i * 0.7), 8 + (i % 4), { y: 7.5 - i * 0.35 });
    },
    vidikovac(f) {
      const y = f.roadY(f.at + 6) - 0.2;
      for (const ds of [3, 10]) put(f, 'dm_bench', ds, -(f.half + 3.6), { face: 'road', y });
      put(f, 'dm_agave', -2, -(f.half + 4), { y });
      put(f, 'dm_oleander', 16, -(f.half + 4.4), { y: y - 0.1 });
      forest(f, 'pine', -6, -(f.half + 5.5), 9);
      forest(f, 'pine', 22, -(f.half + 6), 8);
    },
    konoba(f, p) {
      const side = p.side || 1;
      put(f, `dm_shop${p.v ?? 0}`, 6, side * (f.half + 7.6), { face: 'road', y: f.roadY(f.at + 6) - 0.2 });
      for (let i = 0; i < 3; i++) { put(f, 'dm_cafe', 1 + i * 4, side * (f.half + 2.9), { y: f.roadY(f.at + 1 + i * 4) - 0.2, rot: i }); if (i !== 1) put(f, 'dm_umb', 2 + i * 4, side * (f.half + 3.3), { y: f.roadY(f.at + 2 + i * 4) - 0.25 }); }
      forest(f, 'cypress', -3, side * (f.half + 6), 9);
      forest(f, 'olive', 15, side * (f.half + 5), 4);
    },
    kapelica(f, p) {
      const side = p.side || 1, d = side * (f.half + 8);
      put(f, 'dm_chapel', 4, d, { face: 'road', y: f.roadY(f.at + 4) - 0.2 });
      for (const [ds, dd] of [[-1, 1], [10, 2], [8, -1]]) forest(f, 'cypress', ds, d + side * dd, 7 + dd);
    },
    svjetionik(f) {
      const d = -(f.half + 42), y = 4;
      put(f, 'dm_isle', 8, d - 6, { y: -5, scale: 0.5 });
      put(f, 'dm_light', 8, d, { face: 'road', y });
    },
    tezge(f, p) {
      const side = p.side || 1;
      put(f, 'dm_stall', 3, side * (f.half + 3.4), { face: 'road', y: f.roadY(f.at + 3) - 0.2 });
      put(f, 'dm_stall', 8, side * (f.half + 3.5), { face: 'road', y: f.roadY(f.at + 8) - 0.2, scale: 0.95 });
    },
    sol(f) { put(f, 'dm_solstall', 3, f.half + 3.4, { face: 'road', y: f.roadY(f.at + 3) - 0.2 }); put(f, 'dm_shop1', 12, f.half + 9, { face: 'road', y: f.roadY(f.at + 12) - 0.2 }); },
    zidine(f) {
      // the wall that runs up one hill and down the next
      stonWall(f, [[f.at - 10, f.half + 24], [f.at + 18, f.half + 68], [f.at + 2, f.half + 120], [f.at + 50, f.half + 150], [f.at + 92, f.half + 112], [f.at + 78, f.half + 66], [f.at + 108, f.half + 26]]);
      for (let i = 0; i < 7; i++) put(f, `dm_far${i % 3}`, 20 + i * 11, f.half + 26 + (i % 2) * 9, { face: 'road', y: g(f, 20 + i * 11, f.half + 26 + (i % 2) * 9) - 0.3 });
    },
    uljara(f, p) {
      const side = p.side || 1;
      put(f, 'dm_press', 4, side * (f.half + 4), { face: 'road', y: f.roadY(f.at + 4) - 0.2 });
      put(f, 'dm_h1', 14, side * (f.half + 11), { face: 'road', y: g(f, 14, side * (f.half + 11)) - 0.1 });
    },
    magarci(f) {
      for (let i = 0; i < 3; i++) put(f, 'dm_donkey', 3 + i * 4, f.half + 4.2 + (i % 2), { y: f.roadY(f.at + 3 + i * 4) - 0.25, rot: Math.PI / 2 + f.heading(f.at) + i * 0.5 - 0.3 });
    },
    riva(f) {
      for (let i = 0; i < 7; i++) {
        const y = f.roadY(f.at + i * 6) - 0.2;
        forest(f, 'palm', i * 9, -(f.half + 9), 7, { y });
        put(f, 'dm_cafe', i * 6 + 2, -(f.half + 4.4 + (i % 2) * 2), { y, rot: i });
        if (i % 2 === 0) put(f, 'dm_umb', i * 6 + 3, -(f.half + 4.8), { y: y - 0.05 });
        if (i % 3 === 1) put(f, 'dm_bench', i * 8, -(f.half + 12), { face: 'road', y });
      }
    },
    crkva(f) {
      const d = f.half + 9;
      put(f, 'dm_church', 8, d + 2, { face: 'road', y: f.roadY(f.at + 8) });
      put(f, 'dm_oleander', -2, f.half + 3.6, { y: f.roadY(f.at - 2) - 0.2 });
      put(f, 'dm_oleander', 18, f.half + 3.6, { y: f.roadY(f.at + 18) - 0.2 });
    },
    grad(f) {
      // the walled city far below, its harbour bobbing with small boats
      const d = -(f.half + 122), s = f.at + 330;
      put(f, 'dm_city', 330, d, { y: 3.4, rot: 0.35, scale: 0.75 });
      return floating(f, Array.from({ length: 9 }, (_, i) => [i % 2 ? 'dm_barka' : 'dm_barka2', 240 + i * 9 + (i % 3) * 3, d + 40 + (i % 4) * 9, i * 0.7]));
    },
    tvrdava(f) {
      const d = -(f.half + 78);
      put(f, 'dm_isle', 20, d, { y: -3, scale: 0.75 });
      put(f, 'dm_fort', 20, d, { y: 9, rot: 0.6 });
    },
    cempresi(f, p) {
      const side = p.side || 1;
      for (let i = 0; i < 9; i++) forest(f, 'cypress', i * 6, side * (f.half + 3.8), 8 + (i % 3) * 1.4, { y: f.roadY(f.at + i * 6) });
    },
    oleandri(f) {
      for (let i = 0; i < 10; i++) { put(f, 'dm_oleander', i * 5, (i % 2 ? 1 : -1) * (f.half + 3.4), { y: f.roadY(f.at + i * 5) - 0.25, rot: i, scale: 0.9 + (i % 3) * 0.12 }); }
    },
  };

  return {
    parts: P, populate, events,
    backdrop(b) {
      // the long islands lying one behind another on the sea side
      for (const [r0, r1, ang, wide, h, haze] of [[900, 1150, 152, 0.34, 46, 0.3], [1500, 1850, 208, 0.42, 80, 0.48], [2300, 2750, 172, 0.7, 130, 0.68]]) {
        b.range({ r0, r1, na: 900, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * Math.exp(-((b.angle(th, ang * b.DEG) / wide) ** 4)) * h * (0.45 + 0.75 * Math.max(0, b.fbm(x / (r0 * 0.3), z / (r0 * 0.3)) + 0.3)) },
          { rock: '#cfc6b0', rock2: '#b4aa94', veg: '#3c5636', vegLine: h * 0.75, vegAmt: 0.9, haze, bump: 0.55, mist: 0.15 }, -16);
      }
      // bare grey limestone mountains behind the coast
      b.range({ r0: 1250, r1: 1900, na: 900, nr: 20, height: (x, z, th, t) => b.crest(t, x, z) * b.inland(th) * (90 + 170 * Math.max(0, b.ridged(x / 540, z / 540) - 0.25)) },
        { rock: '#c4c0b4', rock2: '#9a968c', veg: '#46603a', vegLine: 100, vegAmt: 0.9, strata: 0.3, haze: 0.42, bump: 1 }, -30);
    },
  };
}

const DM_KARST = { verge: ['soil', [1.15, 1.08, 0.9]], land: ['meadow', [0.95, 1.06, 0.74]], shore: ['rock', [1.45, 1.42, 1.32]], at: (s, d) => (Math.abs(d) > 7 && noise(s / 14, d / 9) > 0.62 ? ['soil', [1.35, 1.3, 1.16]] : null) };
const DM_PAN = { verge: ['soil', [1.1, 1.0, 0.8]], land: ['meadow', [1.08, 1.1, 0.72]], shore: ['rock', [1.2, 1.15, 1.0]] };
const DM_OLIVE = { verge: ['soil', [1.2, 0.9, 0.62]], land: ['soil', [1.25, 0.9, 0.62]], shore: ['rock', [1.4, 1.36, 1.25]] };
const DM_TOWN = { pave: ['paving', [1.3, 1.24, 1.08]], verge: ['paving', [1.2, 1.12, 0.96]], land: ['paving', [1.1, 1.02, 0.86]], shore: ['rock', [1.2, 1.15, 1.0]] };
const DM_SCRUB = [
  { kind: 'dm_rosemary', per100: 16, d: [4.6, 40], scale: [0.6, 1.3] },
  { kind: 'grass', per100: 30, d: [3.6, 14], h: [0.2, 0.45], tint: '#c8c088' },
  { kind: 'yellow', per100: 8, d: [4.6, 24], h: [0.3, 0.7] },
  { kind: 'bush', per100: 34, d: [7, 90], h: [0.8, 2.0], tint: '#90a878' },
];

const DALMACIJA = {
  id: 'hr-dalmacija', country: 'Croatia', name: 'Bờ biển Dalmatia', flag: '🇭🇷', continent: 'europe', leftHand: false,
  blurb: 'Biển Adriatic trong vắt, núi đá trắng, tường thành Ston và phố mái ngói đỏ',
  kind: ['coast', 'island', 'old-town', 'mountain'], season: 'summer',
  road: { lanes: 2, laneWidth: 2.9, shoulder: 0.3, surface: 'asphalt', bend: 1.05, height: DM_H, markings: { centre: 'solid-white', edge: 'white' } },
  water: { level: 0, color: '#0a6a82', mix: 0.74, waves: 0.55 },
  times: { sunset: 5, day: 5, dawn: 2, night: 1 },
  weather: { clear: 8, overcast: 1, rain: 0.5, storm: 0.3, snow: 0, fog: 0.3 },
  air: { tint: '#c8dce4', mix: 0.1, near: 320, far: 2200 },
  life: ['gulls'],
  traffic: { density: 0.3, mix: { hatch: 3, sedan: 1, suv: 1, wagon: 1, camper: 1.4, van: 0.8, bus: 0.4, moto: 1.4, scooter: 1, bicycle: 0.5 } },
  people: { density: 0.3, dress: ['áo phông kẻ sọc xanh trắng', 'váy lanh trắng', 'mũ rơm', 'áo bơi và khăn tắm', 'ngư dân áo len xanh', 'bà cụ áo váy đen ngồi trước cửa'], activities: ['chèo kayak', 'phơi lưới', 'cào muối', 'bán dầu ô liu', 'ăn kem trên bến', 'chơi cờ ở quán', 'dắt lừa'] },
  signs: { style: 'vienna', lang: 'hr', name: 'STON', alt: 'Pelješac · Dubrovnik', board: { bg: '#ffd21c', fg: '#111111' } },
  authentic: {
    jedrilice: 'Thuyền buồm neo giữa các đảo Adriatic',
    kajaci: 'Đoàn kayak men bờ đá',
    trajekt: 'Phà trắng nối đất liền và các đảo',
    otok: 'Đảo nhỏ có nhà nguyện và hàng bách',
    vidikovac: 'Điểm dừng ngắm biển trên đường Jadranska magistrala',
    konoba: 'Quán konoba tường đá, giàn nho',
    kapelica: 'Nhà nguyện đá nhỏ có vách chuông',
    svjetionik: 'Ngọn hải đăng đá trên mỏm biển',
    tezge: 'Quầy ven đường bán dầu ô liu, sung, oải hương và mật',
    sol: 'Muối Ston làm thủ công từ thời Trung cổ',
    zidine: 'Trường thành Ston leo qua sườn núi',
    uljara: 'Xưởng ép dầu ô liu gia đình',
    magarci: 'Lừa vùng đảo Dalmatia',
    riva: 'Bến đi dạo (riva) hàng cọ và quán cà phê',
    crkva: 'Nhà thờ đá với tháp chuông chóp nhọn',
    grad: 'Phố cổ tường thành, mái ngói đỏ bên biển như Dubrovnik',
    tvrdava: 'Pháo đài trên mỏm đá biển như Lovrijenac',
    cempresi: 'Hàng bách ven đường Địa Trung Hải',
    oleandri: 'Trúc đào nở dọc đường',
    birds: 'Mòng biển Adriatic',
  },
  route: {
    length: 5600, limit: 60,
    zones: [{ from: 0, limit: 60 }, { from: 1350, limit: 45 }, { from: 2450, limit: 55 }, { from: 3050, limit: 30 }, { from: 4000, limit: 50 }],
    blend: 110,
    segments: [
      { at: 0, id: 'magistrala', name: 'Đường ven biển Adriatic', terrain: sides(dmShore(10, 34), dmKarst), ground: DM_KARST,
        plants: [...DM_SCRUB, { kind: 'pine', per100: 7, d: [9, 90], h: [6, 11] }, { kind: 'cypress', per100: 2, d: [9, 60], side: 'right', h: [7, 11] }, { kind: 'olive', per100: 3, d: [8, 50], side: 'right', h: [3, 4.6] }, { kind: 'dm_agave', per100: 2, d: [4.8, 9], scale: [0.7, 1.2] }] },
      { at: 1300, id: 'solana', name: 'Ruộng muối Ston', terrain: sides(dmPanL, dmPanR), ground: DM_PAN,
        plants: [{ kind: 'grass', per100: 26, d: [3.4, 7], h: [0.2, 0.5], tint: '#c8b880' }, { kind: 'pine', per100: 5, d: [40, 170], side: 'right', h: [7, 11] }, { kind: 'cypress', per100: 4, d: [20, 110], side: 'right', h: [7, 12] }, { kind: 'bush', per100: 16, d: [30, 160], side: 'right', h: [0.9, 2], tint: '#90a878' }] },
      { at: 2350, id: 'maslinik', name: 'Ruộng bậc thang ô liu', terrain: sides(dmGroveL, dmGroveR), ground: DM_OLIVE,
        plants: [...DM_SCRUB.slice(0, 3), { kind: 'olive', per100: 26, d: [7, 60], h: [3.4, 5.2] }, { kind: 'cypress', per100: 3, d: [14, 100], h: [8, 12] }, { kind: 'pine', per100: 3, d: [50, 140], h: [7, 11] }] },
      { at: 3050, id: 'luka', name: 'Làng chài và bến thuyền', terrain: sides(dmQuay, dmBack), ground: DM_TOWN, pavement: 2, kerb: '#ece4d0',
        plants: [{ kind: 'pine', per100: 5, d: [60, 180], side: 'right', h: [7, 11] }, { kind: 'cypress', per100: 4, d: [46, 150], side: 'right', h: [8, 12] }, { kind: 'olive', per100: 5, d: [50, 120], side: 'right', h: [3, 5] }] },
      { at: 4050, id: 'grad', name: 'Nhìn xuống phố cổ', terrain: sides(dmShore(8, 36), dmKarst), ground: DM_KARST,
        plants: [...DM_SCRUB, { kind: 'pine', per100: 4, d: [12, 90], side: 'right', h: [6, 11] }, { kind: 'cypress', per100: 3, d: [8, 60], side: 'right', h: [7, 11] }, { kind: 'dm_agave', per100: 3, d: [4.8, 10], scale: [0.7, 1.2] }] },
    ],
    events: [
      { at: 90, span: 150, kind: 'jedrilice', name: 'Thuyền buồm giữa các đảo', lead: 900, trail: 300 },
      { at: 260, span: 16, kind: 'vidikovac', name: 'Điểm ngắm biển', clear: [-9, -2] },
      { at: 460, span: 14, kind: 'konoba', name: 'Konoba ven đường', params: { side: 1, v: 0 }, clear: [3, 13] },
      { at: 640, span: 60, kind: 'otok', name: 'Đảo nhà nguyện', params: { d: 120 }, lead: 1000, trail: 300 },
      { at: 850, kind: 'svjetionik', name: 'Hải đăng', clear: [-56, -30], lead: 900 },
      { at: 1030, span: 40, kind: 'kajaci', name: 'Đoàn kayak' },
      { at: 1200, span: 12, kind: 'tezge', name: 'Quầy dầu ô liu và oải hương', params: { side: 1 }, clear: [2, 8] },
      { at: 1420, kind: 'sol', name: 'Muối Ston', clear: [2, 14] },
      { at: 1650, span: 90, kind: 'zidine', name: 'Trường thành Ston', clear: [22, 40], lead: 1100, trail: 250 },
      { at: 1900, kind: 'birds', name: 'Mòng biển trên ruộng muối', params: { species: 'gull', d: -30, count: 22, height: 9 } },
      { at: 2100, span: 18, kind: 'crkva', name: 'Nhà thờ Ston', clear: [3, 22] },
      { at: 2320, span: 14, kind: 'konoba', name: 'Tiệm bánh đầu làng', params: { side: 1, v: 1 }, clear: [3, 13] },
      { at: 2500, span: 16, kind: 'uljara', name: 'Xưởng dầu ô liu', params: { side: 1 }, clear: [2, 18] },
      { at: 2700, span: 14, kind: 'magarci', name: 'Lừa bên tường đá', clear: [3, 8] },
      { at: 2880, span: 12, kind: 'kapelica', name: 'Nhà nguyện giữa ô liu', params: { side: -1 }, clear: [-14, -2] },
      { at: 3060, span: 60, kind: 'cempresi', name: 'Lối vào làng', params: { side: 1 }, clear: [2, 6] },
      { at: 3250, span: 56, kind: 'riva', name: 'Bến đi dạo', clear: [-13, -3] },
      { at: 3500, span: 16, kind: 'crkva', name: 'Tháp chuông làng chài', clear: [3, 22] },
      { at: 3700, span: 12, kind: 'tezge', name: 'Chợ bến', params: { side: -1 }, clear: [-8, -2] },
      { at: 3850, span: 56, kind: 'riva', name: 'Quán cà phê bên thuyền', clear: [-13, -3] },
      { at: 4050, span: 50, kind: 'oleandri', name: 'Trúc đào' },
      { at: 4300, span: 380, kind: 'grad', name: 'Phố cổ tường thành', lead: 1300, trail: 500 },
      { at: 4520, span: 16, kind: 'vidikovac', name: 'Ngắm mái ngói đỏ', clear: [-9, -2] },
      { at: 4720, span: 40, kind: 'tvrdava', name: 'Pháo đài trên biển', lead: 900, trail: 300 },
      { at: 4930, span: 12, kind: 'tezge', name: 'Quầy sung và mật', params: { side: 1 }, clear: [2, 8] },
      { at: 5100, span: 100, kind: 'trajekt', name: 'Phà ra đảo', lead: 900, trail: 300 },
      { at: 5270, span: 14, kind: 'konoba', name: 'Konoba hoàng hôn', params: { side: 1, v: 3 }, clear: [3, 13] },
      { at: 5460, span: 60, kind: 'otok', name: 'Đảo cuối trời', params: { d: 110 }, lead: 900 },
    ],
  },
  init: dmInit,
};

/* =====================================================================================
   BARCELONA on a late spring evening: the Barceloneta beach, the old harbour, the Gothic
   lanes, the brick triumphal arch, the Eixample's chamfered blocks with their modernista
   fronts, the great basilica, and the mosaic gardens on the hill.
   ===================================================================================== */
const BC_H = (s) => 3.6 + 0.3 * Math.sin(s / 300) + 16 * smooth(4300, 4900, s);
const bcBeach = (s, a, ry) => (a < 14 ? ry - 0.3 : lerp(ry - 0.3, -1.6, smooth(14, 58, a)) - smooth(58, 80, a) * 4);
const bcCity = (s, a, ry) => ry - 0.3 + smooth(150, 420, a) * 4;
const bcPark = (s, a, ry) => ry - 0.3 + smooth(16, 120, a) * 22 + 3 * fbm(s / 60, a / 50) * smooth(16, 40, a);
const bcParkL = (s, a, ry) => ry - 0.3 - smooth(18, 160, a) * (ry - 3) + 2 * fbm(s / 60, a / 50) * smooth(18, 40, a);
const BC_WALLS = ['#e8c8a0', '#d8a890', '#f0e0c0', '#c8b8a0', '#e0b070', '#d8d0c0', '#b8c0b0', '#eac4b4'];

// an Eixample apartment house: shops below, iron balconies on every floor, a carved cornice
function eixample(b, soup, rnd, v, sign) {
  const W = 13.6, floors = [6, 5, 6, 5][v], fh = 3.1, wall = `plaster${BC_WALLS[v * 2]}`, stone = 'stone#e8dcc4', iron = 'metal#24282a';
  const H = 4 + (floors - 1) * fh;
  b.box(-W / 2, -2, -10, W / 2, H, 0, wall, { top: false });
  b.box(-W / 2 - 0.02, -2, -0.2, W / 2 + 0.02, 4, 0.12, stone);
  b.box(-W / 2 - 0.15, 3.85, -0.2, W / 2 + 0.15, 4.15, 0.45, stone);
  // shop fronts and the carriage door
  const ground = [['window', 'door#4a3020', 'window'], ['window', 'door#2a4a3a', 'door#7a6a5a'], ['door#6a5040', 'door#3a2418', 'window'], ['window', 'door#5a2a20', 'window']][v];
  for (const [x, wd, m] of [[-4.5, 3.6, sign ? 'window' : ground[0]], [0, 2.4, ground[1]], [4.5, 3.6, ground[2]]]) {
    b.quad(V(x - wd / 2, 0.1, 0.14), V(x + wd / 2, 0.1, 0.14), V(x + wd / 2, 3.1, 0.14), V(x - wd / 2, 3.1, 0.14), m);
    b.box(x - wd / 2 - 0.15, 3.1, 0.12, x + wd / 2 + 0.15, 3.3, 0.3, stone);
    if (m === 'window') { // a shop front: timber frame, stall riser and glazing bars
      const frame = `wood${['#3a5244', '#6a3a2a', '#2c3440', '#7a5a38'][v]}`;
      b.box(x - wd / 2, 0.1, 0.12, x + wd / 2, 0.7, 0.2, frame).box(x - wd / 2, 2.55, 0.12, x + wd / 2, 2.66, 0.2, frame);
      for (let k = 0; k <= 3; k++) { const mx = x - wd / 2 + 0.06 + ((wd - 0.12) * k) / 3; b.box(mx - 0.06, 0.7, 0.12, mx + 0.06, 3.1, 0.2, frame); }
    }
  }
  if (sign) b.sign(sign, -4.5, 3.55, 0.2, { width: 3.4, back: false });
  else b.quad(V(2.7, 3.35, 0.5), V(6.3, 3.35, 0.5), V(6.3, 3.0, 1.5), V(2.7, 3.0, 1.5), `fabric${['#2f5a4a', '#8a2a2a', '#c8a040', '#2a4a7a'][v]}`, { double: true });
  const bays = v === 1 ? 5 : 4;
  for (let fl = 1; fl < floors; fl++) {
    const y = 4 + (fl - 1) * fh;
    for (let i = 0; i < bays; i++) {
      const x = -W / 2 + ((i + 0.5) * W) / bays;
      b.box(x - 0.82, y + 0.1, -0.02, x + 0.82, y + 2.66, 0.07, stone);
      b.quad(V(x - 0.66, y + 0.18, 0.08), V(x + 0.66, y + 0.18, 0.08), V(x + 0.66, y + 2.5, 0.08), V(x - 0.66, y + 2.5, 0.08), 'window');
      b.beam(V(x, y + 0.18, 0.1), V(x, y + 2.5, 0.1), 0.06, 'wood#e8e0d0');
      if (rnd() < 0.3) for (const s of [-1, 1]) b.box(x + s * 0.5 - 0.17, y + 0.18, 0.09, x + s * 0.5 + 0.17, y + 2.5, 0.14, `wood${['#5a7a5a', '#8a6a4a', '#d8d0c0'][v % 3]}`);
      const own = (fl + i + v) % 3 !== 0;
      if (own && !(fl === 1 && v % 2 === 0)) {
        const bw = 1.0;
        b.box(x - bw, y, 0, x + bw, y + 0.14, 0.7, stone, { bottom: true });
        b.railing(V(x - bw + 0.05, y + 0.14, 0.66), V(x + bw - 0.05, y + 0.14, 0.66), 0.95, iron, { gap: 0.2 });
        for (const s of [-1, 1]) b.beam(V(x + s * (bw - 0.05), y + 1.07, 0.66), V(x + s * (bw - 0.05), y + 1.07, 0.05), 0.04, iron);
        if (rnd() < 0.3) mass(soup, rnd, { x: x + (rnd() - 0.5) * 1.2, y: y + 0.55, z: 0.5, rx: 0.4, ry: 0.35, rz: 0.25, n: 7, size: 0.45, cell: LEAF.flower, colours: ['#e8383a', '#f4a0c0', '#ffffff'] });
      }
    }
    // the long balcony of the principal floor
    if (fl === 1 && v % 2 === 0) {
      b.box(-W / 2 + 0.3, y, 0, W / 2 - 0.3, y + 0.2, 0.9, stone, { bottom: true });
      b.railing(V(-W / 2 + 0.35, y + 0.2, 0.86), V(W / 2 - 0.35, y + 0.2, 0.86), 0.95, iron, { gap: 0.2 });
      for (let x = -W / 2 + 0.8; x < W / 2; x += 2) b.box(x - 0.12, y - 0.55, 0, x + 0.12, y, 0.55, stone);
    }
  }
  b.box(-W / 2 - 0.25, H, -10.2, W / 2 + 0.25, H + 0.45, 0.5, stone);
  b.box(-W / 2, H + 0.45, -10, W / 2, H + 1.3, -0.2, wall, { top: false });
  b.quad(V(-W / 2, H + 0.46, -0.2), V(W / 2, H + 0.46, -0.2), V(W / 2, H + 0.46, -10), V(-W / 2, H + 0.46, -10), 'concrete#b8a898');
  // modernista crest over the middle
  if (v === 0 || v === 2) {
    b.box(-2.4, H + 1.3, -0.5, 2.4, H + 2.3, -0.1, wall);
    b.dome(0, H + 2.3, -0.3, 1.6, v ? 'mosaic#4a8a9a' : wall, { seg: 14, steps: 4, h: 1.1 });
    b.lathe(0, H + 3.3, -0.3, [[0.25, 0], [0.34, 0.4], [0.05, 1.2]], stone, { seg: 8 });
  } else for (const x of [-5, 0, 5]) b.box(x - 0.6, H + 1.3, -0.45, x + 0.6, H + 1.85, -0.15, stone).pyramid(x, H + 1.85, -0.3, 1.2, 0.3, 0.6, stone);
  for (const x of [-4, 3]) b.box(x, H + 0.46, -7, x + 2.4, H + 2.8, -4.5, wall);
}
function gothicHouse(b, soup, rnd, v) {
  const W = [6.8, 7.6, 6.2][v], wall = ['rubble#cdb48c', 'stone#d8c29a', 'plaster#d8a878'][v];
  house(b, rnd, { w: W, d: 8, floors: [5, 4, 5][v], fh: 3, wall, win: `shutters#${['4a6a4a', '6a4a34', '3a5a6a'][v]}`, frame: 'stone#eadcbc', trim: 'stone#c8b48c', roof: 'flat', bays: 2, door: v % 2, doorFill: 'door#4a3020', plinth: 'stone#b4a080' });
  for (let fl = 1; fl < [5, 4, 5][v]; fl += 2) {
    const y = fl * 3 + 0.2;
    b.box(-W / 2 + 0.6, y, 4.0, W / 2 - 0.6, y + 0.12, 4.55, 'stone#cbb894');
    b.railing(V(-W / 2 + 0.65, y + 0.12, 4.5), V(W / 2 - 0.65, y + 0.12, 4.5), 0.9, 'metal#24282a', { gap: 0.2 });
    mass(soup, rnd, { x: (rnd() - 0.5) * (W - 2), y: y + 0.5, z: 4.4, rx: 0.4, ry: 0.35, rz: 0.22, n: 7, size: 0.45, cell: fl % 4 === 1 ? LEAF.flower : LEAF.herb, colours: fl % 4 === 1 ? ['#e8383a'] : ['#4a7a30'] });
  }
  // an iron lamp on a bracket
  b.beam(V(W / 2 - 0.5, 4.4, 4), V(W / 2 - 0.5, 4.4, 4.9), 0.06, 'metal#1c2420').box(W / 2 - 0.66, 3.9, 4.74, W / 2 - 0.34, 4.35, 5.06, { l: 'window', c: '#ffe0a0', glow: 1.4 });
}
function bcFar(b, rnd, v) {
  const W = [15, 18, 13][v], H = [19, 17, 22][v], wall = tintWall();
  b.box(-W / 2, -2, -10, W / 2, H, 0, wall, { top: false });
  b.quad(V(-W / 2, H, 0), V(W / 2, H, 0), V(W / 2, H, -10), V(-W / 2, H, -10), 'concrete#b09888');
  for (let y = 4; y < H - 2; y += 3.1) { for (let x = -W / 2 + 1.6; x < W / 2 - 1; x += 2.7) b.quad(V(x - 0.6, y + 0.2, 0.02), V(x + 0.6, y + 0.2, 0.02), V(x + 0.6, y + 2.3, 0.02), V(x - 0.6, y + 2.3, 0.02), 'window'); b.box(-W / 2 + 0.3, y, 0, W / 2 - 0.3, y + 0.12, 0.5, 'stone#d8ccb4'); }
  b.box(-W / 2 - 0.2, H, -0.3, W / 2 + 0.2, H + 0.6, 0.4, 'stone#e8dcc4');
  if (rnd() < 0.5) b.box(-2, H, -7, 1.5, H + 2.6, -4, wall);
}
// the column by the harbour, a navigator pointing out to sea
function column(b) {
  const st = 'stone#d8ceb8', br = 'metal#4a5a48';
  b.cyl(0, -1, 0, 9, 9, 2, st, { seg: 8 }).cyl(0, 1, 0, 6, 5.6, 2.4, st, { seg: 8 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; b.at(Math.sin(a) * 7.6, 1, Math.cos(a) * 7.6, a, () => { b.box(-0.8, 0, -0.8, 0.8, 0.8, 1.2, st).box(-0.45, 0.8, -0.5, 0.45, 1.8, 0.9, br).dome(0, 1.8, 0.7, 0.55, br, { seg: 8, steps: 3 }); }); }
  b.box(-2.6, 3.4, -2.6, 2.6, 10, 2.6, st).box(-3, 10, -3, 3, 10.6, 3, st);
  b.cyl(0, 10.6, 0, 1.6, 1.1, 34, br, { seg: 14 });
  b.lathe(0, 44.6, 0, [[1.1, 0], [2.3, 1.6], [2.5, 2.1], [1.4, 2.4]], st, { seg: 12 });
  b.dome(0, 47, 0, 1.3, br, { seg: 12, steps: 4 });
  b.lathe(0, 48.2, 0, [[0.6, 0], [0.45, 2.2], [0.55, 3.4], [0.2, 3.9]], br, { seg: 9 });
  b.dome(0, 52.3, 0, 0.36, br, { seg: 9, steps: 3, h: 0.55 });
  b.beam(V(0.2, 51.4, 0), V(2.7, 51.7, 0), 0.3, br);
}
// the little neo-gothic covered bridge across a lane of the old quarter
function bisbe(b, half) {
  const w = 'stone#d8c8a4', t = 'stone#ece0c0', dk = 'paint#3a3024', x = half + 2.6;
  for (const s of [-1, 1]) {
    b.box(s * x - 1.8, -2, -3.6, s * x + 1.8, 13, 3.6, 'stone#cbb894');
    for (const y of [3, 9.5]) for (const z of [-1.8, 1.8]) { b.box(s * (x - 1.85), y, z - 0.5, s * (x - 1.7), y + 2.0, z + 0.5, dk); }
    for (let z = -3; z <= 3.1; z += 1.5) b.box(s * x - 0.45, 13, z - 0.45, s * x + 0.45, 14, z + 0.45, w);
    for (const z of [-3.64, 3.64]) {
      for (const y of [4.6, 8.4]) for (const dx of [-0.75, 0.75]) {
        b.box(s * x + dx - 0.48, y - 0.15, z - 0.03, s * x + dx + 0.48, y + 1.95, z + 0.03, t);
        b.box(s * x + dx - 0.34, y, z - 0.05, s * x + dx + 0.34, y + 1.7, z + 0.05, dk);
      }
      b.box(s * x - 0.9, 0, z - 0.04, s * x + 0.9, 2.8, z + 0.04, 'door#4a3020').box(s * x - 1.1, 2.8, z - 0.08, s * x + 1.1, 3.15, z + 0.08, t);
    }
  }
  b.box(-x + 1.7, 6.3, -1.7, x - 1.7, 6.9, 1.7, t, { bottom: true });
  b.box(-x + 1.7, 6.9, -1.5, x - 1.7, 10.4, 1.5, w);
  b.box(-x + 1.7, 10.4, -1.75, x - 1.7, 10.8, 1.75, t);
  for (let i = -3; i <= 3; i++) for (const z of [-1.52, 1.52]) {
    const X = i * ((x - 2.2) / 3.4);
    b.box(X - 0.34, 7.5, z - 0.03, X + 0.34, 9.2, z + 0.03, 'archwindow').tri(V(X - 0.34, 9.2, z * 1.025), V(X + 0.34, 9.2, z * 1.025), V(X, 9.85, z * 1.025), 'archwindow');
    b.box(X + 0.42, 7.2, z * 1.0 - 0.07, X + 0.58, 10.0, z * 1.0 + 0.07, t);
    b.pyramid(X, 10.8, z, 0.3, 0.3, 0.9, t);
  }
  // the low arch under it
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI, c = ((i + 1) / 16) * Math.PI, R = x - 1.8;
    for (const z of [-1.7, 1.7]) b.quad(V(Math.cos(a) * R, 4.6 + Math.sin(a) * 1.7, z), V(Math.cos(c) * R, 4.6 + Math.sin(c) * 1.7, z), V(Math.cos(c) * R, 6.35, z), V(Math.cos(a) * R, 6.35, z), t, { double: true });
    b.quad(V(Math.cos(a) * R, 4.6 + Math.sin(a) * 1.7, -1.7), V(Math.cos(a) * R, 4.6 + Math.sin(a) * 1.7, 1.7), V(Math.cos(c) * R, 4.6 + Math.sin(c) * 1.7, 1.7), V(Math.cos(c) * R, 4.6 + Math.sin(c) * 1.7, -1.7), w, { double: true });
  }
}
function gothicCathedral(b) {
  const w = 'stone#d4c4a0', t = 'stone#eadcb8', dk = 'paint#3a2e22';
  b.box(-16, -3, -30, 16, 0.6, 6, 'stone#c4b498');
  for (let i = 0; i < 4; i++) b.box(-11 + i * 0.3, 0, 3.4 - i * 0.6, 11 - i * 0.3, 0.3 + i * 0.3, 6 - i * 0.6, t);
  b.box(-11, 0.6, -30, 11, 20, 0, w, { top: false });
  b.gable(0, 20, -15, 22, 30, 3, 'tile#a87858', { over: 0, wall: w });
  const spire = (x, z, base, h, r) => {
    b.cyl(x, base, z, r, r, h * 0.45, w, { seg: 8 });
    b.lathe(x, base + h * 0.45, z, [[r * 1.15, 0], [r * 0.55, h * 0.2], [0.04, h * 0.55]], t, { seg: 8, flat: true });
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.78; b.pyramid(x + Math.sin(a) * r * 1.1, base + h * 0.45, z + Math.cos(a) * r * 1.1, 0.4, 0.4, 1.8, t); }
  };
  spire(0, -1.5, 20, 34, 2.4);
  for (const s of [-1, 1]) { spire(s * 9.4, -1.5, 20, 20, 1.7); b.box(s * 9.4 - 2, 0.6, -3, s * 9.4 + 2, 20, 0.3, w); }
  for (const x of [-7, -4, 4, 7]) { b.box(x - 0.28, 0.6, 0, x + 0.28, 22, 0.8, t); b.pyramid(x, 22, 0.4, 0.6, 0.6, 2.6, t); }
  for (let i = 0; i < 5; i++) {
    const r = 3.4 - i * 0.45, z = 0.04 + i * 0.09;
    for (const s of [-1, 1]) b.box(s * r - 0.17, 0.6, z, s * r + 0.17, 6, z + 0.2, t);
    b.beam(V(-r, 6, z + 0.1), V(0, 6 + r * 1.35, z + 0.1), 0.34, t).beam(V(0, 6 + r * 1.35, z + 0.1), V(r, 6, z + 0.1), 0.34, t);
  }
  b.box(-1.5, 0.6, 0.02, 1.5, 5.4, 0.08, 'door#4a3020');
  b.tri(V(-4.6, 6, 0.3), V(4.6, 6, 0.3), V(0, 13.6, 0.3), w);
  const rose = new THREE.CircleGeometry(1.7, 22);
  b.mesh(rose, 'stainedglass', new THREE.Matrix4().makeTranslation(0, 16, 0.35));
  rose.dispose();
  for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU, c = ((k + 1) / 20) * TAU; b.beam(V(Math.cos(a) * 1.85, 16 + Math.sin(a) * 1.85, 0.4), V(Math.cos(c) * 1.85, 16 + Math.sin(c) * 1.85, 0.4), 0.28, t); }
  for (const x of [-7.6, -5.4, 5.4, 7.6]) for (const y of [8, 14]) b.box(x - 0.55, y, 0.01, x + 0.55, y + 3.6, 0.07, dk).tri(V(x - 0.55, y + 3.6, 0.07), V(x + 0.55, y + 3.6, 0.07), V(x, y + 4.6, 0.07), dk);
}
// a flower kiosk of the Rambla
function flowerStall(b, soup, rnd) {
  b.box(-2.2, -0.1, -1.4, 2.2, 0.2, 0.2, 'metal#3a4a44');
  b.box(-2.2, 0.2, -1.4, 2.2, 2.6, -1.25, 'metal#2f4a40');
  for (const x of [-2.15, 2.15]) for (const z of [-1.3, 0.6]) b.beam(V(x, 0, z), V(x, 2.7, z), 0.07, 'metal#2a3a34');
  b.box(-2.45, 2.7, -1.6, 2.45, 3.05, 1.1, 'metal#2f4a40', { bottom: true });
  for (let tier = 0; tier < 3; tier++) {
    const z = 0.6 - tier * 0.6, y = 0.25 + tier * 0.5;
    b.box(-2, y - 0.1, z - 0.3, 2, y, z + 0.3, 'wood#8a6a48');
    for (let x = -1.75; x <= 1.8; x += 0.5) {
      b.cyl(x, y, z, 0.13, 0.17, 0.36, 'metal#a8b0b0', { seg: 9 });
      mass(soup, rnd, { x, y: y + 0.55, z, rx: 0.27, ry: 0.24, rz: 0.27, n: 8, size: 0.3, cell: LEAF.flower, colours: [['#e8283a', '#f4c020', '#f07ab0', '#ffffff', '#9a6ae0', '#f4782a'][(rnd() * 6) | 0]] });
    }
  }
}
// the brick triumphal arch with its ceramic friezes
function arcTriomf(b) {
  const br = 'brick#c87a58', st = 'stone#e8dcc0', tile = 'mosaic#4a7a6a';
  for (const s of [-1, 1]) {
    b.box(s * 8 - 2.6, -2, -3, s * 8 + 2.6, 19, 3, br);
    for (const x of [s * 5.6, s * 10.4]) for (const z of [-3, 3]) { b.cyl(x, 0, z, 0.72, 0.62, 19, br, { seg: 12 }); b.cyl(x, 19, z, 0.85, 0.85, 0.5, st, { seg: 12 }); }
    for (const y of [2.6, 9.4]) b.box(s * 8 - 2.75, y, -3.15, s * 8 + 2.75, y + 0.45, 3.15, st);
    for (const z of [-3.04, 3.04]) { b.box(s * 8 - 1.4, 4, z - 0.02, s * 8 + 1.4, 8, z + 0.02, st); b.box(s * 8 - 1.4, 11, z - 0.02, s * 8 + 1.4, 14, z + 0.02, tile); }
    for (const x of [s * 5.6, s * 10.4]) for (const z of [-3, 3]) { b.box(x - 0.9, 24.4, z - 0.9, x + 0.9, 26.8, z + 0.9, br); b.dome(x, 26.8, z, 0.85, tile, { seg: 10, steps: 4, h: 1.3 }); b.lathe(x, 28, z, [[0.14, 0], [0.24, 0.4], [0.03, 1.1]], 'metal#c8a040', { seg: 8 }); }
  }
  archWall(b, { x0: -5.4, x1: 5.4, z0: -3, z1: 3, h: 15.6, spring: 10.2, top: 19, mat: br, under: 'brick#a86048', seg: 18 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI, c = ((i + 1) / 18) * Math.PI;
    for (const z of [-3.08, 3.08]) b.beam(V(Math.cos(a) * 5.7, 10.2 + Math.sin(a) * 5.7, z), V(Math.cos(c) * 5.7, 10.2 + Math.sin(c) * 5.7, z), 0.55, i % 2 ? st : tile);
  }
  b.box(-10.9, 19, -3.5, 10.9, 19.7, 3.5, st);
  b.box(-10.6, 19.7, -3.1, 10.6, 22.6, 3.1, br);
  for (const z of [-3.14, 3.14]) for (let x = -9.6; x <= 9.6; x += 1.6) b.box(x - 0.6, 20.1, z - 0.02, x + 0.6, 22.2, z + 0.02, st);
  b.box(-11, 22.6, -3.5, 11, 23.2, 3.5, st);
  b.box(-10.6, 23.2, -3.1, 10.6, 24.4, 3.1, br);
  for (let x = -9.8; x <= 9.8; x += 1.4) for (const z of [-3, 3]) b.pyramid(x, 24.4, z, 0.6, 0.6, 1.0, st);
}
// the house with the dragon's back: rippled tiled walls, bone-like balconies, a scaled roof
function dragonHouse(b, rnd) {
  const W = 13, H = 21;
  b.box(-W / 2, -2, -10, W / 2, H, 0, 'mosaic#a8c8c0');
  const dots = ['#7ab0c8', '#88b890', '#c8a0c0', '#e8d890', '#5a90b0'];
  for (let i = 0; i < 260; i++) { const x = (rnd() - 0.5) * (W - 0.8), y = 4 + rnd() * (H - 4.5), r = 0.14 + rnd() * 0.2; b.box(x - r, y - r, 0.01, x + r, y + r, 0.03 + rnd() * 0.02, `mosaic${dots[(rnd() * 5) | 0]}`); }
  for (const [x, wd] of [[-4, 3], [0, 3.4], [4, 3]]) {
    // the flowing stone of the lower floors
    b.quad(V(x - wd / 2, 0.1, 0.15), V(x + wd / 2, 0.1, 0.15), V(x + wd / 2, 3.2, 0.15), V(x - wd / 2, 3.2, 0.15), 'shop');
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI, c = ((k + 1) / 10) * Math.PI; b.beam(V(x + Math.cos(a) * wd / 2, 3.1 + Math.sin(a) * 0.8, 0.3), V(x + Math.cos(c) * wd / 2, 3.1 + Math.sin(c) * 0.8, 0.3), 0.55, 'stone#d8c8a8'); }
  }
  for (const x of [-2, 2]) b.cyl(x, 0, 0.45, 0.26, 0.2, 3.3, 'stone#d8c8a8', { seg: 9 });
  b.box(-4.6, 4.4, 0, 4.6, 7.4, 0.5, 'stone#dccdae');
  for (let x = -3.6; x <= 3.7; x += 1.8) { b.quad(V(x - 0.7, 4.8, 0.52), V(x + 0.7, 4.8, 0.52), V(x + 0.7, 6.8, 0.52), V(x - 0.7, 6.8, 0.52), 'stainedglass'); b.cyl(x + 0.9, 4.4, 0.6, 0.12, 0.12, 3.0, 'stone#e8dcc0', { seg: 7 }); }
  for (let fl = 0; fl < 4; fl++) for (let i = 0; i < 4; i++) {
    const x = -4.5 + i * 3, y = 8.4 + fl * 3.0;
    b.quad(V(x - 0.65, y, 0.06), V(x + 0.65, y, 0.06), V(x + 0.65, y + 2.0, 0.06), V(x - 0.65, y + 2.0, 0.06), 'window');
    // balconies like masks
    b.box(x - 0.95, y - 0.2, 0, x + 0.95, y - 0.05, 0.7, 'metal#8a8478');
    b.beam(V(x - 0.95, y + 0.55, 0.3), V(x, y + 0.3, 0.75), 0.14, 'metal#c8c0b0').beam(V(x, y + 0.3, 0.75), V(x + 0.95, y + 0.55, 0.3), 0.14, 'metal#c8c0b0');
    for (const s of [-0.6, 0, 0.6]) b.beam(V(x + s, y - 0.05, s ? 0.55 : 0.7), V(x + s, y + (s ? 0.45 : 0.35), s ? 0.52 : 0.72), 0.06, 'metal#c8c0b0');
  }
  // the dragon-back roof
  const n = 16;
  for (let i = 0; i < n; i++) {
    const x0 = -W / 2 + (i / n) * W, x1 = -W / 2 + ((i + 1) / n) * W;
    const crest = (x) => H + 3.6 * Math.pow(Math.sin(((x + W / 2) / W) * Math.PI), 0.6) + 0.35 * Math.sin(x * 1.7);
    const c = ['#3a8a8a', '#4a7ab0', '#8a5aa0', '#c86848', '#5aa070'][i % 5];
    b.quad(V(x0, H, 0.5), V(x1, H, 0.5), V(x1, crest(x1), -2.5), V(x0, crest(x0), -2.5), `mosaic${c}`, { double: true });
    b.quad(V(x0, crest(x0), -2.5), V(x1, crest(x1), -2.5), V(x1, H, -6), V(x0, H, -6), `mosaic${c}`, { double: true });
    b.beam(V(x0, crest(x0) + 0.1, -2.5), V(x1, crest(x1) + 0.1, -2.5), 0.45, i % 2 ? 'mosaic#e8903a' : 'mosaic#c8483a');
  }
  b.cyl(-3.6, H, -1.2, 0.8, 0.7, 4.4, 'mosaic#e8e4d8', { seg: 10 }).dome(-3.6, H + 4.4, -1.2, 0.9, 'mosaic#e8e4d8', { seg: 10, steps: 4 });
  b.box(-3.68, H + 5.2, -1.28, -3.52, H + 7, -1.12, 'metal#c8a040').box(-4.3, H + 6.2, -1.28, -2.9, H + 6.36, -1.12, 'metal#c8a040');
}
// the quarry-like house whose whole stone front ripples like the sea
function waveHouse(b) {
  const W = 26, st = 'stone#e0d4b8', iron = 'metal#2a2c2c';
  const wave = (x, fl) => 0.75 * Math.sin(x * 0.55 + fl * 0.35) + 0.25 * Math.sin(x * 1.3);
  const n = 40;
  for (let fl = 0; fl < 6; fl++) {
    const y = fl * 3.4;
    for (let i = 0; i < n; i++) {
      const x0 = -W / 2 + (i / n) * W, x1 = -W / 2 + ((i + 1) / n) * W, z0 = wave(x0, fl), z1 = wave(x1, fl);
      b.quad(V(x0, y - (fl ? 0 : 2), z0), V(x1, y - (fl ? 0 : 2), z1), V(x1, y + 3.4, z1), V(x0, y + 3.4, z0), st);
      b.quad(V(x0, y + 3.15, z0 + 0.55), V(x1, y + 3.15, z1 + 0.55), V(x1, y + 3.55, z1 + 0.55), V(x0, y + 3.55, z0 + 0.55), 'stone#ece2c8');
      b.quad(V(x0, y + 3.55, z0 + 0.55), V(x1, y + 3.55, z1 + 0.55), V(x1, y + 3.55, z1), V(x0, y + 3.55, z0), 'stone#ece2c8');
      b.quad(V(x0, y + 3.15, z0), V(x1, y + 3.15, z1), V(x1, y + 3.15, z1 + 0.55), V(x0, y + 3.15, z0 + 0.55), 'stone#c8bc9c');
    }
    for (let x = -W / 2 + 2; x < W / 2 - 1; x += 3.6) {
      const z = wave(x, fl) + 0.14;
      b.quad(V(x - 0.95, y + (fl ? 0.5 : 0.1), z + 0.1), V(x + 0.95, y + (fl ? 0.5 : 0.1), z + 0.1), V(x + 0.95, y + 2.7, z + 0.1), V(x - 0.95, y + 2.7, z + 0.1), fl ? 'window' : 'shop');
      if (fl) {
        // wrought iron knotted like seaweed
        for (let k = -1.0; k <= 1.0; k += 0.25) b.beam(V(x + k, y + 0.45, z + 0.65), V(x + k + 0.18 * Math.sin(k * 7), y + 1.3 + 0.12 * Math.cos(k * 5), z + 0.62), 0.07, iron);
        b.beam(V(x - 1.05, y + 1.3, z + 0.62), V(x + 1.05, y + 1.4, z + 0.62), 0.1, iron);
      }
    }
  }
  b.box(-W / 2, -2, -11, W / 2, 20.4, -1.3, st);
  for (const x of [-W / 2, W / 2]) b.quad(V(x, -2, -1.4), V(x, -2, wave(x, 0)), V(x, 20.4, wave(x, 5)), V(x, 20.4, -1.4), st, { double: true });
  // the warrior-like chimneys of the roof
  for (let i = 0; i < 9; i++) {
    const x = -11 + i * 2.75, z = -2 - (i % 3) * 2;
    b.lathe(x, 20.4, z, [[0.55, 0], [0.42, 1.2], [0.7, 1.9], [0.5, 2.6], [0.06, 3.3]], i % 4 === 1 ? 'mosaic#e8e0d0' : st, { seg: 8 });
    b.box(x - 0.2, 22.6, z + 0.4, x - 0.04, 22.95, z + 0.65, 'paint#2a2218').box(x + 0.04, 22.6, z + 0.4, x + 0.2, 22.95, z + 0.65, 'paint#2a2218');
  }
}
// the basilica: tapering openwork spires, coloured finials, the tall central tower with its cross
function basilica(b) {
  const w = 'stone#d6bc90', old = 'stone#b89c74', pale = 'stone#eadcc0', dk = 'paint#3a2c1c';
  const spire = (x, z, h, r, mat, tip) => {
    const prof = [[r, 0], [r * 0.97, h * 0.3], [r * 0.84, h * 0.55], [r * 0.6, h * 0.76], [r * 0.34, h * 0.9], [r * 0.16, h]];
    b.lathe(x, 0, z, prof, mat, { seg: 10, flat: true });
    // the spiralling slots that let the bells be heard
    for (let y = h * 0.34; y < h * 0.82; y += h * 0.045) {
      const t = y / h, rr = t < 0.55 ? lerp(r * 0.97, r * 0.84, (t - 0.3) / 0.25) : lerp(r * 0.84, r * 0.5, (t - 0.55) / 0.27);
      for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + y * 0.11; b.at(x, y, z, a, () => b.box(-rr * 0.3, 0, rr * 0.9, rr * 0.3, h * 0.018, rr * 1.04, dk)); }
    }
    b.lathe(x, h, z, [[r * 0.16, 0], [r * 0.34, h * 0.025], [r * 0.12, h * 0.05], [r * 0.3, h * 0.07], [r * 0.04, h * 0.095]], tip, { seg: 10 });
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; b.dome(x + Math.cos(a) * r * 0.36, h * 1.065, z + Math.sin(a) * r * 0.36, r * 0.11, 'mosaic#f4ecd8', { seg: 6, steps: 2 }); }
  };
  b.box(-30, -3, -46, 30, 0.5, 4, 'stone#b8a488');
  // nave and transept
  b.box(-11, 0, -46, 11, 34, -4, w, { top: false });
  b.gable(0, 34, -25, 22, 42, 9, 'stone#c4ac84', { over: 0.2, wall: w });
  for (const s of [-1, 1]) for (let z = -42; z <= -8; z += 6.8) {
    b.box(s * 11.05 - 0.12, 8, z - 1.5, s * 11.05 + 0.12, 24, z + 1.5, 'stainedglass');
    b.box(s * 12 - 1, 0, z + 2.6, s * 12 + 1, 36, z + 4, w).pyramid(s * 12, 36, z + 3.3, 2, 1.4, 6, pale);
    b.dome(s * 12, 42, z + 3.3, 0.8, ['mosaic#c8382a', 'mosaic#e8b020', 'mosaic#4a9a4a'][Math.abs((z | 0)) % 3], { seg: 8, steps: 3 });
  }
  // the old eastern front: four brown towers dripping with carving
  b.box(-14, 0, -4, 14, 28, 0, old);
  for (const [x, h] of [[-10.5, 62], [-4, 70], [4, 70], [10.5, 62]]) spire(x, 0.5, h, 3, old, 'mosaic#c84a2a');
  for (const [x, wd, hh] of [[-8, 4.6, 14], [0, 6.4, 19], [8, 4.6, 14]]) {
    b.beam(V(x - wd / 2, 0, 3), V(x, hh, 2.2), 1.2, old).beam(V(x, hh, 2.2), V(x + wd / 2, 0, 3), 1.2, old);
    b.box(x - wd * 0.2, 0, 0.02, x + wd * 0.2, hh * 0.4, 0.4, dk);
    for (let i = 0; i < 40; i++) { const t = ((i * 0.618) % 1) - 0.5, y = ((i * 0.381) % 1) * hh * 0.7 + hh * 0.2, r = 0.25 + ((i * 0.77) % 1) * 0.5; b.dome(x + t * wd * (1 - y / hh), y, 1.2 + ((i * 0.53) % 1), r, i % 9 === 0 ? 'mosaic#5a8a4a' : old, { seg: 6, steps: 2, h: r * 1.6 }); }
  }
  spire(0, -1, 40, 2, 'mosaic#4a7a3a', 'mosaic#3a6a2a');
  // the crossing: the evangelists, Mary with her star, and above all the tower of the cross
  const Z = -25;
  for (const [x, z] of [[-8, Z - 8], [8, Z - 8], [-8, Z + 8], [8, Z + 8]]) spire(x, z, 92, 3.4, pale, 'mosaic#e8d8a0');
  spire(0, Z - 18, 96, 3.8, pale, 'mosaic#c8e0f0');
  b.lathe(0, 96 + 9, Z - 18, [[0.05, 0], [1.6, 1.6], [0.05, 3.2]], { l: 'window', c: '#f4f8ff', glow: 1.6 }, { seg: 6, flat: true });
  b.lathe(0, 30, Z, [[8, 0], [6.6, 22], [5, 48], [3.4, 72], [2.4, 84]], pale, { seg: 16, flat: true });
  for (let y = 44; y < 110; y += 5) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + y * 0.07, r = y < 78 ? lerp(7, 4.4, (y - 44) / 34) : lerp(4.4, 2.6, (y - 78) / 32); b.at(0, y, Z, a, () => b.box(-r * 0.2, 0, r * 0.9, r * 0.2, 2.6, r * 1.02, dk)); }
  // the great white cross of four arms
  const C = { l: 'mosaic', c: '#f8f8ff', glow: 0.35, rough: 0.15, metal: 0.3 };
  b.box(-1.3, 114, Z - 1.3, 1.3, 132, Z + 1.3, C);
  b.box(-6.2, 123, Z - 1.3, 6.2, 126.4, Z + 1.3, C, { bottom: true }).box(-1.3, 123, Z - 6.2, 1.3, 126.4, Z + 6.2, C, { bottom: true });
  b.pyramid(0, 132, Z, 2.6, 2.6, 2.6, C);
  // one crane, because the work is never quite over
  b.beam(V(19, 0, -30), V(19, 74, -30), 0.9, 'metal#c8b040').beam(V(19, 73, -30), V(-2, 77, -42), 0.6, 'metal#c8b040').beam(V(19, 73, -30), V(25, 72, -26), 0.8, 'metal#c8b040').box(23.6, 70, -27.4, 26.4, 72, -24.6, 'concrete#8a8478');
}
// the gate lodges of the hill park: gingerbread stone with tiled roofs
function lodge(b, v) {
  const st = 'rubble#c8a070', w = 'mosaic#f4f0e4';
  b.box(-4, -3, -3.5, 4, 5, 3.5, st);
  for (const x of [-2, 2]) b.box(x - 0.8, 1.2, 3.5, x + 0.8, 3.4, 3.56, 'window').cyl(x, 3.4, 3.5, 0.8, 0.8, 0.06, 'window', { seg: 12 });
  b.box(-0.8, 0, 3.5, 0.8, 2.6, 3.58, 'door#5a3420');
  // the soft, iced roof
  const roof = [[5.0, 0], [4.6, 0.7], [3.2, 2.0], [2.4, 3.0], [1.2, 3.7], [0.3, 4.0]];
  b.lathe(0, 5, 0, roof, v ? 'mosaic#c87840' : w, { seg: 18 });
  b.lathe(0, 4.8, 0, [[5.2, 0], [5.2, 0.4]], v ? w : 'mosaic#3a7ab0', { seg: 18 });
  for (let i = 0; i < 30; i++) { const a = i * 2.39996, r = 1 + ((i * 0.618) % 1) * 3.4; b.dome(Math.cos(a) * r, 5 + 4 * (1 - r / 5) - 0.2, Math.sin(a) * r, 0.34, ['mosaic#3a7ab0', 'mosaic#c8483a', 'mosaic#e8b030', 'mosaic#4a9a6a'][i % 4], { seg: 7, steps: 2, h: 0.2 }); }
  const tx = v ? -2.4 : 2.4;
  b.cyl(tx, 7, -0.5, 1.0, 0.8, v ? 6 : 8, v ? w : 'mosaic#3a7ab0', { seg: 10 });
  for (let k = 0; k < (v ? 3 : 4); k++) b.cyl(tx, 8 + k * 1.8, -0.5, 1.05, 1.02, 0.7, k % 2 ? 'mosaic#3a7ab0' : w, { seg: 10 });
  b.dome(tx, v ? 13 : 15, -0.5, 1.15, v ? 'mosaic#c8483a' : w, { seg: 12, steps: 4, h: 1.7 });
  b.box(tx - 0.08, v ? 14.5 : 16.5, -0.58, tx + 0.08, v ? 16 : 18, -0.42, 'mosaic#f4f0e4').box(tx - 0.55, v ? 15.3 : 17.3, -0.58, tx + 0.55, v ? 15.46 : 17.46, -0.42, 'mosaic#f4f0e4');
}
// the winding bench of broken tile
function mosaicBench(b, rnd) {
  const cols = ['#3a7ab0', '#c8483a', '#e8b030', '#4a9a6a', '#f4f0e4', '#e87a30'];
  const Z = (x) => Math.sin(x * 0.62) * 1.5;
  const n = 56;
  for (let i = 0; i < n; i++) {
    const x0 = -18 + (i / n) * 36, x1 = -18 + ((i + 1) / n) * 36, z0 = Z(x0), z1 = Z(x1), c = cols[Math.floor(i / 3 + rnd()) % 6];
    b.quad(V(x0, 0.5, z0 + 0.55), V(x1, 0.5, z1 + 0.55), V(x1, 0.5, z1), V(x0, 0.5, z0), 'mosaic#f4f0e4');
    b.quad(V(x0, -3, z0 + 0.55), V(x1, -3, z1 + 0.55), V(x1, 0.5, z1 + 0.55), V(x0, 0.5, z0 + 0.55), `mosaic${cols[(i * 7) % 6]}`, { double: true });
    b.quad(V(x0, 0.5, z0), V(x1, 0.5, z1), V(x1, 1.25, z1 - 0.2), V(x0, 1.25, z0 - 0.2), `mosaic${c}`);
    b.beam(V(x0, 1.3, z0 - 0.28), V(x1, 1.3, z1 - 0.28), 0.22, `mosaic${cols[(Math.floor(i / 2) * 5 + 2) % 6]}`);
    b.quad(V(x0, 1.3, z0 - 0.35), V(x1, 1.3, z1 - 0.35), V(x1, -3, z1 - 0.35), V(x0, -3, z0 - 0.35), 'rubble#c8a070', { double: true });
  }
}
function mosaicLizard(b) {
  const cols = ['mosaic#3a7ab0', 'mosaic#e8b030', 'mosaic#4a9a6a', 'mosaic#e87a30'];
  b.box(-1.6, -0.3, -1.2, 1.6, 0.9, 1.4, 'rubble#c8a070').box(-1.75, 0.9, -1.35, 1.75, 1.1, 1.55, 'mosaic#f4f0e4');
  const ball = new THREE.SphereGeometry(1, 12, 8);
  const blob = (x, y, z, rx, ry, rz, m) => b.mesh(ball, m, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(rx, ry, rz)));
  for (let i = 0; i < 14; i++) {
    const t = i / 13, x = Math.sin(t * 4.5) * 0.35, z = -1.1 + t * 2.7, y = 1.35 + 0.45 * Math.sin(t * Math.PI) - (t > 0.85 ? (t - 0.85) * 2 : 0), r = 0.16 + 0.3 * Math.sin(Math.PI * Math.min(1, t * 1.05));
    blob(x, y, z, r, r * 0.75, 0.22, cols[i % 4]);
    if (i === 4 || i === 9) for (const s of [-1, 1]) b.beam(V(x, y - 0.1, z), V(x + s * 0.7, 1.12, z + 0.12), 0.18, cols[(i + 1) % 4]);
    blob(x, y + r * 0.72, z, 0.08, 0.08, 0.08, 'mosaic#f4f0e4');
  }
  for (const s of [-1, 1]) blob(Math.sin(4.5) * 0.35 + s * 0.16, 1.28, 1.72, 0.07, 0.07, 0.07, 'paint#1a1410');
  ball.dispose();
}
// the covered market under its roof of coloured hexagons
function market(b, rnd) {
  b.box(-17, -2, -9, 17, 5.2, 0, 'plaster#f0e8da', { top: false });
  for (let x = -14; x <= 14; x += 5.6) { b.quad(V(x - 2, 0.1, 0.05), V(x + 2, 0.1, 0.05), V(x + 2, 3.2, 0.05), V(x - 2, 3.2, 0.05), 'shop'); for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI, c = ((k + 1) / 8) * Math.PI; b.beam(V(x + Math.cos(a) * 2, 3.2 + Math.sin(a) * 1.4, 0.15), V(x + Math.cos(c) * 2, 3.2 + Math.sin(c) * 1.4, 0.15), 0.24, 'wood#7a5030'); } }
  const cols = ['#c8382a', '#e87a20', '#f4c020', '#5aa040', '#2a7a9a', '#8a4a8a', '#f4ecd8', '#d85a80'];
  const Y = (x, z) => 6.4 + 1.5 * Math.sin(x * 0.45) + 0.7 * Math.sin(z * 0.7 + 1);
  for (let x = -18; x < 18; x += 1.2) for (let z = -10; z < 2; z += 1.2) {
    const c = cols[Math.floor(Math.abs(Math.sin(Math.floor(x / 3.6) * 12.9 + Math.floor((z + x * 0.3) / 3) * 78.2) * 437.5)) % 8];
    b.quad(V(x, Y(x, z + 1.2), z + 1.2), V(x + 1.2, Y(x + 1.2, z + 1.2), z + 1.2), V(x + 1.2, Y(x + 1.2, z), z), V(x, Y(x, z), z), `mosaic${c}`, { double: true });
  }
  for (let x = -17; x <= 17; x += 4.25) b.beam(V(x, 0, 1.6), V(x, Y(x, 1.6), 1.6), 0.18, 'metal#c8c4bc');
}

function bcInit(assets, kit) {
  const T = toolbox(assets, kit, 707, 'bc');
  const P = T.parts;
  const boardIt = board(kit, { bg: '#f4ecd8', fg: '#2a2a2a' });
  const signs = {
    forn: boardIt('FORN DE PA', { bg: '#5a3020', fg: '#f4e8c8', w: 2.4 }), farm: boardIt('FARMÀCIA', { bg: '#ffffff', fg: '#1a8a4a', w: 2.2 }),
    llib: boardIt('LLIBRERIA', { bg: '#1c3a5a', fg: '#f4ecd8', w: 2.2 }), xur: boardIt('XURRERIA · XOCOLATA', { bg: '#8a2a1a', fg: '#ffe8a0', w: 2.8 }),
    mer: boardIt('MERCAT DE SANTA CATERINA', { w: 3.6, size: 0.24 }), gelat: boardIt('ORXATERIA · GELATS', { bg: '#f8f4e8', fg: '#1a6a8a', w: 2.8 }),
    xir: boardIt('XIRINGUITO', { bg: '#1c6a8a', fg: '#ffffff', w: 2.2 }),
  };
  [signs.forn, signs.farm, signs.llib, signs.xur].forEach((sg, v) => T.green(`shop${v}`, (b, s) => eixample(b, s, kit.rng(170 + v), v, sg)));
  [0, 1, 2, 3].forEach((v) => T.green(`e${v}`, (b, s) => eixample(b, s, kit.rng(180 + v), v, null)));
  for (let v = 0; v < 3; v++) T.make(`far${v}`, (b) => bcFar(b, kit.rng(190 + v), v));
  for (let v = 0; v < 3; v++) T.green(`g${v}`, (b, s) => gothicHouse(b, s, kit.rng(175 + v), v));
  T.make('column', column);
  T.make('bisbe', (b) => bisbe(b, 3.2));
  T.make('seu', gothicCathedral);
  T.green('flors', (b, s) => flowerStall(b, s, kit.rng(191)));
  T.make('arc', arcTriomf);
  T.make('drac', (b) => dragonHouse(b, kit.rng(192)));
  T.make('ona', waveHouse);
  T.make('basilica', basilica);
  T.make('lodge0', (b) => lodge(b, 0));
  T.make('lodge1', (b) => lodge(b, 1));
  T.make('banc', (b) => mosaicBench(b, kit.rng(193)));
  T.make('lizard', mosaicLizard);
  T.make('mercat', (b) => { market(b, kit.rng(194)); b.sign(signs.mer, 0, 4.7, 0.2, { width: 6 }); });
  T.make('quiosc', (b) => {
    b.cyl(0, -0.2, 0, 1.3, 1.3, 1.2, 'metal#2f4a40', { seg: 8 });
    b.cyl(0, 1.0, 0, 1.22, 1.22, 1.4, 'shop', { seg: 8, cap: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; b.beam(V(Math.sin(a) * 1.3, 1, Math.cos(a) * 1.3), V(Math.sin(a) * 1.3, 2.5, Math.cos(a) * 1.3), 0.08, 'metal#2f4a40'); }
    b.cyl(0, 2.4, 0, 1.75, 1.75, 0.22, 'metal#2f4a40', { seg: 8 }).dome(0, 2.6, 0, 1.4, 'metal#3a5a4c', { seg: 8, steps: 4, h: 0.85 }).cyl(0, 3.4, 0, 0.1, 0.04, 0.5, 'metal#c8a040', { seg: 6 });
  });
  T.make('xiringuito', (b) => {
    b.box(-3.4, -0.6, -2.6, 3.4, 0.12, 2.6, 'wood#b89468');
    b.box(-2, 0.1, -2.4, 2, 2.6, -0.8, 'wood#e8e0cc');
    b.box(-2.05, 1.1, -0.82, 2.05, 1.22, -0.45, 'wood#8a6038');
    b.quad(V(-1.8, 1.25, -0.79), V(1.8, 1.25, -0.79), V(1.8, 2.2, -0.79), V(-1.8, 2.2, -0.79), 'shop');
    for (const x of [-3.2, 3.2]) for (const z of [-2.4, 2.4]) b.beam(V(x, 0, z), V(x, 2.9, z), 0.1, 'wood#8a6a48');
    b.box(-3.5, 2.9, -2.7, 3.5, 3.0, 2.7, 'thatch#c8a868', { bottom: true });
    b.sign(signs.xir, 0, 2.65, -0.7, { width: 2.6 });
    for (const x of [-2.2, 2.2]) bistro(b, x, 1.2, { chair: 'wood#2a7a9a', cloth: '#f4f0e4' });
  });
  T.make('orxata', (b) => { stall(b, kit.rng(195), { goods: ['#f4ecd8'], cloth: '#1a6a8a', sign: signs.gelat, size: 0.01 }); for (let i = 0; i < 9; i++) b.cyl(-1 + i * 0.25, 0.9, 0.25, 0.07, 0.09, 0.22, 'glass#f4ecd8', { seg: 9 }); });
  T.make('net', (b) => {
    for (const x of [-4.5, 4.5]) b.beam(V(x, -0.4, 0), V(x, 2.5, 0), 0.12, 'wood#d8d0c0');
    for (let y = 1.55; y <= 2.4; y += 0.17) b.beam(V(-4.5, y, 0), V(4.5, y, 0), 0.015, 'metal#e8e8e8');
    for (let x = -4.3; x < 4.5; x += 0.2) b.beam(V(x, 1.55, 0), V(x, 2.4, 0), 0.012, 'metal#e8e8e8');
  });
  T.make('towel', (b) => { b.box(-0.5, 0, -0.9, 0.5, 0.03, 0.9, 'fabric#e8504a').box(-0.5, 0.03, -0.3, 0.5, 0.04, 0.3, 'fabric#f4f0e4'); });
  T.make('umb0', (b) => parasol(b, 0, 0, '#e8b030', { r: 1.3, h: 2.1, alt: '#f4f0e4' }));
  T.make('umb1', (b) => parasol(b, 0, 0, '#2a8aa8', { r: 1.3, h: 2.2, alt: '#f4f0e4' }));
  T.make('cafe', (b) => bistro(b, 0, 0, { cloth: '#f4f0e4', chair: 'metal#c8ccd0' }));
  T.make('lamp', (b) => {
    // the double iron street lamp of the promenades
    const iron = 'metal#1c2420';
    b.cyl(0, -0.3, 0, 0.26, 0.18, 1.1, iron, { seg: 8 }).cyl(0, 0.8, 0, 0.09, 0.07, 3.8, iron, { seg: 7 });
    for (const s of [-1, 1]) { b.beam(V(0, 4.3, 0), V(s * 0.55, 4.55, 0), 0.06, iron).beam(V(s * 0.55, 4.55, 0), V(s * 0.7, 4.3, 0), 0.05, iron); b.cyl(s * 0.7, 3.95, 0, 0.11, 0.18, 0.32, { l: 'window', c: '#ffe8b0', glow: 1.6 }, { seg: 8 }).dome(s * 0.7, 4.27, 0, 0.2, iron, { seg: 8, steps: 3 }); }
    b.dome(0, 4.6, 0, 0.16, iron, { seg: 8, steps: 3, h: 0.4 });
  });
  T.make('bench', (b) => bench(b, 0, 0, 'wood#6a4a30'));
  T.make('yacht', (b) => sailboat(b, { len: 11 }));
  T.make('barca', (b) => gozzo(b, { hull: '#f4f2ea', band: '#c83a2a', len: 6 }));

  const BLOCK = 112;
  const populate = (f) => {
    const half = f.half;
    along(f, (b, at) => {
      const Q = (s, d, dy = 0) => at(s, d, f.roadY(s) + dy);
      for (let s = f.s0; s < f.s0 + f.length; s += 2) {
        const seg = f.segmentAt(s);
        if (seg.id === 'barceloneta') {
          // the low promenade wall above the sand
          b.quad(Q(s, -12.6, -0.3), Q(s + 2, -12.6, -0.3), Q(s + 2, -12.6, 0.45), Q(s, -12.6, 0.45), 'stone#e0d4bc', { double: true });
          b.quad(Q(s, -13.1, 0.45), Q(s, -12.6, 0.45), Q(s + 2, -12.6, 0.45), Q(s + 2, -13.1, 0.45), 'stone#ece2cc', { double: true });
          b.quad(Q(s, -13.1, -1), Q(s + 2, -13.1, -1), Q(s + 2, -13.1, 0.45), Q(s, -13.1, 0.45), 'stone#e0d4bc', { double: true });
        }
        // the square paving tiles with their four-petal flower
        if ((seg.id === 'eixample' || seg.id === 'arc') && s % 4 === 0) for (const side of [-1, 1]) {
          const d = side * (half + 1.7);
          for (let k = 0; k < 4; k++) {
            const a = (k / 4) * TAU, c = a + TAU / 8, e = a - TAU / 8;
            b.quad(Q(s, d, 0.125), Q(s + Math.cos(e) * 0.42, d + Math.sin(e) * 0.42, 0.125), Q(s + Math.cos(a) * 0.72, d + Math.sin(a) * 0.72, 0.125), Q(s + Math.cos(c) * 0.42, d + Math.sin(c) * 0.42, 0.125), 'paving#8a867e', { double: true });
          }
        }
      }
    });
    // the beach: parasols and towels down to the water
    grid(f, 5.5, 1, (s, i) => {
      if (f.segmentAt(s).id !== 'barceloneta') return;
      for (let k = 0; k < 4; k++) {
        const d = -(half + 16 + k * 6.5 + hash(i * 3 + k) * 4);
        if (hash(i * 7.7 + k * 2.1) < 0.34 && f.free(s, d, 1.5)) {
          f.put(`bc_umb${Math.abs(i + k) % 2}`, s, d, { sink: 0.1, scale: 0.9 + hash(i + k) * 0.2 });
          f.put('bc_towel', s + 1.4, d + 0.4, { rot: hash(i * k) * 3, sink: -0.02, y: f.groundY(s + 1.4, d + 0.4) + 0.02 });
        }
      }
    });
    // the chamfered blocks of the Eixample, and the older streets
    grid(f, 14, 5, (s, i) => {
      const id = f.segmentAt(s).id;
      if (id !== 'eixample' && id !== 'arc' && id !== 'barceloneta' && id !== 'port') return;
      const m = ((s % BLOCK) + BLOCK) % BLOCK, pave = f.segmentAt(s).pavement;
      for (const side of [-1, 1]) {
        if (side < 0 && (id === 'barceloneta' || id === 'port')) continue;
        const d = side * (half + pave + 2.2);
        const v = (hash(i * 5.3 + side) * 4) | 0;
        if (id === 'eixample' && (m < 14 || m > BLOCK - 14)) {
          // the cut corners that open each crossing
          if (m < 14 && f.free(s + 4, d + side * 4, 6)) f.put(`bc_e${v}`, s + 4, d + side * 4.6, { face: 'road', rot: side * 0.7, y: f.roadY(s) - 0.15 });
          else if (m > BLOCK - 14 && f.free(s - 4, d + side * 4, 6)) f.put(`bc_e${v}`, s - 4, d + side * 4.6, { face: 'road', rot: -side * 0.7, y: f.roadY(s) - 0.15 });
          continue;
        }
        const tall = id === 'arc' ? 0.95 : 1;
        if (f.free(s, d + side * 4, 6)) f.put(hash(i + side * 3) < 0.3 ? `bc_shop${v}` : `bc_e${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.15, scale: [1.02, tall * (0.94 + hash(i * 2 + side) * 0.14), 1] });
        for (let row = 1; row < 4; row++) {
          const d2 = d + side * (row * 17 + 3);
          if (hash(i * 9.1 + row * 4.7 + side) < 0.7 && f.free(s, d2, 7)) f.put(`bc_far${Math.abs(i + row) % 3}`, s + row * 3, d2, { face: 'road', y: f.roadY(s) - 0.2, color: BC_WALLS[(hash(i * 2 + row * 5.7 + side) * 8) | 0], scale: [1, 0.85 + hash(i + row) * 0.3, 1] });
        }
      }
    });
    // the lanes of the old quarter, houses wall to wall
    grid(f, 7, 2, (s, i) => {
      const seg = f.segmentAt(s);
      if (seg.id !== 'gotic') return;
      for (const side of [-1, 1]) {
        const d = side * (half + seg.pavement + 4.4), v = (hash(i * 5.3 + side) * 3) | 0;
        if (f.free(s, d, 3.4)) f.put(`bc_g${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.15, scale: [7.1 / [6.8, 7.6, 6.2][v], 0.9 + hash(i * 2 + side) * 0.2, 1] });
        if (i % 2 === 0 && f.free(s, d + side * 14, 5)) f.put(`bc_far${Math.abs(i) % 3}`, s, d + side * 16, { face: 'road', y: f.roadY(s) - 0.2, color: BC_WALLS[(hash(i + side) * 8) | 0] });
      }
    });
    grid(f, 21, 9, (s) => {
      const seg = f.segmentAt(s);
      if (seg.id === 'gotic') return;
      for (const side of [-1, 1]) if (f.free(s, side * (half + 0.9), 0.5)) f.put('bc_lamp', s, side * (half + 0.8), { y: f.roadY(s) - 0.1, rot: f.heading(s) });
    });
  };

  const put = (f, name, ds, d, o = {}) => f.put(name, f.at + ds, d, o);
  const plant = (f, kind, ds, d, h, o = {}) => { const lib = f.route.lib.forest; if (lib) plantTree(f, kind, f.roadX(f.at + ds) + d, (o.y ?? f.groundY(f.at + ds, d)) - 0.2, -(f.at + ds - f.zero), h, { rot: ds % 7, width: o.w || 1, pick: Math.abs(ds * 0.37 + d) % 1 }); };
  const floating = (f, list) => {
    const meshes = list.map(([name, ds, d, rot]) => f.add(new THREE.Mesh(P[name].geometry, P[name].material), f.at + ds, d, { y: 0.02, rot }));
    return { update: ({ t }) => meshes.forEach((m, i) => { m.position.y = 0.02 + 0.08 * Math.sin(t * 1.1 + i * 1.7); }) };
  };
  const events = {
    platja(f) { put(f, 'bc_net', 10, -(f.half + 24), { rot: Math.PI / 2 + 0.3 + f.heading(f.at), y: f.groundY(f.at + 10, -(f.half + 24)) }); put(f, 'bc_net', 34, -(f.half + 30), { rot: Math.PI / 2 - 0.2, y: f.groundY(f.at + 34, -(f.half + 30)) }); },
    velers(f) { return floating(f, Array.from({ length: 8 }, (_, i) => [i % 3 ? 'bc_yacht' : 'bc_barca', i * 20 + f.rnd() * 14, -(f.half + 80 + f.rnd() * 160), f.rnd() * 6])); },
    xiringuito(f) { const d = -(f.half + 15); put(f, 'bc_xiringuito', 6, d, { face: 'road', y: f.roadY(f.at + 6) - 0.5 }); for (const ds of [-2, 15]) plant(f, 'palm', ds, -(f.half + 10), 7); },
    palmeres(f) { for (let i = 0; i < 9; i++) for (const side of [-1, 1]) plant(f, 'palm', i * 8, side * (f.half + 4.4), 8 + (i % 3), { y: f.roadY(f.at + i * 8) }); },
    colom(f) {
      put(f, 'bc_column', 30, f.half + 22, { y: f.roadY(f.at + 30) - 0.3 });
      return floating(f, Array.from({ length: 14 }, (_, i) => [i % 4 === 3 ? 'bc_barca' : 'bc_yacht', -10 + i * 8, -(f.half + 62 + (i % 2) * 10), Math.PI / 2]));
    },
    pont(f) { f.put('bc_bisbe', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    seu(f) {
      const d = f.half + 14;
      put(f, 'bc_seu', 14, d, { face: 'road', y: f.roadY(f.at + 14) - 0.2 });
    },
    placa(f) {
      const y = f.roadY(f.at + 8) - 0.15;
      for (let i = 0; i < 5; i++) { put(f, 'bc_cafe', 2 + i * 3.6, -(f.half + 4), { y, rot: i }); if (i % 2 === 0) put(f, 'bc_umb0', 3.6 + i * 3.6, -(f.half + 4.6), { y }); }
      for (const ds of [-2, 22]) plant(f, 'palm', ds, -(f.half + 6), 8, { y });
    },
    flors(f, p) { const side = p.side || 1; for (let i = 0; i < 3; i++) put(f, 'bc_flors', 2 + i * 5.4, side * (f.half + 3.4), { face: 'road', y: f.roadY(f.at + 2 + i * 5.4) - 0.1 }); },
    quiosc(f, p) { const side = p.side || 1; put(f, 'bc_quiosc', 4, side * (f.half + 3.2), { y: f.roadY(f.at + 4) - 0.1 }); put(f, 'bc_bench', 10, side * (f.half + 3), { face: 'road', y: f.roadY(f.at + 10) - 0.1 }); },
    mercat(f) { put(f, 'bc_mercat', 20, -(f.half + 9), { face: 'road', y: f.roadY(f.at + 20) - 0.2 }); },
    arc(f) {
      f.put('bc_arc', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) });
      for (let i = 1; i < 8; i++) for (const side of [-1, 1]) plant(f, 'palm', i * 11, side * (f.half + 5), 9, { y: f.roadY(f.at + i * 11) });
    },
    drac(f) { put(f, 'bc_drac', 10, -(f.half + 6), { face: 'road', y: f.roadY(f.at + 10) - 0.15 }); put(f, 'bc_shop2', 25, -(f.half + 6), { face: 'road', y: f.roadY(f.at + 25) - 0.15 }); put(f, 'bc_e3', -6, -(f.half + 6), { face: 'road', y: f.roadY(f.at - 6) - 0.15, scale: [1.1, 0.95, 1] }); },
    pedrera(f) { put(f, 'bc_ona', 16, f.half + 7.5, { face: 'road', y: f.roadY(f.at + 16) - 0.15 }); },
    basilica(f) {
      // across a small park with its pond, so the whole height can be seen
      const d = -(f.half + 62), s = f.at + 290;
      // the gardens in front of it: lawns between gravel walks
      const x0 = f.roadX(f.at);
      f.build((b) => {
        const Q = (q, o) => V(f.roadX(f.at + q) - o - x0, f.roadY(f.at + q) - 0.24, -q);
        for (let q = 0; q < 350; q += 5) if (q % 45 > 6) for (const [a, c] of [[f.half + 6.5, f.half + 18], [f.half + 21, f.half + 44]]) b.quad(Q(q, c), Q(q, a), Q(q + 5, a), Q(q + 5, c), 'leaf#66863a', { double: true });
      }, f.at, 0, { y: 0 });
      put(f, 'bc_basilica', 290, d, { y: f.roadY(s) - 0.3, rot: Math.PI / 2 - 0.55 });
      // the church stands among gardens: plane trees along the walks and round its flanks
      for (let q = 12; q < 345; q += 11) {
        plant(f, 'broad', q, -(f.half + 19.5 + (q % 3)), 6 + (q % 4) * 0.7);
        if (Math.abs(q - 290) > 45) plant(f, 'broad', q + 5, -(f.half + 46 + (q % 5)), 8 + (q % 3));
        if (q % 2) plant(f, 'broad', q + 2, -(f.half + 100 + (q % 13)), 9);
      }
      f.build((b) => b.quad(V(-22, 0, 10), V(22, 0, 10), V(22, 0, -10), V(-22, 0, -10), 'glass#4a7a78'), s - 20, -(f.half + 22), { y: f.roadY(s) - 0.22, face: 'road' });
      for (let i = 0; i < 30; i++) plant(f, i % 5 === 3 ? 'palm' : 'broad', 10 + i * 11, -(f.half + 8 + (i % 3) * 2 + (i % 4 === 2 ? 22 : 0)), 4.5 + (i % 3), { y: f.roadY(f.at + 10 + i * 11) });
    },
    guell(f) {
      const y = f.roadY(f.at + 8) - 0.3;
      put(f, 'bc_lodge0', 4, f.half + 9, { face: 'road', y });
      put(f, 'bc_lodge1', 24, f.half + 9, { face: 'road', y: f.roadY(f.at + 24) - 0.3 });
      for (const ds of [-8, 14, 36]) plant(f, 'palm', ds, f.half + 7, 8);
    },
    lizard(f) {
      put(f, 'bc_lizard', 4, f.half + 3.8, { y: f.roadY(f.at + 4) - 0.1, rot: -Math.PI / 2 - 0.5 });
      for (let i = 0; i < 8; i++) plant(f, i % 2 ? 'palm' : 'pine', -6 + i * 5, f.half + 9 + (i % 3) * 3, 7 + (i % 3));
    },
    banc(f) {
      const s = f.at + 18, y = f.roadY(s) - 0.15;
      put(f, 'bc_banc', 18, -(f.half + 5), { face: 'road', y });
      for (const ds of [-4, 40]) plant(f, 'pine', ds, -(f.half + 8), 9, { y });
    },
  };

  return {
    parts: P, populate, events,
    backdrop(b) {
      // the Collserola ridge with its hilltop church, and Montjuic over the harbour
      b.range({ r0: 1500, r1: 2200, na: 900, nr: 14, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.3) * b.inland(th) * (60 + 90 * Math.max(0, b.fbm(x / 520, z / 520) + 0.25) + 110 * Math.exp(-((b.angle(th, -62 * b.DEG) / 0.14) ** 2))) },
        { rock: '#9a9078', veg: '#46603c', vegLine: 260, vegAmt: 0.9, haze: 0.55, bump: 0.3 }, -24);
      b.range({ r0: 850, r1: 1150, na: 720, nr: 12, height: (x, z, th, t) => b.crest(t, x, z) * Math.exp(-((b.angle(th, -128 * b.DEG) / 0.3) ** 2)) * (70 + 18 * b.fbm(x / 200, z / 200)) },
        { rock: '#a89878', veg: '#46603a', vegLine: 80, vegAmt: 0.85, haze: 0.4, bump: 0.5 }, -14);
    },
  };
}

const BC_PAVE = { pave: ['paving', [1.1, 1.06, 0.98]], verge: ['paving', [1.02, 0.96, 0.86]], land: ['paving', [0.9, 0.84, 0.74]] };
const BC_SAND = { pave: ['paving', [1.2, 1.1, 0.94]], verge: ['paving', [1.15, 1.04, 0.86]], land: ['sand', [1.1, 0.98, 0.74]], shore: ['sand', [0.9, 0.8, 0.62]] };
const BC_HILL = { verge: ['soil', [1.2, 1.0, 0.72]], land: ['meadow', [1.0, 1.05, 0.6]], pave: ['paving', [1.15, 1.0, 0.8]] };

const BARCELONA = {
  id: 'es-barcelona', country: 'Tây Ban Nha', name: 'Barcelona', flag: '🇪🇸', continent: 'europe', leftHand: false,
  blurb: 'Bãi biển Barceloneta, phố Gô-tích, nhà Modernisme và vườn gạch men trên đồi',
  kind: ['city', 'coast', 'old-town'], season: 'spring',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.1, surface: 'asphalt', bend: 0.45, height: BC_H, markings: { centre: 'dashed-white', edge: 'white' } },
  water: { level: 0, color: '#1a6c8c', mix: 0.66, waves: 0.55 },
  times: { sunset: 5, day: 4, night: 3, dawn: 1 },
  weather: { clear: 8, overcast: 1, rain: 0.5, storm: 0.2, snow: 0, fog: 0.2 },
  air: { tint: '#e0d4c8', mix: 0.12, near: 260, far: 1900 },
  life: ['gulls'],
  traffic: { density: 0.5, mix: { taxi: 2.2, hatch: 3, sedan: 1, suv: 1, van: 1, bus: 0.7, scooter: 3, moto: 1.4, bicycle: 1.2 } },
  people: { density: 0.6, dress: ['áo phông và quần short', 'váy mùa hè', 'áo sọc xanh đỏ', 'giày espadrille', 'mũ lưỡi trai du khách'], activities: ['chơi bóng chuyền bãi biển', 'đạp xe', 'trượt ván', 'mua hoa', 'uống cà phê ngoài hiên', 'nhảy sardana', 'chụp ảnh nhà thờ'] },
  signs: { style: 'vienna', lang: 'ca', name: 'L’EIXAMPLE', alt: 'Barcelona', board: { bg: '#ffffff', fg: '#111111' } },
  authentic: {
    platja: 'Bãi biển Barceloneta với lưới bóng chuyền',
    velers: 'Thuyền buồm ngoài khơi',
    xiringuito: 'Quán xiringuito trên cát',
    palmeres: 'Hàng cọ đại lộ ven biển',
    colom: 'Cột tượng đài nhà hàng hải ở cảng cũ Port Vell',
    pont: 'Cầu nối kiểu tân Gô-tích trong khu phố Gòtic',
    seu: 'Mặt tiền và tháp chóp nhà thờ chính toà Gô-tích',
    placa: 'Quảng trường nhỏ có quán cà phê',
    flors: 'Sạp hoa kiểu đại lộ La Rambla',
    quiosc: 'Ki-ốt báo sắt xanh',
    mercat: 'Chợ mái ngói lục giác nhiều màu Santa Caterina',
    arc: 'Khải hoàn môn gạch đỏ kiểu Mudéjar',
    drac: 'Ngôi nhà mái vảy rồng kiểu Gaudí trên Passeig de Gràcia',
    pedrera: 'Mặt đá lượn sóng và ống khói chiến binh',
    basilica: 'Vương cung thánh đường Sagrada Família với tháp Thánh giá',
    guell: 'Hai nhà cổng mái gạch men ở công viên trên đồi',
    lizard: 'Thằn lằn khảm gạch vỡ (trencadís)',
    banc: 'Ghế đá lượn sóng khảm gạch trên đài ngắm thành phố',
    birds: 'Bồ câu trên quảng trường',
    orxata: 'Quầy orxata và kem',
  },
  route: {
    length: 5600, limit: 50,
    zones: [{ from: 0, limit: 50 }, { from: 1500, limit: 30 }, { from: 2350, limit: 50 }, { from: 4350, limit: 35 }],
    blend: 70,
    segments: [
      { at: 0, id: 'barceloneta', name: 'Bãi biển Barceloneta', terrain: sides(bcBeach, bcCity), ground: BC_SAND, pavement: 3, kerb: '#e4dccc',
        plants: [{ kind: 'palm', every: 11, jitter: 1, d: [8, 8.4], side: 'left', h: [7, 10] }] },
      { at: 850, id: 'port', name: 'Cảng cũ Port Vell', terrain: sides(dmQuay, bcCity), ground: BC_PAVE, pavement: 3, kerb: '#e4dccc',
        plants: [{ kind: 'palm', every: 13, jitter: 1, d: [9, 9.4], side: 'left', h: [7, 10] }, { kind: 'broad', every: 16, jitter: 2, d: [6, 6.5], side: 'right', h: [7, 9] }] },
      { at: 1500, id: 'gotic', name: 'Khu phố Gòtic', terrain: sides(bcCity), ground: BC_PAVE, pavement: 2.8, kerb: '#d8ccb4',
        plants: [] },
      { at: 2350, id: 'arc', name: 'Passeig Lluís Companys', terrain: sides(bcCity), ground: BC_PAVE, pavement: 6.5, kerb: '#e4dccc',
        plants: [{ kind: 'broad', every: 15, jitter: 1, d: [8, 8.4], h: [8, 10] }, { kind: 'palm', every: 30, jitter: 1, d: [5, 5.2], h: [7, 9] }] },
      { at: 2950, id: 'eixample', name: 'L’Eixample', terrain: sides(bcCity), ground: BC_PAVE, pavement: 6.5, kerb: '#d8d4cc',
        plants: [{ kind: 'broad', every: 16, jitter: 0.5, d: [4.6, 4.9], h: [7, 9] }] },
      { at: 4400, id: 'guell', name: 'Công viên trên đồi', terrain: sides(bcParkL, bcPark), ground: BC_HILL, pavement: 2, kerb: '#d8ccb4',
        plants: [{ kind: 'pine', per100: 12, d: [12, 90], h: [7, 11] }, { kind: 'palm', per100: 5, d: [9, 40], h: [6, 10] }, { kind: 'cypress', per100: 4, d: [12, 70], h: [7, 11] }, { kind: 'bush', per100: 20, d: [6, 50], h: [0.8, 1.8] }, { kind: 'yellow', per100: 10, d: [5.6, 12], h: [0.2, 0.4] }, { kind: 'broad', per100: 6, d: [50, 160], side: 'left', h: [6, 10] }] },
    ],
    events: [
      { at: 90, span: 50, kind: 'platja', name: 'Bãi biển', clear: [-36, -14] },
      { at: 260, span: 150, kind: 'velers', name: 'Thuyền buồm ngoài khơi', lead: 900, trail: 300 },
      { at: 420, span: 14, kind: 'xiringuito', name: 'Xiringuito', clear: [-24, -9] },
      { at: 640, span: 70, kind: 'palmeres', name: 'Đại lộ cọ' },
      { at: 900, span: 60, kind: 'colom', name: 'Đài Colom và bến thuyền', clear: [12, 34], lead: 900, trail: 250 },
      { at: 1120, kind: 'birds', name: 'Mòng biển bến cảng', params: { species: 'gull', d: -30, count: 22, height: 12 } },
      { at: 1300, span: 12, kind: 'quiosc', name: 'Ki-ốt', params: { side: 1 }, clear: [2, 6] },
      { at: 1500, span: 18, kind: 'flors', name: 'Sạp hoa La Rambla', params: { side: -1 }, clear: [-7, -2] },
      { at: 1700, kind: 'pont', name: 'Cầu Bisbe', clear: [-10, 10], lead: 700 },
      { at: 1920, span: 30, kind: 'seu', name: 'Nhà thờ chính toà', clear: [3, 40], lead: 700 },
      { at: 2100, span: 22, kind: 'placa', name: 'Quảng trường Sant Jaume', clear: [-10, -2] },
      { at: 2280, span: 40, kind: 'mercat', name: 'Chợ Santa Caterina', clear: [-22, -3] },
      { at: 2500, kind: 'arc', name: 'Arc de Triomf', clear: [-14, 14], lead: 1000 },
      { at: 2750, span: 18, kind: 'flors', name: 'Hoa đầu hè', params: { side: 1 }, clear: [2, 7] },
      { at: 3000, span: 30, kind: 'drac', name: 'Casa Batlló', clear: [-20, -3], lead: 800 },
      { at: 3210, span: 32, kind: 'pedrera', name: 'La Pedrera', clear: [3, 22], lead: 800 },
      { at: 3400, span: 350, kind: 'basilica', name: 'Sagrada Família', clear: [-140, -6], lead: 1400, trail: 400 },
      { at: 3690, kind: 'birds', name: 'Bồ câu trước thánh đường', params: { species: 'pigeon', d: -16, count: 26, height: 7 } },
      { at: 3930, span: 18, kind: 'flors', name: 'Sạp hoa', params: { side: 1 }, clear: [2, 7] },
      { at: 4130, span: 22, kind: 'placa', name: 'Hiên cà phê', clear: [-10, -2] },
      { at: 4320, span: 12, kind: 'quiosc', name: 'Chân đồi', params: { side: 1 }, clear: [2, 6] },
      { at: 4520, span: 30, kind: 'guell', name: 'Công viên Güell', clear: [3, 18], lead: 700 },
      { at: 4740, span: 10, kind: 'lizard', name: 'Thằn lằn khảm gạch', clear: [2, 8] },
      { at: 4940, span: 38, kind: 'banc', name: 'Ghế khảm ngắm thành phố', clear: [-10, -2] },
      { at: 5150, span: 30, kind: 'guell', name: 'Nhà cổng phía trên', clear: [3, 18] },
      { at: 5320, span: 38, kind: 'banc', name: 'Đài ngắm hoàng hôn', clear: [-10, -2] },
      { at: 5480, span: 10, kind: 'lizard', name: 'Đài phun gạch men', clear: [2, 8] },
    ],
  },
  init: bcInit,
};

export const PLACES = [AMALFI, TOSCANA, SANTORINI, PROVENCE, LISBOA, DALMACIJA, BARCELONA];
