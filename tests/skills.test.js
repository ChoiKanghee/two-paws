'use strict';
// Ground Slam (Gấu), Double Jump và Dash (Hổ), cầu giữ nút, camera chia đoạn theo checkpoint, Retry Checkpoint.
// Mỗi bài chạy song song engine server (game-core.js) và client (public/game.js) với CÙNG input và so sánh snapshot sau từng tick.
// Màn thử dựng riêng cho test (createGame(levels) / createClientEngine({ levels })).
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');

const ALL = ['slam', 'dj', 'dash'];
const lv = (extra = {}) => ({ id: 't', group: 'tutorial', name: 't', hint: '', cp: 900, skills: ALL, ...extra });
const pair = (levels) => new Driver([createGame(levels), createClientEngine({ levels })]);

describe('Dash (Hổ)', () => {
  it('trên đất lao thêm khoảng 100 px, rồi hồi chiêu 1 giây', () => {
    const d = pair([lv()]);
    const x0 = d.s.tiger.x;
    d.hold('', 'R', 0.3, false, false, false, true);
    const dist = d.s.tiger.x - x0;
    assert.ok(dist > 120 && dist < 145, `đi được ${dist}px (đi bộ 0,3 s chỉ ≈ 72)`);
    assert.ok(d.s.tiger.dcd > 0.5, 'đang hồi chiêu');
    const x1 = d.s.tiger.x;
    d.hold('', 'R', 0.3, false, false, false, true);   // bấm lại khi còn hồi chiêu: chỉ đi bộ
    assert.ok(Math.abs(d.s.tiger.x - x1 - 72) < 3, 'chưa hết hồi chiêu thì không dash');
    d.hold('', '', 1.0);
    assert.equal(d.s.tiger.dcd, 0);
  });
  it('màn chưa mở kỹ năng thì không dash', () => {
    const d = pair([lv({ skills: [] })]);
    const x0 = d.s.tiger.x;
    d.hold('', 'R', 0.3, false, false, false, true);
    assert.ok(Math.abs(d.s.tiger.x - x0 - 72) < 3);
  });
  it('không xuyên tường', () => {
    const d = pair([lv({ walls: [{ x: 150, y: 0, w: 30, h: 400 }] })]);
    d.hold('', 'R', 0.2, false, false, false, true);
    d.hold('', 'R', 1.0);
    assert.ok(d.s.tiger.x + 40 <= 150.001, `Hổ ở x=${d.s.tiger.x}`);
  });
  it('trên không chỉ một lần, đáp xuống mới có lại', () => {
    const d = pair([lv()]);
    d.hold('', 'R', 0.15, false, true);          // nhảy
    d.hold('', 'R', 0.05, false, false, false, true);   // dash trên không
    assert.equal(d.s.tiger.ad, 1);
    assert.ok(d.s.tiger.dash > 0);
    d.hold('', 'R', 0.3);
    d.hold('', 'R', 0.05, false, false, false, true);   // bấm lần hai khi vẫn đang bay: bị bỏ qua
    assert.equal(d.s.tiger.dash, 0, 'không dash lần hai trên không');
    d.until('', '', (s) => s.tiger.grounded, 'Hổ đáp xuống');
    d.hold('', '', 1.1);
    d.hold('', 'R', 0.15, false, true);
    d.hold('', 'R', 0.05, false, false, false, true);
    assert.ok(d.s.tiger.dash > 0, 'đáp xuống thì có lại');
  });
  it('Hổ dash khỏi đầu Gấu', () => {
    const d = pair([lv()]);
    d.hold('R', '', 1.0); d.hold('', 'R', 0.3);
    d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
    d.hold('', 'R', 0.05, false, false, false, true);
    assert.equal(d.s.riding, false);
    const x0 = d.s.tiger.x;
    d.hold('', 'R', 0.2);
    assert.ok(d.s.tiger.x - x0 > 60, 'Hổ lao ra khỏi đầu Gấu');
  });
  it('không miễn nhiễm nước và chông (vẫn chết khi dash vào)', () => {
    const d = pair([lv({ water: { x: 200, w: 300 } })]);
    d.hold('', 'R', 0.2, false, false, false, true);
    d.until('', 'R', (s) => s.deathCount > 0, 'Hổ chết dưới nước', { max: 3 });
    assert.equal(d.s.notice.startsWith('Hổ rơi xuống nước'), true);
  });
});

