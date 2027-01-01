'use strict';
// Kuma & Tora — giao diện, điều khiển và kết nối. Engine và phần vẽ nằm trong game.js.
const $ = (id) => document.getElementById(id);
const ROLES = {
  bear: { name: 'Gấu', emoji: '🐻', keys: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], skill: 'slam' },      // trái, phải, nhảy, kỹ năng (Slam)
  tiger: { name: 'Hổ', emoji: '🐯', keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'], skill: 'dash' },   // kỹ năng: Dash (nhảy kép là nhấn nhảy lần nữa)
};
const GAME_KEYS = new Set([...ROLES.bear.keys, ...ROLES.tiger.keys]);
const VIEWS = ['menu', 'lobby', 'howto', 'game'];
const MOBILE = ktOrient.mobile;   // orientation.js quyết định một lần: điện thoại / máy tính bảng

// ---- trạng thái ----
let view = 'menu';          // menu | lobby | howto | game
let mode = null;            // 'online' | 'local' | 'solo'
let soloRole = 'bear';
let paused = false;
let touchMode = false;
let online = null, stream = null, sequence = 0, networkReady = false;
let pendingJump = false, pendingSkill = false, heartbeat = 0, previousInput = '', requestGeneration = 0;
// ---- Mạng Online: nội suy (netsync.js), chẩn đoán, giả lập đường truyền — xem docs/NETWORK.md ----
// URL: ?debug (overlay + bảng Network Lab) · ?interp=0 (tắt nội suy, như trước v0.5) · dự đoán v2 BẬT mặc định; ?predict=0 tắt (QA, về nội suy) · ?netsim=RTT,jitter,mất%
const QS = new URLSearchParams(location.search);
const NETDBG = QS.has('debug') || QS.has('netlab');
// Randomized Puzzle Engine (Chơi cùng thiết bị / một mình): seed mỗi lượt lấy từ Math.random của chính máy này (một engine duy nhất).
// QA: ?seed=123 (seed cố định) · ?pv=w1c-code:2,w1e-code:0 (ép biến thể theo khóa). Online: server chọn, client không tự random.
seedEntropy(Math.random);
if (QS.has('seed')) setSeed(Number(QS.get('seed')) >>> 0);
if (QS.get('pv')) forceVariant(Object.fromEntries(QS.get('pv').split(',').map((t) => t.split(':')).filter((a) => a.length === 2).map(([k, v]) => [k, Number(v)])));
const net = TwoPawsNet.createNetView({ interp: QS.get('interp') !== '0', typeOf: (li, i) => levels[li]?.obstacles?.[i]?.type });
const diag = TwoPawsNet.createDiag();
let predictOn = QS.get('predict') !== '0', predictor = null, pview = null, predictFail = '';
// Multiplayer Smoothness v2: snapshot dạng delta (server chỉ gửi phần đổi; ?delta=0 để so sánh với bản đầy đủ) và dự đoán v2 (netsync.createPredictView).
const deltaOn = QS.get('delta') !== '0', snapDec = TwoPawsNet.createSnapDecoder();
const predEng = { replay: (g, n, sched) => replay(g, n, sched, 1 / 120), step: () => step(1 / 120), input: (r, h, j, k) => input(r, h, j, k), get: (r) => (r === 'bear' ? bear : tiger), riding: () => riding, obs: () => obs, boxes: () => [boxObj, ...(typeof xb !== 'undefined' ? xb : [])] };
const sim = { on: false, rtt: 100, jitter: 30, loss: 0 };
{ const q = (QS.get('netsim') || '').split(',').map(Number); if (q.length > 0 && q[0] > 0) Object.assign(sim, { on: true, rtt: q[0], jitter: q[1] || 0, loss: (q[2] || 0) / 100 }); }
const link = TwoPawsNet.createLinkSim(sim, 7);
const simQ = []; let simTimer = 0;   // hàng đợi giao gói theo đúng thứ tự thời điểm đến (một bộ hẹn giờ; tab nền bị throttle cũng không đảo thứ tự)
function simPump() {
  simTimer = 0;
  const now = performance.now();
  while (simQ.length && simQ[0].at <= now) simQ.shift().fn();
  if (simQ.length && !simTimer) simTimer = setTimeout(simPump, Math.max(0, simQ[0].at - performance.now()));
}
const viaLink = (dir, fn) => {
  if (!sim.on) return fn();
  const at = link.send(dir, performance.now()); let i = simQ.length;
  while (i > 0 && simQ[i - 1].at > at) i--;
  simQ.splice(i, 0, { at, fn });
  if (!simTimer) simTimer = setTimeout(simPump, Math.max(0, simQ[0].at - performance.now()));
};
let unacked = [], sentLog = [], inflight = 0, postQueued = false, netRev = 0;   // netRev: "đời" của phòng (tăng khi reset/retry/next/đổi kết nối); frame mang rev để server bỏ frame cũ đến muộn
let roomReady = false, netSeen = false, busy = false;
let players = { bear: false, tiger: false };
const kbHeld = new Map();   // phím vật lý -> phím game đã ánh xạ lúc nhấn
const padButtons = [...document.querySelectorAll('.pbtn')];
const skillButtons = [...document.querySelectorAll('.sbtn')];
const isSkillKey = (k) => k === ROLES.bear.keys[3] || k === ROLES.tiger.keys[3];

// =====================================================================
// Điều khiển
// =====================================================================
const activeRole = () => (mode === 'online' ? online?.role : mode === 'solo' ? soloRole : null);
const roleKeys = () => ROLES[online?.role === 'tiger' ? 'tiger' : 'bear'].keys;

// Online và Solo: cả hai bộ phím (AWD / mũi tên) đều điều khiển nhân vật của mình.
// Local Co-op: giữ nguyên, AWD là Gấu, mũi tên là Hổ.
function mapKey(k) {
  const r = activeRole();
  if (!r) return k;
  const i = ROLES.bear.keys.includes(k) ? ROLES.bear.keys.indexOf(k) : ROLES.tiger.keys.indexOf(k);
  return ROLES[r].keys[i];
}
function inputOpen() {
  return view === 'game' && !paused && mode !== null && !(mode === 'online' && !networkReady) && !TutorUI.full();
}
// Một phím game có thể do nhiều nguồn giữ cùng lúc (A và ←, hoặc phím + nút cảm ứng): chỉ thả khi nguồn cuối cùng thả.
const holders = new Map();   // phím game -> tập nguồn đang giữ (mã phím vật lý hoặc nút cảm ứng)
const slideOwners = new Map();   // V2 (QA): pointerId -> ngón đang giữ cặp ← → (xem "Opt-in QA" bên dưới)
function down(k, src) {
  if (!inputOpen()) return;
  let set = holders.get(k);
  if (!set) holders.set(k, (set = new Set()));
  const first = set.size === 0;
  set.add(src);
  if (!first) return;
  pressed.add(k);
  if (mode === 'online' && k === roleKeys()[2]) pendingJump = true;
  keys.add(k);
  sendInput();
}
function up(k, src, deferSend = false) {
  const set = holders.get(k);
  if (!set || !set.delete(src) || set.size) return;
  holders.delete(k);
  keys.delete(k);
  if (!deferSend) sendInput();
}

// Kỹ năng là một lần bấm (không giữ): Local/Solo đưa vào hàng đợi phím của engine, Online gửi cờ `skill` cho server.
function fireSkill(k) {
  if (!inputOpen() || !isSkillKey(k)) return;
  if (mode === 'online') { pendingSkill = true; sendInput(); } else pressed.add(k);
}
function releaseButton(b) {
  if (b._k) { up(b._k, b); b._k = null; }
  b._ids.clear();
  b.classList.remove('held');
}
// Thả mọi thứ: phím, nút cảm ứng, bộ đệm nhảy. Dùng khi đổi nhân vật, mất focus, mở menu...
function releaseAll() {
  slideOwners.clear(); stickReset();
  keys.clear(); pressed.clear(); kbHeld.clear(); holders.clear(); pendingJump = false; pendingSkill = false;
  padButtons.forEach((b) => { b._k = null; b._ids.clear(); b.classList.remove('held'); });
  skillButtons.forEach((b) => b.classList.remove('held'));
  for (const p of [bear, tiger]) p.jumpBuffer = 0;
  sendInput();
}

// Qua màn: Enter / phím cách bấm "Đi tiếp" (hoặc "Về Menu" ở màn cuối nhóm). Bỏ qua 0,8 s đầu và phím đang giữ từ trước,
// để người đang bấm nhảy lúc về đích không lỡ tay bỏ qua màn hoàn thành.
let wonAt = 0;
const WIN_KEY_DELAY = 800;
addEventListener('keydown', (e) => {
  if (view !== 'game') return;
  if (!$('settings').hidden) return;
  if (!$('notice').hidden) { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); $('nOk').click(); } return; }
  if (e.code === 'Escape' && campOn && campDetail && !paused) { e.preventDefault(); campShowDetail(false); return; }   // chi tiết → về khu nghỉ
  if (e.code === 'Escape' && !paused && TutorUI.escape()) { e.preventDefault(); return; }   // dừng Xem mẫu / đóng gợi ý Tutorial
  if (e.code === 'Escape' && hintOpen && !paused) { e.preventDefault(); setHintOpen(false); return; }
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) (paused ? closePause : openPause)(); return; }
  if (paused) return;
  if (TutorUI.full()) { if (GAME_KEYS.has(e.code)) e.preventDefault(); return; }   // đang chiếu mẫu: phím không tới ván thật; Tab / Enter vẫn tới nút "Tự chơi"
  if (won && campOn && CAMP_KEYS.has(e.code)) {
    // chi tiết đang mở, hoặc đang focus một nút khác "Đi tiếp" (Chơi lại, Ngắm cảnh…): để nút đó tự xử lý Enter / phím cách
    const fb = e.target && e.target.closest ? e.target.closest('button') : null;
    if (campDetail || (fb && fb.id !== 'cpNext' && e.code !== 'KeyS' && e.code !== 'ArrowDown')) return;
    e.preventDefault();
    if (!e.repeat && wonAt && performance.now() - wonAt >= WIN_KEY_DELAY && $('confirm').hidden) campKey(e.code);
    return;
  }
  if (won && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) {
    e.preventDefault();   // chặn cả "bấm" mặc định của nút đang focus, để không đi tiếp hai lần
    if (!e.repeat && wonAt && performance.now() - wonAt >= WIN_KEY_DELAY && $('confirm').hidden) nextLevel(true);
    return;
  }
  if (e.code === 'Tab' && mode === 'solo') { e.preventDefault(); if (!e.repeat) swapRole(); return; }
  // Phím cách = nhảy, chỉ khi mỗi bàn phím một người (Chơi một mình, Online). Chơi cùng thiết bị: phím cách nằm giữa hai người nên không gán.
  const spaceJump = e.code === 'Space' && activeRole();
  if (!GAME_KEYS.has(e.code) && !spaceJump) return;
  e.preventDefault();
  setTouchMode(false);
  if (e.repeat || kbHeld.has(e.code)) return;
  const k = spaceJump ? ROLES[activeRole()].keys[2] : mapKey(e.code);
  kbHeld.set(e.code, k);
  if (!keyhintT && view === 'game') keyhintT = setTimeout(() => $('keyhint').classList.add('dim'), 6000);
  if (isSkillKey(k)) fireSkill(k); else down(k, e.code);
});
addEventListener('keyup', (e) => {
  const k = kbHeld.get(e.code);
  if (k === undefined) return;
  kbHeld.delete(e.code);
  up(k, e.code);
});

// Opt-in QA (V2 · D-pad rê ngang): chỉ bật với ?controlsLab=1 (&pad=1 để bắt đầu bằng V1). URL thường giữ nguyên điều khiển gốc (V1).
// V2: cặp ← → liền nhau là MỘT vùng chạm; ngón đặt xuống bám theo hàng (pointer capture), rê qua tâm là đổi hướng không cần nhấc tay.
// Mỗi ngón là một nguồn riêng trong `holders`, nên thả một ngón không làm mất phím ngón khác đang giữ. Ngón nhảy / kỹ năng không bao giờ thành ngón di chuyển.
const slideLab = QS.get('controlsLab') === '1';
const slideToggle = document.createElement('button');
function selectSlide(enabled) {
  document.body.classList.toggle('slide-pad', enabled);
  slideToggle.textContent = enabled ? '🎮 Điều khiển: V2 · Rê ngang' : '🎮 Điều khiển: V1 · Nút gốc';
  slideToggle.setAttribute('aria-pressed', String(enabled));
}
if (slideLab) {
  slideToggle.className = 'btn small';
  slideToggle.type = 'button';
  slideToggle.onclick = () => {   // đổi ngay khi đang chơi: thả mọi input cũ, không reset màn
    releaseAll();
    selectSlide(!document.body.classList.contains('slide-pad'));
    requestAnimationFrame(fit);
  };
  $('stTitle').after(slideToggle);
  selectSlide(QS.get('pad') !== '1');
}
// Vùng trễ quanh tâm: trong khoảng ±halfGap giữ hướng cũ để ngón đặt giữa hai nút không rung trái/phải.
function slideDirection(x, center, halfGap, previous) {
  const dx = x - center;
  if (Math.abs(dx) <= halfGap) return previous;
  return dx < 0 ? -1 : 1;
}
// Nút sáng khi còn ít nhất một ngón đang giữ nó (hai ngón cùng hàng không tắt sáng của nhau).
function slidePaint(item) {
  for (const b of item.pair) b.classList.toggle('held', [...slideOwners.values()].some((o) => o.active === b));
}
function slideEnd(e) {
  const item = slideOwners.get(e.pointerId);
  if (!item) return;
  slideOwners.delete(e.pointerId);
  if (item.key) up(item.key, item);
  slidePaint(item);
}
if (slideLab) {
  for (const row of document.querySelectorAll('.padbox .row')) {
    const [left, right] = row.querySelectorAll('.pbtn:not(.jump)');
    if (!left || !right) continue;
    const steer = (e, item) => {
      // trục ngang LOGIC (ktPoint / ktRect, orientation.js): khi giao diện xoay CSS 90°, hướng trái ↔ phải của game nằm theo trục dọc màn hình
      const l = ktRect(left), r = ktRect(right), c = (l.left + r.right) / 2, x = ktPoint(e).x;
      const sign = slideDirection(x, c, Math.max(4, (l.right - l.left) * .12), item.sign ?? (x < c ? -1 : 1));
      if (sign === item.sign) return;   // chỉ đổi khi qua tâm: không gửi gì theo từng pointermove
      const next = sign < 0 ? left : right;
      if (item.key) up(item.key, item, true);   // hoãn gửi: thả hướng cũ và giữ hướng mới đi chung MỘT frame (không có frame "đứng yên" ở giữa)
      Object.assign(item, { active: next, sign, key: mapKey(next.dataset.key) });
      down(item.key, item);
      sendInput();   // down() không gửi nếu phím đã có nguồn khác giữ (bàn phím, ngón khác); trùng chữ ký thì sendInput tự bỏ qua
      slidePaint(item);
    };
    row.addEventListener('pointerdown', (e) => {
      if (!document.body.classList.contains('slide-pad') || e.target.closest('.jump')) return;
      const a = ktRect(left), b = ktRect(right), x = ktPoint(e).x;
      if (x < a.left || x > b.right) return;
      e.preventDefault();
      e.stopPropagation();   // nút ← → không tự xử lý nữa (tránh một ngón giữ hai nguồn)
      if (e.pointerType !== 'mouse') setTouchMode(true);
      if (!inputOpen()) return;
      const item = { pair: [left, right] };
      slideOwners.set(e.pointerId, item);
      try { row.setPointerCapture(e.pointerId); } catch {}   // capture lỗi: pointerup/cancel vẫn bắt ở window bên dưới
      steer(e, item);
    }, true);
    row.addEventListener('pointermove', (e) => {
      const item = slideOwners.get(e.pointerId);
      if (!item || item.pair[0] !== left) return;
      if (!inputOpen()) return slideEnd(e);
      steer(e, item);
    });
    row.addEventListener('lostpointercapture', slideEnd);
  }
  for (const name of ['pointerup', 'pointercancel']) addEventListener(name, slideEnd, true);
}

// ---- Joystick nổi (di động, một nhân vật): tâm đặt ở chỗ chạm, chỉ có trái / đứng yên / phải, đi chung đường down() / up() với nút Classic. ----
// Đơn vị CSS px, trục ngang LOGIC (ktPoint / ktRect). on / off: vùng chết lúc bắt đầu / lúc nhả hướng (off nhỏ hơn on nên ngón gần tâm không rung);
// travel: núm chạy tối đa; drag: kéo quá xa thì tâm trôi theo, để đổi hướng không phải kéo ngược cả quãng dài.
const STICK = { on: 10, off: 6, travel: 34, drag: 60 };
const CTL_KEY = 'twopaws.controls.v1';
let ctlMode = 'joystick';
try { if (localStorage.getItem(CTL_KEY) === 'classic') ctlMode = 'classic'; } catch {}
// Chơi cùng thiết bị: tám nút của hai người đã kín bề ngang, không đủ chỗ cho hai joystick → giữ Classic. ?controlsLab (QA) cũng giữ hàng nút của nó.
const joyOn = () => MOBILE && ctlMode === 'joystick' && !slideLab && !!activeRole();
function setCtl(m) {   // đổi ngay khi đang chơi: thả mọi input cũ trước, không reset màn, không đụng phòng
  if (m === ctlMode) return;
  releaseAll();
  ctlMode = m;
  try { localStorage.setItem(CTL_KEY, m); } catch {}
  if (view === 'game') { applyLayout(); requestAnimationFrame(fit); }
}
const stickDir = (dx, prev) => (Math.abs(dx) < (prev ? STICK.off : STICK.on) ? 0 : Math.sign(dx));
const stick = { id: null, x0: 0, dir: 0, key: null };   // id: ngón đang lái; ngón khác chạm vào vùng này bị bỏ qua
function stickSteer(dir) {
  if (dir === stick.dir) return;
  if (stick.key) up(stick.key, stick, true);   // hoãn gửi: thả hướng cũ và giữ hướng mới đi chung một frame
  stick.dir = dir; stick.key = dir ? mapKey(dir < 0 ? 'KeyA' : 'KeyD') : null;
  if (stick.key) down(stick.key, stick);
  sendInput();
}
function stickPaint(dx) {   // cần đi theo tâm nhưng luôn nằm trọn trong vùng chạm
  const z = ktRect($('stick')), half = $('stickRail').offsetWidth / 2;
  $('stickRail').style.left = Math.max(half, Math.min(z.width - half, stick.x0 - z.left)) + 'px';
  $('stickNub').style.transform = 'translateX(' + Math.max(-STICK.travel, Math.min(STICK.travel, dx)) + 'px)';
}
function stickMove(e) {
  if (e.pointerId !== stick.id) return;
  if (!inputOpen()) return stickEnd(e);
  const x = ktPoint(e).x;
  if (Math.abs(x - stick.x0) > STICK.drag) stick.x0 = x - Math.sign(x - stick.x0) * STICK.drag;
  stickSteer(stickDir(x - stick.x0, stick.dir));
  stickPaint(x - stick.x0);
}
function stickReset() {   // về giữa, không gửi gì (releaseAll tự xóa phím và gửi)
  stick.id = null; stick.dir = 0; stick.key = null;
  $('stickRail').style.left = $('stickNub').style.transform = '';
}
function stickEnd(e) {
  if (e.pointerId !== stick.id) return;
  stickSteer(0); stickReset();
}
$('stick').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (stick.id !== null || !inputOpen() || !joyOn()) return;
  try { $('stick').setPointerCapture(e.pointerId); } catch {}   // capture lỗi: pointerup / cancel vẫn bắt ở window (safetyEnd)
  stick.id = e.pointerId; stick.x0 = ktPoint(e).x;
  stickPaint(0);
});
$('stick').addEventListener('pointermove', stickMove);
$('stick').addEventListener('lostpointercapture', stickEnd);

