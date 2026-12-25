// Open-top tourers: a compact modern roadster and a four-seat cabriolet (original designs).
import { V, linspace, box, extrude, decal, ribbon, moulding, rounded, sweep, surface, tube } from './sport-kit.js';
import { windscreen } from './sport-loft.js';
import * as D from './sport-details.js';
import * as I from './sport-cabin.js';

export const roadster = {
  id: 'mui-tran-the-thao',
  seats: 2,
  name: 'Mui trần thể thao',
  category: 'Mui trần',
  colors: ['#e3a800', '#b50f1c', '#eceff1', '#1257a8', '#9aa0a8', '#0f6e62', '#f0661b'],
  finish: 'metallic',
  length: 4.12,
  speed: 80,
  sound: 'sport',
  hood: [-0.34, 1.55, 0.45],
  plate: 'CHILL·25',
  shadow: { length: 4.1, width: 1.84, zf: -1.24, zr: 1.21, xw: 0.78 },
  spec: {
    z0: -2.0, z1: 1.97,
    wheels: { zf: -1.24, zr: 1.21, r: 0.335, W: 0.235, Wr: 0.255, xf: 0.78, gap: 0.052, style: 'twin', profile: 0.09, rim: { color: '#c3c8d0', lip: '#e0e3e8' } },
    top: [[-2.0, 0.6], [-1.78, 0.69], [-1.25, 0.785], [-0.6, 0.845], [-0.2, 0.86], [0.8, 0.855], [1.3, 0.885], [1.7, 0.9], [1.97, 0.87]],
    crest: [[-2.0, 0.52, 0.61], [-1.75, 0.68, 0.765], [-1.24, 0.76, 0.865], [-0.7, 0.725, 0.85], [-0.2, 0.71, 0.86], [0.5, 0.71, 0.868], [1.21, 0.76, 0.955], [1.6, 0.725, 0.945], [1.97, 0.62, 0.87]],
    shoulder: [[-2.0, 0.645, 0.54], [-1.75, 0.83, 0.69], [-1.24, 0.915, 0.815], [-0.6, 0.85, 0.765], [0.3, 0.84, 0.76], [0.8, 0.88, 0.82], [1.21, 0.93, 0.895], [1.6, 0.89, 0.86], [1.97, 0.755, 0.78]],
    mid: [[-2.0, 0.685, 0.44], [-1.75, 0.87, 0.55], [-1.24, 0.925, 0.63], [-0.6, 0.89, 0.58], [0.3, 0.88, 0.565], [1.21, 0.94, 0.675], [1.97, 0.79, 0.62]],
    low: [[-2.0, 0.675, 0.29], [-1.75, 0.85, 0.3], [-0.6, 0.86, 0.29], [0.6, 0.86, 0.3], [1.97, 0.78, 0.45]],
    sill: [[-2.0, 0.645, 0.19], [-1.75, 0.82, 0.18], [-0.6, 0.865, 0.17], [0.8, 0.865, 0.18], [1.97, 0.735, 0.33]],
    open: [-0.46, 0.76],
    flare: [0.015, 0.022],
    nose: { depth: 0.11, round: 0.11, rake: 0.25, bow: 0.03 },
    tail: { depth: 0.1, round: 0.1, rake: 0.3, bow: 0.02 },
  },
  cab: {
    z0: -0.64, z1: 1.2, ws: -0.2, rs: 0.6, wrapF: 0.16, tTop: 0.47,
    roof: [[-0.64, 0.855], [-0.45, 1.01], [-0.2, 1.14], [0.05, 1.175]],
    rail: [[-0.64, 0.65], [-0.2, 0.6], [0.05, 0.59]],
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    windscreen(parts, C, { frame: 'gloss', radius: 0.022 });
    const hip = [-0.37 * ctx.hand, 0.335, 0.33];
    const floor = 0.24;
    I.tub(parts, B, { openA: -0.46, openB: 0.76, floor, trim: '#7a2d1c', lower: '#2a1411', ledge: '#1a1413' });
    I.dashboard(parts, { z: -0.47, y: 0.81, half: B.body(-0.3, 2).x - 0.03, driverX: hip[0] });
    I.steering(parts, hip, { dashZ: -0.18 });
    for (const s of [-1, 1]) I.seat(parts, s * 0.37, [s * 0.37, hip[1], hip[2]], { color: '#8a3320', accent: '#9d422b', stitch: '#f0e4cf' });
    I.console_(parts, -0.15, 0.7, floor, { height: 0.24, color: '#1c1a1a' });
    I.cockpitRim(parts, B, -0.44, 0.66, { color: '#241512' });
    I.shelf(parts, B, 0.56, 0.8, 0.035, '#171415');
    I.hoops(parts, 0.37, 0.93, 0.74);
    ctx.people.push({ pose: 'f04_drive', at: hip });
    ctx.extras.push(() => I.screenMesh(0, 0.765, -0.125));

    D.grille(parts, front, -1, rounded([[-0.34, 0.455], [0.34, 0.455], [0.42, 0.35], [0.3, 0.255], [-0.3, 0.255], [-0.42, 0.35]], 0.07), { pattern: 'mesh', frame: 'gloss' });
    for (const s of [1, -1]) D.grille(parts, front, -1, rounded([[0.48, 0.38], [0.64, 0.42], [0.62, 0.3], [0.5, 0.29]].map(([x, y]) => [x * s, y]), 0.04), { pattern: 'h', spacing: 0.035, frame: 'gloss' });
    D.headlamp(parts, front, -1, rounded([[0.4, 0.545], [0.52, 0.635], [0.65, 0.68], [0.71, 0.63], [0.64, 0.545], [0.49, 0.515]], 0.07), {
      dots: [[0.54, 0.575, 0.033], [0.63, 0.615, 0.025]], strips: [[[0.43, 0.545], [0.53, 0.62], [0.66, 0.665]]],
    });
    D.one(parts, 'matte', decal(front, [[-0.66, 0.24], [0.66, 0.24], [0.58, 0.2], [-0.58, 0.2]], -1, 0.004), '#08080a');
    ctx.plates.push(D.plate(parts, front, -1, 0.525, { w: 0.32, h: 0.08 }));
    D.two(parts, 'matte', ribbon(top, [[0.55, -1.85], [0.64, -1.35], [0.66, -0.7]], 1, 0.008), '#050506');
    D.two(parts, 'matte', ribbon(top, [[0, -1.9], [0.32, -1.89], [0.55, -1.85]], 1, 0.008), '#050506');
    D.gaps(parts, side, [[[-0.5, 0.85], [-0.56, 0.58], [-0.48, 0.25]], [[0.55, 0.86], [0.6, 0.6], [0.52, 0.25]], [[-0.48, 0.245], [0.52, 0.245]]]);
    D.two(parts, 'matte', decal(side, rounded([[-0.86, 0.64], [-0.76, 0.66], [-0.78, 0.44], [-0.86, 0.43]], 0.03), 1, 0.005), '#060608');
    D.two(parts, 'metal', ribbon(side, [[-0.82, 0.645], [-0.8, 0.45]], 1, 0.016, 0.012), '#c9ced5');
    D.handle(parts, side, 0.4, 0.735);
    D.mirrors(parts, 0.95, 0.96, -0.36, { base: B.body(-0.38, 2.15), w: 0.18, h: 0.1 });
    parts.add('metal', extrude([[-0.03, -0.03], [0.03, -0.03], [0.03, 0.03], [-0.03, 0.03]], 0.008).rotateX(Math.PI / 2).translate(0.5, top.hit(0.5, 1.1, 1).p.y + 0.004, 1.1), '#d5d9df');

    D.taillamp(parts, front, 1, rounded([[0.36, 0.775], [0.6, 0.81], [0.67, 0.735], [0.5, 0.67], [0.37, 0.695]], 0.07), {
      strips: [[[0.4, 0.755], [0.56, 0.785], [0.63, 0.73]], [[0.42, 0.705], [0.52, 0.7]]],
    });
    ctx.plates.push(D.plate(parts, front, 1, 0.565));
    D.one(parts, 'matte', decal(front, [[-0.66, 0.475], [0.66, 0.475], [0.56, 0.34], [-0.56, 0.34]], 1, 0.006), '#0a0a0d');
    for (const s of [1, -1]) D.exhaust(parts, s * 0.4, 0.405, 2.06, 0.05, 1.2);
    D.one(parts, 'tail', ribbon(front, [[-0.04, 0.43], [0.04, 0.43]], 1, 0.028, 0.012));
    parts.add('tail', box(0.2, 0.014, 0.014, 0, (top.hit(0, 1.9, 1)?.p.y ?? 0.9) + 0.012, 1.9, 0));
    D.wipers(parts, (u, v) => [-0.64 + 0.45 * u, v * (0.985 - 0.45 * u)], C.at);
    D.calipers(parts, ctx.wheels);
  },
};

