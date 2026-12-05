'use strict';
// Lời giải 5 màn. Cùng một kịch bản vật lý, hai biến thể:
//   'coop' – hai người cùng bấm (Online / Chơi cùng thiết bị).
//   'solo' – mỗi lúc chỉ một nhân vật nhận input (Chơi một mình, Tab để đổi); Driver { solo:true } sẽ báo lỗi nếu vi phạm.
// Chỉ ba chỗ khác nhau: đoạn về nhà cuối màn 1, 3, 4 (coop: cùng đi; solo: lần lượt từng người).
const assert = require('node:assert/strict');

function levels(mode) {
  const solo = mode === 'solo';
  // Luật: phải mở hết checkpoint mới qua được màn. Cờ chỉ bật khi CẢ HAI cùng đứng trong vùng cờ (và Gấu đứng trên đất):
  // Hổ chạy tới trước rồi đứng chờ, Gấu bước vào. Dùng cho màn mà lời giải không tự đi qua cờ cùng nhau.
  const reachCheckpoint = (d, x) => {
    d.until('', 'R', (s) => s.tiger.x + 20 >= x - 20, 'Hổ tới vùng cờ');
    d.until('R', '', (s) => s.checkpoint, 'Gấu bước vào vùng cờ: checkpoint bật');
  };
  // Về nhà: coop cùng bấm R; solo cho nhân vật đi trước tới cửa, rồi đổi sang nhân vật kia.
  const goHome = (d, first, goal = 830) => {
    if (!solo) return d.until('R', 'R', (s) => s.won, 'cả hai về nhà', { max: 15 });
    const [fb, ft] = first === 'tiger' ? ['', 'R'] : ['R', ''];
    d.until(fb, ft, (s) => (first === 'tiger' ? s.tiger.x + 20 : s.bear.x + 31) >= goal + 15, `${first} tới lửa trại`, { max: 15 });
    d.until(first === 'tiger' ? 'R' : '', first === 'tiger' ? '' : 'R', (s) => s.won, 'nhân vật còn lại về nhà', { max: 15 });
  };
  // Nhảy rồi nhấn Skill (Slam) khi đang ở trên không: dùng khi Gấu đã đứng trên công tắc dậm / sàn nứt.
  const slam = (d) => {
    d.hold('', '', 0.01, true); d.hold('', '', 0.2);
    d.hold('', '', 0.01, false, false, true);
    d.until('', '', (s) => s.swAny !== false && (s.sw.some(Boolean) || s.crk.some(Boolean)), 'Slam chạm công tắc', { max: 2 });
  };
  // Hổ nhảy, rồi nhấn nhảy lần nữa khi đang bay (Double Jump) và giữ → cho tới khi cond đúng.
  // wait: giây giữ → sau cú nhảy đầu; keep: giây còn giữ → sau cú nhảy kép (null = giữ tới khi đáp), rồi thả để hạ đúng chỗ.
  const doubleJump = (d, cond, what, wait = 0.4, keep = null) => {
    d.hold('', 'R', 0.01, false, true); d.hold('', 'R', wait);
    d.hold('', 'R', 0.01, false, true);
    if (keep === null) d.until('', 'R', cond, what, { max: 3 });
    else { d.hold('', 'R', keep); d.until('', '', cond, what, { max: 3 }); }
  };
  return [
    {
      name: 'màn 1 – Cùng nhau về nhà: Hổ bật từ đầu Gấu lên bục, gạt cần, cùng về nhà',
      run(d) {
        d.hold('R', '', 1.0); // Gấu đứng ở x≈315
        d.hold('', 'R', 0.3);
        d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
        d.until('', 'R', (s) => s.leverOn, 'Hổ bật lên bục và chạm cần gạt', { max: 3, jt: true });
        reachCheckpoint(d, 670);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'màn 2 – Cõng nhau qua sông: Gấu cõng Hổ qua nước',
      run(d) {
        d.until('R', '', (s) => s.bear.x >= 250, 'Gấu đứng trước sông');
        d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
        d.until('R', '', (s) => s.won, 'Gấu cõng Hổ về nhà', { max: 15 });
      },
    },
    {
      name: 'màn 3 – Gấu khỏe quá: Gấu đẩy hộp lên nút, Hổ nhảy qua hộp',
      run(d) {
        d.until('R', '', (s) => s.plateOn, 'hộp nằm trên nút vàng');
        d.hold('', '', 0.2);
        d.until('', 'R', (s) => s.tiger.x >= s.boxObj.x - 70, 'Hổ chạy tới sát hộp');
        d.until('', 'R', (s) => s.tiger.x > s.boxObj.x + s.boxObj.w, 'Hổ nhảy qua hộp', { max: 3, jt: true });
        reachCheckpoint(d, 740);
        goHome(d, 'bear');   // Gấu đẩy hộp đi trước; Hổ đi sau
      },
    },
    {
      name: 'màn 4 – Hổ đi trước nhé: Hổ chui qua khe, chạm cần gạt, Gấu đi theo',
      run(d) {
        d.until('', 'R', (s) => s.leverOn, 'Hổ chạm cần gạt', { max: 6 });
        reachCheckpoint(d, 650);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'màn 5 – Không bỏ ai lại phía sau: cần gạt, cầu, gai, nút đôi',
      run(d) {
        // Hổ bật từ đầu Gấu lên bục để gạt cần, cầu bắc qua vực
        d.until('R', '', (s) => s.bear.x >= 230, 'Gấu đứng dưới bục');
        d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
        d.until('', '', (s) => !s.riding, 'Hổ bật khỏi đầu Gấu', { max: 1.5, jt: true });
        d.hold('', '', 0.9);
        assert.equal(d.s.leverOn, true, 'cần gạt chưa mở sau khi Hổ lên bục');
        // Hổ bước khỏi bục và rơi xuống đầu Gấu
        d.until('R', '', (s) => s.bear.x >= 295, 'Gấu dịch sang phải');
        d.until('', 'R', (s) => s.tiger.x >= 303, 'Hổ bước khỏi mép bục');
        d.until('', '', (s) => s.riding, 'Hổ rơi xuống đầu Gấu', { max: 3 });
        // Gấu cõng Hổ qua cầu, nhảy qua gai, cùng đứng lên nút đôi
        d.until('R', '', (s) => s.bear.x >= 600, 'Gấu tới mép cầu');
        d.hold('R', '', 0.01, true);
        d.until('R', '', (s) => s.bear.x >= 725 && s.bear.grounded, 'Gấu cõng Hổ nhảy qua gai');
        d.until('R', '', (s) => s.won, 'cả hai đứng trên nút đôi và về nhà');
      },
    },
    {
      name: 'T06 – Gấu dậm một cái: nhảy lên bục, nhảy rồi Slam xuống công tắc, cổng mở',
      run(d) {
        d.until('R', '', (s) => s.bear.x >= 290, 'Gấu tới chân bục');
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 335) < 2, 'Gấu nhảy lên bục', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.x + 31 >= 425, 'Gấu đứng trên công tắc dậm');
        slam(d);
        reachCheckpoint(d, 640);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'T07 – Hổ nhảy thêm lần nữa: nhảy kép lên bục cao, gạt cần, cổng mở cho Gấu',
      run(d) {
        d.until('', 'R', (s) => s.tiger.x >= 330, 'Hổ tới chân bục');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 205) < 2, 'Hổ lên bục cao', 0.4, 0);
        d.until('', 'R', (s) => s.lv[0], 'Hổ chạm cần gạt', { max: 4 });
        reachCheckpoint(d, 640);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'T08 – Hổ nhanh như chớp: nhảy + Dash qua khe, gạt cần, Gấu qua cầu',
      run(d) {
        d.until('', 'R', (s) => s.tiger.x >= 290, 'Hổ tới mép khe');
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.15);
        d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded && s.tiger.x > 640, 'Hổ đáp xuống bờ bên kia', { max: 3 });
        d.until('', 'R', (s) => s.lv[0], 'Hổ gạt cần: cầu hiện ra', { max: 4 });
        reachCheckpoint(d, 780);
        goHome(d, 'tiger');
      },
    },
    {
      name: 'W1-01 – Tin nhau nào!: bục cao, cầu niềm tin, gai và nước, dậm + nhảy kép + dash, lửa trại',
      run(d) {
        // A. Hổ nhảy kép lên tường cao, gạt cần; Gấu leo bậc thang vừa hiện, xuống phía sau tường; cả hai tới CP1
        d.until('', 'R', (s) => s.tiger.x >= 300, 'Hổ tới chân tường');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 250) < 2, 'Hổ lên đỉnh tường', 0.4, 0.3);
        d.until('', 'L', (s) => s.lv[0], 'Hổ gạt cần', { max: 4 });
        d.until('R', '', (s) => s.bear.x >= 225, 'Gấu tới chân bậc');
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 345) < 2, 'Gấu lên bậc 1', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 290) < 2, 'Gấu lên bậc 2', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 250) < 2, 'Gấu lên đỉnh tường', { max: 2, jb: true });
        d.until('', 'R', (s) => s.tiger.x + 20 >= 785, 'Hổ chờ ở vùng cờ 1', { max: 8 });
        d.until('R', '', (s) => s.cpHit[0], 'Gấu tới: checkpoint 1', { max: 8 });
        // B. cầu niềm tin: Hổ giữ nút trái, Gấu qua rồi giữ nút phải, Hổ qua
        d.until('', 'R', (s) => s.pad[0], 'Hổ đứng lên nút trái: cầu hiện ra', { max: 4 });
        d.until('R', '', (s) => s.pad[1] && s.bear.x + 31 >= 1610, 'Gấu qua cầu, đứng lên nút phải', { max: 14 });
        d.until('', 'R', (s) => s.cpHit[1], 'Hổ qua cầu: checkpoint 2', { max: 14 });
        // C. gai rồi nước: Hổ ngồi trên đầu Gấu
        d.until('R', '', (s) => s.bear.x >= 1690, 'Gấu đứng chờ Hổ');
        d.until('', 'L', (s) => s.tiger.x <= 1625, 'Hổ lùi lại một chút');
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.3);   // nhảy rồi thả phím để rơi xuống đầu Gấu
        d.until('', '', (s) => s.riding, 'Hổ đáp lên đầu Gấu', { max: 2 });
        d.until('R', '', (s) => s.bear.x >= 1705, 'Gấu tới chỗ nhảy qua gai');
        d.until('R', '', (s) => s.bear.grounded && s.bear.x > 1845, 'Gấu cõng Hổ nhảy qua gai', { max: 3, jb: true });
        d.until('R', '', (s) => s.cpHit[2], 'Gấu cõng Hổ qua nước: checkpoint 3', { max: 20 });
        // D. Hổ nhảy khỏi đầu Gấu; Gấu lên bục và dậm công tắc mở cổng
        d.until('R', '', (s) => s.bear.x >= 2530, 'Gấu lên bờ khô');
        d.hold('', '', 0.01, false, true); d.hold('', '', 0.5);   // Hổ nhảy khỏi đầu Gấu
        d.until('R', '', (s) => s.bear.x >= 2570, 'Gấu tới chân bục');
        d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 335) < 2, 'Gấu nhảy lên bục', { max: 2, jb: true });
        d.until('R', '', (s) => s.bear.x + 31 >= 2695, 'Gấu đứng trên công tắc dậm');
        slam(d);
        // Hổ: Dash qua khe dưới trần thấp, nhảy kép lên bục cao, gạt cần hạ cầu
        d.until('', 'R', (s) => s.tiger.x >= 2858, 'Hổ tới mép khe', { max: 8 });
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.15);
        d.hold('', 'R', 0.01, false, false, false, true);
        d.until('', 'R', (s) => s.tiger.grounded && s.tiger.x > 3060, 'Hổ đáp xuống bờ bên kia', { max: 3 });
        d.until('', 'R', (s) => s.tiger.x >= 3085, 'Hổ tới chân bục cao');
        doubleJump(d, (s) => s.tiger.grounded && Math.abs(s.tiger.y + 48 - 200) < 2, 'Hổ lên bục cao', 0.3, 0);
        d.until('', 'R', (s) => s.lv[1], 'Hổ gạt cần: cầu hiện ra', { max: 4 });
        // Gấu qua cầu; cả hai về lửa trại
        d.until('R', '', (s) => s.bear.x >= 3080, 'Gấu qua cầu', { max: 14 });
        goHome(d, 'tiger', 3260);
      },
    },
  ];
}

module.exports = { levels };
