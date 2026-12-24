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
