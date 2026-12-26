'use strict';
// Kiểm tra trải nghiệm di động bằng Chromium giả lập (KHÔNG phải thiết bị thật): đa chạm thật của trình duyệt (CDP touch), toàn màn hình, bàn phím số, joystick, layout.
// Dự án không có dependency nên Playwright lấy từ ngoài:  NODE_PATH=<thư mục node_modules có playwright-core> node tools/mobile-e2e.js [thư mục lưu ảnh]
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const PORT = 4870, URL = `http://localhost:${PORT}/`, OUT = process.argv[2];
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
if (OUT) fs.mkdirSync(OUT, { recursive: true });
let browser, ipN = 0, bad = 0; const log = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(w, h, { ios = false, url = URL, ctx = null, start = true, storage } = {}) {
  ctx ||= await browser.newContext({ viewport: { width: w, height: h }, userAgent: ios ? IPHONE : ANDROID, hasTouch: true, isMobile: true, deviceScaleFactor: 2, extraHTTPHeaders: { 'X-Forwarded-For': '10.7.0.' + ++ipN } });
  if (ios) await ctx.addInitScript(() => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; });   // iPhone: không có API cho trang web
  if (storage) await ctx.addInitScript((s) => { for (const k in s) localStorage.setItem(k, s[k]); }, storage);
  const p = await ctx.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e)));
  p.cdp = await ctx.newCDPSession(p); p.pts = new Map();
  p.touch = (type, id, x, y) => {   // tọa độ LOGIC của game → tọa độ màn hình khi giao diện xoay CSS. CDP: nhấc MỘT ngón = touchEnd chỉ kèm ngón đó
    if (type === 'touchEnd') { const pt = p.pts.get(id); p.pts.delete(id); return p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p.pts.size ? [pt] : [] }); }
    p.pts.set(id, p.rot ? { x: p.pw - y, y: x, id } : { x, y, id });
    return p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...p.pts.values()] });
  };
  p.dn = (...a) => p.touch('touchStart', ...a); p.mv = (...a) => p.touch('touchMove', ...a); p.lift = (id) => p.touch('touchEnd', id);
  p.sync = async () => { [p.rot, p.pw] = await p.evaluate(() => [document.documentElement.classList.contains('kt-rot'), innerWidth]); };
  p.at = (sel) => p.evaluate((s) => { const r = ktRect(document.querySelector(s)); return { x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.right - r.left, h: r.bottom - r.top }; }, sel);
  p.shot = (n) => OUT && p.screenshot({ path: path.join(OUT, n + '.jpg'), type: 'jpeg', quality: 72 });
  p.state = () => p.evaluate(() => ktOrient.state());
  p.keys = () => p.evaluate(() => [...keys].sort().join());
  p.is = async (want, why = '') => { for (let i = 0; i < 20 && await p.keys() !== want; i++) await sleep(15); assert.equal(await p.keys(), want, why); };   // trình duyệt dồn pointermove theo khung hình
  await p.goto(url); await p.waitForFunction(() => document.readyState === 'complete');
  if (start) { await p.tap('#spStart'); await p.waitForFunction(() => document.getElementById('splash').hidden); await p.waitForFunction(() => ktOrient.state() !== 'portrait-intro'); await p.sync(); }
  return p;
}
const solo = async (p, lv = 'adventure', m = 'solo') => { await p.evaluate(([g, m]) => { startLocal(m, levels.findIndex((l) => l.group === g)); }, [lv, m]); await sleep(250); await p.sync(); };
async function test(name, fn) {
  const t0 = Date.now();
  try { await fn(); log.push(`PASS ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); } catch (e) { bad++; log.push(`FAIL ${name}\n     ${String(e.stack).split('\n').slice(0, 6).join('\n     ')}`); }
  console.log(log.at(-1));
}
// Không tràn, không đè: joystick / kỹ năng / đổi nhân vật / nhảy tách nhau, nút nhảy không chạm khung chơi, trang không cuộn
const layout = (p) => p.evaluate(() => {
  const R = (s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return null; const r = ktRect(e); return r.right > r.left ? r : null; };
  const hit = (a, b) => a && b && a.left < b.right - .5 && b.left < a.right - .5 && a.top < b.bottom - .5 && b.top < a.bottom - .5;
  const rot = document.documentElement.classList.contains('kt-rot'), W = rot ? innerHeight : innerWidth, H = rot ? innerWidth : innerHeight, out = [], joy = document.getElementById('controls').classList.contains('joy');
  const pad = '.pad:not([hidden]) ', els = { stick: joy && R('#stick'), rail: joy && R('#stickRail'), jump: R(pad + '.jump'), skill: R(pad + '.sbtn'), swap: R('#swap'), game: R('#game') };
  for (const [k, r] of Object.entries(els)) if (r && (r.left < -.5 || r.top < -.5 || r.right > W + .5 || r.bottom > H + .5)) out.push(k + ' tràn màn');
  for (const [a, b] of [['stick', 'jump'], ['stick', 'skill'], ['stick', 'swap'], ['jump', 'skill'], ['jump', 'swap'], ['skill', 'swap'], ...(getComputedStyle(document.getElementById('hud')).position === 'absolute' ? [] : [['rail', 'game'], ['jump', 'game'], ['skill', 'game']])]) if (hit(els[a], els[b])) out.push(a + ' đè ' + b);
  for (const k of ['jump', 'skill', 'swap']) if (els[k] && Math.min(els[k].right - els[k].left, els[k].bottom - els[k].top) < 43.5) out.push(k + ' nhỏ hơn 44 px');
  if (getComputedStyle(document.getElementById('hud')).position === 'absolute' && W - (els.game.right - els.game.left) > 2 && H - (els.game.bottom - els.game.top) > 2) out.push('khung chơi lớn chưa chạm mép nào');
  if (scrollX || scrollY) out.push('trang bị cuộn');
  const g = els.game; return { out, gw: g.right - g.left, ratio: (g.right - g.left) / (g.bottom - g.top) };
});
const VP = [[360, 800], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932]];

const TESTS = {
  async 'Splash dọc → toàn màn hình → menu; thoát ra có gợi ý, bấm là vào lại'() {
    const p = await open(390, 844, { start: false });
    assert.equal(await p.locator('#splash').isVisible(), true); await p.shot('01-splash-portrait-390x844');
    await p.tap('#spStart'); await p.waitForFunction(() => document.getElementById('splash').hidden); assert.equal(await p.evaluate(() => ktOrient.isFs()), true);
    await sleep(300); if (await p.state() === 'portrait-intro') await p.shot('03-orientation-intro-390x844');
    await p.waitForFunction(() => ktOrient.state() !== 'portrait-intro'); await p.sync(); await p.shot('04-menu-after-splash'); assert.equal(await p.locator('#fsHint').isVisible(), false);
    await solo(p); const g0 = await p.evaluate(() => index);
    await p.evaluate(() => document.exitFullscreen()); await p.waitForSelector('#fsHint:not([hidden])'); await sleep(200); await p.shot('05-fullscreen-exit-hint-gameplay');
    assert.equal(await p.evaluate(() => view + index), 'game' + g0); await p.tap('#fsBack'); await p.waitForFunction(() => ktOrient.isFs() && document.getElementById('fsHint').hidden, null, { timeout: 3000 });   // gợi ý ẩn khi có fullscreenchange, trễ hơn isFs một nhịp
    assert.deepEqual(p.errs, []);
  },
  async 'Splash ngang thấp; iPhone (không có Fullscreen API) vào bình thường, không có nút toàn màn hình'() {
    const a = await open(667, 320, { start: false }); await a.shot('02-splash-landscape-667x320');
    const s = await a.at('#spStart'), n = await a.at('#spNote'); assert.ok(s.t >= 0 && n.b <= 320 && s.h >= 44, JSON.stringify([s, n]));
    const p = await open(390, 664, { ios: true, start: false }); assert.equal(await p.locator('#spNote').isVisible(), false); await p.shot('06-iphone-fallback-splash');
    await p.tap('#spStart'); await p.waitForFunction(() => ktOrient.state() === 'rotated-landscape'); assert.equal(await p.locator('#mFs').isVisible(), false); assert.equal(await p.locator('#fsHint').isVisible(), false); await p.shot('07-iphone-fallback-menu-css-rotated'); assert.deepEqual(p.errs, []);
  },
  async 'Bàn phím số: nhập, sai phòng giữ mã, dán, không focus ô nhập nào'() {
    const p = await open(844, 390); await p.tap('#mOnline'); await p.waitForFunction(() => !document.getElementById('joinRoom').disabled); await p.tap('#joinCode'); await p.waitForSelector('#keypad:not([hidden])');
    for (const k of '0045') await p.tap(`#kpKeys [data-k="${k}"]`); await p.shot('08-numeric-keypad-844x390'); assert.equal(await p.isDisabled('#kpJoin'), true);
    await p.tap('#kpKeys [data-k="del"]'); for (const k of '5829') await p.tap(`#kpKeys [data-k="${k}"]`);
    assert.equal(await p.inputValue('#joinCode'), '004582'); assert.notEqual(await p.evaluate(() => document.activeElement.tagName), 'INPUT', 'không focus ô nhập → không bật bàn phím hệ thống');
    await p.evaluate(() => { const b = document.getElementById('kpJoin'); b.click(); b.click(); }); await p.waitForFunction(() => /đã đóng/.test(document.getElementById('kpMsg').textContent)); await p.shot('09-numeric-keypad-error');
    assert.equal(await p.inputValue('#joinCode'), '004582'); assert.equal(await p.isDisabled('#kpJoin'), false);
    await p.evaluate(() => { navigator.clipboard.readText = async () => ' 826395 '; }); await p.tap('#kpPaste'); await sleep(50); assert.equal(await p.inputValue('#joinCode'), '826395');
    await p.evaluate(() => { navigator.clipboard.readText = async () => { throw new DOMException('x', 'NotAllowedError'); }; }); await p.tap('#kpPaste'); await sleep(50); assert.match(await p.textContent('#kpMsg'), /bộ nhớ tạm/); assert.equal(await p.inputValue('#joinCode'), '826395');
    assert.deepEqual(p.errs, []);
  },
  async 'Bàn phím số vừa màn ở mọi cỡ (ngang thật + xoay CSS, chiều cao 300)'() {
    await Promise.all([...VP.map(([w, h]) => [h, w]), ...VP, [667, 300], [320, 568]].map(async ([w, h]) => {
      const p = await open(w, h, { ios: true }); await p.evaluate(() => { showView('lobby'); openKeypad(); }); await p.sync();
      const c = await p.at('#kpCard'), k = await p.at('#kpKeys [data-k="0"]'), W = p.rot ? h : w, H = p.rot ? w : h;
      assert.ok(c.t >= 0 && c.b <= H && c.l >= 0 && c.r <= W && k.h >= 44 && k.w >= 44, `${w}x${h} ` + JSON.stringify([c, k]));
      if (w === 390) await p.shot('10-numeric-keypad-css-rotated-390x844'); await p.context().close();
    }));
  },
  async 'Joystick đa chạm thật (ngang + xoay CSS): chạy, nhảy, kỹ năng, đổi hướng, thả từng ngón'() {
    for (const [w, h, ios] of [[844, 390, false], [390, 844, true]]) {
      const p = await open(w, h, { ios }); await solo(p); const z = await p.at('#stick'), j = await p.at('.pad:not([hidden]) .jump'), y = z.b - 25, x = z.l + 120;
      const X = () => p.evaluate(() => bear.x), x0 = await X();
      await p.dn(1, x, y); await p.mv(1, x + 40, y); await p.is('KeyD'); await sleep(200); assert.ok(await X() > x0 + 10, 'Gấu chạy sang phải');
      await p.dn(2, j.x, j.y); await p.is('KeyD,KeyW'); await sleep(120); assert.equal(await p.evaluate(() => bear.grounded), false, 'vừa chạy vừa nhảy');
      await p.shot(ios ? '12-joystick-css-rotated-390x844' : '11-joystick-gameplay-844x390');
      await p.mv(1, x - 40, y - 60); await p.is('KeyA,KeyW', 'đổi hướng trên không'); await p.lift(2); await p.is('KeyA');
      for (let i = 0; i < 3; i++) { await p.dn(2, j.x, j.y); await p.is('KeyA,KeyW'); await p.lift(2); }
      await p.mv(1, x + 300, y - 200); await p.is('KeyD', 'ngón ra ngoài vùng vẫn lái'); await p.dn(3, x, y); await p.lift(3); await p.is('KeyD', 'ngón khác không chiếm');
      await p.lift(1); await p.is(''); assert.deepEqual(p.errs, []);
    }
  },
  async 'Tạm dừng, đổi nhân vật, blur, xoay máy khi đang giữ: không kẹt'() {
    const p = await open(844, 390); await solo(p); const z = await p.at('#stick'), x = z.l + 120, y = z.b - 25;
    const hold = async () => { await p.dn(1, x, y); await p.mv(1, x + 40, y); assert.notEqual(await p.keys(), ''); };
    for (const act of [() => { openPause(); closePause(); }, () => swapRole(), () => dispatchEvent(new Event('blur')), () => showView('menu'), null]) {
      await solo(p); await hold(); if (act) await p.evaluate(act); else { await p.setViewportSize({ width: 390, height: 844 }); await sleep(100); }
      await p.is('', String(act)); await p.lift(1); await p.is('');
    }
    assert.equal(await p.state(), 'rotated-landscape'); assert.deepEqual(p.errs, []);
  },
  async 'Cài đặt: đổi Joystick ↔ Nút bấm ngay trong màn, lưu qua tải lại; Classic đa chạm; cùng thiết bị giữ Classic'() {
    const p = await open(844, 390); await solo(p); await sleep(200); const pos = () => p.evaluate(() => [view, index].join()), g = await pos();
    await p.tap('#btnMenu'); await p.tap('#pSettings'); await sleep(100); await p.shot('13-mobile-control-settings'); await p.tap('#stCtl input[value=classic]'); await p.tap('#stDone'); await p.tap('#pResume'); await sleep(100);
    assert.equal(await pos(), g); assert.equal(await p.locator('#stick').isVisible(), false); await p.shot('14-classic-gameplay-844x390');
    const r = await p.at('.pad:not([hidden]) [data-key=KeyD]'), j = await p.at('.pad:not([hidden]) .jump'); await p.dn(1, r.x, r.y); await p.dn(2, j.x, j.y); await p.is('KeyD,KeyW'); await p.lift(2); await p.lift(1); await p.is('');
    const q = await open(844, 390, { ctx: p.context() }); await solo(q); assert.equal(await q.locator('#stick').isVisible(), false, 'nhớ sau khi tải lại');
    await q.evaluate(() => setCtl('joystick')); assert.equal(await q.locator('#stick').isVisible(), true); await solo(q, 'adventure', 'local'); assert.equal(await q.locator('#stick').isVisible(), false); assert.equal(await q.locator('.pbtn:visible').count(), 6); await q.shot('15-local-coop-keeps-classic'); assert.deepEqual([...p.errs, ...q.errs], []);
  },
  async 'Bố cục 12 cỡ máy + màn thấp: không đè, không tràn, khung chơi không nhỏ hơn Classic'() {
    await Promise.all([...VP, ...VP.map(([w, h]) => [h, w]), [667, 320], [568, 320], [1024, 768]].map(async ([w, h]) => {
      const p = await open(w, h, { ios: true });
      for (const lv of ['tutorial', 'adventure']) {
        await solo(p, lv); const joy = await layout(p); assert.deepEqual(joy.out, [], `${w}x${h} ${lv}`); assert.ok(Math.abs(joy.ratio - 960 / 470) < .02, 'méo ' + joy.ratio);
        if (lv === 'adventure' && ((w === 667 && h !== 667) || w === 360)) await p.shot(`16-small-viewport-${w}x${h}`);
        await p.evaluate(() => { setCtl('classic'); fit(); }); await sleep(80); const c = await layout(p); assert.ok(joy.gw >= c.gw - 1, `${w}x${h}: khung ${joy.gw} < Classic ${c.gw}`); await p.evaluate(() => setCtl('joystick'));
      }
      assert.deepEqual(p.errs, []); await p.context().close();
    }));
  },
  async 'Qua checkpoint: chữ góc phải không nằm dưới nút 💡, ở mọi cỡ máy'() {
    await Promise.all([[844, 390], [932, 430], [667, 375], [568, 320], [390, 844]].map(async ([w, h]) => {
      const p = await open(w, h, { ios: true }); await solo(p);
      const gap = () => p.evaluate(() => { const g = ktRect($('game')), b = ktRect($('btnHint')); return b.left - (g.left + (960 - 12 - hudPad[1]) * (g.right - g.left) / 960); });   // mép phải ô chữ → mép trái nút
      assert.ok(await gap() >= 0, `${w}x${h} lúc vào màn`);
      await p.evaluate(() => { checkpoint = true; deathCount = 3; }); await sleep(150);
      const d = await gap(); assert.ok(d >= 0, `${w}x${h}: nút đè chữ ${d.toFixed(0)} px`); await p.shot(`22-hud-after-checkpoint-${w}x${h}`); assert.deepEqual(p.errs, []); await p.context().close();
    }));
  },
  async 'Nút ↻: chưa có checkpoint về đầu màn, có rồi thì về checkpoint gần nhất (không chơi lại cả màn); thắng rồi mới chơi lại màn'() {
    const p = await open(844, 390); await solo(p); await p.evaluate(() => setLevel(levels.findIndex((l) => l.id === 'W1-02'))); await sleep(250); const again = async () => { await p.tap('#btnRestart'); const t = await p.textContent('#cTitle'); await p.tap('#cRestart'); await sleep(100); return t; };
    const x0 = await p.evaluate(() => { const x = bear.x; bear.x += 60; ledger.score.bear = 10; return x; }); assert.equal(await again(), 'Về đầu màn?'); assert.deepEqual(await p.evaluate(() => [bear.x, ledger.score.bear]), [x0, 10]);
    await p.evaluate(() => { [bear, tiger].forEach((q, i) => { q.x = L.spawns[0][i]; q.y = ground - q.h; q.vy = 0; }); }); await p.waitForFunction(() => checkpoint, null, { timeout: 3000 });
    await p.evaluate(() => { bear.x -= 150; ledger.score.bear = 20; }); assert.equal(await again(), 'Về checkpoint gần nhất?');
    const s = await p.evaluate(() => [Math.abs(bear.x + bear.w / 2 - cpList()[0]), checkpoint, ledger.score.bear, paused]); assert.ok(s[0] < 90, 'Gấu về cạnh checkpoint 1, lệch ' + s[0]); assert.deepEqual(s.slice(1), [true, 20, false]);
    await p.tap('#btnMenu'); await p.shot('23-pause-menu'); await p.tap('#pRestart'); assert.equal(await p.textContent('#cTitle'), 'Chơi lại từ đầu màn?'); await p.tap('#cRestart'); await sleep(100); assert.deepEqual(await p.evaluate(() => [checkpoint, ledger.score.bear]), [false, 0]);
    await solo(p, 'tutorial'); await p.evaluate(() => { won = true; }); await sleep(100); await p.evaluate(() => $('btnRestart').click()); assert.equal(await p.textContent('#cTitle'), 'Chơi lại từ đầu màn?'); assert.deepEqual(p.errs, []);
  },
  async 'Online: tạo phòng, mở link mời qua splash, một máy Joystick + một máy Classic, tải lại giữa trận'() {
    const a = await open(844, 390); await a.tap('#mOnline'); await a.waitForFunction(() => !document.getElementById('createRoom').disabled); await a.tap('#createRoom'); await a.waitForSelector('#lobbyRoom:not([hidden])'); const code = await a.textContent('#roomCodeText'); assert.match(code, /^\d{6}$/); await a.shot('17-room-invitation-host');
    const link = await a.evaluate(() => inviteUrl()); assert.equal(link, URL + '?room=' + code);
    const b = await open(390, 844, { ios: true, url: link, start: false, storage: { 'twopaws.controls.v1': 'classic' } }); await b.tap('#spStart'); await b.waitForFunction(() => ktOrient.state() === 'rotated-landscape'); await b.sync();
    assert.equal(await b.inputValue('#joinCode'), code); assert.match(await b.textContent('#lobbyMsg'), new RegExp(code)); await b.shot('18-room-invitation-guest'); assert.ok(!b.url().includes('room='));
    await b.waitForFunction(() => !document.getElementById('joinRoom').disabled); await b.tap('#joinRoom'); await b.waitForSelector('#lobbyRoom:not([hidden])');
    await a.waitForFunction(() => netSeen && seatsFull); await a.tap('.player.bear'); await b.waitForFunction(() => lobbyPick && lobbyPick.bear); await b.tap('.player.tiger'); await a.waitForSelector('#startRoom:not([disabled])'); await a.tap('#startRoom');
    for (const p of [a, b]) { await p.waitForFunction(() => view === 'game' && networkReady); await p.sync(); }
    assert.equal(await a.locator('#stick').isVisible(), true); assert.equal(await b.locator('#stick').isVisible(), false); await sleep(200);
    const sx = (p, r) => p.evaluate((r) => net.latest().game[r].x, r), a0 = await sx(b, 'bear'), t0 = await sx(a, 'tiger');
    const z = await a.at('#stick'), r = await b.at('.pad:not([hidden]) [data-key=ArrowRight]'); await a.dn(1, z.l + 120, z.b - 25); await a.mv(1, z.l + 165, z.b - 25); await b.dn(1, r.x, r.y); await sleep(500); await a.shot('19-online-joystick'); await b.shot('20-online-classic-css-rotated');
    assert.ok(await sx(b, 'bear') > a0 + 30, 'máy kia thấy Gấu chạy'); assert.ok(await sx(a, 'tiger') > t0 + 30, 'máy kia thấy Hổ chạy'); await b.lift(1);
    await a.evaluate(() => { stream.close(); lost(); }); await a.is('', 'mất kết nối khi đang giữ: thả'); await a.waitForFunction(() => networkReady, null, { timeout: 15000 }); await a.lift(1); await a.is('');
    const x1 = await sx(b, 'bear'); await sleep(300); assert.ok(Math.abs(await sx(b, 'bear') - x1) < 1, 'nối lại: không chạy tiếp');
    await a.reload(); await a.waitForSelector('#splash:not([hidden])'); await a.tap('#spStart'); await a.waitForFunction(() => view === 'game' && networkReady, null, { timeout: 15000 }); assert.equal(await a.evaluate(() => online.code), code, 'tải lại: về đúng phòng'); assert.deepEqual([...a.errs, ...b.errs], []);
  },
  async 'Máy tính: không splash, gõ mã bằng bàn phím, dán, Enter, điều khiển phím như cũ'() {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 }, extraHTTPHeaders: { 'X-Forwarded-For': '10.7.1.1' } }), p = await ctx.newPage(), errs = []; p.on('pageerror', (e) => errs.push(String(e))); await p.goto(URL);
    assert.equal(await p.locator('#splash').isVisible(), false); await p.click('#mOnline'); await p.waitForFunction(() => !document.getElementById('joinRoom').disabled); await p.click('#joinCode'); await p.keyboard.type('00a45x823'); assert.equal(await p.inputValue('#joinCode'), '004582'); assert.equal(await p.locator('#keypad').isVisible(), false);
    await p.keyboard.press('Backspace'); assert.equal(await p.inputValue('#joinCode'), '00458'); await p.keyboard.press('Enter'); assert.match(await p.textContent('#lobbyMsg'), /đúng 6 chữ số/);
    const paste = (t) => p.evaluate((t) => { const d = new DataTransfer(); d.setData('text/plain', t); document.getElementById('joinCode').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, t);
    await paste('8263951'); assert.equal(await p.inputValue('#joinCode'), '00458'); await paste(' 826395 '); assert.equal(await p.inputValue('#joinCode'), '826395'); await p.keyboard.press('Enter'); await p.waitForFunction(() => /đã đóng/.test(document.getElementById('lobbyMsg').textContent));
    await p.evaluate(() => openSettings()); assert.equal(await p.locator('#stCtl').isVisible(), false); await p.evaluate(() => { closeSettings(); startLocal('solo', levels.findIndex((l) => l.group === 'adventure')); });
    const x = await p.evaluate(() => bear.x); await p.keyboard.down('d'); await sleep(200); await p.keyboard.down('Space'); assert.equal(await p.evaluate(() => [...keys].sort().join()), 'KeyD,KeyW'); await p.keyboard.up('Space'); await p.keyboard.up('d'); assert.ok(await p.evaluate(() => bear.x) > x + 10); assert.equal(await p.locator('#controls').isVisible(), false);
    if (OUT) await p.screenshot({ path: path.join(OUT, '21-desktop-regression-1366x768.jpg'), type: 'jpeg', quality: 72 }); assert.deepEqual(errs, []);
  },
};

(async () => {
  const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TRUST_PROXY: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    await new Promise((ok) => srv.stdout.once('data', ok));
    browser = await chromium.launch({ channel: 'chrome' });
    const list = Object.entries(TESTS).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY));
    await Promise.all([0, 1, 2].map(async () => { while (list.length) await test(...list.shift()); }));   // ba luồng: nhanh mà không làm nghẽn máy (đo chuyển động theo thời gian thật)
  } finally { await browser?.close(); srv.kill(); }
  console.log(bad ? bad + ' FAIL' : 'Tất cả PASS'); process.exit(bad ? 1 : 0);
})();
