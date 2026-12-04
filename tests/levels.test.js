'use strict';
// Kiểm tra cả 5 màn có thể hoàn thành bằng chuỗi input hợp lệ, trên đúng game-core mà server chạy.
// Chỉ dùng API công khai (input / step / snapshot / next); không sửa game-core.
// Các màn chạy tuần tự trên một game: màn sau chỉ bắt đầu khi màn trước đã thắng và gọi next().
const test = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');

const DT = 1 / 120;
const dirs = (s) => [s.includes('L'), s.includes('R'), false];

class Driver {
  constructor() {
    this.game = createGame();
  }
  get s() {
    return this.game.snapshot();
  }
  tick(b, t, jumpBear, jumpTiger) {
    this.game.input('bear', dirs(b), jumpBear);
    this.game.input('tiger', dirs(t), jumpTiger);
    this.game.step(DT);
  }
  // Giữ phím b (Gấu) và t (Hổ) trong `sec` giây; jb/jt: nhấn nhảy một lần ở tick đầu.
  hold(b, t, sec, jb = false, jt = false) {
    const n = Math.round(sec / DT);
    for (let i = 0; i < n; i++) this.tick(b, t, i === 0 && jb, i === 0 && jt);
  }
  // Giữ phím cho tới khi cond(snapshot) đúng; thất bại nếu quá `max` giây.
  until(b, t, cond, what, { max = 8, jb = false, jt = false } = {}) {
    const n = Math.round(max / DT);
    for (let i = 0; i < n; i++) {
      if (cond(this.s)) return;
      this.tick(b, t, i === 0 && jb, i === 0 && jt);
    }
    assert.ok(cond(this.s), `không đạt "${what}" sau ${max}s: ${JSON.stringify(this.s)}`);
  }
  expectWon(index) {
    const s = this.s;
    assert.equal(s.index, index, `đang ở màn ${s.index + 1}, không phải màn ${index + 1}`);
    assert.equal(s.won, true, `màn ${index + 1} chưa thắng: ${JSON.stringify(s)}`);
    assert.equal(s.deathCount, 0, `màn ${index + 1}: có người bị hồi sinh khi đi đúng đường`);
  }
  startLevel(index) {
    assert.equal(this.s.index, index, `màn ${index} chưa hoàn thành nên không sang được màn ${index + 1}`);
  }
}

const d = new Driver();

test('màn 1 – Cùng nhau về nhà: Hổ bật từ đầu Gấu lên bục, gạt cần, cùng về nhà', () => {
  d.startLevel(0);
  d.hold('R', '', 1.0); // Gấu đứng ở x≈315
  d.hold('', 'R', 0.3);
  d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
  d.until('', 'R', (s) => s.leverOn, 'Hổ bật lên bục và chạm cần gạt', { max: 3, jt: true });
  d.until('R', 'R', (s) => s.won, 'cả hai về nhà');
  d.expectWon(0);
});

test('màn 2 – Cõng nhau qua sông: Gấu cõng Hổ qua nước', () => {
  d.game.next();
  d.startLevel(1);
  d.until('R', '', (s) => s.bear.x >= 250, 'Gấu đứng trước sông');
  d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
  d.until('R', '', (s) => s.won, 'Gấu cõng Hổ về nhà', { max: 15 });
  d.expectWon(1);
});

test('màn 3 – Gấu khỏe quá: Gấu đẩy hộp lên nút, Hổ nhảy qua hộp', () => {
  d.game.next();
  d.startLevel(2);
  d.until('R', '', (s) => s.plateOn, 'hộp nằm trên nút vàng');
  d.hold('', '', 0.2);
  d.until('', 'R', (s) => s.tiger.x >= s.boxObj.x - 70, 'Hổ chạy tới sát hộp');
  d.until('', 'R', (s) => s.tiger.x > s.boxObj.x + s.boxObj.w, 'Hổ nhảy qua hộp', { max: 3, jt: true });
  d.until('R', 'R', (s) => s.won, 'cả hai về nhà', { max: 15 });
  d.expectWon(2);
});

test('màn 4 – Hổ đi trước nhé: Hổ chui qua khe, chạm cần gạt, Gấu đi theo', () => {
  d.game.next();
  d.startLevel(3);
  d.until('', 'R', (s) => s.leverOn, 'Hổ chạm cần gạt', { max: 6 });
  d.until('R', 'R', (s) => s.won, 'cả hai về nhà', { max: 15 });
  d.expectWon(3);
});

test('màn 5 – Không bỏ ai lại phía sau: cần gạt, cầu, gai, nút đôi', () => {
  d.game.next();
  d.startLevel(4);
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
  d.expectWon(4);
});

test('hoàn thành màn cuối rồi quay lại màn 1', () => {
  d.game.next();
  assert.equal(d.s.index, 0);
  assert.equal(d.s.won, false);
});
