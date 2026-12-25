// Cruiser, long-distance tourer, classic roadster and the step-through scooter.
import * as THREE from 'three';
import {
  Parts, V, mix, linspace, box, cyl, sphere, torus, lathe, extrude, rounded, patch, loft, tube, rod, spring, fender,
  bikeTyre, spokedWheel, castWheel, disc, project, outline, spin,
} from './others-kit.js';
import { LAMP, label } from './others-common.js';
import { makeRider } from './others-rider.js';
import {
  mirrors, indicator, grips, chain, sprocket, cylinderFins, cover, muffler, fork, headlamp, plate, plateAtlas, shadowFor, wheel,
} from './others-bikes.js';

const PLATE = [512, 384];

// rubber fork gaiters
function gaiters(p, a, b, r, n = 9) {
  const d = b.clone().sub(a), len = d.length();
  d.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d);
  const prof = [[r * 0.8, 0]];
  for (let i = 0; i < n; i++) prof.push([r * 1.18, ((i + 0.5) / n) * len], [r * 0.86, ((i + 1) / n) * len]);
  const g = lathe(prof, 16, 'y');
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  p.pbr(g, 'matte');
}

function shocks(p, top, bottom, spread, { coil = 'chrome', turns = 10 } = {}) {
  for (const s of [-1, 1]) {
    const a = V(spread * s, bottom[0], bottom[1]), b = V(spread * s, top[0], top[1]);
    p.pbr(rod(a, b, 0.012, 10), 'chrome');
    p.pbr(rod(a.clone().lerp(b, 0.5), b, 0.026, 14), 'chrome');
    p.pbr(spring(a.clone().lerp(b, 0.08), a.clone().lerp(b, 0.62), 0.03, 0.0065, turns), coil);
    for (const at of [a, b]) p.pbr(torus(0.017, 0.009, 14, 6).rotateY(Math.PI / 2).translate(at.x, at.y, at.z), 'steel');
  }
}

// speedometer and rev counter in chrome cups
function gauges(p, x, y, z, r = 0.048, tilt = -0.75) {
  for (const s of [-1, 1]) {
    const g = [
      [lathe([[0, -0.05], [r * 0.7, -0.046], [r, -0.012], [r * 1.04, 0.002], [r * 0.9, 0.004]], 28, 'y'), 'chrome'],
      [new THREE.CircleGeometry(r * 0.9, 28).rotateX(-Math.PI / 2).translate(0, 0.003, 0), 'ivory'],
      [box(0.003, 0.002, r * 0.72, 0, 0.005, -r * 0.3, 0.1).rotateY(s * 0.6), 'red'],
    ];
    for (let i = 0; i < 9; i++) {
      const a = -2.2 + i * 0.55;
      g.push([box(0.0025, 0.002, 0.009, Math.sin(a) * r * 0.7, 0.0042, -Math.cos(a) * r * 0.7, 0.1), 'matte']);
    }
    for (const [geo, mat] of g) p.pbr(geo.rotateX(-tilt).translate(x * s, y, z), mat);
  }
}

// a leather saddle bag with flap, straps and buckles
function saddleBag(p, s, x, y, z, w, h, d, mat = 'leather') {
  const prof = rounded([[-d / 2, -h / 2, 0.05], [d / 2, -h / 2, 0.08], [d / 2, h / 2, 0.02], [-d / 2, h / 2, 0.02]]);
  p.pbr(extrude(prof, w, { plane: 'zy', bevel: 0.022, seg: 3 }).translate(x * s, y, z), mat);
  p.pbr(extrude(rounded([[-d / 2 - 0.008, -0.02, 0.05], [d / 2 + 0.008, -0.02, 0.05], [d / 2 + 0.008, h / 2 + 0.01, 0.02], [-d / 2 - 0.008, h / 2 + 0.01, 0.02]]), 0.016, { plane: 'zy', bevel: 0.006 }).translate((x + w / 2) * s, y, z), mat);
  for (const dz of [-d * 0.24, d * 0.24]) {
    p.pbr(box(0.006, h * 0.62, 0.035, (x + w / 2 + 0.012) * s, y + h * 0.12, z + dz, 0.2), 'tan');
    p.pbr(torus(0.017, 0.0035, 4, 6).rotateZ(Math.PI / 4).rotateY(Math.PI / 2).translate((x + w / 2 + 0.017) * s, y - h * 0.08, z + dz), 'chrome');
    for (let i = 0; i < 3; i++) p.pbr(sphere(0.006, (x + w / 2 + 0.014) * s, y + h * 0.4 - i * 0.03, z + dz + 0.035, 8, 6), 'chrome');
  }
}

