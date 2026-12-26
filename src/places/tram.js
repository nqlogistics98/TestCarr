// The little coast train of the Shonan scene: a single track on a low sea wall between the seaside
// footway and the beach, a two-car set of our own design that runs both ways, halts with a shelter,
// and overhead wire. host.js drives it; world.js keeps its beach furniture out of the corridor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { roadX, roadY, groundY } from '../road.js';
import { weatherize } from '../weather.js';
import { place, region } from '../regions.js';

const TRACK = -15; // middle of the track, metres from the middle of the road (the sea side)
export const hasTram = () => !place.custom && region().id === 'japan' && place.scene === 0;
export const inTramCorridor = (s, d) => d < -12.9 && d > -20.4;

const LEN = 80, BED = -0.35, RAIL = BED + 0.18, WIRE = RAIL + 4.32;
const HALT_EVERY = 1500, HALT_AT = 640; // the set stands here for a moment
// metres of line laid ahead of the car and kept behind it: as far as the world itself is built
const AHEAD = 1000, BEHIND = 200;

const UP = new THREE.Vector3(0, 1, 0);
const colour = (c) => new THREE.Color(c);

// ribbons and boxes with a colour of their own, gathered into one mesh
function soup() {
  const p = [], c = [];
  const tri = (a, b, d, col) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(col.r, col.g, col.b); };
  const quad = (a, b, d, e, col) => { tri(a, b, d, col); tri(a, d, e, col); };
  const geometry = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  };
  return { quad, geometry };
}

