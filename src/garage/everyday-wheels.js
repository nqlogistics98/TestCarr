import * as THREE from 'three';
import { Geo, MAT, M, linspace, place } from './everyday-util.js';

// One wheel assembly: tyre, rim and brake disc in a single geometry (one draw call).
// Axle along x, outer face towards +x.

// surface of revolution around x from [[axial, radius], ...]; the outward side is to the
// left of the direction of travel. Creases sharper than ~35 degrees stay crisp.
export function lathe(geo, mat, profile, seg = 40) {
  const n = profile.length;
  const segN = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = profile[i + 1][0] - profile[i][0], dr = profile[i + 1][1] - profile[i][1], l = Math.hypot(dx, dr) || 1;
    segN.push([-dr / l, dx / l]); // (axial, radial)
  }
  const soft = (a, b) => a[0] * b[0] + a[1] * b[1] > 0.8;
  for (let i = 0; i < n - 1; i++) {
    const ends = [i, i + 1].map((p, e) => {
      const own = segN[i], other = segN[e ? i + 1 : i - 1];
      if (other && soft(own, other)) {
        const x = own[0] + other[0], r = own[1] + other[1], l = Math.hypot(x, r);
        return [x / l, r / l];
      }
      return own;
    });
    const ids = [i, i + 1].map((p, e) => {
      const [x, r] = profile[p], [nx, nr] = ends[e];
      return linspace(0, Math.PI * 2, seg).map((a) => {
        const c = Math.cos(a), s = Math.sin(a);
        return geo.v(x, r * c, r * s, nx, nr * c, nr * s, mat);
      });
    });
    for (let j = 0; j < seg; j++) geo.quad(ids[0][j], ids[0][j + 1], ids[1][j + 1], ids[1][j]);
  }
}

// bevelled spoke drawn as an outline in (tangential, radial) and pressed to "thick"
function spoke(geo, mat, outline, angle, faceX, thick, dish, rOut) {
  const shape = new THREE.Shape(outline.map(([t, r]) => new THREE.Vector2(t, r)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thick, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 1, curveSegments: 4,
  });
  const p = g.attributes.position;
  const c = Math.cos(angle), s = Math.sin(angle);
  for (let i = 0; i < p.count; i++) {
    const t = p.getX(i), r = p.getY(i), e = p.getZ(i);
    const k = r / rOut;
    p.setXYZ(i, e - thick + faceX - dish * (1 - k * k), r * c - t * s, r * s + t * c);
  }
  // the mapping above mirrors the solid, so restore outward winding
  for (let i = 0; i < p.count; i += 3) {
    const a = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)];
    p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
    p.setXYZ(i + 2, ...a);
  }
  g.computeVertexNormals();
  geo.add(g, mat);
}

function tyre(geo, r, rim, w, { offroad = false, seg = 44 } = {}) {
  const h = r - rim, hw = w / 2;
  const sideWall = (s) => {
    const pts = [[hw - 0.03, rim], [hw - 0.006, rim + h * 0.14], [hw + 0.004, rim + h * 0.3], [hw - 0.001, rim + h * 0.34],
      [hw + 0.008, rim + h * 0.5], [hw + 0.006, rim + h * 0.68], [hw - 0.006, r - 0.03], [hw - 0.022, r - 0.009], [hw - 0.042, r]];
    return pts.map(([x, y]) => [x * s, y]);
  };
  const grooves = offroad ? [-0.045, 0.045] : [-hw * 0.4, 0, hw * 0.4];
  const tread = [];
  for (const g of grooves) {
    const gw = offroad ? 0.014 : 0.007, gd = offroad ? 0.016 : 0.009;
    tread.push([g - gw, r], [g - gw * 0.5, r - gd], [g + gw * 0.5, r - gd], [g + gw, r]);
  }
  lathe(geo, MAT.tyre, [...sideWall(-1), ...tread, ...sideWall(1).reverse()], seg);
  // cross cuts around the shoulders (chunky blocks on the off-road tyre)
  const count = offroad ? 26 : 40;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    for (const s of [1, -1]) {
      const m = new THREE.Matrix4().makeRotationX(a + (s > 0 ? 0 : Math.PI / count))
        .multiply(place(s * (hw - (offroad ? 0.05 : 0.04)), r - (offroad ? 0.004 : 0.0015), 0, 0, s * (offroad ? 0.35 : 0.2), 0));
      if (offroad) geo.add(new THREE.BoxGeometry(0.085, 0.022, (Math.PI * 2 * r) / count * 0.55), MAT.tyre, m);
      else geo.add(new THREE.BoxGeometry(0.05, 0.003, 0.008), MAT.under, m);
    }
  }
}

