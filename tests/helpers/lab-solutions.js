'use strict';
// Lời giải 12 màn Obstacle Lab (L01–L12) bằng input thật (phím trái/phải, nhảy, kỹ năng) qua Driver.
//   'coop' – hai người có thể cùng bấm (Online / Chơi cùng thiết bị).
//   'solo' – mỗi tick chỉ một nhân vật nhận input (Chơi một mình); Driver { solo:true } báo lỗi nếu vi phạm.
// Phần lớn màn dùng cùng một kịch bản cho hai chế độ (đã xen kẽ từng nhân vật); khác nhau ở đoạn cuối (về lửa trại) và nơi ghi chú.
const LEVELS = require('../../public/levels.js');

const labIndex = (id) => LEVELS.findIndex((l) => l.id === id);

function labLevels(mode) {
  const solo = mode === 'solo';
  // Hổ nhảy lên đầu Gấu đang đứng yên (đi tới cách Gấu 60 px, nhảy, giữ → 0,25 s rồi thả).
  const mount = (d) => {
    d.until('', 'R', (s) => s.tiger.x >= s.bear.x - 60, 'Hổ tới sau lưng Gấu');
    d.hold('', 'R', 0.01, false, true); d.hold('', 'R', 0.24);
    d.until('', '', (s) => s.riding, 'Hổ đáp lên đầu Gấu', { max: 2 });
  };
  // Cờ chỉ bật khi cả hai cùng trong vùng cờ: Hổ tới trước, Gấu bước vào.
  const reachCheckpoint = (d, x) => {
    d.until('', 'R', (s) => s.tiger.x + 20 >= x - 20, 'Hổ tới vùng cờ', { max: 10 });
    d.until('', '', (s) => s.tiger.grounded, 'Hổ đứng vững trong vùng cờ', { max: 3 });
    d.until('R', '', (s) => s.cpHit[0], 'Gấu bước vào vùng cờ: checkpoint bật', { max: 10 });
  };
  const goHome = (d) => {
    if (!solo) return d.until('R', 'R', (s) => s.won, 'cả hai về lửa trại', { max: 15 });
    if (d.s.riding) return d.until('R', '', (s) => s.won, 'Gấu cõng Hổ về lửa trại', { max: 15 });
    d.until('', 'R', (s) => s.tiger.x + 20 >= 845, 'Hổ tới lửa trại', { max: 15 });
    d.until('R', '', (s) => s.won, 'Gấu tới lửa trại', { max: 15 });
  };
  const ob = (s, i = 0) => s.ob[i];
  return [
    {
      id: 'L01', name: 'L01 thang máy lên xuống: bệ chở lên đỉnh tường, gọi bệ từ tầng dưới',
      run(d) {
        if (!solo) {   // cõng nhau đi một chuyến
          mount(d);
          d.until('R', '', (s) => ob(s).t === 1 && s.bear.on === 0, 'thang chở Gấu cõng Hổ lên đỉnh tường', { max: 8 });
          d.until('R', '', (s) => s.won, 'đi qua đỉnh tường, xuống đất, mở cờ, về lửa trại', { max: 15 });
          return;
        }
        d.until('R', '', (s) => ob(s).t === 1 && s.bear.on === 0, 'thang chở Gấu lên', { max: 8 });
        d.until('R', '', (s) => s.bear.x >= 560 && s.bear.grounded && s.bear.y === 312, 'Gấu xuống đất bên kia', { max: 8 });
        d.until('', 'R', (s) => s.pad[0], 'Hổ tới nút GỌI BỆ tầng dưới', { max: 5 });
        d.until('', '', (s) => ob(s).t === 0, 'bệ về tầng dưới', { max: 5 });
        d.until('', 'R', (s) => ob(s).t === 1 && s.tiger.on === 0, 'Hổ bước lên bệ, bệ chở lên', { max: 8 });
        reachCheckpoint(d, 700); goHome(d);
      },
    },
    {
      id: 'L02', name: 'L02 bệ ngang qua vực: chở qua vực, gọi bệ trống về từ bờ trái',
      run(d) {
        if (!solo) {
          mount(d);
          d.until('R', '', (s) => s.bear.on === 0, 'Gấu cõng Hổ bước lên bệ', { max: 4 });
          d.until('', '', (s) => ob(s).t === 1, 'bệ chở cả hai qua vực', { max: 6 });
          d.until('R', '', (s) => s.won, 'cả hai lên bờ, mở cờ, về lửa trại', { max: 12 });
          return;
        }
        d.until('R', '', (s) => s.bear.on === 0, 'Gấu bước lên bệ', { max: 4 });
        d.until('', '', (s) => ob(s).t === 1, 'bệ chở Gấu qua', { max: 6 });
        d.until('R', '', (s) => s.bear.x >= 700, 'Gấu lên bờ phải', { max: 4 });
        d.until('', 'R', (s) => s.pad[0], 'Hổ tới nút GỌI BỆ bờ trái', { max: 5 });
        d.until('', '', (s) => ob(s).t === 0, 'bệ trống quay về', { max: 6 });
        d.until('', 'R', (s) => s.tiger.on === 0 && s.tiger.x > 222, 'Hổ bước lên bệ', { max: 3 });
        d.until('', '', (s) => ob(s).t === 1, 'bệ chở Hổ qua', { max: 6 });
        reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L03', name: 'L03 bệ tự động: canh nhịp lên bệ, đứng yên không trượt, lỡ chuyến thì đợi',
      run(d) {
        const ride = (who) => {
          const b = who === 'bear' ? 'R' : '', t = who === 'tiger' ? 'R' : '', P = (s) => s[who];
          d.until(b, t, (s) => P(s).x >= (who === 'bear' ? 157 : 179), `${who} tới mép vực`, { max: 4 });
          d.until('', '', (s) => ob(s).t === 0 && ob(s).wait > 0 && ob(s).wait < 1.15, 'bệ vừa đỗ bờ trái', { max: 8 });
          d.until(b, t, (s) => P(s).on === 0 && P(s).x >= 224, `${who} bước lên bệ`, { max: 2 });
          d.until('', '', (s) => ob(s).t === 1 && ob(s).wait > 0, 'bệ tới bờ phải', { max: 6 });
          d.until(b, t, (s) => P(s).on < 0 && P(s).grounded && P(s).x >= 645, `${who} lên bờ phải`, { max: 3 });
        };
        if (!solo) { mount(d); ride('bear'); d.until('R', '', (s) => s.won, 'về lửa trại', { max: 10 }); return; }
        ride('bear'); ride('tiger'); reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L04', name: 'L04 bệ giữ công tắc: Hổ giữ nút chở Gấu, Gấu giữ nút bên kia chở Hổ (đổi vai)',
      run(d) {
        d.until('R', '', (s) => s.bear.on === 0 && s.bear.x > 225, 'Gấu bước lên bệ', { max: 4 });
        d.until('', 'R', (s) => s.pad[0], 'Hổ đứng lên nút trái', { max: 4 });
        d.until('', '', (s) => ob(s).t === 1, 'bệ chở Gấu sang (sau 0,3 s báo trước)', { max: 6 });
        d.until('R', '', (s) => s.pad[1], 'Gấu lên nút phải', { max: 4 });
        d.until('', 'L', (s) => !s.pad[0], 'Hổ rời nút trái: bệ vẫn ở bờ phải vì Gấu giữ', { max: 2 });
        d.hold('', '', 0.6);
        if (ob(d.s).t !== 1) throw Error('bệ không được giữ ở bờ phải');
        d.until('R', '', (s) => !s.pad[1], 'Gấu rời nút phải', { max: 2 });
        d.until('', '', (s) => ob(s).t === 0, 'bệ quay về bờ trái', { max: 6 });
        d.until('', 'R', (s) => s.tiger.on === 0 && s.tiger.x > 225, 'Hổ bước lên bệ', { max: 4 });
        d.until('L', '', (s) => s.pad[1], 'Gấu quay lại nút phải', { max: 3 });
        d.until('', '', (s) => ob(s).t === 1, 'bệ chở Hổ sang', { max: 6 });
        reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L05', name: 'L05 chông bật/tắt: giữ nút hạ chông, đổi vai ở bờ bên kia',
      run(d) {
        d.until('', 'R', (s) => s.pad[0], 'Hổ đứng lên nút trái', { max: 4 });
        d.until('', '', (s) => ob(s).k <= 0, 'chông thu hẳn', { max: 1 });
        d.until('R', '', (s) => s.pad[1], 'Gấu đi qua bãi chông, đứng lên nút phải', { max: 6 });
        d.until('', 'R', (s) => s.tiger.x >= 680, 'Hổ đi qua bãi chông (nút phải vẫn giữ)', { max: 4 });
        reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L06', name: 'L06 đá rơi: canh nhịp, trú dưới mái che',
      run(d) {
        const cross = (b, t, P) => {
          d.until('', '', (s) => ob(s).ph === 3, 'đá vừa chạm đất (đầu khoảng an toàn)', { max: 6 });
          d.until(b, t, (s) => P(s).x >= (P(s) === s.bear ? 395 : 405), 'tới chỗ trú dưới mái', { max: 3 });
          d.until('', '', (s) => ob(s).ph === 3, 'đợt đá tiếp theo rơi xong', { max: 6 });
          d.until(b, t, (s) => P(s).x >= 640, 'ra khỏi vùng đá', { max: 3 });
        };
        if (!solo) { mount(d); cross('R', '', (s) => s.bear); d.until('R', '', (s) => s.won, 'về lửa trại', { max: 10 }); return; }
        cross('R', '', (s) => s.bear); cross('', 'R', (s) => s.tiger); reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L07', name: 'L07 sàn dễ vỡ: Hổ nhẹ đi trước, Gấu đi liền một mạch',
      run(d) {
        d.until('', 'R', (s) => s.tiger.x >= 640 && s.tiger.grounded, 'Hổ chạy qua sàn gỗ', { max: 5 });
        d.until('R', '', (s) => s.bear.x >= 625 && s.bear.grounded, 'Gấu đi một mạch qua sàn gỗ', { max: 5 });
        reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L08', name: 'L08 cửa hẹn giờ: mở cửa, đi qua kịp giờ, giữ nút bên kia cho bạn',
      run(d) {
        d.until('R', '', (s) => s.pad[0], 'Gấu đứng lên nút MỞ CỬA', { max: 4 });
        d.until('R', '', (s) => s.pad[1], 'Gấu đi qua cửa trước khi hết 3 giây, đứng lên nút bên kia', { max: 4 });
        d.until('', 'R', (s) => s.tiger.x >= 700, 'Hổ đi qua cửa (đang được giữ mở)', { max: 5 });
        reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L09', name: 'L09 thang máy đối trọng: Gấu đứng bệ A nâng Hổ lên cần gạt, cổng mở cho Gấu',
      run(d) {
        d.until('', 'L', (s) => s.tiger.x <= 12.5, 'Hổ chui vào giếng, đứng trên bệ B', { max: 4 });
        d.until('R', '', (s) => s.bear.x >= 160, 'Gấu tới trước bệ A', { max: 2 });
        d.until('R', '', (s) => s.bear.on === 0, 'Gấu nhảy lên bệ A', { max: 2, jb: true });
        d.until('', '', (s) => s.lv[0], 'bệ B nâng Hổ tới cần gạt: cổng mở', { max: 6 });
        d.until('R', '', (s) => s.bear.on < 0 && s.bear.grounded && s.bear.x > 300, 'Gấu rời bệ A', { max: 3 });
        d.until('', '', (s) => ob(s).t === 0, 'bệ B hạ Hổ xuống', { max: 6 });
        reachCheckpoint(d, 770); goHome(d);
      },
    },
    {
      id: 'L10', name: 'L10 bập bênh + Ground Slam: Gấu dậm, Hổ được phóng lên bục cần gạt',
      run(d) {
        d.until('', 'R', (s) => s.tiger.x >= 529, 'Hổ đi dưới bập bênh, chui vào giếng (vách giếng thấp, Gấu không vào được)', { max: 4 });
        d.until('', '', (s) => s.tiger.on === 1 && s.tiger.grounded, 'Hổ nhảy lên đầu phải trong giếng', { max: 3, jt: true });
        d.until('', '', (s) => ob(s).tilt === -1, 'đầu phải hạ xuống (Hổ nặng hơn đầu trống)', { max: 3 });
        d.until('R', '', (s) => s.bear.x >= 300, 'Gấu tới dưới đầu trái', { max: 3 });
        d.hold('', '', 0.01, true); d.hold('', '', 0.37);
        d.hold('', '', 0.01, false, false, true);
        d.until('', '', (s) => s.lv[0], 'Slam: Hổ được phóng lên bục, gạt cần, cổng mở', { max: 3 });
        d.until('', 'R', (s) => s.tiger.x >= 700 && s.tiger.grounded, 'Hổ đi ra khỏi bục, xuống đất', { max: 4 });
        reachCheckpoint(d, 760); goHome(d);
      },
    },
    {
      id: 'L11', name: 'L11 quạt gió: Hổ ngồi trên đầu Gấu, Gấu nặng đi ngược gió',
      run(d) {
        mount(d);
        d.until('R', '', (s) => s.won, 'Gấu cõng Hổ đi ngược gió về lửa trại', { max: 20 });
      },
    },
    {
      id: 'L12', name: 'L12 mực nước dâng: cõng nhau, kích hoạt nước để mở cửa thoát, đi qua trước khi nước sâu',
      run(d) {
        mount(d);
        d.until('R', '', (s) => ob(s).ph >= 1, 'Gấu bước qua nút KÍCH HOẠT', { max: 3 });
        d.until('R', '', (s) => s.won, 'Gấu cõng Hổ qua cửa thoát, mở cờ, về lửa trại', { max: 12 });
      },
    },
  ].map((lv) => ({ ...lv, index: labIndex(lv.id) }));
}

module.exports = { labLevels, labIndex };
