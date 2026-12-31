'use strict';
// Kuma & Tora — engine: vật lý và luật chơi. Đây là MỘT nguồn duy nhất, chạy ở hai nơi:
//   · server: game-core.js nạp nguyên file này (Online, server là nguồn sự thật);
//   · client: <script src="engine.js"> (Chơi cùng thiết bị / Chơi một mình, và để vẽ).
// Không chạm DOM, không vẽ. Phần vẽ và animation Mochi nằm trong game.js. Dữ liệu màn nằm trong levels.js (biến `levels`).
// Các biến/hàm ở mức cao nhất dưới đây được game.js và app.js dùng trực tiếp (cùng phạm vi script).

const W = 960, H = 470, ground = 400;
const keys = new Set(), pressed = new Set();
const COYOTE = .12, JUMP_BUFFER = .15;
const bear = { w: 62, h: 88, speed: 185, jump: 420, vx: 0 }, tiger = { w: 40, h: 48, speed: 240, jump: 540, vx: 0 };
// Phím điều khiển của từng nhân vật: trái, phải, nhảy, kỹ năng.
const CONTROLS = { bear: ['KeyA', 'KeyD', 'KeyW', 'KeyS'], tiger: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] };
// Kỹ năng (số đề xuất để playtest; xem tests/skills.test.js, nơi đo tầm nhảy/dash thực tế của engine).
const SLAM_V = 900;                 // Gấu: tốc độ lao xuống khi Ground Slam
const DJ_K = .92;                   // Hổ: cú nhảy thứ hai bằng 92% cú nhảy đầu
const DASH_V = 560, DASH_T = .18, DASH_CD = 1;   // Hổ: tốc độ, thời gian (≈100 px) và hồi chiêu của Dash
const LAUNCH_K = 1.3;               // Slam làm Hổ nảy lên (chỉ màn có `launch`)
const BRIDGE_WARN = .3;             // cầu giữ nút: nhấp nháy 0,3 giây trước khi mất

let index = 0, L, boxObj, leverOn = false, plateOn = false, riding = false, won = false, detach = 0, checkpoint = false, cpHit = [], deathCount = 0, notice = '', noticeTime = 0;
let lvOn = [], padOn = [], swOn = [], crkOn = [], br = [], slamAt = null, cpSnap = null, pz = [], mn = null, soloRun = false, frozen = false;
let psHit = [], xb = [];   // World 2 v2: psHit = cửa chuyển khu đã qua (L.pass, không lưu), xb = các hộp thêm (L.boxes). Màn cũ: luôn rỗng, snapshot không có khóa nào mới.
let ledger = newLedger();   // sổ điểm của lượt chơi (Gameplay v2): KHÔNG nằm trong cpSnap → Retry/hồi sinh/reconnect giữ nguyên, không nhân đôi

// ---- tiện ích dữ liệu màn ----
function skill(n) { return !!(L.skills && L.skills.includes(n)); }   // màn nào mở kỹ năng nào: 'slam' | 'dj' | 'dash'
function cpList() { return [].concat(L.cp); }   // L.cp là một số hoặc mảng số (x của từng checkpoint)
function hitCount() { let n = 0; while (n < cpHit.length && cpHit[n]) n++; return n; }
function respawnIdx() { let k = -1; cpHit.forEach((h, i) => { if (h) k = i; }); return k; }   // checkpoint đã mở xa nhất
function respawnX() { const k = respawnIdx(); return k < 0 ? -Infinity : cpList()[k]; }
// Camera theo đoạn: L.cams[k] là mép trái của khung nhìn sau khi mở k checkpoint. Nhân vật không ra khỏi khung (không bị bỏ lại, không lọt ra ngoài).
function viewWin() { if (miniOn()) { const x = miniCfg().arena; return [x, x + W]; } if (!L.cams) return [0, W]; const x = L.cams[Math.min(stage(), L.cams.length - 1)]; return [x, x + W]; }
// ---- Khu (World 2 v2): màn dài có thể có cửa chuyển khu `L.pass = [x, …]` KHÔNG lưu (khác checkpoint). Checkpoint và cửa chuyển khu xếp theo x thành
// một dãy "trạm"; stage() = số trạm liên tiếp đã qua → chọn khung nhìn L.cams[stage] và gợi ý L.hints[stage]. Màn không có `pass`: stage() = hitCount() như cũ.
// Qua cửa chuyển khu: cả hai cùng đứng trong vùng ±48, trên đất (như checkpoint nhưng không lưu, không đổi Retry). Hồi sinh sau khi chết: ở trạm xa nhất đã qua
// (L.passSpawns[i] cho cửa chuyển khu) để không bị đặt ra ngoài khung nhìn. Retry Checkpoint vẫn về checkpoint đã lưu (cửa chuyển khu về đúng trạng thái lúc lưu).
let stopsL = null, stopsA = [];
function stops() {
  if (stopsL !== L) { stopsL = L; stopsA = [...cpList().map((x, k) => ({ x, cp: k, ps: -1 })), ...(L.pass || []).map((x, k) => ({ x, cp: -1, ps: k }))].sort((a, b) => a.x - b.x); }
  return stopsA;
}
function stopHit(s) { return s.cp >= 0 ? !!cpHit[s.cp] : !!psHit[s.ps]; }
function stage() { if (!L.pass) return hitCount(); const a = stops(); let n = 0; while (n < a.length && stopHit(a[n])) n++; return n; }
function stopSpawn() {   // chỗ hồi sinh ở trạm xa nhất đã qua (null: đầu màn)
  if (!L.pass) { const k = respawnIdx(); if (k < 0) return null; return (L.spawns && L.spawns[k]) || [respawnX() - 35, respawnX() + 10]; }
  const n = stage(); if (!n) return null;
  const s = stops()[n - 1];
  return (s.cp >= 0 ? L.spawns && L.spawns[s.cp] : L.passSpawns && L.passSpawns[s.ps]) || [s.x - 35, s.x + 10];
}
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
    case 'o': return !!(obs[i] && obs[i].out);                 // o0… tín hiệu ra của obstacle thứ i (xem docs/OBSTACLES.md)
    case 'z': return !!(pz[i] && pz[i].ok);                         // z0… puzzle thứ i đã giải (latch)
    case 'g': return !!(L.items && L.items[i] && ledger.got[L.items[i].id]);   // g0… vật phẩm thứ i đã được nhặt (mảnh ghép mở đường bí mật; giữ qua Retry)
  }
  return false;
}
function cond(e) { return e.split('|').some((a) => a.split('&').every((t) => (t[0] === '!' ? !sig(t.slice(1)) : sig(t)))); }

// ---- trạng thái ban đầu ----
function spawn(p, atCheckpoint = false) {
  const sp = atCheckpoint ? stopSpawn() : null;
  let x;
  if (sp) x = sp[p === bear ? 0 : 1];
  else x = L.start ? L.start[p === bear ? 0 : 1] : (p === bear ? 130 : 50);
  Object.assign(p, { x, y: ground - p.h, vx: 0, vy: 0, grounded: true, face: 1, dead: 0, coyote: COYOTE, jumpBuffer: 0, aj: 0, ad: 0, dash: 0, dcd: 0, dvy: 0, slam: false, on: -1 });
  if (L.terrain) { const g = trSup(p.x, p.w); if (g && g.y < ground) p.y = g.y - p.h; }   // đồi chiếm chỗ xuất phát: đứng trên mặt đồi, không lọt vào trong
}
function clearMotion() { if (typeof resetMotion === 'function') resetMotion(); }   // game.js (client) định nghĩa; server không có
function reset(keepRun) {
  L = levels[index]; if (!keepRun) newRun(); boxObj = L.box ? { ...L.box } : null; xb = (L.boxes || []).map(boxHome);
  leverOn = plateOn = riding = won = checkpoint = false; cpHit = cpList().map(() => false); psHit = (L.pass || []).map(() => false);
  lvOn = (L.levers || []).map(() => false); padOn = (L.pads || []).map(() => false); swOn = (L.slamPads || []).map(() => false);
  crkOn = (L.cracks || []).map(() => false); br = (L.bridges || []).map(() => ({ on: false, warn: 0 }));
  slamAt = null; cpSnap = null; detach = 0; deathCount = 0; notice = ''; noticeTime = 0;
  ledger = newLedger();   // chơi lại cả màn / sang màn mới = lượt mới: xóa điểm, vật phẩm hiện lại
  obs = obCfg().map((c) => obType(c).init(c)); pz = pzInit(); mn = miniInit(); frozen = false;
  spawn(bear); spawn(tiger); clearMotion(); keys.clear(); pressed.clear();
}
function setLevel(i) { index = i; reset(); }
// Sang màn kế. Obstacle Lab / Terrain Lab (group 'lab' / 'tlab', nội bộ) không nằm trong chuỗi chơi: từ Tutorial/Adventure không đi tiếp vào Lab mà quay về màn 0.
function next() { if (!won) return; let n = (index + 1) % levels.length; if (/lab$/.test(levels[n].group) && L.group !== levels[n].group) n = /lab$/.test(L.group) ? n : 0; index = n; reset(); }
// Retry Checkpoint: đưa cả hai về checkpoint đã mở xa nhất và trả các cơ cấu về đúng lúc mở checkpoint đó (cứu hộp kẹt, cầu mất...).
// Chưa mở checkpoint nào thì về đầu màn như chơi lại, nhưng GIỮ sổ điểm (vật phẩm đã nhặt không hiện lại). Không đổi số lần hồi sinh.
function retry() {
  if (won) return;
  if (!checkpoint || !cpSnap) { const keep = ledger; reset(true); ledger = keep; return; }   // về đầu màn nhưng vẫn là lượt cũ: giữ sổ điểm (chỉ Chơi lại màn mới xóa)
  const s = cpSnap;
  boxObj = s.boxObj ? { ...s.boxObj } : null; leverOn = s.leverOn; plateOn = s.plateOn;
  if (L.boxes) xb = s.xb.map((b) => ({ ...b })); if (L.pass) psHit = [...s.ps];   // hộp thêm và cửa chuyển khu về đúng lúc lưu
  lvOn = [...s.lvOn]; swOn = [...s.swOn]; crkOn = [...s.crkOn];
  padOn = padOn.map(() => false); br = br.map(() => ({ on: false, warn: 0 }));
  obs = obCfg().map((c, i) => obRetry(c, s.ob && s.ob[i]));
  pz = (s.pz || pzInit()).map(pzClear);
  miniAbort(); frozen = false;   // đang trong mini game: hủy ván, không thưởng (đã chốt rồi thì thôi)   // puzzle về lúc mở checkpoint (đã giải thì vẫn mở); input dở dang luôn xóa
  riding = false; detach = 0; slamAt = null;
  spawn(bear, true); spawn(tiger, true); clearMotion(); keys.clear(); pressed.clear();
  notice = 'Đã về checkpoint gần nhất'; noticeTime = 1.5;
}

// ---- va chạm ----
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }
function dir(l, r) { return frozen ? 0 : Number(keys.has(r)) - Number(keys.has(l)); }   // frozen: đếm ngược / tổng kết mini game
function unlocked() { return (!L.lever || leverOn) && (!L.plate || plateOn); }   // điều kiện cũ của màn 1, 3, 4, 5
function solids() {
  const a = [];
  if (L.gate && !unlocked()) a.push({ x: L.gate, y: 0, w: 23, h: ground });
  if (L.tunnel && !leverOn) a.push(L.tunnel);
  for (const q of L.walls || []) if (!q.on || cond(q.on)) a.push(q);   // tường/cửa: đặc khi biểu thức `on` đúng (không có `on` = luôn đặc)
  obCfg().forEach((c, i) => { const t = OB[c.type]; if (t.solids && obs[i]) t.solids(c, obs[i], a, i); });   // cửa hẹn giờ đang đóng
  return a;
}
function floors() {
  const a = baseFloors();
  if (L.mini) for (const m of miniAll()) a.push(...miniFloors(m));   // nền đấu trường mini game (nằm ngoài đường chính, chỉ tới được khi vào ván)
  return a;
}
function baseFloors() {
  if (L.floors) return L.floors.map((f) => ({ x: f.x, y: ground, w: f.w, h: 70 }));   // nền có vực giữa các đoạn
  return L.pit && !leverOn ? [{ x: 0, y: ground, w: L.pit.x, h: 70 }, { x: L.pit.x + L.pit.w, y: ground, w: W - L.pit.x - L.pit.w, h: 70 }] : [{ x: 0, y: ground, w: W, h: 70 }];
}
function liveCracks() { return (L.cracks || []).filter((c, i) => !crkOn[i]); }
function liveBridges() { return (L.bridges || []).filter((q, i) => br[i] && br[i].on); }   // đáp lên từ trên, không chặn ngang (như bục)
// Ô của Hổ trên đầu Gấu (thu vào `m` px mỗi cạnh để chạm sát không tính là đè). Trần và tường chặn cả Hổ đang được cõng: Gấu dừng lại, Hổ phải xuống trước.
function headBox(m = 0) { return { x: bear.x + (bear.w - tiger.w) / 2 + m, y: bear.y - tiger.h + m, w: tiger.w - 2 * m, h: tiger.h - 2 * m }; }
function solidHit(r) { return solids().some((a) => overlap(r, a)) || boxAll().some((b) => overlap(r, b)); }
// Sàn vừa mất (cầu thu, ván mục vỡ, sàn nứt vỡ): ai đang ĐỨNG trên nó (grounded — người đang nhảy / rơi / dash ngang qua thì không) mà TÂM nằm trên chỗ vừa mất,
// dưới tâm không còn mặt nào đỡ → dời vào khe để rơi (không còn đứng nhờ 1 px mép). Khe hẹp hơn thân → vẫn đứng gác hai mép. Đứng ở mép lúc bình thường giữ nguyên
// luật cũ (chạm mép là đứng). Gọi ở: cầu thu (sau physics của tick), ván mục vỡ (obUpdate, trước physics), sàn nứt vỡ (slamImpact, ngay khi vừa tiếp đất).
function dropOff(q) {
  const qy = q.y, rest = [...floors(), ...(L.plat || []), ...liveCracks(), ...liveBridges(), ...solids(), ...boxAll(), ...obSurfaces()];
  for (const p of [bear, tiger]) {
    const fy = p.y + p.h, cx = p.x + p.w / 2;
    if (p.dead || !p.grounded || (p === tiger && riding) || Math.abs(fy - qy) > 1.5 || cx < q.x || cx > q.x + q.w || p.w > q.w) continue;
    if (p.x + p.w <= q.x || p.x >= q.x + q.w) continue;
    if (rest.some((r) => r !== q && Math.abs(r.y - fy) < 1.5 && cx >= r.x && cx <= r.x + r.w)) continue;   // dưới tâm còn sàn khác: vẫn đứng
    const x0 = p.x; p.x = Math.max(q.x, Math.min(q.x + q.w - p.w, p.x));
    const rider = p === bear && riding && !tiger.dead ? headBox() : null;   // Hổ trên đầu đi theo Gấu ở tick sau
    if (solidHit(p) || (rider && solidHit(rider))) p.x = x0;   // dời vào khe mà Gấu / Hổ được cõng đụng tường, cổng, hộp: thôi
    else { p.grounded = false; p.on = -1; }
  }
}
function moveX(p, dx, stick) {
  if (!dx) return;
  const x0 = p.x, [lo, hi] = viewWin(), head = p === bear && riding && !tiger.dead && !solidHit(headBox(.05));
  // `follow` (World 1, camera bám nhân vật): vừa qua trạm mà còn đứng sau mép trái của khu mới thì chỉ không lùi thêm được, không bị giật lên mép.
  // Bạn mình còn đứng sau đầu khu bao nhiêu thì mép phải lùi bấy nhiêu, để hai người luôn vừa một khung hình.
  const mate = p === bear ? tiger : bear, end = hi - p.w - (L.follow ? Math.max(12, lo - mate.x) : 12);
  p.x = Math.max(L.follow ? Math.min(lo + 12, x0) : lo + 12, Math.min(end, p.x + dx));
  for (const a of solids()) if (overlap(p, a)) p.x = dx > 0 ? a.x - p.w : a.x + a.w;
  for (const bx of boxAll()) if (overlap(p, bx)) {   // Gấu (đứng trên đất) đẩy hộp; hộp không xuyên tường và không đè lên hộp khác
    if (p === bear && p.grounded) {
      let target = dx > 0 ? p.x + p.w : p.x - bx.w;
      target = Math.max(lo + 12, Math.min(hi - bx.w - 12, target));
      const old = bx.x; bx.x = target;
      if (solids().some((a) => overlap(bx, a)) || boxAll().some((o) => o !== bx && overlap(bx, o))) bx.x = old;
    }
    if (overlap(p, bx)) p.x = dx > 0 ? bx.x - p.w : bx.x + bx.w;
  }
  if (head) for (const a of [...solids(), ...boxAll()]) if (overlap(headBox(), a)) p.x = (dx > 0 ? a.x - tiger.w : a.x + a.w) - (p.w - tiger.w) / 2;
  if (L.terrain) trResolve(p, x0, stick);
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
  const eq = raceEq();   // Ice Race đổ dốc: hai vai cùng lực nhảy (bằng Gấu), không nhảy kép, không Dash — công bằng như cùng tốc độ
  const mj = L.mud ? mudK(p, true) : 1;   // bùn (World 4): nhảy thấp hơn / Hổ lún không nhảy được
  if (p.jumpBuffer > 0 && p.coyote > 0 && mj > 0) { p.vy = -(eq ? bear.jump : p.jump) * mj; p.grounded = false; p.coyote = 0; p.jumpBuffer = 0; }
  else if (isT && !eq && skill('dj') && pressed.has(j) && !p.grounded && p.coyote <= 0 && p.aj < 1 && p.dash <= 0) {   // Double Jump: một lần mỗi lần ở trên không; nhấn giữ không tự nhảy lần hai
    p.vy = -p.jump * DJ_K; p.aj = 1; p.jumpBuffer = 0;
  }
  if (isT && !eq && skill('dash') && pressed.has(s) && p.dcd <= 0 && p.dash <= 0 && (p.grounded || !p.ad)) {   // Dash: trên đất hoặc trên không; một lần mỗi lần ở trên không
    p.vx = 0; p.dash = DASH_T; p.dcd = DASH_CD; p.dvy = p.grounded ? 0 : p.vy; if (!p.grounded) p.ad = 1;   // lơ lửng 0,18 giây rồi tiếp tục đúng vận tốc cũ: tầm Dash cố định, không phụ thuộc lúc bấm
    const dd = dir(l, r); if (dd) p.face = dd;
    d = p.face;
  }
  if (!isT && skill('slam') && pressed.has(s) && !p.grounded && !p.slam) { p.slam = true; d = 0; }   // Ground Slam: chỉ khi đang ở trên không
  const dashing = p.dash > 0;
  if (dashing || !L.terrain) moveX(p, d * (dashing ? DASH_V : spd(p)) * dt); else trMove(p, d, dt);   // địa hình: dốc, trơn, trượt (Terrain System bên dưới)
  if (!dashing) {   // vùng gió (Dash giữ nguyên tầm cố định: không chịu gió khi đang lao)
    const [wx, wy] = windAt(p);
    if (wx) moveX(p, wx * dt);
    if (wy < 0) { if (p.vy > -WIND_UP_MAX) p.vy = Math.max(-WIND_UP_MAX, p.vy + wy * dt); } else if (wy) p.vy += wy * dt;
  }
  const oldY = p.y, oldBottom = p.y + p.h;
  if (dashing) { p.vy = 0; p.dash = Math.max(0, p.dash - dt); if (p.dash === 0) p.vy = p.dvy; } else p.vy += 1050 * dt;
  if (p.slam) p.vy = Math.max(p.vy, SLAM_V);
  const was = p.on;
  p.y += p.vy * dt; p.grounded = false; p.on = -1;
  const a = [...floors(), ...(L.plat || []), ...liveCracks(), ...liveBridges(), ...solids(), ...boxAll(), ...obSurfaces()];
  if (p.vy >= 0) {
    // Bệ chuyển động: so với vị trí của bệ ĐẦU tick (py) để bệ đi lên không "lọt" qua chân người đang rơi.
    // Bằng độ cao: ưu tiên mặt đang đứng (was), rồi đến mặt tĩnh → đứng giữa bờ và bệ đang đỗ thì không bị bệ chở đi.
    const pref = (q) => (q.oi === undefined ? 1 : obKey(q.oi, q.part) === was ? 2 : 0);
    const land = a.filter((q) => oldBottom <= (q.py === undefined ? q.y : Math.max(q.y, q.py)) + .15 && p.y + p.h >= q.y && p.x + p.w > q.x && p.x < q.x + q.w).sort((u, v) => u.y - v.y || pref(v) - pref(u))[0];
    const tl = L.terrain ? trSup(p.x, p.w) : null;   // mặt đồi: chạm khi chân đã chạm/xuống dưới mặt; mặt cao hơn (bệ hoặc đồi) thắng
    if (tl && p.y + p.h >= tl.y - .01 && (!land || tl.y <= land.y)) {
      p.y = tl.y - p.h; p.vy = 0; p.on = -1;
      if (trSteep(tl)) { p.grounded = false; p.coyote = 0; p.slam = false; }   // dốc đứng không đứng được: trượt xuống
      else { p.grounded = true; if (p.slam) slamImpact(p); }
    } else if (land) { p.y = land.y - p.h; p.vy = 0; p.grounded = true; p.on = land.oi === undefined ? -1 : obKey(land.oi, land.part); if (p.slam) slamImpact(p); }
  } else {
    for (const q of [...solids(), ...boxAll()]) if (oldY >= q.y + q.h - .1 && p.y < q.y + q.h && p.x + p.w > q.x && p.x < q.x + q.w) { p.y = q.y + q.h; p.vy = 0; break; }
    if (p === bear && riding && !tiger.dead) {   // Hổ trên đầu cụng trần trước Gấu
      const h = headBox();
      for (const q of [...solids(), ...boxAll()]) if (oldY - h.h >= q.y + q.h - .1 && h.y < q.y + q.h && h.x + h.w > q.x && h.x < q.x + q.w) { p.y = q.y + q.h + h.h; p.vy = 0; break; }
    }
  }
}
// Gấu tiếp đất sau cú Slam: chỉ phá/bật đúng đối tượng hợp lệ (sàn nứt, công tắc dậm); màn có `launch` thì Hổ đứng gần được nảy lên.
function slamImpact(p) {
  p.slam = false;
  const fy = p.y + p.h, cx = p.x + p.w / 2;
  slamAt = { x: cx, y: fy, t: .5 };
  (L.cracks || []).forEach((c, i) => { if (!crkOn[i] && Math.abs(c.y - fy) < 1.5 && p.x + p.w > c.x && p.x < c.x + c.w) { crkOn[i] = true; notice = 'Sàn nứt vỡ rồi!'; noticeTime = 1.5; dropOff(c); } });
  (L.slamPads || []).forEach((q, i) => { if (!swOn[i] && Math.abs((q.y === undefined ? ground : q.y) - fy) < 1.5 && cx >= q.x && cx <= q.x + q.w) { swOn[i] = true; notice = 'Công tắc dậm đã bật!'; noticeTime = 1.5; } });
  if (L.launch && !tiger.dead && !riding && tiger.grounded && Math.abs(tiger.y + tiger.h - fy) < 3 && Math.abs(tiger.x + tiger.w / 2 - cx) < 130) {
    tiger.vy = -tiger.jump * LAUNCH_K; tiger.grounded = false; tiger.coyote = 0; tiger.jumpBuffer = 0; tiger.aj = 0;
  }
  obSlam(p);
}
function kill(p, reason) {
  if (p.dead) return;
  const victims = p === bear && riding ? [bear, tiger] : [p];
  if (riding && (p === bear || p === tiger)) { riding = false; detach = .3; }
  for (const q of victims) { q.dead = 1; q.vx = 0; q.vy = 0; q.grounded = false; q.coyote = 0; q.jumpBuffer = 0; q.slam = false; q.dash = 0; q.dvy = 0; q.aj = 0; q.ad = 0; q.on = -1; deathCount++; ledger.deaths[q === bear ? 'bear' : 'tiger']++; }
  notice = reason + ' · Hồi sinh sau 1 giây'; noticeTime = 1.5;
}
function inZone(p, x, w) { return !p.dead && p.x + p.w / 2 >= x && p.x + p.w / 2 <= x + w; }
function puzzleState() { return { xb: xb.map((b) => ({ ...b })), ps: [...psHit], boxObj: boxObj ? { ...boxObj } : null, leverOn, plateOn, lvOn: [...lvOn], swOn: [...swOn], crkOn: [...crkOn], ob: obs.map((s) => ({ ...s })), pz: pz.map((s) => ({ ...s })) }; }

