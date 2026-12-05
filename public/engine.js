'use strict';
// Two Paws — engine: vật lý và luật chơi. Đây là MỘT nguồn duy nhất, chạy ở hai nơi:
//   · server: game-core.js nạp nguyên file này (Online, server là nguồn sự thật);
//   · client: <script src="engine.js"> (Chơi cùng thiết bị / Chơi một mình, và để vẽ).
// Không chạm DOM, không vẽ. Phần vẽ và animation Mochi nằm trong game.js. Dữ liệu màn nằm trong levels.js (biến `levels`).
// Các biến/hàm ở mức cao nhất dưới đây được game.js và app.js dùng trực tiếp (cùng phạm vi script).

const W = 960, H = 470, ground = 400;
const keys = new Set(), pressed = new Set();
const COYOTE = .12, JUMP_BUFFER = .15;
const bear = { w: 62, h: 88, speed: 185, jump: 420 }, tiger = { w: 40, h: 48, speed: 240, jump: 540 };
// Phím điều khiển của từng nhân vật: trái, phải, nhảy, kỹ năng.
const CONTROLS = { bear: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], tiger: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] };
// Kỹ năng (số đề xuất để playtest; xem tests/skills.test.js, nơi đo tầm nhảy/dash thực tế của engine).
const SLAM_V = 900;                 // Gấu: tốc độ lao xuống khi Ground Slam
const DJ_K = .92;                   // Hổ: cú nhảy thứ hai bằng 92% cú nhảy đầu
const DASH_V = 560, DASH_T = .18, DASH_CD = 1;   // Hổ: tốc độ, thời gian (≈100 px) và hồi chiêu của Dash
const LAUNCH_K = 1.3;               // Slam làm Hổ nảy lên (chỉ màn có `launch`)
const BRIDGE_WARN = .3;             // cầu giữ nút: nhấp nháy 0,3 giây trước khi mất

let index = 0, L, boxObj, leverOn = false, plateOn = false, riding = false, won = false, detach = 0, checkpoint = false, cpHit = [], deathCount = 0, notice = '', noticeTime = 0;
let lvOn = [], padOn = [], swOn = [], crkOn = [], br = [], slamAt = null, cpSnap = null;

// ---- tiện ích dữ liệu màn ----
function skill(n) { return !!(L.skills && L.skills.includes(n)); }   // màn nào mở kỹ năng nào: 'slam' | 'dj' | 'dash'
function cpList() { return [].concat(L.cp); }   // L.cp là một số hoặc mảng số (x của từng checkpoint)
function hitCount() { let n = 0; while (n < cpHit.length && cpHit[n]) n++; return n; }
function respawnIdx() { let k = -1; cpHit.forEach((h, i) => { if (h) k = i; }); return k; }   // checkpoint đã mở xa nhất
function respawnX() { const k = respawnIdx(); return k < 0 ? -Infinity : cpList()[k]; }
// Camera theo đoạn: L.cams[k] là mép trái của khung nhìn sau khi mở k checkpoint. Nhân vật không ra khỏi khung (không bị bỏ lại, không lọt ra ngoài).
function viewWin() { if (!L.cams) return [0, W]; const x = L.cams[Math.min(hitCount(), L.cams.length - 1)]; return [x, x + W]; }
function goalX() { return L.goal || 830; }
function spikesList() { return [].concat(L.spikes || []); }
function watersList() { return [].concat(L.water || []); }

// ---- tín hiệu: các cơ cấu dùng biểu thức như 'p0|p1', '!s0', 'l0&p2' ----
function sig(n) {
  const i = +n.slice(1);
  switch (n[0]) {
    case 'l': return n === 'lever' ? leverOn : !!lvOn[i];      // lever (cũ) · l0, l1… cần gạt
    case 'p': return n === 'plate' ? plateOn : !!padOn[i];     // plate (cũ) · p0, p1… nút giữ
    case 's': return !!swOn[i];                                // s0… công tắc dậm (đã bật)
    case 'c': return !!crkOn[i];                               // c0… sàn nứt (đã vỡ)
  }
  return false;
}
function cond(e) { return e.split('|').some((a) => a.split('&').every((t) => (t[0] === '!' ? !sig(t.slice(1)) : sig(t)))); }

