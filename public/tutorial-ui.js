'use strict';
// Tutorial V2 — phần nhìn của hướng dẫn: vẽ trong tọa độ game (mũi tên, viền, quỹ đạo, phím, bóng mờ), hộp chữ #tutBox, viền sáng trên nút cảm ứng và Xem mẫu.
// Không có vòng lặp hay hẹn giờ riêng: app.js gọi tick() / paint() trong vòng lặp chính. Luật và bước hướng dẫn: tutorial.js.
// Xem mẫu, Solo / cùng thiết bị: giữ trạng thái thật, chiếu bản ghi bằng renderer của game, xong trả lại nguyên vẹn. Online: chỉ vẽ bóng mờ đè lên ván đang chạy, không đụng state, không gửi gì.
const TutorUI = (() => {
  const SPEED = .8, DWELL = .4;   // chiếu chậm hơn thật một chút; dừng lại một nhịp ở mỗi lần bấm nhảy / kỹ năng để kịp nhìn phím
  const E = (id) => document.getElementById(id), P = (r) => (r === 'bear' ? bear : tiger);
  const marks = [];   // chỗ mũi tên / phím hướng dẫn vừa vẽ: mũi tên nhân vật (game.js markSpot) tránh ra
  let help = false, demo = null, doneT = 0, v = null, ghostT = 0, lit = [], shown = '', time = 0, seen = null;
  const on = () => view === 'game' && !!L && L.group === 'tutorial';
  const ctx = () => ({ mode, role: activeRole(), done: levelDone(index) });
  const full = () => !!demo && !demo.ghost;
  const motion = () => campOpts.motion;

  // ---- tên phím theo thiết bị ----
  const PC = { bear: ['A', 'D', 'W', 'S'], tiger: ['←', '→', '↑', '↓'] }, KEYS = ['left', 'right', 'jump', 'skill'];
  function cap(role, k) {   // chữ trên phím vẽ cạnh nhân vật
    if (touchMode) return { left: '←', right: '→', jump: '↑', skill: role === 'bear' ? '⬇' : '⚡' }[k];
    const i = KEYS.indexOf(k); return mode === 'local' ? PC[role][i] : PC.tiger[i];
  }
  function word(role, k) {   // tên phím trong câu chữ
    if (touchMode) return k === 'jump' ? 'chạm nút ↑' : k === 'skill' ? 'chạm nút ' + (role === 'bear' ? '⬇' : '⚡') : joyOn() ? 'kéo joystick' : 'giữ nút mũi tên';
    const i = KEYS.indexOf(k === 'go' ? 'right' : k), key = mode === 'local' ? PC[role][i] : PC.bear[i] + ' hoặc ' + PC.tiger[i];
    return (k === 'go' ? 'giữ ' : 'nhấn ') + key;
  }
  const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function howText(q) {
    const r = q.who[0] || 'bear';
    let s = q.how.replace(/\{(\w+)\}/g, (_, k) => (mode === 'local' && q.who.length > 1 ? word('bear', k) + ' / ' + cap('tiger', k === 'go' ? 'right' : k) : word(r, k)));
    if (q.swap) s = (touchMode ? 'Chạm nút ⇄' : 'Nhấn Tab') + ' để đổi sang ' + ROLES[r].name + '. ' + s;
    return s.replace(/(^|[.!?] )(\p{Ll})/gu, (_, a, b) => a + upper(b));
  }

  // ---- hộp chữ (DOM: đọc được bằng trình đọc màn hình, font giao diện) ----
  function box(text, how, btns) {
    const key = [text, how, btns.join()].join('|'); if (key === shown) return; shown = key;
    E('tutBox').hidden = !text; if (!text) return;
    if (E('tutText').textContent !== text) E('tutText').textContent = text;
    E('tutHow').textContent = how || ''; E('tutHow').hidden = !how;
    for (const [id, k] of [['tutSeg', 'seg'], ['tutAll', 'all'], ['tutStop', 'stop']]) E(id).hidden = !btns.includes(k);
    E('tutBtns').hidden = !btns.length;
  }
  function light(els) {   // viền sáng nút cảm ứng: chỉ ghi DOM khi đổi
    if (els.length === lit.length && els.every((e, i) => e === lit[i])) return;
    for (const e of lit) e.classList.remove('tut-lit'); for (const e of els) e.classList.add('tut-lit'); lit = els;
  }
  function button(role, k) {
    const pad = E('pad-' + role); if (k === 'swap') return E('swap');
    if (k === 'jump') return pad.querySelector('.jump'); if (k === 'skill') return pad.querySelector('.sbtn');
    return joyOn() ? E('stickRail') : pad.querySelector('[data-key=' + ROLES[role].keys[k === 'left' ? 0 : 1] + ']');
  }

  // ---- vẽ ----
  const pulse = () => (motion() ? .5 + .5 * Math.sin(time * 3.6) : .7);   // nhịp gần 2 giây, không nhấp nháy
  function chevron(x, y) {
    marks.push({ x: x - 15, y: y - 20, w: 30, h: 30 }); y += motion() ? Math.sin(time * 4) * 4 : 0;
    for (const [col, w] of [['#fffdf2', 10], ['#cf6034', 5]]) { line(x - 10, y - 9, x, y, col, w); line(x + 10, y - 9, x, y, col, w); }
  }
  function keycap(x, y, s, press) {   // phím bấm: nền sáng, viền đậm (đọc được không cần màu); lún xuống khi đang bấm
    const w = 30, d = press ? 3 : 0; x = Math.max(w / 2 + 4, Math.min(956 - w / 2, x)); marks.push({ x: x - 17, y: y - 17, w: 34, h: 36 });
    rr(x - w / 2 - 2, y - 17, w + 4, 36, 10, '#274b3f'); rr(x - w / 2, y - 15 + d, w, 28 - d, 8, press ? '#ffd675' : '#fffdf2'); text(s, x, y + 5 + d, 17, '#274b3f', 'center');
  }
  function outline(q) {
    c.save(); c.globalAlpha = .55 + .4 * pulse(); c.lineWidth = 6; c.strokeStyle = '#fffdf2'; c.beginPath(); c.roundRect(q.x - 5, q.y - 5, q.w + 10, q.h + 10, 9); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#e08a2e'; c.setLineDash([9, 6]); c.stroke(); c.restore();
  }
  function dots(a) {   // công tắc nối tới cửa / cầu: đường chấm cong
    const [x, y, x2, y2] = a, my = Math.min(y, y2) - 46; c.save(); c.lineCap = 'round'; c.setLineDash([1, 11]); if (motion()) c.lineDashOffset = -time * 14;
    for (const [col, w] of [['#274b3f', 7], ['#ffe08a', 4]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo((x + x2) / 2, my, x2, y2); c.stroke(); } c.restore();
  }
  function trail(pts) {
    c.save(); c.lineJoin = c.lineCap = 'round'; c.setLineDash([3, 10]);
    for (const [col, w] of [['#274b3fa0', 7], ['#fffdf2', 4]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y - 6) : c.moveTo(x, y - 6))); c.stroke(); } c.restore();
  }
  function ghost(fr, alpha, only) {   // bóng mờ từ bản ghi; riding tạm tắt để renderer dùng đúng vị trí trong bản ghi
    const or = riding; riding = false; c.save(); c.globalAlpha = alpha;
    try { for (const r of ['bear', 'tiger']) if (!only || only === r) animal({ ...P(r), ...fr.s[r], motion: { sx: 1, sy: 1, lift: 0 } }, r === 'bear'); } finally { riding = or; c.restore(); }
  }
  function capFor(fr) { const p = fr.s[fr.r], y = (fr.s.riding ? Math.min(fr.s.bear.y, fr.s.tiger.y) : p.y) - 34; return [p.x + P(fr.r).w / 2, Math.max(66, y)]; }

  function paint() {   // sau draw(): vẽ đè trong tọa độ 960 × 470 (Tutorial không cuộn camera)
    marks.length = 0; if (!on() || won || (!v && !demo)) return;
    c.save(); c.setTransform(cv.width / 960, 0, 0, cv.height / 470, 0, 0);
    if (demo) {
      const fr = demo.film.frames[Math.min(demo.i | 0, demo.b - 1)];
      if (demo.ghost) ghost(fr, .6);
      const k = demo.hold > 0 ? demo.key : fr.key; if (k) keycap(...capFor(fr), cap(fr.r, k), demo.hold > 0);
    } else {
      const q = v, T = q.at;
      if (q.link) dots(q.link);
      if (q.path && q.who.includes(Tutor.path(q.id)?.r)) {
        const m = Tutor.path(q.id), g = Tutor.record().segs[q.id];
        trail(m.pts); if (motion()) { const n = g[1] - g[0], k = (ghostT * 60 * SPEED) % (n + 40); ghost(Tutor.record().frames[g[0] + Math.min(n - 1, k | 0)], .45, m.r); }
      }
      if (q.glow) outline(T);
      if (q.arrow) chevron(T.x + T.w / 2, T.y - (T.h > 38 && q.id !== 'dash' && q.id !== 'swap' ? 42 : 14));
      if (!touchMode) {
        if (q.swap && (q.glow || q.lvl)) { const p = P(activeRole()); keycap(p.x + p.w / 2, Math.max(66, p.y - 34), 'Tab', false); }
        for (const [r, k] of q.keys) { const p = P(r); keycap(p.x + p.w / 2, Math.max(66, (riding ? tiger.y : p.y) - 34 - (q.arrow && Math.abs(T.x + T.w / 2 - p.x - p.w / 2) < 40 && T.y > p.y - 40 ? 26 : 0)), cap(r, k), false); }
      }
      if (q.pop) { const [t, k] = q.pop, x = t.x + t.w / 2, y = Math.max(70, t.y - 20 - (1 - k) * 22); c.globalAlpha = Math.min(1, k * 2); ell(x, y, 15, 15, '#2f8f5b'); line(x - 7, y, x - 2, y + 6, '#fff', 4); line(x - 2, y + 6, x + 8, y - 6, '#fff', 4); }
    }
    c.restore();
  }

  // ---- Xem mẫu ----
  function play(all) {
    if (!on() || won || paused) return;
    stop(); const film = Tutor.record(); if (!film) return;
    const g = !all && v && film.segs[v.id], seg = g && g[1] > g[0] ? g : [0, film.frames.length];
    if (mode !== 'online') releaseAll();   // Online: người chơi vẫn điều khiển bình thường khi xem bóng mờ
    demo = { film, i: seg[0], b: seg[1], hold: 0, key: null, last: -1, tail: .7, ghost: mode === 'online', keep: null, marker: markerRole };
    help = false; E('btnHint').setAttribute('aria-expanded', 'false');
    if (!demo.ghost) demo.keep = Tutor.hold();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();   // phím cách không bấm nhầm lại nút vừa chạm
  }
  function stop(finished = false) {
    if (!demo) return;
    const d = demo; demo = null;
    if (!d.ghost) { Tutor.restore(d.keep); markerRole = d.marker; resetMotion(); releaseAll(); }
    Tutor.calmDown(); light([]); doneT = finished ? 2.5 : 0;
  }
  function advance(dt) {
    const d = demo, F = d.film.frames;
    if (d.hold > 0) d.hold -= dt;
    else {
      d.i += dt * 60 * SPEED;
      for (let k = d.last + 1; k <= Math.min(d.i, d.b - 1); k++) { if (k >= 0 && F[k].press) { d.i = k; d.hold = DWELL; d.key = F[k].key; } d.last = k; if (d.hold > 0) break; }
      if (d.i >= d.b) { d.tail -= dt; if (d.tail <= 0) return stop(true); }
    }
    const fr = F[Math.min(d.i | 0, d.b - 1)], k = d.hold > 0 ? d.key : fr.key;
    if (!d.ghost) { loadState(fr.s); markerRole = fr.r; }
    box('Xem mẫu · ' + ROLES[fr.r].name + (k ? ' · ' + { left: 'sang trái', right: 'sang phải', jump: 'nhảy', skill: fr.r === 'bear' ? 'dậm' : 'lướt' }[k] : ''), '', ['stop']);
    const b = touchMode && k && button(mode === 'solo' ? soloRole : mode === 'online' ? online.role : fr.r, k); light(b && b.offsetWidth ? [b] : []);
  }

  // Mỗi khung hình, trước mô phỏng. Trả về true khi đang chiếu mẫu toàn cảnh (app.js ngừng mô phỏng ván thật).
  function tick(dt, stopped) {
    if (!on() || won) { if (demo) stop(); v = null; help = false; doneT = 0; box('', '', []); light([]); return false; }
    if (stopped) return full();
    if (seen !== L) { seen = L; help = false; E('btnHint').setAttribute('aria-expanded', 'false'); }   // Online: server đổi màn, không đi qua begin()
    time += dt; ghostT += dt; doneT = Math.max(0, doneT - dt);
    if (demo) {
      if (demo.ghost) { if (demo.film.id !== L.id) stop(); else Tutor.update(0, ctx()); }
      if (demo) { advance(dt); return full(); }
    }
    Tutor.record();   // ghi sẵn bài mẫu ngay khung đầu của màn (có nhớ lại), không để khựng lúc đang chơi
    const x = ctx(), was = v && v.id + v.lvl;
    Tutor.update(mode === 'online' && !roomReady ? 0 : dt, x); v = Tutor.view(x, help);
    if (!v) { box('', '', []); return false; }
    if (v.id + v.lvl !== was) ghostT = 0;
    const btns = v.hasDemo && (help || v.offer) ? (mode === 'online' ? ['seg'] : ['seg', 'all']) : [];
    if (doneT > 0) box('Đến lượt bạn!', '', []); else box(v.show ? v.text : '', v.lvl > 1 ? howText(v) : '', btns);
    light(!touchMode ? [] : [...(v.swap && (v.glow || v.lvl) ? [E('swap')] : []), ...v.keys.map(([r, k]) => button(r, k))].filter(Boolean));
    return false;
  }
  function begin() { stop(); help = false; v = null; seen = L; Tutor.begin(levelDone(index)); }   // vào màn / chơi lại từ đầu
  function toggle() { if (demo) return stop(); help = !help; E('btnHint').classList.remove('glow'); E('btnHint').setAttribute('aria-expanded', String(help)); }
  function escape() { if (demo) { stop(); return true; } if (help) { toggle(); return true; } return false; }

  E('tutSeg').onclick = () => play(false); E('tutAll').onclick = () => play(true); E('tutStop').onclick = () => stop();
  return { on, full, marks, tick, paint, begin, play, stop, toggle, escape, active: () => !!demo, info: () => ({ v, help, demo: demo && { i: demo.i, b: demo.b, ghost: demo.ghost }, doneT }) };
})();
