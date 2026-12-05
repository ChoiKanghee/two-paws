'use strict';
// Two Paws v0.4.1 — giao diện, điều khiển và kết nối. Engine và phần vẽ nằm trong game.js.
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
// Một phím game có thể do nhiều nguồn giữ cùng lúc (A và ←, hoặc phím + nút cảm ứng): chỉ thả khi nguồn cuối cùng thả.
const holders = new Map();   // phím game -> tập nguồn đang giữ (mã phím vật lý hoặc nút cảm ứng)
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
function up(k, src) {
  const set = holders.get(k);
  if (!set || !set.delete(src) || set.size) return;
  holders.delete(k);
  if (keys.delete(k)) sendInput();
}

function releaseButton(b) {
  if (b._k) { up(b._k, b); b._k = null; }
  b._ids.clear();
  b.classList.remove('held');
}
// Thả mọi thứ: phím, nút cảm ứng, bộ đệm nhảy. Dùng khi đổi nhân vật, mất focus, mở menu...
function releaseAll() {
  keys.clear(); pressed.clear(); kbHeld.clear(); holders.clear(); pendingJump = false;
  padButtons.forEach((b) => { b._k = null; b._ids.clear(); b.classList.remove('held'); });
  for (const p of [bear, tiger]) p.jumpBuffer = 0;
  sendInput();
}

addEventListener('keydown', (e) => {
  if (view !== 'game') return;
  if (!$('notice').hidden) { if (e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); $('nOk').click(); } return; }
  if (e.code === 'Escape') { e.preventDefault(); if (!e.repeat) (paused ? closePause : openPause)(); return; }
  if (paused) return;
  if (e.code === 'Tab' && mode === 'solo') { e.preventDefault(); if (!e.repeat) swapRole(); return; }
  if (!GAME_KEYS.has(e.code)) return;
  e.preventDefault();
  setTouchMode(false);
  if (e.repeat || kbHeld.has(e.code)) return;
  const k = mapKey(e.code);
  kbHeld.set(e.code, k);
  down(k, e.code);
});
addEventListener('keyup', (e) => {
  const k = kbHeld.get(e.code);
  if (k === undefined) return;
  kbHeld.delete(e.code);
  up(k, e.code);
});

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
  if (v === 'menu') { paintMenuProgress(); heroPose(); if (reduceMotion.matches) settleHero(); }
  if (v === 'lobby') renderLobby();
  if (v === 'game') { lastMsg = ''; applyLayout(); syncHud(true); fit(); requestAnimationFrame(fit); }
}

function applyLayout() {
  const role = activeRole();
  const bearOn = mode === 'local' || role === 'bear';
  const tigerOn = mode === 'local' || role === 'tiger';
  $('pad-bear').hidden = !bearOn;
  $('pad-tiger').hidden = !tigerOn;
  $('chip-bear').hidden = $('chip-tiger').hidden = mode === 'online';
  $('swapTo').textContent = '→ ' + (soloRole === 'bear' ? 'Hổ' : 'Gấu');
  $('controls').dataset.layout = mode === 'local' ? 'split' : 'center';
  $('swap').hidden = mode !== 'solo';
  const hint = {
    online: 'Di chuyển: A W D hoặc ← ↑ →. Bạn chỉ điều khiển nhân vật của mình.',
    local: '🐻 Gấu: A W D   ·   🐯 Hổ: ← ↑ →',
    solo: 'A W D hoặc ← ↑ →   ·   Tab: đổi nhân vật',
  }[mode] || '';
  $('keyhint').textContent = hint;
}

// Canvas luôn vừa khít khung còn lại, giữ tỉ lệ 960:470.
function fit() {
  const w = $('stagewrap'), cs = getComputedStyle(w);
  const W0 = w.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const H0 = w.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  if (!W0 || !H0) return;
  const s = Math.min(W0 / 960, H0 / 470), st = $('stage');
  st.style.width = Math.floor(960 * s) + 'px';
  st.style.height = Math.floor(470 * s) + 'px';
}
new ResizeObserver(fit).observe($('stagewrap'));
addEventListener('resize', fit);   // không thả phím ở đây: thanh địa chỉ trên di động đổi cỡ cũng gây resize
addEventListener('orientationchange', () => { releaseAll(); setTimeout(fit, 250); });

