'use strict';
// Lời giải World 2 (W2-01 … W2-05) bằng input thật (tick 1/120 s). Mỗi màn là một mảng hàm khu: zones[k](d) chạy khu k từ lúc vừa vào khu
// (k = 0: đầu màn; sau Retry thì chạy lại từ khu ngay sau checkpoint đã lưu). Lời giải viết theo kiểu "Chơi một mình": mỗi lúc chỉ một nhân vật
// nhận phím, nhân vật kia đứng yên ở chỗ an toàn → cùng một lời giải chạy được cả Driver coop và Driver { solo: true } (Driver kiểm tra luật solo).
// opt.extras: nhặt cả vật phẩm đường phụ / rương chung; opt.mini(d): chơi mini game ở khu có biển vào (trước khi qua trạm cuối khu đó).
const assert = require('node:assert/strict');

const Z = (k, x) => 850 * k + x;   // toạ độ tương đối khu k → tuyệt đối (khớp zoneLevel trong levels.js)
const BW = 62, TW = 40, BH = 88, TH = 48;
const LEVELS = require('../../public/levels.js');
// Replayability: cấu hình puzzle CỦA LƯỢT (biến thể theo snapshot.pv) — cùng cách ghép như engine; lời giải không viết cứng đáp án.
const pzOf = (s, i) => { const q = LEVELS[s.index].puzzles[i], v = (s.pv || {})[q.vkey || q.id] || 0; return v ? { ...q, ...q.vary[v - 1] } : q; };

function kit() {
  const feet = (p, h) => p.y + h;
  const bf = (s) => feet(s.bear, BH), tf = (s) => feet(s.tiger, TH);
  // Đi tới x (theo tâm) rồi dừng; bị chặn thấp thì nhảy (như người chơi bấm nhảy khi vướng). stop(s): dừng sớm.
  const walk = (d, who, x, what, { max = 10, hopOn = true, stop = null, tol = 3 } = {}) => {
    const W = who === 'bear' ? BW : TW;
    let lastX = null, stuck = 0;
    for (let i = 0; i < max * 120; i++) {
      const s = d.s, p = s[who], c = p.x + W / 2;
      if ((Math.abs(c - x) <= tol && p.grounded) || (stop && stop(s))) { if (process.env.W2DBG) console.log('  ·', what, who, Math.round(p.x + W / 2 - 850 * Math.floor((p.x + W / 2) / 850)), Math.round(p.y + (who === 'bear' ? BH : TH))); return; }
      const dirn = c < x ? 'R' : 'L';
      stuck = lastX !== null && Math.abs(p.x - lastX) < 0.5 && p.grounded ? stuck + 1 : 0;
      lastX = p.x;
      const j = hopOn && stuck >= 2;
      if (who === 'bear') d.tick(dirn, '', j, false); else d.tick('', dirn, false, j);
    }
    assert.fail(`không đạt "${what}" sau ${max}s: ${JSON.stringify(d.s[who])}`);
  };
  const idle = (d, sec) => d.hold('', '', sec);
  const wait = (d, cond, what, max = 12) => d.until('', '', cond, what, { max });
  // Hổ nhảy, giữ `w` giây, nhảy kép, rồi giữ hướng tới khi cond.
  const tigerDJ = (d, dirn, cond, what, w = 0.3) => {
    d.hold('', dirn, 0.01, false, true); d.hold('', dirn, w);
    d.hold('', dirn, 0.01, false, true);
    d.until('', dirn, cond, what, { max: 3 });
  };
  const tigerJump = (d, dirn, cond, what) => { d.hold('', dirn, 0.01, false, true); d.until('', dirn, cond, what, { max: 3 }); };
  const bearJump = (d, dirn, cond, what) => { d.hold(dirn, '', 0.01, true); d.until(dirn, '', cond, what, { max: 3 }); };
  const bearOn = (y) => (s) => s.bear.grounded && Math.abs(bf(s) - y) < 2;
  const tigerOn = (y) => (s) => s.tiger.grounded && Math.abs(tf(s) - y) < 2;
  // Gấu nhảy rồi dậm (Slam) ngay tại chỗ.
  const slam = (d) => { d.hold('', '', 0.01, true); d.hold('', '', 0.2); d.hold('', '', 0.01, false, false, true); d.until('', '', (s) => s.bear.grounded, 'Gấu dậm xong', { max: 2 }); };
  // Hổ Dash (đang đứng) theo hướng dirn.
  const dash = (d, dirn) => { d.hold('', dirn, 0.01, false, false, false, true); };
  // Trạm cuối khu k: checkpoint (cp) hoặc cửa chuyển khu (pass) thứ i. Hổ tới trước, Gấu bước vào.
  const stopHit = (kind, i) => (s) => (kind === 'cp' ? s.cpHit[i] : s.ps[i]);
  const station = (d, k, kind, i, { ahead = 25 } = {}) => {
    const x = Z(k, 895), hit = stopHit(kind, i);
    walk(d, 'tiger', x + ahead, `Hổ tới trạm khu ${k}`, { stop: hit });
    walk(d, 'bear', x - 20, `Gấu tới trạm khu ${k}`, { stop: hit });
    wait(d, hit, `qua trạm khu ${k} (${kind} ${i})`, 1);
  };
  const goal = (d, gx) => {
    walk(d, 'tiger', gx + 85, 'Hổ tới lửa trại', { stop: (s) => s.won });
    walk(d, 'bear', gx + 35, 'Gấu tới lửa trại', { stop: (s) => s.won });
    wait(d, (s) => s.won, 'cả hai về lửa trại', 1);
  };
  // Nhảy có kiểm soát: nhấn nhảy cùng hướng dirn, giữ hướng sec giây rồi buông, chờ cond (đáp đúng chỗ).
  // up: nhảy thẳng up giây rồi mới giữ hướng (lên hộp đứng sát mà không đẩy hộp).
  const hop = (d, who, dirn, sec, cond, what, up = 0) => {
    const k = (dd) => (who === 'bear' ? [dd, ''] : ['', dd]);
    d.hold(...k(up ? '' : dirn), 0.01, who === 'bear', who === 'tiger'); if (up) d.hold('', '', up); d.hold(...k(dirn), sec);
    d.until('', '', cond, what, { max: 3 });
  };
  // Bước vào nút P của puzzle (nút dưới đất hoặc bục cao): nhảy rồi lái tới tâm nút (nhảy qua các nút ở giữa, không đi bộ qua chúng);
  // dưới đất mà nút ở trên bục: đi tới ngay dưới bục (đi dưới bục không tính) rồi nhảy. Đang đứng đúng nút: nhảy tại chỗ, đáp lại = nhập lại.
  // Gấu (nhảy ngắn) đang trên bục khác thì đi xuống khe giữa hai bục trước.
  const enterPad = (d, who, P, what) => {
    const W = who === 'bear' ? BW : TW, H = who === 'bear' ? BH : TH, py = P.y ?? 400, cx = P.x + P.w / 2;
    const c = (s) => s[who].x + W / 2, ft = (s) => s[who].y + H;
    const on = (s) => s[who].grounded && Math.abs(ft(s) - py) < 2 && Math.abs(c(s) - cx) <= P.w / 2 - 2;
    const key = (k) => (who === 'bear' ? [k, ''] : ['', k]);
    const jumpTo = () => {
      d.tick(...key(Math.abs(cx - c(d.s)) < 4 ? '' : c(d.s) < cx ? 'R' : 'L'), who === 'bear', who === 'tiger');
      let dj = who !== 'tiger';   // Hổ: còn xa khi bắt đầu rơi thì nhảy kép (nhảy thường với tới ≈ 240)
      for (let n = 0; n < 360; n++) { const s = d.s; if (n > 3 && s[who].grounded) return; const dx = cx - c(s), again = !dj && s[who].vy > 0 && Math.abs(dx) > 70; if (again) dj = true; d.tick(...key(Math.abs(dx) < 3 ? '' : dx > 0 ? 'R' : 'L'), false, again); }
    };
    if (on(d.s)) { jumpTo(); if (on(d.s)) return; }
    for (let t = 0; t < 4 && !on(d.s); t++) {
      const s = d.s;
      if (who === 'bear' && ft(s) < 399) walk(d, 'bear', cx, what + ' (xuống khe)', { hopOn: false, stop: (q) => q.bear.grounded && ft(q) > 399 || on(q) });
      if (on(d.s)) return;
      if (py < 400 && ft(d.s) > 399) walk(d, who, cx, what + ' (đi dưới bục)', { hopOn: false, tol: 3, stop: on });
      if (on(d.s)) return;
      jumpTo();
    }
    assert.ok(on(d.s), `${what}: không đứng được lên nút (${JSON.stringify(d.s[who])})`);
  };
  // Nhập chuỗi của puzzle i theo biến thể của lượt; part: [từ, tới) để hai người chia nhau một chuỗi (W2-05 ghi nhớ). Sai thì nhập lại cả chuỗi.
  const code = (d, who, i, what, part = null) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const q = pzOf(d.s, i), [a, b] = part || [0, q.seq.length];
      if (!part && d.s.pz[i].ok) return;
      for (let k = a; k < b && !d.s.pz[i].ok; k++) { enterPad(d, who, q.pads.find((p) => p.sym === q.seq[k]), `${what}: ${who} nhập ${q.seq[k]} (${k + 1}/${q.seq.length})`); if (process.env.W2DBG) console.log('   ', what, k, q.seq[k], 'in=', d.s.pz[i].in, 'x', Math.round(d.s[who].x)); }
      if (part) return;
      if (d.s.pz[i].ok) return;
    }
    assert.fail(`${what}: chưa giải được ${JSON.stringify(d.s.pz[i])}`);
  };
  // Cân (Replayability): mẫu cân của lượt (levels.js SCALE_PATTERNS, ans 'cân-k'); hộp đã nằm trên bàn A. cb: cách đi riêng từng màn
  // (bearToB: Gấu sang bàn B · bearOnBox: Gấu đứng trên hộp · tigerOnBox: Hổ lên hộp).
  //   0: hộp + Hổ | Gấu   1: hộp + đá 1 | Gấu (Hổ đứng ngoài)   2: hộp + đá 2 | Gấu cõng Hổ   3: hộp + Gấu | đá 4 + Hổ
  const scale = (d, i, cb) => {
    const q = pzOf(d.s, i), k = +String(q.ans || 'cân-0').split('-')[1], bc = q.b.x + q.b.w / 2;
    if (k === 3) { cb.tigerOnBox(); walk(d, 'tiger', bc, 'Hổ sang bàn cân B', { hopOn: false }); cb.bearOnBox(); }
    else {
      cb.bearToB();
      if (k === 0) cb.tigerOnBox();
      if (k === 2) { cb.tigerOnBox(); walk(d, 'tiger', d.s.bear.x + BW / 2, 'Hổ nhảy lên đầu Gấu trên bàn B', { stop: (s) => s.riding }); }
    }
    wait(d, (s) => s.pz[i].ok, `cân bằng (mẫu ${k}: cần ${q.need})`, 3);
    if (k === 1) cb.tigerOnBox();   // cân đã chốt: Hổ qua hộp như các mẫu khác để đi tiếp
  };
  return { hop, walk, idle, wait, tigerDJ, tigerJump, bearJump, bearOn, tigerOn, slam, dash, station, goal, bf, tf, enterPad, code, scale };
}

// Khu mở rộng: chỉ số cơ cấu lấy từ TOẠ ĐỘ trong dữ liệu màn (không đếm tay), trạm lấy theo thứ tự khu.
function ext(K, id) {
  const L = LEVELS.find((l) => l.id === id), { walk, wait } = K;
  const st = [...L.cp.map((x, i) => [x, 'cp', i]), ...(L.pass || []).map((x, i) => [x, 'ps', i])].sort((a, b) => a[0] - b[0]);
  const xOf = (q) => (q.lanes ? q.lanes[0] : q.src ? q.src[0] : q.x0 !== undefined ? q.x0 : Array.isArray(q.a) ? q.a[0] : q.a ? q.a.x : q.show ? q.show.x : q.pads ? q.pads[0].x : q.x);
  const at = (k) => { const f = (a) => (a || []).map((q, i) => [xOf(q), i]).filter(([x]) => x >= 850 * k && x < 850 * (k + 1)).map(([, i]) => i); return { lv: f(L.levers), pad: f(L.pads), sw: f(L.slamPads), ob: f(L.obstacles), xb: f(L.boxes), pz: f(L.puzzles), crk: f(L.cracks) }; };
  const fin = (d, k) => K.station(d, k, st[k][1], st[k][2]);
  const up = (d, cond, what) => { d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.until('', '', cond, what, { max: 3 }); };   // Hổ nhảy kép thẳng đứng
  const upR = (d, y, what, dirn = 'R') => { d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.hold('', '', 0.15); d.until('', dirn, K.tigerOn(y), what, { max: 3 }); };   // …rồi lái ngang lên gờ
  const low = (who) => (s) => s[who].grounded && (who === 'bear' ? K.bf(s) : K.tf(s)) > 399;
  const bj = (d, what) => { d.hold('', '', 0.01, true); d.until('', '', (s) => s.bear.grounded && s.bear.vy === 0, what, { max: 2 }); };
  const tj = (d, what) => { d.hold('', '', 0.01, false, true); d.until('', '', (s) => s.tiger.grounded && s.tiger.vy === 0, what, { max: 3 }); };
  const go = (d, who, k, x, what, o = {}) => {
    if (who === 'tiger' && d.s.riding) K.hop(d, 'tiger', d.s.tiger.x + 20 < Z(k, x) ? 'R' : 'L', 0.4, (s) => s.tiger.grounded && !s.riding, 'Hổ xuống khỏi đầu Gấu');
    walk(d, who, Z(k, x), what, { hopOn: false, ...o });
  };
  const got = (d, item) => wait(d, (s) => !!s.ledger.got[item], 'nhặt ' + item, 0.3);
  const ride = (d, k, x, what = 'Hổ nhảy lên đầu Gấu') => { go(d, 'bear', k, x, 'Gấu đứng chờ Hổ'); go(d, 'tiger', k, x - 55, 'Hổ lùi lấy đà'); K.hop(d, 'tiger', 'R', 0.22, (s) => s.riding, what); };
  const slamAt = (d, k, x, what) => { go(d, 'bear', k, x, what); K.slam(d); };
  // Hai người chia nhau một chuỗi: who(pad) chọn người nhập từng nút.
  const split = (d, i, who) => { const q = pzOf(d.s, i); for (const c of q.seq) { const P = q.pads.find((p) => p.sym === c); K.enterPad(d, who(P), P, q.id + ' ' + c); } wait(d, (s) => s.pz[i].ok, q.id + ' đúng', 1); };
  return { L, at, fin, up, upR, low, bj, tj, go, got, ride, slamAt, split };
}

