'use strict';
// RC v0.6.0 Round 2 · PR 2 (RC-02): tải lại trang khi tạo / vào phòng chưa xong. Chạy chính enter() + lưu "lần đang chờ" trong public/app.js
// (cắt theo mốc) với sessionStorage giả; nửa sau nối vào máy chủ thật (server.js) để chứng minh lấy lại đúng chỗ và chỉ có mã phòng thì không lấy được token.
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), http = require('node:http'), crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const part = (a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, 'thiếu mốc ' + a); const j = src.indexOf(b, i); assert.ok(j > i, 'thiếu mốc ' + b); return src.slice(i, j); };
const API = part('const API_TIMEOUT', 'const credential');
const ENTER = part('// Gửi lại an toàn (BUG-04)', '// Phòng không còn nữa');
const RESUME = part('// RC-02: tải lại trang khi lần tạo', 'let saved = null;');

const TOKEN = 'b'.repeat(48), ROOM = { code: '789012', role: 'tiger', token: TOKEN };
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) });
const KEY = 'twoPawsEnter';
const memStore = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

// Một "trang": enter() + lưu lần đang chờ, dùng chung sessionStorage giữa các lần tải lại.
function page(handler, store, { code = '789012', storageBroken = false } = {}) {
  const fetch = (url, init) => new Promise((ok, no) => {
    const abort = () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    if (init.signal.aborted) return abort();
    init.signal.addEventListener('abort', abort);
    Promise.resolve().then(() => handler(url.slice(5), JSON.parse(init.body))).then(ok, no);
  });
  void fetch;
  const base = eval(API + ';({ api, ApiError, roomFrom })');
  const sessionStorage = storageBroken ? { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); }, removeItem() { throw new Error('SecurityError'); } } : store;
  const els = {}; const $ = (id) => (els[id] ||= { disabled: false, value: code });
  const calls = { open: [], leave: 0, order: [] };
  let busy = false, recovering = null, online = null, msg = '', awakeAt = 0;
  const Sound = { ui() {} }, RECOVER_WAIT = [5, 5, 5], startGroup = 'tutorial', groupInfo = () => ({ start: 0 }), setLobbyMsg = (t) => { msg = t; };
  const api = (p, d, o) => { if (p === 'leave') { calls.leave++; return Promise.resolve({}); } return base.api(p, d, o); };
  const { ApiError, roomFrom } = base;
  const openRoom = (r) => { calls.order.push('room'); store.setItem('twoPawsRoom', JSON.stringify(r)); calls.open.push(r); online = r; };
  const fns = eval(ENTER + ';({ enter, pendingLoad, pendingClear, setAvail: (v) => { netAvail = v; }, leaveLobby: () => { lobbyGen++; pendingClear(); } })');
  return Object.assign(fns, { calls, $, msg: () => msg });
}

