'use strict';
// Mã phòng 6 chữ số (Mobile Experience Upgrade · Phase 1): hàm tạo mã + máy chủ thật (server.js) + phần nhập / dán mã trong public/app.js với DOM giả.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { spawn } = require('node:child_process');
const ROOT = path.join(__dirname, '..');
const cut = (src, a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, 'thiếu mốc ' + a); const j = src.indexOf(b, i); assert.ok(j > i, 'thiếu mốc ' + b); return src.slice(i, j); };
const APP = fs.readFileSync(path.join(ROOT, 'public', 'app.js'), 'utf8'), SERVER = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');

describe('Tạo mã phòng', () => {
  const rooms = new Map(), crypto = require('node:crypto');
  const code = eval(cut(SERVER, 'function code(', '\n') + ';code'); void rooms; void crypto;
  it('luôn là chuỗi đúng 6 chữ số, giữ số 0 ở đầu', () => {
    assert.equal(code(new Map(), () => 4582), '004582'); assert.equal(code(new Map(), () => 0), '000000');
    for (let i = 0; i < 500; i++) assert.match(code(), /^\d{6}$/);
  });
  it('trùng phòng còn sống → rút lại; trùng mãi → dừng sau 50 lần, trả null', () => {
    const seq = [1, 1, 2]; assert.equal(code(new Map([['000001', {}]]), () => seq.shift()), '000002');
    let n = 0; assert.equal(code(new Map([['000007', {}]]), () => { n++; return 7; }), null); assert.equal(n, 50);
  });
});

describe('Máy chủ: vào phòng bằng mã số', () => {
  const PORT = 38700 + (process.pid % 200); let srv;
  const post = async (a, b, ip) => { const r = await fetch(`http://127.0.0.1:${PORT}/api/${a}`, { method: 'POST', headers: { 'X-Forwarded-For': ip }, body: JSON.stringify(b) }); return { status: r.status, body: await r.json() }; };
  before(async () => {
    srv = spawn(process.execPath, ['server.js'], { cwd: ROOT, env: { ...process.env, PORT: String(PORT), TRUST_PROXY: '1' }, stdio: ['ignore', 'pipe', 'inherit'] });
    await new Promise((ok) => srv.stdout.once('data', ok));
  });
  after(() => srv.kill());
  it('mã sai dạng → 400; mã lạ → 404; đúng mã → vào; phòng đầy → 409; phòng đã đóng → 404', async () => {
    const host = (await post('create', {}, '1.0.0.1')).body; assert.match(host.code, /^\d{6}$/);
    for (const code of ['12345', '1234567', 'K8M2P6', ' 12345', '１２３４５６', Number(host.code), null, undefined, [host.code]]) assert.equal((await post('join', { code }, '1.0.0.2')).status, 400, String(code));
    const other = host.code === '000000' ? '000001' : '000000'; assert.equal((await post('join', { code: other }, '1.0.0.2')).status, 404);
    const guest = await post('join', { code: host.code }, '1.0.0.2'); assert.equal(guest.status, 200); assert.equal(guest.body.code, host.code);
    assert.equal((await post('join', { code: host.code }, '1.0.0.3')).status, 409);
    await post('leave', host, '1.0.0.1'); assert.equal((await post('join', { code: host.code }, '1.0.0.3')).status, 404);
  });
  it('đoán sai quá 20 lần / phút → 429 cả với mã đúng; dò qua resume bị đếm chung; phiên hợp lệ và IP khác không bị chặn', async () => {
    const host = (await post('create', {}, '2.0.0.1')).body, bad = (i) => String((Number(host.code) + 1 + i) % 1000000).padStart(6, '0');
    const st = [];
    for (let i = 0; i < 20; i++) st.push((await post(i % 2 ? 'join' : 'resume', { code: bad(i), token: 'x' }, '2.0.0.1')).status);
    assert.deepEqual([...new Set(st)], [404]);
    assert.equal((await post('join', { code: host.code }, '2.0.0.1')).status, 429, 'mã đúng cũng bị chặn: không lộ mã nào có thật');
    assert.equal((await post('resume', { code: host.code, token: 'x' }, '2.0.0.1')).status, 429, 'không phân biệt được 403 / 404');
    assert.equal((await post('resume', host, '2.0.0.1')).status, 200, 'người đang chơi cùng IP không bị ảnh hưởng');
    assert.equal((await post('join', { code: host.code }, '2.0.0.2')).status, 200);
  });
});

