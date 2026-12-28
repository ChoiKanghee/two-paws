'use strict';
// Lời giải World 4 (W4-01 … W4-05) bằng input thật (tick 1/120 s), cùng kiểu tests/helpers/w2-solutions.js và w3-solutions.js:
// mỗi màn là một mảng hàm khu zones[k](d) chạy khu k từ lúc vừa vào khu; mỗi lúc chỉ một nhân vật nhận phím (chạy được cả Driver coop và Driver { solo: true }).
// World 4 dựng từ các MẪU KHU dùng chung (levels.js w4Mud, w4Valve …) nên lời giải cũng theo mẫu: TPL ghi mẫu của từng khu, mọi chỉ số
// (cần gạt, nút, obstacle, hộp) tìm theo vị trí trong khu — không viết cứng. Đáp án random hóa đọc từ biến thể của lượt (snapshot.pv).
// opt.extras: nhặt cả hoa sen / rương / kho báu; opt.mini(d): chơi mini game ở khu có biển vào (trước khi qua trạm cuối khu đó).
const assert = require('node:assert/strict');
const { Z, kit, ext } = require('./w2-solutions');
const LEVELS = require('../../public/levels.js');

const BW = 62, TW = 40;
const got = (id) => (s) => !!s.ledger.got[id];
const varOf = (s, o) => { const v = o && o.vary ? (s.pv || {})[o.vkey || o.id] || 0 : 0; return v ? { ...o, ...o.vary[v - 1] } : o; };
const inZ = (k, x) => x >= Z(k, 0) && x < Z(k, 960);
// chỉ số obstacle loại `type` trong khu k (thứ tự khai báo); latch theo khu của biểu thức `on`
function obsIn(L, k, type) {
  const at = (c) => (c.a ? c.a.x ?? c.a[0] : c.src ? c.src[0] : c.x);
  const res = [];
  L.obstacles.forEach((c, i) => {
    if (c.type !== type) return;
    let x = at(c);
    if (type === 'latch') { const m = /([op])(\d+)/.exec(c.on); x = m[1] === 'o' ? at(L.obstacles[+m[2]]) : L.pads[+m[2]].x; }
    if (inZ(k, x)) res.push(i);
  });
  return res;
}
const padIn = (L, k, label) => L.pads.findIndex((p) => inZ(k, p.x) && p.label === label);
const leverIn = (L, k) => L.levers.findIndex((p) => inZ(k, p.x));
const boxIn = (L, k) => L.boxes.findIndex((b) => inZ(k, b.x));
const lotusOf = (L, k, who) => L.items.find((it) => it.kind === 'lotus' && it.who === who && inZ(k, it.x));
const itemIn = (L, k, kind) => L.items.find((it) => it.kind === kind && it.who === 'both' && inZ(k, it.x));
const FLOW_ANS = ['trên-phải', 'trên-trái', 'dưới-trái', 'dưới-phải'];

// Mẫu khu của từng màn (khớp levels.js). 'new' × n: các khu mở rộng, mỗi khu một lời giải riêng trong NEW (cùng thứ tự).
const add = (n) => Array(n).fill('new');
const TPL = {
  'W4-01': ['mud', 'bridge', 'cargo', 'sunken', 'valve', 'raft', 'mini', ...add(10), 'camp'],
  'W4-02': ['valve', 'lift', 'flow', 'raftCargo', 'sluice', 'mini', 'sunken', ...add(10), 'camp'],
  'W4-03': ['raft', 'flow', 'sunken', 'cargoOpt', 'tide', 'lift', 'mini', 'sluice', ...add(10), 'camp'],
  'W4-04': ['mud', 'rising', 'cargo', 'valve', 'flow', 'lift', 'mini', 'sluice', ...add(10), 'camp'],
  'W4-05': ['mud', 'sunken', 'valve', 'flow', 'cargoOpt', 'raftCargo', 'tide', 'mini', 'sluice', ...add(11), 'camp'],
};

// ---------------------------------------------------------------- Khu mở rộng: NEW[màn](X, opt) → lời giải từng khu mới (d, k, m); m: chỉ số cơ cấu của khu theo toạ độ (ext.at)
const NEW = {};
// Động tác hay lặp lại ở các khu mở rộng (bổ sung cho ext của w2-solutions)
function ext4(K, id) {
  const X = ext(K, id), { go, low, tj, bj, got: pick } = X, { wait, hop, walk } = K, H = { bear: 88, tiger: 48 };
  const on = (who, y) => (s) => s[who].grounded && Math.abs(s[who].y + H[who] - y) < 2;
  const W = { bear: BW, tiger: TW };
  const hopTo = (d, who, dirn, sec, y, what, up) => { hop(d, who, dirn, sec, (s) => s[who].grounded, what, up); assert.ok(on(who, y)(d.s), `${what}: chân ở ${Math.round(d.s[who].y + H[who])}, cần ${y} (x ${Math.round(d.s[who].x + W[who] / 2 - 850 * Math.floor(d.s[who].x / 850))})`); };
  const down = (d, who, k, x, what) => go(d, who, k, x, what, { stop: (s) => low(who)(s) && Math.abs(s[who].x + W[who] / 2 - Z(k, x)) < 4 });   // đứng trên ĐẤT đúng chỗ (đi dưới cành / gò)
  const upTo = (d, k, x, y, what) => { down(d, 'tiger', k, x, what); X.up(d, on('tiger', y), what); };                                         // Hổ nhảy kép thẳng lên bục ngay trên đầu
  const lever = (d, k, x, m, i, what) => { go(d, 'tiger', k, x, what, { stop: (s) => s.lv[m.lv[i]] }); wait(d, (s) => s.lv[m.lv[i]], what, 0.5); };
  const slamOn = (d, k, x, m, i, what) => { go(d, 'bear', k, x, what); K.slam(d); wait(d, (s) => s.sw[m.sw[i]], what + ': dấu dậm sáng', 0.5); };
  const item = (d, who, k, x, id2, what) => { go(d, who, k, x, what); if (!d.s.ledger.got[id2]) (who === 'bear' ? bj : tj)(d, what); pick(d, id2); };
  // Hổ nhảy (kép nếu dj) từ x0 sang x1 (cùng độ cao)
  const leap = (d, k, x0, x1, dj, what) => {
    go(d, 'tiger', k, x0, what); const dirn = x1 > x0 ? 'R' : 'L', near = (s) => (x1 > x0 ? s.tiger.x + 20 >= Z(k, x1) : s.tiger.x + 20 <= Z(k, x1));
    if (dj) K.tigerDJ(d, dirn, (s) => s.tiger.grounded || near(s), what, 0.3); else K.tigerJump(d, dirn, (s) => s.tiger.grounded || near(s), what);
    wait(d, (s) => s.tiger.grounded, what, 2); go(d, 'tiger', k, x1, what);
  };
  const push = (d, dirn, m, i, x, k, what) => d.until(dirn, '', (s) => (dirn === 'R' ? s.xb[m.xb[i]].x >= Z(k, x) : s.xb[m.xb[i]].x <= Z(k, x)), what, { max: 15 });
  const upR2 = (d, y, what, dirn = 'R', sec = 2) => { d.hold('', dirn, 0.01, false, true); d.hold('', dirn, 0.3); d.hold('', dirn, 0.01, false, true); d.until('', dirn, (s) => s.tiger.grounded || (sec -= 1 / 120) < 0, what, { max: 3 }); K.wait(d, (s) => s.tiger.grounded, what, 3); assert.ok(on('tiger', y)(d.s), `${what}: ${JSON.stringify(d.s.tiger)}`); };   // Hổ nhảy kép xiên từ bục này lên bục kia
  // Hổ trèo qua thùng thứ i đang chắn trước mặt
  const overCrate = (d, k, m, i, what) => { const b = () => d.s.xb[m.xb[i]].x; go(d, 'tiger', k, b() - Z(k, 0) - 30, what, { stop: (s) => s.tiger.x + 40 >= b() - 3 }); hopTo(d, 'tiger', 'R', 0.2, d.s.xb[m.xb[i]].y, what, 0.1); go(d, 'tiger', k, b() - Z(k, 0) + 90, what); };
  // Hổ lên bục y (nhảy kép tại chỗ x) rồi xoay van thứ i của khu tới nấc want; đang đứng sẵn trên van thì nhảy tại chỗ
  const turn = (d, who, m, i, want, what) => { d.hold('', '', 0.05); for (let n = 0; n < 4 && d.s.ob[m.ob[i]].v !== want; n++) { d.hold('', '', 0.01, who === 'bear', who === 'tiger'); wait(d, (s) => s[who].grounded, what, 2); d.hold('', '', 0.03); } assert.equal(d.s.ob[m.ob[i]].v, want, what); };
  const obs = (k, type) => obsIn(X.L, k, type);
  return { ...X, turn, obs, upR2, overCrate, on, hopTo, down, upTo, lever, slamOn, item, leap, push, walk };
}