/* ---------- the permanent way ---------- */
function trackChunk(k, mats) {
  const s0 = k * LEN, group = new THREE.Group();
  group.name = 'tram-track';
  const bed = soup(), steel = soup(), wire = soup();
  const at = (s, d, h) => [roadX(s) + d, roadY(s) + h, -(s - s0)];
  const ribbon = (into, d0, h0, d1, h1, col, step = 4) => {
    for (let s = s0; s < s0 + LEN - 0.01; s += step) {
      const e = s + step;
      // (outer edge first, so that the face looks up and towards the road)
      into.quad(at(s, d0, h0), at(s, d1, h1), at(e, d1, h1), at(e, d0, h0), col);
    }
  };
  // heights of the beach under the sea wall
  const foot = (s, d) => groundY(s, d) - roadY(s) - 0.9;
  const ballast = colour('#8b837a'), shoulder = colour('#756d64'), concrete = colour('#b9b6ad'), stain = colour('#8f8b80'), wet = colour('#5f5c55');
  ribbon(bed, TRACK - 1.25, BED, TRACK + 1.25, BED, ballast);
  ribbon(bed, TRACK + 1.25, BED, TRACK + 1.75, BED - 0.3, shoulder);
  ribbon(bed, TRACK - 1.75, BED - 0.12, TRACK - 1.25, BED, shoulder);
  ribbon(bed, TRACK - 2.15, BED - 0.02, TRACK - 1.75, BED - 0.02, concrete); // the coping
  for (let s = s0; s < s0 + LEN - 0.01; s += 4) {
    const e = s + 4, a = foot(s, TRACK - 2.6), b = foot(e, TRACK - 2.6), u = foot(s, TRACK + 1.9), v = foot(e, TRACK + 1.9);
    const tone = (Math.floor(s / 12) % 3) ? concrete : stain;
    // the sea wall: coping lip, battered face, a dark foot where the spray reaches
    bed.quad(at(e, TRACK - 2.15, BED - 0.02), at(s, TRACK - 2.15, BED - 0.02), at(s, TRACK - 2.15, BED - 0.3), at(e, TRACK - 2.15, BED - 0.3), concrete);
    bed.quad(at(e, TRACK - 2.15, BED - 0.3), at(s, TRACK - 2.15, BED - 0.3), at(s, TRACK - 2.4, a + 0.7), at(e, TRACK - 2.4, b + 0.7), tone);
    bed.quad(at(e, TRACK - 2.4, b + 0.7), at(s, TRACK - 2.4, a + 0.7), at(s, TRACK - 2.6, a), at(e, TRACK - 2.6, b), wet);
    // the low shoulder towards the road
    bed.quad(at(s, TRACK + 1.75, BED - 0.3), at(s, TRACK + 1.9, u), at(e, TRACK + 1.9, v), at(e, TRACK + 1.75, BED - 0.3), shoulder);
  }
  // sleepers
  const tie = colour('#5a4a3c'), tie2 = colour('#6b5a49');
  for (let s = Math.ceil(s0 / 0.65) * 0.65, n = 0; s < s0 + LEN; s += 0.65, n++) {
    const col = n % 5 ? tie : tie2, h = BED + 0.06, l = TRACK - 1.05, r = TRACK + 1.05;
    bed.quad(at(s, l, h), at(s, r, h), at(s + 0.24, r, h), at(s + 0.24, l, h), col);
    bed.quad(at(s, l, BED), at(s, r, BED), at(s, r, h), at(s, l, h), col);
  }
  // rails: a bright running surface on rusty sides
  const rust = colour('#6a4a38'), polish = colour('#c9c6c2');
  for (const g of [-0.535, 0.535]) {
    ribbon(steel, TRACK + g - 0.04, RAIL, TRACK + g + 0.04, RAIL, polish);
    ribbon(steel, TRACK + g + 0.04, RAIL, TRACK + g + 0.055, BED + 0.06, rust);
    for (let s = s0; s < s0 + LEN - 0.01; s += 4) steel.quad(at(s + 4, TRACK + g - 0.04, RAIL), at(s + 4, TRACK + g - 0.055, BED + 0.06), at(s, TRACK + g - 0.055, BED + 0.06), at(s, TRACK + g - 0.04, RAIL), rust);
  }
  // poles on the sea wall, bracket arms, contact wire and the sagging carrier above it
  const black = colour('#34353a');
  const strip = (a, b, w, col, into = wire) => { // two crossed ribbons, seen from any side
    for (const o of [[w, 0, 0], [0, w, 0]]) into.quad([a[0] - o[0], a[1] - o[1], a[2]], [a[0] + o[0], a[1] + o[1], a[2]], [b[0] + o[0], b[1] + o[1], b[2]], [b[0] - o[0], b[1] - o[1], b[2]], col);
  };
  for (let s = s0; s < s0 + LEN - 0.01; s += 4) {
    const sag = (q) => WIRE + 0.18 + 0.5 * Math.pow(((q % 32) / 32) * 2 - 1, 2);
    strip(at(s, TRACK, WIRE), at(s + 4, TRACK, WIRE), 0.012, black);
    strip(at(s, TRACK, sag(s)), at(s + 4, TRACK, sag(s + 4)), 0.009, black);
    strip(at(s + 2, TRACK, WIRE), at(s + 2, TRACK, sag(s + 2)), 0.006, black);
  }
  const pole = new THREE.CylinderGeometry(0.09, 0.12, 5.6, 8);
  const poles = [];
  for (let s = Math.ceil(s0 / 32) * 32; s < s0 + LEN; s += 32) {
    const g = pole.clone();
    g.translate(roadX(s) + TRACK - 1.95, roadY(s) + BED + 2.75, -(s - s0));
    poles.push(g);
    strip(at(s, TRACK - 1.95, WIRE + 0.7), at(s, TRACK + 0.25, WIRE + 0.68), 0.03, black);
    strip(at(s, TRACK - 1.95, WIRE - 0.25), at(s, TRACK, WIRE - 0.02), 0.022, black);
  }
  pole.dispose();
  const add = (geometry, material, cast = false) => {
    const m = new THREE.Mesh(geometry, material);
    m.receiveShadow = true;
    m.castShadow = cast;
    group.add(m);
    return m;
  };
  add(bed.geometry(), mats.bed);
  add(steel.geometry(), mats.rail);
  add(wire.geometry(), mats.wire);
  if (poles.length) { add(mergeGeometries(poles), mats.pole, true); poles.forEach((g) => g.dispose()); }
  // a halt: low platform on the sea side, shelter, bench and name board
  for (let s = Math.ceil((s0 - HALT_AT) / HALT_EVERY) * HALT_EVERY + HALT_AT; s < s0 + LEN; s += HALT_EVERY) group.add(halt(s, s0, mats));
  return group;
}

