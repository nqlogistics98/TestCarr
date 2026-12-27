// Building kit shared by every destination pack: one photographic surface library, one geometry
// builder, real-looking signs and water. A part made here is one draw call (two if it carries signs),
// its windows, lamps and lanterns light up by themselves at night, and tinted surfaces take the
// instance colour.
import * as THREE from 'three';
import { hash, rng, noise } from './terrain.js';
import { upgradeKit } from '../facades.js';

/* ================================ surface layers ================================ */
// name: [metres covered by one tile (0 = one image fitted to each quad), roughness, metalness]
export const LAYERS = {
  plaster: [3, 0.9, 0], brick: [2.2, 0.9, 0], stone: [2.6, 0.85, 0], rubble: [2.2, 0.92, 0],
  wood: [1.8, 0.75, 0], tile: [1.6, 0.7, 0], darktile: [1.6, 0.6, 0], thatch: [2, 0.95, 0],
  metal: [2, 0.45, 0.6], concrete: [3, 0.85, 0], paint: [1.5, 0.55, 0], glass: [3.2, 0.08, 0.7],
  paving: [2, 0.9, 0], mosaic: [1.2, 0.35, 0], marble: [3, 0.3, 0], fabric: [1, 0.95, 0],
  bark: [1.4, 0.95, 0], rock: [4, 0.95, 0], leaf: [0.8, 0.75, 0],
  window: [0, 0.12, 0.45], shutters: [0, 0.7, 0], lattice: [0, 0.6, 0], door: [0, 0.6, 0],
  shop: [0, 0.3, 0.2], archwindow: [0, 0.15, 0.4],
};
const NAMES = Object.keys(LAYERS);
const SIZE = 256;

