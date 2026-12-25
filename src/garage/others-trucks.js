// A cab-over long-haul lorry and an open four-wheel-drive. Original designs.
// `leftHand` seats the driver on the right for countries that drive on the left.
import * as THREE from 'three';
import { Parts, V, mix, clamp, linspace, box, cyl, sphere, torus, lathe, extrude, rounded, patch, loft, tube, rod, spring } from './others-kit.js';
import { LAMP, canvasTexture, drawPlate, label } from './others-common.js';
import { makeRider } from './others-rider.js';
import { shell, archY, archLiner, truckWheel, steeringWheel, seat } from './others-shell.js';

const ATLAS = [1024, 768];
const atlas = () => canvasTexture(ATLAS[0], ATLAS[1], (g) => {
  g.clearRect(0, 0, ATLAS[0], ATLAS[1]);
  drawPlate(g, 0, 0, 440, 110, ['DC 24-305']);
  // emblem: a road running into a low sun, then the company name
  g.save();
  g.translate(0, 128);
  g.beginPath(); g.arc(120, 150, 108, 0, Math.PI * 2); g.fillStyle = '#e8a03a'; g.fill();
  g.save(); g.clip();
  g.fillStyle = '#c0492c'; g.fillRect(0, 165, 260, 100);
  g.fillStyle = '#26303f';
  g.beginPath(); g.moveTo(113, 165); g.lineTo(127, 165); g.lineTo(215, 265); g.lineTo(25, 265); g.closePath(); g.fill();
  g.strokeStyle = '#f5ead0'; g.lineWidth = 7; g.setLineDash([16, 14]);
  g.beginPath(); g.moveTo(120, 170); g.lineTo(120, 262); g.stroke();
  g.restore(); g.setLineDash([]);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.fillStyle = '#1f2a3a';
  g.font = '800 104px "Segoe UI", "Liberation Sans", Arial, sans-serif';
  g.fillText('ĐƯỜNG CHIỀU', 256, 146, 756);
  g.fillStyle = '#a1401f';
  g.font = '600 52px "Segoe UI", "Liberation Sans", Arial, sans-serif';
  g.fillText('VẬN TẢI ĐƯỜNG DÀI', 260, 222, 750);
  g.fillStyle = '#c9822c'; g.fillRect(260, 242, 750, 10);
  g.restore();
  // red and white reflective tape
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#e9ecef' : '#c3161c'; g.fillRect(i * 64, 448, 64, 40); }
});

function sticker(p, w, h, rect, x, y, z, yaw = 0) {
  const g = label(w, h, rect, ATLAS);
  g.rotateY(yaw).translate(x, y, z);
  p.add(g, 'decal');
}

