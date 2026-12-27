'use strict';
// Lời giải World 3 (W3-01 … W3-05) bằng input thật (tick 1/120 s), cùng kiểu với tests/helpers/w2-solutions.js:
// mỗi màn là một mảng hàm khu zones[k](d) chạy khu k từ lúc vừa vào khu; mỗi lúc chỉ một nhân vật nhận phím (chạy được cả Driver coop và Driver { solo: true }).
// opt.extras: nhặt cả bông tuyết đường phụ / rương chung; opt.mini(d): chơi mini game ở khu có biển vào (trước khi qua trạm cuối khu đó).
const { Z, kit, ext: ext2 } = require('./w2-solutions');

const got = (id) => (s) => !!s.ledger.got[id];
const LEVELS = require('../../public/levels.js');
// Replayability: cấu hình obstacle / biển CỦA LƯỢT (theo snapshot.pv), cùng cách ghép như engine — lời giải không viết cứng đáp án.
const varOf = (s, o) => { const v = o && o.vary ? (s.pv || {})[o.vkey || o.id] || 0 : 0; return v ? { ...o, ...o.vary[v - 1] } : o; };
const obOf = (s, i) => varOf(s, LEVELS[s.index].obstacles[i]);
// Mẫu ô băng của lượt ('DTD'…: tầng chắc từng đoạn), đọc từ ô đầu tiên của khu (ô dưới đoạn 1 ở chỉ số i0).
const patOf = (s, i0) => obOf(s, i0).ans;
// Đang đứng trên đá xoay k: nhảy tại chỗ (đáp lại = xoay thêm một nấc) tới khi đúng nấc `want`. Chưa đúng sau 4 lần là lỗi.
function dialTo(K, d, who, k, want, what) {
  d.hold('', '', 0.05);   // để cú đáp vừa rồi kịp xoay đá (đá xoay cập nhật sau va chạm)
  for (let n = 0; n < 4 && d.s.ob[k].v !== want; n++) {
    d.hold('', '', 0.01, who === 'bear', who === 'tiger');
    K.wait(d, (s) => s[who].grounded, `${what}: đáp lại đá xoay`, 2);
    d.hold('', '', 0.02);
  }
  if (d.s.ob[k].v !== want) throw new Error(`${what}: đá xoay ${k} không tới nấc ${want} (${d.s.ob[k].v}) · ${who} ${JSON.stringify(d.s[who])}`);
}
// Đáp án gương theo biến thể (ans của tia sáng): nấc từng đá xoay gương theo thứ tự; null = gương đó không ảnh hưởng.
const MIRROR = {
  'w3b-light1': { cao: [1, 1, 0], 'sát đất': [1, 1, 1], 'bên trái': [1, 0, null] },
  'w3b-light23': { 'phải-phải': [1, 1, 1], 'trái-phải': [1, 0, 1], 'phải-trái': [1, 1, 0], 'trái-trái': [1, 0, 0] },
  'w3e-crystal': { phải: [1, 1], trái: [1, 0], 'trên cao': [0, null] },
  'w3e-final': { dưới: [1], trên: [0] },
};
const mirrorWant = (s, i) => { const b = obOf(s, i); return MIRROR[b.vkey][b.ans]; };
// Qua 3 đoạn hồ hai tầng theo mẫu: g = { zone, step (mép trái bậc), xs (mép trái ô), w (rộng ô), pillars (mép trái trụ), pw, bank (x bờ) }.
// Tầng trên: từ đỉnh bậc / trụ nhảy sang (ô trên y 290); tầng dưới: đi xuống. Sang trụ kế: từ tầng trên đi tiếp rơi xuống trụ, từ tầng dưới nhảy lên trụ.
// atSeg(k, up): việc làm thêm khi đứng ở đoạn k (nhặt vật phẩm).
function crossTiles(K, d, who, g, pat, atSeg) {
  const { walk, hop } = K, Zx = (x) => Z(g.zone, x), H = who === 'bear' ? 88 : 48;
  const on = (y) => (s) => s[who].grounded && Math.abs(s[who].y + H - y) < 2;
  walk(d, who, Zx(g.step + 25), `${who} lên bậc`, { hopOn: true });
  for (let k = 0; k < 3; k++) {
    const up = pat[k] === 'T', c = g.xs[k] + g.w / 2;
    if (up) hop(d, who, 'R', 0.25, on(290), `${who} lên tầng trên đoạn ${k + 1}`);
    else walk(d, who, Zx(c), `${who} xuống tầng dưới đoạn ${k + 1}`, { hopOn: false });
    if (atSeg) atSeg(k, up);
    const nx = k < 2 ? g.pillars[k] + g.pw / 2 : g.bank;
    walk(d, who, Zx(nx), k < 2 ? `${who} sang trụ ${k + 1}` : `${who} lên bờ`, { hopOn: !up });
  }
}

// Khu mở rộng: thêm vài động tác hay lặp lại ở World 3.
function ext(K, id) {
  const X = ext2(K, id), { go, low } = X, H = { bear: 88, tiger: 48 }, W = { bear: 62, tiger: 40 };
  const on = (who, y) => (s) => s[who].grounded && Math.abs(s[who].y + H[who] - y) < 2;
  const at = (s, who, k, x) => low(who)(s) && Math.abs(s[who].x + W[who] / 2 - Z(k, x)) < 4;   // đứng trên ĐẤT đúng chỗ (đi dưới bậc / gờ)
  const hopTo = (d, who, dirn, sec, y, what, up) => K.hop(d, who, dirn, sec, on(who, y), what, up);
  const down = (d, who, k, x, what) => go(d, who, k, x, what, { stop: (s) => at(s, who, k, x) });
  // Gấu đẩy khối (hộp cuối của khu) sát vách x, leo lên khối rồi lên gờ y, dậm chỗ `sx`.
  const vault = (d, k, x, m, sx = x + 74, y = 275) => {
    const b = m.xb[0];
    go(d, 'bear', k, x - 260, 'Gấu tới sau khối', { stop: (s) => s.bear.x + 62 >= s.xb[b].x - 4 });
    d.until('R', '', (s) => s.xb[b].x >= Z(k, x - 53), 'Gấu đẩy khối sát vách', { max: 6 });
    go(d, 'bear', k, x - 105, 'Gấu lùi lấy đà'); hopTo(d, 'bear', 'R', 0.35, 350, 'Gấu lên khối', 0.12); hopTo(d, 'bear', 'R', 0.4, y, 'Gấu lên gờ', 0.12);
    go(d, 'bear', k, sx, 'Gấu tới dấu tròn trên gờ'); K.slam(d); K.wait(d, (s) => s.sw[m.sw[0]], 'chốt dậm trên gờ', 0.5);
  };
  // Gấu nhảy lên bậc băng (y 330) rồi lên gờ x (y 255), dậm chỗ `sx`.
  const shelf = (d, k, x, sx) => {
    down(d, 'bear', k, x - 105, 'Gấu dưới bậc băng'); K.bearJump(d, '', K.bearOn(330), 'Gấu lên bậc băng'); go(d, 'bear', k, x - 80, 'Gấu ra mép bậc');
    hopTo(d, 'bear', 'R', 0.55, 255, 'Gấu lên gờ'); go(d, 'bear', k, sx, 'Gấu tới dấu tròn'); K.slam(d);
  };
  // Hổ tới mép (x0), nhảy kép sang x1.
  const over = (d, k, x0, w0, x1, w1) => { go(d, 'tiger', k, x0, w0); K.tigerDJ(d, 'R', (s) => s.tiger.grounded || s.tiger.x + 20 >= Z(k, x1), w1, 0.3); K.wait(d, (s) => s.tiger.grounded, w1, 2); go(d, 'tiger', k, x1, w1); };
  // Hổ qua gờ cao 145 ở x: lên bậc băng rồi lên gờ.
  const climb = (d, k, x) => { down(d, 'tiger', k, x - 105, 'Hổ dưới bậc băng'); K.tigerJump(d, '', K.tigerOn(330), 'Hổ lên bậc băng'); hopTo(d, 'tiger', 'R', 0.5, 255, 'Hổ lên gờ'); };
  // Hổ nhảy kép từ đất tại x thẳng lên gờ / kệ y ở bên phải.
  const upTo = (d, k, x, y, what) => { down(d, 'tiger', k, x, what); X.upR(d, y, what); };
  // Đá xoay gương thứ i của khu về nấc `want` (các khu mở rộng: gương \\). Trên bục: Hổ nhảy kép từ dưới lên; dưới đất: Gấu bước lên.
  const dialUp = (d, k, x, y, m, i, want = 1) => { down(d, 'tiger', k, x, 'Hổ dưới đá xoay'); X.up(d, K.tigerOn(y), 'Hổ lên đá xoay trên bục'); dialTo(K, d, 'tiger', m.ob[i], want, 'gương trên bục'); };
  const dialDown = (d, k, x, m, i, want = 1) => { go(d, 'bear', k, x, 'Gấu bước lên đá xoay'); dialTo(K, d, 'bear', m.ob[i], want, 'gương dưới đất'); };
  const lit = (d, m, i) => K.wait(d, (s) => s.ob[m.ob[i]].ok, 'tia sáng tới pha lê', 0.5);
  // Cần gạt trên bệ cao (tâm x, mặt bệ y): Hổ nhảy kép từ dưới lên. relay: Gấu giữ cửa, Hổ chạy qua gạt chốt.
  const lamp = (d, k, x, y, m, i) => { down(d, 'tiger', k, x, 'Hổ dưới bệ đèn'); X.up(d, K.tigerOn(y), 'Hổ lên bệ đèn'); K.wait(d, (s) => s.lv[m.lv[i]], 'đèn bật', 0.5); };
  const relay = (d, k, x, end, m, i) => { go(d, 'bear', k, x, 'Gấu GIỮ CỬA'); go(d, 'tiger', k, end, 'Hổ qua cửa, gạt CHỐT'); K.wait(d, (s) => s.lv[m.lv[i]], 'cửa chốt mở', 0.5); };
  // Hổ qua gờ 125 có khối tinh thể đứng sát vách x: lên khối, lên gờ rồi xuống bên phải.
  const hurdle = (d, k, x, m) => {
    go(d, 'tiger', k, x - 95, 'Hổ tới sát khối', { stop: (s) => low('tiger')(s) && s.tiger.x + 40 >= s.xb[m.xb[0]].x - 4 });
    hopTo(d, 'tiger', 'R', 0.15, 350, 'Hổ lên khối', 0.12); hopTo(d, 'tiger', 'R', 0.35, 275, 'Hổ lên gờ', 0.12); go(d, 'tiger', k, x + 190, 'Hổ xuống bên phải gờ', { stop: (s) => low('tiger')(s) });
  };
  // Rương chung cx trên gờ x: Gấu lùi về bên trái rương, Hổ leo bậc băng lên cạnh. Không nhặt rương (id rỗng): Hổ chỉ leo qua.
  const chest = (d, k, x, cx, id) => { if (id) go(d, 'bear', k, cx - 5, 'Gấu cạnh rương'); climb(d, k, x); if (id) { go(d, 'tiger', k, cx + 25, 'Hổ cạnh rương'); X.got(d, id); } };
  return { ...X, hopTo, down, vault, shelf, over, climb, upTo, dialUp, dialDown, lit, lamp, relay, hurdle, chest };
}