/* ====================================================================== cruiser */
export const cruiser = {
  id: 'cruiser-bike',
  build() {
    const R = 0.33, F = -0.86, B = 0.78;
    const p = new Parts();
    const front = wheel((w) => {
      bikeTyre(R, 0.125, w, { rim: 0.238, sipes: 30 });
      spokedWheel(w, { R, rimR: 0.238, width: 0.07, spokes: 40, hubR: 0.05, hubW: 0.12 });
      disc(w, 0.15, -0.075);
    });
    const rear = wheel((w) => {
      bikeTyre(R, 0.2, w, { rim: 0.215, sipes: 30 });
      spokedWheel(w, { R, rimR: 0.215, width: 0.13, spokes: 40, hubR: 0.055, hubW: 0.16 });
      sprocket(w, -0.11, 0.105);
    });

    // long raked fork, pull-back bars
    fork(p, [R, F], [0.99, -0.45], 0.108, { upper: 'chrome', lower: 'chrome', rU: 0.033, rL: 0.028, split: 0.5 });
    for (const s of [-1, 1]) p.pbr(tube([V(0.045 * s, 0.99, -0.45), V(0.09 * s, 1.09, -0.4), V(0.22 * s, 1.11, -0.36), V(0.34 * s, 1.09, -0.27), V(0.4 * s, 1.08, -0.235)], 0.0155, { seg: 30, radial: 12 }), 'chrome');
    grips(p, [0.41, 1.078, -0.22], 0.55, 0.125, 'chrome');
    mirrors(p, [0.3, 1.11, -0.3], [0.43, 1.23, -0.27], { r: 0.052, stalk: 'chrome', pod: 'chrome', oval: 0.66 });
    headlamp(p, 0, 0.93, -0.64, 0.092, { depth: 1.35 });
    gauges(p, 0.035, 1.02, -0.43, 0.034);
    p.paint(fender(F, R, R + 0.022, -0.55, 1.25, 0.15, { crown: 0.045, skirt: 0.04 }));
    p.pbr(tube([V(-0.085, R + 0.19, F + 0.3), V(-0.105, R, F), V(-0.085, R + 0.19, F + 0.3)].slice(0, 2), 0.009, { seg: 6 }), 'chrome');
    for (const s of [-1, 1]) {
      indicator(p, 0.2 * s, 0.84, -0.6, s, -1);
      p.pbr(spin(box(0.055, 0.13, 0.08, 0.075 * s, 0.56, -0.72, 0.4), 'X', -0.55), 'chrome');
    }

    // fat teardrop tank with a centre console
    p.paint(loft([
      [-0.46, [[0, 0.915], [0.04, 0.91], [0.07, 0.875], [0.066, 0.84], [0.035, 0.82], [0, 0.82]]],
      [-0.34, [[0, 0.99], [0.11, 0.97], [0.18, 0.885], [0.168, 0.79], [0.09, 0.75], [0, 0.75]]],
      [-0.18, [[0, 0.965], [0.115, 0.945], [0.19, 0.855], [0.17, 0.765], [0.09, 0.73], [0, 0.73]]],
      [0.0, [[0, 0.875], [0.08, 0.86], [0.13, 0.805], [0.118, 0.745], [0.065, 0.72], [0, 0.72]]],
      [0.1, [[0, 0.805], [0.035, 0.8], [0.055, 0.775], [0.05, 0.75], [0.03, 0.74], [0, 0.74]]],
    ], { nz: 34, sub: 6 }));
    p.pbr(tube([V(0, 0.992, -0.32), V(0, 0.978, -0.19), V(0, 0.908, -0.05)], (t) => [0.026, 0.008], { seg: 24, radial: 10 }), 'black');
    p.pbr(lathe([[0, 0.012], [0.032, 0.01], [0.038, 0], [0.036, -0.008]], 28, 'y').translate(0, 0.996, -0.27), 'chrome');
    for (const s of [-1, 1]) p.pbr(tube([V(0.13 * s, 0.93, -0.4), V(0.188 * s, 0.883, -0.3), V(0.19 * s, 0.862, -0.16), V(0.14 * s, 0.82, -0.01)], 0.004, { seg: 30, radial: 5 }), 'brass');

    // scooped leather saddle and pillion pad
    p.pbr(loft([
      [0.08, [[0, 0.79], [0.045, 0.788], [0.075, 0.76], [0.07, 0.73], [0.04, 0.72], [0, 0.72]]],
      [0.22, [[0, 0.71], [0.09, 0.715], [0.15, 0.7], [0.14, 0.665], [0.08, 0.65], [0, 0.65]]],
      [0.38, [[0, 0.72], [0.1, 0.722], [0.17, 0.7], [0.16, 0.66], [0.09, 0.645], [0, 0.645]]],
      [0.5, [[0, 0.79], [0.08, 0.785], [0.125, 0.755], [0.118, 0.72], [0.07, 0.7], [0, 0.7]]],
      [0.55, [[0, 0.79], [0.05, 0.786], [0.08, 0.76], [0.075, 0.73], [0.04, 0.72], [0, 0.72]]],
    ], { nz: 30, sub: 4 }), 'leather');
    p.pbr(loft([
      [0.56, [[0, 0.79], [0.04, 0.788], [0.07, 0.765], [0.065, 0.74], [0.04, 0.73], [0, 0.73]]],
      [0.68, [[0, 0.828], [0.06, 0.822], [0.105, 0.795], [0.098, 0.76], [0.055, 0.745], [0, 0.745]]],
      [0.82, [[0, 0.815], [0.04, 0.81], [0.072, 0.785], [0.066, 0.755], [0.035, 0.745], [0, 0.745]]],
    ], { nz: 14, sub: 4 }), 'leather');
    for (let i = 0; i < 4; i++) p.pbr(torus(0.075 - i * 0.004, 0.0022, 24, 4, Math.PI).translate(0, 0.645 + 0.005 * i, 0.19 + i * 0.075), 'matte');

    // deep skirted rear fender, struts, sissy bar
    p.paint(fender(B, R, R + 0.04, -0.75, 1.75, 0.24, { crown: 0.055, skirt: 0.05, n: 36 }));
    for (const s of [-1, 1]) {
      p.pbr(tube([V(0.13 * s, 0.6, 0.55), V(0.135 * s, 0.7, 0.85), V(0.11 * s, 0.63, 1.1)], 0.012, { seg: 18 }), 'chrome');
      p.pbr(tube([V(0.125 * s, 0.68, 0.72), V(0.11 * s, 0.98, 0.96), V(0.07 * s, 1.05, 1.0)], 0.012, { seg: 16 }), 'chrome');
      saddleBag(p, s, 0.23, 0.54, 0.86, 0.12, 0.27, 0.4);
      indicator(p, 0.16 * s, 0.66, 1.13, s, 1);
    }
    p.pbr(tube([V(-0.072, 1.05, 1.0), V(0, 1.09, 1.012), V(0.072, 1.05, 1.0)], 0.012, { seg: 16 }), 'chrome');
    p.pbr(spin(box(0.11, 0.11, 0.035, 0, 0.93, 0.95, 0.4), 'X', 0.55), 'leather');
    p.pbr(box(0.09, 0.05, 0.05, 0, 0.68, 1.14, 0.45), 'chrome');
    p.lamp(box(0.064, 0.032, 0.012, 0, 0.68, 1.166, 0.4), LAMP.tail);
    plate(p, 0, 0.56, 1.15, 0.12);

    // V-twin: cases, two finned barrels, chrome covers and air cleaner
    p.pbr(box(0.25, 0.2, 0.36, 0, 0.36, 0.02, 0.45), 'satin');
    cylinderFins(p, V(0, 0.43, -0.07), V(0, 1, -0.55), { r: 0.098, len: 0.23, fins: 11 });
    cylinderFins(p, V(0, 0.43, 0.08), V(0, 1, 0.42), { r: 0.098, len: 0.22, fins: 11 });
    cover(p, -0.13, 0.37, 0.06, 0.12, -1, 'chrome');
    cover(p, -0.13, 0.34, 0.26, 0.085, -1, 'chrome');
    p.pbr(box(0.03, 0.13, 0.22, -0.155, 0.355, 0.16, 0.45), 'chrome');
    cover(p, 0.13, 0.37, 0.07, 0.105, 1, 'chrome');
    p.pbr(lathe([[0, 0.075], [0.055, 0.072], [0.095, 0.05], [0.1, 0.01], [0.09, -0.01], [0, -0.01]], 36).translate(0.115, 0.545, -0.005), 'chrome');
    p.pbr(torus(0.066, 0.006, 36, 6).rotateY(Math.PI / 2).translate(0.187, 0.545, -0.005), 'black');
    p.pbr(cyl(0.02, 0.02, 0.02, 6, { axis: 'x', x: 0.19, y: 0.545, z: -0.005 }), 'brass');
    for (const [a, b] of [[[0.085, 0.62, -0.19], [0.09, 0.45, -0.03]], [[0.085, 0.6, 0.16], [0.09, 0.45, 0.03]]]) p.pbr(rod(V(...a), V(...b), 0.012, 10), 'chrome');

    // two shotgun pipes down the right side
    p.pbr(tube([V(0.07, 0.6, -0.2), V(0.16, 0.55, -0.27), V(0.19, 0.4, -0.22), V(0.195, 0.33, -0.02), V(0.2, 0.31, 0.3)], 0.033, { seg: 36, radial: 14 }), 'chrome');
    p.pbr(tube([V(0.07, 0.6, 0.17), V(0.16, 0.57, 0.24), V(0.215, 0.47, 0.28), V(0.225, 0.42, 0.42)], 0.033, { seg: 24, radial: 14 }), 'chrome');
    muffler(p, V(0.2, 0.31, 0.29), V(0.23, 0.33, 1.14), 0.038, 0.052);
    muffler(p, V(0.225, 0.42, 0.41), V(0.245, 0.45, 1.08), 0.038, 0.048);
    for (const y of [0.405, 0.55]) p.pbr(box(0.014, 0.045, 0.14, 0.222, y, y > 0.5 ? -0.21 : 0.05, 0.3), 'steel');

    // cradle frame, swingarm, shocks, final drive
    for (const s of [-1, 1]) {
      p.pbr(tube([V(0.03 * s, 0.92, -0.45), V(0.09 * s, 0.6, -0.31), V(0.115 * s, 0.26, -0.22), V(0.12 * s, 0.22, 0.14), V(0.12 * s, 0.34, 0.35)], 0.022, { seg: 36, radial: 10 }), 'black');
      p.pbr(tube([V(0.03 * s, 0.93, -0.44), V(0.07 * s, 0.74, -0.1), V(0.1 * s, 0.64, 0.22), V(0.11 * s, 0.6, 0.55)], 0.02, { seg: 24 }), 'black');
      p.pbr(tube([V(0.12 * s, 0.38, 0.3), V(0.135 * s, R, B)], 0.028, { seg: 2, straight: true, radial: 12 }), 'black');
      // forward controls
      p.pbr(tube([V(0.11 * s, 0.25, -0.22), V(0.16 * s, 0.3, -0.38), V(0.215 * s, 0.31, -0.39)], 0.018, { seg: 14 }), 'chrome');
      p.pbr(rod(V(0.21 * s, 0.315, -0.39), V(0.32 * s, 0.315, -0.39), 0.02, 12), 'rubber');
      p.pbr(sphere(0.022, 0.325 * s, 0.315, -0.39), 'chrome');
      p.pbr(rod(V(0.21 * s, 0.34, -0.46), V(0.28 * s, 0.34, -0.46), 0.009, 8), 'chrome');
    }
    shocks(p, [0.66, 0.66], [R + 0.02, B - 0.01], 0.15);
    chain(p, -0.11, [0.17, 0.37], [B, R], 0.045, 0.105);

    return {
      radius: R, lean: 1, hood: [0, 1.36, -0.15], spot: [0, 0.92, -0.78], length: 2.4,
      body: p.build(),
      wheels: [{ at: [0, R, F], geo: front }, { at: [0, R, B], geo: rear }],
      shadow: shadowFor(F, B, 0.56, 2.4),
      atlas: plateAtlas('DC-V2', '188.08'),
      instance({ tilt }) {
        const rider = makeRider('mdeliv', {
          tint: { top: '#c9bcbc', legs: '#9aa0ab', shoes: '#4a3a30', hands: '#3a261a' }, hat: ['jet', '#17181b'],
        });
        tilt.add(rider.root);
        return (t, dt, { roll }) => {
          const breath = Math.sin(t * 1.5) * 0.004;
          rider.pose({
            hip: [-roll * 0.05, 0.785 + breath, 0.32],
            lean: 0.02 + Math.sin(t * 0.27) * 0.012, sway: -roll * 0.06,
            headPitch: 0.02, headRoll: -roll * 0.7, headTurn: Math.sin(t * 0.17) * 0.18 - roll * 0.25,
            handL: [-0.405, 1.09, -0.222], handR: [0.405, 1.09, -0.222],
            gripL: { along: [0.3, -0.32, -0.9], palm: [0.06, -0.93, 0.36] }, gripR: { along: [-0.3, -0.32, -0.9], palm: [-0.06, -0.93, 0.36] },
            elbow: [0.5, -0.75, 0.3],
            footL: [-0.262, 0.41, -0.35], footR: [0.262, 0.41, -0.35], footPitch: -0.22,
            knee: 0.34, kneeUp: 0.55, footOut: 0.18,
          });
        };
      },
    };
  },
};

