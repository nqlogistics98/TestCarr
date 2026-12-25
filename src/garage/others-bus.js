// A long-distance coach and a double-deck city bus. `leftHand` swaps the driver and doors for
// countries that drive on the left, so doors always open onto the pavement.
import * as THREE from 'three';
import { Parts, V, mix, clamp, linspace, box, cyl, sphere, torus, lathe, extrude, rounded, patch, tube, rod, spin } from './others-kit.js';
import { LAMP, canvasTexture, drawPlate, label } from './others-common.js';
import { makeRider } from './others-rider.js';
import { shell, archY, archLiner, truckWheel, steeringWheel, seat } from './others-shell.js';

const ATLAS = [1024, 1024];
// destination board, plates and livery share one sheet per bus
function atlas(dest, number) {
  return () => canvasTexture(ATLAS[0], ATLAS[1], (g) => {
    g.clearRect(0, 0, 1024, 1024);
    drawPlate(g, 0, 0, 440, 110, [number]);
    // livery: two long swept bands, transparent elsewhere
    g.save();
    g.translate(0, 256);
    for (const [y0, h, c] of [[150, 46, '#f1ede2'], [205, 20, '#c9a24a'], [232, 8, '#f1ede2']]) {
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, y0 + h);
      g.bezierCurveTo(300, y0 + h, 520, y0 + h - 10, 1024, y0 - 120 + h * 0.5);
      g.lineTo(1024, y0 - 120);
      g.bezierCurveTo(520, y0 - 6, 300, y0, 0, y0);
      g.closePath(); g.fill();
    }
    g.restore();
    // fictional tour company lettering
    g.fillStyle = '#f4f1e8';
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = 'italic 800 92px "Segoe UI", "Liberation Sans", Arial, sans-serif';
    g.fillText(dest, 12, 190);
    g.font = '600 34px "Segoe UI", "Liberation Sans", Arial, sans-serif';
    g.fillStyle = '#d9b869';
    g.fillText('TOUR & TRAVEL', 16, 240);
  });
}

// amber LED destination board
function ledBoard(number, text) {
  return () => canvasTexture(1024, 160, (g) => {
    g.fillStyle = '#050505'; g.fillRect(0, 0, 1024, 160);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 40;
    const t = c.getContext('2d', { willReadFrequently: true });
    t.fillStyle = '#fff'; t.textBaseline = 'middle'; t.textAlign = 'left';
    t.font = 'bold 30px "Liberation Sans", Arial, sans-serif';
    t.fillText(number, 8, 22);
    t.textAlign = 'center';
    t.font = 'bold 25px "Liberation Sans", Arial, sans-serif';
    t.fillText(text, 156, 22, 190);
    const px = t.getImageData(0, 0, 256, 40).data;
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 256; x++) {
        const on = px[(y * 256 + x) * 4 + 3] > 110;
        g.fillStyle = on ? '#ffb020' : '#171310';
        g.beginPath(); g.arc(x * 4 + 2, y * 4 + 2, on ? 1.9 : 1.2, 0, Math.PI * 2); g.fill();
      }
    }
  });
}

// plain label quad, optionally facing sideways or back
function sticker(p, w, h, rect, x, y, z, yaw = 0, bin = 'decal', size = ATLAS) {
  const g = label(w, h, rect, size);
  g.rotateY(yaw).translate(x, y, z);
  p.add(g, bin);
}

function busLamps(p, x, y, z, dir, { stacked = false } = {}) {
  for (const s of [-1, 1]) {
    if (dir < 0) {
      p.pbr(box(0.42, 0.18, 0.04, x * s, y, z, 0.45), 'black');
      p.lamp(box(0.14, 0.09, 0.012, (x + 0.09) * s, y, z - 0.024, 0.4), LAMP.head);
      p.lamp(box(0.13, 0.09, 0.012, (x - 0.07) * s, y, z - 0.024, 0.4), LAMP.head.map((v) => v * 0.55));
      p.lamp(box(0.4, 0.018, 0.012, x * s, y + 0.105, z - 0.026, 0.4), LAMP.drl);
      p.lamp(box(0.1, 0.05, 0.012, (x + 0.12) * s, y - 0.19, z - 0.01, 0.4), LAMP.amber);
    } else {
      p.pbr(box(0.18, stacked ? 0.62 : 0.4, 0.035, x * s, y, z, 0.45), 'black');
      p.lamp(box(0.13, 0.2, 0.012, x * s, y + 0.08, z + 0.022, 0.45), LAMP.tail);
      p.lamp(box(0.13, 0.09, 0.012, x * s, y - 0.09, z + 0.022, 0.45), LAMP.amber.map((v) => v * 0.7));
      p.lamp(box(0.13, 0.05, 0.012, x * s, y - 0.18, z + 0.022, 0.45), [0.6, 0.6, 0.6]);
    }
  }
}

