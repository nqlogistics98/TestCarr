// Railways, tramways and cable cars. A line runs beside the road or crosses it on a bridge; each
// country's trains wear their own shapes and colours (no company's marks).
import * as THREE from 'three';
import {
  V, C, TAU, registerWonder, cache, memo, loft, tube, plain, mergeGeometries, particles, airColour,
  presence, smooth, lerp, clamp01, countryOf, noise3,
} from './wonders-core.js';

const shapes = cache(), materials = cache();

/* ================================ pieces ================================ */
const P = (geo, colour) => {
  const g = plain(geo, colour);
  g.deleteAttribute('rig');
  return g;
};
const finish = (parts) => {
  if (!parts.length) return null;
  const g = mergeGeometries(parts);
  parts.forEach((p) => p.dispose());
  g.computeBoundingSphere();
  return g;
};
// cross-section [x, y] extruded along z, with ends that may taper: stations [z, sx, sy, lift]
function shell(section, stations, colour) {
  const y0 = Math.min(...section.map((p) => p[1]));
  const rings = stations.map(([z, sx = 1, sy = 1, lift = 0]) => section.map(([x, y]) => V(x * sx, y0 + (y - y0) * sy + lift, z)));
  return P(loft(rings, { closed: true, capStart: true, capEnd: true, flip: true }).toNonIndexed(), colour);
}
const body = (w, h, floor, roof = 0.4) => [[-w, floor], [w, floor], [w, h - roof], [w * 0.86, h - roof * 0.35], [w * 0.45, h], [-w * 0.45, h], [-w * 0.86, h - roof * 0.35], [-w, h - roof]];

// vehicle: paint[] and glass[] part lists
function kit_() {
  const paint = [], glass = [];
  return {
    paint, glass,
    box(x0, y0, z0, x1, y1, z1, c) { paint.push(P(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c)); },
    pane(x0, y0, z0, x1, y1, z1, c = '#223040') { glass.push(P(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), c)); },
    // windows along both sides
    windows(w, y0, y1, z0, z1, pitch, width, c) {
      for (let z = z0; z + width <= z1 + 0.01; z += pitch) for (const s of [-1, 1]) this.pane(s * w - 0.02, y0, z, s * w + 0.02, y1, z + width, c);
    },
    band(w, y0, y1, z0, z1, c) { for (const s of [-1, 1]) this.box(s * w - 0.012, y0, z0, s * w + 0.012, y1, z1, c); },
    cyl(r, len, x, y, z, c, axis = 'z', seg = 16) {
      const g = new THREE.CylinderGeometry(r, r, len, seg);
      if (axis === 'z') g.rotateX(Math.PI / 2); else if (axis === 'x') g.rotateZ(Math.PI / 2);
      paint.push(P(g.translate(x, y, z), c));
    },
    bogies(length, gauge = 0.72, r = 0.45) {
      for (const z of [-length / 2 + 2.6, length / 2 - 2.6]) {
        this.box(-gauge - 0.1, r * 0.75, z - 1.5, gauge + 0.1, r * 1.45, z + 1.5, '#26282c');
        for (const dz of [-0.9, 0.9]) for (const s of [-1, 1]) { this.cyl(r, 0.14, s * gauge, r, z + dz, '#1c1e22', 'x', 14); this.cyl(r * 0.5, 0.16, s * gauge, r, z + dz, '#5a5e64', 'x', 10); }
      }
    },
  };
}