/* ====================================================================== touring */
export const touring = {
  id: 'touring-bike',
  build() {
    const R = 0.31, F = -0.77, B = 0.73;
    const p = new Parts();
    const front = wheel((w) => {
      bikeTyre(R, 0.13, w, { rim: 0.222 });
      castWheel(w, { rimR: 0.222, width: 0.096, n: 7, mat: 'alu', split: false, spokeW: 0.03 });
      for (const x of [-0.072, 0.072]) disc(w, 0.155, x);
    });
    const rear = wheel((w) => {
      bikeTyre(R, 0.18, w, { rim: 0.214 });
      castWheel(w, { rimR: 0.214, width: 0.14, n: 7, mat: 'alu', split: false, spokeW: 0.03 });
      disc(w, 0.13, 0.098);
    });
    fork(p, [R, F], [0.93, -0.47], 0.105, { upper: 'black', lower: 'chrome', rU: 0.03, rL: 0.024 });
    p.paint(fender(F, R, R + 0.02, -0.8, 1.15, 0.16, { crown: 0.04, skirt: 0.04 }));
    p.pbr(box(0.05, 0.09, 0.07, 0.096, 0.37, F + 0.13, 0.35), 'gun');
    p.pbr(box(0.05, 0.09, 0.07, -0.096, 0.37, F + 0.13, 0.35), 'gun');
    for (const s of [-1, 1]) p.pbr(tube([V(0.05 * s, 0.96, -0.46), V(0.18 * s, 1.0, -0.42), V(0.3 * s, 1.035, -0.33)], 0.016, { seg: 12 }), 'gun');
    grips(p, [0.355, 1.035, -0.315], 0.35, 0.125, 'gun');

    // wide touring fairing with shoulders for the hands, plus lower legs
    const nose = [
      [-0.95, [[0, 0.86], [0.05, 0.857], [0.1, 0.84], [0.095, 0.79], [0.055, 0.76], [0, 0.755]]],
      [-0.86, [[0, 0.99], [0.13, 0.975], [0.24, 0.9], [0.22, 0.76], [0.13, 0.7], [0, 0.69]]],
      [-0.72, [[0, 1.055], [0.18, 1.045], [0.345, 0.93], [0.31, 0.72], [0.18, 0.66], [0, 0.65]]],
      [-0.57, [[0, 1.04], [0.19, 1.03], [0.362, 0.92], [0.33, 0.66], [0.19, 0.6], [0, 0.59]]],
      [-0.47, [[0, 0.99], [0.19, 0.985], [0.352, 0.9], [0.315, 0.64], [0.19, 0.57], [0, 0.56]]],
    ];
    const noseGeo = loft(nose, { nz: 24, sub: 5, crease: [2] });
    p.paint(noseGeo);
    const lower = [
      [-0.55, [[0, 0.68], [0.2, 0.69], [0.31, 0.66], [0.3, 0.5], [0.2, 0.42], [0, 0.41]]],
      [-0.37, [[0, 0.66], [0.2, 0.68], [0.318, 0.63], [0.29, 0.34], [0.19, 0.24], [0, 0.22]]],
      [-0.18, [[0, 0.58], [0.16, 0.6], [0.245, 0.54], [0.22, 0.3], [0.14, 0.21], [0, 0.2]]],
      [-0.08, [[0, 0.5], [0.12, 0.52], [0.17, 0.46], [0.16, 0.3], [0.1, 0.23], [0, 0.22]]],
    ];
    const lowerGeo = loft(lower, { nz: 18, sub: 5, crease: [2] });
    p.paint(lowerGeo);
    // face: two swept headlamps, intake and chrome trim
    for (const s of [-1, 1]) {
      const lens = [[0.035 * s, 0.845], [0.1 * s, 0.875], [0.23 * s, 0.928], [0.262 * s, 0.875], [0.175 * s, 0.81], [0.06 * s, 0.8]];
      p.pbr(project(noseGeo, lens, { offset: 0.004, step: 0.02 }), ['#aab4c0', 0.05, 1]);
      p.pbr(outline(noseGeo, lens, { radius: 0.006 }), 'chrome');
      p.lamp(project(noseGeo, [[0.08 * s, 0.838], [0.16 * s, 0.868], [0.17 * s, 0.838], [0.09 * s, 0.818]], { offset: 0.008, step: 0.012 }), LAMP.head);
      p.lamp(project(noseGeo, [[0.05 * s, 0.848], [0.225 * s, 0.916], [0.228 * s, 0.904], [0.052 * s, 0.836]], { offset: 0.009, step: 0.012 }), LAMP.drl);
      p.pbr(project(noseGeo, [[0.2 * s, 0.78], [0.3 * s, 0.84], [0.29 * s, 0.76], [0.23 * s, 0.73]], { offset: 0.003 }), 'matte');
      p.pbr(project(lowerGeo, [[-0.46, 0.6], [-0.22, 0.52], [-0.23, 0.36], [-0.4, 0.42]], { axis: 'x', dir: -s, offset: 0.003 }), 'matte');
      for (let i = 0; i < 4; i++) p.pbr(spin(box(0.01, 0.008, 0.19 - i * 0.02, 0.302 * s - i * 0.011 * s, 0.56 - i * 0.042, -0.33, 0.2), 'X', 0.2), 'chrome');
      p.pbr(tube([V(0.362 * s, 0.93, -0.72), V(0.375 * s, 0.915, -0.57), V(0.36 * s, 0.895, -0.47)], 0.007, { seg: 20, radial: 6 }), 'chrome');
      // mirrors grow out of the fairing shoulders
      p.pbr(tube([V(0.3 * s, 0.98, -0.66), V(0.39 * s, 1.05, -0.64)], [0.035, 0.022], { seg: 6 }), 'black');
      p.paint(sphere(0.07, 0, 0, 0, 22, 16).scale(1.15, 0.7, 0.6).translate(0.44 * s, 1.075, -0.64));
      p.pbr(new THREE.CircleGeometry(0.063, 24).scale(1.15, 0.68, 1).translate(0.44 * s, 1.075, -0.598), ['#9fb0c4', 0.02, 1]);
      p.lamp(tube([V(0.39 * s, 1.08, -0.67), V(0.45 * s, 1.09, -0.685), V(0.51 * s, 1.08, -0.655)], 0.006, { seg: 10, radial: 5 }), LAMP.drl);
    }
    p.pbr(project(noseGeo, [[-0.07, 0.8], [0.07, 0.8], [0.05, 0.75], [-0.05, 0.75]], { offset: 0.003 }), 'matte');
    // tall screen with its rubber edge
    const screen = (u, v) => {
      const s = v * 2 - 1;
      const w = mix(0.235, 0.13, u * u);
      const z = mix(-0.73, -0.47, u) + 0.13 * s * s * (1 - 0.35 * u);
      const y = mix(1.04, 1.44, u) - 0.05 * s * s - 0.075 * u * u * s * s;
      return V(w * s * (1 + 0.1 * Math.sin(u * Math.PI)), y, z);
    };
    p.add(patch(screen, 18, 18), 'glass');
    p.pbr(tube([...linspace(0, 1, 14).map((u) => screen(u, 0)), ...linspace(0, 1, 20).slice(1).map((v) => screen(1, v)), ...linspace(1, 0, 14).slice(1).map((u) => screen(u, 1))], 0.0055, { seg: 80, radial: 5 }), 'black');
    p.pbr(spin(box(0.3, 0.05, 0.14, 0, 1.0, -0.52, 0.35), 'X', 0.3), 'satin');
    p.lamp(spin(box(0.13, 0.004, 0.07, 0, 1.03, -0.51, 0.1), 'X', 0.3), [0.02, 0.07, 0.1]);

    // tank, two-step saddle, side covers
    p.paint(loft([
      [-0.46, [[0, 0.97], [0.09, 0.96], [0.14, 0.9], [0.13, 0.82], [0.07, 0.79], [0, 0.79]]],
      [-0.28, [[0, 1.035], [0.12, 1.015], [0.195, 0.9], [0.18, 0.77], [0.1, 0.72], [0, 0.72]]],
      [-0.1, [[0, 0.99], [0.1, 0.97], [0.175, 0.87], [0.16, 0.75], [0.09, 0.71], [0, 0.71]]],
      [0.08, [[0, 0.87], [0.06, 0.86], [0.1, 0.8], [0.095, 0.75], [0.055, 0.73], [0, 0.73]]],
    ], { nz: 24, sub: 5 }));
    p.pbr(cyl(0.05, 0.055, 0.012, 24, { x: 0, y: 1.036, z: -0.26 }), 'chrome');
    p.pbr(loft([
      [0.02, [[0, 0.85], [0.04, 0.848], [0.07, 0.82], [0.066, 0.79], [0.04, 0.775], [0, 0.775]]],
      [0.16, [[0, 0.793], [0.09, 0.795], [0.155, 0.775], [0.145, 0.73], [0.085, 0.71], [0, 0.71]]],
      [0.34, [[0, 0.812], [0.095, 0.812], [0.165, 0.785], [0.155, 0.735], [0.09, 0.715], [0, 0.715]]],
      [0.43, [[0, 0.89], [0.08, 0.885], [0.135, 0.85], [0.128, 0.78], [0.075, 0.75], [0, 0.75]]],
      [0.64, [[0, 0.905], [0.085, 0.9], [0.14, 0.87], [0.13, 0.8], [0.08, 0.78], [0, 0.78]]],
      [0.72, [[0, 0.89], [0.05, 0.885], [0.085, 0.86], [0.08, 0.81], [0.05, 0.795], [0, 0.795]]],
    ], { nz: 34, sub: 4 }), 'leather');
    p.paint(loft([
      [0.12, [[0, 0.72], [0.09, 0.73], [0.16, 0.7], [0.14, 0.58], [0.08, 0.55], [0, 0.55]]],
      [0.4, [[0, 0.76], [0.11, 0.77], [0.19, 0.735], [0.16, 0.6], [0.09, 0.57], [0, 0.57]]],
      [0.75, [[0, 0.81], [0.09, 0.815], [0.14, 0.78], [0.12, 0.66], [0.07, 0.63], [0, 0.63]]],
      [1.0, [[0, 0.82], [0.04, 0.82], [0.06, 0.8], [0.055, 0.74], [0.03, 0.72], [0, 0.72]]],
    ], { nz: 20, sub: 4, crease: [2] }));
    // hard cases: panniers and a top box with a backrest
    for (const s of [-1, 1]) {
      const bag = loft([
        [0.5, [[0, 0.68], [0.06, 0.675], [0.088, 0.64], [0.088, 0.47], [0.06, 0.42], [0, 0.42]]],
        [0.6, [[0, 0.73], [0.085, 0.725], [0.118, 0.68], [0.118, 0.43], [0.085, 0.37], [0, 0.37]]],
        [0.95, [[0, 0.74], [0.085, 0.735], [0.118, 0.69], [0.118, 0.47], [0.085, 0.41], [0, 0.41]]],
        [1.1, [[0, 0.72], [0.05, 0.71], [0.075, 0.68], [0.075, 0.53], [0.05, 0.49], [0, 0.49]]],
      ], { nz: 18, sub: 4 });
      p.paint(bag.translate(0.29 * s, 0, 0));
      p.pbr(box(0.012, 0.02, 0.5, 0.41 * s, 0.63, 0.79, 0.4), 'satin');
      p.pbr(box(0.02, 0.05, 0.07, 0.4 * s, 0.69, 0.72, 0.4), 'black');
      p.lamp(box(0.07, 0.1, 0.014, 0.3 * s, 0.6, 1.108, 0.45), LAMP.tail);
      p.lamp(box(0.07, 0.025, 0.014, 0.3 * s, 0.525, 1.108, 0.45), LAMP.amber.map((v) => v * 0.6));
      p.pbr(tube([V(0.1 * s, 0.9, 0.62), V(0.17 * s, 0.88, 0.8), V(0.12 * s, 0.85, 0.98)], 0.016, { seg: 16 }), 'alu');
    }
    const top = loft([
      [0.82, [[0, 1.15], [0.14, 1.14], [0.21, 1.08], [0.21, 0.92], [0.15, 0.87], [0, 0.87]]],
      [0.9, [[0, 1.19], [0.17, 1.18], [0.25, 1.11], [0.245, 0.9], [0.17, 0.85], [0, 0.85]]],
      [1.14, [[0, 1.18], [0.17, 1.17], [0.245, 1.1], [0.235, 0.92], [0.16, 0.87], [0, 0.87]]],
      [1.22, [[0, 1.13], [0.11, 1.12], [0.17, 1.07], [0.165, 0.95], [0.11, 0.91], [0, 0.91]]],
    ], { nz: 18, sub: 4 });
    p.paint(top);
    p.pbr(box(0.5, 0.02, 0.32, 0, 1.0, 1.02, 0.4), 'black');
    p.pbr(box(0.26, 0.14, 0.05, 0, 1.04, 0.82, 0.45), 'leather');
    p.lamp(box(0.3, 0.035, 0.014, 0, 0.96, 1.222, 0.4), LAMP.tail);
    for (const s of [-1, 1]) p.lamp(box(0.012, 0.05, 0.012, 0.1 * s, 0.81, 1.02, 0.4), LAMP.tail);
    p.pbr(fender(B, R, R + 0.025, -0.45, 1.5, 0.2, { crown: 0.035 }), 'black');
    plate(p, 0, 0.55, 1.08, 0.22);
    for (const s of [-1, 1]) indicator(p, 0.12 * s, 0.66, 1.06, s, 1);

    // engine, frame, exhaust, floorboards
    p.pbr(box(0.3, 0.24, 0.42, 0, 0.42, -0.04, 0.4), 'gun');
    for (const s of [-1, 1]) {
      cover(p, 0.155 * s, 0.4, 0.07, 0.105, s, 'alu');
      cover(p, 0.155 * s, 0.37, -0.15, 0.062, s, 'alu');
      for (let i = 0; i < 6; i++) p.pbr(spin(box(0.1, 0.006, 0.2, 0.1 * s, 0.45 + i * 0.024, -0.2, 0.3), 'X', 0.25), 'alu');
      p.pbr(tube([V(0.05 * s, 0.9, -0.46), V(0.15 * s, 0.76, -0.22), V(0.14 * s, 0.56, 0.12), V(0.12 * s, 0.4, 0.22)], [0.025, 0.045], { seg: 26, radial: 12, up: V(0, 1, 0) }), 'gun');
      p.pbr(tube([V(0.115 * s, 0.4, 0.2), V(0.125 * s, 0.34, 0.5), V(0.12 * s, R, B)], (t) => [0.024, 0.048 - 0.015 * t], { seg: 16, radial: 10, up: V(0, 1, 0) }), 'gun');
      p.pbr(tube([V(0.1 * s, 0.35, -0.22), V(0.13 * s, 0.24, 0.05), V(0.15 * s, 0.26, 0.38), V(0.2 * s, 0.32, 0.55)], 0.028, { seg: 26, radial: 10 }), 'chrome');
      muffler(p, V(0.2 * s, 0.32, 0.53), V(0.25 * s, 0.37, 1.02), 0.045, 0.058);
      p.pbr(box(0.12, 0.02, 0.26, 0.235 * s, 0.305, -0.17, 0.4), 'alu');
      p.pbr(box(0.105, 0.008, 0.23, 0.235 * s, 0.32, -0.17, 0.4), 'rubber');
      p.pbr(rod(V(0.12 * s, 0.3, -0.17), V(0.2 * s, 0.3, -0.17), 0.018, 8), 'steel');
    }
    p.pbr(spring(V(0, 0.68, 0.24), V(0, 0.45, 0.22), 0.04, 0.008, 8), 'satin');

    return {
      radius: R, lean: 1, hood: [0, 1.5, -0.25], spot: [0, 0.86, -1.0], length: 2.45,
      body: p.build(),
      wheels: [{ at: [0, R, F], geo: front }, { at: [0, R, B], geo: rear }],
      shadow: shadowFor(F, B, 0.66, 2.45),
      atlas: plateAtlas('DC-T9', '071.02'),
      instance({ tilt, color }) {
        const rider = makeRider('f04', {
          tint: { legs: '#77736b', shoes: '#2a2422', hands: '#1b1715' }, hat: ['full', '#e4e4e0'], rough: 0.6,
        });
        tilt.add(rider.root);
        return (t, dt, { roll }) => {
          const breath = Math.sin(t * 1.6) * 0.004;
          rider.pose({
            hip: [-roll * 0.06, 0.865 + breath, 0.19],
            lean: 0.24 + Math.sin(t * 0.33) * 0.012, sway: -roll * 0.07,
            headPitch: 0.03, headRoll: -roll * 0.7, headTurn: Math.sin(t * 0.19) * 0.14 - roll * 0.25,
            handL: [-0.352, 1.048, -0.318], handR: [0.352, 1.048, -0.318],
            gripL: { along: [0.22, -0.35, -0.91], palm: [0.04, -0.93, 0.37] }, gripR: { along: [-0.22, -0.35, -0.91], palm: [-0.04, -0.93, 0.37] },
            elbow: [0.45, -0.85, 0.25],
            footL: [-0.245, 0.405, -0.13], footR: [0.245, 0.405, -0.13], footPitch: 0,
            knee: 0.3, kneeUp: 0.35,
          });
        };
      },
    };
  },
};