// ---------------------------------------------------------------- W2-01
function w2_01(opt = {}) {
  const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, tigerOn, slam, dash, station } = K;
  const A = (d) => {
    walk(d, 'bear', 400, 'Gấu xuống dốc', { hopOn: false });
    d.until('R', '', (s) => s.xb[0].x >= 599.5, 'Gấu đẩy hộp sát gờ đá', { max: 8 });
    walk(d, 'bear', 560, 'Gấu lùi lấy đà trên đất');
    bearJump(d, 'R', bearOn(350), 'Gấu đứng trên hộp');
    bearJump(d, 'R', bearOn(280), 'Gấu lên gờ đá');
    walk(d, 'bear', 720, 'Gấu đứng trên gờ');
    if (opt.extras) {   // pha lê 🐯 trên cao giữa dốc
      walk(d, 'tiger', 330, 'Hổ trên dốc dưới pha lê');
      d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true);
      wait(d, (s) => s.ledger.got['a-crys-t'], 'Hổ nhặt pha lê trên cao', 2);
      wait(d, (s) => s.tiger.grounded, 'Hổ đáp', 2);
    }
    walk(d, 'tiger', 735, 'Hổ leo hộp, lên gờ, đứng dưới bục cần gạt');
    d.hold('', '', 0.01, false, true);
    wait(d, (s) => s.lv[0], 'Hổ chạm cần gạt: cổng mở', 2);
    wait(d, (s) => s.tiger.grounded, 'Hổ đáp', 2);
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    walk(d, 'bear', Z(1, 220), 'Gấu đứng đá ĐỌC MÃ');
    wait(d, (s) => s.pz[0].lit, 'bảng mã sáng', 1);
    walk(d, 'tiger', Z(1, 440), 'Hổ chui khe thấp sang phòng nút', { hopOn: false });
    K.code(d, 'tiger', 0, 'W2-01 mật mã');   // Replayability: đáp án theo biến thể của lượt
    wait(d, (s) => s.pz[0].ok, 'mật mã đúng: vách mở', 1);
    if (opt.extras) {
      walk(d, 'tiger', Z(1, 440), 'Hổ dưới mảnh ghép', { hopOn: false });
      d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true);
      wait(d, (s) => s.ledger.got['b-piece'], 'Hổ nhặt mảnh ghép', 2);
      wait(d, (s) => s.tiger.grounded, 'Hổ đáp', 2);
      walk(d, 'tiger', Z(1, 800), 'Hổ dưới gờ', { hopOn: false });
      tigerDJ(d, '', tigerOn(250), 'Hổ nhảy kép lên gờ');
      walk(d, 'tiger', Z(1, 800), 'Hổ cạnh rương');
      walk(d, 'bear', Z(1, 600), 'Gấu tới chân bậc đá');
      bearJump(d, 'R', bearOn(330), 'Gấu lên bậc đá');
      walk(d, 'bear', Z(1, 680), 'Gấu đứng mép bậc');
      bearJump(d, 'R', bearOn(250), 'Gấu lên gờ rương');
      walk(d, 'bear', Z(1, 750), 'Gấu cạnh rương');
      wait(d, (s) => s.ledger.got['b-chest'], 'mở rương chung', 1);
    }
    station(d, 1, 'cp', 1);
  };
  const C = (d) => {
    walk(d, 'bear', Z(2, 235), 'Gấu đứng trên bệ nâng', { hopOn: false });
    walk(d, 'tiger', Z(2, 110), 'Hổ đứng nút GIỮ NÂNG dưới', { hopOn: false });
    wait(d, (s) => s.ob[0].t === 1, 'bệ đưa Gấu lên đỉnh vách', 6);
    walk(d, 'bear', Z(2, 455), 'Gấu lên vách (đi qua nút trên)', { hopOn: false });
    walk(d, 'tiger', Z(2, 235), 'Hổ rời nút, đứng chỗ bệ', { hopOn: false });
    wait(d, (s) => s.ob[0].t === 0, 'bệ hạ xuống đón Hổ', 6);
    walk(d, 'bear', Z(2, 360), 'Gấu đứng nút GIỮ NÂNG trên vách', { hopOn: false });
    wait(d, (s) => s.ob[0].t === 1, 'bệ nâng Hổ lên', 6);
    if (opt.extras) { tigerJump(d, '', (s) => s.tiger.grounded && s.tiger.vy === 0, 'Hổ nhảy lấy pha lê trên giếng'); }
    walk(d, 'tiger', Z(2, 420), 'Hổ lên vách', { hopOn: false });
    station(d, 2, 'cp', 2);
  };
  const D = (d) => {
    const o1 = 1, o2 = 2, o3 = 3, safe1 = (s) => s.ob[o1].ph === 3 && s.ob[o1].cyc % 2 === 0, safe2 = (s) => s.ob[o2].ph === 3 && s.ob[o2].cyc % 2 === 1;
    // Gấu: tới mái 1 sau đợt đá làn trái/phải, ra khe giữa sau đợt làn ngoài của cụm 1, tới mái 2 sau đợt làn ngoài của cụm 2
    wait(d, safe1, 'cụm 1 vừa rơi (làn ngoài)');
    walk(d, 'bear', Z(3, 220), 'Gấu trú dưới mái 1', { hopOn: false });
    wait(d, safe1, 'cụm 1 vừa rơi (làn ngoài)');
    walk(d, 'bear', Z(3, 350), 'Gấu ra khe giữa hai cụm', { hopOn: false });
    wait(d, safe2, 'cụm 2 vừa rơi (làn ngoài)');
    walk(d, 'bear', Z(3, 480), 'Gấu trú dưới mái 2', { hopOn: false });
    // Hổ: cùng đường, rồi Dash qua cụm dày ngay sau khi nhịp thứ nhất vừa rơi, gạt cần TẮT ĐÁ
    wait(d, safe1, 'cụm 1 vừa rơi (làn ngoài)');
    walk(d, 'tiger', Z(3, 350), 'Hổ ra khe giữa', { hopOn: false });
    if (opt.extras) { tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy pha lê'); wait(d, (s) => s.ledger.got['d2-crys-t'], 'pha lê 🐯', 0.1); }
    wait(d, safe2, 'cụm 2 vừa rơi (làn ngoài)');
    walk(d, 'tiger', Z(3, 585), 'Hổ đứng trước cụm dày', { hopOn: false });
    wait(d, (s) => s.ob[o3].ph === 3 && s.ob[o3].t > .3, 'nhịp 1 cụm dày vừa rơi');
    dash(d, 'R');
    walk(d, 'tiger', Z(3, 880), 'Hổ qua cụm dày tới cần gạt', { hopOn: false });
    wait(d, (s) => s.lv[1] && s.ob[3].ph === 0 && s.ob[4].ph === 0, 'cụm dày đã dừng', 4);
    station(d, 3, 'pass', 0);
  };
  const E = (d) => {
    walk(d, 'bear', Z(4, 170), 'Gấu tới sau hộp', { hopOn: false });
    d.until('R', '', (s) => s.xb[1].x >= Z(4, 330), 'Gấu đẩy hộp lên bàn cân trái', { max: 6 });
    K.scale(d, 1, {
      bearToB: () => { bearJump(d, 'R', bearOn(350), 'Gấu trèo lên hộp'); walk(d, 'bear', Z(4, 465), 'Gấu sang bàn cân phải', { hopOn: false }); },
      bearOnBox: () => { bearJump(d, 'R', bearOn(350), 'Gấu trèo lên hộp'); walk(d, 'bear', d.s.xb[1].x + 25, 'Gấu đứng giữa hộp', { hopOn: false }); },
      tigerOnBox: () => walk(d, 'tiger', Z(4, 355), 'Hổ nhảy lên hộp trên bàn cân trái'),
    });
    walk(d, 'tiger', Z(4, 687), 'Hổ chui khe vào giếng', { hopOn: false });
    walk(d, 'bear', Z(4, 505), 'Gấu tới chân bệ trái', { hopOn: false });
    bearJump(d, 'R', (s) => s.bear.grounded && s.bear.on >= 0, 'Gấu nhảy lên bệ trái');
    walk(d, 'bear', Z(4, 580), 'Gấu giữa bệ trái', { hopOn: false });
    wait(d, (s) => s.lv[2], 'Hổ được nâng tới cần gạt: giếng mở', 6);
    station(d, 4, 'cp', 3);
  };
  const F = (d) => {
    walk(d, 'bear', Z(5, 155), 'Gấu đứng đá XEM', { hopOn: false });
    wait(d, (s) => s.pz[2].t > 0, 'chuỗi ghi nhớ hiện', 1);
    K.code(d, 'tiger', 2, 'W2-01 ghi nhớ');
    wait(d, (s) => s.pz[2].ok, 'nhớ đúng: cửa đá mở', 1);
    walk(d, 'tiger', Z(5, 380), 'Hổ xuống đất', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 });
    if (opt.mini) opt.mini(d);
    station(d, 5, 'pass', 1);
  };
  const G = (d) => {
    walk(d, 'tiger', Z(6, 420), 'Hổ tới chân tầng trên', { hopOn: false });
    tigerDJ(d, 'R', tigerOn(260), 'Hổ lên tầng trên');
    if (opt.extras) { walk(d, 'tiger', Z(6, 500), 'Hổ dưới pha lê'); d.hold('', '', 0.01, false, true); wait(d, (s) => s.tiger.grounded, 'Hổ nhảy lấy pha lê', 2); }
    walk(d, 'tiger', Z(6, 501), 'Hổ tới cần gạt');
    wait(d, (s) => s.lv[3], 'Hổ gạt cần: bậc đá hiện', 1);
    walk(d, 'tiger', Z(6, 470), 'Hổ đứng mép trái tầng trên');
    walk(d, 'bear', Z(6, 350), 'Gấu tới chân bậc đá', { hopOn: false });
    bearJump(d, 'R', bearOn(330), 'Gấu lên bậc đá');
    walk(d, 'bear', Z(6, 410), 'Gấu mép bậc', { hopOn: false });
    bearJump(d, 'R', bearOn(260), 'Gấu lên tầng trên');
    walk(d, 'bear', Z(6, 610), 'Gấu đứng giữa sàn nứt', { hopOn: false });
    slam(d);
    wait(d, (s) => s.crk[0], 'Gấu dậm vỡ sàn nứt', 1);
    wait(d, (s) => s.bear.grounded && K.bf(s) > 399, 'Gấu rơi xuống hầm', 2);
    walk(d, 'bear', Z(6, 520), 'Gấu tránh khỏi chỗ dưới lỗ sàn', { hopOn: false });
    walk(d, 'tiger', Z(6, 610), 'Hổ đi tới lỗ sàn', { hopOn: false, stop: (s) => K.tf(s) > 300 });
    wait(d, (s) => s.tiger.grounded && K.tf(s) > 399, 'Hổ rơi xuống hầm', 2);
    walk(d, 'tiger', Z(6, 791), 'Hổ chui khe dưới cổng cuối tới cần gạt', { hopOn: false, stop: (s) => s.lv[4] });
    wait(d, (s) => s.lv[4], 'cổng cuối mở', 1);
    if (opt.extras) { walk(d, 'tiger', Z(6, 810), 'Hổ cạnh rương cuối', { hopOn: false }); walk(d, 'bear', Z(6, 770), 'Gấu cạnh rương cuối', { hopOn: false }); wait(d, (s) => s.ledger.got['g-chest'], 'mở rương cuối', 1); }
    station(d, 6, 'cp', 4);
  };
  const high = (d, k, x, y) => {
    walk(d, 'tiger', Z(k, x), 'đứng dưới đèn');
    tigerDJ(d, '', tigerOn(y), 'nhảy kép lên cần');
  };
  const hit = (d, k, x) => { walk(d, 'bear', Z(k, x), 'đến nút dậm'); slam(d); };
  const H = d => {
    high(d, 7, 330, 245); hit(d, 7, 580); station(d, 7, 'pass', 2);
  };
  const I = d => {
    walk(d, 'bear', Z(8, 407), 'đẩy sát gờ');
    walk(d, 'bear', Z(8, 366), 'lấy đà');
    bearJump(d, 'R', bearOn(350), 'lên hộp');
    bearJump(d, 'R', bearOn(275), 'lên gờ');
    hit(d, 8, 560);
    walk(d, 'tiger', Z(8, 381), 'lấy đà');
    tigerDJ(d, 'R', s => s.tiger.grounded && s.tiger.x > Z(8, 470), 'qua hộp');
    station(d, 8, 'cp', 5);
  };
  const J = d => {
    hit(d, 9, 210); walk(d, 'bear', Z(9, 128), 'lùi'); walk(d, 'tiger', Z(9, 398), 'mép cầu');
    tigerDJ(d, 'R', tigerOn(400), 'qua vực');
    walk(d, 'tiger', Z(9, 670), 'gạt cần nối cầu');
    station(d, 9, 'pass', 3);
  };
  const Latch = d => {
    walk(d, 'bear', Z(10, 210), 'giữ cửa');
    station(d, 10, 'cp', 6);
  };
  const Lift = d => {
    high(d, 11, 255, 240);
    walk(d, 'bear', Z(11, 335), 'lấy đà');
    bearJump(d, 'R', bearOn(330), 'lên bậc');
    bearJump(d, 'R', bearOn(255), 'lên bệ');
    hit(d, 11, 625);
    walk(d, 'tiger', Z(11, 440), 'đến chân bệ');
    tigerDJ(d, 'R', s => s.tiger.grounded && s.tiger.x > Z(11, 540), 'lên bệ đá');
    station(d, 11, 'pass', 4);
  };
  const Ore = d => {
    walk(d, 'bear', Z(12, 516), 'đẩy quặng');
    walk(d, 'tiger', Z(12, 480), 'tới dốc');
    high(d, 12, 695, 245);
    station(d, 12, 'cp', 7);
  };
  const Gems = d => {
    walk(d, 'tiger', Z(13, 370), 'mở khe');
    if (opt.extras) {
      walk(d, 'bear', Z(13, 410), 'lấy đà');
      bearJump(d, 'R', bearOn(320), 'pha lê thấp');
      high(d, 13, 627, 240);
    }
    hit(d, 13, 723); station(d, 13, 'pass', 5);
  };
  const Echo = d => {
    walk(d, 'tiger', Z(14, 195), 'giữ cầu'); hit(d, 14, 705);
    station(d, 14, 'cp', 8);
  };
  const Fire = d => {
    hit(d, 15, 210); high(d, 15, 520, 235); K.goal(d, Z(15, 820));
  };
  return { zones: [A, B, C, D, E, F, G, H, I, J, Latch, Lift, Ore, Gems, Echo, Fire], kit: K };
}

