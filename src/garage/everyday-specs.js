import * as THREE from 'three';
import { MAT, M, mix, linspace, place, rbox, tube } from './everyday-util.js';
import * as D from './everyday-details.js';

// Twelve original designs in true-to-class dimensions (metres). "d" counts from the front
// end of the car, heights are from the road. Each dress() adds the fittings of that model.

const both = (fn) => { fn(1); fn(-1); };

/* ---------- family sedan ---------- */
export const sedan = {
  L: 4.76, W: 1.84, H: 1.46,
  r: 0.33, rim: 0.232, tyreW: 0.225, trackX: 0.782, axles: [0.96, 3.76], archR: 0.392,
  nose: 0.135, tail: 4.625,
  sill: [[0.135, 0.3], [0.62, 0.215], [1.5, 0.19], [3.2, 0.19], [4.2, 0.29], [4.625, 0.4]],
  top: [[0.135, 0.75], [0.45, 0.838], [0.96, 0.905], [1.42, 0.95], [2.3, 0.975], [3.2, 1.01], [3.95, 1.06], [4.35, 1.06], [4.625, 1.02]],
  hood: [[0.135, 0.735], [0.5, 0.825], [1.0, 0.892], [1.5, 0.94], [3.9, 1.055], [4.3, 1.078], [4.625, 1.04]],
  width: [[0.135, 0.8], [0.45, 0.885], [0.96, 0.916], [1.7, 0.912], [2.8, 0.906], [3.76, 0.92], [4.3, 0.9], [4.625, 0.83]],
  cab: {
    cuts: [[1.4, 2.2], [1.5, 2.28], [2.58, 2.64], [2.7, 2.75], [3.5, 3.3], [3.57, 3.35], [3.9, 3.47], [4.1, 3.6]],
    segs: ['A', 'w', 'B', 'w', 'B', 'w', 'C'],
    roof: [[2.2, 1.405], [2.7, 1.45], [3.1, 1.443], [3.6, 1.375]],
    tumble: 0.2, rr: 0.072, chrome: true, frame: 0.02,
  },
  frontFace: { depth: [[0.3, 0.024], [0.39, 0.08], [0.52, 0.108], [0.65, 0.096], [0.72, 0.052], [0.755, 0.037]], rc: 0.3 },
  rearFace: { depth: [[0.4, 0.02], [0.52, 0.11], [0.74, 0.135], [0.91, 0.115], [0.99, 0.065], [1.04, 0.015]], rc: 0.24 },
  paintSill: true,
  wheel: 'multi',
  interior: { driverZ: 2.35, rows: [[3.34, null, 2]], shelf: [3.72, 4.08], floorTo: 4.05, seed: 0, seat: '#3a2a20' },
  dress(k) {
    D.headSwept(k, { x0: 0.35, x1: 0.69, y: 0.632, h0: 0.052, h1: 0.086, rise: 0.045, wrap: 0.26 });
    D.grille(k, { y0: 0.545, y1: 0.672, w0: 0.21, w1: 0.3, style: 'slats', slats: 3 });
    D.intake(k, { y0: 0.325, y1: 0.405, w: 0.5, lines: 2, chrome: true });
    D.foglamps(k, { x: 0.62, y: 0.39, w: 0.13, h: 0.028 });
    D.plate(k, k.nose, 0.47);
    D.emblem(k, k.nose, 0.705);
    D.hoodLines(k, { d0: 0.19, d1: 1.14, a0: 0.74, a1: 0.93 });
    D.doors(k, [[1.5, 2.64], [2.66, 3.58]]);
    D.handles(k, [2.42, 3.32], { style: 'flush' });
    D.mirrors(k);
    D.fuelFlap(k, 4.2, 0.86);
    k.sideLine([[1.34, 0.335], [3.36, 0.335]], 0.016, MAT.chrome, 0.006);
    D.cladding(k, { ranges: [[1.37, 3.35]], h: 0.07, front: 0.03, rear: 0.12 });
    D.tailWrap(k, { x0: 0.34, x1: 0.73, y: 0.9, h: 0.11, rise: 0.015, wrap: 0.25 });
    k.faceLine(k.tail, [[-0.34, 0.93], [0, 0.93], [0.34, 0.93]], 0.022, MAT.chrome, 0.01);
    D.plate(k, k.tail, 0.78);
    D.emblem(k, k.tail, 0.975);
    both((s) => k.faceDisc(k.tail, 0.62 * s, 0.6, 0.085, 0.017, k.out.trim, MAT.redLens, 0.008, 0.004));
    D.exhaust(k, [0.5, -0.5], 0.385, { r: 0.038, sx: 1.6, d: 4.57 });
    k.topLine([[4.1, 0.8], [4.62, 0.82]], 0.008, MAT.under, 0.0025);
    D.highBrake(k);
    D.fin(k, 3.36);
  },
};

/* ---------- city hatchback ---------- */
export const hatchback = {
  L: 4.26, W: 1.8, H: 1.47,
  r: 0.32, rim: 0.222, tyreW: 0.215, trackX: 0.772, axles: [0.86, 3.5], archR: 0.382,
  nose: 0.13, tail: 4.14,
  sill: [[0.13, 0.29], [0.55, 0.205], [1.4, 0.185], [2.9, 0.19], [3.85, 0.3], [4.14, 0.36]],
  top: [[0.13, 0.72], [0.45, 0.815], [0.86, 0.89], [1.3, 0.95], [2.4, 0.99], [3.4, 1.055], [4.14, 1.075]],
  hood: [[0.13, 0.7], [0.5, 0.8], [0.9, 0.87], [1.3, 0.935], [3.9, 1.075], [4.14, 1.075]],
  width: [[0.13, 0.795], [0.45, 0.872], [0.86, 0.9], [2.3, 0.892], [3.5, 0.9], [3.9, 0.878], [4.14, 0.842]],
  cab: {
    cuts: [[1.28, 2.0], [1.39, 2.08], [2.4, 2.46], [2.52, 2.57], [3.26, 3.24], [3.33, 3.31], [3.66, 3.48], [4.08, 3.68]],
    segs: ['A', 'w', 'B', 'w', 'B', 'w', 'C'],
    roof: [[2.0, 1.425], [2.55, 1.47], [3.2, 1.455], [3.68, 1.405]],
    tumble: 0.19, rr: 0.072, bowR: 0.1, bowRB: 0.04,
    rear: { aw: 0.82, s0: 0.09, s1: 0.86 },
  },
  frontFace: { depth: [[0.29, 0.024], [0.38, 0.076], [0.5, 0.104], [0.62, 0.088], [0.69, 0.04], [0.72, 0.032]], rc: 0.3 },
  rearFace: { depth: [[0.36, 0.02], [0.5, 0.105], [0.72, 0.125], [0.92, 0.09], [1.02, 0.045], [1.08, 0.01]], rc: 0.22 },
  paintSill: true,
  wheel: 'five',
  interior: { driverZ: 2.22, rows: [[3.14, null, 2]], shelf: [3.55, 4.05], floorTo: 4.0, seed: 1, seat: '#232326' },
  dress(k) {
    D.headSwept(k, { x0: 0.33, x1: 0.68, y: 0.615, h0: 0.06, h1: 0.095, rise: 0.035, wrap: 0.22, lenses: 1 });
    D.grille(k, { y0: 0.555, y1: 0.64, w0: 0.22, w1: 0.28, style: 'mesh', frame: MAT.gloss });
    D.intake(k, { y0: 0.31, y1: 0.43, w: 0.46, lines: 3 });
    D.foglamps(k, { x: 0.6, y: 0.39, w: 0.085, h: 0.075 });
    D.plate(k, k.nose, 0.49);
    D.emblem(k, k.nose, 0.678);
    D.hoodLines(k, { d0: 0.19, d1: 1.05, a0: 0.73, a1: 0.93 });
    D.doors(k, [[1.38, 2.55], [2.57, 3.38]]);
    D.handles(k, [2.32, 3.08], { style: 'black' });
    D.mirrors(k);
    D.fuelFlap(k, 3.92, 0.87);
    D.cladding(k, { ranges: [[1.25, 3.1]], h: 0.08, front: 0.045, rear: 0.17 });
    D.tailPillar(k, { x: 0.69, w: 0.19, y0: 0.82, y1: 1.045, wrap: 0.09 });
    D.plate(k, k.tail, 0.72);
    D.emblem(k, k.tail, 0.93);
    k.faceLine(k.tail, [[-0.53, 1.04], [-0.5, 0.6], [-0.42, 0.56], [0.42, 0.56], [0.5, 0.6], [0.53, 1.04]], 0.009, MAT.under, 0.004);
    both((s) => k.faceDisc(k.tail, 0.6 * s, 0.53, 0.07, 0.016, k.out.trim, MAT.redLens, 0.012, 0.004));
    D.exhaust(k, [0.52], 0.36, { r: 0.035, sx: 1.2, d: 4.14 });
    D.spoiler(k, { len: 0.19, width: 0.84 });
    D.highBrake(k, 0.18);
    D.rearWiper(k);
    D.fin(k, 3.3);
  },
};

