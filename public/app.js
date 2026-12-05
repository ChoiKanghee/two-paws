'use strict';
// Two Paws v0.4.0 — giao diện, điều khiển và kết nối. Engine và phần vẽ nằm trong game.js.
const $ = (id) => document.getElementById(id);
const ROLES = {
  bear: { name: 'Gấu', emoji: '🐻', keys: ['KeyA', 'KeyD', 'KeyW'] },      // trái, phải, nhảy
  tiger: { name: 'Hổ', emoji: '🐯', keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp'] },
};
const GAME_KEYS = new Set([...ROLES.bear.keys, ...ROLES.tiger.keys]);
const VIEWS = ['menu', 'lobby', 'howto', 'game'];

// ---- trạng thái ----
let view = 'menu';          // menu | lobby | howto | game
let mode = null;            // 'online' | 'local' | 'solo'
let soloRole = 'bear';
let paused = false;
let touchMode = false;
let restartArmed = 0;
let online = null, stream = null, sequence = 0, networkReady = false, sending = false;
let pendingJump = false, dirty = false, heartbeat = 0, previousInput = '', requestGeneration = 0;
let roomReady = false, netSeen = false, busy = false;
let players = { bear: false, tiger: false, tigerJoined: false };
const kbHeld = new Map();   // phím vật lý -> phím game đã ánh xạ lúc nhấn
const padButtons = [...document.querySelectorAll('.pbtn')];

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
  return view === 'game' && !paused && mode !== null && !(mode === 'online' && !networkReady);
}
function down(k) {
  if (!inputOpen() || keys.has(k)) return;
  pressed.add(k);
  if (mode === 'online' && k === roleKeys()[2]) pendingJump = true;
  keys.add(k);
  sendInput();
}
function up(k) { if (keys.delete(k)) sendInput(); }

function releaseButton(b) {
  if (b._k) { up(b._k); b._k = null; }
  b._ids.clear();
  b.classList.remove('held');
}
// Thả mọi thứ: phím, nút cảm ứng, bộ đệm nhảy. Dùng khi đổi nhân vật, mất focus, mở menu...
function releaseAll() {
  keys.clear(); pressed.clear(); kbHeld.clear(); pendingJump = false;
  padButtons.forEach((b) => { b._k = null; b._ids.clear(); b.classList.remove('held'); });
  for (const p of [bear, tiger]) p.jumpBuffer = 0;
  sendInput();
}

addEventListener('keydown', (e) => {
  if (view !== 'game') return;
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) (paused ? closePause : openPause)(); return; }
  if (paused) return;
  if (e.code === 'Tab' && mode === 'solo') { e.preventDefault(); if (!e.repeat) swapRole(); return; }
  if (!GAME_KEYS.has(e.code)) return;
  e.preventDefault();
  setTouchMode(false);
  if (e.repeat || kbHeld.has(e.code)) return;
  const k = mapKey(e.code);
  kbHeld.set(e.code, k);
  down(k);
});
addEventListener('keyup', (e) => {
  const k = kbHeld.get(e.code);
  if (k === undefined) return;
  kbHeld.delete(e.code);
  up(k);
});

// Nút cảm ứng: mỗi nút theo dõi con trỏ riêng nên giữ ← và nhấn ↑ cùng lúc được (multi-touch).
for (const b of padButtons) {
  b._ids = new Set(); b._k = null;
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (e.pointerType !== 'mouse') setTouchMode(true);
    try { b.setPointerCapture(e.pointerId); } catch {}
    b._ids.add(e.pointerId);
    if (!b._k) { b._k = mapKey(b.dataset.key); down(b._k); }
    b.classList.add('held');
  });
  const end = (e) => { b._ids.delete(e.pointerId); if (!b._ids.size) releaseButton(b); };
  b.addEventListener('pointerup', end);
  b.addEventListener('pointercancel', end);
  b.addEventListener('lostpointercapture', end);
}
// Lưới an toàn: trình duyệt di động đôi khi không gửi pointerup (cử chỉ hệ thống, ngón trượt ra mép).
function safetyEnd(e) { for (const b of padButtons) if (b._ids.has(e.pointerId)) { b._ids.delete(e.pointerId); if (!b._ids.size) releaseButton(b); } }
addEventListener('pointerup', safetyEnd, true);
addEventListener('pointercancel', safetyEnd, true);
const noTouches = (e) => { if (e.touches.length === 0) padButtons.forEach(releaseButton); };
addEventListener('touchend', noTouches, { passive: true });
addEventListener('touchcancel', noTouches, { passive: true });
addEventListener('blur', releaseAll);
addEventListener('pagehide', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });
// Không cho zoom/menu ngữ cảnh/chọn chữ trong vùng chơi.
document.addEventListener('gesturestart', (e) => e.preventDefault());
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
  if (view === 'game' && v !== 'game') releaseAll();
  view = v;
  for (const s of VIEWS) $('screen-' + s).hidden = s !== v;
  if (v !== 'game') { paused = false; $('pause').hidden = true; }
  if (v === 'lobby') renderLobby();
  if (v === 'game') { applyLayout(); syncHud(true); requestAnimationFrame(fit); }
}

