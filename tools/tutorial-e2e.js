'use strict';
// Tutorial V2 trong Chromium (KHÔNG phải thiết bị thật): chơi T01 → W1-01 bằng sự kiện phím thật ở Solo, cùng thiết bị, Online hai trang; gợi ý theo thời gian thật, Xem mẫu, thẻ cuối, bố cục di động, tốc độ.
// Playwright lấy từ ngoài dự án:  NODE_PATH=<node_modules có playwright-core> node tools/tutorial-e2e.js [thư mục lưu ảnh / video]
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const PORT = 4893, URL = `http://localhost:${PORT}/`, OUT = process.argv[2], only = process.argv[3];
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let browser, ip = 0, bad = 0;
async function open(w = 1280, h = 720, { mobile = false, save, video } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, ...(mobile ? { userAgent: ANDROID, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}), extraHTTPHeaders: { 'X-Forwarded-For': '10.9.0.' + ++ip }, ...(video ? { recordVideo: { dir: video, size: { width: w, height: h } } } : {}) });
  if (save) await c.addInitScript((s) => { if (!localStorage.getItem('twoPawsProgress')) localStorage.setItem('twoPawsProgress', JSON.stringify(s)); }, save);
  const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e))); await p.goto(URL);
  if (mobile) { await p.tap('#splash'); await p.waitForFunction(() => document.getElementById('splash').hidden && ktOrient.state() !== 'portrait-intro'); await sleep(300); }
  p.shot = (n) => OUT && p.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 72 });
  await p.evaluate(() => {   // người chơi tự động: chỉ bấm phím như người, đọc vị trí để biết lúc nào thả
    window.bot = (role, st) => new Promise((ok) => {
      const to = parseInt(st.slice(1)), act = st.replace(/^.\d+/, ''), me = role === 'bear' ? bear : tiger, K = ROLES[role].keys, at = index, on = new Set(), t0 = performance.now();
      const ev = (t, code) => document.body.dispatchEvent(new KeyboardEvent(t, { code, key: code, bubbles: true, cancelable: true }));
      const set = (code, v) => { if (v !== on.has(code)) { v ? on.add(code) : on.delete(code); ev(v ? 'keydown' : 'keyup', code); } };
      if (mode === 'solo' && soloRole !== role) ev('keydown', 'Tab');
      const end = (r) => { for (const k of [...on]) set(k, false); ok(r); };
      const f = () => {
        const t = (performance.now() - t0) / 1000, dx = to - me.x;
        if (index !== at || won) return end('won');
        if (t > 7) return end('timeout ' + role + st + ' x=' + me.x.toFixed());
        set(K[0], dx < -5); set(K[1], dx > 5);
        set(K[2], (act.includes('j') && t < .12) || (act.includes('d') && t > .37 && t < .5));
        if (act.includes('s')) set(K[3], t > (act.includes('j') ? .23 : 0) && t < .4);
        if (Math.abs(dx) <= 5 && (me.grounded || riding) && t > .55 && !(me.dash > 0)) return end('ok');
        if (role === 'tiger' && riding && t > 1.2) return end('ok');   // đáp lên đầu Gấu: đi theo Gấu, vẫn tính là đang đứng ở đó
        requestAnimationFrame(f);
      }; f();
    });
  });
  return p;
}
const steps = (p) => p.evaluate(() => Tutor.OBJ[L.id].flatMap((o) => o.demo));
async function play(pages, i, shot) {   // pages: [Gấu, Hổ] (Solo / cùng thiết bị: một trang)
  const [a, b] = pages, id = 'T0' + (i + 1); assert.equal(await a.evaluate(() => L.id), id);
  for (const st of await steps(a)) { const p = st[0] === 't' && b ? b : a, r = await p.evaluate(([r, s]) => bot(r, s), [st[0] === 'b' ? 'bear' : 'tiger', st]); if (r === 'won') break; assert.equal(r, 'ok', id); }
  for (const p of pages) await p.waitForFunction(() => won, null, { timeout: 4000 });
  assert.equal(await a.evaluate(() => deathCount), 0, id + ' không ai hồi sinh'); if (shot) await shot(id);
}
const lab = (p, s) => p.evaluate((s) => document.querySelector(s).textContent, s);
const TESTS = {
  async 'Solo: T01 → T08 → W1-01, thẻ cuối, tải lại còn tiến trình'() {
    const p = await open(); await p.evaluate(() => startLocal('solo', 0));
    for (let i = 0; i < 8; i++) { await play([p], i); if (i < 7) { await p.click('#winNext'); assert.equal(await p.evaluate(() => mode), 'solo'); } }
    await sleep(300); await p.shot('completion-solo'); assert.deepEqual([await lab(p, '#winNext'), await lab(p, '#winAgain'), await lab(p, '#winMenu')], ['Bắt đầu World 1 →', '↻ Chơi lại Tutorial', 'Về Menu']);
    assert.equal(await p.evaluate(() => winKind()), 'World');
    const again = await p.evaluate(() => JSON.parse(localStorage.twoPawsProgress)); assert.equal(again.cleared.tutorial, true);
    await p.click('#winNext'); assert.deepEqual(await p.evaluate(() => [L.id, mode, won]), ['W1-01', 'solo', false]); await sleep(400); assert.equal(await p.isVisible('#tutBox'), false, 'World 1 không có hộp Tutorial');
    await p.reload(); await p.click('#mSolo'); assert.equal(await p.locator('.level .st', { hasText: '✓' }).count(), 8); assert.deepEqual(p.errs, []);
  },
  async 'Cùng thiết bị: đủ 8 màn, không có Tab, giữ chế độ; Chơi lại Tutorial, Về Menu'() {
    const p = await open(); await p.evaluate(() => startLocal('local', 0));
    for (let i = 0; i < 8; i++) { await play([p], i); if (i < 7) await p.click('#winNext'); }
    await p.click('#winAgain'); assert.deepEqual(await p.evaluate(() => [L.id, mode]), ['T01', 'local']);
    await p.evaluate(() => { index = 7; reset(); won = true; }); await sleep(200); await p.click('#winMenu'); assert.equal(await p.evaluate(() => view), 'menu'); assert.deepEqual(p.errs, []);
  },
  async 'Online hai người: đủ 8 màn, chờ nhau ở thẻ cuối, chuyển đúng một lần, Xem mẫu không gửi input'() {
    const a = await open(), b = await open(); let code = '';
    const make = await a.evaluate(() => fetch('/api/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"start":0}' }).then((r) => r.json())); code = make.code;
    const join = await b.evaluate((c) => fetch('/api/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: c }) }).then((r) => r.json()), code);
    await a.evaluate((x) => openRoom(roomFrom(x)), make); await b.evaluate((x) => openRoom(roomFrom(x)), join); await sleep(700);
    await a.waitForFunction(() => view === 'game' && roomReady && L.id === 'T01', null, { timeout: 8000 }); await b.waitForFunction(() => view === 'game' && roomReady, null, { timeout: 8000 });
    const pages = await a.evaluate(() => online.role) === 'bear' ? [a, b] : [b, a];
    // Gấu xem mẫu trong khi Hổ vẫn chơi: không POST input nào, không đổi trạng thái
    await sleep(300); const sent = [], spy = (q) => { if (q.url().endsWith('/api/input')) sent.push(...JSON.parse(q.postData()).frames); }; pages[0].on('request', spy); const tx = await pages[1].evaluate(() => tiger.x);
    await pages[0].click('#btnHint'); await sleep(100); assert.equal(await pages[0].isVisible('#tutAll'), false, 'Online: chỉ mẫu từng thao tác'); await pages[0].click('#tutSeg'); await sleep(500); await pages[0].shot('demo-online-ghost');
    await pages[1].evaluate(() => bot('tiger', 't100')); assert.ok(await pages[1].evaluate(() => tiger.x) > tx + 30, 'bạn kia vẫn chơi bình thường');
    await pages[0].waitForFunction(() => !TutorUI.active(), null, { timeout: 15000 }); assert.equal(await pages[0].evaluate(() => JSON.stringify(keys.size) + pendingJump), '0false'); pages[0].off('request', spy); assert.ok(sent.length && sent.every((f) => !f.jump && !f.skill && !f.held.some(Boolean)), 'chỉ nhịp giữ kết nối, không có phím nào: ' + JSON.stringify(sent.slice(0, 3)));
    assert.ok(Math.abs(await pages[1].evaluate(() => bear.x) - 130) < 2, 'Gấu thật không nhúc nhích');
    for (let i = 0; i < 8; i++) { await play(pages, i); if (i < 7) { await pages[0].click('#winNext'); for (const p of pages) await p.waitForFunction((n) => index === n && !won, i + 1); await sleep(150); } }
    const [x, y] = pages; await sleep(300); await x.click('#winNext'); await y.waitForFunction(() => campReady().bear); await sleep(300);
    assert.equal(await x.evaluate(() => L.id), 'T08', 'một người bấm thì chưa đi'); await x.shot('completion-online-ready'); await y.shot('completion-online-mate-ready');
    const st = await x.evaluate(() => fetch('/api/next', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...credential(), epoch: campNet.e }) }).then((r) => r.status)); assert.equal(st, 409, 'server chặn khi chưa đủ hai người');
    await y.click('#winNext'); for (const p of pages) await p.waitForFunction(() => L.id === 'W1-01' && !won, null, { timeout: 5000 }); await sleep(500); assert.equal(await x.evaluate(() => L.id), 'W1-01');
    for (const p of pages) assert.deepEqual(p.errs, []);
  },
  async 'Gợi ý theo thời gian thật: lúc vào, 8 giây, 15 giây; tạm dừng không tính; 💡 và Esc'() {
    const p = await open(); await p.evaluate(() => { progress.tutorial = 7; startLocal('solo', 3); Tutor.begin(false); }); const lvl = () => p.evaluate(() => TutorUI.info().v.lvl);
    await sleep(600); assert.equal(await lvl(), 0); await p.shot('hint-1-entry'); await p.evaluate(() => openPause()); await sleep(4000); await p.evaluate(() => closePause()); await sleep(5500); assert.equal(await lvl(), 0, '4 giây tạm dừng không tính');
    await sleep(2600); assert.equal(await lvl(), 1); await p.shot('hint-2-after-8s'); await sleep(7000); assert.equal(await lvl(), 2); await p.shot('hint-3-after-15s');
    await p.evaluate(() => { swapRole(); }); await p.evaluate(() => bot('tiger', 't200')); assert.equal(await lvl(), 0, 'tiến triển thật thì lùi lại');
    await p.click('#btnHint'); await sleep(150); assert.equal(await p.isVisible('#tutSeg'), true); await p.shot('hint-4-help'); await p.keyboard.press('Escape'); await sleep(80); assert.equal(await p.isVisible('#tutSeg'), false); assert.equal(await p.evaluate(() => paused), false);
    await p.evaluate(() => { Tutor.debug().fails.squeeze = 5; }); await sleep(100); assert.equal(await p.isVisible('#tutAll'), true); await p.shot('hint-5-offer-after-5-fails'); assert.deepEqual(p.errs, []);
  },
  async 'Xem mẫu Solo: phím bị chặn, dừng bằng Esc / tạm dừng / đổi nhân vật, trạng thái và tiến trình y nguyên'() {
    const p = await open(); await p.evaluate(() => { progress.tutorial = 7; startLocal('solo', 7); }); await sleep(300); await p.evaluate(() => bot('bear', 'b200'));
    const st = () => p.evaluate(() => { const s = snapshot(); return JSON.stringify([s.bear.x, s.bear.y, s.tiger.x, s.tiger.y, s.checkpoint, s.leverOn, s.deathCount, s.won, soloRole, runMs === 0]); }), save = () => p.evaluate(() => localStorage.twoPawsProgress || '');
    const s0 = await st(), sv = await save(), start = async () => { await p.evaluate(() => TutorUI.toggle()); await p.waitForSelector('#tutAll'); await p.click('#tutAll'); await sleep(900); assert.equal(await p.evaluate(() => TutorUI.full()), true); };
    await start(); await p.keyboard.down('ArrowRight'); await sleep(200); assert.equal(await p.evaluate(() => TutorUI.full()), true); await p.keyboard.up('ArrowRight'); await p.keyboard.press('Escape'); await sleep(60); assert.equal(await st(), s0);
    await start(); await p.click('#btnMenu'); assert.equal(await st(), s0); assert.equal(await p.evaluate(() => paused), true); await p.click('#pResume');
    await start(); await p.evaluate(() => swapRole()); assert.equal(await p.evaluate(() => TutorUI.active()), false); await p.evaluate(() => swapRole()); await sleep(50); assert.equal(await st(), s0);
    await start(); await p.waitForFunction(() => !TutorUI.active(), null, { timeout: 60000 }); await sleep(80); assert.equal(await st(), s0); assert.equal(await save(), sv); assert.equal(await lab(p, '#tutText'), 'Đến lượt bạn!'); assert.deepEqual(p.errs, []);
  },
  async 'Bản lưu cũ trong trình duyệt: mở tới T06 cũ → T01–T05 + T08 mở, không mất World'() {
    const p = await open(1280, 720, { save: { cleared: { adventure: true }, tutorial: 5, adventure: 4, w2: 3 } }); await p.click('#mSolo');
    const o = await p.evaluate(() => [levels.filter((l, i) => l.group === 'tutorial' && isOpen(i)).map((l) => l.id).join(), progress.w2, worldOpen(WORLDS[1])]); assert.deepEqual(o, ['T01,T02,T03,T04,T05,T08', 3, true]); await p.shot('progress-migrated-picker');
  },
  async 'Ảnh 8 màn desktop'() {
    await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(async (i) => { const p = await open(); await p.evaluate((i) => { progress.tutorial = 7; startLocal('solo', i); Tutor.begin(false); }, i); await sleep(900); await p.shot('desktop-T0' + (i + 1)); await p.context().close(); }));
  },
  async 'Ảnh 8 màn di động ngang + dọc (xoay CSS), nút sáng, chạm Xem mẫu khi đang giữ joystick'() {
    const p = await open(844, 390, { mobile: true });
    for (let i = 0; i < 8; i++) { await p.evaluate((i) => { progress.tutorial = 7; startLocal('solo', i); Tutor.begin(false); }, i); await sleep(700); await p.shot('mobile-T0' + (i + 1)); }
    const cdp = await p.context().newCDPSession(p), at = (s) => p.evaluate((s) => { const r = ktRect(document.querySelector(s)); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2 }; }, s);
    await p.evaluate(() => { startLocal('solo', 0); TutorUI.toggle(); }); await sleep(250); const z = await at('#stick'), k = await at('#tutAll');
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: z.x, y: z.y, id: 1 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: z.x + 40, y: z.y, id: 1 }] }); await sleep(150); assert.equal(await p.evaluate(() => keys.size), 1);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: z.x + 40, y: z.y, id: 1 }, { ...k, id: 2 }] }); await p.evaluate(() => document.getElementById('tutAll').click()); await sleep(200);
    assert.deepEqual(await p.evaluate(() => [TutorUI.full(), keys.size, stick.id]), [true, 0, null].map((v, i) => (i === 1 ? 0 : v))); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await p.tap('#tutStop'); await sleep(100); assert.deepEqual(await p.evaluate(() => [TutorUI.active(), keys.size, stick.id]), [false, 0, null]);
    await p.evaluate(() => document.fullscreenElement && document.exitFullscreen()); await sleep(300); await p.setViewportSize({ width: 390, height: 844 }); await sleep(900); assert.equal(await p.evaluate(() => [...document.querySelectorAll('.pbtn.held')].length + keys.size), 0); assert.deepEqual(p.errs, []);
    await p.evaluate(() => { setCtl('classic'); startLocal('solo', 4); TutorUI.toggle(); }); await sleep(400); assert.equal(await p.evaluate(() => document.querySelector('.tut-lit')?.classList.contains('pbtn')), true, 'chế độ nút: sáng nút mũi tên');
  },
  async 'Tốc độ: phần hướng dẫn mỗi khung hình (CPU chậm 4 lần)'() {
    const p = await open(844, 390, { mobile: true }); const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await p.evaluate(() => { progress.tutorial = 7; startLocal('solo', 2); TutorUI.toggle(); }); await sleep(500);
    const r = await p.evaluate(async () => { const T = (f, n) => { const t = performance.now(); for (let i = 0; i < n; i++) f(); return (performance.now() - t) / n; }; const tut = T(() => { TutorUI.tick(1e-4, false); TutorUI.paint(); }, 300), base = T(() => draw(), 60); let n = 0; const t0 = performance.now(); await new Promise((ok) => { const f = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(f) : ok(); }; f(); }); return { tut: +tut.toFixed(3), base: +base.toFixed(3), fps: Math.round(n / 3) }; });
    console.log('     ms/khung (CPU ÷4): hướng dẫn', r.tut, '· draw() sẵn có', r.base, '· FPS', r.fps); assert.ok(r.tut < 4, 'hướng dẫn < 4 ms');
  },
  async 'Video Xem mẫu (T08 cả màn)'() {
    if (!OUT) return; const dir = path.join(OUT, '_v'), p = await open(960, 540, { video: dir }); await p.evaluate(() => { progress.tutorial = 7; startLocal('solo', 7); }); await sleep(600); await p.click('#btnHint'); await sleep(900); await p.click('#tutAll'); await p.waitForFunction(() => !TutorUI.active(), null, { timeout: 60000 }); await sleep(1200);
    const v = p.video(); await p.context().close(); fs.copyFileSync(await v.path(), path.join(OUT, 'demo-T08.webm')); fs.rmSync(dir, { recursive: true });
  },
};
(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 100; i++) try { await fetch(URL); break; } catch { await sleep(100); }
  browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })   /* vẽ bằng GPU: không có thì chỉ vài khung hình mỗi giây */;
  const names = Object.keys(TESTS).filter((n) => !only || n.includes(only));
  const one = async (n) => { const t = Date.now(); try { await TESTS[n](); console.log(`PASS ${n} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { bad++; console.log(`FAIL ${n}\n     ${String(e.stack).split('\n').slice(0, 6).join('\n     ')}`); } };
  try { const slow = names.filter((n) => n.startsWith('Tốc độ')), q = names.filter((n) => !slow.includes(n)); await Promise.all([0, 1, 2].map(async () => { while (q.length) await one(q.shift()); })); for (const n of slow) await one(n); } finally { await browser.close(); srv.kill(); }
  console.log(bad ? bad + ' FAIL' : 'TẤT CẢ PASS'); process.exitCode = bad ? 1 : 0;
})();