/* ====================================================================== lorry */
export const truck = {
  id: 'truck',
  build(leftHand) {
    const kerb = leftHand ? -1 : 1;
    const R = 0.51, FA = -3.0, RA = [1.95, 3.3];
    const CAB_TOP = 3.08, CAB_FLOOR = 0.92;
    const p = new Parts();
    const body = shell({
      radius: 0.22, bulgeF: 0.08, bulgeR: 0,
      width: (y) => {
        const roof = CAB_TOP - 0.2;
        let w = 1.22 - Math.max(0, y - 1.9) * 0.035;
        if (y > roof) w -= 0.2 * (1 - Math.sqrt(Math.max(0, 1 - ((y - roof) / 0.21) ** 2)));
        return w;
      },
      front: (y) => -4.32 + Math.max(0, y - 1.75) * 0.12 + Math.max(0, y - 2.85) ** 2 * 2.2 + Math.max(0, 0.8 - y) * 0.15,
      rear: () => -2.2,
    });
    const tz = (z) => body.tz(z, 1.6);
    const zSide = (t) => mix(-4.32 + 0.22, -2.2 - 0.22, t - 2);
    const arches = (t) => archY(zSide(t), [FA], CAB_FLOOR, 0.62, R);

    for (const s of [1, -1]) {
      // cab: bumper, face, screen, roof band
      p.pbr(body.panel(0, 2, 0.52, 0.96, { side: s, inset: -0.035 }), 'satin');
      p.pbr(body.panel(2, tz(FA - 0.6), 0.52, 0.96, { side: s, inset: -0.035 }), 'satin');
      p.paint(body.panel(0, 2, 0.96, 1.88, { side: s }));
      p.pbr(body.panel(0, 0.86, 1.05, 1.62, { side: s, inset: -0.006 }), 'black');
      p.glass(body.panel(0, 1.84, 1.88, 2.76, { side: s, inset: 0.014 }));
      p.paint(body.panel(1.84, 2, 1.88, 2.76, { side: s }));
      p.pbr(body.frame(0.02, 1.82, 1.89, 2.75, { side: s, radius: 0.024, n: 16 }), 'black');
      p.paint(body.panel(0, 5, 2.76, CAB_TOP, { side: s, ny: 7 }));
      // cab flanks with one large window and the door seam
      p.paint(body.panel(2, 3, arches, 1.86, { side: s, nt: 50 }));
      p.paint(body.panel(2, tz(-3.9), 1.86, 2.76, { side: s }));
      p.paint(body.panel(tz(-2.8), 3, 1.86, 2.76, { side: s }));
      p.paint(body.panel(tz(-3.9), tz(-2.8), 2.68, 2.76, { side: s }));
      p.glass(body.panel(tz(-3.9), tz(-2.8), 1.9, 2.68, { side: s, inset: 0.014 }));
      p.paint(body.panel(tz(-3.9), tz(-2.8), 1.86, 1.9, { side: s }));
      p.pbr(body.frame(tz(-3.89), tz(-2.81), 1.895, 2.685, { side: s, radius: 0.022 }), 'black');
      p.pbr(body.frame(tz(-3.99), tz(-2.7), 1.02, 2.73, { side: s, radius: 0.007, inset: -0.001 }), 'matte');
      p.paint(body.panel(3, 5, CAB_FLOOR, 2.76, { side: s }));
      p.pbr(box(0.035, 0.05, 0.2, s * 1.228, 1.72, -2.94, 0.45), 'chrome');
      // steps ahead of the front wheel
      p.pbr(box(0.2, 0.06, 0.42, s * 1.14, 0.62, -3.95, 0.3), 'alu');
      p.pbr(box(0.2, 0.06, 0.34, s * 1.14, 0.88, -3.9, 0.3), 'alu');
      // mirrors
      p.pbr(tube([V(1.19 * s, 2.72, -3.98), V(1.42 * s, 2.72, -4.3), V(1.46 * s, 2.55, -4.34), V(1.46 * s, 2.0, -4.34), V(1.22 * s, 1.84, -4.05)], 0.028, { seg: 34, radial: 8 }), 'black');
      p.pbr(box(0.17, 0.5, 0.12, 1.47 * s, 2.27, -4.34, 0.45), 'black');
      p.pbr(box(0.14, 0.44, 0.01, 1.47 * s, 2.27, -4.277, 0.45), ['#9fb0c4', 0.03, 1]);
      // headlamps in the bumper, fog lamps, side repeaters
      p.pbr(box(0.42, 0.19, 0.04, 0.83 * s, 0.76, -4.385, 0.45), 'black');
      p.lamp(box(0.16, 0.1, 0.012, 0.91 * s, 0.77, -4.41, 0.4), LAMP.head);
      p.lamp(box(0.13, 0.1, 0.012, 0.74 * s, 0.77, -4.41, 0.4), LAMP.head.map((v) => v * 0.55));
      p.lamp(box(0.38, 0.018, 0.012, 0.83 * s, 0.875, -4.412, 0.4), LAMP.drl);
      p.lamp(box(0.09, 0.05, 0.012, 1.08 * s, 0.77, -4.37, 0.4), LAMP.amber);
      p.lamp(box(0.012, 0.05, 0.1, 1.235 * s, 1.12, -4.02, 0.4), LAMP.amber.map((v) => v * 0.6));
      // roof marker lamps and wiper arms
      for (const x of [0.25, 0.8]) p.lamp(box(0.09, 0.04, 0.035, x * s, 2.99, -4.06, 0.45), LAMP.amber);
      p.pbr(tube([V(s * 0.1, 1.92, -4.425), V(s * 0.5, 2.22, -4.39), V(s * 0.72, 2.42, -4.34)], 0.014, { seg: 10 }), 'black');
    }
    for (let i = 0; i < 6; i++) p.pbr(box(1.62, 0.022, 0.03, 0, 1.1 + i * 0.092, -4.398 - (i < 3 ? 0.004 : 0), 0.3), 'chrome');
    p.pbr(tube([V(-0.95, 1.73, -4.34), V(-0.5, 1.745, -4.39), V(0, 1.75, -4.405), V(0.5, 1.745, -4.39), V(0.95, 1.73, -4.34)], 0.012, { seg: 30 }), 'chrome');
    p.pbr(box(1.5, 0.14, 0.04, 0, 0.62, -4.39, 0.45), 'matte');
    sticker(p, 0.48, 0.12, [0, 0, 440, 110], 0, 0.8, -4.428, Math.PI);
    sticker(p, 0.5, 0.125, [0, 0, 440, 110], -0.62, 0.86, 4.462, 0);
    // sun visor
    p.pbr(box(2.1, 0.05, 0.3, 0, 2.84, -4.27, 0.45).translate(0, 0, 0), 'satin');
    p.paint(body.lid(CAB_TOP, { crown: 0.04 }));
    // wind deflector sweeping up to the cargo box
    p.paint(patch((u, v) => {
      const s = u * 2 - 1;
      return V(s * (0.82 + 0.28 * v), CAB_TOP + 0.04 + 0.47 * Math.sin(v * Math.PI / 2) - 0.07 * s * s * v, mix(-3.75, -2.22, v));
    }, 18, 12, V(0, 2.6, -2.6)));
    for (const s of [-1, 1]) p.paint(patch((u, v) => {
      const top = V(s * (0.82 + 0.28 * u), CAB_TOP + 0.04 + 0.47 * Math.sin(u * Math.PI / 2) - 0.07 * u, mix(-3.75, -2.22, u));
      return V(top.x, mix(CAB_TOP, top.y, v), top.z);
    }, 12, 2, V(0, 3, -3)));
    archLiner(p, FA, R, 0.6, 1.22, CAB_FLOOR - 0.02, 'satin', 0.5);

    // cab interior
    p.pbr(box(2.2, 0.08, 1.9, 0, 1.24, -3.25, 0.2), 'interior');
    p.pbr(box(2.26, 1.72, 0.06, 0, 2.1, -2.27, 0.2), 'interior');
    p.pbr(box(2.0, 0.04, 1.4, 0, 2.99, -3.0, 0.2), 'interior');
    for (const s of [-1, 1]) p.pbr(box(0.04, 0.62, 1.7, s * 1.15, 1.56, -3.2, 0.2), 'interior');
    p.pbr(box(2.2, 0.3, 0.36, 0, 1.72, -4.05, 0.45), 'satin');
    const dx = -0.66 * kerb;
    p.pbr(box(0.55, 0.14, 0.24, dx, 1.9, -3.99, 0.45).rotateX(0), 'black');
    p.lamp(box(0.26, 0.01, 0.1, dx, 1.975, -3.97, 0.2), [0.05, 0.16, 0.2]);
    seat(p, dx, 1.62, -3.28, ['#22242a', 0.9, 0], { w: 0.56 });
    seat(p, -dx, 1.62, -3.28, ['#22242a', 0.9, 0], { w: 0.56 });

    // chassis, tanks, guards
    for (const s of [-1, 1]) p.pbr(box(0.09, 0.26, 7.9, s * 0.46, 0.9, 0.3, 0.2), 'matte');
    for (const z of [-2.6, -0.9, 0.7, 2.6, 4.1]) p.pbr(box(0.9, 0.09, 0.09, 0, 0.92, z, 0.3), 'matte');
    p.pbr(cyl(0.32, 0.32, 1.15, 40, { axis: 'z', x: -0.86, y: 0.76, z: -1.15 }), 'alu');
    for (const z of [-1.55, -0.75]) p.pbr(torus(0.325, 0.014, 40, 6).translate(-0.86, 0.76, z), 'steel');
    p.pbr(cyl(0.05, 0.05, 0.05, 16, { x: -0.86, y: 1.1, z: -1.4 }), 'chrome');
    p.pbr(box(0.5, 0.48, 0.7, 0.9, 0.74, -1.4, 0.3, 2), 'satin');
    p.pbr(cyl(0.2, 0.2, 0.75, 28, { axis: 'z', x: 0.9, y: 0.74, z: -0.45 }), 'steel');
    for (const s of [-1, 1]) {
      for (const y of [0.56, 0.86]) p.pbr(box(0.04, 0.1, 1.35, s * 1.2, y, 0.55, 0.3), 'alu');
      for (const z of [0, 0.55, 1.15]) p.pbr(box(0.035, 0.6, 0.05, s * 1.17, 0.84, z, 0.3), 'steel');
      // tandem mudguards and flaps
      for (const z of RA) p.pbr(tube(linspace(-1.05, 1.05, 14).map((a) => V(s * 0.95, R + Math.cos(a) * (R + 0.09), z + Math.sin(a) * (R + 0.09))), () => 0.035, { seg: 16, radial: 6 }), 'matte');
      for (const z of RA) p.pbr(patch((u, v) => {
        const a = mix(-1.05, 1.05, u);
        return V(s * mix(0.66, 1.24, v), R + Math.cos(a) * (R + 0.085), z + Math.sin(a) * (R + 0.085));
      }, 14, 2, V(s * 0.95, R, z)), 'matte');
      p.pbr(box(0.56, 0.62, 0.025, s * 0.95, 0.66, 4.12, 0.2), 'rubber');
    }

    // cargo box
    const Z0 = -2.02, Z1 = 4.4, Y0 = 1.24, Y1 = 3.62, HW = 1.25;
    const zc = (Z0 + Z1) / 2, len = Z1 - Z0;
    p.pbr(box(HW * 2 - 0.04, Y1 - Y0 - 0.06, len - 0.04, 0, (Y0 + Y1) / 2, zc, 0.012, 2), ['#e8e6df', 0.42, 0.1]);
    for (const s of [-1, 1]) {
      for (let z = Z0 + 0.4; z < Z1 - 0.2; z += 0.46) p.pbr(box(0.016, Y1 - Y0 - 0.22, 0.05, s * (HW - 0.014), (Y0 + Y1) / 2, z, 0.4), ['#d9d7d0', 0.4, 0.15]);
      p.pbr(box(0.06, 0.13, len, s * (HW - 0.012), Y0 + 0.05, zc, 0.3), 'alu');
      p.pbr(box(0.06, 0.09, len, s * (HW - 0.015), Y1 - 0.04, zc, 0.3), 'alu');
      for (const z of [Z0 + 0.04, Z1 - 0.04]) p.pbr(box(0.07, Y1 - Y0, 0.09, s * (HW - 0.015), (Y0 + Y1) / 2, z, 0.35), 'alu');
      p.paint(box(0.012, 0.16, len - 0.2, s * (HW + 0.006), Y0 + 0.28, zc, 0.3));
      sticker(p, 4.6, 1.15, [0, 128, 1024, 256], s * (HW + 0.014), 2.45, zc + 0.1, (s * Math.PI) / 2);
      for (let z = Z0 + 0.7; z < Z1; z += 1.6) p.lamp(box(0.014, 0.035, 0.08, s * (HW + 0.024), Y0 + 0.05, z, 0.45), LAMP.side);
      sticker(p, len - 0.3, 0.05, [0, 448, 1024, 40], s * (HW + 0.02), Y0 - 0.02, zc, (s * Math.PI) / 2);
    }
    // rear doors with locking rods and hinges
    p.pbr(box(0.03, Y1 - Y0 - 0.16, 0.02, 0, (Y0 + Y1) / 2, Z1 - 0.004, 0.3), 'matte');
    for (const s of [-1, 1]) {
      for (const x of [0.28, 0.82]) {
        p.pbr(rod(V(s * x, Y0 + 0.04, Z1 + 0.02), V(s * x, Y1 - 0.06, Z1 + 0.02), 0.017, 8), 'alu');
        for (const y of [Y0 + 0.1, Y1 - 0.12]) p.pbr(box(0.09, 0.07, 0.04, s * x, y, Z1 + 0.006, 0.4), 'steel');
        p.pbr(box(0.2, 0.035, 0.03, s * (x - 0.07), Y0 + 0.62, Z1 + 0.035, 0.4), 'alu');
      }
      for (const y of [1.55, 2.1, 2.65, 3.3]) p.pbr(box(0.13, 0.06, 0.03, s * (HW - 0.08), y, Z1, 0.4), 'steel');
      p.lamp(box(0.1, 0.05, 0.02, s * (HW - 0.12), Y1 - 0.1, Z1 + 0.012, 0.45), LAMP.tail);
      // tail lamp clusters on the under-run bar
      p.pbr(box(0.42, 0.18, 0.05, s * 0.9, 0.86, 4.43, 0.45), 'black');
      p.lamp(box(0.16, 0.11, 0.012, s * 1.0, 0.86, 4.462, 0.45), LAMP.tail);
      p.lamp(box(0.1, 0.11, 0.012, s * 0.85, 0.86, 4.462, 0.45), LAMP.amber.map((v) => v * 0.7));
      p.lamp(box(0.07, 0.11, 0.012, s * 0.74, 0.86, 4.462, 0.45), [0.55, 0.55, 0.55]);
      p.pbr(box(0.1, 0.45, 0.1, s * 0.6, 0.78, 4.32, 0.3), 'matte');
    }
    p.pbr(box(2.3, 0.11, 0.1, 0, 0.58, 4.34, 0.35), 'satin');
    sticker(p, 2.2, 0.085, [0, 448, 1024, 40], 0, Y0 + 0.07, Z1 + 0.03, 0);
    sticker(p, 1.5, 0.375, [0, 128, 1024, 256], 0, 2.9, Z1 + 0.034, 0);

    const front = truckWheel(R, { width: 0.31 }), rear = truckWheel(R, { width: 0.27, dual: true });
    const wheels = [];
    for (const s of [-1, 1]) wheels.push({ at: [s * 1.04, R, FA], geo: front }, { at: [s * 0.92, R, RA[0]], geo: rear }, { at: [s * 0.92, R, RA[1]], geo: rear });

    return {
      radius: R, lean: 0, hood: [dx, 2.55, -4.05], spot: [0, 0.8, -4.5], length: 8.8,
      body: p.build(), wheels,
      shadow: { boxes: [[0, 0.1, 1.26, 4.35, 0.62], [-1.04, FA, 0.2, 0.34, 0.8], [1.04, FA, 0.2, 0.34, 0.8], [-0.94, 2.6, 0.34, 1.05, 0.8], [0.94, 2.6, 0.34, 1.05, 0.8]], w: 4.2, l: 11 },
      paintOpts: { metal: 0.3, rough: 0.3 },
      atlas,
      instance({ tilt, mesh }) {
        const grip = steeringWheel(0.235, mesh, tilt, [dx, 2.02, -3.8], 0.5);
        const driver = makeRider('m05', {});
        tilt.add(driver.root);
        return (t, dt, { turn: yaw }) => {
          const steer = clamp((yaw ?? 0) * 6, -1.1, 1.1) + Math.sin(t * 1.2) * 0.025;
          const [l, r] = grip(steer);
          driver.pose({
            hip: [dx, 1.76 + Math.sin(t * 12) * 0.002, -3.36], lean: 0.09,
            headPitch: 0.06, headTurn: Math.sin(t * 0.15) * 0.3 + (yaw ?? 0) * 0.8,
            handL: l, handR: r,
            gripL: { along: [0.25, 0.45, -0.86], palm: [0.9, -0.3, 0.3] }, gripR: { along: [-0.25, 0.45, -0.86], palm: [-0.9, -0.3, 0.3] },
            elbow: [0.55, -0.8, 0.25],
            footL: [dx - 0.15, 1.36, -3.82], footR: [dx + 0.15, 1.36, -3.82], knee: 0.22, kneeUp: 0.6,
          });
        };
      },
    };
  },
};