// long mirrors on arms, as carried by coaches
function busMirrors(p, halfW, y, z, drop = 0.55) {
  for (const s of [-1, 1]) {
    p.pbr(tube([V((halfW - 0.06) * s, y + 0.42, z + 0.3), V((halfW + 0.12) * s, y + 0.46, z - 0.1), V((halfW + 0.16) * s, y + 0.3, z - 0.28), V((halfW + 0.16) * s, y - drop * 0.3, z - 0.3)], 0.035, { seg: 24, radial: 8 }), 'black');
    p.pbr(box(0.16, 0.42, 0.12, (halfW + 0.16) * s, y - drop * 0.5, z - 0.3, 0.45), 'black');
    p.pbr(box(0.13, 0.36, 0.01, (halfW + 0.16) * s, y - drop * 0.5, z - 0.238, 0.45), ['#9fb0c4', 0.03, 1]);
    p.pbr(box(0.13, 0.11, 0.1, (halfW + 0.16) * s, y - drop * 0.5 - 0.29, z - 0.3, 0.45), 'black');
  }
}

/* ====================================================================== coach */
export const coach = {
  id: 'coach',
  build(leftHand) {
    const kerb = leftHand ? -1 : 1;            // doors face the pavement
    const HW = 1.27, TOP = 3.46, FLOOR = 0.4;
    const R = 0.52, FRONT = -3.55, REAR = 3.2;
    const p = new Parts();
    const body = shell({
      radius: 0.36, bulgeF: 0.09, bulgeR: 0.05,
      width: (y) => {
        const roof = TOP - 0.34;
        let w = HW - Math.max(0, y - 1.7) * 0.022 - Math.max(0, 0.7 - y) * 0.06;
        if (y > roof) w -= 0.34 * (1 - Math.sqrt(Math.max(0, 1 - ((y - roof) / 0.36) ** 2)));
        return w;
      },
      front: (y) => -5.98 + Math.max(0, y - 1.25) * 0.14 + Math.max(0, y - 2.9) ** 2 * 1.2 + Math.max(0, 0.65 - y) * 0.2,
      rear: (y) => 5.9 - Math.max(0, y - 2.9) ** 2 * 0.9 - Math.max(0, y - 1.3) * 0.02,
    });
    const zSide = (t, y = 1) => mix(-5.98 + 0.36, 5.9 - 0.36, t - 2);
    const arches = (t) => archY(zSide(t), [FRONT, REAR], FLOOR, 0.62, R);
    // door: a gap in the kerb-side lower body in front of the first axle
    const door = [-5.55, -4.42];
    const tz = (z) => body.tz(z, 1.5);

    for (const s of [1, -1]) {
      const isKerb = s === kerb;
      // lower body and waist
      p.paint(body.panel(0, 2, FLOOR, 1.28, { side: s }));
      p.paint(body.panel(3, 5, FLOOR, 1.62, { side: s }));
      if (isKerb) {
        p.paint(body.panel(2, tz(door[0]), arches, 1.28, { side: s }));
        p.paint(body.panel(tz(door[1]), 3, arches, 1.28, { side: s, nt: 90 }));
      } else p.paint(body.panel(2, 3, arches, 1.28, { side: s, nt: 96 }));
      p.paint(body.panel(isKerb ? tz(door[1]) : 1.85, 3, 1.28, 1.64, { side: s }));
      // windscreen and the front quarter glass
      p.glass(body.panel(0, 1.82, 1.3, 2.98, { side: s, inset: 0.012 }));
      p.pbr(body.panel(1.82, 2.0, 1.28, 2.98, { side: s }), 'black');
      // long flush side glazing with slim black pillars
      p.glass(body.panel(isKerb ? tz(door[1]) : 2.0, 3, 1.66, 2.94, { side: s, inset: 0.014 }));
      if (!isKerb) p.pbr(body.panel(2, 2.02, 1.64, 2.98, { side: s }), 'black');
      p.pbr(body.panel(isKerb ? tz(door[1]) : 2, 3, 1.62, 1.68, { side: s, inset: -0.004 }), 'black');
      p.pbr(body.panel(isKerb ? tz(door[1]) : 2, 3, 2.92, 2.98, { side: s, inset: -0.004 }), 'black');
      for (let z = -3.9; z <= 4.3; z += 1.36) p.pbr(body.panel(tz(z - 0.035), tz(z + 0.035), 1.66, 2.94, { side: s, inset: -0.003 }), 'black');
      p.pbr(body.panel(tz(4.95), 3, 1.62, 2.98, { side: s, inset: -0.002 }), 'black');
      p.paint(body.panel(3, 4.1, 1.62, 2.98, { side: s }));
      p.pbr(body.panel(4.1, 5, 1.9, 2.85, { side: s }), 'black');
      p.paint(body.panel(4.1, 5, 1.62, 1.9, { side: s }));
      p.paint(body.panel(4.1, 5, 2.85, 2.98, { side: s }));
      // roof fascia
      p.paint(body.panel(0, 5, 2.98, TOP, { side: s, ny: 8 }));
      p.pbr(body.panel(0, 0.93, 3.02, 3.24, { side: s, inset: -0.006 }), 'black');
      // dark skirt, front bumper and grille
      p.pbr(body.panel(0, 2, FLOOR - 0.06, 0.64, { side: s, inset: -0.012 }), 'satin');
      p.pbr(body.panel(3, 5, FLOOR - 0.06, 0.66, { side: s, inset: -0.012 }), 'satin');
      p.pbr(body.panel(0, 0.6, 0.68, 0.98, { side: s, inset: -0.008 }), 'black');
      p.pbr(body.frame(0.02, 1.8, 1.31, 2.97, { side: s, radius: 0.022, n: 18 }), 'black');
      // luggage hatches
      for (const [z0, z1] of [[-2.78, -1.2], [-1.16, 0.55], [0.6, 2.35], [4.05, 5.2]]) {
        p.pbr(body.frame(tz(z0), tz(z1), 0.52, 1.18, { side: s, radius: 0.006, inset: -0.001 }), 'matte');
        p.pbr(box(0.02, 0.035, 0.16, s * (HW - 0.012), 1.08, (z0 + z1) / 2, 0.45), 'satin');
      }
      for (let z = -4.2; z < 5.4; z += 1.9) p.lamp(box(0.012, 0.035, 0.09, s * (HW - 0.004), 0.52, z, 0.45), LAMP.side);
      // livery sweep and company lettering on the flanks
      const g = label(9.4, 0.93, [0, 256, 1024, 256], ATLAS, 1);
      g.rotateY((s * Math.PI) / 2).translate(s * (HW + 0.006), 1.16, 0.6);
      p.add(g, 'decal');
      sticker(p, 1.65, 0.3, [0, 118, 760, 138], s * (HW + 0.008), 1.43, -0.55, (s * Math.PI) / 2); // above the swept bands
    }
    // the passenger door: two glazed leaves set back in a black reveal
    const dz = (door[0] + door[1]) / 2;
    p.pbr(box(0.05, 2.5, 0.06, kerb * (HW - 0.03), 1.62, door[0] + 0.02, 0.3), 'black');
    p.pbr(box(0.05, 2.5, 0.06, kerb * (HW - 0.03), 1.62, door[1] - 0.02, 0.3), 'black');
    p.pbr(box(0.04, 0.05, door[1] - door[0], kerb * (HW - 0.04), 2.9, dz, 0.3), 'black');
    p.pbr(box(0.04, 0.05, door[1] - door[0], kerb * (HW - 0.045), 0.5, dz, 0.3), 'black');
    p.pbr(box(0.03, 2.4, 0.05, kerb * (HW - 0.055), 1.7, dz, 0.3), 'black');
    p.pbr(box(0.03, 0.5, door[1] - door[0] - 0.06, kerb * (HW - 0.06), 0.76, dz, 0.2), 'satin');
    p.glass(box(0.01, 1.82, door[1] - door[0] - 0.1, kerb * (HW - 0.055), 1.94, dz, 0));
    for (const o of [-0.09, 0.09]) p.pbr(rod(V(kerb * (HW - 0.02), 1.35, dz + o), V(kerb * (HW - 0.02), 2.0, dz + o), 0.012), 'chrome');
    p.pbr(box(0.4, 0.06, door[1] - door[0] - 0.1, kerb * (HW - 0.3), 0.55, dz, 0.2), 'matte');
    p.pbr(box(0.4, 0.06, door[1] - door[0] - 0.1, kerb * (HW - 0.55), 0.82, dz, 0.2), 'matte');

    // roof, air-conditioning pod and hatches
    p.paint(body.lid(TOP, { crown: 0.05 }));
    p.paint(box(1.85, 0.24, 3.6, 0, 3.58, 1.2, 0.48));
    for (let i = 0; i < 5; i++) p.pbr(box(1.3, 0.015, 0.16, 0, 3.705, 0.3 + i * 0.42, 0.3), 'satin');
    for (const z of [-3.3, 4.2]) p.pbr(box(0.7, 0.07, 0.7, 0, 3.52, z, 0.45), 'white');
    for (const s of [-1, 1]) {
      p.lamp(box(0.09, 0.04, 0.03, s * 0.86, 3.34, -5.6, 0.45), LAMP.amber);
      p.lamp(box(0.09, 0.04, 0.03, s * 0.86, 3.32, 5.76, 0.45), LAMP.tail);
    }

    // face and tail furniture
    busLamps(p, 0.84, 0.82, -6.04, -1);
    for (let i = 0; i < 4; i++) p.pbr(box(1.0, 0.012, 0.02, 0, 0.72 + i * 0.07, -6.075 + i * 0.002, 0.3), 'chrome');
    p.pbr(box(0.42, 0.11, 0.02, 0, 0.53, -6.08, 0.3), 'black');
    sticker(p, 0.4, 0.1, [0, 0, 440, 110], 0, 0.53, -6.093, Math.PI);
    sticker(p, 0.52, 0.13, [0, 0, 440, 110], 0, 1.0, 5.958, 0);
    sticker(p, 1.7, 0.31, [0, 118, 760, 138], 0, 1.48, 5.955, 0);
    for (const s of [-1, 1]) {
      // wipers lying on the screen
      p.pbr(tube([V(s * 0.12, 1.36, -6.09), V(s * 0.45, 1.8, -6.03), V(s * 0.62, 2.1, -5.98)], 0.012, { seg: 10 }), 'black');
      p.pbr(tube([V(s * 0.36, 1.5, -6.075), V(s * 0.72, 2.25, -5.97)], 0.016, { seg: 2, straight: true }), 'matte');
    }
    busLamps(p, 1.02, 1.2, 5.9, 1);
    p.pbr(box(1.8, 0.62, 0.03, 0, 0.98 - 0.3, 5.93, 0.2), 'black');
    for (let i = 0; i < 9; i++) p.pbr(box(1.7, 0.018, 0.02, 0, 0.42 + i * 0.062, 5.95, 0.3), 'gun');
    p.lamp(box(0.5, 0.03, 0.012, 0, 2.95, 5.92, 0.4), LAMP.tail);
    busMirrors(p, HW, 2.55, -5.75, 0.5);
    sticker(p, 1.9, 0.19, [0, 0, 1024, 160], 0, 3.13, -5.75, Math.PI, 'led', [1024, 160]);

    // wheels wells and underside
    for (const z of [FRONT, REAR]) archLiner(p, z, R, 0.6, HW, FLOOR - 0.04, 'satin');
    p.pbr(box(1.7, 0.2, 10.6, 0, 0.55, 0, 0.2), 'matte');

    // interior seen through the tinted glass
    p.pbr(box(2.3, 0.08, 10.4, 0, 1.2, 0.35, 0.2), 'interior');
    for (const s of [-1, 1]) p.pbr(box(0.02, 0.5, 10.3, s * (HW - 0.09), 1.45, 0.4, 0.2), 'interior');
    for (let z = -3.9; z <= 4.7; z += 0.86) {
      for (const x of [-0.9, -0.44, 0.44, 0.9]) seat(p, x, 1.48, z, Math.abs(z % 1.72) < 0.86 ? ['#26334e', 0.92, 0] : ['#2c3a57', 0.92, 0]);
    }
    for (const s of [-1, 1]) p.pbr(box(0.28, 0.12, 9.4, s * 1.05, 2.9, 0.4, 0.4), 'interior');
    p.lamp(box(0.1, 0.01, 8.8, 0, 3.02, 0.4, 0.4), [0.34, 0.29, 0.21]); // saloon lights
    const dx = -0.72 * kerb; // driver's side
    p.pbr(box(2.3, 0.22, 0.42, 0, 1.34, -5.62, 0.45), 'satin');
    p.pbr(spin(box(0.6, 0.18, 0.3, dx, 1.48, -5.48, 0.45), 'X', 0.3), 'black');
    p.lamp(spin(box(0.3, 0.01, 0.12, dx, 1.575, -5.46, 0.2), 'X', 0.3), [0.05, 0.16, 0.2]);
    seat(p, dx, 1.02, -4.78, ['#1b1b1e', 0.8, 0], { w: 0.5 });

    const wheels = [];
    const front = truckWheel(R, { width: 0.3 }), rear = truckWheel(R, { width: 0.27, dual: true });
    for (const s of [-1, 1]) wheels.push({ at: [s * 1.07, R, FRONT], geo: front }, { at: [s * 0.93, R, REAR], geo: rear });

    return {
      radius: R, lean: 0, hood: [dx, 2.35, -5.7], spot: [0, 0.82, -6.15], length: 12,
      body: p.build(), wheels,
      shadow: { boxes: [[0, 0, 1.3, 6.0, 0.62], [-1.07, FRONT, 0.2, 0.35, 0.8], [1.07, FRONT, 0.2, 0.35, 0.8], [-0.95, REAR, 0.35, 0.35, 0.8], [0.95, REAR, 0.35, 0.35, 0.8]], w: 4.2, l: 14 },
      paintOpts: { metal: 0.35, rough: 0.3 },
      atlas: atlas('ĐƯỜNG CHIỀU', 'DC 24-068'),
      led: ledBoard('24', 'ĐƯỜNG CHIỀU'),
      instance({ tilt, mesh }) {
        const grip = steeringWheel(0.235, mesh, tilt, [dx, 1.74, -5.27], 0.5);
        const driver = makeRider('mbiz', { tint: { top: '#c9d6ee' } });
        tilt.add(driver.root);
        return (t, dt, { turn: yaw }) => {
          const steer = clamp((yaw ?? 0) * 6, -1.1, 1.1) + Math.sin(t * 1.3) * 0.02;
          const [l, r] = grip(steer);
          driver.pose({
            hip: [dx, 1.6 + Math.sin(t * 11) * 0.0015, -4.86], lean: 0.08,
            headPitch: 0.06, headTurn: Math.sin(t * 0.17) * 0.25 + (yaw ?? 0) * 0.8,
            handL: l, handR: r,
            gripL: { along: [0.25, 0.45, -0.86], palm: [0.9, -0.3, 0.3] }, gripR: { along: [-0.25, 0.45, -0.86], palm: [-0.9, -0.3, 0.3] },
            elbow: [0.55, -0.8, 0.25],
            footL: [dx - 0.14, 1.3, -5.3], footR: [dx + 0.14, 1.3, -5.3], knee: 0.2, kneeUp: 0.6,
          });
        };
      },
    };
  },
};

