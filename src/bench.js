// "Đo độ mượt": drives a few heavy places in the Đẹp mode on the player's own machine and writes a
// short report they can copy. Nothing is stored or sent anywhere; the player decides what to do with it.

const SPOTS = [
  ['usa-miami', 1200, 'Miami'],
  ['cz-prague', 1500, 'Praha'],
  ['cn-shanghai', 2600, 'Thượng Hải'],
  ['tz-serengeti', 2000, 'Serengeti'],
  ['vn-dalat', 1500, 'Đà Lạt'],
  ['gr-santorini', 2400, 'Santorini'],
];
const WARM = 3000, MEASURE = 8000;

const at = (sorted, p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))];
const round = (v) => Math.round(v * 10) / 10;

function gpuName(renderer) {
  const gl = renderer.getContext();
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  return (ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || 'không rõ';
}

function panel() {
  const box = document.createElement('div');
  box.id = 'bench-panel';
  box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;width:min(620px,calc(100vw - 24px));'
    + 'max-height:calc(100vh - 24px);overflow:auto;background:rgba(14,10,28,.94);border:1px solid rgba(255,255,255,.25);'
    + 'border-radius:14px;padding:16px;font-size:13px;line-height:1.5;cursor:auto;color:#fff';
  const title = document.createElement('b');
  title.textContent = '📊 Đo độ mượt (chế độ Đẹp)';
  const note = document.createElement('p');
  const out = document.createElement('textarea');
  out.readOnly = true;
  out.style.cssText = 'display:none;width:100%;height:min(300px,50vh);margin:10px 0;background:#000a;color:#fff;border:1px solid #fff3;'
    + 'border-radius:8px;padding:8px;font:12px/1.45 ui-monospace,Consolas,monospace;cursor:text';
  const copy = document.createElement('button');
  copy.textContent = 'Sao chép';
  copy.style.display = 'none';
  const close = document.createElement('button');
  close.textContent = 'Huỷ';
  close.style.marginLeft = '8px';
  copy.addEventListener('click', async () => {
    out.select();
    let ok = false;
    try { await navigator.clipboard.writeText(out.value); ok = true; } catch { ok = document.execCommand('copy'); }
    copy.textContent = ok ? 'Đã sao chép ✓' : 'Bấm Ctrl+C để chép';
  });
  box.append(title, note, out, copy, close);
  document.body.append(box);
  return { box, note, out, copy, close };
}

// hooks: { renderer, perf, journey, begin(), prepare() -> async restore }
export function createBench({ renderer, perf, journey, begin, prepare }) {
  let running = false, cancelled = false, ui = null;

  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  async function idle(ms) {
    for (let t0 = performance.now(); performance.now() - t0 < ms && !cancelled;) await frame();
  }
  async function settled() {
    while (journey.phase !== 'drive' && !cancelled) await idle(200);
  }

  async function measure() {
    const gaps = [], calls = [], tris = [], cpu = [];
    await frame();
    let { frames: seen, at: last } = perf.drawn;
    const t0 = performance.now();
    renderer.info.reset();
    while (performance.now() - t0 < MEASURE && !cancelled) {
      // registered after the game's own loop, so the counters hold exactly one drawn frame
      await frame();
      const d = perf.drawn;
      if (d.frames === seen) continue; // a screen refresh the game left out to hold a steady rate
      gaps.push(d.at - last);
      seen = d.frames;
      last = d.at;
      calls.push(renderer.info.render.calls);
      tris.push(renderer.info.render.triangles);
      cpu.push(perf.stats.cpuMs);
      renderer.info.reset();
    }
    for (const list of [gaps, calls, tris, cpu]) list.sort((a, b) => a - b);
    if (!gaps.length) return null;
    const usual = at(gaps, 0.5);
    return {
      fps: round((gaps.length * 1000) / gaps.reduce((a, b) => a + b, 0)),
      late: round((100 * gaps.filter((g) => g > usual * 1.5).length) / gaps.length), // missed refreshes, %
      slow: round(at(gaps, 0.99)), worst: round(gaps[gaps.length - 1]),
      cpu: round(at(cpu, 0.5)), calls: at(calls, 0.5), tris: round(at(tris, 0.5) / 1e6),
    };
  }

  async function run() {
    if (running) return;
    running = true;
    cancelled = false;
    ui?.box.remove();
    ui = panel();
    const esc = (e) => { if (e.key === 'Escape') stop(); };
    const stop = () => { if (running) cancelled = true; else ui.box.remove(); };
    addEventListener('keydown', esc);
    ui.close.addEventListener('click', stop);
    ui.note.textContent = 'Chuẩn bị… Giữ nguyên tab này, đừng thu nhỏ cửa sổ. Mất khoảng 1–2 phút.';

    let restore = null;
    const autoReset = renderer.info.autoReset;
    const lines = [];
    try {
      begin();
      await settled();
      restore = prepare();
      renderer.info.autoReset = false;
      await perf.screenRate(); // before anything heavy: the screen's own rate, for the report
      for (let i = 0; i < SPOTS.length && !cancelled; i++) {
        const [id, s, name] = SPOTS[i];
        ui.note.textContent = `Đang đo ${i + 1}/${SPOTS.length}: ${name}… giữ nguyên tab này (Esc để huỷ).`;
        await journey.start(id, { instant: true, at: s, visit: false }); // (not a place the player has seen)
        await idle(WARM);
        const m = await measure();
        if (!m || cancelled) break;
        const size = renderer.domElement, now = perf.stats;
        lines.push(`- ${name}: ${m.fps} khung/giây | khung trễ ${m.late}% | 1% chậm nhất ${m.slow} ms | tệ nhất ${m.worst} ms | CPU ${m.cpu} ms | `
          + `${m.calls} lệnh vẽ | ${m.tris} triệu tam giác | dựng hình ${Math.round(innerWidth * now.pixelRatio)}×${Math.round(innerHeight * now.pixelRatio)}`
          + ` (MSAA ${now.samples}x) trên khung ${size.width}×${size.height}`);
      }
    } catch (e) {
      lines.push(`LỖI khi đo: ${e?.message || e}`);
      console.error(e);
    }
    renderer.info.autoReset = autoReset;
    const hz = perf.stats.refresh, every = Math.floor(hz / 60 + 0.1); // the Đẹp mode draws every n-th refresh
    const report = [
      'ĐƯỜNG CHIỀU — đo độ mượt, chế độ Đẹp',
      `Card đồ hoạ: ${gpuName(renderer)}`,
      `Cửa sổ: ${innerWidth}×${innerHeight}, mật độ điểm ảnh ${round(devicePixelRatio)}, ${navigator.hardwareConcurrency || '?'} luồng CPU`,
      `Màn hình: ${hz} Hz${every > 1 ? `, giữ đều tối đa ${Math.round(hz / every)} khung/giây` : ''}`,
      `Trình duyệt: ${navigator.userAgent}`,
      ...lines,
    ].join('\n');
    try { await restore?.(); } catch (e) { console.error(e); }
    running = false;
    if (cancelled && !lines.length) { ui.box.remove(); removeEventListener('keydown', esc); return; }
    ui.note.textContent = 'Xong. Bấm Sao chép rồi dán đoạn này vào khung chat gửi mình.';
    ui.out.value = report;
    ui.out.style.display = 'block';
    ui.copy.style.display = '';
    ui.close.textContent = 'Đóng';
    ui.close.addEventListener('click', () => removeEventListener('keydown', esc), { once: true });
  }

  return { run, get running() { return running; } };
}