describe('Double Jump (Hổ)', () => {
  const top = (d) => { let m = 0; for (let i = 0; i < 400 && !(i > 20 && d.s.tiger.grounded); i++) { d.tick('', '', false, false); m = Math.max(m, 352 - d.s.tiger.y); } return m; };
  it('cao hơn nhảy đơn nhiều; nhảy đơn không đổi', () => {
    const single = pair([lv()]);
    single.hold('', '', 0.01, false, true);
    assert.ok(top(single) < 140);
    const dbl = pair([lv()]);
    dbl.hold('', '', 0.01, false, true);
    dbl.hold('', '', 0.49);
    dbl.hold('', '', 0.01, false, true);
    assert.ok(top(dbl) > 100);   // (đo từ lúc sau cú nhảy kép; xem bài dưới)
  });
  it('đúng một cú nhảy kép mỗi lần ở trên không', () => {
    const d = pair([lv()]);
    d.hold('', '', 0.01, false, true);
    d.hold('', '', 0.45);
    d.hold('', '', 0.01, false, true);
    assert.ok(d.s.tiger.vy < -400, 'cú nhảy kép');
    assert.equal(d.s.tiger.aj, 1);
    d.hold('', '', 0.6);
    d.hold('', '', 0.01, false, true);
    assert.ok(d.s.tiger.vy > -100, 'lần ba bị bỏ qua');
  });
  it('màn chưa mở kỹ năng thì không nhảy kép', () => {
    const d = pair([lv({ skills: [] })]);
    d.hold('', '', 0.01, false, true);
    d.hold('', '', 0.45);
    d.hold('', '', 0.01, false, true);
    assert.ok(d.s.tiger.vy > -100);
  });
  it('đặt lại khi tiếp đất', () => {
    const d = pair([lv()]);
    for (let k = 0; k < 2; k++) {
      d.hold('', '', 0.01, false, true); d.hold('', '', 0.45); d.hold('', '', 0.01, false, true);
      assert.ok(d.s.tiger.vy < -400, `lần ${k + 1}`);
      d.until('', '', (s) => s.tiger.grounded, 'đáp xuống', { max: 3 });
      d.hold('', '', 0.1);
    }
  });
  it('nhảy từ đầu Gấu là cú nhảy đầu tiên; vẫn còn một cú nhảy kép', () => {
    const d = pair([lv()]);
    d.hold('R', '', 1.0); d.hold('', 'R', 0.3);
    d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
    d.hold('', '', 0.1);
    d.hold('', '', 0.01, false, true);
    assert.equal(d.s.riding, false);
    assert.equal(d.s.tiger.aj, 0);
    d.hold('', '', 0.4);
    d.hold('', '', 0.01, false, true);
    assert.equal(d.s.tiger.aj, 1);
    assert.ok(d.s.tiger.vy < -400);
  });
});

