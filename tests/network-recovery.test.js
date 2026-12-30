'use strict';
// RC v0.6.0 Round 2 · PR 1: luồng kẹt CONNECTING (RC-01), onopen không phải bằng chứng hồi phục (RC-04), chiều gửi input hỏng (RC-06),
// lệnh cũ không đè phòng mới (RC-08). Chạy chính các đoạn trong public/app.js (cắt theo mốc) với đồng hồ / luồng / fetch giả.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'app.js'), 'utf8');
const part = (a, b) => { const i = src.indexOf(a); assert.ok(i >= 0, 'thiếu mốc ' + a); const j = src.indexOf(b, i); assert.ok(j > i, 'thiếu mốc ' + b); return src.slice(i, j); };
const API = part('const API_TIMEOUT', 'const credential');
const INPUT = part('// Input gửi dạng frame', '// Vẽ Online');
const LOOP = part('const LOST_LONG', 'const LOST_MSG');
const COMMAND = part('async function command(action)', '// =====');

const TOKEN = 'a'.repeat(48), ROOM = { code: 'ABC234', role: 'tiger', token: TOKEN };
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) });
const flush = () => new Promise((r) => setTimeout(r, 15));

// Một harness gồm đường khôi phục + watchdog + gửi input. Luồng giả: readyState 0 / 1 / 2; openRoom giả tạo luồng mới (đếm số luồng đang sống).
function harness(handler, { ready = true } = {}) {
  const fetch = (url, init) => new Promise((ok, no) => {
    const abort = () => no(Object.assign(new Error('aborted'), { name: 'AbortError' }));
    if (init.signal.aborted) return abort();
    init.signal.addEventListener('abort', abort);
    Promise.resolve().then(() => handler(url.slice(5), init)).then(ok, no);
  });
  void fetch;
  const base = eval(API + ';({ api, ApiError, sessionGone, roomFrom, RESUME_TIMEOUT })');
  const calls = { resume: 0, input: 0, closed: 0, hud: 0, streams: [], inputBodies: [] };
  let T = 1000; const performance = { now: () => T };
  let online = { ...ROOM }, view = 'game', roomReady = ready, netSeen = ready, networkReady = ready, requestGeneration = 1;
  let sequence = 0, previousInput = '', pendingJump = false, pendingSkill = false, netRev = 0, predictor = null;
  let unacked = [], sentLog = [], inflight = 0, postQueued = false;
  const bear = {}, tiger = {}, holders = new Map(), roleKeys = () => ['ArrowLeft', 'ArrowRight', 'ArrowUp'];
  const diag = { d: { posts: 0, postFail: 0 }, input() {}, rtt() {} }, viaLink = (dir, fn) => fn();
  const mkStream = (state) => { const st = { readyState: state, close() { if (this.readyState !== 2) { this.readyState = 2; calls.live--; } } }; calls.live = (calls.live || 0) + 1; calls.streams.push(st); return st; };
  let stream = mkStream(1);
  const Sound = { ui() {} }, RECOVER_WAIT = [2000, 5000, 10000, 15000], LOST_MSG = 'x';
  const api = (p, d, o) => { if (p === 'resume') calls.resume++; if (p === 'input') { calls.input++; calls.inputBodies.push(d); } return base.api(p, d, o); };
  const { ApiError, sessionGone, roomFrom, RESUME_TIMEOUT } = base;
  const credential = () => ({ code: online.code, token: online.token }), snapDec = { reset() {} }, renderLobby = () => {}, syncHud = () => { calls.hud++; }, setLobbyMsg = () => {};
  const roomClosed = () => { calls.closed++; online = null; };
  const ticks = [], vis = [], wins = {}, addEventListener = (e, f) => { wins[e] = f; };
  const setInterval = (fn) => ticks.push(fn), document = { hidden: false, addEventListener: (e, f) => vis.push(f) };
  const h = eval(INPUT + LOOP + `;function connected(f) { if (networkReady !== f) { networkReady = f; unacked = []; sentLog = []; upSince = 0; upWeak = false; } }
function openRoom(r) { if (stream) stream.close(); online = r; stream = mkStream(0); lastSnapAt = T; }   // luồng mới bắt đầu ở CONNECTING như EventSource thật
({ lost, recover, rec, sendInput, postFrames,
    get netWeak() { return netWeak; }, get upWeak() { return upWeak; }, get lostSince() { return lostSince; }, get unacked() { return unacked; },
    get stream() { return stream; }, set lastSnapAt(v) { lastSnapAt = v; }, get lastSnapAt() { return lastSnapAt; },
    snap() { lastSnapAt = T; lostSince = 0; lostLong = false; rec.tries = 0; rec.next = 0; if (netWeak) netWeak = false; networkReady = true; },
    press(k, on) { if (on) holders.set(k, new Set()); else holders.delete(k); }, jump() { pendingJump = true; },
    leave() { online = null; }, swap() { online = { ...ROOM, code: 'NEW234' }; } })`);
  // Một giây đồng hồ: chạy watchdog (setInterval 1 s) + 2 nhịp heartbeat (500 ms, như openRoom)
  const second = async () => { for (let k = 0; k < 2; k++) { T += 500; if (online && networkReady) h.sendInput(true); await flush(); } ticks[0](); await flush(); };
  return Object.assign(h, { calls, document, second, vis: () => vis[0](), back: () => wins.online(), now: () => T, setT: (v) => { T = v; } });
}

