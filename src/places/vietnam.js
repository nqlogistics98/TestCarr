// VIỆT NAM destination pack: Hạ Long Bay, Sa Pa, Đà Nẵng, Hồ Chí Minh City, Đà Lạt, Hải Vân Pass.
// (Hội An is the reference pack in example.js.) Everything here is original geometry; nothing is
// built until a place is chosen. Shared toolkit first, then one block per destination.
import * as THREE from 'three';
import { vehiclePart, vehicleRow } from '../vehicles.js';
import * as terrain from './terrain.js';
import { rockSkin, rockGrid, beds, joints, blockRandom } from '../rock.js';
import { standIn, standWood } from '../vegetation.js';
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
const grid = (f, step, phase, fn) => { for (let s = Math.ceil((f.s0 - phase) / step) * step + phase; s < f.s0 + f.length; s += step) fn(s, Math.round((s - phase) / step)); };

/* ============================ foliage: one painted leaf atlas ============================ */
// cells of the 4 x 4 atlas
const LEAF = { broad: 0, bamboo: 1, pine: 2, frond: 3, banana: 4, rice: 5, fern: 6, bloom: 7, daisy: 8, fine: 9, shrub: 10, willow: 11, grass: 12, lotus: 13, hydra: 14, branch: 15 };

function paintAtlas() {
  const S = 1024, Q = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const r = rng(321);
  const tone = (l, a = 1) => `rgba(${l | 0},${Math.min(255, l * 1.04) | 0},${(l * 0.9) | 0},${a})`;
  const cell = (i, fn) => { g.save(); g.translate((i % 4) * Q, Math.floor(i / 4) * Q); g.beginPath(); g.rect(3, 3, Q - 6, Q - 6); g.clip(); fn(); g.restore(); };
  const leaf = (x, y, len, wid, ang, l, rib = true) => {
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = tone(l);
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.42, -wid, len, 0); g.quadraticCurveTo(len * 0.42, wid, 0, 0); g.fill();
    if (rib) { g.strokeStyle = tone(l * 0.66, 0.85); g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.86, 0); g.stroke(); }
    g.restore();
  };
  const stem = (x0, y0, x1, y1, w, l) => { g.strokeStyle = tone(l); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + 10, (y0 + y1) / 2, x1, y1); g.stroke(); };
  const inDisc = (cx, cy, rx, ry) => { const a = r() * TAU, d = Math.sqrt(r()); return [cx + Math.cos(a) * d * rx, cy + Math.sin(a) * d * ry, a]; };
  cell(LEAF.broad, () => {
    for (let i = 0; i < 10; i++) stem(128, 236, ...inDisc(128, 110, 90, 80).slice(0, 2), 2.5, 90);
    for (let i = 0; i < 230; i++) { const [x, y, a] = inDisc(128, 122, 100, 100); leaf(x, y, 22 + r() * 18, 9 + r() * 5, a + (r() - 0.5) * 1.6, 140 + r() * 110 - (y > 150 ? 30 : 0)); }
  });
  cell(LEAF.bamboo, () => {
    for (let i = 0; i < 9; i++) { const x = 30 + r() * 196; stem(x, 10, x + (r() - 0.5) * 90, 150 + r() * 60, 2, 120); }
    for (let i = 0; i < 110; i++) { const [x, y] = inDisc(128, 112, 100, 90); leaf(x, y, 52 + r() * 38, 6 + r() * 3, Math.PI / 2 + (r() - 0.5) * 1.8, 150 + r() * 105); }
  });
  cell(LEAF.pine, () => {
    const tuft = (cx, cy, rad) => {
      for (let i = 0; i < 70; i++) {
        const a = -Math.PI / 2 + (r() - 0.5) * 5.0, len = rad * (0.55 + r() * 0.45);
        g.strokeStyle = tone(135 + r() * 115); g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(cx, cy); g.quadraticCurveTo(cx + Math.cos(a) * len * 0.6, cy + Math.sin(a) * len * 0.6, cx + Math.cos(a) * len, cy + Math.sin(a) * len + 8); g.stroke();
      }
    };
    stem(20, 190, 236, 150, 5, 80);
    for (let i = 0; i < 13; i++) { const [x, y] = inDisc(128, 135, 80, 60); tuft(x, y, 52 + r() * 18); }
  });
  cell(LEAF.frond, () => {
    stem(2, 128, 250, 128, 5, 150);
    for (let i = 0; i < 40; i++) {
      const x = 8 + i * 6, k = Math.sin(Math.PI * clamp01(0.12 + i / 46));
      for (const s of [-1, 1]) leaf(x + r() * 3, 128, 40 + 92 * k, 4.5 + 2 * k, s * (0.95 - i * 0.008), 150 + r() * 90, true);
    }
  });
  cell(LEAF.banana, () => {
    g.fillStyle = tone(205); g.beginPath(); g.moveTo(4, 128); g.bezierCurveTo(50, 20, 190, 30, 252, 128); g.bezierCurveTo(190, 230, 50, 236, 4, 128); g.fill();
    for (let x = 16; x < 240; x += 7) for (const s of [-1, 1]) { g.strokeStyle = tone(160 + r() * 80, 0.55); g.lineWidth = 2; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + 14, 128 + s * 45, x + 28, 128 + s * 105); g.stroke(); }
    stem(2, 128, 250, 128, 6, 235);
    g.globalCompositeOperation = 'destination-out'; // wind tears
    for (let i = 0; i < 12; i++) { const x = 40 + r() * 180, s = r() < 0.5 ? -1 : 1; g.beginPath(); g.moveTo(x, 128 + s * 22); g.lineTo(x + 18 + r() * 14, 128 + s * 128); g.lineTo(x + 26 + r() * 14, 128 + s * 128); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  });
  cell(LEAF.rice, () => {
    for (let i = 0; i < 150; i++) {
      const x = 34 + r() * 188, h = 120 + r() * 120, lean = (r() - 0.5) * 110;
      g.strokeStyle = tone(140 + r() * 105); g.lineWidth = 2 + r() * 1.4;
      g.beginPath(); g.moveTo(128 + (x - 128) * 0.55, 256); g.quadraticCurveTo(x, 256 - h * 0.8, x + lean, 256 - h); g.stroke();
      if (i % 3 === 0) for (let k = 0; k < 9; k++) { g.fillStyle = tone(215 + r() * 40); g.beginPath(); g.ellipse(x + lean + k * (lean > 0 ? 2.4 : -2.4), 256 - h + k * k * 0.55, 3.2, 1.8, 0.8, 0, TAU); g.fill(); }
    }
  });
  cell(LEAF.fern, () => {
    stem(4, 140, 248, 116, 4, 150);
    for (let i = 0; i < 26; i++) {
      const x = 12 + i * 9, y = 140 - i * 0.95, k = Math.sin(Math.PI * clamp01(0.1 + i / 30));
      for (const s of [-1, 1]) for (let j = 0; j < 9; j++) leaf(x + j * 3.2, y + s * j * 8.5 * k, 13 * k + 3, 4, s * 1.2 + (r() - 0.5) * 0.4, 145 + r() * 100, false);
    }
  });
  const flower = (x, y, rad, petals, l, eye) => {
    for (let k = 0; k < petals; k++) leaf(x, y, rad, rad * 0.42, (k * TAU) / petals + r() * 0.2, l + r() * 20, false);
    g.fillStyle = eye; g.beginPath(); g.arc(x, y, rad * 0.22, 0, TAU); g.fill();
  };
  cell(LEAF.bloom, () => {
    for (let i = 0; i < 70; i++) { const [x, y, a] = inDisc(128, 128, 100, 96); leaf(x, y, 26, 10, a, 70 + r() * 50); }
    for (let i = 0; i < 110; i++) { const [x, y] = inDisc(128, 122, 94, 88); flower(x, y, 13 + r() * 8, 5, 225, 'rgba(120,90,40,.9)'); }
  });
  cell(LEAF.daisy, () => {
    for (let i = 0; i < 90; i++) { const [x, y, a] = inDisc(128, 150, 100, 92); leaf(x, y, 30 + r() * 12, 13, a, 62 + r() * 45); }
    for (let i = 0; i < 13; i++) { const [x, y] = inDisc(128, 108, 88, 80); flower(x, y, 24 + r() * 8, 13, 232, 'rgba(96,58,10,1)'); }
  });
  cell(LEAF.fine, () => {
    for (let i = 0; i < 46; i++) {
      const [x, y] = inDisc(128, 126, 92, 84), a = r() * TAU, len = 34 + r() * 26;
      stem(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, 1.4, 100);
      for (let k = 2; k < len; k += 5) for (const s of [-1, 1]) leaf(x + Math.cos(a) * k, y + Math.sin(a) * k, 11, 3.4, a + s * 1.15, 140 + r() * 110, false);
    }
  });
  cell(LEAF.shrub, () => {
    for (let i = 0; i < 520; i++) {
      const [x, y, a] = inDisc(128, 140, 108, 92);
      leaf(x, y, 12 + r() * 12, 5 + r() * 3, a + (r() - 0.5) * 2, 110 + r() * 120 - (y - 140) * 0.45, false);
    }
  });
  cell(LEAF.willow, () => {
    for (let i = 0; i < 34; i++) {
      const x = 14 + r() * 228, len = 130 + r() * 110, sway = (r() - 0.5) * 36;
      stem(x, 4, x + sway, len, 1.3, 120);
      for (let k = 14; k < len; k += 8) { const px = x + (sway * k) / len; for (const s of [-1, 1]) leaf(px, k, 15, 3, Math.PI / 2 + s * 0.55, 140 + r() * 110, false); }
    }
  });
  cell(LEAF.grass, () => {
    for (let i = 0; i < 120; i++) {
      const x = 40 + r() * 176, h = 70 + r() * 170, lean = (r() - 0.5) * 120;
      g.strokeStyle = tone(130 + r() * 115); g.lineWidth = 2.4;
      g.beginPath(); g.moveTo(128 + (x - 128) * 0.4, 256); g.quadraticCurveTo(x, 256 - h * 0.75, x + lean, 256 - h); g.stroke();
    }
  });
  cell(LEAF.lotus, () => {
    g.fillStyle = tone(190); g.beginPath(); g.arc(128, 128, 118, 0.12, TAU - 0.12); g.lineTo(128, 128); g.fill();
    for (let k = 0; k < 18; k++) { const a = (k * TAU) / 18; stem(128, 128, 128 + Math.cos(a) * 112, 128 + Math.sin(a) * 112, 2.4, 232); }
    g.fillStyle = 'rgba(40,60,20,.25)'; g.beginPath(); g.arc(128, 128, 26, 0, TAU); g.fill();
  });
  cell(LEAF.hydra, () => {
    for (let i = 0; i < 40; i++) { const [x, y, a] = inDisc(128, 190, 104, 48); leaf(x, y, 42, 20, a, 80 + r() * 50); }
    for (const [cx, cy, rr] of [[86, 100, 60], [170, 92, 58], [130, 148, 52]]) for (let i = 0; i < 95; i++) { const [x, y] = inDisc(cx, cy, rr, rr * 0.9); flower(x, y, 10, 4, 190 + r() * 50 - (y - cy) * 0.5, 'rgba(200,200,190,.9)'); }
  });
  cell(LEAF.branch, () => {
    stem(10, 236, 190, 70, 6, 60); stem(90, 164, 240, 150, 4, 60); stem(120, 130, 90, 20, 4, 60); stem(170, 90, 244, 40, 3, 60);
    for (let i = 0; i < 90; i++) { const [x, y] = inDisc(140, 112, 104, 96); flower(x, y, 12 + r() * 7, 5, 228, 'rgba(150,100,30,.9)'); }
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Foliage is lit as a soft volume (normals come from the crown, never flipped) and keeps its
// density at a distance by strengthening alpha in the smaller mip levels.
function leafMaterial(atlas) {
  const m = new THREE.MeshStandardMaterial({ map: atlas, vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.82, envMapIntensity: 0.75, alphaToCoverage: true });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize(vNormal);')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 tx = vMapUv * 1024.; vec2 dx = dFdx(tx), dy = dFdy(tx);
          float lv = .5 * log2(max(max(dot(dx, dx), dot(dy, dy)), 1.));
          diffuseColor.a = clamp(diffuseColor.a * (1. + lv * .3), 0., 1.); }`)
      // a little light comes through leaves, so shaded sides are never black
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * .035;');
  };
  m.customProgramCacheKey = () => 'vn-leaf';
  return m;
}

// Limestone and mountain rock: photographed rock thrown on from three sides (rock.js), with bedding,
// joints and rain streaks; where the vertices say so the green is the crowns of the forest that clings there.
function rockMaterial(options) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93 });
  return rockSkin(m, { map: 'grey', veg: true, tile: 9, fine: 1.9, relief: 1.3, hue: 0.45, strata: 0.2, bed: 2.6, streak: 0.62, cracks: 0.8, leaf: 11, photo: 1, ...options });
}

// soft billows of cloud and smoke
function mistMaterial(opacity = 0.5) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), r = rng(8);
  for (let i = 0; i < 90; i++) {
    const a = r() * TAU, d = Math.sqrt(r()), x = 128 + Math.cos(a) * d * 70, y = 128 + Math.sin(a) * d * 42, rad = 18 + r() * 34;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: t, color: '#e8ecf0', transparent: true, opacity, depthWrite: false, roughness: 1, side: THREE.DoubleSide, emissive: '#8a94a0', emissiveIntensity: 0.25 });
  m.userData.tex = t;
  return m;
}

/* ============================ geometry for the two materials above ============================ */
class Soup {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.v = []; }
  vert(p, n, u, v, c, veg = 0) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.u.push(u, v); this.c.push(c.r, c.g, c.b); this.v.push(veg); }
  // a textured quad of atlas cell `cell`; corners bottom-left, bottom-right, top-right, top-left
  quad(pts, cell, colour, normals, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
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
// normal of a leaf in a crown centred at `o`: outwards and up, like light on a whole canopy
const crownNormal = (p, o, up = 0.7) => p.clone().sub(o).normalize().add(V(0, up, 0)).normalize();
// one flat card of leaves at p, turned by (yaw, pitch, roll)
function card(soup, cell, p, w, h, colour, centre, yaw, pitch = 0, roll = 0) {
  const e = new THREE.Euler(pitch, yaw, roll, 'YXZ');
  const R = V(w / 2, 0, 0).applyEuler(e), U = V(0, h / 2, 0).applyEuler(e);
  const pts = [p.clone().sub(R).sub(U), p.clone().add(R).sub(U), p.clone().add(R).add(U), p.clone().sub(R).add(U)];
  soup.quad(pts, cell, colour, centre ? pts.map((q) => crownNormal(q, centre)) : UP);
}
// a long curving leaf or frond along rib(t), textured end to end
function strip(soup, cell, rib, side, width, colour, segs = 4, fold = 0.18) {
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs, a = rib(t0), b = rib(t1), w0 = width(t0) / 2, w1 = width(t1) / 2;
    const up0 = V(0, w0 * fold, 0), up1 = V(0, w1 * fold, 0);
    const n = V().subVectors(b, a).cross(side).normalize();
    if (n.y < 0) n.negate();
    n.add(V(0, 0.5, 0)).normalize();
    for (const s of [-1, 1]) {
      const e0 = a.clone().addScaledVector(side, s * w0).add(up0), e1 = b.clone().addScaledVector(side, s * w1).add(up1);
      soup.quad(s > 0 ? [a, b, e1, e0] : [b, a, e0, e1], cell, colour, n, s > 0 ? t0 : t1, s > 0 ? t1 : t0, s > 0 ? 0.5 : 0.5, s > 0 ? 1 : 0);
    }
  }
}

const leafOnly = (soup, leafMat, detail = false) => ({ geometry: soup.geometry(), material: leafMat, detail, castShadow: false });

/* ============================ Vietnamese plants ============================ */
// a soft low bush; also shrubs on rocks
function bush(soup, rnd, { r = 0.9, h = 1, n = 14, colours = ['#3f6420', '#557a26', '#6c8c30'], cell = LEAF.shrub, size = 0.9, x = 0, y = 0, z = 0 } = {}) {
  const o = V(x, y + h * 0.25, z);
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * r;
    const p = V(x + Math.cos(a) * d, y + h * (0.2 + rnd() * 0.65) * (1 - 0.35 * d / r), z + Math.sin(a) * d);
    card(soup, cell, p, size * (0.8 + rnd() * 0.5), size * (0.8 + rnd() * 0.45), col(colours[(rnd() * colours.length) | 0]), o, rnd() * TAU, -0.25 - rnd() * 0.3);
  }
}
// three crossed cards: rice, grass, reeds
function tuft(soup, cell, x, z, w, h, colour, yaw = 0, y = 0) {
  for (let i = 0; i < 3; i++) {
    const a = yaw + (i * Math.PI) / 3, R = V(Math.cos(a) * w / 2, 0, -Math.sin(a) * w / 2), o = V(x, y, z);
    const n = V(Math.sin(a) * 0.25, 1, Math.cos(a) * 0.25).normalize();
    soup.quad([o.clone().sub(R), o.clone().add(R), o.clone().add(R).add(V(0, h, 0)), o.clone().sub(R).add(V(0, h, 0))], cell, colour, n);
  }
}
function tuftPart(leafMat, rnd, cell, colours, { n = 4, spread = 0.9, w = 0.75, h = 0.5, detail = true } = {}) {
  const s = new Soup();
  for (let i = 0; i < n; i++) tuft(s, cell, (rnd() - 0.5) * spread, (rnd() - 0.5) * spread, w * (0.8 + rnd() * 0.4), h * (0.75 + rnd() * 0.45), col(pick(rnd, colours)), rnd() * 3, -0.04);
  return leafOnly(s, leafMat, detail);
}

/* ============================ people, two wheels, animals ============================ */
const SKIN = ['#c99472', '#b98260', '#d6a684', '#a87452'];
const ball = new THREE.SphereGeometry(1, 7, 5), dot = new THREE.IcosahedronGeometry(1, 0);
// an ellipsoid; tiny ones (flowers, fruit, hands, bulbs) use a twenty-face solid
function blob(b, x, y, z, rx, ry, rz, mat, geo) { b.mesh(geo || (Math.max(rx, ry, rz) <= 0.115 ? dot : ball), mat, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion(), V(rx, ry, rz))); }
const capsules = new Map();
function limb(b, a, c, r, mat, sx = 1, sz = 1) {
  const d = V().subVectors(c, a), len = d.length();
  if (len < 0.01) return;
  const key = `${r.toFixed(3)}_${len.toFixed(2)}`;
  let g = capsules.get(key);
  if (!g) capsules.set(key, (g = new THREE.CapsuleGeometry(r, len, 1, 5)));
  b.mesh(g, mat, new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.divideScalar(len)), V(sx, 1, sz)));
}
// joints per pose: [hipY, hipZ, chestY, chestZ, footL, footR, kneeL, kneeR, handL, handR]
const POSES = {
  stand: { hip: [0.9, 0], chest: [1.38, 0], feet: [[0.11, 0.05, 0.02], [-0.11, 0.05, 0.02]], knees: [[0.11, 0.48, 0.03], [-0.11, 0.48, 0.03]], hands: [[0.27, 0.8, 0.06], [-0.27, 0.8, 0.06]] },
  walk: { hip: [0.89, 0], chest: [1.37, 0.03], feet: [[0.11, 0.07, 0.3], [-0.11, 0.09, -0.28]], knees: [[0.11, 0.49, 0.2], [-0.11, 0.47, -0.08]], hands: [[0.27, 0.86, -0.2], [-0.27, 0.86, 0.24]] },
  sit: { hip: [0.42, -0.02], chest: [0.9, 0.02], feet: [[0.14, 0.05, 0.42], [-0.14, 0.05, 0.42]], knees: [[0.14, 0.48, 0.36], [-0.14, 0.48, 0.36]], hands: [[0.14, 0.64, 0.34], [-0.14, 0.64, 0.34]] },
  squat: { hip: [0.36, -0.14], chest: [0.82, 0.06], feet: [[0.14, 0.05, 0.08], [-0.14, 0.05, 0.08]], knees: [[0.17, 0.5, 0.28], [-0.17, 0.5, 0.28]], hands: [[0.12, 0.45, 0.44], [-0.12, 0.45, 0.44]] },
  bend: { hip: [0.82, -0.14], chest: [0.98, 0.34], feet: [[0.16, 0.05, 0.06], [-0.16, 0.05, -0.12]], knees: [[0.16, 0.45, 0.07], [-0.16, 0.45, -0.1]], hands: [[0.14, 0.36, 0.62], [-0.14, 0.42, 0.66]] },
  push: { hip: [0.86, -0.06], chest: [1.3, 0.14], feet: [[0.11, 0.05, 0.1], [-0.11, 0.07, -0.34]], knees: [[0.11, 0.47, 0.14], [-0.11, 0.47, -0.14]], hands: [[0.24, 1.02, 0.52], [-0.24, 1.02, 0.52]] },
  row: { hip: [0.9, -0.04], chest: [1.37, 0.06], feet: [[0.18, 0.05, 0.1], [-0.18, 0.05, -0.14]], knees: [[0.16, 0.48, 0.08], [-0.16, 0.48, -0.08]], hands: [[0.3, 1.14, 0.36], [-0.3, 1.14, 0.36]] },
  ride: { hip: [0.86, -0.2], chest: [1.31, -0.07], feet: [[0.17, 0.33, 0.34], [-0.17, 0.33, 0.34]], knees: [[0.16, 0.8, 0.2], [-0.16, 0.8, 0.2]], hands: [[0.3, 1.04, 0.42], [-0.3, 1.04, 0.42]] },
  pillion: { hip: [0.9, -0.55], chest: [1.34, -0.46], feet: [[0.2, 0.36, -0.3], [-0.2, 0.36, -0.3]], knees: [[0.19, 0.82, -0.2], [-0.19, 0.82, -0.2]], hands: [[0.17, 1.0, -0.28], [-0.17, 1.0, -0.28]] },
};
// one person facing +z. hat: 'non' conical leaf hat, 'helmet', 'cap', 'scarf', 'dao', 'none'
function person(b, { x = 0, y = 0, z = 0, ry = 0, pose = 'stand', top = '#8fb4d8', bottom = '#2c3040', hat = 'none', helmet = '#c8322a', skin = SKIN[0], hair = '#17120f', long = false, mask = null, k = 1, apron = null, sleeve = null, carry = null }) {
  const p = POSES[pose];
  b.at(x, y, z, ry, () => {
    const P = (q) => V(q[0] * k, q[1] * k, q[2] * k);
    const hip = V(0, p.hip[0] * k, p.hip[1] * k), chest = V(0, p.chest[0] * k, p.chest[1] * k);
    const axis = V().subVectors(chest, hip).normalize();
    const skinM = `paint${skin}`, topM = `fabric${top}`, botM = `fabric${bottom}`;
    for (let i = 0; i < 2; i++) {
      const sx = i ? -1 : 1, root = hip.clone().add(V(0.09 * sx * k, 0, 0));
      limb(b, root, P(p.knees[i]), 0.078 * k, botM);
      limb(b, P(p.knees[i]), P(p.feet[i]), 0.058 * k, botM);
      blob(b, p.feet[i][0] * k, p.feet[i][1] * k, p.feet[i][2] * k + 0.05, 0.055 * k, 0.04 * k, 0.11 * k, 'paint#33271f');
      const sh = chest.clone().add(V(0.185 * sx * k, 0.02, 0)), hand = P(p.hands[i]);
      const elbow = sh.clone().lerp(hand, 0.5).add(V(0.055 * sx, -0.07, -0.06));
      limb(b, sh, elbow, 0.05 * k, sleeve ? `fabric${sleeve}` : topM);
      limb(b, elbow, hand, 0.035 * k, sleeve ? `fabric${sleeve}` : skinM);
      blob(b, hand.x, hand.y, hand.z, 0.036 * k, 0.045 * k, 0.036 * k, skinM);
    }
    limb(b, hip, hip.clone().addScaledVector(axis, 0.14 * k), 0.125 * k, botM, 1.12, 0.82);
    limb(b, hip.clone().addScaledVector(axis, 0.13 * k), chest, 0.138 * k, topM, 1.16, 0.74);
    if (apron) b.quad(V(-0.17 * k, hip.y - 0.42 * k, hip.z + 0.135), V(0.17 * k, hip.y - 0.42 * k, hip.z + 0.135), V(0.14 * k, hip.y + 0.06, hip.z + 0.12), V(-0.14 * k, hip.y + 0.06, hip.z + 0.12), `fabric${apron}`, { double: true });
    const head = chest.clone().addScaledVector(axis, 0.27 * k);
    limb(b, chest, head, 0.042 * k, skinM);
    blob(b, head.x, head.y, head.z + 0.008, 0.096 * k, 0.118 * k, 0.103 * k, skinM, ball);
    blob(b, head.x, head.y + 0.028 * k, head.z - 0.022 * k, 0.108 * k, 0.112 * k, 0.11 * k, `paint${hair}`, ball);
    if (long) limb(b, V(0, head.y - 0.02, head.z - 0.085), V(0, chest.y - 0.06, chest.z - 0.14), 0.062 * k, `paint${hair}`, 1.3, 0.6);
    if (mask) blob(b, head.x, head.y - 0.045 * k, head.z + 0.062 * k, 0.075 * k, 0.052 * k, 0.052 * k, `fabric${mask}`);
    if (hat === 'non') b.lathe(head.x, head.y + 0.055 * k, head.z, [[0.3 * k, 0], [0.18 * k, 0.09 * k], [0.008, 0.19 * k]], 'thatch#f2e2b4', { seg: 16, flat: true }).lathe(head.x, head.y + 0.05 * k, head.z, [[0.02, 0.14 * k], [0.3 * k, 0.004]], 'thatch#c9b27c', { seg: 16, flat: true });
    if (hat === 'helmet') {
      b.dome(head.x, head.y + 0.015, head.z, 0.138 * k, `paint${helmet}`, { h: 0.125 * k, seg: 12, steps: 4 });
      b.box(head.x - 0.09, head.y + 0.018, head.z + 0.09, head.x + 0.09, head.y + 0.036, head.z + 0.165, `paint${helmet}`, { bottom: true });
    }
    if (hat === 'cap') b.dome(head.x, head.y + 0.05, head.z, 0.112 * k, `fabric${helmet}`, { h: 0.075, seg: 10, steps: 3 }).box(head.x - 0.06, head.y + 0.052, head.z + 0.07, head.x + 0.06, head.y + 0.066, head.z + 0.19, `fabric${helmet}`, { bottom: true });
    if (hat === 'scarf') b.cyl(head.x, head.y + 0.035, head.z - 0.01, 0.135 * k, 0.128 * k, 0.095, `fabric${helmet}`, { seg: 12 });
    if (hat === 'dao') {
      // the red headdress of Red Dao women: a full cloth turban with tassels
      b.dome(head.x, head.y + 0.055, head.z - 0.01, 0.175 * k, 'fabric#c4221c', { h: 0.14, seg: 12, steps: 4 }).cyl(head.x, head.y + 0.03, head.z - 0.01, 0.16, 0.175, 0.04, 'fabric#c4221c', { seg: 12, cap: false });
      for (let i = 0; i < 9; i++) { const a = 1.3 + i * 0.46; b.dome(head.x + Math.sin(a) * 0.17, head.y - 0.02, head.z + Math.cos(a) * 0.17, 0.026, 'fabric#e8481c', { seg: 6, steps: 2 }); }
    }
    if (carry === 'gui') {
      // the deep back basket of the highlands, on two shoulder straps
      b.lathe(0, hip.y + 0.05, chest.z - 0.3, [[0.13, 0], [0.19, 0.22], [0.25, 0.52], [0.235, 0.54]], 'thatch#9a7440', { seg: 11 });
      for (const sx of [-0.12, 0.12]) b.beam(V(sx, chest.y - 0.1, chest.z + 0.11), V(sx, chest.y + 0.06, chest.z - 0.2), 0.025, 'fabric#3a2a1a');
    }
    if (carry === 'ganh') {
      // shoulder pole with two hanging baskets
      b.beam(V(-0.85, chest.y + 0.1, chest.z - 0.02), V(0.85, chest.y + 0.1, chest.z - 0.02), 0.035, 'wood#a8884c');
      for (const sx of [-0.82, 0.82]) {
        for (const [dx, dz] of [[0.14, 0], [-0.07, 0.12], [-0.07, -0.12]]) b.beam(V(sx, chest.y + 0.1, chest.z), V(sx + dx, chest.y - 0.62, chest.z + dz), 0.008, 'fabric#2a241c');
        b.lathe(sx, chest.y - 0.76, chest.z, [[0.1, 0], [0.22, 0.09], [0.235, 0.14]], 'thatch#a8824a', { seg: 11 });
        for (let i = 0; i < 11; i++) b.dome(sx + Math.cos(i * 2.4) * 0.12 * (i % 3) / 2, chest.y - 0.66, chest.z + Math.sin(i * 2.4) * 0.12 * (i % 3) / 2, 0.055, sx > 0 ? 'paint#d8701c' : 'leaf#6a9a2a', { seg: 6, steps: 2 });
      }
    }
  });
}
function wheel(b, x, y, z, r, tube = 0.055) {
  b.mesh(new THREE.TorusGeometry(r - tube, tube, 6, 16).rotateY(Math.PI / 2), 'paint#141416', new THREE.Matrix4().makeTranslation(x, y, z));
  b.mesh(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.07, 10).rotateZ(Math.PI / 2), 'metal#9aa0a8', new THREE.Matrix4().makeTranslation(x, y, z));
}
// a step-through motorbike facing +z, 1.9 m long, with up to two riders
function scooter(b, { paint = '#b81d22', rider = null, pillion = null, cargo = false, x = 0, z = 0, ry = 0, y = 0 } = {}) {
  b.at(x, y, z, ry, () => {
    const body = { l: 'paint', c: paint, rough: 0.22, metal: 0.35 };
    wheel(b, 0, 0.27, 0.63, 0.27); wheel(b, 0, 0.27, -0.6, 0.27);
    for (const sx of [-0.07, 0.07]) b.beam(V(sx, 0.27, 0.63), V(sx, 0.92, 0.45), 0.038, 'metal#b8bcc4');
    b.box(-0.085, 0.5, 0.46, 0.085, 0.57, 0.78, body, { bottom: true });
    // leg shield and front fairing
    b.quad(V(-0.2, 0.36, 0.34), V(0.2, 0.36, 0.34), V(0.16, 0.9, 0.5), V(-0.16, 0.9, 0.5), body, { double: true });
    b.quad(V(-0.2, 0.36, 0.34), V(-0.16, 0.9, 0.5), V(-0.07, 0.86, 0.57), V(-0.09, 0.42, 0.45), body, { double: true });
    b.quad(V(0.2, 0.36, 0.34), V(0.16, 0.9, 0.5), V(0.07, 0.86, 0.57), V(0.09, 0.42, 0.45), body, { double: true });
    b.box(-0.13, 0.88, 0.4, 0.13, 1.06, 0.58, body, { bottom: true });
    b.box(-0.085, 0.92, 0.575, 0.085, 1.01, 0.605, { l: 'paint', c: '#fff2cc', glow: 2.2 });
    b.beam(V(-0.36, 1.03, 0.42), V(0.36, 1.03, 0.42), 0.035, 'paint#1a1a1c');
    for (const sx of [-0.3, 0.3]) b.beam(V(sx, 1.03, 0.42), V(sx * 1.2, 1.2, 0.4), 0.014, 'metal#c0c4cc').box(sx * 1.2 - 0.055, 1.2, 0.39, sx * 1.2 + 0.055, 1.26, 0.41, 'paint#202226', { bottom: true });
    b.box(-0.17, 0.26, -0.12, 0.17, 0.34, 0.4, 'paint#232326', { bottom: true });
    // engine, side panels, seat, tail
    b.box(-0.13, 0.2, -0.3, 0.13, 0.42, 0.12, 'metal#6e7278', { bottom: true });
    for (const sx of [-1, 1]) b.quad(V(sx * 0.18, 0.38, -0.18), V(sx * 0.17, 0.46, -0.82), V(sx * 0.13, 0.73, -0.86), V(sx * 0.15, 0.7, -0.08), body, { double: true });
    b.quad(V(-0.15, 0.7, -0.08), V(0.15, 0.7, -0.08), V(0.13, 0.73, -0.86), V(-0.13, 0.73, -0.86), body, { double: true });
    b.box(-0.13, 0.72, -0.7, 0.13, 0.81, 0.02, 'fabric#1c1a1a', { bottom: true });
    b.box(-0.075, 0.6, -0.9, 0.075, 0.68, -0.865, { l: 'paint', c: '#e0221c', glow: 1.6 });
    b.beam(V(0.16, 0.24, -0.25), V(0.18, 0.33, -0.88), 0.09, 'metal#a8acb2');
    if (rider) person(b, { ...rider, pose: 'ride' });
    if (pillion) person(b, { k: 0.95, ...pillion, pose: 'pillion' });
    if (cargo) {
      for (let i = 0; i < 4; i++) b.box(-0.34 + (i % 2) * 0.02, 0.82 + i * 0.27, -1.0, 0.34 - (i % 2) * 0.03, 1.07 + i * 0.27, -0.48, i % 2 ? 'wood#c49a62' : 'fabric#2e6c9c', { bottom: true });
      b.beam(V(-0.35, 0.82, -0.75), V(0, 1.95, -0.75), 0.012, 'fabric#222').beam(V(0, 1.95, -0.75), V(0.35, 0.82, -0.75), 0.012, 'fabric#222');
    }
  });
}
// a row of parked bikes (the traffic's own models), with a light version for rows further off
function parkedRow(list) {
  const [geometry, material] = vehicleRow(list.map(([type, o]) => [type, { ...o, parked: true, face: 1, lod: 1 }]));
  const [lod] = vehicleRow(list.map(([type, o]) => [type, { ...o, parked: true, face: 1, lod: 2 }]));
  return { geometry, material, lod };
}
function bikeRow(rnd, n) {
  return parkedRow(Array.from({ length: n }, (_, i) => [rnd() < 0.6 ? 'cub' : 'scooter', { x: (i - (n - 1) / 2) * 0.74, z: rnd() * 0.14, ry: rnd() * 0.1 - 0.05, paint: pick(rnd, BODIES) }]));
}
// stand-in for bikes far down the road
function scooterFar(b, { paint = '#b81d22', top = '#8fb4d8', helmet = '#c8322a', two = false, y = 0 } = {}) {
  wheel(b, 0, 0.27, 0.6, 0.27, 0.08); wheel(b, 0, 0.27, -0.6, 0.27, 0.08);
  b.box(-0.17, 0.3, -0.85, 0.17, 0.75, 0.3, `paint${paint}`);
  b.box(-0.15, 0.4, 0.35, 0.15, 1.05, 0.55, `paint${paint}`);
  b.box(-0.07, 0.92, 0.55, 0.07, 1.0, 0.58, { l: 'paint', c: '#fff2cc', glow: 2.2 });
  b.box(-0.07, 0.6, -0.88, 0.07, 0.68, -0.85, { l: 'paint', c: '#e0221c', glow: 1.6 });
  for (const z of two ? [-0.14, -0.52] : [-0.14]) {
    b.box(-0.2, 0.82, z - 0.11, 0.2, 1.38, z + 0.11, `fabric${top}`);
    b.box(-0.17, 0.5, z - 0.02, 0.17, 0.86, z + 0.3, 'fabric#2c3040');
    b.dome(0, 1.45, z + 0.04, 0.14, `paint${helmet}`, { seg: 7, steps: 2 });
    b.box(-0.09, 1.34, z - 0.05, 0.09, 1.46, z + 0.13, `paint${SKIN[0]}`);
  }
}
const SHIRTS = ['#7ea6d0', '#e9e6de', '#2f3440', '#c24a4a', '#6c8c5a', '#d9a0b4', '#4a5878', '#c8b088', '#8a5a98', '#e2a02c'];
const HELMETS = ['#c8322a', '#1f5fae', '#e8e6e0', '#1a1a1e', '#e88ab0', '#3f8a5a', '#f0b41c', '#8c8f96'];
const BODIES = ['#b81d22', '#1c2430', '#15161a', '#2450a0', '#8c9096', '#d8d6d0', '#6a1a2a'];
// water buffalo: broad grey-black body, long sweeping crescent horns
function buffalo(b, { graze = true } = {}) { figure(b, 'buffalo', { pose: graze ? 'graze' : 'stand', detail: 1 }); }
function fowl(b, x, z, ry, kind, rnd) {
  if (kind === 'duck') figure(b, 'duck', { coat: pick(rnd, ['duckwhite', 'duckhen', 'duckkhaki']), x, z, ry, detail: 2 });
  else {
    // a few hens and among them the red rooster
    const coat = pick(rnd, ['cock', 'henbrown', 'henblack', 'henwhite']);
    figure(b, 'chicken', { options: coat === 'cock' ? { cock: true } : {}, coat, x, z, ry, detail: 1 });
  }
}
// the black sway-bellied pig of the hill villages
function pig(b, x, z, ry) { figure(b, 'pig', { x, z, ry, detail: 1 }); }

/* ============================ Vietnamese buildings and street things ============================ */
const PASTEL = ['#ecd9a4', '#cfe2d0', '#f2ccb0', '#c9d8ec', '#f2e8d2', '#e8bba4', '#dcd0e8', '#f4d77e'];
// the narrow, deep "tube house" (nhà ống): shop below, balconies above, water tank on the roof
// a one-storey house of the fishing villages at both ends of the pass: lime-washed walls, a red
// tile roof, a porch on two slim posts and a water jar by the door
function coastHouse(b, v) {
  const w = [6.6, 5.6, 7.2][v], d = 6, x0 = -w / 2, x1 = w / 2, zf = d / 2 - 0.6;
  const wall = ['plaster#f2d894', 'plaster#b8dcd6', 'plaster#f3e9da'][v], frame = ['paint#3f7a8c', 'paint#4a6a52', 'paint#8a5a3c'][v];
  b.box(x0 - 0.2, -1.5, -d / 2 - 0.2, x1 + 0.2, 0.3, d / 2 + 1.1, 'concrete#b0a698');
  b.facade({ x0, x1, y0: 0.3, z: zf, floors: 1, fh: 3, bays: 3, wall, win: `shutters${['#3f7a8c', '#4f7a5a', '#8a5a3c'][v]}`, ww: 0.6, wh: 0.55, frame, door: 1, doorFill: 'door#6f8288', cornice: false });
  b.quad(V(x1, 0.3, zf), V(x1, 0.3, -d / 2), V(x1, 3.3, -d / 2), V(x1, 3.3, zf), wall);
  b.quad(V(x0, 0.3, -d / 2), V(x0, 0.3, zf), V(x0, 3.3, zf), V(x0, 3.3, -d / 2), wall);
  b.quad(V(x1, 0.3, -d / 2), V(x0, 0.3, -d / 2), V(x0, 3.3, -d / 2), V(x1, 3.3, -d / 2), wall);
  if (v === 1) b.gable(0, 3.3, -0.3, w, d - 0.6, 1.7, 'tile#c4563a', { over: 0.45, wall });
  else b.hip(0, 3.3, -0.3, w, d - 0.6, 1.8, v ? 'tile#a85438' : 'tile#bc6440', { over: 0.55 });
  b.quad(V(x0, 2.72, d / 2 + 0.95), V(x1, 2.72, d / 2 + 0.95), V(x1, 3.26, zf), V(x0, 3.26, zf), v === 2 ? 'metal#4a7894' : 'tile#c2603c', { double: true });
  for (const x of [x0 + 0.15, x1 - 0.15]) b.cyl(x, 0.3, d / 2 + 0.82, 0.07, 0.06, 2.45, wall, { seg: 7 });
  b.lathe(x1 - 0.75, 0.3, d / 2 + 0.3, [[0.16, 0], [0.32, 0.26], [0.23, 0.56], [0.27, 0.62]], 'paint#74462e', { seg: 10 });
}
function tubeHouse(b, rnd, { w = 4.2, floors = 4, colour = PASTEL[0], sign = null, roof = 'flat', d = 9 } = {}) {
  const gf = 3.5, fh = 3.1, H = gf + (floors - 1) * fh, x0 = -w / 2, x1 = w / 2, zf = d / 2;
  const wall = `plaster${colour}`, trim = `paint${pick(rnd, ['#f4f1e8', '#8a5a3c', '#4a6a72', '#e8e0c8'])}`;
  b.box(x0, -1.6, -d / 2, x1, 0.14, zf + 0.04, 'concrete#a8a296');
  // shop: open front with goods, or a half raised roller door
  const openShop = rnd() < 0.75;
  b.facade({ x0, x1, y0: 0.14, z: zf, floors: 1, fh: gf - 0.14, bays: 1, wall: { l: 'plaster', c: colour, glow: 0.22 }, shop: openShop, door: openShop ? undefined : 0, doorFill: 'metal#8c9aa0', cornice: false });
  for (let j = 1; j < floors; j++) {
    const y = gf + (j - 1) * fh, set = (j % 2 ? 0 : 0.35);
    const win = pick(rnd, ['window', 'shutters#5c7c68', 'window', 'lattice#7a5a3c']);
    b.facade({ x0, x1, y0: y, z: zf - 0.55 * ((j + 1) % 2), floors: 1, fh, bays: w > 4.4 ? 3 : 2, wall, win, ww: 0.7, wh: 0.72, frame: trim, cornice: false });
    // balcony slab, railing, sometimes a plant or washing
    b.box(x0 + 0.08, y - 0.14, zf - 0.6, x1 - 0.08, y + 0.02, zf + 0.62 - set, trim, { bottom: true });
    b.railing(V(x0 + 0.14, y, zf + 0.56 - set), V(x1 - 0.14, y, zf + 0.56 - set), 0.95, 'metal#3a3e42', { gap: 0.24 });
    for (const s of [x0, x1]) b.box(s - 0.07, y, zf - 0.62, s + 0.07, y + fh, zf + 0.02, wall);
    if (rnd() < 0.6) {
      const px = range(rnd, x0 + 0.5, x1 - 0.5);
      b.cyl(px, y + 0.02, zf + 0.3 - set, 0.14, 0.19, 0.3, 'paint#9a5434', { seg: 8 });
      for (let i = 0; i < 26; i++) { const q = V(px + (rnd() - 0.5) * 0.7, y + 0.3 + rnd() * 0.6, zf + 0.3 - set + (rnd() - 0.5) * 0.5); b.blade(q, q.clone().add(V(0.14, 0.03, 0.05)), q.clone().add(V(0.05, 0.15, 0)), pick(rnd, ['leaf#4a7a26', 'leaf#6c9a30', 'leaf#4a7a26', 'fabric#d83c78'])); }
    }
    if (rnd() < 0.35) {
      b.beam(V(x0 + 0.3, y + 1.95, zf + 0.4 - set), V(x1 - 0.3, y + 1.95, zf + 0.4 - set), 0.02, 'metal#6a6e72');
      for (let i = 0; i < 4; i++) { const px = x0 + 0.6 + i * (w - 1.2) / 3.4; b.quad(V(px - 0.22, y + 1.3 - rnd() * 0.25, zf + 0.4 - set), V(px + 0.22, y + 1.3, zf + 0.4 - set), V(px + 0.2, y + 1.95, zf + 0.4 - set), V(px - 0.2, y + 1.95, zf + 0.4 - set), `fabric${pick(rnd, SHIRTS)}`, { double: true }); }
    }
    if (rnd() < 0.45) b.box(x1 - 0.95, y + 2.25, zf - 0.55 * ((j + 1) % 2), x1 - 0.2, y + 2.75, zf - 0.55 * ((j + 1) % 2) + 0.3, 'paint#dcdcd4', { bottom: true });
  }
  // side and back walls
  const side = `plaster${pick(rnd, ['#d8d2c2', '#cfc6b0', colour])}`;
  b.quad(V(x1, 0.14, zf - 0.55), V(x1, 0.14, -d / 2), V(x1, H, -d / 2), V(x1, H, zf - 0.55), side);
  b.quad(V(x0, 0.14, -d / 2), V(x0, 0.14, zf - 0.55), V(x0, H, zf - 0.55), V(x0, H, -d / 2), side);
  b.quad(V(x1, 0.14, -d / 2), V(x0, 0.14, -d / 2), V(x0, H, -d / 2), V(x1, H, -d / 2), side);
  b.box(x0 - 0.06, H - 0.1, -d / 2 - 0.06, x1 + 0.06, H + 0.12, zf + 0.06, trim);
  if (roof === 'tile') b.gable(0, H + 0.1, -0.3, w, d - 0.8, 1.5, pick(rnd, ['tile#c2603c', 'metal#8a3c30', 'metal#3c6c8c']), { over: 0.3, wall });
  else {
    b.box(x0, H, zf - 0.7, x1, H + 0.85, zf - 0.55, wall);
    // the stainless water tank every Vietnamese roof carries
    const tx = range(rnd, x0 + 0.9, x1 - 0.9);
    for (const [dx, dz] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) b.beam(V(tx + dx, H, -1.5 + dz), V(tx + dx, H + 0.7, -1.5 + dz), 0.06, 'metal#6a7078');
    b.mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.4, 12).rotateZ(Math.PI / 2), { l: 'paint', c: '#d8dee4', metal: 0.85, rough: 0.25 }, new THREE.Matrix4().makeTranslation(tx, H + 1.25, -1.5));
  }
  if (sign) {
    const sw = w - 0.25;
    b.sign(sign, 0, gf - 0.1, zf + 0.72, { width: sw, back: true, edge: 'metal#3a3e44' });
    // a striped awning under the board
    if (rnd() < 0.6) b.quad(V(x0 + 0.1, gf - 1.0, zf + 1.45), V(x1 - 0.1, gf - 1.0, zf + 1.45), V(x1 - 0.1, gf - 0.45, zf + 0.04), V(x0 + 0.1, gf - 0.45, zf + 0.04), `fabric${pick(rnd, ['#b8382c', '#2c6c9c', '#3c7c4c', '#d88a1c'])}`, { double: true });
  }
}
// the same house seen from further off: walls, window bands, slabs and the shop board
function tubeFar(b, { w = 4.2, floors = 4, colour = PASTEL[0], sign = null, roof = 'flat', d = 9 } = {}) {
  const gf = 3.5, fh = 3.1, H = gf + (floors - 1) * fh, x0 = -w / 2, x1 = w / 2, zf = d / 2, z = zf - 0.52;
  const wall = `plaster${colour}`;
  b.box(x0, -1.6, -d / 2, x1, H + (roof === 'tile' ? 0 : 0.8), zf - 0.55, wall);
  b.quad(V(x0 + 0.2, 0.14, z), V(x1 - 0.2, 0.14, z), V(x1 - 0.2, 2.9, z), V(x0 + 0.2, 2.9, z), 'paint#342c26');
  for (let j = 1; j < floors; j++) {
    const y = gf + (j - 1) * fh;
    b.quad(V(x0 + 0.5, y + 0.3, z), V(x1 - 0.5, y + 0.3, z), V(x1 - 0.5, y + 2.6, z), V(x0 + 0.5, y + 2.6, z), 'window');
    b.box(x0 + 0.08, y - 0.14, zf - 0.6, x1 - 0.08, y + 0.02, zf + 0.5, 'paint#cfc8b8');
    b.box(x0 + 0.1, y + 0.55, zf + 0.42, x1 - 0.1, y + 0.95, zf + 0.46, 'metal#4a4e52');
  }
  if (roof === 'tile') b.gable(0, H, -0.3, w, d - 0.8, 1.5, 'tile#c2603c', { over: 0.3, wall });
  if (sign) b.sign(sign, 0, gf - 0.1, zf + 0.72, { width: w - 0.25 });
}
function signSet(kit, texts) {
  return texts.map(([t, bg, fg = '#ffffff', lit = 0.5]) => kit.sign({ w: 3.6, h: 0.72, lines: [{ t, size: 0.4, weight: 800 }], bg, fg, border: fg, lit, wear: 0.8 }));
}
function flagSign(kit) {
  // the national flag of Việt Nam
  return kit.sign({
    w: 0.9, h: 0.6, lines: [], bg: '#da251d', wear: 0.2, lit: 0.12,
    paint(g, pw, ph) {
      g.fillStyle = '#ffde21';
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5, r = ph * (i % 2 ? 0.115 : 0.3);
        g[i ? 'lineTo' : 'moveTo'](pw / 2 + Math.cos(a) * r, ph / 2 + Math.sin(a) * r);
      }
      g.fill();
    },
  });
}
function flagPole(b, flag, h = 5) {
  b.cyl(0, -0.3, 0, 0.05, 0.03, h + 0.3, 'metal#c8ccd2', { seg: 7 });
  b.sign(flag, 0.62, h - 0.42, 0, { width: 1.2, back: false }).sign(flag, 0.62, h - 0.42, 0, { width: 1.2, back: false, ry: Math.PI });
}
function utilityPole(b) {
  b.cyl(0, -1, 0, 0.18, 0.12, 10, 'concrete#b6b0a2', { seg: 8 });
  for (const y of [7.5, 8.0, 8.5]) b.box(-0.65, y, -0.05, 0.65, y + 0.08, 0.05, 'metal#44484e');
  b.box(-0.3, 6.1, 0.1, 0.3, 6.9, 0.45, 'metal#8c9096', { bottom: true });
  // the coils of spare cable hung on Vietnamese poles: a few loose turns lashed to a bracket
  b.box(-0.06, 5.7, 0.06, 0.06, 5.8, 0.24, 'metal#44484e');
  for (let i = 0; i < 5; i++) b.mesh(new THREE.TorusGeometry(0.24 + (i % 3) * 0.014, 0.018, 4, 14), 'paint#141416',
    new THREE.Matrix4().compose(V((i % 2) * 0.03 - 0.015, 5.46 + (i % 3) * 0.025, 0.17 + i * 0.012), new THREE.Quaternion(), V(0.82, 1.2, 1)));
}
// poles along the pavement with their bundles of wires
function wires(f, part, d, step = 34, strands = 6) {
  grid(f, step, 6, (s) => {
    f.put(part, s, d, { y: f.roadY(s) - 0.1 });
    for (let i = 0; i < strands; i++) {
      const dx = -0.55 + (i % 3) * 0.55, h = 7.55 + Math.floor(i / 3) * 0.5 + (i % 2) * 0.1;
      f.cable([s, d + dx, f.roadY(s) + h], [s + step, d + dx, f.roadY(s + step) + h - (i % 3) * 0.2], { sag: 0.25 + (i % 4) * 0.14, radius: 0.012 });
    }
  });
}
function streetLamp(b, { h = 7.5, arm = 1.6 } = {}) {
  b.cyl(0, -0.4, 0, 0.13, 0.07, h + 0.4, 'metal#8a9096', { seg: 8 });
  b.beam(V(0, h - 0.1, 0), V(0, h + 0.35, arm), 0.09, 'metal#8a9096');
  b.box(-0.16, h + 0.27, arm - 0.1, 0.16, h + 0.4, arm + 0.45, 'metal#50555c', { bottom: true });
  b.box(-0.11, h + 0.245, arm, 0.11, h + 0.27, arm + 0.38, { l: 'paint', c: '#ffd9a0', glow: 3 }, { bottom: true, top: false });
}
// low plastic stools and tables of a pavement eatery, with diners
function eatery(b, rnd) {
  for (let i = 0; i < 2; i++) {
    const x = i * 2.1 - 1.05, z = rnd() * 0.6 - 0.3, c = pick(rnd, ['#c8322a', '#2c6cc0', '#2e8a4c']);
    b.box(x - 0.42, 0.44, z - 0.3, x + 0.42, 0.48, z + 0.3, 'metal#c4c8cc', { bottom: true });
    for (const [dx, dz] of [[-0.36, -0.24], [0.36, -0.24], [-0.36, 0.24], [0.36, 0.24]]) b.beam(V(x + dx, 0, z + dz), V(x + dx, 0.45, z + dz), 0.035, 'metal#9aa0a6');
    for (let k = 0; k < 3; k++) b.lathe(x - 0.22 + k * 0.22, 0.48, z + (k % 2 ? 0.1 : -0.08), [[0.04, 0], [0.09, 0.05], [0.095, 0.06]], 'paint#eeeae0', { seg: 9 });
    b.cyl(x + 0.3, 0.48, z, 0.03, 0.035, 0.18, 'glass#b07038', { seg: 7 });
    for (const s of [-1, 1]) {
      const cz = z + s * 0.62;
      b.lathe(x, 0, cz, [[0.19, 0], [0.13, 0.26], [0.16, 0.3], [0.01, 0.31]], `paint${c}`, { seg: 4, flat: true });
    }
  }
  b.cyl(2.3, 0, 0, 0.03, 0.03, 2.3, 'metal#9aa0a6', { seg: 6 });
  b.lathe(1.6, 2.2, 0, [[1.6, 0], [1.0, 0.3], [0.02, 0.5]], `fabric${pick(rnd, ['#c8322a', '#2c6cc0', '#e8a020', '#2e8a4c'])}`, { seg: 8, flat: true });
  b.beam(V(2.3, 2.25, 0), V(1.6, 2.68, 0), 0.04, 'metal#9aa0a6');
}
// glass street cart with a lamp: bánh mì, xôi, hủ tiếu ...
function foodCart(b, sign, rnd) {
  wheel(b, -0.62, 0.3, 0, 0.3, 0.04); wheel(b, 0.62, 0.3, 0, 0.3, 0.04);
  b.box(-0.8, 0.45, -0.42, 0.8, 0.95, 0.42, { l: 'metal', c: '#c8ccd0', glow: 0.12 }, { bottom: true });
  for (const x of [-0.78, 0.78]) for (const z of [-0.4, 0.4]) b.beam(V(x, 0.95, z), V(x, 1.85, z), 0.035, 'metal#d8dce0');
  b.box(-0.84, 1.85, -0.46, 0.84, 1.93, 0.46, 'metal#d8dce0', { bottom: true });
  b.box(-0.7, 0.95, -0.36, 0.7, 1.02, 0.36, { l: 'paint', c: '#f4e2b0', glow: 1.2 });
  for (let i = 0; i < 12; i++) limb(b, V(-0.55 + (i % 6) * 0.2, 1.08 + Math.floor(i / 6) * 0.11, -0.12), V(-0.5 + (i % 6) * 0.2, 1.09 + Math.floor(i / 6) * 0.11, 0.14), 0.045, 'paint#d9a048');
  b.sign(sign, 0, 2.17, 0.47, { width: 1.7, back: true });
}

// a wooden-slat bench of the promenades, facing +z
function promenadeBench(b, x, z) {
  for (let k = 0; k < 4; k++) b.box(x - 0.85, 0.42, z - 0.2 + k * 0.13, x + 0.85, 0.46, z - 0.1 + k * 0.13, 'wood#9a6a3c', { bottom: true });
  for (let k = 0; k < 3; k++) b.box(x - 0.85, 0.56 + k * 0.14, z - 0.3 - k * 0.03, x + 0.85, 0.66 + k * 0.14, z - 0.26 - k * 0.03, 'wood#9a6a3c', { bottom: true });
  for (const sx of [-0.7, 0.7]) { b.beam(V(x + sx, -0.1, z - 0.22), V(x + sx, 0.98, z - 0.34), 0.06, 'metal#2e3438'); b.beam(V(x + sx, -0.1, z + 0.22), V(x + sx, 0.43, z + 0.2), 0.06, 'metal#2e3438'); b.beam(V(x + sx, 0.42, z - 0.24), V(x + sx, 0.42, z + 0.24), 0.05, 'metal#2e3438'); }
}
// bench, stone planter with flowers and a small litter bin
function promenadeSeat(b, rnd) {
  promenadeBench(b, 0, 0);
  b.box(1.25, -0.1, -0.45, 2.35, 0.5, 0.45, 'stone#cabfae');
  for (let i = 0; i < 70; i++) blob(b, range(rnd, 1.35, 2.25), 0.52 + rnd() * 0.22, range(rnd, -0.36, 0.36), 0.085, 0.07, 0.085, i % 3 ? 'leaf#4c7c28' : pick(rnd, ['paint#e83c6c', 'paint#f8c41c', 'paint#e8281c']), dot);
  b.cyl(-1.35, 0, 0, 0.2, 0.24, 0.75, 'metal#3c6c5c', { seg: 10 });
}
// the deep back baskets of the highlands set down at the roadside, full of maize and greens
function backBaskets(b, rnd) {
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.62 + rnd() * 0.12, z = rnd() * 0.3;
    b.lathe(x, 0, z, [[0.14, 0], [0.2, 0.24], [0.27, 0.56], [0.255, 0.58]], i % 2 ? 'thatch#8a6434' : 'thatch#9a7440', { seg: 12 });
    for (const s of [-1, 1]) b.beam(V(x + s * 0.11, 0.5, z + 0.24), V(x + s * 0.13, 0.16, z + 0.27), 0.028, 'fabric#2a1c2c');
    for (let k = 0; k < 16; k++) {
      const a = rnd() * TAU, r = rnd() * 0.17, at = V(x + Math.cos(a) * r, 0.52 + rnd() * 0.08, z + Math.sin(a) * r);
      if (i === 1) b.blade(at, at.clone().add(V(rnd() * 0.3 - 0.15, 0.16 + rnd() * 0.16, rnd() * 0.3 - 0.15)), at.clone().add(V(0.08, 0.02, 0.04)), 'leaf#5c8c2a');
      else limb(b, at, at.clone().add(V(rnd() * 0.14 - 0.07, 0.14, rnd() * 0.14 - 0.07)), 0.035, 'paint#e8b42c');
    }
  }
  b.box(-1.5, 0.3, -0.75, 1.5, 0.36, -0.45, 'wood#7a5634', { bottom: true });
  for (const x of [-1.35, 1.35]) b.box(x - 0.08, -0.1, -0.7, x + 0.08, 0.3, -0.5, 'wood#5a3c24');
}
// a village primary school as they stand all over the highlands: yellow walls, long veranda, red
// roof, the flag in the swept yard and a low wall along the road
function village_school(b, sign, flag) {
  b.box(-11, -0.3, -8, 11, 0.02, 7.4, 'concrete#b8b0a0').box(-11, -6, -8, 11, -0.3, 7.4, 'rubble#8c8478', { top: false });
  b.box(-9.6, 0, -7, 9.6, 3.5, -3.2, 'plaster#f0c44c', { top: false });
  b.facade({ x0: -9.6, x1: 9.6, y0: 0.3, z: -3.18, floors: 1, fh: 3.2, bays: 8, wall: 'plaster#f0c44c', win: 'shutters#3c7ca8', ww: 0.62, wh: 0.6, door: [1, 4, 6], doorFill: 'door#3c6c8c', frame: 'paint#f4ecd8', cornice: false });
  b.hip(0, 3.5, -5.1, 19.2, 3.9, 1.9, 'tile#b8442c', { over: 0.7 });
  b.box(-9.6, 0, -3.2, 9.6, 0.3, -1.6, 'concrete#c8c0b0');
  b.quad(V(-9.8, 2.75, -1.3), V(9.8, 2.75, -1.3), V(9.8, 3.25, -3.1), V(-9.8, 3.25, -3.1), 'tile#b8442c', { double: true });
  for (let i = 0; i <= 8; i++) b.box(-9.6 + i * 2.4 - 0.11, 0.3, -1.72, -9.6 + i * 2.4 + 0.11, 2.8, -1.5, 'plaster#f4d470');
  b.sign(sign, 0, 3.05, -1.26, { width: 6.4, back: true, edge: 'wood#4a2a1a' });
  b.cyl(0, 0, 2.2, 0.07, 0.04, 6.6, 'metal#c8ccd2', { seg: 8 });
  b.sign(flag, 0.66, 6.1, 2.2, { width: 1.25, back: false }).sign(flag, 0.66, 6.1, 2.2, { width: 1.25, back: false, ry: Math.PI });
  b.box(-0.6, 0, 1.6, 0.6, 0.28, 2.8, 'brick#a85c40');
  for (let x = -11; x <= 11; x += 1.1) if (Math.abs(x) > 1.6) b.box(x - 0.55, -0.6, 7.1, x + 0.55, 0.62, 7.36, 'plaster#d8a847');
  for (const x of [-1.7, 1.7]) b.box(x - 0.22, -0.6, 7.0, x + 0.22, 1.9, 7.46, 'plaster#c8962f');
}
// an angler's pitch on the lake shore: rods on their rests, a low stool, bucket and hat
function anglerPitch(b) {
  for (const x of [-0.7, 0.3]) {
    b.beam(V(x, 0.12, 0.1), V(x + 0.5, 1.5, 2.6), 0.022, 'wood#8a6a44');
    b.beam(V(x + 0.12, -0.1, 0.55), V(x + 0.12, 0.42, 0.62), 0.035, 'wood#6a4c30');
  }
  for (const [x, z] of [[-0.35, -0.35], [0.75, -0.5]]) b.lathe(x, 0, z, [[0.19, 0], [0.13, 0.26], [0.16, 0.3], [0.01, 0.31]], 'paint#2c6cc0', { seg: 4, flat: true });
  b.cyl(1.25, 0, 0.1, 0.15, 0.19, 0.3, 'paint#d8362c', { seg: 10 });
  b.lathe(0.75, 0.31, -0.5, [[0.3, 0], [0.02, 0.19]], 'thatch#f2e2b4', { seg: 14, flat: true });
  b.box(-1.5, 0, -0.3, -0.95, 0.24, 0.2, 'metal#3c6c4c');
}

/* ============================ rock: limestone towers, boulders, cliffs ============================ */
// A limestone tower: sheer fluted walls, a wave-cut notch at the foot, bushy crown and ledges.
// h metres tall, r radius. kind 0 tower, 1 dome, 2 double peak, 3 leaning stack
function karst(rockMat, leafMat, seed, { h = 60, r = 24, kind = 0, detail = 1 } = {}) {
  const rnd = rng(seed), J = detail ? 40 : 17, K = detail ? 26 : 10;
  const rock = new Soup(), green = new Soup();
  const ex = 0.75 + rnd() * 0.6, ez = 0.75 + rnd() * 0.6, lean = (kind === 3 ? 0.22 : 0.08) * (rnd() - 0.3);
  const ph = rnd() * 10;
  const radius = (u, a) => {
    const base = kind === 1 ? Math.pow(Math.max(0, 1 - Math.pow(u, 2.3)), 0.52)
      : kind === 3 ? (u < 0.18 ? 0.95 - u * 0.17 : u < 0.62 ? 0.92 + 0.14 * Math.sin((u - 0.18) * 7) : Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.385) ** 2)) * 0.98)
        : (u < 0.6 ? 1.0 - 0.2 * u : 0.88 * Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.405) ** 2)));
    const notch = u < 0.07 ? 0.84 + 0.16 * smooth(0.028, 0.07, u) - 0.1 * (1 - smooth(0.0, 0.045, u)) * 0 : 1;
    const lobes = 1 + 0.34 * fbm(Math.cos(a) * 1.7 + ph, Math.sin(a) * 1.7 + u * 2.2, 3);
    const flute = 1 + 0.16 * (ridged(a * 4.2 + ph, u * 1.6, 3) - 0.6) + 0.1 * fbm(a * 11, u * 14 + ph, 2);
    return r * base * notch * lobes * flute;
  };
  const top = (u, a) => (kind === 2 ? h * u * (0.72 + 0.28 * Math.abs(Math.cos(a * 1 + ph)) + 0.1 * fbm(a * 3, ph, 2)) : h * u * (1 + 0.14 * u * u * fbm(Math.cos(a) * 2 + ph, Math.sin(a) * 2, 3)));
  const P = [], VEG = [];
  for (let k = 0; k <= K; k++) {
    const u = Math.pow(k / K, 0.86);
    for (let j = 0; j <= J; j++) {
      const a = (j % J) / J * TAU, rr = k === K ? 0.3 : radius(u, a);
      const y = top(u, a);
      P.push(V(Math.cos(a) * rr * ex + lean * y, y, Math.sin(a) * rr * ez));
    }
  }
  const at = (k, j) => P[k * (J + 1) + ((j % J) + J) % J];
  const N = [];
  for (let k = 0; k <= K; k++) {
    for (let j = 0; j <= J; j++) {
      const du = V().subVectors(at(Math.min(K, k + 1), j), at(Math.max(0, k - 1), j));
      const da = V().subVectors(at(k, j + 1), at(k, j - 1));
      const n = V().crossVectors(du, da).normalize();
      const p = at(k, j);
      if (n.x * p.x + n.z * p.z < 0 && Math.hypot(p.x, p.z) > 1) n.negate();
      if (k === K) n.set(0, 1, 0);
      N.push(n);
      const u = k / K;
      // green wherever soil can stay: the crown, ledges, and patches up the walls
      let veg = smooth(0.12, 0.46, n.y) + smooth(0.55, 0.9, u) * 0.75 + (fbm(p.x * 0.09 + ph, (p.y + p.z) * 0.07, 4) * 2.2);
      if (p.y < Math.min(6, h * 0.1)) veg = 0;
      VEG.push(clamp01(veg));
    }
  }
  const stoneTint = ['#9a958a', '#a8a294', '#8d8b84'];
  const greenTint = ['#2f4c22', '#3c5c26', '#48662a'];
  const colourOf = (idx, y) => {
    if (VEG[idx] > 0.55) return col(greenTint[(hash(idx * 3.1) * 3) | 0]);
    if (y < 1.9) return col('#3e3628');
    if (y < 3.6) return col('#6c6050');
    return col(stoneTint[(hash(idx * 1.7 + seed) * 3) | 0]);
  };
  for (let k = 0; k < K; k++) {
    for (let j = 0; j < J; j++) {
      const i00 = k * (J + 1) + j, i01 = i00 + 1, i10 = i00 + J + 1, i11 = i10 + 1;
      for (const [a, b, c] of [[i00, i10, i01], [i01, i10, i11]]) {
        for (const i of [a, b, c]) rock.vert(P[i], N[i], 0, 0, colourOf(i, P[i].y), VEG[i]);
      }
    }
  }
  // bushes and small trees rooted in the green patches
  const want = detail ? Math.round(230 + h * 2.6) : 66;
  for (let i = 0, made = 0; i < want * 6 && made < want; i++) {
    const k = 2 + ((rnd() * (K - 2)) | 0), j = (rnd() * J) | 0, idx = k * (J + 1) + j;
    if (VEG[idx] < 0.6) continue;
    made++;
    const p = P[idx].clone().lerp(P[idx + 1], rnd()).addScaledVector(N[idx], 0.5 + rnd() * 0.8);
    const size = (detail ? 2.6 : 5.6) * (0.7 + rnd() * 0.8) * Math.min(1.5, Math.max(0.6, h / 60));
    const tone = col(pick(rnd, ['#37562a', '#47682c', '#587a30', '#2c4824', '#668236']));
    const n = N[idx].clone().add(V(0, 0.8, 0)).normalize();
    const yaw = Math.atan2(N[idx].x, N[idx].z) + (rnd() - 0.5) * 1.1;
    const e = new THREE.Euler(-0.35 - rnd() * 0.4, yaw, (rnd() - 0.5) * 0.6, 'YXZ');
    const R = V(size / 2, 0, 0).applyEuler(e), U = V(0, size / 2, 0).applyEuler(e);
    green.quad([p.clone().sub(R).sub(U), p.clone().add(R).sub(U), p.clone().add(R).add(U), p.clone().sub(R).add(U)], rnd() < 0.6 ? LEAF.shrub : LEAF.broad, tone, n);
  }
  return joined(rock, green, rockMat, leafMat);
}
function joined(a, b, matA, matB) {
  const s = new Soup();
  for (const key of ['p', 'n', 'u', 'c', 'v']) s[key] = a[key].concat(b[key]);
  const g = s.geometry();
  g.addGroup(0, a.count, 0);
  g.addGroup(a.count, b.count, 1);
  return { geometry: g, material: [matA, matB] };
}
const karstLod = (rockMat, leafMat, seed, opt) => {
  const full = karst(rockMat, leafMat, seed, opt), far = karst(rockMat, leafMat, seed, { ...opt, detail: 0 });
  return { ...full, lod: far.geometry, castShadow: false };
};
// a weathered boulder or outcrop for shores and road cuts: broken along a few flat joints, rough in
// between, darker where it meets the ground and patchy with lichen
function boulder(soup, rnd, x, y, z, rx, ry, rz, tint = '#8e897e', veg = 0) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, ph = rnd() * 10;
  const joints = Array.from({ length: 6 }, () => ({ n: V(rnd() - 0.5, rnd() - 0.35, rnd() - 0.5).normalize(), at: 0.58 + rnd() * 0.3 }));
  const pts = [], shade = [], base = col(tint), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i);
    const k = 1 + 0.5 * fbm(v.x * 1.7 + ph, v.y * 1.7 + v.z * 1.3, 3) + 0.2 * noise(v.x * 4.1 + ph, v.y * 4.3 - v.z * 3.7);
    v.multiplyScalar(k);
    for (const j of joints) { const over = v.dot(j.n) - j.at; if (over > 0) v.addScaledVector(j.n, -over * 0.92); }
    const mottle = 0.86 + 0.34 * noise(v.x * 2.3 + ph, v.z * 2.3 + v.y * 1.7) + 0.12 * noise(v.x * 6 - ph, v.y * 6 + v.z * 5);
    shade.push(mottle * (0.55 + 0.45 * smooth(-0.85, -0.05, v.y)));
    pts.push(V(v.x * rx + x, v.y * ry + y, v.z * rz + z));
  }
  for (let i = 0; i < pts.length; i += 3) {
    const n = V().subVectors(pts[i + 1], pts[i]).cross(V().subVectors(pts[i + 2], pts[i])).normalize();
    for (let j = 0; j < 3; j++) {
      const q = pts[i + j], smoothN = V((q.x - x) / rx / rx, (q.y - y) / ry / ry, (q.z - z) / rz / rz).normalize().multiplyScalar(0.55).add(n).normalize();
      c.copy(base).multiplyScalar(shade[i + j]);
      soup.vert(q, smoothN, 0, 0, c, veg * smooth(0.45, 0.9, smoothN.y));
    }
  }
  g.dispose();
}

/* ============================ moving things ============================ */
// a set piece part as its own mesh, so it can move
function mover(f, part, s, d, y, rot = 0) {
  const m = new THREE.Mesh(part.geometry || part[0], part.material || part[1]);
  m.castShadow = m.receiveShadow = true;
  f.add(m, s, d, { y });
  m.rotation.y = rot;
  return m;
}
// drifting banks of cloud that always face the camera
function cloudBank(f, mat, puffs) {
  const geo = f.own(new THREE.PlaneGeometry(1, 1));
  const mesh = new THREE.InstancedMesh(geo, mat, puffs.length);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  f.group.add(mesh);
  f.own(mesh);
  const o = new THREE.Object3D(), eye = V();
  const update = ({ t = 0, camera } = {}) => {
    if (camera) eye.copy(camera.position).sub(f.group.position);
    puffs.forEach((q, i) => {
      o.position.set(f.roadX(q.s) + q.d + Math.sin(t * 0.04 + i) * 6, q.y + Math.sin(t * 0.09 + i * 2) * 0.7, -(q.s - f.zero) + Math.cos(t * 0.03 + i) * 5);
      o.lookAt(eye.x, o.position.y + (eye.y - o.position.y) * 0.4, eye.z);
      o.scale.set(q.w, q.h, 1);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  update();
  return { update };
}
// sparks of a firework show or a dragon's breath: points that burst and fall
function sparks(f, n, size) {
  const geo = f.own(new THREE.BufferGeometry());
  const pos = new Float32Array(n * 3), color = new Float32Array(n * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = f.own(new THREE.CanvasTexture(c));
  const mat = f.own(new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  f.group.add(points);
  return { pos, color, geo, points, mat };
}
// local position inside an event frame
const local = (f, s, d, y) => V(f.roadX(s) + d, y, -(s - f.zero));

// two veils of water: narrow where it leaves the lip, spreading and leaping out towards the foot.
// (s, d) is just in front of the rock face, y the pool.
function fallVeils(f, mat, s, d, y, width, height) {
  const veil = (w, h, dx, out, lift) => {
    const geo = f.own(new THREE.PlaneGeometry(w, h, 8, 18));
    const uv = geo.attributes.uv, p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i), v = uv.getY(i), fall = 1 - v;
      p.setXYZ(i, p.getX(i) * (0.45 + 0.75 * fall) + dx * fall + 0.25 * Math.sin(v * 17 + u * 5), p.getY(i), out * fall * fall + 0.5 * Math.sin(Math.PI * u) * (0.4 + fall) + 0.14 * Math.sin(v * 31 + u * 11));
      uv.setY(i, v * (h / 7));
    }
    geo.computeVertexNormals();
    const sheet = f.add(new THREE.Mesh(geo, mat), s, d + lift * -Math.sign(d), { y: y + h / 2 });
    sheet.rotation.y = f.facing(s, Math.sign(d));
  };
  veil(width, height, 0, 1.7, 0.2);
  veil(width * 0.45, height * 0.82, width * 0.45, 2.2, 0.55);
}

// a hillside with a bay cut into it at each waterfall [route distance, depth of the bay]: the road
// keeps its level, the ground falls a little to the pool and the slope starts again behind the rock
const gorge = (base, bays) => (s, a, ry, level, side) => {
  let y = base(s, a, ry, level, side);
  // [route distance, depth back from the road, drop of the floor below the road, half length, fade]
  for (const [at, depth, drop = 1.1, inner = 9, outer = 24] of bays) {
    const k = 1 - smooth(inner, outer, Math.abs(s - at));
    if (k > 0) y = lerp(y, Math.min(y, ry - 0.3 - smooth(5, 9, a) * drop + smooth(depth, depth + 6, a) * 22), k);
  }
  return y;
};

/* ============================ shared parts ============================ */
// materials and plants every destination builds on. Returns the maker helpers bound to them.
function toolbox(assets, kit, seed) {
  const atlas = kit.own(paintAtlas());
  const leafMat = kit.own(leafMaterial(atlas));
  const rockMat = kit.own(rockMaterial());
  const parts = {};
  const R = kit.rng(seed);
  const t = {
    kit, parts, leafMat, rockMat, R,
    make(name, fn) {
      // a part that holds animals gets light ones for the far chunks
      const made = kit.make(fn);
      parts[name] = made[0].userData.farPart ? adopt({ geometry: made[0], material: made[1] }) : made;
      return parts[name];
    },
    lod(name, fn, far) { parts[name] = kit.makeLod(fn, far); return parts[name]; },
    small(name, fn) { const [geometry, material] = kit.make(fn); parts[name] = { geometry, material, detail: true }; return parts[name]; },
    leaves(name, fn, detail = false) { const s = new Soup(); fn(s); parts[name] = leafOnly(s, leafMat, detail); return parts[name]; },
    tuft(name, cell, colours, opt) { parts[name] = tuftPart(leafMat, kit.rng(seed + name.length), cell, colours, opt); return parts[name]; },
    // a tree or bush: the forest draws it (see standIn in vegetation.js)
    forest(name, spec) { parts[name] = { geometry: standIn(spec), material: kit.material, castShadow: false }; return parts[name]; },
    // grass, rice and reeds as tufts of photographic cards, drawn near the car only
    blades(name, spec) { parts[name] = { geometry: standIn(spec), material: kit.material, detail: true }; return parts[name]; },
    // a far piece of woodland: n trees of about h metres scattered over `wide` metres
    wood(name, species, { n = 6, wide = 14, h = 7, seed: own = 5 } = {}) {
      const r = kit.rng(own);
      const list = [];
      for (let i = 0; i < n; i++) list.push({ at: V((r() - 0.5) * wide, -0.4 - r() * 0.5, (r() - 0.5) * wide), h: h * (0.7 + r() * 0.6), species: species[i % species.length], lod: 2.2 });
      parts[name] = { geometry: standWood(list), material: kit.material, castShadow: false };
      return parts[name];
    },
    stone(name, fn, lite) {
      const s = new Soup(); fn(s, kit.rng(seed + 77));
      parts[name] = { geometry: s.geometry(), material: rockMat };
      if (lite) { const l = new Soup(); lite(l, kit.rng(seed + 77)); parts[name].lod = l.geometry(); }
      return parts[name];
    },
  };
  return t;
}

/* =====================================================================================
   HẠ LONG: limestone towers standing in an emerald bay, sail boats, Hòn Gai's fishing port,
   the Bãi Cháy cable bridge and the causeway out among the islands. Summer, flame trees.
   ===================================================================================== */
const HL_H = (s) => 4.4 + 0.25 * Math.sin(s / 170) + 23 * smooth(2800, 3280, s) * (1 - smooth(3620, 4100, s));

// battened fan sail of the bay's traditional-style boats, in the x-y plane, mast at x = 0
function fanSail(b, x, y0, h, w, colour = '#b0622c') {
  const n = 7;
  const edge = (t) => V(x - w * (0.45 + 0.55 * Math.sin(Math.PI * (0.12 + t * 0.74))), y0 + h * t * (1 - 0.06 * t) + (t > 0.9 ? 0.35 : 0), 0);
  const luff = (t) => V(x + w * 0.14 * (1 - t), y0 + h * t * 0.94, 0);
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, tone = `fabric${i % 2 ? colour : '#c2733a'}`;
    const mid = luff((t0 + t1) / 2).lerp(edge((t0 + t1) / 2), 0.55).add(V(0, 0, 0.14));
    const a = luff(t0), c = edge(t0), d = edge(t1), e = luff(t1);
    b.blade(a, c, mid, tone).blade(c, d, mid, tone).blade(d, e, mid, tone).blade(e, a, mid, tone);
    b.beam(luff(t0), edge(t0), 0.07, 'wood#5a3a22');
  }
  b.beam(luff(1), edge(1), 0.12, 'wood#5a3a22');
  b.beam(V(x, y0 - 1.6, 0), V(x, y0 + h + 0.9, 0), 0.22, 'wood#6a4428');
}
// wooden overnight cruiser with three sails, bow towards +x, about 30 m
function sailBoat(b, flag, { sails = true } = {}) {
  b.hull(0, 0.2, 0, 30, 7, 2.3, 'wood#6b3a22', { sheer: 1.9, rim: 'paint#c8962c', stern: 0.62, seg: 18 });
  b.box(-10.5, 1.7, -2.9, 7.5, 2.05, 2.9, 'wood#8a5a34');
  for (const s of [-1, 1]) {
    b.at(-1.5, 2.05, s * 2.7, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -8.4, x1: 8.4, y0: 0, z: 0, floors: 1, fh: 2.5, bays: 9, wall: 'wood#7a4a2a', win: 'window', ww: 0.66, wh: 0.62, frame: 'wood#c89c58', cornice: false }));
  }
  for (const x of [-9.9, 6.9]) b.box(x - 0.08, 2.05, -2.7, x + 0.08, 4.55, 2.7, 'wood#7a4a2a');
  b.box(-10.4, 4.55, -3.1, 7.6, 4.75, 3.1, 'wood#c29a68', { bottom: true });
  for (const s of [-1, 1]) b.railing(V(-10.2, 4.75, s * 2.95), V(7.4, 4.75, s * 2.95), 0.95, 'wood#8a5a34', { gap: 0.55, post: 0.06 });
  // upper saloon and awning
  for (const s of [-1, 1]) b.at(-4, 4.75, s * 1.9, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -4.2, x1: 4.2, y0: 0, z: 0, floors: 1, fh: 2.2, bays: 5, wall: 'wood#8a5630', win: 'window', ww: 0.7, wh: 0.6, frame: 'wood#d0a868', cornice: false }));
  b.hip(-4, 6.95, 0, 8.8, 4.2, 0.55, 'wood#a8743c', { over: 0.45 });
  for (let i = 0; i < 7; i++) b.lathe(2.4 + i * 0.72, 4.75, i % 2 ? 1.4 : -1.4, [[0.26, 0], [0.3, 0.42], [0.1, 0.45]], 'paint#eeeae0', { seg: 7 });
  // bowsprit dragon-neck and stern gallery
  b.beam(V(14.4, 3.6, 0), V(17.6, 5.0, 0), 0.26, 'paint#b8862a').dome(17.8, 4.95, 0, 0.38, 'paint#c23a1e', { seg: 8, steps: 3 });
  b.box(-14.4, 2.1, -2.4, -10.6, 2.35, 2.4, 'wood#8a5a34', { bottom: true });
  b.railing(V(-14.3, 2.35, -2.3), V(-14.3, 2.35, 2.3), 0.9, 'wood#c29a68', { gap: 0.35, post: 0.07 });
  if (sails) { fanSail(b, -9.2, 6.6, 9.5, 5.6); fanSail(b, 1.5, 7.4, 12.5, 7.2); fanSail(b, 10, 4.6, 8, 4.6); }
  else for (const [x, h] of [[-9.2, 11], [1.5, 14], [10, 9]]) b.beam(V(x, 4, 0), V(x, 4 + h, 0), 0.2, 'wood#6a4428');
  b.sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false }).sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false, ry: Math.PI });
  b.beam(V(-14.2, 2.3, 0), V(-14.3, 5.2, 0), 0.08, 'wood#6a4428');
}
// white day-cruiser with three decks
function cruiseShip(b, flag) {
  b.hull(0, 0.1, 0, 36, 8.4, 2.1, 'paint#eceae4', { sheer: 0.9, rim: 'paint#1f4a7a', stern: 0.75, seg: 18, deck: 'wood#b08a60' });
  b.box(-17, 0.25, -3.6, 12, 0.7, 3.6, 'paint#1f3c66');
  const decks = [[-15, 10, 3.6, 2.2], [-13, 7, 3.3, 5.0], [-9, 3, 2.8, 7.8]];
  decks.forEach(([x0, x1, hw, y], i) => {
    for (const s of [-1, 1]) b.at(0, y, s * hw, s > 0 ? 0 : Math.PI, () => b.facade({ x0: s > 0 ? x0 : -x1, x1: s > 0 ? x1 : -x0, y0: 0, z: 0, floors: 1, fh: 2.6, bays: Math.round((x1 - x0) / 2.3), wall: 'paint#f4f2ec', win: 'window', ww: 0.78, wh: 0.66, frame: 'wood#9a6a3a', cornice: false }));
    for (const x of [x0, x1]) b.box(x - 0.08, y, -hw, x + 0.08, y + 2.6, hw, 'paint#f4f2ec');
    b.box(x0 - 1.4, y + 2.6, -hw - 0.55, x1 + 1.6, y + 2.8, hw + 0.55, 'paint#f4f2ec', { bottom: true });
    for (const s of [-1, 1]) b.railing(V(x0 - 1.3, y + 2.8, s * (hw + 0.45)), V(x1 + 1.5, y + 2.8, s * (hw + 0.45)), 0.95, i === 2 ? 'metal#e8e8e4' : 'wood#8a5a34', { gap: 0.6, post: 0.05 });
  });
  b.beam(V(-3, 10.6, 0), V(-3.6, 14, 0), 0.16, 'metal#d0d4d8');
  b.sign(flag, -16.4, 6, 0, { width: 1.8, back: false }).sign(flag, -16.4, 6, 0, { width: 1.8, back: false, ry: Math.PI });
  b.beam(V(-17.2, 2.2, 0), V(-17.5, 6.7, 0), 0.09, 'metal#d0d4d8');
}
// the blue wooden fishing boats of Hòn Gai, with squid lamps strung on a boom
function fishingBoat(b, flag, rnd, { lamps = true } = {}) {
  const hull = pick(rnd, ['#1f63a0', '#2778b0', '#155a8a', '#2a6a7a']);
  b.hull(0, 0.1, 0, 14, 3.9, 1.35, `paint${hull}`, { sheer: 1.35, rim: 'paint#c23a24', stern: 0.55, seg: 14 });
  b.hull(0, -0.05, 0, 13.4, 3.7, 0.55, 'paint#8c2a20', { sheer: 0.9, rim: 'paint#8c2a20', deck: 'paint#8c2a20', stern: 0.55, seg: 10 });
  b.box(-5.4, 1.2, -1.35, -1.8, 3.2, 1.35, 'paint#3f8cb4');
  for (const s of [-1, 1]) for (const x of [-4.6, -3.3]) b.quad(V(x - 0.45 * s, 2.0, s * 1.37), V(x + 0.45 * s, 2.0, s * 1.37), V(x + 0.45 * s, 2.8, s * 1.37), V(x - 0.45 * s, 2.8, s * 1.37), 'window');
  b.gable(-3.6, 3.2, 0, 3.9, 2.9, 0.45, 'metal#3a7ca0', { over: 0.15, ridge: false });
  for (const x of [-1.2, 3.6]) b.beam(V(x, 1.2, 0), V(x, 5.4, 0), 0.1, 'wood#8a6a44');
  b.beam(V(-1.2, 5.2, 0), V(3.6, 4.9, 0), 0.05, 'wood#8a6a44');
  if (lamps) for (let i = 0; i < 9; i++) { const x = -0.9 + i * 0.52; b.beam(V(x, 5.17 - i * 0.035, 0), V(x, 4.95 - i * 0.035, 0), 0.012, 'paint#111'); blob(b, x, 4.88 - i * 0.035, 0, 0.09, 0.13, 0.09, { l: 'paint', c: '#fff2c4', glow: 2.6 }); }
  for (let i = 0; i < 9; i++) { const x = range(rnd, -0.8, 4.2), z = range(rnd, -1.1, 1.1); if (i % 2) b.cyl(x, 1.3, z, 0.3, 0.36, 0.5, pick(rnd, ['paint#2c6cc0', 'paint#c8322a', 'paint#d8d0c0']), { seg: 8 }); else blob(b, x, 1.45, z, 0.5, 0.22, 0.4, pick(rnd, ['fabric#3c6c5a', 'fabric#2a5a8a'])); }
  for (const s of [-1, 1]) for (let x = -3.5; x < 4; x += 2.4) b.mesh(new THREE.TorusGeometry(0.33, 0.1, 5, 10), 'paint#151515', new THREE.Matrix4().makeTranslation(x, 0.9, s * (1.95 - Math.abs(x) * 0.08)));
  b.beam(V(6.6, 2.4, 0), V(7.0, 4.2, 0), 0.06, 'wood#8a6a44');
  b.sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false }).sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false, ry: Math.PI });
  if (rnd() < 0.7) person(b, { x: 0.8, y: 1.15, z: 0.3, ry: rnd() * 6, pose: pick(rnd, ['stand', 'squat']), top: pick(rnd, SHIRTS), hat: 'non', skin: SKIN[3] });
}
// lighter boats for the anchorage further off
function sailFar(b, flag, { sails = true } = {}) {
  b.hull(0, 0.2, 0, 30, 7, 2.3, 'wood#6b3a22', { sheer: 1.9, rim: 'paint#c8962c', stern: 0.62, seg: 7, deck: 'wood#8a5a34' });
  for (const [x0, x1, hw, y0, y1] of [[-9.9, 6.9, 2.7, 2.0, 4.6], [-8.2, 0.2, 1.9, 4.75, 6.95]]) {
    b.box(x0, y0, -hw, x1, y1, hw, 'wood#7a4a2a');
    for (const s of [-1, 1]) b.quad(V(s > 0 ? x0 + 0.4 : x1 - 0.4, y0 + 0.7, s * (hw + 0.03)), V(s > 0 ? x1 - 0.4 : x0 + 0.4, y0 + 0.7, s * (hw + 0.03)), V(s > 0 ? x1 - 0.4 : x0 + 0.4, y0 + 1.9, s * (hw + 0.03)), V(s > 0 ? x0 + 0.4 : x1 - 0.4, y0 + 1.9, s * (hw + 0.03)), 'window');
  }
  for (const [x, y0, h, w] of [[-9.2, 6.6, 9.5, 5.6], [1.5, 7.4, 12.5, 7.2], [10, 4.6, 8, 4.6]]) {
    b.beam(V(x, y0 - 2, 0), V(x, y0 + h, 0), 0.22, 'wood#6a4428');
    if (!sails) continue;
    const a = V(x + w * 0.14, y0, 0), c = V(x - w * 0.6, y0 + h * 0.12, 0), d = V(x - w * 0.95, y0 + h * 0.6, 0), e = V(x - w * 0.5, y0 + h * 0.96, 0), m = V(x, y0 + h * 0.94, 0);
    b.blade(a, c, d, 'fabric#b0622c').blade(a, d, e, 'fabric#c2733a').blade(a, e, m, 'fabric#b0622c');
  }
  b.sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false }).sign(flag, -14.9, 4.6, 0, { width: 1.5, back: false, ry: Math.PI });
}
function cruiseFar(b, flag) {
  b.hull(0, 0.1, 0, 36, 8.4, 2.1, 'paint#eceae4', { sheer: 0.9, rim: 'paint#1f4a7a', stern: 0.75, seg: 7, deck: 'wood#b08a60' });
  for (const [x0, x1, hw, y] of [[-15, 10, 3.6, 2.2], [-13, 7, 3.3, 5.0], [-9, 3, 2.8, 7.8]]) {
    b.box(x0, y, -hw, x1, y + 2.6, hw, 'paint#f4f2ec').box(x0 - 1.4, y + 2.6, -hw - 0.55, x1 + 1.6, y + 2.8, hw + 0.55, 'paint#f4f2ec');
    for (const s of [-1, 1]) b.quad(V(s > 0 ? x0 + 0.5 : x1 - 0.5, y + 0.8, s * (hw + 0.03)), V(s > 0 ? x1 - 0.5 : x0 + 0.5, y + 0.8, s * (hw + 0.03)), V(s > 0 ? x1 - 0.5 : x0 + 0.5, y + 2.1, s * (hw + 0.03)), V(s > 0 ? x0 + 0.5 : x1 - 0.5, y + 2.1, s * (hw + 0.03)), 'window');
  }
  b.sign(flag, -16.4, 6, 0, { width: 1.8, back: false }).sign(flag, -16.4, 6, 0, { width: 1.8, back: false, ry: Math.PI });
}
function fishingFar(b, flag, rnd) {
  const hull = pick(rnd, ['#1f63a0', '#2778b0', '#155a8a', '#2a6a7a']);
  b.hull(0, 0.1, 0, 14, 3.9, 1.35, `paint${hull}`, { sheer: 1.35, rim: 'paint#c23a24', stern: 0.55, seg: 6, deck: 'paint#8c2a20' });
  b.box(-5.4, 1.2, -1.35, -1.8, 3.4, 1.35, 'paint#3f8cb4');
  for (const x of [-1.2, 3.6]) b.beam(V(x, 1.2, 0), V(x, 5.4, 0), 0.12, 'wood#8a6a44');
  b.beam(V(-1.2, 5.1, 0), V(3.6, 4.85, 0), 0.1, { l: 'paint', c: '#fff2c4', glow: 1.6 });
  b.sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false }).sign(flag, 7.45, 3.95, 0, { width: 0.85, back: false, ry: Math.PI });
}
// bamboo-and-timber sampan rowed standing up
function sampan(b, rnd) {
  b.hull(0, 0, 0, 5.2, 1.5, 0.42, 'wood#7a5230', { sheer: 0.5, rim: 'wood#4a2e1a', stern: 0.3, seg: 12 });
  person(b, { x: -1.5, y: 0.3, z: 0, ry: Math.PI / 2, pose: 'row', top: pick(rnd, ['#6c8c5a', '#7a5a8a', '#c88a9a', '#5a7aa0']), hat: 'non', long: true, mask: rnd() < 0.5 ? '#c8c0b0' : null });
  for (const s of [-1, 1]) b.beam(V(-1.15, 1.35, s * 0.3), V(-0.1, 0.0, s * 2.1), 0.05, 'wood#a9885a').box(-0.45, -0.1, s * 2.1 - 0.12, 0.25, 0.0, s * 2.1 + 0.12, 'wood#a9885a', { bottom: true });
  for (let i = 0; i < 6; i++) b.dome(0.5 + (i % 3) * 0.34, 0.34, (i % 2 - 0.5) * 0.4, 0.16, pick(rnd, ['paint#e8a020', 'leaf#5c8a2a', 'paint#c8d860', 'paint#b83a2a']), { seg: 7, steps: 2 });
}
function kayak(b, colour, rnd) {
  b.hull(0, -0.02, 0, 3.6, 0.82, 0.24, `paint${colour}`, { sheer: 0.14, rim: `paint${colour}`, deck: `paint${colour}`, stern: 0.2, seg: 10 });
  for (const x of [-0.7, 0.5]) {
    person(b, { x, y: -0.2, z: 0, ry: Math.PI / 2, pose: 'sit', top: '#e8621c', bottom: '#33384a', hat: rnd() < 0.5 ? 'non' : 'cap', helmet: '#3a5a8a', skin: pick(rnd, SKIN) });
    b.beam(V(x + 0.34, 0.5, -1.1), V(x + 0.3, 0.72, 1.1), 0.035, 'metal#22262c');
    for (const s of [-1, 1]) blob(b, x + 0.32, 0.6 + s * 0.11, s * 1.22, 0.04, 0.15, 0.24, 'paint#f4c420');
  }
}
// house of a floating fishing village, on its raft of timber and blue drums
function raftHouse(b, v, rnd) {
  const wall = pick(rnd, ['wood#4f7f9c', 'wood#6c9c7c', 'wood#b88a5a', 'wood#c8b48c']);
  b.box(-5.5, 0.18, -4, 5.5, 0.34, 4, 'wood#8a6c48', { bottom: true });
  for (let x = -5; x <= 5; x += 2) for (const z of [-3.5, 3.5]) b.mesh(new THREE.CylinderGeometry(0.34, 0.34, 1.5, 9).rotateZ(Math.PI / 2), 'paint#1f5c9c', new THREE.Matrix4().makeTranslation(x, 0.0, z));
  b.facade({ x0: -3, x1: 3, y0: 0.34, z: 1.6, floors: 1, fh: 2.5, bays: 3, wall, win: 'window', door: 1, doorFill: 'door#7a5a38', frame: 'wood#e8e0cc', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * 3, 0.34, s * 1.6), V(s * 3, 0.34, -s * 2.4), V(s * 3, 2.84, -s * 2.4), V(s * 3, 2.84, s * 1.6), wall);
  b.quad(V(3, 0.34, -2.4), V(-3, 0.34, -2.4), V(-3, 2.84, -2.4), V(3, 2.84, -2.4), wall);
  b.gable(0, 2.84, -0.4, 6, 4, 1.1, v ? 'metal#2e6ca4' : 'metal#3c8c6c', { over: 0.5, wall });
  for (let i = 0; i < 3; i++) b.cyl(-4.6 + i * 0.85, 0.34, 2.9, 0.32, 0.36, 0.7, pick(rnd, ['paint#2c6cc0', 'paint#c8322a']), { seg: 9 });
  person(b, { x: 3.9, y: 0.34, z: 0.8, ry: rnd() * 6, pose: 'squat', top: pick(rnd, SHIRTS), hat: 'non' });
  b.blade(V(-5.2, 1.6, 0), V(-4.0, 1.5, 0.4), V(-4.6, 0.6, 0.2), 'fabric#4a7a5a');
  b.beam(V(-5.3, 0.3, 0), V(-5.3, 2.0, 0), 0.08, 'wood#6a4a2a').beam(V(-4, 0.3, 0.45), V(-4, 1.9, 0.45), 0.08, 'wood#6a4a2a');
}
function fishPen(b) {
  for (let i = 0; i <= 3; i++) {
    b.box(-9, 0.1, -6 + i * 4 - 0.22, 9, 0.28, -6 + i * 4 + 0.22, 'wood#96784e', { bottom: true });
    b.box(-9 + i * 6 - 0.22, 0.12, -6, -9 + i * 6 + 0.22, 0.3, 6, 'wood#96784e', { bottom: true });
  }
  for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) b.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.75, 8), 'paint#1f5c9c', new THREE.Matrix4().makeTranslation(-9 + i * 6, 0.0, -6 + j * 4));
  for (let i = 0; i < 40; i++) b.beam(V(-8.6 + (i % 10) * 1.9, 0.2, -5.7 + Math.floor(i / 10) * 3.8), V(-8.6 + (i % 10) * 1.9, 1.0, -5.7 + Math.floor(i / 10) * 3.8), 0.05, 'wood#8a6c48');
}
function seaWall(b) {
  b.box(-0.3, -5.5, -10.02, 0.3, 0.12, 10.02, 'stone#b0a798');
  b.box(-0.42, 0.12, -10.02, 0.42, 0.3, 10.02, 'stone#d8d2c4');
  for (let z = -9; z <= 9; z += 2) { b.box(-0.12, 0.3, z - 0.12, 0.12, 1.12, z + 0.12, 'stone#e4ded0'); b.dome(0, 1.12, z, 0.15, 'stone#e4ded0', { seg: 8, steps: 3 }); }
  for (const y of [0.62, 0.95]) b.beam(V(0, y, -10), V(0, y, 10), 0.09, 'stone#e4ded0');
}
// timber jetty with a tying post
function jetty(b, rnd) {
  b.box(-1.6, 1.05, -9, 1.6, 1.25, 9, 'wood#9a7a52', { bottom: true });
  for (let z = -8; z <= 8; z += 4) for (const x of [-1.4, 1.4]) b.cyl(x, -3, z, 0.17, 0.17, 4.6, 'wood#5c442c', { seg: 7 });
  for (let z = -7; z <= 7; z += 7) b.mesh(new THREE.TorusGeometry(0.38, 0.12, 5, 10).rotateY(Math.PI / 2), 'paint#151515', new THREE.Matrix4().makeTranslation(1.72, 0.75, z));
  if (rnd() < 0.8) person(b, { x: rnd() - 0.5, y: 1.25, z: range(rnd, -7, 7), ry: rnd() * 6, pose: 'walk', top: pick(rnd, SHIRTS), hat: rnd() < 0.5 ? 'non' : 'cap', helmet: '#2a4a7a' });
}
// Vietnamese temple: triple gate, stone steps and a hall under curling tile roofs
function temple(b, sign, { wall = '#e4b45a', tile = '#a4523a' } = {}) {
  b.box(-12, -3, -11, 12, 0.9, 4, 'stone#a49c8e');
  for (let i = 0; i < 4; i++) b.box(-4, -1, 4 + i * 0.5, 4, 0.9 - (i + 1) * 0.22, 4.5 + i * 0.5, 'stone#b4ac9e');
  b.facade({ x0: -8, x1: 8, y0: 0.9, z: -3, floors: 1, fh: 3.8, bays: 5, wall: `plaster${wall}`, win: 'lattice#9a2e1c', door: 2, doorFill: 'door#8a2418', ww: 0.82, wh: 0.82, frame: 'wood#6e2616', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * 8, 0.9, -3), V(s * 8, 0.9, -10), V(s * 8, 4.7, -10), V(s * 8, 4.7, -3), `plaster${wall}`, { double: true });
  b.quad(V(8, 0.9, -10), V(-8, 0.9, -10), V(-8, 4.7, -10), V(8, 4.7, -10), `plaster${wall}`);
  for (let i = 0; i < 6; i++) b.cyl(-7.5 + i * 3, 0.9, -1.4, 0.2, 0.18, 3.3, 'wood#8a1e12', { seg: 10 });
  b.hip(0, 4.2, -5.4, 17, 9.4, 1.8, `tile${tile}`, { over: 1.3, lift: 1.1, sag: 0.35 });
  b.box(-5, 5.4, -7.6, 5, 7.0, -3.4, `plaster${wall}`);
  b.hip(0, 7.0, -5.5, 11, 5.4, 2.4, `tile${tile}`, { over: 1.1, lift: 1.0, sag: 0.3 });
  // dragons rising at the ends of the ridge
  for (const s of [-1, 1]) {
    let p = V(s * 3.2, 9.4, -5.5);
    for (const q of [V(s * 3.9, 9.7, -5.5), V(s * 3.7, 10.3, -5.5), V(s * 4.4, 10.7, -5.5)]) { b.beam(p, q, 0.24, 'paint#3f7a6a'); p = q; }
  }
  b.lathe(0, 9.6, -5.5, [[0.05, 0], [0.5, 0.45], [0.05, 0.9]], { l: 'paint', c: '#e8b030', metal: 0.6, rough: 0.35 }, { seg: 10 });
  b.sign(sign, 0, 4.45, -2.9, { width: 4.6, back: true, edge: 'wood#4a1a0e' });
  for (const s of [-1, 1]) {
    // gate piers with lotus caps
    for (const x of [s * 5.6, s * 9]) { b.box(x - 0.42, -1, 7.6, x + 0.42, 4.0, 8.4, `plaster${wall}`); b.hip(x, 4.0, 8, 1.2, 1.2, 0.6, `tile${tile}`, { over: 0.25, lift: 0.3 }); }
    b.box(Math.min(s * 5.6, s * 9), 3.0, 7.8, Math.max(s * 5.6, s * 9), 3.5, 8.2, `plaster${wall}`);
    b.hip(s * 7.3, 3.5, 8, 3.4, 0.9, 0.7, `tile${tile}`, { over: 0.35, lift: 0.4 });
    // stone lions by the steps
    b.box(s * 4.6 - 0.35, 0, 6.0, s * 4.6 + 0.35, 0.7, 6.9, 'stone#c0b8a8');
    blob(b, s * 4.6, 1.0, 6.35, 0.3, 0.38, 0.4, 'stone#c0b8a8'); blob(b, s * 4.6, 1.42, 6.62, 0.24, 0.26, 0.24, 'stone#c0b8a8');
  }
  // bronze incense urn
  b.lathe(0, 0.9, 1.4, [[0.25, 0], [0.62, 0.35], [0.55, 0.85], [0.7, 0.95]], { l: 'metal', c: '#8a6a2c' }, { seg: 14 });
  for (let i = 0; i < 9; i++) b.beam(V((i % 3 - 1) * 0.18, 1.7, 1.4 + (Math.floor(i / 3) - 1) * 0.18), V((i % 3 - 1) * 0.22, 2.35, 1.4 + (Math.floor(i / 3) - 1) * 0.2), 0.025, 'paint#a8321c');
}
function marketStall(b, sign, rnd, kind) {
  for (const [x, z] of [[-1.6, -1], [1.6, -1], [-1.6, 1], [1.6, 1]]) b.beam(V(x, 0, z), V(x, 2.55, z), 0.07, 'metal#8c9096');
  b.quad(V(-1.9, 2.3, 1.5), V(1.9, 2.3, 1.5), V(1.9, 2.75, -0.2), V(-1.9, 2.75, -0.2), `fabric${pick(rnd, ['#2c6cc0', '#c8322a', '#2e8a4c'])}`, { double: true });
  b.quad(V(-1.9, 2.75, -0.2), V(1.9, 2.75, -0.2), V(1.9, 2.5, -1.3), V(-1.9, 2.5, -1.3), 'fabric#d8d0c0', { double: true });
  if (sign) b.sign(sign, 0, 2.85, 0.3, { width: 2.8, back: true });
  for (const x of [-0.9, 0.9]) { b.beam(V(x, 2.5, 0.4), V(x, 2.22, 0.4), 0.012, 'paint#222'); blob(b, x, 2.14, 0.4, 0.07, 0.09, 0.07, { l: 'paint', c: '#ffdca0', glow: 3 }, dot); }
  // a low plank table under the baskets
  b.box(-1.95, 0.22, -0.74, 1.95, 0.29, 1.2, 'wood#8a6a44', { bottom: true });
  for (const x of [-1.8, 0, 1.8]) for (const z of [-0.6, 1.05]) b.box(x - 0.05, -0.25, z - 0.05, x + 0.05, 0.23, z + 0.05, 'wood#5c4630');
  const goods = kind === 1 ? ['#f0d8c8', '#e8c0a8', '#d8d4cc'] : kind === 2 ? ['#c86a3a', '#d8481c', '#7a9a8a'] : ['#c8ccd0', '#9aa4ae', '#d8d0c0'];
  for (let i = 0; i < 6; i++) {
    const x = -1.35 + (i % 3) * 1.35, z = i < 3 ? 0.65 : -0.15;
    b.lathe(x, 0.28, z, [[0.3, 0], [0.52, 0.2], [0.56, 0.24]], pick(rnd, ['thatch#b8955c', 'metal#b8bcc0', 'paint#2c6cc0']), { seg: 12 });
    for (let k = 0; k < 16; k++) limb(b, V(x + rnd() * 0.56 - 0.28, 0.5 + rnd() * 0.07, z + rnd() * 0.56 - 0.28), V(x + rnd() * 0.56 - 0.28, 0.52 + rnd() * 0.07, z + rnd() * 0.56 - 0.28), 0.04, `paint${goods[k % 3]}`);
  }
}
function netRack(b) {
  for (const x of [-4, 0, 4]) b.beam(V(x, -0.3, 0), V(x, 2.6, 0), 0.1, 'wood#9a7a4c');
  b.beam(V(-4.3, 2.55, 0), V(4.3, 2.55, 0), 0.08, 'wood#9a7a4c');
  for (let i = 0; i <= 40; i++) { const x = -4 + i * 0.2, sag = 0.25 * Math.abs(Math.sin(i * 0.8)); b.beam(V(x, 2.5, 0), V(x + 0.3, 0.5 + sag, 0.55), 0.012, 'fabric#2f6c6a').beam(V(x + 0.3, 0.5 + sag, 0.55), V(x, 2.5, 0), 0.004, 'fabric#2f6c6a'); }
  for (let j = 1; j < 6; j++) b.beam(V(-4, 2.5 - j * 0.34, j * 0.09), V(4, 2.5 - j * 0.34, j * 0.09), 0.012, 'fabric#2f6c6a');
}
// an elaborate Vietnamese flute kite over the promenade
function kite(b, colour) {
  const arc = (t) => V((t - 0.5) * 5, -1.5 * (2 * t - 1) ** 2, 0);
  for (let i = 0; i < 14; i++) {
    const a = arc(i / 14), c = arc((i + 1) / 14);
    b.blade(a, c, a.clone().lerp(c, 0.5).add(V(0, -1.0 * Math.sin(Math.PI * (i + 0.5) / 14), 0)), `fabric${i % 2 ? colour : '#f4e8c8'}`);
    b.beam(a, c, 0.05, 'wood#8a6a3a');
  }
  b.beam(V(0, 0.2, 0), V(0, -1.6, 0), 0.04, 'wood#8a6a3a');
}
function cargoShip(b) {
  b.hull(0, 0.5, 0, 120, 20, 7, 'paint#2a3c5c', { sheer: 2.2, rim: 'paint#b8382c', deck: 'metal#8a5a3a', stern: 0.7, seg: 20 });
  b.hull(0, -0.3, 0, 116, 19.4, 3, 'paint#8c2a20', { sheer: 1, deck: 'paint#8c2a20', stern: 0.7, seg: 14 });
  const tones = ['#b8382c', '#2c6c9c', '#3c7c4c', '#c8b48c', '#8c9096', '#c87a1c'];
  const r = rng(44);
  for (let i = -5; i < 6; i++) for (let j = -1; j <= 1; j++) { const n = 1 + ((r() * 4) | 0); for (let k = 0; k < n; k++) b.box(i * 7.6 - 3.5, 7 + k * 2.7, j * 6 - 2.8, i * 7.6 + 3.5, 9.6 + k * 2.7, j * 6 + 2.8, `metal${tones[(r() * 6) | 0]}`); }
  b.box(-54, 7, -7, -46, 22, 7, 'paint#e8e6e0');
  for (let k = 0; k < 4; k++) for (let z = -6; z <= 6; z += 2.4) b.quad(V(-45.9, 9 + k * 3.2, z + 0.8), V(-45.9, 9 + k * 3.2, z - 0.8), V(-45.9, 10.6 + k * 3.2, z - 0.8), V(-45.9, 10.6 + k * 3.2, z + 0.8), 'window');
  b.cyl(-50, 22, 0, 2, 1.7, 6, 'paint#b8382c', { seg: 12 });
}
// a ship-to-shore container crane: braced portal on four legs, the boom out over the berth, the
// machine house behind, stays from the apex and a box hanging from the trolley
function gantryCrane(b) {
  const blue = 'metal#2c5c9c', pale = 'paint#e8e8e2', steel = 'metal#3c4248';
  for (const x of [-12, 12]) for (const z of [-8, 8]) b.beam(V(x, -2, z), V(x * 0.82, 32, z * 0.82), 1.2, blue);
  for (const z of [-8, 8]) {
    b.beam(V(-11.7, 4, z * 0.97), V(10.4, 18, z * 0.9), 0.5, blue).beam(V(11.7, 4, z * 0.97), V(-10.4, 18, z * 0.9), 0.5, blue);
    for (const y of [4, 18]) b.beam(V(-11.6 + y * 0.06, y, z * (1 - y * 0.005)), V(11.6 - y * 0.06, y, z * (1 - y * 0.005)), 0.6, blue);
  }
  for (const x of [-11, 11]) { b.beam(V(x, 8, -7.7), V(x * 0.9, 24, 6.9), 0.45, blue); b.beam(V(x * 0.83, 32, -6.6), V(x * 0.83, 32, 6.6), 0.8, blue); }
  for (const z of [-3, 3]) {
    b.beam(V(-24, 33, z), V(52, 35.5, z), 1.0, blue);
    for (let x = -24; x < 50; x += 7) b.beam(V(x, 33 + (x + 24) * 0.033, z), V(x + 3.5, 35.8 + (x + 24) * 0.033, z), 0.3, pale).beam(V(x + 3.5, 35.8 + (x + 24) * 0.033, z), V(x + 7, 33.2 + (x + 24) * 0.033, z), 0.3, pale);
    b.beam(V(-24, 35.8, z), V(52, 38.3, z), 0.45, blue);
    b.beam(V(2, 35, z), V(0, 54, z * 0.3), 0.8, blue).beam(V(-6, 35, z), V(0, 54, z * 0.3), 0.5, blue);
    for (const [x, y] of [[48, 37.6], [28, 37], [-22, 36]]) b.beam(V(0, 54, z * 0.3), V(x, y, z), 0.16, steel);
  }
  b.box(-22, 36.4, -4.2, -9, 42, 4.2, pale, { bottom: true });
  for (let x = -20.5; x < -10; x += 2.6) b.quad(V(x, 38.4, 4.22), V(x + 1.4, 38.4, 4.22), V(x + 1.4, 40, 4.22), V(x, 40, 4.22), 'window');
  b.box(29, 31.4, -2.2, 33, 32.8, 2.2, pale, { bottom: true });
  for (const z of [-2.6, 2.6]) b.beam(V(31, 31.5, z * 0.5), V(31, 16, z), 0.07, steel);
  b.box(27.8, 13.2, -2.9, 34.2, 16, 2.9, 'metal#b8382c', { bottom: true });
  b.dome(0, 54, 0, 0.6, { l: 'paint', c: '#ff3020', glow: 2.5 }, { seg: 8, steps: 2 });
}

function hlInit(assets, kit) {
  const t = toolbox(assets, kit, 120);
  const { parts, R, leafMat, rockMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['CHẢ MỰC HẠ LONG', '#a8281c', '#ffe9a0'], ['HẢI SẢN TƯƠI SỐNG', '#1f5c9c'], ['NHÀ HÀNG BIỂN XANH', '#0f6a70'], ['CHO THUÊ KAYAK', '#d86a12'],
    ['NGỌC TRAI HẠ LONG', '#2a2c55', '#f4e8c0'], ['CÀ PHÊ BIỂN', '#4a2e1c', '#f4e8c0'], ['TẠP HÓA', '#2e6a2e'], ['SỬA XE MÁY', '#1c3a6a', '#ffd35c'],
  ]);
  const templeSign = kit.sign({ w: 4.6, h: 0.7, lines: [{ t: 'ĐỀN ĐỨC ÔNG TRẦN QUỐC NGHIỄN', size: 0.3, font: kit.fonts.serif }], bg: '#6a140c', fg: '#f4cf6a', border: '#f4cf6a', lit: 0.3 });
  const portSign = kit.sign({ w: 5, h: 1.1, lines: [{ t: 'CẢNG TÀU KHÁCH TUẦN CHÂU', size: 0.36 }, { t: 'Vịnh Hạ Long · Di sản Thiên nhiên Thế giới', size: 0.24, weight: 500 }], bg: '#0f5a8a', fg: '#ffffff', border: '#ffffff', lit: 0.4 });

  for (let i = 0; i < 3; i++) parts[`hl_karst${i}`] = karstLod(rockMat, leafMat, 201 + i * 13, { h: 62, r: [22, 30, 27][i], kind: [0, 1, 2][i] });
  for (let i = 0; i < 3; i++) parts[`hl_kfar${i}`] = { ...karst(rockMat, leafMat, 231 + i * 17, { h: 62, r: [30, 24, 34][i], kind: [1, 0, 2][i], detail: 0 }), castShadow: false };
  t.lod('hl_sail', (b) => sailBoat(b, flag), (b) => sailFar(b, flag));
  t.lod('hl_moored', (b) => sailBoat(b, flag, { sails: false }), (b) => sailFar(b, flag, { sails: false }));
  t.lod('hl_cruise', (b) => cruiseShip(b, flag), (b) => cruiseFar(b, flag));
  for (let i = 0; i < 2; i++) t.lod(`hl_fish${i}`, (b) => fishingBoat(b, flag, rng(300 + i)), (b) => fishingFar(b, flag, rng(300 + i)));
  t.make('hl_sampan', (b) => sampan(b, rng(310)));
  t.make('hl_kayak0', (b) => kayak(b, '#d8281c', rng(311)));
  t.make('hl_kayak1', (b) => kayak(b, '#e8a010', rng(312)));
  for (let v = 0; v < 2; v++) t.make(`hl_raft${v}`, (b) => raftHouse(b, v, rng(320 + v)));
  t.make('hl_pen', fishPen);
  t.make('hl_wall', seaWall);
  t.make('hl_jetty', (b) => jetty(b, rng(330)));
  t.small('hl_lamp', (b) => streetLamp(b, { h: 5.5, arm: 0.9 }));
  for (let v = 0; v < 4; v++) {
    const o = { w: [4.4, 4, 5, 4.2][v], floors: [3, 4, 3, 5][v], colour: PASTEL[[0, 2, 4, 3][v]], sign: sg[[0, 1, 6, 5][v]], roof: v === 2 ? 'tile' : 'flat' };
    t.lod(`hl_house${v}`, (b) => tubeHouse(b, rng(340 + v), o), (b) => tubeFar(b, o));
  }
  t.forest('hl_coco', { species: 'palm', h: 10.5 });
  t.forest('hl_flame', { species: 'flame', h: 9.5, w: 1.05 });
  t.forest('hl_tree', { species: 'camphor', h: 7.6 });
  t.forest('hl_bush', { species: 'bush', h: 1.7, w: 1.08 });
  t.wood('hl_shrubfar', ['camphor', 'bush', 'tamarind'], { n: 4, wide: 6, h: 4.5, seed: 354 });
  t.stone('hl_rocks', (s, rnd) => { for (let i = 0; i < 9; i++) boulder(s, rnd, rnd() * 5 - 2.5, rnd() * 0.5, rnd() * 9 - 4.5, 0.5 + rnd() * 1.2, 0.4 + rnd() * 0.7, 0.5 + rnd() * 1.2, pick(rnd, ['#7c776c', '#90897c', '#66625a'])); });
  // Núi Bài Thơ: the limestone hill rising out of Hòn Gai, with the flag on its summit
  parts.hl_peak = { ...karst(rockMat, leafMat, 260, { h: 108, r: 62, kind: 0 }) };
  t.make('hl_peakflag', (b) => flagPole(b, flag, 9));
  t.make('hl_temple', (b) => temple(b, templeSign));
  t.make('hl_portgate', (b) => {
    for (const x of [-3, 3]) b.cyl(x, -0.3, 0, 0.14, 0.14, 5.2, 'metal#e8e6e0', { seg: 9 });
    b.sign(portSign, 0, 4.4, 0.05, { width: 6.4, back: true, edge: 'metal#0f3a5a' });
    b.beam(V(-3, 3.55, 0), V(3, 3.55, 0), 0.1, 'metal#e8e6e0');
  });
  for (let k = 0; k < 3; k++) t.make(`hl_stall${k}`, (b) => marketStall(b, sg[[1, 1, 4][k]], rng(360 + k), k));
  t.make('hl_cart', (b) => foodCart(b, sg[0], rng(365)));
  t.make('hl_eatery', (b) => eatery(b, rng(366)));
  t.make('hl_nets', netRack);
  t.make('hl_kite0', (b) => kite(b, '#d8281c'));
  t.make('hl_kite1', (b) => kite(b, '#1f6cb4'));
  t.make('hl_ship', cargoShip);
  t.make('hl_crane', gantryCrane);
  t.make('hl_stroll', (b) => promenadeSeat(b, rng(370)));
  t.make('hl_deck', (b) => {
    b.box(-6, -0.2, -4, 6, 0, 4, 'wood#a8845a', { bottom: true });
    for (let x = -5.5; x <= 5.5; x += 2.75) for (const z of [-3.6, 3.6]) b.cyl(x, -9, z, 0.18, 0.18, 9, 'wood#6a5236', { seg: 7 });
    for (const [a, c] of [[V(-6, 0, 4), V(6, 0, 4)], [V(-6, 0, -4), V(-6, 0, 4)], [V(6, 0, -4), V(6, 0, 4)]]) b.railing(a, c, 1.05, 'wood#8a6238', { gap: 0.9, post: 0.09 });
    for (const x of [-3, 0, 3]) promenadeBench(b, x, -1.4);
  });
  t.make('hl_cavefront', (b) => {
    for (let i = 0; i < 26; i++) b.box(-2.2, -3 + i * 0.3, 9 - i * 0.5, 2.2, -2.7 + i * 0.3, 9.6 - i * 0.5, 'stone#a89c88');
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { b.beam(V(s * 2.3, -3 + i * 0.9, 9 - i * 1.5), V(s * 2.3, -2 + i * 0.9, 9 - i * 1.5), 0.1, 'wood#6a4a2a'); blob(b, s * 2.3, -1.85 + i * 0.9, 9 - i * 1.5, 0.14, 0.18, 0.14, { l: 'paint', c: '#ffb050', glow: 2.4 }); }
    // the mouth of the grotto
    b.quad(V(-4.6, 4.4, -4.2), V(4.6, 4.4, -4.2), V(2.8, 9.4, -4.6), V(-2.6, 9.6, -4.6), { l: 'rock', c: '#1a1410', glow: 0.12 });
    b.quad(V(-2.4, 4.4, -4.05), V(2.4, 4.4, -4.05), V(1.6, 7.4, -4.4), V(-1.4, 7.6, -4.4), { l: 'rock', c: '#c87a30', glow: 0.55 });
  });
  t.stone('hl_cave', (s, rnd) => {
    for (let i = 0; i <= 14; i++) { const a = Math.PI * (i / 14); boulder(s, rnd, Math.cos(a) * 6.6, 4 + Math.sin(a) * 6.4, -4.6 - rnd(), 2.3, 2.3, 2.4, pick(rnd, ['#8c877c', '#a09a8c']), 0.8); }
    for (let i = 0; i < 26; i++) boulder(s, rnd, (rnd() - 0.5) * 26, rnd() * 9 - 3, -9 - rnd() * 5, 3 + rnd() * 3, 3 + rnd() * 4, 3 + rnd() * 2, pick(rnd, ['#7c776c', '#90897c']), 0.9);
  });

  const populate = (f) => {
    const v = ((f.k % 3) + 3) % 3, r = f.rnd; // chunks behind the start have negative numbers
    const here = f.segmentAt(f.s0 + 40).id;
    // islands out in the bay: a few near, many far
    for (let i = 0; i < 4; i++) {
      const s = f.s0 + r() * 80, d = 190 + r() * r() * 380;
      f.put(`hl_kfar${(v + i) % 2}`, s, d, { y: f.level - 2, rot: r() * TAU, scale: [0.7 + r() * 1.2, 0.6 + r() * 1.5, 0.7 + r() * 1.2] });
    }
    if (r() < 0.62) f.put(`hl_karst${v}`, f.s0 + r() * 80, 68 + r() * 100, { y: f.level - 1.5, rot: r() * TAU, scale: [0.45 + r() * 0.55, 0.45 + r() * 0.7, 0.45 + r() * 0.55] });
    if (here === 'dao') {
      f.put(`hl_karst${v}`, f.s0 + r() * 80, -(46 + r() * 60), { y: f.level - 1.5, rot: r() * TAU, scale: [0.5 + r() * 0.5, 0.55 + r() * 0.7, 0.5 + r() * 0.5] });
      for (let i = 0; i < 2; i++) f.put(`hl_kfar${(v + i + 1) % 3}`, f.s0 + r() * 80, -(130 + r() * 260), { y: f.level - 2, rot: r() * TAU, scale: 0.8 + r() * 1.2 });
    }
    if (here === 'cau') for (let i = 0; i < 2; i++) f.put(`hl_kfar${(v + i) % 3}`, f.s0 + r() * 80, -(230 + r() * 300), { y: f.level - 2, rot: r() * TAU, scale: 0.8 + r() * 1.4 });

    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      // stone embankment with a balustrade along the sea
      if (s % 20 === 10 && (s < 2895 || s > 4000) && (id === 'ben' || id === 'baitho' || id === 'vinh' || id === 'cang' || id === 'dao')) {
        f.put('hl_wall', s, edge + 0.5, { y: f.roadY(s) - 0.1, rot: f.heading(s) });
        f.put('hl_rocks', s + 6, edge + 4.2, { y: f.level - 0.2, rot: r() * 0.4 });
        if (id === 'dao') { f.put('hl_wall', s, -(edge + 0.5), { y: f.roadY(s) - 0.1, rot: f.heading(s) + Math.PI }); f.put('hl_rocks', s + 4, -(edge + 4.2), { y: f.level - 0.2, rot: r() * 0.4 }); }
      }
      if (s % 34 === 20 && id !== 'cau') f.put('hl_lamp', s, edge - 0.5, { y: f.roadY(s), rot: f.heading(s) + Math.PI / 2 * 3 });
      if (s % 40 === 0 && id === 'cau') for (const k of [-1, 1]) f.put('hl_lamp', s, k * (f.half + 0.6), { y: f.roadY(s), rot: f.heading(s) - k * Math.PI / 2 });
      // shophouses of Hòn Gai and Bãi Cháy
      if ((id === 'ben' || id === 'cang') && s % 6 === 3 && s < 2890 && (id === 'cang' || r() < 0.75)) {
        const k = (r() * 4) | 0, d = -(edge + 6.2);
        if (f.free(s, d, 3)) { f.put(`hl_house${(f.k + (k & 1)) % 4}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 5, d + 5); }
      }
      // tour boats waiting at the piers of Tuần Châu
      if (id === 'ben' && s % 26 === 13 && s > 90) {
        f.put('hl_jetty', s, edge + 11, { y: f.level - 0.6, rot: f.heading(s) + Math.PI / 2 });
        if (r() < 0.9) f.put(r() < 0.6 ? 'hl_moored' : 'hl_cruise', s + 11 + r() * 3, edge + 24 + r() * 7, { y: f.level - 0.3, rot: f.heading(s) + (r() < 0.5 ? 0 : Math.PI), scale: 0.62 + r() * 0.2 });
      }
      // the fishing fleet packed along the quay at Hòn Gai
      if (id === 'cang' && s % 9 === 4) for (const d of [edge + 9, edge + 17, edge + 31]) {
        if (r() < 0.72 && f.free(s, d, 2)) f.put(`hl_fish${(r() * 2) | 0}`, s + r() * 4, d + r() * 4, { y: f.level - 0.25, rot: f.heading(s) + (r() < 0.5 ? 0.15 : Math.PI - 0.15) + (r() - 0.5) * 0.3, scale: 0.7 + r() * 0.35 });
      }
      // a boat or two out on the water
      if (s % 80 === 37 && r() < 0.65 && id !== 'ben') f.put(r() < 0.55 ? 'hl_sail' : r() < 0.5 ? 'hl_cruise' : 'hl_fish0', s, (r() < 0.8 || id !== 'dao' ? 1 : -1) * (48 + r() * 110), { y: f.level - 0.35, rot: r() * TAU });
    }
  };

  const boats = (f, list) => {
    const meshes = list.map((o) => mover(f, parts[o.part], o.s, o.d, f.level + (o.y || 0), o.rot));
    return {
      update: ({ t: now }) => meshes.forEach((m, i) => {
        const o = list[i];
        const s = o.s + (o.drift || 0) * ((now + i * 37) % 120 - 60);
        m.position.set(f.roadX(s) + o.d, f.level + (o.y || 0) + 0.06 * Math.sin(now * 1.1 + i * 2), -(s - f.zero));
        m.rotation.z = 0.012 * Math.sin(now * 0.8 + i);
      }),
    };
  };
  const along = (f, s) => f.heading(s) + Math.PI / 2;

  const events = {
    portgate(f) { f.put('hl_portgate', f.at, f.half + 4.6, { face: 'driver', y: f.roadY(f.at) - 0.1 }); },
    junks(f) {
      return boats(f, [[0, 46, 0.6], [55, 84, -0.5], [25, 130, 0.35], [105, 58, 0.45]].map(([ds, d, v]) => ({ part: 'hl_sail', s: f.at + ds, d, rot: along(f, f.at + ds) + (v < 0 ? Math.PI : 0), drift: v, y: -0.35 })));
    },
    stroll(f) { for (let i = 0; i < 5; i++) f.put('hl_stroll', f.at + i * 9, (i % 2 ? -1 : 1) * (f.half + 2.9), { face: 'road', y: f.roadY(f.at + i * 9) + 0.08 }); },
    gate(f) {
      // two towers standing close together, with boats slipping between them
      f.put('hl_karst0', f.at, 56, { y: f.level - 2, rot: 2.1, scale: [0.62, 1.05, 0.62] });
      f.put('hl_karst2', f.at + 44, 50, { y: f.level - 2, rot: 0.6, scale: [0.5, 0.8, 0.5] });
      return boats(f, [{ part: 'hl_fish0', s: f.at + 22, d: 40, rot: along(f, f.at) + 0.6, drift: 0.4, y: -0.25 }, { part: 'hl_sampan', s: f.at + 8, d: 26, rot: along(f, f.at), drift: -0.2 }]);
    },
    baitho(f) {
      // the hill and its flag rise behind the town
      f.put('hl_peak', f.at + 40, -108, { y: f.roadY(f.at) - 8, rot: 1.2 });
      f.put('hl_peakflag', f.at + 40, -106, { y: f.roadY(f.at) - 8 + 106 });
      for (let i = 0; i < 14; i++) f.put('hl_shrubfar', f.at - 20 + i * 11, -(34 + f.rnd() * 14), { y: f.roadY(f.at) - 0.5, rot: f.rnd() * 6, scale: 1 + f.rnd() });
    },
    temple(f) {
      f.put('hl_temple', f.at + 10, -(f.half + 17), { face: 'road', y: f.roadY(f.at) - 0.2 });
      for (const ds of [-8, 28]) f.put('hl_flame', f.at + ds, -(f.half + 12), { y: f.roadY(f.at) - 0.3, rot: ds, scale: 1.1 });
    },
    promenadecafe(f) { for (let i = 0; i < 4; i++) f.put('hl_eatery', f.at + i * 6.5, -(f.half + 4.6), { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.05 }); },
    kites(f) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        // the strings are tied off to the balustrade while the kites hang on the sea wind
        const s = f.at + i * 17 + f.rnd() * 8, base = f.half + 4.1, d = 16 + f.rnd() * 22, h = 17 + f.rnd() * 15;
        f.cable([s, base, f.roadY(s) + 0.85], [s + 6, d, f.roadY(s) + h], { sag: 3, radius: 0.012, color: '#d8d8d8' });
        list.push({ s: s + 6, d, y: f.roadY(s) + h });
      }
      const meshes = list.map((o, i) => mover(f, parts[`hl_kite${i % 2}`], o.s, o.d, o.y, f.heading(o.s)));
      return { update: ({ t: now }) => meshes.forEach((m, i) => { m.position.y = list[i].y + Math.sin(now * 0.7 + i) * 0.5; m.rotation.z = Math.sin(now * 0.5 + i * 2) * 0.12; }) };
    },
    kayaks(f) {
      return boats(f, Array.from({ length: 7 }, (_, i) => ({ part: `hl_kayak${i % 2}`, s: f.at + i * 8 + f.rnd() * 5, d: 24 + (i % 3) * 7 + f.rnd() * 4, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.8, drift: 0.35, y: -0.02 })));
    },
    incense(f) {
      // Hòn Đỉnh Hương, the incense burner: a rock on a narrow foot
      f.put('hl_incense', f.at + 30, 62, { y: f.level - 1, rot: 0.4 });
      return boats(f, [{ part: 'hl_fish1', s: f.at + 4, d: 38, rot: along(f, f.at) - 0.3, drift: 0.3, y: -0.25 }]);
    },
    fleet(f) {
      const list = [];
      for (let i = 0; i < 9; i++) list.push({ part: `hl_fish${i % 2}`, s: f.at + i * 8 + f.rnd() * 3, d: f.half + 10 + (i % 3) * 9, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.3 + (i % 2) * Math.PI, y: -0.25 });
      list.push({ part: 'hl_sampan', s: f.at + 20, d: f.half + 40, rot: along(f, f.at) + 1.3, drift: 0.3 });
      return boats(f, list);
    },
    fishmarket(f) {
      for (let i = 0; i < 9; i++) f.put(`hl_stall${i % 3}`, f.at + i * 4.6, f.half + 4.4, { y: f.roadY(f.at + i * 4.6) + 0.05, rot: f.heading(f.at) - Math.PI / 2 });
    },
    nets(f) {
      for (let i = 0; i < 5; i++) { const s = f.at + i * 11; f.put('hl_nets', s, f.half + 5.2, { y: f.roadY(s) + 0.05, rot: f.heading(s) + Math.PI / 2 }); }
    },
    squidcake(f) { for (let i = 0; i < 3; i++) f.put('hl_cart', f.at + i * 5, -(f.half + 1.9), { face: 'road', y: f.roadY(f.at + i * 5) + 0.05 }); f.put('hl_eatery', f.at + 18, -(f.half + 2.6), { face: 'road', y: f.roadY(f.at + 18) + 0.05 }); },
    baichay(f) {
      // two pylons, legs outside the deck, a single fan of cables down the centre line
      for (const s of [3240, 3640]) {
        const ry = f.roadY(s), top = ry + 46;
        f.build((b) => {
          for (const k of [-1, 1]) {
            const foot = V(k * (f.half + 6), f.level - 6, 0), knee = V(k * (f.half + 2.4), ry + 2, 0), head = V(k * 0.9, top, 0);
            b.beam(foot, knee, 3.4, 'concrete#d8d4cc').beam(knee, head, 2.8, 'concrete#d8d4cc');
          }
          b.beam(V(0, top - 2, 0), V(0, top + 24, 0), 2.6, 'concrete#e4e0d8').box(-f.half - 2.6, ry - 3.4, -2, f.half + 2.6, ry - 1.6, 2, 'concrete#c8c4bc');
          b.dome(0, top + 24, 0, 1.0, { l: 'paint', c: '#ff3020', glow: 3 });
        }, s, 0, { y: 0 });
        for (let i = 1; i <= 11; i++) for (const k of [-1, 1]) {
          const reach = 16 + i * 14;
          f.cable([s, 0, top + 4 + i * 1.7], [s + k * reach, 0, f.roadY(s + k * reach) + 0.15], { sag: 0.4 + i * 0.05, radius: 0.09, color: '#d8dce0', parts: 6 });
        }
      }
    },
    port(f) {
      f.put('hl_ship', f.at + 50, -190, { y: f.level, rot: f.heading(f.at) + Math.PI / 2 });
      for (const ds of [10, 90]) f.put('hl_crane', f.at + ds, -238, { y: f.level + 0.5, rot: f.heading(f.at) });
      f.build((b) => b.box(-30, -6, -90, 14, 1.6, 90, 'concrete#a8a49c'), f.at + 50, -244, { y: f.level });
    },
    floating(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + i * 15 + f.rnd() * 6, d = 34 + (i % 3) * 14 + f.rnd() * 5;
        f.put(`hl_raft${i % 2}`, s, d, { y: f.level - 0.1, rot: f.rnd() * TAU });
        if (i % 3 === 1) f.put('hl_pen', s + 8, d + 14, { y: f.level - 0.05, rot: f.rnd() * 3 });
      }
      f.put('hl_karst1', f.at + 60, 118, { y: f.level - 2, rot: 4, scale: [1.1, 1.3, 1.1] });
      return boats(f, [{ part: 'hl_sampan', s: f.at + 14, d: 22, rot: along(f, f.at), drift: 0.3 }, { part: 'hl_sampan', s: f.at + 80, d: 28, rot: along(f, f.at) + Math.PI, drift: -0.25 }]);
    },
    rowers(f) {
      return boats(f, Array.from({ length: 6 }, (_, i) => ({ part: 'hl_sampan', s: f.at + i * 14 + f.rnd() * 6, d: 18 + f.rnd() * 18, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.6 + (i % 3 === 0 ? Math.PI : 0), drift: i % 3 === 0 ? -0.3 : 0.3 })));
    },
    trongmai(f) {
      // Hòn Trống Mái: the two rocks like a cockerel and a hen leaning towards each other
      f.put('hl_cock', f.at + 24, 54, { y: f.level - 2.2, rot: f.heading(f.at) - 0.25 });
      f.put('hl_hen', f.at + 42, 58, { y: f.level - 2.2, rot: f.heading(f.at) + Math.PI - 0.2 });
      return boats(f, [{ part: 'hl_sail', s: f.at + 100, d: 96, rot: along(f, f.at), drift: 0.3, y: -0.35 }]);
    },
    deck(f) { f.put('hl_deck', f.at + 6, f.half + 9, { y: f.roadY(f.at) - 0.15, rot: f.heading(f.at) - Math.PI / 2 }); },
    cave(f) {
      // a grotto above a landing stage in a tower close to the shore
      f.put('hl_karst1', f.at + 20, -52, { y: f.roadY(f.at) - 6, rot: 2.6, scale: [0.85, 1.1, 0.85] });
      f.put('hl_cave', f.at + 20, -23, { y: f.roadY(f.at) - 1, face: 'road' });
      f.put('hl_cavefront', f.at + 20, -23, { y: f.roadY(f.at) - 1, face: 'road' });
    },
    farms(f) {
      for (let i = 0; i < 4; i++) f.put('hl_pen', f.at + i * 24, 30 + (i % 2) * 18, { y: f.level - 0.05, rot: f.heading(f.at) + (i % 2) * 0.1 });
      f.put('hl_raft0', f.at + 36, 52, { y: f.level - 0.1, rot: 1.4 });
      return boats(f, [{ part: 'hl_sampan', s: f.at + 30, d: 22, rot: along(f, f.at), drift: 0.2 }]);
    },
    homecoming(f) {
      return boats(f, [[0, 34, 'hl_fish0'], [26, 52, 'hl_sail'], [52, 30, 'hl_fish1'], [80, 70, 'hl_sail'], [100, 40, 'hl_fish0']].map(([ds, d, part]) => ({ part, s: f.at + ds, d, rot: along(f, f.at), drift: 0.6, y: -0.3 })));
    },
  };
  parts.hl_incense = { ...karst(rockMat, leafMat, 281, { h: 27, r: 10, kind: 3 }) };
  parts.hl_cock = { ...karst(rockMat, leafMat, 283, { h: 19, r: 6.5, kind: 3 }) };
  parts.hl_hen = { ...karst(rockMat, leafMat, 287, { h: 16, r: 7, kind: 3 }) };

  return {
    parts, populate, events,
    backdrop(b) {
      // ranks of limestone islands fading into the haze, green hills behind the town
      const towers = (cell, x, z) => {
        const n = b.noise(x / cell, z / cell), m = b.noise(x / cell * 2.3 + 7, z / cell * 2.3);
        return Math.pow(Math.max(0, (n * 0.7 + m * 0.3 - 0.47) * 2.6), 0.55);
      };
      const bay = (th) => clamp01(0.55 + Math.cos(th) * 1.2);
      b.range({ r0: 760, r1: 1150, na: 900, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * towers(92, x, z) * (44 + 80 * b.noise(x / 230, z / 230)) * Math.max(bay(th), 0.25) * b.sunGap(th, 0.35) },
        { rock: '#7d7c74', rock2: '#a19d90', veg: '#27432a', vegLine: 700, vegAmt: 0.95, streak: 0.8, strata: 0.2, haze: 0.3, bump: 1.0, mist: 0.6 }, -20);
      b.range({ r0: 1350, r1: 2000, na: 900, nr: 26, height: (x, z, th, t) => b.crest(t, x, z) * towers(150, x + 500, z) * (80 + 130 * b.noise(x / 330, z / 330)) * b.sunGap(th, 0.4) },
        { rock: '#6d7276', veg: '#2b4634', vegLine: 700, vegAmt: 0.9, streak: 0.5, haze: 0.52, bump: 0.8, mist: 0.75 }, -28);
      b.range({ r0: 2300, r1: 2900, na: 640, nr: 16, height: (x, z, th, t) => b.crest(t, x, z) * (60 + 220 * Math.max(0, b.fbm(x / 600, z / 600) + 0.25)) * b.sunGap(th, 0.5) },
        { rock: '#5a6470', veg: '#32504a', vegLine: 700, vegAmt: 0.8, haze: 0.7, bump: 0.5 }, -34);
    },
  };
}

// the bay floor under the water, the embankment the road runs on, the hills behind the town
const hlSea = (s, a, ry, level) => (a < 12.5 ? ry - 0.6 : level - 5);
const hlTown = flat({ drop: 0.2, rough: 0.2 });
const hlHill = (s, a, ry, level, side) => ry - 0.3 + smooth(26, 110, a) * (22 + 26 * ridged(s / 130, a / 110)) + 1.6 * fbm(s / 19, a / 19) * smooth(20, 40, a);
const HL_GROUND = { verge: ['paving', [0.86, 0.82, 0.74]], pave: ['paving', [1.0, 0.86, 0.74]], land: ['meadow', [0.7, 0.98, 0.52]], shore: ['soil', [0.62, 0.58, 0.5]] };

const HALONG = {
  id: 'vn-halong',
  country: 'Việt Nam', name: 'Vịnh Hạ Long', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Ngàn đảo đá vôi trên mặt vịnh xanh ngọc, thuyền buồm nâu và cầu Bãi Cháy',
  kind: ['sea', 'karst', 'port', 'bridge'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 3.25, shoulder: 0.4, surface: 'asphalt', bend: 0.55, height: HL_H, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#1f8a7a', mix: 0.72, waves: 0.2 },
  times: { dawn: 3, sunset: 4, day: 3, night: 1 },
  weather: { clear: 5, overcast: 2, rain: 1, storm: 0, snow: 0, fog: 2, drizzle: 1.5, spring: 2.5 },
  air: { tint: '#b8ccd4', mix: 0.14, near: 320, far: 2100 },
  life: [],
  traffic: {
    density: 0.45,
    mix: { scooter: 6, moto: 3, suv: 2, sedan: 1.5, van: 1.2, bus: 0.8, boxtruck: 0.5 },
    local: [],
  },
  people: { density: 0.5, dress: ['nón lá', 'áo chống nắng', 'áo phao cam (chèo kayak)', 'áo thun mùa hè', 'quần áo ngư dân'], activities: ['chèo đò', 'thả diều', 'bán hải sản', 'vá lưới', 'ngắm vịnh', 'đi dạo ven biển'] },
  signs: { style: 'vienna', lang: 'vi', name: 'HẠ LONG', alt: 'Quảng Ninh' },
  authentic: {
    portgate: 'Cảng tàu khách Tuần Châu là nơi tàu du lịch xuất bến ra vịnh',
    junks: 'Thuyền gỗ buồm nâu là hình ảnh quen thuộc của tàu du lịch trên vịnh Hạ Long',
    stroll: 'Người dân đi dạo đường bao biển buổi sáng sớm và chiều mát',
    gate: 'Những đảo đá vôi đứng sát nhau tạo thành lạch thuyền đặc trưng của vịnh',
    baitho: 'Núi Bài Thơ bên vịnh ở Hòn Gai, trên đỉnh cắm cờ Tổ quốc',
    temple: 'Đền Đức ông Trần Quốc Nghiễn nằm dưới chân núi Bài Thơ, nhìn ra vịnh',
    promenadecafe: 'Quán cóc vỉa hè ghế nhựa ven biển',
    kites: 'Thả diều sáo trên đường bao biển vào mùa hè',
    kayaks: 'Chèo kayak luồn giữa các đảo là trải nghiệm phổ biến trên vịnh',
    incense: 'Hòn Đỉnh Hương, khối đá hình lư hương, biểu tượng in trên tờ tiền Việt Nam',
    fleet: 'Bến tàu cá vỏ gỗ sơn xanh ở Hòn Gai, có dàn đèn câu mực',
    fishmarket: 'Chợ hải sản ven bến Hòn Gai',
    nets: 'Ngư dân phơi và vá lưới trên bờ',
    squidcake: 'Chả mực giã tay là đặc sản Hạ Long',
    baichay: 'Cầu dây văng Bãi Cháy bắc qua eo Cửa Lục, một mặt phẳng dây',
    port: 'Cảng nước sâu Cái Lân nằm ngay cạnh cầu Bãi Cháy',
    floating: 'Làng chài nổi trên vịnh: nhà bè và lồng cá',
    rowers: 'Đò chèo tay của phụ nữ làng chài đội nón lá',
    trongmai: 'Hòn Trống Mái, biểu tượng của vịnh Hạ Long',
    deck: 'Điểm ngắm cảnh ven vịnh',
    cave: 'Hang động trong núi đá vôi với lối bậc và đèn, đặc trưng karst Hạ Long',
    farms: 'Lồng bè nuôi cá biển và trai lấy ngọc trên vịnh',
    homecoming: 'Đoàn thuyền cá và tàu du lịch về bến cuối ngày',
    birds: 'Diều hâu và chim biển lượn quanh các đảo đá',
  },
  route: {
    length: 6000, limit: 50,
    zones: [{ from: 0, limit: 40 }, { from: 900, limit: 50 }, { from: 2870, limit: 60 }, { from: 3900, limit: 50 }, { from: 5000, limit: 40 }],
    blend: 90,
    segments: [
      { at: 0, id: 'ben', name: 'Cảng tàu Tuần Châu', terrain: sides(hlTown, hlSea), ground: HL_GROUND, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_coco', every: 17, d: [10.9, 11.2], side: 'right', onPavement: true, scale: [0.75, 0.95] },
          { kind: 'hl_flame', per100: 3, d: [22, 40], side: 'left', scale: [0.8, 1.15] },
          { kind: 'hl_tree', per100: 8, d: [30, 120], side: 'left', scale: [0.9, 1.5] },
          { kind: 'hl_coco', per100: 3, d: [22, 60], side: 'left', scale: [0.8, 1.2] },
          { kind: 'grass', per100: 50, d: [12, 24], side: 'left', h: [0.2, 0.45], tint: '#c4d490' },
        ] },
      { at: 900, id: 'baitho', name: 'Đường bao biển dưới núi Bài Thơ', terrain: sides(hlHill, hlSea), ground: { ...HL_GROUND, rock: { above: 18, tint: [0.9, 0.92, 0.88] } }, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_flame', every: 23, d: [10.6, 11], side: 'right', onPavement: true, scale: [0.7, 0.9] },
          { kind: 'hl_tree', per100: 16, d: [14, 70], side: 'left', scale: [0.8, 1.4] },
          { kind: 'hl_shrubfar', per100: 16, d: [40, 160], side: 'left', scale: [0.9, 1.8] },
          { kind: 'hl_coco', per100: 2, d: [12, 26], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hl_bush', per100: 14, d: [11, 26], side: 'left', scale: [0.7, 1.3] },
        ] },
      { at: 1950, id: 'cang', name: 'Bến cá Hòn Gai', terrain: sides(hlTown, hlSea), ground: HL_GROUND, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_flame', per100: 2, d: [24, 40], side: 'left' },
          { kind: 'hl_tree', per100: 9, d: [26, 110], side: 'left', scale: [0.9, 1.4] },
        ] },
      { at: 2950, id: 'cau', name: 'Cầu Bãi Cháy', bridge: { rail: 'iron', color: '#e4e0d6', pier: 44 }, pavement: 1.1,
        terrain: sides((s, a, ry, level) => (a < 120 ? level - 6 : level - 6 + (a - 120) * 0.12), (s, a, ry, level) => level - 6), ground: HL_GROUND, plants: [
          { kind: 'hl_shrubfar', per100: 14, d: [170, 330], side: 'left', scale: [1.4, 2.6] },
        ] },
      { at: 3950, id: 'vinh', name: 'Ngắm vịnh Bãi Cháy', terrain: sides(hlHill, hlSea), ground: { ...HL_GROUND, rock: { above: 18, tint: [0.9, 0.92, 0.88] } }, pavement: 3.6, verge: 0.4,
        plants: [
          { kind: 'hl_coco', every: 19, d: [10.8, 11.2], side: 'right', onPavement: true, scale: [0.7, 0.9] },
          { kind: 'hl_tree', per100: 18, d: [13, 70], side: 'left', scale: [0.8, 1.5] },
          { kind: 'hl_flame', per100: 3, d: [13, 40], side: 'left' },
          { kind: 'hl_shrubfar', per100: 18, d: [40, 160], side: 'left', scale: [1, 2] },
          { kind: 'hl_bush', per100: 16, d: [10.6, 24], side: 'left' },
        ] },
      { at: 5000, id: 'dao', name: 'Đường xuyên đảo giữa vịnh', terrain: sides(hlSea, hlSea), ground: HL_GROUND, pavement: 2.6, verge: 0.4,
        plants: [
          { kind: 'hl_bush', per100: 8, d: [10.4, 12], scale: [0.6, 1] },
        ] },
    ],
    events: [
      { at: 120, kind: 'portgate', name: 'Cảng tàu khách Tuần Châu', clear: [6, 14] },
      { at: 250, span: 110, kind: 'junks', name: 'Thuyền buồm nâu trên vịnh' },
      { at: 470, span: 45, kind: 'stroll', name: 'Dạo bộ ven biển' },
      { at: 640, span: 44, kind: 'gate', name: 'Lạch giữa hai đảo đá' },
      { at: 830, kind: 'birds', name: 'Chim biển chao liệng', params: { d: 40, count: 14, height: 16, color: '#6a4a30', size: 1.6 } },
      { at: 1050, span: 80, kind: 'baitho', name: 'Núi Bài Thơ', lead: 1200, clear: [-44, -18] },
      { at: 1290, span: 36, kind: 'temple', name: 'Đền Đức ông Trần Quốc Nghiễn', clear: [-40, -7] },
      { at: 1450, span: 24, kind: 'promenadecafe', name: 'Quán cóc ven biển' },
      { at: 1610, span: 100, kind: 'kites', name: 'Thả diều sáo chiều hè' },
      { at: 1830, span: 60, kind: 'kayaks', name: 'Chèo kayak' },
      { at: 1990, span: 50, kind: 'incense', name: 'Hòn Đỉnh Hương', lead: 900 },
      { at: 2170, span: 70, kind: 'fleet', name: 'Bến thuyền cá Hòn Gai' },
      { at: 2360, span: 44, kind: 'fishmarket', name: 'Chợ hải sản đầu bến', clear: [7, 13] },
      { at: 2530, span: 50, kind: 'nets', name: 'Phơi lưới' },
      { at: 2680, span: 22, kind: 'squidcake', name: 'Chả mực Hạ Long' },
      { at: 2830, span: 70, kind: 'fleet', name: 'Thuyền câu mực' },
      { at: 3020, span: 500, kind: 'baichay', name: 'Cầu Bãi Cháy', lead: 1300, trail: 300 },
      { at: 3560, span: 100, kind: 'port', name: 'Cảng Cái Lân', lead: 1000 },
      { at: 3760, span: 130, kind: 'junks', name: 'Đội thuyền rời bến' },
      { at: 4020, span: 110, kind: 'floating', name: 'Làng chài trên vịnh', lead: 900 },
      { at: 4250, span: 90, kind: 'rowers', name: 'Đò chèo tay' },
      { at: 4420, span: 60, kind: 'trongmai', name: 'Hòn Trống Mái', lead: 1000, clear: [8, 12] },
      { at: 4640, span: 16, kind: 'deck', name: 'Đài ngắm vịnh', clear: [6, 20] },
      { at: 4780, span: 100, kind: 'junks', name: 'Buồm trong nắng' },
      { at: 4960, span: 40, kind: 'cave', name: 'Cửa hang ven vịnh', lead: 900, clear: [-40, -8] },
      { at: 5150, span: 90, kind: 'farms', name: 'Lồng bè nuôi cá' },
      { at: 5320, span: 60, kind: 'gate', name: 'Đảo đá sát đường' },
      { at: 5460, span: 50, kind: 'kayaks', name: 'Kayak quanh chân đảo' },
      { at: 5640, span: 110, kind: 'homecoming', name: 'Thuyền về bến' },
      { at: 5880, kind: 'birds', name: 'Đàn chim về tổ', params: { d: 50, count: 20, height: 18, color: '#e8e4dc', size: 1.2 } },
    ],
  },
  init: hlInit,
};

/* =====================================================================================
   SA PA: the stone church town, cold pine and bamboo forest, the golden terraces of Mường
   Hoa in September, H'Mông and Giáy villages, a sea of cloud in the valley, Fansipan ahead.
   ===================================================================================== */
const SP_Y = (s) => 62 + 3.6 * Math.sin(s / 330) + 1.4 * Math.sin(s / 118 + 2) - 8 * smooth(1400, 2200, s) * (1 - smooth(4700, 5400, s)) + 14 * smooth(4750, 5300, s);
const SP_HALF = 3.05;
// terrace contour i: distance from the road of its outer edge; widths vary slowly along the road
const spStart = (s, side) => 9.4 + 2.9 * Math.sin(s / 27 + side * 2 + 2.4 * noise(s / 60, side)) + 1.5 * Math.sin(s / 11.5 + side * 4 + 3 * noise(s / 33, side + 2)) + 0.8 * noise(s / 16 + side * 9, 1.3);
const spWidth = (s, i, side) => 4.1 + 4.6 * noise(s / 37 + side * 17 + i * 0.21, i * 0.83 + side * 3) + 1.1 * Math.sin(s / 27 + i * 0.9 + side);
function spStep(s, a, side, max) {
  let d = spStart(s, side), i = 0;
  while (i < max && a > d + spWidth(s, i, side)) { d += spWidth(s, i, side); i++; }
  return i;
}
const SP_DOWN = 16, SP_UP = 11, SP_FALL = 1.42, SP_RISE = 1.38;
// ground kept under the built terraces: the valley falls away to the right and climbs again far off
const spRight = (s, a, ry) => {
  if (a < 6) return ry - 0.3;
  if (a < 150) {
    const i = spStep(s, a, 1, SP_DOWN);
    return ry - 3 - SP_FALL * i - (i >= SP_DOWN ? smooth(118, 140, a) * 5 : 0);
  }
  const far = ry - 30 + Math.max(0, a - 170) / 10.5 * 2.5;
  return a < 310 ? far - 1.6 : ry + 4 + (a - 310) * 0.42 + 38 * ridged(s / 170, a / 140) * smooth(310, 420, a);
};
const spLeft = (s, a, ry) => {
  if (a < 6) return ry - 0.3;
  const i = spStep(s, a, -1, SP_UP);
  if (i < SP_UP) return ry - 1.6 + SP_RISE * i;
  return ry - 1.6 + SP_RISE * SP_UP + Math.max(0, a - 92) * 0.5 + 30 * ridged(s / 140 + 4, a / 120) * smooth(92, 170, a);
};
// deep forest: a mossy cut on the left, a steep wooded drop on the right
const spForestL = (s, a, ry) => ry - 0.3 + smooth(6, 20, a) * (9 + 4 * fbm(s / 26, a / 9)) + Math.max(0, a - 24) * 0.55 + 16 * ridged(s / 90, a / 70) * smooth(30, 80, a);
const spForestR = (s, a, ry) => ry - 0.3 - smooth(8, 70, a) * (26 + 8 * fbm(s / 60, a / 40)) + smooth(150, 340, a) * (70 + 40 * ridged(s / 150, a / 130));
const spTownL = (s, a, ry) => ry - 0.3 + smooth(30, 120, a) * (18 + 20 * ridged(s / 130, a / 100));
const spTownR = (s, a, ry) => ry - 0.3 - smooth(34, 110, a) * 22 + smooth(170, 360, a) * 55;
// the stream valley with the rattan-and-cable bridge
const SP_STREAM = (s) => 31 + 5 * Math.sin(s / 70);
const spStreamR = (s, a, ry) => {
  const c = SP_STREAM(s), bed = ry - 11;
  if (a < 8) return ry - 0.3;
  if (a < c - 7) return lerp(ry - 0.6, bed + 0.6, smooth(8, c - 7, a)) + 0.8 * fbm(s / 11, a / 9);
  if (a < c + 9) return bed - 1.2;
  return bed + 0.8 + smooth(c + 9, c + 90, a) * (24 + 22 * ridged(s / 120, a / 90));
};

// rice seen from above: rows of clumps with shaded gaps. Kept near-white so the vertex colour of
// each field (ripe gold, late green, stubble, bank grass) sets the hue. One tile is 4 m.
function paddyTexture() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d'), r = rng(611);
  g.fillStyle = 'rgb(150,146,128)';
  g.fillRect(0, 0, S, S);
  g.lineCap = 'round';
  const stroke = (x, y, a, len, w, l) => {
    g.strokeStyle = `rgb(${Math.min(255, l * (0.96 + r() * 0.08)) | 0},${Math.min(255, l * (0.95 + r() * 0.08)) | 0},${(l * (0.72 + r() * 0.2)) | 0})`;
    g.lineWidth = w;
    for (const [ox, oy] of [[0, 0], [x < 24 ? S : x > S - 24 ? -S : 0, 0], [0, y < 24 ? S : y > S - 24 ? -S : 0]]) {
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(a) * len * 0.5, y + oy + Math.sin(a) * len * 0.5 - 3, x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len); g.stroke();
    }
  };
  // 20 rows to the tile, clumps a hand apart; a shaded furrow between rows
  for (let row = 0; row < 20; row++) {
    const y = (row + 0.5) * (S / 20);
    for (let x = r() * 12; x < S; x += 11 + r() * 7) {
      const tone = 190 + r() * 65, cy = y + (r() - 0.5) * 6 + Math.sin(x / 61 + row) * 2.5;
      for (let k = 0; k < 11; k++) stroke(x, cy, r() * TAU, 5 + r() * 10, 1.2 + r() * 1.3, tone * (0.78 + r() * 0.34));
    }
  }
  // broad soft patches where the crop is thinner or has lodged
  for (let i = 0; i < 46; i++) {
    const x = r() * S, y = r() * S, rad = 24 + r() * 60, light = r() < 0.5;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad);
      gr.addColorStop(0, light ? 'rgba(255,250,215,.2)' : 'rgba(70,72,50,.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// the stepped fields themselves, built chunk by chunk with crisp earth banks
const tone = (h, k = 1.55) => col(h).clone().multiplyScalar(k);
const FIELD = {
  gold: ['#c89c2c', '#d4ab34', '#bd9330', '#b4a232', '#9c9c34', '#dcb642'].map((h) => tone(h)),
  stubble: tone('#b09a66'), soil: ['#96785a', '#a48862', '#86724c'].map((h) => tone(h)),
  grass: ['#76943a', '#8aa440', '#688630'].map((h) => tone(h)), bund: tone('#8c9a3c'), lip: tone('#557226'), far: tone('#47601f'),
};
function spTerraces(f, weight, mat) {
  const { s0 } = f;
  const pos = [], nor = [], uv = [], cols = [], tufts = [], stacks = [];
  const X = (s) => f.roadX(s) - f.roadX(s0);
  const P = (s, d, y) => ({ s, d, v: V(X(s) + d, y, -(s - s0)) });
  const tint = new THREE.Color();
  const n = V(), e1 = V(), e2 = V();
  // `wall` is 0 for level ground, else the x direction a bank faces (its second uv is height);
  // 2 or -2 is the cut end of the terraces, facing back towards or on away from the driver.
  // The winding is turned to match, so the lit side is always the one that shows.
  const quad = (a, b, c, d, colour, wall = 0) => {
    e1.subVectors(c.v, a.v); e2.subVectors(d.v, b.v);
    n.crossVectors(e1, e2).normalize();
    const flip = wall ? (Math.abs(wall) > 1 ? n.z : n.x) * wall < 0 : n.y < 0;
    if (flip) n.negate();
    if (wall) n.y += 0.55, n.normalize();
    for (const i of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) {
      pos.push(i.v.x, i.v.y, i.v.z);
      nor.push(n.x, n.y, n.z);
      uv.push(i.s / 4, (wall ? i.v.y : i.d) / 4);
      // slow mottling across every field so no two parts are one colour
      const k = 0.84 + 0.3 * noise(i.s / 9 + 3, i.d / 7) + 0.08 * noise(i.s / 2.7, i.d / 2.3);
      tint.copy(colour).multiplyScalar(k);
      cols.push(tint.r, tint.g, tint.b);
    }
  };
  const field = (s, i, side) => {
    const h = hash(Math.floor((s + 40 * noise(i * 0.7, side * 5)) / 28) * 7.31 + i * 13.7 + side * 101);
    if (h > 0.84) return { kind: 'stubble', colour: FIELD.stubble, h };
    const g = (hash(h * 91) * FIELD.gold.length) | 0;
    return { kind: g === 4 ? 'green' : 'gold', colour: FIELD.gold[g], h };
  };
  const STEP = 4;
  for (let s = s0; s < s0 + CHUNK_M - 0.1; s += STEP) {
    const e = s + STEP, w0 = weight(s), w1 = weight(e);
    if (w0 < 0.08 && w1 < 0.08) continue;
    const r0 = f.roadY(s), r1 = f.roadY(e);
    for (const side of [1, -1]) {
      const max = side > 0 ? SP_DOWN : SP_UP, hy = (ry, w, i) => (side > 0 ? ry - 0.9 - SP_FALL * i * w : ry - 0.1 + SP_RISE * i * w);
      const lipA = spStart(s, side), lipB = spStart(e, side);
      // the grassy lip between the road and the first field
      quad(P(s, side * (SP_HALF + 1.5), r0 - 0.24), P(e, side * (SP_HALF + 1.5), r1 - 0.24), P(e, side * lipB, side > 0 ? r1 - 0.45 : hy(r1, w1, 0) - 0.5), P(s, side * lipA, side > 0 ? r0 - 0.45 : hy(r0, w0, 0) - 0.5), FIELD.lip);
      let a = lipA, c = lipB, prevY0 = side > 0 ? r0 - 0.45 : r0 - 0.6, prevY1 = side > 0 ? r1 - 0.45 : r1 - 0.6;
      for (let i = 0; i < max; i++) {
        const a2 = a + spWidth(s, i, side), c2 = c + spWidth(e, i, side), y0 = hy(r0, w0, i), y1 = hy(r1, w1, i);
        const crop = field(s, i, side), k = hash(i * 3.3 + Math.floor(s / 36) * 1.9 + side);
        const wall = k < 0.45 ? FIELD.soil[(k * 6.6) | 0] : FIELD.grass[((k - 0.45) * 5.4) | 0];
        const S = (d, y) => P(s, side * d, y), E = (d, y) => P(e, side * d, y);
        // where the fields begin and end their earth is carried down, so nothing hangs in the air
        if (weight(s - STEP) < 0.08) quad(S(a, y0 - 5), S(a2, y0 - 5), S(a2, y0), S(a, y0), FIELD.soil[i % 3], 2);
        if (weight(e + STEP) < 0.08) quad(E(c, y1 - 5), E(c2, y1 - 5), E(c2, y1), E(c, y1), FIELD.soil[i % 3], -2);
        quad(S(a, y0), S(a2 - 0.45, y0), E(c2 - 0.45, y1), E(c, y1), crop.colour);
        // the bank that holds this field up (downhill) or faces the road (uphill)
        quad(S(a, prevY0), E(c, prevY1), E(c, y1 + 0.02), S(a, y0 + 0.02), wall, 1);
        if (side < 0) quad(S(a - 0.04, y0 + 0.02), E(c - 0.04, y1 + 0.02), E(c + 0.18, y1 + 0.2), S(a + 0.18, y0 + 0.2), FIELD.bund);
        // the raised earth lip at the far edge of the field
        quad(S(a2 - 0.45, y0), S(a2 - 0.2, y0 + 0.24), E(c2 - 0.2, y1 + 0.24), E(c2 - 0.45, y1), FIELD.bund);
        quad(S(a2 - 0.2, y0 + 0.24), S(a2, y0 - 0.02), E(c2, y1 - 0.02), E(c2 - 0.2, y1 + 0.24), FIELD.bund);
        if (i < (side > 0 ? 3 : 4)) tufts.push([s, e, a + 0.25, a2 - 0.6, side, y0, y1, crop.kind, i]);
        if (crop.kind === 'stubble' && i < 6 && (s - s0) % 12 === 0 && hash(s * 0.71 + i * 3 + side) < 0.55) stacks.push([s + 1.5, side * lerp(a + 1, a2 - 1.2, hash(s + i)), y0]);
        prevY0 = y0; prevY1 = y1; a = a2; c = c2;
      }
      const drop = side > 0 ? 6 : 2.5;
      if (side > 0) quad(P(s, a, prevY0), P(e, c, prevY1), P(e, c, prevY1 - drop * w1), P(s, a, prevY0 - drop * w0), FIELD.far, 1);
      else quad(P(s, -a, prevY0 - drop), P(e, -c, prevY1 - drop), P(e, -c, prevY1), P(s, -a, prevY0), FIELD.far, 1);
    }
    // the terraces on the far wall of the valley
    if ((s - s0) % 8 === 0) {
      const s2 = s + 8, k0 = weight(s), k1 = weight(s2);
      if (k0 > 0.6 && k1 > 0.6) {
        let a = 170 + 8 * noise(s / 90, 7), c = 170 + 8 * noise(s2 / 90, 7);
        for (let i = 0; i < 14; i++) {
          const a2 = a + 5 + 7 * noise(s / 80 + i * 0.2, i * 0.9), c2 = c + 5 + 7 * noise(s2 / 80 + i * 0.2, i * 0.9);
          const y0 = f.roadY(s) - 29 + 2.2 * i, y1 = f.roadY(s2) - 29 + 2.2 * i;
          quad(P(s, a, y0), P(s, a2, y0), P(s2, c2, y1), P(s2, c, y1), field(s, i, 3).colour);
          quad(P(s2, c, y1 - 2.2), P(s, a, y0 - 2.2), P(s, a, y0), P(s2, c, y1), i % 5 === 2 ? FIELD.soil[1] : FIELD.grass[i % 3], -1);
          a = a2; c = c2;
        }
      }
    }
  }
  if (pos.length) {
    const geo = f.own(new THREE.BufferGeometry());
    for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', cols, 3]]) geo.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    f.add(mesh, s0, 0, { y: 0 });
  }
  // standing rice on the nearest fields, thickest beside the road
  const r = rng(f.k * 41 + 9);
  for (const [s, e, a, c, side, y0, y1, kind, i] of tufts) {
    const count = Math.round(Math.max(0, c - a) * (e - s) * (i < 1 ? 0.62 : i < 2 ? 0.34 : 0.14) * (kind === 'stubble' ? 0.25 : 1));
    for (let j = 0; j < count; j++) {
      const u = r(), q = s + u * (e - s), d = side * (a + r() * Math.max(0, c - a));
      f.put(kind === 'green' ? 'sp_ricegreen' : kind === 'stubble' ? 'sp_stubble' : 'sp_rice', q, d, { y: lerp(y0, y1, u) - 0.03, rot: r() * TAU, scale: 0.8 + r() * 0.45 });
    }
  }
  // sheaves of threshed straw stood up to dry on the cut fields
  for (const [s, d, y] of stacks) f.put('sp_straw', s, d, { y, rot: r() * TAU, scale: 0.8 + r() * 0.35 });
}
const CHUNK_M = 80;

// H'Mông house: timber plank walls, low shingle roof, corn hanging to dry under the eaves
function hmongHouse(b, rnd, v) {
  const w = v ? 8 : 9.5, d = 5.6, wall = v ? 'wood#6a4c34' : 'wood#80603f';
  b.box(-w / 2 - 0.4, -2.5, -d / 2 - 0.4, w / 2 + 0.4, 0.25, d / 2 + 1.4, 'rubble#9a9488');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.25, z: d / 2, floors: 1, fh: 2.5, bays: 3, wall, win: 'shutters#5a4028', ww: 0.42, wh: 0.4, door: 1, doorFill: 'door#6a4a30', frame: 'wood#3a2a1a', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.25, s * d / 2), V(s * w / 2, 0.25, -s * d / 2), V(s * w / 2, 2.75, -s * d / 2), V(s * w / 2, 2.75, s * d / 2), wall);
  b.quad(V(w / 2, 0.25, -d / 2), V(-w / 2, 0.25, -d / 2), V(-w / 2, 2.75, -d / 2), V(w / 2, 2.75, -d / 2), wall);
  b.gable(0, 2.75, 0.25, w, d + 0.5, 1.5, v ? 'concrete#8c8a86' : 'wood#726050', { over: 0.75, wall });
  for (let i = 0; i < 4; i++) b.cyl(-w / 2 + 0.3 + (i * (w - 0.6)) / 3, 0.25, d / 2 + 1.15, 0.09, 0.08, 2.2, 'wood#5a4028', { seg: 7 });
  // strings of yellow maize and red chillies
  for (let i = 0; i < 46; i++) { const x = -w / 2 + 0.5 + (i % 23) * (w - 1) / 22; limb(b, V(x, 2.34 - Math.floor(i / 23) * 0.24, d / 2 + 1.1), V(x + rnd() * 0.06, 2.14 - Math.floor(i / 23) * 0.24, d / 2 + 1.12), 0.045, i % 11 === 5 ? 'paint#c8321c' : 'paint#eab62e'); }
  // firewood stacked against the wall
  for (let i = 0; i < 48; i++) { const x = w / 2 + 0.16, z = -1.8 + (i % 12) * 0.22, y = 0.35 + Math.floor(i / 12) * 0.19; b.beam(V(x, y, z), V(x + 0.55, y + rnd() * 0.04, z), 0.17, i % 3 ? 'wood#8a6c4c' : 'wood#a98a60'); }
  b.cyl(-w / 2 - 0.9, 0, 1.6, 0.42, 0.42, 0.9, 'paint#2c6cb4', { seg: 10 });
}
// raised timber house of the Giáy and Tày in the valley floor
function stiltHouse(b, rnd) {
  const w = 10, d = 6.4, floor = 2.0;
  for (let x = -w / 2; x <= w / 2; x += w / 4) for (const z of [-d / 2, 0, d / 2]) b.cyl(x, -2, z, 0.16, 0.15, floor + 2, 'wood#5c442c', { seg: 8 });
  b.box(-w / 2 - 0.3, floor, -d / 2 - 0.3, w / 2 + 0.3, floor + 0.18, d / 2 + 1.3, 'wood#8a6a44', { bottom: true });
  b.facade({ x0: -w / 2, x1: w / 2, y0: floor + 0.18, z: d / 2, floors: 1, fh: 2.5, bays: 5, wall: 'thatch#a8855a', win: 'shutters#6a4a2c', ww: 0.6, wh: 0.55, door: 2, doorFill: 'door#7a5636', frame: 'wood#4a3220', cornice: false });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, floor + 0.18, s * d / 2), V(s * w / 2, floor + 0.18, -s * d / 2), V(s * w / 2, floor + 2.68, -s * d / 2), V(s * w / 2, floor + 2.68, s * d / 2), 'thatch#a8855a');
  b.quad(V(w / 2, floor + 0.18, -d / 2), V(-w / 2, floor + 0.18, -d / 2), V(-w / 2, floor + 2.68, -d / 2), V(w / 2, floor + 2.68, -d / 2), 'thatch#a8855a');
  b.hip(0, floor + 2.68, 0.3, w, d + 0.6, 2.4, 'thatch#93794c', { over: 0.9, lift: 0.1, sag: 0.12 });
  b.railing(V(-w / 2, floor + 0.18, d / 2 + 1.2), V(w / 2 - 1.6, floor + 0.18, d / 2 + 1.2), 0.9, 'wood#6a4a2e', { gap: 0.3, post: 0.05 });
  for (let i = 0; i < 8; i++) b.box(w / 2 - 1.3, floor - i * 0.27, d / 2 + 1.3 + i * 0.28, w / 2 - 0.1, floor - i * 0.27 + 0.07, d / 2 + 1.56 + i * 0.28, 'wood#7a5a38', { bottom: true });
}
// poles of indigo-dyed hemp cloth drying, and the dye vats
function indigo(b, rnd) {
  for (const x of [-3.4, 3.4]) b.beam(V(x, -0.3, 0), V(x, 2.6, 0), 0.11, 'wood#8a6c48');
  b.beam(V(-3.6, 2.5, 0), V(3.6, 2.5, 0), 0.07, 'wood#8a6c48');
  for (let i = 0; i < 6; i++) {
    const x = -2.9 + i * 1.16, h = 1.5 + rnd() * 0.4, c = pick(rnd, ['#1c2a58', '#243464', '#18224a', '#2c3c70']);
    b.quad(V(x - 0.5, 2.5 - h, 0.05), V(x + 0.5, 2.5 - h + 0.06, 0.1), V(x + 0.5, 2.52, 0), V(x - 0.5, 2.52, 0), `fabric${c}`, { double: true });
  }
  for (const x of [-1.6, 0.2]) b.lathe(x, 0, 1.4, [[0.34, 0], [0.45, 0.4], [0.4, 0.85], [0.44, 0.9]], 'wood#5a3c28', { seg: 12 }).cyl(x, 0.78, 1.4, 0.38, 0.38, 0.02, 'paint#141c38', { seg: 12 });
}
// threshing the new rice into a wooden tub, sheaves stacked round about
function threshing(b, rnd) {
  b.lathe(0, 0, 0, [[0.6, 0], [0.82, 0.75], [0.9, 0.78]], 'wood#8a6a42', { seg: 4, flat: true });
  b.quad(V(-1.4, 1.4, -0.9), V(1.4, 1.4, -0.9), V(1.4, 0.2, -0.95), V(-1.4, 0.2, -0.95), 'fabric#8a8a80', { double: true });
  // bundles of cut rice leaning on the tub, waiting to be beaten out
  for (let i = 0; i < 7; i++) {
    const a = 0.4 + i * 0.75, x = Math.cos(a) * 1.15, z = Math.sin(a) * 1.15, top = V(x * 0.62, 0.95, z * 0.62);
    for (let k = 0; k < 16; k++) b.blade(V(x + rnd() * 0.2 - 0.1, 0.02, z + rnd() * 0.2 - 0.1), V(x + rnd() * 0.2 - 0.1, 0.02, z + rnd() * 0.2 - 0.1), top.clone().add(V(rnd() * 0.36 - 0.18, rnd() * 0.25, rnd() * 0.36 - 0.18)), rnd() < 0.5 ? 'thatch#e2bc50' : 'thatch#c89c38');
  }
  for (let k = 0; k < 7; k++) {
    const x = 1.6 + (k % 3) * 0.7 + rnd() * 0.2, z = -0.6 + Math.floor(k / 3) * 0.8;
    b.lathe(x, 0, z, [[0.3, 0], [0.1, 0.45], [0.26, 0.85], [0.05, 0.9]], 'thatch#d8b450', { seg: 9 });
  }
}
// paddy spread to dry on tarpaulins at the roadside
function dryingRice(b, rnd) {
  b.quad(V(-1.1, 0.04, 2.8), V(1.1, 0.04, 2.8), V(1.1, 0.05, -2.8), V(-1.1, 0.05, -2.8), 'fabric#2c6cb4');
  b.quad(V(-0.95, 0.07, 2.6), V(0.95, 0.07, 2.6), V(0.95, 0.08, -2.6), V(-0.95, 0.08, -2.6), 'thatch#e8c050');
  for (let i = 0; i < 12; i++) blob(b, rnd() * 1.6 - 0.8, 0.07, rnd() * 4.8 - 2.4, 0.26, 0.05, 0.3, 'thatch#e2b848');
  b.beam(V(0.3, 0.1, 1.2), V(0.9, 1.0, 2.3), 0.035, 'wood#8a6c48');
}
// water-powered pounder: a long beam with a trough that fills, drops and strikes the mortar
function pounderShed(b) {
  for (const [x, z] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, 1.2], [1.6, 1.2]]) b.cyl(x, -0.5, z, 0.09, 0.08, 2.6, 'wood#7a5a3a', { seg: 7 });
  b.hip(0, 2.1, 0, 3.6, 2.6, 1.0, 'thatch', { over: 0.45 });
  b.lathe(1.1, 0, 0, [[0.3, 0], [0.34, 0.55], [0.22, 0.6]], 'stone#9a9488', { seg: 12 });
  b.beam(V(-0.7, 0, -0.5), V(-0.7, 0.9, -0.5), 0.14, 'wood#5a4028').beam(V(-0.7, 0, 0.5), V(-0.7, 0.9, 0.5), 0.14, 'wood#5a4028');
  for (let i = 0; i < 4; i++) b.beam(V(-4.6 + i * 0.05, 1.8 - i * 0.02, -0.02), V(-3.0, 1.4, 0), 0.1, 'leaf#8a9a48');
}
function pounderBeam(b) {
  b.beam(V(-2.6, 0, 0), V(1.8, 0, 0), 0.22, 'wood#8a6844');
  b.box(-3.1, -0.14, -0.26, -2.0, 0.2, 0.26, 'wood#6a4c30', { bottom: true });
  b.beam(V(1.8, 0.1, 0), V(1.8, -0.55, 0), 0.16, 'wood#6a4c30');
}
// grey stone church of Sa Pa with its square tower
function stoneChurch(b) {
  const stone = 'stone#cfc8ba', roof = 'darktile#96908a';
  b.box(-11, -2, -20, 11, 0.5, 14, 'stone#8d877c');
  // nave
  b.box(-6, 0.5, -18, 6, 9, 6, stone, { top: false });
  b.at(0, 0, 0, Math.PI / 2, () => b.gable(6, 9, 0, 24, 12, 5.2, roof, { over: 0.45, wall: stone }));
  for (const s of [-1, 1]) for (let z = -15; z <= 3; z += 4.5) {
    b.at(s * 6.02, 0, z, s * Math.PI / 2, () => b.opening(-0.65, 2.4, 0.65, 6.4, 0.04, 'archwindow#d8c8a0', { wall: stone, frame: 'stone#c8c2b4', depth: 0.22 }));
    b.box(s * 6 - 0.3, 0.5, z + 1.9, s * 6 + 0.5 * s + 0.3, 7.6, z + 2.6, 'stone#948e84');
  }
  // bell tower at the front
  b.box(-3.6, 0.5, 6, 3.6, 18, 12, stone, { top: false });
  for (const [x, z] of [[-3.6, 6], [3.6, 6], [-3.6, 12], [3.6, 12]]) { b.box(x - 0.55, 0.5, z - 0.55, x + 0.55, 18.6, z + 0.55, 'stone#b4aea2'); b.pyramid(x, 18.6, z, 1.1, 1.1, 1.8, roof); }
  b.opening(-1.5, 0.5, 1.5, 5.4, 12.02, 'door#5a3a24', { wall: stone, frame: 'stone#d0cabc', depth: 0.4, sill: false });
  b.mesh(new THREE.TorusGeometry(1.25, 0.2, 6, 24), 'stone#d0cabc', new THREE.Matrix4().makeTranslation(0, 8.6, 12.05));
  b.mesh(new THREE.CircleGeometry(1.2, 24), { l: 'glass', c: '#a8b8d0', glow: 0.7 }, new THREE.Matrix4().makeTranslation(0, 8.6, 12.04));
  for (let i = 0; i < 4; i++) b.beam(V(-1.2 * Math.cos(i * 0.785), 8.6 - 1.2 * Math.sin(i * 0.785), 12.09), V(1.2 * Math.cos(i * 0.785), 8.6 + 1.2 * Math.sin(i * 0.785), 12.09), 0.08, 'stone#d0cabc');
  for (const face of [0, Math.PI / 2, -Math.PI / 2]) b.at(0, 0, 9, face, () => { const z = face ? 3.62 : 3.02; for (const x of [-1.2, 1.2]) b.opening(x - 0.55, 12, x + 0.55, 15.6, z, 'lattice#4a3a2a', { wall: stone, frame: 'stone#c8c2b4', depth: 0.2 }); });
  b.box(-4.1, 17.6, 5.5, 4.1, 18.3, 12.5, 'stone#c0baae');
  b.pyramid(0, 18.3, 9, 7.4, 6.2, 7.4, roof);
  b.beam(V(0, 25.4, 9), V(0, 28.2, 9), 0.22, 'metal#e8e4d8').beam(V(-0.75, 27.3, 9), V(0.75, 27.3, 9), 0.2, 'metal#e8e4d8');
  b.beam(V(0, 14.4, -18.4), V(0, 16.4, -18.4), 0.16, 'stone#d0cabc').beam(V(-0.6, 15.8, -18.4), V(0.6, 15.8, -18.4), 0.16, 'stone#d0cabc');
  // the low stone wall of the church yard
  for (const x of [-11, 11]) b.box(x - 0.3, 0.5, -20, x + 0.3, 1.4, 14, 'stone#9a948a');
}
function villa(b, rnd, v) {
  const w = 10, d = 7, wall = v ? 'plaster#e8c87a' : 'plaster#e4dccb', roof = v ? 'tile#a8482c' : 'tile#8c3c2a';
  b.box(-w / 2 - 0.3, -3, -d / 2 - 0.3, w / 2 + 0.3, 1.1, d / 2 + 0.3, 'stone#98928a');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 1.1, z: d / 2, floors: 2, fh: 3, bays: 4, wall, win: 'shutters#4a6c54', ww: 0.55, wh: 0.66, door: 1, frame: 'wood#f0ece0', cornice: true });
  for (const s of [-1, 1]) b.at(s * w / 2, 1.1, 0, s * Math.PI / 2, () => b.facade({ x0: -d / 2, x1: d / 2, y0: 0, z: 0, floors: 2, fh: 3, bays: 2, wall, win: 'window', frame: 'wood#f0ece0' }));
  b.quad(V(w / 2, 1.1, -d / 2), V(-w / 2, 1.1, -d / 2), V(-w / 2, 7.1, -d / 2), V(w / 2, 7.1, -d / 2), wall);
  b.hip(0, 7.1, 0, w, d, 3.4, roof, { over: 0.55, sag: 0.1 });
  b.at(-1.8, 0, 0, Math.PI / 2, () => b.gable(0, 7.4, -0.4, 6, 3.2, 2.4, roof, { over: 0.3, wall }));
  for (const x of [-3.4, 3.4]) b.box(x - 0.4, 7.4, -1.4, x + 0.4, 11.4, -0.6, 'brick#a8543c').box(x - 0.5, 11.4, -1.5, x + 0.5, 11.65, -0.5, 'stone#b8b0a4');
}
// highland market stall heaped and hung with brocade
function brocadeStall(b, sign, rnd) {
  for (const [x, z] of [[-1.7, -0.9], [1.7, -0.9], [-1.7, 0.9], [1.7, 0.9]]) b.beam(V(x, 0, z), V(x, 2.5, z), 0.08, 'wood#8a6c48');
  b.quad(V(-2, 2.3, 1.35), V(2, 2.3, 1.35), V(2, 2.8, -0.3), V(-2, 2.8, -0.3), 'fabric#2c6cb4', { double: true });
  b.quad(V(-2, 2.8, -0.3), V(2, 2.8, -0.3), V(2, 2.45, -1.2), V(-2, 2.45, -1.2), 'fabric#2c6cb4', { double: true });
  b.box(-1.6, 0.72, -0.2, 1.6, 0.82, 0.75, 'wood#9a7650', { bottom: true });
  const cloth = ['#c4221c', '#1c2a58', '#e0902a', '#2e7c5c', '#8a2a70', '#d83c5c', '#141c38'];
  for (let i = 0; i < 12; i++) {
    const x = -1.45 + i * 0.26, h = 0.8 + rnd() * 0.5, c = cloth[(rnd() * cloth.length) | 0];
    b.quad(V(x - 0.12, 2.35 - h, -0.82), V(x + 0.12, 2.35 - h, -0.82), V(x + 0.12, 2.35, -0.86), V(x - 0.12, 2.35, -0.86), `fabric${c}`, { double: true });
    for (let k = 0; k < 4; k++) b.box(x - 0.12, 2.35 - h + 0.1 + k * 0.16, -0.815, x + 0.12, 2.35 - h + 0.14 + k * 0.16, -0.81, `fabric${cloth[(k + i) % cloth.length]}`);
    for (let k = 0; k < 3; k++) b.box(x - 0.11, 0.82 + k * 0.06, rnd() * 0.3, x + 0.11, 0.87 + k * 0.06, 0.45 + rnd() * 0.2, `fabric${cloth[(k * 2 + i) % cloth.length]}`, { bottom: true });
  }
  if (sign) b.sign(sign, 0, 2.95, 0.2, { width: 2.6, back: true });
}
// roadside charcoal grill of maize, sweet potato and eggs, a Sa Pa evening habit
function grill(b, sign, rnd) {
  b.box(-0.8, 0.45, -0.35, 0.8, 0.62, 0.35, 'metal#4a4a4c', { bottom: true });
  for (const x of [-0.72, 0.72]) for (const z of [-0.3, 0.3]) b.beam(V(x, 0, z), V(x, 0.46, z), 0.05, 'metal#3a3a3c');
  b.box(-0.72, 0.62, -0.28, 0.72, 0.65, 0.28, { l: 'paint', c: '#ff5a10', glow: 2.6 });
  for (let i = -6; i <= 6; i++) b.beam(V(i * 0.11, 0.7, -0.34), V(i * 0.11, 0.7, 0.34), 0.012, 'metal#1a1a1c');
  for (let i = 0; i < 8; i++) limb(b, V(-0.6 + i * 0.17, 0.75, -0.14), V(-0.57 + i * 0.17, 0.75, 0.12), 0.045, i % 3 ? 'paint#e8b838' : 'paint#8a3a4a');
  b.sign(sign, 0, 1.75, -0.5, { width: 1.7, back: true });
  for (const x of [-0.85, 0.85]) b.beam(V(x, 0, -0.55), V(x, 1.6, -0.55), 0.05, 'wood#7a5a38');
}
// H'Mông women walking with their back baskets
// the cable bridge over the stream in Mường Hoa
function cableBridge(b) {
  const L = 26, sag = (x) => -1.1 * Math.sin(Math.PI * x / L);
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * L, c = ((i + 1) / 40) * L;
    b.quad(V(a, sag(a), 0.75), V(c - 0.08, sag(c), 0.75), V(c - 0.08, sag(c), -0.75), V(a, sag(a), -0.75), i % 7 === 3 ? 'wood#6a4c30' : 'wood#a0805a', { double: true });
    for (const z of [-0.8, 0.8]) {
      b.beam(V(a, sag(a) + 1.15, z), V(c, sag(c) + 1.15, z), 0.05, 'metal#5a5e64').beam(V(a, sag(a), z), V(c, sag(c), z), 0.06, 'metal#5a5e64');
      if (i % 2 === 0) b.beam(V(a, sag(a), z), V(a, sag(a) + 1.15, z), 0.025, 'metal#6a6e74');
    }
  }
  for (const x of [0, L]) for (const z of [-0.95, 0.95]) b.box(x - 0.2, -3, z - 0.2, x + 0.2, 2.4, z + 0.2, 'concrete#a8a498');
  for (const [x, dir] of [[0, -1], [L, 1]]) for (const z of [-0.95, 0.95]) b.beam(V(x, 2.3, z), V(x + dir * 4, -0.6, z), 0.06, 'metal#5a5e64');
}
/* ---------- Sa Pa's bare rock: the face behind Thác Bạc and the cuttings of the forest road ---------- */
const spBeds = beds(521, 26, { thin: 0.7, thick: 3.4 }), spJoints = joints(77, 3000, { min: 0.8, max: 4.2 });
const SP_STONE = ['#8a877c', '#77756b', '#989284', '#6a6a62', '#8e8574'].map((c) => new THREE.Color(c));
const SP_WET = new THREE.Color('#3e423c'), SP_RUST = new THREE.Color('#846244'), SP_GREEN = new THREE.Color('#48602a');
// how far a point of a jointed face stands out, and its colour
function spRock(a, y, c, { wet = 0 } = {}) {
  const b = spBeds(y + 1.1 * fbm(a / 7, y / 9, 2)), j = spJoints(((a % 2400) + 2400) % 2400 + b.hard * 1.7), q = blockRandom(j.i, b.i);
  const crack = 1 - smooth(0.04, 0.34, j.edge + 0.18 * fbm(a * 1.4, y * 1.1, 2));
  const lip = smooth(0.78, 1, b.f) * 0.3 + (1 - smooth(0, 0.14, b.f)) * 0.22;
  const out = (q - 0.45) * 1.15 + (b.hard - 0.5) * 0.9 - crack * 0.6 - lip + 1.1 * fbm(a / 6.5, y / 7, 3) + 0.4 * fbm(a / 1.6, y / 1.4, 2) + 0.14 * fbm(a * 2.3, y * 2.9, 2);
  c.copy(SP_STONE[(j.i + b.i * 3) % SP_STONE.length]).multiplyScalar(0.84 + 0.34 * q - 0.4 * crack);
  c.lerp(SP_RUST, 0.55 * smooth(0.62, 0.86, noise(a / 2.7 + 3, y / 2.1)));
  c.lerp(SP_GREEN, 0.75 * smooth(0.58, 0.8, noise(a / 1.9 + 11, y / 1.3)) * smooth(0.45, 0.95, b.f));
  c.lerp(SP_WET, Math.min(0.85, wet + 0.6 * smooth(0.6, 0.82, noise(a / 1.3, y / 14))));
  return out;
}
// The face of the fall, front towards +z, the water coming down about x = 0.
function fallsFace() {
  const W = 17;
  return rockGrid(112, 76, (u, v, o) => {
    const x = -W + u * 2 * W, ax = Math.abs(x);
    // a broad wall with a notch where the water comes over, its shoulders dying away into the hill
    const top = 18.4 + 1.8 * smooth(2.2, 6, ax) + 2.6 * fbm(x / 3.6, 7.7) - 11 * smooth(5.5, W, ax) - 0.9 * (1 - smooth(1.6, 3, ax));
    // the upper rows of the sheet lie back over the crest into the hill
    const crest = Math.max(0, v - 0.86) / 0.14, y = -2 + Math.min(1, v / 0.86) * (top + 2) + crest * 1.6;
    const channel = 1 - smooth(1.8, 3.6, ax + 0.5 * fbm(y / 2.3, 1.3));
    let out = spRock(x + 40, y, o.c, { wet: channel * 0.6 });
    out *= 1 - 0.65 * channel;
    const z = -1.35 + out + 2.1 * smooth(3, 7, ax) * (1 - smooth(10, 14, ax)) - 0.5 * channel - y * 0.16
      - 8 * smooth(10, W, ax) - crest * crest * 7 - crest * 1.2;
    o.p.set(x + 0.35 * fbm(x / 2, y / 3), y, z);
  }, { crease: 36 });
}
// A road cutting on the left of the forest road: rock standing from the verge, a mossy bank above it that
// runs back to the slope. face(s) is its distance from the centre line, high(s) its height (0 none).
const spCutHigh = (s) => {
  const bay = Math.max(1 - smooth(20, 34, Math.abs(s - 910)), 1 - smooth(18, 30, Math.abs(s - 1428)), 1 - smooth(770, 800, s), smooth(1560, 1590, s));
  // (its lip is ragged: a metre up and down within a few paces)
  return Math.max(0, smooth(0.34, 0.56, noise(s / 57, 8.1)) * (3.2 + 3.4 * noise(s / 13, 2.2) + 1.3 * fbm(s / 3.2, 6.1, 2)) * (1 - bay));
};
const spCutFace = (s) => 7.1 + 1.3 * noise(s / 29, 4.4) + 0.5 * fbm(s / 7, 1.1);
function spCutting(f, s0, s1, ds) {
  const nu = Math.round((s1 - s0) / ds), nv = Math.round(26 * (0.45 / ds) + 8), split = 0.72;
  // per column: the height and face of the cut, and where the hill above reaches the bank's height
  const columns = Array.from({ length: nu + 1 }, (_, i) => {
    const s = s0 + (i / nu) * (s1 - s0), H = spCutHigh(s), road = f.roadY(s), face = spCutFace(s);
    let far = face + 0.22 * H + 1.55;
    while (H >= 0.35 && far < 22 && f.groundY(s, -far) - road < H + 1.6) far += 0.7;
    return { H, road, face, far, hill: H >= 0.35 ? f.groundY(s, -(far + 0.6)) - road : 0 };
  });
  return rockGrid(nu, nv, (u, v, o) => {
    const s = s0 + u * (s1 - s0), { H, road, face, far, hill } = columns[Math.round(u * nu)];
    let a, y;
    if (H < 0.35) { a = face + 3 + v * 2; y = -1.6; spRock(s, 0, o.c); }
    else if (v <= split) {
      y = -0.7 + (v / split) * (H + 0.7);
      const out = spRock(s, y, o.c);
      a = face + y * 0.22 - out * 0.85 * smooth(0.3, 1.4, H) + smooth(H - 0.9, H, y) * 0.55;
    } else {
      // the bank above: from the lip of the rock up to where the hill itself is
      const k = (v - split) / (1 - split), back = face + 0.22 * H + 0.55, rise = H + 1.6;
      a = lerp(back, far + 0.6, k);
      y = lerp(H, Math.min(rise, hill) - 0.25, smooth(0, 1, k)) + 0.45 * fbm(s / 2.6, k * 4, 2) * Math.sin(k * Math.PI);
      spRock(s, y + 30, o.c);
      o.c.lerp(SP_GREEN, 0.85).multiplyScalar(0.5 + 0.35 * noise(s / 1.4, k * 9));
      o.veg = smooth(0.02, 0.2, k) * (0.62 + 0.38 * noise(s / 2.1, k * 6)); // bushes, not a green sheet
    }
    o.p.set(f.roadX(s) - a, road + y, -(s - f.zero));
    o.t.set(f.roadX(s) - a, road + y, -(s % 1440));
  }, { crease: 36 });
}

// boulders of the ancient rock field, cut with lines
function carvedRock(b, rnd) {
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 2.6 - 1.3, y = 0.55 + rnd() * 0.75, z = 1.32 - a * a * 0.3;
    b.beam(V(a, y, z), V(a + (rnd() - 0.5) * 0.7, y + (rnd() - 0.5) * 0.4, z + 0.02), 0.028, 'paint#4a463e');
  }
}
function fanSign(kit) {
  return kit.sign({ w: 3.4, h: 1.0, lines: [{ t: 'FANSIPAN 3.143 m', size: 0.4, weight: 800 }, { t: 'Nóc nhà Đông Dương', size: 0.22, weight: 500 }], bg: '#1c4c3c', fg: '#ffffff', border: '#ffffff', lit: 0.2 });
}
function fallsTexture() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 512;
  const g = c.getContext('2d'), r = rng(12);
  for (let i = 0; i < 520; i++) {
    const x = 64 + (r() - 0.5) * 110 * (0.6 + r() * 0.4), y = r() * 512, l = 20 + r() * 90;
    const gr = g.createLinearGradient(0, y, 0, y + l);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.2 + r() * 0.55})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, y, 1.5 + r() * 4, l);
    g.fillRect(x, y - 512, 1.5 + r() * 4, l);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
async function spInit(assets, kit) {
  await prewarm(kit, [['buffalo', {}, 1], ['buffalo', {}, 3], ['pig', {}, 1], ['pig', {}, 3], ['chicken', {}, 1], ['chicken', { cock: true }, 1], ['chicken', {}, 3], ['chicken', { cock: true }, 3]]);
  const t = toolbox(assets, kit, 140);
  const { parts, R, leafMat, rockMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['THỊT NƯỚNG · CƠM LAM', '#8a2a18', '#ffe9a0'], ['LẨU CÁ HỒI SA PA', '#1f4c6c'], ['THỔ CẨM H’MÔNG', '#3a1c58', '#f4d890'], ['KHÁCH SẠN MÂY NGÀN', '#22483a'],
    ['CÀ PHÊ SƯƠNG', '#4a2e1c', '#f4e8c0'], ['ĐẶC SẢN TÂY BẮC', '#6a1c14', '#ffd35c'], ['NGÔ KHOAI NƯỚNG', '#b8481c', '#fff4d0'],
  ]);
  const board = fanSign(kit);
  const schoolSign = kit.sign({ w: 5.2, h: 0.62, lines: [{ t: 'TRƯỜNG TIỂU HỌC TẢ VAN', size: 0.34, weight: 800 }], bg: '#b81c14', fg: '#ffe25c', border: '#ffe25c', lit: 0.2 });

  t.forest('sp_samu', { species: 'fir', h: 13.5, w: 0.82 });
  t.forest('sp_bamboo', { species: 'bamboo', h: 8.5 });
  t.forest('sp_fern', { species: 'treefern', h: 4.8 });
  t.forest('sp_tree', { species: 'broad', h: 9.5 });
  t.forest('sp_banana', { species: 'banana', h: 3.3 });
  t.forest('sp_bush', { species: 'bush', h: 1.45, w: 1.08 });
  t.wood('sp_forest', ['broad', 'camphor', 'fir', 'broad', 'camphor', 'pine'], { n: 7, wide: 17, h: 9, seed: 147 });
  t.blades('sp_rice', { clump: 'rice', h: 0.66, w: 0.8, tint: '#ffdc78' });
  t.blades('sp_ricegreen', { clump: 'rice', h: 0.66, w: 0.8, tint: '#e0f08c' });
  t.blades('sp_stubble', { clump: 'tussock', h: 0.2, w: 1.1, tint: '#e8cc88' });
  t.make('sp_straw', (b) => { const r = rng(148); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.62 + r() * 0.3, z = r() * 1.6 - 0.8, h = 0.85 + r() * 0.3; b.lathe(x, -0.05, z, [[0.3, 0], [0.19, h * 0.5], [0.07, h * 0.78], [0.11, h]], 'thatch#d8b86c', { seg: 8, flat: true }); } });
  const paddy = kit.own(paddyTexture());
  const paddyMat = kit.own(new THREE.MeshStandardMaterial({ map: paddy, vertexColors: true, roughness: 0.93, side: THREE.DoubleSide }));
  t.blades('sp_reed', { clump: 'tussock', h: 1.0, w: 0.72, tint: '#cbdc9c' });
  t.stone('sp_rock', (s, r) => { boulder(s, r, 0, 0.6, 0, 1.6, 1.2, 1.4, '#7c7a70', 0.7); boulder(s, r, 1.4, 0.2, 0.7, 0.8, 0.6, 0.7, '#8a867a', 0.5); });
  // outcrops lying back with the slope (+x is downhill, towards the road)
  t.stone('sp_crag', (s, r) => { for (let i = 0; i < 11; i++) { const x = r() * 8 - 4; boulder(s, r, x, (3 - x) * 0.45 + r() * 1.1 - 1.2, r() * 9 - 4.5, 1.3 + r() * 1.3, 1.1 + r() * 1.1, 1.4 + r() * 1.2, pick(r, ['#8e8b7e', '#a09b8b', '#7c8068']), 0.95); } });
  t.stone('sp_bigrock', (s, r) => boulder(s, r, 0, 0.7, 0, 1.9, 1.3, 1.35, '#968e7e', 0.15));

  for (let v = 0; v < 2; v++) t.make(`sp_house${v}`, (b) => hmongHouse(b, rng(150 + v), v));
  t.make('sp_stilt', (b) => stiltHouse(b, rng(152)));
  t.make('sp_indigo', (b) => indigo(b, rng(153)));
  t.make('sp_thresh', (b) => threshing(b, rng(154)));
  t.make('sp_dry', (b) => dryingRice(b, rng(155)));
  t.make('sp_shed', pounderShed);
  t.make('sp_beam', pounderBeam);
  t.make('sp_church', stoneChurch);
  for (let v = 0; v < 2; v++) t.make(`sp_villa${v}`, (b) => villa(b, rng(156 + v), v));
  for (let v = 0; v < 3; v++) t.make(`sp_hotel${v}`, (b) => tubeHouse(b, rng(160 + v), { w: [4.6, 5.4, 4][v], floors: [3, 4, 3][v], colour: PASTEL[[0, 4, 2][v]], sign: sg[[3, 4, 1][v]], roof: 'tile', d: 8 }));
  for (let v = 0; v < 2; v++) t.make(`sp_stall${v}`, (b) => brocadeStall(b, sg[v ? 5 : 2], rng(165 + v)));
  t.make('sp_grill', (b) => grill(b, sg[6], rng(167)));
  t.make('sp_eatery', (b) => eatery(b, rng(168)));
  t.make('sp_buffalo', (b) => buffalo(b));
  t.make('sp_buffaloup', (b) => buffalo(b, { graze: false }));
  t.make('sp_pigs', (b) => { const r = rng(173); for (let i = 0; i < 4; i++) pig(b, r() * 4 - 2, r() * 3 - 1.5, r() * 6); for (let i = 0; i < 7; i++) fowl(b, r() * 6 - 3, r() * 4 - 1, r() * 6, 'hen', r); });
  t.make('sp_hut', fieldHutVN);
  t.make('sp_school', (b) => village_school(b, schoolSign, flag));
  t.make('sp_gui', (b) => backBaskets(b, rng(179)));
  t.make('sp_bridge', cableBridge);
  t.make('sp_carved', (b) => carvedRock(b, rng(177)));
  t.make('sp_deck', (b) => {
    b.box(-4.5, -0.25, -3, 4.5, 0, 3, 'wood#a0805a', { bottom: true });
    for (const x of [-4.2, 0, 4.2]) for (const z of [-2.7, 2.7]) b.cyl(x, -12, z, 0.16, 0.16, 12, 'wood#6a5236', { seg: 7 });
    for (const [a, c] of [[V(-4.5, 0, 3), V(4.5, 0, 3)], [V(-4.5, 0, -3), V(-4.5, 0, 3)], [V(4.5, 0, -3), V(4.5, 0, 3)]]) b.railing(a, c, 1.05, 'leaf#a89048', { gap: 0.75, post: 0.1 });
    flagPole(b, flag, 4);
  });
  t.make('sp_summit', (b) => {
    for (const x of [-1.5, 1.5]) b.cyl(x, -0.3, 0, 0.1, 0.1, 3.4, 'wood#6a4a2a', { seg: 8 });
    b.sign(board, 0, 2.55, 0.05, { width: 3.6, back: true, edge: 'wood#4a3220' });
    b.pyramid(3.4, 0, -0.5, 1.6, 1.6, 2.2, { l: 'metal', c: '#d8dce4', metal: 0.85, rough: 0.2 });
  });
  t.make('sp_pylon', (b) => {
    for (const [x, z] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) b.beam(V(x * 2.1, -34, z * 2.1), V(x * 0.35, 34, z * 0.35), 0.45, 'metal#c4c8cc');
    for (let y = 4; y < 32; y += 6) { const k = 1 - (y + 4) / 58; for (const s of [-1, 1]) b.beam(V(-2.4 * k, y, s * 2.4 * k), V(2.4 * k, y + 5, s * 2.4 * k * 0.9), 0.14, 'metal#a8acb2').beam(V(s * 2.4 * k, y, -2.4 * k), V(s * 2.4 * k * 0.9, y + 5, 2.4 * k), 0.14, 'metal#a8acb2'); }
    b.box(-4, 33.6, -0.6, 4, 34.4, 0.6, 'metal#d8dce0', { bottom: true });
  });
  t.make('sp_cabin', (b) => {
    b.beam(V(0, 0, 0), V(0, -1.6, 0), 0.14, 'metal#50555c');
    b.box(-1.3, -3.9, -1.0, 1.3, -1.6, 1.0, 'paint#c8322a', { bottom: true });
    for (const s of [-1, 1]) b.quad(V(-1.15 * s, -3.1, s * 1.02), V(1.15 * s, -3.1, s * 1.02), V(1.15 * s, -2.0, s * 1.02), V(-1.15 * s, -2.0, s * 1.02), 'window');
  });
  // the wet rock face the water comes over: blocky grey granite in ledges, mossed where it can be, curving
  // back into the hill at both ends and at the crest
  parts.sp_rockwall = { geometry: fallsFace(), material: rockMat };
  // (the road cutting is one long sheet from chunk to chunk: its picture is thrown by distance, rockAt)
  const cutMat = kit.own(rockMaterial({ at: true, tile: 7, fine: 1.6, bed: 1.8, moss: 0.35, mossColor: '#3e5420' }));
  const falls = kit.own(fallsTexture());
  const fallsMat = kit.own(new THREE.MeshStandardMaterial({ map: falls, transparent: true, depthWrite: false, roughness: 0.4, emissive: '#8c9cb0', emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  const mist = mistMaterial(0.62);
  kit.own(mist); kit.own(mist.userData.tex);

  const terraced = (f) => (s) => f.mix(s).reduce((sum, [seg, w]) => sum + (seg.id === 'muonghoa' || seg.id === 'tavan' ? w : 0), 0);
  // height of a terraced field at (s, d)
  const fieldY = (f, s, d) => {
    const side = Math.sign(d) || 1, i = spStep(s, Math.abs(d), side, side > 0 ? SP_DOWN : SP_UP);
    return side > 0 ? f.roadY(s) - 0.9 - SP_FALL * i : f.roadY(s) - 0.1 + SP_RISE * i;
  };

  const populate = (f) => {
    const r = f.rnd, weight = terraced(f);
    if (weight(f.s0) > 0.08 || weight(f.s0 + 80) > 0.08) {
      spTerraces(f, weight, paddyMat);
      // bamboo at the road edge, clumps of trees on the valley floor and the far crest
      for (let i = 0; i < 2; i++) { const s = f.s0 + r() * 80; if (weight(s) > 0.7 && f.free(s, 5.5, 2) && r() < 0.6) f.put('sp_bamboo', s, (r() < 0.5 ? -1 : 1) * (5.4 + r() * 1.2), { y: f.roadY(s) - 0.5, rot: r() * TAU, scale: 0.55 + r() * 0.35 }); }
      for (let i = 0; i < 7; i++) { const s = f.s0 + r() * 80, d = 122 + r() * 40; f.put('sp_forest', s, d, { y: f.roadY(s) - 27, rot: r() * TAU, scale: 0.6 + r() * 0.8 }); }
      for (let i = 0; i < 8; i++) { const s = f.s0 + r() * 80, d = r() < 0.5 ? 300 + r() * 80 : -(96 + r() * 110); f.put('sp_forest', s, d, { rot: r() * TAU, scale: 0.8 + r() }); }
    }
    // the road cut along the forest climb: bare jointed rock at the verge, ferns at its foot and on its lip
    {
      let cut = false;
      for (let s = f.s0; s <= f.s0 + f.length; s += 4) if (f.segmentAt(Math.min(s, f.s0 + f.length - 1)).id === 'rung' && spCutHigh(s) > 0.5) cut = true;
      if (cut) {
        const near = spCutting(f, f.s0, f.s0 + f.length, 0.65), far = spCutting(f, f.s0, f.s0 + f.length, 1.8);
        const mesh = new THREE.Mesh(far, cutMat);
        Object.assign(mesh.userData, { near, lod: far });
        mesh.castShadow = mesh.receiveShadow = true;
        f.own(near); f.own(far);
        f.group.add(mesh);
        f.detail.push(mesh);
        // real ferns at the foot and in the joints (scans.js), scrub along the lip
        const heap = (f.group.userData.scree ||= []);
        for (let s = f.s0; s < f.s0 + f.length; s += 1.5) {
          const H = spCutHigh(s);
          if (H < 0.6) continue;
          const face = spCutFace(s), q = s + r() * 1.5;
          f.reserve(s, s + 1.5, -(face + 7), -(face - 0.7));
          if (r() < 0.8) heap.push({ s: q, d: -(face - 0.2 - r() * 0.7), kind: r() < 0.7 ? 'fern' : 'broadleaf', size: 0.55 + r() * 0.6, sink: 0.05 });
          if (r() < 0.45) heap.push({ s: q, d: -(face - 0.3 - r() * 0.8), kind: 'stone', size: 0.8 + r() * r() * 2.2, sink: 0.3, tint: [0.85, 0.9, 0.9] });
          if (r() < 0.55) { const up = 0.7 + r() * Math.max(0, H - 1.1); heap.push({ s: q, d: -(face + up * 0.22 - 0.3), y: f.roadY(q) + up, kind: r() < 0.6 ? 'fern' : 'turf', size: 0.35 + r() * 0.45, sink: 0.08 }); }
          if (r() < 0.6) f.put('sp_bush', q + 0.7, -(face + 0.3 * spCutHigh(q) + 0.5 + r() * 1.2), { y: f.roadY(q) + spCutHigh(q) + 0.1 + r() * 0.6, rot: r() * TAU, scale: 0.35 + r() * 0.55 });
        }
      }
    }
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id;
      if (id === 'thitran' && s % 7 === 3) for (const side of [-1, 1]) {
        const d = side * (f.half + seg.pavement + 6);
        if (!f.free(s, d, 3.5) || r() < 0.22) continue;
        if (r() < 0.16) { f.put(`sp_villa${(r() * 2) | 0}`, s, d + side * 3, { face: 'road', y: f.roadY(s) - 0.2 }); f.reserve(s - 6, s + 6, d - 6, d + 6); } else { f.put(`sp_hotel${(r() * 3) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3.5, s + 3.5, d - 5, d + 5); }
      }
      if (id === 'thitran' && s % 31 === 12) f.put('sp_tree', s, (r() < 0.5 ? -1 : 1) * (18 + r() * 8), { rot: r() * TAU, scale: 0.9 });
      if (id === 'rung' && s % 26 === 11 && (s < 860 || s > 936) && (s < 1390 || s > 1450) && spCutHigh(s) < 0.5) { const d = -(11 + r() * 2); f.put('sp_crag', s, d, { y: f.groundY(s, d + 1) - 1.3, rot: r() * 0.3 - 0.15, scale: 0.55 + r() * 0.3 }); for (let i = 0; i < 4; i++) f.put('sp_bush', s + (i - 1.5) * 2.2, d - 1 - (i % 2), { y: f.groundY(s, d - 1) + 0.2 + r() * 0.6, rot: r() * TAU, scale: 0.8 + r() * 0.6 }); }
      // hamlets of the valley: houses set on the fields beside the road
      if (id === 'tavan' && s % 23 === 9 && r() < 0.8 && weight(s) > 0.9) {
        const side = r() < 0.5 ? -1 : 1, d = side * (13.5 + r() * (r() < 0.6 ? 6 : 26));
        if (f.free(s, d, 6)) {
          const y = fieldY(f, s, d) + 0.05;
          f.put(r() < 0.45 ? 'sp_stilt' : `sp_house${(r() * 2) | 0}`, s, d, { face: 'road', y });
          f.reserve(s - 8, s + 8, d - 6, d + 6);
          f.put('sp_banana', s + 8, d + side * 2, { y: fieldY(f, s + 8, d), rot: r() * TAU });
          f.put('sp_bamboo', s - 9, d + side * 4, { y: fieldY(f, s - 9, d + side * 4), rot: r() * TAU, scale: 0.8 });
        }
      }
    }
  };

  const onField = (f, part, s, d, opts = {}) => f.put(part, s, d, { y: fieldY(f, s, d) + 0.04, ...opts });
  const waterfall = (f, s, d, height, width) => {
    const y = f.roadY(s) - 1;
    f.put('sp_rockwall', s, d + 1, { face: 'road', y, scale: [1, Math.min(1, (height + 1.4) / 18.4), 1] });
    fallVeils(f, fallsMat, s, d, y, width, height);
    // scrub rooted in the joints either side of the water
    for (let i = 0; i < 22; i++) {
      const side = i % 2 ? 1 : -1, x = side * (width * 0.5 + 1.4 + f.rnd() * 7), up = 1 + f.rnd() * (height - 2);
      f.put('sp_bush', s + x, d + 0.1 - up * 0.15 + (Math.abs(x) > 4 ? 1 : 0), { y: y + up, rot: f.rnd() * TAU, scale: 0.3 + f.rnd() * 0.5 });
    }
    const pool = f.add(new THREE.Mesh(f.own(new THREE.CircleGeometry(width * 0.8, 20).rotateX(-Math.PI / 2)), kit.water('#1f3c34')), s, d + 2, { y: y + 0.4 });
    pool.scale.z = 1.4;
    for (let i = -3; i <= 3; i++) {
      f.put('sp_rock', s + i * width * 0.55, d + 3.6 - Math.abs(i) * 0.3, { y: y - 0.3, rot: i * 2.1, scale: 0.45 + 0.1 * (i & 1) });
      if (i) f.put('sp_fern', s + i * width * 0.8, d + 2.6, { y: y - 0.1, rot: i, scale: 0.55 });
    }
    // spray only at the foot, thin
    const spray = cloudBank(f, mist, [-1, 0, 1].map((i) => ({ s: s + i * width * 0.28, d: d + 2.2, y: y + 1.1, w: width * 0.55, h: 1.3 })));
    return { update: (q) => { falls.offset.y = (q.t * 0.55) % 1; spray.update(q); } };
  };

  const events = {
    church(f) {
      f.put('sp_church', f.at + 14, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.4 });
    },
    fair(f) {
      for (let i = 0; i < 7; i++) f.put(`sp_stall${i % 2}`, f.at + i * 4.6, f.half + 4.6, { y: f.roadY(f.at + i * 4.6) + 0.05, rot: f.heading(f.at) - Math.PI / 2 });
    },
    gui(f) { for (let i = 0; i < 4; i++) f.put('sp_gui', f.at + i * 11, (i % 2 ? 1 : -1) * (f.half + 1.6), { y: f.roadY(f.at + i * 11) - 0.12, rot: f.heading(f.at) + i * 1.7 }); },
    reddao(f) {
      f.put('sp_gui', f.at, f.half + 1.7, { y: f.roadY(f.at) - 0.12, rot: f.heading(f.at) });
      for (let i = 0; i < 3; i++) f.put('sp_stall1', f.at + 8 + i * 5, f.half + 2.7, { y: f.roadY(f.at + 8 + i * 5) - 0.24, rot: f.heading(f.at) - Math.PI / 2 });
    },
    grill(f) {
      f.put('sp_grill', f.at, f.half + 2.5, { face: 'road', y: f.roadY(f.at) - 0.05 });
      f.put('sp_grill', f.at + 9, f.half + 2.5, { face: 'road', y: f.roadY(f.at + 9) - 0.05 });
      const smoke = cloudBank(f, mist, [0, 1, 2, 3].map((i) => ({ s: f.at + 4, d: f.half + 2.6, y: f.roadY(f.at) + 1.8 + i * 1.1, w: 1.6 + i * 0.8, h: 1.2 + i * 0.6 })));
      return { update: smoke.update };
    },
    villas(f) { for (const [ds, side, v] of [[0, -1, 0], [30, 1, 1]]) { f.put(`sp_villa${v}`, f.at + ds, side * (f.half + 13), { face: 'road', y: f.roadY(f.at + ds) - 0.3 }); f.put('sp_tree', f.at + ds + 9, side * (f.half + 9), { rot: ds, scale: 0.8 }); } },
    silverfall(f) { return waterfall(f, f.at + 48, -16, 17, 4.6); },
    creekfall(f) { return waterfall(f, f.at + 36, -14, 10, 3); },
    mossrocks(f) {
      for (let i = 0; i < 9; i++) { const s = f.at + i * 8, d = (i % 2 ? 1 : -1) * (f.half + 2.4 + f.rnd() * 2); f.put('sp_rock', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.7 + f.rnd() * 0.6 }); f.put('sp_fern', s + 3, -d * 1.2, { y: f.groundY(s + 3, -d * 1.2) - 0.3, scale: 0.8 + f.rnd() * 0.4 }); }
    },
    ferns(f) { for (let i = 0; i < 16; i++) { const s = f.at + i * 5, d = (i % 2 ? 1 : -1) * (f.half + 2 + f.rnd() * 6); f.put('sp_fern', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.5 + f.rnd() * 0.35 }); } },
    viewdeck(f) { f.put('sp_deck', f.at, f.half + 5, { y: f.roadY(f.at) - 0.1, rot: f.heading(f.at) - Math.PI / 2 }); f.reserve(f.at - 8, f.at + 8, 3, 12); },
    harvest(f) {
      for (const [ds, d] of [[0, 10.5], [16, 13], [30, -11], [46, 16], [58, -12.5]]) onField(f, 'sp_thresh', f.at + ds, d, { rot: ds * 0.7 });
      // reapers further down the slope, bent over the crop in conical hats
      for (let i = 0; i < 9; i++) { const d = (i % 4 === 0 ? -1 : 1) * (18 + f.rnd() * 14), s = f.at + 4 + i * 6.5; f.build((b) => person(b, { pose: 'bend', top: i % 3 ? '#34508c' : '#8c3c64', hat: i % 2 ? 'non' : 'scarf', helmet: '#14182c' }), s, d, { y: fieldY(f, s, d) - 0.08, rot: f.rnd() * 6 }); }
    },
    buffaloes(f) { [[0, 11, 'sp_buffalo'], [11, 16, 'sp_buffaloup'], [19, 10.5, 'sp_buffalo'], [34, -10.5, 'sp_buffaloup'], [48, 14, 'sp_buffalo']].forEach(([ds, d, p], i) => onField(f, p, f.at + ds, d, { rot: f.heading(f.at) + i * 1.9 })); },
    buffaloes2(f) { [[0, 11, 'sp_buffaloup'], [13, 14, 'sp_buffalo'], [26, 10, 'sp_buffaloup']].forEach(([ds, d, p], i) => f.put(p, f.at + ds, d, { y: f.groundY(f.at + ds, d) - 0.1, rot: f.heading(f.at) + 0.2 * i })); },
    ricedry(f) { for (let i = 0; i < 5; i++) f.put('sp_dry', f.at + i * 7.5, -(f.half + 1.1), { y: f.roadY(f.at + i * 7.5) - 0.2, rot: f.heading(f.at) }); },
    fieldhut(f) { for (const [ds, d] of [[0, 12], [30, -18], [62, 24]]) onField(f, 'sp_hut', f.at + ds, d, { face: 'road' }); },
    hamlet(f) {
      for (const [ds, d, p] of [[0, 14, 'sp_house0'], [17, -15, 'sp_stilt'], [34, 15, 'sp_stilt'], [52, -13.5, 'sp_house1']]) { onField(f, p, f.at + ds, d, { face: 'road' }); onField(f, 'sp_banana', f.at + ds + 8, d * 1.1, { rot: ds }); }
      f.reserve(f.at - 8, f.at + 60, -22, -8); f.reserve(f.at - 8, f.at + 60, 8, 22);
    },
    indigo(f) { f.put('sp_indigo', f.at, f.half + 5, { y: f.roadY(f.at) - 0.6, rot: f.heading(f.at) - Math.PI / 2 }); onField(f, 'sp_house1', f.at + 12, 15, { face: 'road' }); f.put('sp_indigo', f.at + 20, f.half + 5.2, { y: f.roadY(f.at + 20) - 0.6, rot: f.heading(f.at) - Math.PI / 2 }); },
    pigs(f) { onField(f, 'sp_pigs', f.at, 10.5, {}); onField(f, 'sp_pigs', f.at + 14, -10, { rot: 2 }); onField(f, 'sp_house0', f.at + 26, -15, { face: 'road' }); },
    school(f) { const s = f.at + 14; f.put('sp_school', s, f.half + 14, { face: 'road', y: f.roadY(s) - 0.12 }); f.reserve(s - 14, s + 14, f.half + 4, f.half + 24); },
    pounder(f) {
      onField(f, 'sp_shed', f.at, 10.4, { face: 'road' });
      const y = fieldY(f, f.at, 10.4) + 0.85;
      const beam = mover(f, parts.sp_beam, f.at, 10.4, y, 0);
      beam.rotation.order = 'YXZ'; beam.rotation.y = f.facing(f.at, 1);
      return { update: ({ t: now }) => { const u = (now % 4) / 4; beam.rotation.z = u < 0.8 ? -0.16 * (u / 0.8) : -0.16 * (1 - (u - 0.8) / 0.2); } };
    },
    streambridge(f) {
      const s = f.at + 16;
      f.put('sp_bridge', s, SP_STREAM(s) - 13, { y: f.roadY(s) - 8.2, rot: f.heading(s) });
    },
    rockfield(f) {
      for (let i = 0; i < 8; i++) {
        const s = f.at + i * 9 + f.rnd() * 4, d = 10 + f.rnd() * 8, y = f.groundY(s, d) - 0.2, rot = f.rnd() * 6;
        f.put('sp_bigrock', s, d, { y, rot, scale: 0.8 + f.rnd() * 0.5 });
        if (i % 2 === 0) f.put('sp_carved', s, d, { y, rot, scale: 0.9 });
      }
    },
    cablecar(f) {
      const posts = [[0, -55, -4], [190, -130, 34], [420, -235, 96]].map(([ds, d, h]) => ({ s: f.at + ds, d, y: f.roadY(f.at) + h }));
      posts.forEach((p) => f.put('sp_pylon', p.s, p.d, { y: p.y - 34, scale: 1 }));
      for (let i = 0; i < posts.length - 1; i++) for (const off of [-3.4, 3.4]) f.cable([posts[i].s, posts[i].d + off, posts[i].y], [posts[i + 1].s, posts[i + 1].d + off, posts[i + 1].y], { sag: 7, radius: 0.09, color: '#3a3e44', parts: 14 });
      const cars = [0, 1, 2, 3, 4, 5].map((i) => mover(f, parts.sp_cabin, f.at, -55, 0, 0));
      return {
        update: ({ t: now }) => cars.forEach((m, i) => {
          const u = ((now * 0.028 + i / 6) % 1) * 2, a = posts[u | 0], c = posts[(u | 0) + 1], k = u % 1, side = i % 2 ? 3.4 : -3.4;
          const s = lerp(a.s, c.s, k);
          m.position.set(f.roadX(a.s) + lerp(a.d, c.d, k) + side + lerp(0, f.roadX(c.s) - f.roadX(a.s), k), lerp(a.y, c.y, k) - 28 * k * (1 - k), -(s - f.zero));
          m.rotation.y = f.heading(s) + 0.4;
        }),
      };
    },
    summit(f) { f.put('sp_summit', f.at, f.half + 4.4, { face: 'driver', y: f.roadY(f.at) - 0.15 }); f.put('sp_deck', f.at + 22, f.half + 5, { y: f.roadY(f.at + 22) - 0.1, rot: f.heading(f.at) - Math.PI / 2 }); },
    cloudsea(f) {
      // a sea of cloud lying in the valley below the road
      const r = rng(178), puffs = [];
      for (let i = 0; i < 70; i++) { const s = 1500 + r() * 3600; puffs.push({ s, d: 110 + r() * r() * 230, y: f.roadY(s) - 25 + r() * 8, w: 55 + r() * 90, h: 9 + r() * 12 }); }
      for (let i = 0; i < 16; i++) { const s = 800 + r() * 800; puffs.push({ s, d: 45 + r() * 90, y: f.roadY(s) - 8 + r() * 10, w: 30 + r() * 30, h: 8 + r() * 8 }); }
      for (let i = 0; i < 14; i++) { const s = 4200 + r() * 1300; puffs.push({ s, d: -(90 + r() * 180), y: f.roadY(s) + 20 + r() * 40, w: 50 + r() * 60, h: 12 + r() * 14 }); }
      return { update: cloudBank(f, mist, puffs).update };
    },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the Hoàng Liên Sơn: ridge behind ridge, the highest peak ahead to the left
      const fan = (th) => 1 + 0.85 * Math.exp(-((b.angle(th, -118 * b.DEG) / 0.32) ** 2));
      // (the near ridge stands low enough for its whole crest to be seen: with only slivers of sky between
      // tall crowns at the top of the view, mist left pale ragged holes hanging there)
      b.range({ r0: 720, r1: 1150, na: 900, nr: 36, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (32 + 122 * b.ridged(x / 380, z / 380)) },
        { rock: '#4a5448', veg: '#31512c', vegLine: 900, vegAmt: 1, haze: 0.34, bump: 0.95, mist: 0.9, trees: 0.2 }, -20);
      b.range({ r0: 1250, r1: 1900, na: 900, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * fan(th) * (110 + 270 * b.ridged(x / 620 + 3, z / 620)) },
        { rock: '#515a66', veg: '#31503c', vegLine: 420, vegAmt: 0.9, streak: 0.35, haze: 0.52, bump: 0.9, mist: 0.8 }, -28);
      b.range({ r0: 2250, r1: 2900, na: 720, nr: 20, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.45) * fan(th) * (180 + 300 * b.ridged(x / 800 + 9, z / 800)) },
        { rock: '#5a6478', veg: '#3c5050', vegLine: 300, vegAmt: 0.6, haze: 0.72, bump: 0.6 }, -34);
    },
  };
}
// thatched watch hut on short stilts
function fieldHutVN(b) {
  for (const [x, z] of [[-1.1, -0.9], [1.1, -0.9], [-1.1, 0.9], [1.1, 0.9]]) b.cyl(x, -1, z, 0.07, 0.06, 3.0, 'wood#8a7050', { seg: 6 });
  b.box(-1.25, 0.55, -1.05, 1.25, 0.66, 1.05, 'wood#9a7c58', { bottom: true });
  b.hip(0, 2.0, 0, 2.3, 1.9, 0.85, 'thatch', { over: 0.45 });
}

const SP_GROUND = { verge: ['soil', [0.9, 0.86, 0.66]], land: ['meadow', [0.72, 1.0, 0.45]], shore: ['soil', [0.7, 0.6, 0.45]], rock: { above: 40, tint: [0.62, 0.66, 0.55] } };

const SAPA = {
  id: 'vn-sapa',
  country: 'Việt Nam', name: 'Sa Pa', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Ruộng bậc thang vàng Mường Hoa, bản H’Mông và biển mây dưới đỉnh Fansipan',
  kind: ['mountain', 'countryside', 'village'],
  season: 'autumn',
  road: { lanes: 2, laneWidth: 2.75, shoulder: 0.3, surface: 'asphalt', bend: 1.2, height: SP_Y, markings: { centre: 'dashed-yellow', edge: 'white' } },
  times: { dawn: 4, day: 3, sunset: 3, night: 1 },
  weather: { clear: 4, overcast: 3, rain: 1, storm: 0, snow: 0, fog: 3, drizzle: 2, spring: 2.5 },
  air: { tint: '#c4d0d8', mix: 0.2, near: 200, far: 1700 },
  life: [],
  traffic: {
    density: 0.25,
    mix: { scooter: 6, moto: 4, minivan: 1.4, pickup: 0.8, boxtruck: 0.4, bus: 0.3 },
    local: [],
  },
  people: { density: 0.45, dress: ['trang phục H’Mông đen chàm', 'khăn đỏ Dao Đỏ', 'nón lá', 'áo ấm', 'gùi sau lưng'], activities: ['gặt lúa', 'đập lúa', 'gùi hàng', 'nhuộm chàm', 'nướng ngô', 'chăn trâu', 'bán thổ cẩm'] },
  signs: { style: 'vienna', lang: 'vi', name: 'SA PA', alt: 'Lào Cai' },
  authentic: {
    church: 'Nhà thờ đá Sa Pa giữa trung tâm thị trấn',
    fair: 'Chợ phiên vùng cao bày thổ cẩm',
    gui: 'Phụ nữ H’Mông gùi hàng đi bộ ven đường',
    grill: 'Hàng ngô, khoai nướng than trong tiết se lạnh Sa Pa',
    villas: 'Biệt thự kiểu Pháp còn lại từ khu nghỉ mát đầu thế kỷ 20',
    silverfall: 'Thác Bạc trên đường Ô Quy Hồ',
    creekfall: 'Suối thác trong rừng Hoàng Liên',
    mossrocks: 'Đá phủ rêu và dương xỉ thân gỗ của rừng ẩm Hoàng Liên',
    ferns: 'Rừng dương xỉ thân gỗ',
    viewdeck: 'Điểm dừng ngắm thung lũng Mường Hoa, lan can tre',
    harvest: 'Mùa gặt tháng 9: gặt và đập lúa vào máng gỗ',
    buffaloes: 'Trâu thả trên ruộng sau gặt',
    buffaloes2: 'Trâu về bản lúc cuối ngày',
    ricedry: 'Phơi thóc trên bạt ven đường',
    fieldhut: 'Lán canh ruộng mái lá',
    reddao: 'Phụ nữ Dao Đỏ với khăn đội đầu đỏ',
    hamlet: 'Nhà gỗ người H’Mông và nhà sàn người Giáy ở Tả Van',
    indigo: 'Nhuộm chàm và phơi vải lanh',
    pigs: 'Lợn bản và gà thả quanh nhà',
    school: 'Trẻ em đi học về trong trang phục truyền thống',
    pounder: 'Cối giã gạo dùng sức nước của đồng bào vùng cao',
    streambridge: 'Cầu treo bắc qua suối Mường Hoa (Cầu Mây)',
    rockfield: 'Bãi đá cổ Sa Pa với những tảng đá khắc vạch',
    cablecar: 'Cáp treo lên đỉnh Fansipan',
    summit: 'Cột mốc Fansipan 3.143 m, nóc nhà Đông Dương',
    cloudsea: 'Biển mây đặc trưng trong thung lũng Sa Pa',
    birds: 'Chim én lượn trên ruộng bậc thang',
  },
  route: {
    length: 5600, limit: 35,
    zones: [{ from: 0, limit: 30 }, { from: 800, limit: 35 }],
    blend: 90,
    segments: [
      { at: 0, id: 'thitran', name: 'Thị trấn trong sương', terrain: sides(spTownL, spTownR), ground: { ...SP_GROUND, pave: ['paving', [0.82, 0.8, 0.76]] }, pavement: 3, verge: 0.6,
        plants: [
          { kind: 'sp_samu', per100: 7, d: [20, 70], scale: [0.8, 1.2] },
          { kind: 'sp_tree', per100: 7, d: [22, 90], scale: [0.8, 1.2] },
          { kind: 'sp_forest', per100: 12, d: [60, 200], scale: [0.8, 1.5] },
        ] },
      { at: 760, id: 'rung', name: 'Rừng Hoàng Liên', terrain: sides(gorge(spForestL, [[910, 21], [1428, 18]]), spForestR), ground: { ...SP_GROUND, land: ['soil', [0.55, 0.66, 0.36]], rock: { above: 14, tint: [0.5, 0.58, 0.42] } }, verge: 0.8,
        plants: [
          { kind: 'sp_samu', per100: 18, d: [6, 60], scale: [0.6, 1.25] },
          { kind: 'sp_tree', per100: 14, d: [7, 60], scale: [0.7, 1.2] },
          { kind: 'sp_bamboo', per100: 6, d: [5.5, 24], scale: [0.6, 1.0] },
          { kind: 'sp_bush', per100: 40, d: [3.8, 20], scale: [0.6, 1.4] },
          { kind: 'sp_forest', per100: 26, d: [28, 190], scale: [0.7, 1.4] },
          { kind: 'fern', per100: 40, d: [3.6, 9], h: [0.4, 0.9] },
        ] },
      { at: 1600, id: 'muonghoa', name: 'Ruộng bậc thang Mường Hoa', terrain: sides(spLeft, spRight), ground: SP_GROUND, verge: 1,
        plants: [
          { kind: 'sp_reed', per100: 34, d: [4.4, 6.8], scale: [0.5, 0.9] },
          { kind: 'sp_bush', per100: 8, d: [4.6, 6.4], scale: [0.5, 0.9] },
        ] },
      { at: 3100, id: 'tavan', name: 'Bản Tả Van', terrain: sides(spLeft, spRight), ground: SP_GROUND, verge: 1,
        plants: [
          { kind: 'sp_reed', per100: 26, d: [4.4, 6.8], scale: [0.5, 0.9] },
          { kind: 'sp_banana', per100: 4, d: [5.4, 8], scale: [0.6, 0.9] },
        ] },
      { at: 4200, id: 'suoi', name: 'Suối Mường Hoa', terrain: sides(spForestL, spStreamR), ground: { ...SP_GROUND, shore: ['soil', [0.6, 0.56, 0.45]] }, verge: 0.8,
        plants: [
          { kind: 'sp_bamboo', per100: 10, d: [6, 20], scale: [0.6, 1.1] },
          { kind: 'sp_tree', per100: 8, d: [45, 100], scale: [0.7, 1.2] },
          { kind: 'sp_samu', per100: 10, d: [46, 110], scale: [0.7, 1.2] },
          { kind: 'sp_rock', per100: 22, d: [22, 41], scale: [0.6, 1.6] },
          { kind: 'sp_bush', per100: 30, d: [4.5, 24], scale: [0.6, 1.3] },
          { kind: 'sp_forest', per100: 24, d: [60, 190], scale: [0.7, 1.4] },
          { kind: 'sp_reed', per100: 40, d: [8, 30], scale: [0.7, 1.2] },
        ] },
      { at: 4850, id: 'deo', name: 'Đỉnh đèo nhìn Fansipan', terrain: sides(spTownL, spForestR), ground: { ...SP_GROUND, rock: { above: 16, tint: [0.6, 0.64, 0.55] } }, verge: 1,
        plants: [
          { kind: 'sp_samu', per100: 6, d: [10, 70], scale: [0.6, 1.1] },
          { kind: 'sp_bush', per100: 30, d: [4.5, 16], scale: [0.6, 1.3] },
          { kind: 'sp_rock', per100: 8, d: [5, 14], scale: [0.6, 1.2] },
          { kind: 'sp_forest', per100: 24, d: [22, 180], scale: [0.6, 1.2] },
          { kind: 'sp_reed', per100: 50, d: [4, 14], scale: [0.6, 1.1] },
        ] },
    ],
    events: [
      { at: 110, span: 30, kind: 'church', name: 'Nhà thờ đá Sa Pa', lead: 900, clear: [-44, -8] },
      { at: 260, span: 30, kind: 'fair', name: 'Chợ phiên vùng cao', clear: [4, 11] },
      { at: 420, span: 40, kind: 'gui', name: 'Gùi hàng xuống chợ' },
      { at: 560, span: 10, kind: 'grill', name: 'Ngô khoai nướng', clear: [4, 8] },
      { at: 670, span: 30, kind: 'villas', name: 'Biệt thự Pháp', clear: [[-26, -7], [7, 26]] },
      { at: 862, span: 58, kind: 'silverfall', name: 'Thác Bạc', lead: 800, clear: [-27, -5] },
      { at: 1080, span: 70, kind: 'mossrocks', name: 'Đá rêu trong rừng' },
      { at: 1250, span: 80, kind: 'ferns', name: 'Dương xỉ thân gỗ' },
      { at: 1392, span: 46, kind: 'creekfall', name: 'Suối trong rừng', clear: [-25, -5] },
      { at: 1680, span: 10, kind: 'viewdeck', name: 'Ngắm thung lũng Mường Hoa', clear: [3, 12] },
      { at: 1850, span: 60, kind: 'harvest', name: 'Mùa gặt' },
      { at: 2060, span: 50, kind: 'buffaloes', name: 'Trâu trên ruộng' },
      { at: 2220, span: 36, kind: 'ricedry', name: 'Phơi thóc ven đường' },
      { at: 2420, span: 62, kind: 'fieldhut', name: 'Lán canh lúa' },
      { at: 2600, span: 60, kind: 'harvest', name: 'Đập lúa' },
      { at: 2800, kind: 'birds', name: 'Đàn én trên ruộng', params: { d: 30, count: 18, height: 6, color: '#1c2028', size: 0.5 } },
      { at: 2960, span: 30, kind: 'reddao', name: 'Người Dao Đỏ' },
      { at: 3180, span: 60, kind: 'hamlet', name: 'Bản Tả Van' },
      { at: 3390, span: 22, kind: 'indigo', name: 'Nhuộm chàm' },
      { at: 3580, span: 30, kind: 'pigs', name: 'Lợn bản' },
      { at: 3760, span: 30, kind: 'school', name: 'Tan học' },
      { at: 3940, span: 60, kind: 'hamlet', name: 'Nhà sàn người Giáy' },
      { at: 4090, kind: 'pounder', name: 'Cối nước giã gạo' },
      { at: 4280, span: 30, kind: 'streambridge', name: 'Cầu Mây', clear: [10, 46] },
      { at: 4500, span: 70, kind: 'rockfield', name: 'Bãi đá cổ', clear: [8, 20] },
      { at: 4720, span: 50, kind: 'buffaloes2', name: 'Trâu về chuồng' },
      { at: 4920, span: 200, kind: 'cablecar', name: 'Cáp treo Fansipan', lead: 1100, trail: 300 },
      { at: 5160, span: 20, kind: 'grill', name: 'Quán nướng đỉnh đèo', clear: [4, 8] },
      { at: 5330, span: 30, kind: 'summit', name: 'Nóc nhà Đông Dương', clear: [3, 12] },
      { at: 5540, kind: 'cloudsea', name: 'Biển mây', lead: 5700, trail: 200 },
    ],
  },
  init: spInit,
};

/* =====================================================================================
   ĐÀ NẴNG: the long sand of Mỹ Khê with its woven basket boats, the white Lady Buddha on
   Sơn Trà, the golden Dragon Bridge over the Hàn river and the city streets. Summer.
   ===================================================================================== */
const DN_H = (s) => 4.4 + 0.2 * Math.sin(s / 190) + 6.6 * smooth(2450, 2760, s) * (1 - smooth(3360, 3660, s));
const DN_BRIDGE = [2700, 3340];
// sea and beach on the right of the coast road
const dnBeach = (s, a, ry) => {
  if (a < 17) return ry - 0.3;
  const shore = 50 + 5 * noise(s / 90, 3.1) + 2.5 * Math.sin(s / 31);
  if (a < shore - 16) return lerp(ry - 0.6, 1.9, smooth(17, shore - 16, a));
  return Math.max(-7, 1.9 - (a - (shore - 16)) / 16 * 2.0);
};
// low dunes and then the flat city inland
const dnCity = (s, a, ry) => ry - 0.3 + 0.4 * noise(s / 40, a / 30) * smooth(12, 30, a);
// the Sơn Trà side: the shore runs out to a wooded peninsula
const dnSonTra = (s, a, ry) => {
  if (a < 17) return ry - 0.3;
  if (a < 70) return lerp(ry - 0.6, -2, smooth(20, 70, a));
  if (a < 190) return -4;
  return -4 + smooth(190, 250, a) * 20 + smooth(225, 380, a) * (60 + 50 * ridged(s / 160, a / 120));
};
// open water of the Hàn
const dnRiver = (s, a, ry) => (a < 9 ? ry - 7 : -6);
// the western bank: quay, then the river beyond
const dnQuay = (s, a, ry) => (a < 24 ? ry - 0.3 : a < 26 ? -3 : a < 330 ? -5 : ry - 0.5);

// woven bamboo basket boat, the thúng chai of the central coast
function thung(b, rnd, { upside = false } = {}) {
  const tar = pick(rnd, ['thatch#5c4a34', 'thatch#4a3a2a', 'thatch#6e5a40', 'thatch#3c4a52']);
  if (upside) {
    b.lathe(0, 0, 0, [[1.08, 0], [1.02, 0.3], [0.7, 0.55], [0.02, 0.66]], tar, { seg: 20 });
    b.mesh(new THREE.TorusGeometry(1.07, 0.07, 5, 22).rotateX(Math.PI / 2), 'wood#8a6c48', new THREE.Matrix4().makeTranslation(0, 0.05, 0));
    return;
  }
  b.lathe(0, 0, 0, [[0.02, 0], [0.72, 0.06], [1.02, 0.34], [1.1, 0.62]], tar, { seg: 20 });
  b.lathe(0, 0.03, 0, [[1.05, 0.58], [0.95, 0.32], [0.68, 0.1], [0.02, 0.06]], 'thatch#a8905c', { seg: 20 });
  b.mesh(new THREE.TorusGeometry(1.08, 0.075, 5, 22).rotateX(Math.PI / 2), 'wood#9a7a50', new THREE.Matrix4().makeTranslation(0, 0.62, 0));
  b.beam(V(-0.95, 0.5, 0.2), V(0.95, 0.56, 0.2), 0.14, 'wood#8a6c48');
  b.beam(V(-1.3, 0.75, -0.3), V(1.2, 0.66, 0.5), 0.05, 'wood#a9885a');
  for (let i = 0; i < 7; i++) blob(b, range(rnd, -0.5, 0.5), 0.2, range(rnd, -0.6, 0.1), 0.24, 0.1, 0.2, i % 3 ? 'fabric#2c6a62' : 'fabric#c8b87c');
}
// the blue-and-red fishing launch drawn up at the river mouth
function bluBoat(b, flag, rnd) {
  b.hull(0, 0.1, 0, 11, 3.2, 1.1, 'paint#1d6aa8', { sheer: 1.0, rim: 'paint#c23a24', stern: 0.5, seg: 12, deck: 'paint#8c2a20' });
  b.box(-4, 1.0, -1.05, -1.4, 2.7, 1.05, 'paint#3c90b8').gable(-2.7, 2.7, 0, 2.9, 2.4, 0.35, 'paint#c8d8e0', { over: 0.15, ridge: false });
  for (const s of [-1, 1]) b.quad(V(s > 0 ? -3.6 : -1.8, 1.7, s * 1.07), V(s > 0 ? -1.8 : -3.6, 1.7, s * 1.07), V(s > 0 ? -1.8 : -3.6, 2.35, s * 1.07), V(s > 0 ? -3.6 : -1.8, 2.35, s * 1.07), 'window');
  b.beam(V(0, 1, 0), V(0, 4.4, 0), 0.09, 'wood#8a6a44').beam(V(3.6, 1, 0), V(3.8, 3.4, 0), 0.07, 'wood#8a6a44');
  b.sign(flag, 0.6, 4.0, 0, { width: 1.0, back: false }).sign(flag, 0.6, 4.0, 0, { width: 1.0, back: false, ry: Math.PI });
  if (rnd() < 0.6) person(b, { x: 2.2, y: 1.0, ry: rnd() * 6, pose: 'squat', top: pick(rnd, SHIRTS), hat: 'non', skin: SKIN[3] });
}
function parasol(b, rnd) {
  const c = pick(rnd, ['#1f7ab8', '#e8482c', '#f0b020', '#2c9c7c']);
  b.beam(V(0, -0.3, 0), V(0, 2.35, 0), 0.06, 'metal#d8d8d4');
  const n = 10, R = 1.55;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, c2 = ((i + 1) / n) * TAU;
    b.tri(V(0, 2.6, 0), V(Math.cos(c2) * R, 2.05, Math.sin(c2) * R), V(Math.cos(a) * R, 2.05, Math.sin(a) * R), i % 2 ? `fabric${c}` : 'fabric#f4f0e4');
    b.tri(V(0, 2.55, 0), V(Math.cos(a) * R, 2.04, Math.sin(a) * R), V(Math.cos(c2) * R, 2.04, Math.sin(c2) * R), i % 2 ? `fabric${c}` : 'fabric#e4e0d4');
  }
  for (const x of [-0.95, 0.95]) {
    b.box(x - 0.34, 0.28, -0.7, x + 0.34, 0.36, 0.75, 'wood#a8845a', { bottom: true });
    b.quad(V(x - 0.34, 0.36, -0.7), V(x - 0.34, 0.85, -1.15), V(x + 0.34, 0.85, -1.15), V(x + 0.34, 0.36, -0.7), 'fabric#f4f0e4', { double: true });
    for (const z of [-0.55, 0.6]) b.box(x - 0.3, 0, z - 0.04, x + 0.3, 0.28, z + 0.04, 'wood#7a5a38');
  }
}
function lifeguard(b, flag) {
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) b.beam(V(x * 1.25, -0.6, z * 1.25), V(x, 2.8, z), 0.12, 'wood#e8e4d8');
  b.box(-1.4, 2.7, -1.4, 1.4, 2.9, 1.4, 'wood#d8d0bc', { bottom: true });
  for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) b.beam(V(x, 2.9, z), V(x, 5.0, z), 0.08, 'wood#e8e4d8');
  b.pyramid(0, 5.0, 0, 3.4, 3.4, 0.9, 'fabric#d8281c');
  for (const [a, c] of [[V(-1.3, 2.9, 1.3), V(1.3, 2.9, 1.3)], [V(-1.3, 2.9, -1.3), V(-1.3, 2.9, 1.3)], [V(1.3, 2.9, -1.3), V(1.3, 2.9, 1.3)]]) b.railing(a, c, 0.9, 'wood#e8e4d8', { gap: 0.55, post: 0.06 });
  flagPole(b, flag, 7);
  for (let i = 0; i < 7; i++) b.box(-0.45, -0.1 + i * 0.42, 1.5 + (6 - i) * 0.2, 0.45, -0.04 + i * 0.42, 1.65 + (6 - i) * 0.2, 'wood#d8d0bc', { bottom: true });
}
// fishermen heaving a beach net in from the surf, the old way of the villages here
function netPull(b, rnd) {
  // the long hauling rope and the net heaped where the boat crew left it, with their baskets
  b.beam(V(0.2, 0.1, -5.4), V(0.1, 0.09, 7.4), 0.07, 'fabric#8a7a58').beam(V(0.1, 0.09, 7.4), V(0.4, -0.1, 13), 0.07, 'fabric#8a7a58');
  for (let i = 0; i < 40; i++) blob(b, 1.4 + rnd() * 2.4, 0.08 + rnd() * 0.16, -6.4 + rnd() * 3, 0.5, 0.16, 0.45, i % 3 ? 'fabric#4c6c5c' : 'fabric#8a9a7c');
  for (let i = 0; i < 22; i++) blob(b, 1.2 + rnd() * 2.8, 0.22, -6.6 + rnd() * 3.4, 0.08, 0.08, 0.08, 'paint#e86a24', dot);
  for (let i = 0; i < 4; i++) b.lathe(2.2 - i * 0.7, 0, -8 - (i % 2) * 0.6, [[0.3, 0], [0.44, 0.34], [0.47, 0.4]], 'thatch#a8884c', { seg: 12 });
}
function volleyball(b, rnd) {
  for (const x of [-4.5, 4.5]) b.cyl(x, -0.3, 0, 0.07, 0.07, 2.9, 'metal#e8e8e4', { seg: 8 });
  for (let i = 0; i <= 4; i++) b.beam(V(-4.5, 1.6 + i * 0.22, 0), V(4.5, 1.6 + i * 0.22, 0), 0.02, 'paint#222');
  for (let i = 0; i <= 26; i++) b.beam(V(-4.5 + i * 0.346, 1.6, 0), V(-4.5 + i * 0.346, 2.48, 0), 0.012, 'paint#222');
  b.beam(V(-4.5, 2.5, 0), V(4.5, 2.5, 0), 0.06, 'paint#f4f4f0');
  for (const z of [-5, 5]) b.box(-4.5, -0.1, z - 0.04, 4.5, 0.03, z + 0.04, 'paint#2c6cc0');
  for (const x of [-4.5, 4.5]) b.box(x - 0.04, -0.1, -5, x + 0.04, 0.03, 5, 'paint#2c6cc0');
  blob(b, 1.8, 0.14, 2.6, 0.13, 0.13, 0.13, 'paint#f4e060');
}
// a beachfront hotel: bands of glass and balconies, a crown on top (generic, no brands)
function hotelTower(b, rnd, { w = 22, d = 16, floors = 20, tone = '#e8e4da', glass = true } = {}) {
  const fh = 3.3, H = 6 + floors * fh;
  b.box(-w / 2 - 3, -1, -d / 2 - 2, w / 2 + 3, 6, d / 2 + 3, 'stone#cfc8ba');
  b.quad(V(-w / 2 - 2, 0.4, d / 2 + 3.05), V(w / 2 + 2, 0.4, d / 2 + 3.05), V(w / 2 + 2, 4.6, d / 2 + 3.05), V(-w / 2 - 2, 4.6, d / 2 + 3.05), 'window');
  b.box(-w / 2, 6, -d / 2, w / 2, H, d / 2, `plaster${tone}`);
  for (let i = 0; i < floors; i++) {
    const y = 6 + i * fh;
    b.quad(V(-w / 2 + 0.7, y + 0.5, d / 2 + 0.04), V(w / 2 - 0.7, y + 0.5, d / 2 + 0.04), V(w / 2 - 0.7, y + 2.9, d / 2 + 0.04), V(-w / 2 + 0.7, y + 2.9, d / 2 + 0.04), 'window');
    for (const s of [-1, 1]) b.quad(V(s * (w / 2 + 0.04), y + 0.7, s * (d / 2 - 1)), V(s * (w / 2 + 0.04), y + 0.7, -s * (d / 2 - 1)), V(s * (w / 2 + 0.04), y + 2.7, -s * (d / 2 - 1)), V(s * (w / 2 + 0.04), y + 2.7, s * (d / 2 - 1)), 'window');
    b.box(-w / 2 - 0.2, y - 0.16, d / 2, w / 2 + 0.2, y + 0.06, d / 2 + 1.1, 'paint#f0ece2');
    if (glass) b.box(-w / 2, y + 0.06, d / 2 + 1.0, w / 2, y + 0.95, d / 2 + 1.06, 'glass#8cc0d0');
    else b.box(-w / 2, y + 0.8, d / 2 + 1.0, w / 2, y + 0.95, d / 2 + 1.08, 'metal#c8ccd0');
  }
  for (let x = -w / 2 + 0.3; x <= w / 2; x += w / 4 - 0.15) b.box(x - 0.22, 6, d / 2 - 0.1, x + 0.22, H, d / 2 + 0.5, 'paint#f4f0e6');
  b.box(-w / 2 - 0.5, H, -d / 2 - 0.5, w / 2 + 0.5, H + 0.6, d / 2 + 1.2, 'paint#f4f0e6', { bottom: true });
  b.box(-w / 4, H + 0.6, -d / 4, w / 4, H + 3.6, d / 4, `plaster${tone}`);
  if (rnd() < 0.5) b.pyramid(0, H + 3.6, 0, w / 2 + 1, d / 2 + 1, 2.4, 'metal#5a8c9c');
  else for (const x of [-w / 4, w / 4]) b.beam(V(x, H + 3.6, 0), V(x, H + 7, 0), 0.18, 'metal#c8ccd0');
  b.box(-w / 2 + 1, H + 3.62, d / 4 + 0.02, w / 2 - 1, H + 3.66, d / 4 + 0.06, { l: 'paint', c: '#ffd890', glow: 1.4 });
}
// open-fronted seafood house by the beach
function seafood(b, sign, rnd) {
  const w = 11;
  b.box(-w / 2, -0.6, -4, w / 2, 0.15, 4, 'paving#c8bca4');
  for (let i = 0; i <= 4; i++) for (const z of [-3.8, 3.4]) b.cyl(-w / 2 + 0.2 + i * (w - 0.4) / 4, 0.15, z, 0.1, 0.1, 3.3, 'wood#6a4a2e', { seg: 8 });
  b.hip(0, 3.45, -0.2, w, 8, 2.0, 'metal#2c6c9c', { over: 0.7, sag: 0.08 });
  b.sign(sign, 0, 3.15, 3.7, { width: 5.4, back: true, edge: 'metal#24303a' });
  for (let i = 0; i < 4; i++) {
    const x = -3.9 + i * 2.6, z = i % 2 ? -0.6 : 0.9;
    b.cyl(x, 0.15, z, 0.62, 0.62, 0.05, 'metal#d0d4d8', { seg: 14 }).cyl(x, 0.15, z, 0.05, 0.05, 0.6, 'metal#888c90', { seg: 6 });
    b.cyl(x, 0.75, z, 0.55, 0.55, 0.05, 'paint#2c6cb4', { seg: 14 });
    for (let k = 0; k < 5; k++) blob(b, x + range(rnd, -0.35, 0.35), 0.84, z + range(rnd, -0.35, 0.35), 0.11, 0.05, 0.11, pick(rnd, ['paint#e8622c', 'paint#e8e4d8', 'leaf#5c8c2a', 'paint#c83a22']));
    for (const a of [0.4, 2.6, 4.4]) {
      const px = x + Math.cos(a) * 0.95, pz = z + Math.sin(a) * 0.95;
      b.cyl(px, 0.15, pz, 0.2, 0.24, 0.3, 'paint#d8362c', { seg: 8 });
    }
  }
  // tanks of live seafood by the kerb
  for (let i = 0; i < 3; i++) { const x = -4.6 + i * 1.3; b.box(x, 0.15, 3.6, x + 1.1, 0.55, 4.4, 'paint#e8e4d8').box(x + 0.03, 0.55, 3.63, x + 1.07, 0.95, 4.37, 'glass#6cb8c8'); }
}
// Lady Buddha of Linh Ứng: serene white figure on a lotus throne, seen from across the bay
function ladyBuddha(b) {
  const white = 'marble#f4f2ec', soft = 'marble#e8e4da';
  b.lathe(0, 0, 0, [[9, 0], [9.6, 2.2], [8, 3.4], [8.6, 5], [7.2, 6]], soft, { seg: 24 });
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, x = Math.cos(a), z = Math.sin(a); b.tri(V(x * 7.6 - z * 1.3, 4.6, z * 7.6 + x * 1.3), V(x * 10.6, 8.4, z * 10.6), V(x * 7.6 + z * 1.3, 4.6, z * 7.6 - x * 1.3), white); b.tri(V(x * 7.6 + z * 1.3, 4.6, z * 7.6 - x * 1.3), V(x * 10.6, 8.4, z * 10.6), V(x * 7.6 - z * 1.3, 4.6, z * 7.6 + x * 1.3), white); }
  // flowing robe
  b.lathe(0, 6, 0, [[6.4, 0], [5.6, 4], [4.4, 11], [3.9, 17], [3.6, 22], [3.9, 25], [3.4, 28], [1.6, 30], [1.2, 31]], white, { seg: 22 });
  for (let i = 0; i < 9; i++) { const a = -0.9 + i * 0.22, x = Math.sin(a), z = Math.cos(a); b.beam(V(x * 6.3, 6.4, z * 6.3), V(x * 3.9 * 0.96, 24, z * 3.9 * 0.96), 0.5, soft); }
  // head, veil and face
  blob(b, 0, 33.6, 0.2, 2.1, 2.5, 2.0, white);
  b.lathe(0, 30.5, -0.55, [[3.4, 0], [2.9, 3], [2.6, 5.2], [1.6, 6.6], [0.2, 7.1]], soft, { seg: 18 });
  blob(b, 0, 33.4, 1.3, 1.45, 1.95, 1.0, white);
  for (const s of [-1, 1]) b.beam(V(s * 0.85, 33.7, 2.22), V(s * 0.35, 33.75, 2.34), 0.14, 'stone#a8a298');
  b.beam(V(-0.32, 32.6, 2.28), V(0.32, 32.6, 2.28), 0.14, 'stone#b8aca0');
  blob(b, 0, 36.6, 0.6, 0.6, 0.6, 0.6, white);
  // hands: one raised in blessing, one holding the vase of pure water
  limb(b, V(3.2, 25, 0.8), V(2.4, 20.4, 3.6), 0.9, white); limb(b, V(2.4, 20.4, 3.6), V(0.6, 21.2, 4.6), 0.7, white);
  limb(b, V(-3.2, 25, 0.8), V(-2.6, 21, 3.8), 0.9, white); limb(b, V(-2.6, 21, 3.8), V(-1.1, 23.4, 4.6), 0.65, white);
  blob(b, -1.0, 24.2, 4.7, 0.42, 0.75, 0.3, white);
  b.lathe(0.5, 19.6, 4.6, [[0.4, 0], [1.0, 0.9], [0.85, 2.0], [0.35, 2.6], [0.55, 3.2]], 'marble#d8e8e0', { seg: 12 });
}
// Đà Nẵng's pink cathedral with the rooster weathervane
function pinkChurch(b) {
  const pink = 'plaster#e89a94', trim = 'plaster#f6ece4', roof = 'tile#9c4c3c';
  b.box(-9, -1, -16, 9, 0.4, 14, 'paving#c8c0b0');
  b.box(-6.5, 0.4, -15, 6.5, 12, 6, pink, { top: false });
  b.at(0, 0, 0, Math.PI / 2, () => b.gable(4.5, 12, 0, 21, 13, 6, roof, { over: 0.35, wall: pink }));
  for (const s of [-1, 1]) for (let z = -12; z <= 2; z += 4.6) {
    b.at(s * 6.52, 0, z, s * Math.PI / 2, () => b.opening(-0.9, 2.6, 0.9, 8.6, 0.04, 'archwindow#e8d8a8', { wall: pink, frame: trim, depth: 0.25 }));
    b.box(s * 6.5 - 0.4, 0.4, z + 1.9, s * 6.5 + 0.6 * s + 0.4, 11, z + 2.7, trim);
    b.pyramid(s * 6.9, 12, z + 2.3, 0.9, 0.9, 1.8, trim);
  }
  b.box(-6.6, 0.4, 6, 6.6, 16, 10, pink, { top: false });
  for (const x of [-4.4, 0, 4.4]) b.opening(x - 1.1, 0.4, x + 1.1, x ? 5.4 : 6.8, 10.02, 'door#6a3a2c', { wall: pink, frame: trim, depth: 0.45, sill: false });
  b.mesh(new THREE.TorusGeometry(2.0, 0.28, 6, 28), trim, new THREE.Matrix4().makeTranslation(0, 10.6, 10.1));
  b.mesh(new THREE.CircleGeometry(1.95, 28), { l: 'glass', c: '#9ab0d8', glow: 0.8 }, new THREE.Matrix4().makeTranslation(0, 10.6, 10.06));
  for (let i = 0; i < 6; i++) b.beam(V(-2 * Math.cos(i * 0.524), 10.6 - 2 * Math.sin(i * 0.524), 10.14), V(2 * Math.cos(i * 0.524), 10.6 + 2 * Math.sin(i * 0.524), 10.14), 0.1, trim);
  for (const x of [-4.4, 4.4]) { b.opening(x - 0.65, 8, x + 0.65, 13, 10.02, 'archwindow#d8c898', { wall: pink, frame: trim, depth: 0.2 }); b.box(x - 1.3, 16, 7.4, x + 1.3, 19, 10, pink); b.pyramid(x, 19, 8.7, 2.8, 2.8, 4.4, roof); }
  // the tall bell tower
  b.box(-2.6, 16, 5.5, 2.6, 27, 10.2, pink, { top: false });
  for (const face of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) b.at(0, 0, 7.85, face, () => { const z = Math.abs(Math.sin(face)) > 0.5 ? 2.62 : 2.37; b.opening(-0.9, 19.4, 0.9, 24.4, z, 'lattice#4a2a22', { wall: pink, frame: trim, depth: 0.25 }); });
  for (const [x, z] of [[-2.6, 5.5], [2.6, 5.5], [-2.6, 10.2], [2.6, 10.2]]) { b.box(x - 0.35, 16, z - 0.35, x + 0.35, 28, z + 0.35, trim); b.pyramid(x, 28, z, 0.8, 0.8, 2.2, trim); }
  b.box(-3, 27, 5.1, 3, 27.6, 10.6, trim);
  b.pyramid(0, 27.6, 7.85, 5.2, 5.0, 14, roof);
  b.beam(V(0, 41, 7.85), V(0, 44.2, 7.85), 0.18, 'metal#e8c050').beam(V(-0.8, 42.6, 7.85), V(0.8, 42.6, 7.85), 0.14, 'metal#e8c050');
  // the rooster that gives the church its nickname
  blob(b, 0, 44.6, 7.85, 0.55, 0.4, 0.2, 'metal#f0c040');
  b.blade(V(-0.4, 44.6, 7.85), V(-1.15, 45.4, 7.85), V(-0.85, 44.4, 7.85), 'metal#f0c040').blade(V(0.35, 44.8, 7.85), V(0.72, 45.3, 7.85), V(0.5, 44.6, 7.85), 'metal#f0c040');
}
// Chợ Hàn: the two-storey market at the middle of town
function hanMarket(b, sign, rnd) {
  const w = 30;
  b.box(-w / 2, -1, -9, w / 2, 0.3, 9, 'paving#b8b0a0');
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.3, z: 7, floors: 1, fh: 4.2, bays: 9, wall: 'plaster#f0d884', shop: true, frame: 'paint#f4f0e4', cornice: true });
  b.facade({ x0: -w / 2, x1: w / 2, y0: 4.5, z: 7, floors: 1, fh: 3.8, bays: 13, wall: 'plaster#f4e09c', win: 'shutters#4a7a6c', ww: 0.66, wh: 0.66, frame: 'paint#f4f0e4', cornice: true });
  for (const s of [-1, 1]) b.quad(V(s * w / 2, 0.3, s * 7), V(s * w / 2, 0.3, -s * 7), V(s * w / 2, 8.3, -s * 7), V(s * w / 2, 8.3, s * 7), 'plaster#e8cc78');
  b.quad(V(w / 2, 0.3, -7), V(-w / 2, 0.3, -7), V(-w / 2, 8.3, -7), V(w / 2, 8.3, -7), 'plaster#e8cc78');
  b.hip(0, 8.3, 0, w, 14, 3.4, 'tile#b8583c', { over: 0.6 });
  b.box(-5.5, 8.3, 6.6, 5.5, 11.4, 7.4, 'plaster#f4e09c');
  b.sign(sign, 0, 9.9, 7.5, { width: 8.5 });
  b.box(-w / 2, 4.2, 7, w / 2, 4.55, 8.6, 'concrete#c8c0ac', { bottom: true });
}
// the Chăm sculpture museum: ochre colonial galleries and weathered sandstone pieces on plinths
function chamMuseum(b, rnd) {
  const wall = 'plaster#e8bc62', w = 26;
  b.box(-w / 2 - 1, -1, -8, w / 2 + 1, 1.0, 8, 'stone#b0a48c');
  b.box(-w / 2 + 2, 1.0, -6, w / 2 - 2, 7, 3, wall);
  for (let i = 0; i <= 8; i++) {
    const x = -w / 2 + 0.6 + i * (w - 1.2) / 8;
    b.box(x - 0.34, 1.0, 5.2, x + 0.34, 5.4, 6, wall);
    b.box(x - 0.45, 5.4, 5.1, x + 0.45, 5.75, 6.1, 'plaster#f4ecd8');
  }
  for (let i = 0; i < 8; i++) {
    const x = -w / 2 + 0.6 + (i + 0.5) * (w - 1.2) / 8;
    b.mesh(new THREE.TorusGeometry((w - 1.2) / 16 - 0.3, 0.32, 5, 16, Math.PI), wall, new THREE.Matrix4().makeTranslation(x, 5.2, 5.6));
  }
  b.box(-w / 2, 5.75, 2.8, w / 2, 7, 6.2, wall, { bottom: true });
  b.hip(0, 7, 0, w, 12.4, 3.4, 'tile#b05c3c', { over: 0.8, sag: 0.12 });
  b.at(0, 0, 4.4, 0, () => b.gable(0, 7.2, 0, 7, 4, 2.6, 'tile#a85036', { over: 0.4, wall }));
  // Chăm sandstone on plinths in the garden: lingas, a carved pedestal, stele
  for (const [x, z, h] of [[-9, 8.6, 1.5], [-4.5, 9.2, 1.1], [4.8, 9, 1.8], [9.4, 8.4, 1.2]]) {
    b.box(x - 0.8, 0, z - 0.6, x + 0.8, 0.5, z + 0.6, 'stone#8c8474');
    b.lathe(x, 0.5, z, [[0.45, 0], [0.55, 0.18], [0.34, 0.3], [0.32, h * 0.72], [0.4, h * 0.8], [0.02, h]], 'stone#b0906c', { seg: 9, flat: true });
    for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; blob(b, x + Math.cos(a) * 0.48, 0.66, z + Math.sin(a) * 0.48, 0.1, 0.14, 0.1, 'stone#a8886a'); }
  }
}
// scales of the golden dragon
function scaleTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#c99018'; g.fillRect(0, 0, 128, 128);
  for (let row = -1; row < 9; row++) for (let i = -1; i < 9; i++) {
    const x = i * 16 + (row & 1) * 8, y = row * 16;
    const gr = g.createRadialGradient(x, y - 3, 1, x, y, 13);
    gr.addColorStop(0, '#ffe48a'); gr.addColorStop(0.6, '#f2bc2c'); gr.addColorStop(1, '#8a5c08');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, 11, 0, Math.PI); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
// head of the dragon, facing +z, built round the neck end at the origin
function dragonHead(b) {
  const gold = { l: 'metal', c: '#f4bc28', metal: 0.8, rough: 0.32, glow: 0.5 }, deep = { l: 'metal', c: '#c8881c', metal: 0.8, rough: 0.4, glow: 0.35 };
  const flame = { l: 'metal', c: '#f08418', metal: 0.6, rough: 0.4, glow: 0.7 }, ivory = 'marble#f8f4e4';
  blob(b, 0, 0.3, 0.6, 1.5, 1.4, 1.9, gold);
  blob(b, 0, 1.0, 2.2, 1.25, 0.85, 1.6, gold);
  // upper snout, curling tip, and the open lower jaw
  limb(b, V(0, 0.75, 2.6), V(0, 0.95, 5.0), 0.75, gold);
  blob(b, 0, 1.25, 5.1, 0.8, 0.55, 0.65, gold);
  for (const s of [-1, 1]) blob(b, s * 0.42, 1.65, 5.35, 0.22, 0.22, 0.22, deep);
  limb(b, V(0, -0.7, 1.4), V(0, -1.55, 4.3), 0.5, deep);
  blob(b, 0, -1.55, 4.4, 0.55, 0.34, 0.45, deep);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const z = 2.4 + i * 0.3, x = s * (0.72 - i * 0.02);
    b.blade(V(x, 0.3 + i * 0.03, z - 0.1), V(x, 0.3 + i * 0.03, z + 0.1), V(x * 0.95, -0.12 + i * 0.02, z), ivory);
    b.blade(V(x * 0.7, -0.62 - i * 0.09, z - 0.3), V(x * 0.7, -0.66 - i * 0.09, z - 0.1), V(x * 0.7, -0.3 - i * 0.09, z - 0.2), ivory);
  }
  // the pearl held in the jaws
  blob(b, 0, -0.35, 4.3, 0.5, 0.5, 0.5, { l: 'paint', c: '#ffe8d0', glow: 2.4 });
  for (const s of [-1, 1]) {
    // eyes under heavy curling brows
    blob(b, s * 0.82, 1.55, 2.7, 0.34, 0.34, 0.34, ivory);
    blob(b, s * 0.95, 1.58, 2.95, 0.16, 0.16, 0.14, { l: 'paint', c: '#20140a', glow: 0 });
    for (let i = 0; i < 6; i++) limb(b, V(s * (0.55 + i * 0.1), 1.95 + Math.sin(i * 0.7) * 0.25, 3.1 - i * 0.3), V(s * (0.65 + i * 0.12), 1.95 + Math.sin((i + 1) * 0.7) * 0.3, 2.8 - i * 0.3), 0.2 - i * 0.015, flame);
    // antlers
    limb(b, V(s * 0.6, 1.9, 1.3), V(s * 1.2, 3.2, -0.2), 0.22, deep);
    limb(b, V(s * 1.2, 3.2, -0.2), V(s * 1.35, 4.4, -1.8), 0.15, deep);
    limb(b, V(s * 1.2, 3.2, -0.2), V(s * 2.0, 3.9, -0.3), 0.12, deep);
    // long whiskers sweeping back
    let p = V(s * 0.75, 0.9, 4.9);
    for (let i = 1; i <= 9; i++) { const q = V(s * (0.75 + i * 0.36), 0.9 + Math.sin(i * 0.75) * 0.75, 4.9 - i * 0.55); b.beam(p, q, 0.13 - i * 0.01, gold); p = q; }
    // mane of flames round the jaw and neck
    for (let i = 0; i < 11; i++) {
      const y = 1.7 - i * 0.33, z = 0.6 - (i % 3) * 0.25, base = V(s * 1.25, y, z);
      b.blade(base.clone().add(V(0, 0.3, 0.2)), base.clone().add(V(0, -0.3, 0.2)), base.clone().add(V(s * (0.9 + (i % 3) * 0.45), 0.55, -2.0 - (i % 4) * 0.4)), i % 2 ? flame : gold);
      b.blade(base.clone().add(V(0, -0.3, 0.2)), base.clone().add(V(0, 0.3, 0.2)), base.clone().add(V(s * (0.9 + (i % 3) * 0.45), 0.55, -2.0 - (i % 4) * 0.4)), i % 2 ? flame : gold);
    }
  }
  // the tall flame crest on the nose and forehead
  for (let i = 0; i < 6; i++) {
    const z = 4.6 - i * 0.62, h = 1.1 + Math.sin(i * 0.9) * 0.5 + i * 0.12;
    const a = V(0, 1.5 + i * 0.1, z), c = V(0, 1.55 + i * 0.1, z - 0.6), tip = V(0, 1.6 + i * 0.1 + h, z - 0.9);
    b.blade(a, c, tip, flame).blade(c, a, tip, flame);
  }
}
// the lotus that ends the tail
function lotusTail(b) {
  const pink = { l: 'metal', c: '#f08a68', metal: 0.5, rough: 0.45, glow: 0.6 }, gold = { l: 'metal', c: '#f4bc28', metal: 0.8, rough: 0.32, glow: 0.5 };
  for (const [ring, n, len, up] of [[0, 8, 4.4, 0.55], [1, 7, 3.8, 1.05], [2, 5, 3.0, 1.4]]) for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + ring * 0.4, x = Math.cos(a), z = Math.sin(a);
    const base = V(x * 0.4, ring * 0.4, z * 0.4), tip = V(x * len * Math.cos(up), Math.sin(up) * len + ring * 0.4, z * len * Math.cos(up));
    const mid = base.clone().lerp(tip, 0.55).add(V(0, -0.25, 0)), side = V(-z * 1.05, 0.1, x * 1.05);
    const l = mid.clone().add(side), r = mid.clone().sub(side), m = ring % 2 ? gold : pink;
    b.blade(base, l, tip, m).blade(base, tip, r, m).blade(l, base, tip, m).blade(tip, base, r, m);
  }
  blob(b, 0, 1.0, 0, 0.9, 0.9, 0.9, gold);
}
// bursts of fireworks above the river, only after dark
function fireworks(f, centres, { seed = 5, size = 2.6 } = {}) {
  const PER = 150, n = centres.length * PER, sp = sparks(f, n, size), r = rng(seed);
  const dirs = [], tones = ['#ff5a3c', '#ffd35c', '#7ce0ff', '#c87cff', '#7cff8c', '#ff7cc0', '#ffffff'];
  for (let i = 0; i < n; i++) { const u = r() * 2 - 1, a = r() * TAU, k = 0.75 + r() * 0.3; const s = Math.sqrt(1 - u * u); dirs.push(V(Math.cos(a) * s * k, u * k, Math.sin(a) * s * k)); }
  const at = centres.map((c) => local(f, c.s, c.d, c.y));
  return ({ t: now = 0, night = 0 }) => {
    sp.points.visible = night > 0.4;
    if (!sp.points.visible) return;
    at.forEach((c, j) => {
      const period = 3.4 + (j % 3) * 0.6, q = (now + j * 1.37) / period, cycle = Math.floor(q), u = q - cycle;
      const tone = col(tones[(hash(cycle * 7.3 + j * 3.1) * tones.length) | 0]);
      const cx = c.x + (hash(cycle + j) - 0.5) * 40, cy = c.y + (hash(cycle * 2 + j) - 0.5) * 24, cz = c.z + (hash(cycle * 3 + j) - 0.5) * 30;
      const R = 34 * (1 - Math.exp(-u * 5)), fall = 16 * u * u, fade = u < 0.12 ? 0 : Math.max(0, 1 - (u - 0.12) / 0.82);
      for (let i = 0; i < PER; i++) {
        const k = (j * PER + i) * 3, d = dirs[j * PER + i];
        // the rising rocket before the burst
        if (u < 0.12) {
          const w = (u / 0.12) * (1 - (i % 20) / 60);
          sp.pos[k] = cx; sp.pos[k + 1] = 4 + (cy - 4) * w; sp.pos[k + 2] = cz;
          const g = i < 20 ? 0.7 : 0;
          sp.color[k] = g; sp.color[k + 1] = g * 0.7; sp.color[k + 2] = g * 0.35;
          continue;
        }
        const trail = 1 - (i % 3) * 0.12;
        sp.pos[k] = cx + d.x * R * trail; sp.pos[k + 1] = cy + d.y * R * trail - fall; sp.pos[k + 2] = cz + d.z * R * trail;
        const tw = 0.75 + 0.25 * Math.sin(now * 23 + i);
        sp.color[k] = tone.r * fade * tw * 1.6; sp.color[k + 1] = tone.g * fade * tw * 1.6; sp.color[k + 2] = tone.b * fade * tw * 1.6;
      }
    });
    sp.geo.attributes.position.needsUpdate = true;
    sp.geo.attributes.color.needsUpdate = true;
  };
}
// the dragon body over the bridge: points [distance from the head end, height over the deck]
const DRAGON = [[20, 11.5], [32, 13], [50, 8], [62, 0], [74, -4], [90, 0], [125, 15], [160, 0], [175, -4], [192, 0], [247, 23], [302, 0], [317, -4], [334, 0], [390, 25], [446, 0], [460, -4], [476, 0], [520, 17], [562, 0], [577, -3], [594, 1], [610, 6], [624, 8]];

function dnInit(assets, kit) {
  const t = toolbox(assets, kit, 310);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['MÌ QUẢNG BÀ MUA', '#c8481c', '#fff4d0'], ['BÁNH TRÁNG CUỐN THỊT HEO', '#2a6a3a'], ['BÚN CHẢ CÁ', '#a8281c', '#ffe9a0'], ['CÀ PHÊ MUỐI', '#4a2e1c', '#f4e8c0'],
    ['HẢI SẢN BIỂN MỸ KHÊ', '#1f5c9c'], ['KHÁCH SẠN SÓNG BIỂN', '#1c4c5c'], ['BÁNH XÈO · NEM LỤI', '#8a2a18', '#ffd35c'], ['SỬA XE · RỬA XE', '#1c3a6a', '#ffd35c'],
  ]);
  const marketSign = kit.sign({ w: 8, h: 1.4, lines: [{ t: 'CHỢ HÀN', size: 0.82, font: kit.fonts.serif }], bg: '#b8201c', fg: '#ffe070', border: '#ffe070', lit: 0.6 });
  const roadSign = kit.sign({ w: 4.2, h: 1.2, lines: [{ t: '↑ Cầu Rồng', size: 0.4 }, { t: 'Trung tâm thành phố', size: 0.3, weight: 500 }], bg: '#1d4f91', fg: '#ffffff', border: '#ffffff', lit: 0.2 });
  const pagodaSign = kit.sign({ w: 4.6, h: 0.8, lines: [{ t: 'CHÙA LINH ỨNG · SƠN TRÀ', size: 0.34, font: kit.fonts.serif }], bg: '#6a140c', fg: '#f4cf6a', border: '#f4cf6a', lit: 0.3 });

  t.forest('dn_coco', { species: 'palm', h: 10.5 });
  t.forest('dn_coco2', { species: 'palm', h: 9.5 });
  t.forest('dn_casu', { species: 'casuarina', h: 11 });
  t.forest('dn_tree', { species: 'camphor', h: 7.4 });
  t.forest('dn_flower', { species: 'blossom', group: 'pink', h: 6 });
  t.forest('dn_bush', { species: 'bush', h: 0.9, w: 1.08 });
  t.wood('dn_forest', ['camphor', 'tamarind', 'camphor', 'broad'], { n: 7, wide: 18, h: 8.5, seed: 316 });
  t.blades('dn_dune', { clump: 'tussock', h: 0.55, w: 0.55, tint: '#d4e0ac' });

  for (let v = 0; v < 2; v++) t.make(`dn_thung${v}`, (b) => thung(b, rng(320 + v)));
  t.make('dn_thungup', (b) => thung(b, rng(322), { upside: true }));
  for (let v = 0; v < 2; v++) t.make(`dn_boat${v}`, (b) => bluBoat(b, flag, rng(323 + v)));
  for (let v = 0; v < 3; v++) t.make(`dn_para${v}`, (b) => parasol(b, rng(325 + v)));
  t.make('dn_guard', (b) => lifeguard(b, flag));
  t.make('dn_netpull', (b) => netPull(b, rng(330)));
  t.make('dn_volley', (b) => volleyball(b, rng(331)));
  for (let v = 0; v < 3; v++) t.make(`dn_tower${v}`, (b) => hotelTower(b, rng(332 + v), { w: [20, 26, 16][v], floors: [22, 16, 28][v], tone: ['#eae6dc', '#d8e0e4', '#e8d8c4'][v], glass: v !== 1 }));
  for (let v = 0; v < 7; v++) {
    const o = { w: [4.2, 5, 4.4, 4, 4.8, 3.8, 5][v], floors: [3, 4, 5, 3, 2, 4, 3][v], colour: PASTEL[[4, 0, 3, 1, 2, 7, 6][v]], sign: sg[[0, 1, 5, 2, 3, 6, 7][v]], roof: v === 3 || v === 4 ? 'tile' : 'flat' };
    t.lod(`dn_house${v}`, (b) => tubeHouse(b, rng(340 + v), o), (b) => tubeFar(b, o));
  }
  for (let v = 0; v < 2; v++) t.make(`dn_seafood${v}`, (b) => seafood(b, sg[v ? 6 : 4], rng(345 + v)));
  t.make('dn_eat', (b) => eatery(b, rng(348)));
  t.make('dn_cart', (b) => foodCart(b, sg[2], rng(349)));
  parts.dn_bikes = bikeRow(rng(350), 5);
  t.make('dn_pole', utilityPole);
  t.small('dn_lamp', (b) => streetLamp(b, { h: 8, arm: 1.8 }));
  t.make('dn_wall', (b) => {
    b.box(-0.35, -2.4, -10, 0.35, 0.45, 10, 'stone#c4bcae');
    for (let z = -10; z < 10; z += 2.5) b.box(-0.2, 0.45, z, 0.2, 0.9, z + 0.3, 'concrete#d8d4cc');
    b.beam(V(0, 0.95, -10), V(0, 0.95, 10), 0.12, 'metal#d0d4d8');
  });
  t.make('dn_foam', (b) => {
    const r = rng(351);
    for (let i = 0; i < 40; i++) { const z = i - 20, x = Math.sin(i * 0.7) * 0.6 + r() * 0.5, w = 0.5 + r() * 1.1; b.quad(V(x - w, 0, z), V(x + w * 0.4, 0, z + 1.1), V(x + w, 0.02, z - 0.1), V(x - w * 0.2, 0.02, z - 1), 'paint#f4f8f8'); }
  });
  t.make('dn_lady', ladyBuddha);
  t.make('dn_temple', (b) => temple(b, pagodaSign));
  t.make('dn_church', pinkChurch);
  t.make('dn_market', (b) => hanMarket(b, marketSign, rng(352)));
  t.make('dn_cham', (b) => chamMuseum(b, rng(353)));
  t.make('dn_roadsign', (b) => {
    // the posts stand on the pavement: the carriageway here is 17.4 m wide (four lanes), so 0.8 m beyond each kerb
    for (const x of [-9.5, 9.5]) b.cyl(x, -0.3, 0, 0.18, 0.18, 7.4, 'metal#b8bcc0', { seg: 9 });
    b.beam(V(-9.5, 6.9, 0), V(9.5, 6.9, 0), 0.24, 'metal#b8bcc0');
    b.sign(roadSign, 3.4, 6.2, 0.14, { width: 4.6, back: true, edge: 'metal#0f3a6a' });
  });
  t.make('dn_flag', (b) => flagPole(b, flag, 6));
  t.make('dn_bed', (b) => {
    const r = rng(354);
    b.box(-1.2, -0.3, -5, 1.2, 0.28, 5, 'stone#cfc6b4').box(-1, 0.28, -4.8, 1, 0.34, 4.8, 'leaf#3c6420');
    for (let i = 0; i < 260; i++) blob(b, range(r, -0.9, 0.9), 0.42 + r() * 0.06, range(r, -4.6, 4.6), 0.09, 0.08, 0.09, ['paint#e83c3c', 'paint#f4b820', 'paint#f4f0e4', 'paint#e860a8'][(i / 65) | 0]);
  });
  t.make('dn_cruise', (b) => {
    b.hull(0, 0.1, 0, 24, 6.4, 1.6, 'paint#eceae4', { sheer: 0.6, rim: 'paint#1f6c8c', stern: 0.7, seg: 16, deck: 'wood#b08a60' });
    for (const s of [-1, 1]) b.at(-2, 1.6, s * 2.6, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -8, x1: 8, y0: 0, z: 0, floors: 1, fh: 2.5, bays: 8, wall: 'paint#f4f2ec', win: 'window', ww: 0.8, wh: 0.66, frame: 'paint#1f6c8c', cornice: false }));
    b.box(-10.4, 4.1, -3, 6.4, 4.3, 3, 'paint#f4f2ec', { bottom: true });
    for (const s of [-1, 1]) b.railing(V(-10.2, 4.3, s * 2.9), V(6.2, 4.3, s * 2.9), 0.95, 'metal#e8e8e4', { gap: 0.6 });
    for (let i = 0; i < 34; i++) { const x = -10 + (i % 17) * 1.0, z = i < 17 ? 2.95 : -2.95; blob(b, x, 4.0, z, 0.09, 0.09, 0.09, { l: 'paint', c: ['#ff5050', '#ffe060', '#60e0ff', '#80ff80'][i % 4], glow: 2.6 }); }
    const r = rng(355);
    for (let i = 0; i < 9; i++) person(b, { x: range(r, -9, 5), y: 4.3, z: range(r, -2, 2), ry: r() * 6, pose: r() < 0.5 ? 'stand' : 'sit', top: pick(r, SHIRTS), skin: pick(r, SKIN), long: r() < 0.5 });
  });
  t.make('dn_hanbridge', (b) => {
    // the Hàn river swing bridge: a single mast with a fan of stays, deck running across the water (+x)
    const L = 190;
    b.box(0, 5.2, -5, L, 6.4, 5, 'concrete#c8ccd0', { bottom: true });
    for (let x = 14; x < L; x += 32) b.box(x - 2, -6, -3.5, x + 2, 5.2, 3.5, 'concrete#b4b8bc');
    for (const z of [-4.8, 4.8]) b.railing(V(0, 6.4, z), V(L, 6.4, z), 1.1, 'metal#e8ecf0', { gap: 4.5, post: 0.09 });
    const mx = L * 0.5;
    for (const s of [-1, 1]) b.beam(V(mx, 6.4, s * 4), V(mx, 46, s * 0.8), 1.3, 'paint#e8ecf4');
    b.beam(V(mx, 30, -2.2), V(mx, 30, 2.2), 0.9, 'paint#e8ecf4').beam(V(mx, 45, -1), V(mx, 45, 1), 0.9, 'paint#e8ecf4');
    for (let i = 1; i <= 7; i++) for (const s of [-1, 1]) for (const z of [-3.6, 3.6]) b.beam(V(mx, 24 + i * 3, z * 0.25), V(mx + s * i * 11, 6.5, z), 0.14, { l: 'paint', c: '#c8e4ff', glow: 0.9 });
    b.box(mx - 1.2, 46, -1.2, mx + 1.2, 48.4, 1.2, { l: 'paint', c: '#ff7ab8', glow: 2.0 });
  });
  t.make('dn_kite', (b) => {
    // a kite shaped as a swallow, flown off the beach
    b.blade(V(0, 0.9, 0), V(-1.5, -0.2, 0.2), V(0, 0.2, 0), 'fabric#e8382c').blade(V(0, 0.9, 0), V(0, 0.2, 0), V(1.5, -0.2, 0.2), 'fabric#f4a018');
    b.blade(V(0, 0.2, 0), V(-0.6, -1.1, 0), V(0, -0.3, 0), 'fabric#2c7cc4').blade(V(0, 0.2, 0), V(0, -0.3, 0), V(0.6, -1.1, 0), 'fabric#2c9c7c');
    b.blade(V(0, 0.2, 0), V(0, 0.9, 0), V(-1.5, -0.2, 0.2), 'fabric#e8382c').blade(V(0, 0.9, 0), V(0, 0.2, 0), V(1.5, -0.2, 0.2), 'fabric#f4a018');
  });

  // materials of the dragon
  const scales = kit.own(scaleTexture());
  const dragonMat = kit.own(new THREE.MeshStandardMaterial({ map: scales, emissiveMap: scales, emissive: '#ffb020', emissiveIntensity: 0, metalness: 0.62, roughness: 0.36 }));

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      if (id === 'bachdang' && s < 3405) continue; // the ramp off Cầu Rồng: open air on both sides
      if (id === 'mykhe' || id === 'sontra' || id === 'bachdang') {
        if (s % 20 === 10 && id !== 'mykhe') f.put('dn_wall', s, edge + 4.6, { y: f.roadY(s) - 0.15, rot: f.heading(s) });
        if (s % 24 === 5) f.put('dn_lamp', s, edge - 0.5, { y: f.roadY(s), rot: f.heading(s) + Math.PI * 1.5 });
      }
      if (id === 'mykhe') {
        // surf line along the sand
        if (s % 40 === 20) f.put('dn_foam', s, 50 + 5 * noise(s / 90, 3.1) + 2.5 * Math.sin(s / 31) - 0.6, { y: f.level + 0.06, rot: f.heading(s) });
        if (s % 40 === 0) f.put('dn_foam', s, 50 + 5 * noise(s / 90, 3.1) + 2.5 * Math.sin(s / 31) + 3.6, { y: f.level + 0.08, rot: f.heading(s) + Math.PI });
        // hotels along the inland side
        if (s % 34 === 11 && r() < 0.82) {
          const v = (r() * 3) | 0, d = -(edge + 20 + r() * 8);
          if (f.free(s, d, 14)) { f.put(`dn_tower${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.3 }); f.reserve(s - 15, s + 15, d - 10, d + 12); }
        }
        if (s % 6 === 2 && r() < 0.55) {
          const d = -(edge + 4.4);
          if (f.free(s, d, 3)) { f.put(`dn_house${(r() * 7) | 0}`, s, d - 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 6, d + 4); }
        }
        if (s % 11 === 6 && r() < 0.45) { const d = 34 + r() * 9; f.put(r() < 0.6 ? `dn_thung${(r() * 2) | 0}` : 'dn_thungup', s, d, { y: f.groundY(s, d) - 0.1, rot: r() * TAU }); }
        if (s % 17 === 3 && r() < 0.6) { const d = 24 + r() * 10; if (f.free(s, d, 3)) f.put(`dn_para${(r() * 3) | 0}`, s, d, { y: f.groundY(s, d) + 0.02, rot: f.heading(s) - Math.PI / 2 }); }
        if (s % 130 === 77) f.put(`dn_boat${(r() * 2) | 0}`, s, 90 + r() * 90, { y: f.level - 0.2, rot: r() * TAU });
      }
      if (id === 'sontra' && s % 46 === 13) f.put(`dn_boat${(r() * 2) | 0}`, s, 62 + r() * 80, { y: f.level - 0.2, rot: r() * TAU });
      if (id === 'sontra' && s % 6 === 2 && r() < 0.7) { const d = -(edge + 4.4); if (f.free(s, d, 3)) { f.put(`dn_house${(r() * 7) | 0}`, s, d - 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 6, d + 4); } }
      if (id === 'sontra' && s % 14 === 3) for (let i = 0; i < 2; i++) { const d = 232 + r() * 150; f.put('dn_forest', s + i * 7, d, { y: f.groundY(s + i * 7, d) - 1.5, rot: r() * TAU, scale: 0.9 + r() }); }
      if ((id === 'bachdang' || id === 'phocho' || id === 'cuaso') && s % 6 === 3) {
        const d = -(edge + 4.6);
        if (r() < 0.86 && f.free(s, d, 3)) { f.put(`dn_house${(r() * 7) | 0}`, s, d - 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 6, d + 4); }
      }
      if (id === 'phocho' && s % 6 === 0) {
        const d = edge + 4.6;
        if (r() < 0.86 && f.free(s, d, 3)) { f.put(`dn_house${(r() * 7) | 0}`, s, d + 1, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 4, d + 6); }
      }
      if (id === 'phocho' && s % 46 === 9) { f.put('dn_bikes', s, edge - 1.0, { y: f.roadY(s) + 0.1, rot: f.heading(s) }); }
      if (id === 'phocho' && s % 34 === 6) for (const side of [-1, 1]) {
        f.put('dn_pole', s, side * (f.half + 0.8), { y: f.roadY(s) - 0.1, rot: f.heading(s) });
        for (let i = 0; i < 5; i++) { const d = side * (f.half + 0.8 + (i % 3 - 1) * 0.45), h = 7.6 + (i % 3) * 0.35; f.cable([s, d, f.roadY(s) + h], [s + 34, d, f.roadY(s + 34) + h - (i % 2) * 0.3], { sag: 0.3 + (i % 3) * 0.2, radius: 0.012 }); }
      }
      if ((id === 'phocho' || id === 'bachdang') && s % 90 === 31) for (const d of [-(edge + 30), -(edge + 55)]) f.put(`dn_tower${(r() * 3) | 0}`, s + r() * 20, d - r() * 40, { face: 'road', y: f.roadY(s) - 0.3 });
    }
  };

  const along = (f, s) => f.heading(s) + Math.PI / 2;
  const boats = (f, list) => {
    const meshes = list.map((o) => mover(f, parts[o.part], o.s, o.d, f.level + (o.y || 0), o.rot));
    return ({ t: now }) => meshes.forEach((m, i) => {
      const o = list[i];
      const s = o.s + (o.drift || 0) * ((now + i * 37) % 110 - 55);
      m.position.set(f.roadX(s) + o.d, f.level + (o.y || 0) + 0.05 * Math.sin(now * 1.1 + i * 2), -(s - f.zero));
    });
  };
  const sand = (f, part, s, d, o = {}) => f.put(part, s, d, { y: f.groundY(s, d) - 0.02, ...o });

  const events = {
    thung(f) {
      for (let i = 0; i < 7; i++) sand(f, i % 3 === 2 ? 'dn_thungup' : `dn_thung${i % 2}`, f.at + i * 3.4 + f.rnd() * 2, 21 + (i % 3) * 3.4 + f.rnd() * 2, { rot: f.rnd() * 6 });
    },
    parasols(f) { for (let i = 0; i < 9; i++) sand(f, `dn_para${i % 3}`, f.at + i * 5, i % 2 ? 26 : 34, { rot: f.heading(f.at) - Math.PI / 2 }); },
    netpull(f) {
      sand(f, 'dn_netpull', f.at + 16, 30, { rot: f.heading(f.at) + 1.45 });
      const up = boats(f, [{ part: 'dn_thung0', s: f.at + 17, d: 62, rot: 0, y: -0.2 }, { part: 'dn_boat0', s: f.at + 40, d: 82, rot: along(f, f.at) + 0.8, y: -0.2, drift: 0.2 }]);
      return { update: up };
    },
    volleyball(f) { sand(f, 'dn_volley', f.at, 27, { rot: f.heading(f.at) - Math.PI / 2 }); sand(f, 'dn_volley', f.at + 24, 30, { rot: f.heading(f.at) - Math.PI / 2 }); },
    lifeguard(f) {
      sand(f, 'dn_guard', f.at, 34, { rot: f.heading(f.at) - Math.PI / 2 });
      const up = boats(f, [{ part: 'dn_thung1', s: f.at - 10, d: 66, rot: 1, y: -0.2, drift: 0.1 }, { part: 'dn_boat1', s: f.at + 30, d: 100, rot: along(f, f.at), y: -0.2, drift: -0.3 }]);
      return { update: up };
    },
    kites(f) {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const s = f.at + i * 14 + f.rnd() * 7, d = 20 + f.rnd() * 26, h = 15 + f.rnd() * 14, gy = f.groundY(s, 30);
        f.cable([s, 30, gy + 0.3], [s + 7, d, f.roadY(s) + h], { sag: 2.6, radius: 0.012, color: '#dcdcdc' });
        list.push({ s: s + 7, d, y: f.roadY(s) + h });
      }
      const meshes = list.map((o) => mover(f, parts.dn_kite, o.s, o.d, o.y, f.heading(o.s)));
      return { update: ({ t: now }) => meshes.forEach((m, i) => { m.position.y = list[i].y + Math.sin(now * 0.8 + i) * 0.6; m.rotation.z = Math.sin(now * 0.6 + i * 2) * 0.18; }) };
    },
    seafood(f) { for (let i = 0; i < 3; i++) f.put(`dn_seafood${i % 2}`, f.at + i * 13, f.half + 11.6, { y: f.roadY(f.at + i * 13) - 0.1, face: 'road' }); f.reserve(f.at - 8, f.at + 34, 10, 20); },
    lady(f) {
      // across the water on the flank of Sơn Trà: the pagoda terrace and the white figure above it
      const s = f.at + 40, d = 248, y = 24;
      f.put('dn_lady', s, d, { face: 'road', y, scale: 1.25 });
      f.put('dn_temple', s - 34, d - 12, { face: 'road', y: 15, scale: 1.3 });
      f.put('dn_temple', s + 40, d - 6, { face: 'road', y: 16, scale: 1.0 });
      for (let i = 0; i < 12; i++) f.put('dn_forest', s - 60 + i * 11, d - 26 + (i % 3) * 5, { y: 8 + (i % 3) * 3, scale: 1 + (i % 2) * 0.4, rot: i });
      f.build((b) => { b.box(-30, -14, -70, 14, 0, 70, 'stone#b8b0a0'); }, s, d + 4, { y: y + 0.2 });
    },
    bluefleet(f) {
      const up = boats(f, Array.from({ length: 8 }, (_, i) => ({ part: `dn_boat${i % 2}`, s: f.at + i * 9 + f.rnd() * 5, d: 34 + (i % 3) * 13 + f.rnd() * 4, rot: along(f, f.at) + (f.rnd() - 0.5) * 0.5 + (i % 2) * Math.PI, y: -0.2 })));
      for (let i = 0; i < 5; i++) f.put('dn_thung0', f.at + i * 12, 22 + (i % 2) * 4, { y: f.level - 0.1 + Math.max(0, f.groundY(f.at + i * 12, 22 + (i % 2) * 4) - f.level), rot: i });
      return { update: up };
    },
    roadsign(f) { f.put('dn_roadsign', f.at, 0, { y: f.roadY(f.at) - 0.05, rot: f.heading(f.at) }); },
    flags(f) { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) f.put('dn_flag', f.at + i * 9, s * (f.half + 2.2), { y: f.roadY(f.at + i * 9), rot: f.heading(f.at) }); },
    flowerbeds(f) { for (let i = 0; i < 6; i++) { f.put('dn_bed', f.at + i * 12, f.half + 3.6, { y: f.roadY(f.at + i * 12) - 0.02, rot: f.heading(f.at) }); f.put('dn_flower', f.at + i * 12 + 6, f.half + 4.4, { y: f.roadY(f.at + i * 12) - 0.1, rot: i, scale: 0.8 }); } },
    dragon(f) {
      const s0 = f.at, P = (ds, h) => local(f, s0 + ds, 0, f.roadY(s0 + ds) + h);
      const curve = new THREE.CatmullRomCurve3(DRAGON.map(([ds, h]) => P(ds, h)), false, 'centripetal');
      const L = curve.getLength(), N = 420, R = 12;
      const geo = f.own(new THREE.TubeGeometry(curve, N, 1.05, R, false));
      // taper the body towards the tail and give the tube scale-sized texture repeats
      const pos = geo.attributes.position, uv = geo.attributes.uv, c = V(), p = V();
      for (let i = 0; i <= N; i++) {
        curve.getPointAt(i / N, c);
        const k = i < N * 0.06 ? 1.1 : lerp(1.05, 0.45, smooth(0.55, 1, i / N));
        for (let j = 0; j <= R; j++) {
          const q = i * (R + 1) + j;
          p.fromBufferAttribute(pos, q).sub(c).multiplyScalar(k).add(c);
          pos.setXYZ(q, p.x, p.y, p.z);
          uv.setXY(q, (i / N) * L / 3.2, (j / R) * 2);
        }
      }
      geo.computeVertexNormals();
      const body = new THREE.Mesh(geo, dragonMat);
      body.castShadow = body.receiveShadow = true;
      f.group.add(body);
      // two slimmer steel tubes beside the spine, spreading as the arches rise
      for (const sd of [-1, 1]) {
        const pts = DRAGON.slice(1, -1).map(([ds, h]) => local(f, s0 + ds, sd * (0.72 + 0.75 * smooth(3, 11, h)), f.roadY(s0 + ds) + h - 0.2));
        const g2 = f.own(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 300, 0.4, 7, false)), u2 = g2.attributes.uv;
        for (let i = 0; i < u2.count; i++) u2.setXY(i, u2.getX(i) * L / 3.2, u2.getY(i));
        const flank = new THREE.Mesh(g2, dragonMat);
        flank.castShadow = flank.receiveShadow = true;
        f.group.add(flank);
      }
      // flame-shaped fins along the back and sides, and the low median the body rises from
      f.build((b) => {
        const o = local(f, s0, 0, 0), up = V(), side = V(1, 0, 0), tan = V(), a = V();
        const fin = { l: 'metal', c: '#f09018', metal: 0.7, rough: 0.4, glow: 0.6 }, red = { l: 'metal', c: '#e05a10', metal: 0.5, rough: 0.45, glow: 0.7 };
        const P3 = (r, x, t) => a.clone().addScaledVector(up, r).addScaledVector(side, x).addScaledVector(tan, t).sub(o);
        const two = (p, q, t, m) => { b.blade(p, q, t, m); };
        let n = 0;
        for (let u = 0.035; u < 0.97; u += 2.6 / L, n++) {
          curve.getPointAt(u, a); curve.getTangentAt(u, tan);
          up.crossVectors(side, tan).normalize(); if (up.y < 0) up.negate();
          const h = a.y - f.roadY(s0 + (o.z - a.z));
          if (h < -0.5) continue;
          const r = lerp(1.0, 0.45, smooth(0.55, 1, u));
          // the crest: a three-sided flame so it reads from behind as well as from the side
          const q0 = P3(r * 0.85, -0.42, -0.8), q1 = P3(r * 0.85, 0.42, -0.8), q2 = P3(r * 0.9, 0, 0.8), tip = P3(r + 1.55, 0, 1.5);
          two(q0, q1, tip, fin); two(q1, q2, tip, red); two(q2, q0, tip, fin);
          if (n % 2 === 0 && h > 3.2) for (const sd of [-1, 1]) {
            const x = sd * (r + 0.55);
            two(P3(0.3, x, -0.7), P3(-0.35, x, 0.5), P3(1.0, x + sd * 1.25, 1.7), red);
          }
        }
      }, s0, 0, { y: 0 });
      f.build((b) => {
        for (let ds = 56; ds < 600; ds += 6) {
          const x0 = f.roadX(s0 + ds) - f.roadX(s0), x1 = f.roadX(s0 + ds + 6) - f.roadX(s0), y0 = f.roadY(s0 + ds) - f.roadY(s0), y1 = f.roadY(s0 + ds + 6) - f.roadY(s0);
          b.quad(V(x0 - 0.62, y0 + 0.22, -ds), V(x0 + 0.62, y0 + 0.22, -ds), V(x1 + 0.62, y1 + 0.22, -ds - 6), V(x1 - 0.62, y1 + 0.22, -ds - 6), 'concrete#b8b8b0');
          for (const s of [-1, 1]) b.quad(V(x0 + s * 0.62, y0, -ds + (s > 0 ? 0 : -6)), V(x0 + s * 0.62, y0, -ds + (s > 0 ? -6 : 0)), V(x0 + s * 0.62, y0 + 0.22, -ds + (s > 0 ? -6 : 0)), V(x0 + s * 0.62, y0 + 0.22, -ds + (s > 0 ? 0 : -6)), 'paint#e8b830');
        }
      }, s0, 0, { y: f.roadY(s0) });
      const headPos = DRAGON[0];
      f.build(dragonHead, s0 + headPos[0] - 1, 0, { y: f.roadY(s0 + headPos[0]) + headPos[1] - 0.2, rot: f.heading(s0 + headPos[0]) });
      const tail = DRAGON[DRAGON.length - 1];
      f.build(lotusTail, s0 + tail[0] + 1, 0, { y: f.roadY(s0 + tail[0]) + tail[1] - 0.6, rot: 0 });
      // fire and water from the jaws after dark
      const mouth = local(f, s0 + headPos[0] - 6, 0, f.roadY(s0 + headPos[0]) + headPos[1] - 0.4);
      const fx = sparks(f, 700, 1.5), r = rng(77), seeds = Array.from({ length: 700 }, () => [r(), r() - 0.5, r() - 0.5, 0.7 + r() * 0.6]);
      return {
        update: ({ t: now, night }) => {
          const n = night || 0;
          dragonMat.emissiveIntensity = n * 0.95;
          if (n > 0.3) dragonMat.emissive.setHSL((0.11 + Math.floor(now / 7) * 0.23) % 1, 0.9, 0.5); else dragonMat.emissive.set('#000000');
          const phase = (now % 24) / 24, fire = phase < 0.42, water = phase > 0.5 && phase < 0.92;
          fx.points.visible = n > 0.4 && (fire || water);
          if (!fx.points.visible) return;
          seeds.forEach(([o, a, b2, k], i) => {
            const u = (now * (fire ? 1.3 : 1.0) * k + o) % 1, j = i * 3;
            const reach = fire ? 22 : 30;
            fx.pos[j] = mouth.x + a * u * (fire ? 7 : 5);
            fx.pos[j + 1] = mouth.y + b2 * u * 4 + (fire ? u * u * 3 : u * 6 - u * u * 17);
            fx.pos[j + 2] = mouth.z + u * reach * k;
            if (fire) { const h = 1 - u; fx.color[j] = 1.1 * h; fx.color[j + 1] = (0.18 + 0.6 * h * h) * h; fx.color[j + 2] = 0.1 * h * h * h; }
            else { const h = (1 - u) * 0.55; fx.color[j] = 0.55 * h; fx.color[j + 1] = 0.75 * h; fx.color[j + 2] = h; }
          });
          fx.geo.attributes.position.needsUpdate = true;
          fx.geo.attributes.color.needsUpdate = true;
        },
      };
    },
    cham(f) { f.put('dn_cham', f.at + 14, -(f.half + 22), { face: 'road', y: f.roadY(f.at) - 0.2 }); for (const ds of [-4, 34]) f.put('dn_flower', f.at + ds, -(f.half + 8), { y: f.roadY(f.at) - 0.2, rot: ds }); f.reserve(f.at - 8, f.at + 36, -34, -8); },
    hanbridge(f) {
      f.put('dn_hanbridge', f.at + 70, f.half + 26, { y: f.level, rot: f.heading(f.at + 70) });
      const up = boats(f, [{ part: 'dn_cruise', s: f.at - 60, d: 84, rot: along(f, f.at), y: -0.2, drift: 0.5 }]);
      return { update: up };
    },
    cruises(f) {
      const up = boats(f, [[0, 52, 0.6], [46, 92, -0.5], [88, 66, 0.4]].map(([ds, d, v]) => ({ part: 'dn_cruise', s: f.at + ds, d, rot: along(f, f.at + ds) + (v < 0 ? Math.PI : 0), drift: v, y: -0.2 })));
      return { update: up };
    },
    fireworks(f) {
      const up = fireworks(f, [{ s: f.at + 90, d: 150, y: 80 }, { s: f.at + 160, d: 190, y: 100 }, { s: f.at + 220, d: 130, y: 68 }, { s: f.at + 130, d: 100, y: 62 }, { s: f.at + 280, d: 210, y: 92 }]);
      return { update: up };
    },
    church(f) { f.put('dn_church', f.at + 8, -(f.half + 24), { face: 'road', y: f.roadY(f.at) - 0.2 }); f.reserve(f.at - 12, f.at + 28, -42, -8); },
    market(f) { f.put('dn_market', f.at + 16, -(f.half + 16), { face: 'road', y: f.roadY(f.at) - 0.15 }); f.put('dn_cart', f.at - 2, -(f.half + 3), { face: 'road', y: f.roadY(f.at) + 0.1 }); f.reserve(f.at - 6, f.at + 36, -28, -7); },
    miquang(f) { for (let i = 0; i < 4; i++) f.put('dn_eat', f.at + i * 6.6, f.half + 3.4, { face: 'road', y: f.roadY(f.at + i * 6.6) + 0.06 }); f.put('dn_cart', f.at + 29, f.half + 2.8, { face: 'road', y: f.roadY(f.at + 29) + 0.1 }); },
    banhtrang(f) { for (let i = 0; i < 3; i++) f.put('dn_eat', f.at + i * 7, -(f.half + 3.4), { face: 'road', y: f.roadY(f.at + i * 7) + 0.06 }); f.put('dn_house1', f.at + 9, f.half + 8, { face: 'road', y: f.roadY(f.at + 9) }); },
    bikerow(f) { for (let i = 0; i < 5; i++) f.put('dn_bikes', f.at + i * 9, (i % 2 ? 1 : -1) * (f.half + 1.5), { y: f.roadY(f.at + i * 7) + 0.1, rot: f.heading(f.at) }); },
    towers(f) { for (const [ds, d, v] of [[0, -52, 2], [40, 58, 0], [80, -46, 1], [120, 70, 2], [160, -60, 0]]) f.put(`dn_tower${v}`, f.at + ds, d, { face: 'road', y: f.roadY(f.at) - 0.3 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      const cone = (th, at, width) => Math.exp(-((b.angle(th, at * b.DEG) / width) ** 2));
      // Sơn Trà: the green mountain standing out to sea, ahead and to the right
      b.range({ r0: 900, r1: 1550, na: 900, nr: 30, height: (x, z, th, t) => { const m = cone(th, -52, 0.42); return m < 0.03 ? 0 : b.crest(t, x, z) * m * (130 + 150 * b.ridged(x / 330, z / 330)); } },
        { rock: '#4a5248', veg: '#2c4c2a', vegLine: 500, vegAmt: 1, haze: 0.3, bump: 0.9, mist: 0.5 }, -20);
      // Trường Sơn: blue ranges far inland to the west
      b.range({ r0: 2000, r1: 2800, na: 720, nr: 22, height: (x, z, th, t) => { const m = smooth(0.25, -0.35, Math.cos(th)); return m < 0.03 ? 0 : b.crest(t, x, z) * b.sunGap(th, 0.3) * m * (90 + 230 * b.ridged(x / 700 + 4, z / 700)); } },
        { rock: '#56647c', veg: '#3a4c58', vegLine: 300, vegAmt: 0.6, haze: 0.66, bump: 0.6 }, -30);
      // the Marble Mountains behind, five steep limestone hills
      b.range({ r0: 820, r1: 1100, na: 1080, nr: 24, height: (x, z, th, t) => [118, 126, 136, 146, 155].reduce((h, a, i) => Math.max(h, b.crest(t, x, z) * cone(th, a, 0.045 + (i % 2) * 0.02) * (55 + (i % 3) * 22 + 25 * b.ridged(x / 60, z / 60))), 0) },
        { rock: '#8a8478', rock2: '#6a665c', veg: '#35582a', vegLine: 90, vegAmt: 0.85, streak: 0.8, haze: 0.3, bump: 1 }, -18);
      b.skyline({ seed: 61, count: 210, height: [16, 120], width: [14, 30], colours: ['#c8ccd0', '#dcd8cc', '#a8b4c0', '#e4e0d4'], haze: 0.4, spread: 1.0, near: 1000, depth: 420, spires: 0.012 });
    },
  };
}

const DN_GROUND = { verge: ['paving', [0.86, 0.82, 0.76]], land: ['soil', [0.78, 0.8, 0.62]], shore: ['sand', [1.08, 0.98, 0.8]] };

const DANANG = {
  id: 'vn-danang',
  country: 'Việt Nam', name: 'Đà Nẵng', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Cát Mỹ Khê và thúng chai, Phật Bà Sơn Trà, Cầu Rồng vàng phun lửa trên sông Hàn',
  kind: ['coast', 'city'],
  season: 'summer',
  road: { lanes: 4, laneWidth: 4.1, shoulder: 0.5, surface: 'asphalt', bend: 0.3, height: DN_H, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#1a7c96', mix: 0.72, waves: 0.55 },
  times: { dawn: 3, day: 3, sunset: 4, night: 4 },
  weather: { clear: 8, overcast: 2, rain: 0.5, storm: 0.2, snow: 0, fog: 0.2 },
  air: { tint: '#bcd4e8', mix: 0.1, near: 260, far: 2600 },
  life: ['gulls'],
  traffic: {
    density: 0.55,
    mix: { scooter: 14, moto: 3, taxi: 1.6, sedan: 1.2, suv: 1.4, minivan: 0.8, bus: 0.6, boxtruck: 0.3 },
    local: [],
  },
  people: { density: 0.7, dress: ['áo thun hè', 'áo chống nắng', 'nón lá', 'mũ bảo hiểm', 'đồ bơi kín đáo ở bãi biển'], activities: ['tắm biển', 'kéo lưới', 'đá bóng chuyền', 'thả diều', 'ăn hải sản', 'đi dạo sông Hàn'] },
  signs: { style: 'vienna', lang: 'vi', name: 'ĐÀ NẴNG', alt: 'Bãi biển Mỹ Khê' },
  authentic: {
    thung: 'Thúng chai đan tre của ngư dân miền Trung trên cát Mỹ Khê',
    parasols: 'Dù và ghế tắm biển Mỹ Khê',
    netpull: 'Ngư dân kéo lưới rùng ven bờ lúc sáng sớm',
    volleyball: 'Bóng chuyền bãi biển của người dân thành phố',
    lifeguard: 'Chòi cứu hộ trên bãi biển Đà Nẵng',
    kites: 'Thả diều trên bãi biển mùa hè',
    seafood: 'Quán hải sản ven đường Võ Nguyên Giáp',
    lady: 'Tượng Phật Bà Quan Âm chùa Linh Ứng trên bán đảo Sơn Trà',
    bluefleet: 'Thuyền đánh cá sơn xanh neo dưới chân Sơn Trà',
    roadsign: 'Biển chỉ đường xanh kiểu Việt Nam',
    flags: 'Cờ đỏ sao vàng dọc đại lộ',
    flowerbeds: 'Bồn hoa bên bờ sông Hàn',
    dragon: 'Cầu Rồng: thân rồng vàng kiểu rồng thời Lý, đuôi hoa sen; phun lửa và nước tối cuối tuần',
    cham: 'Bảo tàng Điêu khắc Chăm ngay đầu Cầu Rồng',
    hanbridge: 'Cầu quay Sông Hàn',
    cruises: 'Tàu du lịch đêm trên sông Hàn',
    fireworks: 'Lễ hội pháo hoa quốc tế Đà Nẵng (DIFF) mùa hè',
    church: 'Nhà thờ Chính tòa Đà Nẵng màu hồng, chóp có con gà',
    market: 'Chợ Hàn',
    miquang: 'Quán mì Quảng vỉa hè',
    banhtrang: 'Bánh tráng cuốn thịt heo, đặc sản Đà Nẵng',
    bikerow: 'Xe máy dựng hàng trên vỉa hè',
    towers: 'Cao ốc hai bờ sông Hàn',
    birds: 'Én biển lượn trên bãi',
  },
  route: {
    length: 5800, limit: 45,
    zones: [{ from: 0, limit: 45 }, { from: 2650, limit: 40 }, { from: 4500, limit: 35 }],
    blend: 70,
    segments: [
      { at: 0, id: 'mykhe', name: 'Bãi biển Mỹ Khê', terrain: sides(dnCity, dnBeach), ground: { ...DN_GROUND, pave: ['paving', [0.9, 0.82, 0.72]], at: (s, d) => (d > 14 ? ['sand', [1.3, 1.2, 0.98]] : null) }, pavement: 4, verge: 0.8,
        plants: [
          { kind: 'dn_coco', per100: 12, d: [13.5, 20], side: 'right', scale: [0.8, 1.15] },
          { kind: 'dn_coco2', per100: 6, d: [14, 24], side: 'right', scale: [0.8, 1.1] },
          { kind: 'dn_coco2', per100: 8, d: [11, 14], side: 'left', scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 5, d: [13.2, 14], side: 'right', scale: [0.5, 0.8] },
          { kind: 'dn_dune', per100: 14, d: [15, 19], side: 'right', scale: [0.5, 0.9] },
        ] },
      { at: 1600, id: 'sontra', name: 'Chân núi Sơn Trà', terrain: sides(dnCity, dnSonTra), ground: { ...DN_GROUND, rock: { above: 30, tint: [0.45, 0.58, 0.36] } }, pavement: 4, verge: 0.8,
        plants: [
          { kind: 'dn_coco', per100: 9, d: [13.5, 19], side: 'right', scale: [0.8, 1.1] },
          { kind: 'dn_casu', per100: 12, d: [14, 40], side: 'right', scale: [0.6, 1.0] },
          { kind: 'dn_tree', per100: 8, d: [11, 14], side: 'left', scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 20, d: [13, 20], side: 'right', scale: [0.6, 1.2] },
        ] },
      { at: 2420, id: 'daucau', name: 'Đại lộ đầu cầu', terrain: sides(dnCity, dnCity), ground: { ...DN_GROUND, land: ['meadow', [0.74, 0.96, 0.52]] }, pavement: 4, verge: 0.8,
        plants: [
          { kind: 'dn_coco', per100: 10, d: [12, 16], scale: [0.9, 1.1] },
          { kind: 'dn_tree', per100: 10, d: [16, 40], scale: [0.8, 1.2] },
          { kind: 'dn_flower', per100: 6, d: [12, 15], scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 30, d: [11, 16], scale: [0.6, 1.0] },
        ] },
      { at: DN_BRIDGE[0] - 20, id: 'caurong', name: 'Cầu Rồng', terrain: sides(dnRiver, dnRiver), ground: DN_GROUND, pavement: 2.2, verge: 0,
        bridge: { rail: 'iron', color: '#d8d4c8', pier: 48 }, plants: [] },
      { at: DN_BRIDGE[1] + 20, id: 'bachdang', name: 'Đường Bạch Đằng', terrain: sides(dnCity, dnQuay), ground: { ...DN_GROUND, pave: ['paving', [0.92, 0.84, 0.74]] }, pavement: 4.5, verge: 0.6,
        plants: [
          { kind: 'dn_tree', every: 19, d: [11.3, 11.8], side: 'left', onPavement: true, jitter: 4, scale: [0.6, 0.9] },
          { kind: 'dn_coco', per100: 8, d: [16, 22], side: 'right', scale: [0.7, 1.0] },
          { kind: 'dn_flower', per100: 5, d: [15, 20], side: 'right', scale: [0.7, 1.0] },
          { kind: 'dn_bush', per100: 26, d: [14, 21], side: 'right', scale: [0.6, 1.0] },
        ] },
      { at: 4500, id: 'phocho', name: 'Phố chợ trung tâm', terrain: sides(dnCity, dnCity), ground: { ...DN_GROUND, land: ['paving', [0.72, 0.68, 0.62]] }, pavement: 4, verge: 0.4,
        plants: [
          { kind: 'dn_tree', every: 17, d: [10.6, 11], onPavement: true, jitter: 4, scale: [0.6, 0.85] },
          { kind: 'dn_flower', every: 46, phase: 8, d: [10.6, 11], onPavement: true, scale: [0.65, 0.85] },
          { kind: 'dn_tree', per100: 8, d: [24, 60], scale: [0.8, 1.2] },
        ] },
    ],
    events: [
      { at: 90, span: 30, kind: 'thung', name: 'Thúng chai trên cát', clear: [16, 36] },
      { at: 290, span: 45, kind: 'parasols', name: 'Bãi tắm Mỹ Khê', clear: [20, 40] },
      { at: 500, span: 34, kind: 'netpull', name: 'Kéo lưới', clear: [20, 46] },
      { at: 700, span: 26, kind: 'volleyball', name: 'Bóng chuyền bãi biển', clear: [20, 38] },
      { at: 890, kind: 'lifeguard', name: 'Chòi cứu hộ', clear: [26, 42] },
      { at: 1060, span: 80, kind: 'kites', name: 'Thả diều', clear: [24, 36] },
      { at: 1280, span: 30, kind: 'thung', name: 'Ghe thúng nằm nghỉ', clear: [16, 36] },
      { at: 1420, span: 30, kind: 'seafood', name: 'Quán hải sản', clear: [10, 21] },
      { at: 1600, kind: 'birds', name: 'Én biển', params: { d: 40, count: 16, height: 8, color: '#e8ecf0', size: 0.55 } },
      { at: 1800, span: 90, kind: 'bluefleet', name: 'Thuyền cá dưới chân Sơn Trà' },
      { at: 2060, span: 40, kind: 'lady', name: 'Phật Bà Sơn Trà', lead: 1100, trail: 260 },
      { at: 2330, span: 80, kind: 'flags', name: 'Đại lộ cờ hoa' },
      { at: 2560, kind: 'roadsign', name: 'Đường lên Cầu Rồng' },
      { at: DN_BRIDGE[0], span: 640, kind: 'dragon', name: 'Cầu Rồng', lead: 1300, trail: 160 },
      { at: 3480, span: 34, kind: 'cham', name: 'Bảo tàng Chăm', clear: [-36, -7] },
      { at: 3660, span: 90, kind: 'cruises', name: 'Tàu trên sông Hàn' },
      { at: 3900, span: 20, kind: 'hanbridge', name: 'Cầu quay Sông Hàn', lead: 1000, trail: 260 },
      { at: 4070, span: 70, kind: 'fireworks', name: 'Pháo hoa bên sông Hàn', lead: 900, trail: 280 },
      { at: 4330, span: 70, kind: 'flowerbeds', name: 'Bờ sông hoa giấy' },
      { at: 4570, span: 30, kind: 'church', name: 'Nhà thờ Con Gà', clear: [-44, -8] },
      { at: 4790, span: 36, kind: 'market', name: 'Chợ Hàn', clear: [-30, -7] },
      { at: 5000, span: 30, kind: 'miquang', name: 'Mì Quảng', clear: [7, 14] },
      { at: 5190, span: 50, kind: 'bikerow', name: 'Phố xe máy' },
      { at: 5400, span: 20, kind: 'banhtrang', name: 'Bánh tráng cuốn thịt heo', clear: [[-14, -7], [7, 18]] },
      { at: 5560, span: 160, kind: 'towers', name: 'Phố cao tầng' },
    ],
  },
  init: dnInit,
};

/* =====================================================================================
   THÀNH PHỐ HỒ CHÍ MINH at Tết: the Sài Gòn river, tall dipterocarp streets, the red brick
   cathedral and yellow post office, Nguyễn Huệ flower street, Bến Thành market and alleys of
   tube houses, with the motorbikes that never stop.
   ===================================================================================== */
const SG_H = (s) => 4.3 + 0.15 * Math.sin(s / 150);
const sgRiver = (s, a, ry) => (a < 24 ? ry - 0.3 : a < 26 ? -3 : a < 300 ? -5 : ry - 0.3);
const sgFlat = (s, a, ry) => ry - 0.3;

// colonial window wall used by the old civic buildings
function archRow(b, x0, x1, y0, z, bays, { wall, frame = 'paint#f6efe0', h = 3.6, fill = 'archwindow#d8c8a0', w = 0.62 }) {
  const bw = (x1 - x0) / bays;
  for (let i = 0; i < bays; i++) {
    const c = x0 + bw * (i + 0.5);
    b.opening(c - bw * w / 2, y0 + 0.5, c + bw * w / 2, y0 + h - 0.45, z, fill, { wall, frame, depth: 0.3 });
  }
  for (let i = 0; i <= bays; i++) b.box(x0 + bw * i - 0.18, y0, z - 0.05, x0 + bw * i + 0.18, y0 + h, z + 0.22, frame);
  b.box(x0 - 0.3, y0 + h - 0.12, z - 0.05, x1 + 0.3, y0 + h + 0.2, z + 0.4, frame, { bottom: true });
}
// Notre-Dame of Saigon: warm red brick, two square towers with slender spires
function cathedral(b) {
  const brick = 'brick#b4553a', trim = 'stone#e8ddca', spire = 'metal#8c9498';
  b.box(-16, -1, -30, 16, 0.5, 18, 'paving#c4bcae');
  // nave and aisles
  b.box(-8, 0.5, -28, 8, 17, 6, brick, { top: false });
  b.at(0, 0, 0, Math.PI / 2, () => b.gable(11, 17, 0, 34, 16, 7, 'tile#a8503a', { over: 0.4, wall: brick }));
  for (const s of [-1, 1]) {
    b.box(s * 8, 0.5, -26, s * 13, 9, 4, brick, { top: false });
    b.quad(V(s * 13.3, 9, -26), V(s * 8, 11.5, -26), V(s * 8, 11.5, 4), V(s * 13.3, 9, 4), 'tile#a8503a', { double: true });
    for (let z = -23; z <= 2; z += 5) {
      b.at(s * 13.02, 0, z, s * Math.PI / 2, () => b.opening(-1.0, 2.0, 1.0, 7.0, 0.04, 'archwindow#e0d0a0', { wall: brick, frame: trim, depth: 0.25 }));
      b.box(s * 13 - 0.35, 0.5, z + 2.2, s * 13 + 0.55 * s + 0.35, 8.6, z + 2.9, brick);
    }
  }
  // the two bell towers and the central front
  b.box(-4, 0.5, 6, 4, 24, 10, brick, { top: false });
  b.pyramid(0, 24, 8, 8.4, 4.4, 4.5, 'tile#a8503a');
  for (const x of [-7.5, 7.5]) {
    b.box(x - 3.6, 0.5, 4, x + 3.6, 31, 11, brick, { top: false });
    for (const [dx, dz] of [[-3.6, 4], [3.6, 4], [-3.6, 11], [3.6, 11]]) b.box(x + dx - 0.4, 0.5, dz - 0.4, x + dx + 0.4, 31.8, dz + 0.4, trim);
    for (const y of [10.5, 20.5, 30.6]) b.box(x - 4.1, y, 3.5, x + 4.1, y + 0.5, 11.5, trim);
    for (const [y0, y1] of [[13, 19], [22.5, 29]]) for (const o of [-1.5, 1.5]) b.opening(x + o - 0.75, y0, x + o + 0.75, y1, 11.02, 'lattice#4a3428', { wall: brick, frame: trim, depth: 0.25 });
    b.opening(x - 1.4, 0.5, x + 1.4, 6, 11.02, 'door#5a3420', { wall: brick, frame: trim, depth: 0.5, sill: false });
    // slender zinc spire with its cross
    b.pyramid(x, 31.8, 7.5, 6.6, 6.6, 4.2, spire);
    b.pyramid(x, 34.6, 7.5, 3.8, 3.8, 15, spire);
    b.beam(V(x, 49, 7.5), V(x, 51.4, 7.5), 0.16, 'metal#e8e4d8').beam(V(x - 0.6, 50.6, 7.5), V(x + 0.6, 50.6, 7.5), 0.14, 'metal#e8e4d8');
  }
  b.opening(-2, 0.5, 2, 8, 10.02, 'door#5a3420', { wall: brick, frame: trim, depth: 0.6, sill: false });
  b.mesh(new THREE.TorusGeometry(2.3, 0.32, 6, 30), trim, new THREE.Matrix4().makeTranslation(0, 15.5, 10.1));
  b.mesh(new THREE.CircleGeometry(2.25, 30), { l: 'glass', c: '#8ca0c8', glow: 0.85 }, new THREE.Matrix4().makeTranslation(0, 15.5, 10.05));
  for (let i = 0; i < 8; i++) b.beam(V(-2.3 * Math.cos(i * 0.393), 15.5 - 2.3 * Math.sin(i * 0.393), 10.14), V(2.3 * Math.cos(i * 0.393), 15.5 + 2.3 * Math.sin(i * 0.393), 10.14), 0.1, trim);
  // the statue of Our Lady in the little garden before the doors
  b.lathe(0, 0.5, 16, [[1.6, 0], [1.2, 1.0], [0.8, 1.2], [0.75, 2.6]], 'stone#b0685a', { seg: 14 });
  b.lathe(0, 3.1, 16, [[0.62, 0], [0.45, 1.1], [0.34, 2.0], [0.26, 2.35], [0.14, 2.45]], 'marble#f4f2ea', { seg: 14 });
  blob(b, 0, 5.8, 16, 0.22, 0.28, 0.22, 'marble#f4f2ea');
  for (let i = 0; i < 90; i++) { const a = i * 2.39996, r = 2.2 + (i % 5) * 0.35; blob(b, Math.cos(a) * r, 0.62, 16 + Math.sin(a) * r, 0.2, 0.18, 0.2, i % 3 === 0 ? 'paint#e8c030' : 'leaf#3c6a22'); }
}
// the Central Post Office: ochre French front with a great arch and clock
function postOffice(b, sign) {
  const wall = 'plaster#eab458', trim = 'paint#f8f0dc';
  b.box(-22, -1, -14, 22, 0.6, 8, 'stone#b8ac94');
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 6.5 : -21, x1 = s > 0 ? 21 : -6.5;
    b.box(x0, 0.6, -12, x1, 11.4, 0, wall);
    archRow(b, x0, x1, 0.6, 0.02, 4, { wall, h: 5.6, fill: 'shutters#3c6c54' });
    archRow(b, x0, x1, 6.2, 0.02, 4, { wall, h: 5.0, fill: 'archwindow#d8c8a0' });
    b.hip((x0 + x1) / 2, 11.6, -6, x1 - x0, 12, 2.6, 'tile#b05438', { over: 0.5 });
  }
  b.box(-6.5, 0.6, -13, 6.5, 14, 1.6, wall);
  b.opening(-3.6, 0.6, 3.6, 8.6, 1.62, 'archwindow#e8d8a8', { wall, frame: trim, depth: 0.7, sill: false });
  b.mesh(new THREE.TorusGeometry(3.9, 0.34, 6, 30, Math.PI), trim, new THREE.Matrix4().makeTranslation(0, 6.9, 1.9));
  for (const x of [-5.6, 5.6]) b.box(x - 0.55, 0.6, 1.4, x + 0.55, 13, 2.3, trim);
  b.box(-6.9, 9.6, 1.3, 6.9, 10.2, 2.4, trim);
  // the clock
  b.mesh(new THREE.CircleGeometry(1.25, 28), { l: 'paint', c: '#fbf7e8', glow: 0.35 }, new THREE.Matrix4().makeTranslation(0, 11.8, 1.7));
  b.mesh(new THREE.TorusGeometry(1.32, 0.17, 6, 28), 'metal#3a3428', new THREE.Matrix4().makeTranslation(0, 11.8, 1.72));
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.beam(V(Math.sin(a) * 0.95, 11.8 + Math.cos(a) * 0.95, 1.76), V(Math.sin(a) * 1.15, 11.8 + Math.cos(a) * 1.15, 1.76), 0.06, 'paint#1a1a1a'); }
  b.beam(V(0, 11.8, 1.8), V(0.55, 12.2, 1.8), 0.09, 'paint#1a1a1a').beam(V(0, 11.8, 1.8), V(-0.05, 12.75, 1.8), 0.07, 'paint#1a1a1a');
  b.hip(0, 14, -5.7, 13, 14.5, 3.6, 'tile#b05438', { over: 0.4 });
  b.sign(sign, 0, 9.05, 2.42, { width: 8.6 });
}
// City Hall: ornate ochre front with a clock tower, red roofs and red-and-gold
function cityHall(b, flag) {
  const wall = 'plaster#f0c870', trim = 'paint#faf3e0';
  b.box(-28, -1, -12, 28, 0.8, 8, 'stone#c0b49c');
  for (const [x0, x1, h, z] of [[-26, -15, 11.5, 1], [-15, -5, 9.6, 0], [5, 15, 9.6, 0], [15, 26, 11.5, 1]]) {
    b.box(x0, 0.8, -10, x1, h, z, wall);
    archRow(b, x0, x1, 0.8, z + 0.02, 3, { wall, h: 4.6, fill: 'door#6a4a30' });
    archRow(b, x0, x1, 5.4, z + 0.02, 3, { wall, h: h - 5.4, fill: 'archwindow#d8c8a0' });
    b.hip((x0 + x1) / 2, h + 0.2, (z - 10) / 2, x1 - x0, z + 10, 2.8, 'tile#b4482c', { over: 0.45 });
  }
  b.box(-5, 0.8, -10, 5, 14, 2, wall);
  archRow(b, -5, 5, 0.8, 2.02, 3, { wall, h: 4.8, fill: 'door#6a4a30' });
  archRow(b, -5, 5, 5.6, 2.02, 3, { wall, h: 4.6, fill: 'archwindow#d8c8a0' });
  b.gable(0, 14, 0.4, 10.4, 3.6, 3, 'tile#b4482c', { over: 0.3, wall: trim });
  b.box(-2.6, 14, -5, 2.6, 21, 0.2, wall);
  b.mesh(new THREE.CircleGeometry(1.1, 24), { l: 'paint', c: '#fbf7e8', glow: 0.4 }, new THREE.Matrix4().makeTranslation(0, 18.6, 0.25));
  b.mesh(new THREE.TorusGeometry(1.18, 0.15, 5, 24), 'metal#4a3c20', new THREE.Matrix4().makeTranslation(0, 18.6, 0.27));
  b.beam(V(0, 18.6, 0.32), V(0.6, 18.9, 0.32), 0.07, 'paint#222').beam(V(0, 18.6, 0.32), V(0, 19.45, 0.32), 0.06, 'paint#222');
  b.box(-3, 21, -5.4, 3, 21.6, 0.6, trim);
  b.lathe(0, 21.6, -2.4, [[2.6, 0], [2.4, 1.2], [1.6, 2.4], [0.3, 3.2], [0.1, 4.6]], 'tile#b4482c', { seg: 16 });
  b.at(0, 0, -2.4, 0, () => flagPole(b, flag, 27));
  for (const x of [-14, -7, 7, 14]) b.at(x, 0, 5.5, 0, () => flagPole(b, flag, 7));
}
// Saigon Opera House: cream front under a great half-dome arch
function operaHouse(b) {
  const wall = 'plaster#f2e6cc', trim = 'paint#fbf8ee';
  b.box(-16, -1, -22, 16, 1.6, 8, 'stone#cabfa8');
  for (let i = 0; i < 5; i++) b.box(-9 + i * 0.2, i * 0.32, 8 - i * 0.5, 9 - i * 0.2, (i + 1) * 0.32, 10.5 - i * 0.5, 'stone#d8d0bc');
  b.box(-14, 1.6, -20, 14, 13, 3, wall);
  for (const s of [-1, 1]) {
    archRow(b, s > 0 ? 7 : -14, s > 0 ? 14 : -7, 1.6, 3.02, 2, { wall, h: 5.6 });
    archRow(b, s > 0 ? 7 : -14, s > 0 ? 14 : -7, 7.2, 3.02, 2, { wall, h: 5.4 });
  }
  b.box(-7, 1.6, -19, 7, 14.5, 4.4, wall);
  b.opening(-4.6, 1.6, 4.6, 12.8, 4.42, 'archwindow#e8d090', { wall, frame: trim, depth: 1.0, sill: false });
  b.mesh(new THREE.TorusGeometry(5.1, 0.5, 7, 34, Math.PI), trim, new THREE.Matrix4().makeTranslation(0, 10.4, 4.9));
  b.mesh(new THREE.TorusGeometry(5.9, 0.25, 6, 34, Math.PI), 'paint#e8d8b0', new THREE.Matrix4().makeTranslation(0, 10.4, 4.7));
  for (const x of [-6.2, -4.9, 4.9, 6.2]) b.cyl(x, 1.6, 5.4, 0.32, 0.28, 8.6, trim, { seg: 10 });
  b.box(-7.2, 10.2, 4.3, -4.3, 10.9, 6, trim).box(4.3, 10.2, 4.3, 7.2, 10.9, 6, trim);
  b.gable(0, 16.2, -0.4, 14.6, 9.6, 3.4, 'tile#a8583c', { over: 0.3, wall: trim });
  b.box(-7.3, 14.5, -5.2, 7.3, 16.2, 4.7, wall);
  b.hip(0, 13.2, -12, 28, 16, 3.8, 'tile#a8583c', { over: 0.4 });
  for (const x of [-12, 12]) { blob(b, x, 14.3, 3, 0.5, 1.1, 0.5, 'marble#f0ebde'); b.box(x - 0.6, 13, 2.4, x + 0.6, 13.6, 3.6, trim); }
}
// Bến Thành market: long low hall with the clock tower over its main gate
function benThanh(b, sign) {
  const wall = 'plaster#efe0b8', trim = 'paint#8c5a36';
  b.box(-26, -1, -16, 26, 0.3, 8, 'paving#bcb4a2');
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? 6 : -25, x1 = s > 0 ? 25 : -6;
    b.box(x0, 0.3, -14, x1, 5.2, 2, wall);
    b.facade({ x0, x1, y0: 0.3, z: 3.4, floors: 1, fh: 4, bays: 6, wall, shop: true, frame: trim, cornice: false });
    b.box(x0, 4.3, 2, x1, 4.7, 4.6, 'tile#b05c38', { bottom: true });
    b.hip((x0 + x1) / 2, 5.2, -6, x1 - x0, 16, 3.6, 'tile#b05c38', { over: 0.5 });
  }
  b.box(-6, 0.3, -12, 6, 10.5, 5, wall);
  b.opening(-3.2, 0.3, 3.2, 7.4, 5.02, 'door#4a3424', { wall, frame: trim, depth: 0.8, sill: false });
  b.mesh(new THREE.TorusGeometry(3.45, 0.3, 6, 26, Math.PI), trim, new THREE.Matrix4().makeTranslation(0, 5.9, 5.2));
  b.sign(sign, 0, 8.55, 5.1, { width: 9.6, edge: 'metal#3a2a1a' });
  b.hip(0, 10.5, -3.4, 12.4, 17.4, 2.6, 'tile#b05c38', { over: 0.5 });
  // the square clock tower with a face on every side
  b.box(-2.3, 10.5, 0.2, 2.3, 17, 4.8, wall);
  for (const [x, z, ry] of [[0, 4.82, 0], [2.32, 2.5, Math.PI / 2], [-2.32, 2.5, -Math.PI / 2], [0, 0.18, Math.PI]]) {
    b.at(x, 14.6, z, ry, () => {
      b.mesh(new THREE.CircleGeometry(1.35, 26), { l: 'paint', c: '#fbf7e8', glow: 0.55 }, new THREE.Matrix4().makeTranslation(0, 0, 0.02));
      b.mesh(new THREE.TorusGeometry(1.42, 0.16, 5, 26), 'metal#3a2c18', new THREE.Matrix4().makeTranslation(0, 0, 0.04));
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; b.beam(V(Math.sin(a) * 1.0, Math.cos(a) * 1.0, 0.08), V(Math.sin(a) * 1.22, Math.cos(a) * 1.22, 0.08), 0.07, 'paint#1a1a1a'); }
      b.beam(V(0, 0, 0.1), V(-0.6, 0.35, 0.1), 0.1, 'paint#1a1a1a').beam(V(0, 0, 0.1), V(0.05, 1.0, 0.1), 0.07, 'paint#1a1a1a');
    });
  }
  b.box(-2.8, 17, -0.3, 2.8, 17.5, 5.3, trim);
  b.pyramid(0, 17.5, 2.5, 5.4, 5.4, 2.8, 'tile#b05c38');
  b.beam(V(0, 20.3, 2.5), V(0, 22, 2.5), 0.12, 'metal#d8b450');
}
// the street wall of Đồng Khởi and Nguyễn Huệ: French-era shop blocks with shutters and iron
// balconies, pale stone and glass newer ones between them. Windows on the flanks too, since the
// driver meets each block corner first. style 0 colonial, 1 pale mid-rise, 2 art deco, 3 glazed
const SG_BLOCKS = [
  { w: 14.4, floors: 3, style: 0, wall: '#ecd29a', trim: '#f8f0dc', shut: '#3c6c54' },
  { w: 12.6, floors: 5, style: 1, wall: '#eee9dc', trim: '#c9c2b0', shut: '#54646c' },
  { w: 15.6, floors: 4, style: 2, wall: '#d9b48a', trim: '#f4e6cc', shut: '#6a4a34' },
  { w: 13.2, floors: 4, style: 0, wall: '#f4ecd6', trim: '#fbf6ea', shut: '#7c3c2c' },
  { w: 14.8, floors: 5, style: 3, wall: '#c9ccc8', trim: '#8c949c', shut: '#40505c' },
  { w: 11.8, floors: 3, style: 2, wall: '#cfdcc4', trim: '#f6f2e4', shut: '#4a6a62' },
];
function colonial(b, rnd, signs, v, far = false) {
  const o = SG_BLOCKS[v], { w, floors, style } = o, d = 9, gf = 4.3, fh = 3.5, H = gf + (floors - 1) * fh;
  const wall = `plaster${o.wall}`, trim = `paint${o.trim}`, iron = 'metal#2a2e32';
  b.box(-w / 2, -1.2, -d, w / 2, 0.16, 0.5, 'paving#b8b0a0');
  if (far) {
    b.box(-w / 2, 0.16, -d, w / 2, H, -0.02, wall);
    for (let j = 1; j < floors; j++) { const y = gf + (j - 1) * fh; for (let i = 0; i < 5; i++) { const x = -w / 2 + (i + 0.5) * w / 5; b.quad(V(x - 0.7, y + 0.6, 0.02), V(x + 0.7, y + 0.6, 0.02), V(x + 0.7, y + 2.8, 0.02), V(x - 0.7, y + 2.8, 0.02), style === 3 ? 'glass#7c98ac' : 'window'); } b.box(-w / 2, y - 0.14, -0.05, w / 2, y + 0.1, 0.6, trim); }
    b.quad(V(-w / 2 + 0.3, 0.2, 0.02), V(w / 2 - 0.3, 0.2, 0.02), V(w / 2 - 0.3, 3.3, 0.02), V(-w / 2 + 0.3, 3.3, 0.02), 'shop');
    if (style === 0) b.hip(0, H, -d / 2, w - 0.4, d, 2.4, 'tile#a85438', { over: 0.35 });
    return;
  }
  const bays = Math.max(4, Math.round(w / 2.6));
  // ground floor: lit shop windows behind a canvas awning
  b.facade({ x0: -w / 2, x1: w / 2, y0: 0.16, z: 0, floors: 1, fh: gf - 0.16, bays: 3, wall: { l: 'plaster', c: o.wall, glow: 0.14 }, shop: true, frame: trim, cornice: false });
  const sign = signs[(v * 2 + ((rnd() * 2) | 0)) % signs.length];
  b.sign(sign, 0, gf - 0.12, 0.3, { width: Math.min(6.4, w * 0.5), back: true });
  const awn = pick(rnd, ['#8a2c22', '#1f4c3c', '#2a3a5c', '#c8a45c']);
  for (const x of [-w / 3, w / 3]) b.quad(V(x - w / 7, gf - 1.25, 1.25), V(x + w / 7, gf - 1.25, 1.25), V(x + w / 7, gf - 0.55, 0.02), V(x - w / 7, gf - 0.55, 0.02), `fabric${awn}`, { double: true });
  b.box(-w / 2 - 0.05, gf - 0.55, -0.05, w / 2 + 0.05, gf - 0.3, 0.22, trim);
  const storeys = (x0, x1, n, front) => {
    for (let j = 1; j < floors; j++) {
      const y = gf + (j - 1) * fh, arched = style === 0 && j === floors - 1;
      b.facade({ x0, x1, y0: y, z: 0, floors: 1, fh, bays: n, wall,
        win: style === 3 ? 'glass#7c9cb4' : arched ? 'archwindow#d8c8a0' : style === 1 ? 'window' : `shutters${o.shut}`,
        ww: style === 3 ? 0.9 : style === 1 ? 0.62 : 0.5, wh: style === 3 ? 0.84 : 0.72, frame: trim, cornice: style !== 3 });
      if (!front) continue;
      if (style === 0 || (style === 2 && j === 1)) {
        b.box(x0 + 0.1, y - 0.12, 0, x1 - 0.1, y + 0.06, 0.85, trim, { bottom: true });
        b.railing(V(x0 + 0.16, y + 0.06, 0.8), V(x1 - 0.16, y + 0.06, 0.8), 0.92, iron, { gap: 0.26 });
      } else if (style === 2) b.box(x0, y + fh - 0.5, 0, x1, y + fh - 0.38, 0.7, trim, { bottom: true });
      else if (style === 1) for (let i = 0; i < n; i++) { const x = x0 + (i + 0.5) * (x1 - x0) / n; if ((i + j) % 2) { b.box(x - 0.8, y + 0.1, 0, x + 0.8, y + 0.2, 0.55, trim, { bottom: true }); b.railing(V(x - 0.75, y + 0.2, 0.5), V(x + 0.75, y + 0.2, 0.5), 0.85, 'metal#c8ccd0', { gap: 0.5 }); } }
    }
  };
  storeys(-w / 2, w / 2, bays, true);
  if (style === 2) for (let i = 0; i <= 3; i++) b.box(-w / 2 + i * w / 3 - 0.18, gf - 0.3, -0.02, -w / 2 + i * w / 3 + 0.18, H + 0.5, 0.28, trim);
  // the flanks, windowed like the front, and a plain back
  for (const s of [-1, 1]) b.at(s * w / 2, 0, -d / 2, s * Math.PI / 2, () => {
    b.facade({ x0: -d / 2, x1: d / 2, y0: 0.16, z: 0, floors: 1, fh: gf - 0.16, bays: 3, wall, win: 'window', ww: 0.6, wh: 0.6, frame: trim, cornice: false });
    storeys(-d / 2, d / 2, 3, false);
  });
  b.quad(V(w / 2, 0.16, -d), V(-w / 2, 0.16, -d), V(-w / 2, H, -d), V(w / 2, H, -d), wall);
  b.box(-w / 2 - 0.25, H, -d - 0.25, w / 2 + 0.25, H + 0.35, 0.3, trim);
  if (style === 0) {
    b.hip(0, H + 0.35, -d / 2, w - 0.4, d, 2.4, 'tile#a85438', { over: 0.35 });
    for (const x of [-w / 4, w / 4]) { b.box(x - 0.6, H + 0.5, -1.5, x + 0.6, H + 1.7, -0.7, wall); b.quad(V(x - 0.4, H + 0.7, -0.68), V(x + 0.4, H + 0.7, -0.68), V(x + 0.4, H + 1.5, -0.68), V(x - 0.4, H + 1.5, -0.68), 'window'); b.pyramid(x, H + 1.7, -1.1, 1.5, 1.1, 0.5, 'tile#8c3c2c'); }
  } else {
    b.box(-w / 2, H + 0.35, -0.2, w / 2, H + 1.2, 0.05, wall);
    // roof terrace: a pergola, planters, the stair head
    b.box(w / 4 - 1.4, H + 0.35, -d + 1, w / 4 + 1.4, H + 2.9, -d + 3.6, wall);
    for (let i = 0; i < 26; i++) blob(b, range(rnd, -w / 2 + 0.6, 0), H + 1.25, -0.55 - rnd() * 0.4, 0.42, 0.34, 0.34, 'leaf#3c6a22');
    for (const x of [-w / 2 + 1, -1]) for (const z of [-d + 1.5, -3]) b.beam(V(x, H + 0.35, z), V(x, H + 2.6, z), 0.1, trim);
    b.box(-w / 2 + 0.8, H + 2.6, -d + 1.3, -0.8, H + 2.72, -2.8, trim, { bottom: true });
  }
  for (let i = 0; i < 4; i++) { const x = -w / 2 + 1.2 + i * (w - 2.4) / 3; b.cyl(x, 0.16, 0.85, 0.24, 0.32, 0.42, 'paint#a85434', { seg: 9 }); blob(b, x, 0.82, 0.85, 0.36, 0.34, 0.36, 'leaf#3c6a22'); }
}
// a modern glass tower, plain and unbranded
function glassTower(b, rnd, { w = 18, floors = 30, tone = '#a8c4d8', crown = 0, round = false } = {}) {
  const fh = 3.4, H = floors * fh, d = w * 0.85, glass = { l: 'glass', c: tone, glow: 0.25, metal: 0.42, rough: 0.16 };
  // podium: stone, two floors of lit shops under a canopy, planting on its roof
  b.box(-w / 2 - 4, -1, -d / 2 - 4, w / 2 + 4, 8, d / 2 + 4, 'stone#d4cec0');
  b.facade({ x0: -w / 2 - 4, x1: w / 2 + 4, y0: 0.3, z: d / 2 + 4.05, floors: 1, fh: 4.4, bays: 6, wall: 'stone#d4cec0', shop: true, frame: 'metal#4a4e54', cornice: false });
  b.box(-w / 2 - 4.4, 4.7, d / 2 + 4, w / 2 + 4.4, 5.0, d / 2 + 6, 'metal#c8ccd0', { bottom: true });
  b.quad(V(-w / 2 - 3, 5.6, d / 2 + 4.06), V(w / 2 + 3, 5.6, d / 2 + 4.06), V(w / 2 + 3, 7.4, d / 2 + 4.06), V(-w / 2 - 3, 7.4, d / 2 + 4.06), 'window');
  for (let i = 0; i < 22; i++) blob(b, -w / 2 - 3 + i * (w + 6) / 21, 8.25, d / 2 + 3.2, 0.62, 0.5, 0.55, 'leaf#3c6a26');
  if (round) {
    const R = w * 0.5, y1 = 8 + H;
    b.lathe(0, 8, 0, [[R, 0], [R, H]], glass, { seg: 22 });
    for (let y = 8 + fh; y < y1; y += fh) b.lathe(0, y, 0, [[R + 0.22, 0], [R + 0.22, 0.34]], 'paint#eef0ee', { seg: 22 });
    b.cyl(0, y1, 0, R * 0.9, R * 0.9, 1.6, 'paint#eef0ee', { seg: 22 });
    b.cyl(0, y1 + 1.6, 0, R * 0.55, R * 0.4, 5, glass, { seg: 18 });
    b.beam(V(0, y1 + 6.6, 0), V(0, y1 + 16, 0), 0.4, 'metal#c8d0d8');
  } else {
    const steps = crown ? [[1, 0.62], [0.82, 0.84], [0.6, 1]] : [[1, 1]];
    let y0 = 8;
    for (const [k, top] of steps) {
      const hw = w * k / 2, hd = d * k / 2, y1 = 8 + H * top;
      b.box(-hw, y0, -hd, hw, y1, hd, glass);
      for (let y = y0 + fh; y < y1; y += fh) b.box(-hw - 0.08, y, -hd - 0.08, hw + 0.08, y + 0.3, hd + 0.08, 'paint#dce2e6');
      for (let x = -hw; x <= hw + 0.1; x += hw / 2) b.box(x - 0.12, y0, hd - 0.02, x + 0.12, y1 + 1.2, hd + 0.3, 'paint#eef0ee');
      for (const sx of [-1, 1]) for (let z = -hd; z <= hd + 0.1; z += hd) b.box(sx * hw - 0.3 * (sx > 0 ? 0 : -0.1) - 0.06, y0, z - 0.12, sx * hw + 0.24, y1 + 0.6, z + 0.12, 'paint#eef0ee');
      y0 = y1;
    }
    b.beam(V(0, y0, 0), V(0, y0 + 14, 0), 0.5, 'metal#c8d0d8');
  }
  for (let i = 0; i < 12; i++) blob(b, range(rnd, -w / 3, w / 3), 9 + range(rnd, 4, H - 4), (round ? w * 0.5 : d / 2) + 0.12, 0.5, 0.5, 0.1, { l: 'paint', c: '#ffe8a8', glow: 1.6 }, dot);
}
// Tết: a red banner stretched over the street
function tetBanner(b, sign, half) {
  for (const s of [-1, 1]) { b.cyl(s * (half + 0.6), -0.3, 0, 0.11, 0.09, 8, 'metal#b0b4b8', { seg: 8 }); b.sign(flagCache, s * (half + 0.6) - s * 0.75, 7.2, 0, { width: 1.4, back: true }); }
  b.beam(V(-half - 0.6, 6.4, 0), V(half + 0.6, 6.4, 0), 0.04, 'metal#888');
  b.sign(sign, 0, 5.85, 0.03, { width: Math.min(14, half * 1.5), back: true });
  for (let i = -6; i <= 6; i++) { const x = i * (half / 6.6); blob(b, x, 5.0 + (i % 2) * 0.15, 0, 0.28, 0.34, 0.28, { l: 'fabric', c: '#d81c14', glow: 0.55 }); b.beam(V(x, 6.4, 0), V(x, 5.3, 0), 0.02, 'paint#c89428'); b.beam(V(x, 4.66, 0), V(x, 4.3, 0), 0.06, 'fabric#e8a818'); }
}
let flagCache = null;
// Tết flower display: a stone bed with a blessing board and two kumquat trees in glazed pots
function flowerDisplay(b, rnd, board) {
  b.box(-1.8, -0.4, -6, 1.8, 0.25, 6, 'stone#d8d0c0').box(-1.6, 0.25, -5.8, 1.6, 0.34, 5.8, 'leaf#3c6a20');
  for (const z of [-4.2, 4.2]) {
    b.lathe(0, 0.3, z, [[0.3, 0], [0.5, 0.35], [0.46, 0.7]], 'paint#1c4c8c', { seg: 12 });
    b.cyl(0, 0.95, z, 0.07, 0.04, 0.8, 'wood#5a4030', { seg: 6 });
    for (let i = 0; i < 46; i++) { const a = rnd() * TAU, y = 1.15 + rnd() * 1.3, r = 0.55 * (1 - (y - 1) / 2.1); blob(b, Math.cos(a) * r, y, z + Math.sin(a) * r, 0.055, 0.055, 0.055, { l: 'paint', c: '#ff9a0c', glow: 0.2 }, dot); }
  }
  b.beam(V(-1.1, 0.3, 0), V(-1.1, 2.4, 0), 0.08, 'wood#8a2a18').beam(V(1.1, 0.3, 0), V(1.1, 2.4, 0), 0.08, 'wood#8a2a18');
  b.sign(board, 0, 2.55, 0, { width: 2.7, back: true });
}
// the planting of those beds: chrysanthemums, marigolds and roses in waves of colour, and the leaf
// of the kumquats
function flowerPlanting(soup, rnd) {
  for (let i = 0; i < 230; i++) {
    const x = range(rnd, -1.45, 1.45), z = range(rnd, -5.6, 5.6), wave = Math.sin(z * 1.1 + x * 0.8);
    const c = col(wave > 0.35 ? '#ffd21c' : wave < -0.35 ? '#f0382a' : (i % 2 ? '#fff8ee' : '#ff9a18'));
    const y = 0.44 + Math.max(0, 0.34 - Math.abs(x) * 0.22) + rnd() * 0.08;
    card(soup, LEAF.daisy, V(x, y, z), 0.5, 0.5, c, V(x, y - 0.5, z), rnd() * TAU, -1.15 - rnd() * 0.35);
    if (i % 4 === 0) card(soup, LEAF.bloom, V(x, y - 0.02, z), 0.44, 0.4, c, V(x, y - 0.4, z), rnd() * TAU, -0.2);
  }
  for (const z of [-4.2, 4.2]) for (let i = 0; i < 44; i++) {
    const a = rnd() * TAU, y = 1.1 + rnd() * 1.4, r = 0.5 * (1 - (y - 1) / 2.2) * Math.sqrt(rnd());
    card(soup, LEAF.broad, V(Math.cos(a) * r, y, z + Math.sin(a) * r), 0.46, 0.46, col(rnd() < 0.5 ? '#3c6a22' : '#4c7c28'), V(0, 1.7, z), rnd() * TAU, -0.3 - rnd() * 0.6);
  }
}
// the little Tết photo corner: a moon gate of red and gold, mai blossom in glazed jars, red packets
function tetCorner(b, rnd) {
  b.box(-2.1, 0, -0.55, 2.1, 0.12, 0.55, 'paving#c8b49a');
  for (let i = 0; i <= 18; i++) {
    const a = (i / 18) * Math.PI, c = ((i + 1) / 18) * Math.PI;
    if (i < 18) b.beam(V(Math.cos(a) * 1.55, 0.12 + Math.sin(a) * 2.1, 0), V(Math.cos(c) * 1.55, 0.12 + Math.sin(c) * 2.1, 0), 0.16, 'paint#c41a12');
    if (i % 2 === 1) blob(b, Math.cos(a) * 1.55, 0.12 + Math.sin(a) * 2.1, 0.12, 0.09, 0.09, 0.05, { l: 'paint', c: '#ffcf3c', glow: 0.5 }, dot);
  }
  for (const x of [-1.75, 1.75]) {
    b.lathe(x, 0.12, 0, [[0.17, 0], [0.36, 0.3], [0.3, 0.56], [0.2, 0.62]], 'paint#1c4c8c', { seg: 14 });
    for (let k = 0; k < 9; k++) {
      const tip = V(x + rnd() * 0.9 - 0.45, 1.2 + rnd() * 1.1, rnd() * 0.7 - 0.35);
      b.beam(V(x, 0.7, 0), tip, 0.022, 'wood#5a4030');
      for (let j = 0; j < 9; j++) { const q = V(x, 0.7, 0).lerp(tip, 0.35 + rnd() * 0.65).add(V(rnd() * 0.18 - 0.09, rnd() * 0.14 - 0.07, rnd() * 0.18 - 0.09)); blob(b, q.x, q.y, q.z, 0.045, 0.04, 0.045, 'paint#ffcc14', dot); }
    }
  }
  for (let i = 0; i < 7; i++) { const x = -0.9 + i * 0.3, y = 1.55 - (i % 2) * 0.25; b.beam(V(x, 2.0, 0), V(x, y + 0.1, 0), 0.008, 'paint#c89428'); b.box(x - 0.07, y - 0.13, -0.008, x + 0.07, y + 0.1, 0.008, 'paint#d81c14', { bottom: true }); }
}
// lion dance: the bright lion head, the cloth body over two dancers, and the drum
function lion(b, rnd, c1 = '#e8a40c', c2 = '#c81c14') {
  const fur = 'fabric#f6f2e6';
  blob(b, 0, 2.05, 0.95, 0.72, 0.64, 0.62, `paint${c1}`);
  blob(b, 0, 2.65, 1.05, 0.5, 0.3, 0.42, `paint${c2}`);
  blob(b, 0, 1.68, 1.42, 0.58, 0.18, 0.34, `paint${c2}`);
  blob(b, 0, 1.44, 1.36, 0.46, 0.12, 0.3, `paint${c1}`);
  for (let i = -5; i <= 5; i++) { blob(b, i * 0.1, 1.82 - Math.abs(i) * 0.012, 1.55, 0.05, 0.08, 0.05, fur); blob(b, i * 0.13, 2.42 + 0.02 * Math.abs(i), 1.5 - Math.abs(i) * 0.05, 0.1, 0.07, 0.07, fur); }
  for (const s of [-1, 1]) {
    blob(b, s * 0.33, 2.24, 1.49, 0.2, 0.22, 0.14, 'paint#fbfbf4'); blob(b, s * 0.33, 2.24, 1.62, 0.09, 0.1, 0.05, { l: 'paint', c: '#14100c', glow: 0 });
    blob(b, s * 0.62, 2.72, 0.75, 0.2, 0.3, 0.1, `paint${c2}`);
    for (let i = 0; i < 9; i++) blob(b, s * (0.7 + 0.02 * i), 2.55 - i * 0.12, 1.0 - i * 0.05, 0.12, 0.1, 0.12, fur);
  }
  b.cyl(0, 2.85, 1.2, 0.09, 0.02, 0.42, `paint${c1}`, { seg: 8 });
  blob(b, 0, 2.85, 1.45, 0.11, 0.11, 0.07, { l: 'metal', c: '#e8f0f4', metal: 0.9, rough: 0.1 });
  // the body cloth, scalloped, with two pairs of dancing legs under it
  for (let i = 0; i < 8; i++) {
    const z0 = 0.5 - i * 0.3, y = 1.75 + Math.sin(i * 0.8) * 0.18 - (i > 5 ? (i - 5) * 0.2 : 0), m = `fabric${i % 2 ? c1 : c2}`;
    for (const s of [-1, 1]) b.quad(V(0, y + 0.35, z0), V(0, y + 0.33, z0 - 0.3), V(s * 0.55, y - 0.45, z0 - 0.3), V(s * 0.55, y - 0.43, z0), m, { double: true });
    for (const s of [-1, 1]) blob(b, s * 0.55, y - 0.5, z0 - 0.15, 0.06, 0.12, 0.16, fur);
  }
  for (const z of [0.35, -1.35]) for (const s of [-1, 1]) { limb(b, V(s * 0.16, 1.1, z), V(s * 0.22, 0.55, z + 0.1), 0.13, `fabric${c1}`); limb(b, V(s * 0.22, 0.55, z + 0.1), V(s * 0.2, 0.08, z), 0.09, `fabric${c2}`); blob(b, s * 0.2, 0.06, z + 0.08, 0.1, 0.06, 0.17, fur); }
}
function lionDrum(b) {
  b.lathe(0, 0.55, 0, [[0.55, 0], [0.72, 0.35], [0.55, 0.72]], 'paint#b81c14', { seg: 16 });
  b.cyl(0, 1.27, 0, 0.55, 0.55, 0.03, 'fabric#e8d8b0', { seg: 16 });
  for (const s of [-1, 1]) b.beam(V(s * 0.5, 0, 0), V(s * 0.42, 0.75, 0), 0.07, 'wood#6a4428');
  for (const s of [-1, 1]) b.beam(V(s * 0.2, 1.55, -0.45), V(s * 0.12, 1.32, -0.12), 0.03, 'wood#c8a060');
}
// carrying pole with two baskets of fruit or snacks, the street vendor's shop
function ganh(b, rnd) {
  // the vendor's pole and two full baskets set down on the pavement, her low stool beside them
  b.beam(V(-0.95, 0.4, 0.12), V(0.95, 0.4, -0.12), 0.05, 'wood#a9885a');
  for (const s of [-1, 1]) {
    b.lathe(s * 0.9, 0.02, 0, [[0.24, 0], [0.36, 0.22], [0.38, 0.3]], 'thatch#b89458', { seg: 14 });
    for (let i = 0; i < 30; i++) blob(b, s * 0.9 + range(rnd, -0.25, 0.25), 0.32 + rnd() * 0.12, range(rnd, -0.25, 0.25), 0.085, 0.075, 0.085, s < 0 ? pick(rnd, ['paint#e8a41c', 'leaf#6c9c2a', 'paint#d83c2c']) : pick(rnd, ['fabric#f4f0e0', 'paint#e8d488']), dot);
  }
  b.lathe(0.1, 0, 0.75, [[0.19, 0], [0.13, 0.26], [0.16, 0.3], [0.01, 0.31]], `paint${pick(rnd, ['#c8322a', '#2c6cc0'])}`, { seg: 4, flat: true });
  b.lathe(0.05, 0.31, 0.75, [[0.3, 0], [0.02, 0.19]], 'thatch#f2e2b4', { seg: 14, flat: true });
}
// cà phê bệt: students on newspapers on the pavement with their iced coffee
function cafeBet(b, rnd) {
  // newspapers to sit on, little stools and the iced coffee left between them
  for (let i = 0; i < 9; i++) {
    const x = range(rnd, -3.6, 3.6), z = range(rnd, -1.4, 1.4), c = pick(rnd, ['#c8322a', '#2c6cc0', '#2e8a4c']);
    b.box(x - 0.3, 0.005, z - 0.28, x + 0.3, 0.02, z + 0.28, 'paint#d8d4c8');
    if (i % 2) b.lathe(x, 0.02, z, [[0.19, 0], [0.13, 0.26], [0.16, 0.3], [0.01, 0.31]], `paint${c}`, { seg: 4, flat: true });
    b.cyl(x + 0.45, 0, z + 0.2, 0.045, 0.055, 0.14, 'glass#8a5a30', { seg: 7 });
  }
  // the pushcart that serves them, under its umbrella
  b.box(4.1, 0.35, -1.1, 5.3, 1.05, -0.45, 'metal#c4c8cc', { bottom: true });
  wheel(b, 4.3, 0.24, -0.45, 0.24, 0.04); wheel(b, 5.1, 0.24, -0.45, 0.24, 0.04);
  for (let k = 0; k < 6; k++) b.cyl(4.25 + k * 0.18, 1.05, -0.75, 0.05, 0.05, 0.22, k % 2 ? 'glass#6a3a18' : 'glass#d8c8a0', { seg: 7 });
  b.cyl(4.7, 1.0, -1.05, 0.02, 0.02, 1.3, 'metal#9aa0a6', { seg: 5 });
  b.lathe(4.7, 2.15, -0.8, [[1.05, 0], [0.65, 0.2], [0.02, 0.34]], 'fabric#2c6cc0', { seg: 8, flat: true });
}
// the leaning single pylon of the new bridge over the river
function sgBridge(b) {
  const L = 300;
  b.box(-4, 7, -8, L, 8.6, 8, 'concrete#d0d4d8', { bottom: true });
  for (let x = 20; x < L; x += 36) b.box(x - 2.2, -6, -5, x + 2.2, 7, 5, 'concrete#c0c4c8');
  for (const z of [-7.8, 7.8]) b.railing(V(-4, 8.6, z), V(L, 8.6, z), 1.1, 'metal#e8ecf0', { gap: 6, post: 0.1 });
  const top = V(152, 96, 0), foot = V(118, 0, 0);
  for (const s of [-1, 1]) b.beam(V(foot.x, -4, s * 9), V(134, 52, s * 3.4), 3.4, 'paint#f0f2f4').beam(V(134, 52, s * 3.4), V(top.x, top.y, s * 0.6), 2.6, 'paint#f0f2f4');
  b.box(top.x - 2.4, 92, -1.8, top.x + 2.4, 100, 1.8, 'paint#f4f6f8');
  for (let i = 1; i <= 9; i++) for (const z of [-7, 7]) {
    b.beam(V(134 + i * 1.9, 52 + i * 4.6, z * 0.12), V(150 + i * 14.5, 8.8, z), 0.22, { l: 'paint', c: '#e8f0ff', glow: 0.55 });
    if (i < 8) b.beam(V(134 + i * 1.9, 52 + i * 4.6, z * 0.12), V(122 - i * 13.5, 8.8, z), 0.22, { l: 'paint', c: '#e8f0ff', glow: 0.55 });
  }
  blob(b, top.x, 101.5, 0, 1.4, 1.4, 1.4, { l: 'paint', c: '#ff3c2c', glow: 2.4 });
}
// the river water bus, yellow and white
function waterBus(b, flag) {
  b.hull(0, 0.1, 0, 20, 5.4, 1.3, 'paint#f2f0ea', { sheer: 0.5, rim: 'paint#f0b41c', stern: 0.75, seg: 14, deck: 'metal#a0a4a8' });
  for (const s of [-1, 1]) b.at(-1, 1.3, s * 2.3, s > 0 ? 0 : Math.PI, () => b.facade({ x0: -7, x1: 7, y0: 0, z: 0, floors: 1, fh: 2.3, bays: 8, wall: 'paint#f0b41c', win: 'window', ww: 0.84, wh: 0.66, frame: 'paint#f4f2ec', cornice: false }));
  b.box(-8.4, 3.6, -2.5, 6.6, 3.82, 2.5, 'paint#f2f0ea', { bottom: true });
  b.sign(flag, -9.3, 4.4, 0, { width: 1.2, back: false }).sign(flag, -9.3, 4.4, 0, { width: 1.2, back: false, ry: Math.PI });
  b.beam(V(-9.2, 1.4, 0), V(-9.2, 4.8, 0), 0.06, 'metal#c8ccd0');
}
// motorbikes without end: near ones in full, the rest as light shapes
function swarm(f, variants, { lanes, spacing = 6.5, back = 60, front = 220, near = 55, seed = 4 }) {
  const r = rng(seed), L = back + front, bikes = [];
  // Neighbouring lanes draw on different halves of the variants, so nobody rides beside a twin; a lane
  // keeps one pace (with a little surge), so nobody rides through the bike ahead either.
  lanes.forEach(([d, dir], lane) => {
    const half = variants.length >> 1, pace = (dir > 0 ? 8.6 : 9) + r() * 2.8;
    const first = bikes.length;
    let k = 0;
    for (let u = r() * spacing; u < L - 2.5; u += spacing * (0.45 + r() * 1.1)) {
      k = (k + 1 + ((r() * (half - 1)) | 0)) % half; // never the same bike twice running
      bikes.push({ u, d: d + (r() - 0.5) * 0.55, dir, v: pace, k: k * 2 + (lane & 1), phase: r() * 6 });
    }
    // ... nor where the stream joins up with itself
    const head = bikes[first], last = bikes.at(-1), before = bikes.at(-2);
    if (bikes.length - first > 2 && last.k === head.k) last.k = [0, 1, 2, 3].map((i) => i * 2 + (lane & 1)).find((q) => q !== head.k && q !== before.k);
  });
  const make = (geo, mat, cap, shadow) => {
    const m = new THREE.InstancedMesh(geo, mat, cap);
    m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0;
    f.group.add(m); f.own(m);
    return m;
  };
  const meshes = variants.map((v, k) => {
    const cap = bikes.filter((q) => q.k === k).length + 1;
    return [make(v.full[0], v.full[1], cap, true), make(v.mid[0], v.mid[1], cap, true), make(v.far[0], v.far[1], cap, false)];
  });
  const o = new THREE.Object3D();
  const update = ({ t = 0, s: here = 0 } = {}) => {
    meshes.forEach((m) => m.forEach((x) => { x.count = 0; }));
    for (const q of bikes) {
      const rel = ((((q.u + q.dir * q.v * t + 0.35 * Math.sin(t * 0.5 + q.phase) - here) % L) + L) % L) - back;
      const s = here + rel;
      if (s < 0) continue;
      const m = meshes[q.k][rel > -5 && rel < 8 ? 0 : rel > -16 && rel < Math.min(near, 32) ? 1 : 2];
      o.position.set(f.roadX(s) + q.d + Math.sin(t * 0.7 + q.phase) * 0.12, f.roadY(s) + 0.01, -(s - f.zero));
      o.rotation.set(0, f.heading(s) + (q.dir > 0 ? Math.PI : 0), 0);
      o.updateMatrix();
      m.setMatrixAt(m.count++, o.matrix);
    }
    meshes.forEach((m) => m.forEach((x) => { x.instanceMatrix.needsUpdate = true; }));
  };
  update({ t: 0, s: f.at });
  return update;
}

function sgInit(assets, kit) {
  const t = toolbox(assets, kit, 410);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  flagCache = flag;
  const sg = signSet(kit, [
    ['PHỞ BÒ · PHỞ GÀ', '#a8201c', '#ffe9a0'], ['CƠM TẤM SƯỜN BÌ CHẢ', '#1f5c9c'], ['HỦ TIẾU NAM VANG', '#0f6a50'], ['CÀ PHÊ SỮA ĐÁ', '#4a2a14', '#f4e8c0'],
    ['BÁNH MÌ THỊT', '#d8921c', '#2a1408'], ['SỬA XE · VÁ VỎ', '#1c3a6a', '#ffd35c'], ['TIỆM VÀNG KIM PHÁT', '#8a1410', '#ffd35c'], ['NHÀ THUỐC TÂY', '#1c7c4c'], ['ÁO DÀI MAY ĐO', '#5a1c5c', '#f8d8e8'],
  ]);
  const postSign = kit.sign({ w: 7, h: 0.8, lines: [{ t: 'BƯU ĐIỆN THÀNH PHỐ', size: 0.42, font: kit.fonts.serif }], bg: '#f8f0dc', fg: '#3a2a14', border: '#8a6a3a', lit: 0.3 });
  const marketSign = kit.sign({ w: 8, h: 1.1, lines: [{ t: 'CHỢ BẾN THÀNH', size: 0.6, font: kit.fonts.serif }], bg: '#2a1c10', fg: '#ffd35c', border: '#ffd35c', lit: 0.8 });
  const tet = kit.sign({ w: 12, h: 1.0, lines: [{ t: 'CHÚC MỪNG NĂM MỚI · XUÂN AN KHANG', size: 0.46, weight: 800 }], bg: '#c41410', fg: '#ffe25c', border: '#ffe25c', lit: 0.6, ppm: 90 });
  const board = kit.sign({ w: 2.7, h: 0.9, lines: [{ t: 'TẾT SUM VẦY', size: 0.4, font: kit.fonts.serif, weight: 800 }, { t: 'Đường hoa Nguyễn Huệ', size: 0.2 }], bg: '#a81410', fg: '#ffe25c', border: '#ffe25c', lit: 0.6 });

  t.forest('sg_sao', { species: 'sao', h: 22 });
  t.forest('sg_me', { species: 'tamarind', h: 11 });
  t.forest('sg_mai', { species: 'blossom', group: 'gold', h: 3.4, w: 1.1 });
  t.forest('sg_paper', { species: 'blossom', group: 'pink', h: 4.4, w: 1.05 });
  t.forest('sg_coco', { species: 'palm', h: 10.5 });
  t.forest('sg_bush', { species: 'bush', h: 0.85, w: 1.08 });

  for (let i = 0; i < 6; i++) t.make(`sg_house${i}`, (b) => {
    const o = { w: [4.2, 3.6, 5, 4.4, 3.8, 4.8][i], floors: [4, 3, 5, 3, 6, 4][i], colour: PASTEL[[0, 1, 2, 3, 4, 7][i]], sign: sg[[0, 1, 2, 3, 6, 4][i]], roof: i === 3 ? 'tile' : 'flat' };
    tubeHouse(b, rng(420 + i), o);
  });
  for (let i = 0; i < 6; i++) {
    const o = { w: [4.2, 3.6, 5, 4.4, 3.8, 4.8][i], floors: [4, 3, 5, 3, 6, 4][i], colour: PASTEL[[0, 1, 2, 3, 4, 7][i]], sign: sg[[0, 1, 2, 3, 6, 4][i]], roof: i === 3 ? 'tile' : 'flat' };
    const [lod] = kit.make((b) => tubeFar(b, o));
    parts[`sg_house${i}`].lod = lod;
  }
  const dk = [sg[8], sg[7], ...signSet(kit, [
    ['LỤA TƠ TẰM', '#6a1c38', '#f8e0b0'], ['TRANH SƠN MÀI', '#141414', '#e8b84c'], ['CÀ PHÊ PHIN', '#33502c', '#f4ecd0'], ['NHÀ SÁCH', '#f2ead6', '#7a1a14'], ['GỐM SỨ MỸ NGHỆ', '#1c4c6c', '#f4f0e0'],
  ])];
  for (let v = 0; v < SG_BLOCKS.length; v++) t.lod(`sg_colonial${v}`, (b) => colonial(b, rng(430 + v), dk, v), (b) => colonial(b, rng(430 + v), dk, v, true));
  for (let v = 0; v < 3; v++) t.make(`sg_tower${v}`, (b) => glassTower(b, rng(432 + v), { w: [20, 17, 22][v], floors: [28, 40, 20][v], tone: ['#a4c4dc', '#a8d0cc', '#d8dce0'][v], crown: v === 1 ? 1 : 0, round: v === 2 }));
  t.make('sg_cathedral', cathedral);
  t.make('sg_post', (b) => postOffice(b, postSign));
  t.make('sg_cityhall', (b) => cityHall(b, flag));
  t.make('sg_opera', operaHouse);
  t.make('sg_benthanh', (b) => benThanh(b, marketSign));
  t.make('sg_banner', (b) => tetBanner(b, tet, 8.9));
  for (let v = 0; v < 2; v++) t.make(`sg_flower${v}`, (b) => flowerDisplay(b, rng(440 + v), board));
  t.leaves('sg_blooms', (soup) => flowerPlanting(soup, rng(445)));
  t.make('sg_aodai', (b) => tetCorner(b, rng(442)));
  t.make('sg_lion0', (b) => lion(b, rng(443)));
  t.make('sg_lion1', (b) => lion(b, rng(444), '#e8301c', '#f4f0e4'));
  t.make('sg_drum', lionDrum);
  for (let v = 0; v < 2; v++) t.make(`sg_ganh${v}`, (b) => ganh(b, rng(445 + v)));
  t.make('sg_cafebet', (b) => cafeBet(b, rng(448)));
  for (let v = 0; v < 2; v++) t.make(`sg_stall${v}`, (b) => marketStall(b, sg[v ? 4 : 8], rng(450 + v), v + 1));
  t.make('sg_eat', (b) => eatery(b, rng(452)));
  t.make('sg_cart', (b) => foodCart(b, sg[4], rng(453)));
  t.make('sg_cart2', (b) => foodCart(b, sg[3], rng(454)));
  parts.sg_bikes = bikeRow(rng(455), 5);
  t.make('sg_pole', utilityPole);
  t.small('sg_lamp', (b) => streetLamp(b, { h: 8, arm: 1.8 }));
  t.make('sg_flag', (b) => flagPole(b, flag, 6));
  t.make('sg_quay', (b) => {
    b.box(-0.4, -6, -10, 0.4, 0.3, 10, 'stone#a8a294');
    b.railing(V(0, 0.3, -10), V(0, 0.3, 10), 1.0, 'metal#3a4650', { gap: 1.2, post: 0.07 });
  });
  t.make('sg_bridge', sgBridge);
  t.make('sg_waterbus', (b) => waterBus(b, flag));
  t.make('sg_cargo', cargoShip);
  t.make('sg_lotus', (b) => {
    // drifting water hyacinth, a constant sight on the Sài Gòn river
    const r = rng(456);
    for (let i = 0; i < 40; i++) { const x = range(r, -3, 3), z = range(r, -2, 2); b.tri(V(x, 0.02, z), V(x + 0.35, 0.16, z - 0.15), V(x + 0.3, 0.05, z + 0.3), 'leaf#4c7c24'); b.tri(V(x, 0.02, z), V(x - 0.3, 0.05, z + 0.25), V(x - 0.3, 0.14, z - 0.2), 'leaf#5c902c'); }
  });
  // motorbike variants for the swarm; the seeds are chosen so that no two riders dress alike
  // (the vehicle material picks the driver's and passenger's clothes from the seed)
  const WEAR = [0.3895, 0.0105, 0.2035, 0.3135, 0.0895, 0.2645, 0.2115, 0.0345];
  const variants = ['cub', 'scooter2', 'cub2', 'scooter', 'cubCargo', 'cub', 'cubBlossom', 'scooterBox'].map((type, i) => {
    const r = rng(470 + i), paint = pick(r, BODIES), paint2 = HELMETS[(i * 3) % HELMETS.length];
    const at = (lod) => vehiclePart(type, { paint, paint2, seed: WEAR[i], face: 1, lod });
    const full = at(0), mid = at(1), far = at(2);
    kit.own(full[0]); kit.own(mid[0]); kit.own(far[0]);
    return { full, mid, far };
  });

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      if (id === 'bason') {
        if (s % 20 === 10) f.put('sg_quay', s, 25.4, { y: f.roadY(s) - 0.3, rot: f.heading(s) });
        if (s % 27 === 8) f.put('sg_lotus', s, 32 + r() * 60, { y: f.level + 0.02, rot: r() * TAU });
        if (s % 80 === 33) f.put('sg_tower' + ((r() * 3) | 0), s, 320 + r() * 120, { y: 3, rot: r() });
      }
      if (s % 26 === 6 && id !== 'bason') f.put('sg_lamp', s, edge - 0.4, { y: f.roadY(s), rot: f.heading(s) + Math.PI * 1.5 });
      const houses = (side, gap, back = 0) => {
        if (s % 5 !== 2) return;
        const d = side * (edge + 6 + back);
        if (r() < gap && f.free(s, d, 2.6)) { f.put(`sg_house${(r() * 6) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 2.6, s + 2.6, d - 5, d + 5); }
      };
      if (id === 'bason') houses(-1, 0.9);
      if (id === 'hem' || id === 'benthanh') { houses(-1, 0.96); houses(1, 0.96); }
      if ((id === 'dongkhoi' || id === 'hue') && s % 16 === 8) for (const side of [-1, 1]) {
        const k = Math.round((s - 8) / 16), v = (((k * (side > 0 ? 5 : 1) + (side > 0 ? 2 : 0)) % SG_BLOCKS.length) + SG_BLOCKS.length) % SG_BLOCKS.length;
        const d = side * (edge + 1.3);
        if (f.free(s, d, 6.5)) { f.put(`sg_colonial${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.02 }); f.reserve(s - 7.8, s + 7.8, d + side * 0.2, d + side * 10); }
      }
      if ((id === 'hem' || id === 'benthanh') && s % 34 === 12) for (const side of [-1, 1]) {
        f.put('sg_pole', s, side * (edge - 0.3), { y: f.roadY(s) - 0.1, rot: f.heading(s) });
      }
      if (id === 'hem' && s % 34 === 12) for (const side of [-1, 1]) for (let i = 0; i < 7; i++) f.cable([s, side * (edge - 0.3 + (i % 3 - 1) * 0.4), f.roadY(s) + 7.6 + (i % 4) * 0.3], [s + 34, side * (edge - 0.3 + ((i + 1) % 3 - 1) * 0.4), f.roadY(s + 34) + 7.5 + ((i + 2) % 4) * 0.3], { sag: 0.4 + (i % 3) * 0.3, radius: 0.016, color: '#151515', parts: 7 });
      if ((id === 'hem' || id === 'benthanh' || id === 'bason') && s % 53 === 17) f.put('sg_bikes', s, -(edge - 0.9), { y: f.roadY(s) + 0.1, rot: f.heading(s) });
      if ((id === 'dongkhoi' || id === 'moi') && s % 110 === 41) for (const side of [-1, 1]) f.put('sg_tower' + ((r() * 3) | 0), s + r() * 30, side * (60 + r() * 70), { y: f.roadY(s) - 0.3, rot: r() * 0.6 });
      if (id === 'moi' && s % 46 === 7) for (const side of [-1, 1]) if (f.free(s, side * (edge + 24), 14)) {
        const k = Math.round((s - 7) / 46), v = (((k * 2 + (side > 0 ? 1 : 0)) % 3) + 3) % 3, d = side * (edge + 25 + r() * 16);
        f.put('sg_tower' + v, s, d, { face: 'road', y: f.roadY(s) - 0.3, scale: [1, 0.62 + r() * 0.55, 1] });
        f.reserve(s - 15, s + 15, d - 14, d + 14);
        if (r() < 0.6) f.put(`sg_colonial${r() < 0.5 ? 1 : 4}`, s + 23, side * (edge + 17), { face: 'road', y: f.roadY(s + 23) - 0.05 });
      }
    }
  };

  const along = (f, s) => f.heading(s) + Math.PI / 2;
  const boats = (f, list) => {
    const meshes = list.map((o) => mover(f, parts[o.part], o.s, o.d, f.level + (o.y || 0), o.rot));
    return ({ t: now }) => meshes.forEach((m, i) => {
      const o = list[i];
      const s = o.s + (o.drift || 0) * ((now + i * 37) % 100 - 50);
      m.position.set(f.roadX(s) + o.d, f.level + (o.y || 0) + 0.05 * Math.sin(now * 1.1 + i * 2), -(s - f.zero));
    });
  };
  const civic = (f, part, side, depth, ds = 14) => {
    const s = f.at + ds, d = side * (f.half + depth);
    f.put(part, s, d, { face: 'road', y: f.roadY(s) - 0.1 });
    f.reserve(s - 28, s + 28, d - 16, d + 16);
  };

  const events = {
    swarm(f) {
      return { update: swarm(f, variants, { lanes: [[7.25, 1], [8.3, 1], [-7.25, -1], [-8.3, -1]], spacing: 6 }) };
    },
    waterbus(f) { const up = boats(f, [{ part: 'sg_waterbus', s: f.at, d: 46, rot: along(f, f.at), y: -0.2, drift: 0.7 }, { part: 'sg_waterbus', s: f.at + 120, d: 96, rot: along(f, f.at) + Math.PI, y: -0.2, drift: -0.6 }]); return { update: up }; },
    thuthiem(f) { f.put('sg_bridge', f.at + 40, f.half + 30, { y: f.level - 1, rot: f.heading(f.at) + 0.2 }); },
    barges(f) { const up = boats(f, [{ part: 'sg_cargo', s: f.at + 30, d: 120, rot: along(f, f.at), y: -0.6, drift: 0.35 }]); return { update: up }; },
    banner(f) { f.put('sg_banner', f.at, 0, { y: f.roadY(f.at), rot: f.heading(f.at) }); },
    vendors(f) { for (let i = 0; i < 5; i++) f.put(`sg_ganh${i % 2}`, f.at + i * 11, (i % 2 ? -1 : 1) * (f.half + 1.4), { y: f.roadY(f.at + i * 11) + 0.1, rot: f.heading(f.at) + (i % 3 ? 0 : Math.PI) }); },
    cafebet(f) { for (let i = 0; i < 3; i++) f.put('sg_cafebet', f.at + i * 12, f.half + 2.6, { y: f.roadY(f.at + i * 12) + 0.1, rot: f.heading(f.at) - Math.PI / 2 }); },
    opera(f) { civic(f, 'sg_opera', -1, 25); },
    cathedral(f) { civic(f, 'sg_cathedral', -1, 32, 20); for (const ds of [-18, 56]) f.put('sg_sao', f.at + ds, -(f.half + 9), { y: f.roadY(f.at) - 0.2, rot: ds }); },
    postoffice(f) { civic(f, 'sg_post', 1, 22); },
    cityhall(f) { civic(f, 'sg_cityhall', -1, 30, 22); },
    flowerstreet(f) {
      for (let i = 0; i < 13; i++) for (const side of [-1, 1]) {
        const s = f.at + i * 14 + (side > 0 ? 7 : 0);
        f.put(`sg_flower${(i + (side > 0 ? 1 : 0)) % 2}`, s, side * (f.half + 3.4), { y: f.roadY(s) - 0.02, rot: f.heading(s) });
        f.put('sg_blooms', s, side * (f.half + 3.4), { y: f.roadY(s) - 0.02, rot: f.heading(s) + (i % 2) * Math.PI });
        f.put(i % 3 ? 'sg_mai' : 'sg_paper', s + 7, side * (f.half + 3.6), { y: f.roadY(s) - 0.1, rot: i, scale: 0.9 });
      }
      f.reserve(f.at - 8, f.at + 190, -(f.half + 7), -f.half); f.reserve(f.at - 8, f.at + 190, f.half, f.half + 7);
    },
    aodai(f) { for (let i = 0; i < 4; i++) { const side = i % 2 ? -1 : 1; f.put('sg_aodai', f.at + i * 12, side * (f.half + 1.5), { y: f.roadY(f.at + i * 12) + 0.02, rot: f.facing(f.at, side) }); } },
    liondance(f) {
      const lions = [[0, 5.6, 'sg_lion0'], [9, 5.2, 'sg_lion1']].map(([ds, off, p]) => ({ s: f.at + ds, d: off + f.half - 2.6, m: mover(f, parts[p], f.at + ds, off + f.half - 2.6, f.roadY(f.at + ds), f.facing(f.at + ds, 1)) }));
      f.put('sg_drum', f.at + 17, f.half + 3.4, { y: f.roadY(f.at + 17), face: 'road' });
      return { update: ({ t: now }) => lions.forEach((l, i) => { const u = now * 2.6 + i * 2; l.m.position.y = f.roadY(l.s) + Math.abs(Math.sin(u)) * 0.45; l.m.rotation.y = f.facing(l.s, 1) + Math.sin(u * 0.53) * 0.6; l.m.rotation.z = Math.sin(u * 0.8) * 0.08; }) };
    },
    market(f) { civic(f, 'sg_benthanh', 1, 24, 24); for (let i = 0; i < 6; i++) f.put(`sg_stall${i % 2}`, f.at - 14 + i * 5, -(f.half + 4.2), { y: f.roadY(f.at) + 0.05, rot: f.heading(f.at) + Math.PI / 2 }); },
    tetmarket(f) {
      for (let i = 0; i < 12; i++) {
        const s = f.at + i * 5, d = f.half + 4.2;
        f.put(i % 3 === 0 ? `sg_stall${i % 2}` : i % 3 === 1 ? 'sg_mai' : 'sg_flower0', s, i % 3 === 2 ? d + 1 : d, { y: f.roadY(s) - 0.02, rot: i % 3 === 0 ? f.heading(s) - Math.PI / 2 : f.heading(s), scale: i % 3 === 2 ? 0.55 : 1 });
        if (i % 3 === 2) f.put('sg_blooms', s, d + 1, { y: f.roadY(s) - 0.02, rot: f.heading(s), scale: 0.55 });
      }
      f.reserve(f.at - 6, f.at + 62, f.half, f.half + 9);
    },
    pho(f) { for (let i = 0; i < 4; i++) f.put('sg_eat', f.at + i * 6, f.half + 2.9, { face: 'road', y: f.roadY(f.at + i * 6) + 0.06 }); f.put('sg_cart', f.at + 26, f.half + 2.6, { face: 'road', y: f.roadY(f.at + 26) + 0.1 }); },
    comtam(f) { for (let i = 0; i < 3; i++) f.put('sg_eat', f.at + i * 6.5, -(f.half + 2.9), { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.06 }); },
    banhmi(f) { f.put('sg_cart', f.at, f.half + 2.2, { face: 'road', y: f.roadY(f.at) + 0.1 }); f.put('sg_cart2', f.at + 16, -(f.half + 2.2), { face: 'road', y: f.roadY(f.at + 16) + 0.1 }); },
    bikeshop(f) { for (let i = 0; i < 2; i++) f.put('sg_bikes', f.at + i * 7, f.half + 1.4, { y: f.roadY(f.at + i * 7) + 0.1, rot: f.heading(f.at) }); f.build((b) => { for (let k = 0; k < 4; k++) b.cyl(0.7, k * 0.12, 0.2, 0.28, 0.28, 0.11, 'paint#151515', { seg: 14 }); b.box(-0.5, 0, -0.2, 0.1, 0.34, 0.2, 'paint#b8281c'); }, f.at + 12, f.half + 2.6, { y: f.roadY(f.at + 12) + 0.1, rot: -1.5 }); },
    skytower(f) { f.put('sg_tower1', f.at + 60, -(f.half + 34), { face: 'road', y: f.roadY(f.at) - 0.3, scale: 1.35 }); f.put('sg_tower0', f.at + 130, f.half + 36, { face: 'road', y: f.roadY(f.at) - 0.3 }); f.reserve(f.at + 30, f.at + 160, -60, -20); },
    fireworks(f) {
      const up = fireworks(f, [{ s: f.at + 110, d: -60, y: 105 }, { s: f.at + 180, d: 40, y: 125 }, { s: f.at + 260, d: -20, y: 95 }, { s: f.at + 150, d: 90, y: 90 }]);
      return { update: up };
    },
    flags(f) { for (let i = 0; i < 9; i++) for (const s of [-1, 1]) f.put('sg_flag', f.at + i * 8, s * (f.half + 0.7), { y: f.roadY(f.at + i * 8), rot: f.heading(f.at) }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      b.skyline({ seed: 81, count: 420, height: [14, 150], width: [14, 30], colours: ['#c8ccd0', '#dcd4c4', '#a4b4c4', '#e8e0d0', '#b8a898'], haze: 0.38, spread: 2.6, near: 920, depth: 620, spires: 0.02 });
      b.skyline({ seed: 82, count: 260, height: [10, 60], width: [16, 40], colours: ['#c4b8a4', '#d4c8b8', '#a89c90'], haze: 0.55, spread: 3.14, near: 1500, depth: 700 });
    },
  };
}

const SG_GROUND = { verge: ['paving', [0.86, 0.8, 0.72]], land: ['paving', [0.68, 0.65, 0.6]], shore: ['soil', [0.55, 0.5, 0.42]] };

const SAIGON = {
  id: 'vn-saigon',
  country: 'Việt Nam', name: 'TP. Hồ Chí Minh', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Sài Gòn ngày Tết: dòng xe máy, Nhà thờ Đức Bà, Bưu điện, đường hoa và chợ Bến Thành',
  kind: ['city'],
  season: 'spring',
  road: { lanes: 4, laneWidth: 3.25, shoulder: 2.4, surface: 'asphalt', bend: 0.35, height: SG_H, markings: { centre: 'double-yellow', edge: 'white' } },
  water: { level: 0, color: '#6c6444', mix: 0.8, waves: 0.2 },
  times: { dawn: 3, day: 3, sunset: 4, night: 4 },
  weather: { clear: 8, overcast: 2, rain: 1, storm: 0.3, snow: 0, fog: 0.2 },
  air: { tint: '#d4ccbc', mix: 0.18, near: 180, far: 1900 },
  life: [],
  traffic: { density: 0.75, mix: { scooter: 16, moto: 4, taxi: 2, sedan: 1.2, suv: 1.2, minivan: 0.8, bus: 0.8, boxtruck: 0.4 }, local: [] },
  people: { density: 0.95, dress: ['mũ bảo hiểm và khẩu trang', 'áo khoác chống nắng', 'áo dài ngày Tết', 'nón lá', 'áo sơ mi'], activities: ['đi xe máy', 'gánh hàng rong', 'uống cà phê bệt', 'chụp ảnh đường hoa', 'xem múa lân', 'mua hoa Tết'] },
  signs: { style: 'vienna', lang: 'vi', name: 'TP. HỒ CHÍ MINH', alt: 'Quận 1' },
  authentic: {
    swarm: 'Dòng xe máy dày đặc đặc trưng của Sài Gòn',
    waterbus: 'Buýt đường sông Sài Gòn',
    thuthiem: 'Cầu Ba Son một trụ nghiêng nối sang Thủ Thiêm',
    barges: 'Tàu chở hàng và lục bình trên sông Sài Gòn',
    banner: 'Băng rôn đỏ chúc Tết và đèn lồng đỏ giăng ngang đường',
    vendors: 'Gánh hàng rong với đôi quang gánh',
    cafebet: 'Cà phê bệt trên vỉa hè công viên trung tâm',
    opera: 'Nhà hát Thành phố trên đường Đồng Khởi',
    cathedral: 'Nhà thờ Đức Bà bằng gạch đỏ với hai tháp chuông',
    postoffice: 'Bưu điện Trung tâm Sài Gòn màu vàng với đồng hồ',
    cityhall: 'Trụ sở Ủy ban nhân dân Thành phố với tháp đồng hồ',
    flowerstreet: 'Đường hoa Nguyễn Huệ ngày Tết với mai vàng, quất, cúc',
    aodai: 'Người Sài Gòn mặc áo dài chụp ảnh Tết',
    liondance: 'Múa lân ngày Tết',
    market: 'Chợ Bến Thành với tháp đồng hồ',
    tetmarket: 'Chợ hoa Tết ven đường',
    pho: 'Quán phở vỉa hè ghế nhựa',
    comtam: 'Quán cơm tấm Sài Gòn',
    banhmi: 'Xe bánh mì và cà phê sữa đá mang đi',
    bikeshop: 'Tiệm sửa xe máy vỉa hè',
    skytower: 'Cao ốc kính khu trung tâm',
    fireworks: 'Pháo hoa đêm giao thừa Tết Nguyên đán',
    flags: 'Cờ đỏ sao vàng ngày lễ',
    birds: 'Bồ câu trước Nhà thờ Đức Bà',
  },
  route: {
    length: 5800, limit: 40,
    zones: [{ from: 0, limit: 40 }, { from: 2000, limit: 30 }, { from: 2900, limit: 40 }],
    blend: 70,
    segments: [
      { at: 0, id: 'bason', name: 'Bến Bạch Đằng', terrain: sides(sgFlat, sgRiver), ground: SG_GROUND, pavement: 4.5, verge: 0.6,
        plants: [
          { kind: 'sg_coco', per100: 7, d: [17, 22], side: 'right', scale: [0.8, 1.1] },
          { kind: 'sg_paper', per100: 8, d: [15, 22], side: 'right', scale: [0.7, 1.0] },
          { kind: 'sg_me', per100: 5, d: [10.4, 11.4], side: 'left', scale: [0.6, 0.85] },
          { kind: 'sg_bush', per100: 30, d: [15, 23], side: 'right', scale: [0.7, 1.1] },
        ] },
      { at: 900, id: 'dongkhoi', name: 'Đồng Khởi · Công xã Paris', terrain: sides(sgFlat, sgFlat), ground: SG_GROUND, pavement: 5, verge: 0.4,
        plants: [
          { kind: 'sg_sao', per100: 10, d: [11.6, 14.6], scale: [0.7, 1.0] },
          { kind: 'sg_me', per100: 4, d: [24, 60], scale: [0.8, 1.1] },
        ] },
      { at: 1960, id: 'hue', name: 'Đường hoa Nguyễn Huệ', terrain: sides(sgFlat, sgFlat), ground: { ...SG_GROUND, pave: ['paving', [0.95, 0.88, 0.8]] }, pavement: 7, verge: 0.4,
        plants: [
          { kind: 'sg_me', per100: 6, d: [14.6, 16], scale: [0.7, 0.9] },
          { kind: 'sg_mai', per100: 4, d: [12.4, 14], scale: [0.8, 1.1] },
        ] },
      { at: 2900, id: 'benthanh', name: 'Chợ Bến Thành', terrain: sides(sgFlat, sgFlat), ground: SG_GROUND, pavement: 4.5, verge: 0.4,
        plants: [{ kind: 'sg_me', per100: 4, d: [10.4, 11.4], scale: [0.55, 0.8] }] },
      { at: 3700, id: 'hem', name: 'Phố nhà ống', terrain: sides(sgFlat, sgFlat), ground: SG_GROUND, pavement: 3.4, verge: 0.3,
        plants: [{ kind: 'sg_me', per100: 3, d: [9.8, 10.4], scale: [0.5, 0.7] }] },
      { at: 4900, id: 'moi', name: 'Khu cao ốc trung tâm', terrain: sides(sgFlat, sgFlat), ground: { ...SG_GROUND, land: ['meadow', [0.7, 0.9, 0.55]] }, pavement: 4.5, verge: 1.5,
        plants: [
          { kind: 'sg_me', per100: 8, d: [14, 18], scale: [0.6, 0.9] },
          { kind: 'sg_coco', per100: 6, d: [15, 19], scale: [0.8, 1.1] },
          { kind: 'sg_bush', per100: 40, d: [13.6, 15], scale: [0.7, 1.0] },
          { kind: 'sg_paper', per100: 5, d: [15, 18], scale: [0.6, 0.9] },
        ] },
    ],
    events: [
      { at: 80, span: 90, kind: 'waterbus', name: 'Sông Sài Gòn' },
      { at: 280, span: 90, kind: 'thuthiem', name: 'Cầu Ba Son', lead: 900 },
      { at: 470, span: 40, kind: 'barges', name: 'Lục bình trôi sông' },
      { at: 640, kind: 'banner', name: 'Chúc mừng năm mới' },
      { at: 780, span: 44, kind: 'vendors', name: 'Gánh hàng rong' },
      { at: 1000, span: 30, kind: 'opera', name: 'Nhà hát Thành phố', clear: [-48, -10] },
      { at: 1190, span: 30, kind: 'cafebet', name: 'Cà phê bệt', clear: [9, 15] },
      { at: 1420, span: 44, kind: 'cathedral', name: 'Nhà thờ Đức Bà', lead: 900, clear: [-62, -10] },
      { at: 1600, span: 28, kind: 'postoffice', name: 'Bưu điện Thành phố', clear: [10, 44] },
      { at: 1800, kind: 'birds', name: 'Bồ câu', params: { d: -26, count: 22, height: 9, color: '#c8ccd4', size: 0.34 } },
      { at: 1980, span: 44, kind: 'cityhall', name: 'Ủy ban Thành phố', lead: 900, clear: [-52, -10] },
      { at: 2150, span: 190, kind: 'flowerstreet', name: 'Đường hoa Nguyễn Huệ' },
      { at: 2440, span: 36, kind: 'aodai', name: 'Áo dài ngày xuân' },
      { at: 2640, span: 20, kind: 'liondance', name: 'Múa lân', clear: [8, 17] },
      { at: 2800, kind: 'banner', name: 'Phố Tết' },
      { at: 3000, span: 48, kind: 'market', name: 'Chợ Bến Thành', lead: 900, clear: [[10, 46], [-16, -9]] },
      { at: 3240, span: 60, kind: 'tetmarket', name: 'Chợ hoa Tết', clear: [9, 18] },
      { at: 3450, span: 44, kind: 'vendors', name: 'Hàng rong' },
      { at: 3640, span: 70, kind: 'flags', name: 'Phố cờ hoa' },
      { at: 3860, span: 30, kind: 'pho', name: 'Phở sáng', clear: [9, 15] },
      { at: 4080, span: 20, kind: 'comtam', name: 'Cơm tấm', clear: [-15, -9] },
      { at: 4300, span: 18, kind: 'banhmi', name: 'Bánh mì · cà phê', clear: [[-13, -9], [9, 13]] },
      { at: 4520, span: 24, kind: 'bikeshop', name: 'Tiệm sửa xe' },
      { at: 4720, kind: 'banner', name: 'Xuân an khang' },
      { at: 5000, span: 140, kind: 'skytower', name: 'Cao ốc trung tâm', lead: 900 },
      { at: 5270, span: 60, kind: 'vendors', name: 'Gánh hoa xuân' },
      { at: 5480, span: 40, kind: 'fireworks', name: 'Pháo hoa giao thừa', lead: 1100, trail: 320 },
      { at: 5800, kind: 'swarm', name: 'Dòng xe máy', lead: 5900, trail: 300 },
    ],
  },
  init: sgInit,
};

/* =====================================================================================
   ĐÀ LẠT in winter: misty pine hills, wild sunflowers, flower farms, Xuân Hương lake with
   swan boats and horse carriages, the three-gabled railway station and the night market.
   ===================================================================================== */
const DL_H = (s) => 2.6 + 22 * (1 - smooth(250, 2150, s)) + 8 * smooth(4150, 5100, s) + 0.5 * Math.sin(s / 90);
const dlHillL = (s, a, ry) => ry - 0.3 + smooth(6, 30, a) * (6 + 5 * fbm(s / 40, a / 20)) + smooth(30, 160, a) * (12 + 22 * ridged(s / 150, a / 110));
const dlHillR = (s, a, ry) => Math.max(1.0, ry - 0.3 - smooth(7, 60, a) * 13) + smooth(70, 240, a) * (16 + 24 * ridged(s / 130 + 5, a / 90));
const dlFarm = (s, a, ry) => ry - 0.3 - smooth(10, 60, a) * 1.2 + smooth(60, 220, a) * (14 + 18 * ridged(s / 120 + 2, a / 100));
const dlLake = (s, a, ry) => {
  if (a < 11) return ry - 0.3;
  if (a < 230) return lerp(ry - 0.6, -3, smooth(11, 17, a));
  return -3 + smooth(230, 262, a) * (ry + 3) + smooth(262, 420, a) * (30 + 26 * ridged(s / 160, a / 120));
};
const dlShore = (s, a, ry) => ry - 0.3 + smooth(26, 90, a) * (8 + 10 * ridged(s / 90, a / 60));
const dlTown = (s, a, ry) => ry - 0.3 + smooth(30, 80, a) * 4 * (1 + noise(s / 50, a / 40)) + smooth(90, 280, a) * (16 + 16 * ridged(s / 140, a / 100));

// hydrangea: fat heads of blue, violet and pink bloom over broad leaves
function hydrangea(soup, rnd) {
  const tones = ['#5c78d8', '#8a6cd0', '#d878b8', '#7ca8e8'];
  const t = tones[(rnd() * tones.length) | 0];
  bush(soup, rnd, { r: 0.75, h: 0.75, n: 14, colours: ['#38661e', '#4c7a28'] });
  for (let i = 0; i < 11; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.7, y = 0.66 + (0.7 - r) * 0.45 + rnd() * 0.12;
    for (let k = 0; k < 3; k++) card(soup, LEAF.hydra, V(Math.cos(a) * r, y, Math.sin(a) * r), 0.42, 0.42, col(i % 4 ? t : tones[(i + 1) % tones.length]), V(0, 0.2, 0), k * 1.05, -0.9 + k * 0.4, 0);
  }
}
// dã quỳ: the wild yellow sunflower that lines the hill roads in November and December
function daquy(soup, rnd, ox = 0, oz = 0) {
  bush(soup, rnd, { r: 1.1, h: 1.5, n: 24, x: ox, z: oz, colours: ['#46701e', '#5c8426', '#6c942e'] });
  for (let i = 0; i < 24; i++) {
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * 1.05, y = 0.9 + rnd() * 0.9;
    card(soup, LEAF.daisy, V(ox + Math.cos(a) * r, y, oz + Math.sin(a) * r), 0.34, 0.34, col(rnd() < 0.3 ? '#ffb400' : '#ffd012'), V(ox, -0.6, oz), a, -0.6, rnd() * 6);
  }
}
// Đà Lạt's growing houses: plastic film over steel, in the several shapes that cover the valleys
const film = (c, glow = 0.05) => ({ l: 'paint', c, rough: 0.25, metal: 0.25, glow });
// beds of what grows inside, seen through the open end and the rolled-up sides
function cropRows(b, rnd, x0, x1, z0, z1, { step = 1.15, h = 0.42, gap = 0.62, leaf = '#3c7020', flowers = null } = {}) {
  for (let x = x0; x <= x1 + 1e-3; x += step) {
    b.box(x - 0.3, -0.3, z0, x + 0.3, 0.12, z1, 'soil#5a3a28');
    for (let z = z0 + 0.2; z < z1; z += gap) {
      blob(b, x, h * 0.55, z + range(rnd, -0.1, 0.1), 0.27, h * range(rnd, 0.55, 0.9), 0.26, `leaf${leaf}`, dot);
      if (flowers && rnd() < 0.75) blob(b, x + range(rnd, -0.12, 0.12), h * range(rnd, 1.1, 1.45), z, 0.1, 0.08, 0.1, `paint${pick(rnd, flowers)}`, dot);
    }
  }
}
// film over a run of hoops: `prof` is the cross-section from one foot to the other, `lift` how far the sides are rolled up
function span(b, prof, L, { cx = 0, cover = film('#eef2ee'), alt = null, lift = 0, rib = 3, walls = [true, true], ends = ['open', 'closed'] } = {}) {
  const n = prof.length - 1, at = ([x, y], z, k = 1) => V(cx + x * k, y * k + (k > 1 ? 0.02 : 0), z);
  for (let i = 0; i < n; i++) {
    let p = prof[i], q = prof[i + 1];
    const side = i < n / 2 ? 0 : 1, low = Math.min(p[1], q[1]), high = Math.max(p[1], q[1]);
    if (!walls[side] && Math.abs(p[0] - q[0]) < 0.01) continue;
    if (walls[side] && high <= lift) continue;
    if (walls[side] && low < lift) { // the film starts at the roll
      const t = (lift - low) / (high - low), foot = p[1] < q[1] ? p : q, top = p[1] < q[1] ? q : p, cut = [foot[0] + (top[0] - foot[0]) * t, lift];
      if (p === foot) p = cut; else q = cut;
    }
    b.quad(at(p, L / 2), at(p, -L / 2), at(q, -L / 2), at(q, L / 2), alt && i % 3 === 1 ? alt : cover, { double: true });
  }
  for (let z = -L / 2; z <= L / 2 + 0.1; z += rib) for (let i = 0; i < n; i++) {
    if (!walls[i < n / 2 ? 0 : 1] && Math.abs(prof[i][0] - prof[i + 1][0]) < 0.01) continue;
    b.beam(at(prof[i], z, 1.008), at(prof[i + 1], z, 1.008), 0.07, 'metal#98a0a6');
  }
  prof.forEach(([x, y], i) => { // purlins run the length of the house
    if (i % 2 === 0 && y > lift) b.beam(at([x, y], L / 2, 1.006), at([x, y], -L / 2, 1.006), 0.05, 'metal#8a9298');
  });
  for (const side of [0, 1]) {
    if (!walls[side]) continue;
    const x = cx + prof[side ? n : 0][0];
    b.box(x - 0.1, -0.5, -L / 2, x + 0.1, 0.35, L / 2, 'concrete#a8a498');
    if (lift > 0.5) {
      const edge = side ? prof.findLast((p) => p[1] <= lift) || prof[n] : prof.findLast((p, i) => i <= n / 2 && p[1] <= lift) || prof[0];
      b.beam(V(cx + edge[0] * 1.015, lift, L / 2), V(cx + edge[0] * 1.015, lift, -L / 2), 0.2, film('#d8dcd6'));
    }
  }
  [L / 2, -L / 2].forEach((z, e) => {
    const kind = ends[e], door = 2.1;
    for (let i = 0; i < n; i++) {
      const p = prof[i], q = prof[i + 1];
      if (Math.abs(p[0] - q[0]) < 0.01) continue;
      // an open end keeps only the film above the doorway
      const foot = kind === 'open' ? Math.min(door, p[1], q[1]) : 0.1;
      b.quad(at(p, z), at(q, z), V(cx + q[0], foot, z), V(cx + p[0], foot, z), cover, { double: true });
    }
    const half = Math.abs(prof[0][0]);
    for (const x of kind === 'open' ? [-half, -half / 3, half / 3, half] : [-0.7, 0.7]) b.beam(V(cx + x, 0, z), V(cx + x, door, z), 0.08, 'metal#8a9298');
    b.beam(V(cx - (kind === 'open' ? half : 0.7), door, z), V(cx + (kind === 'open' ? half : 0.7), door, z), 0.08, 'metal#8a9298');
  });
}
const hoop = (R, H, foot, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [Math.cos(a) * R, Math.sin(a) * H + foot]; });
const gothic = (w, eave, peak) => {
  const h = w / 2, r = peak - eave, left = [[-h, 0.1], [-h, eave], [-h * 0.74, eave + r * 0.55], [-h * 0.4, eave + r * 0.86], [0, peak]];
  return [...left, ...left.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
};
// a round tunnel of roses, a three-bay gothic house of lilies, a tall gable house under shade net, a pair of low seedling tunnels
function greenhouse(b, rnd, v) {
  if (v === 0) {
    const L = 18;
    span(b, hoop(3.4, 2.9, 0.6), L, { alt: film('#dde6e4'), lift: 1.25 });
    cropRows(b, rnd, -2.4, 2.4, -L / 2 + 0.6, L / 2 - 0.5, { h: 0.6, flowers: ['#e83c6c', '#f4f0e8', '#e02818'] });
  } else if (v === 1) {
    const L = 20, w = 3.3, cover = film('#e6e8dc');
    for (let j = -1; j <= 1; j++) {
      span(b, gothic(w, 2.3, 3.7), L, { cx: j * w, cover, rib: 4, lift: j === 0 ? 0 : 1.1, walls: [j === -1, j === 1], ends: j === 0 ? ['open', 'closed'] : ['closed', 'closed'] });
      // the vent flap that stands open along each ridge
      b.quad(V(j * w, 3.72, L / 2 - 1), V(j * w, 3.72, -L / 2 + 1), V(j * w + 0.75, 3.78, -L / 2 + 1), V(j * w + 0.75, 3.78, L / 2 - 1), film('#cfd6d0'), { double: true });
    }
    for (const x of [-w / 2, w / 2]) b.box(x - 0.13, 2.22, -L / 2, x + 0.13, 2.36, L / 2, 'metal#8a9298');
    cropRows(b, rnd, -4.2, 4.2, -L / 2 + 0.6, L / 2 - 0.5, { step: 1.4, h: 0.75, gap: 0.85, leaf: '#4c8228', flowers: ['#ffd840', '#fff4d8', '#ff9a30'] });
  } else if (v === 2) {
    const L = 15, prof = [[-3.6, 0.1], [-3.6, 2.6], [-1.8, 3.45], [0, 4.3], [1.8, 3.45], [3.6, 2.6], [3.6, 0.1]];
    span(b, prof, L, { cover: film('#d3dee0'), lift: 1.7, rib: 2.5 });
    b.quad(V(-3.66, 2.68, L / 2 - 2), V(-3.66, 2.68, -L / 2), V(-0.04, 4.39, -L / 2), V(-0.04, 4.39, L / 2 - 2), 'fabric#2c3432', { double: true });
    cropRows(b, rnd, -2.9, 2.9, -L / 2 + 0.6, L / 2 - 0.5, { step: 0.96, h: 0.5, leaf: '#2f6a26', flowers: ['#d878b8', '#8a6cd0', '#f4f0e8'] });
  } else {
    const L = 13;
    for (const [j, c] of [[-1, '#e9e4d2'], [1, '#eef0ea']]) {
      span(b, hoop(1.55, 1.6, 0.25, 8), L - (j > 0 ? 2 : 0), { cx: j * 1.85, cover: film(c), rib: 2.2 });
      cropRows(b, rnd, j * 1.85 - 0.75, j * 1.85 + 0.75, -L / 2 + 1, L / 2 - 0.6, { step: 0.75, h: 0.26, gap: 0.45, leaf: j < 0 ? '#6c9a2c' : '#3c7a30' });
    }
    for (let i = 0; i < 5; i++) b.box(-0.3, i * 0.26, L / 2 + 0.3 - (i % 2) * 0.04, 0.3, i * 0.26 + 0.22, L / 2 + 0.7 - (i % 2) * 0.04, i % 2 ? 'paint#c8342a' : 'paint#2a62b0');
  }
}
// strawberry beds under mulch, with farm hands picking
function strawberry(b, rnd) {
  for (let k = 0; k < 6; k++) {
    const x = k * 1.5 - 3.75;
    b.box(x - 0.5, -0.3, -9, x + 0.5, 0.35, 9, 'soil#6a4a32');
    b.quad(V(x - 0.52, 0.36, 9), V(x + 0.52, 0.36, 9), V(x + 0.52, 0.36, -9), V(x - 0.52, 0.36, -9), 'fabric#22242a');
    for (let z = -8.6; z < 9; z += 0.72) { blob(b, x, 0.47, z, 0.3, 0.16, 0.3, 'leaf#3c7022', dot); if (rnd() < 0.7) blob(b, x + range(rnd, -0.3, 0.3), 0.4, z + range(rnd, -0.2, 0.2), 0.055, 0.07, 0.055, 'paint#d8201c'); }
  }
}
// a small carriage pony in harness: collar with its brass hames, saddle pad, girth, breeching, reins
function horse(b, coat) {
  const look = { coat: [coat, '#1c120c', '#d8d0c0'], scale: 0.93 }, h = hug('horse', look), leather = 'fabric#2a1a10';
  figure(b, 'horse', { ...look, still: true });
  const collar = h.loop(V(0, 1.33, 0.56), V(0, 0.62, 0.79), 20, 0.012, 0.8);
  strap(b, collar.slice(0, -1), 0.085, leather, { closed: true });
  drape(b, h, { z0: -0.06, z1: 0.22, a: 1.15, mat: 'fabric#a82a1c', trim: 'fabric#e0b02c', rows: 4, cols: 12 });
  for (const at of [0.2, -0.55]) strap(b, h.ring(at, -2.6, 2.6, 18, 0.022), 0.055, leather);
  for (const s of [-1, 1]) {
    strap(b, [0.5, 0.2, -0.15, -0.52].map((q) => V(h.flank(q, 1.08, s) + s * 0.016, 1.08, q)), 0.042, leather);
    b.beam(V(s * 0.085, 1.42, 1.3), V(s * 0.22, 1.56, 0.3), 0.014, leather);
  }
  b.lathe(0, h.top(0.5) + 0.02, 0.5, [[0.035, 0], [0.05, 0.05], [0.02, 0.1], [0.028, 0.13]], 'metal#c8a040', { seg: 8 });
}
// Đà Lạt's tourist carriage round the lake: horse, driver and a canopied two-wheeler
function carriage(b, rnd) {
  b.at(0, 0, 1.6, 0, () => horse(b, pick(rnd, ['#6a3a20', '#8a5a34', '#d8d0c4', '#2c2018'])));
  for (const s of [-1, 1]) {
    b.beam(V(s * 0.5, 0.95, -0.3), V(s * 0.45, 1.25, 2.1), 0.07, 'wood#6a3a1c');
    b.mesh(new THREE.TorusGeometry(0.66, 0.07, 7, 22).rotateY(Math.PI / 2), 'wood#3a2414', new THREE.Matrix4().makeTranslation(s * 0.86, 0.7, -1.25));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 6; b.beam(V(s * 0.86, 0.7 - Math.cos(a) * 0.64, -1.25 - Math.sin(a) * 0.64), V(s * 0.86, 0.7 + Math.cos(a) * 0.64, -1.25 + Math.sin(a) * 0.64), 0.04, 'wood#c8962c'); }
  }
  b.box(-0.75, 0.85, -2.1, 0.75, 1.0, -0.35, 'wood#8a2418', { bottom: true });
  for (const s of [-1, 1]) b.box(s * 0.75 - 0.04, 1.0, -2.1, s * 0.75 + 0.04, 1.45, -0.35, 'wood#a83020');
  for (const [x, z] of [[-0.72, -2.05], [0.72, -2.05], [-0.72, -0.4], [0.72, -0.4]]) b.beam(V(x, 1.0, z), V(x, 2.55, z), 0.05, 'metal#c8a040');
  b.hip(0, 2.55, -1.22, 1.7, 2.0, 0.3, 'fabric#b82820', { over: 0.15 });
}
// swan-shaped pedal boat of the lake
function swanBoat(b, rnd) {
  b.hull(0, 0, 0, 3.6, 1.9, 0.62, 'paint#f8f6f0', { sheer: 0.35, rim: 'paint#f8f6f0', deck: 'paint#e8e4da', stern: 0.7, seg: 14 });
  const neck = [V(1.55, 0.55, 0), V(2.05, 1.05, 0), V(1.95, 1.7, 0), V(1.7, 2.2, 0), V(1.95, 2.55, 0)];
  for (let i = 0; i < neck.length - 1; i++) limb(b, neck[i], neck[i + 1], 0.2 - i * 0.02, 'paint#f8f6f0');
  blob(b, 2.08, 2.55, 0, 0.26, 0.2, 0.18, 'paint#f8f6f0');
  b.beam(V(2.25, 2.55, 0), V(2.6, 2.42, 0), 0.12, 'paint#f08a14');
  for (const s of [-1, 1]) { blob(b, 2.18, 2.62, s * 0.13, 0.04, 0.04, 0.03, 'paint#14120c'); for (let i = 0; i < 6; i++) b.blade(V(0.6 - i * 0.3, 0.62, s * 0.92), V(0.2 - i * 0.3, 0.6, s * 0.95), V(-1.0 - i * 0.14, 1.15 - i * 0.04, s * 1.05), 'paint#f4f2ea'); }
  for (const s of [-1, 1]) b.beam(V(-0.9, 0.6, s * 0.7), V(-0.9, 1.75, s * 0.7), 0.04, 'metal#d8d8d4');
  b.box(-1.5, 1.75, -0.85, 0.0, 1.82, 0.85, pick(rnd, ['fabric#d8382c', 'fabric#2c7cb8', 'fabric#e8a018']), { bottom: true });
  for (const s of [-1, 1]) person(b, { x: -0.55, y: -0.05, z: s * 0.42, ry: Math.PI / 2, pose: 'sit', top: pick(rnd, SHIRTS), hat: rnd() < 0.5 ? 'scarf' : 'none', helmet: pick(rnd, HELMETS), long: rnd() < 0.5 });
}
// Thủy Tạ: the white café standing on stilts in the lake
function thuyTa(b, sign) {
  for (let x = -7; x <= 7; x += 3.5) for (let z = -5; z <= 5; z += 3.3) b.cyl(x, -5, z, 0.24, 0.24, 5.6, 'concrete#d8d4c8', { seg: 8 });
  b.box(-8, 0.5, -6, 8, 0.85, 6, 'paint#f4f2ea', { bottom: true });
  for (const [a, c] of [[V(-8, 0.85, 6), V(8, 0.85, 6)], [V(-8, 0.85, -6), V(-8, 0.85, 6)], [V(8, 0.85, -6), V(8, 0.85, 6)]]) b.railing(a, c, 0.95, 'paint#f4f2ea', { gap: 0.45, post: 0.07 });
  b.facade({ x0: -5.5, x1: 5.5, y0: 0.85, z: 2.5, floors: 1, fh: 3.4, bays: 7, wall: 'paint#f8f6ee', win: 'window', ww: 0.8, wh: 0.74, door: 3, frame: 'paint#4a8c7c', cornice: true });
  for (const s of [-1, 1]) b.quad(V(s * 5.5, 0.85, s * 2.5), V(s * 5.5, 0.85, -s * 4), V(s * 5.5, 4.25, -s * 4), V(s * 5.5, 4.25, s * 2.5), 'paint#f8f6ee');
  b.quad(V(5.5, 0.85, -4), V(-5.5, 0.85, -4), V(-5.5, 4.25, -4), V(5.5, 4.25, -4), 'paint#f8f6ee');
  b.hip(0, 4.25, -0.75, 11, 6.5, 2.2, 'tile#b4503a', { over: 1.1, sag: 0.14 });
  b.sign(sign, 0, 3.95, 3.6, { width: 4.6, back: true });
  for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4; b.cyl(x, 0.85, 4.6, 0.4, 0.4, 0.7, 'wood#8a5a34', { seg: 10 }); for (const s of [-1, 1]) b.box(x + s * 0.7 - 0.2, 0.85, 4.4, x + s * 0.7 + 0.2, 1.3, 4.8, 'wood#c8a878'); }
}
// Đà Lạt railway station: three steep gables, ochre walls and coloured glass
function station(b, sign) {
  const wall = 'plaster#e8a83c', trim = 'paint#f8ecd0', roof = 'tile#9c3c2c';
  b.box(-22, -1, -10, 22, 0.6, 9, 'stone#b8ae9c');
  b.box(-20, 0.6, -8, 20, 6, 0, wall);
  for (const s of [-1, 1]) {
    archRow(b, s > 0 ? 9 : -20, s > 0 ? 20 : -9, 0.6, 0.02, 4, { wall, h: 4.6, fill: 'archwindow#e8c468' });
    b.hip(s * 14.5, 6.1, -4, 11, 8.6, 3.2, roof, { over: 0.6, sag: 0.15 });
  }
  // the three tall gables, the middle one tallest, facing the forecourt
  for (const [x, w, h] of [[-5.6, 6.4, 7.2], [0, 7.4, 9.4], [5.6, 6.4, 7.2]]) {
    const front = x ? 1.4 : 2.2, y0 = 6;
    b.box(x - w / 2 + 0.5, 0.6, -7, x + w / 2 - 0.5, y0, front, wall);
    b.at(x, 0, -2.4, Math.PI / 2, () => b.gable(0, y0, 0, (front + 2.4) * 2 - 0.6, w, h, roof, { over: 0.35, wall }));
    b.tri(V(-w / 2 + x, y0, front + 0.02), V(w / 2 + x, y0, front + 0.02), V(x, y0 + h - 0.2, front + 0.02), wall);
    for (const s of [-1, 1]) b.beam(V(x + s * (w / 2 + 0.15), y0 - 0.1, front + 0.35), V(x, y0 + h + 0.1, front + 0.35), 0.3, trim);
    // coloured glass lights stepping up the gable
    for (const [dx, y, hh] of [[-1.3, y0 + 0.6, 2.0], [0, y0 + 0.6, 3.4], [1.3, y0 + 0.6, 2.0]]) b.quad(V(x + dx - 0.42, y, front + 0.08), V(x + dx + 0.42, y, front + 0.08), V(x + dx + 0.42, y + hh, front + 0.08), V(x + dx - 0.42, y + hh, front + 0.08), { l: 'archwindow', c: dx ? '#d8883c' : '#68a8b8', glow: 0.9 });
    b.opening(x - 1.5, 0.6, x + 1.5, 4.6, front + 0.02, x ? 'archwindow#e8c468' : 'door#6a3c24', { wall, frame: trim, depth: 0.35, sill: false });
  }
  b.mesh(new THREE.CircleGeometry(0.75, 22), { l: 'paint', c: '#fbf7e8', glow: 0.4 }, new THREE.Matrix4().makeTranslation(0, 12.2, 2.32));
  b.mesh(new THREE.TorusGeometry(0.8, 0.1, 5, 22), 'metal#3a2c18', new THREE.Matrix4().makeTranslation(0, 12.2, 2.34));
  b.beam(V(0, 12.2, 2.4), V(0.4, 12.4, 2.4), 0.06, 'paint#222').beam(V(0, 12.2, 2.4), V(0, 12.75, 2.4), 0.05, 'paint#222');
  b.box(-9.5, 4.8, 0, 9.5, 5.2, 4.2, trim, { bottom: true });
  b.sign(sign, 0, 5.75, 4.25, { width: 7 });
  const r = rng(90);
}
// the little black steam locomotive kept at the station
function steamLoco(b) {
  const black = { l: 'metal', c: '#24262a', metal: 0.6, rough: 0.4 }, red = 'paint#b8281c';
  const wheel3 = (x, z, r) => { b.mesh(new THREE.CylinderGeometry(r, r, 0.14, 18).rotateZ(Math.PI / 2), red, new THREE.Matrix4().makeTranslation(x, r, z)); b.mesh(new THREE.TorusGeometry(r, 0.05, 5, 18).rotateY(Math.PI / 2), black, new THREE.Matrix4().makeTranslation(x + Math.sign(x) * 0.02, r, z)); };
  for (const x of [-0.78, 0.78]) { for (const z of [-0.6, 0.75, 2.1]) wheel3(x, z, 0.62); wheel3(x, 3.5, 0.36); wheel3(x, -2.2, 0.42); b.beam(V(x * 1.12, 0.62, -0.6), V(x * 1.12, 0.62, 2.1), 0.09, 'metal#c8ccd0'); }
  b.box(-0.9, 0.95, -3.2, 0.9, 1.2, 4.3, black, { bottom: true });
  b.mesh(new THREE.CylinderGeometry(0.82, 0.82, 4.4, 20).rotateX(Math.PI / 2), black, new THREE.Matrix4().makeTranslation(0, 2.0, 1.5));
  for (const z of [0.2, 1.7, 3.0]) b.mesh(new THREE.TorusGeometry(0.83, 0.045, 5, 22), 'metal#c8a040', new THREE.Matrix4().makeTranslation(0, 2.0, z));
  b.cyl(0, 2.7, 3.1, 0.22, 0.34, 0.95, black, { seg: 14 }).dome(0, 2.75, 1.5, 0.42, black, { seg: 12, steps: 4 });
  b.box(-1.05, 1.2, -3.1, 1.05, 3.5, -0.8, 'paint#1c3c2c');
  b.box(-1.2, 3.5, -3.3, 1.2, 3.68, -0.6, black, { bottom: true });
  for (const s of [-1, 1]) b.quad(V(s * 1.07, 2.4, -1.2 - (s > 0 ? 0 : 1.4)), V(s * 1.07, 2.4, -1.2 - (s > 0 ? 1.4 : 0)), V(s * 1.07, 3.2, -1.2 - (s > 0 ? 1.4 : 0)), V(s * 1.07, 3.2, -1.2 - (s > 0 ? 0 : 1.4)), 'window');
  for (let i = 0; i < 5; i++) b.beam(V(-0.8 + i * 0.4, 0.95, 4.3), V((-0.8 + i * 0.4) * 0.3, 0.25, 4.95), 0.08, red);
  b.box(-0.95, 0.85, 4.25, 0.95, 1.2, 4.45, red);
  blob(b, 0, 2.0, 3.78, 0.24, 0.24, 0.14, { l: 'paint', c: '#fff0b0', glow: 2.6 });
}
function steamCoach(b) {
  for (const x of [-0.78, 0.78]) for (const z of [-3.4, -2.4, 2.4, 3.4]) b.mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.12, 14).rotateZ(Math.PI / 2), 'metal#202226', new THREE.Matrix4().makeTranslation(x, 0.4, z));
  b.box(-1.05, 0.75, -4.4, 1.05, 0.95, 4.4, 'metal#24262a', { bottom: true });
  b.box(-1.1, 0.95, -4.2, 1.1, 2.0, 4.2, 'wood#7c4a26');
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 8; i++) b.box(s * 1.08 - 0.05, 2.0, -4.2 + i * 1.05 - 0.09, s * 1.08 + 0.05, 2.95, -4.2 + i * 1.05 + 0.09, 'wood#c89c58');
    b.quad(V(s * 1.03, 2.0, s * 4.1), V(s * 1.03, 2.0, -s * 4.1), V(s * 1.03, 2.95, -s * 4.1), V(s * 1.03, 2.95, s * 4.1), 'window');
  }
  b.box(-1.15, 2.95, -4.3, 1.15, 3.15, 4.3, 'wood#7c4a26');
  b.quad(V(-1.25, 3.15, 4.5), V(0, 3.55, 4.5), V(0, 3.55, -4.5), V(-1.25, 3.15, -4.5), 'metal#4c5458');
  b.quad(V(0, 3.55, 4.5), V(1.25, 3.15, 4.5), V(1.25, 3.15, -4.5), V(0, 3.55, -4.5), 'metal#4c5458');
}
// a length of narrow-gauge track on its sleepers
function track(b) {
  for (let z = -10; z < 10; z += 0.8) b.box(-1.2, -0.4, z, 1.2, 0.08, z + 0.26, 'wood#5a4434');
  for (const x of [-0.72, 0.72]) b.beam(V(x, 0.16, -10), V(x, 0.16, 10), 0.11, 'metal#8c8074');
  b.box(-1.9, -0.8, -10, 1.9, -0.02, 10, 'rubble#8a8278');
}
// a string of warm bulbs over the market
function lights(b, L = 12) {
  for (const x of [-L / 2, L / 2]) b.cyl(x, -2.6, 0, 0.07, 0.05, 6.2, 'wood#6a4a2a', { seg: 6 });
  let p = V(-L / 2, 3.5, 0);
  for (let i = 1; i <= 16; i++) { const x = -L / 2 + i * L / 16, q = V(x, 3.5 - Math.sin(Math.PI * i / 16) * 0.55, 0); b.beam(p, q, 0.012, 'paint#1a1a1a'); blob(b, x - L / 32, (p.y + q.y) / 2 - 0.1, 0, 0.07, 0.09, 0.07, { l: 'paint', c: i % 2 ? '#ffd070' : '#ffaa40', glow: 2.8 }); p = q; }
}

async function dlInit(assets, kit) {
  await prewarm(kit, [['horse', {}, 0], ['horse', {}, 3]]);
  const t = toolbox(assets, kit, 510);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['SỮA ĐẬU NÀNH NÓNG', '#6a3a14', '#ffe9b0'], ['BÁNH TRÁNG NƯỚNG', '#b8381c', '#fff0c0'], ['DÂU TÂY ĐÀ LẠT', '#c8183c'], ['HOA TƯƠI ĐÀ LẠT', '#6a2c6c', '#f8e0f0'],
    ['CÀ PHÊ SƯƠNG MÙ', '#3c2a1c', '#f4e8c0'], ['ÁO ẤM · KHĂN LEN', '#1c4c6c'], ['ATISÔ · MỨT', '#2c5c2c'], ['KHÁCH SẠN ĐỒI THÔNG', '#24483c'],
  ]);
  const stationSign = kit.sign({ w: 7, h: 1.0, lines: [{ t: 'GA ĐÀ LẠT', size: 0.6, font: kit.fonts.serif }], bg: '#f8ecd0', fg: '#8a2a18', border: '#8a2a18', lit: 0.5 });
  const cafeSign = kit.sign({ w: 4.6, h: 0.75, lines: [{ t: 'THỦY TẠ', size: 0.44, font: kit.fonts.serif }], bg: '#f8f6ee', fg: '#1c5c4c', border: '#1c5c4c', lit: 0.4 });

  for (let i = 0; i < 3; i++) t.forest(`dl_pine${i}`, { species: 'dalatpine', h: [12, 15, 18][i] });
  t.forest('dl_willow', { species: 'willow', h: 7.5 });
  t.forest('dl_maianh', { species: 'sakura', h: 6.8, tint: '#ffc4d4' });
  t.forest('dl_broad', { species: 'broad', h: 8 });
  t.forest('dl_daquy', { species: 'azalea', group: 'gold', h: 1.5, w: 1.1 });
  t.wood('dl_daquybig', ['azalea'], { n: 5, wide: 5, h: 2.1, seed: 519 });
  t.leaves('dl_hydra', (s) => hydrangea(s, rng(520)), true);
  t.forest('dl_bush', { species: 'bush', h: 1.1, w: 1.08 });
  t.wood('dl_forest', ['dalatpine', 'dalatpine', 'camphor'], { n: 7, wide: 18, h: 10, seed: 522 });
  t.blades('dl_grass', { clump: 'grass_a', h: 0.55, w: 0.88 });
  t.blades('dl_flowers', { clump: 'daisy', h: 0.6, w: 0.5, tints: ['#f4f0e8', '#ffd040', '#ff74a0', '#c490e8'] });
  t.stone('dl_rock', (s, r) => { boulder(s, r, 0, 0.6, 0, 1.7, 1.2, 1.5, '#706c62', 0.6); boulder(s, r, 1.5, 0.3, 0.6, 0.9, 0.7, 0.8, '#84807a', 0.4); });
  t.stone('dl_cliff', (s, r) => { for (let i = 0; i < 14; i++) boulder(s, r, r() * 12 - 6, r() * 12 - 1, r() * 3 - 1.5, 2 + r() * 2.6, 2 + r() * 2.6, 1.6 + r(), pick(r, ['#5c5850', '#726c62']), 0.7); });

  for (let v = 0; v < 4; v++) t.make(`dl_green${v}`, (b) => greenhouse(b, rng(530 + v * 11), v));
  t.make('dl_straw', (b) => strawberry(b, rng(531)));
  for (let v = 0; v < 2; v++) t.make(`dl_carriage${v}`, (b) => carriage(b, rng(532 + v)));
  for (let v = 0; v < 3; v++) t.make(`dl_swan${v}`, (b) => swanBoat(b, rng(534 + v)));
  t.make('dl_thuyta', (b) => thuyTa(b, cafeSign));
  t.make('dl_station', (b) => station(b, stationSign));
  t.make('dl_loco', steamLoco);
  t.make('dl_coach', steamCoach);
  t.small('dl_track', track);
  parts.dl_track.detail = false;
  for (let v = 0; v < 2; v++) t.make(`dl_villa${v}`, (b) => villa(b, rng(540 + v), v));
  for (let v = 0; v < 4; v++) {
    const o = { w: [4.4, 5, 4.2, 4.6][v], floors: [3, 3, 4, 2][v], colour: PASTEL[[7, 1, 4, 2][v]], sign: sg[[7, 4, 2, 3][v]], roof: 'tile' };
    t.lod(`dl_house${v}`, (b) => tubeHouse(b, rng(545 + v), o), (b) => tubeFar(b, o));
  }
  for (let v = 0; v < 3; v++) t.make(`dl_stall${v}`, (b) => marketStall(b, sg[[2, 5, 6][v]], rng(550 + v), v));
  t.make('dl_grill', (b) => grill(b, sg[1], rng(553)));
  t.make('dl_milk', (b) => grill(b, sg[0], rng(554)));
  t.make('dl_eat', (b) => eatery(b, rng(555)));
  t.make('dl_lights', (b) => lights(b));
  parts.dl_bikes = bikeRow(rng(556), 5);
  t.small('dl_lamp', (b) => streetLamp(b, { h: 5.5, arm: 0.8 }));
  t.make('dl_flag', (b) => flagPole(b, flag, 6));
  t.make('dl_fence', (b) => { for (let z = -10; z <= 10; z += 2) b.beam(V(0, -0.4, z), V(0, 0.95, z), 0.12, 'wood#f0ece0'); for (const y of [0.45, 0.82]) b.beam(V(0, y, -10), V(0, y, 10), 0.08, 'wood#f0ece0'); });
  t.make('dl_promenade', (b) => { b.box(-0.5, -4, -10, 0.5, 0.32, 10, 'stone#b0a894'); b.railing(V(0.3, 0.32, -10), V(0.3, 0.32, 10), 0.9, 'metal#2c4c3c', { gap: 0.8, post: 0.07 }); });
  t.make('dl_seated', (b) => anglerPitch(b));
  t.make('dl_mat', (b) => {
    // a picnic mat on the pine grass: baskets of strawberries, flasks of hot soya milk, a guitar
    b.box(-1.4, 0.04, -1.0, 1.4, 0.07, 1.0, 'fabric#c8485c');
    for (const z of [-0.6, 0, 0.6]) b.box(-1.4, 0.071, z - 0.07, 1.4, 0.076, z + 0.07, 'fabric#f4e8d8');
    const r = rng(557);
    for (const x of [-0.7, 0.55]) { b.lathe(x, 0.07, r() * 0.4 - 0.2, [[0.16, 0], [0.24, 0.16], [0.25, 0.2]], 'thatch#a8824a', { seg: 11 }); for (let i = 0; i < 16; i++) blob(b, x + r() * 0.3 - 0.15, 0.28, r() * 0.3 - 0.15, 0.045, 0.05, 0.045, 'paint#d8241c', dot); }
    for (let i = 0; i < 3; i++) b.cyl(-0.1 + i * 0.17, 0.07, 0.5, 0.05, 0.045, 0.24, i % 2 ? 'paint#e8e4d8' : 'metal#8a9096', { seg: 8 });
    blob(b, 0.9, 0.14, 0.45, 0.24, 0.07, 0.3, 'wood#c8883c');
    b.beam(V(0.9, 0.15, 0.2), V(0.9, 0.15, -0.55), 0.06, 'wood#6a4424');
    b.box(-1.25, 0.07, 0.3, -0.75, 0.32, 0.7, 'fabric#2c5c8c', { bottom: true });
  });
  t.make('dl_camp', (b) => {
    for (const s of [-1, 1]) b.quad(V(s * 1.4, 0, 1.2), V(0, 1.5, 1.2), V(0, 1.5, -1.2), V(s * 1.4, 0, -1.2), 'fabric#d86a18', { double: true });
    b.box(1.0, 0, -0.2, 1.4, 0.18, 0.2, { l: 'paint', c: '#ff7a18', glow: 2.0 });
  });

  const falls = kit.own(fallsTexture());
  const fallsMat = kit.own(new THREE.MeshStandardMaterial({ map: falls, transparent: true, depthWrite: false, roughness: 0.4, emissive: '#8c9cb0', emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  const mist = mistMaterial(0.6);
  kit.own(mist); kit.own(mist.userData.tex);

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      if (id === 'ho') {
        if (s % 20 === 10) f.put('dl_promenade', s, 11.4, { y: f.roadY(s) - 0.3, rot: f.heading(s) });
        if (s % 28 === 9) f.put('dl_lamp', s, edge - 0.3, { y: f.roadY(s), rot: f.heading(s) + Math.PI * 1.5 });
        if (s % 34 === 17 && r() < 0.7) f.put(`dl_swan${(r() * 3) | 0}`, s, 30 + r() * 70, { y: f.level - 0.08, rot: r() * TAU });
      }
      if (id === 'hoa' && s % 24 === 6) {
        for (const side of [-1, 1]) {
          const d = side * (edge + 13 + r() * 6);
          if (f.free(s, d, 6) && r() < 0.62) { f.put(`dl_green${(((s / 24) | 0) * 3 + (side > 0 ? 2 : 0)) % 4}`, s, d, { y: f.groundY(s, d), rot: f.heading(s) }); f.reserve(s - 11, s + 11, d - 6, d + 6); }
        }
      }
      if (id === 'hoa' && s % 20 === 10) for (const side of [-1, 1]) f.put('dl_fence', s, side * (edge + 1.2), { y: f.roadY(s) - 0.1, rot: f.heading(s) });
      if (id === 'hoa' && s % 2 === 0) for (const side of [-1, 1]) { const d = side * (edge + 2.6 + r() * 4); if (f.free(s, d, 1)) f.put('dl_flowers', s, d, { y: f.groundY(s, d), rot: r() * TAU }); }
      if (id === 'ga' && s % 20 === 0) f.put('dl_track', s, edge + 6.5, { y: f.roadY(s) - 0.12, rot: f.heading(s) });
      if (id === 'villa' && s % 27 === 13) for (const side of [-1, 1]) {
        const d = side * (edge + 11 + r() * 3);
        if (f.free(s, d, 6) && r() < 0.8) {
          f.put(`dl_villa${(r() * 2) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.2 });
          f.reserve(s - 8, s + 8, d - 6, d + 6);
          for (let i = -3; i <= 3; i++) f.put('dl_hydra', s + i * 1.8, d - side * 6.4, { y: f.roadY(s) - 0.15, rot: r() * TAU, scale: 0.8 + r() * 0.4 });
        }
      }
      if (id === 'cho' && s % 6 === 3) for (const side of [-1, 1]) {
        const d = side * (edge + 7);
        if (f.free(s, d, 3) && r() < 0.92) { f.put(`dl_house${(r() * 4) | 0}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3, s + 3, d - 5, d + 5); }
      }
      if (id === 'cho' && s % 36 === 18) f.put('dl_bikes', s, -(edge - 0.9), { y: f.roadY(s) + 0.1, rot: f.heading(s) });
      if (id === 'cho' && s % 9 === 5) {
        const side = ((s / 9) | 0) % 2 ? 1 : -1, d = side * (f.half + 2.4);
        if (f.free(s, d, 2)) { f.put(`dl_stall${(r() * 3) | 0}`, s, d, { y: f.roadY(s) + 0.05, rot: f.heading(s) - side * Math.PI / 2 }); f.reserve(s - 2.5, s + 2.5, d - 1.5, d + 1.5); }
      }
      if (id === 'cho' && s % 18 === 0) f.put('dl_lights', s, 0, { y: f.roadY(s) + 2.4, rot: f.heading(s) });
    }
  };

  const events = {
    daquy(f) {
      for (let i = 0; i < 46; i++) { const s = f.at + i * 1.9 + f.rnd() * 2, side = i % 5 < 3 ? 1 : -1, d = side * (f.half + 1.8 + f.rnd() * 3.4); f.put(i % 3 ? 'dl_daquy' : 'dl_daquybig', s, d, { y: f.groundY(s, d) - 0.2, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.5 }); }
    },
    datanla(f) {
      const s = f.at + 10, d = -17, y = f.roadY(s) - 1;
      f.put('dl_cliff', s, d - 4.6, { face: 'road', y });
      fallVeils(f, fallsMat, s, d + 0.2, y, 5, 13);
      const pool = f.add(new THREE.Mesh(f.own(new THREE.CircleGeometry(5.5, 20).rotateX(-Math.PI / 2)), kit.water('#3c6458')), s, d + 2.5, { y: y + 0.45 });
      pool.scale.z = 0.6;
      for (let i = -2; i <= 2; i++) f.put('dl_rock', s + i * 3, d + 4.6, { y: y - 0.3, rot: i * 2, scale: 0.7 });
      const spray = cloudBank(f, mist, [-1, 0, 1].map((i) => ({ s: s + i * 1.4, d: d + 2.3, y: y + 1.1, w: 2.8, h: 1.4 })));
      f.reserve(f.at - 6, f.at + 26, -30, -6);
      return { update: (q) => { falls.offset.y = (q.t * 0.55) % 1; spray.update(q); } };
    },
    camping(f) { for (let i = 0; i < 3; i++) { const s = f.at + i * 15, d = f.half + 5 + (i % 2) * 3; f.put('dl_camp', s, d, { y: f.groundY(s, d), rot: i * 2.2 }); } },
    mist(f) {
      const r = rng(590 + Math.round(f.at)), puffs = Array.from({ length: 22 }, () => ({ s: f.at - 60 + r() * 220, d: (r() < 0.6 ? 1 : -1) * (28 + r() * 90), y: f.roadY(f.at) - 3 + r() * 6, w: 30 + r() * 40, h: 5 + r() * 7 }));
      return { update: cloudBank(f, mist, puffs).update };
    },
    greenhouses(f) { for (let i = 0; i < 4; i++) for (const side of [-1, 1]) { const s = f.at + i * 22 + (side > 0 ? 8 : 0), d = side * (f.half + 8 + (i % 2) * 2); f.put(`dl_green${(i + (side > 0 ? 2 : 0)) % 4}`, s, d, { y: f.groundY(s, d), rot: f.heading(s) }); } f.reserve(f.at - 12, f.at + 90, -16, -5); f.reserve(f.at - 12, f.at + 90, 5, 16); },
    strawberry(f) {
      const d = f.half + 8;
      for (let i = 0; i < 3; i++) f.put('dl_straw', f.at + i * 20, d, { y: f.groundY(f.at + i * 20, d), rot: f.heading(f.at + i * 20) });
      f.put('dl_stall0', f.at - 6, -(f.half + 3.6), { y: f.roadY(f.at - 6), rot: f.heading(f.at) + Math.PI / 2 });
      f.reserve(f.at - 12, f.at + 52, 5, 14);
    },
    hydrangeas(f) { for (let i = 0; i < 90; i++) { const s = f.at + (i % 30) * 2.1 + f.rnd(), d = f.half + 2.4 + Math.floor(i / 30) * 1.7 + f.rnd() * 0.5; f.put('dl_hydra', s, d, { y: f.groundY(s, d) - 0.05, rot: f.rnd() * 6, scale: 0.9 + f.rnd() * 0.4 }); } f.reserve(f.at - 4, f.at + 66, 4.5, 11); },
    flowerrows(f) { for (let i = 0; i < 240; i++) { const s = f.at + (i % 40) * 1.6, side = i % 2 ? 1 : -1, d = side * (f.half + 2 + (i % 6) * 0.9); f.put('dl_flowers', s, d, { y: f.groundY(s, d), rot: i }); } },
    swans(f) {
      const list = [0, 1, 2, 3, 4].map((i) => ({ s: f.at + i * 14, d: 22 + (i % 3) * 11, v: (i % 2 ? -1 : 1) * 0.5, rot: (i % 2 ? Math.PI : 0) + 0.3 * (i - 2) }));
      const meshes = list.map((o, i) => mover(f, parts[`dl_swan${i % 3}`], o.s, o.d, f.level - 0.08, f.heading(o.s) + Math.PI / 2 + o.rot));
      return { update: ({ t: now }) => meshes.forEach((m, i) => { const o = list[i], s = o.s + o.v * ((now + i * 31) % 80 - 40); m.position.set(f.roadX(s) + o.d, f.level - 0.08 + 0.03 * Math.sin(now * 1.3 + i), -(s - f.zero)); }) };
    },
    carriage(f) {
      const horses = [0, 1].map((i) => ({ s: f.at + i * 26, m: mover(f, parts[`dl_carriage${i}`], f.at + i * 26, f.half + 1.8, f.roadY(f.at + i * 26), f.heading(f.at + i * 26) + Math.PI) }));
      return { update: ({ t: now, s: here }) => horses.forEach((h, i) => { const s = h.s + Math.max(-30, Math.min(120, (here - f.at + 120) * 0.25)); h.m.position.set(f.roadX(s) + f.half + 1.8, f.roadY(s) + 0.02 + Math.abs(Math.sin(now * 5 + i)) * 0.025, -(s - f.zero)); h.m.rotation.y = f.heading(s) + Math.PI; }) };
    },
    thuyta(f) { f.put('dl_thuyta', f.at + 16, 36, { face: 'road', y: f.level + 0.2 }); f.build((b) => b.box(-1.2, -3, -13, 1.2, 0.2, 13, 'wood#c8b898'), f.at + 16, 22, { y: f.level + 0.7, rot: Math.PI / 2 }); },
    anglers(f) { for (let i = 0; i < 5; i++) { const s = f.at + i * 12; f.put('dl_seated', s, 10.2, { y: f.roadY(s) - 0.1, rot: f.heading(s) - Math.PI / 2 }); } },
    blossom(f) { for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { const s = f.at + i * 11 + (side > 0 ? 5 : 0), d = side * (f.half + 2.6); f.put('dl_maianh', s, d, { y: f.roadY(s) - 0.2, rot: i * 2 + side, scale: 0.85 + f.rnd() * 0.3 }); } f.reserve(f.at - 6, f.at + 100, -(f.half + 4), -f.half); },
    picnic(f) { for (let i = 0; i < 3; i++) f.put('dl_mat', f.at + i * 9, -(f.half + 3.4), { y: f.roadY(f.at + i * 9) - 0.08, rot: f.facing(f.at, -1) + i * 0.4 }); f.put('dl_stall2', f.at + 30, -(f.half + 3.6), { y: f.roadY(f.at + 30), rot: f.heading(f.at) + Math.PI / 2 }); },
    station(f) { f.put('dl_station', f.at + 34, -(f.half + 19), { rot: f.heading(f.at + 34) + 0.72, y: f.roadY(f.at + 34) - 0.3, scale: 0.92 }); for (const ds of [-12, 52]) f.put('dl_pine1', f.at + ds, -(f.half + 14), { y: f.roadY(f.at) - 0.3, rot: ds }); for (let i = 0; i < 5; i++) f.put('dl_flag', f.at + i * 10, -(f.half + 4), { y: f.roadY(f.at + i * 10), rot: f.heading(f.at) }); f.reserve(f.at - 8, f.at + 48, -40, -6); },
    train(f) {
      const d = f.half + 2.4 + 6.5;
      const cars = [['dl_loco', 0], ['dl_coach', -8.6], ['dl_coach', -17.8]].map(([p, off]) => ({ off, m: mover(f, parts[p], f.at + off, d, f.roadY(f.at), f.heading(f.at) + Math.PI) }));
      const smoke = [0, 1, 2, 3, 4, 5].map(() => ({ s: f.at, d, y: f.roadY(f.at) + 5, w: 2, h: 2 }));
      const cloud = cloudBank(f, mist, smoke);
      return {
        update: (q) => {
          const s = f.at - 30 + Math.max(0, Math.min(150, (q.s - f.at + 200) * 0.32));
          cars.forEach((c) => { const at = s + c.off; c.m.position.set(f.roadX(at) + d, f.roadY(at) + 0.06, -(at - f.zero)); c.m.rotation.y = f.heading(at) + Math.PI; });
          smoke.forEach((p, i) => { const u = (q.t * 0.45 + i / 6) % 1; p.s = s + 3.1 - u * 11; p.y = f.roadY(s) + 4.2 + u * 5; p.w = 1.2 + u * 5; p.h = 1 + u * 3.6; });
          cloud.update(q);
        },
      };
    },
    villas(f) { for (const [ds, side, v] of [[0, -1, 0], [28, 1, 1], [56, -1, 1]]) { const s = f.at + ds, d = side * (f.half + 13); f.put(`dl_villa${v}`, s, d, { face: 'road', y: f.roadY(s) - 0.2 }); for (let i = -3; i <= 3; i++) f.put('dl_hydra', s + i * 1.7, d - side * 6.5, { y: f.roadY(s) - 0.15, rot: i }); f.reserve(s - 9, s + 9, d - 7, d + 7); } },
    nightmarket(f) {
      for (let i = 0; i < 9; i++) for (const side of [-1, 1]) { const s = f.at + i * 7, d = side * (f.half + 3.6); f.put(`dl_stall${(i + (side > 0 ? 1 : 0)) % 3}`, s, d, { y: f.roadY(s) + 0.05, rot: f.heading(s) - side * Math.PI / 2 }); }
      for (let i = 0; i < 7; i++) f.put('dl_lights', f.at + i * 10, 0, { y: f.roadY(f.at + i * 10) + 2.4, rot: f.heading(f.at + i * 10) });
      f.reserve(f.at - 4, f.at + 66, -(f.half + 7), -f.half); f.reserve(f.at - 4, f.at + 66, f.half, f.half + 7);
    },
    banhtrang(f) { for (let i = 0; i < 3; i++) f.put('dl_grill', f.at + i * 7, f.half + 2.6, { face: 'road', y: f.roadY(f.at + i * 7) + 0.02 }); const smoke = cloudBank(f, mist, [0, 1, 2].map((i) => ({ s: f.at + i * 7, d: f.half + 2.8, y: f.roadY(f.at) + 2.2, w: 2.2, h: 1.8 }))); return { update: smoke.update }; },
    soymilk(f) { for (let i = 0; i < 3; i++) f.put(i === 1 ? 'dl_milk' : 'dl_eat', f.at + i * 6.5, -(f.half + 2.8), { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.04 }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      const cone = (th, at, width) => Math.exp(-((b.angle(th, at * b.DEG) / width) ** 2));
      // pine-covered hills fold behind fold, with the two humps of Lang Biang to the north
      b.range({ r0: 760, r1: 1200, na: 900, nr: 34, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (30 + 105 * b.ridged(x / 300, z / 300)) },
        { rock: '#4c5446', veg: '#294a2a', vegLine: 700, vegAmt: 1, haze: 0.32, bump: 0.95, mist: 0.9 }, -20);
      b.range({ r0: 1500, r1: 2200, na: 720, nr: 26, height: (x, z, th, t) => b.crest(t, x, z) * b.sunGap(th, 0.4) * (70 + 150 * b.ridged(x / 520 + 7, z / 520) + 260 * cone(th, -62, 0.1) + 215 * cone(th, -48, 0.11)) },
        { rock: '#566072', veg: '#34505a', vegLine: 420, vegAmt: 0.75, haze: 0.56, bump: 0.7, mist: 0.6 }, -28);
    },
  };
}

const DL_GROUND = { verge: ['meadow', [0.7, 1.02, 0.46]], land: ['meadow', [0.6, 0.98, 0.42]], shore: ['soil', [0.6, 0.52, 0.42]], rock: { above: 40, tint: [0.56, 0.6, 0.48] } };
// the flower farms: plots of red basalt soil and green crops, a strip of grass between them
const dlPlots = (s, d) => {
  const a = Math.abs(d), u = ((s / 26) % 1 + 1) % 1, v = ((a - 6) / 17 % 1 + 1) % 1;
  if (a < 6.5 || a > 75 || u > 0.86 || v > 0.84) return null;
  const h = hash(Math.floor(s / 26) * 7.7 + Math.floor((a - 6) / 17) * 31.3 + (d > 0 ? 5 : 0));
  return h < 0.34 ? ['soil', [1.05, 0.66, 0.5]] : h < 0.7 ? ['meadow', [0.55, 1.12, 0.4]] : ['meadow', [0.8, 1.2, 0.45]];
};

const DALAT = {
  id: 'vn-dalat',
  country: 'Việt Nam', name: 'Đà Lạt', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Đồi thông mờ sương, dã quỳ vàng, hồ Xuân Hương, ga cổ và chợ đêm ấm lửa',
  kind: ['mountain', 'city', 'countryside'],
  season: 'winter',
  road: { lanes: 2, laneWidth: 3.1, shoulder: 0.4, surface: 'asphalt', bend: 1.0, height: DL_H, markings: { centre: 'dashed-yellow', edge: 'white' } },
  water: { level: 0, color: '#3c5c58', mix: 0.8, waves: 0.15 },
  times: { dawn: 4, day: 3, sunset: 3, night: 2 },
  weather: { clear: 4, overcast: 3, rain: 1, storm: 0, snow: 0, fog: 3 },
  air: { tint: '#c4d0d4', mix: 0.18, near: 180, far: 1600 },
  life: [],
  traffic: { density: 0.35, mix: { scooter: 8, moto: 3, taxi: 1, sedan: 0.8, suv: 1.2, minivan: 1, boxtruck: 0.4, bus: 0.3 }, local: [] },
  people: { density: 0.55, dress: ['áo ấm', 'khăn len', 'nón lá', 'mũ len', 'mũ bảo hiểm'], activities: ['hái dâu', 'trồng hoa', 'câu cá ven hồ', 'đạp thiên nga', 'đi xe ngựa', 'ăn bánh tráng nướng', 'uống sữa đậu nành nóng'] },
  signs: { style: 'vienna', lang: 'vi', name: 'ĐÀ LẠT', alt: 'Lâm Đồng' },
  authentic: {
    daquy: 'Hoa dã quỳ vàng nở rộ ven đường đầu mùa khô',
    datanla: 'Thác nước trong rừng thông cửa ngõ Đà Lạt',
    camping: 'Cắm trại đồi thông',
    mist: 'Sương mù thung lũng đặc trưng Đà Lạt',
    greenhouses: 'Nhà kính trồng rau hoa của Đà Lạt',
    strawberry: 'Vườn dâu tây',
    hydrangeas: 'Đồi hoa cẩm tú cầu',
    flowerrows: 'Luống hoa thương phẩm',
    swans: 'Thuyền đạp thiên nga trên hồ Xuân Hương',
    carriage: 'Xe ngựa du lịch quanh hồ',
    thuyta: 'Quán cà phê Thủy Tạ trên hồ Xuân Hương',
    anglers: 'Người dân câu cá ven hồ',
    blossom: 'Mai anh đào nở hồng cuối đông',
    picnic: 'Ngồi sưởi ấm ven hồ',
    station: 'Ga Đà Lạt ba mái nhọn kiến trúc Art Deco',
    train: 'Đầu máy hơi nước và toa gỗ tại ga Đà Lạt',
    villas: 'Biệt thự Pháp giữa vườn cẩm tú cầu',
    nightmarket: 'Chợ đêm Đà Lạt giăng đèn, bán áo len và đặc sản',
    banhtrang: 'Bánh tráng nướng than',
    soymilk: 'Sữa đậu nành nóng giữa đêm lạnh',
    birds: 'Chim bay trên mặt hồ',
  },
  route: {
    length: 5800, limit: 35,
    zones: [{ from: 0, limit: 40 }, { from: 2300, limit: 30 }],
    blend: 90,
    segments: [
      { at: 0, id: 'deo', name: 'Đèo thông', terrain: sides(gorge(dlHillL, [[330, 23]]), dlHillR), ground: { ...DL_GROUND, land: ['meadow', [0.58, 0.86, 0.42]] }, verge: 1,
        plants: [
          { kind: 'dl_pine0', per100: 22, d: [6, 60], scale: [0.7, 1.2] },
          { kind: 'dl_pine1', per100: 20, d: [8, 80], scale: [0.8, 1.2] },
          { kind: 'dl_pine2', per100: 10, d: [14, 110], scale: [0.8, 1.2] },
          { kind: 'dl_daquy', per100: 8, d: [4.2, 8], scale: [0.6, 1.0] },
          { kind: 'dl_bush', per100: 16, d: [4.2, 16], scale: [0.5, 1.2] },
          { kind: 'dl_grass', per100: 220, d: [3.8, 14], scale: [0.6, 1.2] },
          { kind: 'dl_forest', per100: 10, d: [80, 220], scale: [0.8, 1.4] },
        ] },
      { at: 1300, id: 'hoa', name: 'Làng hoa', terrain: sides(dlFarm, dlFarm), ground: { ...DL_GROUND, at: dlPlots }, verge: 0.8,
        plants: [
          { kind: 'dl_grass', per100: 110, d: [3.8, 16], scale: [0.6, 1.1] },
          { kind: 'dl_flowers', per100: 90, d: [4.6, 7.4], scale: [0.6, 0.9] },
          { kind: 'dl_daquy', per100: 5, d: [4.4, 6.5], scale: [0.6, 0.9] },
          { kind: 'dl_pine1', per100: 7, d: [55, 150], scale: [0.8, 1.1] },
          { kind: 'dl_bush', per100: 8, d: [5, 9], scale: [0.5, 0.9] },
          { kind: 'dl_forest', per100: 12, d: [80, 220], scale: [0.7, 1.2] },
        ] },
      { at: 2300, id: 'ho', name: 'Hồ Xuân Hương', terrain: sides(dlShore, dlLake), ground: { ...DL_GROUND, pave: ['paving', [0.9, 0.82, 0.74]] }, pavement: 3.4, verge: 0.6,
        plants: [
          { kind: 'dl_willow', per100: 7, d: [8.4, 10.4], side: 'right', scale: [0.75, 1.0] },
          { kind: 'dl_maianh', per100: 4, d: [8.6, 12], side: 'left', scale: [0.8, 1.1] },
          { kind: 'dl_pine1', per100: 16, d: [13, 80], side: 'left', scale: [0.8, 1.15] },
          { kind: 'dl_bush', per100: 20, d: [8.2, 11], side: 'right', scale: [0.5, 0.9] },
          { kind: 'dl_flowers', per100: 70, d: [8, 10.6], scale: [0.7, 1.0] },
          { kind: 'dl_forest', per100: 14, d: [250, 330], side: 'right', scale: [0.8, 1.2] },
          { kind: 'dl_grass', per100: 120, d: [12, 26], side: 'left', scale: [0.6, 1.0] },
        ] },
      { at: 3650, id: 'ga', name: 'Ga Đà Lạt', terrain: sides(dlTown, dlTown), ground: DL_GROUND, pavement: 2.4, verge: 1,
        plants: [
          { kind: 'dl_pine1', per100: 8, d: [18, 90], scale: [0.8, 1.15] },
          { kind: 'dl_broad', per100: 5, d: [20, 60], scale: [0.8, 1.1] },
          { kind: 'dl_bush', per100: 16, d: [15, 24], scale: [0.6, 1.0] },
          { kind: 'dl_grass', per100: 110, d: [7.4, 24], scale: [0.6, 1.0] },
          { kind: 'dl_flowers', per100: 30, d: [7.6, 10], scale: [0.6, 0.9] },
        ] },
      { at: 4400, id: 'villa', name: 'Phố biệt thự', terrain: sides(dlTown, dlTown), ground: DL_GROUND, pavement: 2.6, verge: 1,
        plants: [
          { kind: 'dl_pine2', per100: 12, d: [22, 90], scale: [0.8, 1.15] },
          { kind: 'dl_maianh', per100: 6, d: [6.4, 8], scale: [0.7, 0.95] },
          { kind: 'dl_bush', per100: 14, d: [5.8, 7], scale: [0.5, 0.9] },
          { kind: 'dl_flowers', per100: 40, d: [6, 8], scale: [0.6, 1.0] },
          { kind: 'dl_grass', per100: 130, d: [5.8, 20], scale: [0.6, 1.0] },
        ] },
      { at: 5050, id: 'cho', name: 'Chợ đêm', people: { density: 0.95, activities: ['bán hàng chợ đêm', 'ăn bánh tráng nướng', 'uống sữa đậu nành nóng', 'đi dạo', 'chụp ảnh'] }, terrain: sides(dlTown, dlTown), ground: { ...DL_GROUND, land: ['soil', [0.6, 0.55, 0.48]] }, pavement: 3.4, verge: 0.3,
        plants: [{ kind: 'dl_pine0', per100: 6, d: [26, 80], scale: [0.8, 1.1] }] },
    ],
    events: [
      { at: 90, span: 90, kind: 'daquy', name: 'Dã quỳ nở vàng' },
      { at: 320, span: 20, kind: 'datanla', name: 'Thác trong rừng thông', clear: [-28, -5] },
      { at: 530, span: 40, kind: 'camping', name: 'Cắm trại đồi thông', clear: [5, 14] },
      { at: 700, span: 90, kind: 'mist', name: 'Sương thung lũng' },
      { at: 940, span: 90, kind: 'daquy', name: 'Đồi dã quỳ' },
      { at: 1180, kind: 'birds', name: 'Chim rừng', params: { d: 26, count: 12, height: 10, color: '#2a2c30', size: 0.45 } },
      { at: 1380, span: 90, kind: 'greenhouses', name: 'Nhà kính trồng hoa' },
      { at: 1600, span: 50, kind: 'strawberry', name: 'Vườn dâu tây' },
      { at: 1800, span: 64, kind: 'hydrangeas', name: 'Đồi cẩm tú cầu' },
      { at: 2040, span: 64, kind: 'flowerrows', name: 'Cánh đồng hoa' },
      { at: 2300, span: 80, kind: 'swans', name: 'Thiên nga trên hồ' },
      { at: 2500, span: 26, kind: 'carriage', name: 'Xe ngựa ven hồ', lead: 500, trail: 260 },
      { at: 2700, span: 30, kind: 'thuyta', name: 'Thủy Tạ', lead: 900 },
      { at: 2900, span: 60, kind: 'anglers', name: 'Câu cá ven hồ' },
      { at: 3100, span: 100, kind: 'blossom', name: 'Mai anh đào' },
      { at: 3360, span: 80, kind: 'swans', name: 'Đạp thiên nga' },
      { at: 3520, span: 40, kind: 'picnic', name: 'Cà phê ven hồ' },
      { at: 3760, span: 48, kind: 'station', name: 'Ga Đà Lạt', lead: 900, clear: [-46, -6] },
      { at: 3960, span: 30, kind: 'train', name: 'Tàu hơi nước', lead: 700, trail: 260 },
      { at: 4200, span: 90, kind: 'mist', name: 'Sương chiều' },
      { at: 4460, span: 56, kind: 'villas', name: 'Biệt thự và cẩm tú cầu' },
      { at: 4740, span: 100, kind: 'blossom', name: 'Đường hoa anh đào Đà Lạt' },
      { at: 5080, span: 64, kind: 'nightmarket', name: 'Chợ đêm Đà Lạt' },
      { at: 5290, span: 20, kind: 'banhtrang', name: 'Bánh tráng nướng', clear: [4, 8] },
      { at: 5500, span: 20, kind: 'soymilk', name: 'Sữa đậu nành nóng', clear: [-9, -4] },
      { at: 5700, span: 60, kind: 'nightmarket', name: 'Phố ẩm thực đêm' },
    ],
  },
  init: dlInit,
};

/* =====================================================================================
   ĐÈO HẢI VÂN: from the fish-sauce village of Nam Ô the road climbs the green wall above
   the sea, past the railway and the clouds to the old gate at the summit, then down to the
   lagoon of Lăng Cô. Late winter into spring, clouds on the ridge.
   ===================================================================================== */
const HV_H = (s) => 5.6 + 44 * smooth(450, 2800, s) * (1 - smooth(3200, 5050, s)) + 0.4 * Math.sin(s / 80);
const HV_RAIL = (s) => 3.4 + (HV_H(s) - 5.6) * 0.42;
// sea side: the slope steps down to the railway ledge and then into the water
const hvCliffR = (s, a, ry) => {
  const rail = HV_RAIL(s);
  if (a < 7.5) return ry - 0.3;
  if (a < 22) return lerp(ry - 0.6, rail - 0.3, smooth(7.5, 22, a)) + 0.6 * fbm(s / 17, a / 7) * smooth(9, 14, a) * (1 - smooth(16, 21, a));
  if (a < 36) return rail - 0.35;
  return lerp(rail - 0.6, -6, smooth(36, 52 + rail * 1.2, a)) + 1.5 * fbm(s / 23, a / 11) * (1 - smooth(60, 80, a));
};
// mountain side: the cut bank and then the forested wall
const hvCliffL = (s, a, ry) => ry - 0.3 + smooth(6, 15, a) * (6 + 5 * fbm(s / 30, a / 11)) + Math.max(0, a - 15) * 0.62 + smooth(24, 70, a) * 24 * ridged(s / 110, a / 90);
const hvVillageR = (s, a, ry) => (a < 30 ? ry - 0.3 : lerp(ry - 0.5, -4, smooth(30, 52, a)));
const hvVillageL = (s, a, ry) => ry - 0.3 + smooth(46, 130, a) * (34 + 20 * ridged(s / 130, a / 90));
const hvLagoonL = (s, a, ry) => {
  if (a < 17) return ry - 0.3;
  if (a < 250) return lerp(ry - 0.6, -3, smooth(17, 26, a));
  return -3 + smooth(250, 290, a) * (ry + 3) + smooth(280, 430, a) * (60 + 40 * ridged(s / 170, a / 130));
};

// rows of glazed earthen jars fermenting fish sauce
function fishJars(b, rnd) {
  for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) {
    const x = i * 1.25 - 1.9 + rnd() * 0.1, z = k * 1.2 - 3, s = 0.85 + rnd() * 0.25;
    b.lathe(x, 0, z, [[0.3 * s, 0], [0.52 * s, 0.32 * s], [0.55 * s, 0.6 * s], [0.4 * s, 0.9 * s], [0.34 * s, 0.98 * s]], pick(rnd, ['paint#6a3a1e', 'paint#7a4a28', 'paint#58301c']), { seg: 12 });
    b.cyl(x, 0.96 * s, z, 0.4 * s, 0.4 * s, 0.05, rnd() < 0.5 ? 'wood#8a6c48' : 'metal#8c9296', { seg: 12 });
    if (rnd() < 0.3) b.cyl(x, 1.0 * s, z, 0.06, 0.1, 0.16, 'stone#8c8474', { seg: 7 });
  }
}
// concrete posts painted white with red caps along the drop
function guardPosts(b) {
  for (let z = -10; z < 10; z += 2.5) b.box(-0.14, -0.4, z, 0.14, 0.72, z + 0.42, 'paint#eeeae0').box(-0.15, 0.5, z - 0.01, 0.15, 0.73, z + 0.43, 'paint#c8281c');
}
function railBed(b) {
  b.box(-2.0, -0.9, -10, 2.0, 0, 10, 'rubble#8c8478');
  for (let z = -10; z < 10; z += 0.9) b.box(-1.25, 0, z, 1.25, 0.14, z + 0.3, 'concrete#a8a49a');
  for (const x of [-0.72, 0.72]) b.beam(V(x, 0.22, -10), V(x, 0.22, 10), 0.1, 'metal#8a7c70');
}
// a diesel locomotive and coach of the north–south line (plain livery, no lettering)
function dieselLoco(b) {
  for (const z of [-4.6, -3.0, 3.0, 4.6]) for (const x of [-0.75, 0.75]) b.mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.14, 14).rotateZ(Math.PI / 2), 'metal#1c1e22', new THREE.Matrix4().makeTranslation(x, 0.5, z));
  b.box(-1.4, 0.85, -6.4, 1.4, 1.25, 6.4, 'metal#2a2c30', { bottom: true });
  b.box(-1.3, 1.25, -5.2, 1.3, 3.3, 3.4, 'paint#b8281c').box(-1.32, 1.9, -5.2, 1.32, 2.35, 3.4, 'paint#f0ece0');
  b.box(-1.4, 1.25, 3.4, 1.4, 3.85, 5.9, 'paint#b8281c').box(-1.42, 1.9, 3.38, 1.42, 2.35, 5.92, 'paint#f0ece0');
  for (const s of [-1, 1]) b.quad(V(s * 1.42, 2.6, 4.0 + (s > 0 ? 1.5 : 0)), V(s * 1.42, 2.6, 4.0 + (s > 0 ? 0 : 1.5)), V(s * 1.42, 3.45, 4.0 + (s > 0 ? 0 : 1.5)), V(s * 1.42, 3.45, 4.0 + (s > 0 ? 1.5 : 0)), 'window');
  b.quad(V(-1.1, 2.6, 5.92), V(1.1, 2.6, 5.92), V(1.1, 3.5, 5.92), V(-1.1, 3.5, 5.92), 'window');
  for (let z = -4.6; z < 3; z += 0.45) for (const s of [-1, 1]) b.box(s * 1.33 - 0.02, 2.55, z, s * 1.33 + 0.02, 3.05, z + 0.18, 'metal#3a2020');
  for (const x of [-0.8, 0.8]) blob(b, x, 1.6, 6.0, 0.16, 0.16, 0.08, { l: 'paint', c: '#fff0b0', glow: 2.6 });
}
function dieselCoach(b) {
  for (const z of [-5.6, -4.2, 4.2, 5.6]) for (const x of [-0.75, 0.75]) b.mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 14).rotateZ(Math.PI / 2), 'metal#1c1e22', new THREE.Matrix4().makeTranslation(x, 0.45, z));
  b.box(-1.38, 0.8, -7.2, 1.38, 1.05, 7.2, 'metal#2a2c30', { bottom: true });
  b.box(-1.42, 1.05, -7, 1.42, 3.45, 7, 'paint#e8e6e0').box(-1.44, 1.05, -7.02, 1.44, 1.9, 7.02, 'paint#1f4c8c').box(-1.445, 1.9, -7.025, 1.445, 2.05, 7.025, 'paint#c82c20');
  for (let z = -6.4; z < 6; z += 1.3) for (const s of [-1, 1]) b.quad(V(s * 1.45, 2.2, z + (s > 0 ? 0.95 : 0)), V(s * 1.45, 2.2, z + (s > 0 ? 0 : 0.95)), V(s * 1.45, 3.0, z + (s > 0 ? 0 : 0.95)), V(s * 1.45, 3.0, z + (s > 0 ? 0.95 : 0)), 'window');
  b.quad(V(-1.3, 3.45, 7), V(0, 3.9, 7), V(0, 3.9, -7), V(-1.3, 3.45, -7), 'metal#9ca0a4').quad(V(0, 3.9, 7), V(1.3, 3.45, 7), V(1.3, 3.45, -7), V(0, 3.9, -7), 'metal#9ca0a4');
}
// Hải Vân Quan: the brick gate of the Nguyễn dynasty on the crest, with its carved plaque
function hvGate(b, plaque) {
  const brick = 'brick#c4805a', stone = 'stone#bcb6a6';
  b.box(-10, -3, -3.6, 10, 0.4, 3.6, stone);
  for (const s of [-1, 1]) {
    b.box(s > 0 ? 2.0 : -8, 0.4, -3, s > 0 ? 8 : -2.0, 6.4, 3, brick);
    // weathered stone courses and moss
    b.box(s > 0 ? 1.9 : -8.1, 0.4, -3.1, s > 0 ? 8.1 : -1.9, 1.2, 3.1, stone);
    for (let i = 0; i < 22; i++) blob(b, s * (2.4 + (i % 7) * 0.8), 1.4 + (i % 5) * 1.05, 3.02, 0.28, 0.16, 0.04, i % 2 ? 'leaf#4a6428' : 'leaf#627c30');
  }
  // the arched passage
  for (let i = 0; i < 12; i++) {
    const a = Math.PI * i / 12, c = Math.PI * (i + 1) / 12, R = 2.0, y0 = 2.6;
    for (const z of [3.02, -3.02]) {
      const q = [V(Math.cos(a) * R, y0 + Math.sin(a) * R, z), V(Math.cos(a) * (R + 0.55), y0 + Math.sin(a) * (R + 0.55), z), V(Math.cos(c) * (R + 0.55), y0 + Math.sin(c) * (R + 0.55), z), V(Math.cos(c) * R, y0 + Math.sin(c) * R, z)];
      b.quad(...(z > 0 ? q : [q[3], q[2], q[1], q[0]]), i % 2 ? 'stone#c8c0ac' : 'stone#b4ac98');
      const up = [V(Math.cos(a) * (R + 0.55), y0 + Math.sin(a) * (R + 0.55), z), V(Math.cos(a) * (R + 0.55), 6.4, z), V(Math.cos(c) * (R + 0.55), 6.4, z), V(Math.cos(c) * (R + 0.55), y0 + Math.sin(c) * (R + 0.55), z)];
      b.quad(...(z > 0 ? [up[3], up[2], up[1], up[0]] : up), brick);
    }
    b.quad(V(Math.cos(a) * R, y0 + Math.sin(a) * R, -3), V(Math.cos(a) * R, y0 + Math.sin(a) * R, 3), V(Math.cos(c) * R, y0 + Math.sin(c) * R, 3), V(Math.cos(c) * R, y0 + Math.sin(c) * R, -3), 'brick#7c4430', { double: true });
  }
  for (const s of [-1, 1]) b.quad(V(s * 2.0, 0.4, s * 3), V(s * 2.0, 0.4, -s * 3), V(s * 2.0, 2.6, -s * 3), V(s * 2.0, 2.6, s * 3), 'brick#7c4430', { double: true });
  // cornice, parapet and the plaque above the arch
  b.box(-8.4, 6.4, -3.4, 8.4, 6.9, 3.4, stone);
  for (let x = -8; x < 8; x += 1.5) for (const z of [-3.2, 2.7]) b.box(x, 6.9, z, x + 0.9, 7.7, z + 0.5, brick);
  b.box(-3.4, 4.95, 3.0, 3.4, 6.25, 3.2, 'stone#d8d2c0');
  b.sign(plaque, 0, 5.6, 3.24, { width: 6.4 });
  // the low rampart running off along the ridge; on the road side (+x) only its stub, the road is there
  for (const s of [-1, 1]) for (let i = 0; i < (s < 0 ? 6 : 1); i++) b.box(s * (8 + i * 2.2) - 1.1, -3, -1, s * (8 + i * 2.2) + 1.1, 3.2 - i * 0.45, 1, i % 2 ? stone : 'rubble#8c867a');
}
// old hexagonal blockhouse left from the wars
function bunker(b) {
  b.cyl(0, -1, 0, 3.0, 2.9, 3.4, 'concrete#8c8a80', { seg: 6 });
  b.cyl(0, 2.4, 0, 3.35, 3.2, 0.55, 'concrete#7c7a72', { seg: 6 });
  for (let i = 0; i < 6; i++) b.at(0, 0, 0, i * Math.PI / 3 + Math.PI / 6, () => b.box(-0.9, 1.35, 2.5, 0.9, 1.75, 2.62, 'paint#14120e'));
  b.box(-0.6, -0.3, 2.4, 0.6, 1.2, 2.66, 'paint#1a1612');
  for (let i = 0; i < 30; i++) { const a = i * 2.4; blob(b, Math.cos(a) * 2.95, (i % 7) * 0.3, Math.sin(a) * 2.95, 0.3, 0.2, 0.3, 'leaf#4c6828'); }
}
// little roadside shrine where drivers light incense before the pass
function shrine(b) {
  b.box(-1.2, -0.6, -1, 1.2, 0.5, 1, 'stone#a8a294');
  b.box(-0.85, 0.5, -0.7, 0.85, 1.9, 0.5, 'plaster#e8c874', { top: false });
  b.opening(-0.45, 0.6, 0.45, 1.65, 0.52, 'paint#7a1c10', { wall: 'plaster#e8c874', frame: 'paint#c8382c', depth: 0.15, sill: false });
  b.hip(0, 1.9, -0.1, 1.9, 1.4, 0.75, 'tile#b0482c', { over: 0.35, lift: 0.25, sag: 0.15 });
  b.lathe(0, 0.5, 0.78, [[0.12, 0], [0.22, 0.18], [0.2, 0.3]], 'metal#c8a040', { seg: 9 });
  for (let i = -2; i <= 2; i++) { b.beam(V(i * 0.04, 0.75, 0.78), V(i * 0.07, 1.25, 0.8), 0.01, 'wood#8a2a18'); blob(b, i * 0.07, 1.27, 0.8, 0.014, 0.02, 0.014, { l: 'paint', c: '#ff6a20', glow: 2.5 }); }
}
// touring bikes drawn up together, some still loaded (the traffic's own models)
function tourers(rnd) {
  return parkedRow(Array.from({ length: 4 }, (_, i) => [i % 2 ? 'cubCargo' : 'cub', { x: i * 1.05 - 1.6, z: rnd() * 0.3, ry: rnd() * 0.36 - 0.18, paint: pick(rnd, BODIES) }]));
}

function hvInit(assets, kit) {
  const t = toolbox(assets, kit, 610);
  const { parts, leafMat } = t;
  const flag = flagSign(kit);
  const sg = signSet(kit, [
    ['NƯỚC MẮM NAM Ô', '#7a2a14', '#ffe9a0'], ['CÀ PHÊ ĐỈNH ĐÈO', '#4a2e1c', '#f4e8c0'], ['QUÀ LƯU NIỆM', '#1f5c5c'], ['HẢI SẢN LĂNG CÔ', '#1f5c9c'], ['HÀU SỮA NƯỚNG', '#b8481c', '#fff0c0'],
  ]);
  const plaque = kit.sign({ w: 6.4, h: 1.05, lines: [{ t: '天下第一雄關', size: 0.72, font: kit.fonts.serif }], bg: '#c8c2b0', fg: '#241c14', border: '#5c5446', lit: 0 });
  const board = kit.sign({ w: 3.6, h: 1.4, lines: [{ t: 'HẢI VÂN QUAN', size: 0.46, font: kit.fonts.serif }, { t: 'Đỉnh đèo Hải Vân · cao khoảng 500 m', size: 0.22 }, { t: 'Di tích quốc gia', size: 0.2, weight: 500 }], bg: '#2c4c34', fg: '#f4ecd0', border: '#f4ecd0', lit: 0.25 });

  t.wood('hv_forest', ['camphor', 'broad', 'tamarind', 'camphor'], { n: 7, wide: 15, h: 7, seed: 611 });
  t.forest('hv_bush', { species: 'bush', h: 1.55, w: 1.08 });
  t.forest('hv_tree', { species: 'camphor', h: 7 });
  t.forest('hv_casu', { species: 'casuarina', h: 11 });
  t.forest('hv_coco', { species: 'palm', h: 10.5 });
  t.forest('hv_banana', { species: 'banana', h: 3.3 });
  t.blades('hv_grass', { clump: 'grass_a', h: 0.6, w: 0.95 });
  t.blades('hv_lau', { clump: 'tussock', h: 1.55, w: 0.9 });
  t.stone('hv_rock', (s, r) => { boulder(s, r, 0, 0.7, 0, 1.8, 1.4, 1.5, '#7c746a', 0.45); boulder(s, r, 1.6, 0.3, 0.7, 1.0, 0.8, 0.9, '#948a7c', 0.3); });
  t.stone('hv_cliff', (s, r) => { for (let i = 0; i < 13; i++) boulder(s, r, r() * 5 - 2.5, r() * 6 - 1, r() * 14 - 7, 1.4 + r() * 2, 1.4 + r() * 2.4, 1.4 + r() * 2, pick(r, ['#9a9282', '#aca290', '#868a70']), 0.85); });
  t.stone('hv_searock', (s, r) => { for (let i = 0; i < 9; i++) boulder(s, r, r() * 12 - 6, r() * 1.4, r() * 12 - 6, 1.2 + r() * 2.2, 0.9 + r() * 1.6, 1.2 + r() * 2, pick(r, ['#5c564c', '#776e62']), 0.1); });
  t.make('hv_surf', (b) => {
    const r = rng(617);
    let last = null;
    for (let i = 0; i <= 40; i++) {
      const z = i - 20, mid = 0.8 * Math.sin(z * 0.21) + 0.35 * Math.sin(z * 0.57 + 2);
      const w = (0.3 + 0.22 * Math.sin(z * 0.37 + 1) + r() * 0.16) * Math.min(1, 0.2 + (20 - Math.abs(z)) / 6);
      const next = [V(mid - w, 0, z), V(mid + w, 0, z)];
      if (last) b.quad(last[0], next[0], next[1], last[1], 'paint#d4e2e2');
      last = next;
      for (let k = 0; k < 2; k++) { const x = mid + (k ? -1 : 1) * (0.9 + r() * 1.6), a = 0.08 + r() * 0.22, c = z + r(); b.quad(V(x - a, 0.01, c), V(x, 0.01, c + a * 2), V(x + a, 0.01, c), V(x, 0.01, c - a * 2), 'paint#a9c4c6'); }
    }
  });
  t.make('hv_jars', (b) => fishJars(b, rng(618)));
  t.make('hv_posts', guardPosts);
  t.make('hv_rail', railBed);
  parts.hv_rail.castShadow = false;
  t.make('hv_loco', dieselLoco);
  t.make('hv_coach', dieselCoach);
  t.make('hv_gate', (b) => hvGate(b, plaque));
  t.make('hv_board', (b) => { for (const x of [-1.5, 1.5]) b.cyl(x, -0.3, 0, 0.07, 0.07, 2.6, 'wood#5a4028', { seg: 7 }); b.sign(board, 0, 1.9, 0.02, { width: 3.6, back: true, edge: 'wood#3a2814' }); });
  t.make('hv_bunker', bunker);
  t.make('hv_shrine', shrine);
  for (let v = 0; v < 2; v++) parts[`hv_tour${v}`] = tourers(rng(620 + v));
  for (let v = 0; v < 3; v++) t.make(`hv_stall${v}`, (b) => marketStall(b, sg[[1, 2, 1][v]], rng(622 + v), v));
  t.make('hv_eat', (b) => eatery(b, rng(626)));
  for (let v = 0; v < 2; v++) t.make(`hv_thung${v}`, (b) => thung(b, rng(627 + v)));
  for (let v = 0; v < 2; v++) t.make(`hv_boat${v}`, (b) => bluBoat(b, flag, rng(629 + v)));
  for (let v = 0; v < 3; v++) t.make(`hv_low${v}`, (b) => coastHouse(b, v));
  for (let v = 0; v < 3; v++) {
    const o = { w: [4.6, 5.2, 4.2][v], floors: [2, 2, 2][v], colour: PASTEL[[4, 1, 7][v]], sign: sg[[0, 3, 4][v]], roof: 'tile', d: 7 };
    t.lod(`hv_house${v}`, (b) => tubeHouse(b, rng(631 + v), o), (b) => tubeFar(b, o));
  }
  for (let v = 0; v < 2; v++) t.make(`hv_raft${v}`, (b) => raftHouse(b, v, rng(635 + v)));
  t.make('hv_pen', fishPen);
  t.make('hv_deck', (b) => {
    b.box(-4, -0.25, -2.4, 4, 0, 2.4, 'concrete#b8b4a8');
    for (const x of [-3.6, 0, 3.6]) b.beam(V(x, -0.2, 2.2), V(x, -9, -2), 0.4, 'concrete#8c8a82');
    for (const [a, c] of [[V(-4, 0, 2.4), V(4, 0, 2.4)], [V(-4, 0, -2.4), V(-4, 0, 2.4)], [V(4, 0, -2.4), V(4, 0, 2.4)]]) b.railing(a, c, 1.05, 'metal#e8e4d8', { gap: 0.8, post: 0.09 });
    const r = rng(640);
    flagPole(b, flag, 4.5);
  });
  const falls = kit.own(fallsTexture());
  const fallsMat = kit.own(new THREE.MeshStandardMaterial({ map: falls, transparent: true, depthWrite: false, roughness: 0.4, emissive: '#8c9cb0', emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  const mist = mistMaterial(0.66);
  kit.own(mist); kit.own(mist.userData.tex);

  const populate = (f) => {
    const r = f.rnd;
    for (let s = f.s0; s < f.s0 + f.length; s += 1) {
      const seg = f.segmentAt(s), id = seg.id, edge = f.half + seg.pavement;
      const climb = id === 'leo' || id === 'vach' || id === 'dinh' || id === 'xuong';
      if (climb) {
        if (s % 20 === 10) f.put('hv_posts', s, f.half + 2.0, { y: f.roadY(s) - 0.12, rot: f.heading(s) });
        if (s % 20 === 4) f.put('hv_rail', s, 29, { y: HV_RAIL(s) - 0.3, rot: f.heading(s) });
        // outcrops of the cut face, kept clear of the carriageway, the falls and the old gate
        if (s % 17 === 5 && r() < 0.5 && Math.abs(s - 1068) > 22 && Math.abs(s - 3858) > 22 && Math.abs(s - 2890) > 85) {
          const sc = 0.6 + r() * 0.6, d = -(f.half + 1.6 + 6 * sc + r() * 2);
          f.put('hv_cliff', s, d, { y: f.roadY(s) - 0.9, rot: (r() < 0.5 ? 0 : Math.PI) + r() * 0.3 - 0.15, scale: sc });
          for (let i = 0; i < 4; i++) f.put('hv_bush', s + (i - 1.5) * 3.6 * sc, d - (i % 2) * 2 * sc, { y: f.roadY(s) - 0.9 + (3.6 + r() * 2) * sc, rot: r() * TAU, scale: 0.7 + r() * 0.8 });
        }
        if (s % 13 === 2 && r() < 0.6) f.put('hv_searock', s, 50 + HV_RAIL(s) * 1.1 + r() * 8, { y: -0.6, rot: r() * 6, scale: 0.6 + r() * 0.9 });
        if (s % 40 === 20) f.put('hv_surf', s, 55 + HV_RAIL(s) * 1.1, { y: f.level + 0.07, rot: f.heading(s) });
      }
      if (id === 'namo' || id === 'langco') {
        if (s % 40 === 20) f.put('hv_surf', s, 45.5 + 2 * Math.sin(s / 30), { y: f.level + 0.07, rot: f.heading(s) });
        if (s % 7 === 3) for (const side of id === 'namo' ? [-1] : [1]) {
          const d = side * (edge + 6);
          if (r() < 0.75 && f.free(s, d, 3)) { const k = (r() * 8) | 0; f.put(k < 6 ? `hv_low${k % 3}` : `hv_house${k % 3}`, s, d, { face: 'road', y: f.roadY(s) - 0.05 }); f.reserve(s - 3.5, s + 3.5, d - 5, d + 5); }
        }
        if (s % 90 === 44) f.put(`hv_boat${(r() * 2) | 0}`, s, 70 + r() * 80, { y: f.level - 0.2, rot: r() * TAU });
        if (s % 14 === 7 && r() < 0.5) { const d = 33 + r() * 9; f.put(`hv_thung${(r() * 2) | 0}`, s, d, { y: f.groundY(s, d) - 0.03, rot: r() * 6 }); }
      }
      if (id === 'langco' && s % 18 === 6 && r() < 0.6) f.put('hv_pen', s, -(46 + r() * 130), { y: f.level - 0.15, rot: r() * 0.5 });
      // the forest on the mountain wall
      if (climb && s % 3 === 0 && !(Math.abs(s - 1068) < 16 || Math.abs(s - 3858) < 16 || (s > 2840 && s < 2950))) { const d = -(19 + r() * r() * 120); f.put('hv_forest', s, d, { y: f.groundY(s, d) - 1.6, rot: r() * TAU, scale: 0.7 + r() * 0.8 }); }
    }
  };

  const waterfall = (f, s, d, height, width) => {
    const y = f.roadY(s) - 0.5;
    f.put('hv_cliff', s, d - 8.5, { y: y - 1.5, scale: 1.8 });
    f.put('hv_cliff', s + 4, d - 9.5, { y: y + 4.5, scale: 1.3, rot: 0.3 });
    fallVeils(f, fallsMat, s, d + 1.6, y, width, height);
    const spray = cloudBank(f, mist, [-1, 0, 1].map((i) => ({ s: s + i * width * 0.3, d: d + 2.8, y: y + 0.9, w: width * 0.7, h: 1.2 })));
    return { update: (q) => { falls.offset.y = (q.t * 0.55) % 1; spray.update(q); } };
  };
  const clouds = (f, seed, span, side, lo, hi, n = 20) => {
    const r = rng(seed), puffs = Array.from({ length: n }, () => ({ s: f.at - 60 + r() * span, d: side(r), y: f.roadY(f.at) + lo + r() * (hi - lo), w: 28 + r() * 46, h: 7 + r() * 9 }));
    return { update: cloudBank(f, mist, puffs).update };
  };

  const events = {
    nuocmam(f) { for (let i = 0; i < 7; i++) f.put('hv_jars', f.at + i * 9, f.half + 6.4 + (i % 2) * 3.4, { y: f.roadY(f.at + i * 9) - 0.05, rot: f.heading(f.at) }); f.put('hv_stall0', f.at + 16, f.half + 3.2, { y: f.roadY(f.at + 16), rot: f.heading(f.at) - Math.PI / 2 }); f.reserve(f.at - 8, f.at + 66, 5, 16); },
    namoreef(f) {
      for (let i = 0; i < 8; i++) f.put('hv_searock', f.at + i * 9 + f.rnd() * 4, 46 + f.rnd() * 9, { y: f.level - 0.5, rot: f.rnd() * 6 });
      for (let i = 0; i < 6; i++) { const s = f.at + i * 10; f.put(`hv_thung${i % 2}`, s, 36 + (i % 3) * 3, { y: f.groundY(s, 36 + (i % 3) * 3), rot: i }); }
      for (let i = 0; i < 4; i++) f.put(`hv_boat${i % 2}`, f.at + i * 17, 62 + (i % 2) * 18, { y: f.level - 0.2, rot: f.heading(f.at) + Math.PI / 2 + i * 0.3 });
    },
    train(f) {
      const d = 29;
      const cars = [['hv_loco', 0], ['hv_coach', -14.6], ['hv_coach', -29.6], ['hv_coach', -44.6], ['hv_coach', -59.6]].map(([p, off]) => ({ off, m: mover(f, parts[p], f.at + off, d, HV_RAIL(f.at), 0) }));
      const dir = f.params?.dir || 1;
      return {
        update: (q) => {
          // the train keeps pace with the traveller for a while, so it is seen rounding the bends
          const lead = f.at + dir * ((q.s - f.at) * 0.3 + 20);
          cars.forEach((c) => {
            const at = lead + dir * c.off;
            c.m.position.set(f.roadX(at) + d, HV_RAIL(at) - 0.05, -(at - f.zero));
            c.m.rotation.set(Math.atan2(HV_RAIL(at + 4) - HV_RAIL(at - 4), 8) * dir, f.heading(at) + (dir > 0 ? Math.PI : 0), 0, 'YXZ');
          });
        },
      };
    },
    suoi(f) { f.reserve(f.at - 6, f.at + 24, -20, -6); return waterfall(f, f.at + 8, -13.5, 9, 2.8); },
    vongcanh(f) { f.put('hv_deck', f.at, f.half + 5.2, { y: f.roadY(f.at) - 0.12, rot: f.heading(f.at) - Math.PI / 2 }); f.put('hv_tour0', f.at + 13, f.half + 1.2, { y: f.roadY(f.at + 13) - 0.05, rot: f.heading(f.at) + 1.4, scale: 0.9 }); f.reserve(f.at - 8, f.at + 18, 4, 14); },
    phuot(f) { for (let i = 0; i < 2; i++) f.put(`hv_tour${i}`, f.at + i * 13, f.half + 1.5, { y: f.roadY(f.at + i * 13) - 0.05, rot: f.heading(f.at) + Math.PI / 2 }); },
    may(f) { return clouds(f, 650 + Math.round(f.at), 240, (r) => (r() < 0.65 ? 40 + r() * 130 : -(30 + r() * 80)), -14, 14, 24); },
    maydinh(f) { return clouds(f, 660, 420, (r) => (r() < 0.5 ? 24 + r() * 90 : -(20 + r() * 70)), -6, 22, 34); },
    caphe(f) { for (let i = 0; i < 3; i++) f.put(i === 1 ? 'hv_stall2' : 'hv_eat', f.at + i * 7, -(f.half + 2.8), { face: 'road', y: f.roadY(f.at + i * 7) + 0.02 }); f.reserve(f.at - 6, f.at + 22, -10, -5); },
    bunker(f) { f.put('hv_bunker', f.at, -(f.half + 7), { y: f.roadY(f.at) - 0.2, rot: 0.4 }); f.put('hv_bunker', f.at + 34, f.half + 5.6, { y: f.groundY(f.at + 34, f.half + 6.6) - 0.2, rot: -0.3, scale: 0.85 }); f.reserve(f.at - 6, f.at + 6, -16, -5); f.reserve(f.at + 28, f.at + 40, 5, 14); },
    haivanquan(f) {
      // the gate stands on the crest just above the road, its plaque towards the Đà Nẵng side; its stone
      // footing (12.5 m to each side at this scale) ends short of the pavement
      const s = f.at + 68, y = f.roadY(s);
      f.put('hv_gate', s, -(f.half + 15), { y: y + 0.2, rot: f.heading(s) + 0.3, scale: 1.25 });
      f.put('hv_board', s - 34, f.half + 2.6, { y: f.roadY(s - 34) - 0.05, rot: f.heading(s - 34) - 0.35 });
      f.reserve(s - 30, s + 26, -44, -4);
    },
    hangrong(f) { for (let i = 0; i < 4; i++) f.put(`hv_stall${i % 3}`, f.at + i * 6, f.half + 3.4, { y: f.roadY(f.at + i * 6) - 0.02, rot: f.heading(f.at) - Math.PI / 2 }); f.put('hv_tour1', f.at + 28, -(f.half + 1.5), { y: f.roadY(f.at + 28) - 0.05, rot: f.heading(f.at) + Math.PI / 2 }); f.reserve(f.at - 6, f.at + 26, 4, 9); },
    mieu(f) { f.put('hv_shrine', f.at, -(f.half + 2.6), { face: 'road', y: f.roadY(f.at) - 0.05 }); f.put('hv_tree', f.at + 7, -(f.half + 6), { y: f.roadY(f.at + 7) - 0.3, scale: 1.1 }); f.reserve(f.at - 6, f.at + 10, -11, -4); },
    lau(f) { for (let i = 0; i < 70; i++) { const s = f.at + i * 1.5 + f.rnd(), d = (i % 2 ? -1 : 1) * (f.half + 1.8 + f.rnd() * 3); f.put('hv_lau', s, d, { y: f.groundY(s, d) - 0.1, rot: f.rnd() * 6, scale: 0.8 + f.rnd() * 0.6 }); } },
    nuoihau(f) {
      // the oyster stakes and raft houses of Lập An lagoon
      for (let i = 0; i < 40; i++) { const s = f.at + (i % 10) * 6, d = -(27 + Math.floor(i / 10) * 7); f.put('hv_pen', s, d, { y: f.level - 0.25, rot: 0.05 * i }); }
      for (let i = 0; i < 4; i++) f.put(`hv_raft${i % 2}`, f.at + i * 26, -(56 + (i % 2) * 20), { y: f.level - 0.1, rot: f.heading(f.at) + i });
      for (let i = 0; i < 5; i++) f.build((b) => { thung(b, rng(670 + i)); person(b, { y: 0.1, pose: 'sit', top: '#4a5c7c', hat: 'non', skin: SKIN[3] }); }, f.at + 6 + i * 13, -(22 + (i % 2) * 9), { y: f.level - 0.12, rot: i * 2 });
    },
    hau(f) { for (let i = 0; i < 4; i++) f.put('hv_eat', f.at + i * 6.5, f.half + 3, { face: 'road', y: f.roadY(f.at + i * 6.5) + 0.02 }); f.put('hv_house1', f.at + 30, f.half + 9, { face: 'road', y: f.roadY(f.at + 30) }); },
  };

  return {
    parts, populate, events,
    backdrop(b) {
      // the Bạch Mã range running down into the sea: inland to the left, headlands ahead
      const land = (th) => smooth(0.45, -0.15, Math.cos(th));
      b.range({ r0: 780, r1: 1300, na: 900, nr: 34, height: (x, z, th, t) => { const m = land(th); return m < 0.03 ? 0 : b.crest(t, x, z) * b.sunGap(th, 0.4) * m * (80 + 210 * b.ridged(x / 360, z / 360)); } },
        { rock: '#445044', veg: '#2a4a2a', vegLine: 700, vegAmt: 1, haze: 0.33, bump: 0.95, mist: 1 }, -20);
      b.range({ r0: 1700, r1: 2600, na: 720, nr: 26, height: (x, z, th, t) => { const m = land(th) + Math.exp(-((b.angle(th, -68 * b.DEG) / 0.2) ** 2)) * 0.9; return m < 0.03 ? 0 : b.crest(t, x, z) * b.sunGap(th, 0.4) * m * (90 + 260 * b.ridged(x / 640 + 5, z / 640)); } },
        { rock: '#546272', veg: '#36505a', vegLine: 480, vegAmt: 0.75, haze: 0.6, bump: 0.7, mist: 0.7 }, -28);
      // far back across the bay, the towers of Đà Nẵng and Sơn Trà
      b.range({ r0: 2400, r1: 3000, na: 720, nr: 14, height: (x, z, th, t) => { const m = Math.exp(-((b.angle(th, 62 * b.DEG) / 0.3) ** 2)); return m < 0.03 ? 0 : b.crest(t, x, z) * m * (110 + 60 * b.ridged(x / 500, z / 500)); } },
        { rock: '#66788c', veg: '#4c6470', vegLine: 500, vegAmt: 0.5, haze: 0.78 }, -34);
    },
  };
}

const HV_GROUND = { verge: ['soil', [0.82, 0.7, 0.56]], land: ['meadow', [0.62, 0.84, 0.42]], shore: ['sand', [0.96, 0.9, 0.74]], rock: { above: 14, tint: [0.52, 0.56, 0.42] } };

const HAIVAN = {
  id: 'vn-haivan',
  country: 'Việt Nam', name: 'Đèo Hải Vân', flag: '🇻🇳', continent: 'asia', leftHand: false,
  blurb: 'Đèo mây bên biển: đường ray ven núi, Hải Vân Quan cổ kính và đầm Lăng Cô',
  kind: ['mountain', 'coast', 'road'],
  season: 'spring',
  road: { lanes: 2, laneWidth: 3.3, shoulder: 0.5, surface: 'asphalt', bend: 1.5, height: HV_H, markings: { centre: 'solid-yellow', edge: 'white' } },
  water: { level: 0, color: '#136c84', mix: 0.75, waves: 0.55 },
  times: { dawn: 4, day: 4, sunset: 3, night: 0.5 },
  weather: { clear: 6, overcast: 3, rain: 1, storm: 0.2, snow: 0, fog: 1.5 },
  air: { tint: '#b8d0e4', mix: 0.14, near: 220, far: 2200 },
  life: ['gulls'],
  traffic: { density: 0.25, mix: { scooter: 6, moto: 5, suv: 1, minivan: 1, pickup: 0.6, boxtruck: 0.8, bus: 0.5 }, local: [] },
  people: { density: 0.35, dress: ['áo gió', 'mũ bảo hiểm', 'nón lá', 'áo khoác'], activities: ['phượt xe máy', 'chụp ảnh', 'bán cà phê', 'kéo thúng', 'làm nước mắm'] },
  signs: { style: 'vienna', lang: 'vi', name: 'ĐÈO HẢI VÂN', alt: 'Lăng Cô' },
  authentic: {
    nuocmam: 'Chum nước mắm của làng nghề Nam Ô dưới chân đèo',
    namoreef: 'Ghềnh đá và thuyền thúng Nam Ô',
    train: 'Đường sắt Bắc Nam chạy men sườn đèo Hải Vân',
    suoi: 'Suối đổ từ dãy Bạch Mã',
    vongcanh: 'Điểm dừng ngắm vịnh Đà Nẵng',
    phuot: 'Phượt thủ đi xe máy qua đèo',
    may: 'Mây vờn sườn núi, gốc của tên Hải Vân',
    maydinh: 'Mây phủ đỉnh đèo',
    caphe: 'Quán cà phê ven đèo',
    bunker: 'Lô cốt cũ còn lại trên đỉnh và sườn đèo',
    haivanquan: 'Di tích Hải Vân Quan thời Nguyễn trên đỉnh đèo, biển đá Thiên hạ đệ nhất hùng quan phía Đà Nẵng',
    hangrong: 'Hàng quán lưu niệm đỉnh đèo',
    mieu: 'Miếu nhỏ tài xế thắp hương cầu bình an trên đèo',
    lau: 'Cỏ lau trắng ven đèo',
    nuoihau: 'Cọc nuôi hàu và nhà bè trên đầm Lập An, Lăng Cô',
    hau: 'Quán hàu và hải sản Lăng Cô',
    birds: 'Chim biển',
  },
  route: {
    length: 5800, limit: 45,
    zones: [{ from: 0, limit: 40 }, { from: 550, limit: 35 }, { from: 5000, limit: 45 }],
    blend: 120,
    segments: [
      { at: 0, id: 'namo', name: 'Làng Nam Ô', terrain: sides(hvVillageL, hvVillageR), ground: HV_GROUND, pavement: 2, verge: 1,
        plants: [
          { kind: 'hv_coco', per100: 8, d: [13, 26], side: 'right', scale: [0.8, 1.1] },
          { kind: 'hv_casu', per100: 7, d: [20, 34], side: 'right', scale: [0.7, 1.0] },
          { kind: 'hv_banana', per100: 5, d: [15, 30], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_tree', per100: 10, d: [18, 60], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_forest', per100: 14, d: [55, 150], side: 'left', scale: [0.8, 1.4] },
          { kind: 'hv_grass', per100: 60, d: [5, 14], scale: [0.6, 1.0] },
        ] },
      { at: 600, id: 'leo', name: 'Đường lên đèo', terrain: sides(gorge(hvCliffL, [[1068, 24], [3858, 24]]), hvCliffR), ground: HV_GROUND, verge: 0.8,
        plants: [
          { kind: 'hv_tree', per100: 14, d: [7, 18], side: 'left', scale: [0.6, 1.1] },
          { kind: 'hv_bush', per100: 40, d: [4.6, 18], scale: [0.5, 1.2] },
          { kind: 'hv_bush', per100: 22, d: [10, 21], side: 'right', scale: [0.8, 1.5] },
          { kind: 'hv_tree', per100: 5, d: [15, 21], side: 'right', scale: [0.4, 0.7] },
          { kind: 'hv_grass', per100: 90, d: [4.6, 12], scale: [0.6, 1.1] },
          { kind: 'hv_lau', per100: 7, d: [5, 10], scale: [0.6, 1.0] },
        ] },
      { at: 1650, id: 'vach', name: 'Vách đá trên biển', terrain: sides(gorge(hvCliffL, [[1068, 24], [3858, 24]]), hvCliffR), ground: { ...HV_GROUND, rock: { above: 9, tint: [0.6, 0.58, 0.5] } }, verge: 0.6,
        plants: [
          { kind: 'hv_rock', per100: 14, d: [7, 16], side: 'left', scale: [0.7, 1.6] },
          { kind: 'hv_bush', per100: 30, d: [4.6, 14], scale: [0.5, 1.0] },
          { kind: 'hv_bush', per100: 14, d: [10, 21], side: 'right', scale: [0.8, 1.3] },
          { kind: 'hv_lau', per100: 16, d: [4.6, 10], scale: [0.7, 1.2] },
          { kind: 'hv_grass', per100: 80, d: [4.6, 12], scale: [0.6, 1.1] },
          { kind: 'hv_tree', per100: 5, d: [8, 16], side: 'left', scale: [0.5, 0.8] },
        ] },
      { at: 2650, id: 'dinh', name: 'Đỉnh đèo · Hải Vân Quan', terrain: sides(gorge(hvCliffL, [[2900, 31, -0.55, 30, 56]]), hvCliffR), ground: HV_GROUND, pavement: 1.6, verge: 1,
        plants: [
          { kind: 'hv_bush', per100: 36, d: [5, 20], scale: [0.5, 1.1] },
          { kind: 'hv_tree', per100: 7, d: [13, 26], side: 'left', scale: [0.5, 0.9] },
          { kind: 'hv_grass', per100: 110, d: [5, 14], scale: [0.7, 1.2] },
        ] },
      { at: 3400, id: 'xuong', name: 'Đổ đèo ra Lăng Cô', terrain: sides(gorge(hvCliffL, [[1068, 24], [3858, 24]]), hvCliffR), ground: HV_GROUND, verge: 0.8,
        plants: [
          { kind: 'hv_tree', per100: 16, d: [7, 18], side: 'left', scale: [0.6, 1.2] },
          { kind: 'hv_bush', per100: 40, d: [4.6, 18], scale: [0.5, 1.2] },
          { kind: 'hv_bush', per100: 20, d: [10, 21], side: 'right', scale: [0.8, 1.5] },
          { kind: 'hv_banana', per100: 3, d: [6, 12], side: 'left', scale: [0.7, 1.0] },
          { kind: 'hv_grass', per100: 80, d: [4.6, 12], scale: [0.6, 1.1] },
        ] },
      { at: 4950, id: 'langco', name: 'Lăng Cô · Đầm Lập An', terrain: sides(hvLagoonL, hvVillageR), ground: HV_GROUND, pavement: 2, verge: 1,
        plants: [
          { kind: 'hv_coco', per100: 12, d: [15, 30], side: 'right', scale: [0.8, 1.15] },
          { kind: 'hv_casu', per100: 10, d: [22, 36], side: 'right', scale: [0.7, 1.0] },
          { kind: 'hv_coco', per100: 6, d: [8, 14], side: 'left', scale: [0.8, 1.1] },
          { kind: 'hv_grass', per100: 60, d: [5, 14], scale: [0.6, 1.0] },
        ] },
    ],
    events: [
      { at: 90, span: 60, kind: 'nuocmam', name: 'Làng nước mắm Nam Ô', clear: [6, 17] },
      { at: 320, span: 60, kind: 'namoreef', name: 'Ghềnh Nam Ô' },
      { at: 600, span: 30, kind: 'mieu', name: 'Miếu chân đèo' },
      { at: 800, span: 90, kind: 'train', name: 'Tàu Bắc Nam', lead: 500, trail: 320 },
      { at: 1060, span: 20, kind: 'suoi', name: 'Suối trên núi', clear: [-24, -5] },
      { at: 1270, span: 20, kind: 'vongcanh', name: 'Ngắm vịnh Đà Nẵng', clear: [4, 12] },
      { at: 1500, span: 30, kind: 'phuot', name: 'Đoàn phượt', clear: [3, 7] },
      { at: 1700, span: 90, kind: 'may', name: 'Mây sườn đèo' },
      { at: 1980, span: 20, kind: 'caphe', name: 'Cà phê ven đèo', clear: [-10, -4] },
      { at: 2180, span: 100, kind: 'lau', name: 'Cỏ lau trắng' },
      { at: 2420, span: 90, kind: 'train', name: 'Tàu qua khúc cua', lead: 500, trail: 320, params: { dir: -1 } },
      { at: 2640, span: 40, kind: 'bunker', name: 'Lô cốt cũ' },
      { at: 2838, span: 82, kind: 'haivanquan', name: 'Hải Vân Quan', lead: 900, trail: 180, clear: [-44, -5] },
      { at: 3060, span: 34, kind: 'hangrong', name: 'Hàng quán đỉnh đèo', clear: [[4, 9], [-7, -3]] },
      { at: 3100, span: 100, kind: 'maydinh', name: 'Biển mây đỉnh đèo', lead: 1000 },
      { at: 3450, span: 30, kind: 'vongcanh', name: 'Nhìn về Lăng Cô', clear: [4, 12] },
      { at: 3660, kind: 'birds', name: 'Chim biển', params: { d: 70, count: 14, height: 4, color: '#e8ecf0', size: 0.6 } },
      { at: 3850, span: 20, kind: 'suoi', name: 'Suối đổ đèo', clear: [-24, -5] },
      { at: 4080, span: 90, kind: 'train', name: 'Tàu xuống Lăng Cô', lead: 500, trail: 320 },
      { at: 4330, span: 100, kind: 'lau', name: 'Lau bên đường' },
      { at: 4560, span: 30, kind: 'phuot', name: 'Phượt thủ nghỉ chân', clear: [3, 7] },
      { at: 4800, span: 90, kind: 'may', name: 'Mây xuống núi' },
      { at: 5080, span: 78, kind: 'nuoihau', name: 'Đầm Lập An nuôi hàu', lead: 900 },
      { at: 5320, span: 34, kind: 'hau', name: 'Quán hàu Lăng Cô', clear: [4, 14] },
      { at: 5500, span: 78, kind: 'nuoihau', name: 'Nhà bè trên đầm' },
    ],
  },
  init: hvInit,
};

export const PLACES = [HALONG, SAPA, DANANG, SAIGON, DALAT, HAIVAN];
