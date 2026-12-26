'use strict';
// Kiểm tra intro điện ảnh trên màn khởi động di động bằng Chromium giả lập (KHÔNG phải thiết bị thật).
//   NODE_PATH=<thư mục node_modules có playwright-core> node tools/mobile-intro-e2e.js [thư mục lưu ảnh / video]
// Có thư mục: chụp thêm ảnh theo mốc timeline (đồng hồ giả, đúng từng mốc) và quay video chạy thời gian thật.
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const ONLY = process.env.ONLY && new RegExp(process.env.ONLY);   // ONLY=<regex>: chỉ chạy kiểm tra khớp tên
const PORT = 4873, URL = `http://localhost:${PORT}/`, OUT = process.argv[2], JOBS = 4;
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser, ipN = 0;
const scope = new (require('node:async_hooks').AsyncLocalStorage)();   // context của từng kiểm tra, đóng ngay khi xong (trang bỏ quên vẫn vẽ, làm chậm trang khác)
const newCtx = async (o) => { const c = await browser.newContext(o); scope.getStore()?.push(c); return c; };

async function open(w, h, { ios = false, fsMode = 'ok', reduce = false, url = URL, ctx = null, storage, route, clock = false, video, mobile = true, throttle } = {}) {
  ctx ||= await newCtx({ viewport: { width: w, height: h }, ...(mobile ? { userAgent: ios ? IPHONE : ANDROID, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}), reducedMotion: reduce ? 'reduce' : 'no-preference',
    extraHTTPHeaders: { 'X-Forwarded-For': '10.9.0.' + ++ipN }, ...(video ? { recordVideo: { dir: video, size: { width: w, height: h } } } : {}) });
  if (!ctx.ready) {
    ctx.ready = true;
    await ctx.addInitScript(({ ios, fsMode, storage }) => {
      window.__fs = []; const E = Element.prototype, real = E.requestFullscreen;
      if (ios) { delete E.requestFullscreen; delete E.webkitRequestFullscreen; }
      else E.requestFullscreen = function () { __fs.push(navigator.userActivation.isActive); return fsMode === 'deny' ? Promise.reject(new Error('denied')) : fsMode === 'hang' ? new Promise(() => {}) : fsMode === 'stub' ? (Object.defineProperty(document, 'fullscreenElement', { value: this, configurable: true }), document.dispatchEvent(new Event('fullscreenchange')), Promise.resolve()) : real.call(this); };
      if (fsMode === 'stub') ScreenOrientation.prototype.lock = () => Promise.reject(new Error('máy khóa xoay'));
      for (const k in storage || {}) localStorage.setItem(k, storage[k]);
      // Mỗi khung hình: màn khởi động đã hé / biến mất mà bên dưới là menu dọc chưa xoay thì là lỗi "nháy menu"
      window.__leak = 0; window.__live = 0;
      const watch = () => { const s = document.getElementById('splash'), o = window.ktOrient; if (s && o && o.mobile && !o.held() && innerHeight > innerWidth && !['portrait-intro', 'rotated-landscape'].includes(o.state())) __leak++; requestAnimationFrame(watch); };
      requestAnimationFrame(watch);
      addEventListener('DOMContentLoaded', () => { if (window.introArt) { const f = introArt.live; introArt.live = (...a) => { __live++; f(...a); }; } });
    }, { ios, fsMode, storage });
    if (clock) await ctx.addInitScript(() => {   // đồng hồ giả: chụp đúng từng mốc
      let T = 1, id = 0; const q = new Map(); performance.now = () => T; window.requestAnimationFrame = (f) => { q.set(++id, f); return id; }; window.cancelAnimationFrame = (i) => q.delete(i);
      window.__to = (s) => { while (ktIntro.time() < s - .001) { T += Math.min(16.667, (s - ktIntro.time()) * 1000 + .01); const a = [...q]; q.clear(); for (const [, f] of a) f(T); if (T > 1e5) break; } };
    });
  }
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e))); p.reqs = []; p.on('request', (r) => p.reqs.push(r.url()));
  if (route) await route(p);
  if (throttle) { const c = await ctx.newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
  await p.goto(url); await p.waitForFunction(() => document.readyState === 'complete');
  p.until = (s) => p.waitForFunction((s) => ktIntro.time() >= s, s, { polling: 'raf' });
  p.press = () => p.touchscreen.tap(w / 2, h * .45);
  p.gone = () => p.waitForFunction(() => document.getElementById('splash').hidden, null, { timeout: 3000, polling: 'raf' });
  p.info = () => p.evaluate(() => ({ st: ktIntro.state(), or: ktOrient.state(), fs: __fs, leak: __leak, cv: document.querySelectorAll('#splash canvas').length, cls: document.getElementById('splash').className, hid: document.getElementById('splash').hidden, view }));
  return p;
}
async function entered(p, fsCalls = 1) {   // đã vào game sạch sẽ: một lần xin toàn màn hình trong thao tác chạm, không nháy menu, không còn vòng vẽ
  await p.gone(); const i = await p.info();
  assert.deepEqual([i.st, i.cv, i.leak], ['DESTROYED', 0, 0], JSON.stringify(i)); assert.deepEqual(i.fs, Array(fsCalls).fill(true));
  const n = await p.evaluate(() => __live); await sleep(250); assert.equal(await p.evaluate(() => __live), n, 'vòng vẽ intro còn chạy'); assert.deepEqual(p.errs, []);
  return i;
}
const VP = [[360, 800], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932], [390, 600]].flatMap(([a, b]) => [[a, b], [b, a]]);
const MARKS = [0, 1, 2, 2.5, 3, 3.5, 4, 5, 7];

