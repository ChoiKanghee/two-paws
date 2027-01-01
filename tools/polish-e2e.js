'use strict';
// Character Polish V2 trong Chromium (KHÔNG phải thiết bị thật): Online hai trang, 8 cỡ di động ngang + dọc, giảm chuyển động, đồ họa thấp, đo tốc độ trước / sau.
//   NODE_PATH=<node_modules có playwright-core> node tools/polish-e2e.js [thư mục bản cũ để so tốc độ]
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process'), path = require('node:path'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..'), OLD = process.argv[2], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/150.0.0.0 Mobile Safari/537.36';
let browser, ip = 0, bad = 0; const srv = [];
async function serve(root, port) { srv.push(spawn(process.execPath, [path.join(root, 'server.js')], { cwd: root, env: { ...process.env, PORT: String(port), TRUST_PROXY: '1' }, stdio: 'ignore' })); for (let i = 0; i < 100; i++) try { await fetch(`http://localhost:${port}/`); return; } catch { await sleep(100); } }
async function open({ w = 1280, h = 720, mobile, reduce, port = 4921, q = '' } = {}) {
  const c = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: reduce ? 'reduce' : 'no-preference', extraHTTPHeaders: { 'X-Forwarded-For': '10.8.0.' + ++ip }, ...(mobile ? { userAgent: ANDROID, hasTouch: true, isMobile: true, deviceScaleFactor: 3 } : {}) });
  const p = await c.newPage(); p.errs = []; p.on('pageerror', (e) => p.errs.push(String(e))); await p.goto(`http://localhost:${port}/${q}`);
  if (mobile) { await p.tap('#splash'); await p.waitForFunction(() => document.getElementById('splash').hidden && ktOrient.state() !== 'portrait-intro'); }
  await p.evaluate(() => {
    progress.tutorial = 7; window.go = (id, m = 'solo') => startLocal(m, levels.findIndex((l) => l.id === id));
    window.carry2 = () => { riding = true; tiger.x = bear.x + 11; tiger.y = bear.y - tiger.h; };
    window.log = { hearts: 0, waves: 0, max: 0, marks: 0 }; let h0 = null, w0 = false; const A = window.__artV5;   // theo dõi từng khung hình trong khi chơi thật
    const f = () => { if (A.heart) { const h = A.heart(); if (h && h !== h0) log.hearts++; h0 = h; const w = !!(A.pose(bear).wave || A.pose(tiger).wave); if (w && !w0) log.waves++; w0 = w; log.max = Math.max(log.max, A.live()); if (markerRole) log.marks++; } requestAnimationFrame(f); }; f();
  });
  return p;
}
async function room(q) {
  const a = await open({ q }), b = await open({ q }), post = (p, u, d) => p.evaluate(([u, d]) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then((r) => r.json()), [u, d]);
  const x = await post(a, '/api/create', { start: 0 }), y = await post(b, '/api/join', { code: x.code });
  await a.evaluate((x) => openRoom(roomFrom(x)), x); await b.evaluate((x) => openRoom(roomFrom(x)), y);
  for (const p of [a, b]) await p.waitForFunction(() => view === 'game' && roomReady && L.id === 'T01', null, { timeout: 8000 });
  return await a.evaluate(() => online.role) === 'bear' ? [a, b] : [b, a];
}
async function walk(p, who, to, jump) {   // giữ phím thật cho tới khi nhân vật tới chỗ; mạng trễ làm đi lố thì lần sau nhả phím sớm hơn đúng chừng đó
  const x = () => p.evaluate((w) => (w === 'bear' ? bear : tiger).x, who);
  let over = 0; for (let n = 0; n < 8; n++) {
    const d = to > await x() ? 1 : -1, k = d > 0 ? 'ArrowRight' : 'ArrowLeft'; let j = jump; await p.keyboard.down(k);
    for (let t = 0; t < 300 && (to - await x()) * d > 6 + over; t++) { if (j && Math.abs(await x() - j) < 30) { j = 0; await p.keyboard.down('ArrowUp'); await sleep(120); await p.keyboard.up('ArrowUp'); } await sleep(8); }
    await p.keyboard.up(k); await sleep(450); const e = (await x() - to) * d; if (Math.abs(e) < 20 || await p.evaluate(() => won)) return; over = Math.max(0, over + e);
  } throw new Error(`bot không đưa được ${who} tới ${to}, đang ở ${await x()}`);
}
const TESTS = {
  async 'Online (mạng thường): tim, chờ ở đích, mất mạng rồi nối lại, chơi lại, thắng'() { await online('', true); },
  async 'Online (RTT 250 ms, jitter 60, mất 2 %): không hạt giả, không lỗi'() { await online('?netsim=250,60,2', false); },
  async 'Di động 8 cỡ × ngang / dọc: mũi tên trong khung, không nằm dưới nút; đổi vai bằng nút thật'() {
    const VP = [[667, 375], [740, 360], [844, 390], [852, 393], [896, 414], [915, 412], [932, 430], [1024, 768]], all = [...VP, ...VP.map(([w, h]) => [h, w])];
    const one = async ([w, h]) => {
      const p = await open({ w, h, mobile: true });
      for (const ctl of ['joystick', 'classic']) for (const id of ['T02', 'W1-01']) {
        await p.evaluate(([id, ctl]) => { setCtl(ctl); go(id); fit(); }, [id, ctl]); await sleep(200);
        const before = await p.evaluate(() => soloRole); await p.tap('#swap'); assert.notEqual(await p.evaluate(() => soloRole), before);
        const r = await p.evaluate(() => { const out = []; for (const ride of [false, true]) for (const x of [16, 300, 880]) for (const who of ['bear', 'tiger']) { bear.x = x; tiger.x = Math.min(900, x + 120); riding = false; if (ride) carry2(); camX = 0;
          const [mx, my] = markSpot(who === 'bear' ? bear : tiger), g = ktRect(document.getElementById('game')), k = (g.right - g.left) / 960, X = g.left + mx * k, Y = g.top + my * k, W = document.documentElement.classList.contains('kt-rot') ? innerHeight : innerWidth;
          const under = ['#swap', '#stickRail', '.pad:not([hidden]) .jump', '.pad:not([hidden]) .sbtn', '#btnHint'].find((s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return false; const q = ktRect(e); return X > q.left && X < q.right && Y > q.top && Y < q.bottom; });
          if (X < 4 || X > W - 4 || under) out.push([ride, x, who, X | 0, Y | 0, under]); } riding = false; return out; });
        assert.deepEqual(r, [], `${w}x${h} ${ctl} ${id}`);
      }
      assert.deepEqual(p.errs, []); await p.context().close();
    };
    const q = [...all]; await Promise.all([1, 2, 3, 4].map(async () => { while (q.length) await one(q.shift()); }));
  },
  async 'Giảm chuyển động (hệ điều hành) và Đồ họa thấp'() {
    const p = await open({ reduce: true }); await p.evaluate(() => go('W1-01')); assert.equal(await p.evaluate(() => campOpts.motion), false);
    await sleep(200); const a = await p.evaluate(() => markSpot(bear)); await sleep(300); assert.deepEqual(await p.evaluate(() => markSpot(bear)), a);
    await p.keyboard.down('KeyW'); await sleep(100); await p.keyboard.up('KeyW'); await sleep(1100); assert.equal(await p.evaluate(() => log.max), 0, 'không có hạt tiếp đất'); assert.deepEqual(p.errs, []);
    const l = await open(); await l.evaluate(() => { viewOpts.gfx = 'low'; go('W1-01'); }); await l.keyboard.down('KeyW'); await sleep(100); await l.keyboard.up('KeyW'); await sleep(1100); const n = await l.evaluate(() => log.max); assert.ok(n >= 1 && n <= 6, 'hạt ' + n); assert.deepEqual(l.errs, []);
  },
  async 'Chết, hồi sinh, chơi lại, đổi màn, Xem mẫu trong Solo: không lỗi, mũi tên về đúng vai'() {
    const p = await open(); await p.evaluate(() => { go('T02'); swapRole(); kill(tiger, 'thử'); }); await sleep(300); await p.waitForFunction(() => !tiger.dead); await sleep(60); assert.equal(await p.evaluate(() => mark.m === tiger.motion && performance.now() - mark.t < 900), true, 'hồi sinh: hiện lại');
    await p.evaluate(() => { window.t0 = performance.now(); retry(); }); await p.waitForFunction(() => mark.t >= t0 && mark.m === tiger.motion, null, { timeout: 1000 }); await p.evaluate(() => TutorUI.play(true)); await sleep(1500); await p.evaluate(() => TutorUI.stop()); await sleep(60); assert.deepEqual(await p.evaluate(() => [markerRole, mark.m === tiger.motion]), ['tiger', true]);
    await p.evaluate(() => { for (const l of levels.filter((l) => /^(T0|W[1-4])/.test(l.id))) { go(l.id); for (let i = 0; i < 240; i++) { step(1 / 120); updateMotion(1 / 120); } draw(); } }); assert.deepEqual(p.errs, []);
  },
};
async function online(q, full) {
  const [b, t] = await room(q), both = [b, t], n = (k) => Promise.all(both.map((p) => p.evaluate((k) => log[k], k)));
  await walk(b, 'bear', 620, 345); await walk(t, 'tiger', 655, 345); await sleep(2300);
  assert.ok(await b.evaluate(() => checkpoint), 'chưa mở checkpoint · ' + JSON.stringify(await b.evaluate(() => [bear.x, bear.y, tiger.x, tiger.y].map(Math.round)))); assert.deepEqual(await n('hearts'), [1, 1], 'mỗi máy đúng một trái tim · ' + JSON.stringify(await Promise.all(both.map((p) => p.evaluate(() => [bear.x, bear.y + bear.h, tiger.x, tiger.y + tiger.h].map(Math.round)))))); assert.deepEqual(await n('marks'), [0, 0], 'Online không có mũi tên');
  await walk(t, 'tiger', 870); await sleep(3300 + (full ? 700 : 1500)); assert.deepEqual(await n('waves'), [1, 1], 'hai máy cùng thấy Hổ vẫy'); assert.ok(!(await b.evaluate(() => won)), 'chưa đủ hai bạn mà đã thắng');
  if (full) {
    await t.evaluate(() => { log.max = 0; }); await t.context().setOffline(true); await sleep(2500); await t.context().setOffline(false); await t.waitForFunction(() => networkReady && roomReady, null, { timeout: 20000 }); await sleep(800);
    assert.ok((await n('hearts')).every((h) => h === 1), 'nối lại không phát lại tim'); assert.ok(await t.evaluate(() => log.max) <= 6, 'nối lại không bắn loạt hạt');
  }
  await walk(b, 'bear', 840); for (const p of both) { await p.waitForFunction(() => won, null, { timeout: 6000 }); assert.equal(await p.evaluate(() => !!(window.__artV5.heart() || bear.motion.v5.wait || tiger.motion.v5.wait)), false, 'thắng: hết tim, hết chờ'); assert.deepEqual(p.errs, []); }
  if (full) { await b.click('#winNext'); for (const p of both) await p.waitForFunction(() => L.id === 'T02' && !won); await sleep(200); assert.equal(await t.evaluate(() => !!window.__artV5.heart()), false); }
}
async function perf() {   // chạy một mình, lần lượt, CPU chậm 4 lần
  const row = async (port) => {
    const p = await open({ w: 844, h: 390, mobile: true, port }), cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); const out = {};
    for (const id of ['W1-01', 'W2-01', 'W4-01']) {
      await p.evaluate((id) => go(id), id); await sleep(300);
      out[id] = await p.evaluate(async () => {
        const med = (f, n) => { const a = []; for (let i = 0; i < n; i++) { const t = performance.now(); for (let k = 0; k < 20; k++) f(); a.push((performance.now() - t) / 20); } return +a.sort((x, y) => x - y)[n >> 1].toFixed(3); };
        let n = 0; const t0 = performance.now(), gaps = []; let l = t0; await new Promise((ok) => { const f = (t) => { n++; gaps.push(t - l); l = t; if (n % 50 === 0) tap(); performance.now() - t0 < 3000 ? requestAnimationFrame(f) : ok(); }, tap = () => { for (const r of ['bear', 'tiger']) input(r, [false, false, false], true, false); }; requestAnimationFrame(f); });
        gaps.sort((a, b) => a - b); return { draw: med(draw, 15), motion: med(() => updateMotion(1 / 120), 25), chars: med(() => { animal(bear, true); animal(tiger, false); }, 25), fps: Math.round(n / 3), p95: +gaps[Math.floor(n * .95)].toFixed(1) };
      });
    }
    await cdp.send('HeapProfiler.collectGarbage'); out.heapMB = +(await p.evaluate(() => performance.memory.usedJSHeapSize / 1048576)).toFixed(1); await p.context().close(); return out;
  };
  for (const [n, port] of [['trước', 4922], ['sau  ', 4921]]) console.log('tốc độ', n, JSON.stringify(await row(port)));
}
(async () => {
  await Promise.all([serve(ROOT, 4921), OLD && serve(OLD, 4922)]);
  browser = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
  await Promise.all(Object.entries(TESTS).filter(([n]) => !process.env.ONLY || n.includes(process.env.ONLY)).map(async ([n, f]) => { const t = Date.now(); try { await f(); console.log(`PASS ${n} (${((Date.now() - t) / 1000).toFixed(1)} s)`); } catch (e) { bad++; console.log(`FAIL ${n}\n     ${String(e.stack).split('\n').slice(0, 14).join('\n     ')}`); } }));
  if (OLD) await perf();
  await browser.close(); srv.forEach((s) => s.kill()); process.exit(bad ? 1 : 0);
})();