// ---- HUD ----
let hudKey = '', hudIndex = -1;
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
  if (hudIndex !== index) { hudIndex = index; lastMsg = ''; }
  const key = [view, mode, index, won, online?.role, soloRole, roomReady, netSeen, players.bear, players.tiger, players.tigerJoined].join('|');
  if (!force && key === hudKey) return;
  hudKey = key;
  if (won && view === 'game') saveProgress(index + 1);   // qua màn thì mở màn kế (mọi chế độ, trên thiết bị này)
  $('hudLevel').textContent = 'Màn ' + (index + 1) + '/' + levels.length;
  const badge = $('hudBadge');
  if (mode === 'online') { badge.textContent = 'Bạn: ' + ROLES[online.role].emoji + ' ' + ROLES[online.role].name; badge.className = 'badge ' + online.role; }
  else if (mode === 'solo') { badge.textContent = 'Đang chơi: ' + ROLES[soloRole].emoji + ' ' + ROLES[soloRole].name; badge.className = 'badge ' + soloRole; }
  else { badge.textContent = '🐻 + 🐯 · 2 người'; badge.className = 'badge'; }
  $('hudNet').hidden = mode !== 'online';
  if (mode === 'online') { paintPlayer('hudBearDot', null, 'bear'); paintPlayer('hudTigerDot', null, 'tiger'); }
  $('btnNext').hidden = !won;
  $('hud').classList.toggle('won', won);
  $('btnNext').textContent = index === levels.length - 1 ? 'Về Menu' : 'Đi tiếp thôi! →';
  const banner = $('netBanner');
  banner.hidden = !(mode === 'online' && !roomReady);
  if (!banner.hidden) {
    $('bannerTitle').textContent = players.tigerJoined ? 'Mất kết nối · chờ nối lại…' : 'Chờ người chơi thứ hai…';
    paintPlayer('bnBearDot', 'bnBear', 'bear'); paintPlayer('bnTigerDot', 'bnTiger', 'tiger');
  }
}
// Gợi ý của màn hiện 8 giây rồi ẩn để không che màn chơi; xem lại bất cứ lúc nào trong Tạm dừng. Thông báo (checkpoint...) hiện bình thường.
let lastMsg = '', hintTimer = 0;
setStatus = (msg) => {
  if (msg === lastMsg) return;
  lastMsg = msg;
  const el = $('statusMsg');
  el.textContent = msg;
  el.hidden = !msg;
  clearTimeout(hintTimer);
  if (msg && msg === L.hint) hintTimer = setTimeout(() => { el.hidden = true; }, 8000);
};

// ---- Pause / Menu / xác nhận chơi lại ----
function openPause() {
  if (view !== 'game' || paused) return;
  releaseAll();
  paused = true;
  $('pause').hidden = false;
  $('pauseNote').textContent = mode === 'online' ? 'Game online vẫn chạy khi bạn mở menu.' : '';
  $('pHint').textContent = L.hint;
  $('pLeave').textContent = mode === 'online' ? 'Rời phòng · về Menu' : 'Về Menu';
  $('pFs').hidden = !fsSupported;
}
function closePause() { paused = false; $('pause').hidden = true; $('confirm').hidden = true; }
function openConfirm() {
  if (view !== 'game') return;
  releaseAll();
  paused = true;
  $('pause').hidden = true;
  $('cNote').textContent = mode === 'online' ? 'Cả hai người sẽ bắt đầu lại màn này.' : 'Màn này sẽ bắt đầu lại từ đầu.';
  $('confirm').hidden = false;
}
function doRestart() {
  closePause();
  lastMsg = '';
  if (mode === 'online') command('reset');
  else { reset(); releaseAll(); }
}
function nextLevel() {
  if (index === levels.length - 1) { $('pLeave').onclick(); return; }   // màn cuối: về Menu (Online: rời phòng)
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
function startLocal(m, level = 0) {
  mode = m; online = null; soloRole = 'bear';
  markerRole = m === 'solo' ? 'bear' : null;
  index = Math.min(level, openLevel); reset(); releaseAll();
  showView('game');
}

// ---- Tiến trình: chỉ lưu trên thiết bị này (localStorage) màn cao nhất đã mở, tính từ 0. Không lưu vị trí giữa màn. ----
const PROGRESS_KEY = 'twoPawsProgress';
function loadProgress() {
  try { const n = JSON.parse(localStorage.getItem(PROGRESS_KEY)).openLevel; return Number.isInteger(n) && n >= 0 && n < levels.length ? n : 0; }
  catch { return 0; }
}
let openLevel = loadProgress();
function saveProgress(n) {
  n = Math.min(n, levels.length - 1);
  if (n <= openLevel) return;
  openLevel = n;
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify({ openLevel })); } catch {}
}
function clearProgress() {
  openLevel = 0;
  try { localStorage.removeItem(PROGRESS_KEY); } catch {}
  paintMenuProgress();
}
function paintMenuProgress() {
  const more = openLevel > 0 ? ' · đã mở ' + (openLevel + 1) + '/' + levels.length + ' màn' : '';
  $('soloSub').textContent = 'Tự điều khiển Gấu và Hổ' + more;
  $('localSub').textContent = 'Hai người · Một màn hình' + more;
}

