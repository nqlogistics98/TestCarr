// SOUTHERN EUROPE destination pack: Amalfi coast, Val d'Orcia, Santorini, Provence, Lisbon,
// Dalmatia, Barcelona, the Venetian lagoon. Everything here is original geometry; nothing is built
// until a place is chosen. Shared toolkit first, then one block per destination.
import * as THREE from 'three';
import * as terrain from './terrain.js';

const { sides, flat, clamp01, smooth, lerp, fbm, noise, ridged, hash, rng } = terrain;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const UP = V(0, 1, 0);
const COL = new Map();
const col = (h) => { let c = COL.get(h); if (!c) COL.set(h, (c = new THREE.Color(h))); return c; };
const pick = (rnd, list) => list[Math.min(list.length - 1, (rnd() * list.length) | 0)];
const range = (rnd, a, b) => a + (b - a) * rnd();
// chunk positions on a fixed grid, so rebuilding a chunk gives the same thing
const grid = (f, step, phase, fn) => { for (let s = Math.ceil((f.s0 - phase) / step) * step + phase; s < f.s0 + f.length; s += step) fn(s, Math.round((s - phase) / step)); };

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
function crag(soup, rnd, x, y, z, rx, ry, rz, tint = '#b4a48a', { veg = 0, detail = 5, rough = 0.34 } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, detail);
  const p = geo.attributes.position, seed = rnd() * 50, v = V(), c = col(tint);
  const pts = [];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = fbm(v.x * 1.7 + seed, v.y * 2.6 + v.z * 1.7, 3), m = fbm(v.z * 4.2 + seed * 2, v.x * 4.2 + v.y * 3, 2);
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
      const m = sum.get(key(pts[i + k])).clone().normalize().multiplyScalar(0.65).addScaledVector(n, 0.35).normalize();
      const g = veg ? clamp01(veg * (0.35 + m.y * 0.9 + 0.5 * noise(pts[i + k].x * 0.4 + seed, pts[i + k].z * 0.4))) : 0;
      soup.vert(pts[i + k], m, 0, 0, c, g);
    }
  }
  geo.dispose();
}

