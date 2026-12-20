'use strict';
// RC v0.6.0 · Khôi phục phiên + độ tin cậy API (BUG-01..03). Chạy chính các hàm trong public/app.js (cắt theo mốc như controls-slide.test.js)
// với fetch / DOM / hẹn giờ giả: không cần trình duyệt hay máy chủ.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const part = (a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, 'thiếu mốc ' + a); const j = src.indexOf(b, i); assert.ok(j > i, 'thiếu mốc ' + b); return src.slice(i, j); };
const API = part('const API_TIMEOUT', 'const credential');
const RECOVER = part('const RECOVER_WAIT', 'let saved = null;');

const TOKEN = 'a'.repeat(48), ROOM = { code: 'ABC234', role: 'tiger', token: TOKEN };
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) });

// fetch giả: handler(path, init) trả Response giả, ném lỗi, hoặc Promise treo (tôn trọng signal như fetch thật).
function makeApi(handler) {
  const fetch = (url, init) => new Promise((ok, no) => {
    const abort = () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    if (init.signal.aborted) return abort();
    init.signal.addEventListener('abort', abort);
    Promise.resolve().then(() => handler(url.slice(5), init)).then(ok, no);
  });
  return eval(API + ';({ api, ApiError, sessionGone, validRoom, roomFrom, RESUME_TIMEOUT })');
}

describe('api(): lỗi có loại, timeout bao cả thân phản hồi', () => {
  it('200 + JSON hợp lệ → trả kết quả', async () => {
    const { api } = makeApi(() => res(200, { ok: true }));
    assert.deepEqual(await api('ping', {}), { ok: true });
  });
  it('HTTP 404 / 403 / 500 → ApiError http giữ status; chỉ 403/404 là phiên hết', async () => {
    for (const [st, gone] of [[404, true], [403, true], [500, false], [503, false], [429, false]]) {
      const { api, sessionGone } = makeApi(() => res(st, { error: 'x' + st }));
      const e = await api('resume', ROOM).then(() => null, (x) => x);
      assert.equal(e.kind, 'http'); assert.equal(e.status, st); assert.equal(e.message, 'x' + st);
      assert.equal(sessionGone(e), gone, 'status ' + st);
    }
  });
  it('200 nhưng JSON hỏng hoặc rỗng → invalid, không phải {} thành công', async () => {
    for (const body of ['<html>oops', '', 'null', '"chuỗi"']) {
      const { api, sessionGone } = makeApi(() => res(200, body));
      const e = await api('resume', ROOM).then(() => null, (x) => x);
      assert.ok(e, 'phải ném lỗi với thân: ' + JSON.stringify(body));
      assert.equal(e.kind, 'invalid'); assert.equal(sessionGone(e), false);
    }
  });
  it('lỗi mạng → network (không xoá phiên)', async () => {
    const { api, sessionGone } = makeApi(() => { throw new TypeError('Failed to fetch'); });
    const e = await api('resume', ROOM).then(() => null, (x) => x);
    assert.equal(e.kind, 'network'); assert.equal(sessionGone(e), false);
  });
  it('headers về nhưng thân treo → vẫn timeout (không treo mãi)', async () => {
    const { api } = makeApi((p, init) => ({ ok: true, status: 200, text: () => new Promise((ok, no) => init.signal.addEventListener('abort', () => no(Object.assign(new Error('aborted'), { name: 'AbortError' })))) }));
    const t0 = Date.now(), e = await api('resume', ROOM, { timeout: 60 }).then(() => null, (x) => x);
    assert.equal(e.kind, 'timeout'); assert.ok(Date.now() - t0 < 2000);
  });
  it('fetch treo → timeout', async () => {
    const { api } = makeApi(() => new Promise(() => {}));
    const e = await api('create', {}, { timeout: 40 }).then(() => null, (x) => x);
    assert.equal(e.kind, 'timeout');
  });
  it('hủy chủ động qua signal → abort (phân biệt với timeout)', async () => {
    const { api } = makeApi(() => new Promise(() => {}));
    const ac = new AbortController(), p = api('resume', ROOM, { signal: ac.signal, timeout: 5000 });
    ac.abort();
    const e = await p.then(() => null, (x) => x);
    assert.equal(e.kind, 'abort');
  });
  it('roomFrom: chỉ nhận mã / vai / token đúng dạng', () => {
    const { roomFrom, validRoom } = makeApi(() => res(200, {}));
    assert.deepEqual(roomFrom({ ...ROOM, extra: 1 }), ROOM);
    for (const bad of [{}, { ...ROOM, code: 'abc' }, { ...ROOM, role: 'cat' }, { ...ROOM, token: 'x' }, { ...ROOM, token: 5 }, null])
      assert.equal(validRoom(bad), false, JSON.stringify(bad));
    assert.throws(() => roomFrom({ ok: true }), (e) => e.kind === 'invalid');
  });
});

// Khôi phục phòng khi tải lại trang (resumeSaved / cancelRecover) với DOM + hẹn giờ giả.
function recoverHarness(handler, { invite = '' } = {}) {
  const base = makeApi(handler), timers = [], calls = { open: [], leave: 0 }, store = new Map([['twoPawsRoom', JSON.stringify(ROOM)]]);
  const els = {}; const $ = (id) => (els[id] ||= { disabled: false, value: '', textContent: '', hidden: true });
  let view = 'menu', awakeAt = -Infinity, msg = '';
  const showView = (v) => { view = v; }, setLobbyMsg = (t) => { msg = t; $('lobbyMsg').textContent = t; };
  const sessionStorage = { removeItem: (k) => store.delete(k) };
  const inviteCode = invite;
  const setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].fn = null; };
  const api = (p, d, o) => { if (p === 'leave') { calls.leave++; return Promise.resolve({ ok: true }); } return base.api(p, d, o); };
  const { ApiError, sessionGone, roomFrom, RESUME_TIMEOUT } = base;
  const openRoom = (r) => calls.open.push(r);
  const fns = eval(RECOVER + ';({ resumeSaved, cancelRecover, get recovering() { return recovering; } })');
  const flush = () => new Promise((r) => globalThis.setTimeout(r, 15));
  return { ...fns, timers, calls, store, $, flush, get view() { return view; }, get msg() { return msg; } };
}

