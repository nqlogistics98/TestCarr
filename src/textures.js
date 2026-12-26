import * as THREE from 'three';
import { hash } from './road.js';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })];
}

export function toTexture(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function tile(g, img, w, h, size) {
  for (let y = 0; y < h; y += size) for (let x = 0; x < w; x += size) g.drawImage(img, x, y, size, size);
}

// 14 m wide x 20 m long stretch of road: scanned asphalt with painted lanes on top.
export function roadTexture(asphalt, regionId) {
  const [c, g] = canvas(1024, 1464);
  const S = 1024, H = 1464;
  tile(g, asphalt, S, H, 366); // 5 m per tile
  // tyre tracks darken two strips in every lane
  for (const u of [0.17, 0.33, 0.67, 0.83]) {
    const grad = g.createLinearGradient(u * S - 45, 0, u * S + 45, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.5, 'rgba(0,0,0,.22)'); grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(u * S - 45, 0, 90, H);
  }
  const line = (x, w, color, len = H, from = 0) => { g.fillStyle = color; g.fillRect(x - w / 2, from, w, len); };
  const white = '#cfccc4', yellow = '#c49430';
  g.globalAlpha = 0.85;
  line(38, 12, white); line(S - 38, 12, white);
  line(S * 0.25, 11, white, H * 0.4); line(S * 0.75, 11, white, H * 0.4);
  if (regionId === 'usa') { line(S / 2 - 11, 9, yellow); line(S / 2 + 11, 9, yellow); }
  else if (regionId === 'japan') line(S / 2, 13, '#d9892c');
  else if (regionId === 'europe') { line(S / 2 - 10, 9, white); line(S / 2 + 10, 9, white); }
  else { line(S / 2, 12, white, H * 0.3); line(S / 2, 12, white, H * 0.3, H * 0.5); }
  // chipped paint lets the asphalt show through
  g.globalAlpha = 0.6;
  const xs = [38, S - 38, S * 0.25, S * 0.75, S / 2 - 10, S / 2 + 10];
  for (let i = 0; i < 5000; i++) {
    g.fillStyle = '#4a4947';
    g.fillRect(xs[i % 6] + (hash(i) - 0.5) * 13, hash(i + 0.5) * H, 1 + hash(i + 0.2) * 3, 1 + hash(i + 0.9) * 5);
  }
  return toTexture(c);
}

// One facade tile is 4 windows x 4 floors over a scanned wall. Returns colour, night lights and roughness.
export function facadeTextures(style, wall) {
  const S = 512, cell = S / 4;
  const [c, g] = canvas(S, S), [e, eg] = canvas(S, S), [r, rg] = canvas(S, S);
  if (wall) tile(g, wall, S, S, 256);
  else { g.fillStyle = '#3a434d'; g.fillRect(0, 0, S, S); }
  eg.fillStyle = '#000'; eg.fillRect(0, 0, S, S);
  rg.fillStyle = 'rgb(0,225,0)'; rg.fillRect(0, 0, S, S); // green = roughness
  const inset = [[24, 30], [14, 40], [4, 14], [32, 26]][style];
  for (let y = 0; y < 4; y++) {
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, y * cell, S, 6);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y * cell + 6, S, 3);
    for (let x = 0; x < 4; x++) {
      const wx = x * cell + inset[0], wy = y * cell + inset[1], w = cell - inset[0] * 2, h = cell - inset[1] * 1.6;
      g.fillStyle = '#25282e'; g.fillRect(wx - 4, wy - 4, w + 8, h + 8);
      const grad = g.createLinearGradient(wx, wy, wx + w, wy + h);
      grad.addColorStop(0, '#6c8296'); grad.addColorStop(1, '#1a2028');
      g.fillStyle = grad; g.fillRect(wx, wy, w, h);
      g.fillStyle = '#25282e'; g.fillRect(wx + w / 2 - 2, wy, 4, h);
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(wx, wy, w, 6);
      g.fillStyle = 'rgba(230,225,215,.5)'; g.fillRect(wx - 8, wy + h + 4, w + 16, 6);
      rg.fillStyle = 'rgb(0,14,0)'; rg.fillRect(wx, wy, w, h);
      const k = hash(style * 100 + y * 4 + x);
      if (k > 0.55) {
        const glow = eg.createLinearGradient(wx, wy, wx, wy + h);
        const tint = k > 0.9 ? '190,215,255' : '255,196,125';
        glow.addColorStop(0, `rgba(${tint},1)`); glow.addColorStop(1, `rgba(${tint},.35)`);
        eg.fillStyle = glow; eg.fillRect(wx, wy, w, h);
        eg.fillStyle = 'rgba(0,0,0,.6)'; // blinds and furniture
        eg.fillRect(wx, wy, w, h * hash(k * 91) * 0.5);
        eg.fillRect(wx + w * hash(k * 37) * 0.6, wy + h * 0.65, w * 0.35, h * 0.35);
      }
    }
  }
  return { map: toTexture(c), emissiveMap: toTexture(e), roughnessMap: toTexture(r, { srgb: false }) };
}