// =====================================================================
// Vật phẩm & điểm (Gameplay v2) — L.items = [{ id, kind, x, y, score?, who? }]. (x, y) là TÂM vật phẩm.
// who: 'any' (ai chạm trước) · 'bear' · 'tiger' · 'both' (kho báu chung: cả hai cùng đứng sát mới mở, điểm vào quỹ đội).
// Engine (server ở Online) là nơi DUY NHẤT quyết định nhặt: client không gửi điểm, chỉ gửi phím.
// Sổ `ledger` tách khỏi checkpoint: Retry Checkpoint, hồi sinh, reconnect không trả lại vật phẩm đã nhặt, không trừ/không nhân đôi điểm.
// Chơi lại cả màn (reset) / sang màn mới = lượt mới: sổ về 0.
// =====================================================================
const ITEM_SCORE = { berry: 10, coin: 20, honey: 50, crystal: 100, flake: 100, lotus: 100, chest: 200, piece: 0 };   // giá trị đề xuất (spec §4); từng vật phẩm có thể ghi `score` riêng
const ITEM_SIZE = { chest: [56, 40], piece: [30, 30] };
function newLedger() {
  return { got: {}, score: { bear: 0, tiger: 0, team: 0 }, items: { bear: 0, tiger: 0, team: 0 }, deaths: { bear: 0, tiger: 0 },
    mini: { bear: 0, tiger: 0 }, wins: { bear: 0, tiger: 0 }, solved: {}, brain: { bear: 0, tiger: 0 }, ride: 0, bonus: {}, minis: {} };
}
function itemScore(it) { return it.score ?? ITEM_SCORE[it.kind] ?? 10; }
function itemRect(it) { const [w, h] = ITEM_SIZE[it.kind] || [28, 28]; return { x: it.x - w / 2, y: it.y - h / 2, w, h }; }
function canTake(p, it) { return !p.dead && (it.who === undefined || it.who === 'any' || it.who === (p === bear ? 'bear' : 'tiger')); }
function award(role, pts) { ledger.score[role] += pts; }
// Cùng một tick cả hai chạm một vật phẩm 'any': người có tâm gần tâm vật phẩm hơn nhận; bằng nhau thì theo thứ tự vật phẩm (chẵn → Gấu, lẻ → Hổ).
// Không phụ thuộc tốc độ khung hình hay thứ tự gói tin: chỉ phụ thuộc trạng thái mô phỏng của tick.
function collectItems() {
  (L.items || []).forEach((it, i) => {
    if (ledger.got[it.id]) return;
    const r = itemRect(it);
    if (it.who === 'both') {
      const z = { x: r.x - 24, y: r.y - 60, w: r.w + 48, h: r.h + 60 };
      if (!bear.dead && !tiger.dead && overlap(bear, z) && overlap(tiger, z)) {
        ledger.got[it.id] = 'team'; ledger.score.team += itemScore(it); ledger.items.team++;
        notice = 'Cùng mở kho báu! +' + itemScore(it) + ' điểm đội'; noticeTime = 1.6;
      }
      return;
    }
    const c = [bear, tiger].filter((p) => canTake(p, it) && overlap(p, r));
    if (!c.length) return;
    let p = c[0];
    if (c.length === 2) {
      const d = (q) => Math.hypot(q.x + q.w / 2 - it.x, q.y + q.h / 2 - it.y), db = d(bear), dt = d(tiger);
      p = Math.abs(db - dt) > 1e-6 ? (db < dt ? bear : tiger) : (i % 2 === 0 ? bear : tiger);
    }
    const role = p === bear ? 'bear' : 'tiger';
    ledger.got[it.id] = role; ledger.items[role]++; award(role, itemScore(it));
  });
}
// Thưởng đội theo cấu hình màn (L.bonus = { cp?: điểm mỗi checkpoint lần đầu, win?: điểm khi về lửa trại }): ghi theo khóa trong sổ nên chỉ trả một lần mỗi lượt.
function teamBonus(key, pts) { if (!pts || ledger.bonus[key]) return; ledger.bonus[key] = 1; ledger.score.team += pts; }
function scored() { return !!(L.items || L.puzzles || L.mini || L.bonus); }
function cloneLedger(g) { return JSON.parse(JSON.stringify(g)); }

