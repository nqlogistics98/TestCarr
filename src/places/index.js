// Every destination pack of the game. Regenerate with: node src/places/gen-index.mjs
import { PLACES as p0 } from './example.js';

export const PLACES = [...p0];

const seen = new Set();
for (const p of PLACES) {
  if (seen.has(p.id)) console.error(`duplicate place id ${p.id}`);
  seen.add(p.id);
}