// Nút cảm ứng: mỗi nút theo dõi con trỏ riêng nên giữ ← và nhấn ↑ cùng lúc được (multi-touch).
for (const b of padButtons) {
  b._ids = new Set(); b._k = null;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.pointerType !== 'mouse') setTouchMode(true);
    try { b.setPointerCapture(e.pointerId); } catch {}
    b._ids.add(e.pointerId);
    if (!b._k) { b._k = mapKey(b.dataset.key); down(b._k, b); }
    b.classList.add('held');
  });
  const end = (e) => { b._ids.delete(e.pointerId); if (!b._ids.size) releaseButton(b); };
  b.addEventListener('pointerup', end);
  b.addEventListener('pointercancel', end);
  b.addEventListener('lostpointercapture', end);
}
// Nút kỹ năng cảm ứng: bấm một lần là dùng một lần; mỗi nút theo dõi con trỏ riêng nên vừa giữ ← vừa bấm kỹ năng được.
for (const b of skillButtons) {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.pointerType !== 'mouse') setTouchMode(true);
    b.classList.add('held');
    fireSkill(mapKey(b.dataset.key));
  });
  const end = () => b.classList.remove('held');
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, end);
}
// Trạng thái nút kỹ năng: ẩn khi màn chưa mở kỹ năng; sáng khi dùng được ngay; thanh tối dâng lên khi đang hồi chiêu.
function updateSkillUi() {
  for (const b of skillButtons) {
    const role = b.dataset.role, has = view === 'game' && !!(L.skills && L.skills.includes(ROLES[role].skill));
    if (b.hidden === has) b.hidden = !has;
    if (!has) continue;
    let ready, cd = 0;
    if (role === 'tiger') { const DC = typeof DASH_CD === 'number' ? DASH_CD : 1; cd = Math.min(1, tiger.dcd / DC); ready = tiger.dcd <= 0 && (tiger.grounded || !tiger.ad) && !tiger.dead && !won; }
    else ready = !bear.grounded && !bear.slam && !bear.dead && !won;   // Slam chỉ dùng được khi đang ở trên không
    const cds = cd.toFixed(2);
    if (b._ready !== ready) { b._ready = ready; b.classList.toggle('ready', ready); b.classList.toggle('dim', !ready); }
    if (b._cd !== cds) { b._cd = cds; b.style.setProperty('--cd', cds); }   // ghi DOM chỉ khi đổi (vòng vẽ chạy 60 lần/giây)
  }
}
// Lưới an toàn: trình duyệt di động đôi khi không gửi pointerup (cử chỉ hệ thống, ngón trượt ra mép).
function safetyEnd(e) { stickEnd(e); for (const b of padButtons) if (b._ids.has(e.pointerId)) { b._ids.delete(e.pointerId); if (!b._ids.size) releaseButton(b); } }
addEventListener('pointerup', safetyEnd, true);
addEventListener('pointercancel', safetyEnd, true);
const noTouches = (e) => { if (e.touches.length === 0) {
    for (const pointerId of slideOwners.keys()) slideEnd({pointerId});
    stickEnd({ pointerId: stick.id });
    padButtons.forEach(releaseButton);
  } };
addEventListener('touchend', noTouches, { passive: true });
addEventListener('touchcancel', noTouches, { passive: true });
addEventListener('blur', releaseAll);
addEventListener('pagehide', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
// Chỉ trong màn chơi mới chặn zoom/menu ngữ cảnh/chọn chữ; các màn khác vẫn zoom được.
document.addEventListener('gesturestart', (e) => { if (view === 'game') e.preventDefault(); });
for (const ev of ['contextmenu', 'selectstart']) {
  document.addEventListener(ev, (e) => { if (view === 'game' && e.target.tagName !== 'INPUT') e.preventDefault(); });
}

function coarsePointer() {
  const mq = (q) => matchMedia(q).matches;
  return mq('(pointer: coarse)') || (navigator.maxTouchPoints > 0 && !mq('(any-pointer: fine)'));
}
function setTouchMode(v) {
  if (touchMode === v) return;
  touchMode = v;
  document.body.classList.toggle('touch', v);
  requestAnimationFrame(fit);
}
addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.pointerType === 'pen') setTouchMode(true); }, true);

function swapRole() {
  if (mode !== 'solo') return;
  TutorUI.stop();
  releaseAll();
  soloRole = soloRole === 'bear' ? 'tiger' : 'bear';
  markerRole = soloRole;
  applyLayout();
  syncHud(true);
}

// =====================================================================
// Màn hình
// =====================================================================
function showView(v) {
  TutorUI.stop();
  if (view === 'game' && v !== 'game') releaseAll();
  view = v;
  $('keypad').hidden = true;   // vào phòng / rời sảnh: đóng bàn phím số
  for (const s of VIEWS) $('screen-' + s).hidden = s !== v;
  if (v !== 'game') { paused = false; $('pause').hidden = true; }
  if (v === 'menu') { paintMenuProgress(); heroPose(); if (!campOpts.motion) settleHero(); }
  if (v === 'lobby') renderLobby();
  if (v !== 'game') setHintOpen(false);
  if (v === 'game') { lastMsg = ''; hintNow = ''; applyLayout(); syncHud(true); fit(); requestAnimationFrame(fit); }
}

function applyLayout() {
  updateSkillUi();
  const role = activeRole();
  const bearOn = mode === 'local' || role === 'bear';
  const tigerOn = mode === 'local' || role === 'tiger';
  $('pad-bear').hidden = !bearOn;
  $('pad-tiger').hidden = !tigerOn;
  $('chip-bear').hidden = $('chip-tiger').hidden = mode === 'online';
  $('swapTo').textContent = '→ ' + (soloRole === 'bear' ? 'Hổ' : 'Gấu');
  $('controls').dataset.layout = mode === 'local' ? 'split' : 'center';
  $('swap').hidden = mode !== 'solo';
  $('controls').classList.toggle('joy', joyOn());
  $('stick').dataset.role = role || '';   // màu theo nhân vật đang cầm
  const hint = {
    online: 'A W D hoặc ← ↑ →   ·   Phím cách: nhảy   ·   S hoặc ↓: kỹ năng   ·   Bạn chỉ điều khiển nhân vật của mình.',
    local: '🐻 Gấu: A W D, S dậm   ·   🐯 Hổ: ← ↑ →, ↓ Dash',
    solo: 'A W D hoặc ← ↑ →   ·   Phím cách: nhảy   ·   S hoặc ↓: kỹ năng   ·   Tab: đổi nhân vật',
  }[mode] || '';
  $('keyhint').textContent = hint;
  $('keyhint').classList.remove('dim'); clearTimeout(keyhintT); keyhintT = 0;
}
// Dòng phím dưới khung chơi: hiện khi vào chơi; người chơi bấm phím di chuyển lần đầu thì 6 giây sau mờ đi (rê chuột vào để xem lại)
let keyhintT = 0;

// Canvas luôn vừa khít khung còn lại, giữ tỉ lệ 960:470.
const VIEW_KEY = 'twopaws.view.v1', ZOOM_K = 1.6;
const viewOpts = { zoom: true, motion: 'auto' };   // motion: auto (theo hệ điều hành) · on · off
try { const v = JSON.parse(localStorage.getItem(VIEW_KEY)); if (v && typeof v.zoom === 'boolean') viewOpts.zoom = v.zoom; if (v && ['auto', 'on', 'off'].includes(v.motion)) viewOpts.motion = v.motion; } catch {}
let zoomS = 0, zoomW0 = 0, panX = 0, panLast = ['', ''];
function portraitZoom(W0, H0) { return viewOpts.zoom && view === 'game' && !campOn && innerHeight > innerWidth && !document.documentElement.classList.contains('kt-rot') && W0 < 700 && H0 > (W0 / 960) * 470 * 1.15; }
function panZoom(snap) {   // lia khung: giữ nhân vật đang điều khiển (Chơi cùng thiết bị: điểm giữa hai bạn) ở giữa
  if (!zoomS) return;
  const r = activeRole(), fx = r ? (r === 'bear' ? bear : tiger) : null;
  const x = (fx ? fx.x + fx.w / 2 : (bear.x + bear.w / 2 + tiger.x + tiger.w / 2) / 2) - camX;
  const max = Math.max(0, 960 * zoomS - zoomW0), want = Math.max(0, Math.min(max, x * zoomS - zoomW0 / 2));
  panX = snap ? want : panX + (want - panX) * .12;
  // chỉ ghi DOM khi giá trị đổi: biến CSS --vc đổi là trình duyệt phải tính lại style (mỗi khung trên điện thoại dọc)
  const tf = 'translateX(' + (-panX).toFixed(1) + 'px)', vc = (zoomW0 / 2 + panX).toFixed(1) + 'px';
  if (tf === panLast[0] && vc === panLast[1]) return;
  panLast = [tf, vc];
  const st = $('stage'); st.style.transform = tf; st.style.setProperty('--vc', vc);
}
function fit() { fitStage(); setRes(); padHud(); }
// Khung chơi lớn (di động nằm ngang, một nhân vật): khung chiếm hết chiều cao màn hình, thanh HUD và nút nổi lên trên (style.css .big).
// Chơi cùng thiết bị giữ bố cục cũ vì tám nút sẽ che kín đáy khung. Khu nghỉ (camp) cũng giữ bố cục riêng của nó.
const bigView = () => MOBILE && view === 'game' && mode !== 'local' && !slideLab && !campOn;
// Máy tính: cũng lấp đầy cửa sổ (style.css .desk). Cửa sổ rộng hơn 960:470 một chút thì phóng theo bề ngang, cắt đều trên / dưới tối đa CROP đơn vị (trời và đất), nên hai bên không còn dải mờ.
const CROP = 24, deskView = () => !MOBILE && !touchMode && view === 'game' && !slideLab && !campOn;
function padHud() {   // chữ vẽ trong canvas (mã màn, khu) dịch vào, khỏi nằm dưới các nút ở góc
  hudPad[0] = hudPad[1] = 0;
  if (!(bigView() || $('screen-game').classList.contains('over')) || getComputedStyle($('hud')).position !== 'absolute') return;
  const g = ktRect($('game')), k = 960 / (g.right - g.left), b = $('btnHint').offsetWidth ? 'btnHint' : 'btnRestart';
  if (!isFinite(k)) return;
  hudPad[0] = Math.max(0, (ktRect($('btnMenu')).right - g.left + 6) * k - 12);
  if ($(b).offsetWidth) hudPad[1] = Math.max(0, (g.right - ktRect($(b)).left + 6) * k - 12);
}
function fitStage() {
  const scr = $('screen-game'), desk = deskView();
  scr.classList.toggle('big', bigView()); scr.classList.toggle('desk', desk); scr.classList.remove('over');
  const w = $('stagewrap'), cs = getComputedStyle(w), play = $('play');
  if (play.classList.contains('camp-on') && !play.classList.contains('camp-detail') && getComputedStyle(play).flexDirection === 'column') {
    // End Screen v3 (dọc): cảnh rộng hết cột, cao vừa để kết quả + CTA nằm gọn trong màn hình; màn quá thấp thì giữ tối thiểu 40% và cho cuộn
    const ps = getComputedStyle(play), H = play.clientHeight - parseFloat(ps.paddingTop) - parseFloat(ps.paddingBottom) - (parseFloat(ps.rowGap) || 0) - $('camp').offsetHeight;
    const s = Math.min(w.clientWidth / 960, Math.max(H, play.clientHeight * .4) / 470), st = $('stage');
    if (!(s > 0)) return;
    st.style.width = Math.floor(960 * s) + 'px';
    st.style.height = Math.floor(470 * s) + 'px';
    play.style.setProperty('--cw', Math.max(Math.floor(960 * s), 660) + 'px');   // phần kết quả rộng bằng cảnh (tối thiểu 660 px) để cả khối thẳng hàng
    return;
  }
  const W0 = w.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const H0 = w.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (!W0 || !H0) return;
  // Mobile Portrait (Phase 6): khung chơi phóng to theo chiều cao còn trống, cắt hai bên và lia theo nhân vật đang điều khiển.
  // Chỉ là cách HIỂN THỊ canvas (CSS): engine, camera theo khu và luật không đổi.
  const zoom = portraitZoom(W0, H0);
  w.classList.toggle('zoom', zoom);
  if (zoom) {
    const s = zoomS = Math.min(H0 / 470, (W0 / 960) * ZOOM_K), st = $('stage');
    zoomW0 = W0;
    st.style.width = Math.floor(960 * s) + 'px';
    st.style.height = Math.floor(470 * s) + 'px';
    panZoom(true);
    return;
  }
  zoomS = 0; $('stage').style.transform = ''; panLast = ['', ''];
  const s = Math.min(W0 / 960, H0 / (desk ? 470 - CROP : 470)), st = $('stage');
  if (desk) scr.classList.toggle('over', (H0 - 470 * s) / 2 + 14 * s < $('hud').offsetHeight);   // thanh HUD đè lên cảnh (cửa sổ cao thì nó nằm ở dải trống phía trên)
  st.style.width = Math.floor(960 * s) + 'px';
  st.style.height = Math.floor(470 * s) + 'px';
}
// ---- Lấp viền: khoảng trống quanh khung chơi (cửa sổ cao hoặc rộng hơn 960:470) tô bằng mép cảnh kéo dài ra.
// Vẽ vào canvas nhỏ (1/12 cỡ khung) nên phóng lên tự mờ; 3 khung vẽ một lần. Chỉ là hình nền: tọa độ, camera, va chạm không đổi; không che câu đố.
let bgTick = 0;
function paintStageBg() {
  if (++bgTick % 3) return;
  const bg = $('stageBg'), cv = $('game'), wrap = $('stagewrap');
  const wr = ktRect(wrap), r = ktRect(cv);
  const f = 1 / 12, W = Math.max(1, Math.round(wr.width * f)), H = Math.max(1, Math.round(wr.height * f));
  if (bg.width !== W || bg.height !== H) { bg.width = W; bg.height = H; }
  const g = bg.getContext('2d'), x = (r.left - wr.left) * f, y = (r.top - wr.top) * f, w = r.width * f, h = r.height * f;
  if (!cv.width || w < 1 || (x < .5 && y < .5 && x + w > W - .5 && y + h > H - .5)) return;   // không có viền: khỏi vẽ
  const sx = cv.width / 960, sy = cv.height / 470, e = 6;   // dải mép 6 đơn vị logic (dưới các ô chữ HUD, bắt đầu ở y 16)
  g.clearRect(0, 0, W, H);
  if (x > 0) g.drawImage(cv, 0, 0, e * sx, cv.height, 0, y, x + .5, h);                      // trái
  if (x + w < W) g.drawImage(cv, cv.width - e * sx, 0, e * sx, cv.height, x + w - .5, y, W - x - w + .5, h);   // phải
  g.drawImage(cv, x, y, w, h);
  if (y > 0) g.drawImage(bg, 0, Math.ceil(y), W, 1, 0, 0, W, Math.ceil(y));                                    // trên: kéo dài hàng trên cùng (cả góc)
  if (y + h < H) g.drawImage(bg, 0, Math.floor(y + h) - 1, W, 1, 0, Math.floor(y + h), W, H - Math.floor(y + h));   // dưới
}
// ---- High-DPI: bộ đệm #game = cỡ hiển thị × DPR (có trần DPR và trần tổng điểm ảnh); tọa độ logic vẫn 960×470 (game.js draw() setTransform).
// Chỉ đổi độ nét khi vẽ, không đụng engine / camera / mạng. Chỉ tính lại khi đổi cỡ, không trong vòng lặp.
const GFX_KEY = 'twopaws.gfx.v1', GFX_LEVELS = ['low', 'medium', 'high', 'ultra'];
const GFX = {   // dpr: trần devicePixelRatio; mp: trần điểm ảnh (triệu). k không bao giờ dưới 1 = bản cũ 960×470
  low: { dpr: 1, mp: 0 },          // giống bản trước: 960×470, nhẹ nhất
  medium: { dpr: 1.5, mp: 1.6 },   // ~1080p cửa sổ, điện thoại DPR 1.5
  high: { dpr: 2, mp: 3.7 },       // 1440p, 1080p ở 125–150 %
  ultra: { dpr: 3, mp: 8.3 },      // tới 4K
};
let gfxMode = 'auto';
try { const g = localStorage.getItem(GFX_KEY); if (g === 'auto' || GFX[g]) gfxMode = g; } catch {}
// Auto: máy tính bắt đầu ở high, cảm ứng ở medium (fill-rate GPU điện thoại yếu hơn); tụt một bậc nếu FPS thấp kéo dài (không tự tăng lại để khỏi chập chờn)
let gfxAuto = coarsePointer() ? 'medium' : 'high';
function gfxLevel() { return gfxMode === 'auto' ? gfxAuto : gfxMode; }
function setRes() {
  const cv = $('game'), cw = cv.clientWidth;
  if (!cw) return;   // đang ẩn: tính lại khi hiện (showView gọi fit)
  const q = GFX[gfxLevel()], k = Math.max(1, Math.min(cw * Math.min(devicePixelRatio || 1, q.dpr) / 960, Math.sqrt(q.mp * 1e6 / (960 * 470))));
  const rw = Math.round(960 * k), rh = Math.round(470 * k);
  if (cv.width !== rw || cv.height !== rh) { cv.width = rw; cv.height = rh; }   // đổi cỡ bộ đệm xóa canvas: khung kế tiếp vẽ lại đủ
}
function setGfx(m) { gfxMode = m; try { localStorage.setItem(GFX_KEY, m); } catch {} setRes(); }
// Dò FPS cho Auto: chỉ khi đang chơi và tab đang hiện. FPS < 45 trong 4 s thì tụt thử một bậc; nếu FPS không khá hơn
// (máy khóa 30 Hz: tiết kiệm pin, tab nền) thì trả lại bậc cũ và thôi tự chỉnh, vì độ phân giải không phải nguyên nhân.
const gfxFps = { n: 0, t0: 0, last: 0, prev: '', prevFps: 0, done: false };
function gfxFrame(t) {
  const f = gfxFps, gap = t - f.last; f.last = t;   // dt của vòng lặp bị chặn 0,1 s nên tự đo khoảng cách khung (cả lúc vừa quay lại từ Menu)
  if (gfxMode !== 'auto' || f.done || document.hidden || gap > 100) { f.t0 = 0; return; }
  if (!f.t0) { f.t0 = t; f.n = 0; return; }
  f.n++;
  if (t - f.t0 < 4000) return;
  const fps = f.n * 1000 / (t - f.t0);
  f.t0 = 0;
  if (f.prev) {   // vừa tụt thử: không khá hơn 15 % thì trả lại
    if (fps < f.prevFps * 1.15) { gfxAuto = f.prev; f.done = true; setRes(); }
    f.prev = '';
  } else if (fps < 45 && gfxAuto !== 'low') { f.prev = gfxAuto; f.prevFps = fps; gfxAuto = GFX_LEVELS[GFX_LEVELS.indexOf(gfxAuto) - 1]; setRes(); }
}
// DPR đổi mà không có resize (kéo cửa sổ sang màn hình khác): media query theo DPR hiện tại
(function watchDpr() { matchMedia('(resolution: ' + devicePixelRatio + 'dppx)').addEventListener('change', () => { setRes(); watchDpr(); }, { once: true }); })();
{ const ro = new ResizeObserver(fit); ro.observe($('stagewrap')); ro.observe($('play')); ro.observe($('camp')); }
addEventListener('resize', fit);   // không thả phím ở đây: thanh địa chỉ trên di động đổi cỡ cũng gây resize
let fitLater = 0;
addEventListener('orientationchange', () => { releaseAll(); clearTimeout(fitLater); fitLater = setTimeout(fit, 250); });   // xoay liên tục: một lần fit