export const cabriolet = {
  id: 'cabriolet-4-cho',
  seats: 4,
  name: 'Cabriolet bốn chỗ',
  category: 'Mui trần',
  colors: ['#e8e2d2', '#14284b', '#6d0f1c', '#8fa9bf', '#24403a', '#1a1b1e', '#b98a5a'],
  finish: 'pearl',
  length: 4.8,
  speed: 75,
  sound: 'engine',
  hood: [-0.36, 1.68, 0.55],
  plate: 'CHILL·31',
  shadow: { length: 4.75, width: 1.94, zf: -1.47, zr: 1.38, xw: 0.81 },
  spec: {
    z0: -2.27, z1: 2.3,
    wheels: { zf: -1.47, zr: 1.38, r: 0.35, W: 0.245, xf: 0.81, gap: 0.052, style: 'mesh', profile: 0.095, rim: { color: '#d3d7de' } },
    top: [[-2.27, 0.66], [-2.05, 0.755], [-1.5, 0.845], [-0.8, 0.915], [-0.3, 0.945], [0.8, 0.93], [1.5, 0.945], [2.0, 0.935], [2.3, 0.875]],
    crest: [[-2.27, 0.54, 0.665], [-2.0, 0.69, 0.81], [-1.47, 0.765, 0.895], [-0.8, 0.745, 0.915], [0, 0.745, 0.93], [0.9, 0.745, 0.94], [1.38, 0.765, 0.985], [1.85, 0.735, 0.965], [2.3, 0.62, 0.87]],
    shoulder: [[-2.27, 0.67, 0.6], [-2.0, 0.855, 0.74], [-1.47, 0.945, 0.855], [-0.6, 0.875, 0.815], [0.5, 0.87, 0.815], [1.38, 0.95, 0.91], [1.85, 0.92, 0.89], [2.3, 0.75, 0.78]],
    mid: [[-2.27, 0.71, 0.48], [-2.0, 0.885, 0.6], [-1.47, 0.955, 0.66], [-0.6, 0.925, 0.61], [0.5, 0.92, 0.6], [1.38, 0.965, 0.69], [2.3, 0.79, 0.62]],
    low: [[-2.27, 0.7, 0.33], [-2.0, 0.88, 0.355], [-0.8, 0.89, 0.295], [0.8, 0.89, 0.3], [1.85, 0.91, 0.43], [2.3, 0.78, 0.48]],
    sill: [[-2.27, 0.67, 0.21], [-2.0, 0.845, 0.19], [-0.8, 0.895, 0.175], [0.9, 0.895, 0.185], [1.85, 0.88, 0.29], [2.3, 0.75, 0.36]],
    open: [-0.42, 1.4],
    flare: [0.01, 0.016],
    nose: { depth: 0.1, round: 0.1, rake: 0.12, bow: 0.02 },
    tail: { depth: 0.09, round: 0.09, rake: 0.25, bow: 0.02 },
  },
  cab: {
    z0: -0.6, z1: 1.5, ws: -0.1, rs: 0.8, wrapF: 0.15, tTop: 0.47,
    roof: [[-0.6, 0.935], [-0.36, 1.13], [-0.1, 1.265], [0.2, 1.3]],
    rail: [[-0.6, 0.68], [-0.1, 0.62], [0.2, 0.61]],
  },
  build(ctx) {
    const { parts, B, C, front, side, top } = ctx;
    windscreen(parts, C, { frame: 'metal', color: '#dfe2e7', radius: 0.022 });
    const hip = [-0.38 * ctx.hand, 0.41, 0.42];
    const floor = 0.27;
    I.tub(parts, B, { openA: -0.42, openB: 1.4, floor, trim: '#a8703f', lower: '#4a2d18', ledge: '#3a2314' });
    I.dashboard(parts, { z: -0.43, y: 0.885, half: B.body(-0.25, 2).x - 0.03, driverX: hip[0], top: '#2b1d14', face: '#a8703f', trim: '#e0dccf' });
    I.steering(parts, hip, { dashZ: -0.14, rim: '#3a2313' });
    for (const s of [-1, 1]) I.seat(parts, s * 0.38, [s * 0.38, hip[1], hip[2]], { color: '#a8703f', accent: '#bb8350', stitch: '#f5ead6', sport: false, height: 0.55 });
    for (const x of [-0.36, 0.36]) I.seat(parts, x, [x, 0.47, 1.0], { color: '#a8703f', accent: '#bb8350', sport: false, height: 0.4, headrest: false, lean: 0.3 });
    I.console_(parts, -0.1, 1.05, floor, { color: '#2b1d14' });
    I.cockpitRim(parts, B, -0.4, 1.3, { color: '#3a2314', chrome: true });
    I.softTop(parts, 1.63, 0.93, 0.66, { color: '#2a2320' });
    ctx.people.push({ pose: 'f04_drive', at: hip });
    ctx.people.push({ pose: 'm01_ride', at: [-hip[0], hip[1], hip[2] + 0.02], scale: 0.97 });
    ctx.extras.push(() => I.screenMesh(0, 0.84, -0.09));

    D.grille(parts, front, -1, rounded([[-0.36, 0.585], [0.36, 0.585], [0.4, 0.4], [0.3, 0.3], [-0.3, 0.3], [-0.4, 0.4]], 0.09), { pattern: 'grid', spacing: 0.04, color: '#d3d7de', frame: 'metal', frameColor: '#e4e7ec', width: 0.006 });
    for (const s of [1, -1]) D.grille(parts, front, -1, rounded([[0.5, 0.4], [0.68, 0.45], [0.66, 0.31], [0.52, 0.29]].map(([x, y]) => [x * s, y]), 0.04), { pattern: 'h', spacing: 0.04, frame: 'gloss' });
    D.headlamp(parts, front, -1, rounded([[0.45, 0.59], [0.58, 0.69], [0.74, 0.735], [0.76, 0.665], [0.66, 0.565], [0.5, 0.555]], 0.08), {
      dots: [[0.565, 0.615, 0.04], [0.665, 0.655, 0.033]], strips: [[[0.47, 0.585], [0.58, 0.674], [0.74, 0.72]]], frame: 'chrome',
    });
    ctx.plates.push(D.plate(parts, front, -1, 0.63, { w: 0.34, h: 0.085 }));
    D.one(parts, 'matte', decal(front, [[-0.7, 0.26], [0.7, 0.26], [0.6, 0.21], [-0.6, 0.21]], -1, 0.004), '#08080a');
    D.two(parts, 'matte', ribbon(top, [[0.6, -2.08], [0.68, -1.5], [0.7, -0.66]], 1, 0.008), '#050506');
    D.two(parts, 'matte', ribbon(top, [[0, -2.12], [0.35, -2.11], [0.6, -2.08]], 1, 0.008), '#050506');
    D.gaps(parts, side, [[[-0.56, 0.91], [-0.64, 0.6], [-0.56, 0.26]], [[0.78, 0.93], [0.82, 0.62], [0.74, 0.26]], [[-0.56, 0.255], [0.74, 0.255]]]);
    D.two(parts, 'metal', moulding(side, [[-2.05, 0.6], [-1.3, 0.92], [0, 0.875], [1.2, 0.9], [2.0, 0.87]].slice(2), 1, 0.008, 0.008), '#dfe2e7');
    D.two(parts, 'metal', moulding(side, [[-1.02, 0.28], [-0.3, 0.27], [0.5, 0.275], [0.95, 0.29]], 1, 0.014, 0.01), '#dfe2e7');
    D.handle(parts, side, 0.56, 0.775, { chrome: true });
    D.mirrors(parts, 0.99, 1.02, -0.3, { base: B.body(-0.33, 2.15) });
    D.taillamp(parts, front, 1, rounded([[0.34, 0.805], [0.69, 0.815], [0.66, 0.69], [0.38, 0.7]], 0.06), {
      strips: [[[0.38, 0.79], [0.65, 0.8]], [[0.4, 0.725], [0.63, 0.72]]], frame: 'chrome',
    });
    D.one(parts, 'metal', ribbon(front, [[-0.34, 0.76], [0.34, 0.76]], 1, 0.024, 0.012), '#dfe2e7');
    ctx.plates.push(D.plate(parts, front, 1, 0.595));
    D.one(parts, 'matte', decal(front, [[-0.72, 0.49], [0.72, 0.49], [0.62, 0.36], [-0.62, 0.36]], 1, 0.006), '#0a0a0d');
    D.one(parts, 'metal', ribbon(front, [[-0.72, 0.5], [0, 0.505], [0.72, 0.5]], 1, 0.016, 0.014), '#dfe2e7');
    for (const s of [1, -1]) D.exhaust(parts, s * 0.46, 0.425, 2.375, 0.052, 1.5);
    D.one(parts, 'tail', ribbon(front, [[-0.05, 0.445], [0.05, 0.445]], 1, 0.028, 0.012));
    parts.add('tail', box(0.2, 0.014, 0.014, 0, (top.hit(0, 2.2, 1)?.p.y ?? 0.9) + 0.012, 2.2, 0));
    D.wipers(parts, (u, v) => [-0.6 + 0.45 * u, v * (0.985 - 0.45 * u)], C.at);
    D.calipers(parts, ctx.wheels, '#8a8f98');
  },
};
