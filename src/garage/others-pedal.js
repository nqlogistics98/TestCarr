// Pedal power: a city bicycle and the Vietnamese cyclo (xích lô), pedals turning with the wheels.
import * as THREE from 'three';
import {
  Parts, V, mix, linspace, box, cyl, sphere, torus, lathe, extrude, rounded, patch, loft, tube, rod, fender,
} from './others-kit.js';
import { LAMP, canvasTexture, drawPlate, label } from './others-common.js';
import { makeRider } from './others-rider.js';

// a thin spoked bicycle wheel with a tan sidewall tyre
function cycleWheel(R, { wide = 0.036, hubR = 0.022, spokes = 28, wall = '#a7825a', rim = '#cfd3d8' } = {}) {
  const w = new Parts();
  const half = wide / 2;
  const prof = [];
  for (let i = 0; i <= 10; i++) {
    const a = -Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    prof.push([R - half + Math.cos(a) * half, Math.sin(a) * half]);
  }
  w.pbr(lathe(prof, 72), 'tyre');
  for (const s of [-1, 1]) {
    w.pbr(torus(R - wide * 0.86, 0.0075, 72, 5).rotateY(Math.PI / 2).scale(0.5, 1, 1).translate(s * half * 0.66, 0, 0), [wall, 0.75, 0]);
  }
  const rimR = R - wide - 0.004;
  w.pbr(lathe([[rimR - 0.014, -0.006], [rimR, -0.013], [rimR + 0.01, -0.01], [rimR + 0.004, 0], [rimR + 0.01, 0.01], [rimR, 0.013], [rimR - 0.014, 0.006], [rimR - 0.016, 0], [rimR - 0.014, -0.006]], 72), [rim, 0.18, 1]);
  w.pbr(lathe([[0, -0.052], [0.009, -0.05], [hubR, -0.04], [hubR, -0.034], [0.011, -0.028], [0.011, 0.028], [hubR, 0.034], [hubR, 0.04], [0.009, 0.05], [0, 0.052]], 20), 'alu');
  for (let i = 0; i < spokes; i++) {
    const side = i % 2 ? 1 : -1, a = (i / spokes) * Math.PI * 2;
    const twist = ((i >> 1) % 2 ? 1 : -1) * (Math.PI * 2 / spokes) * 6;
    const h = V(side * 0.034, Math.cos(a + twist) * hubR, Math.sin(a + twist) * hubR);
    const r = V(side * 0.003, Math.cos(a) * (rimR - 0.012), Math.sin(a) * (rimR - 0.012));
    const d = r.clone().sub(h), len = d.length();
    const g = new THREE.CylinderGeometry(0.0013, 0.0013, len, 3, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()));
    g.translate((h.x + r.x) / 2, (h.y + r.y) / 2, (h.z + r.z) / 2);
    w.pbr(g, 'chrome');
  }
  w.pbr(cyl(0.006, 0.006, 0.13, 8, { axis: 'x' }), 'steel');
  for (const s of [-1, 1]) w.pbr(cyl(0.012, 0.012, 0.012, 6, { axis: 'x', x: s * 0.062 }), 'chrome');
  // valve
  w.pbr(cyl(0.004, 0.004, 0.035, 6, { y: rimR - 0.022 }), 'alu');
  return w.build();
}

// chainring, crank arms (their own group so they can turn) and the two level pedals
function crankset(spread = 0.075, arm = 0.17) {
  const c = new Parts();
  const ring = 0.098;
  c.pbr(torus(ring, 0.005, 64, 4).rotateY(Math.PI / 2).translate(0.052, 0, 0), 'alu');
  for (let i = 0; i < 44; i++) c.pbr(new THREE.BoxGeometry(0.004, 0.009, 0.006).translate(0.052, ring + 0.007, 0).rotateX((i / 44) * Math.PI * 2), 'alu');
  for (let i = 0; i < 5; i++) c.pbr(box(0.006, ring, 0.016, 0.052, ring / 2, 0, 0.3).rotateX((i / 5) * Math.PI * 2 + 0.3), 'alu');
  c.pbr(cyl(0.028, 0.028, 0.03, 20, { axis: 'x', x: 0.052 }), 'chrome');
  c.pbr(cyl(0.012, 0.012, spread * 2, 10, { axis: 'x' }), 'steel');
  for (const s of [-1, 1]) {
    c.pbr(tube([V(spread * s, 0, 0), V(spread * s + 0.008 * s, -arm * s, 0)], (t) => [0.011, 0.016 - t * 0.005], { seg: 6, radial: 8, straight: true, up: V(0, 0, 1) }), 'alu');
    c.pbr(cyl(0.007, 0.007, 0.05, 8, { axis: 'x', x: spread * s + 0.032 * s, y: -arm * s }), 'chrome');
  }
  const pedal = (s) => {
    const p = new Parts();
    const x = s * (spread + 0.06);
    p.pbr(box(0.095, 0.022, 0.07, x, 0, 0, 0.2), 'matte');
    for (const z of [-0.028, 0.028]) p.pbr(box(0.085, 0.028, 0.006, x, 0, z, 0.1), 'alu');
    p.pbr(box(0.07, 0.014, 0.003, x, 0, 0.037, 0.2), 'amber');
    p.pbr(box(0.07, 0.014, 0.003, x, 0, -0.037, 0.2), 'amber');
    return p.build();
  };
  return { ring: c.build(), pedals: [pedal(-1), pedal(1)], arm, spread };
}

