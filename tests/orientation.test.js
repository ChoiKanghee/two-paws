'use strict';
// Mobile Landscape Experience: chạy chính public/orientation.js (hàm thuần + bộ điều khiển trong DOM giả, đồng hồ giả).
// Phủ state machine, dọn hẹn giờ, tính lại @media / vw-vh theo kích thước logic, bàn phím ảo, tab nền, desktop không đổi.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = path.join(__dirname, '..', 'public', 'orientation.js');
const SRC = fs.readFileSync(FILE, 'utf8');
const O = require(FILE);

function node(tag = 'DIV') {
  const cls = new Set(), kids = {};
  return { tagName: tag, hidden: false, inert: false, style: { setProperty(k, v) { this[k] = v; } }, offsetWidth: 1, children: [],
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, on) => { (on ?? !cls.has(c)) ? cls.add(c) : cls.delete(c); } },
    querySelector(sel) { return (kids[sel] ||= node()); }, append(n) { this.children.push(n); }, focus() {}, hasAttribute: () => false };
}
// Môi trường giả: cửa sổ w×h, đồng hồ tay, stylesheet nhỏ giống style.css / art-v5.css.
function boot({ w = 390, h = 844, mobile = true, motion, fs: fsMode } = {}) {
  let now = 0, seq = 0;
  const timers = new Map(), listeners = {}, docListeners = {};
  const add = (bag) => (t, f) => (bag[t] ||= []).push(f);
  const fire = (bag, t, e) => (bag[t] || []).forEach((f) => f(e));
  const media = (t, kids = []) => ({ media: { mediaText: t }, cssRules: kids });
  const style = (t) => ({ style: { cssText: t } });
  const inner = style('font-size: clamp(11px, 1.6vw, 15px);');
  const rules = [media('(orientation: portrait)'), media('(max-width: 700px)'), media('(orientation: landscape) and (max-height: 600px)'),
    media('(prefers-reduced-motion: reduce)'), style('width: min(46vw, 79vh, 735px); top: calc(5vh + var(--st));'), style('color: red;'), media('(min-width: 761px)', [inner])];
  const own = { ownerNode: { hasAttribute: (a) => a === 'data-kt' }, cssRules: [media('(orientation: portrait)')] };
  const game = node('SECTION'); game.hidden = true;
  const intro = node('SECTION'), menu = node('SECTION'), script = node('SCRIPT');
  const html = node('HTML'), calls = { release: 0, fs: 0, lock: 0 };
  if (fsMode) html.requestFullscreen = () => { calls.fs++; return fsMode === 'deny' ? Promise.reject(new Error('denied')) : Promise.resolve(); };
  const document = {
    documentElement: html, hidden: false, activeElement: null, styleSheets: [{ ownerNode: { hasAttribute: () => false }, cssRules: rules }, own],
    body: { children: [menu, script], append(n) { this.children.push(n); } },
    getElementById: (id) => (id === 'screen-game' ? game : id === 'rotTpl' ? { content: { firstElementChild: { cloneNode: () => intro } } } : null),
    createElement: () => node('I'), addEventListener: add(docListeners),
  };
  const ctx = {
    document, navigator: { userAgent: mobile ? 'Mozilla/5.0 (Linux; Android 14) Mobile' : 'Mozilla/5.0 (Windows NT 10.0)' },
    innerWidth: w, innerHeight: h, localStorage: { getItem: () => (motion ? JSON.stringify({ motion }) : null) },
    matchMedia: (q) => ({ matches: q.includes('pointer: coarse') ? mobile : false }),
    screen: { orientation: { lock: () => { calls.lock++; return Promise.reject(new Error('not allowed')); } } },
    performance: { now: () => now }, Event: class { constructor(t) { this.type = t; } },
    addEventListener: add(listeners), dispatchEvent: (e) => fire(listeners, e.type, e),
    setTimeout: (f, ms) => { timers.set(++seq, { f, at: now + ms }); return seq; }, clearTimeout: (id) => timers.delete(id),
    setInterval: (f, ms) => { timers.set(++seq, { f, at: now + ms, every: ms }); return seq; }, clearInterval: (id) => timers.delete(id),
    releaseAll: () => calls.release++, console,
  };
  ctx.window = ctx;
  vm.runInNewContext(SRC, ctx);
  const env = {
    ctx, calls, timers, intro, menu, game, html, rules, inner, own, listeners,
    get state() { return ctx.ktOrient.state(); },
    advance(ms) {   // chạy hẹn giờ đến hạn theo thứ tự thời gian
      const stop = now + ms;
      for (;;) {
        let id = null, t = null;
        for (const [k, v] of timers) if (v.at <= stop && (!t || v.at < t.at)) { id = k; t = v; }
        if (!t) break;
        now = t.at;
        if (t.every) t.at += t.every; else timers.delete(id);
        t.f();
      }
      now = stop;
    },
    resize(W, H) { ctx.innerWidth = W; ctx.innerHeight = H; fire(listeners, 'resize', {}); },
    visibility(hidden) { document.hidden = hidden; fire(docListeners, 'visibilitychange', {}); },
  };
  return env;
}