/* ====================================================================== classic */
export const classic = {
  id: 'classic-bike',
  build() {
    const R = 0.32, F = -0.72, B = 0.7;
    const p = new Parts();
    const front = wheel((w) => {
      bikeTyre(R, 0.1, w, { rim: 0.242, sipes: 44 });
      spokedWheel(w, { R, rimR: 0.242, width: 0.056, spokes: 36, hubR: 0.048, hubW: 0.1 });
      disc(w, 0.14, -0.064, { mat: 'alu' });
    });
    const rear = wheel((w) => {
      bikeTyre(R, 0.125, w, { rim: 0.232, sipes: 44 });
      spokedWheel(w, { R, rimR: 0.232, width: 0.07, spokes: 36, hubR: 0.075, hubW: 0.11 });
      sprocket(w, -0.082, 0.1);
    });
    fork(p, [R, F], [0.92, -0.47], 0.092, { upper: 'chrome', lower: 'alu', rU: 0.024, rL: 0.026, split: 0.46 });
    const tip = V(0, 0.92, -0.47), axle = V(0, R, F);
    for (const s of [-1, 1]) gaiters(p, axle.clone().lerp(tip, 0.46).setX(0.092 * s), axle.clone().lerp(tip, 0.72).setX(0.092 * s), 0.031);
    headlamp(p, 0, 0.86, -0.655, 0.09, { depth: 1.15 });
    for (const s of [-1, 1]) {
      p.pbr(tube([V(0.092 * s, 0.86, -0.51), V(0.11 * s, 0.86, -0.63), V(0.095 * s, 0.86, -0.69)], 0.011, { seg: 8 }), 'chrome');
      p.pbr(tube([V(0.04 * s, 0.945, -0.465), V(0.12 * s, 0.975, -0.46), V(0.23 * s, 0.985, -0.42), V(0.33 * s, 0.985, -0.39)], 0.0125, { seg: 24, radial: 10 }), 'chrome');
      indicator(p, 0.17 * s, 0.82, -0.62, s, -1);
    }
    grips(p, [0.335, 0.985, -0.385], 0.22, 0.125, 'chrome');
    mirrors(p, [0.27, 0.99, -0.41], [0.37, 1.13, -0.39], { r: 0.052, stalk: 'chrome', pod: 'chrome', oval: 0.82 });
    gauges(p, 0.052, 0.978, -0.52);
    p.pbr(fender(F, R, R + 0.018, -0.75, 1.0, 0.125, { crown: 0.03 }), 'chrome');
    for (const s of [-1, 1]) p.pbr(rod(V(0.066 * s, R + 0.26, F + 0.22), V(0.098 * s, R, F), 0.006), 'chrome');

    // sculpted tank with knee grips and coach lines
    const tank = [
      [-0.42, [[0, 0.89], [0.06, 0.885], [0.095, 0.85], [0.09, 0.8], [0.05, 0.775], [0, 0.775]]],
      [-0.29, [[0, 0.962], [0.1, 0.945], [0.165, 0.87], [0.15, 0.77], [0.085, 0.735], [0, 0.735]]],
      [-0.12, [[0, 0.945], [0.095, 0.93], [0.158, 0.855], [0.145, 0.765], [0.08, 0.735], [0, 0.735]]],
      [0.04, [[0, 0.865], [0.055, 0.855], [0.09, 0.815], [0.085, 0.765], [0.05, 0.745], [0, 0.745]]],
    ];
    const tankGeo = loft(tank, { nz: 28, sub: 6 });
    p.paint(tankGeo);
    for (const s of [-1, 1]) {
      p.pbr(project(tankGeo, [[-0.2, 0.845], [-0.06, 0.87], [0.01, 0.82], [-0.14, 0.775]], { axis: 'x', dir: -s, offset: 0.006, step: 0.03 }), 'rubber');
      p.pbr(outline(tankGeo, [[-0.39, 0.84], [-0.29, 0.91], [-0.14, 0.918], [0.0, 0.855], [-0.1, 0.8], [-0.34, 0.79]], { axis: 'x', dir: -s, radius: 0.0028, offset: 0.003 }), 'brass');
    }
    p.pbr(lathe([[0, 0.022], [0.028, 0.02], [0.038, 0.01], [0.036, -0.008]], 28, 'y').translate(0, 0.963, -0.24), 'chrome');

    // ribbed flat saddle in brown leather
    p.pbr(loft([
      [0.02, [[0, 0.84], [0.045, 0.838], [0.078, 0.815], [0.075, 0.782], [0.045, 0.77], [0, 0.77]]],
      [0.14, [[0, 0.818], [0.08, 0.818], [0.13, 0.795], [0.122, 0.758], [0.07, 0.745], [0, 0.745]]],
      [0.55, [[0, 0.83], [0.08, 0.83], [0.128, 0.805], [0.12, 0.765], [0.07, 0.75], [0, 0.75]]],
      [0.7, [[0, 0.835], [0.06, 0.832], [0.095, 0.81], [0.09, 0.775], [0.05, 0.765], [0, 0.765]]],
    ], { nz: 24, sub: 4 }), 'tan');
    for (let i = 0; i < 11; i++) {
      const z = 0.14 + i * 0.049;
      p.pbr(tube([V(-0.118, 0.796, z), V(-0.075, 0.825, z), V(0, 0.83, z), V(0.075, 0.825, z), V(0.118, 0.796, z)], 0.0032, { seg: 10, radial: 4 }), ['#3a2214', 0.6, 0]);
    }
    p.pbr(tube([V(-0.125, 0.79, 0.52), V(-0.11, 0.86, 0.74), V(0, 0.885, 0.79), V(0.11, 0.86, 0.74), V(0.125, 0.79, 0.52)], 0.012, { seg: 30 }), 'chrome');

    // side panels, rear fender and lamp
    for (const s of [-1, 1]) {
      const panel = rounded([[0.04, 0.74, 0.05], [0.36, 0.75, 0.06], [0.3, 0.55, 0.08], [0.08, 0.56, 0.06]]);
      p.paint(extrude(panel, 0.05, { plane: 'zy', bevel: 0.018, seg: 3 }).translate(0.115 * s, 0, 0));
      p.pbr(torus(0.038, 0.004, 28, 5).rotateY(Math.PI / 2).translate(0.142 * s, 0.67, 0.19), 'brass');
      indicator(p, 0.14 * s, 0.7, 0.94, s, 1);
    }
    p.pbr(fender(B, R, R + 0.028, -0.6, 1.62, 0.15, { crown: 0.032, n: 36 }), 'chrome');
    p.pbr(sphere(0.038, 0, 0, 0, 18, 12).scale(1.1, 1, 0.8).translate(0, 0.66, 1.055), 'chrome');
    p.lamp(new THREE.CircleGeometry(0.032, 20).translate(0, 0.66, 1.087), LAMP.tail);
    plate(p, 0, 0.545, 1.08, 0.3);

    // parallel twin: cases, barrels side by side, carburettor
    p.pbr(box(0.24, 0.19, 0.34, 0, 0.37, 0.0, 0.48), 'alu');
    for (const x of [-0.062, 0.062]) cylinderFins(p, V(x, 0.44, -0.08), V(0, 1, -0.22), { r: 0.072, len: 0.21, fins: 12, mat: 'gun', edge: 'alu' });
    for (const s of [-1, 1]) {
      cover(p, 0.125 * s, 0.37, 0.03, 0.105, s, 'chrome');
      p.pbr(sphere(0.042, 0.075 * s, 0.56, 0.06, 16, 12).scale(1, 1, 1.3), 'chrome');
      p.pbr(cyl(0.035, 0.035, 0.07, 18, { axis: 'z', x: 0.085 * s, y: 0.56, z: 0.13 }), 'black');
      // pipes and peashooter silencers
      p.pbr(tube([V(0.07 * s, 0.6, -0.17), V(0.14 * s, 0.53, -0.27), V(0.165 * s, 0.34, -0.21), V(0.175 * s, 0.24, -0.02), V(0.18 * s, 0.26, 0.36)], 0.025, { seg: 36, radial: 12 }), 'chrome');
      muffler(p, V(0.18 * s, 0.26, 0.34), V(0.2 * s, 0.33, 1.02), 0.028, 0.048);
      p.pbr(tube([V(0.025 * s, 0.9, -0.46), V(0.085 * s, 0.56, -0.29), V(0.11 * s, 0.24, -0.16), V(0.11 * s, 0.23, 0.14), V(0.11 * s, 0.4, 0.28), V(0.09 * s, 0.73, 0.3)], 0.018, { seg: 40, radial: 8 }), 'black');
      p.pbr(tube([V(0.03 * s, 0.91, -0.45), V(0.08 * s, 0.76, -0.1), V(0.1 * s, 0.74, 0.3), V(0.1 * s, 0.76, 0.72)], 0.018, { seg: 24, radial: 8 }), 'black');
      p.pbr(tube([V(0.1 * s, 0.4, 0.24), V(0.1 * s, R, B)], 0.022, { seg: 2, straight: true }), 'black');
      p.pbr(rod(V(0.12 * s, 0.33, 0.06), V(0.24 * s, 0.33, 0.06), 0.017, 10), 'rubber');
    }
    shocks(p, [0.75, 0.56], [R + 0.015, B - 0.015], 0.128);
    chain(p, -0.082, [0.15, 0.37], [B, R], 0.042, 0.1);

    return {
      radius: R, lean: 1, hood: [0, 1.38, -0.2], spot: [0, 0.86, -0.8], length: 2.15,
      body: p.build(),
      wheels: [{ at: [0, R, F], geo: front }, { at: [0, R, B], geo: rear }],
      shadow: shadowFor(F, B, 0.48, 2.15),
      atlas: plateAtlas('DC-59', '196.8'),
      instance({ tilt }) {
        const rider = makeRider('m12', {
          tint: { legs: '#8a8f9c', shoes: '#5a3a26', hands: '#4a2e1c' }, hat: ['jet', '#e7dfca'],
        });
        tilt.add(rider.root);
        return (t, dt, { roll }) => {
          const breath = Math.sin(t * 1.55) * 0.004;
          rider.pose({
            hip: [-roll * 0.06, 0.865 + breath, 0.23],
            lean: 0.34 + Math.sin(t * 0.29) * 0.014, sway: -roll * 0.08,
            headPitch: 0.04, headRoll: -roll * 0.7, headTurn: Math.sin(t * 0.23) * 0.16 - roll * 0.25,
            handL: [-0.335, 0.998, -0.388], handR: [0.335, 0.998, -0.388],
            elbow: [0.55, -0.75, 0.3],
            footL: [-0.2, 0.42, 0.05], footR: [0.2, 0.42, 0.05], footPitch: 0.05,
            knee: 0.3, kneeUp: 0.2,
          });
        };
      },
    };
  },
};