// =====================================================================
// Puzzle System (Gameplay v2 · M3) — L.puzzles = [{ id, type, reward?, done?, ... }]. Tín hiệu z<i>: puzzle thứ i đã giải (latch: giữ đến hết lượt chơi).
//   type 'code'   (P01 Mật mã):  clue {x, w, who}: bảng mã chỉ sáng khi vai `who` (hoặc 'any') đứng trong vùng — người kia nhìn bảng mà nhập.
//                                pads [{x, w, y?, sym}]: nút ký hiệu; seq: thứ tự đúng (tên ký hiệu); input: 'bear' | 'tiger' | 'any' (ai được nhập).
//   type 'memory' (P03 Ghi nhớ): show {x, w, y?}: đá "xem lại" — bước lên thì chuỗi hiện `time` giây (mặc định 4) rồi ẩn; xem lại bao nhiêu lần cũng được, không phạt.
//                                pads, seq, input như 'code'.
//   type 'scale'  (P02 Cân):     a, b {x, w, y?}: hai bệ cân. Tải THẬT trên bệ: Gấu 3, Hổ 1, hộp 2 (đứng trên hộp đặt trên bệ cũng tính; Gấu cõng Hổ = 4).
//                                Hai bên cùng bằng `need` (mặc định 3) liên tục `hold` giây (mặc định 0,5) → giải. Không đổi khối lượng vật lý toàn cục.
//                                a.base / b.base: tải cố định của đá đặt sẵn trên bệ (không phải vật thể, không đẩy được).
// Nhập ký hiệu: BƯỚC VÀO nút (đứng trên mặt nút, tâm trong nút); đứng yên không nhập lặp. Đủ độ dài mới so: đúng → giải; sai → xóa input, báo sai, thử lại (không chết, không trừ điểm).
// Thưởng đội `reward` (mặc định 100) và "Bộ não của team" (ledger.brain: số lần nhập đúng / người đứng cân lúc giải) chỉ ghi ở lần giải ĐẦU của lượt (ledger.solved).
// Trạng thái puzzle nằm trong checkpoint snapshot như cần gạt: Retry trả puzzle về lúc mở checkpoint; giải lại sau đó mở cửa nhưng không thưởng lần hai.
// =====================================================================
// =====================================================================
// Randomized Puzzle Engine (Replayability) — biến thể ĐÃ KIỂM CHỨNG chọn theo seed của LƯỢT CHƠI.
//   Đối tượng dữ liệu (puzzle, obstacle, mini, biển) có `vary: [patch, …]` → các biến thể là [gốc, {...gốc, ...patch}, …]; khóa chọn = `vkey` || `id`
//   (nhiều đối tượng cùng vkey đổi ĐỒNG BỘ: bia, bản đồ, nút, điều kiện cùng một nguồn). Template trong levels.js KHÔNG bao giờ bị sửa:
//   bản ghép được dựng một lần, đóng băng, cache theo đối tượng gốc (WeakMap) → nhiều phòng dùng chung template an toàn.
//   pv = { khóa: chỉ số biến thể } là trạng thái của lượt: có trong snapshot (Online: server chọn, client chỉ nhận), Retry / hồi sinh / reconnect giữ nguyên.
//   Lượt mới (Chơi lại màn, sang màn) chọn lại; đáp án (`vans`: seq / ans / cả patch) khác lượt trước của cùng màn trong engine này nếu có hơn một đáp án.
//   Nguồn seed: setSeed(n) (QA, cố định: lượt đầu luôn như nhau, lượt sau khác nhờ luật loại đáp án lượt trước) · seedEntropy(f) (server: crypto; client Chơi cùng thiết bị: Math.random trong app.js)
//   · mặc định (test, không gọi gì): xác định theo id màn, không loại đáp án lượt trước → hai engine chạy song song luôn khớp (QA ép từng biến thể bằng forceVariant). forceVariant({khóa: i}) ép biến thể cho QA.
// =====================================================================
let runSeed = 0, runNo = 0, fixedSeed = null, entropy = null, pv = {}, pvForce = {};
const pvPrev = {};
const VV = new WeakMap();
function h32(a) { a = (a ^ 0x9e3779b9) >>> 0; a = Math.imul(a ^ (a >>> 16), 0x85ebca6b) >>> 0; a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35) >>> 0; return (a ^ (a >>> 16)) >>> 0; }
function hStr(t) { let a = 2166136261; for (let i = 0; i < t.length; i++) a = Math.imul(a ^ t.charCodeAt(i), 16777619) >>> 0; return a; }
function vOpts(o) { let a = VV.get(o); if (!a) { a = [o, ...o.vary.map((p) => Object.freeze({ ...o, ...p }))]; VV.set(o, a); } return a; }
function vKeyOf(o) { return o.vkey || o.id; }
function vv(o) { return o && o.vary ? vOpts(o)[(pv[vKeyOf(o)] || 0) % vOpts(o).length] : o; }
function vAns(o) { return JSON.stringify(o.ans ?? o.seq ?? o, (k, v) => (k === 'vary' ? undefined : v)); }   // ans: đáp án thực tế (vd. thứ tự vị trí nút) nếu dữ liệu có
function vSites() { return [...(L.puzzles || []), ...(L.obstacles || []), ...(L.signs || []), ...(L.mini ? [L.mini, ...(L.mini.alts || [])] : [])].filter((o) => o && o.vary); }
function varied() { return vSites().length > 0; }
function newRun() {
  runNo++;
  runSeed = entropy && fixedSeed === null ? (Math.floor(entropy() * 4294967296) >>> 0) : h32((fixedSeed ?? 0x5eed) ^ hStr(String(L.id ?? index)));   // cố định / mặc định: lượt sau vẫn khác nhờ loại đáp án lượt trước
  pv = {};
  for (const o of vSites()) {
    const k = vKeyOf(o); if (k in pv) continue;
    const opts = vOpts(o), n = opts.length, f = pvForce[k];
    if (f !== undefined && f !== null) { pv[k] = ((f % n) + n) % n; continue; }
    const lk = String(L.id ?? index) + '/' + k, h = h32(runSeed ^ hStr(lk)), prev = pvPrev[lk];
    let i = h % n;
    const fresh = entropy || fixedSeed !== null;   // mặc định (test): không phụ thuộc lịch sử → hai engine dựng khác đường vẫn cùng biến thể
    for (let t = 0; fresh && t < n && n > 1 && prev !== undefined && vAns(opts[i]) === prev; t++) i = (i + 1 + ((h >>> 11) % (n - 1))) % n;
    pv[k] = i;
  }
  const seen = new Set();   // nhiều vật cùng một khóa (vkey: ô băng + bản đồ, gương + nút xoay…): lịch sử ghi theo vật ĐẦU TIÊN, cùng vật dùng để chọn ở trên
  for (const o of vSites()) { const k = vKeyOf(o); if (seen.has(k)) continue; seen.add(k); pvPrev[String(L.id ?? index) + '/' + k] = vAns(vv(o)); }
}
function setSeed(n) { fixedSeed = n === null || n === undefined ? null : n >>> 0; }
function seedEntropy(f) { entropy = typeof f === 'function' ? f : null; }
function forceVariant(m) { pvForce = m ? { ...m } : {}; }
function pzList() { return (L.puzzles || []).map(vv); }
// Obstacle và biển (World 3) cũng theo biến thể của lượt. Cache theo (màn, pv): pv đổi đối tượng ở newRun / loadState → dựng lại; tham chiếu giữ ổn định trong lượt (game.js so sánh bằng ===).
let obMemo = { L: null, pv: null, a: [] };
function signList() { return (L.signs || []).map(vv); }
const PZ_W = { bear: 3, tiger: 1, box: 2 };
function pzInit() { return (L.puzzles || []).map(() => ({ ok: false, in: '', by: '', pb: -1, pt: -1, t: 0, err: 0, lit: false, la: 0, lb: 0 })); }
function pzClear(s) { return { ...s, in: s.ok ? s.in : '', by: '', pb: -1, pt: -1, t: 0, err: 0, lit: false, la: 0, lb: 0 }; }
function feetAt(p, q, y) { return !p.dead && p.grounded && !(p === tiger && riding) && Math.abs(p.y + p.h - y) < 2 && p.x + p.w / 2 >= q.x && p.x + p.w / 2 <= q.x + q.w; }
function pzRole(p) { return p === bear ? 'bear' : 'tiger'; }
function pzWeight(p) { return p === bear ? PZ_W.bear + (riding && !tiger.dead ? PZ_W.tiger : 0) : PZ_W.tiger; }
function pzPad(c, p) { const a = c.pads || []; for (let k = 0; k < a.length; k++) if (feetAt(p, a[k], a[k].y ?? ground)) return k; return -1; }
// Tải trên một bệ cân; who: tập vai đang góp tải (để ghi "Bộ não").
function pzLoad(q, who) {
  const y = q.y ?? ground; let w = q.base || 0;   // base: đá nặng cố định đặt sẵn trên bệ (W2-01: màn chỉ có một hộp)
  for (const p of [bear, tiger]) if (feetAt(p, q, y)) { w += pzWeight(p); who.add(pzRole(p)); if (p === bear && riding) who.add('tiger'); }
  for (const b of boxAll()) if (b.x + b.w / 2 >= q.x && b.x + b.w / 2 <= q.x + q.w && Math.abs(b.y + b.h - y) < 3) {
    w += PZ_W.box;
    for (const p of [bear, tiger]) if (feetAt(p, { x: b.x, w: b.w }, b.y)) { w += pzWeight(p); who.add(pzRole(p)); if (p === bear && riding) who.add('tiger'); }
  }
  return w;
}
// Bia gợi ý {x, w, who?, y?}: vai được giao đứng trên đất trong vùng (có y: chân đúng độ cao đó, vd. bia trên gờ cao chỉ đọc được khi đứng trên gờ).
// 'code' có thể dùng clues: [bia, …] thay cho clue: mỗi bia chỉ hiện phần mã của nó (nums: số thứ tự ký hiệu trong seq), s.lit là bitmask bia đang sáng.
// on (World 2 mở rộng): biểu thức tín hiệu thắp sáng bia; đèn chưa bật thì đứng đọc cũng không thấy mã.
function clueOn(q) { return (!q.on || cond(q.on)) && [bear, tiger].some((p) => ((q.who || 'any') === 'any' || q.who === pzRole(p)) && p.grounded && inZone(p, q.x, q.w) && (q.y === undefined || Math.abs(p.y + p.h - q.y) < 2)); }
function pzSolve(c, s, credit) {
  s.ok = true; s.err = 0; s.t = 0;
  const pts = c.reward ?? 100;
  if (!ledger.solved[c.id]) {
    ledger.solved[c.id] = 1; ledger.score.team += pts;
    for (const r of credit) ledger.brain[r]++;
    notice = (c.done || 'Giải được câu đố!') + (pts ? ' +' + pts + ' điểm đội' : ''); noticeTime = 2;
  } else { notice = (c.done || 'Giải được câu đố!') + ' (đã thưởng trước đó)'; noticeTime = 1.6; }
}
// =====================================================================
// Mini Game: Coin Rush (Gameplay v2 · M4) — L.mini = { id, x, w (vùng vào), arena (mép trái đấu trường, ngoài đường chính), time?, coin?, spawn: [xGấu, xHổ],
//   exit?: {x, w} (ô thoát trong đấu trường), coins: [[x, y, t?, who?], …] (xu hiện ở giây t của ván; who như vật phẩm) }.
// Luồng: idle → ready (cả hai đứng trong vùng vào `READY_T` giây) → count (đếm ngược 3 s, đứng yên) → run (`time` giây, nhặt xu) → end (tổng kết 3 s) → về chỗ vào (idle).
// Đồng hồ = dt của tick engine (server ở Online; server không chạy tick khi thiếu người → đồng hồ dừng, nối lại không đặt lại giờ).
// Kết quả chốt MỘT lần khi hết giờ: ledger.mini/score (+coin điểm mỗi xu), ledger.wins (hơn điểm thắng, bằng nhau là hòa), ledger.minis[id] đánh dấu đã chơi
// → mỗi lượt chơi chỉ một ván được tính (không farm). Hủy (cả hai đứng ô THOÁT, Retry, mất kết nối lâu) không thưởng và được chơi lại.
// Không bắt buộc: không vào cũng về lửa trại bình thường. Solo (`setSolo(true)`, chỉ client): thử thách cá nhân, không tính thắng/thua.
// =====================================================================
// World 2 v2 thêm hai loại ván (L.mini.type), cùng luồng và cùng luật chốt/hủy ở trên:
//   'memory' (Đấu trí ghi nhớ): đếm ngược `show` giây hiện chuỗi `seq` cho cả hai (đứng yên), rồi mỗi người nhập riêng trên dãy nút của mình (padsB / padsT, bục nổi,
//            hai nửa đấu trường ngăn bằng vách). Mỗi người MỘT lượt nhập: đủ độ dài là chốt đúng/sai và giờ xong (theo tick). Hết giờ hoặc cả hai đã chốt → tổng kết.
//            Đúng: +pts điểm cá nhân. Thắng: chỉ một người đúng; cả hai đúng thì nhanh hơn quá `tie` giây (mặc định 1,5: bù Hổ chạy nhanh hơn) mới thắng, không thì hòa. Thoát: mỗi người đứng ô THOÁT của mình (exits).
//   'survival' (Trụ vững): đá rơi theo đợt cố định `waves` (chỉ số làn), mỗi đợt nghỉ `rest` → báo trước `warn` (bóng) → rơi `fall` giây; hai nửa có làn riêng
//            (lanesB / lanesT, cùng mẫu đợt nên công bằng). Trúng đá: KHÔNG phải chết ở Adventure (không hồi sinh, không đếm), chỉ bị đưa ra ghế ngoài (bench) và chốt giờ trụ.
//            Hết giờ hoặc cả hai đã ra ghế → tổng kết. Điểm: mỗi giây trọn trụ được × pts. Trụ lâu hơn thắng; bằng nhau (cùng tick, hoặc cả hai trụ hết giờ) là hòa.
// World 3 thêm (cùng luồng, cùng luật chốt/hủy):
//   'race'  (Ice Race): mỗi người một làn băng (hai nửa đấu trường, cùng bố cục), chạy tới cờ cuối làn rồi quay về vạch đầu = một lượt; `laps` vòng.
//            Trong ván cả hai cùng tốc độ `speed` (thông số riêng của ván, kỹ năng Adventure không đổi). Về đích trước thắng; hết giờ: hơn số chặng thắng, bằng là hòa.
//   'floor' (Ice Floor): mỗi nửa 5 ô băng, ô vỡ theo lịch cố định `sched` (báo trước `warn` giây, giống nhau hai nửa). Rơi xuống thì ra ghế chờ; trụ lâu hơn thắng,
//            cùng tick hoặc cùng trụ hết giờ là hòa. Không dùng tải trọng (công bằng giữa Gấu nặng và Hổ nhẹ).
//   'survival' có `title` / `skin` (Avalanche Survival: tuyết lở theo làn) · 'coin' có `skin: 'flake'` (Snowflake Rush) và giá trị riêng từng xu (cn[4], bông hiếm).
//   L.mini.alts = [ván A, ván B]: một khu có HAI biển vào (mỗi ván một đấu trường riêng); vào biển nào chơi ván đó. Kết quả chốt chung một id → cả khu chỉ thưởng một lần.
const READY_T = 1, COUNT_T = 3, END_T = 3, EXIT_T = 1;
function miniAll() { return L.mini ? (L.mini.alts || [L.mini]).map(vv) : []; }   // biến thể của lượt (Memory Battle: chuỗi + ký hiệu nút)
function miniCfg() { return vv(L.mini.alts ? L.mini.alts[mn && mn.v > 0 ? mn.v : 0] : L.mini); }
function miniKind() { return (L.mini && miniCfg().type) || 'coin'; }
function miniInit() {   // wait: vừa về chỗ vào → phải bước ra rồi cùng vào lại mới bắt đầu
  if (!L.mini) return null;
  const s = { ph: 'idle', t: 0, round: 0, got: '', sb: 0, st: 0, hold: 0, wait: 0 };
  if (L.mini.alts) s.v = 0;
  miniFields(s, miniKind());
  return s;
}
function miniFields(s, k) {
  if (k === 'memory') Object.assign(s, { ib: '', it: '', fb: -1, ft: -1, cb: -1, ct: -1, qb: -1, qt: -1 });
  if (k === 'survival' || k === 'floor') Object.assign(s, { ob: -1, ot: -1, wv: 0, wp: 0, wt: 0 });
  if (k === 'race') Object.assign(s, { fb: -1, ft: -1 });
}
function miniName() { const m = miniCfg(); return m.title || { coin: 'Coin Rush', memory: 'Đấu trí ghi nhớ', survival: 'Trụ vững', race: 'Ice Race', floor: 'Ice Floor' }[miniKind()]; }
// Ice Race: tốc độ chung trong ván (chỉ khi đang chạy); ngoài ván là tốc độ riêng của từng vai như cũ.
function raceEq() { return !!(mn && mn.ph === 'run' && L.mini && miniKind() === 'race' && miniCfg().course === 'downhill'); }
// Bùn (World 4): L.mud = [{x, w, y?, kB?, kT?, jB?, jT?}] — đứng trên mặt bùn thì chậm lại (Gấu ×kB 0,6 · Hổ ×kT 0,35) và nhảy thấp (Gấu ×jB 0,8 · Hổ ×jT 0: lún, không nhảy được).
// Không khóa phím, không gây chết. Hổ ngồi trên đầu Gấu không chạm bùn. Màn không có `mud`: không đổi gì.
function mudAt(p) {
  if (!L.mud || p.dead || !p.grounded || (p === tiger && riding)) return null;
  const cx = p.x + p.w / 2, f = p.y + p.h;
  for (const m of L.mud) if (cx >= m.x && cx <= m.x + m.w && Math.abs(f - (m.y ?? ground)) < 2) return m;
  return null;
}
function mudK(p, jump) { const m = mudAt(p); if (!m) return 1; return p === bear ? (jump ? m.jB ?? .8 : m.kB ?? .6) : (jump ? m.jT ?? 0 : m.kT ?? .35); }
function spd(p) {
  if (!(mn && mn.ph === 'run' && L.mini && miniKind() === 'race')) return L.mud ? p.speed * mudK(p) : p.speed;
  const m = miniCfg(), cx = p.x + p.w / 2 - m.arena - (p === bear ? 0 : 490);   // toạ độ trong làn (hai làn cùng bố cục)
  let k = 1;
  const g = p.grounded && trSup(p.x, p.w), onTrack = g && Math.abs(p.y + p.h - g.y) < 3;   // chân trên mặt đường đua (không phải trên bục tắt, không trên không)
  if (onTrack) for (const z of m.zones || []) if (cx >= z.x && cx <= z.x + z.w) k = z.k;   // vùng tăng tốc (k > 1) / tuyết dày (k < 1)
  return (m.speed || 210) * k;
}
// Nền đấu trường: cả khung; Ice Floor thay nền giữa bằng các ô băng còn nguyên ở thời điểm hiện tại của ván (ngoài ván: đủ ô).
function floorGone(m, k) {
  if (!mn || mn.ph !== 'run' || miniCfg() !== m) return false;
  const el = (m.time ?? 30) - mn.t;
  return m.sched.some(([j, a, b]) => j === k && el + 1e-9 >= a && el < b - 1e-9);
}
function miniFloors(m) {
  const A = m.arena;
  if (m.type !== 'floor') return [{ x: A, y: ground, w: W, h: 70 }];
  const a = [{ x: A, y: ground, w: 120, h: 70 }, { x: A + 840, y: ground, w: 120, h: 70 }];
  for (let k = 0; k < 5; k++) if (!floorGone(m, k)) a.push({ x: A + 120 + 70 * k, y: ground, w: 70, h: 70 }, { x: A + 490 + 70 * k, y: ground, w: 70, h: 70 });
  return a;
}
function miniOn() { return !!(mn && (mn.ph === 'count' || mn.ph === 'run' || mn.ph === 'end')); }
function setSolo(b) { soloRun = !!b; }
// Lối tắt nội bộ (mã gõ phía client, không ghi trong Hướng dẫn): CHỈ khi Hổ đang ngồi trên đầu Gấu → đưa cả hai tới lửa trại và qua màn ngay.
// Mỗi lần dùng chỉ cho đúng màn đang chơi (màn sau phải làm lại). Không cộng điểm gì thêm: không thưởng checkpoint / về đích; sổ điểm giữ những gì đã nhặt thật.
function warpGoal() {
  if (won || !riding || bear.dead || tiger.dead || miniOn()) return false;
  const x = goalX() + 60 - bear.w / 2;
  Object.assign(bear, { x, y: ground - bear.h, vx: 0, vy: 0, grounded: true, coyote: COYOTE, jumpBuffer: 0, aj: 0, ad: 0, dash: 0, dvy: 0, slam: false, on: -1 });
  Object.assign(tiger, { x: x + (bear.w - tiger.w) / 2, y: bear.y - tiger.h, vx: 0, vy: 0, grounded: true, coyote: 0, jumpBuffer: 0, aj: 0, ad: 0, dash: 0, dvy: 0, slam: false, on: -1, face: bear.face });
  cpHit = cpHit.map(() => true); psHit = psHit.map(() => true); checkpoint = cpHit.length > 0; slamAt = null;
  keys.clear(); pressed.clear();
  won = true; notice = ''; noticeTime = 0;
  return true;
}
function miniPlace(p, x) { const g = L.terrain && trSup(x, p.w); Object.assign(p, { x, y: (g && g.y < ground ? g.y : ground) - p.h, vx: 0, vy: 0, grounded: true, coyote: COYOTE, jumpBuffer: 0, aj: 0, ad: 0, dash: 0, dvy: 0, slam: false, on: -1 }); }
function miniBack() {   // về vùng vào, cả hai đứng trên đất (Gấu bên trái, Hổ bên phải vùng)
  const m = miniCfg(); riding = false; detach = 0;
  miniPlace(bear, m.x + 8); miniPlace(tiger, m.x + m.w - tiger.w - 8); if (mn) mn.wait = 1;
}
function miniAbort(why) {   // hủy ván chưa chốt: không thưởng, đưa về chỗ vào; ván đã chốt (end) thì chỉ kết thúc
  if (!miniOn()) { if (mn) { mn.ph = 'idle'; mn.hold = 0; } return false; }
  const ended = mn.ph === 'end';
  mn.ph = 'idle'; mn.t = 0; mn.hold = 0; frozen = false;
  if (why !== 'retry') miniBack();
  if (!ended) { notice = why === 'net' ? miniName() + ' đã hủy vì mất kết nối (không tính điểm)' : 'Đã thoát ' + miniName() + ' (không tính điểm)'; noticeTime = 2; }
  return true;
}
function cancelMini() { return miniAbort('net'); }   // server gọi khi một người mất kết nối quá lâu giữa ván
function inRect(p, x, w) { return !p.dead && p.grounded && p.x + p.w / 2 >= x && p.x + p.w / 2 <= x + w; }
function miniStep(dt) {
  if (!mn) return;
  const both = (x, w) => inRect(bear, x, w) && inRect(tiger, x, w);
  if (mn.ph === 'idle') {
    if (ledger.minis[L.mini.id]) return;
    const all = miniAll();
    if (mn.wait) { if (!all.some((q) => both(q.x, q.w))) mn.wait = 0; return; }
    const j = all.findIndex((q) => both(q.x, q.w));
    if (j >= 0) { if (L.mini.alts) mn.v = j; mn.ph = 'ready'; mn.t = READY_T; notice = miniName() + ': đứng yên một chút để bắt đầu…'; noticeTime = 1.2; }
    return;
  }
  const m = miniCfg(), k = miniKind();
  if (mn.ph === 'ready') {
    if (!both(m.x, m.w)) { mn.ph = 'idle'; return; }
    if ((mn.t -= dt) > 1e-9) return;
    mn.ph = 'count'; mn.t = k === 'memory' ? (m.show ?? 5) : COUNT_T; mn.round++; mn.got = k === 'coin' ? '.'.repeat(m.coins.length) : ''; mn.sb = 0; mn.st = 0; mn.hold = 0;
    miniFields(mn, k);
    if (k === 'survival') mn.wt = m.rest ?? .6;
    riding = false; detach = 0; miniPlace(bear, m.arena + m.spawn[0]); miniPlace(tiger, m.arena + m.spawn[1]);
    return;
  }
  if (mn.ph === 'count') { if ((mn.t -= dt) <= 1e-9) { mn.ph = 'run'; mn.t = m.time ?? 30; } return; }
  if (mn.ph === 'run') {
    const total = m.time ?? 30, el = total - mn.t;
    if (k === 'coin') m.coins.forEach((cn, i) => {   // cùng luật nhặt vật phẩm: chỉ một người nhận, cùng tick thì người gần tâm hơn (bằng nhau: chẵn → Gấu)
      if (mn.got[i] !== '.' || el + 1e-9 < (cn[2] || 0)) return;
      const it = { x: m.arena + cn[0], y: cn[1], who: cn[3] }, r = { x: it.x - 14, y: it.y - 14, w: 28, h: 28 };
      const c = [bear, tiger].filter((p) => canTake(p, it) && overlap(p, r));
      if (!c.length) return;
      let p = c[0];
      if (c.length === 2) { const d = (q) => Math.hypot(q.x + q.w / 2 - it.x, q.y + q.h / 2 - it.y), db = d(bear), dt2 = d(tiger); p = Math.abs(db - dt2) > 1e-6 ? (db < dt2 ? bear : tiger) : (i % 2 === 0 ? bear : tiger); }
      mn.got = mn.got.slice(0, i) + (p === bear ? 'b' : 't') + mn.got.slice(i + 1);
      if (p === bear) mn.sb += cn[4] || 1; else mn.st += cn[4] || 1;   // cn[4]: giá trị riêng (bông tuyết hiếm), mặc định 1
    });
    let over = false;
    if (k === 'memory') {
      for (const [p, r, pads] of [[bear, 'b', m.padsB], [tiger, 't', m.padsT]]) {   // Gấu xét trước: thứ tự cố định
        let j = -1; pads.forEach((q, n) => { if (feetAt(p, { x: m.arena + q.x, w: q.w }, q.y ?? ground)) j = n; });
        const prev = mn['q' + r]; mn['q' + r] = j;
        if (j < 0 || j === prev || mn['f' + r] >= 0) continue;
        mn['i' + r] += j; mn[r === 'b' ? 'sb' : 'st'] = mn['i' + r].length;
        if (mn['i' + r].length >= m.seq.length) { mn['f' + r] = el; mn['c' + r] = [...mn['i' + r]].every((d, n) => pads[+d].sym === m.seq[n]) ? 1 : 0; }
      }
      over = mn.fb >= 0 && mn.ft >= 0;
    }
    if (k === 'race') {   // chặng chẵn: chạy tới cờ cuối làn (phải); chặng lẻ: quay về vạch đầu làn (trái)
      for (const [p, r, x0] of [[bear, 'b', 20], [tiger, 't', 510]]) {
        if (mn['f' + r] >= 0 || p.dead) continue;
        const cx = p.x + p.w / 2 - m.arena, n = mn['s' + r];
        if (m.oneway ? cx >= x0 + 395 : n % 2 === 0 ? cx >= x0 + 395 : cx <= x0 + 35) {
          mn['s' + r]++;
          if (m.oneway && mn['s' + r] < (m.laps || 2)) { miniPlace(p, m.arena + m.spawn[r === 'b' ? 0 : 1]); p.vx = 0; }   // đổ dốc một chiều: tới cờ thì thang kéo đưa về đỉnh chạy lượt sau
        }
        if (mn['s' + r] >= (m.oneway ? 1 : 2) * (m.laps || 2) && mn['f' + r] < 0) { mn['f' + r] = el; notice = (r === 'b' ? '🐻 Gấu' : '🐯 Hổ') + ' về đích!'; noticeTime = 1.2; }
      }
      over = mn.fb >= 0 && mn.ft >= 0;
    }
    if (k === 'floor') {   // rơi khỏi ô băng → ra ghế chờ, chốt giờ trụ
      for (const [p, r, bench] of [[bear, 'b', 30], [tiger, 't', 880]]) {
        if (mn['o' + r] >= 0 || p.dead || p.y + p.h < ground + 30) continue;
        mn['o' + r] = el; miniPlace(p, m.arena + bench); notice = (r === 'b' ? '🐻 Gấu' : '🐯 Hổ') + ' rơi khỏi sàn băng, ra ghế chờ!'; noticeTime = 1.2;
      }
      mn.sb = Math.floor((mn.ob >= 0 ? mn.ob : el) + 1e-9); mn.st = Math.floor((mn.ot >= 0 ? mn.ot : el) + 1e-9);
      over = mn.ob >= 0 && mn.ot >= 0;
    }
    if (k === 'survival') {
      if ((mn.wt -= dt) <= 1e-9) {
        if (mn.wp === 0) { mn.wp = 1; mn.wt = m.warn ?? .9; } else if (mn.wp === 1) { mn.wp = 2; mn.wt = m.fall ?? .45; } else { mn.wp = 0; mn.wt = m.rest ?? .6; mn.wv++; }
      }
      if (mn.wp === 2 && 1 - mn.wt / (m.fall ?? .45) >= .55) {   // đá đã xuống tới tầm người: đứng trong làn đang rơi thì ra ghế
        const lanes = m.waves[mn.wv % m.waves.length];
        for (const [p, r, side, bench] of [[bear, 'b', m.lanesB, m.bench[0]], [tiger, 't', m.lanesT, m.bench[1]]]) {
          if (mn['o' + r] >= 0 || p.dead) continue;
          const cx = p.x + p.w / 2;
          if (lanes.some((n) => cx >= m.arena + side[n][0] && cx <= m.arena + side[n][0] + side[n][1])) { mn['o' + r] = el; miniPlace(p, m.arena + bench); notice = (r === 'b' ? '🐻 Gấu' : '🐯 Hổ') + ' trúng đá, ra ghế chờ!'; noticeTime = 1.2; }
        }
      }
      mn.sb = Math.floor((mn.ob >= 0 ? mn.ob : el) + 1e-9); mn.st = Math.floor((mn.ot >= 0 ? mn.ot : el) + 1e-9);
      over = mn.ob >= 0 && mn.ot >= 0;
    }
    const exitB = m.exit ? [m.exit.x, m.exit.w] : m.exits && m.exits[0], exitT = m.exit ? exitB : m.exits && m.exits[1];
    if (exitB && inRect(bear, m.arena + exitB[0], exitB[1]) && inRect(tiger, m.arena + exitT[0], exitT[1])) { if ((mn.hold += dt) >= EXIT_T - 1e-9) { miniAbort('exit'); return; } } else mn.hold = 0;
    if ((mn.t -= dt) > 1e-9 && !over) return;
    mn.ph = 'end'; mn.t = END_T;
    let pb, pt, rec, wb = 0, wt = 0;
    if (k === 'coin') { const pts = m.coin ?? 10; pb = mn.sb * pts; pt = mn.st * pts; rec = { b: mn.sb, t: mn.st, solo: soloRun ? 1 : 0 }; wb = mn.sb; wt = mn.st; }
    else if (k === 'memory') {
      const pts = m.pts ?? 50, cb = mn.cb === 1, ct = mn.ct === 1;
      pb = cb ? pts : 0; pt = ct ? pts : 0; rec = { b: cb ? 1 : 0, t: ct ? 1 : 0, fb: mn.fb, ft: mn.ft, solo: soloRun ? 1 : 0 };
      if (cb !== ct) { wb = cb ? 1 : 0; wt = ct ? 1 : 0; } else if (cb && Math.abs(mn.fb - mn.ft) > (m.tie ?? 1.5)) { wb = mn.fb < mn.ft ? 1 : 0; wt = 1 - wb; }
    } else if (k === 'race') {
      const pts = m.pts ?? 10, done = (x) => x >= 0;
      pb = mn.sb * pts + (done(mn.fb) ? (m.fin ?? 20) : 0); pt = mn.st * pts + (done(mn.ft) ? (m.fin ?? 20) : 0);
      rec = { b: mn.sb, t: mn.st, fb: mn.fb, ft: mn.ft, solo: soloRun ? 1 : 0 };
      if (done(mn.fb) && done(mn.ft)) { if (Math.abs(mn.fb - mn.ft) > 1e-9) { wb = mn.fb < mn.ft ? 1 : 0; wt = 1 - wb; } }
      else if (done(mn.fb) !== done(mn.ft)) { wb = done(mn.fb) ? 1 : 0; wt = 1 - wb; }
      else if (mn.sb !== mn.st) { wb = mn.sb > mn.st ? 1 : 0; wt = 1 - wb; }
    } else {
      const pts = m.pts ?? 5, sb = mn.ob >= 0 ? mn.ob : total, st = mn.ot >= 0 ? mn.ot : total;
      pb = Math.floor(sb + 1e-9) * pts; pt = Math.floor(st + 1e-9) * pts; rec = { b: Math.floor(sb + 1e-9), t: Math.floor(st + 1e-9), sb, st, solo: soloRun ? 1 : 0 };
      if (sb !== st) { wb = sb > st ? 1 : 0; wt = 1 - wb; }
    }
    if (L.mini.alts) rec.v = mn.v;
    ledger.minis[m.id] = rec;   // chốt đúng một lần (khu có hai ván: id chung → chỉ một ván được tính)
    ledger.mini.bear += pb; ledger.mini.tiger += pt; ledger.score.bear += pb; ledger.score.tiger += pt;
    if (!soloRun && wb !== wt) ledger.wins[wb > wt ? 'bear' : 'tiger']++;
    return;
  }
  if (mn.ph === 'end' && (mn.t -= dt) <= 1e-9) { mn.ph = 'idle'; mn.t = 0; frozen = false; miniBack(); notice = 'Về lại hành trình thôi!'; noticeTime = 1.4; }
}
function pzStep(dt) {
  pzList().forEach((c, i) => {
    const s = pz[i];
    s.err = Math.max(0, s.err - dt);
    if (c.type === 'scale') {
      const who = new Set();
      s.la = pzLoad(c.a, who); s.lb = pzLoad(c.b, who);
      if (s.ok) return;
      const need = c.need ?? 3;
      if (s.la === need && s.lb === need) { s.t += dt; if (s.t >= (c.hold ?? .5) - 1e-9) pzSolve(c, s, [...who].sort()); }
      else s.t = 0;
      return;
    }
    if (c.type === 'code') s.lit = c.clues ? c.clues.reduce((m, q, j) => m | (clueOn(q) ? 1 << j : 0), 0) : !!c.clue && clueOn(c.clue);   // bảng mã sáng khi vai được giao đứng đọc (nhiều bia: mỗi bia một bit)
    if (c.type === 'memory') {
      const on = [bear, tiger].some((p) => feetAt(p, c.show, c.show.y ?? ground));
      if (on && !s.lit) s.t = c.time ?? 4;   // bước lên đá: hiện chuỗi (xem lại bao nhiêu lần cũng được)
      else s.t = Math.max(0, s.t - dt);
      s.lit = on;
    }
    for (const p of [bear, tiger]) {   // Gấu xét trước Hổ: hai người bước vào hai nút trong cùng tick thì thứ tự nhập luôn như nhau
      const k = pzPad(c, p), key = p === bear ? 'pb' : 'pt', prev = s[key];
      s[key] = k;
      if (s.ok || k < 0 || k === prev) continue;
      if ((c.input || 'any') !== 'any' && c.input !== pzRole(p)) continue;   // nút chỉ nhận vai được phép nhập
      s.in += k; s.by += p === bear ? 'b' : 't'; s.err = 0;
      if (s.in.length < c.seq.length) continue;
      if ([...s.in].every((d, j) => c.pads[+d].sym === c.seq[j])) pzSolve(c, s, [...s.by].map((r) => (r === 'b' ? 'bear' : 'tiger')));
      else { s.in = ''; s.by = ''; s.err = .9; notice = c.wrong || 'Sai thứ tự rồi, thử lại nhé!'; noticeTime = 1.4; }
    }
  });
}

