'use strict';
// Quay video trọn một màn World 2 / 3 / 4: ghi chuỗi phím của lời giải (engine, Chơi cùng thiết bị), rồi phát lại TỪNG tick trong vòng lặp thật của trang game
// (engine, camera, HUD, trại của trình duyệt; không ghi trạng thái). Cuối màn bấm nút sang màn sau để kiểm tra nối màn.
// NODE_PATH=<node_modules có playwright-core> node tools/w2-video.js W2-02 <thư mục> [giây tối đa]   (thời gian thật, ~4–5 phút mỗi màn)
const { chromium } = require('playwright-core'), { spawn } = require('node:child_process'), path = require('node:path'), fs = require('node:fs'), assert = require('node:assert/strict');
const createClientEngine = require('../tests/helpers/client-engine'), { Driver } = require('../tests/helpers/driver'), LEVELS = require('../public/levels.js');
const [id, out, maxS = 420] = process.argv.slice(2), SOL = require(`../tests/helpers/${id.slice(0, 2).toLowerCase()}-solutions`), I = LEVELS.findIndex((l) => l.id === id), PORT = 4600 + (process.pid % 90);
(async () => {
  const e = createClientEngine({ startIndex: I }), rec = []; e.run('setSeed(5)'); e.reset(); const s0 = e.snapshot(), pv = s0.pv;
  const tap = { snapshot: e.snapshot, input: (w, h, j, s) => { (tap.f = tap.f || {})[w] = (h[0] ? 1 : 0) | (h[1] ? 2 : 0) | (j ? 4 : 0) | (s ? 8 : 0); e.input(w, h, j, s); }, step: (dt) => { rec.push(tap.f.bear * 16 + tap.f.tiger); e.step(dt); } };
  const d = new Driver([tap]); for (const z of SOL[id.replace('-', '_').toLowerCase()]({ extras: true }).zones) z(d); d.expectWon(I);
  fs.mkdirSync(out, { recursive: true }); let br; const srv = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT }, stdio: 'ignore' });
  try {
    await new Promise((r) => setTimeout(r, 900)); br = await chromium.launch(); const size = { width: 1280, height: 720 }, ctx = await br.newContext({ viewport: size, recordVideo: { dir: out, size: { width: 960, height: 540 } } }), p = await ctx.newPage(), errs = [];
    p.on('pageerror', (x) => errs.push(String(x))); await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(600);
    await p.evaluate(([I, rec, s0]) => {
      const S = window.step, N = window.input, un = (v) => [!!(v & 1), !!(v & 2), false]; window.__i = 0; window.input = () => {};
      window.step = (dt) => { if (window.__i < rec.length) { const v = rec[window.__i++], b = v >> 4, t = v & 15; N('bear', un(b), !!(b & 4), !!(b & 8)); N('tiger', un(t), !!(t & 4), !!(t & 8)); } S(dt); };
      window.__i = 1e9; startLocal('local', 0); setLevel(I); loadState(s0); window.__i = 0;   // cùng mã đầu màn với bản ghi
    }, [I, rec, s0]);
    assert.deepEqual(await p.evaluate(() => snapshot().pv), pv, 'khác biến thể mã');
    const t0 = Date.now(); let st;
    do { await p.waitForTimeout(500); st = await p.evaluate(() => ({ i: window.__i, won, id: L.id, dead: deathCount, items: Object.keys(ledger.got).length })); } while (!st.won && st.i < rec.length && Date.now() - t0 < maxS * 1000);
    await p.waitForTimeout(6000); let nx = '';
    if (st.won) { assert.equal(await p.evaluate(() => campOn), true, 'chưa vào khu cắm trại'); await p.screenshot({ path: path.join(out, id + '-trai.jpg'), type: 'jpeg', quality: 75 }); nx = await p.evaluate(() => { next(); return L.id; }); assert.equal(nx, LEVELS[I + 1].group === 'lab' ? LEVELS[0].id : LEVELS[I + 1].id); }
    const v = p.video(); await ctx.close(); fs.renameSync(await v.path(), path.join(out, id + '.webm'));
    console.log(id, st.won ? 'THẮNG trong trình duyệt, tới khu cắm trại, nối sang ' + nx : 'CHƯA THẮNG ' + JSON.stringify(st), `· ${((Date.now() - t0) / 1000).toFixed(0)} s · chết ${st.dead} · vật phẩm ${st.items}/${LEVELS[I].items.length}`, errs.join('|') || '· không lỗi trang'); process.exitCode = st.won && !errs.length ? 0 : 1;
  } finally { if (br) await br.close(); srv.kill(); }
})().catch((e) => { console.error(id, e); process.exit(1); });