function halt(s, s0, mats) {
  const g = new THREE.Group();
  const yaw = Math.atan(-(roadX(s + 8) - roadX(s - 8)) / 16);
  g.position.set(roadX(s) + TRACK - 3.05, roadY(s), -(s - s0));
  g.rotation.y = yaw;
  const box = (w, h, d, x, y, z, m) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    b.castShadow = b.receiveShadow = true;
    g.add(b);
    return b;
  };
  box(1.9, 0.28, 24, 0, BED + 0.42, 0, mats.slab); // platform
  box(0.18, 0.03, 24, 0.86, BED + 0.575, 0, mats.line); // the yellow line
  for (let z = -10; z <= 10; z += 5) box(1.7, 2.6, 0.35, 0, BED - 1, z, mats.slab); // its piers
  for (const z of [-3.2, 3.2]) for (const x of [-0.8, 0.45]) box(0.09, 2.5, 0.09, x, BED + 1.8, z, mats.timber);
  box(2.1, 0.09, 7.4, -0.15, BED + 3.1, 0, mats.roof);
  box(0.06, 1.0, 6.4, -0.82, BED + 1.55, 0, mats.timber); // back screen
  box(0.45, 0.07, 3.4, -0.55, BED + 1.02, 0, mats.timber); // bench
  for (let z = -11; z <= 11; z += 2.2) box(0.06, 1.05, 0.06, -0.92, BED + 1.08, z, mats.pole);
  box(0.05, 0.05, 22.2, -0.92, BED + 1.6, 0, mats.pole);
  for (const z of [-7.6, 7.6]) {
    box(0.08, 2.0, 0.08, -0.6, BED + 1.55, z - 0.7, mats.pole);
    box(0.08, 2.0, 0.08, -0.6, BED + 1.55, z + 0.7, mats.pole);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.62), mats.name);
    board.position.set(-0.54, BED + 2.3, z);
    board.rotation.y = Math.PI / 2;
    g.add(board);
  }
  return g;
}

/* ---------- the train ---------- */
function canvas(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// what shows through the side windows: the far windows, hand straps, seat backs, a few riders
const interior = () => canvas(1024, 96, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#8aa0ae');
  sky.addColorStop(0.55, '#4c5a62');
  sky.addColorStop(1, '#2a2a2a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  let n = 7;
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#3a3430';
  g.fillRect(0, 70, w, 26);
  for (let x = 8; x < w; x += 46) { g.fillStyle = '#2f5a52'; g.fillRect(x, 58, 34, 20); }
  g.fillStyle = '#d8d4c8';
  for (let x = 20; x < w; x += 34) { g.fillRect(x, 6, 2, 17); g.beginPath(); g.arc(x + 1, 27, 5, 0, 7); g.lineWidth = 2; g.strokeStyle = '#d8d4c8'; g.stroke(); }
  for (let i = 0; i < 9; i++) {
    const x = 40 + r() * (w - 80), y = 44 + r() * 12;
    g.fillStyle = ['#1c1c22', '#2a2420', '#23303c', '#3c2a2a'][(r() * 4) | 0];
    g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill();
    g.beginPath(); g.ellipse(x, y + 26, 17, 19, 0, Math.PI, 0); g.fill();
    g.fillRect(x - 17, y + 25, 34, 30);
  }
  // window frames and a band of sky on the glass
  for (let x = 0; x <= w; x += w / 9) { g.fillStyle = '#e9e3d2'; g.fillRect(x - 5, 0, 10, h); g.fillStyle = '#1d1f22'; g.fillRect(x - 1, 0, 2, h); }
  g.fillStyle = 'rgba(215,232,246,.20)';
  for (let x = 30; x < w; x += 170) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, 0); g.lineTo(x + 74, 0); g.lineTo(x + 34, h); g.fill(); }
});

const board = (text, sub, bg, fg) => canvas(256, 96, (g, w, h) => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 46px "Noto Sans CJK JP", "Hiragino Sans", sans-serif';
  g.fillText(text, w / 2, h * (sub ? 0.4 : 0.52));
  if (sub) {
    g.font = '600 20px sans-serif';
    g.fillText(sub, w / 2, h * 0.8);
  }
});