describe('resumeSaved: tải lại trang khi đang ở phòng', () => {
  it('200 → mở lại phòng, giữ phiên', async () => {
    const h = recoverHarness(() => res(200, ROOM));
    h.resumeSaved(ROOM); await h.flush();
    assert.deepEqual(h.calls.open, [ROOM]); assert.equal(h.recovering, null); assert.ok(h.store.has('twoPawsRoom'));
  });
  it('mất mạng / timeout / 5xx / JSON hỏng → GIỮ token, hẹn thử lại 2 → 5 → 10 → 15 s', async () => {
    for (const handler of [() => { throw new TypeError('offline'); }, () => res(502, { error: 'Bad gateway' }), () => res(200, '<html>')]) {
      const h = recoverHarness(handler);
      h.resumeSaved(ROOM); await h.flush();
      assert.equal(h.calls.open.length, 0);
      assert.ok(h.store.has('twoPawsRoom'), 'không được xoá token khi lỗi tạm thời');
      assert.equal(h.view, 'lobby'); assert.match(h.msg, /tự thử lại sau 2 s/);
      assert.equal(h.$('createRoom').disabled, true, 'đang khôi phục: khoá tạo / vào phòng');
      const waits = [];
      for (let i = 0; i < 5; i++) { const t = h.timers.at(-1); waits.push(t.ms); t.fn(); await h.flush(); }
      assert.deepEqual(waits, [2000, 5000, 10000, 15000, 15000]);
    }
  });
  it('lỗi tạm thời rồi mạng trở lại → khôi phục được', async () => {
    let up = false;
    const h = recoverHarness(() => { if (!up) throw new TypeError('offline'); return res(200, ROOM); });
    h.resumeSaved(ROOM); await h.flush();
    up = true; h.timers.at(-1).fn(); await h.flush();
    assert.deepEqual(h.calls.open, [ROOM]); assert.equal(h.$('createRoom').disabled, false);
  });
  it('404 / 403 → xoá phiên, ở sảnh báo phòng đã đóng; có link mời phòng khác thì điền sẵn mã', async () => {
    for (const st of [404, 403]) {
      const h = recoverHarness(() => res(st, { error: 'x' }), { invite: 'QWE789' });
      h.resumeSaved(ROOM); await h.flush();
      assert.equal(h.store.has('twoPawsRoom'), false); assert.equal(h.calls.open.length, 0);
      assert.match(h.msg, /ABC234 đã đóng hoặc hết hạn/); assert.match(h.msg, /QWE789/);
      assert.equal(h.$('joinCode').value, 'QWE789'); assert.equal(h.timers.length, 0, 'không thử lại khi phiên đã hết');
    }
  });
  it('lỗi tạm thời không mở lời mời phòng khác', async () => {
    const h = recoverHarness(() => { throw new TypeError('offline'); }, { invite: 'QWE789' });
    h.resumeSaved(ROOM); await h.flush();
    assert.equal(h.$('joinCode').value, ''); assert.doesNotMatch(h.msg, /QWE789/);
  });
  it('huỷ khôi phục: hủy request, xoá hẹn giờ, rời phòng cũ; phản hồi về muộn bị bỏ qua', async () => {
    let finish;
    const h = recoverHarness(() => new Promise((ok) => { finish = ok; }));
    h.resumeSaved(ROOM); await h.flush();
    h.cancelRecover();
    assert.equal(h.recovering, null); assert.equal(h.store.has('twoPawsRoom'), false); assert.equal(h.calls.leave, 1);
    finish(res(200, ROOM)); await h.flush();
    assert.equal(h.calls.open.length, 0, 'phản hồi muộn không được mở lại phòng');
  });
});

describe('Phản hồi cũ không tác động phòng mới (BUG-02)', () => {
  it('stream.onerror và vòng thử lại chỉ đóng phòng khi đúng phòng đã hỏi và lỗi là 403/404', () => {
    const onerr = part('stream.onerror = () => {', 'clearInterval(heartbeat);');
    assert.match(onerr, /const info = online;/);
    assert.match(onerr, /online === info && sessionGone\(e\)/);
    assert.doesNotMatch(src, /message\.includes\(/, 'không dò chữ trong thông báo lỗi');
    const loop = part('const LOST_LONG', 'function openRoom');
    assert.match(loop, /online === info && sessionGone\(e\)/);
  });
  it('enter(): rời sảnh trong lúc chờ tạo / vào phòng → không mở phòng, trả lại chỗ', () => {
    const fn = part('let lobbyGen = 0;', '// Phòng không còn nữa');
    assert.match(fn, /gen !== lobbyGen/); assert.match(fn, /api\('leave', r\)/); assert.match(fn, /roomFrom\(await api/);
    const back = part("$('lobbyBack').onclick = () => {", '\n};');
    assert.match(back, /lobbyGen\+\+/); assert.match(back, /cancelRecover\(\)/);
  });
});