function applyLayout() {
  const role = activeRole();
  const bearOn = mode === 'local' || role === 'bear';
  const tigerOn = mode === 'local' || role === 'tiger';
  $('pad-bear').hidden = !bearOn;
  $('pad-tiger').hidden = !tigerOn;
  $('chip-bear').hidden = $('chip-tiger').hidden = mode === 'online';
  $('chip-bear').textContent = mode === 'solo' ? '🐻 Đang chơi: Gấu' : '🐻 Gấu';
  $('chip-tiger').textContent = mode === 'solo' ? '🐯 Đang chơi: Hổ' : '🐯 Hổ';
  $('controls').dataset.layout = mode === 'local' ? 'split' : 'center';
  $('swap').hidden = mode !== 'solo';
  const hint = {
    online: 'Di chuyển: A W D hoặc ← ↑ →. Bạn chỉ điều khiển nhân vật của mình.',
    local: '🐻 Gấu: A W D   ·   🐯 Hổ: ← ↑ →',
    solo: 'A W D hoặc ← ↑ →   ·   Tab: đổi nhân vật',
  }[mode] || '';
  $('keyhint').textContent = hint;
  $('btnRestart').textContent = '↻ Chơi lại';
  restartArmed = 0;
}

// Canvas luôn vừa khít khung còn lại, giữ tỉ lệ 960:470.
function fit() {
  const w = $('stagewrap'), W0 = w.clientWidth, H0 = w.clientHeight;
  if (!W0 || !H0) return;
  const s = Math.min(W0 / 960, H0 / 470), st = $('stage');
  st.style.width = Math.floor(960 * s) + 'px';
  st.style.height = Math.floor(470 * s) + 'px';
}
new ResizeObserver(fit).observe($('stagewrap'));
addEventListener('resize', fit);   // không thả phím ở đây: thanh địa chỉ trên di động đổi cỡ cũng gây resize
addEventListener('orientationchange', () => { releaseAll(); setTimeout(fit, 250); });

// ---- HUD ----
let hudKey = '';
function pstate(role) {
  if (!netSeen) return ['wait', 'Đang kết nối…'];
  if (role === 'bear') return players.bear ? ['on', 'Đã kết nối'] : ['off', 'Mất kết nối'];
  if (!players.tigerJoined) return ['off', 'Chưa vào phòng'];
  return players.tiger ? ['on', 'Đã kết nối'] : ['wait', 'Đang kết nối…'];
}
function paintPlayer(dotId, textId, role) {
  const [cls, txt] = pstate(role);
  const d = $(dotId);
  d.className = 'dot ' + cls;
  if (textId) $(textId).textContent = txt;
}
function syncHud(force) {
  const key = [view, mode, index, won, online?.role, soloRole, roomReady, netSeen, players.bear, players.tiger, players.tigerJoined].join('|');
  if (!force && key === hudKey) return;
  hudKey = key;
  $('hudLevel').textContent = 'Màn ' + (index + 1) + '/' + levels.length;
  const badge = $('hudBadge');
  if (mode === 'online') { badge.textContent = 'Bạn: ' + ROLES[online.role].emoji + ' ' + ROLES[online.role].name; badge.className = 'badge ' + online.role; }
  else if (mode === 'solo') { badge.textContent = 'Đang chơi: ' + ROLES[soloRole].emoji + ' ' + ROLES[soloRole].name; badge.className = 'badge ' + soloRole; }
  else { badge.textContent = '🐻 + 🐯 · 2 người'; badge.className = 'badge'; }
  $('hudNet').hidden = mode !== 'online';
  if (mode === 'online') { paintPlayer('hudBearDot', null, 'bear'); paintPlayer('hudTigerDot', null, 'tiger'); }
  $('btnNext').hidden = !won;
  $('btnNext').textContent = index === levels.length - 1 ? '↻ Chơi từ đầu' : 'Tiếp theo →';
  const banner = $('netBanner');
  banner.hidden = !(mode === 'online' && !roomReady);
  if (!banner.hidden) {
    $('bannerTitle').textContent = players.tigerJoined ? 'Mất kết nối · chờ nối lại…' : 'Chờ người chơi thứ hai…';
    paintPlayer('bnBearDot', 'bnBear', 'bear'); paintPlayer('bnTigerDot', 'bnTiger', 'tiger');
  }
}
let lastMsg = '';
setStatus = (msg) => {
  if (msg === lastMsg) return;
  lastMsg = msg;
  const el = $('statusMsg');
  el.textContent = msg;
  el.hidden = !msg;
};