/* ================================ rolling stock ================================ */
// each returns { length, paint[], glass[] } for one vehicle, front at +z, rails at y = 0
function coach({ length = 20, w = 1.42, h = 3.9, floor = 1.05, colour, roof = '#4a4c52', stripe, stripe2, win = { y0: 2.2, y1: 3.1, pitch: 1.55, width: 1.1 }, doors, dome, people, gauge }) {
  const k = kit_(), L = length / 2;
  k.paint.push(shell(body(w, h, floor), [[-L + 0.15], [L - 0.15]], (p) => C(p.y > h - 0.36 ? roof : colour)));
  if (stripe) k.band(w, win.y0 - 0.42, win.y0 - 0.18, -L + 0.2, L - 0.2, stripe);
  if (stripe2) k.band(w, floor + 0.08, floor + 0.3, -L + 0.2, L - 0.2, stripe2);
  k.windows(w, win.y0, win.y1, -L + 2.1, L - 2.1, win.pitch, win.width);
  // open or closed vestibule doors at both ends
  for (const z of [-L + 1.15, L - 1.15]) for (const s of [-1, 1]) {
    if (doors === 'open') k.box(s * w - 0.02, floor, z - 0.5, s * w + 0.02, 3.2, z + 0.5, '#141210');
    else { k.box(s * w - 0.025, floor + 0.05, z - 0.45, s * w + 0.025, 3.2, z + 0.45, stripe || roof); k.pane(s * w - 0.03, 2.25, z - 0.3, s * w + 0.03, 3.0, z + 0.3); }
  }
  if (people) for (const [s, z, c] of [[1, -L + 1.2, '#c8382a'], [-1, L - 1.1, '#e8e4d8'], [1, L - 1.25, '#2a5a8a']]) {
    k.cyl(0.17, 0.75, s * (w + 0.1), 1.95, z, c, 'y', 8);
    k.cyl(0.12, 0.22, s * (w + 0.12), 2.48, z, '#9a6a4a', 'y', 8);
    k.cyl(0.13, 0.9, s * (w + 0.02), 1.15, z, '#2a2a32', 'y', 8);
  }
  if (dome) {
    k.paint.push(shell([[-w * 0.95, h - 0.3], [w * 0.95, h - 0.3], [w * 0.8, h + 0.75], [w * 0.4, h + 0.95], [-w * 0.4, h + 0.95], [-w * 0.8, h + 0.75]], [[-L * 0.45, 0.9, 0.8], [-L * 0.3], [L * 0.3], [L * 0.45, 0.9, 0.8]], roof));
    for (let z = -L * 0.34; z < L * 0.32; z += 1.2) for (const s of [-1, 1]) k.pane(s * w * 0.89 - 0.05, h + 0.05, z, s * w * 0.89 + 0.05, h + 0.66, z + 1.0, '#31465a');
  }
  for (const z of [-L + 0.08, L - 0.08]) k.box(-0.62, floor + 0.1, z - 0.12, 0.62, 3.2, z + 0.12, '#222428');
  k.box(-w * 0.8, floor - 0.35, -L * 0.35, w * 0.8, floor, L * 0.3, '#2c2e33');
  k.bogies(length, gauge);
  return { length, paint: k.paint, glass: k.glass };
}
function diesel({ colour, second = '#d8c8a0', nose = 'hood', roof = '#3a3c40', length = 17, w = 1.4 }) {
  const k = kit_(), L = length / 2;
  k.box(-w, 1.0, -L + 0.2, w, 1.35, L - 0.2, '#2a2c30');
  if (nose === 'hood') {
    // narrow engine hood, walkways, cab near one end
    k.paint.push(shell(body(w * 0.72, 3.55, 1.35, 0.25), [[-L + 0.6], [L - 4.6]], colour));
    k.paint.push(shell(body(w, 4.15, 1.35, 0.35), [[L - 4.6], [L - 2.1]], colour));
    k.paint.push(shell(body(w * 0.72, 3.0, 1.35, 0.25), [[L - 2.1], [L - 0.7, 0.95, 0.92]], second));
    k.windows(w, 3.0, 3.75, L - 4.2, L - 2.3, 0.95, 0.75);
    for (const s of [-1, 1]) k.pane(s * 0.55 - 0.35, 3.15, L - 2.12, s * 0.55 + 0.35, 3.8, L - 2.06);
    for (let z = -L + 0.8; z < L - 4.8; z += 1.1) for (const s of [-1, 1]) k.box(s * w * 0.72 - 0.02, 1.7, z, s * w * 0.72 + 0.02, 3.0, z + 0.7, '#33352f');
    for (const s of [-1, 1]) { for (let z = -L + 0.4; z < L - 4.8; z += 2) k.box(s * w - 0.03, 1.35, z, s * w + 0.03, 2.35, z + 0.06, '#e8e4d8'); k.box(s * w - 0.02, 2.3, -L + 0.4, s * w + 0.02, 2.36, L - 4.8, '#e8e4d8'); }
    k.band(w * 0.73, 2.1, 2.42, -L + 0.6, L - 4.6, second);
  } else {
    k.paint.push(shell(body(w, 4.0, 1.35, 0.45), [[-L + 0.3, 0.92, 0.95], [-L + 1.6], [L - 1.6], [L - 0.3, 0.92, 0.95]], (p) => C(p.y > 3.6 ? roof : p.y < 2.1 ? second : colour)));
    for (const z of [-L + 0.29, L - 0.33]) for (const s of [-1, 1]) k.pane(s * 0.62 - 0.45, 2.8, z, s * 0.62 + 0.45, 3.45, z + 0.06);
    for (const z of [-L + 1.7, L - 2.6]) for (const s of [-1, 1]) k.pane(s * w - 0.02, 2.75, z, s * w + 0.02, 3.4, z + 0.85);
    for (let z = -L + 3.4; z < L - 3.6; z += 1.3) for (const s of [-1, 1]) k.box(s * w - 0.015, 2.5, z, s * w + 0.015, 3.3, z + 0.85, '#55585c');
  }
  for (const z of [-L + 0.3, L - 0.3]) { for (const s of [-1, 1]) k.cyl(0.17, 0.3, s * 0.85, 1.15, z, '#8a8e92'); k.pane(-0.2, 1.55, z - 0.08, 0.2, 1.85, z + 0.08, '#f8f0c0'); }
  k.cyl(0.75, 4.4, 0, 0.9, 0, '#303236', 'z', 12);
  k.bogies(length, 0.72, 0.52);
  return { length, paint: k.paint, glass: k.glass };
}
function wagon(type, colour) {
  const k = kit_();
  if (type === 'tank') {
    k.cyl(1.4, 11, 0, 2.6, 0, colour, 'z', 20);
    for (const z of [-5.5, 5.5]) k.paint.push(P(new THREE.SphereGeometry(1.4, 16, 8).scale(1, 1, 0.45).translate(0, 2.6, z), colour));
    k.cyl(0.4, 0.5, 0, 4.1, 0, '#2a2c30', 'y');
  } else if (type === 'hopper') {
    k.paint.push(shell([[-0.7, 1.3], [0.7, 1.3], [1.5, 2.4], [1.5, 3.7], [-1.5, 3.7], [-1.5, 2.4]], [[-6.2], [6.2]], colour));
    for (let z = -5.8; z < 6; z += 1.45) k.band(1.5, 2.45, 3.65, z, z + 0.14, '#3a3a3c');
    k.paint.push(shell([[-1.35, 3.6], [1.35, 3.6], [0.6, 4.1], [-0.6, 4.1]], [[-5.6], [-3, 1, 0.6], [0], [3, 1, 0.6], [5.6]], '#24221f'));
  } else {
    k.box(-1.25, 1.35, -6.1, 1.25, 3.95, 6.1, colour);
    for (let z = -5.9; z < 6; z += 0.42) k.band(1.25, 1.45, 3.85, z, z + 0.17, C(colour).multiplyScalar(0.82));
    for (const z of [-6.11, 6.11]) k.box(-1.18, 1.45, z - 0.01, 1.18, 3.85, z + 0.01, C(colour).multiplyScalar(0.7));
  }
  k.box(-1.3, 1.05, -6.4, 1.3, 1.35, 6.4, '#2a2624');
  k.bogies(13);
  return { length: 13.4, paint: k.paint, glass: k.glass };
}
// a tender locomotive; its driving wheels turn (returned separately)
function steamer() {
  const k = kit_();
  const black = '#16171a', brass = '#b8912a', red = '#8a1a14';
  k.box(-1.25, 1.35, -3.6, 1.25, 1.62, 5.0, black);
  k.box(-1.3, 1.0, 5.0, 1.3, 1.5, 5.25, red);
  for (const s of [-1, 1]) { k.cyl(0.18, 0.55, s * 0.9, 1.25, 5.45, '#3a3c40'); k.cyl(0.36, 1.1, s * 1.05, 1.0, 3.9, black); }
  k.cyl(0.95, 5.2, 0, 2.62, 1.3, black, 'z', 22);
  for (const z of [-0.6, 0.8, 2.2, 3.6]) k.cyl(0.975, 0.09, 0, 2.62, z, brass, 'z', 22);
  k.cyl(1.0, 1.1, 0, 2.62, 4.35, '#0e0f11', 'z', 22);
  k.paint.push(P(new THREE.SphereGeometry(0.62, 14, 8).scale(1, 1, 0.3).translate(0, 2.62, 4.92), '#1c1e22'));
  k.cyl(0.26, 1.05, 0, 3.95, 4.2, black, 'y'); k.cyl(0.36, 0.2, 0, 4.5, 4.2, brass, 'y');
  k.paint.push(P(new THREE.SphereGeometry(0.46, 14, 8, 0, TAU, 0, Math.PI / 2).translate(0, 3.5, 2.1), brass));
  k.paint.push(P(new THREE.SphereGeometry(0.36, 12, 8, 0, TAU, 0, Math.PI / 2).translate(0, 3.5, 0.3), black));
  // cab
  k.box(-1.35, 1.6, -3.55, 1.35, 2.7, -1.3, black);
  for (const s of [-1, 1]) { k.box(s * 1.35 - 0.04, 2.7, -3.55, s * 1.35 + 0.04, 3.9, -2.95, black); k.box(s * 1.35 - 0.04, 2.7, -1.65, s * 1.35 + 0.04, 3.9, -1.3, black); k.pane(s * 1.3 - 0.02, 3.0, -1.32, s * 1.3 + 0.02, 3.55, -1.28); }
  k.paint.push(shell([[-1.45, 3.85], [1.45, 3.85], [0.9, 4.2], [-0.9, 4.2]], [[-3.75], [-1.1]], '#22242a'));
  k.band(1.36, 2.55, 2.63, -3.5, -1.35, red);
  // cylinders' slide bars, footplate edge
  k.band(1.26, 1.36, 1.46, -3.6, 5.0, red);
  for (const z of [4.3]) for (const s of [-1, 1]) for (const dz of [0]) k.cyl(0.42, 0.14, s * 0.76, 0.42, z + dz, black, 'x', 14);
  return { length: 10.6, paint: k.paint, glass: k.glass, drivers: { r: 0.82, z: [-1.55, 0.3, 2.15], x: 0.84 }, chimney: [0, 4.7, 4.2] };
}
function tender() {
  const k = kit_();
  k.box(-1.3, 1.1, -3, 1.3, 2.75, 3, '#16171a');
  k.paint.push(shell([[-1.15, 2.7], [1.15, 2.7], [0.5, 3.25], [-0.5, 3.25]], [[-2.4, 0.7, 0.3], [-0.6], [1.4, 1, 0.75], [2.6, 0.7, 0.2]], '#0c0b0c'));
  k.band(1.31, 2.55, 2.66, -2.95, 2.95, '#8a1a14');
  k.bogies(7.6, 0.72, 0.5);
  return { length: 6.6, paint: k.paint, glass: k.glass };
}
function highSpeed(end) {
  const k = kit_(), L = 12.5;
  const sec = body(1.6, 3.9, 0.75, 0.7);
  if (end) {
    const nose = [[-L], [-3], [1, 0.99, 0.98], [4, 0.94, 0.86], [7, 0.82, 0.66], [9.5, 0.66, 0.48], [11.5, 0.45, 0.34], [L + 0.4, 0.12, 0.2]];
    k.paint.push(shell(sec, nose, '#eef0f2'));
    k.pane(-0.62, 2.72, 4.6, 0.62, 2.98, 6.2, '#16202c');
    k.windows(1.6, 2.15, 2.75, -L + 2, 0.5, 1.25, 0.95);
    k.band(1.6, 1.62, 1.86, -L, 1, '#1a4a9a');
  } else {
    k.paint.push(shell(sec, [[-L + 0.1], [L - 0.1]], '#eef0f2'));
    k.windows(1.6, 2.15, 2.75, -L + 1.8, L - 1.6, 1.25, 0.95);
    k.band(1.6, 1.62, 1.86, -L + 0.1, L - 0.1, '#1a4a9a');
    for (const s of [-1, 1]) k.box(s * 1.6 - 0.02, 1.0, -L + 0.5, s * 1.6 + 0.02, 3.1, -L + 1.4, '#d8dade');
  }
  k.box(-1.5, 0.45, -L + 0.2, 1.5, 0.9, end ? 6 : L - 0.2, '#8a9096');
  k.bogies(end ? 22 : 25, 0.72, 0.43);
  return { length: 25.2, paint: k.paint, glass: k.glass };
}
function emu(colour, stripe, end) {
  const k = kit_(), L = 10;
  const sec = body(1.45, 3.85, 0.95, 0.45);
  k.paint.push(shell(sec, end ? [[-L + 0.1], [L - 2.2], [L - 0.6, 0.96, 0.9], [L, 0.86, 0.74]] : [[-L + 0.1], [L - 0.1]], (p) => C(p.y > 3.5 ? '#5a5e66' : colour)));
  if (end) { k.pane(-1.05, 2.3, L - 0.42, 1.05, 3.05, L - 0.3, '#182430'); for (const s of [-1, 1]) k.pane(s * 0.85 - 0.14, 1.4, L - 0.02, s * 0.85 + 0.14, 1.55, L + 0.03, '#f8f4d8'); }
  k.windows(1.45, 2.05, 3.0, -L + 1.2, end ? L - 3.6 : L - 1.2, 2.0, 1.55);
  k.band(1.45, 1.3, 1.75, -L + 0.1, L - (end ? 2.2 : 0.1), stripe);
  for (const z of [-L + 4.6, L - 6]) for (const s of [-1, 1]) { k.box(s * 1.45 - 0.025, 1.0, z, s * 1.45 + 0.025, 3.1, z + 1.3, stripe); k.pane(s * 1.45 - 0.03, 2.05, z + 0.15, s * 1.45 + 0.03, 2.95, z + 1.15); }
  k.bogies(20);
  return { length: 20.3, paint: k.paint, glass: k.glass };
}
// heritage trams and a modern one
function tram(style, part) {
  const k = kit_();
  const poles = (h, z) => { k.cyl(0.035, 2.4, 0, h + 0.9, z, '#3a3c40', 'y', 5); };
  if (style === 'tram-yellow') {
    k.paint.push(shell(body(1.15, 3.25, 0.75, 0.35), [[-3.9, 0.82], [-3], [3], [3.9, 0.82]], (p) => C(p.y > 2.86 ? '#e8e2d0' : '#f2b612')));
    k.windows(1.15, 1.75, 2.75, -2.7, 2.75, 0.78, 0.66);
    k.band(1.16, 1.5, 1.66, -3, 3, '#f8f0d8');
    for (const z of [-3.92, 3.86]) { k.pane(-0.72, 1.75, z, 0.72, 2.75, z + 0.06); k.pane(-0.16, 1.15, z - 0.01, 0.16, 1.4, z + 0.07, '#f8f0c0'); }
    k.box(-0.9, 3.25, -1.6, 0.9, 3.45, 1.6, '#c89a1a'); poles(3.4, -0.4);
    k.box(-0.95, 0.35, -2.4, 0.95, 0.75, 2.4, '#26282c');
    for (const z of [-1.5, 1.5]) for (const s of [-1, 1]) k.cyl(0.38, 0.12, s * 0.72, 0.38, z, '#1c1e22', 'x');
    return { length: 8.4, paint: k.paint, glass: k.glass };
  }
  if (style === 'tram-hk') {
    const c = part % 2 ? '#1a6a4a' : '#9a2a2a';
    k.paint.push(shell(body(1.05, 4.7, 0.6, 0.35), [[-4.2, 0.92], [-3.6], [3.6], [4.2, 0.92]], (p) => C(p.y > 4.35 ? '#d8d4c4' : c)));
    k.windows(1.05, 1.55, 2.3, -3.4, 3.45, 0.84, 0.7); k.windows(1.05, 3.15, 3.95, -3.4, 3.45, 0.84, 0.7);
    k.band(1.06, 2.5, 2.95, -3.6, 3.6, '#e8e0c8');
    for (const z of [-4.22, 4.16]) { k.pane(-0.75, 1.55, z, 0.75, 2.3, z + 0.06); k.pane(-0.75, 3.15, z, 0.75, 3.95, z + 0.06); }
    poles(4.7, 0);
    k.box(-0.8, 0.3, -2.4, 0.8, 0.6, 2.4, '#1c1e22');
    for (const z of [-1.4, 1.4]) for (const s of [-1, 1]) k.cyl(0.33, 0.12, s * 0.6, 0.33, z, '#1c1e22', 'x');
    return { length: 9.2, paint: k.paint, glass: k.glass };
  }
  if (style === 'tram-melbourne') {
    k.paint.push(shell(body(1.35, 3.5, 0.8, 0.4), [[-7.2, 0.72], [-5.8], [5.8], [7.2, 0.72]], (p) => C(p.y > 3.12 ? '#3a4a3a' : p.y < 1.9 ? '#1e5a3c' : '#e8d8a0')));
    k.windows(1.35, 1.95, 2.9, -5.4, 5.45, 1.0, 0.82);
    for (const z of [-7.22, 7.16]) k.pane(-0.8, 1.95, z, 0.8, 2.9, z + 0.06);
    k.box(-0.9, 3.5, -4, 0.9, 3.8, 4, '#c8b888'); poles(3.7, 1);
    k.bogies(14, 0.72, 0.4);
    return { length: 14.6, paint: k.paint, glass: k.glass };
  }
  k.paint.push(shell(body(1.3, 3.45, 0.32, 0.45), part === 0 ? [[-4.8], [3], [4.4, 0.96, 0.92], [5.1, 0.82, 0.78]] : part === 2 ? [[-5.1, 0.82, 0.78], [-4.4, 0.96, 0.92], [-3], [4.8]] : [[-4.8], [4.8]], (p) => C(p.y < 1.05 ? '#1a5a9a' : p.y > 3.05 ? '#3a3e46' : '#e8eaec')));
  k.windows(1.3, 1.3, 2.75, part === 2 ? -3.3 : -4.4, part === 0 ? 3.0 : 4.45, 1.5, 1.36, '#182430');
  if (part === 0) k.pane(-0.92, 1.45, 4.62, 0.92, 2.7, 4.72, '#182430');
  if (part === 1) poles(3.45, 0);
  k.box(-0.8, 3.45, -2.5, 0.8, 3.75, 2.5, '#7a7e84');
  for (const z of [-3, 3]) for (const s of [-1, 1]) k.cyl(0.3, 0.12, s * 0.72, 0.3, z, '#1c1e22', 'x');
  return { length: 9.9, paint: k.paint, glass: k.glass };
}