/* ====================================================================== open four-wheel drive */
function offroadWheel(R, w = 0.27) {
  const p = new Parts();
  const h = w / 2;
  p.pbr(lathe([[R * 0.6, -h * 0.7], [R * 0.66, -h * 0.92], [R - 0.1, -h * 1.06], [R - 0.05, -h], [R - 0.028, -h * 0.82], [R - 0.028, h * 0.82], [R - 0.05, h], [R - 0.1, h * 1.06], [R * 0.66, h * 0.92], [R * 0.6, h * 0.7]], 48), 'tyre');
  // staggered tread blocks running out over the shoulders
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(h * 0.9, 0.034, (Math.PI * 2 * R / n) * 0.55);
      g.rotateY(s * 0.22).translate(s * h * 0.46, R - 0.017, 0).rotateX(a + (s > 0 ? Math.PI / n : 0));
      p.pbr(g, 'tyre');
      const lug = new THREE.BoxGeometry(0.02, 0.075, (Math.PI * 2 * R / n) * 0.4).translate(s * h * 0.98, R - 0.055, 0).rotateX(a + (s > 0 ? Math.PI / n : 0));
      p.pbr(lug, 'tyre');
    }
  }
  const rim = R * 0.6;
  for (const s of [-1, 1]) {
    const x = s * h * 0.72;
    p.pbr(lathe([[rim, -0.012], [rim + 0.008, 0.006], [rim - 0.022, 0.012], [rim - 0.04, -0.026], [rim * 0.62, -0.034], [rim * 0.42, -0.004], [rim * 0.22, 0], [rim * 0.2, 0.04], [rim * 0.12, 0.055], [0, 0.058]], 36).scale(s, 1, 1).translate(x, 0, 0), 'satin');
    if (s < 0) {
      const g = p.bins.pbr[p.bins.pbr.length - 1], idx = g.index.array;
      for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
      g.computeVertexNormals();
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      p.pbr(new THREE.CircleGeometry(rim * 0.14, 14).rotateY((s * Math.PI) / 2).translate(x - s * 0.031, Math.cos(a) * rim * 0.66, Math.sin(a) * rim * 0.66), 'matte');
      p.pbr(cyl(0.012, 0.015, 0.03, 6, { axis: 'x', x: x + s * 0.006, y: Math.cos(a + 0.5) * rim * 0.31, z: Math.sin(a + 0.5) * rim * 0.31 }), 'chrome');
    }
    p.pbr(torus(rim - 0.008, 0.008, 40, 5).rotateY(Math.PI / 2).translate(s * (h * 0.72 + 0.004), 0, 0), 'alu');
  }
  return p.build();
}

