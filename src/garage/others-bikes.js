// Five original two-wheelers with engines: sport, cruiser, tourer, classic and a step-through scooter.
import * as THREE from 'three';
import {
  Parts, V, mix, linspace, box, cyl, sphere, torus, lathe, extrude, rounded, patch, loft, tube, rod, spring, fender,
  bikeTyre, spokedWheel, castWheel, disc, curve, project, outline, spin, mirrorX,
} from './others-kit.js';
import { LAMP, canvasTexture, drawPlate, label } from './others-common.js';
import { makeRider } from './others-rider.js';

const PLATE = [512, 384];
const plateAtlas = (l1, l2) => () => canvasTexture(PLATE[0], PLATE[1], (g) => drawPlate(g, 0, 0, 512, 384, [l1, l2]));

// rear number plate with its hanger and lamp
function plate(p, x, y, z, tilt = 0.12, w = 0.19, h = 0.14) {
  const g = label(w, h, [0, 0, 512, 384], PLATE);
  g.rotateX(-tilt).translate(x, y, z);
  p.add(g, 'decal');
  p.pbr(box(w + 0.012, h + 0.012, 0.006, 0, 0, -0.006, 0.3).rotateX(-tilt).translate(x, y, z), 'black');
}

// round mirror or faired pod on a bent stalk
function mirrors(p, from, to, { r = 0.055, stalk = 'black', pod = 'paint', oval = 0.62 } = {}) {
  for (const s of [-1, 1]) {
    const a = V(from[0] * s, from[1], from[2]), b = V(to[0] * s, to[1], to[2]);
    const mid = a.clone().lerp(b, 0.55).add(V(0.02 * s, 0.03, 0));
    p.pbr(tube([a, mid, b.clone().add(V(-0.01 * s, -0.01, -0.01))], 0.0075, { seg: 14, radial: 7 }), stalk);
    const shell = new THREE.SphereGeometry(r, 20, 14).scale(1.12, oval + 0.1, 0.55).translate(b.x, b.y, b.z - 0.004);
    if (pod === 'paint') p.paint(shell); else p.pbr(shell, pod);
    p.pbr(new THREE.CircleGeometry(r * 0.93, 24).scale(1.1, oval + 0.06, 1).translate(b.x, b.y, b.z + r * 0.52), ['#9fb0c4', 0.02, 1]);
    p.pbr(torus(r * 0.95, 0.005, 28, 6).scale(1.1, oval + 0.06, 1).translate(b.x, b.y, b.z + r * 0.5), 'black');
  }
}

function indicator(p, x, y, z, s, dir = -1) {
  p.pbr(rod(V(x - 0.04 * s, y, z), V(x, y, z), 0.008), 'black');
  p.pbr(sphere(0.022, 0, 0, 0, 14, 10).scale(1.3, 1, 1.25).translate(x + 0.012 * s, y, z), 'satin');
  p.lamp(new THREE.SphereGeometry(0.019, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(dir * Math.PI / 2).scale(1.25, 0.95, 0.8).translate(x + 0.012 * s, y, z + dir * 0.022), LAMP.amber);
}

// hand grip with bar end and lever
function grips(p, at, angle = 0.12, len = 0.125, lever = 'alu') {
  for (const s of [-1, 1]) {
    const c = V(at[0] * s, at[1], at[2]);
    const dir = V(s, 0, Math.sin(angle)).normalize();
    const a = c.clone().addScaledVector(dir, -len / 2), b = c.clone().addScaledVector(dir, len / 2);
    p.pbr(tube([a, b], 0.0175, { seg: 6, radial: 12, straight: true }), 'rubber');
    for (let i = 0; i < 7; i++) p.pbr(torus(0.0176, 0.0017, 12, 4).rotateY(Math.PI / 2).translate(mix(a.x, b.x, (i + 0.7) / 7.4), c.y, mix(a.z, b.z, (i + 0.7) / 7.4)), 'matte');
    p.pbr(sphere(0.019, b.x + 0.004 * s, b.y, b.z), 'chrome');
    // control block and lever in front of the fingers
    const inner = a.clone().addScaledVector(dir, -0.022);
    p.pbr(box(0.036, 0.042, 0.044, inner.x, inner.y, inner.z, 0.35), 'black');
    p.pbr(tube([inner.clone().add(V(0, 0.006, -0.02)), inner.clone().add(V(0.04 * s, 0.004, -0.058)), b.clone().add(V(-0.01 * s, -0.006, -0.05))], (t) => [0.0085 - t * 0.003, 0.005], { seg: 14, radial: 6 }), lever);
    p.pbr(sphere(0.007, b.x - 0.008 * s, b.y - 0.006, b.z - 0.05), lever);
  }
}

// chain round two sprockets on the left side
function chain(p, x, front, rear, r0, r1) {
  const [z0, y0] = front, [z1, y1] = rear;
  const pts = [];
  for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.5 + (i / 10) * Math.PI; pts.push(V(x, y0 + Math.sin(a) * r0, z0 + Math.cos(a) * r0)); }
  for (let i = 0; i <= 10; i++) { const a = Math.PI * 1.5 + (i / 10) * Math.PI; pts.push(V(x, y1 + Math.sin(a) * r1, z1 + Math.cos(a) * r1)); }
  const path = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1);
  const len = path.getLength(), n = Math.floor(len / 0.019);
  for (let i = 0; i < n; i++) {
    const t = i / n, at = path.getPointAt(t), d = path.getTangentAt(t);
    const link = new THREE.BoxGeometry(i % 2 ? 0.011 : 0.017, 0.009, 0.0175);
    link.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d));
    link.translate(at.x, at.y, at.z);
    p.pbr(link, 'gun');
  }
  // front sprocket cover
  p.pbr(cyl(r0 * 1.25, r0 * 1.25, 0.025, 20, { axis: 'x', x: x - 0.006, y: y0, z: z0 }), 'satin');
}

