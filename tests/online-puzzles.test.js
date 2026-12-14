'use strict';
// Gameplay v2 · M3 qua mạng thật: server.js + hai client HTTP/SSE. Phòng mở ở V01 (đầu nhóm Lab v2), qua V01 rồi sang V02 (P01 Mật mã).
// Kiểm tra: server xác nhận nhập theo vai và vị trí thật (Gấu bước lên nút không nhập), Gấu đứng đọc → bảng mã sáng ở cả hai client;
// Hổ nhập bằng phím thật qua mạng → cửa mở; hai client thấy cùng trạng thái puzzle và điểm đội; nối lại giữ nguyên; Retry không thưởng lần hai.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const LEVELS = require('../public/levels.js');

const PORT = 4100 + Math.floor(Math.random() * 150);
const V01 = LEVELS.findIndex((l) => l.id === 'V01');
let child;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function post(p, body) {
  return new Promise((ok, bad) => {
    const data = JSON.stringify(body), req = http.request({ port: PORT, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
      let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(b || '{}') }));
    });
    req.on('error', bad); req.end(data);
  });
}
function stream(cred) {
  const out = { msgs: [], req: null };
  out.req = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams(cred) }, (res) => {
    let buf = '';
    res.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('data: ')) out.msgs.push(JSON.parse(m.slice(6))); } });
  });
  out.last = () => out.msgs[out.msgs.length - 1];
  return out;
}
async function until(fn, ms = 5000) { const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return true; await wait(30); } return false; }

const V02 = LEVELS.findIndex((l) => l.id === 'V02');
const W = { bear: 62, tiger: 40 };

