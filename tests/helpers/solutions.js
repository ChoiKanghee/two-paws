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
  const goHome = (d, first) => {
    if (!solo) return d.until('R', 'R', (s) => s.won, 'cả hai về nhà', { max: 15 });
    const [fb, ft] = first === 'tiger' ? ['', 'R'] : ['R', ''];
    d.until(fb, ft, (s) => (first === 'tiger' ? s.tiger.x + 20 : s.bear.x + 31) >= 845, `${first} tới cửa`, { max: 15 });
    d.until(first === 'tiger' ? 'R' : '', first === 'tiger' ? '' : 'R', (s) => s.won, 'nhân vật còn lại về nhà', { max: 15 });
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
  ];
}

module.exports = { levels };
