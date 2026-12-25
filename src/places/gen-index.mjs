// Writes index.js from the pack files in this folder:  node src/places/gen-index.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const NOT_PACKS = new Set(['index.js', 'engine.js', 'kit.js', 'terrain.js', 'host.js']);
const packs = readdirSync(dir).filter((f) => f.endsWith('.js') && !NOT_PACKS.has(f) && /export const PLACES\b/.test(readFileSync(join(dir, f), 'utf8'))).sort();
const text = `// Every destination pack of the game. Regenerate with: node src/places/gen-index.mjs
${packs.map((f, i) => `import { PLACES as p${i} } from './${f}';`).join('\n')}

export const PLACES = [${packs.map((_, i) => `...p${i}`).join(', ')}];

const seen = new Set();
for (const p of PLACES) {
  if (seen.has(p.id)) console.error(\`duplicate place id \${p.id}\`);
  seen.add(p.id);
}
`;
writeFileSync(join(dir, 'index.js'), text);
console.log(`index.js: ${packs.join(', ') || 'no packs'}`);
