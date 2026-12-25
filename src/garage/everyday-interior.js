import * as THREE from 'three';
import { MAT, M, mix, place, rbox, tube, linspace } from './everyday-util.js';

// Cabin seen through the glass: floor, door cards, dashboard, wheel, seats, driver, passengers.

const SHIRTS = ['#2f4a63', '#7a5648', '#4d5c45', '#c8c2b4', '#6b3140', '#33363c', '#b98a45', '#3d6a6a'];
const HAIR = ['#14100d', '#2a1a10', '#3b2a1c', '#0f0d0c', '#5a3d24', '#6d6a66'];
const SKIN = ['#b57f60', '#c7946f', '#8d5c43', '#d2a580', '#a46e50'];

function ball(g, mat, x, y, z, rx, ry = rx, rz = rx, seg = 14) {
  g.add(new THREE.SphereGeometry(1, seg, Math.max(5, seg - 4)), mat, place(x, y, z, 0, 0, 0, rx, ry, rz));
}
// tapered limb between two points with rounded joints
function limb(g, mat, a, b, ra, rb, seg = 10) {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), dir = vb.clone().sub(va), len = dir.length();
  const geo = new THREE.CylinderGeometry(rb, ra, len, seg, 1, true);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  g.add(geo, mat, new THREE.Matrix4().compose(va.add(vb).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)));
  ball(g, mat, ...a, ra, ra, ra, seg - 2);
  ball(g, mat, ...b, rb, rb, rb, seg - 2);
}