/* ---------- generated maps for src/roadsurface.js ---------- */
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function dataTexture(data, w, h) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// Four tileable fields: R and G value noise (8 cells, two octaves), B value noise (64 cells), A white noise.
export function noiseTexture() {
  const N = 256, data = new Uint8Array(N * N * 4), rnd = seeded(91);
  const lattice = (n) => Float32Array.from({ length: n * n }, () => rnd());
  const at = (l, n, x, y) => {
    const fx = (x / N) * n, fy = (y / N) * n, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy;
    tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const v = (i, j) => l[(((iy + j) % n) * n) + ((ix + i) % n)];
    return (v(0, 0) * (1 - tx) + v(1, 0) * tx) * (1 - ty) + (v(0, 1) * (1 - tx) + v(1, 1) * tx) * ty;
  };
  const a = lattice(8), a2 = lattice(32), b = lattice(8), b2 = lattice(32), c = lattice(64);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      data[i] = 255 * (at(a, 8, x, y) * 0.72 + at(a2, 32, x, y) * 0.28);
      data[i + 1] = 255 * (at(b, 8, x, y) * 0.72 + at(b2, 32, x, y) * 0.28);
      data[i + 2] = 255 * at(c, 64, x, y);
      data[i + 3] = 255 * rnd();
    }
  }
  return dataTexture(data, N, N);
}