// ---- Pause / Menu ----
function openPause() {
  if (view !== 'game' || paused) return;
  releaseAll();
  paused = true;
  $('pause').hidden = false;
  $('pauseNote').textContent = mode === 'online' ? 'Game online vẫn chạy khi bạn mở menu.' : '';
  $('pLeave').textContent = mode === 'online' ? 'Rời phòng · về Menu' : 'Về Menu';
  $('pFs').hidden = !fsSupported;
}
function closePause() { paused = false; $('pause').hidden = true; }

function restartLevel() {
  const btn = $('btnRestart');
  if (mode === 'online') {   // chơi lại ảnh hưởng cả hai người: nhấn hai lần để xác nhận
    if (Date.now() > restartArmed) {
      restartArmed = Date.now() + 2500;
      btn.textContent = 'Chắc chắn?';
      setTimeout(() => { if (Date.now() >= restartArmed) { btn.textContent = '↻ Chơi lại'; } }, 2600);
      return;
    }
    restartArmed = 0; btn.textContent = '↻ Chơi lại';
    command('reset');
    return;
  }
  reset(); releaseAll();
}
function nextLevel() {
  if (mode === 'online') { command('next'); return; }
  next(); releaseAll();
}

// ---- Toàn màn hình ----
const root = document.documentElement;
const fsSupported = !!(root.requestFullscreen || root.webkitRequestFullscreen);
async function toggleFullscreen() {
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    try { await screen.orientation.lock('landscape'); } catch {}
  } catch {}
}
$('mFs').hidden = !fsSupported;

// =====================================================================
// Chơi local / solo
// =====================================================================
function startLocal(m) {
  mode = m; online = null; soloRole = 'bear';
  markerRole = m === 'solo' ? 'bear' : null;
  index = 0; reset(); releaseAll();
  showView('game');
}