// head and shoulders of a seated person; base = hip point, faces -z
// lite = a passenger further back, seen only through side glass
export function person(g, x, hipY, hipZ, shoulderY, { seed = 0, hands = null, lite = false } = {}) {
  const seg = lite ? 8 : 14;
  const skin = M(SKIN[seed % SKIN.length], 0.62), hair = M(HAIR[(seed * 3 + 1) % HAIR.length], 0.62);
  const shirt = M(SHIRTS[(seed * 5 + 2) % SHIRTS.length], 0.85), trousers = M('#23262e', 0.9);
  const woman = seed % 3 === 1;
  const h = Math.max(0.36, shoulderY - hipY);
  const lean = 0.06;
  // torso
  const profile = [[0.001, -0.02], [0.135, 0], [0.128, h * 0.3], [0.158, h * 0.66], [0.178, h * 0.86], [0.14, h * 0.99], [0.062, h * 1.06], [0.001, h * 1.08]];
  const torso = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), lite ? 10 : 18);
  g.add(torso, shirt, new THREE.Matrix4().makeShear(0, 0, 0, 0, 0, lean / h).premultiply(place(x, hipY, hipZ)).multiply(place(0, 0, 0, 0, 0, 0, 1.08, 1, 0.66)));
  const sz = hipZ + lean * 0.9, sy = hipY + h * 0.86;
  for (const s of [-1, 1]) ball(g, shirt, x + s * 0.165, sy, sz, 0.062, 0.06, 0.066, seg - 2);
  // neck and head
  const ny = hipY + h * 1.04, hy = ny + 0.145, hz = sz - 0.012;
  limb(g, skin, [x, ny - 0.02, sz], [x, ny + 0.075, hz], 0.047, 0.043, lite ? 6 : 10);
  ball(g, skin, x, hy, hz, 0.082, 0.108, 0.096, lite ? 12 : 20);
  ball(g, skin, x, hy - 0.052, hz - 0.028, 0.055, 0.05, 0.062, seg); // jaw
  g.add(new THREE.ConeGeometry(0.014, 0.038, 8), skin, place(x, hy - 0.008, hz - 0.098, -0.55, 0, 0));
  for (const s of lite ? [] : [-1, 1]) {
    ball(g, skin, x + s * 0.082, hy - 0.004, hz + 0.008, 0.012, 0.026, 0.018, 8);
    ball(g, M('#1a1412', 0.25), x + s * 0.029, hy + 0.012, hz - 0.091, 0.009, 0.005, 0.005, 8);
    rbox(g, hair, 0.03, 0.006, 0.008, place(x + s * 0.029, hy + 0.031, hz - 0.091, 0, s * 0.18, 0), 0.002, 1);
  }
  rbox(g, M('#7d4339', 0.5), 0.034, 0.008, 0.008, place(x, hy - 0.047, hz - 0.089), 0.003, 1);
  // hair
  const cap = new THREE.SphereGeometry(1, lite ? 12 : 22, lite ? 7 : 12, 0, Math.PI * 2, 0, Math.PI * 0.53);
  g.add(cap, hair, place(x, hy + 0.014, hz + 0.014, 0.68, 0, 0, 0.09, 0.11, 0.104));
  ball(g, hair, x, hy + 0.078, hz - 0.028, 0.058, 0.032, 0.058, seg - 2); // fringe
  ball(g, hair, x, hy - 0.004, hz + 0.05, 0.078, 0.085, 0.052, seg); // back of the head
  if (woman) {
    ball(g, hair, x, hy - 0.035, hz + 0.052, 0.094, 0.115, 0.062, seg);
    for (const s of [-1, 1]) ball(g, hair, x + s * 0.074, hy - 0.035, hz + 0.022, 0.03, 0.09, 0.05, seg - 4);
  }
  // collar
  g.add(new THREE.TorusGeometry(0.05, 0.012, lite ? 4 : 6, lite ? 8 : 14), shirt, place(x, ny + 0.002, sz - 0.004, Math.PI / 2, 0, 0));
  if (lite) {
    // upper arms only: the rest sits below the window line
    for (const s of [-1, 1]) limb(g, shirt, [x + s * 0.19, sy - 0.012, sz], [x + s * 0.215, sy - 0.24, sz - 0.05], 0.052, 0.04, 6);
    return;
  }
  // thighs
  for (const s of [-1, 1]) limb(g, trousers, [x + s * 0.09, hipY + 0.04, hipZ], [x + s * 0.11, hipY + 0.07, hipZ - 0.38], 0.082, 0.062);
  // arms
  for (const s of [-1, 1]) {
    const shoulder = [x + s * 0.19, sy - 0.012, sz];
    const hand = hands ? [x + s * 0.15, hands[0], hands[1]] : [x + s * 0.07, hipY + 0.13, hipZ - 0.3];
    const elbow = [x + s * 0.235, mix(shoulder[1], hand[1], 0.6) - 0.085, mix(shoulder[2], hand[2], 0.42)];
    limb(g, shirt, shoulder, elbow, 0.052, 0.04);
    limb(g, skin, elbow, hand, 0.036, 0.024);
    ball(g, skin, ...hand, 0.03, 0.028, 0.042, 8);
  }
  // seat belt
  tube(g, MAT.belt, [[x - 0.13, sy + 0.05, sz - 0.05], [x - 0.03, hipY + h * 0.58, hipZ - 0.11], [x + 0.14, hipY + 0.07, hipZ - 0.085]], 0.012, 10, 4, false);
}

function seat(g, mat, x, hipY, hipZ, top, width = 0.48, head = true, lite = false) {
  const back = Math.max(0.3, top - hipY);
  rbox(g, mat, width, 0.14, 0.46, place(x, hipY - 0.08, hipZ - 0.16, -0.08, 0, 0), 0.05, lite ? 1 : 2);
  rbox(g, mat, width, back, 0.13, place(x, hipY - 0.06 + back / 2, hipZ + 0.15, -0.13, 0, 0), 0.055, lite ? 1 : 2);
  for (const s of [-1, 1]) {
    rbox(g, mat, 0.08, back * 0.8, 0.17, place(x + s * (width / 2 - 0.035), hipY - 0.04 + back * 0.42, hipZ + 0.11, -0.13, 0, 0), 0.038, 1);
  }
  if (!head) return;
  const y = hipY - 0.06 + back + 0.115, z = hipZ + 0.15 + back * 0.078;
  for (const s of [-1, 1]) tube(g, MAT.chrome, [[x + s * 0.055, y - 0.14, z - 0.015], [x + s * 0.055, y - 0.05, z]], 0.007, 1, 5, false);
  rbox(g, mat, 0.26, 0.17, 0.1, place(x, y, z + 0.008, -0.08, 0, 0), 0.042, lite ? 1 : 2);
}

