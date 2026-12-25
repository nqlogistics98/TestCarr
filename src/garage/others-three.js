// The Thai-style tuk-tuk: a single front wheel, a bench for the driver and one for guests,
// all under a canvas roof on chrome posts.
import * as THREE from 'three';
import {
  Parts, V, mix, linspace, box, cyl, sphere, torus, lathe, extrude, rounded, patch, loft, tube, rod, fender, project, outline, spring, grid, faceAway, spin, mirrorX,
} from './others-kit.js';
import { LAMP, canvasTexture, drawPlate, label } from './others-common.js';
import { makeRider } from './others-rider.js';

function smallWheel(R, hubSide = true) {
  const w = new Parts();
  const half = 0.07;
  w.pbr(lathe([[R * 0.62, -half * 0.72], [R - 0.055, -half], [R - 0.02, -half * 0.92], [R, -half * 0.55], [R - 0.012, -half * 0.45], [R - 0.012, -half * 0.3], [R, -half * 0.2], [R, half * 0.2], [R - 0.012, half * 0.3], [R - 0.012, half * 0.45], [R, half * 0.55], [R - 0.02, half * 0.92], [R - 0.055, half], [R * 0.62, half * 0.72]], 44), 'tyre');
  for (const s of [-1, 1]) {
    const hub = lathe([[R * 0.64, 0.048], [R * 0.57, 0.056], [R * 0.46, 0.032], [R * 0.3, 0.028], [R * 0.24, 0.058], [R * 0.1, 0.07], [0, 0.072]], 32);
    w.pbr(s < 0 ? mirrorX(hub) : hub, 'chrome');
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      w.pbr(cyl(0.012, 0.012, 0.016, 6, { axis: 'x', x: s * 0.046, y: Math.cos(a) * R * 0.4, z: Math.sin(a) * R * 0.4 }), 'steel');
    }
  }
  return w.build();
}