describe('RC-01 · EventSource kẹt CONNECTING', () => {
  it('kết nối lần đầu treo ở CONNECTING (không có onerror) → sau ~8 s cắt, hỏi resume, mở luồng mới; không kẹt mãi', async () => {
    const h = harness(() => res(200, ROOM));
    h.stream.readyState = 0; h.lastSnapAt = h.now();
    for (let s = 0; s < 7; s++) await h.second();
    assert.equal(h.calls.resume, 0, 'chưa tới 8 s: không làm gì');
    for (let s = 0; s < 3; s++) await h.second();
    assert.ok(h.calls.resume >= 1); assert.equal(h.calls.streams.length, 2, 'mở đúng một luồng mới'); assert.equal(h.calls.live, 1, 'chỉ một luồng sống');
  });
  it('CONNECTING sau lỗi mạng, resume vẫn 200 liên tục → vẫn thay luồng (trước đây: resume mãi, không thay luồng)', async () => {
    const h = harness(() => res(200, ROOM));
    h.lastSnapAt = h.now(); h.stream.readyState = 0; h.lost(); h.recover(); await flush();
    for (let s = 0; s < 60; s++) { if (h.stream.readyState === 1) h.stream.readyState = 0; await h.second(); }   // mọi luồng mới cũng kẹt CONNECTING
    const n = h.calls.streams.length;
    assert.ok(n >= 3 && n <= 8, '60 s kẹt: thay luồng định kỳ, không bão (được ' + n + ')');
    assert.ok(h.calls.live <= 1, 'không có luồng mồ côi');
    assert.ok(h.calls.resume <= 12, 'resume giãn theo backoff (được ' + h.calls.resume + ')');
  });
  it('CONNECTING rồi máy chủ trả 404 → đóng phòng, không mở luồng mới', async () => {
    const h = harness(() => res(404, { error: 'x' }));
    h.lastSnapAt = h.now(); h.stream.readyState = 0;
    for (let s = 0; s < 10; s++) await h.second();
    assert.equal(h.calls.closed, 1); assert.equal(h.calls.streams.length, 1);
  });
  it('CONNECTING khi tab nền → không tính; quay lại tab thì có 8 s mới rồi mới cắt', async () => {
    const h = harness(() => res(200, ROOM));
    h.lastSnapAt = h.now(); h.stream.readyState = 0; h.document.hidden = true;
    for (let s = 0; s < 30; s++) await h.second();
    assert.equal(h.calls.resume, 0); assert.equal(h.calls.streams.length, 1);
    h.document.hidden = false; h.vis();
    for (let s = 0; s < 7; s++) await h.second();
    assert.equal(h.calls.streams.length, 1, 'vừa quay lại: chưa cắt');
    for (let s = 0; s < 3; s++) await h.second();
    assert.equal(h.calls.streams.length, 2);
  });
  it('CONNECTING rồi rời phòng / sang phòng khác → resume cũ về muộn bị bỏ, không mở luồng cho phòng cũ', async () => {
    for (const change of ['leave', 'swap']) {
      let finish; const h = harness(() => new Promise((ok) => { finish = ok; }));
      h.lastSnapAt = h.now(); h.stream.readyState = 0;
      for (let s = 0; s < 9; s++) await h.second();
      assert.equal(h.calls.resume, 1);
      h[change](); finish(res(200, ROOM)); await flush();
      assert.equal(h.calls.streams.length, 1, change);
    }
  });
  it('mạng trở lại trước 8 s (có snapshot) → không cắt luồng', async () => {
    const h = harness(() => res(200, ROOM));
    h.lastSnapAt = h.now(); h.stream.readyState = 0;
    for (let s = 0; s < 5; s++) await h.second();
    h.stream.readyState = 1; h.snap();
    for (let s = 0; s < 6; s++) { await h.second(); h.snap(); }
    assert.equal(h.calls.streams.length, 1); assert.equal(h.calls.resume, 0);
  });
  it('kết nối chập chờn liên tục 2 phút → mỗi lúc một luồng, một resume', async () => {
    let pending = 0; const h = harness(() => { pending++; return new Promise((ok) => setTimeout(() => { pending--; ok(res(200, ROOM)); }, 5)); });
    h.lastSnapAt = h.now();
    for (let s = 0; s < 120; s++) {
      if (s % 7 === 3) { h.stream.readyState = 0; h.lost(); h.recover(); }   // onerror
      if (s % 11 === 0 && h.stream.readyState !== 2) { h.stream.readyState = 1; h.snap(); }
      await h.second();
      assert.ok(pending <= 1, 'không có hai resume cùng lúc'); assert.ok(h.calls.live <= 1, 'không quá một luồng sống');
    }
  });
});