NEW['W4-01'] = (K, X, opt) => { const { go, wait, hopTo, down, upTo, lever, slamOn, item, leap, push, upR2, overCrate } = { ...X, wait: K.wait }, ex = opt.extras; return [
  (d, k, m) => {   // Cầu sen hai đầu
    go(d, 'bear', k, 140, 'Gấu đứng ĐẦU SEN'); leap(d, k, 170, 300, false, 'Hổ sang lá 1'); leap(d, k, 325, 455, false, 'Hổ sang lá 2');
    if (ex) { X.tj(d, 'Hổ nhảy lấy hoa sen'); X.got(d, 'w4a-h-lo-t'); }
    leap(d, k, 480, 610, false, 'Hổ sang lá 3'); leap(d, k, 635, 795, false, 'Hổ tới ĐẦU SEN bờ kia');
    wait(d, (s) => s.ob[obsIn(X.L, k, 'latch')[0]].out, 'cầu sen nở', 1); go(d, 'bear', k, 760, 'Gấu qua cầu');
  },
  (d, k, m) => {   // Bến đò lá súng
    const r = m.ob[0]; go(d, 'tiger', k, 235, 'Hổ xuống đò');
    wait(d, (s) => s.ob[r].t === 1, 'đò sang bờ kia', 8); if (ex) X.got(d, 'w4a-i-lo-t'); go(d, 'tiger', k, 805, 'Hổ lên bờ'); go(d, 'bear', k, 130, 'Gấu GỌI ĐÒ'); wait(d, (s) => s.ob[r].t === 0, 'đò quay về', 8);
    go(d, 'bear', k, 235, 'Gấu xuống đò'); wait(d, (s) => s.ob[r].t === 1, 'đò sang bờ kia', 8); if (ex) X.got(d, 'w4a-i-lo-b');
  },
  (d, k, m) => {   // Đường dưới rễ cây
    lever(d, k, 455, m, 0, 'Hổ chui hầm rễ thả BẬC RỄ'); if (ex) { go(d, 'tiger', k, 545, 'Hổ lấy hoa sen cuối hầm'); X.got(d, 'w4a-j-lo-t'); }
    down(d, 'bear', k, 170, 'Gấu dưới bậc rễ'); K.bearJump(d, '', K.bearOn(335), 'Gấu lên bậc rễ'); go(d, 'bear', k, 200, 'Gấu ra mép bậc'); hopTo(d, 'bear', 'R', 0.55, 270, 'Gấu lên gò');
    slamOn(d, k, 570, m, 0, 'Gấu dậm trên gò');
  },
  (d, k, m) => {   // Kiện hàng mắc cạn
    d.until('R', '', (s) => s.bear.x >= Z(k, 490), 'Gấu lội bùn tới kiện hàng', { max: 8 }); hopTo(d, 'bear', 'R', 0.3, 350, 'Gấu trèo lên kiện hàng', 0.12); go(d, 'bear', k, 660, 'Gấu sang bên kia kiện hàng', { stop: X.low('bear') }); go(d, 'bear', k, 660, 'Gấu quay lại sau kiện hàng');
    push(d, 'L', m, 0, 215, k, 'Gấu đẩy kiện hàng qua bùn vào ĐẶT THÙNG');
    go(d, 'tiger', k, 180, 'Hổ sát kiện hàng', { stop: (s) => s.tiger.x + 40 >= s.xb[m.xb[0]].x - 2 }); hopTo(d, 'tiger', 'R', 0.2, 350, 'Hổ lên kiện hàng', 0.1); down(d, 'tiger', k, 610, 'Hổ qua bùn'); go(d, 'bear', k, 480, 'Gấu theo sau');
    upTo(d, k, 610, 250, 'Hổ lên bậc gỗ'); upR2(d, 85, 'Hổ lên cành cao'); lever(d, k, 720, m, 0, 'Hổ gạt CỔNG ĐẦM'); if (ex) { go(d, 'tiger', k, 690, 'Hổ lấy hoa sen'); X.got(d, 'w4a-k-lo-t'); }
  },
  (d, k, m) => {   // Chuyến hàng đầu tiên
    const r = m.ob[0]; upTo(d, k, 210, 200, 'Hổ lên gốc cây GỌI BÈ'); wait(d, (s) => s.ob[r].t === 0, 'bè sang bờ này', 8);
    if (ex) X.got(d, 'w4a-l-lo-t');
    go(d, 'bear', k, 200, 'Gấu sau thùng', { stop: (s) => s.bear.x + 62 >= s.xb[m.xb[0]].x - 3 }); push(d, 'R', m, 0, 400, k, 'Gấu đẩy thùng lên bè'); wait(d, (s) => s.ob[r].t === 1, 'bè chở Gấu và thùng sang sông', 10);
    if (ex) { X.got(d, 'w4a-l-lo-b'); }
    push(d, 'R', m, 0, 746, k, 'Gấu đẩy thùng vào ĐẶT THÙNG'); leap(d, k, 318, 700, true, 'Hổ nhảy kép lên bè bên kia');
    hopTo(d, 'bear', 'R', 0.3, 350, 'Gấu trèo lên thùng', 0.12); go(d, 'bear', k, 830, 'Gấu qua cổng'); overCrate(d, k, m, 0, 'Hổ trèo qua thùng');
  },
  (d, k, m) => {   // Tổ chim trên cao
    go(d, 'bear', k, 225, 'Gấu NÂNG CÀNH'); upTo(d, k, 565, 180, 'Hổ lên cành'); go(d, 'tiger', k, 530, 'Hổ ra mép cành'); upR2(d, 50, 'Hổ lên tổ chim', 'L', 0.25); lever(d, k, 380, m, 0, 'Hổ gạt TỔ CHIM');
    if (ex) { go(d, 'tiger', k, 425, 'Hổ lấy hoa sen'); X.got(d, 'w4a-m-lo-t'); go(d, 'tiger', k, 500, 'Hổ xuống', { stop: X.low('tiger') });
      down(d, 'bear', k, 635, 'Gấu dưới bậc'); K.bearJump(d, '', K.bearOn(330), 'Gấu lên bậc'); go(d, 'bear', k, 655, 'Gấu ra mép bậc'); hopTo(d, 'bear', 'R', 0.45, 255, 'Gấu lên cành rương'); go(d, 'bear', k, 728, 'Gấu cạnh rương');
      upTo(d, k, 788, 255, 'Hổ lên cạnh rương'); X.got(d, 'w4a-m-chest'); }
  },
  (d, k, m) => {   // Lạch nước ngầm
    go(d, 'bear', k, 180, 'Gấu trước gốc cây'); hopTo(d, 'bear', 'R', 0.3, 350, 'Gấu lên gốc cây'); hopTo(d, 'bear', 'R', 0.45, 300, 'Gấu lên gò');
    if (ex) { go(d, 'bear', k, 560, 'Gấu lấy hoa sen'); X.got(d, 'w4a-n-lo-b'); } go(d, 'bear', k, 490, 'Gấu CHẶN MẠCH');
    go(d, 'tiger', k, 180, 'Hổ trước gốc cây'); hopTo(d, 'tiger', 'R', 0.25, 350, 'Hổ lên gốc cây'); go(d, 'tiger', k, 280, 'Hổ xuống lạch', { stop: (s) => X.low('tiger')(s) && s.tiger.x + 20 > Z(k, 275) }); lever(d, k, 588, m, 0, 'Hổ chui lạch gạt cần');
    go(d, 'tiger', k, 283, 'Hổ quay ra'); hopTo(d, 'tiger', 'L', 0.2, 350, 'Hổ lên gốc cây'); hopTo(d, 'tiger', 'R', 0.4, 300, 'Hổ lên gò');
  },
  (d, k, m) => {   // Đảo sen đơn độc
    leap(d, k, 150, 440, true, 'Hổ sang đảo sen'); if (ex) { X.tj(d, 'Hổ nhảy lấy hoa sen'); if (!d.s.ledger.got['w4a-o-lo-t']) item(d, 'tiger', k, 470, 'w4a-o-lo-t', 'Hổ nhảy lấy hoa sen'); } go(d, 'tiger', k, 470, 'Hổ GIỮ CẦU');
    slamOn(d, k, 813, m, 0, 'Gấu qua hai cầu, dậm chốt');
  },
  (d, k, m) => {   // Cổng tre song sinh
    go(d, 'tiger', k, 170, 'Hổ dưới mép tầng trên'); X.upR(d, 240, 'Hổ lên tầng trên'); go(d, 'tiger', k, 280, 'Hổ MỞ DƯỚI'); go(d, 'bear', k, 415, 'Gấu qua cổng 1, MỞ TRÊN');
    go(d, 'tiger', k, 555, 'Hổ qua cổng 2, MỞ DƯỚI'); go(d, 'bear', k, 695, 'Gấu qua cổng 3, MỞ TRÊN'); if (ex) { item(d, 'tiger', k, 650, 'w4a-p-lo-t', 'Hổ lấy hoa sen'); } go(d, 'tiger', k, 830, 'Hổ qua cổng 4', { stop: X.low('tiger') });
  },
  (d, k, m) => {   // Đom đóm gọi đường
    if (ex) item(d, 'bear', k, 270, 'w4a-q-lo-b', 'Gấu lấy hoa sen'); go(d, 'bear', k, 160, 'Gấu ĐỌC MÃ'); K.code(d, 'tiger', m.pz[0], 'Đom đóm'); wait(d, (s) => s.pz[m.pz[0]].ok, 'cổng lau mở', 1);
    if (ex) { go(d, 'tiger', k, 595, 'Hổ dưới hoa sen', { stop: X.low('tiger') }); down(d, 'tiger', k, 595, 'Hổ dưới hoa sen'); X.up(d, (s) => s.tiger.grounded, 'Hổ nhảy kép lấy hoa sen'); X.got(d, 'w4a-q-lo-t'); }
  },
]; };