// Chọn màn cho Solo/Local. Người chơi mới (chưa mở màn nào) vào thẳng màn 1.
let clearArmed = 0;
function openPicker(m) {
  if (openLevel === 0) { startLocal(m, 0); return; }
  $('pkTitle').textContent = (m === 'solo' ? 'Chơi một mình' : 'Chơi cùng thiết bị') + ' · Chọn màn';
  $('pkSub').textContent = 'Đã mở ' + (openLevel + 1) + '/' + levels.length + ' màn trên thiết bị này.';
  const list = $('pkList');
  list.replaceChildren();
  levels.forEach((lv, i) => {
    const b = document.createElement('button');
    b.className = 'btn level' + (i === openLevel ? ' primary' : '');
    b.textContent = (i > openLevel ? '🔒 ' : '') + (i + 1) + ' · ' + lv.name;
    b.disabled = i > openLevel;
    b.onclick = () => { closePicker(); startLocal(m, i); };
    list.appendChild(b);
  });
  $('pkClear').textContent = 'Xóa tiến trình';
  clearArmed = 0;
  $('picker').hidden = false;
  list.querySelector('.primary')?.focus();
}
function closePicker() { $('picker').hidden = true; clearArmed = 0; }
$('pkCancel').onclick = closePicker;
$('pkClear').onclick = () => {   // xóa là không hoàn lại được: bấm hai lần
  if (Date.now() > clearArmed) { clearArmed = Date.now() + 3000; $('pkClear').textContent = 'Chắc chắn xóa?'; setTimeout(() => { if (Date.now() >= clearArmed && !$('picker').hidden) $('pkClear').textContent = 'Xóa tiến trình'; }, 3100); return; }
  clearProgress(); closePicker();
};
addEventListener('keydown', (e) => { if (e.code === 'Escape' && !$('picker').hidden) { e.preventDefault(); closePicker(); } });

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
  cpHit = s.cpHit || cpList().map(() => !!checkpoint);
}
function connected(flag) {
  if (networkReady !== flag) {
    networkReady = flag; keys.clear(); pressed.clear(); pendingJump = false; previousInput = '';
    if (flag) sendInput(true);
  }
}
function setLobbyMsg(t) { $('lobbyMsg').textContent = t || ''; }

let avatarCode = '';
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
      if (online && e.message.includes('không tồn tại')) roomClosed();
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
// Phòng không còn nữa (người kia đã đóng phòng, phòng hết hạn hoặc máy chủ khởi động lại): báo bằng hộp thoại, bấm OK về Menu.
function roomClosed() {
  if (!$('notice').hidden) return;
  const tiger = online?.role === 'tiger';
  releaseAll();
  paused = true;   // khóa input, màn chơi đứng yên phía sau hộp thoại
  $('pause').hidden = $('confirm').hidden = true;
  $('nTitle').textContent = 'Phòng đã đóng';
  $('nText').textContent = tiger
    ? 'Gấu đã rời phòng (hoặc phòng không còn tồn tại). Bạn sẽ quay về Menu.'
    : 'Phòng không còn tồn tại. Bạn sẽ quay về Menu.';
  $('notice').hidden = false;
  $('nOk').focus();
}
$('nOk').onclick = () => { $('notice').hidden = true; exitRoom(false, 'menu'); };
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
$('mSolo').onclick = () => openPicker('solo');
$('mLocal').onclick = () => openPicker('local');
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
$('btnRestart').onclick = openConfirm;
$('pRestart').onclick = openConfirm;
$('cRestart').onclick = doRestart;
$('cCancel').onclick = closePause;
$('howtoOk').onclick = () => showView('menu');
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
  } else if (view === 'menu' && !reduceMotion.matches) {   // nhân vật ở Menu thở/nảy nhẹ; tắt khi người dùng chọn giảm chuyển động
    acc += dt;
    while (acc >= 1 / 120) { updateMotion(1 / 120); acc -= 1 / 120; }
    drawHero(heroCtx, 640, 400);
  } else acc = 0;
  requestAnimationFrame(loop);
}

// ---- Menu: cảnh nền và nhân vật của game ----
const heroCtx = $('heroCanvas').getContext('2d');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
function settleHero() { for (let i = 0; i < 120; i++) updateMotion(1 / 120); drawHero(heroCtx, 640, 400); }

// ---- khởi động ----
setTouchMode(coarsePointer());
index = 0; reset();
showView('menu');
try {
  const saved = JSON.parse(sessionStorage.getItem('twoPawsRoom'));
  if (saved) api('resume', saved).then(openRoom).catch(() => sessionStorage.removeItem('twoPawsRoom'));
} catch {}
requestAnimationFrame(loop);