// ---- HUD ----
let hudKey = '', hudIndex = -1;
function pstate(role) {
  if (!netSeen) return ['wait', 'Đang kết nối…'];
  if (role !== online?.role && !seatsFull) return ['off', 'Chưa vào phòng'];
  if (players[role]) return ['on', 'Đã kết nối'];
  return role === hostRole ? ['off', 'Mất kết nối'] : ['wait', 'Đang kết nối…'];
}
function paintPlayer(dotId, textId, role) {
  const [cls, txt] = pstate(role);
  const d = $(dotId);
  d.className = 'dot ' + cls;
  if (textId) $(textId).textContent = txt;
}
function syncHud(force) {
  if (hudIndex !== index) { hudIndex = index; lastMsg = ''; hintNow = ''; }
  const key = [view, mode, index, won, checkpoint, online?.role, soloRole, roomReady, netSeen, netWeak, upWeak, players.bear, players.tiger, seatsFull, campKeyState()].join('|');
  if (!force && key === hudKey) return;
  hudKey = key;
  if (won && view === 'game') saveWin(index);   // qua màn thì mở màn kế trong nhóm (mọi chế độ, trên thiết bị này)
  const g = groupInfo(L.group);
  $('hudLevel').textContent = (L.world ? 'World ' + L.world + ' · ' : ({ lab: 'Lab ', tlab: 'Terrain ', vlab: 'Lab v2 ', mlab: 'Mini game ' }[L.group] || 'Tutorial ')) + (index - g.start + 1) + '/' + g.count;
  $('pRetry').hidden = !checkpoint || won;
  const badge = $('hudBadge');
  if (mode === 'online') { badge.textContent = 'Bạn: ' + ROLES[online.role].emoji + ' ' + ROLES[online.role].name; badge.className = 'badge ' + online.role; }
  else if (mode === 'solo') { badge.textContent = 'Đang chơi: ' + ROLES[soloRole].emoji + ' ' + ROLES[soloRole].name; badge.className = 'badge ' + soloRole; }
  else { badge.textContent = '🐻 + 🐯 · 2 người'; badge.className = 'badge'; }
  $('hudNet').hidden = mode !== 'online';
  if (hintOpen) paintHint();   // đổi nhân vật (Chơi một mình): đổi biểu tượng vai
  if (mode === 'online') { paintPlayer('hudBearDot', null, 'bear'); paintPlayer('hudTigerDot', null, 'tiger'); }
  const camp = won && view === 'game' && !!L.world;   // Campsite v2: màn của World dùng khu nghỉ + bảng kết quả mới; Tutorial / Lab giữ như cũ
  $('winBtns').hidden = !(won && view === 'game' && !scoredLevel()) || camp;
  if (won && !wonAt) wonAt = performance.now(); else if (!won) wonAt = 0;
  showResults(won && view === 'game' && scoredLevel() && !camp);
  showCamp(camp);
  $('hud').classList.toggle('won', won);
  $('hud').classList.toggle('camp-won', camp);   // End Screen v3: "Chơi lại màn" đã ở CTA, không lặp ở HUD
  const te = won && tutEnd(), rd = te && mode === 'online' ? campReady() : null, me = online?.role, mate = me === 'bear' ? 'tiger' : 'bear';
  $('winNext').textContent = te ? (rd && rd[me] ? 'Đã sẵn sàng ✓' : 'Bắt đầu World 1 →') : lastInGroup() ? 'Về Menu' : 'Đi tiếp thôi! →';
  $('winNext').disabled = te && mode === 'online' && (campBusy || !campNet || !roomReady);
  $('winAgain').textContent = te ? (mode === 'online' ? '↻ Chơi lại màn' : '↻ Chơi lại Tutorial') : '↻ Chơi lại';
  $('winMenu').hidden = !te;
  winLine = !rd ? '' : rd[me] ? 'Đợi ' + ROLES[mate].name + ' sẵn sàng nữa là đi…' : rd[mate] ? ROLES[mate].name + ' đã sẵn sàng, đang đợi bạn!' : 'Cả hai cùng bấm thì mới lên đường.';
  const banner = $('netBanner');
  banner.hidden = !(mode === 'online' && (!roomReady || netWeak || upWeak));
  if (!banner.hidden) {
    $('bannerTitle').textContent = lostLong ? 'Chưa nối lại được · kiểm tra mạng (vẫn tự thử lại)' : roomReady && netWeak ? 'Mạng yếu · đang chờ dữ liệu…' : roomReady && upWeak ? 'Mạng yếu · thao tác của bạn chưa gửi được…' : seatsFull ? 'Mất kết nối · chờ nối lại…' : 'Chờ người chơi thứ hai…';
    paintPlayer('bnBearDot', 'bnBear', 'bear'); paintPlayer('bnTigerDot', 'bnTiger', 'tiger');
  }
}
// Gợi ý v2: gợi ý của màn / khu (và cách chơi mini game) KHÔNG tự hiện đè lên màn chơi. Sang khu mới thì nút 💡 trên HUD sáng nhẹ;
// bấm 💡 mới hiện nội dung (trong thanh HUD): lần 1 gợi ý nhẹ (L.nudges), lần 2 cách làm, lần 3 đóng; chạm vào ô gợi ý hoặc Esc để đóng sớm. Khu đã xem cách làm thì mở lại là cách làm. Không tạm dừng game (mọi chế độ). Thông báo ngắn (checkpoint…) vẫn hiện như cũ.
let lastMsg = '', hintNow = '', hintOpen = false, hintFull = false;
// Điện thoại: đổi tên phím trong câu gợi ý sang nút cảm ứng (⬇ = dậm của Gấu, ⚡ = Dash của Hổ, ← ↑ → = di chuyển / nhảy)
function hintFor(h) {
  if (!touchMode || !h) return h;
  return h.replace('nhấn S (nút ⬇)', 'nhấn nút ⬇').replace(/Dash \(S hoặc ⬇\)/, 'Dash (nút ⚡)').replace(/\((S\/⬇|S)\)/g, '(nút ⬇)');
}
function nudgeFor(h) {   // câu nhẹ của gợi ý h; null = không có (khu nghỉ, mini game, Lab): hiện thẳng h
  const i = L.hints ? L.hints.indexOf(h) : -1;
  return (L.nudges && (i >= 0 || h === L.hint) && L.nudges[Math.max(0, i)]) || null;
}
const hintStep = (h) => (hintFull && h === hintNow ? null : nudgeFor(h));   // câu nhẹ còn phải hiện trước; null = tới nấc cách làm
function pressHint() {
  if (TutorUI.on()) { TutorUI.toggle(); return; }   // Tutorial: 💡 mở cách làm + Xem mẫu ngay trong màn
  if (hintOpen && hintStep(hintNow)) { hintFull = true; setHintOpen(true); } else setHintOpen(!hintOpen);
}
function paintHint() {
  const role = activeRole();
  $('hintText').textContent = (role ? ROLES[role].emoji + ' ' : '') + (hintStep(hintNow) ? hintStep(hintNow) + ' (💡 cách làm)' : hintFor(hintNow));
}
// Dọc: ô gợi ý nằm trong khoảng trống giữa HUD và khung chơi; màn hình thấp (320×568) thì co ô lại và cuộn bên trong, không đè lên canvas
function fitHint() {
  const p = $('hintPanel');
  p.style.maxHeight = '';
  if (!hintOpen || getComputedStyle(p).position !== 'absolute') return;
  const room = ktRect($('game')).top - ktRect($('hud')).bottom - 6;
  p.style.maxHeight = Math.max(40, Math.floor(room)) + 'px';
}
addEventListener('resize', () => requestAnimationFrame(fitHint));
function setHintOpen(v) {
  hintOpen = v && view === 'game';
  $('hintPanel').hidden = !hintOpen;
  $('hud').classList.toggle('hint-open', hintOpen);
  $('btnHint').setAttribute('aria-expanded', String(hintOpen));
  if (hintOpen) { $('btnHint').classList.remove('glow'); paintHint(); }
  fitHint();
}
function setHint(h) {
  if (h === hintNow) return;
  hintNow = h; hintFull = false;
  if (hintOpen) paintHint();
  else if (h) { const b = $('btnHint'); b.classList.remove('glow'); void b.offsetWidth; b.classList.add('glow'); }   // khu mới: sáng lại từ đầu
}
setStatus = (msg) => {
  if (msg === lastMsg) return;
  lastMsg = msg;
  const el = $('statusMsg');
  const isHint = !!msg && (msg === L.hint || (L.hints && L.hints.includes(msg)) || Object.values(MINI_HELP).includes(msg));
  if (isHint) setHint(msg);
  el.textContent = isHint ? '' : msg;
  el.hidden = isHint || !msg;
};

// ---- Pause / Menu / xác nhận chơi lại ----
function openPause() {
  if (view !== 'game' || paused) return;
  TutorUI.stop();
  releaseAll();
  paused = true;
  $('pause').hidden = false;
  $('pauseNote').textContent = mode === 'online' ? 'Game online vẫn chạy khi bạn mở menu.' : '';
  $('pHint').textContent = hintStep(levelHint()) || hintFor(levelHint());
  $('pLeave').textContent = mode === 'online' ? 'Rời phòng · về Menu' : 'Về Menu';
  $('pFs').hidden = !fsSupported;
  $('pResume').focus();
}
function closePause() { paused = false; $('pause').hidden = true; $('confirm').hidden = true; }
// Hộp xác nhận dùng chung: 'restart' (chơi lại cả màn) hoặc 'retry' (về checkpoint gần nhất). Online: cả hai người cùng chịu, nên luôn hỏi.
let confirmKind = 'restart';
function openConfirm(kind = 'restart') {
  if (view !== 'game') return;
  confirmKind = kind;
  TutorUI.stop();
  releaseAll();
  paused = true;
  $('pause').hidden = true;
  const retry = kind === 'retry';
  $('cTitle').textContent = retry ? (checkpoint ? 'Về checkpoint gần nhất?' : 'Về đầu màn?') : 'Chơi lại từ đầu màn?';
  $('cNote').textContent = retry && !checkpoint ? 'Chưa mở checkpoint nào nên cả hai sẽ về đầu màn. Điểm đã nhặt vẫn giữ.' : retry
    ? (mode === 'online' ? 'Cả hai người sẽ về checkpoint gần nhất; cần gạt, hộp… trở lại như lúc mở cờ.' : 'Gấu và Hổ về checkpoint gần nhất; cần gạt, hộp… trở lại như lúc mở cờ.')
    : (mode === 'online' ? 'Cả hai người sẽ bắt đầu lại màn này.' : 'Màn này sẽ bắt đầu lại từ đầu.');
  $('confirm').hidden = false;
  $('cCancel').focus();   // mặc định là Hủy: hộp này để tránh bấm nhầm, Enter ngay không được làm mất tiến trình
}
function doRestart() {
  const retryIt = confirmKind === 'retry';
  closePause();
  lastMsg = '';
  Sound.ui('Retry');
  if (mode === 'online') command(retryIt ? 'retry' : 'reset');
  else { Sound.reset(); if (retryIt) retry(); else { reset(); freshRun(); } releaseAll(); }
}
const tutEnd = () => L.group === 'tutorial' && lastInGroup();   // T08: thẻ hoàn thành Tutorial
function nextLevel(byKey = false) {
  if (tutEnd()) { if (mode === 'online') tutorialReady(byKey); else { next(); freshRun(); releaseAll(); } return; }   // sang W1-01, giữ nguyên chế độ
  if (lastInGroup()) { $('pLeave').onclick(); return; }   // màn cuối của Tutorial / Adventure: về Menu (Online: rời phòng)
  if (mode === 'online') { command('next'); return; }
  next(); freshRun(); releaseAll();
}

// ---- Kết quả bên lửa trại (Gameplay v2 · M4) ----
// Chỉ trình bày sổ điểm `ledger` của engine (ở Online là bản server gửi): không tự tính lại điểm, không lưu, nên refresh / nối lại / gửi trùng không cộng thêm gì.
// Điểm hiện ra là MỘT tổng chung (sharedTotal trong game.js: Gấu + Hổ + đội); bảng chỉ giữ thống kê không phải điểm, không xếp hạng hai người.
// Danh hiệu chỉ dùng số liệu có thật trong sổ; không suy đoán ý định (không có "Nam châm hút chông": engine chưa ghi nguyên nhân chết).
function resultTitles(g) {
  const t = [], R = ['bear', 'tiger'], E = { bear: '🐻', tiger: '🐯' };
  const top = (f, min) => { const v = R.map(f), m = Math.max(...v); return m >= min ? R.filter((r, i) => v[i] === m) : []; };
  const tag = (rs, name) => { if (rs.length) t.push(rs.map((r) => E[r]).join('') + ' ' + name); };
  tag(top((r) => g.score[r] - g.mini[r], 1), 'Vua săn kho báu');
  if (g.ride >= 3) tag(['bear'], 'Xe ôm tận tâm');
  tag(top((r) => g.brain[r], 1), 'Bộ não của team');
  tag(top((r) => g.deaths[r], 3), 'Chiến thần hồi sinh');
  if (!g.deaths.bear && !g.deaths.tiger) t.push('🐻🐯 Cặp đôi hoàn hảo');
  return t;
}
let resultsShown = false;
function showResults(on) {
  const box = $('results');
  if (!on) { box.hidden = true; resultsShown = false; return; }
  const g = ledger;
  $('rsSub').textContent = (L.world ? 'World ' + L.world + ' · ' : 'Lab · ') + L.id + ' ' + L.name + ' · cả hai đã về lửa trại';
  $('rsRank').textContent = '⭐ ' + sharedTotal(g.score);
  const rows = [['Vật phẩm đã nhặt', g.items.bear, g.items.tiger], ['Thắng mini game', g.wins.bear, g.wins.tiger], ['Hồi sinh', g.deaths.bear, g.deaths.tiger]];
  const body = $('rsBody'); body.textContent = '';
  for (const row of rows) {
    const tr = document.createElement('tr');
    for (const v of row) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    body.append(tr);
  }
  const solved = Object.keys(g.solved || {}).length, chests = g.items.team;
  $('rsTeam').textContent = [solved && 'puzzle đã giải: ' + solved, chests && 'kho báu chung: ' + chests].filter(Boolean).join(' · ');
  const tl = $('rsTitles'); tl.textContent = '';
  for (const s2 of resultTitles(g)) { const sp = document.createElement('span'); sp.textContent = s2; tl.append(sp); }
  saveJourney(g);
  $('rsNext').textContent = lastInGroup() ? 'Về Menu' : 'Đi tiếp →';
  $('rsMenu').hidden = lastInGroup();   // màn cuối nhóm: nút chính đã là Về Menu
  box.hidden = false;
  if (!resultsShown) { resultsShown = true; $('rsNext').focus({ preventScroll: true }); }
}
// ---- Tổng kết World: lưu kết quả lượt thắng GẦN NHẤT của từng màn (chỉ trên thiết bị này, chỉ đọc từ sổ điểm engine). Thắng màn cuối World thì
// hiện tổng các màn của World đó. Màn chưa có kết quả ghi trên thiết bị này (vd. chơi ở máy khác) được nêu rõ, không tự bịa số.
const JOURNEY_KEY = 'twoPawsJourney';
function loadJourney() { try { const j = JSON.parse(localStorage.getItem(JOURNEY_KEY)); return j && typeof j === 'object' ? j : {}; } catch { return {}; } }
function saveJourney(g, extra) {
  if (!L.world) return;
  const j = loadJourney(), pick = (o) => ({ bear: o.bear | 0, tiger: o.tiger | 0 });
  j[L.id] = { score: { ...pick(g.score), team: g.score.team | 0 }, items: { ...pick(g.items), team: g.items.team | 0 }, mini: pick(g.mini), wins: pick(g.wins),
    deaths: pick(g.deaths), brain: pick(g.brain), solved: Object.keys(g.solved || {}).length, solo: mode === 'solo', ...(extra || {}) };
  try { localStorage.setItem(JOURNEY_KEY, JSON.stringify(j)); } catch {}
}
// Tổng kết World: chỉ ĐỌC các lượt thắng đã lưu trên thiết bị này (không cộng dồn, không suy ra màn chưa có số liệu).
function worldData() {
  const lv = levels.filter((l) => l.group === L.group), ids = lv.map((l) => l.id), j = loadJourney(), have = ids.filter((id) => j[id]);
  const sum = (f) => have.reduce((a, id) => a + (f(j[id]) | 0), 0), pair = (k) => ({ bear: sum((r) => r[k].bear), tiger: sum((r) => r[k].tiger) });
  const timed = have.filter((id) => typeof j[id].ms === 'number');
  return { lv, ids, j, have: have.length, count: ids.length, missing: ids.filter((id) => !j[id]), complete: have.length === ids.length,
    score: pair('score'), items: pair('items'), mini: pair('mini'), wins: pair('wins'), brain: pair('brain'), deaths: pair('deaths'),
    team: sum((r) => r.score.team), chest: sum((r) => r.items.team), solved: sum((r) => r.solved), loot: sum((r) => r.items.bear + r.items.tiger + r.items.team),
    ms: timed.length === ids.length ? timed.reduce((a, id) => a + j[id].ms, 0) : null, timed: timed.length,
    scoring: lv.some((l) => l.items || l.puzzles || l.mini || l.bonus) };   // World chưa có màn tính điểm: hiện "—", không giả 0 điểm
}
// Danh hiệu cả World: CHỈ khi đủ số liệu mọi màn. Solo: không công bố ai dẫn điểm.
function worldTags(W) {
  if (!W.complete) return [];
  const t = ['🏆 Trọn vẹn ' + W.count + ' màn World ' + L.world];
  if (!W.deaths.bear && !W.deaths.tiger) t.push('🐻🐯 Cả World không hồi sinh lần nào');
  return t;
}
$('rsNext').onclick = () => nextLevel();
$('rsAgain').onclick = () => { lastMsg = ''; if (mode === 'online') command('reset'); else { reset(); freshRun(); releaseAll(); } };
$('rsMenu').onclick = () => $('pLeave').onclick();