export const jeep = {
  id: 'open-4x4',
  build(leftHand) {
    const kerb = leftHand ? -1 : 1;
    const R = 0.42, FA = -1.28, RA = 1.18;
    const p = new Parts();
    const leather = ['#4a2e1f', 0.62, 0];

    // bonnet and cowl
    const bonnet = loft([
      [-1.82, [[0, 1.1], [0.3, 1.096], [0.44, 1.075], [0.49, 1.0], [0.49, 0.66], [0, 0.64]]],
      [-1.68, [[0, 1.14], [0.36, 1.136], [0.51, 1.11], [0.55, 1.0], [0.55, 0.62], [0, 0.6]]],
      [-0.64, [[0, 1.25], [0.5, 1.245], [0.7, 1.21], [0.76, 1.08], [0.77, 0.56], [0, 0.54]]],
    ], { nz: 24, sub: 4 });
    p.paint(bonnet);
    p.pbr(tube([V(0, 1.105, -1.82), V(0, 1.147, -1.68), V(0, 1.258, -0.66)], 0.008, { seg: 20, radial: 5, straight: true }), 'satin');
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) p.pbr(box(0.14, 0.008, 0.022, s * 0.3, 1.198 - i * 0.0062, -1.05 - i * 0.058, 0.4), 'matte');
      p.pbr(box(0.05, 0.03, 0.09, s * 0.56, 1.1, -1.55, 0.4), 'black');
    }
    // grille: horizontal bars in a rounded surround, round lamps beside it
    p.paint(extrude(rounded([[-0.56, 0.64, 0.08], [0.56, 0.64, 0.08], [0.5, 1.09, 0.1], [-0.5, 1.09, 0.1]]), 0.07, { plane: 'xy', bevel: 0.02 }).translate(0, 0, -1.855));
    p.pbr(box(0.5, 0.32, 0.02, 0, 0.86, -1.894, 0.3), 'black');
    for (let i = 0; i < 5; i++) p.pbr(box(0.5, 0.024, 0.025, 0, 0.73 + i * 0.065, -1.905, 0.4), 'chrome');
    for (const s of [-1, 1]) {
      p.pbr(lathe([[0.098, 0.03], [0.112, 0.012], [0.108, -0.025], [0.09, -0.035]], 32, 'z').translate(s * 0.38, 0.9, -1.9), 'chrome');
      p.pbr(new THREE.CircleGeometry(0.094, 32).rotateY(Math.PI).translate(s * 0.38, 0.9, -1.915), ['#cfd6e0', 0.04, 1]);
      p.lamp(new THREE.CircleGeometry(0.04, 24).rotateY(Math.PI).translate(s * 0.38, 0.895, -1.926), LAMP.head);
      p.lamp(torus(0.06, 0.004, 32, 5).translate(s * 0.38, 0.9, -1.928), LAMP.drl);
      p.add(sphere(0.096, 0, 0, 0, 24, 10).scale(1, 1, 0.3).translate(s * 0.38, 0.9, -1.905), 'glass');
      p.lamp(box(0.09, 0.045, 0.015, s * 0.38, 0.73, -1.902, 0.45), LAMP.amber);
      p.pbr(box(0.03, 0.26, 0.012, s * 0.38, 0.9, -1.933, 0.3), 'black');

      // flat front wings and rear arch flares
      p.paint(extrude([[-1.93, 0.8], [-1.78, 0.985], [-0.84, 1.0], [-0.62, 0.66], [-0.58, 0.52], [-0.66, 0.52], [-0.72, 0.66], [-0.9, 0.94], [-1.74, 0.925], [-1.87, 0.77]], 0.36, { plane: 'zy', bevel: 0.014 }).translate(s * 0.74, 0, 0));
      p.pbr(box(0.07, 0.035, 0.11, s * 0.8, 1.01, -1.6, 0.4), 'black');
      p.lamp(box(0.055, 0.025, 0.012, s * 0.8, 1.012, -1.66, 0.4), LAMP.amber);
      const flare = [];
      for (let i = 0; i <= 14; i++) { const a = -1.45 + (i / 14) * 2.9; flare.push([RA + Math.sin(a) * 0.6, R + Math.cos(a) * 0.6]); }
      for (let i = 14; i >= 0; i--) { const a = -1.4 + (i / 14) * 2.8; flare.push([RA + Math.sin(a) * 0.525, R + Math.cos(a) * 0.525]); }
      p.pbr(extrude(flare, 0.16, { plane: 'zy', bevel: 0.012 }).translate(s * 0.86, 0, 0), 'satin');

      // body side with the low doorway and the rear arch
      const side = [[-0.66, 0.52], [0.66, 0.52]];
      for (let i = 0; i <= 14; i++) { const a = -1.375 + (i / 14) * 2.75; side.push([RA + Math.sin(a) * 0.53, R + Math.cos(a) * 0.53]); }
      side.push([1.72, 0.52], [1.86, 0.52], [1.9, 0.6], [1.9, 1.13], [1.86, 1.17], [0.6, 1.17], [0.5, 1.1], [0.42, 0.86], [-0.3, 0.86], [-0.44, 1.02], [-0.52, 1.19], [-0.66, 1.2]);
      p.paint(extrude(side, 0.06, { plane: 'zy', bevel: 0.016 }).translate(s * 0.75, 0, 0));
      p.pbr(tube([V(s * 0.75, 1.215, -0.64), V(s * 0.75, 1.2, -0.52), V(s * 0.75, 1.02, -0.43), V(s * 0.75, 0.875, -0.3), V(s * 0.75, 0.875, 0.41), V(s * 0.75, 1.1, 0.5), V(s * 0.75, 1.185, 0.62), V(s * 0.75, 1.188, 1.85)], 0.022, { seg: 60, radial: 8, straight: true }), 'satin');
      for (const z of [-0.6, 0.56, 0.72, 1.82]) p.pbr(cyl(0.009, 0.009, 0.012, 8, { axis: 'x', x: s * 0.792, y: 0.62, z }), 'steel');
      p.pbr(box(0.025, 0.05, 0.14, s * 0.79, 1.02, -0.56, 0.4), 'black');
      // step bar
      p.pbr(tube([V(s * 0.76, 0.5, -0.62), V(s * 0.92, 0.43, -0.54), V(s * 0.92, 0.43, 0.55), V(s * 0.76, 0.5, 0.63)], 0.038, { seg: 30, radial: 12, straight: true }), 'black');
      p.pbr(box(0.14, 0.018, 0.9, s * 0.9, 0.47, 0.0, 0.3), 'alu');
      // windscreen post hinges, mirrors
      p.pbr(cyl(0.02, 0.02, 0.05, 10, { axis: 'x', x: s * 0.72, y: 1.27, z: -0.6 }), 'chrome');
      p.pbr(tube([V(s * 0.73, 1.34, -0.59), V(s * 0.86, 1.36, -0.62), V(s * 0.92, 1.42, -0.62)], 0.011, { seg: 10 }), 'black');
      p.pbr(box(0.14, 0.17, 0.055, s * 0.96, 1.47, -0.62, 0.45), 'black');
      p.pbr(box(0.115, 0.145, 0.008, s * 0.96, 1.47, -0.59, 0.45), ['#9fb0c4', 0.03, 1]);
      // suspension seen under the arches
      for (const z of [FA, RA]) {
        p.pbr(spring(V(s * 0.54, R + 0.02, z), V(s * 0.54, 0.74, z), 0.055, 0.012, 6), 'steel');
        p.pbr(rod(V(s * 0.6, R - 0.04, z + 0.14), V(s * 0.6, 0.72, z + 0.2), 0.022, 8), 'alu');
      }
      // tail lamps
      p.pbr(box(0.14, 0.24, 0.04, s * 0.66, 0.88, 1.915, 0.45), 'black');
      p.lamp(box(0.1, 0.11, 0.012, s * 0.66, 0.93, 1.942, 0.45), LAMP.tail);
      p.lamp(box(0.1, 0.07, 0.012, s * 0.66, 0.82, 1.942, 0.45), LAMP.amber.map((v) => v * 0.7));
    }
    // axles, underside, floor and tailgate
    for (const z of [FA, RA]) {
      p.pbr(rod(V(-0.72, R, z), V(0.72, R, z), 0.045, 10), 'matte');
      p.pbr(sphere(0.12, 0.12, R, z, 16, 12), 'matte');
    }
    p.pbr(box(0.9, 0.14, 3.3, 0, 0.53, 0, 0.2), 'matte');
    p.pbr(box(1.46, 0.05, 2.55, 0, 0.59, 0.6, 0.2), 'matte');
    for (let i = -4; i <= 4; i++) p.pbr(box(0.04, 0.008, 2.4, i * 0.15, 0.62, 0.62, 0.3), 'satin');
    p.paint(box(1.44, 0.6, 0.055, 0, 0.86, 1.875, 0.25));
    p.pbr(box(1.5, 0.035, 0.085, 0, 1.175, 1.875, 0.35), 'satin');
    for (const s of [-1, 1]) p.pbr(box(0.06, 0.1, 0.03, s * 0.42, 0.62, 1.905, 0.4), 'steel');
    // cowl panel and dashboard
    p.paint(box(1.5, 0.1, 0.12, 0, 1.19, -0.62, 0.45));
    p.paint(box(1.44, 0.34, 0.05, 0, 0.99, -0.6, 0.3));
    for (const x of [-0.16, 0.02, 0.18]) p.pbr(cyl(0.055, 0.055, 0.016, 24, { axis: 'z', x, y: 1.07, z: -0.566 }), 'black');
    for (const x of [-0.16, 0.02, 0.18]) p.pbr(torus(0.056, 0.006, 28, 5).translate(x, 1.07, -0.556), 'chrome');
    for (const x of [-0.46, 0.46]) {
      const dxx = -0.38 * kerb;
      if (Math.sign(x) === Math.sign(dxx)) p.pbr(box(0.3, 0.16, 0.03, dxx, 1.07, -0.565, 0.4), 'black');
    }
    p.pbr(tube([V(0.34 * kerb, 1.1, -0.55), V(0.38 * kerb, 1.12, -0.5), V(0.56 * kerb, 1.12, -0.5), V(0.6 * kerb, 1.1, -0.55)], 0.016, { seg: 14, straight: true }), 'black');
    // gear levers
    p.pbr(rod(V(0, 0.62, -0.2), V(-0.03 * kerb, 0.95, -0.12), 0.012), 'chrome');
    p.pbr(sphere(0.034, -0.03 * kerb, 0.96, -0.12, 12, 8), 'black');
    p.pbr(rod(V(0.1 * kerb, 0.62, -0.1), V(0.11 * kerb, 0.84, -0.04), 0.01), 'steel');
    p.pbr(sphere(0.026, 0.11 * kerb, 0.85, -0.04, 10, 8), ['#8a1f16', 0.4, 0]);

    // folding windscreen
    const fr = [[-0.73, 1.25, -0.625], [-0.72, 1.82, -0.54], [-0.66, 1.88, -0.53], [0, 1.885, -0.53], [0.66, 1.88, -0.53], [0.72, 1.82, -0.54], [0.73, 1.25, -0.625]];
    p.paint(tube(fr.map((q) => V(...q)), 0.032, { seg: 60, radial: 8, straight: true }));
    p.paint(tube([V(-0.73, 1.285, -0.62), V(0.73, 1.285, -0.62)], 0.032, { seg: 4, straight: true }));
    p.add(patch((u, v) => V(mix(-0.7, 0.7, u), mix(1.3, 1.855, v), mix(-0.618, -0.534, v)), 8, 6, V(0, 1.5, 1)), 'glass');
    for (const s of [-1, 1]) p.pbr(tube([V(s * 0.12, 1.3, -0.66), V(s * 0.34, 1.46, -0.63), V(s * 0.5, 1.58, -0.61)], 0.008, { seg: 8 }), 'black');
    // lamp bar above the screen
    for (const x of [-0.45, -0.15, 0.15, 0.45]) {
      p.pbr(cyl(0.062, 0.05, 0.07, 20, { axis: 'z', x, y: 1.975, z: -0.53 }), 'black');
      p.pbr(new THREE.CircleGeometry(0.052, 20).rotateY(Math.PI).translate(x, 1.975, -0.567), ['#cfd6e0', 0.04, 1]);
      p.pbr(rod(V(x, 1.91, -0.53), V(x, 1.93, -0.53), 0.012), 'black');
    }

    // roll cage with padding
    const bar = (pts, r = 0.036, mat = 'black') => p.pbr(tube(pts.map((q) => V(...q)), r, { seg: pts.length * 8, radial: 10, straight: true }), mat);
    bar([[-0.69, 0.62, 0.56], [-0.68, 1.8, 0.6], [-0.58, 1.93, 0.61], [0.58, 1.93, 0.61], [0.68, 1.8, 0.6], [0.69, 0.62, 0.56]]);
    for (const s of [-1, 1]) {
      bar([[s * 0.66, 1.87, 0.62], [s * 0.7, 1.7, 1.1], [s * 0.7, 1.17, 1.78]], 0.03);
      bar([[s * 0.63, 1.91, 0.57], [s * 0.7, 1.87, -0.52]], 0.02);
      bar([[s * 0.68, 1.25, 0.59], [s * 0.678, 1.66, 0.6]], 0.047, 'matte');
    }

    // seats
    const dx = -0.38 * kerb;
    for (const x of [-0.38, 0.38]) {
      p.pbr(box(0.48, 0.14, 0.48, x, 0.76, 0.1, 0.45, 2), leather);
      p.pbr(box(0.48, 0.56, 0.12, x, 1.1, 0.38, 0.45, 2).rotateX(0), leather);
      for (const o of [-0.1, 0, 0.1]) p.pbr(box(0.012, 0.44, 0.012, x + o, 1.1, 0.315, 0.3), ['#3b2418', 0.6, 0]);
      p.pbr(box(0.26, 0.15, 0.09, x, 1.47, 0.42, 0.45), leather);
      for (const o of [-0.07, 0.07]) p.pbr(rod(V(x + o, 1.36, 0.42), V(x + o, 1.43, 0.42), 0.008), 'chrome');
      p.pbr(box(0.4, 0.12, 0.42, x, 0.66, 0.1, 0.2), 'satin');
    }
    p.pbr(box(1.2, 0.16, 0.42, 0, 0.82, 1.3, 0.45, 2), leather);
    p.pbr(box(1.2, 0.46, 0.1, 0, 1.1, 1.56, 0.45, 2), leather);

    // spare wheel on the tailgate and a fuel can
    const spare = offroadWheel(R, 0.25);
    for (const [bin, g] of Object.entries(spare)) p.add(g.clone().rotateY(Math.PI / 2).translate(-0.12, 0.98, 2.06), bin);
    p.pbr(box(0.3, 0.42, 0.17, 0.52, 0.98, 2.02, 0.35, 3), ['#39452b', 0.55, 0.2]);
    for (const s of [-1, 1]) p.pbr(tube([V(0.42, 0.85 + 0.13 * (s + 1), 2.108), V(0.52, 0.98, 2.112), V(0.62, 1.11 - 0.13 * (s + 1), 2.108)], 0.008, { seg: 4, straight: true }), ['#2f3a22', 0.5, 0.2]);
    p.pbr(box(0.12, 0.05, 0.06, 0.52, 1.215, 2.02, 0.4), 'black');
    p.pbr(box(0.34, 0.03, 0.2, 0.52, 0.76, 2.02, 0.3), 'black');

    // bumpers, winch, shackles, plates, aerial
    p.pbr(box(1.78, 0.14, 0.14, 0, 0.6, -1.98, 0.3, 2), 'black');
    p.pbr(cyl(0.075, 0.075, 0.42, 20, { axis: 'x', y: 0.73, z: -1.97 }), 'steel');
    for (const s of [-1, 1]) {
      p.pbr(box(0.08, 0.16, 0.13, s * 0.26, 0.72, -1.97, 0.35), 'black');
      p.pbr(torus(0.05, 0.016, 20, 8).rotateY(Math.PI / 2).translate(s * 0.62, 0.57, -2.07), ['#c8361c', 0.4, 0.3]);
      p.pbr(box(0.42, 0.13, 0.12, s * 0.62, 0.58, 1.95, 0.35), 'black');
      p.pbr(tube([V(s * 0.3, 0.66, -2.02), V(s * 0.45, 0.82, -2.02), V(s * 0.7, 0.8, -1.99), V(s * 0.82, 0.66, -1.98)], 0.026, { seg: 24, radial: 8 }), 'black');
    }
    p.pbr(cyl(0.02, 0.025, 0.05, 10, { x: 0.68 * kerb, y: 1.3, z: -0.72 }), 'black');
    p.pbr(tube([V(0.68 * kerb, 1.32, -0.72), V(0.69 * kerb, 1.95, -0.68), V(0.72 * kerb, 2.45, -0.56)], (t) => 0.006 - t * 0.003, { seg: 20, radial: 5 }), 'black');
    for (const [y, z, yaw] of [[0.6, -2.056, Math.PI], [0.6, 2.014, 0]]) {
      const g = label(0.42, 0.105, [0, 0, 440, 110], ATLAS);
      g.rotateY(yaw).translate(yaw ? 0 : -0.6, y, z);
      p.add(g, 'decal');
    }

    const wheelGeo = offroadWheel(R);
    return {
      radius: R, lean: 0, hood: [dx, 1.72, -0.35], spot: [0, 0.9, -1.98], length: 4.1,
      body: p.build(),
      wheels: [-1, 1].flatMap((s) => [{ at: [s * 0.8, R, FA], geo: wheelGeo }, { at: [s * 0.8, R, RA], geo: wheelGeo }]),
      shadow: { boxes: [[0, 0, 0.82, 1.9, 0.55], [-0.8, FA, 0.16, 0.28, 0.8], [0.8, FA, 0.16, 0.28, 0.8], [-0.8, RA, 0.16, 0.28, 0.8], [0.8, RA, 0.16, 0.28, 0.8]], w: 3, l: 5.2 },
      paintOpts: { metal: 0.35, rough: 0.34 },
      atlas,
      instance({ tilt, mesh }) {
        const grip = steeringWheel(0.19, mesh, tilt, [dx, 1.14, -0.25], 0.55);
        const driver = makeRider('f08', {});
        const guest = makeRider('m12', { hat: ['cap', '#7a6a45'] });
        tilt.add(driver.root, guest.root);
        return (t, dt, { turn: yaw, speed }) => {
          const steer = clamp((yaw ?? 0) * 6, -1.1, 1.1) + Math.sin(t * 1.4) * 0.025;
          const [l, r] = grip(steer);
          const jolt = Math.sin(t * 13) * 0.004 * Math.min(1, speed / 8);
          driver.pose({
            hip: [dx, 0.92 + jolt, 0.16], lean: 0.08,
            headPitch: 0.02, headTurn: Math.sin(t * 0.19) * 0.35 + (yaw ?? 0) * 0.8,
            handL: l, handR: r,
            gripL: { along: [0.25, 0.45, -0.86], palm: [0.9, -0.3, 0.3] }, gripR: { along: [-0.25, 0.45, -0.86], palm: [-0.9, -0.3, 0.3] },
            elbow: [0.55, -0.8, 0.25],
            footL: [dx - 0.12, 0.72, -0.48], footR: [dx + 0.12, 0.72, -0.48], knee: 0.2, kneeUp: 0.7,
          });
          guest.pose({
            hip: [-dx, 0.92 + jolt, 0.18], lean: -0.1,
            headPitch: Math.sin(t * 0.27) * 0.06, headTurn: Math.sin(t * 0.14) * 0.7,
            handL: [-dx - 0.1, 0.96 + jolt, -0.1], handR: [-dx + 0.13, 0.96 + jolt, -0.09],
            gripL: { along: [0.1, -0.35, -0.93], palm: [0, -0.93, 0.35] }, gripR: { along: [-0.1, -0.35, -0.93], palm: [0, -0.93, 0.35] },
            elbow: [0.55, -0.8, 0.35],
            footL: [-dx - 0.13, 0.72, -0.44], footR: [-dx + 0.13, 0.72, -0.44], knee: 0.2, kneeUp: 0.7, pelvis: 0.85,
          });
        };
      },
    };
  },
};

export const TRUCKS = { truck, jeep };