NEW['W4-02'] = (K, X, opt) => { const { wait } = K, { go, hopTo, down, upTo, lever, slamOn, item, leap, push, upR2, overCrate, turn, obs } = X, ex = opt.extras; return [
  (d, k, m) => {   // Khóa nước hai tầng
    const [a, b] = obs(k, 'tank'); go(d, 'bear', k, 315, 'Gấu xuống phao tầng dưới'); go(d, 'tiger', k, 175, 'Hổ bước lên VAN 1'); turn(d, 'tiger', m, 0, 1, 'mở VAN 1'); wait(d, (s) => s.ob[a].out, 'tầng dưới đầy', 5);
    go(d, 'bear', k, 445, 'Gấu sang phao tầng trên'); go(d, 'tiger', k, 215, 'Hổ dưới phao cao'); X.upR(d, 280, 'Hổ lên phao'); go(d, 'tiger', k, 315, 'Hổ giữa phao'); if (ex) X.got(d, 'w4b-h-lo-t');
    go(d, 'tiger', k, 360, 'Hổ ra mép phao'); upR2(d, 140, 'Hổ lên bờ cao'); go(d, 'tiger', k, 610, 'Hổ bước lên VAN 2'); turn(d, 'tiger', m, 1, 1, 'mở VAN 2'); wait(d, (s) => s.ob[b].out, 'tầng trên đầy', 5); go(d, 'bear', k, 680, 'Gấu lên bờ cao');
  },
  (d, k, m) => {   // Đường ống song song
    go(d, 'tiger', k, 185, 'Hổ dưới mép ống trên'); X.upR(d, 250, 'Hổ lên ống trên'); if (ex) { go(d, 'tiger', k, 555, 'Hổ lấy hoa sen'); X.got(d, 'w4b-i-lo-t'); } go(d, 'tiger', k, 625, 'Hổ bước lên VAN'); turn(d, 'tiger', m, 0, 1, 'cho nước lên ống trên');
    slamOn(d, k, 765, m, 0, 'Gấu chạy ống dưới, dậm'); go(d, 'bear', k, 870, 'Gấu nhường chỗ'); go(d, 'tiger', k, 750, 'Hổ ra khỏi ống', { stop: X.low('tiger') });
  },
  (d, k, m) => {   // Hồ điều áp
    const [a, b] = obs(k, 'tank'); upTo(d, k, 85, 190, 'Hổ lên bục van'); turn(d, 'tiger', m, 0, 1, 'nước sang hồ trái'); wait(d, (s) => s.ob[a].out, 'hồ trái đầy', 4); go(d, 'bear', k, 470, 'Gấu sang đảo giữa');
    turn(d, 'tiger', m, 0, 0, 'nước sang hồ phải'); wait(d, (s) => s.ob[b].out, 'hồ phải đầy', 4); slamOn(d, k, 814, m, 0, 'Gấu sang bờ kia, dậm chốt'); wait(d, (s) => s.ob[a].out && s.ob[b].out, 'hai hồ cùng đầy', 4);
    if (ex) item(d, 'tiger', k, 470, 'w4b-j-lo-t', 'Hổ nhảy lấy hoa sen');
  },
  (d, k, m) => {   // Van trên ngọn cây
    const [a, b] = obs(k, 'tank'); go(d, 'tiger', k, 310, 'Hổ xuống phao'); go(d, 'bear', k, 182, 'Gấu BƠM NƯỚC'); wait(d, (s) => s.ob[a].out, 'phao lên cao', 5); go(d, 'tiger', k, 345, 'Hổ ra mép phao'); upR2(d, 80, 'Hổ lên ngọn cây', 'R', 0.35);
    if (ex) { go(d, 'tiger', k, 487, 'Hổ lấy hoa sen'); X.got(d, 'w4b-k-lo-t'); } go(d, 'tiger', k, 455, 'Hổ trên van'); turn(d, 'tiger', m, 1, 1, 'mở van ngọn cây'); wait(d, (s) => s.ob[b].lv > 399, 'vũng ngập cạn', 4); wait(d, (s) => s.ob[a].lv > 0, 'phao', 1);
    go(d, 'tiger', k, 580, 'Hổ xuống đất', { stop: X.low('tiger') }); go(d, 'bear', k, 230, 'Gấu rời bơm'); wait(d, (s) => s.ob[a].lv > 459, 'phao về đáy', 5); K.walk(d, 'bear', Z(k, 650), 'Gấu qua giếng và vũng'); K.walk(d, 'tiger', Z(k, 820), 'Hổ qua bờ đất'); K.walk(d, 'bear', Z(k, 820), 'Gấu qua bờ đất');
  },
  (d, k, m) => {   // Cửa xả liên động
    upTo(d, k, 175, 190, 'Hổ lên bục CỬA 1'); turn(d, 'tiger', m, 0, 1, 'mở CỬA 1'); if (ex) X.got(d, 'w4b-l-lo-t'); go(d, 'bear', k, 380, 'Gấu vào buồng'); turn(d, 'tiger', m, 0, 0, 'đóng CỬA 1');
    go(d, 'bear', k, 465, 'Gấu bước lên CỬA 2'); turn(d, 'bear', m, 1, 1, 'mở CỬA 2'); slamOn(d, k, 735, m, 0, 'Gấu ra ngoài, dậm');
  },
  (d, k, m) => {   // Thùng gỗ bịt cống
    const [a] = obs(k, 'tank'); go(d, 'bear', k, 200, 'Gấu sau thùng', { stop: (s) => s.bear.x + 62 >= s.xb[m.xb[0]].x - 3 }); push(d, 'R', m, 0, 412, k, 'Gấu đẩy thùng BỊT CỐNG');
    go(d, 'bear', k, 370, 'Gấu lùi lấy đà'); hopTo(d, 'bear', 'R', 0.3, 350, 'Gấu lên thùng', 0.12); go(d, 'bear', k, 585, 'Gấu xuống phao'); upTo(d, k, 210, 180, 'Hổ lên cành'); turn(d, 'tiger', m, 0, 1, 'mở VAN'); if (ex) X.got(d, 'w4b-m-lo-t');
    wait(d, (s) => s.ob[a].out, 'nước dâng', 4); go(d, 'bear', k, 720, 'Gấu lên bờ'); go(d, 'tiger', k, 290, 'Hổ xuống đất', { stop: X.low('tiger') }); overCrate(d, k, m, 0, 'Hổ qua thùng'); go(d, 'tiger', k, 505, 'Hổ ra mép giếng'); X.upR(d, 240, 'Hổ nhảy lên phao cao');
  },
  (d, k, m) => {   // Bơm nước bằng sức nặng
    const [a] = obs(k, 'tank'); go(d, 'bear', k, 150, 'Gấu sau thùng', { stop: (s) => s.bear.x + 62 >= s.xb[m.xb[0]].x - 3 }); push(d, 'R', m, 0, 350, k, 'Gấu đẩy thùng lên bệ ⚖5'); wait(d, (s) => s.ob[a].out, 'bè gỗ nổi', 4);
    overCrate(d, k, m, 0, 'Hổ qua đầu Gấu và thùng'); if (ex) item(d, 'tiger', k, 600, 'w4b-n-lo-t', 'Hổ nhảy lấy hoa sen'); lever(d, k, 811, m, 0, 'Hổ gạt CHỐT BƠM'); K.walk(d, 'bear', Z(k, 600), 'Gấu qua thùng, ra bè gỗ');
  },
  (d, k, m) => {   // Dòng chảy sau van
    const r = obs(k, 'mover')[0]; go(d, 'bear', k, 230, 'Gấu xuống bè'); upTo(d, k, 85, 190, 'Hổ lên bục van'); turn(d, 'tiger', m, 0, 1, 'dòng chảy sang phải'); wait(d, (s) => s.ob[r].t === 1, 'bè trôi sang', 8); go(d, 'bear', k, 750, 'Gấu ra đầu bè');
    turn(d, 'tiger', m, 0, 0, 'dòng chảy về trái'); go(d, 'bear', k, 875, 'Gấu lên bờ kia'); wait(d, (s) => s.ob[r].t === 0, 'bè trôi về', 8); go(d, 'tiger', k, 235, 'Hổ xuống bè'); go(d, 'bear', k, 812, 'Gấu GIỮ DÒNG'); wait(d, (s) => s.ob[r].t === 1, 'bè đưa Hổ sang', 8);
  },
  (d, k, m) => {   // Ba chốt
    lever(d, k, 316, m, 0, 'Hổ chui dưới rễ gạt CHỐT 1'); if (ex) { go(d, 'tiger', k, 350, 'Hổ lấy hoa sen'); X.got(d, 'w4b-p-lo-t'); }
    down(d, 'bear', k, 425, 'Gấu dưới bậc gỗ'); K.bearJump(d, '', K.bearOn(330), 'Gấu lên bậc'); go(d, 'bear', k, 450, 'Gấu ra mép bậc'); hopTo(d, 'bear', 'R', 0.5, 255, 'Gấu lên gò'); slamOn(d, k, 557, m, 0, 'Gấu dậm CHỐT 2');
    if (ex) { go(d, 'bear', k, 585, 'Gấu lấy hoa sen'); X.got(d, 'w4b-p-lo-b'); } go(d, 'bear', k, 780, 'Gấu xuống đất', { stop: X.low('bear') }); go(d, 'bear', k, 705, 'Gấu đứng bệ ⚖4');
    down(d, 'tiger', k, 460, 'Hổ dưới gò'); X.upR(d, 255, 'Hổ lên gò'); go(d, 'tiger', k, 600, 'Hổ ra mép gò'); K.hop(d, 'tiger', 'R', 0.42, (s) => s.riding || s.tiger.grounded, 'Hổ nhảy lên đầu Gấu'); assert.ok(d.s.riding, 'Hổ chưa ngồi lên đầu Gấu'); wait(d, (s) => s.ob[obs(k, 'latch')[0]].out, 'bệ ⚖4 đủ', 1);
  },
  (d, k, m) => {   // Nhà máy giữa rừng
    const r = obs(k, 'mover')[0]; slamOn(d, k, 150, m, 0, 'Gấu dậm mở nguồn nước'); upTo(d, k, 350, 215, 'Hổ lên ngã ống trên'); if (ex) X.got(d, 'w4b-q-lo-t'); turn(d, 'tiger', m, 0, 1, 'ngã ống trên'); go(d, 'bear', k, 345, 'Gấu bước lên ngã ống dưới'); turn(d, 'bear', m, 1, 1, 'ngã ống dưới');
    wait(d, (s) => s.ob[obs(k, 'beam')[0]].ok, 'bánh xe quay', 1); go(d, 'bear', k, 385, 'Gấu ra bến'); wait(d, (s) => s.ob[r].t === 0 && s.ob[r].wait > 1, 'bè máy cập bến', 10); go(d, 'bear', k, 485, 'Gấu lên bè máy'); wait(d, (s) => s.ob[r].t === 1, 'bè máy sang bờ kia', 8);
    go(d, 'bear', k, 830, 'Gấu lên bờ'); go(d, 'tiger', k, 415, 'Hổ ra bến'); wait(d, (s) => s.ob[r].t === 0 && s.ob[r].wait > 1, 'bè máy quay lại', 10); go(d, 'tiger', k, 485, 'Hổ lên bè máy'); wait(d, (s) => s.ob[r].t === 1, 'bè máy sang bờ kia', 8);
  },
]; };