describe('RC-02 · lưu lần tạo / vào phòng đang chờ', () => {
  it('lưu (loại, mã, rid, thời điểm) TRƯỚC khi gửi lần đầu; không lưu token', async () => {
    const store = memStore(); let seen = null;
    const h = page(() => { seen = JSON.parse(store.getItem(KEY)); return new Promise(() => {}); }, store);
    h.enter('join'); await new Promise((r) => setTimeout(r, 10));
    assert.equal(seen.kind, 'join'); assert.deepEqual(seen.body, { code: '789012' }); assert.match(seen.rid, /^[0-9a-f]{32}$/); assert.ok(Math.abs(Date.now() - seen.at) < 5000);
    assert.equal(Object.keys(seen).sort().join(), 'at,body,kind,rid,v');
  });
  it('mất phản hồi 3 lần → giữ lần đang chờ; tải lại → gửi lại đúng loại + mã + rid; thành công → lưu phòng rồi mới xoá lần chờ', async () => {
    const store = memStore(), bodies = [];
    const a = page((p, b) => { bodies.push(b); throw new TypeError('offline'); }, store);
    await a.enter('join');
    assert.equal(bodies.length, 3); assert.ok(store.getItem(KEY), 'vẫn còn lần đang chờ');
    const b = page((p, body) => { bodies.push(body); return res(200, ROOM); }, store);   // "tải lại trang"
    const pend = b.pendingLoad(); assert.equal(pend.rid, bodies[0].rid);
    b.setAvail('ready'); await b.enter(pend.kind, pend);
    assert.equal(bodies[3].rid, bodies[0].rid); assert.equal(bodies[3].code, '789012');
    assert.deepEqual(b.calls.open, [ROOM]); assert.equal(store.getItem(KEY), null); assert.ok(store.getItem('twoPawsRoom'));
  });
  it('tải lại nhiều lần liên tiếp khi đang chờ → mọi lần đều cùng rid', async () => {
    const store = memStore(), rids = new Set();
    for (let k = 0; k < 4; k++) {
      const h = page((p, b) => { rids.add(b.rid); throw new TypeError('offline'); }, store);
      const pend = h.pendingLoad(); h.setAvail('ready'); await h.enter(pend ? pend.kind : 'create', pend);
    }
    assert.equal(rids.size, 1);
  });
  it('409 / 404 (lỗi không tạm thời) → xoá lần đang chờ', async () => {
    for (const st of [409, 404]) {
      const store = memStore(), h = page(() => res(st, { error: 'x' }), store);
      await h.enter('join'); assert.equal(store.getItem(KEY), null, String(st));
    }
  });
  it('dữ liệu hỏng / sai dạng → bỏ an toàn, không gửi gì', () => {
    const bad = ['{', 'null', '[]', JSON.stringify({ v: 1, kind: 'join', body: { code: 'abc' }, rid: 'x'.repeat(32), at: 1 }), JSON.stringify({ v: 1, kind: 'create', body: { start: -1 }, rid: 'a'.repeat(32), at: 1 }),
      JSON.stringify({ v: 1, kind: 'join', body: { code: '789012', token: TOKEN }, rid: 'a'.repeat(32), at: 1 }), JSON.stringify({ v: 2, kind: 'join', body: { code: '789012' }, rid: 'a'.repeat(32), at: 1 })];
    for (const v of bad) {
      const store = memStore(); store.setItem(KEY, v);
      const h = page(() => { throw new Error('không được gọi'); }, store);
      assert.equal(h.pendingLoad(), null, v); assert.equal(store.getItem(KEY), null, 'đã xoá: ' + v);
    }
  });
  it('phản hồi cũ không xoá lần đang chờ mới (xoá theo rid)', () => {
    const store = memStore(); store.setItem(KEY, JSON.stringify({ v: 1, kind: 'join', body: { code: '789012' }, rid: 'c'.repeat(32), at: Date.now() }));
    const h = page(() => res(200, ROOM), store);
    h.pendingClear('d'.repeat(32)); assert.ok(store.getItem(KEY));
    h.pendingClear('c'.repeat(32)); assert.equal(store.getItem(KEY), null);
  });
  it('huỷ (← Menu) trong lúc thử lại → xoá lần đang chờ, không mở phòng', async () => {
    const store = memStore(); let finish;
    const h = page(() => new Promise((ok) => { finish = ok; }), store);
    const p = h.enter('create'); await new Promise((r) => setTimeout(r, 5));
    h.leaveLobby(); assert.equal(store.getItem(KEY), null);
    finish(res(200, ROOM)); await p;
    assert.equal(h.calls.open.length, 0); assert.equal(h.calls.leave, 1, 'trả lại chỗ đã cấp');
  });
  it('sessionStorage bị chặn → vẫn tạo / vào phòng được (chỉ mất khả năng nhớ qua tải lại)', async () => {
    const h = page(() => res(200, ROOM), memStore(), { storageBroken: true });
    await h.enter('join'); assert.equal(h.calls.open.length, 1);
  });
});