/* ---------- long-distance estate ---------- */
export const estate = {
  L: 4.8, W: 1.85, H: 1.5,
  r: 0.335, rim: 0.238, tyreW: 0.225, trackX: 0.787, axles: [0.96, 3.77], archR: 0.397,
  nose: 0.135, tail: 4.68,
  sill: [[0.135, 0.3], [0.62, 0.22], [1.5, 0.195], [3.2, 0.195], [4.2, 0.3], [4.68, 0.42]],
  top: [[0.135, 0.725], [0.45, 0.81], [0.96, 0.89], [1.42, 0.945], [2.3, 0.975], [3.2, 1.005], [3.95, 1.04], [4.68, 1.075]],
  hood: [[0.135, 0.705], [0.5, 0.795], [1.0, 0.875], [1.5, 0.935], [4.0, 1.04], [4.68, 1.078]],
  width: [[0.135, 0.805], [0.45, 0.89], [0.96, 0.921], [1.7, 0.917], [2.8, 0.912], [3.77, 0.925], [4.3, 0.91], [4.68, 0.855]],
  cab: {
    cuts: [[1.4, 2.2], [1.5, 2.28], [2.58, 2.64], [2.7, 2.75], [3.5, 3.48], [3.6, 3.57], [4.36, 4.12], [4.62, 4.4]],
    segs: ['A', 'w', 'B', 'w', 'B', 'w', 'C'],
    roof: [[2.2, 1.41], [2.75, 1.468], [3.6, 1.475], [4.4, 1.43]],
    tumble: 0.19, rr: 0.074, bowR: 0.11, bowRB: 0.035, chrome: true, frame: 0.02,
    rear: { aw: 0.83, s0: 0.08, s1: 0.87 },
  },
  frontFace: { depth: [[0.3, 0.024], [0.39, 0.08], [0.51, 0.108], [0.63, 0.092], [0.695, 0.044], [0.725, 0.032]], rc: 0.3 },
  rearFace: { depth: [[0.42, 0.02], [0.55, 0.1], [0.75, 0.12], [0.93, 0.09], [1.02, 0.045], [1.08, 0.01]], rc: 0.2 },
  paintSill: true,
  wheel: 'multi',
  interior: { driverZ: 2.36, rows: [[3.34, null, 2]], shelf: [3.8, 4.55], floorTo: 4.5, seed: 3, seat: '#4a3526' },
  dress(k) {
    D.headSwept(k, { x0: 0.34, x1: 0.695, y: 0.61, h0: 0.052, h1: 0.085, rise: 0.042, wrap: 0.27 });
    D.grille(k, { y0: 0.53, y1: 0.65, w0: 0.2, w1: 0.31, style: 'mesh' });
    D.intake(k, { y0: 0.32, y1: 0.405, w: 0.52, lines: 2, chrome: true });
    D.foglamps(k, { x: 0.63, y: 0.385, w: 0.12, h: 0.03 });
    D.plate(k, k.nose, 0.465);
    D.emblem(k, k.nose, 0.682);
    D.hoodLines(k, { d0: 0.19, d1: 1.14, a0: 0.74, a1: 0.93 });
    D.doors(k, [[1.5, 2.64], [2.66, 3.6]]);
    D.handles(k, [2.42, 3.34], { style: 'flush' });
    D.mirrors(k);
    D.fuelFlap(k, 4.22, 0.86);
    k.sideLine([[1.34, 0.34], [3.37, 0.34]], 0.016, MAT.chrome, 0.006);
    D.cladding(k, { ranges: [[1.37, 3.36], [4.17, 4.66]], h: 0.08, front: 0.035, rear: 0.16 });
    D.tailWrap(k, { x0: 0.38, x1: 0.76, y: 0.93, h: 0.14, wrap: 0.22 });
    D.plate(k, k.tail, 0.76);
    D.emblem(k, k.tail, 0.95);
    k.faceLine(k.tail, [[-0.34, 0.875], [0.34, 0.875]], 0.02, MAT.chrome, 0.01);
    k.faceLine(k.tail, [[-0.55, 0.57], [0.55, 0.57]], 0.028, MAT.alu, 0.01);
    D.exhaust(k, [0.5, -0.5], 0.4, { r: 0.038, sx: 1.55, d: 4.68 });
    D.spoiler(k, { len: 0.15, width: 0.86 });
    D.highBrake(k, 0.2);
    D.rearWiper(k);
    D.roofRails(k, 2.5, 4.25);
    D.fin(k, 4.0);
  },
};

/* ---------- compact SUV ---------- */
export const compactSuv = {
  L: 4.42, W: 1.86, H: 1.68,
  r: 0.358, rim: 0.245, tyreW: 0.235, trackX: 0.795, axles: [0.92, 3.58], archR: 0.432,
  nose: 0.12, tail: 4.3,
  sill: [[0.12, 0.4], [0.55, 0.3], [1.45, 0.265], [3.05, 0.265], [4.0, 0.39], [4.3, 0.47]],
  top: [[0.12, 0.865], [0.45, 0.975], [0.92, 1.06], [1.36, 1.115], [2.4, 1.15], [3.4, 1.19], [4.3, 1.225]],
  hood: [[0.12, 0.855], [0.5, 0.975], [0.95, 1.055], [1.36, 1.11], [4.3, 1.22]],
  width: [[0.12, 0.81], [0.45, 0.9], [0.92, 0.926], [2.2, 0.918], [3.58, 0.93], [4.0, 0.912], [4.3, 0.868]],
  cab: {
    cuts: [[1.36, 1.93], [1.46, 2.01], [2.46, 2.5], [2.59, 2.62], [3.38, 3.36], [3.46, 3.44], [3.93, 3.72], [4.24, 3.94]],
    segs: ['A', 'w', 'B', 'w', 'B', 'w', 'C'],
    roof: [[1.93, 1.63], [2.55, 1.682], [3.4, 1.672], [3.94, 1.62]],
    tumble: 0.18, rr: 0.08, bowR: 0.11, bowRB: 0.035,
    rear: { aw: 0.82, s0: 0.1, s1: 0.86 },
  },
  frontFace: { depth: [[0.4, 0.016], [0.5, 0.064], [0.64, 0.096], [0.77, 0.092], [0.84, 0.048], [0.87, 0.032]], rc: 0.28 },
  rearFace: { depth: [[0.47, 0.02], [0.6, 0.09], [0.85, 0.12], [1.08, 0.09], [1.18, 0.045], [1.24, 0.01]], rc: 0.22 },
  wheel: 'five',
  interior: { driverZ: 2.25, rows: [[3.18, null, 2]], shelf: [3.55, 4.2], floorTo: 4.15, seed: 4, seat: '#26262a' },
  dress(k) {
    D.headSwept(k, { x0: 0.36, x1: 0.7, y: 0.76, h0: 0.05, h1: 0.078, rise: 0.04, wrap: 0.26, lenses: 2 });
    D.grille(k, { y0: 0.63, y1: 0.8, w0: 0.24, w1: 0.32, style: 'mesh', frame: MAT.alu });
    D.intake(k, { y0: 0.49, y1: 0.575, w: 0.4, lines: 2 });
    D.cladding(k, { ranges: [[1.38, 3.12], [4.02, 4.28]], h: 0.17, front: 0.17, rear: 0.23 });
    D.foglamps(k, { x: 0.63, y: 0.5, w: 0.09, h: 0.06 });
    k.faceLine(k.nose, [[-0.45, 0.455], [0, 0.45], [0.45, 0.455]], 0.04, MAT.alu, 0.012);
    D.plate(k, k.nose, 0.57);
    D.emblem(k, k.nose, 0.838);
    D.hoodLines(k, { d0: 0.18, d1: 1.1, a0: 0.74, a1: 0.93 });
    D.doors(k, [[1.47, 2.59], [2.61, 3.45]], { bottom: 0.45 });
    D.handles(k, [2.37, 3.19], { style: 'black' });
    k.archTrim(MAT.matte, 0.075, 0.016);
    D.mirrors(k, { reach: 0.18, size: [0.105, 0.075, 0.082] });
    D.fuelFlap(k, 4.0, 1.0);
    D.tailWrap(k, { x0: 0.4, x1: 0.76, y: 1.05, h: 0.12, rise: 0.02, wrap: 0.18 });
    D.plate(k, k.tail, 0.89);
    D.emblem(k, k.tail, 1.13);
    k.faceLine(k.tail, [[-0.56, 1.19], [-0.53, 0.73], [-0.45, 0.69], [0.45, 0.69], [0.53, 0.73], [0.56, 1.19]], 0.009, MAT.under, 0.004);
    k.faceLine(k.tail, [[-0.45, 0.52], [0.45, 0.52]], 0.035, MAT.alu, 0.012);
    both((s) => k.faceDisc(k.tail, 0.62 * s, 0.67, 0.07, 0.018, k.out.trim, MAT.redLens, 0.012, 0.004));
    D.spoiler(k, { len: 0.2, width: 0.86 });
    D.highBrake(k, 0.2);
    D.rearWiper(k);
    D.roofRails(k, 2.15, 3.8, { h: 0.075 });
    D.fin(k, 3.55);
  },
};