function surface2d(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}
const speckle = (g, n, alpha, seed, size = 2) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(40,30,20,${alpha})`;
    g.fillRect(r() * SIZE, r() * SIZE, 1 + r() * size, 1 + r() * size);
  }
};
const box = (g, style, x, y, w, h) => { g.fillStyle = style; g.fillRect(x, y, w, h); };
const vgrad = (g, y0, y1, ...stops) => {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => gr.addColorStop(i / (stops.length - 1), s));
  return gr;
};
// photograph, pulled towards a light neutral so vertex colour decides the hue
const photo = (g, image, veil = 0) => {
  g.drawImage(image, 0, 0, SIZE, SIZE);
  if (veil) box(g, `rgba(236,232,224,${veil})`, 0, 0, SIZE, SIZE);
};

// The rock photograph is warm brown and dark: under it pale limestone turned khaki and granite muddy.
// Its grain is kept, nearly all its hue is taken out and it is lifted, so the pack's colour decides.
function paleRock(g, image) {
  g.drawImage(image, 0, 0, SIZE, SIZE);
  const img = g.getImageData(0, 0, SIZE, SIZE), px = img.data;
  let mean = 0;
  for (let i = 0; i < px.length; i += 4) mean += 0.3 * px[i] + 0.6 * px[i + 1] + 0.1 * px[i + 2];
  mean /= px.length / 4;
  for (let i = 0; i < px.length; i += 4) {
    const lum = 0.3 * px[i] + 0.6 * px[i + 1] + 0.1 * px[i + 2], out = 172 + (lum - mean) * 1.15;
    for (let c = 0; c < 3; c++) px[i + c] = out + (px[i + c] - lum) * 0.18;
  }
  g.putImageData(img, 0, 0);
}

function pane(g, e, x, y, w, h, seed, { frame = '#e9e4d8', cols = 2, rows = 2, warm = true } = {}) {
  const r = rng(seed);
  box(g, frame, x, y, w, h);
  const bx = x + 7, by = y + 7, bw = w - 14, bh = h - 14;
  box(g, vgrad(g, by, by + bh, '#8fa6b8', '#2b3640', '#171d24'), bx, by, bw, bh);
  box(e, vgrad(e, by, by + bh, warm ? '#ffcf8a' : '#dfe8ff', warm ? '#b86f2e' : '#8593b0'), bx, by, bw, bh);
  // curtains and furniture seen through the glass
  box(g, 'rgba(226,214,190,.45)', bx, by, bw * (0.2 + r() * 0.2), bh);
  box(e, 'rgba(60,30,10,.55)', bx, by, bw * (0.2 + r() * 0.2), bh);
  box(e, 'rgba(20,10,4,.7)', bx + bw * r() * 0.6, by + bh * 0.62, bw * 0.34, bh * 0.38);
  g.fillStyle = 'rgba(210,232,250,.16)'; // sky caught in the glass
  g.beginPath(); g.moveTo(bx, by + bh); g.lineTo(bx + bw * 0.45, by); g.lineTo(bx + bw * 0.75, by); g.lineTo(bx + bw * 0.2, by + bh); g.fill();
  for (let i = 1; i < cols; i++) { box(g, frame, bx + (i * bw) / cols - 3, by, 6, bh); box(e, '#000', bx + (i * bw) / cols - 3, by, 6, bh); }
  for (let i = 1; i < rows; i++) { box(g, frame, bx, by + (i * bh) / rows - 3, bw, 6); box(e, '#000', bx, by + (i * bh) / rows - 3, bw, 6); }
  box(g, 'rgba(0,0,0,.4)', bx, by, bw, 7);
}

function paintLayer(name, g, e, tex) {
  const S = SIZE, r = rng(NAMES.indexOf(name) * 37 + 5);
  if (name === 'plaster') {
    photo(g, tex.plaster.image, 0.62); speckle(g, 500, 0.07, 3, 3);
    for (let i = 0; i < 9; i++) box(g, vgrad(g, 0, S, 'rgba(70,55,40,.09)', 'rgba(70,55,40,0)'), r() * S, 0, 3 + r() * 9, 90 + r() * 160);
  } else if (name === 'brick') photo(g, tex.brick.image, 0.08);
  else if (name === 'concrete') photo(g, tex.concrete.image, 0.35);
  else if (name === 'paving') photo(g, tex.paving.image, 0.15);
  else if (name === 'bark') photo(g, tex.bark.image);
  else if (name === 'rock') paleRock(g, tex.rock.image);
  else if (name === 'stone') {
    photo(g, tex.concrete.image, 0.55);
    for (let row = 0; row < 8; row++) {
      let x = -r() * 50;
      while (x < S) {
        const w = 40 + r() * 46, y = row * 32;
        box(g, `rgba(${r() < 0.5 ? '120,100,70' : '255,248,230'},${0.05 + r() * 0.14})`, x, y, w, 32);
        box(g, 'rgba(60,48,32,.5)', x, y, 2, 32); box(g, 'rgba(255,250,236,.45)', x + 2, y + 2, w - 2, 2);
        x += w;
      }
      box(g, 'rgba(60,48,32,.5)', 0, row * 32, S, 2);
    }
    speckle(g, 900, 0.1, 9, 3);
  } else if (name === 'rubble') {
    box(g, '#8a8276', 0, 0, S, S);
    for (let row = 0; row < 8; row++) {
      for (let x = -20 + (row % 2) * 18; x < S; x += 36 + r() * 8) {
        const k = 130 + r() * 90, y = row * 32 + r() * 5;
        g.fillStyle = `rgb(${k | 0},${(k * 0.95) | 0},${(k * 0.87) | 0})`;
        g.beginPath(); g.roundRect(x, y, 30 + r() * 10, 24 + r() * 6, 9); g.fill();
      }
    }
    speckle(g, 1400, 0.17, 19);
  } else if (name === 'wood') {
    for (let x = 0; x < S; x += 32) {
      const k = 0.82 + r() * 0.3;
      box(g, `rgb(${(196 * k) | 0},${(170 * k) | 0},${(146 * k) | 0})`, x, 0, 32, S);
      for (let i = 0; i < 40; i++) box(g, `rgba(${r() < 0.5 ? '70,44,24' : '255,236,208'},.28)`, x + r() * 30, r() * S, 1.2, 12 + r() * 60);
      box(g, 'rgba(30,16,6,.7)', x + 29, 0, 3, S);
    }
  } else if (name === 'tile' || name === 'darktile') {
    // barrel tiles: ridges running down the slope, overlapping in courses
    box(g, name === 'tile' ? '#b4603c' : '#4d4f50', 0, 0, S, S);
    for (let x = 0; x < S; x += 32) {
      const gr = g.createLinearGradient(x, 0, x + 32, 0);
      gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(0.3, 'rgba(255,225,195,.22)'); gr.addColorStop(0.62, 'rgba(0,0,0,.05)'); gr.addColorStop(1, 'rgba(0,0,0,.45)');
      box(g, gr, x, 0, 32, S);
      for (let y = 0; y < S; y += 32) {
        box(g, `rgba(${r() < 0.5 ? '0,0,0' : '255,210,170'},${r() * 0.2})`, x, y, 32, 32);
        box(g, 'rgba(0,0,0,.55)', x + 2, y + 27, 28, 5); box(g, 'rgba(255,235,215,.28)', x + 5, y + 1, 22, 2);
      }
    }
    speckle(g, 1500, 0.12, 29, 3);
    if (name === 'darktile') for (let i = 0; i < 60; i++) box(g, 'rgba(110,125,70,.14)', r() * S, r() * S, 4 + r() * 16, 3 + r() * 8);
  } else if (name === 'thatch') {
    box(g, '#a68a58', 0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      g.strokeStyle = `rgb(${(110 + r() * 120) | 0},${(90 + r() * 100) | 0},${(48 + r() * 56) | 0})`; g.lineWidth = 1 + r();
      const x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y + 10 + r() * 24); g.stroke();
    }
    for (let y = 30; y < S; y += 42) box(g, vgrad(g, y, y + 10, 'rgba(30,20,8,.5)', 'rgba(30,20,8,0)'), 0, y, S, 10);
  } else if (name === 'metal') {
    box(g, '#d7d7d4', 0, 0, S, S);
    for (let x = 0; x < S; x += 16) {
      const gr = g.createLinearGradient(x, 0, x + 16, 0);
      gr.addColorStop(0, 'rgba(0,0,0,.3)'); gr.addColorStop(0.5, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(0,0,0,.3)');
      box(g, gr, x, 0, 16, S);
    }
    for (let i = 0; i < 26; i++) box(g, 'rgba(125,70,35,.14)', r() * S, r() * S, 2 + r() * 5, 8 + r() * 40);
  } else if (name === 'paint') {
    box(g, '#eeece6', 0, 0, S, S); speckle(g, 1400, 0.05, 31, 3);
  } else if (name === 'glass') {
    box(g, vgrad(g, 0, S, '#7f97ac', '#3c4c5c', '#6e879c'), 0, 0, S, S);
    box(e, '#000', 0, 0, S, S);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      if (r() < 0.5) box(g, `rgba(${r() < 0.5 ? '255,255,255' : '10,20,35'},${r() * 0.18})`, x * 64, y * 64, 64, 64);
      if (r() < 0.35) box(e, r() < 0.8 ? '#e0a860' : '#a9c4ee', x * 64 + 3, y * 64 + 8, 58, 40);
    }
    for (let i = 0; i <= S; i += 64) { box(g, '#22282f', i - 2, 0, 4, S); box(g, '#1c2126', 0, i - 4, S, 8); }
  } else if (name === 'mosaic') {
    box(g, '#e9e4d6', 0, 0, S, S);
    for (let y = 0; y <= S; y += 64) for (let x = 0; x <= S; x += 64) {
      for (const [rad, fill] of [[30, '#1f6f8b'], [21, '#e9e4d6'], [15, '#2456a6'], [6, '#d5a03a']]) {
        g.fillStyle = fill; g.beginPath();
        for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, k = i % 2 ? rad * 0.62 : rad; g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); }
        g.fill();
      }
    }
    for (let i = 0; i <= S; i += 16) { box(g, 'rgba(120,110,90,.35)', i, 0, 1, S); box(g, 'rgba(120,110,90,.35)', 0, i, S, 1); }
  } else if (name === 'marble') {
    box(g, '#e8e6e2', 0, 0, S, S);
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = `rgba(110,112,122,${0.08 + r() * 0.25})`; g.lineWidth = 0.6 + r() * 1.8;
      let x = r() * S, y = r() * S; g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 8; j++) { x += 10 + r() * 22; y += (r() - 0.5) * 34; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i <= S; i += 128) { box(g, 'rgba(70,70,70,.3)', i, 0, 2, S); box(g, 'rgba(70,70,70,.3)', 0, i, S, 2); }
  } else if (name === 'fabric') {
    box(g, '#eeeae2', 0, 0, S, S);
    for (let i = 0; i < S; i += 4) { box(g, 'rgba(0,0,0,.07)', i, 0, 1, S); box(g, 'rgba(0,0,0,.07)', 0, i, S, 1); }
    speckle(g, 700, 0.07, 41);
  } else if (name === 'leaf') {
    box(g, '#d6dccb', 0, 0, S, S);
    for (let i = 0; i < 260; i++) box(g, `rgba(${r() < 0.5 ? '30,50,10' : '255,255,210'},${0.08 + r() * 0.22})`, r() * S, r() * S, 1 + r() * 3, 14 + r() * 50);
  } else if (name === 'window') {
    pane(g, e, 0, 0, S, S, 51, {});
  } else if (name === 'archwindow') {
    photo(g, tex.plaster.image, 0.6);
    for (const c of [g, e]) { c.save(); c.beginPath(); c.moveTo(14, S); c.lineTo(14, S * 0.45); c.arc(S / 2, S * 0.45, S / 2 - 14, Math.PI, 0); c.lineTo(S - 14, S); c.clip(); }
    pane(g, e, 8, 4, S - 16, S, 53, { frame: '#d8d0bc', rows: 3 });
    g.restore(); e.restore();
  } else if (name === 'shutters') {
    box(g, '#d9d6cc', 0, 0, S, S);
    for (const x0 of [6, S / 2 + 2]) {
      box(g, '#f2f0ea', x0, 4, S / 2 - 8, S - 8);
      for (let y = 18; y < S - 18; y += 13) { box(g, 'rgba(0,0,0,.45)', x0 + 12, y, S / 2 - 32, 5); box(g, 'rgba(255,255,255,.6)', x0 + 12, y + 5, S / 2 - 32, 3); }
      box(g, 'rgba(0,0,0,.25)', x0 + S / 2 - 11, 4, 3, S - 8);
    }
    box(e, '#2a1a0a', S / 2 - 4, 8, 8, S - 16);
  } else if (name === 'lattice') {
    box(g, '#7b5436', 0, 0, S, S);
    const bx = 18, by = 18, bw = S - 36, bh = S - 36;
    box(g, '#2a1c12', bx, by, bw, bh); box(e, '#d08a42', bx, by, bw, bh);
    for (let i = 0; i <= 6; i++) { box(g, '#8a5f3c', bx + (i * bw) / 6 - 4, by, 8, bh); box(e, '#000', bx + (i * bw) / 6 - 4, by, 8, bh); }
    for (let i = 0; i <= 5; i++) { box(g, '#8a5f3c', bx, by + (i * bh) / 5 - 3, bw, 6); box(e, '#000', bx, by + (i * bh) / 5 - 3, bw, 6); }
    speckle(g, 500, 0.1, 57);
  } else if (name === 'door') {
    box(g, '#c9b9a4', 0, 0, S, S);
    for (const x0 of [8, S / 2 + 2]) {
      box(g, '#e9ddc8', x0, 8, S / 2 - 10, S - 8);
      for (const [y, h] of [[24, 70], [106, 66], [184, 56]]) {
        box(g, 'rgba(0,0,0,.35)', x0 + 12, y, S / 2 - 34, h); box(g, 'rgba(255,245,225,.5)', x0 + 15, y + 3, S / 2 - 40, h - 6);
      }
      g.fillStyle = '#8c6a24'; g.beginPath(); g.arc(x0 === 8 ? S / 2 - 14 : S / 2 + 14, 134, 6, 0, 7); g.fill();
    }
    box(g, 'rgba(20,10,0,.65)', S / 2 - 3, 8, 5, S - 8);
  } else if (name === 'shop') {
    // a shop front, not a bookcase: two display windows with goods on low stands, the room behind
    // them in shadow with a counter and hanging lamps, and a half-open glazed door between
    const goods = ['#d9a35b', '#8d3b2a', '#e8dcc0', '#40624b', '#3f5d86', '#b7543f', '#c9a227'];
    box(g, '#3b2c20', 0, 0, S, S);
    box(g, vgrad(g, 18, S, '#6a5848', '#4a3a2e', '#231a12'), 10, 18, S - 20, S - 18);
    box(e, vgrad(e, 18, S, '#ffdcae', '#c9853f', '#5a3416'), 10, 18, S - 20, S - 18);
    // the back wall: a few dim frames and a counter, far inside
    for (let i = 0; i < 5; i++) box(g, 'rgba(226,206,170,.22)', 22 + i * 45 + r() * 10, 62 + r() * 24, 20 + r() * 14, 26 + r() * 18);
    box(g, '#2a1d12', 24, 150, 74, 40); box(e, 'rgba(20,10,4,.75)', 24, 150, 74, 40); box(g, '#7a5c3c', 22, 147, 78, 6);
    for (const x of [52, 128, 204]) { // lamps
      box(g, '#1a1410', x - 1, 18, 2, 24);
      for (const [ctx, col] of [[g, '#f4dcaa'], [e, '#fff0c8']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, 48, 8, Math.PI, 0); ctx.fill(); }
    }
    // display stands under the windows, goods heaped unevenly on them
    for (const [x0, x1] of [[14, 98], [158, S - 14]]) {
      box(g, '#5a432c', x0, 196, x1 - x0, 40); box(e, 'rgba(40,20,8,.7)', x0, 196, x1 - x0, 40);
      box(g, '#7d6040', x0, 193, x1 - x0, 5);
      for (let x = x0 + 4; x < x1 - 12; x += 9 + r() * 13) {
        const c = goods[(r() * goods.length) | 0], w = 8 + r() * 14, h = 8 + r() * 22;
        g.fillStyle = c; e.globalAlpha = 0.5; e.fillStyle = c;
        for (const ctx of [g, e]) { ctx.beginPath(); ctx.roundRect(x, 194 - h, w, h, r() < 0.5 ? w / 2 : 2); ctx.fill(); }
        e.globalAlpha = 1;
      }
      box(g, 'rgba(190,215,235,.12)', x0, 30, x1 - x0, 206); // glass
      g.fillStyle = 'rgba(214,232,250,.14)';
      g.beginPath(); g.moveTo(x0, 190); g.lineTo(x0 + 46, 30); g.lineTo(x0 + 68, 30); g.lineTo(x0 + 14, 210); g.fill();
      for (const x of [x0 - 4, x1 - 2]) { box(g, '#2c2016', x, 18, 6, S - 18); box(e, '#000', x, 18, 6, S - 18); }
      box(g, '#2c2016', x0, 74, x1 - x0, 4); box(e, '#000', x0, 74, x1 - x0, 4);
    }
    // the door, standing open on its right leaf
    box(g, '#2c2016', 128, 40, 26, S - 40); box(e, 'rgba(0,0,0,.8)', 128, 40, 26, S - 40);
    box(g, 'rgba(170,200,220,.35)', 132, 48, 18, 130);
    box(g, '#c9a227', 130, 140, 3, 12);
    box(g, '#6e665a', 0, S - 14, S, 14); box(e, '#000', 0, S - 14, S, 14);
  }
}

let shared = null; // the surface library is the same everywhere, so it is painted once
function surfaceLibrary(tex) {
  if (shared) return shared;
  const map = new Uint8Array(SIZE * SIZE * 4 * NAMES.length), glow = new Uint8Array(map.length);
  const [, g] = surface2d(SIZE), [, e] = surface2d(SIZE);
  const copy = (ctx, out, layer) => {
    const px = ctx.getImageData(0, 0, SIZE, SIZE).data, row = SIZE * 4;
    // data textures are not flipped on upload: flip here so v = 0 is the foot of a window
    for (let y = 0; y < SIZE; y++) out.set(px.subarray(y * row, y * row + row), layer * SIZE * row + (SIZE - 1 - y) * row);
  };
  NAMES.forEach((name, i) => {
    for (const c of [g, e]) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; }
    g.clearRect(0, 0, SIZE, SIZE); e.fillStyle = '#000'; e.fillRect(0, 0, SIZE, SIZE);
    paintLayer(name, g, e, tex);
    copy(g, map, i);
    copy(e, glow, i);
  });
  const make = (data) => {
    const t = new THREE.DataArrayTexture(data, SIZE, SIZE, NAMES.length);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  };
  shared = { map: make(map), glow: make(glow) };
  return shared;
}

function surfaceMaterial(lib) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0, roughness: 1, metalness: 1 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSurf: { value: lib.map }, uSurfGlow: { value: lib.glow } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 tuv; attribute vec3 glow; attribute vec4 surf;
        varying vec2 vTuv, vRm; varying vec3 vGlow; varying float vLayer, vLit;`)
      .replace('#include <color_vertex>', `
        vColor = vec4(color, 1.0);
        float seed = 0.0;
        #ifdef USE_INSTANCING
          seed = floor(fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 4.1414))) * 43758.5453) * 97.0);
        #endif
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= mix(vec3(1.0), instanceColor.rgb, surf.w);
        #endif
        vLayer = surf.x; vRm = surf.yz; vTuv = tuv; vGlow = glow;
        #ifdef USE_INSTANCING_COLOR
          vGlow *= mix(vec3(1.0), instanceColor.rgb, surf.w);
        #endif
        // every building lights its own set of windows
        float cid = abs(vLayer - floor(vLayer + .5)) * 1000.0;
        vLit = cid < .5 ? 1.0 : step(.42, fract(sin(cid * 91.345 + seed * 4.1713) * 47453.5453));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform highp sampler2DArray uSurf; uniform highp sampler2DArray uSurfGlow;
        varying vec2 vTuv, vRm; varying vec3 vGlow; varying float vLayer, vLit;`)
      .replace('#include <map_fragment>', `
        vec3 surfAt = vec3(vTuv, floor(vLayer + .5));
        diffuseColor.rgb *= texture(uSurf, surfAt).rgb;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRm.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRm.y;')
      .replace('#include <emissivemap_fragment>', `
        totalEmissiveRadiance *= texture(uSurfGlow, surfAt).rgb * vLit + vGlow;`);
  };
  m.customProgramCacheKey = () => 'places-surface';
  return m;
}

/* ================================ geometry builder ================================ */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const WHITE = new THREE.Color('#ffffff');
const colours = new Map();
const colour = (c) => {
  if (c instanceof THREE.Color) return c;
  if (!c) return WHITE;
  let out = colours.get(c);
  if (!out) colours.set(c, out = new THREE.Color(c));
  return out;
};
// material spec: 'layer', 'layer#rrggbb' or { l, c, tint, glow, rough, metal }
function spec(m) {
  if (typeof m !== 'string') return m;
  const i = m.indexOf('#');
  return i < 0 ? { l: m } : { l: m.slice(0, i), c: m.slice(i) };
}

export class Builder {
  constructor() {
    this.p = []; this.n = []; this.t = []; this.c = []; this.g = []; this.s = [];
    this.sp = []; this.sn = []; this.suv = [];
    this.stack = [new THREE.Matrix4()];
    this.cells = 0;
  }

  get matrix() { return this.stack[this.stack.length - 1]; }

  // build inside a moved and turned frame (walls facing other ways, repeated wings, ...)
  at(x, y, z, ry, fn) {
    this.stack.push(this.matrix.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)));
    fn(this);
    this.stack.pop();
    return this;
  }

  // one triangle; uv optional (otherwise projected in metres), normals optional
  tri(p0, p1, p2, mat, uv, normals) {
    const m = spec(mat), layer = LAYERS[m.l] ? m.l : 'paint';
    const [scale, rough, metal] = LAYERS[layer];
    const pts = [p0, p1, p2].map((p) => p.clone().applyMatrix4(this.matrix));
    const face = V().subVectors(pts[1], pts[0]).cross(V().subVectors(pts[2], pts[0]));
    if (face.lengthSq() < 1e-10) return;
    face.normalize();
    if (!uv) {
      const t = Math.abs(face.y) > 0.98 ? V(1, 0, 0) : V(0, 1, 0).cross(face).normalize();
      const b = face.clone().cross(t);
      const k = scale || 1;
      uv = pts.map((p) => [p.dot(t) / k, p.dot(b) / k]);
    }
    const c = colour(m.c), glow = m.glow ? colour(m.glowColor || m.c) : null;
    const id = NAMES.indexOf(layer) + (m.cell ? m.cell / 1000 : 0);
    for (let i = 0; i < 3; i++) {
      const q = pts[i];
      this.p.push(q.x, q.y, q.z);
      const n = normals ? normals[i].clone().transformDirection(this.matrix) : face;
      this.n.push(n.x, n.y, n.z);
      this.t.push(uv[i][0], uv[i][1]);
      this.c.push(c.r, c.g, c.b);
      this.g.push(glow ? glow.r * m.glow : 0, glow ? glow.g * m.glow : 0, glow ? glow.b * m.glow : 0);
      this.s.push(id, m.rough ?? rough, m.metal ?? metal, m.tint ? 1 : 0);
    }
  }

  // corners: bottom-left, bottom-right, top-right, top-left as seen from the visible side
  quad(p0, p1, p2, p3, mat, { uv, double = false } = {}) {
    const m = spec(mat);
    if (!uv && LAYERS[m.l]?.[0] === 0) uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    this.tri(p0, p1, p2, m, uv && [uv[0], uv[1], uv[2]]);
    this.tri(p0, p2, p3, m, uv && [uv[0], uv[2], uv[3]]);
    if (double) { this.tri(p0, p2, p1, m, uv && [uv[0], uv[2], uv[1]]); this.tri(p0, p3, p2, m, uv && [uv[0], uv[3], uv[2]]); }
    return this;
  }

  box(x0, y0, z0, x1, y1, z1, mat, { bottom = false, top = true } = {}) {
    const P = (x, y, z) => V(x, y, z);
    this.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), mat);
    this.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), mat);
    this.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), mat);
    this.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), mat);
    if (top) this.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), mat);
    if (bottom) this.quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), mat);
    return this;
  }

  // square bar between two points: rails, struts, cables, bamboo poles
  beam(a, b, w, mat) {
    const dir = V().subVectors(b, a), len = dir.length();
    if (len < 1e-4) return this;
    dir.divideScalar(len);
    const u = Math.abs(dir.y) > 0.99 ? V(1, 0, 0) : V(0, 1, 0).cross(dir).normalize();
    const v = dir.clone().cross(u);
    const at = (p, i, j) => p.clone().addScaledVector(u, (i * w) / 2).addScaledVector(v, (j * w) / 2);
    const ring = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
    for (let i = 0; i < 4; i++) {
      const [x0, y0] = ring[i], [x1, y1] = ring[(i + 1) % 4];
      this.quad(at(a, x0, y0), at(a, x1, y1), at(b, x1, y1), at(b, x0, y0), mat);
    }
    this.quad(at(a, -1, -1), at(a, -1, 1), at(a, 1, 1), at(a, 1, -1), mat);
    this.quad(at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1), mat);
    return this;
  }

  // surface of revolution from a profile of [radius, height] pairs, bottom to top
  lathe(x, y, z, profile, mat, { seg = 14, flat = false } = {}) {
    const slope = profile.map((_, i) => {
      const [r0, y0] = profile[Math.max(0, i - 1)], [r1, y1] = profile[Math.min(profile.length - 1, i + 1)];
      return V(y1 - y0, r0 - r1, 0).normalize();
    });
    for (let j = 0; j < profile.length - 1; j++) {
      const [r0, h0] = profile[j], [r1, h1] = profile[j + 1];
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2;
        const P = (r, h, a) => V(x + Math.sin(a) * r, y + h, z + Math.cos(a) * r);
        const N = (n, a) => (flat ? null : V(Math.sin(a) * n.x, n.y, Math.cos(a) * n.x));
        const q = [P(r0, h0, a0), P(r0, h0, a1), P(r1, h1, a1), P(r1, h1, a0)];
        const nn = flat ? null : [N(slope[j], a0), N(slope[j], a1), N(slope[j + 1], a1), N(slope[j + 1], a0)];
        this.tri(q[0], q[1], q[2], mat, null, nn && [nn[0], nn[1], nn[2]]);
        this.tri(q[0], q[2], q[3], mat, null, nn && [nn[0], nn[2], nn[3]]);
      }
    }
    return this;
  }

  cyl(x, y, z, r0, r1, h, mat, { seg = 12, cap = true } = {}) {
    this.lathe(x, y, z, [[r0, 0], [r1, h]], mat, { seg });
    if (cap) this.lathe(x, y, z, [[r1, h], [0.001, h]], mat, { seg, flat: true });
    return this;
  }

  dome(x, y, z, r, mat, { h = r, seg = 18, steps = 7 } = {}) {
    const profile = Array.from({ length: steps + 1 }, (_, i) => {
      const a = (i / steps) * Math.PI / 2;
      return [Math.max(0.001, Math.cos(a) * r), Math.sin(a) * h];
    });
    return this.lathe(x, y, z, profile, mat, { seg });
  }

  // two slopes, ridge along x. Eaves overhang by `over`; gable ends filled with `wall`.
  gable(x, y, z, w, d, rise, mat, { over = 0.5, wall, under = 'wood#6b4a34', ridge = true } = {}) {
    const hw = w / 2 + over * 0.6, hd = d / 2 + over, k = rise / (d / 2), ye = y - over * k, yt = y + rise;
    const P = (px, py, pz) => V(x + px, py, z + pz);
    for (const sg of [1, -1]) {
      const a = P(-hw * sg, ye, hd * sg), b = P(hw * sg, ye, hd * sg), c = P(hw * sg, yt, 0), e = P(-hw * sg, yt, 0);
      this.quad(a, b, c, e, mat);
      const drop = V(0, -0.09, 0);
      this.quad(b.clone().add(drop), a.clone().add(drop), e.clone().add(drop), c.clone().add(drop), under);
      this.quad(a.clone().add(drop), b.clone().add(drop), b, a, mat); // eave edge
    }
    if (wall) {
      this.tri(P(w / 2, y, d / 2), P(w / 2, y, -d / 2), P(w / 2, yt, 0), wall);
      this.tri(P(-w / 2, y, -d / 2), P(-w / 2, y, d / 2), P(-w / 2, yt, 0), wall);
    }
    if (ridge) this.beam(P(-hw, yt + 0.06, 0), P(hw, yt + 0.06, 0), 0.22, mat);
    const layer = spec(mat).l;
    if (w >= 3 && d >= 2.5 && over >= 0.15 && layer !== 'thatch' && this.high(x, ye, z)) {
      // barge boards close the slot between the two skins of the roof, seen from either end
      for (const sx of [1, -1]) {
        const at = (dz, py) => P(sx * (hw + 0.015), py, dz);
        for (const [z0, y0, z1, y1] of [[hd, ye, 0, yt], [0, yt, -hd, ye]]) {
          const q = [at(z0, y0 - 0.15), at(z1, y1 - 0.15), at(z1, y1 + 0.015), at(z0, y0 + 0.015)];
          if (sx > 0) this.quad(...q, under); else this.quad(q[1], q[0], q[3], q[2], under);
        }
      }
      for (const sg of [1, -1]) {
        const a = P(-hw * sg, ye, hd * sg), b = P(hw * sg, ye, hd * sg);
        if (layer === 'tile') this.tileEnds(a, b, V(0, 0, sg), mat); // barrel tiles end in their round mouths
        this.eave(a, b);
      }
    }
    return this;
  }

  // where a roof drips: src/facades-street.js hangs gutters there, in countries that have them
  eave(a, b) { (this.eaves || (this.eaves = [])).push([a.clone().applyMatrix4(this.matrix), b.clone().applyMatrix4(this.matrix)]); }

  // is this point of the current frame up at roof height, not on a stall or a kennel?
  high(x, y, z) { return V(x, y, z).applyMatrix4(this.matrix).y > 2.4; }

  // the round ends of barrel tiles along an eave, from left to right as seen from outside
  tileEnds(a, b, out, mat) {
    const len = a.distanceTo(b), n = Math.min(60, Math.round(len / 0.3));
    if (n < 2) return this;
    const dir = V().subVectors(b, a).divideScalar(len);
    for (let i = 0; i < n; i++) {
      const c = a.clone().lerp(b, (i + 0.5) / n).addScaledVector(out, 0.035);
      const at = (s, y) => c.clone().addScaledVector(dir, s).setY(c.y + y);
      this.quad(at(-0.055, -0.075), at(0.055, -0.075), at(0.105, 0.035), at(-0.105, 0.035), mat);
    }
    return this;
  }

  // four slopes; `lift` curls the eaves up at the corners (East and Southeast Asian roofs),
  // `sag` makes the slopes concave. lift = sag = 0 gives an ordinary hip roof.
  hip(x, y, z, w, d, rise, mat, { over = 0.5, lift = 0, sag = 0, under = 'wood#6b4a34', ridge = true, seg = lift || sag ? 6 : 1 } = {}) {
    const hw = w / 2 + over, hd = d / 2 + over, rl = Math.max(0, (w - d) / 2) + 0.01;
    const eave = [V(-hw, 0, hd), V(hw, 0, hd), V(hw, 0, -hd), V(-hw, 0, -hd)];
    const top = [V(-rl, rise, 0), V(rl, rise, 0), V(rl, rise, 0), V(-rl, rise, 0)];
    const base = y - Math.min(0.35, over * 0.5);
    for (let side = 0; side < 4; side++) {
      const a = eave[side], b = eave[(side + 1) % 4], c = top[(side + 1) % 4], e = top[side];
      const at = (u, v) => {
        const low = a.clone().lerp(b, u), high = e.clone().lerp(c, u), p = low.lerp(high, v);
        const corner = Math.pow(Math.abs(u * 2 - 1), 3) * (1 - v) * (1 - v);
        return p.set(x + p.x, base + (rise + y - base) * v - sag * Math.sin(v * Math.PI) + lift * corner, z + p.z);
      };
      for (let i = 0; i < seg; i++) {
        for (let j = 0; j < seg; j++) {
          const q = [at(i / seg, j / seg), at((i + 1) / seg, j / seg), at((i + 1) / seg, (j + 1) / seg), at(i / seg, (j + 1) / seg)];
          this.quad(...q, mat);
          if (j === 0) {
            const down = V(0, -0.1, 0);
            this.quad(q[0].clone().add(down), q[1].clone().add(down), q[1], q[0], mat);
            this.quad(q[1].clone().add(down), q[0].clone().add(down), V(x + (q[0].x - x) * 0.7, y - 0.05, z + (q[0].z - z) * 0.7), V(x + (q[1].x - x) * 0.7, y - 0.05, z + (q[1].z - z) * 0.7), under);
          }
        }
      }
      if (ridge) this.beam(at(1, 0), at(1, 0.5), 0.16, mat).beam(at(1, 0.5), at(1, 1), 0.16, mat);
      // the eave: end tiles along a tiled roof, and a note of where it drips
      const layer = spec(mat).l, side0 = side % 2 ? d : w;
      if (side0 >= 3 && this.high(x, base, z)) {
        const dir = V().subVectors(b, a).normalize(), out = V(-dir.z, 0, dir.x);
        if (layer === 'tile' || (layer === 'darktile' && lift > 0)) {
          for (let i = 0; i < seg; i++) this.tileEnds(at(i / seg, 0), at((i + 1) / seg, 0), out, mat);
        }
        if (!lift && !sag) this.eave(at(0, 0), at(1, 0));
      }
    }
    if (ridge) this.beam(V(x - rl, y + rise + 0.08, z), V(x + rl, y + rise + 0.08, z), 0.24, mat);
    return this;
  }

  // double-sided triangle: leaves, flags, sails
  blade(a, b, c, mat) { this.tri(a, b, c, mat); this.tri(a, c, b, mat); return this; }

  // boat hull along x (bow at +x), waterline near y. sheer lifts the two ends, stern = stern width 0..1
  hull(x, y, z, length, beam, depth, mat, { sheer = 0.5, rim, deck = 'wood#8a6a48', stern = 0.45, seg = 14 } = {}) {
    const ring = (i) => {
      const u = i / seg, e = Math.abs(u * 2 - 1);
      const wide = (beam / 2) * (u < 0.5 ? stern + (1 - stern) * Math.sin(u * Math.PI) : Math.pow(Math.max(0, Math.sin(u * Math.PI)), 0.7));
      const top = depth + sheer * Math.pow(e, 2.4), px = x + (u - 0.5) * length;
      return [V(px, y + top, z + wide), V(px, y + depth * 0.35 + sheer * e ** 4 * 0.6, z + wide * 0.82), V(px, y - 0.12 + sheer * e ** 4 * 0.9, z),
        V(px, y + depth * 0.35 + sheer * e ** 4 * 0.6, z - wide * 0.82), V(px, y + top, z - wide)];
    };
    for (let i = 0; i < seg; i++) {
      const a = ring(i), b = ring(i + 1);
      for (let j = 0; j < 4; j++) this.quad(a[j + 1], b[j + 1], b[j], a[j], mat, { double: false });
      const low = (p) => p.clone().setY(y + depth * 0.7);
      this.quad(low(a[0]), low(b[0]), low(b[4]), low(a[4]), deck);
      for (const j of [0, 4]) this.beam(a[j], b[j], 0.09, rim || mat);
    }
    const s = ring(0);
    this.quad(s[0], s[1], s[3], s[4], mat, { double: true }).blade(s[1], s[2], s[3], mat);
    return this;
  }

  pyramid(x, y, z, w, d, h, mat) {
    const P = (px, pz) => V(x + px, y, z + pz), top = V(x, y + h, z);
    const c = [P(-w / 2, d / 2), P(w / 2, d / 2), P(w / 2, -d / 2), P(-w / 2, -d / 2)];
    for (let i = 0; i < 4; i++) this.tri(c[i], c[(i + 1) % 4], top, mat);
    return this;
  }

  // one window or door set back into the wall plane z, with reveals and a sill
  opening(x0, y0, x1, y1, z, fill, { wall = 'plaster', depth = 0.16, frame, sill = true } = {}) {
    const P = (x, y, d = 0) => V(x, y, z - d);
    const reveal = frame || wall;
    this.quad(P(x0, y0, depth), P(x1, y0, depth), P(x1, y1, depth), P(x0, y1, depth), { ...spec(fill), cell: spec(fill).cell ?? (++this.cells % 400) + 1 });
    this.quad(P(x0, y0), P(x0, y0, depth), P(x0, y1, depth), P(x0, y1), reveal);
    this.quad(P(x1, y0, depth), P(x1, y0), P(x1, y1), P(x1, y1, depth), reveal);
    this.quad(P(x0, y1, depth), P(x1, y1, depth), P(x1, y1), P(x0, y1), reveal);
    this.quad(P(x0, y0), P(x1, y0), P(x1, y0, depth), P(x0, y0, depth), reveal);
    if (sill) this.box(x0 - 0.08, y0 - 0.09, z - 0.02, x1 + 0.08, y0, z + 0.09, frame || wall);
    // a doorway has a surround standing proud of the wall (unless the pack framed it its own way)
    if (!frame && spec(fill).l === 'door' && y1 - y0 > 1.6) {
      const trim = spec(wall).l === 'wood' ? 'wood#4e3826' : 'stone#b4aa96';
      for (const [a, b] of [[x0 - 0.08, x0], [x1, x1 + 0.08]]) this.box(a, y0, z - 0.01, b, y1, z + 0.04, trim);
      this.box(x0 - 0.11, y1, z - 0.01, x1 + 0.11, y1 + 0.1, z + 0.07, trim, { bottom: true });
    }
    return this;
  }

  // a stone step in front of every door that reaches the ground, however the pack drew it
  steps() {
    if (this.stepped) return;
    this.stepped = true;
    const door = NAMES.indexOf('door'), found = new Map();
    let walls = 0;
    for (let t = 0; t < this.p.length / 9; t++) {
      const layer = Math.floor(this.s[t * 12] + 0.5);
      if (layer < 6 || layer === 9) walls++; // plaster, brick, stone, rubble, wood, tile ... concrete
      if (layer !== door || Math.abs(this.n[t * 9 + 1]) > 0.1) continue;
      const a = t * 9, xs = [this.p[a], this.p[a + 3], this.p[a + 6]], ys = [this.p[a + 1], this.p[a + 4], this.p[a + 7]], zs = [this.p[a + 2], this.p[a + 5], this.p[a + 8]];
      const lo = Math.min(...ys), hi = Math.max(...ys), dx = Math.max(...xs) - Math.min(...xs), dz = Math.max(...zs) - Math.min(...zs), w = Math.hypot(dx, dz);
      if (lo < -0.2 || lo > 0.45 || hi - lo < 1.6 || hi - lo > 3.6 || w < 0.7 || w > 2.4) continue;
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      found.set(`${Math.round(cx * 10)},${Math.round(cz * 10)},${Math.round(this.n[a] * 8)},${Math.round(this.n[a + 2] * 8)}`, { cx, cz, lo, w, ry: Math.atan2(this.n[a], this.n[a + 2]) });
    }
    if (walls < 40 || !found.size) return;
    const stack = this.stack;
    this.stack = [new THREE.Matrix4()];
    for (const { cx, cz, lo, w, ry } of found.values()) {
      this.at(cx, 0, cz, ry, () => this.box(-w / 2 - 0.1, lo - 0.2, -0.05, w / 2 + 0.1, lo + 0.07, 0.36, 'stone#a49c8c'));
    }
    this.stack = stack;
  }

  // A whole front facing +z at depth z, floor by floor, with real recesses.
  //   { x0, x1, y0, z, floors, fh, bays, wall, win: 'window'|'shutters'|'lattice'|'archwindow'|spec,
  //     ww (0..1 of bay), wh (0..1 of floor), frame, door: bay or [bays], shop: true, balcony: floor,
  //     awning: { c, out }, rail, cornice }
  facade(o) {
    const { x0, x1, y0 = 0, z, floors = 2, fh = 3, bays = 3, wall = 'plaster', win = 'window', ww = 0.56, wh = 0.56, frame, door, doorFill = 'door#8a5a38', shop, balcony, awning, cornice = true, rail = 'metal#33363a' } = o;
    const bw = (x1 - x0) / bays;
    const wallQuad = (a, b, c, d) => { if (c - a > 0.005 && d - b > 0.005) this.quad(V(a, b, z), V(c, b, z), V(c, d, z), V(a, d, z), wall); };
    for (let j = 0; j < floors; j++) {
      const fy = y0 + j * fh;
      for (let i = 0; i < bays; i++) {
        const bx = x0 + i * bw;
        const isDoor = j === 0 && (Array.isArray(door) ? door.includes(i) : door === i);
        let w = bw * ww, a = fy + fh * (1 - wh) * 0.55, b = a + fh * wh, what = win, sill = true;
        if (isDoor) { w = Math.min(bw * 0.7, 1.7); a = fy + 0.02; b = fy + fh * 0.8; what = doorFill; sill = false; }
        else if (j === 0 && shop) { w = bw * 0.92; a = fy + 0.05; b = fy + fh * 0.84; what = 'shop'; sill = false; }
        const l = bx + (bw - w) / 2, r = l + w;
        wallQuad(bx, fy, l, fy + fh); wallQuad(r, fy, bx + bw, fy + fh); wallQuad(l, fy, r, a); wallQuad(l, b, r, fy + fh);
        this.opening(l, a, r, b, z, what, { wall, frame, sill, depth: j === 0 && shop ? 0.35 : 0.16 });
      }
      if (cornice && j > 0) this.box(x0, fy - 0.08, z - 0.02, x1, fy + 0.04, z + 0.07, frame || wall);
      if (balcony === j) {
        this.box(x0 + 0.3, fy - 0.12, z, x1 - 0.3, fy, z + 0.8, frame || wall, { bottom: true });
        this.railing(V(x0 + 0.3, fy, z + 0.76), V(x1 - 0.3, fy, z + 0.76), 0.95, rail);
      }
    }
    if (awning) {
      const y = y0 + fh * 0.92, out = awning.out ?? 1.2, m = awning.m || `fabric${awning.c || '#a8382c'}`;
      this.quad(V(x0 + 0.15, y - 0.55, z + out), V(x1 - 0.15, y - 0.55, z + out), V(x1 - 0.15, y, z + 0.03), V(x0 + 0.15, y, z + 0.03), m, { double: true });
      this.quad(V(x0 + 0.15, y - 0.8, z + out), V(x1 - 0.15, y - 0.8, z + out), V(x1 - 0.15, y - 0.55, z + out), V(x0 + 0.15, y - 0.55, z + out), m, { double: true });
    }
    return this;
  }

  // posts and handrail between two points
  railing(a, b, h, mat, { gap = 0.16, post = 0.035 } = {}) {
    const len = a.distanceTo(b), n = Math.max(1, Math.round(len / gap)), up = V(0, h, 0);
    for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); this.beam(p, p.clone().add(up), post, mat); }
    this.beam(a.clone().add(up), b.clone().add(up), post * 2.2, mat);
    return this;
  }

  // merge any three.js geometry (positioned by `matrix`) into this part
  mesh(geometry, mat, matrix) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    if (matrix) g.applyMatrix4(matrix);
    if (!g.attributes.normal) g.computeVertexNormals();
    const p = g.attributes.position, n = g.attributes.normal;
    const read = (attr, i) => V(attr.getX(i), attr.getY(i), attr.getZ(i));
    for (let i = 0; i < p.count; i += 3) {
      this.tri(read(p, i), read(p, i + 1), read(p, i + 2), mat, null, [read(n, i), read(n, i + 1), read(n, i + 2)]);
    }
    return this;
  }

  // a painted board from kit.sign(...), centred at (x, y, z), facing +z
  sign(region, x, y, z, { ry = 0, back = true, edge = 'metal#4a4d52', width = region.w } = {}) {
    const w = width, h = region.h * (width / region.w);
    this.at(x, y, z, ry, () => {
      const pts = [V(-w / 2, -h / 2, 0.03), V(w / 2, -h / 2, 0.03), V(w / 2, h / 2, 0.03), V(-w / 2, h / 2, 0.03)].map((v) => v.applyMatrix4(this.matrix));
      const n = V(0, 0, 1).transformDirection(this.matrix);
      const uv = [[region.u0, region.v0], [region.u1, region.v0], [region.u1, region.v1], [region.u0, region.v1]];
      for (const i of [0, 1, 2, 0, 2, 3]) {
        this.sp.push(pts[i].x, pts[i].y, pts[i].z); this.sn.push(n.x, n.y, n.z); this.suv.push(...uv[i]);
      }
      if (back) {
        this.box(-w / 2 - 0.04, -h / 2 - 0.04, -0.05, w / 2 + 0.04, h / 2 + 0.04, 0.02, edge, { bottom: true });
        // the back of a real board is bare galvanised sheet with its two stiffening rails, never a black slab
        this.quad(V(w / 2, -h / 2, -0.052), V(-w / 2, -h / 2, -0.052), V(-w / 2, h / 2, -0.052), V(w / 2, h / 2, -0.052), 'paint#a6aaad');
        for (const k of [-0.28, 0.28]) this.box(-w / 2 + 0.04, k * h - 0.025, -0.072, w / 2 - 0.04, k * h + 0.025, -0.05, 'paint#85898d', { bottom: true });
      }
    });
    return this;
  }

  get triangles() { return (this.p.length + this.sp.length) / 9; }

  // [geometry, material], ready for parts or a one-off mesh
  part(kit) {
    this.steps();
    const signs = this.sp.length / 3, n = this.p.length / 3;
    const g = new THREE.BufferGeometry();
    const attr = (name, data, size) => g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    const pad = (a, size) => a.concat(new Array(signs * size).fill(0));
    attr('position', this.p.concat(this.sp), 3);
    attr('normal', this.n.concat(this.sn), 3);
    attr('tuv', pad(this.t, 2), 2);
    attr('color', this.c.concat(new Array(signs * 3).fill(1)), 3);
    attr('glow', pad(this.g, 3), 3);
    attr('surf', pad(this.s, 4), 4);
    g.computeBoundingSphere();
    g.computeBoundingBox();
    if (this.eaves) g.userData.eaves = this.eaves;
    if (!signs) return [g, kit.material];
    attr('uv', new Array(n * 2).fill(0).concat(this.suv), 2);
    g.addGroup(0, n, 0);
    g.addGroup(n, signs, 1);
    return [g, [kit.material, kit.signMaterial]];
  }
}

// A light stand-in is drawn with the full model's materials. Where that is a list, three.js draws only what
// lies in a draw group: a stand-in built without boards has none, so all of it is given to the walls.
export function matchGroups(full, lod) {
  if (full.groups.length && !lod.groups.length) lod.addGroup(0, lod.attributes.position.count, 0);
  return lod;
}

/* ================================ signs ================================ */
const ATLAS = 2048;
export const FONT = '"Helvetica Neue", Arial, "Noto Sans", "Noto Sans CJK SC", "Noto Sans Thai", "Noto Sans Devanagari", "Noto Naskh Arabic", sans-serif';
export const SERIF = 'Georgia, "Times New Roman", "Noto Serif", "Noto Serif CJK SC", serif';

function signAtlas() {
  const [c, g] = surface2d(ATLAS), [ec, e] = surface2d(ATLAS);
  e.fillStyle = '#000'; e.fillRect(0, 0, ATLAS, ATLAS);
  const map = new THREE.CanvasTexture(c), glow = new THREE.CanvasTexture(ec);
  for (const t of [map, glow]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; }
  const material = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.5, metalness: 0.1 });
  let x = 0, y = 0, row = 0;
  // w, h in metres. lines: [{ t, size (m), color, weight, font }] or strings.
  const sign = ({ w, h, lines = [], bg = '#1d4f91', fg = '#ffffff', border, radius = 0.06, font = FONT, lit = 0, wear = 0.5, align = 'center', paint, ppm = 180 }) => {
    const k = Math.min(ppm, 1000 / w, 512 / h), pw = Math.ceil(w * k), ph = Math.ceil(h * k);
    if (x + pw + 4 > ATLAS) { x = 0; y += row + 4; row = 0; }
    if (y + ph + 4 > ATLAS) throw new Error('sign atlas full: use fewer or smaller signs');
    const ox = x, oy = y;
    x += pw + 4; row = Math.max(row, ph);
    g.save(); g.translate(ox, oy); g.beginPath(); g.rect(0, 0, pw, ph); g.clip();
    g.fillStyle = bg; g.fillRect(0, 0, pw, ph);
    if (border) { g.strokeStyle = border; g.lineWidth = Math.max(2, 0.04 * k); g.beginPath(); g.roundRect(g.lineWidth, g.lineWidth, pw - g.lineWidth * 2, ph - g.lineWidth * 2, radius * k); g.stroke(); }
    const list = lines.map((l) => (typeof l === 'string' ? { t: l } : l));
    const sizes = list.map((l) => (l.size ? l.size * k : (ph * 0.62) / Math.max(1, list.length)));
    const total = sizes.reduce((a, b) => a + b * 1.25, 0);
    let ty = (ph - total) / 2;
    list.forEach((l, i) => {
      let px = sizes[i];
      const set = () => { g.font = `${l.weight || 700} ${px}px ${l.font || font}`; };
      set();
      const max = pw * 0.9, m = g.measureText(l.t).width;
      if (m > max) { px *= max / m; set(); }
      g.fillStyle = l.color || fg; g.textAlign = align; g.textBaseline = 'middle';
      g.fillText(l.t, align === 'left' ? pw * 0.05 : pw / 2, ty + sizes[i] * 0.66);
      ty += sizes[i] * 1.25;
    });
    paint?.(g, pw, ph, k);
    // sun fading and dirt, so nothing looks freshly printed
    const r = rng(ox + oy * 7 + 3);
    for (let i = 0; i < 260 * wear; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(50,35,20,.07)';
      g.fillRect(r() * pw, r() * ph, 1 + r() * 6, 1 + r() * (r() < 0.1 ? 26 : 4));
    }
    g.restore();
    if (lit) { e.globalAlpha = Math.min(1, lit); e.drawImage(c, ox, oy, pw, ph, ox, oy, pw, ph); e.globalAlpha = 1; }
    else { e.globalAlpha = 0.12; e.drawImage(c, ox, oy, pw, ph, ox, oy, pw, ph); e.globalAlpha = 1; } // retro-reflective paint
    map.needsUpdate = glow.needsUpdate = true;
    return { w, h, u0: ox / ATLAS, u1: (ox + pw) / ATLAS, v0: 1 - (oy + ph) / ATLAS, v1: 1 - oy / ATLAS };
  };
  return { sign, material, dispose: () => { map.dispose(); glow.dispose(); material.dispose(); } };
}

/* ================================ water ================================ */
const waterTime = { value: 0 };
export function waterMaterial(color = '#2f5d55', { opacity = 1, ripple = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.06, metalness: 0.15, envMapIntensity: 1.3, transparent: opacity < 1, opacity });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWaterTime = waterTime;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWp;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp = vec4(position, 1.);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vWp = (modelMatrix * wp).xz;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uWaterTime; varying vec2 vWp;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 p = vWp; float t = uWaterTime;
          vec2 d = vec2(cos(p.x*1.7 + p.y*.6 + t*1.3) + .6*cos(p.x*4.1 - p.y*2.3 - t*2.1),
                        cos(p.y*1.9 - p.x*.4 + t*1.1) + .6*cos(p.y*3.7 + p.x*2.9 + t*1.8)) * ${(0.035 * ripple).toFixed(4)};
          normal = normalize(normal + mat3(viewMatrix) * vec3(d.x, 0., d.y));
        }`);
  };
  m.customProgramCacheKey = () => `places-water-${ripple}`;
  return m;
}