function carSet(mats) {
  const W = 2.42, L = 11.4;
  const plan = (w, l, r) => {
    const s = new THREE.Shape(), x = w / 2, y = l / 2;
    s.moveTo(-x + r, -y);
    s.lineTo(x - r, -y);
    s.quadraticCurveTo(x, -y, x, -y + r);
    s.lineTo(x, y - r);
    s.quadraticCurveTo(x, y, x - r, y);
    s.lineTo(-x + r, y);
    s.quadraticCurveTo(-x, y, -x, y - r);
    s.lineTo(-x, -y + r);
    s.quadraticCurveTo(-x, -y, -x + r, -y);
    return s;
  };
  const make = (nose) => { // nose: -1 the front of this car looks forward, 1 backward
    const car = new THREE.Group(), lists = new Map();
    const put = (material, geometry, col) => {
      const g = geometry.index ? geometry.toNonIndexed() : geometry;
      g.deleteAttribute('uv');
      const n = g.attributes.position.count, c = new Float32Array(n * 3), k = colour(col || '#ffffff');
      for (let i = 0; i < n; i++) c.set([k.r, k.g, k.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      g.clearGroups();
      (lists.get(material) || lists.set(material, []).get(material)).push(g);
    };
    const slab = (y0, y1, w, l, col, material = mats.paint, r = 0.6) => {
      const g = new THREE.ExtrudeGeometry(plan(w, l, r), { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 });
      g.rotateX(-Math.PI / 2);
      g.translate(0, y0, 0);
      put(material, g, col);
    };
    const box = (w, h, d, x, y, z, col, material = mats.paint) => put(material, new THREE.BoxGeometry(w, h, d).translate(x, y, z), col);
    const red = '#b9452f', ivory = '#efe6d0', navy = '#1f3552', dark = '#26272b', steel = '#83878c';
    slab(0.66, 0.74, W - 0.05, L - 0.05, dark);
    slab(0.74, 1.72, W, L, red);
    slab(1.72, 1.86, W + 0.02, L + 0.02, navy);
    slab(1.86, 1.96, W, L, ivory);
    slab(1.96, 2.78, W - 0.08, L - 0.08, '#1a232b', mats.glass);
    slab(2.78, 3.1, W, L, ivory);
    // roof: a shallow arch run the length of the car
    const arch = new THREE.Shape();
    arch.moveTo(-1.17, 0);
    arch.bezierCurveTo(-1.1, 0.34, -0.6, 0.44, 0, 0.44);
    arch.bezierCurveTo(0.6, 0.44, 1.1, 0.34, 1.17, 0);
    put(mats.paint, new THREE.ExtrudeGeometry(arch, { depth: L - 0.9, bevelEnabled: true, bevelThickness: 0.28, bevelSize: 0.02, bevelSegments: 3, curveSegments: 10 }).translate(0, 3.08, -(L - 0.9) / 2), '#8d9598');
    for (const z of [-2.2, 1.6]) box(1.3, 0.22, 1.7, 0, 3.6, z, '#a7adb0');
    // side windows with what is inside them, pillars, two doors a side
    for (const side of [-1, 1]) {
      const pane = new THREE.PlaneGeometry(L - 1.3, 0.78);
      pane.rotateY(side * Math.PI / 2);
      pane.translate(side * (W / 2 - 0.028), 2.37, 0);
      const m = new THREE.Mesh(pane, mats.inside);
      car.add(m);
      for (const z of [-L / 2 + 0.72, L / 2 - 0.72]) box(0.07, 0.86, 0.16, side * (W / 2 - 0.02), 2.37, z, ivory);
      for (const z of [-2.75, 2.75]) {
        box(0.04, 1.98, 1.36, side * (W / 2 + 0.004), 1.74, z, '#a83a27');
        for (const dz of [-0.32, 0.32]) box(0.02, 0.9, 0.5, side * (W / 2 + 0.028), 2.2, z + dz, '#1a232b', mats.glass);
        box(0.022, 1.96, 0.035, side * (W / 2 + 0.028), 1.74, z, dark);
        box(0.3, 0.07, 1.5, side * (W / 2 - 0.08), 0.68, z, steel); // the step
      }
      box(0.03, 0.09, L - 1.4, side * (W / 2 + 0.01), 0.98, 0, ivory);
    }
    // the two ends: windscreen pillars; the outer end has its board and lamps
    for (const end of [-1, 1]) for (const x of [-0.42, 0.42]) box(0.08, 0.84, 0.05, x, 2.37, end * (L / 2 - 0.03), ivory);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.3), mats.sign);
    sign.position.set(0, 2.93, nose * (L / 2 + 0.006));
    if (nose < 0) sign.rotation.y = Math.PI;
    car.add(sign);
    for (const x of [-0.72, 0.72]) {
      const lamp = new THREE.Mesh(new THREE.CircleGeometry(0.11, 14), nose < 0 ? mats.head : mats.tail);
      lamp.position.set(x, 1.3, nose * (L / 2 + 0.012));
      if (nose < 0) lamp.rotation.y = Math.PI;
      car.add(lamp);
      box(0.3, 0.3, 0.04, x, 1.3, nose * (L / 2 - 0.012), dark);
    }
    box(1.9, 0.16, 0.2, 0, 0.66, nose * (L / 2 - 0.1), dark);
    // under the floor: equipment boxes, two bogies
    box(1.7, 0.34, 3.4, 0, 0.46, 0, dark);
    for (const z of [-3.7, 3.7]) {
      box(1.6, 0.16, 2.1, 0, 0.42, z, '#35373c');
      for (const dz of [-0.68, 0.68]) for (const x of [-0.535, 0.535]) put(mats.paint, new THREE.CylinderGeometry(0.31, 0.31, 0.11, 16).rotateZ(Math.PI / 2).translate(x, 0.31, z + dz), '#3d3a38');
    }
    if (nose < 0) { // pantograph, up to the wire
      const arm = (z0, y0, z1, y1) => {
        const len = Math.hypot(z1 - z0, y1 - y0);
        put(mats.paint, new THREE.BoxGeometry(0.05, 0.05, len).rotateX(-Math.atan2(y1 - y0, z1 - z0)).translate(0, (y0 + y1) / 2, (z0 + z1) / 2), dark);
      };
      arm(2.6, 3.56, 3.45, 3.94);
      arm(3.45, 3.94, 2.75, 4.3);
      box(1.4, 0.04, 0.12, 0, 4.3, 2.75, dark);
    } else box(1.7, 1.9, 0.5, 0, 1.75, -L / 2 - 0.12, dark); // gangway to the other car
    for (const [material, list] of lists) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      list.forEach((g) => g.dispose());
      mesh.castShadow = mesh.receiveShadow = true;
      car.add(mesh);
    }
    return car;
  };
  const set = [make(-1), make(1)];
  return { cars: set, spacing: L + 0.45 };
}