// ---- trạng thái ban đầu ----
function spawn(p, atCheckpoint = false) {
  const k = respawnIdx(), sp = L.spawns && L.spawns[k];
  let x;
  if (atCheckpoint && k >= 0) x = sp ? sp[p === bear ? 0 : 1] : respawnX() + (p === bear ? -35 : 10);
  else x = L.start ? L.start[p === bear ? 0 : 1] : (p === bear ? 130 : 50);
  Object.assign(p, { x, y: ground - p.h, vy: 0, grounded: true, face: 1, dead: 0, coyote: COYOTE, jumpBuffer: 0, aj: 0, ad: 0, dash: 0, dcd: 0, dvy: 0, slam: false });
}
function clearMotion() { if (typeof resetMotion === 'function') resetMotion(); }   // game.js (client) định nghĩa; server không có
function reset() {
  L = levels[index]; boxObj = L.box ? { ...L.box } : null;
  leverOn = plateOn = riding = won = checkpoint = false; cpHit = cpList().map(() => false);
  lvOn = (L.levers || []).map(() => false); padOn = (L.pads || []).map(() => false); swOn = (L.slamPads || []).map(() => false);
  crkOn = (L.cracks || []).map(() => false); br = (L.bridges || []).map(() => ({ on: false, warn: 0 }));
  slamAt = null; cpSnap = null; detach = 0; deathCount = 0; notice = ''; noticeTime = 0;
  spawn(bear); spawn(tiger); clearMotion(); keys.clear(); pressed.clear();
}
function setLevel(i) { index = i; reset(); }
function next() { if (!won) return; index = (index + 1) % levels.length; reset(); }
// Retry Checkpoint: đưa cả hai về checkpoint đã mở xa nhất và trả các cơ cấu về đúng lúc mở checkpoint đó (cứu hộp kẹt, cầu mất...).
// Chưa mở checkpoint nào thì giống chơi lại màn. Không đổi số lần hồi sinh.
function retry() {
  if (won) return;
  if (!checkpoint || !cpSnap) { reset(); return; }
  const s = cpSnap;
  boxObj = s.boxObj ? { ...s.boxObj } : null; leverOn = s.leverOn; plateOn = s.plateOn;
  lvOn = [...s.lvOn]; swOn = [...s.swOn]; crkOn = [...s.crkOn];
  padOn = padOn.map(() => false); br = br.map(() => ({ on: false, warn: 0 }));
  riding = false; detach = 0; slamAt = null;
  spawn(bear, true); spawn(tiger, true); clearMotion(); keys.clear(); pressed.clear();
  notice = 'Đã về checkpoint gần nhất'; noticeTime = 1.5;
}