/* ================================ the kit ================================ */
export function makeKit(assets) {
  const library = surfaceLibrary(assets.tex), material = surfaceMaterial(library);
  upgradeKit(Builder, material, NAMES, LAYERS, library);
  const signs = signAtlas();
  const own = [material, { dispose: signs.dispose }];
  let last = performance.now();
  return {
    Builder, V, material,
    signMaterial: signs.material,
    sign: signs.sign,
    fonts: { sans: FONT, serif: SERIF },
    water: (color, opts) => { const m = waterMaterial(color, opts); own.push(m); return m; },
    // one instanced part from a function that fills a Builder; `farFn` builds a lighter stand-in
    make(fn) { const b = new Builder(); fn(b); return b.part(this); },
    makeLod(fn, farFn) {
      const [geometry, material] = this.make(fn), [lod] = this.make(farFn);
      return { geometry, material, lod: matchGroups(geometry, lod) };
    },
    colour: (c) => new THREE.Color(c),
    hash, rng, noise,
    own: (x) => { own.push(x); return x; },
    // call between heavy steps so a destination can be built while the previous one is still driving
    async breathe() {
      if (performance.now() - last > 8) {
        await new Promise((r) => setTimeout(r, 0));
        last = performance.now();
      }
    },
    update(t, night, wet) {
      waterTime.value = t;
      material.emissiveIntensity = night * 1.5;
      signs.material.emissiveIntensity = 0.02 + night * 0.9;
    },
    dispose() { for (const x of own) x.dispose(); },
  };
}
