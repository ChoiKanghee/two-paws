'use strict';
// Gameplay v2 qua mạng thật: server.js + hai client HTTP/SSE ở W2-01 (màn đầu World 2, bản 16 khu).
// Kiểm tra: tạo phòng thẳng ở W2-01 (màn đầu nhóm); snapshot có đủ puzzle, mini game, sổ điểm; khu A chơi bằng input gửi qua mạng
// (Gấu đẩy hộp, leo hộp lên gờ; Hổ lên bục gạt cần; cùng tới cờ 1), hai client thấy cùng trạng thái; Retry sau cờ 1 không đổi sổ điểm.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const LEVELS = require('../public/levels.js');

const PORT = 4300 + Math.floor(Math.random() * 150);
const I = LEVELS.findIndex((l) => l.id === 'W2-01');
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

describe('Online: W2-01 qua server thật', () => {
  let b, t, cb, ct, seq = Date.now() * 1000;
  const cred = (who) => (who === 'bear' ? { code: b.code, token: b.token } : { code: b.code, token: t.token });
  const g = () => cb.last().game;
  const W = { bear: 62, tiger: 40 }, H = { bear: 88, tiger: 48 };
  const x = (who) => g()[who].x + W[who] / 2, feet = (who) => g()[who].y + H[who];
  const R = [false, true, false], L = [true, false, false], N = [false, false, false];
  async function send(who, held, jump = false) { await post('input', { ...cred(who), frames: [{ seq: ++seq, held, jump, skill: false, rev: cb.last().rev }] }); }
  // Giữ phím (gửi lại mỗi ~100 ms như client thật) tới khi cond; jump: nhấn nhảy ở khung đầu.
  async function holdUntil(who, held, cond, ms, what, jump = false) {
    const t0 = Date.now(); let first = true;
    while (!cond()) {
      if (Date.now() - t0 > ms) assert.fail(what + ': ' + JSON.stringify(g()[who]));
      await send(who, held, jump && first); first = false;
      const t1 = Date.now(); while (!cond() && Date.now() - t1 < 100) await wait(10);
    }
    await send(who, N);
  }
  // Đi sang phải; bị chặn (đứng yên trên đất) thì nhấn nhảy, như người chơi gặp bậc.
  async function climb(who, to, cond, what) {
    const t0 = Date.now(); let last = null;
    while (!cond()) {
      if (Date.now() - t0 > 9000) assert.fail(what + ': ' + JSON.stringify(g()[who]));
      const p = g()[who], stuck = last !== null && Math.abs(p.x - last) < 0.5 && p.grounded; last = p.x;
      await send(who, x(who) < to ? R : N, stuck);
      await wait(100);
    }
    await send(who, N); await wait(150);
  }
  async function walk(who, to) { const right = x(who) < to; await holdUntil(who, right ? R : L, () => (right ? x(who) >= to : x(who) <= to), 9000, `${who} không tới ${to}`); await wait(150); }

  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
    const r = await post('create', { start: I });
    assert.equal(r.status, 200, 'không tạo được phòng ở W2-01');
    b = r.body; t = (await post('join', { code: b.code })).body;
    cb = stream({ code: b.code, token: b.token }); ct = stream({ code: b.code, token: t.token });
    assert.ok(await until(() => cb.last()?.ready && ct.last()?.ready), 'phòng không sẵn sàng');
  });
  after(() => { cb?.req.destroy(); ct?.req.destroy(); child?.kill(); });

  it('phòng bắt đầu ở W2-01: đủ puzzle, Coin Rush đang chờ, sổ điểm trống; server đang chạy đá rơi', async () => {
    assert.equal(g().index, I);
    assert.equal(g().pz.length, LEVELS[I].puzzles.length); assert.equal(g().mn.ph, 'idle');
    assert.deepEqual(g().ledger.score, { bear: 0, tiger: 0, team: 0 });
    const t0 = cb.last().tick; await wait(400);
    assert.ok(cb.last().tick > t0, 'server không tick');
  });

  it('khu A qua mạng: Gấu đẩy hộp + leo lên gờ, Hổ gạt cần, cùng tới cờ 1; hai client cùng trạng thái', async () => {
    await holdUntil('bear', R, () => g().xb[0].x >= 599.5, 9000, 'Gấu không đẩy hộp tới gờ');
    await walk('bear', 560);
    await holdUntil('bear', R, () => g().bear.grounded && Math.abs(feet('bear') - 350) < 2, 3000, 'Gấu không lên hộp', true);
    await holdUntil('bear', R, () => g().bear.grounded && Math.abs(feet('bear') - 280) < 2, 3000, 'Gấu không lên gờ', true);
    await walk('bear', 720);
    // Hổ: đi tới, gặp hộp/gờ thì nhảy; đứng dưới bục rồi nhảy lên chạm cần gạt
    await climb('tiger', 735, () => g().tiger.grounded && Math.abs(feet('tiger') - 280) < 2 && x('tiger') >= 725, 'Hổ không lên gờ');
    await holdUntil('tiger', N, () => g().lv[0], 3000, 'Hổ không chạm cần gạt', true);
    assert.ok(await until(() => g().tiger.grounded, 2000));
    await walk('tiger', 915); await walk('bear', 860);
    assert.ok(await until(() => g().cpHit[0], 3000), 'cờ 1 chưa bật');
    assert.equal(g().deathCount, 0);
    assert.ok(g().ledger.got['a-crys-b'], 'Gấu chưa nhặt pha lê trên gờ');
    await wait(200);
    const a = cb.last(), c = ct.msgs.find((m) => m.tick === a.tick);
    assert.ok(c, 'Hổ không nhận snapshot cùng tick');
    assert.deepEqual(c.game, a.game, 'hai client lệch trạng thái');
  });

  it('Retry sau cờ 1: về chỗ hồi sinh, sổ điểm và cần gạt giữ nguyên', async () => {
    const before = JSON.stringify(g().ledger);
    await post('retry', cred('tiger')); await wait(300);
    assert.equal(JSON.stringify(g().ledger), before);
    assert.equal(g().lv[0], true);
    assert.ok(Math.abs(g().bear.x - LEVELS[I].spawns[0][0]) < 1 && Math.abs(g().tiger.x - LEVELS[I].spawns[0][1]) < 1);
  });
});
