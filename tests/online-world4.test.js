'use strict';
// World 4 qua mạng thật: server.js + hai client HTTP/SSE ở W4-01 (màn đầu World 4; server chỉ cho tạo phòng ở màn đầu nhóm). Cùng khuôn online-world3.
// Kiểm tra: tạo phòng ở W4-01; snapshot có trạng thái chướng ngại World 4 (ván đường chìm, van, bè, chốt) + biến thể (pv) do SERVER chọn;
// bùn lầy do server quyết định (Hổ trong bùn không nhảy được, đi chậm; Gấu nhảy thấp); hai client thấy cùng trạng thái cùng tick;
// Retry giữ nguyên biến thể và sổ điểm.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const LEVELS = require('../public/levels.js');

const PORT = 4460 + Math.floor(Math.random() * 150);
const I = LEVELS.findIndex((l) => l.id === 'W4-01');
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

describe('Online: W4-01 qua server thật', () => {
  let b, t, cb, ct, seq = Date.now() * 1000;
  const cred = (who) => (who === 'bear' ? { code: b.code, token: b.token } : { code: b.code, token: t.token });
  const g = () => cb.last().game;
  const W = { bear: 62, tiger: 40 }, H = { bear: 88, tiger: 48 };
  const x = (who) => g()[who].x + W[who] / 2, feet = (who) => g()[who].y + H[who];
  const R = [false, true, false], L = [true, false, false], N = [false, false, false];
  async function send(who, held, jump = false) { await post('input', { ...cred(who), frames: [{ seq: ++seq, held, jump, skill: false, rev: cb.last().rev }] }); }
  async function holdUntil(who, held, cond, ms, what, jump = false) {
    const t0 = Date.now(); let first = true;
    while (!cond()) {
      if (Date.now() - t0 > ms) assert.fail(what + ': ' + JSON.stringify(g()[who]));
      await send(who, held, jump && first); first = false;
      const t1 = Date.now(); while (!cond() && Date.now() - t1 < 100) await wait(10);
    }
    await send(who, N);
  }
  async function walk(who, to) { const right = x(who) < to; await holdUntil(who, right ? R : L, () => (right ? x(who) >= to : x(who) <= to), 12000, `${who} không tới ${to}`); await wait(150); }

  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    const r = await post('create', { start: I });
    assert.equal(r.status, 200, 'không tạo được phòng ở W4-01');
    b = r.body; t = (await post('join', { code: b.code })).body;
    cb = stream({ code: b.code, token: b.token }); ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => cb.last()?.ready && ct.last()?.ready), 'phòng không sẵn sàng');
  });
  after(() => { cb?.req.destroy(); ct?.req.destroy(); child?.kill(); });

  it('phòng bắt đầu ở W4-01: đủ trạng thái chướng ngại World 4, biến thể do server chọn (đường chìm, van, Raft Race), sổ điểm trống; server đang tick', async () => {
    assert.equal(g().index, I);
    assert.equal(g().ob.length, LEVELS[I].obstacles.length);
    assert.deepEqual(Object.keys(g().pv).sort(), ['w4a-d-map', 'w4a-e-valve', 'w4a-fly', 'w4a-race']);
    assert.deepEqual(ct.last().game.pv, g().pv, 'hai client nhận khác biến thể');
    assert.deepEqual(g().ledger.score, { bear: 0, tiger: 0, team: 0 });
    const t0 = cb.last().tick; await wait(400);
    assert.ok(cb.last().tick > t0, 'server không tick');
  });

  it('bùn lầy qua mạng: Hổ trong bùn không nhảy được và đi chậm; Gấu vẫn nhảy được (thấp); hai client cùng trạng thái', async () => {
    await walk('tiger', 400);
    const x0 = x('tiger'), t0 = cb.last().tick;
    await holdUntil('tiger', R, () => cb.last().tick - t0 >= 120, 4000, 'không đủ 1 giây');   // server mô phỏng 120 Hz
    const v = (x('tiger') - x0) / ((cb.last().tick - t0) / 120);
    assert.ok(v > 20 && v < 240 * 0.5, `Hổ trong bùn đi ${v.toFixed(0)} px/s`);
    await send('tiger', N, true); await wait(400);
    assert.ok(g().tiger.grounded && Math.abs(feet('tiger') - 400) < 1, 'Hổ nhảy được trong bùn');
    await walk('bear', 250);
    let top = 400; await send('bear', N, true);
    const t1 = Date.now(); while (Date.now() - t1 < 900) { top = Math.min(top, feet('bear')); await wait(15); }
    assert.ok(400 - top > 30 && 400 - top < 75, `Gấu nhảy trong bùn cao ${400 - top}`);
    assert.equal(g().deathCount, 0);
    await wait(200);
    const a = cb.last(), c = ct.msgs.find((m) => m.tick === a.tick);
    assert.ok(c, 'Hổ không nhận snapshot cùng tick');
    assert.deepEqual(c.game, a.game, 'hai client lệch trạng thái');
  });

  it('Retry: về chỗ hồi sinh, biến thể và sổ điểm giữ nguyên', async () => {
    const pv = JSON.stringify(g().pv), led = JSON.stringify(g().ledger);
    await post('retry', cred('tiger')); await wait(300);
    assert.equal(JSON.stringify(g().pv), pv, 'Retry đổi biến thể');
    assert.equal(JSON.stringify(g().ledger), led);
    assert.ok(x('bear') < 200 && x('tiger') < 200, 'Retry không về chỗ hồi sinh đầu màn');
  });
});