/* ================================ whole trains ================================ */
// consist: list of [shape key, maker]; speed in m/s
function consist(style, cars) {
  const list = [];
  const add = (key, make, n = 1) => { for (let i = 0; i < n; i++) list.push([`${style}|${key}`, make]); };
  const n = (fallback) => Math.max(1, Math.round(cars ?? fallback));
  switch (style) {
    case 'steam':
      add('engine', steamer); add('tender', tender);
      add('coach', () => coach({ length: 17, colour: '#6e1c22', roof: '#2c2a2c', stripe: '#d8b860', win: { y0: 2.15, y1: 3.05, pitch: 1.4, width: 1.0 } }), n(4));
      return { list, speed: 9, gap: 0.5 };
    case 'mountain':
      add('engine', () => diesel({ colour: '#c01c18', second: '#c01c18', nose: 'box', roof: '#4a4c52', length: 13, w: 1.3 }));
      add('coach', () => coach({ length: 16, w: 1.32, h: 3.6, colour: '#c81e1a', roof: '#d8dade', stripe: '#f4f2ea', win: { y0: 2.0, y1: 3.15, pitch: 1.6, width: 1.42 }, gauge: 0.5 }), n(5));
      return { list, speed: 9, gap: 0.5 };
    case 'bullet':
      list.push(['bullet|front', () => highSpeed(true)]);
      add('mid', () => highSpeed(false), n(8) - 2);
      list.push(['bullet|back', () => highSpeed(true), true]);
      return { list, speed: 62, gap: 0.3 };
    case 'freight':
      add('engine', () => diesel({ colour: '#c87818', second: '#2a2c30' }), 2);
      { const loads = [['box', '#8a3a24'], ['box', '#2a5a7a'], ['tank', '#1c1e22'], ['hopper', '#7a5a3a'], ['box', '#3a6a3a'], ['tank', '#d8d8d4'], ['box', '#b8a888']];
        for (let i = 0; i < n(18); i++) { const [type, colour] = loads[(i * 5 + (i >> 2)) % loads.length]; list.push([`freight|${type}|${colour}`, () => wagon(type, colour)]); } }
      return { list, speed: 14, gap: 0.6 };
    case 'india':
      add('engine', () => diesel({ colour: '#a82a1c', second: '#e8c040' }));
      add('coach', () => coach({ length: 21, colour: '#2a5a9a', roof: '#8a8e94', stripe: '#8ab8e0', doors: 'open', people: true, win: { y0: 2.15, y1: 2.95, pitch: 1.1, width: 0.85 } }), n(8));
      return { list, speed: 16, gap: 0.7 };
    case 'vietnam':
      add('engine', () => diesel({ colour: '#b02a22', second: '#e8dcb0' }));
      add('coach', () => coach({ length: 18, w: 1.38, colour: '#1c4a9a', roof: '#d8d4c8', stripe: '#d8241c', stripe2: '#e8e4d8', gauge: 0.5 }), n(6));
      return { list, speed: 12, gap: 0.7 };
    case 'srilanka':
      add('engine', () => diesel({ colour: '#2a3a6a', second: '#d8a820' }));
      add('coach', () => coach({ length: 18, colour: '#14468c', roof: '#4a5058', stripe2: '#e8b820', doors: 'open', people: true, win: { y0: 2.1, y1: 3.0, pitch: 1.25, width: 0.95 } }), n(5));
      return { list, speed: 8, gap: 0.7 };
    case 'thai':
      add('engine', () => diesel({ colour: '#e8dcb8', second: '#b83228', nose: 'box' }));
      add('coach', () => coach({ length: 18, w: 1.38, colour: '#e8dcb8', roof: '#8a8e90', stripe: '#c02a22', stripe2: '#1c3a7a', gauge: 0.5, doors: 'open' }), n(5));
      return { list, speed: 11, gap: 0.7 };
    case 'alaska':
      add('engine', () => diesel({ colour: '#1a3a6a', second: '#e8b820' }), 2);
      add('coach', () => coach({ length: 24, colour: '#1c3f74', roof: '#1c3f74', stripe: '#e8b820', stripe2: '#e8b820', dome: true, win: { y0: 2.1, y1: 3.1, pitch: 1.7, width: 1.4 } }), n(6));
      return { list, speed: 12, gap: 0.7 };
    case 'tram-yellow': add('car', () => tram(style, 0)); return { list, speed: 5, gap: 1, tram: true };
    case 'tram-hk': list.push(['tram-hk|a', () => tram(style, 1)]); return { list, speed: 5, gap: 1, tram: true };
    case 'tram-melbourne': add('car', () => tram(style, 0)); return { list, speed: 7, gap: 1, tram: true };
    case 'tram':
      list.push(['tram|0', () => tram('tram', 0)], ['tram|1', () => tram('tram', 1)], ['tram|2', () => tram('tram', 2)]);
      list.reverse();
      list[0] = ['tram|0', () => tram('tram', 0)]; list[2] = ['tram|2', () => tram('tram', 2)];
      return { list, speed: 8, gap: 0.2, tram: true };
    default:
      list.push(['regional|front', () => emu('#e8e6e0', '#1c6a78', true)]);
      add('mid', () => emu('#e8e6e0', '#1c6a78', false), n(4) - 2);
      list.push(['regional|back', () => emu('#e8e6e0', '#1c6a78', true), true]);
      return { list, speed: 22, gap: 0.4 };
  }
}

