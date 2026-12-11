'use strict';
// Online hai client thật (server thật, HTTP + SSE) cho màn đầu Obstacle Lab (L01) và Terrain Lab (R01):
// tạo phòng đúng màn, hai người nhận cùng snapshot, input của cả hai được áp và xác nhận, retry/reset tăng rev, không lỗi/đứng.
// Lời giải đầy đủ từng màn chạy trên engine của server ở tests/obstacles.test.js và tests/terrain.test.js (Driver, so khớp client/server mỗi tick);
// bài này kiểm tra phần MẠNG của từng màn (khởi tạo màn, chuỗi snapshot, hàng đợi input, ack, rev).
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const LEVELS = require('../public/levels.js');

const PORT = 3950 + Math.floor(Math.random() * 40);
let child, ipN = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function post(p, body, ip) {
  return new Promise((ok, bad) => {
    const data = JSON.stringify(body), req = http.request({ port: PORT, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip } }, (res) => {
      let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(b || '{}') }));
    });
    req.on('error', bad); req.end(data);
  });
}
function stream(cred, ip) {
  const out = { msgs: [], req: null };
  out.req = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams(cred), headers: { 'X-Forwarded-For': ip } }, (res) => {
    let buf = '';
    res.on('data', (c) => { buf += c; let i; while ((i = buf.indexOf('\n\n')) >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('data: ')) out.msgs.push(JSON.parse(m.slice(6))); } });
  });
  out.last = () => out.msgs[out.msgs.length - 1];
  return out;
}

// Server chỉ cho tạo phòng ở màn ĐẦU của mỗi nhóm (GROUP_STARTS); các màn sau chỉ tới được bằng cách thắng màn trước (action next). Vì vậy qua mạng thật ở đây chỉ vào được L01 và R01;
// L02–L12 / R02–R06 chạy bằng engine của server (cùng game-core) trong tests/obstacles.test.js và tests/terrain.test.js — xem docs/MILESTONE-REPORT.md.
const targets = LEVELS.map((l, i) => ({ l, i })).filter(({ l, i }) => /lab$/.test(l.group) && (i === 0 || LEVELS[i - 1].group !== l.group));

describe('Online hai client: màn đầu Obstacle Lab (L01) và Terrain Lab (R01)', () => {
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TRUST_PROXY: '1' }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
  });
  after(() => child?.kill());

  it('mạng thật vào được đúng 4 màn đầu nhóm: L01, R01, V01 (Gameplay Lab v2) và V05 (Lab mini game)', () => assert.deepEqual(targets.map((t) => t.l.id), ['L01', 'R01', 'V01', 'V05']));

  for (const { l, i } of targets) {
    it(`${l.id}: tạo phòng, hai client cùng thấy màn, input hai bên được áp + ack, retry/reset tăng rev`, async () => {
      const ip = '10.9.' + Math.floor(++ipN / 200) + '.' + (ipN % 200);
      const b = (await post('create', { start: i }, ip)).body, t = (await post('join', { code: b.code }, ip)).body;
      assert.ok(b.token && t.token, 'không tạo/vào được phòng: ' + JSON.stringify([b, t]));
      const cb = stream({ code: b.code, token: b.token }, ip), ct = stream({ code: b.code, token: t.token }, ip);
      try {
        for (let k = 0; k < 60 && !(cb.last()?.ready && ct.last()?.ready); k++) await wait(50);
        const s0 = ct.last();
        assert.ok(s0 && s0.ready, 'phòng không sẵn sàng');
        assert.equal(s0.game.index, i, 'sai màn'); assert.equal(s0.game.ob.length, (l.obstacles || []).length, 'số obstacle lệch dữ liệu màn');
        const x0 = { bear: s0.game.bear.x, tiger: s0.game.tiger.x }, base = Date.now() * 1000 + i * 100, rev0 = s0.rev;
        const f = (k, role) => ({ seq: base + k, held: [false, true, false], jump: false, skill: false, rev: rev0 });
        await Promise.all([post('input', { code: b.code, token: b.token, frames: [f(1)] }, ip), post('input', { code: b.code, token: t.token, frames: [f(1)] }, ip)]);
        await wait(600);
        const a = cb.last(), c = ct.last();
        assert.equal(a.ack.bear, base + 1); assert.equal(c.ack.tiger, base + 1);
        assert.ok(c.game.bear.x > x0.bear + 5 || c.game.bear.x === x0.bear, 'Gấu vỡ trạng thái');
        assert.ok(c.game.tiger.x > x0.tiger + 5 || c.game.tiger.x === x0.tiger, 'Hổ vỡ trạng thái');
        assert.ok(c.game.bear.x !== x0.bear || c.game.tiger.x !== x0.tiger, 'input của hai bên không có tác dụng');
        // hai client cùng nhận cùng một chuỗi trạng thái ở cùng tick
        const same = a.tick === c.tick ? a : cb.msgs.find((m) => m.tick === c.tick);
        if (same) assert.deepEqual(same.game, c.game, 'hai client thấy trạng thái khác nhau ở cùng tick');
        for (let k = 1; k < ct.msgs.length; k++) assert.ok(ct.msgs[k].tick > ct.msgs[k - 1].tick, 'tick lùi');
        await post('retry', { code: b.code, token: b.token }, ip); await wait(250);
        assert.ok(ct.last().rev > rev0, 'retry không tăng rev');
        const rev1 = ct.last().rev;
        await post('reset', { code: b.code, token: b.token }, ip); await wait(250);
        assert.ok(ct.last().rev > rev1, 'reset không tăng rev'); assert.equal(ct.last().game.index, i, 'reset đổi màn');
        assert.equal(ct.last().game.deathCount, 0);
      } finally { cb.req.destroy(); ct.req.destroy(); await post('leave', { code: b.code, token: t.token }, ip).catch(() => {}); await post('leave', { code: b.code, token: b.token }, ip).catch(() => {}); }
    });
  }
});
