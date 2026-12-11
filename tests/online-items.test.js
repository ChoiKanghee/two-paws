'use strict';
// Gameplay v2 · M2 qua mạng thật: server.js + hai client HTTP/SSE ở màn V01 (Gameplay Lab v2, có vật phẩm).
// Kiểm tra: server quyết định nhặt; hai client thấy CÙNG sổ điểm; gói input gửi lại / trùng seq không nhân đôi; trường lạ trong input (điểm tự khai) bị bỏ qua;
// Retry giữ điểm, Restart xóa; client nối lại (SSE mới) nhận đúng sổ, không cộng lại.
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

describe('Online: vật phẩm và sổ điểm do server quyết định (V01)', () => {
  let b, t, cb, ct, seq = Date.now() * 1000;
  const frame = (held, rev, extra = {}) => ({ seq: ++seq, held, jump: false, skill: false, rev, ...extra });
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    b = (await post('create', { start: V01 })).body; t = (await post('join', { code: b.code })).body;
    cb = stream({ code: b.code, token: b.token }); ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => cb.last()?.ready && ct.last()?.ready), 'phòng không sẵn sàng');
  });
  after(() => { cb?.req.destroy(); ct?.req.destroy(); child?.kill(); });

  it('Gấu đi qua quả rừng: server ghi cho Gấu; hai client cùng thấy một sổ ở cùng tick', async () => {
    assert.equal(ct.last().game.index, V01);
    const rev = ct.last().rev;
    await post('input', { code: b.code, token: b.token, frames: [frame([false, true, false], rev)] });
    assert.ok(await until(() => ct.last().game.ledger.got.berry1), 'server không ghi nhặt quả rừng');
    await post('input', { code: b.code, token: b.token, frames: [frame([false, false, false], rev)] });
    await wait(300);
    const c = ct.last(), a = cb.msgs.find((m) => m.tick === c.tick) || cb.last();
    assert.equal(c.game.ledger.got.berry1, 'bear');
    assert.ok(c.game.ledger.score.bear >= 10);
    if (a.tick === c.tick) assert.deepEqual(a.game.ledger, c.game.ledger, 'hai client thấy sổ điểm khác nhau');
  });

  it('gói gửi lại (trùng seq) và trường "điểm" tự khai trong input không làm đổi điểm', async () => {
    const s0 = JSON.stringify(ct.last().game.ledger.score), rev = ct.last().rev;
    const f = frame([false, false, false], rev, { score: 9999, ledger: { score: { bear: 9999 } } });
    const r1 = await post('input', { code: b.code, token: b.token, frames: [f, f] });
    const r2 = await post('input', { code: b.code, token: b.token, frames: [f] });
    assert.equal(r1.status, 200); assert.equal(r2.status, 200);
    await wait(300);
    assert.equal(JSON.stringify(ct.last().game.ledger.score), s0);
  });

  it('Retry giữ sổ; client nối lại (SSE mới) nhận đúng sổ, không cộng lại; Restart xóa sổ', async () => {
    const s0 = JSON.stringify(ct.last().game.ledger);
    await post('retry', { code: b.code, token: b.token }); await wait(300);
    assert.equal(JSON.stringify(ct.last().game.ledger), s0, 'Retry làm đổi sổ');
    ct.req.destroy();
    ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => ct.last()?.ready), 'nối lại không sẵn sàng');
    assert.equal(JSON.stringify(ct.last().game.ledger), s0, 'nối lại làm đổi sổ');
    await post('reset', { code: b.code, token: b.token }); await wait(300);
    assert.deepEqual(ct.last().game.ledger.score, { bear: 0, tiger: 0, team: 0 });
    assert.deepEqual(ct.last().game.ledger.got, {});
  });
});