/* ====================================================================== scooter */
export const scooter = {
  id: 'scooter',
  build() {
    const R = 0.235, F = -0.64, B = 0.62;
    const p = new Parts();
    const make = (rearSide) => wheel((w) => {
      bikeTyre(R, 0.115, w, { rim: 0.155, sipes: 28, seg: 44 });
      w.pbr(lathe([[0.155, -0.05], [0.168, -0.052], [0.164, -0.03], [0.13, -0.022], [0.09, -0.03], [0.04, -0.045], [0, -0.048]], 40).translate(0, 0, 0), 'alu');
      w.pbr(lathe([[0, 0.048], [0.04, 0.045], [0.09, 0.03], [0.13, 0.022], [0.164, 0.03], [0.168, 0.052], [0.155, 0.05]], 40), 'alu');
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) w.pbr(box(0.006, 0.05, 0.028, s * 0.036, 0.095, 0, 0.3).rotateX((i / 6) * Math.PI * 2), 'matte');
      w.pbr(cyl(0.03, 0.03, 0.14, 16, { axis: 'x' }), 'chrome');
      if (!rearSide) disc(w, 0.098, -0.07, { mat: 'alu', holes: 16 });
    });

    // one-sided front leg and hugging front mudguard
    p.pbr(tube([V(-0.085, R, F), V(-0.09, 0.4, -0.6), V(-0.035, 0.5, -0.55), V(0, 0.62, -0.53)], 0.022, { seg: 18 }), 'alu');
    p.pbr(spring(V(-0.095, 0.3, -0.61), V(-0.09, 0.44, -0.555), 0.024, 0.006, 7), 'chrome');
    p.paint(loft([
      [-0.9, [[0, 0.42], [0.025, 0.417], [0.042, 0.405], [0.04, 0.39], [0.02, 0.385], [0, 0.385]]],
      [-0.79, [[0, 0.52], [0.075, 0.512], [0.115, 0.465], [0.112, 0.43], [0.06, 0.445], [0, 0.47]]],
      [-0.63, [[0, 0.56], [0.09, 0.55], [0.135, 0.5], [0.13, 0.44], [0.07, 0.485], [0, 0.515]]],
      [-0.48, [[0, 0.54], [0.085, 0.53], [0.125, 0.475], [0.12, 0.4], [0.065, 0.45], [0, 0.48]]],
      [-0.4, [[0, 0.46], [0.05, 0.455], [0.08, 0.41], [0.076, 0.35], [0.04, 0.38], [0, 0.4]]],
    ], { nz: 28, sub: 4, caps: true }));

    // legshield: a curved apron with a soft centre ridge
    const apron = (u, v) => {
      const s = v * 2 - 1;
      const y = mix(0.29, 0.98, u);
      const w = 0.085 + 0.155 * Math.sin(Math.min(1, u * 1.18) * Math.PI * 0.82) ** 0.7 * (1 - 0.25 * u * u);
      const z = mix(-0.43, -0.52, Math.min(1, u * 1.6)) + 0.075 * s * s - 0.05 * Math.exp(-s * s * 14) * (1 - u * 0.5) + 0.07 * u * u * u;
      return V(w * s, y, z);
    };
    const front = patch(apron, 24, 26, V(0, 0.6, 1));
    p.paint(front);
    const back = patch((u, v) => apron(u, v).add(V(0, 0, 0.035)), 24, 26, V(0, 0.6, -2));
    p.add(back, 'paint');
    for (const v of [0, 1]) p.paint(patch((u, w) => apron(u, v).add(V(0, 0, w * 0.035)), 24, 1, V(0, 0.6, apron(0.5, v).z)));
    p.paint(patch((v, w) => apron(1, v).add(V(0, 0, w * 0.035)), 26, 1, V(0, 0.5, -0.45)));
    for (const v of [0.004, 0.996]) p.pbr(tube(linspace(0, 1, 24).map((u) => apron(u, v).add(V(0, 0, -0.004))), 0.0075, { seg: 40, radial: 8 }), 'chrome');
    p.pbr(tube(linspace(0.04, 0.72, 14).map((u) => apron(u, 0.5).add(V(0, 0, -0.012))), 0.007, { seg: 24, radial: 8 }), 'chrome');
    for (let i = 0; i < 4; i++) p.pbr(box(0.11 - i * 0.012, 0.008, 0.012, 0, 0.52 - i * 0.035, apron((0.52 - i * 0.035 - 0.29) / 0.69, 0.5).z - 0.008, 0.3), 'matte');
    for (const s of [-1, 1]) indicator(p, 0.16 * s, 0.74, -0.535, s, -1);
    // glovebox and hook on the inside of the shield
    p.paint(box(0.3, 0.2, 0.07, 0, 0.72, -0.43, 0.45));
    p.pbr(box(0.012, 0.035, 0.035, 0, 0.83, -0.385, 0.3), 'chrome');

    // handlebar cowl with the headlamp
    p.paint(loft([
      [-0.56, [[0, 1.075], [0.05, 1.072], [0.085, 1.045], [0.08, 1.01], [0.045, 0.99], [0, 0.99]]],
      [-0.49, [[0, 1.11], [0.1, 1.1], [0.19, 1.055], [0.16, 1.0], [0.085, 0.975], [0, 0.97]]],
      [-0.41, [[0, 1.085], [0.1, 1.078], [0.175, 1.048], [0.15, 1.01], [0.08, 0.99], [0, 0.988]]],
    ], { nz: 14, sub: 5 }));
    headlamp(p, 0, 1.035, -0.548, 0.058, { shell: 'chrome', depth: 0.5 });
    p.pbr(spin(box(0.11, 0.008, 0.05, 0, 1.108, -0.45, 0.3), 'X', 0.2), 'black');
    p.lamp(spin(box(0.05, 0.004, 0.024, 0, 1.113, -0.446, 0.1), 'X', 0.2), [0.03, 0.1, 0.12]);
    for (const s of [-1, 1]) p.pbr(tube([V(0.12 * s, 1.035, -0.45), V(0.24 * s, 1.035, -0.43)], 0.018, { seg: 2, straight: true }), 'black');
    grips(p, [0.29, 1.036, -0.385], 0.12, 0.115, 'alu');
    mirrors(p, [0.17, 1.07, -0.45], [0.3, 1.22, -0.44], { r: 0.055, stalk: 'chrome', pod: 'chrome', oval: 0.9 });
    p.pbr(tube([V(0, 0.5, -0.53), V(0, 0.99, -0.49)], 0.028, { seg: 2, straight: true }), 'black');

    // floorboard with rubber strips
    p.paint(extrude(rounded([[-0.19, -0.46, 0.05], [0.19, -0.46, 0.05], [0.19, 0.12, 0.04], [-0.19, 0.12, 0.04]]), 0.075, { plane: 'xz', bevel: 0.02 }).translate(0, 0.245, 0));
    for (let i = 0; i < 6; i++) p.pbr(box(0.026, 0.012, 0.44, -0.13 + i * 0.052, 0.287, -0.17, 0.35), 'rubber');

    // bulbous rear bodywork over the engine
    const rear = [
      [0.04, [[0, 0.57], [0.07, 0.57], [0.11, 0.5], [0.105, 0.33], [0.07, 0.24], [0, 0.23]]],
      [0.16, [[0, 0.7], [0.11, 0.695], [0.175, 0.6], [0.17, 0.36], [0.11, 0.25], [0, 0.24]]],
      [0.34, [[0, 0.72], [0.14, 0.715], [0.215, 0.61], [0.215, 0.42], [0.13, 0.36], [0, 0.35]]],
      [0.58, [[0, 0.735], [0.15, 0.73], [0.235, 0.62], [0.235, 0.47], [0.16, 0.49], [0, 0.5]]],
      [0.78, [[0, 0.73], [0.12, 0.72], [0.19, 0.63], [0.185, 0.49], [0.12, 0.45], [0, 0.45]]],
      [0.93, [[0, 0.68], [0.06, 0.672], [0.095, 0.62], [0.09, 0.53], [0.06, 0.5], [0, 0.5]]],
    ];
    const rearGeo = loft(rear, { nz: 40, sub: 6 });
    p.paint(rearGeo);
    for (const s of [-1, 1]) {
      p.pbr(outline(rearGeo, [[0.2, 0.6], [0.5, 0.63], [0.74, 0.6], [0.66, 0.51], [0.36, 0.45], [0.19, 0.47]], { axis: 'x', dir: -s, radius: 0.0035, offset: 0.002 }), 'chrome');
      p.pbr(tube([V(0.15 * s, 0.63, 0.14), V(0.238 * s, 0.645, 0.45), V(0.232 * s, 0.63, 0.66), V(0.14 * s, 0.625, 0.9)], 0.0055, { seg: 30, radial: 6 }), 'chrome');
      indicator(p, 0.14 * s, 0.53, 0.905, s, 1);
    }
    // long saddle and rear carrier
    p.pbr(loft([
      [0.03, [[0, 0.735], [0.035, 0.732], [0.062, 0.71], [0.06, 0.66], [0.035, 0.64], [0, 0.64]]],
      [0.17, [[0, 0.79], [0.09, 0.788], [0.14, 0.762], [0.132, 0.71], [0.08, 0.695], [0, 0.695]]],
      [0.42, [[0, 0.775], [0.095, 0.775], [0.152, 0.748], [0.145, 0.715], [0.085, 0.705], [0, 0.705]]],
      [0.55, [[0, 0.815], [0.09, 0.81], [0.142, 0.775], [0.135, 0.72], [0.08, 0.71], [0, 0.71]]],
      [0.72, [[0, 0.81], [0.05, 0.805], [0.085, 0.775], [0.08, 0.725], [0.045, 0.715], [0, 0.715]]],
    ], { nz: 30, sub: 4 }), 'tan');
    p.pbr(tube([V(-0.11, 0.71, 0.7), V(-0.13, 0.8, 0.86), V(-0.06, 0.805, 0.97), V(0.06, 0.805, 0.97), V(0.13, 0.8, 0.86), V(0.11, 0.71, 0.7)], 0.011, { seg: 36 }), 'chrome');
    for (let i = 0; i < 3; i++) p.pbr(rod(V(-0.115, 0.803, 0.82 + i * 0.055), V(0.115, 0.803, 0.82 + i * 0.055), 0.007), 'chrome');
    p.pbr(box(0.12, 0.075, 0.03, 0, 0.6, 0.928, 0.45), 'chrome');
    p.lamp(box(0.095, 0.052, 0.014, 0, 0.6, 0.947, 0.45), LAMP.tail);
    p.pbr(fender(B, R, R + 0.02, 0.1, 1.45, 0.14, { crown: 0.025 }), 'black');
    plate(p, 0, 0.43, 0.93, 0.18, 0.17, 0.125);
    // engine case and silencer
    p.pbr(box(0.11, 0.15, 0.42, -0.11, 0.28, 0.45, 0.5), 'satin');
    cover(p, -0.165, 0.27, 0.52, 0.085, -1, 'alu');
    p.pbr(tube([V(0.08, 0.26, 0.25), V(0.14, 0.2, 0.4), V(0.17, 0.25, 0.55)], 0.022, { seg: 16 }), 'steel');
    muffler(p, V(0.17, 0.245, 0.52), V(0.19, 0.33, 0.95), 0.038, 0.062, 'chrome');
    p.pbr(tube([V(0.19, 0.33, 0.6), V(0.2, 0.37, 0.86)], [0.014, 0.05], { seg: 6 }), 'black');
    p.pbr(tube([V(-0.06, 0.2, 0.2), V(-0.12, 0.09, 0.24)], 0.014, { seg: 2, straight: true }), 'black');

    return {
      radius: R, lean: 0.9, hood: [0, 1.48, -0.15], spot: [0, 1.03, -0.68], length: 1.85,
      body: p.build(),
      wheels: [{ at: [0, R, F], geo: make(false) }, { at: [0, R, B], geo: make(true) }],
      shadow: shadowFor(F, B, 0.5, 1.9),
      atlas: plateAtlas('DC-X7', '268.88'),
      instance({ tilt }) {
        const rider = makeRider('f07', {
          tint: { legs: '#aab4c6', shoes: '#c9a58a', hands: '#e9d9cf' }, hat: ['half', '#d9d4c4'],
        });
        tilt.add(rider.root);
        return (t, dt, { roll }) => {
          const breath = Math.sin(t * 1.7) * 0.004;
          rider.pose({
            hip: [-roll * 0.04, 0.855 + breath, 0.145],
            lean: 0.27 + Math.sin(t * 0.31) * 0.012, sway: -roll * 0.05,
            headPitch: 0.03, headRoll: -roll * 0.7, headTurn: Math.sin(t * 0.25) * 0.2 - roll * 0.25,
            handL: [-0.292, 1.05, -0.387], handR: [0.292, 1.05, -0.387],
            elbow: [0.4, -0.9, 0.2],
            footL: [-0.105, 0.375, -0.2], footR: [0.105, 0.375, -0.2], footPitch: -0.06,
            knee: 0.06, kneeUp: 0.45, footOut: 0.06,
          });
        };
      },
    };
  },
};

export const ROAD_BIKES = { cruiser, touring, classic, scooter };