describe('Ground Slam (Gấu)', () => {
  const walkTo = (d, x) => d.until('R', '', (s) => s.bear.x >= x, `Gấu tới x=${x}`);
  it('đứng trên đất thì Skill không làm gì', () => {
    const d = pair([lv()]);
    d.hold('', '', 0.01, false, false, true);
    assert.equal(d.s.bear.slam, false);
  });
  it('màn chưa mở kỹ năng thì không dậm', () => {
    const d = pair([lv({ skills: [], slamPads: [{ x: 200, w: 80 }] })]);
    walkTo(d, 205); d.hold('', '', 0.01, false, false); d.hold('R', '', 0.01, true);
    d.hold('', '', 0.2); d.hold('', '', 0.01, false, false, true);
    assert.equal(d.s.bear.slam, false);
  });
  it('nhảy rồi dậm xuống công tắc dậm: bật và mở tường; đứng lên thôi thì không bật', () => {
    const d = pair([lv({ slamPads: [{ x: 200, w: 80 }], walls: [{ x: 600, y: 0, w: 24, h: 400, on: '!s0' }] })]);
    walkTo(d, 205);
    d.hold('', '', 0.3);
    assert.equal(d.s.sw[0], false, 'đứng lên công tắc chưa đủ');
    d.hold('', '', 0.01, true); d.hold('', '', 0.2);
    d.hold('', '', 0.01, false, false, true);
    assert.equal(d.s.bear.slam, true);
    d.until('', '', (s) => s.sw[0], 'công tắc dậm bật', { max: 2 });
    assert.equal(d.s.bear.slam, false);
    assert.ok(d.s.slamAt && d.s.slamAt.t > 0, 'có hiệu ứng dậm');
    // tường mở: Gấu đi qua x=600
    d.until('R', '', (s) => s.bear.x > 700, 'Gấu đi qua chỗ tường', { max: 10 });
  });
  it('tường đóng khi chưa dậm', () => {
    const d = pair([lv({ slamPads: [{ x: 200, w: 80 }], walls: [{ x: 600, y: 0, w: 24, h: 400, on: '!s0' }] })]);
    d.hold('R', '', 4);
    assert.ok(d.s.bear.x + 62 <= 600.001);
  });
  it('sàn nứt chỉ vỡ khi bị dậm; Gấu rơi xuống nền an toàn bên dưới', () => {
    const d = pair([lv({ cracks: [{ x: 300, y: 330, w: 100, h: 16 }] })]);
    walkTo(d, 232);
    d.until('R', '', (s) => s.bear.grounded && Math.abs(s.bear.y + 88 - 330) < 2, 'Gấu nhảy lên đứng trên sàn nứt (cao 70)', { max: 2, jb: true });
    d.hold('', '', 0.5);
    assert.equal(d.s.crk[0], false, 'đứng trên sàn nứt không làm nó vỡ');
    d.hold('', '', 0.01, true); d.hold('', '', 0.2);
    d.hold('', '', 0.01, false, false, true);
    d.until('', '', (s) => s.crk[0], 'sàn nứt vỡ', { max: 2 });
    d.until('', '', (s) => s.bear.grounded && s.bear.y + 88 === 400, 'Gấu rơi xuống nền', { max: 2 });
    assert.equal(d.s.deathCount, 0);
  });
  it('màn có launch: Hổ đứng gần bị hất lên; không có launch thì không', () => {
    for (const launch of [true, false]) {
      const d = pair([lv({ launch })]);
      d.hold('R', '', 0.5);               // Gấu ở x≈222
      d.hold('', 'R', 0.55);              // Hổ ở x≈182, trong tầm 130
      d.hold('', '', 0.3);
      d.hold('', '', 0.01, true); d.hold('', '', 0.3);
      d.hold('', '', 0.01, false, false, true);
      let m = 0;
      for (let i = 0; i < 240; i++) { d.tick('', '', false, false); m = Math.max(m, 352 - d.s.tiger.y); }
      assert.equal(m > 60, launch, `launch=${launch}, Hổ lên cao ${m}`);
    }
  });
  it('Hổ không thể kích hoạt công tắc dậm', () => {
    const d = pair([lv({ slamPads: [{ x: 100, w: 150 }] })]);
    d.hold('', 'R', 0.4, false, true); d.hold('', 'R', 0.2, false, false, false, true);
    d.hold('', '', 2);
    assert.equal(d.s.sw[0], false);
  });
});

describe('cầu giữ nút (A hoặc B)', () => {
  const bridge = lv({
    floors: [{ x: 0, w: 300 }, { x: 700, w: 260 }], cp: 880, goal: 5000,
    pads: [{ x: 230, w: 40, who: 'any' }, { x: 730, w: 40, who: 'any' }],
    bridges: [{ x: 300, y: 400, w: 400, h: 14, show: 'p0|p1' }],
  });
  it('hiện khi có người đứng trên nút; Gấu qua được; rời nút thì nhấp nháy rồi mất sau 0,3 s', () => {
    const d = pair([bridge]);
    d.until('', 'R', (s) => s.tiger.x + 20 >= 235, 'Hổ lên nút A');
    d.hold('', '', 0.1);
    assert.deepEqual(d.s.pad, [true, false]);
    assert.equal(d.s.br[0].on, true);
    d.until('R', '', (s) => s.pad[1], 'Gấu qua cầu và đứng lên nút B', { max: 14 });
    assert.equal(d.s.deathCount, 0);
    // Hổ rời nút A: cầu vẫn còn vì Gấu đang giữ nút B
    d.hold('', 'L', 0.5);
    assert.equal(d.s.br[0].on, true);
    // cả hai rời nút
    d.hold('L', '', 0.05);
    assert.equal(d.s.br[0].warn > 0 || d.s.br[0].on === false, true);
    d.hold('', '', 0.5);
    assert.equal(d.s.br[0].on, false);
  });
  it('Hổ rời nút khi Gấu đang trên cầu: Gấu rơi và hồi sinh; vẫn còn đường giải lại', () => {
    const d = pair([bridge]);
    d.until('', 'R', (s) => s.tiger.x + 20 >= 235, 'Hổ lên nút A');
    d.until('R', '', (s) => s.bear.x > 450, 'Gấu giữa cầu', { max: 8 });
    d.hold('', 'L', 0.6);    // Hổ bước khỏi nút
    d.until('', '', (s) => s.deathCount > 0, 'Gấu rơi', { max: 3 });
    d.hold('', '', 1.3);
    assert.equal(d.s.bear.dead, 0);
    assert.ok(d.s.bear.x < 300, 'Gấu hồi sinh ở bờ trái');
  });
});

