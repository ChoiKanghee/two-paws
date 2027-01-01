'use strict';
/* Kuma & Tora · Graphics Overhaul V5 — chỉ phần VẼ. Báo cáo: docs/GRAPHICS-OVERHAUL-V5.md
   Mặc định BẬT (URL thường hoặc ?art=v5; QA: ?debug=1). ?art=legacy: file này không làm gì, game vẽ như cũ.
   Nguyên tắc: chỉ ĐỌC state (bear, tiger, cpHit, br, padOn…; Online là snapshot của server), không ghi vào state game.
   Vật lý, hitbox, luật, mạng, điều khiển, tiến trình không đổi. Gắn vào game.js bằng cách thay các hàm vẽ có tên
   (animal, drawBackdrop, drawGround, drawPlat, drawWall, drawCheckpoint, drawCampfire…); hàm cũ vẫn được gọi khi màn chưa có bản V5.
   Nhân vật: port trực tiếp hàm pet() của mockup Characters-V5.html (Pure Mochi, độ tròn 100 %). Nền World 1 (W1-01…W1-05), World 2, World 3 và World 4 (đủ 20 màn): số đo + màu lấy từ Atlas-V5. Khu cắm trại World 1–4 theo cảnh "end" của Atlas-V5. */
const ART = (() => {
  const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search);
  const v5 = !!q && q.get('art') !== 'legacy';   // không có location (test Node): tắt, game.js vẽ bản cũ
  return { v5, debug: v5 && q.get('debug') === '1' };   // ?debug=1 = khung QA của V5 (khác ?debug của mạng)
})();
if (ART.v5) (function () {
  const PI2 = Math.PI * 2, S = Math.sin, C = Math.cos, now = () => performance.now() / 1000;

  // ---------- Công cụ vẽ: Path2D và gradient tạo một lần rồi dùng lại (không tạo mới mỗi khung) ----------
  const paths = new Map();
  const P = (d) => { let p = paths.get(d); if (!p) { p = new Path2D(d); paths.set(d, p); } return p; };
  const fillP = (d, col) => { c.fillStyle = col; c.fill(P(d)); };
  const strokeP = (d, col, w) => { c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w; c.stroke(P(d)); };
  const oval = (x, y, a, b, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, a, b, r, 0, PI2); c.fill(); };
  const grads = new WeakMap();   // theo từng context (canvas game, canvas menu, canvas đệm)
  function gcache(key, make) { let m = grads.get(c); if (!m) grads.set(c, m = new Map()); let g = m.get(key); if (!g) { g = make(); m.set(key, g); } return g; }
  const lg = (key, y0, y1, cols) => gcache(key, () => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((s, i) => g.addColorStop(i / (cols.length - 1), s)); return g; });
  const rg = (key, r, col) => gcache(key, () => { const g = c.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, col + 'b0'); g.addColorStop(1, col + '00'); return g; });
  function glowAt(x, y, r, col) { c.save(); c.translate(x, y); c.scale(r / 64, r / 64); c.fillStyle = rg('glow' + col, 64, col); c.beginPath(); c.arc(0, 0, 64, 0, PI2); c.fill(); c.restore(); }   // một gradient cho mỗi màu, bán kính đổi bằng scale
  function heart(x, y, z, col = '#ed6663') { c.save(); c.translate(x, y); c.scale(z, z); fillP('M0 7C-19 -7 -6 -14 0 -6C6 -14 19 -7 0 7', col); c.restore(); }
  function pill(s, x, y, bg = '#fffaf0', fg = '#3f5e4b', size = 11) {
    c.font = '700 ' + size + 'px system-ui'; const w = c.measureText(s).width + 14;
    c.save(); c.globalAlpha *= .92; rr(x - w / 2, y - size - 4, w, size + 9, (size + 9) / 2, bg); c.restore(); text(s, x, y, size, fg, 'center');
  }
  const lowFx = () => typeof gfxLevel === 'function' && gfxLevel() === 'low';
  const motionOn = () => typeof campOpts === 'undefined' || campOpts.motion !== false;

  // ---------- ParticleSystem: pool cố định (không cấp phát trong lúc chơi), mật độ giảm ở đồ họa Thấp ----------
  const POOL = Array.from({ length: 200 }, () => ({ on: false }));
  let pT = 0, pIdx = -1;
  function emit(kind, x, y, n, o = {}) {
    n = Math.max(1, Math.round(n * (lowFx() ? .45 : 1)));   // mức thấp: ít hạt hơn nhưng không mất hẳn hiệu ứng 1 hạt (tim)
    for (const p of POOL) {
      if (n <= 0) break; if (p.on) continue; n--;
      const a = (o.a ?? -Math.PI / 2) + (Math.random() - .5) * (o.spread ?? Math.PI), sp = (o.v ?? 60) * (.5 + Math.random() * .7);
      p.on = true; p.kind = kind; p.x = x + (Math.random() - .5) * (o.dx || 0); p.y = y + (Math.random() - .5) * (o.dy || 0);
      p.vx = C(a) * sp; p.vy = S(a) * sp; p.g = o.g ?? 0; p.life = 0; p.max = (o.life ?? .6) * (.7 + Math.random() * .6); p.r = (o.r ?? 3) * (.7 + Math.random() * .6); p.col = o.col || '#fff6d8';
    }
  }
  function particles() {
    const t = now(), dt = Math.min(.05, Math.max(0, t - pT)); pT = t;
    if (pIdx !== index) { pIdx = index; for (const p of POOL) p.on = false; }
    for (const p of POOL) {
      if (!p.on) continue; p.life += dt; if (p.life >= p.max) { p.on = false; continue; }
      p.vy += p.g * dt; p.vx *= Math.exp(-dt * 2.5); p.x += p.vx * dt; p.y += p.vy * dt;
      const k = p.life / p.max; c.globalAlpha = (1 - k) * (p.kind === 'dust' ? .7 : 1);
      if (p.kind === 'dust') oval(p.x, p.y, p.r * (1 + k * 1.4), p.r * (.7 + k), p.col);
      else if (p.kind === 'bit') oval(p.x, p.y, p.r, p.r * .55, p.col, p.x * .1 + p.life * 7);   // vụn lá / đá / bùn / giọt nước
      else if (p.kind === 'heart') heart(p.x, p.y, p.r / 10, p.col);
      else { oval(p.x, p.y, p.r * 2.4, p.r * 2.4, p.col + '30'); oval(p.x, p.y, p.r * (1 - k * .4), p.r * (1 - k * .4), p.col); }
    }
    c.globalAlpha = 1;
  }

  // ---------- CharacterAnimator: trạng thái hiển thị suy ra từ state thật (vị trí, grounded, vy, slam, dash, aj, dead, riding) ----------
  const baseUpdate = updateMotion;
  // Cảm giác chơi (chỉ hình, chỉ đọc state): hạt sáng khi nhặt đồ / tới điểm hẹn, nhìn nhau khi đứng gần, nghiêng người khi đẩy hộp, rung nhẹ khi Gấu dậm
  let boxPrev = [], fxL = null, fxGotN = 0, fxGot = new Set(), fxCp = [], fxDeaths = 0, shakeT = 0, hugT = 0, hugCd = 0, hugArm = 1, duoHeart = null, idleT = 0, prints = [], printL = null;
  const HEART_T = 1.3;   // giây
  // Đổi màn / chơi lại: xoá mọi trạng thái hiệu ứng (biểu cảm nằm trong p.motion do resetMotion gốc dựng lại). Không gọi theo từng snapshot.
  function fxReset() { boxPrev = []; fxL = null; shakeT = hugT = hugCd = idleT = 0; hugArm = 1; duoHeart = null; prints.length = 0; gateK = new WeakMap(); for (const q of POOL) q.on = false; }
  const baseReset = resetMotion;
  resetMotion = function () { baseReset(); fxReset(); };
  updateMotion = function (dt) {
    // Online: chơi lại cùng màn không có sự kiện riêng ở client → nhận ra qua dấu hiệu chỉ reset mới có (vật phẩm / checkpoint / số lần chết giảm)
    if (fxL === L && ((ledger && ledger.got ? Object.keys(ledger.got).length : 0) < fxGotN || deathCount < fxDeaths || cpHit.some((h, i) => !h && fxCp[i]))) resetMotion();
    fxDeaths = deathCount;
    baseUpdate(dt);
    const bx = typeof boxAll === 'function' ? boxAll() : [], bmv = bx.map((q, i) => q.x - (boxPrev[i] === undefined ? q.x : boxPrev[i]));
    boxPrev = bx.map((q) => q.x); shakeT = Math.max(0, shakeT - dt);
    let still = true;   // cả hai đứng yên: đủ NAP_T giây thì ngủ gật, một bạn cử động là thức cả hai
    for (const p of [bear, tiger]) {
      const m = p.motion; if (!m) continue;
      const v = m.v5 || (m.v5 = { t: p === tiger ? .6 : 0, px: p.x, vx: 0, gaze: 0, run: 0, dead: !!p.dead, spawn: 0, wasG: true, landT: 9, landA: 0, fallT: 0, vy: 0, aj: p.aj | 0, slam: false, ride: riding, dash: false });
      v.t += dt;
      const raw = (p.x - v.px) / dt, step = Math.abs(p.x - v.px); v.px = p.x;
      v.vx += ((Math.abs(raw) > 1500 ? 0 : raw) - v.vx) * (1 - Math.exp(-dt * 18));   // dịch chuyển tức thời (hồi sinh, đổi màn) không tính là chạy
      const aim = Math.abs(v.vx) > 30 ? Math.sign(v.vx) : 0;   // đứng yên → nhìn thẳng (không giữ hướng cũ)
      const g = !!p.grounded || (p === tiger && riding), fx = p.x + p.w / 2, fy = p.y + p.h, o2 = p === bear ? tiger : bear, dx2 = o2.x + o2.w / 2 - fx;
      const mv = o2.motion && o2.motion.v5, near = !aim && !(mv && Math.abs(mv.vx) > 30) && g && !!o2.grounded && !riding && !p.dead && !o2.dead && Math.abs(dx2) < 190 && Math.abs(o2.y + o2.h - fy) < 70;   // cả hai đứng yên gần nhau 1 s → quay sang nhìn bạn; một bạn đi là thôi ngay
      v.near = near ? (v.near || 0) + dt : 0;
      const far = Math.abs(dx2) > 450 || Math.abs(o2.y + o2.h - fy) > 220;
      if (far) v.farT = (v.farT || 0) + dt;   // gặp lại: tách xa > 3 s rồi lại gần → cười tít mắt 1,4 s
      else if (Math.abs(dx2) < 190) { if (v.farT > 3 && !p.dead && !o2.dead) v.joy = 1.4; v.farT = 0; }
      v.joy = Math.max(0, (v.joy || 0) - dt);
      // Cảm xúc (P0.2): cười 1 s khi vừa cõng nhau (nghỉ 6 s để nhảy lên xuống liên tục không cười mãi) / khi bạn vừa hồi sinh; lo khi bạn vừa ngã, hoặc đứng yên lúc bạn ở xa > 3 s (2,5 s rồi nghỉ 15 s)
      v.rideCd = Math.max(0, (v.rideCd || 0) - dt); v.farCd = Math.max(0, (v.farCd || 0) - dt); v.worry = Math.max(0, (v.worry || 0) - dt);
      if (riding && !v.ride && !v.rideCd) { v.joy = Math.max(v.joy, 1); v.rideCd = 6; }
      if (!p.dead && o2.dead) v.worry = Math.max(v.worry, .3);
      else if (!p.dead && !aim && g && far && v.farT > 3 && !v.farCd) { v.worry = 2.5; v.farCd = 15; }
      if ((v.dead && !p.dead) || (v.mate && !o2.dead)) { v.joy = Math.max(v.joy, 1); v.worry = 0; }
      v.mate = !!o2.dead;
      if (aim || !g || p.dead || p.slam || p.dash > 0 || p.on >= 0) still = false;   // p.on >= 0: đang đứng trên bè / bệ / bập bênh
      const look = aim || (v.worry > 0 ? .85 * Math.sign(dx2) : v.near > 1 ? .75 * Math.sign(dx2) : 0);
      v.gaze += (look - v.gaze) * (1 - Math.exp(-dt * (aim ? 16 : 9))); if (!look && Math.abs(v.gaze) < .02) v.gaze = 0;
      let push = 0;   // đẩy hộp: đang đi về phía hộp, hộp sát người và đang chạy cùng chiều
      if (g && aim) for (let i = 0; i < bx.length; i++) {
        const q = bx[i], d = bmv[i]; if (Math.sign(d) !== aim || Math.abs(d) > 20) continue;
        const gap = aim > 0 ? q.x - (p.x + p.w) : p.x - (q.x + q.w);
        if (gap > -3 && gap < 6 && q.y < fy - 4 && q.y + q.h > p.y + p.h * .3) { push = aim; break; }
      }
      v.push = (v.push || 0) + (push - (v.push || 0)) * (1 - Math.exp(-dt * 10));
      if (aim && g) v.run += dt * 11;
      if (v.dead && !p.dead) { v.spawn = .65; emit('spark', fx, fy - p.h * .45, 12, { spread: PI2, v: 85, life: .7, r: 2.4, col: '#fff2b0' }); }
      if (!v.dead && p.dead) emit('dust', fx, fy - p.h * .4, 10, { spread: PI2, v: 70, life: .55, r: 6, col: '#fff7ea' });
      const back = v.dead;   // vừa hồi sinh: đặt xuống đất, không phải tiếp đất
      v.dead = !!p.dead; v.spawn = Math.max(0, v.spawn - dt);
      if (g && !v.wasG && !p.dead) {   // tiếp đất: nén rồi đàn hồi; Gấu dậm: nén mạnh + bụi
        v.landT = 0; v.landA = v.slam ? .24 : Math.min(.16, .06 + Math.max(0, v.vy) / 4500);
        if (v.slam && motionOn()) shakeT = .22;
        const kind = (envOf() || {}).kind, snowy = kind === 'snow', up = { a: -Math.PI / 2, spread: Math.PI * .9 }, seat = p === tiger && riding;   // World 3: bụi tuyết trắng + bông tuyết bắn lên
        if (v.slam) { emit('dust', fx, fy, 16, { ...up, v: 130, g: 70, life: .45, r: 5, dx: p.w * .9, col: snowy ? '#ffffff' : '#f6ead2' }); if (snowy) emit('spark', fx, fy - 2, 12, { ...up, v: 170, g: 320, life: .55, r: 1.6, dx: p.w * .6, col: '#ffffff' }); }
        else if (!seat && !back && v.vy > 120 && step < 40 && motionOn()) {   // tiếp đất thường: 3–6 hạt theo tốc độ rơi; bước thềm thấp, hồi sinh, snapshot kéo lại vị trí: không có
          const hit = Math.min(1, (v.vy - 120) / 500), wet = L.world === 4 ? (mudAt(p) ? 'mud' : p.on >= 0 || watersList().some((q) => fx > q.x && fx < q.x + q.w) ? 'water' : 'damp') : 0;
          const [dust, bit] = wet ? { mud: ['#9b7a58', '#6f5238'], water: ['#e6f7f8', '#a5dfec'], damp: ['#d9cbb0', '#8a7355'] }[wet] : snowy ? ['#ffffff', '#ffffff'] : kind === 'cave' ? ['#d8cfc4', '#948b82'] : ['#f6ead2', '#86b357'];
          emit('dust', fx, fy, hit > .5 ? 3 : 2, { ...up, v: 50, g: 70, life: .3, r: 3.2, dx: p.w * .9, col: dust });
          emit('bit', fx, fy - 2, hit > .5 ? 3 : 1, { ...up, v: 70 + 50 * hit, g: 320, life: .3, r: 2.4, dx: p.w * .7, col: bit });
        }
      }
      if (p === bear && riding && !v.ride) { v.landT = 0; v.landA = .11; }   // Hổ đáp lên đầu: Gấu lún nhẹ (chỉ hình)
      v.ride = riding; v.wasG = g; v.vy = p.vy || 0; v.landT += dt;
      v.slam = p === bear && !!p.slam;
      v.fallT = !g && v.vy > 140 ? v.fallT + dt : 0;
      if ((p.aj | 0) > v.aj) emit('spark', fx, fy, 10, { a: Math.PI / 2, spread: Math.PI * 1.3, v: 110, life: .45, r: 2.2, col: '#fff3b0' });   // nhảy kép
      v.aj = p.aj | 0;
      const dash = p === tiger && p.dash > 0;
      if (dash && !v.dash) emit('dust', fx, fy - 6, 6, { a: v.vx < 0 ? 0 : Math.PI, spread: .9, v: 90, life: .35, r: 3.5, col: '#fff7ea' });
      v.dash = dash;
      if (g && !riding && !p.dead && step < 40 && Math.abs(fy - ground) < 3 && (envOf() || {}).kind === 'snow') {   // dấu chân trên tuyết (chỉ nền đất chính)
        v.stepD = (v.stepD || 0) + step;
        if (v.stepD > (p === bear ? 34 : 26)) { v.stepD = 0; v.foot = !v.foot; prints.push({ x: fx + (v.foot ? 1 : -1) * p.w * .12, y: v.foot ? 2.5 : 5, w: p === bear ? 7.5 : 5.5, t: now() }); if (prints.length > 48) prints.shift(); }
      }
    }
    idleT = still ? idleT + dt : 0;
    if (printL !== L) { printL = L; prints.length = 0; }
    // Đứng sát nhau 1,5 s: một trái tim. Khe giữa hai HÌNH VẼ ≤ 15 px (hình rộng hơn hitbox 27 px cộng hai bên). Sau đó phải tách ra rồi lại gần, và cách ít nhất 12 s.
    // hugArm: 0 vừa hiện tim, chờ tách ra · 1 vừa vào màn (hai bạn xuất phát sẵn cạnh nhau), chờ ai đó cử động · 2 sẵn sàng
    const bn = bear.motion && bear.motion.v5, tn = tiger.motion && tiger.motion.v5, gap = Math.max(tiger.x - bear.x - bear.w, bear.x - tiger.x - tiger.w);
    if (gap > 90 || (hugArm === 1 && bn && tn && Math.abs(bn.vx) + Math.abs(tn.vx) > 30)) hugArm = 2;
    hugCd = Math.max(0, hugCd - dt); hugT = bn && tn && bn.near > 0 && tn.near > 0 && gap <= 42 && Math.abs(bear.y + bear.h - tiger.y - tiger.h) < 12 && !(bear.on >= 0 || tiger.on >= 0) ? hugT + dt : 0;
    if (hugT > 1.5 && !hugCd && hugArm === 2 && idleT < 20) { hugArm = 0; hugCd = 12; duoHeart = { x: (bear.x + bear.w / 2 + tiger.x + tiger.w / 2) / 2, y: Math.min(bear.y, tiger.y) - 16, t: 0 }; }
    if (duoHeart && ((duoHeart.t += dt) > HEART_T || riding || bear.dead || tiger.dead || won)) duoHeart = null;
    const got = ledger && ledger.got ? Object.keys(ledger.got) : [];
    if (fxL !== L) { fxL = L; fxGot = new Set(got); fxGotN = got.length; fxCp = cpHit.slice(); return; }   // đổi màn / vào màn: không bắn hạt cho đồ đã có
    if (got.length !== fxGotN) {
      if (got.length > fxGotN) for (const id of got) if (!fxGot.has(id)) { const it = (L.items || []).find((q) => String(q.id) === id); if (!it) continue; emit('spark', it.x, it.y, 20, { spread: PI2, v: 150, life: .75, r: 3.4, col: '#fff2b0' });
        if (L.world === 2 && itemScore(it) >= 500) for (const [col, v] of [['#ffd45e', 330], ['#7fe0ff', 260], ['#ff9ab0', 200]]) emit('spark', it.x, it.y - 20, 26, { a: -Math.PI / 2, spread: 2.2, v, life: 1.6, r: 4.6, col }); }   // kho báu lớn W2-05: pháo hoa pha lê
      fxGot = new Set(got); fxGotN = got.length;
    }
    for (let i = 0; i < cpHit.length; i++) if (cpHit[i] && !fxCp[i]) { const x = cpList()[i]; emit('spark', x, ground - 70, 22, { spread: PI2, v: 120, life: .9, r: 2.8, col: '#ffe27a' }); }
    fxCp = cpHit.slice();
  };

  const camp = { on: false, t: 9 }, NAP_T = 20;

  // ---------- Character Polish V2 (docs/CHARACTER-POLISH-V2.md): chờ bạn ở đích, nhún khi đổi vai, cụng trần, nghỉ cạnh nhau. Chỉ đọc state, mỗi máy tự suy ra. ----------
  const WAVE_AT = 3, WAVE_T = 1.5, WAVE_GAP = 11.5, PICK_T = .22, BUMP_T = .2;
  const ramp = (t, d) => { const k = Math.max(0, Math.min(1, t / d)); return k * k * (3 - 2 * k); };
  const waveOf = (w) => { const t = w < WAVE_AT ? 9 : (w - WAVE_AT) % WAVE_GAP; return t < WAVE_T ? t / WAVE_T : -1; };   // tiến độ cú vẫy 0–1; -1: không vẫy
  function risky(p) {   // vật nguy hiểm của engine đang ở sát bên (nới khung 40 px): không ngồi nghỉ
    const q = { ...p, x: p.x - 40, y: p.y - 40, w: p.w + 80, h: p.h + 40 };
    return !!obHazard(q) || spikesList().some((s) => q.x + q.w > s.x && q.x < s.x + s.w && p.y + p.h > ground - 12);
  }
  let pickR = null, pickL = null;
  const feelUpdate = updateMotion;
  updateMotion = function (dt) {
    feelUpdate(dt);
    const swapped = pickR && markerRole && markerRole !== pickR && pickL === L; pickR = markerRole; pickL = L;
    let hold = miniOn(); if (hold) { hugT = 0; duoHeart = null; }   // mini game: không tim, không nghỉ
    const open = !won && !hold && unlocked() && cpHit.every(Boolean);
    for (const p of [bear, tiger]) {
      const v = p.motion && p.motion.v5; if (!v) continue;
      const o2 = p === bear ? tiger : bear, air = !p.grounded && !p.dead;
      v.pick = swapped && p === (markerRole === 'bear' ? bear : tiger) ? PICK_T : Math.max(0, (v.pick || 0) - dt);   // đặt lại, không cộng dồn
      // Cụng trần: đang bay lên mà engine dừng ngay (đỉnh cú nhảy thì vận tốc giảm dần) VÀ đầu đang chạm đáy một vật rắn. Cõng nhau: Hổ là người cụng.
      v.bump = Math.max(0, (v.bump || 0) - dt);
      const top = p === bear && riding ? tiger : p;
      if (air && !(p === tiger && riding) && v.up < -60 && p.vy >= 0 && !(p.dash > 0) && !p.slam && [...solids(), ...boxAll()].some((q) => Math.abs(top.y - q.y - q.h) < 3 && top.x + top.w > q.x && top.x < q.x + q.w)) {
        const tv = top.motion && top.motion.v5; if (tv) tv.bump = BUMP_T; if (motionOn()) emit('spark', top.x + top.w / 2, top.y, 2, { a: 0, spread: PI2, v: 60, life: .25, r: 1.5, dx: 16, col: '#fff2b0' });
      }
      v.up = air ? p.vy : 0;
      // Chờ ở đích: mình đứng yên trong vùng đích, đủ điều kiện về đích, chỉ còn thiếu bạn
      v.wait = open && p.grounded && !riding && !o2.dead && Math.abs(v.vx) < 30 && inZone(p, goalX(), 120) && !inZone(o2, goalX(), 120) ? (v.wait || 0) + dt : 0;
      if (v.wait) { v.worry = 0; hold = true; if (v.wait > 1.5) { const d = .8 * Math.sign(o2.x + o2.w / 2 - p.x - p.w / 2); v.gaze += (d - v.gaze) * (1 - Math.exp(-dt * 9)); } }   // đang chờ thì không lo vì bạn ở xa
    }
    if (hold || (idleT > 3 && !riding && (risky(bear) || risky(tiger)))) idleT = 0;
  };

  function pose(p, isBear) {
    const m = p.motion || {}, v = m.v5, T = !isBear;
    const o = { t: v ? v.t : now() + (T ? .6 : 0), gaze: 0, sy: 1, sx: 1, lift: 0, lean: 0, eyes: 'open', mouth: 'smile', sleep: false, sweat: false, alpha: 1, pop: 1 };
    const t = o.t, win = () => {   // ăn mừng: nhìn thẳng, mắt cười, nhún nhảy
      const ph = t * 6 + (T ? 1 : 0), q = Math.max(0, S(ph));
      o.lift = 8 * q; o.sy += q * .05 - .087 * Math.max(0, 1 - q * 6) * Math.max(0, -C(ph)); o.eyes = 'happy'; o.mouth = 'open';
    };
    o.sy += .012 * S(t * 2.5);
    if (camp.on) {   // khu nghỉ: ăn mừng 2,6 s rồi ngủ gật, mặt hướng về phía bạn (khu nghỉ đặt Gấu bên trái, Hổ bên phải)
      if (camp.t < 2.6) win(); else { o.sy += .013 * S(t * 2.5) - .14; o.eyes = 'shut'; o.mouth = 'none'; o.sleep = true; o.gaze = p.face || 0; }
      return o;
    }
    if (!v) { if (won && L !== HERO_L) win(); return o; }   // bản sao lúc thắng (sitPose) / menu / avatar
    const g = !!p.grounded || (T && riding), moving = Math.abs(v.vx) > 30 && g;
    o.gaze = v.gaze;
    if (moving && !(T && riding)) { const s = S(v.run * .83), hop = Math.max(0, s); o.lift = hop * (T ? 5 : 4); o.sy += .052 * hop - .055 * Math.max(0, -s); }
    if (!g) {
      if (v.vy < 0) o.sy += Math.min(.11, -v.vy / 4200);   // nhảy: kéo dài nhẹ
      else { o.sy += Math.min(.05, v.vy / 9000); if (v.fallT > .14) { o.eyes = 'wow'; o.mouth = 'o'; } }   // rơi: hơi bất ngờ
    }
    if (v.landT < .5) o.sy -= v.landA * Math.exp(-v.landT * 9) * C(v.landT * 22);   // nén khi tiếp đất rồi đàn hồi
    if (isBear && riding) { o.sy -= .045; o.sweat = moving; }   // cõng: chịu lực
    if (Math.abs(v.push || 0) > .05) { const k = Math.abs(v.push); o.lean = v.push * .13; o.sx *= 1 - .05 * k; o.lift *= 1 - k; o.sweat = o.sweat || k > .5; }   // đẩy hộp: nghiêng người về phía hộp
    if (isBear && p.slam) { o.sy += .12; o.sx = .92; }
    if (T && p.dash > 0) { o.sx = 1.22; o.sy = .9; o.lift = 0; }
    if (v.spawn > 0) { const e = 1 - v.spawn / .65, s = 1.70158; o.alpha = Math.min(1, e * 2.2); o.pop = 1 + (s + 1) * Math.pow(e - 1, 3) + s * Math.pow(e - 1, 2); }
    if (v.joy > 0 && o.eyes === 'open') { o.eyes = 'happy'; o.mouth = 'open'; }
    if (v.bump > 0 && !p.slam && !(p.dash > 0)) { o.eyes = 'shut'; o.sy -= .07 * S(Math.PI * v.bump / BUMP_T); }   // cụng trần
    if (o.eyes === 'open' && v.worry > 0 && g && !p.slam && !(p.dash > 0)) { o.eyes = 'worry'; o.mouth = 'sad'; }
    const calm = o.eyes === 'open' && g && !moving && !riding && v.landT > .5 && !v.spawn && !v.worry, live = motionOn();
    if (calm && v.wait > 1.5) {   // chờ bạn ở đích: cười, rồi vẫy 3 nhịp kèm nhún nhẹ
      const k = waveOf(v.wait), up = k < 0 ? 0 : ramp(Math.min(k, 1 - k), .15);
      if (v.wait < WAVE_AT || up) o.eyes = 'happy';
      if (up) { o.wave = { k: up, a: live ? .45 * S(k * PI2 * 3) : 0 }; if (live) o.sy += .02 * S(k * PI2 * 3) * up; }
    } else if (calm && v.pick > 0 && live) o.sy -= .045 * S(Math.PI * v.pick / PICK_T);   // vừa được chọn: nhún một nhịp
    else if (calm && idleT > 3 && L !== HERO_L) {   // nghỉ: 3 s nhìn quanh → 8 s nghiêng người → 15 s ngồi cạnh nhau → 20 s ngủ gật
      const duo = v.near > 0, d = duo ? Math.sign(v.gaze) : S((idleT - 8) * .9 + (T ? 2 : 0));
      if (live && !duo && idleT < 8) o.gaze += .55 * S((idleT - 3) * PI2 / 5);
      if (live) o.lean += .05 * d * ramp(idleT - 8, 1);
      if (duo) { o.sit = ramp(idleT - 15, .8); o.sy -= .1 * o.sit; }
    }
    if (o.eyes === 'open' && idleT > NAP_T && L !== HERO_L) { o.eyes = 'shut'; o.mouth = 'none'; o.sleep = true; o.sy -= (o.sit ? .03 : .13) * Math.min(1, (idleT - NAP_T) * 2); }
    if (o.eyes === 'open' && t % 3.6 > 3.46) o.eyes = 'blink';
    o.sy = Math.max(.7, Math.min(1.25, o.sy));
    return o;
  }

  // ---------- CharacterRenderer: Pure Mochi V5 (mockup pet(), pure = plush = true) ----------
  const INK = '#3d241e', BODY = 'M0 -81 C26 -81 39 -65 43 -45 C49 -18 40 -1 14 0 L-14 0 C-40 -1 -49 -18 -43 -45 C-39 -65 -26 -81 0 -81Z';
  function pet(T, o) {
    const t = o.t, u = t * 2.5, dark = T ? '#71351e' : '#784325', gz = o.gaze, paw = T ? '#f7a243' : '#ac6b48';
    // đuôi luôn ở phía sau hướng nhìn: chạy phải thì vòng qua sau lưng sang trái (scale đi qua 0 nên lướt sau thân), chạy thì vẫy nhanh hơn
    const ts = 1 - 2 * Math.max(gz, 0);
    if (T) { c.save(); c.translate(32 * ts, -15); c.scale(ts, 1); c.rotate(.23 * S(t * 4) + .14 * Math.abs(gz) * S(t * 13) + (o.sleep ? .46 : 0)); strokeP('M0 0Q34 7 29 -23', '#f49a33', 12); strokeP('M29 -23L29 -19', dark, 12); strokeP('M26 -6L24 -4', dark, 6); c.restore(); }
    for (const k of [-1, 1]) { c.save(); c.translate(28 * k, -76); c.rotate(k * .33 + .045 * S(u)); oval(0, 0, 11, 12, paw); oval(0, 1, 7, 7.5, T ? '#fff0bc' : '#83452f'); oval(0, 2, 4.7, 4, '#ffb19788'); c.restore(); }
    if (o.wave) { const k = gz < 0 ? -1 : 1; c.save(); c.translate(40 * k, -36); c.rotate(k * (.62 + o.wave.a)); oval(0, -17 * o.wave.k, 9.5, 14, paw); oval(0, -22 * o.wave.k, 5, 4.6, '#ffb197'); c.restore(); }   // vẫy: chân trước ló ra cạnh thân, phía đang nhìn (đuôi ở phía kia)
    c.fillStyle = T ? lg('coatT', -82, -2, ['#ffdc81', '#f39837']) : lg('coatB', -82, -2, ['#d9a372', '#a96443']); c.fill(P(BODY));
    oval(-16, -73, 7, 2.4, '#fff7d846', -.33);
    if (T) { for (const k of [-1, 1]) { strokeP('M' + (k * 11) + ' -77l' + (-k * 2) + ' 10', dark, 5); for (let j = 0; j < 2; j++) strokeP('M' + k * (39 + j * 2) + ' ' + (-51 + j * 10) + 'l' + (-k * 7) + ' 2', dark, 4.6); } strokeP('M0 -78v14', dark, 5); }
    oval(0, -19, 23, 16, lg('belly', -36, -4, ['#fff5d9', '#ffdfaa']));
    if (o.sit) for (const k of [-1, 1]) oval(k * 15, -2.5, 9 * o.sit, 5 * o.sit, paw);   // ngồi: hai bàn chân duỗi ra trước
    c.save(); c.translate(gz * 5, 0);   // mắt + mũi + mõm nhìn theo hướng chạy; thân không xoay
    oval(0, -35, 12, 9, '#fff0d1');
    for (const k of [-1, 1]) {
      oval(k * 22, -35, 6.8, 3.8, '#ff827aa6'); oval(k * 23, -36, 1.6, .8, '#ffdfc8aa');
      const X = k * 15 + gz * 2, Y = -44;
      if (o.eyes === 'shut' || o.eyes === 'blink') strokeP('M' + (X - 4) + ' -44q4 4 8 0', INK, 2.25);
      else if (o.eyes === 'happy') strokeP('M' + (X - 4) + ' -44q4 -6 8 0', INK, 2.25);
      else if (o.eyes === 'worry') { oval(X, Y + .6, 3.9, 4.6, INK); oval(X - 1.1, Y - 1.1, 1.5, 1.5, '#fff9ed'); oval(X + 1.3, Y + 2, .7, .7, '#ebae83'); strokeP('M' + (X - k * 4.2) + ' -54.5L' + (X + k * 4) + ' -51.5', INK, 2); }   // mày nhíu, đầu trong nhếch lên
      else if (o.eyes === 'wow') { oval(X, Y, 4.3, 5.3, INK); oval(X - 1.2, Y - 1.8, 1.6, 1.6, '#fff9ed'); }
      else { oval(X, Y, 3.7, 4.45, INK); oval(X - 1, Y - 1.45, 1.3, 1.35, '#fff9ed'); oval(X + 1.3, Y + 1.4, .6, .6, '#ebae83'); }
    }
    oval(0, -38, 3.8, 2.65, INK); oval(-1, -39, 1, .5, '#ffdfca88');
    if (o.mouth === 'open') oval(0, -32, 3.4, 3.2, '#b34e48');
    else if (o.mouth === 'sad') strokeP('M-4 -30.5q4 -4.2 8 0', INK, 1.6);
    else if (o.mouth === 'o') oval(0, -31.5, 2.3, 2.8, '#b34e48');
    else if (o.mouth === 'smile') strokeP('M-4 -33q2 3 4 0q2 3 4 0', INK, 1.35);
    c.restore();
    if (o.sweat) { const k = t % 1.4; if (k < .9) { c.save(); c.globalAlpha *= 1 - k / .9; oval(41, -66 + k * 12, 2.6, 3.6, '#bfe6ff'); c.restore(); } }
  }
  const wideOf = (p) => p.w + (p.w < 50 ? 17 : 37);   // Gấu 62 → 99, Hổ 40 → 57 (mockup "Độ tròn" 100 %); hitbox không đổi
  // Thân vẽ rộng hơn hitbox (mockup duyệt): sát tường / bục / hộp thì co mềm phía đó để hình không lấn vào vật rắn. Chỉ là hình.
  function squeeze(p, bottom) {
    const hw = wideOf(p) * .5, half = p.w / 2, top = bottom - p.h * .9; let roomL = hw - half, roomR = roomL;
    const solids = [...(L.plat || []), ...(L.walls || []).filter((q) => !q.on || cond(q.on)), ...(L.bridges || []).filter((q, i) => br[i] && br[i].on), ...(typeof boxAll === 'function' ? boxAll() : [])];
    for (const q of solids) {
      if (q.y >= bottom - .5 || q.y + q.h <= top) continue;
      const gl = p.x - (q.x + q.w), gr = q.x - (p.x + p.w);
      if (gl >= -1 && gl < roomL) roomL = Math.max(0, gl); if (gr >= -1 && gr < roomR) roomR = Math.max(0, gr);
    }
    const l = -Math.min(hw, half + roomL), r = Math.min(hw, half + roomR);
    return [(l + r) / 2, (r - l) / (2 * hw)];
  }
  function posed(p, T, o, k) { c.save(); c.translate(0, -o.lift); if (o.lean) c.rotate(o.lean); c.scale(wideOf(p) / 90 * (2 - o.sy) * o.sx * k, p.h / 88 * o.sy); pet(T, o); c.restore(); }   // gốc toạ độ = giữa hai chân
  animal = function (p, isBear) {
    if (heroFx === 2) return;
    const T = !isBear, o = pose(p, isBear), m = p.motion || {};
    let bottom = p.y + p.h - (m.v5 ? 0 : (m.lift || 0));
    if (T && riding && m.v5 && !won) { const d = bear.motion && bear.motion.v5d; if (d) bottom = bear.y + bear.h - d.lift - bear.h * d.sy * .92; }   // ngồi trên đỉnh đầu Gấu (chỉ hình)
    const [shift, k] = m.v5 && !won && !camp.on && L ? squeeze(p, bottom) : [0, 1];
    c.save(); c.translate(p.x + p.w / 2 + shift, bottom);
    if (o.alpha < 1) c.globalAlpha *= o.alpha;
    if (o.pop !== 1) c.scale(o.pop, o.pop);
    posed(p, T, o, k);
    if (o.sleep) { const k = (o.t * .6 + (T ? .5 : 0)) % 1; c.globalAlpha *= Math.sin(k * Math.PI); text(k < .5 ? 'z' : 'Z', (T ? -1 : 1) * 14 + k * 10, -p.h - 4 - k * 16, 9 + k * 5, '#fffdf2', 'center'); }
    c.restore();
    if (m.v5) m.v5d = { sy: o.sy, lift: o.lift };
  };
  charShadow = function (p, y, k = 1) { if (heroFx === 2) return; const d = p.motion && p.motion.v5d, l = d ? d.lift : 0; c.save(); c.globalAlpha *= k; oval(p.x + p.w / 2, y, (wideOf(p) * .5 - l * .1) * (.5 + .5 * k), 3.4 * (.6 + .4 * k), '#2d412833'); c.restore(); };
  rideHeart = function () { if (heroFx !== 2) heart(bear.x + bear.w / 2 + 24, bear.y + bear.h - 129 - 5 * S(now() * 3), .7); };
  drawFx = function () {
    if (!tiger.dead && tiger.dash > 0) {   // Dash: kéo ngang + vệt mờ
      const d = Math.sign((tiger.motion.v5 || {}).vx || 0) || tiger.face || 1;
      c.save(); for (let i = 3; i >= 1; i--) { c.globalAlpha = .3 - .08 * i; animal({ ...tiger, x: tiger.x - d * i * 13 }, false); } c.restore();
      c.save(); c.globalAlpha = .6; for (const [dy, len] of [[-12, 26], [-24, 18], [-34, 22]]) line(tiger.x + tiger.w / 2 - d * 30, tiger.y + tiger.h + dy, tiger.x + tiger.w / 2 - d * (30 + len), tiger.y + tiger.h + dy, '#fff7e6', 2.4); c.restore();
    }
    if (!bear.dead && bear.slam) { c.save(); c.globalAlpha = .6; for (const dx of [-16, 0, 16]) line(bear.x + bear.w / 2 + dx, bear.y - 34 + Math.abs(dx) * .6, bear.x + bear.w / 2 + dx, bear.y - 8, '#fff3dc', 3); c.restore(); }
    if (slamAt && slamAt.t > 0) { const e = .5 - slamAt.t; c.save(); c.globalAlpha = Math.min(1, slamAt.t * 2.4); c.strokeStyle = '#ffe2a8'; c.lineWidth = 3.5; c.beginPath(); c.ellipse(slamAt.x, slamAt.y, 20 + e * 150, 4 + e * 16, 0, 0, PI2); c.stroke(); c.restore(); }
    for (const p of [bear, tiger]) { const m = p.motion; if (m && m.puff > 0 && !p.dead) { const e = 1 - m.puff / .35; c.save(); c.globalAlpha = (1 - e) * .6; c.strokeStyle = '#fffbe8'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(m.px, m.py, 8 + e * 22, 3 + e * 6, 0, 0, PI2); c.stroke(); c.restore(); } }
    particles();
    if (duoHeart) {   // tim giữa hai bạn: phóng nhẹ, bay lên 26 px, mờ dần
      const k = duoHeart.t / HEART_T, live = motionOn(), pop = live ? ramp(k, .15) * (1 + .18 * S(Math.PI * Math.min(1, k / .3))) : 1;
      c.save(); c.globalAlpha = Math.min(1, (1 - k) * 3); heart(duoHeart.x, duoHeart.y - (live ? 26 * (1 - (1 - k) * (1 - k)) : 0), .75 * pop, '#ff9fb0'); c.restore();
    }
  };
  const baseCamp = drawCampScene;
  drawCampScene = function (ctx, opts) {
    camp.on = true; camp.t = campAt ? (performance.now() - campAt) / 1000 : 9;
    try { const E = campEnv(opts.n); return E ? campV5(ctx, opts, E) : baseCamp(ctx, opts); } finally { camp.on = false; }
  };

  // ---------- ThemeConfig: World 1 (W1-01…W1-05). Màn khác: nhân vật V5, môi trường cũ ----------
  // Atlas-V5 vẽ cả 5 màn World 1 cùng một bố cục rừng, chỉ đổi 5 màu: trời trên, trời dưới, tán lá, nước, nước sâu
  const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => '#' + hx(a).map((v, i) => Math.round(v + (hx(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
  const GROUND = { base: '#433b39', soil: '#885838', grass: '#64904e', lip: '#c8db73', dark: '#6e4529' };
  const GEO = {
    // số đo từ SVG nền W1-01 của Atlas-V5 (đơn vị mockup 1000 × 500, mặt đất y = 351); W1-02…05 dùng chung
    far: { trunks: [[748, 203, 19], [260, 261, 6], [-38, 222, 12], [556, 210, 6], [27, 222, 15], [882, 237, 15], [87, 288, 17], [213, 239, 8], [368, 267, 10], [799, 185, 14], [681, 222, 9], [808, 296, 11]],
      blobs: [[780, 174, 59, 48], [797, 220, 93, 41], [795, 214, 80, 38], [802, 186, 61, 36], [697, 201, 77, 54], [203, 153, 73, 49], [210, 156, 70, 42], [237, 181, 73, 46], [318, 144, 46, 49], [188, 122, 89, 44], [-28, 181, 89, 42], [-97, 174, 79, 39], [-52, 168, 94, 49], [1, 161, 48, 42], [17, 212, 49, 41], [621, 204, 95, 49], [533, 232, 80, 41], [594, 173, 81, 44], [562, 235, 58, 41], [528, 186, 95, 37], [18, 210, 47, 34], [-15, 169, 45, 34], [90, 200, 96, 54], [86, 185, 76, 39], [7, 203, 80, 40], [898, 145, 63, 51], [836, 197, 80, 52], [892, 159, 58, 32], [876, 149, 88, 39], [902, 156, 64, 45], [49, 112, 45, 50], [148, 93, 44, 35], [60, 157, 50, 44], [35, 131, 96, 35], [21, 86, 55, 37], [153, 135, 77, 45], [163, 166, 47, 39], [156, 171, 65, 45], [184, 140, 75, 46], [148, 145, 87, 44], [413, 177, 53, 54], [345, 112, 93, 53], [333, 125, 64, 48], [357, 120, 81, 46], [337, 106, 73, 53], [854, 226, 84, 43], [823, 219, 52, 49], [727, 245, 90, 34], [809, 192, 77, 40], [758, 217, 91, 47], [697, 166, 88, 41], [705, 203, 96, 52], [626, 150, 81, 38], [691, 170, 58, 39], [720, 198, 88, 53], [878, 129, 92, 53], [744, 97, 71, 34], [799, 96, 71, 48], [857, 147, 81, 32], [742, 139, 63, 41]] },
    mid: { trunks: [[916, 249, 17], [366, 144, 9], [530, 147, 5], [729, 180, 9], [225, 218, 6], [663, 240, 12], [-24, 243, 11], [16, 140, 13], [174, 179, 12], [611, 151, 10], [878, 213, 18], [553, 187, 19]],
      blobs: [[947, 147, 78, 52], [862, 139, 43, 44], [947, 163, 43, 38], [844, 123, 95, 53], [976, 135, 55, 35], [362, 251, 49, 47], [392, 238, 44, 40], [406, 242, 98, 40], [325, 294, 95, 52], [379, 242, 98, 36], [465, 230, 56, 53], [521, 296, 63, 43], [600, 230, 97, 55], [581, 283, 83, 45], [550, 293, 54, 38], [656, 209, 52, 40], [739, 235, 93, 43], [677, 235, 92, 51], [663, 197, 60, 37], [692, 229, 66, 44], [272, 184, 46, 41], [195, 220, 89, 34], [227, 205, 96, 42], [226, 207, 49, 35], [293, 215, 73, 42], [617, 195, 70, 33], [665, 174, 90, 53], [627, 153, 83, 50], [684, 143, 47, 34], [638, 160, 46, 44], [43, 195, 61, 46], [26, 156, 70, 34], [-5, 157, 59, 50], [-57, 184, 55, 43], [-70, 137, 95, 54], [56, 257, 50, 47], [42, 264, 56, 52], [-49, 259, 82, 36], [-33, 257, 72, 44], [33, 301, 95, 36], [136, 265, 68, 52], [207, 259, 74, 53], [181, 256, 74, 52], [150, 262, 82, 39], [101, 236, 88, 55], [545, 288, 52, 40], [575, 269, 80, 41], [656, 229, 94, 34], [668, 226, 47, 39], [569, 226, 62, 32], [844, 178, 98, 52], [920, 206, 75, 44], [938, 223, 45, 50], [826, 225, 91, 51], [822, 213, 91, 38], [584, 246, 97, 44], [628, 214, 97, 32], [478, 208, 62, 48], [623, 217, 64, 34], [604, 218, 95, 41]] },
    tree: { vines: [[253, 124], [241, 82], [128, 157], [110, 105], [191, 168], [216, 82], [63, 136]],
      canopy: [[193, -56], [231, -79], [324, -79], [394, -40], [190, -82], [293, 8], [177, 28], [4, -31], [221, -59], [-10, -45], [286, -76], [302, -30], [33, 79], [312, -26], [79, 28], [381, -2], [36, -47], [292, 9], [294, -25], [313, -83], [329, -43], [383, -96], [446, -41], [389, -54], [449, -109], [245, -54], [-1, 45], [207, 1], [367, -77], [213, -4], [384, -109], [2, -45], [228, -33], [441, -133], [463, -10], [321, 29], [272, -52], [97, -50]],
      every: 1180, first: -40 },
    bushes: [[968, 338], [823, 350], [323, 387], [248, 352], [772, 345], [298, 369], [47, 338], [615, 324], [403, 331], [719, 331], [135, 375], [306, 392], [426, 340], [605, 376], [363, 332], [254, 378], [647, 369], [652, 389], [59, 370], [418, 323], [427, 363], [451, 348], [380, 359], [975, 382], [93, 345], [815, 335], [283, 336], [704, 341], [814, 379], [950, 373], [189, 375], [442, 344], [348, 388], [145, 367], [652, 333], [494, 348], [301, 322], [850, 379], [633, 381], [7, 349]],
    flies: [[563, 305], [1000, 82], [791, 337], [584, 347], [268, 84], [466, 267], [738, 126], [413, 242], [507, 91], [21, 204], [757, 82], [260, 362], [719, 213], [702, 171], [780, 335], [528, 239], [395, 193], [213, 124], [579, 233], [824, 189], [600, 337], [697, 245], [166, 143], [338, 69]],
  };
  function forest(id, [top, bot, leaf, wmid, wdeep], o = {}) {
    return { id, kind: 'forest', ...GEO, leaf, ground: GROUND, lamp: 'wood', sun: o.sun === undefined ? [595, 115] : o.sun,
      pond: !!o.pond, rain: !!o.rain, camp: o.camp || 'tent', roof: o.roof, stone: o.stone,
      slab: ['#a56c45', '#6f4329'], cliff: ['#956240', '#5e3b29'], roofMass: ['#3a2e2a', '#5a3c2c'], vein: '#6e4a35', strata: '#4f3222', spot: '#a9785288', moss: '#4f7a40',
      sky: o.sky || [top, mix(top, bot, .5), bot], chasm: o.chasm || [mix(leaf, '#000000', .25), mix(leaf, '#000000', .65)],
      water: { top: o.wtop || mix(wmid, '#ffffff', .5), mid: wmid, deep: wdeep, bank: '#885838', lip: '#64904e', foam: '#e6fff4' } };
  }
  const ENV = {   // màu: trường colors của từng màn trong Atlas-V5
    'W1-01': forest('W1-01', ['#84caca', '#fff3ae', '#246056', '#4dbba3', '#135263'], { sky: ['#84caca', '#cfe9c2', '#fff3ae'], wtop: '#a8ead6', chasm: ['#2f4a45', '#132522'] }),
    'W1-02': forest('W1-02', ['#a3d981', '#ffefad', '#255846', '#63c5ad', '#1d655a']),
    'W1-03': forest('W1-03', ['#ffbe72', '#ffe8ba', '#814543', '#f28667', '#583c55']),
    'W1-04': forest('W1-04', ['#70b6cb', '#f0fcda', '#215673', '#57afa7', '#153f5e'], { sun: null }),   // sương sớm: mockup không có mặt trời
    'W1-05': forest('W1-05', ['#ad85b6', '#ffd49d', '#483958', '#c58584', '#3e3960']),
  };
  // World 2 · hang pha lê: Atlas-V5 vẽ trần nhũ đá + pha lê treo, cột đèn cam, măng đá mờ phía xa, nền đá tím viền cát.
  // Vị trí nhũ / măng / pha lê / đom đóm khác nhau từng màn: lấy nguyên từ SVG của mockup (đơn vị 1000 × 500).
  const CAVE_GEO = {
    'W2-01': { crystal: '#c58cff',   /* tím (mockup W2-02 có tông này): tách khỏi pha lê nhặt xanh ngọc */ tri: [[637,105],[759,131],[814,216],[965,255],[757,206],[944,175],[29,255],[476,238],[965,103],[664,53],[922,80],[115,135],[480,262],[252,137],[556,66],[587,103],[13,227],[221,144],[286,86],[938,262],[784,139],[163,235],[816,58],[142,198],[632,153]], ceil: [[-60,209],[-12,145],[36,123],[84,70],[132,75],[180,63],[228,61],[276,87],[324,40],[372,91],[420,56],[468,46],[516,76],[564,81],[612,77],[660,77],[708,78],[756,99],[804,60],[852,117],[900,178],[948,183],[996,275]], crys: [[-10,209],[86,123],[134,70],[230,63],[278,61],[422,91],[758,78]], flies: [[754,264],[183,132],[730,74],[670,239],[87,358],[683,83],[93,128],[518,369],[464,187],[399,301],[491,230],[110,336],[30,342],[742,261],[54,142],[967,284],[697,179],[767,124],[85,316],[840,173],[143,257],[362,185],[296,235],[952,243]] },
    'W2-02': { crystal: '#d496ff', tri: [[812,186],[841,60],[496,235],[267,49],[0,77],[678,190],[481,234],[752,135],[327,237],[22,109],[500,245],[202,226],[893,145],[932,177],[552,214],[96,89],[576,181],[716,246],[746,107],[678,245],[624,215],[90,256],[434,125],[95,132],[819,144]], ceil: [[-60,225],[-12,157],[36,134],[84,54],[132,84],[180,62],[228,84],[276,93],[324,83],[372,49],[420,52],[468,77],[516,86],[564,66],[612,64],[660,62],[708,40],[756,109],[804,85],[852,152],[900,170],[948,243],[996,252]], crys: [[38,157],[134,54],[278,84],[422,49],[518,77],[614,66],[710,62],[950,170]], flies: [[933,99],[280,65],[62,80],[491,298],[325,96],[11,205],[913,116],[393,237],[104,256],[145,140],[379,305],[761,272],[806,74],[968,337],[910,142],[106,293],[382,71],[914,130],[694,347],[491,200],[72,309],[123,269],[721,166],[813,343]] },
    'W2-03': { crystal: '#ffb864', tri: [[331,282],[154,141],[666,52],[74,250],[548,64],[374,189],[59,272],[519,94],[38,62],[444,147],[71,101],[92,181],[434,55],[846,184],[126,282],[228,201],[642,189],[970,55],[590,189],[406,52],[999,96],[47,182],[879,74],[296,147],[147,178]], ceil: [[-60,208],[-12,216],[36,110],[84,96],[132,108],[180,110],[228,64],[276,106],[324,78],[372,112],[420,84],[468,69],[516,69],[564,111],[612,105],[660,81],[708,74],[756,53],[804,59],[852,104],[900,186],[948,190],[996,272]], crys: [[38,216],[86,110],[518,69]], flies: [[14,101],[640,195],[441,148],[56,108],[681,260],[891,324],[686,209],[613,189],[709,215],[46,300],[189,145],[275,293],[3,199],[372,233],[995,345],[331,190],[35,223],[223,247],[187,65],[343,260],[85,308],[285,322],[671,167],[254,323]] },
    'W2-04': { crystal: '#acc8ef', tri: [[232,134],[985,136],[129,89],[721,51],[87,75],[253,247],[518,93],[410,204],[31,157],[499,156],[399,166],[586,89],[918,252],[412,62],[496,99],[777,45],[717,108],[532,144],[485,270],[933,137],[743,69],[678,106],[99,248],[64,138],[635,252]], ceil: [[-60,241],[-12,152],[36,127],[84,112],[132,112],[180,46],[228,100],[276,56],[324,112],[372,74],[420,92],[468,58],[516,106],[564,83],[612,102],[660,77],[708,83],[756,103],[804,102],[852,129],[900,134],[948,224],[996,263]], crys: [[134,112],[182,112],[278,100],[470,92],[662,102],[710,77],[854,102],[902,129],[998,224]], flies: [[753,73],[755,130],[589,219],[655,224],[11,87],[832,174],[336,227],[875,112],[424,185],[933,65],[890,114],[528,326],[207,311],[938,280],[927,122],[435,324],[151,103],[149,242],[958,370],[446,90],[259,274],[710,166],[28,210],[65,314]] },
    'W2-05': { crystal: '#ffe685', tri: [[474,196],[382,108],[141,87],[887,213],[6,126],[514,158],[919,194],[82,125],[567,279],[631,219],[41,226],[388,83],[720,282],[462,283],[742,148],[160,83],[243,53],[113,73],[518,263],[946,191],[64,238],[704,138],[808,231],[908,66],[941,114]], ceil: [[-60,219],[-12,198],[36,131],[84,99],[132,81],[180,63],[228,90],[276,86],[324,55],[372,68],[420,52],[468,53],[516,63],[564,39],[612,55],[660,102],[708,111],[756,106],[804,91],[852,135],[900,144],[948,203],[996,235]], crys: [[-10,219],[86,131],[518,53],[806,106],[902,135],[950,144]], flies: [[673,238],[290,131],[338,217],[405,83],[78,272],[841,190],[464,302],[987,86],[321,153],[859,138],[904,359],[728,167],[652,332],[946,362],[390,321],[155,259],[33,268],[143,211],[426,311],[766,157],[856,113],[524,320],[532,198],[259,256]] },
    'W3-02': { crystal: '#d496ff', tri: [[463,261],[573,259],[946,239],[476,155],[520,258],[601,88],[189,245],[524,161],[644,197],[812,87],[96,154],[310,76],[92,177],[829,267],[710,202],[42,192],[405,155],[669,229],[630,206],[161,199],[15,252],[541,56],[60,49],[194,265],[247,193]], ceil: [[-60,196],[-12,186],[36,172],[84,115],[132,75],[180,38],[228,96],[276,90],[324,70],[372,67],[420,41],[468,110],[516,89],[564,75],[612,46],[660,38],[708,64],[756,98],[804,88],[852,94],[900,167],[948,192],[996,271]], crys: [[86,172],[134,115],[710,38],[902,94]], flies: [[23,257],[648,276],[844,336],[630,146],[551,169],[884,338],[653,176],[542,175],[871,342],[626,365],[877,134],[238,242],[924,157],[323,226],[912,164],[223,164],[908,114],[137,187],[135,110],[265,263],[99,287],[852,280],[556,129],[205,271]] },
  };
  const CAVE_GROUND = { base: '#353348', soil: '#78637a', grass: '#78637a', lip: '#d9a984', dark: '#69576d' };
  function cave(id, [top, bot, rock, wmid, wdeep], o = {}) {
    const G = CAVE_GEO[id];
    return { id, kind: 'cave', ...G, leaf: rock, rock, ground: o.ground || CAVE_GROUND, lamp: o.lamp || 'crystal', camp: o.camp || 'pavilion', sun: null, sky: [top, bot],
      chasm: [mix(rock, '#000000', .1), mix(rock, '#000000', .55)],
      slab: ['#6f6080', '#41374f'], cliff: ['#5d4f6c', '#342c42'], roofMass: [mix(rock, '#000000', .15), '#2c2638'], vein: '#7b6b8e', strata: '#2a2337', spot: '#8a7a9c55', moss: '#69576d',
      water: { top: mix(wmid, '#ffffff', .45), mid: wmid, deep: wdeep, bank: '#78637a', lip: '#d9a984', foam: '#e6fff4' } };
  }
  Object.assign(ENV, {
    'W2-01': cave('W2-01', ['#183144', '#479b94', '#112039', '#2f8d99', '#102442']),
    'W2-02': cave('W2-02', ['#2e2150', '#946cab', '#231937', '#6453a1', '#272346']),
    'W2-03': cave('W2-03', ['#452a3a', '#c77c56', '#342036', '#956047', '#372538']),
    'W2-04': cave('W2-04', ['#172541', '#56627a', '#121b34', '#465e77', '#11243c']),
    'W2-05': cave('W2-05', ['#442d59', '#f7ac62', '#2c193d', '#dd8974', '#36203d']),
  });
  // World 3 · núi tuyết: sườn núi mờ có mũ tuyết, rừng thông phủ tuyết (cột 3 tầng), mặt trời nhạt; nền tuyết xanh có nhũ băng.
  // W3-02 là hang băng (mockup vẽ như hang World 2, pha lê tím, nền tuyết). Tuyết rơi vẫn là drawSnowfall cũ (drawScene gọi).
  const SNOW_GEO = {
    'W3-01': { sunAt: [680,112], mts: [[-70,226],[123,88],[316,189],[509,203],[702,227],[895,83],[1088,132]], trees: [[0,338],[39,345],[78,291],[117,261],[156,228],[195,353],[234,345],[273,303],[312,239],[351,283],[390,312],[429,231],[468,327],[507,255],[546,310],[585,317],[624,327],[663,292],[702,287],[741,336],[780,264],[819,297],[858,312],[897,254],[936,336],[975,281]], flies: [[834,178],[403,76],[454,299],[648,355],[728,317],[712,279],[305,352],[672,144],[461,150],[232,306],[511,358],[478,271],[309,347],[930,294],[612,76],[512,343],[376,302],[310,159],[240,179],[382,147],[543,78],[554,354],[818,81],[59,149]] },
    'W3-03': { sunAt: [680,112], mts: [[-70,201],[123,148],[316,215],[509,169],[702,116],[895,177],[1088,82]], trees: [[0,315],[39,343],[78,290],[117,337],[156,278],[195,220],[234,257],[273,332],[312,314],[351,261],[390,306],[429,273],[468,235],[507,271],[546,239],[585,351],[624,306],[663,323],[702,242],[741,224],[780,235],[819,350],[858,277],[897,243],[936,328],[975,333]], flies: [[717,232],[769,150],[843,193],[768,70],[292,286],[773,287],[211,151],[977,75],[953,246],[366,214],[96,315],[380,277],[364,231],[41,354],[309,340],[892,336],[636,349],[926,69],[305,351],[322,136],[959,94],[940,227],[244,344],[677,169]] },
    'W3-04': { sunAt: [680,112], mts: [[-70,146],[123,154],[316,127],[509,139],[702,117],[895,137],[1088,127]], trees: [[0,253],[39,238],[78,356],[117,274],[156,295],[195,227],[234,330],[273,252],[312,223],[351,290],[390,257],[429,241],[468,287],[507,335],[546,331],[585,255],[624,285],[663,311],[702,279],[741,344],[780,360],[819,329],[858,313],[897,330],[936,300],[975,250]], flies: [[639,170],[736,295],[693,233],[146,294],[643,154],[903,136],[859,188],[593,332],[960,357],[714,104],[515,284],[524,151],[409,276],[251,223],[293,296],[789,68],[109,291],[468,185],[730,159],[270,75],[737,302],[981,176],[573,206],[620,340]] },
    'W3-05': { sunAt: [680,112], mts: [[-70,107],[123,214],[316,143],[509,149],[702,145],[895,154],[1088,98]], trees: [[0,335],[39,297],[78,339],[117,321],[156,320],[195,250],[234,287],[273,277],[312,300],[351,311],[390,286],[429,312],[468,352],[507,258],[546,261],[585,290],[624,262],[663,222],[702,237],[741,251],[780,306],[819,227],[858,241],[897,290],[936,272],[975,317]], flies: [[323,210],[435,344],[351,65],[51,247],[39,337],[522,191],[29,345],[17,96],[337,103],[542,148],[779,236],[619,313],[390,260],[586,131],[338,268],[196,127],[134,340],[917,258],[409,165],[307,128],[893,247],[642,99],[608,223],[648,322]] },
  };
  const SNOW_GROUND = { base: '#4e89ac', soil: '#b6e4f5', grass: '#b6e4f5', lip: '#ffffff', dark: '#a2dbef' };
  const TENT_SNOW = ['#ffcf73', '#c9ecf7', '#523b45'];
  function snowy(id, [top, bot, rock, wmid, wdeep]) {
    return { id, kind: 'snow', ...SNOW_GEO[id], leaf: rock, rock, ground: SNOW_GROUND, lamp: 'snow', camp: 'tent', tent: TENT_SNOW, sun: null, sky: [top, bot],
      chasm: [mix(rock, '#000000', .05), mix(rock, '#000000', .5)],
      slab: ['#cfe0e8', '#7f9fb0'], cliff: ['#8fb0c4', '#557a93'], roofMass: ['#3c5a74', '#5a7c96'], vein: '#e8f6fc', strata: '#456a82', spot: '#ffffff40', moss: '#ffffff',
      stone: ['#6f8ea3', '#dff1f8', '#557489', '#ffffff'],
      water: { top: mix(wmid, '#ffffff', .4), mid: wmid, deep: wdeep, bank: '#4e89ac', lip: '#c0ffdd', foam: '#f4ffff' } };
  }
  Object.assign(ENV, {
    'W3-01': snowy('W3-01', ['#79c6ef', '#f5fafa', '#376582', '#76c1da', '#2a6291']),
    'W3-02': cave('W3-02', ['#233877', '#70e5ee', '#202e62', '#459dc3', '#193967'], { ground: SNOW_GROUND, lamp: 'snow', camp: 'tent' }),
    'W3-03': snowy('W3-03', ['#a99edf', '#ffe1da', '#45558b', '#b4e1ed', '#5b70ba']),
    'W3-04': snowy('W3-04', ['#526683', '#caddeb', '#233552', '#9ebacf', '#31496a']),
    'W3-05': { ...snowy('W3-05', ['#242954', '#dd93ad', '#262449', '#857fbb', '#262c56']), aurora: 17 },   // cực quang từ khu 18
  });
  Object.assign(ENV['W3-02'], { tent: TENT_SNOW, stone: ['#6f8ea3', '#dff1f8', '#557489', '#ffffff'] });
  // World 4 · đầm lầy: mockup dùng lại bố cục rừng World 1 (cây khung + rễ đước, dây leo), chỉ đổi màu; W4-04 có mưa và mặt nước dâng.
  // Đèn điểm hẹn = đèn hoa sen (mockup world 3), lửa trại có mái che lá xanh (mockup W4 end).
  const W4 = { lamp: 'lotus', camp: 'pavilion', roof: ['#6f9a46', '#5a8238'], stone: ['#7c8a7a', '#b9c7b3', '#5d6a5c', '#e1ead9'] };
  Object.assign(ENV, {
    'W4-01': Object.assign(forest('W4-01', ['#92d9be', '#fff2bc', '#245c50', '#50bca5', '#124855'], W4), { lamp: 'lotus' }),
    'W4-02': Object.assign(forest('W4-02', ['#819fac', '#ffd396', '#254656', '#68bfc2', '#194059'], W4), { lamp: 'lotus' }),
    'W4-03': Object.assign(forest('W4-03', ['#ff9a91', '#ffe1a9', '#653e61', '#8e8aca', '#343963'], W4), { lamp: 'lotus' }),
    'W4-04': Object.assign(forest('W4-04', ['#465876', '#9dc6ce', '#203c50', '#5893a3', '#142842'], { ...W4, sun: null, pond: true, rain: true }), { lamp: 'lotus' }),
    'W4-05': Object.assign(forest('W4-05', ['#302859', '#b07999', '#262344', '#605dac', '#171b42'], W4), { lamp: 'lotus', lanterns: 19 }),   // đêm hội hoa đăng từ khu 20
  });
  // Tutorial T01–T08: rừng World 1 lúc sáng sớm, mỗi màn trời ấm và lá đậm dần tới đúng màu W1-01 (nối liền sang World 1). Nhãn chữ vẫn giữ (màn dạy chơi).
  for (let i = 0; i < 8; i++) {
    const id = 'T0' + (i + 1), k = i / 8, m = (a, b) => mix(a, b, k);
    ENV[id] = forest(id, [m('#b4e2f2', '#84caca'), m('#fffbe6', '#fff3ae'), m('#4f9270', '#246056'), m('#6fcfc0', '#4dbba3'), m('#2f7f8c', '#135263')], { sun: [Math.round(740 - 145 * k), Math.round(150 - 35 * k)], stone: W4.stone });
  }
  const envOf = () => (L && ENV[L.id]) || null;

  // ---------- BackgroundRenderer: lớp tĩnh vẽ một lần vào canvas đệm, mỗi khung chỉ chép lại (parallax) ----------
  const caches = new Map(); let cacheEnv = null;
  const kNow = () => (heroFx === 2 ? 2 : Math.max(1, cv.width / 960));   // cảnh nền màn mở đầu chụp trước khi canvas game có cỡ thật: luôn đủ nét
  function cached(key, w, h, kMax, paint) {
    const k = Math.min(kMax, kNow()), id = key + '@' + k.toFixed(3);
    let e = caches.get(key); if (e && e.id === id) return e;
    const cvs = document.createElement('canvas'); cvs.width = Math.ceil(w * k); cvs.height = Math.ceil(h * k);
    const g = cvs.getContext('2d'), oc = c; c = g;
    try { g.scale(k, k); paint(w, h); } finally { c = oc; }
    caches.set(key, e = { id, cv: cvs, w, h }); return e;
  }
  function blitTiled(e, off, alpha = 1) {   // lớp lặp ngang (ô rộng e.w), off = độ trượt parallax theo px logic
    const kc = cv.width / 960, px = (v) => Math.round(v * kc) / kc; let x = -(((off % e.w) + e.w) % e.w);
    c.save(); c.globalAlpha = alpha; for (; x < 960; x += e.w) c.drawImage(e.cv, px(x), 0, px(x + e.w) - px(x), e.h); c.restore();   // mép hai ô trùng đúng điểm ảnh: không chồng (vệt đậm), không hở
  }
  const MK = (fn) => () => { c.save(); c.translate(0, 400 - 351 * .96); c.scale(.96, .96); fn(); c.restore(); };   // đơn vị mockup → logic game (mặt đất 351 → 400)
  function paintCanopy(set, LEAF) {   // thân cây + tán (vẽ đặc, độ trong suốt của cả lớp áp lúc chép → giống nhóm opacity của SVG)
    c.fillStyle = LEAF;
    for (const dx of [-1000, 0, 1000]) {   // lặp liền mạch ở mép ô
      for (const [x, h, w] of set.trunks) { c.lineCap = 'round'; c.strokeStyle = LEAF; c.lineWidth = w; c.beginPath(); c.moveTo(x + dx, 410); c.quadraticCurveTo(x + dx + 30, 320, x + dx, 410 - h); c.stroke(); }
      for (const [x, y, a, b] of set.blobs) { c.beginPath(); c.ellipse(x + dx, y, a, b, 0, 0, PI2); c.fill(); }
    }
  }
  function paintTree(E) {   // cây khung lớn (mockup nhóm translate(0 0)); vẽ lật gương cho cây bên phải
    const T = E.tree, LEAF = E.leaf; c.save(); c.translate(110, 0); MK(() => {
      c.fillStyle = LEAF;
      for (const [x, len] of T.vines) { c.lineWidth = 2; c.strokeStyle = LEAF; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x - 14, 60, x, len); c.stroke(); for (let j = 0; j < 4; j++) oval(x + (j % 2 ? -5 : 5), len - j * 15, 6, 10, LEAF); }
      strokeP('M-20 -50 Q175 184 38 390 M65 194 Q115 77 252 18', LEAF, 58);
      for (let j = 0; j < 5; j++) { c.lineWidth = 16; c.beginPath(); c.moveTo(72, 238); c.quadraticCurveTo(47 * j, 305, 61 * j, 405); c.stroke(); }   // rễ
      for (const [x, y] of T.canopy) oval(x, y, 68, 49, LEAF);
    })(); c.restore();
  }
  function paintBushes(E) {
    const LEAF = E.leaf; MK(() => { for (const dx of [-1000, 0, 1000]) for (const [x, y] of E.bushes) { if (x + dx < -60 || x + dx > 1060) continue; c.globalAlpha = .6; oval(x + dx, y, 42, 36, LEAF); c.globalAlpha = 1; glowDot(x + dx, y - 20); } })();
  }
  function glowDot(x, y) { oval(x, y, 9, 9, '#ffe7901f'); oval(x, y, 4, 4, '#ffe790'); }
  // Đêm hội hoa đăng (W4-05 khu 20–21 và khu trại cuối World 4): mặt nước lặng soi bóng, đèn lồng thả trôi trên trời, hoa đăng trên nước. k = độ hiện 0…1.
  // Vẽ sau lưng gameplay; đèn là một ảnh đệm dán lại nên không tạo gradient mỗi khung.
  function lanternSprite() {
    const g = c.createRadialGradient(0, 0, 2, 0, 0, 45); g.addColorStop(0, '#ffe68c99'); g.addColorStop(1, '#ffc94c00'); c.save(); c.translate(48, 48); c.fillStyle = g; c.fillRect(-46, -46, 92, 92);
    rr(-10, -12, 20, 24, 6, '#f28153'); rr(-6, -11, 12, 21, 5, '#ffe0a1'); rr(-6, -14, 12, 4, 1, '#804742'); rr(-6, 10, 12, 4, 1, '#804742'); rr(-1, 13, 2, 7, 1, '#804742'); c.restore();
  }
  function lanternNight(E, k, t) {
    const sp = cached('lantern', 96, 96, 2, lanternSprite), y0 = 352, sh = camX * .3, few = lowFx(), wrap = (x) => ((x % 1040) + 1040) % 1040 - 40;
    c.save(); c.globalAlpha = .8 * k; c.fillStyle = lg('night-water', y0, 470, ['#4a5b9c', '#1b2350']); c.fillRect(0, y0, 960, 470 - y0); c.globalAlpha = .5 * k; line(0, y0, 960, y0, '#ffd9a0', 2);
    for (let j = 0; j < (few ? 4 : 8); j++) {   // đèn trên trời và bóng của nó dưới nước
      const x = wrap(47 + j * 130 + 9 * C(t * .28 + j) - sh), y = 96 + (j * 47 % 95) + 7 * S(t * .6 + j);
      c.globalAlpha = .84 * k; c.drawImage(sp.cv, x - 48, y - 48, 96, 96);
      c.globalAlpha = .28 * k; for (let n = 0; n < 3; n++) oval(x + S(t * 1.3 + j + n) * 3, y0 + 9 + n * 11, 13 - n * 3, 2, '#ffd27a');
    }
    for (let j = 0; j < (few ? 3 : 6); j++) {   // hoa đăng trên mặt nước
      const x = wrap(120 + j * 173 + t * 5 - camX * .5), y = y0 + 14 + (j * 17 % 22) + S(t * 1.1 + j) * 1.5;
      c.globalAlpha = .5 * k; glowAt(x, y - 4, 26, '#ffc774'); c.globalAlpha = .95 * k; oval(x, y + 2, 14, 4, '#3f7a64');
      for (const u of [-1, 0, 1]) { c.save(); c.translate(x + u * 6, y); c.rotate(u * .55); oval(0, -4, 3.6, 7, u ? '#f29bb4' : '#ffc4d2'); c.restore(); } oval(x, y - 5, 2.4, 4, '#fff0b0');
    }
    for (let i = 0; i < (few ? 8 : 28); i++) { const x = wrap(30 + i * 113.7 + 14 * C(t * .67 + i) - sh), y = 95 + (i * 79 % 215) + 10 * S(t + i); c.globalAlpha = (.45 + .33 * S(1.4 * t + i * 3)) * k; glowDot(x, y); }
    c.restore();
  }
  function forestBack(E, fest = 0) {
    if (cacheEnv !== E) { caches.clear(); cacheEnv = E; }
    const t = now(), live = motionOn();
    const night = Math.round(fest * 10) / 20;   // đêm hội: trời ngả tối dần, trộn thẳng vào màu nền
    c.fillStyle = lg('sky' + E.id + night, 0, 400, night ? E.sky.map((h) => mix(h, '#141a44', night)) : E.sky); c.fillRect(0, 0, 960, 470);
    if (E.sun) { const [sx, sy] = E.sun;
    c.save(); c.globalAlpha = .07; c.fillStyle = '#fff8cb';   // tia nắng xuyên lá
    for (const [a, w] of [[-.55, 60], [-.25, 40], [.05, 70], [.35, 46]]) { c.beginPath(); c.moveTo(sx - 8, sy); c.lineTo(sx + 470 * S(a) - w, sy + 470 * C(a)); c.lineTo(sx + 470 * S(a) + w, sy + 470 * C(a)); c.closePath(); c.fill(); }
    c.restore();
    for (const [r, a] of [[96, .18], [64, .18]]) { c.save(); c.globalAlpha = a; oval(sx, sy, r, r, '#fff8cb'); c.restore(); }
    oval(sx, sy, 37, 37, '#fff8cb'); }
    blitTiled(cached('far', 960, 420, 1.25, MK(() => paintCanopy(E.far, E.leaf))), camX * .1, .14);
    blitTiled(cached('mid', 960, 420, 1.5, MK(() => paintCanopy(E.mid, E.leaf))), camX * .22, .27);
    const tree = cached('tree', 620, 470, 2, () => paintTree(E)), T = E.tree, off = camX * .45;
    for (let k = Math.floor((off - 700) / T.every); k <= Math.floor((off + 960) / T.every) + 1; k++) {   // cây khung lặp theo chiều dài màn, xen kẽ trái/phải
      const x = T.first + k * T.every - off, flip = k % 2 !== 0;
      if (flip) { c.save(); c.translate(x + 560, 0); c.scale(-1, 1); c.drawImage(tree.cv, -110, 0, tree.w, tree.h); c.restore(); }
      else c.drawImage(tree.cv, x - 110, 0, tree.w, tree.h);
    }
    blitTiled(cached('bush', 960, 470, 1.5, () => paintBushes(E)), camX * .6);
    if (E.pond) {   // W4-04: mặt nước đầm dâng sau cảnh (mockup: mặt nước y 303, viền c0ffdd, gợn sóng)
      const y0 = 63 + 303 * .96; c.fillStyle = lg('pond' + E.id, y0, 470, [E.water.mid, E.water.deep]); c.fillRect(0, y0, 960, 470 - y0); line(0, y0, 960, y0, '#c0ffdd', 3);
      c.save(); c.globalAlpha = .32; for (let k = 0; k < 14; k++) { const x = ((k * 137 - camX * .6 + (live ? t * 8 : 0)) % 1000 + 1000) % 1000 - 30; line(x, y0 + 8 + (k * 13) % 38, x + 20 + (k * 7) % 22, y0 + 8 + (k * 13) % 38, k % 3 ? '#dbffff' : '#ffeeac', 2); } c.restore();
    }
    if (fest > 0) lanternNight(E, fest, live ? t : 0);
    // bụi sáng + đom đóm trôi nhẹ (sau lưng gameplay; tắt chuyển động khi giảm chuyển động)
    const n = heroFx ? 0 : lowFx() ? 12 : E.flies.length, sh = camX * .3;   // ảnh nền tĩnh của sảnh: đom đóm do lớp động vẽ
    for (let i = 0; i < n; i++) {
      const [fx, fy] = E.flies[i], x = (((fx * .96 + (live ? S(t * .4 + i) * 18 : 0) - sh) % 1000) + 1000) % 1000 - 20, y = 63 + fy * .96 + (live ? C(t * .5 + i * 1.7) * 10 : 0);
      c.globalAlpha = live ? .55 + .45 * S(t * 2 + i * 2.3) : 1; glowDot(x, y);
    }
    c.globalAlpha = 1;
    if (E.rain && live) {   // mưa (W4-04): vệt chéo nhạt, trang trí sau lưng gameplay
      c.save(); c.globalAlpha = .45; c.strokeStyle = '#e4fcff'; c.lineWidth = 1.2; c.beginPath();
      for (let k = 0; k < (lowFx() ? 40 : 90); k++) { const x = ((k * 173 - camX * .7 + t * 90) % 1000 + 1000) % 1000 - 20, y = ((k * 97 + t * (420 + (k % 4) * 60)) % 520) - 30; c.moveTo(x, y); c.lineTo(x - 5, y + 14); }
      c.stroke(); c.restore();
    }
    if (live && !lowFx() && heroFx !== 2) fallingLeaves(t, camX * .5);
  }
  function fallingLeaves(t, sh) {   // lá rơi (nền, không che nhân vật)
    for (let i = 0; i < 6; i++) {
      const x = ((i * 173 + t * 22 - sh) % 1040 + 1040) % 1040 - 40, y = ((i * 97 + t * (24 + i * 3)) % 470) - 20, a = t * (1 + i * .3) + i;
      c.save(); c.translate(x + S(t + i) * 14, y); c.rotate(a); c.globalAlpha = .55; oval(0, 0, 5, 2.4, i % 2 ? '#8dbb6a' : '#d9c46a'); c.restore();
    }
  }
  const baseBackdrop = drawBackdrop;
  function caveBack(E) {
    if (cacheEnv !== E) { caches.clear(); cacheEnv = E; }
    const t = now(), live = motionOn();
    c.fillStyle = lg('sky' + E.id, 0, 400, E.sky); c.fillRect(0, 0, 960, 470);
    blitTiled(cached('far', 960, 470, 1.25, MK(() => { c.fillStyle = E.rock; for (const dx of [-1000, 0, 1000]) for (const [x, h] of E.tri) { c.beginPath(); c.moveTo(x + dx, 500); c.lineTo(x + dx + 46, 500 - h); c.lineTo(x + dx + 91, 500); c.fill(); } })), camX * .12, .34);   // măng đá xa
    const n = heroFx ? 0 : lowFx() ? 10 : E.flies.length, sh = camX * .3;   // bụi sáng lơ lửng
    for (let i = 0; i < n; i++) {
      const [fx, fy] = E.flies[i], x = (((fx * .96 + (live ? S(t * .4 + i) * 14 : 0) - sh) % 1000) + 1000) % 1000 - 20, y = 63 + fy * .96 + (live ? C(t * .5 + i * 1.7) * 8 : 0);
      c.globalAlpha = live ? .5 + .5 * S(t * 2 + i * 2.3) : 1; glowDot(x, y);
    }
    c.globalAlpha = 1;
    blitTiled(cached('ceil', 960, 470, 1.5, MK(() => paintCeiling(E))), camX * .45);   // trần nhũ đá + pha lê (khung cảnh)
    caveLampPosts(E);
    if (live && !lowFx()) for (let i = 0; i < 5; i++) {   // giọt nước nhỏ từ trần (nền, không che nhân vật)
      const x = ((i * 211 - camX * .45) % 960 + 960) % 960, k = (t * .7 + i * .37) % 1; c.globalAlpha = .5 * (1 - k); oval(x, 70 + k * 300, 1.4, 3, E.crystal); }
    c.globalAlpha = 1;
  }
  function paintCeiling(E) {
    c.fillStyle = E.rock; c.fillRect(-100, -80, 1200, 82);
    for (const dx of [-1000, 0, 1000]) {
      for (const [x, h] of E.ceil) { c.beginPath(); c.moveTo(x + dx, 0); c.lineTo(x + dx + 99, 0); c.lineTo(x + dx + 59, h); c.fill(); }
      for (const [x, y] of E.crys) { const X = x + dx; c.globalAlpha = .18; oval(X, y, 24, 24, E.crystal); c.globalAlpha = 1; c.beginPath(); c.moveTo(X, y - 19); c.lineTo(X + 13, y - 3); c.lineTo(X, y + 19); c.lineTo(X - 13, y - 3); c.fillStyle = E.crystal; c.fill(); c.beginPath(); c.moveTo(X, y - 19); c.lineTo(X - 3, y - 2); c.lineTo(X - 13, y - 3); c.fillStyle = '#fffce8'; c.fill(); c.fillStyle = E.rock; }
    }
  }
  function caveLampPosts(E) {   // cột đèn nền (thị sai .45, một cột mỗi 960 px): mờ dần khi đứng sau bập bênh / đối trọng để không rối mắt
    const busy = []; for (const q of (typeof obCfg === 'function' ? obCfg() : [])) {
      if (q.type === 'counter') busy.push([Math.min(q.a.x, q.b.x), Math.max(q.a.x + q.a.w, q.b.x + q.b.w)]);
      else if (q.type === 'seesaw') busy.push([q.x - q.len / 2, q.x + q.len / 2]);
    }
    const kc = cv.width / 960; let x0 = -((camX * .45 % 960) + 960) % 960; x0 = Math.round(x0 * kc) / kc;   // cùng độ trượt với blitTiled
    for (let x = x0; x < W; x += 960) {
      const px = x + 32 * .96;   // mép trái cột, px logic
      let a = 1; for (const [l, r] of busy) { const d = Math.max(l - camX - (px + 32), px - (r - camX)); a = Math.min(a, Math.max(0, Math.min(1, d / 80))); }
      if (a <= 0) continue; c.save(); c.translate(x, 400 - 351 * .96); c.scale(.96, .96); c.globalAlpha = a;   // cùng phép đổi đơn vị mockup như MK
      rr(32, -80, 26, 520, 5, E.rock); c.globalAlpha = a * .16; oval(45, 190, 46, 46, '#ffbe59'); c.globalAlpha = a;
      rr(29, 168, 32, 46, 5, '#f6a048'); rr(38, 172, 14, 37, 5, '#fff0ac'); c.restore();
    }
  }
  // Cực quang World 3 (W3-05 khu 18–20 và khu trại cuối World 3): vẽ sau núi nên không che nhân vật, vật phẩm hay chướng ngại. k = độ hiện 0…1.
  // Dải sáng trôi rất chậm nên chỉ vẽ lại 12 lần/giây vào canvas nhỏ (nửa độ phân giải), mỗi khung chỉ dán một ảnh.
  const auroraCv = { cv: null, at: -1 };
  function aurora(k, t) {
    const at = Math.floor(t * 12), A = auroraCv;
    if (!A.cv) { A.cv = document.createElement('canvas'); A.cv.width = 480; A.cv.height = 90; }
    if (A.at !== at) {
      const g = A.cv.getContext('2d'); A.at = at; g.setTransform(.5, 0, 0, .5, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, 960, 180); g.globalCompositeOperation = 'lighter';
      for (const [j, col, edge] of [[0, '#4dffce', '#adffed'], [1, '#c289ff', '#e0cfff']]) {
        const wave = (x) => x * .012 + at / 12 * .36 + j * 2, y = (x) => 94 + S(wave(x)) * 23 + S(wave(x) * .49) * 16 + j * 21;
        const lg = g.createLinearGradient(0, 0, 0, 165); lg.addColorStop(0, '#8e87ff00'); lg.addColorStop(.55, col + (j ? '57' : '7a')); lg.addColorStop(1, '#54d7ff00'); g.fillStyle = lg;
        for (let x = 0; x < 960; x += 6) { g.globalAlpha = .54 + .17 * S(x * .73) + .24 * S(wave(x) * 1.8); g.fillRect(x, y(x) - 88, 6, 88); }
        g.globalAlpha = .22; g.strokeStyle = edge; g.lineWidth = 4; g.beginPath(); for (let x = 0; x <= 960; x += 24) g.lineTo(x, y(x)); g.stroke();
      }
    }
    c.save(); c.globalAlpha = k; c.drawImage(A.cv, 0, 0, 960, 180); c.restore();
  }
  // Hiện dần theo camera khi đi từ khu ngay trước vào khu E.aurora; chỉ phụ thuộc vị trí nên đúng cả sau Chơi lại và nối lại mạng.
  const auroraK = (E, at = E.aurora) => { if (!at || !L.cams) return 0; const a = L.cams[at - 1], b = L.cams[at]; return Math.max(0, Math.min(1, (camX - a) / (b - a))); };
  function snowBack(E, sky = 0) {
    if (cacheEnv !== E) { caches.clear(); cacheEnv = E; }
    const t = now(), live = motionOn();
    const night = Math.round(sky * 10) / 20;   // cực quang: trời ngả xanh đêm, trộn thẳng vào màu nền (không phủ thêm lớp toàn màn)
    c.fillStyle = lg('sky' + E.id + night, 0, 400, night ? E.sky.map((h) => mix(h, '#10204f', night)) : E.sky); c.fillRect(0, 0, 960, 470);
    if (sky > 0) aurora(sky, live ? t : 0);
    if (E.sunAt) { const x = 63 + E.sunAt[0] * .96 - camX * .03, y = 63 + E.sunAt[1] * .96 - 63; c.globalAlpha = .22; oval(x, y, 98, 98, '#fff4c5'); oval(x, y, 60, 60, '#fff4c5'); c.globalAlpha = 1; oval(x, y, 36, 36, '#fff4c5'); }
    blitTiled(cached('far', 960, 470, 1.25, MK(() => { for (const dx of [-1000, 0, 1000]) for (const [x, y] of E.mts) {   // sườn núi + mũ tuyết
      c.globalAlpha = .55; c.fillStyle = E.rock; c.beginPath(); c.moveTo(x + dx, y); c.lineTo(x + dx + 240, y + 357); c.lineTo(x + dx - 240, y + 357); c.fill(); c.globalAlpha = 1;
      fillP('M' + (x + dx) + ' ' + y + 'l64 95 -45 -18 -21 18 -26 -22 -36 22Z', '#f1ffff'); } })), camX * .12);
    blitTiled(cached('tree', 960, 470, 1.5, MK(() => { for (const dx of [-1000, 0, 1000]) for (const [x, y] of E.trees) for (let k = 0; k < 3; k++) {   // thông phủ tuyết: 3 tầng
      const X = x + dx, Y = y + k * 28; c.fillStyle = E.rock; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 32, Y + 63); c.lineTo(X - 32, Y + 63); c.fill();
      c.fillStyle = '#e6f7ff'; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 18, Y + 35); c.lineTo(X - 18, Y + 35); c.fill(); } })), camX * .3);
    const n = heroFx ? 0 : lowFx() ? 10 : E.flies.length, sh = camX * .3;
    for (let i = 0; i < n; i++) {
      const [fx, fy] = E.flies[i], x = (((fx * .96 + (live ? S(t * .4 + i) * 14 : 0) - sh) % 1000) + 1000) % 1000 - 20, y = 63 + fy * .96 + (live ? C(t * .5 + i * 1.7) * 8 : 0);
      c.globalAlpha = live ? .45 + .4 * S(t * 2 + i * 2.3) : .8; glowDot(x, y);
    }
    c.globalAlpha = 1;
  }
  drawBackdrop = function (o1, o2, T) { const E = envOf(); if (!E) return baseBackdrop(o1, o2, T); if (E.kind === 'cave') caveBack(E); else if (E.kind === 'snow') snowBack(E, auroraK(E)); else forestBack(E, auroraK(E, E.lanterns)); };

  // ---------- PlatformRenderer: mặt đất / bục / tường. Hình vẽ khớp đúng hộp va chạm (chỉ có cỏ lún xuống dưới mép) ----------
  function groundTile(E) {
    const G = E.ground;
    if (G === SNOW_GROUND) return cached('ground', 240, 84, 2, () => {   // nền tuyết: mép trắng, dải băng nhạt, nhũ băng đều dưới mép (mockup W3)
      rr(-4, 12, 248, 76, 0, G.base); rr(-4, 12, 248, 23, 0, G.soil);
      for (let i = 0; i < 8; i++) { const x = 6 + i * 30; c.fillStyle = G.dark; c.beginPath(); c.moveTo(x, 33); c.lineTo(x + 8.6, 55); c.lineTo(x + 15.4, 33); c.fill(); }
      for (let x = 12; x < 240; x += 41) oval(x, 50 + (x * 7) % 14, 3, 2, '#5f9aba');
      rr(-4, 12, 248, 7.7, 0, G.lip);
      for (let i = 0; i < 9; i++) oval(14 + i * 27, 13, 9, 3, '#ffffff');   // gờ tuyết trên mép
    });
    if (E.kind === 'cave') return cached('ground', 240, 84, 2, () => {   // nền đá tím, viền cát, nhũ đá nhỏ dưới mép (mockup: mép 8, dải 24, nhũ mỗi 31)
      rr(-4, 12, 248, 76, 0, G.base); rr(-4, 12, 248, 23, 0, G.soil);
      for (let i = 0; i < 8; i++) { const x = 6 + i * 30; c.fillStyle = G.dark; c.beginPath(); c.moveTo(x, 33); c.lineTo(x + 8.6, 33 + (23 + i % 8) * .96); c.lineTo(x + 15.4, 33); c.fill(); }
      for (let x = 12; x < 240; x += 41) oval(x, 46 + (x * 7) % 14, 3, 2, '#4a4360');
      rr(-4, 12, 248, 7.7, 0, G.lip);
      for (let i = 0; i < 9; i++) oval(14 + i * 27, 12, 6, 2.6, i % 3 ? '#8a7a6a' : '#6f8a5e');   // rêu / sỏi lấm tấm trên mép
    });
    return cached('ground', 240, 84, 2, () => {
      rr(-4, 12, 248, 76, 0, G.base); rr(-4, 12, 248, 28, 0, G.soil);   // tràn mép ô: ô đặc hoàn toàn, không lộ vạch nối
      for (let x = 10; x < 240; x += 37) { oval(x, 30 + (x * 7) % 6, 4 + (x % 3), 2.5, '#9e6a45'); oval(x + 18, 54 + (x * 3) % 12, 3, 2, '#55484380'); }
      rr(-4, 12, 248, 13, 0, G.grass);
      for (let i = 0; i < 16; i++) oval(7.5 + i * 15, 21, 7.5, 5 + (i * 5) % 9, G.grass);
      rr(-4, 12, 248, 4, 0, G.lip);
      for (let i = 0; i < 6; i++) { const x = 18 + i * 40; line(x, 13, x - 3, 6, '#7fae5c', 2); line(x + 3, 13, x + 7, 7, '#7fae5c', 2); }
    });
  }
  function groundStrip(x, w, E) {
    const tile = groundTile(E), x0 = Math.max(x, camX - 40), x1 = Math.min(x + w, camX + 1000); if (x1 <= x0) return;
    c.save(); c.beginPath(); c.roundRect(x, ground - 12, w, 82, [7, 7, 0, 0]); c.clip();
    for (let tx = Math.floor(x0 / 240) * 240; tx < x1; tx += 240) c.drawImage(tile.cv, tx, ground - 12, 240.6, 84);
    c.restore();
  }
  const baseGround = drawGround;
  drawGround = function (T) {
    const E = envOf(); if (!E) return baseGround(T);
    if (L.floors) {
      const fl = [...L.floors].sort((a, b) => a.x - b.x);
      for (let i = 0; i < fl.length - 1; i++) {
        const a = fl[i].x + fl[i].w, b = fl[i + 1].x; if (!(b > a && vis(a, b))) continue;
        c.fillStyle = lg('chasm' + E.id, ground, 470, E.chasm); c.fillRect(a, ground, b - a, 70);
        c.save(); c.globalAlpha = .18; for (let x = a + 20; x < b - 10; x += 46) oval(x, ground + 18 + (x % 3) * 4, 30, 6, '#d9f2e6'); c.restore();
        if (b - a >= 120 && !(L.lakes || []).some((q) => q.x < b && q.x + q.w > a)) text('VỰC SÂU', (a + b) / 2, ground + 50, 13, '#cfe3d4', 'center');
      }
    }
    const P = L.pit, fs = P ? [{ x: 0, w: P.x }, { x: P.x + P.w, w: W - P.x - P.w }] : floors();   // T05: cầu đã bắc thì dưới cầu vẫn là vực, không phải cỏ
    for (const f of fs) if (vis(f.x, f.x + f.w)) groundStrip(f.x, f.w, E);
  };
  const groundV5 = drawGround;
  drawGround = function (T) {   // dấu chân trên tuyết: vẽ sau nền, trước nhân vật; mờ dần trong 5 s
    groundV5.call(this, T); if (!prints.length) return;
    const t = now(); c.save();
    for (const q of prints) { const k = 1 - (t - q.t) / 5; if (k <= 0) continue; c.globalAlpha = .75 * k; oval(q.x, ground + q.y, q.w, q.w * .45, '#6f9cba'); }
    c.restore(); while (prints.length && t - prints[0].t > 5) prints.shift();
  };
  function grassCap(x, y, w, E) {   // viền cỏ trên mặt đứng được: màu sáng nhất của cảnh để đọc rõ chỗ đáp
    const G = E.ground; rr(x, y, w, 9, 4, G.grass);
    for (let k = x + 6; k < x + w - 3; k += 12) oval(k, y + 8, 6, 2.5 + ((k * 7) % 5) * .6, G.grass);
    rr(x + 1, y, w - 2, 3.5, 2, G.lip);
  }
  const basePlat = drawPlat;
  // ---------- Bục / vách riêng World 3–4 (theo Atlas-V5): vẽ đúng khít hộp va chạm, nhãn chữ giữ vị trí cũ ----------
  function plank(x, y, w, h) {   // tấm ván gỗ mockup: thân cam, mép sáng, đáy sẫm, chấm đinh
    const r = Math.min(7, w / 2, h / 2); rr(x, y, w, h, r, '#6b3a2c'); rr(x, y, w, h - 3, r, '#a65d3a');
    if (w >= h) { rr(x + 2, y, w - 4, Math.min(5, h / 2), 3, '#eaa86a'); for (let k = x + 14; k < x + w - 8; k += 26) oval(k, y + h / 2 + 1, 1.8, 1.8, '#6b3a2c'); }
    else { rr(x, y + 2, Math.min(5, w / 2), h - 4, 3, '#eaa86a'); for (let k = y + 14; k < y + h - 8; k += 26) oval(x + w / 2 + 1, k, 1.8, 1.8, '#6b3a2c'); }
  }
  function iceV5(x, y, w, h, r = 5, body = '#bfe9f6') {   // khối băng: thân xanh nhạt, mặt trên trắng, đáy xanh đậm, vệt sáng chéo
    rr(x, y, w, h, r, '#7cc0d8'); rr(x, y, w, h - 3, r, body); rr(x + 2, y, w - 4, Math.min(5, h / 2), 3, '#ffffff');
    if (h > 18) { c.save(); c.globalAlpha = .6; line(x + w * .25, y + h * .3, x + w * .38, y + h * .62, '#ffffff', 2); line(x + w * .62, y + h * .22, x + w * .7, y + h * .4, '#ffffff', 2); c.restore(); }
  }
  function stoneBricks(x, y, w, h, E) {   // tường đá xếp (mockup W4-02 tháp guồng nước)
    const [a, b, d] = E.stone || ['#5d566e', '#a59cb8', '#45405a'];
    rr(x, y, w, h, 5, d); c.save(); c.beginPath(); c.roundRect(x, y, w, h, 5); c.clip();
    for (let yy = y + 2, row = 0; yy < y + h; yy += 18, row++) for (let xx = x + 2 - (row % 2) * 12; xx < x + w; xx += 24) rr(xx, yy, 22, 16, 3, a);
    c.restore(); rr(x + 1, y, w - 2, 4, 2, b);
  }
  function bamboo(x, y, w, h) {   // cổng lau: thân tre xanh, đốt sẫm (mockup W4-01 bên phải)
    rr(x, y, w, h, 3, '#5f7a2a');
    for (let k = x + 1; k < x + w - 2; k += 7) { rr(k, y, 6, h, 3, '#9fb44a'); rr(k + 1, y + 2, 2, h - 4, 1, '#c9d977'); for (let j = y + 24; j < y + h - 6; j += 30) line(k, j, k + 6, j, '#5f7a2a', 2); }
  }
  drawPlat = function (q, T) {
    const E = envOf();
    if (E && q.kind === 'stump') {   // gốc cây (ô mật mã): mặt cắt vân gỗ, vừa khít hộp va chạm
      const cx = q.x + q.w / 2; rr(q.x, q.y, q.w, q.h, 5, '#6d4429'); rr(q.x + 1, q.y, q.w - 2, 6, 3, '#e4b77e');
      oval(cx, q.y + 3, q.w * .3, 1.8, '#b98552'); oval(cx, q.y + 3, q.w * .13, .9, '#8a5a3a'); oval(q.x + 5, q.y + q.h - 2, 5, 2, E.ground.grass); return;
    }
    if (E && q.kind === 'stone') {   // phiến đá (ô ký hiệu, bậc đá)
      const [a, b, d, h] = E.stone || ['#5d566e', '#a59cb8', '#45405a', '#d6cde4'];
      rr(q.x, q.y, q.w, q.h, 5, a); rr(q.x + 1, q.y, q.w - 2, 5, 3, b); oval(q.x + q.w * .3, q.y + q.h - 3, 4, 1.6, d); oval(q.x + q.w * .7, q.y + 2.5, 3, 1.1, h); return;
    }
    if (E && q.kind === 'roof') { woodBoard(q.x, q.y, q.w, q.h, '#6d4429', '#a87447'); rr(q.x - 3, q.y - 2, q.w + 6, 5, 3, '#4a3226'); return; }   // mái che đá rơi
    if (E && q.kind === 'log') { plank(q.x, q.y, q.w, q.h); return; }   // khúc gỗ / ván (World 4)
    if (E && q.kind === 'ice') { iceV5(q.x, q.y, q.w, q.h); return; }
    if (E && q.kind === 'snow') { rr(q.x, q.y, q.w, q.h, 5, '#9cc9dc'); rr(q.x, q.y, q.w, q.h - 3, 5, '#d8f0f8'); rr(q.x, q.y, q.w, 7, 4, '#ffffff'); for (let k = q.x + 10; k < q.x + q.w - 6; k += 22) oval(k, q.y + 7, 6, 2.5, '#ffffff'); return; }
    if (E && q.kind === 'rock') { const [a, b, d] = E.stone || ['#5d566e', '#a59cb8', '#45405a']; rr(q.x, q.y, q.w, q.h, 8, d); rr(q.x, q.y, q.w, q.h - 3, 8, a); rr(q.x + 4, q.y, q.w - 8, 5, 3, b); oval(q.x + q.w * .3, q.y + 2, 8, 2.2, '#7fb08a'); return; }
    if (!E || q.kind) return basePlat(q, T);
    c.save(); c.translate(q.x, q.y); rr(0, 0, q.w, q.h, 6, lg('slab' + E.kind, 0, 18, E.slab)); c.restore();
    for (let x = q.x + 14; x < q.x + q.w - 8; x += 26) oval(x, q.y + q.h - 4, 3, 1.6, '#5b3a2680');
    grassCap(q.x, q.y, q.w, E);
  };
  const baseWall = drawWall;
  drawWall = function (q, T) {
    const E = envOf(); if (!E) return baseWall(q, T);
    if (q.kind) {
      if (q.on) {   // cổng có điều kiện: đóng = vẽ, mở = không vẽ (như bản cũ); nhãn giữ chỗ cũ
        if (!cond(q.on)) return;
        if (q.kind === 'ice' || q.kind === 'icewall') {
          iceV5(q.x, q.y, q.w, q.h, 4, q.kind === 'icewall' ? '#a9dcec' : '#bfe9f6');
          if (q.kind === 'icewall') { const y0 = Math.max(q.y, ground - 150); line(q.x + 4, y0 + 20, q.x + q.w - 4, y0 + 60, '#ffffff', 2); line(q.x + q.w - 4, y0 + 70, q.x + 6, y0 + 110, '#ffffff', 2); pill('VÁCH BĂNG', q.x + q.w / 2, y0 - 10, '#fff6e0', '#476f7f', 11); }
          return;
        }
        if (q.kind === 'reed') { bamboo(q.x, q.y, q.w, q.h); pill('CỔNG', q.x + q.w / 2, q.y - 8, '#fff6e0', '#4f6b3c', 11); return; }
        if (q.kind === 'sluice') { stoneBricks(q.x, q.y, q.w, q.h, E); for (let y = q.y + 10; y < q.y + q.h - 4; y += 18) rr(q.x - 1, y, q.w + 2, 5, 2, '#8fa0ad'); pill('CỬA CỐNG', q.x + q.w / 2, q.y - 8, '#fff6e0', '#3f5450', 11); return; }
        if (q.kind === 'bar') { rr(q.x, q.y, q.w, q.h, 4, '#fff6e8'); for (let y = q.y + 6; y < q.y + q.h; y += 22) rr(q.x, y, q.w, 11, 3, '#e0665a'); rr(q.x, q.y, q.w, 4, 2, '#ffffff'); pill('CHẮN', q.x + q.w / 2, q.y - 8, '#fff6e0', '#8a4f3c', 11); return; }
        return baseWall(q, T);
      }
      if (q.kind === 'hurdle') { rr(q.x, q.y, q.w, q.h, 4, '#b8473e'); rr(q.x, q.y, q.w, q.h - 3, 4, '#e8665a'); rr(q.x + 1, q.y + 8, q.w - 2, 6, 2, '#ffffff'); return; }
      if (q.kind === 'log') { plank(q.x, q.y, q.w, q.h); return; }
      if (q.kind === 'stump') { rr(q.x, q.y, q.w, q.h, 6, '#6d4429'); for (let x = q.x + 8; x < q.x + q.w - 4; x += 12) line(x, q.y + 10, x, q.y + q.h - 4, '#5a3722', 2); rr(q.x + 1, q.y, q.w - 2, 7, 4, '#e4b77e'); oval(q.x + q.w / 2, q.y + 3.5, q.w * .28, 1.8, '#b98552'); return; }
      if (q.kind === 'stone') { stoneBricks(q.x, q.y, q.w, q.h, E); return; }
      if (q.kind !== 'bank' && q.kind !== 'mound') return baseWall(q, T);
      // bờ đất / gò: cùng kiểu vách đất V5 bên dưới (đỉnh cỏ, thân đất)
    }
    if (q.on) {   // cổng: đóng = hiện đủ ngay (khớp va chạm, không có lúc hình hở mà đã chặn); mở = kéo lên 0,3 s; giảm chuyển động = tức thì
      return slideGate(q, q, cond(q.on));
    }
    if (q.y <= 0) {   // trần thấp: khối đất treo, rễ nằm TRONG khối (không thò xuống chỗ đi)
      c.save(); c.translate(q.x, 0); rr(0, -8, q.w, q.y + q.h + 8, 10, lg('ceil' + E.kind, 0, 312, E.roofMass));
      for (let x = 18; x < q.w - 10; x += 34) strokeP('M' + x + ' 20 q' + (x % 3 ? 10 : -10) + ' ' + (q.y + q.h) * .4 + ' 0 ' + (q.y + q.h - 30), E.vein, 3);
      rr(0, q.y + q.h - 9, q.w, 9, 5, E.ground.grass); for (let x = 8; x < q.w; x += 14) oval(x, q.y + q.h - 8, 6, 3, E.moss); c.restore();
      return;
    }
    c.save(); c.translate(q.x, q.y); rr(0, 0, q.w, q.h, 8, lg('cliff' + E.kind, 0, 150, E.cliff));   // vách đất: đứng được trên đỉnh
    for (let y = 30; y < q.h - 8; y += 32) { c.globalAlpha = .35; line(10, y, q.w - 12, y + 4, E.strata, 2); c.globalAlpha = 1; }
    for (const [x, y, r] of [[.25, .45, 6], [.7, .62, 8], [.45, .82, 5]]) oval(q.w * x, q.h * y, r, r * .7, E.spot);
    c.restore(); grassCap(q.x, q.y, q.w, E);
  };
  let gateK = new WeakMap();
  function slideGate(key, q, shut) {
    const t = now(); let g = gateK.get(key);
    if (!g) gateK.set(key, g = { k: shut ? 0 : 1, t });
    const d = Math.min(.1, t - g.t); g.t = t;
    g.k = shut ? 0 : !motionOn() ? 1 : Math.min(1, g.k + d / .3);
    if (g.k >= 1) return;
    if (!g.k) return gateV5(q);
    const top = Math.max(q.y, -10), vh = q.y + q.h - top, e = g.k * g.k * (3 - 2 * g.k);   // cắt theo phần thấy trên màn: cổng cao vượt mép trên không lộ phần trên khi nâng
    c.save(); c.beginPath(); c.rect(q.x - 8, top, q.w + 16, vh); c.clip(); c.translate(0, -vh * e); gateV5(q); c.restore();
  }
  const baseGate = drawGate, baseTunnel = drawTunnel, basePlate = drawPlate, basePit = drawPit;   // vật chỉ Tutorial dùng
  drawGate = function () { if (!envOf()) return baseGate(); slideGate(L, { x: L.gate, y: 0, w: 23, h: ground }, !unlocked()); };   // cao từ mép trên như hộp va chạm
  drawTunnel = function (q) { const E = envOf(); if (!E) return baseTunnel(q); stoneBricks(q.x, q.y, q.w, q.h, E); pill('LỐI NHỎ', q.x + q.w / 2, q.y + q.h - 16, '#fffaf0'); };
  drawPlate = function (q) {
    if (!envOf()) return basePlate(q);
    padV5(q, ground, plateOn); pill(plateOn ? 'ĐÃ BẬT' : q.kind === 'box' ? 'HỘP' : 'GẤU + HỔ', q.x + q.w / 2, ground + 32, plateOn ? '#e3f6e6' : '#fffaf0');   // nhãn dưới đất: hộp / hai bạn đứng trên nút không che
  };
  drawPit = function (q) {
    const E = envOf(); if (!E) return basePit(q);
    c.fillStyle = lg('chasm' + E.id, ground, 470, E.chasm); c.fillRect(q.x, ground, q.w, 70);
    if (leverOn) planks({ x: q.x, y: ground, w: q.w, h: 14 }); else text('VỰC SÂU', q.x + q.w / 2, ground + 50, 13, '#cfe3d4', 'center');
  };
  function gateV5(q) {
    c.save(); c.translate(q.x, q.y); rr(0, 0, q.w, q.h, 5, '#6d4429'); rr(3, 0, q.w / 2 - 4, q.h, 3, '#83532f'); rr(q.w / 2 + 1, 0, q.w / 2 - 4, q.h, 3, '#7a4c2c');
    for (let y = q.h - 40; y > 10; y -= 70) { rr(-2, y, q.w + 4, 8, 3, '#3f342f'); oval(5, y + 4, 1.6, 1.6, '#b9a58f'); oval(q.w - 5, y + 4, 1.6, 1.6, '#b9a58f'); }
    const ly = Math.min(q.h - 48, ground - q.y - 48); rr(-3, ly, q.w + 6, 26, 7, '#3f342f'); pawIcon(q.w / 2, ly + 14, .55, '#f2b94a');
    c.restore();
  }
  function pawIcon(x, y, z, col) { c.save(); c.translate(x, y); c.scale(z, z); oval(0, 4, 10, 7, col); for (let j = -1; j <= 1; j++) oval(j * 9, -8 + Math.abs(j) * 3, 3.6, 4.2, col, j * .4); c.restore(); }

  // ---------- ObstacleRenderer: vật thể tương tác (W1-01: cần gạt, nút giữ, công tắc dậm, cầu, gai, nước) ----------
  const baseLever = drawLever;
  drawLever = function (q, on) {
    const E = envOf(); if (!E) return baseLever(q, on);
    rr(q.x + 1, q.y + 28, 30, 11, 4, '#5b3a26'); rr(q.x + 3, q.y + 28, 26, 4, 2, '#8a5a3a');
    const kx = q.x + 16 + (on ? 11 : -11), ky = q.y + 9; line(q.x + 16, q.y + 30, kx, ky, '#4a3226', 5);
    if (on) glowAt(kx, ky, 18, '#9dffc0');
    oval(kx, ky, 7, 7, on ? '#6cc98c' : '#f29a3f'); oval(kx - 2, ky - 2, 2.4, 2, '#ffffffa0');
    pill(on ? 'ĐÃ MỞ' : (q.label || 'CẦN GẠT'), q.x + 16, q.y < 20 ? q.y + 58 : q.y - 10, on ? '#e3f6e6' : '#fffaf0');
  };
  const basePad = drawPad;
  drawPad = function (q, i) {
    const E = envOf(); if (!E) return basePad(q, i);
    const y = q.y || ground, on = !!padOn[i];
    padV5(q, y, on);
    pill(padText(q, on), q.x + q.w / 2, q.load ? y + 24 : y - 13, on ? '#e3f6e6' : '#fffaf0');
  };
  function padV5(q, y, on) {
    rr(q.x - 3, y - 3, q.w + 6, 6, 3, '#4a3d36');
    if (on) { glowAt(q.x + q.w / 2, y - 3, 26, '#9dffc0'); rr(q.x, y - 4, q.w, 4, 2, '#6cc98c'); }
    else { rr(q.x, y - 8, q.w, 8, 4, '#f2b94a'); rr(q.x + 2, y - 8, q.w - 4, 3, 2, '#ffe39a'); }
  }
  const baseSlam = drawSlamPad;
  drawSlamPad = function (q, i) {
    const E = envOf(); if (!E) return baseSlam(q, i);
    const y = q.y || ground, on = !!swOn[i];
    if (on) { glowAt(q.x + q.w / 2, y - 4, 30, '#9dffc0'); rr(q.x, y - 5, q.w, 6, 3, '#6cc98c'); }
    else { rr(q.x, y - 8, q.w, 9, 4, '#d98552'); line(q.x + q.w * .3, y - 7, q.x + q.w * .42, y, '#8e4f2c', 1.6); line(q.x + q.w * .66, y - 7, q.x + q.w * .58, y, '#8e4f2c', 1.6);
      const b = 3 * S(now() * 4); for (const dx of [-8, 8]) { line(q.x + q.w / 2 + dx - 4, y - 22 + b, q.x + q.w / 2 + dx, y - 17 + b, '#d98552', 2.4); line(q.x + q.w / 2 + dx + 4, y - 22 + b, q.x + q.w / 2 + dx, y - 17 + b, '#d98552', 2.4); } }
    pill(on ? 'ĐÃ BẬT' : 'GẤU DẬM XUỐNG', q.x + q.w / 2, y - (on ? 16 : 28), on ? '#e3f6e6' : '#fffaf0');
  };
  function planks(q) { for (let x = q.x; x < q.x + q.w - 2; x += 20) { const w = Math.min(18, q.x + q.w - x); rr(x, q.y, w, q.h, 3, '#9a6a42'); rr(x, q.y, w, 4, 2, '#c99668'); } }
  const baseBridge = drawBridge;
  drawBridge = function (q, i) {
    const E = envOf(); if (!E) return baseBridge(q, i);
    const b = br[i], on = b && b.on, blink = on && b.warn > 0 && Math.floor(performance.now() / 90) % 2 === 0;
    c.save(); c.globalAlpha = on ? (blink ? .3 : 1) : .22;   // cùng quy ước bản cũ: mờ = chưa hiện (chưa đứng được)
    if (q.kind === 'step') { rr(q.x, q.y, q.w, q.h, 4, '#8a5a3a'); rr(q.x, q.y, q.w, 5, 3, '#c38a5a'); oval(q.x + 6, q.y + q.h / 2 + 1, 2, 2, '#5b3a26'); oval(q.x + q.w - 6, q.y + q.h / 2 + 1, 2, 2, '#5b3a26'); }
    else {
      if (on) { c.save(); c.globalAlpha *= .8; for (const dy of [9, 15]) strokeP('M' + q.x + ' ' + (q.y + 4) + ' Q' + (q.x + q.w / 2) + ' ' + (q.y + 4 + dy + q.w * .02) + ' ' + (q.x + q.w) + ' ' + (q.y + 4), '#6b4a33', 2); c.restore(); }
      planks(q);
    }
    if (!on) { c.setLineDash([6, 5]); c.strokeStyle = '#fffaf0'; c.lineWidth = 2; c.globalAlpha = .5; c.strokeRect(q.x, q.y, q.w, q.h); c.setLineDash([]); }
    c.restore();
  };
  const baseSpikes = drawSpikes;
  drawSpikes = function (q) {
    if (!envOf()) return baseSpikes(q);
    rr(q.x - 2, ground - 4, q.w + 4, 5, 2, '#b8505a');   // nền đỏ: vùng nguy hiểm
    for (let x = q.x; x < q.x + q.w; x += 13) { c.fillStyle = '#6c5560'; c.beginPath(); c.moveTo(x, ground); c.lineTo(x + 6.5, ground - 17); c.lineTo(x + 13, ground); c.fill(); c.fillStyle = '#9a7f8b'; c.beginPath(); c.moveTo(x + 6.5, ground - 17); c.lineTo(x + 13, ground); c.lineTo(x + 8, ground); c.fill(); oval(x + 6.5, ground - 15, 1.6, 2.4, '#ffe1d6'); }
  };
  const baseWater = drawWater, WATER0 = { ...WATER_C };
  // Nhãn cũ viết chữ sáng ngay dưới mép đất (BƯỚC LÊN ĐỂ XOAY, VỰC SÂU…): trên dải tuyết sáng của World 3 thì thêm viền tối cho đọc được.
  const baseText = text;
  let hideLbl = null;   // nhãn cũ sẽ được vẽ lại trên nền kem (bùn, hồ): bỏ chữ gốc để không lộ dưới nền
  text = function (s, x, y, size = 18, col = '#526950', align = 'left') {
    if (hideLbl && hideLbl.test(s)) return;
    const E = envOf();
    if (E && E.ground === SNOW_GROUND && y > ground + 6 && y < ground + 70 && typeof col === 'string' && col[0] === '#' && col.length >= 7 && parseInt(col.slice(1, 3), 16) + parseInt(col.slice(3, 5), 16) + parseInt(col.slice(5, 7), 16) > 600) {
      c.font = '700 ' + size + 'px system-ui'; c.textAlign = align; c.lineJoin = 'round'; c.lineWidth = Math.max(2.5, size * .3); c.strokeStyle = '#2d5f80'; c.strokeText(s, x, y);
    }
    baseText(s, x, y, size, col, align);
  };
  const baseTerrain = drawTerrain;
  drawTerrain = function () {   // dốc: màu đất đá của bối cảnh V5 + viền mép như nền đất
    const E = envOf(); if (!E || !(L.terrain || []).length) return baseTerrain();
    const T = worldOf(L).theme, keep = { ground: T.ground, grass: T.grass };
    T.ground = E.ground.base; T.grass = E.ground.soil;
    try { baseTerrain(); } finally { Object.assign(T, keep); }
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = E.ground.lip; c.lineWidth = 3;
    for (const t of L.terrain) { const q = t.pts; c.beginPath(); c.moveTo(q[0][0], q[0][1]); for (const [x, y] of q) c.lineTo(x, y); c.stroke(); }
    c.restore();
    for (const t of L.terrain) if (t.kind === 'ice') { const q = t.pts; pill('BĂNG TRƠN', (q[0][0] + q[q.length - 1][0]) / 2, q[Math.floor(q.length / 2)][1] + 46, '#fff6e0', '#2e5a63', 12); }   // đè đúng chỗ nhãn cũ, nền kem cho dễ đọc
  };
  drawWater = function (front) { const E = envOf(); if (!E) return baseWater(front); Object.assign(WATER_C, E.water); try { baseWater(front); } finally { Object.assign(WATER_C, WATER0); } };

  // ---------- ObstacleRenderer World 1: bệ di chuyển, chông thụt, cổng hẹn giờ, sàn gỗ mục, bập bênh, nước dâng, mật mã gốc cây ----------
  // Chỉ đọc obs[i] / pz[i] (Online: snapshot). Vị trí, kích thước, nhịp nhấp nháy và chữ giữ như bản cũ: chỉ đổi chất liệu + nền chữ cho dễ đọc trên rừng.
  const OB0 = { ...OBD };
  const v5ob = (type, fn) => { OBD[type] = (q, s, front) => (envOf() && !q.kind && !q.skin ? fn(q, s, front, envOf()) : OB0[type](q, s, front)); };
  function woodBoard(x, y, w, h, dark = '#8a5a3a', top = '#c38a5a') {
    rr(x, y, w, h, Math.min(5, h / 2), dark); rr(x + 1, y, w - 2, Math.min(4, h - 2), 2, top);
    for (let k = x + 20; k < x + w - 6; k += 20) line(k, y + 4, k, y + h - 2, '#6b4429', 1.4);
    oval(x + 5, y + h / 2 + 1, 1.8, 1.8, '#4a3226'); oval(x + w - 5, y + h / 2 + 1, 1.8, 1.8, '#4a3226');
  }
  v5ob('mover', (q, s, front) => {
    const h = q.h || 14, ax = q.a[0], ay = q.a[1], bx = q.b[0], by = q.b[1], w = q.w, vert = ax === bx;
    if (front) { if (s.warn > 0 && blinkOn()) pill('!', s.x + w / 2, s.y - 12, '#f6d27b', '#7a4a1c', 12); if (s.blk) pill('KẸT', s.x + w / 2, s.y - 12, '#f2c1b0', '#8a3b2b', 12); return; }
    if (vert) for (const xx of [ax + 5, ax + w - 5]) { line(xx, Math.min(ay, by) - 6, xx, Math.max(ay, by) + h, '#5b3a26', 6); line(xx - 1, Math.min(ay, by) - 6, xx - 1, Math.max(ay, by) + h, '#8a5a3a', 2); }   // hai cột gỗ dẫn
    else { dashLine(ax + w / 2, ay + h / 2, bx + w / 2, by + h / 2, '#c9a06b', 3); for (const [x, y] of [[ax, ay], [bx + w, by]]) { oval(x, y + h / 2, 6, 6, '#5b3a26'); oval(x, y + h / 2, 2.4, 2.4, '#c9a06b'); } }   // dây dẫn + cọc hai đầu
    const moving = s.t !== s.goal && !(q.mode === 'auto' && s.wait > 0);
    c.save(); if (s.warn > 0 && !blinkOn()) c.globalAlpha = .45; woodBoard(s.x, s.y, w, h); for (const u of [.18, .82]) rr(s.x + w * u - 3, s.y - 1, 6, h + 2, 2, '#e2cf9a'); c.restore();   // dây buộc: bệ chạy khác bục đứng yên
    if (moving) { const ang = Math.atan2((s.goal ? by : ay) - s.y, (s.goal ? bx : ax) - s.x); arrowTo(s.x + w / 2 + Math.cos(ang) * (w / 2 + 12), s.y + h / 2 + Math.sin(ang) * 12, ang, '#fff3c4'); }
    if (s.board > 0) { const k = 1 - s.board / (q.ride || 1); rr(s.x + 8, s.y + h + 4, (w - 16) * k, 4, 2, '#9dffc0'); }
    if (q.mode === 'auto') pill('TỰ ĐỘNG ⟷', (ax + bx + w) / 2, Math.min(ay, by) - 26);
    if (q.mode === 'hold' && s.want === 0 && s.t > 0 && !moving && s.warn <= 0) pill('◀ QUAY VỀ', s.x + w / 2, s.y - 12);
  });
  v5ob('spikes', (q, s, front) => {
    const y = q.y ?? ground, warn = s.ph === 2, live = s.ph === 0 && s.k >= 1;
    if (front) { if (warn && blinkOn(140)) pill('! CHÔNG SẮP BẬT', q.x + q.w / 2, y - 40, '#f6d27b', '#7a4a1c', 12); return; }
    rr(q.x, y - 4, q.w, 6, 2, live || warn ? '#b8505a' : '#4a3d36');   // rãnh: đỏ khi nguy hiểm
    const k = warn ? .25 + .08 * Math.sin(performance.now() / 25) : s.k;
    for (let x = q.x; x < q.x + q.w - 4; x += 16) {
      const tip = y - 1 - 17 * k; c.fillStyle = live ? '#6c5560' : warn ? '#d9925a' : '#8f8a86'; c.beginPath(); c.moveTo(x, y - 1); c.lineTo(x + 8, tip); c.lineTo(x + 16, y - 1); c.fill();
      if (k > .3) { c.fillStyle = live ? '#9a7f8b' : '#e9b98f'; c.beginPath(); c.moveTo(x + 8, tip); c.lineTo(x + 16, y - 1); c.lineTo(x + 10, y - 1); c.fill(); }
    }
    if (s.k <= 0 && !warn) pill('AN TOÀN', q.x + q.w / 2, y + 26, '#e3f6e6', '#3f7a48');
  });
  v5ob('tgate', (q, s, front) => {
    const r = gateRect(q), closing = s.open && s.t < 1.2;
    if (front) { pill(s.open ? (s.t > 0 ? '⏱ ' + s.t.toFixed(1) + ' s' : '⏱ CHỜ NGƯỜI QUA') : '🔒 ĐÓNG', r.x + r.w / 2, Math.max(r.y + 40, r.y + r.h - 120), closing && blinkOn() ? '#f6d27b' : '#fffaf0', '#3f5e4b', 12); return; }
    rr(r.x - 6, r.y, 6, r.h, 2, '#4a3226'); rr(r.x + r.w, r.y, 6, r.h, 2, '#4a3226');   // khung cửa
    slideGate(q, r, !s.open);   // cùng cánh cửa và cùng kiểu kéo lên như cổng công tắc
  });
  v5ob('fragile', (q, s, front) => {
    if (front) return; const h = q.h || 16;
    if (s.ph === 0) {
      const shake = s.k > .75 ? Math.sin(performance.now() / 30) * 1.2 : 0;
      woodBoard(q.x + shake, q.y, q.w, h, s.k > .75 ? '#9c6a3c' : '#b98552', '#e4b77e');   // gỗ sáng, mảnh hơn bục thường: dễ nhận ra sàn mục
      const n = Math.ceil(s.k * 5); for (let j = 0; j < n; j++) { const x = q.x + 8 + ((j * 37) % (q.w - 16)); line(x, q.y + 1, x + 5, q.y + h * .5, '#4a2f22', 2); line(x + 5, q.y + h * .5, x - 2, q.y + h - 1, '#4a2f22', 2); }
      if (q.slam !== false && !q.safe) oval(q.x + q.w - 7, q.y + h / 2, 2.5, 2.5, '#4a2f22');   // chấm: Slam phá được
    } else if (s.ph === 1) {
      const e = 1 - s.t / .35; c.save(); c.globalAlpha = 1 - e;
      for (const [dx, r] of [[0, -.4], [q.w / 2, .5]]) { c.save(); c.translate(q.x + dx + q.w / 4, q.y + e * 60); c.rotate(r * e); woodBoard(-q.w / 4, 0, q.w / 2 - 2, h, '#9c6a3c', '#e4b77e'); c.restore(); }
      c.restore(); if (s.t > .3) emit('dust', q.x + q.w / 2, q.y + h, 2, { v: 30, life: .5, r: 4, col: '#c9a06b', dx: q.w });
    } else {
      c.save(); c.globalAlpha = .55; c.strokeStyle = '#f3e2c0'; c.lineWidth = 2; c.setLineDash([5, 5]); c.strokeRect(q.x + 1, q.y + 1, q.w - 2, h - 2); c.restore();
      if (q.regrow !== 0) { const k = 1 - s.t / (q.regrow ?? 4); rr(q.x + 4, q.y + h / 2 - 2, (q.w - 8) * k, 4, 2, '#9dd38a'); }
    }
  });
  v5ob('seesaw', (q, s, front) => {
    if (front) return OB0.seesaw(q, s, front);
    const h = q.h || 12, half = q.len / 2;
    c.fillStyle = '#5b3a26'; c.beginPath(); c.moveTo(q.x, q.y + h); c.lineTo(q.x - 24, ground); c.lineTo(q.x + 24, ground); c.fill();   // trụ gỗ
    c.fillStyle = '#8a5a3a'; c.beginPath(); c.moveTo(q.x, q.y + h); c.lineTo(q.x - 6, ground); c.lineTo(q.x - 20, ground); c.fill();
    woodBoard(q.x - half, s.yl, half, h); woodBoard(q.x, s.yr, half, h);
    oval(q.x, Math.max(s.yl, s.yr) + h / 2, 7, 7, '#3f342f'); oval(q.x, Math.max(s.yl, s.yr) + h / 2, 2.6, 2.6, '#c9a06b');   // bản lề
    const upL = s.yl < s.yr - 1, upR = s.yr < s.yl - 1;
    if (upL || (!upL && !upR)) pill('GẤU DẬM ⬇', q.x - half / 2, s.yl - 14);
    if (upR) pill('⬇ DẬM', q.x + half / 2, s.yr - 14);
  });
  v5ob('flood', (q, s, front, E) => {
    const low = q.low ?? ground, W = E.water;
    if (!front) {
      dashLine(q.x, q.high, q.x + q.w, q.high, '#d9534f', 2); pill('MỨC NƯỚC TỐI ĐA', q.x + 70, q.high - 6, '#fffaf0', '#a2553a', 10);
      for (let y = q.high; y < low; y += 20) line(q.x + q.w - 6, y, q.x + q.w, y, '#fffaf0', 2);   // thước đo
      return;
    }
    if (s.ph === 1 && blinkOn(140)) pill('⚠ NƯỚC SẮP DÂNG', q.x + q.w / 2, q.high - 26, '#f6d27b', '#7a4a1c', 12);
    if (s.lv >= ground && s.ph !== 1) return;
    const y = Math.min(s.lv, ground), t = now();
    c.save(); c.globalAlpha = .72; c.fillStyle = lg('flood' + E.id, q.high, ground + 70, [W.top, W.mid, W.deep]); c.fillRect(q.x, y, q.w, H + 20 - y); c.globalAlpha = 1;
    c.strokeStyle = W.foam; c.lineWidth = 3; c.beginPath(); for (let x = q.x; x <= q.x + q.w; x += 10) c.lineTo(x, y + Math.sin(x * .08 + t * 4) * 2.2); c.stroke(); c.restore();
    if (s.ph === 2) arrowTo(q.x + q.w / 2, y - 14, -Math.PI / 2, '#fffaf0', 9);
    if (s.ph === 4) pill('▼ ĐANG RÚT', q.x + q.w / 2, y - 12, '#d9eef0', '#2f6470');
    if (s.ph === 3 && q.hold !== 0) pill('rút sau ' + Math.ceil(s.t) + ' s', q.x + q.w / 2, y - 12, '#d9eef0', '#2f6470');
  });
  // World 2: đá rơi (rocks), bệ đối trọng (counter). Cùng hình học + nhịp cảnh báo như bản cũ, chất liệu hang.
  v5ob('rocks', (q, s, front, E) => {
    const SZ = q.size || 34, top = q.top ?? 0, lanes = rockLanes(q, s), t = now(), x0 = Math.min(...q.lanes) - SZ, x1 = Math.max(...q.lanes) + SZ;
    if (!front) {
      rr(x0, -6, x1 - x0, top + 12, 8, mix(E.rock || '#3a3149', '#ffffff', .12)); rr(x0, top + 1, x1 - x0, 5, 3, '#2a2337');   // gờ đá trên cao
      for (const lx of q.lanes) { c.fillStyle = '#2a2337'; c.beginPath(); c.moveTo(lx - 9, top + 4); c.lineTo(lx + 9, top + 4); c.lineTo(lx, top + 15); c.fill(); }
      if (s.ph === 1 || s.ph === 2) for (const j of lanes) {   // bóng báo trước (đậm dần)
        const lx = q.lanes[j], st = rockStop(q, lx), e = s.ph === 1 ? 1 - s.t / (q.warn ?? 1) : 1;
        c.save(); c.globalAlpha = .22 + .38 * e; oval(lx, st, SZ * .35 + SZ * .45 * e, 4 + 3 * e, '#140f1c'); c.restore();
      }
      return;
    }
    if (q.stop && cond(q.stop)) { pill('🛑 ĐÁ ĐÃ DỪNG', (Math.min(...q.lanes) + Math.max(...q.lanes)) / 2, top + 34, '#e3f6e6', '#3f7a48', 12); return; }
    if (s.ph === 1) for (const j of lanes) { const lx = q.lanes[j]; for (let k = 0; k < 4; k++) { const ph = (t * 1.6 + k * .27 + j * .13) % 1; c.globalAlpha = 1 - ph; oval(lx + Math.sin(k * 7 + j) * 9, top + 8 + ph * 150, 2, 2, '#d9cbe6'); } c.globalAlpha = 1; if (blinkOn(150)) pill('!', lx, top + 48, '#f6d27b', '#7a4a1c', 14); }
    if (s.ph === 2) for (const j of lanes) {
      const lx = q.lanes[j], y = rockY(q, s, j);
      c.save(); c.globalAlpha = .8; rr(lx - 1.5, y - 30, 3, 24, 2, '#f39a5b'); c.restore();   // vệt rơi (mockup)
      c.beginPath(); c.moveTo(lx - SZ / 2 + 3, y + SZ * .35); c.lineTo(lx - SZ * .2, y + 2); c.lineTo(lx + SZ * .3, y + 4); c.lineTo(lx + SZ / 2 - 2, y + SZ * .55); c.lineTo(lx + SZ * .15, y + SZ - 2); c.lineTo(lx - SZ * .35, y + SZ - 4); c.closePath();
      c.fillStyle = '#5d4a64'; c.fill(); c.strokeStyle = '#3b2e42'; c.lineWidth = 2; c.stroke(); oval(lx - SZ * .1, y + SZ * .3, SZ * .16, SZ * .08, '#8a7598');
    }
    if (s.ph === 3) { const e = 1 - s.t / .35; for (const j of lanes) { const lx = q.lanes[j], st = rockStop(q, lx); c.save(); c.globalAlpha = 1 - e; for (let k = -2; k <= 2; k++) oval(lx + k * (8 + e * 14), st - 4 - Math.abs(k) * e * 10, 4, 3, '#5d4a64'); c.restore(); } }
  });
  v5ob('counter', (q, s, front) => {
    if (front) return;
    const h = q.h || 14, py = q.pulley ?? 30, ax = q.a.x + q.a.w / 2, bx = q.b.x + q.b.w / 2;
    for (const [x, y0, y1] of [[ax, q.a.y + (q.min ?? -1) * q.a.d, q.a.y + q.a.d], [bx, q.b.y - (q.min ?? -1) * q.b.d, q.b.y - q.b.d]]) dashLine(x, Math.min(y0, y1), x, Math.max(y0, y1) + h, '#ffffff38', 2);   // hành trình
    line(ax, py - 12, bx, py - 12, '#4a3226', 6); line(ax, py - 13, bx, py - 13, '#8a5a3a', 2);   // xà treo
    line(ax, s.ya, ax, py, '#d9b583', 3); line(bx, s.yb, bx, py, '#d9b583', 3);   // dây
    for (const x of [ax, bx]) { oval(x, py, 13, 13, '#3f342f'); oval(x, py, 9, 9, '#8a7a6a'); oval(x, py, 3.5, 3.5, '#d9b583'); }   // ròng rọc
    woodBoard(q.a.x, s.ya, q.a.w, h); woodBoard(q.b.x, s.yb, q.b.w, h);
    const i = obCfg().indexOf(q), la = obLoad(i, 0), lb = obLoad(i, 1);
    if (la || lb) pill('⚖ ' + la + ' : ' + lb, (ax + bx) / 2, py + 24);
    if (s.lock) pill('🔒 CHỐT', (ax + bx) / 2, py + 48);
  });
  // ---- Vật cản World 3–4 có kind/skin (bè băng, bè gỗ, băng mỏng, bè nổi): vẽ V5, logic hiển thị (chìm, quá tải, thanh chờ) như bản cũ ----
  const iceBlock0 = iceBlock;
  iceBlock = function (x, y, w, h, r = 5, body) { return envOf() ? iceV5(x, y, w, h, r, body === ICE_C || !body ? '#bfe9f6' : body) : iceBlock0(x, y, w, h, r, body); };   // bè băng, băng mỏng, nhũ băng cắm
  const mover0 = OBD.mover;
  OBD.mover = (q, s, front) => {
    if (!envOf() || q.kind !== 'raft' || front || s.gone > 0) return mover0(q, s, front);
    const h = q.h || 14, w = q.w, ax = q.a[0], ay = q.a[1], bx = q.b[0], by = q.b[1], moving = s.t !== s.goal && !(q.mode === 'auto' && s.wait > 0);
    const sh = s.sk > 0 ? Math.sin(performance.now() / 30) * 2 : 0;
    if (L.world === 4 && q.a[1] === q.b[1]) {   // World 4: vệt sóng kéo sau bè, bọt trắng hai mép
      const dir = Math.sign(s.x - s.px), tm = motionOn() ? now() : 0; c.save();
      if (dir) for (let n = 0; n < 4; n++) { const u = (tm * 1.6 + n / 4) % 1; c.globalAlpha = .5 * (1 - u); line((dir > 0 ? s.x : s.x + w) - dir * (6 + u * 46), s.y + 17 + n % 2 * 5, (dir > 0 ? s.x : s.x + w) - dir * (24 + u * 60), s.y + 17 + n % 2 * 5, '#effffb', 2.5); }
      c.globalAlpha = .6; for (const u of [0, w]) oval(s.x + u, s.y + 15 + S(tm * 3 + u) * .8, 9, 2.6, '#effffb');
      for (const p of [bear, tiger]) if (!p.dead && p.grounded && p.motion && p.motion.impact > .06 && p.on >= 0 && obCfg()[p.on >> 3] === q) {   // vừa đáp xuống bè: nước bắn hai bên
        const u = 1 - Math.min(1, p.motion.impact / .25); c.globalAlpha = .8 * (1 - u); for (const e of [-1, 1]) for (let n = 1; n < 4; n++) oval((e < 0 ? s.x : s.x + w) + e * u * n * 9, s.y + 12 - S(u * Math.PI) * (6 + n * 6), 2.6, 2.6, '#effffb');
      }
      c.restore();
    }
    c.save(); if ((s.sk > 0 || s.warn > 0) && !blinkOn(90)) c.globalAlpha = .55;
    plank(s.x + sh, s.y, w, h + 2); for (const u of [.2, .8]) rr(s.x + sh + w * u - 3, s.y - 1, 6, h + 4, 2, '#e2cf9a');   // bè gỗ (mockup W4-02) + dây buộc
    c.restore();
    if (s.sk > 0) badge('⚠ QUÁ TẢI', s.x + w / 2, s.y - 14, '#f6d27b', '#7a4a1c');
    if (moving) { const ang = Math.atan2((s.goal ? by : ay) - s.y, (s.goal ? bx : ax) - s.x); arrowTo(s.x + w / 2 + Math.cos(ang) * (w / 2 + 12), s.y + h / 2, ang, '#3f7466'); }
    if (s.board > 0) { const k = 1 - s.board / (q.ride || 1); rr(s.x + 8, s.y + h + 6, (w - 16) * k, 4, 2, '#3f7466'); }
    if (q.mode === 'auto') text('BÈ TRÔI ⟷', (ax + bx + w) / 2, Math.min(ay, by) - 26, 12, '#35594e', 'center');
  };
  const tank0 = OBD.tank;
  OBD.tank = (q, s, front) => {
    tank0(q, s, front);
    if (envOf() && !front && q.float) { const f = q.float, fx = f.x ?? q.x + 1, fw = f.w ?? q.w - 2; plank(fx, s.lv - 6, fw, 12); }   // bè nổi: cùng tấm ván mockup, đè đúng chỗ bản cũ
  };
  // ---- Phase 8b: tia sáng / dòng nước, bánh xoay, sàn mục World 4, cờ gió. Chỉ lớp sau (front vẫn vẽ như bản cũ); vị trí, nhãn, trạng thái như cũ ----
  const NAVY = '#2d3a5c';
  const beam0 = OBD.beam;
  OBD.beam = (q, s, front) => {
    if (!envOf() || front) return beam0(q, s, front);
    const t = performance.now() / 1000, [sx, sy] = q.src;
    if (q.skin === 'flow') {   // World 4: ống xả gỗ-đá, ngã rẽ là van gỗ, đầu nhận là bánh xe nước (mockup W4-02)
      rr(sx - 32, sy - 12, 32, 24, 6, '#45405a'); rr(sx - 32, sy - 12, 32, 6, 3, '#7d7896'); rr(sx - 6, sy - 16, 12, 32, 4, '#6b3a2c'); rr(sx - 6, sy - 16, 4, 32, 2, '#a65d3a');
      pill('ỐNG XẢ', sx - 14, sy - 22, '#fff6e0', '#35594e', 10);
      (q.mirrors || []).forEach(m => { const o = mirrorOri(m); oval(m.x, m.y, 16, 16, '#6b3a2c'); oval(m.x, m.y, 13, 13, '#e9d6b0'); line(m.x - 11, o ? m.y - 11 : m.y + 11, m.x + 11, o ? m.y + 11 : m.y - 11, '#6b3a2c', 6); oval(m.x, m.y, 3, 3, '#eaa86a'); });
      (q.recv || []).forEach((r, j) => {
        const lit = (s.lit >> j) & 1 || s.ok, a = lit ? t * 3 : 0;
        c.save(); c.strokeStyle = '#8a4a2c'; c.lineWidth = 5; c.beginPath(); c.arc(r.x, r.y, 17, 0, Math.PI * 2); c.stroke(); c.restore();
        for (let k = 0; k < 6; k++) { const b = a + k * Math.PI / 3; line(r.x, r.y, r.x + Math.cos(b) * 17, r.y + Math.sin(b) * 17, '#a65d3a', 3); }
        oval(r.x, r.y, 6, 6, lit ? '#f6a43a' : '#c9b79a'); pill('BÁNH XE', r.x, r.y + 32, '#fff6e0', '#35594e', 10);
      });
      return;
    }
    const on = !q.on || cond(q.on);   // World 3: lồng đèn nguồn, gương là thanh băng viền xanh đậm, đầu nhận là pha lê
    rr(sx - 14, sy - 14, 28, 28, 8, NAVY); rr(sx - 10, sy - 10, 20, 20, 6, on ? '#f6a43a' : '#8b8f99'); rr(sx - 5, sy - 7, 10, 14, 4, on ? '#fff1c2' : '#c4c8cf');
    if (!on) text('🔒', sx, sy - 20, 12, '#eef6f9', 'center');
    (q.mirrors || []).forEach(m => {
      const o = mirrorOri(m), d = 14; c.save(); c.globalAlpha = .25; oval(m.x, m.y, 16, 16, '#ffffff'); c.restore();
      line(m.x - d, o ? m.y - d : m.y + d, m.x + d, o ? m.y + d : m.y - d, NAVY, 8); line(m.x - d, o ? m.y - d : m.y + d, m.x + d, o ? m.y + d : m.y - d, '#eef8ff', 4); oval(m.x, m.y, 2.5, 2.5, NAVY);
    });
    (q.recv || []).forEach((r, j) => {
      const lit = (s.lit >> j) & 1 || s.ok;
      c.save(); c.globalAlpha = lit ? .35 + .15 * Math.sin(t * 5) : .18; oval(r.x, r.y, 22, 22, lit ? '#ffe28a' : '#ffffff'); c.restore();
      tri(r.x, r.y - 17, r.x + 12, r.y, r.x - 12, r.y, NAVY); tri(r.x - 12, r.y, r.x + 12, r.y, r.x, r.y + 15, NAVY);
      tri(r.x, r.y - 14, r.x + 9, r.y, r.x - 9, r.y, lit ? '#ffe07a' : '#c5ecf6'); tri(r.x - 9, r.y, r.x + 9, r.y, r.x, r.y + 12, lit ? '#e9b949' : '#86c7da');
    });
  };
  const dial0 = OBD.dial;
  OBD.dial = (q, s, front) => {
    const E = envOf(); if (!E || front) return dial0(q, s, front);
    const y = q.y ?? ground, cx = q.x + q.w / 2, n = q.n || 2, ok = s.v === (q.ok ?? 1), nm = q.names ? q.names[s.v] : 'NẤC ' + (s.v + 1);
    const who = (q.who === 'tiger' ? '🐯' : q.who === 'bear' ? '🐻' : '') + ' BƯỚC LÊN ĐỂ XOAY';
    if (L.world === 4) {   // van tay quay trên cọc gỗ (mockup W4-01: cần gạt núm cam)
      rr(q.x, y - 7, q.w, 9, 4, '#6b3a2c'); rr(q.x + 1, y - 7, q.w - 2, 3, 2, '#eaa86a'); rr(cx - 3, y - 34, 6, 30, 2, '#6b3a2c');
      const a0 = s.v * Math.PI / n; c.save(); c.strokeStyle = '#c0533b'; c.lineWidth = 4; c.beginPath(); c.arc(cx, y - 34, 17, 0, Math.PI * 2); c.stroke(); c.restore();
      for (let k = 0; k < 4; k++) { const a = a0 + k * Math.PI / 2; line(cx, y - 34, cx + Math.cos(a) * 17, y - 34 + Math.sin(a) * 17, '#c0533b', 3); }
      oval(cx, y - 34, 5, 5, '#f6a43a');
    } else {   // World 3: đĩa băng kem viền xanh đậm, chấm nấc, kim
      rr(q.x, y - 7, q.w, 9, 4, ok ? '#8fc6a0' : '#bfe9f6'); rr(q.x + 1, y - 7, q.w - 2, 3, 2, '#ffffff');
      oval(cx, y - 34, 20, 20, ok ? '#5f9c74' : NAVY); oval(cx, y - 34, 17, 17, '#f4fbff');
      for (let k = 0; k < n; k++) { const a = -Math.PI / 2 + k * Math.PI * 2 / n; oval(cx + Math.cos(a) * 12, y - 34 + Math.sin(a) * 12, 2.5, 2.5, k === s.v ? NAVY : '#a9c2cc'); }
      const a = -Math.PI / 2 + s.v * Math.PI * 2 / n; line(cx, y - 34, cx + Math.cos(a) * 11, y - 34 + Math.sin(a) * 11, NAVY, 4);
    }
    lblKeep++; try { pill(nm, cx, y - 60, '#fff6e0', ok && L.world !== 4 ? '#3f7a52' : '#35594e', 11); } finally { lblKeep--; }   // nấc đang chọn là trạng thái (đối chiếu bảng mã), không phải nhãn gợi ý
    pill(who, cx, y + 24, '#fff6e0', '#35594e', 10);
  };
  const heartSeen = { lvl: -1, out: false };
  OBD.latch = (q, s, front) => {   // trái tim con đập (W4-05): bốn bước sáng dần quanh lõi nước; đủ thì lõi vàng tỏa sóng và thả hoa đăng
    if (!envOf() || q.skin !== 'heart' || front) return;
    const t = motionOn() ? now() : 0, on = s.out, x = q.x, y = q.y, n = q.steps.length, done = q.steps.map((e) => on || !!cond(e)), k = done.filter(Boolean).length / n;
    if (heartSeen.lvl === index && on && !heartSeen.out) { emit('spark', x, y, 40, { spread: PI2, v: 210, life: 1.3, r: 3, col: '#ffe08a' }); emit('heart', x, y, 5, { v: 70, life: 1.6, r: 8, col: '#ff9fb0' }); }
    heartSeen.lvl = index; heartSeen.out = on;
    glowAt(x, y, 70 + 10 * S(t * 2.4), on ? '#ffd27a' : k ? '#7fd8e6' : '#5a6aa0');
    if (on) for (let r = 0; r < 3; r++) { const u = (t * .45 + r / 3) % 1; c.save(); c.globalAlpha = .5 * (1 - u); c.strokeStyle = '#ffe9b0'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 34 + u * 90, 0, PI2); c.stroke(); c.restore(); }
    oval(x, y, 35, 35, '#5d6a5c'); oval(x, y, 31, 31, '#2a3054');
    done.forEach((v, j) => { c.strokeStyle = v ? '#ffd76a' : '#6d79a0'; c.lineWidth = v ? 7 : 4; c.beginPath(); c.arc(x, y, 33, -Math.PI / 2 + j * PI2 / n + .12, -Math.PI / 2 + (j + 1) * PI2 / n - .12); c.stroke(); });
    heart(x, y + 9, 2.1 + .5 * k + .12 * S(t * (on ? 6 : 3)), on ? '#ffb45c' : mix('#4c6fa8', '#7fe3ee', k));
  };
  const fragile0 = OBD.fragile;
  OBD.fragile = (q, s, front) => {   // sàn mục World 4: tấm ván bạc màu có rêu (khác tấm ván cam chắc chắn)
    if (!envOf() || !q.skin || L.world !== 4) return fragile0(q, s, front);
    if (q.skin === 'lily') {   // lá sen nổi trên mặt đầm: trũng dần khi có người đứng, viền đỏ khi sắp chìm; đã chìm thì còn vành nước chờ mọc lại
      if (front) return;
      const cx = q.x + q.w / 2, dip = s.ph === 0 ? s.k * 5 : 0, y = q.y + 4 + dip + (motionOn() && s.ph === 0 && !s.k ? S(now() * 1.4 + q.x) : 0);
      if (s.ph !== 0) { const k = s.ph === 1 ? 1 : Math.max(0, Math.min(1, 1 - s.t / (q.regrow ?? 4))); c.save(); c.globalAlpha = .55; c.strokeStyle = '#d9f4ec'; c.lineWidth = 2; c.beginPath(); c.ellipse(cx, q.y + 5, q.w * .5 * (.35 + .65 * k), 5, 0, 0, PI2); c.stroke(); c.restore(); return; }
      oval(cx, y + 4, q.w * .53, 8, '#1f5a4a66'); oval(cx, y + 1.5, q.w * .52, 8, s.k > .6 ? '#a9553f' : '#2f7a55'); oval(cx, y, q.w * .5, 7, '#58ab6f'); oval(cx - q.w * .1, y - 1.5, q.w * .28, 3, '#86cf8c');
      for (const u of [-.36, -.14, .14, .36]) line(cx, y, cx + q.w * u, y + (u < 0 ? -3 : 3), '#3d8a5a', 1.5); return;
    }
    const p0 = window.plank; window.plank = (x, y, w, h) => { rr(x, y, w, h, Math.min(6, h / 2), '#5a4a3a'); rr(x, y, w, h - 3, Math.min(6, h / 2), '#8f7a5c'); rr(x + 2, y, w - 4, Math.min(4, h / 2), 2, '#b8a47e'); };
    try { fragile0(q, s, front); } finally { window.plank = p0; }
  };
  const wind0 = OBD.wind;
  OBD.wind = (q, s, front) => {   // cờ gió World 3: cột gỗ, cờ đỏ có sọc trắng; nhãn trên nhãn nền kem
    if (envOf() && q.skin === 'current') {   // dòng nước xiết World 4: dải nước đậm hơn, vệt sóng trắng có bóng, mũi tên kem chỉ hướng; nhịp + vùng như bản cũ
      const d = Math.sign(q.fx) || 1, now = performance.now() / 1000, base = q.y + q.h;   // đáy dòng nước: mặt đất, lòng ống trên cao hoặc dưới mặt hồ
      if (!front) {
        c.save(); c.globalAlpha = s.on ? .28 : .12; rr(q.x, base - 46, q.w, 46, 10, '#4f9fb3'); c.restore();
        pill(s.on ? 'NƯỚC XIẾT' : 'NƯỚC ÊM', q.x + q.w / 2, base - 58, '#fff6e0', s.on ? '#2f6470' : '#4f6b50', 11);
        if (q.cycle && s.t > 0) { const T = s.on ? q.cycle[0] : q.cycle[1], cx = q.x + q.w / 2; rr(cx - 20, base - 50, 40, 4, 2, '#d6e2e8'); rr(cx - 20, base - 50, 40 * Math.min(1, s.t / T), 4, 2, s.on ? '#2f8aa0' : '#5f9a6a'); }
        return;
      }
      if (!s.on) return;
      for (let k = 0; k < 12; k++) {
        const u = ((k * .137 + now * Math.abs(q.fx) / q.w * .9) % 1), x = d > 0 ? q.x + u * q.w : q.x + q.w - u * q.w, y = base - 8 - ((k * 13) % 34);
        line(x, y + 1.5, x - d * 28, y + 1.5, 'rgba(45,58,92,.3)', 4); line(x, y, x - d * 28, y, '#f4fdff', 3);
        if (k % 4 === 0) { tri(x + d * 12, y, x + d * 2, y - 7, x + d * 2, y + 7, NAVY); tri(x + d * 9.5, y, x + d * 3.5, y - 4.5, x + d * 3.5, y + 4.5, '#fff6e0'); }
      }
      return;
    }
    if (!envOf() || front || q.skin !== 'flag') return wind0(q, s, front);
    const now = performance.now() / 1000, d = Math.sign(q.fx) || 1, px = d < 0 ? q.x + q.w - 18 : q.x + 18, top = q.flagY ?? Math.min(ground - 150, q.y + q.h - 150), foot = q.poleTo ?? ground;
    if (s.on) { c.save(); c.globalAlpha = .07; rr(q.x, q.y, q.w, q.h, 0, '#6aa0b0'); c.restore(); }
    rr(px - 4, top, 8, foot - top, 3, '#6b3a2c'); rr(px - 4, top, 3, foot - top, 2, '#a65d3a'); oval(px, top, 6, 6, '#f6a43a');
    c.fillStyle = s.on ? '#e0544a' : '#c98a86'; c.beginPath();
    if (s.on) { const f = Math.sin(now * 12) * 5; c.moveTo(px, top + 4); c.quadraticCurveTo(px + d * 22, top + 4 + f, px + d * 46, top + 12); c.lineTo(px + d * 44, top + 26); c.quadraticCurveTo(px + d * 22, top + 28 - f, px, top + 30); }
    else { c.moveTo(px, top + 4); c.lineTo(px + d * 10, top + 8); c.lineTo(px + d * 6, top + 44); c.lineTo(px, top + 40); }
    c.closePath(); c.fill();
    if (s.on) line(px + d * 4, top + 17, px + d * 40, top + 19 + Math.sin(now * 12) * 2, '#ffffff', 3); else line(px + d * 3, top + 12, px + d * 5, top + 34, '#ffffff', 2);
    pill(s.on ? 'GIÓ GIẬT' : 'LẶNG GIÓ', px, top - 12, '#fff6e0', s.on ? '#8a3b2b' : '#4f6b50', 11);
    if (q.cycle && s.t > 0) { const T = s.on ? q.cycle[0] : q.cycle[1]; rr(px - 20, top - 6 + 4, 40, 4, 2, '#d6e2e8'); rr(px - 20, top - 2, 40 * Math.min(1, s.t / T), 4, 2, s.on ? '#d9534f' : '#5f9a6a'); }
  };
  // ---- Phase 12: nhũ băng, cầu tuyết (World 3), nhãn bùn / hồ trên nền kem. Cùng trạng thái, vị trí, kích thước như bản cũ ----
  v5ob('icicle', (q, s, front) => {   // nhũ băng: viền xanh đậm, mặt sáng, nửa phải bóng, vệt sáng; gờ băng trên trần
    const w = q.w, x = q.x, len = q.len, body = q.step ? '#9fd4e6' : '#e6f7fc';
    const edge = L.cave || worldOf(L).theme.cave ? '#7fd3ee' : NAVY;   // hang tối (W3-02): viền xanh sáng, viền đậm sẽ lẫn vào nền
    const spike = (cx, y, hw, l) => {
      c.save(); c.beginPath(); c.moveTo(cx - hw, y); c.lineTo(cx + hw, y); c.lineTo(cx, y + l); c.closePath(); c.fillStyle = body; c.fill();
      c.lineJoin = 'round'; c.lineWidth = 2.5; c.strokeStyle = edge; c.stroke();
      c.beginPath(); c.moveTo(cx + hw * .15, y + 1); c.lineTo(cx + hw - 1.5, y + 1); c.lineTo(cx, y + l - 3); c.closePath(); c.fillStyle = 'rgba(80,140,185,.32)'; c.fill(); c.restore();
      line(cx - hw * .45, y + 4, cx - hw * .08, y + l * .62, '#ffffff', 2);
    };
    if (!front) {
      rr(x - w / 2 - 10, q.top - 12, w + 20, 14, 6, edge); rr(x - w / 2 - 8, q.top - 11, w + 16, 10, 5, '#e6f7fc');
      if (s.ph === 1) { const ly = iceLand(q); c.save(); c.globalAlpha = .35 + .15 * Math.sin(performance.now() / 90); oval(x, ly, w * .65, 4.5, NAVY); c.restore(); }
      if (s.ph === 3) { iceV5(x - w / 2, s.y, w, len, 4, '#a9d6e4'); for (let yy = s.y + 18; yy < s.y + len - 6; yy += 22) line(x - w / 2 + 5, yy, x + w / 2 - 5, yy, '#6fa6c0', 2); }
      return;
    }
    if (s.ph <= 2) {
      const sh = s.ph === 1 ? Math.sin(performance.now() / 25) * 2 : 0, y = s.ph === 2 ? s.y : q.top; spike(x + sh, y, w / 2, len);
      if (q.step && s.ph === 0) pill('BẬC', x, y + len + 18, '#fff6e0', NAVY, 10);
      if (s.ph === 1 && blinkOn(120)) badge('!', x, y + len + 20, '#f6d27b', '#7a4a1c');
    } else if (s.ph === 5) { const k = 1 - s.t / (q.regrow ?? 2.5); if (k > .05) spike(x, q.top, w / 2 * k, len * k); }
    else OB0.icicle(q, s, front);   // vỡ tan: mảnh băng như bản cũ
  });
  v5ob('snowball', (q, s, front) => {   // cầu tuyết: viền xanh đậm, bóng nửa dưới, đốm lăn theo quãng đường; nhãn ĐẨY trên nền kem
    if (front || s.ph === 2) return;
    const r = q.r, cx = s.x + r, cy = s.y + r, a = (s.x - q.x) / r;
    oval(cx, s.y + 2 * r + 1, r * .85, 3.5, 'rgba(45,58,92,.18)'); oval(cx, cy, r + 2, r + 2, NAVY); oval(cx, cy, r, r, '#ffffff');
    c.save(); c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.clip(); oval(cx + r * .35, cy + r * .45, r * .95, r * .8, '#d8eaf2'); c.restore();
    for (let k = 0; k < 3; k++) { const b = a + k * 2.1; oval(cx + Math.cos(b) * r * .5, cy + Math.sin(b) * r * .5, r * .15, r * .11, '#c4dbe6'); }
    oval(cx - r * .38, cy - r * .42, r * .24, r * .15, '#ffffff');
    if (!s.vx && !s.out) pill('🐻 ĐẨY', cx, s.y - 10, '#fff6e0', NAVY, 11);
  });
  const baseMud = drawMud, baseLakes = drawLakes, mudX = new Map();
  drawMud = function () {
    if (!envOf()) return baseMud();
    hideLbl = /^BÙN LẦY$/; try { baseMud(); } finally { hideLbl = null; }
    if (motionOn()) for (const p of [bear, tiger]) {   // bùn bắn nhẹ theo bước chân + dấu chân lún
      if (p.dead || !p.grounded || (p === tiger && riding) || Math.abs(p.y + p.h - ground) > 2) continue; const cx = p.x + p.w / 2;
      if (!(L.mud || []).some((m) => cx > m.x && cx < m.x + m.w)) continue;
      const ph = Math.abs(S(p.x * .09)), d = p.face || 1; c.save(); c.globalAlpha = .7; for (const u of [14, 30, 46]) { const fx = cx - d * u - (((cx - d * u) % 16) + 16) % 16 + 8; oval(fx, ground + 1, 6, 2, '#3c2d20'); }
      if (Math.abs(p.x - (mudX.get(p) ?? p.x)) > .05) for (const u of [-1, 0, 1]) oval(cx - d * (12 + ph * 8) + u * 6, ground - 3 - ph * (9 + u * 3), 2.4, 2.4, '#7a5f45'); c.restore(); mudX.set(p, p.x);
    }
    for (const m of L.mud || []) if (m.w >= 140 && vis(m.x, m.x + m.w)) pill('BÙN LẦY', m.x + m.w / 2, ground + 30, '#fff6e0', '#5a4633', 12);
  };
  drawLakes = function () {
    if (!envOf()) return baseLakes();
    hideLbl = /^(HỒ BĂNG LẠNH|NƯỚC ĐẦM SÂU)$/; try { baseLakes(); } finally { hideLbl = null; }
    for (const q of L.lakes || []) if (q.w >= 110 && vis(q.x, q.x + q.w)) pill(L.world === 4 ? 'NƯỚC ĐẦM SÂU' : 'HỒ BĂNG LẠNH', q.x + q.w / 2, ground + 58, '#fff6e0', '#2f6470', 12);
  };
  // ---- Phase 10: vật phẩm, rương, hộp, vết nứt, biển cửa khu (mọi World có cảnh V5). Cùng vị trí / kích thước / trạng thái như bản cũ ----
  const drawItem0 = drawItem;
  drawItem = function (it, t) {
    if (!envOf() || !['crystal', 'chest', 'piece', 'coin', 'flake', 'flakeBig', 'lotus'].includes(it.kind)) return drawItem0(it, t);
    const [a, b] = ITEM_COL[it.kind], x = it.x, y = it.y + (it.kind === 'chest' ? 0 : Math.sin(t * 3 + it.x * .05) * 3);
    if (it.kind === 'chest') {   // rương gỗ: thân cam, nắp nâu đậm, đai + khoá vàng; nhãn GẤU + HỔ trên nền kem
      const r = itemRect(it); rr(r.x, r.y + 8, r.w, r.h - 8, 6, '#6b3a2c'); rr(r.x + 2, r.y + 10, r.w - 4, r.h - 13, 5, '#a65d3a');
      for (const u of [.25, .75]) rr(r.x + r.w * u - 2, r.y + 9, 4, r.h - 10, 1, '#6b3a2c');
      rr(r.x - 2, r.y, r.w + 4, 14, 6, '#6b3a2c'); rr(r.x, r.y + 1, r.w, 6, 4, '#eaa86a'); rr(x - 5, r.y + 9, 10, 11, 3, '#f6a43a'); oval(x, r.y + 15, 1.6, 2.2, '#6b3a2c');
      pill('GẤU + HỔ', x, r.y - 6, '#fff6e0', '#8a4a1c', 11); return;
    }
    c.save(); c.globalAlpha = .2; oval(x, y, 19, 19, '#ffffff'); c.restore();   // vòng sáng như pha lê mockup
    if (it.kind === 'crystal') {   // pha lê nhặt: viền xanh đậm, mặt trên sáng, vệt bóng
      tri(x, y - 17, x + 12, y, x - 12, y, NAVY); tri(x - 12, y, x + 12, y, x, y + 15, NAVY);
      tri(x, y - 14, x + 9, y, x - 9, y, a); tri(x - 9, y, x + 9, y, x, y + 12, b); line(x - 3, y - 9, x - 6, y - 2, '#ffffff', 2);
    } else if (it.kind === 'coin') {   // xu: viền nâu, mặt vàng, lõi cam, ✦
      oval(x, y, 12.5, 12.5, '#8a4a1c'); oval(x, y, 11, 11, '#ffcf5c'); oval(x, y, 7, 7, '#f0a63a'); text('✦', x, y + 5, 11, '#fff6d6', 'center');
    } else if (it.kind === 'flake' || it.kind === 'flakeBig') {   // bông tuyết: đĩa kem viền xanh đậm, bông xanh
      const r = it.kind === 'flake' ? 10 : 14; oval(x, y, r + 4, r + 4, NAVY); oval(x, y, r + 2.5, r + 2.5, '#f4fbff'); flakeIcon(x, y, r, '#3f8fb5');
    } else if (it.kind === 'lotus') {   // hoa sen: lá xanh viền đậm, cánh hồng viền mận, nhuỵ vàng
      oval(x, y + 8, 15, 5.5, '#35594e'); oval(x, y + 7, 13.5, 4.3, '#6fae78');
      for (const [dx, dy, r] of [[-7, 1, .6], [7, 1, -.6], [0, -3, 0]]) { c.save(); c.translate(x + dx, y + dy); c.rotate(r); c.beginPath(); c.ellipse(0, 0, 5, 10, 0, 0, Math.PI * 2); c.fillStyle = '#f6b3c8'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#a8466a'; c.stroke(); c.restore(); }
      oval(x, y + 2, 4, 3, '#ffd66b');
    } else {   // mảnh ghép bí mật: thẻ vàng viền nâu, dấu ?
      rr(x - 13, y - 13, 26, 26, 6, '#8a4a1c'); oval(x + 13, y, 6, 6, '#8a4a1c'); oval(x, y - 13, 6, 6, '#8a4a1c');
      rr(x - 11, y - 11, 22, 22, 5, a); oval(x + 12, y, 4.5, 4.5, a); oval(x, y - 12, 4.5, 4.5, a); text('?', x, y + 6, 15, '#8a4a1c', 'center');
    }
    if (it.who === 'bear' || it.who === 'tiger') text(it.who === 'bear' ? '🐻' : '🐯', x + 13, y - 13, 11, '#526950', 'center');
  };
  function crate(q, bands) {   // hộp gỗ: khung nâu đậm, ván cam, nẹp chéo (hộp) hoặc đai ngang (thùng World 4)
    rr(q.x, q.y, q.w, q.h, 5, '#6b3a2c'); rr(q.x + 3, q.y + 3, q.w - 6, q.h - 6, 3, '#c98a52'); rr(q.x + 3, q.y + 3, q.w - 6, 4, 2, '#eaa86a');
    if (bands) { for (const u of [.2, .8]) rr(q.x, q.y + q.h * u - 3, q.w, 6, 2, '#6b3a2c'); rr(q.x + q.w / 2 - 8, q.y + q.h / 2 - 6, 16, 12, 3, '#f6a43a'); }
    else { line(q.x + 7, q.y + 7, q.x + q.w - 7, q.y + q.h - 7, '#8a4a2c', 4); line(q.x + q.w - 7, q.y + 7, q.x + 7, q.y + q.h - 7, '#8a4a2c', 4); }
    for (const [dx, dy] of [[5, 5], [q.w - 5, 5], [5, q.h - 5], [q.w - 5, q.h - 5]]) oval(q.x + dx, q.y + dy, 1.8, 1.8, '#3d241e');
  }
  const drawBoxes0 = drawBoxes;
  drawBoxes = function () {
    if (!envOf()) return drawBoxes0();
    [boxObj, ...(typeof xb !== 'undefined' ? xb : [])].forEach((q, j) => {
      if (!q) return; const sk = j > 0 && L.boxes && L.boxes[j - 1] && L.boxes[j - 1].skin;
      if (sk === 'crystal') { iceBlock(q.x, q.y, q.w, q.h, 8, '#a9dbe8'); tri(q.x + q.w / 2, q.y + 8, q.x + q.w - 12, q.y + q.h / 2, q.x + 12, q.y + q.h / 2, '#e6f8fd'); tri(q.x + 12, q.y + q.h / 2, q.x + q.w - 12, q.y + q.h / 2, q.x + q.w / 2, q.y + q.h - 8, '#7fc3d6'); return; }
      crate(q, sk === 'crate');
    });
  };
  const drawCracks0 = drawCracks;
  drawCracks = function (T) {
    const E = envOf(); if (!E) return drawCracks0(T);
    (L.cracks || []).forEach((q, i) => {
      if (crkOn[i] || !vis(q.x, q.x + q.w)) return; const ic = !!T.snow;
      if (ic) { iceV5(q.x, q.y, q.w, q.h, 4, '#bfe9f6'); } else { const [a, b, d] = E.stone || ['#5d566e', '#a59cb8', '#45405a']; rr(q.x, q.y, q.w, q.h, 4, d); rr(q.x, q.y, q.w, q.h - 2, 4, a); rr(q.x + 1, q.y, q.w - 2, 3, 2, b); }
      const k = ic ? '#4f8ea2' : '#f4e7c8';   // vết nứt sáng trên đá tối (bản cũ: nâu trên vàng)
      strokeP('M' + (q.x + q.w * .2) + ' ' + (q.y + 2) + ' L' + (q.x + q.w * .3) + ' ' + (q.y + q.h * .5) + ' L' + (q.x + q.w * .35) + ' ' + (q.y + q.h - 2), k, 2);
      strokeP('M' + (q.x + q.w * .65) + ' ' + (q.y + 2) + ' L' + (q.x + q.w * .6) + ' ' + (q.y + q.h * .5) + ' L' + (q.x + q.w * .55) + ' ' + (q.y + q.h - 2), k, 2);
      if (ic) pill('GẤU DẬM', q.x + q.w / 2, q.y - 8, '#fff6e0', '#476f7f', 11);
    });
  };
  const drawPassSigns0 = drawPassSigns;
  drawPassSigns = function () {   // biển cửa khu: cọc gỗ + bảng kem viền gỗ; đã qua: bảng xanh nhạt
    if (!envOf()) return drawPassSigns0();
    (L.pass || []).forEach((x, i) => {
      if (!vis(x - 40, x + 40)) return; const hit = psHit[i];
      rr(x - 3, ground - 58, 6, 56, 2, '#6b3a2c'); rr(x - 3, ground - 58, 2, 56, 1, '#a65d3a');
      rr(x - 37, ground - 77, 74, 26, 8, FRAME); rr(x - 34, ground - 74, 68, 20, 6, hit ? '#d6ead0' : CARD);
      text(hit ? '✓ QUA KHU' : 'CỬA KHU →', x, ground - 60, 10, hit ? '#3f7a52' : '#35594e', 'center');
    });
  };
  // mật mã gốc cây (code): cùng bố cục bản cũ; thẻ kem viền gỗ, chữ trên nền sáng
  const CARD = '#fff6e0', FRAME = '#8a5a3a';
  // ---- Phase 9: mini game (biển vào + đấu trường) theo mockup: thẻ kem viền gỗ, chữ trên nền kem, bảng nhớ thẻ xanh đậm,
  // ô vàng, cờ cam cột kem, ô băng có mép trắng. Cùng vị trí, cùng dữ liệu (mn / ledger) như bản cũ; chỉ đổi cách vẽ ----
  const drawMiniOne0 = drawMiniOne, MINK = '#35594e', GOLD = '#ffcf5c';
  const lab = (s, x, y, fg = MINK, z = 11) => pill(s, x, y, '#fff6e0', fg, z);
  function bench(x) { rr(x + 4, ground - 14, 52, 6, 3, '#a65d3a'); rr(x + 8, ground - 8, 4, 8, 1, '#6b3a2c'); rr(x + 48, ground - 8, 4, 8, 1, '#6b3a2c'); }
  drawMiniOne = function (m, j) {
    const E = envOf(); if (!E) return drawMiniOne0(m, j);
    const t = performance.now() / 1000, done = ledger.minis && ledger.minis[L.mini.id], cx = m.x + m.w / 2, K = m.type || 'coin', KT = miniKey(m), act = miniCfg() === m, other = done && L.mini.alts && done.v !== j;
    // biển vào: cột gỗ + thẻ kem viền gỗ, ô vào màu vàng (mockup)
    rr(m.x, ground - 6, m.w, 8, 4, done ? '#c9c2a8' : GOLD); rr(cx - 4, 236, 8, ground - 242, 3, '#6b3a2c'); rr(cx - 4, 236, 3, ground - 242, 2, '#a65d3a');
    rr(cx - 114, 148, 228, 90, 15, FRAME); rr(cx - 110, 152, 220, 82, 12, CARD);
    text(MINI_T[KT], cx, 178, 17, '#8a4a1c', 'center');
    if (other) { text('✓ Đã chơi ván bên cạnh', cx, 202, 13, '#3f7a52', 'center'); text('Thưởng chỉ một lần mỗi khu', cx, 222, 12, MINK, 'center'); }
    else if (done) { text('✓ Đã chơi ván này', cx, 202, 13, '#3f7a52', 'center'); text(K === 'coin' ? '🐻 ' + done.b + ' · 🐯 ' + done.t + (KT === 'flake' ? ' bông' : ' xu') : K === 'memory' ? '🐻 ' + (done.b ? 'đúng' : 'sai') + ' · 🐯 ' + (done.t ? 'đúng' : 'sai') : K === 'race' ? '🐻 ' + done.b + ' chặng · 🐯 ' + done.t + ' chặng' : '🐻 ' + done.b + ' giây · 🐯 ' + done.t + ' giây', cx, 222, 13, MINK, 'center'); }
    else { text((m.time ?? 30) + ' giây · không bắt buộc', cx, 202, 12, MINK, 'center'); text(L.mini.alts ? 'Chọn một trong hai ván' : 'Cả hai đứng ở đây để vào', cx, 222, 12, MINK, 'center'); }
    if (act && mn.ph === 'ready') ring(cx, 128, 14, 1 - mn.t / 1, '#f6a43a');
    const A = m.arena;
    lab('ĐẤU TRƯỜNG ' + MINI_T[KT].replace(/^\S+ /, ''), A + 480, 120, '#8a4a1c', 15);
    if (K === 'memory') {   // bảng nhớ: thẻ xanh đậm, ký hiệu trong vòng sáng (mockup W2-02)
      const show = act && mn.ph === 'count', n = m.seq.length, w = n * 50 + 16, x0 = A + 480 - w / 2;
      for (let k = 0; k < n; k++) { const sx = x0 + 8 + k * 50; rr(sx, 138, 44, 50, 9, '#24304a'); oval(sx + 22, 163, 16, 16, '#ffffff22'); if (show) sym(m.seq[k], sx + 22, 163, 12, '#24304a'); else text('?', sx + 22, 171, 20, '#8d9bc0', 'center'); }
      for (const [pads, r] of [[m.padsB, 'b'], [m.padsT, 't']]) pads.forEach((p, k) => { const px = A + p.x + p.w / 2, y = p.y ?? ground, on = act && mn['q' + r] === k; rr(px - 15, y - 45, 30, 30, 8, '#24304a'); sym(p.sym, px, y - 30, 10, '#24304a'); rr(A + p.x, y - 4, p.w, 4, 2, on ? GOLD : '#ffcf5c66'); });
      lab('🐻 Gấu nhập bên trái', A + 240, 230, '#8a6544', 12); lab('🐯 Hổ nhập bên phải', A + 720, 230, '#b06a1a', 12);
    }
    if (K === 'survival') {
      const run = act && mn.wp !== undefined, lanes = m.waves[(run ? mn.wv : 0) % m.waves.length], f = run && mn.wp === 2 ? 1 - mn.wt / (m.fall ?? .45) : 0, snow = m.skin === 'snow';
      for (const side of [m.lanesB, m.lanesT]) side.forEach(([x, w], n) => {
        const on = run && lanes.includes(n); rr(A + x + 3, ground - 4, w - 6, 5, 2, on && mn.wp ? '#e8806a' : '#fff6e0aa');
        if (on && mn.wp === 1 && blinkOn(150)) pill('!', A + x + w / 2, 150, '#f6d27b', '#8a3b2b', 18);
        if (on && mn.wp === 2) { const y = 60 + f * (ground - 90), lx = A + x + w / 2;
          if (m.skin === 'flood') { rr(A + x + 4, y - 14, w - 8, 28, 12, '#5fb4c4'); rr(A + x + 4, y - 14, w - 8, 8, 4, '#bfe9f0'); }
          else if (snow) { oval(lx, y, 18, 18, NAVY); oval(lx, y, 16, 16, '#f4fbff'); oval(lx - 5, y - 6, 5, 3, '#ffffff'); }
          else { const [a, b] = E.stone || ['#5d566e', '#a59cb8']; oval(lx, y, 17, 15, NAVY); oval(lx, y, 15, 13, a); oval(lx - 4, y - 5, 6, 3, b); } }
      });
      for (const b of m.bench) { bench(A + b); lab('GHẾ CHỜ', A + b + 30, ground - 22, MINK, 10); }
    }
    if (K === 'race') for (const [x0, who] of [[20, '🐻'], [510, '🐯']]) {
      const fx = A + x0 + 415, sx = A + x0 + 35, lx = A + x0 - 20;
      for (const z of m.zones || []) { const zx = lx + z.x, zy = (trAt(zx + z.w / 2) || { y: ground }).y, up = z.k > 1;
        if (up) { rr(zx, zy - 6, z.w, 6, 3, 'rgba(255,207,92,.85)'); for (let x = zx + 8; x < zx + z.w - 8; x += 22) { line(x, zy - 22, x + 9, zy - 15, '#fff1c2', 3); line(x + 9, zy - 15, x, zy - 8, '#fff1c2', 3); } lab(m.skin === 'raft' ? 'NƯỚC XIẾT' : 'TĂNG TỐC', zx + z.w / 2, zy - 28, '#8a4a1c', 10); }
        else { for (let x = zx; x < zx + z.w; x += 16) oval(x + 8, zy - 3, 11, 7, m.skin === 'raft' ? '#6f9a86' : '#ffffff'); lab(m.skin === 'raft' ? 'NƯỚC ĐỌNG' : 'TUYẾT DÀY', zx + z.w / 2, zy - 18, '#476f7f', 10); } }
      rr(fx - 2, ground - 92, 4, 88, 2, '#fff1d6'); c.fillStyle = '#f47c50'; c.beginPath(); c.moveTo(fx + 2, ground - 92); c.lineTo(fx + 30, ground - 83); c.lineTo(fx + 2, ground - 72); c.fill(); lab('CỜ', fx, ground - 100, MINK, 10);   // cờ cam cột kem (mockup)
      const sy = (trAt(sx) || { y: ground }).y; for (let k = 0; k < 6; k++) rr(sx - 3, sy - 4, 6, 4, 1, k % 2 ? NAVY : '#fff'); dashLine(sx, sy - 2, sx, sy - 60, '#fff6e0', 2); lab('XUẤT PHÁT', sx, sy - 66, MINK, 10);
      const n = act ? mn[x0 < 500 ? 'sb' : 'st'] : 0, L2 = (m.oneway ? 1 : 2) * (m.laps || 2);
      if (act && (mn.ph === 'run' || mn.ph === 'count')) lab(who + ' ' + Math.min(n, L2) + '/' + L2 + (n < L2 ? (m.oneway || n % 2 === 0 ? ' → tới cờ' : ' ← về vạch') : ' ✓'), A + x0 + 225, 200, MINK, 13);
    }
    if (K === 'floor') {   // ô băng nổi: thân xanh băng mép trắng; sắp vỡ nhấp nháy đỏ cam + dấu ! (mockup W3-03)
      const el = act && mn.ph === 'run' ? (m.time ?? 30) - mn.t : -1, warn = m.warn ?? 1.2;
      for (let k = 0; k < 5; k++) for (const o of [120, 490]) {
        const x = A + o + 70 * k, gone = el >= 0 && floorGone(m, k), soon = el >= 0 && !gone && m.sched.some(([q, a]) => q === k && el + 1e-9 >= a - warn && el < a);
        if (gone) continue; const hot = soon && blinkOn(120);
        rr(x + 2, ground, 66, 12, 4, hot ? '#c4553c' : '#5fa8bf'); rr(x + 2, ground, 66, 9, 4, hot ? '#f47c62' : '#a9e4ea'); rr(x + 5, ground, 60, 3, 2, '#ffffff');
        if (soon) pill('!', x + 35, ground - 12, '#f6d27b', '#8a3b2b', 14);
      }
      for (const b of m.bench) { bench(A + b); lab('GHẾ CHỜ', A + b + 30, ground - 22, MINK, 10); }
    }
    const ex = m.exit ? [[m.exit.x, m.exit.w]] : m.exits || [];
    for (const [x, w] of ex) { const X0 = A + x; rr(X0, ground - 6, w, 8, 4, '#e8806a'); lab('THOÁT', X0 + w / 2, ground - 16, '#8a3b2b', 11); if (ex.length === 1) text('cả hai đứng 1 giây', X0 + w / 2, ground + 24, 11, '#fff5de', 'center'); if (act && mn.ph === 'run' && mn.hold > 0) ring(X0 + w / 2, ground - 46, 12, mn.hold / 1, '#c46a4f'); }
    if (ex.length > 1) text('THOÁT: mỗi người đứng ô của mình 1 giây', A + 480, ground + 24, 11, '#fff5de', 'center');
    if (act && mn.ph === 'run' && K === 'coin') { const el = (m.time ?? 30) - mn.t; m.coins.forEach((q, i) => { if (mn.got[i] === '.' && el + 1e-9 >= (q[2] || 0)) drawItem({ kind: m.skin === 'flake' ? (q[4] > 1 ? 'flakeBig' : 'flake') : m.skin === 'lotus' ? 'lotus' : 'coin', x: A + q[0], y: q[1], who: q[3] }, t); }); }
  };
  function card(x, y, w, h, bg = CARD, frame = FRAME) { rr(x, y, w, h, 10, bg); c.strokeStyle = frame; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, w, h, 10); c.stroke(); }
  const basePz = drawPuzzle;
  drawPuzzle = function (q, s) {
    const E = envOf(); if (!E || !['code', 'memory', 'scale'].includes(q.type)) return basePz(q, s);
    if (q.type === 'scale') return scaleV5(q, s);
    const roleIcon = (r) => (r === 'bear' ? '🐻' : r === 'tiger' ? '🐯' : '🐻🐯');
    (q.pads || []).forEach((p, k) => {
      const y = p.y ?? ground, cx = p.x + p.w / 2, on = s.pb === k || s.pt === k;
      line(cx, y - 8, cx, y - 34, '#5b3a26', 4); card(cx - 18, y - 70, 36, 36);
      if (q.hide && !s.ok) text('?', cx, y - 44, 20, '#6a5a40', 'center'); else sym(p.sym, cx, y - 52, 12, CARD);
      if (on) glowAt(cx, y - 4, 20, '#ffe08a');
      rr(p.x, y - 7, p.w, 9, 4, s.ok ? '#6cc98c' : on ? '#f2b94a' : '#a07a52');
    });
    if (q.type === 'memory') {   // bảng ghi nhớ: đá XEM, thẻ ký hiệu hiện trong s.t giây
      const sh = q.show, cx = sh.x + sh.w / 2, y = sh.y ?? ground, show = s.t > 0, w = q.seq.length * 44 + 20;
      rr(sh.x, y - 7, sh.w, 9, 4, show ? '#f2b94a' : '#a07a52'); pill('XEM', cx, y + 26);
      if (show) glowAt(cx, 160, w * .6, '#ffe08a'); card(cx - w / 2, 130, w, 60, show ? '#fff6d8' : '#eadfc8');
      for (let j = 0; j < q.seq.length; j++) { const sx = cx - w / 2 + 32 + j * 44; if (show && memLit(q, s, j)) { if (q.glow) glowAt(sx, 160, 26, E.crystal); sym(q.seq[j], sx, 160, 14, '#fff6d8'); } else text('?', sx, 168, 22, '#b3a88f', 'center'); }
      if (show) rr(cx - w / 2 + 10, 196, (w - 20) * s.t / (q.time ?? 4), 5, 3, '#e3a93f');
      pill(show ? 'NHỚ THỨ TỰ NÀY!' : 'BƯỚC LÊN ĐÁ "XEM" ĐỂ XEM LẠI', cx, 120, '#fffaf0', '#5f5440', 12);
    }
    if (q.type === 'code') (q.clues || (q.clue ? [q.clue] : [])).forEach((cl, j) => {
      const cx = cl.x + cl.w / 2, fy = cl.y ?? ground, lit = s.ok || (q.clues ? (s.lit >> j) & 1 : s.lit), nums = cl.nums || q.seq.map((_, n) => n + 1), by = cl.by ?? Math.min(130, fy - 118);
      rr(cl.x, fy - 5, cl.w, 7, 3, lit ? '#f2b94a' : '#a07a52'); line(cx, fy - 6, cx, by + 60, '#5b3a26', 5);
      const w = nums.length * 44 + 20; if (lit) glowAt(cx, by + 30, w * .6, '#ffe08a'); card(cx - w / 2, by, w, 60, lit ? '#fff6d8' : '#eadfc8');
      nums.forEach((n, k) => { const sx = cx - w / 2 + 32 + k * 44; if (lit) sym(q.seq[n - 1], sx, by + 26, 13, '#fff6d8'); else text('?', sx, by + 34, 22, '#b3a88f', 'center'); if (q.clues) text(String(n), sx, by + 55, 10, '#8a7b5c', 'center'); });
      const lab = clueDark(cl) && !s.ok ? '💡 BIA CHƯA SÁNG' : q.clues ? (lit ? 'BIA ' + (j + 1) + ' · VỊ TRÍ ' + nums.join(', ') : roleIcon(cl.who || 'any') + ' ĐỌC BIA ' + (j + 1)) : lit ? 'BẢNG MÃ' : roleIcon(cl.who) + ' ĐỨNG ĐÂY ĐỂ ĐỌC MÃ';
      if (fy < ground - 1) { c.font = '700 12px system-ui'; pill(lab, cx + w / 2 + 15 + c.measureText(lab).width / 2, by + 34, '#fffaf0', '#5f5440', 12); } else pill(lab, cx, by - 8, '#fffaf0', '#5f5440', 12);   // bia trên gờ cao: nhãn bên phải (phía trên là HUD)
    });
    const P = pzPos(q), n = q.seq.length, w = n * 44 + 20, bad = s.err > 0, bg = s.ok ? '#d9ecd2' : bad && blinkOn(120) ? '#f2d0c4' : CARD;
    card(P.x - w / 2, P.y - 30, w, 60, bg, s.ok ? '#5aa36a' : FRAME);
    for (let j = 0; j < n; j++) { const sx = P.x - w / 2 + 32 + j * 44, d = s.in[j] !== undefined ? q.pads[+s.in[j]].sym : null; if (d) sym(d, sx, P.y, 14, bg); else oval(sx, P.y, 6, 6, '#d8c6a4'); }
    const msg = q.type === 'memory' ? (s.ok ? '✓ ĐÃ MỞ' : bad ? 'SAI THỨ TỰ · NHẬP LẠI' : 'NHẬP THEO TRÍ NHỚ')
      : s.ok ? '✓ ĐÃ MỞ' : bad ? (q.hide ? 'CHƯA ĐÚNG · THỬ GỐC KHÁC' : 'SAI MÃ · NHẬP LẠI') : q.hide ? 'CÔNG TẮC BÍ ẨN' : roleIcon(q.input || 'any') + ' NHẬP MẬT MÃ';
    pill(msg, P.x, P.y - 38, s.ok ? '#e3f6e6' : '#fffaf0', bad ? '#b4553c' : '#5f5440', 12);
  };
  function scaleV5(q, s) {   // cân trọng lượng: cùng hình học bản cũ (trụ, đòn cân nghiêng theo chênh lệch, hai đĩa, ô đứng)
    const need = q.need ?? 3, ca = q.a.x + q.a.w / 2, cb = q.b.x + q.b.w / 2, m = (ca + cb) / 2, by = 150, tilt = s.ok ? 0 : Math.max(-.22, Math.min(.22, (s.la - s.lb) * .05)), hl = (cb - ca) / 2;
    rr(m - 6, by, 12, ground - by, 4, '#5b3a26'); rr(m - 2, by, 3, ground - by, 2, '#8a5a3a'); c.fillStyle = '#4a3226'; c.beginPath(); c.moveTo(m, by - 10); c.lineTo(m - 16, by + 12); c.lineTo(m + 16, by + 12); c.fill();
    const ya = by + Math.sin(tilt) * hl, yb = by - Math.sin(tilt) * hl; line(ca, ya, cb, yb, '#8a5a3a', 7); line(ca, ya - 2, cb, yb - 2, '#c38a5a', 2); oval(m, by, 6, 6, '#3f342f'); oval(m, by, 2.4, 2.4, '#d9b583');
    for (const [q2, v, yy] of [[q.a, s.la, ya], [q.b, s.lb, yb]]) {
      const cx = q2.x + q2.w / 2, y = q2.y ?? ground, good = v === need;
      line(cx - 18, yy, cx - 26, yy + 28, '#d9b583', 2); line(cx + 18, yy, cx + 26, yy + 28, '#d9b583', 2); rr(cx - 34, yy + 26, 68, 10, 5, '#b98552'); rr(cx - 33, yy + 26, 66, 3, 2, '#e4b77e');
      pill(v + ' / ' + need, cx, yy + 62, good || s.ok ? '#d9ecd2' : CARD, good || s.ok ? '#3f7a48' : '#6a5a40', 12);
      rr(q2.x, y - 8, q2.w, 10, 4, s.ok ? '#6cc98c' : good ? '#cfe0a8' : '#a07a52'); for (let x = q2.x + 14; x < q2.x + q2.w - 6; x += 22) line(x, y - 6, x, y, '#6b4429', 1.5);
      if (q2.base) { const sx = cx - 15, sy = yy - 2; rr(sx, sy, 30, 28, 9, '#8f97a0'); rr(sx + 4, sy + 3, 12, 7, 4, '#a9b1b9'); text(String(q2.base), cx, sy + 21, 14, '#f4f1ea', 'center'); }   // đá đặt sẵn trên đĩa
    }
    const base = q.a.base || q.b.base; pill(s.ok ? '✓ CÂN BẰNG' : '🐻 3 · 🐯 1 · HỘP 2' + (base ? ' · ĐÁ GHI SỐ' : ''), m, by - 22, s.ok ? '#e3f6e6' : '#fffaf0', s.ok ? '#3f7a48' : '#5f5440', 12);
    if (!s.ok && s.t > 0) { c.save(); c.strokeStyle = '#6cc98c'; c.lineWidth = 4; c.beginPath(); c.arc(m, by, 13, -Math.PI / 2, -Math.PI / 2 + PI2 * Math.min(1, s.t / (q.hold ?? .5))); c.stroke(); c.restore(); }
  }

  // ---------- CampsiteRenderer: khu cắm trại sau khi thắng theo cảnh "end" của Atlas-V5 — nền V5 của chính World vừa chơi, lửa trại giữa,
  // lều / mái che bên phải, dây đèn treo bên trái (số bóng = thứ tự màn trong World, cuối World đủ 5). Tư thế, ngọn lửa, hiệu ứng, giỏ vật phẩm
  // và bố cục chỗ ngồi dùng lại campsite.js (campLayout, campPose, campAnimal, campFire, campFx, campLoot) nên hành vi không đổi.
  function campEnv(n) { return (L && L.world === n && ENV[L.id]) || ENV['W' + n + '-01'] || null; }   // ?camp (xem trước) không có màn: lấy màn đầu của World
  const CAMP_KEEP = new Set(['bunting', 'cups', 'chest']);   // đạo cụ nhỏ vẫn giữ; dây đèn cũ ('lights') thay bằng thanh đèn mockup
  // Ôm mừng trong 2,6 s ăn mừng: 0 = ở chỗ ngồi, 1 = đang ôm. Tắt chuyển động: không ôm.
  function hugK(t) { if (!motionOn()) return 0; const k = Math.max(0, Math.min(1, (t - .4) / .5, (2.6 - t) / .5)); return k * k * (3 - 2 * k); }
  function campV5(ctx, opts, E) {
    const S0 = Math.sin, T = campTheme(opts.n), V = opts.final ? T.final : T.rest, L0 = campLayout(T, V);
    const S = { ...L0, t: opts.t || 0, lights: opts.lights !== false, final: !!opts.final, loot: opts.loot | 0, lootKind: T.loot[1], variant: V, live: true };
    const oc = c, or = riding, ocx = camX; c = ctx; riding = false; camX = 0;
    try {
      ctx.save();
      if (E.kind === 'cave') caveBack(E); else if (E.kind === 'snow') snowBack(E, opts.n === 3 && opts.final ? 1 : 0); else forestBack(E, opts.n === 4 && opts.final ? 1 : 0);
      groundStrip(-20, 1000, E);
      const sx = E.camp === 'pavilion' ? 486 : 471, sk = E.camp === 'pavilion' ? 1.5 : 2.4;
      c.save(); c.translate(sx, ground); c.scale(sk, sk); shelter(E, S.lights); c.restore();
      const inW = L && L.world === opts.n ? levels.filter((l) => l.group === L.group).indexOf(L) + 1 : 1, nb = S.final ? 5 : Math.max(1, Math.min(5, inW));
      line(66, 208, 292, 208, '#5b3a26', 4);   // dây đèn treo (mockup: thanh ngang, bóng vàng treo dưới)
      for (let j = 0; j < nb; j++) {
        const x = 104 + j * 39, v = campLum(j + 40, S.t); line(x, 208, x, 222, '#5b3a26', 1.5);
        if (S.lights) { c.globalAlpha = .55 + .45 * v; glowAt(x, 234, 24, '#ffe08a'); c.globalAlpha = 1; }
        oval(x, 234, 10, 12, S.lights ? mix('#f6d27b', '#fff0b0', v) : '#c9b48e');
      }
      ctx.translate(0, CAMP_OY);
      const keep = V.props.filter(([nm]) => CAMP_KEEP.has(nm));
      for (const live of [false, true]) for (const [nm, ...a] of keep) CAMP_PROPS[nm]({ ...S, live }, ...a);
      if (S.loot > 0) campLoot(T, V, { ...S, live: false });
      const [B, G] = campPose(T, S), hug = T.pose === 'lean' ? 0 : hugK(camp.t);
      if (hug) { S.bx -= 26 * hug * S.Z; S.tx -= 192 * hug * S.Z; B.rot = (B.rot || 0) * (1 - hug) + .07 * hug; G.rot = (G.rot || 0) * (1 - hug) - .16 * hug; }   // Hổ chạy sang ôm Gấu (chỉ hình) rồi về chỗ
      campAnimal(true, S.bx, 1, S, B);
      campAnimal(false, S.tx, -1, S, G);
      campFire(S, T.warm);
      if (T.pose === 'roast') { const a = S0(S.t * PI2 / 4) * .04, L1 = (S.fx - S.bx) / S.Z - 30; c.save(); c.translate(S.bx, CAMP_G); c.scale(S.Z, S.Z); c.translate(22, -44); c.rotate(-.32 + a); line(0, 0, L1, 0, '#bda384', 3); rr(L1 - 10, -6, 14, 12, 5, '#f2dfc5'); c.restore(); }
      if (T.pose === 'drink') { const k = Math.max(0, S0(S.t * PI2 / 6)); c.save(); c.translate(S.bx, CAMP_G); c.scale(S.Z, S.Z); c.translate(26, -34 - 14 * k); c.rotate(-.5 * k); rr(-6, -12, 12, 16, 4, '#a4886a'); c.restore(); }
      if (hug === 1) heart(S.bx + 68 * S.Z, CAMP_G - 100 * S.Z, 1.4 * S.Z, '#ff7584');
      else if (S.final || T.pose === 'lean') {   // tim nhỏ bồng bềnh phía trên hai bạn (như bản cũ)
        const fy = S0(S.t * PI2 / 6) * 6, hx = T.pose === 'lean' ? S.bx + 26 * S.Z : (S.bx + S.fx) / 2;
        c.save(); c.globalAlpha = .85; c.translate(hx, CAMP_G - 117 * S.Z + fy); c.scale(S.Z * .9, S.Z * .9); heart(0, 10, 2.4, '#ff7584'); c.restore();
      }
      for (const [kind, n] of V.fx) campFx(kind, n, S);
      ctx.restore();
    } finally { c = oc; riding = or; camX = ocx; }
  }

  // ---------- CheckpointRenderer: đèn lồng hai dấu chân (W1: đèn gỗ quấn dây leo), mockup Checkpoints-V5 mark(0) ----------
  // Đèn sáng / "Đã lưu" chỉ theo checkpoint đã được xác nhận (Online: snapshot server); dấu chân sáng khi bạn đó đang đứng trong vùng.
  function confirmedCp(i) {
    try { if (online && typeof net !== 'undefined') { const e = net.latest(); if (e && e.game && e.game.index === index && Array.isArray(e.game.cpHit)) return !!e.game.cpHit[i]; } } catch (_) { /* chưa Online */ }
    return !!cpHit[i];
  }
  let cpSeen = null, cpLvl = -1; const cpToast = [];
  const baseCp = drawCheckpoint;
  drawCheckpoint = function (cp, i, hit) {
    const E = envOf(); if (!E) return baseCp(cp, i, hit);
    if (cpLvl !== index || !cpSeen) { cpLvl = index; cpSeen = cpList().map((_, j) => confirmedCp(j)); cpToast.length = 0; }
    const lit = confirmedCp(i), t = now(), bIn = inZone(bear, cp - 48, 96), tIn = inZone(tiger, cp - 48, 96);
    if (lit && !cpSeen[i]) { cpSeen[i] = true; cpToast[i] = t; emit('spark', cp + 14, ground - 100, 18, { spread: PI2, v: 120, life: .9, r: 2.6, col: '#ffe9a0' }); emit('heart', cp, ground - 140, 3, { v: 40, life: 1.2, r: 7, col: '#ff8a90' }); }
    if (!lit) cpSeen[i] = false;
    // vật tương tác ngay cạnh (nút, công tắc, cần gạt): lật cột đèn sang phía trống, dấu chân gắn lên cột thay cho tấm đá dưới đất
    const m = lblOff ? 40 : 60;   // màn còn nhãn chữ (Tutorial): nhãn rộng hơn vật nên cần chừa thêm chỗ
    const near = [...(L.pads || []), ...(L.slamPads || []), ...(L.levers || []), ...(L.gate ? [{ x: L.gate, w: 23 }] : [])].filter((q) => q.x < cp + m && q.x + q.w > cp - m);
    const flip = near.some((q) => q.x + q.w / 2 < cp) ? -1 : 1, crowded = near.length > 0;
    c.save(); c.translate(cp, ground);
    if (lit) glowAt(0, -70, 120 + S(t * 3) * 6, E.lamp === 'crystal' ? E.crystal : '#ffce68');
    c.save(); c.scale(.8 * flip, .8);
    const wood = lg('cpwood', -165, 0, ['#ab6a43', '#5b372e']);
    strokeP('M-43 -5V-183H34', '#513637', 18); strokeP('M-44 -7V-184H34', wood, 12); strokeP('M-42 -136L0 -181', wood, 9); strokeP('M17 -181V-150', '#513637', 4);
    if (E.lamp === 'wood') { strokeP('M-52 -31Q-24 -69 -52 -100T-40 -180Q-17 -197 30 -186', '#488653', 4); for (let j = 0; j < 6; j++) oval(-46 + 8 * S(j * 4), -53 - j * 24, 11, 5, '#8cc764', j % 2 ? -.6 : .6); }
    if (E.lamp === 'snow') { fillP('M-50 -181Q-46 -200 -26 -193Q-6 -203 8 -195Q32 -203 41 -184Z', '#f2ffff'); fillP('M-20 -184l5 23 5 -23Z', '#bfeeff'); }   // mũ tuyết + nhũ băng trên xà (mockup world 2)
    c.save(); c.translate(17, -150); c.rotate(.045 * S(2 * t)); if (lit) glowAt(0, 40, 90, '#ffe888');
    const light = lit ? '#fff1a3' : '#6b7272';
    if (E.lamp === 'lotus') {   // World 4: đèn hoa sen (mockup mark(0), world 3)
      for (const j of [-1, 1, 0]) { c.save(); c.translate(19 * j, 45); c.rotate(j * .53); oval(0, 0, 16, 36, lit ? (j ? '#ff8ca4' : '#fff49e') : '#9a7488'); c.restore(); }
      oval(0, 74, 36, 7, '#5eaa76');
    } else if (E.lamp === 'crystal') {   // World 2: pha lê treo (mockup mark(0), world 1); sáng theo màu pha lê của màn
      fillP('M0 0L31 27L20 65L0 84L-20 65L-31 27Z', lit ? E.crystal : '#526080'); fillP('M0 0L13 27L0 84L-16 27Z', lit ? '#fff9c5' : '#9cabc6'); fillP('M-31 27L-16 27L0 84L-20 65Z', lit ? mix(E.crystal, '#000000', .25) : '#768ea8');
    } else { rr(-28, 7, 56, 67, 10, light); for (const j of [-1, 1]) line(j * 17, 9, j * 17, 72, '#b47749', 3); rr(-32, 0, 64, 12, 6, '#513637'); rr(-31, 69, 62, 12, 6, '#513637'); if (E.lamp === 'snow') oval(0, 0, 33, 7, '#f8ffff'); }
    if (lit) heart(0, 43, .8, '#ff7584');
    c.restore(); c.restore();
    const px = crowded ? -35 * flip : 0, py = crowded ? -40 : 0;   // dấu chân: trái Gấu, phải Hổ
    if (crowded) rr(px - 26, py - 10, 52, 20, 8, '#423431'); else rr(-34, -7, 68, 16, 8, '#423431');   // tấm đá chìm ngang mặt đất
    for (const [x, on, col] of [[-12, lit || bIn, '#94ffe0'], [12, lit || tIn, '#ffe293']]) { const xx = px + x * (crowded ? .9 : 1.25); if (on) glowAt(xx, py, 16, col); pawIcon(xx, py + 1, crowded ? .42 : .5, on ? col : '#99877b'); }
    if (lit && motionOn()) for (let j = 0; j < (lowFx() ? 5 : 10); j++) { const x = 80 * S(j * 43 + t * .47), y = -20 - (j * 47 + t * 25) % 150; c.globalAlpha = .9; oval(x, y, 2, 2, '#ffffae'); }
    c.globalAlpha = 1;
    pill(lit ? '✓ ĐÃ LƯU' : 'ĐIỂM HẸN', 0, -162, lit ? '#e3f6e6' : '#fffaf0');
    const tt = cpToast[i]; if (tt && t - tt < 1.8) { const e = (t - tt) / 1.8; c.globalAlpha = Math.min(1, (1 - e) * 3); const msg = 'Đã lưu điểm hẹn ' + cpList().filter((_, j) => confirmedCp(j)).length + '/' + cpList().length; c.font = '700 12px system-ui'; const hw = c.measureText(msg).width / 2 + 16, sx = cp - camX;
      pill(msg, Math.max(hw, Math.min(960 - hw, sx)) - sx, -186 - e * 18, '#24614e', '#fffaf0', 12); c.globalAlpha = 1; }   // điểm hẹn sát mép màn: đẩy thông báo vào trong khung nhìn
    c.restore();
  };

  // ---------- CampfireRenderer: lửa trại W1 (lều, đèn treo); ngọn lửa động dùng lại drawCampfire cũ (theo state thật) ----------
  // Lều (World 1, 3) hoặc mái che (World 2, 4) tại gốc toạ độ = mép trái vùng lửa trại; lit = đèn treo sáng. Dùng cho lửa trại trong màn và khu cắm trại.
  let heroDrawing = false;   // đang vẽ cảnh trang chủ (drawHero)
  let heroFx = 0;   // 1: chụp ảnh nền sảnh không có lửa / đom đóm (lớp động vẽ riêng); 2: như 1, thêm bỏ lá rơi + nhân vật (màn mở đầu di động)
  function shelter(E, lit) {
    if (E.camp === 'pavilion') {   // World 2 (mockup end): mái che gỗ, hai đèn treo; Hổ ngồi dưới mái
      for (const px of [64, 206]) { rr(px - 4, -116, 8, 116, 3, '#6d4429'); rr(px - 4, -116, 3, 116, 2, '#8b5a34'); }
      const [ra, rb] = E.roof || ['#7a5a6e', '#5f4558']; fillP('M40 -118L135 -170L230 -118Z', ra); fillP('M135 -170L230 -118H196Z', rb); rr(34, -120, 202, 12, 6, '#a07a52'); rr(36, -120, 198, 4, 2, '#e4b77e');   // chân mái nằm gọn trên xà, không ló hai đầu
      for (const lx of [100, 170]) { line(lx, -108, lx, -96, '#3f342f', 1.5); if (lit) glowAt(lx, -84, 24, '#ffe08a'); rr(lx - 7, -96, 14, 22, 4, lit ? '#ffcf6b' : '#c9b48e'); }
    } else { const [ta, tb, td] = E.tent || ['#f2a35a', '#e0783f', '#5b3b45']; fillP('M58 0L100 -92L142 0Z', ta); fillP('M100 -92L142 0H120Z', tb); fillP('M84 0L100 -46L116 0Z', td); line(100, -92, 100, -102, '#6d4429', 3); }
  }
  const baseFire = drawCampfire;
  drawCampfire = function (label) {
    const E = envOf(); if (!E) return baseFire(label);
    const g = goalX(), t = now(), ready = cpHit.every(Boolean), n = goalCount();
    c.save(); c.translate(g, ground);   // lều sau chỗ ngồi của Hổ, trong khung nhìn cuối
    if (heroDrawing) { c.save(); c.translate(E.camp === 'pavilion' ? -140 : -40, 0); shelter(E, ready || won); c.restore(); }   // trang chủ: dời mái che sang trái để hộp menu bên phải không che
    else shelter(E, ready || won);
    if (!cpList().some((cp) => Math.abs(g - 76 - cp) < 60)) {   // T03, T08: điểm hẹn sát lửa trại, bỏ cột đèn treo để hai cột không chồng nhau
    line(-76, 0, -76, -78, '#5b3a26', 4); line(-76, -74, -40, -70, '#5b3a26', 3); line(-46, -71, -46, -60, '#5b3a26', 1.5);   // cột đèn treo
    if (ready || won) glowAt(-46, -50, 34, '#ffe08a');
    oval(-46, -50, 7, 9, ready || won ? '#ffe9a0' : '#c9b48e'); rr(-51, -61, 10, 4, 2, '#513637');
    }
    c.restore();
    if (!heroFx) baseFire(false);
    if (label && !won) { const k = cpHit.filter(Boolean).length; pill(!ready ? 'Điểm hẹn ' + k + '/' + cpHit.length : n === 1 ? 'Đang chờ bạn… 1/2' : 'Lửa trại ' + n + '/2', g + FIRE_OFF, ground - 128); }
  };

  // ---------- LightingSystem + lớp trước + QA ----------
  const vignette = () => cached('vig', 960, 470, 1, () => { const gr = c.createRadialGradient(480, 250, 180, 480, 250, 620); gr.addColorStop(0, '#00000000'); gr.addColorStop(1, '#0c2a2240'); c.fillStyle = gr; c.fillRect(0, 0, 960, 470); });
  function hudPills() {   // chữ HUD trên nền rừng tối: nền nhạt vừa khít chữ (như bản hang động)
    if (won || L === HERO_L) return; c.save();   // menu: không có chữ HUD
    const tw = (s, z) => { c.font = '700 ' + z + 'px system-ui'; return c.measureText(s).width; };
    const sc = typeof scoredLevel === 'function' && scoredLevel(), hr = hudRight();
    const lw = Math.max(tw(hudTitle(), 17), sc ? tw('⭐ 0000', 14) : 0) + 24, rw = Math.max(0, ...hr.map(([s, z]) => tw(s, z))) + 24;
    c.globalAlpha = .82; rr(12 + hudPad[0], 16, lw, sc ? 50 : 30, 12, '#fffaf0'); if (hr.length) rr(960 - 12 - rw - hudPad[1], 16, rw, hr.length > 1 ? 50 : 30, 12, '#fffaf0'); c.restore();
  }
  const ft = new Float32Array(120); let fi = 0;
  function debugOverlay() {
    c.save(); c.translate(-camX, 0); c.lineWidth = 1.3; c.setLineDash([4, 3]);
    c.strokeStyle = '#3fb7c9'; for (const q of [...(L.plat || []), ...(L.walls || []).filter((w) => !w.on || cond(w.on))]) if (vis(q.x, q.x + q.w)) c.strokeRect(q.x, q.y, q.w, q.h);
    (L.bridges || []).forEach((q, i) => { if (br[i] && br[i].on) c.strokeRect(q.x, q.y, q.w, q.h); });
    c.strokeStyle = '#46b35a'; cpList().forEach((x) => c.strokeRect(x - 48, ground - 100, 96, 100)); c.strokeRect(goalX(), ground - 100, 120, 100);
    c.strokeStyle = '#d13c48'; for (const p of [bear, tiger]) if (!p.dead) c.strokeRect(p.x, p.y, p.w, p.h);
    c.restore();
    const a = [...ft].filter((x) => x > 0).sort((x, y) => x - y), med = a[a.length >> 1] || 0, p95 = a[Math.floor(a.length * .95)] || 0;
    const live = POOL.filter((p) => p.on).length, s = 'ART V5 · ' + (L.id || '-') + (envOf() ? ' · env V5' : ' · env cũ') + ' · canvas ' + cv.width + '×' + cv.height + ' · vẽ ' + med.toFixed(2) + ' ms (p95 ' + p95.toFixed(2) + ') · hạt ' + live;
    c.font = '700 11px system-ui'; const w = c.measureText(s).width + 16; c.save(); c.globalAlpha = .85; rr(480 - w / 2, 440, w, 22, 8, '#1d2b27'); c.restore(); text(s, 480, 455, 11, '#e9fff4', 'center');
  }
  artFront = function () {
    const E = envOf();
    if (E) { c.drawImage(vignette().cv, 0, 0, 960, 470); hudPills(); }
    if (ART.debug && c.canvas === cv) debugOverlay();
  };
  // ---------- Menu V5 (Phase 7, bản xem trước): trang chủ theo mockup "Menu & UI" — cảnh V5 (theo tiến độ) phủ toàn màn hình, Gấu cõng Hổ bên trái
  // cạnh lửa trại, hộp menu kem bên phải. Chỉ đổi phần vẽ + CSS (art-v5.css); nút, id và logic của app.js giữ nguyên. ----------
  if (typeof document !== 'undefined') {
    document.documentElement.classList.add('v5');   // art-v5.css nạp sẵn trong <head> (mọi luật nằm dưới html.v5), không nháy giao diện cũ
    const hc = document.getElementById('heroCanvas'); if (hc) { hc.width = 1440; hc.height = 705; }   // logic 960×470, nét ở màn hình lớn
  }
  const baseHeroPose = heroPose;
  heroPose = function () { baseHeroPose(); bear.x = 210; tiger.x = bear.x + (bear.w - tiger.w) / 2; };   // mockup: cặp đôi ở ~28 % bề ngang
  // Nền menu theo tiến độ: màn xa nhất đang mở của World xa nhất đã mở (đã qua hết World thì màn cuối). Chỉ đọc tiến độ, không ghi.
  function heroLevelId() {
    if (heroFx === 2) return 'W1-01';   // màn mở đầu: luôn cảnh rừng đã duyệt
    try {
      const w = [...WORLDS].filter(worldOpen).sort((a, b) => b.n - a.n)[0]; if (!w) return 'W1-01';
      const g = groupInfo(w.group), k = progress.cleared[w.group] ? g.count - 1 : Math.min(progress[w.group] || 0, g.count - 1), id = levels[g.start + k] && levels[g.start + k].id;
      return ENV[id] ? id : 'W1-01';
    } catch { return 'W1-01'; }   // app.js chưa nạp / không có tiến độ
  }
  drawHero = function (ctx) {
    heroDrawing = true;
    const oc = c, oL = L, oh = cpHit, k = ctx.canvas.width / 960; c = ctx; L = HERO_L; cpHit = []; HERO_L.id = heroLevelId(); HERO_L.goal = 370;   // lửa trại ngay cạnh cặp đôi như mockup
    try { ctx.save(); ctx.scale(k, k); drawScene(); ctx.restore(); }
    finally { c = oc; L = oL; cpHit = oh; delete HERO_L.id; delete HERO_L.goal; heroDrawing = false; }
  };
  // Sảnh Online và Hướng dẫn: nền là ảnh tĩnh của chính cảnh trang chủ (vẽ một lần mỗi lần mở). Lửa trại + đom đóm là lớp động nhỏ phía trên
  // (canvas trong suốt, ~30 hình / giây, chỉ khi đang ở sảnh / hướng dẫn, tab đang mở và không giảm chuyển động); giảm chuyển động → ảnh tĩnh có sẵn lửa.
  function heroFxFrame(ctx, scr) {
    const W = scr.clientWidth, H = scr.clientHeight, pr = Math.min(1.5, window.devicePixelRatio || 1);
    if (ctx.canvas.width !== Math.round(W * pr) || ctx.canvas.height !== Math.round(H * pr)) { ctx.canvas.width = Math.round(W * pr); ctx.canvas.height = Math.round(H * pr); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    // cùng cách đặt ảnh nền trong art-v5.css: ngang = cover ở 28% 100%; dọc = cao 50% ở 26% 0
    const port = H > W, s = port ? H * .5 / 705 : Math.max(W / 1440, H / 705), dw = 1440 * s, dh = 705 * s, ox = (W - dw) * (port ? .26 : .28), oy = port ? 0 : H - dh;
    const oc = c, oL = L, oh = cpHit, k = s * 1.5 * pr; c = ctx; L = HERO_L; cpHit = []; HERO_L.id = heroLevelId(); HERO_L.goal = 370; heroDrawing = true;
    try {
      ctx.setTransform(k, 0, 0, k, ox * pr, oy * pr);
      const E = envOf(), t = now();
      if (E && E.flies) heroFlies(E, t);
      baseFire(false);
    } finally { c = oc; L = oL; cpHit = oh; delete HERO_L.id; delete HERO_L.goal; heroDrawing = false; }
  }
  function heroFlies(E, t) {
    for (let i = 0, n = lowFx() ? 10 : E.flies.length; i < n; i++) {
      const [fx, fy] = E.flies[i], x = fx * .96 + S(t * .4 + i) * 16 - 20, y = 63 + fy * .96 + C(t * .5 + i * 1.7) * 9;
      c.globalAlpha = .55 + .45 * S(t * 2 + i * 2.3); glowDot(x, y);
    }
    c.globalAlpha = 1;
  }
  // Màn mở đầu di động (mobile-intro.js): cùng cảnh trang chủ và nhân vật, nhưng tư thế do intro đưa vào — không đọc / ghi bear, tiger, riding, L của game.
  window.introArt = {
    scene(cvs) { heroFx = 2; try { drawHero(cvs.getContext('2d')); } finally { heroFx = 0; } },   // nền tĩnh, vẽ một lần: không lửa, đom đóm, lá, nhân vật
    live(ctx, t) {   // đom đóm + lá (sau mặt đất nên cắt ở đường chân đất) + lửa trại
      const oc = c; c = ctx; try { c.save(); c.beginPath(); c.rect(0, 0, 960, ground); c.clip(); heroFlies(ENV['W1-01'], t); if (!lowFx()) fallingLeaves(t, 0); c.restore(); fireAt(370 + FIRE_OFF, ground, .8, t * 1000, false); } finally { c = oc; } },
    actors(ctx, s) {   // s.bear / s.tiger: { x: tâm, h: chân cách đất, o: tư thế như pose() }; s.heart: cỡ trái tim
      const oc = c; c = ctx;
      try {
        for (const [p, a] of [[bear, s.bear], [tiger, s.tiger]]) { const k = 1 - a.h / 70; if (k > 0) { c.globalAlpha = a.o.alpha; oval(a.x, ground + 1, wideOf(p) * .5 * k, 3.4 * k, '#2d412833'); } }
        for (const [p, a, T] of [[bear, s.bear, false], [tiger, s.tiger, true]]) { c.save(); c.globalAlpha = a.o.alpha; c.translate(a.x, ground - a.h); posed(p, T, a.o, 1); c.restore(); }
        c.globalAlpha = 1; if (s.heart > 0) heart(s.bear.x + 24, ground - s.bear.h - 129 - 5 * S(s.t * 3), .7 * s.heart);
      } finally { c = oc; }
    },
  };
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', () => {
    if (typeof showView !== 'function') return;
    const baseShow = showView, bg = document.createElement('canvas'); bg.width = 1440; bg.height = 705;
    const fx = document.createElement('canvas'), fctx = fx.getContext('2d'); fx.className = 'hero-fx'; fx.setAttribute('aria-hidden', 'true');
    let run = 0, last = 0;
    const tick = (ts) => {
      const scr = fx.parentElement;
      if (!scr || scr.hidden || (v5View !== 'lobby' && v5View !== 'howto') || !motionOn()) { run = 0; fx.remove(); return; }   // rời sảnh / tắt chuyển động: dừng hẳn
      run = requestAnimationFrame(tick);
      if (document.hidden || ts - last < 32) return;   // tab nền: trình duyệt tự dừng rAF; ~30 hình / giây là đủ cho lửa
      last = ts; heroFxFrame(fctx, scr);
    };
    let v5View = '';
    window.showView = function (v) {
      baseShow(v); v5View = v;
      if (v === 'lobby' || v === 'howto') {
        const live = motionOn(); heroFx = live ? 1 : 0;
        try { drawHero(bg.getContext('2d')); } finally { heroFx = 0; }
        document.documentElement.style.setProperty('--v5bg', 'url(' + bg.toDataURL('image/jpeg', .85) + ')');
        const scr = document.getElementById('screen-' + v);
        if (live && scr) { scr.prepend(fx); last = 0; if (!run) run = requestAnimationFrame(tick); }
      }
    };
  });

  // ---- Phase 13: từ World 1 trở đi bỏ nhãn chữ trong màn (tên vật, cách làm, tên địa hình). Giữ: số / đếm / cảnh báo / thông báo câu thường,
  // biểu tượng 🐻 🐯 ✓ →, bảng mã + ô nhập mã (nội dung câu đố), mini game, nấc của bánh xoay. Cần gạt / nút / công tắc dậm và thứ chúng điều khiển có chung một dấu màu. ----
  var lblOff = false, lblKeep = 0;
  const lblCut = (s) => {   // null = bỏ hẳn; chuỗi = vẽ (nguyên văn, hoặc chỉ còn biểu tượng khi bỏ chữ)
    if (!lblOff || lblKeep || typeof s !== 'string') return s;
    if (/[0-9!?⚠…]/.test(s) || /\p{Ll}/u.test(s)) return s;
    const rest = s.split(/\s+/).filter((t) => !/\p{L}/u.test(t)).join(' ');
    return rest.replace(/[+·\/\-:,.()=]/g, '').trim() ? rest : null;
  };
  const text13 = text, pill13 = pill, badge13 = badge;
  text = function (s, ...a) { const k = lblCut(s); if (k !== null) text13(k, ...a); };
  pill = function (s, ...a) { const k = lblCut(s); if (k !== null) pill13(k, ...a); };
  badge = function (s, ...a) { const k = lblCut(s); if (k !== null) badge13(k, ...a); };
  const keepLbl = (fn) => function (...a) { lblKeep++; try { return fn.apply(this, a); } finally { lblKeep--; } };
  const signsKeep = keepLbl(drawSigns);   // biển / bảng mã giữ chữ (là nội dung câu đố); từ World 1 bỏ dòng hướng dẫn "ĐỨNG Ở ĐÀI ĐỂ ĐỌC" (bảng mờ "?" đã đủ)
  drawSigns = function (...a) { if (!lblOff) return signsKeep.apply(this, a); hideLbl = /ĐỨNG Ở ĐÀI ĐỂ ĐỌC$/; try { return signsKeep.apply(this, a); } finally { hideLbl = null; } };
  drawPuzzles = keepLbl(drawPuzzles); drawMini = keepLbl(drawMini);
  const scene13 = drawScene;
  drawScene = function () {
    lblOff = !!(envOf() && L && L.world >= 1);
    const sh = shakeT > 0 ? 3 * (shakeT / .22) * S(shakeT * 95) : 0;   // Gấu dậm: rung dọc rất nhẹ 0,22 s (tắt khi giảm chuyển động)
    if (sh) { c.save(); c.translate(0, sh); }
    try { scene13(); } finally { lblOff = false; if (sh) c.restore(); }
  };
  const LINK_COL = ['#f29a3f', '#4fb3e0', '#e46fa8', '#9a78e6', '#ffd23f', '#5cc47a'];
  let linkL = null, linkTgt = [], linkCtl = [];
  function buildLinks() {   // nhóm theo biểu thức tín hiệu của màn (l = cần gạt, p = nút giữ, s = công tắc dậm); mỗi nhóm nối nhau một màu
    linkL = L; linkTgt = []; linkCtl = [];
    const ctl = {}, par = {}, find = (a) => (par[a] === a ? a : (par[a] = find(par[a]))), uni = (a, b) => { par[find(a)] = find(b); };
    (L.levers || []).forEach((q, i) => { ctl['l' + i] = () => ({ x: q.x + 16, y: q.y < 20 ? q.y + 58 : q.y - 10 }); });
    (L.pads || []).forEach((q, i) => { ctl['p' + i] = () => ({ x: q.x + q.w / 2, y: (q.y || ground) - (!q.load && lblCut(padText(q, !!padOn[i])) !== null ? 34 : 17) }); });   // nhãn còn hiện: chấm nằm trên nhãn, không đè chữ
    (L.slamPads || []).forEach((q, i) => { ctl['s' + i] = () => ({ x: q.x + q.w / 2, y: (q.y || ground) - 26 }); });
    const toks = (...es) => [...new Set(es.filter((e) => typeof e === 'string').flatMap((e) => [...e.matchAll(/([lps])(\d+)/g)].map((m) => m[1] + m[2])))].filter((t) => ctl[t]);
    const tg = [];
    (L.walls || []).forEach((q) => { if (q.on) tg.push({ at: () => ({ x: q.x + q.w / 2, y: Math.max(q.y, ground - 140) + 16 }), t: toks(q.on) }); });   // cổng cao: dấu ở tầm mắt nhân vật
    (L.bridges || []).forEach((q) => { const t = toks(q.show); tg.push({ at: () => ({ x: q.x + 12, y: q.y - 12 }), t }); if (q.w > 200) tg.push({ at: () => ({ x: q.x + q.w - 12, y: q.y - 12 }), t }); });
    obCfg().forEach((q, i) => {
      const t = toks(q.on, q.lock, q.toA, q.toB, q.down, q.stop, q.open, q.trigger, q.valve, q.drain, q.need, q.fill, q.fillNeed, q.reset, q.trig);
      if (t.length) tg.push({ at: () => { const st = obs[i] || {}, x = typeof st.x === 'number' ? st.x : (q.x ?? (q.a ? q.a[0] : 0)), y = typeof st.y === 'number' ? st.y : (q.y ?? q.top ?? (q.a ? q.a[1] : ground)); return { x: x + (q.type === 'icicle' ? 0 : (q.w || 0) / 2), y: q.type === 'icicle' ? q.top - 5 : y - 14 }; }, t });   // nhũ băng: x là tâm, dấu trên gờ trần
    });
    tg.forEach((g, k) => { if (!g.t.length) return; const id = 'T' + k; par[id] = id; for (const t of g.t) { par[t] = par[t] || t; uni(t, id); } });
    const roots = [...new Set(tg.flatMap((g, k) => (g.t.length ? [find('T' + k)] : [])))];
    const minX = (r) => Math.min(...tg.filter((g, k) => g.t.length && find('T' + k) === r).map((g) => g.at().x));
    roots.sort((a, b) => minX(a) - minX(b));
    const col = (r) => LINK_COL[roots.indexOf(r) % LINK_COL.length];
    tg.forEach((g, k) => { if (g.t.length) linkTgt.push({ at: g.at, col: col(find('T' + k)) }); });
    for (const t of Object.keys(ctl)) if (par[t]) linkCtl.push({ at: ctl[t], col: col(find(t)) });
  }
  function linkDot(x, y, col) { oval(x, y, 7.5, 7.5, NAVY); oval(x, y, 5.5, 5.5, col); oval(x - 1.8, y - 2, 1.8, 1.4, '#ffffffb0'); }
  const pass13 = drawPassSigns;
  drawPassSigns = function () {   // lớp thế giới, sau hộp / điểm hẹn, trước nhân vật
    pass13();
    if (!lblOff) return;
    if (linkL !== L) buildLinks();
    for (const g of linkCtl.concat(linkTgt)) { const p = g.at(); if (vis(p.x - 10, p.x + 10)) linkDot(p.x, p.y, g.col); }
  };

  const baseDraw = draw;
  draw = function () { const a = performance.now(); baseDraw(); ft[fi++ % ft.length] = performance.now() - a; };
  window.__artV5 = { mood: (p) => { const o = pose(p, p === bear); return o.sleep ? 'sleep' : o.eyes; }, hug: hugK, shake: () => shakeT, live: () => POOL.filter((q) => q.on).length, heart: () => duoHeart, idle: () => idleT, pose: (p) => pose(p, p === bear), prints: () => prints.length, stats() { const a = [...ft].filter((x) => x > 0).sort((x, y) => x - y); return { n: a.length, med: a[a.length >> 1], p95: a[Math.floor(a.length * .95)], caches: [...caches.values()].map((e) => e.cv.width + 'x' + e.cv.height) }; } };
})();