describe('Online: puzzle do server quyết định (V02 Mật mã)', () => {
  let b, t, cb, ct, seq = Date.now() * 1000;
  const cred = (who) => (who === 'bear' ? { code: b.code, token: b.token } : { code: b.code, token: t.token });
  const g = () => ct.last().game;
  const x = (who) => g()[who].x + W[who] / 2;
  async function send(who, held, jump = false) { await post('input', { ...cred(who), frames: [{ seq: ++seq, held, jump, skill: false, rev: ct.last().rev }] }); }
  const R = [false, true, false], L = [true, false, false], N = [false, false, false];
  // Client thật gửi frame liên tục khi giữ phím (server nhả phím của người im lặng quá lâu): gửi lại mỗi 100 ms tới khi đạt điều kiện.
  async function holdUntil(who, held, cond, ms, what, jump = false) {
    const t0 = Date.now(); let first = true;
    while (!cond()) {
      if (Date.now() - t0 > ms) assert.fail(what + ': ' + JSON.stringify({ x: x(who), idx: g().index, keys: g().keys }));
      await send(who, held, first && jump); first = false;
      const t1 = Date.now(); while (!cond() && Date.now() - t1 < 100) await wait(10);
    }
    await send(who, N);
  }
  async function walk(who, to) {
    const right = x(who) < to;
    await holdUntil(who, right ? R : L, () => (right ? x(who) >= to : x(who) <= to), 8000, `${who} không tới ${to}`);
    await wait(150);
  }
  // Nhảy và thả phím hướng khi tâm qua `to` (canh theo snapshot của server, như người chơi nhìn màn hình).
  async function hop(dirKey, to) {
    const right = dirKey === R;
    await holdUntil('tiger', dirKey, () => (right ? x('tiger') >= to : x('tiger') <= to), 3000, 'Hổ không bay tới ' + to, true);
    assert.ok(await until(() => g().tiger.grounded, 3000)); await wait(150);
  }
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    b = (await post('create', { start: V01 })).body; t = (await post('join', { code: b.code })).body;
    cb = stream({ code: b.code, token: b.token }); ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => cb.last()?.ready && ct.last()?.ready), 'phòng không sẵn sàng');
    // qua V01: cùng tới cờ rồi tới lửa trại, sang V02
    await walk('bear', 790); await walk('tiger', 800);
    await walk('bear', 870); await holdUntil('tiger', R, () => g().won, 6000, 'không qua được V01');
    await post('next', cred('bear'));
    assert.ok(await until(() => g().index === V02 && cb.last().game.index === V02), 'không sang V02');
  });
  after(() => { cb?.req.destroy(); ct?.req.destroy(); child?.kill(); });

  it('Gấu bước qua nút ký hiệu: server không nhận (chỉ Hổ được nhập); Gấu đứng đọc → bảng mã sáng ở cả hai client', async () => {
    await walk('bear', 740); assert.equal(g().pz[0].in, '', 'server nhận nút từ Gấu');
    await walk('bear', 350);
    assert.equal(g().pz[0].lit, true); assert.equal(g().pz[0].in, '');
    await wait(100);
    assert.equal(cb.last().game.pz[0].lit, true);
  });

  it('Hổ nhập ▲ ● ■ bằng phím qua mạng: cửa mở, +100 điểm đội; hai client cùng trạng thái', async () => {
    await walk('tiger', 440); await hop(R, 606); assert.equal(g().pz[0].in, '1');
    await walk('tiger', 720); assert.equal(g().pz[0].in, '12');
    await walk('tiger', 655); await hop(L, 512);
    assert.equal(g().pz[0].ok, true);
    assert.equal(g().ledger.score.team, 100);
    await wait(200);
    const c = ct.last(), a = cb.msgs.find((m) => m.tick === c.tick) || cb.last();
    assert.deepEqual(a.game.pz, c.game.pz); assert.deepEqual(a.game.ledger, c.game.ledger);
  });

  it('nối lại (SSE mới) giữ puzzle đã giải; Retry (chưa có cờ) bắt giải lại nhưng không thưởng lần hai', async () => {
    ct.req.destroy(); ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => ct.last()?.ready), 'nối lại không sẵn sàng');
    assert.equal(g().pz[0].ok, true); assert.equal(g().ledger.score.team, 100);
    await post('retry', cred('tiger')); await wait(300);
    assert.equal(g().pz[0].ok, false); assert.equal(g().ledger.score.team, 100);
    await walk('tiger', 440); await hop(R, 606); await walk('tiger', 720); await walk('tiger', 655); await hop(L, 512);
    assert.equal(g().pz[0].ok, true);
    assert.equal(g().ledger.score.team, 100, 'giải lại sau Retry được thưởng lần hai');
    assert.deepEqual(g().ledger.brain, { bear: 0, tiger: 3 });
  });

  it('Phase 7 · rớt mạng GIỮA lúc nhập mã (đã nhập 1/3): nối lại SSE thấy đúng chuỗi dở ở cả hai client, nhập tiếp mở được cửa, không thưởng trùng', async () => {
    await post('retry', cred('tiger')); await wait(300);
    assert.equal(g().pz[0].ok, false); assert.equal(g().pz[0].in, '');
    await walk('tiger', 440); await hop(R, 606); assert.equal(g().pz[0].in, '1');
    ct.req.destroy(); await wait(1200);   // Hổ mất kết nối 1,2 giây (dưới ngưỡng hủy)
    assert.equal(cb.last().game.pz[0].in, '1', 'server làm mất chuỗi dở khi Hổ rớt mạng');
    ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => ct.last()?.ready), 'nối lại không sẵn sàng');
    assert.equal(g().pz[0].in, '1'); assert.equal(g().pz[0].ok, false);
    assert.ok(await until(() => cb.last().tick >= ct.last().tick), 'client Gấu không theo kịp');
    assert.deepEqual(cb.last().game.pz[0].in, g().pz[0].in);
    await walk('tiger', 720); assert.equal(g().pz[0].in, '12');
    await walk('tiger', 655); await hop(L, 512);
    assert.equal(g().pz[0].ok, true); assert.equal(g().ledger.score.team, 100, 'rớt mạng rồi giải được thưởng lần hai');
  });
});
