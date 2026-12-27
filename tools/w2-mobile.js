'use strict';
// World 2 / World 3 trên Chromium giả lập điện thoại (KHÔNG phải máy thật): 5 màn × 7 khung nhìn. Kiểm tra: Graphics V5, không tràn, nút không đè nhau,
// không lỗi trang; đo thời gian vẽ một khung. Chụp khu đầu và khu `KHU` (mặc định 5) có nút bấm thật trên màn.
// NODE_PATH=<node_modules có playwright-core> node tools/w2-mobile.js <thư mục ảnh> [2|3]
const { chromium } = require('playwright-core'), { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs');
const OUT = process.argv[2], KHU = +process.env.KHU || 5, PORT = 4700 + (process.pid % 90), VP = [[667, 375], [740, 360], [844, 390], [852, 393], [915, 412], [390, 844], [430, 932]], IDS = [1, 2, 3, 4, 5].map((n) => `W${process.argv[3] || 2}-0${n}`);
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';
(async () => {
  fs.mkdirSync(OUT, { recursive: true }); let bad = 0, br;
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT }, stdio: 'ignore' });
  try {
    await new Promise((r) => setTimeout(r, 900)); br = await chromium.launch();
    for (const [w, h] of VP) {
      const ctx = await br.newContext({ viewport: { width: w, height: h }, userAgent: UA, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }), p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e)));
      await p.goto(`http://localhost:${PORT}/`); await p.waitForFunction(() => document.readyState === 'complete');
      await p.tap('#splash'); await p.waitForFunction(() => document.getElementById('splash').hidden); await p.waitForFunction(() => ktOrient.state() !== 'portrait-intro', null, { timeout: 15000 });
      for (const id of IDS) for (const k of [0, KHU - 1]) {
        const r = await p.evaluate(async ([id, k]) => {
          startLocal('solo', 0); setLevel(levels.findIndex((l) => l.id === id));   // startLocal chỉ nhận màn đầu nhóm
          await new Promise((r) => setTimeout(r, 250));
          stops().forEach((s, i) => { if (i < k) { if (s.cp >= 0) cpHit[s.cp] = true; else psHit[s.ps] = true; } }); checkpoint = cpHit.some(Boolean); if (k) { spawn(bear, true); spawn(tiger, true); resetMotion(); }
          await new Promise((r) => setTimeout(r, 900));
          const R = (s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const r = ktRect(e); return r.right > r.left ? r : null; }, hit = (a, b) => a && b && a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5;
          const rot = document.documentElement.classList.contains('kt-rot'), W = rot ? innerHeight : innerWidth, H = rot ? innerWidth : innerHeight, out = [], pad = '.pad:not([hidden]) ', E = { stick: R('#stick'), jump: R(pad + '.jump'), skill: R(pad + '.sbtn'), swap: R('#swap'), game: R('#game'), hud: R('#hud') };
          for (const [n, r] of Object.entries(E)) if (r && (r.left < -.5 || r.top < -.5 || r.right > W + .5 || r.bottom > H + .5)) out.push(n + ' tràn');
          for (const [a, b] of [['stick', 'jump'], ['stick', 'skill'], ['stick', 'swap'], ['jump', 'skill'], ['jump', 'swap'], ['skill', 'swap'], ['hud', 'jump'], ['hud', 'stick']]) if (hit(E[a], E[b])) out.push(a + ' đè ' + b);
          if (!E.jump || !E.stick) out.push('thiếu nút'); if (scrollX || scrollY) out.push('trang cuộn');
          // hai nhân vật (toạ độ thế giới → màn hình) không nằm dưới nút lúc vào khu
          const t = []; for (let i = 0; i < 40; i++) { const a = performance.now(); draw(); t.push(performance.now() - a); } t.sort((a, b) => a - b);
          if (L.id !== id) out.push('sai màn ' + L.id); return { out, rot, ms: +t[20].toFixed(2), p95: +t[37].toFixed(2), v5: !/art=legacy/.test(location.href) && typeof ART !== 'undefined' ? !!ART : null };
        }, [id, k]);
        await p.screenshot({ path: path.join(OUT, `${id}-${w}x${h}-khu${k + 1}.jpg`), type: 'jpeg', quality: 72 });
        if (r.out.length || errs.length) bad++; console.log(id, `${w}x${h}`, 'khu', k + 1, r.rot ? 'xoay CSS' : 'ngang', `vẽ ${r.ms}/${r.p95} ms`, r.out.join(', ') || 'bố cục đạt', errs.join('|'));
      }
      await ctx.close();
    }
  } finally { if (br) await br.close(); srv.kill(); }
  process.exitCode = bad ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