// =====================================================================
// End Screen v3 · Campsite + Ready System (màn của World). Tutorial / Lab giữ thẻ cũ.
// Ba giao diện: (1) cuối màn 1–4, (2) cuối World (màn 5) — cùng bố cục: cảnh nghỉ ở trên, kết quả NGẮN, CTA giữa;
// (3) chi tiết / tổng kết World: giao diện riêng, chỉ mở khi bấm, "Quay lại" về đúng khu nghỉ (không đổi Ready, điểm, cảnh).
// Số liệu chỉ ĐỌC: sổ điểm `ledger` của engine (Online: bản server gửi), `deathCount`, thời gian màn (Local/Solo: đếm tick mô phỏng ở vòng lặp;
// Online: server đếm tick). Không tự tính điểm, không bịa số khi thiếu dữ liệu.
// Ready: Solo = một lần bấm "Đi tiếp". Local = Gấu và Hổ mỗi người xác nhận (nút hoặc S / ↓), rồi "Đi tiếp". Online = mỗi máy chỉ đổi ready của VAI mình
// (server kiểm tra token), server giữ ready theo epoch màn và kiểm tra lại cả hai khi nhận "Đi tiếp"; chuyển màn đúng một lần.
// Hiệu ứng: không có nút bật/tắt trên màn kết quả. Đèn, lửa, hạt luôn dịu; chuyển động theo cài đặt giảm chuyển động của thiết bị.
// =====================================================================
let campOn = false, campHide = false, campDetail = false, runMs = 0, campNet = null, campLocal = { bear: false, tiger: false }, campBusy = false, campW = null;
const CAMP_KEYS = new Set(['Enter', 'NumpadEnter', 'Space', 'KeyS', 'ArrowDown']);
const campRM = matchMedia('(prefers-reduced-motion: reduce)');
campOpts.lights = true;
const applyMotion = () => { campOpts.motion = viewOpts.motion === 'auto' ? !campRM.matches : viewOpts.motion === 'on'; };   // Cài đặt › Chuyển động
applyMotion(); if (campRM.addEventListener) campRM.addEventListener('change', applyMotion);
function freshRun() { TutorUI.begin(); runMs = 0; campLocal = { bear: false, tiger: false }; }
function fmtTime(ms) {
  const t = Math.round(ms / 1000), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s2 = t % 60, p2 = (n) => String(n).padStart(2, '0');
  return (h ? h + ':' + p2(m) : p2(m)) + ':' + p2(s2);
}
function campReady() { return mode === 'online' ? (campNet ? { bear: !!campNet.bear, tiger: !!campNet.tiger } : { bear: false, tiger: false }) : campLocal; }
function campAll() { const r = campReady(); return mode === 'solo' || (r.bear && r.tiger && (mode !== 'online' || roomReady)); }
function campKeyState() { if (!won || !(L.world || tutEnd())) return ''; const r = campReady(); return [r.bear, r.tiger, campNet ? campNet.e + ':' + campNet.ms : '', campHide, campDetail, campBusy].join(','); }
// Màn cuối World → World kế (nếu đã có màn) / kết thúc hành trình (World 8) / World kế chưa phát hành: về chọn màn (Online: về Menu).
function campNextWorld() { return campFinal() ? WORLDS.find((w) => w.n === L.world + 1) : null; }
function campExit() { if (!campFinal()) return ''; const nw = campNextWorld(); return !nw ? 'end' : hasLevels(nw.group) ? '' : 'soon'; }
function campNextLabel() {
  const ex = campExit(), nw = campNextWorld();
  if (ex === 'end') return 'Kết thúc hành trình';
  if (ex === 'soon') return mode === 'online' ? 'Về Menu' : 'Về chọn màn';
  return nw ? 'Sang World ' + nw.n + ' →' : 'Đi tiếp →';
}
function campMenuLabel() { return mode === 'online' ? 'Rời phòng' : 'Về chọn màn'; }
function campLeave() { const m = mode; $('pLeave').onclick(); if (m !== 'online') openPicker(m); }   // rời phòng / về chọn màn: không cần Ready
function campTitlesFor(g, ok) {   // danh hiệu: chỉ khi có số liệu thật (Online màn không tính điểm: server không gửi sổ điểm). Solo: chỉ danh hiệu chung của đội.
  const t = ok ? resultTitles(g) : deathCount === 0 ? ['🐻🐯 Cặp đôi hoàn hảo'] : [];
  return mode === 'solo' ? t.filter((s2) => s2 === '🐻🐯 Cặp đôi hoàn hảo') : t;   // Solo: không so Gấu với Hổ (kể cả đồng hạng)
}
let campShown = false, campFor = '';
function showCamp(on) {
  campOn = on;
  const play = $('play');
  play.classList.toggle('camp-on', on);
  if (!on) {
    if (campShown) { campShown = false; campHide = false; campDetail = false; $('camp').hidden = true; $('cpDetail').hidden = true; play.classList.remove('camp-mini', 'camp-detail'); fit(); }
    return;
  }
  const forKey = index + ':' + (campNet ? campNet.e : '');   // màn mới / lượt mới (kể cả khi không thấy khung hình nào chưa thắng giữa hai màn): điền lại
  let first = false;
  if (!campShown || campFor !== forKey) { first = !campShown; campShown = true; campFor = forKey; if (first) { campHide = false; campDetail = false; } fillCamp(); }
  play.classList.toggle('camp-mini', campHide && !campDetail);
  play.classList.toggle('camp-detail', campDetail);
  $('camp').hidden = campDetail; $('cpDetail').hidden = !campDetail;
  if (campDetail) fillDetail();
  paintCamp();
  fit();
  if (first) setTimeout(() => $('cpNext').focus({ preventScroll: true }), 0);
}
function fillCamp() {
  const g = ledger, scoredHere = scoredLevel(), ok = scoredHere || mode !== 'online', T = campTheme(L.world), fin = campFinal();
  const info = groupInfo(L.group), pos = index - info.start + 1, ms = campTime();
  if (ok) saveJourney(g, typeof ms === 'number' ? { ms } : {});   // ghi đè đúng màn này (không cộng dồn khi nối lại / mở lại bảng)
  const W = campW = fin ? worldData() : null;
  // "Hoàn thành World" CHỈ khi thiết bị này có kết quả thắng của mọi màn trong World; thiếu số liệu (vào thẳng màn cuối, đổi máy,
  // xóa tiến trình…) thì chỉ là "về tới cuối World" + ghi chú số màn có số liệu.
  const full = !!(W && W.complete);
  $('cpEyebrow').textContent = fin ? (full ? 'Hành trình hoàn thành' : 'Màn cuối World hoàn thành') : 'Màn chơi hoàn thành';
  $('cpTitle').textContent = fin ? (full ? 'Hoàn thành World ' + L.world + '!' : 'Về tới cuối World ' + L.world + '!') : 'Cùng nghỉ một chút nào!';
  $('cpSub').textContent = fin ? T.msg : L.id + ' · ' + L.name + ' · Hai bạn đã về đích.';
  const notes = [], titles = campTitlesFor(g, ok);
  let msg;
  if (W) {   // ---- cuối World: tổng các màn đã lưu trên thiết bị này ----
    const pts = W.scoring;
    $('cpTeam').textContent = pts ? sharedTotal(W.score, W.team) : '—';
    $('cpThirdL').textContent = 'Hoàn thành'; $('cpThird').textContent = W.have + '/' + W.count + ' màn';
    if (!pts) notes.push('World ' + L.world + ' chưa có vật phẩm / puzzle tính điểm');
    if (!W.complete) notes.push('Tổng chỉ gồm ' + W.have + '/' + W.count + ' màn có số liệu trên thiết bị này');
    else if (W.ms === null) notes.push('Thời gian chỉ có ở ' + W.timed + '/' + W.count + ' màn nên không cộng tổng');
    const tags = worldTags(W);
    msg = tags.length ? tags.join(' · ') : '♥ Cả hai đã cùng về tới cuối World ' + L.world;
  } else {   // ---- màn 1–4: chỉ kết quả màn này ----
    $('cpTeam').textContent = scoredHere ? sharedTotal(g.score) : '—';
    $('cpThirdL').textContent = 'Hồi sinh'; $('cpThird').textContent = deathCount;
    if (!scoredHere) notes.push('Màn này không có vật phẩm / puzzle tính điểm');
    msg = titles.length ? titles.join(' · ') : '♥ Không ai bị bỏ lại phía sau';
  }
  $('cpNote').hidden = !notes.length; $('cpNote').textContent = notes.join(' · ');
  // emoji nhân vật → tên (thẻ điểm đã có avatar vẽ thật); vẫn giữ rõ danh hiệu thuộc về ai
  $('cpTitles').textContent = msg.split(' · ').map((t) => t === '🐻🐯 Cặp đôi hoàn hảo' ? 'Cặp đôi hoàn hảo'
    : t.replace(/^🐻🐯 (?!Cả)/, 'Gấu & Hổ: ').replace(/^🐻🐯 /, '').replace(/^🐻 (?!Gấu)/, 'Gấu: ').replace(/^🐯 (?!Hổ)/, 'Hổ: ').replace(/^(🐻|🐯) /, '')).join(' · ');
  $('cpAgain').textContent = '↻ Chơi lại màn' + (fin ? ' ' + pos : '');
  campLabel('cpDetailBtn', fin ? 'Tổng kết World' : 'Chi tiết màn');
  campLabel('cpMenu', campMenuLabel()); $('cdMenu').textContent = campMenuLabel();
  for (const [id, b, s] of [['cpAvBear', true, 96], ['cpAvTiger', false, 96], ['cdAvBear', true, 96], ['cdAvTiger', false, 96], ['cpRavBear', true, 64], ['cpRavTiger', false, 64]]) { const x = $(id).getContext('2d'); x.clearRect(0, 0, s, s); drawAvatar(x, s, s, b); }
  // giỏ vật phẩm trong cảnh: số vật phẩm THẬT (màn 1–4: màn này; cuối World: tổng các màn đã lưu)
  campOpts.loot = W ? W.loot : scoredHere ? g.items.bear + g.items.tiger + g.items.team : 0;
  if (typeof onCampAmbience === 'function') try { onCampAmbience(T.ambience, fin); } catch {}
}
// ---- Giao diện 3: chi tiết màn (1–4) / tổng kết World (5). Dùng lại số đã hiện ở khu nghỉ + bảng nhẹ + danh sách màn. ----
function fillDetail() {
  const W = campW, g = ledger, scoredHere = scoredLevel(), ok = scoredHere || mode !== 'online', solo = mode === 'solo', wo = worldOfGroup(L.group);
  const info = groupInfo(L.group);
  $('cdEyebrow').textContent = 'World ' + L.world + (wo ? ' · ' + wo.name : '');
  $('cdTitle').textContent = W ? 'Tổng kết World ' + L.world + (W.complete ? '' : ' (' + W.have + '/' + W.count + ' màn có số liệu)') : 'Chi tiết màn ' + L.id;
  $('cdSub').textContent = W ? 'Lượt thắng gần nhất của ' + W.have + '/' + W.count + ' màn · lưu trên thiết bị này' : L.name + ' · lượt vừa chơi' + (solo ? ' · chơi một mình' : '');
  for (const k of ['Team', 'ThirdL', 'Third']) $('cd' + k).textContent = $('cp' + k).textContent;
  let rows;
  if (W) rows = W.scoring ? [['Vật phẩm', W.items.bear, W.items.tiger], ['Thắng mini game', W.wins.bear, W.wins.tiger], ['Góp giải puzzle', W.brain.bear, W.brain.tiger], ['Hồi sinh', W.deaths.bear, W.deaths.tiger]] : W.have ? [['Hồi sinh', W.deaths.bear, W.deaths.tiger]] : [];
  else rows = scoredHere ? [['Vật phẩm đã nhặt', g.items.bear, g.items.tiger], ['Thắng mini game', g.wins.bear, g.wins.tiger], ['Góp giải puzzle', g.brain.bear, g.brain.tiger], ['Hồi sinh', g.deaths.bear, g.deaths.tiger]]
    : ok ? [['Hồi sinh', g.deaths.bear, g.deaths.tiger]] : [];
  const body = $('cdRows'); body.textContent = '';
  for (const row of rows) {
    const tr = document.createElement('tr');
    for (const v of row) { const td = document.createElement('td'); td.textContent = v; tr.append(td); }
    body.append(tr);
  }
  if (!rows.length) { const tr = document.createElement('tr'), td = document.createElement('td'); td.colSpan = 3; td.textContent = 'Chưa có số liệu cá nhân'; tr.append(td); body.append(tr); }
  const n = [];
  if (W) { if (W.scoring) n.push('Puzzle đã giải: ' + W.solved + ' · kho báu chung: ' + W.chest); else n.push('Các màn World ' + L.world + ' chưa có vật phẩm / puzzle tính điểm.'); }
  else if (scoredHere) n.push('Puzzle đã giải: ' + Object.keys(g.solved || {}).length + ' · kho báu chung: ' + g.items.team);
  else n.push(ok ? 'Màn này không có vật phẩm / puzzle tính điểm.' : 'Online, màn không tính điểm: chỉ có tổng hồi sinh cả đội (' + deathCount + ').');
  $('cdTableNote').textContent = n.join(' · ');
  // danh sách màn của World: trạng thái dữ liệu từng màn (không suy ra "đã hoàn thành" chỉ vì thắng màn cuối)
  $('cdListTitle').textContent = 'Hành trình ' + info.count + ' màn';
  const j = loadJourney(), list = $('cdList'), now = campTime(); list.textContent = '';
  let gaps = 0;
  levels.filter((l) => l.group === L.group).forEach((l) => {
    const rec = j[l.id], cur = l.id === L.id;
    const li = document.createElement('li'), mk = document.createElement('span'), tx = document.createElement('span'), b = document.createElement('b'), sm = document.createElement('small'), tm = document.createElement('span');
    const has = !!rec || cur;
    mk.className = 'cpd-mark' + (has ? '' : ' no'); mk.textContent = has ? '✓' : '–'; mk.setAttribute('aria-hidden', 'true');
    b.textContent = l.id + ' · ' + l.name;
    sm.textContent = cur ? 'Vừa hoàn thành' + (rec ? '' : ' · không có sổ điểm') : rec ? 'Hoàn thành' + (rec.solo ? ' · chơi một mình' : '') : 'Chưa có số liệu trên thiết bị này';
    if (!rec) gaps++;
    const ms = rec && typeof rec.ms === 'number' ? rec.ms : cur && typeof now === 'number' ? now : null;
    tm.className = 't'; tm.textContent = ms === null ? '—' : fmtTime(ms);
    tx.append(b, sm); li.append(mk, tx, tm); list.append(li);
  });
  $('cdListNote').textContent = gaps ? 'Màn chưa có số liệu không được cộng vào tổng.' : 'Lượt thắng gần nhất mỗi màn · lưu trên thiết bị này.';
  paintThumb();
}
const thumbCtx = $('cdThumb').getContext('2d');
function paintThumb() { if (campDetail) try { thumbCtx.drawImage($('game'), 0, 0, 480, 235); } catch {} }   // ảnh thu nhỏ của chính khu nghỉ đang vẽ (không chạy renderer thứ hai)
function worldTime() { const j = loadJourney(), ids = levels.filter((l) => l.group === L.group).map((l) => l.id); return ids.every((id) => j[id] && typeof j[id].ms === 'number') ? ids.reduce((a, id) => a + j[id].ms, 0) : null; }
function campTime() { return mode === 'online' ? (campNet && typeof campNet.ms === 'number' ? campNet.ms : null) : runMs; }
const campLabel = (id, t) => { $(id).lastElementChild.textContent = t; };   // nút phụ có icon: chỉ đổi chữ, giữ icon
function paintCamp() {
  const solo = mode === 'solo', r = campReady(), me = mode === 'online' ? online.role : null;
  const ms = campTime(), W = campFinal() ? worldTime() : undefined;
  $('cpTime').textContent = $('cdTime').textContent = W !== undefined ? (W === null ? '—' : fmtTime(W)) : typeof ms === 'number' ? fmtTime(ms) : '—';
  if (mode === 'online' && typeof ms === 'number' && L.world && scoredLevel()) { const j = loadJourney(); if (j[L.id] && j[L.id].ms !== ms) saveJourney(ledger, { ms }); }
  campLabel('cpToggle', campHide ? 'Hiện kết quả' : 'Ngắm cảnh');
  $('cpToggle').setAttribute('aria-expanded', String(!campHide));
  $('cpDetailBtn').hidden = campHide;
  // nút ready
  const box = $('cpReady'), bb = $('cpBearReady'), tb = $('cpTigerReady');
  box.hidden = solo || !!campExit();   // Solo: một lần bấm; màn 5 không có World tiếp: rời đi không cần Ready
  for (const [btn, role, name, key] of [[bb, 'bear', 'Gấu', 'S'], [tb, 'tiger', 'Hổ', '↓']]) {
    const on = r[role], mine = mode === 'local' || role === me;
    btn.classList.toggle('on', on); btn.classList.toggle('peer', !mine);
    btn.setAttribute('aria-pressed', String(on)); btn.disabled = !mine || campBusy;
    const kb = document.body.classList.contains('touch') || !mine || on ? '' : '(' + (mode === 'local' ? key : 'S/↓') + ')';   // gợi ý phím chỉ khi dùng bàn phím
    btn.children[1].textContent = mine ? (on ? name + ' · Đã sẵn sàng ✓' : name + ' · Sẵn sàng')   // avatar vẽ thật nằm ở canvas đầu nút
      : name + (!players[role] ? ' · đang mất kết nối' : on ? ' · đã sẵn sàng ✓' : ' · đang nghỉ…');
    btn.children[2].textContent = kb;
  }
  const exit = campExit(), all = campAll(), n = Number(r.bear) + Number(r.tiger);
  const nb = $('cpNext');
  nb.textContent = campNextLabel();
  nb.disabled = campBusy || (!exit && !all) || (mode === 'online' && !exit && !roomReady);
  $('cpMenu').hidden = !!exit;   // nút chính đã là "Về Menu / chọn màn / kết thúc"
  const nw = campNextWorld(), kbd = !document.body.classList.contains('touch');
  $('cpStatus').textContent = exit === 'soon' ? 'World ' + nw.n + ' chưa mở trong bản hiện tại.'
    : exit === 'end' ? 'Hai bạn đã đi hết hành trình!'
    : solo ? 'Nghỉ bao lâu tùy thích.' + (kbd ? ' Enter: đi tiếp.' : '')
    : mode === 'online' && !roomReady ? 'Chờ bạn kia nối lại… (ready của người mất kết nối được hủy)'
    : all ? 'Cả hai đã sẵn sàng!' + (kbd ? ' Enter: đi tiếp.' : '') : 'Nghỉ bao lâu tùy thích · ' + n + '/2 sẵn sàng';
}
function campToggleReady(role) {
  if (!campOn || mode === 'solo' || campBusy) return;
  if (mode === 'local') { campLocal = { ...campLocal, [role]: !campLocal[role] }; syncHud(); return; }
  if (role !== online.role || !campNet) return;   // Online: chỉ vai của mình
  campBusy = true; syncHud();
  api('ready', { ...credential(), on: !campNet[role], epoch: campNet.e })
    .then((res) => { if (res && res.camp && campNet && res.camp.e === campNet.e) campNet = { ...campNet, ...res.camp }; })
    .catch((e) => setStatus(e.message))
    .finally(() => { campBusy = false; syncHud(true); });
}
// Online, cuối Tutorial: cùng cơ chế ready + epoch của khu nghỉ. Người bấm sau cùng (thấy đủ hai ready) mới gửi "next"; server kiểm tra lại cả hai.
function tutorialReady(byKey) {
  if (campBusy || !campNet || !roomReady) return;
  const on = !campNet[online.role]; if (byKey && !on) return;   // bấm Enter lần nữa không hủy sẵn sàng
  campBusy = true; syncHud(true);
  api('ready', { ...credential(), on, epoch: campNet.e })
    .then((res) => {
      const k = res && res.camp; if (!k || !campNet || k.e !== campNet.e) return;
      campNet = { ...campNet, ...k };
      if (k.bear && k.tiger) return api('next', { ...credential(), epoch: k.e });
    })
    .catch((e) => setStatus(e.message))
    .finally(() => { campBusy = false; syncHud(true); });
}
function campGo() {
  if (!campOn) return;
  const ex = campExit();
  if (ex === 'soon' || ex === 'end') {   // không có màn tiếp: về chọn màn (Local/Solo) hoặc Menu
    if (mode === 'online') { $('pLeave').onclick(); return; }
    const m = mode; $('pLeave').onclick(); if (ex === 'soon') openPicker(m); return;
  }
  if (!campAll()) return;
  if (mode === 'online') {
    if (!campNet || campBusy) return;
    campBusy = true; syncHud();
    api('next', { ...credential(), epoch: campNet.e }).catch((e) => setStatus(e.message)).finally(() => { campBusy = false; syncHud(true); });
    return;
  }
  next(); freshRun(); releaseAll();
}
function campKey(code) {
  if (code === 'KeyS' || code === 'ArrowDown') { campToggleReady(mode === 'local' ? (code === 'KeyS' ? 'bear' : 'tiger') : mode === 'online' ? online.role : null); return; }
  if (code === 'Space' && mode !== 'solo') return;   // co-op: phím cách nằm giữa hai người, không dùng để đi tiếp
  if (!$('cpNext').disabled) campGo();
}
function campShowDetail(on) {
  if (!campOn || campDetail === on) return;
  campDetail = on; syncHud(true);
  $('play').scrollTop = 0;
  $(on ? 'cdBack' : 'cpDetailBtn').focus({ preventScroll: true });
}
$('cpBearReady').onclick = () => campToggleReady('bear');
$('cpTigerReady').onclick = () => campToggleReady('tiger');
$('cpNext').onclick = campGo;
$('cpAgain').onclick = () => openConfirm('restart');   // chơi lại phải xác nhận trước khi reset
$('cpMenu').onclick = campLeave;
$('cdMenu').onclick = campLeave;
$('cpToggle').onclick = () => { campHide = !campHide; syncHud(true); };   // Ngắm cảnh: chỉ ẩn phần kết quả, không đụng Ready / điểm / cảnh
$('cpDetailBtn').onclick = () => campShowDetail(true);
$('cdBack').onclick = () => campShowDetail(false);
$('cdHome').onclick = () => campShowDetail(false);

// ---- Toàn màn hình ----
const fsSupported = ktOrient.fsOk;
async function toggleFullscreen() {
  if (!ktOrient.isFs()) return ktOrient.full();
  try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch {}
}
$('mFs').hidden = !fsSupported;

// =====================================================================
// Chơi local / solo
// =====================================================================
function startLocal(m, level = 0) {
  mode = m; online = null; soloRole = 'bear'; setSolo(m === 'solo');   // Solo: mini game là thử thách cá nhân, không tính thắng/thua
  markerRole = m === 'solo' ? 'bear' : null;
  index = isOpen(level) ? level : groupInfo(levels[level].group).start; reset(); freshRun(); releaseAll();
  showView('game');
}

