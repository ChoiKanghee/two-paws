'use strict';
// Ảnh duyệt hình World 2 / World 3 (không phải bằng chứng chơi được): đặt hai nhân vật ở đầu từng khu rồi vẽ bằng chính trình vẽ của game, ghép thành một tấm.
// NODE_PATH=<node_modules có playwright-core> node tools/w2-shots.js <W2-02> <thư mục> [khu đầu] [khu cuối]
const { chromium } = require('playwright-core'), { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs');
const [id, out, a = 1, b = 99] = process.argv.slice(2), PORT = 4900 + (process.pid % 90);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT }, stdio: 'ignore' });
  let br;
  try {
    await new Promise((r) => setTimeout(r, 900));
    br = await chromium.launch(); const p = await br.newPage({ viewport: { width: 1366, height: 768 } }), errs = [];
    p.on('pageerror', (e) => errs.push(String(e))); await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(500);
    const url = await p.evaluate(async ([id, a, b]) => {
      startLocal('local', 0); setLevel(levels.findIndex((l) => l.id === id)); await new Promise((r) => setTimeout(r, 300));
      const K = L.cams.map((_, k) => k).slice(a - 1, b), S = document.createElement('canvas'), cols = K.length > 1 ? 2 : 1; S.width = 960 * cols; S.height = 480 * Math.ceil(K.length / cols); const g = S.getContext('2d');
      K.forEach((k, n) => {
        cpHit = cpHit.map(() => false); psHit = psHit.map(() => false); stops().forEach((s, i) => { if (i < k) { if (s.cp >= 0) cpHit[s.cp] = true; else psHit[s.ps] = true; } });
        checkpoint = cpHit.some(Boolean); if (k) { spawn(bear, true); spawn(tiger, true); } resetMotion(); camX = L.cams[k]; noticeTime = 0; draw(); g.drawImage(cv, 960 * (n % cols), 480 * Math.floor(n / cols), 960, 470);
      });
      return S.toDataURL('image/jpeg', .82);
    }, [id, +a, +b]);
    const f = path.join(out, `${id}-khu-${a}-${b}.jpg`); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f, errs.length ? errs : 'không lỗi trang');
  } finally { if (br) await br.close(); srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