// =====================================================================
// Obstacle System (v0.5.1) — L.obstacles = [{ type, ... }]. Dữ liệu cấu hình: xem docs/OBSTACLES.md.
// Trạng thái của obstacle i nằm trong obs[i] (chỉ số và boolean, không có mảng lồng) → snapshot, Retry Checkpoint, Online.
// Mọi thời gian đếm bằng dt của tick (không setTimeout/Date.now), không có random: server và client cho ra cùng kết quả.
// Bệ (mover, counter, seesaw, fragile) là bục MỘT CHIỀU như L.plat: đáp từ trên, nhảy xuyên từ dưới, không chặn ngang.
// =====================================================================
const OB_W = { bear: 3, tiger: 1 };   // trọng lượng cho đối trọng / bập bênh: Gấu 3, Hổ 1, Gấu cõng Hổ 4
const LAUNCH_MAX = 900;               // bập bênh: vận tốc phóng tối đa (giới hạn cấu hình `launch`)
const WIND_UP_MAX = 330;              // gió dọc: gió không đẩy lên nhanh hơn mức này
let obs = [];
const OB = {};
function obCfg() { if (obMemo.L !== L || obMemo.pv !== pv) obMemo = { L, pv, a: (L.obstacles || []).map(vv) }; return obMemo.a; }
function obType(c) { const t = OB[c.type]; if (!t) throw Error('Obstacle không hợp lệ: ' + c.type); return t; }
function toward(v, to, d) { return v < to ? Math.min(to, v + d) : Math.max(to, v - d); }
function obKey(i, k) { return i * 8 + k; }   // p.on: bệ đang đứng = obstacle i, phần k (−1: không đứng trên obstacle)
function obRiders(i, k) {   // người đứng trên phần k của obstacle i. Hổ đang ngồi trên đầu Gấu đi theo Gấu (không tính riêng, không chở hai lần)
  const q = obKey(i, k), out = [];
  if (!bear.dead && bear.on === q) out.push(bear);
  if (!tiger.dead && !riding && tiger.on === q) out.push(tiger);
  return out;
}
function obWeight(p) { return p === bear ? OB_W.bear + (riding && !tiger.dead ? OB_W.tiger : 0) : OB_W.tiger; }
function obLoad(i, k) { return obRiders(i, k).reduce((w, p) => w + obWeight(p), 0) + (obCfg()[i].cargo ? boxAll().filter((b) => b.on === obKey(i, k)).length * PZ_W.box + [bear, tiger].reduce((w, p) => { const b = cargoUnder(p); return b && b.on === obKey(i, k) ? w + obWeight(p) : w; }, 0) : 0); }   // bè chở thùng (World 4, `cargo`): mỗi thùng nặng 2
// Bè chở thùng (World 4): mover có `cargo` là mặt đỡ của hộp; hộp nằm trên bè (tâm hộp trong bè) có b.on = obKey → đi theo bè, tính vào tải. Màn không có `cargo`: hộp không có khóa `on`.
function cargoLvl() { return obCfg().some((c) => c.cargo); }
function cargoUnder(p) { return p.dead || !p.grounded || p.on >= 0 || (p === tiger && riding) ? null : boxAll().find((b) => b.on >= 0 && onTop(p, b)) || null; }   // thùng nằm trên bè mà p đang đứng lên: đi theo bè và tính vào tải như đứng thẳng trên bè
function onTop(p, q) { return !p.dead && p.grounded && !(p === tiger && riding) && Math.abs(p.y + p.h - q.y) < 1.5 && p.x + p.w > q.x && p.x < q.x + q.w; }
// Bệ đi lên dy (<0): người đứng trên (kể cả Hổ trên đầu Gấu) có bị ép vào tường/trần không? Có thì bệ dừng tại chỗ — không nghiền, không đẩy vào vật rắn.
function obCanLift(i, k, dy) {
  if (dy >= 0) return true;
  const so = solids();
  return obRiders(i, k).every((p) => {
    const b = p === bear && riding && !tiger.dead ? { x: bear.x, y: tiger.y, w: bear.w, h: bear.y + bear.h - tiger.y } : p, m = { x: b.x, y: b.y + dy, w: b.w, h: b.h };
    return !so.some((a) => overlap(m, a) && !overlap(b, a));
  });
}
function obSurfaces() { const a = []; obCfg().forEach((c, i) => { const t = OB[c.type]; if (t.surfaces && obs[i]) t.surfaces(c, obs[i], i, a); }); return a; }
function obUpdate(dt) { obCfg().forEach((c, i) => { const t = OB[c.type]; if (t.update) t.update(c, obs[i], i, dt); }); }
function obHazard(p) { const c = obCfg(); for (let i = 0; i < c.length; i++) { const t = OB[c[i].type]; const r = t.hazard && t.hazard(c[i], obs[i], p); if (r) return r; } return null; }
function obRetry(c, saved) { const t = obType(c); if (!saved) return t.init(c); const s = { ...saved }; return t.retry ? t.retry(c, s) : s; }
// Chở người đứng trên bệ theo độ dời THỰC của bệ trong tick này (ngang qua moveX nên không xuyên tường; dọc cộng thẳng).
function carry() {
  const via = L.boxes && cargoLvl() ? [bear, tiger].map((p) => { const b = cargoUnder(p); return b ? b.on : -1; }) : null;   // trước khi thùng dời: ai đang đứng trên thùng của bè nào
  if (L.boxes && cargoLvl()) for (const b of boxAll()) if (b.on >= 0) {   // thùng trên bè đi trước người: Gấu đứng sau thùng không đẩy thùng trượt khỏi bè
    const i = b.on >> 3, c = obCfg()[i], d = c && OB[c.type].delta ? OB[c.type].delta(c, obs[i], b.on & 7) : null;
    if (!d) { b.on = -1; continue; }
    b.x += d[0]; b.y += d[1];
  }
  for (const p of [bear, tiger]) {
    const on = p.on < 0 && via ? via[p === bear ? 0 : 1] : p.on;
    if (p.dead || on < 0 || (p === tiger && riding)) continue;
    const i = on >> 3, c = obCfg()[i], d = c && OB[c.type].delta ? OB[c.type].delta(c, obs[i], on & 7) : null;
    if (!d) { p.on = -1; continue; }   // bệ không còn (sàn vỡ): rơi theo vật lý thường
    const x0 = p.x;
    if (d[0]) moveX(p, d[0]);
    if (d[1]) p.y += d[1];
    if (p.motion) p.motion.x += p.x - x0;   // animation: bị chở không phải tự bước
  }
}
// Gấu tiếp đất bằng Ground Slam: bập bênh (nếu dậm vào một đầu) và sàn dễ vỡ có cờ slam.
function obSlam(p) {
  const fy = p.y + p.h;
  obCfg().forEach((c, i) => {
    const s = obs[i];
    if (c.type === 'seesaw' && (p.on === obKey(i, 0) || p.on === obKey(i, 1))) s.snap = p.on & 7;
    if (c.type === 'fragile' && c.slam !== false && !c.safe && s.ph === 0 && Math.abs(c.y - fy) < 1.5 && p.x + p.w > c.x && p.x < c.x + c.w) { fragileBreak(s); if (c.sink) kill(p, c.sinkMsg || 'Ván chìm xuống nước!'); else { notice = 'Gấu dậm vỡ sàn gỗ!'; noticeTime = 1.5; } }
  });
}
// Gió: vận tốc đẩy ngang (px/s) và gia tốc dọc (px/s²) lên một nhân vật. Gấu chịu bearK (mặc định 0,25). Hổ đứng sau lưng Gấu (phía cuối gió) thì được che.
function windAt(p) {
  let vx = 0, ay = 0;
  obCfg().forEach((c, i) => {
    if (c.type !== 'wind' || !obs[i] || !obs[i].on || !overlap(p, c)) return;
    const k = p === bear ? (c.bearK ?? .25) : windShield(c) ? 0 : 1;
    vx += (c.fx || 0) * k; ay += (c.fy || 0) * k;
  });
  return [vx, ay];
}
function windShield(c) {
  if (bear.dead || c.shield === false || !overlap(bear, c)) return false;
  const reach = c.reach ?? 260, bx = bear.x + bear.w / 2, tx = tiger.x + tiger.w / 2, by = bear.y + bear.h / 2, ty = tiger.y + tiger.h / 2;
  if (c.fx) { const up = c.fx > 0 ? tx - bx : bx - tx; return up > 0 && up < reach && tiger.y < bear.y + bear.h && tiger.y + tiger.h > bear.y; }
  if (c.fy) { const up = c.fy < 0 ? by - ty : ty - by; return up > 0 && up < reach && tiger.x < bear.x + bear.w && tiger.x + tiger.w > bear.x; }
  return false;
}

