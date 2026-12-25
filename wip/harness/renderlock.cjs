// At most SLOTS headless browsers at once on this 4-core machine. await require(this)() before chromium.launch().
const fs = require('fs');
const DIR = __dirname + '/render-slots';
const SLOTS = 3;
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
module.exports = async function acquire() {
  fs.mkdirSync(DIR, { recursive: true });
  let told = false;
  for (;;) {
    for (let i = 0; i < SLOTS; i++) {
      const f = `${DIR}/slot${i}`;
      try {
        fs.writeFileSync(f, String(process.pid), { flag: 'wx' });
        const release = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch {} };
        process.on('exit', release);
        for (const sig of ['SIGINT', 'SIGTERM']) process.once(sig, () => { release(); process.exit(1); });
        return release;
      } catch {
        try { const pid = +fs.readFileSync(f, 'utf8'); if (pid && !alive(pid)) fs.unlinkSync(f); } catch {}
      }
    }
    if (!told) { console.log('waiting for a render slot...'); told = true; }
    await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1000));
  }
};
