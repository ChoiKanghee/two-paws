'use strict';
// Điều khiển một hoặc nhiều engine theo từng tick 1/120 giây với cùng input.
// Nhiều engine: so sánh snapshot sau MỖI tick (kiểm tra game-core và public/game.js khớp nhau).
// solo: true → mỗi tick chỉ một nhân vật được nhận input (mô phỏng chế độ "Chơi một mình"; nhân vật kia không bấm gì nhưng vật lý vẫn chạy).
const assert = require('node:assert/strict');

const DT = 1 / 120;
const dirs = (s) => [s.includes('L'), s.includes('R'), false];

class Driver {
  constructor(engines, { solo = false } = {}) {
    this.engines = engines;
    this.solo = solo;
  }
  get game() { return this.engines[0]; }
  get s() { return this.engines[0].snapshot(); }
  tick(b, t, jumpBear, jumpTiger) {
    if (this.solo) assert.ok(!((b || jumpBear) && (t || jumpTiger)), `chế độ một mình: hai nhân vật cùng nhận input (${b || '-'} / ${t || '-'})`);
    for (const e of this.engines) {
      e.input('bear', dirs(b), jumpBear);
      e.input('tiger', dirs(t), jumpTiger);
      e.step(DT);
    }
    if (this.engines.length > 1) {
      const a = this.engines[0].snapshot();
      for (const e of this.engines.slice(1)) assert.deepStrictEqual(e.snapshot(), a, 'engine lệch nhau sau một tick');
    }
  }
  next() { for (const e of this.engines) e.next(); }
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

module.exports = { Driver, DT };
