// usage: node shot.cjs <game.html> <outDir> '<[["name","map=usa&scene=0&time=0&cam=1&s=400&wx=rain"], ...]>' [waitMs] [width] [height]
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [html, dir, list, wait = '6000', width = '960', height = '540'] = process.argv.slice(2);
  require('fs').mkdirSync(dir, { recursive: true });
  const errs = new Set();
  const release = await require('./renderlock.cjs')();
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: +width, height: +height } });
  p.setDefaultTimeout(180000);
  p.on('pageerror', (e) => errs.add(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.add(m.text().slice(0, 600)); });
  for (const [name, qs] of JSON.parse(list)) {
    await p.goto('file://' + path.resolve(html) + '?' + qs);
    await p.click('#go');
    await p.waitForTimeout(+wait);
    await p.screenshot({ path: `${dir}/${name}.png` });
    console.log('shot', name);
  }
  console.log(errs.size ? 'ERRORS:\n' + [...errs].join('\n') : 'no errors');
  await b.close();
  release();
})().catch((e) => { console.error(e.message); process.exit(1); });
