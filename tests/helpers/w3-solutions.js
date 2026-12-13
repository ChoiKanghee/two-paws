'use strict';
// Lời giải World 3 (W3-01 … W3-05) bằng input thật (tick 1/120 s), cùng kiểu với tests/helpers/w2-solutions.js:
// mỗi màn là một mảng hàm khu zones[k](d) chạy khu k từ lúc vừa vào khu; mỗi lúc chỉ một nhân vật nhận phím (chạy được cả Driver coop và Driver { solo: true }).
// opt.extras: nhặt cả bông tuyết đường phụ / rương chung; opt.mini(d): chơi mini game ở khu có biển vào (trước khi qua trạm cuối khu đó).
const { Z, kit } = require('./w2-solutions');

const got = (id) => (s) => !!s.ledger.got[id];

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
    if (opt.extras) {   // rãnh còn hở (cầu gỗ chưa phủ): Gấu xuống rãnh lấy bông tuyết rồi trèo ra, vòng lại sau quả cầu
      walk(d, 'bear', Z(4, 120), 'Gấu tới sau quả cầu', { hopOn: false });
      hop(d, 'bear', 'R', 0.3, bearOn(344), 'Gấu nhảy lên quả cầu', 0.1);
      walk(d, 'bear', Z(4, 290), 'Gấu bước xuống bên kia quả cầu', { hopOn: false });
      walk(d, 'bear', Z(4, 465), 'Gấu xuống rãnh', { hopOn: false });
      wait(d, got('w3a-e-fl-b'), 'bông tuyết 🐻 trong rãnh', 1);
      walk(d, 'bear', Z(4, 330), 'Gấu trèo ra, quay lại', { hopOn: true });
      walk(d, 'bear', Z(4, 260), 'Gấu tới trước quả cầu', { hopOn: false });
      hop(d, 'bear', 'L', 0.3, bearOn(344), 'Gấu nhảy lên quả cầu', 0.1);
      walk(d, 'bear', Z(4, 100), 'Gấu bước xuống sau quả cầu', { hopOn: false });
    }
    walk(d, 'tiger', Z(4, 140), 'Hổ tới sau quả cầu', { hopOn: false });
    hop(d, 'tiger', 'R', 0.5, (s) => s.tiger.grounded && s.tiger.x > Z(4, 226), 'Hổ nhảy qua quả cầu', 0.15);
    walk(d, 'tiger', Z(4, 315), 'Hổ tới dưới đá xoay CẦU GỖ', { hopOn: false });
    tigerJump(d, '', tigerOn(300), 'Hổ nhảy lên đá xoay 1');
    wait(d, (s) => s.ob[3].v === 1, 'cầu gỗ phủ rãnh', 0.5);
    walk(d, 'tiger', Z(4, 400), 'Hổ xuống đá', { hopOn: false, stop: (s) => s.tiger.grounded && K.tf(s) > 399 });
    walk(d, 'tiger', Z(4, 555), 'Hổ qua cầu gỗ, dưới đá xoay THANH CHẮN', { hopOn: false });
    tigerJump(d, '', tigerOn(300), 'Hổ nhảy lên đá xoay 2');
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
    walk(d, 'bear', Z(5, 215), 'Gấu lên bậc', { hopOn: true });
    walk(d, 'bear', Z(5, 300), 'Gấu xuống tầng dưới đoạn 1', { hopOn: false });
    walk(d, 'bear', Z(5, 405), 'Gấu lên trụ băng 1', { hopOn: true });
    hop(d, 'bear', 'R', 0.25, bearOn(290), 'Gấu nhảy lên tầng trên đoạn 2');
    walk(d, 'bear', Z(5, 595), 'Gấu xuống trụ băng 2', { hopOn: false });
    walk(d, 'bear', Z(5, 690), 'Gấu xuống tầng dưới đoạn 3', { hopOn: false });
    walk(d, 'bear', Z(5, 800), 'Gấu lên bờ', { hopOn: false });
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
  const H = (d) => { K.goal(d, Z(7, 820)); };
  return { zones: [A, B, C, D, E, F, G, H], kit: K };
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
    tigerDJ(d, '', on('tiger', 230), 'Hổ nhảy kép lên đá xoay gương trên', 0.3);
    wait(d, (s) => s.ob[2].v === 1, 'gương 1 xoay \\', 0.5);
    walk(d, 'bear', Z(2, 385), 'Gấu bước lên đá xoay gương 2', { hopOn: false });
    wait(d, (s) => s.ob[3].v === 1, 'gương 2 xoay \\', 0.5);
    if (opt.extras) { walk(d, 'bear', Z(2, 470), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-c-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'bear', Z(2, 705), 'Gấu bước lên đá xoay gương 3', { hopOn: false });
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
    walk(d, 'bear', Z(5, 120), 'Gấu nhặt mảnh tròn', { hopOn: false, stop: (s) => s.ob[10].h1 === 1 });
    walk(d, 'tiger', Z(5, 245), 'Hổ dưới gờ', { hopOn: false });
    tigerDJ(d, '', on('tiger', 200), 'Hổ nhảy kép lên gờ lấy mảnh vuông', 0.3);
    wait(d, (s) => s.ob[10].h0 === 2, 'Hổ cầm mảnh vuông', 1);
    if (opt.extras) wait(d, got('w3b-f-fl-t'), 'bông tuyết 🐯 (lấy lúc nhảy kép)', 0.1);
    walk(d, 'tiger', Z(5, 655), 'Hổ dưới bệ ổ vuông', { hopOn: false });
    tigerJump(d, '', on('tiger', 345), 'Hổ đặt mảnh vuông'); wait(d, (s) => s.ob[10].h0 === 11, 'mảnh vuông vào ổ', 0.5);
    if (opt.extras) { walk(d, 'bear', Z(5, 330), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-f-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'bear', Z(5, 745), 'Gấu dưới bệ ổ tròn', { hopOn: false }); d.hold('', '', 0.05);
    bearJump(d, '', bearOn(345), 'Gấu đặt mảnh tròn'); wait(d, (s) => s.ob[10].h1 === 12, 'mảnh tròn vào ổ', 0.5);
    walk(d, 'tiger', Z(5, 400), 'Hổ nhặt mảnh tam giác', { hopOn: false, stop: (s) => s.ob[10].h2 === 2 });
    walk(d, 'tiger', Z(5, 565), 'Hổ dưới bệ ổ tam giác', { hopOn: false });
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
    tigerDJ(d, '', on('tiger', 230), 'Hổ nhảy kép lên đá xoay gương 1', 0.3);
    wait(d, (s) => s.ob[11].v === 1, 'gương 1 xoay \\', 0.5);
    if (opt.extras) { walk(d, 'bear', Z(6, 400), 'Gấu dưới bông tuyết', { hopOn: false }); d.hold('', '', 0.01, true); wait(d, got('w3b-g-fl-b'), 'Gấu nhảy lấy bông tuyết', 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); }
    walk(d, 'bear', Z(6, 355), 'Gấu bước lên đá xoay gương 2', { hopOn: false });
    wait(d, (s) => s.ob[14].ok, 'mạng 1 sáng', 0.5);
    walk(d, 'bear', Z(6, 770), 'Gấu nhường đường, chờ trước cổng', { hopOn: false });
    walk(d, 'tiger', Z(6, 650), 'Hổ dưới gờ 2', { hopOn: false });
    tigerDJ(d, '', on('tiger', 250), 'Hổ nhảy kép lên đá xoay gương 3', 0.3);
    wait(d, (s) => s.ob[15].ok, 'mạng 2 sáng: cổng chốt mở', 0.5);
    if (opt.extras) wait(d, got('w3b-g-fl-t'), 'bông tuyết 🐯 (lấy lúc nhảy kép)', 0.1);
    station(d, 6, 'cp', 4);
  };
  const H = (d) => { K.goal(d, Z(7, 820)); };
  return { zones: [A, B, C, D, E, F, G, H], kit: K };
}
// ---------------------------------------------------------------- W3-03
function w3_03(opt = {}) {
  const K = kit(), { walk, wait, tigerDJ, tigerJump, bearJump, bearOn, station, slam, hop } = K;
  const on = (who, y) => (s) => s[who].grounded && Math.abs(s[who].y + (who === 'bear' ? 88 : 48) - y) < 2;
  const bjump = (d, id, what) => { d.hold('', '', 0.01, true); wait(d, got(id), what, 1); wait(d, (s) => s.bear.grounded, 'Gấu đáp', 2); };
  // khu A: đoạn 1 tầng trên · đoạn 2 tầng dưới · đoạn 3 tầng trên (Hổ đi trước: lộ ô chắc)
  const crossA = (d, who) => {
    walk(d, who, Z(0, 215), `${who} lên bậc`, { hopOn: true });
    hop(d, who, 'R', 0.25, on(who, 290), `${who} lên tầng trên đoạn 1`);
    walk(d, who, Z(0, 405), `${who} xuống trụ băng 1`, { hopOn: false });
    walk(d, who, Z(0, 500), `${who} xuống tầng dưới đoạn 2`, { hopOn: false });
    if (who === 'tiger' && opt.extras) { tigerDJ(d, '', (s) => s.tiger.grounded, 'Hổ nhảy kép lấy bông tuyết', 0.3); wait(d, got('w3c-a-fl-t'), 'bông tuyết 🐯', 0.1); }
    walk(d, who, Z(0, 595), `${who} lên trụ băng 2`, { hopOn: true });
    hop(d, who, 'R', 0.25, on(who, 290), `${who} lên tầng trên đoạn 3`);
    walk(d, who, Z(0, 800), `${who} lên bờ`, { hopOn: false });
  };
  const A = (d) => {
    crossA(d, 'tiger');
    wait(d, (s) => s.ob[1].pr && s.ob[2].pr && s.ob[5].pr, 'Hổ đã dò ba ô chắc', 0.1);
    crossA(d, 'bear');
    station(d, 0, 'cp', 0);
  };
  const B = (d) => {
    walk(d, 'tiger', Z(1, 85), 'Hổ dưới đài cao', { hopOn: false });
    tigerDJ(d, '', on('tiger', 170), 'Hổ nhảy kép lên đài đọc bản đồ', 0.3);
    walk(d, 'bear', Z(1, 155), 'Gấu lên bậc', { hopOn: true });
    hop(d, 'bear', 'R', 0.25, bearOn(290), 'Gấu lên tầng trên đoạn 1');
    walk(d, 'bear', Z(1, 320), 'Gấu xuống trụ 1', { hopOn: false });
    hop(d, 'bear', 'R', 0.25, bearOn(290), 'Gấu lên tầng trên đoạn 2');
    walk(d, 'bear', Z(1, 480), 'Gấu xuống trụ 2', { hopOn: false });
    walk(d, 'bear', Z(1, 560), 'Gấu xuống tầng dưới đoạn 3', { hopOn: false });
    walk(d, 'bear', Z(1, 660), 'Gấu lên đảo', { hopOn: true });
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
  const H = (d) => { K.goal(d, Z(7, 820)); };
  return { zones: [A, B, C, D, E, F, G, H], kit: K };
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
  const I = (d) => { K.goal(d, Z(8, 820)); };
  return { zones: [A, B, C, D, E, F, G, H, I], kit: K };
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
    walk(d, 'bear', Z(2, 260), 'Gấu đứng nút ● (ngã 1)', { hopOn: false }); wait(d, (s) => s.ob[1].out, 'cổng 1 chốt mở', 0.5);
    walk(d, 'bear', Z(2, 435), 'Gấu đứng nút ◆ (ngã 2)', { hopOn: false }); wait(d, (s) => s.ob[2].out, 'cổng 2 chốt mở', 0.5);
    walk(d, 'tiger', Z(2, 686), 'Hổ đi lối trên gạt THANG NỐI', { hopOn: false, stop: (s) => s.lv[1] });
    station(d, 2, 'cp', 2);
  };
  const D = (d) => {
    d.until('R', '', (s) => s.xb[2].x + 25 >= Z(3, 258), 'Gấu đẩy KHỐI TINH THỂ vào ổ', { max: 8 });
    wait(d, (s) => s.pad[8], 'nguồn sáng mở', 0.5);
    walk(d, 'tiger', Z(3, 470), 'Hổ dưới gờ gương cao', { hopOn: true });
    djUp(d, 230, 'Hổ nhảy kép lên gương cao');
    wait(d, (s) => s.ob[3].v === 1, 'gương cao xoay \\', 0.5);
    if (opt.extras) { walk(d, 'tiger', Z(3, 502), 'Hổ rời đá xoay', { hopOn: false, tol: 3 }); tjump(d, 'w3e-d-fl-t', 'Hổ nhảy lấy bông tuyết'); }
    if (opt.extras) { walk(d, 'bear', Z(3, 520), 'Gấu qua khối, dưới bông tuyết', { hopOn: true }); bjump(d, 'w3e-d-fl-b', 'Gấu nhảy lấy bông tuyết'); }
    walk(d, 'bear', Z(3, 625), 'Gấu qua khối, xoay gương thấp', { hopOn: true });
    wait(d, (s) => s.ob[5].ok, 'tia sáng tới pha lê', 1);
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
    wait(d, (s) => s.ob[17].out, 'tia sáng tới pha lê (chốt 2)', 1);
    if (opt.extras) { walk(d, 'bear', Z(8, 450), 'Gấu dưới bông tuyết', { hopOn: false }); bjump(d, 'w3e-i-fl-b', 'Gấu nhảy lấy bông tuyết'); }
    walk(d, 'bear', Z(8, 750), 'Gấu bật NÚT CUỐI', { hopOn: false });
    wait(d, (s) => s.ob[18].out, 'chốt 3: cổng mở', 0.5);
    station(d, 8, 'cp', 6);
  };
  const J = (d) => { K.goal(d, Z(9, 820)); };
  return { zones: [A, B, C, D, E, F, G, H, I, J], kit: K };
}
module.exports = { Z, w3_01, w3_02, w3_03, w3_04, w3_05 };
