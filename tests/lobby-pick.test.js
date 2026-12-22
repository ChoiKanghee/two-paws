'use strict';
// Phòng chọn nhân vật (máy chủ thật, HTTP + SSE): chọn, đổi, giành nhân vật, bắt đầu, rời phòng, gửi lại rid sau khi đổi chỗ.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http'), path = require('node:path');
const { spawn } = require('node:child_process');

const PORT = 4730 + Math.floor(Math.random() * 60);
let child, ipN = 0;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function post(p, body, ip = '10.1.0.1') {
  return new Promise((ok, bad) => {
    const req = http.request({ port: PORT, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip } }, (res) => {
      let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(b || '{}') }));
    });
    req.on('error', bad); req.end(JSON.stringify(body));
  });
}
function stream(info) {   // giữ snapshot mới nhất
  const s = { last: null, ended: false };
  s.req = http.get({ port: PORT, path: '/api/events?' + new URLSearchParams({ code: info.code, token: info.token }) }, (res) => {
    let b = ''; res.on('data', (c) => { b += c; let i; while ((i = b.indexOf('\n\n')) >= 0) { s.last = JSON.parse(b.slice(6, i)); b = b.slice(i + 2); } }); res.on('end', () => { s.ended = true; });
  });
  s.req.on('error', () => {});
  return s;
}
async function until(fn) { for (let i = 0; i < 100; i++) { if (fn()) return; await wait(20); } assert.fail('hết giờ: ' + fn); }
async function room(extra = {}) {
  const ip = '10.1.1.' + ++ipN, a = (await post('create', { start: 0, pick: true, ...extra }, ip)).body, b = (await post('join', { code: a.code }, ip)).body;
  const sa = stream(a), sb = stream(b);
  await until(() => sa.last?.players.bear && sa.last.players.tiger && sb.last);
  return { a, b, sa, sb, pick: (who, role) => post('pick', { code: who.code, token: who.token, role }), start: (who) => post('start', { code: who.code, token: who.token }) };
}

describe('Phòng chọn nhân vật', () => {
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TRUST_PROXY: '1' }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
  });
  after(() => child?.kill());

  it('đủ hai người vẫn ở lại phòng, game chưa chạy', async () => {
    const { sa } = await room(); await wait(300);
    assert.equal(sa.last.ready, false); assert.equal(sa.last.tick, 0); assert.deepEqual(sa.last.pick, { bear: false, tiger: false });
    assert.equal(sa.last.guest, true); assert.equal(sa.last.host, 'bear'); assert.equal(sa.last.you, 'bear');
  });
  it('chủ phòng chọn Hổ, khách nhận Gấu, bắt đầu: input đi đúng nhân vật', async () => {
    const { a, b, sa, sb, pick, start } = await room();
    assert.equal((await pick(a, 'tiger')).status, 200); await until(() => sa.last.you === 'tiger' && sb.last.you === 'bear');
    assert.equal(sa.last.host, 'tiger');
    assert.equal((await start(a)).status, 409, 'khách chưa chọn');
    await pick(b, 'bear');
    assert.equal((await start(b)).status, 403, 'khách không được bắt đầu');
    assert.equal((await start(a)).status, 200); await until(() => sa.last.ready && sb.last.ready && sa.last.tick > 5);
    assert.equal(sa.last.pick, undefined);
    const x0 = { bear: sa.last.game.bear.x, tiger: sa.last.game.tiger.x };
    await post('input', { code: b.code, token: b.token, seq: 1, held: [false, true, false], jump: false }); await until(() => sa.last.game.bear.x !== x0.bear);
    assert.equal(sa.last.ack.bear, 1); assert.equal(sa.last.ack.tiger, 0);
    assert.equal((await pick(a, 'bear')).status, 409, 'đã bắt đầu thì không đổi nữa');
    assert.equal((await start(a)).status, 200, 'bấm Bắt đầu hai lần vô hại');
    assert.equal((await post('resume', { code: a.code, token: a.token })).body.role, 'tiger');
  });
  it('không giành được nhân vật bạn kia đã chọn; bỏ chọn thì lấy được', async () => {
    const { a, b, sa, pick } = await room();
    await pick(a, 'bear'); assert.equal((await pick(b, 'bear')).status, 409);
    await pick(a, null); assert.equal((await pick(b, 'bear')).status, 200);
    await until(() => sa.last.you === 'tiger'); assert.deepEqual(sa.last.pick, { bear: true, tiger: false });
    assert.equal((await pick(b, 'cat')).status, 400);
  });
  it('khách rời sau khi đổi chỗ: phòng còn, người mới vào đúng chỗ trống', async () => {
    const { a, b, sa, pick } = await room();
    await pick(a, 'tiger'); await pick(b, 'bear'); await post('leave', { code: b.code, token: b.token });
    await until(() => sa.last.guest === false); assert.deepEqual(sa.last.pick, { bear: false, tiger: true });
    assert.equal((await post('join', { code: a.code })).body.role, 'bear');
  });
  it('chủ phòng rời khi đang giữ Hổ: phòng đóng', async () => {
    const { a, b, sb, pick } = await room();
    await pick(a, 'tiger'); await post('leave', { code: a.code, token: a.token });
    await until(() => sb.ended); assert.equal((await post('resume', { code: b.code, token: b.token })).status, 404);
  });
  it('gửi lại create cùng rid sau khi đổi chỗ: vẫn đúng token chủ phòng, vai mới', async () => {
    const rid = 'ab'.repeat(16), { a, pick } = await room({ rid });
    await pick(a, 'tiger');
    assert.deepEqual((await post('create', { start: 0, pick: true, rid })).body, { code: a.code, role: 'tiger', token: a.token });
  });
  it('một người mất kết nối: chưa bắt đầu được, lựa chọn vẫn giữ', async () => {
    const { a, b, sa, sb, pick, start } = await room();
    await pick(a, 'tiger'); await pick(b, 'bear'); sb.req.destroy();
    await until(() => !sa.last.players.bear); assert.equal(sa.last.players.tiger, true);
    assert.equal((await start(a)).status, 409); assert.deepEqual(sa.last.pick, { bear: true, tiger: true });
  });
  it('create không có pick (client cũ): đủ hai người là vào game', async () => {
    const { sa } = await room({ pick: undefined }); await until(() => sa.last.ready); assert.equal(sa.last.pick, undefined);
  });
});
