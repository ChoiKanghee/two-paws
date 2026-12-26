'use strict';
// Kuma & Tora · Mobile Landscape Experience. Điện thoại mở dọc: hướng dẫn xoay 3 giây (mockup đã duyệt Kuma-Tora-Landscape.html), hết giờ mà máy
// vẫn dọc thì xoay <body> 90° bằng CSS (CSS landscape). Desktop: thoát ngay, không đổi gì. Không tạo thêm game, không đụng engine / mạng / storage.
// Mở trang: màn khởi động (#splash) đứng trước, đúng chiều máy; bấm "Chạm để bắt đầu" mới xin toàn màn hình rồi xét hướng (xem "Màn khởi động").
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
  // vw ↔ vh (cả d/s/l); chuỗi "…" '…' và url(…) giữ nguyên. Đổi hai lần = nguyên văn (dùng để trả lại CSS).
  function swapUnits(css) {
    return css.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|url\([^)]*\)|(\d)([dsl]?)v([wh])\b/gi, (m, d, p, a) => (d ? d + p + 'v' + (a === 'w' ? 'h' : 'w') : m));
  }
  const num = (v) => (v.includes('/') ? v.split('/').reduce((a, b) => a / b) : parseFloat(v) * (/em$/.test(v) ? 16 : 1));
  const cmp = (a, op, b) => (op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : op === '>=' ? a >= b : a === b);
  // Tính một media query với kích thước logic w×h: width/height/aspect-ratio dạng (min-|max-)…: và dạng range `(400px < width <= 900px)`, orientation.
  // Tính năng khác (prefers-reduced-motion, pointer…) không phụ thuộc hướng nên hỏi thẳng trình duyệt.
  // shortcut: chưa hiểu `or`, `not (…)` lồng trong điều kiện, đơn vị khác px/em, hằng 0 không đơn vị — CSS hiện tại không dùng; nếu dùng thì thêm vào đây.
  function matchLogical(text, w, h, mm) {
    const dim = { width: w, height: h, 'aspect-ratio': w / h };
    return text.split(',').some((q) => {
      let s = q.trim().toLowerCase(), not = false;
      if (s.startsWith('not ')) { not = true; s = s.slice(4); }
      s = s.replace(/^only\s+/, '');
      const ok = s.split(/\s+and\s+/).every((f) => {
        if (f === 'all' || f === 'screen') return true;
        let m = /^\(\s*(min-|max-)?(width|height|aspect-ratio|orientation)\s*:\s*([^)]*?)\s*\)$/.exec(f);
        if (m) {
          if (m[2] === 'orientation') return (h >= w ? 'portrait' : 'landscape') === m[3];
          return cmp(dim[m[2]], m[1] === 'min-' ? '>=' : m[1] === 'max-' ? '<=' : '=', num(m[3]));
        }
        m = /^\(\s*(?:([^<>=()\s]+)\s*([<>]=?|=)\s*)?(width|height|aspect-ratio)\s*(?:([<>]=?|=)\s*([^<>=()\s]+))?\s*\)$/.exec(f);
        if (m && (m[1] || m[5])) return (!m[1] || cmp(num(m[1]), m[2], dim[m[3]])) && (!m[5] || cmp(dim[m[3]], m[4], num(m[5])));
        return mm(f);
      });
      return not ? !ok : ok;
    });
  }
  const api = { INTRO_MS, nextState, mapPoint, mapRect, swapUnits, matchLogical };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof document === 'undefined') return;

  const root = document.documentElement, mm = (q) => matchMedia(q).matches;
  // Điện thoại / máy tính bảng theo UA; iPadOS báo UA Mac nên nhận qua điểm chạm. `pointer: coarse` chỉ tính khi không phải Windows / ChromeOS
  // (màn cảm ứng, laptop lai giữ nguyên desktop) — vẫn bắt được Android bật "trang desktop" (UA Linux).
  const ua = navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (mm('(pointer: coarse)') && !/Windows|CrOS/.test(ua));
  let state = 'desktop', rot = false, pw = 0, lastW = 0, tallest = 0, size = '';
  let intro = null, timer = 0, clock = 0, end = 0, inerted = [], oc = 0;
  const saved = new Map();   // rule CSS đã viết lại → mediaText gốc (rule @media) / true (rule có vw/vh: trả lại bằng swapUnits lần nữa)
  // Tọa độ con trỏ / khung phần tử theo trục LOGIC của game (dùng chung cho mọi chỗ đọc clientX/Y hay getBoundingClientRect).
  // Nút cảm ứng bình thường không cần: trình duyệt tự hit-test đúng phần tử đã xoay.
  window.ktPoint = (e) => mapPoint(e.clientX, e.clientY, rot, pw);
  window.ktRect = (el) => mapRect(el.getBoundingClientRect(), rot, pw);
  // ---- Toàn màn hình (dùng chung với app.js): gọi thẳng trong thao tác của người chơi, không await gì trước; mọi lỗi nuốt ở đây (không có unhandled rejection).
  // fsOk: theo khả năng thật của trình duyệt, không theo tên máy (iPhone không có API cho trang web; iframe / chính sách có thể tắt).
  const req = root.requestFullscreen || root.webkitRequestFullscreen, fsOk = !!req && document.fullscreenEnabled !== false;
  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let locked = false;   // đang khóa ngang bằng API: thoát toàn màn hình là máy tự về dọc, không phải người chơi xoay
  async function full() {
    try { if (!isFs()) await req.call(root); } catch { return; }
    try { await screen.orientation.lock('landscape'); locked = true; } catch {}
  }
  let held = false;   // màn khởi động đang che (chỉ di động)
  window.ktOrient = { ...api, mobile, state: () => state, fsOk, isFs, full, held: () => held };
  if (!mobile) return;

  const editing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
  const inGame = () => { const g = document.getElementById('screen-game'); return !!g && !g.hidden; };
  // Hướng = chiều cao LỚN NHẤT đã thấy ở chiều rộng hiện tại. Bàn phím ảo / thanh địa chỉ chỉ đổi chiều cao (kể cả lúc viewport chưa ổn định sau blur)
  // nên không bao giờ bị coi là xoay; xoay thật luôn đổi chiều rộng (kể cả khi đang nhập), kích thước tạm giữa chừng (390×390) được sửa ở sự kiện sau.
  // shortcut: cửa sổ chỉ kéo đổi chiều cao (tablet chia màn hình tự do) không đổi hướng cho tới khi chiều rộng đổi.
  function readPortrait() {
    const w = innerWidth, h = innerHeight;
    tallest = w === lastW ? Math.max(tallest, h) : h;
    lastW = w;
    return tallest > w;
  }
  function check(ev) {
    if (held || document.hidden) return;   // đang ở màn khởi động, tab ẩn: không đổi trạng thái, không đếm ngược; visibilitychange kiểm lại khi quay về
    const portrait = readPortrait(), s = nextState(state, ev || 'check', portrait, inGame() || locked);   // về dọc vì mất khóa ngang: xoay CSS ngay, không lặp hướng dẫn
    if (portrait && !isFs()) locked = false;
    if (s !== state) enter(s); else if (rot) layoutRot();
  }
  function enter(s) {
    state = s;
    if (typeof releaseAll === 'function') releaseAll();   // đổi hướng = thả mọi phím đang giữ: không kẹt nút, không nhảy ma
    stopClock();
    setRot(s === 'rotated-landscape');   // trước showIntro: nếu hướng dẫn tự bỏ qua ngay (đã vào màn chơi), enter lồng bên trong là lời cuối
    if (s === 'portrait-intro') showIntro(); else hideIntro();
    dispatchEvent(new Event('resize'));   // app.js tính lại khung chơi, canvas, nút
  }

  // ---- CSS landscape ----
  function setRot(on) {
    if (on === rot) return;
    rot = on;
    root.classList.toggle('kt-rot', on);
    if (on) layoutRot(); else { restoreCss(); size = ''; for (const k of ['pw', 'lw', 'lh', 'ox', 'oy']) root.style.removeProperty('--kt-' + k); }
  }
  // Khi đang nhập (bàn phím mở) body bám đúng visualViewport: chiều rộng logic = phần cao còn thấy, dời theo offsetTop/Left (iOS không thu innerHeight
  // và tự cuộn visual viewport tới ô nhập; position:fixed bám layout viewport nên phải bù đúng một lần). Không nhập / phóng to hai ngón: không bám.
  // visualViewport.width = innerWidth ở scale 1 nên không cần dùng. shortcut: ktPoint/ktRect bỏ qua --kt-ox/oy (chỉ ≠ 0 lúc nhập, không có điều khiển game).
  function layoutRot() {
    const vv = window.visualViewport, w = innerWidth, kb = !!vv && editing() && vv.scale < 1.01;
    const h = kb ? Math.min(innerHeight, Math.round(vv.height)) : innerHeight;
    const ox = kb ? Math.round(vv.offsetLeft) : 0, oy = kb ? Math.round(vv.offsetTop) : 0;
    const key = [w, h, ox, oy].join();
    if (key === size) return;
    size = key; pw = w;
    root.style.setProperty('--kt-pw', w + 'px');
    root.style.setProperty('--kt-lw', h + 'px');
    root.style.setProperty('--kt-lh', w + 'px');
    root.style.setProperty('--kt-ox', ox + 'px');
    root.style.setProperty('--kt-oy', oy + 'px');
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
        } else if (!saved.has(r)) { saved.set(r, true); r.style.cssText = swapUnits(r.style.cssText); }
      }
    }
  }
  function restoreCss() {
    // rule vw/vh: đổi ngược trên nội dung HIỆN TẠI (không ghi đè bằng bản cũ) — giữ declaration, !important và mọi thay đổi khác
    for (const [r, t] of saved) { if (r.media && r.cssRules) r.media.mediaText = t; else r.style.cssText = swapUnits(r.style.cssText); }
    saved.clear();
  }

  // ---- Hướng dẫn xoay ----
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
    intro.querySelector('#rotCta').onclick = () => { check('skip'); if (fsOk) full(); };
    document.body.append(intro);
  }
  function cover(top) { for (const el of document.body.children) if (el !== top && el.tagName !== 'SCRIPT' && !el.inert) { el.inert = true; inerted.push(el); } }   // nền phía sau không nhận focus / chạm
  function uncover() { for (const el of inerted) el.inert = false; inerted = []; }
  function showIntro() {
    if (!intro) build();
    intro.querySelector('#rotCta').querySelector('span').textContent = fsOk && !isFs() ? 'Chơi toàn màn hình' : 'Chơi ngay';
    intro.hidden = false;
    intro.classList.toggle('still', still());
    cover(intro);
    restart();
    intro.querySelector('#rotCta').focus({ preventScroll: true });
  }
  function restart() {   // (đếm lại) 3 giây; luôn xóa hẹn giờ cũ trước nên không bao giờ có hai bộ đếm
    stopClock();
    intro.classList.remove('running'); void intro.offsetWidth; intro.classList.add('running');
    end = performance.now() + INTRO_MS;
    clock = setInterval(tick, 120);
    timer = setTimeout(() => check('skip'), INTRO_MS);
    tick();   // sau khi đặt hẹn giờ: nếu đã ở màn chơi (khôi phục phiên), check('skip') → enter → stopClock dọn sạch cả hai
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
    uncover();
  }

  // ---- Màn khởi động: một chạm để có toàn màn hình + âm thanh. Mỗi lần tải trang hiện đúng một lần (tải lại là mất cả hai nên cần chạm lại);
  // sảnh / link mời / nối lại phòng vẫn chạy phía sau, chạm xong là thấy ngay.
  const splash = document.getElementById('splash'), hint = document.getElementById('fsHint');
  const film = splash && typeof ktIntro === 'object' ? ktIntro : null;   // intro điện ảnh (mobile-intro.js); không chạy được thì vẫn là màn tĩnh này
  let hintOff = false;
  held = !!splash;
  function start() {
    if (!held || splash.classList.contains('go')) return;
    splash.classList.add('go');
    if (typeof Sound !== 'undefined') Sound.unlock();   // cùng thao tác chạm với full(): cả hai cần user activation
    const fs = fsOk && full(), wait = film ? film.exit() : 0;   // xin toàn màn hình trước, không chờ hoạt cảnh thoát
    if (!fsOk && !wait) return enterApp();
    setTimeout(enterApp, 1500);   // API treo cũng không giữ người chơi ở đây; đợi khóa ngang xong mới xét hướng để hướng dẫn xoay không nháy lên
    Promise.all([fs, new Promise((r) => (wait ? setTimeout(r, wait) : r()))]).then(enterApp);
  }
  function enterApp() {
    if (!held) return;
    held = false; uncover();
    showHint();
    check();   // màn kế tiếp (hướng dẫn xoay / menu / phòng) đã đúng chiều ở phía sau rồi màn khởi động mới tan đi
    const gone = () => { splash.hidden = true; };
    if (!film) return gone();
    splash.inert = false;   // vẫn chặn chạm đúp xuyên xuống màn kế tiếp trong lúc tan
    film.leave(gone, rot);   // đã xoay CSS (đang trong phòng): splash nằm trong <body> bị xoay theo nên ẩn ngay
  }
  // Gợi ý quay lại toàn màn hình: khi thoát ra hoặc xin không được. Đóng (×) là thôi hẳn tới lần tải trang sau; chỉ xin lại khi bấm nút.
  function showHint() { if (hint) hint.hidden = held || hintOff || !fsOk || isFs(); }
  if (hint) {
    hint.querySelector('#fsBack').onclick = () => full();
    hint.querySelector('#fsClose').onclick = () => { hintOff = true; showHint(); };
  }
  for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, () => {
    if (typeof releaseAll === 'function') releaseAll();
    if (hint && isFs()) hint.querySelector('#fsBack').textContent = 'Trở lại toàn màn hình';
    showHint(); check();
  });
  if (splash) {
    if (!fsOk) splash.querySelector('#spNote').hidden = true;
    splash.onclick = start;
    splash.hidden = false; cover(splash);
    if (film) film.init(splash, still());
  }

  addEventListener('resize', () => check());
  if (window.visualViewport) for (const t of ['resize', 'scroll']) visualViewport.addEventListener(t, () => { if (rot) layoutRot(); });
  addEventListener('orientationchange', () => { clearTimeout(oc); oc = setTimeout(check, 250); });   // vài trình duyệt báo cỡ cũ ngay lúc sự kiện; gộp khi xoay liên tục
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return stopClock();   // tạm dừng đếm ngược khi tab ẩn
    check();   // quay lại: theo hướng máy thật, không để hẹn giờ cũ chuyển sai
    if (state === 'portrait-intro') restart();
  });
  state = 'native-landscape';
  check();
})();