// resumePending(): lúc mở trang
function startup(pend, { invite = '', ready = true } = {}) {
  const store = memStore(), calls = { enter: [], choice: null, invite: 0, views: [], cleared: 0, api: [] };
  let netAvail = 'idle', online = null, view = 'menu', lobbyGen = 0;
  const els = {}; const $ = (id) => (els[id] ||= { value: '', textContent: '' });
  const inviteCode = invite, inviteOk = /^\d{6}$/.test(invite), PENDING_TTL = 9 * 60 * 1000;
  const showView = (v) => { view = v; calls.views.push(v); }, setLobbyMsg = () => {}, groupInfo = () => ({ start: 0 });
  const document = { querySelectorAll: () => [] };
  const wakeServer = async () => { netAvail = ready ? 'ready' : 'failed'; };
  const enter = (k, p) => calls.enter.push([k, p.rid]);
  const pendingClear = () => calls.cleared++, openInvite = () => calls.invite++;
  const askChoice = (text, kl, keep, ol, open) => { calls.choice = { text, keep, open }; };
  const roomFrom = (x) => x, api = (p, b) => { calls.api.push([p, b && b.rid]); return Promise.resolve(ROOM); };
  void store;
  const resumePending = eval(RESUME.slice(RESUME.indexOf('function resumePending')) + ';resumePending');
  return { run: () => resumePending(pend), calls };
}
const P = (o = {}) => ({ v: 1, kind: 'join', body: { code: '789012' }, rid: 'e'.repeat(32), at: Date.now() - 5000, ...o });

describe('RC-02 · mở trang khi còn lần đang chờ', () => {
  it('còn hạn → vào sảnh, đánh thức máy chủ rồi gửi lại đúng lần đó (cùng rid)', async () => {
    const s = startup(P()); s.run(); await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(s.calls.enter, [['join', 'e'.repeat(32)]]); assert.ok(s.calls.views.includes('lobby'));
  });
  it('máy chủ chưa trả lời → không gửi (giữ lần chờ để thử lại)', async () => {
    const s = startup(P(), { ready: false }); s.run(); await new Promise((r) => setTimeout(r, 5));
    assert.equal(s.calls.enter.length, 0); assert.equal(s.calls.cleared, 0);
  });
  it('hết hạn (≥ 9 phút) → bỏ, không tự tạo / vào phòng mới', async () => {
    for (const kind of ['join', 'create']) {
      const s = startup(P({ kind, body: kind === 'join' ? { code: '789012' } : { start: 0 }, at: Date.now() - 9 * 60 * 1000 - 1 })); s.run(); await new Promise((r) => setTimeout(r, 5));
      assert.equal(s.calls.enter.length, 0, kind); assert.equal(s.calls.cleared, 1);
    }
  });
  it('đang chờ vào A nhưng mở link mời B → hỏi; chọn B → lấy lại chỗ ở A bằng rid cũ rồi rời ngay, mở lời mời B', async () => {
    const s = startup(P(), { invite: '456123' }); s.run();
    assert.ok(s.calls.choice); assert.match(s.calls.choice.text, /789012.*456123/);
    s.calls.choice.open(); await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(s.calls.api, [['join', 'e'.repeat(32)], ['leave', undefined]]); assert.equal(s.calls.invite, 1); assert.equal(s.calls.enter.length, 0);
  });
  it('link mời trùng phòng đang chờ → không hỏi, gửi lại luôn', async () => {
    const s = startup(P(), { invite: '789012' }); s.run(); await new Promise((r) => setTimeout(r, 5));
    assert.equal(s.calls.choice, null); assert.equal(s.calls.enter.length, 1);
  });
  it('mã nguồn: phiên đã xác nhận (twoPawsRoom) được ưu tiên, lần đang chờ bị bỏ', () => {
    assert.match(src, /if \(validRoom\(saved\)\) \{[^}]*if \(pending\) pendingClear\(\);/);
  });
});

// Máy chủ thật: lấy lại đúng chỗ qua "tải lại" và chỉ có mã phòng không lấy được token
const PORT = 4730 + Math.floor(Math.random() * 120);
let child;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function post(p, body) {
  return new Promise((ok, bad) => {
    const data = JSON.stringify(body), req = http.request({ port: PORT, path: '/api/' + p, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': '10.9.' + (crypto.randomBytes(1)[0]) + '.1' } }, (r) => {
      let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => ok({ status: r.statusCode, body: JSON.parse(b || '{}') }));
    });
    req.on('error', bad); req.end(data);
  });
}
const roomsN = () => new Promise((ok) => http.get({ port: PORT, path: '/api/diag' }, (r) => { let b = ''; r.on('data', (c) => (b += c)); r.on('end', () => ok(JSON.parse(b).rooms)); }));
// handler cho page(): gửi thật tới máy chủ; `drop` lần đầu thì máy chủ ĐÃ xử lý nhưng phản hồi bị mất
const realHandler = (drop) => { let n = 0; return async (p, body) => { const r = await post(p, body); if (n++ < drop) throw new TypeError('mất phản hồi'); return res(r.status, r.body); }; };

