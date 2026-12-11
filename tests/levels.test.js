'use strict';
// Cả 9 màn (Tutorial T01–T08 và W1-01) phải hoàn thành được trong cả 3 chế độ chơi, trên đúng engine mà chế độ đó dùng:
//   Online             → game-core.js (server)          · hai người cùng bấm
//   Chơi cùng thiết bị → public/game.js (client)        · hai người cùng bấm
//   Chơi một mình      → public/game.js (client)        · mỗi lúc chỉ một nhân vật nhận input
// Chỉ dùng API công khai của engine (input / step / snapshot / next). Các màn chạy tuần tự trên một game:
// màn sau chỉ bắt đầu khi màn trước đã thắng và gọi next().
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const createGame = require('../game-core');
const createClientEngine = require('./helpers/client-engine');
const { Driver } = require('./helpers/driver');
const { levels } = require('./helpers/solutions');
const LEVELS = require('../public/levels.js');

const configs = [
  ['Online (game-core, 2 người)', () => createGame(), 'coop'],
  ['Chơi cùng thiết bị (public/game.js, 2 người)', createClientEngine, 'coop'],
  ['Chơi một mình (public/game.js, từng nhân vật một)', createClientEngine, 'solo'],
];

for (const [label, make, mode] of configs) {
  describe(label, () => {
    const d = new Driver([make()], { solo: mode === 'solo' });
    levels(mode).forEach((lv, i) => {
      it(lv.name, () => {
        if (i > 0) d.next();
        d.startLevel(i);
        lv.run(d);
        d.expectWon(i);
      });
    });
    // Chuỗi next() của engine đi tiếp sang World 2 (W2-01); hết W2 (màn sau là Lab) thì về màn 1.
    // Giao diện không dùng next() ở màn cuối một nhóm: app đưa về Menu (lastInGroup), nên World 2 vẫn mở theo tiến trình riêng.
    it('hoàn thành W1-05 thì next() sang W2-01, chưa thắng', () => {
      d.next();
      assert.equal(LEVELS[d.s.index].id, 'W2-01');
      assert.equal(d.s.won, false);
    });
  });
}

describe('Chơi một mình: nhân vật không được điều khiển vẫn chịu vật lý', () => {
  it('Hổ đứng trên đầu Gấu khi Gấu đi (đổi nhân vật giữa chừng không làm Hổ rơi)', () => {
    const d = new Driver([createClientEngine()], { solo: true });
    d.hold('R', '', 1.0);
    d.hold('', 'R', 0.3);
    d.until('', 'R', (s) => s.riding, 'Hổ nhảy lên đầu Gấu', { max: 1.5, jt: true });
    // "Đổi nhân vật" sang Gấu: Hổ ngừng nhận input nhưng vẫn ở trên đầu Gấu và đi theo Gấu
    const x0 = d.s.bear.x;
    d.hold('R', '', 0.5);
    const s = d.s;
    assert.equal(s.riding, true);
    assert.ok(s.bear.x > x0 + 20, 'Gấu đã đi');
    assert.ok(Math.abs(s.tiger.x + 20 - (s.bear.x + 31)) < 1, 'Hổ vẫn nằm giữa đầu Gấu');
  });
  // Công tắc đã bật vẫn giữ nguyên khi đổi nhân vật: màn 1 và 4 ở chế độ solo bật cần bằng Hổ rồi chỉ điều khiển Gấu / ngược lại,
  // và vẫn thắng (xem các bài ở trên).
});
