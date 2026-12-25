// Every destination pack of the game. Regenerate with: node src/places/gen-index.mjs
import { PLACES as p0 } from './asia.js';
import { PLACES as p1 } from './example.js';
import { PLACES as p2 } from './vietnam.js';

export const PLACES = [...p0, ...p1, ...p2];

const seen = new Set();
for (const p of PLACES) {
  if (seen.has(p.id)) console.error(`duplicate place id ${p.id}`);
  seen.add(p.id);
}
