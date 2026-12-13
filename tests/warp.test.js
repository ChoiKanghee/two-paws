'use strict';
// Lối tắt nội bộ warpGoal (engine): chỉ khi Hổ đang ngồi trên đầu Gấu → cả hai tới lửa trại, qua màn ngay.
// Chạy HAI engine (server game-core + client public/*.js) với cùng input thật, so snapshot. Kiểm tra: không cưỡi thì từ chối;
// sau khi dùng: thắng, hai bạn ở vùng đích, sổ điểm không cộng thêm; màn sau phải làm lại (không tự áp sang màn kế); Online qua server.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const LEVELS = require('../public/levels.js');

const I = LEVELS.findIndex((l) => l.id === 'W2-01');
const pair = () => [createGame(undefined, I), createClientEngine({ startIndex: I })];
const tick = (es, t, jump) => { for (const e of es) { e.input('bear', [false, false, false], false, false); e.input('tiger', [t === 'L', t === 'R', false], jump, false); e.step(1 / 120); } };
// Hổ tự đi tới Gấu rồi nhảy lên đầu (input thật, không đặt trạng thái)
function ride(es) {
  for (let k = 0; k < 600 && !es[0].snapshot().riding; k++) {
    const s = es[0].snapshot(), d = s.bear.x + 31 - (s.tiger.x + 20);
    tick(es, d > 0 ? 'R' : 'L', Math.abs(d) < 90 && s.tiger.grounded);
  }
  assert.equal(es[0].snapshot().riding, true, 'Hổ chưa lên được đầu Gấu');
}
const warp = (e) => (e.warpGoal ? e.warpGoal() : e.run('warpGoal()'));

describe('warpGoal: Hổ trên đầu Gấu → về lửa trại', () => {
  it('không cưỡi: từ chối, không đổi gì', () => {
    const es = pair(); tick(es, '', false);
    const before = JSON.stringify(es[0].snapshot());
    for (const e of es) assert.equal(warp(e), false);
    assert.equal(JSON.stringify(es[0].snapshot()), before);
  });
  it('đang cưỡi: thắng ngay ở vùng đích; server và client giống nhau; không cộng điểm', () => {
    const es = pair(); ride(es);
    const led = JSON.stringify(es[0].snapshot().ledger);
    for (const e of es) assert.equal(warp(e), true);
    for (let i = 0; i < 60; i++) tick(es, '', false);
    const a = es[0].snapshot(), b = es[1].snapshot();
    assert.deepStrictEqual(b, a, 'server và client lệch nhau');
    assert.equal(a.won, true); assert.equal(a.index, I); assert.equal(a.riding, true);
    const G = LEVELS[I].goal, cx = (p, w) => p.x + w / 2;
    assert.ok(cx(a.bear, 62) >= G && cx(a.bear, 62) <= G + 120 && cx(a.tiger, 40) >= G && cx(a.tiger, 40) <= G + 120, 'không ở vùng đích');
    assert.equal(JSON.stringify(a.ledger), led, 'lối tắt không được cộng điểm');
    for (const e of es) assert.equal(warp(e), false, 'đã thắng thì không dùng lại');
  });
  it('sang màn kế: phải làm lại (vừa vào màn chưa cưỡi → từ chối)', () => {
    const es = pair(); ride(es); for (const e of es) warp(e);
    for (const e of es) e.next();
    assert.equal(es[0].snapshot().index, I + 1); assert.equal(es[0].snapshot().won, false);
    for (const e of es) assert.equal(warp(e), false);
    ride(es); for (const e of es) assert.equal(warp(e), true);
    tick(es, '', false); assert.equal(es[0].snapshot().won, true);
  });
});

describe('warpGoal qua server (Online)', () => {
  const PORT = 4600 + Math.floor(Math.random() * 120);
  let child;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const post = (p, body) => new Promise((ok, bad) => {
    const data = JSON.stringify(body), req = http.request({ port: PORT, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json' } }, (res) => {
      let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(b || '{}') }));
    });
    req.on('error', bad); req.end(data);
  });
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
  });
  after(() => child?.kill());
  it('chưa đủ hai người → 409; đủ người nhưng Hổ không ở trên đầu Gấu → ok:false', async () => {
    const b = (await post('create', { start: I })).body;
    assert.equal((await post('warp', { code: b.code, token: b.token })).status, 409);
    const t = (await post('join', { code: b.code })).body;
    const ev = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams({ code: b.code, token: b.token }) }, (r) => r.resume());
    const ev2 = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams({ code: b.code, token: t.token }) }, (r) => r.resume());
    await wait(300);
    const r = await post('warp', { code: b.code, token: t.token });
    assert.equal(r.status, 200); assert.equal(r.body.ok, false);
    ev.destroy(); ev2.destroy();
  });
});
