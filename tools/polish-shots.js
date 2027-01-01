'use strict';
// Character Polish V2: ảnh trước / sau và video ngắn trong Chromium (KHÔNG phải thiết bị thật). Cùng một kịch bản cho hai bản mã, mỗi bản một server.
//   NODE_PATH=<node_modules có playwright-core> node tools/polish-shots.js <thư mục bản cũ (git archive)> <thư mục lưu>
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs');
const [OLD, OUT] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(OUT, { recursive: true });
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';
const PREP = () => {
  progress.tutorial = 7; window.go = (id) => { const i = levels.findIndex((l) => l.id === id); startLocal('solo', i); };
  window.at = (bx, tx) => { bear.x = bx; tiger.x = tx; for (const p of [bear, tiger]) { p.y = ground - p.h; p.vy = 0; p.grounded = true; p.on = -1; } riding = false; };
  window.carry2 = () => { riding = true; tiger.x = bear.x + 11; tiger.y = bear.y - tiger.h; };
  window.ff = (s) => { for (let i = 0; i < s * 120; i++) { step(1 / 120); updateMotion(1 / 120); } };   // tua nhanh bằng chính engine + animation của game
  window.meet = () => { at(bear.x, bear.x + 300); ff(.2); at(bear.x, bear.x + 84); };
  window.goal = () => { cpHit = cpHit.map(() => true); psHit = psHit.map(() => true); checkpoint = true; const g = goalX(); at(g + 10, g - 210); ff(.1); };
  window.tap = (code) => { const e = (t) => document.body.dispatchEvent(new KeyboardEvent(t, { code, key: code, bubbles: true, cancelable: true })); e('keydown'); setTimeout(() => e('keyup'), 90); };
  window.grab = (w = 420, h = 236, cx = (bear.x + tiger.x) / 2 + 26 - camX, y = 210) => { y = y ?? bear.y - 14; const k = cv.width / 960, o = document.createElement('canvas'); o.width = 840; o.height = 840 * h / w; draw(); TutorUI.paint(); o.getContext('2d').drawImage(cv, Math.max(0, Math.min(960 - w, cx - w / 2)) * k, y * k, w * k, h * k, 0, 0, o.width, o.height); return o.toDataURL('image/png'); };
  window.film = (ms, w = 420, h = 236, y = 210) => new Promise((ok) => {
    const o = document.createElement('canvas'); o.width = 840; o.height = Math.round(840 * h / w); const x = o.getContext('2d'), rec = new MediaRecorder(o.captureStream(30), { videoBitsPerSecond: 1.2e6 }), part = [], t0 = performance.now(); let cam = null;
    rec.ondataavailable = (e) => part.push(e.data); rec.onstop = async () => { const b = new Uint8Array(await new Blob(part).arrayBuffer()); let s = ''; for (const v of b) s += String.fromCharCode(v); ok(btoa(s)); }; rec.start();
    const f = () => { const k = cv.width / 960, cx = (bear.x + tiger.x) / 2 + 26 - camX; cam = cam === null ? cx : cam + (cx - cam) * .08; x.drawImage(cv, Math.max(0, Math.min(960 - w, cam - w / 2)) * k, y * k, w * k, h * k, 0, 0, o.width, o.height); performance.now() - t0 < ms ? requestAnimationFrame(f) : rec.stop(); }; f();
  });
};
// tên → [chuẩn bị (chạy trong trang), chờ ms thật, tuỳ chọn khung chụp]
const SHOTS = {
  '01-kuma-dung': ["go('W1-01'); at(300, 560)", 350, [420, 236, 330]],
  '02-tora-dung': ["go('W1-01'); at(300, 560); swapRole()", 350, [420, 236, 580]],
  '03-tora-tren-dau-kuma': ["go('W1-01'); at(300, 560); swapRole(); carry2()", 350],
  '04-doi-vai-khi-cong': ["go('W1-01'); at(300, 560); swapRole(); carry2(); setTimeout(swapRole, 250)", 600],
  '05-dang-nhay': ["go('W1-01'); at(450, 570); tap('KeyW'); tap('ArrowUp')", 330],
  '06-dung-gan-nhau': ["go('W1-01'); at(450, 570); ff(1.7)", 1400],
  '07-trai-tim': [["go('W1-01'); at(450, 450)", "meet(); ff(1.9)"], 60],
  '08-cho-tai-dich': [["go('W1-01'); goal()", "goal(); ff(2.25)"], 60],
  '09-ngoi-nghi': [["go('W1-01'); at(450, 450)", "meet(); ff(17)"], 60],
  '10-ngu-gat': [["go('W1-01'); at(450, 450)", "meet(); ff(21.2)"], 300],
  ...Object.fromEntries(['W1-01', 'W2-01', 'W3-01', 'W4-01'].map((id) => ['13-tiep-dat-' + id, [[`go('${id}')`, "input('bear', [false, false, false], true, false); ff(.05); while (!bear.grounded) ff(1 / 120)"], 70, [210, 118, undefined, null]]])),
  // trần thấp thật đầu tiên của World 1 mà Gấu nhảy tới được
  '14-cung-tran': [["go('W1-05')", "let q = null; for (const l of levels.filter((l) => l.world)) { q = (l.walls || []).find((w) => !w.on && w.w > 120 && w.y + w.h > 245 && w.y + w.h < 300 && !(l.obstacles || []).some((o) => o.x < w.x + w.w && o.x + (o.w || 0) > w.x)); if (q) { go(l.id); break; } } psHit = psHit.map((_, i) => L.pass[i] < q.x); cpHit = cpHit.map((_, i) => cpList()[i] < q.x); at(q.x + 30, q.x - 60); camIdx = -1; draw(); input('bear', [false, false, false], true, false); ff(1 / 120); while (bear.vy < 0) ff(1 / 120); ff(.05)"], 0, [420, 236]],
  '11-tutorial-T02': ["go('T02'); Tutor.begin(false)", 700, [960, 470, 480, 0]],
};
const CLIPS = {
  'doi-nhan-vat': [() => { go('W1-01'); at(450, 580); for (let i = 1; i < 4; i++) setTimeout(swapRole, i * 1500); return film(6200); }],
  'cong-nhau': [() => { go('W1-01'); at(450, 580); carry2(); for (let i = 1; i < 4; i++) setTimeout(swapRole, i * 1300); return film(5200); }],
  'trai-tim': [() => { go('W1-01'); at(450, 750); ff(.2); keys.add('ArrowLeft'); const id = setInterval(() => { if (tiger.x < 540) { keys.delete('ArrowLeft'); clearInterval(id); } }, 8); return film(6000); }],
  'cho-tai-dich': [() => { go('W1-01'); goal(); tiger.x -= 120; return film(7000, 640, 360, 90); }],
  'nghi-canh-nhau': [() => { go('W1-01'); at(450, 450); meet(); ff(7); return film(16000); }],
  'tiep-dat': [async () => { go('W1-01'); at(450, 580); setTimeout(() => tap('KeyW'), 300); setTimeout(() => tap('ArrowUp'), 1500); return film(3800, 420, 300, 150); }],
};
(async () => {
  const browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }), srv = [];
  const jobs = [], errs = [];
  for (const [root, tag, port] of [[OLD, 'truoc', 4911], [path.join(__dirname, '..'), 'sau', 4912]]) {
    srv.push(spawn(process.execPath, [path.join(root, 'server.js')], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' }));
    const url = `http://localhost:${port}/`; for (let i = 0; i < 100; i++) try { await fetch(url); break; } catch { await sleep(100); }
    const open = async (w, h, mobile) => {
      const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, ...(mobile ? { userAgent: ANDROID, hasTouch: true, isMobile: true } : {}) }), p = await c.newPage(); p.on('pageerror', (e) => errs.push(tag + ': ' + e)); await p.goto(url);
      if (mobile) { await p.tap('#splash'); await p.waitForFunction(() => document.getElementById('splash').hidden && ktOrient.state() !== 'portrait-intro'); await sleep(300); }
      await p.evaluate(PREP); return p;
    };
    for (const [name, [code, ms, crop]] of Object.entries(SHOTS)) jobs.push(async () => {
      const p = await open(1280, 720); for (const s of [].concat(code)) { if (s !== [].concat(code)[0]) await sleep(1300); await p.evaluate(s); } await sleep(ms);   // hai bước: chờ mũi tên tắt rồi mới tua
      fs.writeFileSync(path.join(OUT, `${name}-${tag}.png`), Buffer.from((await p.evaluate((a) => grab(...a), crop || [])).split(',')[1], 'base64')); await p.context().close();
    });
    for (const [w, h] of [[844, 390]]) jobs.push(async () => {
      const p = await open(w, h, true); await p.evaluate("go('W1-01'); at(300, 560); swapRole(); carry2()"); await sleep(350); await p.screenshot({ path: path.join(OUT, `12-mobile-${w}x${h}-${tag}.png`) }); await p.context().close();
    });
    if (tag === 'sau') for (const [name, [fn]] of Object.entries(CLIPS)) jobs.push(async () => { const p = await open(960, 540); fs.writeFileSync(path.join(OUT, `video-${name}.webm`), Buffer.from(await p.evaluate(fn), 'base64')); await p.context().close(); });
  }
  const worker = async () => { while (jobs.length) { const j = jobs.shift(); try { await j(); } catch (e) { errs.push(String(e).slice(0, 300)); } } };
  await Promise.all([1, 2].map(worker)); await browser.close(); srv.forEach((s) => s.kill());
  console.log(errs.length ? errs.join('\n') : 'không có lỗi trang'); process.exit(errs.length ? 1 : 0);
})();
