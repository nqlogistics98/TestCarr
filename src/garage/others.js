// Player vehicles, set "others": motorbikes, pedal vehicles, three-wheelers and big vehicles.
// Every model is original and built the first time somebody picks it.
import { assemble } from './others-common.js';
import { BIKES } from './others-bikes.js';
import { ROAD_BIKES } from './others-road.js';
import { PEDALS } from './others-pedal.js';
import { THREE_WHEELERS } from './others-three.js';
import { BUSES } from './others-bus.js';
import { TRUCKS } from './others-trucks.js';

const vehicle = (def, info) => ({
  id: def.id,
  ...info,
  make: (color, opts) => assemble(def, color ?? info.colors[0], opts),
});

export const VEHICLES = [
  vehicle(BIKES.sport, {
    chase: [6.5, 2.4], // suggested follow camera: metres behind, metres above the road
    name: 'Mô tô thể thao', category: 'Mô tô', colors: ['#c3121c', '#1442a8', '#e8e8e4', '#e6b800', '#141418', '#0f7a46'],
    length: 2.05, sound: 'sport', speed: 90,
  }),
  vehicle(ROAD_BIKES.cruiser, {
    chase: [6.8, 2.4], // suggested follow camera: metres behind, metres above the road
    name: 'Mô tô cruiser', category: 'Mô tô', colors: ['#141417', '#5a0d12', '#0f2a4a', '#d9d2bd', '#2f3b2a'],
    length: 2.4, sound: 'engine', speed: 75,
  }),
  vehicle(ROAD_BIKES.touring, {
    chase: [6.8, 2.5], // suggested follow camera: metres behind, metres above the road
    name: 'Mô tô đường trường', category: 'Mô tô', colors: ['#1d3f73', '#6e1018', '#c9ccd1', '#16171a', '#8a6a3a'],
    length: 2.45, sound: 'engine', speed: 85,
  }),
  vehicle(ROAD_BIKES.classic, {
    chase: [6.4, 2.4], // suggested follow camera: metres behind, metres above the road
    name: 'Mô tô cổ điển', category: 'Mô tô', colors: ['#1f4a33', '#161618', '#7a1a14', '#c7bfa6', '#1b3a63'],
    length: 2.15, sound: 'engine', speed: 65,
  }),
  vehicle(ROAD_BIKES.scooter, {
    chase: [6, 2.3], // suggested follow camera: metres behind, metres above the road
    name: 'Xe tay ga', category: 'Xe máy', colors: ['#8fc7b8', '#e8e0cc', '#a3121c', '#7fa8d6', '#1a1b1f', '#d6a23a'],
    length: 1.85, sound: 'engine', speed: 40,
  }),
  vehicle(PEDALS.bicycle, {
    chase: [5.6, 2.3], // suggested follow camera: metres behind, metres above the road
    name: 'Xe đạp', category: 'Xe đạp & xe thô sơ', colors: ['#2f6f6a', '#b4232a', '#e6dcc3', '#1c2f55', '#17181a', '#d9a02e'],
    length: 1.75, sound: 'bike', speed: 18,
  }),
  vehicle(PEDALS.cyclo, {
    chase: [7, 2.7], // suggested follow camera: metres behind, metres above the road
    name: 'Xích lô', category: 'Xe đạp & xe thô sơ', colors: ['#7a1216', '#14402c', '#1b2c57', '#b8862b', '#121214'],
    length: 2.65, sound: 'bike', speed: 12,
  }),
  vehicle(THREE_WHEELERS.tuktuk, {
    chase: [8, 3], // suggested follow camera: metres behind, metres above the road
    name: 'Xe tuk-tuk', category: 'Xe ba bánh', colors: ['#1f4fa8', '#b3161d', '#177a4a', '#d9a514', '#7a2b8c'],
    length: 2.85, sound: 'engine', speed: 38,
  }),
  vehicle(BUSES.coach, {
    chase: [19, 5.4], // suggested follow camera: metres behind, metres above the road
    name: 'Xe khách du lịch', category: 'Xe lớn', colors: ['#1d4f8f', '#a5121b', '#0f6b63', '#e7e4da', '#1c1d21', '#c97a16'],
    length: 12, sound: 'engine', speed: 80,
  }),
  vehicle(BUSES.doubledeck, {
    chase: [18, 6], // suggested follow camera: metres behind, metres above the road
    name: 'Xe buýt hai tầng', category: 'Xe lớn', colors: ['#b0101a', '#16508a', '#1f6b3f', '#d9a416', '#e6e2d6'],
    length: 10.9, sound: 'engine', speed: 40,
  }),
  vehicle(TRUCKS.truck, {
    chase: [16, 5.2], // suggested follow camera: metres behind, metres above the road
    name: 'Xe tải đường dài', category: 'Xe lớn', colors: ['#c0281f', '#1c4e96', '#e8e6df', '#14663f', '#e0a11b', '#26272c'],
    length: 8.8, sound: 'engine', speed: 70,
  }),
  vehicle(TRUCKS.jeep, {
    chase: [9, 3], // suggested follow camera: metres behind, metres above the road
    name: 'Xe địa hình mui trần', category: 'Xe địa hình', colors: ['#5b6b3a', '#c2a676', '#a8201c', '#1c5f7a', '#17181b', '#e3e0d6'],
    length: 4.1, sound: 'engine', speed: 60,
  }),
];
