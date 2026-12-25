// Long-nosed grand tourer and a late-sixties style fastback muscle car (original designs).
import { V, linspace, box, extrude, decal, ribbon, moulding, rounded, sweep, surface, tube, lathe, disc, Projector } from './sport-kit.js';
import { greenhouse } from './sport-loft.js';
import * as D from './sport-details.js';
import * as I from './sport-cabin.js';

export const tourer = {
  id: 'gt-duong-truong',
  seats: 4,
  name: 'Grand tourer đường trường',
  category: 'Grand tourer',
  colors: ['#0f3b2c', '#1c2f52', '#b8bcc2', '#5b0d18', '#e7e3d9', '#2b2e33', '#6b4a2b'],
  finish: 'metallic',
  length: 4.8,
  speed: 100,
  sound: 'sport',
  hood: [-0.34, 1.72, 0.45],
  plate: 'CHILL·55',
  shadow: { length: 4.75, width: 1.96, zf: -1.52, zr: 1.36, xw: 0.82 },
  spec: {
    z0: -2.27, z1: 2.26,
    wheels: { zf: -1.52, zr: 1.36, r: 0.355, W: 0.265, Wr: 0.29, xf: 0.82, gap: 0.05, style: 'mesh', profile: 0.09 },
    top: [[-2.27, 0.635], [-2.05, 0.73], [-1.5, 0.83], [-0.8, 0.9], [-0.3, 0.93], [0.6, 0.93], [1.4, 0.93], [1.9, 0.95], [2.26, 0.9]],
    crest: [[-2.27, 0.54, 0.635], [-2.0, 0.7, 0.785], [-1.52, 0.77, 0.89], [-0.9, 0.735, 0.915], [-0.3, 0.73, 0.93], [0.6, 0.72, 0.935], [1.36, 0.765, 1.0], [1.8, 0.73, 0.98], [2.26, 0.62, 0.89]],
    shoulder: [[-2.27, 0.67, 0.575], [-2.0, 0.86, 0.72], [-1.52, 0.955, 0.855], [-0.8, 0.875, 0.82], [0.2, 0.87, 0.82], [0.8, 0.915, 0.865], [1.36, 0.975, 0.95], [1.8, 0.93, 0.91], [2.26, 0.74, 0.8]],
    mid: [[-2.27, 0.71, 0.47], [-2.0, 0.89, 0.58], [-1.52, 0.965, 0.66], [-0.8, 0.93, 0.62], [0.2, 0.92, 0.6], [0.8, 0.95, 0.645], [1.36, 0.98, 0.72], [1.8, 0.945, 0.69], [2.26, 0.79, 0.63]],
    low: [[-2.27, 0.7, 0.32], [-2.0, 0.885, 0.355], [-0.8, 0.89, 0.285], [0.7, 0.89, 0.295], [1.8, 0.92, 0.45], [2.26, 0.78, 0.48]],
    sill: [[-2.27, 0.67, 0.2], [-2.0, 0.85, 0.175], [-0.8, 0.895, 0.165], [0.9, 0.895, 0.175], [1.8, 0.89, 0.28], [2.26, 0.75, 0.36]],
    open: [-0.33, 1.76],
    flare: [0.012, 0.025],
    nose: { depth: 0.1, round: 0.1, rake: 0.2, bow: 0.03 },
    tail: { depth: 0.09, round: 0.09, rake: 0.3, bow: 0.02 },
  },
  cab: {
    z0: -0.52, z1: 1.96, ws: 0.18, rs: 0.86, wrapF: 0.15, wrapR: 0.1,
    roof: [[-0.52, 0.925], [-0.22, 1.12], [0.1, 1.265], [0.45, 1.345], [0.8, 1.36], [1.15, 1.31], [1.55, 1.165], [1.96, 0.975]],
    rail: [[-0.52, 0.665], [0, 0.6], [0.6, 0.588], [1.2, 0.535], [1.96, 0.44]],
    windows: [
      { front: [-0.4, 0.28], rear: [0.72, 0.76] },
      { front: [0.81, 0.85], rear: [1.46, 0.85], tint: 1 },
    ],
    bPillar: 'black', trim: 'chrome',
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    greenhouse(parts, C);
    const hip = [-0.38 * ctx.hand, 0.4, 0.6];
    const floor = 0.27;
    const { half } = I.tub(parts, B, { openA: -0.33, openB: 1.76, floor, trim: '#5a3720', lower: '#2b1b12', ledge: '#3a2416' });
    I.dashboard(parts, { z: -0.33, y: 0.87, half: B.body(-0.15, 2).x - 0.03, driverX: hip[0], top: '#241812', face: '#6b4327', trim: '#d8d2c4' });
    I.steering(parts, hip, { dashZ: -0.02, rim: '#2a1a10' });
    for (const s of [-1, 1]) I.seat(parts, s * 0.38, [s * 0.38, hip[1], hip[2]], { color: '#6b4024', accent: '#83512f', stitch: '#e8d9bd' });
    for (const x of [-0.34, 0.34]) I.seat(parts, x, [x, 0.48, 1.18], { color: '#6b4024', sport: false, height: 0.42, headrest: false, lean: 0.36 });
    I.console_(parts, -0.05, 1.0, floor, { color: '#3a2416' });
    I.shelf(parts, B, 1.44, 1.78, 0.06, '#2b1b12');
    I.innerMirror(parts, 1.32, 0.22);
    ctx.people.push({ pose: 'f04_drive', at: hip });
    ctx.extras.push(() => I.screenMesh(0, 0.825, 0.005));

    /* nose: wide six-sided grille with chrome vanes */
    D.grille(parts, front, -1, rounded([[-0.38, 0.555], [0.38, 0.555], [0.47, 0.43], [0.33, 0.27], [-0.33, 0.27], [-0.47, 0.43]], 0.04), { pattern: 'v', spacing: 0.052, color: '#cfd3da', frame: 'metal', frameColor: '#dfe2e7', width: 0.008 });
    for (const s of [1, -1]) {
      D.grille(parts, front, -1, rounded([[0.53, 0.4], [0.7, 0.45], [0.68, 0.29], [0.55, 0.27]].map(([x, y]) => [x * s, y]), 0.03), { pattern: 'h', spacing: 0.04, frame: 'gloss' });
    }
    D.headlamp(parts, front, -1, rounded([[0.43, 0.575], [0.57, 0.66], [0.74, 0.715], [0.76, 0.655], [0.63, 0.555], [0.47, 0.54]], 0.045), {
      dots: [[0.55, 0.585, 0.031], [0.645, 0.63, 0.028]],
      strips: [[[0.45, 0.562], [0.56, 0.643], [0.73, 0.7]]], frame: 'chrome',
    });
    D.one(parts, 'matte', decal(front, [[-0.72, 0.245], [0.72, 0.245], [0.62, 0.2], [-0.62, 0.2]], -1, 0.004), '#08080a');
    parts.add('matte', extrude([[-0.84, -2.1], [-0.72, -2.32], [-0.4, -2.43], [0, -2.46], [0.4, -2.43], [0.72, -2.32], [0.84, -2.1]], 0.022, { bevel: 0.004 })
      .rotateX(Math.PI / 2).translate(0, 0.19, 0), '#0c0c0f');
    ctx.plates.push(D.plate(parts, front, -1, 0.6, { w: 0.34, h: 0.085 }));

    /* bonnet and flanks */
    D.two(parts, 'matte', ribbon(top, [[0.6, -2.08], [0.68, -1.5], [0.69, -0.9], [0.7, -0.5]], 1, 0.008), '#050506');
    D.two(parts, 'matte', ribbon(top, [[0, -2.12], [0.35, -2.11], [0.6, -2.08]], 1, 0.008), '#050506');
    D.two(parts, 'paint', ribbon(top, [[0.2, -1.9], [0.27, -1.3], [0.3, -0.6]], 1, 0.03, 0.012));
    D.two(parts, 'matte', ribbon(top, [[0.17, -1.88], [0.24, -1.3], [0.27, -0.6]], 1, 0.007, 0.004), '#08080a');
    D.gaps(parts, side, [[[-0.62, 0.91], [-0.7, 0.6], [-0.62, 0.25]], [[0.78, 0.93], [0.83, 0.62], [0.74, 0.25]], [[-0.62, 0.245], [0.74, 0.245]]]);
    // fender vent with three chrome gills
    D.two(parts, 'matte', decal(side, rounded([[-1.04, 0.72], [-0.82, 0.73], [-0.84, 0.62], [-1.04, 0.62]], 0.03), 1, 0.005), '#060608');
    for (const x of [-1.0, -0.94, -0.88]) D.two(parts, 'metal', ribbon(side, [[x, 0.71], [x + 0.025, 0.635]], 1, 0.016, 0.012), '#dfe2e7');
    D.two(parts, 'metal', moulding(side, [[-1.05, 0.25], [-0.3, 0.245], [0.5, 0.25], [0.95, 0.27]], 1, 0.012, 0.008), '#c8ccd3');
    D.handle(parts, side, 0.6, 0.79);
    D.mirrors(parts, 0.99, 1.0, -0.26, { w: 0.21, h: 0.11, base: B.body(-0.28, 2.15) });
    parts.add('metal', lathe([[0.001, 0], [0.04, 0.002], [0.05, 0.006], [0.042, 0.01]], 24).rotateY(-Math.PI / 2).translate(-0.99, 0.82, 1.28), '#d8dbe0');

    /* tail: slim lamps, chrome signature, twin pipes */
    D.taillamp(parts, front, 1, rounded([[0.3, 0.79], [0.68, 0.805], [0.66, 0.7], [0.33, 0.715]], 0.04), {
      strips: [[[0.34, 0.775], [0.65, 0.787]], [[0.36, 0.73], [0.63, 0.725]]], frame: 'chrome', stripWidth: 0.016,
    });
    D.one(parts, 'metal', ribbon(front, [[-0.3, 0.755], [0.3, 0.755]], 1, 0.022, 0.012), '#d9dce2');
    ctx.plates.push(D.plate(parts, front, 1, 0.585));
    D.one(parts, 'matte', decal(front, [[-0.72, 0.49], [0.72, 0.49], [0.6, 0.35], [-0.6, 0.35]], 1, 0.006), '#0a0a0d');
    D.one(parts, 'metal', ribbon(front, [[-0.74, 0.5], [0, 0.505], [0.74, 0.5]], 1, 0.016, 0.014), '#c8ccd3');
    for (const s of [1, -1]) D.exhaust(parts, s * 0.45, 0.42, 2.355, 0.055, 1.5);
    D.one(parts, 'tail', ribbon(front, [[-0.05, 0.44], [0.05, 0.44]], 1, 0.028, 0.012));
    parts.add('tail', box(0.2, 0.012, 0.016, 0, C.at(1.5, 0).y + 0.012, 1.5, 0));

    D.wipers(parts, (u, v) => [-0.52 + 0.7 * u, v * (0.985 - 0.5 * u)], C.at);
    D.calipers(parts, ctx.wheels, '#8a8f98');
  },
};