const T = {};
for (const [name, at] of [['ngay khi bắt đầu', 0], ['khi Kuma đang chạy vào', 1.7], ['khi Tora đang nhảy', 2.9], ['khi logo đang hiện', 3.6], ['khi đã nghỉ (idle)', 5.4]])
  T['Chạm ' + name] = async () => { const p = await open(390, 844); await p.until(at); await p.press(); assert.equal((await p.info()).st, 'EXITING'); await entered(p); };
T['Chạm đúp + chạm liên tục: một lần xin toàn màn hình, không xuyên xuống nút của màn sau'] = async () => {
  const p = await open(390, 844); await p.until(1.2);
  await p.evaluate(() => { window.__thru = 0; document.addEventListener('click', (e) => { if (!document.getElementById('splash').hidden && !e.target.closest('#splash')) __thru++; }, true); });
  for (let i = 0; i < 12 && !(await p.info()).hid; i++) await p.touchscreen.tap(195, 844 * .87);
  await entered(p); assert.equal(await p.evaluate(() => __thru), 0);
};
for (const m of ['deny', 'hang']) T['Toàn màn hình ' + m] = async () => { const p = await open(844, 390, { fsMode: m }); await p.until(1); await p.press(); const i = await entered(p); assert.equal(i.or, 'native-landscape'); assert.equal(await p.locator('#fsHint').isVisible(), true); };
T['iPhone (không có API): không ghi chú toàn màn hình, vẫn có hoạt cảnh thoát rồi hướng dẫn xoay'] = async () => {
  const p = await open(390, 664, { ios: true }); await p.until(5); assert.equal(await p.locator('#spNote').isVisible(), false); await p.press(); assert.equal((await p.info()).st, 'EXITING'); assert.equal((await entered(p, 0)).or, 'portrait-intro');
};
T['Xoay máy khi đang diễn và trong lúc thoát'] = async () => {
  const p = await open(390, 844, { ios: true }); await p.until(1.5); await p.setViewportSize({ width: 844, height: 390 }); await p.until(3);
  const s = await p.evaluate(() => { const c = document.querySelector('#splash canvas'); return [c.width / c.height, innerWidth / innerHeight, ktIntro.state(), ktIntro.time()]; });
  assert.ok(Math.abs(s[0] - s[1]) < .01 && s[2] === 'PLAYING' && s[3] < 4, JSON.stringify(s));
  await p.press(); await p.setViewportSize({ width: 390, height: 844 }); assert.equal((await entered(p, 0)).or, 'portrait-intro');
};
T['Tab nền → quay lại: timeline đứng yên, không nhảy cóc, không diễn lại'] = async () => {
  // Chromium giả lập không ẩn tab thật được: giữ luồng chính 1,5 s để rAF ngừng y như khi tab nền
  const p = await open(390, 844); await p.until(1.5);
  const [a, b] = await p.evaluate(() => new Promise((ok) => { const a = ktIntro.time(), e = performance.now() + 1500; while (performance.now() < e); requestAnimationFrame(() => requestAnimationFrame(() => ok([a, ktIntro.time()]))); }));
  assert.ok(b >= a && b - a < .35, `${a} → ${b}`); await p.press(); await entered(p);
};
T['Giảm chuyển động (hệ điều hành / Cài đặt): khung cuối đứng yên, nút có ngay, vào ngay'] = async () => {
  for (const o of [{ reduce: true }, { storage: { 'twopaws.view.v1': '{"motion":"off"}' } }]) {
    const p = await open(390, 844, o); assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('spStart')).opacity), '1');
    assert.equal(await p.evaluate(() => __live), 0); assert.equal(await p.evaluate(() => document.querySelectorAll('#splash canvas').length), 1); await sleep(200); assert.equal(await p.evaluate(() => __live), 0); await p.press(); await entered(p);
  }
};
T['Lỗi tải: art-v5.js / logo hỏng, ?art=legacy, canvas ném lỗi giữa chừng → màn tĩnh, vẫn vào được'] = async () => {
  const stat = async (p) => { const i = await p.info(); assert.deepEqual([i.st, i.cv, i.hid, i.cls], ['DESTROYED', 0, false, ''], JSON.stringify(i)); assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('spStart')).opacity), '1'); await p.press(); await p.gone(); };
  await stat(await open(390, 844, { route: (p) => p.route('**/art-v5.js', (r) => r.abort()) })); await stat(await open(390, 844, { url: URL + '?art=legacy' }));
  const p = await open(390, 844); await p.until(1); await p.evaluate(() => { introArt.actors = () => { throw new Error('thử'); }; }); await sleep(200); await stat(p);
  const q = await open(390, 844, { route: (p) => p.route('**/kuma-tora.webp', (r) => r.abort()) }); await q.until(1); await q.press(); await entered(q);
};
T['Mạng rất chậm: sau 5 s hiện màn tĩnh có nút, chạm được, không diễn intro muộn'] = async () => {
  const ctx = await newCtx({ viewport: { width: 390, height: 844 }, userAgent: ANDROID, hasTouch: true, isMobile: true }), p = await ctx.newPage();
  await p.route('**/engine.js', async (r) => { await sleep(6500); await r.continue().catch(() => {}); }); p.goto(URL).catch(() => {});
  await p.waitForFunction(() => window.ktIntro && ktIntro.state() === 'INITIALIZING'); assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('spStart')).opacity), '0');
  await p.waitForFunction(() => ktIntro.state() === 'DESTROYED', null, { timeout: 7000 }); assert.equal(await p.evaluate(() => getComputedStyle(document.getElementById('spStart')).opacity), '1');
  await p.waitForFunction(() => document.readyState === 'complete'); assert.equal(await p.evaluate(() => ktIntro.state()), 'DESTROYED'); await p.touchscreen.tap(195, 380); await p.waitForFunction(() => document.getElementById('splash').hidden);
};
T['Chạm khi còn đang tải: màn tối giữ nguyên rồi vào game, intro không bật lên sau đó'] = async () => {
  const ctx = await newCtx({ viewport: { width: 390, height: 844 }, userAgent: ANDROID, hasTouch: true, isMobile: true }), p = await ctx.newPage();
  await p.route('**/engine.js', async (r) => { await sleep(1500); await r.continue().catch(() => {}); }); p.goto(URL).catch(() => {});
  await p.waitForFunction(() => window.ktIntro && ktIntro.state() === 'INITIALIZING'); await p.touchscreen.tap(195, 380);
  assert.deepEqual(await p.evaluate(() => [ktIntro.state(), getComputedStyle(document.getElementById('spStart')).opacity]), ['EXITING', '0']);
  await p.waitForFunction(() => document.getElementById('splash').hidden); await p.waitForFunction(() => document.readyState === 'complete'); assert.deepEqual(await p.evaluate(() => [ktIntro.state(), document.querySelectorAll('#splash canvas').length, view]), ['DESTROYED', 0, 'menu']);
};
T['State gameplay không bị intro đụng; về menu / chơi lại không hiện lại intro'] = async () => {
  const p = await open(844, 390), snap = () => p.evaluate(() => JSON.stringify([bear, tiger, riding, index, won, cpHit, L.id])), a = await snap(); await p.until(4); assert.equal(await snap(), a);
  await p.press(); await entered(p); await p.evaluate(() => startLocal('solo', levels.findIndex((l) => l.group === 'adventure'))); await sleep(200); const lay = await p.evaluate(() => view); assert.equal(lay, 'game');
  await p.evaluate(() => { reset(); }); await sleep(100); await p.evaluate(() => document.getElementById('pLeave').onclick()); await sleep(200); const i = await p.info(); assert.deepEqual([i.hid, i.st, i.view], [true, 'DESTROYED', 'menu']);
};
T['Link mời, tạo phòng, tải lại giữa trận: intro chạy lại một lần rồi vào đúng chỗ'] = async () => {
  const a = await open(844, 390); await a.press(); await entered(a); await a.tap('#mOnline'); await a.waitForFunction(() => !document.getElementById('createRoom').disabled); await a.tap('#createRoom');
  await a.waitForFunction(() => online && /^\d{6}$/.test(online.code)); const code = await a.evaluate(() => online.code);
  const b = await open(390, 844, { url: URL + '?room=' + code }); await b.until(.5); await b.press(); await entered(b); assert.equal(await b.evaluate(() => view + document.getElementById('joinCode').value), 'lobby' + code);
  await a.reload(); await a.waitForFunction(() => ktIntro.state() === 'PLAYING' && online, null, { timeout: 5000 }); await a.press(); await entered(a); assert.equal(await a.evaluate(() => online.code), code);
};
T['Máy tính: không intro, không canvas, không tải ảnh intro'] = async () => {
  const p = await open(1366, 768, { mobile: false }); await sleep(300); const i = await p.info(); assert.deepEqual([i.st, i.or, i.cv, i.hid, i.view], ['', 'desktop', 0, true, 'menu']); assert.ok(!p.reqs.some((u) => /rotate-bg/.test(u))); assert.deepEqual(p.errs, []); if (OUT) await p.screenshot({ path: path.join(OUT, 'desktop-1366x768.jpg'), type: 'jpeg', quality: 72 });
};
T['Hiệu năng: nhịp khung hình bình thường và khi CPU chậm 4 lần'] = async () => {
  for (const throttle of [1, 4]) {
    const p = await open(390, 844, { throttle }); const r = await p.evaluate(() => new Promise((ok) => { const d = [], js = [], f = introArt.live, g = introArt.actors; let a = 0, z = performance.now(), n0 = __live; introArt.live = (...x) => { a = performance.now(); f(...x); }; introArt.actors = (...x) => { g(...x); js.push(performance.now() - a); };
      const s = (t) => { d.push(t - z); z = t; if (d.length < 200) requestAnimationFrame(s); else { d.sort((x, y) => x - y); js.sort((x, y) => x - y); const z0 = performance.now(), cs = document.createElement('canvas'); cs.width = 1920; cs.height = 940; introArt.scene(cs); const nen = +(performance.now() - z0).toFixed(1); ok({ ve_nen_mot_lan: nen, khung_tb: +(d.reduce((x, y) => x + y) / d.length).toFixed(1), khung_p95: +d[190].toFixed(1), ve_js_p95: +js[Math.floor(js.length * .95)].toFixed(2), canvas: [document.querySelector('#splash canvas').width, document.querySelector('#splash canvas').height].join('x') }); } }; requestAnimationFrame(s); }));
    console.log('     CPU /' + throttle, JSON.stringify(r)); await p.context().close();
  }
};
for (let k = 0; k < VP.length; k += 2) T[`Bố cục ${VP[k].join('×')} và ${VP[k + 1].join('×')}`] = () => Promise.all(VP.slice(k, k + 2).map(async ([w, h]) => {
  const p = await open(w, h, { clock: true }); await p.evaluate(() => __to(7));
  const r = await p.evaluate(() => {
    const R = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { l: b.left, r: b.right, t: b.top, b: b.bottom, w: b.width, h: b.height }; }, C = ktIntro.camera(innerWidth, innerHeight), f = ktIntro.frame(7), s = C.s * f.zoom;
    const y = (v) => C.py + (v - 352.5) * s, x = (v) => C.px + (v - 240) * s;
    return { logo: R('#splash img'), motto: R('#spMotto'), cta: R('#spStart'), note: R('#spNote'), kuma: { l: x(240 - 50), r: x(240 + 50), t: y(400 - 81 - 60), b: y(402) }, left: x(0), right: x(960), top: y(0), sc: [document.documentElement.scrollWidth - innerWidth, scrollX, scrollY] };
  });
  const land = w > h, hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, E = ['logo', 'motto', 'cta', 'note', 'kuma'];
  for (const k of E) assert.ok(r[k].l >= 0 && r[k].t >= 0 && r[k].r <= w && r[k].b <= h, `${w}×${h} ${k} tràn ${JSON.stringify(r[k])}`);
  for (const a of E) for (const b of E) if (a < b) assert.ok(!hit(r[a], r[b]), `${w}×${h} ${a} đè ${b} ${JSON.stringify([r[a], r[b]])}`);
  assert.ok(r.left <= .5 && r.right >= w - .5 && r.top <= .5, 'cảnh hở mép'); assert.ok(Math.abs(r.logo.w / r.logo.h - 2) < .02, 'logo méo'); assert.ok(r.cta.h >= 44); assert.deepEqual(r.sc, [0, 0, 0]);
  if (land) assert.ok(r.kuma.r < r.logo.l);
  if (OUT) await p.screenshot({ path: path.join(OUT, `layout-${w}x${h}.jpg`), type: 'jpeg', quality: 72, scale: 'css' });
}));
T['Tai thỏ / Dynamic Island / thanh Home: logo, nút, chú thích nằm trong vùng an toàn (393×852, dọc + ngang)'] = async () => {
  for (const [w, h, i] of [[393, 852, { top: 59, bottom: 34, left: 0, right: 0 }], [852, 393, { top: 0, bottom: 21, left: 59, right: 59 }]]) {
    const p = await open(w, h, { clock: true }), c = await p.context().newCDPSession(p); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: i });
    assert.equal(await p.evaluate(() => { const d = document.createElement('div'); d.style.paddingBottom = 'env(safe-area-inset-bottom)'; document.body.append(d); const v = getComputedStyle(d).paddingBottom; d.remove(); return v; }), i.bottom + 'px', 'giả lập vùng an toàn không chạy');
    await p.evaluate(() => __to(7)); const r = await p.evaluate(() => ['#splash img', '#spMotto', '#spStart', '#spNote'].map((s) => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }));
    for (const [l, t, rr, b] of r) assert.ok(l >= i.left && t >= i.top && rr <= w - i.right && b <= h - i.bottom, JSON.stringify([w, r])); for (let k = 1; k < 4; k++) assert.ok(r[k][1] >= r[k - 1][3] - 1, 'đè nhau');
    if (OUT) await p.screenshot({ path: path.join(OUT, `safe-area-${w}x${h}.jpg`), type: 'jpeg', quality: 72, scale: 'css' });
  }
};
if (OUT) for (const [w, h] of [[390, 844], [844, 390]]) T[`Ảnh theo mốc ${w}×${h}`] = async () => {
  const p = await open(w, h, { clock: true });
  for (const s of MARKS) { await p.evaluate((s) => __to(s), s); await p.screenshot({ path: path.join(OUT, `t${s.toFixed(1)}s-${w}x${h}.jpg`), type: 'jpeg', quality: 75, scale: 'css' }); }
};
// Video chỉ quay sau khi mọi thứ khác xong, để máy rảnh. Toàn màn hình là bản giả: toàn màn hình thật của Chromium ẩn đổi cỡ cửa sổ làm vỡ khung quay
const films = [[390, 844], [844, 390]].map(([w, h]) => async () => {
  const dir = path.join(OUT, '_v'), p = await open(w, h, { video: dir, fsMode: 'stub' }); await p.until(7); await p.press(); await p.gone(); await sleep(4200); const v = p.video(); await p.context().close(); fs.copyFileSync(await v.path(), path.join(OUT, `intro-real-${w}x${h}.webm`));
});

