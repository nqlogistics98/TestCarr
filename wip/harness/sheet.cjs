// usage: node sheet.cjs <beforeDir> <afterDir> <out.jpg> name:label ...
const sharp = require('/home/user/TestCarr/node_modules/sharp');
(async () => {
  const [b, a, out, ...rows] = process.argv.slice(2);
  const W = 800, H = 450, BAR = 34, parts = [];
  const bar = (text, color) => Buffer.from(`<svg width="${W}" height="${BAR}"><rect width="100%" height="100%" fill="${color}"/><text x="12" y="24" font-family="DejaVu Sans" font-size="20" fill="#fff">${text}</text></svg>`);
  for (let i = 0; i < rows.length; i++) {
    const [name, label] = rows[i].split(':');
    const top = i * (H + BAR);
    for (const [j, dir, tag, color] of [[0, b, 'TRƯỚC', '#6b2b2b'], [1, a, 'SAU', '#1f5c36']]) {
      const left = j * (W + 8);
      parts.push({ input: bar(`${tag} · ${label}`, color), left, top });
      parts.push({ input: await sharp(`${dir}/${name}.png`).resize(W, H).toBuffer(), left, top: top + BAR });
    }
  }
  await sharp({ create: { width: W * 2 + 8, height: rows.length * (H + BAR), channels: 3, background: '#111' } }).composite(parts).jpeg({ quality: 88 }).toFile(out);
})();