/* ---------- seven-seat SUV ---------- */
export const largeSuv = {
  L: 5.02, W: 2.0, H: 1.92,
  r: 0.4, rim: 0.272, tyreW: 0.27, trackX: 0.845, axles: [1.0, 3.99], archR: 0.475,
  nose: 0.1, tail: 4.92,
  sill: [[0.1, 0.47], [0.6, 0.37], [1.6, 0.335], [3.4, 0.335], [4.5, 0.45], [4.92, 0.55]],
  top: [[0.1, 1.04], [0.5, 1.15], [1.0, 1.215], [1.52, 1.27], [3.0, 1.3], [4.92, 1.34]],
  hood: [[0.1, 1.05], [0.5, 1.17], [1.0, 1.225], [1.52, 1.27], [4.92, 1.34]],
  width: [[0.1, 0.9], [0.4, 0.97], [1.0, 0.99], [2.5, 0.982], [3.99, 0.995], [4.6, 0.982], [4.92, 0.95]],
  maxAt: 0.57,
  cab: {
    cuts: [[1.52, 2.0], [1.64, 2.09], [2.62, 2.66], [2.76, 2.79], [3.66, 3.65], [3.8, 3.78], [4.62, 4.55], [4.86, 4.72]],
    segs: ['A', 'w', 'B', 'w', 'B', 'W', 'C'],
    roof: [[2.0, 1.85], [2.6, 1.915], [4.0, 1.905], [4.72, 1.865]],
    tumble: 0.16, rr: 0.09, bowCowl: 0.17, bowR: 0.09, bowRB: 0.03,
    rear: { aw: 0.84, s0: 0.09, s1: 0.87, privacy: true },
    hi: 0.82,
  },
  frontFace: { depth: [[0.47, 0.008], [0.6, 0.06], [0.82, 0.088], [0.98, 0.076], [1.03, 0.04], [1.07, 0.027]], rc: 0.22 },
  rearFace: { depth: [[0.55, 0.02], [0.7, 0.085], [1.0, 0.1], [1.2, 0.07], [1.3, 0.035], [1.36, 0.01]], rc: 0.18 },
  wheel: 'six',
  interior: { driverZ: 2.45, rows: [[3.38, null, 2, [1]], [4.22, null, 2]], shelf: [4.55, 4.86], floorTo: 4.82, seed: 2, seat: '#5a4432' },
  dress(k) {
    D.headRect(k, { x0: 0.47, x1: 0.82, y: 0.935, h: 0.11, rise: 0.012, slot: 3 });
    D.grille(k, { y0: 0.72, y1: 1.0, w0: 0.34, w1: 0.43, style: 'bars', slats: 4, bar: MAT.alu });
    D.intake(k, { y0: 0.56, y1: 0.655, w: 0.5, lines: 2 });
    D.cladding(k, { ranges: [[1.51, 3.48], [4.51, 4.9]], h: 0.15, front: 0.16, rear: 0.2 });
    D.foglamps(k, { x: 0.7, y: 0.62, w: 0.12, h: 0.05 });
    k.faceLine(k.nose, [[-0.55, 0.535], [0.55, 0.535]], 0.055, MAT.alu, 0.014);
    D.plate(k, k.nose, 0.685);
    D.emblem(k, k.nose, 1.035);
    D.hoodLines(k, { d0: 0.16, d1: 1.24, a0: 0.72, a1: 0.92 });
    D.doors(k, [[1.63, 2.76], [2.78, 3.66]], { bottom: 0.5 });
    D.handles(k, [2.53, 3.42], { style: 'chrome' });
    k.sideLine([[1.55, 0.56], [3.45, 0.56]], 0.032, MAT.chrome, 0.006);
    k.archTrim(MAT.matte, 0.085, 0.022);
    D.mirrors(k, { reach: 0.2, size: [0.125, 0.092, 0.09] });
    D.fuelFlap(k, 4.45, 1.08);
    D.runningBoards(k, 1.5, 3.49, 0.33, 0.93);
    D.tailPillar(k, { x: 0.825, w: 0.16, y0: 0.93, y1: 1.3, wrap: 0.09 });
    D.plate(k, k.tail, 1.02);
    D.emblem(k, k.tail, 1.2);
    k.faceLine(k.tail, [[-0.66, 1.33], [-0.64, 0.82], [-0.56, 0.77], [0.56, 0.77], [0.64, 0.82], [0.66, 1.33]], 0.01, MAT.under, 0.004);
    k.faceLine(k.tail, [[-0.46, 0.93], [0.46, 0.93]], 0.028, MAT.chrome, 0.012);
    k.faceLine(k.tail, [[-0.55, 0.62], [0.55, 0.62]], 0.05, MAT.alu, 0.012);
    D.exhaust(k, [0.62, -0.62], 0.53, { r: 0.045, sx: 1.4, d: 4.93 });
    D.spoiler(k, { len: 0.19, width: 0.88 });
    D.highBrake(k, 0.26);
    D.rearWiper(k);
    D.roofRails(k, 2.2, 4.55, { h: 0.085 });
    D.fin(k, 4.3);
  },
};