// =====================================================================
// Online
// =====================================================================
async function api(path, data) {
  let r;
  try { r = await fetch('/api/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }); }
  catch { throw Error('Không kết nối được máy chủ.'); }
  let result = {};
  try { result = await r.json(); } catch {}
  if (!r.ok) throw Error(result.error || 'Lỗi kết nối');
  return result;
}
const credential = () => ({ code: online.code, token: online.token });

function sendInput(force = false) {
  if (!online || !networkReady) return;
  dirty = true;
  if (sending) return;
  const held = roleKeys().map((k) => keys.has(k)), jump = pendingJump, sig = JSON.stringify(held);
  if (!force && !jump && sig === previousInput) { dirty = false; return; }
  pendingJump = false; dirty = false; sending = true; previousInput = sig;
  const gen = requestGeneration;
  api('input', { ...credential(), held, jump, seq: ++sequence })
    .catch(() => { if (gen === requestGeneration) previousInput = ''; })
    .finally(() => { if (gen !== requestGeneration) return; sending = false; if (dirty || pendingJump) sendInput(); });
}
function applyState(s) {
  if (index !== s.index) { index = s.index; L = levels[index]; resetMotion(); }
  for (const p of [bear, tiger]) Object.assign(p, s[p === bear ? 'bear' : 'tiger']);
  ({ boxObj, leverOn, plateOn, riding, won, checkpoint, deathCount, notice, noticeTime } = s);
}
function connected(flag) {
  if (networkReady !== flag) {
    networkReady = flag; keys.clear(); pressed.clear(); pendingJump = false; previousInput = '';
    if (flag) sendInput(true);
  }
}
function setLobbyMsg(t) { $('lobbyMsg').textContent = t || ''; }

function renderLobby() {
  const inRoom = !!online;
  $('lobbyForm').hidden = inRoom;
  $('lobbyRoom').hidden = !inRoom;
  $('shareRoom').hidden = !navigator.share;
  if (inRoom) {
    $('roomCodeText').textContent = online.code;
    paintPlayer('stBearDot', 'stBear', 'bear'); paintPlayer('stTigerDot', 'stTiger', 'tiger');
    $('roomHint').textContent = online.role === 'bear'
      ? 'Gửi mã cho người chơi thứ hai. Đủ hai người, game tự bắt đầu.'
      : 'Đã vào phòng. Chờ hai bên kết nối xong, game tự bắt đầu.';
    $('leaveLobby').textContent = online.role === 'bear' ? 'Đóng phòng' : 'Rời phòng';
  }
}

function openRoom(info) {
  online = info; mode = 'online'; markerRole = null;
  requestGeneration++; sequence = Date.now() * 1000; sending = false; dirty = false;
  roomReady = false; netSeen = false; players = { bear: false, tiger: false, tigerJoined: false };
  connected(false); releaseAll();
  try { sessionStorage.setItem('twoPawsRoom', JSON.stringify(info)); } catch {}
  setLobbyMsg('');
  showView('lobby');
  stream = new EventSource('/api/events?' + new URLSearchParams(credential()));
  stream.onmessage = (e) => {
    const s = JSON.parse(e.data);
    netSeen = true;
    players = s.players || players;
    applyState(s.game);
    roomReady = !!s.ready;
    connected(s.ready);
    if (view === 'lobby') renderLobby();
    if (s.ready && view === 'lobby') showView('game');
    syncHud();
  };
  stream.onerror = () => {
    connected(false); roomReady = false; netSeen = false;
    if (view === 'lobby') renderLobby();
    syncHud(true);
    api('resume', credential()).catch((e) => {
      if (online && e.message.includes('không tồn tại')) { exitRoom(false, 'lobby'); setLobbyMsg('Phòng đã đóng. Hãy tạo phòng mới.'); }
    });
  };
  clearInterval(heartbeat);
  heartbeat = setInterval(() => sendInput(true), 500);
}

async function enter(kind) {
  if (busy) return;
  busy = true; $('createRoom').disabled = $('joinRoom').disabled = true;
  setLobbyMsg('Đang kết nối…');
  try { openRoom(await api(kind, kind === 'join' ? { code: $('joinCode').value.trim().toUpperCase() } : {})); }
  catch (e) { setLobbyMsg(e.message); }
  finally { busy = false; $('createRoom').disabled = $('joinRoom').disabled = false; }
}
function exitRoom(notify = true, to = 'menu') {
  const old = online;
  connected(false); requestGeneration++;
  if (stream) stream.close();
  stream = null; clearInterval(heartbeat);
  online = null; roomReady = false; mode = null; markerRole = null;
  try { sessionStorage.removeItem('twoPawsRoom'); } catch {}
  if (old && notify) api('leave', { code: old.code, token: old.token }).catch(() => {});
  index = 0; reset();
  showView(to);
}
async function command(action) {
  if (!online || !networkReady) return;
  try { await api(action, credential()); } catch (e) { setStatus(e.message); }
}

// =====================================================================
// Nối nút
// =====================================================================
$('mOnline').onclick = () => { setLobbyMsg(''); showView('lobby'); };
$('mSolo').onclick = () => startLocal('solo');
$('mLocal').onclick = () => startLocal('local');
$('mHowto').onclick = () => showView('howto');
$('howtoBack').onclick = () => showView('menu');
$('mFs').onclick = toggleFullscreen;
$('pFs').onclick = toggleFullscreen;

$('lobbyBack').onclick = () => { if (online) exitRoom(true, 'menu'); else showView('menu'); };
$('createRoom').onclick = () => enter('create');
$('joinRoom').onclick = () => enter('join');
$('joinCode').addEventListener('keydown', (e) => { if (e.key === 'Enter') enter('join'); });
$('leaveLobby').onclick = () => exitRoom(true, 'lobby');
$('copyRoom').onclick = async () => {
  try { await navigator.clipboard.writeText(online.code); setLobbyMsg('Đã copy mã phòng.'); }
  catch { setLobbyMsg('Mã phòng: ' + online.code); }
};
$('shareRoom').onclick = async () => {
  try { await navigator.share({ title: 'Two Paws', text: 'Vào phòng Two Paws cùng mình! Mã phòng: ' + online.code, url: location.origin }); } catch {}
};

$('btnMenu').onclick = openPause;
$('btnRestart').onclick = restartLevel;
$('btnNext').onclick = nextLevel;
$('swap').addEventListener('pointerdown', (e) => { e.preventDefault(); swapRole(); });
$('pResume').onclick = closePause;
$('pLeave').onclick = () => { if (mode === 'online') exitRoom(true, 'menu'); else { closePause(); mode = null; markerRole = null; index = 0; reset(); showView('menu'); } };

// =====================================================================
// Vòng lặp chính (giữ nhịp 120 Hz như v0.3.0)
// =====================================================================
let last = performance.now(), acc = 0;
function loop(t) {
  const dt = Math.min(.1, (t - last) / 1000);
  last = t;
  if (view === 'game') {
    acc += dt;
    const simulate = !paused && (mode === 'local' || mode === 'solo');   // online: server là nguồn sự thật
    while (acc >= 1 / 120) { if (simulate) step(1 / 120); updateMotion(1 / 120); acc -= 1 / 120; }
    draw();
    syncHud();
  } else acc = 0;
  requestAnimationFrame(loop);
}

// ---- khởi động ----
setTouchMode(coarsePointer());
index = 0; reset();
showView('menu');
try {
  const saved = JSON.parse(sessionStorage.getItem('twoPawsRoom'));
  if (saved) api('resume', saved).then(openRoom).catch(() => sessionStorage.removeItem('twoPawsRoom'));
} catch {}
requestAnimationFrame(loop);