const vehicle = (key, make) => memo(shapes, key, () => {
  const v = make();
  return { ...v, paint: finish(v.paint), glass: finish(v.glass) };
});

/* ================================ track ================================ */
// ballast, sleepers and rails along a line given as point(s) -> [x, y, z]
export function track(f, from, to, point, { gauge = 0.72, tram = false } = {}) {
  const kit = f.kit;
  const n = Math.max(2, Math.ceil((to - from) / 5));
  const frames = [];
  for (let i = 0; i <= n; i++) {
    const s = from + ((to - from) * i) / n;
    const p = point(s), q = point(s + 1);
    const along = V(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
    frames.push({ p: V(...p), side: V(-along.z, 0, along.x).normalize(), ground: p[3] ?? p[1] - 0.8 });
  }
  const at = (fr, x, y) => fr.p.clone().addScaledVector(fr.side, x).add(V(0, y, 0));
  const b = new kit.Builder();
  for (let i = 0; i < n; i++) {
    const a = frames[i], c = frames[i + 1];
    const strip = (x0, y0, x1, y1, mat) => b.quad(at(a, x0, y0), at(a, x1, y1), at(c, x1, y1), at(c, x0, y0), mat, { double: true });
    if (!tram) {
      const foot = (fr) => Math.min(-0.45, fr.ground - fr.p.y - 0.2);
      strip(-1.6, -0.25, 1.6, -0.25, 'rubble#8a8076');
      for (const s of [-1, 1]) {
        b.quad(at(a, s * 1.6, -0.25), at(a, s * (1.6 - foot(a) * 1.3), foot(a)), at(c, s * (1.6 - foot(c) * 1.3), foot(c)), at(c, s * 1.6, -0.25), 'rubble#7a7268', { double: true });
      }
    } else strip(-1.5, -0.1, 1.5, -0.1, 'paving#8a8782');
    for (const s of [-1, 1]) {
      const x = s * gauge;
      strip(x - 0.04, 0.0, x + 0.04, 0.0, 'metal#8c8a86');
      b.quad(at(a, x - 0.035, -0.13), at(c, x - 0.035, -0.13), at(c, x - 0.035, 0), at(a, x - 0.035, 0), 'metal#4a3a30', { double: true });
      b.quad(at(a, x + 0.035, -0.13), at(c, x + 0.035, -0.13), at(c, x + 0.035, 0), at(a, x + 0.035, 0), 'metal#4a3a30', { double: true });
    }
  }
  const [geo, mat] = b.part(kit);
  f.own(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  f.group.add(mesh);
  if (!tram) {
    const count = Math.floor((to - from) / 0.68);
    const sleepers = new THREE.InstancedMesh(memo(shapes, 'sleeper', () => new THREE.BoxGeometry(2.5, 0.14, 0.26)), memo(materials, 'sleeper', () => new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.95 })), count);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const s = from + i * 0.68, p = point(s), q = point(s + 0.5);
      o.position.set(p[0], p[1] - 0.2, p[2]);
      o.rotation.set(0, Math.atan2(q[0] - p[0], q[2] - p[2]), 0);
      o.updateMatrix();
      sleepers.setMatrixAt(i, o.matrix);
    }
    sleepers.receiveShadow = true;
    sleepers.frustumCulled = false;
    f.group.add(sleepers);
    f.own(sleepers);
  }
}