/* ---------- boxy off-roader ---------- */
export const offroader = {
  L: 4.2, W: 1.95, H: 2.14,
  r: 0.42, rim: 0.238, tyreW: 0.3, trackX: 0.805, axles: [0.74, 3.3], archR: 0.5, archN: 3.2,
  nose: 0.1, tail: 3.96,
  sill: [[0.1, 0.6], [0.3, 0.54], [1.3, 0.47], [2.8, 0.47], [3.7, 0.56], [3.96, 0.6]],
  top: [[0.1, 1.12], [0.5, 1.165], [1.34, 1.225], [3.96, 1.245]],
  hood: [[0.1, 1.13], [0.5, 1.195], [1.34, 1.245], [3.96, 1.25]],
  width: [[0.1, 0.8], [0.3, 0.822], [1.3, 0.85], [2.8, 0.855], [3.96, 0.845]],
  ti: 0.045, shoulderDrop: 0.05, creaseIn: 0.006, sillIn: 0.025, maxAt: 0.6, hoodCrown: 0.02,
  cab: {
    cuts: [[1.34, 1.54], [1.47, 1.66], [2.33, 2.36], [2.47, 2.49], [3.14, 3.15], [3.27, 3.28], [3.78, 3.78], [3.95, 3.93]],
    segs: ['A', 'w', 'B', 'w', 'B', 'w', 'C'],
    roof: [[1.54, 1.895], [1.9, 1.95], [3.93, 1.945]],
    tumble: 0.085, rr: 0.075, crown: 0.03, bowCowl: 0.07, bowF: 0.05, bowRB: 0.02, bowR: 0.025,
    rear: { aw: 0.78, s0: 0.1, s1: 0.84 },
    lo: 0.05, hi: 0.79, round: 0.075,
  },
  roofAccent: true,
  frontFace: { depth: [[0.6, 0.008], [0.68, 0.036], [1.0, 0.04], [1.09, 0.024], [1.14, 0.02]], rc: 0.14 },
  rearFace: { depth: [[0.6, 0.01], [0.7, 0.04], [1.15, 0.045], [1.26, 0.008]], rc: 0.14 },
  cowlView: true,
  wheel: 'offroad',
  interior: { driverZ: 2.06, rows: [[2.98, null, 2]], floorTo: 3.85, floorY: 0.66, seed: 5, seat: '#3b3326' },
  dress(k) {
    const g = k.out.trim;
    // flat grille panel with round lamps
    k.facePatch(k.nose, -0.67, 0.67, 0.78, 1.075, g, MAT.matte, 0.006, 0, 6);
    D.headRound(k, { x: 0.525, y: 0.935, r: 0.092 });
    D.grille(k, { y0: 0.8, y1: 1.055, w0: 0.33, w1: 0.34, style: 'bars', slats: 3, frame: MAT.alu, bar: MAT.alu });
    both((s) => k.faceDisc(k.nose, 0.685 * s, 1.0, 0.03, 0.045, g, MAT.amber, 0.014, 0.01));
    D.emblem(k, k.nose, 0.93);
    // steel bumper with tow hooks, lamps and a hoop
    const zf = k.zN - 0.1;
    rbox(g, MAT.matte, 1.78, 0.19, 0.17, place(0, 0.665, zf + 0.04), 0.05);
    rbox(g, MAT.alu, 0.6, 0.1, 0.05, place(0, 0.54, zf + 0.03, -0.35, 0, 0), 0.015, 1);
    tube(g, MAT.matte, [[-0.5, 0.72, zf - 0.02], [-0.42, 0.89, zf - 0.075], [0.42, 0.89, zf - 0.075], [0.5, 0.72, zf - 0.02]], 0.032, 24, 10);
    both((s) => {
      g.add(new THREE.CylinderGeometry(0.055, 0.055, 0.035, 20), MAT.gloss, place(0.64 * s, 0.67, zf - 0.04, Math.PI / 2, 0, 0));
      g.add(new THREE.CircleGeometry(0.045, 20), MAT.lowBeam, place(0.64 * s, 0.67, zf - 0.059, 0, Math.PI, 0));
      g.add(new THREE.TorusGeometry(0.038, 0.012, 8, 16, Math.PI * 1.5), MAT.caliperRed, place(0.36 * s, 0.6, zf - 0.04, 0, Math.PI / 2, 0));
    });
    D.plate(k, { at: () => zf - 0.038, dir: -1 }, 0.66);
    // hood: centre pressing, louvres, latches and shut line
    k.topLine([[0.2, 0.42], [1.22, 0.46]], 0.012, MAT.under, 0.003);
    both((s) => {
      for (let i = 0; i < 4; i++) {
        const z = k.Z(0.7 + i * 0.085);
        rbox(g, MAT.gloss, 0.2, 0.012, 0.03, place(0.4 * s, k.topPt(z, 0.52)[1] + 0.006, z, -0.3, s * 0.12, 0), 0.004, 1);
      }
    });
    k.topLine([[0.16, 0], [0.16, 0.9], [1.24, 0.95]], 0.009, MAT.under, 0.003);
    both((s) => rbox(g, MAT.gloss, 0.03, 0.035, 0.11, place(0.795 * s, 1.165, k.Z(0.34)), 0.008, 1));
    D.doors(k, [[1.47, 2.47], [2.49, 3.22]], { bottom: 0.62 });
    D.handles(k, [2.27, 3.04], { style: 'black', y: 1.11 });
    // exposed hinges
    for (const d of [1.5, 2.52]) for (const y of [0.84, 1.1]) both((s) => rbox(g, MAT.matte, 0.03, 0.045, 0.1, place(k.sideX(k.Z(d), y) * s + 0.008 * s, y, k.Z(d)), 0.008, 1));
    k.archTrim(MAT.matte, 0.11, 0.095);
    D.runningBoards(k, 1.27, 2.77, 0.44, 0.87);
    D.cladding(k, { ranges: [[1.29, 2.75]], h: 0.12 });
    D.mirrors(k, { reach: 0.2, size: [0.085, 0.12, 0.062], paint: false, tall: true });
    D.fuelFlap(k, 3.72, 1.09, -1);
    // snorkel along the right-hand pillar
    const sx = (d, y) => k.sideX(k.Z(d), y) + 0.05;
    tube(g, MAT.matte, [[sx(1.05, 1.08), 1.08, k.Z(1.05)], [sx(1.34, 1.14), 1.17, k.Z(1.33)], [0.84, 1.5, k.Z(1.56)], [0.8, 1.93, k.Z(1.74)]], 0.052, 26, 10);
    rbox(g, MAT.matte, 0.13, 0.15, 0.19, place(0.8, 2.0, k.Z(1.74)), 0.05);
    for (let i = 0; i < 4; i++) rbox(g, MAT.under, 0.1, 0.012, 0.012, place(0.8, 1.95 + i * 0.03, k.Z(1.74) - 0.098), 0.003, 1);
    // roof rack with cargo
    const ry = 2.085, z0 = k.Z(1.85), z1 = k.Z(3.8);
    both((s) => {
      tube(g, MAT.matte, [[0.72 * s, ry, z0], [0.72 * s, ry, z1]], 0.022, 1, 8);
      tube(g, MAT.matte, [[0.72 * s, ry + 0.09, z0 + 0.1], [0.72 * s, ry + 0.09, z1]], 0.014, 1, 6);
      for (const t of [0.06, 0.36, 0.68, 0.97]) {
        tube(g, MAT.matte, [[0.69 * s, 1.95, mix(z0, z1, t)], [0.72 * s, ry + 0.09, mix(z0, z1, t)]], 0.016, 1, 6);
      }
    });
    for (let i = 0; i < 9; i++) rbox(g, MAT.matte, 1.46, 0.022, 0.07, place(0, ry, mix(z0, z1, i / 8)), 0.008, 1);
    tube(g, MAT.matte, [[-0.72, ry + 0.09, z1], [0.72, ry + 0.09, z1]], 0.014, 1, 6);
    rbox(g, M('#4e5340', 0.75), 0.62, 0.26, 0.82, place(-0.34, ry + 0.15, k.Z(2.95)), 0.07);
    rbox(g, MAT.gloss, 0.64, 0.02, 0.84, place(-0.34, ry + 0.2, k.Z(2.95)), 0.008, 1);
    g.add(new THREE.CylinderGeometry(0.115, 0.115, 0.95, 18), MAT.canvas, place(0.36, ry + 0.125, k.Z(2.9), Math.PI / 2, 0, 0));
    for (const t of [2.6, 3.2]) g.add(new THREE.TorusGeometry(0.118, 0.012, 6, 20), MAT.belt, place(0.36, ry + 0.125, k.Z(t)));
    // lamp bar over the windshield
    rbox(g, MAT.matte, 1.1, 0.085, 0.09, place(0, 2.07, k.Z(1.74)), 0.025);
    for (let i = 0; i < 8; i++) rbox(g, MAT.lowBeam, 0.1, 0.05, 0.012, place(-0.455 + i * 0.13, 2.07, k.Z(1.74) - 0.046), 0.004, 1);
    // rear: lamps, bumper, spare wheel on the door
    D.tailPillar(k, { x: 0.68, w: 0.13, y0: 0.9, y1: 1.2, wrap: 0 });
    rbox(g, MAT.matte, 1.7, 0.16, 0.14, place(0, 0.66, k.zT + 0.06), 0.045);
    k.faceLine(k.tail, [[-0.56, 1.23], [-0.56, 0.78], [0.56, 0.78], [0.56, 1.23]], 0.01, MAT.under, 0.004);
    D.plate(k, { at: () => k.zT + 0.135, dir: 1 }, 0.66, 0.4, 0.11);
    k.spare = { x: 0.02, y: 1.19, z: k.zT + 0.2 };
    g.add(new THREE.CylinderGeometry(0.16, 0.18, 0.1, 18), MAT.matte, place(0.02, 1.19, k.zT + 0.07, Math.PI / 2, 0, 0));
    D.highBrake(k, 0.2);
    D.exhaust(k, [0.48], 0.52, { r: 0.04, sx: 1, d: 3.95 });
    g.add(new THREE.CylinderGeometry(0.008, 0.012, 0.6, 6), MAT.gloss, place(0.76, 1.55, k.Z(1.2), 0.1, 0, 0));
  },
};