NEW['W4-03'] = (K, X, opt) => { const { wait } = K, { go, hopTo, down, upTo, lever, slamOn, item, leap, push, upR2, overCrate, turn, obs } = X, ex = opt.extras;
  const post = (d, k, x, y, what) => hopTo(d, 'tiger', 'R', Math.max(.05, (Z(k, x + 24) - d.s.tiger.x - 20) / 240), y, what);   // Hổ nhảy sang cọc / mỏm đá có mép trái x
  const sail = (d, r, t, what, max = 10) => wait(d, (s) => s.ob[r].t === t, what, max);
  const behind = (d, k, m, i = 0) => go(d, 'bear', k, 200, 'Gấu sau thùng', { stop: (s) => s.bear.x + 62 >= s.xb[m.xb[i]].x - 3 });
  return [
  (d, k, m) => {   // Cọc neo gãy
    const r = obs(k, 'mover')[0]; slamOn(d, k, 126, m, 0, 'Gấu ĐÓNG CỌC'); go(d, 'tiger', k, 215, 'Hổ ra mép bờ'); for (const x of [335, 480, 625]) { post(d, k, x, 300, 'Hổ nhảy sang cọc ' + x); if (ex && x === 480) X.got(d, 'w4c-i-lo-t'); }
    go(d, 'tiger', k, 811, 'Hổ THẢ DÂY', { stop: (s) => s.lv[m.lv[0]] }); wait(d, (s) => s.lv[m.lv[0]], 'THẢ DÂY', 1); go(d, 'bear', k, 200, 'Gấu KÉO BÈ'); sail(d, r, 0, 'bè về bờ này'); go(d, 'bear', k, 290, 'Gấu lên bè'); sail(d, r, 1, 'bè sang bờ kia');
  },
  (d, k, m) => {   // Thùng cứu hộ
    const r = obs(k, 'mover')[0]; behind(d, k, m); push(d, 'R', m, 0, 372, k, 'Gấu đẩy thùng lên bè'); go(d, 'bear', k, 262, 'Gấu lùi khỏi thùng'); go(d, 'tiger', k, 320, 'Hổ ra mép bờ'); hopTo(d, 'tiger', 'R', 0.3, 350, 'Hổ nhảy lên thùng', 0.1);
    go(d, 'bear', k, 192, 'Gấu THẢ BÈ'); sail(d, r, 1, 'bè chở Hổ và thùng'); X.upR(d, 120, 'Hổ nhảy từ thùng lên bờ cao'); lever(d, k, 761, m, 0, 'Hổ THẢ CẦU'); if (ex) { go(d, 'tiger', k, 715, 'Hổ lấy hoa sen'); X.got(d, 'w4c-j-lo-t'); }
  },
  (d, k, m) => {   // Bãi bồi ven sông
    go(d, 'bear', k, 260, 'Gấu giữ CỌC GỖ giữa bùn'); go(d, 'tiger', k, 130, 'Hổ ở mép bờ khô'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded || s.tiger.x + 20 > Z(k, 375), 'Hổ nhảy lên cọc', 0.3); wait(d, X.on('tiger', 290), 'Hổ trên cọc', 2); go(d, 'tiger', k, 405, 'Hổ ra mép cọc');
    upR2(d, 85, 'Hổ lên cành cao', 'R', 0.3); lever(d, k, 535, m, 0, 'Hổ gạt CỔNG BÃI'); if (ex) { go(d, 'tiger', k, 570, 'Hổ lấy hoa sen'); X.got(d, 'w4c-k-lo-t'); }
  },
  (d, k, m) => {   // Đổi lái giữa dòng
    const [r1, r2] = obs(k, 'mover'); go(d, 'bear', k, 130, 'Gấu ra bến'); go(d, 'tiger', k, 155, 'Hổ ra mép bến'); hopTo(d, 'tiger', 'R', 0.75, 300, 'Hổ nhảy lên cọc lớn'); go(d, 'tiger', k, 366, 'Hổ THẢ NEO', { stop: (s) => s.lv[m.lv[0]] }); wait(d, (s) => s.lv[m.lv[0]], 'THẢ NEO', 1);
    const cross = (who) => { wait(d, (s) => s.ob[r1].t === 0 && s.ob[r1].wait > 1.4, 'bè 1 cập bến', 14); go(d, who, k, 235, who + ' lên bè 1'); wait(d, (s) => s.ob[r1].t === 1 && s.ob[r2].t === 0, 'hai bè chạm nhau', 8); go(d, who, k, 545, who + ' sang bè 2'); wait(d, (s) => s.ob[r2].t === 1, 'bè 2 tới bờ', 8); go(d, who, k, 830, who + ' lên bờ'); };
    if (ex) { post(d, k, 567, 300, 'Hổ sang cọc 2'); X.got(d, 'w4c-l-lo-t'); wait(d, (s) => s.ob[r2].t === 1 && s.ob[r2].wait > 1.4, 'bè 2 cập bờ kia', 14); go(d, 'tiger', k, 730, 'Hổ xuống bè 2'); go(d, 'tiger', k, 830, 'Hổ lên bờ'); }
    else { wait(d, (s) => s.ob[r1].t === 1 && s.ob[r1].wait > 1.4, 'bè 1 ra giữa sông', 14); go(d, 'tiger', k, 440, 'Hổ xuống bè 1'); go(d, 'tiger', k, 545, 'Hổ sang bè 2'); wait(d, (s) => s.ob[r2].t === 1, 'bè 2 tới bờ', 8); go(d, 'tiger', k, 830, 'Hổ lên bờ'); }
    cross('bear');
  },
  (d, k, m) => {   // Cảng bỏ hoang
    const r = obs(k, 'mover')[0]; behind(d, k, m); push(d, 'R', m, 0, 372, k, 'Gấu đẩy thùng vào bàn cẩu'); upTo(d, k, 205, 190, 'Hổ giữ CẦN CẨU'); sail(d, r, 1, 'cẩu lên cầu cảng'); push(d, 'R', m, 0, 560, k, 'Gấu đẩy thùng vào KHO');
    if (ex) { go(d, 'tiger', k, 240, 'Hổ lấy hoa sen'); X.got(d, 'w4c-m-lo-t'); } K.walk(d, 'bear', Z(k, 755), 'Gấu qua thùng xuống bến'); go(d, 'tiger', k, 395, 'Hổ trên bàn cẩu'); wait(d, X.low('tiger'), 'bàn cẩu hạ xuống', 4); X.upR(d, 260, 'Hổ lên cầu cảng'); overCrate(d, k, m, 0, 'Hổ qua thùng'); go(d, 'tiger', k, 680, 'Hổ tới rương', { stop: X.low('tiger') }); if (ex) { go(d, 'bear', k, 690, 'Gấu cạnh rương'); X.got(d, 'w4c-m-chest'); }
  },
  (d, k, m) => {   // Nhịp cầu dây
    const c = obs(k, 'counter')[0]; go(d, 'tiger', k, 315, 'Hổ đứng bàn phải'); down(d, 'bear', k, 172, 'Gấu dưới bàn trái'); K.bearJump(d, '', K.bearOn(330), 'Gấu lên bàn trái'); wait(d, (s) => s.ob[c].t === 1, 'bàn phải lên cao', 6); if (ex) X.got(d, 'w4c-n-lo-t');
    upR2(d, 70, 'Hổ lên cành cao', 'R', 0.35); lever(d, k, 430, m, 0, 'Hổ HẠ CẦU'); go(d, 'tiger', k, 560, 'Hổ xuống cầu', { stop: X.low('tiger') });
  },
  (d, k, m) => {   // Gọi bè qua ghềnh
    const r = obs(k, 'mover')[0], w = obs(k, 'wind')[0], calm = () => wait(d, (s) => !s.ob[w].on && s.ob[w].t > 1.4, 'gió vừa lặng', 8); go(d, 'tiger', k, 150, 'Hổ ra mép bờ');
    for (const x of [285, 435, 585]) { calm(); post(d, k, x, 310, 'Hổ sang mỏm đá ' + x); if (ex && x === 435) X.got(d, 'w4c-o-lo-t'); } calm(); go(d, 'tiger', k, 625, 'Hổ ra mép đá', { stop: (s) => s.tiger.x + 20 > Z(k, 622) }); K.tigerJump(d, 'R', (s) => s.tiger.grounded && s.tiger.x > Z(k, 700) || s.tiger.x + 20 > Z(k, 806), 'Hổ sang bờ kia'); go(d, 'tiger', k, 808, 'Hổ GỌI BÈ');
    sail(d, r, 0, 'bè về đón Gấu'); go(d, 'bear', k, 225, 'Gấu lên bè'); sail(d, r, 1, 'bè sang bờ kia');
  },
  (d, k, m) => {   // Kho gỗ cuối sông
    behind(d, k, m); push(d, 'R', m, 0, 378, k, 'Gấu đẩy thùng dưới sát kho'); go(d, 'bear', k, 325, 'Gấu lùi lấy đà'); hopTo(d, 'bear', 'R', 0.35, 350, 'Gấu lên thùng', 0.12); hopTo(d, 'bear', 'R', 0.3, 280, 'Gấu lên kho', 0.12);
    go(d, 'tiger', k, 330, 'Hổ sát thùng', { stop: (s) => s.tiger.x + 40 >= s.xb[m.xb[0]].x - 3 }); hopTo(d, 'tiger', 'R', 0.2, 350, 'Hổ lên thùng', 0.1); X.upR(d, 230, 'Hổ lên thùng trên'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy qua thanh chắn', 0.3); lever(d, k, 761, m, 0, 'Hổ mở THANH CHẮN'); if (ex) { go(d, 'tiger', k, 705, 'Hổ lấy hoa sen'); X.got(d, 'w4c-p-lo-t'); }
    d.until('R', '', (s) => s.xb[m.xb[1]].y > 340, 'Gấu đẩy thùng trên rơi xuống bệ', { max: 6 }); go(d, 'bear', k, 760, 'Gấu xuống bến', { stop: X.low('bear') });
  },
  (d, k, m) => {   // Âu tàu ngập nước
    const [t] = obs(k, 'tank'); go(d, 'bear', k, 372, 'Gấu xuống thuyền'); go(d, 'tiger', k, 270, 'Hổ ra mép âu'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy qua âu lên bờ cao', 0.3); assert.ok(X.on('tiger', 250)(d.s), 'Hổ chưa lên bờ cao ' + JSON.stringify(d.s.tiger)); go(d, 'tiger', k, 565, 'Hổ bước lên van'); turn(d, 'tiger', m, 0, 1, 'ĐÓNG CỬA ÂU');
    go(d, 'tiger', k, 682, 'Hổ NẠP ÂU'); wait(d, (s) => s.ob[t].out, 'thuyền nổi lên', 5); go(d, 'bear', k, 500, 'Gấu lên bờ cao'); if (ex) { go(d, 'tiger', k, 620, 'Hổ lấy hoa sen'); X.got(d, 'w4c-q-lo-t'); }
  },
  (d, k, m) => {   // Đưa bạn về bờ
    const r = obs(k, 'mover')[0], a = (s) => s.ob[r].t === 0 && s.ob[r].wait > 1.9; go(d, 'bear', k, 130, 'Gấu ra bến'); wait(d, a, 'bè cập bến', 14); go(d, 'bear', k, 260, 'Gấu lên bè'); go(d, 'tiger', k, 195, 'Hổ đứng cạnh Gấu trên bè', { stop: (s) => s.tiger.x + 20 > Z(k, 193) }); sail(d, r, 1, 'bè chui dưới cành thấp sang bờ'); assert.equal(d.s.riding, false);
    go(d, 'bear', k, 628, 'Gấu lên bờ'); if (ex) { X.got(d, 'w4c-r-lo-t'); } go(d, 'tiger', k, 570, 'Hổ lấy đà', { stop: (s) => s.tiger.x + 20 > Z(k, 560) }); K.hop(d, 'tiger', 'R', 0.24, (s) => s.riding || s.tiger.grounded, 'Hổ ngồi lên đầu Gấu', 0.05); assert.ok(d.s.riding, 'Hổ chưa ngồi lên đầu Gấu'); go(d, 'bear', k, 768, 'Gấu cõng Hổ qua bùn tới bệ ⚖4'); wait(d, (s) => s.ob[obs(k, 'latch')[0]].out, 'bệ ⚖4', 1);
  },
]; };

NEW['W4-04'] = (K, X, opt) => { const { wait } = K, { go, hopTo, down, upTo, lever, slamOn, push, upR2, turn, obs } = X, ex = opt.extras;
  const mount = (d, k, what) => { K.hop(d, 'tiger', d.s.tiger.x + 20 < d.s.bear.x + 31 ? 'R' : 'L', Math.abs(d.s.bear.x + 11 - d.s.tiger.x) / 240, (s) => s.riding || s.tiger.grounded, what, 0.05); assert.ok(d.s.riding, what); };
  const lowW = (i, min) => (s) => s.ob[i].ph === 0 && s.ob[i].t > min && s.ob[i].lv > 399;
  return [
  (d, k, m) => {   // Vũng nước đầu mùa
    const [a] = obs(k, 'tank'); K.walk(d, 'bear', Z(k, 460), 'Gấu lội ra giữa vũng'); slamOn(d, k, 460, m, 0, 'Gấu dậm NÚT THOÁT'); wait(d, (s) => s.ob[a].lv > 399, 'nước rút', 3); K.walk(d, 'tiger', Z(k, 300), 'Hổ qua mép vũng'); upTo(d, k, 610, 180, 'Hổ lên cành'); wait(d, (s) => s.lv[m.lv[0]], 'CỔNG VŨNG', 1);
    if (ex) { go(d, 'tiger', k, 645, 'Hổ lấy hoa sen'); X.got(d, 'w4d-i-lo-t'); } go(d, 'tiger', k, 730, 'Hổ xuống đất', { stop: X.low('tiger') }); K.walk(d, 'bear', Z(k, 800), 'Gấu qua mép vũng');
  },
  (d, k, m) => {   // Mái nhà tránh bão
    go(d, 'bear', k, 118, 'Gấu sát vùng gió'); go(d, 'tiger', k, 60, 'Hổ sau lưng Gấu'); mount(d, k, 'Hổ ngồi lên đầu Gấu'); go(d, 'bear', k, 480, 'Gấu cõng Hổ tới mái nhà'); X.up(d, X.on('tiger', 200), 'Hổ từ đầu Gấu lên mái nhà'); go(d, 'tiger', k, 455, 'Hổ CHẮN GIÓ'); slamOn(d, k, 777, m, 0, 'Gấu qua khóa cửa gió');
    if (ex) { go(d, 'tiger', k, 505, 'Hổ lấy hoa sen'); X.got(d, 'w4d-j-lo-t'); }
  },
  (d, k, m) => {   // Mưa tạt ngang dòng
    go(d, 'bear', k, 122, 'Gấu GIƯƠNG BUỒM'); go(d, 'tiger', k, 160, 'Hổ ra mép bờ'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded || s.tiger.x + 20 > Z(k, 806), 'Hổ bay xuôi gió', 0.45); wait(d, (s) => s.tiger.grounded, 'Hổ tới bờ kia', 2); lever(d, k, 816, m, 0, 'Hổ THẢ CẦU');
    if (ex) { go(d, 'tiger', k, 360, 'Hổ quay lại cầu'); X.item(d, 'tiger', k, 360, 'w4d-k-lo-t', 'Hổ nhảy lấy hoa sen'); }
  },
  (d, k, m) => {   // Hai bờ cùng xả
    const [a, b] = obs(k, 'tank'); go(d, 'bear', k, 117, 'Gấu ở lại XẢ TRÁI'); wait(d, lowW(a, 1), 'vũng trái cạn', 9); go(d, 'tiger', k, 390, 'Hổ sát gò giữa'); hopTo(d, 'tiger', 'R', 0.25, 325, 'Hổ lên gò giữa', 0.2); if (ex) { go(d, 'tiger', k, 450, 'Hổ giữa gò'); X.item(d, 'tiger', k, 450, 'w4d-l-lo-t', 'Hổ nhảy lấy hoa sen'); }
    wait(d, lowW(b, 1), 'vũng phải cạn', 9); go(d, 'tiger', k, 765, 'Hổ XẢ PHẢI'); wait(d, (s) => s.ob[obs(k, 'latch')[0]].out && s.ob[a].lv > 399 && s.ob[b].lv > 399, 'hai vũng cùng rút', 4);
    go(d, 'bear', k, 375, 'Gấu sát gò'); hopTo(d, 'bear', 'R', 0.35, 325, 'Gấu lên gò', 0.12); go(d, 'bear', k, 560, 'Gấu xuống gò', { stop: X.low('bear') });
  },
  (d, k, m) => {   // Trôi qua rừng mưa
    go(d, 'bear', k, 120, 'Gấu ra mép dòng'); go(d, 'tiger', k, 65, 'Hổ lấy đà'); mount(d, k, 'Hổ ngồi lên đầu Gấu'); go(d, 'bear', k, 345, 'Gấu cõng Hổ tới cành thấp'); go(d, 'bear', k, 440, 'Gấu sát cành thấp'); upR2(d, 150, 'Hổ từ đầu Gấu lên cành', 'R', 0.25); if (ex) { go(d, 'tiger', k, 545, 'Hổ lấy hoa sen'); X.got(d, 'w4d-m-lo-t'); }
    go(d, 'tiger', k, 575, 'Hổ ra mép cành'); hopTo(d, 'tiger', 'R', 0.35, 92, 'Hổ nhảy sang cành cao', 0.1); wait(d, (s) => s.lv[m.lv[0]], 'CỔNG RỪNG', 1); go(d, 'bear', k, 745, 'Gấu lên bờ'); go(d, 'tiger', k, 715, 'Hổ ra mép cành'); K.hop(d, 'tiger', 'R', 0.35, (s) => s.riding || s.tiger.grounded, 'Hổ nhảy vào bờ');
  },
  (d, k, m) => {   // Hầm thoát hiểm
    const [a, b] = obs(k, 'tank'); go(d, 'bear', k, 135, 'Gấu bước lên VAN'); turn(d, 'bear', m, m.ob.indexOf(obs(k, 'dial')[0]), 1, 'nước sang ngăn 2'); wait(d, (s) => s.ob[a].lv > 399, 'ngăn 1 cạn', 3); go(d, 'tiger', k, 425, 'Hổ tới bệ khô'); if (ex) X.got(d, 'w4d-n-lo-t');
    turn(d, 'bear', m, m.ob.indexOf(obs(k, 'dial')[0]), 0, 'nước về ngăn 1'); wait(d, (s) => s.ob[b].lv > 399, 'ngăn 2 cạn', 3); lever(d, k, 706, m, 0, 'Hổ mở CỬA HẦM'); wait(d, (s) => s.ob[a].lv > 399, 'hầm cạn hẳn', 3);
  },
  (d, k, m) => {   // Trạm bơm khẩn cấp
    const [a] = obs(k, 'tank'); upTo(d, k, 175, 170, 'Hổ lên tháp BƠM KHẨN'); wait(d, (s) => s.ob[a].lv > 399, 'bơm giữ nước thấp', 3); slamOn(d, k, 766, m, 0, 'Gấu lội bùn sang, XẢ HẲN'); if (ex) { go(d, 'tiger', k, 212, 'Hổ lấy hoa sen'); X.got(d, 'w4d-o-lo-t'); }
  },
  (d, k, m) => {   // Cứu hàng trong lũ
    const [a] = obs(k, 'tank'); go(d, 'bear', k, 160, 'Gấu sau thùng', { stop: (s) => s.bear.x + 62 >= s.xb[m.xb[0]].x - 3 }); wait(d, lowW(a, 1.3), 'nước vừa rút', 9); d.until('R', '', (s) => s.ob[a].ph === 1 && s.ob[a].t < 1, 'Gấu đẩy thùng ra giữa vũng', { max: 6 });
    d.hold('L', '', 0.12); hopTo(d, 'bear', 'R', 0.35, 350, 'Gấu leo lên nóc thùng', 0.12); wait(d, (s) => s.ob[a].ph === 2, 'nước dâng quanh thùng', 3); wait(d, lowW(a, 1.3), 'nước rút', 9); const bx = () => d.s.xb[m.xb[0]].x - 850 * k; go(d, 'bear', k, bx() - 50, 'Gấu xuống sau thùng', { stop: X.low('bear') }); push(d, 'R', m, 0, 672, k, 'Gấu đẩy thùng BỊT LỖ RÒ');
    wait(d, (s) => s.ob[a].lv > 399, 'vũng cạn hẳn', 3); if (ex) { go(d, 'bear', k, 560, 'Gấu cạnh rương'); go(d, 'tiger', k, 540, 'Hổ cạnh rương'); X.got(d, 'w4d-p-chest'); } go(d, 'bear', k, 600, 'Gấu nhường chỗ'); go(d, 'tiger', k, 630, 'Hổ sát thùng', { stop: (s) => s.tiger.x + 40 >= s.xb[m.xb[0]].x - 3 }); hopTo(d, 'tiger', 'R', 0.2, 350, 'Hổ lên thùng', 0.1); go(d, 'tiger', k, 690, 'Hổ giữa thùng'); X.up(d, X.on('tiger', 130), 'Hổ từ thùng lên cành'); wait(d, (s) => s.lv[m.lv[0]], 'CỔNG KHO', 1);
    if (ex) { go(d, 'tiger', k, 725, 'Hổ lấy hoa sen'); X.got(d, 'w4d-p-lo-t'); } go(d, 'tiger', k, 795, 'Hổ xuống đất', { stop: X.low('tiger') }); K.walk(d, 'bear', Z(k, 830), 'Gấu qua thùng');
  },
  (d, k, m) => {   // Cửa đê cuối cùng
    upTo(d, k, 200, 180, 'Hổ lên bục NGĂN LŨ'); go(d, 'bear', k, 530, 'Gấu qua dòng lũ'); hopTo(d, 'bear', 'R', 0.4, 325, 'Gấu lên gò', 0.12); slamOn(d, k, 625, m, 0, 'Gấu ĐÓNG ĐÊ'); if (ex) { go(d, 'tiger', k, 240, 'Hổ lấy hoa sen'); X.got(d, 'w4d-q-lo-t'); } go(d, 'bear', k, 750, 'Gấu GIỮ ĐÊ');
    go(d, 'tiger', k, 540, 'Hổ sát gò', { stop: (s) => X.low('tiger')(s) && s.tiger.x + 20 > Z(k, 535) }); hopTo(d, 'tiger', 'R', 0.35, 325, 'Hổ lên gò', 0.2); go(d, 'tiger', k, 650, 'Hổ dưới tháp'); X.up(d, X.on('tiger', 105), 'Hổ lên tháp GIỮ ĐÊ'); wait(d, (s) => s.ob[obs(k, 'latch')[0]].out, 'cửa đê mở', 1);
  },
  (d, k) => {   // Sau cơn mưa
    if (ex) { go(d, 'bear', k, 235, 'Gấu dưới hoa sen'); if (!d.s.ledger.got['w4d-r-lo-b']) X.bj(d, 'Gấu nhảy lấy hoa sen'); X.got(d, 'w4d-r-lo-b'); upTo(d, k, 385, 265, 'Hổ lên bục gỗ'); X.got(d, 'w4d-r-lo-t'); K.walk(d, 'tiger', Z(k, 545), 'Hổ cạnh rương'); K.walk(d, 'bear', Z(k, 590), 'Gấu cạnh rương'); X.got(d, 'w4d-r-chest'); }
    for (const w of ['tiger', 'bear']) K.walk(d, w, Z(k, 760), 'thong thả đi tiếp ' + w);
  },
]; };

NEW['W4-05'] = (K, X, opt) => { const { wait } = K, { go, hopTo, down, upTo, lever, slamOn, push, upR2, overCrate, turn, obs } = X, ex = opt.extras;
  return [
  (d, k, m) => {   // Bến tiếp tế
    const r = obs(k, 'mover')[0]; go(d, 'tiger', k, 175, 'Hổ ra mép bờ'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded || s.tiger.x + 20 > Z(k, 458), 'Hổ nhảy sang mỏm đá', 0.3); wait(d, X.on('tiger', 300), 'Hổ trên mỏm đá', 2); if (ex) { go(d, 'tiger', k, 460, 'Hổ lấy hoa sen'); X.got(d, 'w4e-j-lo-t'); }
    go(d, 'tiger', k, 470, 'Hổ ra mép đá'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded || s.tiger.x + 20 > Z(k, 765), 'Hổ nhảy lên bục gọi bè', 0.3); wait(d, X.on('tiger', 285), 'Hổ GỌI BÈ HÀNG', 2); wait(d, (s) => s.ob[r].t === 0, 'bè hàng về', 8);
    go(d, 'bear', k, 226, 'Gấu lên bè sau thùng'); wait(d, (s) => s.ob[r].t === 1, 'bè sang bờ kia', 8); push(d, 'R', m, 0, 728, k, 'Gấu DỠ HÀNG'); go(d, 'tiger', k, 850, 'Hổ xuống bến', { stop: X.low('tiger') }); K.walk(d, 'bear', Z(k, 800), 'Gấu qua thùng');
  },
  (d, k, m) => {   // Hai van chân đập
    const [a, b] = obs(k, 'dial'), want = varOf(d.s, X.L.obstacles[a]).ans.split('-').map(Number); go(d, 'bear', k, 330, 'Gấu đọc bảng'); upTo(d, k, 195, 185, 'Hổ lên đọc bảng'); go(d, 'bear', k, 455, 'Gấu bước lên van'); turn(d, 'bear', m, m.ob.indexOf(a), want[0], 'van của Gấu');
    go(d, 'tiger', k, 260, 'Hổ xuống đất', { stop: X.low('tiger') }); upTo(d, k, 615, 185, 'Hổ lên van'); turn(d, 'tiger', m, m.ob.indexOf(b), want[1], 'van của Hổ'); wait(d, (s) => s.ob[obs(k, 'latch')[0]].out, 'hai van khớp', 1); if (ex) { go(d, 'tiger', k, 655, 'Hổ lấy hoa sen'); X.got(d, 'w4e-k-lo-t'); }
  },
  (d, k, m) => {   // Buồng áp suất
    go(d, 'bear', k, 160, 'Gấu sau thùng', { stop: (s) => s.bear.x + 62 >= s.xb[m.xb[0]].x - 3 }); push(d, 'R', m, 0, 335, k, 'Gấu đẩy thùng vào buồng trái'); K.walk(d, 'bear', Z(k, 465), 'Gấu qua thùng'); go(d, 'tiger', k, d.s.xb[m.xb[0]].x - Z(k, 0) - 25, 'Hổ sát thùng', { stop: (s) => s.tiger.x + 40 >= s.xb[m.xb[0]].x - 3 }); hopTo(d, 'tiger', 'R', 0.2, 350, 'Hổ lên thùng', 0.1);
    go(d, 'bear', k, 665, 'Gấu sang buồng phải'); wait(d, (s) => s.ob[obs(k, 'latch')[0]].out, 'hai buồng cân áp', 1); if (ex) { go(d, 'tiger', k, 455, 'Hổ xuống thùng'); X.item(d, 'tiger', k, 455, 'w4e-l-lo-t', 'Hổ nhảy lấy hoa sen'); }
  },
  (d, k, m) => {   // Ống dẫn bí mật
    down(d, 'bear', k, 157, 'Gấu dưới bậc gỗ'); K.bearJump(d, '', K.bearOn(325), 'Gấu lên bậc'); go(d, 'bear', k, 172, 'Gấu ra mép bậc'); hopTo(d, 'bear', 'R', 0.4, 250, 'Gấu lên nóc ống', 0.12);
    go(d, 'bear', k, 465, 'Gấu mở CỬA 1'); go(d, 'tiger', k, 400, 'Hổ qua cửa 1'); if (ex) X.got(d, 'w4e-m-lo-t'); go(d, 'bear', k, 285, 'Gấu mở CỬA 2'); go(d, 'tiger', k, 530, 'Hổ qua cửa 2'); go(d, 'bear', k, 625, 'Gấu mở CỬA 3'); lever(d, k, 656, m, 0, 'Hổ gạt MỞ ĐẬP');
    go(d, 'tiger', k, 730, 'Hổ ra khỏi ống'); go(d, 'bear', k, 770, 'Gấu xuống đất', { stop: X.low('bear') }); if (ex) { go(d, 'bear', k, 760, 'Gấu cạnh rương'); X.got(d, 'w4e-m-chest'); }
  },
  (d, k, m) => {   // Vượt hồ chứa
    const r = obs(k, 'mover')[0], t = obs(k, 'tank')[0], cross = (who) => { wait(d, (s) => s.ob[r].t === 0 && s.ob[r].wait > 1.2, 'bè nhỏ cập bến', 14); go(d, who, k, 225, who + ' lên bè nhỏ'); wait(d, (s) => s.ob[r].t === 1, 'bè tới đảo', 8); go(d, who, k, 475, who + ' lên đảo'); };
    go(d, 'bear', k, 100, 'Gấu chờ'); cross('tiger'); cross('bear'); go(d, 'tiger', k, 485, 'Hổ BƠM'); wait(d, (s) => s.ob[t].out, 'phao nổi', 4); go(d, 'bear', k, 825, 'Gấu qua phao, tới BƠM'); go(d, 'tiger', k, 670, 'Hổ ra phao'); if (ex) X.item(d, 'tiger', k, 670, 'w4e-n-lo-t', 'Hổ nhảy lấy hoa sen'); go(d, 'tiger', k, 838, 'Hổ sang bờ');
  },
  (d, k, m) => {   // Vọng gác trên đập
    go(d, 'bear', k, 175, 'Gấu dưới vọng gác'); go(d, 'tiger', k, 105, 'Hổ lùi lấy đà'); K.hop(d, 'tiger', 'R', 0.24, (s) => s.riding || s.tiger.grounded, 'Hổ lên đầu Gấu', 0.05); assert.ok(d.s.riding, 'Hổ chưa ngồi lên đầu Gấu'); X.up(d, X.on('tiger', 125), 'Hổ lên vọng gác'); go(d, 'tiger', k, 175, 'Hổ ĐỌC MÃ');
    K.code(d, 'bear', m.pz[0], 'Vọng gác'); wait(d, (s) => s.pz[m.pz[0]].ok, 'cổng đập mở', 1); if (ex) { go(d, 'tiger', k, 215, 'Hổ lấy hoa sen'); X.got(d, 'w4e-o-lo-t'); }
  },
  (d, k, m) => {   // Trạm giữa dòng
    const r = obs(k, 'mover')[0], board = (who, x) => { wait(d, (s) => s.ob[r].t === 0 && s.ob[r].wait > 1.4, 'bè cập bến', 18); go(d, who, k, x, who + ' lên bè'); };
    const at = (s) => s.ob[r].x - 850 * k; go(d, 'bear', k, 130, 'Gấu ra bến'); board('bear', 270); wait(d, (s) => s.bear.x + 31 > Z(k, 412), 'bè trôi dưới trạm', 8); K.bearJump(d, '', (s) => s.bear.grounded, 'Gấu nhảy khỏi bè lên trạm'); assert.ok(X.on('bear', 325)(d.s), 'Gấu chưa lên trạm'); slamOn(d, k, 485, m, 0, 'Gấu dậm sàn dưới');
    go(d, 'tiger', k, 145, 'Hổ ra bến'); board('tiger', 270); wait(d, (s) => s.tiger.x + 20 > Z(k, 415), 'bè trôi dưới trạm', 8); hopTo(d, 'tiger', 'R', 0.05, 325, 'Hổ nhảy khỏi bè lên trạm'); go(d, 'tiger', k, 471, 'Hổ dưới sàn trên'); X.up(d, X.on('tiger', 160), 'Hổ lên sàn trên'); wait(d, (s) => s.lv[m.lv[0]], 'CỬA TRẠM', 1); if (ex) { go(d, 'tiger', k, 515, 'Hổ lấy hoa sen'); X.got(d, 'w4e-p-lo-t'); }
    for (const who of ['bear', 'tiger']) { const p = (s) => s[who].x + (who === 'bear' ? 31 : 20); go(d, who, k, 545, who + ' ra mép trạm'); wait(d, (s) => s.ob[r].goal === 1 && at(s) > 500 && at(s) < 530, 'bè trôi tới mép trạm', 20); go(d, who, k, 620, who + ' bước xuống bè', { stop: (s) => X.low(who)(s) || s[who].grounded && p(s) > Z(k, 585) }); wait(d, (s) => s.ob[r].t === 1, 'bè tới bờ', 8); go(d, who, k, 830, who + ' lên bờ'); }
  },
  (d, k, m) => {   // Khóa liên hoàn
    slamOn(d, k, 150, m, 0, 'Gấu mở KHÓA 1'); upTo(d, k, 316, 190, 'Hổ lên KHÓA 2'); wait(d, (s) => s.lv[m.lv[0]], 'KHÓA 2', 1); if (ex) { go(d, 'tiger', k, 345, 'Hổ lấy hoa sen'); X.got(d, 'w4e-q-lo-t'); } slamOn(d, k, 487, m, 1, 'Gấu mở KHÓA 3'); go(d, 'bear', k, 690, 'Gấu dưới KHÓA 4'); go(d, 'tiger', k, 620, 'Hổ lùi lấy đà', { stop: (s) => X.low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(k, 620)) < 5 });
    K.hop(d, 'tiger', 'R', 0.26, (s) => s.riding || s.tiger.grounded, 'Hổ lên đầu Gấu', 0.05); assert.ok(d.s.riding, 'Hổ chưa ngồi lên đầu Gấu'); X.up(d, X.on('tiger', 105), 'Hổ lên KHÓA 4'); wait(d, (s) => s.lv[m.lv[1]], 'KHÓA 4', 1);
  },
  (d, k, m) => {   // Chia dòng nước lũ
    go(d, 'tiger', k, 100, 'Hổ ra mép dòng'); K.tigerJump(d, 'R', (s) => s.tiger.grounded || s.tiger.x + 20 > Z(k, 190), 'Hổ lên đá 1'); wait(d, X.on('tiger', 290), 'Hổ trên đá 1', 2); go(d, 'bear', k, 300, 'Gấu qua luồng 1');
    for (const [x, b, n] of [[410, 520, 2], [630, 757, 3]]) { go(d, 'tiger', k, x - 185, 'Hổ ra mép đá'); K.tigerDJ(d, 'R', (s) => s.tiger.grounded || s.tiger.x + 20 > Z(k, x), 'Hổ sang đá ' + n, 0.25); wait(d, X.on('tiger', 290), 'Hổ trên đá ' + n, 2); go(d, 'bear', k, b, 'Gấu qua luồng ' + n); }
    slamOn(d, k, 757, m, 0, 'Gấu chặn hẳn dòng lũ'); if (ex) { go(d, 'bear', k, 700, 'Gấu quay lại'); X.item(d, 'bear', k, 300, 'w4e-r-lo-b', 'Gấu lấy hoa sen'); go(d, 'tiger', k, 500, 'Hổ dưới hoa sen', { stop: (s) => X.low('tiger')(s) && Math.abs(s.tiger.x + 20 - Z(k, 500)) < 4 }); X.up(d, (s) => s.tiger.grounded, 'Hổ nhảy lấy hoa sen'); X.got(d, 'w4e-r-lo-t'); }
  },
  (d, k, m) => {   // Trái tim con đập
    const [a, b] = obs(k, 'dial'), t = obs(k, 'tank')[0]; upTo(d, k, 235, 185, 'Hổ lên ngã ống trên'); turn(d, 'tiger', m, m.ob.indexOf(a), 1, 'ngã ống trên'); go(d, 'bear', k, 325, 'Gấu bước lên ngã ống dưới'); turn(d, 'bear', m, m.ob.indexOf(b), 1, 'ngã ống dưới'); wait(d, (s) => s.ob[obs(k, 'beam')[0]].ok, 'bánh xe quay', 1);
    go(d, 'tiger', k, 600, 'Hổ xuống phao'); go(d, 'bear', k, 472, 'Gấu BƠM'); wait(d, (s) => s.ob[t].out, 'phao lên cao', 5); X.up(d, X.on('tiger', 60), 'Hổ lên đỉnh đập'); lever(d, k, 571, m, 0, 'Hổ gạt TIM ĐẬP'); if (ex) { go(d, 'tiger', k, 605, 'Hổ lấy hoa sen'); X.got(d, 'w4e-s-lo-t'); } go(d, 'tiger', k, 650, 'Hổ giữ CHỐT');
    go(d, 'bear', k, 420, 'Gấu rời bơm'); wait(d, (s) => s.ob[t].lv > 459, 'phao về đáy', 5); K.walk(d, 'bear', Z(k, 760), 'Gấu qua giếng, giữ CHỐT'); wait(d, (s) => s.ob[obs(k, 'latch')[0]].out, 'con đập thức giấc', 1);
  },
  (d, k) => {   // Đêm hội hoa đăng
    if (ex) { go(d, 'bear', k, 345, 'Gấu lấy hoa sen'); if (!d.s.ledger.got['w4e-t-lo-b']) X.bj(d, 'Gấu nhảy lấy hoa sen'); X.got(d, 'w4e-t-lo-b'); upTo(d, k, 515, 285, 'Hổ lên cành đèn'); X.got(d, 'w4e-t-lo-t'); go(d, 'bear', k, 705, 'Gấu cạnh rương'); go(d, 'tiger', k, 735, 'Hổ cạnh rương'); X.got(d, 'w4e-t-chest'); }
  },
]; };

function solver(id) {
  const L = LEVELS.find((l) => l.id === id), tpl = TPL[id];
  return (opt = {}) => {
    const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, tigerOn, station, hop, enterPad } = K;
    const stops = [...L.cp.map((x, i) => ({ x, kind: 'cp', i })), ...(L.pass || []).map((x, i) => ({ x, kind: 'pass', i }))].sort((a, b) => a.x - b.x);
    const end = (d, k) => station(d, k, stops[k].kind, stops[k].i);
    const bearHop = (d, what) => { d.hold('', '', 0.01, true); wait(d, (s) => s.bear.grounded, what, 2); };
    const tigerHop = (d, what) => tigerJump(d, '', (s) => s.tiger.grounded, what);
    // Hổ trèo lên đầu Gấu (Gấu đứng yên): tới đúng tâm Gấu rồi nhảy thẳng
    const mount = (d) => {
      walk(d, 'tiger', d.s.bear.x + BW / 2, 'Hổ tới chỗ Gấu', { hopOn: false, tol: 3 });
      tigerJump(d, '', (s) => s.riding, 'Hổ ngồi lên đầu Gấu');
    };
    // đứng lên nút xoay k (bệ ở độ cao y) rồi nhảy tại chỗ tới đúng nấc
    const dialTo = (d, who, i, want, what) => {
      d.hold('', '', 0.05);
      for (let n = 0; n < 4 && d.s.ob[i].v !== want; n++) {
        d.hold('', '', 0.01, who === 'bear', who === 'tiger');
        wait(d, (s) => s[who].grounded, `${what}: đáp lại nút xoay`, 2);
        d.hold('', '', 0.02);
      }
      assert.equal(d.s.ob[i].v, want, `${what}: nút xoay ${i} không tới nấc ${want}`);
    };
    const dialAt = (d, who, i, want, what) => {
      if (d.s.ob[i].v === want) return;
      const c = varOf(d.s, L.obstacles[i]);
      if (who === 'tiger' && (c.y ?? 400) < 265) {   // bục cao quá nhảy thường: đứng ngay dưới rồi nhảy kép
        walk(d, 'tiger', c.x + c.w / 2, what + ' (dưới bục)', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 && Math.abs(s.tiger.x + TW / 2 - c.x - c.w / 2) < 3 });
        tigerDJ(d, '', tigerOn(c.y), what + ': nhảy kép lên bục', 0.3);
      } else enterPad(d, who, { x: c.x, w: c.w, y: c.y }, what);
      dialTo(d, who, i, want, what);
    };
    const T = {
      mud(d, k) {
        const lv = leverIn(L, k), lvX = L.levers[lv].x + 16, tl = lotusOf(L, k, 'tiger');
        walk(d, 'bear', Z(k, 60), 'Gấu tới mép bùn', { hopOn: false });
        mount(d);
        walk(d, 'bear', Z(k, 450), 'Gấu cõng Hổ lội bùn tới dưới cành cao', { hopOn: false });
        tigerDJ(d, '', tigerOn(110), 'Hổ nhảy kép từ đầu Gấu lên cành cao', 0.3);
        if (opt.extras) walk(d, 'tiger', tl.x, 'Hổ lấy hoa sen trên cành', { hopOn: false, stop: got(tl.id) });
        walk(d, 'tiger', lvX, 'Hổ gạt CỔNG ĐẦM', { hopOn: false, stop: (s) => s.lv[lv] });
        wait(d, (s) => s.lv[lv], 'cổng đầm mở', 1);
        walk(d, 'tiger', Z(k, 815), 'Hổ ra cuối cành', { hopOn: false, stop: (s) => s.tiger.x > Z(k, 800) });
        wait(d, (s) => s.tiger.grounded, 'Hổ đáp sau bờ đá', 2);
        walk(d, 'bear', Z(k, 815), 'Gấu lội hết bùn, nhảy lên bờ đá', { hopOn: true, max: 15 });
        end(d, k);
      },
      bridge(d, k) {
        const lv = leverIn(L, k), pb = padIn(L, k, 'NÚT CẦU');
        walk(d, 'bear', Z(k, 125), 'Gấu đứng NÚT CẦU', { hopOn: false });
        wait(d, (s) => s.pad[pb], 'cầu gỗ nổi', 0.5);
        if (opt.extras) { walk(d, 'tiger', Z(k, 490), 'Hổ giữa cầu', { hopOn: false }); tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'tiger', Z(k, 861), 'Hổ qua cầu gạt CHỐT CẦU', { hopOn: false, stop: (s) => s.lv[lv] });
        wait(d, (s) => s.lv[lv], 'chốt cầu', 1);
        walk(d, 'bear', Z(k, 875), 'Gấu qua cầu', { hopOn: false });
        if (opt.extras) { bearHop(d, 'Gấu nhảy lấy hoa sen'); assert.ok(got(lotusOf(L, k, 'bear').id)(d.s)); }
        end(d, k);
      },
      cargo(d, k) {
        const b = boxIn(L, k), lv = leverIn(L, k);
        walk(d, 'bear', Z(k, 170), 'Gấu tới sau thùng', { hopOn: false });
        d.until('R', '', (s) => s.xb[b].x >= Z(k, 589), 'Gấu đẩy thùng qua bùn vào ĐẶT THÙNG', { max: 12 });
        walk(d, 'tiger', Z(k, 765), 'Hổ tới dưới bục cao', { hopOn: true, max: 15 });
        tigerDJ(d, '', (s) => s.lv[lv] && s.tiger.grounded, 'Hổ nhảy kép lên bục gạt CỔNG ĐẦM', 0.3);
        if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'bear', Z(k, 780), 'Gấu trèo qua thùng và bờ đá', { hopOn: true });
        end(d, k);
      },
      cargoOpt(d, k) {
        const b = boxIn(L, k), ch = itemIn(L, k, 'chest');
        if (opt.extras) {
          walk(d, 'bear', Z(k, 120), 'Gấu tới sau thùng', { hopOn: false });
          d.until('R', '', (s) => s.xb[b].x >= Z(k, 459), 'Gấu đẩy thùng vào ĐẶT THÙNG', { max: 12 });
          walk(d, 'tiger', Z(k, 590), 'Hổ dưới bậc gỗ', { hopOn: true, max: 15 });
          tigerJump(d, '', tigerOn(330), 'Hổ lên bậc gỗ');
          tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1);
          hop(d, 'tiger', 'R', 0.3, tigerOn(270), 'Hổ lên sàn hốc');
          walk(d, 'tiger', Z(k, 770), 'Hổ vào hốc kho báu', { hopOn: false });
          walk(d, 'bear', Z(k, 590), 'Gấu dưới bậc gỗ', { hopOn: true });
          bearJump(d, '', bearOn(330), 'Gấu lên bậc gỗ');
          hop(d, 'bear', 'R', 0.35, bearOn(270), 'Gấu lên sàn hốc');
          walk(d, 'bear', Z(k, 730), 'Gấu cạnh rương', { hopOn: false, stop: got(ch.id) });
          wait(d, got(ch.id), 'cùng mở kho báu', 1);
          walk(d, 'bear', Z(k, 600), 'Gấu ra khỏi hốc', { hopOn: false });
          walk(d, 'bear', Z(k, 545), 'Gấu xuống', { hopOn: false, stop: (s) => s.bear.grounded && K.bf(s) > 399 });
          walk(d, 'tiger', Z(k, 600), 'Hổ ra khỏi hốc', { hopOn: false });
        }
        end(d, k);
      },
      sunken(d, k) {
        const fr = obsIn(L, k, 'fragile'), pat = varOf(d.s, L.obstacles[fr[0]]).ans, map = !L.obstacles[fr[0]].probe;
        if (map) {
          walk(d, 'tiger', Z(k, 85), 'Hổ dưới chòi', { hopOn: false });
          tigerDJ(d, '', tigerOn(170), 'Hổ lên chòi đọc bản đồ', 0.3);
          if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        }
        const xs = [180, 345, 510, 675], pil = [300, 465, 630], on = (y) => (s) => s.bear.grounded && Math.abs(K.bf(s) - y) < 2;
        walk(d, 'bear', Z(k, 155), 'Gấu lên bậc', { hopOn: true });
        for (let j = 0; j < 4; j++) {
          const up = pat[j] === 'T';
          if (up) hop(d, 'bear', 'R', 0.25, on(290), `Gấu lên tầng trên đoạn ${j + 1}`);
          else walk(d, 'bear', Z(k, xs[j] + 60), `Gấu xuống tầng dưới đoạn ${j + 1}`, { hopOn: false });
          walk(d, 'bear', Z(k, j < 3 ? pil[j] + 22 : 840), j < 3 ? `Gấu sang gốc cây ${j + 1}` : 'Gấu lên bờ', { hopOn: !up });
        }
        if (map) walk(d, 'tiger', Z(k, 160), 'Hổ xuống chòi', { hopOn: true });
        walk(d, 'tiger', Z(k, 840), 'Hổ qua hồ (ván chịu được Hổ)', { hopOn: true });
        end(d, k);
      },
      valve(d, k) {
        const [a, b, c] = obsIn(L, k, 'dial'), lt = obsIn(L, k, 'latch')[0], pat = varOf(d.s, L.obstacles[lt]).ans;
        dialAt(d, 'bear', a, pat[0] === 'M' ? 1 : 0, 'van A');
        dialAt(d, 'bear', b, pat[1] === 'M' ? 1 : 0, 'van B');
        dialAt(d, 'tiger', c, pat[2] === 'M' ? 1 : 0, 'van C');
        wait(d, (s) => s.ob[lt].out, 'đúng bảng van: cửa cống mở', 1);
        if (opt.extras) {
          const tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear');
          walk(d, 'tiger', tl.x, 'Hổ dưới hoa sen', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 && Math.abs(s.tiger.x + TW / 2 - tl.x) < 3 });
          tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy hoa sen', 0.3); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
          walk(d, 'bear', bl.x, 'Gấu dưới hoa sen', { hopOn: false, stop: (s) => s.bear.grounded && K.bf(s) > 399 && Math.abs(s.bear.x + BW / 2 - bl.x) < 3 });
          bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1);
        }
        end(d, k);
      },
      flow(d, k) {
        const [d1, d2] = obsIn(L, k, 'dial'), bm = obsIn(L, k, 'beam')[0], ans = varOf(d.s, L.obstacles[bm]).ans, j = FLOW_ANS.indexOf(ans);
        const w1 = j >= 2 ? 1 : 0, w2 = j % 2;
        dialAt(d, 'bear', d1, w1, 'ngã ống dưới');
        walk(d, 'tiger', Z(k, 565), 'Hổ dưới bục', { hopOn: false });
        if (d.s.ob[d2].v !== w2) { tigerDJ(d, '', tigerOn(200), 'Hổ nhảy kép lên ngã ống trên', 0.3); dialTo(d, 'tiger', d2, w2, 'ngã ống trên'); }
        wait(d, (s) => s.ob[bm].ok, `nước tới bánh xe (${ans})`, 1);
        if (opt.extras) {
          const tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear');
          if (!(d.s.tiger.grounded && K.tf(d.s) < 201)) tigerDJ(d, '', tigerOn(200), 'Hổ lên bục', 0.3);
          tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
          walk(d, 'bear', bl.x, 'Gấu dưới hoa sen', { hopOn: false, stop: (s) => s.bear.grounded && K.bf(s) > 399 && Math.abs(s.bear.x + BW / 2 - bl.x) < 3 });
          bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1);
        }
        end(d, k);
      },
      raft(d, k) {
        const r = obsIn(L, k, 'mover')[0], lv = leverIn(L, k), drift = L.obstacles[r].mode === 'auto';
        walk(d, 'bear', Z(k, 60), 'Gấu tới bến', { hopOn: false });
        mount(d);
        if (drift) wait(d, (s) => s.ob[r].t === 0 && s.ob[r].wait > 0.8, 'bè trôi về bến gần, đang đỗ', 15);
        walk(d, 'bear', Z(k, 205), 'Gấu cõng Hổ bước lên bè', { hopOn: false });
        wait(d, (s) => s.ob[r].t === 1, 'bè sang bờ xa', 12);
        walk(d, 'bear', Z(k, 785), 'Gấu lên bờ xa', { hopOn: false });
        tigerJump(d, '', tigerOn(180), 'Hổ nhảy từ đầu Gấu lên bục CHỐT BẾN');
        walk(d, 'tiger', Z(k, 756), 'Hổ gạt CHỐT BẾN', { hopOn: false, stop: (s) => s.lv[lv] });
        if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); assert.ok(got(lotusOf(L, k, 'bear').id)(d.s), 'hoa sen 🐻 trên đường bè'); }
        end(d, k);
      },
      raftCargo(d, k) {
        const r = obsIn(L, k, 'mover')[0], lv = leverIn(L, k), b = boxIn(L, k);
        walk(d, 'tiger', Z(k, 178), 'Hổ đứng trên thùng sát mép hồ', { hopOn: true, stop: (s) => s.tiger.grounded && K.tf(s) < 351 && s.tiger.x + TW / 2 > Z(k, 172) });
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.4); d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.1); d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép + Dash qua hồ', { max: 3 });
        assert.ok(d.s.tiger.x > Z(k, 640), 'Hổ chưa qua hồ');
        walk(d, 'tiger', Z(k, 696), 'Hổ gạt NHỔ NEO', { hopOn: false, stop: (s) => s.lv[lv] });
        walk(d, 'tiger', Z(k, 870), 'Hổ trèo qua bờ cao', { hopOn: true });
        walk(d, 'bear', Z(k, 120), 'Gấu sau thùng', { hopOn: false });
        d.until('R', '', (s) => s.xb[b].x >= Z(k, 275), 'Gấu đẩy thùng lên bè', { max: 6 });
        wait(d, (s) => s.ob[r].t === 1, 'bè chở Gấu + thùng sang bờ xa', 12);
        d.until('R', '', (s) => s.xb[b].x >= Z(k, 749), 'Gấu đẩy thùng lên bờ, sát vách', { max: 8 });
        walk(d, 'bear', Z(k, 860), 'Gấu trèo thùng lên bờ cao', { hopOn: true });
        if (opt.extras) for (const who of ['bear', 'tiger']) assert.ok(got(lotusOf(L, k, who).id)(d.s), 'hoa sen ' + who);
        end(d, k);
      },
      lift(d, k) {
        const tk = obsIn(L, k, 'tank')[0];
        walk(d, 'tiger', Z(k, 360), 'Hổ xuống phao trong giếng', { hopOn: false });
        walk(d, 'bear', Z(k, 220), 'Gấu đứng BƠM NƯỚC', { hopOn: false });
        wait(d, (s) => s.ob[tk].out, 'nước dâng, phao đưa Hổ lên', 8);
        if (opt.extras) { tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'tiger', Z(k, 480), 'Hổ lên bờ cao', { hopOn: false });
        walk(d, 'bear', Z(k, 260), 'Gấu rời BƠM NƯỚC (nước rút)', { hopOn: false });
        wait(d, (s) => s.ob[tk].lv > 459, 'phao về đáy giếng', 8);
        walk(d, 'bear', Z(k, 360), 'Gấu bước xuống phao', { hopOn: false });
        walk(d, 'tiger', Z(k, 630), 'Hổ đứng BƠM NƯỚC trên bờ', { hopOn: false });
        wait(d, (s) => s.ob[tk].out, 'nước dâng, phao đưa Gấu lên', 8);
        walk(d, 'bear', Z(k, 560), 'Gấu lên bờ cao', { hopOn: false });
        end(d, k);
      },
      tide(d, k) {
        const w = obsIn(L, k, 'wind')[0], lv = leverIn(L, k), hold = !!L.obstacles[w].on;
        const rock = (x) => ({ x: Z(k, x), w: 50, y: 320 });
        walk(d, 'tiger', Z(k, 110), 'Hổ ở bờ, trước dòng xiết', { hopOn: false });
        hop(d, 'tiger', 'R', 0.7, tigerOn(320), 'Hổ nhảy lên tảng đá 1');
        enterPad(d, 'tiger', rock(430), 'Hổ nhảy lên tảng đá 2');
        if (hold) wait(d, (s) => !s.ob[w].on, 'Hổ CHẶN DÒNG', 1);
        walk(d, 'bear', Z(k, 760), 'Gấu lội qua dòng nước', { hopOn: false, max: 25 });
        enterPad(d, 'tiger', rock(590), 'Hổ nhảy lên tảng đá 3');
        enterPad(d, 'tiger', { x: Z(k, 730), w: 80, y: 190 }, 'Hổ nhảy lên bục cần gạt bờ xa');
        walk(d, 'tiger', Z(k, 766), 'Hổ gạt cần', { hopOn: false, stop: (s) => s.lv[lv] });
        if (opt.extras) for (const who of ['bear', 'tiger']) assert.ok(got(lotusOf(L, k, who).id)(d.s), 'hoa sen ' + who);
        end(d, k);
      },
      rising(d, k) {
        const tk = obsIn(L, k, 'tank')[0], lv = leverIn(L, k), tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear');
        walk(d, 'bear', Z(k, 120), 'Gấu đứng VAN XẢ bờ gần', { hopOn: false });
        wait(d, (s) => s.ob[tk].lv > 399.5, 'nước rút hết', 4);
        if (opt.extras) {
          walk(d, 'tiger', Z(k, 545), 'Hổ trước gò cao', { hopOn: true });
          hop(d, 'tiger', 'R', 0.2, tigerOn(330), 'Hổ lên gò'); walk(d, 'tiger', tl.x, 'Hổ dưới hoa sen', { hopOn: false });
          tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
        }
        walk(d, 'tiger', Z(k, 802), 'Hổ qua đầm tới VAN XẢ bờ xa', { hopOn: true });
        walk(d, 'bear', bl.x, 'Gấu qua đầm', { hopOn: true, stop: opt.extras ? null : (s) => s.bear.x > Z(k, 700) });
        if (opt.extras && !got(bl.id)(d.s)) { bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1); }
        walk(d, 'bear', Z(k, 790), 'Gấu tới VAN XẢ bờ xa', { hopOn: true });
        walk(d, 'tiger', Z(k, 735), 'Hổ dưới bục CỬA ĐÊ', { hopOn: false });
        tigerDJ(d, '', (s) => s.lv[lv] && s.tiger.grounded, 'Hổ nhảy kép lên bục gạt CỬA ĐÊ', 0.3);
        end(d, k);
      },
      sluice(d, k) {
        const [inl, link] = obsIn(L, k, 'dial'), [t1, t2] = obsIn(L, k, 'tank'), lt = obsIn(L, k, 'latch')[0];
        const want = varOf(d.s, L.obstacles[link]).ok;
        walk(d, 'tiger', Z(k, 75), 'Hổ dưới VAN VÀO', { hopOn: false });
        tigerDJ(d, '', tigerOn(190), 'Hổ nhảy lên VAN VÀO', 0.3);
        dialTo(d, 'tiger', inl, 0, 'đóng VAN VÀO');
        walk(d, 'bear', Z(k, 120), 'Gấu đứng XẢ BUỒNG 1', { hopOn: false });
        wait(d, (s) => s.ob[t1].lv > 459.5, 'buồng 1 cạn', 4);
        walk(d, 'tiger', Z(k, 465), 'Hổ qua buồng 1 sang đảo giữa', { hopOn: true });
        if (opt.extras) { tigerDJ(d, '', tigerOn(200), 'Hổ lên bục SƠ ĐỒ CỐNG', 0.3); tigerHop(d, 'Hổ nhảy lấy hoa sen'); wait(d, got(lotusOf(L, k, 'tiger').id), 'hoa sen 🐯', 0.1); }
        walk(d, 'bear', Z(k, 385), 'Gấu xuống buồng 1 cạn, trèo lên đảo, bước lên LIÊN KẾT', { hopOn: true });
        dialTo(d, 'bear', link, want, 'xoay LIÊN KẾT theo sơ đồ');
        walk(d, 'bear', Z(k, 480), 'Gấu ra mép đảo', { hopOn: false });
        walk(d, 'tiger', Z(k, 505), 'Hổ ra mép đảo', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 && s.tiger.x > Z(k, 480) });
        tigerJump(d, 'R', (s) => s.tiger.grounded && s.tiger.x > Z(k, 700), 'Hổ nhảy qua buồng 2');
        walk(d, 'tiger', Z(k, 725), 'Hổ đứng NẠP BUỒNG 2', { hopOn: false });
        wait(d, (s) => s.ob[t2].out, 'buồng 2 đầy, phao nổi ngang mặt đất', 6);
        walk(d, 'bear', Z(k, 780), 'Gấu đi trên phao tới CHỐT 🐻', { hopOn: false });
        walk(d, 'tiger', Z(k, 790), 'Hổ dưới CHỐT 🐯', { hopOn: false });
        tigerDJ(d, '', (s) => s.tiger.grounded && K.tf(s) < 251, 'Hổ nhảy lên CHỐT 🐯', 0.3);
        wait(d, (s) => s.ob[lt].out, 'hai chốt: cửa cống mở', 1);
        end(d, k);
      },
      mini(d, k) {
        if (opt.extras) {
          const tl = lotusOf(L, k, 'tiger'), bl = lotusOf(L, k, 'bear'), ch = itemIn(L, k, 'chest');
          walk(d, 'tiger', tl.x, 'Hổ dưới hoa sen', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy hoa sen'); wait(d, got(tl.id), 'hoa sen 🐯', 0.1);
          walk(d, 'tiger', tl.x + 120, 'Hổ tránh chỗ Gấu nhảy', { hopOn: false });
          walk(d, 'bear', bl.x, 'Gấu dưới hoa sen', { hopOn: false }); bearHop(d, 'Gấu nhảy lấy hoa sen'); wait(d, got(bl.id), 'hoa sen 🐻', 0.1);
          if (ch) {
            walk(d, 'tiger', Z(k, 660), 'Hổ trước bè gỗ', { hopOn: false }); hop(d, 'tiger', 'R', 0.35, tigerOn(330), 'Hổ lên bè gỗ', 0.1); walk(d, 'tiger', Z(k, 790), 'Hổ cạnh rương', { hopOn: false });
            walk(d, 'bear', Z(k, 650), 'Gấu trước bè gỗ cao', { hopOn: false }); bearJump(d, 'R', bearOn(330), 'Gấu lên bè gỗ'); walk(d, 'bear', Z(k, 745), 'Gấu cạnh rương', { hopOn: false, stop: got(ch.id) });
            wait(d, got(ch.id), 'mở rương chung', 1);
          }
        }
        if (opt.mini) opt.mini(d);
        end(d, k);
      },
      camp(d, k) { K.goal(d, Z(k, 820)); },
    };
    const X = ext4(K, id), fresh = NEW[id] ? NEW[id](K, X, opt) : [], k0 = tpl.indexOf('new');
    return { zones: tpl.map((t, k) => (d) => { if (t !== 'new') return T[t](d, k); fresh[k - k0](d, k, X.at(k)); end(d, k); }), kit: K };
  };
}

module.exports = { Z, TPL, obsIn, padIn, leverIn, boxIn, varOf, w4_01: solver('W4-01'), w4_02: solver('W4-02'), w4_03: solver('W4-03'), w4_04: solver('W4-04'), w4_05: solver('W4-05') };