// ---------------------------------------------------------------- W2-02
function w2_02(opt = {}) {
  const K = kit(), { walk, wait, idle, tigerDJ, tigerJump, bearJump, bearOn, tigerOn, station } = K;
  const got = (id) => (s) => !!s.ledger.got[id];
  const ground = (who) => (s) => s[who].grounded && (who === 'bear' ? K.bf(s) : K.tf(s)) > 399;
  // Hổ lên bục đá (mặt y) ở tâm x: đang trên bục thì đi ra khe xuống đất trước (không bước sang bục khác), rồi đi dưới bục, nhảy lên.
  const tigerPad = (d, x, y, what) => {
    if (!ground('tiger')(d.s)) walk(d, 'tiger', x, what + ' (xuống đất)', { hopOn: false, stop: (s) => s.tiger.grounded && (ground('tiger')(s) || Math.abs(K.tf(s) - y) < 2 && Math.abs(s.tiger.x + 20 - x) < 30) });
    if (d.s.tiger.grounded && Math.abs(K.tf(d.s) - y) < 2) { walk(d, 'tiger', x, what, { hopOn: false }); return; }
    walk(d, 'tiger', x, what + ' (dưới bục)', { hopOn: false });
    tigerJump(d, '', tigerOn(y), what);
  };
  const A = (d) => {
    walk(d, 'tiger', 235, 'Hổ tới chân kệ đá', { hopOn: false });
    d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.hold('', '', 0.2);   // nhảy thẳng lên (đi sang ngay thì lọt hành lang dưới)
    d.until('', 'R', tigerOn(260), 'Hổ nhảy kép lên kệ', { max: 3 });
    walk(d, 'tiger', 400, 'Hổ đứng nút GIỮ CỬA', { hopOn: false });
    walk(d, 'bear', 560, 'Gấu qua cửa hành lang dưới tới NÚT NẶNG', { hopOn: false });
    walk(d, 'tiger', 700, 'Hổ qua vách hành lang trên, xuống đất', { hopOn: false });
    station(d, 0, 'pass', 0);
  };
  const B = (d) => {
    walk(d, 'bear', Z(1, 180), 'Gấu đứng bia 1', { hopOn: false });
    if (opt.extras) { d.hold('', '', 0.01, true); wait(d, got('w2b-b-crys-b'), 'Gấu nhảy lấy pha lê', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'tiger', Z(1, 270), 'Hổ tới chân gờ bia 2', { hopOn: false });
    d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.hold('', '', 0.15);
    d.until('', 'R', tigerOn(170), 'Hổ nhảy kép lên gờ bia 2', { max: 3 });
    walk(d, 'tiger', Z(1, 360), 'Hổ đứng bia 2', { hopOn: false });
    wait(d, (s) => s.pz[0].lit === 3, 'cả hai bia sáng', 1);
    if (opt.extras) { walk(d, 'tiger', Z(1, 400), 'Hổ dưới pha lê', { hopOn: false }); tigerJump(d, '', tigerOn(170), 'Hổ nhảy lấy pha lê'); wait(d, got('w2b-b-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'tiger', Z(1, 250), 'Hổ xuống gờ (phía trái)', { hopOn: false, stop: ground('tiger') });
    K.code(d, 'tiger', 0, 'W2-02 mật mã ghép đôi');
    wait(d, (s) => s.pz[0].ok, 'mật mã đúng: cổng mở', 1);
    walk(d, 'tiger', Z(1, 850), 'Hổ xuống bục', { hopOn: false, stop: ground('tiger') });
    station(d, 1, 'cp', 0);
  };
  const C = (d) => {
    if (opt.extras) {
      d.until('R', '', (s) => s.xb[0].x >= Z(2, 300), 'Gấu đẩy hộp vào ĐẶT HỘP', { max: 6 });
      bearJump(d, 'R', bearOn(350), 'Gấu lên hộp');
      walk(d, 'bear', Z(2, 430), 'Gấu vào hốc dưới', { hopOn: false });
      walk(d, 'bear', Z(2, 510), 'Gấu lấy pha lê trong hốc', { hopOn: false });
      walk(d, 'tiger', Z(2, 260), 'Hổ tới cạnh hộp', { hopOn: false });
      tigerJump(d, 'R', ground('tiger'), 'Hổ nhảy qua hộp');
      walk(d, 'tiger', Z(2, 480), 'Hổ vào hốc', { hopOn: false });
      wait(d, got('w2b-c-chest'), 'mở rương chung trong hốc', 1);
      walk(d, 'tiger', Z(2, 372), 'Hổ ra cửa hốc', { hopOn: false });
      walk(d, 'bear', Z(2, 383), 'Gấu ra cửa hốc', { hopOn: false });
      K.hop(d, 'bear', 'L', 0.2, bearOn(350), 'Gấu lên hộp', 0.18);
      walk(d, 'bear', Z(2, 310), 'Gấu mép trái hộp', { hopOn: false });
      K.hop(d, 'bear', 'L', 0.25, bearOn(270), 'Gấu từ hộp lên thẳng bậc 2');
    } else {
      walk(d, 'bear', Z(2, 105), 'Gấu trước hộp', { hopOn: false });
      K.hop(d, 'bear', 'R', 0.2, bearOn(350), 'Gấu lên hộp');
      walk(d, 'bear', Z(2, 185), 'Gấu mép hộp', { hopOn: false });
      K.hop(d, 'bear', 'R', 0.25, bearOn(330), 'Gấu lên bậc 1');
    }
    if (!opt.extras) {
      walk(d, 'bear', Z(2, 250), 'Gấu mép bậc 1', { hopOn: false });
      K.hop(d, 'bear', 'R', 0.3, bearOn(270), 'Gấu lên bậc 2');
    }
    walk(d, 'bear', Z(2, 320), 'Gấu mép bậc 2', { hopOn: false });
    K.hop(d, 'bear', 'R', 0.3, bearOn(260), 'Gấu lên lối trên');
    walk(d, 'bear', Z(2, 500), 'Gấu trên lối trên', { hopOn: false });
    if (!opt.extras) {
      walk(d, 'tiger', Z(2, 112), 'Hổ trước hộp', { hopOn: false });
      K.hop(d, 'tiger', 'R', 0.12, tigerOn(350), 'Hổ lên hộp');
      walk(d, 'tiger', Z(2, 182), 'Hổ mép hộp', { hopOn: false });
      K.hop(d, 'tiger', 'R', 0.12, tigerOn(330), 'Hổ lên bậc 1');
    } else K.hop(d, 'tiger', 'L', 0.15, (s) => tigerOn(330)(s) || tigerOn(270)(s), 'Hổ lên bậc đá');
    if (!tigerOn(270)(d.s)) {
      walk(d, 'tiger', Z(2, 255), 'Hổ mép bậc 1', { hopOn: false });
      K.hop(d, 'tiger', 'R', 0.15, tigerOn(270), 'Hổ lên bậc 2');
    }
    K.hop(d, 'tiger', 'R', 0.2, tigerOn(260), 'Hổ lên lối trên');
    walk(d, 'tiger', Z(2, 400), 'Hổ trên lối trên', { hopOn: false });
    if (opt.extras) {
      walk(d, 'tiger', Z(2, 470), 'Hổ dưới gờ cao', { hopOn: false });
      tigerDJ(d, '', tigerOn(110), 'Hổ nhảy kép lên gờ cao', 0.25);
      walk(d, 'tiger', Z(2, 515), 'Hổ lấy pha lê trên gờ', { hopOn: false });
      wait(d, (s) => s.ledger.got['w2b-c-crys-t1'] && s.ledger.got['w2b-c-crys-t2'], 'hai pha lê 🐯', 0.1);
    }
    walk(d, 'tiger', Z(2, 605), 'Hổ tới mép vực', { hopOn: false, tol: 6 });
    tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép qua vực', 0.3);
    walk(d, 'tiger', Z(2, 820), 'Hổ đứng nút GIỮ CẦU bờ bên kia', { hopOn: false });
    wait(d, (s) => s.pad[4], 'cầu hiện', 0.5);
    walk(d, 'bear', Z(2, 835), 'Gấu qua cầu', { hopOn: false });
    station(d, 2, 'cp', 1);
  };
  const D = (d) => {
    const sc = 1;
    walk(d, 'bear', Z(3, 60), 'Gấu dưới mép gờ', { hopOn: false });
    K.hop(d, 'bear', 'R', 0.2, bearOn(330), 'Gấu nhảy lên gờ');
    d.until('R', '', (s) => s.xb[1].x > Z(3, 221), 'Gấu đẩy hộp rơi khỏi gờ', { max: 4 });
    wait(d, (s) => s.xb[1].y + 50 > 399, 'hộp chạm đất', 2);
    walk(d, 'bear', Z(3, 45), 'Gấu xuống gờ phía trái', { hopOn: false });
    d.until('R', '', (s) => s.xb[1].x >= Z(3, 280), 'Gấu đẩy hộp lên bàn cân trái', { max: 6 });
    K.scale(d, sc, {
      bearToB: () => { K.hop(d, 'bear', 'R', 0.2, bearOn(350), 'Gấu lên hộp', 0.18); walk(d, 'bear', Z(3, 400), 'Gấu sang bàn cân phải', { hopOn: false }); },
      bearOnBox: () => { K.hop(d, 'bear', 'R', 0.2, bearOn(350), 'Gấu lên hộp', 0.18); walk(d, 'bear', d.s.xb[1].x + 25, 'Gấu đứng giữa hộp', { hopOn: false }); },
      tigerOnBox: () => walk(d, 'tiger', Z(3, 305), 'Hổ lên hộp trên bàn cân trái'),
    });
    if (opt.extras) { walk(d, 'tiger', Z(3, 670), 'Hổ trên cầu dưới pha lê', { hopOn: false }); tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy pha lê', 0.25); wait(d, got('w2b-d-crys-t'), 'pha lê 🐯', 0.1); }
    station(d, 3, 'cp', 2);
  };
  const E = (d) => {
    const ok0 = (s) => s.ob[0].ph === 3 && s.ob[0].cyc % 2 === 0, ok1 = (s) => s.ob[0].ph === 3 && s.ob[0].cyc % 2 === 1;
    for (const who of ['bear', 'tiger']) {
      wait(d, ok0, 'đợt làn 0-2-4 vừa rơi');
      walk(d, who, Z(4, 250), who + ' trú dưới mái 1', { hopOn: false });
      wait(d, ok1, 'đợt làn 1-3 vừa rơi');
      walk(d, who, Z(4, 390), who + ' trú dưới mái 2', { hopOn: false });
      wait(d, ok0, 'đợt làn 0-2-4 vừa rơi');
      walk(d, who, Z(4, who === 'bear' ? 520 : 545), who + ' qua hết làn đá', { hopOn: false });
    }
    walk(d, 'tiger', Z(4, 666), 'Hổ chui khe dưới cửa đá, gạt cần', { hopOn: false, stop: (s) => s.lv[0] });
    if (opt.extras) { walk(d, 'tiger', Z(4, 720), 'Hổ dưới pha lê', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy pha lê'); wait(d, got('w2b-e-crys-t'), 'pha lê 🐯', 0.1); }
    station(d, 4, 'cp', 3);
  };
  const F = (d) => {
    const mem = 2;
    walk(d, 'bear', Z(5, 115), 'Gấu đứng đá XEM', { hopOn: false });
    wait(d, (s) => s.pz[mem].t > 0, 'chuỗi ghi nhớ hiện', 1);
    K.code(d, 'tiger', mem, 'W2-02 bia ký ức');
    wait(d, (s) => s.pz[mem].ok, 'nhớ đúng: cửa đá mở', 1);
    if (opt.extras) {
      tigerPad(d, Z(5, 555), 290, 'Hổ lên bục ▲'); tigerJump(d, '', tigerOn(290), 'Hổ nhảy lấy pha lê'); wait(d, got('w2b-f-crys-t'), 'pha lê 🐯', 0.1);
      walk(d, 'bear', Z(5, 225), 'Gấu dưới bục thấp', { hopOn: false }); bearJump(d, '', bearOn(340), 'Gấu lên bục lấy pha lê'); wait(d, got('w2b-f-crys-b'), 'pha lê 🐻', 0.1);
      walk(d, 'bear', Z(5, 140), 'Gấu xuống bục', { hopOn: false, stop: ground('bear') });
    }
    walk(d, 'tiger', Z(5, 610), 'Hổ xuống đất trước cửa', { hopOn: false, stop: ground('tiger') });
    if (opt.mini) opt.mini(d);
    station(d, 5, 'pass', 1);
  };
  const G = (d) => {
    walk(d, 'bear', Z(6, 100), 'Gấu đứng trước suối', { hopOn: false });
    walk(d, 'tiger', Z(6, 45), 'Hổ lùi lấy đà', { hopOn: false });
    K.hop(d, 'tiger', 'R', 0.22, (s) => s.riding, 'Hổ nhảy lên đầu Gấu');
    idle(d, 0.1);
    if (opt.extras) {
      walk(d, 'bear', Z(6, 470), 'Gấu cõng Hổ tới dưới pha lê', { hopOn: false });
      tigerJump(d, '', (s) => s.riding && s.tiger.vy === 0, 'Hổ nhảy thẳng lên rồi rơi lại đầu Gấu'); wait(d, got('w2b-g-crys-t'), 'pha lê 🐯', 0.1);
    }
    walk(d, 'bear', Z(6, 800), 'Gấu cõng Hổ lội qua suối', { hopOn: false });
    station(d, 6, 'cp', 4);
  };
  const X = ext(K, 'W2-02'), { at, fin, up, upR, low, bj, tj, go, ride, slamAt, split } = X, ex = opt.extras;
  const pick = (d, id) => X.got(d, id);
  const H = (d) => {
    const { pz } = at(7);
    go(d, 'tiger', 7, 275, 'Hổ tới bia tối'); wait(d, (s) => s.tiger.grounded && !s.pz[pz[0]].lit, 'bia chưa sáng', 1);
    go(d, 'bear', 7, 105, 'Gấu GIỮ ĐÈN'); wait(d, (s) => s.pz[pz[0]].lit, 'bia sáng', 0.5);
    if (ex) { bj(d, 'Gấu nhảy lấy pha lê'); pick(d, 'w2b-h-crys-b'); go(d, 'tiger', 7, 370, 'Hổ dưới pha lê'); tj(d, 'Hổ nhảy'); pick(d, 'w2b-h-crys-t'); }
    K.code(d, 'tiger', pz[0], 'đèn soi bia');
    go(d, 'tiger', 7, 870, 'Hổ xuống bục', { stop: (s) => low('tiger')(s) && s.tiger.x > Z(7, 740) });
    fin(d, 7);
  };
  const I = (d) => {
    const { pz } = at(8);
    go(d, 'bear', 8, 245, 'Gấu đọc bia dưới'); wait(d, (s) => s.pz[pz[0]].lit, 'bia dưới sáng', 0.5);
    go(d, 'tiger', 8, 110, 'Hổ dưới mép vách'); upR(d, 220, 'Hổ lên hành lang trên');
    K.code(d, 'tiger', pz[0], 'phòng trên');
    go(d, 'tiger', 8, 680, 'Hổ đọc bia trên', { stop: (s) => s.pz[pz[1]].lit && s.tiger.x > Z(8, 655) }); wait(d, (s) => s.pz[pz[1]].lit, 'bia trên sáng', 1);
    if (ex) { go(d, 'tiger', 8, 590, 'Hổ dưới pha lê'); tj(d, 'Hổ nhảy'); pick(d, 'w2b-i-crys-t'); }
    K.code(d, 'bear', pz[1], 'phòng dưới');
    fin(d, 8);
  };
  const J = (d) => {
    const { pz } = at(9);
    go(d, 'bear', 9, 140, 'Gấu đứng đá XEM'); wait(d, (s) => s.pz[pz[0]].t > 0, 'pha lê sáng', 0.5);
    go(d, 'tiger', 9, 500, 'Hổ chui khe sang phòng phải');
    split(d, pz[0], (P) => (P.x < Z(9, 450) ? 'bear' : 'tiger'));
    if (ex) {
      go(d, 'tiger', 9, 730, 'Hổ xuống dưới pha lê', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(9, 730)) < 3 }); up(d, low('tiger'), 'Hổ nhảy kép'); pick(d, 'w2b-j-crys-t');
      go(d, 'bear', 9, 200, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2b-j-crys-b');
    }
    fin(d, 9);
  };
  const Kk = (d) => {
    const { lv } = at(10);
    go(d, 'tiger', 10, 274, 'Hổ dưới bục đèn'); up(d, tigerOn(190), 'Hổ lên bục đèn'); wait(d, (s) => s.lv[lv[0]], 'đèn bật', 0.5);
    if (ex) {
      go(d, 'bear', 10, 670, 'Gấu vào hốc'); go(d, 'tiger', 10, 640, 'Hổ vào hốc', { stop: (s) => s.ledger.got['w2b-k-chest'] }); pick(d, 'w2b-k-chest');
    }
    go(d, 'bear', 10, 365, 'Gấu trước bậc sáng'); K.hop(d, 'bear', 'R', 0.2, bearOn(330), 'Gấu lên bậc 1');
    go(d, 'bear', 10, 445, 'Gấu mép bậc 1'); K.hop(d, 'bear', 'R', 0.3, bearOn(262), 'Gấu lên bậc 2');
    go(d, 'bear', 10, 530, 'Gấu mép bậc 2'); K.hop(d, 'bear', 'R', 0.35, bearOn(195), 'Gấu lên gờ');
    go(d, 'bear', 10, 830, 'Gấu xuống bên phải gờ', { stop: low('bear') });
    go(d, 'tiger', 10, 415, 'Hổ dưới bậc 1', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(10, 415)) < 3 }); tj(d, 'Hổ lên bậc 1');
    K.hop(d, 'tiger', 'R', 0.3, tigerOn(262), 'Hổ lên bậc 2'); K.hop(d, 'tiger', 'R', 0.4, tigerOn(195), 'Hổ lên gờ');
    if (ex) { go(d, 'tiger', 10, 660, 'Hổ dưới pha lê'); tj(d, 'Hổ nhảy'); pick(d, 'w2b-k-crys-t'); }
    fin(d, 10);
  };
  const Lk = (d) => {
    const { ob } = at(11);
    go(d, 'bear', 11, 125, 'Gấu giữ đèn đầu'); wait(d, (s) => s.ob[ob[0]].k === 0, 'chông 1 thụt', 1);
    go(d, 'tiger', 11, 455, 'Hổ sang đảo giữ đèn giữa'); wait(d, (s) => s.ob[ob[1]].k === 0, 'chông 2 thụt', 1);
    go(d, 'bear', 11, 450, 'Gấu sang đảo'); if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2b-l-crys-b'); }
    go(d, 'bear', 11, 775, 'Gấu giữ đèn cuối');
    if (ex) { go(d, 'tiger', 11, 615, 'Hổ dưới pha lê'); up(d, low('tiger'), 'Hổ nhảy kép'); pick(d, 'w2b-l-crys-t'); }
    go(d, 'tiger', 11, 840, 'Hổ qua chông 2'); fin(d, 11);
  };
  const M = (d) => {
    const { pz } = at(12), b = (n) => (s) => s.pz[pz[0]].lit & n;
    go(d, 'bear', 12, 230, 'Gấu GIỮ ĐÈN'); if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2b-m-crys-b'); }
    go(d, 'tiger', 12, 262, 'Hổ dưới mép gờ'); upR(d, 170, 'Hổ lên gờ'); go(d, 'tiger', 12, 335, 'Hổ đọc bia trên'); wait(d, b(2), 'bia trên sáng', 0.5);
    go(d, 'tiger', 12, 412, 'Hổ GIỮ ĐÈN trên gờ'); if (ex) { tj(d, 'Hổ nhảy'); pick(d, 'w2b-m-crys-t'); }
    go(d, 'bear', 12, 110, 'Gấu đọc bia dưới'); wait(d, b(1), 'bia dưới sáng', 0.5);
    go(d, 'tiger', 12, 255, 'Hổ xuống gờ bên trái', { stop: low('tiger') });
    K.code(d, 'tiger', pz[0], 'đèn cho nhau');
    go(d, 'tiger', 12, 870, 'Hổ xuống bục', { stop: (s) => low('tiger')(s) && s.tiger.x > Z(12, 790) }); fin(d, 12);
  };
  const N = (d) => {
    const { lv } = at(13);
    ride(d, 13, 100); go(d, 'bear', 13, 375, 'Gấu cõng Hổ dưới bục đèn');
    d.hold('', '', 0.01, false, true); d.hold('', '', 0.4); d.hold('', '', 0.01, false, true); wait(d, tigerOn(105), 'Hổ nhảy kép từ đầu Gấu lên bục', 2); wait(d, (s) => s.lv[lv[0]], 'đèn bật: cổng mở', 0.5);
    go(d, 'bear', 13, 445, 'Gấu đón bên phải bục'); go(d, 'tiger', 13, 470, 'Hổ bước xuống đầu Gấu', { stop: (s) => s.riding }); wait(d, (s) => s.riding, 'Hổ ngồi lại', 1);
    if (ex) { go(d, 'bear', 13, 660, 'Gấu dưới pha lê'); d.hold('', '', 0.01, false, true); wait(d, (s) => s.riding && s.tiger.vy === 0, 'Hổ nhảy rồi đáp lại', 2); pick(d, 'w2b-n-crys-t'); }
    go(d, 'bear', 13, 790, 'Gấu cõng Hổ lên bờ'); fin(d, 13);
  };
  const O = (d) => {
    const { pz } = at(14);
    go(d, 'tiger', 14, 130, 'Hổ dưới đá XEM'); up(d, tigerOn(232), 'Hổ lên đá XEM'); wait(d, (s) => s.pz[pz[0]].t > 0, 'pha lê sáng', 0.5);
    if (ex) { K.hop(d, 'tiger', 'R', 0.45, low('tiger'), 'Hổ nhảy lấy pha lê'); pick(d, 'w2b-o-crys-t'); go(d, 'tiger', 14, 100, 'Hổ nhường lối'); }
    K.code(d, 'bear', pz[0], 'ký ức trong tối');
    if (ex) { go(d, 'bear', 14, 255, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2b-o-crys-b'); }
    fin(d, 14);
  };
  const P = (d) => {
    const { pz, lv, sw } = at(15), b = (n) => (s) => s.pz[pz[0]].lit & n;
    go(d, 'tiger', 15, 86, 'Hổ dưới bục đèn'); up(d, tigerOn(200), 'Hổ lên bục đèn'); wait(d, (s) => s.lv[lv[0]], 'đèn 1', 0.5);
    go(d, 'bear', 15, 190, 'Gấu đọc bia 1'); wait(d, b(1), 'bia 1 sáng', 0.5);
    slamAt(d, 15, 265, 'Gấu dậm công tắc đèn'); wait(d, (s) => s.sw[sw[0]], 'đèn 2', 0.5);
    go(d, 'bear', 15, 340, 'Gấu GIỮ ĐÈN'); go(d, 'tiger', 15, 262, 'Hổ dưới mép gờ', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(15, 262)) < 3 });
    upR(d, 170, 'Hổ lên gờ'); go(d, 'tiger', 15, 335, 'Hổ đọc bia 2'); wait(d, b(2), 'bia 2 sáng', 0.5);
    if (ex) { tj(d, 'Hổ nhảy'); pick(d, 'w2b-p-crys-t'); }
    go(d, 'tiger', 15, 450, 'Hổ đọc bia 3', { stop: (s) => low('tiger')(s) && b(4)(s) }); wait(d, b(4), 'bia 3 sáng', 1);
    K.code(d, 'tiger', pz[0], 'đại sảnh');
    if (ex) { go(d, 'bear', 15, 450, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2b-p-crys-b'); }
    go(d, 'tiger', 15, 870, 'Hổ xuống bục', { stop: (s) => low('tiger')(s) && s.tiger.x > Z(15, 772) })
    K.goal(d, Z(15, 820));
  };
  return { zones: [A, B, C, D, E, F, G, H, I, J, Kk, Lk, M, N, O, P], kit: K };
}

// ---------------------------------------------------------------- W2-03
function w2_03(opt = {}) {
  const K = kit(), { walk, wait, idle, tigerJump, bearOn, tigerOn, station, hop, slam } = K;
  const got = (id) => (s) => !!s.ledger.got[id];
  const ground = (who) => (s) => s[who].grounded && (who === 'bear' ? K.bf(s) : K.tf(s)) > 399;
  const tigerUp = (d, cond, what) => { d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.until('', '', cond, what, { max: 3 }); };
  const tigerPad = (d, x, y, what) => {
    if (!ground('tiger')(d.s)) walk(d, 'tiger', x, what + ' (xuống đất)', { hopOn: false, stop: (s) => s.tiger.grounded && (ground('tiger')(s) || Math.abs(K.tf(s) - y) < 2 && Math.abs(s.tiger.x + 20 - x) < 30) });
    if (d.s.tiger.grounded && Math.abs(K.tf(d.s) - y) < 2) { walk(d, 'tiger', x, what, { hopOn: false }); return; }
    walk(d, 'tiger', x, what + ' (dưới bục)', { hopOn: false });
    tigerJump(d, '', tigerOn(y), what);
  };
  const A = (d) => {
    d.until('R', '', (s) => s.xb[0].x > 200, 'Gấu đẩy hộp xuống dốc', { max: 4 });
    wait(d, (s) => s.xb[0].vx === 0 && s.xb[0].y > 349, 'hộp trượt xong', 4);
    wait(d, (s) => s.pad[1], 'hộp nằm trên ĐẶT HỘP', 0.1);
    walk(d, 'tiger', 645, 'Hổ (nhảy qua hộp) dưới bục cần gạt');
    tigerUp(d, tigerOn(200), 'Hổ nhảy kép lên bục');
    wait(d, (s) => s.lv[0], 'cần gạt bật: cổng mở', 1);
    if (opt.extras) { tigerJump(d, '', tigerOn(200), 'Hổ nhảy lấy pha lê'); wait(d, got('w2c-a-crys-t'), 'pha lê 🐯', 0.1); }
    const bx = d.s.xb[0].x;
    walk(d, 'bear', bx - 34, 'Gấu sát trái hộp', { hopOn: false });
    hop(d, 'bear', 'R', 0.2, bearOn(350), 'Gấu lên hộp', 0.18);
    if (opt.extras) wait(d, got('w2c-a-crys-b'), 'pha lê 🐻 trên hộp', 0.5);
    station(d, 0, 'cp', 0);
    wait(d, (s) => s.pad[1], 'hộp vẫn nằm trên ĐẶT HỘP', 0.1);
  };
  const B = (d) => {
    walk(d, 'bear', Z(1, 600), 'Gấu sát trái hộp', { hopOn: false });
    hop(d, 'bear', 'R', 0.3, (s) => s.bear.grounded, 'Gấu nhảy lên hộp', 0.15);
    walk(d, 'bear', d.s.xb[1].x + 85, 'Gấu xuống bên phải hộp', { hopOn: false, stop: (s) => s.bear.x > s.xb[1].x + 50 && ground('bear')(s) });
    d.until('L', '', (s) => s.xb[1].x <= Z(1, 225), 'Gấu đẩy ngược hộp lên bàn cân trái', { max: 6 });
    K.scale(d, 0, {
      bearToB: () => {
        walk(d, 'bear', Z(1, 475), 'Gấu sang bàn cân phải', { hopOn: false });
        if (opt.extras) { d.hold('', '', 0.01, true); wait(d, got('w2c-b-crys-b'), 'pha lê 🐻', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
      },
      bearOnBox: () => { walk(d, 'bear', d.s.xb[1].x + 50 + 34, 'Gấu sát phải hộp', { hopOn: false }); hop(d, 'bear', 'L', 0.3, bearOn(350), 'Gấu lên hộp', 0.15); walk(d, 'bear', d.s.xb[1].x + 25, 'Gấu đứng giữa hộp', { hopOn: false }); },
      tigerOnBox: () => { walk(d, 'tiger', Z(1, 190), 'Hổ sát trái hộp', { hopOn: false }); hop(d, 'tiger', 'R', 0.1, tigerOn(350), 'Hổ lên hộp', 0.12); walk(d, 'tiger', Z(1, 250), 'Hổ giữa hộp', { hopOn: false }); },
    });
    if (opt.extras && d.s.bear.x + BW / 2 < Z(1, 420)) { walk(d, 'bear', Z(1, 475), 'Gấu tới chỗ pha lê', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w2c-b-crys-b'), 'pha lê 🐻', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    if (opt.extras) {
      const onBox = (q) => q.tiger.grounded && Math.abs(q.tiger.y + TH - 350) < 2 && Math.abs(q.tiger.x + TW / 2 - (q.xb[1].x + 25)) < 25;
      if (!onBox(d.s)) {   // mẫu cân 1 / 3: Hổ không ở trên hộp → về đứng trên hộp (cân đã chốt)
        const bx = d.s.xb[1].x, right = d.s.tiger.x + TW / 2 > bx + 25;   // Hổ đang ở phía nào của hộp
        walk(d, 'tiger', right ? bx + 50 + 30 : bx - 30, 'Hổ sát hộp', { hopOn: false });
        hop(d, 'tiger', right ? 'L' : 'R', 0.1, tigerOn(350), 'Hổ lên hộp', 0.12);
        walk(d, 'tiger', Z(1, 250), 'Hổ giữa hộp', { hopOn: false });
      }
      tigerJump(d, '', tigerOn(350), 'Hổ nhảy lấy pha lê'); wait(d, got('w2c-b-crys-t'), 'pha lê 🐯', 0.1);
    }
    station(d, 1, 'cp', 1);
  };
  const C = (d) => {
    walk(d, 'tiger', Z(2, 455), 'Hổ đứng bệ đối trọng phải', { hopOn: false });
    walk(d, 'bear', Z(2, 100), 'Gấu trước bệ trái', { hopOn: false });
    hop(d, 'bear', 'R', 0.25, (s) => s.bear.grounded && s.bear.on >= 0, 'Gấu nhảy lên bệ trái');
    walk(d, 'bear', Z(2, 180), 'Gấu giữa bệ trái', { hopOn: false });
    wait(d, (s) => s.ob[0].t === 1, 'Hổ được kéo lên tầng trên', 6);
    walk(d, 'tiger', Z(2, 540), 'Hổ lên tầng trên', { hopOn: false });
    if (opt.extras) { walk(d, 'tiger', Z(2, 530), 'Hổ dưới pha lê', { hopOn: false }); tigerJump(d, '', tigerOn(130), 'Hổ nhảy lấy pha lê'); wait(d, got('w2c-c-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'bear', Z(2, 370), 'Gấu xuống, đứng lên bệ nâng giữa', { hopOn: false, stop: (s) => s.bear.grounded && K.bf(s) > 399 && Math.abs(s.bear.x + 31 - Z(2, 370)) < 3 });
    walk(d, 'tiger', Z(2, 620), 'Hổ đứng nút GỌI BỆ trên vách', { hopOn: false });
    wait(d, (s) => s.ob[1].t === 1, 'bệ chở Gấu lên tầng trên', 6);
    walk(d, 'bear', Z(2, 560), 'Gấu sang tầng trên', { hopOn: false });
    if (opt.extras) {
      walk(d, 'bear', Z(2, 720), 'Gấu xuống bên phải vách', { hopOn: false });
      d.hold('', '', 0.01, true); wait(d, got('w2c-c-crys-b'), 'pha lê 🐻', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2);
    }
    station(d, 2, 'cp', 2);
  };
  const D = (d) => {
    walk(d, 'tiger', Z(3, 400), 'Hổ dưới đầu phải bập bênh', { hopOn: false });
    tigerJump(d, '', (s) => s.tiger.grounded && s.tiger.on >= 0, 'Hổ nhảy lên đầu phải');
    wait(d, (s) => s.ob[2].tilt === -1, 'đầu phải hạ hẳn', 3);
    walk(d, 'bear', Z(3, 225), 'Gấu dưới đầu trái', { hopOn: false });
    d.hold('', '', 0.01, true); d.hold('', '', 0.25); d.hold('', '', 0.01, false, false, true);
    wait(d, (s) => s.tiger.vy < -300, 'Hổ được phóng lên', 1);
    d.until('', 'R', (s) => s.tiger.x + 40 > Z(3, 420), 'Hổ lái sang bục', { max: 1 });
    wait(d, tigerOn(40), 'Hổ đáp bục cần gạt', 3);
    walk(d, 'tiger', Z(3, 470), 'Hổ chạm cần gạt', { hopOn: false });
    wait(d, (s) => s.lv[1], 'cổng mở', 0.5);
    if (opt.extras) {
      walk(d, 'tiger', Z(3, 560), 'Hổ xuống đất dưới pha lê', { hopOn: false, stop: (s) => ground('tiger')(s) });
      walk(d, 'tiger', Z(3, 560), 'Hổ dưới pha lê', { hopOn: false });
      tigerUp(d, (s) => s.tiger.grounded, 'Hổ nhảy kép lấy pha lê'); wait(d, got('w2c-d-crys-t'), 'pha lê 🐯', 0.1);
      walk(d, 'bear', Z(3, 720), 'Gấu dưới pha lê', { hopOn: false });
      d.hold('', '', 0.01, true); wait(d, got('w2c-d-crys-b'), 'pha lê 🐻', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2);
    }
    station(d, 3, 'cp', 3);
  };
  const E = (d) => {
    walk(d, 'bear', Z(4, 46), 'Gấu đứng NÚT NẶNG', { hopOn: false });
    walk(d, 'tiger', Z(4, 135), 'Hổ dưới NÚT CAO', { hopOn: false });
    tigerUp(d, tigerOn(230), 'Hổ nhảy kép lên NÚT CAO');
    wait(d, (s) => s.ob[3].open, 'cổng hẹn giờ mở', 0.5);
    if (opt.extras) { tigerJump(d, '', tigerOn(230), 'Hổ nhảy lấy pha lê'); wait(d, got('w2c-e-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'tiger', Z(4, 270), 'Hổ qua cổng, đứng nút GỌI BỆ', { hopOn: false });
    walk(d, 'bear', Z(4, 360), 'Gấu qua cổng, bước lên bệ', { hopOn: false });
    wait(d, (s) => s.ob[4].t === 1, 'bệ chở Gấu qua vực', 8);
    walk(d, 'bear', Z(4, 845), 'Gấu lên bờ phải', { hopOn: false });
    walk(d, 'tiger', Z(4, 249), 'Hổ bước khỏi nút', { hopOn: false });
    walk(d, 'tiger', Z(4, 270), 'Hổ đứng lại nút GỌI BỆ', { hopOn: false });
    wait(d, (s) => s.ob[4].t === 0, 'bệ về bờ trái', 8);
    walk(d, 'tiger', Z(4, 360), 'Hổ bước lên bệ', { hopOn: false });
    wait(d, (s) => s.ob[4].t === 1, 'bệ chở Hổ qua vực', 8);
    station(d, 4, 'pass', 0);
  };
  const F = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(5, 180), 'Gấu dưới đá', { hopOn: false });
      K.bearJump(d, '', bearOn(330), 'Gấu lên đá'); wait(d, got('w2c-f-crys-b'), 'pha lê 🐻', 0.1);
      walk(d, 'bear', Z(5, 360), 'Gấu trước tảng đá', { hopOn: false, stop: (s) => ground('bear')(s) && Math.abs(s.bear.x + 31 - Z(5, 360)) < 3 });
      hop(d, 'bear', 'R', 0.2, bearOn(320), 'Gấu lên tảng đá');
      walk(d, 'bear', Z(5, 445), 'Gấu sang mép phải tảng đá', { hopOn: false });
      walk(d, 'tiger', Z(5, 295), 'Hổ dưới bục cao', { hopOn: false });
      tigerUp(d, tigerOn(200), 'Hổ lên bục cao'); tigerJump(d, '', tigerOn(200), 'Hổ nhảy lấy pha lê'); wait(d, got('w2c-f-crys-t'), 'pha lê 🐯', 0.1);
      walk(d, 'tiger', Z(5, 440), 'Hổ nhảy xuống đầu Gấu trên tảng đá', { hopOn: false, stop: got('w2c-f-chest') });
      wait(d, got('w2c-f-chest'), 'mở rương chung', 1);
    }
    if (opt.mini) opt.mini(d);
    station(d, 5, 'cp', 4);
  };
  const G = (d) => {
    walk(d, 'bear', Z(6, 200), 'Gấu vào hốc: đọc bia, giữ cửa', { hopOn: false });
    wait(d, (s) => s.pz[1].lit, 'bia sáng', 0.5);
    K.code(d, 'tiger', 1, 'W2-03 cửa cân cuối');
    wait(d, (s) => s.pz[1].ok, 'mật mã đúng: cổng mở', 1);
    if (opt.extras) {
      tigerJump(d, '', tigerOn(340), 'Hổ nhảy lấy pha lê'); wait(d, got('w2c-g-crys-t'), 'pha lê 🐯', 0.1);
      walk(d, 'tiger', Z(6, 655), 'Hổ dưới tảng đá', { hopOn: false, stop: (s) => ground('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(6, 655)) < 3 });
      if (!ground('tiger')(d.s)) walk(d, 'tiger', Z(6, 655), 'Hổ dưới tảng đá', { hopOn: false });
      tigerJump(d, '', tigerOn(300), 'Hổ lên tảng đá');
      walk(d, 'bear', Z(6, 640), 'Gấu cạnh tảng đá', { hopOn: false });
      d.hold('', '', 0.01, true); wait(d, got('w2c-g-chest'), 'mở rương chung', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2);
    }
    station(d, 6, 'ps', 1);
  };
  const X = ext(K, 'W2-03'), { at, fin, up, upR, low, bj, tj, go, ride } = X, ex = opt.extras, pick = X.got;
  const push = (d, k, i, x, what) => d.until('R', '', (s) => s.xb[i].x >= Z(k, x), what, { max: 8 });
  const onBox = (d, what) => hop(d, 'bear', 'R', 0.2, bearOn(350), what, 0.18);
  // Hổ lên hộp i từ bên trái / phải
  const tigerBox = (d, i, dirn) => { walk(d, 'tiger', d.s.xb[i].x + (dirn === 'R' ? -30 : 80), 'Hổ sát hộp', { hopOn: false }); hop(d, 'tiger', dirn, 0.1, tigerOn(350), 'Hổ lên hộp', 0.12); walk(d, 'tiger', d.s.xb[i].x + 25, 'Hổ giữa hộp', { hopOn: false }); };
  const H = (d) => {
    const { xb, pad } = at(7), b = xb[0];
    push(d, 7, b, 355, 'Gấu đẩy hộp vào ⚖ 5'); onBox(d, 'Gấu đứng lên hộp'); wait(d, (s) => s.pad[pad[0]], '⚖ 5 đủ', 0.5);
    if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2c-h-crys-b'); }
    walk(d, 'tiger', Z(7, 590), 'Hổ nhảy qua hộp tới ⚖ 1', { hopOn: true }); if (!d.s.pad[pad[1]]) go(d, 'tiger', 7, 590, 'Hổ đứng ⚖ 1');
    if (ex) { tj(d, 'Hổ nhảy'); pick(d, 'w2c-h-crys-t'); }
    fin(d, 7);
  };
  const I = (d) => {
    const { xb, ob } = at(8), b = xb[0];
    if (ex) { go(d, 'tiger', 8, 140, 'Hổ dưới pha lê'); up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2c-i-crys-t'); }
    go(d, 'tiger', 8, 100, 'Hổ chờ cạnh nút');
    push(d, 8, b, 400, 'Gấu đẩy hộp lên bệ');
    go(d, 'tiger', 8, 135, 'Hổ GIỮ NÂNG'); wait(d, (s) => s.ob[ob[0]].t === 1, 'bệ chở Gấu và hộp lên', 6);
    push(d, 8, b, 605, 'Gấu đẩy hộp vào ĐẶT HỘP');
    if (ex) { go(d, 'bear', 8, 500, 'Gấu lùi lại dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2c-i-crys-b'); }
    walk(d, 'bear', Z(8, 810), 'Gấu qua hộp, xuống đất'); fin(d, 8);
  };
  const J = (d) => {
    const { ob } = at(9);
    go(d, 'tiger', 9, 150, 'Hổ lấy đà'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded && s.tiger.on >= 0 && s.tiger.x > Z(9, 440), 'Hổ nhảy kép ra nửa xa', 0.35); wait(d, (s) => s.ob[ob[0]].tilt === -1, 'đầu gần nhổng lên', 3);
    if (ex) { go(d, 'tiger', 9, 555, 'Hổ dưới pha lê'); tj(d, 'Hổ nhảy'); pick(d, 'w2c-j-crys-t'); }
    go(d, 'bear', 9, 170, 'Gấu lấy đà'); K.bearJump(d, 'R', (s) => s.bear.grounded && s.bear.on >= 0, 'Gấu nhảy lên cầu');
    go(d, 'bear', 9, 612, 'Gấu chạy sang mép xa', { stop: (s) => s.bear.x > Z(9, 565) }); K.bearJump(d, 'R', (s) => s.bear.grounded && s.bear.on < 0, 'Gấu nhảy lên bờ'); go(d, 'bear', 9, 765, 'Gấu lên bờ'); if (ex) { go(d, 'bear', 9, 765, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2c-j-crys-b'); }
    go(d, 'tiger', 9, 600, 'Hổ ra mép cầu', { stop: (s) => s.tiger.x > Z(9, 575) }); tigerJump(d, 'R', (s) => s.tiger.grounded && s.tiger.on < 0, 'Hổ nhảy lên bờ'); fin(d, 9);
  };
  const Kd = (d) => {
    const { xb, pad } = at(10), b = xb[0];
    go(d, 'bear', 10, 455, 'Gấu dưới bậc'); bj(d, 'Gấu lên bậc'); if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2c-k-crys-b'); }
    go(d, 'bear', 10, 480, 'Gấu mép bậc'); hop(d, 'bear', 'R', 0.3, (s) => s.bear.grounded, 'Gấu lên gờ');
    d.until('R', '', (s) => s.xb[b].x > Z(10, 670), 'Gấu đẩy hộp rơi khỏi gờ', { max: 4 }); wait(d, (s) => s.pad[pad[1]], 'hộp nằm trên ⚖ 2', 2);
    go(d, 'bear', 10, 305, 'Gấu xuống đất đứng ⚖ 4', { stop: (s) => low('bear')(s) && Math.abs(s.bear.x + 31 - Z(10, 305)) < 3 });
    if (ex) { go(d, 'tiger', 10, 470, 'Hổ dưới bậc'); up(d, (s) => s.tiger.grounded, 'Hổ lên bậc'); hop(d, 'tiger', 'R', 0.4, tigerOn(250), 'Hổ lên gờ'); go(d, 'tiger', 10, 605, 'Hổ dưới pha lê'); if (!d.s.ledger.got['w2c-k-crys-t']) tj(d, 'Hổ nhảy'); pick(d, 'w2c-k-crys-t'); go(d, 'tiger', 10, 380, 'Hổ xuống', { stop: low('tiger') }); go(d, 'tiger', 10, 225, 'Hổ về trước ⚖ 4'); }
    go(d, 'tiger', 10, 250, 'Hổ lấy đà'); hop(d, 'tiger', 'R', 0.22, (s) => s.riding, 'Hổ nhảy lên đầu Gấu'); wait(d, (s) => s.pad[pad[0]], '⚖ 4 đủ', 1);
    walk(d, 'bear', d.s.xb[b].x - 34, 'Gấu cõng Hổ tới sát hộp', { hopOn: false }); onBox(d, 'Gấu lên hộp'); walk(d, 'bear', Z(10, 860), 'Gấu qua cửa', { hopOn: false, stop: (s) => s.bear.x > Z(10, 800) }); fin(d, 10);
  };
  const Lh = (d) => {
    const { xb } = at(11), [b1, b2] = xb;
    walk(d, 'tiger', Z(11, 275), 'Hổ dưới bục GIỮ CỬA'); up(d, tigerOn(195), 'Hổ lên GIỮ CỬA'); if (ex) { tj(d, 'Hổ nhảy'); pick(d, 'w2c-l-crys-t'); }
    go(d, 'bear', 11, 115, 'Gấu sát hộp 1'); onBox(d, 'Gấu lên hộp 1'); go(d, 'bear', 11, 250, 'Gấu xuống giữa hai hộp', { stop: low('bear') });
    push(d, 11, b2, 598, 'Gấu đẩy hộp 2 tới chân gờ');
    go(d, 'bear', 11, 240, 'Gấu quay lại'); hop(d, 'bear', 'L', 0.3, bearOn(350), 'Gấu lên hộp 1', 0.15); go(d, 'bear', 11, 100, 'Gấu xuống bên trái', { stop: (s) => low('bear')(s) && s.bear.x + 62 < s.xb[b1].x });
    push(d, 11, b1, 400, 'Gấu đẩy hộp 1 vào ĐẶT HỘP'); onBox(d, 'Gấu lên hộp 1');
    go(d, 'bear', 11, 560, 'Gấu tới chân hộp 2', { stop: (s) => low('bear')(s) && s.bear.x + 62 >= s.xb[b2].x - 4 }); onBox(d, 'Gấu lên hộp 2'); hop(d, 'bear', 'R', 0.35, bearOn(285), 'Gấu lên gờ', 0.2);
    if (ex) { go(d, 'bear', 11, 700, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2c-l-crys-b'); }
    walk(d, 'bear', Z(11, 850), 'Gấu xuống bên phải'); go(d, 'tiger', 11, 380, 'Hổ xuống bục', { stop: low('tiger') }); walk(d, 'tiger', Z(11, 850), 'Hổ qua cửa, qua gờ', { hopOn: true, stop: (s) => s.tiger.x > Z(11, 755) }); fin(d, 11);
  };
  const M = (d) => {
    const { ob, pad } = at(12);
    if (d.s.riding) hop(d, 'tiger', 'R', 0.5, (s) => s.tiger.grounded && !s.riding, 'Hổ xuống khỏi đầu Gấu');
    go(d, 'tiger', 12, 300, 'Hổ dưới đầu phải'); tigerJump(d, '', (s) => s.tiger.grounded && s.tiger.on >= 0, 'Hổ lên đầu phải'); wait(d, (s) => s.ob[ob[0]].tilt === -1, 'đầu phải hạ', 3);
    go(d, 'bear', 12, 160, 'Gấu dưới đầu trái'); d.hold('', '', 0.01, true); d.hold('', '', 0.25); d.hold('', '', 0.01, false, false, true);
    wait(d, (s) => s.tiger.vy < -300, 'Hổ được phóng lên', 1); d.hold('', '', 0.6); d.hold('', '', 0.01, false, true); d.until('', 'R', tigerOn(40), 'Hổ lái sang đỉnh vách', { max: 2 });
    go(d, 'tiger', 12, 505, 'Hổ GIỮ CỬA'); wait(d, (s) => s.pad[pad[0]], 'cửa mở', 0.3);
    go(d, 'bear', 12, 640, 'Gấu chui qua chân vách', { stop: (s) => low('bear')(s) && Math.abs(s.bear.x + 31 - Z(12, 640)) < 3 }); if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2c-m-crys-b'); }
    go(d, 'bear', 12, 800, 'Gấu nhường chỗ'); go(d, 'tiger', 12, 700, 'Hổ xuống bên phải', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(12, 700)) < 3 });
    if (ex) { up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2c-m-crys-t'); } fin(d, 12);
  };
  const N = (d) => {
    const { xb, pad } = at(13), b = xb[0];
    go(d, 'bear', 13, 135, 'Gấu sát hộp');
    if (ex) {
      onBox(d, 'Gấu lên hộp'); go(d, 'bear', 13, 200, 'Gấu giữa hộp'); go(d, 'tiger', 13, 100, 'Hổ sát hộp'); d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.hold('', 'R', 0.4); wait(d, (s) => s.riding, 'Hổ lên đầu Gấu trên hộp', 2);
      wait(d, (s) => s.pad[pad[0]], '⚖ 6 đủ', 1); hop(d, 'tiger', 'L', 0.35, low('tiger'), 'Hổ xuống'); go(d, 'bear', 13, 138, 'Gấu xuống bên trái hộp', { stop: low('bear') });
    }
    push(d, 13, b, 485, 'Gấu đẩy hộp sang ⚖ 3'); if (ex) { go(d, 'bear', 13, 420, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2c-n-crys-b'); }
    go(d, 'bear', 13, 335, 'Gấu đứng ⚖ 3'); walk(d, 'tiger', Z(13, 455), 'Hổ vượt Gấu', { hopOn: true, stop: (s) => low('tiger')(s) && s.tiger.x > Z(13, 400) }); tigerBox(d, b, 'R'); wait(d, (s) => s.pad[pad[2]] && s.pad[pad[1]], 'hai ⚖ 3 cùng đúng', 1);
    go(d, 'tiger', 13, 660, 'Hổ qua cổng');
    if (ex) {
      up(d, tigerOn(325), 'Hổ lên bậc sáng'); hop(d, 'tiger', 'R', 0.35, tigerOn(250), 'Hổ lên gờ rương'); go(d, 'tiger', 13, 755, 'Hổ dưới pha lê'); tj(d, 'Hổ nhảy'); pick(d, 'w2c-n-crys-t'); go(d, 'tiger', 13, 780, 'Hổ nhường chỗ');
    } else go(d, 'tiger', 13, 830, 'Hổ đi trước');
    go(d, 'bear', 13, 455, 'Gấu tới sát hộp', { stop: (s) => s.bear.x + 62 >= s.xb[b].x - 4 }); onBox(d, 'Gấu lên hộp'); go(d, 'bear', 13, 620, 'Gấu qua cổng', { stop: (s) => low('bear')(s) && s.bear.x > Z(13, 585) });
    if (ex) { go(d, 'bear', 13, 655, 'Gấu dưới bậc sáng'); bj(d, 'Gấu lên bậc'); hop(d, 'bear', 'R', 0.35, bearOn(250), 'Gấu lên gờ rương'); go(d, 'bear', 13, 745, 'Gấu cạnh rương', { stop: (s) => s.ledger.got['w2c-n-chest'] }); pick(d, 'w2c-n-chest'); }
    fin(d, 13);
  };
  const O = (d) => {
    const { xb, ob, lv } = at(14), b = xb[0];
    go(d, 'tiger', 14, 592, 'Hổ chui vào giếng, đứng lên bệ');
    go(d, 'bear', 14, 100, 'Gấu dưới bậc'); bj(d, 'Gấu lên bậc'); if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2c-o-crys-b'); }
    hop(d, 'bear', 'R', 0.25, bearOn(260), 'Gấu lên gờ'); push(d, 14, b, 312, 'Gấu đẩy hộp lên bệ đối trọng'); wait(d, (s) => s.ob[ob[0]].t === 1, 'hộp kéo Hổ lên', 6);
    go(d, 'bear', 14, 475, 'Gấu xuống đứng NÚT NẶNG', { stop: (s) => low('bear')(s) && Math.abs(s.bear.x + 31 - Z(14, 475)) < 3 });
    go(d, 'tiger', 14, 725, 'Hổ qua vách trên tới cần gạt', { stop: (s) => s.lv[lv[0]] }); wait(d, (s) => s.lv[lv[0]], 'giếng mở', 0.5);
    if (ex) { go(d, 'tiger', 14, 800, 'Hổ xuống đất', { stop: low('tiger') }); go(d, 'tiger', 14, 720, 'Hổ dưới pha lê'); tj(d, 'Hổ nhảy'); pick(d, 'w2c-o-crys-t'); }
    fin(d, 14);
  };
  const P = (d) => {
    const { xb, pad } = at(15), [b1, b2] = xb;
    go(d, 'bear', 15, 112, 'Gấu sát hộp 1'); onBox(d, 'Gấu lên hộp 1'); go(d, 'bear', 15, 380, 'Gấu tới chân gờ', { stop: (s) => low('bear')(s) && Math.abs(s.bear.x + 31 - Z(15, 380)) < 3 });
    hop(d, 'bear', 'R', 0.15, bearOn(330), 'Gấu lên gờ', 0.15); d.until('R', '', (s) => s.xb[b2].x > Z(15, 510), 'Gấu đẩy hộp 2 rơi', { max: 4 }); wait(d, (s) => s.xb[b2].y > 349, 'hộp 2 chạm đất', 2);
    go(d, 'bear', 15, 365, 'Gấu xuống gờ', { stop: low('bear') }); go(d, 'bear', 15, 465, 'Gấu dưới gờ, sau hộp 2', { stop: (s) => s.bear.x + 62 >= s.xb[b2].x - 3 }); push(d, 15, b2, 615, 'Gấu đẩy hộp 2 vào ⚖ 3');
    go(d, 'bear', 15, 250, 'Gấu quay lại hộp 1', { stop: (s) => s.bear.x <= s.xb[b1].x + 54 }); hop(d, 'bear', 'L', 0.3, bearOn(350), 'Gấu lên hộp 1', 0.15); go(d, 'bear', 15, 100, 'Gấu xuống bên trái', { stop: (s) => low('bear')(s) && s.bear.x + 62 < s.xb[b1].x });
    push(d, 15, b1, 275, 'Gấu đẩy hộp 1 vào ⚖ 5'); onBox(d, 'Gấu đứng lên hộp 1'); if (ex) { go(d, 'bear', 15, 300, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2c-p-crys-b'); }
    walk(d, 'tiger', Z(15, 540), 'Hổ qua hộp 1', { stop: (s) => low('tiger')(s) && s.tiger.x > Z(15, 500) }); if (ex) { go(d, 'tiger', 15, 535, 'Hổ dưới pha lê'); up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2c-p-crys-t'); }
    tigerBox(d, b2, 'R'); wait(d, (s) => s.pad[pad[0]] || s.pad[pad[2]], '⚖ đúng', 1);
    K.goal(d, Z(15, 820));
  };
  return { zones: [A, B, C, D, E, F, G, H, I, J, Kd, Lh, M, N, O, P], kit: K };
}

// ---------------------------------------------------------------- W2-04
function w2_04(opt = {}) {
  const K = kit(), { walk, wait, tigerJump, bearOn, tigerOn, station, hop } = K;
  const got = (id) => (s) => !!s.ledger.got[id];
  const ground = (who) => (s) => s[who].grounded && (who === 'bear' ? K.bf(s) : K.tf(s)) > 399;
  const tigerUp = (d, cond, what) => { d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.until('', '', cond, what, { max: 3 }); };
  const bearHop = (d, what) => { d.hold('', '', 0.01, true); d.until('', '', (s) => s.bear.grounded && s.bear.vy === 0, what, { max: 2 }); };
  const A = (d) => {
    walk(d, 'tiger', 430, 'Hổ đi trước qua sàn nứt tới đá nghỉ', { hopOn: false });
    if (opt.extras) { tigerUp(d, ground('tiger'), 'Hổ nhảy kép lấy pha lê'); wait(d, got('w2d-a-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'tiger', 760, 'Hổ qua đoạn sàn nứt thứ hai', { hopOn: false });
    walk(d, 'bear', 430, 'Gấu đi liền một mạch tới đá nghỉ', { hopOn: false });
    if (opt.extras) { bearHop(d, 'Gấu nhảy lấy pha lê'); wait(d, got('w2d-a-crys-b'), 'pha lê 🐻', 0.1); }
    wait(d, (s) => [4, 5, 6, 7].every((k) => s.ob[k].ph === 0), 'đoạn sàn thứ hai lành', 6);
    walk(d, 'bear', 745, 'Gấu qua đoạn hai, đứng ô ĐÁNH DẤU', { hopOn: false });
    K.slam(d);
    wait(d, (s) => s.sw[0], 'Gấu dậm ô đánh dấu: vách mở', 1);
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    const c1 = (s) => s.ob[8].ph === 3 && s.ob[8].cyc % 2 === 0, c2 = (s) => s.ob[9].ph === 3 && s.ob[9].cyc % 2 === 1;
    for (const who of ['bear', 'tiger']) {
      wait(d, c1, 'cụm 1 vừa rơi (làn ngoài)');
      walk(d, who, Z(1, 220), who + ' trú dưới mái 1', { hopOn: false });
      wait(d, c1, 'cụm 1 vừa rơi (làn ngoài)');
      walk(d, who, Z(1, 340), who + ' ra khe giữa', { hopOn: false });
      if (opt.extras && who === 'tiger') { tigerUp(d, ground('tiger'), 'Hổ nhảy kép lấy pha lê'); wait(d, got('w2d-b-crys-t'), 'pha lê 🐯', 0.1); }
      wait(d, c2, 'cụm 2 vừa rơi (làn ngoài)');
      walk(d, who, Z(1, 460), who + ' trú dưới mái 2', { hopOn: false });
      wait(d, c2, 'cụm 2 vừa rơi (làn ngoài)');
      walk(d, who, Z(1, who === 'bear' ? 580 : 560), who + ' tới nút TẮT ĐÁ', { hopOn: false });
    }
    wait(d, (s) => s.ob[10].ph === 0 && !s.ob[10].out, 'cụm dày dừng', 4);
    walk(d, 'tiger', Z(1, 820), 'Hổ qua cụm dày, đứng nút TẮT ĐÁ bờ kia', { hopOn: false });
    station(d, 1, 'cp', 1);
  };
  const C = (d) => {
    walk(d, 'bear', Z(2, 175), 'Gấu đọc bia 1', { hopOn: false });
    wait(d, (s) => s.pz[0].lit & 1, 'bia 1 sáng', 0.5);
    walk(d, 'tiger', Z(2, 310), 'Hổ tới chân gờ cao', { hopOn: false });
    d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.hold('', '', 0.15);
    d.until('', 'R', tigerOn(170), 'Hổ nhảy kép lên gờ cao', { max: 3 });
    walk(d, 'tiger', Z(2, 385), 'Hổ đọc bia 2', { hopOn: false });
    wait(d, (s) => s.pz[0].lit & 2, 'bia 2 sáng', 0.5);
    if (opt.extras) { tigerJump(d, '', tigerOn(170), 'Hổ nhảy lấy pha lê'); wait(d, got('w2d-c-crys-t'), 'pha lê 🐯', 0.1); }
    const bearPad = (x, what) => {
      if (!ground('bear')(d.s)) walk(d, 'bear', x, what + ' (xuống đất)', { hopOn: false, stop: ground('bear') });
      walk(d, 'bear', x, what + ' (dưới bục)', { hopOn: false });
      K.bearJump(d, '', bearOn(340), what);
    };
    K.code(d, 'bear', 0, 'W2-04 cửa thoát hiểm');
    wait(d, (s) => s.pz[0].ok, 'mật mã đúng: cửa thoát mở', 1);
    if (opt.extras) {
      walk(d, 'tiger', Z(2, 590), 'Hổ xuống gờ', { hopOn: false, stop: ground('tiger') });
      walk(d, 'tiger', Z(2, 720), 'Hổ dưới bục ●', { hopOn: false });
      tigerJump(d, '', tigerOn(340), 'Hổ lên bục ●');
      walk(d, 'bear', Z(2, 660), 'Gấu xuống bục ▲', { hopOn: false, stop: ground('bear') });
      walk(d, 'bear', Z(2, 705), 'Gấu dưới bục ●', { hopOn: false });
      K.bearJump(d, '', (s) => got('w2d-c-chest')(s) || bearOn(340)(s), 'Gấu lên bục ● cạnh Hổ');
      wait(d, got('w2d-c-chest'), 'mở rương chung', 1);
      walk(d, 'tiger', Z(2, 790), 'Hổ xuống bục', { hopOn: false, stop: ground('tiger') });
      walk(d, 'bear', Z(2, 535), 'Gấu xuống khe', { hopOn: false, stop: ground('bear') });
      walk(d, 'bear', Z(2, 527), 'Gấu dưới pha lê', { hopOn: false });
      bearHop(d, 'Gấu nhảy lấy pha lê'); wait(d, got('w2d-c-crys-b'), 'pha lê 🐻', 0.1);
    }
    station(d, 2, 'cp', 2);
  };
  const D = (d) => {
    walk(d, 'tiger', Z(3, 160), 'Hổ đứng bệ nâng 1', { hopOn: false });
    walk(d, 'bear', Z(3, 265), 'Gấu giữ nút dưới tầng giữa', { hopOn: false });
    wait(d, (s) => s.ob[11].t === 1, 'bệ 1 đưa Hổ lên tầng giữa', 6);
    walk(d, 'tiger', Z(3, 320), 'Hổ sang giữa tầng giữa', { hopOn: false });
    walk(d, 'bear', Z(3, 330), 'Gấu rời nút (lấy pha lê dưới tầng giữa)', { hopOn: false });
    wait(d, (s) => s.ob[11].t === 0, 'bệ 1 hạ xuống', 6);
    walk(d, 'bear', Z(3, 160), 'Gấu đứng bệ nâng 1', { hopOn: false });
    walk(d, 'tiger', Z(3, 250), 'Hổ giữ nút trên tầng giữa', { hopOn: false });
    wait(d, (s) => s.ob[11].t === 1 && s.bear.grounded, 'bệ 1 đưa Gấu lên tầng giữa', 6);
    walk(d, 'bear', Z(3, 300), 'Gấu lên tầng giữa', { hopOn: false });
    walk(d, 'tiger', Z(3, 470), 'Hổ đứng bệ nâng 2', { hopOn: false });
    walk(d, 'bear', Z(3, 385), 'Gấu giữ nút cho bệ 2', { hopOn: false });
    wait(d, (s) => s.ob[12].t === 1, 'bệ 2 đưa Hổ lên tầng trên', 6);
    walk(d, 'tiger', Z(3, 550), 'Hổ giữ nút trên tầng trên', { hopOn: false });
    if (opt.extras) { walk(d, 'tiger', Z(3, 600), 'Hổ dưới pha lê', { hopOn: false }); tigerJump(d, '', tigerOn(120), 'Hổ nhảy lấy pha lê'); wait(d, got('w2d-d-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'tiger', Z(3, 610), 'Hổ rời nút', { hopOn: false });
    walk(d, 'bear', Z(3, 395), 'Gấu rời nút', { hopOn: false, tol: 1 });
    walk(d, 'bear', Z(3, 340), 'Gấu chờ bệ 2', { hopOn: false });
    wait(d, (s) => s.ob[12].t === 0, 'bệ 2 hạ về tầng giữa', 6);
    walk(d, 'bear', Z(3, 470), 'Gấu đứng bệ nâng 2', { hopOn: false });
    walk(d, 'tiger', Z(3, 550), 'Hổ giữ lại nút trên', { hopOn: false });
    wait(d, (s) => s.ob[12].t === 1 && s.bear.grounded, 'bệ 2 đưa Gấu lên tầng trên', 6);
    walk(d, 'bear', Z(3, 600), 'Gấu lên tầng trên', { hopOn: false });
    station(d, 3, 'pass', 0);
  };
  const E = (d) => {
    const down = (s) => s.ob[13].ph === 1 && s.ob[13].t > 1.9;
    wait(d, down, 'chông vừa thụt');
    walk(d, 'bear', Z(4, 455), 'Gấu qua bãi chông', { hopOn: false });
    if (opt.extras) { bearHop(d, 'Gấu nhảy lấy pha lê'); walk(d, 'bear', Z(4, 520), 'Gấu dưới pha lê', { hopOn: false }); bearHop(d, 'Gấu nhảy lấy pha lê'); wait(d, got('w2d-e-crys-b'), 'pha lê 🐻', 0.1); }
    wait(d, down, 'chông vừa thụt');
    if (opt.extras) {
      walk(d, 'tiger', Z(4, 290), 'Hổ dưới bục giữa bãi chông', { hopOn: false });
      tigerUp(d, tigerOn(250), 'Hổ nhảy kép lên bục'); tigerJump(d, '', tigerOn(250), 'Hổ nhảy lấy pha lê'); wait(d, got('w2d-e-crys-t'), 'pha lê 🐯', 0.1);
      wait(d, down, 'chông vừa thụt');
    }
    walk(d, 'tiger', Z(4, 430), 'Hổ qua bãi chông', { hopOn: false });
    if (opt.mini) opt.mini(d);
    station(d, 4, 'cp', 3);
  };
  const F = (d) => {
    walk(d, 'tiger', Z(5, 480), 'Hổ dưới bục cao', { hopOn: false });
    tigerUp(d, tigerOn(220), 'Hổ nhảy kép lên bục cao');
    wait(d, (s) => s.lv[0], 'cần MỞ CỬA bật', 0.5);
    if (opt.extras) { tigerJump(d, '', tigerOn(220), 'Hổ nhảy lấy pha lê'); wait(d, got('w2d-f-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'tiger', Z(5, 600), 'Hổ xuống đất bên phải (tránh nút KÍCH HOẠT)', { hopOn: false, stop: ground('tiger') });
    if (opt.extras) {
      walk(d, 'bear', Z(5, 275), 'Gấu trước bục thấp', { hopOn: false });
      hop(d, 'bear', 'R', 0.2, bearOn(330), 'Gấu lên bục thấp'); wait(d, got('w2d-f-crys-b'), 'pha lê 🐻', 0.1);
    }
    walk(d, 'bear', Z(5, 650), 'Gấu đứng chờ Hổ', { hopOn: false });
    walk(d, 'tiger', Z(5, 600), 'Hổ sau lưng Gấu', { hopOn: false });
    hop(d, 'tiger', 'R', 0.2, (s) => s.riding, 'Hổ nhảy lên đầu Gấu');
    walk(d, 'bear', Z(5, 115), 'Gấu cõng Hổ tới dưới đá KÍCH HOẠT', { hopOn: false });
    K.bearJump(d, '', bearOn(345), 'Gấu cõng Hổ nhảy lên đá KÍCH HOẠT');
    wait(d, (s) => s.ob[14].ph >= 1 && s.ob[15].open, 'nước sắp dâng, cửa thoát mở', 1);
    walk(d, 'bear', Z(5, 810), 'Gấu cõng Hổ lội qua, ra cửa thoát', { hopOn: false });
    station(d, 5, 'cp', 4);
  };
  const G = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(6, 60), 'Gấu dưới rương trên cao', { hopOn: false });
      walk(d, 'tiger', Z(6, 32), 'Hổ lùi', { hopOn: false });
      hop(d, 'tiger', 'R', 0.15, (s) => s.riding, 'Hổ nhảy lên đầu Gấu');
      d.hold('', '', 0.01, true); wait(d, got('w2d-g-chest'), 'mở rương chung', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2);
      hop(d, 'tiger', 'R', 0.25, ground('tiger'), 'Hổ nhảy xuống khỏi đầu Gấu');
      walk(d, 'tiger', Z(6, 70), 'Hổ đứng nút GIỮ CẦU', { hopOn: false });
    }
    wait(d, (s) => s.pad[8], 'có người giữ nút: cầu hiện', 0.5);
    walk(d, 'bear', Z(6, 790), 'Gấu qua cầu, giữ nút bờ kia', { hopOn: false });
    if (opt.extras) {
      walk(d, 'tiger', Z(6, 440), 'Hổ ra giữa cầu', { hopOn: false });
      tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy pha lê'); wait(d, got('w2d-g-crys-t'), 'pha lê 🐯', 0.1);
    }
    station(d, 6, 'ps', 1);
  };
  const X = ext(K, 'W2-04'), { at, fin, up, upR, low, bj, tj, go } = X, ex = opt.extras, pick = X.got;
  const just = (i, n) => (s) => s.ob[i].ph === 3 && (n === undefined || s.ob[i].cyc % n[0] === n[1]);
  const H = (d) => {
    const { ob, lv } = at(7);
    go(d, 'tiger', 7, 230, 'Hổ dưới mái 1'); wait(d, just(ob[0]), 'cụm 1 vừa rơi'); go(d, 'tiger', 7, 460, 'Hổ dưới mái 2');
    wait(d, just(ob[1]), 'cụm 2 vừa rơi'); go(d, 'tiger', 7, 710, 'Hổ dưới bục cao'); up(d, tigerOn(210), 'Hổ lên bục'); wait(d, (s) => s.lv[lv[0]], 'CHỐT TRẦN', 0.5);
    if (ex) { tj(d, 'Hổ nhảy'); pick(d, 'w2d-h-crys-t'); }
    wait(d, (s) => s.ob[ob[0]].ph === 0 && s.ob[ob[1]].ph === 0, 'đá ngừng', 4); go(d, 'bear', 7, 460, 'Gấu qua cụm 1'); if (ex) pick(d, 'w2d-h-crys-b');
    fin(d, 7);
  };
  const I = (d) => {
    const { ob } = at(8), whole = (a, b) => (s) => ob.slice(a, b).every((i) => s.ob[i].ph === 0);
    go(d, 'bear', 8, 100, 'Gấu mép vực'); hop(d, 'bear', 'R', 0.85, (s) => s.bear.grounded, 'Gấu nhảy lên nhịp cầu'); go(d, 'bear', 8, 415, 'Gấu tới đá nghỉ', { hopOn: true });
    if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2d-i-crys-b'); }
    go(d, 'bear', 8, 430, 'Gấu mép đá'); hop(d, 'bear', 'R', 0.8, (s) => s.bear.grounded, 'Gấu lên nhịp 2'); hop(d, 'bear', 'R', 0.5, (s) => s.bear.grounded, 'Gấu lên nhịp 3'); go(d, 'bear', 8, 805, 'Gấu sang bờ', { hopOn: true });
    wait(d, whole(0, 9), 'cầu mọc lại', 6); go(d, 'tiger', 8, 110, 'Hổ mép vực'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép'); go(d, 'tiger', 8, 415, 'Hổ tới đá nghỉ', { hopOn: true });
    go(d, 'tiger', 8, 435, 'Hổ mép đá'); K.tigerJump(d, 'R', (s) => s.tiger.grounded, 'Hổ lên nhịp'); go(d, 'tiger', 8, 610, 'Hổ giữa cầu', { hopOn: true, stop: K.tigerOn(340) });
    if (ex) { go(d, 'tiger', 8, 610, 'Hổ dưới pha lê'); up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2d-i-crys-t'); }
    fin(d, 8);
  };
  const J = (d) => {
    const { ob } = at(9), gone = just(ob[0]);
    for (const who of ['bear', 'tiger']) {
      const jump = who === 'bear' ? bj : tj, on = who === 'bear' ? bearOn(330) : tigerOn(330);
      go(d, who, 9, 85, 'chờ ngoài tầm đá');
      wait(d, gone, 'đá lăn hết'); go(d, who, 9, 250, 'dưới bệ 1'); jump(d, 'lên bệ 1');
      for (const [n, x] of [[2, 440], [3, 630]]) {
        wait(d, gone, 'đá lăn qua dưới bệ', 10); go(d, who, 9, x, 'sang dưới bệ ' + n, { stop: (s) => low(who)(s) && Math.abs(s[who].x + (who === 'bear' ? 31 : 20) - Z(9, x)) < 3 }); jump(d, 'lên bệ ' + n); assert.ok(on(d.s));
        if (ex && who === 'bear' && n === 2) { bj(d, 'Gấu nhảy'); pick(d, 'w2d-j-crys-b'); }
        if (ex && who === 'tiger' && n === 3) { up(d, tigerOn(330), 'Hổ nhảy kép'); pick(d, 'w2d-j-crys-t'); }
      }
      wait(d, gone, 'đá lăn qua dưới bệ', 10); go(d, who, 9, 875, 'qua hết đường đá', { stop: (s) => low(who)(s) && s[who].x > Z(9, who === 'bear' ? 836 : 855) });
    }
    fin(d, 9);
  };
  const Kk = (d) => {
    const { sw } = at(10);
    if (ex) { go(d, 'tiger', 10, 185, 'Hổ dưới gờ'); up(d, tigerOn(200), 'Hổ lên gờ'); tj(d, 'Hổ nhảy'); pick(d, 'w2d-k-crys-t'); }
    go(d, 'bear', 10, 345, 'Gấu dưới gờ'); bj(d, 'Gấu lên gờ'); K.slam(d); wait(d, (s) => s.sw[sw[0]], 'vách vỡ', 0.5);
    if (ex) {
      go(d, 'bear', 10, 385, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2d-k-crys-b');
      go(d, 'bear', 10, 670, 'Gấu cạnh rương', { stop: (s) => low('bear')(s) && Math.abs(s.bear.x + 31 - Z(10, 670)) < 3 }); go(d, 'tiger', 10, 670, 'Hổ cạnh rương', { stop: (s) => s.ledger.got['w2d-k-chest'] || low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(10, 670)) < 3 }); if (!d.s.ledger.got['w2d-k-chest']) { bj(d, 'Gấu lên bệ rương'); tj(d, 'Hổ lên bệ rương'); } pick(d, 'w2d-k-chest');
    }
    fin(d, 10);
  };
  const Lm = (d) => {
    const { lv } = at(11);
    if (ex) { go(d, 'tiger', 11, 290, 'Hổ giữa sàn mỏng'); tj(d, 'Hổ nhảy'); pick(d, 'w2d-l-crys-t'); }
    go(d, 'tiger', 11, 628, 'Hổ sang bờ gạt cần', { hopOn: true }); wait(d, (s) => s.lv[lv[0]], 'cầu đá hạ', 0.5);
    go(d, 'bear', 11, 420, 'Gấu trên cầu đá'); if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2d-l-crys-b'); }
    fin(d, 11);
  };
  const M = (d) => {
    const { ob } = at(12), sp = ob.filter((i) => X.L.obstacles[i].type === 'spikes'), rk = ob.find((i) => X.L.obstacles[i].type === 'rocks');
    const down = (i) => { let p = d.s.ob[i].ph; wait(d, (s) => { const r = p === 0 && s.ob[i].ph === 1; p = s.ob[i].ph; return r; }, 'chông vừa thụt'); d.hold('', '', 0.13); };
    for (const who of ['bear', 'tiger']) {
      go(d, who, 12, 115, 'trước chông 1'); down(sp[0]); go(d, who, 12, 360, 'dưới mái 1'); if (ex && who === 'bear') pick(d, 'w2d-m-crys-b');
      wait(d, just(rk), 'đá vừa rơi'); go(d, who, 12, 620, 'dưới mái 2');
      if (ex && who === 'tiger') { up(d, tigerOn(262), 'Hổ lên mái'); tj(d, 'Hổ nhảy'); pick(d, 'w2d-m-crys-t'); go(d, 'tiger', 12, 670, 'Hổ xuống mái', { stop: low('tiger') }); }
      down(sp[1]); go(d, who, 12, 860, 'qua chông 2', { stop: (s) => s[who].x > Z(12, 806) });
    }
    fin(d, 12);
  };
  const N = (d) => {
    const { ob } = at(13);
    go(d, 'bear', 13, 105, 'Gấu trước thang'); hop(d, 'bear', 'R', 0.35, bearOn(332), 'Gấu bậc 1'); hop(d, 'bear', 'R', 0.55, bearOn(266), 'Gấu bậc 2'); hop(d, 'bear', 'R', 0.55, bearOn(200), 'Gấu bậc 3'); hop(d, 'bear', 'R', 0.6, bearOn(136), 'Gấu lên đỉnh vách');
    if (ex) { go(d, 'bear', 13, 545, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2d-n-crys-b'); }
    go(d, 'bear', 13, 660, 'Gấu xuống', { stop: low('bear') }); go(d, 'bear', 13, 800, 'Gấu nhường chỗ');
    wait(d, (s) => ob.every((i) => s.ob[i].ph === 0), 'thang mọc lại', 6);
    go(d, 'tiger', 13, 115, 'Hổ trước thang'); hop(d, 'tiger', 'R', 0.35, tigerOn(332), 'Hổ bậc 1'); hop(d, 'tiger', 'R', 0.45, tigerOn(266), 'Hổ bậc 2'); hop(d, 'tiger', 'R', 0.45, tigerOn(200), 'Hổ bậc 3'); hop(d, 'tiger', 'R', 0.5, tigerOn(136), 'Hổ lên đỉnh vách');
    go(d, 'tiger', 13, 700, 'Hổ xuống', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(13, 700)) < 3 }); if (ex) { up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2d-n-crys-t'); }
    fin(d, 13);
  };
  const O = (d) => {
    const { ob, sw } = at(14), still = (i) => (s) => s.ob[i].ph === 0 && s.ob[i].t < .2;
    go(d, 'tiger', 14, 155, 'Hổ TẮT ĐÁ 1'); if (ex) { go(d, 'bear', 14, 220, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2d-o-crys-b'); }
    wait(d, (s) => s.ob[ob[0]].ph === 0, 'đá 1 ngừng', 4); go(d, 'bear', 14, 340, 'Gấu tới ô 1'); K.slam(d); wait(d, (s) => s.sw[sw[0]], 'lớp vách 1 vỡ', 0.5);
    go(d, 'tiger', 14, 515, 'Hổ TẮT ĐÁ 2', { hopOn: true }); if (ex) { go(d, 'tiger', 14, 545, 'Hổ dưới pha lê'); up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2d-o-crys-t'); go(d, 'tiger', 14, 515, 'Hổ TẮT ĐÁ 2'); }
    wait(d, (s) => s.ob[ob[1]].ph === 0, 'đá 2 ngừng', 4); go(d, 'bear', 14, 670, 'Gấu tới ô 2'); K.slam(d); wait(d, (s) => s.sw[sw[1]], 'lớp vách 2 vỡ', 0.5);
    fin(d, 14);
  };
  const P = (d) => {
    const { ob } = at(15), rest = (s) => s.ob[ob[0]].ph === 0;
    const run = (who, x) => (s) => low(who)(s) && s[who].x > Z(15, x);
    go(d, 'bear', 15, 340, 'Gấu chạy', { stop: run('bear', 300) }); K.bearJump(d, 'R', (s) => s.bear.grounded, 'Gấu nhảy khe 1'); if (ex) pick(d, 'w2d-p-crys-b');
    go(d, 'bear', 15, 600, 'Gấu chạy tiếp', { stop: run('bear', 548) }); K.bearJump(d, 'R', (s) => s.bear.grounded, 'Gấu nhảy khe 2'); go(d, 'bear', 15, 820, 'Gấu tới đá an toàn');
    wait(d, rest, 'đá lăn hết', 6);
    go(d, 'tiger', 15, 350, 'Hổ chạy', { stop: run('tiger', 315) }); K.tigerJump(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy khe 1');
    if (ex) { go(d, 'tiger', 15, 545, 'Hổ chạy tiếp', { stop: run('tiger', 525) }); K.tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép qua khe 2', 0.25); pick(d, 'w2d-p-crys-t'); }
    else { go(d, 'tiger', 15, 605, 'Hổ chạy tiếp', { stop: run('tiger', 565) }); K.tigerJump(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy khe 2'); }
    fin(d, 15);
  };
  const Q = (d) => {
    const { ob, lv, sw } = at(16), ball = ob.find((i) => X.L.obstacles[i].type === 'avalanche'), rk = ob.find((i) => X.L.obstacles[i].type === 'rocks');
    go(d, 'tiger', 16, 250, 'Hổ dưới bục'); up(d, tigerOn(200), 'Hổ lên bục'); wait(d, (s) => s.lv[lv[0]], 'CHỐT TRẦN', 0.5); if (ex) { tj(d, 'Hổ nhảy'); pick(d, 'w2d-q-crys-t'); }
    wait(d, (s) => s.ob[rk].ph === 0 && ob.slice(0, 4).every((i) => s.ob[i].ph === 0), 'đá ngừng, cầu lành', 6);
    go(d, 'bear', 16, 455, 'Gấu qua cầu rụng'); K.slam(d); wait(d, (s) => s.sw[sw[0]], 'vách vỡ', 0.5);
    for (const who of ['bear', 'tiger']) {
      if (who === 'tiger') { go(d, 'tiger', 16, 330, 'Hổ xuống bục', { stop: low('tiger') }); go(d, 'tiger', 16, 440, 'Hổ qua cầu'); }
      wait(d, just(ball), 'đá lăn hết', 10); go(d, who, 16, 630, 'dưới bệ trú'); (who === 'bear' ? bj : tj)(d, 'lên bệ trú');
      if (ex && who === 'bear') { bj(d, 'Gấu nhảy'); pick(d, 'w2d-q-crys-b'); }
      wait(d, just(ball), 'đá lăn qua', 10); go(d, who, 16, who === 'bear' ? 855 : 905, 'tới lửa trại', { stop: (s) => s.won || low(who)(s) && s[who].x > Z(16, who === 'bear' ? 818 : 860) });
    }
    K.goal(d, Z(16, 820));
  };
  return { zones: [A, B, C, D, E, F, G, H, I, J, Kk, Lm, M, N, O, P, Q], kit: K };
}

// ---------------------------------------------------------------- W2-05
function w2_05(opt = {}) {
  const K = kit(), { walk, wait, tigerJump, bearOn, tigerOn, station, hop } = K;
  const X = ext(K, 'W2-05'), { at, fin, up, upR, low, bj, tj, go } = X, ex = opt.extras, pick = X.got;
  const got = (id) => (s) => !!s.ledger.got[id];
  const ground = (who) => (s) => s[who].grounded && (who === 'bear' ? K.bf(s) : K.tf(s)) > 399;
  const tigerUp = (d, cond, what) => { d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.until('', '', cond, what, { max: 3 }); };
  const bearHop = (d, what) => { d.hold('', '', 0.01, true); d.until('', '', (s) => s.bear.grounded && s.bear.vy === 0, what, { max: 2 }); };
  const padHop = (who, d, x, y, what) => {   // lên bục đá (mặt y) ở tâm x: xuống đất giữa hai bục trước, đi dưới bục, nhảy thẳng lên
    const W = who === 'bear' ? 31 : 20, on = (s) => s[who].grounded && Math.abs((who === 'bear' ? K.bf(s) : K.tf(s)) - y) < 2;
    if (!ground(who)(d.s)) walk(d, who, x, what + ' (xuống đất)', { hopOn: false, stop: (s) => s[who].grounded && (ground(who)(s) || on(s) && Math.abs(s[who].x + W - x) < 30) });
    if (on(d.s)) { walk(d, who, x, what, { hopOn: false }); return; }
    walk(d, who, x, what + ' (dưới bục)', { hopOn: false });
    if (who === 'bear') K.bearJump(d, '', on, what); else tigerJump(d, '', on, what);
  };
  const A = (d) => {
    d.until('R', '', (s) => s.xb[0].x >= 410, 'Gấu đẩy hộp vào ĐẶT HỘP', { max: 6 });
    walk(d, 'tiger', 175, 'Hổ dưới lối cao', { hopOn: false });
    tigerUp(d, tigerOn(230), 'Hổ nhảy kép lên lối cao');
    walk(d, 'tiger', 625, 'Hổ chui khe, qua vách, gạt cần', { hopOn: false });
    wait(d, (s) => s.lv[0], 'cửa lối thấp mở', 0.5);
    hop(d, 'bear', 'R', 0.2, bearOn(350), 'Gấu lên hộp', 0.18);
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    const m = at(3);
    walk(d, 'bear', Z(3, 60), 'Gấu tới bia 1', { hopOn: false });
    wait(d, (s) => s.pz[m.pz[0]].lit & 1, 'Gấu đọc bia 1', 0.5);
    if (opt.extras) { walk(d, 'bear', Z(3, 70), 'Gấu dưới pha lê', { hopOn: false }); bearHop(d, 'Gấu nhảy lấy pha lê'); wait(d, got('w2e-b-crys-b'), 'pha lê 🐻', 0.1); }
    walk(d, 'tiger', Z(3, 110), 'Hổ ra mép vực', { hopOn: false });
    K.tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép qua vực', 0.25);
    walk(d, 'tiger', Z(3, 385), 'Hổ đọc bia 3 dưới gờ', { hopOn: false });
    wait(d, (s) => s.pz[m.pz[0]].lit & 4, 'bia 3 sáng', 0.5);
    walk(d, 'tiger', Z(3, 425), 'Hổ dưới gờ', { hopOn: false });
    tigerUp(d, tigerOn(170), 'Hổ nhảy kép lên gờ bia 2');
    wait(d, (s) => s.pz[m.pz[0]].lit & 2, 'bia 2 sáng', 0.5);
    if (opt.extras) { tigerJump(d, '', tigerOn(170), 'Hổ nhảy lấy pha lê'); wait(d, got('w2e-b-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'tiger', Z(3, 350), 'Hổ xuống gờ bên trái (tránh giẫm nhầm bục ●)', { hopOn: false, stop: ground('tiger') });
    K.code(d, 'tiger', m.pz[0], 'W2-05 cổng ba bia');
    wait(d, (s) => s.pz[m.pz[0]].ok, 'mật mã đúng: cầu hạ', 1);
    walk(d, 'tiger', Z(3, 860), 'Hổ xuống bục', { hopOn: false, stop: ground('tiger') });
    fin(d, 3);
  };
  const C = (d) => {
    const m = at(6);
    walk(d, 'tiger', Z(6, 450), 'Hổ đứng bệ đối trọng phải', { hopOn: false });
    walk(d, 'bear', Z(6, 90), 'Gấu trước bệ trái', { hopOn: false });
    hop(d, 'bear', 'R', 0.25, (s) => s.bear.grounded && s.bear.on >= 0, 'Gấu nhảy lên bệ trái');
    walk(d, 'bear', Z(6, 170), 'Gấu giữa bệ trái', { hopOn: false });
    wait(d, (s) => s.ob[m.ob[0]].t === 1, 'Hổ lên tầng giữa', 6);
    walk(d, 'tiger', Z(6, 520), 'Hổ gạt cần KHÓA', { hopOn: false });
    wait(d, (s) => s.lv[m.lv[0]], 'đối trọng đã khóa', 0.5);
    walk(d, 'bear', Z(6, 360), 'Gấu xuống, đứng bệ nâng', { hopOn: false, stop: (s) => ground('bear')(s) && Math.abs(s.bear.x + 31 - Z(6, 360)) < 3 });
    walk(d, 'tiger', Z(6, 575), 'Hổ đứng nút GỌI BỆ', { hopOn: false });
    wait(d, (s) => s.ob[m.ob[1]].t === 1, 'bệ chở Gấu lên tầng giữa', 6);
    walk(d, 'bear', Z(6, 520), 'Gấu sang tầng giữa', { hopOn: false });
    walk(d, 'tiger', Z(6, 560), 'Hổ dưới tầng trên', { hopOn: false });
    tigerJump(d, '', tigerOn(120), 'Hổ nhảy lên tầng trên');
    wait(d, (s) => s.lv[m.lv[1]], 'cổng mở', 0.5);
    if (opt.extras) { walk(d, 'tiger', Z(6, 530), 'Hổ dưới pha lê', { hopOn: false }); tigerJump(d, '', tigerOn(120), 'Hổ nhảy lấy pha lê'); wait(d, got('w2e-c-crys-t'), 'pha lê 🐯', 0.1); }
    fin(d, 6);
  };
  const D = (d) => {
    const m = at(7);
    walk(d, 'tiger', Z(7, 325), 'Hổ dưới đầu phải bập bênh', { hopOn: false });
    tigerJump(d, '', (s) => s.tiger.grounded && s.tiger.on >= 0, 'Hổ nhảy lên đầu phải');
    wait(d, (s) => s.ob[m.ob[0]].tilt === -1, 'đầu phải hạ hẳn', 3);
    walk(d, 'bear', Z(7, 175), 'Gấu dưới đầu trái', { hopOn: false });
    d.hold('', '', 0.01, true); d.hold('', '', 0.25); d.hold('', '', 0.01, false, false, true);
    wait(d, (s) => s.tiger.vy < -300, 'Hổ được phóng lên', 1);
    d.until('', 'R', (s) => s.tiger.x > Z(7, 340), 'Hổ lái sang đường trên', { max: 1 });
    wait(d, tigerOn(40), 'Hổ đáp đường trên', 3);
    walk(d, 'tiger', Z(7, 590), 'Hổ chạm cần gạt cuối đường trên', { hopOn: false });
    wait(d, (s) => s.lv[m.lv[0]], 'cửa lối dưới mở', 0.5);
    if (opt.extras) {
      walk(d, 'tiger', Z(7, 765), 'Hổ xuống tảng đá rương', { hopOn: false, stop: (s) => s.tiger.grounded && s.tiger.x > Z(7, 720) });
      walk(d, 'bear', Z(7, 725), 'Gấu dưới tảng đá rương', { hopOn: false });
      K.bearJump(d, '', (s) => got('w2e-d-chest')(s) || bearOn(330)(s), 'Gấu nhảy lên tảng đá cạnh Hổ');
      wait(d, got('w2e-d-chest'), 'mở rương chung', 0.5);
      walk(d, 'bear', Z(7, 560), 'Gấu dưới pha lê', { hopOn: false }); bearHop(d, 'Gấu nhảy lấy pha lê'); wait(d, got('w2e-d-crys-b'), 'pha lê 🐻', 0.1);
    }
    fin(d, 7);
  };
  const E = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(10, 120), 'Gấu trước bục thấp', { hopOn: false });
      hop(d, 'bear', 'R', 0.2, bearOn(330), 'Gấu lên bục thấp'); wait(d, got('w2e-e-crys-b'), 'pha lê 🐻', 0.1);
      walk(d, 'tiger', Z(10, 335), 'Hổ dưới bục cao', { hopOn: false });
      tigerUp(d, tigerOn(210), 'Hổ lên bục cao'); tigerJump(d, '', tigerOn(210), 'Hổ nhảy lấy pha lê'); wait(d, got('w2e-e-crys-t'), 'pha lê 🐯', 0.1);
    }
    if (opt.mini) opt.mini(d);
    fin(d, 10);
  };
  const F = (d) => {
    const m = at(5);
    walk(d, 'bear', Z(5, 105), 'Gấu đứng đá XEM', { hopOn: false });
    wait(d, (s) => s.pz[m.pz[0]].t > 0, 'chuỗi 5 ký hiệu hiện', 1);
    K.code(d, 'bear', m.pz[0], 'W2-05 ký ức cuối', [0, 3]);   // Gấu: nửa đầu
    walk(d, 'bear', Z(5, 140), 'Gấu xuống đất nhường lượt', { hopOn: false, stop: ground('bear') });
    walk(d, 'bear', Z(5, 140), 'Gấu ra khỏi dãy bục (Hổ không đáp nhầm lên đầu Gấu)', { hopOn: false });
    K.code(d, 'tiger', m.pz[0], 'W2-05 ký ức cuối', [3, 5]);   // Hổ: nửa sau
    wait(d, (s) => s.pz[m.pz[0]].ok, 'nhớ trọn chuỗi: cửa mở', 1);
    walk(d, 'tiger', Z(5, 620), 'Hổ xuống bục', { hopOn: false, stop: ground('tiger') });
    if (opt.extras) {
      walk(d, 'bear', Z(5, 760), 'Gấu dưới pha lê', { hopOn: false }); bearHop(d, 'Gấu nhảy lấy pha lê'); wait(d, got('w2e-f-crys-b'), 'pha lê 🐻', 0.1);
      walk(d, 'bear', Z(5, 810), 'Gấu nhường chỗ', { hopOn: false });
      walk(d, 'tiger', Z(5, 760), 'Hổ dưới pha lê', { hopOn: false }); tigerJump(d, '', ground('tiger'), 'Hổ nhảy lấy pha lê'); wait(d, got('w2e-f-crys-t'), 'pha lê 🐯', 0.1);
    }
    fin(d, 5);
  };
  const G = (d) => {
    const m = at(14);
    walk(d, 'bear', Z(14, 80), 'Gấu trước suối', { hopOn: false });
    walk(d, 'tiger', Z(14, 32), 'Hổ lùi', { hopOn: false });
    hop(d, 'tiger', 'R', 0.2, (s) => s.riding, 'Hổ nhảy lên đầu Gấu');
    walk(d, 'bear', Z(14, 400), 'Gấu cõng Hổ lội qua suối, dưới đá KÍCH HOẠT', { hopOn: false });
    K.bearJump(d, '', bearOn(345), 'Gấu nhảy lên đá KÍCH HOẠT');
    wait(d, (s) => s.ob[m.ob[0]].ph >= 1, 'nước sắp dâng', 0.5);
    walk(d, 'bear', Z(14, 480), 'Gấu bước lên bệ nổi', { hopOn: false });
    wait(d, (s) => s.ob[m.ob.find((i) => X.L.obstacles[i].type === 'mover')].t === 1, 'bệ đưa cả hai lên lối thoát', 8);
    walk(d, 'bear', Z(14, 560), 'Gấu cõng Hổ sang lối thoát', { hopOn: false });
    if (opt.extras) { hop(d, 'tiger', 'R', 0.2, tigerOn(150), 'Hổ nhảy xuống lối thoát'); walk(d, 'tiger', Z(14, 625), 'Hổ lấy pha lê', { hopOn: false }); wait(d, got('w2e-g-crys-t'), 'pha lê 🐯', 0.1); }
    walk(d, 'bear', Z(14, 720), 'Gấu cõng Hổ xuống bên phải vách', { hopOn: false });
    fin(d, 14);
  };
  const H = (d) => {
    const m = at(12), tg = m.ob[0];
    go(d, 'tiger', 12, 40, 'Hổ giữ nút cầu 1'); go(d, 'bear', 12, 375, 'Gấu qua cầu 1, giữ nút cầu 2');
    go(d, 'tiger', 12, 90, 'Hổ ra mép vực'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép qua vực 1', 0.3);
    if (ex) { go(d, 'tiger', 12, 405, 'Hổ trên đảo'); tj(d, 'Hổ nhảy'); pick(d, 'w2e-h-crys-t'); }
    go(d, 'tiger', 12, 677, 'Hổ qua cầu 2, giữ nút bờ phải'); go(d, 'bear', 12, 718, 'Gấu qua cầu 2, đứng NÚT NẶNG');
    go(d, 'tiger', 12, 722, 'Hổ dưới NÚT CAO'); up(d, tigerOn(230), 'Hổ lên NÚT CAO'); wait(d, (s) => s.ob[tg].open, 'cổng hẹn giờ mở', 0.5);
    if (ex) { go(d, 'tiger', 12, 830, 'Hổ tới kho báu', { stop: (s) => low('tiger')(s) && s.tiger.x > Z(12, 800) }); go(d, 'bear', 12, 815, 'Gấu tới kho báu', { stop: (s) => s.ledger.got['w2e-h-treasure'] }); pick(d, 'w2e-h-treasure'); }
    fin(d, 12);
  };
  const N1 = (d) => {
    go(d, 'bear', 1, 148, 'Gấu dưới bậc'); bj(d, 'Gấu lên bậc'); hop(d, 'bear', 'R', 0.7, bearOn(256), 'Gấu lên tảng đá');
    if (ex) { go(d, 'bear', 1, 270, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2e-i-crys-b'); }
    go(d, 'bear', 1, 330, 'Gấu lấy mảnh 1'); pick(d, 'w2e-i-key1');
    go(d, 'tiger', 1, 480, 'Hổ chui khe dưới đá'); pick(d, 'w2e-i-key2'); go(d, 'tiger', 1, 605, 'Hổ dưới gờ cao'); up(d, tigerOn(180), 'Hổ lên gờ'); pick(d, 'w2e-i-key3');
    go(d, 'bear', 1, 500, 'Gấu xuống', { stop: low('bear') }); fin(d, 1);
  };
  const N2 = (d) => {
    const m = at(2), b = m.xb[0];
    go(d, 'bear', 2, 120, 'Gấu dưới bậc'); bj(d, 'Gấu lên bậc'); hop(d, 'bear', 'R', 0.3, bearOn(250), 'Gấu lên gờ');
    if (ex) { go(d, 'bear', 2, 200, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2e-j-crys-b'); }
    go(d, 'bear', 2, 283, 'Gấu lên sàn nứt'); K.slam(d); wait(d, (s) => s.xb[b].y > 349 && s.bear.grounded, 'sàn sập, hộp rơi', 2);
    d.until('R', '', (s) => s.xb[b].x >= Z(2, 480), 'Gấu đẩy hộp vào ĐẶT HỘP', { max: 5 });
    go(d, 'tiger', 2, 440, 'Hổ sang phải', { hopOn: true, stop: (s) => low('tiger')(s) && s.tiger.x > Z(2, 535) }); go(d, 'tiger', 2, 605, 'Hổ dưới bục cần gạt', { hopOn: true }); up(d, tigerOn(180), 'Hổ lên bục'); wait(d, (s) => s.lv[m.lv[0]], 'gạt cần', 0.5);
    if (ex) { tj(d, 'Hổ nhảy'); pick(d, 'w2e-j-crys-t'); }
    fin(d, 2);
  };
  const N4 = (d) => {
    const m = at(4);
    go(d, 'tiger', 4, 110, 'Hổ dưới mép hành lang'); upR(d, 220, 'Hổ lên hành lang trên'); go(d, 'tiger', 4, 215, 'Hổ GIỮ ĐÈN 1'); wait(d, (s) => s.ob[m.ob[0]].k === 0, 'chông 1 thụt', 1);
    go(d, 'bear', 4, 395, 'Gấu qua chông 1, GIỮ ĐÈN'); go(d, 'tiger', 4, 455, 'Hổ qua cửa, GIỮ ĐÈN 2'); wait(d, (s) => s.ob[m.ob[1]].k === 0, 'chông 2 thụt', 1);
    go(d, 'bear', 4, 650, 'Gấu qua chông 2, GIỮ ĐÈN'); if (ex) { go(d, 'tiger', 4, 520, 'Hổ dưới pha lê'); tj(d, 'Hổ nhảy'); pick(d, 'w2e-k-crys-t'); }
    go(d, 'tiger', 4, 690, 'Hổ gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'cổng mở', 0.5); fin(d, 4);
  };
  const N8 = (d) => {
    const m = at(8), [b1, b2] = m.xb, c = m.ob[0];
    go(d, 'tiger', 8, 315, 'Hổ giữ CHỐT CÂN');
    go(d, 'bear', 8, 118, 'Gấu dưới bậc'); bj(d, 'Gấu lên bậc'); bj(d, 'Gấu lên gờ'); hop(d, 'bear', 'R', 0.35, bearOn(208), 'Gấu lên hộp 1', 0.12); go(d, 'bear', 8, 277, 'Gấu xuống giữa hai hộp', { stop: bearOn(258) });
    d.until('R', '', (s) => s.xb[b2].x >= Z(8, 465), 'Gấu đẩy hộp 2 lên bệ', { max: 5 });
    go(d, 'bear', 8, 279, 'Gấu quay lại', { stop: (s) => s.bear.x <= s.xb[b1].x + 53 }); hop(d, 'bear', 'L', 0.3, bearOn(208), 'Gấu lên hộp 1', 0.12); go(d, 'bear', 8, 160, 'Gấu xuống bên trái hộp 1', { stop: (s) => bearOn(258)(s) && s.bear.x + 62 <= s.xb[b1].x });
    d.until('R', '', (s) => s.xb[b1].x >= Z(8, 398), 'Gấu đẩy hộp 1 lên bệ', { max: 5 });
    go(d, 'bear', 8, 90, 'Gấu xuống đất', { stop: low('bear') }); go(d, 'bear', 8, 604, 'Gấu sang bệ phải'); go(d, 'tiger', 8, 250, 'Hổ thả chốt'); wait(d, (s) => s.ob[c].t === 1, 'hai hộp nâng Gấu', 6);
    go(d, 'bear', 8, 670, 'Gấu lên đỉnh vách'); if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2e-l-crys-b'); }
    go(d, 'bear', 8, 860, 'Gấu xuống bên phải', { stop: low('bear') });
    go(d, 'tiger', 8, 604, 'Hổ dưới bệ phải', { hopOn: true }); up(d, tigerOn(200), 'Hổ lên bệ', 0); go(d, 'tiger', 8, 760, 'Hổ xuống bên phải', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(8, 760)) < 3 });
    if (ex) { up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2e-l-crys-t'); } fin(d, 8);
  };
  const N9 = (d) => {
    const m = at(9);
    go(d, 'bear', 9, 245, 'Gấu đứng bệ nâng'); go(d, 'tiger', 9, 135, 'Hổ GIỮ NÂNG'); wait(d, (s) => s.ob[m.ob[0]].t === 1, 'bệ lên', 5);
    go(d, 'bear', 9, 370, 'Gấu tới ô 1'); K.slam(d); wait(d, (s) => s.sw[m.sw[0]], 'vách 1 vỡ', 0.5); if (ex) { go(d, 'bear', 9, 398, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2e-m-crys-b'); }
    go(d, 'tiger', 9, 532, 'Hổ GIỮ CHÔNG'); if (ex) { up(d, low('tiger'), 'Hổ nhảy kép'); pick(d, 'w2e-m-crys-t'); go(d, 'tiger', 9, 532, 'Hổ GIỮ CHÔNG'); }
    wait(d, (s) => s.ob[m.ob[1]].k === 0, 'chông thụt', 1); go(d, 'bear', 9, 655, 'Gấu tới ô 2', { stop: (s) => low('bear')(s) && Math.abs(s.bear.x + 31 - Z(9, 655)) < 3 }); K.slam(d); wait(d, (s) => s.sw[m.sw[1]], 'vách 2 vỡ', 0.5); fin(d, 9);
  };
  const N11 = (d) => {
    const m = at(11), b = m.xb[0], q = m.pz[0];
    go(d, 'bear', 11, 65, 'Gấu đọc bia'); wait(d, (s) => s.pz[q].lit, 'bia sáng', 0.5); K.code(d, 'tiger', q, 'cửa kho báu'); 
    go(d, 'tiger', 11, 110, 'Hổ xuống bục', { stop: low('tiger') });
    go(d, 'bear', 11, 380, 'Gấu sau hộp', { stop: (s) => s.bear.x + 62 >= s.xb[b].x - 3 }); d.until('R', '', (s) => s.xb[b].x >= Z(11, 505), 'Gấu đẩy hộp vào ⚖ 3', { max: 4 }); go(d, 'bear', 11, 400, 'Gấu lùi lại');
    go(d, 'tiger', 11, 465, 'Hổ tới sát hộp', { hopOn: true, stop: (s) => low('tiger')(s) && s.tiger.x + 40 >= s.xb[b].x - 4 }); hop(d, 'tiger', 'R', 0.12, tigerOn(350), 'Hổ lên hộp', 0.12); go(d, 'tiger', 11, 530, 'Hổ giữa hộp'); wait(d, (s) => s.pad[m.pad[0]] || s.pad[m.pad[1]], '⚖ 3 đủ', 0.5);
    go(d, 'tiger', 11, 740, 'Hổ dưới NÚT CAO', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(11, 740)) < 3 }); up(d, tigerOn(200), 'Hổ lên NÚT CAO');
    go(d, 'bear', 11, 470, 'Gấu sát hộp', { stop: (s) => s.bear.x + 62 >= s.xb[b].x - 4 }); hop(d, 'bear', 'R', 0.2, bearOn(350), 'Gấu lên hộp', 0.18); go(d, 'bear', 11, 670, 'Gấu đứng NÚT NẶNG', { stop: (s) => low('bear')(s) && Math.abs(s.bear.x + 31 - Z(11, 670)) < 3 });
    if (ex) { bj(d, 'Gấu nhảy'); pick(d, 'w2e-n-crys-b'); tj(d, 'Hổ nhảy'); pick(d, 'w2e-n-crys-t'); }
    fin(d, 11);
  };
  const N13 = (d) => {
    const m = at(13), just = (i) => (s) => s.ob[m.ob[i]].ph === 3;
    for (const who of ['bear', 'tiger']) {
      const w = who === 'bear' ? 62 : 40, jump = (x, what) => { go(d, who, 13, x + 200, what, { stop: (s) => s[who].x + w > Z(13, x) }); (who === 'bear' ? K.bearJump : K.tigerJump)(d, 'R', (s) => s[who].grounded, what); };
      go(d, who, 13, 110, 'chờ ngoài tầm đá'); wait(d, just(0), 'đợt 1 vừa rơi'); jump(302, 'nhảy khe 1');
      if (ex && who === 'bear') pick(d, 'w2e-o-crys-b');
      if (ex && who === 'tiger') { jump(550, 'nhảy khe 2'); if (!d.s.ledger.got['w2e-o-crys-t']) assert.fail('hụt pha lê'); } else jump(572, 'nhảy khe 2');
      go(d, who, 13, 840, 'tới đá an toàn');
    }
    fin(d, 13);
  };
  const N15 = (d) => {
    const m = at(15), mv = m.ob.find((i) => X.L.obstacles[i].type === 'mover');
    for (const who of ['bear', 'tiger']) {
      const w = who === 'bear' ? 31 : 20;
      go(d, who, 15, 85, 'chờ trước cầu'); let p = -1; wait(d, (s) => { const r = s.ob[mv].t < .25 && p > s.ob[mv].t; p = s.ob[mv].t; return r; }, 'bệ đang tới', 12);
      d.until(who === 'bear' ? 'R' : '', who === 'tiger' ? 'R' : '', (s) => s[who].x + w > Z(15, 300), 'bước lên bệ', { max: 3 }); if (ex && who === 'tiger') { up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2e-p-crys-t'); }
      wait(d, (s) => s.ob[mv].t > .25 && s.ob[mv].t < .95, 'bệ chạy', 6);
      wait(d, (s) => s.ob[mv].t === 1, 'bệ tới bờ kia', 6); if (ex && who === 'bear') { go(d, who, 15, 508, 'dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2e-p-crys-b'); } go(d, who, 15, 830, 'qua nhịp cuối');
    }
    fin(d, 15);
  };
  const N16 = (d) => {
    const m = at(16), ball = m.ob.find((i) => X.L.obstacles[i].type === 'avalanche');
    for (const who of ['bear', 'tiger']) {
      const w = who === 'bear' ? 62 : 40, run = (x, what) => { go(d, who, 16, x + 200, what, { stop: (s) => s[who].grounded && s[who].x + w > Z(16, x) }); (who === 'bear' ? K.bearJump : K.tigerJump)(d, 'R', (s) => s[who].grounded, what); };
      run(316, 'nhảy chông 1'); if (ex && who === 'tiger') pick(d, 'w2e-q-crys-t'); run(452, 'nhảy khe'); if (ex && who === 'bear') pick(d, 'w2e-q-crys-b'); run(642, 'nhảy chông 2'); go(d, who, 16, who === 'bear' ? 845 : 860, 'tới đá an toàn');
      wait(d, (s) => s.ob[ball].ph === 0, 'đá lăn hết', 8);
    }
    fin(d, 16);
  };
  const N17 = (d) => {
    const m = at(17), sp = m.ob[0];
    for (const who of ['bear', 'tiger']) { let p = 1; go(d, who, 17, 115, 'trước chông'); p = d.s.ob[sp].ph; wait(d, (s) => { const r = p === 0 && s.ob[sp].ph === 1; p = s.ob[sp].ph; return r; }, 'chông thụt'); d.hold('', '', 0.13); go(d, who, 17, who === 'bear' ? 360 : 465, 'tới nút'); }
    up(d, tigerOn(190), 'Hổ lên NÚT CAO'); wait(d, (s) => s.pad[m.pad[1]], 'cửa hang mở', 0.5);
    if (ex) { go(d, 'tiger', 17, 700, 'Hổ dưới pha lê', { stop: (s) => low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(17, 700)) < 3 }); up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép'); pick(d, 'w2e-r-crys-t'); go(d, 'bear', 17, 660, 'Gấu dưới pha lê'); bj(d, 'Gấu nhảy'); pick(d, 'w2e-r-crys-b'); }
    K.goal(d, Z(17, 820));
  };
  return { zones: [A, N1, N2, B, N4, F, C, D, N8, N9, E, N11, H, N13, G, N15, N16, N17], kit: K };
}

module.exports = { Z, kit, ext, w2_01, w2_02, w2_03, w2_04, w2_05 };