// ---- 01–04 · mover: bệ chạy giữa hai điểm a → b (ngang, dọc hoặc chéo) ----
// mode 'auto' (03): tự chạy qua lại, dừng `dwell` giây ở hai đầu · 'hold' (04): `on` đúng thì về b, sai thì về a (release 'return') hoặc đứng lại ('stop'),
// đổi hướng luôn báo trước `warn` giây · 'call' (01, 02): sườn lên của `toA`/`toB` gọi bệ về đầu đó; `ride`: có người bước lên bệ đang đỗ thì sau `ride` giây bệ tự sang đầu kia.
function moverPos(c, s) { s.x = c.a[0] + (c.b[0] - c.a[0]) * s.t; s.y = c.a[1] + (c.b[1] - c.a[1]) * s.t; }
OB.mover = {
  init(c) {
    const t = c.start || 0, s = { t, goal: c.mode === 'auto' ? 1 - t : t, wait: c.mode === 'auto' ? (c.delay ?? c.dwell ?? 1) : 0, warn: 0, want: t, occ: false, board: 0, ea: false, eb: false, blk: false, out: t >= 1, x: 0, y: 0, px: 0, py: 0 };
    moverPos(c, s); s.px = s.x; s.py = s.y;
    if (c.max !== undefined) Object.assign(s, { sk: 0, gone: 0 });   // bệ nổi (World 3): chịu tối đa `max` tải, quá tải thì chìm
    return s;
  },
  update(c, s, i, dt) {
    s.px = s.x; s.py = s.y;
    if (c.max !== undefined && moverSink(c, s, i, dt)) return;
    const occ = obRiders(i, 0).length > 0;
    if (c.lock && cond(c.lock)) { s.board = 0; s.blk = false; s.out = s.t >= 1; return; }   // `lock` (World 3): đúng → bệ đứng yên tại chỗ
    if (c.mode === 'auto') {
      if (s.wait > 0) s.wait = Math.max(0, s.wait - dt);
      else if (s.t === s.goal) s.goal = 1 - s.goal;
    } else if (c.mode === 'hold') {
      const want = cond(c.on) ? 1 : c.release === 'stop' ? -1 : 0;
      if (want !== s.want) { s.want = want; s.warn = c.warn ?? BRIDGE_WARN; }   // nhả/giữ nút: báo trước rồi mới đổi hướng
      if (s.warn > 0 && (s.warn -= dt) <= 0) { s.warn = 0; s.goal = want < 0 ? s.t : want; }
    } else {
      const a = !!(c.toA && cond(c.toA)), b = !!(c.toB && cond(c.toB));
      if (a && !s.ea) s.goal = 0;
      if (b && !s.eb) s.goal = 1;
      s.ea = a; s.eb = b;
      if (c.ride) {
        const parked = s.t === s.goal && (s.t === 0 || s.t === 1);
        if (!occ || !parked) s.board = 0;
        else if (!s.occ) s.board = c.ride;
        else if (s.board > 0 && (s.board -= dt) <= 0) { s.board = 0; s.goal = 1 - s.t; }
      }
    }
    if (s.t !== s.goal && !(c.mode === 'auto' && s.wait > 0)) {
      const len = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]) || 1, nt = toward(s.t, s.goal, (c.speed || 90) * dt / len);
      if (obCanLift(i, 0, (c.b[1] - c.a[1]) * (nt - s.t))) {
        s.t = nt; s.blk = false;
        if (c.mode === 'auto' && s.t === s.goal) s.wait = c.dwell ?? 1;
      } else s.blk = true;
    }
    moverPos(c, s); s.occ = occ; s.out = s.t >= 1;
  },
  surfaces(c, s, i, a) { if (!s.gone) a.push({ x: s.x, y: s.y, w: c.w, h: c.h || 14, py: s.py, oi: i, part: 0 }); },
  delta(c, s) { return s.gone ? null : [s.x - s.px, s.y - s.py]; },
  retry(c, s) { s.warn = 0; s.board = 0; s.blk = false; s.ea = s.eb = false; s.px = s.x; s.py = s.y; if (c.max !== undefined) { s.sk = 0; s.gone = 0; } return s; },
};
// Bệ nổi quá tải (World 3, mover có `max`): tải > max liên tục `sinkT` giây (mặc định 0,8; có báo trước) → bệ chìm, người trên bệ rơi xuống hồ.
// Sau `back` giây (mặc định 2,5) bệ nổi lại ở đầu `home` (mặc định a) — không chìm vĩnh viễn. Trả true khi bệ đang chìm (không chạy tiếp).
function moverSink(c, s, i, dt) {
  if (s.gone > 0) {
    if ((s.gone = Math.max(0, s.gone - dt)) <= 0) { s.t = s.goal = s.want = c.home ?? 0; s.board = 0; s.warn = 0; moverPos(c, s); s.px = s.x; s.py = s.y; }
    s.out = s.t >= 1; return true;
  }
  if (obLoad(i, 0) > c.max) {
    if (!s.sk) { notice = c.kind === 'raft' ? 'Bè quá tải, sắp chìm!' : 'Bệ băng quá tải, sắp chìm!'; noticeTime = 1.2; }
    if ((s.sk += dt) >= (c.sinkT ?? .8) - 1e-9) { s.sk = 0; s.gone = c.back ?? 2.5; s.out = s.t >= 1; notice = c.kind === 'raft' ? 'Bè chìm rồi!' : 'Bệ băng chìm rồi!'; noticeTime = 1.4; return true; }
  } else s.sk = 0;
  return false;
}

// ---- 09 · counter: hai bệ nối dây, tải bên nào nặng thì bên đó xuống, bên kia lên ----
// a/b: {x, w, y, d}: y = độ cao khi t = 0, d = quãng đi cho mỗi đơn vị t (A xuống, B lên khi t tăng). t ∈ [min, 1]; tải bằng nhau → về t = 0 (cân bằng).
// Đi thẳng tới đích với tốc độ cố định rồi dừng hẳn: không dao động. `lock`: biểu thức chốt (đúng thì đứng yên).
function counterPos(c, s) { s.ya = c.a.y + s.t * c.a.d; s.yb = c.b.y - s.t * c.b.d; }
OB.counter = {
  init(c) { const s = { t: c.start || 0, ya: 0, yb: 0, pya: 0, pyb: 0, lock: false, blk: false, out: false }; counterPos(c, s); s.pya = s.ya; s.pyb = s.yb; s.out = s.t >= 1; return s; },
  update(c, s, i, dt) {
    s.pya = s.ya; s.pyb = s.yb;
    s.lock = !!(c.lock && cond(c.lock));
    if (!s.lock) {
      const d = obLoad(i, 0) - obLoad(i, 1), goal = d > 0 ? 1 : d < 0 ? (c.min ?? -1) : 0;
      const nt = toward(s.t, goal, (c.speed || 80) * dt / (Math.max(c.a.d, c.b.d) || 1));
      if (nt !== s.t) {
        if (obCanLift(i, 0, (nt - s.t) * c.a.d) && obCanLift(i, 1, -(nt - s.t) * c.b.d)) { s.t = nt; s.blk = false; } else s.blk = true;
      }
    }
    counterPos(c, s); s.out = s.t >= 1;
  },
  surfaces(c, s, i, a) { const h = c.h || 14; a.push({ x: c.a.x, y: s.ya, w: c.a.w, h, py: s.pya, oi: i, part: 0 }, { x: c.b.x, y: s.yb, w: c.b.w, h, py: s.pyb, oi: i, part: 1 }); },
  delta(c, s, k) { return [0, k === 0 ? s.ya - s.pya : s.yb - s.pyb]; },
  retry(c, s) { s.pya = s.ya; s.pyb = s.yb; s.blk = false; return s; },
};

// ---- 10 · seesaw: bập bênh hai nửa (trái: phần 0, phải: phần 1), tâm x, mặt ở độ cao y khi cân, lệch ±amp ----
// Bình thường nghiêng chậm theo tải (drift/giây). Gấu Ground Slam xuống một nửa đang KHÔNG ở dưới → nửa đó sập xuống ngay, Hổ đứng ở nửa kia bị phóng lên
// với vận tốc `launch` (≤ LAUNCH_MAX). Nửa đã ở dưới thì Slam không phóng → không phóng liên tục. Nửa kia bị trần chặn thì không bật.
function seesawPos(c, s) { s.yl = c.y + s.tilt * c.amp; s.yr = c.y - s.tilt * c.amp; }
OB.seesaw = {
  init(c) { const s = { tilt: c.start || 0, yl: 0, yr: 0, pyl: 0, pyr: 0, snap: -1, fx: 0, out: false }; seesawPos(c, s); s.pyl = s.yl; s.pyr = s.yr; return s; },
  update(c, s, i, dt) {
    s.pyl = s.yl; s.pyr = s.yr; s.fx = Math.max(0, s.fx - dt);
    if (s.snap >= 0) {
      const k = s.snap, g = k === 0 ? 1 : -1, o = 1 - k;
      s.snap = -1;
      if (s.tilt * g < .5) {
        const launch = !tiger.dead && !riding && tiger.grounded && tiger.on === obKey(i, o), old = s.tilt;
        s.tilt = g; seesawPos(c, s);
        if (!obCanLift(i, o, o === 0 ? s.yl - s.pyl : s.yr - s.pyr)) { s.tilt = old; seesawPos(c, s); }
        else if (launch) {
          tiger.y = (o === 0 ? s.yl : s.yr) - tiger.h; tiger.vy = -Math.min(LAUNCH_MAX, c.launch || 760);
          tiger.grounded = false; tiger.on = -1; tiger.coyote = 0; tiger.jumpBuffer = 0; tiger.aj = 0; tiger.ad = 0;   // còn nguyên nhảy kép và Dash trên không
          s.fx = .6; notice = 'Bập bênh phóng Hổ lên!'; noticeTime = 1.2;
        }
      }
    } else {
      const d = obLoad(i, 0) - obLoad(i, 1);
      if (d) {
        const nt = toward(s.tilt, d > 0 ? 1 : -1, (c.drift ?? 1.5) * dt), dy = (nt - s.tilt) * c.amp;
        if (obCanLift(i, 0, dy) && obCanLift(i, 1, -dy)) s.tilt = nt;
      }
    }
    seesawPos(c, s); s.out = s.fx > 0;
  },
  surfaces(c, s, i, a) { const h = c.h || 12, half = c.len / 2; a.push({ x: c.x - half, y: s.yl, w: half, h, py: s.pyl, oi: i, part: 0 }, { x: c.x, y: s.yr, w: half, h, py: s.pyr, oi: i, part: 1 }); },
  delta(c, s, k) { return [0, k === 0 ? s.yl - s.pyl : s.yr - s.pyr]; },
  retry(c, s) { s.snap = -1; s.fx = 0; s.pyl = s.yl; s.pyr = s.yr; s.out = false; return s; },
};

// ---- 07 · fragile: sàn nguyên (ph 0) → nứt dần khi có người đứng (k 0→1; Gấu `bear` giây, Hổ `tiger` giây, cõng nhau cộng lại) → sập (ph 1, 0,35 s)
// → mất (ph 2) → mọc lại sau `regrow` giây khi không ai chắn chỗ (0 = không mọc lại, chỉ Retry). `slam` (mặc định true): Ground Slam phá ngay.
// `sink` (World 4): ván vỡ khi Gấu đang đứng (nứt hết hoặc dậm vỡ) thì Gấu chìm theo (kill, `sinkMsg`), không rơi xuống tầng ván bên dưới.
function fragileBreak(s) { s.ph = 1; s.t = .35; s.k = 1; }
// `probe` (World 3): ô băng "dò được": Hổ đứng lên một lần thì lộ ô chắc / mỏng (pr giữ tới hết lượt, chỉ để vẽ; luật vỡ không đổi).
OB.fragile = {
  init(c) { const s = { k: 0, ph: 0, t: 0, out: false }; if (c && c.probe) s.pr = false; return s; },
  update(c, s, i, dt) {
    if (c.probe && !s.pr && s.ph === 0 && onTop(tiger, c)) s.pr = true;
    if (s.ph === 0) {
      const tb = c.bear ?? .8, tt = c.tiger ?? 2.5;
      let r = 0;
      const lt = c.light ? 0 : 1 / tt;   // light (World 3): băng chịu được Hổ, chỉ Gấu (và hộp, nếu có `box`) làm nứt
      if (onTop(bear, c)) r += 1 / tb + (riding && !tiger.dead ? lt : 0);
      if (onTop(tiger, c)) r += lt;
      if (c.box) for (const b of boxAll()) if (Math.abs(b.y + b.h - c.y) < 1.5 && b.x + b.w > c.x && b.x < c.x + c.w) r += 1 / c.box;
      if (c.safe) r = 0;
      if (r) s.k = Math.min(1, s.k + r * dt);
      if (s.k >= 1) { if (c.sink && onTop(bear, c)) kill(bear, c.sinkMsg || 'Ván chìm xuống nước!'); fragileBreak(s); dropOff({ x: c.x, y: c.y, w: c.w }); }   // sink (World 4): ván sai chìm cùng Gấu, không rơi xuống tầng dưới
    } else if (s.ph === 1) { if ((s.t -= dt) <= 0) { s.ph = 2; s.t = c.regrow ?? 4; } }
    else if (c.regrow !== 0 && (s.t = Math.max(0, s.t - dt)) <= 0) {
      const box = { x: c.x, y: c.y - 2, w: c.w, h: (c.h || 16) + 2 };
      if (![bear, tiger].some((p) => !p.dead && overlap(p, box))) { s.ph = 0; s.k = 0; }
    }
    s.out = s.ph !== 0;
  },
  surfaces(c, s, i, a) { if (s.ph === 0) a.push({ x: c.x, y: c.y, w: c.w, h: c.h || 16, oi: i, part: 0 }); },
  delta(c, s) { return s.ph === 0 ? [0, 0] : null; },
  retry(c, s) { const o = OB.fragile.init(c); if (c.probe) o.pr = !!s.pr; return o; },
};

// ---- 05 · spikes: chông trên đoạn {x, w, y?}. `down`: biểu thức (đúng → thu chông) hoặc `cycle: [giây bật, giây thu]`, `delay` lệch pha.
// Trước khi bật lại luôn báo trước `warn` giây (ph 2: rung, ló đầu). Chỉ nguy hiểm khi bật HẲN (ph 0, k = 1).
OB.spikes = {
  init(c) { return { k: 1, ph: 0, t: c.cycle ? (c.delay ?? c.cycle[0]) : 0, out: false }; },
  update(c, s, i, dt) {
    const W = c.warn ?? .6;
    if (c.down) {
      if (cond(c.down)) s.ph = 1;
      else if (s.ph === 1) { s.ph = 2; s.t = W; }
      else if (s.ph === 2 && (s.t -= dt) <= 0) { s.ph = 0; s.t = 0; }
    } else if (c.cycle && (s.t -= dt) <= 0) {
      if (s.ph === 0) { s.ph = 1; s.t = c.cycle[1]; } else if (s.ph === 1) { s.ph = 2; s.t = W; } else { s.ph = 0; s.t = c.cycle[0]; }
    }
    s.k = s.ph === 0 ? toward(s.k, 1, dt / .1) : toward(s.k, 0, dt / .12);
    s.out = s.k <= 0;
  },
  hazard(c, s, p) { const y = c.y ?? ground; return s.ph === 0 && s.k >= 1 && p.y + p.h > y - 13 && p.y < y && p.x + p.w > c.x + 8 && p.x < c.x + c.w - 8 ? 'Chạm chông!' : null; },
  retry(c) { return OB.spikes.init(c); },
};