// ---------------------------------------------------------------- W3-01
function w3_01(opt = {}) {
  const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, tigerOn, station, hop } = K;
  const A = (d) => {
    walk(d, 'bear', 320, 'Gấu lên đỉnh đồi tuyết', { hopOn: false }); d.hold('', '', 0.05);
    if (opt.extras) { d.hold('', '', 0.01, true); wait(d, got('w3a-a-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'bear', 600, 'Gấu trượt xuống dốc băng, dừng trên tuyết', { hopOn: false });
    d.until('R', '', (s) => s.xb[0].x >= 648, 'Gấu đẩy hộp sát gờ', { max: 6 });
    walk(d, 'bear', 600, 'Gấu lùi lấy đà', { hopOn: false });
    bearJump(d, 'R', bearOn(350), 'Gấu lên hộp');
    bearJump(d, 'R', bearOn(290), 'Gấu lên gờ tuyết');
    walk(d, 'bear', 730, 'Gấu đứng trên gờ', { hopOn: false });
    if (opt.extras) {
      walk(d, 'tiger', 280, 'Hổ trên đỉnh đồi tuyết dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.05);
      tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy bông tuyết', 0.3);
      wait(d, got('w3a-a-fl-t'), 'bông tuyết 🐯', 0.1);
    }
    walk(d, 'tiger', 680, 'Hổ tới chân gờ (sau hộp)');
    walk(d, 'tiger', 765, 'Hổ lên gờ, đứng dưới bục cao');
    tigerJump(d, '', (s) => s.lv[0], 'Hổ nhảy lên bục gạt cần: cổng mở');
    wait(d, (s) => s.tiger.grounded, 'Hổ đáp', 2);
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    walk(d, 'bear', Z(1, 210), 'Gấu lên đỉnh dốc tuyết', { hopOn: false }); d.hold('', '', 0.05);
    if (opt.extras) { d.hold('', '', 0.01, true); wait(d, got('w3a-b-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'tiger', Z(1, 540), 'Hổ trượt xuống, dừng trên bãi tuyết trước vực', { hopOn: false, tol: 6 });
    tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép qua vực', 0.3);
    walk(d, 'tiger', Z(1, 834), 'Hổ gạt cần BẮC CẦU', { hopOn: false, stop: (s) => s.lv[1] });
    wait(d, (s) => s.lv[1], 'cầu băng hiện', 1);
    if (opt.extras) { walk(d, 'tiger', Z(1, 680), 'Hổ trên cầu dưới bông tuyết', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3a-b-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, 'bear', Z(1, 760), 'Gấu trượt xuống, qua cầu', { hopOn: false });
    station(d, 1, 'pass', 0);
  };
  const C = (d) => {
    walk(d, 'bear', Z(2, 125), 'Gấu đứng NÚT CẦU', { hopOn: false });
    wait(d, (s) => s.pad[1], 'cầu băng hiện', 0.5);
    if (opt.extras) { walk(d, 'tiger', Z(2, 490), 'Hổ giữa cầu', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3a-c-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, 'tiger', Z(2, 861), 'Hổ qua cầu gạt CHỐT CẦU', { hopOn: false, stop: (s) => s.lv[2] });
    wait(d, (s) => s.lv[2], 'chốt cầu', 1);
    walk(d, 'bear', Z(2, 875), 'Gấu qua cầu', { hopOn: false });
    if (opt.extras) { d.hold('', '', 0.01, true); wait(d, got('w3a-c-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    station(d, 2, 'cp', 1);
  };
  const D = (d) => {
    if (opt.extras) { walk(d, 'tiger', Z(3, 500), 'Hổ trên tấm băng 2', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3a-d-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, 'tiger', Z(3, 816), 'Hổ qua băng mỏng gạt cần CẦU ĐÁ', { hopOn: false, stop: (s) => s.lv[3] });
    wait(d, (s) => s.lv[3], 'cầu đá hiện', 1);
    if (opt.extras) { walk(d, 'bear', Z(3, 390), 'Gấu trên đảo đá', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3a-d-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'bear', Z(3, 860), 'Gấu qua cầu đá', { hopOn: false });
    station(d, 3, 'cp', 2);
  };
  const E = (d) => {
    const ball = 5;
    const trench = () => {   // Gấu xuống rãnh (cầu gỗ chưa phủ) lấy bông tuyết rồi trèo ra, vòng lại sau quả cầu
      walk(d, 'bear', Z(4, 120), 'Gấu tới sau quả cầu', { hopOn: false });
      hop(d, 'bear', 'R', 0.3, bearOn(344), 'Gấu nhảy lên quả cầu', 0.1);
      walk(d, 'bear', Z(4, 290), 'Gấu bước xuống bên kia quả cầu', { hopOn: false });
      walk(d, 'bear', Z(4, 465), 'Gấu xuống rãnh', { hopOn: false });
      wait(d, got('w3a-e-fl-b'), 'bông tuyết 🐻 trong rãnh', 1);
      walk(d, 'bear', Z(4, 330), 'Gấu trèo ra, quay lại', { hopOn: true });
      walk(d, 'bear', Z(4, 260), 'Gấu tới trước quả cầu', { hopOn: false });
      hop(d, 'bear', 'L', 0.3, bearOn(344), 'Gấu nhảy lên quả cầu', 0.1);
      walk(d, 'bear', Z(4, 100), 'Gấu bước xuống sau quả cầu', { hopOn: false });
    };
    const covered = d.s.ob[3].v === 1;   // biến thể: cầu gỗ đã phủ rãnh từ đầu
    if (opt.extras && !covered) trench();
    walk(d, 'tiger', Z(4, 140), 'Hổ tới sau quả cầu', { hopOn: false });
    hop(d, 'tiger', 'R', 0.5, (s) => s.tiger.grounded && s.tiger.x > Z(4, 226), 'Hổ nhảy qua quả cầu', 0.15);
    walk(d, 'tiger', Z(4, 315), 'Hổ tới dưới đá xoay CẦU GỖ', { hopOn: false });
    tigerJump(d, '', tigerOn(300), 'Hổ nhảy lên đá xoay 1');
    if (opt.extras && covered) {
      dialTo(K, d, 'tiger', 3, 0, 'RÃNH HỞ (cho Gấu lấy bông tuyết)');
      walk(d, 'tiger', Z(4, 337), 'Hổ đứng mép phải đá xoay (Gấu nhảy qua quả cầu không chạm Hổ)', { hopOn: false, tol: 2 });
      trench();
    }
    dialTo(K, d, 'tiger', 3, 1, 'CẦU GỖ');   // trạng thái đầu đổi theo lượt: nhảy tại chỗ tới khi nhãn là CẦU GỖ
    wait(d, (s) => s.ob[3].v === 1, 'cầu gỗ phủ rãnh', 0.5);
    walk(d, 'tiger', Z(4, 400), 'Hổ xuống đá', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 });
    walk(d, 'tiger', Z(4, 555), 'Hổ qua cầu gỗ, dưới đá xoay THANH CHẮN', { hopOn: false });
    tigerJump(d, '', tigerOn(300), 'Hổ nhảy lên đá xoay 2');
    dialTo(K, d, 'tiger', 4, 0, 'THANH CHẮN MỞ');
    wait(d, (s) => s.ob[4].v === 0, 'thanh chắn mở', 0.5);
    walk(d, 'bear', Z(4, 120), 'Gấu tới sát quả cầu', { hopOn: false, stop: (s) => s.ob[ball].vx > 0 });
    d.until('R', '', (s) => s.ob[ball].vx > 0, 'Gấu đẩy quả cầu', { max: 2 });
    wait(d, (s) => s.ob[ball].out, 'quả cầu phá vách băng', 4);
    if (opt.extras) { walk(d, 'tiger', Z(4, 660), 'Hổ dưới bông tuyết', { hopOn: false }); tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy bông tuyết', 0.3); wait(d, got('w3a-e-fl-t'), 'bông tuyết 🐯', 0.1); }
    station(d, 4, 'cp', 3);
  };
  const F = (d) => {
    walk(d, 'tiger', Z(5, 135), 'Hổ dưới đài quan sát', { hopOn: false });
    tigerDJ(d, '', tigerOn(170), 'Hổ nhảy kép lên đài quan sát', 0.3);
    const i0 = LEVELS[d.s.index].obstacles.findIndex((o) => o.vkey === 'w3a-map');
    crossTiles(K, d, 'bear', { zone: 5, step: 190, xs: [240, 430, 620], w: 140, pillars: [380, 570], pw: 50, bank: 800 }, patOf(d.s, i0));   // đi theo BẢN ĐỒ của lượt
    walk(d, 'tiger', Z(5, 215), 'Hổ xuống đài', { hopOn: true });
    walk(d, 'tiger', Z(5, 840), 'Hổ qua hồ (băng chịu được Hổ)', { hopOn: true });
    station(d, 5, 'cp', 4);
  };
  const G = (d) => {
    if (opt.extras) {
      walk(d, 'tiger', Z(6, 280), 'Hổ trên gò băng', { hopOn: false, tol: 6 }); d.hold('', '', 0.6); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3a-g-fl-t'), 'bông tuyết 🐯', 0.1);
      walk(d, 'bear', Z(6, 260), 'Gấu trên gò băng', { hopOn: false, tol: 8 }); d.hold('', '', 0.6); d.hold('', '', 0.01, true); wait(d, got('w3a-g-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2);
      walk(d, 'tiger', Z(6, 660), 'Hổ trước gờ', { hopOn: false }); hop(d, 'tiger', 'R', 0.35, tigerOn(330), 'Hổ lên gờ', 0.1); walk(d, 'tiger', Z(6, 790), 'Hổ cạnh rương', { hopOn: false });
      walk(d, 'bear', Z(6, 650), 'Gấu trước gờ tuyết', { hopOn: false }); bearJump(d, 'R', bearOn(330), 'Gấu lên gờ tuyết'); walk(d, 'bear', Z(6, 745), 'Gấu cạnh rương', { hopOn: false });
      wait(d, got('w3a-g-chest'), 'mở rương chung', 1);
    }
    if (opt.mini) opt.mini(d);
    station(d, 6, 'pass', 1);
  };
  // ---- Khu mở rộng (docs/WORLD3-EXPANSION.md) ----
  const X = ext(K, 'W3-01'), { at, fin, up, go, got: pick, slamAt } = X, ex = opt.extras;
  const N8 = (d) => {
    const m = at(7);
    slamAt(d, 7, 705, 'Gấu trượt qua hai dốc tới dấu tròn'); wait(d, (s) => s.sw[m.sw[0]], 'chốt dậm', 0.5);
    if (ex) pick(d, 'w3a-h-fl-b');
    go(d, 'tiger', 7, 505, 'Hổ lên đỉnh dốc hai'); up(d, tigerOn(228), 'Hổ lên bệ cao'); go(d, 'tiger', 7, 486, 'Hổ bật cần'); wait(d, (s) => s.lv[m.lv[0]], 'cổng mở', 0.5);
    if (ex) { go(d, 'tiger', 7, 545, 'Hổ lấy bông tuyết'); pick(d, 'w3a-h-fl-t'); }
    fin(d, 7);
  };
  const N9 = (d) => {
    const m = at(8);
    go(d, 'tiger', 8, 332, 'Hổ chui khe, gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'vách 1 mở', 0.5);
    go(d, 'bear', 8, 450, 'Gấu GIỮ CỬA'); go(d, 'tiger', 8, 759, 'Hổ trượt qua cửa, gạt CHỐT'); wait(d, (s) => s.lv[m.lv[1]], 'cửa chốt mở', 0.5);
    fin(d, 8);
  };
  const N10 = (d) => { X.vault(d, 9, 500, at(9)); fin(d, 9); };
  const N11 = (d) => {
    const m = at(10);
    go(d, 'tiger', 10, 610, 'Hổ qua băng, gạt chốt ở đảo thứ hai'); wait(d, (s) => s.lv[m.lv[0]], 'cổng mở', 0.5);
    go(d, 'bear', 10, 385, 'Gấu chạy tới đảo 1'); go(d, 'bear', 10, 610, 'Gấu chạy tới đảo 2'); fin(d, 10);
  };
  const N12 = (d) => {
    const m = at(11);
    go(d, 'tiger', 11, 165, 'Hổ GIỮ CẦU'); slamAt(d, 11, 500, 'Gấu sang đảo giữa'); wait(d, (s) => s.sw[m.sw[0]], 'cầu 1 chốt', 0.5);
    go(d, 'bear', 11, 487, 'Gấu nhường chỗ'); X.over(d, 11, 510, 'Hổ qua cầu, ra mép đảo', 813, 'Hổ nhảy kép sang bờ phải'); wait(d, (s) => s.lv[m.lv[0]], 'cầu 2 hiện', 0.5);
    fin(d, 11);
  };
  const N13 = (d) => {
    const m = at(12);
    go(d, 'tiger', 12, 246, 'Hổ dưới tầng cao'); up(d, tigerOn(240), 'Hổ lên tầng cao'); wait(d, (s) => s.lv[m.lv[0]], 'bậc hiện', 0.5);
    X.shelf(d, 12, 545, 685); wait(d, (s) => s.sw[m.sw[0]], 'cổng mở', 0.5);
    if (ex) go(d, 'bear', 12, 585, 'Gấu cạnh rương'); X.climb(d, 12, 545); if (ex) { go(d, 'tiger', 12, 640, 'Hổ cạnh rương'); pick(d, 'w3a-m-chest'); }
    fin(d, 12);
  };
  const N14 = (d) => {
    const m = at(13);
    go(d, 'bear', 13, 482, 'Gấu GIỮ CỬA'); go(d, 'tiger', 13, 711, 'Hổ qua cửa'); up(d, tigerOn(245), 'Hổ lên bệ gạt CHỐT'); wait(d, (s) => s.lv[m.lv[0]], 'cửa chốt mở', 0.5);
    fin(d, 13);
  };
  const N15 = (d) => {
    const m = at(14);
    slamAt(d, 14, 207, 'Gấu tới dấu tròn'); wait(d, (s) => s.sw[m.sw[0]], 'cầu hiện', 0.5);
    go(d, 'tiger', 14, 814, 'Hổ qua băng, chui khe, gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'vách mở', 0.5);
    fin(d, 14);
  };
  const N16 = (d) => {
    if (ex) { go(d, 'bear', 15, 355, 'Gấu trên đỉnh'); pick(d, 'w3a-p-fl-b'); go(d, 'tiger', 15, 728, 'Hổ trượt xuống', { stop: (s) => s.ledger.got['w3a-p-fl-t'] }); }
    fin(d, 15);
  };
  const H = (d) => { K.goal(d, Z(16, 820)); };
  return { zones: [A, B, C, D, E, F, G, N8, N9, N10, N11, N12, N13, N14, N15, N16, H], kit: K };
}



// ---------------------------------------------------------------- W3-02
function w3_02(opt = {}) {
  const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, tigerOn, station, slam } = K;
  const on = (who, y) => (s) => s[who].grounded && Math.abs(s[who].y + (who === 'bear' ? 88 : 48) - y) < 2;
  const A = (d) => {
    walk(d, 'bear', 140, 'Gấu trước hốc băng', { hopOn: false }); d.hold('', '', 0.05);
    bearJump(d, 'R', bearOn(330), 'Gấu lên nắp băng');
    walk(d, 'bear', 270, 'Gấu giữa nắp', { hopOn: false });
    if (opt.extras) { d.hold('', '', 0.01, true); wait(d, got('w3b-a-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    slam(d); wait(d, (s) => s.crk[0], 'nắp băng vỡ', 1);
    wait(d, (s) => s.pad[0], 'Gấu đứng NÚT DƯỚI BĂNG', 2);
    if (opt.extras) { walk(d, 'tiger', 600, 'Hổ dưới bông tuyết'); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3b-a-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, 'tiger', 716, 'Hổ gạt CHỐT CỔNG', { stop: (s) => s.lv[0] });
    wait(d, (s) => s.ob[0].out, 'cổng chốt mở', 1);
    walk(d, 'bear', 600, 'Gấu leo ra khỏi hốc, qua cổng');
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    if (opt.extras) { walk(d, 'tiger', Z(1, 120), 'Hổ dưới bông tuyết'); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3b-b-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, 'tiger', Z(1, 300), 'Hổ dưới gờ cao (nhảy qua khối)');
    tigerDJ(d, '', on('tiger', 180), 'Hổ nhảy kép lên gờ', 0.3);
    wait(d, (s) => s.ob[1].h0 === 2, 'Hổ cầm mảnh tinh thể', 1);
    walk(d, 'tiger', Z(1, 665), 'Hổ dưới bệ ổ', { hopOn: false });
    tigerJump(d, '', on('tiger', 345), 'Hổ nhảy lên bệ ổ');
    wait(d, (s) => s.ob[1].ok, 'mảnh vào ổ', 1);
    d.until('R', '', (s) => s.xb[0].x + 25 >= Z(1, 495), 'Gấu đẩy khối tinh thể vào bệ', { max: 8 });
    wait(d, (s) => s.pad[2], 'khối trên bệ', 0.5);
    walk(d, 'bear', Z(1, 420), 'Gấu lùi', { hopOn: false }); d.hold('', '', 0.05);
    bearJump(d, 'R', bearOn(350), 'Gấu lên khối');
    if (opt.extras) { walk(d, 'bear', Z(1, 560), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-b-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    station(d, 1, 'pass', 0);
  };
  const C = (d) => {
    walk(d, 'tiger', Z(2, 170), 'Hổ dưới gờ', { hopOn: false });
    const w = mirrorWant(d.s, 5);   // pha lê của lượt ở đâu → hướng gương cần đặt
    tigerDJ(d, '', on('tiger', 230), 'Hổ nhảy kép lên đá xoay gương trên', 0.3);
    dialTo(K, d, 'tiger', 2, w[0], 'gương 1');
    walk(d, 'bear', Z(2, 385), 'Gấu bước lên đá xoay gương 2', { hopOn: false });
    dialTo(K, d, 'bear', 3, w[1], 'gương 2');
    if (opt.extras) { walk(d, 'bear', Z(2, 470), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-c-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    if (w[2] !== null) { walk(d, 'bear', Z(2, 705), 'Gấu bước lên đá xoay gương 3', { hopOn: false }); dialTo(K, d, 'bear', 4, w[2], 'gương 3'); }
    wait(d, (s) => s.ob[5].ok, 'tia sáng tới pha lê', 0.5);
    if (opt.extras) wait(d, got('w3b-c-fl-t'), 'bông tuyết 🐯 (lấy lúc nhảy kép)', 0.1);
    station(d, 2, 'cp', 1);
  };
  const D = (d) => {
    walk(d, 'tiger', Z(3, 555), 'Hổ qua khe, đứng GỌI THANG');
    K.hop(d, 'tiger', 'R', 0.3, on('tiger', 386), 'Hổ nhảy lên thang băng');
    wait(d, (s) => s.ob[6].t === 1, 'thang lên gờ cao', 6);
    if (opt.extras) { tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3b-d-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, 'tiger', Z(3, 806), 'Hổ gạt CỔNG RA', { hopOn: false, stop: (s) => s.lv[1] });
    d.until('R', '', (s) => s.xb[1].x + 25 >= Z(3, 335), 'Gấu đẩy hộp vào ĐẶT HỘP', { max: 6 });
    wait(d, (s) => s.pad[4], 'tường băng tan', 0.5);
    walk(d, 'bear', Z(3, 230), 'Gấu lùi', { hopOn: false }); d.hold('', '', 0.05);
    bearJump(d, 'R', bearOn(350), 'Gấu lên hộp');
    if (opt.extras) { walk(d, 'bear', Z(3, 400), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-d-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    station(d, 3, 'cp', 2);
  };
  const E = (d) => {
    walk(d, 'tiger', Z(4, 115), 'Hổ dưới gờ trái', { hopOn: false });
    tigerDJ(d, '', on('tiger', 240), 'Hổ nhảy kép lên RUNG BĂNG', 0.3);
    wait(d, (s) => s.ob[9].ph === 3, 'nhũ bậc cắm thành cột', 4);
    if (opt.extras) wait(d, got('w3b-e-fl-t'), 'bông tuyết 🐯 (lấy lúc nhảy kép)', 0.1);
    wait(d, (s) => s.ob[8].ph >= 4 || s.ob[8].ph === 0, 'nhũ nguy hiểm đã rơi', 3);
    walk(d, 'bear', Z(4, 480), 'Gấu tới chân cột băng', { hopOn: false }); d.hold('', '', 0.05);
    bearJump(d, 'R', bearOn(325), 'Gấu lên cột băng');
    bearJump(d, 'R', bearOn(250), 'Gấu lên vách');
    if (opt.extras) { walk(d, 'bear', Z(4, 640), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-e-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'tiger', Z(4, 700), 'Hổ qua cột băng lên vách');
    station(d, 4, 'cp', 3);
  };
  const F = (d) => {
    const sock = (shape) => obOf(d.s, 10).sockets.find((q) => q.shape === shape).x + 25;   // ổ của từng hình theo lượt (toạ độ tuyệt đối)
    walk(d, 'bear', Z(5, 120), 'Gấu nhặt mảnh tròn', { hopOn: false, stop: (s) => s.ob[10].h1 === 1 });
    walk(d, 'tiger', Z(5, 245), 'Hổ dưới gờ', { hopOn: false });
    tigerDJ(d, '', on('tiger', 200), 'Hổ nhảy kép lên gờ lấy mảnh vuông', 0.3);
    wait(d, (s) => s.ob[10].h0 === 2, 'Hổ cầm mảnh vuông', 1);
    if (opt.extras) wait(d, got('w3b-f-fl-t'), 'bông tuyết 🐯 (lấy lúc nhảy kép)', 0.1);
    walk(d, 'tiger', sock('sq'), 'Hổ dưới bệ ổ vuông', { hopOn: false });
    tigerJump(d, '', on('tiger', 345), 'Hổ đặt mảnh vuông'); wait(d, (s) => s.ob[10].h0 >= 10, 'mảnh vuông vào ổ', 0.5);
    if (opt.extras) { walk(d, 'bear', Z(5, 330), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-f-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'bear', sock('cir'), 'Gấu dưới bệ ổ tròn', { hopOn: false, stop: (s) => s.bear.grounded && s.bear.y + 88 > 399 && Math.abs(s.bear.x + 31 - sock('cir')) < 2 });
    if (!(d.s.bear.y + 88 > 399)) walk(d, 'bear', sock('cir'), 'Gấu xuống đất dưới bệ ổ tròn', { hopOn: false });
    d.hold('', '', 0.05);
    bearJump(d, '', bearOn(345), 'Gấu đặt mảnh tròn'); wait(d, (s) => s.ob[10].h1 >= 10, 'mảnh tròn vào ổ', 0.5);
    walk(d, 'tiger', Z(5, 400), 'Hổ nhặt mảnh tam giác', { hopOn: false, stop: (s) => s.ob[10].h2 === 2 });
    walk(d, 'tiger', sock('tri'), 'Hổ dưới bệ ổ tam giác', { hopOn: false });
    tigerJump(d, '', on('tiger', 345), 'Hổ đặt mảnh tam giác');
    wait(d, (s) => s.ob[10].ok, 'ghép đủ tinh thể', 0.5);
    if (opt.extras) {
      walk(d, 'bear', Z(5, 465), 'Gấu tới rương', { hopOn: false });
      walk(d, 'tiger', Z(5, 480), 'Hổ tới rương', { hopOn: false });
      wait(d, got('w3b-f-chest'), 'mở rương chung', 1);
    }
    station(d, 5, 'pass', 1);
  };
  const G = (d) => {
    walk(d, 'tiger', Z(6, 160), 'Hổ dưới gờ 1', { hopOn: false });
    const w = mirrorWant(d.s, 14);
    tigerDJ(d, '', on('tiger', 230), 'Hổ nhảy kép lên đá xoay gương 1', 0.3);
    dialTo(K, d, 'tiger', 11, w[0], 'gương 1');
    if (opt.extras) { walk(d, 'bear', Z(6, 400), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-g-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'bear', Z(6, 355), 'Gấu bước lên đá xoay gương 2', { hopOn: false });
    dialTo(K, d, 'bear', 12, w[1], 'gương 2');
    wait(d, (s) => s.ob[14].ok, 'mạng 1 sáng', 0.5);
    walk(d, 'bear', Z(6, 770), 'Gấu nhường đường, chờ trước cổng', { hopOn: false });
    walk(d, 'tiger', Z(6, 650), 'Hổ dưới gờ 2', { hopOn: false });
    tigerDJ(d, '', on('tiger', 250), 'Hổ nhảy kép lên đá xoay gương 3', 0.3);
    dialTo(K, d, 'tiger', 13, w[2], 'gương 3');
    wait(d, (s) => s.ob[15].ok, 'mạng 2 sáng: cổng chốt mở', 0.5);
    if (opt.extras) wait(d, got('w3b-g-fl-t'), 'bông tuyết 🐯 (lấy lúc nhảy kép)', 0.1);
    station(d, 6, 'cp', 4);
  };
  // ---- Khu mở rộng ----
  const X = ext(K, 'W3-02'), { at, fin, up, go, got: pick, slamAt, dialUp, dialDown, lit } = X, ex = opt.extras;
  const N8 = (d) => {
    const m = at(7);
    dialUp(d, 7, 225, 239, m, 0); if (ex) pick(d, 'w3b-h-fl-t');
    dialDown(d, 7, 495, m, 1); lit(d, m, 2); if (ex) { d.hold('', '', 0.01, true); wait(d, (s) => s.bear.grounded, 'Gấu nhảy lấy bông tuyết', 2); pick(d, 'w3b-h-fl-b'); }
    fin(d, 7);
  };
  const N9 = (d) => {
    const m = at(8);
    go(d, 'tiger', 8, 182, 'Hổ dưới bệ'); up(d, tigerOn(235), 'Hổ lên bệ BẬT TIA'); wait(d, (s) => s.lv[m.lv[0]], 'tia bật', 0.5);
    dialDown(d, 8, 305, m, 0); lit(d, m, 1); slamAt(d, 8, 730, 'Gấu qua cầu sáng'); wait(d, (s) => s.sw[m.sw[0]], 'cổng mở', 0.5);
    fin(d, 8);
  };
  const N10 = (d) => {
    const m = at(9);
    dialUp(d, 9, 210, 236, m, 0); X.vault(d, 9, 510, m, 590); lit(d, m, 1); fin(d, 9);
  };
  const N11 = (d) => {
    const m = at(10);
    go(d, 'bear', 10, 385, 'Gấu GIỮ CỬA dưới kệ'); X.upTo(d, 10, 240, 253, 'Hổ lên kệ băng'); go(d, 'tiger', 10, 606, 'Hổ chạy tới CHỐT'); wait(d, (s) => s.lv[m.lv[0]], 'lối dưới mở', 0.5);
    fin(d, 10);
  };
  const N12 = (d) => { const m = at(11); dialUp(d, 11, 200, 235, m, 0); lit(d, m, 2); dialDown(d, 11, 620, m, 1); lit(d, m, 3); fin(d, 11); };
  const N13 = (d) => {
    const m = at(12);
    go(d, 'tiger', 12, 172, 'Hổ GIỮ CẦU'); slamAt(d, 12, 553, 'Gấu sang đảo'); wait(d, (s) => s.sw[m.sw[0]], 'cầu chốt', 0.5); fin(d, 12);
  };
  const N14 = (d) => {
    const m = at(13);
    dialUp(d, 13, 218, 240, m, 0); lit(d, m, 1); X.shelf(d, 13, 540, 681); wait(d, (s) => s.sw[m.sw[0]], 'cổng mở', 0.5);
    if (ex) go(d, 'bear', 13, 585, 'Gấu cạnh rương'); X.climb(d, 13, 540); if (ex) { go(d, 'tiger', 13, 640, 'Hổ cạnh rương'); pick(d, 'w3b-n-chest'); }
    fin(d, 13);
  };
  const N15 = (d) => { const m = at(14); dialUp(d, 14, 630, 245, m, 0); dialDown(d, 14, 280, m, 1); lit(d, m, 2); fin(d, 14); };
  const N16 = (d) => {
    const m = at(15);
    slamAt(d, 15, 147, 'Gấu thắp nguồn'); dialUp(d, 15, 255, 248, m, 0); dialDown(d, 15, 465, m, 1); lit(d, m, 3); go(d, 'bear', 15, 560, 'Gấu nhường đường'); dialUp(d, 15, 677, 235, m, 2); lit(d, m, 4); fin(d, 15);
  };
  const H = (d) => { K.goal(d, Z(16, 820)); };
  return { zones: [A, B, C, D, E, F, G, N8, N9, N10, N11, N12, N13, N14, N15, N16, H], kit: K };
}
// ---------------------------------------------------------------- W3-03
function w3_03(opt = {}) {
  const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, station, slam, hop } = K;
  const on = (who, y) => (s) => s[who].grounded && Math.abs(s[who].y + (who === 'bear' ? 88 : 48) - y) < 2;
  const bjump = (d, id, what) => { d.hold('', '', 0.01, true); wait(d, got(id), what, 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); };
  // khu A (dò băng): Hổ đi trước theo mẫu ô CHẮC của lượt (Hổ không làm vỡ ô, đứng lên là lộ ✓/✗), Gấu đi theo đúng các ô Hổ đã dò.
  const GA = { zone: 0, step: 190, xs: [240, 430, 620], w: 140, pillars: [380, 570], pw: 50, bank: 800 };
  const A = (d) => {
    const pat = patOf(d.s, 0);
    crossTiles(K, d, 'tiger', GA, pat, (k, up) => {
      if (k !== 1 || !opt.extras) return;
      if (up) tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); else tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy bông tuyết', 0.3);
      wait(d, got('w3c-a-fl-t'), 'bông tuyết 🐯', 0.1);
    });
    const safeIdx = [...pat].map((c, k) => 2 * k + (c === 'T' ? 1 : 0));
    wait(d, (s) => safeIdx.every((i) => s.ob[i].pr), 'Hổ đã dò ba ô chắc', 0.1);
    crossTiles(K, d, 'bear', GA, pat);
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    walk(d, 'tiger', Z(1, 85), 'Hổ dưới đài cao', { hopOn: false });
    tigerDJ(d, '', on('tiger', 170), 'Hổ nhảy kép lên đài đọc bản đồ', 0.3);
    const i0 = LEVELS[d.s.index].obstacles.findIndex((o) => o.vkey === 'w3c-map');
    crossTiles(K, d, 'bear', { zone: 1, step: 130, xs: [180, 340, 500], w: 120, pillars: [300, 460], pw: 40, bank: 660 }, patOf(d.s, i0));   // đi theo BẢN ĐỒ của lượt
    if (opt.extras) bjump(d, 'w3c-b-fl-b', 'Gấu nhảy lấy bông tuyết');
    walk(d, 'tiger', Z(1, 610), 'Hổ qua hồ băng tới đảo', { hopOn: true });
    tigerJump(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy qua hồ cuối');
    walk(d, 'tiger', Z(1, 886), 'Hổ gạt CẦU CHUNG', { hopOn: false, stop: (s) => s.lv[0] });
    wait(d, (s) => s.lv[0], 'cầu chung hiện', 0.5);
    station(d, 1, 'cp', 1);
  };
  const C = (d) => {
    walk(d, 'tiger', Z(2, 515), 'Hổ qua bậc, xuống dưới gờ GIỮ CỔNG', { hopOn: true });
    tigerDJ(d, '', on('tiger', 240), 'Hổ nhảy kép lên GIỮ CỔNG', 0.3);
    wait(d, (s) => s.pad[1], 'cổng dưới mở', 0.5);
    walk(d, 'bear', Z(2, 180), 'Gấu lên bậc 1', { hopOn: true });
    walk(d, 'bear', Z(2, 240), 'Gấu lên bậc 2', { hopOn: true });
    if (opt.extras) bjump(d, 'w3c-c-fl-b', 'Gấu nhảy lấy bông tuyết');
    walk(d, 'bear', Z(2, 312), 'Gấu lên lớp băng trên, sát hộp', { hopOn: false, tol: 3 });
    slam(d); wait(d, (s) => s.crk[0], 'lớp băng vỡ, hộp rơi', 1);
    wait(d, (s) => s.xb[0].vy === 0 && s.xb[0].y === 350, 'hộp nằm trên đất', 2);
    walk(d, 'bear', Z(2, 312), 'Gấu xuống khe trái hộp', { hopOn: false, tol: 3 }); wait(d, (s) => s.bear.grounded && s.bear.y + 88 === 400, 'Gấu xuống đất', 2);
    d.until('R', '', (s) => s.xb[0].x + 25 >= Z(2, 705), 'Gấu đẩy hộp qua cổng vào ĐẶT HỘP', { max: 8 });
    wait(d, (s) => s.pad[2], 'hộp trên bệ: cổng ra mở', 0.5);
    walk(d, 'bear', Z(2, 610), 'Gấu lùi', { hopOn: false }); d.hold('', '', 0.05);
    bearJump(d, 'R', bearOn(350), 'Gấu lên hộp');
    walk(d, 'tiger', Z(2, 545), 'Hổ ra mép gờ', { hopOn: false });
    tigerDJ(d, 'R', (s) => s.tiger.grounded && s.tiger.x > Z(2, 604), 'Hổ nhảy kép qua đỉnh cổng dưới', 0.3);
    station(d, 2, 'cp', 2);
  };
  const D = (d) => {
    walk(d, 'bear', Z(3, 200), 'Gấu lên bè 1', { hopOn: false });
    wait(d, (s) => s.ob[12].t === 1, 'bè 1 chở Gấu sang', 6);
    walk(d, 'bear', Z(3, 500), 'Gấu sang bè 2', { hopOn: false });
    wait(d, (s) => s.ob[13].t === 1, 'bè 2 chở Gấu sang bờ', 6);
    walk(d, 'bear', Z(3, 790), 'Gấu lên bờ', { hopOn: false });
    walk(d, 'tiger', Z(3, 120), 'Hổ đứng GỌI BÈ', { hopOn: false });
    wait(d, (s) => s.ob[12].t === 0, 'bè 1 về bờ trái', 6);
    walk(d, 'tiger', Z(3, 200), 'Hổ lên bè 1', { hopOn: false });
    wait(d, (s) => s.ob[12].t === 1, 'bè 1 chở Hổ', 6);
    tigerDJ(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy kép sang bờ phải', 0.3);
    walk(d, 'tiger', Z(3, 730), 'Hổ dưới gờ cần gạt', { hopOn: false });
    tigerDJ(d, '', (s) => s.lv[1] && s.tiger.grounded, 'Hổ nhảy kép gạt CỔNG RA', 0.3);
    if (opt.extras) { tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3c-d-fl-t'), 'bông tuyết 🐯', 0.1); }
    station(d, 3, 'cp', 3);
  };
  const E = (d) => {
    walk(d, 'bear', Z(4, 125), 'Gấu đứng NÚT CẦU', { hopOn: false });
    wait(d, (s) => s.pad[5], 'cầu hiện', 0.5);
    if (opt.extras) { walk(d, 'tiger', Z(4, 300), 'Hổ giữa cầu', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3c-e-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, 'tiger', Z(4, 825), 'Hổ qua cầu, đứng NÚT CỨU', { hopOn: false });
    wait(d, (s) => s.pad[6], 'Hổ giữ NÚT CỨU', 0.5);
    walk(d, 'bear', Z(4, 470), 'Gấu giữa cầu', { hopOn: false });
    if (opt.extras) bjump(d, 'w3c-e-fl-b', 'Gấu nhảy lấy bông tuyết');
    walk(d, 'bear', Z(4, 760), 'Gấu qua cầu', { hopOn: false });
    station(d, 4, 'pass', 0);
  };
  const F = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(5, 500), 'Gấu lên mái băng', { hopOn: true });
      slam(d); wait(d, (s) => s.crk[1], 'mái băng vỡ', 1); wait(d, (s) => s.bear.grounded, 'Gấu xuống hầm', 2);
      walk(d, 'tiger', Z(5, 446), 'Hổ xuống hầm gạt MỞ CỬA BĂNG', { hopOn: true, stop: (s) => s.lv[2] });
      walk(d, 'bear', Z(5, 530), 'Gấu tới rương lớn', { hopOn: false });
      walk(d, 'tiger', Z(5, 555), 'Hổ tới rương lớn', { hopOn: false });
      wait(d, got('w3c-f-treasure'), 'mở kho báu', 1);
      walk(d, 'bear', Z(5, 720), 'Gấu ra khỏi hầm', { hopOn: false }); bjump(d, 'w3c-f-fl-b', 'Gấu nhảy lấy bông tuyết');
      walk(d, 'tiger', Z(5, 680), 'Hổ ra khỏi hầm', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3c-f-fl-t'), 'bông tuyết 🐯', 0.1);
    } else {
      walk(d, 'bear', Z(5, 700), 'Gấu đi trên mái băng', { hopOn: true });
      walk(d, 'tiger', Z(5, 760), 'Hổ đi trên mái băng', { hopOn: true });
    }
    station(d, 5, 'cp', 4);
  };
  const G = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(6, 250), 'Gấu dưới bông tuyết', { hopOn: false }); bjump(d, 'w3c-g-fl-b', 'Gấu nhảy lấy bông tuyết');
      walk(d, 'tiger', Z(6, 700), 'Hổ dưới bông tuyết', { hopOn: false }); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lấy bông tuyết'); wait(d, got('w3c-g-fl-t'), 'bông tuyết 🐯', 0.1);
    }
    if (opt.mini) opt.mini(d);
    station(d, 6, 'pass', 1);
  };
  // ---- Khu mở rộng ----
  const X = ext(K, 'W3-03'), { at, fin, go, got: pick, slamAt, dialUp, dialDown, lit, lamp } = X, ex = opt.extras;
  const N8 = (d) => {
    const m = at(7);
    lamp(d, 7, 195, 235, m, 0); if (ex) { go(d, 'tiger', 7, 238, 'Hổ lấy bông tuyết'); pick(d, 'w3c-h-fl-t'); }
    slamAt(d, 7, 720, 'Gấu qua cầu'); wait(d, (s) => s.sw[m.sw[0]], 'cổng mở', 0.5); if (ex) pick(d, 'w3c-h-fl-b'); fin(d, 7);
  };
  const N9 = (d) => {
    const m = at(8);
    go(d, 'tiger', 8, 616, 'Hổ bật cần ở đảo hai'); wait(d, (s) => s.lv[m.lv[0]], 'cổng mở', 0.5);
    go(d, 'bear', 8, 375, 'Gấu tới đảo 1'); go(d, 'bear', 8, 617, 'Gấu tới đảo 2'); fin(d, 8);
  };
  const N10 = (d) => {
    const m = at(9);
    go(d, 'bear', 9, 177, 'Gấu GIỮ CẦU'); go(d, 'tiger', 9, 663, 'Hổ qua cầu gạt CHỐT'); wait(d, (s) => s.lv[m.lv[0]], 'cầu chốt', 0.5);
    slamAt(d, 9, 734, 'Gấu qua cầu'); wait(d, (s) => s.sw[m.sw[0]], 'cổng mở', 0.5); fin(d, 9);
  };
  const N11 = (d) => {
    const m = at(10);
    X.vault(d, 10, 490, m, 565); if (ex) pick(d, 'w3c-k-fl-b'); X.hurdle(d, 10, 490, m); go(d, 'tiger', 10, 756, 'Hổ gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'cổng mở', 0.5);
    if (ex) { go(d, 'tiger', 10, 690, 'Hổ lấy bông tuyết'); pick(d, 'w3c-k-fl-t'); } fin(d, 10);
  };
  const N12 = (d) => { const m = at(11); go(d, 'tiger', 11, 153, 'Hổ GIỮ CẦU'); slamAt(d, 11, 522, 'Gấu sang đảo'); wait(d, (s) => s.sw[m.sw[0]], 'hai cầu chốt', 0.5); fin(d, 11); };
  const N13 = (d) => { const m = at(12); go(d, 'tiger', 12, 316, 'Hổ chui khe, gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'vách mở', 0.5); X.relay(d, 12, 431, 737, m, 1); fin(d, 12); };
  const N14 = (d) => { const m = at(13); dialUp(d, 13, 188, 237, m, 0); dialDown(d, 13, 385, m, 1); lit(d, m, 2); fin(d, 13); };
  const N15 = (d) => { const m = at(14); lamp(d, 14, 733, 245, m, 0); go(d, 'bear', 14, 435, 'Gấu tới đảo giữa'); fin(d, 14); };
  const N16 = (d) => {
    const m = at(15);
    lamp(d, 15, 215, 242, m, 0); X.shelf(d, 15, 537, 667); wait(d, (s) => s.sw[m.sw[0]], 'cổng mở', 0.5); X.chest(d, 15, 537, 580, ex && 'w3c-p-chest'); fin(d, 15);
  };
  const N17 = (d) => {
    const m = at(16);
    slamAt(d, 16, 190, 'Gấu tới dấu tròn'); go(d, 'tiger', 16, 772, 'Hổ qua băng gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'cổng mở', 0.5); fin(d, 16);
  };
  const H = (d) => { K.goal(d, Z(17, 820)); };
  return { zones: [A, B, C, D, E, F, G, N8, N9, N10, N11, N12, N13, N14, N15, N16, N17, H], kit: K };
}
// ---------------------------------------------------------------- W3-04
function w3_04(opt = {}) {
  const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, station, hop } = K;
  const on = (who, y) => (s) => s[who].grounded && Math.abs(s[who].y + (who === 'bear' ? 88 : 48) - y) < 2;
  const bjump = (d, id, what) => { d.hold('', '', 0.01, true); wait(d, got(id), what, 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); };
  const tjump = (d, id, what) => { tigerJump(d, '', (s) => s.tiger.grounded, what); wait(d, got(id), 'bông tuyết 🐯', 0.1); };
  const A = (d) => {
    walk(d, 'tiger', Z(0, 200), 'Hổ tới gần vực', { hopOn: false });
    wait(d, (s) => s.ob[0].on, 'gió giật', 6); wait(d, (s) => !s.ob[0].on, 'lặng gió', 6);
    walk(d, 'tiger', Z(0, 278), 'Hổ ra mép vực', { hopOn: false, tol: 3 });
    tigerJump(d, 'R', (s) => s.tiger.grounded, 'Hổ nhảy qua vực lúc lặng gió');
    walk(d, 'tiger', Z(0, 716), 'Hổ gạt CẦU ĐÁ', { hopOn: false, stop: (s) => s.lv[0] });
    if (opt.extras) { walk(d, 'tiger', Z(0, 400), 'Hổ trên cầu đá', { hopOn: false }); tjump(d, 'w3d-a-fl-t', 'Hổ nhảy lấy bông tuyết'); }
    walk(d, 'bear', Z(0, 600), 'Gấu qua cầu đá (gió đẩy nhẹ)', { hopOn: false });
    if (opt.extras) bjump(d, 'w3d-a-fl-b', 'Gấu nhảy lấy bông tuyết');
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    walk(d, 'bear', Z(1, 110), 'Gấu tới sát vùng gió', { hopOn: false });
    walk(d, 'tiger', Z(1, 40), 'Hổ sau lưng Gấu', { hopOn: false });
    hop(d, 'tiger', 'R', 0.15, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - s.bear.y) < 2, 'Hổ nhảy lên đầu Gấu');
    walk(d, 'bear', Z(1, 790), 'Gấu cõng Hổ đi ngược gió', { hopOn: false });
    tigerJump(d, '', (s) => s.lv[1] && s.tiger.grounded, 'Hổ nhảy từ đầu Gấu lên gờ gạt CỔNG GIÓ');
    if (opt.extras) tjump(d, 'w3d-b-fl-t', 'Hổ nhảy lấy bông tuyết');
    station(d, 1, 'cp', 1);
  };
  const C = (d) => {
    if (opt.extras) { walk(d, 'tiger', Z(2, 300), 'Hổ dưới bông tuyết', { hopOn: false }); tjump(d, 'w3d-c-fl-t', 'Hổ nhảy lấy bông tuyết'); }
    walk(d, 'tiger', Z(2, 440), 'Hổ trước bệ nâng', { hopOn: false });
    hop(d, 'tiger', 'R', 0.3, on('tiger', 386), 'Hổ lên bệ nâng');
    d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', 'R', 0.01, false, true);
    d.until('', 'R', on('tiger', 160), 'Hổ nhảy kép lên vách', { max: 3 });
    walk(d, 'bear', Z(2, 440), 'Gấu trước bệ nâng', { hopOn: false });
    hop(d, 'bear', 'R', 0.3, on('bear', 386), 'Gấu lên bệ nâng');
    walk(d, 'tiger', Z(2, 670), 'Hổ đứng GIỮ THANG', { hopOn: false });
    wait(d, (s) => s.ob[3].t === 1, 'bệ đưa Gấu lên', 6);
    walk(d, 'bear', Z(2, 598), 'Gấu bước lên vách', { hopOn: false, tol: 4 });
    walk(d, 'tiger', Z(2, 770), 'Hổ nhường chỗ', { hopOn: false });
    if (opt.extras) { walk(d, 'bear', Z(2, 700), 'Gấu dưới bông tuyết', { hopOn: false }); bjump(d, 'w3d-c-fl-b', 'Gấu nhảy lấy bông tuyết'); }
    station(d, 2, 'cp', 2);
  };
  const D = (d) => {
    const clear = (k) => (s) => s.ob[k].ph >= 4;   // nhũ vừa rơi xong: còn ~3 giây trước lần rơi sau
    [[4, 260], [5, 420], [6, 580]].forEach(([k, x]) => {
      walk(d, 'tiger', Z(3, x - 90), `Hổ chờ trước nhũ ${k - 3}`, { hopOn: false, tol: 4 });
      wait(d, clear(k), `nhũ ${k - 3} an toàn`, 5);
      walk(d, 'tiger', Z(3, x + 60), `Hổ vượt nhũ ${k - 3}`, { hopOn: false });
    });
    walk(d, 'tiger', Z(3, 725), 'Hổ dưới gờ DỪNG NHŨ', { hopOn: false });
    wait(d, (s) => Math.abs(s.tiger.vx) < 5, 'Hổ đứng vững trên tuyết', 2);
    tigerDJ(d, '', (s) => s.lv[2] && s.tiger.grounded, 'Hổ nhảy kép gạt DỪNG NHŨ', 0.3);
    if (opt.extras) tjump(d, 'w3d-d-fl-t', 'Hổ nhảy lấy bông tuyết');
    wait(d, (s) => [4, 5, 6].every((k) => s.ob[k].ph === 0), 'nhũ ngừng rơi', 5);
    station(d, 3, 'pass', 0);
    if (opt.extras) wait(d, got('w3d-d-fl-b'), 'bông tuyết 🐻 (trên đường)', 0.1);
  };
  const E = (d) => {
    walk(d, 'bear', Z(4, 300), 'Gấu lên bè', { hopOn: false });
    walk(d, 'tiger', Z(4, 332), 'Hổ ra mép phải bè', { hopOn: true, tol: 3 });
    tigerDJ(d, 'R', (s) => s.tiger.grounded && s.tiger.x > Z(4, 640), 'Hổ nhảy kép từ bè qua vực', 0.3);
    walk(d, 'tiger', Z(4, 725), 'Hổ đứng GIÓ ĐẨY', { hopOn: false });
    if (opt.extras) tjump(d, 'w3d-e-fl-t', 'Hổ nhảy lấy bông tuyết');
    wait(d, (s) => s.ob[8].out, 'bè cập bờ: cổng chốt mở', 6);
    walk(d, 'bear', Z(4, 690), 'Gấu lên bờ xa', { hopOn: false });
    station(d, 4, 'cp', 3);
  };
  const F = (d) => {
    walk(d, 'tiger', Z(5, 405), 'Hổ trước thanh chắn', { hopOn: true });
    d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.3);
    d.until('', '', on('tiger', 250), 'Hổ nhảy kép lên đá xoay', { max: 3 });
    if (opt.extras) { walk(d, 'tiger', Z(5, 498), 'Hổ dưới bông tuyết', { hopOn: false, tol: 3 }); tjump(d, 'w3d-f-fl-t', 'Hổ nhảy lấy bông tuyết'); }
    walk(d, 'tiger', Z(5, 548), 'Hổ bước lên đá xoay', { hopOn: false }); wait(d, (s) => s.ob[9].v === 1, 'thanh chắn MỞ', 0.5);
    walk(d, 'bear', Z(5, 190), 'Gấu lên bậc', { hopOn: true });
    hop(d, 'bear', 'L', 0.3, on('bear', 310), 'Gấu lên gờ trái');
    walk(d, 'bear', Z(5, 115), 'Gấu đứng THẢ TUYẾT', { hopOn: false });
    if (opt.extras) bjump(d, 'w3d-f-fl-b', 'Gấu nhảy lấy bông tuyết');
    wait(d, (s) => s.ob[10].out, 'tuyết lở phá vách băng', 8);
    wait(d, (s) => s.ob[10].ph === 0 || s.ob[10].ph === 3, 'tuyết tan', 2); d.hold('', '', 0.5);
    station(d, 5, 'cp', 4);
  };
  const G = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(6, 250), 'Gấu dưới bông tuyết', { hopOn: false }); bjump(d, 'w3d-g-fl-b', 'Gấu nhảy lấy bông tuyết');
      walk(d, 'tiger', Z(6, 700), 'Hổ dưới bông tuyết', { hopOn: false }); tjump(d, 'w3d-g-fl-t', 'Hổ nhảy lấy bông tuyết');
    }
    if (opt.mini) opt.mini(d);
    station(d, 6, 'pass', 1);
  };
  const H = (d) => {
    if (opt.extras) walk(d, 'tiger', Z(7, 556), 'Hổ lên đỉnh trước, cạnh rương', { hopOn: false, tol: 2 });
    walk(d, 'bear', Z(7, 500), 'Gấu leo dốc băng, đứng CÔNG TẮC 1', { hopOn: false });
    if (opt.extras) { wait(d, (s) => !s.ob[11].on && s.ob[11].t > 1.2, 'lặng gió', 6); tigerJump(d, '', (s) => s.tiger.grounded, 'Hổ nhảy lên rương lúc lặng gió'); wait(d, got('w3d-h-chest'), 'mở rương chung', 0.1); }
    walk(d, 'tiger', Z(7, 560), 'Hổ chờ ngoài vùng gió', { hopOn: false });
    wait(d, (s) => !s.ob[11].on && s.ob[11].t > 1.9, 'lặng gió (cờ rủ)', 6);
    walk(d, 'tiger', Z(7, 655), 'Hổ dưới gờ CÔNG TẮC 2', { hopOn: false });
    tigerDJ(d, '', (s) => s.lv[3] && s.tiger.grounded, 'Hổ nhảy kép gạt CÔNG TẮC 2', 0.3);
    wait(d, (s) => s.ob[12].out, 'cổng chốt mở', 0.5);
    if (opt.extras) tjump(d, 'w3d-h-fl-t', 'Hổ nhảy lấy bông tuyết');
    station(d, 7, 'cp', 5);
  };
  // ---- Khu mở rộng ----
  const X = ext(K, 'W3-04'), { at, fin, go, got: pick, slamAt, lamp } = X, ex = opt.extras, blown = (d, m, i) => wait(d, (s) => s.ob[m.ob[i]].out, 'tuyết lở phá vách', 6);
  const N9 = (d) => {
    const m = at(8);
    if (ex) { go(d, 'bear', 8, 410, 'Gấu dưới bông tuyết'); bjump(d, 'w3d-i-fl-b', 'Gấu nhảy lấy bông tuyết'); }
    X.relay(d, 8, 461, 763, m, 0); if (ex) pick(d, 'w3d-i-fl-t'); fin(d, 8);
  };
  const N10 = (d) => { const m = at(9); go(d, 'bear', 9, 188, 'Gấu THẢ TUYẾT'); blown(d, m, 0); fin(d, 9); };
  const N11 = (d) => { const m = at(10); lamp(d, 10, 195, 232, m, 0); slamAt(d, 10, 696, 'Gấu qua luồng gió'); wait(d, (s) => s.sw[m.sw[0]], 'cửa mở', 0.5); fin(d, 10); };
  const N12 = (d) => { const m = at(11); go(d, 'tiger', 11, 719, 'Hổ băng qua gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'cầu hiện', 0.5); fin(d, 11); };
  const N13 = (d) => {
    const m = at(12);
    go(d, 'bear', 12, 380, 'Gấu GIỮ CỬA dưới kệ'); X.upTo(d, 12, 235, 253, 'Hổ lên kệ'); go(d, 'tiger', 12, 606, 'Hổ chạy tới CHỐT'); wait(d, (s) => s.lv[m.lv[0]], 'đường hầm mở', 0.5); fin(d, 12);
  };
  const N14 = (d) => { const m = at(13); lamp(d, 13, 196, 235, m, 0); slamAt(d, 13, 201, 'Gấu tới dấu tròn'); blown(d, m, 0); fin(d, 13); };
  const N15 = (d) => {
    const m = at(14);
    go(d, 'tiger', 14, 754, 'Hổ trượt xuống, chui khe, gạt cần'); wait(d, (s) => s.lv[m.lv[0]], 'vách mở', 0.5); if (ex) { go(d, 'tiger', 14, 805, 'Hổ lấy bông tuyết'); pick(d, 'w3d-o-fl-t'); go(d, 'bear', 14, 272, 'Gấu trên đỉnh đồi'); pick(d, 'w3d-o-fl-b'); }
    fin(d, 14);
  };
  const N16 = (d) => { const m = at(15); lamp(d, 15, 198, 227, m, 0); X.vault(d, 15, 488, m, 563); X.hurdle(d, 15, 488, m); fin(d, 15); };
  const N17 = (d) => { const m = at(16); lamp(d, 16, 202, 240, m, 0); slamAt(d, 16, 311, 'Gấu tới dấu tròn'); wait(d, (s) => s.sw[m.sw[0]], 'cầu hiện', 0.5); fin(d, 16); };
  const I = (d) => { K.goal(d, Z(17, 820)); };
  return { zones: [A, B, C, D, E, F, G, H, N9, N10, N11, N12, N13, N14, N15, N16, N17, I], kit: K };
}
// ---------------------------------------------------------------- W3-05
function w3_05(opt = {}) {
  const K = kit(), { walk, wait, tigerDJ, tigerJump, station, hop } = K;
  const on = (who, y) => (s) => s[who].grounded && Math.abs(s[who].y + (who === 'bear' ? 88 : 48) - y) < 2;
  const bjump = (d, id, what) => { d.hold('', '', 0.01, true); wait(d, got(id), what, 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); };
  const tjump = (d, id, what) => { tigerJump(d, '', (s) => s.tiger.grounded, what); wait(d, got(id), 'bông tuyết 🐯', 0.1); };
  const djUp = (d, y, what) => { d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true); d.until('', '', on('tiger', y), what, { max: 3 }); };
  const A = (d) => {
    walk(d, 'tiger', Z(0, 745), 'Hổ qua bậc đá tới dưới gờ cao', { hopOn: true });
    djUp(d, 200, 'Hổ nhảy kép lên gờ cao');
    wait(d, (s) => s.lv[0], 'Hổ gạt CỔNG THUNG LŨNG', 0.5);
    if (opt.extras) tjump(d, 'w3e-a-fl-t', 'Hổ nhảy lấy bông tuyết');
    d.until('R', '', (s) => s.xb[0].x + 50 >= Z(0, 518), 'Gấu đẩy hộp sát bậc đá', { max: 8 });
    walk(d, 'bear', Z(0, 420), 'Gấu lùi lấy đà', { hopOn: false });
    hop(d, 'bear', 'R', 0.25, on('bear', 350), 'Gấu nhảy lên hộp');
    hop(d, 'bear', 'R', 0.3, on('bear', 310), 'Gấu nhảy lên bậc đá');
    station(d, 0, 'cp', 0);
    if (opt.extras) wait(d, got('w3e-a-fl-b'), 'bông tuyết 🐻 (trên bậc)', 0.1);
  };
  const B = (d) => {
    walk(d, 'tiger', Z(1, 340), 'Hổ qua hộp tới dưới đá xoay', { hopOn: true });
    djUp(d, 240, 'Hổ nhảy kép lên đá xoay');
    wait(d, (s) => s.ob[0].v === 1, 'thanh chắn MỞ', 0.5);
    d.until('R', '', (s) => s.xb[1].x + 25 >= Z(1, 745), 'Gấu đẩy hộp theo đường dưới vào ĐẶT HỘP', { max: 10 });
    wait(d, (s) => s.pad[2], 'hộp trên ĐẶT HỘP', 1);
    if (opt.extras) {
      walk(d, 'tiger', Z(1, 520), 'Hổ xuống nhánh trên', { hopOn: false });
      walk(d, 'tiger', Z(1, 600), 'Hổ dưới ngõ cụt', { hopOn: false });
      djUp(d, 260, 'Hổ nhảy kép lên ngõ cụt');
      walk(d, 'tiger', Z(1, 665), 'Hổ lấy bông tuyết ngõ cụt', { hopOn: false }); wait(d, got('w3e-b-fl-t'), 'bông tuyết 🐯', 0.1);
      walk(d, 'tiger', Z(1, 430), 'Hổ nhảy xuống bậc, về đường dưới', { hopOn: false });
    }
    station(d, 1, 'cp', 1);
  };
  const C = (d) => {
    walk(d, 'tiger', Z(2, 85), 'Hổ dưới đài cao', { hopOn: false });
    djUp(d, 170, 'Hổ nhảy kép lên đài cao đọc sơ đồ');
    if (opt.extras) tjump(d, 'w3e-c-fl-t', 'Hổ nhảy lấy bông tuyết');
    const map = varOf(d.s, LEVELS[d.s.index].signs.find((q) => q.vkey === 'w3e-maze')).lines.map((t) => t.slice(-1));   // Hổ đọc sơ đồ của lượt
    walk(d, 'bear', Z(2, map[0] === '●' ? 260 : 195), `Gấu đứng nút ${map[0]} (ngã 1)`, { hopOn: false }); wait(d, (s) => s.ob[1].out, 'cổng 1 chốt mở', 0.5);
    walk(d, 'bear', Z(2, map[1] === '●' ? 500 : 435), `Gấu đứng nút ${map[1]} (ngã 2)`, { hopOn: false }); wait(d, (s) => s.ob[2].out, 'cổng 2 chốt mở', 0.5);
    walk(d, 'tiger', Z(2, 686), 'Hổ đi lối trên gạt THANG NỐI', { hopOn: false, stop: (s) => s.lv[1] });
    station(d, 2, 'cp', 2);
  };
  const D = (d) => {
    d.until('R', '', (s) => s.xb[2].x + 25 >= Z(3, 258), 'Gấu đẩy KHỐI TINH THỂ vào ổ', { max: 8 });
    wait(d, (s) => s.pad[8], 'nguồn sáng mở', 0.5);
    walk(d, 'tiger', Z(3, 470), 'Hổ dưới gờ gương cao', { hopOn: true });
    const w = mirrorWant(d.s, 5);
    djUp(d, 230, 'Hổ nhảy kép lên gương cao');
    dialTo(K, d, 'tiger', 3, w[0], 'gương cao');
    if (opt.extras) { walk(d, 'tiger', Z(3, 502), 'Hổ rời đá xoay', { hopOn: false, tol: 3 }); tjump(d, 'w3e-d-fl-t', 'Hổ nhảy lấy bông tuyết'); }
    if (opt.extras) { walk(d, 'bear', Z(3, 520), 'Gấu qua khối, dưới bông tuyết', { hopOn: true }); bjump(d, 'w3e-d-fl-b', 'Gấu nhảy lấy bông tuyết'); }
    if (w[1] !== null) { walk(d, 'bear', Z(3, 625), 'Gấu qua khối, xoay gương thấp', { hopOn: true }); dialTo(K, d, 'bear', 4, w[1], 'gương thấp'); }
    wait(d, (s) => s.ob[5].ok, 'tia sáng tới pha lê', 1);
    if (w[1] === null) walk(d, 'bear', Z(3, 625), 'Gấu qua khối', { hopOn: true });
    station(d, 3, 'cp', 3);
  };
  const E = (d) => {
    walk(d, 'tiger', Z(4, 200), 'Hổ lên bè', { hopOn: false });
    wait(d, (s) => s.ob[6].t === 1, 'bè chở Hổ ra đảo', 6);
    walk(d, 'tiger', Z(4, 540), 'Hổ đứng CHỐT 🐯', { hopOn: false });
    walk(d, 'bear', Z(4, 120), 'Gấu đứng GỌI BÈ', { hopOn: false });
    wait(d, (s) => s.ob[6].t === 0, 'bè về bờ', 6);
    walk(d, 'bear', Z(4, 200), 'Gấu lên bè', { hopOn: false });
    wait(d, (s) => s.ob[6].t === 1, 'bè chở Gấu ra đảo', 6);
    walk(d, 'bear', Z(4, 480), 'Gấu đứng CHỐT 🐻', { hopOn: false });
    wait(d, (s) => s.ob[7].out, 'cầu băng chốt', 0.5);
    if (opt.extras) { walk(d, 'tiger', Z(4, 670), 'Hổ ra cầu', { hopOn: false }); tjump(d, 'w3e-e-fl-t', 'Hổ nhảy lấy bông tuyết'); }
    station(d, 4, 'cp', 4);
  };
  const F = (d) => {
    walk(d, 'tiger', Z(5, 405), 'Hổ trước thanh chắn', { hopOn: true });
    d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.3);
    d.until('', '', on('tiger', 250), 'Hổ nhảy kép lên gờ giữa', { max: 3 });
    if (opt.extras) { walk(d, 'tiger', Z(5, 498), 'Hổ dưới bông tuyết', { hopOn: false, tol: 3 }); tjump(d, 'w3e-f-fl-t', 'Hổ nhảy lấy bông tuyết'); }
    walk(d, 'tiger', Z(5, 548), 'Hổ bước lên đá xoay', { hopOn: false }); wait(d, (s) => s.ob[8].v === 1, 'thanh chắn MỞ', 0.5);
    walk(d, 'bear', Z(5, 190), 'Gấu lên bậc', { hopOn: true });
    hop(d, 'bear', 'L', 0.3, on('bear', 310), 'Gấu lên gờ trái');
    walk(d, 'bear', Z(5, 115), 'Gấu đứng ĐẨY CẦU TUYẾT', { hopOn: false });
    if (opt.extras) bjump(d, 'w3e-f-fl-b', 'Gấu nhảy lấy bông tuyết');
    wait(d, (s) => s.ob[9].out, 'tuyết lở phá vách băng', 8);
    wait(d, (s) => s.ob[9].ph === 0 || s.ob[9].ph === 3, 'tuyết tan', 2); d.hold('', '', 0.5);
    station(d, 5, 'pass', 0);
  };
  const G = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(6, 120), 'Gấu nhặt mảnh nặng ●', { hopOn: false });
      walk(d, 'tiger', Z(6, 245), 'Hổ dưới gờ mảnh ▲', { hopOn: false });
      djUp(d, 200, 'Hổ nhảy kép lên gờ lấy mảnh ▲');
      tjump(d, 'w3e-g-fl-t', 'Hổ nhảy lấy bông tuyết');
      walk(d, 'bear', Z(6, 300), 'Gấu dưới bông tuyết', { hopOn: false }); bjump(d, 'w3e-g-fl-b', 'Gấu nhảy lấy bông tuyết');
      walk(d, 'bear', Z(6, 495), 'Gấu cạnh bệ ổ ●', { hopOn: false }); hop(d, 'bear', '', 0.2, on('bear', 345), 'Gấu nhảy lên bệ ổ ●');
      walk(d, 'tiger', Z(6, 405), 'Hổ cạnh bệ ổ ▲', { hopOn: false }); hop(d, 'tiger', '', 0.2, on('tiger', 345), 'Hổ nhảy lên bệ ổ ▲');
      wait(d, (s) => s.ob[10].ok, 'cửa hốc mở', 1.5);
      walk(d, 'bear', Z(6, 520), 'Gấu trước bậc 1', { hopOn: false }); hop(d, 'bear', 'R', 0.2, on('bear', 330), 'Gấu lên bậc 1'); walk(d, 'bear', Z(6, 566), 'Gấu ra mép bậc 1', { hopOn: false, tol: 3 });
      hop(d, 'bear', 'R', 0.3, on('bear', 270), 'Gấu lên bậc hốc');
      walk(d, 'bear', Z(6, 755), 'Gấu vào hốc', { hopOn: false });
      walk(d, 'tiger', Z(6, 520), 'Hổ trước bậc 1', { hopOn: false }); hop(d, 'tiger', 'R', 0.15, on('tiger', 330), 'Hổ lên bậc 1'); walk(d, 'tiger', Z(6, 575), 'Hổ ra mép bậc 1', { hopOn: false, tol: 3 });
      hop(d, 'tiger', 'R', 0.2, on('tiger', 270), 'Hổ lên bậc hốc');
      walk(d, 'tiger', Z(6, 700), 'Hổ vào hốc', { hopOn: false });
      wait(d, got('w3e-g-treasure'), 'mở rương kho báu', 1);
      walk(d, 'tiger', Z(6, 600), 'Hổ ra khỏi hốc', { hopOn: false });
      walk(d, 'bear', Z(6, 600), 'Gấu ra khỏi hốc', { hopOn: false });
    }
    station(d, 6, 'cp', 5);
  };
  const H = (d) => {
    if (opt.extras) {
      walk(d, 'bear', Z(7, 150), 'Gấu dưới bông tuyết', { hopOn: false }); bjump(d, 'w3e-h-fl-b', 'Gấu nhảy lấy bông tuyết');
      walk(d, 'tiger', Z(7, 760), 'Hổ dưới bông tuyết', { hopOn: false }); tjump(d, 'w3e-h-fl-t', 'Hổ nhảy lấy bông tuyết');
    }
    if (opt.mini) opt.mini(d);
    station(d, 7, 'pass', 1);
  };
  const I = (d) => {
    walk(d, 'tiger', Z(8, 260), 'Hổ trước bệ nâng', { hopOn: false });
    hop(d, 'tiger', 'R', 0.3, on('tiger', 386), 'Hổ lên bệ nâng');
    walk(d, 'bear', Z(8, 175), 'Gấu xoay HƯỚNG GIÓ ↑', { hopOn: false });
    wait(d, (s) => s.ob[13].out, 'bệ nâng tới gờ cao (chốt 1)', 6);
    walk(d, 'tiger', Z(8, 455), 'Hổ lên gờ cao, chờ ngoài vùng gió', { hopOn: false });
    wait(d, (s) => !s.ob[14].on && s.ob[14].t > 1.6, 'lặng gió', 6);
    walk(d, 'tiger', Z(8, 570), 'Hổ xoay gương', { hopOn: false });
    const w = mirrorWant(d.s, 16);
    for (let n = 0; n < 3 && d.s.ob[15].v !== w[0]; n++) {   // chưa đúng: ra ngoài vùng gió, chờ lặng gió, bước lên lại (xoay thêm một nấc)
      walk(d, 'tiger', Z(8, 455), 'Hổ ra ngoài vùng gió', { hopOn: false });
      wait(d, (s) => !s.ob[14].on && s.ob[14].t > 1.6, 'lặng gió', 6);
      walk(d, 'tiger', Z(8, 570), 'Hổ xoay gương lần nữa', { hopOn: false });
    }
    wait(d, (s) => s.ob[17].out, 'tia sáng tới pha lê (chốt 2)', 1);
    if (opt.extras) { walk(d, 'bear', Z(8, 450), 'Gấu dưới bông tuyết', { hopOn: false }); bjump(d, 'w3e-i-fl-b', 'Gấu nhảy lấy bông tuyết'); }
    walk(d, 'bear', Z(8, 750), 'Gấu bật NÚT CUỐI', { hopOn: false });
    wait(d, (s) => s.ob[18].out, 'chốt 3: cổng mở', 0.5);
    station(d, 8, 'cp', 6);
  };
  // ---- Khu mở rộng ----
  const X = ext(K, 'W3-05'), { at, fin, go, got: pick, slamAt, dialUp, dialDown, lit, lamp } = X, ex = opt.extras;
  const N10 = (d) => {
    const m = at(9);
    X.relay(d, 9, 566, 780, m, 0); if (ex) { pick(d, 'w3e-j-fl-t'); pick(d, 'w3e-j-fl-b'); } fin(d, 9);
  };
  const N11 = (d) => { const m = at(10); dialUp(d, 10, 618, 235, m, 0); dialDown(d, 10, 272, m, 1); lit(d, m, 2); fin(d, 10); };
  const N12 = (d) => { const m = at(11); go(d, 'tiger', 11, 157, 'Hổ GIỮ CẦU'); slamAt(d, 11, 518, 'Gấu sang đảo'); wait(d, (s) => s.sw[m.sw[0]], 'cầu chốt', 0.5); fin(d, 11); };
  const N13 = (d) => {
    const m = at(12);
    lamp(d, 12, 202, 239, m, 0); X.shelf(d, 12, 549, 679); wait(d, (s) => s.sw[m.sw[0]], 'nguồn sáng', 0.5); if (ex) go(d, 'bear', 12, 587, 'Gấu cạnh rương');
    X.down(d, 'tiger', 12, 444, 'Hổ dưới bậc băng'); tigerJump(d, '', K.tigerOn(330), 'Hổ lên bậc băng'); djUp(d, 175, 'Hổ lên đá xoay'); dialTo(K, d, 'tiger', m.ob[0], 1, 'gương trên cao'); lit(d, m, 1);
    K.hop(d, 'tiger', 'R', 0.5, (q) => q.tiger.grounded, 'Hổ sang gờ'); if (ex) { go(d, 'tiger', 12, 615, 'Hổ cạnh rương'); pick(d, 'w3e-m-chest'); } fin(d, 12);
  };
  const N14 = (d) => {
    const m = at(13);
    X.ride(d, 13, 92, 'Hổ ngồi lên đầu Gấu'); go(d, 'bear', 13, 395, 'Gấu cõng Hổ ngược gió tới GIỮ CẦU');
    X.go(d, 'tiger', 13, 780, 'Hổ vượt hồ gạt CHỐT'); wait(d, (s) => s.lv[m.lv[0]], 'cầu chốt', 0.5); fin(d, 13);
  };
  const N15 = (d) => { const m = at(14); X.vault(d, 14, 385, m, 460); wait(d, (s) => s.ob[m.ob[0]].out, 'tuyết lở phá vách', 6); X.hurdle(d, 14, 385, m); fin(d, 14); };
  const N16 = (d) => { const m = at(15); go(d, 'tiger', 15, 415, 'Hổ qua băng gạt GỌI CẦU'); wait(d, (s) => s.lv[m.lv[0]], 'cầu hiện', 0.5); slamAt(d, 15, 765, 'Gấu chạy qua hai dải băng'); wait(d, (s) => s.sw[m.sw[0]], 'cửa mở', 0.5); fin(d, 15); };
  const N17 = (d) => { const m = at(16); lamp(d, 16, 186, 225, m, 0); slamAt(d, 16, 722, 'Gấu qua cầu trong gió'); wait(d, (s) => s.sw[m.sw[0]], 'lối mở', 0.5); fin(d, 16); };
  const N18 = (d) => {
    const m = at(17);
    slamAt(d, 17, 147, 'Gấu cấp nguồn'); dialUp(d, 17, 247, 230, m, 0); dialDown(d, 17, 475, m, 1); lit(d, m, 3); go(d, 'bear', 17, 560, 'Gấu nhường đường'); dialUp(d, 17, 665, 244, m, 2); lit(d, m, 4); fin(d, 17);
  };
  const N19 = (d) => { if (ex) { go(d, 'bear', 18, 372, 'Gấu trên đỉnh'); pick(d, 'w3e-s-fl-b'); go(d, 'tiger', 18, 751, 'Hổ trượt xuống'); pick(d, 'w3e-s-fl-t'); } fin(d, 18); };
  const J = (d) => { K.goal(d, Z(19, 820)); };
  return { zones: [A, B, C, D, E, F, G, H, I, N10, N11, N12, N13, N14, N15, N16, N17, N18, N19, J], kit: K };
}
module.exports = { Z, w3_01, w3_02, w3_03, w3_04, w3_05 };
