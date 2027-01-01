'use strict';
// Kuma & Tora · Intro điện ảnh V4 trên màn khởi động di động. Timing, quỹ đạo, bố cục theo prototype đã duyệt Kuma-Tora-Mobile-V4.html.
// orientation.js gọi init() (chỉ di động) / exit() / leave(); toàn màn hình, âm thanh, hướng máy vẫn do orientation.js giữ.
// Nhân vật có tư thế RIÊNG tính từ thời gian (frame() thuần), vẽ bằng introArt của art-v5.js; không đụng bear / tiger / riding hay vật lý.
// Trạng thái: INITIALIZING (chờ script vẽ) → PLAYING → IDLE → EXITING → DESTROYED. Lỗi ở bất kỳ bước nào: về màn khởi động tĩnh, chạm vẫn vào game.
(function () {
  const { sin, cos, PI, exp, min, max, abs, round, sqrt } = Math;
  const cl = (x) => min(1, max(0, x)), ease = (x) => cl(x) ** 2 * (3 - 2 * cl(x)), mix = (a, b, x) => a + (b - a) * x;
  const END = 5, STILL_T = 6;   // giây: hết phần diễn; khung dùng khi giảm chuyển động
  const OUT_MS = 390, FADE_MS = 300, WAIT_MS = 5000;   // nhảy mừng + zoom, rồi tan (tổng 690 ms); chờ script tối đa
  const RUN_B = [1.05, 1.24], RUN_T = [1.39, .94], JUMP = [2.51, .84], LAND = 3.35;
  const GROUND = 400, MID = 240;   // mặt đất và chỗ đứng của Gấu trong cảnh 960×470

  // Cảnh tại giây t; u: 0…1 tiến độ thoát (null = chưa thoát); left / right: mép cảnh đang thấy, để hai bạn chạy vào từ NGOÀI khung (máy ngang: Hổ hiện dần từ mảng tối sau logo).
  function frame(t, u = null, left = 123, right = 357) {
    const at = (a, d) => ease((t - a) / d), out = u === null ? 0 : cl(u), land = t - LAND, ride = land >= 0;
    const x = at(...RUN_B), y = at(...RUN_T), j = cl((t - JUMP[0]) / JUMP[1]), hop = 36 * 4 * out * (1 - out);
    const press = ride ? 1.54 * exp(-7 * land) * sin(23 * land) : 0, load = ride ? .045 * cl(land / .1) : 0;   // lò xo bắt đầu từ 0: lún rồi nảy, không giật ở khung chạm
    const happy = (ride && land < .65) || u !== null;
    const pose = (T) => {
      const run = T ? y : x, s = T ? t + .65 : t, step = abs(sin(PI * run * (T ? 4 : 5))), side = sin(PI * run * (T ? 4 : 5));
      const o = { t: s, sx: 1, sy: 1 + .012 * sin(s * 2.5) + .019 * sin(s * 3.1), lift: 0, lean: 0, eyes: 'open', mouth: 'smile', alpha: cl(run * 6) };
      o.gaze = (T ? -1 : 1) * (1 - at(3.28, .45)) + .42 * sin(t * 2) * at(5, .7);
      if (run > 0 && run < 1) { o.lift = step * (T ? 12 : 9); o.lean = side * .09; o.sy += .09 * (step - .5) * cl(min(run, 1 - run) * 12); }
      o.sy -= press * (T ? .13 : .19);
      if (!T) o.sy -= load;
      else {
        o.sy -= .18 * sin(PI * cl((t - 2.31) / .2));   // nhún lấy đà
        if (j > 0 && !ride) { o.eyes = 'happy'; o.mouth = 'open'; o.lean = -.16 * sin(PI * j); }
      }
      if (happy) { o.eyes = 'happy'; o.mouth = 'open'; } else if (o.eyes === 'open' && s % 3.2 > 3.06) o.eyes = 'blink';
      return o;
    };
    const B = pose(false), T = pose(true), head = 88 * .92 * B.sy;   // đỉnh đầu Gấu, cùng công thức với lúc cưỡi trong game: hết cú nhảy là đúng chỗ ngồi
    const p = cl((t - 3.36) / .74), bounce = 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2, fade = 1 - ease(out * 1.13);
    return {
      t, ride, land, dark: .87 * (1 - at(0, 1.72)), calm: 1 - .54 * at(1, 1.2),
      bear: { x: mix(min(35, left - 60), 205, x) + 35 * ease(j), h: hop, o: B },
      tiger: { x: mix(max(450, min(560, right + 60)), MID + 54, y) - 54 * ease(j), h: head * j + 222 * j * (1 - j) + hop, o: T },
      heart: ride ? at(LAND, .18) * (1 + .58 * sin(PI * cl(land / .49))) : 0,
      zoom: 1 + .025 * at(0, 2.4) + .052 * at(2.45, .9) - .069 * at(3.38, .95) + .005 * sin(t * 1.3) + .52 * ease(out * .565),
      logo: { a: cl(p * 3) * fade, y: -132 * (1 - bounce) + 1.7 * sin(t * 2), s: 1 - .16 * (1 - bounce) },
      motto: { a: at(4, .55) * fade, y: 12 * (1 - at(4, .55)) },
      cta: { a: at(4.37, .52) * fade, y: 20 * (1 - at(4.37, .52)) },
    };
  }
  // Máy quay: (px, py) = điểm màn hình của điểm neo (MID, 352.5) trong cảnh; s = tỉ lệ. Cảnh luôn phủ hết bề ngang.
  function camera(W, H) {
    if (W > H) return { px: .26 * W, py: .7875 * H, s: max(1.05 * H / 470, .26 * W / MID) };
    return { px: .5 * W, py: .6975 * H, s: max(.93 * H / 470, .5 * W / MID) };
  }
  const api = { frame, camera, OUT_MS, FADE_MS };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; }

  // Tệp mã tải lỗi hoặc hỏng giữa chừng: app.js không tới được ktReady. Báo bằng hộp thông báo có sẵn (trên di động hiện sau khi chạm màn khởi động).
  // Nằm ở đây vì tệp này nạp đầu tiên và thiếu nó thì game vẫn chạy.
  document.addEventListener('DOMContentLoaded', () => {
    if (window.ktReady) return;
    const el = (id) => document.getElementById(id);
    el('nTitle').textContent = 'Tải chưa xong';
    el('nText').textContent = 'Có thể mạng vừa bị gián đoạn. Hãy tải lại trang để thử lại.';
    el('nOk').textContent = 'Tải lại'; el('nOk').onclick = () => location.reload();
    el('notice').hidden = false; el('nOk').focus();
  });

  let state = '', root, still, cv, ctx, bg, dot, raf = 0, timer = 0, prev = 0, t = 0, u = null, avg = 16, gap = 10, area = 1.6e6, parts = [];
  window.ktIntro = { ...api, init, exit, leave, state: () => state, time: () => t };

  function init(el, calm) {
    root = el; still = calm; state = 'INITIALIZING';
    root.classList.add('cine'); root.classList.toggle('still', still);
    timer = setTimeout(destroy, WAIT_MS);   // mạng quá chậm: thôi intro, hiện màn tĩnh
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();   // các script vẽ nạp sau file này
  }
  function start() {
    if (state !== 'INITIALIZING') return;
    clearTimeout(timer);
    try {
      bg = document.createElement('canvas'); bg.width = 1920; bg.height = 940; introArt.scene(bg);
      dot = document.createElement('canvas'); dot.width = dot.height = 64;
      const d = dot.getContext('2d'), g = d.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgb(255,215,110)'); g.addColorStop(1, 'rgba(255,198,86,0)'); d.fillStyle = g; d.fillRect(0, 0, 64, 64);
      cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); ctx = cv.getContext('2d');
      parts = ['img', '#spMotto', '#spStart', '#spNote'].map((s) => root.querySelector(s));
      state = still ? 'IDLE' : 'PLAYING'; t = still ? STILL_T : 0;
      render(); root.prepend(cv);
    } catch (e) { console.warn('intro', e); return destroy(); }
    if (still) addEventListener('resize', render); else raf = requestAnimationFrame(tick);
  }
  function tick(ms) {
    raf = requestAnimationFrame(tick);
    const dt = prev ? ms - prev : 0;
    if (prev && dt < gap) return;
    prev = ms;
    const d = min(dt, 100) / 1000;   // tab nền / khựng: đứng yên chứ không nhảy cóc timeline
    if (t > .5) avg += (min(dt, 100) - avg) * .05;
    if (gap < 28 && avg > 26) { gap = 28; area = .8e6; }   // máy yếu: ~30 hình / giây, canvas ít điểm ảnh hơn
    if (t > 8) gap = 28;   // đã nghỉ lâu ở màn chờ: đỡ tốn pin
    t += d;
    if (state === 'EXITING') u = min(1, u + d * 1000 / OUT_MS); else if (t >= END) state = 'IDLE';
    try { render(); } catch (e) { console.warn('intro', e); if (state === 'EXITING') cancelAnimationFrame(raf); else destroy(); }
  }
  function render() {
    const W = root.clientWidth, H = root.clientHeight; if (!W || !H) return;
    const k = min(2, window.devicePixelRatio || 1, sqrt(area / (W * H))), w = round(W * k), h = round(H * k);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const C = camera(W, H), f = frame(t, u, MID - C.px / C.s, MID + (W - C.px) / C.s), s = C.s * f.zoom * k;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, h);
    ctx.setTransform(s, 0, 0, s, C.px * k - MID * s, (C.py - .08 * max(0, f.zoom - 1) * H) * k - 352.5 * s);
    ctx.drawImage(bg, 0, 0, 960, 470);
    introArt.live(ctx, t); introArt.actors(ctx, f);
    if (f.dark > 0) { ctx.fillStyle = `rgba(4,31,35,${f.dark})`; ctx.fillRect(0, 0, 960, 470); }
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x, y, r, a) => { ctx.globalAlpha = cl(a); ctx.drawImage(dot, x - r, y - r, r * 2, r * 2); };
    glow(321, 344, 46, .16 + .06 * sin(t * 5));   // đèn trại
    for (let i = 0; i < 32; i++) {
      const x = MID + 117 * sin(i * 37 + t * .21) + 8 * cos(t * 1.1 + i), y = 36 + (((i * 83 - t * (6 + i % 6)) % 360) + 360 + 40) % 360, a = (.5 + .49 * sin(i * 7 + t * 2)) * f.calm;
      glow(x, y, 6 + i % 7, a * .45); glow(x, y, 2 + i % 3, a);
    }
    if (f.ride && f.land < 1.2) for (let i = 0; i < 22; i++) { const d = i * 2.4, r = (28 + i % 6 * 9) * ease(f.land / .85); glow(MID + cos(d) * r, 322 + sin(d) * r * .65 - f.land * 42, 5, 1 - f.land / 1.2); }   // hạt sáng khi đáp
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const [logo, motto, cta, note] = parts;
    logo.style.opacity = f.logo.a; logo.style.transform = `translateY(${f.logo.y}%) scale(${f.logo.s})`;
    motto.style.opacity = f.motto.a; motto.style.transform = `translateY(${f.motto.y}px)`;
    cta.style.opacity = note.style.opacity = f.cta.a; cta.style.transform = `translateY(${f.cta.y}px)`;
  }
  // Người chơi vừa chạm: trả về số ms cần diễn trước khi chuyển màn (0 = chuyển ngay: màn tĩnh, chưa tải xong, giảm chuyển động).
  function exit() {
    if (state === 'INITIALIZING') { clearTimeout(timer); state = 'EXITING'; return 0; }   // chạm khi còn đang tải: giữ màn tối rồi tan, không nháy sang màn tĩnh
    if (still || (state !== 'PLAYING' && state !== 'IDLE')) return 0;
    state = 'EXITING'; u = 0;
    return OUT_MS;
  }
  // Màn kế tiếp đã sẵn phía sau: dừng vẽ canvas, CSS lo phần tan (không có hai vòng vẽ nặng cùng lúc), rồi dọn sạch.
  function leave(done) {
    const end = () => { done(); destroy(); };
    if (state !== 'EXITING') return end();
    cancelAnimationFrame(raf); raf = 0;
    root.classList.add('out');
    timer = setTimeout(end, FADE_MS);
  }
  function destroy() {   // gọi nhiều lần vô hại
    state = 'DESTROYED';
    cancelAnimationFrame(raf); clearTimeout(timer); raf = timer = 0;
    document.removeEventListener('DOMContentLoaded', start); removeEventListener('resize', render);
    for (const el of parts) { el.style.opacity = ''; el.style.transform = ''; }
    for (const e of [cv, bg, dot]) if (e) { e.width = e.height = 0; e.remove(); }   // trả bộ nhớ ảnh ngay
    cv = bg = dot = ctx = null; parts = [];
    root.classList.remove('cine', 'still', 'out');
  }
})();