export const tuktuk = {
  id: 'tuk-tuk',
  build() {
    const R = 0.255, F = -1.13, B = 0.72;
    const X = 0.565;
    const p = new Parts();
    const chrome = 'chrome';
    const red = ['#8e1f24', 0.42, 0];
    const post = (pts, r = 0.02) => p.pbr(tube(pts.map((q) => V(...q)), r, { seg: pts.length * 8, radial: 9, straight: true }), chrome);

    // front fork, mudguard and nose cowl
    for (const s of [-1, 1]) {
      p.pbr(tube([V(0.11 * s, R, F), V(0.11 * s, 0.55, -1.09), V(0.07 * s, 0.75, -1.03)], 0.024, { seg: 14, radial: 10 }), chrome);
      p.pbr(spring(V(0.11 * s, 0.34, -1.12), V(0.11 * s, 0.53, -1.095), 0.035, 0.008, 7), 'satin');
    }
    p.paint(fender(F, R, R + 0.03, -1.05, 1.15, 0.2, { crown: 0.055, skirt: 0.035 }));
    const nose = loft([
      [-1.45, [[0, 0.95], [0.07, 0.945], [0.12, 0.9], [0.115, 0.78], [0.07, 0.72], [0, 0.71]]],
      [-1.36, [[0, 1.06], [0.16, 1.045], [0.27, 0.95], [0.26, 0.74], [0.17, 0.66], [0, 0.65]]],
      [-1.18, [[0, 1.11], [0.25, 1.095], [0.4, 1.0], [0.4, 0.73], [0.26, 0.66], [0, 0.65]]],
      [-0.97, [[0, 1.12], [0.34, 1.11], [0.53, 1.03], [0.54, 0.66], [0.36, 0.56], [0, 0.55]]],
      [-0.85, [[0, 1.11], [0.36, 1.1], [0.56, 1.03], [0.57, 0.52], [0.38, 0.42], [0, 0.4]]],
    ], { nz: 30, sub: 5, crease: [2] });
    p.paint(nose);
    // big round headlamp, indicators, chrome strips
    p.pbr(lathe([[0.105, 0.04], [0.118, 0.01], [0.11, -0.03], [0.095, -0.045]], 32, 'z').translate(0, 0.86, -1.455), chrome);
    p.pbr(new THREE.CircleGeometry(0.098, 32).rotateY(Math.PI).translate(0, 0.86, -1.47), ['#d9dee5', 0.05, 1]);
    p.lamp(new THREE.CircleGeometry(0.042, 24).rotateY(Math.PI).translate(0, 0.855, -1.484), LAMP.head);
    p.lamp(torus(0.064, 0.0045, 32, 5).translate(0, 0.86, -1.485), LAMP.drl);
    p.add(sphere(0.098, 0, 0, 0, 24, 10).scale(1, 1, 0.45).translate(0, 0.86, -1.44), 'glass');
    for (const s of [-1, 1]) {
      p.pbr(sphere(0.045, 0, 0, 0, 14, 10).scale(1, 1, 1.2).translate(0.33 * s, 0.93, -1.22), chrome);
      p.lamp(sphere(0.026, 0.33 * s, 0.93, -1.27, 12, 8), LAMP.amber);
      p.pbr(outline(nose, [[0.11 * s, 0.73], [0.24 * s, 0.76], [0.36 * s, 0.9], [0.44 * s, 1.0]].concat([[0.42 * s, 1.0], [0.34 * s, 0.9], [0.22 * s, 0.78], [0.11 * s, 0.75]]), { radius: 0.007, offset: 0.004 }), chrome);
    }
    p.pbr(tube([V(0, 1.12, -0.86), V(0, 1.13, -1.0), V(0, 1.105, -1.18), V(0, 1.05, -1.36), V(0, 0.99, -1.43)], 0.008, { seg: 24, radial: 6 }), chrome);
    p.pbr(tube([V(-0.3, 0.6, -1.3), V(0, 0.57, -1.52), V(0.3, 0.6, -1.3)], 0.02, { seg: 30 }), chrome);
    plate(p, 0, 0.705, -1.475, Math.PI);

    // windscreen in a chrome frame, wiper and mirrors
    const frameX = 0.55;
    post([[-frameX, 1.07, -0.9], [-frameX + 0.015, 1.66, -0.82], [-frameX + 0.09, 1.72, -0.81], [frameX - 0.09, 1.72, -0.81], [frameX - 0.015, 1.66, -0.82], [frameX, 1.07, -0.9]], 0.022);
    post([[-frameX, 1.11, -0.895], [frameX, 1.11, -0.895]], 0.02);
    p.add(patch((u, v) => V(mix(-0.53, 0.53, u), mix(1.12, 1.7, v), mix(-0.9, -0.815, v) - 0.04 * Math.sin(u * Math.PI)), 16, 6, V(0, 1.4, 1)), 'glass');
    p.pbr(tube([V(0.08, 1.13, -0.945), V(0.0, 1.3, -0.93), V(-0.14, 1.4, -0.915)], 0.007, { seg: 10 }), 'black');
    for (const s of [-1, 1]) {
      post([[frameX * s, 1.24, -0.88], [(frameX + 0.1) * s, 1.34, -0.9]], 0.01);
      p.pbr(sphere(0.07, 0, 0, 0, 20, 14).scale(0.9, 1, 0.42).translate((frameX + 0.13) * s, 1.37, -0.9), chrome);
      p.pbr(new THREE.CircleGeometry(0.058, 22).scale(0.9, 1, 1).translate((frameX + 0.13) * s, 1.37, -0.869), ['#9fb0c4', 0.02, 1]);
    }

    // dashboard, handlebar and driver's bench
    p.paint(box(1.08, 0.16, 0.16, 0, 1.03, -0.84, 0.45));
    p.pbr(box(0.34, 0.09, 0.02, 0, 1.06, -0.755, 0.3), 'black');
    p.pbr(cyl(0.035, 0.035, 0.012, 24, { axis: 'z', x: -0.09, y: 1.06, z: -0.742 }), 'ivory');
    p.pbr(cyl(0.035, 0.035, 0.012, 24, { axis: 'z', x: 0.02, y: 1.06, z: -0.742 }), 'ivory');
    p.pbr(rod(V(0, 0.7, -1.0), V(0, 0.98, -0.76), 0.028), 'black');
    for (const s of [-1, 1]) {
      p.pbr(tube([V(0, 0.99, -0.75), V(0.12 * s, 1.03, -0.73), V(0.25 * s, 1.02, -0.7), V(0.3 * s, 1.02, -0.66)], 0.015, { seg: 16 }), chrome);
      p.pbr(tube([V(0.27 * s, 1.02, -0.685), V(0.35 * s, 1.02, -0.625)], 0.021, { seg: 4, straight: true }), 'rubber');
      p.pbr(tube([V(0.23 * s, 1.0, -0.72), V(0.34 * s, 0.995, -0.68)], 0.006, { seg: 4 }), 'alu');
    }
    p.pbr(box(0.82, 0.12, 0.36, 0, 0.66, -0.34, 0.45), red);
    p.pbr(box(0.82, 0.36, 0.09, 0, 0.9, -0.12, 0.45), red);
    for (let i = -3; i <= 3; i++) p.pbr(box(0.008, 0.3, 0.01, i * 0.11, 0.9, -0.167, 0.3), ['#701418', 0.4, 0]);
    p.paint(box(0.9, 0.32, 0.3, 0, 0.45, -0.3, 0.2));

    // floor and the step
    p.pbr(box(1.16, 0.06, 2.0, 0, 0.335, 0.18, 0.2), 'alu');
    for (let i = 0; i < 12; i++) p.pbr(box(1.0, 0.008, 0.025, 0, 0.369, -0.55 + i * 0.085, 0.2), 'steel');
    p.paint(box(1.18, 0.1, 0.1, 0, 0.34, -0.8, 0.3));
    for (const s of [-1, 1]) p.pbr(box(0.06, 0.05, 0.85, 0.6 * s, 0.3, -0.3, 0.3), chrome);

    // passenger compartment sides with their swooping top edge
    const profile = [[-0.04, 0.36], [0.38, 0.36]];
    for (let i = 0; i <= 14; i++) { const a = Math.PI - (i / 14) * Math.PI; profile.push([B + Math.cos(a) * 0.325, R + 0.02 + Math.sin(a) * 0.325]); }
    profile.push([1.2, 0.36], [1.27, 0.5], [1.3, 0.92], [1.24, 0.98], [1.0, 0.86], [0.7, 0.74], [0.3, 0.72], [0.1, 0.76], [0.0, 0.9], [-0.06, 0.88]);
    for (const s of [-1, 1]) {
      p.paint(extrude(profile, 0.055, { plane: 'zy', bevel: 0.018, seg: 2 }).translate(0.6 * s, 0, 0));
      p.pbr(tube([V(0.632 * s, 0.9, -0.03), V(0.632 * s, 0.775, 0.1), V(0.632 * s, 0.74, 0.34), V(0.632 * s, 0.76, 0.7), V(0.632 * s, 0.875, 1.0), V(0.632 * s, 0.985, 1.24)], 0.016, { seg: 36, radial: 8 }), chrome);
      p.pbr(tube([V(0.632 * s, 0.42, -0.02), V(0.632 * s, 0.42, 0.36), ...linspace(0, 1, 9).map((u) => { const a = Math.PI * (1 - u); return V(0.632 * s, R + 0.02 + Math.sin(a) * 0.35, B + Math.cos(a) * 0.35); }), V(0.632 * s, 0.42, 1.2)], 0.01, { seg: 60, radial: 6, straight: true }), chrome);
      for (let i = 0; i < 3; i++) p.pbr(box(0.006, 0.012, 0.26 - i * 0.05, 0.633 * s, 0.63 - i * 0.05, 0.2 - i * 0.015, 0.2), 'brass');
      post([[0.6 * s, 0.76, 0.1], [0.6 * s, 0.99, 0.18], [0.6 * s, 1.0, 0.72], [0.6 * s, 0.86, 0.98]], 0.016);
      // inner wheel tubs
      p.pbr(fender(B, R, R + 0.035, -1.35, 1.35, 0.2, { crown: 0.02, skirt: 0 }).translate(X * s, 0, 0), 'satin');
      p.pbr(cyl(0.02, 0.02, 0.12, 8, { axis: 'x', x: (X - 0.08) * s, y: R, z: B }), 'steel');
    }
    p.pbr(rod(V(-X, R, B), V(X, R, B), 0.025), 'satin');

    // rear bench, back panel, lamps and bumper
    p.pbr(box(1.1, 0.13, 0.42, 0, 0.66, 0.9, 0.45), red);
    p.pbr(box(1.1, 0.42, 0.11, 0, 0.96, 1.14, 0.45), red);
    for (let i = -4; i <= 4; i++) p.pbr(box(0.008, 0.36, 0.012, i * 0.115, 0.96, 1.082, 0.3), ['#701418', 0.4, 0]);
    p.paint(box(1.14, 0.3, 0.45, 0, 0.48, 0.92, 0.15));
    const back = patch((u, v) => {
      const s = u * 2 - 1;
      return V(s * 0.6, mix(0.34, 1.02, v), 1.23 + 0.075 * (1 - s * s) + 0.03 * v);
    }, 20, 8, V(0, 0.7, 0));
    p.paint(back);
    p.paint(patch((u, v) => {
      const s = u * 2 - 1;
      return V(s * 0.6, mix(0.34, 1.02, v), 1.2 + 0.075 * (1 - s * s) + 0.03 * v);
    }, 20, 8, V(0, 0.7, 4)));
    p.pbr(tube([V(-0.62, 1.02, 1.245), V(-0.3, 1.04, 1.315), V(0, 1.045, 1.335), V(0.3, 1.04, 1.315), V(0.62, 1.02, 1.245)], 0.02, { seg: 30 }), chrome);
    p.pbr(tube([V(-0.62, 0.36, 1.23), V(-0.3, 0.36, 1.33), V(0, 0.36, 1.36), V(0.3, 0.36, 1.33), V(0.62, 0.36, 1.23)], 0.03, { seg: 30 }), chrome);
    for (const s of [-1, 1]) {
      p.pbr(spin(box(0.12, 0.24, 0.03, 0.47 * s, 0.66, 1.275, 0.45), 'Y', 0.18 * s), chrome);
      p.lamp(box(0.09, 0.11, 0.012, 0.47 * s, 0.71, 1.296, 0.45).rotateY(0.0), LAMP.tail);
      p.lamp(box(0.09, 0.06, 0.012, 0.47 * s, 0.6, 1.296, 0.45), LAMP.amber.map((v) => v * 0.7));
    }
    plate(p, 0, 0.56, 1.325, 0);
    p.pbr(box(0.48, 0.2, 0.012, 0, 0.82, 1.315, 0.45), chrome);
    const badge = label(0.45, 0.17, [0, 384, 512, 196], [512, 580]);
    badge.translate(0, 0.82, 1.323);
    p.add(badge, 'decal');

    // chrome posts and the roof
    for (const s of [-1, 1]) {
      post([[0.6 * s, 0.9, -0.05], [0.585 * s, 1.74, -0.06]], 0.018);
      post([[0.6 * s, 0.98, 1.22], [0.585 * s, 1.74, 1.18]], 0.018);
      post([[0.55 * s, 1.68, -0.81], [0.585 * s, 1.75, -0.4], [0.59 * s, 1.75, 1.2]], 0.016);
    }
    post([[-0.585, 1.6, -0.06], [0.585, 1.6, -0.06]], 0.013);
    post([[-0.58, 1.45, 1.19], [0.58, 1.45, 1.19]], 0.012);
    const roofAt = (u, v) => {
      // u along the length, v across
      const z = mix(-0.98, 1.34, u), s = v * 2 - 1;
      const end = Math.min(1, Math.min(u, 1 - u) * 9);
      const w = 0.68 * (0.9 + 0.1 * end);
      const arch = 1 - Math.abs(s) ** 2.6;
      const y = 1.775 + 0.19 * arch * (0.6 + 0.4 * Math.sin(Math.min(1, u * 1.2) * Math.PI * 0.85)) - (1 - end) * 0.045;
      return V(s * w, y, z);
    };
    p.add(patch(roofAt, 30, 24, V(0, 1.3, 0.2)), 'paint2');
    p.pbr(patch((u, v) => roofAt(u, v).add(V(0, -0.03, 0)), 30, 24, V(0, 3, 0.2)), 'ivory');
    for (let i = 0; i <= 5; i++) p.pbr(tube(linspace(0, 1, 16).map((v) => roofAt(0.03 + i * 0.188, v).add(V(0, -0.038, 0))), 0.009, { seg: 24, radial: 5 }), chrome);
    // scalloped valance all round the roof
    const scallop = (from, to, n, depth, axis) => {
      const rows = [];
      for (let i = 0; i <= n * 6; i++) {
        const t = i / (n * 6);
        const a = from(t);
        const drop = 0.035 + depth * Math.abs(Math.sin(t * n * Math.PI));
        rows.push([a.clone().add(axis.clone().multiplyScalar(0.004)).add(V(0, 0.004, 0)), a.clone().add(axis.clone().multiplyScalar(0.006)).add(V(0, -drop, 0))]);
      }
      const g = grid(rows);
      p.add(faceAway(g, (m) => m.clone().sub(axis)), 'paint2');
      const inner = grid(rows.map((r) => r.map((q) => q.clone().addScaledVector(axis, -0.005))));
      p.add(faceAway(inner, (m) => m.clone().add(axis)), 'paint2');
      p.pbr(tube(linspace(0, 1, 24).map((t) => from(t).add(axis.clone().multiplyScalar(0.01))), 0.008, { seg: 40, radial: 5 }), chrome);
    };
    for (const s of [-1, 1]) scallop((t) => roofAt(t, s > 0 ? 1 : 0), null, 17, 0.038, V(s, 0, 0));
    scallop((t) => roofAt(0, t), null, 9, 0.038, V(0, 0, -1));
    scallop((t) => roofAt(1, t), null, 9, 0.038, V(0, 0, 1));
    for (const s of [-1, 1]) p.lamp(tube([V(0.6 * s, 1.73, -0.8), V(0.605 * s, 1.735, 0.2), V(0.6 * s, 1.73, 1.18)], 0.007, { seg: 30, radial: 5 }), s > 0 ? [1.3, 0.25, 0.9] : [0.2, 0.9, 1.4]);
    p.lamp(box(0.05, 0.02, 0.2, 0, 1.74, 0.4, 0.4), LAMP.cabin);
    // roof rack
    for (const s of [-1, 1]) p.pbr(tube([V(0.34 * s, 1.93, -0.5), V(0.36 * s, 2.035, -0.35), V(0.36 * s, 2.035, 0.75), V(0.34 * s, 1.93, 0.9)], 0.012, { seg: 24 }), chrome);
    for (const z of [-0.3, 0.2, 0.7]) p.pbr(rod(V(-0.36, 2.035, z), V(0.36, 2.035, z), 0.009), chrome);

    return {
      radius: R, lean: 0, hood: [0, 1.62, -0.7], spot: [0, 0.86, -1.5], length: 2.85,
      body: p.build(),
      wheels: [{ at: [0, R, F], geo: smallWheel(R) }, { at: [-X, R, B], geo: smallWheel(R) }, { at: [X, R, B], geo: smallWheel(R) }],
      shadow: { boxes: [[0, 0.1, 0.68, 1.3, 0.55], [0, F, 0.08, 0.16, 0.8], [-X, B, 0.09, 0.17, 0.8], [X, B, 0.09, 0.17, 0.8]], w: 2.2, l: 3.6 },
      paintOpts: { metal: 0.45, rough: 0.3 },
      // the canvas roof takes a contrasting colour, as on the streets of Bangkok
      paint2: { color: (c) => (c.toLowerCase() === '#d9a514' ? '#1d4e8f' : '#dba31b'), metal: 0.05, rough: 0.5 },
      atlas: () => canvasTexture(512, 580, (g) => {
        drawPlate(g, 0, 0, 512, 384, ['ตุ๊ก 29', '2569'], { bg: '#e8c93a' });
        // rear badge: hand-painted style swirl and the name of the ride
        const grad = g.createLinearGradient(0, 384, 0, 580);
        grad.addColorStop(0, '#20242c'); grad.addColorStop(1, '#0c0e12');
        g.fillStyle = grad; g.fillRect(0, 384, 512, 196);
        g.strokeStyle = '#e0b84a'; g.lineWidth = 6; g.strokeRect(10, 394, 492, 176);
        g.lineWidth = 3; g.beginPath();
        for (const s of [-1, 1]) { g.moveTo(256 + s * 40, 540); g.bezierCurveTo(256 + s * 120, 500, 256 + s * 160, 590, 256 + s * 215, 530); }
        g.stroke();
        g.fillStyle = '#f3e3b0'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'italic 700 74px Georgia, "Times New Roman", serif';
        g.fillText('Tuk Tuk', 256, 470);
      }),
      instance({ tilt }) {
        const driver = makeRider('m09', { tint: { top: '#b9c2c9', legs: '#6f6a70' }, hat: ['cap', '#1c2535'], crop: true });
        const guest = makeRider('m01', {});
        tilt.add(driver.root, guest.root);
        return (t, dt, { turn: yaw }) => {
          const shake = Math.sin(t * 19) * 0.0025;
          const bar = -(yaw ?? 0) * 0.25;
          driver.pose({
            hip: [0, 0.81 + shake, -0.33], lean: 0.1, headPitch: 0.04,
            headTurn: Math.sin(t * 0.17) * 0.3 + bar,
            handL: [-0.31, 1.027 + shake, -0.655 + bar * 0.2], handR: [0.31, 1.027 + shake, -0.655 - bar * 0.2],
            elbow: [0.6, -0.8, 0.3],
            footL: [-0.17, 0.46, -0.72], footR: [0.17, 0.46, -0.72], footPitch: 0.0, knee: 0.22, kneeUp: 0.6,
          });
          guest.pose({
            hip: [0.24, 0.82 + shake, 0.92], lean: -0.12,
            headPitch: 0.02 + Math.sin(t * 0.29) * 0.06, headTurn: Math.sin(t * 0.12) * 0.8,
            handL: [0.12, 0.83, 0.66], handR: [0.4, 0.83, 0.66],
            gripL: { along: [0.1, -0.35, -0.93], palm: [0, -0.93, 0.35] }, gripR: { along: [-0.1, -0.35, -0.93], palm: [0, -0.93, 0.35] },
            elbow: [0.5, -0.8, 0.45],
            footL: [0.13, 0.46, 0.47], footR: [0.36, 0.46, 0.46], knee: 0.12, kneeUp: 0.7, pelvis: 0.8,
          });
        };
      },
    };
  },
};

const PLATE = [512, 580];
function plate(p, x, y, z, yaw) {
  const g = label(0.2, 0.15, [0, 0, 512, 384], PLATE);
  g.rotateY(yaw).translate(x, y, z);
  p.add(g, 'decal');
  p.pbr(box(0.215, 0.165, 0.008, 0, 0, -0.007, 0.3).rotateY(yaw).translate(x, y, z), 'black');
}

export const THREE_WHEELERS = { tuktuk };