// puts a crankset at the bottom bracket and returns a function that turns it
function mountCranks(tilt, mesh, set, bb) {
  const hub = new THREE.Group();
  hub.position.set(...bb);
  tilt.add(hub);
  const spin = new THREE.Group();
  hub.add(spin);
  for (const [bin, g] of Object.entries(set.ring)) mesh(spin, g, bin);
  const pedals = set.pedals.map((geo) => {
    const p = new THREE.Group();
    for (const [bin, g] of Object.entries(geo)) mesh(p, g, bin);
    hub.add(p);
    return p;
  });
  return (angle) => {
    spin.rotation.x = angle;
    const out = [];
    for (const [i, s] of [-1, 1].entries()) {
      // the crank on side s points down at angle 0 for s = 1 and up for s = -1
      const y = -set.arm * s * Math.cos(angle), z = -set.arm * s * Math.sin(angle);
      pedals[i].position.set(0, y, z);
      pedals[i].rotation.x = -s * Math.sin(angle) * 0.22;
      out.push([y + bb[1], z + bb[2], pedals[i].rotation.x]);
    }
    return out; // [left, right] pedal height, position along z and tilt
  };
}

// chain run from the chainring back to the sprocket
function cycleChain(p, x, bb, hub, r0 = 0.098, r1 = 0.04) {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const a = Math.PI * 0.5 + (i / 8) * Math.PI; pts.push(V(x, bb[1] + Math.sin(a) * r0, bb[2] + Math.cos(a) * r0)); }
  for (let i = 0; i <= 8; i++) { const a = Math.PI * 1.5 + (i / 8) * Math.PI; pts.push(V(x, hub[1] + Math.sin(a) * r1, hub[2] + Math.cos(a) * r1)); }
  const path = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.05);
  const n = Math.floor(path.getLength() / 0.0127);
  for (let i = 0; i < n; i += 1) {
    const at = path.getPointAt(i / n), d = path.getTangentAt(i / n);
    const link = new THREE.BoxGeometry(i % 2 ? 0.006 : 0.009, 0.006, 0.0115);
    link.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d));
    link.translate(at.x, at.y, at.z);
    p.pbr(link, 'steel');
  }
  p.pbr(cyl(r1, r1, 0.004, 24, { axis: 'x', x, y: hub[1], z: hub[2] }), 'gun');
}

// a woven wicker basket
function basket(p, x, y, z, w, h, d) {
  const wick = ['#9b6b37', 0.75, 0], dark = ['#7a5029', 0.8, 0];
  const corner = (u, k) => {
    // rounded rectangle outline, u in [0,1], scaled by k
    const a = u * Math.PI * 2;
    const cx = Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) * 1.45);
    const cz = Math.sign(Math.sin(a)) * Math.min(1, Math.abs(Math.sin(a)) * 1.45);
    return [x + cx * (w / 2) * k, z + cz * (d / 2) * k];
  };
  const rows = 11;
  for (let i = 0; i <= rows; i++) {
    const t = i / rows, k = 0.82 + 0.18 * t;
    p.pbr(tube(linspace(0, 1, 36).slice(0, -1).map((u, j) => { const [a, b] = corner(u, k + (j % 2 ? 0.015 : -0.015) * (i % 2 ? 1 : -1)); return V(a, y + t * h, b); }), 0.0055, { seg: 56, radial: 4, closed: true }), i % 3 ? wick : dark);
  }
  for (let j = 0; j < 30; j++) {
    const [a0, b0] = corner(j / 30, 0.83), [a1, b1] = corner(j / 30, 1.0);
    p.pbr(rod(V(a0, y, b0), V(a1, y + h, b1), 0.0045, 5), dark);
  }
  p.pbr(tube(linspace(0, 1, 36).slice(0, -1).map((u) => { const [a, b] = corner(u, 1.02); return V(a, y + h + 0.006, b); }), 0.011, { seg: 56, radial: 6, closed: true }), dark);
  p.pbr(box(w * 0.8, 0.012, d * 0.8, x, y - 0.004, z, 0.2), dark);
}