describe('Máy có mạng lại (sự kiện online): nối lại ngay', () => {
  it('đang ở khoảng giãn dài → hỏi resume ngay, mở đúng một luồng mới', async () => {
    let up = false; const h = harness(() => { if (!up) throw new TypeError('offline'); return res(200, ROOM); });
    h.lastSnapAt = h.now(); h.stream.close(); h.lost();
    for (let s = 0; s < 12; s++) await h.second();
    const n = h.calls.resume; up = true; await h.second(); assert.equal(h.calls.resume, n, 'còn trong khoảng giãn: chưa tự thử');
    h.back(); await flush();
    assert.equal(h.calls.resume, n + 1); assert.equal(h.calls.streams.length, 2); assert.equal(h.calls.live, 1);
  });
  it('luồng kẹt CONNECTING và resume cũ còn treo → bỏ cả hai, thay bằng một luồng', async () => {
    let first = true; const h = harness(() => { if (first) { first = false; return new Promise(() => {}); } return res(200, ROOM); });
    h.stream.readyState = 0; h.lost(); h.recover(); await flush(); assert.equal(h.calls.resume, 1);
    h.back(); await flush();
    assert.equal(h.calls.resume, 2); assert.equal(h.calls.streams.length, 2); assert.equal(h.calls.live, 1);
  });
  it('có mạng báo lại nhưng vẫn lỗi → quay về giãn dần; sự kiện sau vẫn thử được', async () => {
    let up = false; const h = harness(() => { if (!up) throw new TypeError('offline'); return res(200, ROOM); });
    h.stream.close(); h.lost(); h.back(); await flush(); assert.equal(h.calls.resume, 1); assert.equal(h.calls.closed, 0, 'giữ phiên');
    await h.second(); assert.equal(h.calls.resume, 1, 'không dồn dập');
    up = true; h.back(); await flush(); assert.equal(h.calls.streams.length, 2);
  });
  it('luồng đang khỏe hoặc đã rời phòng → không làm gì', async () => {
    const h = harness(() => res(200, ROOM)); h.back(); await flush();
    assert.equal(h.calls.resume, 0); assert.equal(h.stream.readyState, 1);
    h.lost(); h.leave(); h.back(); await flush(); assert.equal(h.calls.resume, 0);
  });
});