function sprocket(p, x, r) {
  p.pbr(lathe([[r * 0.45, -0.003], [r, -0.003], [r, 0.003], [r * 0.45, 0.003], [r * 0.45, -0.003]], 44).translate(x, 0, 0), 'steel');
  for (let i = 0; i < 38; i++) p.pbr(box(0.006, 0.01, 0.007, x, r + 0.003, 0, 0.2).rotateX((i / 38) * Math.PI * 2), 'steel');
  for (let i = 0; i < 6; i++) p.pbr(cyl(r * 0.13, r * 0.13, 0.008, 10, { axis: 'x', x }).translate(0, Math.cos((i / 6) * Math.PI * 2) * r * 0.68, Math.sin((i / 6) * Math.PI * 2) * r * 0.68), 'matte');
}

// exposed air-cooled cylinder: stacked fins with a head and rocker cover
function cylinderFins(p, base, dir, { r = 0.085, len = 0.2, fins = 9, mat = 'satin', edge = 'alu' } = {}) {
  const d = dir.clone().normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d);
  const put = (g, t, m) => { g.applyQuaternion(q); const at = base.clone().addScaledVector(d, t); g.translate(at.x, at.y, at.z); p.pbr(g, m); };
  put(cyl(r * 0.62, r * 0.62, len, 20), len / 2, mat);
  for (let i = 0; i < fins; i++) {
    const t = (i + 0.4) * (len / fins), k = 1 - 0.16 * Math.abs(i / (fins - 1) - 0.55);
    put(lathe([[r * 0.6, -0.004], [r * k, -0.0028], [r * k + 0.002, 0], [r * k, 0.0028], [r * 0.6, 0.004]], 18, 'y'), t, mat);
    put(torus(r * k + 0.001, 0.0016, 18, 3).rotateX(Math.PI / 2), t, edge);
  }
  put(lathe([[0, 0], [r * 0.8, 0], [r * 0.82, 0.03], [r * 0.6, 0.055], [r * 0.3, 0.066], [0, 0.068]], 24, 'y'), len, 'chrome');
  for (let i = 0; i < 4; i++) put(cyl(0.007, 0.007, 0.012, 6).translate(Math.cos((i / 4) * Math.PI * 2 + 0.7) * r * 0.55, 0, Math.sin((i / 4) * Math.PI * 2 + 0.7) * r * 0.55), len + 0.055, 'alu');
}

