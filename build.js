import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const out = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true,
  format: 'iife', write: false, legalComments: 'inline',
  loader: { '.jpg': 'dataurl', '.webp': 'dataurl', '.hdr': 'binary', '.glb': 'binary', '.css': 'text' }
});
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync('src/index.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
const outFile = process.env.OUT || 'index.html';
writeFileSync(outFile, html);
console.log(`${outFile}: ${(html.length / 1024).toFixed(0)} KB`);