describe('Nhập mã trên máy khách', () => {
  function keypad() {
    const els = {}, cells = Array.from({ length: 6 }, () => ({ textContent: '', on: false, classList: { toggle(_, v) { this.o.on = v; } } })); cells.forEach((c) => { c.classList.o = c; });
    const $ = (id) => (els[id] ||= { value: '', textContent: '', hidden: true, disabled: false, children: cells, setAttribute() {}, focus() {} });
    let busy = false, netAvail = 'ready', msg = ''; const recovering = null, choosing = false, setLobbyMsg = (t) => { msg = t; };
    const canEnter = () => !busy && !recovering && !choosing && netAvail !== 'checking' && netAvail !== 'failed';
    const api = eval(cut(APP, 'function lobbyLock()', '// Thông báo theo loại lỗi') + cut(APP, 'const codeFrom =', 'function openKeypad') + ';({ codeFrom, setCode, pasteCode, kpPress, lobbyLock })');
    return { ...api, $, cells, msg: () => msg, set: (o) => { if ('busy' in o) busy = o.busy; if ('net' in o) netAvail = o.net; api.lobbyLock(); }, get value() { return $('joinCode').value; }, type(s) { for (const k of s) api.kpPress(k); } };
  }
  it('nhập, chặn số thứ 7, xóa, chỉ mở Tham gia khi đủ 6 số', () => {
    const k = keypad(); k.type('00458'); assert.equal(k.$('kpJoin').disabled, true); assert.equal(k.cells[5].on, true, 'ô đang nhập được tô');
    k.type('2'); assert.equal(k.value, '004582'); assert.equal(k.$('kpJoin').disabled, false);
    k.type('9'); assert.equal(k.value, '004582');
    k.kpPress('del'); assert.equal(k.value, '00458'); assert.equal(k.$('kpJoin').disabled, true); assert.deepEqual(k.cells.map((c) => c.textContent).join(''), '00458');
    for (let i = 0; i < 9; i++) k.kpPress('del'); assert.equal(k.value, '');
  });
  it('đang gửi: khóa phím và nút, giữ nguyên mã; máy chủ chưa trả lời: nút thành thử lại', () => {
    const k = keypad(); k.type('826395'); k.set({ busy: true });
    assert.equal(k.$('kpJoin').disabled, true); assert.equal(k.$('kpKeys').disabled, true); k.kpPress('del'); assert.equal(k.value, '826395');
    k.set({ busy: false }); assert.equal(k.$('kpJoin').disabled, false);
    k.set({ net: 'checking' }); assert.equal(k.$('kpJoin').disabled, true);
    k.set({ net: 'failed' }); assert.equal(k.$('kpJoin').disabled, false); assert.equal(k.$('kpJoin').textContent, 'Thử kết nối lại');
  });
  it('dán: bỏ khoảng trắng hai đầu; nội dung khác bị từ chối và không đụng mã đang có', () => {
    const k = keypad(); k.pasteCode('  004582\n'); assert.equal(k.value, '004582');
    for (const bad of ['8263951', '82639', '826 395', '826-395', 'abc826395', 'K8M2P6', '', '１２３４５６']) { k.pasteCode(bad); assert.equal(k.value, '004582', bad); assert.match(k.msg(), /không phải mã phòng/); }
  });
});