describe('RC-02 · với máy chủ thật', () => {
  before(async () => {
    child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: String(PORT), TRUST_PROXY: '1' }, stdio: 'ignore' });
    for (let i = 0; i < 50; i++) { if ((await new Promise((ok) => http.get({ port: PORT, path: '/healthz' }, (r) => { r.resume(); ok(r.statusCode); }).on('error', () => ok(0)))) === 200) break; await wait(100); }
  });
  after(() => child?.kill());

  it('join: máy chủ đã cấp chỗ Hổ nhưng mất phản hồi, tải lại → lấy lại đúng chỗ (không 409); người chỉ có mã phòng → 409', async () => {
    const host = await post('create', { start: 0 }); assert.equal(host.status, 200);
    const store = memStore(), a = page(realHandler(3), store, { code: host.body.code });
    await a.enter('join'); assert.equal(a.calls.open.length, 0, 'mất cả 3 phản hồi');
    const b = page(realHandler(0), store, { code: host.body.code }), pend = b.pendingLoad();
    b.setAvail('ready'); await b.enter(pend.kind, pend);
    assert.equal(b.calls.open.length, 1); assert.equal(b.calls.open[0].role, 'tiger');
    const stranger = await post('join', { code: host.body.code }); assert.equal(stranger.status, 409);
    const strangerRid = await post('join', { code: host.body.code, rid: crypto.randomBytes(16).toString('hex') }); assert.equal(strangerRid.status, 409);
  });
  it('create: máy chủ đã tạo phòng nhưng mất phản hồi, tải lại → nhận lại đúng phòng đó, không tạo phòng thừa', async () => {
    const n0 = await roomsN(), store = memStore();
    const a = page(realHandler(3), store); await a.enter('create');
    const b = page(realHandler(0), store), pend = b.pendingLoad(); b.setAvail('ready'); await b.enter(pend.kind, pend);
    assert.equal(b.calls.open.length, 1); assert.equal(b.calls.open[0].role, 'bear');
    assert.equal(await roomsN(), n0 + 1, 'chỉ một phòng');
  });
});

// RC-05: hai tab cùng phiên (Duplicate Tab) — tab mở luồng sau báo "claim", tab cũ cùng phòng + vai nhường.
const TABS = part('// RC-05: Duplicate Tab', 'function exitRoom(');
function tab(code = '789012', role = 'tiger') {
  const bus = [], calls = { exit: [], choice: null };
  class BroadcastChannel { constructor() { bus.self = this; } postMessage(m) { bus.push(m); } }
  let online = { code, role, token: TOKEN };
  const newRid = () => crypto.randomBytes(16).toString('hex');
  const exitRoom = (...a) => { calls.exit.push(a); online = null; }, askChoice = (text, kl, keep, ol, open) => { calls.choice = { text, keep, open }; };
  const $ = () => ({ textContent: '' }), resumeSaved = () => {}, forgetRoom = () => {}, showView = () => {};
  const t = eval(TABS + ';({ claimTab, tabId })');
  return Object.assign(t, { bus, calls, recv: (m) => bus.self.onmessage({ data: m }) });
}
describe('RC-05 · hai tab cùng phiên', () => {
  it('claim chỉ mang mã phòng + vai + id tab (không token / rid)', () => {
    const a = tab(); a.claimTab();
    assert.deepEqual(Object.keys(a.bus[0]).sort(), ['code', 'id', 'role', 't']); assert.doesNotMatch(JSON.stringify(a.bus[0]), new RegExp(TOKEN));
  });
  it('tab khác claim cùng phòng + vai → tab này ngắt (không báo rời phòng, giữ phiên) và hỏi người chơi', () => {
    const a = tab(), b = tab(); b.claimTab(); a.recv(b.bus[0]);
    assert.deepEqual(a.calls.exit, [[false, 'menu', true]]); assert.ok(a.calls.choice);
  });
  it('khác vai / khác phòng / chính mình → bỏ qua', () => {
    const a = tab(), other = tab('789012', 'bear'), far = tab('456123'); other.claimTab(); far.claimTab(); a.claimTab();
    for (const m of [other.bus[0], far.bus[0], a.bus[0]]) a.recv(m);
    assert.equal(a.calls.exit.length, 0);
  });
});