describe('Mobile Landscape · hàm thuần', () => {
  it('state machine', () => {
    const n = O.nextState;
    assert.equal(n('desktop', 'check', true, false), 'desktop');
    assert.equal(n('desktop', 'skip', true, false), 'desktop');
    assert.equal(n('native-landscape', 'check', true, false), 'portrait-intro', 'menu về dọc: hướng dẫn lại');
    assert.equal(n('native-landscape', 'check', true, true), 'rotated-landscape', 'đang chơi về dọc: xoay CSS ngay');
    assert.equal(n('portrait-intro', 'check', true, false), 'portrait-intro');
    assert.equal(n('portrait-intro', 'check', false, false), 'native-landscape', 'xoay thật giữa hướng dẫn');
    assert.equal(n('portrait-intro', 'skip', true, false), 'rotated-landscape');
    assert.equal(n('portrait-intro', 'skip', false, false), 'native-landscape');
    assert.equal(n('rotated-landscape', 'check', false, true), 'native-landscape', 'CSS → ngang thật');
    assert.equal(n('rotated-landscape', 'check', true, false), 'rotated-landscape', 'không xoay hai lần');
    assert.equal(n('rotated-landscape', 'skip', true, false), 'rotated-landscape');
    assert.equal(n('native-landscape', 'skip', true, false), 'native-landscape');
  });
  it('ánh xạ tọa độ: điểm logic (x, y) hiện ở màn hình (pw − y, x) và đọc ngược đúng', () => {
    const pw = 390;
    for (const [x, y] of [[0, 0], [844, 390], [100, 50], [600, 300]]) {
      assert.deepEqual(O.mapPoint(pw - y, x, true, pw), { x, y });
      assert.deepEqual(O.mapPoint(x, y, false, pw), { x, y });
    }
    // phần tử logic x 100–160, y 300–360 → màn hình left 30, right 90, top 100, bottom 160
    const r = O.mapRect({ left: 30, right: 90, top: 100, bottom: 160, width: 60, height: 60 }, true, pw);
    assert.deepEqual(r, { left: 100, right: 160, top: 300, bottom: 360, width: 60, height: 60 });
    const raw = { left: 1, right: 2, top: 3, bottom: 4 };
    assert.equal(O.mapRect(raw, false, pw), raw, 'không xoay: trả nguyên rect');
  });
  it('đổi vw ↔ vh (kể cả dvh / svw), không đụng vmin / tên khác', () => {
    assert.equal(O.swapUnits('clamp(200px, 26vw, 340px)'), 'clamp(200px, 26vh, 340px)');
    assert.equal(O.swapUnits('calc(100vh - 140px) 12.5dvh 3svw'), 'calc(100vw - 140px) 12.5dvw 3svh');
    assert.equal(O.swapUnits('min(4vmin, 2vmax) overview'), 'min(4vmin, 2vmax) overview');
  });
  it('media query tính theo kích thước logic', () => {
    const mm = (f) => f === '(prefers-reduced-motion: reduce)';
    const L = (t) => O.matchLogical(t, 844, 390, mm);
    assert.equal(L('(orientation: portrait)'), false);
    assert.equal(L('(orientation: landscape) and (max-height: 600px)'), true);
    assert.equal(L('(max-width: 700px)'), false);
    assert.equal(L('(min-width: 761px) and (max-height: 820px) and (min-height: 521px)'), false);
    assert.equal(L('(orientation: landscape) and (max-height: 460px) and (min-width: 600px) and (max-width: 899px)'), true);
    assert.equal(L('(prefers-reduced-motion: reduce)'), true);
    assert.equal(L('not all and (orientation: portrait)'), true);
    assert.equal(L('(max-width: 10px), (orientation: landscape)'), true);
    assert.equal(L('only screen and (min-width: 40em)'), true);
  });
});

