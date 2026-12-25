// VIỆT NAM destination pack: Hạ Long Bay, Sa Pa, Đà Nẵng, Hồ Chí Minh City, Đà Lạt, Hải Vân Pass.
// (Hội An is the reference pack in example.js.) Everything here is original geometry; nothing is
// built until a place is chosen. Shared toolkit first, then one block per destination.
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

// Limestone and mountain rock: photographed rock projected from three sides, dark rain streaks,
// bedding bands, and vegetation where the vertices say so.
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
          vOP = op.xyz; vON = normalize(on); vVeg = veg; }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uRockMap; varying float vVeg; varying vec3 vOP, vON;
        float vnH(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float vnN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
          return mix(mix(mix(vnH(i), vnH(i+vec3(1,0,0)), f.x), mix(vnH(i+vec3(0,1,0)), vnH(i+vec3(1,1,0)), f.x), f.y),
                     mix(mix(vnH(i+vec3(0,0,1)), vnH(i+vec3(1,0,1)), f.x), mix(vnH(i+vec3(0,1,1)), vnH(i+vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          vec3 wt = abs(vON); wt = wt*wt*wt; wt /= (wt.x + wt.y + wt.z);
          vec3 tp = texture2D(uRockMap, vOP.zy / 11.).rgb * wt.x + texture2D(uRockMap, vOP.xz / 11.).rgb * wt.y + texture2D(uRockMap, vOP.xy / 11.).rgb * wt.z;
          float lum = dot(tp, vec3(.3, .6, .1));
          float streak = vnN(vec3(vOP.x*.34, vOP.y*.028, vOP.z*.34)) * .62 + vnN(vec3(vOP.x*1.3, vOP.y*.09, vOP.z*1.3)) * .38;
          float bands = vnN(vec3(vOP.x*.03, vOP.y*.42, vOP.z*.03));
          vec3 stone = diffuseColor.rgb * (.45 + lum * 2.4) * (.46 + 1.15 * smoothstep(.28, .72, streak)) * (.82 + .36 * bands);
          float leafy = vnN(vOP * .75) * .55 + vnN(vOP * 2.3) * .45;
          vec3 green = diffuseColor.rgb * (.35 + 1.45 * leafy);
          diffuseColor.rgb = mix(stone, green, smoothstep(.3, .7, vVeg + (leafy - .5) * .55));
        }`);
  };
  m.customProgramCacheKey = () => 'vn-rock';
  return m;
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

// one part from kit geometry (trunks, stems, fruit) and leaf cards: two draw groups
function woody(kit, leafMat, fn) {
  const b = new kit.Builder(), soup = new Soup();
  fn(b, soup);
  const n = b.p.length / 3, m = soup.count;
  const g = new THREE.BufferGeometry();
  const set = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
  const zero = (k) => new Array(k).fill(0);
  set('position', b.p.concat(soup.p), 3);
  set('normal', b.n.concat(soup.n), 3);
  set('tuv', b.t.concat(zero(m * 2)), 2);
  set('uv', zero(n * 2).concat(soup.u), 2);
  set('color', b.c.concat(soup.c), 3);
  set('glow', b.g.concat(zero(m * 3)), 3);
  set('surf', b.s.concat(zero(m * 4)), 4);
  g.computeBoundingSphere(); g.computeBoundingBox();
  if (n) g.addGroup(0, n, 0);
  g.addGroup(n, m, n ? 1 : 0);
  return [g, n ? [kit.material, leafMat] : [leafMat]];
}
const tree = (kit, leafMat, fn, farFn) => {
  const [geometry, material] = woody(kit, leafMat, fn);
  if (!farFn) return { geometry, material };
  const [lod] = woody(kit, leafMat, farFn);
  return { geometry, material, lod };
};
const leafOnly = (soup, leafMat, detail = false) => ({ geometry: soup.geometry(), material: leafMat, detail, castShadow: false });

/* ============================ Vietnamese plants ============================ */
function branchTo(b, from, to, r0, r1, mat) {
  const mid = from.clone().lerp(to, 0.5).add(V(0, from.distanceTo(to) * 0.08, 0));
  b.beam(from, mid, r0, mat).beam(mid, to, (r0 + r1) / 2, mat);
}
// a rounded broadleaf crown: street and village trees. opt: {h, crown, trunk, cards, colours, cell, flower}
function broadleaf(b, soup, rnd, { h = 8, crown = 3.2, flat: squash = 0.72, trunk = 'bark#8a7a66', cards = 60, colours = ['#4f7a24', '#628c2c', '#76a034'], cell = LEAF.broad, size = 1.5, flower = null, flowers = 0, clear = 0.42 }) {
  const lean = V(rnd() - 0.5, 0, rnd() - 0.5).multiplyScalar(h * 0.08), top = V(lean.x, h * clear, lean.z);
  b.beam(V(0, -0.3, 0), top, h * 0.045, trunk);
  const o = V(lean.x * 1.6, h - crown * squash, lean.z * 1.6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rnd();
    branchTo(b, top, o.clone().add(V(Math.cos(a) * crown * 0.62, (rnd() - 0.4) * crown * 0.5, Math.sin(a) * crown * 0.62)), h * 0.022, h * 0.008, trunk);
  }
  for (let i = 0; i < cards + flowers; i++) {
    const u = rnd() * 2 - 1, a = rnd() * TAU, k = 0.45 + 0.55 * Math.sqrt(rnd()), q = Math.sqrt(1 - u * u);
    const p = o.clone().add(V(Math.cos(a) * q * crown * k, u * crown * squash * k, Math.sin(a) * q * crown * k));
    const bloom = i >= cards;
    if (bloom) p.y += crown * 0.18;
    card(soup, bloom ? LEAF.bloom : cell, p, size * (0.8 + rnd() * 0.5), size * (0.8 + rnd() * 0.5), col(bloom ? flower : colours[(rnd() * colours.length) | 0]), o, rnd() * TAU, -0.5 + rnd() * 0.3, rnd() - 0.5);
  }
}
function coconut(b, soup, rnd, { h = 9, lite = false } = {}) {
  const lean = 0.6 + rnd() * 1.8, a = rnd() * TAU, dir = V(Math.cos(a), 0, Math.sin(a));
  const at = (t) => dir.clone().multiplyScalar(lean * t * t).setY(h * t - 0.2);
  const segs = lite ? 3 : 9;
  for (let i = 0; i < segs; i++) b.cyl(at((i + 0.5) / segs).x, at(i / segs).y, at((i + 0.5) / segs).z, 0.24 - (i / segs) * 0.1, 0.22 - (i / segs) * 0.1, h / segs + 0.05, i % 2 ? 'bark#8d8172' : 'bark#9a8e7c', { seg: lite ? 5 : 8, cap: false });
  const top = at(1);
  if (!lite) for (let i = 0; i < 7; i++) b.dome(top.x + Math.cos(i * 0.9) * 0.28, top.y - 0.35 - (i % 2) * 0.16, top.z + Math.sin(i * 0.9) * 0.28, 0.15, i % 3 ? 'paint#7d8a2c' : 'paint#a68a3a', { seg: 7, steps: 3 });
  const fronds = lite ? 7 : 16;
  for (let f = 0; f < fronds; f++) {
    const yaw = (f / fronds) * TAU + rnd() * 0.5, d = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-d.z, 0, d.x);
    const rise = 0.2 + ((f % 4) / 3) * 2.6, len = 4 + rnd() * 1.4, old = f === 5;
    const rib = (t) => top.clone().addScaledVector(d, len * t * (1 - 0.08 * t)).add(V(0, Math.sin(t * 1.7) * rise - t * t * 2.6, 0));
    strip(soup, LEAF.frond, rib, side, (t) => 2.3 - t * 0.7, col(old ? '#a08a48' : f % 3 ? '#5c7c22' : '#789426'), lite ? 3 : 5, -0.25);
  }
}
function areca(b, soup, rnd) {
  const h = 6.4 + rnd() * 2;
  b.cyl(0, -0.2, 0, 0.13, 0.085, h, 'bark#c8c2aa', { seg: 8, cap: false });
  for (let y = 0.6; y < h - 0.3; y += 0.55) b.cyl(0, y, 0, 0.138 - (y / h) * 0.045, 0.134 - (y / h) * 0.045, 0.045, 'paint#8c8870', { seg: 8, cap: false });
  b.cyl(0, h - 0.2, 0, 0.115, 0.075, 1.15, 'paint#8ba645', { seg: 8 });
  for (let k = 0; k < 16; k++) b.dome((rnd() - 0.5) * 0.36, h - 0.45 + rnd() * 0.28, (rnd() - 0.5) * 0.36, 0.07, 'paint#d8a232', { seg: 6, steps: 2 });
  const top = V(0, h + 0.85, 0);
  for (let f = 0; f < 11; f++) {
    const yaw = (f / 11) * TAU + rnd() * 0.5, d = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-d.z, 0, d.x), rise = 0.7 + (f % 3) * 0.55;
    const rib = (t) => top.clone().addScaledVector(d, 2.5 * t).add(V(0, Math.sin(t * 2.1) * rise - 1.6 * t * t, 0));
    strip(soup, LEAF.frond, rib, side, (t) => 1.55 - t * 0.5, col(f % 2 ? '#4a7426' : '#64902e'), 4, -0.45);
  }
}
function banana(b, soup, rnd) {
  for (let k = 0; k < 3; k++) {
    const x = (rnd() - 0.5) * 1.4, z = (rnd() - 0.5) * 1.4, h = k ? 1 + rnd() : 2 + rnd() * 0.5;
    b.cyl(x, -0.2, z, 0.13, 0.08, h + 0.2, 'leaf#8a9448', { seg: 7, cap: false });
    for (let f = 0; f < 8; f++) {
      const yaw = f * 2.4 + rnd(), d = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-d.z, 0, d.x), rise = 0.4 + rnd() * 1.3, len = 1.7 + rnd() * 0.8;
      const rib = (t) => V(x, h - 0.15, z).addScaledVector(d, len * t).add(V(0, rise * Math.sin(t * 2.2) - t * t * 0.45, 0));
      strip(soup, LEAF.banana, rib, side, () => 0.95, col(f === 6 ? '#a89a4a' : f % 3 ? '#5f8a2a' : '#82a638'), 4, 0.35);
    }
    if (!k) b.cyl(x + 0.25, h - 0.75, z, 0.04, 0.17, 0.5, 'paint#8aa030', { seg: 8 }).dome(x + 0.25, h - 1.0, z, 0.09, 'paint#7a2a4a', { seg: 7, steps: 2 });
  }
}
function bamboo(b, soup, rnd, { culms = 12, leaves = 90, h = 7 } = {}) {
  for (let c = 0; c < culms; c++) {
    const base = V(rnd() * 1.8 - 0.9, -0.2, rnd() * 1.8 - 0.9), H = h * (0.75 + rnd() * 0.45);
    const out = V(base.x * 2.6 + rnd() - 0.5, 0, base.z * 2.6 + rnd() - 0.5);
    const at = (t) => base.clone().addScaledVector(out, t * t).setY(H * t - 0.2);
    for (let i = 0; i < 4; i++) b.beam(at(i / 4), at((i + 1) / 4), 0.09 - i * 0.014, c % 3 ? 'paint#8f9a40' : 'paint#b0a44c');
    const o = at(0.8);
    for (let i = 0; i < leaves / culms; i++) {
      const p = at(0.45 + rnd() * 0.56).add(V(rnd() * 1.5 - 0.75, rnd() * 0.7 - 0.45, rnd() * 1.5 - 0.75));
      card(soup, LEAF.bamboo, p, 1.15, 1.15, col(pick(rnd, ['#6a8c2a', '#82a034', '#98ac3c'])), o.clone().setY(H * 0.6), rnd() * TAU, rnd() * 0.3 - 0.15);
    }
  }
}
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
// Pinus kesiya, the three-needle pine of the Đà Lạt plateau: tall clean trunk, open rounded tiers
function dalatPine(b, soup, rnd, { h = 17, lite = false } = {}) {
  const lean = V(rnd() - 0.5, 0, rnd() - 0.5).multiplyScalar(0.8);
  b.cyl(0, -0.4, 0, h * 0.016, h * 0.011, h * 0.55, 'bark#8a6450', { seg: lite ? 5 : 8, cap: false });
  b.beam(V(0, h * 0.55 - 0.4, 0), V(lean.x, h * 0.94, lean.z), h * 0.018, 'bark#96705a');
  const whorls = lite ? 4 : 9;
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1), y = h * (0.46 + 0.5 * t), reach = h * (0.24 - 0.17 * t * t) * (0.8 + rnd() * 0.4), n = lite ? 3 : 4;
    for (let k = 0; k < n; k++) {
      const a = w * 1.9 + (k * TAU) / n + rnd() * 0.7, end = V(lean.x * t + Math.cos(a) * reach, y + reach * 0.12 + rnd() * 0.5, lean.z * t + Math.sin(a) * reach);
      if (!lite) b.beam(V(lean.x * t * 0.8, y - 0.4, lean.z * t * 0.8), end, 0.09, 'bark#7c5a48');
      const clumps = lite ? 1 : 4;
      for (let i = 0; i < clumps; i++) {
        const u = lite ? 0.7 : 0.35 + i * 0.22;
        const p = V(lean.x * t, y - 0.3, lean.z * t).lerp(end, u).add(V(rnd() * 0.8 - 0.4, rnd() * 0.5 + 0.25, rnd() * 0.8 - 0.4));
        const size = (lite ? 0.24 : 0.12) * h * (0.8 + rnd() * 0.45);
        const tone = col(pick(rnd, ['#587c3c', '#6a8a42', '#4c6e38', '#7c9648']));
        card(soup, LEAF.pine, p, size, size * 0.72, tone, V(lean.x, h * 0.62, lean.z), a + Math.PI / 2 + rnd() * 0.5, -0.9 + rnd() * 0.4);
        if (!lite) card(soup, LEAF.pine, p.clone().add(V(0, 0.15, 0)), size * 0.9, size * 0.6, tone, V(lean.x, h * 0.62, lean.z), a + rnd(), -0.15);
      }
    }
  }
  card(soup, LEAF.pine, V(lean.x, h * 0.99, lean.z), h * 0.14, h * 0.13, col('#66863e'), V(lean.x, h * 0.7, lean.z), rnd() * 3);
  card(soup, LEAF.pine, V(lean.x, h * 0.99, lean.z), h * 0.14, h * 0.13, col('#5c7c3a'), V(lean.x, h * 0.7, lean.z), rnd() * 3 + 1.5);
}
// casuarina (phi lao), the windbreak of central Vietnam's beaches
function casuarina(b, soup, rnd, { lite = false } = {}) {
  const h = 9 + rnd() * 4;
  b.beam(V(0, -0.3, 0), V(rnd() - 0.5, h, rnd() - 0.5), 0.2, 'bark#8c8074');
  const n = lite ? 14 : 58;
  for (let i = 0; i < n; i++) {
    const t = 0.34 + (i / n) * 0.66, a = i * 2.4 + rnd(), reach = ((1 - t) * 3.4 + 0.6) * (0.45 + rnd() * 0.75);
    const p = V(Math.cos(a) * reach * 0.75, h * t + (rnd() - 0.5) * 1.1, Math.sin(a) * reach * 0.75);
    if (!lite && i % 3 === 0) b.beam(V(0, h * t - 0.7, 0), p, 0.045, 'bark#7a6e62');
    const size = lite ? 2.6 : 1.45;
    card(soup, LEAF.fine, p, size, size * 0.8, col(pick(rnd, ['#7c8c58', '#8c9c64', '#9ca870'])), V(0, h * 0.6, 0), rnd() * TAU, -0.45 + rnd() * 0.5, rnd() - 0.5);
  }
}
// tall dipterocarp (cây dầu rái) that lines Saigon's colonial streets
function dipterocarp(b, soup, rnd, { lite = false } = {}) {
  const h = 19 + rnd() * 5;
  b.cyl(0, -0.3, 0, 0.42, 0.28, h * 0.68, 'bark#a89c8a', { seg: lite ? 6 : 10, cap: false });
  const top = V(0, h * 0.68, 0), o = V(0, h * 0.86, 0);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + rnd(); branchTo(b, top, o.clone().add(V(Math.cos(a) * 3.2, rnd() * 2 - 1, Math.sin(a) * 3.2)), 0.2, 0.08, 'bark#998d7c'); }
  const n = lite ? 16 : 62;
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, a = rnd() * TAU, k = Math.sqrt(rnd()), q = Math.sqrt(1 - u * u);
    const p = o.clone().add(V(Math.cos(a) * q * 4.2 * k, u * 3 * k, Math.sin(a) * q * 4.2 * k));
    const size = lite ? 3.4 : 1.9;
    card(soup, LEAF.broad, p, size, size, col(pick(rnd, ['#46701f', '#5a8428', '#6e9430'])), o, rnd() * TAU, -0.5);
  }
}
function treeFern(b, soup, rnd) {
  const h = 2.5 + rnd() * 2.5;
  b.cyl(0, -0.2, 0, 0.16, 0.11, h, 'bark#5a4636', { seg: 7, cap: false });
  for (let f = 0; f < 11; f++) {
    const yaw = (f / 11) * TAU + rnd() * 0.4, d = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-d.z, 0, d.x);
    const rib = (t) => V(0, h, 0).addScaledVector(d, 2.3 * t).add(V(0, Math.sin(t * 2.4) * 0.8 - t * t * 0.5, 0));
    strip(soup, LEAF.fern, rib, side, (t) => 1.25 - t * 0.5, col(f % 3 ? '#4a7a26' : '#679434'), 3, -0.2);
  }
}
// sa mộc (Cunninghamia), the narrow dark conifer of the northern highlands
function samu(b, soup, rnd, { lite = false } = {}) {
  const h = 11 + rnd() * 5;
  b.cyl(0, -0.3, 0, 0.2, 0.05, h, 'bark#6c5446', { seg: 6, cap: false });
  const n = lite ? 9 : 40;
  for (let i = 0; i < n; i++) {
    const t = i / n, y = h * (0.18 + 0.82 * t), a = i * 2.4, reach = (1 - t) * 2.1 + 0.25;
    const size = lite ? 2.4 : 1.35;
    card(soup, LEAF.pine, V(Math.cos(a) * reach * 0.55, y, Math.sin(a) * reach * 0.55), size * (1.2 - t * 0.5), size * 0.75, col(pick(rnd, ['#33582c', '#3e6434', '#4a6e38'])), V(0, y - 1, 0), -a + Math.PI / 2, -0.55);
  }
  card(soup, LEAF.pine, V(0, h, 0), 0.9, 1.4, col('#3e6434'), V(0, h - 2, 0), 0);
  card(soup, LEAF.pine, V(0, h, 0), 0.9, 1.4, col('#3e6434'), V(0, h - 2, 0), Math.PI / 2);
}
function willow(b, soup, rnd) {
  const h = 6 + rnd() * 1.5;
  b.beam(V(0, -0.3, 0), V(0.3, h * 0.55, 0), 0.3, 'bark#6e6252');
  const o = V(0.3, h * 0.78, 0);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; branchTo(b, V(0.3, h * 0.55, 0), o.clone().add(V(Math.cos(a) * 1.9, rnd(), Math.sin(a) * 1.9)), 0.12, 0.05, 'bark#6e6252'); }
  for (let i = 0; i < 54; i++) {
    const a = rnd() * TAU, d = Math.sqrt(rnd()) * 3;
    const p = o.clone().add(V(Math.cos(a) * d, 0.9 - d * d * 0.16 - 1.1, Math.sin(a) * d));
    card(soup, LEAF.willow, p, 1.5, 2.6, col(pick(rnd, ['#86a040', '#9ab04a', '#728c34'])), o.clone().setY(o.y - 0.5), a + Math.PI / 2, 0.05);
  }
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
function riderLook(rnd) {
  const woman = rnd() < 0.45;
  return { top: pick(rnd, SHIRTS), bottom: pick(rnd, ['#2c3040', '#3c4a66', '#22222a', '#6a5a48']), hat: 'helmet', helmet: pick(rnd, HELMETS), skin: pick(rnd, SKIN), long: woman && rnd() < 0.7, mask: rnd() < (woman ? 0.75 : 0.35) ? pick(rnd, ['#d8d4ce', '#6c8cb0', '#d89aa8', '#2a2c34']) : null, k: woman ? 0.95 : 1 };
}
// water buffalo: broad grey-black body, long sweeping crescent horns
function buffalo(b, { graze = true } = {}) {
  const hide = 'paint#3f3a37', pale = 'paint#575049';
  limb(b, V(0, 1.02, -0.72), V(0, 1.08, 0.55), 0.47, hide, 0.95, 1);
  blob(b, 0, 1.2, 0.45, 0.44, 0.45, 0.5, hide);
  blob(b, 0, 1.08, -0.68, 0.48, 0.46, 0.42, hide);
  for (const [x, z] of [[0.3, 0.55], [-0.3, 0.55], [0.3, -0.7], [-0.3, -0.7]]) { limb(b, V(x, 0.95, z), V(x, 0.45, z + 0.04), 0.13, hide); limb(b, V(x, 0.45, z + 0.04), V(x, 0.09, z), 0.075, pale); b.cyl(x, 0, z, 0.1, 0.085, 0.1, 'paint#1c1a19', { seg: 8 }); }
  const head = graze ? V(0, 0.55, 1.45) : V(0, 1.38, 1.3);
  limb(b, V(0, 1.15, 0.7), head.clone().add(V(0, 0.08, -0.15)), 0.22, hide, 0.85, 1);
  limb(b, head, head.clone().add(V(0, -0.2, 0.32)), 0.15, hide, 1, 0.85);
  blob(b, head.x, head.y - 0.24, head.z + 0.4, 0.13, 0.1, 0.1, pale);
  for (const s of [-1, 1]) {
    let prev = head.clone().add(V(s * 0.12, 0.14, -0.02));
    for (let i = 1; i <= 5; i++) {
      const t = i / 5, q = head.clone().add(V(s * (0.12 + 0.62 * Math.sin(t * 1.9)), 0.14 + 0.22 * Math.sin(t * 2.6), -0.02 - 0.5 * t * t));
      limb(b, prev, q, 0.055 * (1 - t * 0.75), 'paint#8a8272');
      prev = q;
    }
    b.blade(head.clone().add(V(s * 0.16, 0.06, -0.06)), head.clone().add(V(s * 0.42, 0.02, -0.12)), head.clone().add(V(s * 0.2, -0.06, -0.04)), hide);
    blob(b, head.x + s * 0.12, head.y + 0.02, head.z + 0.1, 0.028, 0.028, 0.02, 'paint#0c0a08');
  }
  limb(b, V(0, 1.2, -1.02), V(0, 0.55, -1.16), 0.045, hide);
  blob(b, 0, 0.45, -1.17, 0.06, 0.13, 0.06, 'paint#171412');
}
function fowl(b, x, z, ry, kind, rnd) {
  b.at(x, 0, z, ry, () => {
    const c = kind === 'duck' ? pick(rnd, ['#e8e2d4', '#7a5c3c', '#5a4a38']) : pick(rnd, ['#8a3c1c', '#c88a3c', '#222018', '#e8dcc4']);
    blob(b, 0, 0.22, 0, 0.11, 0.11, 0.17, `paint${c}`);
    limb(b, V(0, 0.26, 0.1), V(0, 0.4, 0.17), 0.035, `paint${c}`);
    blob(b, 0, 0.42, 0.19, 0.045, 0.045, 0.055, `paint${c}`);
    b.blade(V(0, 0.42, 0.23), V(0.015, 0.4, 0.23), V(0, 0.4, 0.3), 'paint#e8a020');
    b.blade(V(0, 0.24, -0.14), V(0, 0.42, -0.26), V(0, 0.2, -0.2), `paint${c}`);
    if (kind !== 'duck') b.blade(V(0, 0.46, 0.16), V(0, 0.53, 0.19), V(0, 0.46, 0.23), 'paint#c8261c');
    for (const s of [-0.04, 0.04]) b.beam(V(s, 0, 0), V(s, 0.14, 0), 0.014, 'paint#d8942c');
  });
}
function pig(b, x, z, ry) {
  b.at(x, 0, z, ry, () => {
    const c = 'paint#2e2a28';
    limb(b, V(0, 0.4, -0.3), V(0, 0.4, 0.22), 0.23, c);
    limb(b, V(0, 0.42, 0.3), V(0, 0.3, 0.55), 0.13, c);
    blob(b, 0, 0.28, 0.66, 0.075, 0.07, 0.05, 'paint#5a4844');
    for (const [dx, dz] of [[0.13, 0.2], [-0.13, 0.2], [0.13, -0.28], [-0.13, -0.28]]) limb(b, V(dx, 0.3, dz), V(dx, 0.04, dz), 0.05, c);
    for (const s of [-1, 1]) b.blade(V(s * 0.07, 0.53, 0.36), V(s * 0.17, 0.62, 0.34), V(s * 0.13, 0.5, 0.45), c);
  });
}

/* ============================ Vietnamese buildings and street things ============================ */
const PASTEL = ['#ecd9a4', '#cfe2d0', '#f2ccb0', '#c9d8ec', '#f2e8d2', '#e8bba4', '#dcd0e8', '#f4d77e'];
// the narrow, deep "tube house" (nhà ống): shop below, balconies above, water tank on the roof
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
  // the coils of spare cable hung on Vietnamese poles
  for (const y of [5.4, 5.6]) b.mesh(new THREE.TorusGeometry(0.34, 0.022, 4, 14), 'paint#141416', new THREE.Matrix4().makeTranslation(0.12, y, 0.14));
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
      if (rnd() < 0.7) person(b, { x, z: cz, ry: s < 0 ? 0 : Math.PI, pose: 'sit', top: pick(rnd, SHIRTS), skin: pick(rnd, SKIN), long: rnd() < 0.4 });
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
  person(b, { x: 0.2, z: -0.75, pose: 'stand', top: pick(rnd, SHIRTS), hat: rnd() < 0.5 ? 'non' : 'none', long: true, apron: '#3a5c7c' });
}
function parkedBikes(b, rnd, n = 6) {
  for (let i = 0; i < n; i++) scooter(b, { x: (i - (n - 1) / 2) * 0.72, z: rnd() * 0.14, ry: rnd() * 0.1 - 0.05, paint: pick(rnd, BODIES) });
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
      : kind === 3 ? (u < 0.18 ? 0.7 + u * 1.2 : u < 0.62 ? 0.92 + 0.14 * Math.sin((u - 0.18) * 7) : Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.385) ** 2)) * 0.98)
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
// a weathered boulder or outcrop for shores and road cuts
function boulder(soup, rnd, x, y, z, rx, ry, rz, tint = '#8e897e', veg = 0) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, ph = rnd() * 10;
  const pts = [];
  for (let i = 0; i < p.count; i++) {
    const v = V().fromBufferAttribute(p, i);
    const k = 1 + 0.62 * fbm(v.x * 2.1 + ph, v.y * 2.1 + v.z * 1.6, 3);
    pts.push(V(v.x * rx * k + x, v.y * ry * k + y, v.z * rz * k + z));
  }
  for (let i = 0; i < pts.length; i += 3) {
    const n = V().subVectors(pts[i + 1], pts[i]).cross(V().subVectors(pts[i + 2], pts[i])).normalize();
    for (let j = 0; j < 3; j++) {
      const q = pts[i + j], smoothN = V((q.x - x) / rx / rx, (q.y - y) / ry / ry, (q.z - z) / rz / rz).normalize().multiplyScalar(0.3).add(n).normalize();
      soup.vert(q, smoothN, 0, 0, col(tint), veg * smooth(0.45, 0.9, smoothN.y));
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

/* ============================ shared parts ============================ */
// materials and plants every destination builds on. Returns the maker helpers bound to them.
function toolbox(assets, kit, seed) {
  const atlas = kit.own(paintAtlas());
  const leafMat = kit.own(leafMaterial(atlas));
  const rockMat = kit.own(rockMaterial(assets.tex.rock));
  const parts = {};
  const R = kit.rng(seed);
  const t = {
    kit, parts, leafMat, rockMat, R,
    make(name, fn) { parts[name] = kit.make(fn); return parts[name]; },
    lod(name, fn, far) { parts[name] = kit.makeLod(fn, far); return parts[name]; },
    small(name, fn) { const [geometry, material] = kit.make(fn); parts[name] = { geometry, material, detail: true }; return parts[name]; },
    tree(name, fn, far) { parts[name] = tree(kit, leafMat, fn, far); return parts[name]; },
    leaves(name, fn, detail = false) { const s = new Soup(); fn(s); parts[name] = leafOnly(s, leafMat, detail); return parts[name]; },
    tuft(name, cell, colours, opt) { parts[name] = tuftPart(leafMat, kit.rng(seed + name.length), cell, colours, opt); return parts[name]; },
    stone(name, fn, lite) {
      const s = new Soup(); fn(s, kit.rng(seed + 77));
      parts[name] = { geometry: s.geometry(), material: rockMat };
      if (lite) { const l = new Soup(); lite(l, kit.rng(seed + 77)); parts[name].lod = l.geometry(); }
      return parts[name];
    },
  };
  return t;
}
const farCrown = (kit, leafMat, colours, y, r, cell = LEAF.broad) => (b, soup) => {
  const rnd = rng(9);
  b.beam(V(0, -0.2, 0), V(0, y, 0), 0.2, 'bark#6e6252');
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, d = i ? r * 0.55 : 0;
    card(soup, cell, V(Math.cos(a) * d, y + (i % 3) * r * 0.25, Math.sin(a) * d), r * 1.4, r * 1.25, col(colours[i % colours.length]), V(0, y - 0.5, 0), rnd() * TAU, -0.3);
  }
};