const trap = (w0, w1, r0, r1) => [[-w0 / 2, r0], [w0 / 2, r0], [w1 / 2, r1], [-w1 / 2, r1]];

export function buildWheel(style, r, rim, w) {
  const geo = new Geo();
  const offroad = style === 'offroad';
  tyre(geo, r, rim, w, { offroad });
  const face = w / 2 - 0.012;
  const rr = rim - 0.012; // inner radius of the flange
  const finish = { multi: MAT.alu, five: MAT.alu, six: M('#9aa0a9', 0.3, 0.95), steel: M('#2a2d31', 0.45, 0.7), offroad: M('#17181b', 0.45, 0.6),
    aero: M('#aab1ba', 0.28, 0.95), chrome: MAT.chrome, caps: M('#c9ced4', 0.22, 0.95), dark: M('#3b3f46', 0.26, 0.95) }[style] ?? MAT.alu;
  // outer flange running down into the barrel
  lathe(geo, finish, [[face - 0.014, rim + 0.012], [face + 0.008, rim + 0.014], [face + 0.014, rim + 0.002], [face + 0.004, rr + 0.004],
    [face - 0.012, rr - 0.004], [face - 0.11, rr - 0.012]], 48);
  lathe(geo, MAT.under, [[face - 0.13, rr - 0.012], [face - 0.13, 0.02]], 24);
  // brake disc
  const rd = rr * 0.83;
  lathe(geo, MAT.disc, [[face - 0.085, rd], [face - 0.07, rd], [face - 0.07, rd * 0.55], [face - 0.04, rd * 0.42], [face - 0.04, 0]], 36);

  const hub = (radius, depth, mat = finish) => lathe(geo, mat, [[face - 0.06, radius * 1.15], [face - depth, radius], [face - depth + 0.012, radius * 0.72],
    [face - depth + 0.016, radius * 0.3], [face - depth + 0.024, radius * 0.26], [face - depth + 0.026, 0]], 24);
  const nuts = (count, at, x) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.3;
      geo.add(new THREE.CylinderGeometry(0.009, 0.011, 0.018, 6), MAT.darkChrome, place(x, Math.cos(a) * at, Math.sin(a) * at, 0, 0, -Math.PI / 2));
    }
  };
  const around = (count, fn) => { for (let i = 0; i < count; i++) fn((i / count) * Math.PI * 2, i); };

  if (style === 'multi' || style === 'chrome') {
    const pairs = style === 'chrome' ? 12 : 7;
    around(pairs, (a) => {
      const off = style === 'chrome' ? 0.06 : 0.14;
      for (const s of [-1, 1]) spoke(geo, finish, trap(0.017, 0.015, 0.06, rr), a + s * off, face, 0.02, 0.034, rr);
    });
    hub(0.07, 0.022);
    nuts(5, 0.046, face - 0.03);
    if (style === 'chrome') lathe(geo, MAT.chrome, [[face - 0.03, 0.1], [face - 0.006, 0.075], [face + 0.004, 0.03], [face + 0.006, 0]], 24);
  } else if (style === 'five' || style === 'dark') {
    around(5, (a) => {
      for (const s of [-1, 1]) {
        spoke(geo, finish, [[s * 0.008, 0.06], [s * 0.038, 0.06], [s * 0.05, rr], [s * 0.022, rr]], a, face, 0.024, 0.04, rr);
      }
    });
    hub(0.082, 0.02);
    nuts(5, 0.052, face - 0.028);
  } else if (style === 'six') {
    around(6, (a) => {
      spoke(geo, finish, trap(0.07, 0.085, 0.07, rr), a, face, 0.03, 0.036, rr);
      spoke(geo, MAT.under, trap(0.012, 0.02, 0.11, rr - 0.025), a, face + 0.008, 0.008, 0.036, rr);
    });
    hub(0.09, 0.01);
    nuts(6, 0.062, face - 0.016);
  } else if (style === 'offroad') {
    around(8, (a) => spoke(geo, finish, trap(0.05, 0.042, 0.08, rr), a, face - 0.018, 0.028, 0.014, rr));
    hub(0.095, 0.016);
    lathe(geo, MAT.steel, [[face - 0.02, 0.05], [face + 0.014, 0.042], [face + 0.02, 0]], 20);
    nuts(8, 0.072, face - 0.012);
    // bead ring with bolts
    lathe(geo, M('#3a3d42', 0.4, 0.8), [[face + 0.008, rim + 0.014], [face + 0.022, rim + 0.012], [face + 0.022, rim - 0.022], [face + 0.008, rim - 0.026]], 40);
    around(20, (a) => geo.add(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 6), MAT.chrome,
      place(face + 0.024, Math.cos(a) * (rim - 0.006), Math.sin(a) * (rim - 0.006), 0, 0, -Math.PI / 2)));
  } else if (style === 'steel') {
    // pressed steel wheel with oval vents and a bright centre cap
    lathe(geo, finish, [[face - 0.03, rr], [face - 0.012, rr * 0.82], [face - 0.035, rr * 0.62], [face - 0.035, 0.07]], 40);
    around(8, (a) => geo.add(new THREE.CircleGeometry(0.02, 12), MAT.under,
      place(face - 0.016, Math.cos(a) * rr * 0.76, Math.sin(a) * rr * 0.76, a, Math.PI / 2, 0, 1, 1.6, 1)));
    lathe(geo, MAT.chrome, [[face - 0.036, 0.085], [face - 0.012, 0.07], [face + 0.002, 0.04], [face + 0.006, 0]], 28);
    nuts(5, 0.1, face - 0.03);
  } else if (style === 'caps') {
    // full bright hubcap with slots
    lathe(geo, finish, [[face - 0.008, rr + 0.004], [face + 0.006, rr * 0.9], [face - 0.004, rr * 0.6], [face + 0.008, rr * 0.34], [face + 0.014, 0]], 44);
    around(12, (a) => geo.add(new THREE.CircleGeometry(0.014, 10), MAT.under,
      place(face + 0.004, Math.cos(a) * rr * 0.75, Math.sin(a) * rr * 0.75, a, Math.PI / 2, 0, 1, 2.1, 1)));
    lathe(geo, MAT.darkChrome, [[face + 0.012, 0.045], [face + 0.02, 0.028], [face + 0.022, 0]], 20);
  } else if (style === 'aero') {
    lathe(geo, M('#1a1c20', 0.3, 0.6), [[face - 0.03, rr], [face - 0.018, rr * 0.5], [face - 0.008, 0.08]], 44);
    around(5, (a) => {
      spoke(geo, finish, [[-0.028, 0.07], [0.012, 0.07], [0.085, rr * 0.985], [-0.02, rr * 0.985]], a, face + 0.004, 0.012, 0.006, rr);
      spoke(geo, M('#565c66', 0.35, 0.9), [[0.02, 0.09], [0.034, 0.09], [0.135, rr * 0.93], [0.11, rr * 0.93]], a, face, 0.008, 0.006, rr);
    });
    lathe(geo, MAT.darkChrome, [[face - 0.008, 0.082], [face + 0.012, 0.07], [face + 0.018, 0]], 28);
  }
  return geo.build({ color: true, rme: true });
}