// the vehicles of a train, instanced by type; returns place(headDistance, point, dir)
export function makeTrain(f, style, cars) {
  const { list, speed, gap, tram: isTram } = consist(style, cars);
  const paint = memo(materials, 'paint', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.18, side: THREE.DoubleSide }));
  const glass = memo(materials, 'glass', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, emissive: '#ffcf8a', emissiveIntensity: 0 }));
  const types = new Map();
  let offset = 0;
  const units = list.map(([key, make, reversed]) => {
    const shape = vehicle(key, make);
    const slot = types.get(key) || { shape, n: 0 };
    types.set(key, slot);
    const unit = { key, i: slot.n++, mid: offset + shape.length / 2, reversed };
    offset += shape.length + gap;
    return unit;
  });
  const length = offset;
  for (const [, t] of types) {
    t.meshes = [[t.shape.paint, paint], [t.shape.glass, glass]].filter(([g]) => g).map(([g, m]) => {
      const mesh = new THREE.InstancedMesh(g, m, t.n);
      mesh.frustumCulled = false;
      mesh.castShadow = m === paint;
      f.group.add(mesh);
      f.own(mesh);
      return mesh;
    });
  }
  const steam = [...types.values()].find((t) => t.shape.drivers);
  let wheels = null, smoke = null;
  if (steam) {
    const d = steam.shape.drivers;
    const geo = memo(shapes, 'driver', () => {
      const k = kit_();
      k.cyl(d.r, 0.13, 0, 0, 0, '#16171a', 'x', 24);
      k.cyl(d.r * 0.86, 0.15, 0, 0, 0, '#7a1a14', 'x', 24);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; k.paint.push(P(new THREE.BoxGeometry(0.17, d.r * 1.66, 0.07).rotateX(a), '#1c1e22')); }
      k.cyl(0.16, 0.22, 0, 0, 0, '#b8b8bc', 'x');
      k.cyl(0.07, 0.26, 0, d.r * 0.45, 0, '#c8cacc', 'x', 8);
      return finish(k.paint);
    });
    wheels = new THREE.InstancedMesh(geo, paint, d.z.length * 2);
    wheels.frustumCulled = false;
    f.group.add(wheels);
    f.own(wheels);
    const rods = [];
    for (const s of [-1, 1]) {
      const rod = new THREE.Mesh(memo(shapes, 'rod', () => new THREE.BoxGeometry(0.07, 0.12, d.z[2] - d.z[0] + 0.3)), memo(materials, 'rod', () => new THREE.MeshStandardMaterial({ color: '#c8cacc', metalness: 0.9, roughness: 0.3 })));
      f.group.add(rod);
      rods.push(rod);
    }
    wheels.userData.rods = rods;
    smoke = particles({ count: 130, vel: [0, 3.4, 0], spread: [0.7, 0.9, 0.7], wind: [0.25, 0.04, 0], drag: 0.55, life: 8, size: [0.9, 8], opacity: 0.55 });
    f.group.add(smoke.mesh);
    f.own(smoke);
  }
  const o = new THREE.Object3D();
  o.rotation.order = 'YXZ';
  return {
    length, speed, isTram,
    // head: distance along the line of the front of the train; dir: +1 runs towards growing s
    place(head, point, dir, { t = 0, night = 0, air } = {}) {
      glass.emissiveIntensity = smooth(0.15, 0.6, night) * 0.9;
      for (const u of units) {
        const s = head - dir * u.mid;
        const a = point(s + 4), b = point(s - 4);
        o.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        const yaw = Math.atan2(a[0] - b[0], a[2] - b[2]) + (dir < 0 ? Math.PI : 0) + (u.reversed ? Math.PI : 0);
        o.rotation.set(0, yaw, 0);
        o.updateMatrix();
        const type = types.get(u.key);
        for (const m of type.meshes) { m.setMatrixAt(u.i, o.matrix); m.instanceMatrix.needsUpdate = true; }
        if (type === steam && wheels) {
          const d = steam.shape.drivers, spin = (s / d.r) * 1;
          const base = o.matrix.clone();
          let k = 0;
          for (const side of [-1, 1]) {
            for (const z of d.z) {
              const m = new THREE.Matrix4().makeRotationX(spin).setPosition(side * d.x, d.r, z);
              wheels.setMatrixAt(k++, m.premultiply(base));
            }
            const rod = wheels.userData.rods[side < 0 ? 0 : 1];
            rod.position.set(side * (d.x + 0.2), d.r + Math.cos(spin) * d.r * 0.45, d.z[1] + Math.sin(spin) * d.r * 0.45).applyMatrix4(base);
            rod.rotation.set(0, yaw, 0);
          }
          wheels.instanceMatrix.needsUpdate = true;
          const chimney = V(...steam.shape.chimney).applyMatrix4(base);
          smoke.at(chimney.x, chimney.y, chimney.z);
          smoke.uniforms.uTrail.value.set(Math.sin(yaw) * speed, 0, Math.cos(yaw) * speed);
          smoke.set(t);
          if (air) smoke.uniforms.uColour.value.copy(air).multiplyScalar(0.8);
        }
      }
    },
  };
}