function materials() {
  const std = (o) => { const m = new THREE.MeshStandardMaterial(o); weatherize(m); return m; };
  const inside = interior();
  const textures = [inside, board('海辺線', 'UMIBE LINE', '#10161f', '#ffe9b8'), board('潮見台', 'Shiomidai', '#f4f1e6', '#1f3552')];
  const all = {
    bed: std({ vertexColors: true, roughness: 0.96, side: THREE.DoubleSide }),
    rail: std({ vertexColors: true, roughness: 0.38, metalness: 0.75, side: THREE.DoubleSide }),
    wire: std({ vertexColors: true, roughness: 0.6, metalness: 0.5, side: THREE.DoubleSide }),
    pole: std({ color: '#6f7478', roughness: 0.55, metalness: 0.6 }),
    slab: std({ color: '#b4b0a6', roughness: 0.93 }),
    line: std({ color: '#e0b21c', roughness: 0.8 }),
    timber: std({ color: '#6a4b33', roughness: 0.85 }),
    roof: std({ color: '#3f5663', roughness: 0.55, metalness: 0.3 }),
    paint: std({ vertexColors: true, roughness: 0.34, metalness: 0.15 }),
    glass: std({ vertexColors: true, roughness: 0.06, metalness: 0.65 }),
    inside: new THREE.MeshStandardMaterial({ map: inside, emissiveMap: inside, emissive: '#ffd9a0', emissiveIntensity: 0, roughness: 0.12, metalness: 0.25 }),
    sign: new THREE.MeshStandardMaterial({ map: textures[1], emissiveMap: textures[1], emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.3 }),
    name: new THREE.MeshStandardMaterial({ map: textures[2], roughness: 0.6 }),
    head: new THREE.MeshStandardMaterial({ color: '#f4f0e2', emissive: '#fff1cc', emissiveIntensity: 0.3 }),
    tail: new THREE.MeshStandardMaterial({ color: '#8a1c14', emissive: '#ff2a18', emissiveIntensity: 0.25 }),
  };
  return { all, textures };
}