(async () => {
  if (OUT) fs.mkdirSync(OUT, { recursive: true });
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT, TRUST_PROXY: '1' }, stdio: 'ignore' }); let bad = 0;
  try {
    for (let i = 0; i < 50; i++) { try { await fetch(URL); break; } catch { await sleep(100); } }
    browser = await chromium.launch();
    const run = async ([n, f]) => { const t = Date.now(); const own = []; try { await scope.run(own, f); console.log(`PASS ${n} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { bad++; console.log(`FAIL ${n}\n     ${String(e.stack).split('\n').slice(0, 5).join('\n     ')}`); } finally { for (const c of own) await c.close().catch(() => {}); } };
    if (ONLY) for (const n in T) if (!ONLY.test(n)) delete T[n];
    const perf = Object.entries(T).filter(([n]) => n.startsWith('Hiệu năng')), q = Object.entries(T).filter(([n]) => !n.startsWith('Hiệu năng'));
    await Promise.all(Array.from({ length: JOBS }, async () => { while (q.length) await run(q.shift()); }));
    for (const x of perf) await run(x);
    if (OUT) { for (const [i, f] of films.entries()) { const n = 'Video ' + (i ? 'ngang' : 'dọc'); if (!ONLY || ONLY.test(n)) await run([n, f]); } fs.rmSync(path.join(OUT, '_v'), { recursive: true, force: true }); }
  } finally { if (browser) await browser.close(); srv.kill(); }
  console.log(bad ? `${bad} FAIL` : 'Tất cả PASS'); process.exit(bad ? 1 : 0);
})();
