'use strict';
// Lời giải 6 màn Terrain Lab (R01–R06) bằng input thật (phím trái/phải, nhảy, kỹ năng) qua Driver, ở hai chế độ:
//   'coop' – hai người có thể cùng bấm (Online / Chơi cùng thiết bị) · 'solo' – mỗi tick chỉ một nhân vật nhận input (Chơi một mình).
const LEVELS = require('../../public/levels.js');
const terrainIndex = (id) => LEVELS.findIndex((l) => l.id === id);

function terrainLevels(mode) {
  const solo = mode === 'solo';
  const mount = (d) => {   // Hổ nhảy lên đầu Gấu đang đứng yên
    d.until('', 'R', (s) => s.tiger.x >= s.bear.x - 60, 'Hổ tới sau lưng Gấu');
    d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.24);
    d.until('', '', (s) => s.riding, 'Hổ đáp lên đầu Gấu', { max: 2 });
  };
  const reachCheckpoint = (d, x) => {
    d.until('', 'R', (s) => s.riding || s.tiger.x + 20 >= x - 20, 'Hổ tới vùng cờ', { max: 12 });
    if (d.s.riding) {   // Hổ chạy lên đầu Gấu đang đứng: Gấu cõng tới vùng cờ, Hổ nhảy xuống
      d.until('R', '', (s) => s.tiger.x + 20 >= x - 40, 'Gấu cõng Hổ tới vùng cờ', { max: 12 });
      d.hold('', 'R', 0.01, false, true);
      d.until('', 'R', (s) => s.tiger.x + 20 >= x - 20, 'Hổ tới vùng cờ', { max: 12 });
    }
    if (d.s.tiger.x + 20 > x + 50) d.until("", "L", (s) => s.cpHit[0] || s.tiger.x + 20 <= x + 40, 'Hổ lùi lại vào vùng cờ', { max: 6 });   // quán tính làm Hổ lố
    d.until('', '', (s) => s.tiger.grounded, 'Hổ đứng vững trong vùng cờ', { max: 3 });
    d.until('R', '', (s) => s.cpHit[0], 'Gấu bước vào vùng cờ: checkpoint bật', { max: 12 });
  };
  const goHome = (d) => {
    if (!solo) return d.until('R', 'R', (s) => s.won, 'cả hai về lửa trại', { max: 15 });
    if (d.s.riding) return d.until('R', '', (s) => s.won, 'Gấu cõng Hổ về lửa trại', { max: 15 });
    d.until('', 'R', (s) => s.tiger.x + 20 >= 845, 'Hổ tới lửa trại', { max: 15 });
    d.until('R', '', (s) => s.won, 'Gấu tới lửa trại', { max: 15 });
  };
  // Đi sang phải, nhảy mỗi khi chân đang đứng và còn kẹt cạnh vật cản; dừng khi cond đúng.
  const run = (d, who, cond, what, { max = 12, jumpEvery = .5 } = {}) => {
    const n = Math.round(max * 120);
    for (let i = 0; i < n && !cond(d.s); i++) {
      const jump = i % Math.round(jumpEvery * 120) === 0;
      d.tick(who === 'bear' ? 'R' : '', who === 'tiger' ? 'R' : '', who === 'bear' && jump, who === 'tiger' && jump);
    }
    if (!cond(d.s)) throw new Error(`không đạt "${what}": ${JSON.stringify(d.s)}`);
  };
  return [
    { id: 'R01', run(d) {
      d.until('R', '', (s) => s.pad[0], 'Gấu đẩy hộp lên dốc, lên đồi, đặt vào nút', { max: 14 });
      run(d, 'bear', (s) => s.bear.x >= 600, 'Gấu nhảy qua hộp, xuống đồi', { max: 8, jumpEvery: .9 });
      run(d, 'tiger', (s) => s.tiger.x >= 600, 'Hổ lên dốc, nhảy qua hộp, xuống đồi', { max: 12, jumpEvery: .7 });
      reachCheckpoint(d, 770); goHome(d);
    } },
    { id: 'R02', run(d) {
      const across = (who, jumpX) => {
        run(d, who, (s) => s[who].x >= jumpX, 'chạy xuống dốc', { max: 10, jumpEvery: 99 });
        for (let i = 0; i < 480 && !(d.s[who].x >= 770); i++) d.tick(who === 'bear' ? 'R' : '', who === 'tiger' ? 'R' : '', who === 'bear' && i === 0, who === 'tiger' && i === 0);   // nhảy qua vực rồi chạy tiếp
        if (d.s[who].x < 770) throw new Error('không qua được vực: ' + JSON.stringify(d.s[who]));
      };
      across('bear', 585);
      across('tiger', 585);
      reachCheckpoint(d, 800); goHome(d);
    } },
    { id: 'R03', run(d) {
      if (!solo) { mount(d); d.until('R', '', (s) => s.bear.x >= 700, 'Gấu cõng Hổ qua ba ngọn đồi', { max: 14 }); reachCheckpoint(d, 760); goHome(d); return; }
      d.until('R', '', (s) => s.bear.x >= 700, 'Gấu qua ba ngọn đồi', { max: 14 });
      reachCheckpoint(d, 760); goHome(d);
    } },
    { id: 'R04', run(d) {
      const across = (who) => {
        run(d, who, (s) => s[who].x >= 610, 'trượt xuống dốc băng', { max: 10, jumpEvery: 99 });
        for (let i = 0; i < 600 && !(d.s[who].x >= 800 && d.s[who].grounded); i++) d.tick(who === 'bear' ? 'R' : '', who === 'tiger' ? 'R' : '', who === 'bear' && i === 0, who === 'tiger' && i === 0);   // nhảy khỏi băng trước khi hết sàn
        if (d.s[who].x < 800) throw new Error('không qua khỏi vực: ' + JSON.stringify(d.s[who]));
      };
      across('bear'); across('tiger');
      reachCheckpoint(d, 840); goHome(d);
    } },
    { id: 'R05', run(d) {
      d.until('R', '', (s) => s.boxObj.x >= 262, 'Gấu đẩy hộp tới mép dốc', { max: 8 });
      d.until('', '', (s) => s.pad[0], 'hộp trượt xuống dốc và nằm trên nút ĐẶT HỘP', { max: 8 });
      run(d, 'bear', (s) => s.bear.x >= 680, 'Gấu nhảy qua hộp, tới cổng đã mở', { max: 10, jumpEvery: .6 });
      run(d, 'tiger', (s) => s.tiger.x >= 680, 'Hổ nhảy qua hộp, tới cổng', { max: 10, jumpEvery: .6 });
      reachCheckpoint(d, 790); goHome(d);
    } },
    { id: 'R06', run(d) {
      const toTop = () => d.until('', '', (s) => s.pad[0] || s.ob[0].goal === 0, 'Hổ đứng lên nút GỌI BỆ trên đồi', { max: 8 });
      if (!solo) {   // Gấu cõng Hổ tới mép giếng, Hổ nhảy từ đầu Gấu lên đồi (vượt 210 px)
        mount(d);
        d.until('R', '', (s) => s.bear.x >= 180, 'Gấu cõng Hổ tới mép giếng', { max: 6 });
        d.hold('', '', 0.1); d.hold('', 'R', 0.01, false, true);
        d.until('', 'R', (s) => s.pad[0] || s.ob[0].goal === 0, 'Hổ lên đồi, đứng nút GỌI BỆ', { max: 8 });
      } else {   // Hổ một mình: nhảy rồi nhảy kép lên đồi
        d.until('', 'R', (s) => s.tiger.x >= 205, 'Hổ chạy tới mép giếng', { max: 6 });
        d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.4); d.hold('', 'R', 0.01, false, true);
        d.until('', 'R', (s) => s.tiger.x >= 408, 'Hổ bay tới sát mép đồi', { max: 3 });
        d.until('', '', (s) => s.tiger.grounded, 'Hổ rơi xuống đỉnh đồi', { max: 3 });
        d.until('', 'R', (s) => s.pad[0] || s.ob[0].goal === 0, 'Hổ lên đồi, đứng nút GỌI BỆ', { max: 8 });
      }
      d.until('', '', (s) => s.ob[0].t === 0, 'bệ xuống tầng dưới', { max: 8 });
      d.until('R', '', (s) => s.bear.on === 0, 'Gấu bước lên bệ', { max: 10 });
      d.until('', '', (s) => s.ob[0].t === 1, 'bệ chở Gấu lên đồi', { max: 10 });
      run(d, 'bear', (s) => s.bear.x >= 650, 'Gấu qua đồi, trượt xuống dốc đứng bên phải', { max: 12, jumpEvery: 99 });
      run(d, 'tiger', (s) => s.tiger.x >= 650, 'Hổ qua đồi, trượt xuống', { max: 12, jumpEvery: 99 });
      reachCheckpoint(d, 770); goHome(d);
    } },
  ];
}
module.exports = { terrainLevels, terrainIndex };