// ---- va chạm ----
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function dir(l, r) { return Number(keys.has(r)) - Number(keys.has(l)); }
function unlocked() { return (!L.lever || leverOn) && (!L.plate || plateOn); }   // điều kiện cũ của màn 1, 3, 4, 5
function solids() {
  const a = [];
  if (L.gate && !unlocked()) a.push({ x: L.gate, y: 0, w: 23, h: ground });
  if (L.tunnel && !leverOn) a.push(L.tunnel);
  for (const q of L.walls || []) if (!q.on || cond(q.on)) a.push(q);   // tường/cửa: đặc khi biểu thức `on` đúng (không có `on` = luôn đặc)
  return a;
}
function floors() {
  if (L.floors) return L.floors.map((f) => ({ x: f.x, y: ground, w: f.w, h: 70 }));   // nền có vực giữa các đoạn
  return L.pit && !leverOn ? [{ x: 0, y: ground, w: L.pit.x, h: 70 }, { x: L.pit.x + L.pit.w, y: ground, w: W - L.pit.x - L.pit.w, h: 70 }] : [{ x: 0, y: ground, w: W, h: 70 }];
}
function liveCracks() { return (L.cracks || []).filter((c, i) => !crkOn[i]); }
function liveBridges() { return (L.bridges || []).filter((q, i) => br[i] && br[i].on); }   // đáp lên từ trên, không chặn ngang (như bục)
function moveX(p, dx) {
  if (!dx) return;
  const [lo, hi] = viewWin();
  p.x = Math.max(lo + 12, Math.min(hi - p.w - 12, p.x + dx));
  for (const a of solids()) if (overlap(p, a)) p.x = dx > 0 ? a.x - p.w : a.x + a.w;
  if (boxObj && overlap(p, boxObj)) {
    if (p === bear && p.grounded) {
      let target = dx > 0 ? p.x + p.w : p.x - boxObj.w;
      target = Math.max(lo + 12, Math.min(hi - boxObj.w - 12, target));
      const old = boxObj.x; boxObj.x = target;
      if (solids().some((a) => overlap(boxObj, a))) boxObj.x = old;
    }
    if (overlap(p, boxObj)) p.x = dx > 0 ? boxObj.x - p.w : boxObj.x + boxObj.w;
  }
}