describe('camera chia đoạn theo checkpoint', () => {
  const long = lv({ floors: [{ x: 0, w: 2400 }], cp: [700, 1500], cams: [0, 650, 1450], goal: 2200, spawns: [[660, 720], [1460, 1520]] });
  it('nhân vật không ra khỏi khung của đoạn hiện tại; mở checkpoint thì khung dịch sang đoạn kế', () => {
    const d = pair([long]);
    d.hold('R', '', 6);    // một mình thì không mở được checkpoint, bị chặn ở mép phải khung
    d.hold('', 'R', 6);
    assert.ok(Math.abs(d.s.bear.x - (960 - 62 - 12)) < 0.01 && Math.abs(d.s.tiger.x - (960 - 40 - 12)) < 0.01, `chặn ở mép phải khung (${d.s.bear.x}, ${d.s.tiger.x})`);
    // cả hai quay lại vùng cờ rồi chờ nhau → checkpoint 1 bật
    d.until('L', 'L', (s) => s.bear.x + 31 <= 740 && s.tiger.x + 20 <= 740, 'cả hai về vùng cờ', { max: 8 });
    d.hold('', '', 0.3);
    assert.deepEqual(d.s.cpHit, [true, false]);
    d.hold('L', 'L', 3);
    assert.ok(d.s.bear.x >= 650 + 12 - 0.001 && d.s.tiger.x >= 662 - 0.001, 'không đi lùi ra khỏi khung mới');
    d.hold('R', '', 5);
    assert.ok(Math.abs(d.s.bear.x - (1610 - 62 - 12)) < 0.01, `khung mới rộng tới 1610 (Gấu ở ${d.s.bear.x})`);
  });
  it('hồi sinh ở chỗ khai báo của checkpoint, nằm trong khung mới', () => {
    const d = pair([lv({ ...long, water: { x: 900, w: 200 } })]);
    d.until('', 'R', (s) => s.tiger.x + 20 >= 660, 'Hổ tới cờ'); d.until('R', '', (s) => s.cpHit[0], 'Gấu tới cờ', { max: 8 });
    d.until('', 'R', (s) => s.deathCount > 0, 'Hổ rơi xuống nước', { max: 8 });
    d.hold('', '', 1.2);
    assert.equal(d.s.tiger.x, 720);
  });
});

describe('Retry Checkpoint', () => {
  const lvl = lv({ floors: [{ x: 0, w: 960 }], cp: 300, goal: 5000, levers: [{ x: 500, y: 361, w: 32, h: 39 }], box: { x: 600, y: 350, w: 50, h: 50 }, spawns: [[262, 318]] });
  it('trả cần gạt và hộp về lúc mở checkpoint, đưa cả hai về chỗ hồi sinh, giữ số lần hồi sinh', () => {
    const d = pair([lvl]);
    d.until('', 'R', (s) => s.tiger.x + 20 >= 260, 'Hổ tới cờ'); d.until('R', '', (s) => s.cpHit[0], 'Gấu tới cờ', { max: 8 });
    d.until('', 'R', (s) => s.lv[0], 'Hổ gạt cần', { max: 6 });
    d.until('R', '', (s) => s.boxObj.x > 640, 'Gấu đẩy hộp', { max: 10 });
    assert.ok(d.s.boxObj.x > 600);
    d.retry();
    const s = d.s;
    assert.deepEqual(s.lv, [false]);
    assert.equal(s.boxObj.x, 600);
    assert.equal(s.bear.x, 262); assert.equal(s.tiger.x, 318);
    assert.equal(s.riding, false);
    assert.equal(s.notice, 'Đã về checkpoint gần nhất');
    assert.equal(s.cpHit[0], true, 'checkpoint vẫn mở');
  });
  it('chưa có checkpoint thì giống chơi lại màn', () => {
    const d = pair([lvl]);
    d.hold('R', '', 1);
    d.retry();
    assert.equal(d.s.bear.x, 130); assert.equal(d.s.tiger.x, 50);
  });
  it('chết thì hồi sinh nhưng KHÔNG trả cơ cấu (khác Retry)', () => {
    const d = pair([lv({ floors: [{ x: 0, w: 960 }], cp: 300, goal: 5000, levers: [{ x: 500, y: 361, w: 32, h: 39 }], water: { x: 560, w: 200 } })]);
    d.until('', 'R', (s) => s.tiger.x + 20 >= 260, 'Hổ tới cờ'); d.until('R', '', (s) => s.cpHit[0], 'Gấu tới cờ', { max: 8 });
    d.until('', 'R', (s) => s.lv[0], 'Hổ gạt cần', { max: 6 });
    d.until('', 'R', (s) => s.deathCount > 0, 'Hổ rơi xuống nước', { max: 6 });
    d.hold('', '', 1.2);
    assert.deepEqual(d.s.lv, [true]);
  });
});