// k = shell toolkit, o = interior options from the spec
export function buildInterior(k, o) {
  const { out, Z, top, sill, xBase, cowlB, rearB, S } = k;
  const g = out.trim;
  const lhd = o.rhd ? 1 : -1;
  const seatMat = M(o.seat ?? '#2b2724', 0.55), seatDark = M('#1a1a1d', 0.75);
  const floorY = o.floorY ?? sill(0) + 0.14;
  const zEnd = Math.min(o.floorTo ? Z(o.floorTo) : rearB + 0.3, k.zT - 0.12);
  const zStart = cowlB - 0.12;
  const n = Math.max(2, Math.ceil((zEnd - zStart) / 0.3));
  const at = linspace(zStart, zEnd, n);
  const beltY = (z) => top(z) - 0.035;
  const half = (z) => xBase(z) - 0.035;

  // floor, door cards and sill rail along the windows
  for (let i = 0; i < n; i++) {
    const a = at[i], b = at[i + 1];
    g.poly([[-half(a), floorY, a], [half(a), floorY, a], [half(b), floorY, b], [-half(b), floorY, b]], [0, 1, 0], MAT.interior);
    for (const s of [-1, 1]) {
      g.poly([[s * half(a), floorY, a], [s * half(b), floorY, b], [s * half(b), beltY(b), b], [s * half(a), beltY(a), a]], [-s, 0, 0], MAT.interiorSoft);
      g.poly([[s * half(a), beltY(a), a], [s * half(b), beltY(b), b], [s * xBase(b), top(b) - 0.014, b], [s * xBase(a), top(a) - 0.014, a]], [0, 1, 0], MAT.matte);
    }
  }
  g.poly([[-half(zStart), floorY, zStart], [half(zStart), floorY, zStart], [half(zStart), beltY(zStart), zStart], [-half(zStart), beltY(zStart), zStart]], [0, 0, 1], MAT.interior);
  g.poly([[-half(zEnd), floorY, zEnd], [half(zEnd), floorY, zEnd], [half(zEnd), beltY(zEnd), zEnd], [-half(zEnd), beltY(zEnd), zEnd]], [0, 0, -1], MAT.interior);
  if (o.shelf) {
    const [a, b] = o.shelf.map(Z), y = beltY(a) - 0.02;
    g.poly([[-half(a), y, a], [half(a), y, a], [half(b), y, b], [-half(b), y, b]], [0, 1, 0], MAT.interiorSoft);
  }

  // dashboard: swept section under the windshield
  const belt = top(cowlB + 0.2), w = half(cowlB + 0.2) - 0.01;
  const dz = cowlB - 0.1;
  const section = [[dz - 0.1, belt - 0.02], [dz + 0.16, belt + 0.005], [dz + 0.33, belt - 0.035], [dz + 0.36, belt - 0.1], [dz + 0.3, belt - 0.26], [dz + 0.05, belt - 0.32]];
  for (let i = 0; i < section.length - 1; i++) {
    const [z0, y0] = section[i], [z1, y1] = section[i + 1];
    const nz = -(y1 - y0), ny = z1 - z0, l = Math.hypot(nz, ny) || 1;
    const sg = ny * (i < 2 ? 1 : -1) < 0 && i < 2 ? -1 : 1;
    const nrm = i < 2 ? [0, Math.abs(ny) / l, (nz / l) * sg] : [0, nz > 0 ? -ny / l : ny / l, Math.abs(nz) / l];
    g.poly([[-w, y0, z0], [w, y0, z0], [w, y1, z1], [-w, y1, z1]], nrm, i === 4 ? MAT.interior : MAT.dash);
  }
  const xd = lhd * (o.driverX ?? Math.min(0.38, w * 0.48));
  rbox(g, MAT.dash, 0.34, 0.07, 0.12, place(xd, belt - 0.005, dz + 0.27), 0.028);
  rbox(g, MAT.screen, 0.22, 0.04, 0.008, place(xd, belt - 0.012, dz + 0.335, -0.2, 0, 0), 0.003, 1);
  rbox(g, MAT.gloss, 0.3, 0.17, 0.025, place(0, belt - 0.015, dz + 0.36, -0.16, 0, 0), 0.01, 1);
  rbox(g, MAT.screen, 0.27, 0.14, 0.005, place(0, belt - 0.013, dz + 0.375, -0.16, 0, 0), 0.002, 1);
  rbox(g, MAT.interiorSoft, 0.24, 0.17, 0.55, place(0, floorY + 0.16, dz + 0.62), 0.05, 1);

  // steering wheel and column
  const dHip = o.driverZ !== undefined ? Z(o.driverZ) : cowlB + 0.93;
  const wheelZ = dHip - 0.43, wheelY = belt - 0.075;
  g.add(new THREE.TorusGeometry(0.172, 0.019, 8, 30), M('#141316', 0.5), place(xd, wheelY, wheelZ, -0.42, 0, 0));
  rbox(g, MAT.dash, 0.1, 0.07, 0.04, place(xd, wheelY - 0.005, wheelZ + 0.002, -0.42, 0, 0), 0.018, 1);
  for (const [ax, ay] of [[-0.11, 0.005], [0.11, 0.005], [0, -0.11]]) {
    rbox(g, MAT.dash, Math.abs(ax) || 0.035, Math.abs(ax) ? 0.028 : Math.abs(ay), 0.016,
      place(xd + ax / 2, wheelY + (ax ? 0 : ay / 2) * 0.91, wheelZ + (ax ? 0 : -ay / 2) * 0.41, -0.42, 0, 0), 0.006, 1);
  }
  tube(g, MAT.dash, [[xd, wheelY - 0.02, wheelZ - 0.02], [xd, belt - 0.14, dz + 0.28]], 0.028, 1, 8, false);

  // front seats and driver
  const hipY = o.hipY ?? Math.max(floorY + 0.17, belt - 0.47);
  const roofInside = k.roofY(dHip) - 0.05;
  const shoulderY = Math.min(belt + 0.1, roofInside - 0.34, hipY + 0.56);
  const hands = [wheelY + 0.075, wheelZ + 0.02];
  seat(g, seatMat, xd, hipY, dHip, shoulderY - 0.02);
  seat(g, seatMat, -xd, hipY, dHip, shoulderY - 0.02);
  person(g, xd, hipY, dHip, shoulderY, { seed: o.seed ?? 0, hands });
  if (o.passenger !== false) person(g, -xd, hipY, dHip, shoulderY - 0.035, { seed: (o.seed ?? 0) + 4 });

  // further rows: [d, hip height or null, seat count, occupied seat indexes]
  for (const [d, hy, count = 2, riders = [], wide] of o.rows ?? []) {
    const z = Z(d), y = hy ?? hipY, hw = half(z) - 0.05;
    const span = count === 1 ? 0 : (hw * 2 - (wide ?? 0.46)) / (count - 1);
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? -hw + 0.26 : -hw + (wide ?? 0.46) / 2 + span * i;
      const sh = Math.min(shoulderY + (y - hipY), k.roofY(z) - 0.36);
      const far = (o.rows?.length ?? 0) > 2;
      seat(g, o.rearSeatDark ? seatDark : seatMat, x, y, z, sh - 0.02, Math.min(wide ?? 0.46, (hw * 2) / count - 0.01), true, far);
      if (riders.includes(i)) person(g, x, y, z, sh - 0.02, { seed: (o.seed ?? 0) + 2 + i * 3 + Math.round(d * 7), lite: true });
    }
  }
  // interior mirror
  const hz = k.cuts[0][1] - 0.03, hy = k.roofY(k.cuts[0][1]) - 0.09;
  tube(g, MAT.matte, [[0, hy + 0.09, hz], [0, hy + 0.01, hz]], 0.008, 1, 5, false);
  rbox(g, MAT.matte, 0.22, 0.065, 0.035, place(0, hy, hz), 0.015, 1);
  return { floorY, hipY, shoulderY };
}