// ---- một nhân vật trong một tick: di chuyển, nhảy, kỹ năng, trọng lực, đáp ----
function physics(p, dt, l, r, j, s) {
  const isT = p === tiger;
  let d = dir(l, r);
  if (p.slam) d = 0; else if (p.dash > 0) d = p.face;
  if (d) p.face = d;
  if (p.grounded) { p.coyote = COYOTE; p.aj = 0; p.ad = 0; } else p.coyote = Math.max(0, p.coyote - dt);
  if (pressed.has(j)) p.jumpBuffer = JUMP_BUFFER; else p.jumpBuffer = Math.max(0, p.jumpBuffer - dt);
  p.dcd = Math.max(0, p.dcd - dt);
  if (p.jumpBuffer > 0 && p.coyote > 0) { p.vy = -p.jump; p.grounded = false; p.coyote = 0; p.jumpBuffer = 0; }
  else if (isT && skill('dj') && pressed.has(j) && !p.grounded && p.coyote <= 0 && p.aj < 1 && p.dash <= 0) {   // Double Jump: một lần mỗi lần ở trên không; nhấn giữ không tự nhảy lần hai
    p.vy = -p.jump * DJ_K; p.aj = 1; p.jumpBuffer = 0;
  }
  if (isT && skill('dash') && pressed.has(s) && p.dcd <= 0 && p.dash <= 0 && (p.grounded || !p.ad)) {   // Dash: trên đất hoặc trên không; một lần mỗi lần ở trên không
    p.dash = DASH_T; p.dcd = DASH_CD; p.dvy = p.grounded ? 0 : p.vy; if (!p.grounded) p.ad = 1;   // lơ lửng 0,18 giây rồi tiếp tục đúng vận tốc cũ: tầm Dash cố định, không phụ thuộc lúc bấm
    const dd = dir(l, r); if (dd) p.face = dd;
    d = p.face;
  }
  if (!isT && skill('slam') && pressed.has(s) && !p.grounded && !p.slam) { p.slam = true; d = 0; }   // Ground Slam: chỉ khi đang ở trên không
  const dashing = p.dash > 0;
  moveX(p, d * (dashing ? DASH_V : p.speed) * dt);
  const oldY = p.y, oldBottom = p.y + p.h;
  if (dashing) { p.vy = 0; p.dash = Math.max(0, p.dash - dt); if (p.dash === 0) p.vy = p.dvy; } else p.vy += 1050 * dt;
  if (p.slam) p.vy = Math.max(p.vy, SLAM_V);
  p.y += p.vy * dt; p.grounded = false;
  const a = [...floors(), ...(L.plat || []), ...liveCracks(), ...liveBridges(), ...solids(), ...(boxObj ? [boxObj] : [])];
  if (p.vy >= 0) {
    const land = a.filter((q) => oldBottom <= q.y + .15 && p.y + p.h >= q.y && p.x + p.w > q.x && p.x < q.x + q.w).sort((u, v) => u.y - v.y)[0];
    if (land) { p.y = land.y - p.h; p.vy = 0; p.grounded = true; if (p.slam) slamImpact(p); }
  } else {
    for (const q of [...solids(), ...(boxObj ? [boxObj] : [])]) if (oldY >= q.y + q.h - .1 && p.y < q.y + q.h && p.x + p.w > q.x && p.x < q.x + q.w) { p.y = q.y + q.h; p.vy = 0; break; }
  }
}
// Gấu tiếp đất sau cú Slam: chỉ phá/bật đúng đối tượng hợp lệ (sàn nứt, công tắc dậm); màn có `launch` thì Hổ đứng gần được nảy lên.
function slamImpact(p) {
  p.slam = false;
  const fy = p.y + p.h, cx = p.x + p.w / 2;
  slamAt = { x: cx, y: fy, t: .5 };
  (L.cracks || []).forEach((c, i) => { if (!crkOn[i] && Math.abs(c.y - fy) < 1.5 && p.x + p.w > c.x && p.x < c.x + c.w) { crkOn[i] = true; notice = 'Sàn nứt vỡ rồi!'; noticeTime = 1.5; } });
  (L.slamPads || []).forEach((q, i) => { if (!swOn[i] && Math.abs((q.y === undefined ? ground : q.y) - fy) < 1.5 && cx >= q.x && cx <= q.x + q.w) { swOn[i] = true; notice = 'Công tắc dậm đã bật!'; noticeTime = 1.5; } });
  if (L.launch && !tiger.dead && !riding && tiger.grounded && Math.abs(tiger.y + tiger.h - fy) < 3 && Math.abs(tiger.x + tiger.w / 2 - cx) < 130) {
    tiger.vy = -tiger.jump * LAUNCH_K; tiger.grounded = false; tiger.coyote = 0; tiger.jumpBuffer = 0; tiger.aj = 0;
  }
}
function kill(p, reason) {
  if (p.dead) return;
  const victims = p === bear && riding ? [bear, tiger] : [p];
  if (riding && (p === bear || p === tiger)) { riding = false; detach = .3; }
  for (const q of victims) { q.dead = 1; q.vy = 0; q.grounded = false; q.coyote = 0; q.jumpBuffer = 0; q.slam = false; q.dash = 0; q.dvy = 0; q.aj = 0; q.ad = 0; deathCount++; }
  notice = reason + ' · Hồi sinh sau 1 giây'; noticeTime = 1.5;
}
function inZone(p, x, w) { return !p.dead && p.x + p.w / 2 >= x && p.x + p.w / 2 <= x + w; }
function puzzleState() { return { boxObj: boxObj ? { ...boxObj } : null, leverOn, plateOn, lvOn: [...lvOn], swOn: [...swOn], crkOn: [...crkOn] }; }