// ---- Tiến trình: chỉ lưu trên thiết bị này (localStorage). Mỗi nhóm (Tutorial, World 1 = 'adventure', World 2 = 'w2'…) có tiến trình RIÊNG: chỉ số (tính từ 0 trong nhóm)
// của màn cao nhất đã mở, cộng `cleared[nhóm] = true` khi đã thắng màn cuối của nhóm (để hiện ✓ ở màn cuối và mở World kế tiếp).
// Định dạng cũ: {openLevel:n} (bản trước Tutorial/Adventure) → {tutorial:n}; {tutorial, adventure} (v0.5) giữ nguyên, World 1 không mất tiến trình.
// Người chơi cũ không phải chơi lại Tutorial để vào Adventure: màn đầu của Tutorial và World 1 luôn mở. World 2+ mở khi đã qua màn cuối World trước.
const PROGRESS_KEY = 'twoPawsProgress';
const WORLDS = levels.worlds || [];
const hasLevels = (g) => levels.some((l) => l.group === g);
const WORLD_GROUPS = WORLDS.filter((w) => hasLevels(w.group)).map((w) => w.group);   // World có màn thật (World chưa có màn là "Sắp ra mắt")
const GROUPS = ['tutorial', ...WORLD_GROUPS];
const worldOfGroup = (g) => WORLDS.find((w) => w.group === g);
const GROUP_NAME = { tutorial: 'Tutorial', lab: 'Obstacle Lab (nội bộ)', tlab: 'Terrain Lab (nội bộ)', vlab: 'Gameplay Lab v2 (nội bộ)', mlab: 'Lab mini game (nội bộ)' };
for (const w of WORLDS) GROUP_NAME[w.group] = 'World ' + w.n + ' · ' + w.name;
// Obstacle Lab (12 màn thử Obstacle System): chỉ hiện khi mở trang với ?lab. Luôn mở, không lưu tiến trình.
const LAB = /[?&]lab/.test(location.search);
const LAB_GROUPS = ['lab', 'tlab', 'vlab', 'mlab'];
const PICK_GROUPS = LAB ? [...GROUPS, ...LAB_GROUPS] : GROUPS;
function groupInfo(g) {
  const start = levels.findIndex((l) => l.group === g);
  return { start, count: levels.filter((l) => l.group === g).length };
}
function blankProgress() { const o = { tv: 2, cleared: {} }; for (const g of GROUPS) o[g] = 0; return o; }
function loadProgress() {
  const out = blankProgress();
  try {
    const raw = JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {};
    const src = raw.tutorial !== undefined || raw.adventure !== undefined ? raw : { tutorial: raw.openLevel };
    for (const g of GROUPS) { const n = src[g]; if (Number.isInteger(n) && n >= 0 && n < groupInfo(g).count) out[g] = n; }
    const cl = raw.cleared && typeof raw.cleared === 'object' ? raw.cleared : {};
    for (const g of GROUPS) if (cl[g] === true) out.cleared[g] = true;
    // Tutorial V2 đổi thứ tự (T05 cũ → T08, T06–T08 cũ → T05–T07). Bản lưu chưa có dấu tv: đổi chỉ số một lần, không khóa lại màn đã mở, không bắt chơi lại.
    // t08: 1 = màn cuối đang mở dù chưa tới lượt, 2 = đã qua. Chỉ đọc (chưa ghi) nên tải lại bao nhiêu lần cũng ra cùng kết quả.
    if (raw.tv === 2) { if (raw.t08 === 1 || raw.t08 === 2) out.t08 = raw.t08; }
    else if (out.cleared.tutorial) out.tutorial = groupInfo('tutorial').count - 1;
    else if (out.tutorial >= 4) { out.t08 = out.tutorial > 4 ? 2 : 1; if (out.tutorial > 4) out.tutorial--; }
    // World được mở rộng thêm màn (vd. World 2: 1 → 5 màn): người đã qua màn cuối CŨ giữ tiến trình và được mở màn kế; dấu 'đã qua' chờ màn cuối mới.
    for (const g of GROUPS) { const n = groupInfo(g).count; if (out.cleared[g] && out[g] < n - 1) { out[g] += 1; delete out.cleared[g]; } }
  } catch {}
  return out;
}
let progress = loadProgress();
// World mở khi: là World 1, hoặc World ngay trước đã qua hết (cleared). World chưa có màn: không bao giờ mở (Sắp ra mắt).
function worldOpen(w) {
  if (!w || !hasLevels(w.group)) return false;
  if (w.n === 1) return true;
  const prev = WORLDS.find((x) => x.n === w.n - 1);
  return !!(prev && progress.cleared[prev.group]);
}
const isOpen = (i) => {
  const g = levels[i].group;
  if (/lab$/.test(g)) return true;
  const w = worldOfGroup(g);
  if (w && !worldOpen(w)) return false;
  return i - groupInfo(g).start <= progress[g] || (g === 'tutorial' && !!progress.t08 && levels[i].id === 'T08');
};
function levelDone(i) {   // đã THẮNG màn i (khác với "đã mở")
  const lv = levels[i], g = groupInfo(lv.group), k = i - g.start;
  return GROUPS.includes(lv.group) && (k < progress[lv.group] || (k === g.count - 1 && !!progress.cleared[lv.group]) || (lv.id === 'T08' && progress.t08 === 2));
}
function savePersist() { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress)); } catch {} }
function saveWin(i) {   // thắng màn i: mở màn kế trong CÙNG nhóm; thắng màn cuối thì đánh dấu nhóm đã qua (mở World kế tiếp nếu có màn)
  const lv = levels[i], g = groupInfo(lv.group), rel = i - g.start + 1;
  if (!GROUPS.includes(lv.group)) return;
  try { if (localStorage.getItem(PROGRESS_KEY)) progress = loadProgress(); } catch {}   // tab khác có thể đã lưu mới hơn: cộng vào bản đã lưu, không ghi đè bằng bản cũ của tab này
  if (lv.id === 'T08' && progress.tutorial < g.count - 1) { if (progress.t08 !== 2) { progress.t08 = 2; savePersist(); } return; }   // bản lưu cũ mở sẵn T08: chỉ ghi màn này, T05–T07 vẫn chờ
  if (rel >= g.count) { if (!progress.cleared[lv.group]) { progress[lv.group] = g.count - 1; progress.cleared[lv.group] = true; savePersist(); } return; }   // mở hết nhóm: khách Online vào giữa chừng có thể thắng màn cuối trước, loadProgress sẽ bỏ dấu 'đã qua' nếu còn màn chưa mở
  if (rel <= progress[lv.group]) return;
  progress[lv.group] = rel;
  if (lv.group === 'tutorial' && rel === g.count - 1 && progress.t08 === 2) progress.cleared.tutorial = true;   // đủ cả 8 màn
  savePersist();
}
// Mã bí mật (nội bộ, không ghi trong Hướng dẫn): gõ liền "banhocute" ở Menu → mở mọi màn và mọi World đã có màn, CHỈ trên thiết bị này.
// Chỉ đổi tiến trình lưu ở trình duyệt; không đụng luật chơi, không ảnh hưởng Online (server vẫn quyết định mọi thứ trong màn).
const UNLOCK_CODE = 'banhocute';
let codeBuf = '';
function unlockAll() {
  for (const g of GROUPS) { progress[g] = groupInfo(g).count - 1; progress.cleared[g] = true; }
  savePersist();
  paintMenuProgress();
  if (!$('picker').hidden) openPicker(pickMode);
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = '🔓 Đã mở mọi màn trên thiết bị này';
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}
addEventListener('keydown', (e) => {
  if (view !== 'menu' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '')) return;
  if (e.key.length !== 1) return;
  codeBuf = (codeBuf + e.key.toLowerCase()).slice(-UNLOCK_CODE.length);
  if (codeBuf === UNLOCK_CODE) { codeBuf = ''; unlockAll(); }
});
// Mã bí mật thứ hai (nội bộ, không ghi trong Hướng dẫn): đang chơi, Hổ ngồi trên đầu Gấu, gõ liền "bangauvodich" → cả hai tới lửa trại, qua màn.
// Luật (điều kiện + dịch chuyển) nằm ở engine.warpGoal(); Online gửi lệnh 'warp' để server tự kiểm và áp dụng. Mỗi lần chỉ cho màn đang chơi.
const WARP_CODE = 'bangauvodich';
let warpBuf = '';
function warpToast(text) {
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = text;
  document.body.append(t);
  setTimeout(() => t.remove(), 2200);
}
addEventListener('keydown', (e) => {
  if (view !== 'game' || paused || campOn || won || TutorUI.full() || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
  warpBuf = (warpBuf + e.key.toLowerCase()).slice(-WARP_CODE.length);
  if (warpBuf !== WARP_CODE) return;
  warpBuf = '';
  if (!riding) { warpToast('Hổ cần ngồi trên đầu Gấu'); return; }
  if (mode === 'online') { if (online && networkReady) api('warp', credential()).then((r) => { if (r && r.ok) warpToast('✨ Về lửa trại!'); }).catch(() => {}); return; }
  if (warpGoal()) warpToast('✨ Về lửa trại!');
});
function clearProgress() {
  progress = blankProgress();
  try { localStorage.removeItem(PROGRESS_KEY); } catch {}
  paintMenuProgress();
}
// Tab khác vừa lưu hoặc xóa tiến trình (key null = xóa cả kho): cập nhật tab này và bảng chọn màn đang mở.
addEventListener('storage', (e) => {
  if (e.key !== PROGRESS_KEY && e.key !== null) return;
  progress = loadProgress();
  paintMenuProgress();
  if (!$('picker').hidden) openPicker(pickMode);
});
const progressText = () => GROUPS.filter((g) => g === 'tutorial' || worldOpen(worldOfGroup(g)))
  .map((g) => (g === 'tutorial' ? 'Tutorial ' : 'World ' + worldOfGroup(g).n + ' ') + (progress[g] + 1) + '/' + groupInfo(g).count).join(' · ');
function paintMenuProgress() {
  const more = !ART.v5 && GROUPS.some((g) => progress[g] > 0 || progress.cleared[g]) ? ' · ' + progressText() : '';   // Menu V5: nút gọn như mockup, tiến độ xem ở màn chọn màn
  $('soloSub').textContent = 'Tự điều khiển Gấu và Hổ' + more;
  $('localSub').textContent = 'Hai người · Một màn hình' + more;
}

// Chọn màn cho Solo/Local: mục Tutorial và mục Adventure (lưới 8 World + danh sách màn của World đang chọn). Mỗi lúc chỉ mở một mục (<details>).
// Mặc định mở mục đang chơi dở: Adventure khi đã vào Adventure hoặc đã mở hết Tutorial, còn lại Tutorial; lần sau nhớ mục và World vừa chọn.
let clearArmed = 0, pickGroup = null, pickWorld = null;
const span = (cls, txt) => { const e = document.createElement('span'); e.className = cls; e.textContent = txt; return e; };
function levelButton(m, i, info, lab, g) {
  const lv = levels[i], open = isOpen(i), k = i - info.start, cur = !lab && k === progress[g];
  const done = !lab && levelDone(i);
  const b = document.createElement('button');
  b.className = 'btn level' + (cur ? ' primary' : '');
  // Số thứ tự trong nhóm nằm trong huy hiệu tròn, tên đứng riêng, trạng thái ở bên phải (🔒 khoá · ✓ đã qua). Mã màn (T01, W1-02) chỉ còn trong nhãn đọc màn hình và tooltip.
  b.append(span('num', String(k + 1)), span('nm', lv.name), span('st', open ? (done ? '✓' : '') : '🔒'));
  b.title = lv.id;
  b.setAttribute('aria-label', lv.id + ' · ' + lv.name + (open ? (done ? ' (đã qua)' : '') : ' (đang khoá)'));
  b.disabled = !open;
  b.onclick = () => { closePicker(); startLocal(m, i); };
  return { b, cur };
}
function groupBox(list, key, title, count, open) {
  const box = document.createElement('details');
  box.className = 'grp-box';
  box.open = open;
  const sum = document.createElement('summary');
  sum.append(span('grp', title), span('cnt', count));
  box.appendChild(sum);
  box.addEventListener('toggle', () => {
    if (!box.open) return;
    pickGroup = key;
    for (const o of list.querySelectorAll('details')) if (o !== box) o.open = false;
  });
  list.appendChild(box);
  return box;
}
// Trạng thái hiển thị của một World: 'open' (chơi được) · 'locked' (có màn, chưa mở) · 'soon' (chưa có màn: Sắp ra mắt).
const worldState = (w) => (!hasLevels(w.group) ? 'soon' : worldOpen(w) ? 'open' : 'locked');
function worldCount(w) { const g = w.group; return hasLevels(g) ? (progress.cleared[g] ? groupInfo(g).count : progress[g] + 1) + '/' + groupInfo(g).count : '—'; }
let pickMode = 'solo';
function openPicker(m) {
  pickMode = m;
  $('pkTitle').textContent = (m === 'solo' ? 'Chơi một mình' : 'Chơi cùng thiết bị') + ' · Chọn màn';
  $('pkSub').textContent = 'Đã mở: ' + progressText() + ' (trên thiết bị này).';
  const list = $('pkList');
  list.replaceChildren();
  const advStarted = WORLD_GROUPS.some((g) => progress[g] > 0 || progress.cleared[g]) || !!progress.cleared.tutorial;   // đã QUA màn cuối, không phải chỉ mở tới
  const keys = ['tutorial', 'adv', ...(LAB ? LAB_GROUPS : [])];
  const want = keys.includes(pickGroup) ? pickGroup : advStarted ? 'adv' : 'tutorial';
  let primary = null;
  // Tutorial
  {
    const info = groupInfo('tutorial'), box = groupBox(list, 'tutorial', 'Tutorial', (progress.cleared.tutorial ? info.count : progress.tutorial + 1) + '/' + info.count, want === 'tutorial');
    const items = document.createElement('div'); items.className = 'grp-list'; box.appendChild(items);
    for (let i = info.start; i < info.start + info.count; i++) { const { b, cur } = levelButton(m, i, info, false, 'tutorial'); items.appendChild(b); if (cur && want === 'tutorial') primary = b; }
  }
  // Adventure: 8 World
  {
    const playable = WORLDS.filter((w) => worldState(w) === 'open');
    const box = groupBox(list, 'adv', 'Adventure · 8 World', playable.length + '/' + WORLDS.length + ' World', want === 'adv');
    const grid = document.createElement('div'); grid.className = 'world-grid'; grid.setAttribute('role', 'radiogroup'); grid.setAttribute('aria-label', 'Chọn World');
    const levelsBox = document.createElement('div'); levelsBox.className = 'grp-list world-levels';
    box.append(grid, levelsBox);
    if (!pickWorld || worldState(WORLDS.find((w) => w.n === pickWorld) || {}) !== 'open') pickWorld = playable.length ? playable[playable.length - 1].n : 1;
    const showWorld = () => {
      levelsBox.replaceChildren();
      for (const c of grid.children) { const on = +c.dataset.n === pickWorld; c.classList.toggle('on', on); c.setAttribute('aria-checked', on); }
      const w = WORLDS.find((x) => x.n === pickWorld), info = groupInfo(w.group);
      const head = document.createElement('p'); head.className = 'world-sub';
      head.textContent = 'World ' + w.n + ' · ' + w.name + ' — Puzzle: ' + w.puzzle + ' · Vật phẩm: ' + w.item + ' · Mini game: ' + w.mini;
      levelsBox.appendChild(head);
      let first = null;
      for (let i = info.start; i < info.start + info.count; i++) { const { b, cur } = levelButton(m, i, info, false, w.group); levelsBox.appendChild(b); if (cur) first = b; }
      return first;
    };
    for (const w of WORLDS) {
      const st = worldState(w), card = document.createElement('button');
      card.type = 'button'; card.className = 'world-card ' + st; card.dataset.n = w.n;
      card.setAttribute('role', 'radio');
      const cv = document.createElement('canvas'); cv.width = 240; cv.height = 96; cv.className = 'world-art'; cv.setAttribute('aria-hidden', 'true');
      drawWorldArt(cv.getContext('2d'), 240, 96, w);
      const tag = { open: 'Chơi được', locked: '🔒 Đang khóa', soon: 'Sắp ra mắt' }[st];
      const sub = st === 'open' ? 'Đã mở ' + worldCount(w) + ' màn' : st === 'locked' ? 'Qua màn cuối World ' + (w.n - 1) + ' để mở' : '5 màn dự kiến';
      card.append(cv, span('wtag', 'WORLD ' + w.n + ' · ' + tag), span('wname', w.name), span('wsub', sub));
      card.setAttribute('aria-label', 'World ' + w.n + ' · ' + w.name + ' · ' + tag + (st === 'open' ? ' · ' + sub : ''));
      card.disabled = st !== 'open';
      card.onclick = () => { pickWorld = w.n; showWorld()?.focus(); };
      grid.appendChild(card);
    }
    const first = showWorld();
    if (want === 'adv') primary = first || grid.querySelector('.world-card.on');
  }
  // Lab nội bộ (?lab)
  for (const g of LAB ? LAB_GROUPS : []) {
    const info = groupInfo(g), box = groupBox(list, g, GROUP_NAME[g], info.count + ' màn', want === g);
    const items = document.createElement('div'); items.className = 'grp-list'; box.appendChild(items);
    for (let i = info.start; i < info.start + info.count; i++) items.appendChild(levelButton(m, i, info, true, g).b);
  }
  $('pkClear').textContent = 'Xóa tiến trình';
  clearArmed = 0;
  $('picker').hidden = false;
  (primary || list.querySelector('.btn'))?.focus({ preventScroll: true });
  $('picker').scrollTop = 0;   // màn thấp: luôn mở ở đầu bảng, không nhảy xuống màn đang chơi ở cuối
}
function closePicker() { $('picker').hidden = true; clearArmed = 0; }
$('pkCancel').onclick = closePicker;
$('pkClear').onclick = () => {   // xóa là không hoàn lại được: bấm hai lần
  if (Date.now() > clearArmed) { clearArmed = Date.now() + 3000; $('pkClear').textContent = 'Chắc chắn xóa?'; setTimeout(() => { if (Date.now() >= clearArmed && !$('picker').hidden) $('pkClear').textContent = 'Xóa tiến trình'; }, 3100); return; }
  clearProgress(); closePicker();
};
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('picker').hidden) { e.preventDefault(); closePicker(); } });

// Giữ phím Tab trong hộp thoại đang mở (aria-modal): không cho focus lọt ra nút HUD/menu phía sau.
const MODALS = ['keypad', 'notice', 'settings', 'confirm', 'pause', 'picker'];   // thứ tự ưu tiên: hộp nằm trên cùng trước
addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const id = MODALS.find((m) => !$(m).hidden);
  if (!id) return;
  const items = [...$(id).querySelectorAll('button, input, select, a[href], summary')].filter((el) => !el.disabled && el.offsetParent);
  if (!items.length) return;
  e.preventDefault();
  const i = items.indexOf(document.activeElement);
  const n = i < 0 ? (e.shiftKey ? items.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + items.length) % items.length;
  items[n].focus();
}, true);

// =====================================================================
// Online
// =====================================================================
const API_TIMEOUT = 15000, RESUME_TIMEOUT = 9000;   // POST lệnh (tạo / vào / rời phòng, chơi lại…): 15 s; hỏi nối lại phòng: 9 s (thử lại theo nhịp riêng)
// Lỗi API có loại để xử lý bằng logic, không dò chữ trong thông báo: http (có status) · network · timeout · invalid (phản hồi hỏng) · abort (chủ động hủy).
class ApiError extends Error { constructor(kind, message, status = 0) { super(message); this.kind = kind; this.status = status; } }
// Phiên chắc chắn không còn (phòng không tồn tại / token sai) → xoá phiên. Mạng, timeout, 5xx, phản hồi hỏng: giữ token để thử lại.
const sessionGone = (e) => e instanceof ApiError && e.kind === 'http' && (e.status === 403 || e.status === 404);
async function api(path, data, opt = {}) {
  const ac = new AbortController(), outer = opt.signal;
  let timedOut = false;
  const tm = setTimeout(() => { timedOut = true; ac.abort(); }, opt.timeout || API_TIMEOUT), stop = () => ac.abort();
  if (outer) { if (outer.aborted) ac.abort(); else outer.addEventListener('abort', stop, { once: true }); }
  const fail = () => timedOut ? new ApiError('timeout', 'Máy chủ không trả lời. Kiểm tra mạng rồi thử lại.')
    : ac.signal.aborted ? new ApiError('abort', 'Đã hủy.') : new ApiError('network', 'Không kết nối được máy chủ.');
  try {
    let r, text;
    try { r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: ac.signal }); text = await r.text(); }
    catch { throw fail(); }   // timeout bao cả phần đọc thân phản hồi (headers về rồi mà body treo vẫn hết giờ)
    let result = null;
    try { result = text ? JSON.parse(text) : null; } catch {}
    if (!r.ok) throw new ApiError('http', (result && typeof result.error === 'string' && result.error) || 'Lỗi kết nối (' + r.status + ').', r.status);
    if (!result || typeof result !== 'object') throw new ApiError('invalid', 'Máy chủ trả lời không hợp lệ. Thử lại sau.');
    return result;
  } finally { clearTimeout(tm); if (outer) outer.removeEventListener('abort', stop); }
}
// Phản hồi tạo / vào / nối lại phòng phải đủ mã, vai, token đúng dạng trước khi mở phòng. Vẫn nhận mã chữ + số kiểu cũ: phiên lưu từ bản trước được hỏi `resume`
// rồi báo "đã đóng hoặc hết hạn" (phòng nằm trong RAM máy chủ, không sống qua lần cập nhật) thay vì âm thầm biến mất.
const validRoom = (x) => !!x && typeof x.code === 'string' && /^(?:\d{6}|[A-HJ-NP-Z2-9]{6})$/.test(x.code) && (x.role === 'bear' || x.role === 'tiger') && typeof x.token === 'string' && /^[0-9a-f]{48}$/.test(x.token);
function roomFrom(x) { if (!validRoom(x)) throw new ApiError('invalid', 'Máy chủ trả lời không hợp lệ. Thử lại sau.'); return { code: x.code, role: x.role, token: x.token }; }
const credential = () => ({ code: online.code, token: online.token });

// Input gửi dạng frame {seq, held, jump, skill}: mỗi lần đổi phím / nhảy / kỹ năng là MỘT frame riêng (không gộp hai lần nhấn nhảy), tối đa 3 POST cùng bay;
// mỗi POST mang lại mọi frame server chưa xác nhận nên gói mất hoặc đến sai thứ tự cũng không mất lần nhấn nào. Server áp mỗi tick một frame theo đúng thứ tự.
function sendInput(force = false) {
  if (!online || !networkReady) return;
  // `holders`, không phải `keys`: dự đoán nạp lại `keys` từ snapshot cũ nên phím vừa thả có thể sống lại
  const held = roleKeys().slice(0, 3).map((k) => holders.has(k)), jump = pendingJump, skill = pendingSkill, sig = JSON.stringify(held);
  if (!force && !jump && !skill && sig === previousInput) return;
  pendingJump = false; pendingSkill = false; previousInput = sig;
  const f = { seq: ++sequence, held, jump, skill, rev: netRev, t: performance.now() };
  if (!force) { const me = online.role === 'bear' ? bear : tiger; diag.input(f, me); }
  unacked.push(f); if (unacked.length > 256) unacked.shift();
  if (jump || skill || force) sentLog.push(f);
  if (sentLog.length > 64) sentLog.shift();
  if (predictor) predictor.note(f);
  postFrames();
}
// Chiều gửi (RC-06): frame chưa được xác nhận quá INPUT_MAX_AGE thì thôi gửi lại (giữ frame mới nhất = phím đang giữ); nhảy / kỹ năng quá EVENT_MAX_AGE
// thì bỏ cờ (cả dự đoán cũng bỏ theo vì cùng object) — mất mạng chiều lên rồi có lại không phát lại nhảy / kỹ năng / di chuyển cũ. upSince: lúc bắt đầu chờ xác nhận mà chưa có POST nào thành công; quá UP_WARN thì báo trên banner.
const INPUT_MAX_AGE = 1500, EVENT_MAX_AGE = 800, UP_WARN = 3000;
let upSince = 0, upWeak = false;
function postFrames() {
  if (!online || !unacked.length) return;
  if (inflight >= 3) { postQueued = true; return; }
  const t0 = performance.now(), last = unacked[unacked.length - 1];
  unacked = unacked.filter((f) => f === last || t0 - f.t <= INPUT_MAX_AGE);
  for (const f of unacked) if ((f.jump || f.skill) && t0 - f.t > EVENT_MAX_AGE) f.jump = f.skill = false;
  const gen = requestGeneration, sent = unacked.slice(-32);
  inflight++; diag.d.posts++; if (!upSince) upSince = t0;
  const data = { ...credential(), frames: sent.map(({ seq, held, jump, skill, rev }) => ({ seq, held, jump, skill, rev })) };
  new Promise((ok) => viaLink('up', ok)).then(() => api('input', data))
    .then((r) => new Promise((ok) => viaLink('down', () => ok(r))))
    .then((r) => { if (gen !== requestGeneration) return; diag.rtt(performance.now() - t0); const upto = r.seq || 0; unacked = unacked.filter((f) => f.seq > upto); upSince = 0; if (upWeak) { upWeak = false; syncHud(true); } })
    .catch(() => { diag.d.postFail++; })
    .finally(() => { if (gen !== requestGeneration) return; inflight = Math.max(0, inflight - 1); if (postQueued || unacked.some((f) => !sent.includes(f))) { postQueued = false; postFrames(); } });
}
// Vẽ Online: mỗi khung hình lấy "render state" từ bộ đệm snapshot (nội suy, hoặc dự đoán nếu bật) rồi nạp vào engine để vẽ. State thật (authoritative) là snapshot mới nhất của server.
function applyNetView(now) {
  const env = net.latest();
  if (!env) return;
  let snap, changed;
  if (predictOn && pview && env.ready) {
    changed = index !== env.game.index;
    try {
      pview.frame(now, diag.d.rtt || 0);
      const me = online.role === 'bear' ? bear : tiger;
      if (!Number.isFinite(me.x) || !Number.isFinite(me.y)) throw Error('vị trí dự đoán không hợp lệ');
    } catch (err) {   // lỗi nghiêm trọng: tắt dự đoán cho tới khi tải lại trang, vẽ bằng nội suy (state server ghi đè state đoán hỏng)
      predictOn = false; predictFail = String(err && err.message || err); console.warn('Dự đoán v2 lỗi, chuyển về nội suy:', err);
      pview.reset();
      return applyNetView(now);
    }
    ({ won, checkpoint, deathCount, notice, noticeTime } = env.game);   // kết quả (thắng, checkpoint, chết) chỉ lấy từ server
  } else {
    if (pview) pview.reset();
    const v = net.view(now);
    if (!v) return;
    changed = index !== v.snap.index; snap = v.snap;
    loadState(snap);
  }
  if (changed) resetMotion();
  if (online) diag.visual(now, online.role === 'bear' ? bear : tiger);
}
function connected(flag) {
  if (networkReady !== flag) {
    releaseAll(); networkReady = flag; previousInput = ''; unacked = []; sentLog = []; net.reset(); if (predictor) predictor.clear(); upSince = 0; upWeak = false;
    if (flag) sendInput(true);
  }
}
function setLobbyMsg(t) { $('lobbyMsg').textContent = $('kpMsg').textContent = t || ''; }