/* ---------- double-cab pickup ---------- */
export const pickup = {
  L: 5.33, W: 1.96, H: 1.85,
  r: 0.4, rim: 0.248, tyreW: 0.27, trackX: 0.82, axles: [0.98, 4.2], archR: 0.478,
  nose: 0.1, tail: 5.24,
  sill: [[0.1, 0.52], [0.6, 0.41], [1.6, 0.375], [3.6, 0.375], [4.8, 0.48], [5.24, 0.55]],
  top: [[0.1, 1.04], [0.5, 1.135], [1.0, 1.18], [1.56, 1.22], [3.6, 1.27], [5.24, 1.27]],
  hood: [[0.1, 1.055], [0.6, 1.175], [1.0, 1.205], [1.56, 1.235], [5.24, 1.27]],
  width: [[0.1, 0.86], [0.4, 0.93], [0.98, 0.956], [2.5, 0.95], [4.2, 0.962], [5.0, 0.95], [5.24, 0.93]],
  maxAt: 0.57, ti: 0.06,
  cab: {
    cuts: [[1.56, 2.17], [1.68, 2.26], [2.62, 2.66], [2.76, 2.79], [3.46, 3.42], [3.66, 3.52]],
    segs: ['A', 'w', 'B', 'w', 'C'],
    roof: [[2.17, 1.785], [2.65, 1.84], [3.52, 1.815]],
    tumble: 0.17, rr: 0.085, bowR: 0.02, bowRB: 0.02, bowCowl: 0.17,
    rear: { aw: 0.86, s0: 0.11, s1: 0.85 },
    hi: 0.82,
  },
  bed: { from: 3.75 },
  frontFace: { depth: [[0.52, 0.008], [0.65, 0.056], [0.85, 0.08], [0.99, 0.072], [1.045, 0.036], [1.075, 0.024]], rc: 0.2 },
  rearFace: { depth: [[0.55, 0.01], [0.62, 0.04], [1.2, 0.045], [1.28, 0.006]], rc: 0.12 },
  wheel: 'six',
  interior: { driverZ: 2.45, rows: [[3.24, null, 2]], floorTo: 3.56, seed: 6, seat: '#2b2b2f' },
  dress(k) {
    const g = k.out.trim;
    D.headRect(k, { x0: 0.48, x1: 0.79, y: 0.95, h: 0.13, slot: 2 });
    D.grille(k, { y0: 0.73, y1: 1.02, w0: 0.35, w1: 0.43, style: 'mesh', frame: MAT.chrome });
    k.faceLine(k.nose, [[-0.38, 0.875], [0.38, 0.875]], 0.045, MAT.chrome, 0.016);
    D.intake(k, { y0: 0.58, y1: 0.69, w: 0.46, lines: 2 });
    D.cladding(k, { ranges: [[1.49, 3.69]], h: 0.14, front: 0.2 });
    D.foglamps(k, { x: 0.68, y: 0.66, w: 0.11, h: 0.06 });
    k.faceLine(k.nose, [[-0.5, 0.56], [0.5, 0.56]], 0.05, MAT.alu, 0.014);
    D.plate(k, k.nose, 0.7);
    D.emblem(k, k.nose, 0.875);
    D.hoodLines(k, { d0: 0.16, d1: 1.27, a0: 0.72, a1: 0.92 });
    D.doors(k, [[1.66, 2.76], [2.78, 3.6]], { bottom: 0.53 });
    D.handles(k, [2.53, 3.38], { style: 'chrome' });
    k.archTrim(MAT.matte, 0.09, 0.028);
    D.mirrors(k, { reach: 0.2, size: [0.12, 0.095, 0.085] });
    D.runningBoards(k, 1.48, 3.72, 0.375, 0.9);
    D.fuelFlap(k, 4.72, 1.05);
    // open load bed: rail caps, inner walls, ribbed floor and the gate
    const floor = 0.84, z0 = k.Z(3.75), z1 = k.zT, gate = z1 - 0.09;
    const xe = (z) => k.width(z) - (k.S.ti), xi = (z) => xe(z) - 0.085;
    const zs = linspace(z0, z1, 12);
    for (const s of [1, -1]) {
      for (let i = 0; i < zs.length - 1; i++) {
        const a = zs[i], b = zs[i + 1];
        const ya = k.top(a), yb = k.top(b);
        g.poly([[s * xe(a), ya, a], [s * xe(b), yb, b], [s * (xi(b) + 0.01), yb + 0.012, b], [s * (xi(a) + 0.01), ya + 0.012, a]], [0, 1, 0], MAT.matte);
        g.poly([[s * (xi(a) + 0.01), ya + 0.012, a], [s * (xi(b) + 0.01), yb + 0.012, b], [s * xi(b), yb - 0.03, b], [s * xi(a), ya - 0.03, a]], [-s, 0.3, 0], MAT.matte);
        g.poly([[s * xi(a), ya - 0.03, a], [s * xi(b), yb - 0.03, b], [s * (xi(b) - 0.02), floor, b], [s * (xi(a) - 0.02), floor, a]], [-s, 0, 0], MAT.liner);
      }
      rbox(g, MAT.liner, 0.2, 0.24, 0.9, place(s * 0.7, floor + 0.08, k.Z(4.2)), 0.08);
      rbox(g, MAT.gloss, 0.035, 0.018, z1 - z0 - 0.24, place(s * (xe(z0) - 0.035), k.top(z0) + 0.035, (z0 + z1) / 2), 0.006, 1);
    }
    g.poly([[-xi(z0), floor, z0], [xi(z0), floor, z0], [xi(z1), floor, z1], [-xi(z1), floor, z1]], [0, 1, 0], MAT.liner);
    for (let i = -6; i <= 6; i++) rbox(g, MAT.liner, 0.045, 0.014, z1 - z0 - 0.15, place(i * 0.105, floor + 0.006, (z0 + z1) / 2 - 0.02), 0.005, 1);
    // front wall of the bed and back of the cab
    g.poly([[-xi(z0), floor, z0 + 0.02], [xi(z0), floor, z0 + 0.02], [xi(z0), k.top(z0), z0 + 0.02], [-xi(z0), k.top(z0), z0 + 0.02]], [0, 0, 1], MAT.liner);
    k.upperGeo.poly([[-xe(z0), 0.62, z0 - 0.015], [xe(z0), 0.62, z0 - 0.015], [xe(z0), k.top(z0), z0 - 0.015], [-xe(z0), k.top(z0), z0 - 0.015]], [0, 0, 1]);
    g.poly([[-xi(gate), floor, gate], [xi(gate), floor, gate], [xi(gate), k.top(gate) - 0.03, gate], [-xi(gate), k.top(gate) - 0.03, gate]], [0, 0, -1], MAT.liner);
    rbox(g, MAT.matte, xe(z1) * 2 - 0.02, 0.045, 0.11, place(0, k.top(z1) - 0.008, z1 - 0.055), 0.016, 1);
    k.sideLine([[3.745, k.top(k.Z(3.745))], [3.745, 0.5]], 0.014, MAT.under, 0.004);
    // sports bar behind the cab
    both((s) => {
      tube(g, MAT.gloss, [[0.82 * s, 1.26, k.Z(4.28)], [0.77 * s, 1.55, k.Z(4.02)], [0.68 * s, 1.73, k.Z(3.88)], [0.52 * s, 1.75, k.Z(3.86)]], 0.042, 18, 10);
      tube(g, MAT.gloss, [[0.8 * s, 1.27, k.Z(3.9)], [0.72 * s, 1.66, k.Z(3.9)]], 0.032, 1, 8);
    });
    tube(g, MAT.gloss, [[-0.54, 1.75, k.Z(3.86)], [0.54, 1.75, k.Z(3.86)]], 0.042, 1, 10);
    rbox(g, MAT.redLed, 0.24, 0.018, 0.012, place(0, 1.75, k.Z(3.86) + 0.042), 0.004, 1);
    D.tailPillar(k, { x: 0.83, w: 0.15, y0: 0.87, y1: 1.22, wrap: 0.08 });
    k.faceLine(k.tail, [[-0.72, 1.245], [-0.72, 0.74], [0.72, 0.74], [0.72, 1.245]], 0.011, MAT.under, 0.004);
    rbox(g, MAT.gloss, 0.22, 0.07, 0.025, place(0, 1.13, k.zT + 0.05), 0.015, 1);
    rbox(g, MAT.chrome, 0.15, 0.025, 0.02, place(0, 1.13, k.zT + 0.063), 0.008, 1);
    D.emblem(k, k.tail, 1.02);
    rbox(g, MAT.alu, 1.66, 0.11, 0.2, place(0, 0.585, k.zT + 0.06), 0.04);
    rbox(g, MAT.matte, 0.7, 0.03, 0.14, place(0, 0.645, k.zT + 0.09), 0.01, 1);
    D.plate(k, k.tail, 0.83);
    D.exhaust(k, [0.55], 0.47, { r: 0.045, sx: 1, d: 5.22 });
    D.highBrake(k, 0.22);
    D.fin(k, 3.2);
  },
};

