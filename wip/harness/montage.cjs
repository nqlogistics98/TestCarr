// usage: node montage.cjs <out.jpg> <img> [img ...]  - one labelled 2-column contact sheet, to review many shots in one image
const path = require('path');
const sharp = require(path.join(__dirname, '../../node_modules/sharp'));
(async () => {
  const [out, ...files] = process.argv.slice(2);
  const W = 640, H = 360, BAR = 20, parts = [];
  for (const [i, f] of files.entries()) {
    const left = (i % 2) * (W + 6), top = Math.floor(i / 2) * (H + BAR);
    const label = path.basename(path.dirname(f)) + '/' + path.basename(f);
    parts.push({ input: Buffer.from(`<svg width="${W}" height="${BAR}"><text x="4" y="15" font-family="DejaVu Sans" font-size="14" fill="#fff">${label}</text></svg>`), left, top });
    parts.push({ input: await sharp(f).resize(W, H, { fit: 'contain', background: '#000' }).toBuffer(), left, top: top + BAR });
  }
  const rows = Math.ceil(files.length / 2);
  await sharp({ create: { width: W * 2 + 6, height: rows * (H + BAR), channels: 3, background: '#111' } }).composite(parts).jpeg({ quality: 82 }).toFile(out);
  console.log('wrote', out);
})();
