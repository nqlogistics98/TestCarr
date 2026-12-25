// Every destination pack of the game. Regenerate with: node src/places/gen-index.mjs
import { PLACES as p0 } from './africa-oceania.js';
import { PLACES as p1 } from './americas.js';
import { PLACES as p2 } from './asia.js';
import { PLACES as p3 } from './europe-north.js';
import { PLACES as p4 } from './europe-south.js';
import { PLACES as p5 } from './example.js';
import { PLACES as p6 } from './southasia-mideast.js';
import { PLACES as p7 } from './vietnam.js';

export const PLACES = [...p0, ...p1, ...p2, ...p3, ...p4, ...p5, ...p6, ...p7];

const seen = new Set();
for (const p of PLACES) {
  if (seen.has(p.id)) console.error(`duplicate place id ${p.id}`);
  seen.add(p.id);
}