export const muscle = {
  id: 'co-bap-co-dien',
  seats: 4,
  name: 'Xe cơ bắp 1969',
  category: 'Xe cơ bắp',
  colors: ['#d9540c', '#16181c', '#0f4c9c', '#a80f16', '#2f6b35', '#e2a80c', '#4b2a63'],
  finish: 'metallic',
  length: 4.92,
  speed: 80,
  sound: 'sport',
  hood: [-0.34, 1.72, 0.45],
  plate: 'CHILL·69',
  shadow: { length: 4.85, width: 1.96, zf: -1.5, zr: 1.3, xw: 0.82 },
  spec: {
    z0: -2.36, z1: 2.32,
    wheels: { zf: -1.5, zr: 1.3, r: 0.35, rr: 0.362, W: 0.25, Wr: 0.31, xf: 0.82, xr: 0.81, gap: 0.075, style: 'deep', profile: 0.125, letter: true },
    top: [[-2.36, 0.815], [-2.1, 0.865], [-1.5, 0.91], [-0.8, 0.95], [-0.45, 0.965], [0.5, 0.945], [1.3, 0.98], [1.9, 1.0], [2.32, 1.015]],
    crest: [[-2.36, 0.74, 0.815], [-2.0, 0.78, 0.885], [-1.5, 0.79, 0.93], [-0.8, 0.765, 0.945], [0.3, 0.755, 0.95], [1.3, 0.8, 1.055], [1.8, 0.78, 1.045], [2.32, 0.72, 1.01]],
    shoulder: [[-2.36, 0.855, 0.755], [-2.0, 0.91, 0.82], [-1.5, 0.945, 0.865], [-0.8, 0.9, 0.83], [0.2, 0.895, 0.825], [0.75, 0.935, 0.905], [1.3, 0.97, 0.98], [1.9, 0.935, 0.945], [2.32, 0.86, 0.91]],
    mid: [[-2.36, 0.87, 0.61], [-1.5, 0.955, 0.64], [-0.7, 0.93, 0.6], [0.2, 0.918, 0.59], [1.3, 0.975, 0.7], [2.32, 0.885, 0.7]],
    low: [[-2.36, 0.855, 0.4], [-0.7, 0.915, 0.34], [0.7, 0.915, 0.35], [2.32, 0.87, 0.51]],
    sill: [[-2.36, 0.82, 0.3], [-1.9, 0.89, 0.27], [0, 0.91, 0.21], [1.9, 0.89, 0.31], [2.32, 0.83, 0.41]],
    creases: [2, 3, 5], crown: 0.006,
    open: [-0.33, 1.86],
    flare: [0.012, 0.028],
    sill_: 'paint',
    archTrim: ['metal', '#cdd1d8', 0.012],
    nose: { depth: 0.03, round: 0.035, rake: -0.14, bow: 0.004 },
    tail: { depth: 0.035, round: 0.04, rake: -0.04, bow: 0.004 },
  },
  cab: {
    z0: -0.52, z1: 2.04, ws: 0.14, rs: 0.82, wrapF: 0.1, wrapR: 0.04,
    roof: [[-0.52, 0.96], [-0.22, 1.165], [0.08, 1.3], [0.4, 1.342], [0.75, 1.34], [1.1, 1.292], [1.55, 1.18], [2.04, 1.02]],
    rail: [[-0.52, 0.68], [0.1, 0.62], [0.8, 0.6], [1.4, 0.53], [2.04, 0.49]],
    windows: [
      { front: [-0.4, 0.22], rear: [0.7, 0.72] },
      { front: [0.8, 0.82], rear: [1.22, 0.83], tint: 1 },
    ],
    trim: 'chrome', tRail: 0.51,
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    const g = greenhouse(parts, C);
    const hip = [-0.39 * ctx.hand, 0.37, 0.62];
    const floor = 0.3;
    const { half } = I.tub(parts, B, { openA: -0.33, openB: 1.86, floor, trim: '#d8cfbd', lower: '#2a2522', ledge: '#1a1716' });
    I.dashboard(parts, { z: -0.33, y: 0.91, half: B.body(-0.15, 2).x - 0.03, driverX: hip[0], style: 'classic', top: '#171412', face: '#1d1a18' });
    I.steering(parts, hip, { style: 'classic', dashZ: -0.08, scale: 0.96 });
    for (const s of [-1, 1]) I.seat(parts, s * 0.39, [s * 0.39, hip[1], hip[2]], { color: '#1c1a19', accent: '#2b2724', stitch: '#d8cfbd', sport: false, height: 0.56, lean: 0.24 });
    I.seat(parts, 0, [0, 0.5, 1.2], { color: '#1c1a19', sport: false, height: 0.4, headrest: false, lean: 0.36 });
    I.console_(parts, -0.05, 1.0, floor, { knob: '#f2eee2' });
    I.shelf(parts, B, 1.3, 1.88, 0.06);
    I.innerMirror(parts, 1.31, 0.18);
    ctx.people.push({ pose: 'm06_drive', at: hip, scale: 0.96 });

    /* twin racing stripes over bonnet, roof and tail */
    const roofProj = new Projector(g.solid, 'y');
    const stripe = [[0.075, 0.26], [0.29, 0.32]];
    for (const [a, b] of stripe) {
      for (const [proj, z0, z1] of [[top, -2.33, -0.5], [roofProj, 0.17, 0.8], [top, 2.08, 2.3]]) {
        const lo = a, hi = Math.min(b, a + 0.19);
        D.two(parts, 'livery', decal(proj, [[lo, z0], [hi, z0], [hi, z1], [lo, z1]], 1, 0.0045, 0.09), '#f1ede2');
      }
    }
    // shaker scoop rising through the bonnet
    const scoop = (u, v) => {
      const a = (u - 0.5) * 2, x = a * (0.25 - v * 0.03);
      const h = 0.085 * (1 - Math.abs(a) ** 4) * (1 - v ** 2) + 0.004;
      const z = -1.32 + v * 0.62;
      const base = top.hit(x, z, 1);
      return V(x, (base ? base.p.y : 0.93) + h, z);
    };
    parts.add('paint', surface(scoop, linspace(0, 1, 16), linspace(0, 1, 10), { out: () => V(0, 1, 0), ur: [0, 1], vr: [0, 1] }));
    const mouth = linspace(0, 1, 16).map((u) => scoop(u, 0));
    parts.add('matte', surface((u, v) => {
      const p = scoop(u, 0);
      const base = top.hit(p.x, p.z, 1);
      return V(p.x, (base ? base.p.y : p.y) + (p.y - (base ? base.p.y : p.y)) * v, p.z + 0.004);
    }, linspace(0, 1, 16), [0, 0.5, 1], { out: () => V(0, 0, -1), ur: [0, 1], vr: [0, 1] }), '#050506');
    parts.add('metal', tube(mouth, 0.008, 30, 5), '#d5d8de');

    /* full-width grille with quad lamps */
    const mouthPoly = [[-0.8, 0.77], [0.8, 0.77], [0.78, 0.545], [-0.78, 0.545]];
    D.grille(parts, front, -1, mouthPoly, { pattern: 'h', spacing: 0.03, color: '#8b9099', frame: 'metal', frameColor: '#e0e3e8', width: 0.0055 });
    const zf = D.reach(front, -1, 0.66, [-0.6, -0.2, 0.2, 0.6]) - 0.02;
    for (const s of [1, -1]) {
      D.roundLamp(parts, s * 0.665, 0.66, zf, 0.075, { deep: 0.04 });
      D.roundLamp(parts, s * 0.49, 0.66, zf, 0.075, { deep: 0.04, lit: false });
    }
    parts.add('metal', box(0.14, 0.05, 0.012, 0, 0.66, zf - 0.008, 0.4), '#d5d8de');
    // chrome bumpers
    const bumper = (z, dir, y, halfW) => {
      const pts = [[-halfW, z - dir * 0.2], [-halfW + 0.05, z - dir * 0.04], [-halfW + 0.2, z], [0, z + dir * 0.035], [halfW - 0.2, z], [halfW - 0.05, z - dir * 0.04], [halfW, z - dir * 0.2]].map(([x, zz]) => V(x, y, zz));
      const path = new Array(28).fill(0).map((_, i) => {
        const t = (i / 27) * (pts.length - 1), k = Math.min(pts.length - 2, Math.floor(t));
        return pts[k].clone().lerp(pts[k + 1], t - k);
      });
      parts.add('metal', sweep(path, [[-0.03, -0.055], [0.022, -0.05], [0.04, -0.015], [0.026, 0.004], [0.042, 0.022], [0.028, 0.05], [-0.03, 0.055], [-0.03, -0.055]]), '#d9dde3');
      for (const x of [-0.42, 0.42]) parts.add('metal', box(0.06, 0.15, 0.06, x, y, z + dir * 0.06, 0.45, 2), '#d9dde3');
    };
    bumper(-2.425, -1, 0.475, 0.92);
    parts.add('matte', extrude([[-0.86, -2.14], [-0.8, -2.34], [-0.45, -2.42], [0.45, -2.42], [0.8, -2.34], [0.86, -2.14]], 0.03, { bevel: 0.006 }).rotateX(Math.PI / 2).translate(0, 0.3, 0), '#0c0c0f');
    ctx.plates.push(D.plate(parts, front, -1, 0.385, { z: -2.47, w: 0.34, h: 0.085 }));
    D.two(parts, 'matte', ribbon(top, [[0.62, -2.3], [0.66, -1.5], [0.69, -0.55]], 1, 0.008), '#050506');

    /* flanks */
    D.gaps(parts, side, [[[-0.62, 0.93], [-0.68, 0.62], [-0.64, 0.28]], [[0.72, 0.94], [0.76, 0.66], [0.7, 0.28]], [[-0.64, 0.28], [0.7, 0.28]]]);
    D.two(parts, 'matte', decal(side, [[0.82, 0.76], [1.02, 0.8], [1.0, 0.6], [0.84, 0.57]], 1, 0.005), '#060608');
    for (const x of [0.87, 0.94]) D.two(parts, 'metal', ribbon(side, [[x, 0.775], [x - 0.01, 0.59]], 1, 0.014, 0.012), '#c9ced5');
    D.two(parts, 'metal', moulding(side, [[-1.0, 0.285], [-0.3, 0.28], [0.5, 0.285], [0.82, 0.3]], 1, 0.02, 0.012), '#cfd3da');
    D.two(parts, 'gloss', decal(side, rounded([[-2.2, 0.73], [-2.06, 0.735], [-2.06, 0.68], [-2.2, 0.68]], 0.015), 1, 0.006), '#c96a00');
    D.two(parts, 'gloss', decal(side, rounded([[2.04, 0.83], [2.2, 0.835], [2.2, 0.78], [2.04, 0.78]], 0.015), 1, 0.006), '#7a0508');
    D.handle(parts, side, 0.5, 0.8, { chrome: true });
    D.mirrors(parts, 0.99, 1.04, -0.3, { key: 'metal', color: '#d9dde3', w: 0.15, h: 0.095, d: 0.1, stemKey: 'metal', base: B.body(-0.32, 2.15) });
    D.two(parts, 'metal', lathe([[0.001, 0], [0.045, 0.002], [0.055, 0.008], [0.045, 0.014]], 24).rotateY(0).translate(0.93, 0.86, 1.66), '#d8dbe0');

    /* tail: black panel, three upright lamps a side */
    D.one(parts, 'gloss', decal(front, [[-0.82, 0.9], [0.82, 0.9], [0.8, 0.66], [-0.8, 0.66]], 1, 0.004), '#0a0809');
    D.one(parts, 'metal', moulding(front, [[-0.82, 0.9], [0.82, 0.9], [0.8, 0.66], [-0.8, 0.66]], 1, 0.011, 0.006, true), '#dde0e5');
    for (const x of [0.4, 0.53, 0.66]) {
      D.taillamp(parts, front, 1, rounded([[x, 0.87], [x + 0.095, 0.87], [x + 0.095, 0.69], [x, 0.69]], 0.02), {
        strips: [[[x + 0.048, 0.85], [x + 0.048, 0.71]]], frame: 'chrome', stripWidth: 0.04,
      });
    }
    ctx.plates.push(D.plate(parts, front, 1, 0.775, { w: 0.34, h: 0.1 }));
    bumper(2.385, 1, 0.54, 0.91);
    for (const s of [1, -1]) D.exhaust(parts, s * 0.55, 0.37, 2.43, 0.055, 1.0);
    // rear lip
    const lip = linspace(-0.74, 0.74, 20).map((x) => V(x, 1.022, 2.3));
    parts.add('paint', sweep(lip, [[-0.1, -0.01], [0.0, 0.015], [0.05, 0.05], [0.075, 0.046], [0.06, -0.02]]));

    D.wipers(parts, (u, v) => [-0.52 + 0.6 * u, v * (0.985 - 0.5 * u)], C.at);
    D.calipers(parts, ctx.wheels, '#2c2e33');
  },
};
