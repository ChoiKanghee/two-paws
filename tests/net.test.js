'use strict';
// Server Online (v0.5): hàng đợi input theo frame, snapshot 60 Hz có tick/st/rev/ack, /api/diag. Chạy server thật + hai client HTTP/SSE.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const LEVELS = require('../public/levels.js');

const PORT = 3800 + Math.floor(Math.random() * 150);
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
function get(p) { return new Promise((ok, bad) => http.get({ port: PORT, path: p }, (res) => { let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok(JSON.parse(b))); }).on('error', bad)); }
function stream(cred) {
  const out = { msgs: [], req: null };
  out.req = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams(cred) }, (res) => {
    let buf = '';
    res.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('data: ')) out.msgs.push({ t: Date.now(), ...JSON.parse(m.slice(6)) }); } });
  });
  out.last = () => out.msgs[out.msgs.length - 1];
  return out;
}
const adv = LEVELS.findIndex((l) => l.group === 'adventure');

describe('Online: hàng đợi input + snapshot nhịp mô phỏng', () => {
  let bear, tiger, cb, ct;
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    bear = (await post('create', { start: adv })).body; tiger = (await post('join', { code: bear.code })).body;
    cb = stream({ code: bear.code, token: bear.token }); ct = stream({ code: bear.code, token: tiger.token });
    for (let i = 0; i < 50 && !(ct.last() && ct.last().ready); i++) await wait(50);
  });
  after(() => { cb?.req.destroy(); ct?.req.destroy(); child?.kill(); });

  it('snapshot có tick, st (ms mô phỏng), rev, ack; nhịp ≈ 60/s và st tăng đều 1000/60 ms', async () => {
    const n0 = ct.msgs.length, t0 = Date.now(); await wait(1000);
    const got = ct.msgs.slice(n0), dt = (Date.now() - t0) / 1000, rate = got.length / dt;
    assert.ok(rate > 45 && rate < 75, 'nhịp snapshot ' + rate);
    const m = got[got.length - 1]; assert.ok(m.ready && Number.isInteger(m.tick) && m.st === m.tick * 1000 / 120 && typeof m.rev === 'number' && m.ack && 'tiger' in m.ack);
    for (let i = 1; i < got.length; i++) assert.equal(got[i].tick - got[i - 1].tick, 2, 'tick phải tăng 2 mỗi snapshot 60 Hz');
  });
  it('hai lần nhấn nhảy liền nhau trong MỘT gói đều được áp (nhảy rồi nhảy kép), ack bằng seq cuối; gói gửi lại không áp lần nữa', async () => {
    const base = Date.now() * 1000;
    const f = (k, jump) => ({ seq: base + k, held: [false, false, false], jump, skill: false });
    const r = await post('input', { code: bear.code, token: tiger.token, frames: [f(1, true), f(2, true)] });
    assert.equal(r.status, 200); assert.equal(r.body.seq, base + 2);
    await wait(400);
    const s = ct.last();
    assert.equal(s.game.tiger.aj, 1, 'cú nhảy thứ hai (nhảy kép) bị gộp mất'); assert.equal(s.ack.tiger, base + 2);
    const before = s.game.tiger.vy;
    await post('input', { code: bear.code, token: tiger.token, frames: [f(1, true), f(2, true)] });   // gói gửi lại / đến trễ: trùng seq
    await post('input', { code: bear.code, token: tiger.token, frames: [f(1, true)] });
    await wait(60);
    const d = await get('/api/diag'); assert.ok(d.inDup >= 3, 'frame trùng phải bị bỏ: ' + d.inDup);
    assert.ok(ct.last().game.tiger.vy >= before - 1, 'nhảy thêm do frame trùng');
  });
  it('hàng đợi dài (bắt kịp 2–3 frame/tick): hai lần nhảy liền nhau vẫn thành nhảy rồi nhảy kép, không bị gộp trong một tick', async () => {
    await post('reset', { code: bear.code, token: bear.token }); await wait(400);
    const base = Date.now() * 1000 + 100;
    const f = (k, jump) => ({ seq: base + k, held: [false, false, false], jump, skill: false });
    const frames = [f(1, true), f(2, true), ...[3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map((k) => f(k, false))];   // 14 frame: hàng đợi > 12 → bắt kịp 3 frame/tick
    const r = await post('input', { code: bear.code, token: tiger.token, frames });
    assert.equal(r.status, 200);
    await wait(500);
    const s = ct.last();
    assert.equal(s.game.tiger.aj, 1, 'hai cú nhảy bị gộp thành một khi hàng đợi dài (mất Nhảy kép)');
    assert.equal(s.ack.tiger, base + 14);
  });
  it('frame gửi trước Reset/Retry nhưng đến muộn (rev cũ) bị bỏ: nhảy cũ không được áp vào màn vừa reset; frame rev mới vẫn chạy', async () => {
    await post('reset', { code: bear.code, token: bear.token }); await wait(300);
    const rev = ct.last().rev, base = Date.now() * 1000 + 500, d0 = (await get('/api/diag')).inStale;
    const f = (k, r) => ({ seq: base + k, held: [false, false, false], jump: true, skill: false, rev: r });
    const stale = await post('input', { code: bear.code, token: tiger.token, frames: [f(1, rev - 1)] });
    assert.equal(stale.status, 200); assert.equal(stale.body.seq, base + 1, 'frame cũ vẫn được xác nhận để client ngừng gửi lại');
    await wait(250);
    assert.ok(ct.last().game.tiger.grounded && ct.last().game.tiger.aj === 0, 'nhảy cũ đã bị áp vào màn mới');
    assert.equal((await get('/api/diag')).inStale, d0 + 1);
    await post('input', { code: bear.code, token: tiger.token, frames: [f(2, rev)] });
    await wait(150);
    assert.ok(!ct.last().game.tiger.grounded, 'frame rev mới phải được áp (Hổ nhảy)');
  });
  it('input định dạng cũ (một frame, không `frames`) vẫn chạy; frame sai định dạng bị 400', async () => {
    const r = await post('input', { code: bear.code, token: bear.token, held: [false, true, false], jump: false, seq: Date.now() * 1000 });
    assert.equal(r.status, 200);
    assert.equal((await post('input', { code: bear.code, token: bear.token, frames: [{ seq: 1, held: [1, 0, 0], jump: false }] })).status, 400);
    assert.equal((await post('input', { code: bear.code, token: bear.token, frames: new Array(40).fill({ seq: 1, held: [false, false, false], jump: false }) })).status, 400);
    assert.equal((await post('input', { code: bear.code, token: bear.token, frames: 'x' })).status, 400);
    await post('input', { code: bear.code, token: bear.token, held: [false, false, false], jump: false, seq: Date.now() * 1000 + 5 });
  });
  it('reset / retry tăng rev (client xóa bộ đệm nội suy); /api/diag trả số đo server', async () => {
    const rev0 = ct.last().rev; await post('reset', { code: bear.code, token: bear.token }); await wait(100);
    assert.ok(ct.last().rev > rev0, 'rev không tăng sau reset');
    const d = await get('/api/diag');
    assert.equal(d.tickHz, 120); assert.equal(d.snapHz, 60); assert.ok(d.ticksPerSec > 100 && d.ticksPerSec < 140, 'tick/s ' + d.ticksPerSec); assert.ok(d.avgSnapBytes > 100 && d.avgSnapBytes < 4000);
  });
  it('mất kết nối của một người: game tạm dừng (ready=false, rev tăng) rồi nối lại tiếp tục', async () => {
    const rev0 = ct.last().rev; cb.req.destroy(); await wait(300);
    assert.equal(ct.last().ready, false); assert.ok(ct.last().rev > rev0);
    cb = stream({ code: bear.code, token: bear.token }); for (let i = 0; i < 40 && !ct.last().ready; i++) await wait(50);
    assert.equal(ct.last().ready, true);
  });
});