/* ---------- touring camper van ---------- */
export const camper = {
  L: 5.42, W: 2.08, H: 2.78,
  r: 0.352, rim: 0.222, tyreW: 0.225, trackX: 0.875, axles: [0.98, 4.42], archR: 0.425,
  nose: 0.1, tail: 5.36,
  sill: [[0.1, 0.45], [0.5, 0.345], [1.6, 0.315], [4.0, 0.315], [5.36, 0.4]],
  top: [[0.1, 0.96], [0.45, 1.11], [0.98, 1.215], [1.6, 1.3], [5.36, 1.32]],
  hood: [[0.1, 0.95], [0.5, 1.125], [1.02, 1.235], [5.36, 1.32]],
  width: [[0.1, 0.86], [0.4, 0.975], [0.98, 1.015], [2.5, 1.02], [4.9, 1.022], [5.36, 0.995]],
  ti: 0.035, creaseIn: 0.008, sillIn: 0.04, shoulderDrop: 0.05, maxAt: 0.62,
  cab: {
    cuts: [[1.02, 1.7], [1.15, 1.82], [2.0, 2.08], [2.3, 2.36], [3.2, 3.22], [3.72, 3.72], [4.6, 4.6], [5.34, 5.3]],
    segs: ['A', { t: 'w', y: [1.36, 1.93] }, 'P', { t: 'w', y: [1.6, 2.14] }, 'P', { t: 'w', y: [1.66, 2.1] }, 'C'],
    roof: [[1.7, 2.13], [2.0, 2.43], [2.45, 2.61], [3.0, 2.65], [5.0, 2.65], [5.3, 2.61]],
    tumble: 0.085, ledge: 0.02, rr: 0.15, crown: 0.055, bowCowl: 0.2, bowF: 0.12, bowR: 0.03, bowRB: 0.02,
    rear: { aw: 0.62, s0: 0.3, s1: 0.56 },
    front: { s1: 0.93 },
    round: 0.11, chrome: true,
  },
  upperAccent: true, paintSill: false,
  frontFace: { depth: [[0.45, 0.008], [0.57, 0.072], [0.74, 0.112], [0.89, 0.096], [0.96, 0.044], [1.0, 0.027]], rc: 0.24 },
  rearFace: { depth: [[0.4, 0.01], [0.52, 0.05], [1.22, 0.05], [1.33, 0.008]], rc: 0.12 },
  cowlView: true,
  wheel: 'caps',
  accent: '#e9e4d6',
  interior: { driverZ: 1.92, rows: [[3.45, null, 2, [], 0.55], [4.55, null, 2, [], 0.55]], floorTo: 5.2, seed: 7, seat: '#7a5a3a', hipY: 1.02, floorY: 0.68 },
  dress(k) {
    const g = k.out.trim;
    D.headSwept(k, { x0: 0.46, x1: 0.79, y: 0.83, h0: 0.085, h1: 0.11, rise: 0.035, wrap: 0.22, lenses: 2, drl: 'bot' });
    D.grille(k, { y0: 0.74, y1: 0.92, w0: 0.31, w1: 0.38, style: 'slats', slats: 3, bar: MAT.chrome });
    D.intake(k, { y0: 0.49, y1: 0.59, w: 0.5, lines: 2 });
    D.cladding(k, { ranges: [[1.45, 3.92], [4.92, 5.34]], h: 0.2, front: 0.17, rear: 0.2 });
    D.foglamps(k, { x: 0.68, y: 0.55, w: 0.1, h: 0.06 });
    D.plate(k, k.nose, 0.665);
    D.emblem(k, k.nose, 0.965);
    D.hoodLines(k, { d0: 0.16, d1: 0.8, a0: 0.72, a1: 0.9 });
    D.doors(k, [[1.14, 2.14]], { bottom: 0.5 });
    D.handles(k, [1.98], { style: 'black', y: 1.17 });
    D.mirrors(k, { reach: 0.19, size: [0.09, 0.145, 0.07], paint: false, tall: true, d: 1.2, y: 1.48 });
    D.fuelFlap(k, 2.45, 0.92, -1);
    // living-area door on the right with its own handle and step
    k.sideLine([[2.3, 0.45], [2.3, 1.3]], 0.011, MAT.under, 0.004, { only: 1 });
    k.sideLine([[3.22, 0.45], [3.22, 1.3]], 0.011, MAT.under, 0.004, { only: 1 });
    k.sideLine([[2.3, 0.45], [3.22, 0.45]], 0.011, MAT.under, 0.004, { only: 1 });
    rbox(g, MAT.chrome, 0.03, 0.03, 0.16, place(k.sideX(k.Z(3.05), 1.19) + 0.025, 1.19, k.Z(3.05)), 0.01, 1);
    rbox(g, MAT.matte, 0.2, 0.05, 0.74, place(0.99, 0.31, k.Z(2.76)), 0.018, 1);
    // warm travel stripes along the flanks
    const stripe = (y, h, color) => k.sidePatch(0.55, 5.34, (d) => Math.max(y, k.arch(k.Z(d)) + 0.05), (d) => Math.max(y + h, k.arch(k.Z(d)) + 0.05 + h * 0.4), g, color, 0.008, { nz: 90, ny: 2 });
    stripe(0.96, 0.085, M('#b4552d', 0.3, 0.3));
    stripe(0.89, 0.032, M('#d29a3c', 0.3, 0.3));
    // awning cassette on the right roof edge
    const ax = k.gsX(2.9, 2.5);
    tube(g, MAT.white, [[ax + 0.07, 2.47, k.Z(2.35)], [ax + 0.07, 2.47, k.Z(4.95)]], 0.075, 1, 12);
    for (const d of [2.35, 3.65, 4.95]) rbox(g, MAT.alu, 0.13, 0.18, 0.06, place(ax + 0.06, 2.47, k.Z(d)), 0.03, 1);
    // roof: solar panels, vent hatch and air unit
    for (const d of [2.7, 3.55]) {
      const y = 2.715;
      rbox(g, MAT.alu, 1.28, 0.035, 0.76, place(0, y, k.Z(d)), 0.012, 1);
      rbox(g, MAT.solar, 1.22, 0.012, 0.7, place(0, y + 0.02, k.Z(d)), 0.004, 1);
      for (let i = -3; i <= 3; i++) rbox(g, MAT.alu, 0.006, 0.004, 0.7, place(i * 0.175, y + 0.028, k.Z(d)), 0.001, 1);
      rbox(g, MAT.alu, 1.22, 0.004, 0.006, place(0, y + 0.028, k.Z(d)), 0.001, 1);
    }
    rbox(g, MAT.white, 0.72, 0.17, 0.9, place(0, 2.765, k.Z(4.5)), 0.08);
    for (let i = 0; i < 5; i++) rbox(g, MAT.matte, 0.4, 0.008, 0.035, place(0, 2.852, k.Z(4.3 + i * 0.09)), 0.003, 1);
    // rear ladder, doors, lamps and bicycle rack
    D.tailPillar(k, { x: 0.875, w: 0.15, y0: 0.72, y1: 1.2, wrap: 0.08 });
    k.faceLine(k.tail, [[0, 0.47], [0, 1.31]], 0.011, MAT.under, 0.004);
    for (const s of [-1, 1]) rbox(g, MAT.chrome, 0.13, 0.028, 0.025, place(0.11 * s, 1.14, k.zT + 0.06), 0.01, 1);
    D.plate(k, k.tail, 0.83);
    const lz = k.zT + 0.085;
    for (const x of [-0.74, -0.44]) tube(g, MAT.alu, [[x, 0.62, lz], [x, 2.45, lz], [x, 2.66, lz - 0.14]], 0.017, 30, 8);
    for (let i = 0; i < 7; i++) tube(g, MAT.alu, [[-0.74, 0.78 + i * 0.27, lz], [-0.44, 0.78 + i * 0.27, lz]], 0.015, 1, 6);
    for (const y of [1.25, 2.3]) for (const x of [-0.74, -0.44]) tube(g, MAT.alu, [[x, y, lz], [x, y, k.zT - 0.02]], 0.012, 1, 5);
    rbox(g, MAT.matte, 1.8, 0.14, 0.17, place(0, 0.47, k.zT + 0.04), 0.045);
    D.highBrake(k, 0.3);
    D.exhaust(k, [0.62], 0.33, { r: 0.04, sx: 1, d: 5.3 });
    // marker lamps high on the corners
    for (const s of [-1, 1]) rbox(g, MAT.redDim, 0.09, 0.04, 0.03, place(0.64 * s, 2.48, k.zT + 0.0), 0.012, 1);
  },
};

/* ---------- sixteen-seat minibus ---------- */
export const minibus = {
  L: 5.93, W: 2.1, H: 2.62,
  r: 0.37, rim: 0.232, tyreW: 0.232, trackX: 0.88, axles: [1.1, 4.86], archR: 0.446,
  nose: 0.1, tail: 5.87,
  sill: [[0.1, 0.46], [0.5, 0.355], [1.7, 0.33], [5.0, 0.33], [5.87, 0.42]],
  top: [[0.1, 0.99], [0.45, 1.14], [0.92, 1.22], [1.4, 1.27], [5.87, 1.3]],
  hood: [[0.1, 0.985], [0.5, 1.155], [0.92, 1.23], [5.87, 1.3]],
  width: [[0.1, 0.875], [0.45, 1.0], [1.1, 1.026], [3.0, 1.032], [5.4, 1.032], [5.87, 1.0]],
  ti: 0.035, creaseIn: 0.008, sillIn: 0.04, shoulderDrop: 0.05, maxAt: 0.62,
  cab: {
    cuts: [[0.92, 1.6], [1.06, 1.74], [1.88, 1.98], [2.02, 2.1], [2.95, 2.96], [3.05, 3.06], [3.98, 3.99], [4.08, 4.09], [5.01, 5.02], [5.11, 5.12], [5.66, 5.64], [5.86, 5.83]],
    segs: ['A', { t: 'w', y: [1.33, 2.12] }, 'B', { t: 'w', y: [1.5, 2.17] }, 'B', { t: 'w', y: [1.5, 2.17] }, 'B', { t: 'w', y: [1.5, 2.17] }, 'B', { t: 'w', y: [1.5, 2.17] }, 'C'],
    roof: [[1.6, 2.24], [2.05, 2.47], [2.7, 2.53], [5.3, 2.52], [5.83, 2.48]],
    tumble: 0.095, ledge: 0.02, rr: 0.14, crown: 0.055, bowCowl: 0.22, bowF: 0.13, bowR: 0.035, bowRB: 0.025,
    rear: { aw: 0.8, s0: 0.2, s1: 0.68 },
    front: { s1: 0.9 },
    round: 0.09,
  },
  frontFace: { depth: [[0.46, 0.008], [0.58, 0.068], [0.76, 0.108], [0.92, 0.096], [0.99, 0.044], [1.03, 0.027]], rc: 0.25 },
  rearFace: { depth: [[0.42, 0.01], [0.55, 0.05], [1.2, 0.055], [1.32, 0.008]], rc: 0.12 },
  cowlView: true,
  wheel: 'caps',
  interior: { driverZ: 1.78, rows: [[2.62, null, 3, [0], 0.46], [3.45, null, 3, [1, 2], 0.46], [4.3, null, 3, [0], 0.46], [5.2, null, 3, [], 0.46]], floorTo: 5.7, seed: 8, seat: '#33425c', hipY: 1.06, floorY: 0.72, passenger: true },
  dress(k) {
    const g = k.out.trim;
    D.headSwept(k, { x0: 0.46, x1: 0.8, y: 0.84, h0: 0.09, h1: 0.12, rise: 0.05, wrap: 0.24, lenses: 2 });
    D.grille(k, { y0: 0.73, y1: 0.93, w0: 0.3, w1: 0.4, style: 'bars', slats: 3, bar: MAT.alu });
    D.intake(k, { y0: 0.5, y1: 0.62, w: 0.52, lines: 3 });
    D.cladding(k, { ranges: [[1.57, 4.39], [5.33, 5.85]], h: 0.16, front: 0.17, rear: 0.17 });
    D.foglamps(k, { x: 0.7, y: 0.57, w: 0.11, h: 0.055 });
    D.plate(k, k.nose, 0.665);
    D.emblem(k, k.nose, 0.985);
    D.hoodLines(k, { d0: 0.16, d1: 0.72, a0: 0.72, a1: 0.9 });
    D.doors(k, [[1.04, 2.0]], { bottom: 0.5 });
    D.handles(k, [1.84], { style: 'black', y: 1.16 });
    // sliding door on the right with its track
    D.doors(k, [[2.08, 3.02]], { bottom: 0.46, only: 1 });
    k.sideLine([[3.02, 1.2], [4.3, 1.2]], 0.028, MAT.gloss, 0.006, { only: 1 });
    rbox(g, MAT.matte, 0.03, 0.035, 0.18, place(k.sideX(k.Z(2.24), 1.14) + 0.025, 1.14, k.Z(2.24)), 0.012, 1);
    D.mirrors(k, { reach: 0.2, size: [0.095, 0.17, 0.07], paint: false, tall: true, d: 1.1, y: 1.52 });
    D.fuelFlap(k, 2.3, 0.9, -1);
    k.sidePatch(0.56, 5.85, (d) => Math.max(1.02, k.arch(k.Z(d)) + 0.06), (d) => 1.075, g, MAT.alu, 0.007, { nz: 90, ny: 2 });
    D.tailPillar(k, { x: 0.885, w: 0.15, y0: 0.74, y1: 1.24, wrap: 0.08 });
    k.faceLine(k.tail, [[0, 0.5], [0, 1.3]], 0.011, MAT.under, 0.004);
    for (const s of [-1, 1]) rbox(g, MAT.matte, 0.14, 0.035, 0.028, place(0.12 * s, 1.08, k.zT + 0.065), 0.012, 1);
    D.plate(k, k.tail, 0.87);
    D.emblem(k, k.tail, 1.2);
    rbox(g, MAT.matte, 1.86, 0.15, 0.18, place(0, 0.5, k.zT + 0.04), 0.05);
    D.exhaust(k, [-0.6], 0.34, { r: 0.04, sx: 1, d: 5.82 });
    D.highBrake(k, 0.34);
    // roof air unit and vent
    rbox(g, MAT.white, 0.95, 0.15, 1.35, place(0, 2.63, k.Z(3.9)), 0.07);
    for (let i = 0; i < 8; i++) rbox(g, MAT.matte, 0.62, 0.008, 0.045, place(0, 2.708, k.Z(3.55 + i * 0.1)), 0.003, 1);
    rbox(g, MAT.gloss, 0.5, 0.05, 0.5, place(0, 2.6, k.Z(2.5)), 0.022, 1);
    for (const s of [-1, 1]) rbox(g, MAT.amber, 0.08, 0.035, 0.028, place(0.6 * s, 2.34, k.Z(1.83)), 0.01, 1);
  },
};