// ---- 06 · rocks: đá rơi theo chu kỳ cố định: nghỉ `rest` → báo trước `warn` (bóng + bụi) → rơi (gia tốc g) → vỡ 0,35 s → nghỉ.
// lanes: x tâm từng làn; pattern: các làn rơi ở mỗi chu kỳ (lặp lại), không random. Đá dừng ở mặt tĩnh cao nhất dưới làn (nền, bục, tường) → mái che là chỗ trú.
// Chỉ có hitbox khi đang rơi và chưa chạm đất; hitbox trùng hình viên đá.
// Phần tĩnh (nền gốc, bục, đồi, tường không điều kiện) chỉ phụ thuộc màn (+ cần gạt khi có vực `pit`) nên nhớ lại theo màn; nền đấu trường mini game
// có thể biến mất (Floor is lava) nên luôn tính lại. Kết quả = min như cũ (thứ tự không đổi kết quả). Multiplayer Smoothness v2: đây từng là ~40% CPU một tick ở World 2.
let rsL = null, rsC = new Map();
function rockStop(c, x) {
  const S = c.size || 34, x0 = x - S / 2, x1 = x + S / 2, top = c.top ?? 0;
  if (rsL !== L) { rsL = L; rsC = new Map(); }
  const key = S + '|' + top + '|' + x + '|' + (L.pit && !L.floors && leverOn ? 1 : 0);
  let y = rsC.get(key);
  const take = (q) => { if (q.x < x1 && q.x + q.w > x0 && q.y > top && q.y < y) y = q.y; };
  if (y === undefined) {
    y = H + 60;
    baseFloors().forEach(take); (L.plat || []).forEach(take);
    if (L.terrain) { const g = trSup(x0, S); if (g && g.y > top && g.y < y) y = g.y; }   // đá dừng trên mặt đồi
    (L.walls || []).forEach((q) => { if (!q.on) take(q); });
    rsC.set(key, y);
  }
  if (L.mini) for (const m of miniAll()) miniFloors(m).forEach(take);
  return y;
}
function rockLanes(c, s) { return c.pattern ? c.pattern[s.cyc % c.pattern.length] : c.lanes.map((_, j) => j); }
function rockY(c, s, j) { return Math.min(s.ry, rockStop(c, c.lanes[j]) - (c.size || 34)); }
OB.rocks = {
  init(c) { return { ph: 0, t: c.delay ?? c.rest ?? 1.4, cyc: 0, ry: c.top ?? 0, vy: 0, out: false }; },
  update(c, s, i, dt) {
    if (c.stop && s.ph === 0 && cond(c.stop)) { s.out = false; return; }   // `stop` (World 2 v2): tín hiệu đúng → cụm đá dừng ở pha nghỉ (đợt đang rơi vẫn rơi hết)
    if (s.ph === 2) {
      s.vy += (c.g || 1400) * dt; s.ry += s.vy * dt;
      if (rockLanes(c, s).every((j) => s.ry >= rockStop(c, c.lanes[j]) - (c.size || 34))) { s.ph = 3; s.t = .35; }
    } else if ((s.t -= dt) <= 0) {
      if (s.ph === 0) { s.ph = 1; s.t = c.warn ?? 1; }
      else if (s.ph === 1) { s.ph = 2; s.t = 0; s.ry = c.top ?? 0; s.vy = 0; }
      else { s.ph = 0; s.t = c.rest ?? 1.4; s.cyc++; }
    }
    s.out = s.ph === 2;
  },
  hazard(c, s, p) {
    if (s.ph !== 2) return null;
    const S = c.size || 34;
    for (const j of rockLanes(c, s)) {
      const y = rockY(c, s, j);
      if (s.ry < rockStop(c, c.lanes[j]) - S && overlap(p, { x: c.lanes[j] - S / 2 + 3, y: y + 3, w: S - 6, h: S - 6 })) return 'Đá rơi trúng!';
    }
    return null;
  },
  retry(c) { return OB.rocks.init(c); },
};

// ---- 08 · tgate: cửa hẹn giờ {x, y?, w?, h?}. `open` đúng → mở và nạp đầy `time` giây; rời nút thì đếm ngược.
// Hết giờ chỉ đóng khi không ai đứng trong khung cửa (không kẹp, không đẩy người vào tường). Khi đóng là vật rắn: không xuyên kể cả Dash.
function gateRect(c) { const y = c.y ?? 0; return { x: c.x, y, w: c.w ?? 26, h: c.h ?? ground - y }; }
OB.tgate = {
  init() { return { t: 0, open: false, out: false }; },
  update(c, s, i, dt) {
    if (c.open && cond(c.open)) { s.t = c.time ?? 4; s.open = true; }
    else if (s.t > 0) s.t = Math.max(0, s.t - dt);
    if (s.open && s.t <= 0) { const r = gateRect(c); if (![bear, tiger].some((p) => !p.dead && overlap(p, r))) s.open = false; }
    s.out = s.open;
  },
  solids(c, s, a) { if (!s.open) a.push(gateRect(c)); },
  retry(c) { return OB.tgate.init(c); },
};

// ---- 11 · wind: vùng gió {x, y, w, h, fx, fy}. fx: px/s đẩy ngang; fy: px/s² (âm = gió thổi lên). Bật theo `on` (biểu thức), `cycle: [bật, tắt]` hoặc luôn bật.
// Gấu chịu bearK (0,25); Hổ được Gấu che khi đứng sau Gấu (trong `reach` px); Hổ ngồi trên đầu Gấu không chịu gió; Dash không bị gió đổi tầm.
OB.wind = {
  init(c) { return { on: !c.on, t: c.cycle ? (c.delay ?? c.cycle[0]) : 0, out: !c.on }; },
  update(c, s, i, dt) {
    if (c.on) s.on = cond(c.on);
    else if (c.cycle && (s.t -= dt) <= 0) { s.on = !s.on; s.t = s.on ? c.cycle[0] : c.cycle[1]; }
    s.out = s.on;
  },
  retry(c) { return OB.wind.init(c); },
};

// ---- 12 · flood: nước dâng trong đoạn {x, w}. Sườn lên của `trigger` → báo trước `warn` giây → dâng `rise` px/s từ `low` lên `high`
// → giữ `hold` giây (0 = giữ mãi) → rút `drain` px/s về `low`. Sườn lên của `valve` (van xả) rút nước ngay. Nước nông theo luật cũ (Hổ chạm là ngã);
// sâu hơn `deep` × chiều cao Gấu (0,72) thì Gấu cũng gặp nạn. Nhân vật tính theo tâm ngang trong vùng.
OB.flood = {
  init(c) { return { lv: c.low ?? ground, ph: 0, t: 0, et: false, ev: false, out: false }; },
  update(c, s, i, dt) {
    const low = c.low ?? ground, trig = !!(c.trigger && cond(c.trigger)), valve = !!(c.valve && cond(c.valve));
    if (trig && !s.et && s.ph === 0) { s.ph = 1; s.t = c.warn ?? 1.5; notice = 'Nước sắp dâng!'; noticeTime = 1.5; }
    if (valve && !s.ev && s.ph >= 1 && s.ph <= 3) { s.ph = 4; notice = 'Đã mở van xả!'; noticeTime = 1.2; }
    s.et = trig; s.ev = valve;
    if (s.ph === 1 && (s.t -= dt) <= 0) { s.ph = 2; s.t = 0; }
    if (s.ph === 2 && (s.lv = toward(s.lv, c.high, (c.rise ?? 20) * dt)) === c.high) { s.ph = 3; s.t = c.hold ?? 8; }
    else if (s.ph === 3 && c.hold !== 0 && (s.t -= dt) <= 0) s.ph = 4;
    if (s.ph === 4 && (s.lv = toward(s.lv, low, (c.drain ?? 60) * dt)) === low) s.ph = 0;
    s.out = s.ph !== 0;
  },
  hazard(c, s, p) {
    const cx = p.x + p.w / 2;
    if (cx < c.x || cx > c.x + c.w) return null;
    const depth = p.y + p.h - s.lv;
    if (p === tiger && depth > 4) return 'Hổ rơi xuống nước!';
    if (p === bear && depth > p.h * (c.deep ?? .72)) return 'Nước sâu quá!';
    return null;
  },
  retry(c) { return OB.flood.init(c); },
};

// ---- World 4 · tank: mực nước điều khiển được trong đoạn {x, w}. lv tiến về `high` khi `fill` đúng, về `low` khi `drain` đúng (xả ưu tiên hơn nạp);
// không cái nào đúng: theo `cycle: [giây thấp, giây cao]` (tự lên xuống, báo trước `warn` giây trước khi dâng), hoặc `rest` ('low' | 'high'), hoặc đứng yên.
// need / fillNeed: biểu thức liên động bắt buộc để xả / nạp (thiếu → không đổi mực nước, báo `needMsg` / `fillMsg`). float: {x?, w?} bệ nổi trên mặt nước (mặt bệ = lv − 6, chở người như bệ;
// nước không dâng khi bệ sẽ ép người vào trần). Nguy hiểm như flood (Hổ ngập > 4 px, Gấu > deep·cao; đứng trên bệ nổi thì an toàn) trừ khi `safe`.
// out: mực nước đã tới `high` (hoặc tới `low` nếu outAt 'low'). Trạng thái phẳng (số / boolean) → snapshot, Retry, Online như obstacle cũ.
function tankOut(c, s) { return Math.abs(s.lv - (c.outAt === 'low' ? c.low : c.high)) < .5; }
OB.tank = {
  init(c) { const lv = c.start === 'high' ? c.high : c.low, s = { lv, plv: lv, ph: 0, t: c.cycle ? (c.delay ?? c.cycle[0]) : 0, nd: false, blk: false, out: false }; s.out = tankOut(c, s); return s; },
  update(c, s, i, dt) {
    s.plv = s.lv;
    const dr = !!(c.drain && cond(c.drain)), ok = !c.need || cond(c.need), fl = !!(c.fill && cond(c.fill)), okF = !c.fillNeed || cond(c.fillNeed);
    const bad = dr && !ok ? c.needMsg || 'Chưa xả được nước!' : fl && !okF ? c.fillMsg || 'Chưa nạp được nước!' : '';   // bấm sai thứ tự: báo một lần mỗi lần bấm
    if (bad && !s.nd) { notice = bad; noticeTime = 1.6; }
    s.nd = !!bad;
    if (c.cycle && (s.t -= dt) <= 0) {
      if (s.ph === 0) { s.ph = 1; s.t = c.warn ?? 1.5; if ([bear, tiger].some((p) => p.x + p.w > c.x - 200 && p.x < c.x + c.w + 200)) { notice = '⚠ Nước sắp dâng!'; noticeTime = 1.4; } } else if (s.ph === 1) { s.ph = 2; s.t = c.cycle[1]; } else { s.ph = 0; s.t = c.cycle[0]; }
    }
    const goal = dr && ok ? c.low : fl && okF ? c.high : c.cycle ? (s.ph === 2 ? c.high : c.low) : c.rest ? c[c.rest] : s.lv;
    if (goal !== s.lv) {
      const nl = toward(s.lv, goal, (c.speed ?? 60) * dt);
      if (!c.float || obCanLift(i, 0, nl - s.lv)) { s.lv = nl; s.blk = false; } else s.blk = true;
    }
    s.out = tankOut(c, s);
  },
  surfaces(c, s, i, a) { if (c.float) a.push({ x: c.float.x ?? c.x + 1, y: s.lv - 6, w: c.float.w ?? c.w - 2, h: 12, py: s.plv - 6, oi: i, part: 0 }); },
  delta(c, s) { return c.float ? [0, s.lv - s.plv] : null; },
  hazard(c, s, p) {
    const cx = p.x + p.w / 2;
    if (c.safe || cx < c.x || cx > c.x + c.w || (c.float && p.on === obKey(obCfg().indexOf(c), 0))) return null;
    const depth = p.y + p.h - s.lv;
    if (p === tiger && depth > 4) return 'Hổ rơi xuống nước!';
    if (p === bear && depth > p.h * (c.deep ?? .72)) return 'Nước sâu quá!';
    return null;
  },
  retry(c, s) { s.plv = s.lv; s.nd = false; s.blk = false; return s; },
};

// =====================================================================
// World 3 · Thung lũng băng giá — cơ chế mới. Mỗi loại chỉ chạy khi màn có dữ liệu tương ứng: Tutorial, World 1, World 2, Lab giữ nguyên hành vi.
// Trạng thái vẫn là số / boolean phẳng trong obs[i] → snapshot, Retry Checkpoint và Online dùng chung như các obstacle cũ. Không random, không setTimeout.
// =====================================================================
// ---- dial: nút xoay nhiều nấc {x, w, y?, n (mặc định 2), who ('any' | 'bear' | 'tiger'), start, ok (nấc cho tín hiệu ra, mặc định 1), names?}.
// BƯỚC LÊN nút (sườn lên của "đứng trên nút") → nấc kế tiếp, vòng tròn. Đứng yên không xoay lặp; xoay bao nhiêu lần cũng được (không phạt). out = (nấc === ok).
OB.dial = {
  init(c) { const v = c.start || 0; return { v, qb: false, qt: false, out: v === (c.ok ?? 1) }; },
  update(c, s) {
    const y = c.y ?? ground;
    for (const [p, k] of [[bear, 'qb'], [tiger, 'qt']]) {
      const on = feetAt(p, c, y) && ((c.who || 'any') === 'any' || c.who === pzRole(p));
      if (on && !s[k]) s.v = (s.v + 1) % (c.n || 2);
      s[k] = on;
    }
    s.out = s.v === (c.ok ?? 1);
  },
  retry(c, s) { s.qb = s.qt = false; return s; },
};
// ---- latch: chốt {on}: biểu thức đúng một lần → out giữ mãi tới hết lượt (Retry về đúng lúc lưu checkpoint). Dùng cho "cửa mở khi đủ hai dấu".
OB.latch = { init() { return { out: false }; }, update(c, s) { if (!s.out && cond(c.on)) { s.out = true; if (c.done) { notice = c.done; noticeTime = 2.4; } } } };

// ---- beam: tia sáng phản chiếu {src: [x, y, hướng], on?, mirrors: [{x, y, dial: 'o<k>' | ori}], recv: [{x, y}], range?}. Hướng: 0 phải · 1 xuống · 2 trái · 3 lên.
// Gương có hai hướng rời rạc đọc từ nút xoay `dial` (nấc 0 = '/', 1 = '\'), hoặc cố định `ori`. Tia đi thẳng tới vật gần nhất: gương (đổi hướng),
// đầu nhận (sáng), vật rắn (bị chặn). Tối đa 12 đoạn (không vòng lặp vô hạn). `on`: nguồn chỉ phát khi biểu thức đúng (mạng nối tiếp).
// Mọi đầu nhận cùng sáng trong một tick → chốt mở (out giữ tới hết lượt; xoay gương sau đó không đóng cửa lại).
// Puzzle dạng obstacle (gương, tinh thể, cầu tuyết, tuyết lở phá vách) có `id`: lần giải đầu của lượt thưởng đội `reward` (mặc định 100) đúng một lần, như Puzzle System.
function obSolved(c, msg) {
  if (!c.id || ledger.solved[c.id]) { notice = msg; noticeTime = 2; return; }
  const pts = c.reward ?? 100; ledger.solved[c.id] = 1; ledger.score.team += pts;
  notice = msg + (pts ? ' +' + pts + ' điểm đội' : ''); noticeTime = 2;
}
const BEAM_D = [[1, 0], [0, 1], [-1, 0], [0, -1]], BEAM_SLASH = [3, 2, 1, 0], BEAM_BACK = [1, 0, 3, 2];
function mirrorOri(m) { return m.dial ? (obs[+m.dial.slice(1)] ? obs[+m.dial.slice(1)].v : 0) : m.ori || 0; }
function beamTrace(c) {
  const segs = [];
  let lit = 0;
  if (c.on && !cond(c.on)) return { segs, lit };
  let [x, y, d] = c.src, used = -1;
  const so = solids();
  for (let n = 0; n < 12; n++) {
    const [dx, dy] = BEAM_D[d];
    let best = c.range ?? 1400, kind = 0, idx = -1;
    const look = (list, tol, k) => (list || []).forEach((m, j) => {
      if (k === 1 && j === used) return;
      const along = (m.x - x) * dx + (m.y - y) * dy, off = Math.abs((m.x - x) * dy - (m.y - y) * dx);
      if (along > .5 && off < tol && along < best) { best = along; kind = k; idx = j; }
    });
    look(c.mirrors, 8, 1); look(c.recv, 14, 2);
    for (const a of so) {
      let dist = -1;
      if (dx && y > a.y && y < a.y + a.h) dist = dx > 0 ? (a.x >= x ? a.x - x : -1) : (a.x + a.w <= x ? x - a.x - a.w : -1);
      if (dy && x > a.x && x < a.x + a.w) dist = dy > 0 ? (a.y >= y ? a.y - y : -1) : (a.y + a.h <= y ? y - a.y - a.h : -1);
      if (dist >= 0 && dist < best) { best = dist; kind = 3; idx = -1; }
    }
    const ex = x + dx * best, ey = y + dy * best;
    segs.push([x, y, ex, ey]);
    if (kind === 2) lit |= 1 << idx;
    if (kind !== 1) break;
    d = (mirrorOri(c.mirrors[idx]) ? BEAM_BACK : BEAM_SLASH)[d]; x = ex; y = ey; used = idx;
  }
  return { segs, lit };
}
OB.beam = {
  init() { return { ok: false, lit: 0, out: false }; },
  update(c, s) {
    s.lit = beamTrace(c).lit;
    const all = (1 << (c.recv || []).length) - 1;
    if (!s.ok && all && s.lit === all) { s.ok = true; obSolved(c, c.done || 'Ánh sáng tới đầu nhận! Cổng băng đã mở'); }
    s.out = s.ok;
  },
};