/* ====================================================================== double decker */
export const doubledeck = {
  id: 'double-decker',
  build(leftHand) {
    const kerb = leftHand ? -1 : 1;
    const HW = 1.25, TOP = 4.34, FLOOR = 0.34;
    const R = 0.5, FRONT = -3.2, REAR = 2.55;
    const p = new Parts();
    const body = shell({
      radius: 0.3, bulgeF: 0.07, bulgeR: 0.05,
      width: (y) => {
        const roof = TOP - 0.4;
        let w = HW - Math.max(0, y - 2.6) * 0.018 - Math.max(0, 0.6 - y) * 0.05;
        if (y > roof) w -= 0.36 * (1 - Math.sqrt(Math.max(0, 1 - ((y - roof) / 0.42) ** 2)));
        return w;
      },
      front: (y) => -5.42 + Math.max(0, y - 2.3) * 0.06 + Math.max(0, y - 3.8) ** 2 * 0.9,
      rear: (y) => 5.42 - Math.max(0, y - 2.6) * 0.03 - Math.max(0, y - 3.8) ** 2 * 0.8,
    });
    const tz = (z) => body.tz(z, 1.5);
    const zSide = (t) => mix(-5.42 + 0.3, 5.42 - 0.3, t - 2);
    const arches = (t) => archY(zSide(t), [FRONT, REAR], FLOOR, 0.6, R);
    const doors = [[-4.95, -3.9], [-0.95, 0.35]];
    const cream = 'ivory';

    for (const s of [1, -1]) {
      const isKerb = s === kerb;
      // lower deck walls, leaving the doorways open
      const spans = isKerb ? [[2, tz(doors[0][0])], [tz(doors[0][1]), tz(doors[1][0])], [tz(doors[1][1]), 3]] : [[2, 3]];
      for (const [a, b] of spans) {
        p.paint(body.panel(a, b, arches, 1.24, { side: s, nt: Math.ceil((b - a) * 90) }));
        const g0 = Math.max(a, 2.01), g1 = Math.min(b, tz(3.9));
        if (g1 > g0 + 0.02) {
          p.glass(body.panel(g0, g1, 1.28, 2.14, { side: s, inset: 0.016 }));
          p.pbr(body.frame(g0 + 0.003, g1 - 0.003, 1.27, 2.15, { side: s, radius: 0.016 }), 'black');
        }
        if (b > tz(3.9) + 0.01) p.paint(body.panel(Math.max(a, tz(3.9)), b, 1.24, 2.18, { side: s }));
        p.paint(body.panel(a, b, 1.24, 1.28, { side: s }));
        p.paint(body.panel(a, b, 2.14, 2.18, { side: s }));
      }
      for (let z = -2.65; z <= 3.2; z += 1.28) if (!isKerb || z < doors[1][0] - 0.1 || z > doors[1][1] + 0.1) p.pbr(body.panel(tz(z - 0.04), tz(z + 0.04), 1.28, 2.14, { side: s, inset: -0.002 }), 'black');
      // between decks
      p.paint(body.panel(0, 5, 2.18, 2.74, { side: s, ny: 3 }));
      p.pbr(body.panel(1.99, 3.01, 2.24, 2.3, { side: s, inset: -0.005 }), cream);
      p.pbr(body.panel(1.99, 3.01, 2.64, 2.7, { side: s, inset: -0.005 }), cream);
      // upper deck windows all along
      p.paint(body.panel(1.86, 2.04, 2.74, 3.64, { side: s }));
      p.glass(body.panel(2.04, tz(4.9), 2.77, 3.61, { side: s, inset: 0.016 }));
      p.paint(body.panel(2.04, tz(4.9), 2.74, 2.77, { side: s }));
      p.paint(body.panel(2.04, tz(4.9), 3.61, 3.64, { side: s }));
      p.paint(body.panel(tz(4.9), 4.2, 2.74, 3.64, { side: s }));
      p.pbr(body.frame(2.045, tz(4.9), 2.765, 3.615, { side: s, radius: 0.018, n: 40 }), 'black');
      for (let z = -3.9; z <= 3.8; z += 1.28) p.pbr(body.panel(tz(z - 0.045), tz(z + 0.045), 2.77, 3.61, { side: s, inset: -0.002 }), 'black');
      p.paint(body.panel(0, 5, 3.64, TOP, { side: s, ny: 9 }));
      p.pbr(body.panel(0, 5, 3.72, 3.75, { side: s, inset: -0.006 }), cream);
      // front face: screen, blind box and upper windows
      p.glass(body.panel(0, 1.86, 1.12, 2.14, { side: s, inset: 0.016 }));
      p.paint(body.panel(0, 2, FLOOR, 1.12, { side: s }));
      p.paint(body.panel(0, 2, 2.14, 2.18, { side: s }));
      p.paint(body.panel(1.86, 2, 1.12, 2.14, { side: s }));
      p.pbr(body.frame(0.02, 1.84, 1.13, 2.13, { side: s, radius: 0.022, n: 16 }), 'black');
      p.pbr(body.panel(0, 0.9, 2.27, 2.68, { side: s, inset: -0.008 }), 'black');
      p.glass(body.panel(0, 1.86, 2.8, 3.58, { side: s, inset: 0.016 }));
      p.paint(body.panel(0, 1.86, 2.74, 2.8, { side: s }));
      p.paint(body.panel(0, 1.86, 3.58, 3.64, { side: s }));
      p.pbr(body.frame(0.03, 1.83, 2.81, 3.57, { side: s, radius: 0.022, n: 16 }), 'black');
      // tail
      p.paint(body.panel(3, 5, FLOOR, 2.18, { side: s }));
      p.paint(body.panel(4.2, 5, 2.74, 2.84, { side: s }));
      p.glass(body.panel(4.2, 5, 2.84, 3.56, { side: s, inset: 0.016 }));
      p.paint(body.panel(4.2, 5, 3.56, 3.64, { side: s }));
      p.pbr(body.frame(4.21, 4.99, 2.83, 3.57, { side: s, radius: 0.018, n: 10 }), 'black');
      p.pbr(body.panel(0, 2, FLOOR - 0.04, 0.55, { side: s, inset: -0.012 }), 'satin');
      p.pbr(body.panel(3, 5, FLOOR - 0.04, 0.56, { side: s, inset: -0.012 }), 'satin');
      // a painted advert-style panel carrying the fictional line name
      const g = label(3.2, 0.34, [0, 118, 760, 138], ATLAS);
      g.rotateY((s * Math.PI) / 2).translate(s * (HW + 0.004), 2.47, 0.3);
      p.add(g, 'decal');
      for (let z = -4.1; z < 5; z += 2.1) p.lamp(box(0.012, 0.035, 0.09, s * (HW - 0.002), 0.46, z, 0.45), LAMP.side);
    }
    // doors with glazed leaves
    for (const [z0, z1] of doors) {
      const mid = (z0 + z1) / 2, x = kerb * (HW - 0.045);
      for (const z of [z0 + 0.025, mid, z1 - 0.025]) p.pbr(box(0.05, 1.86, z === mid ? 0.07 : 0.05, x, 1.27, z, 0.3), 'black');
      p.pbr(box(0.05, 0.07, z1 - z0, x, 2.17, mid, 0.3), 'black');
      p.pbr(box(0.05, 0.09, z1 - z0, x, 0.38, mid, 0.3), 'black');
      p.glass(box(0.01, 1.7, z1 - z0 - 0.09, x, 1.27, mid, 0));
      for (const o of [-0.12, 0.12]) p.pbr(rod(V(kerb * (HW - 0.01), 0.9, mid + o), V(kerb * (HW - 0.01), 1.6, mid + o), 0.014), ['#e0a812', 0.35, 0.3]);
    }
    p.paint(body.lid(TOP, { crown: 0.05 }));
    for (const z of [-2.5, 0.2, 2.9]) p.pbr(box(0.8, 0.05, 0.8, 0, TOP + 0.05, z, 0.45), 'white');
    for (const s of [-1, 1]) {
      p.lamp(box(0.09, 0.045, 0.03, s * 0.8, 4.16, -5.2, 0.45), LAMP.head.map((v) => v * 0.5));
      p.lamp(box(0.09, 0.045, 0.03, s * 0.8, 4.14, 5.2, 0.45), LAMP.tail);
    }
    // blind, plates, lamps, engine cover
    sticker(p, 1.95, 0.31, [0, 0, 1024, 160], 0, 2.475, -5.475, Math.PI, 'led', [1024, 160]);
    sticker(p, 0.62, 0.155, [0, 0, 440, 110], 0, 0.62, -5.497, Math.PI);
    sticker(p, 0.62, 0.155, [0, 0, 440, 110], 0, 1.62, 5.5, 0);
    sticker(p, 0.55, 0.09, [0, 0, 1024, 160], 0, 3.8, 5.43, 0, 'led', [1024, 160]);
    busLamps(p, 0.84, 0.82, -5.47, -1);
    for (let i = 0; i < 6; i++) p.pbr(box(0.86, 0.014, 0.02, 0, 0.72 + i * 0.05, -5.49, 0.3), 'chrome');
    p.pbr(torus(0.09, 0.01, 30, 6).translate(0, 0.98, -5.5), 'chrome');
    busLamps(p, 0.96, 1.15, 5.45, 1, { stacked: true });
    p.pbr(box(1.55, 0.72, 0.025, 0, 0.9, 5.465, 0.25), 'satin');
    for (let i = 0; i < 10; i++) p.pbr(box(1.44, 0.02, 0.02, 0, 0.61 + i * 0.064, 5.482, 0.3), 'matte');
    p.lamp(box(0.4, 0.03, 0.012, 0, 2.5, 5.46, 0.4), LAMP.tail);
    busMirrors(p, HW, 2.0, -5.2, 0.45);
    for (const s of [-1, 1]) p.pbr(tube([V(s * 0.1, 1.17, -5.52), V(s * 0.5, 1.55, -5.5), V(s * 0.7, 1.8, -5.49)], 0.013, { seg: 10 }), 'black');
    for (const z of [FRONT, REAR]) archLiner(p, z, R, 0.58, HW, FLOOR - 0.03, 'satin');
    p.pbr(box(1.7, 0.16, 9.6, 0, 0.44, 0, 0.2), 'matte');

    // two decks of seats, stair and yellow grab poles
    p.pbr(box(2.3, 0.06, 10.2, 0, 0.55, 0.1, 0.2), 'interior');
    p.pbr(box(2.32, 0.08, 10.4, 0, 2.36, 0, 0.2), 'interior');
    for (const s of [-1, 1]) p.pbr(box(0.02, 0.42, 10.1, s * (HW - 0.09), 2.57, 0, 0.2), 'interior');
    p.pbr(box(0.02, 0.72, 10.1, -kerb * (HW - 0.09), 0.93, 0, 0.2), 'interior');
    const moquette = ['#5a1f27', 0.95, 0];
    for (let z = -2.7; z <= 4.4; z += 0.9) {
      for (const x of [-0.86, -0.42, 0.42, 0.86]) {
        if (!(Math.sign(x) === kerb && z > doors[1][0] - 0.2 && z < doors[1][1] + 0.3)) seat(p, x, 0.95, z, moquette, { head: false, w: 0.4 });
      }
    }
    for (let z = -4.5; z <= 4.4; z += 0.9) for (const x of [-0.86, -0.42, 0.42, 0.86]) seat(p, x, 2.66, z, moquette, { head: false, w: 0.4 });
    for (let i = 0; i < 7; i++) p.pbr(box(0.66, 0.06, 0.26, -0.75 * kerb, 0.72 + i * 0.25, 2.0 - i * 0.24, 0.3), 'satin');
    for (const z of [-3.9, -1.2, 0.6, 3.4]) for (const s of [-1, 1]) {
      p.pbr(rod(V(s * 0.19, 0.58, z), V(s * 0.19, 2.3, z), 0.018, 8), ['#e0a812', 0.35, 0.3]);
      p.pbr(rod(V(s * 0.19, 2.4, z), V(s * 0.19, 3.8, z), 0.018, 8), ['#e0a812', 0.35, 0.3]);
    }
    p.lamp(box(0.14, 0.012, 9.0, 0, 2.26, 0.2, 0.4), [0.7, 0.61, 0.45]);
    p.lamp(box(0.14, 0.012, 9.4, 0, 3.98, 0, 0.4), [0.7, 0.61, 0.45]);
    const dx = -0.68 * kerb;
    p.pbr(box(2.2, 0.2, 0.4, 0, 1.02, -5.08, 0.45), 'satin');
    p.pbr(spin(box(0.55, 0.16, 0.26, dx, 1.17, -4.95, 0.45), 'X', 0.3), 'black');
    seat(p, dx, 0.7, -4.25, ['#1b1b1e', 0.8, 0], { w: 0.5, head: false });

    const wheels = [];
    const front = truckWheel(R, { width: 0.29, rimMat: 'alu' }), rear = truckWheel(R, { width: 0.26, dual: true });
    for (const s of [-1, 1]) wheels.push({ at: [s * 1.05, R, FRONT], geo: front }, { at: [s * 0.92, R, REAR], geo: rear });

    return {
      radius: R, lean: 0, hood: [dx, 2.02, -5.15], spot: [0, 0.82, -5.6], length: 10.9,
      body: p.build(), wheels,
      shadow: { boxes: [[0, 0, 1.28, 5.45, 0.62], [-1.05, FRONT, 0.2, 0.33, 0.8], [1.05, FRONT, 0.2, 0.33, 0.8], [-0.93, REAR, 0.34, 0.33, 0.8], [0.93, REAR, 0.34, 0.33, 0.8]], w: 4.2, l: 13 },
      paintOpts: { metal: 0.3, rough: 0.28 },
      atlas: atlas('ĐƯỜNG CHIỀU', 'DC 24-112'),
      led: ledBoard('24', 'ĐƯỜNG CHIỀU'),
      instance({ tilt, mesh }) {
        const grip = steeringWheel(0.23, mesh, tilt, [dx, 1.4, -4.74], 0.5);
        const driver = makeRider('mbiz', { tint: { top: '#e9e9ef' } });
        tilt.add(driver.root);
        return (t, dt, { turn: yaw }) => {
          const steer = clamp((yaw ?? 0) * 7, -1.1, 1.1) + Math.sin(t * 1.1) * 0.02;
          const [l, r] = grip(steer);
          driver.pose({
            hip: [dx, 1.26 + Math.sin(t * 11) * 0.0015, -4.33], lean: 0.06,
            headPitch: 0.05, headTurn: Math.sin(t * 0.17) * 0.3 + (yaw ?? 0) * 0.8,
            handL: l, handR: r,
            gripL: { along: [0.25, 0.45, -0.86], palm: [0.9, -0.3, 0.3] }, gripR: { along: [-0.25, 0.45, -0.86], palm: [-0.9, -0.3, 0.3] },
            elbow: [0.55, -0.8, 0.25],
            footL: [dx - 0.14, 0.96, -4.75], footR: [dx + 0.14, 0.96, -4.75], knee: 0.2, kneeUp: 0.6,
          });
        };
      },
    };
  },
};

export const BUSES = { coach, doubledeck };