let avatarCode = '';
// Phòng chọn nhân vật: máy chủ giữ ai đã chọn gì (`pick`; null = đã bắt đầu), chủ phòng đang ngồi vai nào (`host`) và phòng đã đủ hai chỗ chưa (`guest`). Client chỉ vẽ và gửi lựa chọn.
let lobbyPick = null, hostRole = null, seatsFull = false;
function lobbyState(me) {   // me: vai đang ngồi. Trả về hai thẻ nhân vật, dòng gợi ý và nút Bắt đầu
  const p = lobbyPick, them = me === 'bear' ? 'tiger' : 'bear', isHost = hostRole === me, away = seatsFull && !players[them], cards = {};
  for (const r of ['bear', 'tiger']) {
    const mine = r === me, [st, text] = pstate(r);
    cards[r] = !p || !netSeen ? { st, text, mine, off: true }
      : p[r] ? { st: mine ? 'on' : st, text: mine ? 'Bạn chọn' : away ? 'Bạn kia · mất kết nối' : 'Bạn kia chọn', mine, off: !mine }
        : { st: 'off', text: 'Chạm để chọn', mine: false, off: false };
  }
  const both = !!p && p.bear && p.tiger && !away;
  const hint = !netSeen ? 'Đang kết nối…'
    : !seatsFull ? 'Gửi mã hoặc link mời cho người chơi thứ hai.' + (p ? ' Trong lúc đợi, bạn có thể chọn nhân vật trước.' : '')
      : away ? 'Bạn kia đang mất kết nối. Đợi một chút nhé.'
        : !p ? 'Đủ hai người rồi, đi thôi!'
          : !p[me] ? 'Bạn chọn Kuma hay Tora?'
            : !p[them] ? 'Đợi bạn kia chọn nhân vật. Muốn đổi thì chạm lại vào thẻ của bạn.'
              : isHost ? 'Xong rồi, bấm Bắt đầu!' : 'Xong rồi, đợi chủ phòng bấm Bắt đầu.';
  return { cards, both, hint, isHost, start: !!p && isHost };
}
function renderLobby() {
  const inRoom = !!online;
  $('lobbyForm').hidden = inRoom;
  $('lobbyRoom').hidden = !inRoom;
  $('shareRoom').hidden = !navigator.share;
  if (inRoom) {
    $('roomCodeText').textContent = online.code;
    if (avatarCode !== online.code) {   // vẽ một lần cho mỗi phòng, bằng chính hình Gấu/Hổ của game
      avatarCode = online.code;
      drawAvatar($('avBear').getContext('2d'), 120, 120, true);
      drawAvatar($('avTiger').getContext('2d'), 120, 120, false);
    }
    const v = lobbyState(online.role);
    for (const r of ['bear', 'tiger']) {   // CSS: chưa ai chọn = mờ xám, đã chọn = thở nhẹ, đủ hai = nhảy mừng
      const c = v.cards[r], el = document.querySelector('#lobbyRoom .player.' + r);
      el.dataset.st = c.st; el.disabled = c.off; el.setAttribute('aria-pressed', c.mine);
      $(r === 'bear' ? 'stBear' : 'stTiger').textContent = c.text;
      $(r === 'bear' ? 'stBearDot' : 'stTigerDot').className = 'dot ' + c.st;
    }
    $('lobbyRoom').classList.toggle('together', v.both);
    $('lobbyRoom').classList.toggle('still', !campOpts.motion);
    if ($('roomHint').textContent !== v.hint) $('roomHint').textContent = v.hint;   // aria-live: chỉ đọc khi đổi
    $('startRoom').hidden = !v.start; $('startRoom').disabled = !v.both;
    $('leaveLobby').textContent = v.isHost ? 'Đóng phòng' : 'Rời phòng';
  }
}
async function lobbyDo(action, body = {}) {
  if (!online) return;
  const info = online;
  try { await api(action, { ...credential(), ...body }); if (online === info) setLobbyMsg(''); }
  catch (e) { if (online === info && view === 'lobby') Sound.ui('Error'), setLobbyMsg(transient(e) ? 'Mạng chập chờn. Hãy bấm lại.' : e.message); }
}
for (const r of ['bear', 'tiger']) document.querySelector('#lobbyRoom .player.' + r).onclick = () => lobbyDo('pick', { role: lobbyPick && lobbyPick[r] ? null : r });
$('startRoom').onclick = () => lobbyDo('start');
// Đổi nhân vật = đổi vai trong phòng: bộ dự đoán và phiên đã lưu phải theo vai mới. Chỉ xảy ra trước khi bắt đầu.
function setRole(role) {
  online.role = role;
  predictor = TwoPawsNet.createPredictor(role); pview = TwoPawsNet.createPredictView(role, net, predictor, predEng);
  try { sessionStorage.setItem('twoPawsRoom', JSON.stringify(online)); } catch {}
}

// Một đường khôi phục cho mỗi phòng (RC v0.6.0, BUG-05/06): EventSource báo lỗi, luồng đóng hẳn, hay luồng mở mà im lặng đều đi qua lost() + recover().
// Mỗi lúc chỉ MỘT yêu cầu `resume`; lỗi tạm thời thì giãn dần 2 → 5 → 10 → 15 s; có snapshot hợp lệ thì về lại trạng thái bình thường.
// Máy chủ gửi snapshot 60 Hz khi đủ người, 10 Hz khi chưa đủ (sảnh, chờ người, khu nghỉ đều có): im lặng > STALL_WARN là mạng yếu, > STALL_RECOVER là luồng treo.
// lastSnapAt chỉ tiến khi có snapshot hợp lệ, khi mở luồng mới, hoặc khi quay lại tab — KHÔNG theo onopen (RC-04: luồng mở / lỗi liên tục mà không có dữ liệu
// vẫn bị coi là treo). Watchdog tính cả CONNECTING (RC-01): kẹt kết nối lần đầu hay kẹt lúc trình duyệt tự nối lại đều bị cắt rồi đi đường khôi phục chung.
const LOST_LONG = 45000, STALL_WARN = 3000, STALL_RECOVER = 8000;
let lostSince = 0, lostLong = false, lastSnapAt = 0, netWeak = false, streamAt = 0;   // streamAt: lúc mở luồng hiện tại (chỉ để chẩn đoán ?debug)
let lostRang = false;   // đã báo mất kết nối bằng tiếng: có lại thì báo một lần
const rec = { busy: null, next: 0, tries: 0 };   // busy: AbortController của yêu cầu đang chạy; next: lúc sớm nhất được hỏi lại
function recoverReset() { if (rec.busy) rec.busy.abort(); rec.busy = null; rec.next = 0; rec.tries = 0; }
function recoverLater() { rec.next = performance.now() + RECOVER_WAIT[Math.min(rec.tries++, RECOVER_WAIT.length - 1)]; }
function lost() {
  if (!lostSince) { lostSince = performance.now(); if (netSeen) { lostRang = true; Sound.ui('Lost'); } }
  snapDec.reset();   // kết nối lại: chờ bản đầy đủ
  netWeak = false; connected(false); roomReady = false; netSeen = false;   // connected(false) thả mọi phím, xoá input chưa xác nhận: không kẹt phím / không chạy tiếp sau khi nối lại
  if (view === 'lobby') renderLobby();
  syncHud(true);
}
function recover() {
  if (!online || rec.busy || performance.now() < rec.next) return;
  const info = online, ac = rec.busy = new AbortController();
  api('resume', credential(), { timeout: RESUME_TIMEOUT, signal: ac.signal }).then(roomFrom).then((r) => {
    if (online !== info || rec.busy !== ac) return;   // đã rời / đã sang phòng khác / đã huỷ
    rec.busy = null; recoverLater();
    if (!stream || stream.readyState === 2) { const s = lostSince, l = lostLong; openRoom(r); lostSince = s; lostLong = l; }   // luồng đóng hẳn hoặc bị cắt vì treo: mở lại
  }).catch((e) => {
    if (online !== info || rec.busy !== ac) return;
    rec.busy = null;
    if (sessionGone(e)) roomClosed(); else recoverLater();
  });
}
setInterval(() => {
  if (!online) return;
  const t = performance.now();
  if (stream && stream.readyState !== 2 && !document.hidden) {   // tab nền: trình duyệt có thể dồn / hoãn sự kiện, không tính là treo
    const gap = t - lastSnapAt;
    if (gap > STALL_RECOVER) { stream.close(); lost(); rec.next = 0; }   // mở hoặc đang kết nối mà không có snapshot hợp lệ: cắt, hỏi resume ngay rồi mở luồng mới (openRoom đặt lại lastSnapAt → tối đa 1 lần / 8 s)
    else if (!lostSince && (gap > STALL_WARN) !== netWeak) { netWeak = !netWeak; syncHud(true); }
  }
  if (!document.hidden && !!(networkReady && upSince && t - upSince > UP_WARN) !== upWeak) { upWeak = !upWeak; syncHud(true); }   // chiều gửi không được xác nhận (RC-06)
  if (!lostSince) return;
  if (!lostLong && t - lostSince > LOST_LONG) { lostLong = true; syncHud(true); if (view === 'lobby') setLobbyMsg(LOST_MSG); }
  recover();   // EventSource đang tự nối lại: hỏi `resume` để biết phòng còn không; luồng đóng hẳn: mở lại
}, 1000);
document.addEventListener('visibilitychange', () => {   // quay lại tab / ứng dụng: cho watchdog thời gian chờ snapshot mới; đang mất kết nối thì hỏi ngay
  if (document.hidden || !online) return;
  lastSnapAt = Math.max(lastSnapAt, performance.now()); if (upSince) upSince = performance.now();
  if (lostSince || !stream || stream.readyState === 2) { rec.next = 0; if (!lostSince) lost(); recover(); }
});
addEventListener('online', () => {   // máy vừa có mạng lại: thử ngay, không đợi hết khoảng giãn. Luồng cũ (có thể kẹt CONNECTING) thay bằng luồng mới; luồng đang nhận snapshot thì để yên
  if (!online || !(lostSince || netWeak)) return;
  if (stream) stream.close(); lost(); recoverReset(); recover();
});
const LOST_MSG = 'Chưa nối lại được với máy chủ. Kiểm tra mạng — game vẫn tự thử lại; muốn dừng thì Rời phòng.';
function openRoom(info) {
  online = info; mode = 'online'; markerRole = null; setSolo(false);
  requestGeneration++; sequence = Date.now() * 1000; netRev = 0; inflight = 0; postQueued = false; unacked = []; sentLog = []; net.reset(); snapDec.reset(); predictor = TwoPawsNet.createPredictor(info.role); pview = TwoPawsNet.createPredictView(info.role, net, predictor, predEng);
  if (!lostSince) { roomSeen = null; Sound.ui('Room'); }
  roomReady = false; netSeen = false; players = { bear: false, tiger: false }; lobbyPick = null; hostRole = null; seatsFull = false;
  connected(false); releaseAll();
  try { sessionStorage.setItem('twoPawsRoom', JSON.stringify(info)); } catch {}
  setLobbyMsg('');
  showView('lobby');
  if (stream) { stream.onmessage = stream.onerror = stream.onopen = null; stream.close(); }   // chỉ một EventSource cho phiên hiện tại
  lastSnapAt = streamAt = performance.now(); netWeak = false;
  claimTab();
  stream = new EventSource('/api/events?' + new URLSearchParams({ ...credential(), ...(deltaOn ? { d: '1' } : {}) }));
  stream.onmessage = (e) => {
    let s; try { s = JSON.parse(e.data); } catch { diag.d.badSnap = (diag.d.badSnap || 0) + 1; return; }   // dữ liệu hỏng: bỏ, không tính là đã nhận
    if (!s || typeof s !== 'object') return;
    const gen = requestGeneration;
    diag.bytes(e.data.length);
    s.game = snapDec.apply(s);   // delta → snapshot đầy đủ (ghép theo đúng thứ tự nhận, trước khi qua đường truyền giả lập)
    if (!s.game) return;
    viaLink('down', () => {
      if (gen !== requestGeneration || !online) return;
      const now = performance.now();
      if (lostRang) { lostRang = false; roomSeen = null; Sound.ui('Found'); }
      netSeen = true; lostSince = 0; lostLong = false; lastSnapAt = now; rec.tries = 0; rec.next = 0;
      if (netWeak) { netWeak = false; syncHud(true); }
      if (typeof s.rev === 'number' && s.rev !== netRev) { netRev = s.rev; unacked = unacked.filter((f) => f.rev >= netRev); if (predictor) predictor.drop(netRev); sentLog = sentLog.filter((f) => f.rev >= netRev); pendingJump = pendingSkill = false; }   // đời mới: bỏ input chưa xác nhận của đời cũ (nhảy/kỹ năng cũ không được áp vào màn vừa reset)
      if ((s.you === 'bear' || s.you === 'tiger') && s.you !== online.role) setRole(s.you);
      players = s.players || players; lobbyPick = s.pick || null; hostRole = s.host || null; seatsFull = !!s.guest;
      roomReady = !!s.ready;
      roomSound();
      campNet = s.camp || null;   // Ready + thời gian màn của server (chỉ có khi đã thắng màn)
      connected(s.ready);   // đổi trạng thái sẵn sàng: xóa bộ đệm trước khi nhận snapshot mới
      net.push(s, now); diag.snap(now);
      const ack = (s.ack && s.ack[online.role]) || 0;
      if (predictor) predictor.ack(ack);
      while (sentLog.length && sentLog[0].seq <= ack) diag.ack(now - sentLog.shift().t);
      if (view !== 'game') applyNetView(now);   // trong màn chơi: vòng vẽ (rAF) tự lấy trạng thái mỗi khung, không làm hai lần
      if (view === 'lobby') renderLobby();
      if (view === 'lobby' && s.ready) showView('game');
      syncHud();
    });
  };
  stream.onerror = () => { lost(); recover(); };
  clearInterval(heartbeat);
  heartbeat = setInterval(() => sendInput(true), 500);
}

// Online: chủ phòng chọn phần chơi (Tutorial hoặc Adventure) khi tạo phòng; người vào sau chơi theo phòng.
let startGroup = 'tutorial';
// Nút "World 1" có sẵn trong HTML (data-group 'adventure'); World 2+ có màn thật thì thêm nút. Chủ phòng chọn theo luật hiện tại (không khóa theo tiến trình
// của thiết bị: người vào sau chơi theo phòng, không bị chặn vì tiến trình khác nhau).
for (const w of WORLDS) {
  if (w.n === 1 || !hasLevels(w.group)) continue;
  const b = document.createElement('button');
  b.className = 'seg-b'; b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.group = w.group; b.textContent = 'World ' + w.n;
  $('startSeg').insertBefore(b, $('startSeg').querySelector('[data-group="lab"]'));
}
if (LAB) for (const b of document.querySelectorAll('#startSeg [data-group$="lab"]')) b.hidden = false;
{ const n = [...$('startSeg').children].filter((b) => !b.hidden).length; if (n >= 3) $('startSeg').classList.add(['three', 'four', 'five'][n - 3] || 'six'); }
for (const b of document.querySelectorAll('#startSeg .seg-b')) {
  b.onclick = () => {
    startGroup = b.dataset.group;
    for (const o of document.querySelectorAll('#startSeg .seg-b')) { const on = o === b; o.classList.toggle('on', on); o.setAttribute('aria-checked', on); }
  };
}
// Cold start: máy chủ (Render gói miễn phí) ngủ khi lâu không ai chơi. Vào sảnh thì hỏi /healthz trước;
// chậm quá 0,8 s mới hiện ô "Đang gọi máy chủ dậy…" có đếm giây; quá WAKE_MAX thì báo lỗi + Thử lại. Tạo / vào phòng khoá tới khi máy chủ trả lời.
const WAKE_MAX = 90000, WAKE_TRY = 8000;
let awakeAt = -Infinity, wake = null;   // wake: lần đánh thức đang chạy {ac, show, tick}; rời sảnh → stopWake() huỷ request + hẹn giờ ngay
function stopWake() {
  const w = wake; if (!w) return;
  wake = null; w.ac.abort(); clearTimeout(w.show); clearInterval(w.tick);
  if (netAvail === 'checking') netAvail = 'idle';
  $('wakeBox').hidden = true; lobbyLock();
}
async function wakeServer() {
  if (wake) return;
  if (performance.now() - awakeAt < 60000) { netAvail = 'ready'; lobbyLock(); return; }   // máy chủ vừa trả lời trong 60 s: không hỏi lại
  const t0 = performance.now(), cur = wake = { ac: new AbortController(), show: 0, tick: 0 }, sig = cur.ac.signal;
  const paint = () => { $('wakeTitle').textContent = 'Đang gọi máy chủ dậy… ' + Math.round((performance.now() - t0) / 1000) + ' s'; };
  netAvail = 'checking'; lobbyLock();
  $('wakeRetry').hidden = true; $('wakeText').textContent = 'Máy chủ ngủ khi lâu không ai chơi. Lần đầu có thể mất tới 1 phút.';
  cur.show = setTimeout(() => { if (wake === cur) { $('wakeBox').hidden = false; paint(); } }, 800); cur.tick = setInterval(paint, 1000);
  const pause = (ms) => new Promise((ok) => { const t = setTimeout(ok, ms); sig.addEventListener('abort', () => { clearTimeout(t); ok(); }, { once: true }); });
  let ok = false;
  while (!ok && wake === cur) {
    const left = WAKE_MAX - (performance.now() - t0); if (left <= 0) break;
    const ac = new AbortController(), stop = () => ac.abort(), tm = setTimeout(stop, Math.min(WAKE_TRY, left));   // lần hỏi cuối không vượt quá tổng 90 s
    sig.addEventListener('abort', stop, { once: true });
    try { ok = (await fetch('/healthz', { cache: 'no-store', signal: ac.signal })).ok; } catch {}
    clearTimeout(tm); sig.removeEventListener('abort', stop);
    if (!ok && wake === cur) await pause(Math.max(0, Math.min(2000, WAKE_MAX - (performance.now() - t0))));
  }
  if (wake !== cur) return;   // đã rời sảnh / huỷ: không đụng tới sảnh mới
  wake = null; clearTimeout(cur.show); clearInterval(cur.tick);
  if (ok) { awakeAt = performance.now(); netAvail = 'ready'; $('wakeBox').hidden = true; lobbyLock(); return; }
  netAvail = 'failed';
  $('wakeBox').hidden = false; $('wakeTitle').textContent = 'Máy chủ chưa trả lời';
  $('wakeText').textContent = 'Kiểm tra mạng rồi bấm Thử lại. Chơi một mình / cùng thiết bị vẫn chơi được.';
  $('wakeRetry').hidden = false; lobbyLock();
}
$('wakeRetry').onclick = () => wakeServer();
// lobbyGen tăng khi rời sảnh / huỷ khôi phục: phản hồi tạo / vào phòng về muộn sau đó không được kéo người chơi vào lại phòng.
// Gửi lại an toàn (BUG-04): mỗi lần bấm tạo / vào phòng có một `rid` ngẫu nhiên; mất phản hồi (mạng, timeout, 5xx, phản hồi hỏng) thì tự gửi lại
// tối đa 2 lần với CÙNG rid — máy chủ trả lại đúng chỗ đã cấp, không tạo phòng / chỗ thứ hai, không báo "phòng đã đủ" oan. Bấm lại cùng lựa chọn trong 5 phút cũng dùng lại rid đó.
let lobbyGen = 0, entering = null;
// Một trạng thái chung cho Online (BUG-07): idle (chưa hỏi) · checking (đang đánh thức) · ready · failed. Bấm nút, Enter trong ô mã hay đường gọi khác
// đều qua canEnter(): không vào phòng khi đang kiểm tra / máy chủ chưa trả lời / đang khôi phục / đang chọn giữa phòng cũ và lời mời.
let netAvail = 'idle', choosing = false;
const canEnter = () => !busy && !recovering && !choosing && netAvail !== 'checking' && netAvail !== 'failed';
function lobbyLock() {
  $('createRoom').disabled = $('joinRoom').disabled = !canEnter();
  // bàn phím số: khóa phím khi đang gửi (không gửi trùng, không đổi mã giữa chừng); máy chủ chưa trả lời thì chính nút này là "Thử lại"
  const failed = netAvail === 'failed';
  $('kpKeys').disabled = busy;
  $('kpJoin').disabled = !failed && !(canEnter() && ROOM_CODE.test($('joinCode').value));
  $('kpJoin').textContent = failed ? 'Thử kết nối lại' : netAvail === 'checking' ? 'Đang gọi máy chủ…' : busy ? 'Đang vào phòng…' : 'Tham gia';
}
const ROOM_CODE = /^\d{6}$/;   // luôn xử lý như chuỗi: giữ số 0 ở đầu
// Thông báo theo loại lỗi (không dùng nguyên văn lỗi máy chủ cho các trường hợp thường gặp)
function enterMsg(e, kind) {
  if (transient(e)) return 'Chưa kết nối được máy chủ. Vui lòng thử lại.';
  if (kind === 'join' && e.kind === 'http' && e.status === 404) return 'Phòng này đã đóng hoặc hết hạn.';
  if (kind === 'join' && e.kind === 'http' && e.status === 409) return 'Phòng đã đủ hai người. Hãy xin mã phòng mới.';
  return e.message;
}
// RC-02: lần tạo / vào phòng chưa xong được lưu trong sessionStorage (chỉ tab này, mất khi đóng tab; không bao giờ localStorage / URL / log) TRƯỚC khi gửi,
// để tải lại trang vẫn gửi lại đúng loại thao tác + mã phòng / màn bắt đầu + rid → máy chủ trả lại đúng chỗ đã cấp, không báo "phòng đã đủ", không tạo phòng thừa.
// Hết hạn trước máy chủ (rid nhớ 10 phút) để không biến thành một lần tạo / vào mới ngoài ý muốn.
const PENDING_KEY = 'twoPawsEnter', PENDING_TTL = 9 * 60 * 1000;
const validPending = (p) => !!p && typeof p === 'object' && p.v === 1 && /^[0-9a-f]{32}$/.test(p.rid) && Number.isFinite(p.at) && !!p.body && typeof p.body === 'object'
  && (p.kind === 'join' ? ROOM_CODE.test(p.body.code) && Object.keys(p.body).length === 1 : p.kind === 'create' && Number.isInteger(p.body.start) && p.body.start >= 0 && Object.keys(p.body).length === 1);
