'use strict';
// Intro điện ảnh V4 (public/mobile-intro.js): timeline thuần (vị trí, liền mạch, thoát ở mọi thời điểm), máy quay phủ kín, và ranh giới với gameplay.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'public', f), 'utf8');
const { frame, camera, OUT_MS, FADE_MS } = require('../public/mobile-intro.js');
const VP = [[360, 800], [375, 667], [390, 844], [393, 852], [412, 915], [430, 932]].flatMap(([a, b]) => [[a, b], [b, a]]).concat([[768, 1024], [1024, 768], [1000, 1000], [600, 390]]);
const span = ([W, H]) => { const C = camera(W, H); return [240 - C.px / C.s, 240 + (W - C.px) / C.s]; };
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≈ ${b}`);

describe('Intro V4 · timeline', () => {
  it('mở đầu tối, chưa có nhân vật / logo / nút; 5 s đủ logo, khẩu hiệu, nút; hai bạn đứng đúng chỗ', () => {
    const a = frame(0), z = frame(5);
    near(a.dark, .87); assert.deepEqual([a.bear.o.alpha, a.tiger.o.alpha, a.logo.a, a.motto.a, a.cta.a, a.heart], [0, 0, 0, 0, 0, 0]);
    near(z.dark, 0); assert.deepEqual([z.logo.a, z.motto.a, z.cta.a, z.cta.y], [1, 1, 1, 0]); near(z.bear.x, 240); near(z.tiger.x, 240); assert.equal(z.bear.h, 0); near(z.heart, 1);
  });
  it('Gấu vào từ ngoài mép trái ở mọi cỡ màn; Hổ vào từ bên phải Gấu, ngoài khung khi máy dọc', () => {
    for (const v of VP) { const [l, r] = span(v), f = frame(1, null, l, r); assert.ok(f.bear.x + 50 < l, v + ' Gấu'); if (v[0] < v[1]) assert.ok(f.tiger.x - 30 > r, v + ' Hổ'); }
  });
  it('liền mạch: không khung nào nhảy vị trí, độ nén hay đỉnh đầu — kể cả lúc nhảy → cưỡi', () => {
    for (const v of [[390, 844], [844, 390]]) {
      const [l, r] = span(v); let p = frame(0, null, l, r);
      for (let i = 1; i <= 7 * 240; i++) {
        const f = frame(i / 240, null, l, r);
        for (const k of ['bear', 'tiger']) { assert.ok(Math.abs(f[k].x - p[k].x) < 3, `${k}.x ở ${f.t}`); assert.ok(Math.abs(f[k].h - p[k].h) < 5.5, `${k}.h ở ${f.t}`); assert.ok(Math.abs(f[k].o.sy - p[k].o.sy) < .035, `${k}.sy ở ${f.t}`); }
        assert.ok(Math.abs(f.zoom - p.zoom) < .002); p = f;
      }
    }
  });
  it('chân Gấu luôn chạm đất; Hổ nhảy parabol, không xuyên đầu Gấu, đáp đúng đỉnh đầu', () => {
    let top = 0;
    for (let t = 0; t < 8; t += 1 / 120) {
      const f = frame(t), head = 88 * .92 * f.bear.o.sy; assert.equal(f.bear.h, 0); top = Math.max(top, f.tiger.h);
      if (t >= 3.35) near(f.tiger.h, head);
      else if (Math.abs(f.tiger.x - f.bear.x) < 30) assert.ok(f.tiger.h > head - 1, 'xuyên đầu ở ' + t);
    }
    assert.ok(top > 95 && top < 110, 'đỉnh nhảy ' + top);
  });
  it('khoảnh khắc đáp: Gấu lún rồi nảy, cả hai cười, trái tim nảy ra; nén ở mức nhẹ', () => {
    const sy = []; for (let t = 3.35; t < 3.9; t += .005) sy.push(frame(t).bear.o.sy);
    assert.ok(Math.min(...sy) > .74 && Math.min(...sy) < .85 && Math.max(...sy) > 1); const f = frame(3.6); assert.deepEqual([f.bear.o.eyes, f.tiger.o.eyes, f.tiger.o.mouth], ['happy', 'happy', 'open']); assert.ok(f.heart > 1.2); assert.equal(frame(4.3).bear.o.eyes, 'open');
  });
  it('nghỉ: chớp mắt, thở, không diễn lại sau 5 s', () => {
    let blink = false; for (let t = 5; t < 60; t += .05) { const f = frame(t); near(f.bear.x, 240); near(f.logo.a, 1); assert.ok(f.ride && f.dark === 0); blink ||= f.bear.o.eyes === 'blink'; } assert.ok(blink);
  });
  it('chạm ở bất kỳ lúc nào: khung đầu của hoạt cảnh thoát trùng khung đang xem; cuối thì chữ và nút tan hết', () => {
    for (let t = 0; t < 6; t += .1) { const a = frame(t), b = frame(t, 0), z = frame(t, 1); near(a.bear.x, b.bear.x); near(a.tiger.h, b.tiger.h); near(a.zoom, b.zoom); near(a.logo.a, b.logo.a); near(z.logo.a + z.motto.a + z.cta.a, 0); near(z.bear.h, 0); assert.ok(z.zoom > a.zoom + .25); }
    assert.ok(OUT_MS + FADE_MS >= 600 && OUT_MS + FADE_MS <= 700);
  });
  it('máy quay phủ kín bề ngang và mép trên ở mọi cỡ', () => {
    for (const v of VP) { const [l, r] = span(v), C = camera(...v); assert.ok(l >= -.01 && r <= 960.01, v + ` ${l} ${r}`); assert.ok(C.py - 352.5 * C.s <= .01, v + ' mép trên'); assert.ok(C.py + 47.5 * C.s < v[1] * .97, v + ' mặt đất'); }
  });
});

describe('Intro V4 · ranh giới', () => {
  const INTRO = read('mobile-intro.js'), ART = read('art-v5.js'), HTML = read('index.html'), CODE = INTRO.replace(/\/\/.*$/gm, '');
  it('không đọc / ghi state gameplay, không biến window tạm, không vá hàm toàn cục', () => {
    assert.doesNotMatch(CODE, /\b(riding|cpHit|updateMotion|drawScene|HERO_L|resetMotion)\b/); assert.deepEqual(CODE.match(/window\.\w+ *=[^=]/g), ['window.ktIntro = ']);
    const at = ART.indexOf('window.introArt'), api = ART.slice(at, ART.indexOf("addEventListener('DOMContentLoaded'", at));
    assert.doesNotMatch(api, /\b(bear|tiger)\.\w+ *=[^=]|\briding *=[^=]|\bL *= /);
  });
  it('trang nạp module trước orientation.js; server phục vụ; màn khởi động không nằm trong orientation.css', () => {
    assert.ok(HTML.indexOf('src="mobile-intro.js"') < HTML.indexOf('src="orientation.js"')); assert.match(HTML, /href="mobile-intro\.css" data-kt/);
    const srv = fs.readFileSync(path.join(__dirname, '..', 'server.js'), 'utf8'); for (const f of ['mobile-intro.js', 'mobile-intro.css']) assert.ok(srv.includes(`'/${f}':'${f}'`)); assert.doesNotMatch(read('orientation.css'), /#splash\{/);
  });
  it('app.js không vẽ menu / trận đấu khi màn khởi động đang che', () => {
    const APP = read('app.js'); assert.match(APP, /covered = ktOrient\.held\(\)/); assert.match(APP, /if \(!covered\) \{ draw\(\);/); assert.match(APP, /view === 'menu' && campOpts\.motion && !covered/);
  });
});