// ---- một tick của cả màn ----
function step(dt) {
  if (won) { pressed.clear(); return; }
  detach = Math.max(0, detach - dt); noticeTime = Math.max(0, noticeTime - dt);
  if (slamAt) { slamAt.t -= dt; if (slamAt.t <= 0) slamAt = null; }
  for (const p of [bear, tiger]) if (p.dead) {
    p.dead = Math.max(0, p.dead - dt);
    if (p.dead <= .00001) { spawn(p, checkpoint); if (p.motion) { p.motion.x = p.x; p.motion.impact = .12; } }
  }
  const oldBearY = bear.y, oldTigerBottom = tiger.y + tiger.h;
  if (!bear.dead) physics(bear, dt, 'KeyA', 'KeyD', 'KeyW', 'KeyS');
  if (!tiger.dead) {
    if (riding) {
      tiger.x = bear.x + (bear.w - tiger.w) / 2; tiger.y = bear.y - tiger.h; tiger.vy = 0; tiger.face = bear.face; tiger.grounded = bear.grounded; tiger.coyote = 0; tiger.jumpBuffer = 0;
      tiger.aj = 0; tiger.ad = 0; tiger.dcd = Math.max(0, tiger.dcd - dt);
      if (pressed.has('ArrowUp')) {   // nhảy ra khỏi đầu Gấu (là cú nhảy đầu tiên; vẫn còn một cú nhảy kép)
        riding = false; detach = .23; tiger.vy = -tiger.jump; tiger.grounded = false; tiger.coyote = 0; tiger.jumpBuffer = 0; pressed.delete('ArrowUp');
        physics(tiger, dt, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      } else if (skill('dash') && pressed.has('ArrowDown') && tiger.dcd <= 0) {   // Dash khỏi đầu Gấu
        riding = false; detach = .23; tiger.grounded = false; tiger.coyote = 0; tiger.jumpBuffer = 0;
        physics(tiger, dt, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      }
    } else {
      physics(tiger, dt, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      if (!bear.dead && !detach && tiger.vy >= 0 && oldTigerBottom <= oldBearY + 4 && tiger.y + tiger.h >= bear.y && tiger.x + tiger.w > bear.x + 7 && tiger.x < bear.x + bear.w - 7) {
        riding = true; tiger.x = bear.x + (bear.w - tiger.w) / 2; tiger.y = bear.y - tiger.h; tiger.vy = 0; tiger.grounded = bear.grounded; tiger.coyote = 0; tiger.jumpBuffer = 0;
        tiger.aj = 0; tiger.ad = 0; tiger.dash = 0; tiger.dvy = 0;   // đáp thành công lên đầu Gấu: đặt lại cú nhảy kép và dash trên không
      }
    }
  }
  // nguy hiểm
  for (const p of [bear, tiger]) {
    if (p.dead) continue;
    if (p.y > H + 20) kill(p, 'Rơi xuống vực!');
    else if (spikesList().some((sp) => p.y + p.h > ground - 12 && p.x + p.w > sp.x + 10 && p.x < sp.x + sp.w - 10)) kill(p, 'Chạm gai!');
    else if (p === tiger && !riding && watersList().some((q) => p.y + p.h > ground - 18 && p.x + p.w > q.x + 5 && p.x < q.x + q.w - 5)) kill(p, 'Hổ rơi xuống nước!');
  }
  // cần gạt (chỉ Hổ, đứng trên đất, không đang được cõng) và nút
  if (L.lever && !tiger.dead && !riding && tiger.grounded && overlap(tiger, L.lever)) leverOn = true;
  (L.levers || []).forEach((q, i) => { if (!lvOn[i] && !tiger.dead && !riding && tiger.grounded && overlap(tiger, q)) { lvOn[i] = true; notice = 'Cần gạt đã mở!'; noticeTime = 1.2; } });
  if (L.plate) {
    const q = L.plate;
    if (q.kind === 'box' && boxObj && boxObj.x + boxObj.w / 2 >= q.x && boxObj.x + boxObj.w / 2 <= q.x + q.w) plateOn = true;
    if (q.kind === 'both' && inZone(bear, q.x, q.w) && inZone(tiger, q.x, q.w) && bear.grounded && tiger.grounded) plateOn = true;
  }
  // nút giữ: chỉ bật khi có nhân vật đứng trên (không latch); who: 'bear' | 'tiger' | 'any'
  (L.pads || []).forEach((q, i) => {
    const y = q.y === undefined ? ground : q.y, on = (p) => !p.dead && p.grounded && Math.abs(p.y + p.h - y) < 2 && p.x + p.w / 2 >= q.x && p.x + p.w / 2 <= q.x + q.w;
    padOn[i] = q.who === 'bear' ? on(bear) : q.who === 'tiger' ? on(tiger) : (on(bear) || on(tiger));
  });
  // cầu giữ nút: hiện khi biểu thức `show` đúng; mất nút thì nhấp nháy BRIDGE_WARN giây rồi mất collision
  (L.bridges || []).forEach((q, i) => {
    const b = br[i], show = cond(q.show);
    if (show) { b.on = true; b.warn = 0; }
    else if (b.on) { if (b.warn === 0) b.warn = BRIDGE_WARN; else { b.warn -= dt; if (b.warn <= 0) { b.on = false; b.warn = 0; } } }
  });
  // checkpoint: cả hai cùng trong vùng cờ, Gấu đứng trên đất
  cpList().forEach((cx, i) => {
    if (!cpHit[i] && inZone(bear, cx - 48, 96) && inZone(tiger, cx - 48, 96) && bear.grounded && tiger.grounded && Math.abs(bear.y + bear.h - ground) < 2) {
      cpHit[i] = true; checkpoint = true; cpSnap = puzzleState();
      const n = cpHit.length, k = cpHit.filter(Boolean).length;
      notice = n > 1 ? 'Checkpoint ' + k + '/' + n + ' đã kích hoạt!' : 'Checkpoint chung đã kích hoạt!'; noticeTime = 2;
    }
  });
  // đích: lửa trại, cả hai đứng trong vùng đích và đã mở hết checkpoint
  const G = goalX();
  if (unlocked() && inZone(bear, G, 120) && inZone(tiger, G, 120) && bear.grounded && tiger.grounded && Math.abs(bear.y + bear.h - ground) < 2) {
    if (cpHit.every(Boolean)) won = true;
    else { notice = 'Chưa mở hết checkpoint (' + cpHit.filter(Boolean).length + '/' + cpHit.length + ')!'; noticeTime = 1.5; }
  }
  pressed.clear();
}

// ---- vào/ra ----
function input(role, held, jump, skillKey) {
  const b = CONTROLS[role];
  for (let i = 0; i < 3; i++) { if (held[i]) keys.add(b[i]); else keys.delete(b[i]); }
  if (jump) pressed.add(b[2]);
  if (skillKey) pressed.add(b[3]);
}
function release(role) {
  input(role, [false, false, false], false, false);
  pressed.delete(CONTROLS[role][2]); pressed.delete(CONTROLS[role][3]);
  (role === 'bear' ? bear : tiger).jumpBuffer = 0;
}
function playerState(p) { return { x: p.x, y: p.y, vy: p.vy, face: p.face, grounded: p.grounded, dead: p.dead, aj: p.aj, ad: p.ad, dash: p.dash, dcd: p.dcd, slam: p.slam }; }
function snapshot() {
  return {
    index, bear: playerState(bear), tiger: playerState(tiger), boxObj, leverOn, plateOn, riding, won, checkpoint, cpHit: [...cpHit], deathCount, notice, noticeTime,
    lv: [...lvOn], pad: [...padOn], sw: [...swOn], crk: [...crkOn], br: br.map((b) => ({ on: b.on, warn: b.warn })), slamAt: slamAt ? { ...slamAt } : null,
  };
}
// Client Online: dựng lại trạng thái từ snapshot của server (không chạy mô phỏng).
function loadState(s) {
  if (index !== s.index) { index = s.index; L = levels[index]; }
  Object.assign(bear, s.bear); Object.assign(tiger, s.tiger);
  ({ boxObj, leverOn, plateOn, riding, won, checkpoint, deathCount, notice, noticeTime } = s);
  cpHit = s.cpHit || cpList().map(() => !!checkpoint);
  lvOn = s.lv || []; padOn = s.pad || []; swOn = s.sw || []; crkOn = s.crk || []; br = s.br || []; slamAt = s.slamAt || null;
}