function pendingSave(kind, body, e) { try { sessionStorage.setItem(PENDING_KEY, JSON.stringify({ v: 1, kind, body, rid: e.rid, at: e.at })); } catch {} }
function pendingLoad() {
  let raw = null, p = null; try { raw = sessionStorage.getItem(PENDING_KEY); } catch { return null; }
  if (raw === null) return null;
  try { p = JSON.parse(raw); } catch {}
  if (!validPending(p)) { pendingClear(); return null; }   // hỏng / sai dạng: bỏ, không đoán
  return p;
}
function pendingClear(rid) {   // có rid: chỉ xoá nếu bản đang lưu là của đúng lần đó (phản hồi cũ không xoá lần mới)
  try { if (!rid || (JSON.parse(sessionStorage.getItem(PENDING_KEY)) || {}).rid === rid) sessionStorage.removeItem(PENDING_KEY); } catch {}
}
const newRid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
const transient = (e) => e instanceof ApiError && (e.kind === 'network' || e.kind === 'timeout' || e.kind === 'invalid' || (e.kind === 'http' && e.status >= 500));
async function enter(kind, resume = null) {   // resume: lần đang chờ đọc lại sau khi tải trang (cùng loại thao tác, cùng body, cùng rid)
  if (!canEnter()) return;
  if (!resume && kind === 'join' && !ROOM_CODE.test($('joinCode').value.trim())) { setLobbyMsg('Mã phòng gồm đúng 6 chữ số.'); Sound.ui('Error'); return; }
  const gen = lobbyGen, body = resume ? { ...resume.body } : kind === 'join' ? { code: $('joinCode').value.trim() } : { start: groupInfo(startGroup).start }, key = kind + JSON.stringify(body);
  if (resume) entering = { key, rid: resume.rid, at: resume.at };
  else if (!entering || entering.key !== key || Date.now() - entering.at > 300000) entering = { key, rid: newRid(), at: Date.now() };
  const rid = entering.rid;
  pendingSave(kind, { ...body }, entering);   // lưu trước khi gửi lần đầu
  body.rid = rid; if (kind === 'create') body.pick = true;   // phòng có bước chọn nhân vật
  busy = true; lobbyLock();
  setLobbyMsg('Đang kết nối…');
  try {
    let r;
    for (let n = 0; ; n++) {
      try { r = roomFrom(await api(kind, body)); break; }
      catch (e) {
        if (gen !== lobbyGen || n >= 2 || !transient(e)) throw e;
        setLobbyMsg('Mạng chập chờn · đang thử lại…');
        await new Promise((ok) => setTimeout(ok, RECOVER_WAIT[n]));
        if (gen !== lobbyGen) return;
      }
    }
    entering = null; awakeAt = performance.now(); netAvail = 'ready';
    if (gen !== lobbyGen || online) { pendingClear(rid); api('leave', r).catch(() => {}); return; }   // đã rời sảnh trong lúc chờ: trả lại chỗ, không mở phòng
    openRoom(r); pendingClear(rid);   // openRoom lưu phòng trước, rồi mới xoá lần đang chờ: tải lại giữa chừng vẫn còn một trong hai
  }
  catch (e) { if (!transient(e)) { entering = null; pendingClear(rid); } if (gen === lobbyGen) { setLobbyMsg(enterMsg(e, kind)); Sound.ui('Error'); } }   // lỗi tạm thời: giữ để thử lại / tải lại
  finally { busy = false; lobbyLock(); }
}
// Phòng không còn nữa (người kia đã đóng phòng, phòng hết hạn hoặc máy chủ khởi động lại): báo bằng hộp thoại, bấm OK về Menu.
function roomClosed() {
  if (!$('notice').hidden) return;
  const guest = !!hostRole && hostRole !== online?.role;
  releaseAll();
  paused = true;   // khóa input, màn chơi đứng yên phía sau hộp thoại
  $('pause').hidden = $('confirm').hidden = true;
  $('nTitle').textContent = 'Phòng đã đóng';
  $('nText').textContent = guest
    ? 'Chủ phòng đã rời đi (hoặc phòng không còn tồn tại). Bạn sẽ quay về Menu.'
    : 'Phòng không còn tồn tại. Bạn sẽ quay về Menu.';
  $('notice').hidden = false;
  $('nOk').focus();
}
$('nOk').onclick = () => { $('notice').hidden = true; exitRoom(false, 'menu'); };
// RC-05: Duplicate Tab sao chép sessionStorage → hai tab cùng phiên, mỗi lần một tab tự nối lại thì máy chủ đóng luồng của tab kia (đá nhau mãi).
// Tab vừa mở luồng báo "claim" (chỉ mã phòng + vai, KHÔNG token / rid) qua BroadcastChannel; tab cũ cùng phòng + vai dừng hẳn (không báo rời phòng, giữ phiên)
// và hỏi người chơi. Chỉ để phối hợp các tab trên cùng trình duyệt — không dùng để xác thực. Trình duyệt không có BroadcastChannel: như cũ.
const tabId = newRid().slice(0, 12);
let tabBus = null;
try {
  tabBus = new BroadcastChannel('two-paws-tabs');
  tabBus.onmessage = (e) => { const m = e.data; if (m && m.t === 'claim' && m.id !== tabId && online && m.code === online.code && m.role === online.role) yieldTab(); };
} catch {}
function claimTab() { try { if (tabBus && online) tabBus.postMessage({ t: 'claim', id: tabId, code: online.code, role: online.role }); } catch {} }
function yieldTab() {
  const info = online;
  exitRoom(false, 'menu', true);   // ngắt luồng + khôi phục + input; giữ phiên trong tab này để người chơi chọn lại
  askChoice('Phòng ' + info.code + ' đang được chơi ở một tab khác của trình duyệt này. Tab này đã tạm ngắt để hai tab không giành kết nối.',
    'Chơi ở tab này', () => resumeSaved(info), 'Về Menu', () => { forgetRoom(); showView('menu'); });
  $('icTitle').textContent = 'Phòng đang mở ở tab khác';
}
function exitRoom(notify = true, to = 'menu', keep = false) {   // keep: giữ phiên đã lưu (tab nhường cho tab khác)
  const old = online;
  connected(false); requestGeneration++; inflight = 0; postQueued = false;
  if (stream) { stream.onmessage = stream.onerror = stream.onopen = null; stream.close(); }
  stream = null; clearInterval(heartbeat); recoverReset();
  online = null; roomReady = false; mode = null; markerRole = null; lostSince = 0; lostRang = false; roomSeen = null; lostLong = false; netWeak = false; upSince = 0; upWeak = false;
  if (!keep) try { sessionStorage.removeItem('twoPawsRoom'); } catch {}
  if (old && notify) api('leave', { code: old.code, token: old.token }).catch(() => {});
  index = 0; reset();
  showView(to);
}
async function command(action) {
  if (!online || !networkReady) return;
  const info = online, gen = requestGeneration;
  try { await api(action, credential()); } catch (e) { if (online === info && gen === requestGeneration) setStatus(e.message); }   // lỗi của phòng / đời cũ không đè trạng thái mới (RC-08)
}

// =====================================================================
// Nối nút
// =====================================================================
$('mOnline').onclick = () => { setLobbyMsg(''); showView('lobby'); wakeServer(); };
$('mSolo').onclick = () => openPicker('solo');
$('mLocal').onclick = () => openPicker('local');
$('mHowto').onclick = () => showView('howto');
$('howtoBack').onclick = () => showView('menu');
$('mFs').onclick = toggleFullscreen;
// ---- Cài đặt âm lượng (Phase 6): mở từ Menu chính và menu Tạm dừng; lưu trên thiết bị (audio.js) ----
let settingsFrom = null;
const ctlRadios = $('stCtl').querySelectorAll('input');
for (const r of ctlRadios) r.onchange = () => setCtl(r.value);
const VOLS = [['master', 'stMaster', 'uiClick'], ['music', 'stMusic'], ['sfx', 'stSfx', 'item'], ['ambience', 'stAmb'], ['ui', 'stUi', 'uiClick']];   // [nhóm, thanh trượt, tiếng nghe thử khi thả tay]
function showVol() { const v = Sound.get(); for (const [k, id] of VOLS) { $(id).value = v[k]; $(id + 'V').textContent = v[k] ? v[k] + '%' : 'Tắt'; } $('stMute').checked = v.mute; $('stAudio').classList.toggle('muted', v.mute); }
function openSettings() { Sound.unlock(); settingsFrom = document.activeElement; showVol(); $('stZoom').checked = viewOpts.zoom; $('stMotion').value = viewOpts.motion; $('stGfx').value = gfxMode; $('stCtl').hidden = !MOBILE; for (const r of ctlRadios) r.checked = r.value === ctlMode; $('settings').hidden = false; $('stMaster').focus({ preventScroll: true }); $('settings').scrollTop = 0; }
function closeSettings() { $('settings').hidden = true; if (settingsFrom && settingsFrom.focus) settingsFrom.focus({ preventScroll: true }); settingsFrom = null; }
for (const [k, id, demo] of VOLS) { $(id).oninput = () => { Sound.set(k, +$(id).value); showVol(); }; if (demo) $(id).onchange = () => Sound.sfx(demo); }
$('stMute').onchange = () => { Sound.set('mute', $('stMute').checked); showVol(); };
$('stReset').onclick = () => { Sound.defaults(); showVol(); };
$('stTest').onclick = () => { Sound.unlock(); ['jumpB', 'jumpT', 'chord'].forEach((n, i) => setTimeout(() => Sound.sfx(n), 60 + i * 380)); };   // Kuma nhảy, Tora nhảy, rồi cả hai
$('stDone').onclick = closeSettings;
$('stGfx').onchange = () => setGfx($('stGfx').value);   // đổi ngay, không tải lại; chỉ máy này (không gửi lên server)
$('stMotion').onchange = () => { viewOpts.motion = $('stMotion').value; try { localStorage.setItem(VIEW_KEY, JSON.stringify(viewOpts)); } catch {} applyMotion(); };
$('stZoom').onchange = () => { viewOpts.zoom = $('stZoom').checked; try { localStorage.setItem(VIEW_KEY, JSON.stringify(viewOpts)); } catch {} fit(); };
$('mSettings').onclick = openSettings;
$('pSettings').onclick = openSettings;
addEventListener('keydown', (e) => { if (!$('settings').hidden && e.code === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closeSettings(); } }, true);
for (const ev of ['pointerdown', 'pointerup', 'click', 'keydown']) addEventListener(ev, () => Sound.unlock(), { capture: true, passive: true });   // iOS chỉ nhận lúc nhấc ngón; đang chạy rồi thì không làm gì
// ---- Tiếng giao diện: một bộ nghe chung cho mọi nút (trừ nút điều khiển nhân vật và bàn phím ?debug), cộng việc mở / đóng hộp thoại ----
const uiBtn = (e) => { const b = e.target.closest && e.target.closest('button,summary,input[type=checkbox],input[type=radio],select'); return b && !b.closest('#controls,.netdbg,.camplab') ? b : null; };
const UI_BACK = '#lobbyBack,#howtoBack,#howtoOk,#pkCancel,#kpClose,#leaveLobby,#pLeave,#cpMenu,#cdMenu,#cdBack,#cdHome,#rsMenu,#cCancel';
document.addEventListener('click', (e) => {
  const b = uiBtn(e); if (!b || b.tagName === 'SELECT') return;
  Sound.ui(b.matches(UI_BACK) ? 'Back' : b.tagName === 'INPUT' || b.tagName === 'SUMMARY' || b.matches('.seg-b') ? 'Toggle' : b.matches('.level,.world-card') ? 'Map' : 'Click');
}, true);
document.addEventListener('pointerdown', (e) => {   // màn / World đang khóa là nút disabled: không có click, nhận ngay khi chạm
  const b = document.elementsFromPoint(e.clientX, e.clientY).find((x) => x.matches('.level,.world-card')); if (b && b.disabled) Sound.ui('Locked');
}, true);
document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const b = uiBtn(e); if (b && b.tagName === 'BUTTON' && !b.disabled && !b.contains(e.relatedTarget)) Sound.ui('Hover'); });
const popups = new MutationObserver((list) => { const n = list.find((m) => m.target.hidden !== (m.oldValue !== null)); if (n) Sound.ui(n.target.id === 'notice' && !n.target.hidden ? 'Error' : n.target.hidden ? 'Close' : 'Open'); });
for (const id of ['settings', 'picker', 'pause', 'confirm', 'keypad', 'notice']) popups.observe($(id), { attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
// Phòng Online: so với lần trước, chỉ kêu khi thật sự đổi. seen null = vừa vào phòng (lấy mốc, không kêu).
let roomSeen = null;
function roomSound() {
  const me = online.role, them = me === 'bear' ? 'tiger' : 'bear', p = lobbyPick || {}, now = { me, mate: seatsFull && !!players[them], bear: !!p.bear, tiger: !!p.tiger, lobby: !!lobbyPick }, o = roomSeen;
  roomSeen = now; if (!o) return;
  if (now.mate !== o.mate) Sound.ui(now.mate ? 'Join' : 'Leave');
  else if (o.lobby && !now.lobby && now.mate) Sound.sfx('go');
  else if (now.bear && now.tiger && !(o.bear && o.tiger)) Sound.ui('Ready');
  else if (now.bear && !o.bear) Sound.ui('PickB'); else if (now.tiger && !o.tiger) Sound.ui('PickT');
}
let readySeen = null;
function readySound() {   // Sẵn sàng ở khu nghỉ (cả bạn kia)
  if (!won || !(campOn || tutEnd()) || mode === 'solo') { readySeen = null; return; }
  const r = campReady(), o = readySeen; readySeen = { bear: r.bear, tiger: r.tiger };
  if (o && ((r.bear && !o.bear) || (r.tiger && !o.tiger))) { if (r.bear && r.tiger) Sound.sfx('cheer'); else Sound.ui('Ready'); }
}
$('pFs').onclick = toggleFullscreen;

$('lobbyBack').onclick = () => {
  lobbyGen++; stopWake(); setLobbyMsg(''); pendingClear();   // người chơi huỷ: tải trang không tự vào lại (bấm lại trong 5 phút vẫn dùng lại rid trong bộ nhớ)
  if (choosing) { choosing = false; $('inviteChoice').hidden = true; lobbyLock(); showView('menu'); return; }   // chưa chọn: giữ nguyên phòng cũ (không xoá), về Menu
  if (recovering) { cancelRecover(); lobbyLock(); showView('menu'); openInvite(); return; }   // huỷ khôi phục phòng cũ = rời phòng đó; có link mời đang chờ thì mở
  if (online) exitRoom(true, 'menu'); else showView('menu');
};
$('createRoom').onclick = () => enter('create');
$('joinRoom').onclick = () => (MOBILE && !ROOM_CODE.test($('joinCode').value) ? openKeypad() : enter('join'));
$('joinCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') enter('join'); });
// ---- Nhập mã phòng ----
// Mã dán / bàn phím vật lý / bàn phím số đều đổ vào ô #joinCode (nguồn duy nhất); enter('join') đọc ở đó.
const codeFrom = (t) => { const s = String(t).trim(); return ROOM_CODE.test(s) ? s : null; };   // chỉ bỏ khoảng trắng hai đầu; sai dạng thì từ chối, không đoán thành mã khác
function setCode(v) {
  $('joinCode').value = v;
  [...$('kpCells').children].forEach((c, i) => { c.textContent = v[i] || ''; c.classList.toggle('on', i === Math.min(v.length, 5)); });
  $('kpCells').setAttribute('aria-label', v ? 'Đã nhập ' + v.length + ' trên 6 số: ' + v.split('').join(' ') : 'Chưa nhập số nào');
  lobbyLock();
}
function pasteCode(t) {
  const c = codeFrom(t);
  if (c) { setCode(c); setLobbyMsg(''); } else setLobbyMsg('Nội dung vừa dán không phải mã phòng 6 chữ số.');
}
function kpPress(k) {
  const v = $('joinCode').value;
  if (busy || (k !== 'del' && v.length >= 6)) return;
  setLobbyMsg('');
  setCode(k === 'del' ? v.slice(0, -1) : v + k);
}
function openKeypad() {
  setLobbyMsg('');
  setCode($('joinCode').value);
  $('keypad').hidden = false; $('kpCard').focus({ preventScroll: true });
}
function closeKeypad() { $('keypad').hidden = true; $('joinRoom').focus({ preventScroll: true }); }
if (MOBILE) {   // ô mã chỉ để hiện: chạm là mở bàn phím số, không bao giờ focus nên bàn phím hệ thống không bật lên
  const inp = $('joinCode');
  inp.readOnly = true; inp.inputMode = 'none'; inp.tabIndex = -1;
  inp.onfocus = () => inp.blur();
  inp.onclick = () => { if (!busy) openKeypad(); };
}
for (const b of $('kpKeys').querySelectorAll('[data-k]')) {
  // pointerdown: bấm nhanh bằng hai ngón không rớt số (click bị bỏ khi hai chạm chồng nhau); click không do con trỏ (bàn phím, trình đọc màn hình) có detail 0
  b.onpointerdown = (e) => { if (e.button === 0) kpPress(b.dataset.k); };
  b.onclick = (e) => { if (e.detail === 0) kpPress(b.dataset.k); };
}
$('kpJoin').onclick = () => (netAvail === 'failed' ? wakeServer() : enter('join'));
$('kpClose').onclick = closeKeypad;
$('kpPaste').onclick = async () => {   // chỉ đọc bộ nhớ tạm khi người chơi bấm
  let t;
  try { t = await navigator.clipboard.readText(); } catch { if (!$('keypad').hidden) setLobbyMsg('Không đọc được bộ nhớ tạm. Hãy nhập mã bằng các phím số.'); return; }
  if (!$('keypad').hidden && !busy) pasteCode(t);
};
$('joinCode').addEventListener('beforeinput', (e) => { if (e.data && /\D/.test(e.data)) e.preventDefault(); });
$('joinCode').addEventListener('input', lobbyLock);
document.addEventListener('paste', (e) => {   // xử lý dán ở đây vì maxlength sẽ âm thầm cắt "8263951" thành một mã khác
  if (busy || ($('keypad').hidden && e.target !== $('joinCode'))) return;
  e.preventDefault(); pasteCode(e.clipboardData.getData('text'));
});
addEventListener('keydown', (e) => {   // bàn phím rời gắn vào điện thoại / máy tính bảng
  if ($('keypad').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^\d$/.test(e.key)) kpPress(e.key);
  else if (e.key === 'Backspace') kpPress('del');
  else if (e.key === 'Escape') closeKeypad();
  else if (e.key === 'Enter' && !e.target.closest('button')) { if (!e.repeat && !$('kpJoin').disabled) $('kpJoin').click(); }
  else return;
  e.preventDefault();
});
$('leaveLobby').onclick = () => exitRoom(true, 'lobby');
$('copyRoom').onclick = async () => {
  try { await navigator.clipboard.writeText(online.code); setLobbyMsg('Đã copy mã phòng.'); }
  catch { setLobbyMsg('Mã phòng: ' + online.code); }
};
// Link mời: chỉ chứa mã phòng (?room=), không chứa token. Mở link → sảnh với mã điền sẵn; người được mời tự bấm Tham gia.
function inviteUrl() {
  const u = new URL(location.pathname, location.origin);   // chỉ ?room=MÃ: không token, không cờ đồ họa / debug / mạng giả lập
  u.searchParams.set('room', online.code);
  return u.href;
}
$('copyLink').onclick = async () => {
  try { await navigator.clipboard.writeText(inviteUrl()); setLobbyMsg('Đã copy link mời. Bạn kia mở link là thấy mã phòng điền sẵn.'); }
  catch { setLobbyMsg('Link mời: ' + inviteUrl()); }
};
$('shareRoom').onclick = async () => {
  try { await navigator.share({ title: 'Kuma & Tora', text: 'Vào phòng Kuma & Tora cùng mình! Mã phòng: ' + online.code, url: inviteUrl() }); } catch {}
};

