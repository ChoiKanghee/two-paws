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
  return { tagName: tag, hidden: false, inert: false, style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } }, offsetWidth: 1, children: [],
    classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c), toggle: (c, on) => { (on ?? !cls.has(c)) ? cls.add(c) : cls.delete(c); } },
    querySelector(sel) { return (kids[sel] ||= node()); }, append(n) { this.children.push(n); }, focus() {}, hasAttribute: () => false };
}
// Môi trường giả: cửa sổ w×h, đồng hồ tay, stylesheet nhỏ giống style.css / art-v5.css.
function boot({ w = 390, h = 844, mobile = true, ua, coarse, touch = 0, motion, fs: fsMode, lock = false, splash = false, hidden = false, inGame = false, film } = {}) {
  let now = 0, seq = 0;
  const timers = new Map(), listeners = {}, docListeners = {}, vvListeners = {};
  const add = (bag) => (t, f) => (bag[t] ||= []).push(f);
  const fire = (bag, t, e) => (bag[t] || []).forEach((f) => f(e));
  const media = (t, kids = []) => ({ media: { mediaText: t }, cssRules: kids });
  const style = (t) => ({ style: { cssText: t } });
  const inner = style('font-size: clamp(11px, 1.6vw, 15px);');
  const rules = [media('(orientation: portrait)'), media('(max-width: 700px)'), media('(orientation: landscape) and (max-height: 600px)'),
    media('(prefers-reduced-motion: reduce)'), style('width: min(46vw, 79vh, 735px); top: calc(5vh + var(--st));'), style('color: red;'), media('(min-width: 761px)', [inner])];
  const own = { ownerNode: { hasAttribute: (a) => a === 'data-kt' }, cssRules: [media('(orientation: portrait)')] };
  // OR-37 / OR-40: @supports / @layer / @container (không có .media) chứa @media lồng, !important, url() và chuỗi có "1vw"
  const deep = style('height: 50vh !important; background: url("/1vw.png"); --pad: 2svh;'), str = style('content: "2vh"; width: 3vw;');
  const nested = media('(min-width: 600px)', [media('(max-height: 500px)', [deep])]);
  const extra = { ownerNode: { hasAttribute: () => false }, cssRules: [{ conditionText: 'display: grid', cssRules: [nested] }, { name: 'base', cssRules: [str] }, { containerName: 'card', conditionText: '(min-width: 1px)', cssRules: [media('(width <= 700px)')] }] };
  const game = node('SECTION'); game.hidden = !inGame;
  const splashEl = splash ? node('SECTION') : null, hint = splash ? node() : null; if (splash) splashEl.hidden = hint.hidden = true;
  const intro = node('SECTION'), menu = node('SECTION'), script = node('SCRIPT');
  const html = node('HTML'), calls = { release: 0, fs: 0, lock: 0, sound: 0 };
  const setFs = (on) => { document.fullscreenElement = on ? html : null; fire(docListeners, 'fullscreenchange', {}); };
  if (fsMode) html.requestFullscreen = () => { calls.fs++; if (fsMode === 'hang') return new Promise(() => {}); if (fsMode === 'deny') return Promise.reject(new Error('denied')); if (splash) setFs(true); return Promise.resolve(); };
  const document = {
    documentElement: html, hidden, activeElement: null, styleSheets: [{ ownerNode: { hasAttribute: () => false }, cssRules: rules }, own, extra],
    body: { children: [menu, script], append(n) { this.children.push(n); } },
    getElementById: (id) => (id === 'screen-game' ? game : id === 'splash' ? splashEl : id === 'fsHint' ? hint : id === 'rotTpl' ? { content: { firstElementChild: { cloneNode: () => intro } } } : null),
    createElement: () => node('I'), addEventListener: add(docListeners),
  };
  const ctx = {
    document, navigator: { userAgent: ua || (mobile ? 'Mozilla/5.0 (Linux; Android 14) Mobile' : 'Mozilla/5.0 (Windows NT 10.0)'), maxTouchPoints: touch },
    innerWidth: w, innerHeight: h, localStorage: { getItem: () => (motion ? JSON.stringify({ motion }) : null) },
    matchMedia: (q) => ({ matches: q.includes('pointer: coarse') ? coarse ?? mobile : false }),
    visualViewport: { width: w, height: h, offsetTop: 0, offsetLeft: 0, scale: 1, addEventListener: add(vvListeners) },
    screen: { orientation: { lock: () => { calls.lock++; if (!lock) return Promise.reject(new Error('not allowed')); env.resize(Math.max(w, h), Math.min(w, h)); return Promise.resolve(); } } },
    performance: { now: () => now }, Event: class { constructor(t) { this.type = t; } },
    addEventListener: add(listeners), dispatchEvent: (e) => fire(listeners, e.type, e),
    setTimeout: (f, ms) => { timers.set(++seq, { f, at: now + ms }); return seq; }, clearTimeout: (id) => timers.delete(id),
    setInterval: (f, ms) => { timers.set(++seq, { f, at: now + ms, every: ms }); return seq; }, clearInterval: (id) => timers.delete(id),
    releaseAll: () => calls.release++, Sound: { unlock: () => calls.sound++ }, console,
  };
  ctx.window = ctx; if (film) ctx.ktIntro = film;
  const env = {
    splash: splashEl, hint, setFs, settle: () => new Promise((r) => setImmediate(r)),
    ctx, calls, timers, intro, menu, game, html, rules, inner, own, extra, nested, deep, str, listeners, vvListeners,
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
    resize(W, H) { ctx.innerWidth = W; ctx.innerHeight = H; Object.assign(ctx.visualViewport, { width: W, height: H }); fire(listeners, 'resize', {}); },
    vv(props, type = 'resize') { Object.assign(ctx.visualViewport, props); fire(vvListeners, type, {}); },   // iOS: bàn phím chỉ thu visualViewport
    focus(on) { document.activeElement = on ? { tagName: 'INPUT' } : null; },
    orientationchange() { fire(listeners, 'orientationchange', {}); },
    visibility(hidden) { document.hidden = hidden; fire(docListeners, 'visibilitychange', {}); },
  };
  vm.runInNewContext(SRC, ctx);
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

// Đợt Stabilization: OR-31 → OR-40 (các lỗi từ review độc lập sau PR #62).
describe('Mobile Landscape · stabilization', () => {
  const lw = (e) => e.html.style['--kt-lw'];
  it('OR-31 nền → khôi phục vào màn chơi → hiện lại: không còn hẹn giờ nào', () => {
    const e = boot(); e.advance(1000);
    e.visibility(true);
    e.game.hidden = false;   // phiên (Online / Solo) được khôi phục trong lúc tab ẩn
    e.visibility(false);
    assert.equal(e.state, 'rotated-landscape');
    assert.equal(e.timers.size, 0, 'không interval / timeout chạy ngầm');
    e.advance(10000); assert.equal(e.timers.size, 0);
    assert.ok(e.html.classList.contains('kt-rot'));
    const o = boot({ inGame: true });   // khôi phục phiên Online xong trước khi orientation.js chạy
    assert.equal(o.state, 'rotated-landscape'); assert.equal(o.timers.size, 0);
    assert.ok(o.html.classList.contains('kt-rot'), 'vẫn xoay CSS (không bị enter lồng nhau gỡ)');
  });
  it('OR-32 bàn phím đóng, viewport chưa ổn định sau blur: không coi là xoay, không hiện lại hướng dẫn', () => {
    const e = boot(); e.advance(3000);
    const seen = [];
    e.focus(true); e.resize(390, 300); seen.push(e.state);
    e.focus(false); e.resize(390, 320); seen.push(e.state);
    e.resize(390, 844); seen.push(e.state);
    assert.deepEqual(seen, ['rotated-landscape', 'rotated-landscape', 'rotated-landscape']);
    assert.equal(e.intro.hidden, true); assert.equal(e.timers.size, 0);
    // xoay thật khi đang nhập vẫn nhận ra (chiều rộng đổi)
    e.focus(true); e.resize(844, 200);
    assert.equal(e.state, 'native-landscape');
    e.resize(390, 600); assert.equal(e.state, 'portrait-intro', 'ở Sảnh xoay lại dọc thật: hướng dẫn (thiết kế)');
    // xoay qua một kích thước tạm (390×390) rồi mới tới 390×844: vẫn ra dọc
    const f = boot({ w: 844, h: 390 }); f.resize(390, 390); f.resize(390, 844);
    assert.equal(f.state, 'portrait-intro');
  });
  it('OR-33 visualViewport.height đổi, innerHeight giữ nguyên (iOS bàn phím)', () => {
    const e = boot(); e.advance(3000);
    e.focus(true); e.vv({ height: 480 });
    assert.equal(e.state, 'rotated-landscape'); assert.equal(lw(e), '480px');
    e.vv({ height: 844 }); assert.equal(lw(e), '844px', 'Android: bàn phím ẩn mà ô vẫn focus');
    e.vv({ height: 480 }); e.focus(false); e.vv({ height: 844 });
    assert.equal(lw(e), '844px'); assert.equal(e.state, 'rotated-landscape');
    e.vv({ height: 500, scale: 2 }); assert.equal(lw(e), '844px', 'không nhập (phóng to bằng hai ngón): không co');
  });
  it('OR-34 visualViewport offset + scroll: bù đúng một lần, về 0 khi đóng bàn phím', () => {
    const e = boot(); e.advance(3000);
    const off = () => [e.html.style['--kt-ox'], e.html.style['--kt-oy']];
    e.focus(true); e.vv({ height: 480 }); e.vv({ offsetTop: 210, offsetLeft: 0 }, 'scroll');
    assert.deepEqual(off(), ['0px', '210px']); assert.equal(lw(e), '480px');
    e.vv({ offsetTop: 210 }, 'resize'); e.vv({ offsetTop: 210 }, 'scroll');
    assert.deepEqual(off(), ['0px', '210px'], 'không cộng dồn');
    e.focus(false); e.vv({ height: 844, offsetTop: 0 }, 'scroll');
    assert.deepEqual(off(), ['0px', '0px']); assert.equal(lw(e), '844px');
    e.vv({ offsetTop: 300, scale: 2 }, 'scroll'); assert.deepEqual(off(), ['0px', '0px'], 'phóng to hai ngón: không bám theo');
    e.vv({ offsetTop: 0, scale: 1 }); e.resize(844, 390);
    assert.equal(e.html.style['--kt-oy'], undefined, 'bỏ xoay: dọn biến');
  });
  it('OR-35 xoay máy khi tab ẩn: không đếm ngược trong nền, quay lại theo hướng thật', () => {
    const e = boot({ w: 844, h: 390 });
    e.visibility(true); e.resize(390, 844);
    assert.equal(e.timers.size, 0, 'không đếm ngược khi ẩn');
    e.advance(5000);
    e.visibility(false);
    assert.equal(e.state, 'portrait-intro'); assert.equal(e.timers.size, 2);
    e.advance(3000); assert.equal(e.state, 'rotated-landscape'); assert.equal(e.timers.size, 0);
    const h = boot({ hidden: true });   // mở link ở tab nền
    assert.equal(h.timers.size, 0);
    h.visibility(false); assert.equal(h.state, 'portrait-intro'); assert.equal(h.timers.size, 2);
  });
  it('OR-36 50 lần orientationchange liên tục: một hẹn giờ 250 ms, không dồn callback', () => {
    const e = boot({ w: 844, h: 390 }); e.game.hidden = false;
    for (let i = 0; i < 50; i++) { e.orientationchange(); e.advance(10); }
    assert.equal(e.timers.size, 1);
    e.resize(390, 844);
    e.advance(250); assert.equal(e.timers.size, 0); assert.equal(e.state, 'rotated-landscape');
  });
  it('OR-37 CSSOM sau 20 vòng xoay trùng lúc đầu; !important, url(), chuỗi, @supports/@layer/@container; dọn --kt-*', () => {
    const e = boot();
    const snap = () => JSON.stringify([e.rules, e.extra.cssRules].flat(Infinity).map(function walk(r) { return [r.media && r.media.mediaText, r.style && r.style.cssText, (r.cssRules || []).map(walk)]; }));
    const before = snap();
    e.advance(3000);
    assert.equal(e.deep.style.cssText, 'height: 50vw !important; background: url("/1vw.png"); --pad: 2svw;');
    assert.equal(e.str.style.cssText, 'content: "2vh"; width: 3vh;');
    assert.equal(e.nested.media.mediaText, 'all'); assert.equal(e.nested.cssRules[0].media.mediaText, 'all');
    assert.equal(e.extra.cssRules[2].cssRules[0].media.mediaText, 'not all', 'range syntax trong @container');
    e.game.hidden = false;
    for (let i = 0; i < 20; i++) { e.resize(844, 390); e.resize(390, 844); }
    e.resize(844, 390);
    assert.equal(snap(), before);
    for (const k of ['--kt-pw', '--kt-lw', '--kt-lh', '--kt-ox', '--kt-oy']) assert.equal(e.html.style[k], undefined, k);
  });
  it('OR-38 giữ nút rồi xoay (Online): mỗi lần đổi hướng thả phím đúng một lần', () => {
    const e = boot({ w: 844, h: 390, inGame: true });
    const r0 = e.calls.release;
    for (let i = 0; i < 10; i++) { e.resize(390, 844); e.resize(844, 390); }
    assert.equal(e.calls.release - r0, 20);
    assert.equal(e.timers.size, 0);
  });
  it('OR-39 desktop Windows cảm ứng / laptop lai: giữ desktop; iPad (UA Mac) và Android "trang desktop" vẫn là di động', () => {
    const win = boot({ ua: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131', coarse: true, touch: 10 });
    assert.equal(win.state, 'desktop'); assert.equal(win.listeners.resize, undefined); assert.equal(win.timers.size, 0);
    assert.equal(boot({ ua: 'Mozilla/5.0 (X11; CrOS x86_64) Chrome/131', coarse: true, touch: 5 }).state, 'desktop');
    assert.equal(boot({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', mobile: false, touch: 5 }).state, 'portrait-intro', 'iPadOS');
    assert.equal(boot({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', mobile: false }).state, 'desktop', 'Mac thường');
    assert.equal(boot({ ua: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/131', coarse: true, touch: 5 }).state, 'portrait-intro', 'Android bật "trang desktop"');
  });
  it('OR-40 media query: range syntax, aspect-ratio; vw/vh bỏ qua url() và chuỗi', () => {
    const L = (t) => O.matchLogical(t, 844, 390, () => false);
    assert.equal(L('(width <= 700px)'), false); assert.equal(L('(width > 700px)'), true);
    assert.equal(L('(400px < width < 900px)'), true); assert.equal(L('(400px < height < 900px)'), false);
    assert.equal(L('(900px <= width)'), false); assert.equal(L('(height >= 390px) and (width >= 844px)'), true);
    assert.equal(L('(min-aspect-ratio: 16/9)'), true); assert.equal(L('(max-aspect-ratio: 1 / 1)'), false); assert.equal(L('(aspect-ratio > 2)'), true);
    assert.equal(O.swapUnits('background: url("/1vw.png"), url(/a/2vh.webp); content: \'3vw\'; width: 4vw'), 'background: url("/1vw.png"), url(/a/2vh.webp); content: \'3vw\'; width: 4vh');
    assert.equal(O.swapUnits('content: "a\\"5vh"; height: 5vh'), 'content: "a\\"5vh"; height: 5vw');
  });
});

// Mobile Experience Upgrade · Phase 2: màn khởi động + toàn màn hình.
describe('Màn khởi động và toàn màn hình', () => {
  const sub = (el, id) => el.querySelector(id);
  it('máy tính: không hiện, không đăng ký gì', () => {
    const e = boot({ mobile: false, splash: true, fs: 'ok' });
    assert.equal(e.splash.hidden, true); assert.equal(e.hint.hidden, true); assert.equal(e.splash.onclick, undefined); assert.equal(e.menu.inert, false);
  });
  it('di động: đứng trước mọi thứ, đúng chiều máy, chưa đếm hướng dẫn, chưa xin toàn màn hình', () => {
    const e = boot({ splash: true, fs: 'ok' });
    assert.equal(e.splash.hidden, false); assert.equal(e.menu.inert, true); assert.equal(e.timers.size, 0); assert.equal(e.calls.fs, 0);
    e.resize(844, 390); e.resize(390, 844); e.visibility(true); e.visibility(false); e.advance(60000);
    assert.equal(e.html.classList.contains('kt-rot'), false); assert.equal(e.splash.hidden, false); assert.equal(e.hint.hidden, true); assert.equal(e.timers.size, 0);
  });
  it('chạm: xin toàn màn hình + mở âm thanh NGAY trong thao tác; khóa ngang được → vào thẳng, không hướng dẫn', async () => {
    const e = boot({ splash: true, fs: 'ok', lock: true });
    e.splash.onclick(); assert.equal(e.calls.fs, 1); assert.equal(e.calls.sound, 1); e.splash.onclick(); assert.equal(e.calls.fs, 1, 'chạm đúp: không xin hai lần');
    await e.settle();
    assert.equal(e.splash.hidden, true); assert.equal(e.menu.inert, false); assert.equal(e.state, 'native-landscape'); assert.equal(e.hint.hidden, true);
    e.advance(5000); assert.equal(e.timers.size, 0); assert.equal(e.state, 'native-landscape');
  });
  it('khóa ngang không được (máy khóa xoay): hướng dẫn 3 giây rồi CSS landscape như cũ', async () => {
    const e = boot({ splash: true, fs: 'ok' }); e.splash.onclick(); await e.settle();
    assert.equal(e.state, 'portrait-intro'); assert.equal(sub(sub(e.intro, '#rotCta'), 'span').textContent, 'Chơi ngay', 'đã toàn màn hình rồi');
    e.advance(3000); assert.equal(e.state, 'rotated-landscape');
  });
  it('bị từ chối → vẫn vào, có gợi ý thử lại; API treo → vào sau 1,5 giây', async () => {
    const e = boot({ w: 844, h: 390, splash: true, fs: 'deny' }); e.splash.onclick(); await e.settle();
    assert.equal(e.splash.hidden, true); assert.equal(e.hint.hidden, false); sub(e.hint, '#fsBack').onclick(); await e.settle(); assert.equal(e.calls.fs, 2);
    const h = boot({ w: 844, h: 390, splash: true, fs: 'hang' }); h.splash.onclick(); await h.settle(); assert.equal(h.splash.hidden, false);
    h.advance(1500); assert.equal(h.splash.hidden, true); assert.equal(h.menu.inert, false); assert.equal(h.timers.size, 0);
  });
  it('không có Fullscreen API (iPhone): vào ngay, ẩn chú thích, không bao giờ gợi ý', () => {
    const e = boot({ splash: true }); assert.equal(sub(e.splash, '#spNote').hidden, true);
    e.splash.onclick(); assert.equal(e.splash.hidden, true); assert.equal(e.state, 'portrait-intro'); assert.equal(e.hint.hidden, true); assert.equal(e.calls.sound, 1);
  });
  it('thoát toàn màn hình: gợi ý, thả phím, không tự xin lại, không lặp hướng dẫn; đóng gợi ý thì thôi hẳn', async () => {
    const e = boot({ splash: true, fs: 'ok', lock: true }); e.splash.onclick(); await e.settle();
    const r0 = e.calls.release; e.setFs(false); e.resize(390, 844);
    assert.equal(e.hint.hidden, false); assert.equal(sub(e.hint, '#fsBack').textContent, 'Trở lại toàn màn hình'); assert.ok(e.calls.release > r0); assert.equal(e.calls.fs, 1);
    assert.equal(e.state, 'rotated-landscape', 'mất khóa ngang ở menu: xoay CSS ngay, không hướng dẫn lại');
    sub(e.hint, '#fsBack').onclick(); await e.settle(); assert.equal(e.hint.hidden, true); assert.equal(e.state, 'native-landscape');
    e.resize(390, 844); e.setFs(false); assert.equal(e.state, 'rotated-landscape', 'resize đến trước fullscreenchange cũng vậy');
    sub(e.hint, '#fsClose').onclick(); assert.equal(e.hint.hidden, true); e.setFs(true); e.setFs(false); assert.equal(e.hint.hidden, true);
    assert.equal(e.splash.hidden, true, 'màn khởi động không hiện lại');
  });
  // Intro điện ảnh V4 (mobile-intro.js): orientation.js giữ luồng, intro chỉ diễn. film = bản giả ghi lại thứ tự gọi.
  const film = (log, wait = 390) => ({ init: (el, still) => log.push('init' + (still ? ' still' : '')), exit: () => { log.push('exit'); return wait; }, leave(done, cut) { log.push('leave' + (cut ? ' cut' : '')); this.done = done; if (cut) done(); } });
  it('intro: chạm → xin toàn màn hình + âm thanh ngay, chờ hoạt cảnh thoát, màn sau đúng chiều rồi mới tan; chạm thêm không làm gì', async () => {
    const log = [], f = film(log), e = boot({ splash: true, fs: 'ok', film: f }); assert.deepEqual(log, ['init']);
    e.splash.onclick(); e.splash.onclick(); assert.deepEqual([e.calls.fs, e.calls.sound, log.join()], [1, 1, 'init,exit']);
    await e.settle(); assert.equal(e.ctx.ktOrient.held(), true, 'toàn màn hình xong sớm vẫn chờ hết hoạt cảnh'); assert.equal(e.state, 'native-landscape');
    e.advance(390); await e.settle(); assert.equal(e.ctx.ktOrient.held(), false); assert.equal(e.state, 'portrait-intro'); assert.equal(log.at(-1), 'leave');
    assert.equal(e.splash.hidden, false); assert.equal(e.splash.inert, false, 'đang tan vẫn chặn chạm xuyên'); f.done(); assert.equal(e.splash.hidden, true);
    e.splash.onclick(); assert.equal(e.calls.fs, 1); e.advance(3000); assert.equal(e.state, 'rotated-landscape');
  });
  it('intro: từ chối / treo / không có API đều vào được; đang trong phòng (xoay CSS ngay) thì ẩn ngay; giảm chuyển động báo cho intro', async () => {
    for (const fsMode of ['deny', 'hang', undefined]) {
      const log = [], f = film(log), e = boot({ w: 844, h: 390, splash: true, fs: fsMode, film: f }); e.splash.onclick(); await e.settle(); e.advance(390); await e.settle();
      assert.equal(e.ctx.ktOrient.held(), fsMode === 'hang', String(fsMode)); e.advance(1110); await e.settle(); assert.equal(e.ctx.ktOrient.held(), false); assert.equal(log.filter((x) => x === 'leave').length, 1);
    }
    const log = [], e = boot({ splash: true, inGame: true, motion: 'off', film: film(log, 0) }); e.splash.onclick(); await e.settle();
    assert.deepEqual(log, ['init still', 'exit', 'leave cut']); assert.equal(e.state, 'rotated-landscape'); assert.equal(e.splash.hidden, true);
  });
});
