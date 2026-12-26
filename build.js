import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

// MIT requires the copyright and permission notices to travel with every copy, and minifying strips them from
// the libraries: they go back in as one banner at the head of the bundle (the full list is in CREDITS.md)
const notices = `/*!
 * Third-party software and assets in this file:
 *
 * three.js, Copyright (c) 2010-2026 three.js authors (MIT)
 * meshoptimizer decoder, Copyright (C) 2016-2026 Arseny Kapoulkine (MIT)
 * Microsoft Rocketbox avatars and motions, Copyright (c) 2020 Microsoft Corporation (MIT)
 *
 * MIT License
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
 * documentation files (the "Software"), to deal in the Software without restriction, including without limitation
 * the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software,
 * and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all copies or substantial portions
 * of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED
 * TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL
 * THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF
 * CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER
 * DEALINGS IN THE SOFTWARE.
 *
 * "Car Concept", (c) 2024 Darmstadt Graphics Group GmbH (Eric Chadwick), CC BY 4.0, modified:
 *   https://creativecommons.org/licenses/by/4.0/
 * Earth imagery: Blue Marble Next Generation, NASA Earth Observatory (Reto Stoeckli).
 * Surfaces, skies and scanned models: Poly Haven and ambientCG (CC0 1.0).
 */`;

const out = await build({
  banner: { js: notices },
  entryPoints: ['src/main.js'], bundle: true, minify: !process.env.DEBUG,
  format: 'iife', write: false, legalComments: 'inline',
  loader: { '.jpg': 'dataurl', '.webp': 'dataurl', '.hdr': 'binary', '.glb': 'binary', '.css': 'text' }
});
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync('src/index.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
const outFile = process.env.OUT || 'index.html';
writeFileSync(outFile, html);
console.log(`${outFile}: ${(html.length / 1024).toFixed(0)} KB`);