/* ---------- kei tall wagon ---------- */
export const kei = {
  L: 3.395, W: 1.475, H: 1.8,
  r: 0.285, rim: 0.182, tyreW: 0.16, trackX: 0.645, axles: [0.52, 3.04], archR: 0.338,
  nose: 0.075, tail: 3.34,
  sill: [[0.075, 0.34], [0.35, 0.255], [0.9, 0.215], [2.6, 0.215], [3.34, 0.34]],
  top: [[0.075, 0.775], [0.3, 0.9], [0.55, 0.96], [0.84, 1.0], [2.0, 1.03], [3.34, 1.07]],
  hood: [[0.075, 0.775], [0.3, 0.91], [0.84, 1.015], [3.34, 1.075]],
  width: [[0.075, 0.662], [0.3, 0.722], [0.52, 0.737], [3.04, 0.737], [3.34, 0.712]],
  ti: 0.035, creaseIn: 0.006, sillIn: 0.03, shoulderDrop: 0.045, maxAt: 0.6, creaseH: 0.13,
  cab: {
    cuts: [[0.82, 1.24], [0.91, 1.33], [1.74, 1.79], [1.84, 1.88], [2.54, 2.55], [2.62, 2.63], [3.12, 3.09], [3.3, 3.22]],
    segs: ['A', 'w', 'B', 'w', 'B', 'w', 'C'],
    roof: [[1.24, 1.715], [1.65, 1.782], [3.0, 1.785], [3.22, 1.75]],
    tumble: 0.07, ledge: 0.018, rr: 0.11, crown: 0.035, bowCowl: 0.13, bowF: 0.07, bowR: 0.025, bowRB: 0.02,
    rear: { aw: 0.78, s0: 0.1, s1: 0.82 },
    lo: 0.04, hi: 0.81, round: 0.09,
  },
  roofAccent: true,
  accent: '#efece2',
  frontFace: { depth: [[0.34, 0.008], [0.43, 0.048], [0.58, 0.068], [0.72, 0.06], [0.78, 0.028], [0.81, 0.022]], rc: 0.3 },
  rearFace: { depth: [[0.34, 0.01], [0.45, 0.04], [0.95, 0.045], [1.08, 0.008]], rc: 0.14 },
  cowlView: true,
  wheel: 'caps',
  interior: { driverZ: 1.6, rows: [[2.38, null, 2]], floorTo: 3.2, seed: 9, seat: '#6b5a48' },
  dress(k) {
    const g = k.out.trim;
    // upright lamp units with stacked light bars
    D.sym((s) => {
      const r = (x, m) => Math.min(1, Math.sqrt(Math.max(0, 1 - ((x - 0.465) / 0.125) ** 6)) + m);
      const lamp = (x0, x1, y0, y1, mat, off) => k.facePatch(k.nose, x0 * s, x1 * s, (x) => 0.66 - y0 * r(Math.abs(x), 0.05), (x) => 0.66 + y1 * r(Math.abs(x), 0.05), k.out.trim, mat, off, 14, 5);
      lamp(0.34, 0.59, 0.082, 0.082, MAT.chrome, 0.006);
      lamp(0.351, 0.579, 0.072, 0.072, MAT.housing, 0.01);
      for (const [y, mat] of [[0.695, MAT.lowBeam], [0.66, MAT.lowBeam]]) {
        k.faceLine(k.nose, [[0.385 * s, y], [0.515 * s, y]], 0.02, mat, 0.015);
        k.faceLine(k.nose, [[0.385 * s, y - 0.014], [0.515 * s, y - 0.014]], 0.005, MAT.chrome, 0.016);
      }
      k.faceLine(k.nose, [[0.385 * s, 0.62], [0.52 * s, 0.62]], 0.017, MAT.amber, 0.015);
      k.faceLine(k.nose, [[0.536 * s, 0.608], [0.553 * s, 0.635], [0.553 * s, 0.695], [0.536 * s, 0.718]], 0.014, MAT.drl, 0.016);
      k.facePatch(k.nose, 0.346 * s, 0.584 * s, (x) => 0.66 - 0.076 * r(Math.abs(x), 0.05), (x) => 0.66 + 0.076 * r(Math.abs(x), 0.05), k.out.glass, D.LENS, 0.026, 14, 5);
    });
    D.grille(k, { y0: 0.615, y1: 0.705, w0: 0.22, w1: 0.24, style: 'slats', slats: 2, bar: MAT.chrome });
    D.intake(k, { y0: 0.38, y1: 0.46, w: 0.34, lines: 1 });
    D.cladding(k, { ranges: [[0.91, 2.65]], h: 0.09, rear: 0.1 });
    D.plate(k, k.nose, 0.525, 0.33, 0.13);
    D.emblem(k, k.nose, 0.755);
    D.hoodLines(k, { d0: 0.12, d1: 0.68, a0: 0.72, a1: 0.9 });
    D.doors(k, [[0.9, 1.84], [1.87, 2.62]], { bottom: 0.33 });
    D.handles(k, [1.66, 1.99], { style: 'chrome', y: 0.9 });
    // sliding-door track
    k.sideLine([[2.6, 0.93], [3.2, 0.93]], 0.022, MAT.gloss, 0.005);
    D.mirrors(k, { reach: 0.13, size: [0.078, 0.082, 0.058], d: 0.97, y: 1.12 });
    D.fuelFlap(k, 2.82, 0.78, -1);
    k.sideLine([[0.9, 0.86], [2.58, 0.89]], 0.012, MAT.chrome, 0.006);
    D.tailPillar(k, { x: 0.605, w: 0.12, y0: 0.62, y1: 1.03, wrap: 0.06 });
    k.faceLine(k.tail, [[-0.47, 1.05], [-0.47, 0.5], [-0.4, 0.46], [0.4, 0.46], [0.47, 0.5], [0.47, 1.05]], 0.009, MAT.under, 0.004);
    D.plate(k, k.tail, 0.74, 0.33, 0.13);
    D.emblem(k, k.tail, 0.92);
    rbox(g, MAT.gloss, 0.18, 0.035, 0.02, place(0, 0.99, k.zT + 0.055), 0.012, 1);
    D.exhaust(k, [-0.42], 0.3, { r: 0.028, sx: 1, d: 3.31 });
    D.highBrake(k, 0.18);
    D.rearWiper(k);
    D.roofRails(k, 1.55, 3.0, { h: 0.055, mat: MAT.gloss });
    g.add(new THREE.CylinderGeometry(0.004, 0.006, 0.34, 6), MAT.gloss, place(-0.5, 1.9, k.Z(3.0), 0.55, 0, 0));
  },
};