describe('Mobile Landscape · bộ điều khiển (DOM giả)', () => {
  it('OR-26 desktop: không hướng dẫn, không xoay, không đăng ký sự kiện', () => {
    const e = boot({ w: 390, h: 844, mobile: false });
    assert.equal(e.state, 'desktop');
    assert.equal(e.timers.size, 0);
    assert.equal(e.listeners.resize, undefined);
    assert.equal(e.html.classList.contains('kt-rot'), false);
    assert.equal(e.rules[0].media.mediaText, '(orientation: portrait)');
  });
  it('OR-04 mở khi đã nằm ngang: vào thẳng, không hướng dẫn, không xoay', () => {
    const e = boot({ w: 844, h: 390 });
    assert.equal(e.state, 'native-landscape');
    assert.equal(e.timers.size, 0);
    assert.equal(e.html.classList.contains('kt-rot'), false);
  });
  it('OR-01 / OR-03 dọc: hướng dẫn đúng 3 giây rồi xoay CSS, @media và vw/vh theo logic, dọn hẹn giờ', () => {
    const e = boot();
    assert.equal(e.state, 'portrait-intro');
    assert.equal(e.intro.hidden, false); assert.ok(e.intro.classList.contains('running'));
    assert.equal(e.menu.inert, true, 'nền sau hướng dẫn không nhận focus');
    assert.equal(e.timers.size, 2, 'một đếm ngược + một nhịp chữ');
    e.advance(2999); assert.equal(e.state, 'portrait-intro');
    assert.equal(e.intro.querySelector('#rotTimer').textContent, 'Tự chuyển ngang sau 1 giây');
    e.advance(1);
    assert.equal(e.state, 'rotated-landscape');
    assert.equal(e.timers.size, 0, 'không còn hẹn giờ nào');
    assert.equal(e.intro.hidden, true); assert.equal(e.menu.inert, false);
    assert.ok(e.html.classList.contains('kt-rot'));
    assert.equal(e.html.style['--kt-lw'], '844px'); assert.equal(e.html.style['--kt-lh'], '390px'); assert.equal(e.html.style['--kt-pw'], '390px');
    assert.deepEqual(e.rules.slice(0, 4).map((r) => r.media.mediaText), ['not all', 'not all', 'all', 'not all']);
    assert.equal(e.rules[4].style.cssText, 'width: min(46vh, 79vw, 735px); top: calc(5vw + var(--st));');
    assert.equal(e.rules[5].style.cssText, 'color: red;');
    assert.equal(e.inner.style.cssText, 'font-size: clamp(11px, 1.6vh, 15px);', 'rule lồng trong @media cũng đổi');
    assert.equal(e.rules[6].media.mediaText, 'all');
    assert.equal(e.own.cssRules[0].media.mediaText, '(orientation: portrait)', 'orientation.css (data-kt) không bị đụng');
    assert.ok(e.calls.release >= 1, 'thả phím khi đổi hướng');
  });
  it('OR-02 xoay thật trước 3 giây: vào ngay, hẹn giờ cũ không chuyển sai', () => {
    const e = boot();
    e.advance(1200); e.resize(844, 390);
    assert.equal(e.state, 'native-landscape'); assert.equal(e.timers.size, 0);
    e.advance(5000); assert.equal(e.state, 'native-landscape');
    assert.equal(e.html.classList.contains('kt-rot'), false);
  });
  it('OR-05 / OR-07 / OR-08 Chơi toàn màn hình: bỏ đếm ngược ngay; fullscreen bị từ chối không có unhandled rejection', async () => {
    const bad = []; const on = (r) => bad.push(r); process.on('unhandledRejection', on);
    const e = boot({ fs: 'deny' });
    e.intro.querySelector('#rotCta').onclick();
    assert.equal(e.state, 'rotated-landscape'); assert.equal(e.timers.size, 0); assert.equal(e.calls.fs, 1);
    const ok = boot({ fs: 'ok' });
    ok.intro.querySelector('#rotCta').onclick();
    await new Promise((r) => setImmediate(r));
    assert.equal(ok.calls.lock, 1, 'fullscreen được → thử khóa ngang (bị từ chối vẫn ổn)');
    assert.equal(ok.state, 'rotated-landscape', 'khóa thất bại: CSS landscape giữ nguyên');
    await new Promise((r) => setImmediate(r));
    process.off('unhandledRejection', on);
    assert.deepEqual(bad, []);
  });
  it('không hỗ trợ fullscreen (iPhone): nút ghi "Chơi ngay"', () => {
    const e = boot();
    assert.equal(e.intro.querySelector('#rotCta').querySelector('span').textContent, 'Chơi ngay');
  });
  it('OR-09 CSS landscape → ngang thật: bỏ xoay, CSS về nguyên văn, không reset màn', () => {
    const e = boot(); e.advance(3000);
    e.game.hidden = false; const before = e.calls.release;
    e.resize(844, 390);
    assert.equal(e.state, 'native-landscape');
    assert.equal(e.html.classList.contains('kt-rot'), false);
    assert.deepEqual(e.rules.slice(0, 4).map((r) => r.media.mediaText), ['(orientation: portrait)', '(max-width: 700px)', '(orientation: landscape) and (max-height: 600px)', '(prefers-reduced-motion: reduce)']);
    assert.equal(e.rules[4].style.cssText, 'width: min(46vw, 79vh, 735px); top: calc(5vh + var(--st));');
    assert.equal(e.inner.style.cssText, 'font-size: clamp(11px, 1.6vw, 15px);');
    assert.equal(e.calls.release, before + 1);
    assert.equal(e.game.hidden, false, 'màn chơi vẫn mở');
  });
  it('OR-10 đang chơi ngang thật → dọc: xoay CSS ngay, không hướng dẫn', () => {
    const e = boot({ w: 844, h: 390 }); e.game.hidden = false;
    e.resize(390, 844);
    assert.equal(e.state, 'rotated-landscape'); assert.equal(e.ctx.document.body.children.length, 2, 'hướng dẫn chưa từng dựng');
    assert.equal(e.timers.size, 0);
  });
  it('ở Menu ngang thật → dọc: hiện lại hướng dẫn', () => {
    const e = boot({ w: 844, h: 390 });
    e.resize(390, 844);
    assert.equal(e.state, 'portrait-intro'); assert.equal(e.intro.hidden, false);
  });
  it('OR-19 / OR-18 link mời, khôi phục phiên vào thẳng màn chơi giữa hướng dẫn: không bắt chờ hết 3 giây', () => {
    const e = boot(); e.advance(500);
    e.game.hidden = false; e.advance(120);
    assert.equal(e.state, 'rotated-landscape'); assert.equal(e.timers.size, 0);
  });
  it('OR-27 thanh địa chỉ đổi chiều cao: không đếm lại, không vòng lặp', () => {
    const e = boot(); e.advance(1000);
    const ids = [...e.timers.keys()];
    e.resize(390, 780); e.resize(390, 844);
    assert.deepEqual([...e.timers.keys()], ids, 'cùng hẹn giờ cũ');
    e.advance(2000); assert.equal(e.state, 'rotated-landscape');
    e.resize(390, 760); assert.equal(e.html.style['--kt-lw'], '760px', 'CSS landscape theo chiều cao mới');
    assert.equal(e.state, 'rotated-landscape');
  });
  it('OR-20 bàn phím ảo khi nhập mã phòng (CSS landscape): không coi là xoay máy', () => {
    const e = boot(); e.advance(3000);
    e.ctx.document.activeElement = { tagName: 'INPUT' };
    e.resize(390, 300);   // bàn phím thu chiều cao xuống dưới chiều rộng
    assert.equal(e.state, 'rotated-landscape');
    assert.equal(e.html.style['--kt-lw'], '300px', 'khung logic co theo phần còn thấy');
    e.ctx.document.activeElement = null; e.resize(390, 844);
    assert.equal(e.state, 'rotated-landscape');
  });
  it('OR-14 tab nền giữa đếm ngược: tạm dừng, quay lại đếm lại theo hướng thật', () => {
    const e = boot(); e.advance(1000);
    e.visibility(true); assert.equal(e.timers.size, 0);
    e.advance(10000); assert.equal(e.state, 'portrait-intro');
    e.visibility(false); assert.equal(e.timers.size, 2);
    e.advance(2999); assert.equal(e.state, 'portrait-intro');
    e.advance(1); assert.equal(e.state, 'rotated-landscape');
    const f = boot(); f.advance(1000); f.visibility(true); f.ctx.innerWidth = 844; f.ctx.innerHeight = 390; f.visibility(false);
    assert.equal(f.state, 'native-landscape', 'xoay khi đang ở nền'); assert.equal(f.timers.size, 0);
  });
  it('OR-11 / OR-30 xoay liên tục: không thêm listener, không dồn hẹn giờ, CSS trả đúng nguyên văn', () => {
    const e = boot(); const n = e.listeners.resize.length;
    e.game.hidden = false; e.advance(120);
    for (let i = 0; i < 20; i++) {
      e.resize(844, 390); assert.equal(e.state, 'native-landscape');
      e.resize(390, 844); assert.equal(e.state, 'rotated-landscape');
      assert.ok(e.timers.size === 0);
    }
    e.resize(844, 390);
    assert.equal(e.listeners.resize.length, n);
    assert.equal(e.rules[4].style.cssText, 'width: min(46vw, 79vh, 735px); top: calc(5vh + var(--st));');
    assert.equal(e.rules[0].media.mediaText, '(orientation: portrait)');
  });
  it('OR-25 giảm chuyển động (Cài đặt › Chuyển động = Giảm): hướng dẫn tĩnh, vẫn 3 giây', () => {
    const e = boot({ motion: 'off' });
    assert.ok(e.intro.classList.contains('still'));
    e.advance(3000); assert.equal(e.state, 'rotated-landscape');
    assert.equal(boot({ motion: 'on' }).intro.classList.contains('still'), false);
  });
});