// ---- shards: mảnh tinh thể khóa {items: [{x, y, shape, who?}], sockets: [{x, w, y?, shape}], reset?, done?}. KHÔNG phải vật phẩm điểm, không vào sổ điểm.
// Chạm mảnh khi tay không → cầm theo người (mỗi người tối đa một mảnh). Đứng vào ổ trống (trên đất, đúng độ cao ổ) → đặt mảnh vào ổ.
// Đúng hình: nằm yên. Sai hình: báo sai, `SHARD_BACK` giây sau mảnh tự về chỗ cũ (không khóa vĩnh viễn). Người cầm gặp nạn, vào mini game,
// hoặc sườn lên của `reset` → mảnh chưa nằm đúng ổ về chỗ cũ. Mọi ổ có mảnh đúng hình → chốt (out).
// h<k>: −1 ở chỗ cũ · 1 Gấu cầm · 2 Hổ cầm · 10 + j nằm trong ổ j · w<j>: đếm ngược đẩy mảnh sai khỏi ổ j.
const SHARD_BACK = 1.2;
function shardRect(it) { return { x: it.x - 15, y: it.y - 15, w: 30, h: 30 }; }
OB.shards = {
  init(c) { const s = { ok: false, er: false, out: false }; c.items.forEach((_, k) => { s['h' + k] = -1; }); c.sockets.forEach((_, j) => { s['w' + j] = 0; }); return s; },
  update(c, s, i, dt) {
    const n = c.items.length, inSock = (j) => { for (let k = 0; k < n; k++) if (s['h' + k] === 10 + j) return k; return -1; };
    const held = (r) => { for (let k = 0; k < n; k++) if (s['h' + k] === r) return k; return -1; };
    const rs = !!(c.reset && cond(c.reset));
    for (let k = 0; k < n; k++) {
      const h = s['h' + k];
      if ((h === 1 && (bear.dead || miniOn())) || (h === 2 && (tiger.dead || miniOn()))) s['h' + k] = -1;   // người cầm gặp nạn / vào mini game: mảnh về chỗ cũ
      if (rs && !s.er && !s.ok && (h === 1 || h === 2 || (h >= 10 && c.sockets[h - 10].shape !== c.items[k].shape))) s['h' + k] = -1;
    }
    s.er = rs;
    c.sockets.forEach((q, j) => {   // mảnh sai hình: đếm ngược rồi tự ra khỏi ổ
      if (s['w' + j] > 0 && (s['w' + j] = Math.max(0, s['w' + j] - dt)) <= 0) { const k = inSock(j); if (k >= 0) s['h' + k] = -1; }
    });
    if (s.ok) { s.out = true; return; }
    for (const [p, r] of [[bear, 1], [tiger, 2]]) {
      if (p.dead) continue;
      let k = held(r);
      if (k < 0) {   // nhặt: mảnh ở chỗ cũ, đúng vai
        for (let q = 0; q < n; q++) { const it = c.items[q]; if (s['h' + q] === -1 && (!it.who || it.who === 'any' || it.who === pzRole(p)) && overlap(p, shardRect(it))) { s['h' + q] = r; notice = 'Đã cầm mảnh tinh thể ' + SHAPE_NAME[it.shape] + '!'; noticeTime = 1.2; break; } }
        continue;
      }
      c.sockets.forEach((q, j) => {
        if (s['h' + k] !== r || inSock(j) >= 0 || !feetAt(p, q, q.y ?? ground)) return;
        s['h' + k] = 10 + j;
        if (c.items[k].shape === q.shape) { notice = 'Khớp rồi!'; noticeTime = 1; } else { s['w' + j] = SHARD_BACK; notice = 'Sai hình! Mảnh sẽ về chỗ cũ'; noticeTime = 1.4; }
      });
    }
    if (c.sockets.every((q, j) => { const k = inSock(j); return k >= 0 && c.items[k].shape === q.shape; })) { s.ok = true; obSolved(c, c.done || 'Ghép đủ tinh thể! Cửa băng đã mở'); }
    s.out = s.ok;
  },
  retry(c, s) { for (let k = 0; k < c.items.length; k++) if (s['h' + k] === 1 || s['h' + k] === 2) s['h' + k] = -1; s.er = false; return s; },
};
const SHAPE_NAME = { cir: 'tròn', tri: 'tam giác', sq: 'vuông' };

// ---- snowball: quả cầu tuyết Gấu đẩy {x, y (đáy lúc đặt), r, v (tốc độ lăn), target?: {x, y, w, h} (vách băng phá được), reset?}.
// Gấu đứng trên đất áp sát và bước vào quả cầu → cầu lăn đều theo hướng đó (băng: không ma sát) tới khi chạm vật rắn / hộp / người thì dừng (không nghiền ai).
// Trọng lực theo mặt đỡ (nền, bục, đồi, mặt vật rắn); rơi khỏi màn thì tự về chỗ cũ. Lăn vào `target` → phá vách (out giữ mãi), cầu vỡ tan.
// Quả cầu là vật rắn: không đi xuyên, đứng lên được. Sườn lên của `reset`: về chỗ cũ (nếu chỗ cũ trống). Hổ quá nhẹ, không đẩy được.
function sbRect(c, s) { const d = 2 * c.r; return { x: s.x, y: s.y, w: d, h: d }; }
function surfBelow(x, w, bottom, skip) {   // mặt đỡ cao nhất dưới vật [x, x + w] có đáy ở `bottom` (không leo lên mặt cao hơn đáy quá 2 px; dốc đồi cho leo 6 px)
  let y = Infinity;
  const take = (q) => { if (x + w > q.x && x < q.x + q.w && q.y >= bottom - 2 && q.y < y) y = q.y; };
  floors().forEach(take); (L.plat || []).forEach(take); liveCracks().forEach(take); liveBridges().forEach(take);
  for (const q of solids()) if (q.sb !== skip) take(q);
  if (L.terrain) { const g = trSup(x, w); if (g && g.y >= bottom - 6 && g.y < y) y = g.y; }
  return y;
}
OB.snowball = {
  init(c) { return { x: c.x, y: c.y - 2 * c.r, vx: 0, vy: 0, ph: 0, rp: false, out: false }; },
  update(c, s, i, dt) {
    const d = 2 * c.r, rs = !!(c.reset && cond(c.reset));
    if (rs && !s.rp && !s.out) {
      const h = { x: c.x, y: c.y - d, w: d, h: d };
      if (![bear, tiger].some((p) => !p.dead && overlap(p, h))) { Object.assign(s, { x: c.x, y: c.y - d, vx: 0, vy: 0, ph: 0 }); notice = 'Đã gọi lại quả cầu tuyết'; noticeTime = 1.2; }
    }
    s.rp = rs;
    if (s.ph === 2) return;
    if (!s.vx && !bear.dead && bear.grounded && bear.y < s.y + d && bear.y + bear.h > s.y + 4) {   // Gấu đẩy
      const dd = dir('KeyA', 'KeyD');
      if (dd > 0 && Math.abs(bear.x + bear.w - s.x) < 2) s.vx = c.v || 240;
      if (dd < 0 && Math.abs(s.x + d - bear.x) < 2) s.vx = -(c.v || 240);
    }
    const blocked = (r) => {
      for (const a of solids()) if (a.sb !== i && overlap(r, a)) return a;
      if (boxAll().some((b) => overlap(r, b)) || [bear, tiger].some((p) => !p.dead && overlap(r, p))) return true;
      return null;
    };
    if (s.vx) {
      const x0 = s.x; s.x += s.vx * dt;
      const t = c.target, r = sbRect(c, s);
      if (t && !s.out && overlap(r, t)) { s.out = true; s.ph = 2; s.vx = 0; obSolved(c, c.done || 'Quả cầu tuyết phá vỡ vách băng!'); return; }
      if (blocked(r)) { s.x = x0; s.vx = 0; }
    }
    const sup = surfBelow(s.x + 4, d - 8, s.y + d, i);
    if (s.y + d >= sup - .01 && s.vy >= 0) { s.y = sup - d; s.vy = 0; }
    else { s.vy += 1050 * dt; s.y = Math.min(s.y + s.vy * dt, (sup === Infinity ? H + 200 : sup) - d); if (s.y + d >= sup - .01) s.vy = 0; }
    if (s.y > H + 40) { Object.assign(s, { x: c.x, y: c.y - d, vx: 0, vy: 0 }); notice = 'Quả cầu tuyết rơi mất, đã về chỗ cũ'; noticeTime = 1.4; }
  },
  solids(c, s, a, i) { if (s.ph !== 2) a.push({ ...sbRect(c, s), sb: i }); },   // sb: để quả cầu bỏ qua chính nó (không dùng `oi`: khóa đó dành cho bệ chở người)
  retry(c, s) { s.rp = false; s.vx = 0; s.vy = 0; return s; },
};

// ---- avalanche: tuyết lở (quả cầu lớn lăn một chiều) {x0, x1, y (đáy đường lăn), r, v, trig? (sườn lên → lăn) | rest (tự lăn theo chu kỳ), warn, delay, stop?, target?}.
// Pha: nghỉ / chờ → báo trước `warn` giây (chuông + bóng) → lăn từ x0 tới x1 → tan. Chạm người khi đang lăn → gặp nạn; trú trên bậc cao hơn đỉnh quả cầu là an toàn.
// Lăn vào `target` (vách băng chưa vỡ) → phá vách (out giữ mãi). Gặp vật rắn khác (thanh chắn) → tan tại đó, không phá. `stop` đúng: đứng ở pha nghỉ.
OB.avalanche = {
  init(c) { return { ph: 0, t: c.trig ? 0 : (c.delay ?? c.rest ?? 2), x: c.x0, et: false, out: false }; },
  update(c, s, i, dt) {
    const d = 2 * c.r, dirn = Math.sign(c.x1 - c.x0) || 1;
    if (s.ph === 0) {
      const e = !!(c.trig && cond(c.trig));
      if (c.stop && cond(c.stop)) { s.et = e; return; }
      if (c.trig ? e && !s.et : (s.t -= dt) <= 0) { s.ph = 1; s.t = c.warn ?? 1.5; const m = c.alert ?? 'Tuyết lở! Trú lên bậc cao!'; if (m) { notice = m; noticeTime = 1.4; } }
      s.et = e; return;
    }
    if (s.ph === 1) { if ((s.t -= dt) <= 0) { s.ph = 2; s.x = c.x0 - (dirn > 0 ? d : 0); } return; }
    if (s.ph === 2) {
      s.x += dirn * (c.v || 300) * dt;
      const r = { x: s.x, y: c.y - d, w: d, h: d }, t = c.target;
      if (t && !s.out && overlap(r, t)) { s.out = true; s.ph = 3; s.t = .4; obSolved(c, c.done || 'Tuyết lở phá vỡ vách băng!'); return; }
      if (solids().some((a) => overlap(r, a)) || (dirn > 0 ? s.x >= c.x1 : s.x + d <= c.x1)) { s.ph = 3; s.t = .4; }
      return;
    }
    if ((s.t -= dt) <= 0) { s.ph = 0; s.t = c.rest ?? 2; }
  },
  hazard(c, s, p) {
    if (s.ph !== 2) return null;
    const cx = s.x + c.r, cy = c.y - c.r, nx = Math.max(p.x, Math.min(cx, p.x + p.w)), ny = Math.max(p.y, Math.min(cy, p.y + p.h));
    return Math.hypot(nx - cx, ny - cy) < c.r - 4 ? c.hit || 'Tuyết lở cuốn trúng!' : null;
  },
  retry(c, s) { const o = OB.avalanche.init(c); o.out = s.out; return o; },
};

// ---- icicle: nhũ băng treo {x (tâm), top, len, w, trig (sườn lên → rơi) | cycle (giây treo giữa hai lần rơi, nhịp đều; `delay` lệch pha), stop? (đúng → ngừng rơi),
//      warn?, step?: true (rơi xuống thành bậc đứng yên), regrow?}.
// Pha: treo → rung báo trước `warn` giây (bóng ở chỗ rơi) → rơi (nguy hiểm) → nhũ bậc: cắm xuống thành cột băng (vật rắn, đứng lên được, giữ tới hết lượt)
// · nhũ thường: vỡ tan rồi mọc lại sau `regrow` giây (kích hoạt lại được). Nhũ bậc và nhũ nguy hiểm vẽ khác hình.
function iceLand(c) { return rockStop({ size: c.w, top: c.top }, c.x); }
OB.icicle = {
  init(c) { return { ph: 0, t: c.cycle ? (c.delay ?? c.cycle) : 0, y: c.top, vy: 0, et: false, out: false }; },
  update(c, s, i, dt) {
    const e = !!(c.trig && cond(c.trig));
    if (s.ph === 0) {
      if (c.cycle) { if (!(c.stop && cond(c.stop)) && (s.t -= dt) <= 0) { s.ph = 1; s.t = c.warn ?? .8; } }
      else if (e && !s.et) { s.ph = 1; s.t = c.warn ?? .8; }
    }
    else if (s.ph === 1) { if ((s.t -= dt) <= 0) { s.ph = 2; s.vy = 0; } }
    else if (s.ph === 2) {
      s.vy += 1400 * dt; s.y += s.vy * dt;
      const land = iceLand(c) - c.len;
      if (s.y >= land) { s.y = land; if (c.step) { s.ph = 3; s.out = true; notice = 'Nhũ băng cắm xuống thành bậc!'; noticeTime = 1.4; } else { s.ph = 4; s.t = .35; } }
    } else if (s.ph === 4) { if ((s.t -= dt) <= 0) { s.ph = 5; s.t = c.regrow ?? 2.5; } }
    else if (s.ph === 5) { if ((s.t -= dt) <= 0) { s.ph = 0; s.y = c.top; s.t = c.cycle || 0; } }
    s.et = e;
  },
  hazard(c, s, p) { return s.ph === 2 && overlap(p, { x: c.x - c.w / 2 + 3, y: s.y + 6, w: c.w - 6, h: c.len - 6 }) ? 'Nhũ băng rơi trúng!' : null; },
  solids(c, s, a) { if (s.ph === 3) a.push({ x: c.x - c.w / 2, y: s.y, w: c.w, h: c.len }); },
  retry(c, s) { return s.ph === 3 ? { ...s, et: false } : OB.icicle.init(c); },
};
// Hồ băng (World 3): L.lakes = [{x, w}] chỉ để vẽ mặt hồ trong vực và báo đúng lý do gặp nạn; luật rơi vực giữ nguyên.
function lakeAt(p) { const cx = p.x + p.w / 2; return (L.lakes || []).some((q) => cx >= q.x && cx <= q.x + q.w); }

