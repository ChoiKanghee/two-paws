'use strict';
// RC v0.6.0 · BUG-04: tạo / vào phòng gửi lại an toàn bằng `rid` (máy chủ thật, HTTP + SSE).
// Gửi lại cùng rid → cùng chỗ / cùng token; rid khác hoặc không có rid → luật cũ (phòng đã đủ → 409); chỉ có mã phòng không lấy được token.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = 4600 + Math.floor(Math.random() * 120);
let child;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rid = () => crypto.randomBytes(16).toString('hex');
function post(p, body, ip) {
  return new Promise((ok, bad) => {
    const data = JSON.stringify(body), req = http.request({ port: PORT, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json', ...(ip ? { 'X-Forwarded-For': ip } : {}) } }, (res) => {
      let b = ''; res.on('data', (c) => (b += c)); res.on('end', () => ok({ status: res.statusCode, body: JSON.parse(b || '{}') }));
    });
    req.on('error', bad); req.end(data);
  });
}
const rooms = () => new Promise((ok) => http.get({ port: PORT, path: '/api/diag' }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => ok(JSON.parse(b).rooms)); }));

describe('Online: tạo / vào phòng gửi lại an toàn (rid)', () => {
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TRUST_PROXY: '1' }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
  });
  after(() => child?.kill());

  it('create gửi lại cùng rid → cùng phòng, cùng token, không tạo phòng thứ hai', async () => {
    const n0 = await rooms(), id = rid();
    const a = await post('create', { start: 0, rid: id }, '10.0.0.1'), b = await post('create', { start: 0, rid: id }, '10.0.0.1');
    assert.equal(a.status, 200); assert.equal(b.status, 200);
    assert.deepEqual(b.body, a.body);
    assert.equal(await rooms(), n0 + 1);
  });
  it('create không có rid / rid sai dạng → như cũ (mỗi lần một phòng)', async () => {
    const n0 = await rooms();
    const a = await post('create', { start: 0 }, '10.0.0.2'), b = await post('create', { start: 0, rid: 'abc' }, '10.0.0.2'), c = await post('create', { start: 0, rid: 'abc' }, '10.0.0.2');
    assert.notEqual(a.body.code, b.body.code); assert.notEqual(b.body.code, c.body.code);
    assert.equal(await rooms(), n0 + 3);
  });
  it('join gửi lại cùng rid → cùng token; rid khác / không rid → 409 phòng đã đủ', async () => {
    const host = (await post('create', { start: 0 }, '10.0.0.3')).body, id = rid();
    const t1 = await post('join', { code: host.code, rid: id }, '10.0.0.4'), t2 = await post('join', { code: host.code, rid: id }, '10.0.0.5');
    assert.equal(t1.status, 200); assert.equal(t2.status, 200);
    assert.equal(t2.body.token, t1.body.token); assert.equal(t2.body.role, 'tiger');
    assert.equal((await post('join', { code: host.code, rid: rid() }, '10.0.0.6')).status, 409, 'rid khác không lấy được chỗ');
    assert.equal((await post('join', { code: host.code }, '10.0.0.6')).status, 409, 'chỉ có mã phòng không lấy được token');
    assert.equal((await post('resume', { code: host.code, token: t2.body.token })).status, 200, 'token nhận lại dùng được');
  });
  it('Hổ rời phòng rồi: rid cũ không giữ chỗ, người khác vào được', async () => {
    const host = (await post('create', { start: 0 }, '10.0.0.7')).body, id = rid();
    const t1 = (await post('join', { code: host.code, rid: id }, '10.0.0.8')).body;
    assert.equal((await post('leave', { code: host.code, token: t1.token })).status, 200);
    const other = await post('join', { code: host.code, rid: rid() }, '10.0.0.9');
    assert.equal(other.status, 200); assert.notEqual(other.body.token, t1.token);
    const again = await post('join', { code: host.code, rid: id }, '10.0.0.8');
    assert.equal(again.status, 409, 'rid cũ không chiếm lại chỗ của người mới');
  });
  it('gửi lại create không bị chặn bởi giới hạn 5 phòng / IP (giới hạn vẫn còn cho phòng mới)', async () => {
    const ip = '10.0.1.1', first = rid(), a = await post('create', { start: 0, rid: first }, ip);
    for (let i = 0; i < 4; i++) assert.equal((await post('create', { start: 0, rid: rid() }, ip)).status, 200);
    assert.equal((await post('create', { start: 0, rid: rid() }, ip)).status, 429, 'phòng thứ 6 vẫn bị chặn');
    const again = await post('create', { start: 0, rid: first }, ip);
    assert.equal(again.status, 200); assert.deepEqual(again.body, a.body);
  });
  it('mỗi chỗ chỉ một luồng SSE: mở luồng thứ hai thì luồng cũ bị đóng', async () => {
    const host = (await post('create', { start: 0 }, '10.0.2.1')).body, q = new URLSearchParams({ code: host.code, token: host.token });
    let ended = false;
    const s1 = http.get({ port: PORT, path: '/api/events?' + q }, (res) => { res.on('end', () => (ended = true)); res.resume(); });
    await wait(300);
    const s2 = http.get({ port: PORT, path: '/api/events?' + q }, (res) => res.resume());
    for (let i = 0; i < 50 && !ended; i++) await wait(20);
    s1.destroy(); s2.destroy();
    assert.ok(ended, 'luồng cũ phải bị đóng');
  });
});