// round engine side cover with bolt circle
function cover(p, x, y, z, r, s, mat = 'alu') {
  const disc_ = lathe([[0, 0.04], [r * 0.45, 0.038], [r * 0.78, 0.028], [r * 0.92, 0.012], [r, 0.008], [r, -0.01], [0, -0.01]], 32);
  p.pbr((s < 0 ? mirrorX(disc_) : disc_).translate(x, y, z), mat);
  p.pbr(torus(r * 0.62, 0.004, 32, 5).rotateY(Math.PI / 2).translate(x + s * 0.033, y, z), 'gun');
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    p.pbr(cyl(0.0065, 0.0065, 0.016, 6, { axis: 'x', x: x + s * 0.014, y: y + Math.cos(a) * r * 0.86, z: z + Math.sin(a) * r * 0.86 }), 'chrome');
  }
}

// muffler swept along the exhaust direction with a dark outlet
function muffler(p, a, b, r0, r1, mat = 'chrome') {
  const d = b.clone().sub(a), len = d.length();
  d.normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d);
  const put = (g, m) => { g.applyQuaternion(q); g.translate(a.x, a.y, a.z); p.pbr(g, m); };
  put(lathe([[0, 0], [r0 * 0.6, 0.002], [r0, 0.05], [r1, len - 0.05], [r1 * 0.96, len - 0.012], [r1 * 0.8, len], [r1 * 0.55, len - 0.004]], 28, 'y'), mat);
  put(torus(r1 * 0.985, 0.005, 28, 6).rotateX(Math.PI / 2).translate(0, len - 0.04, 0), 'steel');
  put(torus(r0 * 0.94, 0.005, 28, 6).rotateX(Math.PI / 2).translate(0, 0.07, 0), 'steel');
  put(cyl(r1 * 0.56, r1 * 0.56, 0.05, 20).translate(0, len - 0.03, 0), 'matte');
  put(torus(r1 * 0.56, 0.006, 24, 6).rotateX(Math.PI / 2).translate(0, len - 0.004, 0), 'gun');
}

// front fork leg pair from the axle up to the triple clamps
function fork(p, axle, top, spread, { upper = 'black', lower = 'chrome', rU = 0.028, rL = 0.022, split = 0.55 } = {}) {
  for (const s of [-1, 1]) {
    const a = V(spread * s, axle[0], axle[1]), b = V(spread * s, top[0], top[1]);
    const m = a.clone().lerp(b, split);
    p.pbr(tube([a, m], rL, { seg: 2, radial: 16, straight: true }), lower);
    p.pbr(tube([a.clone().lerp(b, split - 0.04), b], rU, { seg: 2, radial: 18, straight: true }), upper);
    p.pbr(torus(rU + 0.001, 0.004, 20, 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize())).translate(...a.clone().lerp(b, split - 0.04).toArray()), 'gun');
    p.pbr(box(0.05, 0.06, 0.06, a.x, a.y, a.z, 0.4), upper === 'chrome' ? 'alu' : upper);
    p.pbr(cyl(0.012, 0.012, 0.012, 8, { axis: 'x', x: a.x + 0.028 * s, y: a.y, z: a.z }), 'chrome');
    p.pbr(cyl(rU * 0.75, rU * 0.9, 0.018, 12, { x: b.x, y: b.y + 0.008, z: b.z }), 'alu');
  }
  const d = V(0, top[0] - axle[0], top[1] - axle[1]).normalize();
  for (const t of [0, 0.17]) {
    const at = V(0, top[0], top[1]).addScaledVector(d, -t);
    p.pbr(box(spread * 2 + 0.075, 0.032, 0.085, at.x, at.y - 0.02, at.z + 0.008, 0.45), 'gun');
  }
}

function headlamp(p, x, y, z, r, { shell = 'chrome', depth = 1.2 } = {}) {
  const body = new THREE.SphereGeometry(r, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55).rotateX(Math.PI / 2).scale(1, 1, depth).translate(x, y, z);
  if (shell === 'paint') p.paint(body); else p.pbr(body, shell);
  p.pbr(torus(r * 0.985, r * 0.075, 36, 8).translate(x, y, z - 0.008), 'chrome');
  p.pbr(new THREE.CircleGeometry(r * 0.95, 32).rotateY(Math.PI).translate(x, y, z - 0.004), ['#d9dee5', 0.06, 1]);
  p.lamp(new THREE.CircleGeometry(r * 0.42, 24).rotateY(Math.PI).translate(x, y - r * 0.1, z - 0.012), LAMP.head);
  p.lamp(torus(r * 0.62, r * 0.028, 36, 6).translate(x, y, z - 0.012), LAMP.drl);
  p.add(new THREE.SphereGeometry(r * 0.95, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.3).rotateX(-Math.PI / 2).scale(1, 1, 0.55).translate(x, y, z + r * 0.34), 'glass');
}