$('btnMenu').onclick = openPause;
$('btnHint').onclick = pressHint;
$('hintPanel').onclick = () => setHintOpen(false);
$('btnRestart').onclick = () => openConfirm(won ? 'restart' : 'retry');   // đang chơi: về checkpoint gần nhất; chơi lại cả màn nằm trong menu tạm dừng
$('pRestart').onclick = () => openConfirm('restart');
$('pRetry').onclick = () => openConfirm('retry');
$('cRestart').onclick = doRestart;
$('cCancel').onclick = closePause;
$('howtoOk').onclick = () => showView('menu');
$('winNext').onclick = nextLevel;
$('winMenu').onclick = () => $('pLeave').onclick();
$('winAgain').onclick = () => { if (tutEnd() && mode !== 'online') { index = groupInfo('tutorial').start; lastMsg = ''; reset(); freshRun(); releaseAll(); } else $('rsAgain').onclick(); };   // màn đã xong: chơi lại ngay, không hỏi xác nhận (giống bảng kết quả)
$('swap').addEventListener('pointerdown', (e) => { e.preventDefault(); swapRole(); });
$('pResume').onclick = closePause;
$('pLeave').onclick = () => { if (mode === 'online') exitRoom(true, 'menu'); else { closePause(); mode = null; markerRole = null; index = 0; reset(); showView('menu'); } };

// =====================================================================
// Vòng lặp chính (giữ nhịp 120 Hz như v0.3.0)
// =====================================================================
const winKind = () => (campExit() === 'end' ? 'Final' : campFinal() || tutEnd() ? 'World' : 'Map');   // một jingle cho mỗi lần thắng: hết hành trình (World 8, chưa có màn) > cuối World > cuối màn
let last = performance.now(), acc = 0;
function loop(t) {
  const dt = Math.min(.1, (t - last) / 1000), covered = ktOrient.held();   // màn mở đầu di động đang che kín: mạng vẫn chạy, không vẽ phía sau
  last = t;
  if (view === 'game') {
    diag.frame(t);
    gfxFrame(t);
    if (mode === 'online' && online) applyNetView(t);
    acc += dt;
    const demo = TutorUI.tick(dt, paused || covered), simulate = !demo && !paused && (mode === 'local' || mode === 'solo');   // online: server là nguồn sự thật
    while (acc >= 1 / 120) { if (simulate) { if (!won) runMs += 1000 / 120; step(1 / 120); } updateMotion(1 / 120); acc -= 1 / 120; }
    if (!covered) { draw(); TutorUI.paint(); panZoom(false); paintStageBg(); }
    Sound.music(won && campExit() === 'end' ? 'ending' : L.group === 'tutorial' ? 'tutorial' : L.world || 1); Sound.duck(paused ? .4 : 1); Sound.camp(won && campOn ? campTheme(L.world).ambience : null); if (demo) Sound.quiet(); else Sound.watch(mode === 'online' ? (roomReady ? net.latest() : null) : undefined, winKind); readySound();
    paintThumb();
    updateSkillUi();
    if (!demo) syncHud();   // trạng thái đang chiếu mẫu không được ghi vào HUD / tiến trình
  } else if (campLab) { drawCampScene(campLab.ctx, { n: campLab.n, final: campLab.final, t: campOpts.motion ? t / 1000 : CAMP_STILL_T, lights: campOpts.lights, loot: campOpts.loot });
  } else if (view === 'menu' && campOpts.motion && !covered) {   // nhân vật ở Menu thở/nảy nhẹ; tắt khi người dùng chọn giảm chuyển động
    acc += dt;
    while (acc >= 1 / 120) { updateMotion(1 / 120); acc -= 1 / 120; }
    drawHero(heroCtx, 640, 400);
  } else acc = 0;
  if (view !== 'game') { Sound.music(view === 'lobby' ? 'lobby' : 'menu'); Sound.duck(1); Sound.camp(null); Sound.quiet(); }
  requestAnimationFrame(loop);
}

// ---- Debug / Network Lab (?debug): số đo mạng + nút bật/tắt nội suy, dự đoán và giả lập đường truyền (RTT, jitter, mất gói) ----
if (NETDBG) {
  const box = document.createElement('div'), pre = document.createElement('pre'), bar = document.createElement('div');
  box.className = 'netdbg'; bar.className = 'netdbg-bar'; box.append(pre, bar); document.body.append(box);
  const cyc = (label, get, vals, set) => {
    const b = document.createElement('button'); b.type = 'button'; bar.append(b);
    const paint = () => { b.textContent = label + ' ' + get(); };
    b.onclick = () => { const i = vals.indexOf(get()); set(vals[(i + 1) % vals.length]); paint(); };
    paint();
  };
  cyc('interp', () => (net.interp ? 'ON' : 'OFF'), ['ON', 'OFF'], (v) => net.setInterp(v === 'ON'));
  cyc('predict', () => (predictOn ? 'ON' : 'OFF'), ['OFF', 'ON'], (v) => { predictOn = v === 'ON'; });
  const lat = (a) => { if (!a.length) return '-'; const s = a.slice().sort((x, y) => x - y); return (a.reduce((x, y) => x + y, 0) / a.length).toFixed(0) + '/' + s[Math.min(s.length - 1, Math.floor(s.length * .95))].toFixed(0) + '/' + a.length; };
  cyc('RTT', () => (sim.on ? sim.rtt : 0), [0, 50, 100, 200, 300], (v) => { sim.on = v > 0; sim.rtt = v; });
  cyc('jitter', () => sim.jitter, [0, 30, 60, 100], (v) => { sim.jitter = v; });
  cyc('loss%', () => sim.loss * 100, [0, 1, 3, 5], (v) => { sim.loss = v / 100; });
  const rp = document.createElement('button'); rp.type = 'button'; rp.textContent = 'reset peaks'; rp.onclick = () => diag.resetPeaks(); bar.append(rp);
  let srv = '';
  const poll = () => fetch('/api/diag').then((r) => r.json()).then((d) => { srv = `server: tick ${d.ticksPerSec}/${d.tickHz} Hz · snap ${d.snapsPerSec}/s (cấu hình ${d.snapHz}) · ${d.avgSnapBytes} B/snap · loop lag avg ${d.loopAvgMs} max ${d.loopMaxMs} ms · ${d.rooms} phòng`; }).catch(() => { srv = 'server: không đọc được /api/diag'; });
  poll(); setInterval(poll, 2000);
  setInterval(() => {
    const n = net.stats(), d = diag.d, env = net.latest();
    pre.textContent = [
      `mode ${mode || '-'}${online ? ' · ' + online.role : ''} · ${view}${sim.on ? ' · SIM ' + sim.rtt + 'ms ±' + sim.jitter + ' loss ' + sim.loss * 100 + '%' : ''}`,
      `FPS ${d.fps} (min ${d.fpsMin}) · RTT ${d.rtt.toFixed(0)} ms (min ${d.rttMin === Infinity ? '-' : d.rttMin.toFixed(0)} max ${d.rttMax.toFixed(0)} jit ${d.rttJit.toFixed(0)}) · POST lỗi ${d.postFail}/${d.posts}`,
      online ? (() => { const t = performance.now(), s = (x) => ((t - x) / 1000).toFixed(1) + ' s'; return `kết nối: SSE ${stream ? ['CONNECTING', 'OPEN', 'CLOSED'][stream.readyState] : '-'} · tuổi luồng ${stream ? s(streamAt) : '-'} · chờ snapshot ${s(lastSnapAt)} · khôi phục ${lostSince ? 'đang (' + s(lostSince) + ')' : 'không'} · lần ${rec.tries}${rec.busy ? ' · resume đang chạy' : ''} · chiều gửi ${upSince ? 'chờ ' + s(upSince) : 'ok'}${upWeak ? ' (báo yếu)' : ''}${d.badSnap ? ' · snapshot hỏng ' + d.badSnap : ''}`; })() : 'kết nối: -',
      `snapshot ${d.snapRate.toFixed(1)}/s · khoảng cách max ${d.snapGapMax.toFixed(0)} ms · tick ${env ? env.tick : '-'} · st ${env ? env.st.toFixed(0) : '-'} · rev ${env ? env.rev : '-'}`,
      `bộ đệm ${n.depth} · delay nội suy ${n.delay.toFixed(0)} ms · trễ hàng đợi p95 ${n.lateP95.toFixed(0)} ms · starve ${n.starve} · reset ${n.resets}`,
      `input→ack ${d.inputAck.toFixed(0)} ms · chờ xác nhận ${unacked.length} · ${predictOn ? 'DỰ ĐOÁN v2' : net.interp ? 'NỘI SUY' : 'THÔ (không nội suy)'}${predictFail ? ' (dự đoán lỗi, đã tắt: ' + predictFail + ')' : ''} · SSE ${(d.bps * 8 / 1000).toFixed(0)} kbit/s ${deltaOn ? 'delta' : 'đầy đủ'}`,
      `input→hình (ms, tb/p95/n): đi ${lat(d.lat.move)} · dừng ${lat(d.lat.stop)} · nhảy ${lat(d.lat.jump)} · kỹ năng ${lat(d.lat.skill)}`,
      predictOn && pview ? (() => { const p = pview.stats(); return `dự đoán: replay ${p.replayMs.toFixed(2)} ms (max ${p.replayMax.toFixed(1)}, ${p.lastN} tick) · reconcile mỗi ${p.reconMs.toFixed(0)} ms · sửa lệch ${p.corrLast.toFixed(1)} px (max ${p.corrMax.toFixed(1)}) · offset ${p.off.toFixed(1)} · nhảy thẳng ${p.hardSnaps}`; })() : '',
      srv,
    ].join(String.fromCharCode(10));
  }, 250);
}


// ---- Xem trước Campsite (?camp, nội bộ như ?lab): 8 World × 2 biến thể bằng CHÍNH drawCampScene(); W3–W8 chỉ là theme, không tạo màn, không mở khóa gì.
const CAMP_LAB = new URLSearchParams(location.search).has('camp');
let campLab = null;
if (CAMP_LAB) {
  const box = document.createElement('div'), cv2 = document.createElement('canvas'), bar = document.createElement('div'), cap = document.createElement('p');
  box.className = 'camplab'; bar.className = 'camplab-bar'; cap.className = 'camplab-cap'; cv2.width = 960; cv2.height = 470; cv2.setAttribute('aria-label', 'Xem trước khu nghỉ');
  box.append(cap, cv2, bar); document.body.append(box);
  campLab = { n: 1, final: false, ctx: cv2.getContext('2d'), cap };
  const q = new URLSearchParams(location.search).get('camp') || '';
  const m = /^([1-8])(f?)$/.exec(q); if (m) { campLab.n = +m[1]; campLab.final = !!m[2]; }
  const btn = (label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.textContent = label; b.onclick = () => { fn(); paint(); }; bar.append(b); return b; };
  for (let n = 1; n <= 8; n++) btn('W' + n, () => { campLab.n = n; });
  btn('Cuối màn 1–4', () => { campLab.final = false; });
  btn('Cuối World', () => { campLab.final = true; });
  const lt = btn('', () => { campOpts.lights = !campOpts.lights; }), mt = btn('', () => { campOpts.motion = !campOpts.motion; });
  btn('Giỏ 0/4', () => { campOpts.loot = campOpts.loot ? 0 : 4; });
  function paint() {
    const T = campTheme(campLab.n);
    cap.textContent = 'Campsite v2 · World ' + campLab.n + ' · ' + T.name + ' · ' + (campLab.final ? 'cuối World (màn 5)' : 'cuối màn 1–4') + ' · "' + T.msg + '"' + (campOpts.loot ? ' · giỏ minh họa ' + campOpts.loot + ' vật phẩm' : '');
    lt.textContent = 'Đèn: ' + (campOpts.lights ? 'bật' : 'tắt'); mt.textContent = 'Chuyển động: ' + (campOpts.motion ? 'bật' : 'tắt');
  }
  paint();
}
// ---- Menu: cảnh nền và nhân vật của game ----
const heroCtx = $('heroCanvas').getContext('2d');
function settleHero() { for (let i = 0; i < 120; i++) updateMotion(1 / 120); drawHero(heroCtx, 640, 400); }

// ---- khởi động ----
setTouchMode(coarsePointer());
index = 0; reset();
showView('menu');
// Link mời (?room=): sảnh với mã điền sẵn (không tự vào phòng); bỏ ?room khỏi thanh địa chỉ để tải lại không mở lại.
// Tab còn phòng đang chơi thì nối lại phòng đó trước; nối lại thất bại mới mở link mời.
const inviteCode = QS.get('room') || '';
if (QS.has('room')) { const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u.pathname + u.search + u.hash); }
const inviteOk = ROOM_CODE.test(inviteCode);
function openInvite() {
  const code = inviteCode;
  if (!QS.has('room')) return;
  const open = () => {   // sau DOMContentLoaded: art-v5.js gắn nền sảnh vào showView lúc đó
    if (online || view !== 'menu') return;
    showView('lobby'); wakeServer();
    if (!inviteOk) { setLobbyMsg('Link mời không hợp lệ. Hãy xin lại link hoặc nhập mã phòng 6 chữ số.'); return; }   // không tự vào phòng; chỉ điền mã
    setCode(code);
    setLobbyMsg('Bạn được mời vào phòng ' + code + ' · bấm Tham gia để vào phòng.');
    $('joinRoom').focus({ preventScroll: true });
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', open, { once: true }); else open();
}
// Khôi phục phòng khi tải lại trang. 200 → vào lại phòng. 403/404 → phiên hết: xoá, báo, mở link mời nếu có.
// Mạng / timeout / 5xx / phản hồi hỏng → GIỮ token, thử lại sau 2 → 5 → 10 → 15 s; người chơi bấm "← Menu" để huỷ (= rời phòng cũ).
// Đang có link mời phòng khác: không mở lời mời khi chỉ lỗi tạm thời (huỷ khôi phục hoặc phiên hết mới mở).
const RECOVER_WAIT = [2000, 5000, 10000, 15000];
let recovering = null;
function forgetRoom() { try { sessionStorage.removeItem('twoPawsRoom'); } catch {} }
function resumeSaved(info, tries = 0) {
  const ac = new AbortController(), cur = recovering = { info, ac, timer: 0 };
  if (view !== 'lobby') showView('lobby');
  lobbyLock();
  setLobbyMsg(tries ? 'Đang thử khôi phục phòng ' + info.code + ' (lần ' + (tries + 1) + ')…' : 'Đang khôi phục phòng ' + info.code + '…');
  api('resume', info, { timeout: RESUME_TIMEOUT, signal: ac.signal }).then(roomFrom).then((r) => {
    if (recovering !== cur) return;
    recovering = null; awakeAt = performance.now(); netAvail = 'ready'; lobbyLock(); openRoom(r);
  }).catch((e) => {
    if (recovering !== cur) return;   // đã huỷ / đã có lần thử mới
    if (sessionGone(e)) {   // máy chủ đã trả lời (đang thức): ở lại sảnh, báo rõ; có link mời phòng khác thì điền sẵn mã
      recovering = null; forgetRoom(); awakeAt = performance.now(); netAvail = 'ready'; lobbyLock();
      const inv = inviteOk && inviteCode !== info.code;
      if (inv) $('joinCode').value = inviteCode;
      setLobbyMsg('Phòng ' + info.code + ' đã đóng hoặc hết hạn.' + (inv ? ' Bạn được mời vào phòng ' + inviteCode + ' · bấm Tham gia để vào phòng.' : ''));
      return;
    }
    const wait = RECOVER_WAIT[Math.min(tries, RECOVER_WAIT.length - 1)];
    setLobbyMsg('Chưa nối được máy chủ để khôi phục phòng ' + info.code + ' · tự thử lại sau ' + wait / 1000 + ' s. Bấm ← Menu để huỷ và rời phòng này.');
    cur.timer = setTimeout(() => { if (recovering === cur) resumeSaved(info, tries + 1); }, wait);
  });
}
function cancelRecover() {
  const cur = recovering; if (!cur) return;
  recovering = null; cur.ac.abort(); clearTimeout(cur.timer); forgetRoom();
  api('leave', cur.info).catch(() => {});   // báo rời nếu mạng đã có lại; không được thì phòng tự hết hạn phía máy chủ
}
// Tab còn phòng chưa rời + link mời phòng KHÁC: hỏi người chơi (tiếp tục phòng cũ / vào phòng mới), không âm thầm bỏ lời mời hay xoá phiên.
function askChoice(text, keepLabel, onKeep, openLabel, onOpen) {
  choosing = true; showView('lobby'); lobbyLock();
  const done = () => { choosing = false; $('inviteChoice').hidden = true; lobbyLock(); };
  $('icTitle').textContent = 'Bạn muốn vào phòng nào?'; $('icText').textContent = text; $('icKeep').textContent = keepLabel; $('icOpen').textContent = openLabel;
  $('icKeep').onclick = () => { done(); onKeep(); };
  $('icOpen').onclick = () => { done(); onOpen(); };
  $('inviteChoice').hidden = false; $('icKeep').focus({ preventScroll: true });
}
function askInvite(s) {
  askChoice('Bạn vẫn còn phòng ' + s.code + ' (chưa rời). Link mời vào phòng ' + inviteCode + '.', 'Tiếp tục phòng ' + s.code, () => resumeSaved(s),
    'Vào phòng ' + inviteCode, () => { forgetRoom(); api('leave', s).catch(() => {}); showView('menu'); openInvite(); });   // chọn lời mời = rời phòng cũ
}
// RC-02: tải lại trang khi lần tạo / vào phòng chưa xong → gửi lại đúng lần đó (cùng rid) sau khi máy chủ thức. Hết hạn: bỏ, không tự tạo / vào mới.
function resumePending(p) {
  const age = Date.now() - p.at;
  if (!(age >= -60000 && age < PENDING_TTL)) { pendingClear(); openInvite(); return; }
  const go = async () => {
    showView('lobby');
    if (p.kind === 'join') $('joinCode').value = p.body.code;
    else for (const b of document.querySelectorAll('#startSeg .seg-b')) if (!b.hidden && groupInfo(b.dataset.group).start === p.body.start) b.click();
    setLobbyMsg(p.kind === 'join' ? 'Đang vào lại phòng ' + p.body.code + '…' : 'Đang tạo lại phòng…');
    const gen = lobbyGen; await wakeServer();
    if (gen === lobbyGen && netAvail === 'ready' && !online && view === 'lobby') enter(p.kind, p);
  };
  // Lời mời phòng khác: hỏi. Chọn lời mời → gửi lại lần cũ (cùng rid) để lấy chỗ rồi rời ngay, không để phòng / chỗ mồ côi.
  if (inviteOk && (p.kind === 'create' || inviteCode !== p.body.code)) askChoice(
    (p.kind === 'join' ? 'Bạn đang vào phòng ' + p.body.code + ' (chưa xong).' : 'Bạn đang tạo phòng (chưa xong).') + ' Link mời vào phòng ' + inviteCode + '.',
    p.kind === 'join' ? 'Tiếp tục vào ' + p.body.code : 'Tiếp tục tạo phòng', go,
    'Vào phòng ' + inviteCode, () => { pendingClear(); api(p.kind, { ...p.body, rid: p.rid }).then(roomFrom).then((r) => api('leave', r)).catch(() => {}); showView('menu'); openInvite(); });
  else go();
}
let saved = null;
try { saved = JSON.parse(sessionStorage.getItem('twoPawsRoom')); } catch {}
const pending = pendingLoad();
const whenReady = (fn) => { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', fn, { once: true }); else fn(); };
if (validRoom(saved)) {   // phiên đã xác nhận được ưu tiên; lần đang chờ (nếu còn) là thừa
  if (pending) pendingClear();
  const s = roomFrom(saved);
  whenReady(() => (inviteOk && inviteCode !== s.code ? askInvite(s) : resumeSaved(s)));
}
else { if (saved) forgetRoom(); if (pending) whenReady(() => resumePending(pending)); else openInvite(); }
window.ktReady = typeof Sound === 'object' && typeof Tutor === 'object';   // thiếu một trong hai thì tới đây vẫn không lỗi, nhưng vào màn là đứng. Các tệp khác thiếu thì app.js đã dừng ở trên.
// Mọi nút đã nối xong: mở Menu (index.html khóa sẵn). Chưa tới được đây thì mobile-intro.js báo tải chưa xong
if (window.ktReady) for (const b of document.querySelectorAll('#screen-menu button')) b.disabled = false;
requestAnimationFrame(loop);
