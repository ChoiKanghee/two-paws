'use strict';
// Lời giải W2-01 "Bí mật dưới lòng đất" bằng input thật (tick 1/120 s), hai biến thể như solutions.js:
//   'coop' – hai người cùng bấm (Online / cùng thiết bị) · 'solo' – mỗi lúc chỉ một nhân vật nhận input (Driver { solo: true } kiểm tra).
// Mỗi đoạn là một hàm riêng để test Retry chèn vào giữa: seg[k](d) chạy từ lúc checkpoint k vừa mở (k = 0: đầu màn).
// opt.extras: nhặt cả vật phẩm/đường phụ (rương chung); opt.rush: chơi Coin Rush ở khu C trước cờ 3.
const assert = require('node:assert/strict');

function w2Solution(mode, opt = {}) {
  const solo = mode === 'solo';
  const B = (s) => ({ ...s.bear, hh: 88 }), T = (s) => ({ ...s.tiger, hh: 48 });
  const feet = (p) => p.y + p.hh;
  // Đi về phía x (theo tâm) rồi dừng; gặp vật cản thấp thì nhảy (như người chơi bấm nhảy khi bị chặn).
  const walk = (d, who, x, what, { max = 8, hopOn = true, stop = null } = {}) => {
    const W = who === 'bear' ? 62 : 40;
    let lastX = null, stuck = 0;
    for (let i = 0; i < max * 120; i++) {
      const p = d.s[who], c = p.x + W / 2;
      if ((Math.abs(c - x) <= 3 && p.grounded) || (stop && stop(d.s))) return;
      const dirn = c < x ? 'R' : 'L';
      stuck = lastX !== null && Math.abs(p.x - lastX) < 0.5 && p.grounded ? stuck + 1 : 0;
      lastX = p.x;
      const j = hopOn && stuck >= 2;
      if (who === 'bear') d.tick(dirn, '', j, false); else d.tick('', dirn, false, j);
    }
    assert.fail(`không đạt "${what}" sau ${max}s: ${JSON.stringify(d.s[who])}`);
  };
  const idle = (d, sec) => d.hold('', '', sec);
  // Hổ nhảy, giữ `wait` giây, nhảy kép, rồi giữ hướng `dir` tới khi cond.
  const tigerDJ = (d, dirn, cond, what, wait = 0.3) => {
    d.hold('', dirn, 0.01, false, true); d.hold('', dirn, wait);
    d.hold('', dirn, 0.01, false, true);
    d.until('', dirn, cond, what, { max: 3 });
  };
  const bearJump = (d, dirn, cond, what) => { d.hold(dirn, '', 0.01, true); d.until(dirn, '', cond, what, { max: 3 }); };
  // Tới vùng cờ: Hổ tới trước, Gấu bước vào.
  const flag = (d, k, x, ahead = 25) => {
    walk(d, 'tiger', x + ahead, `Hổ tới vùng cờ ${k + 1}`, { max: 10 });
    walk(d, 'bear', x - 20, `Gấu tới vùng cờ ${k + 1}`, { max: 10, stop: (s) => s.cpHit[k] });
    d.until('', '', (s) => s.cpHit[k], `checkpoint ${k + 1}`, { max: 1 });
  };

  const segA = (d) => {
    // Gấu xuống dốc, đẩy hộp sát gờ đá
    d.until('R', '', (s) => s.boxObj.x >= 599.5, 'Gấu đẩy hộp sát gờ đá', { max: 8 });
    // Gấu nhảy lên hộp rồi lên gờ
    walk(d, 'bear', 560, 'Gấu lùi lấy đà trên đất');
    bearJump(d, 'R', (s) => B(s).grounded && Math.abs(feet(B(s)) - 350) < 2, 'Gấu đứng trên hộp');
    bearJump(d, 'R', (s) => B(s).grounded && Math.abs(feet(B(s)) - 280) < 2, 'Gấu lên gờ đá');
    walk(d, 'bear', 720, 'Gấu đứng trên gờ');
    // Hổ: xuống dốc, nhảy lên gờ, lên bục gạt cần
    if (opt.extras) {   // pha lê 🐯 trên cao giữa dốc
      walk(d, 'tiger', 330, 'Hổ trên dốc dưới pha lê');
      d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true);
      d.until('', '', (s) => s.ledger.got['a-crys-t'], 'Hổ nhặt pha lê trên cao', { max: 2 });
      d.until('', '', (s) => T(s).grounded, 'Hổ đáp', { max: 2 });
    }
    walk(d, 'tiger', 735, 'Hổ leo hộp, lên gờ, đứng dưới bục cần gạt');
    d.hold('', '', 0.01, false, true);
    d.until('', '', (s) => s.lv[0], 'Hổ chạm cần gạt: cổng mở', { max: 2 });
    d.until('', '', (s) => T(s).grounded, 'Hổ đáp', { max: 2 });
    flag(d, 0, 895);
  };
  const segB = (d) => {
    // Gấu đứng đá ĐỌC MÃ (bảng sáng); Hổ chui khe thấp sang phòng nút
    walk(d, 'bear', 1070, 'Gấu đứng đá ĐỌC MÃ');
    d.until('', '', (s) => s.pz[0].lit, 'bảng mã sáng', { max: 1 });
    walk(d, 'tiger', 1290, 'Hổ chui khe thấp sang phòng nút', { hopOn: false });
    // Nhập mã ○ ■ ▲: đi sang phải qua cả ba nút (nhập sai, tự xóa), bước khỏi nút ○ rồi đi ngược về trái: ○, ■, ▲
    walk(d, 'tiger', 1575, 'Hổ qua hết các nút', { hopOn: false });
    walk(d, 'tiger', 1330, 'Hổ đi ngược qua ○ ■ ▲', { hopOn: false });
    d.until('', '', (s) => s.pz[0].ok, 'mật mã đúng: vách mở', { max: 1 });
    if (opt.extras) {   // đường phụ: mảnh ghép trên cao → bậc đá hiện ra
      walk(d, 'tiger', 1290, 'Hổ dưới mảnh ghép', { hopOn: false });
      d.hold('', '', 0.01, false, true); d.hold('', '', 0.3); d.hold('', '', 0.01, false, true);
      d.until('', '', (s) => s.ledger.got['b-piece'], 'Hổ nhặt mảnh ghép', { max: 2 });
      d.until('', '', (s) => T(s).grounded, 'Hổ đáp', { max: 2 });
    }
    if (opt.extras) {   // rương chung trên gờ: Gấu lên bậc đá → gờ; Hổ lên cùng
      walk(d, 'tiger', 1650, 'Hổ dưới gờ', { hopOn: false });
      tigerDJ(d, '', (s) => T(s).grounded && Math.abs(feet(T(s)) - 250) < 2, 'Hổ nhảy kép lên gờ');
      walk(d, 'tiger', 1650, 'Hổ cạnh rương');
      walk(d, 'bear', 1450, 'Gấu tới chân bậc đá');
      bearJump(d, 'R', (s) => B(s).grounded && Math.abs(feet(B(s)) - 330) < 2, 'Gấu lên bậc đá');
      walk(d, 'bear', 1530, 'Gấu đứng mép bậc');
      bearJump(d, 'R', (s) => B(s).grounded && Math.abs(feet(B(s)) - 250) < 2, 'Gấu lên gờ rương');
      walk(d, 'bear', 1600, 'Gấu cạnh rương');
      d.until('', '', (s) => s.ledger.got['b-chest'], 'mở rương chung', { max: 1 });
    }
    flag(d, 1, 1745);
  };
  const segC = (d) => {
    // Đá rơi: đợi đá vừa vỡ (còn ≥ 2 giây yên) rồi đi qua; Gấu chậm hơn đi trước
    d.until('', '', (s) => s.ob[0].ph === 3 && s.ob[0].cyc % 2 === 0, 'đá vừa rơi xong', { max: 8 });
    if (solo) { walk(d, 'bear', 2055, 'Gấu qua vùng đá, đứng bệ cân trái'); d.until('', '', (s) => s.ob[0].ph === 3 && s.ob[0].cyc % 2 === 0, 'đá vừa rơi xong', { max: 8 }); walk(d, 'tiger', 2165, 'Hổ qua vùng đá, đứng bệ có tảng đá'); }
    else { walk(d, 'bear', 2055, 'Gấu qua vùng đá, đứng bệ cân trái'); walk(d, 'tiger', 2165, 'Hổ qua vùng đá, đứng bệ có tảng đá'); }
    d.until('', '', (s) => s.pz[1].ok, 'cân bằng: thang đối trọng mở khóa', { max: 2 });
    // Hổ chui vào giếng, đứng trên bệ giếng; Gấu nhảy lên bệ trái: bệ giếng nâng Hổ tới cần gạt
    walk(d, 'tiger', 2387, 'Hổ chui khe vào giếng', { hopOn: false });
    walk(d, 'bear', 2225, 'Gấu tới chân bệ trái', { hopOn: false });
    bearJump(d, 'R', (s) => B(s).grounded && B(s).on >= 0, 'Gấu nhảy lên bệ trái');
    walk(d, 'bear', 2280, 'Gấu giữa bệ trái', { hopOn: false });
    d.until('', '', (s) => s.lv[1], 'Hổ được nâng tới cần gạt: giếng mở', { max: 6 });
    if (opt.rush) opt.rush(d);
    flag(d, 2, 2620, 5);   // mép phải khung nhìn khu C: Hổ đứng ngay cờ
  };
  const segD = (d) => {
    // Ghi nhớ ◆ ☾ ☀ ✿: xem chuỗi ở đá XEM; Hổ đi qua hết các nút (nhập sai, tự xóa), lùi vào ◆ rồi lại ☾; Gấu bước ☀ rồi ✿
    walk(d, 'bear', 2715, 'Gấu đứng đá XEM');
    d.until('', '', (s) => s.pz[2].t > 0, 'chuỗi ghi nhớ hiện', { max: 1 });
    walk(d, 'tiger', 3015, 'Hổ đi tới nút ☾', { hopOn: false });
    d.until('', '', (s) => s.pz[2].in === '', 'nhập sai tự xóa', { max: 1 });
    walk(d, 'tiger', 2945, 'Hổ lùi vào ◆', { hopOn: false });
    walk(d, 'tiger', 3015, 'Hổ lại vào ☾', { hopOn: false });
    walk(d, 'bear', 2875, 'Gấu bước ☀ rồi ✿', { hopOn: false });
    d.until('', '', (s) => s.pz[2].ok, 'nhớ đúng: cửa đá mở', { max: 1 });
    // Hổ nhảy kép lên tầng trên, gạt cần: bậc đá hiện cho Gấu
    walk(d, 'tiger', 3170, 'Hổ tới chân tầng trên', { hopOn: false });
    tigerDJ(d, 'R', (s) => T(s).grounded && Math.abs(feet(T(s)) - 260) < 2, 'Hổ lên tầng trên');
    if (opt.extras) { walk(d, 'tiger', 3250, 'Hổ dưới pha lê'); d.hold('', '', 0.01, false, true); d.until('', '', (s) => T(s).grounded, 'Hổ nhảy lấy pha lê', { max: 2 }); }
    walk(d, 'tiger', 3266, 'Hổ tới cần gạt');
    d.until('', '', (s) => s.lv[2], 'Hổ gạt cần: bậc đá hiện', { max: 1 });
    walk(d, 'bear', 3100, 'Gấu tới chân bậc đá', { hopOn: false });
    bearJump(d, 'R', (s) => B(s).grounded && Math.abs(feet(B(s)) - 330) < 2, 'Gấu lên bậc đá');
    walk(d, 'bear', 3160, 'Gấu mép bậc', { hopOn: false });
    bearJump(d, 'R', (s) => B(s).grounded && Math.abs(feet(B(s)) - 260) < 2, 'Gấu lên tầng trên');
    walk(d, 'bear', 3360, 'Gấu đứng giữa sàn nứt', { hopOn: false });
    // Gấu nhảy rồi dậm (Slam) xuống sàn nứt: sàn vỡ, rơi xuống hầm
    d.hold('', '', 0.01, true); d.hold('', '', 0.2); d.hold('', '', 0.01, false, false, true);
    d.until('', '', (s) => s.crk[0], 'Gấu dậm vỡ sàn nứt', { max: 2 });
    d.until('', '', (s) => B(s).grounded && Math.abs(feet(B(s)) - 400) < 2, 'Gấu rơi xuống hầm', { max: 2 });
    // Hổ đi qua lỗ, rơi xuống; cả hai về lửa trại
    walk(d, 'bear', 3260, 'Gấu tránh khỏi chỗ dưới lỗ sàn', { hopOn: false });
    walk(d, 'tiger', 3360, 'Hổ đi tới lỗ sàn', { hopOn: false, stop: (s) => feet(T(s)) > 300 });
    d.until('', '', (s) => T(s).grounded && Math.abs(feet(T(s)) - 400) < 2, 'Hổ rơi xuống hầm', { max: 2 });
    walk(d, 'tiger', 3478, 'Hổ đi dưới vách treo tới lửa trại', { hopOn: false });
    walk(d, 'bear', 3440, 'Gấu tới lửa trại', { hopOn: false, stop: (s) => s.won });
    d.until('', '', (s) => s.won, 'cả hai về lửa trại', { max: 1 });
  };
  return { segs: [segA, segB, segC, segD], walk, tigerDJ, bearJump, flag, idle };
}

module.exports = { w2Solution };