/* ====================================================================== bicycle */
export const bicycle = {
  id: 'bicycle',
  build() {
    const R = 0.345, F = -0.56, B = 0.52;
    const BB = [0, 0.29, 0.07];
    const p = new Parts();
    const wheelGeo = cycleWheel(R);
    const joint = (a, b, r, mat = 'paint') => {
      const g = tube([V(...a), V(...b)], r, { seg: 2, radial: 14, straight: true });
      if (mat === 'paint') p.paint(g); else p.pbr(g, mat);
    };
    const seatTop = [0, 0.8, 0.21], headTop = [0, 0.85, -0.38], headLow = [0, 0.69, -0.35];
    joint(BB, seatTop, 0.018);
    joint(seatTop, headTop, 0.016);
    joint(BB, headLow, 0.021);
    joint(headLow, headTop, 0.024);
    for (const s of [-1, 1]) {
      joint([0.022 * s, BB[1], BB[2] + 0.02], [0.062 * s, R, B], 0.0105);
      joint([0.02 * s, seatTop[1] - 0.02, seatTop[2] + 0.005], [0.062 * s, R, B], 0.0085);
      // curved fork blades
      p.paint(tube([V(0.045 * s, 0.66, -0.345), V(0.052 * s, 0.52, -0.4), V(0.056 * s, 0.41, -0.5), V(0.056 * s, R, F)], (t) => 0.015 - t * 0.006, { seg: 22, radial: 10 }));
    }
    p.paint(box(0.12, 0.035, 0.05, 0, 0.665, -0.345, 0.45));
    p.pbr(cyl(0.03, 0.03, 0.016, 20, { y: headTop[1] + 0.006, z: headTop[2] - 0.001 }), 'chrome');
    p.pbr(cyl(0.03, 0.03, 0.016, 20, { y: headLow[1] - 0.006, z: headLow[2] }), 'chrome');
    p.paint(cyl(0.036, 0.036, 0.075, 20, { axis: 'x', y: BB[1], z: BB[2] }));
    // head badge and lining
    p.pbr(sphere(0.012, 0, 0.775, -0.387, 12, 8).scale(1, 1.6, 0.5).translate(0, -0.775 * 0.6, -0.1935), 'brass');

    // seat post and sprung leather saddle
    p.pbr(rod(V(0, 0.8, 0.21), V(0, 0.905, 0.235), 0.0135, 12), 'chrome');
    p.pbr(loft([
      [0.1, [[0, 0.93], [0.012, 0.928], [0.022, 0.918], [0.02, 0.905], [0.012, 0.9], [0, 0.9]]],
      [0.2, [[0, 0.93], [0.022, 0.928], [0.038, 0.912], [0.035, 0.9], [0.02, 0.895], [0, 0.895]]],
      [0.28, [[0, 0.94], [0.05, 0.936], [0.082, 0.918], [0.078, 0.898], [0.045, 0.9], [0, 0.9]]],
      [0.34, [[0, 0.938], [0.05, 0.933], [0.08, 0.912], [0.074, 0.89], [0.04, 0.895], [0, 0.895]]],
    ], { nz: 20, sub: 4 }), 'tan');
    for (let i = 0; i < 7; i++) p.pbr(sphere(0.004, -0.06 + i * 0.02, 0.9, 0.345, 6, 5), 'brass');
    for (const s of [-1, 1]) p.pbr(tube([V(0.035 * s, 0.9, 0.32), V(0.02 * s, 0.88, 0.25), V(0.012 * s, 0.9, 0.14)], 0.004, { seg: 10, radial: 5 }), 'chrome');

    // stem, swept bar, grips, brake levers, cables and a bell
    p.pbr(tube([V(0, 0.855, -0.381), V(0, 0.955, -0.4), V(0, 0.975, -0.44), V(0, 0.975, -0.47)], 0.0135, { seg: 14, radial: 10 }), 'chrome');
    for (const s of [-1, 1]) {
      p.pbr(tube([V(0, 0.975, -0.47), V(0.1 * s, 0.985, -0.47), V(0.21 * s, 1.0, -0.43), V(0.265 * s, 1.0, -0.375), V(0.285 * s, 1.0, -0.31)], 0.0105, { seg: 30, radial: 9 }), 'chrome');
      p.pbr(tube([V(0.253 * s, 1.0, -0.39), V(0.287 * s, 1.0, -0.3)], 0.0165, { seg: 6, radial: 12, straight: true }), 'tan');
      p.pbr(box(0.026, 0.03, 0.035, 0.235 * s, 1.0, -0.41, 0.4), 'black');
      p.pbr(tube([V(0.23 * s, 1.0, -0.43), V(0.255 * s, 0.975, -0.445), V(0.28 * s, 0.955, -0.4), V(0.292 * s, 0.95, -0.34)], 0.0055, { seg: 14, radial: 6 }), 'alu');
      p.pbr(tube([V(0.23 * s, 1.005, -0.425), V(0.13 * s, 1.06, -0.52), V(0.05 * s, 0.98, -0.51), V(0.03 * s, 0.82, -0.42), V(s > 0 ? 0.045 : -0.01, 0.66, s > 0 ? -0.36 : -0.3)], 0.0028, { seg: 40, radial: 4 }), 'black');
    }
    p.pbr(new THREE.SphereGeometry(0.03, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(-0.13, 0.998, -0.462), 'chrome');
    p.pbr(cyl(0.03, 0.03, 0.01, 18, { x: -0.13, y: 0.995, z: -0.462 }), 'black');

    // lamp, painted mudguards, rear rack, kickstand, reflectors
    p.pbr(lathe([[0.044, -0.028], [0.048, -0.022], [0.042, 0.01], [0.022, 0.048], [0, 0.052]], 24, 'z').translate(0, 0.775, -0.47), 'chrome');
    p.lamp(new THREE.CircleGeometry(0.04, 24).rotateY(Math.PI).translate(0, 0.775, -0.497), LAMP.head);
    p.pbr(rod(V(0, 0.72, -0.4), V(0, 0.775, -0.43), 0.006), 'chrome');
    p.paint(fender(F, R, R + 0.014, -0.75, 1.55, 0.062, { crown: 0.02, skirt: 0.008, n: 40, m: 8, thick: 0.004 }));
    p.paint(fender(B, R, R + 0.014, -0.95, 1.95, 0.062, { crown: 0.02, skirt: 0.008, n: 48, m: 8, thick: 0.004 }));
    for (const s of [-1, 1]) {
      p.pbr(rod(V(0.062 * s, R, F), V(0.034 * s, R + Math.cos(1.1) * (R + 0.016), F + Math.sin(1.1) * (R + 0.016)), 0.0035, 5), 'chrome');
      p.pbr(rod(V(0.066 * s, R, B), V(0.034 * s, R + Math.cos(1.5) * (R + 0.016), B + Math.sin(1.5) * (R + 0.016)), 0.0035, 5), 'chrome');
      p.pbr(tube([V(0.068 * s, R, B), V(0.085 * s, 0.73, 0.5), V(0.085 * s, 0.745, 0.72), V(0.0, 0.745, 0.74)], 0.0065, { seg: 24, radial: 6 }), 'black');
      p.pbr(rod(V(0.085 * s, 0.735, 0.4), V(0.085 * s, 0.745, 0.7), 0.0065), 'black');
    }
    for (let i = 0; i < 5; i++) p.pbr(rod(V(-0.085, 0.745, 0.42 + i * 0.07), V(0.085, 0.745, 0.42 + i * 0.07), 0.0055), 'black');
    p.pbr(box(0.05, 0.035, 0.012, 0, 0.71, 0.75, 0.3), 'red');
    p.lamp(box(0.036, 0.024, 0.008, 0, 0.71, 0.758, 0.3), [0.5, 0.01, 0.015]);
    p.pbr(rod(V(-0.04, BB[1] - 0.02, 0.17), V(-0.14, 0.05, 0.33), 0.01), 'alu');
    cycleChain(p, 0.052, BB, [0, R, B]);
    // chain guard
    p.paint(extrude(rounded([[-0.03, 0.385, 0.05], [0.14, 0.4, 0.02], [0.5, 0.39, 0.03], [0.52, 0.355, 0.02], [0.14, 0.34, 0.02], [0.02, 0.33, 0.04]]), 0.008, { plane: 'zy', bevel: 0.003 }).translate(0.073, 0, 0));
    basket(p, 0, 0.73, -0.66, 0.3, 0.19, 0.22);
    p.pbr(tube([V(-0.06, 0.72, -0.62), V(-0.03, 0.7, -0.45), V(0, 0.7, -0.38)], 0.006, { seg: 10 }), 'black');
    p.pbr(tube([V(0.06, 0.72, -0.62), V(0.03, 0.7, -0.45), V(0, 0.7, -0.38)], 0.006, { seg: 10 }), 'black');
    // a bunch of flowers and a paper-wrapped loaf riding in the basket
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4, r = 0.014 + (i % 7) * 0.007;
      const at = V(0.055 + Math.cos(a) * r, 0.955 + Math.sin(i * 1.7) * 0.022, -0.66 + Math.sin(a) * r);
      p.pbr(rod(V(0.05, 0.76, -0.66), at, 0.0022, 4), ['#3d6b2a', 0.8, 0]);
      p.pbr(sphere(0.0135, at.x, at.y, at.z, 8, 6).scale(1, 0.62, 1).translate(0, at.y * 0.38, 0), i % 3 === 0 ? ['#e9e2d0', 0.7, 0] : i % 3 === 1 ? ['#d8a22a', 0.7, 0] : ['#b0527a', 0.7, 0]);
    }
    p.pbr(tube([V(-0.085, 0.77, -0.62), V(-0.075, 0.95, -0.69), V(-0.06, 1.02, -0.72)], (t) => 0.028 - Math.max(0, t - 0.8) * 0.08, { seg: 12, radial: 10 }), ['#c9954f', 0.72, 0]);

    const cranks = crankset();
    return {
      radius: R, lean: 1, hood: [0, 1.6, 0.0], spot: [0, 0.78, -0.56], length: 1.75,
      body: p.build(),
      wheels: [{ at: [0, R, F], geo: wheelGeo }, { at: [0, R, B], geo: wheelGeo }],
      shadow: { boxes: [[0, 0, 0.17, 0.62, 0.28], [0, F, 0.04, 0.15, 0.7], [0, B, 0.04, 0.15, 0.7]], w: 1.4, l: 2.4 },
      paintOpts: { metal: 0.35, rough: 0.3 },
      instance({ tilt, mesh, color }) {
        const turn = mountCranks(tilt, mesh, cranks, BB);
        const rider = makeRider('m01', {
          tint: { hands: '#ffffff' }, hat: ['cycle', '#e9e7e2'],
        });
        tilt.add(rider.root);
        return (t, dt, { wheel, roll, speed }) => {
          const crank = wheel / 2.1;
          const [l, r] = turn(crank);
          const bob = Math.sin(crank * 2) * 0.008;
          rider.pose({
            hip: [Math.sin(crank) * 0.008 - roll * 0.04, 0.99 + bob, 0.235],
            lean: 0.52 + Math.min(0.08, speed * 0.008), sway: -roll * 0.06 + Math.sin(crank) * 0.025,
            headPitch: 0.04, headRoll: -roll * 0.7, headTurn: Math.sin(t * 0.21) * 0.22 - roll * 0.25,
            handL: [-0.27, 1.008, -0.352], handR: [0.27, 1.008, -0.352],
            gripL: { along: [0.34, -0.28, -0.9], palm: [0.42, -0.86, 0.28] }, gripR: { along: [-0.34, -0.28, -0.9], palm: [-0.42, -0.86, 0.28] },
            elbow: [0.5, -0.8, 0.35],
            footL: [-0.128, l[0] + 0.088, l[1] + 0.085], footR: [0.128, r[0] + 0.088, r[1] + 0.085],
            footPitchL: 0.2 - l[2], footPitchR: 0.2 - r[2], knee: 0.04, kneeUp: 0.35, footOut: 0.06,
          });
        };
      },
    };
  },
};