describe('RC-04 · onopen không phải bằng chứng đã hồi phục', () => {
  it('app.js không còn đặt lại thời gian chờ ở onopen', () => {
    assert.doesNotMatch(src, /stream\.onopen\s*=\s*\(\)\s*=>\s*\{\s*lastSnapAt/);
  });
  it('mở / lỗi lặp lại mỗi 5 s, không có snapshot → vẫn bị coi là treo và được thay luồng', async () => {
    const h = harness(() => res(200, ROOM));
    h.lastSnapAt = h.now();
    for (let s = 0; s < 60; s++) {
      if (s % 5 === 0) { h.stream.readyState = 0; h.lost(); h.recover(); } else if (h.stream.readyState === 0) h.stream.readyState = 1;   // error → open (onopen không làm gì)
      await h.second();
    }
    assert.ok(h.calls.streams.length >= 3, 'được ' + h.calls.streams.length); assert.ok(h.calls.live <= 1);
  });
  it('snapshot hỏng / delta chưa ghép được không làm tươi watchdog (chỉ bản hợp lệ mới tính)', () => {
    const m = part('stream.onmessage = (e) => {', 'viaLink(');
    assert.match(m, /try \{ s = JSON\.parse\(e\.data\); \} catch/);
    assert.match(m, /if \(!s\.game\) return;/);
    assert.doesNotMatch(m, /lastSnapAt/);
  });
  it('sau khi nhận snapshot hợp lệ → về bình thường, hết mạng yếu', async () => {
    const h = harness(() => res(200, ROOM));
    h.lastSnapAt = h.now();
    for (let s = 0; s < 4; s++) await h.second();
    assert.equal(h.netWeak, true);
    h.snap(); await h.second();
    assert.equal(h.netWeak, false); assert.equal(h.calls.streams.length, 1);
  });
});

describe('RC-06 · SSE khoẻ nhưng POST input hỏng', () => {
  const failing = (state) => (p) => { if (p === 'resume') return res(200, ROOM); if (state.down) throw new TypeError('offline'); return res(200, { ok: true, seq: state.seq }); };
  it('một POST lỗi → không báo; lỗi liên tục > 3 s → banner "thao tác chưa gửi được"; có lại → tắt', async () => {
    const st = { down: true, seq: 0 }, h = harness(failing(st));
    h.lastSnapAt = h.now();
    await h.second(); h.snap();
    assert.equal(h.upWeak, false, 'mới lỗi 1 s');
    for (let s = 0; s < 3; s++) { await h.second(); h.snap(); }
    assert.equal(h.upWeak, true);
    assert.equal(h.netWeak, false, 'chiều nhận vẫn khoẻ'); assert.equal(h.calls.streams.length, 1, 'không đóng SSE đang khoẻ');
    st.down = false; st.seq = 1e18; await h.second(); h.snap();
    assert.equal(h.upWeak, false);
  });
  it('mất chiều gửi 10 s trong lúc giữ phím và nhảy liên tục → có lại chỉ gửi frame ≤ 1,5 s tuổi, không phát lại nhảy cũ', async () => {
    const st = { down: true, seq: 0 }, h = harness(failing(st));
    h.lastSnapAt = h.now(); h.press('ArrowRight', true);
    for (let s = 0; s < 10; s++) { h.jump(); h.sendInput(); await h.second(); h.snap(); }
    h.press('ArrowRight', false); h.sendInput(); await flush();   // thả phím trước khi mạng về
    st.down = false; st.seq = 0; h.calls.inputBodies.length = 0;
    h.sendInput(true); await flush();
    const frames = [...new Map(h.calls.inputBodies.flatMap((b) => b.frames).map((f) => [f.seq, f])).values()].sort((a, b) => a.seq - b.seq);
    assert.ok(frames.length > 0 && frames.length <= 8, 'chỉ frame của ~1,5 s cuối (được ' + frames.length + ', 10 s mất mạng sinh ra > 30)');
    assert.ok(frames.every((f) => !f.jump), 'không gửi lại nhảy cũ');
    assert.equal(frames[frames.length - 1].held[1], false, 'frame mới nhất = phím đã thả');
  });
  it('ACK chậm nhưng vẫn tiến (POST thành công mỗi lần) → không báo', async () => {
    let seq = 0; const h = harness((p) => new Promise((ok) => setTimeout(() => ok(res(200, { ok: true, seq: ++seq })), 40)));
    h.lastSnapAt = h.now();
    for (let s = 0; s < 8; s++) { await h.second(); await flush(); await flush(); await flush(); h.snap(); }
    assert.equal(h.upWeak, false);
  });
  it('đứng yên / sảnh chưa đủ người / tab nền → không báo', async () => {
    const st = { down: true, seq: 0 }, h = harness(failing(st), { ready: false });
    h.lastSnapAt = h.now();
    for (let s = 0; s < 6; s++) { await h.second(); h.lastSnapAt = h.now(); }
    assert.equal(h.upWeak, false, 'chưa sẵn sàng: không gửi input, không báo');
    const g = harness(failing(st)); g.lastSnapAt = g.now(); g.document.hidden = true;
    for (let s = 0; s < 6; s++) { await g.second(); g.snap(); }
    assert.equal(g.upWeak, false, 'tab nền');
  });
  it('đổi màn / mất kết nối trong lúc chờ (connected(false)) → xoá trạng thái chờ, không báo nhầm', async () => {
    const st = { down: true, seq: 0 }, h = harness(failing(st));
    h.lastSnapAt = h.now();
    for (let s = 0; s < 4; s++) { await h.second(); h.snap(); }
    assert.equal(h.upWeak, true);
    h.lost();
    assert.equal(h.upWeak, false); assert.equal(h.unacked.length, 0, 'input cũ bị xoá khi mất kết nối');
  });
});

describe('RC-08 · lệnh cũ không đè trạng thái phòng mới', () => {
  it('lệnh phòng A lỗi về muộn sau khi đã sang phòng B → không setStatus', async () => {
    let finish, status = null, online = { ...ROOM }, requestGeneration = 1;
    const networkReady = true, credential = () => ({ code: online.code, token: online.token }), setStatus = (m) => { status = m; };
    const api = () => new Promise((ok, no) => { finish = no; });
    const command = eval('(' + COMMAND.replace('async function command(action)', 'async function (action)') + ')');
    const p = command('retry');
    online = { ...ROOM, code: 'NEW234' }; requestGeneration++;
    finish(new Error('Lỗi phòng cũ')); await p;
    assert.equal(status, null);
    online = { ...ROOM }; const q = command('retry'); finish(new Error('Lỗi thật')); await q;
    assert.equal(status, 'Lỗi thật', 'lỗi của phòng hiện tại vẫn báo');
  });
});