// =====================================================================
// Terrain System (v0.5.2) — L.terrain = [{ pts: [[x, y], …], … }]: mỗi phần tử là một MẶT ĐẤT gấp khúc (x tăng dần), đặc từ mặt xuống đáy màn.
// Có thể chồng lên nền phẳng (L.floors): vật đứng trên mặt CAO nhất. Chỉ chạy khi màn có `terrain`: màn cũ (T01–T08, W1-01, Lab 01–12) giữ nguyên vật lý.
// Tham số (đều tùy chọn, ghi lại trong docs/TERRAIN.md): steep (|dốc| tối đa đi bộ được, mặc định 1 ≈ 45°; lớn hơn = dốc đứng, không đứng được, trượt xuống),
//   up / down (hệ số tốc độ khi đi lên / xuống dốc; mặc định 1 − 0,4·|dốc| và 1 + 0,3·|dốc|), grip (gia tốc tối đa của người chơi, px/s²: thấp = trơn; bỏ qua = điều khiển trực tiếp),
//   pull (lực kéo xuống dốc, px/s² cho mỗi đơn vị dốc; cân bằng ở target + pull·dốc·speed/grip), vmax (tốc độ tối đa), box: 'slide' (hộp trượt xuống dốc) + boxPull, kind: 'dirt'|'ice' (chỉ hình vẽ).
// Va chạm: chân đứng trên điểm CAO nhất trong 3 điểm lấy mẫu dưới thân (hai mép + giữa); đi vào sườn dốc thì được nâng lên nếu độ cao cần leo ≤ steep·dx + 1,5 px, nếu không là tường
// (không xuyên: mặt đất đặc xuống đáy màn nên kiểm tra theo vị trí cuối của tick không bỏ sót ở tốc độ Dash/Slam). Xuống dốc bám đất (không bay lơ lửng từng nhịp); mép vực thì rơi.
// =====================================================================
const TR = { WALK: 1, STEP: 1.5, SLIDE_A: 1000, SLIDE_V: 340, AIR_DECAY: 3, BOX_G: 1050, BOX_V: 380 };
function trOne(t, x) {
  const q = t.pts;
  if (x < q[0][0] || x > q[q.length - 1][0]) return null;
  let i = 1; while (i < q.length - 1 && x > q[i][0]) i++;
  const a = q[i - 1], b = q[i], s = (b[1] - a[1]) / (b[0] - a[0]);
  return { y: a[1] + s * (x - a[0]), s, t };
}
function trAt(x) { let best = null; for (const t of L.terrain || []) { const r = trOne(t, x); if (r && (!best || r.y < best.y)) best = r; } return best; }
function trSup(x, w) {   // mặt đất dưới một vật rộng w, bên trái x: điểm cao nhất trong 3 mẫu (độ dốc/loại cũng của điểm đó: chính là chỗ vật đang tựa)
  let best = null;
  for (const sx of [x + 3, x + w / 2, x + w - 3]) { const r = trAt(sx); if (r && (!best || r.y < best.y)) best = r; }
  return best;
}
function trSteep(g) { return Math.abs(g.s) > (g.t.steep ?? TR.WALK); }
// Sau khi đổi x: nâng lên theo dốc đi được, chặn lại nếu là tường/dốc đứng, hoặc bám xuống khi đang đi trên đất.
function trResolve(p, x0, stick) {
  const g = trSup(p.x, p.w), feet = p.y + p.h, dx = Math.abs(p.x - x0);
  if (!g) {   // hết đồi, bước tiếp lên nền phẳng: bám xuống nền nếu chênh nhỏ (không "nhảy cóc" một nhịp)
    if (stick) for (const f of floors()) if (p.x + p.w > f.x && p.x < f.x + f.w && f.y >= feet && f.y - feet <= TR.WALK * dx + TR.STEP) p.y = f.y - p.h;
    return;
  }
  if (feet > g.y + .01) {
    if (feet - g.y <= (g.t.steep ?? TR.WALK) * dx + TR.STEP) p.y = g.y - p.h; else { p.x = x0; p.vx = 0; }
  } else if (stick && g.y - feet <= Math.abs(g.s) * dx + TR.STEP) p.y = g.y - p.h;
}
// Di chuyển ngang trên địa hình (thay cho moveX thẳng): dốc thường điều khiển trực tiếp (có hệ số lên/xuống dốc), `grip`/`pull` cho dốc trơn và dốc tăng tốc, dốc đứng thì trượt.
function trMove(p, d, dt) {
  const g = trSup(p.x, p.w), feet = p.y + p.h, touch = g && Math.abs(feet - g.y) <= TR.STEP + .5 && p.vy >= 0 && p.on < 0;
  if (touch && trSteep(g)) {
    p.vx = Math.max(-TR.SLIDE_V, Math.min(TR.SLIDE_V, p.vx + Math.sign(g.s) * TR.SLIDE_A * dt));
    p.coyote = 0; moveX(p, p.vx * dt, true); return;
  }
  if (touch && p.grounded) {
    const t = g.t, s = g.s, a = Math.min(1, Math.abs(s)), k = d ? (d * s > 0 ? (t.down ?? 1 + .3 * a) : (t.up ?? 1 - .4 * a)) : 1, target = d * spd(p) * k;
    const gr = (p === bear ? t.gripB : t.gripT) ?? t.grip;   // World 3: băng có thể trơn khác nhau cho từng vai (gripB / gripT)
    if (gr === undefined && !t.pull) p.vx = target;
    else {   // vx tiến về `target` với tốc độ phản hồi grip/speed (1/s; gia tốc đầu = grip px/s²), cộng lực kéo xuống dốc: cân bằng ở target + pull·dốc·speed/grip
      p.vx += (target - p.vx) * Math.min(1, (gr ?? 1500) / spd(p) * dt) + (t.pull || 0) * s * dt;
      if (!d && Math.abs(p.vx) < 5 && Math.abs(s) < .05) p.vx = 0;
      const vm = t.vmax ?? spd(p) * 1.6; p.vx = Math.max(-vm, Math.min(vm, p.vx));
    }
    const x0 = p.x; moveX(p, p.vx * dt, true);
    if (p.x === x0) p.vx = 0;   // bị chặn (tường, hộp, dốc đứng): mất đà
    return;
  }
  if (p.grounded) p.vx = 0;   // nền phẳng thường: dừng ngay như luật cũ
  moveX(p, d * spd(p) * dt + p.vx * dt);   // trên không: điều khiển trực tiếp + đà còn lại (nhảy khỏi dốc trơn) tắt dần
  p.vx = Math.abs(p.vx) < 1 ? 0 : p.vx * Math.max(0, 1 - TR.AIR_DECAY * dt);
}
// Hộp trên địa hình: đứng trên mặt cao nhất (đồi, nền, bục), trượt xuống dốc có `box: 'slide'`, rơi khi hết mặt đỡ; rơi khỏi màn thì về chỗ cũ. Gấu vẫn đẩy hộp như cũ (moveX).
// L.boxReset: biểu thức tín hiệu — sườn lên đưa hộp về chỗ cũ (nếu chỗ cũ trống) để cứu hộp kẹt/rơi.
function boxHome(home = L.box) { const { reset, ...h } = home; return { ...h, vx: 0, vy: 0, rp: 0 }; }   // L.boxes[k].reset: biểu thức reset riêng của hộp thêm k
function boxAll() { return boxObj ? (xb.length ? [boxObj, ...xb] : [boxObj]) : xb; }   // hộp chính (L.box) + các hộp thêm (L.boxes)
function boxStep(dt) {
  if (!L.terrain && !L.boxes) return;
  if (boxObj) boxObj = boxTick(boxObj, L.box, L.boxReset, dt);
  xb.forEach((b, k) => { xb[k] = boxTick(b, L.boxes[k], L.boxes[k].reset, dt); });
}
// Sàn nứt có `hold` (World 3, lớp băng chịu hộp): hộp nằm được trên sàn; sàn vỡ thì hộp rơi. Sàn nứt cũ không có `hold`: giữ nguyên luật cũ.
function boxTick(b, home, rs, dt) {   // trả về hộp (có thể là hộp mới đặt lại ở chỗ cũ)
  b.vx = b.vx || 0; b.vy = b.vy || 0;
  if (rs) {
    const on = cond(rs), h = boxHome(home);
    if (on && !b.rp && ![bear, tiger].some((p) => !p.dead && overlap(p, h)) && !boxAll().some((o) => o !== b && overlap(o, h))) { h.rp = 1; return h; }
    b.rp = on ? 1 : 0;
  }
  const others = xb.length ? boxAll().filter((o) => o !== b) : [];   // màn một hộp: không có hộp khác (giữ nguyên luật cũ)
  const cg = cargoLvl() ? obSurfaces().filter((q) => obCfg()[q.oi].cargo) : null;   // World 4: mặt bè chở thùng
  const support = () => {
    const g = trSup(b.x, b.w); let y = g ? g.y : Infinity, gg = g;
    for (const q of [...floors(), ...(L.plat || []), ...others, ...liveCracks().filter((c) => c.hold), ...(cg || [])]) if (b.x + b.w > q.x && b.x < q.x + q.w && q.y >= b.y + b.h - 2 && q.y < y) { y = q.y; gg = null; }
    return { y, g: gg };
  };
  let sp = support();
  if (b.y + b.h >= sp.y - .01 && b.vy >= 0) {
    b.y = sp.y - b.h; b.vy = 0;
    const slide = sp.g && sp.g.t.box === 'slide' && Math.abs(sp.g.s) > .08;
    b.vx = slide ? Math.max(-TR.BOX_V, Math.min(TR.BOX_V, b.vx + (sp.g.t.boxPull ?? 700) * sp.g.s * dt)) : toward(b.vx, 0, 900 * dt);
    if (b.vx) {
      const x0 = b.x, [lo, hi] = viewWin();
      b.x = Math.max(lo + 4, Math.min(hi - b.w - 4, b.x + b.vx * dt));
      if (solids().some((a) => overlap(b, a)) || others.some((o) => overlap(b, o)) || [bear, tiger].some((p) => !p.dead && overlap(b, p))) { b.x = x0; b.vx = 0; }
      else { sp = support(); const drop = sp.y - (b.y + b.h); if (drop > 0 && drop <= Math.abs(sp.g ? sp.g.s : 0) * Math.abs(b.x - x0) + TR.STEP) b.y = sp.y - b.h; else if (b.y + b.h > sp.y + .01) b.y = sp.y - b.h; }
    }
  } else { b.vy += TR.BOX_G * dt; b.y += b.vy * dt; if (b.y + b.h > sp.y + 1.5) { b.y = sp.y - b.h; b.vy = 0; } }   // rơi nhanh (một tick quá 2 px) không xuyên qua mặt đỡ; rơi chậm giữ đúng luật cũ
  if (b.y > H + 40) { const h = boxHome(home); h.rp = b.rp; if (cg) h.on = -1; return h; }   // rơi khỏi màn: về chỗ cũ (không mất hộp vĩnh viễn)
  if (cg) { const cx = b.x + b.w / 2, q = cg.find((r) => cx >= r.x && cx <= r.x + r.w && Math.abs(b.y + b.h - r.y) < 1.5); b.on = q ? obKey(q.oi, q.part) : -1; }
  return b;
}

// ---- một tick của cả màn ----
function step(dt) {
  if (won) { pressed.clear(); return; }
  frozen = !!(mn && (mn.ph === 'count' || mn.ph === 'end'));   // đếm ngược / tổng kết: đứng yên (không nhận phím)
  if (frozen) pressed.clear();
  detach = Math.max(0, detach - dt); noticeTime = Math.max(0, noticeTime - dt);
  if (slamAt) { slamAt.t -= dt; if (slamAt.t <= 0) slamAt = null; }
  for (const p of [bear, tiger]) if (p.dead) {
    p.dead = Math.max(0, p.dead - dt);
    if (p.dead <= .00001) { spawn(p, checkpoint || psHit.some(Boolean)); if (p.motion) { p.motion.x = p.x; p.motion.impact = .12; } }
  }
  obUpdate(dt); carry();   // obstacle chạy trước (đọc tín hiệu của tick trước), rồi chở người đang đứng trên bệ theo đúng độ dời của bệ
  const oldBearY = bear.y, oldTigerBottom = tiger.y + tiger.h;
  if (!bear.dead) physics(bear, dt, 'KeyA', 'KeyD', 'KeyW', 'KeyS');
  if (!tiger.dead) {
    if (riding) {
      tiger.x = bear.x + (bear.w - tiger.w) / 2; tiger.y = bear.y - tiger.h; tiger.vy = 0; tiger.face = bear.face; tiger.grounded = bear.grounded; tiger.coyote = 0; tiger.jumpBuffer = 0;
      tiger.aj = 0; tiger.ad = 0; tiger.dcd = Math.max(0, tiger.dcd - dt);
      const stuck = solidHit(headBox(.05));   // cửa vừa đóng trúng Hổ: chưa cho rời đầu, nếu không moveX đẩy Hổ sang mép kia của vật rắn
      if (!stuck && pressed.has('ArrowUp')) {   // nhảy ra khỏi đầu Gấu (là cú nhảy đầu tiên; vẫn còn một cú nhảy kép)
        riding = false; detach = .23; tiger.vy = -tiger.jump; tiger.grounded = false; tiger.coyote = 0; tiger.jumpBuffer = 0; pressed.delete('ArrowUp');
        physics(tiger, dt, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      } else if (!stuck && skill('dash') && pressed.has('ArrowDown') && tiger.dcd <= 0) {   // Dash khỏi đầu Gấu
        riding = false; detach = .23; tiger.grounded = false; tiger.coyote = 0; tiger.jumpBuffer = 0;
        physics(tiger, dt, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      }
    } else {
      physics(tiger, dt, 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown');
      if (!bear.dead && !detach && tiger.vy >= 0 && oldTigerBottom <= oldBearY + 4 && tiger.y + tiger.h >= bear.y && tiger.x + tiger.w > bear.x + 7 && tiger.x < bear.x + bear.w - 7 && !solidHit(headBox(.05))) {
        riding = true; tiger.x = bear.x + (bear.w - tiger.w) / 2; tiger.y = bear.y - tiger.h; tiger.vy = 0; tiger.grounded = bear.grounded; tiger.coyote = 0; tiger.jumpBuffer = 0; tiger.on = -1;
        tiger.aj = 0; tiger.ad = 0; tiger.dash = 0; tiger.dvy = 0;   // đáp thành công lên đầu Gấu: đặt lại cú nhảy kép và dash trên không
      }
    }
  }
  boxStep(dt);   // hộp trên địa hình: trọng lực, trượt dốc, rơi vực → về chỗ cũ, tín hiệu reset (chỉ màn có `terrain`)
  // nguy hiểm
  for (const p of [bear, tiger]) {
    if (p.dead) continue;
    if (p.y > H + 20) kill(p, lakeAt(p) ? L.lakeMsg || 'Rơi xuống hồ băng!' : 'Rơi xuống vực!');   // World 4: lakeMsg 'Rơi xuống nước!'
    else if (spikesList().some((sp) => p.y + p.h > ground - 12 && p.x + p.w > sp.x + 10 && p.x < sp.x + sp.w - 10)) kill(p, 'Chạm gai!');
    else if (p === tiger && !riding && watersList().some((q) => p.y + p.h > ground - 18 && p.x + p.w > q.x + 5 && p.x < q.x + q.w - 5)) kill(p, 'Hổ rơi xuống nước!');
    else { const why = obHazard(p); if (why) kill(p, why); }   // chông, đá rơi, nước dâng
  }
  collectItems();   // sau nguy hiểm: người vừa gặp nạn trong tick này không nhặt được
  if (riding && !bear.dead && !tiger.dead && (bear.vx || keys.has('KeyA') || keys.has('KeyD'))) ledger.ride += dt;   // thời gian Gấu cõng Hổ đi (danh hiệu "Xe ôm tận tâm")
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
    if (q.load !== undefined) { padOn[i] = pzLoad(q, new Set()) === q.load; return; }   // công tắc chính xác (World 2): Gấu 3, Hổ 1, hộp 2; thừa hay thiếu đều không bật
    padOn[i] = q.who === 'bear' ? on(bear) : q.who === 'tiger' ? on(tiger) : q.who === 'box' ? boxAll().some((b) => b.x + b.w / 2 >= q.x && b.x + b.w / 2 <= q.x + q.w && Math.abs(b.y + b.h - y) < 3) : (on(bear) || on(tiger));
  });
  pzStep(dt);     // puzzle: sau nút giữ, trước cầu → cầu/cửa theo z<i> đổi ngay trong tick giải
  miniStep(dt);   // mini game (Coin Rush)
  // cầu giữ nút: hiện khi biểu thức `show` đúng; mất nút thì nhấp nháy BRIDGE_WARN giây rồi mất collision
  (L.bridges || []).forEach((q, i) => {
    const b = br[i], show = cond(q.show);
    if (show) { b.on = true; b.warn = 0; }
    else if (b.on) { if (b.warn === 0) b.warn = BRIDGE_WARN; else { b.warn -= dt; if (b.warn <= 0) { b.on = false; b.warn = 0; dropOff(q); } } }
  });
  // checkpoint: cả hai cùng trong vùng cờ, Gấu đứng trên đất
  cpList().forEach((cx, i) => {
    if (!cpHit[i] && inZone(bear, cx - 48, 96) && inZone(tiger, cx - 48, 96) && bear.grounded && tiger.grounded && Math.abs(bear.y + bear.h - ground) < 2 && (!L.pass || stops()[stage()]?.cp === i)) {   /* điều kiện rẻ trước, stage() sau (cùng kết quả) */
      cpHit[i] = true; checkpoint = true; cpSnap = puzzleState(); if (L.bonus) teamBonus('cp' + i, L.bonus.cp);
      const n = cpHit.length, k = cpHit.filter(Boolean).length;
      notice = n > 1 ? 'Checkpoint ' + k + '/' + n + ' đã kích hoạt!' : 'Checkpoint chung đã kích hoạt!'; noticeTime = 2;
    }
  });
  // cửa chuyển khu (không lưu): đúng thứ tự, cả hai cùng trong vùng, đứng trên đất → camera sang khu kế
  (L.pass || []).forEach((cx, i) => {
    if (!psHit[i] && inZone(bear, cx - 48, 96) && inZone(tiger, cx - 48, 96) && bear.grounded && tiger.grounded && stops()[stage()]?.ps === i) {
      psHit[i] = true; notice = 'Sang khu mới!'; noticeTime = 1.2;
    }
  });
  // đích: lửa trại, cả hai đứng trong vùng đích và đã mở hết checkpoint
  const G = goalX();
  if (unlocked() && inZone(bear, G, 120) && inZone(tiger, G, 120) && bear.grounded && tiger.grounded && Math.abs(bear.y + bear.h - ground) < 2) {
    if (cpHit.every(Boolean)) { won = true; if (L.bonus) teamBonus('win', L.bonus.win); }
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
function playerState(p) { return { x: p.x, y: p.y, vy: p.vy, face: p.face, grounded: p.grounded, dead: p.dead, aj: p.aj, ad: p.ad, dash: p.dash, dcd: p.dcd, slam: p.slam, on: p.on, vx: p.vx, coyote: p.coyote, jumpBuffer: p.jumpBuffer, dvy: p.dvy }; }
function snapshot() {
  return {
    index, detach, keys: [...keys], bear: playerState(bear), tiger: playerState(tiger), boxObj, leverOn, plateOn, riding, won, checkpoint, cpHit: [...cpHit], deathCount, notice, noticeTime,
    lv: [...lvOn], pad: [...padOn], sw: [...swOn], crk: [...crkOn], br: br.map((b) => ({ on: b.on, warn: b.warn })), slamAt: slamAt ? { ...slamAt } : null,
    ob: obs.map((o) => ({ ...o })), ...(L.boxes ? { xb: xb.map((b) => ({ ...b })) } : {}), ...(L.pass ? { ps: [...psHit] } : {}), ...(pz.length ? { pz: pz.map((o) => ({ ...o })) } : {}), ...(mn ? { mn: { ...mn } } : {}), ...(varied() ? { pv: { ...pv }, seed: runSeed } : {}), ...(scored() ? { ledger: cloneLedger(ledger) } : {}),   // màn cũ (không vật phẩm/puzzle/mini game/thưởng đội): không có khóa ledger, snapshot không nặng thêm byte nào
  };
}
// Client Online: dựng lại trạng thái từ snapshot của server (không chạy mô phỏng).
function loadState(s) {
  const same = index === s.index;
  if (!same) { index = s.index; L = levels[index]; }
  // Người đứng trên bệ đang chạy: bệ chở đi chứ không phải tự bước → trừ độ dời của bệ khỏi nhịp bước của animation (chỉ là hình vẽ).
  if (same && s.ob) for (const [p, n] of [[bear, s.bear], [tiger, s.tiger]]) {
    const o = n.on >= 0 && n.on === p.on && obs[n.on >> 3], m = o && s.ob[n.on >> 3];
    if (p.motion && m && typeof m.x === 'number' && typeof o.x === 'number') p.motion.x += m.x - o.x;
  }
  obs = s.ob ? s.ob.map((o) => ({ ...o })) : obCfg().map((c) => obType(c).init(c));   // sao chép: replay (dự đoán) không được làm hỏng snapshot gốc
  Object.assign(bear, s.bear); Object.assign(tiger, s.tiger);
  ({ riding, won, checkpoint, deathCount, notice, noticeTime, leverOn, plateOn } = s);
  boxObj = s.boxObj ? { ...s.boxObj } : null; detach = s.detach || 0;
  cpHit = s.cpHit ? [...s.cpHit] : cpList().map(() => !!checkpoint);
  xb = s.xb ? s.xb.map((b) => ({ ...b })) : (L.boxes || []).map(boxHome); psHit = s.ps ? [...s.ps] : (L.pass || []).map(() => false);
  ledger = s.ledger ? cloneLedger(s.ledger) : newLedger();
  pv = s.pv ? { ...s.pv } : {}; if (s.seed !== undefined) runSeed = s.seed;   // biến thể do server chọn (Online): client không tự chọn
  pz = s.pz ? s.pz.map((o) => ({ ...o })) : pzInit();
  mn = s.mn ? { ...s.mn } : miniInit(); frozen = !!(mn && (mn.ph === 'count' || mn.ph === 'end'));
  lvOn = [...(s.lv || [])]; padOn = [...(s.pad || [])]; swOn = [...(s.sw || [])]; crkOn = [...(s.crk || [])]; br = (s.br || []).map((b) => ({ ...b })); slamAt = s.slamAt ? { ...s.slamAt } : null;
}
// Dự đoán phía client (Online, tùy chọn): dựng lại trạng thái từ snapshot rồi chạy CHÍNH engine này `n` tick với phím đang giữ + input chưa được server xác nhận.
// sched(i) → mảng [role, held[3], jump, skill] cần áp ở tick i. Chỉ để vẽ: kết quả không bao giờ gửi đi hay quyết định thắng/thua/câu đố (server luôn là nguồn sự thật).
function replay(s, n, sched, dt) {
  loadState(s); keys.clear(); pressed.clear();
  for (const k of s.keys || []) keys.add(k);
  for (let i = 0; i < n; i++) {
    for (const f of sched(i) || []) input(f[0], f[1], f[2], f[3]);
    step(dt);
  }
}