/* ---------- electric crossover ---------- */
export const electric = {
  L: 4.72, W: 1.93, H: 1.63,
  r: 0.372, rim: 0.282, tyreW: 0.255, trackX: 0.822, axles: [0.9, 3.82], archR: 0.442,
  nose: 0.14, tail: 4.58,
  sill: [[0.14, 0.33], [0.55, 0.235], [1.4, 0.22], [3.3, 0.22], [4.2, 0.35], [4.58, 0.45]],
  top: [[0.14, 0.745], [0.4, 0.865], [0.9, 0.975], [1.25, 1.04], [2.4, 1.09], [3.6, 1.15], [4.2, 1.185], [4.58, 1.165]],
  hood: [[0.14, 0.735], [0.45, 0.85], [0.85, 0.945], [1.25, 1.025], [4.2, 1.19], [4.58, 1.17]],
  width: [[0.14, 0.82], [0.45, 0.92], [0.9, 0.946], [2.4, 0.936], [3.82, 0.956], [4.3, 0.93], [4.58, 0.862]],
  cab: {
    cuts: [[1.2, 2.1], [1.3, 2.18], [2.5, 2.55], [2.59, 2.63], [3.38, 3.34], [3.45, 3.4], [3.9, 3.55], [4.4, 3.84]],
    segs: ['A', 'w', 'B', 'w', 'B', 'w', 'C'],
    roof: [[2.1, 1.58], [2.65, 1.632], [3.2, 1.62], [3.84, 1.535]],
    tumble: 0.21, rr: 0.085, crown: 0.045, bowCowl: 0.24, bowF: 0.12, bowR: 0.1, bowRB: 0.05,
    rear: { aw: 0.8, s0: 0.1, s1: 0.88 },
    lo: 0.035, hi: 0.8,
  },
  roofAccent: true,
  accent: '#0b0c0f',
  frontFace: { depth: [[0.33, 0.016], [0.43, 0.08], [0.56, 0.112], [0.67, 0.096], [0.73, 0.048], [0.75, 0.032]], rc: 0.34 },
  rearFace: { depth: [[0.45, 0.02], [0.58, 0.1], [0.82, 0.125], [1.03, 0.095], [1.12, 0.045], [1.18, 0.008]], rc: 0.24 },
  paintSill: true,
  wheel: 'aero',
  interior: { driverZ: 2.12, rows: [[3.12, null, 2]], shelf: [3.6, 4.35], floorTo: 4.3, seed: 10, seat: '#cfc8bc' },
  dress(k) {
    const g = k.out.trim, f = k.nose;
    // closed nose with a light blade
    const xs = linspace(-0.69, 0.69, 30);
    k.faceLine(f, xs.map((x) => [x, 0.7 - 0.01 * (x / 0.69) ** 2]), 0.035, MAT.gloss, 0.006);
    k.faceLine(f, xs.map((x) => [x, 0.702 - 0.01 * (x / 0.69) ** 2]), 0.011, MAT.drl, 0.011);
    // slim lamp modules low in the corners
    D.sym((s) => {
      const lift = (x) => (Math.abs(x) - 0.45) * 0.08;
      k.facePatch(f, 0.45 * s, 0.745 * s, (x) => 0.557 + lift(x) * 1.4, (x) => 0.615 + lift(x), g, MAT.gloss, 0.006, 14, 3);
      k.facePatch(f, 0.47 * s, 0.73 * s, (x) => 0.566 + lift(x) * 1.4, (x) => 0.606 + lift(x), g, MAT.housing, 0.009, 14, 3);
      for (let i = 0; i < 4; i++) {
        const x = 0.5 + i * 0.058;
        k.facePatch(f, x * s, (x + 0.04) * s, (v) => 0.573 + lift(v) * 1.2, (v) => 0.598 + lift(v) * 1.1, g, i < 3 ? MAT.lowBeam : MAT.amber, 0.012, 3, 2);
      }
      k.faceLine(f, [[0.47 * s, 0.555], [0.6 * s, 0.566], [0.735 * s, 0.586]], 0.007, MAT.chrome, 0.012);
    });
    D.intake(k, { y0: 0.36, y1: 0.44, w: 0.55, lines: 1 });
    D.cladding(k, { ranges: [[1.35, 3.37], [4.27, 4.56]], h: 0.15, front: 0.05, rear: 0.18 });
    D.plate(k, f, 0.51);
    D.emblem(k, f, 0.755);
    D.hoodLines(k, { d0: 0.2, d1: 0.96, a0: 0.74, a1: 0.93 });
    D.doors(k, [[1.34, 2.6], [2.62, 3.46]], { bottom: 0.4 });
    D.handles(k, [2.38, 3.2], { style: 'flush' });
    k.archTrim(MAT.gloss, 0.045, 0.01);
    D.mirrors(k, { reach: 0.19, size: [0.1, 0.055, 0.07], d: 1.5 });
    D.fuelFlap(k, 4.16, 0.95, -1);
    D.tailBar(k, { y: 1.02, h: 0.07, x1: 0.76, wrap: 0.3 });
    D.plate(k, k.tail, 0.78);
    D.emblem(k, k.tail, 1.11);
    k.faceLine(k.tail, [[-0.6, 0.52], [0.6, 0.52]], 0.022, MAT.alu, 0.012);
    D.sym((s) => k.faceDisc(k.tail, 0.66 * s, 0.66, 0.02, 0.07, g, MAT.redLens, 0.01, 0.006));
    D.spoiler(k, { len: 0.22, width: 0.83, drop: 0.035 });
    D.highBrake(k, 0.22);
    D.fin(k, 3.35);
  },
};

/* ---------- stretched limousine ---------- */
export const limousine = {
  L: 6.62, W: 1.92, H: 1.52,
  r: 0.352, rim: 0.245, tyreW: 0.235, trackX: 0.82, axles: [0.98, 5.5], archR: 0.418,
  nose: 0.12, tail: 6.47,
  sill: [[0.12, 0.31], [0.6, 0.225], [1.5, 0.2], [5.0, 0.2], [6.1, 0.32], [6.47, 0.43]],
  top: [[0.12, 0.765], [0.5, 0.865], [0.98, 0.93], [1.45, 0.985], [2.5, 1.01], [5.5, 1.05], [5.95, 1.09], [6.47, 1.06]],
  hood: [[0.12, 0.77], [0.5, 0.87], [1.45, 0.975], [5.85, 1.095], [6.47, 1.08]],
  width: [[0.12, 0.84], [0.45, 0.93], [0.98, 0.956], [3.0, 0.954], [5.5, 0.956], [6.1, 0.935], [6.47, 0.87]],
  cab: {
    cuts: [[1.45, 2.22], [1.57, 2.32], [2.55, 2.6], [2.68, 2.72], [3.42, 3.42], [3.56, 3.56], [4.76, 4.76], [4.9, 4.89], [5.5, 5.22], [5.87, 5.4]],
    segs: ['A', 'w', 'B', 'w', 'B', 'W', 'B', 'W', 'C'],
    roof: [[2.22, 1.458], [2.75, 1.505], [4.8, 1.505], [5.4, 1.435]],
    tumble: 0.19, rr: 0.075, crown: 0.042, chrome: true, frame: 0.028,
    rear: { privacy: true, aw: 0.8 },
  },
  frontFace: { depth: [[0.31, 0.016], [0.4, 0.068], [0.53, 0.092], [0.68, 0.088], [0.75, 0.048], [0.78, 0.032]], rc: 0.24 },
  rearFace: { depth: [[0.43, 0.02], [0.55, 0.105], [0.77, 0.13], [0.94, 0.11], [1.03, 0.06], [1.08, 0.015]], rc: 0.22 },
  paintSill: true,
  wheel: 'chrome',
  interior: { driverZ: 2.38, rows: [[3.75, null, 2], [5.12, null, 2, [1]]], shelf: [5.45, 5.85], floorTo: 5.8, seed: 11, seat: '#d8cdb8' },
  dress(k) {
    const g = k.out.trim;
    D.headSwept(k, { x0: 0.38, x1: 0.73, y: 0.655, h0: 0.075, h1: 0.095, rise: 0.02, wrap: 0.25, lenses: 2, drl: 'top' });
    // tall upright grille with fine chrome vanes
    D.grille(k, { y0: 0.47, y1: 0.73, w0: 0.22, w1: 0.28, style: 'none', frame: MAT.chrome });
    for (let x = -0.19; x <= 0.191; x += 0.038) k.faceLine(k.nose, [[x * 0.93, 0.49], [x * 1.08, 0.715]], 0.012, MAT.chrome, 0.014);
    D.intake(k, { y0: 0.33, y1: 0.42, w: 0.56, lines: 1, chrome: true });
    D.foglamps(k, { x: 0.64, y: 0.43, w: 0.14, h: 0.035 });
    D.plate(k, { at: (x, y) => k.nose.at(x, y) - 0.012, dir: -1 }, 0.455);
    D.emblem(k, k.nose, 0.752);
    k.topLine([[0.18, 0], [1.18, 0]], 0.014, MAT.chrome, 0.005);
    D.hoodLines(k, { d0: 0.18, d1: 1.18, a0: 0.74, a1: 0.93 });
    D.doors(k, [[1.56, 2.68], [4.0, 5.2]]);
    D.handles(k, [2.46, 4.2], { style: 'chrome' });
    D.mirrors(k);
    D.fuelFlap(k, 6.0, 0.9);
    k.sideLine([[1.42, 0.33], [5.06, 0.33]], 0.036, MAT.chrome, 0.007);
    D.cladding(k, { ranges: [[1.41, 5.07]], h: 0.07, front: 0.035, rear: 0.13 });
    D.tailPillar(k, { x: 0.7, w: 0.15, y0: 0.79, y1: 1.02, wrap: 0.14, amber: false });
    D.plate(k, k.tail, 0.78);
    k.faceLine(k.tail, [[-0.61, 0.9], [0.61, 0.9]], 0.032, MAT.chrome, 0.012);
    k.faceLine(k.tail, [[-0.66, 0.64], [0.66, 0.64]], 0.028, MAT.chrome, 0.012);
    D.emblem(k, k.tail, 0.98);
    D.exhaust(k, [0.52, -0.52], 0.4, { r: 0.04, sx: 1.6, d: 6.48 });
    k.topLine([[5.9, 0.8], [6.46, 0.82]], 0.008, MAT.under, 0.0025);
    D.highBrake(k, 0.3);
    D.fin(k, 5.15);
  },
};
