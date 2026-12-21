'use strict';
// Kuma & Tora · Mobile Landscape Experience. Điện thoại mở dọc: hướng dẫn xoay 3 giây (mockup đã duyệt Kuma-Tora-Landscape.html), hết giờ mà máy
// vẫn dọc thì xoay <body> 90° bằng CSS (CSS landscape). Desktop: thoát ngay, không đổi gì. Không tạo thêm game, không đụng engine / mạng / storage.
// Trạng thái: desktop · portrait-intro · native-landscape (máy nằm ngang thật) · rotated-landscape (máy dọc, giao diện xoay bằng CSS).
// CSS transform không đổi kết quả @media và vw/vh, nên khi xoay: mọi @media trong style.css / art-v5.css được tính lại theo kích thước LOGIC
// (mediaText thành 'all' / 'not all') và vw ↔ vh đổi chỗ; khi bỏ xoay trả lại nguyên văn. Nhờ vậy không phải nhân đôi từng breakpoint.
(function () {
  const INTRO_MS = 3000;

  // Chuyển trạng thái (thuần, test được). ev: 'check' (hướng máy có thể đã đổi) · 'skip' (hết 3 giây, bấm Chơi ngay, hoặc đã vào màn chơi).
  function nextState(s, ev, portrait, inGame) {
    if (s === 'desktop') return s;
    if (ev === 'skip') return s === 'portrait-intro' ? (portrait ? 'rotated-landscape' : 'native-landscape') : s;
    if (!portrait) return 'native-landscape';
    if (s === 'native-landscape') return inGame ? 'rotated-landscape' : 'portrait-intro';   // đang chơi: xoay CSS ngay, không che màn bằng hướng dẫn
    return s;
  }
  // body xoay 90° theo chiều kim đồng hồ quanh góc trên trái rồi dời sang phải pw: điểm logic (x, y) nằm ở màn hình (pw − y, x).
  function mapPoint(x, y, rot, pw) { return rot ? { x: y, y: pw - x } : { x, y }; }
  function mapRect(r, rot, pw) {
    return rot ? { left: r.top, right: r.bottom, top: pw - r.right, bottom: pw - r.left, width: r.height, height: r.width } : r;
  }
  function swapUnits(css) { return css.replace(/(\d)([dsl]?)v([wh])\b/g, (m, d, p, a) => d + p + 'v' + (a === 'w' ? 'h' : 'w')); }
  // Tính một media query với kích thước logic w×h. Chỉ hiểu width/height/orientation dạng (min-|max-)…:Npx — đúng các dạng CSS của game đang dùng;
  // tính năng khác (prefers-reduced-motion, pointer…) không phụ thuộc hướng nên hỏi thẳng trình duyệt.
  // shortcut: cú pháp range `(width <= 700px)` rơi về matchMedia vật lý, nếu CSS bắt đầu dùng dạng đó thì thêm vào đây.
  function matchLogical(text, w, h, mm) {
    return text.split(',').some((q) => {
      let s = q.trim().toLowerCase(), not = false;
      if (s.startsWith('not ')) { not = true; s = s.slice(4); }
      s = s.replace(/^only\s+/, '');
      const ok = s.split(/\s+and\s+/).every((f) => {
        if (f === 'all' || f === 'screen') return true;
        const m = /^\(\s*(min-|max-)?(width|height|orientation)\s*:\s*([^)]*?)\s*\)$/.exec(f);
        if (!m) return mm(f);
        if (m[2] === 'orientation') return (h >= w ? 'portrait' : 'landscape') === m[3];
        const v = parseFloat(m[3]) * (/em$/.test(m[3]) ? 16 : 1), x = m[2] === 'width' ? w : h;
        return m[1] === 'min-' ? x >= v : m[1] === 'max-' ? x <= v : x === v;
      });
      return not ? !ok : ok;
    });
  }
  const api = { INTRO_MS, nextState, mapPoint, mapRect, swapUnits, matchLogical };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  const root = document.documentElement, mm = (q) => matchMedia(q).matches;
  const mobile = mm('(pointer: coarse)') || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
  let state = 'desktop', rot = false, pw = 0, lastW = 0, portrait = false, size = '';
  let intro = null, timer = 0, clock = 0, end = 0, inerted = [];
  const saved = new Map();   // rule CSS đã viết lại → nguyên văn
  // Tọa độ con trỏ / khung phần tử theo trục LOGIC của game (dùng chung cho mọi chỗ đọc clientX/Y hay getBoundingClientRect).
  // Nút cảm ứng bình thường không cần: trình duyệt tự hit-test đúng phần tử đã xoay.
  window.ktPoint = (e) => mapPoint(e.clientX, e.clientY, rot, pw);
  window.ktRect = (el) => mapRect(el.getBoundingClientRect(), rot, pw);
  window.ktOrient = { ...api, state: () => state };
  if (!mobile) return;

  const editing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
  const inGame = () => { const g = document.getElementById('screen-game'); return !!g && !g.hidden; };
  function readPortrait() {
    const w = innerWidth, h = innerHeight;
    if (w !== lastW || !editing()) { lastW = w; portrait = h > w; }   // bàn phím ảo chỉ đổi chiều cao: không coi là xoay máy
    return portrait;
  }
  function check(ev) {
    const s = nextState(state, ev || 'check', readPortrait(), inGame());
    if (s !== state) enter(s); else if (rot) layoutRot();
  }
  function enter(s) {
    state = s;
    if (typeof releaseAll === 'function') releaseAll();   // đổi hướng = thả mọi phím đang giữ: không kẹt nút, không nhảy ma
    stopClock();
    if (s === 'portrait-intro') showIntro(); else hideIntro();
    setRot(s === 'rotated-landscape');
    dispatchEvent(new Event('resize'));   // app.js tính lại khung chơi, canvas, nút
  }

  // ---- CSS landscape ----
  function setRot(on) {
    if (on === rot) return;
    rot = on;
    root.classList.toggle('kt-rot', on);
    if (on) layoutRot(); else { restoreCss(); size = ''; }
  }
  function layoutRot() {
    const vv = window.visualViewport, w = innerWidth;
    const h = editing() && vv ? Math.min(innerHeight, Math.round(vv.height)) : innerHeight;   // iOS: bàn phím không thu innerHeight, chỉ thu visualViewport
    if (w + 'x' + h === size) return;
    size = w + 'x' + h; pw = w;
    root.style.setProperty('--kt-pw', w + 'px');
    root.style.setProperty('--kt-lw', h + 'px');
    root.style.setProperty('--kt-lh', w + 'px');
    rewriteCss(h, w);
  }
  function rules(list, out) {
    for (const r of list) {
      if (r.media && r.cssRules) out.push(r);
      else if (r.style && /\d[dsl]?v[wh]\b/.test(r.style.cssText)) out.push(r);
      if (r.cssRules) rules(r.cssRules, out);
    }
    return out;
  }
  function rewriteCss(w, h) {
    for (const sh of document.styleSheets) {
      if (sh.ownerNode && sh.ownerNode.hasAttribute && sh.ownerNode.hasAttribute('data-kt')) continue;   // orientation.css viết theo class, không cần đổi
      let list;
      try { list = sh.cssRules; } catch { continue; }
      for (const r of rules(list, [])) {
        if (r.media && r.cssRules) {
          if (!saved.has(r)) saved.set(r, r.media.mediaText);
          const t = matchLogical(saved.get(r), w, h, mm) ? 'all' : 'not all';
          if (r.media.mediaText !== t) r.media.mediaText = t;
        } else if (!saved.has(r)) { saved.set(r, r.style.cssText); r.style.cssText = swapUnits(r.style.cssText); }
      }
    }
  }
  function restoreCss() {
    for (const [r, t] of saved) { if (r.media && r.cssRules) r.media.mediaText = t; else r.style.cssText = t; }
    saved.clear();
  }

  // ---- Hướng dẫn xoay ----
  const req = root.requestFullscreen || root.webkitRequestFullscreen;
  function still() {   // Cài đặt › Chuyển động (cùng khóa app.js): Giảm / Theo máy + hệ điều hành giảm chuyển động → hình tĩnh
    let m = 'auto';
    try { m = JSON.parse(localStorage.getItem('twopaws.view.v1')).motion || 'auto'; } catch {}
    return m === 'off' || (m !== 'on' && mm('(prefers-reduced-motion: reduce)'));
  }
  function build() {
    intro = document.getElementById('rotTpl').content.firstElementChild.cloneNode(true);
    for (let i = 0; i < 24; i++) {
      const a = document.createElement('i');
      a.className = 'rot-spark';
      a.style.left = Math.random() * 98 + '%'; a.style.top = Math.random() * 100 + '%'; a.style.animationDelay = -Math.random() * 4 + 's';
      intro.append(a);
    }
    const cta = intro.querySelector('#rotCta');
    if (!req) cta.querySelector('span').textContent = 'Chơi ngay';
    cta.onclick = () => { check('skip'); if (req) full(); };
    document.body.append(intro);
  }
  async function full() {   // chỉ khi người chơi bấm; mọi lỗi nuốt ở đây (không có unhandled rejection), CSS landscape vẫn là đường lùi
    try { if (!document.fullscreenElement && !document.webkitFullscreenElement) await req.call(root); } catch { return; }
    try { await screen.orientation.lock('landscape'); } catch {}
  }
  function showIntro() {
    if (!intro) build();
    intro.hidden = false;
    intro.classList.toggle('still', still());
    for (const el of document.body.children) if (el !== intro && el.tagName !== 'SCRIPT' && !el.inert) { el.inert = true; inerted.push(el); }
    restart();
    intro.querySelector('#rotCta').focus({ preventScroll: true });
  }
  function restart() {   // (đếm lại) 3 giây; luôn xóa hẹn giờ cũ trước nên không bao giờ có hai bộ đếm
    stopClock();
    intro.classList.remove('running'); void intro.offsetWidth; intro.classList.add('running');
    end = performance.now() + INTRO_MS;
    tick();
    clock = setInterval(tick, 120);
    timer = setTimeout(() => check('skip'), INTRO_MS);
  }
  function tick() {
    if (inGame()) return check('skip');   // link mời / khôi phục phiên vào thẳng màn chơi: không bắt chờ hết hướng dẫn
    intro.querySelector('#rotTimer').textContent = 'Tự chuyển ngang sau ' + Math.max(1, Math.ceil((end - performance.now()) / 1000)) + ' giây';
  }
  function stopClock() { clearTimeout(timer); clearInterval(clock); timer = clock = 0; }
  function hideIntro() {
    if (!intro) return;
    intro.hidden = true;
    intro.classList.remove('running');
    for (const el of inerted) el.inert = false;
    inerted = [];
  }

  addEventListener('resize', () => check());
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { if (rot) layoutRot(); });
  addEventListener('orientationchange', () => setTimeout(check, 250));   // vài trình duyệt báo cỡ cũ ngay lúc sự kiện
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return stopClock();   // tạm dừng đếm ngược khi tab ẩn
    check();   // quay lại: theo hướng máy thật, không để hẹn giờ cũ chuyển sai
    if (state === 'portrait-intro') restart();
  });
  state = 'native-landscape';
  check();
})();