/* ====================================================================== cyclo */
export const cyclo = {
  id: 'cyclo',
  build() {
    const R = 0.33, F = -0.52, B = 0.98;
    const X = 0.54; // front wheels either side of the passenger
    const BB = [0, 0.39, 0.46];
    const p = new Parts();
    const front = cycleWheel(R, { wide: 0.048, spokes: 36, wall: '#1a1a1d', hubR: 0.028 });
    const frame = (pts, r, mat = 'black', opts = {}) => p.pbr(tube(pts.map((q) => V(...q)), r, { seg: 30, radial: 10, ...opts }), mat);

    // chassis: axle under the seat, long spine back to the single driven wheel
    p.pbr(rod(V(-X, R, F), V(X, R, F), 0.016, 10), 'black');
    for (const s of [-1, 1]) {
      frame([[0.2 * s, R, F], [0.21 * s, 0.47, -0.4], [0.2 * s, 0.5, -0.12]], 0.017);
      frame([[0.2 * s, 0.5, -0.12], [0.1 * s, 0.4, 0.1], [0.03 * s, BB[1], BB[2]]], 0.019);
      frame([[0.025 * s, BB[1], BB[2] + 0.02], [0.06 * s, R, B]], 0.013, 'black', { straight: true });
      frame([[0.03 * s, 0.91, 0.67], [0.062 * s, R, B]], 0.011, 'black', { straight: true });
      // handle frame rising behind the passenger seat
      frame([[0.2 * s, 0.5, -0.12], [0.26 * s, 0.84, 0.03], [0.3 * s, 1.09, 0.17]], 0.014, 'chrome');
      frame([[0.09 * s, 0.44, 0.03], [0.1 * s, 0.82, 0.1], [0.12 * s, 1.11, 0.175]], 0.01, 'chrome');
    }
    frame([[0, 0.45, 0.07], [0, BB[1], BB[2]]], 0.022, 'black', { straight: true });
    frame([[0, BB[1], BB[2]], [0, 0.95, 0.69]], 0.019, 'black', { straight: true });
    frame([[0, 0.45, 0.07], [0, 0.64, 0.4], [0, 0.84, 0.64]], 0.014);
    // driver's cross bar with rubber grips and a bell
    frame([[-0.4, 1.11, 0.22], [-0.3, 1.11, 0.18], [0, 1.115, 0.17], [0.3, 1.11, 0.18], [0.4, 1.11, 0.22]], 0.0135, 'chrome');
    for (const s of [-1, 1]) p.pbr(tube([V(0.3 * s, 1.11, 0.18), V(0.41 * s, 1.11, 0.225)], 0.019, { seg: 4, straight: true }), 'rubber');
    p.pbr(new THREE.SphereGeometry(0.034, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0.2, 1.13, 0.175), 'chrome');
    // saddle on its post
    p.pbr(rod(V(0, 0.95, 0.69), V(0, 1.005, 0.72), 0.013), 'chrome');
    p.pbr(loft([
      [0.6, [[0, 1.040], [0.012, 1.038], [0.025, 1.025], [0.022, 1.010], [0.012, 1.005], [0, 1.005]]],
      [0.72, [[0, 1.045], [0.055, 1.040], [0.09, 1.023], [0.085, 1.002], [0.05, 1.002], [0, 1.002]]],
      [0.84, [[0, 1.040], [0.055, 1.035], [0.085, 1.015], [0.08, 0.992], [0.045, 0.998], [0, 0.998]]],
    ], { nz: 16, sub: 4 }), 'leather');
    for (const s of [-1, 1]) p.pbr(tube([V(0.045 * s, 1.000, 0.82), V(0.03 * s, 0.975, 0.75)], 0.012, { seg: 6 }), 'steel');
    cycleChain(p, 0.055, BB, [0, R, B]);
    p.pbr(fender(B, R, R + 0.02, -0.7, 1.85, 0.085, { crown: 0.022, skirt: 0.01, n: 40, m: 8, thick: 0.004 }), 'black');
    p.pbr(box(0.06, 0.04, 0.012, 0, 0.56, 1.335, 0.3), 'red');

    // wheel arches over the front wheels, with their painted side skirts
    for (const s of [-1, 1]) {
      const g = fender(F, R, R + 0.028, -1.15, 1.35, 0.1, { crown: 0.02, skirt: 0.018, n: 40, m: 8 });
      p.paint(g.translate(X * s, 0, 0));
      p.pbr(tube(linspace(-1.15, 1.35, 30).map((a) => V(X * s + 0.052 * s, R + Math.cos(a) * (R + 0.035), F + Math.sin(a) * (R + 0.035))), 0.007, { seg: 40, radial: 6 }), 'chrome');
      p.pbr(rod(V((X - 0.05) * s, R, F), V((X - 0.06) * s, R + 0.34, F + 0.04), 0.008), 'black');
      p.pbr(cyl(0.035, 0.035, 0.05, 16, { axis: 'x', x: (X + 0.055) * s, y: R, z: F }), 'chrome');
    }

    // passenger tub: curved sides rising into arm rests and a high padded back
    const tubSide = (u, v) => {
      const z = mix(-0.8, 0.02, u);
      const lo = 0.44, hi = 0.6 + 0.19 * Math.min(1, u * 2.2) + 0.2 * Math.max(0, u - 0.72) / 0.28;
      const y = mix(lo, hi, v);
      const x = 0.33 + 0.045 * Math.sin(v * Math.PI) - 0.02 * u;
      return V(x, y, z);
    };
    for (const s of [-1, 1]) {
      p.paint(patch((u, v) => { const q = tubSide(u, v); q.x *= s; return q; }, 24, 8, V(0, 0.7, -0.4)));
      p.paint(patch((u, v) => { const q = tubSide(u, v); q.x = (q.x - 0.035) * s; return q; }, 24, 8, V(s * 2, 0.7, -0.4)));
      const rim = linspace(0, 1, 26).map((u) => { const q = tubSide(u, 1); return V((q.x - 0.018) * s, q.y, q.z); });
      p.pbr(tube(rim, 0.025, { seg: 40, radial: 10 }), 'tan');
      p.pbr(tube(linspace(0, 1, 20).map((u) => { const q = tubSide(u, 0.55); return V((q.x + 0.004) * s, q.y, q.z); }), 0.0045, { seg: 30, radial: 5 }), 'brass');
      p.pbr(tube([V(0.315 * s, 0.6, -0.8), V(0.315 * s, 0.44, -0.8)], 0.018, { seg: 2, straight: true }), 'chrome');
    }
    p.paint(box(0.66, 0.05, 0.84, 0, 0.45, -0.39, 0.4));
    p.paint(patch((u, v) => V(mix(-0.33, 0.33, u), mix(0.45, 1.01, v), 0.0 + 0.1 * v + 0.05 * Math.sin(u * Math.PI)), 16, 12, V(0, 0.7, -1)));
    p.paint(patch((u, v) => V(mix(-0.33, 0.33, u), mix(0.45, 1.01, v), 0.03 + 0.1 * v + 0.05 * Math.sin(u * Math.PI)), 16, 12, V(0, 0.7, 2)));
    p.pbr(box(0.58, 0.1, 0.48, 0, 0.53, -0.32, 0.45), ['#7d1b1f', 0.62, 0]);
    p.pbr(box(0.56, 0.45, 0.085, 0, 0.77, -0.03, 0.45).rotateX(0.0), ['#7d1b1f', 0.62, 0]);
    for (let i = 0; i < 5; i++) p.pbr(box(0.008, 0.42, 0.012, -0.2 + i * 0.1, 0.77, -0.078, 0.4), ['#6a1519', 0.6, 0]);
    p.pbr(tube([V(-0.33, 1.0, 0.11), V(-0.22, 1.04, 0.13), V(0, 1.05, 0.15), V(0.22, 1.04, 0.13), V(0.33, 1.0, 0.11)], 0.022, { seg: 30, radial: 10 }), 'brass');
    // footboard and the curved nose plate with a lamp
    p.pbr(box(0.56, 0.035, 0.34, 0, 0.255, -0.99, 0.4), 'satin');
    for (let i = 0; i < 6; i++) p.pbr(box(0.5, 0.008, 0.02, 0, 0.276, -1.12 + i * 0.052, 0.3), 'alu');
    p.paint(patch((u, v) => {
      const s = u * 2 - 1;
      return V(s * 0.3 * (1 - 0.18 * v * v), mix(0.22, 0.46, v), -1.17 - 0.06 * (1 - s * s) + 0.04 * v);
    }, 20, 8, V(0, 0.35, -0.8)));
    p.pbr(tube([V(-0.3, 0.23, -1.17), V(-0.15, 0.21, -1.215), V(0, 0.205, -1.23), V(0.15, 0.21, -1.215), V(0.3, 0.23, -1.17)], 0.015, { seg: 30 }), 'chrome');
    for (const s of [-1, 1]) {
      frame([[0.28 * s, 0.45, -0.78], [0.29 * s, 0.26, -0.86], [0.27 * s, 0.25, -1.14]], 0.014, 'black');
    }
    p.pbr(lathe([[0.039, -0.025], [0.043, -0.02], [0.038, 0.005], [0.025, 0.04], [0, 0.045]], 20, 'z').translate(0, 0.38, -1.235), 'chrome');
    p.lamp(new THREE.CircleGeometry(0.034, 20).rotateY(Math.PI).translate(0, 0.38, -1.262), LAMP.head);

    // folding hood, lowered to the shoulder behind the passenger
    const rib = (a, r = 0.42) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const t = (i / 16) * Math.PI;
        const lift = Math.sin(t) * r;
        pts.push(V(Math.cos(t) * 0.37, 0.93 + lift * Math.cos(a), 0.05 + lift * Math.sin(a)));
      }
      return pts;
    };
    const fabric = ['#1f3d2e', 0.82, 0];
    for (let k = 0; k < 3; k++) {
      const a0 = 0.45 + k * 0.36, a1 = a0 + 0.36;
      const A = rib(a0), B1 = rib(a1);
      const mid = rib(a0 + 0.18, 0.385);
      const rows = [A, mid, B1];
      const hood = patch((u, v) => {
        const j = Math.round(v * 16), i = u * 2;
        const lo = Math.floor(Math.min(i, 1.999)), f = i - lo;
        return rows[lo][j].clone().lerp(rows[lo + 1][j], f);
      }, 8, 16, V(0, 0.8, 0.0));
      p.pbr(hood, fabric);
      p.pbr(patch((u, v) => {
        const j = Math.round(v * 16), i = u * 2;
        const lo = Math.floor(Math.min(i, 1.999)), f = i - lo;
        return rows[lo][j].clone().lerp(rows[lo + 1][j], f).add(V(0, -0.008, -0.008));
      }, 8, 16, V(0, 3, 3)), fabric);
    }
    for (const a of [0.45, 0.81, 1.17, 1.53]) p.pbr(tube(rib(a), 0.01, { seg: 24, radial: 6 }), 'black');
    p.pbr(tube(rib(0.45).map((q) => q.add(V(0, -0.02, -0.006))), 0.006, { seg: 24, radial: 5 }), 'brass');
    for (const s of [-1, 1]) p.pbr(sphere(0.03, 0.372 * s, 0.93, 0.05, 12, 8), 'chrome');

    const cranks = crankset(0.085, 0.17);
    return {
      radius: R, lean: 0.25, hood: [0, 1.78, 0.45], spot: [0, 0.4, -1.3], length: 2.65,
      body: p.build(),
      wheels: [
        { at: [-X, R, F], geo: front }, { at: [X, R, F], geo: front }, { at: [0, R, B], geo: front },
      ],
      shadow: { boxes: [[0, -0.5, 0.5, 0.75, 0.42], [-X, F, 0.05, 0.16, 0.7], [X, F, 0.05, 0.16, 0.7], [0, B, 0.05, 0.16, 0.7], [0, 0.5, 0.2, 0.6, 0.25]], w: 2.2, l: 3.4 },
      paintOpts: { metal: 0.25, rough: 0.34 },
      instance({ tilt, mesh }) {
        const turn = mountCranks(tilt, mesh, cranks, BB);
        const driver = makeRider('m09', {
          tint: { top: '#8fa0bb', legs: '#77727a', hands: '#ffffff' }, hat: ['pith', '#5d6b3c'], crop: true,
        });
        const guest = makeRider('f07', { hat: ['nonla', '#7a2440'] });
        tilt.add(driver.root, guest.root);
        return (t, dt, { wheel, turn: yaw }) => {
          const crank = wheel / 2.0;
          const [l, r] = turn(crank);
          driver.pose({
            hip: [Math.sin(crank) * 0.022, 1.07 + Math.sin(crank * 2) * 0.01, 0.73],
            lean: 0.55, sway: Math.sin(crank) * 0.07,
            headPitch: -0.04, headTurn: Math.sin(t * 0.19) * 0.3 - (yaw ?? 0),
            handL: [-0.355, 1.11, 0.202], handR: [0.355, 1.11, 0.202],
            gripL: { along: [0.3, -0.35, -0.89], palm: [0.1, -0.93, 0.35] }, gripR: { along: [-0.3, -0.35, -0.89], palm: [-0.1, -0.93, 0.35] },
            elbow: [0.45, -0.85, 0.3],
            footL: [-0.138, l[0] + 0.09, l[1] + 0.085], footR: [0.138, r[0] + 0.09, r[1] + 0.085],
            footPitchL: 0.22 - l[2], footPitchR: 0.22 - r[2], knee: 0.06, kneeUp: 0.4,
          });
          // the passenger sits back and looks about at the street
          guest.pose({
            hip: [0.0, 0.665, -0.24],
            lean: -0.2, headPitch: 0.04 + Math.sin(t * 0.23) * 0.05,
            headTurn: Math.sin(t * 0.13) * 0.55 + Math.sin(t * 0.31) * 0.15,
            handL: [-0.06, 0.73, -0.46], handR: [0.075, 0.74, -0.45],
            gripL: { along: [0.55, -0.2, -0.82], palm: [0.1, -1, 0.1] }, gripR: { along: [-0.55, -0.2, -0.82], palm: [-0.1, -1, 0.1] },
            elbow: [0.6, -0.7, 0.4],
            footL: [-0.11, 0.37, -0.93], footR: [0.11, 0.37, -0.93], footPitch: 0.0,
            knee: 0.0, kneeUp: 1.0, footOut: 0.06, pelvis: 0.8,
          });
        };
      },
    };
  },
};

export const PEDALS = { bicycle, cyclo };
