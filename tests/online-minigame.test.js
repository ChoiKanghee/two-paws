'use strict';
// Gameplay v2 · M4 qua mạng thật: server.js + hai client HTTP/SSE ở V05 (Lab mini game, Coin Rush).
// Kiểm tra: cả hai cùng vào ván; hai client thấy cùng phase/đồng hồ; một người mất kết nối → server ngừng tick (đồng hồ ván dừng), nối lại chơi tiếp
// đúng giờ (không đặt lại); kết quả chốt một lần và Retry không cộng lại; mất kết nối quá 5 giây → hủy ván, không thưởng, về chỗ vào.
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

const V05 = LEVELS.findIndex((l) => l.id === 'V05');
const W = { bear: 62, tiger: 40 }, AX = LEVELS[V05].mini.arena;

describe('Online: Coin Rush do server điều khiển (V05)', () => {
  let b, t, cb, ct, seq = Date.now() * 1000;
  const cred = (who) => (who === 'bear' ? { code: b.code, token: b.token } : { code: b.code, token: t.token });
  const g = () => cb.last().game;   // Gấu luôn kết nối; Hổ sẽ rớt mạng trong test
  const x = (who) => g()[who].x + W[who] / 2;
  async function send(who, held) { await post('input', { ...cred(who), frames: [{ seq: ++seq, held, jump: false, skill: false, rev: cb.last().rev }] }); }
  const R = [false, true, false], L = [true, false, false], N = [false, false, false];
  async function holdUntil(who, held, cond, ms, what) {
    const t0 = Date.now();
    while (!cond()) {
      if (Date.now() - t0 > ms) assert.fail(what + ': ' + JSON.stringify({ x: x(who), mn: g().mn }));
      await send(who, held);
      const t1 = Date.now(); while (!cond() && Date.now() - t1 < 100) await wait(10);
    }
    await send(who, N);
  }
  async function walk(who, to) { const right = x(who) < to; await holdUntil(who, right ? R : L, () => (right ? x(who) >= to : x(who) <= to), 9000, `${who} không tới ${to}`); await wait(120); }
  async function enter() {
    if (!g().cpHit[0]) { await walk('bear', 250); await walk('tiger', 260); }
    await walk('bear', 520); await walk('tiger', 610);
    assert.ok(await until(() => g().mn.ph === 'run', 6000), 'không vào được ván');
  }
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    b = (await post('create', { start: V05 })).body; t = (await post('join', { code: b.code })).body;
    cb = stream({ code: b.code, token: b.token }); ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => cb.last()?.ready && ct.last()?.ready), 'phòng không sẵn sàng');
  });
  after(() => { cb?.req.destroy(); ct?.req.destroy(); child?.kill(); });

  it('cả hai vào ván; hai client thấy cùng phase và đồng hồ ở cùng tick', async () => {
    assert.equal(g().index, V05);
    await enter();
    await wait(200);
    const a = cb.last(), c = ct.msgs.find((m) => m.tick === a.tick) || ct.last();
    if (c.tick === a.tick) assert.deepEqual(c.game.mn, a.game.mn);
    assert.equal(a.game.mn.ph, 'run');
  });

  it('Hổ rớt mạng giữa ván: đồng hồ dừng; nối lại chơi tiếp đúng giờ, không đặt lại', async () => {
    await walk('bear', AX + 170);
    ct.req.destroy();
    assert.ok(await until(() => cb.last().ready === false, 2000), 'server không thấy Hổ rớt mạng');
    const t1 = g().mn.t, tick1 = cb.last().tick;
    await wait(1500);
    assert.equal(g().mn.t, t1, 'đồng hồ ván vẫn chạy khi thiếu người');
    assert.equal(cb.last().tick, tick1);
    assert.equal(g().mn.ph, 'run');
    ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => ct.last()?.ready), 'nối lại không sẵn sàng');
    assert.equal(ct.last().game.mn.ph, 'run');
    assert.ok(Math.abs(ct.last().game.mn.t - t1) < .2, 'nối lại làm đặt lại đồng hồ');
  });

  it('hết giờ: kết quả chốt một lần, hai client cùng sổ; Retry không cộng lại', async () => {
    assert.ok(await until(() => g().mn.ph === 'end', 32000), 'ván không kết thúc');
    const led = JSON.stringify(g().ledger);
    assert.ok(g().ledger.minis.rush1, 'không ghi kết quả');
    assert.equal(g().ledger.mini.bear, g().ledger.minis.rush1.b * 10);
    assert.ok(await until(() => g().mn.ph === 'idle', 4000));
    await wait(200);
    assert.equal(JSON.stringify(ct.last().game.ledger), JSON.stringify(g().ledger));
    await post('retry', cred('bear')); await wait(300);
    assert.equal(JSON.stringify(g().ledger.mini), JSON.stringify(JSON.parse(led).mini), 'Retry làm đổi điểm mini');
  });

  it('mất kết nối quá 5 giây giữa ván: server hủy ván, không thưởng, cả hai về chỗ vào; nối lại thấy đúng', async () => {
    await post('reset', cred('bear')); await wait(300);
    assert.deepEqual(g().ledger.minis, {});
    await enter();
    await walk('bear', AX + 170);
    ct.req.destroy();
    assert.ok(await until(() => g().mn.ph === 'idle', 9000), 'server không hủy ván');
    assert.deepEqual(g().ledger.minis, {}); assert.deepEqual(g().ledger.mini, { bear: 0, tiger: 0 });
    assert.ok(g().bear.x < AX && g().tiger.x < AX, 'không về chỗ vào');
    ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => ct.last()?.ready));
    assert.equal(ct.last().game.mn.ph, 'idle');
  });
});