// 14 m across x 64 m along of road history. R: sealed cracks (bright) and hairlines (dim),
// G: resurfaced patches (128 = untouched, darker = fresh, lighter = old), B: oil and rubber stains.
// Nothing crosses the two ends, so periods can be flipped and repeated without seams.
export function wearTexture() {
  const W = 1024, H = 4096, PX = W / 14, PZ = H / 64, rnd = seeded(7);
  const layer = (base) => {
    const [c, g] = canvas(W, H);
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    g.lineCap = g.lineJoin = 'round';
    return g;
  };
  const tar = layer('#000'), patch = layer('#808080'), stain = layer('#000');
  const X = (m) => (m + 7) * PX, Z = (m) => m * PZ;
  const grey = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
  const inside = (z) => Math.min(62.6, Math.max(1.4, z));

  // a wandering crack: heading in radians (0 = along the road), length in metres
  const crack = (g, x, z, heading, length, width, level, wander = 0.55) => {
    let a = heading;
    g.strokeStyle = grey(level);
    for (let d = 0; d < length; d += 0.16) {
      a += (rnd() - 0.5) * wander;
      a += (heading - a) * 0.18;
      const nx = x + Math.sin(a) * 0.16, nz = z + Math.cos(a) * 0.16;
      if (nz < 1.2 || nz > 62.8 || Math.abs(nx) > 6.8) break;
      const t = d / length;
      g.lineWidth = Math.max(1, width * PX * (0.6 + rnd() * 0.7) * Math.min(1, 4 * (1 - t) + 0.3));
      g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(nx), Z(nz)); g.stroke();
      x = nx; z = nz;
      if (rnd() < 0.015 && level < 200) crack(g, x, z, a + (rnd() - 0.5) * 2.4, length * 0.25, width * 0.7, level, wander);
    }
  };

  // utility repairs: rectangles with slightly ragged saw cuts and a tar seal around them
  const repair = (x0, z0, w, l, tone, seal) => {
    const pts = [];
    const edge = (ax, az, bx, bz) => {
      const n = Math.max(3, Math.round(Math.hypot(bx - ax, bz - az) * 2));
      for (let i = 0; i < n; i++) {
        const t = i / n;
        pts.push([ax + (bx - ax) * t + (rnd() - 0.5) * 0.035, az + (bz - az) * t + (rnd() - 0.5) * 0.035]);
      }
    };
    edge(x0, z0, x0 + w, z0); edge(x0 + w, z0, x0 + w, z0 + l); edge(x0 + w, z0 + l, x0, z0 + l); edge(x0, z0 + l, x0, z0);
    const path = (g) => { g.beginPath(); pts.forEach(([px, pz], i) => g[i ? 'lineTo' : 'moveTo'](X(px), Z(pz))); g.closePath(); };
    path(patch); patch.fillStyle = grey(tone); patch.fill();
    if (seal > 0) {
      tar.strokeStyle = grey(seal);
      for (let i = 0; i < pts.length; i++) {
        tar.lineWidth = 1.5 + rnd() * 3.5;
        const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
        tar.beginPath(); tar.moveTo(X(ax), Z(az)); tar.lineTo(X(bx), Z(bz)); tar.stroke();
      }
    }
    stain.fillStyle = 'rgba(0,0,0,.75)'; path(stain); stain.fill(); // fresh asphalt has fewer stains
  };

  // stains first, so that repairs cover them
  const blot = (x, z, rx, rz, a) => {
    const g = stain.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, grey(255, a)); g.addColorStop(0.55, grey(255, a * 0.55)); g.addColorStop(1, grey(255, 0));
    stain.save(); stain.translate(X(x), Z(z)); stain.scale(rx * PX, rz * PZ); stain.fillStyle = g;
    stain.fillRect(-1, -1, 2, 2); stain.restore();
  };
  for (const lane of [-5.25, -1.75, 1.75, 5.25]) {
    for (let i = 0; i < 520; i++) {
      const z = 1.2 + rnd() * 61.6, s = 0.012 + rnd() * rnd() * rnd() * 0.13;
      blot(lane + (rnd() + rnd() + rnd() - 1.5) * 0.42, z, s, s * (1 + rnd()), 0.3 + rnd() * 0.6);
    }
    for (let i = 0; i < 2; i++) {
      const x = lane + (rnd() - 0.5) * 0.5, z = 3 + rnd() * 57;
      for (let j = 0; j < 14; j++) blot(x + (rnd() - 0.5) * 0.35, z + (rnd() - 0.5) * 0.7, 0.04 + rnd() * 0.14, 0.05 + rnd() * 0.22, 0.25);
    }
  }
  // two sets of skid marks
  for (const [x, z, bend, len] of [[1.2, 14, 0.9, 11], [-5.6, 41, -0.5, 8]]) {
    for (const off of [0, 1.55]) {
      stain.strokeStyle = grey(255, 0.34); stain.lineWidth = 0.17 * PX;
      stain.beginPath(); stain.moveTo(X(x + off), Z(z));
      stain.quadraticCurveTo(X(x + off + bend * 0.1), Z(z + len * 0.6), X(x + off + bend), Z(z + len)); stain.stroke();
    }
  }

  repair(2.1, 8, 1.35, 2.4, 84, 250);
  repair(-6.3, 19, 2.5, 5.5, 96, 210);
  repair(-2.6, 33, 0.75, 16, 92, 235); // a trench cut for pipes
  repair(4.4, 36.5, 1.7, 1.7, 156, 160);
  repair(0.35, 47, 2.9, 7.5, 150, 0); // an older, bleached overlay
  repair(-1.9, 55.5, 1.1, 1.3, 70, 255);
  repair(3.9, 57, 2.6, 4.2, 104, 190);

  // sealed cracks: some running beside the lane joints and in the wheel paths, a few across lanes. Short and
  // well scattered: long ones at fixed places read as ruled lines that come round again every 64 m
  for (const x of [-6.1, -3.65, -0.45, 0.55, 3.35, 6.05]) {
    for (let i = 0; i < 2; i++) if (rnd() < 0.75) crack(tar, x + (rnd() - 0.5) * 1.3, inside(rnd() * 64), rnd() < 0.5 ? 0 : Math.PI, 1.5 + rnd() * 5, 0.04, 228, 0.6);
  }
  for (let i = 0; i < 16; i++) {
    const x = (rnd() - 0.5) * 12, z = 2 + rnd() * 60;
    crack(tar, x, z, (rnd() < 0.5 ? 1 : -1) * (Math.PI / 2) + (rnd() - 0.5) * 0.5, 1.5 + rnd() * 4, 0.042, 225, 0.42);
  }
  for (let i = 0; i < 230; i++) {
    crack(tar, (rnd() - 0.5) * 13.4, 1.5 + rnd() * 61, rnd() * 6.283, 0.3 + rnd() * rnd() * 2.6, 0.006, 90 + rnd() * 36, 0.75);
  }
  // alligator cracking where heavy wheels have broken the surface
  for (const [cx, cz, rx, rz] of [[2.6, 27, 0.55, 2.6], [-4.4, 9.5, 0.6, 1.9], [6.1, 49, 0.45, 3.2], [-0.9, 60, 0.5, 1.3]]) {
    const cell = 0.17, nx = Math.ceil((rx * 2) / cell), nz = Math.ceil((rz * 2) / cell);
    const node = [];
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) node.push([cx - rx + (i + (rnd() - 0.5) * 0.9) * cell, cz - rz + (j + (rnd() - 0.5) * 0.9) * cell]);
    }
    tar.lineWidth = 1.2;
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const [ax, az] = node[j * (nx + 1) + i];
        const fade = 1 - Math.hypot((ax - cx) / rx, (az - cz) / rz) * 0.75;
        if (fade <= 0) continue;
        tar.strokeStyle = grey(125, Math.min(1, fade * 1.6));
        for (const [di, dj] of [[1, 0], [0, 1]]) {
          if (i + di > nx || j + dj > nz || rnd() < 0.18) continue;
          const [bx, bz] = node[(j + dj) * (nx + 1) + i + di];
          tar.beginPath(); tar.moveTo(X(ax), Z(az)); tar.lineTo(X(bx), Z(bz)); tar.stroke();
        }
      }
    }
  }

  const [c, g] = canvas(W, H);
  const out = g.createImageData(W, H);
  const r = tar.getImageData(0, 0, W, H).data, gr = patch.getImageData(0, 0, W, H).data, b = stain.getImageData(0, 0, W, H).data;
  for (let i = 0; i < out.data.length; i += 4) {
    out.data[i] = r[i]; out.data[i + 1] = gr[i]; out.data[i + 2] = b[i]; out.data[i + 3] = 255;
  }
  g.putImageData(out, 0, 0);
  const t = toTexture(c, { srgb: false });
  return t;
}

