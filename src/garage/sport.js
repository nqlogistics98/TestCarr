// Sports, GT, muscle, open-top, classic and rally cars. Everything is original design work and
// is only built the first time a car is chosen.
import { vehicle } from './sport-assemble.js';
import { coupe } from './sport-coupe.js';
import { supercar, spider, electric } from './sport-exotic.js';
import { tourer, muscle } from './sport-gt.js';
import { roadster, cabriolet } from './sport-open.js';
import { classicRoadster, vintage, fifties, tiny } from './sport-classic.js';
import { rally } from './sport-rally.js';

export const VEHICLES = [
  coupe, supercar, electric, tourer, muscle, rally,
  roadster, cabriolet, spider,
  classicRoadster, fifties, vintage, tiny,
].map(vehicle);