export function createTram(scene) {
  let made = null; // built on the first visit and kept
  const chunks = new Map();
  const train = new THREE.Group();
  train.name = 'tram';
  let at = null, dir = 1, wait = 0, halted = -1, last = null;
  const frustum = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere();
  // is any car of the set in the picture? (positions and camera are both those of the frame last drawn)
  const inSight = (camera) => {
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const far = scene.fog?.far ?? AHEAD;
    return train.children.some((car) => {
      ball.center.copy(car.position).y += 2;
      ball.radius = 14;
      return ball.center.distanceTo(camera.position) < far && frustum.intersectsSphere(ball);
    });
  };

  const drop = (k, group) => {
    scene.remove(group);
    group.traverse((o) => o.geometry?.dispose());
    chunks.delete(k);
  };
  return {
    clear() {
      for (const [k, g] of chunks) drop(k, g);
      scene.remove(train);
      at = null;
    },
    update({ s, origin, dt = 0, night = 0, camera }) {
      if (!made) {
        made = materials();
        const { cars, spacing } = carSet(made.all);
        train.add(...cars);
        train.userData.spacing = spacing;
      }
      const m = made.all;
      // lay the line ahead, a chunk a frame
      const first = Math.floor((s - BEHIND) / LEN), end = Math.floor((s + AHEAD) / LEN);
      for (const [k, g] of chunks) if (k < first || k > end) drop(k, g);
      let built = false;
      for (let k = first; k <= end; k++) {
        if (chunks.has(k)) { chunks.get(k).position.z = -(k * LEN - origin); continue; }
        if (built && at !== null) continue;
        const g = trackChunk(k, m);
        g.position.z = -(k * LEN - origin);
        chunks.set(k, g);
        scene.add(g);
        built = true;
      }
      // the set: it starts just ahead, is overtaken, and comes back the other way
      if (at === null || (last !== null && Math.abs(s - last) > 200)) { at = s + 62; dir = 1; wait = 0; halted = -1; scene.add(train); }
      last = s;
      if (wait > 0) wait -= dt;
      else {
        const next = at + dir * 9 * dt;
        const n = Math.floor((at - HALT_AT) / HALT_EVERY), h = HALT_AT + (dir > 0 ? n + 1 : n) * HALT_EVERY;
        if (h !== halted && (next - h) * (at - h) <= 0 && at !== h) { at = h; halted = h; wait = 6; } else at = next;
      }
      // Left behind, it comes round again from the far end of the line, running the other way: only once it
      // is out of the picture (or beyond where the world is still drawn), and never set down nearer than that
      // end, where it is a speck in the haze. One that draws away from a slow car turns back out there too.
      const passed = at < s - 70 && (at < s - BEHIND || !camera || !inSight(camera));
      if (passed || (dir > 0 && at > s + AHEAD)) { dir = -dir; at = s + AHEAD; halted = -1; wait = 0; }
      const half = train.userData.spacing / 2;
      train.children.forEach((car, i) => {
        const c = at + dir * (i ? -half : half);
        const x0 = roadX(c - 3.7), x1 = roadX(c + 3.7), y0 = roadY(c - 3.7), y1 = roadY(c + 3.7);
        car.position.set((x0 + x1) / 2 + TRACK, (y0 + y1) / 2 + RAIL, -(c - origin));
        // the cars' own front looks towards -z
        car.rotation.set(Math.atan2(dir * (y1 - y0), 7.4), Math.atan2(-dir * (x1 - x0), dir * 7.4), 0, 'YXZ');
      });
      m.inside.emissiveIntensity = night * 1.3;
      m.sign.emissiveIntensity = 0.3 + night * 0.7;
      m.head.emissiveIntensity = 0.3 + night * 2.5;
      m.tail.emissiveIntensity = 0.25 + night * 1.6;
    },
  };
}