const shadowFor = (z0, z1, w, len) => ({ boxes: [[0, (z0 + z1) / 2, w * 0.55, len * 0.5, 0.45], [0, z0, 0.07, 0.17, 0.8], [0, z1, 0.09, 0.17, 0.8]], w: 2, l: len + 1 });

// spoked or cast wheel with its brake hardware
function wheel(build) {
  const p = new Parts();
  build(p);
  return p.build();
}

/* ====================================================================== sport */
const sport = {
  id: 'sport-bike',
  build() {
    const R = 0.305, F = -0.7, B = 0.7;
    const p = new Parts();
    const front = wheel((w) => {
      bikeTyre(R, 0.115, w, { rim: 0.222 });
      castWheel(w, { rimR: 0.222, width: 0.092, n: 5, mat: 'gun', accent: 'red' });
      for (const x of [-0.066, 0.066]) disc(w, 0.158, x);
    });
    const rear = wheel((w) => {
      bikeTyre(R, 0.182, w, { rim: 0.222 });
      castWheel(w, { rimR: 0.222, width: 0.15, n: 5, mat: 'gun', accent: 'red' });
      disc(w, 0.11, 0.09);
      sprocket(w, -0.092, 0.1);
    });

    // inverted front fork, clip-on bars
    fork(p, [R, F], [0.83, -0.45], 0.1, { upper: 'brass', lower: 'chrome', rU: 0.029, rL: 0.022, split: 0.42 });
    for (const s of [-1, 1]) p.pbr(tube([V(0.1 * s, 0.835, -0.45), V(0.19 * s, 0.84, -0.42), V(0.25 * s, 0.84, -0.4)], 0.015, { seg: 8 }), 'gun');
    grips(p, [0.305, 0.84, -0.385], 0.1);
    for (const s of [-1, 1]) {
      // radial calipers
      const c = box(0.045, 0.11, 0.07, 0.093 * s, 0.36, F + 0.135, 0.3);
      p.pbr(c, 'red');
      for (const dy of [-0.03, 0.03]) p.pbr(cyl(0.008, 0.008, 0.05, 6, { axis: 'x', x: 0.095 * s, y: 0.36 + dy, z: F + 0.135 }), 'alu');
    }
    p.paint(fender(F, R, R + 0.016, -0.85, 0.95, 0.135, { crown: 0.038, skirt: 0.03 }));
    for (const s of [-1, 1]) p.paint(box(0.014, 0.17, 0.09, 0.076 * s, 0.53, F + 0.08, 0.45).rotateX(0.0));

    // nose and upper fairing
    const nose = [
      [-0.93, [[0, 0.805], [0.028, 0.8], [0.052, 0.777], [0.05, 0.745], [0.03, 0.725], [0, 0.72]]],
      [-0.875, [[0, 0.875], [0.07, 0.86], [0.128, 0.805], [0.12, 0.73], [0.078, 0.695], [0, 0.69]]],
      [-0.73, [[0, 0.935], [0.11, 0.92], [0.195, 0.83], [0.195, 0.705], [0.135, 0.668], [0, 0.662]]],
      [-0.6, [[0, 0.93], [0.118, 0.92], [0.222, 0.805], [0.222, 0.62], [0.16, 0.57], [0, 0.562]]],
      [-0.5, [[0, 0.875], [0.105, 0.87], [0.228, 0.772], [0.226, 0.55], [0.165, 0.5], [0, 0.49]]],
    ];
    const noseGeo = loft(nose, { nz: 22, sub: 5, crease: [2] });
    p.paint(noseGeo);
    // side fairing panels and belly pan
    const flank = [
      [-0.56, [[0, 0.74], [0.16, 0.75], [0.222, 0.73], [0.224, 0.6], [0.16, 0.54], [0, 0.53]]],
      [-0.4, [[0, 0.7], [0.17, 0.72], [0.232, 0.69], [0.225, 0.47], [0.165, 0.39], [0, 0.38]]],
      [-0.2, [[0, 0.62], [0.16, 0.65], [0.212, 0.6], [0.185, 0.36], [0.13, 0.25], [0, 0.23]]],
      [-0.03, [[0, 0.52], [0.13, 0.55], [0.172, 0.49], [0.152, 0.33], [0.11, 0.23], [0, 0.21]]],
    ];
    p.paint(loft(flank, { nz: 20, sub: 5, crease: [2] }));
    const belly = [
      [-0.34, [[0, 0.3], [0.085, 0.3], [0.115, 0.26], [0.1, 0.19], [0.06, 0.165], [0, 0.16]]],
      [-0.1, [[0, 0.33], [0.13, 0.32], [0.158, 0.26], [0.132, 0.16], [0.08, 0.135], [0, 0.13]]],
      [0.12, [[0, 0.31], [0.115, 0.3], [0.138, 0.25], [0.112, 0.175], [0.07, 0.155], [0, 0.152]]],
      [0.22, [[0, 0.28], [0.06, 0.28], [0.075, 0.25], [0.06, 0.21], [0.04, 0.2], [0, 0.2]]],
    ];
    p.add(loft(belly, { nz: 16, sub: 4, crease: [2] }), 'paint2');
    // vents cut into each flank and a pinstripe along the crease
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const z = -0.37 + i * 0.055;
        p.pbr(spin(box(0.012, 0.13 - i * 0.02, 0.02, 0.228 * s - i * 0.008 * s, 0.56 - i * 0.012, z, 0.4), 'X', -0.5), 'matte');
      }
      p.pbr(tube([V(0.05 * s, 0.776, -0.93), V(0.132 * s, 0.805, -0.875), V(0.2 * s, 0.83, -0.73), V(0.227 * s, 0.804, -0.6), V(0.233 * s, 0.775, -0.5)], 0.0045, { seg: 40, radial: 5 }), 'white');
      p.pbr(tube([V(0.226 * s, 0.728, -0.54), V(0.237 * s, 0.69, -0.4), V(0.215 * s, 0.598, -0.2), V(0.176 * s, 0.49, -0.04)], 0.0045, { seg: 30, radial: 5 }), 'white');
    }
    // two angular headlamps laid into the nose, LED eyebrows and a ram-air mouth between them
    for (const s of [-1, 1]) {
      const lens = [[0.016 * s, 0.77], [0.07 * s, 0.792], [0.15 * s, 0.812], [0.135 * s, 0.77], [0.085 * s, 0.742], [0.03 * s, 0.748]];
      p.pbr(project(noseGeo, lens, { offset: 0.004, step: 0.012 }), ['#20252c', 0.04, 0.9]);
      p.pbr(outline(noseGeo, lens, { radius: 0.0045, step: 0.012 }), 'black');
      p.lamp(project(noseGeo, [[0.035 * s, 0.768], [0.078 * s, 0.78], [0.084 * s, 0.76], [0.046 * s, 0.754]], { offset: 0.008, step: 0.008 }), LAMP.head);
      p.lamp(project(noseGeo, [[0.022 * s, 0.783], [0.142 * s, 0.814], [0.14 * s, 0.806], [0.024 * s, 0.776]], { offset: 0.009, step: 0.01 }), LAMP.drl);
      p.pbr(project(noseGeo, [[0.07 * s, 0.722], [0.175 * s, 0.77], [0.17 * s, 0.73], [0.11 * s, 0.7]], { offset: 0.003 }), 'matte');
    }
    p.pbr(project(noseGeo, [[-0.042, 0.744], [0.042, 0.744], [0.026, 0.712], [-0.026, 0.712]], { offset: 0.003, step: 0.012 }), 'matte');
    // bubble windscreen
    const screen = (u, v) => {
      const t = u, s = v * 2 - 1;
      const w = mix(0.118, 0.052, t * t);
      const z = mix(-0.745, -0.5, t) + 0.085 * s * s * (1 - 0.3 * t);
      const y = mix(0.928, 1.135, Math.sin(t * Math.PI * 0.5) * 0.9 + t * 0.1) - 0.05 * s * s - 0.02 * t * s * s;
      return V(w * s * (1 + 0.06 * Math.sin(t * Math.PI)), y, z);
    };
    p.add(patch(screen, 16, 16), 'glass');
    p.pbr(tube(linspace(0, 1, 30).map((v) => screen(0.995, v)), 0.0045, { seg: 40, radial: 5 }), 'black');
    for (const v of [0.002, 0.998]) p.pbr(tube(linspace(0, 1, 12).map((u) => screen(u, v)), 0.005, { seg: 20, radial: 5 }), 'black');
    // cockpit: dash with a lit screen
    p.pbr(spin(box(0.17, 0.035, 0.1, 0, 0.885, -0.55, 0.35), 'X', 0.35), 'black');
    p.lamp(spin(box(0.07, 0.003, 0.035, 0, 0.906, -0.545, 0.1), 'X', 0.35), [0.02, 0.07, 0.1]);
    mirrors(p, [0.13, 0.9, -0.66], [0.3, 0.985, -0.63], { r: 0.05, oval: 0.55 });
    for (const s of [-1, 1]) p.pbr(tube([V(0.262 * s, 0.968, -0.664), V(0.31 * s, 0.975, -0.666), V(0.348 * s, 0.988, -0.652)], 0.0055, { seg: 10, radial: 6 }), 'amber');

    // fuel tank
    const tank = [
      [-0.43, [[0, 0.885], [0.07, 0.878], [0.11, 0.84], [0.1, 0.8], [0.05, 0.78], [0, 0.78]]],
      [-0.3, [[0, 0.972], [0.105, 0.955], [0.172, 0.87], [0.16, 0.74], [0.09, 0.7], [0, 0.7]]],
      [-0.14, [[0, 0.992], [0.11, 0.975], [0.178, 0.868], [0.165, 0.735], [0.09, 0.7], [0, 0.7]]],
      [0.0, [[0, 0.95], [0.085, 0.93], [0.14, 0.84], [0.132, 0.74], [0.075, 0.71], [0, 0.71]]],
      [0.13, [[0, 0.87], [0.055, 0.862], [0.09, 0.815], [0.085, 0.755], [0.05, 0.735], [0, 0.735]]],
    ];
    p.paint(loft(tank, { nz: 30, sub: 6 }));
    p.pbr(cyl(0.045, 0.05, 0.014, 28, { x: 0, y: 0.993, z: -0.18 }), 'alu');
    p.pbr(cyl(0.03, 0.03, 0.008, 24, { x: 0, y: 1.004, z: -0.18 }), 'black');
    p.pbr(tube([V(0, 0.979, -0.29), V(0, 0.999, -0.16), V(0, 0.965, -0.02)], (t) => [0.03, 0.004], { seg: 24, radial: 12 }), 'matte');

    // seats and tail
    const seat = [
      [0.08, [[0, 0.83], [0.05, 0.828], [0.085, 0.8], [0.085, 0.77], [0.05, 0.76], [0, 0.76]]],
      [0.22, [[0, 0.833], [0.08, 0.832], [0.125, 0.805], [0.122, 0.775], [0.07, 0.765], [0, 0.765]]],
      [0.4, [[0, 0.853], [0.08, 0.85], [0.128, 0.82], [0.122, 0.79], [0.07, 0.775], [0, 0.775]]],
      [0.5, [[0, 0.91], [0.06, 0.905], [0.095, 0.875], [0.09, 0.84], [0.05, 0.815], [0, 0.815]]],
    ];
    p.pbr(loft(seat, { nz: 22, sub: 4 }), 'leather');
    const tail = [
      [0.26, [[0, 0.77], [0.09, 0.79], [0.135, 0.765], [0.12, 0.7], [0.07, 0.68], [0, 0.68]]],
      [0.48, [[0, 0.84], [0.1, 0.86], [0.14, 0.83], [0.118, 0.76], [0.07, 0.735], [0, 0.735]]],
      [0.66, [[0, 0.905], [0.085, 0.905], [0.118, 0.875], [0.095, 0.83], [0.05, 0.805], [0, 0.8]]],
      [0.84, [[0, 0.955], [0.05, 0.952], [0.072, 0.93], [0.06, 0.9], [0.03, 0.885], [0, 0.882]]],
      [0.945, [[0, 0.96], [0.016, 0.958], [0.022, 0.948], [0.018, 0.935], [0.01, 0.93], [0, 0.928]]],
    ];
    p.paint(loft(tail, { nz: 30, sub: 4, crease: [2] }));
    p.pbr(loft([
      [0.52, [[0, 0.915], [0.045, 0.912], [0.072, 0.895], [0.07, 0.875], [0.04, 0.868], [0, 0.868]]],
      [0.64, [[0, 0.932], [0.055, 0.928], [0.078, 0.908], [0.072, 0.888], [0.042, 0.88], [0, 0.88]]],
      [0.76, [[0, 0.95], [0.035, 0.947], [0.05, 0.932], [0.046, 0.915], [0.028, 0.91], [0, 0.91]]],
    ], { nz: 12, sub: 4 }), 'leather');
    for (const s of [-1, 1]) p.pbr(tube([V(0.138 * s, 0.77, 0.3), V(0.142 * s, 0.83, 0.5), V(0.118 * s, 0.875, 0.66), V(0.07 * s, 0.93, 0.84)], 0.0045, { seg: 24, radial: 5 }), 'white');
    p.lamp(tube([V(-0.045, 0.918, 0.9), V(0, 0.91, 0.945), V(0.045, 0.918, 0.9)], 0.012, { seg: 14, radial: 8 }), LAMP.tail);
    // plate hanger, plate and rear blinkers
    p.pbr(tube([V(0, 0.8, 0.7), V(0, 0.7, 0.88), V(0, 0.62, 0.95)], [0.035, 0.012], { seg: 14 }), 'matte');
    plate(p, 0, 0.585, 0.975, 0.25);
    p.lamp(box(0.05, 0.012, 0.012, 0, 0.668, 0.955, 0.3), LAMP.head.map((v) => v * 0.4));
    for (const s of [-1, 1]) indicator(p, 0.125 * s, 0.68, 0.92, s, 1);
    // rear hugger
    p.pbr(fender(B, R, R + 0.02, -0.5, 1.0, 0.17, { crown: 0.03 }), 'black');

    // engine: crankcase, inclined block, radiator, covers
    p.pbr(box(0.26, 0.2, 0.34, 0, 0.4, -0.02, 0.35), 'gun');
    p.pbr(box(0.24, 0.2, 0.19, 0, 0.55, -0.12, 0.25).rotateX(0), 'satin');
    for (let i = 0; i < 6; i++) p.pbr(box(0.255, 0.008, 0.2, 0, 0.49 + i * 0.028, -0.12, 0.3), 'gun');
    for (const s of [-1, 1]) { cover(p, 0.135 * s, 0.4, 0.06, 0.092, s, 'gun'); cover(p, 0.135 * s, 0.37, -0.13, 0.058, s, 'gun'); }
    p.pbr(spin(box(0.3, 0.24, 0.035, 0, 0.56, -0.34, 0.1), 'X', -0.12), 'matte');
    for (let i = 0; i < 16; i++) p.pbr(box(0.29, 0.003, 0.038, 0, 0.455 + i * 0.014, -0.34 + (i * 0.014 - 0.1) * -0.12, 0.1), 'steel');

    // twin-spar frame and swingarm
    for (const s of [-1, 1]) {
      p.pbr(tube([V(0.055 * s, 0.8, -0.44), V(0.155 * s, 0.73, -0.2), V(0.15 * s, 0.6, 0.06), V(0.115 * s, 0.43, 0.19)], [0.026, 0.058], { seg: 30, radial: 14, up: V(0, 1, 0) }), 'alu');
      p.pbr(tube([V(0.115 * s, 0.43, 0.18), V(0.118 * s, 0.37, 0.44), V(0.108 * s, R, B)], (t) => [0.022, 0.05 - 0.018 * t], { seg: 20, radial: 12, up: V(0, 1, 0) }), 'gun');
      p.pbr(box(0.024, 0.052, 0.07, 0.115 * s, R, B, 0.45), 'steel');
      p.pbr(cyl(0.016, 0.016, 0.016, 10, { axis: 'x', x: 0.132 * s, y: R, z: B }), 'alu');
      p.pbr(tube([V(0.1 * s, 0.7, 0.14), V(0.085 * s, 0.76, 0.42), V(0.06 * s, 0.84, 0.66)], 0.016, { seg: 16 }), 'black');
      // rearsets
      p.pbr(extrude([[0.1, 0.5], [0.2, 0.55], [0.3, 0.44], [0.24, 0.36], [0.14, 0.39]], 0.016, { plane: 'zy', bevel: 0.004 }).scale(1, 1, 1).translate(0.135 * s, 0, 0), 'alu');
      p.pbr(rod(V(0.14 * s, 0.385, 0.2), V(0.245 * s, 0.385, 0.2), 0.014, 10), 'steel');
      for (let i = 0; i < 4; i++) p.pbr(torus(0.0145, 0.002, 10, 4).rotateY(Math.PI / 2).translate((0.19 + i * 0.015) * s, 0.385, 0.2), 'matte');
      p.pbr(cyl(0.022, 0.022, 0.02, 12, { axis: 'x', x: 0.15 * s, y: 0.44, z: 0.17 }), 'chrome');
    }
    p.pbr(spring(V(0, 0.69, 0.26), V(0, 0.46, 0.21), 0.038, 0.008, 9), 'red');
    p.pbr(rod(V(0, 0.71, 0.265), V(0, 0.44, 0.205), 0.018, 10), 'chrome');
    chain(p, -0.092, [0.14, 0.42], [B, R], 0.042, 0.1);
    // underslung exhaust rising to a short titanium can on the right
    for (const x of [-0.07, -0.02, 0.03, 0.08]) {
      p.pbr(tube([V(x, 0.52, -0.23), V(x * 1.1, 0.34, -0.31), V(x, 0.21, -0.24), V(0.05, 0.19, -0.04)], 0.019, { seg: 22, radial: 10 }), 'titanium');
    }
    p.pbr(tube([V(0.05, 0.19, -0.06), V(0.09, 0.19, 0.18), V(0.17, 0.27, 0.36), V(0.19, 0.35, 0.5)], 0.033, { seg: 30, radial: 14 }), 'titanium');
    muffler(p, V(0.19, 0.345, 0.485), V(0.215, 0.53, 0.9), 0.05, 0.062, 'titanium');
    p.pbr(tube([V(0.16, 0.44, 0.4), V(0.2, 0.46, 0.66)], 0.01, { seg: 2 }), 'steel');

    return {
      radius: R, lean: 1, hood: [0, 1.22, -0.35], spot: [0, 0.78, -0.95], length: 2.05,
      body: p.build(),
      wheels: [{ at: [0, R, F], geo: front }, { at: [0, R, B], geo: rear }],
      shadow: shadowFor(F, B, 0.5, 2.0),
      paint2: { color: () => '#14151a', metal: 0.5, rough: 0.3 },
      atlas: plateAtlas('DC-S1', '365.24'),
      instance({ tilt, color }) {
        const rider = makeRider('m04', {
          tint: { legs: '#55555e', shoes: '#1d1d20', hands: '#1a1614', top: '#ffffff' },
          hat: ['full', color], rough: 0.55,
        });
        tilt.add(rider.root);
        return (t, dt, { speed, roll }) => {
          const tuck = THREE.MathUtils.clamp((speed - 14) / 14, 0, 1);
          const breath = Math.sin(t * 1.7) * 0.004;
          rider.pose({
            hip: [-roll * 0.09, 0.925 + breath, 0.23],
            lean: 0.86 + tuck * 0.14 + Math.sin(t * 0.37) * 0.015, sway: -roll * 0.12,
            headPitch: 0.06 + Math.sin(t * 0.31) * 0.02, headRoll: -roll * 0.75, headTurn: Math.sin(t * 0.21) * 0.06 - roll * 0.3,
            handL: [-0.3, 0.845, -0.388], handR: [0.3, 0.845, -0.388],
            elbow: [0.62, -0.66, 0.42],
            footL: [-0.19, 0.47, 0.235], footR: [0.19, 0.47, 0.235], footPitch: 0.3,
            knee: 0.34 + Math.max(0, roll) * 0.2, kneeUp: 0.02,
          });
        };
      },
    };
  },
};

export const BIKES = { sport };
export { mirrors, indicator, grips, chain, sprocket, cylinderFins, cover, muffler, fork, headlamp, plate, plateAtlas, shadowFor, wheel };