// Two cast-iron access covers side by side (512 x 256). R: height, G/B: surface slope, A: inside the disc.
export function ironTexture() {
  const S = 256;
  const [c, g] = canvas(S * 2, S);
  const rnd = seeded(33);
  g.fillStyle = '#000'; g.fillRect(0, 0, S * 2, S);
  const disc = (x, y, r, v) => { g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
  const ring = (x, y, r, w, v) => { g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); };
  for (let k = 0; k < 2; k++) {
    const cx = S / 2 + k * S, cy = S / 2;
    disc(cx, cy, 127, 120); ring(cx, cy, 120, 9, 215); ring(cx, cy, 108, 5, 30); disc(cx, cy, 105, 90);
    if (k === 0) {
      // radial flower pattern
      for (let n = 0; n < 8; n++) {
        const a = (n / 8) * Math.PI * 2;
        g.save(); g.translate(cx, cy); g.rotate(a);
        for (const [y, rx, ry, v] of [[66, 24, 34, 200], [66, 12, 22, 70], [66, 5, 14, 190]]) {
          g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(0, -y, rx, ry, 0, 0, Math.PI * 2); g.fill();
        }
        g.rotate(Math.PI / 8);
        disc(0, -90, 9, 195); disc(0, -44, 6, 190);
        g.restore();
      }
      disc(cx, cy, 28, 205); disc(cx, cy, 20, 60);
      for (let n = 0; n < 6; n++) disc(cx + Math.cos((n / 6) * 6.283) * 10, cy + Math.sin((n / 6) * 6.283) * 10, 5, 200);
      disc(cx, cy, 4, 200);
    } else {
      // concentric bands of raised studs
      for (const [r, n, s] of [[92, 34, 7], [74, 26, 7.5], [56, 20, 7], [38, 12, 7.5]]) {
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + r;
          g.save(); g.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r); g.rotate(a);
          g.fillStyle = 'rgb(205,205,205)'; g.fillRect(-s * 0.75, -s * 0.6, s * 1.5, s * 1.2); g.restore();
        }
      }
      disc(cx, cy, 24, 190); ring(cx, cy, 15, 4, 70);
      g.fillStyle = '#141414'; g.fillRect(cx - 84, cy - 5, 16, 10); g.fillRect(cx + 68, cy - 5, 16, 10); // lifting slots
    }
  }
  const src = g.getImageData(0, 0, S * 2, S).data;
  const W = S * 2, h = new Float32Array(W * S), soft = new Float32Array(W * S);
  for (let i = 0; i < W * S; i++) h[i] = src[i * 4] / 255;
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < W; x++) {
      let sum = 0;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) sum += h[((y + j + S) % S) * W + ((x + i + W) % W)];
      soft[y * W + x] = sum / 9;
    }
  }
  const data = new Uint8Array(W * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < W; x++) {
      // rows are flipped here because DataTexture does not flip on upload
      const i = ((S - 1 - y) * W + x) * 4, p = y * W + x;
      const dx = soft[y * W + Math.min(W - 1, x + 1)] - soft[y * W + Math.max(0, x - 1)];
      const dy = soft[Math.max(0, y - 1) * W + x] - soft[Math.min(S - 1, y + 1) * W + x];
      const n = new THREE.Vector3(-dx * 2.2, -dy * 2.2, 1).normalize();
      data[i] = Math.min(255, h[p] * 255 * (0.9 + rnd() * 0.2));
      data[i + 1] = 127.5 + n.x * 127;
      data[i + 2] = 127.5 + n.y * 127;
      data[i + 3] = Math.hypot((x % S) - S / 2 + 0.5, y - S / 2 + 0.5) < 127 ? 255 : 0;
    }
  }
  const t = dataTexture(data, W, S);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
