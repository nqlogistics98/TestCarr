import * as THREE from 'three';
import { MAT, M, place, rbox, tube, linspace } from './everyday-util.js';
import { WHEEL } from './sport-people.js';

// Cabin seen through the glass: floor, door cards, dashboard, wheel, seats, driver, passengers.

// Riders are the shared seated avatars (sport-people.js): we only record where each one sits.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
// shrink a rider a little where the roof is low, so the head stays under it
const fit = (roof, hip) => clamp((roof - hip) / 0.93, 0.82, 1);

function seat(g, mat, x, hipY, hipZ, top, width = 0.48, head = true, lite = false) {
  const back = Math.max(0.3, top - hipY);
  rbox(g, mat, width, 0.14, 0.46, place(x, hipY - 0.08, hipZ - 0.16, -0.08, 0, 0), 0.05, lite ? 1 : 2);
  rbox(g, mat, width, back, 0.13, place(x, hipY - 0.06 + back / 2, hipZ + 0.21, -0.19, 0, 0), 0.055, lite ? 1 : 2);
  for (const s of [-1, 1]) {
    rbox(g, mat, 0.08, back * 0.8, 0.17, place(x + s * (width / 2 - 0.035), hipY - 0.04 + back * 0.42, hipZ + 0.17, -0.19, 0, 0), 0.038, 1);
  }
  if (!head) return;
  const y = hipY - 0.06 + back + 0.115, z = hipZ + 0.21 + back * 0.11;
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

  // driver position, then the steering wheel where the driver's hands are
  const dHip = o.driverZ !== undefined ? Z(o.driverZ) : cowlB + 0.93;
  const roofInside = k.roofY(dHip) - 0.05;
  const hipY = o.hipY ?? Math.max(floorY + 0.15, Math.min(belt - 0.43, roofInside - 0.9));
  const size = fit(roofInside, hipY);
  const wheelZ = dHip + WHEEL.z * size, wheelY = hipY + WHEEL.y * size;
  g.add(new THREE.TorusGeometry(WHEEL.r * size, 0.019, 8, 30), M('#141316', 0.5), place(xd, wheelY, wheelZ, -0.42, 0, 0));
  rbox(g, MAT.dash, 0.1, 0.07, 0.04, place(xd, wheelY - 0.005, wheelZ + 0.002, -0.42, 0, 0), 0.018, 1);
  for (const [ax, ay] of [[-0.11, 0.005], [0.11, 0.005], [0, -0.11]]) {
    rbox(g, MAT.dash, Math.abs(ax) || 0.035, Math.abs(ax) ? 0.028 : Math.abs(ay), 0.016,
      place(xd + ax / 2, wheelY + (ax ? 0 : ay / 2) * 0.91, wheelZ + (ax ? 0 : -ay / 2) * 0.41, -0.42, 0, 0), 0.006, 1);
  }
  tube(g, MAT.dash, [[xd, wheelY - 0.02, wheelZ - 0.02], [xd, belt - 0.14, dz + 0.28]], 0.028, 1, 8, false);

  // front seats, driver and passenger
  const shoulderY = Math.min(belt + 0.1, roofInside - 0.34, hipY + 0.56);
  seat(g, seatMat, xd, hipY, dHip, shoulderY - 0.02);
  seat(g, seatMat, -xd, hipY, dHip, shoulderY - 0.02);
  const seed = o.seed ?? 0;
  const woman = seed % 3 === 1;
  const sit = (pose, x, y, z, scale, lite) => k.people.push({ pose, at: [x, y, z], scale, lite });
  k.people = [];
  sit(woman ? 'f04_drive' : seed % 2 ? 'm01_drive' : 'm06_drive', xd, hipY, dHip, size, false);
  if (o.passenger !== false) sit(woman ? 'm01_ride' : 'f04_ride', -xd, hipY, dHip, size * 0.98, false);

  // further rows: [d, hip height or null, seat count, occupied seat indexes]
  for (const [d, hy, count = 2, riders = [], wide] of o.rows ?? []) {
    const z = Z(d), y = hy ?? hipY, hw = half(z) - 0.05;
    const span = count === 1 ? 0 : (hw * 2 - (wide ?? 0.46)) / (count - 1);
    for (let i = 0; i < count; i++) {
      const x = count === 1 ? -hw + 0.26 : -hw + (wide ?? 0.46) / 2 + span * i;
      const sh = Math.min(shoulderY + (y - hipY), k.roofY(z) - 0.36);
      const far = (o.rows?.length ?? 0) > 2;
      seat(g, o.rearSeatDark ? seatDark : seatMat, x, y, z, sh - 0.02, Math.min(wide ?? 0.46, (hw * 2) / count - 0.01), true, far);
      if (riders.includes(i)) {
        const who = seed + i + Math.round(d * 7);
        sit(who % 2 ? 'm01_ride' : 'f04_ride', x, y, z, fit(k.roofY(z) - 0.05, y) * (0.95 + (who % 3) * 0.02), true);
      }
    }
  }
  // interior mirror
  const hz = k.cuts[0][1] - 0.03, hy = k.roofY(k.cuts[0][1]) - 0.09;
  tube(g, MAT.matte, [[0, hy + 0.09, hz], [0, hy + 0.01, hz]], 0.008, 1, 5, false);
  rbox(g, MAT.matte, 0.22, 0.065, 0.035, place(0, hy, hz), 0.015, 1);
  return { floorY, hipY, shoulderY };
}
