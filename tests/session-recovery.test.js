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
  let view = 'menu', awakeAt = -Infinity, msg = '', netAvail = 'idle';
  let self = null; const lobbyLock = () => { $('createRoom').disabled = $('joinRoom').disabled = !!(self && self.recovering); };   // như canEnter() khi chỉ xét khôi phục
  const showView = (v) => { view = v; }, setLobbyMsg = (t) => { msg = t; $('lobbyMsg').textContent = t; };
  const sessionStorage = { removeItem: (k) => store.delete(k) };
  const inviteCode = invite, inviteOk = /^\d{6}$/.test(invite);
  const setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].fn = null; };
  const api = (p, d, o) => { if (p === 'leave') { calls.leave++; return Promise.resolve({ ok: true }); } return base.api(p, d, o); };
  const { ApiError, sessionGone, roomFrom, RESUME_TIMEOUT } = base;
  const openRoom = (r) => calls.open.push(r);
  const fns = self = eval(RECOVER + ';({ resumeSaved, cancelRecover, get recovering() { return recovering; } })');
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
      const h = recoverHarness(() => res(st, { error: 'x' }), { invite: '789012' });
      h.resumeSaved(ROOM); await h.flush();
      assert.equal(h.store.has('twoPawsRoom'), false); assert.equal(h.calls.open.length, 0);
      assert.match(h.msg, /ABC234 đã đóng hoặc hết hạn/); assert.match(h.msg, /789012/);
      assert.equal(h.$('joinCode').value, '789012'); assert.equal(h.timers.length, 0, 'không thử lại khi phiên đã hết');
    }
  });
  it('lỗi tạm thời không mở lời mời phòng khác', async () => {
    const h = recoverHarness(() => { throw new TypeError('offline'); }, { invite: '789012' });
    h.resumeSaved(ROOM); await h.flush();
    assert.equal(h.$('joinCode').value, ''); assert.doesNotMatch(h.msg, /789012/);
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

// Đường khôi phục trong phòng (lost / recover / watchdog) với đồng hồ, luồng, fetch giả.
const LOOP = part('const LOST_LONG', 'const LOST_MSG');
function loopHarness(handler) {
  const base = makeApi(handler), calls = { api: 0, closed: 0, opened: [], close: 0, hud: 0 }, ticks = [], vis = [];
  let T = 1000; const performance = { now: () => T };
  let online = { ...ROOM }, view = 'game', roomReady = true, netSeen = true, networkReady = true, upSince = 0, upWeak = false;   // chiều gửi (RC-06) thử riêng ở network-recovery.test.js
  const stream = { readyState: 1, close() { this.readyState = 2; calls.close++; } };
  const Sound = { ui() {} }, RECOVER_WAIT = [2000, 5000, 10000, 15000], LOST_MSG = 'x';
  const api = (p, d, o) => { calls.api++; return base.api(p, d, o); };
  const { ApiError, sessionGone, roomFrom, RESUME_TIMEOUT } = base;
  const credential = () => ({ code: online.code, token: online.token }), snapDec = { reset() {} }, connected = () => {}, renderLobby = () => {}, syncHud = () => { calls.hud++; }, setLobbyMsg = () => {};
  const openRoom = (r) => calls.opened.push(r), roomClosed = () => calls.closed++;
  const addEventListener = () => {}, setInterval = (fn) => ticks.push(fn), document = { hidden: false, addEventListener: (e, f) => vis.push(f) };
  const fns = eval(LOOP + ';({ lost, recover, rec, get netWeak() { return netWeak; }, get lostSince() { return lostSince; }, set lastSnapAt(v) { lastSnapAt = v; } })');
  return Object.assign(fns, { calls, stream, document, tick: () => ticks[0](), vis: () => vis[0](), setT: (v) => { T = v; }, now: () => T, leave: () => { online = null; }, swap: () => { online = { ...ROOM, code: 'NEW234' }; }, flush: () => new Promise((r) => globalThis.setTimeout(r, 15)) });   // giữ getter / setter của fns
}

describe('Khôi phục trong phòng: một đường, một yêu cầu (BUG-05)', () => {
  it('EventSource báo lỗi 5 lần liên tiếp → chỉ 1 yêu cầu resume đang chạy', async () => {
    let finish; const h = loopHarness(() => new Promise((ok) => { finish = ok; }));
    for (let i = 0; i < 5; i++) { h.lost(); h.recover(); }
    await h.flush(); assert.equal(h.calls.api, 1);
    finish(res(200, ROOM)); await h.flush();
  });
  it('lỗi tạm thời → giãn dần 2 → 5 → 10 → 15 s, không hỏi dồn', async () => {
    const h = loopHarness(() => { throw new TypeError('offline'); });
    h.lost(); h.recover(); await h.flush();
    const gaps = [];
    for (let i = 0; i < 4; i++) {
      const before = h.calls.api, t0 = h.now();
      h.recover(); await h.flush(); assert.equal(h.calls.api, before, 'chưa tới hạn thì không hỏi');
      h.setT(h.rec.next); h.recover(); await h.flush(); assert.equal(h.calls.api, before + 1);
      gaps.push(h.rec.next - h.now());
    }
    assert.deepEqual(gaps, [5000, 10000, 15000, 15000]);
  });
  it('404 của phòng đang ở → đóng phòng; phản hồi muộn sau khi rời / đổi phòng → bỏ qua (BUG-02)', async () => {
    const h = loopHarness(() => res(404, { error: 'x' }));
    h.lost(); h.recover(); await h.flush(); assert.equal(h.calls.closed, 1);
    for (const change of ['leave', 'swap']) {
      let finish; const g = loopHarness(() => new Promise((ok) => { finish = ok; }));
      g.lost(); g.recover(); await g.flush(); g[change](); finish(res(404, { error: 'x' })); await g.flush();
      assert.equal(g.calls.closed, 0, change);
    }
  });
  it('luồng đóng hẳn + resume 200 → mở lại phòng (một lần)', async () => {
    const h = loopHarness(() => res(200, ROOM));
    h.stream.readyState = 2; h.lost(); h.tick(); await h.flush();
    assert.equal(h.calls.opened.length, 1); h.tick(); await h.flush(); assert.equal(h.calls.opened.length, 1, 'không mở lại dồn trước hạn');
  });
  it('EventSource đang tự nối lại (CONNECTING) + resume 200 → không mở luồng thứ hai', async () => {
    const h = loopHarness(() => res(200, ROOM));
    h.stream.readyState = 0; h.lost(); h.recover(); await h.flush();
    assert.equal(h.calls.opened.length, 0);
  });
});

describe('Watchdog snapshot: luồng mở mà im lặng (BUG-06)', () => {
  it('> 3 s: báo mạng yếu; > 8 s: cắt luồng, đi đường khôi phục, mở lại', async () => {
    const h = loopHarness(() => res(200, ROOM));
    h.lastSnapAt = h.now(); h.setT(h.now() + 2000); h.tick(); assert.equal(h.netWeak, false);
    h.setT(h.now() + 2000); h.tick(); assert.equal(h.netWeak, true);
    h.setT(h.now() + 5000); h.tick(); await h.flush();
    assert.equal(h.calls.close, 1); assert.ok(h.lostSince > 0); assert.equal(h.calls.opened.length, 1);
  });
  it('đang mất kết nối mà luồng OPEN không có snapshot hợp lệ > 8 s → vẫn cắt và mở lại (không kẹt)', async () => {
    const h = loopHarness(() => res(200, ROOM));
    h.lastSnapAt = h.now(); h.lost(); h.setT(h.now() + 9000); h.tick(); await h.flush();
    assert.equal(h.calls.close, 1); assert.equal(h.calls.opened.length, 1);
  });
  it('tab nền: không tính là treo; quay lại tab thì cho thời gian chờ mới', async () => {
    const h = loopHarness(() => res(200, ROOM));
    h.lastSnapAt = h.now(); h.document.hidden = true; h.setT(h.now() + 60000); h.tick();
    assert.equal(h.calls.close, 0); assert.equal(h.lostSince, 0);
    h.document.hidden = false; h.vis(); h.setT(h.now() + 2000); h.tick();
    assert.equal(h.calls.close, 0, 'vừa quay lại: chưa cắt luồng'); assert.equal(h.netWeak, false);
  });
  it('quay lại tab khi luồng đã đóng → hỏi khôi phục ngay', async () => {
    const h = loopHarness(() => res(200, ROOM));
    h.stream.readyState = 2; h.vis(); await h.flush();
    assert.equal(h.calls.api, 1); assert.equal(h.calls.opened.length, 1);
  });
});

// enter(): rid + gửi lại an toàn (BUG-04) + bỏ phản hồi muộn (BUG-02)
const ENTER = part('// Gửi lại an toàn (BUG-04)', '// Phòng không còn nữa');
function enterHarness(handler) {
  const base = makeApi(handler), bodies = [], calls = { open: [], leave: 0 };
  const els = {}; const $ = (id) => (els[id] ||= { disabled: false, value: '789012' });
  let busy = false, recovering = null, online = null, msg = '', awakeAt = 0;
  const Sound = { ui() {} }, RECOVER_WAIT = [5, 5, 5], startGroup = 'tutorial', groupInfo = () => ({ start: 0 }), setLobbyMsg = (t) => { msg = t; };
  const api = (p, d, o) => { if (p === 'leave') { calls.leave++; return Promise.resolve({}); } bodies.push(JSON.parse(JSON.stringify(d))); return base.api(p, d, o); };
  const { ApiError, roomFrom } = base;
  const openRoom = (r) => calls.open.push(r);
  const fns = eval(ENTER + ';({ enter, leaveLobby: () => { lobbyGen++; }, setAvail: (v) => { netAvail = v; }, setChoosing: (v) => { choosing = v; }, canEnter })');
  return Object.assign(fns, { bodies, calls, $, msg: () => msg });
}
describe('enter(): gửi lại an toàn bằng rid (BUG-04)', () => {
  it('mất phản hồi 2 lần rồi được → cùng rid cả 3 lần, mở phòng 1 lần', async () => {
    let n = 0; const h = enterHarness(() => (++n < 3 ? Promise.reject(new TypeError('offline')) : res(200, ROOM)));
    await h.enter('join');
    assert.equal(h.bodies.length, 3); assert.match(h.bodies[0].rid, /^[0-9a-f]{32}$/);
    assert.ok(h.bodies.every((b) => b.rid === h.bodies[0].rid && b.code === '789012'));
    assert.deepEqual(h.calls.open, [ROOM]);
  });
  it('409 phòng đã đủ → không gửi lại; bấm lại dùng rid mới', async () => {
    const h = enterHarness(() => res(409, { error: 'Phòng đã đủ 2 người.' }));
    await h.enter('join'); assert.equal(h.bodies.length, 1); assert.equal(h.msg(), 'Phòng đã đủ hai người. Hãy xin mã phòng mới.');
    await h.enter('join'); assert.notEqual(h.bodies[1].rid, h.bodies[0].rid);
  });
  it('hết lượt gửi lại vì mạng → bấm lại cùng lựa chọn dùng lại rid cũ', async () => {
    const h = enterHarness(() => Promise.reject(new TypeError('offline')));
    await h.enter('create'); assert.equal(h.bodies.length, 3);
    await h.enter('create'); assert.equal(h.bodies[3].rid, h.bodies[0].rid);
  });
  it('rời sảnh khi phản hồi chưa về → không mở phòng, trả lại chỗ (BUG-02)', async () => {
    let finish; const h = enterHarness(() => new Promise((ok) => { finish = ok; }));
    const p = h.enter('create'); await new Promise((r) => setTimeout(r, 5)); h.leaveLobby(); finish(res(200, ROOM)); await p;
    assert.equal(h.calls.open.length, 0); assert.equal(h.calls.leave, 1);
  });
});

describe('Cold start + vào phòng: một trạng thái chung (BUG-07)', () => {
  it('đang kiểm tra / máy chủ chưa trả lời / đang chọn lời mời → enter() (nút hay Enter) không gửi gì', async () => {
    for (const st of ['checking', 'failed']) {
      const h = enterHarness(() => res(200, ROOM)); h.setAvail(st);
      await h.enter('join'); await h.enter('create');
      assert.equal(h.bodies.length, 0, st); assert.equal(h.canEnter(), false);
    }
    const h = enterHarness(() => res(200, ROOM)); h.setChoosing(true); await h.enter('join'); assert.equal(h.bodies.length, 0);
    const ok = enterHarness(() => res(200, ROOM)); ok.setAvail('ready'); await ok.enter('join'); assert.equal(ok.calls.open.length, 1);
  });
  it('Enter trong ô mã gọi enter("join") (cùng điều kiện)', () => {
    assert.match(src, /\$\('joinCode'\)\.addEventListener\('keydown', \(e\) => \{ if \(e\.key === 'Enter'\) enter\('join'\); \}\);/);
  });
  it('mã sai dạng → báo, không gọi máy chủ; 404 / 409 / mất mạng → thông báo rõ', async () => {
    const bad = enterHarness(() => res(200, ROOM)); bad.$('joinCode').value = 'abc';
    await bad.enter('join'); assert.equal(bad.bodies.length, 0); assert.match(bad.msg(), /6 chữ số/);
    const gone = enterHarness(() => res(404, { error: 'Không tìm thấy phòng.' })); await gone.enter('join');
    assert.equal(gone.msg(), 'Phòng này đã đóng hoặc hết hạn.');
    const off = enterHarness(() => Promise.reject(new TypeError('offline'))); await off.enter('join');
    assert.equal(off.msg(), 'Chưa kết nối được máy chủ. Vui lòng thử lại.');
  });
});

// wakeServer / stopWake với fetch + hẹn giờ + đồng hồ giả
const WAKE = part('const WAKE_MAX', "$('wakeRetry').onclick");
function wakeHarness() {
  const timers = [], fetches = [], els = {};
  const $ = (id) => (els[id] ||= { hidden: true, textContent: '', disabled: false });
  let T = 0, netAvail = 'idle', locks = 0;
  const performance = { now: () => T };
  const setTimeout = (fn, ms) => timers.push({ fn, ms, on: true }), clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].on = false; };
  const setInterval = setTimeout, clearInterval = clearTimeout, lobbyLock = () => { locks++; };
  const fetch = (u, o) => new Promise((ok, no) => { const f = { ok, no, signal: o.signal }; fetches.push(f); o.signal.addEventListener('abort', () => no(new Error('abort'))); });
  const fns = eval(WAKE + ';({ wakeServer, stopWake, get wake() { return wake; }, setAwake: (v) => { awakeAt = v; } })');
  const fire = (ms) => { const t = timers.filter((x) => x.on && x.ms === ms).at(-1); assert.ok(t, 'không có hẹn giờ ' + ms); t.on = false; t.fn(); };
  return Object.assign(fns, { timers, fetches, $, fire, setT: (v) => { T = v; }, now: () => T, avail: () => netAvail, live: () => timers.filter((x) => x.on).length, flush: () => new Promise((r) => globalThis.setTimeout(r, 5)) });
}
describe('wakeServer: vòng đời đánh thức máy chủ', () => {
  it('trả lời ngay → ready, ẩn hộp chờ, xoá hẹn giờ; trong 60 s không hỏi lại', async () => {
    const h = wakeHarness(), p = h.wakeServer();
    assert.equal(h.avail(), 'checking');
    h.fetches[0].ok({ ok: true }); await p;
    assert.equal(h.avail(), 'ready'); assert.equal(h.$('wakeBox').hidden, true); assert.equal(h.live(), 0);
    h.setT(30000); await h.wakeServer(); assert.equal(h.fetches.length, 1);
  });
  it('rời sảnh giữa chừng → huỷ request + hẹn giờ ngay; request cũ về muộn không mở khoá sảnh mới', async () => {
    const h = wakeHarness(), p1 = h.wakeServer();
    h.stopWake();
    assert.equal(h.fetches[0].signal.aborted, true); assert.equal(h.avail(), 'idle'); assert.equal(h.$('wakeBox').hidden, true);
    await p1; assert.equal(h.live(), 0, 'không còn hẹn giờ sau khi huỷ');
    const p2 = h.wakeServer(); assert.equal(h.avail(), 'checking');
    h.fetches[0].ok({ ok: true }); await h.flush();
    assert.equal(h.avail(), 'checking', 'phản hồi của lần cũ không được đổi trạng thái lần mới');
    h.fetches[1].ok({ ok: true }); await p2; assert.equal(h.avail(), 'ready');
  });
  it('không trả lời → tổng ≤ 90 s, lần hỏi cuối giới hạn theo thời gian còn lại, rồi failed + Thử lại', async () => {
    const h = wakeHarness(), p = h.wakeServer(), tries = [];
    for (let i = 0; i < 40 && h.wake; i++) {
      const tm = h.timers.filter((x) => x.on && x.ms !== 800 && x.ms !== 1000).at(-1); tries.push(tm.ms);
      h.setT(h.now() + tm.ms); h.fetches.at(-1).no(new Error('timeout')); await h.flush();
      if (!h.wake) break;
      const gap = h.timers.filter((x) => x.on && x.ms !== 800 && x.ms !== 1000).at(-1); h.setT(h.now() + gap.ms); gap.on = false; gap.fn(); await h.flush();
    }
    await p;
    assert.equal(h.avail(), 'failed'); assert.equal(h.$('wakeRetry').hidden, false); assert.equal(h.$('wakeTitle').textContent, 'Máy chủ chưa trả lời');
    assert.ok(h.now() <= 90000, 'tổng thời gian ' + h.now());
    assert.ok(tries.every((ms) => ms <= 8000), 'mỗi lần hỏi ≤ 8 s: ' + tries);
    assert.equal(h.live(), 0, 'không còn hẹn giờ');
  });
});