/* ============================ parts shared by the destinations ============================ */
function toolbox(assets, kit, seed, pk) {
  const atlas = kit.own(paintAtlas());
  const leafMat = kit.own(leafMaterial(atlas));
  const rockMat = kit.own(rockMaterial(assets.tex.rock));
  const parts = {};
  const solid = (name, fn) => { const [geometry, material] = kit.make(fn); parts[name] = { geometry, material }; return name; };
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

// a mesh that follows the road through one chunk: walls, parapets, rails, kerbs, pergolas
function along(f, fn) {
  const x0 = f.roadX(f.s0);
  const P = (s, d, y) => V(f.roadX(s) + d - x0, y, -(s - f.s0));
  const b = new f.kit.Builder();
  fn(b, P);
  if (!b.p.length) return;
  const [geometry, material] = b.part(f.kit);
  f.own(geometry);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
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
function farHouse(b, rnd, { w = 7, d = 7, floors = 2, fh = 3, wall = tintWall(), roof = 'tile', roofMat = 'tile#c9754a', win = 'window', base = 4 } = {}) {
  const H = floors * fh;
  b.box(-w / 2, -base, -d / 2, w / 2, H, d / 2, wall, { top: roof === 'flat' });
  for (let j = 0; j < floors; j++) for (let i = 0; i < 2; i++) {
    const x = -w / 4 + (i * w) / 2, y = j * fh + 0.9;
    b.quad(V(x - 0.55, y, d / 2 + 0.03), V(x + 0.55, y, d / 2 + 0.03), V(x + 0.55, y + 1.45, d / 2 + 0.03), V(x - 0.55, y + 1.45, d / 2 + 0.03), win);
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
  b.at(x, y, z, ry, () => {
    const m = `fabric${colour}`;
    b.lathe(0, 0, 0, [[0.09, 0], [0.11, 0.08], [0.07, 0.22], [0.04, 0.27]], m, { seg: 8 });
    b.dome(0, 0.3, 0.04, 0.065, m, { seg: 8, steps: 3 });
    b.lathe(0, 0.3, 0.04, [[0.001, -0.05], [0.065, 0]], m, { seg: 8 });
    for (const s of [-1, 1]) b.pyramid(s * 0.038, 0.35, 0.04, 0.04, 0.03, 0.055, m);
    b.beam(V(0.02, 0.03, -0.08), V(0.17, 0.02, 0.02), 0.035, m);
  });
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
function lemonPergola(b, soup, rnd) {
  for (const x of [-3, -1, 1, 3]) for (const z of [-2, 2]) b.cyl(x, -2.2, z, 0.075, 0.06, 4.8, 'wood#7a6248', { seg: 6 });
  for (const z of [-2, 0, 2]) b.beam(V(-3.4, 2.55, z), V(3.4, 2.55, z), 0.09, 'wood#6a5440');
  for (const x of [-3, -1, 1, 3]) b.beam(V(x, 2.62, -2.4), V(x, 2.62, 2.4), 0.08, 'wood#6a5440');
  for (let i = 0; i < 54; i++) {
    const x = -3.2 + rnd() * 6.4, z = -2.2 + rnd() * 4.4;
    card(soup, LEAF.citrus, V(x, 2.66 + rnd() * 0.3, z), 1.3, 1.3, col(i % 3 ? '#3f6a24' : '#56862c'), V(x, 1.6, z), rnd() * TAU, -1.35 + rnd() * 0.4);
  }
  for (let i = 0; i < 16; i++) card(soup, LEAF.citrus, V(-3.2 + i * 0.42, 2.35 - rnd() * 0.25, 2.25), 0.8, 0.8, col('#4a7826'), V(0, 3.2, 0), rnd() - 0.5);
  for (let i = 0; i < 46; i++) {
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
  T.green('pergola', (b, s) => lemonPergola(b, s, kit.rng(52)));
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
        else for (let k = -1; k <= 1; k++) f.put('am_lemon', s + k * 2.4, d + f.rnd() - 0.5, { rot: f.rnd() * 6, scale: 0.85 + f.rnd() * 0.35 });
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
        if (near && side > 0 && i % 4 === 0 && id !== 'amalfi') f.put(`am_shop${SHOPS[(i / 4) % 4 | 0]}`, q, d, { face: 'road', y: f.roadY(q) - 0.2 });
        else if (dist < (id === 'positano' ? 21 : 34) || (id === 'amalfi' && row === 0)) f.put(`am_h${(hash(i * 5.5 + row * 1.7) * 4) | 0}`, q, d, { face: 'road', color: colour, sink: 0.6, scale: [1, 0.92 + hash(i + row) * 0.2, 1] });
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
      f.put('am_duomo', f.at + 6, f.half + 26, { face: 'road', y: f.roadY(f.at) - 0.3 });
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
const tsHills = (s, a, ry, level, side) => {
  const near = smooth(9, 55, a), far = smooth(60, 240, a);
  return ry - 0.45 - near * 3 + near * (19 * fbm(s / 135 + side * 7, a / 85) + 2.6 * fbm(s / 47, a / 41 + side))
    + far * (48 * fbm(s / 280 + side * 3, a / 210) - 6) + smooth(260, 600, a) * 18;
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
function townGate(b) {
  const w = 'stone#d8bc90';
  for (const s of [-1, 1]) {
    b.box(s * 5.2 - 1.6, -3, -2, s * 5.2 + 1.6, 9.2, 2, w);
    b.box(s * 13 - 6.2, -4, -1.1, s * 13 + 6.2, 6.6, 1.1, w);
    for (let i = 0; i < 9; i++) b.box(s * (7.2 + i * 1.4) - 0.42, 6.6, -1.1, s * (7.2 + i * 1.4) + 0.42, 7.5, 1.1, w);
    for (let i = -1; i <= 1; i++) b.box(s * 5.2 + i * 1.2 - 0.35, 9.2, -2, s * 5.2 + i * 1.2 + 0.35, 10.2, 2, w);
  }
  archWall(b, { x0: -3.6, x1: 3.6, z0: -1.4, z1: 1.4, h: 6.4, spring: 3.6, top: 8.2, mat: w, under: 'stone#b89c74', seg: 14 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI, c = ((i + 1) / 14) * Math.PI;
    for (const z of [-1.45, 1.45]) b.beam(V(Math.cos(a) * 3.6, 3.6 + Math.sin(a) * 2.8, z), V(Math.cos(c) * 3.6, 3.6 + Math.sin(c) * 2.8, z), 0.32, i % 2 ? 'stone#e8dcc0' : 'stone#c0a47c');
  }
  for (let x = -3.2; x <= 3.2; x += 1.6) b.box(x - 0.42, 8.2, -1.4, x + 0.42, 9.1, 1.4, w);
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
  T.make('gate', townGate);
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
  const cypressAt = (f, s, d, h, w = 1) => { if (!f.route.lib.forest) return; f.plants.push(f.route.lib.forest.plant('cypress', f.roadX(s) + d, f.groundY(s, d) - 0.2, -(s - f.zero), h, { rot: (s % 7), width: w, pick: (s * 0.37) % 1 })); };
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
      const c = -(f.half + 52);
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
        if (forest) f.plants.push(forest.plant('cypress', f.roadX(s) + d, y - 0.4, -(s - f.zero) - 3.2, 6.5, { rot: k, pick: (k % 5) / 5 }));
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
      const side = p.side || -1, d = side * (p.d || 190), s = f.at + 40;
      put(f, 'ts_town', 40, d, { y: f.roadY(f.at) - 4, rot: side * 0.4 });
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
      { at: 3900, span: 60, kind: 'borgoview', name: 'Pienza trên đồi', params: { side: -1, d: 180 }, lead: 1200, trail: 500, clear: [-245, -115] },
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

export const PLACES = [AMALFI, TOSCANA];