/* ================================ a bridge over the road ================================ */
// a stone or steel deck carrying the line across, high enough for anything on the road
function railBridge(f, s, height, reach, steel) {
  const kit = f.kit;
  const y = f.roadY(s) + height, X = f.roadX(s), Z = -(s - f.zero);
  const b = new kit.Builder();
  const half = f.half + 3.2;
  const deck = steel ? 'metal#3c4a44' : 'stone#9a8a74', pier = steel ? 'concrete#b0aca2' : 'stone#8a7a66';
  b.box(X - reach, y - (steel ? 0.55 : 0.9), Z - 2.4, X + reach, y - 0.3, Z + 2.4, deck, { bottom: true });
  for (const k of [-1, 1]) {
    b.box(X - reach, y - (steel ? 1.5 : 0.95), Z + k * 2.25 - 0.18, X + reach, y + (steel ? 0.55 : 0.75), Z + k * 2.25 + 0.18, deck, { bottom: true });
    if (steel) for (let x = -reach; x <= reach; x += 2.6) b.box(X + x, y - 1.5, Z + k * 2.45 - 0.05, X + x + 0.18, y + 0.55, Z + k * 2.45 + 0.05, 'metal#2e3a36');
  }
  for (let x = half; x <= reach; x += 16) {
    for (const k of [-1, 1]) {
      const px = X + k * x;
      const foot = Math.min(f.groundY(s, k * x), f.level) - 1;
      b.box(px - 1.0, foot, Z - 2.1, px + 1.0, y - 0.9, Z + 2.1, pier);
      b.box(px - 1.25, y - 1.55, Z - 2.35, px + 1.25, y - 0.95, Z + 2.35, pier, { bottom: true });
    }
  }
  const [geo, mat] = b.part(kit);
  f.own(geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  f.group.add(mesh);
  return y;
}

/* ================================ the set piece ================================ */
registerWonder('train', {
  lead: 900, trail: 320,
  create(f, params = {}) {
    const style = params.style || 'regional';
    const crossing = !!params.crossing;
    const train = makeTrain(f, style, params.cars);
    const isTram = train.isTram;
    let point, from, to;
    if (crossing) {
      // across the road: s is here the distance from the road's centre line
      const s0 = f.at, height = 7.2;
      const reach = 130;
      const y = railBridge(f, s0, height, reach, ['us', 'ca', 'in', 'jp', 'vn', 'th', 'au', 'ru', 'cn'].includes(countryOf(f)));
      point = (d) => [f.roadX(s0) + d, y, -(s0 - f.zero), y - 0.9];
      from = -reach - 60; to = reach + 60;
      track(f, -reach, reach, (d) => [f.roadX(s0) + d, y, -(s0 - f.zero), y - 0.1], {});
    } else {
      const side = Math.sign(params.d ?? -1) || 1, dist = Math.abs(params.d ?? (isTram ? f.half + 6 : 22));
      const d = side * Math.max(dist, f.half + (isTram ? 3.5 : 6));
      const length = params.length ?? Math.max(420, f.span || 0);
      from = f.at - 140; to = f.at + length + 140;
      // the line keeps a gentle gradient, riding on an embankment over dips and water
      const heights = [];
      const step = 20;
      for (let s = from - 40; s <= to + 40; s += step) heights.push(Math.max(f.groundY(s, d) + (isTram ? 0.12 : 0.55), f.level + 1.1, isTram ? f.roadY(s) + 0.1 : -1e9));
      const smoothed = heights.map((_, i) => Math.max(heights[i], (heights[Math.max(0, i - 2)] + heights[Math.max(0, i - 1)] + heights[i] + heights[Math.min(heights.length - 1, i + 1)] + heights[Math.min(heights.length - 1, i + 2)]) / 5));
      const lineY = (s) => {
        const k = clamp01((s - (from - 40)) / (to - from + 80)) * ((to - from + 80) / step);
        const i = Math.min(smoothed.length - 2, Math.floor(k));
        return lerp(smoothed[i], smoothed[i + 1], clamp01(k - i));
      };
      point = (s) => [f.roadX(s) + d, lineY(s), -(s - f.zero), f.groundY(s, d)];
      track(f, from, to, point, { tram: isTram });
    }
    // which way it runs: trams and slow trains go with the driver, expresses come to meet them
    const dir = params.dir ?? (crossing ? (f.rnd() < 0.5 ? 1 : -1) : style === 'bullet' || style === 'freight' || style === 'regional' ? -1 : 1);
    let since = null;
    const update = ({ t = 0, night = 0, ds = 0, s = f.at } = {}) => {
      if (since === null && ds > -300) since = t;
      const el = since === null ? 0 : t - since;
      let head;
      if (crossing) {
        // rolling over the bridge as the driver comes up to it
        const lead = Math.min(train.length * 0.5, 90);
        head = dir * (lead - 10 + (ds + 130) * Math.min(1.2, train.speed / 14));
      } else if (dir > 0) {
        // keeps company with the car, drawing slowly past
        head = s - 30 + el * Math.min(5, train.speed * 0.35) + (since === null ? -120 : 0);
      } else {
        head = f.at + 320 - el * train.speed;
      }
      train.place(head, point, dir, { t, night, air: airColour(f, night) });
    };
    update();
    return { update };
  },
});

/* ================================ cable car ================================ */
function cabinGeometry(colour) {
  const k = kit_();
  k.paint.push(shell([[-1.15, -4.1], [1.15, -4.1], [1.35, -3.0], [1.35, -2.0], [1.0, -1.55], [-1.0, -1.55], [-1.35, -2.0], [-1.35, -3.0]], [[-1.5, 0.85], [-1.2], [1.2], [1.5, 0.85]], (p) => C(p.y > -1.9 || p.y < -3.45 ? colour : '#e8eaec')));
  for (const s of [-1, 1]) k.pane(s * 1.36 - 0.02, -3.3, -1.15, s * 1.36 + 0.02, -2.15, 1.15, '#1c2c3c');
  for (const z of [-1.52, 1.5]) k.pane(-0.85, -3.3, z, 0.85, -2.15, z + 0.04, '#1c2c3c');
  k.box(-0.07, -1.55, -0.07, 0.07, 0.0, 0.07, '#4a4e54');
  k.box(-0.14, -0.08, -0.5, 0.14, 0.12, 0.5, '#2a2c30');
  return { paint: finish(k.paint), glass: finish(k.glass) };
}

registerWonder('cablecar', {
  lead: 1200, trail: 260,
  create(f, params = {}) {
    const side = Math.sign(params.d ?? 1) || 1, dist = Math.abs(params.d ?? 55);
    const kit = f.kit;
    // from a valley station near the road up and away over the hillside
    const ends = [
      { s: f.at - 50, d: side * Math.max(dist * 0.7, f.half + 16), h: 9 },
      { s: f.at + 60, d: side * (dist + 70), h: 42 },
      { s: f.at + 170, d: side * (dist + 180), h: 88 },
      { s: f.at + 300, d: side * (dist + 330), h: 150 },
    ];
    const pts = ends.map((e) => V(f.roadX(e.s) + e.d, Math.max(f.groundY(e.s, e.d), f.level) + e.h, -(e.s - f.zero)));
    for (let i = 1; i < pts.length; i++) pts[i].y = Math.max(pts[i].y, pts[i - 1].y + 22);
    const across = V().subVectors(pts[3], pts[0]);
    const sideways = V(-across.z, 0, across.x).normalize();
    const b = new kit.Builder();
    // the pylons
    pts.forEach((p, i) => {
      const e = ends[i];
      const ground = Math.min(f.groundY(e.s, e.d), p.y - 6);
      if (i === 0 || i === pts.length - 1) {
        // stations: a glazed hall under a swept roof
        const y = p.y - 6.2;
        b.box(p.x - 6, ground - 1, p.z - 5, p.x + 6, y, p.z + 5, 'concrete#b8b4aa');
        b.box(p.x - 6.2, y, p.z - 5.2, p.x + 6.2, y + 0.4, p.z + 5.2, 'concrete#d0ccc0');
        for (let k = -5.6; k <= 5.7; k += 2.24) { b.box(p.x + k - 0.08, y, p.z - 4.8, p.x + k + 0.08, p.y + 1.4, p.z - 4.6, 'metal#5a6068'); b.box(p.x + k - 0.08, y, p.z + 4.6, p.x + k + 0.08, p.y + 1.4, p.z + 4.8, 'metal#5a6068'); }
        b.box(p.x - 6.8, p.y + 1.4, p.z - 5.8, p.x + 6.8, p.y + 1.9, p.z + 5.8, 'metal#7a828a', { bottom: true });
        b.box(p.x - 5.8, y + 0.4, p.z - 4.6, p.x + 5.8, y + 1.5, p.z - 4.5, 'glass#7a98a8');
      } else {
        const top = p.y + 0.8;
        for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.beam(V(p.x + x * 2.6, ground - 1, p.z + z * 2.6), V(p.x + x * 0.8, top, p.z + z * 0.8), 0.34, 'metal#9aa0a4');
        for (let y = ground + 4; y < top - 3; y += 6) {
          const r = lerp(2.6, 0.8, (y - ground + 1) / (top - ground + 1)), r2 = lerp(2.6, 0.8, (y + 6 - ground + 1) / (top - ground + 1));
          const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
          for (let k = 0; k < 4; k++) { const [x, z] = c[k], [u, w] = c[(k + 1) % 4]; b.beam(V(p.x + x * r, y, p.z + z * r), V(p.x + u * r, y, p.z + w * r), 0.14, 'metal#9aa0a4'); b.beam(V(p.x + x * r, y, p.z + z * r), V(p.x + u * r2, y + 6, p.z + w * r2), 0.1, 'metal#9aa0a4'); }
        }
        b.beam(p.clone().addScaledVector(sideways, -5).add(V(0, 0.5, 0)), p.clone().addScaledVector(sideways, 5).add(V(0, 0.5, 0)), 0.6, 'metal#c8a828');
      }
    });
    // two cables, each sagging between supports
    const at = (track, u) => {
      const k = Math.min(2.999, u * 3), i = Math.floor(k), t = k - i;
      const p = pts[i].clone().lerp(pts[i + 1], t);
      p.y -= 4 * t * (1 - t) * 4.5;
      return p.addScaledVector(sideways, track * 4.2);
    };
    for (const line of [-1, 1]) {
      let prev = at(line, 0);
      for (let k = 1; k <= 60; k++) { const next = at(line, k / 60); b.beam(prev, next, 0.11, 'metal#2a2c30'); prev = next; }
    }
    const [geo, mat] = b.part(kit);
    f.own(geo);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    f.group.add(mesh);
    const colours = { sg: '#c82a22', hk: '#c82a22', vn: '#d8a020', ch: '#c81e1a', br: '#d8b418', bo: '#e05a18', co: '#1a8a5a' };
    const cabin = memo(shapes, `cabin|${colours[countryOf(f)] || '#c02a24'}`, () => cabinGeometry(colours[countryOf(f)] || '#c02a24'));
    const paint = memo(materials, 'paint', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.18, side: THREE.DoubleSide }));
    const glass = memo(materials, 'glass', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.6, emissive: '#ffcf8a', emissiveIntensity: 0 }));
    const count = Math.max(2, Math.round(params.count ?? 12));
    const meshes = [[cabin.paint, paint], [cabin.glass, glass]].map(([g, m]) => {
      const im = new THREE.InstancedMesh(g, m, count);
      im.frustumCulled = false;
      im.castShadow = m === paint;
      f.group.add(im);
      f.own(im);
      return im;
    });
    const total = pts[0].distanceTo(pts[1]) + pts[1].distanceTo(pts[2]) + pts[2].distanceTo(pts[3]);
    const o = new THREE.Object3D();
    const yaw = Math.atan2(across.x, across.z);
    const update = ({ t = 0, night = 0 } = {}) => {
      glass.emissiveIntensity = smooth(0.15, 0.6, night) * 0.9;
      for (let i = 0; i < count; i++) {
        const line = i % 2 ? 1 : -1;
        const u = (((Math.floor(i / 2) / Math.ceil(count / 2) + (line * t * 4.5) / total) % 1) + 1) % 1;
        const p = at(line, 0.02 + u * 0.96);
        o.position.copy(p);
        o.rotation.set(0, yaw, Math.sin(t * 1.2 + i * 2) * 0.025);
        o.updateMatrix();
        for (const m of meshes) m.setMatrixAt(i, o.matrix);
      }
      for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    };
    update();
    return { update };
  },
});
